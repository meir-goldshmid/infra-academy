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
  analogy: {
    en: "HLD is the city plan: where the roads, power plant and hospitals go. LLD is the floor plan of one building: which room does what, where the doors are, which walls carry load and which you can knock down later. A good architect shows you the floor plan and then says: 'if you add a baby next year, this office becomes a bedroom without moving a wall'. That last sentence is the extensibility signal the interviewer is waiting for.",
    he: "HLD זה תוכנית העיר: איפה הכבישים, תחנת הכוח ובתי החולים. LLD זה תוכנית הקומה של בניין אחד: איזה חדר עושה מה, איפה הדלתות, אילו קירות נושאים ואילו אפשר להפיל אחר כך. אדריכל טוב מראה לך את התוכנית ואז אומר: 'אם יהיה לכם תינוק בשנה הבאה, המשרד הזה הופך לחדר שינה בלי להזיז קיר'. המשפט האחרון הזה הוא סימן ההרחבה שהמראיין מחכה לו."
  },
  sections: [
    {
      h: { en: "LLD vs HLD: what is actually graded", he: "LLD מול HLD: מה באמת נבדק" },
      body: {
        en: `<table>
<tr><th></th><th>High-level design (HLD)</th><th>Low-level design (LLD / OOD)</th></tr>
<tr><td>Scope</td><td>Services, data stores, queues, regions</td><td>Classes, interfaces, state, methods inside one service or library</td></tr>
<tr><td>Output</td><td>Box diagram, API, data model, numbers</td><td>Class list with responsibilities, method signatures, real code for core paths</td></tr>
<tr><td>Scale question</td><td>"100k QPS, 5 TB/day"</td><td>"Two gates call park() at the same instant"</td></tr>
<tr><td>Typical prompts</td><td>Design a feed, chat, URL shortener</td><td>Parking lot, elevator, vending machine, library, chess, split-the-bill, LRU cache, rate limiter, logger, in-memory file system, movie-seat booking</td></tr>
<tr><td>Failing signal</td><td>No numbers, no failure story</td><td>One god class, inheritance trees 4 deep, no code, or 15 patterns for a 3-class problem</td></tr>
</table>
<p>What the interviewer scores, in order: <strong>(1)</strong> did you scope it (what's in, what's out), <strong>(2)</strong> are responsibilities in the right place (the <code>Spot</code> doesn't compute prices; the <code>ParkingLot</code> doesn't format receipts), <strong>(3)</strong> is the code correct and readable for the core paths, <strong>(4)</strong> can the design absorb the follow-up ("add EV charging spots", "add a weekend pricing rule") by adding a class rather than editing five, <strong>(5)</strong> did you notice concurrency and edge cases (unknown ticket, lot full, double exit).</p>
<blockquote>💡 Real world: in many loops the LLD round is in the language you choose, and the interviewer expects runnable-looking code, not UML. Python with <code>dataclass</code>, <code>Enum</code> and <code>abc.ABC</code> is compact enough to finish in time.</blockquote>`,
        he: `<table>
<tr><th></th><th>High-level design (HLD)</th><th>Low-level design (LLD / OOD)</th></tr>
<tr><td>היקף</td><td>שירותים, data stores, תורים, regions</td><td>מחלקות, interfaces, state ומתודות בתוך שירות או ספרייה אחת</td></tr>
<tr><td>תוצר</td><td>דיאגרמת קופסאות, API, מודל נתונים, מספרים</td><td>רשימת מחלקות עם אחריות, חתימות מתודות, קוד אמיתי למסלולי הליבה</td></tr>
<tr><td>שאלת הסקייל</td><td>"100k QPS, ו-5 TB ביום"</td><td>"שני שערים קוראים ל-park() באותו רגע"</td></tr>
<tr><td>שאלות טיפוסיות</td><td>תתכנן feed, צ'אט, מקצר URL-ים</td><td>חניון, מעלית, מכונת ממכר, ספרייה, שחמט, חלוקת חשבון, LRU cache, rate limiter, logger, מערכת קבצים בזיכרון, הזמנת כיסאות בקולנוע</td></tr>
<tr><td>סימן לכישלון</td><td>אין מספרים, אין סיפור כשל</td><td>מחלקת-על אחת שעושה הכול, היררכיית ירושה בעומק 4, אין קוד, או 15 patterns לבעיה של 3 מחלקות</td></tr>
</table>
<p>מה המראיין מנקד, לפי הסדר: <strong>(1)</strong> האם הגדרת היקף (מה בפנים ומה בחוץ), <strong>(2)</strong> האם האחריות נמצאת במקום הנכון (ה-<code>Spot</code> לא מחשב מחירים; ה-<code>ParkingLot</code> לא מעצב קבלות), <strong>(3)</strong> האם הקוד נכון וקריא במסלולי הליבה, <strong>(4)</strong> האם העיצוב סופג את שאלת ההמשך ("תוסיף חניות טעינה לרכב חשמלי", "תוסיף תעריף סוף שבוע") ע"י הוספת מחלקה ולא עריכה של חמש, <strong>(5)</strong> האם שמת לב ל-concurrency ולמקרי קצה (כרטיס לא מוכר, חניון מלא, יציאה כפולה).</p>
<blockquote>💡 מהשטח: בהרבה תהליכי גיוס סבב ה-LLD הוא בשפה שאתה בוחר, והמראיין מצפה לקוד שנראה כמו משהו שרץ, לא ל-UML. Python עם <code>dataclass</code>, <code>Enum</code> ו-<code>abc.ABC</code> מספיק קומפקטי כדי לסיים בזמן.</blockquote>`
      }
    },
    {
      h: { en: "The 45-minute method", he: "השיטה ל-45 דקות" },
      body: {
        en: `<table>
<tr><th>Minutes</th><th>Step</th><th>What you say / write</th></tr>
<tr><td>0-5</td><td><strong>Clarify use cases</strong></td><td>Actors and verbs: "a driver enters, gets a ticket, exits, pays". Out of scope: reservations, payments provider, UI. Constraints: one lot or many? vehicle sizes? multiple gates (yes ⇒ concurrency)?</td></tr>
<tr><td>5-10</td><td><strong>Entities (nouns)</strong></td><td>Underline nouns: lot, level, spot, vehicle, ticket, gate, payment, rate. Drop the ones that are just attributes (color, plate ⇒ fields).</td></tr>
<tr><td>10-15</td><td><strong>Responsibilities</strong></td><td>One line per class: "ParkingLot allocates and frees spots", "PricingStrategy turns a ticket + exit time into cents". If a sentence needs "and also", split.</td></tr>
<tr><td>15-18</td><td><strong>Relationships</strong></td><td>Has-a vs is-a. Lot <em>has</em> levels <em>has</em> spots; <code>HourlyPricing</code> <em>is a</em> <code>PricingStrategy</code>. Prefer composition; inherit only for real substitutability.</td></tr>
<tr><td>18-22</td><td><strong>Interfaces</strong></td><td>Public method signatures with types and errors: <code>park(v) -&gt; Ticket</code> raises <code>LotFull</code>; <code>leave(ticket_id) -&gt; int</code>.</td></tr>
<tr><td>22-38</td><td><strong>Code the core paths</strong></td><td>The two flows that carry the design (park + leave; request + tick). Skip getters, printing, persistence.</td></tr>
<tr><td>38-45</td><td><strong>Extend and harden</strong></td><td>Walk through a change request, concurrency, edge cases, and how you would test (inject the clock).</td></tr>
</table>
<p>Two habits that separate strong candidates: <strong>say the trade-off out loud</strong> ("free lists per size give O(1) park at the cost of not choosing the spot nearest the elevator; if that matters I'd use a heap per level keyed by distance"), and <strong>write the test you would run</strong> as 3 lines at the end.</p>`,
        he: `<table>
<tr><th>דקות</th><th>שלב</th><th>מה אומרים / כותבים</th></tr>
<tr><td>0-5</td><td><strong>בירור use cases</strong></td><td>שחקנים ופעלים: "נהג נכנס, מקבל כרטיס, יוצא, משלם". מחוץ להיקף: הזמנות מראש, ספק תשלומים, UI. אילוצים: חניון אחד או כמה? גדלי רכב? כמה שערים (כן ⇐ concurrency)?</td></tr>
<tr><td>5-10</td><td><strong>ישויות (שמות עצם)</strong></td><td>מסמנים שמות עצם: חניון, קומה, חניה, רכב, כרטיס, שער, תשלום, תעריף. מורידים את מה שהוא רק תכונה (צבע, מספר רישוי ⇐ שדות).</td></tr>
<tr><td>10-15</td><td><strong>אחריות</strong></td><td>שורה אחת לכל מחלקה: "ParkingLot מקצה ומשחרר חניות", "PricingStrategy הופך כרטיס וזמן יציאה לאגורות". אם המשפט צריך "וגם", מפצלים.</td></tr>
<tr><td>15-18</td><td><strong>קשרים</strong></td><td>Has-a מול is-a. לחניון <em>יש</em> קומות, ולקומות <em>יש</em> חניות; <code>HourlyPricing</code> <em>הוא</em> <code>PricingStrategy</code>. מעדיפים composition; יורשים רק כשיש החלפה אמיתית.</td></tr>
<tr><td>18-22</td><td><strong>Interfaces</strong></td><td>חתימות מתודות ציבוריות עם טיפוסים ושגיאות: <code>park(v) -&gt; Ticket</code> זורק <code>LotFull</code>; <code>leave(ticket_id) -&gt; int</code>.</td></tr>
<tr><td>22-38</td><td><strong>קוד למסלולי הליבה</strong></td><td>שני ה-flows שנושאים את העיצוב (park ו-leave; request ו-tick). מדלגים על getters, הדפסות ו-persistence.</td></tr>
<tr><td>38-45</td><td><strong>הרחבה וחיזוק</strong></td><td>עוברים על בקשת שינוי, concurrency, מקרי קצה, ואיך היית בודק (מזריקים שעון).</td></tr>
</table>
<p>שני הרגלים שמבדילים מועמדים חזקים: <strong>להגיד את ה-trade-off בקול</strong> ("רשימות פנויות לפי גודל נותנות park ב-O(1), במחיר זה שלא בוחרים את החניה הכי קרובה למעלית; אם זה חשוב, הייתי משתמש ב-heap לכל קומה לפי מרחק"), ו<strong>לכתוב את הבדיקה שהיית מריץ</strong> בשלוש שורות בסוף.</p>`
      }
    },
    {
      h: { en: "Worked example 1: parking lot", he: "דוגמה 1: חניון" },
      body: {
        en: `<p>Use cases agreed: multiple gates, three vehicle sizes, a small vehicle may take a bigger spot, pay on exit by hours with a daily cap. Entities: <code>Vehicle</code>, <code>Spot</code>, <code>Ticket</code>, <code>ParkingLot</code>, <code>PricingStrategy</code>. Levels are just a field on the spot until a requirement needs per-level behavior (display boards, per-level full signs).</p>
${LLD_PARKING}
<p>Why this shape works in the interview: <strong>pricing is a Strategy</strong> because the follow-up is almost always "weekends are flat 50 NIS" or "first 30 minutes free"; that becomes a new class, and <code>ParkingLot</code> doesn't change (Open/Closed). <strong>The clock is injected</strong>, so a test can freeze time. <strong>One lock</strong> guards the free lists and the active-ticket map together, because they must change atomically. Pricing runs outside the lock: it's pure and may be slow later (a call to a promotions service).</p>
<blockquote>💡 Extension answer: "EV spots" ⇒ add a <code>features</code> set to <code>Spot</code> and a free list keyed by <code>(size, feature)</code>; "per-level full sign" ⇒ an Observer: the lot publishes <code>spot_taken</code>/<code>spot_freed</code> events and each level's display subscribes. No existing method changes signature.</blockquote>`,
        he: `<p>ה-use cases שסיכמנו: כמה שערים, שלושה גדלי רכב, רכב קטן יכול לתפוס חניה גדולה, תשלום ביציאה לפי שעות עם תקרה יומית. ישויות: <code>Vehicle</code>, <code>Spot</code>, <code>Ticket</code>, <code>ParkingLot</code>, <code>PricingStrategy</code>. קומה היא רק שדה על החניה, עד שדרישה תצטרך התנהגות לכל קומה (שלטים, "קומה מלאה").</p>
${LLD_PARKING}
<p>למה המבנה הזה עובד בראיון: <strong>התמחור הוא Strategy</strong>, כי שאלת ההמשך היא כמעט תמיד "בסופ"ש מחיר קבוע של 50 ש"ח" או "חצי שעה ראשונה חינם"; זו הופכת למחלקה חדשה, ו-<code>ParkingLot</code> לא משתנה (Open/Closed). <strong>השעון מוזרק</strong>, כך שבדיקה יכולה להקפיא את הזמן. <strong>lock אחד</strong> שומר על הרשימות הפנויות ועל מפת הכרטיסים הפעילים יחד, כי הן חייבות להשתנות באופן אטומי. התמחור רץ מחוץ ל-lock: הוא טהור ועלול להיות איטי בעתיד (קריאה לשירות מבצעים).</p>
<blockquote>💡 תשובת הרחבה: "חניות לרכב חשמלי" ⇐ מוסיפים set של <code>features</code> ל-<code>Spot</code> ורשימה פנויה לפי <code>(size, feature)</code>; "שלט קומה מלאה" ⇐ Observer: החניון מפרסם אירועי <code>spot_taken</code> ו-<code>spot_freed</code>, והשלט של כל קומה נרשם אליהם. אף מתודה קיימת לא משנה חתימה.</blockquote>`
      }
    },
    {
      h: { en: "Worked example 2: elevator controller as a state machine", he: "דוגמה 2: בקר מעליות כ-state machine" },
      body: {
        en: `<p>The elevator prompt is really a <strong>state machine</strong> question plus a <strong>scheduling</strong> question. Model the legal transitions as data, so an illegal one (moving with doors open) raises instead of silently happening. Scheduling uses LOOK (the disk-arm algorithm): keep going in the current direction while there are stops ahead, then reverse. Picking which car answers a hall call is a separate Strategy.</p>
${LLD_ELEVATOR}
<p>Design choices to say out loud: <strong>tick-driven</strong> (a simulated clock) makes the logic deterministic and testable; in a real controller the same transitions are driven by sensor events. <strong>Enum + transition table</strong> is enough for 4 states; switch to the <strong>State pattern</strong> (one class per state with <code>on_tick</code>, <code>on_request</code>) when each state has substantially different behavior, e.g. adding fire-service mode, door-obstruction retries, and VIP express mode. The dispatcher penalizes cars moving away from the caller and busy cars; real systems add destination dispatch (riders enter the floor in the lobby and are grouped by destination).</p>`,
        he: `<p>שאלת המעלית היא בעצם שאלה על <strong>state machine</strong> ועוד שאלה על <strong>תזמון</strong>. ממדלים את המעברים החוקיים כנתונים, כך שמעבר לא חוקי (נסיעה עם דלתות פתוחות) זורק שגיאה במקום לקרות בשקט. התזמון משתמש ב-LOOK (האלגוריתם של זרוע הדיסק): ממשיכים באותו כיוון כל עוד יש עצירות לפנים, ואז מתהפכים. הבחירה איזו מעלית עונה לקריאה מהקומה היא Strategy נפרד.</p>
${LLD_ELEVATOR}
<p>החלטות עיצוב שכדאי להגיד בקול: <strong>מונע tick</strong> (שעון מדומה) הופך את הלוגיקה לדטרמיניסטית ובדיקה; בבקר אמיתי אותם מעברים מונעים מאירועי חיישנים. <strong>Enum וטבלת מעברים</strong> מספיקים ל-4 מצבים; עוברים ל-<strong>State pattern</strong> (מחלקה לכל מצב עם <code>on_tick</code> ו-<code>on_request</code>) כשלכל מצב יש התנהגות שונה מהותית, למשל מצב כבאים, ניסיונות חוזרים כשמשהו חוסם את הדלת, ומצב אקספרס. ה-dispatcher מעניש מעליות שמתרחקות מהקורא ומעליות עמוסות; מערכות אמיתיות מוסיפות destination dispatch (הנוסעים מקישים קומת יעד בלובי ומקובצים לפי יעד).</p>`
      }
    },
    {
      h: { en: "Worked example 3: rate limiter and LRU as API design", he: "דוגמה 3: Rate limiter ו-LRU כעיצוב API" },
      body: {
        en: `<p>"Design an in-memory rate limiter class" tests API design more than algorithms: a tiny public surface (<code>allow(key) -&gt; bool</code>), bounded memory, thread safety, and testability without <code>sleep</code>. The LRU piece shows up naturally: without eviction, a limiter keyed by IP is a memory leak under a scan or DDoS.</p>
${LLD_LIMITER}
<p>Points the interviewer looks for: <strong>lazy refill</strong> (compute tokens on access, no background thread per key); <strong><code>time.monotonic</code></strong> not <code>time.time</code>; <strong>O(1)</strong> per call (the <code>OrderedDict</code> is a hash map + doubly linked list, exactly the LRU structure); <strong>one lock</strong> is fine up to ~1M calls/s in CPython, beyond that stripe locks by <code>hash(key) % 64</code>. Then name the limit of the design: it's per process. Across 20 Pods you need a shared store (Redis + Lua) or accept per-Pod limits of <code>global / N</code> (see pr-rate-limiters).</p>`,
        he: `<p>"תתכנן מחלקת rate limiter בזיכרון" בודקת עיצוב API יותר מאלגוריתמים: משטח ציבורי קטן (<code>allow(key) -&gt; bool</code>), זיכרון חסום, thread safety, ויכולת לבדוק בלי <code>sleep</code>. ה-LRU מופיע באופן טבעי: בלי eviction, limiter לפי IP הוא דליפת זיכרון בזמן סריקה או DDoS.</p>
${LLD_LIMITER}
<p>מה המראיין מחפש: <strong>מילוי עצל</strong> (מחשבים tokens בזמן הגישה, בלי thread רקע לכל key); <strong><code>time.monotonic</code></strong> ולא <code>time.time</code>; <strong>O(1)</strong> לכל קריאה (ה-<code>OrderedDict</code> הוא hash map ועוד רשימה מקושרת דו-כיוונית, בדיוק המבנה של LRU); <strong>lock אחד</strong> מספיק עד בערך מיליון קריאות בשנייה ב-CPython, ומעבר לזה מפצלים locks לפי <code>hash(key) % 64</code>. ואז מציינים את הגבול של העיצוב: הוא לכל תהליך. על פני 20 Pod-ים צריך store משותף (Redis עם Lua), או לקבל מגבלה לכל Pod של <code>global / N</code> (ראה pr-rate-limiters).</p>`
      }
    },
    {
      h: { en: "SOLID, patterns and concurrency without overengineering", he: "SOLID, patterns ו-concurrency בלי overengineering" },
      body: {
        en: `<table>
<tr><th>Pattern</th><th>Reach for it when the prompt says...</th><th>LLD example</th></tr>
<tr><td><strong>Strategy</strong></td><td>"pricing / scheduling / eviction may change"</td><td>PricingStrategy, Dispatcher, eviction policy in a cache</td></tr>
<tr><td><strong>State</strong></td><td>"behaves differently depending on mode"</td><td>Elevator, vending machine (idle, has-money, dispensing), order lifecycle</td></tr>
<tr><td><strong>Observer</strong></td><td>"notify displays / users when X happens"</td><td>Level display boards, seat-availability updates, stock alerts</td></tr>
<tr><td><strong>Factory</strong></td><td>"create the right subtype from config or input"</td><td><code>Spot.from_config(row)</code>, piece creation in chess, notification channel by type</td></tr>
</table>
<p><strong>Overengineering signals</strong> interviewers mark down: an interface with one implementation and no stated reason; a <code>ParkingLot</code> singleton (it kills testing; just pass the instance, see pr-singletons); abstract factories for two classes; inheritance like <code>Car(Vehicle)</code>, <code>Truck(Vehicle)</code> when the only difference is a size field. YAGNI is a valid answer: "I'd keep this a plain function until a second pricing rule appears."</p>
<p><strong>Concurrency in LLD</strong> is where many candidates lose the "senior" signal. In memory: guard check-then-act with one lock (the parking <code>park()</code> above), or per-level locks for throughput; never hold a lock while doing I/O. In a real system the "lock" moves to the store:</p>
<pre>-- claim a spot or seat atomically: exactly one caller gets rowcount = 1
UPDATE seats SET held_by = $user, held_until = now() + interval '10 minutes'
 WHERE show_id = $show AND seat_no = $seat
   AND (held_by IS NULL OR held_until &lt; now());

-- or grab ANY free spot without queueing behind other gates
SELECT id FROM spots WHERE lot_id = $1 AND size &gt;= $2 AND vehicle IS NULL
 ORDER BY size LIMIT 1 FOR UPDATE SKIP LOCKED;

# Redis seat hold with expiry (confirm later in the DB with a UNIQUE constraint)
SET hold:show42:seat17 user:913 NX EX 600</pre>
<blockquote>⚠️ Production tip: a hold needs an expiry and the final booking needs a database constraint (<code>UNIQUE(show_id, seat_no)</code> on bookings). The Redis hold is a UX optimization; the constraint is the correctness guarantee. See pr-race-deadlock for lost updates and write skew.</blockquote>`,
        he: `<table>
<tr><th>Pattern</th><th>מוציאים אותו כשהשאלה אומרת...</th><th>דוגמה ב-LLD</th></tr>
<tr><td><strong>Strategy</strong></td><td>"התמחור / התזמון / ה-eviction עשויים להשתנות"</td><td>PricingStrategy, Dispatcher, מדיניות eviction ב-cache</td></tr>
<tr><td><strong>State</strong></td><td>"מתנהג אחרת לפי מצב"</td><td>מעלית, מכונת ממכר (ממתינה, יש כסף, מוציאה מוצר), מחזור חיים של הזמנה</td></tr>
<tr><td><strong>Observer</strong></td><td>"להודיע לשלטים / למשתמשים כש-X קורה"</td><td>שלטי קומה, עדכוני זמינות כיסאות, התראות מלאי</td></tr>
<tr><td><strong>Factory</strong></td><td>"ליצור את תת-הסוג הנכון מקונפיגורציה או קלט"</td><td><code>Spot.from_config(row)</code>, יצירת כלים בשחמט, ערוץ התראה לפי סוג</td></tr>
</table>
<p><strong>סימני overengineering</strong> שמורידים עליהם ניקוד: interface עם מימוש אחד בלי סיבה מוצהרת; <code>ParkingLot</code> כ-singleton (זה הורג בדיקות; פשוט מעבירים את המופע, ראה pr-singletons); abstract factories לשתי מחלקות; ירושה כמו <code>Car(Vehicle)</code> ו-<code>Truck(Vehicle)</code> כשההבדל היחיד הוא שדה גודל. YAGNI היא תשובה לגיטימית: "הייתי משאיר את זה פונקציה פשוטה עד שיופיע כלל תמחור שני."</p>
<p><strong>Concurrency ב-LLD</strong> זה המקום שבו הרבה מועמדים מאבדים את סימן ה-senior. בזיכרון: שומרים על check-then-act עם lock אחד (ה-<code>park()</code> של החניון למעלה), או lock לכל קומה בשביל throughput; אף פעם לא מחזיקים lock בזמן I/O. במערכת אמיתית ה-lock עובר ל-store:</p>
<pre>-- claim a spot or seat atomically: exactly one caller gets rowcount = 1
UPDATE seats SET held_by = $user, held_until = now() + interval '10 minutes'
 WHERE show_id = $show AND seat_no = $seat
   AND (held_by IS NULL OR held_until &lt; now());

-- or grab ANY free spot without queueing behind other gates
SELECT id FROM spots WHERE lot_id = $1 AND size &gt;= $2 AND vehicle IS NULL
 ORDER BY size LIMIT 1 FOR UPDATE SKIP LOCKED;

# Redis seat hold with expiry (confirm later in the DB with a UNIQUE constraint)
SET hold:show42:seat17 user:913 NX EX 600</pre>
<blockquote>⚠️ טיפ לפרודקשן: hold צריך תפוגה, וההזמנה הסופית צריכה constraint ב-DB (<code>UNIQUE(show_id, seat_no)</code> על טבלת ההזמנות). ה-hold ב-Redis הוא שיפור UX; ה-constraint הוא ערובת הנכונות. ראה pr-race-deadlock על lost updates ו-write skew.</blockquote>`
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
  analogy: {
    en: "A newsroom. Single-leader: one editor-in-chief approves every change and faxes copies to the branches; if she's out sick, someone must be promoted. Multi-leader: each city desk edits its own copy and they sync at night, so two desks may rewrite the same headline differently. Leaderless: any three of five editors can approve; when you read, you ask three and take the newest version, and whoever was on vacation gets a pile of notes (hints) on their desk when they return.",
    he: "חדר חדשות. Single-leader: עורכת ראשית אחת מאשרת כל שינוי ושולחת עותקים לסניפים; אם היא חולה, מישהו צריך לקבל קידום. Multi-leader: כל דסק עירוני עורך עותק משלו והם מסתנכרנים בלילה, אז שני דסקים יכולים לשכתב את אותה כותרת אחרת. Leaderless: כל שלושה מתוך חמישה עורכים יכולים לאשר; כשקוראים, שואלים שלושה ולוקחים את הגרסה החדשה ביותר, ומי שהיה בחופש מוצא ערימת פתקים (hints) על השולחן כשהוא חוזר."
  },
  sections: [
    {
      h: { en: "Three topologies, one table", he: "שלוש טופולוגיות, טבלה אחת" },
      body: {
        en: `<p>db-replication covers how a primary ships its log and why replicas lag. This lesson is the step up: the three ways to decide <em>who accepts writes</em>, and the machinery each one needs.</p>
<table>
<tr><th></th><th>Single-leader</th><th>Multi-leader</th><th>Leaderless (Dynamo-style)</th></tr>
<tr><td>Who accepts writes</td><td>One node (per shard / per range)</td><td>Several nodes, usually one per region or DC</td><td>Any replica; client or coordinator writes to W of N</td></tr>
<tr><td>Write order</td><td>Total order = the leader's log</td><td>No global order; concurrent writes possible</td><td>No order; versions compared by timestamp or version vector</td></tr>
<tr><td>Conflicts</td><td>Impossible (except split brain)</td><td>Normal; need LWW, CRDTs or app merge</td><td>Normal; LWW per cell (Cassandra) or siblings (Riak)</td></tr>
<tr><td>Node failure</td><td>Failover: detect, elect, fence old leader (seconds)</td><td>Other leaders keep writing</td><td>Nothing to fail over; quorum just uses other replicas</td></tr>
<tr><td>Typical write latency</td><td>Local to leader (+ sync replica RTT)</td><td>Local region</td><td>Slowest of the W fastest replicas</td></tr>
<tr><td>Examples</td><td>Postgres, MySQL, MongoDB replica set, Kafka partition, Redis</td><td>MySQL Group Replication multi-primary, Galera, DynamoDB global tables (MREC), CouchDB, EDB Postgres Distributed</td><td>Cassandra, ScyllaDB, Riak, Voldemort, the 2007 Dynamo paper</td></tr>
</table>
<blockquote>💡 Precision point interviewers like: <strong>DynamoDB the service is not leaderless</strong>. Each partition is a Multi-Paxos group of 3 replicas across AZs with an elected leader that takes writes and serves strongly consistent reads (USENIX ATC 2022 paper). "Dynamo-style" refers to the 2007 Dynamo paper, whose ideas live on in Cassandra and Riak. Likewise CockroachDB, Spanner, TiDB and YugabyteDB are <strong>single-leader per range</strong> (Raft/Paxos), with thousands of leaders spread across the cluster.</blockquote>`,
        he: `<p>db-replication מכסה איך primary שולח את הלוג שלו ולמה replicas מפגרות. השיעור הזה הוא המדרגה הבאה: שלוש הדרכים להחליט <em>מי מקבל writes</em>, והמנגנונים שכל אחת צריכה.</p>
<table>
<tr><th></th><th>Single-leader</th><th>Multi-leader</th><th>Leaderless (בסגנון Dynamo)</th></tr>
<tr><td>מי מקבל writes</td><td>Node אחד (לכל shard או range)</td><td>כמה nodes, בדרך כלל אחד לכל region או DC</td><td>כל replica; הלקוח או ה-coordinator כותב ל-W מתוך N</td></tr>
<tr><td>סדר ה-writes</td><td>סדר מלא = הלוג של ה-leader</td><td>אין סדר גלובלי; writes מקבילים אפשריים</td><td>אין סדר; משווים גרסאות לפי timestamp או version vector</td></tr>
<tr><td>קונפליקטים</td><td>בלתי אפשריים (חוץ מ-split brain)</td><td>שגרתיים; צריך LWW, CRDTs או merge באפליקציה</td><td>שגרתיים; LWW לכל תא (Cassandra) או siblings (Riak)</td></tr>
<tr><td>נפילת node</td><td>Failover: לזהות, לבחור, לגדר את ה-leader הישן (שניות)</td><td>שאר ה-leaders ממשיכים לכתוב</td><td>אין מה להעביר; ה-quorum פשוט משתמש ב-replicas אחרות</td></tr>
<tr><td>Latency טיפוסי ל-write</td><td>מקומי ל-leader (ועוד RTT ל-replica סינכרונית)</td><td>ה-region המקומי</td><td>האיטית מבין W ה-replicas המהירות</td></tr>
<tr><td>דוגמאות</td><td>Postgres, MySQL, MongoDB replica set, partition של Kafka, Redis</td><td>MySQL Group Replication במצב multi-primary, Galera, DynamoDB global tables (MREC), CouchDB, EDB Postgres Distributed</td><td>Cassandra, ScyllaDB, Riak, Voldemort, מאמר Dynamo מ-2007</td></tr>
</table>
<blockquote>💡 נקודת דיוק שמראיינים אוהבים: <strong>DynamoDB השירות הוא לא leaderless</strong>. כל partition הוא קבוצת Multi-Paxos של 3 replicas על פני AZs, עם leader נבחר שמקבל writes ומגיש strongly consistent reads (מאמר USENIX ATC 2022). "בסגנון Dynamo" מתייחס למאמר Dynamo מ-2007, שהרעיונות שלו חיים ב-Cassandra וב-Riak. באותו אופן CockroachDB, Spanner, TiDB ו-YugabyteDB הם <strong>single-leader לכל range</strong> (Raft/Paxos), עם אלפי leaders שמפוזרים על ה-cluster.</blockquote>`
      }
    },
    {
      h: { en: "Single-leader done right: sync, async, semi-sync, quorum commit", he: "Single-leader כמו שצריך: sync, async, semi-sync, quorum commit" },
      body: {
        en: `<p>The knob is <em>when the leader says "committed"</em>. Postgres makes it explicit, per transaction:</p>
${REPL_PG}
<ul>
<li><strong>remote_write</strong>: replica received it into OS memory (survives a primary crash, not a simultaneous replica OS crash). <strong>on</strong>: replica flushed WAL to disk. <strong>remote_apply</strong>: replica replayed it, so a read on that replica sees it (read-your-writes on replicas, at a latency cost).</li>
<li><strong>Quorum commit</strong> (<code>ANY 1 (a, b)</code>) is the sweet spot: zero RPO for any single failure, and one slow replica (b's 212 ms above) doesn't slow commits. With a single named sync standby, if it dies, <strong>commits hang</strong> until you change the config (Patroni's <code>synchronous_mode</code> automates this).</li>
</ul>
<p>MySQL's equivalents:</p>
${REPL_MYSQL}
<p><strong>Semi-sync</strong> waits until at least one replica has the transaction in its relay log (received, not applied). <code>AFTER_SYNC</code> makes it lossless: the source waits for the ack <em>before</em> committing to its storage engine, so no client ever saw a commit the replica doesn't have. The trap is the timeout: after 10 s without an ack it degrades to async, and your "zero RPO" quietly isn't. Alert on <code>Rpl_semi_sync_source_status = OFF</code>.</p>
<p><strong>MySQL Group Replication</strong> (InnoDB Cluster) uses a Paxos-based group protocol: a transaction commits only after a majority of members agree on its order, up to 9 members. Single-primary mode is the default; multi-primary mode uses <em>certification</em>: if two members change the same row concurrently, the first one ordered by the group wins and the other's transaction is rolled back at commit time.</p>`,
        he: `<p>הכפתור הוא <em>מתי ה-leader אומר "committed"</em>. Postgres הופך את זה למפורש, לכל טרנזקציה:</p>
${REPL_PG}
<ul>
<li><strong>remote_write</strong>: ה-replica קיבלה את זה לזיכרון של מערכת ההפעלה (שורד קריסת primary, לא קריסת OS בו-זמנית של ה-replica). <strong>on</strong>: ה-replica כתבה את ה-WAL לדיסק. <strong>remote_apply</strong>: ה-replica החילה את זה, כך ש-read על ה-replica הזו רואה אותו (read-your-writes על replicas, במחיר latency).</li>
<li><strong>Quorum commit</strong> (<code>ANY 1 (a, b)</code>) הוא נקודת האיזון: RPO אפס לכל כשל בודד, ו-replica איטית אחת (ה-212 ms של b למעלה) לא מאטה commits. עם standby סינכרוני יחיד בשם, אם הוא נופל, <strong>ה-commits נתקעים</strong> עד שמשנים קונפיגורציה (ה-<code>synchronous_mode</code> של Patroni עושה את זה אוטומטית).</li>
</ul>
<p>המקבילות ב-MySQL:</p>
${REPL_MYSQL}
<p><strong>Semi-sync</strong> מחכה עד שלפחות replica אחת מחזיקה את הטרנזקציה ב-relay log שלה (התקבלה, לא הוחלה). <code>AFTER_SYNC</code> הופך את זה ל-lossless: ה-source מחכה ל-ack <em>לפני</em> ה-commit ל-storage engine, כך שאף לקוח לא ראה commit שאין ל-replica. המלכודת היא ה-timeout: אחרי 10 שניות בלי ack זה יורד ל-async, וה"RPO אפס" שלך כבר לא קיים, בשקט. תגדיר התראה על <code>Rpl_semi_sync_source_status = OFF</code>.</p>
<p>ב-<strong>MySQL Group Replication</strong> (InnoDB Cluster) יש פרוטוקול קבוצתי מבוסס Paxos: טרנזקציה עושה commit רק אחרי שרוב החברים הסכימו על הסדר שלה, עד 9 חברים. מצב single-primary הוא ברירת המחדל; מצב multi-primary משתמש ב-<em>certification</em>: אם שני חברים משנים את אותה שורה במקביל, הראשון בסדר של הקבוצה מנצח, והטרנזקציה של השני מתבטלת בזמן ה-commit.</p>`
      }
    },
    {
      h: { en: "Multi-leader: where conflicts come from and how they're detected", he: "Multi-leader: מאיפה קונפליקטים באים ואיך מזהים אותם" },
      body: {
        en: `<p>staff-multi-region-data covers the resolution menu (LWW, CRDTs, home region). The parts people miss are <strong>detection</strong> and <strong>topology</strong>:</p>
<ul>
<li><strong>Detecting concurrency needs causality, not clocks.</strong> A <em>version vector</em> keeps one counter per replica: <code>{eu:3, us:5}</code>. If one vector is ≥ the other in every entry, it's a newer version; otherwise the writes are <strong>concurrent</strong> and you have a real conflict. Riak keeps both as <em>siblings</em> and returns them to the app on read (dotted version vectors avoid sibling explosion). Cassandra skips detection entirely: every cell carries a write timestamp and the highest wins.</li>
<li><strong>Replication topology matters.</strong> Circular and star topologies forward through intermediate nodes (one failure breaks the chain). All-to-all is robust but messages can overtake each other: an UPDATE can arrive before the INSERT it modifies. Systems tag writes with an origin and a causal dependency, or the apply fails.</li>
<li><strong>Resolve on write or on read.</strong> On write: the replication apply path runs the resolver immediately (MySQL GR certification, Cosmos DB conflict policy). On read: keep all versions and let the reader merge (Riak siblings, CouchDB revisions, a shopping cart that unions items).</li>
<li><strong>Postgres</strong> core has no multi-master conflict resolution. Since PG 16, logical replication with <code>origin = none</code> makes bidirectional setups possible without infinite loops, but a conflicting change (duplicate key, missing row) <strong>stops the subscription with an error</strong> until a human fixes it. Products like EDB Postgres Distributed add real conflict handling.</li>
</ul>
<pre>Version vectors
  v1 = {eu:3, us:5}   v2 = {eu:4, us:5}   -&gt; v2 dominates v1: just take v2
  v1 = {eu:4, us:5}   v2 = {eu:3, us:6}   -&gt; concurrent: CONFLICT (siblings / merge / LWW)

LWW with skewed clocks
  eu writes price=90 at 12:00:00.150 (eu clock 300 ms fast)
  us writes price=95 at 12:00:00.000 (really happened 150 ms LATER)
  result: price=90. The later write silently lost.</pre>`,
        he: `<p>staff-multi-region-data מכסה את תפריט הפתרונות (LWW, CRDTs, home region). החלקים שאנשים מפספסים הם <strong>זיהוי</strong> ו-<strong>טופולוגיה</strong>:</p>
<ul>
<li><strong>זיהוי מקביליות צריך סיבתיות, לא שעונים.</strong> <em>Version vector</em> שומר counter לכל replica: <code>{eu:3, us:5}</code>. אם וקטור אחד גדול או שווה לשני בכל רכיב, זו גרסה חדשה יותר; אחרת ה-writes <strong>מקבילים</strong> ויש קונפליקט אמיתי. Riak שומר את שניהם כ-<em>siblings</em> ומחזיר אותם לאפליקציה בקריאה (dotted version vectors מונעים התפוצצות של siblings). Cassandra מוותר על זיהוי לגמרי: כל תא נושא timestamp של כתיבה, והגבוה מנצח.</li>
<li><strong>טופולוגיית ה-replication חשובה.</strong> טופולוגיות מעגל וכוכב מעבירות דרך nodes באמצע (כשל אחד שובר את השרשרת). All-to-all עמיד, אבל הודעות יכולות לעקוף זו את זו: UPDATE יכול להגיע לפני ה-INSERT שהוא משנה. מערכות מתייגות writes עם מקור ותלות סיבתית, אחרת ה-apply נכשל.</li>
<li><strong>פותרים בכתיבה או בקריאה.</strong> בכתיבה: מסלול ה-apply של ה-replication מריץ את ה-resolver מיד (certification ב-MySQL GR, מדיניות קונפליקטים ב-Cosmos DB). בקריאה: שומרים את כל הגרסאות ונותנים לקורא למזג (siblings ב-Riak, revisions ב-CouchDB, עגלת קניות שמאחדת פריטים).</li>
<li><strong>Postgres</strong> בליבה אין פתרון קונפליקטים ל-multi-master. מאז PG 16, logical replication עם <code>origin = none</code> מאפשר הגדרה דו-כיוונית בלי לולאה אינסופית, אבל שינוי מתנגש (מפתח כפול, שורה חסרה) <strong>עוצר את ה-subscription עם שגיאה</strong> עד שבן אדם מתקן. מוצרים כמו EDB Postgres Distributed מוסיפים טיפול אמיתי בקונפליקטים.</li>
</ul>
<pre>Version vectors
  v1 = {eu:3, us:5}   v2 = {eu:4, us:5}   -&gt; v2 dominates v1: just take v2
  v1 = {eu:4, us:5}   v2 = {eu:3, us:6}   -&gt; concurrent: CONFLICT (siblings / merge / LWW)

LWW with skewed clocks
  eu writes price=90 at 12:00:00.150 (eu clock 300 ms fast)
  us writes price=95 at 12:00:00.000 (really happened 150 ms LATER)
  result: price=90. The later write silently lost.</pre>`
      }
    },
    {
      h: { en: "Leaderless: quorums, sloppy quorums and hinted handoff", he: "Leaderless: quorums, sloppy quorums ו-hinted handoff" },
      body: {
        en: `<p>With N=3, a coordinator sends every write to all 3 replicas of the key and acks the client after W respond; a read asks R replicas (in Cassandra: one full read plus digest reads) and returns the newest. <code>R + W &gt; N</code> makes read and write sets overlap (db-cap and staff-consensus-consistency explain why that alone isn't linearizable). What makes it work under failure:</p>
<ul>
<li><strong>Hinted handoff</strong>: if replica C is down, the coordinator stores a <em>hint</em> ("this write belongs to C") and replays it when gossip reports C is back. Cassandra keeps hints for <code>max_hint_window</code> (default 3 hours); a node down longer gets no hints and must be repaired.</li>
<li><strong>Sloppy quorum</strong> (Dynamo, Riak): if the key's home replicas are unreachable, write to the <em>next healthy nodes on the ring</em> and count them toward W. Writes stay available during a partition, but <code>R + W &gt; N</code> no longer guarantees overlap: the read may hit the home replicas that never saw the write. Riak exposes <code>PW</code>/<code>PR</code> to demand <em>primary</em> replicas.</li>
<li><strong>Cassandra is not sloppy</strong> for consistency levels: hints don't count toward QUORUM (only <code>CONSISTENCY ANY</code> accepts a hint as the ack). So QUORUM with 2 of 3 replicas down fails with <code>UnavailableException</code> instead of pretending.</li>
<li><strong>Multi-DC</strong>: <code>LOCAL_QUORUM</code> (quorum in the local DC, remote DCs async) is the production default; <code>EACH_QUORUM</code> pays cross-region latency on every write.</li>
</ul>
<pre>cqlsh&gt; CONSISTENCY LOCAL_QUORUM;
cqlsh&gt; TRACING ON;
cqlsh&gt; SELECT * FROM shop.carts WHERE user_id = 42;
 ... Sending READ message to /10.0.2.14   (full data)
 ... Sending READ message to /10.0.2.31   (digest)
 ... Digest mismatch: Mismatch for key ... -&gt; read repair to /10.0.2.31</pre>`,
        he: `<p>עם N=3, ה-coordinator שולח כל write לכל 3 ה-replicas של ה-key ומחזיר ack ללקוח אחרי ש-W ענו; read שואל R replicas (ב-Cassandra: קריאה מלאה אחת ועוד קריאות digest) ומחזיר את החדש ביותר. <code>R + W &gt; N</code> גורם לקבוצות הקריאה והכתיבה לחפוף (db-cap ו-staff-consensus-consistency מסבירים למה זה לבד לא linearizable). מה גורם לזה לעבוד בזמן כשל:</p>
<ul>
<li><strong>Hinted handoff</strong>: אם replica C למטה, ה-coordinator שומר <em>hint</em> ("ה-write הזה שייך ל-C") ומשדר אותו מחדש כשה-gossip מדווח ש-C חזר. Cassandra שומר hints למשך <code>max_hint_window</code> (ברירת מחדל 3 שעות); node שלמטה יותר זמן לא מקבל hints וחייב repair.</li>
<li><strong>Sloppy quorum</strong> (Dynamo, Riak): אם ה-replicas הקבועות של ה-key לא זמינות, כותבים ל-<em>nodes הבריאים הבאים על הטבעת</em> וסופרים אותם ל-W. ה-writes נשארים זמינים בזמן partition, אבל <code>R + W &gt; N</code> כבר לא מבטיח חפיפה: ה-read עלול להגיע ל-replicas הקבועות שמעולם לא ראו את ה-write. Riak חושף <code>PW</code> ו-<code>PR</code> כדי לדרוש replicas <em>ראשיות</em>.</li>
<li><strong>Cassandra לא sloppy</strong> מבחינת consistency levels: hints לא נספרים ל-QUORUM (רק <code>CONSISTENCY ANY</code> מקבל hint בתור ack). אז QUORUM כש-2 מתוך 3 replicas למטה נכשל עם <code>UnavailableException</code> במקום להעמיד פנים.</li>
<li><strong>Multi-DC</strong>: <code>LOCAL_QUORUM</code> (quorum ב-DC המקומי, DCs מרוחקים אסינכרוניים) הוא ברירת המחדל בפרודקשן; <code>EACH_QUORUM</code> משלם latency בין regions על כל write.</li>
</ul>
<pre>cqlsh&gt; CONSISTENCY LOCAL_QUORUM;
cqlsh&gt; TRACING ON;
cqlsh&gt; SELECT * FROM shop.carts WHERE user_id = 42;
 ... Sending READ message to /10.0.2.14   (full data)
 ... Sending READ message to /10.0.2.31   (digest)
 ... Digest mismatch: Mismatch for key ... -&gt; read repair to /10.0.2.31</pre>`
      }
    },
    {
      h: { en: "Healing divergence: read repair, Merkle-tree anti-entropy, gossip and phi-accrual", he: "ריפוי פערים: read repair, anti-entropy עם Merkle trees, gossip ו-phi-accrual" },
      body: {
        en: `<p>Replicas in a leaderless store drift (dropped hints, a node down for 6 hours, a write that reached only 1 of 3). Three mechanisms bring them back:</p>
<ol>
<li><strong>Read repair</strong>: on a read at CL &gt; ONE, a digest mismatch triggers a <em>blocking</em> repair of the stale replicas before answering. It fixes only data that is read. (Cassandra 4.0 removed the old probabilistic <code>read_repair_chance</code> background repairs.)</li>
<li><strong>Anti-entropy repair</strong>: replicas build a <strong>Merkle tree</strong> over a token range (hashes of hashes) and compare top-down, streaming only the leaf ranges that differ.
${REPL_MERKLE}
Run <code>nodetool repair</code> on every node <strong>at least once per <code>gc_grace_seconds</code></strong> (default 864000 = 10 days). Otherwise a replica that missed a delete still has the old value after the tombstone is purged elsewhere, and repair <em>resurrects</em> the deleted row ("zombie data"). Tools like Cassandra Reaper schedule it.</li>
<li><strong>Hinted handoff</strong> (previous section) covers short outages cheaply.</li>
</ol>
<p><strong>Membership and failure detection.</strong> Cassandra nodes <strong>gossip</strong> every second with a few random peers, exchanging versioned heartbeat state; news reaches all nodes in O(log n) rounds with no central registry. Whether a peer is "down" is decided by a <strong>phi-accrual failure detector</strong>: instead of a fixed timeout, it tracks the distribution of heartbeat inter-arrival times and outputs <code>φ = -log10(P(a heartbeat arrives later than now))</code>. φ = 1 means ~10% chance the peer is actually alive, φ = 8 (Cassandra's default <code>phi_convict_threshold</code>) means about 1 in 10^8 under the model. On noisy cloud networks people raise it to 10-12 to stop flapping.</p>`,
        he: `<p>Replicas ב-store בלי leader נסחפות (hints שנזרקו, node שהיה למטה 6 שעות, write שהגיע רק ל-1 מתוך 3). שלושה מנגנונים מחזירים אותן:</p>
<ol>
<li><strong>Read repair</strong>: בקריאה ב-CL גבוה מ-ONE, אי-התאמה ב-digest מפעילה תיקון <em>חוסם</em> של ה-replicas הישנות לפני התשובה. זה מתקן רק דאטה שנקרא. (Cassandra 4.0 הסיר את תיקוני הרקע ההסתברותיים הישנים של <code>read_repair_chance</code>.)</li>
<li><strong>Anti-entropy repair</strong>: ה-replicas בונות <strong>Merkle tree</strong> על טווח tokens (hashes של hashes) ומשוות מלמעלה למטה, ומשדרות רק את טווחי העלים ששונים.
${REPL_MERKLE}
מריצים <code>nodetool repair</code> על כל node <strong>לפחות פעם ב-<code>gc_grace_seconds</code></strong> (ברירת מחדל 864000, כלומר 10 ימים). אחרת replica שפספסה מחיקה עדיין מחזיקה את הערך הישן אחרי שה-tombstone נוקה במקומות אחרים, וה-repair <em>מחייה</em> את השורה שנמחקה ("zombie data"). כלים כמו Cassandra Reaper מתזמנים את זה.</li>
<li><strong>Hinted handoff</strong> (הסעיף הקודם) מכסה השבתות קצרות בזול.</li>
</ol>
<p><strong>חברות ב-cluster וזיהוי כשלים.</strong> ה-nodes של Cassandra עושים <strong>gossip</strong> כל שנייה עם כמה peers אקראיים ומחליפים מצב heartbeat עם גרסאות; חדשות מגיעות לכל ה-nodes ב-O(log n) סבבים בלי registry מרכזי. ההחלטה אם peer "למטה" מתקבלת בעזרת גלאי כשלים מסוג <strong>phi-accrual</strong>: במקום timeout קבוע, הוא עוקב אחרי התפלגות הזמנים בין heartbeats ומוציא <code>φ = -log10(P(a heartbeat arrives later than now))</code>. φ = 1 אומר בערך 10% סיכוי שה-peer בעצם חי, ו-φ = 8 (ברירת המחדל של <code>phi_convict_threshold</code> ב-Cassandra) אומר בערך 1 ל-10^8 לפי המודל. ברשתות ענן רועשות מעלים אותו ל-10-12 כדי לעצור flapping.</p>`
      }
    },
    {
      h: { en: "Session guarantees on replicas, and who uses what", he: "הבטחות session על replicas, ומי משתמש במה" },
      body: {
        en: `<p>Most apps run single-leader with async replicas and still need users not to see time go backwards. The tricks, cheapest first:</p>
<ul>
<li><strong>Read-your-writes, by time</strong>: after a user writes, route <em>their</em> reads to the leader for a window larger than p99 lag (store <code>last_write_at</code> in the session; e.g. 5 s).</li>
<li><strong>Read-your-writes, by position</strong>: return the commit position to the client and make the replica prove it caught up. Postgres: <code>SELECT pg_current_wal_lsn()</code> after commit; on the replica, serve only if <code>pg_last_wal_replay_lsn() &gt;= :token</code>, else wait a few ms or go to the primary. MongoDB does this natively with causally consistent sessions (<code>afterClusterTime</code>); Cosmos DB's Session level passes a session token.</li>
<li><strong>Monotonic reads</strong>: pin each user to one replica (<code>hash(user_id) % replicas</code>) so successive reads never hit a replica that's further behind. Keep the token fallback for when that replica dies.</li>
<li><strong>Consistent prefix</strong>: put causally related writes (a question and its answers) in the same partition so they replicate in order.</li>
</ul>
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
</table>`,
        he: `<p>רוב האפליקציות רצות single-leader עם replicas אסינכרוניות, ועדיין צריכות שמשתמשים לא יראו את הזמן הולך אחורה. הטריקים, מהזול ליקר:</p>
<ul>
<li><strong>Read-your-writes לפי זמן</strong>: אחרי שמשתמש כותב, מנתבים את ה-reads <em>שלו</em> ל-leader לחלון שגדול מ-p99 של ה-lag (שומרים <code>last_write_at</code> ב-session; למשל 5 שניות).</li>
<li><strong>Read-your-writes לפי מיקום</strong>: מחזירים ללקוח את מיקום ה-commit ומחייבים את ה-replica להוכיח שהיא הדביקה. ב-Postgres: <code>SELECT pg_current_wal_lsn()</code> אחרי ה-commit; על ה-replica, מגישים רק אם <code>pg_last_wal_replay_lsn() &gt;= :token</code>, אחרת מחכים כמה ms או הולכים ל-primary. ב-MongoDB יש לזה תמיכה מובנית ב-sessions עם causal consistency (<code>afterClusterTime</code>); רמת Session ב-Cosmos DB מעבירה session token.</li>
<li><strong>Monotonic reads</strong>: מצמידים כל משתמש ל-replica אחת (<code>hash(user_id) % replicas</code>), כך ש-reads עוקבים לא יגיעו ל-replica שמפגרת יותר. משאירים את ה-token כגיבוי למקרה שה-replica הזו נופלת.</li>
<li><strong>Consistent prefix</strong>: שמים writes שקשורים סיבתית (שאלה והתשובות שלה) באותו partition, כדי שישוכפלו לפי הסדר.</li>
</ul>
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
</table>`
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
<tr><td>6</td><td>1.2 km × 0.61 km</td><td>Nearby drivers / stores within ~1 km</td></tr>
<tr><td>7</td><td>153 m × 153 m</td><td>Street-level, pickup points</td></tr>
<tr><td>8</td><td>38 m × 19 m</td><td>Building</td></tr>
<tr><td>9</td><td>4.8 m × 4.8 m</td><td>Parking spot</td></tr>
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
  analogy: {
    en: "Finding the nearest pharmacy with a phone book sorted by street name is hopeless. So the city is cut into numbered squares on a map grid, and the book is sorted by square number: you look up your square and the 8 around it, then measure. Geohash uses rectangles that halve again and again, H3 uses hexagons like a honeycomb so every neighbor is equally far, and a quadtree draws smaller squares only where shops are crowded.",
    he: "למצוא את בית המרקחת הכי קרוב עם ספר טלפונים שממוין לפי שם רחוב זה חסר סיכוי. אז מחלקים את העיר לריבועים ממוספרים על רשת במפה, וממיינים את הספר לפי מספר הריבוע: מחפשים את הריבוע שלך ואת 8 שמסביבו, ואז מודדים. Geohash משתמש במלבנים שמתחלקים לחצי שוב ושוב, H3 משתמש במשושים כמו כוורת כך שכל שכן נמצא באותו מרחק, ו-quadtree מצייר ריבועים קטנים יותר רק איפה שיש צפיפות של חנויות."
  },
  sections: [
    {
      h: { en: "Why a normal index fails, and space-filling curves", he: "למה אינדקס רגיל נכשל, ו-space-filling curves" },
      body: {
        en: `<p>An index on <code>(lat, lng)</code> narrows by latitude only: "lat between 32.07 and 32.10" still returns a stripe around the whole planet, then filters by longitude row by row. Two separate indexes and a bitmap AND helps a bit, but the real fix is to map 2-D to 1-D so that <strong>points close in space get close keys</strong>:</p>
<ul>
<li><strong>Z-order (Morton) curve</strong>: interleave the bits of longitude and latitude. Geohash is exactly this, printed in base32. Prefix = containing rectangle.</li>
<li><strong>Hilbert curve</strong>: better locality (no long jumps between adjacent cells). Google S2 uses it on the six faces of a cube projected onto the sphere.</li>
<li><strong>Hierarchical hexagons</strong> (H3): not a curve; each cell has 6 equidistant neighbors and a 64-bit id with the resolution encoded.</li>
<li><strong>Trees</strong>: quadtree (split a square into 4 when it holds too many points), R-tree (bounding boxes; Postgres implements it on GiST), BKD tree (Lucene/Elasticsearch <code>geo_point</code>).</li>
</ul>
<p>All of them share the rule: <strong>cells give candidates, geometry gives truth</strong>. After fetching cells you compute real distance (haversine or the database's spheroid distance) and drop the corners outside the radius.</p>`,
        he: `<p>אינדקס על <code>(lat, lng)</code> מצמצם רק לפי קו רוחב: "lat בין 32.07 ל-32.10" עדיין מחזיר רצועה סביב כל כדור הארץ, ואז מסנן לפי קו אורך שורה אחרי שורה. שני אינדקסים נפרדים עם bitmap AND עוזרים קצת, אבל התיקון האמיתי הוא למפות דו-ממד לחד-ממד כך ש<strong>נקודות קרובות במרחב יקבלו מפתחות קרובים</strong>:</p>
<ul>
<li><strong>עקומת Z-order (Morton)</strong>: משלבים לסירוגין את הביטים של קו האורך וקו הרוחב. Geohash הוא בדיוק זה, מודפס ב-base32. ה-prefix הוא המלבן שמכיל את הנקודה.</li>
<li><strong>עקומת Hilbert</strong>: מקומיות טובה יותר (בלי קפיצות ארוכות בין תאים סמוכים). S2 של Google משתמש בה על ששת הפאות של קובייה שמוטלת על הכדור.</li>
<li><strong>משושים היררכיים</strong> (H3): לא עקומה; לכל תא יש 6 שכנים באותו מרחק ומזהה של 64 ביט שה-resolution מקודד בו.</li>
<li><strong>עצים</strong>: quadtree (מפצלים ריבוע ל-4 כשיש בו יותר מדי נקודות), R-tree (מלבנים חוסמים; Postgres מממש אותו מעל GiST), BKD tree (<code>geo_point</code> ב-Lucene וב-Elasticsearch).</li>
</ul>
<p>לכולם אותו כלל: <strong>התאים נותנים מועמדים, הגיאומטריה נותנת אמת</strong>. אחרי ששולפים את התאים מחשבים מרחק אמיתי (haversine או מרחק הספרואיד של ה-DB) וזורקים את הפינות שמחוץ לרדיוס.</p>`
      }
    },
    {
      h: { en: "Geohash: precision and the edge problem", he: "Geohash: רמת דיוק ובעיית הקצה" },
      body: {
        en: `${GEO_PRECISION}
<p>Longitude cells shrink with cos(latitude): at Tel Aviv (32°N) a 6-char cell is about 1.04 km × 0.61 km. Rule of thumb: <strong>pick the precision whose cell is at least the search radius</strong>, then query the center cell plus its 8 neighbors, so any point within the radius is guaranteed to be in one of the 9.</p>
<p><strong>The edge problem</strong>, with real numbers: Tel Aviv center (32.0853, 34.7818) is <code>sv8wx2</code>; a point 590 m south (32.0800, 34.7818) is <code>sv8wrr</code>. They share only 4 characters, so "same 6-char prefix" would miss a neighbor 600 m away, while two points 1 km apart in the same cell match. That's why the query is always 9 cells, never "same prefix". Worse cases exist at the equator and the antimeridian, where neighbors share no prefix at all.</p>
<pre>python3 - &lt;&lt;'EOF'
import geohash2 as g                    # pip install geohash2
print(g.encode(32.0853, 34.7818, 6))    # sv8wx2
print(g.encode(32.0800, 34.7818, 6))    # sv8wrr   590 m away, different cell
EOF</pre>
<p>Geohash is attractive because it's just a string: a <code>LIKE 'sv8w%'</code> or a range scan works on any KV store or B-tree, and it makes a natural <strong>shard key prefix</strong> (4 chars ≈ a city district). Its weaknesses: rectangles distort with latitude, neighbors have unequal distances (diagonals are farther), and fixed precision is wrong for both Manhattan and the Negev at the same time.</p>`,
        he: `${GEO_PRECISION}
<p>תאים בציר קו האורך מתכווצים לפי cos(latitude): בתל אביב (קו רוחב 32 צפון) תא של 6 תווים הוא בערך 1.04 על 0.61 ק"מ. כלל אצבע: <strong>בוחרים את רמת הדיוק שהתא שלה לפחות בגודל רדיוס החיפוש</strong>, ואז שואלים על התא המרכזי ועוד 8 השכנים שלו, כך שכל נקודה בתוך הרדיוס מובטחת באחד מ-9 התאים.</p>
<p><strong>בעיית הקצה</strong>, עם מספרים אמיתיים: מרכז תל אביב (32.0853, 34.7818) הוא <code>sv8wx2</code>; נקודה 590 מטר דרומה (32.0800, 34.7818) היא <code>sv8wrr</code>. הן חולקות רק 4 תווים, אז "אותו prefix של 6 תווים" יפספס שכן במרחק 600 מטר, בזמן ששתי נקודות במרחק קילומטר באותו תא כן יתאימו. בגלל זה ה-query הוא תמיד 9 תאים, אף פעם לא "אותו prefix". יש מקרים גרועים יותר בקו המשווה ובקו התאריך, שם שכנים לא חולקים prefix בכלל.</p>
<pre>python3 - &lt;&lt;'EOF'
import geohash2 as g                    # pip install geohash2
print(g.encode(32.0853, 34.7818, 6))    # sv8wx2
print(g.encode(32.0800, 34.7818, 6))    # sv8wrr   590 m away, different cell
EOF</pre>
<p>Geohash מושך כי הוא סתם מחרוזת: <code>LIKE 'sv8w%'</code> או range scan עובדים על כל KV store או B-tree, והוא <strong>prefix טבעי ל-shard key</strong> (4 תווים זה בערך רובע בעיר). החולשות: המלבנים מתעוותים לפי קו הרוחב, המרחקים לשכנים לא שווים (האלכסונים רחוקים יותר), ורמת דיוק קבועה לא מתאימה גם למנהטן וגם לנגב באותו זמן.</p>`
      }
    },
    {
      h: { en: "Quadtrees, S2 and H3", he: "Quadtrees, S2 ו-H3" },
      body: {
        en: `<table>
<tr><th></th><th>Quadtree</th><th>Google S2</th><th>Uber H3</th></tr>
<tr><td>Cell shape</td><td>Squares, adaptive depth</td><td>Quadrilaterals on a cube projected to the sphere</td><td>Hexagons (+12 pentagons per resolution)</td></tr>
<tr><td>Levels</td><td>Split when a node exceeds K points (e.g. 100)</td><td>31 levels (0-30); level 30 ≈ 1 cm²</td><td>16 resolutions (0-15); res 0 = 122 cells</td></tr>
<tr><td>Ids</td><td>Path in the tree (in memory)</td><td>64-bit cell id, Hilbert order: a range of ids = a region</td><td>64-bit index; parent has ~7 children (not exact containment)</td></tr>
<tr><td>Sizes to remember</td><td>Depends on density</td><td>Level 12 ≈ 5 km², level 16 ≈ 0.02 km²</td><td>Res 7 ≈ 5.2 km², res 8 ≈ 0.74 km² (edge ~530 m), res 9 ≈ 0.1 km²</td></tr>
<tr><td>Strength</td><td>Dense areas get small cells automatically</td><td>Region covering: a circle or polygon becomes a few id ranges to scan</td><td>Equidistant neighbors, k-rings, great for aggregation (supply, demand, surge)</td></tr>
<tr><td>Used by</td><td>In-memory proximity services, game engines</td><td>Google Maps, MongoDB <code>2dsphere</code>, CockroachDB spatial indexes, BigQuery GIS</td><td>Uber (surge, dispatch), many mobility and delivery platforms, Databricks/Snowflake H3 functions</td></tr>
</table>
<pre>import h3                                   # h3-py v4 API names
cell = h3.latlng_to_cell(32.0853, 34.7818, 8)   # 15-hex-digit id, e.g. '88...' (res 8)
ring = h3.grid_disk(cell, 1)                     # cell + 6 neighbors = 7 cells
parent = h3.cell_to_parent(cell, 6)              # coarser cell, for sharding / rollups
# supply/demand per hexagon -&gt; surge multiplier; drivers indexed by res-8 cell</pre>
<p><strong>Quadtree in a proximity service</strong>: build it in memory from all businesses (200M points ≈ a few GB), each leaf holding ≤ 100 points, so central London is 15+ levels deep and the Atlantic is one node. Rebuild nightly or apply changes incrementally; replicate the read-only tree to many servers. It's ideal for static-ish points (restaurants), awkward for points that move every few seconds.</p>`,
        he: `<table>
<tr><th></th><th>Quadtree</th><th>Google S2</th><th>Uber H3</th></tr>
<tr><td>צורת התא</td><td>ריבועים, עומק אדפטיבי</td><td>מרובעים על קובייה שמוטלת על הכדור</td><td>משושים (ועוד 12 מחומשים בכל resolution)</td></tr>
<tr><td>רמות</td><td>מפצלים כש-node עובר K נקודות (למשל 100)</td><td>31 רמות (0-30); רמה 30 היא בערך 1 סמ"ר</td><td>16 רזולוציות (0-15); ב-res 0 יש 122 תאים</td></tr>
<tr><td>מזהים</td><td>מסלול בעץ (בזיכרון)</td><td>Cell id של 64 ביט בסדר Hilbert: טווח של מזהים = אזור</td><td>אינדקס של 64 ביט; להורה יש בערך 7 ילדים (לא הכלה מדויקת)</td></tr>
<tr><td>גדלים לזכור</td><td>תלוי בצפיפות</td><td>רמה 12 בערך 5 קמ"ר, רמה 16 בערך 0.02 קמ"ר</td><td>Res 7 בערך 5.2 קמ"ר, res 8 בערך 0.74 קמ"ר (צלע של כ-530 מטר), res 9 בערך 0.1 קמ"ר</td></tr>
<tr><td>חוזקה</td><td>אזורים צפופים מקבלים תאים קטנים אוטומטית</td><td>Region covering: עיגול או פוליגון הופכים לכמה טווחי מזהים לסריקה</td><td>שכנים במרחק שווה, k-rings, מעולה לאגרגציה (היצע, ביקוש, surge)</td></tr>
<tr><td>בשימוש ב-</td><td>שירותי proximity בזיכרון, מנועי משחק</td><td>Google Maps, <code>2dsphere</code> ב-MongoDB, אינדקסים מרחביים ב-CockroachDB, BigQuery GIS</td><td>Uber (surge, dispatch), הרבה פלטפורמות תחבורה ומשלוחים, פונקציות H3 ב-Databricks וב-Snowflake</td></tr>
</table>
<pre>import h3                                   # h3-py v4 API names
cell = h3.latlng_to_cell(32.0853, 34.7818, 8)   # 15-hex-digit id, e.g. '88...' (res 8)
ring = h3.grid_disk(cell, 1)                     # cell + 6 neighbors = 7 cells
parent = h3.cell_to_parent(cell, 6)              # coarser cell, for sharding / rollups
# supply/demand per hexagon -&gt; surge multiplier; drivers indexed by res-8 cell</pre>
<p><strong>Quadtree בשירות proximity</strong>: בונים אותו בזיכרון מכל העסקים (200 מיליון נקודות זה כמה GB), כל עלה מחזיק עד 100 נקודות, כך שמרכז לונדון בעומק של 15 רמות ומעלה, והאוקיינוס האטלנטי הוא node אחד. בונים מחדש כל לילה או מחילים שינויים בהדרגה; משכפלים את העץ (לקריאה בלבד) להרבה שרתים. זה אידיאלי לנקודות כמעט סטטיות (מסעדות), ומסורבל לנקודות שזזות כל כמה שניות.</p>`
      }
    },
    {
      h: { en: "The databases: PostGIS, Redis GEO, Elasticsearch", he: "ה-DBs: PostGIS, Redis GEO, Elasticsearch" },
      body: {
        en: `<p><strong>PostGIS</strong> is the default when the points live in Postgres anyway: a <code>geography</code> column, a GiST index (an R-tree over bounding boxes), <code>ST_DWithin</code> for the radius filter and the <code>&lt;-&gt;</code> operator for index-assisted nearest-neighbor ordering.</p>
${GEO_PG}
<p><strong>Redis GEO</strong> is the default for <em>moving</em> objects: it's a sorted set, so an update is an O(log n) <code>GEOADD</code> that overwrites the member's position. Distances assume a perfect sphere, so expect up to ~0.5% error.</p>
${GEO_REDIS}
<p><strong>Elasticsearch / OpenSearch</strong> is the default when geo is one filter among text, facets and ranking ("vegan cafés open now within 1.5 km, ranked by rating"). <code>geo_point</code> is indexed in BKD trees; <code>geotile_grid</code>/<code>geohash_grid</code> aggregations power map heatmaps.</p>
${GEO_ES}`,
        he: `<p><strong>PostGIS</strong> הוא ברירת המחדל כשהנקודות ממילא יושבות ב-Postgres: עמודת <code>geography</code>, אינדקס GiST (R-tree על מלבנים חוסמים), <code>ST_DWithin</code> לסינון לפי רדיוס, והאופרטור <code>&lt;-&gt;</code> למיון שכנים קרובים בעזרת האינדקס.</p>
${GEO_PG}
<p><strong>Redis GEO</strong> הוא ברירת המחדל לאובייקטים <em>זזים</em>: זה sorted set, אז עדכון הוא <code>GEOADD</code> ב-O(log n) שדורס את המיקום של ה-member. המרחקים מניחים כדור מושלם, אז צפויה שגיאה של עד כ-0.5%.</p>
${GEO_REDIS}
<p><strong>Elasticsearch / OpenSearch</strong> הוא ברירת המחדל כשהגיאוגרפיה היא פילטר אחד בין טקסט, facets ודירוג ("בתי קפה טבעוניים שפתוחים עכשיו ברדיוס 1.5 ק"מ, לפי דירוג"). <code>geo_point</code> מאונדקס ב-BKD trees; אגרגציות <code>geotile_grid</code> ו-<code>geohash_grid</code> מפעילות מפות חום.</p>
${GEO_ES}`
      }
    },
    {
      h: { en: "Nearest driver at scale: query shape, hot cells, update rate", he: "הנהג הקרוב בסקייל: צורת ה-query, תאים חמים, קצב עדכונים" },
      body: {
        en: `<p><strong>Query shape</strong> (the same one the sd-proximity-service design case uses): rider at P ⇒ cell of P at a resolution near the search radius ⇒ that cell + neighbors (9 geohash cells or an H3 k-ring) ⇒ candidates ⇒ filter by exact distance and freshness (seen &lt; 10 s ago) ⇒ rank by <strong>ETA from the routing engine</strong>, not straight-line distance (a driver 300 m away across a highway is 8 minutes away). If fewer than K candidates, widen: k-ring 2, then 3, with a cap.</p>
<p><strong>Update rate</strong>: 1M online drivers × 1 ping / 4 s = <strong>250k writes/s</strong>, about 100 bytes each ≈ 25 MB/s. Only the latest position matters for matching, so:</p>
<ul>
<li>Keep the live index in memory (Redis GEO or a custom service) and overwrite; don't INSERT every ping into Postgres (250k inserts/s + GiST maintenance + vacuum is a cluster, not a table).</li>
<li>Shard by city or a coarse cell (geohash 4 / H3 res 4-5) so a query touches 1 shard, rarely 2 at a border.</li>
<li>Send pings to Kafka as well; trip history, ETA training and fraud go to cheap storage asynchronously.</li>
<li>When a driver crosses a cell boundary in a cell-keyed layout, it's remove-from-old + add-to-new; keep <code>driver_id → current_cell</code> to know where to remove from.</li>
</ul>
<p><strong>Hot cells</strong>: at 18:00, a few central cells hold 20k drivers and receive most queries. Mitigations: finer cells where dense (quadtree split, or H3 res 9 in the center, res 7 in suburbs); replicate hot shards for reads; cap the candidate set (return the first 50 by distance, not all 3,000 in the ring); cache "drivers near cell X" for 1-2 s, since thousands of riders in the same cell ask the same question.</p>
<blockquote>💡 Real world: dispatch systems usually don't pick "the nearest" greedily per request. They batch requests for 1-2 seconds per area and solve a matching (minimize total ETA), which is another reason the live index lives in memory next to the matcher.</blockquote>`,
        he: `<p><strong>צורת ה-query</strong> (אותה צורה שבה משתמש תרגיל העיצוב sd-proximity-service): נוסע בנקודה P ⇐ התא של P ברזולוציה שקרובה לרדיוס החיפוש ⇐ התא הזה ועוד השכנים (9 תאי geohash או k-ring של H3) ⇐ מועמדים ⇐ סינון לפי מרחק מדויק ורעננות (נראה לפני פחות מ-10 שניות) ⇐ דירוג לפי <strong>ETA ממנוע הניווט</strong>, לא לפי מרחק אווירי (נהג במרחק 300 מטר מעבר לכביש מהיר נמצא 8 דקות ממך). אם יש פחות מ-K מועמדים, מרחיבים: k-ring של 2, אחר כך 3, עם תקרה.</p>
<p><strong>קצב עדכונים</strong>: מיליון נהגים מחוברים כפול ping אחד כל 4 שניות זה <strong>250k writes בשנייה</strong>, בערך 100 בתים כל אחד, כלומר כ-25 MB/s. רק המיקום האחרון חשוב להתאמה, אז:</p>
<ul>
<li>מחזיקים את האינדקס החי בזיכרון (Redis GEO או שירות ייעודי) ודורסים; לא עושים INSERT לכל ping ב-Postgres (250k inserts בשנייה, ועוד תחזוקת GiST ו-vacuum, זה cluster ולא טבלה).</li>
<li>עושים sharding לפי עיר או תא גס (geohash של 4 תווים או H3 ברזולוציה 4-5), כך ש-query נוגע ב-shard אחד, ולעיתים רחוקות בשניים כשנמצאים על הגבול.</li>
<li>שולחים את ה-pings גם ל-Kafka; היסטוריית נסיעות, אימון ETA ו-fraud הולכים לאחסון זול באופן אסינכרוני.</li>
<li>כשנהג חוצה גבול תא במבנה שממופתח לפי תא, זה הסרה מהישן והוספה לחדש; שומרים מיפוי של <code>driver_id → current_cell</code> כדי לדעת מאיפה להסיר.</li>
</ul>
<p><strong>תאים חמים</strong>: בשש בערב, כמה תאים במרכז מחזיקים 20 אלף נהגים ומקבלים את רוב ה-queries. פתרונות: תאים קטנים יותר איפה שצפוף (פיצול quadtree, או H3 ברזולוציה 9 במרכז ו-7 בפרברים); replicas לקריאה ל-shards חמים; תקרה על מספר המועמדים (מחזירים את 50 הראשונים לפי מרחק, לא את כל ה-3,000 בטבעת); cache של "נהגים ליד תא X" ל-1-2 שניות, כי אלפי נוסעים באותו תא שואלים את אותה שאלה.</p>
<blockquote>💡 מהשטח: מערכות dispatch בדרך כלל לא בוחרות "את הקרוב ביותר" בחמדנות לכל בקשה. הן אוספות בקשות ל-1-2 שניות בכל אזור ופותרות בעיית התאמה (מינימום ETA כולל), וזו עוד סיבה שהאינדקס החי יושב בזיכרון ליד ה-matcher.</blockquote>`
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
      q: { en: "You search a 1 km radius with geohash cells. Which approach is correct?", he: "מחפשים ברדיוס 1 ק\"מ עם תאי geohash. איזו גישה נכונה?" },
      options: [
        { en: "Precision 9 and only the rider's cell", he: "דיוק 9 ורק התא של הנוסע" },
        { en: "Precision 6 (≈1.2 × 0.6 km), the center cell plus its 8 neighbors, then filter by exact distance", he: "דיוק 6 (בערך 1.2 על 0.6 ק\"מ), התא המרכזי ועוד 8 שכנים, ואז סינון לפי מרחק מדויק" },
        { en: "Precision 3 and return everything in the cell", he: "דיוק 3 ולהחזיר את כל מה שבתא" },
        { en: "All points sharing the same 6-char prefix", he: "כל הנקודות שחולקות את אותו prefix של 6 תווים" }
      ],
      answer: 1,
      explain: { en: "Pick a cell size near the radius, include neighbors to handle boundaries, and use geometry for the final answer. In practice at 32°N a 6-char cell is ~1.04 km wide; for a strict 1 km radius some designs go one level coarser to be safe.", he: "בוחרים גודל תא קרוב לרדיוס, כוללים שכנים כדי לטפל בגבולות, ומשתמשים בגיאומטריה לתשובה הסופית. בפועל בקו רוחב 32 תא של 6 תווים ברוחב של בערך 1.04 ק\"מ; לרדיוס קשיח של 1 ק\"מ יש עיצובים שיורדים רמה אחת לתא גס יותר ליתר ביטחון." }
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
<tr><td>S3 / object storage GET, first byte</td><td>~10-50 ms (Express One Zone: single-digit ms)</td><td>Never in a per-request hot path without a cache</td></tr>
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
  analogy: {
    en: "A building inspector doesn't re-describe the house you just showed her. She walks straight to the places that fail: the load-bearing beam above the garage, the wiring behind the kitchen, the one staircase that's the only exit. The candidate who does that inspection himself, before being asked, is the one who gets the senior title.",
    he: "מפקחת בנייה לא מתארת מחדש את הבית שהראית לה. היא הולכת ישר למקומות שנשברים: הקורה הנושאת מעל החניה, החשמל מאחורי המטבח, חדר המדרגות שהוא היציאה היחידה. המועמד שעושה את הבדיקה הזו בעצמו, לפני שמבקשים, הוא זה שמקבל את התואר senior."
  },
  sections: [
    {
      h: { en: "The shape of the hour, and who drives", he: "המבנה של השעה, ומי מוביל" },
      body: {
        en: `<table>
<tr><th>Minutes (of ~45-50)</th><th>Phase</th><th>Done when</th></tr>
<tr><td>0-8</td><td>Requirements and scope</td><td>Functional list, non-functionals with numbers, explicit out-of-scope</td></tr>
<tr><td>8-13</td><td>Estimates</td><td>Peak QPS read/write, storage per year, the one number that will hurt (see pr-sizing)</td></tr>
<tr><td>13-25</td><td>API, data model, high-level diagram</td><td>One request path traced end to end; every box justified</td></tr>
<tr><td>25-42</td><td><strong>Deep dives (2, sometimes 3)</strong></td><td>Each: problem with numbers ⇒ options ⇒ choice + cost ⇒ failure mode ⇒ how you'd know (metric)</td></tr>
<tr><td>42-48</td><td>Wrap-up</td><td>What you'd do next, what you'd monitor, what changes at 10x</td></tr>
</table>
<p>The common failure is running out of time in phase 3 because the diagram kept growing. Cap the high-level design at ~12 minutes and say: <em>"That's the skeleton. Let me check it against the usual bottlenecks and pick where to go deep."</em> That one sentence signals you know the second half exists. sd-patterns-catalog is your option menu for the deep dives; staff-interview-loop covers how the whole loop is scored.</p>`,
        he: `<table>
<tr><th>דקות (מתוך כ-45-50)</th><th>שלב</th><th>נגמר כש...</th></tr>
<tr><td>0-8</td><td>דרישות והיקף</td><td>רשימה פונקציונלית, דרישות לא-פונקציונליות עם מספרים, מה מחוץ להיקף במפורש</td></tr>
<tr><td>8-13</td><td>הערכות</td><td>QPS בשיא לקריאה ולכתיבה, אחסון לשנה, המספר האחד שיכאב (ראה pr-sizing)</td></tr>
<tr><td>13-25</td><td>API, מודל נתונים, דיאגרמה ברמה גבוהה</td><td>מסלול בקשה אחד עבר מקצה לקצה; לכל קופסה יש הצדקה</td></tr>
<tr><td>25-42</td><td><strong>Deep dives (שניים, לפעמים שלושה)</strong></td><td>בכל אחד: בעיה עם מספרים ⇐ אפשרויות ⇐ בחירה ומחיר ⇐ אופן הכשל ⇐ איך תדע (מטריקה)</td></tr>
<tr><td>42-48</td><td>סיכום</td><td>מה היית עושה הלאה, מה היית מנטר, מה משתנה ב-10x</td></tr>
</table>
<p>הכישלון הנפוץ הוא להיגמר מזמן בשלב 3 כי הדיאגרמה המשיכה לגדול. תגביל את ה-HLD לכ-12 דקות ותגיד: <em>"זה השלד. אני רוצה לבדוק אותו מול צווארי הבקבוק הרגילים ולבחור איפה לצלול."</em> המשפט הזה לבד מראה שאתה יודע שיש חצי שני. sd-patterns-catalog הוא תפריט האפשרויות שלך ל-deep dives; staff-interview-loop מכסה איך כל התהליך מנוקד.</p>`
      }
    },
    {
      h: { en: "The bottleneck checklist", he: "ה-checklist של צווארי בקבוק" },
      body: {
        en: `<p>Run it silently against your diagram and numbers, then say out loud the 3-4 items that apply. Mnemonic: <strong>HOT FANS HERD SPOFs, CONSISTENTLY GROWING GLOBALLY</strong>.</p>
<table>
<tr><th>Check</th><th>Question to ask yourself</th><th>Typical fix</th></tr>
<tr><td><strong>Hot keys / partitions</strong></td><td>What happens when one key gets 100x the average (a celebrity, a flash sale SKU, a viral post)?</td><td>Key splitting, sharded counters, local cache, request coalescing (sd-counters-and-hot-keys)</td></tr>
<tr><td><strong>Fan-out</strong></td><td>Does one write turn into N writes (feed), or one read into N reads (scatter-gather)?</td><td>Hybrid push/pull, cap N, precompute, async workers</td></tr>
<tr><td><strong>Thundering herd</strong></td><td>What happens when a cache key expires, a node restarts, or 1M clients reconnect at once?</td><td>Jittered TTLs, singleflight, backoff with jitter, admission control, warm-up</td></tr>
<tr><td><strong>Single points of failure</strong></td><td>Which box, if it dies, stops everything? (primary DB, a coordinator, one region, the config service, DNS)</td><td>Replicas + automated failover, static stability, cells</td></tr>
<tr><td><strong>Consistency per feature</strong></td><td>Which features need strong consistency (money, inventory, uniqueness) and which tolerate seconds of staleness (counts, feeds)?</td><td>Strong path for the few, eventual + idempotency for the many (pr-cap-pacelc)</td></tr>
<tr><td><strong>Data growth</strong></td><td>Size after 3-5 years? Biggest table? Index fits in RAM?</td><td>Partitioning, TTL/retention, tiering to object storage, archival</td></tr>
<tr><td><strong>Multi-region</strong></td><td>Region down: what's the RPO/RTO? Where do users far away get latency?</td><td>Active-passive with known RPO, home region per entity, edge caching</td></tr>
<tr><td><em>Bonus: write path and abuse</em></td><td>Did I design the writes as carefully as the reads? What does a bot do to this?</td><td>Queue + backpressure, rate limits, idempotency keys</td></tr>
</table>`,
        he: `<p>מריצים אותה בשקט מול הדיאגרמה והמספרים, ואז אומרים בקול את 3-4 הסעיפים שרלוונטיים. Mnemonic באנגלית: <strong>HOT FANS HERD SPOFs, CONSISTENTLY GROWING GLOBALLY</strong>.</p>
<table>
<tr><th>בדיקה</th><th>השאלה שאתה שואל את עצמך</th><th>תיקון טיפוסי</th></tr>
<tr><td><strong>Hot keys / partitions</strong></td><td>מה קורה כש-key אחד מקבל פי 100 מהממוצע (סלב, SKU במבצע בזק, פוסט ויראלי)?</td><td>פיצול keys, sharded counters, cache מקומי, request coalescing (sd-counters-and-hot-keys)</td></tr>
<tr><td><strong>Fan-out</strong></td><td>האם write אחד הופך ל-N writes (feed), או read אחד ל-N reads (scatter-gather)?</td><td>Push/pull היברידי, תקרה על N, חישוב מראש, workers אסינכרוניים</td></tr>
<tr><td><strong>Thundering herd</strong></td><td>מה קורה כש-key ב-cache פג, node עולה מחדש, או מיליון לקוחות מתחברים מחדש באותו רגע?</td><td>TTL עם jitter, singleflight, backoff עם jitter, admission control, חימום</td></tr>
<tr><td><strong>Single points of failure</strong></td><td>איזו קופסה, אם היא נופלת, עוצרת הכול? (DB ראשי, coordinator, region אחד, שירות הקונפיגורציה, DNS)</td><td>Replicas עם failover אוטומטי, static stability, cells</td></tr>
<tr><td><strong>עקביות לפי פיצ'ר</strong></td><td>אילו פיצ'רים צריכים עקביות חזקה (כסף, מלאי, ייחודיות), ואילו סובלים כמה שניות של נתונים ישנים (ספירות, feeds)?</td><td>מסלול עקבי למעטים, ו-eventual עם idempotency לרבים (pr-cap-pacelc)</td></tr>
<tr><td><strong>גדילת דאטה</strong></td><td>מה הגודל אחרי 3-5 שנים? מה הטבלה הכי גדולה? האינדקס נכנס ל-RAM?</td><td>Partitioning, TTL ו-retention, tiering ל-object storage, ארכוב</td></tr>
<tr><td><strong>Multi-region</strong></td><td>Region נופל: מה ה-RPO וה-RTO? איפה משתמשים רחוקים סובלים מ-latency?</td><td>Active-passive עם RPO ידוע, home region לכל entity, caching ב-edge</td></tr>
<tr><td><em>בונוס: מסלול הכתיבה וניצול לרעה</em></td><td>האם תכננתי את ה-writes באותה הקפדה כמו את ה-reads? מה bot יעשה לזה?</td><td>תור ו-backpressure, rate limits, idempotency keys</td></tr>
</table>`
      }
    },
    {
      h: { en: "Picking two deep dives and running one", he: "לבחור שני deep dives ולהריץ אחד" },
      body: {
        en: `<p><strong>Pick by three filters</strong>: (1) the component <em>unique to this problem</em> (feed ⇒ fan-out; chat ⇒ delivery, ordering and presence; payments ⇒ idempotency and consistency; maps/ride-hailing ⇒ geo index and location updates; URL shortener ⇒ id generation and the read cache); (2) the thing that <em>breaks first in your own numbers</em> (250k writes/s, a 40 TB table, a 100x hot key); (3) anything the interviewer <em>hinted at</em> ("and what if a celebrity posts?" is not small talk).</p>
<p><strong>Say it as a proposal:</strong> <em>"I see three candidates: fan-out for celebrities, the unread-count hot key, and multi-region. I'd go deep on fan-out first because it's the core of a feed and at 500M users it decides the storage design, then the counters. Do you want me to start elsewhere?"</em> You stay in control while giving the interviewer an easy redirect.</p>
<p><strong>Structure of one deep dive (5-8 minutes):</strong></p>
<ol>
<li><strong>Problem with a number</strong>: "A user with 50M followers posting means 50M timeline inserts; at 1 ms each on 100 workers that's ~8 minutes of lag."</li>
<li><strong>2-3 options</strong>: push for everyone; pull for everyone; hybrid (push for normal users, pull and merge at read time for accounts above ~100k followers).</li>
<li><strong>Choice + cost</strong>: "Hybrid. Cost: read path merges two sources and celebrity posts aren't cached in timelines, so the merge must be fast; I'd cache celebrity recent posts in Redis."</li>
<li><strong>Failure mode</strong>: "If the fan-out queue backs up, timelines are stale, not broken; we shed by skipping inactive followers (not logged in for 30 days)."</li>
<li><strong>How you'd know</strong>: "Alert on fan-out queue age p99 &gt; 60 s and on timeline read p99."</li>
</ol>`,
        he: `<p><strong>בוחרים לפי שלושה מסננים</strong>: (1) הרכיב <em>הייחודי לבעיה הזו</em> (feed ⇐ fan-out; צ'אט ⇐ מסירה, סדר ונוכחות; תשלומים ⇐ idempotency ועקביות; מפות והסעות ⇐ אינדקס גיאוגרפי ועדכוני מיקום; מקצר URL-ים ⇐ יצירת מזהים וה-cache של הקריאה); (2) הדבר ש<em>נשבר ראשון לפי המספרים שלך</em> (250k writes בשנייה, טבלה של 40 TB, hot key של פי 100); (3) כל דבר שהמראיין <em>רמז עליו</em> ("ומה אם סלב מפרסם?" זו לא שיחת חולין).</p>
<p><strong>תגיד את זה כהצעה:</strong> <em>"אני רואה שלושה מועמדים: fan-out לסלבים, ה-hot key של מונה ההודעות שלא נקראו, ו-multi-region. הייתי צולל קודם ל-fan-out, כי זה הלב של feed, וב-500 מיליון משתמשים זה מה שקובע את עיצוב האחסון, ואחר כך למונים. אתה רוצה שאתחיל ממקום אחר?"</em> אתה נשאר בשליטה ונותן למראיין דרך קלה לכוון.</p>
<p><strong>המבנה של deep dive אחד (5-8 דקות):</strong></p>
<ol>
<li><strong>בעיה עם מספר</strong>: "משתמש עם 50 מיליון עוקבים שמפרסם זה 50 מיליון הכנסות ל-timelines; ב-1 ms לכל אחת על 100 workers, זה בערך 8 דקות של פיגור."</li>
<li><strong>2-3 אפשרויות</strong>: push לכולם; pull לכולם; היברידי (push למשתמשים רגילים, ו-pull עם מיזוג בזמן הקריאה לחשבונות מעל כ-100 אלף עוקבים).</li>
<li><strong>בחירה ומחיר</strong>: "היברידי. המחיר: מסלול הקריאה ממזג שני מקורות והפוסטים של סלבים לא נמצאים ב-timelines, אז המיזוג חייב להיות מהיר; הייתי שם ב-cache של Redis את הפוסטים האחרונים של סלבים."</li>
<li><strong>אופן הכשל</strong>: "אם תור ה-fan-out מצטבר, ה-timelines ישנים, לא שבורים; מורידים עומס ע"י דילוג על עוקבים לא פעילים (לא התחברו 30 יום)."</li>
<li><strong>איך תדע</strong>: "התראה על גיל התור של ה-fan-out ב-p99 מעל 60 שניות ועל p99 של קריאת timeline."</li>
</ol>`
      }
    },
    {
      h: { en: "Talking numbers: the latency table and how to use it", he: "לדבר במספרים: טבלת ה-latency ואיך משתמשים בה" },
      body: {
        en: `${DD_LATENCY}
<p>The classic "latency numbers every programmer should know" list dates from ~2010 hardware; the 2026 picture differs mainly in storage (NVMe is ~100x faster than the old SSD numbers for random reads at depth) and in the cloud-specific rows (cross-AZ, network block storage, object storage, LLM calls), which are the ones that actually show up in designs. pr-sizing has the throughput anchors (QPS per core, per Postgres box, per Redis shard, per Kafka partition).</p>
<p><strong>How to say a number so it scores:</strong> state the assumption, round aggressively, and immediately turn it into a decision.</p>
<blockquote>"100k writes/s × 1 KB = 100 MB/s, about 8.6 TB/day. A single Postgres primary is comfortable at a few thousand writes/s, so this is either a sharded relational store with ~30-50 shards or an LSM-based store like Cassandra. Given the access pattern is by user_id with no cross-user transactions, I'd take Cassandra with user_id as partition key."</blockquote>
<p>And use latency as a <strong>budget</strong>: "p99 target 200 ms; the client RTT eats 60-80 ms, TLS is reused, so the backend has ~100 ms: that's ~10 sequential DB calls at most, so the timeline must be precomputed, not assembled from 50 queries."</p>`,
        he: `${DD_LATENCY}
<p>הרשימה הקלאסית של "latency numbers every programmer should know" מבוססת על חומרה מבערך 2010; התמונה ב-2026 שונה בעיקר באחסון (NVMe מהיר בערך פי 100 מהמספרים הישנים של SSD בקריאות אקראיות בעומק תור), ובשורות שספציפיות לענן (בין AZs, אחסון בלוקים ברשת, object storage, קריאות ל-LLM), ואלה בדיוק השורות שמופיעות בעיצובים. ב-pr-sizing יש את עוגני ה-throughput (QPS לכל core, לכל מכונת Postgres, לכל shard של Redis, לכל partition של Kafka).</p>
<p><strong>איך להגיד מספר כך שיקבל ניקוד:</strong> מציגים את ההנחה, מעגלים באגרסיביות, ומיד הופכים אותו להחלטה.</p>
<blockquote>"100k writes בשנייה כפול 1 KB זה 100 MB/s, בערך 8.6 TB ביום. Primary יחיד של Postgres מרגיש בנוח בכמה אלפי writes בשנייה, אז זה או store רלציוני עם sharding של בערך 30-50 shards, או store מבוסס LSM כמו Cassandra. מכיוון שתבנית הגישה היא לפי user_id בלי טרנזקציות בין משתמשים, הייתי לוקח Cassandra עם user_id כ-partition key."</blockquote>
<p>ומשתמשים ב-latency כ<strong>תקציב</strong>: "יעד p99 של 200 ms; ה-RTT של הלקוח אוכל 60-80 ms, ה-TLS ממוחזר, אז ל-backend נשארות בערך 100 ms: זה לכל היותר בערך 10 קריאות DB רצופות, אז ה-timeline חייב להיות מחושב מראש, לא מורכב מ-50 queries."</p>`
      }
    },
    {
      h: { en: "Defending trade-offs, and the patterns that fail", he: "להגן על trade-offs, והתבניות שנכשלות" },
      body: {
        en: `<p><strong>The trade-off sentence</strong>: <em>"I chose X over Y because of requirement R. The cost is C. I'd revisit if metric M crosses T."</em> Example: "Async replication over sync because the write p99 target is 50 ms and the replica is in another AZ; the cost is up to ~1 s of acknowledged writes lost on primary failure, acceptable for likes, not for payments, which go to a separate synchronous path. I'd revisit if the business sets RPO 0 for this data." When the interviewer pushes back, don't flip immediately: restate the requirement, then either defend or say "that changes R, so I'd switch to Y because..." Changing your mind for a <em>reason</em> is a positive signal.</p>
<p><strong>Failing patterns</strong> interviewers write down:</p>
<ul>
<li><strong>Premature microservices</strong>: 12 services on the board before a single number. Start with a few components; split where scale, ownership or failure isolation demands it.</li>
<li><strong>Ignoring writes</strong>: a beautiful read path with caches and CDNs, and "then it writes to the DB" for 50k writes/s.</li>
<li><strong>Magic "add Kafka"</strong>: a queue with no partition key, no ordering requirement stated, no consumer failure story, no idempotency, no answer to "what happens when consumers fall 2 hours behind".</li>
<li><strong>No failure story</strong>: never mentioning what happens when the cache, the primary, a region or a downstream dependency dies.</li>
<li><strong>Database by brand</strong>: "MongoDB because it scales" without access patterns, or "Cassandra" with queries that need joins.</li>
<li><strong>One consistency level for everything</strong>: either strong everywhere (slow, expensive) or eventual everywhere (oversold inventory).</li>
<li><strong>Numbers that never change the design</strong>: computing 8 TB/day and then drawing one Postgres box.</li>
</ul>`,
        he: `<p><strong>משפט ה-trade-off</strong>: <em>"בחרתי ב-X ולא ב-Y בגלל הדרישה R. המחיר הוא C. הייתי חוזר לזה אם המטריקה M עוברת את T."</em> דוגמה: "replication אסינכרוני ולא סינכרוני, כי יעד ה-p99 לכתיבה הוא 50 ms וה-replica ב-AZ אחר; המחיר הוא עד בערך שנייה של writes שקיבלו ack ואובדים בנפילת ה-primary, מקובל ללייקים, לא לתשלומים, שהולכים למסלול סינכרוני נפרד. הייתי חוזר לזה אם העסק קובע RPO אפס לדאטה הזה." כשהמראיין דוחף נגד, אל תתהפך מיד: תחזור על הדרישה, ואז או שתגן, או שתגיד "זה משנה את R, אז הייתי עובר ל-Y כי..." לשנות דעה <em>מסיבה</em> זה סימן חיובי.</p>
<p><strong>תבניות כישלון</strong> שמראיינים רושמים:</p>
<ul>
<li><strong>Microservices מוקדמים מדי</strong>: 12 שירותים על הלוח לפני מספר אחד. מתחילים בכמה רכיבים; מפצלים איפה שסקייל, בעלות או בידוד כשלים דורשים.</li>
<li><strong>להתעלם מ-writes</strong>: מסלול קריאה יפה עם caches ו-CDN, ו"אז זה כותב ל-DB" בשביל 50k writes בשנייה.</li>
<li><strong>"נוסיף Kafka" כקסם</strong>: תור בלי partition key, בלי דרישת סדר מוצהרת, בלי סיפור כשל של ה-consumers, בלי idempotency, בלי תשובה ל"מה קורה כשה-consumers מפגרים שעתיים".</li>
<li><strong>אין סיפור כשל</strong>: אף פעם לא להזכיר מה קורה כשה-cache, ה-primary, region או תלות downstream נופלים.</li>
<li><strong>DB לפי מותג</strong>: "MongoDB כי הוא עושה סקייל" בלי תבניות גישה, או "Cassandra" עם queries שצריכות joins.</li>
<li><strong>רמת עקביות אחת לכול</strong>: או חזקה בכל מקום (איטי ויקר) או eventual בכל מקום (מלאי שנמכר פעמיים).</li>
<li><strong>מספרים שלא משנים את העיצוב</strong>: לחשב 8 TB ביום ואז לצייר קופסת Postgres אחת.</li>
</ul>`
      }
    },
    {
      h: { en: "Leveling signals in the deep-dive phase", he: "סימני רמה בשלב ה-deep dive" },
      body: {
        en: `<table>
<tr><th>Signal</th><th>Mid-level</th><th>Senior</th><th>Staff+</th></tr>
<tr><td>Finding bottlenecks</td><td>Fixes them when the interviewer points</td><td>Finds them from the numbers before being asked</td><td>Ranks them by business impact and says which to ignore for now</td></tr>
<tr><td>Options</td><td>One solution</td><td>2-3 options with trade-offs</td><td>Options plus the cost of being wrong and how to keep the choice reversible</td></tr>
<tr><td>Failure</td><td>Happy path</td><td>Failure modes and mitigations per component</td><td>Blast radius, degradation modes, what pages whom, and how you'd test it (game days)</td></tr>
<tr><td>Numbers</td><td>Some estimates</td><td>Numbers drive choices</td><td>Numbers include cost ($/month) and operational load (team size, on-call)</td></tr>
<tr><td>Scope</td><td>The system asked</td><td>The system + its operations</td><td>The system + migration path from today, org boundaries, what to build vs buy</td></tr>
</table>
<p>Staff candidates also <strong>simplify</strong>: removing a component ("we don't need the cache if we precompute this at write time") is a stronger signal than adding one. See staff-interview-loop for how these signals combine across the whole loop.</p>`,
        he: `<table>
<tr><th>סימן</th><th>Mid-level</th><th>Senior</th><th>Staff+</th></tr>
<tr><td>מציאת צווארי בקבוק</td><td>מתקן כשהמראיין מצביע</td><td>מוצא אותם מהמספרים לפני שמבקשים</td><td>מדרג אותם לפי השפעה עסקית ואומר מה להזניח בינתיים</td></tr>
<tr><td>אפשרויות</td><td>פתרון אחד</td><td>2-3 אפשרויות עם trade-offs</td><td>אפשרויות, ועוד המחיר של טעות ואיך לשמור על הבחירה הפיכה</td></tr>
<tr><td>כשל</td><td>Happy path</td><td>אופני כשל ופתרונות לכל רכיב</td><td>Blast radius, מצבי degradation, מי מקבל page על מה, ואיך היית בודק (game days)</td></tr>
<tr><td>מספרים</td><td>כמה הערכות</td><td>המספרים מניעים את הבחירות</td><td>המספרים כוללים עלות (דולר לחודש) ועומס תפעולי (גודל צוות, on-call)</td></tr>
<tr><td>היקף</td><td>המערכת שביקשו</td><td>המערכת והתפעול שלה</td><td>המערכת, מסלול ההגירה מהיום, גבולות ארגוניים, מה לבנות ומה לקנות</td></tr>
</table>
<p>מועמדי Staff גם <strong>מפשטים</strong>: להוריד רכיב ("לא צריך את ה-cache אם מחשבים את זה מראש בזמן הכתיבה") הוא סימן חזק יותר מלהוסיף אחד. ראה staff-interview-loop על איך הסימנים האלה מצטרפים לאורך כל התהליך.</p>`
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
  analogy: {
    en: "A stadium with one turnstile clicker at one gate: 60,000 fans queue behind it. Put a clicker on 16 gates and add them up at half-time (sharded counter). Or let each usher count on paper and radio in totals every minute (coalescing). For 'how many different people came', you don't keep every face; you estimate from a tiny sample statistic (HyperLogLog). But for 'how many seats are left for sale', you need one exact number, so you hand out numbered tickets from a few booths with a fixed share each.",
    he: "אצטדיון עם מונה כניסה אחד בשער אחד: 60 אלף אוהדים עומדים מאחוריו בתור. שמים מונה ב-16 שערים ומחברים במחצית (sharded counter). או נותנים לכל סדרן לספור על נייר ולדווח סיכום בקשר כל דקה (coalescing). בשביל 'כמה אנשים שונים הגיעו' לא שומרים כל פרצוף; מעריכים מסטטיסטיקה קטנה (HyperLogLog). אבל בשביל 'כמה מקומות נשארו למכירה' צריך מספר אחד מדויק, אז מחלקים כרטיסים ממוספרים מכמה קופות שלכל אחת יש מכסה קבועה."
  },
  sections: [
    {
      h: { en: "Why counting is hard, and exact vs approximate per use case", he: "למה ספירה קשה, ומדויק מול מקורב לפי use case" },
      body: {
        en: `<p><code>UPDATE posts SET likes = likes + 1 WHERE id = 42</code> takes a row lock until commit. Every concurrent liker waits, so throughput on that row is bounded by commit latency: roughly 1-3k updates/s at best in Postgres, collapsing under contention, plus a dead tuple per update for vacuum. Managed stores state the limit outright: <strong>DynamoDB</strong> allows ~1,000 write units/s per partition, and <strong>Firestore</strong> documents sustain about <strong>1 write per second</strong>. The fix depends on what the number is for:</p>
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
<blockquote>💡 Real world: public counts are usually rounded ("1.2M") and refreshed lazily. That display rule is a requirement you should ask for: it's what lets you trade exactness for scale.</blockquote>`,
        he: `<p><code>UPDATE posts SET likes = likes + 1 WHERE id = 42</code> לוקח row lock עד ה-commit. כל מי שעושה like במקביל מחכה, אז ה-throughput על השורה הזו חסום ע"י ה-latency של ה-commit: בערך 1-3k עדכונים בשנייה במקרה הטוב ב-Postgres, וקריסה תחת תחרות, ועוד dead tuple על כל עדכון בשביל ה-vacuum. Stores מנוהלים כותבים את הגבול במפורש: <strong>DynamoDB</strong> מאפשר בערך 1,000 יחידות כתיבה בשנייה לכל partition, ומסמך ב-<strong>Firestore</strong> מחזיק בערך <strong>write אחד בשנייה</strong> לאורך זמן. התיקון תלוי בשביל מה המספר:</p>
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
<blockquote>💡 מהשטח: מספרים ציבוריים בדרך כלל מעוגלים ("1.2M") ומתרעננים בעצלות. כלל התצוגה הזה הוא דרישה שכדאי לשאול עליה: הוא מה שמאפשר להחליף דיוק בסקייל.</blockquote>`
      }
    },
    {
      h: { en: "Sharded counters", he: "Sharded counters" },
      body: {
        en: `<p>Split one logical counter into N physical sub-counters. Writers increment a random one; readers sum all N (and cache the sum). Write capacity scales with N; read cost grows with N, so size N from the peak write rate: <code>N ≈ peak writes/s ÷ safe writes/s per row</code>, e.g. 5,000 likes/s on a viral post ÷ ~500/s per Postgres row ⇒ 10-16 shards.</p>
${CNT_SHARDED}
<ul>
<li><strong>Adaptive N</strong>: most counters never get hot. Start every counter at 1 shard and promote to 16 when a key shows up in hot-key detection; readers check a small "shard count" map.</li>
<li><strong>DynamoDB write sharding</strong> is the same idea: append a suffix <code>post#42#7</code> so the items land in different partitions.</li>
<li><strong>Cassandra counter columns</strong> do distributed increments natively, but a counter update is <strong>not idempotent</strong>: a timed-out write may or may not have applied, so a retry can double-count. Fine for views, wrong for anything you bill.</li>
</ul>`,
        he: `<p>מפצלים מונה לוגי אחד ל-N מונים פיזיים. הכותבים מעלים אחד אקראי; הקוראים מסכמים את כל ה-N (ושומרים את הסכום ב-cache). קיבולת הכתיבה גדלה עם N, ועלות הקריאה גדלה עם N, אז קובעים את N לפי קצב הכתיבה בשיא: <code>N ≈ peak writes/s ÷ safe writes/s per row</code>, למשל 5,000 לייקים בשנייה על פוסט ויראלי חלקי בערך 500 בשנייה לשורה ב-Postgres ⇐ 10-16 shards.</p>
${CNT_SHARDED}
<ul>
<li><strong>N אדפטיבי</strong>: רוב המונים אף פעם לא מתחממים. מתחילים כל מונה ב-shard אחד ומקדמים ל-16 כשה-key מופיע בזיהוי hot keys; הקוראים בודקים מפה קטנה של "כמה shards יש".</li>
<li><strong>Write sharding ב-DynamoDB</strong> הוא אותו רעיון: מוסיפים סיומת <code>post#42#7</code> כדי שה-items ינחתו ב-partitions שונים.</li>
<li><strong>עמודות counter ב-Cassandra</strong> עושות הוספות מבוזרות באופן מובנה, אבל עדכון counter הוא <strong>לא idempotent</strong>: write שקיבל timeout אולי הוחל ואולי לא, אז retry יכול לספור פעמיים. בסדר לצפיות, לא נכון לשום דבר שמחייבים עליו.</li>
</ul>`
      }
    },
    {
      h: { en: "Write coalescing and stream aggregation", he: "Write coalescing ואגרגציה ב-stream" },
      body: {
        en: `<p>Most increments don't need their own database write. Absorb them and write the <em>delta</em>:</p>
${CNT_COALESCE}
<p><strong>Durable version</strong>: the API appends a like event to Kafka (keyed by <code>post_id</code>, so one partition owns each post's events), a stream job (Flink, Kafka Streams) sums per key in 1-5 s tumbling windows and writes <code>n = n + delta</code>. Nothing is lost on a crash because the events are replayed, but replay means <strong>duplicates</strong>: make the sink idempotent by storing the last applied offset per partition in the same transaction as the counter update, or use Kafka transactions/Flink two-phase commit sinks (see staff-exactly-once).</p>
<p><strong>Redis INCR</strong> is the simple middle ground: atomic, 64-bit, and one shard does ~100k+ simple ops/s (much more with pipelining). Its limits: one key lives in one slot on one shard, so a single key is capped by one core even in a 30-node cluster (Valkey 8 I/O threads help network handling, not single-key serialization); and with <code>appendfsync everysec</code> a crash can lose ~1 s of increments. Many systems use Redis as the fast counter and periodically checkpoint to the database.</p>`,
        he: `<p>רוב ההוספות לא צריכות write משלהן ל-DB. סופגים אותן וכותבים את ה-<em>delta</em>:</p>
${CNT_COALESCE}
<p><strong>גרסה עמידה</strong>: ה-API מוסיף event של like ל-Kafka (עם key של <code>post_id</code>, כך ש-partition אחד אחראי על כל ה-events של פוסט), job של stream (Flink, Kafka Streams) מסכם לכל key בחלונות tumbling של 1-5 שניות וכותב <code>n = n + delta</code>. כלום לא אובד בקריסה כי ה-events משודרים מחדש, אבל שידור מחדש אומר <strong>כפילויות</strong>: הופכים את היעד ל-idempotent ע"י שמירת ה-offset האחרון שהוחל לכל partition באותה טרנזקציה של עדכון המונה, או משתמשים בטרנזקציות של Kafka או ב-sinks של two-phase commit ב-Flink (ראה staff-exactly-once).</p>
<p><strong>INCR ב-Redis</strong> הוא דרך הביניים הפשוטה: אטומי, 64 ביט, ו-shard אחד עושה בערך 100k ומעלה פעולות פשוטות בשנייה (הרבה יותר עם pipelining). הגבולות: key אחד חי ב-slot אחד על shard אחד, אז key בודד מוגבל ל-core אחד גם ב-cluster של 30 nodes (ה-I/O threads של Valkey 8 עוזרים בטיפול ברשת, לא בסידור בתור של key בודד); ועם <code>appendfsync everysec</code> קריסה יכולה לאבד בערך שנייה של הוספות. הרבה מערכות משתמשות ב-Redis כמונה המהיר ושומרות checkpoint ל-DB מדי פעם.</p>`
      }
    },
    {
      h: { en: "Approximate counting: HyperLogLog and Count-Min Sketch", he: "ספירה מקורבת: HyperLogLog ו-Count-Min Sketch" },
      body: {
        en: `<p>infra-data-structures explains how these sketches work inside; here is when to use them in a design.</p>
<ul>
<li><strong>HyperLogLog</strong> answers "how many distinct?" in <strong>12 KB per key</strong> with a <strong>0.81% standard error</strong>, whether there are 1,000 or 1 billion items. An exact set of 1B user ids at 8 bytes each is 8 GB per day. HLLs merge losslessly, so you keep one per day and union them for any range.</li>
<li><strong>Count-Min Sketch</strong> answers "how often did X occur?" in fixed memory: d rows × w counters, <code>w = ⌈e/ε⌉</code>, <code>d = ⌈ln(1/δ)⌉</code>. It only <strong>overestimates</strong> (collisions add, never subtract). ε = 0.001, δ = 0.01 gives 2,719 × 5 counters ≈ 54 KB, with error at most 0.1% of the total count with 99% probability. Pair it with a min-heap of size K for trending / heavy hitters.</li>
</ul>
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
<blockquote>⚠️ Production tip: a sketch can't be "un-counted". If you must remove bot traffic or honor deletions, filter before counting, or keep exact events in cheap storage and recompute the sketch.</blockquote>`,
        he: `<p>infra-data-structures מסביר איך ה-sketches האלה עובדים מבפנים; כאן זה מתי משתמשים בהם בעיצוב.</p>
<ul>
<li><strong>HyperLogLog</strong> עונה על "כמה שונים יש?" ב-<strong>12 KB לכל key</strong> עם <strong>שגיאת תקן של 0.81%</strong>, בין אם יש אלף פריטים או מיליארד. Set מדויק של מיליארד מזהי משתמשים ב-8 בתים לכל אחד זה 8 GB ביום. HLL-ים מתמזגים בלי אובדן, אז שומרים אחד לכל יום ומאחדים לכל טווח.</li>
<li><strong>Count-Min Sketch</strong> עונה על "כמה פעמים X הופיע?" בזיכרון קבוע: d שורות כפול w מונים, <code>w = ⌈e/ε⌉</code>, <code>d = ⌈ln(1/δ)⌉</code>. הוא רק <strong>מעריך יותר מדי</strong> (התנגשויות מוסיפות, אף פעם לא מורידות). ε = 0.001 ו-δ = 0.01 נותנים 2,719 כפול 5 מונים, בערך 54 KB, עם שגיאה של לכל היותר 0.1% מהספירה הכוללת בהסתברות של 99%. מצמידים לו min-heap בגודל K בשביל טרנדים ו-heavy hitters.</li>
</ul>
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
<blockquote>⚠️ טיפ לפרודקשן: אי אפשר "להוריד ספירה" מ-sketch. אם צריך להוציא תנועת bots או לכבד מחיקות, מסננים לפני הספירה, או שומרים את ה-events המדויקים באחסון זול ומחשבים את ה-sketch מחדש.</blockquote>`
      }
    },
    {
      h: { en: "Hot keys: detect, then split, cache, coalesce", he: "Hot keys: לזהות, ואז לפצל, לשמור ב-cache, לאחד" },
      body: {
        en: `<p><strong>Detect</strong> before you fix: <code>redis-cli --hotkeys</code> (needs an LFU <code>maxmemory-policy</code>), sampling client-side key metrics, DynamoDB CloudWatch Contributor Insights (top keys by throttles), or one shard's CPU at 100% while the others idle. Then match the tool to the direction:</p>
<table>
<tr><th>Hot on...</th><th>Technique</th><th>How</th><th>Cost</th></tr>
<tr><td>Writes</td><td>Sharded counter / key splitting</td><td>N sub-keys, random writer, summing reader</td><td>Reads fan out to N</td></tr>
<tr><td>Writes</td><td>Coalescing / batching</td><td>Aggregate in memory or a stream, write deltas</td><td>Staleness; loss window unless durable log</td></tr>
<tr><td>Reads</td><td>Local in-process cache</td><td>1-5 s TTL L1 in every app instance (caching-deep)</td><td>Seconds of staleness, memory per Pod</td></tr>
<tr><td>Reads</td><td>Key replicas</td><td>Write <code>k#0..k#9</code> with the same value, readers pick a random copy</td><td>Writes amplify 10x; copies briefly differ</td></tr>
<tr><td>Reads</td><td>Request coalescing (singleflight)</td><td>One in-flight fetch per key per process; others wait for it</td><td>Waiters share one failure</td></tr>
<tr><td>Both</td><td>Isolation</td><td>Dedicated shard / partition for known whales (a celebrity, a huge tenant)</td><td>Operational special case</td></tr>
</table>
<p><strong>Exact inventory under a flash sale</strong> (10,000 units, 1M buyers in the first minute) is the hardest case because approximate is not allowed. Keep buyers off the inventory row: an atomic gate in Redis, split into buckets for the hottest SKUs, then create orders asynchronously with the database as the record:</p>
${CNT_LUA}
<p>Add a virtual waiting room in front if traffic is extreme, and reconcile Redis against the orders table afterwards (abandoned carts return stock with a reservation expiry).</p>`,
        he: `<p><strong>מזהים</strong> לפני שמתקנים: <code>redis-cli --hotkeys</code> (דורש <code>maxmemory-policy</code> מסוג LFU), דגימה של מטריקות keys בצד הלקוח, Contributor Insights של CloudWatch ב-DynamoDB (ה-keys המובילים ב-throttles), או shard אחד עם CPU של 100% בזמן שהשאר בטלים. ואז מתאימים את הכלי לכיוון:</p>
<table>
<tr><th>חם ב...</th><th>טכניקה</th><th>איך</th><th>מחיר</th></tr>
<tr><td>Writes</td><td>Sharded counter / פיצול key</td><td>N תתי-keys, כותב אקראי, קורא שמסכם</td><td>ה-reads מתפצלים ל-N</td></tr>
<tr><td>Writes</td><td>Coalescing / batching</td><td>מאגרגים בזיכרון או ב-stream, כותבים deltas</td><td>נתונים ישנים; חלון אובדן, אלא אם יש לוג עמיד</td></tr>
<tr><td>Reads</td><td>Cache מקומי בתהליך</td><td>L1 עם TTL של 1-5 שניות בכל מופע של האפליקציה (caching-deep)</td><td>שניות של נתונים ישנים, זיכרון לכל Pod</td></tr>
<tr><td>Reads</td><td>העתקים של ה-key</td><td>כותבים <code>k#0..k#9</code> עם אותו ערך, הקוראים בוחרים עותק אקראי</td><td>ה-writes מוכפלים פי 10; העותקים שונים לרגע</td></tr>
<tr><td>Reads</td><td>Request coalescing (singleflight)</td><td>שליפה אחת בטיסה לכל key בכל תהליך; האחרים מחכים לה</td><td>כל הממתינים חולקים כשל אחד</td></tr>
<tr><td>שניהם</td><td>בידוד</td><td>Shard או partition ייעודי ללווייתנים ידועים (סלב, tenant ענק)</td><td>מקרה מיוחד בתפעול</td></tr>
</table>
<p><strong>מלאי מדויק במבצע בזק</strong> (10,000 יחידות, מיליון קונים בדקה הראשונה) הוא המקרה הכי קשה, כי מקורב אסור. מרחיקים את הקונים משורת המלאי: שער אטומי ב-Redis, מפוצל לדליים ל-SKUs הכי חמים, ואז יוצרים הזמנות באופן אסינכרוני כשה-DB הוא הרשומה:</p>
${CNT_LUA}
<p>אם התנועה קיצונית, מוסיפים חדר המתנה וירטואלי לפני, ואחר כך מיישרים את Redis מול טבלת ההזמנות (עגלות נטושות מחזירות מלאי בעזרת תפוגה של ההזמנה).</p>`
      }
    },
    {
      h: { en: "Putting it together: a like button for 100M daily users", he: "לחבר הכול: כפתור like ל-100 מיליון משתמשים ביום" },
      body: {
        en: `<ul>
<li><strong>Numbers</strong>: ~2B likes/day ≈ 23k/s average, ~70k/s peak; a viral post: 300k likes in 10 minutes = 500/s on one key, spikes to 5k/s.</li>
<li><strong>Truth</strong>: <code>likes(post_id, user_id, created_at)</code> with that primary key, in a partitioned store (Cassandra / DynamoDB / sharded Postgres). The PK makes like idempotent (double tap = one row) and answers "did I like this?". Unlike = delete.</li>
<li><strong>Count</strong>: the like write emits an event to Kafka keyed by post_id; a stream job aggregates +1/-1 per post per 2 s and updates a <code>post_counts</code> row (adaptive sharding for viral posts), storing the applied offset for idempotency.</li>
<li><strong>Read</strong>: count served from Redis (TTL 5 s, refreshed from <code>post_counts</code>) plus an L1 cache for the top posts; the client shows its own like optimistically (+1) so the user never sees the lag.</li>
<li><strong>Reconcile</strong>: a nightly job recounts <code>likes</code> for posts touched that day and fixes drift. Exactness is eventual, guaranteed by the rows, not the counter.</li>
</ul>`,
        he: `<ul>
<li><strong>מספרים</strong>: בערך 2 מיליארד לייקים ביום, כלומר כ-23k בשנייה בממוצע ובערך 70k בשיא; פוסט ויראלי: 300 אלף לייקים ב-10 דקות זה 500 בשנייה על key אחד, עם קפיצות ל-5k בשנייה.</li>
<li><strong>האמת</strong>: <code>likes(post_id, user_id, created_at)</code> עם ה-primary key הזה, ב-store מחולק (Cassandra, DynamoDB או Postgres עם sharding). ה-PK הופך את ה-like ל-idempotent (הקשה כפולה = שורה אחת) ועונה על "האם עשיתי like?". ביטול like = מחיקה.</li>
<li><strong>הספירה</strong>: כתיבת ה-like שולחת event ל-Kafka עם key של post_id; job של stream מסכם את הלייקים והביטולים לכל פוסט כל 2 שניות ומעדכן שורה ב-<code>post_counts</code> (sharding אדפטיבי לפוסטים ויראליים), ושומר את ה-offset שהוחל בשביל idempotency.</li>
<li><strong>הקריאה</strong>: הספירה מוגשת מ-Redis (TTL של 5 שניות, מתרענן מ-<code>post_counts</code>) ועוד cache מסוג L1 לפוסטים המובילים; הלקוח מוסיף אחד לתצוגה באופן אופטימי מיד אחרי ה-like של המשתמש, כך שהמשתמש אף פעם לא רואה את הפיגור.</li>
<li><strong>יישור</strong>: job לילי סופר מחדש את <code>likes</code> לפוסטים שנגעו בהם באותו יום ומתקן סטיות. הדיוק הוא בסופו של דבר, והוא מובטח ע"י השורות, לא ע"י המונה.</li>
</ul>`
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
    { cmd: "redis-cli PFADD uv:test a b c a && redis-cli PFCOUNT uv:test && redis-cli MEMORY USAGE uv:test", what: { en: "HyperLogLog counts 3 distinct items; add a million and memory stays capped near 12 KB (sparse encoding is even smaller at first).", he: "HyperLogLog סופר 3 פריטים שונים; תוסיף מיליון ומהזיכרון יישאר מוגבל לבערך 12 KB (ה-encoding הדליל קטן עוד יותר בהתחלה)." } },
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
