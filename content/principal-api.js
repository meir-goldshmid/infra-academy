window.INFRA = window.INFRA || { lessons: [], glossary: [], scenarios: [] };

INFRA.lessons.push({
  id: "pr-input-validation",
  track: "principal",
  order: 110,
  icon: "🛂",
  level: 3,
  minutes: 17,
  title: { en: "Input Validation at Every Boundary: Parse, Don't Validate", he: "ולידציה בכל גבול: Parse, Don't Validate" },
  tldr: {
    en: "Treat every byte that crosses a boundary as hostile: canonicalize it, parse it into a typed value with limits, enforce business rules in the domain and constraints in the DB, and answer with precise, safe errors.",
    he: "כל byte שחוצה גבול הוא עוין עד שהוכח אחרת: עושים לו canonicalization, הופכים אותו (parse) לערך typed עם גבולות, אוכפים חוקים עסקיים ב-domain ו-constraints ב-DB, ומחזירים שגיאות מדויקות ובטוחות."
  },
  intro: {
    en: `<p>A customer paid 0 for a pair of headphones. The form on the site never lets you type a price, but the request that arrived had an extra field, <code>"price": 0</code>, and the server saved everything it got. The controller did have a check: it made sure that the email wasn't empty.</p>
<p>Someone will suggest adding an <code>if</code> for the price. This lesson looks for a better place to stand: which layer checks what, how to turn a raw request into a value your code can trust, and how to say no without helping an attacker. By the end you'll be able to look at any entry point, a request, a file, a config or an LLM answer, and say what must be checked there.</p>`,
    he: `<p>לקוח שילם 0 על אוזניות. הטופס באתר לא מאפשר להקליד מחיר, אבל בבקשה שהגיעה היה שדה נוסף, <code>"price": 0</code>, והשרת שמר כל מה שקיבל. ב-controller דווקא הייתה בדיקה: הוא וידא שהמייל לא ריק.</p>
<p>מישהו יציע להוסיף <code>if</code> על המחיר. השיעור הזה מחפש מקום טוב יותר לעמוד בו: איזו שכבה בודקת מה, איך הופכים בקשה גולמית לערך שהקוד יכול לסמוך עליו, ואיך מסרבים בלי לעזור לתוקף. בסוף תדע להסתכל על כל נקודת כניסה, בקשה, קובץ, config או תשובה של LLM, ולהגיד מה חייבים לבדוק בה.</p>`
  },
  analogy: {
    en: "Airport security has layers: the airline checks your ticket at the gate (syntax), passport control checks you're allowed in the country (business rule), and the plane itself has a weight limit no matter what the agents said (DB constraint). Nobody says 'the gate already checked, so passport control can skip it'. 'Parse, don't validate' is the boarding pass: once the gate scans you, you get a pass that proves it — later checkpoints trust the pass instead of re-reading your crumpled printout.",
    he: "בשדה תעופה יש שכבות אבטחה: חברת התעופה בודקת כרטיס בשער (syntax), ביקורת הגבולות בודקת שמותר לך להיכנס למדינה (חוק עסקי), ולמטוס עצמו יש מגבלת משקל לא משנה מה אמרו הפקידים (constraint ב-DB). אף אחד לא אומר 'השער כבר בדק, אז ביקורת הגבולות יכולה לוותר'. 'Parse, don't validate' זה כרטיס העלייה למטוס: ברגע שסרקו אותך בשער אתה מקבל כרטיס שמוכיח את זה — התחנות הבאות סומכות על הכרטיס במקום לקרוא שוב את הדף המקומט שהדפסת."
  },
  sections: [
    {
      h: { en: "Which layer checks what", he: "איזו שכבה בודקת מה" },
      body: {
        en: `<p>Validation is not one <code>if</code> in the controller. Each layer checks what it is <em>responsible</em> for, and assumes that the layer before it may be bypassed, by a new internal caller, a batch job or a bug. That's called defense in depth. Read the table from the outside in, and look for the layer that should have stopped the free headphones:</p>
<table>
<tr><th>Layer</th><th>What it checks</th><th>Example</th></tr>
<tr><td>Edge / WAF / gateway</td><td>Size, rate, auth present, content-type, obvious junk</td><td>Body &gt; 1 MB → 413, no token → 401</td></tr>
<tr><td>API / transport</td><td>Schema: types, required fields, formats, ranges, enums</td><td><code>quantity</code> is int 1..100</td></tr>
<tr><td>Domain / service</td><td>Business rules that need state</td><td>Coupon not expired, user owns the cart</td></tr>
<tr><td>Database</td><td>Invariants that must hold forever</td><td><code>CHECK (qty &gt; 0)</code>, <code>UNIQUE(email)</code>, FK</td></tr>
<tr><td>Output</td><td>Encode for the sink</td><td>HTML-escape, parameterized SQL, shell args array</td></tr>
</table>
<p>It's the second one: a price field from the client isn't part of the schema. This layer handles <strong>syntactic</strong> rules (is this a well-formed email, an ISO date, up to 200 characters?). They're cheap and need no state, so check them at the entrance to your service.</p>
<p><strong>Semantic</strong> rules, the business ones, need context: does this order belong to this tenant, is the end date after the start date, is there stock? They live in the domain layer.</p>
<blockquote>⚠️ Production tip: client-side validation (JS in the browser, the mobile app) is a UX feature, not a security control. Anyone can <code>curl</code> your API directly. Always re-validate on the server.</blockquote>
<p>So the schema layer needs to check many small things. How do you write that without a pile of <code>if</code>s?</p>`,
        he: `<p>ולידציה היא לא <code>if</code> אחד ב-controller. כל שכבה בודקת את מה שהיא <em>אחראית</em> עליו, ומניחה שאפשר לעקוף את השכבה שלפניה, דרך caller פנימי חדש, batch job או באג. לזה קוראים defense in depth. קרא את הטבלה מבחוץ פנימה, וחפש את השכבה שהייתה צריכה לעצור את האוזניות בחינם:</p>
<table>
<tr><th>שכבה</th><th>מה היא בודקת</th><th>דוגמה</th></tr>
<tr><td>Edge / WAF / gateway</td><td>גודל, rate, שיש auth, content-type, זבל ברור</td><td>Body &gt; 1 MB ← 413, אין token ← 401</td></tr>
<tr><td>API / transport</td><td>Schema: טיפוסים, שדות חובה, פורמטים, טווחים, enums</td><td><code>quantity</code> הוא int בין 1 ל-100</td></tr>
<tr><td>Domain / service</td><td>חוקים עסקיים שצריכים state</td><td>הקופון לא פג, המשתמש הוא הבעלים של העגלה</td></tr>
<tr><td>Database</td><td>Invariants שחייבים להתקיים לנצח</td><td><code>CHECK (qty &gt; 0)</code>, <code>UNIQUE(email)</code>, FK</td></tr>
<tr><td>Output</td><td>Encoding לפי היעד</td><td>HTML-escape, SQL עם פרמטרים, args של shell כמערך</td></tr>
</table>
<p>זאת השנייה: שדה מחיר מהלקוח הוא לא חלק מה-schema. השכבה הזאת מטפלת בחוקים <strong>תחביריים</strong> (זה מייל תקין? תאריך ISO? עד 200 תווים?). הם זולים ולא צריכים state, אז בודקים אותם בכניסה לשירות.</p>
<p>חוקים <strong>סמנטיים</strong>, החוקים העסקיים, צריכים הקשר: ההזמנה הזאת שייכת ל-tenant הזה? תאריך הסיום אחרי תאריך ההתחלה? יש מלאי? הם חיים בשכבת ה-domain.</p>
<blockquote>⚠️ טיפ לפרודקשן: ולידציה בצד הלקוח (JS בדפדפן, האפליקציה) היא פיצ'ר UX, לא בקרת אבטחה. כל אחד יכול לעשות <code>curl</code> ישר ל-API. תמיד בודקים שוב בשרת.</blockquote>
<p>שכבת ה-schema צריכה אם כן לבדוק הרבה דברים קטנים. איך כותבים את זה בלי ערימה של <code>if</code>-ים?</p>`
      }
    },
    {
      h: { en: "Parse, don't validate", he: "Parse, don't validate: להמיר ולא רק לבדוק" },
      body: {
        en: `<p>A <em>validator</em> returns true or false and leaves you with the same untyped dict, so the next function must trust it or check again. A <em>parser</em> turns the untrusted input into a <strong>typed value that can only exist if it's valid</strong>. After the boundary your code handles an <code>Order</code>, never a <code>dict</code>.</p>
<p>Here is the same order in Python, TypeScript and Java, and then as a JSON Schema that any language can use. The rules are easy to spot. Look also for the line in each that decides what happens to an unknown field:</p>
<pre># Python — Pydantic v2
from pydantic import BaseModel, Field, EmailStr
from typing import Literal

class OrderIn(BaseModel):
    model_config = {"extra": "forbid"}   # unknown field -&gt; 422
    email: EmailStr
    sku: str = Field(pattern=r"^[A-Z0-9-]{3,20}$")
    qty: int = Field(ge=1, le=100)
    currency: Literal["USD", "EUR", "ILS"]

order = OrderIn.model_validate(request_json)  # raises on bad input</pre>
<pre>// TypeScript — Zod
import { z } from "zod";
const OrderIn = z.object({
  email: z.string().email().max(254),
  sku: z.string().regex(/^[A-Z0-9-]{3,20}$/),
  qty: z.number().int().min(1).max(100),
  currency: z.enum(["USD", "EUR", "ILS"]),
}).strict();
type OrderIn = z.infer&lt;typeof OrderIn&gt;;
const r = OrderIn.safeParse(body);
if (!r.success) return problem(422, r.error.issues);</pre>
<pre>// Java — Bean Validation (Jakarta)
public record OrderIn(
  @NotNull @Email @Size(max = 254) String email,
  @Pattern(regexp = "^[A-Z0-9-]{3,20}$") String sku,
  @Min(1) @Max(100) int qty) {}
// controller: createOrder(@Valid @RequestBody OrderIn in)</pre>
<pre>{ "$schema": "https://json-schema.org/draft/2020-12/schema",
  "type": "object", "additionalProperties": false,
  "required": ["email", "sku", "qty"],
  "properties": {
    "email": { "type": "string", "format": "email",
               "maxLength": 254 },
    "qty": { "type": "integer", "minimum": 1,
             "maximum": 100 } } }</pre>
<p>In three of them the line is there: <code>extra: forbid</code>, <code>.strict()</code> and <code>additionalProperties: false</code>. In the Java record the unknown field has nowhere to go, because <code>OrderIn</code> has no price. Either way, the free headphones end here.</p>
<blockquote>💡 Real world: this blocks <strong>mass assignment</strong>, the classic bug where a client sends <code>"role": "admin"</code> or <code>"price": 0</code> and the ORM happily binds it (GitHub's 2012 Rails incident).</blockquote>
<p>A schema checks the value you show it. What if the same value can be written in ten ways?</p>`,
        he: `<p>ה-<em>validator</em> מחזיר true או false ומשאיר אותך עם אותו dict בלי טיפוסים, ולכן הפונקציה הבאה צריכה לסמוך עליו או לבדוק שוב. ה-<em>parser</em> הופך את הקלט הלא-אמין ל<strong>ערך typed שיכול להתקיים רק אם הוא תקין</strong>. אחרי הגבול הקוד שלך מטפל ב-<code>Order</code>, אף פעם לא ב-<code>dict</code>.</p>
<p>הנה אותה הזמנה ב-Python, ב-TypeScript וב-Java, ואז כ-JSON Schema שכל שפה יכולה להשתמש בה. את החוקים קל לזהות. חפש גם את השורה שמחליטה בכל דוגמה מה קורה לשדה לא מוכר:</p>
<pre># Python — Pydantic v2
from pydantic import BaseModel, Field, EmailStr
from typing import Literal

class OrderIn(BaseModel):
    model_config = {"extra": "forbid"}   # unknown field -&gt; 422
    email: EmailStr
    sku: str = Field(pattern=r"^[A-Z0-9-]{3,20}$")
    qty: int = Field(ge=1, le=100)
    currency: Literal["USD", "EUR", "ILS"]

order = OrderIn.model_validate(request_json)  # raises on bad input</pre>
<pre>// TypeScript — Zod
import { z } from "zod";
const OrderIn = z.object({
  email: z.string().email().max(254),
  sku: z.string().regex(/^[A-Z0-9-]{3,20}$/),
  qty: z.number().int().min(1).max(100),
  currency: z.enum(["USD", "EUR", "ILS"]),
}).strict();
type OrderIn = z.infer&lt;typeof OrderIn&gt;;
const r = OrderIn.safeParse(body);
if (!r.success) return problem(422, r.error.issues);</pre>
<pre>// Java — Bean Validation (Jakarta)
public record OrderIn(
  @NotNull @Email @Size(max = 254) String email,
  @Pattern(regexp = "^[A-Z0-9-]{3,20}$") String sku,
  @Min(1) @Max(100) int qty) {}
// controller: createOrder(@Valid @RequestBody OrderIn in)</pre>
<pre>{ "$schema": "https://json-schema.org/draft/2020-12/schema",
  "type": "object", "additionalProperties": false,
  "required": ["email", "sku", "qty"],
  "properties": {
    "email": { "type": "string", "format": "email",
               "maxLength": 254 },
    "qty": { "type": "integer", "minimum": 1,
             "maximum": 100 } } }</pre>
<p>בשלוש מהן השורה קיימת: <code>extra: forbid</code>, <code>.strict()</code> ו-<code>additionalProperties: false</code>. ב-record של Java לשדה הלא מוכר אין לאן להיכנס, כי ב-<code>OrderIn</code> אין מחיר. כך או כך, האוזניות בחינם נעצרות כאן.</p>
<blockquote>💡 מהשטח: זה חוסם <strong>mass assignment</strong>, הבאג הקלאסי שבו לקוח שולח <code>"role": "admin"</code> או <code>"price": 0</code> וה-ORM מחבר את זה בשמחה (התקרית של GitHub עם Rails ב-2012).</blockquote>
<p>ה-schema בודק את הערך שמראים לו. מה אם אפשר לכתוב את אותו ערך בעשר דרכים?</p>`
      }
    },
    {
      h: { en: "Allowlists, canonicalization and limits", he: "Allowlists, canonicalization וגבולות" },
      body: {
        en: `<p>Then a list of forbidden values will always miss one. "Reject <code>&lt;script&gt;</code>" loses to <code>&lt;ScRiPt&gt;</code>, <code>&lt;img onerror=…&gt;</code> and a thousand encodings. Use an <strong>allowlist, not a denylist</strong>: "accept only <code>[A-Za-z0-9 .'-]{1,80}</code>" can't be bypassed by creativity.</p>
<p>And <strong>canonicalize first, then validate</strong>. Bring the value to its one standard form, the form you'll really use, and check that:</p>
<ul>
<li><strong>Paths:</strong> <code>/files/../../etc/passwd</code> can also arrive as <code>%2e%2e%2f</code>. Resolve it (<code>realpath</code>) and check that the result is still inside the allowed root.</li>
<li><strong>Unicode:</strong> normalize usernames to NFKC before comparing, so that <code>"ﬁle"</code> with a ligature equals <code>"file"</code>. Normalization doesn't merge the Cyrillic <code>"а"</code> with the Latin <code>"a"</code>, so against look-alike (homograph) accounts, also allow only one script per name.</li>
<li><strong>URLs (SSRF, a request your server is tricked into sending):</strong> parse with a real URL parser, resolve DNS, and reject private ranges <em>after</em> resolution. <code>http://2130706433/</code> is 127.0.0.1.</li>
</ul>
<p>For a file path, the whole idea fits in a few lines. Notice that the check comes after <code>resolve()</code>:</p>
<pre># path traversal guard (Python)
from pathlib import Path
ROOT = Path("/srv/uploads").resolve()
p = (ROOT / user_name).resolve()
if not p.is_relative_to(ROOT):
    raise BadRequest("invalid path")</pre>
<p>The value can also be perfectly legal and still kill you by its size. <strong>Limits are validation too</strong>, and most denial-of-service bugs through input are a missing limit:</p>
<table>
<tr><th>Attack</th><th>Limit</th></tr>
<tr><td>Huge body</td><td>Max body 1 MB at the proxy (<code>client_max_body_size 1m;</code>)</td></tr>
<tr><td>JSON nesting bomb <code>[[[[…]]]]</code></td><td>Max depth 32, max array length 1,000</td></tr>
<tr><td>Zip bomb (42 KB → 4.5 PB)</td><td>Cap uncompressed size &amp; ratio while streaming</td></tr>
<tr><td>ReDoS <code>^(a+)+$</code> on "aaaa…!"</td><td>Linear-time engine (RE2, Go regexp) or input length cap + timeout</td></tr>
<tr><td>Billion laughs (XML entities)</td><td>Disable DTDs / external entities (defusedxml)</td></tr>
</table>
<p>Almost every row costs the attacker a few bytes and costs you memory or CPU. The regex row surprises people the most, because the danger is in your own code.</p>
<blockquote>⚠️ Production tip: In 2019 a single regex with catastrophic backtracking in Cloudflare's WAF pinned CPU to 100% worldwide for 27 minutes. Treat regexes on untrusted input as code that needs a complexity review.</blockquote>
<p>So far the input was a request. What else enters your system?</p>`,
        he: `<p>אז רשימה של ערכים אסורים תמיד תפספס אחד. "לחסום <code>&lt;script&gt;</code>" מפסיד ל-<code>&lt;ScRiPt&gt;</code>, ל-<code>&lt;img onerror=…&gt;</code> ולאלף encodings. השתמש ב-<strong>allowlist ולא ב-denylist</strong>: את "לקבל רק <code>[A-Za-z0-9 .'-]{1,80}</code>" אי אפשר לעקוף ביצירתיות.</p>
<p>ובנוסף, <strong>קודם canonicalization ואחר כך ולידציה</strong>. מביאים את הערך לצורה הסטנדרטית האחת שלו, זאת שבאמת ישתמשו בה, ובודקים אותה:</p>
<ul>
<li><strong>נתיבים:</strong> <code>/files/../../etc/passwd</code> יכול להגיע גם בתור <code>%2e%2e%2f</code>. עושים לו resolve (<code>realpath</code>) ובודקים שהתוצאה עדיין בתוך ה-root המותר.</li>
<li><strong>Unicode:</strong> מנרמלים שמות משתמש ל-NFKC לפני השוואה, כדי ש-<code>"ﬁle"</code> עם ligature יהיה שווה ל-<code>"file"</code>. הנרמול לא מאחד <code>"а"</code> קירילית עם <code>"a"</code> לטינית, אז נגד חשבונות שנראים דומה (homograph) מתירים גם רק כתב אחד בכל שם.</li>
<li><strong>כתובות URL (וגם SSRF, בקשה שמרמים את השרת שלך לשלוח):</strong> מפרסרים עם URL parser אמיתי, עושים DNS resolve, ודוחים טווחים פרטיים <em>אחרי</em> ה-resolve. הכתובת <code>http://2130706433/</code> היא 127.0.0.1.</li>
</ul>
<p>בנתיב של קובץ, כל הרעיון נכנס בכמה שורות. שים לב שהבדיקה באה אחרי <code>resolve()</code>:</p>
<pre># path traversal guard (Python)
from pathlib import Path
ROOT = Path("/srv/uploads").resolve()
p = (ROOT / user_name).resolve()
if not p.is_relative_to(ROOT):
    raise BadRequest("invalid path")</pre>
<p>ערך יכול גם להיות חוקי לגמרי ועדיין להפיל אותך בגלל הגודל שלו. <strong>גבולות הם גם ולידציה</strong>, ורוב באגי ה-DoS דרך קלט הם גבול חסר:</p>
<table>
<tr><th>מתקפה</th><th>גבול</th></tr>
<tr><td>Body ענק</td><td>מקסימום 1 MB ב-proxy (<code>client_max_body_size 1m;</code>)</td></tr>
<tr><td>JSON nesting bomb <code>[[[[…]]]]</code></td><td>עומק מקסימלי 32, אורך מערך מקסימלי 1,000</td></tr>
<tr><td>Zip bomb (42 KB → 4.5 PB)</td><td>תקרה לגודל אחרי פריסה וליחס הדחיסה, תוך כדי streaming</td></tr>
<tr><td>ReDoS <code>^(a+)+$</code> על "aaaa…!"</td><td>מנוע בזמן לינארי (RE2, Go regexp) או תקרת אורך + timeout</td></tr>
<tr><td>Billion laughs (XML entities)</td><td>לכבות DTDs / external entities (defusedxml)</td></tr>
</table>
<p>כמעט כל שורה עולה לתוקף כמה bytes, ולך היא עולה בזיכרון או ב-CPU. השורה של ה-regex הכי מפתיעה, כי הסכנה נמצאת בקוד שלך.</p>
<blockquote>⚠️ טיפ לפרודקשן: ב-2019 regex אחד עם catastrophic backtracking ב-WAF של Cloudflare הקפיץ CPU ל-100% בכל העולם ל-27 דקות. regex על קלט לא-אמין הוא קוד שצריך review של סיבוכיות.</blockquote>
<p>עד כאן הקלט היה בקשה. מה עוד נכנס למערכת שלך?</p>`
      }
    },
    {
      h: { en: "Files, config and LLM output are input too", he: "גם קבצים, config ופלט של LLM הם קלט" },
      body: {
        en: `<p><strong>Files.</strong> Never trust the extension or the <code>Content-Type</code> header, because the client controls both. Check the <em>magic bytes</em>, the signature at the start of the content: PNG starts with <code>89 50 4E 47</code>, PDF with <code>%PDF</code>. Cap the size, and re-encode images, which removes polyglots (files that are valid in two formats) and GPS data in the EXIF.</p>
<p>Then store the file under a random name outside the web root, scan it with an AV in a quarantine bucket, and serve it from a separate domain with <code>Content-Disposition: attachment</code>.</p>
<p><strong>Config.</strong> A typo in YAML can take production down without any attacker. Validate config against a schema in CI and at startup, so it fails before taking traffic. For infrastructure this is called <strong>policy as code</strong>. The first policy reads a Terraform plan in CI, and the second runs inside the cluster, when a Pod is created:</p>
<pre># Conftest (OPA/Rego) — run in CI on Terraform plan JSON
package main
deny contains msg if {
  some r in input.resource_changes
  r.type == "aws_s3_bucket_public_access_block"
  r.change.after.block_public_acls == false
  msg := sprintf("%s must block public ACLs", [r.address])
}
# conftest test plan.json</pre>
<pre># Kyverno — reject Pods without resource limits
apiVersion: policies.kyverno.io/v1
kind: ValidatingPolicy
metadata: { name: require-limits }
spec:
  validationActions: [Deny]
  matchConstraints:
    resourceRules:
    - { apiGroups: [""], apiVersions: [v1], operations: [CREATE, UPDATE], resources: [pods] }
  validations:
  - message: "cpu and memory limits are required"
    expression: &gt;-
      object.spec.containers.all(c,
        has(c.resources) &amp;&amp; has(c.resources.limits) &amp;&amp;
        has(c.resources.limits.cpu) &amp;&amp; has(c.resources.limits.memory))</pre>
<p>One refuses to open a bucket to public ACLs, the other refuses a Pod without limits. Both do to infrastructure what the schema did to the order.</p>
<p><strong>LLM output, and anything that goes out.</strong> Data from your own DB, a partner API or a model is still untrusted when it flows into another system. An LLM asked for JSON will sometimes return prose, extra fields or an injected instruction. Parse it with the same schema you'd use for a user, and reject or retry. Never pass model output straight into SQL, a shell, or a tool call with side effects.</p>
<p>Every one of these checks can fail. What do you tell the other side?</p>`,
        he: `<p><strong>קבצים.</strong> לא סומכים על הסיומת או על ה-header של <code>Content-Type</code>, כי שניהם בשליטת הלקוח. בודקים את ה-<em>magic bytes</em>, החתימה שבתחילת התוכן: PNG מתחיל ב-<code>89 50 4E 47</code>, ו-PDF ב-<code>%PDF</code>. מגבילים גודל, ועושים re-encode לתמונות, מה שמסיר polyglots (קבצים שתקינים בשני פורמטים) ונתוני GPS מה-EXIF.</p>
<p>אחר כך שומרים את הקובץ בשם אקראי מחוץ ל-web root, סורקים אותו ב-AV ב-bucket של הסגר, ומגישים מדומיין נפרד עם <code>Content-Disposition: attachment</code>.</p>
<p><strong>Config.</strong> שגיאת הקלדה ב-YAML יכולה להפיל פרודקשן בלי שום תוקף. בודקים config מול schema ב-CI ובעליית השירות, כדי שייכשל לפני שהוא מקבל traffic. בתשתית קוראים לזה <strong>policy as code</strong>. ה-policy הראשון קורא Terraform plan ב-CI, והשני רץ בתוך ה-cluster, כשנוצר Pod:</p>
<pre># Conftest (OPA/Rego) — run in CI on Terraform plan JSON
package main
deny contains msg if {
  some r in input.resource_changes
  r.type == "aws_s3_bucket_public_access_block"
  r.change.after.block_public_acls == false
  msg := sprintf("%s must block public ACLs", [r.address])
}
# conftest test plan.json</pre>
<pre># Kyverno — reject Pods without resource limits
apiVersion: policies.kyverno.io/v1
kind: ValidatingPolicy
metadata: { name: require-limits }
spec:
  validationActions: [Deny]
  matchConstraints:
    resourceRules:
    - { apiGroups: [""], apiVersions: [v1], operations: [CREATE, UPDATE], resources: [pods] }
  validations:
  - message: "cpu and memory limits are required"
    expression: &gt;-
      object.spec.containers.all(c,
        has(c.resources) &amp;&amp; has(c.resources.limits) &amp;&amp;
        has(c.resources.limits.cpu) &amp;&amp; has(c.resources.limits.memory))</pre>
<p>אחד מסרב לפתוח bucket ל-ACLs ציבוריים, והשני מסרב ל-Pod בלי limits. שניהם עושים לתשתית את מה שה-schema עשה להזמנה.</p>
<p><strong>פלט של LLM, וכל מה שיוצא החוצה.</strong> מידע מה-DB שלך, מ-API של שותף או ממודל הוא עדיין לא-אמין כשהוא זורם למערכת אחרת. LLM שביקשו ממנו JSON יחזיר לפעמים טקסט חופשי, שדות מיותרים או הוראה מוזרקת. מפרסרים אותו עם אותו schema שהיית משתמש בו למשתמש, ודוחים או מנסים שוב. לעולם לא מעבירים פלט של מודל ישר ל-SQL, ל-shell או ל-tool call עם side effects.</p>
<p>כל אחת מהבדיקות האלה יכולה להיכשל. מה אומרים לצד השני?</p>`
      }
    },
    {
      h: { en: "Saying no well: RFC 9457 problem+json", he: "לסרב בצורה טובה: RFC 9457 problem+json" },
      body: {
        en: `<p>A good validation error tells the <em>client's developer</em> exactly which field is wrong and why, in a form a machine can read, and tells an <em>attacker</em> nothing about your internals. The standard envelope is RFC 9457 (Problem Details, the successor of RFC 7807). In this response, notice who each part is for:</p>
<pre>HTTP/1.1 422 Unprocessable Content
Content-Type: application/problem+json

{
  "type": "https://api.shop.io/problems/validation",
  "title": "Request body is invalid",
  "status": 422,
  "detail": "2 fields failed validation",
  "instance": "/orders",
  "traceId": "4bf92f3577b34da6",
  "errors": [
    { "pointer": "/qty", "code": "too_large",
      "detail": "must be &lt;= 100" },
    { "pointer": "/currency", "code": "enum",
      "detail": "must be one of USD, EUR, ILS" }
  ]
}</pre>
<p><code>code</code> is for the program: it's stable, and a client can switch on it. <code>detail</code> is for people and may change. <code>traceId</code> is for you: stack traces, SQL and internal hostnames stay in the server's log under that ID, and never appear in the response. The list holds <em>all</em> the wrong fields at once, because fixing one per round-trip is miserable. And if you quote the input back, escape it, or the error itself becomes an XSS.</p>
<p>The status code tells the client which kind of problem it is:</p>
<ul>
<li><strong>400</strong>: malformed syntax, not JSON at all.</li>
<li><strong>422</strong>: well-formed but invalid.</li>
<li><strong>409</strong>: a conflict with the current state, for example it already exists.</li>
<li><strong>413</strong>: too large.</li>
<li><strong>415</strong>: wrong content type.</li>
</ul>
<blockquote>💡 Real world: count validation failures per endpoint and per client as a metric. A spike in 422s right after a deploy is the fastest signal that you broke backward compatibility for a client you forgot existed.</blockquote>
<p>Back to the headphones. Instead of one more <code>if</code>, the request becomes an <code>OrderIn</code> that has no room for a price, the price comes from the domain layer, and the client gets a 422 that names the extra field. Remember the order: canonicalize, parse into a type, limit everything, encode on the way out. Next, see how this fits a whole <a href="#/lesson/pr-api-design">API contract</a>, and what to do with the <a href="#/lesson/pr-error-handling">errors that aren't the client's fault</a>.</p>`,
        he: `<p>שגיאת ולידציה טובה אומרת ל<em>מפתח של הלקוח</em> בדיוק איזה שדה שגוי ולמה, במבנה שמכונה יכולה לקרוא, ולא מגלה ל<em>תוקף</em> כלום על המערכת מבפנים. המעטפה הסטנדרטית היא RFC 9457 (Problem Details, היורש של RFC 7807). בתשובה הזאת שים לב למי מיועד כל חלק:</p>
<pre>HTTP/1.1 422 Unprocessable Content
Content-Type: application/problem+json

{
  "type": "https://api.shop.io/problems/validation",
  "title": "Request body is invalid",
  "status": 422,
  "detail": "2 fields failed validation",
  "instance": "/orders",
  "traceId": "4bf92f3577b34da6",
  "errors": [
    { "pointer": "/qty", "code": "too_large",
      "detail": "must be &lt;= 100" },
    { "pointer": "/currency", "code": "enum",
      "detail": "must be one of USD, EUR, ILS" }
  ]
}</pre>
<p><code>code</code> מיועד לתוכנה: הוא יציב, והלקוח יכול לעשות עליו switch. <code>detail</code> מיועד לאנשים ויכול להשתנות. <code>traceId</code> מיועד לך: stack traces, SQL ו-hostnames פנימיים נשארים בלוג של השרת תחת ה-ID הזה, ואף פעם לא מופיעים בתשובה. ברשימה נמצאים <em>כל</em> השדות השגויים בבת אחת, כי לתקן שדה אחד בכל round-trip זה סבל. ואם מחזירים ללקוח את הקלט שלו, עושים לו escaping, אחרת השגיאה עצמה הופכת ל-XSS.</p>
<p>ה-status code אומר ללקוח מה סוג הבעיה:</p>
<ul>
<li><strong>400</strong>: תחביר שבור, בכלל לא JSON.</li>
<li><strong>422</strong>: מבנה תקין אבל תוכן לא חוקי.</li>
<li><strong>409</strong>: התנגשות עם ה-state הנוכחי, למשל כבר קיים.</li>
<li><strong>413</strong>: גדול מדי.</li>
<li><strong>415</strong>: סוג content שגוי.</li>
</ul>
<blockquote>💡 מהשטח: ספור כשלי ולידציה לכל endpoint ולכל לקוח כ-metric. קפיצה ב-422 מיד אחרי deploy היא הסימן הכי מהיר ששברת תאימות לאחור ללקוח ששכחת שקיים.</blockquote>
<p>נחזור לאוזניות. במקום עוד <code>if</code>, הבקשה הופכת ל-<code>OrderIn</code> שאין בו מקום למחיר, המחיר מגיע משכבת ה-domain, והלקוח מקבל 422 עם השם של השדה המיותר. זכור את הסדר: canonicalization, המרה לטיפוס, גבולות לכל דבר, ו-encoding ביציאה. בהמשך תראה איך זה משתלב ב<a href="#/lesson/pr-api-design">חוזה API שלם</a>, ומה עושים עם <a href="#/lesson/pr-error-handling">שגיאות שהן לא באשמת הלקוח</a>.</p>`
      }
    }
  ],
  diagram: `untrusted bytes
     |
 [edge]   size<=1MB, rate, auth, content-type      -> 413/429/401/415
     |
 [parse]  canonicalize -> schema -> typed OrderIn  -> 400/422
     |
 [domain] owner? stock? dates? coupon valid?       -> 403/409/422
     |
 [db]     CHECK, UNIQUE, FK, NOT NULL              -> last line
     |
 [output] encode per sink: HTML / SQL params / shell argv`,
  handsOn: [
    { cmd: "curl -s -X POST localhost:8000/orders -H 'Content-Type: application/json' -d '{\"email\":\"x\",\"qty\":500,\"role\":\"admin\"}' | jq", what: { en: "Send an invalid body with an extra field — expect one 422 listing every bad field, and the extra 'role' rejected, not silently bound.", he: "שולחים body לא תקין עם שדה מיותר — מצפים ל-422 אחד שמפרט כל שדה שגוי, ו-'role' נדחה ולא מתחבר בשקט." } },
    { cmd: "python -c \"import re,time;t=time.time();re.match(r'^(a+)+$','a'*26+'!');print(round(time.time()-t,2),'s')\"", what: { en: "Feel ReDoS: a 27-char input takes seconds with a backtracking regex. Add one 'a' and it roughly doubles.", he: "להרגיש ReDoS: קלט של 27 תווים לוקח שניות עם regex שעושה backtracking. מוסיפים 'a' אחת וזה בערך מכפיל את עצמו." } },
    { cmd: "head -c 8 upload.bin | xxd", what: { en: "Read magic bytes instead of trusting the extension: 89504e47 = PNG, 25504446 = PDF, 504b0304 = ZIP (also docx/xlsx).", he: "קוראים magic bytes במקום לסמוך על הסיומת: 89504e47 = PNG, 25504446 = PDF, 504b0304 = ZIP (גם docx/xlsx)." } },
    { cmd: "conftest test tfplan.json --policy policy/", what: { en: "Run policy-as-code on a Terraform plan (terraform show -json tfplan > tfplan.json) so bad infra fails in CI, not in prod.", he: "מריצים policy-as-code על Terraform plan (terraform show -json tfplan > tfplan.json) כדי שתשתית לא תקינה תיכשל ב-CI ולא בפרודקשן." } }
  ],
  mnemonic: {
    en: "C-P-L-E: Canonicalize, Parse into types, Limit everything, Encode on the way out. And: allow-list, never deny-list.",
    he: "C-P-L-E: Canonicalize, Parse לטיפוסים, Limit לכל דבר, Encode ביציאה. ובנוסף: allow-list, אף פעם לא deny-list."
  },
  pitfalls: [
    { en: "Validating only in the frontend. The API is public the moment it has a URL; curl doesn't run your React form.", he: "ולידציה רק ב-frontend. ה-API ציבורי מהרגע שיש לו URL; ל-curl לא אכפת מהטופס שלך ב-React." },
    { en: "Validating before canonicalizing: checking that a path has no '..' and then URL-decoding it, or comparing usernames before Unicode normalization.", he: "ולידציה לפני canonicalization: בודקים שאין '..' בנתיב ואז עושים לו URL-decode, או משווים שמות משתמש לפני נרמול Unicode." },
    { en: "Accepting unknown fields and binding them straight to an ORM model — mass assignment of role, price, tenant_id.", he: "לקבל שדות לא מוכרים ולחבר אותם ישר למודל ORM — mass assignment של role, price, tenant_id." },
    { en: "No limits: unbounded body size, array length, JSON depth or regex input. Every missing limit is a cheap DoS.", he: "בלי גבולות: גודל body, אורך מערך, עומק JSON או קלט ל-regex בלי תקרה. כל גבול חסר הוא DoS זול." }
  ],
  interview: [
    { q: { en: "What does 'parse, don't validate' mean and why does it matter at scale?", he: "מה זה 'parse, don't validate' ולמה זה חשוב בסקייל?" },
      a: { en: "Instead of checking input and passing the same loose dict around, convert it at the boundary into a type that can only hold valid values (OrderIn with qty 1..100). Downstream code can't forget a check because invalid states are unrepresentable, the compiler/type checker enforces it, and there's exactly one place to change the rules. At scale, with many teams and entry points (HTTP, queue consumers, batch), this prevents the 'someone added a new caller that skipped validation' class of bugs.", he: "במקום לבדוק קלט ולהעביר את אותו dict רופף הלאה, ממירים אותו בגבול לטיפוס שיכול להחזיק רק ערכים תקינים (OrderIn עם qty בין 1 ל-100). קוד בהמשך לא יכול לשכוח בדיקה כי מצבים לא חוקיים פשוט לא ניתנים לייצוג, ה-compiler/type checker אוכף את זה, ויש מקום אחד לשנות בו את החוקים. בסקייל, עם הרבה צוותים ונקודות כניסה (HTTP, consumers של תורים, batch), זה מונע את משפחת הבאגים של 'מישהו הוסיף caller חדש שדילג על הוולידציה'." } },
    { q: { en: "A user can submit a URL and your server fetches a preview. How do you validate it?", he: "משתמש יכול לשלוח URL והשרת מושך ממנו preview. איך עושים ולידציה?" },
      a: { en: "This is SSRF territory. Allowlist schemes (https only), parse with a real URL parser, resolve DNS yourself, reject private/loopback/link-local ranges (10/8, 172.16/12, 192.168/16, 127/8, 169.254/16 incl. the cloud metadata IP, ::1, fc00::/7) after resolution, then connect to that exact IP (prevents DNS rebinding), disable redirects or re-validate each hop, cap response size and time, and run the fetcher in an isolated network segment with no route to internal services or metadata (IMDSv2 / hop limit 1).", he: "זה שטח של SSRF. עושים allowlist ל-schemes (רק https), מפרסרים עם URL parser אמיתי, עושים DNS resolve בעצמך, דוחים טווחים פרטיים/loopback/link-local (10/8, 172.16/12, 192.168/16, 127/8, 169.254/16 כולל IP ה-metadata של הענן, ::1, fc00::/7) אחרי ה-resolve, ואז מתחברים בדיוק ל-IP הזה (מונע DNS rebinding), מכבים redirects או בודקים מחדש כל קפיצה, מגבילים גודל וזמן תגובה, ומריצים את ה-fetcher בסגמנט רשת מבודד בלי route לשירותים פנימיים או ל-metadata (IMDSv2 / hop limit 1)." } }
  ],
  quiz: [
    { q: { en: "A request body is valid JSON, but qty is 500 where the max is 100. Best status code?", he: "ה-body הוא JSON תקין, אבל qty הוא 500 כשהמקסימום 100. מה ה-status code הכי נכון?" },
      options: [ { en: "400 Bad Request", he: "400 Bad Request" }, { en: "422 Unprocessable Content", he: "422 Unprocessable Content" }, { en: "409 Conflict", he: "409 Conflict" }, { en: "500 Internal Server Error", he: "500 Internal Server Error" } ],
      answer: 1, explain: { en: "422 means the syntax was fine but the content failed validation. 400 fits unparseable input; 409 is a conflict with current state.", he: "422 אומר שה-syntax תקין אבל התוכן נכשל בוולידציה. 400 מתאים לקלט שאי אפשר לפרסר; 409 זה התנגשות עם ה-state הנוכחי." } },
    { q: { en: "Why validate a file upload by magic bytes instead of extension?", he: "למה בודקים קובץ שהועלה לפי magic bytes ולא לפי הסיומת?" },
      options: [ { en: "Magic bytes are faster to read", he: "קל יותר לקרוא magic bytes" }, { en: "The extension and Content-Type are client-controlled; the content's signature is what the parser will actually see", he: "הסיומת וה-Content-Type בשליטת הלקוח; החתימה של התוכן היא מה שה-parser באמת יראה" }, { en: "Browsers strip extensions", he: "דפדפנים מורידים סיומות" }, { en: "It's required by HTTP", he: "HTTP מחייב את זה" } ],
      answer: 1, explain: { en: "evil.php renamed to cat.jpg is still PHP. Check the real signature, re-encode, and store safely.", he: "evil.php ששונה ל-cat.jpg הוא עדיין PHP. בודקים את החתימה האמיתית, עושים re-encode ושומרים בצורה בטוחה." } },
    { q: { en: "Which ordering is correct?", he: "איזה סדר נכון?" },
      options: [ { en: "Validate, then canonicalize", he: "ולידציה, ואז canonicalize" }, { en: "Canonicalize, then validate", he: "Canonicalize, ואז ולידציה" }, { en: "Order doesn't matter", he: "הסדר לא משנה" }, { en: "Only canonicalize output", he: "רק לעשות canonicalize לפלט" } ],
      answer: 1, explain: { en: "If you validate first, a later decode/normalize step can turn a 'safe' value into ../ or a homograph.", he: "אם בודקים קודם, שלב decode/normalize מאוחר יותר יכול להפוך ערך 'בטוח' ל-../ או ל-homograph." } },
    { q: { en: "What's the most robust defense against ReDoS on user input?", he: "מה ההגנה הכי חזקה מפני ReDoS על קלט משתמש?" },
      options: [ { en: "A denylist of bad regexes", he: "Denylist של regexes רעים" }, { en: "A linear-time regex engine like RE2 plus input length caps", he: "מנוע regex בזמן לינארי כמו RE2 בתוספת תקרת אורך לקלט" }, { en: "More CPU", he: "יותר CPU" }, { en: "Running the regex twice", he: "להריץ את ה-regex פעמיים" } ],
      answer: 1, explain: { en: "RE2/Go regexp guarantee linear time by design; length caps bound the work for any engine.", he: "RE2/Go regexp מבטיחים זמן לינארי by design; תקרת אורך מגבילה את העבודה בכל מנוע." } }
  ],
  related: ["pr-api-design", "pr-error-handling", "pr-owasp-2025", "pr-security-owasp", "pr-encoding-serialization", "flow-file-upload"]
});

