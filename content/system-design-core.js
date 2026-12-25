window.INFRA = window.INFRA || { lessons: [], glossary: [], scenarios: [] };
window.INFRA.designs = window.INFRA.designs || [];
// System design core: LLD interviews, replication topologies, geospatial indexing, interview deep dives, counters & hot keys.
(function () {

// ---------------------------------------------------------------------------
// 1. Low-Level / Object-Oriented Design interview
// ---------------------------------------------------------------------------
const LLD_PARKING = `<pre>from abc import ABC, abstractmethod
from dataclasses import dataclass
from datetime import datetime, timedelta
from enum import IntEnum
import math, threading, uuid

class Size(IntEnum):              # ordered: a small car fits a larger spot
    MOTORCYCLE = 1
    COMPACT = 2
    LARGE = 3

@dataclass
class Vehicle:
    plate: str
    size: Size

@dataclass
class Spot:
    id: str
    level: int
    size: Size
    vehicle: Vehicle | None = None

@dataclass(frozen=True)
class Ticket:
    id: str
    plate: str
    spot_id: str
    entered_at: datetime

class PricingStrategy(ABC):                       # Strategy: pricing changes, the lot doesn't
    @abstractmethod
    def price_cents(self, t: Ticket, exited_at: datetime) -&gt; int: ...

class HourlyWithDailyCap(PricingStrategy):
    def __init__(self, per_hour: int, daily_cap: int):
        self.per_hour, self.daily_cap = per_hour, daily_cap
    def price_cents(self, t, exited_at):
        hours = max(1, math.ceil((exited_at - t.entered_at) / timedelta(hours=1)))
        days, rest = divmod(hours, 24)
        return days * self.daily_cap + min(rest * self.per_hour, self.daily_cap)

class LotFull(Exception): ...

class ParkingLot:
    def __init__(self, spots: list[Spot], pricing: PricingStrategy, clock=datetime.now):
        self._free = {s: [] for s in Size}            # free list per size: O(1) allocation
        for spot in spots:
            self._free[spot.size].append(spot)
        self._active: dict[str, tuple[Ticket, Spot]] = {}
        self._pricing, self._clock = pricing, clock   # injected: swap in tests (DIP)
        self._lock = threading.Lock()                 # two gates must not get the same spot

    def park(self, v: Vehicle) -&gt; Ticket:
        with self._lock:
            for size in (s for s in Size if s &gt;= v.size):   # smallest fitting size first
                if self._free[size]:
                    spot = self._free[size].pop()
                    spot.vehicle = v
                    t = Ticket(uuid.uuid4().hex, v.plate, spot.id, self._clock())
                    self._active[t.id] = (t, spot)
                    return t
        raise LotFull(v.size.name)

    def leave(self, ticket_id: str) -&gt; int:
        with self._lock:
            t, spot = self._active.pop(ticket_id)        # KeyError = unknown/used ticket
            spot.vehicle = None
            self._free[spot.size].append(spot)
        return self._pricing.price_cents(t, self._clock())   # pure, outside the lock</pre>`;

const LLD_ELEVATOR = `<pre>from enum import Enum

class State(Enum):
    IDLE = "idle"
    MOVING = "moving"
    DOORS_OPEN = "doors_open"
    OUT_OF_SERVICE = "out_of_service"

ALLOWED = {                                   # the whole state machine, reviewable in 6 lines
    State.IDLE:           {State.MOVING, State.DOORS_OPEN, State.OUT_OF_SERVICE},
    State.MOVING:         {State.DOORS_OPEN, State.OUT_OF_SERVICE},   # never IDLE mid-shaft
    State.DOORS_OPEN:     {State.IDLE, State.MOVING, State.OUT_OF_SERVICE},
    State.OUT_OF_SERVICE: {State.IDLE},
}

class IllegalTransition(Exception): ...

class Elevator:
    def __init__(self, eid: int, top_floor: int):
        self.id, self.top = eid, top_floor
        self.floor, self.direction = 0, 0          # direction: +1 up, -1 down, 0 none
        self.state = State.IDLE
        self.stops: set[int] = set()

    def _go(self, new: State):
        if new not in ALLOWED[self.state]:
            raise IllegalTransition(f"{self.state.name} -&gt; {new.name}")
        self.state = new

    def request(self, floor: int):
        if not 0 &lt;= floor &lt;= self.top:
            raise ValueError(floor)
        self.stops.add(floor)

    def tick(self):                            # the controller calls this every time step
        if self.state is State.OUT_OF_SERVICE:
            return
        if self.floor in self.stops:           # arrived: open doors
            self.stops.discard(self.floor)
            if self.state is not State.DOORS_OPEN:   # pressed again while open: stay open
                self._go(State.DOORS_OPEN)
            return
        if not self.stops:
            if self.state is not State.IDLE:
                self._go(State.IDLE)
            self.direction = 0
            return
        # LOOK algorithm: keep the direction while stops remain ahead, else reverse
        ahead = [f for f in self.stops if (f - self.floor) * self.direction &gt; 0]
        if not ahead:
            nearest = min(self.stops, key=lambda f: abs(f - self.floor))
            self.direction = 1 if nearest &gt; self.floor else -1
        if self.state is not State.MOVING:
            self._go(State.MOVING)
        self.floor += self.direction

class Dispatcher:                              # Strategy: swap for zoning, energy saving...
    def pick(self, cars: list[Elevator], floor: int) -&gt; Elevator:
        def cost(c: Elevator) -&gt; int:
            if c.state is State.OUT_OF_SERVICE:
                return 10**9
            d = abs(c.floor - floor)
            moving_away = c.direction and (floor - c.floor) * c.direction &lt; 0
            return d + (2 * c.top if moving_away else 0) + len(c.stops)
        return min(cars, key=cost)</pre>`;

const LLD_LIMITER = `<pre>import threading, time
from collections import OrderedDict

class TokenBucket:
    def __init__(self, rate_per_s: float, burst: int, now: float):
        self.rate, self.burst = rate_per_s, burst
        self.tokens, self.last = float(burst), now

    def take(self, now: float, cost: int = 1) -&gt; bool:
        self.tokens = min(self.burst, self.tokens + (now - self.last) * self.rate)
        self.last = now
        if self.tokens &gt;= cost:
            self.tokens -= cost
            return True
        return False

class RateLimiter:
    """allow(key) -&gt; bool. Memory is bounded: least-recently-seen keys are evicted (LRU)."""
    def __init__(self, rate_per_s: float, burst: int, max_keys: int = 100_000,
                 clock=time.monotonic):            # monotonic: wall-clock jumps can't refill buckets
        self._rate, self._burst, self._max = rate_per_s, burst, max_keys
        self._clock = clock
        self._buckets: OrderedDict[str, TokenBucket] = OrderedDict()
        self._lock = threading.Lock()

    def allow(self, key: str, cost: int = 1) -&gt; bool:
        now = self._clock()
        with self._lock:
            b = self._buckets.get(key)
            if b is None:
                b = self._buckets[key] = TokenBucket(self._rate, self._burst, now)
                if len(self._buckets) &gt; self._max:
                    self._buckets.popitem(last=False)   # evict LRU key, O(1)
            else:
                self._buckets.move_to_end(key)          # mark as recently used, O(1)
            return b.take(now, cost)

# test without sleeping: inject a fake clock
t = [0.0]
rl = RateLimiter(rate_per_s=1, burst=2, clock=lambda: t[0])
assert [rl.allow("u1") for _ in range(3)] == [True, True, False]
t[0] += 1.0
assert rl.allow("u1") is True</pre>`;

window.INFRA.lessons.push({
  id: "sd-low-level-design",
  track: "architecture",
  order: 30,
  icon: "🧩",
  level: 2,
  minutes: 22,
  title: {
    en: "The Low-Level Design (OOD) Interview: Parking Lot, Elevator, Rate Limiter",
    he: "ראיון Low-Level Design (OOD): חניון, מעלית, Rate Limiter"
  },
  tldr: {
    en: "LLD interviews grade whether you can turn a fuzzy prompt into a small set of classes with clear responsibilities, clean interfaces and working core code in 45 minutes: clarify use cases, find the nouns, assign responsibilities, define interfaces, code the two hottest paths, then show how the design absorbs a change. Patterns are tools you reach for when a requirement varies, not decorations.",
    he: "ראיון LLD בודק אם אתה יודע להפוך שאלה עמומה לכמה מחלקות עם אחריות ברורה, interfaces נקיים וקוד ליבה שעובד, תוך 45 דקות: מבררים use cases, מוצאים את שמות העצם, מחלקים אחריות, מגדירים interfaces, כותבים קוד לשני המסלולים החשובים, ואז מראים איך העיצוב סופג שינוי. Patterns הם כלים שמוציאים כשדרישה משתנה, לא קישוט."
  },
  intro: {
    en: `<p>You have 45 minutes, an empty editor and one sentence: "Design a parking lot." You know Python, you know what a parking lot is, and still the first ten minutes can disappear into a class diagram with a <code>Car</code>, a <code>Truck</code> and an <code>AbstractVehicleFactory</code>. Then the interviewer asks what happens when two cars arrive at two gates at the same moment, and there is no code to point at.</p>
<p>This round is called low-level design (LLD), or object-oriented design. In this lesson we'll take a fixed way to spend the 45 minutes and use it on three classic prompts: a parking lot, an elevator and a rate limiter. By the end you'll be able to go from a vague sentence to a few classes with working code, and to explain which pattern you used and why.</p>`,
    he: `<p>יש לך 45 דקות, editor ריק ומשפט אחד: "תתכנן חניון". אתה יודע Python, אתה יודע מה זה חניון, ובכל זאת עשר הדקות הראשונות יכולות להיעלם לתוך דיאגרמת מחלקות עם <code>Car</code>, עם <code>Truck</code> ועם <code>AbstractVehicleFactory</code>. ואז המראיין שואל מה קורה כששתי מכוניות מגיעות לשני שערים באותו רגע, ואין לך קוד להצביע עליו.</p>`
  },
  analogy: {
    en: "HLD is the city plan: where the roads, power plant and hospitals go. LLD is the floor plan of one building: which room does what, where the doors are, which walls carry load and which you can knock down later. A good architect shows you the floor plan and then says: 'if you add a baby next year, this office becomes a bedroom without moving a wall'. That last sentence is the extensibility signal the interviewer is waiting for.",
    he: "HLD זה תוכנית העיר: איפה הכבישים, תחנת הכוח ובתי החולים. LLD זה תוכנית הקומה של בניין אחד: איזה חדר עושה מה, איפה הדלתות, אילו קירות נושאים ואילו אפשר להפיל אחר כך. אדריכל טוב מראה לך את התוכנית ואז אומר: 'אם יהיה לכם תינוק בשנה הבאה, המשרד הזה הופך לחדר שינה בלי להזיז קיר'. המשפט האחרון הזה הוא סימן ההרחבה שהמראיין מחכה לו."
  },
  sections: [
    {
      h: { en: "LLD vs HLD: what is actually graded", he: "LLD מול HLD: מה באמת נבדק" },
      body: {
        en: `<p>Most people prepare for system design by drawing services and databases. That is high-level design (HLD), and the habits it teaches don't all help here. Compare the two rounds row by row, and notice how the scale question changes:</p>
<table>
<tr><th></th><th>High-level design (HLD)</th><th>Low-level design (LLD / OOD)</th></tr>
<tr><td>Scope</td><td>Services, data stores, queues, regions</td><td>Classes, interfaces, state, methods inside one service or library</td></tr>
<tr><td>Output</td><td>Box diagram, API, data model, numbers</td><td>Class list with responsibilities, method signatures, real code for core paths</td></tr>
<tr><td>Scale question</td><td>"100k QPS, 5 TB/day"</td><td>"Two gates call park() at the same instant"</td></tr>
<tr><td>Typical prompts</td><td>Design a feed, chat, URL shortener</td><td>Parking lot, elevator, vending machine, library, chess, split-the-bill, LRU cache, rate limiter, logger, in-memory file system, movie-seat booking</td></tr>
<tr><td>Failing signal</td><td>No numbers, no failure story</td><td>One god class, inheritance trees 4 deep, no code, or 15 patterns for a 3-class problem</td></tr>
</table>
<p>In an HLD round, scale means traffic. In an LLD round it means two threads inside one method. The answer is also a different thing: not a diagram, but a short list of classes and real code.</p>
<p>What the interviewer scores follows from that, roughly in this order:</p>
<ol>
<li><strong>Scope.</strong> Did you say what's in and what's out?</li>
<li><strong>Responsibilities in the right place.</strong> The <code>Spot</code> doesn't compute prices, and the <code>ParkingLot</code> doesn't format receipts.</li>
<li><strong>Code</strong> that is correct and readable on the core paths.</li>
<li><strong>Room for the follow-up.</strong> "Add EV charging spots" or "add a weekend pricing rule" should mean adding a class, not editing five.</li>
<li><strong>Concurrency and edge cases</strong>: an unknown ticket, a full lot, a double exit.</li>
</ol>
<blockquote>💡 Real world: in many loops you choose the language, and the interviewer expects code that looks like it could run, not UML. Python with <code>dataclass</code>, <code>Enum</code> and <code>abc.ABC</code> is compact enough to finish in time.</blockquote>
<p>Five things to show in 45 minutes is a lot. How do you divide the time?</p>`,
        he: `<p>רוב האנשים מתכוננים ל-system design ע"י ציור של שירותים ומסדי נתונים. זה high-level design (בקיצור HLD), ולא כל ההרגלים שלו עוזרים כאן. השווה בין שני הסבבים שורה אחרי שורה, ושים לב איך שאלת הסקייל משתנה:</p>
<table>
<tr><th></th><th>High-level design (HLD)</th><th>Low-level design (LLD / OOD)</th></tr>
<tr><td>היקף</td><td>שירותים, data stores, תורים, regions</td><td>מחלקות, interfaces, state ומתודות בתוך שירות או ספרייה אחת</td></tr>
<tr><td>תוצר</td><td>דיאגרמת קופסאות, API, מודל נתונים, מספרים</td><td>רשימת מחלקות עם אחריות, חתימות מתודות, קוד אמיתי למסלולי הליבה</td></tr>
<tr><td>שאלת הסקייל</td><td>"100k QPS, ו-5 TB ביום"</td><td>"שני שערים קוראים ל-park() באותו רגע"</td></tr>
<tr><td>שאלות טיפוסיות</td><td>תתכנן feed, צ'אט, מקצר URL-ים</td><td>חניון, מעלית, מכונת ממכר, ספרייה, שחמט, חלוקת חשבון, LRU cache, rate limiter, logger, מערכת קבצים בזיכרון, הזמנת כיסאות בקולנוע</td></tr>
<tr><td>סימן לכישלון</td><td>אין מספרים, אין סיפור כשל</td><td>מחלקת-על אחת שעושה הכול, היררכיית ירושה בעומק 4, אין קוד, או 15 patterns לבעיה של 3 מחלקות</td></tr>
</table>
<p>בסבב HLD, סקייל הוא תעבורה. בסבב LLD הוא שני threads בתוך מתודה אחת. גם התשובה היא משהו אחר: לא דיאגרמה, אלא רשימה קצרה של מחלקות וקוד אמיתי.</p>
<p>מכאן נגזר מה המראיין מנקד, בערך לפי הסדר הזה:</p>
<ol>
<li><strong>היקף.</strong> האם אמרת מה בפנים ומה בחוץ?</li>
<li><strong>אחריות במקום הנכון.</strong> ה-<code>Spot</code> לא מחשב מחירים, וה-<code>ParkingLot</code> לא מעצב קבלות.</li>
<li><strong>קוד</strong> נכון וקריא במסלולי הליבה.</li>
<li><strong>מקום לשאלת ההמשך.</strong> "תוסיף חניות טעינה לרכב חשמלי" או "תוסיף תעריף סוף שבוע" צריכים להסתיים בהוספת מחלקה, לא בעריכה של חמש.</li>
<li><strong>Concurrency ומקרי קצה</strong>: כרטיס לא מוכר, חניון מלא, יציאה כפולה.</li>
</ol>
<blockquote>💡 מהשטח: בהרבה תהליכי גיוס אתה בוחר את השפה, והמראיין מצפה לקוד שנראה כמו משהו שרץ, לא ל-UML. השפה Python עם <code>dataclass</code>, <code>Enum</code> ו-<code>abc.ABC</code> קומפקטית מספיק כדי לסיים בזמן.</blockquote>
<p>להראות חמישה דברים ב-45 דקות זה הרבה. איך מחלקים את הזמן?</p>`
      }
    },
    {
      h: { en: "The 45-minute method", he: "השיטה ל-45 דקות" },
      body: {
        en: `<p>Use the same seven steps for every prompt, so that you never have to think about what to do next. In the table, look at when the code starts: minute 22, not minute 40.</p>
<table>
<tr><th>Minutes</th><th>Step</th><th>What you say / write</th></tr>
<tr><td>0-5</td><td><strong>Clarify use cases</strong></td><td>Actors and verbs: "a driver enters, gets a ticket, exits, pays". Out of scope: reservations, payments provider, UI. Constraints: one lot or many? vehicle sizes? multiple gates (yes ⇒ concurrency)?</td></tr>
<tr><td>5-10</td><td><strong>Entities (nouns)</strong></td><td>Underline nouns: lot, level, spot, vehicle, ticket, gate, payment, rate. Drop the ones that are just attributes (color, plate ⇒ fields).</td></tr>
<tr><td>10-15</td><td><strong>Responsibilities</strong></td><td>One line per class: "ParkingLot allocates and frees spots", "PricingStrategy turns a ticket + exit time into cents". If a sentence needs "and also", split.</td></tr>
<tr><td>15-18</td><td><strong>Relationships</strong></td><td>Has-a vs is-a. Lot <em>has</em> levels <em>has</em> spots; <code>HourlyPricing</code> <em>is a</em> <code>PricingStrategy</code>. Prefer composition; inherit only for real substitutability.</td></tr>
<tr><td>18-22</td><td><strong>Interfaces</strong></td><td>Public method signatures with types and errors: <code>park(v) -&gt; Ticket</code> raises <code>LotFull</code>; <code>leave(ticket_id) -&gt; int</code>.</td></tr>
<tr><td>22-38</td><td><strong>Code the core paths</strong></td><td>The two flows that carry the design (park + leave; request + tick). Skip getters, printing, persistence.</td></tr>
<tr><td>38-45</td><td><strong>Extend and harden</strong></td><td>Walk through a change request, concurrency, edge cases, and how you would test (inject the clock).</td></tr>
</table>
<p>The first 22 minutes decide what the classes are, and each step feeds the next one. Nouns become entities, one sentence per entity becomes its responsibility, and the responsibilities become method signatures. By the time you write code, most of the decisions are behind you.</p>
<p>Two habits separate strong candidates. The first is to <strong>say the trade-off out loud</strong>: "Free lists per size give O(1) park, at the cost of not choosing the spot nearest the elevator. If that matters, I'd use a heap per level keyed by distance." The second is to <strong>write the test you would run</strong>, three lines at the end.</p>
<p>Let's run the method on the sentence we opened with.</p>`,
        he: `<p>השתמש באותם שבעה שלבים בכל שאלה, וכך לא תצטרך לחשוב מה עושים עכשיו. הסתכל בטבלה מתי מתחיל הקוד: בדקה 22, לא בדקה 40.</p>
<table>
<tr><th>דקות</th><th>שלב</th><th>מה אומרים / כותבים</th></tr>
<tr><td>0-5</td><td><strong>בירור use cases</strong></td><td>שחקנים ופעלים: "נהג נכנס, מקבל כרטיס, יוצא, משלם". מחוץ להיקף: הזמנות מראש, ספק תשלומים, UI. אילוצים: חניון אחד או כמה? גדלי רכב? כמה שערים (כן ⇐ concurrency)?</td></tr>
<tr><td>5-10</td><td><strong>ישויות (שמות עצם)</strong></td><td>מסמנים שמות עצם: חניון, קומה, חניה, רכב, כרטיס, שער, תשלום, תעריף. מורידים את מה שהוא רק תכונה (צבע, מספר רישוי ⇐ שדות).</td></tr>
<tr><td>10-15</td><td><strong>אחריות</strong></td><td>שורה אחת לכל מחלקה: "ParkingLot מקצה ומשחרר חניות", "PricingStrategy הופך כרטיס וזמן יציאה לאגורות". אם המשפט צריך "וגם", מפצלים.</td></tr>
<tr><td>15-18</td><td><strong>קשרים</strong></td><td>Has-a מול is-a. לחניון <em>יש</em> קומות, ולקומות <em>יש</em> חניות; <code>HourlyPricing</code> <em>הוא</em> <code>PricingStrategy</code>. מעדיפים composition; יורשים רק כשיש החלפה אמיתית.</td></tr>
<tr><td>18-22</td><td><strong>Interfaces</strong></td><td>חתימות מתודות ציבוריות עם טיפוסים ושגיאות: <code>park(v) -&gt; Ticket</code> זורק <code>LotFull</code>; <code>leave(ticket_id) -&gt; int</code>.</td></tr>
<tr><td>22-38</td><td><strong>קוד למסלולי הליבה</strong></td><td>שני ה-flows שנושאים את העיצוב (park ו-leave; request ו-tick). מדלגים על getters, הדפסות ו-persistence.</td></tr>
<tr><td>38-45</td><td><strong>הרחבה וחיזוק</strong></td><td>עוברים על בקשת שינוי, concurrency, מקרי קצה, ואיך היית בודק (מזריקים שעון).</td></tr>
</table>
<p>22 הדקות הראשונות קובעות מהן המחלקות, וכל שלב מזין את הבא. שמות העצם הופכים לישויות, משפט אחד לכל ישות הופך לאחריות שלה, והאחריות הופכת לחתימות של מתודות. כשאתה מגיע לקוד, רוב ההחלטות כבר מאחוריך.</p>
<p>שני הרגלים מבדילים מועמדים חזקים. הראשון הוא <strong>להגיד את ה-trade-off בקול</strong>: "רשימות פנויות לפי גודל נותנות park ב-O(1), במחיר זה שלא בוחרים את החניה הכי קרובה למעלית. אם זה חשוב, הייתי משתמש ב-heap לכל קומה לפי מרחק". השני הוא <strong>לכתוב את הבדיקה שהיית מריץ</strong>, שלוש שורות בסוף.</p>
<p>בוא נפעיל את השיטה על המשפט שפתחנו בו.</p>`
      }
    },
    {
      h: { en: "Worked example 1: parking lot", he: "דוגמה 1: חניון" },
      body: {
        en: `<p>Suppose the clarifying questions gave us this: several gates, three vehicle sizes, a small vehicle may take a bigger spot, and the driver pays on exit by the hour, with a daily cap. The nouns that survive are <code>Vehicle</code>, <code>Spot</code>, <code>Ticket</code>, <code>ParkingLot</code> and <code>PricingStrategy</code>. A level is only a field on the spot, until some requirement needs behavior per level, such as display boards or "level full" signs.</p>
<p>As you read the code, look for three things: where the price is computed, where the time comes from, and what is inside the <code>with self._lock</code> blocks.</p>
${LLD_PARKING}
<p>The price is computed in a separate class behind an interface. This is the <strong>Strategy</strong> pattern, and it's here for a reason: the follow-up is almost always "weekends are flat 50 NIS" or "the first 30 minutes are free". Such a rule becomes a new class, and <code>ParkingLot</code> doesn't change. That's the Open/Closed principle: open to extension, closed to modification.</p>
<p>The time comes from a <strong>clock that is passed in</strong>, so a test can freeze it instead of waiting for an hour. And <strong>one lock</strong> guards both the free lists and the map of active tickets, because the two must change together. This is the answer to the two cars at the two gates. Pricing runs outside the lock: it touches no shared state, and one day it may be slow, for example when it calls a promotions service.</p>
<blockquote>💡 Extension answers: for "EV spots", add a <code>features</code> set to <code>Spot</code> and key the free list by <code>(size, feature)</code>. For a "level full" sign, use an Observer: the lot publishes <code>spot_taken</code> and <code>spot_freed</code> events, and each level's display subscribes to them. No existing method changes its signature.</blockquote>
<p>A parking spot is either free or taken. What do you do with an object whose behavior depends on what it's doing right now?</p>`,
        he: `<p>נניח ששאלות הבירור נתנו לנו את זה: כמה שערים, שלושה גדלי רכב, רכב קטן יכול לתפוס חניה גדולה, והנהג משלם ביציאה לפי שעות, עם תקרה יומית. שמות העצם ששרדו הם <code>Vehicle</code>, <code>Spot</code>, <code>Ticket</code>, <code>ParkingLot</code> ו-<code>PricingStrategy</code>. קומה היא רק שדה על החניה, עד שתגיע דרישה להתנהגות לכל קומה, כמו שלטים או "קומה מלאה".</p>
<p>כשאתה קורא את הקוד, חפש שלושה דברים: איפה מחושב המחיר, מאיפה מגיע הזמן, ומה נמצא בתוך הבלוקים של <code>with self._lock</code>.</p>
${LLD_PARKING}
<p>המחיר מחושב במחלקה נפרדת מאחורי interface. זה ה-pattern שנקרא <strong>Strategy</strong>, והוא כאן מסיבה טובה: שאלת ההמשך היא כמעט תמיד "בסופ"ש מחיר קבוע של 50 ש"ח" או "חצי שעה ראשונה חינם". כלל כזה הופך למחלקה חדשה, ו-<code>ParkingLot</code> לא משתנה. זה עקרון ה-Open/Closed: פתוח להרחבה, סגור לשינוי.</p>
<p>הזמן מגיע מ<strong>שעון שמועבר מבחוץ</strong>, ולכן בדיקה יכולה להקפיא אותו במקום לחכות שעה. ו-<strong>lock אחד</strong> שומר גם על הרשימות הפנויות וגם על מפת הכרטיסים הפעילים, כי שתיהן חייבות להשתנות יחד. זו התשובה לשתי המכוניות בשני השערים. התמחור רץ מחוץ ל-lock: הוא לא נוגע ב-state משותף, ויום אחד הוא עלול להיות איטי, למשל אם יקרא לשירות מבצעים.</p>
<blockquote>💡 תשובות הרחבה: בשביל "חניות לרכב חשמלי" מוסיפים set של <code>features</code> ל-<code>Spot</code>, והרשימה הפנויה נשמרת לפי <code>(size, feature)</code>. בשביל שלט "קומה מלאה" משתמשים ב-Observer: החניון מפרסם אירועי <code>spot_taken</code> ו-<code>spot_freed</code>, והשלט של כל קומה נרשם אליהם. אף מתודה קיימת לא משנה חתימה.</blockquote>
<p>חניה היא או פנויה או תפוסה. מה עושים עם אובייקט שההתנהגות שלו תלויה במה שהוא עושה ברגע זה?</p>`
      }
    },
    {
      h: { en: "Worked example 2: elevator controller as a state machine", he: "דוגמה 2: בקר מעליות כ-state machine" },
      body: {
        en: `<p>The elevator prompt is really two questions. The first is a <strong>state machine</strong>: an elevator is idle, moving, standing with open doors or out of service, and only some moves between those states are legal. The second is <strong>scheduling</strong>: which floor comes next, and which car answers a call from the hallway.</p>
<p>In the code, start with the <code>ALLOWED</code> table. It holds the legal transitions as data, so an illegal one, such as going idle between floors, raises an error instead of happening silently. Then read <code>tick()</code>, which is the scheduling:</p>
${LLD_ELEVATOR}
<p><code>tick()</code> uses an algorithm called LOOK, borrowed from disk arms: keep going in the current direction while there are stops ahead, and only then reverse. Which car answers a call is a separate Strategy, the <code>Dispatcher</code>. It penalizes busy cars and cars that are moving away from the caller.</p>
<p>Two choices are worth saying out loud. The controller is <strong>driven by ticks</strong>, a simulated clock, so the logic is deterministic and easy to test. In a real controller, sensor events drive the same transitions.</p>
<p>The other choice is an <strong>Enum with a transition table</strong>, which is enough for 4 states. Move to the <strong>State pattern</strong>, with one class per state that has <code>on_tick</code> and <code>on_request</code>, when the states really behave differently: fire-service mode, retries when something blocks the door, a VIP express mode. If the interviewer asks what real systems add, mention destination dispatch: riders enter their floor in the lobby and are grouped by destination.</p>
<p>In both examples so far the data was small. The third prompt adds a new danger: input that can grow without a limit.</p>`,
        he: `<p>שאלת המעלית היא בעצם שתי שאלות. הראשונה היא <strong>state machine</strong>: מעלית היא במנוחה, בתנועה, עומדת עם דלתות פתוחות או מושבתת, ורק חלק מהמעברים בין המצבים חוקיים. השנייה היא <strong>תזמון</strong>: לאיזו קומה נוסעים עכשיו, ואיזו מעלית עונה לקריאה מהמסדרון.</p>
<p>התחל בקוד מהטבלה <code>ALLOWED</code>. היא שומרת את המעברים החוקיים כנתונים, ולכן מעבר לא חוקי, כמו לעבור למנוחה בין קומות, זורק שגיאה במקום לקרות בשקט. אחר כך קרא את <code>tick()</code>, שם נמצא התזמון:</p>
${LLD_ELEVATOR}
<p>המתודה <code>tick()</code> משתמשת באלגוריתם שנקרא LOOK, שהושאל מזרוע של דיסק: ממשיכים באותו כיוון כל עוד יש עצירות לפנים, ורק אז מתהפכים. הבחירה איזו מעלית עונה לקריאה היא Strategy נפרד, ה-<code>Dispatcher</code>. הוא נותן קנס למעליות עמוסות ולמעליות שמתרחקות ממי שקרא.</p>
<p>שתי החלטות כדאי להגיד בקול. הבקר <strong>מונע ע"י ticks</strong>, כלומר שעון מדומה, ולכן הלוגיקה דטרמיניסטית וקל לבדוק אותה. בבקר אמיתי, אירועים מחיישנים מניעים את אותם מעברים.</p>
<p>ההחלטה השנייה היא <strong>Enum עם טבלת מעברים</strong>, וזה מספיק ל-4 מצבים. עוברים ל-<strong>State pattern</strong>, עם מחלקה לכל מצב שיש לה <code>on_tick</code> ו-<code>on_request</code>, כשהמצבים באמת מתנהגים אחרת: מצב כבאים, ניסיונות חוזרים כשמשהו חוסם את הדלת, מצב אקספרס. אם המראיין שואל מה מוסיפות מערכות אמיתיות, ספר על destination dispatch: הנוסעים מקישים את קומת היעד כבר בלובי, ומקובצים לפי יעד.</p>
<p>בשתי הדוגמאות עד עכשיו הנתונים היו קטנים. השאלה השלישית מוסיפה סכנה חדשה: קלט שיכול לגדול בלי גבול.</p>`
      }
    },
    {
      h: { en: "Worked example 3: rate limiter and LRU as API design", he: "דוגמה 3: Rate limiter ו-LRU כעיצוב API" },
      body: {
        en: `<p>"Design an in-memory rate limiter class" tests API design more than algorithms. The public surface should be tiny, just <code>allow(key) -&gt; bool</code>. Inside, it must be thread safe, testable without <code>sleep</code>, and bounded in memory.</p>
<p>That last demand is the one people miss. A limiter that keeps an entry per IP address and never deletes one is a memory leak the moment somebody scans you or starts a DDoS. So the class also needs an LRU, which evicts the key that was used least recently. Look for the place where that happens:</p>
${LLD_LIMITER}
<p>Eviction is the <code>popitem(last=False)</code> line. An <code>OrderedDict</code> is a hash map plus a doubly linked list, which is exactly the LRU structure, so every call stays <strong>O(1)</strong>.</p>
<p>The refill is <strong>lazy</strong>: tokens are computed when a key is accessed, so there is no background thread per key. The clock is <strong><code>time.monotonic</code></strong> and not <code>time.time</code>, because a jump of the wall clock must not refill the buckets. And as in the parking lot, the clock is passed in, so the test at the bottom moves time forward by hand.</p>
<p><strong>One lock</strong> is fine up to ~1M calls/s in CPython. Beyond that you stripe the locks by <code>hash(key) % 64</code>, but only where threads really run in parallel: with the GIL on, CPython runs one thread at a time and stripes don't add speed.</p>
<p>Finish by naming the limit of the design yourself: it works per process. Across 20 Pods you need a shared store, such as Redis with a Lua script, or you accept a limit of <code>global / N</code> in each Pod. The lesson on <a href="#/lesson/pr-rate-limiters">rate limiters</a> continues from there.</p>
<p>We've used Strategy, a state machine and an Observer. How do you know when a pattern helps and when it only adds classes?</p>`,
        he: `<p>"תתכנן מחלקת rate limiter בזיכרון" בודקת עיצוב API יותר מאלגוריתמים. המשטח הציבורי צריך להיות קטן, רק <code>allow(key) -&gt; bool</code>. בפנים, המחלקה צריכה להיות thread safe, לאפשר בדיקה בלי <code>sleep</code>, ולהשתמש בזיכרון חסום.</p>
<p>את הדרישה האחרונה אנשים מפספסים. limiter ששומר רשומה לכל כתובת IP ואף פעם לא מוחק הוא דליפת זיכרון ברגע שמישהו סורק אותך או מתחיל DDoS. לכן המחלקה צריכה גם LRU, שמפנה את ה-key שלא השתמשו בו הכי הרבה זמן. חפש איפה זה קורה:</p>
${LLD_LIMITER}
<p>הפינוי הוא השורה עם <code>popitem(last=False)</code>. המבנה <code>OrderedDict</code> הוא hash map ועוד רשימה מקושרת דו-כיוונית, בדיוק מה ש-LRU צריך, ולכן כל קריאה נשארת <strong>O(1)</strong>.</p>
<p>המילוי הוא <strong>עצל</strong>: ה-tokens מחושבים כשניגשים ל-key, בלי thread רקע לכל key. השעון הוא <strong><code>time.monotonic</code></strong> ולא <code>time.time</code>, כי קפיצה של שעון המערכת לא צריכה למלא את ה-buckets. וכמו בחניון, השעון מועבר מבחוץ, ולכן הבדיקה בתחתית מקדמת את הזמן ביד.</p>
<p><strong>lock אחד</strong> מספיק עד בערך מיליון קריאות בשנייה ב-CPython. מעבר לזה מפצלים את ה-locks לפי <code>hash(key) % 64</code>, אבל רק במקום שבו threads באמת רצים במקביל: כשה-GIL פעיל, רק thread אחד רץ בכל רגע, והפיצול לא מוסיף מהירות.</p>
<p>בסוף, ציין בעצמך את הגבול של העיצוב: הוא עובד לכל תהליך בנפרד. על פני 20 Pod-ים צריך store משותף, כמו Redis עם סקריפט Lua, או לקבל מגבלה של <code>global / N</code> בכל Pod. השיעור על <a href="#/lesson/pr-rate-limiters">rate limiters</a> ממשיך משם.</p>
<p>השתמשנו ב-Strategy, ב-state machine וב-Observer. איך יודעים מתי pattern עוזר, ומתי הוא רק מוסיף מחלקות?</p>`
      }
    },
    {
      h: { en: "SOLID, patterns and concurrency without overengineering", he: "SOLID, patterns ו-concurrency בלי overengineering" },
      body: {
        en: `<p>A pattern needs a reason, and the reason has to be in the prompt. In the table, the middle column holds the words to listen for:</p>
<table>
<tr><th>Pattern</th><th>Reach for it when the prompt says...</th><th>LLD example</th></tr>
<tr><td><strong>Strategy</strong></td><td>"pricing / scheduling / eviction may change"</td><td>PricingStrategy, Dispatcher, eviction policy in a cache</td></tr>
<tr><td><strong>State</strong></td><td>"behaves differently depending on mode"</td><td>Elevator, vending machine (idle, has-money, dispensing), order lifecycle</td></tr>
<tr><td><strong>Observer</strong></td><td>"notify displays / users when X happens"</td><td>Level display boards, seat-availability updates, stock alerts</td></tr>
<tr><td><strong>Factory</strong></td><td>"create the right subtype from config or input"</td><td><code>Spot.from_config(row)</code>, piece creation in chess, notification channel by type</td></tr>
</table>
<p>If you didn't hear one of these, you probably don't need the pattern. Interviewers mark down <strong>overengineering</strong>: an interface with one implementation and no stated reason, abstract factories for two classes, or inheritance like <code>Car(Vehicle)</code> and <code>Truck(Vehicle)</code> when the only difference is a size field. A <code>ParkingLot</code> singleton is on the list too, because it makes testing hard; just pass the instance around (see <a href="#/lesson/pr-singletons">singletons</a>). YAGNI, "you aren't gonna need it", is a valid answer: "I'd keep this a plain function until a second pricing rule appears."</p>
<p><strong>Concurrency</strong> is where many candidates lose the "senior" signal. In memory, one lock has to cover the check and the action together, as in <code>park()</code> above. If you need more throughput, use a lock per level. Never hold a lock while doing I/O.</p>
<p>In a real system there are many processes, so the lock moves into the data store. Here are three ways to do it. In each one, ask what the second caller gets:</p>
<pre>-- claim a spot or seat atomically: exactly one caller gets rowcount = 1
UPDATE seats SET held_by = $user, held_until = now() + interval '10 minutes'
 WHERE show_id = $show AND seat_no = $seat
   AND (held_by IS NULL OR held_until &lt; now());

-- or grab ANY free spot without queueing behind other gates
SELECT id FROM spots WHERE lot_id = $1 AND size &gt;= $2 AND vehicle IS NULL
 ORDER BY size LIMIT 1 FOR UPDATE SKIP LOCKED;

# Redis seat hold with expiry (confirm later in the DB with a UNIQUE constraint)
SET hold:show42:seat17 user:913 NX EX 600</pre>
<p>In the first, the second caller updates zero rows and knows that the seat is gone. In the second, <code>SKIP LOCKED</code> makes the other gate skip the locked row and take a different spot. In the third, <code>NX</code> means "only if the key doesn't exist", so the second <code>SET</code> fails, and <code>EX 600</code> removes the hold after ten minutes.</p>
<blockquote>⚠️ Production tip: a hold needs an expiry, and the final booking needs a database constraint (<code>UNIQUE(show_id, seat_no)</code> on bookings). The Redis hold only improves the user's experience. The constraint is what guarantees correctness.</blockquote>
<p>Back to the empty editor and "design a parking lot". You now know what to do with the first five minutes, which classes to write, and what to say about the two gates. What to remember: nouns become classes, each class gets one job, every pattern needs a reason from the prompt, and there is working code by minute 38. For the races themselves, continue with <a href="#/lesson/pr-race-deadlock">race conditions and deadlocks</a>; for the other kind of design round, with <a href="#/lesson/sd-interview-deep-dives">deep dives in the system design interview</a>.</p>`,
        he: `<p>לכל pattern צריכה להיות סיבה, והסיבה צריכה להופיע בשאלה. בעמודה האמצעית של הטבלה נמצאות המילים שכדאי להקשיב להן:</p>
<table>
<tr><th>Pattern</th><th>מוציאים אותו כשהשאלה אומרת...</th><th>דוגמה ב-LLD</th></tr>
<tr><td><strong>Strategy</strong></td><td>"התמחור / התזמון / ה-eviction עשויים להשתנות"</td><td>PricingStrategy, Dispatcher, מדיניות eviction ב-cache</td></tr>
<tr><td><strong>State</strong></td><td>"מתנהג אחרת לפי מצב"</td><td>מעלית, מכונת ממכר (ממתינה, יש כסף, מוציאה מוצר), מחזור חיים של הזמנה</td></tr>
<tr><td><strong>Observer</strong></td><td>"להודיע לשלטים / למשתמשים כש-X קורה"</td><td>שלטי קומה, עדכוני זמינות כיסאות, התראות מלאי</td></tr>
<tr><td><strong>Factory</strong></td><td>"ליצור את תת-הסוג הנכון מקונפיגורציה או קלט"</td><td><code>Spot.from_config(row)</code>, יצירת כלים בשחמט, ערוץ התראה לפי סוג</td></tr>
</table>
<p>אם לא שמעת אחת מהן, כנראה שאתה לא צריך את ה-pattern. מראיינים מורידים ניקוד על <strong>overengineering</strong>: interface עם מימוש אחד בלי סיבה מוצהרת, abstract factories לשתי מחלקות, או ירושה כמו <code>Car(Vehicle)</code> ו-<code>Truck(Vehicle)</code> כשההבדל היחיד הוא שדה גודל. גם <code>ParkingLot</code> כ-singleton ברשימה, כי הוא מקשה על בדיקות; פשוט מעבירים את המופע (ראה <a href="#/lesson/pr-singletons">singletons</a>). העיקרון YAGNI, "לא תצטרך את זה", הוא תשובה לגיטימית: "הייתי משאיר את זה פונקציה פשוטה עד שיופיע כלל תמחור שני".</p>
<p>ב-<strong>concurrency</strong> הרבה מועמדים מאבדים את סימן ה-senior. בזיכרון, lock אחד צריך לכסות את הבדיקה ואת הפעולה יחד, כמו ב-<code>park()</code> למעלה. אם צריך יותר throughput, משתמשים ב-lock לכל קומה. אף פעם לא מחזיקים lock בזמן I/O.</p>
<p>במערכת אמיתית יש הרבה תהליכים, ולכן ה-lock עובר אל ה-store. הנה שלוש דרכים לעשות את זה. בכל אחת שאל את עצמך מה מקבל מי שהגיע שני:</p>
<pre>-- claim a spot or seat atomically: exactly one caller gets rowcount = 1
UPDATE seats SET held_by = $user, held_until = now() + interval '10 minutes'
 WHERE show_id = $show AND seat_no = $seat
   AND (held_by IS NULL OR held_until &lt; now());

-- or grab ANY free spot without queueing behind other gates
SELECT id FROM spots WHERE lot_id = $1 AND size &gt;= $2 AND vehicle IS NULL
 ORDER BY size LIMIT 1 FOR UPDATE SKIP LOCKED;

# Redis seat hold with expiry (confirm later in the DB with a UNIQUE constraint)
SET hold:show42:seat17 user:913 NX EX 600</pre>
<p>בראשונה, השני מעדכן אפס שורות, ויודע שהכיסא כבר תפוס. בשנייה, <code>SKIP LOCKED</code> גורם לשער השני לדלג על השורה הנעולה ולקחת חניה אחרת. בשלישית, <code>NX</code> אומר "רק אם ה-key לא קיים", ולכן ה-<code>SET</code> השני נכשל, ו-<code>EX 600</code> מסיר את ה-hold אחרי עשר דקות.</p>
<blockquote>⚠️ טיפ לפרודקשן: hold צריך תפוגה, וההזמנה הסופית צריכה constraint ב-DB (<code>UNIQUE(show_id, seat_no)</code> על טבלת ההזמנות). ה-hold ב-Redis רק משפר את חוויית המשתמש. ה-constraint הוא מה שמבטיח נכונות.</blockquote>
<p>בחזרה ל-editor הריק ול"תתכנן חניון". עכשיו אתה יודע מה לעשות בחמש הדקות הראשונות, אילו מחלקות לכתוב ומה לומר על שני השערים. מה לזכור: שמות עצם הופכים למחלקות, לכל מחלקה תפקיד אחד, לכל pattern סיבה מתוך השאלה, ועד דקה 38 יש קוד שעובד. על ה-races עצמם המשך אל <a href="#/lesson/pr-race-deadlock">race conditions ו-deadlocks</a>, ועל הסוג השני של סבב התכנון אל <a href="#/lesson/sd-interview-deep-dives">deep dives בראיון system design</a>.</p>`
      }
    }
  ],
  diagram: `ParkingLot ──has──> Spot* (size, level, vehicle?)        Elevator state machine
    │  park(v) -> Ticket   [lock]                           IDLE ──request──> MOVING
    │  leave(id) -> cents                                   MOVING ──arrive──> DOORS_OPEN
    └──uses──> PricingStrategy (ABC)                        DOORS_OPEN ──stops left──> MOVING
                 ├── HourlyWithDailyCap                     DOORS_OPEN ──no stops──> IDLE
                 └── WeekendFlat   <- new rule = new class  any ──fault──> OUT_OF_SERVICE
Dispatcher.pick(cars, floor) -> Elevator   (Strategy)       MOVING ─X─> IDLE (illegal)`,
  handsOn: [
    { cmd: "python3 -c \"from collections import OrderedDict as O; d=O(a=1,b=2,c=3); d.move_to_end('a'); d.popitem(last=False); print(list(d))\"", what: { en: "The LRU primitive in one line: touch 'a', evict the least recently used ('b'). Prints ['c', 'a'].", he: "ה-primitive של LRU בשורה אחת: נוגעים ב-'a', מפנים את מי שהכי פחות בשימוש ('b'). מדפיס ['c', 'a']." } },
    { cmd: "python3 -c \"from enum import IntEnum; S=IntEnum('S','MOTO COMPACT LARGE'); print([s.name for s in S if s >= S.COMPACT])\"", what: { en: "Ordered enums let 'a smaller vehicle fits a bigger spot' be a one-line comparison instead of an if-chain.", he: "Enum-ים מסודרים הופכים את 'רכב קטן נכנס לחניה גדולה' להשוואה בשורה אחת במקום שרשרת if." } },
    { cmd: "python3 -m pytest -q test_parking.py", what: { en: "Write 3 tests for the parking lot with a fake clock: lot full raises, a 25-hour stay costs one daily cap plus one hour, a used ticket raises KeyError. If you can't test it without sleep, inject the clock.", he: "כתוב 3 בדיקות לחניון עם שעון מזויף: חניון מלא זורק שגיאה, שהייה של 25 שעות עולה תקרה יומית ועוד שעה, כרטיס משומש זורק KeyError. אם אי אפשר לבדוק בלי sleep, תזריק את השעון." } },
    { cmd: "python3 -X importtime -c \"import abc, dataclasses, enum\" 2>&1 | tail -3", what: { en: "Sanity check that the standard library is all you need for an LLD round: abc, dataclasses, enum, threading, collections.", he: "בדיקת שפיות שהספרייה הסטנדרטית היא כל מה שצריך לסבב LLD: abc, dataclasses, enum, threading, collections." } }
  ],
  mnemonic: {
    en: "\"Use cases, Nouns, Jobs, Links, Signatures, Code, Change\": U-N-J-L-S-C-C. And: a pattern needs a reason that is in the prompt.",
    he: "\"Use cases, שמות עצם, תפקידים, קשרים, חתימות, קוד, שינוי\". ועוד כלל: לכל pattern צריכה להיות סיבה שכתובה בשאלה."
  },
  pitfalls: [
    { en: "Drawing a big class diagram for 25 minutes and never writing code. Most LLD rubrics require working code for the core flow; get to park()/leave() by minute 22.", he: "לצייר דיאגרמת מחלקות גדולה 25 דקות ולא לכתוב קוד. רוב מחווני ה-LLD דורשים קוד עובד ל-flow המרכזי; תגיע ל-park() ו-leave() עד דקה 22." },
    { en: "Modeling every noun as a class and every variation as a subclass (Car, Truck, Motorcycle each overriding nothing). Use a field until behavior differs.", he: "למדל כל שם עצם כמחלקה וכל וריאציה כתת-מחלקה (Car, Truck, Motorcycle שאף אחת לא דורסת כלום). משתמשים בשדה עד שההתנהגות שונה." },
    { en: "Ignoring concurrency: two gates calling park() can hand out the same spot. Name the race and guard check-then-act with a lock in memory or a conditional UPDATE in the database.", he: "להתעלם מ-concurrency: שני שערים שקוראים ל-park() יכולים לתת את אותה חניה. תן שם ל-race ושמור על check-then-act עם lock בזיכרון או UPDATE מותנה ב-DB." },
    { en: "Hard-coding datetime.now() / time.time() inside logic, which makes pricing and rate limiting untestable and vulnerable to wall-clock jumps. Inject a clock; use monotonic time for durations.", he: "לקודד datetime.now() או time.time() בתוך הלוגיקה, מה שהופך תמחור ו-rate limiting לבלתי בדיקים ופגיעים לקפיצות שעון. מזריקים שעון; משתמשים בזמן monotonic למשכי זמן." }
  ],
  interview: [
    {
      q: { en: "Design a vending machine. Where do you start and which pattern fits?", he: "תתכנן מכונת ממכר. מאיפה אתה מתחיל ואיזה pattern מתאים?" },
      a: { en: "Clarify: coins only or cards too, change-making, multiple selections, refunds, out-of-stock. Entities: Machine, Slot(product, price, qty), Inventory, CoinBox, Transaction. Behavior depends on mode (Idle, HasMoney, Dispensing, OutOfService), so a state machine: start with an Enum + transition table, and move to the State pattern if each state grows real logic. Payment methods are a Strategy. Core code: insert_money(), select(slot) which validates qty and balance, dispenses, returns change via a greedy algorithm over coin denominations (and fails safely if exact change is impossible). Edge cases: cancel returns the inserted money, a dispense failure rolls back qty and refunds. Concurrency is a single physical user, so one lock is plenty.", he: "בירור: רק מטבעות או גם כרטיס, החזרת עודף, כמה בחירות, החזרים, מוצר שאזל. ישויות: Machine, Slot(product, price, qty), Inventory, CoinBox, Transaction. ההתנהגות תלויה במצב (Idle, HasMoney, Dispensing, OutOfService), אז state machine: מתחילים ב-Enum וטבלת מעברים, ועוברים ל-State pattern אם בכל מצב מצטברת לוגיקה אמיתית. אמצעי התשלום הם Strategy. קוד ליבה: insert_money(), ו-select(slot) שבודק כמות ויתרה, מוציא מוצר, ומחזיר עודף באלגוריתם חמדני על ערכי המטבעות (ונכשל בבטחה אם אי אפשר לתת עודף מדויק). מקרי קצה: ביטול מחזיר את הכסף, כישלון בהוצאת המוצר מחזיר את הכמות ומזכה. Concurrency: יש משתמש פיזי אחד, אז lock אחד מספיק." }
    },
    {
      q: { en: "Your parking lot works. The interviewer says: now 3 lots, 40 gates, and a mobile app that reserves spots. What changes?", he: "החניון שלך עובד. המראיין אומר: עכשיו 3 חניונים, 40 שערים ואפליקציה שמזמינה חניות מראש. מה משתנה?" },
      a: { en: "The in-memory lock no longer works across processes, so the source of truth moves to a database: spots(id, lot_id, size, state, held_by, held_until) and tickets. Claiming a spot becomes a conditional UPDATE or SELECT ... FOR UPDATE SKIP LOCKED so 40 gates don't queue on one row. Reservations are holds with expiry; a sweeper or the conditional predicate (held_until < now()) frees abandoned ones. The class design survives: ParkingLot becomes a service with the same park/leave interface, backed by a SpotRepository (Dependency Inversion), and PricingStrategy is untouched. Gates keep working offline briefly by issuing tickets locally and reconciling, which is a trade-off worth naming.", he: "ה-lock בזיכרון כבר לא עובד בין תהליכים, אז מקור האמת עובר ל-DB: טבלת spots עם id, lot_id, size, state, held_by ו-held_until, וטבלת כרטיסים. תפיסת חניה הופכת ל-UPDATE מותנה או ל-SELECT ... FOR UPDATE SKIP LOCKED, כדי ש-40 שערים לא יעמדו בתור על שורה אחת. הזמנות הן holds עם תפוגה; תהליך ניקוי או התנאי (held_until < now()) משחרר הזמנות נטושות. עיצוב המחלקות שורד: ParkingLot הופך לשירות עם אותו interface של park ו-leave, שמגובה ב-SpotRepository (Dependency Inversion), ו-PricingStrategy לא נגעו בו. השערים ממשיכים לעבוד זמן קצר בלי רשת ע\"י הנפקת כרטיסים מקומית ויישור אחר כך, וזה trade-off ששווה לציין." }
    },
    {
      q: { en: "When would you NOT use the State pattern for an elevator?", he: "מתי לא היית משתמש ב-State pattern למעלית?" },
      a: { en: "When there are few states and the per-state behavior is mostly 'which transitions are legal'. An Enum plus a transition table is shorter, shows the whole machine at a glance, and makes illegal transitions easy to test. The State pattern pays off when each state has distinct logic for several events (fire mode ignores hall calls and returns to the lobby, maintenance mode accepts only key-switch commands) and the if-chains in one class start to duplicate.", he: "כשיש מעט מצבים וההתנהגות בכל מצב היא בעיקר 'אילו מעברים חוקיים'. Enum וטבלת מעברים קצרים יותר, מראים את כל המכונה במבט אחד, והופכים מעברים לא חוקיים לקלים לבדיקה. State pattern משתלם כשלכל מצב יש לוגיקה נפרדת לכמה אירועים (מצב כבאים מתעלם מקריאות מהקומות וחוזר ללובי, מצב תחזוקה מקבל רק פקודות מפתח) ושרשראות ה-if במחלקה אחת מתחילות לחזור על עצמן." }
    }
  ],
  quiz: [
    {
      q: { en: "The interviewer asks to add 'first 30 minutes free on weekends'. In a good design, what changes?", he: "המראיין מבקש להוסיף 'חצי שעה ראשונה חינם בסופ\"ש'. בעיצוב טוב, מה משתנה?" },
      options: [
        { en: "ParkingLot.leave() gets a new if-branch", he: "ב-ParkingLot.leave() נוסף ענף if חדש" },
        { en: "A new PricingStrategy class, wired in where the lot is constructed", he: "מחלקת PricingStrategy חדשה, שמחוברת במקום שבו בונים את החניון" },
        { en: "Ticket gets a weekend flag and Spot computes the price", he: "ל-Ticket נוסף דגל סופ\"ש ו-Spot מחשב את המחיר" },
        { en: "A new subclass WeekendParkingLot(ParkingLot)", he: "תת-מחלקה חדשה בשם WeekendParkingLot שיורשת מ-ParkingLot" }
      ],
      answer: 1,
      explain: { en: "Pricing varies independently of allocation, so it's a Strategy: a new rule is a new class, and the lot is closed for modification.", he: "התמחור משתנה בנפרד מההקצאה, ולכן הוא Strategy: כלל חדש הוא מחלקה חדשה, והחניון סגור לשינויים." }
    },
    {
      q: { en: "Two gates call park() at the same moment and both see spot 17 free. What is this and what fixes it in a single process?", he: "שני שערים קוראים ל-park() באותו רגע ושניהם רואים את חניה 17 פנויה. מה זה ומה מתקן את זה בתהליך אחד?" },
      options: [
        { en: "A deadlock; add a timeout", he: "Deadlock; מוסיפים timeout" },
        { en: "A check-then-act race; hold one lock across the check and the update", he: "Race של check-then-act; מחזיקים lock אחד על הבדיקה ועל העדכון יחד" },
        { en: "A memory leak; use weak references", he: "דליפת זיכרון; משתמשים ב-weak references" },
        { en: "Not a problem because the GIL serializes Python code", he: "זו לא בעיה כי ה-GIL מסדר את קוד ה-Python בתור" }
      ],
      answer: 1,
      explain: { en: "The GIL makes single bytecodes atomic, not your multi-step check + pop + assign. The lock must cover the whole critical section.", he: "ה-GIL הופך bytecode בודד לאטומי, לא את הבדיקה, ה-pop וההשמה שלך יחד. ה-lock חייב לכסות את כל הקטע הקריטי." }
    },
    {
      q: { en: "Why does the in-memory rate limiter evict keys with an LRU?", he: "למה ה-rate limiter בזיכרון מפנה keys עם LRU?" },
      options: [
        { en: "To make allow() faster than O(1)", he: "כדי ש-allow() יהיה מהיר מ-O(1)" },
        { en: "To bound memory: a scan over millions of IPs would otherwise grow the map forever", he: "כדי לחסום את הזיכרון: סריקה של מיליוני IP-ים הייתה מגדילה את המפה לנצח" },
        { en: "Because token buckets expire automatically", he: "כי token buckets פגים מעצמם" },
        { en: "To share limits across Pods", he: "כדי לשתף מגבלות בין Pod-ים" }
      ],
      answer: 1,
      explain: { en: "Every new key allocates a bucket. Without a cap, untrusted input controls your memory. Evicting the least-recently-seen key is safe because an idle key's bucket would be full anyway.", he: "כל key חדש מקצה bucket. בלי תקרה, קלט לא אמין שולט בזיכרון שלך. פינוי ה-key שנראה הכי מזמן בטוח, כי ה-bucket של key שלא היה בשימוש היה מלא בכל מקרה." }
    },
    {
      q: { en: "Which is a sign of overengineering in an LLD answer?", he: "מה מהבאים הוא סימן ל-overengineering בתשובת LLD?" },
      options: [
        { en: "A transition table for the elevator states", he: "טבלת מעברים למצבי המעלית" },
        { en: "Injecting a clock for testability", he: "הזרקת שעון בשביל בדיקות" },
        { en: "An AbstractVehicleFactory, a Singleton lot and an interface per class, with one implementation each", he: "AbstractVehicleFactory, חניון כ-Singleton ו-interface לכל מחלקה, עם מימוש אחד לכל אחד" },
        { en: "A Strategy for pricing after being told pricing rules change often", he: "Strategy לתמחור אחרי שנאמר לך שכללי התמחור משתנים הרבה" }
      ],
      answer: 2,
      explain: { en: "Patterns should be justified by a requirement. Abstractions with one implementation and a singleton add indirection and hurt testing without buying flexibility you were asked for.", he: "Patterns צריכים הצדקה מדרישה. הפשטות עם מימוש אחד ו-singleton מוסיפים עקיפות ופוגעים בבדיקות, בלי לקנות גמישות שמישהו ביקש." }
    }
  ],
  related: ["pr-solid", "pr-design-patterns", "pr-race-deadlock", "pr-singletons", "pr-rate-limiters", "sd-interview-deep-dives"]
});

window.INFRA.glossary.push(
  { term: "Low-level design (LLD)", track: "architecture", aliases: ["LLD", "object-oriented design interview", "OOD"], def: { en: "The interview round (and design level) about classes, interfaces, state and methods inside one component, with working code for the core paths, as opposed to services and data stores in HLD.", he: "סבב הראיון (ורמת העיצוב) שעוסק במחלקות, interfaces, state ומתודות בתוך רכיב אחד, עם קוד עובד למסלולי הליבה, בניגוד לשירותים ו-data stores ב-HLD." }, lesson: "sd-low-level-design" },
  { term: "Strategy pattern", track: "architecture", def: { en: "Encapsulating an interchangeable algorithm (pricing, dispatching, eviction) behind one interface so a new variant is a new class, not an edit to the caller.", he: "עטיפת אלגוריתם שאפשר להחליף (תמחור, שיבוץ, eviction) מאחורי interface אחד, כך שווריאנט חדש הוא מחלקה חדשה ולא עריכה של הקוד שקורא לו." }, lesson: "sd-low-level-design" },
  { term: "State pattern", track: "architecture", def: { en: "One class per state of an object, each handling events its own way; worth it when states have substantially different behavior, otherwise an enum plus a transition table is simpler.", he: "מחלקה לכל מצב של אובייקט, וכל אחת מטפלת באירועים בדרך שלה; משתלם כשלמצבים יש התנהגות שונה מהותית, אחרת Enum וטבלת מעברים פשוטים יותר." }, lesson: "sd-low-level-design" },
  { term: "Observer pattern", track: "architecture", aliases: ["pub/sub in-process"], def: { en: "Subjects publish events and registered observers react, so the publisher doesn't know who listens (display boards subscribing to spot-freed events).", he: "אובייקט מפרסם אירועים ו-observers רשומים מגיבים, כך שהמפרסם לא יודע מי מאזין (שלטים שנרשמים לאירועי 'חניה התפנתה')." }, lesson: "sd-low-level-design" }
);

// ---------------------------------------------------------------------------
// 2. Replication topologies
// ---------------------------------------------------------------------------
const REPL_PG = `<pre># postgresql.conf on the primary
synchronous_commit = on                        # off | local | remote_write | on | remote_apply
synchronous_standby_names = 'ANY 1 (replica_a, replica_b)'   # quorum commit (PG 10+)
#   'FIRST 1 (replica_a, replica_b)'  = priority: a is sync, b takes over if a dies

-- per transaction: a 'like' doesn't need to wait for a replica, a payment does
BEGIN; SET LOCAL synchronous_commit = local;  INSERT INTO likes ...;  COMMIT;
BEGIN; SET LOCAL synchronous_commit = remote_apply; UPDATE balances ...; COMMIT;

-- who is sync right now, and how far behind is everyone
SELECT application_name, sync_state, write_lag, flush_lag, replay_lag
  FROM pg_stat_replication;
 application_name | sync_state | write_lag       | flush_lag       | replay_lag
------------------+------------+-----------------+-----------------+-----------------
 replica_a        | quorum     | 00:00:00.000412 | 00:00:00.000903 | 00:00:00.001877
 replica_b        | quorum     | 00:00:00.000530 | 00:00:00.001104 | 00:00:00.212340</pre>`;

const REPL_MYSQL = `<pre>-- MySQL 8.x semi-sync (plugin names use 'source'/'replica' since 8.0.26)
INSTALL PLUGIN rpl_semi_sync_source SONAME 'semisync_source.so';
SET GLOBAL rpl_semi_sync_source_enabled = 1;
SET GLOBAL rpl_semi_sync_source_wait_point = 'AFTER_SYNC';   -- lossless (default)
SET GLOBAL rpl_semi_sync_source_timeout = 10000;             -- ms; then silently falls back to async!
SHOW STATUS LIKE 'Rpl_semi_sync_source_status';              -- OFF = you are async right now

-- Group Replication / InnoDB Cluster members and mode
SELECT member_host, member_state, member_role FROM performance_schema.replication_group_members;</pre>`;

const REPL_MERKLE = `<pre>Replica A range (0..2^64)              Replica B
          H(root)=9f3c                       H(root)=71aa      &lt;- differ, descend
         /          \\                       /          \\
     H=ab12        H=c0de               H=ab12        H=e77f   &lt;- left equal: skip half
                  /      \\                            /      \\
               H=11     H=22                       H=11     H=93  &lt;- only this leaf range streams
Compare O(log n) hashes instead of shipping every row.</pre>`;

window.INFRA.lessons.push({
  id: "sd-replication-topologies",
  track: "architecture",
  order: 31,
  icon: "🔁",
  level: 3,
  minutes: 22,
  title: {
    en: "Replication Topologies: Single-Leader, Multi-Leader, Leaderless (Quorums, Hinted Handoff, Merkle Repair, Gossip)",
    he: "טופולוגיות Replication: Single-Leader, Multi-Leader, Leaderless (Quorums, Hinted Handoff, תיקון עם Merkle, Gossip)"
  },
  tldr: {
    en: "Who may accept a write decides everything else: one leader gives a single order and easy reasoning but a failover story; many leaders give local writes and availability but conflicts you must resolve; no leader (Dynamo-style) gives tunable quorums and no failover at all, paid for with hinted handoff, read repair and Merkle-tree anti-entropy. Real systems mix them: Raft gives every range its own single leader.",
    he: "מי מורשה לקבל write קובע את כל השאר: leader אחד נותן סדר יחיד וחשיבה פשוטה, אבל צריך סיפור failover; כמה leaders נותנים writes מקומיים וזמינות, אבל קונפליקטים שצריך לפתור; בלי leader בכלל (בסגנון Dynamo) מקבלים quorums מתכווננים ואפס failover, ומשלמים ב-hinted handoff, ב-read repair וב-anti-entropy עם Merkle trees. מערכות אמיתיות מערבבות: Raft נותן לכל range את ה-leader היחיד שלו."
  },
  intro: {
    en: `<p>A customer edits their profile, presses Save, and the page comes back with the old name. They press Save again. In the logs both writes succeeded, and the database is healthy. The page was simply read from a replica that hadn't received the change yet.</p>
<p>The same week somebody asks whether the shop could accept orders in Europe and in the US at once, and a third person suggests Cassandra, because "it has no leader, so nothing can fail". All three conversations are about one decision: which copy of the data is allowed to accept a write.</p>
<p>In this lesson we'll look at the three possible answers and at the price of each one. By the end you'll be able to say what happens in each design when a node dies, when two people change the same row, and when a replica falls behind. You'll also be able to fix the profile page.</p>`,
    he: `<p>לקוח עורך את הפרופיל שלו, לוחץ על שמירה, והדף חוזר עם השם הישן. הוא לוחץ שוב. בלוגים שתי הכתיבות הצליחו, וה-DB בריא. הדף פשוט נקרא מ-replica שעוד לא קיבלה את השינוי.</p>`
  },
  analogy: {
    en: "A newsroom. Single-leader: one editor-in-chief approves every change and faxes copies to the branches; if she's out sick, someone must be promoted. Multi-leader: each city desk edits its own copy and they sync at night, so two desks may rewrite the same headline differently. Leaderless: any three of five editors can approve; when you read, you ask three and take the newest version, and whoever was on vacation gets a pile of notes (hints) on their desk when they return.",
    he: "חדר חדשות. Single-leader: עורכת ראשית אחת מאשרת כל שינוי ושולחת עותקים לסניפים; אם היא חולה, מישהו צריך לקבל קידום. Multi-leader: כל דסק עירוני עורך עותק משלו והם מסתנכרנים בלילה, אז שני דסקים יכולים לשכתב את אותה כותרת אחרת. Leaderless: כל שלושה מתוך חמישה עורכים יכולים לאשר; כשקוראים, שואלים שלושה ולוקחים את הגרסה החדשה ביותר, ומי שהיה בחופש מוצא ערימת פתקים (hints) על השולחן כשהוא חוזר."
  },
  sections: [
    {
      h: { en: "Three topologies, one table", he: "שלוש טופולוגיות, טבלה אחת" },
      body: {
        en: `<p>The lesson on <a href="#/lesson/db-replication">database replication</a> shows how a primary ships its log and why replicas lag. This one goes a step up, to the question of <em>who accepts writes</em>. It can be one node, several nodes, or any node.</p>
<p>Read the table by columns. In each one, look at how the row about write order leads to the row about conflicts:</p>
<table>
<tr><th></th><th>Single-leader</th><th>Multi-leader</th><th>Leaderless (Dynamo-style)</th></tr>
<tr><td>Who accepts writes</td><td>One node (per shard / per range)</td><td>Several nodes, usually one per region or DC</td><td>Any replica; client or coordinator writes to W of N</td></tr>
<tr><td>Write order</td><td>Total order = the leader's log</td><td>No global order; concurrent writes possible</td><td>No order; versions compared by timestamp or version vector</td></tr>
<tr><td>Conflicts</td><td>Impossible (except split brain)</td><td>Normal; need LWW, CRDTs or app merge</td><td>Normal; LWW per cell (Cassandra) or siblings (Riak)</td></tr>
<tr><td>Node failure</td><td>Failover: detect, elect, fence old leader (seconds)</td><td>Other leaders keep writing</td><td>Nothing to fail over; quorum just uses other replicas</td></tr>
<tr><td>Typical write latency</td><td>Local to leader (+ sync replica RTT)</td><td>Local region</td><td>Slowest of the W fastest replicas</td></tr>
<tr><td>Examples</td><td>Postgres, MySQL, MongoDB replica set, Kafka partition, Redis</td><td>MySQL Group Replication multi-primary, Galera, DynamoDB global tables (MREC), CouchDB, EDB Postgres Distributed</td><td>Cassandra, ScyllaDB, Riak, Voldemort, the 2007 Dynamo paper</td></tr>
</table>
<p>With one leader there is one order, so conflicts can't happen, but somebody has to replace the leader when it dies. With several leaders or none, a dead node is a small event, but two writes can meet and you must decide what to do with them. No column is free of problems; you choose which problem you prefer to handle.</p>
<blockquote>💡 A precise point that interviewers like: <strong>DynamoDB the service is not leaderless</strong>. Each partition is a Multi-Paxos group of 3 replicas across AZs, with an elected leader that takes the writes and serves strongly consistent reads (USENIX ATC 2022 paper). "Dynamo-style" refers to the 2007 Dynamo paper, whose ideas live on in Cassandra and Riak. In the same way CockroachDB, Spanner, TiDB and YugabyteDB are <strong>single-leader per range</strong> (Raft or Paxos), with thousands of leaders spread across the cluster.</blockquote>
<p>Most systems you'll meet have a single leader, so let's start there. When the leader tells the client "saved", what exactly was saved, and where?</p>`,
        he: `<p>השיעור על <a href="#/lesson/db-replication">replication ב-DB</a> מראה איך primary שולח את הלוג שלו ולמה replicas מפגרות. כאן אנחנו עולים מדרגה, לשאלה <em>מי מקבל writes</em>. זה יכול להיות node אחד, כמה nodes, או כל node.</p>
<p>קרא את הטבלה לפי עמודות. בכל אחת, ראה איך השורה על סדר ה-writes מובילה לשורה על קונפליקטים:</p>
<table>
<tr><th></th><th>Single-leader</th><th>Multi-leader</th><th>Leaderless (בסגנון Dynamo)</th></tr>
<tr><td>מי מקבל writes</td><td>Node אחד (לכל shard או range)</td><td>כמה nodes, בדרך כלל אחד לכל region או DC</td><td>כל replica; הלקוח או ה-coordinator כותב ל-W מתוך N</td></tr>
<tr><td>סדר ה-writes</td><td>סדר מלא = הלוג של ה-leader</td><td>אין סדר גלובלי; writes מקבילים אפשריים</td><td>אין סדר; משווים גרסאות לפי timestamp או version vector</td></tr>
<tr><td>קונפליקטים</td><td>בלתי אפשריים (חוץ מ-split brain)</td><td>שגרתיים; צריך LWW, CRDTs או merge באפליקציה</td><td>שגרתיים; LWW לכל תא (Cassandra) או siblings (Riak)</td></tr>
<tr><td>נפילת node</td><td>Failover: לזהות, לבחור, לגדר את ה-leader הישן (שניות)</td><td>שאר ה-leaders ממשיכים לכתוב</td><td>אין מה להעביר; ה-quorum פשוט משתמש ב-replicas אחרות</td></tr>
<tr><td>Latency טיפוסי ל-write</td><td>מקומי ל-leader (ועוד RTT ל-replica סינכרונית)</td><td>ה-region המקומי</td><td>האיטית מבין W ה-replicas המהירות</td></tr>
<tr><td>דוגמאות</td><td>Postgres, MySQL, MongoDB replica set, partition של Kafka, Redis</td><td>MySQL Group Replication במצב multi-primary, Galera, DynamoDB global tables (MREC), CouchDB, EDB Postgres Distributed</td><td>Cassandra, ScyllaDB, Riak, Voldemort, מאמר Dynamo מ-2007</td></tr>
</table>
<p>עם leader אחד יש סדר אחד, ולכן אין קונפליקטים, אבל מישהו צריך להחליף את ה-leader כשהוא נופל. עם כמה leaders, או בלי אף אחד, נפילה של node היא אירוע קטן, אבל שני writes יכולים להיפגש ואתה צריך להחליט מה עושים איתם. אין עמודה בלי בעיות; אתה בוחר באיזו בעיה אתה מעדיף לטפל.</p>
<blockquote>💡 נקודת דיוק שמראיינים אוהבים: <strong>השירות DynamoDB הוא לא leaderless</strong>. כל partition הוא קבוצת Multi-Paxos של 3 replicas על פני AZs, עם leader נבחר שמקבל את ה-writes ומגיש strongly consistent reads (מאמר USENIX ATC 2022). הביטוי "בסגנון Dynamo" מתייחס למאמר מ-2007, שהרעיונות שלו חיים ב-Cassandra וב-Riak. באותו אופן CockroachDB, Spanner, TiDB ו-YugabyteDB הם <strong>single-leader לכל range</strong> (עם Raft או Paxos), ואלפי leaders מפוזרים על ה-cluster.</blockquote>
<p>ברוב המערכות שתפגוש יש leader יחיד, אז נתחיל שם. כשה-leader אומר ללקוח "נשמר", מה בדיוק נשמר, ואיפה?</p>`
      }
    },
    {
      h: { en: "Single leader: what does \"committed\" promise?", he: "Single-leader: מה מבטיחה המילה \"committed\"?" },
      body: {
        en: `<p>The knob is <em>when the leader says "committed"</em>. It can answer right away and copy to the replicas later (async), or wait for them (sync). Postgres lets you choose for every transaction. In this sample, compare the two <code>SET LOCAL</code> lines, and then the lag of the two replicas at the end:</p>
${REPL_PG}
<p>A like waits only for the local disk, and a payment waits until a replica has applied it. Between those two there are more levels. With <strong>remote_write</strong> the replica has handed the data to its operating system, so it survives a crash of the primary, but not a crash of the replica's OS at the same time. With <strong>on</strong> the replica has flushed the WAL to disk. With <strong>remote_apply</strong> it has replayed the change, so a read on that replica already sees it, at a cost in latency.</p>
<p>The setting <code>ANY 1 (a, b)</code> is called a <strong>quorum commit</strong>, and it's usually the best balance. You lose nothing in any single failure (RPO of zero), and one slow replica, like b with its 212 ms, doesn't slow the commits. Compare that with a single named sync standby: when it dies, <strong>commits hang</strong> until somebody changes the configuration. Patroni's <code>synchronous_mode</code> does that change for you.</p>
<p>MySQL has the same idea with other names. Look for the line that has a timeout:</p>
${REPL_MYSQL}
<p><strong>Semi-sync</strong> waits until at least one replica has the transaction in its relay log: received, not yet applied. With <code>AFTER_SYNC</code> the source waits for that ack <em>before</em> it commits to its own storage engine, so no client ever sees a commit that the replica doesn't have. That's why it is called lossless.</p>
<p>The trap is the timeout. After 10 seconds without an ack, MySQL goes back to async and doesn't tell anyone, and your "zero RPO" is gone. Put an alert on <code>Rpl_semi_sync_source_status = OFF</code>.</p>
<p><strong>MySQL Group Replication</strong> (InnoDB Cluster) goes further, with a group protocol based on Paxos. A transaction commits only after a majority of the members, 9 at most, agree on its order. By default one member takes the writes. In multi-primary mode all of them do, and a step called <em>certification</em> handles collisions: if two members change the same row at once, the first in the group's order wins, and the other transaction is rolled back at commit time.</p>
<p>That last sentence already describes a conflict between two leaders. What happens when the leaders are too far apart to agree before every commit?</p>`,
        he: `<p>הכפתור הוא <em>מתי ה-leader אומר "committed"</em>. הוא יכול לענות מיד ולהעתיק ל-replicas אחר כך (async), או לחכות להן (sync). ב-Postgres אפשר לבחור לכל טרנזקציה. בדוגמה הזאת השווה בין שתי השורות של <code>SET LOCAL</code>, ואז בין ה-lag של שתי ה-replicas בסוף:</p>
${REPL_PG}
<p>לייק מחכה רק לדיסק המקומי, ותשלום מחכה עד ש-replica החילה אותו. בין השניים יש עוד רמות. ב-<strong>remote_write</strong> ה-replica מסרה את הנתונים למערכת ההפעלה שלה, ולכן הם שורדים קריסה של ה-primary, אבל לא קריסה בו-זמנית של ה-OS של ה-replica. ב-<strong>on</strong> ה-replica כתבה את ה-WAL לדיסק. ב-<strong>remote_apply</strong> היא כבר החילה את השינוי, ולכן read על אותה replica רואה אותו, במחיר של latency.</p>
<p>ההגדרה <code>ANY 1 (a, b)</code> נקראת <strong>quorum commit</strong>, ובדרך כלל היא האיזון הטוב ביותר. בכל כשל בודד לא מאבדים כלום (RPO אפס), ו-replica איטית אחת, כמו b עם ה-212 ms שלה, לא מאטה את ה-commits. השווה את זה ל-standby סינכרוני יחיד שמוגדר בשם: כשהוא נופל, <strong>ה-commits נתקעים</strong> עד שמישהו משנה את הקונפיגורציה. ה-<code>synchronous_mode</code> של Patroni עושה את השינוי הזה בשבילך.</p>
<p>ב-MySQL יש אותו רעיון בשמות אחרים. חפש את השורה שיש בה timeout:</p>
${REPL_MYSQL}
<p><strong>Semi-sync</strong> מחכה עד שלפחות replica אחת מחזיקה את הטרנזקציה ב-relay log שלה: התקבלה, עוד לא הוחלה. עם <code>AFTER_SYNC</code> ה-source מחכה ל-ack הזה <em>לפני</em> שהוא עושה commit ל-storage engine שלו, ולכן אף לקוח לא רואה commit שאין ל-replica. בגלל זה קוראים לזה lossless.</p>
<p>המלכודת היא ה-timeout. אחרי 10 שניות בלי ack, MySQL חוזר ל-async ולא מספר לאף אחד, וה"RPO אפס" שלך כבר לא קיים. הגדר התראה על <code>Rpl_semi_sync_source_status = OFF</code>.</p>
<p>ב-<strong>MySQL Group Replication</strong> (InnoDB Cluster) הולכים רחוק יותר, עם פרוטוקול קבוצתי שמבוסס על Paxos. טרנזקציה עושה commit רק אחרי שרוב החברים, לכל היותר 9, הסכימו על הסדר שלה. כברירת מחדל חבר אחד מקבל את ה-writes. במצב multi-primary כולם מקבלים, ושלב שנקרא <em>certification</em> מטפל בהתנגשויות: אם שני חברים משנים את אותה שורה במקביל, הראשון בסדר של הקבוצה מנצח, והטרנזקציה השנייה מתבטלת בזמן ה-commit.</p>
<p>המשפט האחרון כבר מתאר קונפליקט בין שני leaders. מה קורה כשה-leaders רחוקים מכדי להסכים לפני כל commit?</p>`
      }
    },
    {
      h: { en: "Multi-leader: where conflicts come from and how they're detected", he: "Multi-leader: מאיפה קונפליקטים באים ואיך מזהים אותם" },
      body: {
        en: `<p>Then each leader commits on its own and tells the others later, and two of them can accept different values for the same row. The lesson on <a href="#/lesson/staff-multi-region-data">multi-region data</a> covers the ways to resolve such a conflict: last write wins (LWW), CRDTs, a home region. Here we look at what comes before that, which is noticing that there is a conflict at all.</p>
<p><strong>You can't do it with clocks.</strong> What you need to know is whether one writer had seen the other's change. A <em>version vector</em> records this with one counter per replica, for example <code>{eu:3, us:5}</code>. If one vector is greater than or equal to the other in every entry, it is simply newer. Otherwise the writes were <strong>concurrent</strong>, and the conflict is real. The sample shows both cases, and then what happens if you trust the clocks:</p>
<pre>Version vectors
  v1 = {eu:3, us:5}   v2 = {eu:4, us:5}   -&gt; v2 dominates v1: just take v2
  v1 = {eu:4, us:5}   v2 = {eu:3, us:6}   -&gt; concurrent: CONFLICT (siblings / merge / LWW)

LWW with skewed clocks
  eu writes price=90 at 12:00:00.150 (eu clock 300 ms fast)
  us writes price=95 at 12:00:00.000 (really happened 150 ms LATER)
  result: price=90. The later write silently lost.</pre>
<p>In the last block, the price that was written later lost, because the other machine's clock was 300 ms fast, and nobody got an error. Cassandra accepts this risk: every cell carries a write timestamp, and the highest wins. Riak doesn't: it keeps both versions as <em>siblings</em> and returns them to the application on read (a refinement called dotted version vectors keeps the siblings from multiplying).</p>
<p>So you can <strong>resolve on write or on read</strong>. On write, the replication process runs a rule at once, as in MySQL's certification or a conflict policy in Cosmos DB. On read, the system keeps all versions and the reader merges them: siblings in Riak, revisions in CouchDB, or a shopping cart that takes the union of the items.</p>
<p>The <strong>shape of the connections</strong> matters too. In a ring or a star, changes pass through intermediate nodes, and one failure breaks the chain. When every leader talks to every other, that problem disappears, but messages can overtake each other, and an UPDATE can arrive before the INSERT it modifies. Systems therefore tag each write with its origin and with what it depends on.</p>
<p>What about <strong>Postgres</strong>? The core has no conflict resolution for several primaries. Since PG 16, logical replication with <code>origin = none</code> makes a two-way setup possible without an endless loop. But a duplicate key <strong>stops the subscription with an error</strong> until a person fixes it, and a change to a row that is missing on the other side is skipped, so the copies drift apart. Products like EDB Postgres Distributed add real conflict handling.</p>
<p>If several nodes may accept a write, why not let all of them?</p>`,
        he: `<p>אז כל leader עושה commit לבד ומספר לאחרים אחר כך, ושניים מהם יכולים לקבל ערכים שונים לאותה שורה. השיעור על <a href="#/lesson/staff-multi-region-data">דאטה ב-multi-region</a> מכסה את הדרכים לפתור קונפליקט כזה: last write wins (בקיצור LWW), CRDTs או home region. כאן נסתכל על מה שבא לפני כן: לשים לב שבכלל יש קונפליקט.</p>
<p><strong>אי אפשר לעשות את זה עם שעונים.</strong> מה שצריך לדעת הוא אם כותב אחד ראה את השינוי של השני. <em>Version vector</em> רושם את זה עם counter לכל replica, למשל <code>{eu:3, us:5}</code>. אם וקטור אחד גדול או שווה לשני בכל רכיב, הוא פשוט חדש יותר. אחרת ה-writes היו <strong>מקבילים</strong>, והקונפליקט אמיתי. הדוגמה מראה את שני המקרים, ואז מה קורה כשסומכים על השעונים:</p>
<pre>Version vectors
  v1 = {eu:3, us:5}   v2 = {eu:4, us:5}   -&gt; v2 dominates v1: just take v2
  v1 = {eu:4, us:5}   v2 = {eu:3, us:6}   -&gt; concurrent: CONFLICT (siblings / merge / LWW)

LWW with skewed clocks
  eu writes price=90 at 12:00:00.150 (eu clock 300 ms fast)
  us writes price=95 at 12:00:00.000 (really happened 150 ms LATER)
  result: price=90. The later write silently lost.</pre>
<p>בבלוק האחרון, המחיר שנכתב מאוחר יותר הפסיד, כי השעון של המכונה השנייה הקדים ב-300 ms, ואף אחד לא קיבל שגיאה. Cassandra מקבל את הסיכון הזה: כל תא נושא timestamp של הכתיבה, והגבוה מנצח. Riak לא: הוא שומר את שתי הגרסאות בתור <em>siblings</em> ומחזיר אותן לאפליקציה בזמן הקריאה (שיפור שנקרא dotted version vectors מונע מה-siblings להתרבות).</p>
<p>אפשר אם כן <strong>לפתור בכתיבה או בקריאה</strong>. בכתיבה, תהליך ה-replication מפעיל כלל מיד, כמו ה-certification של MySQL או מדיניות קונפליקטים ב-Cosmos DB. בקריאה, המערכת שומרת את כל הגרסאות והקורא ממזג: siblings ב-Riak, revisions ב-CouchDB, או עגלת קניות שלוקחת את האיחוד של הפריטים.</p>
<p>גם <strong>צורת החיבורים</strong> חשובה. במעגל או בכוכב, שינויים עוברים דרך nodes באמצע, וכשל אחד שובר את השרשרת. כשכל leader מדבר עם כל האחרים הבעיה הזאת נעלמת, אבל הודעות יכולות לעקוף זו את זו, ו-UPDATE יכול להגיע לפני ה-INSERT שהוא משנה. לכן מערכות מסמנות כל write עם המקור שלו ועם מה שהוא תלוי בו.</p>
<p>ומה עם <strong>Postgres</strong>? בליבה אין פתרון קונפליקטים לכמה primaries. מאז PG 16, אפשר להגדיר logical replication דו-כיווני עם <code>origin = none</code> בלי לולאה אינסופית. אבל מפתח כפול <strong>עוצר את ה-subscription עם שגיאה</strong> עד שבן אדם מתקן, ושינוי לשורה שחסרה בצד השני פשוט מדולג, כך שהעותקים מתרחקים זה מזה. מוצרים כמו EDB Postgres Distributed מוסיפים טיפול אמיתי בקונפליקטים.</p>
<p>אם לכמה nodes מותר לקבל write, למה לא לתת לכולם?</p>`
      }
    },
    {
      h: { en: "Leaderless: quorums, sloppy quorums and hinted handoff", he: "Leaderless: quorums, sloppy quorums ו-hinted handoff" },
      body: {
        en: `<p>That's the leaderless design. Every key has N replicas, let's say N=3. The node that got the request, called the coordinator, sends each write to all 3 and answers the client after W of them respond. A read asks R replicas and returns the newest value. In Cassandra that means one full read and digest reads, which return only a hash, from the others.</p>
<p>If <code>R + W &gt; N</code>, the group that was written and the group that is read must share at least one replica. That sounds like full safety, but it isn't linearizable by itself; <a href="#/lesson/db-cap">CAP</a> and <a href="#/lesson/staff-consensus-consistency">consensus and consistency</a> explain why. Here we care about another question: what happens when one of the 3 is down?</p>
<p><strong>Hinted handoff</strong> is the first answer. The coordinator stores a <em>hint</em>, "this write belongs to C", and replays it when C comes back. Cassandra collects hints for <code>max_hint_window</code>, 3 hours by default. A node that was down longer has a hole in its data and must be repaired.</p>
<p><strong>Sloppy quorum</strong>, in Dynamo and Riak, goes further. If the key's own replicas can't be reached, the write goes to the <em>next healthy nodes on the ring</em>, and they count toward W. Writes keep working during a partition, but <code>R + W &gt; N</code> no longer guarantees an overlap, because a read may ask the original replicas, which never saw the write. In Riak you can demand <em>primary</em> replicas with <code>PW</code> and <code>PR</code>.</p>
<p><strong>Cassandra isn't sloppy</strong> in this sense. A hint doesn't count toward QUORUM; only <code>CONSISTENCY ANY</code> accepts a hint as an ack. So with 2 of 3 replicas down, a QUORUM request fails with <code>UnavailableException</code> instead of pretending. With several data centers, the usual production choice is <code>LOCAL_QUORUM</code>: a quorum in the local DC, while the remote ones receive the data asynchronously. <code>EACH_QUORUM</code> pays the latency between regions on every write.</p>
<p>You can watch all of this in a trace. In the output, count the messages, and see what happens when the answers differ:</p>
<pre>cqlsh&gt; CONSISTENCY LOCAL_QUORUM;
cqlsh&gt; TRACING ON;
cqlsh&gt; SELECT * FROM shop.carts WHERE user_id = 42;
 ... Sending READ message to /10.0.2.14   (full data)
 ... Sending READ message to /10.0.2.31   (digest)
 ... Digest mismatch: Mismatch for key ... -&gt; read repair to /10.0.2.31</pre>
<p>One replica sent the data and the other a digest. The digests didn't match, so the coordinator sent the newer value to the replica that was behind. That is one of the ways leaderless replicas get back in sync, and it only helps rows that somebody reads. What about all the others?</p>`,
        he: `<p>זה העיצוב שנקרא leaderless. לכל key יש N replicas, נניח N=3. ה-node שקיבל את הבקשה, שנקרא coordinator, שולח כל write לכל ה-3 ועונה ללקוח אחרי ש-W מהן ענו. read שואל R replicas ומחזיר את הערך החדש ביותר. ב-Cassandra זה אומר קריאה מלאה אחת, ומהאחרות קריאות digest, שמחזירות רק hash.</p>
<p>אם <code>R + W &gt; N</code>, לקבוצה שנכתבה ולקבוצה שנקראת חייבת להיות לפחות replica משותפת אחת. זה נשמע כמו בטיחות מלאה, אבל זה לבד לא linearizable; השיעורים על <a href="#/lesson/db-cap">CAP</a> ועל <a href="#/lesson/staff-consensus-consistency">consensus ועקביות</a> מסבירים למה. כאן מעניינת אותנו שאלה אחרת: מה קורה כשאחת מה-3 למטה?</p>
<p><strong>Hinted handoff</strong> הוא התשובה הראשונה. ה-coordinator שומר <em>hint</em>, כלומר פתק שאומר "ה-write הזה שייך ל-C", ומשדר אותו מחדש כש-C חוזר. Cassandra אוסף hints למשך <code>max_hint_window</code>, כברירת מחדל 3 שעות. ל-node שהיה למטה יותר זמן יש חור בנתונים, והוא חייב repair.</p>
<p><strong>Sloppy quorum</strong>, ב-Dynamo וב-Riak, הולך רחוק יותר. אם אי אפשר להגיע ל-replicas של ה-key עצמו, ה-write הולך אל <em>ה-nodes הבריאים הבאים על הטבעת</em>, והם נספרים ל-W. ה-writes ממשיכים לעבוד בזמן partition, אבל <code>R + W &gt; N</code> כבר לא מבטיח חפיפה, כי read עלול לשאול את ה-replicas המקוריות, שמעולם לא ראו את ה-write. ב-Riak אפשר לדרוש replicas <em>ראשיות</em> עם <code>PW</code> ועם <code>PR</code>.</p>
<p><strong>Cassandra לא sloppy</strong> במובן הזה. hint לא נספר ל-QUORUM; רק <code>CONSISTENCY ANY</code> מקבל hint בתור ack. לכן, כש-2 מתוך 3 replicas למטה, בקשה ב-QUORUM נכשלת עם <code>UnavailableException</code> במקום להעמיד פנים. כשיש כמה data centers, הבחירה הרגילה בפרודקשן היא <code>LOCAL_QUORUM</code>: quorum ב-DC המקומי, והמרוחקים מקבלים את הנתונים באופן אסינכרוני. <code>EACH_QUORUM</code> משלם את ה-latency בין regions על כל write.</p>
<p>אפשר לראות את כל זה ב-trace. ספור בפלט את ההודעות, וראה מה קורה כשהתשובות שונות:</p>
<pre>cqlsh&gt; CONSISTENCY LOCAL_QUORUM;
cqlsh&gt; TRACING ON;
cqlsh&gt; SELECT * FROM shop.carts WHERE user_id = 42;
 ... Sending READ message to /10.0.2.14   (full data)
 ... Sending READ message to /10.0.2.31   (digest)
 ... Digest mismatch: Mismatch for key ... -&gt; read repair to /10.0.2.31</pre>
<p>replica אחת שלחה את הנתונים והשנייה שלחה digest. ה-digests לא תאמו, ולכן ה-coordinator שלח את הערך החדש ל-replica שפיגרה. זו אחת הדרכים שבהן replicas בלי leader חוזרות להסתנכרן, והיא עוזרת רק לשורות שמישהו קורא. מה עם כל השאר?</p>`
      }
    },
    {
      h: { en: "Healing divergence: read repair, Merkle trees, gossip and phi-accrual", he: "ריפוי פערים: read repair, Merkle trees, gossip ו-phi-accrual" },
      body: {
        en: `<p>Without a leader, replicas drift apart: hints were dropped, a node was down for 6 hours, a write reached only 1 of 3. Three mechanisms bring them back, from the cheapest to the most complete.</p>
<p><strong>Hinted handoff</strong>, from the previous section, covers short outages. <strong>Read repair</strong> is what we saw in the trace: on a read at a consistency level above ONE, a digest mismatch makes the coordinator fix the stale replicas <em>before</em> it answers. It fixes only data that is read. (Cassandra 4.0 removed the older <code>read_repair_chance</code>, which repaired in the background at random.)</p>
<p><strong>Anti-entropy repair</strong> covers everything else. Comparing two replicas row by row would mean sending all the data, so each one builds a <strong>Merkle tree</strong> over a range of tokens: a tree of hashes, where each parent is the hash of its children. Follow the comparison from the top, and see how much of the tree is never visited:</p>
${REPL_MERKLE}
<p>The left halves have the same hash, so nothing below them has to be compared, and only one leaf range is streamed. You start this with <code>nodetool repair</code>, and it has a deadline. Run it on every node <strong>at least once per <code>gc_grace_seconds</code></strong> (default 864000, which is 10 days).</p>
<p>The reason is deletes. A delete is stored as a marker called a tombstone, and after that period the tombstone is purged. A replica that missed the delete still has the old value, and now nothing says it's old, so repair <em>resurrects</em> the row. People call this "zombie data". Tools like Cassandra Reaper schedule the repairs for you.</p>
<p>All of this assumes that the nodes know who is up and who is down. There is no central list. Every second each Cassandra node <strong>gossips</strong> with a few random peers and exchanges heartbeat state that has version numbers, so news reaches all nodes in O(log n) rounds.</p>
<p>To decide that a peer is down, Cassandra uses a <strong>phi-accrual failure detector</strong> instead of a fixed timeout. It learns how far apart the heartbeats usually are, and calculates <code>φ = -log10(P(a heartbeat arrives later than now))</code>. φ = 1 means about a 10% chance that the peer is really alive. φ = 8, the default of <code>phi_convict_threshold</code>, means about 1 in 10^8 under the model. On noisy cloud networks people raise it to 10-12, so that nodes don't keep flapping between up and down.</p>
<p>That's the price of having no leader. Most applications don't pay it, because they run one leader with async replicas. That brings us back to the profile page.</p>`,
        he: `<p>בלי leader, ה-replicas מתרחקות זו מזו: hints נזרקו, node היה למטה 6 שעות, write הגיע רק ל-1 מתוך 3. שלושה מנגנונים מחזירים אותן, מהזול ביותר ועד השלם ביותר.</p>
<p><strong>Hinted handoff</strong>, מהסעיף הקודם, מכסה השבתות קצרות. <strong>Read repair</strong> הוא מה שראינו ב-trace: ב-read עם consistency level גבוה מ-ONE, אי-התאמה ב-digest גורמת ל-coordinator לתקן את ה-replicas הישנות <em>לפני</em> שהוא עונה. זה מתקן רק נתונים שנקראים. (Cassandra 4.0 הסיר את <code>read_repair_chance</code> הישן, שתיקן ברקע באופן אקראי.)</p>
<p><strong>Anti-entropy repair</strong> מכסה את כל השאר. להשוות שתי replicas שורה אחרי שורה אומר לשלוח את כל הנתונים, ולכן כל אחת בונה <strong>Merkle tree</strong> על טווח של tokens: עץ של hashes, שבו כל הורה הוא ה-hash של הילדים שלו. עקוב אחרי ההשוואה מלמעלה, וראה לאיזה חלק מהעץ בכלל לא מגיעים:</p>
${REPL_MERKLE}
<p>לחצאים השמאליים יש אותו hash, ולכן אין צורך להשוות שום דבר מתחתיהם, ורק טווח של עלה אחד משודר. מפעילים את זה עם <code>nodetool repair</code>, ויש לזה דדליין. מריצים על כל node <strong>לפחות פעם ב-<code>gc_grace_seconds</code></strong> (ברירת המחדל היא 864000, כלומר 10 ימים).</p>
<p>הסיבה היא מחיקות. מחיקה נשמרת בתור סימון שנקרא tombstone, ואחרי התקופה הזאת הסימון מנוקה. replica שפספסה את המחיקה עדיין מחזיקה את הערך הישן, ועכשיו כבר אין מה שיגיד שהוא ישן, ולכן ה-repair <em>מחייה</em> את השורה. קוראים לזה "zombie data". כלים כמו Cassandra Reaper מתזמנים את ה-repairs בשבילך.</p>
<p>כל זה מניח שה-nodes יודעים מי למעלה ומי למטה. אין רשימה מרכזית. בכל שנייה כל node של Cassandra עושה <strong>gossip</strong> עם כמה peers אקראיים ומחליף איתם מצב heartbeat עם מספרי גרסה, וכך חדשות מגיעות לכל ה-nodes ב-O(log n) סבבים.</p>
<p>כדי להחליט ש-peer למטה, Cassandra משתמש בגלאי כשלים מסוג <strong>phi-accrual</strong> במקום timeout קבוע. הוא לומד כמה זמן עובר בדרך כלל בין heartbeats, ומחשב <code>φ = -log10(P(a heartbeat arrives later than now))</code>. φ = 1 אומר בערך 10% סיכוי שה-peer בעצם חי. φ = 8, ברירת המחדל של <code>phi_convict_threshold</code>, אומר בערך 1 ל-10^8 לפי המודל. ברשתות ענן רועשות מעלים אותו לערך בין 10 ל-12, כדי ש-nodes לא יקפצו כל הזמן בין למעלה ללמטה.</p>
<p>זה המחיר של חיים בלי leader. רוב האפליקציות לא משלמות אותו, כי הן רצות עם leader אחד ו-replicas אסינכרוניות. וזה מחזיר אותנו לדף הפרופיל.</p>`
      }
    },
    {
      h: { en: "Fixing the profile page, and who uses what", he: "לתקן את דף הפרופיל, ומי משתמש במה" },
      body: {
        en: `<p>The customer wrote to the leader and read from a replica that was behind. You don't have to send all the reads to the leader. You only have to keep each user from seeing time go backwards, and there are four ways, from the cheapest up.</p>
<p><strong>Read your own writes, by time.</strong> After a user writes, send <em>their</em> reads to the leader for a while, longer than the p99 of the lag, for example 5 seconds. Keep <code>last_write_at</code> in the session to know when.</p>
<p><strong>Read your own writes, by position.</strong> This one is precise. After the commit, return its position in the log to the client: in Postgres, <code>SELECT pg_current_wal_lsn()</code>. A replica serves the read only if <code>pg_last_wal_replay_lsn() &gt;= :token</code>; otherwise you wait a few ms or go to the primary. MongoDB has this built in, as causally consistent sessions (<code>afterClusterTime</code>), and the Session level of Cosmos DB passes a session token.</p>
<p><strong>Monotonic reads.</strong> Send each user always to the same replica (<code>hash(user_id) % replicas</code>), so that the second read never lands on a replica that is further behind than the first. Keep the token as a fallback for when that replica dies.</p>
<p><strong>Consistent prefix.</strong> Put writes that depend on each other, such as a question and its answers, in the same partition, so that they are replicated in order.</p>
<p>Finally, here is where the databases you know stand. Before you read the second column, try to guess it from the name:</p>
<table>
<tr><th>System</th><th>Topology</th><th>Notes</th></tr>
<tr><td>PostgreSQL streaming</td><td>Single leader; async by default, sync/quorum per transaction</td><td>Failover is external (Patroni, cloud managed)</td></tr>
<tr><td>MySQL async / semi-sync</td><td>Single leader</td><td>Semi-sync falls back to async on timeout</td></tr>
<tr><td>MySQL Group Replication</td><td>Paxos group; single-primary (default) or multi-primary with certification</td><td>Max 9 members</td></tr>
<tr><td>Amazon Aurora</td><td>Single writer instance; storage writes need 4 of 6 copies across 3 AZs, reads 3 of 6</td><td>A quorum underneath a single leader</td></tr>
<tr><td>Cassandra / ScyllaDB</td><td>Leaderless, tunable CL, LWW per cell</td><td>Hints + read repair + Merkle repair</td></tr>
<tr><td>DynamoDB</td><td>Leader per partition (Multi-Paxos, 3 AZs)</td><td>Global tables: multi-leader LWW (MREC) or strongly consistent MRSC</td></tr>
<tr><td>CockroachDB / Spanner / YugabyteDB / TiDB</td><td>Raft or Paxos group per range; leader/leaseholder per range</td><td>Serializable, RPO 0, writes pay a quorum RTT</td></tr>
<tr><td>MongoDB</td><td>Single primary per replica set; Raft-like elections</td><td><code>w: "majority"</code> + <code>readConcern: "majority"</code> for durable reads</td></tr>
</table>
<p>So here are the answers to the three conversations. The profile page needs a position token or a few seconds on the leader. Orders in two regions mean multi-leader, and a decision about conflicts before the first line of code. And Cassandra really has nothing to fail over, but it needs a repair on schedule. What to remember: one leader gives you order, many leaders make you merge, and no leader makes you repair.</p>
<p>To see how one leader is replaced safely, continue with <a href="#/lesson/db-postgres-ha-patroni">Postgres HA with Patroni</a>. For the ways to resolve conflicts between regions, go to <a href="#/lesson/staff-multi-region-data">multi-region data</a>.</p>`,
        he: `<p>הלקוח כתב ל-leader וקרא מ-replica שפיגרה. לא צריך לשלוח את כל ה-reads ל-leader. צריך רק שאף משתמש לא יראה את הזמן הולך אחורה, ויש לזה ארבע דרכים, מהזולה ומעלה.</p>
<p><strong>לקרוא את מה שכתבת, לפי זמן.</strong> אחרי שמשתמש כותב, שולחים את ה-reads <em>שלו</em> ל-leader למשך זמן שארוך מה-p99 של ה-lag, למשל 5 שניות. שומרים <code>last_write_at</code> ב-session כדי לדעת מתי.</p>
<p><strong>לקרוא את מה שכתבת, לפי מיקום.</strong> זו הדרך המדויקת. אחרי ה-commit מחזירים ללקוח את המיקום שלו בלוג: ב-Postgres עם <code>SELECT pg_current_wal_lsn()</code>. replica מגישה את ה-read רק אם <code>pg_last_wal_replay_lsn() &gt;= :token</code>; אחרת מחכים כמה ms או הולכים ל-primary. ב-MongoDB זה מובנה, בתור sessions עם causal consistency (<code>afterClusterTime</code>), ורמת Session ב-Cosmos DB מעבירה session token.</p>
<p><strong>Monotonic reads.</strong> שולחים כל משתמש תמיד לאותה replica (<code>hash(user_id) % replicas</code>), וכך ה-read השני אף פעם לא נוחת על replica שמפגרת יותר מהראשונה. משאירים את ה-token כגיבוי למקרה שאותה replica נופלת.</p>
<p><strong>Consistent prefix.</strong> שמים writes שתלויים זה בזה, כמו שאלה והתשובות שלה, באותו partition, כדי שישוכפלו לפי הסדר.</p>
<p>ולסיום, איפה עומדים ה-DBs שאתה מכיר. לפני שאתה קורא את העמודה השנייה, נסה לנחש אותה לפי השם:</p>
<table>
<tr><th>מערכת</th><th>טופולוגיה</th><th>הערות</th></tr>
<tr><td>PostgreSQL streaming</td><td>Single leader; אסינכרוני כברירת מחדל, sync או quorum לכל טרנזקציה</td><td>ה-failover חיצוני (Patroni, שירות מנוהל)</td></tr>
<tr><td>MySQL async / semi-sync</td><td>Single leader</td><td>Semi-sync יורד ל-async ב-timeout</td></tr>
<tr><td>MySQL Group Replication</td><td>קבוצת Paxos; single-primary (ברירת מחדל) או multi-primary עם certification</td><td>עד 9 חברים</td></tr>
<tr><td>Amazon Aurora</td><td>Writer יחיד; כתיבות ל-storage צריכות 4 מתוך 6 עותקים על 3 AZs, וקריאות 3 מתוך 6</td><td>Quorum מתחת ל-leader יחיד</td></tr>
<tr><td>Cassandra / ScyllaDB</td><td>Leaderless, CL מתכוונן, LWW לכל תא</td><td>Hints, read repair ו-Merkle repair</td></tr>
<tr><td>DynamoDB</td><td>Leader לכל partition (Multi-Paxos, 3 AZs)</td><td>Global tables: multi-leader עם LWW (MREC) או MRSC עקבי</td></tr>
<tr><td>CockroachDB / Spanner / YugabyteDB / TiDB</td><td>קבוצת Raft או Paxos לכל range; leader או leaseholder לכל range</td><td>Serializable, RPO 0, ה-writes משלמים RTT של quorum</td></tr>
<tr><td>MongoDB</td><td>Primary יחיד לכל replica set; בחירות בסגנון Raft</td><td><code>w: "majority"</code> ועוד <code>readConcern: "majority"</code> בשביל reads עמידים</td></tr>
</table>
<p>אלה אם כן התשובות לשלוש השיחות. דף הפרופיל צריך token של מיקום, או כמה שניות על ה-leader. הזמנות בשני regions אומרות multi-leader, והחלטה על קונפליקטים לפני שורת הקוד הראשונה. ול-Cassandra באמת אין מה להעביר ב-failover, אבל הוא צריך repair לפי לוח זמנים. מה לזכור: leader אחד נותן סדר, הרבה leaders מחייבים מיזוג, ובלי leader חייבים תיקון.</p>
<p>כדי לראות איך מחליפים leader יחיד בבטחה, המשך אל <a href="#/lesson/db-postgres-ha-patroni">Postgres HA עם Patroni</a>. על הדרכים לפתור קונפליקטים בין regions, המשך אל <a href="#/lesson/staff-multi-region-data">דאטה ב-multi-region</a>.</p>`
      }
    }
  ],
  diagram: `SINGLE-LEADER                    MULTI-LEADER                     LEADERLESS (N=3, W=2, R=2)
 clients                          eu clients    us clients         client -> coordinator
   |                                 |             |                   /      |      \\
 [Leader] --WAL--> [F1] [F2]      [L-eu] <==async==> [L-us]         [A]ok  [B]ok  [C]down -> hint stored
  total order, failover needed     concurrent writes => conflict     ack after 2; C gets the hint on return
                                   (version vectors / LWW / CRDT)   read 2 -> newest wins -> read repair
RAFT PER RANGE (CockroachDB/Spanner): range1 leader=n1, range2 leader=n3, range3 leader=n2 ... single leader each`,
  handsOn: [
    { cmd: "psql -c \"SELECT application_name, sync_state, write_lag, flush_lag, replay_lag FROM pg_stat_replication;\"", what: { en: "On a Postgres primary: which standbys are sync / quorum / async and their lag at each stage (write, flush, replay).", he: "על primary של Postgres: אילו standbys הם sync, quorum או async, ומה ה-lag שלהם בכל שלב (write, flush, replay)." } },
    { cmd: "mysql -e \"SHOW STATUS LIKE 'Rpl_semi_sync_source_status'; SELECT member_host, member_state, member_role FROM performance_schema.replication_group_members;\"", what: { en: "Check whether semi-sync is actually ON right now (or has fallen back to async), and list Group Replication members and who is PRIMARY.", he: "לבדוק אם semi-sync באמת ON עכשיו (או שירד ל-async), ולראות את חברי ה-Group Replication ומי ה-PRIMARY." } },
    { cmd: "nodetool status && nodetool gossipinfo | head -30 && nodetool listpendinghints", what: { en: "Cassandra: ring ownership and UN/DN state, the gossip state each node advertises (generation, heartbeat), and hints waiting for nodes that were down.", he: "Cassandra: בעלות על הטבעת ומצב UN/DN, מצב ה-gossip שכל node מפרסם (generation, heartbeat), ו-hints שמחכים ל-nodes שהיו למטה." } },
    { cmd: "nodetool repair -pr --full shop", what: { en: "Full anti-entropy repair of the node's primary ranges for keyspace 'shop' (Merkle trees + streaming). Run on every node within gc_grace_seconds.", he: "Anti-entropy repair מלא לטווחים הראשיים של ה-node ב-keyspace בשם shop (Merkle trees ושידור). מריצים על כל node בתוך gc_grace_seconds." } },
    { cmd: "cqlsh -e \"CONSISTENCY QUORUM; TRACING ON; SELECT * FROM shop.carts WHERE user_id=42;\"", what: { en: "Watch a quorum read: one full read, digest reads, and a read repair if the digests mismatch.", he: "לראות read ב-quorum: קריאה מלאה אחת, קריאות digest, ו-read repair אם ה-digests לא תואמים." } }
  ],
  mnemonic: {
    en: "\"One leader: order. Many leaders: merge. No leader: repair.\" And the leaderless toolkit is H-R-A-G: Hints, Read repair, Anti-entropy, Gossip.",
    he: "\"Leader אחד: סדר. הרבה leaders: מיזוג. בלי leader: תיקון.\" וארגז הכלים של leaderless הוא H-R-A-G: Hints, Read repair, Anti-entropy, Gossip."
  },
  pitfalls: [
    { en: "Trusting semi-sync for zero RPO. After rpl_semi_sync_source_timeout (10 s default) MySQL silently degrades to async; alert on Rpl_semi_sync_source_status and on the no-tx counters.", he: "לסמוך על semi-sync בשביל RPO אפס. אחרי rpl_semi_sync_source_timeout (10 שניות כברירת מחדל) MySQL יורד בשקט ל-async; תגדיר התראה על Rpl_semi_sync_source_status ועל מוני ה-no-tx." },
    { en: "A single named synchronous standby in Postgres: when it dies, every commit on the primary hangs. Use ANY k (...) quorum with at least one spare, or Patroni synchronous_mode.", he: "Standby סינכרוני יחיד בשם ב-Postgres: כשהוא נופל, כל commit על ה-primary נתקע. משתמשים ב-quorum מסוג ANY k (...) עם לפחות אחד רזרבי, או ב-synchronous_mode של Patroni." },
    { en: "Never running Cassandra repair, or running it less often than gc_grace_seconds: deleted rows come back as zombies once tombstones are purged on some replicas.", he: "לא להריץ repair ב-Cassandra אף פעם, או להריץ פחות מפעם ב-gc_grace_seconds: שורות שנמחקו חוזרות כזומבים אחרי שה-tombstones נוקו בחלק מה-replicas." },
    { en: "Assuming R + W > N means linearizable. Sloppy quorums, LWW on concurrent writes, partially failed writes and reads racing a write all break it; use a consensus-based store or lightweight transactions (Paxos) when you need compare-and-set.", he: "להניח ש-R + W > N אומר linearizable. Sloppy quorums, LWW על writes מקבילים, writes שנכשלו חלקית ו-reads שמתחרים ב-write שוברים את זה; כשצריך compare-and-set, עוברים ל-store מבוסס consensus או ל-lightweight transactions שמבוססות על Paxos." }
  ],
  interview: [
    {
      q: { en: "A shopping-cart service must accept writes even during a network partition between data centers. Which topology and how do you handle conflicts?", he: "שירות עגלת קניות חייב לקבל writes גם בזמן partition ברשת בין data centers. איזו טופולוגיה ואיך מטפלים בקונפליקטים?" },
      a: { en: "This is the original Dynamo use case: leaderless or multi-leader, AP. Write at LOCAL_QUORUM so each DC stays writable alone. Conflicts are real (add in one DC, remove in another), so LWW is wrong: it can drop an add. Model the cart as a CRDT (an OR-Set: add-wins, remove only deletes adds it observed) or keep siblings and merge on read by union, accepting that a removed item can occasionally reappear, which is a better failure than losing an item the customer added. Checkout itself is not AP: it goes through a strongly consistent path (single-leader orders DB with idempotency keys).", he: "זה ה-use case המקורי של Dynamo: leaderless או multi-leader, AP. כותבים ב-LOCAL_QUORUM כדי שכל DC יישאר כתיב לבד. הקונפליקטים אמיתיים (הוספה ב-DC אחד, הסרה בשני), אז LWW לא מתאים: הוא יכול לזרוק הוספה. ממדלים את העגלה כ-CRDT (OR-Set: הוספה מנצחת, הסרה מוחקת רק הוספות שהיא ראתה), או שומרים siblings וממזגים בקריאה ע\"י איחוד, ומקבלים שפריט שהוסר יחזור לפעמים, כשל עדיף על איבוד פריט שהלקוח הוסיף. ה-checkout עצמו הוא לא AP: הוא עובר במסלול עקבי (DB הזמנות single-leader עם idempotency keys)." }
    },
    {
      q: { en: "Explain hinted handoff vs read repair vs anti-entropy. Why do you need all three?", he: "תסביר hinted handoff מול read repair מול anti-entropy. למה צריך את שלושתם?" },
      a: { en: "They cover different failure windows. Hinted handoff: the coordinator keeps writes for a briefly unavailable replica and replays them (cheap, but bounded, 3 h default in Cassandra, and hints can be lost if the coordinator dies). Read repair: fixes divergence on keys that are actually read, at read time. Anti-entropy (nodetool repair with Merkle trees): compares whole ranges and fixes everything, including cold data never read and deletes, and must run within gc_grace_seconds to prevent resurrected deletes. Hints are fast but partial, read repair is targeted, anti-entropy is the complete but expensive backstop.", he: "הם מכסים חלונות כשל שונים. Hinted handoff: ה-coordinator שומר writes ל-replica שלא זמינה לזמן קצר ומשדר אותם שוב (זול, אבל מוגבל, 3 שעות כברירת מחדל ב-Cassandra, ו-hints יכולים ללכת לאיבוד אם ה-coordinator נופל). Read repair: מתקן פערים ב-keys שבאמת נקראים, בזמן הקריאה. Anti-entropy (nodetool repair עם Merkle trees): משווה טווחים שלמים ומתקן הכול, כולל דאטה קר שאף פעם לא נקרא ומחיקות, וחייב לרוץ בתוך gc_grace_seconds כדי שמחיקות לא יחזרו לחיים. Hints מהירים אבל חלקיים, read repair ממוקד, ו-anti-entropy הוא רשת הביטחון המלאה והיקרה." }
    },
    {
      q: { en: "Users complain that after editing their profile, the page sometimes shows the old version. You run Postgres with 3 async read replicas. Fix it without making all reads go to the primary.", he: "משתמשים מתלוננים שאחרי עריכת פרופיל, הדף לפעמים מראה את הגרסה הישנה. אתה מריץ Postgres עם 3 read replicas אסינכרוניות. תתקן בלי לשלוח את כל ה-reads ל-primary." },
      a: { en: "It's a read-your-writes violation from replica lag. Option 1: after a write, store last_write_at in the session and send that user's reads to the primary for a few seconds (above p99 lag). Option 2, more precise: return the commit LSN (pg_current_wal_lsn()) in a cookie; the read path picks a replica whose pg_last_wal_replay_lsn() is >= that LSN, waits up to ~50 ms, else falls back to the primary. Also pin each user to one replica by hash for monotonic reads. For only the editing user's own profile page, synchronous_commit = remote_apply on that transaction is a third option, at the cost of commit latency.", he: "זו הפרה של read-your-writes בגלל lag של replicas. אפשרות 1: אחרי write שומרים last_write_at ב-session ושולחים את ה-reads של המשתמש הזה ל-primary לכמה שניות (מעל p99 של ה-lag). אפשרות 2, מדויקת יותר: מחזירים את ה-LSN של ה-commit (pg_current_wal_lsn()) ב-cookie; מסלול הקריאה בוחר replica שה-pg_last_wal_replay_lsn() שלה גדול או שווה ל-LSN הזה, מחכה עד בערך 50 ms, ואם לא, חוזר ל-primary. בנוסף, מצמידים כל משתמש ל-replica אחת לפי hash בשביל monotonic reads. רק לדף הפרופיל של המשתמש שעורך, synchronous_commit = remote_apply על הטרנזקציה הזו הוא אפשרות שלישית, במחיר latency של commit." }
    }
  ],
  quiz: [
    {
      q: { en: "Which statement about Amazon DynamoDB (the service) is correct?", he: "איזו טענה על Amazon DynamoDB (השירות) נכונה?" },
      options: [
        { en: "It is a leaderless Dynamo-style store with sloppy quorums", he: "זה store בלי leader בסגנון Dynamo עם sloppy quorums" },
        { en: "Each partition is replicated across 3 AZs by a Multi-Paxos group with a leader", he: "כל partition משוכפל על 3 AZs ע\"י קבוצת Multi-Paxos עם leader" },
        { en: "It uses Postgres streaming replication underneath", he: "הוא משתמש מתחת ב-streaming replication של Postgres" },
        { en: "All reads are strongly consistent by default", he: "כל ה-reads עקביים חזק כברירת מחדל" }
      ],
      answer: 1,
      explain: { en: "The 2022 DynamoDB paper describes a leader per partition elected with Multi-Paxos; eventually consistent reads (the default) can go to any replica, strongly consistent reads go to the leader.", he: "המאמר על DynamoDB מ-2022 מתאר leader לכל partition שנבחר עם Multi-Paxos; reads עקביים בסופו של דבר (ברירת המחדל) יכולים ללכת לכל replica, ו-reads עקביים חזק הולכים ל-leader." }
    },
    {
      q: { en: "Two version vectors: v1 = {a:2, b:5}, v2 = {a:3, b:4}. What is the relationship?", he: "שני version vectors: v1 = {a:2, b:5}, v2 = {a:3, b:4}. מה היחס ביניהם?" },
      options: [
        { en: "v2 is newer", he: "v2 חדש יותר" },
        { en: "v1 is newer", he: "v1 חדש יותר" },
        { en: "They are concurrent: a real conflict", he: "הם מקבילים: קונפליקט אמיתי" },
        { en: "They are equal", he: "הם שווים" }
      ],
      answer: 2,
      explain: { en: "Neither dominates: v2 is ahead on a, v1 is ahead on b. Concurrent writes must be merged, kept as siblings, or resolved by a policy like LWW.", he: "אף אחד לא שולט: v2 מקדים ב-a, ו-v1 מקדים ב-b. Writes מקבילים צריך למזג, לשמור כ-siblings, או לפתור במדיניות כמו LWW." }
    },
    {
      q: { en: "A Cassandra node was down for 2 days. gc_grace_seconds is the default. What must you do when it returns?", he: "Node של Cassandra היה למטה יומיים. gc_grace_seconds בברירת המחדל. מה חייבים לעשות כשהוא חוזר?" },
      options: [
        { en: "Nothing: hinted handoff replays everything", he: "כלום: hinted handoff משדר הכול מחדש" },
        { en: "Run a full repair on it (hints only cover 3 hours by default), before gc_grace expires", he: "להריץ עליו repair מלא (hints מכסים רק 3 שעות כברירת מחדל), לפני ש-gc_grace פג" },
        { en: "Delete its data and rebootstrap is the only option", he: "למחוק את הדאטה שלו ולעשות bootstrap מחדש, זו האפשרות היחידה" },
        { en: "Increase phi_convict_threshold", he: "להעלות את phi_convict_threshold" }
      ],
      answer: 1,
      explain: { en: "Hints stop after max_hint_window (3 h). Anti-entropy repair streams the missing data; if the node was down longer than gc_grace_seconds (10 days), replacing it is safer than repairing because deletes may resurrect.", he: "Hints נעצרים אחרי max_hint_window (3 שעות). Anti-entropy repair משדר את הדאטה החסר; אם ה-node היה למטה יותר מ-gc_grace_seconds (10 ימים), עדיף להחליף אותו במקום repair, כי מחיקות עלולות לחזור לחיים." }
    },
    {
      q: { en: "Postgres with synchronous_standby_names = 'ANY 1 (a, b)'. Replica a crashes. What happens to commits?", he: "ב-Postgres, כש-synchronous_standby_names מוגדר ל-'ANY 1 (a, b)', ה-replica בשם a קורסת. מה קורה ל-commits?" },
      options: [
        { en: "They hang until a returns", he: "הם נתקעים עד ש-a חוזרת" },
        { en: "They continue, waiting for b's acknowledgment", he: "הם ממשיכים, ומחכים ל-ack של b" },
        { en: "They become async silently", he: "הם הופכים לאסינכרוניים בשקט" },
        { en: "The primary shuts down", he: "ה-primary נכבה" }
      ],
      answer: 1,
      explain: { en: "Quorum commit needs any 1 of the listed standbys; b still acknowledges. If both died, commits would hang (Postgres never silently downgrades).", he: "Quorum commit צריך אחד כלשהו מה-standbys ברשימה; b עדיין מחזירה ack. אם שתיהן היו נופלות, ה-commits היו נתקעים (Postgres אף פעם לא יורד ל-async בשקט)." }
    }
  ],
  playground: "partition",
  related: ["db-replication", "db-cap", "staff-consensus-consistency", "staff-multi-region-data", "db-wide-column-kv", "infra-data-structures", "db-postgres-ha-patroni"]
});

window.INFRA.glossary.push(
  { term: "Hinted handoff", track: "architecture", def: { en: "In leaderless stores, the coordinator keeps a write meant for an unreachable replica as a hint and replays it when that replica returns (Cassandra keeps hints for 3 hours by default).", he: "ב-stores בלי leader, ה-coordinator שומר write שמיועד ל-replica לא זמינה בתור hint ומשדר אותו כשהיא חוזרת (Cassandra שומר hints ל-3 שעות כברירת מחדל)." }, lesson: "sd-replication-topologies" },
  { term: "Sloppy quorum", track: "architecture", def: { en: "Counting writes on substitute nodes (the next healthy ones on the ring) toward W when home replicas are down; keeps writes available but breaks the R + W > N overlap guarantee.", he: "לספור writes על nodes חלופיים (הבריאים הבאים על הטבעת) ל-W כשה-replicas הקבועות למטה; שומר על זמינות ה-writes אבל שובר את הבטחת החפיפה של R + W > N." }, lesson: "sd-replication-topologies" },
  { term: "Read repair", track: "architecture", def: { en: "Fixing stale replicas during a read: the coordinator notices differing versions among the replicas it asked and writes the newest back to the stale ones.", he: "תיקון replicas ישנות בזמן קריאה: ה-coordinator מזהה גרסאות שונות בין ה-replicas ששאל וכותב את החדשה ביותר לישנות." }, lesson: "sd-replication-topologies" },
  { term: "Anti-entropy repair", track: "architecture", aliases: ["anti-entropy", "nodetool repair"], def: { en: "Background reconciliation where replicas compare Merkle trees of their data ranges and stream only the differing parts; in Cassandra it must run within gc_grace_seconds.", he: "יישור ברקע שבו replicas משוות Merkle trees של טווחי הדאטה שלהן ומשדרות רק את החלקים ששונים; ב-Cassandra חייב לרוץ בתוך gc_grace_seconds." }, lesson: "sd-replication-topologies" },
  { term: "Phi accrual failure detector", track: "architecture", aliases: ["phi accrual", "phi_convict_threshold"], def: { en: "A failure detector that outputs a suspicion level φ from the history of heartbeat arrival times instead of a fixed timeout; Cassandra convicts a node at φ = 8 by default.", he: "גלאי כשלים שמוציא רמת חשד φ מהיסטוריית זמני ההגעה של heartbeats במקום timeout קבוע; Cassandra מכריז על node כנפול ב-φ = 8 כברירת מחדל." }, lesson: "sd-replication-topologies" },
  { term: "Semi-synchronous replication", track: "architecture", aliases: ["semi-sync"], def: { en: "The primary waits for at least one replica to receive (not apply) a transaction before acknowledging; MySQL falls back to async after a timeout (10 s default).", he: "ה-primary מחכה שלפחות replica אחת תקבל (לא תחיל) טרנזקציה לפני שהוא מחזיר ack; MySQL יורד ל-async אחרי timeout (10 שניות כברירת מחדל)." }, lesson: "sd-replication-topologies" }
);

// ---------------------------------------------------------------------------
// 3. Geospatial indexing
// ---------------------------------------------------------------------------
const GEO_PRECISION = `<table>
<tr><th>Geohash length</th><th>Cell size (at the equator)</th><th>Typical use</th></tr>
<tr><td>4</td><td>39.1 km × 19.5 km</td><td>City / region sharding key</td></tr>
<tr><td>5</td><td>4.9 km × 4.9 km</td><td>"Restaurants in this area", coarse driver buckets</td></tr>
<tr><td>6</td><td>1.2 km × 0.61 km</td><td>Nearby drivers / stores within ~600 m</td></tr>
<tr><td>7</td><td>153 m × 153 m</td><td>Street-level, pickup points</td></tr>
<tr><td>8</td><td>38 m × 19 m</td><td>Building</td></tr>
<tr><td>9</td><td>4.8 m × 4.8 m</td><td>Parking spot</td></tr>
</table>`;

const GEO_PRECISION_HE = `<table>
<tr><th>אורך ה-geohash</th><th>גודל התא (בקו המשווה)</th><th>שימוש טיפוסי</th></tr>
<tr><td>4</td><td>39.1 km × 19.5 km</td><td>מפתח sharding לפי עיר או אזור</td></tr>
<tr><td>5</td><td>4.9 km × 4.9 km</td><td>"מסעדות באזור", וקבוצות נהגים גסות</td></tr>
<tr><td>6</td><td>1.2 km × 0.61 km</td><td>נהגים או חנויות ברדיוס של כ-600 מטר</td></tr>
<tr><td>7</td><td>153 m × 153 m</td><td>רמת הרחוב, נקודות איסוף</td></tr>
<tr><td>8</td><td>38 m × 19 m</td><td>בניין</td></tr>
<tr><td>9</td><td>4.8 m × 4.8 m</td><td>מקום חניה</td></tr>
</table>`;

const GEO_PG = `<pre>CREATE EXTENSION IF NOT EXISTS postgis;
CREATE TABLE stores (
  id    bigint PRIMARY KEY,
  name  text,
  loc   geography(Point, 4326) NOT NULL        -- WGS84, distances in meters
);
CREATE INDEX stores_loc_gist ON stores USING GIST (loc);

-- 10 nearest within 2 km. ST_MakePoint takes (LONGITUDE, LATITUDE)!
SELECT id, name,
       round(ST_Distance(loc, ST_MakePoint(34.7818, 32.0853)::geography)) AS meters
  FROM stores
 WHERE ST_DWithin(loc, ST_MakePoint(34.7818, 32.0853)::geography, 2000)   -- uses the GiST index
 ORDER BY loc &lt;-&gt; ST_MakePoint(34.7818, 32.0853)::geography                -- KNN, index-assisted
 LIMIT 10;

EXPLAIN shows:  Index Scan using stores_loc_gist on stores
                  Order By: (loc &lt;-&gt; '0101000020E6100000...'::geography)</pre>`;

const GEO_REDIS = `<pre># Redis GEO = a sorted set whose score is a 52-bit geohash. Longitude first.
GEOADD drivers:tlv 34.7818 32.0853 driver:42 34.7940 32.0700 driver:77
GEOSEARCH drivers:tlv FROMLONLAT 34.7800 32.0800 BYRADIUS 2 km ASC COUNT 10 WITHDIST
1) 1) "driver:42"
   2) "0.6134"
2) 1) "driver:77"
   2) "1.7257"
GEOHASH drivers:tlv driver:42        # -&gt; "sv8wx2..." (11-char geohash)

# Members have no per-member TTL: track liveness separately and sweep
ZADD drivers:tlv:seen 1763800000 driver:42
ZRANGEBYSCORE drivers:tlv:seen -inf 1763799970     # silent for 30 s -&gt; ZREM from both</pre>`;

const GEO_ES = `<pre>PUT /places
{ "mappings": { "properties": { "loc": { "type": "geo_point" }, "kind": { "type": "keyword" } } } }

GET /places/_search
{
  "query": { "bool": {
    "filter": [ { "term": { "kind": "cafe" } },
                { "geo_distance": { "distance": "1.5km", "loc": { "lat": 32.0853, "lon": 34.7818 } } } ] } },
  "sort": [ { "_geo_distance": { "loc": { "lat": 32.0853, "lon": 34.7818 }, "order": "asc", "unit": "m" } } ],
  "size": 10
}</pre>`;

window.INFRA.lessons.push({
  id: "sd-geospatial-indexing",
  track: "architecture",
  order: 32,
  icon: "🗺️",
  level: 3,
  minutes: 20,
  title: {
    en: "Geospatial Indexing: Geohash, Quadtrees, S2, H3, PostGIS, Redis GEO",
    he: "אינדקס גיאוגרפי: Geohash, Quadtrees, S2, H3, PostGIS, Redis GEO"
  },
  tldr: {
    en: "A B-tree can't answer 'what's near me' on two columns, so every geo index turns 2-D space into cells with 1-D ids (geohash, S2, H3) or a spatial tree (quadtree, R-tree/GiST, BKD). The query is always the same shape: covering cells (your cell plus neighbors) give candidates, an exact distance filter gives the answer. At scale the hard parts are hot cells in dense cities and moving objects: 1M drivers every 4 s is 250k writes/s, which belongs in memory, not a B-tree.",
    he: "B-tree לא יודע לענות על 'מה קרוב אליי' על שתי עמודות, אז כל אינדקס גיאוגרפי הופך מרחב דו-ממדי לתאים עם מזהים חד-ממדיים (geohash, S2, H3) או לעץ מרחבי (quadtree, R-tree/GiST, BKD). צורת ה-query תמיד זהה: תאים מכסים (התא שלך ועוד השכנים) נותנים מועמדים, וסינון מרחק מדויק נותן את התשובה. בסקייל, החלקים הקשים הם תאים חמים במרכזי ערים ואובייקטים זזים: מיליון נהגים כל 4 שניות זה 250k writes בשנייה, וזה שייך לזיכרון, לא ל-B-tree."
  },
  intro: {
    en: `<p>Your first task on a delivery app sounds easy: show the ten nearest couriers. You have a table with <code>lat</code> and <code>lng</code>, so you add an index on both columns and write a query. In the test database it's fast. In production it reads a huge part of the table to return ten rows, and the index seems to do almost nothing.</p>
<p>The index isn't broken. It sorts by one column first, and "near me" is a question about two at the same time. In this lesson we'll see how to turn a point on the map into a key that an ordinary index can handle, meet the grids that everyone uses (geohash, S2, H3), and write the query in PostGIS, Redis and Elasticsearch. At the end we'll do it for 1M drivers that move every few seconds, which is also a favorite interview question.</p>`,
    he: `<p>המשימה הראשונה שלך באפליקציית משלוחים נשמעת קלה: להציג את עשרת השליחים הקרובים. יש לך טבלה עם <code>lat</code> ועם <code>lng</code>, אז אתה מוסיף אינדקס על שתי העמודות וכותב query. ב-DB של הבדיקות הוא מהיר. בפרודקשן הוא קורא חלק ענק מהטבלה כדי להחזיר עשר שורות, והאינדקס כאילו לא עושה כמעט כלום.</p>`
  },
  analogy: {
    en: "Finding the nearest pharmacy with a phone book sorted by street name is hopeless. So the city is cut into numbered squares on a map grid, and the book is sorted by square number: you look up your square and the 8 around it, then measure. Geohash uses rectangles that halve again and again, H3 uses hexagons like a honeycomb so every neighbor is equally far, and a quadtree draws smaller squares only where shops are crowded.",
    he: "למצוא את בית המרקחת הכי קרוב עם ספר טלפונים שממוין לפי שם רחוב זה חסר סיכוי. אז מחלקים את העיר לריבועים ממוספרים על רשת במפה, וממיינים את הספר לפי מספר הריבוע: מחפשים את הריבוע שלך ואת 8 שמסביבו, ואז מודדים. Geohash משתמש במלבנים שמתחלקים לחצי שוב ושוב, H3 משתמש במשושים כמו כוורת כך שכל שכן נמצא באותו מרחק, ו-quadtree מצייר ריבועים קטנים יותר רק איפה שיש צפיפות של חנויות."
  },
  sections: [
    {
      h: { en: "Why a normal index fails, and what replaces it", he: "למה אינדקס רגיל נכשל, ומה בא במקומו" },
      body: {
        en: `<p>An index on <code>(lat, lng)</code> can narrow only by its first column. "Latitude between 32.07 and 32.10" is a stripe that goes around the whole planet, and the database then checks the longitude of every row in that stripe. Two separate indexes combined with a bitmap AND help a bit, but not enough.</p>
<p>The real fix is to turn two dimensions into one, so that <strong>points close to each other in space get keys close to each other in the index</strong>. There are four common ways:</p>
<ul>
<li><strong>Z-order (Morton) curve</strong>: take the bits of the longitude and the latitude and interleave them. Geohash is exactly this, printed in base32. A prefix of the string is the rectangle that contains the point.</li>
<li><strong>Hilbert curve</strong>: the same idea, but the curve makes no long jumps between adjacent cells, so neighbors stay closer in the index. Google S2 uses it on the six faces of a cube projected onto the sphere.</li>
<li><strong>Hierarchical hexagons</strong> (H3): not a curve. Each cell has 6 neighbors at an equal distance, and a 64-bit id that includes its resolution.</li>
<li><strong>Trees</strong>: a quadtree splits a square into 4 when it holds too many points. An R-tree keeps bounding boxes, and PostGIS implements it on GiST. A BKD tree is what Lucene and Elasticsearch use for <code>geo_point</code>.</li>
</ul>
<p>They look different, but you use all of them with one rule: <strong>cells give candidates, geometry gives truth</strong>. The index quickly returns everything in a few cells. Then you compute the real distance (haversine, or the database's own function on a spheroid) and drop the points in the corners, outside the radius.</p>
<p>Geohash is the simplest of them, so let's take it apart first.</p>`,
        he: `<p>אינדקס על <code>(lat, lng)</code> יודע לצמצם רק לפי העמודה הראשונה. "קו רוחב בין 32.07 ל-32.10" הוא רצועה שמקיפה את כל כדור הארץ, ואז ה-DB בודק את קו האורך של כל שורה ברצועה. שני אינדקסים נפרדים עם bitmap AND עוזרים קצת, אבל לא מספיק.</p>
<p>התיקון האמיתי הוא להפוך שני ממדים לאחד, כך ש<strong>נקודות קרובות במרחב יקבלו מפתחות קרובים באינדקס</strong>. יש ארבע דרכים נפוצות:</p>
<ul>
<li><strong>עקומת Z-order (או Morton)</strong>: לוקחים את הביטים של קו האורך ושל קו הרוחב ומשלבים אותם לסירוגין. Geohash הוא בדיוק זה, מודפס ב-base32. ה-prefix של המחרוזת הוא המלבן שמכיל את הנקודה.</li>
<li><strong>עקומת Hilbert</strong>: אותו רעיון, אבל בלי קפיצות ארוכות בין תאים סמוכים, ולכן שכנים נשארים קרובים יותר באינדקס. S2 של Google משתמש בה על שש הפאות של קובייה שמוטלת על הכדור.</li>
<li><strong>משושים היררכיים</strong> (H3): לא עקומה. לכל תא יש 6 שכנים במרחק שווה, ומזהה של 64 ביט שכולל את ה-resolution שלו.</li>
<li><strong>עצים</strong>: quadtree מפצל ריבוע ל-4 כשיש בו יותר מדי נקודות. R-tree שומר מלבנים חוסמים, ו-PostGIS מממש אותו מעל GiST. BKD tree הוא מה ש-Lucene ו-Elasticsearch משתמשים בו בשביל <code>geo_point</code>.</li>
</ul>
<p>הם נראים שונים, אבל משתמשים בכולם לפי כלל אחד: <strong>התאים נותנים מועמדים, הגיאומטריה נותנת אמת</strong>. האינדקס מחזיר מהר את כל מה שנמצא בכמה תאים. אחר כך מחשבים את המרחק האמיתי (haversine, או הפונקציה של ה-DB על ספרואיד) וזורקים את הנקודות שבפינות, מחוץ לרדיוס.</p>
<p>Geohash הוא הפשוט מכולם, אז נפרק אותו ראשון.</p>`
      }
    },
    {
      h: { en: "Geohash: precision and the edge problem", he: "Geohash: רמת דיוק ובעיית הקצה" },
      body: {
        en: `<p>A geohash is a short string, and every character you add makes the rectangle smaller. In the table, look at how fast it shrinks:</p>
${GEO_PRECISION}
<p>These are sizes at the equator. The width shrinks with cos(latitude), so in Tel Aviv, at 32°N, a cell of 6 characters is about 1.04 km × 0.61 km.</p>
<p>How many characters do you need? <strong>Pick a cell whose shorter side is at least the search radius</strong>, and query that cell plus its 8 neighbors. Then every point within the radius is guaranteed to be in one of the 9. For a radius of 500 m that's 6 characters, and for a full kilometer it's 5.</p>
<p>Why the neighbors? This is the <strong>edge problem</strong>. The script encodes the center of Tel Aviv and a point 590 m south of it. Guess how much of the string they share:</p>
<pre>python3 - &lt;&lt;'EOF'
import geohash2 as g                    # pip install geohash2
print(g.encode(32.0853, 34.7818, 6))    # sv8wx2
print(g.encode(32.0800, 34.7818, 6))    # sv8wrr   590 m away, different cell
EOF</pre>
<p>Only 4 characters. A search for "the same 6-character prefix" would miss a neighbor 590 m away, and still match two points that are 1 km apart inside one cell. At the equator and at the antimeridian it's worse: neighbors there share no prefix at all. That's why the query is always 9 cells and never "same prefix".</p>
<p>Geohash is popular because it's just a string. A <code>LIKE 'sv8w%'</code> or a range scan works in any KV store or B-tree, and the first characters make a natural <strong>shard key prefix</strong> (4 characters are roughly one large city). It has weaknesses too. The rectangles are distorted by latitude, the diagonal neighbors are farther than the others, and one fixed precision can't fit both Manhattan and the Negev.</p>
<p>The other grids were built to fix exactly these three.</p>`,
        he: `<p>geohash הוא מחרוזת קצרה, וכל תו שמוסיפים מקטין את המלבן. ראה בטבלה כמה מהר הוא מתכווץ:</p>
${GEO_PRECISION_HE}
<p>אלה גדלים בקו המשווה. הרוחב מתכווץ לפי cos(latitude), ולכן בתל אביב, בקו רוחב 32 צפון, תא של 6 תווים הוא בערך 1.04 על 0.61 ק"מ.</p>
<p>כמה תווים צריך? <strong>בוחרים תא שהצלע הקצרה שלו היא לפחות רדיוס החיפוש</strong>, ושואלים על התא הזה ועל 8 השכנים שלו. כך כל נקודה בתוך הרדיוס נמצאת בוודאות באחד מ-9 התאים. לרדיוס של 500 מטר אלה 6 תווים, ולקילומטר שלם 5.</p>
<p>למה צריך את השכנים? זו <strong>בעיית הקצה</strong>. הסקריפט מקודד את מרכז תל אביב ונקודה 590 מטר דרומה ממנו. נחש איזה חלק מהמחרוזת משותף להן:</p>
<pre>python3 - &lt;&lt;'EOF'
import geohash2 as g                    # pip install geohash2
print(g.encode(32.0853, 34.7818, 6))    # sv8wx2
print(g.encode(32.0800, 34.7818, 6))    # sv8wrr   590 m away, different cell
EOF</pre>
<p>רק 4 תווים. חיפוש של "אותו prefix של 6 תווים" היה מפספס שכן במרחק 590 מטר, ועדיין מתאים שתי נקודות במרחק קילומטר בתוך תא אחד. בקו המשווה ובקו התאריך המצב גרוע יותר: שם לשכנים אין prefix משותף בכלל. לכן ה-query הוא תמיד 9 תאים, ואף פעם לא "אותו prefix".</p>
<p>Geohash פופולרי כי הוא סתם מחרוזת. <code>LIKE 'sv8w%'</code> או range scan עובדים בכל KV store ובכל B-tree, והתווים הראשונים הם <strong>prefix טבעי ל-shard key</strong> (4 תווים הם בערך עיר גדולה אחת). יש לו גם חולשות. המלבנים מתעוותים לפי קו הרוחב, השכנים באלכסון רחוקים מהאחרים, ורמת דיוק קבועה אחת לא יכולה להתאים גם למנהטן וגם לנגב.</p>
<p>הרשתות האחרות נבנו כדי לתקן בדיוק את שלוש אלה.</p>`
      }
    },
    {
      h: { en: "Quadtrees, S2 and H3", he: "Quadtrees, S2 ו-H3" },
      body: {
        en: `<p>Each of the next three fixes one weakness of geohash: a quadtree adapts to density, S2 handles the shape of the sphere, and H3 makes the neighbors equal. In the table, start from the "Strength" row:</p>
<table>
<tr><th></th><th>Quadtree</th><th>Google S2</th><th>Uber H3</th></tr>
<tr><td>Cell shape</td><td>Squares, adaptive depth</td><td>Quadrilaterals on a cube projected to the sphere</td><td>Hexagons (+12 pentagons per resolution)</td></tr>
<tr><td>Levels</td><td>Split when a node exceeds K points (e.g. 100)</td><td>31 levels (0-30); level 30 ≈ 1 cm²</td><td>16 resolutions (0-15); res 0 = 122 cells</td></tr>
<tr><td>Ids</td><td>Path in the tree (in memory)</td><td>64-bit cell id, Hilbert order: a range of ids = a region</td><td>64-bit index; parent has ~7 children (not exact containment)</td></tr>
<tr><td>Sizes to remember</td><td>Depends on density</td><td>Level 12 ≈ 5 km², level 16 ≈ 0.02 km²</td><td>Res 7 ≈ 5.2 km², res 8 ≈ 0.74 km² (edge ~530 m), res 9 ≈ 0.1 km²</td></tr>
<tr><td>Strength</td><td>Dense areas get small cells automatically</td><td>Region covering: a circle or polygon becomes a few id ranges to scan</td><td>Equidistant neighbors, k-rings, great for aggregation (supply, demand, surge)</td></tr>
<tr><td>Used by</td><td>In-memory proximity services, game engines</td><td>Google Maps, MongoDB <code>2dsphere</code>, CockroachDB spatial indexes, BigQuery GIS</td><td>Uber (surge, dispatch), many mobility and delivery platforms, Databricks/Snowflake H3 functions</td></tr>
</table>
<p>H3 is the easiest to try. The code finds the hexagon of a point, the ring around it, and the larger cell that contains it:</p>
<pre>import h3                                   # h3-py v4 API names
cell = h3.latlng_to_cell(32.0853, 34.7818, 8)   # 15-hex-digit id, e.g. '88...' (res 8)
ring = h3.grid_disk(cell, 1)                     # cell + 6 neighbors = 7 cells
parent = h3.cell_to_parent(cell, 6)              # coarser cell, for sharding / rollups
# supply/demand per hexagon -&gt; surge multiplier; drivers indexed by res-8 cell</pre>
<p>Asking for the neighbors is one call, and because all 6 are at the same distance, you can average supply and demand over a ring without treating diagonals differently. That's why hexagons fit surge pricing. The cost is in the parent: seven small hexagons don't fill a larger one exactly, so totals per parent cell are approximate.</p>
<p>A <strong>quadtree</strong> is something you build yourself, usually in memory. For a "restaurants near me" service you load all the businesses (200M points are a few GB) and split until each leaf holds up to 100 points. Central London ends up 15 or more levels deep, while the Atlantic is one node. You rebuild it nightly or apply changes one by one, and copy the read-only tree to many servers. It's ideal for points that hardly change, and awkward for points that move every few seconds.</p>
<p>Often you don't need to build any of this, because the database you already run has it inside.</p>`,
        he: `<p>כל אחד משלושת הבאים מתקן חולשה אחת של geohash: quadtree מתאים את עצמו לצפיפות, S2 מטפל בצורה של הכדור, ו-H3 הופך את השכנים לשווים. התחל בטבלה מהשורה "חוזקה":</p>
<table>
<tr><th></th><th>Quadtree</th><th>Google S2</th><th>Uber H3</th></tr>
<tr><td>צורת התא</td><td>ריבועים, עומק אדפטיבי</td><td>מרובעים על קובייה שמוטלת על הכדור</td><td>משושים (ועוד 12 מחומשים בכל resolution)</td></tr>
<tr><td>רמות</td><td>מפצלים כש-node עובר K נקודות (למשל 100)</td><td>31 רמות (0-30); רמה 30 היא בערך 1 סמ"ר</td><td>16 רזולוציות (0-15); ב-res 0 יש 122 תאים</td></tr>
<tr><td>מזהים</td><td>מסלול בעץ (בזיכרון)</td><td>Cell id של 64 ביט בסדר Hilbert: טווח של מזהים = אזור</td><td>אינדקס של 64 ביט; להורה יש בערך 7 ילדים (לא הכלה מדויקת)</td></tr>
<tr><td>גדלים לזכור</td><td>תלוי בצפיפות</td><td>רמה 12 בערך 5 קמ"ר, רמה 16 בערך 0.02 קמ"ר</td><td>Res 7 בערך 5.2 קמ"ר, res 8 בערך 0.74 קמ"ר (צלע של כ-530 מטר), res 9 בערך 0.1 קמ"ר</td></tr>
<tr><td>חוזקה</td><td>אזורים צפופים מקבלים תאים קטנים אוטומטית</td><td>Region covering: עיגול או פוליגון הופכים לכמה טווחי מזהים לסריקה</td><td>שכנים במרחק שווה, k-rings, מעולה לאגרגציה (היצע, ביקוש, surge)</td></tr>
<tr><td>בשימוש ב-</td><td>שירותי proximity בזיכרון, מנועי משחק</td><td>Google Maps, <code>2dsphere</code> ב-MongoDB, אינדקסים מרחביים ב-CockroachDB, BigQuery GIS</td><td>Uber (surge, dispatch), הרבה פלטפורמות תחבורה ומשלוחים, פונקציות H3 ב-Databricks וב-Snowflake</td></tr>
</table>
<p>הכי קל לנסות את H3. הקוד מוצא את המשושה של נקודה, את הטבעת שסביבו, ואת התא הגדול שמכיל אותו:</p>
<pre>import h3                                   # h3-py v4 API names
cell = h3.latlng_to_cell(32.0853, 34.7818, 8)   # 15-hex-digit id, e.g. '88...' (res 8)
ring = h3.grid_disk(cell, 1)                     # cell + 6 neighbors = 7 cells
parent = h3.cell_to_parent(cell, 6)              # coarser cell, for sharding / rollups
# supply/demand per hexagon -&gt; surge multiplier; drivers indexed by res-8 cell</pre>
<p>לבקש את השכנים זו קריאה אחת, ומכיוון שכל ה-6 באותו מרחק, אפשר לחשב ממוצע של היצע וביקוש על טבעת בלי לטפל באלכסונים בנפרד. לכן משושים מתאימים לתמחור surge. המחיר הוא אצל ההורה: שבעה משושים קטנים לא ממלאים בדיוק אחד גדול, ולכן סיכומים לפי תא הורה הם בקירוב.</p>
<p>את ה-<strong>quadtree</strong> בונים לבד, בדרך כלל בזיכרון. לשירות של "מסעדות לידי" טוענים את כל העסקים (200 מיליון נקודות הן כמה GB) ומפצלים עד שבכל עלה יש עד 100 נקודות. מרכז לונדון מגיע לעומק של 15 רמות ומעלה, והאוקיינוס האטלנטי הוא node אחד. בונים אותו מחדש כל לילה או מחילים שינויים אחד אחד, ומעתיקים את העץ, לקריאה בלבד, להרבה שרתים. הוא אידיאלי לנקודות שכמעט לא משתנות, ומסורבל לנקודות שזזות כל כמה שניות.</p>
<p>הרבה פעמים לא צריך לבנות שום דבר מזה, כי זה כבר נמצא בתוך ה-DB שאתה מריץ.</p>`
      }
    },
    {
      h: { en: "The databases: PostGIS, Redis GEO, Elasticsearch", he: "ה-DBs: PostGIS, Redis GEO, Elasticsearch" },
      body: {
        en: `<p>Which one to use depends mostly on where the points live and how often they move.</p>
<p><strong>PostGIS</strong> is the default when the points are in Postgres anyway. You need a <code>geography</code> column and a GiST index, which is an R-tree over bounding boxes. In the query, notice that two different things use the index: <code>ST_DWithin</code> filters by radius, and the <code>&lt;-&gt;</code> operator orders by distance.</p>
${GEO_PG}
<p>The plan has no Sort step. The index itself returns the rows from near to far, so with <code>LIMIT 10</code> Postgres can stop early. Pay attention to the comment about <code>ST_MakePoint</code> as well: longitude comes first, and swapping the two is the most common mistake in this field.</p>
<p><strong>Redis GEO</strong> is the default for objects that <em>move</em>. It is a sorted set, so an update is one <code>GEOADD</code> in O(log n) that overwrites the member's position. In the sample, look at the end too, where old members are removed:</p>
${GEO_REDIS}
<p>A member can't have its own TTL, so a driver who closed the app would stay on the map forever. The second sorted set stores when each driver was last seen, and a cleanup job removes the silent ones. Redis assumes that the Earth is a perfect sphere, so a distance can be wrong by up to ~0.5%.</p>
<p><strong>Elasticsearch / OpenSearch</strong> is the default when location is one filter among several: "vegan cafés open now within 1.5 km, ranked by rating". Here the distance is just another clause in the query:</p>
${GEO_ES}
<p>The category filter and the distance filter run together, on a <code>geo_point</code> that is indexed in BKD trees. The <code>geotile_grid</code> and <code>geohash_grid</code> aggregations count points per cell, which is how you draw a heatmap on a map.</p>
<p>Cafés stand still. What changes when the points are a million drivers?</p>`,
        he: `<p>הבחירה תלויה בעיקר באיפה הנקודות נמצאות ובכמה פעמים הן זזות.</p>
<p><strong>PostGIS</strong> הוא ברירת המחדל כשהנקודות ממילא ב-Postgres. צריך עמודת <code>geography</code> ואינדקס GiST, שהוא R-tree על מלבנים חוסמים. שים לב ששני דברים שונים ב-query משתמשים באינדקס: <code>ST_DWithin</code> מסנן לפי רדיוס, והאופרטור <code>&lt;-&gt;</code> ממיין לפי מרחק.</p>
${GEO_PG}
<p>אין ב-plan שלב של Sort. האינדקס עצמו מחזיר את השורות מהקרוב לרחוק, ולכן עם <code>LIMIT 10</code> אפשר לעצור מוקדם. שים לב גם להערה על <code>ST_MakePoint</code>: קו האורך בא ראשון, והחלפה בין השניים היא הטעות הנפוצה ביותר בתחום הזה.</p>
<p><strong>Redis GEO</strong> הוא ברירת המחדל לאובייקטים <em>שזזים</em>. זה sorted set, ולכן עדכון הוא <code>GEOADD</code> אחד ב-O(log n) שדורס את המיקום הקודם. הסתכל בדוגמה גם על הסוף, שם מסירים members ישנים:</p>
${GEO_REDIS}
<p>ל-member לא יכול להיות TTL משלו, ולכן נהג שסגר את האפליקציה היה נשאר על המפה לנצח. ה-sorted set השני שומר מתי כל נהג נראה לאחרונה, ותהליך ניקוי מסיר את השותקים. Redis מניח שכדור הארץ הוא כדור מושלם, ולכן מרחק יכול להיות שגוי בעד כ-0.5%.</p>
<p><strong>Elasticsearch / OpenSearch</strong> הוא ברירת המחדל כשהמיקום הוא פילטר אחד מכמה: "בתי קפה טבעוניים שפתוחים עכשיו ברדיוס 1.5 ק"מ, לפי דירוג". כאן המרחק הוא רק עוד סעיף ב-query:</p>
${GEO_ES}
<p>הסינון לפי קטגוריה והסינון לפי מרחק רצים יחד, על <code>geo_point</code> שמאונדקס ב-BKD trees. האגרגציות <code>geotile_grid</code> ו-<code>geohash_grid</code> סופרות נקודות בכל תא, וככה מציירים מפת חום.</p>
<p>בתי קפה עומדים במקום. מה משתנה כשהנקודות הן מיליון נהגים?</p>`
      }
    },
    {
      h: { en: "Nearest driver at scale: query shape, update rate, hot cells", he: "הנהג הקרוב בסקייל: צורת ה-query, קצב עדכונים, תאים חמים" },
      body: {
        en: `<p><strong>The query keeps its shape.</strong> It's the same one as in the "nearby places" design case, and it goes like this:</p>
<ol>
<li>Take the rider's point and find its cell, at a resolution close to the search radius.</li>
<li>Add the neighbors: 9 geohash cells, or an H3 k-ring. These are the candidates.</li>
<li>Filter by exact distance and by freshness, for example seen less than 10 s ago.</li>
<li>Rank by <strong>ETA from the routing engine</strong>, not by straight-line distance. A driver 300 m away on the other side of a highway may be 8 minutes away.</li>
<li>If there are fewer than K candidates, widen to k-ring 2, then 3, up to a cap.</li>
</ol>
<p><strong>What changes is the update rate.</strong> 1M online drivers with one ping every 4 seconds are <strong>250k writes/s</strong>. At about 100 bytes each that's around 25 MB/s, so bandwidth isn't the problem. The problem is what each write costs. As an INSERT into Postgres, every ping adds WAL, GiST maintenance and work for vacuum, and at this rate that's a cluster, not a table.</p>
<p>Matching needs only the latest position, and this makes it cheap. Keep the live index in memory (Redis GEO or your own service) and overwrite. Send the pings to Kafka as well, so that trip history, ETA training and fraud detection get them later from cheap storage. Shard by city or by a coarse cell (geohash 4, H3 resolution 4-5), so that a query touches one shard, and rarely 2 at a border. If you key the data by cell, a driver who crosses a boundary has to be removed from the old cell and added to the new one, so keep a map of <code>driver_id → current_cell</code>.</p>
<p><strong>Then come the hot cells.</strong> At 18:00 a few cells in the center hold 20k drivers and get most of the queries. Use finer cells where it's dense: a quadtree split, or H3 resolution 9 in the center and 7 in the suburbs. Add read replicas for the hot shards, and cap the candidates: return the first 50 by distance, not all 3,000 in the ring. And cache "drivers near cell X" for 1-2 s, because thousands of riders in that cell ask the same question.</p>
<blockquote>💡 Real world: dispatch systems usually don't give each request its nearest driver on the spot. They collect the requests of an area for 1-2 seconds and solve them together, for the lowest total ETA. That's one more reason to keep the live index in memory, next to the matcher.</blockquote>
<p>Back to your first task. For couriers in a small city, PostGIS with <code>ST_DWithin</code> and <code>&lt;-&gt;</code> is the whole answer. When they start to move by the thousands, the live positions go to memory and the query stays the same. What to remember: cells for candidates, geometry for truth, and always ask the neighbors too. More on busy cells in <a href="#/lesson/sd-counters-and-hot-keys">counters and hot keys</a>, and on choosing a shard key in <a href="#/lesson/db-sharding">sharding</a>.</p>`,
        he: `<p><strong>ה-query שומר על הצורה שלו.</strong> זו אותה צורה כמו בתרגיל העיצוב של "מקומות קרובים", והיא נראית ככה:</p>
<ol>
<li>לוקחים את הנקודה של הנוסע ומוצאים את התא שלה, ברזולוציה שקרובה לרדיוס החיפוש.</li>
<li>מוסיפים את השכנים: 9 תאי geohash, או k-ring של H3. אלה המועמדים.</li>
<li>מסננים לפי מרחק מדויק ולפי רעננות, למשל נהג שנראה לפני פחות מ-10 שניות.</li>
<li>מדרגים לפי <strong>ETA ממנוע הניווט</strong>, לא לפי מרחק אווירי. נהג במרחק 300 מטר, מעבר לכביש מהיר, יכול להיות במרחק 8 דקות.</li>
<li>אם יש פחות מ-K מועמדים, מרחיבים ל-k-ring של 2, אחר כך 3, עד תקרה.</li>
</ol>
<p><strong>מה שמשתנה הוא קצב העדכונים.</strong> מיליון נהגים מחוברים, עם ping אחד כל 4 שניות, הם <strong>250k writes בשנייה</strong>. בערך 100 בתים לכל אחד זה כ-25 MB/s, אז רוחב הפס הוא לא הבעיה. הבעיה היא כמה עולה כל write. בתור INSERT ל-Postgres, כל ping מוסיף WAL, תחזוקת GiST ועבודה ל-vacuum, ובקצב הזה מדובר ב-cluster, לא בטבלה.</p>
<p>בשביל ההתאמה צריך רק את המיקום האחרון, וזה מה שהופך את זה לזול. מחזיקים את האינדקס החי בזיכרון (Redis GEO או שירות משלך) ודורסים. שולחים את ה-pings גם ל-Kafka, כדי שהיסטוריית הנסיעות, אימון ה-ETA וזיהוי ה-fraud יקבלו אותם אחר כך מאחסון זול. עושים sharding לפי עיר או לפי תא גס (geohash של 4 תווים, או H3 ברזולוציה 4 או 5), וכך query נוגע ב-shard אחד, ולעיתים רחוקות בשניים, על הגבול. אם המפתח הוא התא, נהג שחוצה גבול צריך להיות מוסר מהתא הישן ומתווסף לחדש, ולכן שומרים מיפוי של <code>driver_id → current_cell</code>.</p>
<p><strong>ואז מגיעים התאים החמים.</strong> בשעה 18:00 כמה תאים במרכז מחזיקים 20 אלף נהגים ומקבלים את רוב ה-queries. משתמשים בתאים קטנים יותר איפה שצפוף: פיצול של quadtree, או H3 ברזולוציה 9 במרכז ו-7 בפרברים. מוסיפים read replicas ל-shards החמים, ומגבילים את המועמדים: מחזירים את 50 הראשונים לפי מרחק, לא את כל ה-3,000 בטבעת. ושומרים ב-cache את "נהגים ליד תא X" לשנייה או שתיים, כי אלפי נוסעים באותו תא שואלים את אותה שאלה.</p>
<blockquote>💡 מהשטח: מערכות dispatch בדרך כלל לא נותנות לכל בקשה מיד את הנהג הקרוב אליה. הן אוספות את הבקשות של אזור במשך שנייה או שתיים ופותרות אותן יחד, כדי להגיע ל-ETA הכולל הנמוך ביותר. זו עוד סיבה להחזיק את האינדקס החי בזיכרון, ליד ה-matcher.</blockquote>
<p>בחזרה למשימה הראשונה שלך. לשליחים בעיר קטנה, PostGIS עם <code>ST_DWithin</code> ועם <code>&lt;-&gt;</code> הוא כל התשובה. כשאלפים מהם מתחילים לזוז, המיקומים החיים עוברים לזיכרון וה-query נשאר אותו דבר. מה לזכור: תאים למועמדים, גיאומטריה לאמת, ותמיד שואלים גם את השכנים. עוד על תאים עמוסים בשיעור על <a href="#/lesson/sd-counters-and-hot-keys">מונים ו-hot keys</a>, ועל בחירת shard key בשיעור על <a href="#/lesson/db-sharding">sharding</a>.</p>`
      }
    }
  ],
  diagram: `Geohash precision 6 around the rider R: query 9 cells, then exact distance
  +--------+--------+--------+
  | sv8wx0 | sv8wx2 | sv8wx8 |      driver pings (250k/s)
  +--------+--------+--------+        |
  | sv8wrp |sv8wrr R| sv8wrx |       v
  +--------+--------+--------+   [ingest] --> Redis GEO shard (city / geohash-4)  --> Kafka --> history
  | sv8wrn | sv8wrq | sv8wrw |        rider -> [matcher]: cells -> candidates -> filter -> rank by ETA
  +--------+--------+--------+
  H3: hexagon + grid_disk(k=1) = 7 cells, all neighbors equidistant`,
  handsOn: [
    { cmd: "redis-cli GEOADD drivers:tlv 34.7818 32.0853 d42 34.7940 32.0700 d77 && redis-cli GEOSEARCH drivers:tlv FROMLONLAT 34.78 32.08 BYRADIUS 2 km ASC WITHDIST", what: { en: "Add two drivers (longitude first!) and find those within 2 km, nearest first with distances.", he: "מוסיפים שני נהגים (קו אורך קודם!) ומוצאים את אלה שברדיוס 2 ק\"מ, הקרוב קודם, עם מרחקים." } },
    { cmd: "redis-cli TYPE drivers:tlv && redis-cli ZRANGE drivers:tlv 0 -1 WITHSCORES", what: { en: "See that a GEO key is just a sorted set whose scores are 52-bit interleaved geohashes.", he: "לראות שמפתח GEO הוא סתם sorted set שה-scores שלו הם geohashes משולבים של 52 ביט." } },
    { cmd: "psql -c \"EXPLAIN ANALYZE SELECT id FROM stores WHERE ST_DWithin(loc, ST_MakePoint(34.7818,32.0853)::geography, 2000) ORDER BY loc <-> ST_MakePoint(34.7818,32.0853)::geography LIMIT 10;\"", what: { en: "Confirm PostGIS uses the GiST index for both the radius filter and the KNN ordering (look for 'Index Scan using ..._gist' and 'Order By').", he: "לוודא ש-PostGIS משתמש באינדקס GiST גם לסינון הרדיוס וגם למיון ה-KNN (לחפש 'Index Scan using ..._gist' ו-'Order By')." } },
    { cmd: "pip install h3 geohash2 && python3 -c \"import h3,geohash2 as g; c=h3.latlng_to_cell(32.0853,34.7818,8); print(c, len(h3.grid_disk(c,1)), g.encode(32.0853,34.7818,6))\"", what: { en: "Get the H3 res-8 hexagon and its 1-ring (7 cells) and the 6-char geohash for the same point.", he: "לקבל את המשושה של H3 ברזולוציה 8 ואת הטבעת שלו (7 תאים), ואת ה-geohash של 6 תווים לאותה נקודה." } }
  ],
  mnemonic: {
    en: "\"Cells for candidates, geometry for truth, neighbors always.\" And: 6 chars ≈ 1 km, 1M drivers / 4 s = 250k writes/s.",
    he: "\"תאים למועמדים, גיאומטריה לאמת, ותמיד גם השכנים.\" ועוד: 6 תווים זה בערך קילומטר, ומיליון נהגים כל 4 שניות זה 250k writes בשנייה."
  },
  pitfalls: [
    { en: "Swapping latitude and longitude. PostGIS ST_MakePoint, Redis GEOADD and GeoJSON all take longitude first; Google Maps URLs and most humans say lat first. A swapped Tel Aviv point lands in the sea west of Cyprus.", he: "להחליף בין קו רוחב לקו אורך. ST_MakePoint ב-PostGIS, GEOADD ב-Redis ו-GeoJSON כולם מקבלים קו אורך קודם; כתובות של Google Maps ורוב בני האדם אומרים קו רוחב קודם. נקודה של תל אביב עם צירים הפוכים נוחתת בים, מערבית לקפריסין." },
    { en: "Querying only the rider's own cell (or 'same geohash prefix'). Points a few meters away across a boundary are missed; always include neighbors and filter by exact distance.", he: "לשאול רק על התא של הנוסע (או 'אותו prefix של geohash'). נקודות במרחק כמה מטרים מעבר לגבול מתפספסות; תמיד כוללים שכנים ומסננים לפי מרחק מדויק." },
    { en: "Writing every location ping to the primary relational database. At 250k/s the WAL, index maintenance and vacuum collapse; keep the latest position in memory and stream history to Kafka/object storage.", he: "לכתוב כל ping של מיקום ל-DB הרלציוני הראשי. ב-250k בשנייה ה-WAL, תחזוקת האינדקס וה-vacuum קורסים; מחזיקים את המיקום האחרון בזיכרון ומזרימים היסטוריה ל-Kafka או ל-object storage." },
    { en: "Using geometry (planar degrees) instead of geography for distances in PostGIS: ST_DWithin(geom, point, 2000) means 2000 degrees, i.e. the whole planet. Use geography or a projected SRID in meters.", he: "להשתמש ב-geometry (מעלות במישור) במקום geography למרחקים ב-PostGIS: בקריאה ST_DWithin(geom, point, 2000) המספר 2000 הוא מעלות, כלומר כל כדור הארץ. משתמשים ב-geography או ב-SRID מוקרן במטרים." }
  ],
  interview: [
    {
      q: { en: "Design 'find the 10 nearest available drivers' for 1M drivers sending location every 4 seconds.", he: "תתכנן 'למצוא את 10 הנהגים הזמינים הקרובים' ל-מיליון נהגים ששולחים מיקום כל 4 שניות." },
      a: { en: "Numbers first: 250k location writes/s, ~25 MB/s, only the latest position matters. Live index in memory: Redis GEO (or a custom service) sharded by city / coarse cell, GEOADD overwrites position; a last-seen sorted set lets a sweeper drop drivers silent for 30 s. Availability (on trip / free) is a separate small key or a separate GEO set for free drivers only, so queries don't scan busy ones. Query: GEOSEARCH BYRADIUS from the rider with COUNT 50, then call the routing engine for ETA on those 50 and return the top 10; widen the radius if fewer than 10. Pings also go to Kafka for history. Hot downtown cells: finer sharding there, read replicas, and a 1-2 s cache per cell. Failure: losing a Redis shard loses only live positions, which rebuild from the next pings within 4 s.", he: "קודם מספרים: 250k כתיבות מיקום בשנייה, בערך 25 MB/s, ורק המיקום האחרון חשוב. אינדקס חי בזיכרון: Redis GEO (או שירות ייעודי) עם sharding לפי עיר או תא גס, GEOADD דורס את המיקום; sorted set של last-seen מאפשר לתהליך ניקוי להוריד נהגים שלא שלחו כלום 30 שניות. זמינות (בנסיעה או פנוי) היא key קטן נפרד, או GEO set נפרד רק לנהגים פנויים, כדי ש-queries לא יסרקו עסוקים. Query: GEOSEARCH BYRADIUS מהנוסע עם COUNT 50, ואז קריאה למנוע הניווט ל-ETA של ה-50 האלה, ומחזירים את ה-10 הטובים; אם יש פחות מ-10, מרחיבים רדיוס. ה-pings הולכים גם ל-Kafka בשביל היסטוריה. תאים חמים במרכז: sharding עדין יותר שם, read replicas ו-cache של 1-2 שניות לכל תא. כשל: איבוד shard של Redis מאבד רק מיקומים חיים, שנבנים מחדש מה-pings הבאים תוך 4 שניות." }
    },
    {
      q: { en: "Geohash, S2 or H3: how do you choose?", he: "Geohash, S2 או H3: איך בוחרים?" },
      a: { en: "Geohash when you need something simple that works in any KV store or B-tree as a string prefix, and the use is radius lookup with 9-cell neighbors. S2 when you need accurate coverings of arbitrary regions (polygons, delivery zones, circles) turned into a few id ranges, with uniform-ish cells over the whole sphere; it's what MongoDB 2dsphere and CockroachDB use. H3 when you aggregate or analyze by area (supply/demand per hexagon, surge, heatmaps, ML features): equidistant neighbors make k-ring smoothing and movement analysis clean. The trade-off of H3 is that children don't exactly tile their parent, so hierarchical rollups are approximate.", he: "Geohash כשצריך משהו פשוט שעובד בכל KV store או B-tree כ-prefix של מחרוזת, והשימוש הוא חיפוש ברדיוס עם 9 תאים שכנים. S2 כשצריך כיסוי מדויק של אזורים שרירותיים (פוליגונים, אזורי משלוח, עיגולים) שהופך לכמה טווחי מזהים, עם תאים אחידים פחות או יותר על כל הכדור; זה מה ש-MongoDB 2dsphere ו-CockroachDB משתמשים בו. H3 כשמאגרגים או מנתחים לפי אזור (היצע וביקוש לכל משושה, surge, מפות חום, פיצ'רים ל-ML): שכנים במרחק שווה הופכים החלקה עם k-ring וניתוח תנועה לנקיים. ה-trade-off של H3 הוא שהילדים לא מרצפים בדיוק את ההורה, אז rollups היררכיים הם בקירוב." }
    },
    {
      q: { en: "Why not just put lat/lng in Postgres with a GiST index for the drivers too?", he: "למה לא פשוט לשים lat/lng ב-Postgres עם אינדקס GiST גם לנהגים?" },
      a: { en: "For static points (stores) that's exactly right. For drivers, each ping is an UPDATE: a new tuple version, a GiST index insert, WAL, and later vacuum. 250k/s of that is far beyond one primary (a 16-vCPU Postgres does a few thousand writes/s comfortably) and makes the table bloat constantly. The data is also disposable: a position older than 10 s is useless, so durability buys nothing. Keep live positions in memory and use Postgres/PostGIS for trips, zones and analytics.", he: "לנקודות סטטיות (חנויות) זה בדיוק נכון. לנהגים, כל ping הוא UPDATE: גרסת tuple חדשה, הכנסה לאינדקס GiST, WAL, ואחר כך vacuum. 250k כאלה בשנייה זה הרבה מעבר ל-primary אחד (Postgres עם 16 vCPU עושה בנוחות כמה אלפי writes בשנייה), והטבלה מתנפחת כל הזמן. הדאטה גם חד-פעמי: מיקום בן יותר מ-10 שניות חסר ערך, אז עמידות לא קונה כלום. מחזיקים מיקומים חיים בזיכרון ומשתמשים ב-Postgres ו-PostGIS לנסיעות, אזורים ואנליטיקס." }
    }
  ],
  quiz: [
    {
      q: { en: "You search a 500 m radius with geohash cells. Which approach is correct?", he: "מחפשים ברדיוס 500 מטר עם תאי geohash. איזו גישה נכונה?" },
      options: [
        { en: "Precision 9 and only the rider's cell", he: "דיוק 9 ורק התא של הנוסע" },
        { en: "Precision 6 (≈1.2 × 0.6 km), the center cell plus its 8 neighbors, then filter by exact distance", he: "דיוק 6 (בערך 1.2 על 0.6 ק\"מ), התא המרכזי ועוד 8 שכנים, ואז סינון לפי מרחק מדויק" },
        { en: "Precision 3 and return everything in the cell", he: "דיוק 3 ולהחזיר את כל מה שבתא" },
        { en: "All points sharing the same 6-char prefix", he: "כל הנקודות שחולקות את אותו prefix של 6 תווים" }
      ],
      answer: 1,
      explain: { en: "Pick a cell whose shorter side is at least the radius (0.61 km here), include the neighbors to handle boundaries, and use geometry for the final answer. For a 1 km radius you would go one level coarser, to precision 5.", he: "בוחרים תא שהצלע הקצרה שלו היא לפחות הרדיוס (כאן 0.61 ק\"מ), כוללים את השכנים כדי לטפל בגבולות, ומשתמשים בגיאומטריה לתשובה הסופית. לרדיוס של קילומטר עוברים לתא גס יותר ברמה אחת, כלומר דיוק 5." }
    },
    {
      q: { en: "1.5M drivers send a location every 5 seconds. Write rate?", he: "1.5 מיליון נהגים שולחים מיקום כל 5 שניות. מה קצב הכתיבה?" },
      options: [
        { en: "30k writes/s", he: "30k writes בשנייה" },
        { en: "300k writes/s", he: "300k writes בשנייה" },
        { en: "7.5M writes/s", he: "7.5M writes בשנייה" },
        { en: "3M writes/s", he: "3M writes בשנייה" }
      ],
      answer: 1,
      explain: { en: "1,500,000 / 5 = 300,000 writes/s. That's an in-memory index workload, sharded by area.", he: "1,500,000 חלקי 5 זה 300,000 writes בשנייה. זה עומס של אינדקס בזיכרון, עם sharding לפי אזור." }
    },
    {
      q: { en: "Why do ride-hailing platforms like hexagons (H3) for surge pricing?", he: "למה פלטפורמות הסעות אוהבות משושים (H3) לתמחור surge?" },
      options: [
        { en: "Hexagons are faster to compute than squares", he: "משושים מהירים יותר לחישוב מריבועים" },
        { en: "Every neighbor is at the same distance, so smoothing supply/demand over k-rings is uniform", he: "כל שכן נמצא באותו מרחק, אז החלקה של היצע וביקוש על k-rings אחידה" },
        { en: "Hexagons nest exactly into their parents", he: "משושים נכנסים בדיוק להורים שלהם" },
        { en: "Redis only supports hexagons", he: "Redis תומך רק במשושים" }
      ],
      answer: 1,
      explain: { en: "Squares have 4 edge neighbors and 4 farther diagonal ones; hexagons have 6 equidistant neighbors. H3 children do NOT nest exactly (aperture 7, approximate containment).", he: "לריבועים יש 4 שכנים בצלע ו-4 שכנים אלכסוניים רחוקים יותר; למשושים יש 6 שכנים באותו מרחק. ילדים ב-H3 לא נכנסים בדיוק להורה (aperture 7, הכלה בקירוב)." }
    },
    {
      q: { en: "Which PostGIS query pattern uses the GiST index for a radius search with nearest-first ordering?", he: "איזה תבנית query ב-PostGIS משתמשת באינדקס GiST לחיפוש ברדיוס עם מיון מהקרוב?" },
      options: [
        { en: "WHERE ST_Distance(loc, p) < 2000 ORDER BY ST_Distance(loc, p)", he: "WHERE ST_Distance(loc, p) < 2000 ORDER BY ST_Distance(loc, p)" },
        { en: "WHERE ST_DWithin(loc, p, 2000) ORDER BY loc <-> p LIMIT 10", he: "WHERE ST_DWithin(loc, p, 2000) ORDER BY loc <-> p LIMIT 10" },
        { en: "WHERE lat BETWEEN ... AND lng BETWEEN ...", he: "WHERE lat BETWEEN ... AND lng BETWEEN ..." },
        { en: "A sequential scan is always faster for geo", he: "Sequential scan תמיד מהיר יותר לגיאוגרפיה" }
      ],
      answer: 1,
      explain: { en: "ST_Distance in WHERE computes the distance for every row (no index). ST_DWithin is index-aware, and <-> is the KNN operator the GiST index can order by.", he: "ST_Distance ב-WHERE מחשב מרחק לכל שורה (בלי אינדקס). ST_DWithin מודע לאינדקס, ו-<-> הוא אופרטור ה-KNN שאינדקס GiST יודע למיין לפיו." }
    }
  ],
  related: ["sd-patterns-catalog", "redis-deep", "db-index-kinds", "db-search-engines", "db-sharding", "sd-counters-and-hot-keys"]
});

window.INFRA.glossary.push(
  { term: "H3", track: "architecture", aliases: ["H3 hexagons", "Uber H3"], def: { en: "Uber's hierarchical hexagonal grid: 16 resolutions with 64-bit cell ids and equidistant neighbors; used for surge, dispatch and spatial aggregation.", he: "רשת המשושים ההיררכית של Uber: 16 רזולוציות עם מזהי תאים של 64 ביט ושכנים במרחק שווה; משמשת ל-surge, ל-dispatch ולאגרגציה מרחבית." }, lesson: "sd-geospatial-indexing" },
  { term: "S2 cells", track: "architecture", aliases: ["Google S2", "S2 geometry"], def: { en: "Google's sphere-covering cells: a cube projected onto the Earth, ordered along a Hilbert curve, 31 levels with 64-bit ids; regions become a few id ranges.", he: "התאים של Google שמכסים את הכדור: קובייה שמוטלת על כדור הארץ, מסודרת לאורך עקומת Hilbert, 31 רמות עם מזהים של 64 ביט; אזורים הופכים לכמה טווחי מזהים." }, lesson: "sd-geospatial-indexing" },
  { term: "Quadtree", track: "architecture", def: { en: "A tree that splits a square region into 4 children when it holds too many points, so dense areas get small cells and empty areas stay coarse.", he: "עץ שמפצל אזור ריבועי ל-4 ילדים כשיש בו יותר מדי נקודות, כך שאזורים צפופים מקבלים תאים קטנים ואזורים ריקים נשארים גסים." }, lesson: "sd-geospatial-indexing" },
  { term: "PostGIS", track: "data", def: { en: "The spatial extension for PostgreSQL: geometry/geography types, GiST (R-tree) indexes, ST_DWithin and the <-> KNN operator.", he: "ההרחבה המרחבית של PostgreSQL: טיפוסי geometry ו-geography, אינדקסי GiST (R-tree), ST_DWithin ואופרטור ה-KNN <->." }, lesson: "sd-geospatial-indexing" },
  { term: "Space-filling curve", track: "architecture", aliases: ["Z-order curve", "Hilbert curve", "Morton order"], def: { en: "A curve that visits every cell of a 2-D grid, mapping it to 1-D so nearby points usually get nearby keys (Z-order in geohash, Hilbert in S2).", he: "עקומה שעוברת בכל תא ברשת דו-ממדית וממפה אותו לחד-ממד, כך שנקודות קרובות מקבלות בדרך כלל מפתחות קרובים (Z-order ב-geohash, Hilbert ב-S2)." }, lesson: "sd-geospatial-indexing" }
);

// ---------------------------------------------------------------------------
// 4. Driving the second half of a system design interview
// ---------------------------------------------------------------------------
const DD_LATENCY = `<table>
<tr><th>Operation</th><th>Typical (2026 hardware / cloud)</th><th>What it tells you</th></tr>
<tr><td>L1 cache hit / main memory access</td><td>~1 ns / ~80-100 ns</td><td>In-process cache beats any network hop by 1000x+</td></tr>
<tr><td>Uncontended mutex lock/unlock</td><td>~15-25 ns</td><td>Locks are cheap; contention is what costs</td></tr>
<tr><td>Compress 1 KB (LZ4 / zstd fast)</td><td>~1-3 µs</td><td>Compression on the wire is almost free</td></tr>
<tr><td>Read 1 MB sequentially from RAM</td><td>~50 µs</td><td>RAM bandwidth ~10-20 GB/s per core</td></tr>
<tr><td>NVMe random 4 KB read</td><td>~50-100 µs</td><td>~10k-1M IOPS per device depending on queue depth</td></tr>
<tr><td>Read 1 MB sequentially from local NVMe</td><td>~100-200 µs</td><td>PCIe 4/5 SSDs: 5-14 GB/s</td></tr>
<tr><td>Network round trip, same AZ</td><td>~0.1-0.3 ms</td><td>Each extra service hop ≈ 0.5-1 ms with serialization</td></tr>
<tr><td>Redis GET over the network, same AZ</td><td>~0.2-0.5 ms</td><td>A remote cache is ~1000x slower than local memory</td></tr>
<tr><td>Cloud block storage I/O (EBS gp3 class)</td><td>~0.5-1 ms</td><td>Network-attached disk is not local NVMe</td></tr>
<tr><td>Round trip across AZs (same region)</td><td>~0.5-2 ms</td><td>Sync replication across AZs costs ~1 ms per commit</td></tr>
<tr><td>Indexed point query in Postgres/MySQL</td><td>~0.5-2 ms end to end</td><td>Budget 5-10 DB calls per request, not 100</td></tr>
<tr><td>HDD seek</td><td>~5-10 ms</td><td>Why HDDs are for sequential/cold data only</td></tr>
<tr><td>S3 / object storage GET, first byte</td><td>~100-200 ms (Express One Zone: single-digit ms)</td><td>Never in a per-request hot path without a cache</td></tr>
<tr><td>Round trip US East ↔ US West / US ↔ EU</td><td>~60-70 ms / ~70-90 ms</td><td>Cross-region sync writes cost a full RTT</td></tr>
<tr><td>Round trip EU ↔ Southeast Asia / Australia</td><td>~150-250 ms</td><td>Serve users from a nearby region or edge</td></tr>
<tr><td>New TLS 1.3 connection on top of TCP</td><td>+1 RTT (TCP) +1 RTT (TLS)</td><td>Connection reuse and edge termination matter</td></tr>
<tr><td>LLM API time to first token</td><td>~0.3-1.5 s</td><td>An AI step dominates any latency budget it's in</td></tr>
</table>`;

window.INFRA.lessons.push({
  id: "sd-interview-deep-dives",
  track: "architecture",
  order: 33,
  icon: "🔍",
  level: 3,
  minutes: 18,
  title: {
    en: "System Design Interviews: Driving the Deep Dives (Bottlenecks, Numbers, Trade-offs)",
    he: "ראיונות System Design: איך מובילים את ה-Deep Dives (צווארי בקבוק, מספרים, trade-offs)"
  },
  tldr: {
    en: "The first half of a design interview proves you can draw a working system; the second half decides the level. Run a bottleneck checklist against your own numbers, propose two deep dives that matter for this problem, and for each one state the problem with numbers, compare 2-3 options, pick one with its cost, and tell the failure story.",
    he: "החצי הראשון של ראיון design מוכיח שאתה יודע לצייר מערכת שעובדת; החצי השני קובע את הרמה. מריצים checklist של צווארי בקבוק מול המספרים שלך, מציעים שני deep dives שחשובים לבעיה הזו, ובכל אחד מציגים את הבעיה עם מספרים, משווים 2-3 אפשרויות, בוחרים אחת עם המחיר שלה, ומספרים את סיפור הכשל."
  },
  intro: {
    en: `<p>Twenty-five minutes into the interview, the board looks good. There's an API, a cache, a database, and a request can travel from one end to the other. The interviewer nods and says nothing. You add one more service, because the silence is uncomfortable, and then another one.</p>
<p>That silence is an invitation. The first half showed that you can draw a system that works. The second half, called the deep dives, decides which level you get, and you are expected to lead it.</p>
<p>In this lesson you'll get a checklist that finds the weak points of your own design, a way to choose two of them, and a fixed structure for discussing each one. You'll also see how to use numbers so that they change a decision, and how to defend a choice when the interviewer pushes back.</p>`,
    he: `<p>עברו עשרים וחמש דקות מהראיון, והלוח נראה טוב. יש API, יש cache, יש DB, ובקשה יכולה לעבור מקצה לקצה. המראיין מהנהן ולא אומר כלום. אתה מוסיף עוד שירות, כי השתיקה לא נעימה, ואז עוד אחד.</p>`
  },
  analogy: {
    en: "A building inspector doesn't re-describe the house you just showed her. She walks straight to the places that fail: the load-bearing beam above the garage, the wiring behind the kitchen, the one staircase that's the only exit. The candidate who does that inspection himself, before being asked, is the one who gets the senior title.",
    he: "מפקחת בנייה לא מתארת מחדש את הבית שהראית לה. היא הולכת ישר למקומות שנשברים: הקורה הנושאת מעל החניה, החשמל מאחורי המטבח, חדר המדרגות שהוא היציאה היחידה. המועמד שעושה את הבדיקה הזו בעצמו, לפני שמבקשים, הוא זה שמקבל את התואר senior."
  },
  sections: [
    {
      h: { en: "The shape of the hour, and who drives", he: "המבנה של השעה, ומי מוביל" },
      body: {
        en: `<p>To leave time for depth, you have to know when the drawing ends. The table divides the interview into phases. Look at which phase is the longest:</p>
<table>
<tr><th>Minutes (of ~45-50)</th><th>Phase</th><th>Done when</th></tr>
<tr><td>0-8</td><td>Requirements and scope</td><td>Functional list, non-functionals with numbers, explicit out-of-scope</td></tr>
<tr><td>8-13</td><td>Estimates</td><td>Peak QPS read/write, storage per year, the one number that will hurt (see <a href="#/lesson/pr-sizing">sizing</a>)</td></tr>
<tr><td>13-25</td><td>API, data model, high-level diagram</td><td>One request path traced end to end; every box justified</td></tr>
<tr><td>25-42</td><td><strong>Deep dives (2, sometimes 3)</strong></td><td>Each: problem with numbers ⇒ options ⇒ choice + cost ⇒ failure mode ⇒ how you'd know (metric)</td></tr>
<tr><td>42-48</td><td>Wrap-up</td><td>What you'd do next, what you'd monitor, what changes at 10x</td></tr>
</table>
<p>The deep dives get 17 minutes, more than any other phase. The common way to lose them is a diagram that keeps growing. So limit the high-level design to ~12 minutes, and then say: <em>"That's the skeleton. Let me check it against the usual bottlenecks and pick where to go deep."</em></p>
<p>That one sentence tells the interviewer that you know the second half exists, and that you are the one driving. But which bottlenecks are "the usual" ones?</p>`,
        he: `<p>כדי שיישאר זמן לעומק, צריך לדעת מתי הציור נגמר. הטבלה מחלקת את הראיון לשלבים. ראה איזה שלב הוא הארוך ביותר:</p>
<table>
<tr><th>דקות (מתוך כ-45-50)</th><th>שלב</th><th>נגמר כש...</th></tr>
<tr><td>0-8</td><td>דרישות והיקף</td><td>רשימה פונקציונלית, דרישות לא-פונקציונליות עם מספרים, מה מחוץ להיקף במפורש</td></tr>
<tr><td>8-13</td><td>הערכות</td><td>QPS בשיא לקריאה ולכתיבה, אחסון לשנה, המספר האחד שיכאב (ראה <a href="#/lesson/pr-sizing">sizing</a>)</td></tr>
<tr><td>13-25</td><td>API, מודל נתונים, דיאגרמה ברמה גבוהה</td><td>מסלול בקשה אחד עבר מקצה לקצה; לכל קופסה יש הצדקה</td></tr>
<tr><td>25-42</td><td><strong>Deep dives (שניים, לפעמים שלושה)</strong></td><td>בכל אחד: בעיה עם מספרים ⇐ אפשרויות ⇐ בחירה ומחיר ⇐ אופן הכשל ⇐ איך תדע (מטריקה)</td></tr>
<tr><td>42-48</td><td>סיכום</td><td>מה היית עושה הלאה, מה היית מנטר, מה משתנה ב-10x</td></tr>
</table>
<p>ה-deep dives מקבלים 17 דקות, יותר מכל שלב אחר. הדרך הנפוצה לאבד אותן היא דיאגרמה שממשיכה לגדול. לכן הגבל את ה-high-level design לכ-12 דקות, ואז אמור: <em>"זה השלד. אני רוצה לבדוק אותו מול צווארי הבקבוק הרגילים ולבחור איפה לצלול"</em>.</p>
<p>המשפט הזה לבד אומר למראיין שאתה יודע שיש חצי שני, ושאתה זה שמוביל. אבל מהם צווארי הבקבוק "הרגילים"?</p>`
      }
    },
    {
      h: { en: "The bottleneck checklist", he: "ה-checklist של צווארי בקבוק" },
      body: {
        en: `<p>There are seven, plus a bonus. This sentence helps to remember them: <strong>HOT FANS HERD SPOFs, CONSISTENTLY GROWING GLOBALLY</strong>. Go over the list silently, against your own diagram and your own numbers. The middle column is the question to ask yourself:</p>
<table>
<tr><th>Check</th><th>Question to ask yourself</th><th>Typical fix</th></tr>
<tr><td><strong>Hot keys / partitions</strong></td><td>What happens when one key gets 100x the average (a celebrity, a flash sale SKU, a viral post)?</td><td>Key splitting, sharded counters, local cache, request coalescing (<a href="#/lesson/sd-counters-and-hot-keys">hot keys</a>)</td></tr>
<tr><td><strong>Fan-out</strong></td><td>Does one write turn into N writes (feed), or one read into N reads (scatter-gather)?</td><td>Hybrid push/pull, cap N, precompute, async workers</td></tr>
<tr><td><strong>Thundering herd</strong></td><td>What happens when a cache key expires, a node restarts, or 1M clients reconnect at once?</td><td>Jittered TTLs, singleflight, backoff with jitter, admission control, warm-up</td></tr>
<tr><td><strong>Single points of failure</strong></td><td>Which box, if it dies, stops everything? (primary DB, a coordinator, one region, the config service, DNS)</td><td>Replicas + automated failover, static stability, cells</td></tr>
<tr><td><strong>Consistency per feature</strong></td><td>Which features need strong consistency (money, inventory, uniqueness) and which tolerate seconds of staleness (counts, feeds)?</td><td>Strong path for the few, eventual + idempotency for the many (<a href="#/lesson/pr-cap-pacelc">CAP and PACELC</a>)</td></tr>
<tr><td><strong>Data growth</strong></td><td>Size after 3-5 years? Biggest table? Index fits in RAM?</td><td>Partitioning, TTL/retention, tiering to object storage, archival</td></tr>
<tr><td><strong>Multi-region</strong></td><td>Region down: what's the RPO/RTO? Where do users far away get latency?</td><td>Active-passive with known RPO, home region per entity, edge caching</td></tr>
<tr><td><em>Bonus: write path and abuse</em></td><td>Did I design the writes as carefully as the reads? What does a bot do to this?</td><td>Queue + backpressure, rate limits, idempotency keys</td></tr>
</table>
<p>Don't read the whole list aloud. Say only the 3-4 items that apply to this system, each with its number or its box: "one viral post is a hot key, and this primary is a single point of failure". When you need options for a fix, the <a href="#/lesson/sd-patterns-catalog">patterns catalog</a> is the menu.</p>
<p>You now have three or four candidates and time for two. Which ones?</p>`,
        he: `<p>יש שבעה, ועוד אחד בונוס. המשפט הזה באנגלית עוזר לזכור אותם: <strong>HOT FANS HERD SPOFs, CONSISTENTLY GROWING GLOBALLY</strong>. עבור על הרשימה בשקט, מול הדיאגרמה והמספרים שלך. בעמודה האמצעית נמצאת השאלה שאתה שואל את עצמך:</p>
<table>
<tr><th>בדיקה</th><th>השאלה שאתה שואל את עצמך</th><th>תיקון טיפוסי</th></tr>
<tr><td><strong>Hot keys / partitions</strong></td><td>מה קורה כש-key אחד מקבל פי 100 מהממוצע (סלב, SKU במבצע בזק, פוסט ויראלי)?</td><td>פיצול keys, sharded counters, cache מקומי, request coalescing (<a href="#/lesson/sd-counters-and-hot-keys">hot keys</a>)</td></tr>
<tr><td><strong>Fan-out</strong></td><td>האם write אחד הופך ל-N writes (feed), או read אחד ל-N reads (scatter-gather)?</td><td>Push/pull היברידי, תקרה על N, חישוב מראש, workers אסינכרוניים</td></tr>
<tr><td><strong>Thundering herd</strong></td><td>מה קורה כש-key ב-cache פג, node עולה מחדש, או מיליון לקוחות מתחברים מחדש באותו רגע?</td><td>TTL עם jitter, singleflight, backoff עם jitter, admission control, חימום</td></tr>
<tr><td><strong>Single points of failure</strong></td><td>איזו קופסה, אם היא נופלת, עוצרת הכול? (DB ראשי, coordinator, region אחד, שירות הקונפיגורציה, DNS)</td><td>Replicas עם failover אוטומטי, static stability, cells</td></tr>
<tr><td><strong>עקביות לפי פיצ'ר</strong></td><td>אילו פיצ'רים צריכים עקביות חזקה (כסף, מלאי, ייחודיות), ואילו סובלים כמה שניות של נתונים ישנים (ספירות, feeds)?</td><td>מסלול עקבי למעטים, ו-eventual עם idempotency לרבים (<a href="#/lesson/pr-cap-pacelc">CAP ו-PACELC</a>)</td></tr>
<tr><td><strong>גדילת דאטה</strong></td><td>מה הגודל אחרי 3-5 שנים? מה הטבלה הכי גדולה? האינדקס נכנס ל-RAM?</td><td>Partitioning, TTL ו-retention, tiering ל-object storage, ארכוב</td></tr>
<tr><td><strong>Multi-region</strong></td><td>Region נופל: מה ה-RPO וה-RTO? איפה משתמשים רחוקים סובלים מ-latency?</td><td>Active-passive עם RPO ידוע, home region לכל entity, caching ב-edge</td></tr>
<tr><td><em>בונוס: מסלול הכתיבה וניצול לרעה</em></td><td>האם תכננתי את ה-writes באותה הקפדה כמו את ה-reads? מה bot יעשה לזה?</td><td>תור ו-backpressure, rate limits, idempotency keys</td></tr>
</table>
<p>אל תקריא את כל הרשימה. אמור רק את 3 או 4 הסעיפים שמתאימים למערכת הזאת, וכל אחד עם המספר שלו או עם הקופסה שלו: "פוסט ויראלי אחד הוא hot key, וה-primary הזה הוא single point of failure". כשאתה צריך אפשרויות לתיקון, <a href="#/lesson/sd-patterns-catalog">קטלוג ה-patterns</a> הוא התפריט.</p>
<p>יש לך עכשיו שלושה או ארבעה מועמדים, וזמן לשניים. אילו מהם?</p>`
      }
    },
    {
      h: { en: "Picking two deep dives and running one", he: "לבחור שני deep dives ולהריץ אחד" },
      body: {
        en: `<p>Use three filters. The first is the component that is <em>unique to this problem</em>. In a feed that's the fan-out. In chat it's delivery, ordering and presence, and in payments it's idempotency and consistency. Maps and ride-hailing have the geo index and the location updates, and a URL shortener has the id generation and the read cache.</p>
<p>The second filter is what <em>breaks first in your own numbers</em>: 250k writes/s, a 40 TB table, a key that is 100x hotter than the rest. The third is whatever the interviewer <em>hinted at</em>. "And what if a celebrity posts?" is not small talk.</p>
<p>Then <strong>say it as a proposal</strong>: <em>"I see three candidates: fan-out for celebrities, the unread-count hot key, and multi-region. I'd go deep on fan-out first, because it's the core of a feed and at 500M users it decides the storage design. Then the counters. Do you want me to start elsewhere?"</em> You stay in control, and the interviewer has an easy way to redirect you.</p>
<p>Each deep dive takes 5-8 minutes and has the same five parts. Here is the fan-out one, told in full:</p>
<ol>
<li><strong>The problem, with a number.</strong> "A user with 50M followers posts. That's 50M timeline inserts, and at 1 ms each on 100 workers it's ~8 minutes of lag."</li>
<li><strong>2-3 options.</strong> Push for everyone, pull for everyone, or a hybrid: push for normal users, and pull with a merge at read time for accounts above ~100k followers.</li>
<li><strong>A choice and its cost.</strong> "Hybrid. The read path now merges two sources, and celebrity posts aren't in the stored timelines, so the merge must be fast. I'd cache the recent posts of celebrities in Redis."</li>
<li><strong>How it fails.</strong> "If the fan-out queue backs up, timelines are stale, not broken. To shed load we skip followers who haven't logged in for 30 days."</li>
<li><strong>How you'd know.</strong> "An alert when the p99 age of the fan-out queue is above 60 s, and one on the p99 of timeline reads."</li>
</ol>
<p>Notice how much weight the first line carries. Without the 8 minutes, there is no reason to discuss anything else. So where do such numbers come from?</p>`,
        he: `<p>השתמש בשלושה מסננים. הראשון הוא הרכיב <em>שמיוחד לבעיה הזאת</em>. ב-feed זה ה-fan-out. בצ'אט אלה מסירה, סדר ונוכחות, ובתשלומים idempotency ועקביות. במפות ובהסעות יש אינדקס גיאוגרפי ועדכוני מיקום, ובמקצר URL-ים יש יצירת מזהים ו-cache לקריאה.</p>
<p>המסנן השני הוא מה ש<em>נשבר ראשון לפי המספרים שלך</em>: 250k writes בשנייה, טבלה של 40 TB, key שחם פי 100 מהשאר. השלישי הוא כל מה שהמראיין <em>רמז עליו</em>. "ומה אם סלב מפרסם?" זו לא שיחת חולין.</p>
<p>אחר כך <strong>אמור את זה כהצעה</strong>: <em>"אני רואה שלושה מועמדים: fan-out לסלבים, ה-hot key של מונה ההודעות שלא נקראו, ו-multi-region. הייתי צולל קודם ל-fan-out, כי זה הלב של feed, וב-500 מיליון משתמשים הוא קובע את עיצוב האחסון. אחר כך למונים. אתה רוצה שאתחיל ממקום אחר?"</em>. אתה נשאר בשליטה, ולמראיין יש דרך קלה לכוון אותך.</p>
<p>כל deep dive לוקח בין 5 ל-8 דקות ובנוי מאותם חמישה חלקים. הנה זה של ה-fan-out, מההתחלה ועד הסוף:</p>
<ol>
<li><strong>הבעיה, עם מספר.</strong> "משתמש עם 50 מיליון עוקבים מפרסם. אלה 50 מיליון הכנסות ל-timelines, וב-1 ms לכל אחת על 100 workers זה בערך 8 דקות של פיגור".</li>
<li><strong>2 או 3 אפשרויות.</strong> push לכולם, pull לכולם, או היברידי: push למשתמשים רגילים, ו-pull עם מיזוג בזמן הקריאה לחשבונות מעל כ-100 אלף עוקבים.</li>
<li><strong>בחירה והמחיר שלה.</strong> "היברידי. מסלול הקריאה ממזג עכשיו שני מקורות, והפוסטים של סלבים לא נמצאים ב-timelines השמורים, אז המיזוג חייב להיות מהיר. הייתי שומר את הפוסטים האחרונים של סלבים ב-cache של Redis".</li>
<li><strong>איך זה נכשל.</strong> "אם תור ה-fan-out מצטבר, ה-timelines ישנים, לא שבורים. כדי להוריד עומס מדלגים על עוקבים שלא התחברו 30 יום".</li>
<li><strong>איך תדע.</strong> "התראה כשהגיל של תור ה-fan-out ב-p99 עובר 60 שניות, ועוד אחת על ה-p99 של קריאת timeline".</li>
</ol>
<p>שים לב כמה משקל יש לשורה הראשונה. בלי 8 הדקות, אין סיבה לדון בכל השאר. אז מאיפה מגיעים מספרים כאלה?</p>`
      }
    },
    {
      h: { en: "Talking numbers: the latency table and how to use it", he: "לדבר במספרים: טבלת ה-latency ואיך משתמשים בה" },
      body: {
        en: `<p>From a small set that you know by heart. You don't need them exact, only the order of magnitude. The right column matters most, because it says what each number means for a design:</p>
${DD_LATENCY}
<p>You may know the classic list, "latency numbers every programmer should know". It is based on hardware from ~2010. Two things changed since: storage (for random reads at depth, NVMe is ~100x faster than the old SSD numbers), and the cloud rows, such as cross-AZ traffic, network block storage, object storage and LLM calls. Those cloud rows are the ones that show up in real designs. For throughput, such as QPS per core, per Postgres machine or per Kafka partition, see <a href="#/lesson/pr-sizing">sizing</a>.</p>
<p>A number earns points only when it leads somewhere. State the assumption, round it hard, and turn it into a decision at once:</p>
<blockquote>"100k writes/s × 1 KB = 100 MB/s, about 8.6 TB/day. A single Postgres primary is comfortable at a few thousand writes/s, so this is either a sharded relational store with ~30-50 shards or an LSM-based store like Cassandra. The access pattern is by user_id, with no cross-user transactions, so I'd take Cassandra with user_id as the partition key."</blockquote>
<p>Latency works the same way when you treat it as a <strong>budget</strong>: "The p99 target is 200 ms. The client's RTT takes 60-80 ms and TLS is reused, so the backend has ~100 ms. That's at most ~10 sequential DB calls, so the timeline must be precomputed, not assembled from 50 queries."</p>
<p>In both examples the number removed an option. The interviewer may now question the option that's left.</p>`,
        he: `<p>מקבוצה קטנה שאתה יודע בעל פה. לא צריך אותם מדויקים, רק את סדר הגודל. העמודה האחרונה היא החשובה ביותר, כי היא אומרת מה המשמעות של כל מספר בעיצוב:</p>
${DD_LATENCY}
<p>אולי אתה מכיר את הרשימה הקלאסית, "latency numbers every programmer should know". היא מבוססת על חומרה מבערך 2010. שני דברים השתנו מאז: האחסון (בקריאות אקראיות בעומק תור, NVMe מהיר בערך פי 100 מהמספרים הישנים של SSD), והשורות של הענן, כמו תעבורה בין AZs, אחסון בלוקים ברשת, object storage וקריאות ל-LLM. שורות הענן האלה הן אלה שמופיעות בעיצובים אמיתיים. על throughput, כמו QPS לכל core, לכל מכונת Postgres או לכל partition של Kafka, קרא בשיעור על <a href="#/lesson/pr-sizing">sizing</a>.</p>
<p>מספר מקבל ניקוד רק כשהוא מוביל לאנשהו. הצג את ההנחה, עגל חזק, ומיד הפוך אותו להחלטה:</p>
<blockquote>"100k writes בשנייה כפול 1 KB זה 100 MB/s, בערך 8.6 TB ביום. Primary יחיד של Postgres מרגיש בנוח בכמה אלפי writes בשנייה, אז זה או store רלציוני עם sharding של בערך 30 עד 50 shards, או store מבוסס LSM כמו Cassandra. הגישה היא לפי user_id, בלי טרנזקציות בין משתמשים, אז הייתי לוקח Cassandra עם user_id בתור partition key."</blockquote>
<p>עם latency זה עובד באותה דרך, כשמתייחסים אליו כאל <strong>תקציב</strong>: "יעד ה-p99 הוא 200 ms. ה-RTT של הלקוח לוקח 60 עד 80 ms וה-TLS ממוחזר, אז ל-backend נשארות בערך 100 ms. אלה לכל היותר כ-10 קריאות DB רצופות, אז ה-timeline חייב להיות מחושב מראש, לא מורכב מ-50 queries".</p>
<p>בשתי הדוגמאות המספר פסל אפשרות. עכשיו המראיין יכול לשאול על האפשרות שנשארה.</p>`
      }
    },
    {
      h: { en: "Defending trade-offs, and the patterns that fail", he: "להגן על trade-offs, והתבניות שנכשלות" },
      body: {
        en: `<p>For that, prepare one sentence and fill it in every time: <em>"I chose X over Y because of requirement R. The cost is C. I'd revisit if metric M crosses T."</em></p>
<p>Here it is with real content: "I chose async replication over sync, because the write p99 target is 50 ms and the replica is in another AZ. The cost is up to ~1 s of acknowledged writes lost if the primary fails. That's acceptable for likes, but not for payments, which go through a separate synchronous path. I'd revisit if the business sets an RPO of 0 for this data."</p>
<p>When the interviewer pushes back, don't change your mind immediately. Repeat the requirement. Then either defend the choice, or say "that changes R, so I'd switch to Y because...". Changing your mind for a <em>reason</em> is a good sign; changing it because of a raised eyebrow is not.</p>
<p>These are the patterns that interviewers write down as failures. Check your last practice design against them:</p>
<ul>
<li><strong>Premature microservices</strong>: 12 services on the board before a single number. Start with a few components, and split where scale, ownership or failure isolation demands it.</li>
<li><strong>Ignoring writes</strong>: a beautiful read path with caches and CDNs, and then "it writes to the DB" for 50k writes/s.</li>
<li><strong>"Add Kafka" as magic</strong>: a queue with no partition key, no ordering requirement, no idempotency, and no answer to "what happens when consumers fall 2 hours behind?".</li>
<li><strong>No failure story</strong>: nothing about what happens when the cache, the primary, a region or a downstream dependency dies.</li>
<li><strong>A database by brand</strong>: "MongoDB because it scales", with no access patterns, or Cassandra with queries that need joins.</li>
<li><strong>One consistency level for everything</strong>: strong everywhere is slow and expensive, and eventual everywhere sells the same item twice.</li>
<li><strong>Numbers that never change the design</strong>: computing 8 TB/day and then drawing one Postgres box.</li>
</ul>
<p>Avoiding these gets you a solid interview. What separates a solid one from a senior or a staff one?</p>`,
        he: `<p>בשביל זה הכן משפט אחד, ומלא אותו בכל פעם: <em>"בחרתי ב-X ולא ב-Y בגלל הדרישה R. המחיר הוא C. הייתי חוזר לזה אם המטריקה M עוברת את T"</em>.</p>
<p>הנה הוא עם תוכן אמיתי: "בחרתי ב-replication אסינכרוני ולא סינכרוני, כי יעד ה-p99 לכתיבה הוא 50 ms וה-replica ב-AZ אחר. המחיר הוא עד בערך שנייה של writes שקיבלו ack ויאבדו אם ה-primary ייפול. זה מקובל ללייקים, אבל לא לתשלומים, שעוברים במסלול סינכרוני נפרד. הייתי חוזר לזה אם העסק יקבע RPO אפס לנתונים האלה".</p>
<p>כשהמראיין דוחף נגד, אל תשנה דעה מיד. חזור על הדרישה. אחר כך או שתגן על הבחירה, או שתגיד "זה משנה את R, אז הייתי עובר ל-Y כי...". לשנות דעה <em>מסיבה</em> זה סימן טוב; לשנות אותה בגלל גבה מורמת זה לא.</p>
<p>אלה התבניות שמראיינים רושמים ככישלון. בדוק מולן את העיצוב האחרון שתרגלת:</p>
<ul>
<li><strong>Microservices מוקדמים מדי</strong>: 12 שירותים על הלוח לפני מספר אחד. מתחילים בכמה רכיבים, ומפצלים איפה שסקייל, בעלות או בידוד כשלים דורשים.</li>
<li><strong>להתעלם מה-writes</strong>: מסלול קריאה יפה עם caches ו-CDN, ואז "זה כותב ל-DB" בשביל 50k writes בשנייה.</li>
<li><strong>"נוסיף Kafka" כקסם</strong>: תור בלי partition key, בלי דרישת סדר, בלי idempotency, ובלי תשובה ל"מה קורה כשה-consumers מפגרים שעתיים?".</li>
<li><strong>אין סיפור כשל</strong>: אף מילה על מה שקורה כשה-cache, ה-primary, region שלם או תלות downstream נופלים.</li>
<li><strong>DB לפי מותג</strong>: "MongoDB כי הוא עושה סקייל", בלי תבניות גישה, או Cassandra עם queries שצריכות joins.</li>
<li><strong>רמת עקביות אחת לכול</strong>: חזקה בכל מקום היא איטית ויקרה, ו-eventual בכל מקום מוכרת את אותו פריט פעמיים.</li>
<li><strong>מספרים שלא משנים את העיצוב</strong>: לחשב 8 TB ביום, ואז לצייר קופסת Postgres אחת.</li>
</ul>
<p>אם נמנעת מכל אלה, יש לך ראיון טוב. מה מבדיל בין ראיון טוב לראיון של senior או של staff?</p>`
      }
    },
    {
      h: { en: "What each level sounds like", he: "איך נשמעת כל רמה" },
      body: {
        en: `<p>The same topics come up at every level, but the answers sound different. Read each row from left to right, and find the column that sounds like you today:</p>
<table>
<tr><th>Signal</th><th>Mid-level</th><th>Senior</th><th>Staff+</th></tr>
<tr><td>Finding bottlenecks</td><td>Fixes them when the interviewer points</td><td>Finds them from the numbers before being asked</td><td>Ranks them by business impact and says which to ignore for now</td></tr>
<tr><td>Options</td><td>One solution</td><td>2-3 options with trade-offs</td><td>Options plus the cost of being wrong and how to keep the choice reversible</td></tr>
<tr><td>Failure</td><td>Happy path</td><td>Failure modes and mitigations per component</td><td>Blast radius, degradation modes, what pages whom, and how you'd test it (game days)</td></tr>
<tr><td>Numbers</td><td>Some estimates</td><td>Numbers drive choices</td><td>Numbers include cost ($/month) and operational load (team size, on-call)</td></tr>
<tr><td>Scope</td><td>The system asked</td><td>The system + its operations</td><td>The system + migration path from today, org boundaries, what to build vs buy</td></tr>
</table>
<p>The step to senior is about initiative: you find the problem and bring the options before anyone asks. The step to staff is about judgment: you rank the problems, count the money and the people, and keep decisions reversible. Staff candidates also <strong>simplify</strong>. "We don't need the cache if we precompute this at write time" is a stronger signal than one more component. How these signals combine across all the interviews is covered in <a href="#/lesson/staff-interview-loop">the staff interview loop</a>.</p>
<p>So the next time the board looks good and the room is quiet at minute 25, don't add a service. Say that this is the skeleton, go over the checklist, and propose two deep dives. What to remember, for each one: a problem with a number, options, a choice with its cost, a failure, and a metric. For material to practice on, continue with <a href="#/lesson/sd-counters-and-hot-keys">counters and hot keys</a>, a deep dive that fits many systems.</p>`,
        he: `<p>אותם נושאים עולים בכל רמה, אבל התשובות נשמעות אחרת. קרא כל שורה מהעמודה הראשונה לאחרונה, ומצא את הרמה שנשמעת כמוך היום:</p>
<table>
<tr><th>סימן</th><th>Mid-level</th><th>Senior</th><th>Staff+</th></tr>
<tr><td>מציאת צווארי בקבוק</td><td>מתקן כשהמראיין מצביע</td><td>מוצא אותם מהמספרים לפני שמבקשים</td><td>מדרג אותם לפי השפעה עסקית ואומר מה להזניח בינתיים</td></tr>
<tr><td>אפשרויות</td><td>פתרון אחד</td><td>2-3 אפשרויות עם trade-offs</td><td>אפשרויות, ועוד המחיר של טעות ואיך לשמור על הבחירה הפיכה</td></tr>
<tr><td>כשל</td><td>Happy path</td><td>אופני כשל ופתרונות לכל רכיב</td><td>Blast radius, מצבי degradation, מי מקבל page על מה, ואיך היית בודק (game days)</td></tr>
<tr><td>מספרים</td><td>כמה הערכות</td><td>המספרים מניעים את הבחירות</td><td>המספרים כוללים עלות (דולר לחודש) ועומס תפעולי (גודל צוות, on-call)</td></tr>
<tr><td>היקף</td><td>המערכת שביקשו</td><td>המערכת והתפעול שלה</td><td>המערכת, מסלול ההגירה מהיום, גבולות ארגוניים, מה לבנות ומה לקנות</td></tr>
</table>
<p>המעבר ל-senior הוא עניין של יוזמה: אתה מוצא את הבעיה ומביא אפשרויות לפני שמישהו שואל. המעבר ל-staff הוא עניין של שיקול דעת: אתה מדרג את הבעיות, סופר את הכסף ואת האנשים, ושומר על החלטות הפיכות. מועמדי staff גם <strong>מפשטים</strong>. "לא צריך את ה-cache אם מחשבים את זה מראש בזמן הכתיבה" הוא סימן חזק יותר מעוד רכיב. איך הסימנים האלה מצטרפים לאורך כל הראיונות? על זה השיעור על <a href="#/lesson/staff-interview-loop">תהליך הראיונות ל-staff</a>.</p>
<p>אז בפעם הבאה שהלוח נראה טוב והחדר שקט בדקה 25, אל תוסיף שירות. אמור שזה השלד, עבור על ה-checklist, והצע שני deep dives. מה לזכור בכל אחד: בעיה עם מספר, אפשרויות, בחירה עם המחיר שלה, כשל ומטריקה. לחומר לתרגול המשך אל <a href="#/lesson/sd-counters-and-hot-keys">מונים ו-hot keys</a>, deep dive שמתאים להרבה מערכות.</p>`
      }
    }
  ],
  diagram: `0-8 min       8-13        13-25                  25-42                         42-48
[requirements]->[numbers]->[API + data + HLD] -> "Let me check the bottlenecks" -> [wrap-up: next, monitor, 10x]
                                                     |
             checklist: Hot keys | Fan-out | Herd | SPOF | Consistency | Growth | Global | (writes, abuse)
                                                     |
                   pick 2: unique to problem + breaks first in numbers + interviewer hint
                                                     |
            each: problem(#) -> 2-3 options -> choice + cost -> failure mode -> metric/alert`,
  handsOn: [
    { cmd: "ping -c 5 <host in same region>; ping -c 5 <host in another continent>", what: { en: "Measure your own same-region vs cross-continent RTT once; real numbers you've seen stick better than a table.", he: "תמדוד פעם אחת בעצמך RTT באותו region מול RTT בין יבשות; מספרים שראית בעיניים נשארים בראש יותר מטבלה." } },
    { cmd: "redis-benchmark -h <redis-host> -t get -n 100000 -q; redis-cli -h <redis-host> --latency", what: { en: "See the network GET latency (~0.2-0.5 ms in the same AZ) and the ops/s of one Redis shard.", he: "לראות את ה-latency של GET ברשת (בערך 0.2-0.5 ms באותו AZ) ואת ה-ops/s של shard אחד של Redis." } },
    { cmd: "fio --name=rand --rw=randread --bs=4k --iodepth=1 --runtime=20 --time_based --filename=/tmp/fio.dat --size=1G", what: { en: "Measure 4 KB random-read latency on your disk at queue depth 1: local NVMe vs cloud block storage is a 5-10x difference.", he: "למדוד latency של קריאה אקראית של 4 KB בדיסק שלך בעומק תור 1: NVMe מקומי מול אחסון בלוקים בענן זה הבדל של פי 5-10." } },
    { cmd: "python3 -c \"print(100_000*1_000*86_400/1e12, 'TB/day')\"", what: { en: "Practice the conversion out loud: 100k writes/s of 1 KB is 8.64 TB/day, then say what that does to the design.", he: "לתרגל את ההמרה בקול: 100k writes בשנייה של 1 KB זה 8.64 TB ביום, ואז להגיד מה זה עושה לעיצוב." } }
  ],
  mnemonic: {
    en: "\"Hot Fans Herd SPOFs, Consistently Growing Globally\" for the checklist; \"Problem-number, Options, Choice-cost, Failure, Metric\" for each deep dive.",
    he: "ל-checklist: \"Hot Fans Herd SPOFs, Consistently Growing Globally\"; לכל deep dive: בעיה עם מספר, אפשרויות, בחירה ומחיר, כשל, מטריקה."
  },
  pitfalls: [
    { en: "Spending 30 minutes on the diagram, leaving 5 for depth. The level is decided in the deep dives; cap the high-level design at ~12 minutes.", he: "להשקיע 30 דקות בדיאגרמה ולהשאיר 5 לעומק. הרמה נקבעת ב-deep dives; תגביל את ה-HLD לכ-12 דקות." },
    { en: "Choosing deep dives that are generic (\"let's talk about the load balancer\") instead of the component unique to the problem or the one your numbers say will break.", he: "לבחור deep dives גנריים (\"בוא נדבר על ה-load balancer\") במקום הרכיב הייחודי לבעיה או זה שהמספרים שלך אומרים שיישבר." },
    { en: "Adding a component as the answer to every concern (Kafka, a cache, a service) without saying what it costs, how it fails and why it fixes this specific bottleneck.", he: "להוסיף רכיב כתשובה לכל חשש (Kafka, cache, שירות) בלי להגיד כמה הוא עולה, איך הוא נכשל ולמה הוא פותר את צוואר הבקבוק הספציפי הזה." },
    { en: "Flipping your design the moment the interviewer questions it. Restate the requirement, then defend or change for a stated reason; questions are often probes, not corrections.", he: "להפוך את העיצוב ברגע שהמראיין שואל עליו. תחזור על הדרישה, ואז תגן או תשנה מסיבה מוצהרת; שאלות הן הרבה פעמים בדיקה, לא תיקון." }
  ],
  interview: [
    {
      q: { en: "You've drawn a chat system's high-level design. Which two deep dives would you propose and why?", he: "ציירת HLD למערכת צ'אט. אילו שני deep dives היית מציע ולמה?" },
      a: { en: "First, message delivery and ordering: per-conversation ordering with a sequence number assigned by the conversation's owner shard, at-least-once delivery with client-side dedup by message id, and offline delivery via a per-user inbox; that's the core correctness of chat. Second, the connection layer: 50M concurrent WebSockets at ~50-100k per gateway host means 500-1,000 hosts, a presence/routing registry (user → gateway), and the thundering herd when a gateway dies and 100k clients reconnect, handled with jittered reconnect and graceful drain on deploys. I'd mention group fan-out for 10k-member groups and multi-region as candidates I'd do next if there's time.", he: "ראשון, מסירת הודעות וסדר: סדר לכל שיחה עם מספר רץ שה-shard שאחראי על השיחה מקצה, מסירה at-least-once עם dedup בצד הלקוח לפי message id, ומסירה למשתמשים לא מחוברים דרך inbox לכל משתמש; זו הנכונות הבסיסית של צ'אט. שני, שכבת החיבורים: 50 מיליון WebSockets במקביל, בערך 50-100 אלף לכל gateway, זה 500-1,000 מכונות, registry של נוכחות וניתוב (משתמש ← gateway), וה-thundering herd כש-gateway נופל ו-100 אלף לקוחות מתחברים מחדש, שמטפלים בו עם reconnect עם jitter ו-drain מסודר ב-deploys. הייתי מזכיר fan-out לקבוצות של 10 אלף חברים ו-multi-region כמועמדים הבאים אם יש זמן." }
    },
    {
      q: { en: "The interviewer says: 'Your design has a single Postgres primary. Isn't that a SPOF?' How do you answer?", he: "המראיין אומר: 'בעיצוב שלך יש primary יחיד של Postgres. זה לא SPOF?' איך אתה עונה?" },
      a: { en: "Yes for writes, and that's a deliberate trade-off: at 3k writes/s one primary fits with headroom, and single-leader keeps transactions simple. I mitigate it with a synchronous standby in another AZ (quorum commit, RPO 0 for a single failure) and automated failover (Patroni or the managed service), with an expected 20-60 s write outage during failover. Reads keep working from replicas, and the write path tolerates the blip with client retries and idempotency keys. I'd revisit with sharding when write load or table size approaches what one primary handles, or with a distributed SQL store if the business needs region-level survival with RPO 0.", he: "כן ל-writes, וזה trade-off מכוון: ב-3k writes בשנייה primary אחד מספיק עם מרווח, ו-single-leader שומר על טרנזקציות פשוטות. אני מקטין את הסיכון עם standby סינכרוני ב-AZ אחר (quorum commit, RPO אפס לכשל בודד) ו-failover אוטומטי (Patroni או השירות המנוהל), עם השבתת writes צפויה של 20-60 שניות בזמן failover. ה-reads ממשיכים לעבוד מה-replicas, ומסלול הכתיבה סופג את הקפיצה עם retries בצד הלקוח ו-idempotency keys. הייתי חוזר לזה עם sharding כשעומס הכתיבה או גודל הטבלה מתקרבים למה ש-primary אחד מחזיק, או עם distributed SQL אם העסק צריך לשרוד נפילת region עם RPO אפס." }
    },
    {
      q: { en: "How do you handle a deep dive on a topic you don't know well?", he: "איך מתמודדים עם deep dive על נושא שאתה לא מכיר טוב?" },
      a: { en: "Say so briefly and reason from first principles instead of bluffing: state what must be true (e.g. 'the counter must not double-count on retries'), derive options from building blocks you do know (idempotency keys, partitioning, a log), name the trade-offs, and say what you'd verify (benchmark, docs, a spike). Interviewers grade reasoning; a confident wrong fact costs more than an honest 'I haven't run X in production, but here is how I'd approach it'.", he: "להגיד את זה בקצרה ולחשוב מעקרונות ראשונים במקום לבלף: להגיד מה חייב להיות נכון (למשל 'המונה לא יספור פעמיים ב-retries'), לגזור אפשרויות מאבני בניין שאתה כן מכיר (idempotency keys, partitioning, לוג), לציין את ה-trade-offs, ולהגיד מה היית מאמת (benchmark, תיעוד, ניסוי קטן). מראיינים מנקדים חשיבה; עובדה שגויה שנאמרת בביטחון עולה יותר מ'לא הרצתי את X בפרודקשן, אבל ככה הייתי ניגש לזה'." }
    }
  ],
  quiz: [
    {
      q: { en: "Which is the best way to choose your deep dives?", he: "מה הדרך הטובה ביותר לבחור את ה-deep dives?" },
      options: [
        { en: "Always the load balancer and the database", he: "תמיד ה-load balancer וה-DB" },
        { en: "The component unique to the problem, the one that breaks first in your numbers, and anything the interviewer hinted at", he: "הרכיב הייחודי לבעיה, זה שנשבר ראשון לפי המספרים שלך, וכל דבר שהמראיין רמז עליו" },
        { en: "Whatever you know best, regardless of the problem", he: "מה שאתה הכי מכיר, בלי קשר לבעיה" },
        { en: "Wait for the interviewer to choose", he: "לחכות שהמראיין יבחר" }
      ],
      answer: 1,
      explain: { en: "Propose based on the problem and your numbers, and offer the interviewer a redirect. Driving is the signal.", he: "מציעים לפי הבעיה והמספרים שלך, ונותנים למראיין אפשרות לכוון. להוביל זה הסימן." }
    },
    {
      q: { en: "Roughly how long is a network round trip between two hosts in the same cloud AZ?", he: "בערך כמה זמן לוקח round trip ברשת בין שתי מכונות באותו AZ בענן?" },
      options: [
        { en: "~1 µs", he: "בערך 1 µs" },
        { en: "~0.1-0.3 ms", he: "בערך 0.1-0.3 ms" },
        { en: "~10 ms", he: "בערך 10 ms" },
        { en: "~70 ms", he: "בערך 70 ms" }
      ],
      answer: 1,
      explain: { en: "Same-AZ RTT is a few hundred microseconds; cross-AZ ~0.5-2 ms; cross-region tens to hundreds of ms.", he: "RTT באותו AZ הוא כמה מאות מיקרו-שניות; בין AZs בערך 0.5-2 ms; בין regions עשרות עד מאות ms." }
    },
    {
      q: { en: "A candidate says 'we'll put Kafka between the API and the DB'. What's missing to make this a strong answer?", he: "מועמד אומר 'נשים Kafka בין ה-API ל-DB'. מה חסר כדי שזו תהיה תשובה חזקה?" },
      options: [
        { en: "Nothing, Kafka solves scale", he: "כלום, Kafka פותר סקייל" },
        { en: "The Kafka version number", he: "מספר הגרסה של Kafka" },
        { en: "Partition key and ordering needs, consumer lag and failure handling, idempotent consumers, and why async is acceptable for this write", he: "Partition key ודרישות סדר, טיפול ב-lag וכשל של consumers, consumers שהם idempotent, ולמה async מקובל לכתיבה הזו" },
        { en: "A second Kafka cluster", he: "Cluster שני של Kafka" }
      ],
      answer: 2,
      explain: { en: "A queue moves the problem; the answer must show how ordering, backlog, retries/duplicates and user-visible staleness are handled.", he: "תור מזיז את הבעיה; התשובה צריכה להראות איך מטפלים בסדר, בהצטברות, ב-retries וכפילויות, ובנתונים ישנים שהמשתמש רואה." }
    },
    {
      q: { en: "Which behavior most signals Staff level during deep dives?", he: "איזו התנהגות הכי מסמנת רמת Staff בזמן deep dives?" },
      options: [
        { en: "Adding the most components", he: "להוסיף הכי הרבה רכיבים" },
        { en: "Knowing every database's internals", he: "להכיר את הפנים של כל DB" },
        { en: "Ranking risks by impact, keeping decisions reversible, including cost and operations, and removing unnecessary components", he: "לדרג סיכונים לפי השפעה, לשמור החלטות הפיכות, לכלול עלות ותפעול, ולהוריד רכיבים מיותרים" },
        { en: "Never changing the design after feedback", he: "לא לשנות את העיצוב אף פעם אחרי פידבק" }
      ],
      answer: 2,
      explain: { en: "Staff signal is judgment: prioritization, reversibility, cost/operability, and simplification.", he: "סימן ה-Staff הוא שיקול דעת: תיעדוף, הפיכות, עלות ותפעול, ופישוט." }
    }
  ],
  related: ["pr-sizing", "sd-patterns-catalog", "staff-interview-loop", "pr-cap-pacelc", "sd-counters-and-hot-keys", "sd-low-level-design", "staff-overload-metastable"]
});

window.INFRA.glossary.push(
  { term: "Deep dive (system design)", track: "architecture", aliases: ["deep dives"], def: { en: "The second half of a design interview where you take 2-3 components that matter most for the problem and go into numbers, options, trade-offs and failure modes.", he: "החצי השני של ראיון design, שבו לוקחים 2-3 רכיבים שהכי חשובים לבעיה ונכנסים למספרים, אפשרויות, trade-offs ואופני כשל." }, lesson: "sd-interview-deep-dives" },
  { term: "Latency numbers", track: "architecture", aliases: ["latency numbers every programmer should know"], def: { en: "Order-of-magnitude costs of common operations (RAM ~100 ns, NVMe read ~100 µs, same-AZ RTT ~0.2 ms, cross-region ~70-150 ms) used to budget latency in designs.", he: "סדרי גודל של עלות פעולות נפוצות (RAM בערך 100 ns, קריאת NVMe בערך 100 µs, RTT באותו AZ בערך 0.2 ms, בין regions בערך 70-150 ms), שמשמשים לתקצוב latency בעיצובים." }, lesson: "sd-interview-deep-dives" }
);

// ---------------------------------------------------------------------------
// 5. Counters at scale and hot keys
// (2PC / Saga / outbox are already covered by staff-exactly-once and arch-event-driven)
// ---------------------------------------------------------------------------
const CNT_SHARDED = `<pre>-- Postgres: N sub-rows per counter; writers pick a random shard, readers sum
CREATE TABLE counters (
  counter_id text,
  shard      smallint,
  n          bigint NOT NULL DEFAULT 0,
  PRIMARY KEY (counter_id, shard)
);

-- write: shard = random 0..15  (16 rows share the lock contention)
INSERT INTO counters (counter_id, shard, n) VALUES ('likes:post:42', $1, 1)
ON CONFLICT (counter_id, shard) DO UPDATE SET n = counters.n + EXCLUDED.n;

-- read (cache this result for 1-5 s; reads are far more frequent than exactness matters)
SELECT sum(n) FROM counters WHERE counter_id = 'likes:post:42';

# Redis Cluster: spread shards over NODES -&gt; no hash tag
INCR likes:post:42:7                     # writer: random shard 0..15
MGET likes:post:42:0 ... likes:post:42:15   # reader: client splits by slot, then sums
# 'likes:{post:42}:7' would put all 16 shards in the SAME slot = same node = no gain</pre>`;

const CNT_COALESCE = `<pre>import threading, time
from collections import Counter

class CoalescingCounter:
    """Absorb many increments in memory, flush one UPDATE per key per interval."""
    def __init__(self, flush_fn, interval_s=1.0):
        self._pending, self._lock = Counter(), threading.Lock()
        self._flush_fn, self._interval = flush_fn, interval_s
        threading.Thread(target=self._loop, daemon=True).start()

    def incr(self, key: str, by: int = 1):
        with self._lock:
            self._pending[key] += by            # O(1), no I/O on the request path

    def _loop(self):
        while True:
            time.sleep(self._interval)
            with self._lock:
                batch, self._pending = self._pending, Counter()
            if batch:
                self._flush_fn(batch)           # e.g. UPDATE ... SET n = n + %s, one per key

# 5,000 likes/s on one post across 20 Pods -&gt; 20 UPDATEs/s instead of 5,000.
# Cost: a crash loses up to 1 s of increments (fine for views, not for money).</pre>`;

const CNT_LUA = `<pre>-- Redis: decrement stock only if available, atomically (EVAL / FUNCTION)
-- KEYS[1] = stock:sku:991   ARGV[1] = qty
local left = tonumber(redis.call('GET', KEYS[1]) or '0')
if left &lt; tonumber(ARGV[1]) then return -1 end
return redis.call('DECRBY', KEYS[1], ARGV[1])

-- Then create the order in the DB asynchronously; the DB row is the record of truth,
-- the Redis counter is the gate that keeps 1M buyers off the inventory row.
-- Split very hot SKUs: stock:sku:991:{0..9} each holding stock/10, try a random bucket,
-- fall through to the others when one is empty.</pre>`;

window.INFRA.lessons.push({
  id: "sd-counters-and-hot-keys",
  track: "architecture",
  order: 34,
  icon: "🔢",
  level: 3,
  minutes: 19,
  title: {
    en: "Counting at Scale and Hot Keys: Sharded Counters, Coalescing, HyperLogLog, Count-Min",
    he: "ספירה בסקייל ו-Hot Keys: Sharded Counters, Coalescing, HyperLogLog, Count-Min"
  },
  tldr: {
    en: "A counter is a single hot row, and a single row serializes every writer. Decide per use case whether the number must be exact (inventory, billing) or can be approximate or late (likes, views, uniques). Then spread the writes (sharded counters), batch them (coalescing, stream aggregation), or replace exact state with a sketch (HyperLogLog, Count-Min). Hot keys on the read side need the opposite tools: local caches, key replicas and request coalescing.",
    he: "מונה הוא שורה חמה אחת, ושורה אחת מכריחה את כל הכותבים לעמוד בתור. מחליטים לכל use case אם המספר חייב להיות מדויק (מלאי, חיוב) או יכול להיות מקורב או מאוחר (לייקים, צפיות, משתמשים ייחודיים). ואז מפזרים את ה-writes (sharded counters), מקבצים אותם (coalescing, אגרגציה ב-stream), או מחליפים state מדויק ב-sketch (HyperLogLog, Count-Min). ל-hot keys בצד הקריאה צריך את הכלים ההפוכים: caches מקומיים, העתקים של ה-key ו-request coalescing."
  },
  intro: {
    en: `<p>A post goes viral, and at 5,000 likes per second the whole site becomes slow. The database's CPU is not high, and there is enough memory. But hundreds of connections are waiting, and all of them are waiting for the same row: the one that holds the like count of that post.</p>
<p>Adding one to a number is the simplest write there is, and it's hard precisely because everyone does it to the same number. In this lesson we'll first ask how exact the number has to be, because that decides everything else. Then we'll go through the ways to spread the writes, to batch them, or to estimate instead of counting, and we'll see what to do when a key is hot because of reads. At the end we'll put it together into a like button for 100M daily users.</p>`,
    he: `<p>פוסט הופך לוויראלי, וב-5,000 לייקים בשנייה כל האתר נעשה איטי. ה-CPU של ה-DB לא גבוה, ויש מספיק זיכרון. אבל מאות connections ממתינים, וכולם מחכים לאותה שורה: זו ששומרת את מספר הלייקים של אותו פוסט.</p>`
  },
  analogy: {
    en: "A stadium with one turnstile clicker at one gate: 60,000 fans queue behind it. Put a clicker on 16 gates and add them up at half-time (sharded counter). Or let each usher count on paper and radio in totals every minute (coalescing). For 'how many different people came', you don't keep every face; you estimate from a tiny sample statistic (HyperLogLog). But for 'how many seats are left for sale', you need one exact number, so you hand out numbered tickets from a few booths with a fixed share each.",
    he: "אצטדיון עם מונה כניסה אחד בשער אחד: 60 אלף אוהדים עומדים מאחוריו בתור. שמים מונה ב-16 שערים ומחברים במחצית (sharded counter). או נותנים לכל סדרן לספור על נייר ולדווח סיכום בקשר כל דקה (coalescing). בשביל 'כמה אנשים שונים הגיעו' לא שומרים כל פרצוף; מעריכים מסטטיסטיקה קטנה (HyperLogLog). אבל בשביל 'כמה מקומות נשארו למכירה' צריך מספר אחד מדויק, אז מחלקים כרטיסים ממוספרים מכמה קופות שלכל אחת יש מכסה קבועה."
  },
  sections: [
    {
      h: { en: "Why counting is hard, and how exact it has to be", he: "למה ספירה קשה, וכמה מדויקת היא צריכה להיות" },
      body: {
        en: `<p>Look at what the database does for one like. The statement <code>UPDATE posts SET likes = likes + 1 WHERE id = 42</code> locks the row until commit. Everybody else who likes the post at that moment waits in line, so the speed of the line is the speed of a commit: roughly 1-3k updates/s at best in Postgres, and less when many clients fight for the lock. Each update also leaves a dead tuple for vacuum to clean.</p>
<p>Managed stores write the limit down. <strong>DynamoDB</strong> allows ~1,000 write units/s per partition, and a single <strong>Firestore</strong> document sustains about <strong>1 write per second</strong>. A bigger machine doesn't help much, because the writers wait for each other and not for the CPU.</p>
<p>So the design has to change, and how depends on what the number is for. In the table, look for the rows where "exact" is in bold:</p>
<table>
<tr><th>Use case</th><th>Exact?</th><th>Staleness OK</th><th>Technique</th></tr>
<tr><td>Likes / reactions shown on a post</td><td>Eventually exact</td><td>Seconds</td><td>Per-user like rows for idempotency + sharded or coalesced count</td></tr>
<tr><td>Video / page views</td><td>Approximate is fine</td><td>Minutes</td><td>Stream aggregation (Kafka + Flink), drop bots, batch to store</td></tr>
<tr><td>Unique visitors (DAU, reach)</td><td>Approximate (±1%)</td><td>Minutes</td><td>HyperLogLog per day, merge for week/month</td></tr>
<tr><td>Trending / top-K / heavy hitters</td><td>Approximate</td><td>Seconds-minutes</td><td>Count-Min Sketch + heap, windowed</td></tr>
<tr><td>Rate-limit counters</td><td>Approximate OK</td><td>Window-sized</td><td>Redis INCR + EXPIRE, or local token buckets</td></tr>
<tr><td>Inventory / seats</td><td><strong>Exact, never oversell</strong></td><td>None for the decision</td><td>Conditional decrement, split stock buckets, reservations with expiry</td></tr>
<tr><td>Billing / usage metering</td><td><strong>Exact, durable</strong></td><td>Hours OK</td><td>Append-only events with ids, idempotent aggregation, reconciliation</td></tr>
</table>
<p>Only two rows are strict, the ones about stock and money. Everything else allows a small error or a delay, and that's what lets you scale.</p>
<blockquote>💡 Real world: public counts are usually rounded ("1.2M") and refreshed late. This display rule is a requirement that you should ask about, because it lets you trade exactness for scale.</blockquote>
<p>Let's begin with likes. If one row is the problem, the first idea is to have more rows.</p>`,
        he: `<p>ראה מה ה-DB עושה בשביל לייק אחד. הפקודה <code>UPDATE posts SET likes = likes + 1 WHERE id = 42</code> נועלת את השורה עד ה-commit. כל מי שעושה like לפוסט באותו רגע מחכה בתור, ולכן מהירות התור היא המהירות של commit: בערך 1-3k עדכונים בשנייה במקרה הטוב ב-Postgres, ופחות מזה כשהרבה לקוחות נלחמים על ה-lock. כל עדכון גם משאיר dead tuple שה-vacuum צריך לנקות.</p>
<p>Stores מנוהלים כותבים את הגבול במפורש. <strong>DynamoDB</strong> מאפשר בערך 1,000 יחידות כתיבה בשנייה לכל partition, ומסמך בודד ב-<strong>Firestore</strong> עומד לאורך זמן בערך ב-<strong>write אחד בשנייה</strong>. מכונה גדולה יותר לא עוזרת הרבה, כי הכותבים מחכים זה לזה ולא ל-CPU.</p>
<p>לכן צריך לשנות את העיצוב, והדרך תלויה בשביל מה המספר. חפש בטבלה את השורות שבהן "מדויק" מודגש:</p>
<table>
<tr><th>Use case</th><th>מדויק?</th><th>כמה ישן מותר</th><th>טכניקה</th></tr>
<tr><td>לייקים ותגובות שמוצגים על פוסט</td><td>מדויק בסופו של דבר</td><td>שניות</td><td>שורת like לכל משתמש בשביל idempotency, ועוד ספירה מפוצלת או מקובצת</td></tr>
<tr><td>צפיות בווידאו או בדף</td><td>מקורב זה בסדר</td><td>דקות</td><td>אגרגציה ב-stream (Kafka ו-Flink), סינון bots, כתיבה ב-batch</td></tr>
<tr><td>מבקרים ייחודיים (DAU, חשיפה)</td><td>מקורב (בערך 1%)</td><td>דקות</td><td>HyperLogLog לכל יום, מיזוג לשבוע ולחודש</td></tr>
<tr><td>טרנדים, top-K, heavy hitters</td><td>מקורב</td><td>שניות עד דקות</td><td>Count-Min Sketch ועוד heap, לפי חלון זמן</td></tr>
<tr><td>מונים של rate limit</td><td>מקורב זה בסדר</td><td>בגודל החלון</td><td>INCR ו-EXPIRE ב-Redis, או token buckets מקומיים</td></tr>
<tr><td>מלאי וכיסאות</td><td><strong>מדויק, אף פעם לא למכור פעמיים</strong></td><td>אפס בזמן ההחלטה</td><td>הורדה מותנית, פיצול המלאי לדליים, הזמנות עם תפוגה</td></tr>
<tr><td>חיוב ומדידת שימוש</td><td><strong>מדויק ועמיד</strong></td><td>שעות זה בסדר</td><td>Events שרק מתווספים עם מזהים, אגרגציה idempotent, התאמה (reconciliation)</td></tr>
</table>
<p>רק שתי שורות מחמירות, אלה שעוסקות במלאי ובכסף. כל השאר מרשות טעות קטנה או עיכוב, וזה מה שמאפשר סקייל.</p>
<blockquote>💡 מהשטח: מספרים ציבוריים בדרך כלל מעוגלים ("1.2M") ומתרעננים באיחור. כלל התצוגה הזה הוא דרישה שכדאי לשאול עליה, כי הוא מאפשר להחליף דיוק בסקייל.</blockquote>
<p>נתחיל מהלייקים. אם שורה אחת היא הבעיה, הרעיון הראשון הוא יותר שורות.</p>`
      }
    },
    {
      h: { en: "Sharded counters: one number, many rows", he: "Sharded counters: מספר אחד, הרבה שורות" },
      body: {
        en: `<p>Split the counter into N sub-counters. Each writer adds to a random one, and a reader sums all N and caches the sum. Now up to N writers can work at the same time.</p>
<p>The cost is on the read side, which has N rows to fetch, so don't choose N blindly. Calculate it from the peak: <code>N ≈ peak writes/s ÷ safe writes/s per row</code>. For our post that's 5,000 likes/s ÷ ~500/s per Postgres row, which gives 10-16 shards. Here it is in Postgres and in Redis Cluster. In the Redis part, pay attention to the comment about the hash tag:</p>
${CNT_SHARDED}
<p>In Postgres, 16 rows share the waiting that one row had. In Redis Cluster there is a trap: only the part inside <code>{}</code> is hashed, so a key such as <code>likes:{post:42}:7</code> sends all the shards to one node, and you've gained nothing.</p>
<p>Most counters never get hot, and reading 16 rows for a post with 3 likes is a waste. So make N <strong>adaptive</strong>: start with one shard, and move to 16 when the key shows up in hot-key detection. Readers check a small map of shard counts. In DynamoDB the same idea is called <strong>write sharding</strong>: add a suffix, as in <code>post#42#7</code>, so that the items land in different partitions.</p>
<p>Cassandra has <strong>counter columns</strong> that do distributed increments for you, but an increment there is <strong>not idempotent</strong>. If a write times out, you don't know whether it was applied, and a retry may count twice. That's fine for views and wrong for anything you bill.</p>
<p>Sharding still does one write per like. Do we need all of them?</p>`,
        he: `<p>מפצלים את המונה ל-N תתי-מונים. כל כותב מוסיף לאחד אקראי, והקורא מסכם את כל ה-N ושומר את הסכום ב-cache. עכשיו עד N כותבים יכולים לעבוד בו-זמנית.</p>
<p>המחיר הוא בצד הקריאה, שצריכה להביא N שורות, ולכן אל תבחר את N בעיניים עצומות. חשב אותו מהשיא: <code>N ≈ peak writes/s ÷ safe writes/s per row</code>. בפוסט שלנו אלה 5,000 לייקים בשנייה, חלקי בערך 500 בשנייה לשורה ב-Postgres, כלומר בין 10 ל-16 shards. הנה זה ב-Postgres וב-Redis Cluster. בחלק של Redis, שים לב להערה על ה-hash tag:</p>
${CNT_SHARDED}
<p>ב-Postgres, 16 שורות מתחלקות בהמתנה שהייתה לשורה אחת. ב-Redis Cluster יש מלכודת: רק החלק שבתוך <code>{}</code> עובר hash, ולכן key כמו <code>likes:{post:42}:7</code> שולח את כל ה-shards ל-node אחד, ולא הרווחת כלום.</p>
<p>רוב המונים אף פעם לא מתחממים, ולקרוא 16 שורות בשביל פוסט עם 3 לייקים זה בזבוז. לכן כדאי ש-N יהיה <strong>אדפטיבי</strong>: מתחילים ב-shard אחד, ועוברים ל-16 כשה-key מופיע בזיהוי של hot keys. הקוראים בודקים מפה קטנה של מספר ה-shards. ב-DynamoDB אותו רעיון נקרא <strong>write sharding</strong>: מוסיפים סיומת, כמו ב-<code>post#42#7</code>, כדי שה-items ינחתו ב-partitions שונים.</p>
<p>ב-Cassandra יש <strong>עמודות counter</strong> שעושות בשבילך הוספות מבוזרות, אבל הוספה שם היא <strong>לא idempotent</strong>. אם write קיבל timeout, אתה לא יודע אם הוא הוחל, ו-retry עלול לספור פעמיים. זה בסדר לצפיות, ולא נכון לשום דבר שמחייבים עליו.</p>
<p>פיצול עדיין עושה write אחד לכל לייק. האם צריך את כולם?</p>`
      }
    },
    {
      h: { en: "Batching: write the delta, not every click", he: "קיבוץ: לכתוב את ה-delta, לא כל לחיצה" },
      body: {
        en: `<p>Usually not. Two hundred people who liked in the same second can be one write that says "+200". This is called <strong>write coalescing</strong>. In this class, look at how little happens on the request path, inside <code>incr</code>:</p>
${CNT_COALESCE}
<p>A request only changes a number in memory, and a background thread writes once per second. The comment at the end has both sides of the deal: 20 updates instead of 5,000, and up to one second of likes lost if the process crashes.</p>
<p>If you can't lose even that, use the <strong>durable version</strong>. The API appends an event to Kafka with <code>post_id</code> as the key, so one partition owns all the events of a post. A stream job (Flink, Kafka Streams) sums them per key in windows of 1-5 s and writes <code>n = n + delta</code>. A crash loses nothing, because the events are replayed.</p>
<p>But replay brings <strong>duplicates</strong>. To avoid counting twice, store the last applied offset of each partition in the same transaction as the counter update. The alternative is Kafka transactions, or Flink's two-phase commit sinks; the lesson on <a href="#/lesson/staff-exactly-once">exactly once</a> explains them.</p>
<p>Between these two stands <strong>Redis INCR</strong>. It's atomic, 64-bit, and one shard does ~100k+ simple ops/s, and much more with pipelining. It has two limits. A key lives on one shard, so a single key is capped by one core even in a 30-node cluster (the I/O threads of Valkey 8 help with the network, not with this). And with <code>appendfsync everysec</code>, a crash can lose ~1 s of increments. Many systems count in Redis and save a checkpoint to the database from time to time.</p>
<p>So far we've counted how many times something happened. "How many <em>different</em> people came?" is another kind of question, and a plus one can't answer it.</p>`,
        he: `<p>בדרך כלל לא. מאתיים אנשים שעשו like באותה שנייה יכולים להיות write אחד שאומר "הוסף 200". זה נקרא <strong>write coalescing</strong>. ראה במחלקה הזאת כמה מעט קורה במסלול של הבקשה, בתוך <code>incr</code>:</p>
${CNT_COALESCE}
<p>הבקשה רק משנה מספר בזיכרון, ו-thread ברקע כותב פעם בשנייה. בהערה שבסוף נמצאים שני הצדדים של העסקה: 20 עדכונים במקום 5,000, ועד שנייה של לייקים שאובדים אם התהליך קורס.</p>
<p>אם אסור לאבד גם את זה, משתמשים ב<strong>גרסה העמידה</strong>. ה-API מוסיף event ל-Kafka עם <code>post_id</code> בתור ה-key, ולכן partition אחד אחראי על כל ה-events של פוסט. job של stream (למשל Flink או Kafka Streams) מסכם אותם לכל key בחלונות של 1 עד 5 שניות וכותב <code>n = n + delta</code>. קריסה לא מאבדת כלום, כי ה-events משודרים מחדש.</p>
<p>אבל שידור מחדש מביא <strong>כפילויות</strong>. כדי לא לספור פעמיים, שומרים את ה-offset האחרון שהוחל בכל partition באותה טרנזקציה של עדכון המונה. החלופה היא טרנזקציות של Kafka, או sinks של two-phase commit ב-Flink; השיעור על <a href="#/lesson/staff-exactly-once">exactly once</a> מסביר אותם.</p>
<p>בין שתי האפשרויות נמצא <strong>INCR ב-Redis</strong>. הוא אטומי, עובד על 64 ביט, ו-shard אחד עושה בערך 100k ומעלה פעולות פשוטות בשנייה, והרבה יותר עם pipelining. יש לו שני גבולות. key חי על shard אחד, ולכן key בודד מוגבל ל-core אחד גם ב-cluster של 30 nodes (ה-I/O threads של Valkey 8 עוזרים ברשת, לא בזה). ועם <code>appendfsync everysec</code>, קריסה יכולה לאבד בערך שנייה של הוספות. הרבה מערכות סופרות ב-Redis ושומרות checkpoint ל-DB מדי פעם.</p>
<p>עד עכשיו ספרנו כמה פעמים משהו קרה. "כמה אנשים <em>שונים</em> הגיעו?" היא שאלה מסוג אחר, והוספה של אחד לא יכולה לענות עליה.</p>`
      }
    },
    {
      h: { en: "Estimating instead of counting: HyperLogLog and Count-Min", he: "להעריך במקום לספור: HyperLogLog ו-Count-Min" },
      body: {
        en: `<p>To count different people exactly, you have to remember everyone you've already seen. For 1B user ids at 8 bytes each, that's 8 GB per day. If an error of about one percent is fine, a small structure called a sketch can do it. The lesson on <a href="#/lesson/infra-data-structures">data structures in infrastructure</a> shows how sketches work inside; here we only choose between them.</p>
<p><strong>HyperLogLog</strong> (HLL) answers "how many distinct?" in <strong>12 KB per key</strong>, with a <strong>0.81% standard error</strong>, for 1,000 items or for 1 billion. HLLs also merge without losing anything. Keep one per day, and you can get the unique visitors of any range of days.</p>
<p><strong>Count-Min Sketch</strong> answers "how often did X occur?" in fixed memory. It is a table of d rows × w counters, with <code>w = ⌈e/ε⌉</code> and <code>d = ⌈ln(1/δ)⌉</code>, where ε is the error and δ is the chance of exceeding it. With ε = 0.001 and δ = 0.01 you get 2,719 × 5 counters, about 54 KB, and an error of at most 0.1% of the total count with 99% probability. It can only <strong>overestimate</strong>, because collisions add and never subtract. Together with a min-heap of size K it gives you the trending list.</p>
<p>Redis has both. In the sample, the same user visits twice on one day; check what <code>PFCOUNT</code> says:</p>
<pre># HyperLogLog: daily uniques, then a weekly union
PFADD uv:2026-11-22 user:913 user:77 user:913
PFCOUNT uv:2026-11-22                        # (integer) 2
PFMERGE uv:week47 uv:2026-11-16 uv:2026-11-17 uv:2026-11-18 uv:2026-11-19 uv:2026-11-20 uv:2026-11-21 uv:2026-11-22
PFCOUNT uv:week47

# Count-Min + Top-K (built into Redis 8 Open Source; earlier: Redis Stack / RedisBloom module)
CMS.INITBYPROB hashtags:1h 0.001 0.01
CMS.INCRBY hashtags:1h "#worldcup" 1 "#ai" 1
CMS.QUERY hashtags:1h "#worldcup"
TOPK.RESERVE trending 50
TOPK.ADD trending "#worldcup" "#ai"
TOPK.LIST trending</pre>
<p>Two, not three, because <code>user:913</code> is counted once. The weekly number comes from merging seven days, without going back to the raw events. In the second part, <code>CMS.QUERY</code> returns an estimate for one hashtag, and <code>TOPK.LIST</code> returns the leaders.</p>
<blockquote>⚠️ Production tip: you can't take something out of a sketch. If you must remove bot traffic or honor deletions, filter before you count, or keep the exact events in cheap storage and compute the sketch again.</blockquote>
<p>All of these tools help with writes. A key can also be hot because everyone reads it.</p>`,
        he: `<p>כדי לספור אנשים שונים במדויק, צריך לזכור את כל מי שכבר ראית. למיליארד מזהי משתמשים, 8 בתים כל אחד, אלה 8 GB ביום. אם טעות של בערך אחוז היא בסדר, מבנה קטן שנקרא sketch יכול לעשות את זה. השיעור על <a href="#/lesson/infra-data-structures">מבני נתונים בתשתיות</a> מראה איך sketches עובדים מבפנים; כאן רק נבחר ביניהם.</p>
<p><strong>HyperLogLog</strong> (בקיצור HLL) עונה על "כמה שונים יש?" ב-<strong>12 KB לכל key</strong>, עם <strong>שגיאת תקן של 0.81%</strong>, גם לאלף פריטים וגם למיליארד. אפשר גם למזג HLL-ים בלי לאבד כלום. שמור אחד לכל יום, ותוכל לקבל את המבקרים הייחודיים של כל טווח ימים.</p>
<p><strong>Count-Min Sketch</strong> עונה על "כמה פעמים X הופיע?" בזיכרון קבוע. זו טבלה של d שורות כפול w מונים, עם <code>w = ⌈e/ε⌉</code> ועם <code>d = ⌈ln(1/δ)⌉</code>, כש-ε היא השגיאה ו-δ הוא הסיכוי לחרוג ממנה. עם ε = 0.001 ועם δ = 0.01 מקבלים 2,719 כפול 5 מונים, בערך 54 KB, ושגיאה של לכל היותר 0.1% מהספירה הכוללת בהסתברות של 99%. הוא יכול רק <strong>להעריך יותר מדי</strong>, כי התנגשויות מוסיפות ואף פעם לא מורידות. יחד עם min-heap בגודל K הוא נותן את רשימת הטרנדים.</p>
<p>ב-Redis יש את שניהם. בדוגמה, אותו משתמש מבקר פעמיים ביום אחד; בדוק מה <code>PFCOUNT</code> אומר:</p>
<pre># HyperLogLog: daily uniques, then a weekly union
PFADD uv:2026-11-22 user:913 user:77 user:913
PFCOUNT uv:2026-11-22                        # (integer) 2
PFMERGE uv:week47 uv:2026-11-16 uv:2026-11-17 uv:2026-11-18 uv:2026-11-19 uv:2026-11-20 uv:2026-11-21 uv:2026-11-22
PFCOUNT uv:week47

# Count-Min + Top-K (built into Redis 8 Open Source; earlier: Redis Stack / RedisBloom module)
CMS.INITBYPROB hashtags:1h 0.001 0.01
CMS.INCRBY hashtags:1h "#worldcup" 1 "#ai" 1
CMS.QUERY hashtags:1h "#worldcup"
TOPK.RESERVE trending 50
TOPK.ADD trending "#worldcup" "#ai"
TOPK.LIST trending</pre>
<p>שניים, לא שלושה, כי <code>user:913</code> נספר פעם אחת. המספר השבועי מגיע ממיזוג של שבעה ימים, בלי לחזור ל-events הגולמיים. בחלק השני, <code>CMS.QUERY</code> מחזיר הערכה ל-hashtag אחד, ו-<code>TOPK.LIST</code> מחזיר את המובילים.</p>
<blockquote>⚠️ טיפ לפרודקשן: אי אפשר להוציא משהו מ-sketch. אם צריך להסיר תנועת bots או לכבד מחיקות, מסננים לפני הספירה, או שומרים את ה-events המדויקים באחסון זול ומחשבים את ה-sketch מחדש.</blockquote>
<p>כל הכלים האלה עוזרים ב-writes. key יכול להיות חם גם כי כולם קוראים אותו.</p>`
      }
    },
    {
      h: { en: "Hot keys: find them, then split, cache or coalesce", he: "Hot keys: למצוא, ואז לפצל, לשמור ב-cache או לאחד" },
      body: {
        en: `<p><strong>First find the key.</strong> <code>redis-cli --hotkeys</code> lists the hottest ones, if <code>maxmemory-policy</code> is an LFU policy. You can also sample key metrics in the client, or use CloudWatch Contributor Insights for DynamoDB, which shows the keys that get throttled most. A simple sign is one shard at 100% CPU while the others are idle.</p>
<p>Then check the direction, because reads and writes need opposite tools. In the table, the last column is what you pay:</p>
<table>
<tr><th>Hot on...</th><th>Technique</th><th>How</th><th>Cost</th></tr>
<tr><td>Writes</td><td>Sharded counter / key splitting</td><td>N sub-keys, random writer, summing reader</td><td>Reads fan out to N</td></tr>
<tr><td>Writes</td><td>Coalescing / batching</td><td>Aggregate in memory or a stream, write deltas</td><td>Staleness; loss window unless durable log</td></tr>
<tr><td>Reads</td><td>Local in-process cache</td><td>1-5 s TTL L1 in every app instance (<a href="#/lesson/caching-deep">caching</a>)</td><td>Seconds of staleness, memory per Pod</td></tr>
<tr><td>Reads</td><td>Key replicas</td><td>Write <code>k#0..k#9</code> with the same value, readers pick a random copy</td><td>Writes amplify 10x; copies briefly differ</td></tr>
<tr><td>Reads</td><td>Request coalescing (singleflight)</td><td>One in-flight fetch per key per process; others wait for it</td><td>Waiters share one failure</td></tr>
<tr><td>Both</td><td>Isolation</td><td>Dedicated shard / partition for known whales (a celebrity, a huge tenant)</td><td>Operational special case</td></tr>
</table>
<p>For writes you spread or batch, and for reads you copy the value closer to the readers. None of them is free: you pay with staleness, with extra writes or with memory.</p>
<p>One case is harder than all of these, because no approximation is allowed: <strong>exact inventory in a flash sale</strong>, say 10,000 units and 1M buyers in the first minute. The idea is to keep the buyers away from the inventory row. An atomic gate in Redis decides who gets a unit, and only the winners reach the database, which is the record of truth. The script checks and decrements in one step:</p>
${CNT_LUA}
<p>Redis runs a script without letting any other command in between, so two buyers can't both take the last unit. For the hottest products you split the stock into buckets, as with the sharded counter. The orders are then created asynchronously.</p>
<p>If the traffic is extreme, put a virtual waiting room in front. Afterwards, reconcile Redis against the orders table: a reservation has an expiry, so an abandoned cart returns its stock.</p>
<p>We have all the pieces now, so let's build the like button.</p>`,
        he: `<p><strong>קודם מוצאים את ה-key.</strong> <code>redis-cli --hotkeys</code> מציג את החמים ביותר, אם <code>maxmemory-policy</code> הוא מסוג LFU. אפשר גם לדגום מטריקות של keys בצד הלקוח, או להשתמש ב-Contributor Insights של CloudWatch בשביל DynamoDB, שמראה אילו keys מקבלים הכי הרבה throttling. סימן פשוט הוא shard אחד עם CPU של 100% כשהאחרים בטלים.</p>
<p>אחר כך בודקים את הכיוון, כי reads ו-writes צריכים כלים הפוכים. העמודה האחרונה בטבלה היא מה שמשלמים:</p>
<table>
<tr><th>חם ב...</th><th>טכניקה</th><th>איך</th><th>מחיר</th></tr>
<tr><td>Writes</td><td>Sharded counter / פיצול key</td><td>N תתי-keys, כותב אקראי, קורא שמסכם</td><td>ה-reads מתפצלים ל-N</td></tr>
<tr><td>Writes</td><td>Coalescing / batching</td><td>מאגרגים בזיכרון או ב-stream, כותבים deltas</td><td>נתונים ישנים; חלון אובדן, אלא אם יש לוג עמיד</td></tr>
<tr><td>Reads</td><td>Cache מקומי בתהליך</td><td>L1 עם TTL של 1-5 שניות בכל מופע של האפליקציה (<a href="#/lesson/caching-deep">caching</a>)</td><td>שניות של נתונים ישנים, זיכרון לכל Pod</td></tr>
<tr><td>Reads</td><td>העתקים של ה-key</td><td>כותבים <code>k#0..k#9</code> עם אותו ערך, הקוראים בוחרים עותק אקראי</td><td>ה-writes מוכפלים פי 10; העותקים שונים לרגע</td></tr>
<tr><td>Reads</td><td>Request coalescing (singleflight)</td><td>שליפה אחת בטיסה לכל key בכל תהליך; האחרים מחכים לה</td><td>כל הממתינים חולקים כשל אחד</td></tr>
<tr><td>שניהם</td><td>בידוד</td><td>Shard או partition ייעודי ללווייתנים ידועים (סלב, tenant ענק)</td><td>מקרה מיוחד בתפעול</td></tr>
</table>
<p>ב-writes מפזרים או מקבצים, וב-reads מעתיקים את הערך קרוב יותר לקוראים. שום דבר מזה לא בחינם: משלמים בנתונים ישנים, ב-writes נוספים או בזיכרון.</p>
<p>מקרה אחד קשה מכל אלה, כי אסור לקרב: <strong>מלאי מדויק במבצע בזק</strong>, נניח 10,000 יחידות ומיליון קונים בדקה הראשונה. הרעיון הוא להרחיק את הקונים משורת המלאי. שער אטומי ב-Redis מחליט מי מקבל יחידה, ורק הזוכים מגיעים ל-DB, שהוא מקור האמת. הסקריפט בודק ומוריד בצעד אחד:</p>
${CNT_LUA}
<p>Redis מריץ סקריפט בלי להכניס שום פקודה אחרת באמצע, ולכן שני קונים לא יכולים לקחת שניהם את היחידה האחרונה. במוצרים החמים ביותר מפצלים את המלאי לדליים, כמו במונה המפוצל. את ההזמנות יוצרים אחר כך באופן אסינכרוני.</p>
<p>אם התנועה קיצונית, שמים לפני כן חדר המתנה וירטואלי. בסוף מיישרים את Redis מול טבלת ההזמנות: לשמירת מלאי יש תפוגה, ולכן עגלה נטושה מחזירה את המלאי שלה.</p>
<p>יש לנו עכשיו את כל החלקים, אז בוא נבנה את כפתור ה-like.</p>`
      }
    },
    {
      h: { en: "Putting it together: a like button for 100M daily users", he: "לחבר הכול: כפתור like ל-100 מיליון משתמשים ביום" },
      body: {
        en: `<p><strong>Start with numbers.</strong> ~2B likes a day are ≈ 23k/s on average and ~70k/s at peak. A viral post with 300k likes in 10 minutes gets 500/s on one key, with spikes to 5k/s. So the total needs a partitioned store, and the single post needs something for its hot key.</p>
<p><strong>Then decide what is true.</strong> The truth is not the counter. It's a table, <code>likes(post_id, user_id, created_at)</code>, whose primary key is the post and the user together, in a partitioned store (Cassandra, DynamoDB or sharded Postgres). The key makes a like idempotent, so a double tap is still one row, and it also answers "did I like this?". An unlike is a delete.</p>
<p><strong>Count from events.</strong> The like write sends an event to Kafka, keyed by post_id. A stream job sums the +1 and -1 of each post every 2 s and updates a row in <code>post_counts</code>, with adaptive sharding for viral posts. It stores the applied offset, so a replay doesn't count twice.</p>
<p><strong>Read from a cache.</strong> The count comes from Redis with a TTL of 5 s, filled from <code>post_counts</code>, and the top posts also have an L1 cache inside each application. The client adds the user's own like to the display immediately, so the user never sees the delay.</p>
<p><strong>Correct the drift.</strong> A nightly job counts <code>likes</code> again for the posts that changed that day, and fixes the difference. The number is exact in the end, and it's the rows that guarantee this, not the counter.</p>
<p>Now go back to the post that slowed the site. Nobody waits for its row anymore: the likes are separate rows, and the count gets one write every 2 seconds. What to remember: for hot writes, spread, batch or sketch. For hot reads, cache, copy or coalesce. Be exact only where there is money or stock. To go deeper into the read side, continue with <a href="#/lesson/caching-deep">caching in depth</a>, and for the check-then-act problem behind the flash sale, with <a href="#/lesson/pr-race-deadlock">race conditions and deadlocks</a>.</p>`,
        he: `<p><strong>מתחילים ממספרים.</strong> בערך 2 מיליארד לייקים ביום הם כ-23k בשנייה בממוצע ובערך 70k בשיא. פוסט ויראלי עם 300 אלף לייקים ב-10 דקות מקבל 500 בשנייה על key אחד, עם קפיצות ל-5k בשנייה. לכן הסכום הכולל צריך store מחולק, והפוסט הבודד צריך פתרון ל-hot key שלו.</p>
<p><strong>אחר כך מחליטים מהי האמת.</strong> האמת היא לא המונה. היא טבלה, <code>likes(post_id, user_id, created_at)</code>, שה-primary key שלה הוא הפוסט והמשתמש יחד, ב-store מחולק (Cassandra, DynamoDB או Postgres עם sharding). ה-key הופך את ה-like ל-idempotent, ולכן הקשה כפולה היא עדיין שורה אחת, והוא גם עונה על "האם עשיתי like?". ביטול like הוא מחיקה.</p>
<p><strong>סופרים מתוך events.</strong> כתיבת ה-like שולחת event ל-Kafka, עם post_id בתור ה-key. job של stream מסכם את הלייקים והביטולים של כל פוסט כל 2 שניות ומעדכן שורה ב-<code>post_counts</code>, עם sharding אדפטיבי לפוסטים ויראליים. הוא שומר את ה-offset שהוחל, ולכן שידור מחדש לא נספר פעמיים.</p>
<p><strong>קוראים מ-cache.</strong> הספירה מגיעה מ-Redis עם TTL של 5 שניות, שמתמלא מתוך <code>post_counts</code>, ולפוסטים המובילים יש גם cache מסוג L1 בתוך כל אפליקציה. הלקוח מוסיף מיד לתצוגה את ה-like של המשתמש עצמו, ולכן המשתמש אף פעם לא רואה את העיכוב.</p>
<p><strong>מתקנים סטיות.</strong> job לילי סופר מחדש את <code>likes</code> בפוסטים שהשתנו באותו יום, ומתקן את ההפרש. המספר מדויק בסופו של דבר, ומי שמבטיח את זה הן השורות, לא המונה.</p>
<p>עכשיו חזור לפוסט שהאט את האתר. אף אחד כבר לא מחכה לשורה שלו: הלייקים הם שורות נפרדות, והספירה מקבלת write אחד כל 2 שניות. מה לזכור: ב-writes חמים מפזרים, מקבצים או משתמשים ב-sketch. ב-reads חמים שומרים ב-cache, מעתיקים או מאחדים בקשות. מדויקים רק איפה שיש כסף או מלאי. כדי להעמיק בצד הקריאה, המשך אל <a href="#/lesson/caching-deep">caching לעומק</a>, ועל בעיית ה-check-then-act שמאחורי מבצע הבזק, אל <a href="#/lesson/pr-race-deadlock">race conditions ו-deadlocks</a>.</p>`
      }
    }
  ],
  diagram: `LIKE WRITE                                         READ
client -> API -> likes(post_id,user_id) PK  (idempotent truth)     client -> L1 (1-5 s) -> Redis count (TTL 5 s) -> post_counts
             \\-> Kafka [key=post_id] -> stream job: sum per 2 s -> UPDATE post_counts SET n = n + delta (offset stored)
HOT WRITE KEY:  likes:post:42:{0..15}  random writer, summing reader    HOT READ KEY: L1 cache + singleflight + key replicas k#0..k#9
APPROXIMATE:    uniques -> HyperLogLog 12 KB/key (0.81%)                 trending -> Count-Min + Top-K heap
EXACT STOCK:    Redis Lua gate (bucketed) -> async order -> DB record -> reconcile`,
  handsOn: [
    { cmd: "redis-cli PFADD uv:test a b c a && redis-cli PFCOUNT uv:test && redis-cli MEMORY USAGE uv:test", what: { en: "HyperLogLog counts 3 distinct items; add a million and memory stays capped near 12 KB (sparse encoding is even smaller at first).", he: "HyperLogLog סופר 3 פריטים שונים; תוסיף מיליון והזיכרון יישאר מוגבל לבערך 12 KB (ה-encoding הדליל קטן עוד יותר בהתחלה)." } },
    { cmd: "redis-benchmark -t incr -n 200000 -q && redis-benchmark -t incr -n 200000 -P 32 -q", what: { en: "INCR throughput on one key/shard, without and with pipelining: the single-key ceiling you're designing around.", he: "ה-throughput של INCR על key או shard אחד, בלי pipelining ועם: התקרה של key בודד שסביבה אתה מתכנן." } },
    { cmd: "redis-cli CONFIG SET maxmemory-policy allkeys-lfu && redis-cli --hotkeys", what: { en: "Find hot keys by LFU frequency (the scan reports keys with the highest access counters).", he: "למצוא hot keys לפי תדירות LFU (הסריקה מדווחת על ה-keys עם מוני הגישה הגבוהים ביותר)." } },
    { cmd: "pgbench -n -c 50 -T 30 -f <(echo \"UPDATE counters SET n = n + 1 WHERE counter_id='hot' AND shard=0;\") mydb", what: { en: "Hammer a single hot row with 50 clients and note the TPS; rerun with shard = random() * 16 and compare.", he: "להפציץ שורה חמה אחת עם 50 לקוחות ולרשום את ה-TPS; להריץ שוב עם shard אקראי בין 0 ל-15 ולהשוות." } }
  ],
  mnemonic: {
    en: "\"Spread, Batch, Sketch\" for hot writes; \"Cache, Copy, Coalesce\" for hot reads. Exact only where money or stock is involved.",
    he: "ל-writes חמים: לפזר, לקבץ, להשתמש ב-sketch. ל-reads חמים: cache, העתקים, איחוד בקשות. מדויק רק איפה שיש כסף או מלאי."
  },
  pitfalls: [
    { en: "Using a Redis Cluster hash tag for counter shards (likes:{post:42}:7). Hash tags force all shards into one slot on one node, so you get N keys and zero extra capacity.", he: "להשתמש ב-hash tag של Redis Cluster ל-shards של מונה (likes:{post:42}:7). Hash tags מכריחים את כל ה-shards ל-slot אחד על node אחד, אז מקבלים N keys ואפס קיבולת נוספת." },
    { en: "Retrying non-idempotent increments (Cassandra counters, INCR after a timeout). A timed-out increment may have applied; retries double-count. Keep per-event ids or per-user rows as the truth for anything that matters.", he: "לעשות retry להוספות שהן לא idempotent (counters ב-Cassandra, INCR אחרי timeout). הוספה שקיבלה timeout אולי הוחלה; retries סופרים פעמיים. לכל דבר שחשוב, שומרים מזהה לכל event או שורה לכל משתמש בתור האמת." },
    { en: "Using HyperLogLog or Count-Min where exactness is required (billing, quotas that block customers, inventory). Sketches are for analytics and display.", he: "להשתמש ב-HyperLogLog או ב-Count-Min איפה שנדרש דיוק (חיוב, quotas שחוסמות לקוחות, מלאי). Sketches הם לאנליטיקס ולתצוגה." },
    { en: "Sharding every counter 16 ways up front: every read becomes a 16-key fan-out for counters that get 3 writes a day. Shard adaptively when a key is detected hot.", he: "לפצל כל מונה ל-16 מראש: כל read הופך ל-fan-out של 16 keys בשביל מונים שמקבלים 3 writes ביום. מפצלים באופן אדפטיבי כשמזהים key חם." }
  ],
  interview: [
    {
      q: { en: "Design the view counter for a video platform: 5B views/day, counts shown on every video page.", he: "תתכנן מונה צפיות לפלטפורמת וידאו: 5 מיליארד צפיות ביום, והספירה מוצגת בכל דף וידאו." },
      a: { en: "5B/day ≈ 58k/s average, ~200k/s peak; one viral video can take 50k/s. Views are approximate and minutes-stale by nature, and need bot filtering, so: the player sends a view event (with a session id) to an ingest service ⇒ Kafka keyed by video_id ⇒ a Flink job dedups by (session, video) within a window, filters bots, and sums per video per 10-30 s ⇒ writes deltas to a counts table (Cassandra or sharded rows) idempotently using stored offsets. Reads go to a cache (TTL 30-60 s) in front of counts. Hot videos don't matter on the write side because aggregation collapses them to one write per window; on the read side the cache and an L1 absorb them. Unique viewers per video use HyperLogLog per day. The exact count for creator payouts comes from a separate batch pipeline over the raw events in object storage, reconciled daily.", he: "5 מיליארד ביום זה בערך 58k בשנייה בממוצע ובערך 200k בשיא; וידאו ויראלי אחד יכול לקבל 50k בשנייה. צפיות הן מקורבות ובאופן טבעי ישנות בכמה דקות, וצריכות סינון bots, אז: הנגן שולח event צפייה (עם session id) לשירות ingest ⇐ Kafka עם key של video_id ⇐ job של Flink שעושה dedup לפי (session, video) בתוך חלון, מסנן bots ומסכם לכל וידאו כל 10-30 שניות ⇐ כותב deltas לטבלת ספירות (Cassandra או שורות מפוצלות) באופן idempotent בעזרת offsets שמורים. ה-reads הולכים ל-cache (TTL של 30-60 שניות) לפני טבלת הספירות. וידאו חם לא משנה בצד הכתיבה, כי האגרגציה מכווצת אותו ל-write אחד לכל חלון; בצד הקריאה ה-cache וה-L1 סופגים אותו. צופים ייחודיים לכל וידאו: HyperLogLog לכל יום. הספירה המדויקת לתשלום ליוצרים מגיעה מ-pipeline נפרד של batch על ה-events הגולמיים ב-object storage, עם יישור יומי." }
    },
    {
      q: { en: "Flash sale: 5,000 units of one product, 2M users clicking 'buy' at 10:00:00. How do you avoid overselling without melting the database?", he: "מבצע בזק: 5,000 יחידות ממוצר אחד, ו-2 מיליון משתמשים לוחצים 'קנה' ב-10:00:00. איך נמנעים ממכירת יתר בלי להמיס את ה-DB?" },
      a: { en: "Never let 2M requests reach the inventory row. Front: a waiting room / token admission that lets in a few thousand per second. Gate: an atomic decrement in Redis (Lua: check stock >= qty, then DECRBY), split into ~10 buckets of 500 units for the hot SKU to spread load across shards; failed decrements return 'sold out' immediately. Winners get a reservation with a 10-minute expiry and an order is created asynchronously in the database with an idempotency key; the DB has a CHECK (stock >= 0) or a conditional UPDATE as the final guard. Payment failures and expired reservations increment stock back. Afterwards, reconcile Redis against confirmed orders. Exactness comes from the DB guard; the Redis gate is what makes it scale.", he: "אף פעם לא נותנים ל-2 מיליון בקשות להגיע לשורת המלאי. בחזית: חדר המתנה או admission עם tokens שמכניס כמה אלפים בשנייה. שער: הורדה אטומית ב-Redis (Lua: בודקים שהמלאי לפחות בגודל הכמות, ואז DECRBY), מפוצלת לבערך 10 דליים של 500 יחידות ל-SKU החם כדי לפזר עומס על shards; הורדה שנכשלת מחזירה 'אזל' מיד. הזוכים מקבלים הזמנה שמורה עם תפוגה של 10 דקות, והזמנה נוצרת באופן אסינכרוני ב-DB עם idempotency key; ב-DB יש CHECK (stock >= 0) או UPDATE מותנה כשומר אחרון. כישלונות תשלום והזמנות שפגו מחזירים מלאי. אחר כך מיישרים את Redis מול ההזמנות המאושרות. הדיוק מגיע מהשומר ב-DB; השער ב-Redis הוא מה שמאפשר סקייל." }
    },
    {
      q: { en: "How many unique users visited this month, for 300M users, with 1% error acceptable. Memory?", he: "כמה משתמשים ייחודיים ביקרו החודש, ל-300 מיליון משתמשים, כששגיאה של 1% מקובלת. כמה זיכרון?" },
      a: { en: "HyperLogLog: one 12 KB structure per day (0.81% standard error), 30 of them = 360 KB for the month, and PFMERGE gives any range. An exact set would be 300M × 8 bytes = 2.4 GB per period before overhead (several times more in a Redis set). If you need per-country or per-feature uniques, it's still 12 KB per dimension value per day, which is why HLL is the default for analytics dashboards.", he: "HyperLogLog: מבנה אחד של 12 KB לכל יום (שגיאת תקן של 0.81%), 30 כאלה זה 360 KB לחודש, ו-PFMERGE נותן כל טווח. Set מדויק היה 300 מיליון כפול 8 בתים, כלומר 2.4 GB לתקופה לפני overhead (פי כמה יותר ב-set של Redis). אם צריך ייחודיים לפי מדינה או פיצ'ר, זה עדיין 12 KB לכל ערך של מימד לכל יום, ולכן HLL הוא ברירת המחדל לדשבורדים של אנליטיקס." }
    }
  ],
  quiz: [
    {
      q: { en: "A viral post gets 5,000 likes/s. What best fixes the hot counter row?", he: "פוסט ויראלי מקבל 5,000 לייקים בשנייה. מה הכי טוב מתקן את שורת המונה החמה?" },
      options: [
        { en: "A bigger database instance", he: "Instance גדול יותר של DB" },
        { en: "Sharded counters or coalescing increments into periodic delta writes", he: "Sharded counters, או קיבוץ ההוספות ל-writes תקופתיים של delta" },
        { en: "A read replica", he: "Read replica" },
        { en: "A longer cache TTL", he: "TTL ארוך יותר ב-cache" }
      ],
      answer: 1,
      explain: { en: "The bottleneck is serialized writes to one row. Spread them (shards) or reduce them (batching). Replicas and caches only help reads.", he: "צוואר הבקבוק הוא writes שעומדים בתור על שורה אחת. מפזרים אותם (shards) או מצמצמים אותם (batching). Replicas ו-caches עוזרים רק ל-reads." }
    },
    {
      q: { en: "Why is likes:{post:42}:0..15 a bad key scheme for counter shards in Redis Cluster?", he: "למה likes:{post:42}:0..15 היא תבנית keys גרועה ל-shards של מונה ב-Redis Cluster?" },
      options: [
        { en: "Curly braces are invalid in keys", he: "סוגריים מסולסלים לא חוקיים ב-keys" },
        { en: "The hash tag maps all 16 keys to the same slot, so they all live on one node", he: "ה-hash tag ממפה את כל 16 ה-keys לאותו slot, אז כולם חיים על node אחד" },
        { en: "INCR doesn't work on keys with colons", he: "INCR לא עובד על keys עם נקודתיים" },
        { en: "It uses too much memory", he: "זה תופס יותר מדי זיכרון" }
      ],
      answer: 1,
      explain: { en: "Only the part inside {} is hashed. Great for multi-key transactions, useless for spreading load.", he: "רק החלק שבתוך {} עובר hash. מעולה לטרנזקציות על כמה keys, חסר תועלת לפיזור עומס." }
    },
    {
      q: { en: "Which structure fits 'top 50 trending hashtags in the last hour' at billions of events?", he: "איזה מבנה מתאים ל-'50 ה-hashtags הכי טרנדיים בשעה האחרונה' במיליארדי events?" },
      options: [
        { en: "HyperLogLog", he: "HyperLogLog" },
        { en: "Bloom filter", he: "Bloom filter" },
        { en: "Count-Min Sketch with a top-K heap (or Redis TOPK)", he: "Count-Min Sketch עם heap של top-K (או TOPK ב-Redis)" },
        { en: "An exact hash map per server, merged nightly", he: "Hash map מדויק בכל שרת, שממוזג כל לילה" }
      ],
      answer: 2,
      explain: { en: "HLL counts distinct items, Bloom answers membership. Frequency estimation plus a heap gives heavy hitters in fixed memory.", he: "HLL סופר פריטים שונים, Bloom עונה על שייכות. הערכת תדירות ועוד heap נותנים heavy hitters בזיכרון קבוע." }
    },
    {
      q: { en: "Where is an exact, strongly consistent counter required?", he: "איפה נדרש מונה מדויק ועקבי חזק?" },
      options: [
        { en: "Video view counts", he: "ספירת צפיות בווידאו" },
        { en: "Daily active users on a dashboard", he: "משתמשים פעילים יומיים בדשבורד" },
        { en: "Remaining seats for a concert at the moment of purchase", he: "כיסאות שנשארו להופעה ברגע הרכישה" },
        { en: "Likes displayed as '1.2K'", he: "לייקים שמוצגים כ-'1.2K'" }
      ],
      answer: 2,
      explain: { en: "The purchase decision must not oversell, so it needs an atomic conditional decrement on the source of truth. The others tolerate approximation or delay.", he: "החלטת הרכישה לא יכולה למכור יותר מדי, אז היא צריכה הורדה מותנית אטומית על מקור האמת. השאר סובלים קירוב או עיכוב." }
    }
  ],
  related: ["redis-deep", "caching-deep", "infra-data-structures", "staff-exactly-once", "db-sharding", "pr-race-deadlock", "sd-interview-deep-dives"]
});

window.INFRA.glossary.push(
  { term: "Sharded counter", track: "architecture", aliases: ["sharded counters", "distributed counter"], def: { en: "One logical counter stored as N sub-counters; writers increment a random one and readers sum them, multiplying write capacity on a hot key by N.", he: "מונה לוגי אחד שנשמר כ-N תתי-מונים; הכותבים מעלים אחד אקראי והקוראים מסכמים, וכך קיבולת הכתיבה על key חם מוכפלת פי N." }, lesson: "sd-counters-and-hot-keys" },
  { term: "Write coalescing", track: "architecture", aliases: ["write batching", "delta writes"], def: { en: "Aggregating many small updates in memory or a stream and writing one combined delta per key per interval, trading staleness for far fewer writes.", he: "איסוף הרבה עדכונים קטנים בזיכרון או ב-stream וכתיבה של delta משולב אחד לכל key בכל פרק זמן, במחיר של נתונים קצת ישנים ובתמורה להרבה פחות writes." }, lesson: "sd-counters-and-hot-keys" },
  { term: "Key splitting", track: "architecture", aliases: ["hot key splitting", "key replicas"], def: { en: "Mitigating a hot key by spreading it over several physical keys: sub-counters for writes, or identical copies (k#0..k#9) read at random for reads.", he: "טיפול ב-hot key ע\"י פיזור שלו על כמה keys פיזיים: תתי-מונים בשביל writes, או עותקים זהים (k#0..k#9) שנקראים באקראי בשביל reads." }, lesson: "sd-counters-and-hot-keys" }
);
})();