INFRA.lessons.push({
  id: "pr-api-design",
  track: "principal",
  order: 111,
  icon: "📐",
  level: 3,
  minutes: 18,
  title: { en: "API Design Review: REST Conventions a Principal Signs Off On", he: "API Design Review: מוסכמות REST ש-Principal חותם עליהן" },
  tldr: {
    en: "An API is a contract you can't take back: model resources, use status codes precisely, standardize errors, pagination and concurrency, design for retries and long operations, write the OpenAPI first and lint it, and only ever make backward-compatible changes.",
    he: "API הוא חוזה שאי אפשר לקחת בחזרה: ממדלים resources, משתמשים ב-status codes בדיוק, מתקננים שגיאות, pagination ו-concurrency, מתכננים ל-retries ולפעולות ארוכות, כותבים את ה-OpenAPI קודם ועושים לו lint, ועושים רק שינויים תואמים לאחור."
  },
  intro: {
    en: `<p>A partner is about to connect to your orders API, and you're asked to sign off on it. It works. But the list of orders returns everything in one response, errors arrive as 200 with <code>{"success": false}</code>, and a developer says "we'll fix it after the launch". Once the partner's code depends on this API, a fix is a breaking change.</p>
<p>So this is the last cheap moment. The lesson follows the questions you'd ask in that review, from names and status codes to versions and automatic checks, and ends with a checklist. By the end you'll be able to read an API and say what must change before anyone uses it.</p>`,
    he: `<p>שותף עומד להתחבר ל-API של ההזמנות שלך, ומבקשים ממך לאשר אותו. הוא עובד. אבל רשימת ההזמנות מחזירה הכול בתשובה אחת, שגיאות מגיעות כ-200 עם <code>{"success": false}</code>, ומפתח אומר "נתקן אחרי ההשקה". מהרגע שהקוד של השותף תלוי ב-API הזה, כל תיקון הוא שינוי שובר.</p>
<p>לכן זה הרגע הזול האחרון. השיעור עוקב אחרי השאלות שהיית שואל ב-review הזה, משמות ו-status codes ועד גרסאות ובדיקות אוטומטיות, ונגמר ב-checklist. בסוף תדע לקרוא API ולהגיד מה חייב להשתנות לפני שמישהו משתמש בו.</p>`
  },
  analogy: {
    en: "A public API is like the electrical socket standard in your country. Once millions of appliances are plugged in, you can add a new socket type next to the old one, but you can never change the shape of the old one — every toaster in the country would stop working. Good API design is choosing the plug shape carefully on day one, because you'll live with it for a decade.",
    he: "API ציבורי זה כמו תקן השקע החשמלי במדינה. ברגע שמיליוני מכשירים מחוברים, אפשר להוסיף סוג שקע חדש ליד הישן, אבל אי אפשר לשנות את צורת הישן — כל טוסטר במדינה יפסיק לעבוד. API design טוב זה לבחור את צורת התקע בזהירות ביום הראשון, כי תחיה איתה עשור."
  },
  sections: [
    {
      h: { en: "Nouns, IDs and methods", he: "שמות עצם, IDs ו-methods" },
      body: {
        en: `<p>Begin with the names. Model <strong>nouns</strong> (resources) and let the HTTP methods be the verbs. Look at how few patterns are enough for a whole orders API:</p>
<pre>GET    /v1/orders?status=paid&amp;limit=50   list (filter + page)
POST   /v1/orders                         create  -&gt; 201 + Location
GET    /v1/orders/ord_8Fk2                read
PATCH  /v1/orders/ord_8Fk2                partial update
PUT    /v1/orders/ord_8Fk2                full replace (idempotent)
DELETE /v1/orders/ord_8Fk2                delete  -&gt; 204
GET    /v1/customers/cus_1/orders         one level of nesting
POST   /v1/orders/ord_8Fk2/cancel         action that isn't CRUD</pre>
<p>Collections are plural, paths are lowercase with hyphens, and nesting is at most one level deep. For JSON choose camelCase or snake_case, one of them, and lint for it. The last line is an action that isn't CRUD, like <code>cancel</code>, <code>refund</code> or <code>retry</code>. A POST on a sub-resource is fine for it, and better than <code>PATCH status=cancelled</code> with hidden side effects.</p>
<p>The IDs have a prefix and are opaque (<code>ord_</code>, <code>cus_</code>, Stripe-style). That makes logs readable, and nobody can guess the next ID.</p>
<p>The method is also a promise. "Safe" means that the call changes nothing, and "idempotent" that calling twice has the same effect as calling once:</p>
<table>
<tr><th>Method</th><th>Safe</th><th>Idempotent</th><th>Typical success</th></tr>
<tr><td>GET / HEAD</td><td>✓</td><td>✓</td><td>200 / 304</td></tr>
<tr><td>PUT</td><td>✗</td><td>✓</td><td>200 / 204</td></tr>
<tr><td>DELETE</td><td>✗</td><td>✓</td><td>204 (and 404 or 204 on repeat — document which)</td></tr>
<tr><td>POST</td><td>✗</td><td>✗ (make it so with Idempotency-Key)</td><td>201 / 202</td></tr>
<tr><td>PATCH</td><td>✗</td><td>✗ (unless JSON Merge Patch on absolute values)</td><td>200</td></tr>
</table>
<p>The third column decides whether a client may send the request again after a timeout. The row to worry about is POST, and we'll return to it. The last column is already about the answer.</p>`,
        he: `<p>נתחיל מהשמות. ממדלים <strong>שמות עצם</strong> (resources), ונותנים ל-methods של HTTP להיות הפעלים. ראה כמה מעט תבניות מספיקות ל-API שלם של הזמנות:</p>
<pre>GET    /v1/orders?status=paid&amp;limit=50   list (filter + page)
POST   /v1/orders                         create  -&gt; 201 + Location
GET    /v1/orders/ord_8Fk2                read
PATCH  /v1/orders/ord_8Fk2                partial update
PUT    /v1/orders/ord_8Fk2                full replace (idempotent)
DELETE /v1/orders/ord_8Fk2                delete  -&gt; 204
GET    /v1/customers/cus_1/orders         one level of nesting
POST   /v1/orders/ord_8Fk2/cancel         action that isn't CRUD</pre>
<p>ה-collections ברבים, ה-paths באותיות קטנות עם מקפים, והקינון הוא רמה אחת לכל היותר. ל-JSON בחר camelCase או snake_case, אחד מהם, ועשה לזה lint. השורה האחרונה היא פעולה שהיא לא CRUD, כמו <code>cancel</code>, <code>refund</code> או <code>retry</code>. מתאים לה POST על sub-resource, וזה עדיף על <code>PATCH status=cancelled</code> עם side effects נסתרים.</p>
<p>ל-IDs יש prefix והם אטומים (<code>ord_</code>, <code>cus_</code>, בסגנון Stripe). זה הופך את הלוגים לקריאים, ואף אחד לא יכול לנחש את ה-ID הבא.</p>
<p>גם ה-method הוא הבטחה. "Safe" אומר שהקריאה לא משנה כלום, ו-"idempotent" אומר שלשתי קריאות יש אותה השפעה כמו לאחת:</p>
<table>
<tr><th>Method</th><th>Safe</th><th>Idempotent</th><th>הצלחה טיפוסית</th></tr>
<tr><td>GET / HEAD</td><td>✓</td><td>✓</td><td>200 / 304</td></tr>
<tr><td>PUT</td><td>✗</td><td>✓</td><td>200 / 204</td></tr>
<tr><td>DELETE</td><td>✗</td><td>✓</td><td>204 (ובפעם השנייה 404 או 204 — מתעדים איזה)</td></tr>
<tr><td>POST</td><td>✗</td><td>✗ (הופכים לכזה עם Idempotency-Key)</td><td>201 / 202</td></tr>
<tr><td>PATCH</td><td>✗</td><td>✗ (אלא אם JSON Merge Patch על ערכים מוחלטים)</td><td>200</td></tr>
</table>
<p>העמודה השלישית קובעת אם מותר ללקוח לשלוח את הבקשה שוב אחרי timeout. השורה המדאיגה היא POST, ונחזור אליה. העמודה האחרונה כבר עוסקת בתשובה.</p>`
      }
    },
    {
      h: { en: "Status codes: what the client should do next", he: "Status codes: מה הלקוח צריך לעשות עכשיו" },
      body: {
        en: `<p>A status code is an instruction to a program that will never read your docs. So read the table from the right column: what do you want the client to do?</p>
<table>
<tr><th>Code</th><th>Meaning</th><th>Client should…</th></tr>
<tr><td>201 Created</td><td>New resource; send <code>Location</code></td><td>Store the ID</td></tr>
<tr><td>202 Accepted</td><td>Queued for async work</td><td>Poll the status URL / wait for webhook</td></tr>
<tr><td>204 No Content</td><td>Done, nothing to return</td><td>—</td></tr>
<tr><td>400</td><td>Malformed request</td><td>Fix the code, don't retry</td></tr>
<tr><td>401</td><td>Not authenticated (missing/expired token)</td><td>Refresh token, retry once</td></tr>
<tr><td>403</td><td>Authenticated but not allowed</td><td>Don't retry; show "no access"</td></tr>
<tr><td>404</td><td>Not found — <em>or</em> exists but you mustn't know (avoid leaking)</td><td>Don't retry</td></tr>
<tr><td>409</td><td>Conflict with current state (duplicate, wrong state)</td><td>Re-read, decide</td></tr>
<tr><td>412</td><td>Precondition failed (If-Match ETag stale)</td><td>Re-read, re-apply, retry</td></tr>
<tr><td>422</td><td>Valid syntax, invalid content</td><td>Fix input</td></tr>
<tr><td>429</td><td>Rate limited; send <code>Retry-After</code></td><td>Back off, retry later</td></tr>
<tr><td>500</td><td>Bug on our side</td><td>Retry with backoff if idempotent</td></tr>
<tr><td>503</td><td>Overloaded / maintenance; <code>Retry-After</code></td><td>Back off, retry</td></tr>
</table>
<p>Three groups come out of it: fix your request, read again and decide, or wait and retry. This <em>retryability</em> is part of your contract, because SDKs and gateways will build retry logic on it.</p>
<p>All errors share one envelope, RFC 9457 <code>application/problem+json</code>, with a stable <code>type</code>/<code>code</code>, a <code>detail</code> for people and a <code>traceId</code> (see <a href="#/lesson/pr-input-validation">input validation</a>).</p>
<blockquote>⚠️ Production tip: returning 200 with <code>{"success": false}</code> misleads proxies, CDNs, monitors and retry libraries, which all key off the status code. Your error-rate SLO will show 0% errors during an outage.</blockquote>
<p>That's one item on our review list. The other was the list that returns everything.</p>`,
        he: `<p>ה-status code הוא הוראה לתוכנה שלעולם לא תקרא את ה-docs שלך. לכן קרא את הטבלה מהעמודה האחרונה: מה אתה רוצה שהלקוח יעשה?</p>
<table>
<tr><th>Code</th><th>משמעות</th><th>מה הלקוח צריך לעשות</th></tr>
<tr><td>201 Created</td><td>Resource חדש; שולחים <code>Location</code></td><td>לשמור את ה-ID</td></tr>
<tr><td>202 Accepted</td><td>נכנס לתור לעבודה אסינכרונית</td><td>לעשות poll ל-status URL / לחכות ל-webhook</td></tr>
<tr><td>204 No Content</td><td>בוצע, אין מה להחזיר</td><td>—</td></tr>
<tr><td>400</td><td>בקשה שבורה</td><td>לתקן את הקוד, לא לנסות שוב</td></tr>
<tr><td>401</td><td>לא מזוהה (token חסר/פג)</td><td>לרענן token, לנסות פעם אחת</td></tr>
<tr><td>403</td><td>מזוהה אבל אין הרשאה</td><td>לא לנסות שוב; להראות "אין גישה"</td></tr>
<tr><td>404</td><td>לא נמצא — <em>או</em> קיים אבל אסור לך לדעת (כדי לא לדלוף)</td><td>לא לנסות שוב</td></tr>
<tr><td>409</td><td>התנגשות עם ה-state (כפילות, מצב לא נכון)</td><td>לקרוא מחדש ולהחליט</td></tr>
<tr><td>412</td><td>Precondition failed (ETag ב-If-Match לא עדכני)</td><td>לקרוא מחדש, להחיל שוב, לנסות</td></tr>
<tr><td>422</td><td>Syntax תקין, תוכן לא חוקי</td><td>לתקן את הקלט</td></tr>
<tr><td>429</td><td>Rate limit; שולחים <code>Retry-After</code></td><td>Back off, לנסות אחר כך</td></tr>
<tr><td>500</td><td>באג אצלנו</td><td>Retry עם backoff אם הפעולה idempotent</td></tr>
<tr><td>503</td><td>עומס / תחזוקה; <code>Retry-After</code></td><td>Back off, לנסות שוב</td></tr>
</table>
<p>יוצאות מזה שלוש קבוצות: תקן את הבקשה, קרא שוב והחלט, או חכה ונסה שוב. השאלה <em>האם מותר לנסות שוב</em> היא חלק מהחוזה, כי SDKs ו-gateways יבנו עליה לוגיקת retry.</p>
<p>לכל השגיאות מעטפה אחת, RFC 9457 <code>application/problem+json</code>, עם <code>type</code>/<code>code</code> יציב, <code>detail</code> לאנשים ו-<code>traceId</code> (ראה <a href="#/lesson/pr-input-validation">ולידציה של קלט</a>).</p>
<blockquote>⚠️ טיפ לפרודקשן: החזרה של 200 עם <code>{"success": false}</code> מטעה proxies, CDNs, מוניטורים וספריות retry, כי כולם מסתכלים על ה-status code. ה-SLO של אחוז השגיאות שלך יראה 0% שגיאות בזמן outage.</blockquote>
<p>זה סעיף אחד ברשימה שלנו ל-review. הסעיף השני היה הרשימה שמחזירה הכול.</p>`
      }
    },
    {
      h: { en: "Big lists, two writers, retries and slow work", he: "רשימות גדולות, שני כותבים, retries ועבודה איטית" },
      body: {
        en: `<p><strong>Lists.</strong> Paginate from day one, because adding it later is a breaking change. Use a cursor (<a href="#/lesson/pr-ids-pagination">keyset pagination</a>), a maximum <code>limit</code> (e.g. 100), a stable sort with a tie-breaker, and filters as query params:</p>
<pre>GET /v1/orders?status=paid&amp;created_gte=2026-11-01
             &amp;sort=-created_at&amp;limit=50&amp;cursor=eyJpZCI6...
200 { "data": [...], "next_cursor": "eyJpZCI6...", "has_more": true }</pre>
<p>The client sends <code>next_cursor</code> back as it is, without looking inside, so you can change what's in it.</p>
<p><strong>Two writers.</strong> Two people open the same document, and the second save silently deletes the first one's work. With <strong>optimistic concurrency</strong> each write says which version it is based on. Follow <code>"v7"</code>:</p>
<pre>GET  /v1/docs/42           -&gt; 200  ETag: "v7"
PUT  /v1/docs/42  If-Match: "v7"   -&gt; 200 ETag: "v8"
PUT  /v1/docs/42  If-Match: "v7"   -&gt; 412 Precondition Failed</pre>
<p>The second PUT was based on a version that no longer exists, so it gets 412 and its author reads again before writing.</p>
<p><strong>Retries.</strong> Here is the POST from the table. Every POST that creates or charges accepts an <code>Idempotency-Key</code> header (see <a href="#/lesson/pr-idempotency">idempotency</a>), so a timeout and a retry never charge twice.</p>
<p><strong>Slow work.</strong> An export or a video transcode can take 5 minutes, and the load balancer closes the connection after 60 s. Don't hold the request open. Return 202 and a resource that represents the operation:</p>
<pre>POST /v1/exports            -&gt; 202 Location: /v1/operations/op_9
GET  /v1/operations/op_9    -&gt; 200 {"status":"running","progress":0.4}
GET  /v1/operations/op_9    -&gt; 200 {"status":"succeeded",
                                    "result":"/v1/exports/exp_3"}</pre>
<p>The client polls the operation until it finds the link to the result.</p>
<p><strong>Bulk.</strong> <code>POST /v1/orders:batch</code> takes up to N items and returns 200 with a result per item (<code>{index, status, id | error}</code>), or 207 Multi-Status, so one bad row doesn't fail 999 good ones. Document whether the batch is atomic.</p>
<p><strong>Webhooks</strong> are part of the API too: signed (HMAC with a timestamp), with a versioned payload, delivered at least once with retries over ~3 days, with an event ID for dedupe and a way to resend.</p>
<p>All this is still a draft that you can change. What about after the launch?</p>`,
        he: `<p><strong>רשימות.</strong> עושים pagination מהיום הראשון, כי להוסיף אותו אחר כך זה שינוי שובר. משתמשים ב-cursor (<a href="#/lesson/pr-ids-pagination">keyset pagination</a>), ב-<code>limit</code> מקסימלי (למשל 100), במיון יציב עם tie-breaker ובפילטרים כ-query params:</p>
<pre>GET /v1/orders?status=paid&amp;created_gte=2026-11-01
             &amp;sort=-created_at&amp;limit=50&amp;cursor=eyJpZCI6...
200 { "data": [...], "next_cursor": "eyJpZCI6...", "has_more": true }</pre>
<p>הלקוח מחזיר את <code>next_cursor</code> כמו שהוא, בלי להסתכל פנימה, ולכן אתה יכול לשנות את מה שיש בו.</p>
<p><strong>שני כותבים.</strong> שני אנשים פותחים את אותו מסמך, והשמירה השנייה מוחקת בשקט את העבודה של הראשון. עם <strong>optimistic concurrency</strong> כל כתיבה אומרת על איזו גרסה היא מבוססת. עקוב אחרי <code>"v7"</code>:</p>
<pre>GET  /v1/docs/42           -&gt; 200  ETag: "v7"
PUT  /v1/docs/42  If-Match: "v7"   -&gt; 200 ETag: "v8"
PUT  /v1/docs/42  If-Match: "v7"   -&gt; 412 Precondition Failed</pre>
<p>ה-PUT השני התבסס על גרסה שכבר לא קיימת, ולכן הוא מקבל 412, והכותב שלו קורא שוב לפני שהוא כותב.</p>
<p><strong>Retries.</strong> הנה ה-POST מהטבלה. כל POST שיוצר משהו או מחייב כסף מקבל header בשם <code>Idempotency-Key</code> (ראה <a href="#/lesson/pr-idempotency">אידמפוטנטיות</a>), כך ש-timeout ואחריו retry אף פעם לא מחייבים פעמיים.</p>
<p><strong>עבודה איטית.</strong> export או transcode של וידאו יכולים לקחת 5 דקות, וה-load balancer סוגר את החיבור אחרי 60 שניות. לא מחזיקים את הבקשה פתוחה. מחזירים 202 ו-resource שמייצג את הפעולה:</p>
<pre>POST /v1/exports            -&gt; 202 Location: /v1/operations/op_9
GET  /v1/operations/op_9    -&gt; 200 {"status":"running","progress":0.4}
GET  /v1/operations/op_9    -&gt; 200 {"status":"succeeded",
                                    "result":"/v1/exports/exp_3"}</pre>
<p>הלקוח עושה poll לפעולה עד שהוא מוצא את הקישור לתוצאה.</p>
<p><strong>Bulk.</strong> <code>POST /v1/orders:batch</code> מקבל עד N פריטים ומחזיר 200 עם תוצאה לכל פריט (<code>{index, status, id | error}</code>), או 207 Multi-Status, כדי ששורה רעה אחת לא תכשיל 999 טובות. מתעדים אם ה-batch אטומי.</p>
<p><strong>Webhooks</strong> הם גם חלק מה-API: חתומים (HMAC עם timestamp), עם payload שיש לו גרסה, מסירה של לפחות פעם אחת עם retries לאורך 3 ימים בערך, event ID ל-dedupe ודרך לשלוח שוב.</p>
<p>כל זה עדיין טיוטה שאפשר לשנות. ומה אחרי ההשקה?</p>`
      }
    },
    {
      h: { en: "After the launch: what you may still change", he: "אחרי ההשקה: מה עוד מותר לשנות" },
      body: {
        en: `<p><strong>Safe (backward compatible):</strong> adding an endpoint, an optional request field or a response field, and relaxing a validation. A new enum value is safe <em>only if</em> clients were told to tolerate unknown values.</p>
<p><strong>Breaking:</strong> removing or renaming a field, changing its type (<code>id</code> from int to string), making an optional field required, tightening a validation, and changing a default, an error code or its meaning, the pagination, or the order of positional fields.</p>
<p>The safe list holds only if clients are <strong>tolerant readers</strong>: they ignore unknown fields and handle unknown enum values. Write that in your API guidelines and build it into your SDKs.</p>
<p>When you must break something, you need a new version. There are three common ways to say which version a request wants:</p>
<table>
<tr><th>Versioning style</th><th>Example</th><th>Notes</th></tr>
<tr><td>URL major</td><td><code>/v1/orders</code></td><td>Most common, obvious, cache-friendly</td></tr>
<tr><td>Header</td><td><code>Accept: application/vnd.shop.v2+json</code></td><td>Clean URLs, harder to test in a browser</td></tr>
<tr><td>Dated (Stripe)</td><td><code>Stripe-Version: 2026-10-28.endive</code></td><td>Account pinned to a date; server transforms responses per version</td></tr>
</table>
<p>Whatever you choose, the old version has to end one day. Announce it, add headers to its responses, measure who still calls it, contact them, and only then turn it off. These are the headers:</p>
<pre>Deprecation: @1767225600          (RFC 9745, Unix time)
Sunset: Fri, 30 Apr 2027 00:00:00 GMT   (RFC 8594)
Link: &lt;https://docs.shop.io/migrate-v2&gt;; rel="deprecation"</pre>
<p><code>Deprecation</code> says since when the version is deprecated, and <code>Sunset</code> says when it stops working.</p>
<blockquote>💡 Real world: you cannot deprecate what you can't see. Log API version, endpoint and client ID (API key / OAuth client) on every request, and build a dashboard "who still calls v1" before you announce anything.</blockquote>
<p>These are a lot of rules for one reviewer to remember. Which of them can a machine check?</p>`,
        he: `<p><strong>בטוח (תואם לאחור):</strong> להוסיף endpoint, שדה אופציונלי בבקשה או שדה בתשובה, ולהקל ולידציה. ערך חדש ב-enum בטוח <em>רק אם</em> אמרו ללקוחות לסבול ערכים לא מוכרים.</p>
<p><strong>שובר:</strong> להסיר שדה או לשנות את שמו, לשנות טיפוס (<code>id</code> מ-int ל-string), להפוך שדה אופציונלי לחובה, להחמיר ולידציה, ולשנות default, קוד שגיאה או המשמעות שלו, את ה-pagination או את הסדר של שדות פוזיציונליים.</p>
<p>הרשימה הבטוחה נכונה רק אם הלקוחות הם <strong>tolerant readers</strong>: מתעלמים משדות לא מוכרים ומטפלים בערכי enum לא מוכרים. כתוב את זה ב-API guidelines ובנה את זה לתוך ה-SDKs.</p>
<p>כשחייבים לשבור משהו, צריך גרסה חדשה. יש שלוש דרכים מקובלות להגיד איזו גרסה הבקשה רוצה:</p>
<table>
<tr><th>סגנון versioning</th><th>דוגמה</th><th>הערות</th></tr>
<tr><td>Major ב-URL</td><td><code>/v1/orders</code></td><td>הכי נפוץ, ברור, ידידותי ל-cache</td></tr>
<tr><td>Header</td><td><code>Accept: application/vnd.shop.v2+json</code></td><td>URLs נקיים, קשה יותר לבדוק בדפדפן</td></tr>
<tr><td>לפי תאריך (Stripe)</td><td><code>Stripe-Version: 2026-10-28.endive</code></td><td>החשבון נעול לתאריך; השרת ממיר תשובות לפי גרסה</td></tr>
</table>
<p>בכל דרך שתבחר, הגרסה הישנה צריכה להיגמר יום אחד. מכריזים, מוסיפים headers לתשובות שלה, מודדים מי עדיין קורא לה, יוצרים איתו קשר, ורק אז מכבים. אלה ה-headers:</p>
<pre>Deprecation: @1767225600          (RFC 9745, Unix time)
Sunset: Fri, 30 Apr 2027 00:00:00 GMT   (RFC 8594)
Link: &lt;https://docs.shop.io/migrate-v2&gt;; rel="deprecation"</pre>
<p><code>Deprecation</code> אומר ממתי הגרסה נחשבת מיושנת, ו-<code>Sunset</code> אומר מתי היא מפסיקה לעבוד.</p>
<blockquote>💡 מהשטח: אי אפשר לעשות deprecation למה שלא רואים. רושמים API version, endpoint ו-client ID (API key / OAuth client) על כל בקשה, ובונים dashboard של "מי עדיין קורא ל-v1" לפני שמכריזים על משהו.</blockquote>
<p>אלה הרבה כללים ל-reviewer אחד. את מה מהם יכולה מכונה לבדוק?</p>`
      }
    },
    {
      h: { en: "Let a robot check the rules, and bring a checklist for the rest", he: "רובוט בודק את הכללים, ו-checklist לכל השאר" },
      body: {
        en: `<p>A machine can check whatever is written down, so write the contract before the code. An <strong>OpenAPI</strong> file is reviewed in a PR like any code, and from it you generate mocks for the frontend, server stubs and SDKs (openapi-generator, Kiota). Here is one endpoint, and then rules for Spectral, a linter for such files:</p>
<pre>openapi: 3.1.0
info: { title: Orders API, version: "1.4.0" }
paths:
  /v1/orders/{id}:
    get:
      operationId: getOrder
      parameters:
        - { name: id, in: path, required: true,
            schema: { type: string, pattern: "^ord_" } }
      responses:
                "200": { description: The order, content: { application/json:
                 { schema: { $ref: "#/components/schemas/Order" } } } }
        "404": { $ref: "#/components/responses/Problem" }</pre>
<pre># .spectral.yaml
extends: ["spectral:oas"]
rules:
    operation-operationId: error
  paths-kebab-case:
    severity: error
    given: "$.paths"
    then: { field: "@key", function: pattern,
            functionOptions: { match: "^(/([a-z0-9:-]+|{[^}]+}))+$" } }
  no-200-on-post:
    given: "$.paths[*].post.responses"
    then: { field: "200", function: falsy }</pre>
<p>The two marked <code>error</code> fail the build. The rule about POST gives only a warning by default, because a batch may rightly answer 200. Another tool compares versions: <code>oasdiff breaking old.yaml new.yaml</code> finds removed fields and new required params, and with <code>--fail-on ERR</code> it stops the PR.</p>
<p>Not every API is REST, but the same thinking applies:</p>
<ul>
<li><strong>gRPC:</strong> never reuse or renumber protobuf field numbers (mark removed ones <code>reserved</code>), and add fields freely. Use <code>google.rpc.Status</code> codes (<code>UNAVAILABLE</code> is retryable, <code>INVALID_ARGUMENT</code> isn't), and set a deadline on every call.</li>
<li><strong>GraphQL:</strong> evolve without versions: add fields and mark old ones <code>@deprecated</code>. Enforce query depth and complexity limits and persisted queries, or one query can scan your DB.</li>
</ul>
<p>What's left needs a person. This is <strong>the principal's API review checklist</strong>:</p>
<ol>
<li>Resources and IDs make sense to an outsider? Consistent naming and casing?</li>
<li>Every list paginated with a max limit? Stable sort?</li>
<li>Every create/charge idempotent? Concurrency control (ETag) where two writers can collide?</li>
<li>Status codes correct and documented as retryable or not? One error envelope?</li>
<li>AuthN/AuthZ per endpoint; object-level checks (no IDOR, reading someone else's object by its ID); tenant scoping?</li>
<li>Limits: body size, rate limits, batch size, timeouts; long work is async (202)?</li>
<li>Compatibility: only additive changes; tolerant readers; deprecation plan?</li>
<li>Observability: request ID, client ID and version logged; per-endpoint SLOs?</li>
</ol>
<p>Our orders API fails items 2 and 4, and now you can explain why both must be fixed before the partner connects. Remember: adding is easy and changing is almost impossible, so spend your time on the shape. The natural next steps are <a href="#/lesson/pr-idempotency">idempotency</a>, which makes the retries safe, and <a href="#/lesson/pr-ids-pagination">IDs and pagination</a>.</p>`,
        he: `<p>מכונה יכולה לבדוק את מה שכתוב, אז כותבים את החוזה לפני הקוד. קובץ <strong>OpenAPI</strong> עובר review ב-PR כמו כל קוד, וממנו מייצרים mocks ל-frontend, server stubs ו-SDKs (openapi-generator, Kiota). הנה endpoint אחד, ואחריו כללים ל-Spectral, linter לקבצים כאלה:</p>
<pre>openapi: 3.1.0
info: { title: Orders API, version: "1.4.0" }
paths:
  /v1/orders/{id}:
    get:
      operationId: getOrder
      parameters:
        - { name: id, in: path, required: true,
            schema: { type: string, pattern: "^ord_" } }
      responses:
                "200": { description: The order, content: { application/json:
                 { schema: { $ref: "#/components/schemas/Order" } } } }
        "404": { $ref: "#/components/responses/Problem" }</pre>
<pre># .spectral.yaml
extends: ["spectral:oas"]
rules:
    operation-operationId: error
  paths-kebab-case:
    severity: error
    given: "$.paths"
    then: { field: "@key", function: pattern,
            functionOptions: { match: "^(/([a-z0-9:-]+|{[^}]+}))+$" } }
  no-200-on-post:
    given: "$.paths[*].post.responses"
    then: { field: "200", function: falsy }</pre>
<p>שני הכללים שמסומנים <code>error</code> מפילים את ה-build. הכלל על POST נותן כברירת מחדל רק אזהרה, כי batch יכול בצדק לענות 200. כלי אחר משווה גרסאות: <code>oasdiff breaking old.yaml new.yaml</code> מוצא שדות שהוסרו ופרמטרים חדשים שהם חובה, ועם <code>--fail-on ERR</code> הוא עוצר את ה-PR.</p>
<p>לא כל API הוא REST, אבל אותה חשיבה תקפה:</p>
<ul>
<li><strong>gRPC:</strong> אף פעם לא ממחזרים או ממספרים מחדש field numbers ב-protobuf (מסמנים שדות שהוסרו כ-<code>reserved</code>), ומוסיפים שדות בחופשיות. משתמשים בקודים של <code>google.rpc.Status</code> (על <code>UNAVAILABLE</code> מותר retry, על <code>INVALID_ARGUMENT</code> לא), ושמים deadline על כל קריאה.</li>
<li><strong>GraphQL:</strong> מתפתחים בלי גרסאות: מוסיפים שדות ומסמנים ישנים ב-<code>@deprecated</code>. אוכפים מגבלות עומק ומורכבות ו-persisted queries, אחרת שאילתה אחת יכולה לסרוק לך את ה-DB.</li>
</ul>
<p>מה שנשאר צריך אדם. זה <strong>ה-checklist של Principal ל-API review</strong>:</p>
<ol>
<li>ה-resources וה-IDs הגיוניים למישהו מבחוץ? שמות ו-casing עקביים?</li>
<li>כל רשימה עם pagination ו-limit מקסימלי? מיון יציב?</li>
<li>כל יצירה או חיוב אידמפוטנטיים? בקרת concurrency (ETag) איפה ששני כותבים יכולים להתנגש?</li>
<li>Status codes נכונים ומתועדים כ-retryable או לא? מעטפת שגיאה אחת?</li>
<li>AuthN/AuthZ לכל endpoint; בדיקות ברמת אובייקט (בלי IDOR, קריאה של אובייקט של מישהו אחר לפי ה-ID שלו); scoping לפי tenant?</li>
<li>גבולות: גודל body, rate limits, גודל batch, timeouts; עבודה ארוכה היא async (202)?</li>
<li>תאימות: רק שינויים שמוסיפים; tolerant readers; תוכנית deprecation?</li>
<li>Observability: request ID, client ID וגרסה נרשמים; SLO לכל endpoint?</li>
</ol>
<p>ה-API של ההזמנות שלנו נכשל בסעיפים 2 וגם 4, ועכשיו אתה יכול להסביר למה חייבים לתקן את שניהם לפני שהשותף מתחבר. זכור: להוסיף קל ולשנות כמעט בלתי אפשרי, אז השקע את הזמן בצורה. הצעדים הבאים הם <a href="#/lesson/pr-idempotency">אידמפוטנטיות</a>, שהופכת את ה-retries לבטוחים, ו-<a href="#/lesson/pr-ids-pagination">IDs ו-pagination</a>.</p>`
      }
    }
  ],
  diagram: `client SDK ──HTTPS──> gateway (auth, rate limit 429, size 413)
                          │
                          v
                   /v1/orders  ──POST + Idempotency-Key──> 201 Location
                          │
             GET ?cursor  │  PUT If-Match:"v7" ──> 200 | 412
                          │
   POST /v1/exports ──> 202 ──> /v1/operations/op_9 (poll) ──> done
                          │
                  webhooks (HMAC signed, retried, event id)

contract: openapi.yaml ──spectral lint──oasdiff breaking──> CI gate`,
  handsOn: [
    { cmd: "npx @stoplight/spectral-cli lint openapi.yaml", what: { en: "Lint your OpenAPI spec against the built-in ruleset plus your own conventions (casing, operationId, error schema).", he: "עושים lint ל-OpenAPI spec מול ה-ruleset המובנה ועוד המוסכמות שלך (casing, operationId, schema לשגיאות)." } },
    { cmd: "oasdiff breaking openapi-main.yaml openapi-pr.yaml --fail-on ERR", what: { en: "Fail CI when a PR removes a field, changes a type or adds a required parameter.", he: "מפילים את ה-CI כש-PR מסיר שדה, משנה טיפוס או מוסיף פרמטר חובה." } },
    { cmd: "curl -i https://api.github.com/repos/octocat/hello-world -H 'If-None-Match: \"abc\"'", what: { en: "See a real API's ETag, cache and rate-limit headers (x-ratelimit-remaining); repeat with the returned ETag to get 304 Not Modified.", he: "רואים ETag, cache ו-headers של rate limit (x-ratelimit-remaining) של API אמיתי; חוזרים עם ה-ETag שקיבלת ומקבלים 304 Not Modified." } },
    { cmd: "npx @openapitools/openapi-generator-cli generate -i openapi.yaml -g typescript-fetch -o sdk/", what: { en: "Generate a typed client SDK from the contract — the same spec drives docs, mocks, stubs and SDKs.", he: "מייצרים SDK typed מהחוזה — אותו spec מייצר docs, mocks, stubs ו-SDKs." } }
  ],
  mnemonic: {
    en: "N-S-E-P-I-C: Nouns, Status codes, one Error shape, Pagination, Idempotency, Compatibility. An API is a socket standard — add sockets, never reshape them.",
    he: "N-S-E-P-I-C: Nouns, Status codes, צורת Error אחת, Pagination, Idempotency, Compatibility. API הוא תקן שקע — מוסיפים שקעים, לא משנים צורה."
  },
  pitfalls: [
    { en: "Shipping a list endpoint without pagination 'because there are only 20 items'. A year later there are 2 million and adding pagination breaks every client.", he: "לשחרר endpoint של רשימה בלי pagination 'כי יש רק 20 פריטים'. שנה אחר כך יש 2 מיליון ולהוסיף pagination שובר כל לקוח." },
    { en: "Returning 200 for errors or 500 for client mistakes — retries hammer you on 500s that will never succeed, and monitors stay green during real outages.", he: "להחזיר 200 על שגיאות או 500 על טעויות של הלקוח — retries דופקים אותך על 500 שלעולם לא יצליחו, והמוניטורים נשארים ירוקים בזמן outage אמיתי." },
    { en: "Leaking internal models: exposing DB column names, auto-increment IDs and every ORM field makes the schema impossible to evolve and enables IDOR guessing.", he: "לחשוף מודלים פנימיים: שמות עמודות ב-DB, IDs רציפים וכל שדה של ה-ORM הופכים את ה-schema לבלתי ניתן לשינוי ומאפשרים ניחוש IDOR." },
    { en: "'Small' breaking changes without a version: renaming a field, adding a required parameter, changing an enum's meaning. Someone's integration breaks at 3 AM.", he: "שינויים שוברים 'קטנים' בלי גרסה: לשנות שם שדה, להוסיף פרמטר חובה, לשנות משמעות של enum. האינטגרציה של מישהו נשברת ב-3 בלילה." }
  ],
  interview: [
    { q: { en: "How would you design an endpoint that generates a 2 GB report?", he: "איך היית מתכנן endpoint שמייצר דוח של 2 GB?" },
      a: { en: "Async: POST /v1/reports with an Idempotency-Key returns 202 and an operation resource; a worker builds the report from a queue; GET /v1/operations/{id} returns status/progress, and optionally a webhook fires on completion. The result is written to object storage and the API returns a short-lived pre-signed URL rather than streaming 2 GB through the API tier. Add per-tenant concurrency limits, a TTL on results, and cancellation (POST .../cancel).", he: "אסינכרוני: POST /v1/reports עם Idempotency-Key מחזיר 202 ו-resource של פעולה; worker בונה את הדוח מתור; GET /v1/operations/{id} מחזיר status/progress, ואפשר גם webhook בסיום. התוצאה נכתבת ל-object storage וה-API מחזיר pre-signed URL קצר-מועד במקום להזרים 2 GB דרך שכבת ה-API. מוסיפים מגבלות concurrency לכל tenant, TTL לתוצאות וביטול (POST .../cancel)." } },
    { q: { en: "A partner asks to rename a confusing field. How do you do it without breaking anyone?", he: "שותף מבקש לשנות שם של שדה מבלבל. איך עושים את זה בלי לשבור אף אחד?" },
      a: { en: "Expand and contract: add the new field alongside the old one (both populated, same value), document the new one, mark the old deprecated in OpenAPI and with Deprecation/Sunset headers, measure usage of the old field per client (log which clients send/read it), notify them, and only remove it in the next major version (or a new dated version) once usage is near zero.", he: "Expand and contract: מוסיפים את השדה החדש לצד הישן (שניהם מאוכלסים באותו ערך), מתעדים את החדש, מסמנים את הישן כ-deprecated ב-OpenAPI ועם headers של Deprecation/Sunset, מודדים שימוש בשדה הישן לכל לקוח (רושמים אילו לקוחות שולחים/קוראים אותו), מודיעים להם, ומסירים רק בגרסת major הבאה (או גרסה חדשה לפי תאריך) כשהשימוש קרוב לאפס." } }
  ],
  quiz: [
    { q: { en: "Two users edit the same document; the second save should not silently overwrite the first. What do you use?", he: "שני משתמשים עורכים אותו מסמך; השמירה השנייה לא אמורה לדרוס בשקט את הראשונה. במה משתמשים?" },
      options: [ { en: "Idempotency-Key", he: "Idempotency-Key" }, { en: "ETag + If-Match, returning 412 on mismatch", he: "ETag + If-Match, ומחזירים 412 כשאין התאמה" }, { en: "Retry-After", he: "Retry-After" }, { en: "HTTP/2", he: "HTTP/2" } ],
      answer: 1, explain: { en: "If-Match makes the write conditional on the version the client saw — optimistic concurrency.", he: "If-Match הופך את הכתיבה למותנית בגרסה שהלקוח ראה — optimistic concurrency." } },
    { q: { en: "Which change is backward-compatible?", he: "איזה שינוי תואם לאחור?" },
      options: [ { en: "Making an optional request field required", he: "להפוך שדה אופציונלי בבקשה לחובה" }, { en: "Adding a new optional field to the response", he: "להוסיף שדה אופציונלי חדש לתשובה" }, { en: "Changing id from integer to string", he: "לשנות id מ-integer ל-string" }, { en: "Renaming a field", he: "לשנות שם של שדה" } ],
      answer: 1, explain: { en: "Additive response changes are safe for tolerant readers; the others break existing clients.", he: "הוספה לתשובה בטוחה ל-tolerant readers; השאר שוברים לקוחות קיימים." } },
    { q: { en: "An export takes 4 minutes. The best API shape is…", he: "Export לוקח 4 דקות. הצורה הכי טובה ל-API היא…" },
      options: [ { en: "Hold the connection open and return 200 at the end", he: "להחזיק את החיבור פתוח ולהחזיר 200 בסוף" }, { en: "202 Accepted + an operation resource to poll (and/or a webhook)", he: "202 Accepted + resource של פעולה לעשות לו poll (ו/או webhook)" }, { en: "500 and ask the client to retry", he: "500 ולבקש מהלקוח לנסות שוב" }, { en: "204 No Content", he: "204 No Content" } ],
      answer: 1, explain: { en: "Long work goes async; LBs and clients time out long before 4 minutes.", he: "עבודה ארוכה הולכת ל-async; LBs ולקוחות עושים timeout הרבה לפני 4 דקות." } },
    { q: { en: "In protobuf/gRPC, you removed field 7. What must you do?", he: "ב-protobuf/gRPC הסרת את field 7. מה חובה לעשות?" },
      options: [ { en: "Reuse 7 for the next new field", he: "להשתמש ב-7 לשדה החדש הבא" }, { en: "Mark 7 as reserved so it's never reused", he: "לסמן את 7 כ-reserved כדי שלעולם לא ישתמשו בו שוב" }, { en: "Renumber all fields", he: "למספר מחדש את כל השדות" }, { en: "Nothing", he: "כלום" } ],
      answer: 1, explain: { en: "Old clients still send field 7 with the old meaning; reusing the number silently corrupts data.", he: "לקוחות ישנים עדיין שולחים field 7 במשמעות הישנה; שימוש חוזר במספר משבש מידע בשקט." } }
  ],
  related: ["pr-input-validation", "pr-idempotency", "pr-ids-pagination", "pr-integration-styles", "arch-api-gateway", "pr-rate-limiters", "pr-error-handling"]
});

INFRA.lessons.push({
  id: "pr-enterprise-integrations",
  track: "principal",
  order: 112,
  icon: "🏢",
  level: 3,
  minutes: 18,
  title: { en: "Enterprise Integrations: SSO, SCIM, Payments, CRM/ERP and B2B Files", he: "אינטגרציות Enterprise: SSO, SCIM, תשלומים, CRM/ERP וקבצי B2B" },
  tldr: {
    en: "Enterprise customers don't buy features, they buy integrations: per-tenant SSO and SCIM, payments driven by signed webhooks and reconciliation, CRM/ERP sync through bulk APIs with mapping and conflict rules, and file drops with schemas — all behind an anti-corruption layer and monitored per integration.",
    he: "לקוחות Enterprise לא קונים פיצ'רים, הם קונים אינטגרציות: SSO ו-SCIM לכל tenant, תשלומים שמונעים ע\"י webhooks חתומים ו-reconciliation, סנכרון CRM/ERP דרך bulk APIs עם טבלאות מיפוי וחוקי התנגשות, וקבצים עם schema — הכול מאחורי anti-corruption layer ועם ניטור לכל אינטגרציה."
  },
  intro: {
    en: `<p>Your first enterprise customer is ready to sign, and sends a list: login with their Okta, automatic removal of employees who leave, payment through your billing provider, contacts synced with their Salesforce, and a nightly file from their ERP. The product itself takes one line in that document.</p>
<p>Each item looks like "just an API call", and each one keeps its own state in a system you don't control. This lesson goes over the list item by item, and then shows how to keep 30 such connections out of your core code and how to know when one of them breaks. By the end you'll be able to tell sales what each item really costs, and what must be there on day one.</p>`,
    he: `<p>לקוח ה-Enterprise הראשון שלך מוכן לחתום, ושולח רשימה: התחברות עם ה-Okta שלהם, הסרה אוטומטית של עובדים שעוזבים, תשלום דרך ספק החיוב שלך, סנכרון אנשי קשר עם ה-Salesforce שלהם, וקובץ לילי מה-ERP. המוצר עצמו תופס במסמך הזה שורה אחת.</p>
<p>כל סעיף נראה כמו "רק קריאת API", וכל אחד מחזיק state משלו במערכת שאתה לא שולט בה. השיעור הזה עובר על הרשימה סעיף אחרי סעיף, ואז מראה איך משאירים 30 חיבורים כאלה מחוץ לקוד המרכזי, ואיך יודעים שאחד מהם נשבר. בסוף תדע להגיד לאנשי המכירות כמה כל סעיף באמת עולה, ומה חייב להיות שם מהיום הראשון.</p>`
  },
  analogy: {
    en: "Your product is a new employee joining a big company. SSO is using the company badge instead of getting your own key. SCIM is HR automatically adding and removing people from your access list when they join or quit. Payments are the finance department — they only trust the bank statement (reconciliation), never your memory. And the CRM/ERP sync is translating between two departments that use different words for the same thing — you need an interpreter (anti-corruption layer) so their jargon doesn't leak into your own notes.",
    he: "המוצר שלך הוא עובד חדש שמצטרף לחברה גדולה. SSO זה להשתמש בתג של החברה במקום לקבל מפתח משלך. SCIM זה HR שמוסיף ומוריד אוטומטית אנשים מרשימת הגישה שלך כשהם מתקבלים או עוזבים. תשלומים זה מחלקת הכספים — הם סומכים רק על דף הבנק (reconciliation), אף פעם לא על הזיכרון שלך. וסנכרון CRM/ERP זה לתרגם בין שתי מחלקות שקוראות לאותו דבר בשמות שונים — צריך מתורגמן (anti-corruption layer) כדי שהז'רגון שלהם לא ידלוף למחברת שלך."
  },
  sections: [
    {
      h: { en: "Login and leavers: per-tenant SSO and SCIM", he: "כניסה ועזיבה: SSO ו-SCIM לכל tenant" },
      body: {
        en: `<p>The first two items come up in every enterprise deal: "Do you support SSO with our IdP (Okta, Entra ID, Google, Ping)?" and "Do you support SCIM?". The IdP, identity provider, is the system where the customer manages its employees. With SSO, your app trusts it to say who the user is, in one of two protocols:</p>
<table>
<tr><th></th><th>SAML 2.0</th><th>OIDC</th></tr>
<tr><td>Format</td><td>Signed XML assertions</td><td>JWT ID tokens over OAuth 2.0</td></tr>
<tr><td>Typical use</td><td>Older enterprise IdPs, still the most requested</td><td>Modern IdPs, mobile, SPAs</td></tr>
<tr><td>Pain points</td><td>XML signature wrapping bugs, clock skew, cert rotation</td><td>Simpler, but per-tenant issuer/JWKS config</td></tr>
</table>
<p>You'll probably need both, and separately for every customer. The <strong>per-tenant config</strong> holds the customer's IdP metadata (entity ID, SSO URL and signing cert, or issuer and client ID) and its policies (enforce SSO, allowed domains, JIT provisioning on/off). It also holds a <em>verified email domain</em>, so that <code>@acme.com</code> is sent to Acme's IdP; that's called home-realm discovery. Most teams use a ready product for this layer (WorkOS, Auth0, Keycloak, Cognito) and don't parse SAML themselves.</p>
<p>SSO checks people when they log in. It says nothing about someone who is already inside: an employee fired on Friday can still work on Monday with an open session or an API key. <strong>SCIM 2.0</strong> (RFC 7643/7644) covers that. The customer's IdP calls <em>your</em> API to create, update and, most important, <em>deactivate</em> users. The second request here is the one that matters on that Friday:</p>
<pre>POST /scim/v2/Users
Authorization: Bearer &lt;per-tenant SCIM token&gt;
Content-Type: application/scim+json

{ "schemas": ["urn:ietf:params:scim:schemas:core:2.0:User"],
  "userName": "dana@acme.com", "externalId": "00u1ab2c",
  "name": { "givenName": "Dana", "familyName": "Levi" },
  "active": true,
  "emails": [{ "value": "dana@acme.com", "primary": true }] }

PATCH /scim/v2/Users/usr_77   (offboarding)
{ "schemas": ["urn:ietf:params:scim:api:messages:2.0:PatchOp"],
  "Operations": [{ "op": "replace", "value": { "active": false } }] }</pre>
<blockquote>⚠️ Production tip: on <code>active: false</code>, revoke sessions, refresh tokens and API keys immediately, not at next login. Auditors will ask for proof (an audit log entry with the SCIM request ID).</blockquote>
<p>People can come in and leave. Next on the list is their money.</p>`,
        he: `<p>שני הסעיפים הראשונים עולים בכל עסקת Enterprise: "אתם תומכים ב-SSO עם ה-IdP שלנו (Okta, Entra ID, Google, Ping)?" וגם "אתם תומכים ב-SCIM?". ה-IdP, ראשי תיבות של identity provider, הוא המערכת שבה הלקוח מנהל את העובדים שלו. ב-SSO האפליקציה שלך סומכת עליו שיגיד מי המשתמש, באחד משני פרוטוקולים:</p>
<table>
<tr><th></th><th>SAML 2.0</th><th>OIDC</th></tr>
<tr><td>פורמט</td><td>XML assertions חתומים</td><td>JWT ID tokens מעל OAuth 2.0</td></tr>
<tr><td>שימוש טיפוסי</td><td>IdPs ותיקים ב-Enterprise, עדיין הכי מבוקש</td><td>IdPs מודרניים, מובייל, SPAs</td></tr>
<tr><td>כאבים</td><td>באגים של XML signature wrapping, clock skew, החלפת certs</td><td>פשוט יותר, אבל config של issuer/JWKS לכל tenant</td></tr>
</table>
<p>כנראה תצטרך את שניהם, ובנפרד לכל לקוח. ה-<strong>config לכל tenant</strong> מחזיק את ה-metadata של ה-IdP (הערכים entity ID, SSO URL ו-signing cert, או issuer ו-client ID) ואת המדיניות (לחייב SSO, דומיינים מותרים, JIT provisioning כן או לא). הוא מחזיק גם <em>דומיין מייל מאומת</em>, כדי ש-<code>@acme.com</code> יופנה ל-IdP של Acme. לזה קוראים home-realm discovery. רוב הצוותים משתמשים לשכבה הזאת במוצר מוכן (WorkOS, Auth0, Keycloak, Cognito) ולא מפרסרים SAML לבד.</p>
<p>ה-SSO בודק אנשים כשהם מתחברים. הוא לא אומר כלום על מי שכבר בפנים: עובד שפוטר ביום שישי יכול להמשיך לעבוד ביום שני עם session פתוח או API key. בזה מטפל <strong>SCIM 2.0</strong> (התקנים RFC 7643 וגם 7644). ה-IdP של הלקוח קורא ל-API <em>שלך</em> כדי ליצור, לעדכן, והכי חשוב, <em>לבטל</em> משתמשים. הבקשה השנייה כאן היא זאת שחשובה באותו יום שישי:</p>
<pre>POST /scim/v2/Users
Authorization: Bearer &lt;per-tenant SCIM token&gt;
Content-Type: application/scim+json

{ "schemas": ["urn:ietf:params:scim:schemas:core:2.0:User"],
  "userName": "dana@acme.com", "externalId": "00u1ab2c",
  "name": { "givenName": "Dana", "familyName": "Levi" },
  "active": true,
  "emails": [{ "value": "dana@acme.com", "primary": true }] }

PATCH /scim/v2/Users/usr_77   (offboarding)
{ "schemas": ["urn:ietf:params:scim:api:messages:2.0:PatchOp"],
  "Operations": [{ "op": "replace", "value": { "active": false } }] }</pre>
<blockquote>⚠️ טיפ לפרודקשן: ב-<code>active: false</code> מבטלים sessions, refresh tokens ו-API keys מיד, לא בהתחברות הבאה. מבקרים (auditors) יבקשו הוכחה (רשומה ב-audit log עם ה-request ID של ה-SCIM).</blockquote>
<p>אנשים יכולים להיכנס ולעזוב. הבא ברשימה הוא הכסף שלהם.</p>`
      }
    },
    {
      h: { en: "Payments: who decides that an order was paid", he: "תשלומים: מי מחליט שהזמנה שולמה" },
      body: {
        en: `<p>A card payment isn't one API call. It's a <em>state machine</em>, and part of it lives in the customer's bank. This is the flow with Stripe (Adyen and Braintree are similar). Look for the step where we're allowed to say "paid":</p>
<pre>1 server: POST /v1/payment_intents
          amount=12900 currency=ils
          Idempotency-Key: order_o81_attempt1
          -&gt; pi_3Q.. status=requires_payment_method
2 browser: stripe.confirmPayment(client_secret)
          -&gt; bank may demand 3-D Secure (OTP / app)
          -&gt; status=requires_action -&gt; processing
3 Stripe -&gt; your webhook: payment_intent.succeeded
4 your server: verify signature, dedupe event id,
          mark order PAID, emit OrderPaid (outbox)</pre>
<p>It's step 4, after the webhook, and not step 2, when the browser returns. The user may close the tab right after 3-D Secure. So <strong>the webhook is the source of truth</strong>, and that means you must be sure who sent it. This receiver does three things: verifies the signature, drops duplicates, and answers fast:</p>
<pre># Python, Stripe webhook receiver
@app.post("/webhooks/stripe")
def stripe_hook(req):
    payload = req.body  # raw bytes, not parsed JSON
    sig = req.headers["Stripe-Signature"]
    try:
        ev = stripe.Webhook.construct_event(
            payload, sig, WHSEC, tolerance=300)
    except (ValueError, stripe.SignatureVerificationError):
        return 400
    if seen_events.add_if_absent(ev["id"]) is False:
        return 200          # duplicate delivery: ack, do nothing
    enqueue(ev)             # do the work async, ack fast
    return 200</pre>
<p>The signature is computed over the raw bytes, so don't parse the JSON first. One weak point is left: the dedupe and the enqueue are two steps, and if the process dies between them, the next delivery looks like a duplicate and the event is lost. In production, save the event itself in one write and let a worker read it from there.</p>
<p>Even then, a webhook can get lost, so there's a safety net called <strong>reconciliation</strong>. Every night you pull the provider's balance transactions or settlement report and compare it to your ledger by payment ID. You look for payments missing on your side (a lost webhook) or on theirs (you marked "paid" by mistake), and for differences in amount, currency, fees, refunds and chargebacks. Finance trusts the report, not your DB.</p>
<blockquote>💡 Real world: never store card numbers. Use the provider's hosted fields/Elements so PANs (the card numbers) never touch your servers, which keeps you at PCI DSS SAQ A, the short questionnaire, instead of a full SAQ D.</blockquote>
<p>A payment has one owner of the truth. What if both sides may edit the same data?</p>`,
        he: `<p>תשלום בכרטיס הוא לא קריאת API אחת. הוא <em>state machine</em>, וחלק ממנה חי בבנק של הלקוח. זה התהליך עם Stripe (ב-Adyen וב-Braintree זה דומה). חפש את הצעד שבו מותר לנו להגיד "שולם":</p>
<pre>1 server: POST /v1/payment_intents
          amount=12900 currency=ils
          Idempotency-Key: order_o81_attempt1
          -&gt; pi_3Q.. status=requires_payment_method
2 browser: stripe.confirmPayment(client_secret)
          -&gt; bank may demand 3-D Secure (OTP / app)
          -&gt; status=requires_action -&gt; processing
3 Stripe -&gt; your webhook: payment_intent.succeeded
4 your server: verify signature, dedupe event id,
          mark order PAID, emit OrderPaid (outbox)</pre>
<p>זה צעד 4, אחרי ה-webhook, ולא צעד 2, כשהדפדפן חוזר. המשתמש יכול לסגור את הטאב מיד אחרי ה-3DS. לכן <strong>ה-webhook הוא מקור האמת</strong>, וזה אומר שחייבים להיות בטוחים מי שלח אותו. המקבל הזה עושה שלושה דברים: מאמת את החתימה, זורק כפילויות ועונה מהר:</p>
<pre># Python, Stripe webhook receiver
@app.post("/webhooks/stripe")
def stripe_hook(req):
    payload = req.body  # raw bytes, not parsed JSON
    sig = req.headers["Stripe-Signature"]
    try:
        ev = stripe.Webhook.construct_event(
            payload, sig, WHSEC, tolerance=300)
    except (ValueError, stripe.SignatureVerificationError):
        return 400
    if seen_events.add_if_absent(ev["id"]) is False:
        return 200          # duplicate delivery: ack, do nothing
    enqueue(ev)             # do the work async, ack fast
    return 200</pre>
<p>החתימה מחושבת על ה-bytes הגולמיים, אז לא מפרסרים את ה-JSON קודם. נשארה נקודת תורפה אחת: ה-dedupe וההכנסה לתור הם שני צעדים, ואם ה-process מת ביניהם, המסירה הבאה נראית כמו כפילות וה-event אבד. בפרודקשן שומרים את ה-event עצמו בכתיבה אחת, ו-worker קורא אותו משם.</p>
<p>גם אז webhook יכול ללכת לאיבוד, ולכן יש רשת ביטחון שנקראת <strong>reconciliation</strong>. כל לילה מושכים את דוח ה-balance transactions או ה-settlement של הספק, ומשווים ל-ledger שלך לפי payment ID. מחפשים תשלומים שחסרים אצלך (webhook שאבד) או אצלם (סימנת "שולם" בטעות), והבדלים בסכום, במטבע, בעמלות, בהחזרים וב-chargebacks. הכספים סומכים על הדוח, לא על ה-DB שלך.</p>
<blockquote>💡 מהשטח: אף פעם לא שומרים מספרי כרטיס. משתמשים ב-hosted fields/Elements של הספק כדי ש-PANs (מספרי הכרטיס) לעולם לא יגיעו לשרתים שלך, וזה משאיר אותך ב-PCI DSS SAQ A, השאלון הקצר, במקום SAQ D מלא.</blockquote>
<p>לתשלום יש בעלים אחד של האמת. מה קורה כששני הצדדים יכולים לערוך את אותם נתונים?</p>`
      }
    },
    {
      h: { en: "CRM/ERP sync: two systems, one customer record", he: "סנכרון CRM/ERP: שתי מערכות, רשומת לקוח אחת" },
      body: {
        en: `<p>Syncing accounts, contacts or invoices with Salesforce, HubSpot, SAP or NetSuite is a data problem disguised as an API call. Five decisions make the difference between a sync and a mess:</p>
<ul>
<li><strong>Which API:</strong> with Salesforce, REST for single records, Bulk API 2.0 for 10k+ rows (async jobs with CSV), and Change Data Capture or Platform Events to receive changes instead of polling. There are quotas, e.g. a daily API-call allocation per org, so track usage per tenant.</li>
<li><strong>Who is who:</strong> keep a mapping table, <code>(tenant, local_type, local_id) ↔ (remote_system, remote_id)</code>, with the last-synced version or hash. Never match by name or email.</li>
<li><strong>Which fields:</strong> customers have custom fields (<code>Region__c</code>), so the field mapping is config per tenant: stored, validated and shown in the UI.</li>
<li><strong>Who wins:</strong> choose a system of record per field (the CRM owns <code>owner</code>, you own <code>usage</code>). For two-way fields, the last writer wins by the remote <code>LastModifiedDate</code>, or a person decides. Tag your own writes with an integration user and ignore their echo, or the two systems will update each other forever.</li>
<li><strong>What changed:</strong> pull only what's new since a high-water mark (<code>SystemModstamp &gt; :cursor</code>) with some overlap, and run a full reconciliation from time to time to repair drift.</li>
</ul>
<p>Three small tables hold all of this:</p>
<pre>sync_state(tenant, object, cursor_ts, last_full_sync, status)
id_map(tenant, kind, local_id, remote_id, remote_version)
sync_errors(tenant, kind, remote_id, error, attempts, next_try)</pre>
<p><code>sync_state</code> knows where we stopped, <code>id_map</code> knows who is who, and <code>sync_errors</code> keeps one bad record from stopping the others.</p>
<p>The last item was a nightly file. <strong>File-based B2B</strong> is still everywhere (banks, retail, logistics, healthcare): SFTP drops, EDI (standard business documents, such as the X12 850 purchase order, or EDIFACT), fixed-width or CSV files. Treat a file like an API. It has a published schema and version, and a manifest or trailer with a checksum and row count. Process it idempotently by file name + hash, move rejects to a quarantine folder with a per-row error report, and encrypt files at rest with PGP.</p>
<p>That's the whole list, for one customer. What happens to your code with 30 vendors?</p>`,
        he: `<p>סנכרון של accounts, אנשי קשר או חשבוניות עם Salesforce, HubSpot, SAP או NetSuite הוא בעיית data שמתחפשת לקריאת API. חמש החלטות מבדילות בין סנכרון לבלגן:</p>
<ul>
<li><strong>איזה API:</strong> ב-Salesforce משתמשים ב-REST לרשומות בודדות, ב-Bulk API 2.0 ל-10k+ שורות (jobs אסינכרוניים עם CSV), וב-Change Data Capture או ב-Platform Events כדי לקבל שינויים במקום polling. יש quotas, למשל הקצאה יומית של קריאות API לכל org, אז עוקבים אחרי השימוש לכל tenant.</li>
<li><strong>מי זה מי:</strong> מחזיקים טבלת מיפוי, <code>(tenant, local_type, local_id) ↔ (remote_system, remote_id)</code>, עם הגרסה או ה-hash של הסנכרון האחרון. אף פעם לא מתאימים לפי שם או מייל.</li>
<li><strong>אילו שדות:</strong> ללקוחות יש שדות מותאמים (<code>Region__c</code>), ולכן מיפוי השדות הוא config לכל tenant: שומרים אותו, מאמתים אותו ומציגים ב-UI.</li>
<li><strong>מי מנצח:</strong> בוחרים system of record לכל שדה (ה-CRM הוא הבעלים של <code>owner</code>, אתה הבעלים של <code>usage</code>). בשדות דו-כיווניים הכותב האחרון מנצח לפי <code>LastModifiedDate</code> של הצד השני, או שאדם מחליט. מתייגים את הכתיבות שלך עם משתמש אינטגרציה ומתעלמים מההד שלהן, אחרת שתי המערכות יעדכנו זו את זו לנצח.</li>
<li><strong>מה השתנה:</strong> מושכים רק את מה שחדש מאז high-water mark (<code>SystemModstamp &gt; :cursor</code>) עם קצת חפיפה, ומדי פעם מריצים reconciliation מלא כדי לתקן drift.</li>
</ul>
<p>שלוש טבלאות קטנות מחזיקות את כל זה:</p>
<pre>sync_state(tenant, object, cursor_ts, last_full_sync, status)
id_map(tenant, kind, local_id, remote_id, remote_version)
sync_errors(tenant, kind, remote_id, error, attempts, next_try)</pre>
<p><code>sync_state</code> יודעת איפה עצרנו, <code>id_map</code> יודעת מי זה מי, ו-<code>sync_errors</code> דואגת שרשומה רעה אחת לא תעצור את האחרות.</p>
<p>הסעיף האחרון היה קובץ לילי. <strong>B2B מבוסס קבצים</strong> עדיין נמצא בכל מקום (בנקים, קמעונאות, לוגיסטיקה, בריאות): קבצים ב-SFTP, מסמכי EDI (מסמכים עסקיים בתקן, כמו הזמנת הרכש X12 850, או EDIFACT), קבצים ברוחב קבוע או CSV. מתייחסים לקובץ כמו ל-API. יש לו schema וגרסה מפורסמים, ו-manifest או trailer עם checksum ומספר שורות. מעבדים אותו בצורה אידמפוטנטית לפי שם הקובץ וה-hash, מעבירים דחויים לתיקיית הסגר עם דוח שגיאות לכל שורה, ומצפינים קבצים במנוחה עם PGP.</p>
<p>זאת כל הרשימה, ללקוח אחד. מה קורה לקוד שלך עם 30 ספקים?</p>`
      }
    },
    {
      h: { en: "Keeping 30 vendors out of your core code", he: "איך משאירים 30 ספקים מחוץ לקוד המרכזי" },
      body: {
        en: `<p>Without a plan, Salesforce field names appear in your DB schema and every vendor's quirk becomes an <code>if</code> in the core domain. Put the integrations in a service of their own, an <strong>integration hub</strong>, with one adapter per external system. The adapters are an <strong>anti-corruption layer</strong>: they translate the vendor's model (Salesforce <code>Account</code>, SAP <code>KUNNR</code>) into your own events (<code>CustomerUpdated</code>), and nothing else crosses.</p>
<p>The adapters all look the same from the inside. In the <strong>connector pattern</strong> each one implements one interface (<code>authorize</code>, <code>pull_changes(cursor)</code>, <code>push(entity)</code>, <code>health()</code>) and runs as workers on its own queue. That separation is a bulkhead: one vendor's outage or rate limit can't starve the others.</p>
<p><strong>Credentials</strong> are kept per tenant and per connector, encrypted with envelope encryption (KMS), and refresh tokens are rotated in one central place. When the customer's admin revokes access, the UI offers "reconnect".</p>
<p>For <strong>testing</strong>, run CI against the vendors' sandboxes (Stripe test mode, Salesforce sandbox orgs) and recorded responses (VCR-style). Give customers a sandbox tenant of <em>your</em> product too, so they can test their side.</p>
<p>Should you write all these connectors? Compare the two ways:</p>
<table>
<tr><th></th><th>Build connectors</th><th>iPaaS (Workato, MuleSoft, Boomi, Paragon) / unified APIs (Merge)</th></tr>
<tr><td>Good when</td><td>Core to your product, high volume, deep two-way sync</td><td>Long tail of systems, customer-specific flows, speed</td></tr>
<tr><td>Cost</td><td>Engineering + forever maintenance as vendor APIs change</td><td>License per connection/task; less control over limits &amp; data residency</td></tr>
</table>
<p>An iPaaS is a ready platform for connecting systems, and a unified API is one API in front of many vendors of the same kind.</p>
<blockquote>💡 Real world: a common split is to build the 3–5 integrations that win deals natively (your top CRM, SSO/SCIM, payments), and to offer webhooks, a public API and an iPaaS connector for the long tail.</blockquote>
<p>Built or bought, a connection that worked yesterday can stop today. How will you know?</p>`,
        he: `<p>בלי תוכנית, שמות שדות של Salesforce מופיעים ב-schema של ה-DB שלך, וכל שיגעון של ספק הופך ל-<code>if</code> ב-domain המרכזי. שים את האינטגרציות בשירות משלהן, <strong>integration hub</strong>, עם adapter אחד לכל מערכת חיצונית. ה-adapters הם <strong>anti-corruption layer</strong>: הם מתרגמים את המודל של הספק (<code>Account</code> ב-Salesforce, <code>KUNNR</code> ב-SAP) ל-events שלך (<code>CustomerUpdated</code>), ושום דבר אחר לא עובר.</p>
<p>כל ה-adapters נראים אותו דבר מבפנים. ב-<strong>connector pattern</strong> כל אחד מממש interface אחד (<code>authorize</code>, <code>pull_changes(cursor)</code>, <code>push(entity)</code>, <code>health()</code>) ורץ כ-workers על תור משלו. ההפרדה הזאת היא bulkhead: outage או rate limit של ספק אחד לא ירעיב את האחרים.</p>
<p><strong>Credentials</strong> נשמרים לכל tenant ולכל connector, מוצפנים ב-envelope encryption (KMS), והחלפת ה-refresh tokens מנוהלת במקום אחד. כשהאדמין של הלקוח מבטל גישה, ה-UI מציע "התחבר מחדש".</p>
<p>ל<strong>בדיקות</strong>, מריצים CI מול ה-sandboxes של הספקים (Stripe test mode, Salesforce sandbox orgs) ומול תשובות מוקלטות (בסגנון VCR). נותנים גם ללקוחות tenant של sandbox ב<em>מוצר שלך</em>, כדי שיבדקו את הצד שלהם.</p>
<p>האם לכתוב את כל ה-connectors האלה לבד? השווה בין שתי הדרכים:</p>
<table>
<tr><th></th><th>לבנות connectors</th><th>iPaaS (Workato, MuleSoft, Boomi, Paragon) / unified APIs (Merge)</th></tr>
<tr><td>טוב כש</td><td>ליבת המוצר, נפח גבוה, סנכרון דו-כיווני עמוק</td><td>זנב ארוך של מערכות, flows ספציפיים ללקוח, מהירות</td></tr>
<tr><td>עלות</td><td>הנדסה + תחזוקה לנצח כשה-APIs של הספקים משתנים</td><td>רישיון לכל חיבור/task; פחות שליטה על מגבלות ו-data residency</td></tr>
</table>
<p>iPaaS הוא פלטפורמה מוכנה לחיבור מערכות, ו-unified API הוא API אחד שעומד לפני הרבה ספקים מאותו סוג.</p>
<blockquote>💡 מהשטח: חלוקה נפוצה היא לבנות native את שלוש עד חמש האינטגרציות שסוגרות עסקאות (ה-CRM המוביל, SSO/SCIM, תשלומים), ולהציע לזנב הארוך webhooks, API ציבורי ו-connector ל-iPaaS.</blockquote>
<p>בין שבנית ובין שקנית, חיבור שעבד אתמול יכול להפסיק היום. איך תדע?</p>`
      }
    },
    {
      h: { en: "Knowing that a connection broke before the customer does", he: "לדעת שחיבור נשבר לפני שהלקוח יודע" },
      body: {
        en: `<p>Integrations fail silently. The customer's admin rotates a password, someone deletes a field in the CRM, the vendor changes an API, and you hear about it when the customer's VP asks why the dashboard is two weeks old. So measure each integration on its own: sync freshness (now minus the last successful sync), success rate of pushes, backlog size and webhook delivery latency. An SLO can be "99% of CRM changes visible in our app within 15 minutes".</p>
<p>Freshness is the most useful of them, because it catches every cause, including those you didn't think of. This alert opens a ticket when a CRM sync hasn't succeeded for an hour:</p>
<pre># Prometheus: alert on stale CRM syncs per tenant
- alert: CrmSyncStale
  expr: time() - integration_last_success_ts{kind="crm"} &gt; 3600
  for: 10m
  labels: { severity: ticket }
  annotations:
    summary: "CRM sync stale for tenant {{ $labels.tenant }}"</pre>
<p>When it fires, the reaction depends on the class of error:</p>
<ul>
<li><strong>Auth expired:</strong> notify the customer's admin and pause the connector.</li>
<li><strong>Validation:</strong> record an error for that record and continue with the others.</li>
<li><strong>Rate limited:</strong> back off according to the vendor's <code>Retry-After</code>.</li>
<li><strong>Vendor down:</strong> retry with backoff, behind a circuit breaker.</li>
</ul>
<p>What still fails goes to a <strong>dead letter</strong> store with its context: the payload, the error, the number of attempts and the tenant. Build a UI over it to inspect, fix a mapping and <strong>replay</strong>, and make sure that a replay is idempotent.</p>
<p>Show the customer the state too: "Last synced 3 min ago · 2 records failed · Reconnect". A status page per connection saves many support tickets. And keep an <strong>audit</strong> trail of who connected what, which scopes were granted, every SCIM change and every outbound data push, because enterprise security reviews will ask.</p>
<p>Now you can answer the customer's list. SSO and SCIM come together, a payment is decided by a verified webhook and checked every night, a sync starts with a mapping table, and a file gets a schema. Remember what they share: an adapter, an SLO and a replay for each one. To see two of them end to end, follow the <a href="#/lesson/flow-login-sso">SSO login flow</a> and the <a href="#/lesson/flow-checkout-payment">checkout payment flow</a>.</p>`,
        he: `<p>אינטגרציות נכשלות בשקט. האדמין של הלקוח מחליף סיסמה, מישהו מוחק שדה ב-CRM, הספק משנה API, ואתה שומע על זה כשה-VP של הלקוח שואל למה ה-dashboard לא מעודכן שבועיים. לכן מודדים כל אינטגרציה בנפרד: טריות הסנכרון (עכשיו פחות הסנכרון המוצלח האחרון), אחוז ההצלחה של pushes, גודל ה-backlog וה-latency של מסירת webhooks. SLO יכול להיות "99% משינויי ה-CRM נראים אצלנו תוך 15 דקות".</p>
<p>הטריות היא המדד הכי שימושי, כי היא תופסת כל סיבה, גם כזאת שלא חשבת עליה. ה-alert הזה פותח טיקט כשסנכרון CRM לא הצליח במשך שעה:</p>
<pre># Prometheus: alert on stale CRM syncs per tenant
- alert: CrmSyncStale
  expr: time() - integration_last_success_ts{kind="crm"} &gt; 3600
  for: 10m
  labels: { severity: ticket }
  annotations:
    summary: "CRM sync stale for tenant {{ $labels.tenant }}"</pre>
<p>כשהוא קופץ, התגובה תלויה בסוג השגיאה:</p>
<ul>
<li><strong>Auth פג:</strong> מודיעים לאדמין של הלקוח ועוצרים את ה-connector.</li>
<li><strong>ולידציה:</strong> רושמים שגיאה לרשומה הזאת וממשיכים עם השאר.</li>
<li><strong>Rate limit:</strong> עושים back off לפי ה-<code>Retry-After</code> של הספק.</li>
<li><strong>הספק למטה:</strong> עושים retry עם backoff, מאחורי circuit breaker.</li>
</ul>
<p>מה שעדיין נכשל הולך למאגר <strong>dead letters</strong> עם ההקשר שלו: ה-payload, השגיאה, מספר הניסיונות וה-tenant. בנה מעליו UI לבדיקה, לתיקון מיפוי ול-<strong>replay</strong>, וודא שה-replay אידמפוטנטי.</p>
<p>הראה את המצב גם ללקוח: "סונכרן לפני 3 דקות · 2 רשומות נכשלו · התחבר מחדש". עמוד סטטוס לכל חיבור חוסך הרבה פניות תמיכה. ושמור <strong>audit</strong>: מי חיבר מה, אילו scopes ניתנו, כל שינוי SCIM וכל push של מידע החוצה, כי סקירות אבטחה של Enterprise ישאלו.</p>
<p>עכשיו אתה יכול לענות על הרשימה של הלקוח. SSO ו-SCIM באים ביחד, על תשלום מחליט webhook מאומת ובודקים אותו כל לילה, סנכרון מתחיל בטבלת מיפוי, וקובץ מקבל schema. זכור מה משותף לכולם: adapter, SLO ו-replay לכל אחד. כדי לראות שניים מהם מקצה לקצה, עקוב אחרי <a href="#/lesson/flow-login-sso">תהליך ההתחברות ב-SSO</a> ואחרי <a href="#/lesson/flow-checkout-payment">תהליך התשלום ב-checkout</a>.</p>`
      }
    }
  ],
  diagram: `   customer IdP ──SAML/OIDC──> [auth: per-tenant SSO]
   customer IdP ──SCIM──────> [users: create/deactivate]

   Stripe ──signed webhook──> [payments adapter] ─┐
   Salesforce ──CDC/Bulk────> [crm connector]   ──┤  anti-corruption
   SAP / NetSuite ──────────> [erp connector]   ──┤  layer -> canonical
   SFTP / EDI files ────────> [file ingester]   ──┘  events
                                   │
                         queue per connector (bulkhead)
                                   │
                     core domain  <── CustomerUpdated, OrderPaid
                                   │
     DLQ + replay UI · per-tenant credentials (KMS) · sync SLOs`,
  handsOn: [
    { cmd: "stripe listen --forward-to localhost:8000/webhooks/stripe", what: { en: "Stripe CLI: receive real test-mode webhooks locally, see signatures, and replay events with 'stripe events resend evt_...'.", he: "Stripe CLI: מקבלים webhooks אמיתיים של test mode מקומית, רואים חתימות, ועושים replay עם 'stripe events resend evt_...'." } },
    { cmd: "stripe trigger payment_intent.succeeded", what: { en: "Fire a test event end to end and confirm your handler is idempotent by triggering it twice.", he: "יורים event בדיקה מקצה לקצה ומוודאים שה-handler אידמפוטנטי ע\"י הפעלה פעמיים." } },
    { cmd: "curl -s -H \"Authorization: Bearer $SCIM_TOKEN\" 'https://app.local/scim/v2/Users?filter=userName%20eq%20%22dana@acme.com%22' | jq", what: { en: "Query your SCIM endpoint the way Okta/Entra does (filter by userName) — the IdP relies on this to avoid creating duplicates.", he: "שואלים את ה-SCIM endpoint שלך כמו ש-Okta/Entra עושים (filter לפי userName) — ה-IdP סומך על זה כדי לא ליצור כפילויות." } },
    { cmd: "sf data query --query \"SELECT Id, Name, SystemModstamp FROM Account WHERE SystemModstamp > 2026-11-01T00:00:00Z\" --target-org sandbox", what: { en: "Salesforce CLI incremental pull by high-water mark — the core of a polling-based CRM sync.", he: "משיכה אינקרמנטלית עם Salesforce CLI לפי high-water mark — הלב של סנכרון CRM מבוסס polling." } }
  ],
  mnemonic: {
    en: "S-S-P-C-F: SSO, SCIM, Payments, CRM/ERP, Files — each one behind an adapter, each one with its own SLO, each one replayable.",
    he: "S-S-P-C-F: SSO, SCIM, Payments, CRM/ERP, Files — כל אחד מאחורי adapter, כל אחד עם SLO משלו, וכל אחד ניתן ל-replay."
  },
  pitfalls: [
    { en: "Trusting the browser redirect after payment instead of the signed webhook — users close tabs mid-3DS, and you either lose paid orders or mark unpaid ones as paid.", he: "לסמוך על ה-redirect בדפדפן אחרי תשלום במקום על ה-webhook החתום — משתמשים סוגרים טאבים באמצע 3DS, ואתה מאבד הזמנות ששולמו או מסמן כשולמו כאלה שלא." },
    { en: "SSO without SCIM: deactivated employees keep access through existing sessions and API keys until someone notices.", he: "SSO בלי SCIM: עובדים שבוטלו שומרים על גישה דרך sessions ו-API keys קיימים עד שמישהו שם לב." },
    { en: "Matching records across systems by name/email instead of a mapping table — duplicates, merges of different people, and impossible-to-debug drift.", he: "התאמת רשומות בין מערכות לפי שם/מייל במקום טבלת מיפוי — כפילויות, איחוד של אנשים שונים ו-drift שאי אפשר לדבג." },
    { en: "Letting vendor models leak into the core domain (Salesforce field names in your DB schema). The next CRM integration means a rewrite.", he: "לתת למודלים של הספק לדלוף ל-domain המרכזי (שמות שדות של Salesforce ב-schema של ה-DB שלך). האינטגרציה הבאה עם CRM אחר תהיה שכתוב." }
  ],
  interview: [
    { q: { en: "Design two-way sync between your app's accounts and a customer's Salesforce.", he: "תתכנן סנכרון דו-כיווני בין ה-accounts באפליקציה שלך ל-Salesforce של לקוח." },
      a: { en: "Per-tenant OAuth connection with encrypted tokens. Initial backfill with Bulk API 2.0, then incremental via CDC/Platform Events (or SystemModstamp polling with overlap). An id_map table links local and remote IDs; a per-tenant field-mapping config; per-field system of record, last-writer-wins on remote timestamps for shared fields, conflicts flagged. Writes tagged with the integration user to drop echoes. Work runs on a per-connector queue with rate-limit-aware backoff, DLQ + replay UI, a nightly full reconciliation, and an SLO on freshness with alerts and a customer-facing status page.", he: "חיבור OAuth לכל tenant עם tokens מוצפנים. Backfill ראשוני עם Bulk API 2.0, ואז אינקרמנטלי דרך CDC/Platform Events (או polling על SystemModstamp עם חפיפה). טבלת id_map מקשרת IDs מקומיים ומרוחקים; config של מיפוי שדות לכל tenant; system of record לכל שדה, last-writer-wins לפי timestamps מרוחקים לשדות משותפים, והתנגשויות מסומנות. כתיבות מתויגות עם משתמש האינטגרציה כדי לזרוק הדים. העבודה רצה על תור לכל connector עם backoff שמודע ל-rate limit, DLQ + UI ל-replay, reconciliation מלא כל לילה, ו-SLO על טריות עם alerts ועמוד סטטוס מול הלקוח." } },
    { q: { en: "Your payment webhook endpoint was down for 2 hours. What happens and what do you do?", he: "ה-endpoint של webhooks לתשלומים היה למטה שעתיים. מה קורה ומה עושים?" },
      a: { en: "Providers like Stripe retry with exponential backoff for up to ~3 days, so most events will arrive once you're back — your handler must dedupe by event ID and process out-of-order events by checking the object's current state rather than assuming sequence. Meanwhile, run reconciliation: list payment intents / events for the outage window via the API and process anything missing. Afterwards: alert on webhook failures from the provider dashboard and your own 5xx, and make the receiver a thin 'verify, store, ack' layer so it rarely goes down.", he: "ספקים כמו Stripe עושים retry עם exponential backoff עד ~3 ימים, אז רוב ה-events יגיעו כשתחזור — ה-handler חייב לעשות dedupe לפי event ID ולטפל ב-events שמגיעים לא לפי הסדר ע\"י בדיקת ה-state הנוכחי של האובייקט במקום להניח רצף. במקביל מריצים reconciliation: מושכים payment intents / events לחלון ה-outage דרך ה-API ומעבדים כל מה שחסר. אחר כך: alert על כשלי webhooks מה-dashboard של הספק ומה-5xx שלך, והופכים את המקבל לשכבה דקה של 'verify, store, ack' כדי שכמעט אף פעם לא ייפול." } }
  ],
  quiz: [
    { q: { en: "An employee leaves the customer's company. Which mechanism removes their access in your app automatically?", he: "עובד עוזב את החברה של הלקוח. איזה מנגנון מסיר לו את הגישה אצלך אוטומטית?" },
      options: [ { en: "SAML", he: "SAML" }, { en: "SCIM deprovisioning (active=false)", he: "SCIM deprovisioning (active=false)" }, { en: "Password expiry", he: "תפוגת סיסמה" }, { en: "CORS", he: "CORS" } ],
      answer: 1, explain: { en: "SSO only controls new logins; SCIM pushes lifecycle changes so you can revoke sessions and keys.", he: "SSO שולט רק בהתחברויות חדשות; SCIM דוחף שינויי מחזור חיים כך שאפשר לבטל sessions ומפתחות." } },
    { q: { en: "What is the source of truth that a payment succeeded?", he: "מה מקור האמת לכך שתשלום הצליח?" },
      options: [ { en: "The browser's success redirect", he: "ה-redirect של ההצלחה בדפדפן" }, { en: "A verified provider webhook (plus reconciliation)", he: "Webhook מאומת מהספק (ועוד reconciliation)" }, { en: "The client's JavaScript callback", he: "ה-callback ב-JavaScript של הלקוח" }, { en: "A log line", he: "שורה בלוג" } ],
      answer: 1, explain: { en: "The redirect can be skipped or forged; a signed webhook and the provider's records can't.", he: "אפשר לדלג על ה-redirect או לזייף אותו; webhook חתום והרשומות של הספק — לא." } },
    { q: { en: "Best way to link a local customer to a Salesforce Account?", he: "הדרך הכי טובה לקשר לקוח מקומי ל-Account ב-Salesforce?" },
      options: [ { en: "Match by company name", he: "התאמה לפי שם חברה" }, { en: "A mapping table of local_id ↔ remote_id per tenant", he: "טבלת מיפוי של local_id ↔ remote_id לכל tenant" }, { en: "Match by email domain", he: "התאמה לפי דומיין מייל" }, { en: "Store the Salesforce ID in a free-text note", he: "לשמור את ה-ID של Salesforce בהערה חופשית" } ],
      answer: 1, explain: { en: "Names and emails change and collide; explicit ID mapping is stable and debuggable.", he: "שמות ומיילים משתנים ומתנגשים; מיפוי מפורש של IDs יציב וניתן לדיבאג." } },
    { q: { en: "Why put each connector on its own queue/worker pool?", he: "למה לשים כל connector על תור/מאגר workers משלו?" },
      options: [ { en: "It's cheaper", he: "זה זול יותר" }, { en: "Bulkhead: one vendor's outage or rate limit can't starve the other integrations", he: "Bulkhead: outage או rate limit של ספק אחד לא ירעיב את שאר האינטגרציות" }, { en: "Vendors require it", he: "הספקים דורשים את זה" }, { en: "To avoid using a database", he: "כדי לא להשתמש ב-database" } ],
      answer: 1, explain: { en: "Shared pools let a slow vendor consume all workers; isolation contains the blast radius.", he: "מאגר משותף מאפשר לספק איטי לתפוס את כל ה-workers; בידוד מכיל את ה-blast radius." } }
  ],
  related: ["pr-integration-styles", "pr-third-party-deps", "pr-auth", "pr-idempotency", "pr-multi-tenancy", "flow-checkout-payment", "flow-login-sso", "flow-tenant-onboarding", "pr-cloud-patterns"]
});

INFRA.lessons.push({
  id: "pr-error-handling",
  track: "principal",
  order: 113,
  icon: "🧯",
  level: 3,
  minutes: 17,
  title: { en: "Error Handling: Mishandling Exceptional Conditions (OWASP A10:2025)", he: "טיפול בשגיאות: Mishandling Exceptional Conditions (OWASP A10:2025)" },
  tldr: {
    en: "Classify every error (transient vs permanent, caller's fault vs ours, expected vs bug), fail closed on anything security-related, never swallow, add context as it bubbles up, retry only what's transient and idempotent, clean up resources, hide internals from clients, and test the error paths on purpose.",
    he: "מסווגים כל שגיאה (חולפת מול קבועה, אשמת ה-caller מול אשמתנו, צפויה מול באג), נכשלים 'סגור' בכל מה שקשור לאבטחה, לא בולעים, מוסיפים הקשר כשהשגיאה עולה למעלה, עושים retry רק למה שחולף ואידמפוטנטי, משחררים משאבים, מסתירים פרטים פנימיים מהלקוח, ובודקים את מסלולי השגיאה בכוונה."
  },
  intro: {
    en: `<p>The permission service was down for ten minutes, and in those ten minutes every user could delete every document. The code had error handling: a <code>catch</code> block that wrote a warning to the log and returned <code>true</code>, with the comment "don't block users".</p>
<p>Nobody decided that an outage should make everyone an admin. It happened because the question "what should we do when this fails?" was answered in a hurry, inside a catch block. In this lesson you'll learn to answer it on purpose: sort errors by what they require, decide which doors stay closed, clean up, and test the paths that only run on bad days.</p>`,
    he: `<p>שירות ההרשאות היה למטה עשר דקות, ובעשר הדקות האלה כל משתמש יכול היה למחוק כל מסמך. היה בקוד טיפול בשגיאות: בלוק <code>catch</code> שרשם אזהרה ללוג והחזיר <code>true</code>, עם ההערה "don't block users".</p>
<p>אף אחד לא החליט ש-outage יהפוך את כולם לאדמינים. זה קרה כי על השאלה "מה עושים כשזה נכשל?" ענו בחיפזון, בתוך בלוק catch. בשיעור הזה תלמד לענות עליה בכוונה: למיין שגיאות לפי מה שהן דורשות, להחליט אילו דלתות נשארות סגורות, לנקות אחריך, ולבדוק את המסלולים שרצים רק בימים רעים.</p>`
  },
  analogy: {
    en: "A bank vault door has a rule: if the power fails, it stays locked (fail closed). A fire exit has the opposite rule: if the power fails, it opens (fail open). Neither is 'right' in general — each door decides on purpose. Most security bugs in error handling are doors nobody decided about: an exception in the 'check permission' code that falls through to 'allow' because the catch block just logged and moved on.",
    he: "לדלת של כספת בבנק יש חוק: אם החשמל נופל, היא נשארת נעולה (fail closed). ליציאת חירום יש חוק הפוך: אם החשמל נופל, היא נפתחת (fail open). אף אחד מהם לא 'נכון' באופן כללי — כל דלת מחליטה בכוונה. רוב באגי האבטחה בטיפול בשגיאות הם דלתות שאף אחד לא החליט לגביהן: exception בקוד של 'בדוק הרשאה' שנופל ל-'אשר' כי בלוק ה-catch רק רשם ללוג והמשיך."
  },
  sections: [
    {
      h: { en: "Five kinds of errors, five reactions", he: "חמישה סוגי שגיאות, חמש תגובות" },
      body: {
        en: `<p>"Handle errors properly" means nothing until you say which error. A wrong email from a user and an empty connection pool need opposite reactions. As you read the table, find the row of our permission service:</p>
<table>
<tr><th>Class</th><th>Examples</th><th>Reaction</th><th>HTTP</th></tr>
<tr><td>Caller error (permanent)</td><td>Invalid input, not found, not allowed</td><td>Return a clear error, don't retry, don't page anyone</td><td>400/403/404/409/422</td></tr>
<tr><td>Transient dependency</td><td>Timeout, connection reset, 503, deadlock victim, throttled</td><td>Retry with backoff + jitter if idempotent; circuit-break</td><td>503/504 + Retry-After</td></tr>
<tr><td>Permanent dependency</td><td>Auth to vendor revoked, schema mismatch</td><td>Fail fast, alert, degrade feature</td><td>502/503</td></tr>
<tr><td>Resource exhaustion</td><td>Pool empty, disk full, OOM, queue full</td><td>Shed load, fail fast, alert</td><td>503/429</td></tr>
<tr><td>Bug / invariant violated</td><td>Null deref, impossible state, assertion</td><td>Crash the request (or process), log loudly, alert</td><td>500</td></tr>
</table>
<p>It's the second row: a dependency with a temporary problem. The right reaction is a retry or a 503. Returning <code>true</code> isn't in the table at all.</p>
<p>This kind of bug is common enough to have its own place in <strong>OWASP Top 10:2025: A10, Mishandling of Exceptional Conditions</strong>. It covers failing open, sensitive data in error messages, inconsistent state after a partial failure, unhandled exceptions that crash the service (DoS), and logic that quietly continues after something it depends on has failed.</p>
<blockquote>💡 Real world: define the classes as types in your codebase (<code>ValidationError</code>, <code>NotFound</code>, <code>Conflict</code>, <code>DependencyUnavailable</code>) and map them to status codes in exactly one place, the global handler. Then every engineer gets status codes and retry semantics right for free.</blockquote>
<p>Now let's repair the function itself.</p>`,
        he: `<p>"לטפל בשגיאות כמו שצריך" לא אומר כלום עד שאומרים איזו שגיאה. מייל שגוי ממשתמש ו-connection pool ריק דורשים תגובות הפוכות. תוך כדי קריאת הטבלה, מצא את השורה של שירות ההרשאות שלנו:</p>
<table>
<tr><th>סוג</th><th>דוגמאות</th><th>תגובה</th><th>HTTP</th></tr>
<tr><td>שגיאת caller (קבועה)</td><td>קלט לא תקין, לא נמצא, אין הרשאה</td><td>להחזיר שגיאה ברורה, לא לעשות retry, לא להעיר אף אחד</td><td>400/403/404/409/422</td></tr>
<tr><td>תלות חולפת</td><td>Timeout, connection reset, 503, קורבן deadlock, throttled</td><td>Retry עם backoff + jitter אם אידמפוטנטי; circuit breaker</td><td>503/504 + Retry-After</td></tr>
<tr><td>תלות קבועה</td><td>ה-auth מול הספק בוטל, אי-התאמה ב-schema</td><td>Fail fast, alert, להוריד את הפיצ'ר בחן</td><td>502/503</td></tr>
<tr><td>מיצוי משאבים</td><td>Pool ריק, דיסק מלא, OOM, תור מלא</td><td>Load shedding, fail fast, alert</td><td>503/429</td></tr>
<tr><td>באג / invariant שנשבר</td><td>Null deref, מצב בלתי אפשרי, assertion</td><td>להפיל את הבקשה (או את ה-process), לוג רועש, alert</td><td>500</td></tr>
</table>
<p>זאת השורה השנייה: תלות עם בעיה זמנית. התגובה הנכונה היא retry או 503. להחזיר <code>true</code> לא מופיע בטבלה בכלל.</p>
<p>הבאג הזה נפוץ מספיק כדי לקבל מקום משלו ב-<strong>OWASP Top 10:2025, סעיף A10, Mishandling of Exceptional Conditions</strong>. הסעיף כולל כשל פתוח (fail open), מידע רגיש בהודעות שגיאה, state לא עקבי אחרי כשל חלקי, exceptions לא מטופלים שמפילים את השירות (DoS), ולוגיקה שממשיכה בשקט אחרי שמשהו שהיא תלויה בו נכשל.</p>
<blockquote>💡 מהשטח: הגדר את הסוגים כטיפוסים בקוד (<code>ValidationError</code>, <code>NotFound</code>, <code>Conflict</code>, <code>DependencyUnavailable</code>) ומפה אותם ל-status codes במקום אחד בלבד, ה-global handler. ככה כל מהנדס מקבל status codes וסמנטיקת retry נכונים בחינם.</blockquote>
<p>עכשיו נתקן את הפונקציה עצמה.</p>`
      }
    },
    {
      h: { en: "Fail closed, never swallow, add context", he: "להיכשל סגור, לא לבלוע, להוסיף הקשר" },
      body: {
        en: `<p>Here is the function from the opening, and below it the repaired version. Compare the two <code>except</code> lines: which exception each one catches, and what comes out.</p>
<pre># BAD: an outage of the policy service = everyone is admin
def can_delete(user, doc):
    try:
        return policy.check(user, "delete", doc)
    except Exception as e:
        log.warning("policy check failed: %s", e)
        return True        # "don't block users"

# GOOD: fail closed, surface it, alert
def can_delete(user, doc):
    try:
        return policy.check(user, "delete", doc, timeout=0.2)
    except PolicyUnavailable:
        metrics.inc("authz_unavailable")
        raise ServiceUnavailable("authorization unavailable")</pre>
<p>The good version catches only the failure it knows, counts it so an alert can fire, and refuses. There's also a timeout, so a slow policy service can't hang the request. This is called <strong>failing closed</strong>: when in doubt, the door stays shut.</p>
<p><strong>Security decisions fail closed</strong>: authentication, authorization, signature checks, input validation, rate limits on expensive operations. <strong>Non-critical features fail open</strong>, or degrade: a page without recommendations, avatars or analytics is still a page. Write the choice down for each dependency.</p>
<p>The bad version had a second problem, almost hidden: the error disappeared. <strong>Never swallow an error.</strong> An empty <code>catch {}</code> turns a loud failure that you can debug into silent data corruption. If you really expect something and ignore it, catch the <em>specific</em> type and write why.</p>
<p>And when you pass an error up, <strong>wrap it with context</strong>, so that the log tells a story and not just "connection refused". In Go and in Java, notice that the original cause is kept:</p>
<pre>// Go: %w keeps the cause for errors.Is / errors.As
if err := repo.Save(ctx, order); err != nil {
    return fmt.Errorf("save order %s for tenant %s: %w",
        order.ID, order.TenantID, err)
}
// later
if errors.Is(err, sql.ErrNoRows) { return NotFound }</pre>
<pre>// Java: keep the cause
catch (SQLException e) {
  throw new OrderSaveException("save order " + id, e);
}</pre>
<p>The log now says which order, which tenant and why, and code higher up can still ask about the original error (<code>errors.Is</code>).</p>
<p>Whether anyone remembers to do this depends partly on the language.</p>`,
        he: `<p>הנה הפונקציה מהפתיחה, ומתחתיה הגרסה המתוקנת. השווה בין שתי שורות ה-<code>except</code>: איזו שגיאה כל אחת תופסת, ומה יוצא ממנה.</p>
<pre># BAD: an outage of the policy service = everyone is admin
def can_delete(user, doc):
    try:
        return policy.check(user, "delete", doc)
    except Exception as e:
        log.warning("policy check failed: %s", e)
        return True        # "don't block users"

# GOOD: fail closed, surface it, alert
def can_delete(user, doc):
    try:
        return policy.check(user, "delete", doc, timeout=0.2)
    except PolicyUnavailable:
        metrics.inc("authz_unavailable")
        raise ServiceUnavailable("authorization unavailable")</pre>
<p>הגרסה הטובה תופסת רק את הכשל שהיא מכירה, סופרת אותו כדי ש-alert יוכל לקפוץ, ומסרבת. יש בה גם timeout, כדי ששירות policy איטי לא יתקע את הבקשה. לזה קוראים <strong>fail closed</strong>: כשיש ספק, הדלת נשארת סגורה.</p>
<p><strong>החלטות אבטחה נכשלות סגור</strong>: authentication, authorization, בדיקות חתימה, ולידציה של קלט, rate limits על פעולות יקרות. <strong>פיצ'רים לא קריטיים נכשלים פתוח</strong>, או יורדים בחן: דף בלי המלצות, תמונות פרופיל או אנליטיקה הוא עדיין דף. כתוב את הבחירה לכל תלות.</p>
<p>לגרסה הרעה הייתה בעיה שנייה, כמעט נסתרת: השגיאה נעלמה. <strong>אף פעם לא בולעים שגיאה.</strong> <code>catch {}</code> ריק הופך כשל רועש שאפשר לדבג להשחתת מידע שקטה. אם אתה באמת מצפה למשהו ומתעלם ממנו, תפוס את הטיפוס ה<em>ספציפי</em> וכתוב למה.</p>
<p>וכשמעבירים שגיאה למעלה, <strong>עוטפים אותה בהקשר</strong>, כדי שהלוג יספר סיפור ולא רק "connection refused". ב-Go וב-Java שים לב שהסיבה המקורית נשמרת:</p>
<pre>// Go: %w keeps the cause for errors.Is / errors.As
if err := repo.Save(ctx, order); err != nil {
    return fmt.Errorf("save order %s for tenant %s: %w",
        order.ID, order.TenantID, err)
}
// later
if errors.Is(err, sql.ErrNoRows) { return NotFound }</pre>
<pre>// Java: keep the cause
catch (SQLException e) {
  throw new OrderSaveException("save order " + id, e);
}</pre>
<p>הלוג אומר עכשיו איזו הזמנה, איזה tenant ולמה, וקוד גבוה יותר עדיין יכול לשאול על השגיאה המקורית (<code>errors.Is</code>).</p>
<p>אם מישהו יזכור לעשות את זה או לא, תלוי בחלקו בשפה.</p>`
      }
    },
    {
      h: { en: "Exceptions, result types, cleanup and timeouts", he: "Exceptions, טיפוסי Result, ניקוי ו-timeouts" },
      body: {
        en: `<p>With <strong>exceptions</strong> (Java, C#, Python, JS), errors jump up the stack invisibly. They're easy to write, and it's easy to forget what can throw. With <strong>errors as values</strong> (Go <code>err</code>, Rust <code>Result&lt;T, E&gt;</code>, a functional <code>Either</code>), the signature says that the function can fail, and the compiler or linter reminds you to handle it. In Rust, every <code>?</code> marks a place where the function may return early with an error:</p>
<pre>// Rust: the ? operator propagates, the type documents failure
fn load_cfg(p: &amp;str) -&gt; Result&lt;Config, CfgError&gt; {
    let raw = std::fs::read_to_string(p)?;
    let cfg: Config = toml::from_str(&amp;raw)?;
    cfg.validate()?;
    Ok(cfg)
}</pre>
<p>Three lines can fail, and you see all three. In a language with exceptions there's a good middle way: exceptions for bugs and infrastructure failures, and <em>return values</em> (<code>Optional</code>, a Result type or a sealed union) for expected business outcomes such as "insufficient funds".</p>
<p>In any language, an early exit is dangerous if something stays open. <strong>Release resources</strong> on success <em>and</em> on failure. If each failed request leaks a connection, a 1% error rate drains the pool and becomes a full outage. Each language has a construct that closes for you:</p>
<pre>with pool.connection() as conn:        # Python
using var conn = await ds.OpenAsync(); // C#
try (var conn = ds.getConnection()) {} // Java
defer rows.Close()                     // Go</pre>
<p>Waiting is a leak too. <strong>Put a timeout on everything</strong>: network calls, DB queries (<code>statement_timeout</code>), lock waits (<code>lock_timeout</code>) and queue receives. Pass the deadline on (gRPC deadline, <code>context.Context</code>, <code>AbortSignal</code>). Without it, a slow dependency hangs your threads, then empties your pool, and then it's your outage.</p>
<p>After a timeout you'll want to try again. <strong>Retry</strong> only transient errors on idempotent operations, with exponential backoff, jitter, a cap on attempts and a retry budget (≈10% extra load at most). See <a href="#/lesson/pr-idempotency">idempotency</a> and <a href="#/lesson/staff-overload-metastable">retry storms</a> for what happens otherwise.</p>
<p>That takes care of the errors you expected. What about the others?</p>`,
        he: `<p>עם <strong>exceptions</strong> (Java, C#, Python, JS) שגיאות קופצות במעלה ה-stack בלי שרואים. קל לכתוב אותן, וקל לשכוח מה יכול לזרוק. עם <strong>שגיאות כערכים</strong> (<code>err</code> ב-Go, <code>Result&lt;T, E&gt;</code> ב-Rust, <code>Either</code> בשפות פונקציונליות) החתימה אומרת שהפונקציה יכולה להיכשל, וה-compiler או ה-linter מזכיר לך לטפל. ב-Rust כל <code>?</code> מסמן מקום שבו הפונקציה עלולה לחזור מוקדם עם שגיאה:</p>
<pre>// Rust: the ? operator propagates, the type documents failure
fn load_cfg(p: &amp;str) -&gt; Result&lt;Config, CfgError&gt; {
    let raw = std::fs::read_to_string(p)?;
    let cfg: Config = toml::from_str(&amp;raw)?;
    cfg.validate()?;
    Ok(cfg)
}</pre>
<p>שלוש שורות יכולות להיכשל, ורואים את שלושתן. בשפה עם exceptions יש דרך ביניים טובה: exceptions לבאגים ולכשלי תשתית, ו<em>ערכי החזרה</em> (<code>Optional</code>, טיפוס Result או sealed union) לתוצאות עסקיות צפויות כמו "אין מספיק יתרה".</p>
<p>בכל שפה, יציאה מוקדמת מסוכנת אם משהו נשאר פתוח. <strong>שחרר משאבים</strong> בהצלחה <em>וגם</em> בכישלון. אם כל בקשה שנכשלת מדליפה connection, שיעור שגיאות של 1% מרוקן את ה-pool והופך ל-outage מלא. בכל שפה יש מבנה שסוגר בשבילך:</p>
<pre>with pool.connection() as conn:        # Python
using var conn = await ds.OpenAsync(); // C#
try (var conn = ds.getConnection()) {} // Java
defer rows.Close()                     // Go</pre>
<p>גם המתנה היא דליפה. <strong>שים timeout על הכול</strong>: קריאות רשת, שאילתות ל-DB (<code>statement_timeout</code>), המתנה לנעילה (<code>lock_timeout</code>) וקבלה מתור. העבר את ה-deadline הלאה (gRPC deadline, <code>context.Context</code>, <code>AbortSignal</code>). בלי זה, תלות איטית תוקעת לך את ה-threads, אחר כך מרוקנת את ה-pool, ואז זה כבר ה-outage שלך.</p>
<p>אחרי timeout תרצה לנסות שוב. עושים <strong>retry</strong> רק לשגיאות חולפות על פעולות אידמפוטנטיות, עם exponential backoff, jitter, תקרה למספר הניסיונות ו-retry budget (לכל היותר 10% עומס נוסף בערך). מה קורה אחרת? קרא על <a href="#/lesson/pr-idempotency">אידמפוטנטיות</a> ועל <a href="#/lesson/staff-overload-metastable">retry storms</a>.</p>
<p>זה מטפל בשגיאות שציפית להן. מה עם האחרות?</p>`
      }
    },
    {
      h: { en: "The last line of defense, and when to just crash", he: "קו ההגנה האחרון, ומתי פשוט לקרוס" },
      body: {
        en: `<p>Every process needs one place that catches whatever nobody caught. It does three things: writes one structured log with the stack trace and trace ID, increments a metric, and sends the client a generic answer without a stack trace, SQL, file paths or library versions. In Express it looks like this. Compare what goes to the log with what goes to the client:</p>
<pre>// Express: the global error handler (4 args)
app.use((err, req, res, next) =&gt; {
  const status = err.status ?? 500;
  log.error({ err, traceId: req.traceId, path: req.path });
  res.status(status).type("application/problem+json").json({
    type: status === 500 ? "about:blank" : err.type,
    title: status === 500 ? "Internal error" : err.message,
    status, traceId: req.traceId });
});
process.on("unhandledRejection", (e) =&gt; {
  log.fatal({ err: e }, "unhandled rejection");
  process.exit(1);   // let the orchestrator restart us
});</pre>
<p>For a 500 the client gets only "Internal error" and a <code>traceId</code>, and with that ID support can find the full story in the log.</p>
<p>The handler covers requests. Errors in <strong>background work</strong> disappear more easily, and each platform has its own way. A panic in a goroutine without <code>recover</code> kills the whole Go process. An unhandled promise rejection in Node (≥ 15) exits the process. An exception in a Java <code>ExecutorService</code> task is silently stored in a <code>Future</code> that nobody reads. So wrap worker loops: one bad message is logged and dead-lettered, and it's neither fatal nor lost.</p>
<p>The end of the sample may look strange: on an unhandled rejection, the process exits on purpose. This is <strong>crash-only design</strong>, or "let it crash" in Erlang/OTP. Instead of recovering from every strange state inside the process, crash fast and let a <em>supervisor</em> start again from a state known to be good. Kubernetes is such a supervisor, with liveness probes and <code>restartPolicy</code>.</p>
<p>It works only if startup is fast and idempotent, state lives outside the process, and work in progress is retried (queues with visibility timeouts). Watch for <code>CrashLoopBackOff</code>: a crash that repeats isn't recovery, it's an outage.</p>
<blockquote>⚠️ Production tip: page on error <em>rates</em> and burn rates (5xx ratio vs SLO), not on individual exceptions. Track "unhandled exceptions per release" as a quality metric: a new exception type appearing after a deploy is a strong rollback signal.</blockquote>
<p>A crash in the middle raises one more question: what about the half that was already done?</p>`,
        he: `<p>כל process צריך מקום אחד שתופס את מה שאף אחד לא תפס. הוא עושה שלושה דברים: כותב לוג מובנה אחד עם ה-stack trace וה-trace ID, מעלה metric, ושולח ללקוח תשובה גנרית בלי stack trace, SQL, נתיבי קבצים או גרסאות של ספריות. ב-Express זה נראה כך. השווה בין מה שהולך ללוג לבין מה שהולך ללקוח:</p>
<pre>// Express: the global error handler (4 args)
app.use((err, req, res, next) =&gt; {
  const status = err.status ?? 500;
  log.error({ err, traceId: req.traceId, path: req.path });
  res.status(status).type("application/problem+json").json({
    type: status === 500 ? "about:blank" : err.type,
    title: status === 500 ? "Internal error" : err.message,
    status, traceId: req.traceId });
});
process.on("unhandledRejection", (e) =&gt; {
  log.fatal({ err: e }, "unhandled rejection");
  process.exit(1);   // let the orchestrator restart us
});</pre>
<p>ב-500 הלקוח מקבל רק "Internal error" ו-<code>traceId</code>, ועם ה-ID הזה התמיכה מוצאת את הסיפור המלא בלוג.</p>
<p>ה-handler מכסה בקשות. שגיאות ב<strong>עבודת רקע</strong> נעלמות בקלות רבה יותר, ולכל פלטפורמה יש דרך משלה. panic ב-goroutine בלי <code>recover</code> הורג את כל ה-process של Go. ב-Node (מגרסה 15) unhandled promise rejection מסיים את ה-process. exception ב-task של <code>ExecutorService</code> ב-Java נשמר בשקט ב-<code>Future</code> שאף אחד לא קורא. לכן עוטפים לולאות של workers: הודעה רעה אחת נרשמת ונשלחת ל-dead letter, והיא לא הורגת ולא הולכת לאיבוד.</p>
<p>סוף הדוגמה נראה אולי מוזר: על unhandled rejection ה-process יוצא בכוונה. זה <strong>crash-only design</strong>, או "let it crash" ב-Erlang/OTP. במקום להתאושש מכל מצב מוזר בתוך ה-process, קורסים מהר ונותנים ל-<em>supervisor</em> להתחיל שוב ממצב שידוע שהוא טוב. Kubernetes הוא supervisor כזה, עם liveness probes ו-<code>restartPolicy</code>.</p>
<p>זה עובד רק אם העלייה מהירה ואידמפוטנטית, ה-state חי מחוץ ל-process, ועבודה שהייתה באמצע מקבלת retry (תורים עם visibility timeouts). שים לב ל-<code>CrashLoopBackOff</code>: קריסה שחוזרת על עצמה היא לא התאוששות, היא outage.</p>
<blockquote>⚠️ טיפ לפרודקשן: מעירים on-call על <em>שיעורי</em> שגיאה ו-burn rates (יחס 5xx מול ה-SLO), לא על exceptions בודדים. עוקבים אחרי מספר ה-unhandled exceptions בכל release כ-metric של איכות: טיפוס exception חדש שמופיע אחרי deploy הוא סימן חזק ל-rollback.</blockquote>
<p>קריסה באמצע מעלה עוד שאלה: מה עם החצי שכבר נעשה?</p>`
      }
    },
    {
      h: { en: "Half-done work, and testing the bad days", he: "עבודה שנעשתה בחצי, ואיך בודקים ימים רעים" },
      body: {
        en: `<p>This is the nastiest kind of A10 bug, <strong>inconsistent state after a partial failure</strong>: the charge succeeded and the DB write failed, the file was uploaded without its metadata, 3 of 5 items were reserved. A catch block can't fix it, only a design can. Keep the side effect of each step in one local transaction, and publish events through an <a href="#/lesson/arch-event-driven">outbox</a>. Model work with several steps as a saga, where every step has a compensation that undoes it, and run reconcilers that find and repair drift.</p>
<p>How do you know it works? Error paths are the least-tested code you own, and the code that runs during incidents. So make failures happen, at three levels:</p>
<ul>
<li><strong>Unit:</strong> fakes or mocks that throw (<code>side_effect=TimeoutError</code>). Assert the exact status, the number of retries, that nothing was half-written, and that the authorization check failed closed.</li>
<li><strong>Integration:</strong> Toxiproxy between the service and its DB or Redis adds latency, resets and bandwidth limits. You can also <code>pause()</code> a testcontainer in the middle of a test.</li>
<li><strong>System:</strong> fault injection in the mesh (Istio <code>fault.abort</code>/<code>fault.delay</code>) and chaos experiments (kill pods, drop a zone), with a hypothesis and abort conditions.</li>
</ul>
<p>The first sample is the unit test that would have caught our bug. The second makes one call in ten to the payments service fail in staging:</p>
<pre># pytest: authz must fail closed when the policy service is down
def test_delete_denied_when_policy_unavailable(client, policy):
    policy.check.side_effect = PolicyUnavailable()
    r = client.delete("/docs/42", headers=USER)
    assert r.status_code == 503
    assert docs_repo.exists("42")      # nothing was deleted</pre>
<pre># Istio: 10% of calls to payments return 503 (staging)
http:
- fault:
    abort: { percentage: { value: 10 }, httpStatus: 503 }
  route: [ { destination: { host: payments } } ]</pre>
<p>The most important line in the first one is the last: the document still exists. With the old code, this test is red on the day it's written, and not ten minutes into an outage.</p>
<p>So the next time you write a <code>catch</code>, ask three questions: which kind of error is this, what is worse here, to allow by mistake or to refuse by mistake, and who will know that it happened? To practice on a running system, continue with <a href="#/lesson/rel-chaos-engineering">chaos engineering</a>, and for the rest of the OWASP list see <a href="#/lesson/pr-owasp-2025">OWASP Top 10:2025</a>.</p>`,
        he: `<p>זה הסוג הכי מגעיל של באגי A10, <strong>state לא עקבי אחרי כשל חלקי</strong>: החיוב הצליח והכתיבה ל-DB נכשלה, הקובץ עלה בלי ה-metadata, 3 מתוך 5 פריטים נשמרו. בלוק catch לא יתקן את זה, רק design. מחזיקים את ה-side effect של כל שלב בטרנזקציה מקומית אחת, ומפרסמים events דרך <a href="#/lesson/arch-event-driven">outbox</a>. עבודה עם כמה שלבים ממדלים כ-saga, שבה לכל שלב יש compensation שמבטל אותו, ומריצים reconcilers שמוצאים ומתקנים drift.</p>
<p>איך יודעים שזה עובד? מסלולי שגיאה הם הקוד הכי פחות בדוק שלך, והקוד שרץ בזמן תקלות. לכן גורמים לכשלים לקרות, בשלוש רמות:</p>
<ul>
<li><strong>Unit:</strong> fakes או mocks שזורקים (<code>side_effect=TimeoutError</code>). בודקים את ה-status המדויק, את מספר ה-retries, ששום דבר לא נכתב בחצי, ושבדיקת ההרשאות נכשלה סגור.</li>
<li><strong>Integration:</strong> כלי בשם Toxiproxy, בין השירות ל-DB או ל-Redis, מוסיף latency, resets והגבלת רוחב פס. אפשר גם לעשות <code>pause()</code> ל-testcontainer באמצע בדיקה.</li>
<li><strong>System:</strong> הזרקת תקלות ב-mesh (<code>fault.abort</code> או <code>fault.delay</code> ב-Istio) וניסויי chaos (להרוג pods, להפיל zone), עם השערה ותנאי עצירה.</li>
</ul>
<p>הדוגמה הראשונה היא ה-unit test שהיה תופס את הבאג שלנו. השנייה מכשילה ב-staging קריאה אחת מכל עשר לשירות התשלומים:</p>
<pre># pytest: authz must fail closed when the policy service is down
def test_delete_denied_when_policy_unavailable(client, policy):
    policy.check.side_effect = PolicyUnavailable()
    r = client.delete("/docs/42", headers=USER)
    assert r.status_code == 503
    assert docs_repo.exists("42")      # nothing was deleted</pre>
<pre># Istio: 10% of calls to payments return 503 (staging)
http:
- fault:
    abort: { percentage: { value: 10 }, httpStatus: 503 }
  route: [ { destination: { host: payments } } ]</pre>
<p>השורה הכי חשובה בראשונה היא האחרונה: המסמך עדיין קיים. עם הקוד הישן, הבדיקה הזאת אדומה ביום שכותבים אותה, ולא עשר דקות לתוך outage.</p>
<p>אז בפעם הבאה שאתה כותב <code>catch</code>, שאל שלוש שאלות: איזה סוג שגיאה זה, מה גרוע יותר כאן, לאשר בטעות או לסרב בטעות, ומי ידע שזה קרה? כדי לתרגל על מערכת רצה, המשך אל <a href="#/lesson/rel-chaos-engineering">chaos engineering</a>, ולשאר הרשימה של OWASP ראה <a href="#/lesson/pr-owasp-2025">OWASP Top 10:2025</a>.</p>`
      }
    }
  ],
  diagram: `             error happens
                   |
        +----------+-----------+-------------+-------------+
        |          |           |             |             |
     caller     transient   permanent    exhausted       bug
     4xx        dependency  dependency   resources    invariant
     no retry   retry+jitter fail fast    shed load    500 + crash
                if idempotent alert        503/429      supervisor
                circuit-break degrade                   restarts
        |
  security check failed?  ->  FAIL CLOSED (deny / 503), never allow
        |
  global handler: log(stack, traceId) + metric + generic problem+json`,
  handsOn: [
    { cmd: "node -e \"Promise.reject(new Error('boom')); setTimeout(()=>console.log('still alive?'),100)\"; echo exit=$?", what: { en: "See that an unhandled promise rejection kills a modern Node process (exit code 1) — 'still alive?' never prints.", he: "רואים ש-unhandled promise rejection הורג process מודרני של Node (exit code 1) — 'still alive?' לא מודפס אף פעם." } },
    { cmd: "toxiproxy-cli toxic add -t latency -a latency=3000 pg_proxy", what: { en: "Inject 3 s of latency between your service and Postgres; check that timeouts fire, the pool doesn't drain and the API returns 503, not a hang.", he: "מזריקים 3 שניות latency בין השירות ל-Postgres; בודקים שה-timeouts קופצים, ה-pool לא מתרוקן וה-API מחזיר 503 ולא נתקע." } },
    { cmd: "grep -rnE \"except( Exception)?:\\s*(pass|$)|catch *\\([^)]*\\) *\\{ *\\}\" --include=*.py --include=*.js --include=*.ts src/", what: { en: "Hunt for swallowed errors: bare except/pass and empty catch blocks.", he: "מחפשים שגיאות שנבלעות: except ריק עם pass ובלוקי catch ריקים." } },
    { cmd: "psql -c \"SET statement_timeout = '2s'; SELECT pg_sleep(5);\"", what: { en: "See a DB-side timeout fire (ERROR: canceling statement due to statement timeout) — set one per role/app in production.", he: "רואים timeout בצד ה-DB קופץ (ERROR: canceling statement due to statement timeout) — מגדירים כזה לכל role/אפליקציה בפרודקשן." } }
  ],
  mnemonic: {
    en: "C-L-O-S-E: Classify, Log with context, Open only for non-critical (security fails closed), Shut resources (finally/defer), Expose nothing internal. And: test the sad path like the happy one.",
    he: "C-L-O-S-E: Classify (לסווג), Log עם הקשר, Open רק ללא-קריטי (אבטחה נכשלת סגור), Shut משאבים (finally/defer), Expose כלום פנימי. ובנוסף: בודקים את המסלול העצוב כמו את השמח."
  },
  pitfalls: [
    { en: "Fail-open security: catch blocks that return true/allow when the auth, policy or signature service errors out.", he: "אבטחה שנכשלת פתוח: בלוקי catch שמחזירים true/allow כששירות ה-auth, ה-policy או החתימות נכשל." },
    { en: "Retrying everything: retrying 400s and 403s wastes capacity, and retrying non-idempotent POSTs double-charges customers.", he: "Retry על הכול: retry על 400 ו-403 מבזבז קיבולת, ו-retry על POSTs לא אידמפוטנטיים מחייב לקוחות פעמיים." },
    { en: "Leaking internals in error responses: stack traces, SQL, internal hostnames and library versions are reconnaissance for attackers.", he: "דליפת פרטים פנימיים בתשובות שגיאה: stack traces, SQL, hostnames פנימיים וגרסאות ספריות הם מודיעין לתוקפים." },
    { en: "Errors lost in background work: exceptions inside executors, goroutines or fire-and-forget promises that nobody observes.", he: "שגיאות שנאבדות בעבודת רקע: exceptions בתוך executors, goroutines או promises של fire-and-forget שאף אחד לא מסתכל עליהם." }
  ],
  interview: [
    { q: { en: "How do you decide whether a dependency failure should fail open or closed?", he: "איך מחליטים אם כשל של תלות צריך להיכשל פתוח או סגור?" },
      a: { en: "Ask what's worse: wrongly allowing or wrongly denying. Anything that protects security, money or data integrity (authn, authz, payment verification, fraud checks on high-value actions, quota on expensive operations) fails closed — return 503 and alert. Features that only enrich the experience (recommendations, personalization, analytics) fail open with a fallback. Some cases are tiered: a fraud check may fail open for small amounts and closed above a threshold. Document the choice per dependency in the design doc and test it.", he: "שואלים מה יותר גרוע: לאשר בטעות או לדחות בטעות. כל מה שמגן על אבטחה, כסף או שלמות מידע (authn, authz, אימות תשלום, בדיקות fraud לפעולות בעלות ערך גבוה, quota על פעולות יקרות) נכשל סגור — מחזירים 503 ומתריעים. פיצ'רים שרק מעשירים את החוויה (המלצות, פרסונליזציה, אנליטיקה) נכשלים פתוח עם fallback. יש מקרים מדורגים: בדיקת fraud יכולה להיכשל פתוח לסכומים קטנים וסגור מעל סף. מתעדים את הבחירה לכל תלות במסמך ה-design ובודקים אותה." } },
    { q: { en: "A service shows rare 500s that nobody can reproduce. How do you approach it?", he: "שירות מראה 500 נדירים שאף אחד לא מצליח לשחזר. איך ניגשים?" },
      a: { en: "First make errors observable: global handler logging the full cause chain with trace IDs, error type and route as metric labels, and sampling traces for failed requests. Group by exception type and endpoint, correlate with deploys, dependency latency and specific tenants/inputs. Look for timeouts and pool exhaustion masquerading as 500s (they should be 503/504), and for swallowed or re-wrapped errors losing the cause. Then reproduce with fault injection (Toxiproxy, mesh faults) and add a regression test on that error path.", he: "קודם הופכים שגיאות לנצפות: global handler שרושם את כל שרשרת הסיבות עם trace IDs, סוג ה-exception וה-route כ-labels ב-metric, ו-sampling של traces לבקשות שנכשלו. מקבצים לפי סוג exception ו-endpoint, מצליבים עם deploys, latency של תלויות ו-tenants/קלטים ספציפיים. מחפשים timeouts ומיצוי pool שמתחפשים ל-500 (הם אמורים להיות 503/504), ושגיאות שנבלעו או נעטפו מחדש ואיבדו את הסיבה. אז משחזרים עם הזרקת תקלות (Toxiproxy, תקלות ב-mesh) ומוסיפים בדיקת רגרסיה על מסלול השגיאה." } }
  ],
  quiz: [
    { q: { en: "The authorization service times out. What should the API do for a 'delete document' request?", he: "שירות ה-authorization עושה timeout. מה ה-API צריך לעשות לבקשת 'מחק מסמך'?" },
      options: [ { en: "Allow it, to avoid blocking users", he: "לאשר, כדי לא לחסום משתמשים" }, { en: "Fail closed: deny with 503 and alert", he: "להיכשל סגור: לדחות עם 503 ולהתריע" }, { en: "Retry forever", he: "לנסות שוב לנצח" }, { en: "Return 200 with an error flag", he: "להחזיר 200 עם דגל שגיאה" } ],
      answer: 1, explain: { en: "Security decisions fail closed; availability of authz is something you engineer and alert on, not bypass.", he: "החלטות אבטחה נכשלות סגור; את הזמינות של ה-authz מהנדסים ומתריעים עליה, לא עוקפים." } },
    { q: { en: "Which errors are good candidates for automatic retry?", he: "אילו שגיאות מתאימות ל-retry אוטומטי?" },
      options: [ { en: "422 validation errors", he: "שגיאות ולידציה 422" }, { en: "Transient ones (timeouts, 503, deadlock victim) on idempotent operations", he: "חולפות (timeouts, 503, קורבן deadlock) על פעולות אידמפוטנטיות" }, { en: "403 Forbidden", he: "403 Forbidden" }, { en: "Every 500 on any POST", he: "כל 500 על כל POST" } ],
      answer: 1, explain: { en: "Permanent errors will fail again; non-idempotent retries cause duplicates.", he: "שגיאות קבועות ייכשלו שוב; retry לא אידמפוטנטי יוצר כפילויות." } },
    { q: { en: "What should a 500 response body contain?", he: "מה צריך להיות ב-body של תשובת 500?" },
      options: [ { en: "The full stack trace for easier debugging", he: "את כל ה-stack trace כדי שיהיה קל לדבג" }, { en: "A generic message plus a trace ID; details go to server logs", he: "הודעה גנרית ועוד trace ID; הפרטים הולכים ללוגים בשרת" }, { en: "The SQL query that failed", he: "את ה-SQL שנכשל" }, { en: "Nothing, an empty 200", he: "כלום, 200 ריק" } ],
      answer: 1, explain: { en: "The trace ID lets support find the logs without leaking internals to attackers.", he: "ה-trace ID מאפשר לתמיכה למצוא את הלוגים בלי לדלוף פרטים פנימיים לתוקפים." } },
    { q: { en: "'Let it crash' works well only when…", he: "'Let it crash' עובד טוב רק כש…" },
      options: [ { en: "The process holds important state in memory", he: "ה-process מחזיק state חשוב בזיכרון" }, { en: "A supervisor restarts quickly, startup is idempotent, and state/in-flight work lives outside the process", he: "Supervisor מפעיל מחדש מהר, העלייה אידמפוטנטית, וה-state והעבודה שבאמצע חיים מחוץ ל-process" }, { en: "There are no health checks", he: "אין health checks" }, { en: "Errors are swallowed", he: "שגיאות נבלעות" } ],
      answer: 1, explain: { en: "Crash-only design relies on fast, safe restarts and externalized state; otherwise crashes lose work or loop.", he: "Crash-only design נשען על הפעלה מחדש מהירה ובטוחה ועל state חיצוני; אחרת קריסות מאבדות עבודה או נכנסות ללולאה." } }
  ],
  related: ["pr-owasp-2025", "pr-idempotency", "pr-third-party-deps", "pr-input-validation", "pr-api-design", "staff-overload-metastable", "rel-chaos-engineering", "pr-unit-testing-craft"]
});

INFRA.glossary.push(
  { term: "Problem Details (RFC 9457)", track: "principal", lesson: "pr-input-validation",
    def: { en: "Standard JSON error envelope (application/problem+json) with type, title, status, detail and instance; successor of RFC 7807.", he: "מעטפת שגיאה סטנדרטית ב-JSON (application/problem+json) עם type, title, status, detail ו-instance; היורש של RFC 7807." } },
  { term: "Parse, don't validate", track: "principal", lesson: "pr-input-validation",
    def: { en: "Convert untrusted input at the boundary into a typed value that can only hold valid data, instead of checking it and passing the raw value on.", he: "להמיר קלט לא-אמין בגבול לערך typed שיכול להחזיק רק מידע תקין, במקום לבדוק אותו ולהעביר את הערך הגולמי הלאה." } },
  { term: "Canonicalization", track: "principal", lesson: "pr-input-validation",
    def: { en: "Reducing input to its single standard form (decoded, normalized Unicode, resolved path) before validating it, so alternate spellings can't bypass checks.", he: "הבאת קלט לצורה הסטנדרטית היחידה שלו (אחרי decode, Unicode מנורמל, path אחרי resolve) לפני הוולידציה, כדי שאיותים חלופיים לא יעקפו בדיקות." } },
  { term: "ReDoS", track: "principal", lesson: "pr-input-validation",
    def: { en: "Regular-expression denial of service: a backtracking regex takes exponential time on a crafted input, pinning CPU.", he: "Regular-expression denial of service: regex עם backtracking לוקח זמן אקספוננציאלי על קלט מתוכנן ותוקע את ה-CPU." } },
  { term: "ETag / If-Match", track: "principal", lesson: "pr-api-design",
    def: { en: "A version tag returned with a resource; sending it back in If-Match makes an update conditional (412 if someone changed it) — optimistic concurrency over HTTP.", he: "תג גרסה שחוזר עם resource; שליחתו חזרה ב-If-Match הופכת עדכון למותנה (412 אם מישהו שינה בינתיים) — optimistic concurrency מעל HTTP." } },
  { term: "Sunset header", track: "principal", lesson: "pr-api-design",
    def: { en: "HTTP response header (RFC 8594) announcing the date an endpoint will stop working; paired with the Deprecation header.", he: "Header בתשובת HTTP (RFC 8594) שמכריז על התאריך שבו endpoint יפסיק לעבוד; הולך יחד עם header ה-Deprecation." } },
  { term: "SCIM", track: "principal", lesson: "pr-enterprise-integrations",
    def: { en: "System for Cross-domain Identity Management (RFC 7643/7644): a REST standard IdPs use to create, update and deactivate users and groups in your app.", he: "System for Cross-domain Identity Management (RFC 7643/7644): תקן REST ש-IdPs משתמשים בו כדי ליצור, לעדכן ולבטל משתמשים וקבוצות באפליקציה שלך." } },
  { term: "SAML", track: "principal", lesson: "pr-enterprise-integrations",
    def: { en: "XML-based SSO standard where the identity provider sends a signed assertion about the user to the service provider; still the most common enterprise SSO.", he: "תקן SSO מבוסס XML שבו ה-identity provider שולח assertion חתום על המשתמש ל-service provider; עדיין ה-SSO הכי נפוץ ב-Enterprise." } },
  { term: "Fail closed", track: "principal", lesson: "pr-error-handling",
    def: { en: "On error, deny or stop rather than allow (the opposite of fail open). Required for security decisions such as authentication and authorization.", he: "בשגיאה — לדחות או לעצור ולא לאשר (ההפך מ-fail open). חובה בהחלטות אבטחה כמו authentication ו-authorization." } },
  { term: "Let it crash", track: "principal", lesson: "pr-error-handling",
    def: { en: "Erlang/OTP philosophy: don't defensively recover from every bad state in-process; crash fast and let a supervisor restart from a known-good state.", he: "הפילוסופיה של Erlang/OTP: לא מנסים להתאושש בתוך ה-process מכל מצב רע; קורסים מהר ונותנים ל-supervisor להפעיל מחדש ממצב ידוע וטוב." } }
);
