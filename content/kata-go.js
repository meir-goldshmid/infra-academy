/* Dojo katas: Go. Checked by the real Go toolchain (tests, then go vet). Format: CONTENT_SCHEMA.md, "Katas". */
window.INFRA = window.INFRA || { lessons: [], glossary: [], scenarios: [] };
INFRA.katas = INFRA.katas || [];
INFRA.katas.push(
{
  id: "go-slice-map-traps", track: "go", level: 1, kind: "fix", minutes: 12, lessons: ["lang-go-basics"],
  title: { en: "Two services, one array: slice and map traps", he: "שני שירותים, מערך אחד: המלכודות של slice ו-map" },
  why: { en: "A tool starts every service from the same base flags. After a refactor \"shop\" runs with the name of \"billing\". Nobody wrote that value there: two slices share one array.", he: "כלי מריץ את כל השירותים מאותם flags בסיסיים. אחרי refactor השירות shop רץ עם השם של billing. אף אחד לא כתב שם את הערך הזה: שני slice-ים חולקים מערך אחד." },
  learn: {
    en: `<p>A slice is a small header (pointer, length, capacity) over an array. Copying the slice copies the header, not the array. <code>append</code> writes into the same array while there is spare capacity:</p>
<pre>a := make([]int, 2, 10)     // length 2, room for 10
b := append(a, 7)
c := append(a, 8)           // same array, same place
fmt.Println(b[2])           // 8, not 7

b = slices.Concat(a, []int{7})   // always a new array
d := slices.Clone(a)             // a copy that you may change</pre>
<p>A map is a reference too: a function that writes to its argument changes the map of the caller. The zero value of a map is <code>nil</code>. Reading from it works and gives zero values, writing to it panics. Create it first: <code>if m == nil { m = map[string]int{} }</code>.</p>`,
    he: `<p>ה-slice הוא header קטן (מצביע, אורך, capacity) מעל מערך. כשמעתיקים slice מעתיקים את ה-header ולא את המערך. הפונקציה <code>append</code> כותבת לאותו מערך כל עוד נשאר מקום פנוי:</p>
<pre>a := make([]int, 2, 10)     // length 2, room for 10
b := append(a, 7)
c := append(a, 8)           // same array, same place
fmt.Println(b[2])           // 8, not 7

b = slices.Concat(a, []int{7})   // always a new array
d := slices.Clone(a)             // a copy that you may change</pre>
<p>גם map הוא הפניה: פונקציה שכותבת לתוך map שקיבלה משנה את ה-map של הקורא. ערך האפס של map הוא <code>nil</code>. קריאה ממנו עובדת ומחזירה ערכי אפס, וכתיבה אליו עושה panic. צור אותו קודם: <code>if m == nil { m = map[string]int{} }</code>.</p>`
  },
  task: {
    en: `<p>Fix the four functions. Keep the signatures and the field <code>pods</code>.</p><ul><li><code>Args</code>: two calls with the same <code>base</code> give independent results, and <code>base</code> stays as it was.</li><li><code>Labels</code>: values of <code>own</code> win over <code>defaults</code>. Either map may be nil. Neither is changed, and the result is never nil.</li><li><code>Inventory.Add</code> works on the zero value <code>var inv Inventory</code>.</li><li><code>Inventory.Pods</code>: what the caller does with the result never changes the inventory.</li></ul>`,
    he: `<p>תקן את ארבע הפונקציות. אל תשנה את החתימות ואת השדה <code>pods</code>.</p><ul><li>הפונקציה <code>Args</code>: שתי קריאות עם אותו <code>base</code> נותנות תוצאות בלתי תלויות, ו-<code>base</code> נשאר כמו שהיה.</li><li>הפונקציה <code>Labels</code>: ערכים של <code>own</code> גוברים על <code>defaults</code>. כל אחד מהם יכול להיות nil. אף אחד מהם לא משתנה, והתוצאה אף פעם לא nil.</li><li>המתודה <code>Inventory.Add</code> עובדת גם על ערך האפס <code>var inv Inventory</code>.</li><li>המתודה <code>Inventory.Pods</code>: מה שהקורא עושה עם התוצאה אף פעם לא משנה את ה-inventory.</li></ul>`
  },
  files: { "services.go": `package kata

// Args builds the command line of one service from the shared flags.
func Args(base []string, name string) []string {
	return append(base, "--name", name)
}

// Labels merges the labels of a service over the team defaults.
func Labels(defaults, own map[string]string) map[string]string {
	for k, v := range own {
		defaults[k] = v
	}
	return defaults
}

// Inventory holds the pod names of every namespace. The zero value is ready to use.
type Inventory struct {
	pods map[string][]string
}

func (i *Inventory) Add(namespace, pod string) {
	i.pods[namespace] = append(i.pods[namespace], pod)
}

// Pods returns the pods of one namespace, in the order they were added.
func (i *Inventory) Pods(namespace string) []string {
	return i.pods[namespace]
}
` },
  tests: { "services_test.go": `package kata

import (
	"maps"
	"slices"
	"testing"
)

func TestArgsAreIndependent(t *testing.T) {
	base := make([]string, 0, 8)
	base = append(base, "--region", "eu-west-1")
	shop, billing := Args(base, "shop"), Args(base, "billing")
	if want := []string{"--region", "eu-west-1", "--name", "shop"}; !slices.Equal(shop, want) {
		t.Errorf("after building billing, the args of shop are %q, want %q", shop, want)
	}
	if want := []string{"--region", "eu-west-1", "--name", "billing"}; !slices.Equal(billing, want) {
		t.Errorf("the args of billing are %q, want %q", billing, want)
	}
	shop[0] = "--zone"
	if base[0] != "--region" || base[:3][2] != "" {
		t.Errorf("the array behind base changed: %q", base[:4])
	}
}

func TestLabelsMergeIntoANewMap(t *testing.T) {
	defaults, own := map[string]string{"team": "core", "env": "dev"}, map[string]string{"env": "prod"}
	got := Labels(defaults, own)
	if want := map[string]string{"team": "core", "env": "prod"}; !maps.Equal(got, want) {
		t.Errorf("Labels = %v, want %v", got, want)
	}
	if defaults["env"] != "dev" {
		t.Errorf("the defaults of the whole team are now %v", defaults)
	}
	if got != nil {
		got["env"] = "test"
	}
	if own["env"] != "prod" || defaults["env"] != "dev" {
		t.Error("changing the result changed one of the inputs")
	}
}

func TestLabelsWithNilMaps(t *testing.T) {
	if got := Labels(nil, nil); got == nil {
		t.Error("Labels(nil, nil) = nil, want an empty map that the caller can write to")
	}
	one := map[string]string{"env": "dev"}
	if got := Labels(one, nil); !maps.Equal(got, one) {
		t.Errorf("Labels(%v, nil) = %v", one, got)
	}
	defer func() {
		if p := recover(); p != nil {
			t.Errorf("Labels(nil, own) panics: %v", p)
		}
	}()
	if got := Labels(nil, one); !maps.Equal(got, one) {
		t.Errorf("Labels(nil, %v) = %v", one, got)
	}
}

func TestZeroInventoryIsReady(t *testing.T) {
	defer func() {
		if p := recover(); p != nil {
			t.Errorf("Add on the zero value panics: %v", p)
		}
	}()
	var inv Inventory
	inv.Add("shop", "web-1")
	inv.Add("shop", "web-2")
	inv.Add("dev", "db-0")
	if got := inv.Pods("shop"); !slices.Equal(got, []string{"web-1", "web-2"}) {
		t.Errorf("Pods(shop) = %q", got)
	}
	if got := inv.Pods("nope"); len(got) != 0 {
		t.Errorf("Pods(nope) = %q, want nothing", got)
	}
}

func TestPodsIsACopy(t *testing.T) {
	inv := Inventory{pods: map[string][]string{"shop": {"web-1", "web-2", "web-3"}}}
	got := inv.Pods("shop")
	slices.Reverse(got)
	_ = append(got[:1], "x")
	if now := inv.Pods("shop"); !slices.Equal(now, []string{"web-1", "web-2", "web-3"}) {
		t.Errorf("the caller changed its result, and the inventory became %q", now)
	}
}
` },
  solution: { "services.go": `package kata

import (
	"maps"
	"slices"
)

// Args builds the command line of one service from the shared flags.
func Args(base []string, name string) []string {
	return slices.Concat(base, []string{"--name", name})
}

// Labels merges the labels of a service over the team defaults.
func Labels(defaults, own map[string]string) map[string]string {
	out := make(map[string]string, len(defaults)+len(own))
	maps.Copy(out, defaults)
	maps.Copy(out, own)
	return out
}

// Inventory holds the pod names of every namespace. The zero value is ready to use.
type Inventory struct {
	pods map[string][]string
}

func (i *Inventory) Add(namespace, pod string) {
	if i.pods == nil {
		i.pods = map[string][]string{}
	}
	i.pods[namespace] = append(i.pods[namespace], pod)
}

// Pods returns the pods of one namespace, in the order they were added.
func (i *Inventory) Pods(namespace string) []string {
	return slices.Clone(i.pods[namespace])
}
` },
  hints: [
    { en: `Ask about every returned slice and map: who else holds the same array or the same map?`, he: `שאל על כל slice ו-map שחוזרים מהפונקציה: מי עוד מחזיק את אותו מערך או את אותו map?` },
    { en: `<code>slices.Concat</code> and <code>slices.Clone</code> always build a new array. For maps, make an empty one and call <code>maps.Copy(dst, src)</code> twice. Ranging over a nil map is fine.`, he: `הפונקציות <code>slices.Concat</code> ו-<code>slices.Clone</code> תמיד בונות מערך חדש. עבור map, צור אחד ריק וקרא פעמיים ל-<code>maps.Copy(dst, src)</code>. מעבר על map שהוא nil תקין לגמרי.` },
    { en: `In <code>Add</code>, before the write: <code>if i.pods == nil { i.pods = map[string][]string{} }</code>.`, he: `בתוך <code>Add</code>, לפני הכתיבה: <code>if i.pods == nil { i.pods = map[string][]string{} }</code>.` }
  ],
  after: {
    en: `<ul><li>The aliasing bug hides in tests: with a literal such as <code>[]string{"a", "b"}</code> length equals capacity, so <code>append</code> always copies. It shows up when the base was itself built with <code>append</code>.</li><li><code>base[:len(base):len(base)]</code> cuts the capacity, so the next <code>append</code> must copy. You will see this form in the standard library.</li><li>A small slice of a big array keeps the whole array in memory. If you cut 20 bytes out of a 50 MB file, clone them.</li><li><code>slices.Clone</code> and <code>maps.Clone</code> are shallow. Pointers and inner slices are still shared. <code>maps.Clone(nil)</code> returns nil, so it is not enough for <code>Labels</code>.</li></ul>`,
    he: `<ul><li>באג השיתוף מתחבא בבדיקות: ב-literal כמו <code>[]string{"a", "b"}</code> האורך שווה ל-capacity, ולכן <code>append</code> תמיד מעתיק. הוא מופיע כשה-base עצמו נבנה עם <code>append</code>.</li><li>הביטוי <code>base[:len(base):len(base)]</code> חותך את ה-capacity, ולכן ה-<code>append</code> הבא חייב להעתיק. תראה את הצורה הזאת בספרייה הסטנדרטית.</li><li>חתיכה קטנה של מערך גדול מחזיקה את כל המערך בזיכרון. אם חתכת 20 בתים מקובץ של 50 MB, שכפל אותם.</li><li>הפונקציות <code>slices.Clone</code> ו-<code>maps.Clone</code> מעתיקות רק שכבה אחת. מצביעים ו-slice-ים פנימיים עדיין משותפים. הקריאה <code>maps.Clone(nil)</code> מחזירה nil, ולכן היא לא מספיקה ל-<code>Labels</code>.</li></ul>`
  }
},
{
  id: "go-wrap-errors", track: "go", level: 1, kind: "fix", minutes: 12, lessons: ["lang-go-basics"],
  title: { en: "Errors that keep their cause", he: "שגיאות ששומרות על הסיבה" },
  why: { en: "A deploy script calls your tool and looks at the exit code. \"Not found\" means skip, \"bad config\" means stop. Today every failure exits with 1, because the cause was flattened into text on the way up.", he: "סקריפט deploy מריץ את הכלי שלך ומסתכל על ה-exit code. \"לא נמצא\" אומר לדלג, \"config שבור\" אומר לעצור. היום כל כישלון יוצא עם 1, כי הסיבה הפכה לטקסט בדרך למעלה." },
  learn: {
    en: `<p>An error in Go is a value. <code>fmt.Errorf</code> with <code>%w</code> adds text and <b>keeps the original inside</b>. With <code>%v</code> only the text survives.</p>
<pre>var ErrLocked = errors.New("state is locked")          // a fixed value to compare with

err := fmt.Errorf("apply %s: %w", "network", ErrLocked)
errors.Is(err, ErrLocked)                              // true. err == ErrLocked is false

type QuotaError struct { Limit int; Err error }        // a type, when the caller needs data
func (e *QuotaError) Error() string { return fmt.Sprintf("over the quota of %d: %v", e.Limit, e.Err) }
func (e *QuotaError) Unwrap() error { return e.Err }   // lets Is and As look inside

var q *QuotaError
if errors.As(err, &amp;q) { fmt.Println(q.Limit) }</pre>
<p><code>errors.Is</code> asks "is this value somewhere in the chain?". <code>errors.As</code> asks "is there an error of this type?" and gives it to you.</p>`,
    he: `<p>שגיאה ב-Go היא ערך. הפונקציה <code>fmt.Errorf</code> עם <code>%w</code> מוסיפה טקסט ו<b>שומרת את המקור בפנים</b>. עם <code>%v</code> נשאר רק הטקסט.</p>
<pre>var ErrLocked = errors.New("state is locked")          // a fixed value to compare with

err := fmt.Errorf("apply %s: %w", "network", ErrLocked)
errors.Is(err, ErrLocked)                              // true. err == ErrLocked is false

type QuotaError struct { Limit int; Err error }        // a type, when the caller needs data
func (e *QuotaError) Error() string { return fmt.Sprintf("over the quota of %d: %v", e.Limit, e.Err) }
func (e *QuotaError) Unwrap() error { return e.Err }   // lets Is and As look inside

var q *QuotaError
if errors.As(err, &amp;q) { fmt.Println(q.Limit) }</pre>
<p>הפונקציה <code>errors.Is</code> שואלת "האם הערך הזה נמצא איפשהו בשרשרת?". הפונקציה <code>errors.As</code> שואלת "האם יש שם שגיאה מהסוג הזה?" ונותנת לך אותה.</p>`
  },
  task: {
    en: `<p>Fix the file. Keep the names and signatures.</p><ul><li><code>Port</code>, unknown service: the error wraps <code>ErrNotFound</code> and contains the service name.</li><li><code>Port</code>, value that is not a number: the error holds a <code>*FieldError</code> with <code>Field</code> = <code>"port"</code>, contains the service name, and still matches the cause from <code>strconv</code> (<code>strconv.ErrSyntax</code>, <code>strconv.ErrRange</code>).</li><li><code>ExitCode</code>: 0 for nil, 4 for <code>ErrNotFound</code>, 2 for a <code>*FieldError</code>, 1 for anything else, also when more text was wrapped around the error.</li></ul>`,
    he: `<p>תקן את הקובץ. אל תשנה שמות וחתימות.</p><ul><li>הפונקציה <code>Port</code>, שירות לא מוכר: השגיאה עוטפת את <code>ErrNotFound</code> וכוללת את שם השירות.</li><li>הפונקציה <code>Port</code>, ערך שאינו מספר: בתוך השגיאה יש <code>*FieldError</code> עם <code>Field</code> שווה <code>"port"</code>, היא כוללת את שם השירות, ועדיין מזהים בה את הסיבה מ-<code>strconv</code> (כלומר <code>strconv.ErrSyntax</code> או <code>strconv.ErrRange</code>).</li><li>הפונקציה <code>ExitCode</code>: מחזירה 0 ל-nil, 4 ל-<code>ErrNotFound</code>, 2 ל-<code>*FieldError</code> ו-1 לכל השאר, גם כשעטפו את השגיאה בעוד טקסט.</li></ul>`
  },
  files: { "config.go": `package kata

import (
	"errors"
	"fmt"
	"strconv"
)

var ErrNotFound = errors.New("service not found")

// FieldError says which field of the config is bad, and why.
type FieldError struct {
	Field string
	Err   error
}

func (e *FieldError) Error() string { return fmt.Sprintf("field %s: %v", e.Field, e.Err) }

// Port returns the port of a service. ports is the raw config: name to port.
func Port(ports map[string]string, service string) (int, error) {
	raw, ok := ports[service]
	if !ok {
		return 0, fmt.Errorf("%s: %v", service, ErrNotFound)
	}
	n, err := strconv.Atoi(raw)
	if err != nil {
		return 0, fmt.Errorf("%s: %v", service, &FieldError{Field: "port", Err: err})
	}
	return n, nil
}

// ExitCode is what the command returns to the shell.
func ExitCode(err error) int {
	if err == nil {
		return 0
	}
	if err == ErrNotFound {
		return 4
	}
	if _, ok := err.(*FieldError); ok {
		return 2
	}
	return 1
}
` },
  tests: { "config_test.go": `package kata

import (
	"errors"
	"fmt"
	"io"
	"strconv"
	"strings"
	"testing"
)

var ports = map[string]string{"shop": "8080", "billing": "http", "search": "99999999999999999999"}

func TestKnownService(t *testing.T) {
	if n, err := Port(ports, "shop"); n != 8080 || err != nil {
		t.Errorf("Port(shop) = %d, %v, want 8080 and no error", n, err)
	}
}

func TestUnknownServiceWrapsErrNotFound(t *testing.T) {
	_, err := Port(ports, "cart")
	if !errors.Is(err, ErrNotFound) {
		t.Errorf("errors.Is(err, ErrNotFound) is false for %q, want true", err)
	}
	if err == nil || !strings.Contains(err.Error(), "cart") {
		t.Errorf("err = %v, want the service name in it", err)
	}
}

func TestBadPortIsAFieldError(t *testing.T) {
	_, err := Port(ports, "billing")
	var fe *FieldError
	if !errors.As(err, &fe) {
		t.Fatalf("no *FieldError inside %q", err)
	}
	if fe.Field != "port" || !strings.Contains(err.Error(), "billing") {
		t.Errorf("err = %q with field %q, want the service name and the field port", err, fe.Field)
	}
}

func TestTheCauseFromStrconvIsStillThere(t *testing.T) {
	if _, err := Port(ports, "billing"); !errors.Is(err, strconv.ErrSyntax) {
		t.Errorf("errors.Is(err, strconv.ErrSyntax) is false for %q", err)
	}
	if _, err := Port(ports, "search"); !errors.Is(err, strconv.ErrRange) {
		t.Errorf("errors.Is(err, strconv.ErrRange) is false for %q", err)
	}
}

func TestExitCode(t *testing.T) {
	_, notFound := Port(ports, "cart")
	_, badPort := Port(ports, "billing")
	for _, c := range []struct {
		name string
		err  error
		want int
	}{
		{"nil", nil, 0},
		{"not found", notFound, 4},
		{"not found, wrapped again", fmt.Errorf("deploy: %w", notFound), 4},
		{"bad port", badPort, 2},
		{"bad port, wrapped again", fmt.Errorf("deploy: %w", badPort), 2},
		{"something else", io.ErrUnexpectedEOF, 1},
	} {
		if got := ExitCode(c.err); got != c.want {
			t.Errorf("%s: ExitCode = %d, want %d", c.name, got, c.want)
		}
	}
}
` },
  solution: { "config.go": `package kata

import (
	"errors"
	"fmt"
	"strconv"
)

var ErrNotFound = errors.New("service not found")

// FieldError says which field of the config is bad, and why.
type FieldError struct {
	Field string
	Err   error
}

func (e *FieldError) Error() string { return fmt.Sprintf("field %s: %v", e.Field, e.Err) }
func (e *FieldError) Unwrap() error { return e.Err }

// Port returns the port of a service. ports is the raw config: name to port.
func Port(ports map[string]string, service string) (int, error) {
	raw, ok := ports[service]
	if !ok {
		return 0, fmt.Errorf("%s: %w", service, ErrNotFound)
	}
	n, err := strconv.Atoi(raw)
	if err != nil {
		return 0, fmt.Errorf("%s: %w", service, &FieldError{Field: "port", Err: err})
	}
	return n, nil
}

// ExitCode is what the command returns to the shell.
func ExitCode(err error) int {
	var fe *FieldError
	switch {
	case err == nil:
		return 0
	case errors.Is(err, ErrNotFound):
		return 4
	case errors.As(err, &fe):
		return 2
	}
	return 1
}
` },
  hints: [
    { en: `Look at the verb in every <code>fmt.Errorf</code>. Which one keeps the error, and which one only prints it?`, he: `הסתכל על ה-verb בכל <code>fmt.Errorf</code>. איזה מהם שומר את השגיאה, ואיזה רק מדפיס אותה?` },
    { en: `<code>errors.Is</code> and <code>errors.As</code> can only look inside a type that has the method <code>Unwrap() error</code>.`, he: `הפונקציות <code>errors.Is</code> ו-<code>errors.As</code> יכולות להסתכל לתוך סוג שגיאה רק אם יש לו מתודה <code>Unwrap() error</code>.` },
    { en: `In <code>ExitCode</code> replace <code>==</code> with <code>errors.Is(err, ErrNotFound)</code>, and the type assertion with <code>var fe *FieldError; errors.As(err, &amp;fe)</code>.`, he: `בתוך <code>ExitCode</code> החלף את <code>==</code> ב-<code>errors.Is(err, ErrNotFound)</code>, ואת ה-type assertion ב-<code>var fe *FieldError; errors.As(err, &amp;fe)</code>.` }
  ],
  after: {
    en: `<ul><li>Wrapping with <code>%w</code> makes the cause part of your API: callers will depend on it. Use <code>%v</code> on purpose when you want to hide a detail, such as which database driver you use.</li><li>Never return a nil <code>*FieldError</code> from a function whose result is <code>error</code>. The interface then holds a type, so <code>err != nil</code> is true.</li><li>Handle an error once: either log it or return it. Doing both prints the same failure at every level.</li><li>Since Go 1.26 there is a shorter, type-safe form: <code>fe, ok := errors.AsType[*FieldError](err)</code>.</li></ul>`,
    he: `<ul><li>עטיפה עם <code>%w</code> הופכת את הסיבה לחלק מה-API שלך, וקוראים יסתמכו עליה. השתמש ב-<code>%v</code> בכוונה כשאתה רוצה להסתיר פרט, למשל באיזה driver של database אתה משתמש.</li><li>אל תחזיר <code>*FieldError</code> שהוא nil מפונקציה שמחזירה <code>error</code>. ה-interface מחזיק אז סוג, ולכן <code>err != nil</code> נותן true.</li><li>טפל בשגיאה פעם אחת: או שרושמים ללוג או שמחזירים. מי שעושה את שניהם מדפיס את אותו כישלון בכל שכבה.</li><li>מאז Go 1.26 יש צורה קצרה ובטוחה יותר: <code>fe, ok := errors.AsType[*FieldError](err)</code>.</li></ul>`
  }
},
{
  id: "go-parse-size", track: "go", level: 1, kind: "write", minutes: 15, lessons: ["lang-go-basics"],
  title: { en: "Parse sizes such as 10Mi, from a table", he: "פענוח גדלים כמו 10Mi, מתוך טבלה" },
  why: { en: "Memory limits, disk alerts and upload quotas all arrive as \"512Mi\" or \"2G\". A sloppy parser reads \"10MB\" as 10 bytes and the alert never fires.", he: "הגבלות זיכרון, התראות דיסק ומכסות העלאה מגיעות תמיד בתור \"512Mi\" או \"2G\". פענוח מרושל קורא את \"10MB\" בתור 10 בתים, וההתראה אף פעם לא יורה." },
  learn: {
    en: `<p>When rules differ only in data, put the data in a slice of structs and write one loop. A new rule is then one more line. The tests of this kata have the same shape: a table of inputs and wanted results.</p>
<pre>var units = []struct{ suffix string; secs int64 }{ {"h", 3600}, {"m", 60}, {"s", 1} }

func parseWait(s string) (int64, error) {
    for _, u := range units {
        num, ok := strings.CutSuffix(s, u.suffix)     // "90m" gives "90", true
        if !ok { continue }
        n, err := strconv.ParseUint(num, 10, 63)      // digits only: no sign, no spaces
        if err != nil { return 0, fmt.Errorf("wait %q: %w", s, err) }
        return int64(n) * u.secs, nil
    }
    return 0, fmt.Errorf("wait %q: no unit", s)
}</pre>
<p>Integers in Go wrap around without any error when they overflow. Check <b>before</b> you multiply: <code>n &gt; math.MaxInt64 / factor</code>.</p>`,
    he: `<p>כשהכללים שונים רק בנתונים, שים את הנתונים ב-slice של struct-ים וכתוב לולאה אחת. כלל חדש הוא אז עוד שורה אחת. גם הבדיקות של ה-kata הזה בנויות כך: טבלה של קלטים ותוצאות רצויות.</p>
<pre>var units = []struct{ suffix string; secs int64 }{ {"h", 3600}, {"m", 60}, {"s", 1} }

func parseWait(s string) (int64, error) {
    for _, u := range units {
        num, ok := strings.CutSuffix(s, u.suffix)     // "90m" gives "90", true
        if !ok { continue }
        n, err := strconv.ParseUint(num, 10, 63)      // digits only: no sign, no spaces
        if err != nil { return 0, fmt.Errorf("wait %q: %w", s, err) }
        return int64(n) * u.secs, nil
    }
    return 0, fmt.Errorf("wait %q: no unit", s)
}</pre>
<p>מספרים שלמים ב-Go גולשים בלי שום שגיאה כשהם עוברים את הגבול. בדוק <b>לפני</b> הכפל: <code>n &gt; math.MaxInt64 / factor</code>.</p>`
  },
  task: {
    en: `<p>Write <code>ParseSize</code>. The input is one or more digits <code>0-9</code> and then at most one unit:</p><ul><li>no unit: bytes;</li><li><code>k</code>, <code>M</code>, <code>G</code>: powers of 1000;</li><li><code>Ki</code>, <code>Mi</code>, <code>Gi</code>: powers of 1024.</li></ul><p>Units are case-sensitive. Everything else is an error that contains the input: an empty string, a sign, spaces, a fraction, an unknown unit, a unit without a number, and a result that does not fit in <code>int64</code>.</p>`,
    he: `<p>כתוב את <code>ParseSize</code>. הקלט הוא ספרה אחת או יותר (<code>0-9</code>), ואחריהן לכל היותר יחידה אחת:</p><ul><li>בלי יחידה: בתים.</li><li>היחידות <code>k</code>, <code>M</code>, <code>G</code>: חזקות של 1000.</li><li>היחידות <code>Ki</code>, <code>Mi</code>, <code>Gi</code>: חזקות של 1024.</li></ul><p>יש הבדל בין אותיות גדולות לקטנות. כל דבר אחר הוא שגיאה שכוללת את הקלט: מחרוזת ריקה, סימן פלוס או מינוס, רווחים, שבר, יחידה לא מוכרת, יחידה בלי מספר, ותוצאה שלא נכנסת ב-<code>int64</code>.</p>`
  },
  files: { "size.go": `package kata

import "strconv"

// ParseSize turns "512", "10k" or "10Mi" into bytes.
func ParseSize(s string) (int64, error) {
	return strconv.ParseInt(s, 10, 64)
}
` },
  tests: { "size_test.go": `package kata

import (
	"strings"
	"testing"
)

func TestSizes(t *testing.T) {
	for _, c := range []struct {
		in   string
		want int64
	}{
		{"0", 0},
		{"512", 512},
		{"10k", 10_000},
		{"250M", 250_000_000},
		{"2G", 2_000_000_000},
		{"10Ki", 10_240},
		{"10Mi", 10_485_760},
		{"2Gi", 2_147_483_648},
		{"0010Ki", 10_240},
		{"9223372036854775807", 9_223_372_036_854_775_807},
	} {
		got, err := ParseSize(c.in)
		if err != nil || got != c.want {
			t.Errorf("ParseSize(%q) = %d, %v, want %d", c.in, got, err, c.want)
		}
	}
}

func bad(t *testing.T, inputs ...string) {
	t.Helper()
	for _, in := range inputs {
		got, err := ParseSize(in)
		if err == nil {
			t.Errorf("ParseSize(%q) = %d without an error, want an error", in, got)
		} else if !strings.Contains(err.Error(), in) {
			t.Errorf("ParseSize(%q): the error is %q, want the input in it", in, err)
		}
	}
}

func TestUnknownUnits(t *testing.T) { bad(t, "10MB", "10K", "10mi", "10m", "10KiB", "10MiMi", "10kk") }

func TestBadNumbers(t *testing.T) {
	bad(t, "", "Mi", "k", "-5", "-5Mi", "+5", "+5Mi", "1.5Gi", "10 Mi", " 10Mi", "10Mi ", "1_000", "0x10", "1e3")
}

func TestOverflow(t *testing.T) {
	bad(t, "9223372036854775808", "9999999999Gi", "9223372036854775807Ki", "18446744073709551616k", "8589934592Gi")
	if got, err := ParseSize("8589934591Gi"); err != nil || got != 8589934591<<30 {
		t.Errorf("ParseSize(\\"8589934591Gi\\") = %d, %v, want %d (it still fits)", got, err, int64(8589934591<<30))
	}
}
` },
  solution: { "size.go": `package kata

import (
	"fmt"
	"math"
	"strconv"
	"strings"
)

var units = []struct {
	suffix string
	factor uint64
}{
	{"Ki", 1 << 10}, {"Mi", 1 << 20}, {"Gi", 1 << 30},
	{"k", 1e3}, {"M", 1e6}, {"G", 1e9},
	{"", 1}, // always matches, so it is last
}

// ParseSize turns "512", "10k" or "10Mi" into bytes.
func ParseSize(s string) (int64, error) {
	for _, u := range units {
		num, ok := strings.CutSuffix(s, u.suffix)
		if !ok {
			continue
		}
		n, err := strconv.ParseUint(num, 10, 63)
		if err != nil {
			return 0, fmt.Errorf("size %q: %w", s, err)
		}
		if n > math.MaxInt64/u.factor {
			return 0, fmt.Errorf("size %q does not fit in int64", s)
		}
		return int64(n * u.factor), nil
	}
	panic("unreachable: the empty suffix always matches")
}
` },
  hints: [
    { en: `Make a table of suffix and factor. The empty suffix with factor 1 can be a row too, if it is the last one.`, he: `בנה טבלה של סיומת ומכפיל. גם סיומת ריקה עם מכפיל 1 יכולה להיות שורה, אם היא האחרונה.` },
    { en: `<code>strconv.ParseInt</code> accepts <code>-5</code> and <code>+5</code>. <code>strconv.ParseUint(num, 10, 63)</code> accepts neither, and 63 bits is exactly what fits in <code>int64</code>.`, he: `הפונקציה <code>strconv.ParseInt</code> מקבלת גם <code>-5</code> וגם <code>+5</code>. לעומתה <code>strconv.ParseUint(num, 10, 63)</code> דוחה את שניהם, ו-63 ביטים הם בדיוק מה שנכנס ב-<code>int64</code>.` },
    { en: `Wrap the errors with <code>fmt.Errorf("size %q: %w", s, err)</code>, and return an error when <code>n &gt; math.MaxInt64/factor</code>.`, he: `עטוף את השגיאות עם <code>fmt.Errorf("size %q: %w", s, err)</code>, והחזר שגיאה כאשר <code>n &gt; math.MaxInt64/factor</code>.` }
  ],
  after: {
    en: `<ul><li>In Kubernetes <code>400m</code> of memory is 0.4 bytes, because <code>m</code> means milli. The API accepts it. People who meant <code>400Mi</code> get a container that can't start.</li><li>Real Kubernetes code uses <code>resource.ParseQuantity</code> from <code>k8s.io/apimachinery</code>. It also knows fractions, <code>Ti</code> and exponents.</li><li>In bigger tables wrap each row in <code>t.Run(c.in, ...)</code>. Then <code>go test -run 'TestSizes/10Mi'</code> runs one row.</li><li>A parser is a perfect target for <code>go test -fuzz</code>. A good property: it never panics, and it never returns a negative number.</li></ul>`,
    he: `<ul><li>ב-Kubernetes הערך <code>400m</code> של זיכרון הוא 0.4 בית, כי <code>m</code> פירושו milli. ה-API מקבל אותו. מי שהתכוון ל-<code>400Mi</code> מקבל container שלא מצליח לעלות.</li><li>קוד אמיתי של Kubernetes משתמש ב-<code>resource.ParseQuantity</code> מתוך <code>k8s.io/apimachinery</code>. הוא מכיר גם שברים, <code>Ti</code> וחזקות.</li><li>בטבלאות גדולות עטוף כל שורה ב-<code>t.Run(c.in, ...)</code>. אז הפקודה <code>go test -run 'TestSizes/10Mi'</code> מריצה שורה אחת.</li><li>פונקציית פענוח היא מטרה מושלמת ל-<code>go test -fuzz</code>. תכונה טובה לבדוק: היא אף פעם לא עושה panic ואף פעם לא מחזירה מספר שלילי.</li></ul>`
  }
},
{
  id: "go-http-handler", track: "go", level: 2, kind: "write", minutes: 20, lessons: ["go-http-server-internals"],
  title: { en: "An HTTP handler you can test without a server", he: "HTTP handler שאפשר לבדוק בלי שרת" },
  why: { en: "An internal API answers \"which version runs in production?\". When its database is down it returns 404, so a deploy script decides that the service is new and installs it again. Another day the raw database error, with the host name, reaches the browser.", he: "API פנימי עונה על השאלה \"איזו גרסה רצה ב-production?\". כשה-database שלו למטה הוא מחזיר 404, ולכן סקריפט ה-deploy מחליט שהשירות חדש ומתקין אותו שוב. ביום אחר שגיאת ה-database הגולמית, עם שם השרת, מגיעה עד הדפדפן." },
  learn: {
    en: `<p>Give the handler a <b>small interface</b> instead of a database. In production you pass the real store, in a test a fake of five lines. <code>httptest.NewRecorder</code> plays the network.</p>
<pre>type Clock interface { Now() time.Time }          // only what the handler needs

func NewClockHandler(c Clock) http.Handler {
    mux := http.NewServeMux()
    mux.HandleFunc("GET /time/{zone}", func(w http.ResponseWriter, r *http.Request) {
        loc, err := time.LoadLocation(r.PathValue("zone"))
        if err != nil {
            http.Error(w, "unknown zone", http.StatusNotFound)
            return                                  // http.Error does not stop the function
        }
        w.Header().Set("Content-Type", "application/json")
        json.NewEncoder(w).Encode(map[string]string{"time": c.Now().In(loc).String()})
    })
    return mux
}</pre>
<p>The order matters: headers first, then <code>WriteHeader(status)</code>, then the body. The first write sends status 200, and after it headers and status can't change. With a method in the pattern, the mux answers 405 for other methods by itself.</p>`,
    he: `<p>תן ל-handler <b>interface קטן</b> במקום database. ב-production מעבירים את ה-store האמיתי, ובבדיקה fake של חמש שורות. הרשת מוחלפת ב-<code>httptest.NewRecorder</code>.</p>
<pre>type Clock interface { Now() time.Time }          // only what the handler needs

func NewClockHandler(c Clock) http.Handler {
    mux := http.NewServeMux()
    mux.HandleFunc("GET /time/{zone}", func(w http.ResponseWriter, r *http.Request) {
        loc, err := time.LoadLocation(r.PathValue("zone"))
        if err != nil {
            http.Error(w, "unknown zone", http.StatusNotFound)
            return                                  // http.Error does not stop the function
        }
        w.Header().Set("Content-Type", "application/json")
        json.NewEncoder(w).Encode(map[string]string{"time": c.Now().In(loc).String()})
    })
    return mux
}</pre>
<p>הסדר חשוב: קודם headers, אחר כך <code>WriteHeader(status)</code>, ובסוף ה-body. הכתיבה הראשונה שולחת סטטוס 200, ואחריה אי אפשר לשנות headers או סטטוס. כשיש method בתוך ה-pattern, ה-mux עונה 405 לשאר ה-methods בעצמו.</p>`
  },
  task: {
    en: `<p>Write <code>NewHandler</code>:</p><ul><li><code>GET /releases/{service}</code> answers 200 with the release as JSON (the tags are on the struct).</li><li>When the store returns <code>ErrNotFound</code>, also wrapped: 404 with <code>{"error":"service not found"}</code>.</li><li>Any other error: 500 with <code>{"error":"internal error"}</code>. The real error text never leaves the server.</li><li><code>GET /healthz</code> answers 200 and doesn't touch the store.</li><li>Another method, such as POST or DELETE, on these paths: 405.</li><li>JSON answers, the errors too, have <code>Content-Type: application/json</code>.</li><li>The store gets the context of the request.</li></ul>`,
    he: `<p>כתוב את <code>NewHandler</code>:</p><ul><li>הבקשה <code>GET /releases/{service}</code> עונה 200 עם ה-release בתור JSON (ה-tags כבר על ה-struct).</li><li>כשה-store מחזיר <code>ErrNotFound</code>, גם אם הוא עטוף: 404 עם <code>{"error":"service not found"}</code>.</li><li>כל שגיאה אחרת: 500 עם <code>{"error":"internal error"}</code>. הטקסט של השגיאה האמיתית אף פעם לא יוצא מהשרת.</li><li>הבקשה <code>GET /healthz</code> עונה 200 ולא נוגעת ב-store.</li><li>כל method אחר, כמו POST או DELETE, על הנתיבים האלה: 405.</li><li>לתשובות JSON, גם לשגיאות, יש <code>Content-Type: application/json</code>.</li><li>ה-store מקבל את ה-context של הבקשה.</li></ul>`
  },
  files: { "handler.go": `package kata

import (
	"context"
	"encoding/json"
	"errors"
	"net/http"
)

var ErrNotFound = errors.New("not found")

type Release struct {
	Service string \`json:"service"\`
	Version string \`json:"version"\`
}

// Store is all that the handler needs. The real one talks to PostgreSQL.
type Store interface {
	Release(ctx context.Context, service string) (Release, error)
}

func NewHandler(s Store) http.Handler {
	mux := http.NewServeMux()
	mux.HandleFunc("/releases/{service}", func(w http.ResponseWriter, r *http.Request) {
		rel, err := s.Release(context.Background(), r.PathValue("service"))
		if err != nil {
			http.Error(w, err.Error(), http.StatusNotFound)
		}
		json.NewEncoder(w).Encode(rel)
	})
	return mux
}
` },
  tests: { "handler_test.go": `package kata

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
)

type ctxKey struct{}

type fakeStore struct {
	calls int
	trace any
	err   error
}

func (f *fakeStore) Release(ctx context.Context, service string) (Release, error) {
	f.calls++
	f.trace = ctx.Value(ctxKey{})
	if f.err != nil {
		return Release{}, f.err
	}
	if service != "shop" {
		return Release{}, fmt.Errorf("select %s: %w", service, ErrNotFound)
	}
	return Release{Service: "shop", Version: "v1.8.2"}, nil
}

func call(s Store, method, path string) *httptest.ResponseRecorder {
	req := httptest.NewRequest(method, path, nil)
	req = req.WithContext(context.WithValue(req.Context(), ctxKey{}, "trace-42"))
	rec := httptest.NewRecorder()
	NewHandler(s).ServeHTTP(rec, req)
	return rec
}

// wantJSON checks the status, the type and the whole body.
func wantJSON(t *testing.T, rec *httptest.ResponseRecorder, status int, body map[string]string) {
	t.Helper()
	if rec.Code != status {
		t.Errorf("status = %d, want %d", rec.Code, status)
	}
	if ct := rec.Result().Header.Get("Content-Type"); !strings.HasPrefix(ct, "application/json") {
		t.Errorf("Content-Type = %q, want application/json", ct)
	}
	var got map[string]string
	if err := json.Unmarshal(rec.Body.Bytes(), &got); err != nil || fmt.Sprint(got) != fmt.Sprint(body) {
		t.Errorf("body = %q, want the JSON of %v", rec.Body, body)
	}
}

func TestFound(t *testing.T) {
	wantJSON(t, call(&fakeStore{}, "GET", "/releases/shop"), 200, map[string]string{"service": "shop", "version": "v1.8.2"})
}

func TestNotFound(t *testing.T) {
	wantJSON(t, call(&fakeStore{}, "GET", "/releases/cart"), 404, map[string]string{"error": "service not found"})
}

func TestStoreFailureIsA500WithoutDetails(t *testing.T) {
	s := &fakeStore{err: errors.New("dial tcp db-0.internal:5432: connection refused")}
	wantJSON(t, call(s, "GET", "/releases/shop"), 500, map[string]string{"error": "internal error"})
}

func TestOnlyGet(t *testing.T) {
	for _, path := range []string{"/releases/shop", "/healthz"} {
		for _, method := range []string{"POST", "DELETE"} {
			s := &fakeStore{}
			if rec := call(s, method, path); rec.Code != http.StatusMethodNotAllowed || s.calls != 0 {
				t.Errorf("%s %s = %d with %d store calls, want 405 and none", method, path, rec.Code, s.calls)
			}
		}
	}
}

func TestHealthzDoesNotNeedTheStore(t *testing.T) {
	s := &fakeStore{err: errors.New("database is down")}
	if rec := call(s, "GET", "/healthz"); rec.Code != 200 || s.calls != 0 {
		t.Errorf("GET /healthz = %d with %d store calls, want 200 and none", rec.Code, s.calls)
	}
}

func TestStoreGetsTheRequestContext(t *testing.T) {
	s := &fakeStore{}
	call(s, "GET", "/releases/shop")
	if s.trace != "trace-42" {
		t.Errorf("the store got a context without the values of the request (trace = %v)", s.trace)
	}
}
` },
  solution: { "handler.go": `package kata

import (
	"context"
	"encoding/json"
	"errors"
	"log/slog"
	"net/http"
)

var ErrNotFound = errors.New("not found")

type Release struct {
	Service string \`json:"service"\`
	Version string \`json:"version"\`
}

// Store is all that the handler needs. The real one talks to PostgreSQL.
type Store interface {
	Release(ctx context.Context, service string) (Release, error)
}

func NewHandler(s Store) http.Handler {
	mux := http.NewServeMux()
	mux.HandleFunc("GET /healthz", func(w http.ResponseWriter, r *http.Request) {
		w.WriteHeader(http.StatusOK)
	})
	mux.HandleFunc("GET /releases/{service}", func(w http.ResponseWriter, r *http.Request) {
		service := r.PathValue("service")
		rel, err := s.Release(r.Context(), service)
		switch {
		case errors.Is(err, ErrNotFound):
			writeJSON(w, http.StatusNotFound, map[string]string{"error": "service not found"})
		case err != nil:
			slog.ErrorContext(r.Context(), "read release", "service", service, "err", err)
			writeJSON(w, http.StatusInternalServerError, map[string]string{"error": "internal error"})
		default:
			writeJSON(w, http.StatusOK, rel)
		}
	})
	return mux
}

func writeJSON(w http.ResponseWriter, status int, body any) {
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(status)
	json.NewEncoder(w).Encode(body)
}
` },
  hints: [
    { en: `Write one helper, <code>writeJSON(w, status, body)</code>, and use it for all the answers.`, he: `כתוב פונקציית עזר אחת, <code>writeJSON(w, status, body)</code>, והשתמש בה לכל התשובות.` },
    { en: `Put the method into the pattern: <code>"GET /releases/{service}"</code>. Then the 405 is free.`, he: `שים את ה-method בתוך ה-pattern: <code>"GET /releases/{service}"</code>. אז ה-405 מגיע בחינם.` },
    { en: `A <code>switch</code> with three cases: <code>errors.Is(err, ErrNotFound)</code>, <code>err != nil</code>, and default. Log the real error in the second one. Pass <code>r.Context()</code> to the store.`, he: `כתוב <code>switch</code> עם שלושה מקרים: <code>errors.Is(err, ErrNotFound)</code>, אחריו <code>err != nil</code>, ואחריו default. במקרה השני רשום ללוג את השגיאה האמיתית. העבר ל-store את <code>r.Context()</code>.` }
  ],
  after: {
    en: `<ul><li><code>r.Context()</code> ends when the client disconnects. The query stops too, instead of loading the database for nobody.</li><li>A zero <code>http.Server</code> has no timeouts. Set at least <code>ReadHeaderTimeout</code>, or slow clients can hold connections for ever.</li><li>Keep the database out of <code>/healthz</code> when it is a liveness probe. Otherwise one database failure restarts every pod. Put that check into readiness, and think twice there too.</li><li>Define the interface next to the code that <b>uses</b> it, with only the methods it calls. The PostgreSQL package returns a plain struct.</li></ul>`,
    he: `<ul><li>ה-context מ-<code>r.Context()</code> מסתיים כשהלקוח מתנתק. גם השאילתה נעצרת אז, ולא מעמיסה על ה-database בשביל אף אחד.</li><li>ל-<code>http.Server</code> בלי הגדרות אין timeouts בכלל. קבע לפחות <code>ReadHeaderTimeout</code>, אחרת לקוחות איטיים מחזיקים חיבורים לנצח.</li><li>אל תבדוק את ה-database בתוך <code>/healthz</code> אם זה ה-liveness probe. אחרת תקלה אחת ב-database מפעילה מחדש את כל ה-Pod-ים. הבדיקה הזאת שייכת ל-readiness, וגם שם כדאי לחשוב פעמיים.</li><li>הגדר את ה-interface ליד הקוד ש<b>משתמש</b> בו, רק עם המתודות שהוא קורא להן. החבילה של PostgreSQL מחזירה struct רגיל.</li></ul>`
  }
},
{
  id: "go-poll-context", track: "go", level: 2, kind: "fix", minutes: 15, lessons: ["go-concurrency"],
  title: { en: "Wait until it is ready, but not for ever", he: "לחכות עד שזה מוכן, אבל לא לנצח" },
  why: { en: "A migration job waits for the database. The deploy was cancelled an hour ago, and the job is still polling. When it does stop, all it says is \"timeout\", and nobody knows what it was waiting for.", he: "job של migration מחכה ל-database. ה-deploy בוטל לפני שעה, וה-job עדיין שואל. וכשהוא סוף סוף נעצר, הוא אומר רק timeout, ואף אחד לא יודע למה הוא חיכה." },
  learn: {
    en: `<p><code>time.Sleep</code> can't be interrupted. <code>select</code> can wait for the clock and for the context at the same time, and continues with whichever comes first:</p>
<pre>select {
case &lt;-ctx.Done():
    return ctx.Err()              // context.Canceled or context.DeadlineExceeded
case &lt;-time.After(delay):
}</pre>
<p>A context can have a child with a shorter life. The child ends at its own deadline or together with the parent. Call <code>cancel</code> as soon as you are done with it. In a loop, <code>defer cancel()</code> would wait for the end of the whole function, so call it directly:</p>
<pre>rowCtx, cancel := context.WithTimeout(ctx, 100*time.Millisecond)
err := readRow(rowCtx)
cancel()</pre>
<p>Now "the row was slow" and "the caller gave up" look alike in <code>err</code>. To tell them apart, look at <code>ctx.Err()</code> of the <b>parent</b>.</p>
<p>One trap: when both cases of a <code>select</code> are ready, Go picks one <b>at random</b>. So "the tick came" doesn't mean that the context is still alive.</p>`,
    he: `<p>אי אפשר להפסיק <code>time.Sleep</code> באמצע. לעומת זאת <code>select</code> מחכה גם לשעון וגם ל-context, וממשיך עם מי שמגיע ראשון:</p>
<pre>select {
case &lt;-ctx.Done():
    return ctx.Err()              // context.Canceled or context.DeadlineExceeded
case &lt;-time.After(delay):
}</pre>
<p>אפשר ליצור מ-context ילד עם חיים קצרים יותר. הילד מסתיים ב-deadline שלו או יחד עם ההורה. קרא ל-<code>cancel</code> ברגע שסיימת איתו. בתוך לולאה <code>defer cancel()</code> היה מחכה לסוף הפונקציה כולה, ולכן קרא לו ישירות:</p>
<pre>rowCtx, cancel := context.WithTimeout(ctx, 100*time.Millisecond)
err := readRow(rowCtx)
cancel()</pre>
<p>עכשיו "השורה הייתה איטית" ו"הקורא ויתר" נראים אותו דבר בתוך <code>err</code>. כדי להבדיל ביניהם, הסתכל על <code>ctx.Err()</code> של ה<b>הורה</b>.</p>
<p>מלכודת אחת: כששני המקרים של <code>select</code> מוכנים, Go בוחר אחד מהם <b>באקראי</b>. לכן זה שהגיעה פעימה של השעון לא אומר שה-context עדיין חי.</p>`
  },
  task: {
    en: `<p>Fix <code>WaitReady</code>. Keep the signature.</p><ul><li>It calls <code>check</code> right away, then again every <code>interval</code>, until <code>check</code> returns true. Then it returns nil.</li><li>An error from <code>check</code> means "not ready yet": keep trying.</li><li>Each call of <code>check</code> gets a context that ends after <code>perCheck</code>. A check that was cut this way also means "not ready yet".</li><li>When <code>ctx</code> ends, <code>WaitReady</code> returns at once. The error wraps the error of <code>ctx</code> and contains the text of the last error that <code>check</code> returned before that, if there was one.</li></ul><p>You may assume that <code>check</code> returns when its context ends.</p>`,
    he: `<p>תקן את <code>WaitReady</code>. אל תשנה את החתימה.</p><ul><li>היא קוראת ל-<code>check</code> מיד, ואז שוב בכל <code>interval</code>, עד ש-<code>check</code> מחזירה true. אז היא מחזירה nil.</li><li>שגיאה מ-<code>check</code> פירושה "עוד לא מוכן": ממשיכים לנסות.</li><li>כל קריאה ל-<code>check</code> מקבלת context שמסתיים אחרי <code>perCheck</code>. גם בדיקה שנחתכה כך פירושה "עוד לא מוכן".</li><li>כש-<code>ctx</code> מסתיים, <code>WaitReady</code> חוזרת מיד. השגיאה עוטפת את השגיאה של <code>ctx</code> וכוללת את הטקסט של השגיאה האחרונה ש-<code>check</code> החזירה לפני כן, אם הייתה כזאת.</li></ul><p>אפשר להניח ש-<code>check</code> חוזרת כשה-context שלה מסתיים.</p>`
  },
  files: { "wait.go": `package kata

import (
	"context"
	"errors"
	"time"
)

// WaitReady polls check until it reports true or ctx ends.
func WaitReady(ctx context.Context, interval, perCheck time.Duration, check func(ctx context.Context) (bool, error)) error {
	for range 1000 {
		time.Sleep(interval)
		ready, err := check(context.Background())
		if err != nil {
			return err
		}
		if ready {
			return nil
		}
	}
	return errors.New("timeout")
}
` },
  tests: { "wait_test.go": `package kata

import (
	"context"
	"errors"
	"strings"
	"testing"
	"testing/synctest"
	"time"
)

// All tests run on the fake clock of synctest: the waits are free and exact.

func TestChecksAtOnceAndThenEveryInterval(t *testing.T) {
	synctest.Test(t, func(t *testing.T) {
		start, calls := time.Now(), 0
		err := WaitReady(t.Context(), 10*time.Second, time.Second, func(context.Context) (bool, error) {
			calls++
			return calls == 4, nil
		})
		if d := time.Since(start); err != nil || calls != 4 || d != 30*time.Second {
			t.Errorf("err = %v after %d checks and %v, want nil after 4 checks and 30s", err, calls, d)
		}
	})
}

func TestAnErrorMeansNotYet(t *testing.T) {
	synctest.Test(t, func(t *testing.T) {
		calls := 0
		err := WaitReady(t.Context(), time.Second, time.Second, func(context.Context) (bool, error) {
			if calls++; calls < 3 {
				return false, errors.New("connection refused")
			}
			return true, nil
		})
		if err != nil || calls != 3 {
			t.Errorf("err = %v after %d checks, want nil after 3", err, calls)
		}
	})
}

func TestTheDeadlineEndsTheWaitAtOnce(t *testing.T) {
	synctest.Test(t, func(t *testing.T) {
		ctx, cancel := context.WithTimeout(t.Context(), 25*time.Second)
		defer cancel()
		start := time.Now()
		err := WaitReady(ctx, 10*time.Second, time.Second, func(context.Context) (bool, error) {
			return false, errors.New("password authentication failed")
		})
		if d := time.Since(start); d != 25*time.Second {
			t.Errorf("returned after %v, want 25s (the deadline)", d)
		}
		if !errors.Is(err, context.DeadlineExceeded) {
			t.Errorf("err = %v, want it to wrap context.DeadlineExceeded", err)
		}
		if err == nil || !strings.Contains(err.Error(), "password authentication failed") {
			t.Errorf("err = %v, want the last error of check in it", err)
		}
	})
}

func TestCancelStopsARunningCheck(t *testing.T) {
	synctest.Test(t, func(t *testing.T) {
		ctx, cancel := context.WithCancel(t.Context())
		time.AfterFunc(3*time.Second, cancel)
		start, calls := time.Now(), 0
		err := WaitReady(ctx, time.Second, time.Hour, func(ctx context.Context) (bool, error) {
			if calls++; calls > 1 {
				return true, nil
			}
			return hang(ctx)
		})
		if d := time.Since(start); d != 3*time.Second || !errors.Is(err, context.Canceled) {
			t.Errorf("err = %v after %v, want context.Canceled after 3s", err, d)
		}
	})
}

func TestAHangingCheckIsCutAndTriedAgain(t *testing.T) {
	synctest.Test(t, func(t *testing.T) {
		start, calls := time.Now(), 0
		err := WaitReady(t.Context(), time.Second, 5*time.Second, func(ctx context.Context) (bool, error) {
			if calls++; calls == 1 {
				return hang(ctx)
			}
			return true, nil
		})
		// 5s or 6s: the interval may count from the start or from the end of a check
		if d := time.Since(start); err != nil || calls != 2 || d < 5*time.Second || d > 6*time.Second {
			t.Errorf("err = %v after %d checks and %v, want nil after 2 checks and 5s or 6s", err, calls, d)
		}
	})
}

// hang behaves like a connection that never answers.
func hang(ctx context.Context) (bool, error) {
	select {
	case <-ctx.Done():
		return false, ctx.Err()
	case <-time.After(24 * time.Hour):
		return false, errors.New("nobody stopped this check")
	}
}
` },
  solution: { "wait.go": `package kata

import (
	"context"
	"fmt"
	"time"
)

// WaitReady polls check until it reports true or ctx ends.
func WaitReady(ctx context.Context, interval, perCheck time.Duration, check func(ctx context.Context) (bool, error)) error {
	tick := time.NewTicker(interval)
	defer tick.Stop()
	var last error
	for {
		checkCtx, cancel := context.WithTimeout(ctx, perCheck)
		ready, err := check(checkCtx)
		cancel()
		if err == nil && ready {
			return nil
		}
		if err != nil && ctx.Err() == nil {
			last = err
		}
		select {
		case <-ctx.Done():
		case <-tick.C:
		}
		if ctx.Err() != nil { // both may be ready, and then select picks one at random
			if last != nil {
				return fmt.Errorf("not ready: %w (last check: %v)", ctx.Err(), last)
			}
			return fmt.Errorf("not ready: %w", ctx.Err())
		}
	}
}
` },
  hints: [
    { en: `Replace <code>time.Sleep</code> with a <code>select</code> on <code>ctx.Done()</code> and a ticker or <code>time.After</code>. Put it at the <b>end</b> of the loop, so the first check runs at once.`, he: `החלף את <code>time.Sleep</code> ב-<code>select</code> על <code>ctx.Done()</code> ועל ticker או <code>time.After</code>. שים אותו ב<b>סוף</b> הלולאה, כדי שהבדיקה הראשונה תרוץ מיד.` },
    { en: `Make the child with <code>context.WithTimeout(ctx, perCheck)</code> inside the loop, and call <code>cancel()</code> right after <code>check</code> returns.`, he: `צור את הילד עם <code>context.WithTimeout(ctx, perCheck)</code> בתוך הלולאה, וקרא ל-<code>cancel()</code> מיד אחרי ש-<code>check</code> חוזרת.` },
    { en: `Keep the last error in a variable, and return <code>fmt.Errorf("not ready: %w (last check: %v)", ctx.Err(), last)</code> when the parent ends.`, he: `שמור את השגיאה האחרונה במשתנה, והחזר <code>fmt.Errorf("not ready: %w (last check: %v)", ctx.Err(), last)</code> כשההורה מסתיים.` }
  ],
  after: {
    en: `<ul><li>The random choice of <code>select</code> makes bugs that show up once in a few runs. If your code passed without looking at <code>ctx.Err()</code> after the <code>select</code>, press Check a few more times. In CI, <code>go test -count=100</code> finds such tests.</li><li>A ticker counts from start to start and drops ticks when the check is slow. <code>time.After</code> counts from the end of the check. Know which one you want.</li><li>Many replicas that start together also poll together. Add some random jitter to the interval.</li><li><code>context.WithTimeoutCause</code> attaches a reason, and <code>context.Cause(ctx)</code> reads it: "migration window is over" says more than "deadline exceeded".</li></ul>`,
    he: `<ul><li>הבחירה האקראית של <code>select</code> יוצרת באגים שמופיעים פעם בכמה ריצות. אם הקוד שלך עבר בלי לבדוק את <code>ctx.Err()</code> אחרי ה-<code>select</code>, לחץ על "בדוק" עוד כמה פעמים. ב-CI, הפקודה <code>go test -count=100</code> מוצאת טסטים כאלה.</li><li>הזמן של ticker נמדד מהתחלה להתחלה, והוא מדלג על פעימות כשהבדיקה איטית. הזמן של <code>time.After</code> נמדד מסוף הבדיקה. דע מה מהשניים אתה רוצה.</li><li>הרבה replicas שעולים יחד גם שואלים יחד. הוסף ל-interval קצת jitter אקראי.</li><li>הפונקציה <code>context.WithTimeoutCause</code> מצרפת סיבה, ו-<code>context.Cause(ctx)</code> קוראת אותה: "חלון ה-migration נגמר" אומר יותר מ-deadline exceeded.</li></ul>`
  }
},
{
  id: "go-strict-config", track: "go", level: 2, kind: "write", minutes: 20, lessons: ["go-platform-toolbox"],
  title: { en: "A config loader that reports every mistake at once", he: "טעינת config שמדווחת על כל הטעויות בבת אחת" },
  why: { en: "Someone writes \"replica\" instead of \"replicas\". The service starts happily with the default, and the mistake shows up under load. Or it refuses to start and tells you about one bad field per deploy.", he: "מישהו כותב replica במקום replicas. השירות עולה בשמחה עם ברירת המחדל, והטעות מתגלה רק תחת עומס. או שהשירות מסרב לעלות, ומספר לך על שדה שגוי אחד בכל deploy." },
  learn: {
    en: `<p>Fill the struct with defaults <b>before</b> decoding. JSON only touches the fields that are present, so an explicit <code>0</code> stays different from a missing field.</p>
<pre>opts := Options{Retries: 3}                 // the default
dec := json.NewDecoder(r)
dec.DisallowUnknownFields()                 // "retires": 5 is now an error
err := dec.Decode(&amp;opts)                    // reads ONE value and ignores what follows it
_, err = dec.Token()                        // io.EOF means there was nothing more</pre>
<p>A type decides how it is read from JSON with a method on its pointer:</p>
<pre>type Level int
func (l *Level) UnmarshalJSON(b []byte) error { ... }   // b is the raw JSON, quotes included</pre>
<p><code>errors.Join(errs...)</code> packs many errors into one, and gives nil when all of them are nil. <code>errors.Is</code> and <code>errors.As</code> look inside every one.</p>`,
    he: `<p>מלא את ה-struct בברירות מחדל <b>לפני</b> הפענוח. ה-JSON נוגע רק בשדות שמופיעים בו, ולכן <code>0</code> מפורש נשאר שונה משדה חסר.</p>
<pre>opts := Options{Retries: 3}                 // the default
dec := json.NewDecoder(r)
dec.DisallowUnknownFields()                 // "retires": 5 is now an error
err := dec.Decode(&amp;opts)                    // reads ONE value and ignores what follows it
_, err = dec.Token()                        // io.EOF means there was nothing more</pre>
<p>כל סוג יכול להחליט איך קוראים אותו מתוך JSON, בעזרת מתודה על המצביע שלו:</p>
<pre>type Level int
func (l *Level) UnmarshalJSON(b []byte) error { ... }   // b is the raw JSON, quotes included</pre>
<p>הפונקציה <code>errors.Join(errs...)</code> אורזת כמה שגיאות באחת, ומחזירה nil כשכולן nil. הפונקציות <code>errors.Is</code> ו-<code>errors.As</code> מסתכלות לתוך כל אחת מהן.</p>`
  },
  task: {
    en: `<p>Write <code>LoadConfig</code>. Fields of the JSON object:</p><table><tr><th>Field</th><th>Default</th><th>Valid</th></tr><tr><td><code>name</code></td><td>none</td><td>not empty</td></tr><tr><td><code>port</code></td><td>8080</td><td>1 to 65535</td></tr><tr><td><code>replicas</code></td><td>2</td><td>1 to 50</td></tr><tr><td><code>timeout</code></td><td>30s</td><td>a string such as <code>"1m30s"</code>, more than zero</td></tr></table><ul><li>A default is used only when the field is missing. An explicit <code>0</code> is an error.</li><li>An unknown field (the error names it), a <code>timeout</code> that is a number or not a duration, and any data after the object are errors. Spaces and newlines after it are fine.</li><li>When several values are out of range, one error reports all of them, and names each field as it is in the JSON.</li></ul>`,
    he: `<p>כתוב את <code>LoadConfig</code>. אלה השדות של אובייקט ה-JSON:</p><table><tr><th>שדה</th><th>ברירת מחדל</th><th>ערך תקין</th></tr><tr><td><code>name</code></td><td>אין</td><td>לא ריק</td></tr><tr><td><code>port</code></td><td>8080</td><td>בין 1 ל-65535</td></tr><tr><td><code>replicas</code></td><td>2</td><td>בין 1 ל-50</td></tr><tr><td><code>timeout</code></td><td>30s</td><td>מחרוזת כמו <code>"1m30s"</code>, גדול מאפס</td></tr></table><ul><li>ברירת המחדל נכנסת רק כשהשדה חסר. ערך <code>0</code> מפורש הוא שגיאה.</li><li>שדה לא מוכר (השגיאה מזכירה את שמו), <code>timeout</code> שהוא מספר או לא משך זמן, וכל מידע אחרי האובייקט הם שגיאות. רווחים ושורות ריקות אחריו תקינים.</li><li>כשכמה ערכים מחוץ לטווח, שגיאה אחת מדווחת על כולם, ומזכירה כל שדה בשם שלו ב-JSON.</li></ul>`
  },
  files: { "config.go": `package kata

import (
	"encoding/json"
	"io"
	"time"
)

// Duration is written in JSON as a string: "30s", "1m30s".
type Duration time.Duration

type Config struct {
	Name     string   \`json:"name"\`
	Port     int      \`json:"port"\`
	Replicas int      \`json:"replicas"\`
	Timeout  Duration \`json:"timeout"\`
}

// LoadConfig reads, completes and validates the config of a service.
func LoadConfig(r io.Reader) (Config, error) {
	var cfg Config
	err := json.NewDecoder(r).Decode(&cfg)
	if cfg.Port == 0 {
		cfg.Port = 8080
	}
	return cfg, err
}
` },
  tests: { "config_test.go": `package kata

import (
	"strings"
	"testing"
	"time"
)

func reject(t *testing.T, in string, words ...string) {
	t.Helper()
	cfg, err := LoadConfig(strings.NewReader(in))
	if err == nil {
		t.Errorf("%s was accepted as %+v, want an error", in, cfg)
		return
	}
	for _, w := range words {
		if !strings.Contains(err.Error(), w) {
			t.Errorf("%s: the error is %q, want %q in it", in, err, w)
		}
	}
}

func TestFullConfig(t *testing.T) {
	got, err := LoadConfig(strings.NewReader(\`{"name":"shop","port":9090,"replicas":5,"timeout":"1m30s"}\` + "\\n\\n"))
	if want := (Config{"shop", 9090, 5, Duration(90 * time.Second)}); err != nil || got != want {
		t.Errorf("got %+v, %v, want %+v", got, err, want)
	}
}

func TestDefaults(t *testing.T) {
	got, err := LoadConfig(strings.NewReader(\`{"name":"shop"}\`))
	if want := (Config{"shop", 8080, 2, Duration(30 * time.Second)}); err != nil || got != want {
		t.Errorf("got %+v, %v, want %+v", got, err, want)
	}
}

func TestExplicitZeroIsNotADefault(t *testing.T) {
	reject(t, \`{"name":"shop","port":0}\`, "port")
	reject(t, \`{"name":"shop","replicas":0}\`, "replicas")
	reject(t, \`{"name":"shop","timeout":"0s"}\`, "timeout")
}

func TestUnknownField(t *testing.T) { reject(t, \`{"name":"shop","replica":5}\`, "replica") }

func TestBadTimeout(t *testing.T) {
	reject(t, \`{"name":"shop","timeout":"soon"}\`)
	reject(t, \`{"name":"shop","timeout":"30"}\`)
	reject(t, \`{"name":"shop","timeout":30}\`)
	reject(t, \`{"name":"shop","timeout":"-5s"}\`, "timeout")
}

func TestNothingMayFollowTheObject(t *testing.T) {
	reject(t, \`{"name":"shop"} {"name":"billing"}\`)
	reject(t, \`{"name":"shop"} port\`)
	reject(t, \`{"name":"shop"}}\`)
}

func TestAllProblemsInOneError(t *testing.T) {
	reject(t, \`{"port":70000,"replicas":51,"timeout":"-1s"}\`, "name", "port", "replicas", "timeout")
	reject(t, \`{"name":"shop","port":-1,"replicas":-1}\`, "port", "replicas")
}

func TestLimitsAreValid(t *testing.T) {
	for _, in := range []string{\`{"name":"a","port":1,"replicas":1,"timeout":"1ns"}\`, \`{"name":"a","port":65535,"replicas":50}\`} {
		if _, err := LoadConfig(strings.NewReader(in)); err != nil {
			t.Errorf("%s: %v, want no error", in, err)
		}
	}
}
` },
  solution: { "config.go": `package kata

import (
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"time"
)

// Duration is written in JSON as a string: "30s", "1m30s".
type Duration time.Duration

func (d *Duration) UnmarshalJSON(b []byte) error {
	var s string
	if err := json.Unmarshal(b, &s); err != nil {
		return fmt.Errorf("a duration must be a string such as \\"30s\\": %w", err)
	}
	v, err := time.ParseDuration(s)
	*d = Duration(v)
	return err
}

type Config struct {
	Name     string   \`json:"name"\`
	Port     int      \`json:"port"\`
	Replicas int      \`json:"replicas"\`
	Timeout  Duration \`json:"timeout"\`
}

// LoadConfig reads, completes and validates the config of a service.
func LoadConfig(r io.Reader) (Config, error) {
	cfg := Config{Port: 8080, Replicas: 2, Timeout: Duration(30 * time.Second)}
	dec := json.NewDecoder(r)
	dec.DisallowUnknownFields()
	if err := dec.Decode(&cfg); err != nil {
		return Config{}, fmt.Errorf("read config: %w", err)
	}
	if _, err := dec.Token(); err != io.EOF {
		return Config{}, errors.New("read config: unexpected data after the JSON object")
	}
	if err := cfg.validate(); err != nil {
		return Config{}, fmt.Errorf("bad config: %w", err)
	}
	return cfg, nil
}

func (c Config) validate() error {
	var errs []error
	if c.Name == "" {
		errs = append(errs, errors.New("name is required"))
	}
	if c.Port < 1 || c.Port > 65535 {
		errs = append(errs, fmt.Errorf("port %d is not in 1-65535", c.Port))
	}
	if c.Replicas < 1 || c.Replicas > 50 {
		errs = append(errs, fmt.Errorf("replicas %d is not in 1-50", c.Replicas))
	}
	if c.Timeout <= 0 {
		errs = append(errs, fmt.Errorf("timeout %v must be more than zero", time.Duration(c.Timeout)))
	}
	return errors.Join(errs...)
}
` },
  hints: [
    { en: `Three steps: start from a <code>Config</code> that holds the defaults, decode strictly over it, then validate and collect the errors.`, he: `שלושה צעדים: התחל מ-<code>Config</code> שמחזיק את ברירות המחדל, פענח מעליו בצורה קפדנית, ואז בדוק את הערכים ואסוף את השגיאות.` },
    { en: `In <code>func (d *Duration) UnmarshalJSON(b []byte) error</code>, first <code>json.Unmarshal(b, &amp;s)</code> into a string (it fails for a number), then <code>time.ParseDuration(s)</code>.`, he: `בתוך <code>func (d *Duration) UnmarshalJSON(b []byte) error</code>, קודם <code>json.Unmarshal(b, &amp;s)</code> לתוך string (הוא נכשל על מספר), ואחר כך <code>time.ParseDuration(s)</code>.` },
    { en: `After <code>Decode</code>, call <code>dec.Token()</code> and return an error unless it gives <code>io.EOF</code>. Collect the range errors in a <code>[]error</code> and return <code>errors.Join(errs...)</code>.`, he: `אחרי <code>Decode</code> קרא ל-<code>dec.Token()</code>, והחזר שגיאה אם לא קיבלת <code>io.EOF</code>. אסוף את שגיאות הטווח ב-<code>[]error</code> והחזר <code>errors.Join(errs...)</code>.` }
  ],
  after: {
    en: `<ul><li><code>encoding/json</code> matches names without looking at case, so <code>"PORT"</code> also sets <code>port</code>. If a key appears twice, the last one wins. The package <code>encoding/json/v2</code> (Go 1.27) is case-sensitive and rejects duplicates.</li><li>Be strict with config files and tolerant with API answers. If a client rejects unknown fields, the server can never add one.</li><li>Don't use <code>dec.More()</code> for the check at the end. It returns false when the next character is <code>}</code>, so <code>{"name":"shop"}}</code> passes.</li><li>Expose the validation as a <code>--check-config</code> flag and run it in CI. The error then appears in the pull request and not in the rollout.</li></ul>`,
    he: `<ul><li>החבילה <code>encoding/json</code> מתאימה שמות בלי להבדיל בין אותיות גדולות לקטנות, ולכן גם <code>"PORT"</code> קובע את <code>port</code>. אם מפתח מופיע פעמיים, האחרון מנצח. החבילה <code>encoding/json/v2</code> (מ-Go 1.27) כן מבדילה, ודוחה כפילויות.</li><li>היה קפדן עם קובצי config וסלחן עם תשובות של API. אם לקוח דוחה שדות לא מוכרים, השרת לא יכול להוסיף שדה לעולם.</li><li>אל תשתמש ב-<code>dec.More()</code> לבדיקה שבסוף. הוא מחזיר false כשהתו הבא הוא <code>}</code>, ולכן <code>{"name":"shop"}}</code> עובר.</li><li>חשוף את הבדיקה כ-flag בשם <code>--check-config</code> והרץ אותה ב-CI. השגיאה מופיעה אז ב-pull request ולא באמצע ה-rollout.</li></ul>`
  }
},
{
  id: "go-errgroup-fanout", track: "go", level: 3, kind: "write", minutes: 20,
  title: { en: "Ask 50 services at once, but only 5 at a time", he: "לפנות ל-50 שירותים במקביל, אבל רק 5 בכל רגע" },
  why: { en: "Every platform tool has this loop: a status page, an inventory job, a controller that syncs many clusters. Without a limit it knocks over the thing it checks; without cancellation one failure leaves goroutines behind.", he: "הלולאה הזאת נמצאת בכל כלי platform: דף סטטוס, סריקת מלאי, controller שמסנכרן הרבה cluster-ים. בלי הגבלה הוא מפיל את מה שהוא בודק, ובלי ביטול כישלון אחד משאיר אחריו goroutines." },
  learn: {
    en: `<p><code>errgroup.WithContext</code> gives you a group and a derived context. The first goroutine that returns an error cancels that context; <code>Wait</code> returns that first error after <b>all</b> goroutines have ended.</p>
<pre>g, ctx := errgroup.WithContext(ctx)
g.SetLimit(5)              // g.Go blocks while 5 are running
for i, u := range urls {
    g.Go(func() error {    // Go 1.22+: i and u are new in every iteration
        r, err := get(ctx, u)
        if err != nil { return fmt.Errorf("get %s: %w", u, err) }
        out[i] = r         // each goroutine owns one index: no lock needed
        return nil
    })
}
if err := g.Wait(); err != nil { return nil, err }</pre>
<p>Writing to different elements of a slice from different goroutines is safe. Appending to it, or writing to a map, is a data race.</p>`,
    he: `<p>הפונקציה <code>errgroup.WithContext</code> מחזירה קבוצה ו-context נגזר. ה-goroutine הראשון שמחזיר שגיאה מבטל את ה-context הזה, והמתודה <code>Wait</code> מחזירה את השגיאה הראשונה אחרי ש<b>כל</b> ה-goroutines הסתיימו.</p>
<pre>g, ctx := errgroup.WithContext(ctx)
g.SetLimit(5)              // g.Go blocks while 5 are running
for i, u := range urls {
    g.Go(func() error {    // Go 1.22+: i and u are new in every iteration
        r, err := get(ctx, u)
        if err != nil { return fmt.Errorf("get %s: %w", u, err) }
        out[i] = r         // each goroutine owns one index: no lock needed
        return nil
    })
}
if err := g.Wait(); err != nil { return nil, err }</pre>
<p>כתיבה לאיברים שונים של slice מכמה goroutines היא בטוחה. לעומת זאת <code>append</code> לאותו slice, או כתיבה ל-map, הם data race.</p>`
  },
  task: {
    en: `<p>Write <code>FetchAll</code>:</p><ul><li>calls <code>fetch</code> for every name, with at most <code>limit</code> calls running at once;</li><li>returns the results in the order of <code>names</code>;</li><li>on the first error, cancels the calls that are still running and returns an error that wraps the original and contains the name.</li></ul>`,
    he: `<p>כתוב את <code>FetchAll</code>:</p><ul><li>קוראת ל-<code>fetch</code> עבור כל שם, ולא יותר מ-<code>limit</code> קריאות באותו רגע.</li><li>מחזירה את התוצאות לפי הסדר של <code>names</code>.</li><li>בשגיאה הראשונה מבטלת את הקריאות שעוד רצות, ומחזירה שגיאה שעוטפת את המקורית וכוללת את השם.</li></ul>`
  },
  files: { "fetch.go": `package kata

import "context"

type FetchFunc func(ctx context.Context, name string) (string, error)

// FetchAll calls fetch for every name, at most limit at a time.
func FetchAll(ctx context.Context, names []string, limit int, fetch FetchFunc) ([]string, error) {
	var out []string
	for _, n := range names {
		r, err := fetch(ctx, n)
		if err != nil {
			return nil, err
		}
		out = append(out, r)
	}
	return out, nil
}
` },
  tests: { "fetch_test.go": `package kata

import (
	"context"
	"errors"
	"fmt"
	"slices"
	"strings"
	"sync/atomic"
	"testing"
	"testing/synctest"
	"time"
)

func names(n int) (out []string) {
	for i := range n {
		out = append(out, fmt.Sprintf("svc-%02d", i))
	}
	return
}

// synctest runs on a fake clock: the sleeps cost no real time and the durations are exact.
func TestRunsInParallelWithinTheLimit(t *testing.T) {
	synctest.Test(t, func(t *testing.T) {
		var now, peak atomic.Int32
		start := time.Now()
		_, err := FetchAll(t.Context(), names(50), 5, func(ctx context.Context, n string) (string, error) {
			c := now.Add(1)
			defer now.Add(-1)
			for p := peak.Load(); c > p && !peak.CompareAndSwap(p, c); p = peak.Load() {
			}
			time.Sleep(time.Second)
			return n, nil
		})
		if err != nil {
			t.Fatal(err)
		}
		if peak.Load() != 5 {
			t.Errorf("peak concurrency = %d, want 5", peak.Load())
		}
		if d := time.Since(start); d != 10*time.Second {
			t.Errorf("took %v, want 10s (50 calls of 1s, 5 at a time)", d)
		}
	})
}

func TestKeepsTheOrder(t *testing.T) {
	synctest.Test(t, func(t *testing.T) {
		in := names(9)
		got, err := FetchAll(t.Context(), in, 9, func(ctx context.Context, n string) (string, error) {
			time.Sleep(time.Duration(100-slices.Index(in, n)) * time.Millisecond) // the last one finishes first
			return strings.ToUpper(n), nil
		})
		if err != nil {
			t.Fatal(err)
		}
		for i, n := range in {
			if i >= len(got) || got[i] != strings.ToUpper(n) {
				t.Fatalf("got %v", got)
			}
		}
	})
}

func TestFirstErrorCancelsTheRest(t *testing.T) {
	synctest.Test(t, func(t *testing.T) {
		boom := errors.New("connection refused")
		var cancelled atomic.Int32
		start := time.Now()
		_, err := FetchAll(t.Context(), names(4), 4, func(ctx context.Context, n string) (string, error) {
			if n == "svc-02" {
				time.Sleep(time.Second)
				return "", boom
			}
			select {
			case <-ctx.Done():
				cancelled.Add(1)
				return "", ctx.Err()
			case <-time.After(time.Hour):
				return n, nil
			}
		})
		if !errors.Is(err, boom) {
			t.Fatalf("err = %v, want it to wrap %q", err, boom)
		}
		if !strings.Contains(err.Error(), "svc-02") {
			t.Errorf("err = %q, want the failing name in it", err)
		}
		if cancelled.Load() != 3 || time.Since(start) != time.Second {
			t.Errorf("cancelled %d calls after %v, want 3 after 1s", cancelled.Load(), time.Since(start))
		}
	})
}
` },
  solution: { "fetch.go": `package kata

import (
	"context"
	"fmt"

	"golang.org/x/sync/errgroup"
)

type FetchFunc func(ctx context.Context, name string) (string, error)

// FetchAll calls fetch for every name, at most limit at a time.
func FetchAll(ctx context.Context, names []string, limit int, fetch FetchFunc) ([]string, error) {
	out := make([]string, len(names))
	g, ctx := errgroup.WithContext(ctx)
	g.SetLimit(limit)
	for i, n := range names {
		g.Go(func() error {
			r, err := fetch(ctx, n)
			if err != nil {
				return fmt.Errorf("fetch %s: %w", n, err)
			}
			out[i] = r
			return nil
		})
	}
	if err := g.Wait(); err != nil {
		return nil, err
	}
	return out, nil
}
` },
  hints: [
    { en: `Make the result slice with its final length first, so that every goroutine writes to its own index.`, he: `צור מראש את ה-slice של התוצאות באורך הסופי, כך שכל goroutine כותב לאינדקס שלו.` },
    { en: `<code>errgroup.WithContext</code> for the cancellation, <code>g.SetLimit(limit)</code> for the limit, and pass the <b>derived</b> ctx to <code>fetch</code>.`, he: `השתמש ב-<code>errgroup.WithContext</code> בשביל הביטול, ב-<code>g.SetLimit(limit)</code> בשביל ההגבלה, והעבר ל-<code>fetch</code> את ה-ctx ה<b>נגזר</b>.` }
  ],
  after: {
    en: `<ul><li>The most common bug here is passing the outer <code>ctx</code> to the calls: the first error is returned only after the slowest call ends.</li><li>If partial results are useful (a status page), don't return the error from the goroutine. Store it next to the result and let the others finish.</li><li><code>SetLimit</code> limits one call of <code>FetchAll</code>. Ten callers still make 50 requests; a limit for the whole process is one shared <code>semaphore.Weighted</code>.</li></ul>`,
    he: `<ul><li>הבאג הנפוץ כאן: מעבירים לקריאות את ה-<code>ctx</code> החיצוני, ואז השגיאה הראשונה חוזרת רק אחרי שהקריאה האיטית ביותר מסתיימת.</li><li>אם תוצאות חלקיות שוות משהו (דף סטטוס), אל תחזיר את השגיאה מה-goroutine. שמור אותה ליד התוצאה ותן לשאר לסיים.</li><li>המתודה <code>SetLimit</code> מגבילה קריאה אחת ל-<code>FetchAll</code>. עשרה קוראים עדיין יוצרים 50 בקשות. הגבלה לכל התהליך היא <code>semaphore.Weighted</code> אחד משותף.</li></ul>`
  }
},
{
  id: "go-ttl-cache", track: "go", level: 3, kind: "write", minutes: 25, lessons: ["go-concurrency"],
  title: { en: "A generic TTL cache with a size limit", he: "cache גנרי עם TTL והגבלת גודל" },
  why: { en: "A plain map was used as a cache for tokens and DNS answers. It serves expired tokens, it grows until the pod is OOM-killed, and one day the process dies with \"concurrent map writes\".", he: "map רגיל שימש כ-cache ל-tokens ולתשובות DNS. הוא מגיש tokens שפג תוקפם, גדל עד שה-Pod מקבל OOMKilled, ויום אחד התהליך מת עם concurrent map writes." },
  learn: {
    en: `<p>A generic type has type parameters. Map keys need <code>comparable</code>, values can be <code>any</code>. A value of an unknown type is made with <code>var zero V</code>:</p>
<pre>type Set[K comparable] struct {
    mu sync.Mutex
    m  map[K]struct{}
}
func (s *Set[K]) AddOnce(k K) bool {
    s.mu.Lock()
    defer s.mu.Unlock()
    if _, ok := s.m[k]; ok { return false }
    s.m[k] = struct{}{}          // check and write under ONE lock
    return true
}</pre>
<p>A lock around each single call is not enough when a caller reads, computes and writes back: another goroutine gets in between, and one update is lost. The cure is a method that does the whole step under one lock and takes the computation as a function.</p>`,
    he: `<p>לסוג גנרי יש פרמטרים של סוגים. מפתחות של map צריכים <code>comparable</code>, וערכים יכולים להיות <code>any</code>. ערך אפס של סוג לא ידוע יוצרים עם <code>var zero V</code>:</p>
<pre>type Set[K comparable] struct {
    mu sync.Mutex
    m  map[K]struct{}
}
func (s *Set[K]) AddOnce(k K) bool {
    s.mu.Lock()
    defer s.mu.Unlock()
    if _, ok := s.m[k]; ok { return false }
    s.m[k] = struct{}{}          // check and write under ONE lock
    return true
}</pre>
<p>מנעול סביב כל קריאה בודדת לא מספיק כשהקורא קורא, מחשב וכותב בחזרה: goroutine אחר נכנס באמצע, ועדכון אחד הולך לאיבוד. הפתרון הוא מתודה שעושה את כל הצעד תחת מנעול אחד, ומקבלת את החישוב כפונקציה.</p>`
  },
  task: {
    en: `<p>Write <code>Cache[K, V]</code>. It is used from many goroutines at once.</p><ul><li>An entry lives <code>ttl</code> from its last write (<code>Set</code> or <code>Update</code>). At exactly <code>ttl</code> it is already expired. Reading doesn't extend its life.</li><li><code>Get</code> returns the zero value and false for a missing or expired entry.</li><li>The cache holds at most <code>max</code> entries. When a <b>new</b> key arrives and the cache is full, the entry whose last write is the oldest goes out. Writing an existing key never evicts another one.</li><li><code>Len</code> counts only entries that have not expired.</li><li><code>Update</code> calls <code>f</code> with the current live value (or the zero value and false), stores the result and returns it, as one atomic step. <code>f</code> doesn't use the cache.</li><li>No background goroutines.</li></ul>`,
    he: `<p>כתוב את <code>Cache[K, V]</code>. משתמשים בו מהרבה goroutines במקביל.</p><ul><li>רשומה חיה <code>ttl</code> מהכתיבה האחרונה שלה (<code>Set</code> או <code>Update</code>). בדיוק ב-<code>ttl</code> היא כבר פגה. קריאה לא מאריכה את החיים שלה.</li><li>המתודה <code>Get</code> מחזירה ערך אפס ו-false כשהרשומה חסרה או פגה.</li><li>ב-cache יש לכל היותר <code>max</code> רשומות. כשמגיע מפתח <b>חדש</b> וה-cache מלא, יוצאת הרשומה שהכתיבה האחרונה שלה היא הישנה ביותר. כתיבה למפתח קיים אף פעם לא מוציאה רשומה אחרת.</li><li>המתודה <code>Len</code> סופרת רק רשומות שלא פגו.</li><li>המתודה <code>Update</code> קוראת ל-<code>f</code> עם הערך החי הנוכחי (או ערך אפס ו-false), שומרת את התוצאה ומחזירה אותה, הכול כצעד אטומי אחד. הפונקציה <code>f</code> לא משתמשת ב-cache.</li><li>בלי goroutines ברקע.</li></ul>`
  },
  files: { "cache.go": `package kata

import "time"

type Cache[K comparable, V any] struct {
	values map[K]V
}

// New makes a cache for at most max entries that live for ttl.
func New[K comparable, V any](ttl time.Duration, max int) *Cache[K, V] {
	return &Cache[K, V]{values: map[K]V{}}
}

func (c *Cache[K, V]) Get(key K) (V, bool) {
	v, ok := c.values[key]
	return v, ok
}

func (c *Cache[K, V]) Set(key K, value V) { c.values[key] = value }

func (c *Cache[K, V]) Len() int { return len(c.values) }

// Update replaces the value of key by f(current value) in one atomic step.
func (c *Cache[K, V]) Update(key K, f func(old V, ok bool) V) V {
	old, ok := c.Get(key)
	v := f(old, ok)
	c.Set(key, v)
	return v
}
` },
  tests: { "cache_test.go": `package kata

import (
	"runtime"
	"strconv"
	"sync"
	"testing"
	"testing/synctest"
	"time"
)

func want[K comparable, V comparable](t *testing.T, c *Cache[K, V], key K, v V, ok bool) {
	t.Helper()
	if got, gotOK := c.Get(key); got != v || gotOK != ok {
		t.Errorf("Get(%v) = %v, %v, want %v, %v", key, got, gotOK, v, ok)
	}
}

func TestSetAndGet(t *testing.T) {
	before := runtime.NumGoroutine()
	c := New[string, int](time.Minute, 10)
	if n := runtime.NumGoroutine(); n != before {
		t.Fatalf("New started %d goroutines, want none", n-before)
	}
	c.Set("a", 1)
	c.Set("a", 2)
	want(t, c, "a", 2, true)
	want(t, c, "b", 0, false)
	type key struct{ ns, name string }
	d := New[key, string](time.Minute, 10)
	d.Set(key{"dev", "shop"}, "10.0.0.7")
	want(t, d, key{"dev", "shop"}, "10.0.0.7", true)
	want(t, d, key{"dev", "cart"}, "", false)
}

func TestEntriesExpire(t *testing.T) {
	synctest.Test(t, func(t *testing.T) {
		c := New[string, int](time.Minute, 10)
		c.Set("read", 1)
		c.Set("written", 1)
		time.Sleep(40 * time.Second)
		want(t, c, "read", 1, true)
		c.Set("written", 2)
		time.Sleep(20*time.Second - 1)
		want(t, c, "read", 1, true)
		time.Sleep(1) // now exactly one minute
		want(t, c, "read", 0, false)
		want(t, c, "written", 2, true)
		if n := c.Len(); n != 1 {
			t.Errorf("Len = %d, want 1 (one of the two has expired)", n)
		}
		time.Sleep(40 * time.Second)
		want(t, c, "written", 0, false)
		if n := c.Len(); n != 0 {
			t.Errorf("Len = %d, want 0", n)
		}
	})
}

func TestTheOldestWriteGoesOut(t *testing.T) {
	synctest.Test(t, func(t *testing.T) {
		c := New[string, int](time.Hour, 3)
		for i, k := range []string{"a", "b", "c", "a"} { // a is written again, so b is the oldest
			c.Set(k, i)
			time.Sleep(time.Second)
		}
		c.Get("b") // reading doesn't make it younger
		if n := c.Len(); n != 3 {
			t.Errorf("Len = %d, want 3: writing an existing key must not evict", n)
		}
		c.Set("d", 4)
		want(t, c, "b", 0, false)
		want(t, c, "a", 3, true)
		want(t, c, "c", 2, true)
		want(t, c, "d", 4, true)
		time.Sleep(time.Second)
		c.Update("e", func(int, bool) int { return 5 })
		want(t, c, "c", 0, false)
		if n := c.Len(); n != 3 {
			t.Errorf("Len = %d after Update of a new key, want 3 (max)", n)
		}
	})
}

func TestUpdateSeesOnlyLiveValues(t *testing.T) {
	synctest.Test(t, func(t *testing.T) {
		c := New[string, int](time.Minute, 10)
		add := func(old int, ok bool) int {
			if !ok && old != 0 {
				t.Errorf("f got old = %d with ok = false, want the zero value", old)
			}
			return old + 10
		}
		c.Update("hits", add)
		time.Sleep(59 * time.Second)
		if v := c.Update("hits", add); v != 20 {
			t.Errorf("the second Update = %d, want 20", v)
		}
		time.Sleep(59 * time.Second)
		want(t, c, "hits", 20, true) // Update is a write: it starts a new ttl
		time.Sleep(time.Second)
		if v := c.Update("hits", add); v != 10 {
			t.Errorf("Update of an expired entry = %d, want 10", v)
		}
	})
}

func TestUpdateLosesNothing(t *testing.T) {
	c := New[string, int](time.Hour, 10)
	var wg sync.WaitGroup
	for i := range 100 {
		wg.Go(func() {
			c.Update("hits", func(old int, _ bool) int {
				runtime.Gosched() // let the other goroutines run in the middle of the step
				return old + 1
			})
			c.Set("k"+strconv.Itoa(i%5), i)
			c.Get("k1")
			c.Len()
		})
	}
	wg.Wait()
	want(t, c, "hits", 100, true)
}
` },
  solution: { "cache.go": `package kata

import (
	"container/list"
	"sync"
	"time"
)

type entry[K comparable, V any] struct {
	key     K
	value   V
	expires time.Time
}

type Cache[K comparable, V any] struct {
	ttl time.Duration
	max int

	mu    sync.Mutex
	items map[K]*list.Element
	order *list.List // of *entry[K, V], the oldest write in front
}

// New makes a cache for at most max entries that live for ttl.
func New[K comparable, V any](ttl time.Duration, max int) *Cache[K, V] {
	return &Cache[K, V]{ttl: ttl, max: max, items: map[K]*list.Element{}, order: list.New()}
}

func (c *Cache[K, V]) Get(key K) (V, bool) {
	c.mu.Lock()
	defer c.mu.Unlock()
	return c.get(key)
}

func (c *Cache[K, V]) Set(key K, value V) {
	c.mu.Lock()
	defer c.mu.Unlock()
	c.set(key, value)
}

func (c *Cache[K, V]) Len() int {
	c.mu.Lock()
	defer c.mu.Unlock()
	c.expire()
	return len(c.items)
}

// Update replaces the value of key by f(current value) in one atomic step.
func (c *Cache[K, V]) Update(key K, f func(old V, ok bool) V) V {
	c.mu.Lock()
	defer c.mu.Unlock()
	v := f(c.get(key))
	c.set(key, v)
	return v
}

// The methods below run with the lock held.

func (c *Cache[K, V]) get(key K) (V, bool) {
	c.expire()
	if el, ok := c.items[key]; ok {
		return el.Value.(*entry[K, V]).value, true
	}
	var zero V
	return zero, false
}

func (c *Cache[K, V]) set(key K, value V) {
	c.expire()
	if el, ok := c.items[key]; ok {
		c.remove(el)
	} else if len(c.items) >= c.max {
		c.remove(c.order.Front())
	}
	c.items[key] = c.order.PushBack(&entry[K, V]{key, value, time.Now().Add(c.ttl)})
}

// expire drops the dead entries. All entries live equally long, so the first live one ends the search.
func (c *Cache[K, V]) expire() {
	now := time.Now()
	for el := c.order.Front(); el != nil && !now.Before(el.Value.(*entry[K, V]).expires); el = c.order.Front() {
		c.remove(el)
	}
}

func (c *Cache[K, V]) remove(el *list.Element) {
	c.order.Remove(el)
	delete(c.items, el.Value.(*entry[K, V]).key)
}
` },
  hints: [
    { en: `Every entry needs its value and its time of expiry, and one mutex protects everything. Write inner methods <code>get</code> and <code>set</code> that expect the lock to be held. The public ones only lock and call them.`, he: `כל רשומה צריכה ערך וזמן תפוגה, ו-mutex אחד מגן על הכול. כתוב מתודות פנימיות <code>get</code> ו-<code>set</code> שמניחות שהמנעול כבר נעול. המתודות הציבוריות רק נועלות וקוראות להן.` },
    { en: `<code>sync.Mutex</code> is not reentrant: <code>Update</code> that locks and then calls the public <code>Get</code> waits for itself for ever.`, he: `ה-<code>sync.Mutex</code> לא תומך בנעילה חוזרת: אם <code>Update</code> נועלת ואז קוראת ל-<code>Get</code> הציבורית, היא מחכה לעצמה לנצח.` },
    { en: `All entries have the same <code>ttl</code>, so "oldest write" and "expires first" are the same entry. A scan over the map that looks for the smallest expiry is enough. A <code>container/list</code> in write order makes it O(1).`, he: `לכל הרשומות יש אותו <code>ttl</code>, ולכן "הכתיבה הישנה ביותר" ו"הראשונה שתפוג" הן אותה רשומה. מספיק לעבור על ה-map ולחפש את זמן התפוגה הקטן ביותר. רשימה של <code>container/list</code> לפי סדר הכתיבה עושה את זה ב-O(1).` }
  ],
  after: {
    en: `<ul><li>This lab has no race detector. At work run <code>go test -race</code> in CI: it finds the missing lock in <code>Len</code> that a normal test never shows. It reports only races that really happen during the run.</li><li>Don't start with <code>sync.RWMutex</code>. For a map lookup it is often slower than a plain mutex, because readers also write to a shared counter. Measure first.</li><li><code>sync.Map</code> fits keys that are written once and read many times, or goroutines that work on separate keys. It has no size limit and no TTL.</li><li>In a pod the cache is per replica. After an update, ten replicas can give ten different answers until the TTL ends. If that matters, use a shorter TTL or a shared cache.</li></ul>`,
    he: `<ul><li>במעבדה הזאת אין race detector. בעבודה הרץ <code>go test -race</code> ב-CI: הוא מוצא את המנעול החסר ב-<code>Len</code>, שבדיקה רגילה אף פעם לא תראה. הוא מדווח רק על races שבאמת קרו בזמן הריצה.</li><li>אל תתחיל עם <code>sync.RWMutex</code>. לחיפוש ב-map הוא הרבה פעמים איטי יותר מ-mutex רגיל, כי גם הקוראים כותבים למונה משותף. קודם תמדוד.</li><li>הסוג <code>sync.Map</code> מתאים למפתחות שנכתבים פעם אחת ונקראים הרבה, או ל-goroutines שעובדים על מפתחות נפרדים. אין לו הגבלת גודל ואין לו TTL.</li><li>ב-Kubernetes יש cache נפרד בכל replica. אחרי עדכון, עשר replicas יכולות לתת עשר תשובות שונות עד שה-TTL נגמר. אם זה משנה לך, קצר את ה-TTL או עבור ל-cache משותף.</li></ul>`
  }
},
{
  id: "go-worker-pool", track: "go", level: 3, kind: "write", minutes: 30, lessons: ["go-concurrency","math-worker-pool-sizing"],
  title: { en: "A worker pool that shuts down without losing jobs", he: "worker pool שנסגר בלי לאבד עבודות" },
  why: { en: "Every rollout sends SIGTERM to the old pods. Jobs that were accepted and still wait in memory disappear, and now and then a pod dies with \"send on closed channel\".", he: "כל rollout שולח SIGTERM ל-Pod-ים הישנים. עבודות שכבר התקבלו ומחכות בזיכרון נעלמות, ומדי פעם Pod מת עם השגיאה send on closed channel." },
  learn: {
    en: `<p>Closing a channel is a good way to say "no more work": <code>for j := range jobs</code> reads what is left and then ends. But a send on a closed channel panics, also when the sender was already waiting. So the rule is: <b>close only after every sender has left</b>.</p>
<pre>// a second channel that nobody sends on: closing it is a broadcast
stop := make(chan struct{})

select {
case out &lt;- event:            // there was room
case &lt;-stop:                  // we are closing: give up
case &lt;-ctx.Done():            // the caller gave up
}</pre>
<p>Count the senders in a <code>sync.WaitGroup</code>. An <code>Add</code> that can race with <code>Wait</code> must be protected: check the closed flag and call <code>Add</code> under the same mutex that sets the flag.</p>
<p>A WaitGroup can't be used in a <code>select</code>. Wait for it in a goroutine that closes a channel at the end.</p>`,
    he: `<p>סגירה של ערוץ היא דרך טובה להגיד "אין יותר עבודה": הלולאה <code>for j := range jobs</code> קוראת את מה שנשאר ואז מסתיימת. אבל שליחה לערוץ סגור עושה panic, גם אם השולח כבר היה באמצע המתנה. לכן הכלל הוא: <b>סוגרים רק אחרי שכל השולחים עזבו</b>.</p>
<pre>// a second channel that nobody sends on: closing it is a broadcast
stop := make(chan struct{})

select {
case out &lt;- event:            // there was room
case &lt;-stop:                  // we are closing: give up
case &lt;-ctx.Done():            // the caller gave up
}</pre>
<p>ספור את השולחים ב-<code>sync.WaitGroup</code>. קריאה ל-<code>Add</code> שיכולה לרוץ במקביל ל-<code>Wait</code> חייבת הגנה: בדוק את דגל הסגירה וקרא ל-<code>Add</code> תחת אותו mutex שמעדכן את הדגל.</p>
<p>אי אפשר לשים WaitGroup בתוך <code>select</code>. חכה לו ב-goroutine שסוגר ערוץ בסוף.</p>`
  },
  task: {
    en: `<p>Write <code>Pool</code>:</p><ul><li><code>New</code> starts <code>workers</code> workers. Up to <code>queue</code> more jobs wait in memory.</li><li><code>Submit</code> blocks while the queue is full. nil means "accepted": the job will run. It returns the error of <code>ctx</code> if <code>ctx</code> ends first, and <code>ErrClosed</code> once a shutdown has begun, also when it was already blocked at that moment.</li><li><code>Shutdown</code> stops accepting, lets the workers finish <b>all</b> accepted jobs and returns nil when the workers have ended.</li><li>If the <code>ctx</code> of <code>Shutdown</code> ends first: cancel the context that the running handlers got, drop the jobs that have not started, wait for the workers to end, and return the error of <code>ctx</code>.</li><li>Until then the context of the handlers must not be cancelled.</li><li>Calling <code>Shutdown</code> again, also at the same time, is safe: it waits too, and returns nil when the workers have ended.</li></ul>`,
    he: `<p>כתוב את <code>Pool</code>:</p><ul><li>הפונקציה <code>New</code> מפעילה <code>workers</code> עובדים. עוד <code>queue</code> עבודות לכל היותר מחכות בזיכרון.</li><li>המתודה <code>Submit</code> נחסמת כשהתור מלא. התשובה nil פירושה "התקבל": העבודה תרוץ. היא מחזירה את השגיאה של <code>ctx</code> אם <code>ctx</code> הסתיים קודם, ו-<code>ErrClosed</code> אחרי שהסגירה התחילה, גם אם באותו רגע היא כבר הייתה חסומה.</li><li>המתודה <code>Shutdown</code> מפסיקה לקבל, נותנת לעובדים לסיים את <b>כל</b> העבודות שהתקבלו, ומחזירה nil כשהעובדים הסתיימו.</li><li>אם ה-<code>ctx</code> של <code>Shutdown</code> מסתיים קודם: בטל את ה-context שה-handlers שרצים קיבלו, זרוק את העבודות שלא התחילו, חכה שהעובדים יסתיימו, והחזר את השגיאה של <code>ctx</code>.</li><li>עד אז אסור לבטל את ה-context של ה-handlers.</li><li>קריאה נוספת ל-<code>Shutdown</code>, גם במקביל, היא בטוחה: גם היא מחכה, ומחזירה nil כשהעובדים הסתיימו.</li></ul>`
  },
  files: { "pool.go": `package kata

import (
	"context"
	"errors"
)

var ErrClosed = errors.New("pool is closed")

type Pool struct {
	jobs chan string
}

// New starts the workers. handle must return soon after its context ends.
func New(workers, queue int, handle func(ctx context.Context, job string)) *Pool {
	p := &Pool{jobs: make(chan string, queue)}
	for range workers {
		go func() {
			for j := range p.jobs {
				handle(context.Background(), j)
			}
		}()
	}
	return p
}

func (p *Pool) Submit(ctx context.Context, job string) error {
	p.jobs <- job
	return nil
}

func (p *Pool) Shutdown(ctx context.Context) error {
	close(p.jobs)
	return nil
}
` },
  tests: { "pool_test.go": `package kata

import (
	"context"
	"errors"
	"slices"
	"strconv"
	"sync"
	"testing"
	"testing/synctest"
	"time"
)

// recorder is a handler that takes a second per job and remembers what it did.
type recorder struct {
	mu              sync.Mutex
	started, done   []string
	cancelled, peak int
}

func (r *recorder) handle(ctx context.Context, job string) {
	r.mu.Lock()
	r.started = append(r.started, job)
	r.peak = max(r.peak, len(r.started)-len(r.done)-r.cancelled)
	r.mu.Unlock()
	stopped := false
	select {
	case <-time.After(time.Second):
	case <-ctx.Done():
		time.Sleep(100 * time.Millisecond) // the cleanup takes a moment
		stopped = true
	}
	r.mu.Lock()
	defer r.mu.Unlock()
	if stopped {
		r.cancelled++
	} else {
		r.done = append(r.done, job)
	}
}

func submitAll(t *testing.T, p *Pool, n int) {
	t.Helper()
	for i := range n {
		if err := p.Submit(t.Context(), strconv.Itoa(i)); err != nil {
			t.Fatalf("Submit(%d) = %v, want nil", i, err)
		}
	}
}

func TestSubmitBlocksWhenTheQueueIsFull(t *testing.T) {
	synctest.Test(t, func(t *testing.T) {
		r, start := &recorder{}, time.Now()
		p := New(2, 3, r.handle)
		submitAll(t, p, 5) // 2 are running, 3 are waiting
		if d := time.Since(start); d != 0 {
			t.Errorf("5 jobs for 2 workers and a queue of 3 took %v to submit, want 0s", d)
		}
		submitAll(t, p, 1)
		if d := time.Since(start); d != time.Second {
			t.Errorf("job 6 was accepted after %v, want 1s (when a worker is free)", d)
		}
		p.Shutdown(t.Context())
		time.Sleep(time.Minute)
		if r.peak != 2 {
			t.Errorf("%d jobs ran at once, want 2", r.peak)
		}
	})
}

func TestShutdownFinishesEveryAcceptedJob(t *testing.T) {
	synctest.Test(t, func(t *testing.T) {
		r, start := &recorder{}, time.Now()
		p := New(2, 10, r.handle)
		submitAll(t, p, 7)
		err := p.Shutdown(t.Context())
		if d := time.Since(start); err != nil || d != 4*time.Second {
			t.Errorf("Shutdown = %v after %v, want nil after 4s (7 jobs of 1s, 2 workers)", err, d)
		}
		if len(r.done) != 7 || r.cancelled != 0 {
			t.Errorf("%d jobs finished and %d were cancelled, want 7 and 0", len(r.done), r.cancelled)
		}
		time.Sleep(time.Minute)
	})
}

func TestShutdownWhenIdle(t *testing.T) {
	synctest.Test(t, func(t *testing.T) {
		if err := New(3, 0, (&recorder{}).handle).Shutdown(t.Context()); err != nil {
			t.Errorf("Shutdown = %v, want nil", err)
		}
	})
}

func TestTheDeadlineOfShutdown(t *testing.T) {
	synctest.Test(t, func(t *testing.T) {
		r := &recorder{}
		p := New(2, 10, r.handle)
		submitAll(t, p, 8)
		time.Sleep(500 * time.Millisecond)
		start := time.Now()
		ctx, cancel := context.WithTimeout(t.Context(), time.Second)
		defer cancel()
		err := p.Shutdown(ctx)
		if !errors.Is(err, context.DeadlineExceeded) {
			t.Errorf("Shutdown = %v, want context.DeadlineExceeded", err)
		}
		if d := time.Since(start); d != 1100*time.Millisecond {
			t.Errorf("Shutdown returned after %v, want 1.1s (the deadline, then 100ms of cleanup in the handlers)", d)
		}
		time.Sleep(time.Minute)
		if len(r.started) != 4 || len(r.done) != 2 || r.cancelled != 2 {
			t.Errorf("%d started, %d finished, %d cancelled, want 4, 2 and 2", len(r.started), len(r.done), r.cancelled)
		}
		if err := p.Shutdown(t.Context()); err != nil {
			t.Errorf("a second Shutdown = %v, want nil", err)
		}
	})
}

func TestShutdownTwiceAtOnce(t *testing.T) {
	synctest.Test(t, func(t *testing.T) {
		r := &recorder{}
		p := New(1, 5, r.handle)
		submitAll(t, p, 3)
		var wg sync.WaitGroup
		for range 2 {
			wg.Go(func() {
				if err := p.Shutdown(t.Context()); err != nil || len(r.done) != 3 {
					t.Errorf("Shutdown = %v with %d finished jobs, want nil with 3", err, len(r.done))
				}
			})
		}
		wg.Wait()
	})
}

func TestSubmitGivesUpWithItsContext(t *testing.T) {
	synctest.Test(t, func(t *testing.T) {
		r := &recorder{}
		p := New(1, 1, r.handle)
		submitAll(t, p, 2)
		ctx, cancel := context.WithTimeout(t.Context(), 300*time.Millisecond)
		defer cancel()
		start := time.Now()
		err := p.Submit(ctx, "late")
		if d := time.Since(start); !errors.Is(err, context.DeadlineExceeded) || d != 300*time.Millisecond {
			t.Errorf("Submit = %v after %v, want context.DeadlineExceeded after 300ms", err, d)
		}
		p.Shutdown(t.Context())
		time.Sleep(time.Minute)
		if slices.Contains(r.started, "late") {
			t.Error("the job ran, but Submit had returned an error")
		}
	})
}

func TestSubmitDuringAndAfterShutdown(t *testing.T) {
	synctest.Test(t, func(t *testing.T) {
		r := &recorder{}
		p := New(1, 1, r.handle)
		submitAll(t, p, 2)
		blocked := make(chan error, 3)
		for range 3 {
			go func() {
				defer func() {
					if v := recover(); v != nil {
						t.Errorf("Submit panics during Shutdown: %v", v)
					}
				}()
				blocked <- p.Submit(t.Context(), "late")
			}()
		}
		synctest.Wait()
		p.Shutdown(t.Context())
		synctest.Wait()
		for range len(blocked) {
			if err := <-blocked; !errors.Is(err, ErrClosed) {
				t.Errorf("a Submit that was blocked got %v, want ErrClosed", err)
			}
		}
		if len(r.done) != 2 {
			t.Errorf("%d jobs finished, want the 2 accepted ones: %q", len(r.done), r.done)
		}
		if err := p.Submit(t.Context(), "after"); !errors.Is(err, ErrClosed) {
			t.Errorf("Submit after Shutdown = %v, want ErrClosed", err)
		}
		time.Sleep(time.Minute)
	})
}
` },
  solution: { "pool.go": `package kata

import (
	"context"
	"errors"
	"sync"
)

var ErrClosed = errors.New("pool is closed")

type Pool struct {
	jobs    chan string
	closing chan struct{} // closed when a shutdown begins
	stopped chan struct{} // closed when all the workers have ended
	cancel  context.CancelFunc

	mu      sync.Mutex // guards closed, and senders.Add against senders.Wait
	closed  bool
	senders sync.WaitGroup
}

// New starts the workers. handle must return soon after its context ends.
func New(workers, queue int, handle func(ctx context.Context, job string)) *Pool {
	ctx, cancel := context.WithCancel(context.Background())
	p := &Pool{jobs: make(chan string, queue), closing: make(chan struct{}), stopped: make(chan struct{}), cancel: cancel}
	var running sync.WaitGroup
	for range workers {
		running.Go(func() {
			for j := range p.jobs {
				if ctx.Err() == nil { // after a hard stop: drop the rest
					handle(ctx, j)
				}
			}
		})
	}
	go func() {
		running.Wait()
		cancel()
		close(p.stopped)
	}()
	return p
}

func (p *Pool) Submit(ctx context.Context, job string) error {
	p.mu.Lock()
	if p.closed {
		p.mu.Unlock()
		return ErrClosed
	}
	p.senders.Add(1)
	p.mu.Unlock()
	defer p.senders.Done()

	select {
	case p.jobs <- job:
		return nil
	case <-p.closing:
		return ErrClosed
	case <-ctx.Done():
		return ctx.Err()
	}
}

func (p *Pool) Shutdown(ctx context.Context) error {
	p.mu.Lock()
	first := !p.closed
	p.closed = true
	p.mu.Unlock()
	if first {
		close(p.closing) // wakes the blocked senders
		p.senders.Wait() // now nobody can send
		close(p.jobs)
	}
	select {
	case <-p.stopped:
		return nil
	case <-ctx.Done():
		p.cancel()
		<-p.stopped
		return ctx.Err()
	}
}
` },
  hints: [
    { en: `You need two signals: "stop accepting" (a channel that <code>Submit</code> selects on) and "no more jobs" (closing <code>jobs</code>). The second may come only after every running <code>Submit</code> has returned.`, he: `צריך שני סימנים: "מפסיקים לקבל" (ערוץ שנמצא ב-<code>select</code> של <code>Submit</code>) ו"אין יותר עבודות" (סגירת <code>jobs</code>). השני יכול להגיע רק אחרי שכל קריאה פעילה ל-<code>Submit</code> חזרה.` },
    { en: `In <code>Submit</code>: lock, check <code>closed</code>, <code>senders.Add(1)</code>, unlock, then a <code>select</code> with three cases. In <code>Shutdown</code>: set <code>closed</code>, close the signal, <code>senders.Wait()</code>, <code>close(p.jobs)</code>.`, he: `בתוך <code>Submit</code>: נעל, בדוק את <code>closed</code>, קרא ל-<code>senders.Add(1)</code>, שחרר, ואז <code>select</code> עם שלושה מקרים. בתוך <code>Shutdown</code>: עדכן את <code>closed</code>, סגור את ערוץ הסימון, ואז <code>senders.Wait()</code> ו-<code>close(p.jobs)</code>.` },
    { en: `For the deadline: one context for all handlers. On <code>ctx.Done()</code> cancel it and wait for the workers. A worker that sees the cancelled context keeps reading <code>jobs</code> but skips <code>handle</code>.`, he: `בשביל ה-deadline: צור context אחד לכל ה-handlers. ב-<code>ctx.Done()</code> בטל אותו וחכה לעובדים. עובד שרואה שה-context בוטל ממשיך לקרוא מ-<code>jobs</code> אבל מדלג על <code>handle</code>.` }
  ],
  after: {
    en: `<ul><li>Kubernetes waits <code>terminationGracePeriodSeconds</code> (30 by default) between SIGTERM and SIGKILL, and a <code>preStop</code> hook uses the same time. Give <code>Shutdown</code> a deadline that is a few seconds shorter, so that cancelling still works.</li><li>Order of a clean exit: stop the HTTP server first, because its handlers call <code>Submit</code>. Then the pool, and the database last.</li><li>A pool in memory loses the queue on SIGKILL and on a node failure. If a job must not be lost, it belongs in a durable queue, and is acknowledged only after it is done.</li><li>A panic in one handler kills the whole process, not one worker. If jobs come from users, <code>recover</code> around <code>handle</code>, log the stack and count it.</li></ul>`,
    he: `<ul><li>בין SIGTERM ל-SIGKILL מחכה Kubernetes את הזמן שב-<code>terminationGracePeriodSeconds</code> (ברירת המחדל 30 שניות), וגם ה-hook <code>preStop</code> אוכל מאותו זמן. תן ל-<code>Shutdown</code> deadline קצר בכמה שניות, כדי שהביטול עוד יספיק לעבוד.</li><li>סדר של יציאה נקייה: קודם עוצרים את שרת ה-HTTP, כי ה-handlers שלו קוראים ל-<code>Submit</code>. אחר כך את ה-pool, ואת ה-database בסוף.</li><li>תור שחי רק בזיכרון הולך לאיבוד ב-SIGKILL וכש-node נופל. אם אסור לאבד עבודה, מקומה בתור עמיד, ומאשרים אותה רק אחרי שהיא הסתיימה.</li><li>מקרה אחד של panic בתוך handler מפיל את כל התהליך, ולא רק עובד אחד. אם העבודות מגיעות ממשתמשים, עטוף את <code>handle</code> ב-<code>recover</code>, רשום את ה-stack ללוג וספור את המקרים.</li></ul>`
  }
},
{
  id: "go-pipeline-leaks", track: "go", level: 4, kind: "fix", minutes: 35, lessons: ["go-concurrency"],
  title: { en: "A pipeline that leaks goroutines when something fails", he: "pipeline שמדליף goroutines כשמשהו נכשל" },
  why: { en: "A backup service copies objects from one bucket to another. After each failed run its memory is a bit higher. A goroutine dump shows thousands of them, all stuck on the same line: a channel send that nobody will ever receive.", he: "שירות גיבוי מעתיק אובייקטים מ-bucket אחד לאחר. אחרי כל ריצה שנכשלת הזיכרון שלו קצת יותר גבוה. ב-dump של goroutines רואים אלפים שתקועים כולם באותה שורה: שליחה לערוץ שאף אחד לא יקרא ממנו לעולם." },
  learn: {
    en: `<p>A goroutine that waits on a channel for ever is never garbage collected, together with everything it points to. In a pipeline, the stage that stops early must release the stages before it. Three rules:</p>
<pre>// 1. every send can also give up
select {
case out &lt;- v:
case &lt;-ctx.Done():
    return ctx.Err()
}
// 2. the owner of a channel closes it, after its LAST sender has ended
// 3. whoever starts goroutines waits for them before it returns</pre>
<p><code>errgroup</code> covers much of this: the first error cancels the shared context, and <code>Wait</code> returns only when all goroutines have ended. It keeps the <b>first</b> error, so the "context canceled" errors that follow don't hide the real cause.</p>
<p>A big buffer is not a cure. It hides the leak until the list is longer than the buffer, and it removes the backpressure.</p>`,
    he: `<p>כל goroutine שמחכה על ערוץ לנצח אף פעם לא נאסף על ידי ה-garbage collector, וגם לא כל מה שהוא מצביע עליו. ב-pipeline, שלב שעוצר מוקדם חייב לשחרר את השלבים שלפניו. שלושה כללים:</p>
<pre>// 1. every send can also give up
select {
case out &lt;- v:
case &lt;-ctx.Done():
    return ctx.Err()
}
// 2. the owner of a channel closes it, after its LAST sender has ended
// 3. whoever starts goroutines waits for them before it returns</pre>
<p>החבילה <code>errgroup</code> עושה חלק גדול מזה: השגיאה הראשונה מבטלת את ה-context המשותף, והמתודה <code>Wait</code> חוזרת רק כשכל ה-goroutines הסתיימו. היא שומרת את השגיאה ה<b>ראשונה</b>, ולכן שגיאות ה-context canceled שבאות אחריה לא מסתירות את הסיבה האמיתית.</p>
<p>הגדלת ה-buffer היא לא פתרון. היא מסתירה את הדליפה עד שהרשימה ארוכה מה-buffer, והיא מבטלת את ה-backpressure.</p>`
  },
  task: {
    en: `<p>Fix <code>Copy</code>. On the happy path it works. Keep the signature.</p><ul><li>Every key is loaded and saved once. Up to <code>workers</code> loads run at the same time, and saves run one at a time.</li><li>The first error of <code>load</code> or <code>save</code> stops everything: the context that the running calls got is cancelled, and no new calls start except those that begin at that very moment.</li><li>The returned error wraps that first error, not the "context canceled" of the calls that were stopped because of it.</li><li>When the caller's <code>ctx</code> ends, <code>Copy</code> stops in the same way and returns an error that wraps the error of <code>ctx</code>.</li><li>In all cases every goroutine has ended when <code>Copy</code> returns.</li><li>While <code>save</code> is slow, at most <code>2*workers</code> values are loaded or being loaded without having been saved.</li></ul><p>You may assume that <code>load</code> and <code>save</code> return soon after their context ends. Don't hold a <code>sync.Mutex</code> while one of them runs: a wait for a mutex can't be cancelled, and the fake clock of the tests stands still during it.</p>`,
    he: `<p>תקן את <code>Copy</code>. במסלול התקין היא עובדת. אל תשנה את החתימה.</p><ul><li>כל מפתח נטען ונשמר פעם אחת. עד <code>workers</code> טעינות רצות במקביל, ושמירות רצות אחת אחת.</li><li>השגיאה הראשונה של <code>load</code> או <code>save</code> עוצרת הכול: ה-context שהקריאות הפעילות קיבלו מתבטל, וקריאות חדשות לא מתחילות, חוץ מכאלה שמתחילות ממש באותו רגע.</li><li>השגיאה שחוזרת עוטפת את השגיאה הראשונה הזאת, ולא את ה-context canceled של הקריאות שנעצרו בגללה.</li><li>כשה-<code>ctx</code> של הקורא מסתיים, <code>Copy</code> נעצרת באותה דרך ומחזירה שגיאה שעוטפת את השגיאה של <code>ctx</code>.</li><li>בכל המקרים, כל ה-goroutines כבר הסתיימו כש-<code>Copy</code> חוזרת.</li><li>כש-<code>save</code> איטית, לכל היותר <code>2*workers</code> ערכים כבר נטענו או נטענים כרגע ועוד לא נשמרו.</li></ul><p>אפשר להניח ש-<code>load</code> ו-<code>save</code> חוזרות זמן קצר אחרי שה-context שלהן מסתיים. אל תחזיק <code>sync.Mutex</code> בזמן שאחת מהן רצה: אי אפשר לבטל המתנה ל-mutex, והשעון המדומה של הבדיקות עומד במקום כל עוד היא נמשכת.</p>`
  },
  files: { "copy.go": `package kata

import (
	"context"
	"sync"
)

type (
	LoadFunc func(ctx context.Context, key string) (string, error)
	SaveFunc func(ctx context.Context, value string) error
)

// Copy loads every key with the given number of workers and saves the values one by one.
func Copy(ctx context.Context, keys []string, workers int, load LoadFunc, save SaveFunc) error {
	jobs := make(chan string)
	go func() {
		for _, k := range keys {
			jobs <- k
		}
		close(jobs)
	}()

	values, errs := make(chan string), make(chan error)
	var wg sync.WaitGroup
	for range workers {
		wg.Go(func() {
			for k := range jobs {
				v, err := load(ctx, k)
				if err != nil {
					errs <- err
					return
				}
				values <- v
			}
		})
	}
	go func() {
		wg.Wait()
		close(values)
	}()

	for {
		select {
		case err := <-errs:
			return err
		case v, ok := <-values:
			if !ok {
				return nil
			}
			if err := save(ctx, v); err != nil {
				return err
			}
		}
	}
}
` },
  tests: { "copy_test.go": `package kata

import (
	"context"
	"errors"
	"fmt"
	"runtime"
	"slices"
	"sync"
	"testing"
	"testing/synctest"
	"time"
)

var errDisk = errors.New("no space left on device")

func keys(n int) (out []string) {
	for i := range n {
		out = append(out, fmt.Sprintf("obj-%02d", i))
	}
	return
}

// bucket counts what runs. A load and a save take the given time, or end with their context.
type bucket struct {
	mu                                   sync.Mutex
	loadTime, saveTime                   time.Duration
	failLoad, failSave                   string
	loads, loading, saving               int
	peakLoading, peakSaving, peakUnsaved int
	saved                                []string
}

func (b *bucket) wait(ctx context.Context, d time.Duration) error {
	select {
	case <-time.After(d):
		return nil
	case <-ctx.Done():
		return ctx.Err()
	}
}

func (b *bucket) load(ctx context.Context, key string) (string, error) {
	b.mu.Lock()
	b.loads++
	b.loading++
	b.peakLoading = max(b.peakLoading, b.loading)
	b.peakUnsaved = max(b.peakUnsaved, b.loads-len(b.saved))
	b.mu.Unlock()
	defer func() { b.mu.Lock(); b.loading--; b.mu.Unlock() }()
	d := b.loadTime
	if key == b.failLoad {
		d /= 2 // the failure comes while the others are still running
	}
	if err := b.wait(ctx, d); err != nil {
		return "", err
	}
	if key == b.failLoad {
		return "", errDisk
	}
	return key, nil
}

func (b *bucket) save(ctx context.Context, value string) error {
	b.mu.Lock()
	b.saving++
	b.peakSaving = max(b.peakSaving, b.saving)
	b.mu.Unlock()
	defer func() { b.mu.Lock(); b.saving--; b.mu.Unlock() }()
	if err := b.wait(ctx, b.saveTime); err != nil {
		return err
	}
	if value == b.failSave || b.failSave == "*" {
		return errDisk
	}
	b.mu.Lock()
	b.saved = append(b.saved, value)
	b.mu.Unlock()
	return nil
}

// run calls Copy on a fake clock and checks that nothing is left behind.
func run(t *testing.T, ctx context.Context, b *bucket, n, workers int) (error, time.Duration) {
	t.Helper()
	before, start := runtime.NumGoroutine(), time.Now()
	err := Copy(ctx, keys(n), workers, b.load, b.save)
	d := time.Since(start)
	b.mu.Lock()
	if b.loading+b.saving > 0 {
		t.Errorf("Copy returned while %d loads and %d saves were still running", b.loading, b.saving)
	}
	b.mu.Unlock()
	synctest.Wait()
	if left := runtime.NumGoroutine() - before; left > 0 {
		t.Errorf("Copy left %d goroutines behind", left)
	}
	return err, d
}

func TestCopiesEverything(t *testing.T) {
	synctest.Test(t, func(t *testing.T) {
		b := &bucket{loadTime: time.Second}
		err, d := run(t, t.Context(), b, 20, 4)
		slices.Sort(b.saved)
		if err != nil || !slices.Equal(b.saved, keys(20)) {
			t.Errorf("err = %v, saved %d values, want all 20 once: %q", err, len(b.saved), b.saved)
		}
		if d != 5*time.Second || b.peakLoading != 4 || b.peakSaving != 1 {
			t.Errorf("took %v with %d loads and %d saves at once, want 5s with 4 and 1", d, b.peakLoading, b.peakSaving)
		}
	})
}

func TestNothingToDo(t *testing.T) {
	synctest.Test(t, func(t *testing.T) {
		if err, _ := run(t, t.Context(), &bucket{}, 0, 4); err != nil {
			t.Errorf("err = %v, want nil", err)
		}
	})
}

func TestASlowSaveHoldsTheLoadsBack(t *testing.T) {
	synctest.Test(t, func(t *testing.T) {
		b := &bucket{loadTime: time.Millisecond, saveTime: time.Second}
		if err, _ := run(t, t.Context(), b, 40, 3); err != nil || len(b.saved) != 40 {
			t.Errorf("err = %v with %d saved, want nil with 40", err, len(b.saved))
		}
		if b.peakUnsaved > 6 {
			t.Errorf("%d values were loaded and not saved, want at most 6 (2 x 3 workers)", b.peakUnsaved)
		}
	})
}

func TestAFailedLoadStopsEverything(t *testing.T) {
	synctest.Test(t, func(t *testing.T) {
		b := &bucket{loadTime: time.Second, failLoad: "obj-06"}
		err, d := run(t, t.Context(), b, 40, 4)
		if !errors.Is(err, errDisk) {
			t.Errorf("err = %v, want it to wrap %q", err, errDisk)
		}
		if d != 1500*time.Millisecond || b.loads > 12 {
			t.Errorf("returned after %v and %d loads, want 1.5s and not more than 12", d, b.loads)
		}
	})
}

func TestAFailedSaveStopsEverything(t *testing.T) {
	synctest.Test(t, func(t *testing.T) {
		b := &bucket{loadTime: time.Second, saveTime: 100 * time.Millisecond, failSave: "obj-00"}
		err, d := run(t, t.Context(), b, 40, 1)
		if !errors.Is(err, errDisk) || d != 1100*time.Millisecond {
			t.Errorf("err = %v after %v, want it to wrap %q after 1.1s", err, d, errDisk)
		}
	})
}

func TestAFailedSaveReleasesTheWaitingLoaders(t *testing.T) {
	synctest.Test(t, func(t *testing.T) {
		b := &bucket{loadTime: time.Second, saveTime: 3 * time.Second, failSave: "*"}
		err, d := run(t, t.Context(), b, 40, 4)
		if !errors.Is(err, errDisk) || d != 4*time.Second {
			t.Errorf("err = %v after %v, want it to wrap %q after 4s", err, d, errDisk)
		}
	})
}

func TestTheCallerCancels(t *testing.T) {
	synctest.Test(t, func(t *testing.T) {
		ctx, cancel := context.WithTimeout(t.Context(), 2500*time.Millisecond)
		defer cancel()
		b := &bucket{loadTime: time.Second}
		err, d := run(t, ctx, b, 40, 4)
		if !errors.Is(err, context.DeadlineExceeded) || d != 2500*time.Millisecond {
			t.Errorf("err = %v after %v, want context.DeadlineExceeded after 2.5s", err, d)
		}
	})
}
` },
  solution: { "copy.go": `package kata

import (
	"context"
	"fmt"
	"sync"

	"golang.org/x/sync/errgroup"
)

type (
	LoadFunc func(ctx context.Context, key string) (string, error)
	SaveFunc func(ctx context.Context, value string) error
)

// Copy loads every key with the given number of workers and saves the values one by one.
func Copy(ctx context.Context, keys []string, workers int, load LoadFunc, save SaveFunc) error {
	g, ctx := errgroup.WithContext(ctx)
	jobs, values := make(chan string), make(chan string)

	g.Go(func() error {
		defer close(jobs)
		for _, k := range keys {
			if err := send(ctx, jobs, k); err != nil {
				return err
			}
		}
		return nil
	})

	var loaders sync.WaitGroup
	loaders.Add(workers)
	for range workers {
		g.Go(func() error {
			defer loaders.Done()
			for k := range jobs {
				v, err := load(ctx, k)
				if err != nil {
					return fmt.Errorf("load %s: %w", k, err)
				}
				if err := send(ctx, values, v); err != nil {
					return err
				}
			}
			return nil
		})
	}
	g.Go(func() error {
		loaders.Wait()
		close(values)
		return nil
	})

	g.Go(func() error {
		for v := range values {
			if err := save(ctx, v); err != nil {
				return fmt.Errorf("save: %w", err)
			}
		}
		return nil
	})
	return g.Wait()
}

// send gives up when ctx ends, so a stage never waits for a receiver that has gone.
func send(ctx context.Context, ch chan<- string, v string) error {
	select {
	case ch <- v:
		return nil
	case <-ctx.Done():
		return ctx.Err()
	}
}
` },
  hints: [
    { en: `Mark every channel operation in the file, and ask of each: who releases this goroutine if the other side has gone? There are three sends without an answer.`, he: `סמן כל פעולה על ערוץ בקובץ, ושאל על כל אחת: מי משחרר את ה-goroutine הזה אם הצד השני כבר הלך? יש שלוש שליחות בלי תשובה.` },
    { en: `Put all the stages, the saver too, into one <code>errgroup.WithContext</code>. Return errors from the stages instead of sending them on <code>errs</code>, and pass the derived context to <code>load</code> and <code>save</code>.`, he: `הכנס את כל השלבים, גם את השמירה, ל-<code>errgroup.WithContext</code> אחד. החזר שגיאות מהשלבים במקום לשלוח אותן ב-<code>errs</code>, והעבר את ה-context הנגזר ל-<code>load</code> ול-<code>save</code>.` },
    { en: `A small helper: <code>select { case ch &lt;- v: return nil; case &lt;-ctx.Done(): return ctx.Err() }</code>. Use it for <code>jobs</code> and for <code>values</code>, and close <code>values</code> after a WaitGroup of the loaders.`, he: `פונקציית עזר קטנה: <code>select { case ch &lt;- v: return nil; case &lt;-ctx.Done(): return ctx.Err() }</code>. השתמש בה גם ל-<code>jobs</code> וגם ל-<code>values</code>, וסגור את <code>values</code> אחרי WaitGroup של הטוענים.` }
  ],
  after: {
    en: `<ul><li>Go 1.27 has a profile for this: <code>/debug/pprof/goroutineleak</code> lists goroutines that can never wake up again. For a general look, <code>/debug/pprof/goroutine?debug=1</code> groups them by stack.</li><li>Alert on <code>go_goroutines</code> of the Prometheus client. A line that climbs and never comes down is a leak long before memory shows it.</li><li><code>synctest.Test</code> fails when a goroutine of the test stays blocked at the end. For older code, the package <code>go.uber.org/goleak</code> does a similar check.</li><li>Cancelling a context doesn't stop a goroutine, it only asks. Code that reads from a plain <code>io.Reader</code> doesn't look at the context: you must close the reader too.</li></ul>`,
    he: `<ul><li>ב-Go 1.27 יש פרופיל בדיוק לזה: הכתובת <code>/debug/pprof/goroutineleak</code> מציגה goroutines שלעולם לא יתעוררו. למבט כללי, <code>/debug/pprof/goroutine?debug=1</code> מקבץ אותם לפי stack.</li><li>הגדר התראה על המטריקה <code>go_goroutines</code> של ה-client של Prometheus. קו שעולה ואף פעם לא יורד הוא דליפה, הרבה לפני שרואים אותה בזיכרון.</li><li>הפונקציה <code>synctest.Test</code> נכשלת כש-goroutine של הבדיקה נשאר חסום בסוף. לקוד ישן יותר, החבילה <code>go.uber.org/goleak</code> עושה בדיקה דומה.</li><li>ביטול של context לא עוצר goroutine, הוא רק מבקש. קוד שקורא מ-<code>io.Reader</code> רגיל לא מסתכל על ה-context, ולכן צריך גם לסגור את ה-reader.</li></ul>`
  }
},
{
  id: "go-stale-cache", track: "go", level: 4, kind: "write", minutes: 40, lessons: ["arch-resilience","go-concurrency"],
  title: { en: "A cache that survives a dead backend", he: "cache ששורד backend שנפל" },
  why: { en: "A popular key expires, and 500 requests ask the database for it in the same second. The database slows down, the calls time out, nothing gets cached, and the next second brings 500 more. A value that is a minute old would have been fine for everybody.", he: "מפתח פופולרי פג, ו-500 בקשות שואלות עליו את ה-database באותה שנייה. ה-database מאט, הקריאות נופלות על timeout, כלום לא נכנס ל-cache, והשנייה הבאה מביאה עוד 500. ערך בן דקה היה מספיק טוב לכולם." },
  learn: {
    en: `<p>The package <code>golang.org/x/sync/singleflight</code> joins calls with the same key: the first one runs the function, the others wait for its result.</p>
<pre>var g singleflight.Group
ch := g.DoChan(key, func() (any, error) { return readRow(key) })
select {
case r := &lt;-ch:                 // r.Val is any, r.Err is the shared error
case &lt;-ctx.Done():              // this caller leaves, the others still wait
}</pre>
<p>But a shared call must not belong to one caller. If the function uses the context of the first request and that user closes the tab, <b>everybody</b> gets "context canceled". Cut the tie, keep the values (trace id, logger), and give the work its own deadline:</p>
<pre>work, cancel := context.WithTimeout(context.WithoutCancel(ctx), 5*time.Second)
defer cancel()</pre>
<p>Stale-if-error is the second half: keep an expired value for a while, and serve it only when a refresh fails.</p>`,
    he: `<p>החבילה <code>golang.org/x/sync/singleflight</code> מאחדת קריאות עם אותו מפתח: הראשונה מריצה את הפונקציה, והשאר מחכות לתוצאה שלה.</p>
<pre>var g singleflight.Group
ch := g.DoChan(key, func() (any, error) { return readRow(key) })
select {
case r := &lt;-ch:                 // r.Val is any, r.Err is the shared error
case &lt;-ctx.Done():              // this caller leaves, the others still wait
}</pre>
<p>אבל קריאה משותפת לא יכולה להיות שייכת לקורא אחד. אם הפונקציה משתמשת ב-context של הבקשה הראשונה והמשתמש הזה סוגר את הטאב, <b>כולם</b> מקבלים context canceled. נתק את הקשר, שמור על הערכים (trace id, logger), ותן לעבודה deadline משלה:</p>
<pre>work, cancel := context.WithTimeout(context.WithoutCancel(ctx), 5*time.Second)
defer cancel()</pre>
<p>החצי השני הוא stale-if-error: שומרים ערך שפג עוד זמן מה, ומגישים אותו רק כשהרענון נכשל.</p>`
  },
  task: {
    en: `<p>Write <code>Cache[V]</code>. The age of a value counts from the moment its load returned.</p><ul><li><code>Get</code> returns the cached value while its age is less than <code>TTL</code>, without a load.</li><li>Otherwise it loads. Calls for the same key share one load, different keys load in parallel.</li><li>If the load fails and there is an old value whose age at that moment is less than <code>TTL + MaxStale</code>, <code>Get</code> returns the old value and nil. If not, it returns an error that wraps the error of the load. All the calls that shared the load get the same answer.</li><li>A failure is never cached: the next <code>Get</code> loads again.</li><li>When the <code>ctx</code> of a caller ends while it waits, that caller gets the error of its <code>ctx</code> at once. The load goes on for the others, and its result is cached also when nobody waits any more.</li><li><code>load</code> gets a context that keeps the values of the caller's one, and ends only after <code>LoadTimeout</code>.</li></ul><p>You may assume that <code>load</code> returns when its context ends. Don't hold a <code>sync.Mutex</code> during a load: the fake clock of the tests stands still while a goroutine waits for one.</p>`,
    he: `<p>כתוב את <code>Cache[V]</code>. הגיל של ערך נמדד מהרגע שבו הטעינה שלו חזרה.</p><ul><li>המתודה <code>Get</code> מחזירה את הערך מה-cache כל עוד הגיל שלו קטן מ-<code>TTL</code>, בלי טעינה.</li><li>אחרת היא טוענת. קריאות לאותו מפתח חולקות טעינה אחת, ומפתחות שונים נטענים במקביל.</li><li>אם הטעינה נכשלת ויש ערך ישן שהגיל שלו באותו רגע קטן מ-<code>TTL + MaxStale</code>, המתודה <code>Get</code> מחזירה את הערך הישן ו-nil. אם אין, היא מחזירה שגיאה שעוטפת את שגיאת הטעינה. כל הקריאות שחלקו את הטעינה מקבלות אותה תשובה.</li><li>כישלון אף פעם לא נכנס ל-cache: הקריאה הבאה ל-<code>Get</code> טוענת שוב.</li><li>כשה-<code>ctx</code> של קורא מסתיים בזמן שהוא מחכה, אותו קורא מקבל מיד את השגיאה של ה-<code>ctx</code> שלו. הטעינה ממשיכה בשביל האחרים, והתוצאה שלה נשמרת גם כשאף אחד כבר לא מחכה.</li><li>הפונקציה <code>load</code> מקבלת context ששומר על הערכים של ה-context של הקורא, ומסתיים רק אחרי <code>LoadTimeout</code>.</li></ul><p>אפשר להניח ש-<code>load</code> חוזרת כשה-context שלה מסתיים. אל תחזיק <code>sync.Mutex</code> בזמן טעינה: השעון המדומה של הבדיקות עומד במקום כל עוד goroutine מחכה ל-mutex.</p>`
  },
  files: { "cache.go": `package kata

import (
	"context"
	"sync"
	"time"
)

type Config struct {
	TTL         time.Duration // how long a value is fresh
	MaxStale    time.Duration // how much longer it may be used when a load fails
	LoadTimeout time.Duration
}

type LoadFunc[V any] func(ctx context.Context, key string) (V, error)

type Cache[V any] struct {
	cfg  Config
	load LoadFunc[V]

	mu     sync.Mutex
	values map[string]V
}

func New[V any](cfg Config, load LoadFunc[V]) *Cache[V] {
	return &Cache[V]{cfg: cfg, load: load, values: map[string]V{}}
}

func (c *Cache[V]) Get(ctx context.Context, key string) (V, error) {
	c.mu.Lock()
	v, ok := c.values[key]
	c.mu.Unlock()
	if ok {
		return v, nil
	}
	v, err := c.load(ctx, key)
	if err == nil {
		c.mu.Lock()
		c.values[key] = v
		c.mu.Unlock()
	}
	return v, err
}
` },
  tests: { "cache_test.go": `package kata

import (
	"context"
	"errors"
	"fmt"
	"sync"
	"testing"
	"testing/synctest"
	"time"
)

var (
	cfg     = Config{TTL: time.Minute, MaxStale: 10 * time.Minute, LoadTimeout: 5 * time.Second}
	errDown = errors.New("db: connection refused")
)

type traceKey struct{}

// backend answers "<key> v<n>" after delay. n is the number of the load.
type backend struct {
	mu    sync.Mutex
	delay time.Duration
	err   error
	loads int
	trace any
}

func (b *backend) set(delay time.Duration, err error) {
	b.mu.Lock()
	defer b.mu.Unlock()
	b.delay, b.err = delay, err
}

func (b *backend) load(ctx context.Context, key string) (string, error) {
	b.mu.Lock()
	b.loads++
	n, delay, err := b.loads, b.delay, b.err
	b.trace = ctx.Value(traceKey{})
	b.mu.Unlock()
	select {
	case <-time.After(delay):
	case <-ctx.Done():
		return "", ctx.Err()
	}
	if err != nil {
		return "", err
	}
	return fmt.Sprintf("%s v%d", key, n), nil
}

func (b *backend) wantLoads(t *testing.T, n int) {
	t.Helper()
	b.mu.Lock()
	defer b.mu.Unlock()
	if b.loads != n {
		t.Errorf("the backend was called %d times so far, want %d", b.loads, n)
	}
}

func want(t *testing.T, c *Cache[string], key, value string, wantErr error) {
	t.Helper()
	got, err := c.Get(t.Context(), key)
	if wantErr != nil {
		if !errors.Is(err, wantErr) {
			t.Errorf("Get(%s) = %q, %v, want an error that wraps %q", key, got, err, wantErr)
		}
	} else if err != nil || got != value {
		t.Errorf("Get(%s) = %q, %v, want %q", key, got, err, value)
	}
}

func TestFreshValuesNeedNoLoad(t *testing.T) {
	synctest.Test(t, func(t *testing.T) {
		b := &backend{delay: 2 * time.Second}
		c := New(cfg, b.load)
		want(t, c, "shop", "shop v1", nil)
		time.Sleep(time.Minute - 1)
		want(t, c, "shop", "shop v1", nil)
		b.wantLoads(t, 1)
		time.Sleep(1) // now the age is exactly TTL
		want(t, c, "shop", "shop v2", nil)
		b.wantLoads(t, 2)
	})
}

func TestOneLoadPerKey(t *testing.T) {
	synctest.Test(t, func(t *testing.T) {
		b := &backend{delay: time.Second}
		c, start := New(cfg, b.load), time.Now()
		var wg sync.WaitGroup
		for i := range 100 {
			wg.Go(func() {
				key := []string{"shop", "cart"}[i%2]
				if v, err := c.Get(t.Context(), key); err != nil || len(v) != 7 || v[:4] != key {
					t.Errorf("Get(%s) = %q, %v", key, v, err)
				}
			})
		}
		wg.Wait()
		b.wantLoads(t, 2)
		if d := time.Since(start); d != time.Second {
			t.Errorf("two keys took %v, want 1s: they load in parallel", d)
		}
	})
}

func TestAnOldValueIsBetterThanAnError(t *testing.T) {
	synctest.Test(t, func(t *testing.T) {
		b := &backend{}
		c := New(cfg, b.load)
		want(t, c, "shop", "shop v1", nil)
		b.set(0, errDown)
		time.Sleep(2 * time.Minute)
		want(t, c, "shop", "shop v1", nil)
		want(t, c, "shop", "shop v1", nil)
		b.wantLoads(t, 3) // a failed refresh doesn't make the value fresh again
		time.Sleep(9*time.Minute - 1)
		want(t, c, "shop", "shop v1", nil)
		time.Sleep(1) // now the age is exactly TTL + MaxStale
		want(t, c, "shop", "", errDown)
		b.set(0, nil)
		want(t, c, "shop", "shop v6", nil)
	})
}

func TestAFailureIsSharedButNotCached(t *testing.T) {
	synctest.Test(t, func(t *testing.T) {
		b := &backend{delay: time.Second, err: errDown}
		c := New(cfg, b.load)
		var wg sync.WaitGroup
		for range 10 {
			wg.Go(func() { want(t, c, "shop", "", errDown) })
		}
		wg.Wait()
		b.wantLoads(t, 1)
		b.set(time.Second, nil)
		want(t, c, "shop", "shop v2", nil)
	})
}

func TestOneCallerLeaves(t *testing.T) {
	synctest.Test(t, func(t *testing.T) {
		b := &backend{delay: 3 * time.Second}
		c := New(cfg, b.load)
		start := time.Now()
		first, cancel := context.WithTimeout(t.Context(), time.Second)
		defer cancel()
		var wg sync.WaitGroup
		wg.Go(func() {
			_, err := c.Get(first, "shop") // this caller starts the load
			if d := time.Since(start); !errors.Is(err, context.DeadlineExceeded) || d != time.Second {
				t.Errorf("the caller with a deadline of 1s got %v after %v", err, d)
			}
		})
		synctest.Wait()
		wg.Go(func() {
			want(t, c, "shop", "shop v1", nil)
			if d := time.Since(start); d != 3*time.Second {
				t.Errorf("the other caller waited %v, want 3s", d)
			}
		})
		wg.Wait()
		b.wantLoads(t, 1)
	})
}

func TestTheResultIsKeptWhenNobodyWaits(t *testing.T) {
	synctest.Test(t, func(t *testing.T) {
		b := &backend{delay: 3 * time.Second}
		c := New(cfg, b.load)
		ctx, cancel := context.WithTimeout(t.Context(), time.Second)
		defer cancel()
		c.Get(ctx, "shop")
		time.Sleep(10 * time.Second)
		want(t, c, "shop", "shop v1", nil)
		b.wantLoads(t, 1)
	})
}

func TestTheContextOfTheLoad(t *testing.T) {
	synctest.Test(t, func(t *testing.T) {
		b := &backend{}
		c := New(cfg, b.load)
		c.Get(context.WithValue(t.Context(), traceKey{}, "trace-42"), "shop")
		if b.trace != "trace-42" {
			t.Errorf("load got a context without the values of the caller (trace = %v)", b.trace)
		}
		b.set(time.Hour, nil) // the backend hangs
		start := time.Now()
		want(t, c, "cart", "", context.DeadlineExceeded)
		if d := time.Since(start); d != 5*time.Second {
			t.Errorf("a hanging load ended after %v, want 5s (LoadTimeout)", d)
		}
		time.Sleep(time.Minute)
		want(t, c, "shop", "shop v1", nil) // stale, but better than a timeout
	})
}
` },
  solution: { "cache.go": `package kata

import (
	"context"
	"fmt"
	"sync"
	"time"

	"golang.org/x/sync/singleflight"
)

type Config struct {
	TTL         time.Duration // how long a value is fresh
	MaxStale    time.Duration // how much longer it may be used when a load fails
	LoadTimeout time.Duration
}

type LoadFunc[V any] func(ctx context.Context, key string) (V, error)

type entry[V any] struct {
	value  V
	loaded time.Time
}

type Cache[V any] struct {
	cfg    Config
	load   LoadFunc[V]
	flight singleflight.Group

	mu      sync.Mutex
	entries map[string]entry[V]
}

func New[V any](cfg Config, load LoadFunc[V]) *Cache[V] {
	return &Cache[V]{cfg: cfg, load: load, entries: map[string]entry[V]{}}
}

func (c *Cache[V]) Get(ctx context.Context, key string) (V, error) {
	if v, ok := c.younger(key, c.cfg.TTL); ok {
		return v, nil
	}
	ch := c.flight.DoChan(key, func() (any, error) {
		// A flight may have ended between our check and this one.
		if v, ok := c.younger(key, c.cfg.TTL); ok {
			return v, nil
		}
		return c.refresh(context.WithoutCancel(ctx), key)
	})
	var zero V
	select {
	case r := <-ch:
		if r.Err != nil {
			return zero, r.Err
		}
		return r.Val.(V), nil
	case <-ctx.Done():
		return zero, ctx.Err()
	}
}

func (c *Cache[V]) refresh(ctx context.Context, key string) (V, error) {
	ctx, cancel := context.WithTimeout(ctx, c.cfg.LoadTimeout)
	defer cancel()
	v, err := c.load(ctx, key)
	if err != nil {
		if old, ok := c.younger(key, c.cfg.TTL+c.cfg.MaxStale); ok {
			return old, nil
		}
		return v, fmt.Errorf("load %s: %w", key, err)
	}
	c.mu.Lock()
	defer c.mu.Unlock()
	c.entries[key] = entry[V]{v, time.Now()}
	return v, nil
}

// younger returns the value of key if its age is less than max.
func (c *Cache[V]) younger(key string, max time.Duration) (V, bool) {
	c.mu.Lock()
	defer c.mu.Unlock()
	e, ok := c.entries[key]
	return e.value, ok && time.Since(e.loaded) < max
}
` },
  hints: [
    { en: `Split it in three: a lookup "value of this key if younger than X", a refresh that loads and falls back to the old value, and <code>Get</code> that joins the callers.`, he: `חלק לשלושה חלקים: חיפוש "הערך של המפתח הזה אם הוא צעיר מ-X", רענון שטוען ונופל חזרה לערך הישן, ו-<code>Get</code> שמאחדת את הקוראים.` },
    { en: `Use <code>DoChan</code> and not <code>Do</code>: only a channel can be combined with <code>ctx.Done()</code> in a <code>select</code>.`, he: `השתמש ב-<code>DoChan</code> ולא ב-<code>Do</code>: רק ערוץ אפשר לשלב עם <code>ctx.Done()</code> בתוך <code>select</code>.` },
    { en: `The function that you give to <code>DoChan</code> does everything with <code>context.WithTimeout(context.WithoutCancel(ctx), LoadTimeout)</code>: load, store with <code>time.Now()</code>, or return the old value. So it finishes also when every caller has left.`, he: `הפונקציה שאתה נותן ל-<code>DoChan</code> עושה הכול עם <code>context.WithTimeout(context.WithoutCancel(ctx), LoadTimeout)</code>: טוענת, שומרת עם <code>time.Now()</code>, או מחזירה את הערך הישן. לכן היא מסיימת גם כשכל הקוראים כבר הלכו.` }
  ],
  after: {
    en: `<ul><li>During an outage this cache still sends one load at a time per key, and each request waits for it. Next step: remember the failed refresh for a few seconds and serve the old value at once.</li><li>singleflight works inside one process. With 30 replicas the backend can still get 30 loads for one key. A bit of random jitter in the TTL stops many keys from expiring together.</li><li>All the callers of a flight get the <b>same</b> value. If it is a pointer, a map or a slice, a caller that changes it changes it for everybody.</li><li>Count stale answers in a metric and alert on it. Otherwise the cache hides an outage so well that you hear about it only when <code>MaxStale</code> ends.</li></ul>`,
    he: `<ul><li>בזמן תקלה ה-cache הזה עדיין שולח טעינה אחת בכל פעם לכל מפתח, וכל בקשה מחכה לה. הצעד הבא: לזכור את הרענון שנכשל לכמה שניות ולהגיש את הערך הישן מיד.</li><li>החבילה singleflight עובדת בתוך תהליך אחד. עם 30 replicas ה-backend עדיין יכול לקבל 30 טעינות של מפתח אחד. קצת jitter אקראי ב-TTL מונע מהרבה מפתחות לפוג יחד.</li><li>כל הקוראים של אותה טעינה מקבלים את <b>אותו</b> ערך. אם זה מצביע, map או slice, קורא שמשנה אותו משנה אותו לכולם.</li><li>ספור תשובות ישנות במטריקה והגדר עליה התראה. אחרת ה-cache מסתיר תקלה כל כך טוב, שתשמע עליה רק כש-<code>MaxStale</code> נגמר.</li></ul>`
  }
},
{
  id: "go-workqueue", track: "go", level: 4, kind: "write", minutes: 45, lessons: ["k8s-controller-hard-cases","k8s-operator-build"],
  title: { en: "The queue inside every Kubernetes controller", he: "התור שנמצא בתוך כל controller של Kubernetes" },
  why: { en: "A home-made controller uses a channel as its queue. One Deployment that changes 50 times in a second is synced 50 times, two workers fight over the same object, and one broken object is retried in a tight loop that floods the API server.", he: "controller ביתי משתמש בערוץ בתור תור עבודה. כל Deployment שמשתנה 50 פעם בשנייה מסונכרן 50 פעם, שני עובדים רבים על אותו אובייקט, ואובייקט שבור אחד מנסה שוב ושוב בלולאה שמציפה את ה-API server." },
  learn: {
    en: `<p>A controller queue holds <b>keys</b>, not events. The worker reads the current state anyway, so ten waiting events for one object are the same as one. Two sets make it work: <code>dirty</code> (needs work) and <code>processing</code> (a worker has it now).</p>
<pre>              Add                     Get                      Done
(not here) ------&gt; dirty, in queue ------&gt; processing ------&gt; (not here)
                                            | Add: only mark it dirty
                                            +--- Done: dirty? back into the queue</pre>
<p>A worker that waits for "queue not empty <b>or</b> shut down" is a job for <code>sync.Cond</code>. The condition is always checked again in a loop:</p>
<pre>c := sync.NewCond(&amp;mu)
mu.Lock()
for len(items) == 0 &amp;&amp; !closed {
    c.Wait()          // unlocks while it sleeps, locks again before it returns
}
// elsewhere, with the lock held: c.Signal() wakes one waiter, c.Broadcast() wakes all</pre>
<p>For work in the future, <code>time.AfterFunc(d, f)</code> runs <code>f</code> later in its own goroutine, without one that sleeps until then.</p>`,
    he: `<p>תור של controller מחזיק <b>מפתחות</b> ולא אירועים. העובד קורא בכל מקרה את המצב הנוכחי, ולכן עשרה אירועים שמחכים על אובייקט אחד שווים לאירוע אחד. שתי קבוצות עושות את העבודה: <code>dirty</code> (צריך טיפול) ו-<code>processing</code> (עובד מחזיק אותו עכשיו).</p>
<pre>              Add                     Get                      Done
(not here) ------&gt; dirty, in queue ------&gt; processing ------&gt; (not here)
                                            | Add: only mark it dirty
                                            +--- Done: dirty? back into the queue</pre>
<p>עובד שמחכה ל"התור לא ריק <b>או</b> שהתור נסגר" הוא עבודה בשביל <code>sync.Cond</code>. את התנאי תמיד בודקים שוב בתוך לולאה:</p>
<pre>c := sync.NewCond(&amp;mu)
mu.Lock()
for len(items) == 0 &amp;&amp; !closed {
    c.Wait()          // unlocks while it sleeps, locks again before it returns
}
// elsewhere, with the lock held: c.Signal() wakes one waiter, c.Broadcast() wakes all</pre>
<p>לעבודה בעתיד, הפונקציה <code>time.AfterFunc(d, f)</code> מריצה את <code>f</code> אחר כך ב-goroutine משלה, בלי goroutine שישן עד אז.</p>`
  },
  task: {
    en: `<p>Write <code>Queue</code>. All methods are safe for concurrent use.</p><ul><li><code>Get</code> hands out the waiting keys in the order they came in, and blocks when there are none.</li><li><code>Add</code> of a key that already waits does nothing.</li><li>A key is never handed out while a worker still has it (between <code>Get</code> and <code>Done</code>). If it was added in that time, once or many times, it is queued again <b>once</b>, at <code>Done</code>.</li><li><code>Retry(key)</code> does an <code>Add</code> after a delay: <code>base</code>, then twice as long for every further <code>Retry</code> of this key, and never more than <code>max</code>, also after hundreds of them. If the delay ends while a worker still has the key, the rule above applies.</li><li><code>Forget(key)</code> makes the next <code>Retry</code> start from <code>base</code> again.</li><li>An <code>Add</code> while a <code>Retry</code> waits queues the key at once.</li><li>After <code>ShutDown</code>: <code>Get</code> still hands out the keys that are in the queue, and then returns <code>"", false</code>, also to workers that are already blocked. <code>Add</code>, <code>Retry</code> and retries that still wait have no effect. Calling it twice is fine.</li></ul>`,
    he: `<p>כתוב את <code>Queue</code>. כל המתודות בטוחות לשימוש במקביל.</p><ul><li>המתודה <code>Get</code> מחלקת את המפתחות שמחכים לפי סדר ההגעה, ונחסמת כשאין כאלה.</li><li>קריאה ל-<code>Add</code> עם מפתח שכבר מחכה לא עושה כלום.</li><li>מפתח אף פעם לא נמסר כל עוד עובד מחזיק אותו (בין <code>Get</code> ל-<code>Done</code>). אם הוסיפו אותו בזמן הזה, פעם אחת או הרבה, הוא חוזר לתור <b>פעם אחת</b>, ב-<code>Done</code>.</li><li>המתודה <code>Retry(key)</code> עושה <code>Add</code> אחרי השהיה: קודם <code>base</code>, ואז פי שניים בכל <code>Retry</code> נוסף של אותו מפתח, ולעולם לא יותר מ-<code>max</code>, גם אחרי מאות פעמים. אם ההשהיה נגמרת כשעובד עדיין מחזיק את המפתח, חל הכלל הקודם.</li><li>המתודה <code>Forget(key)</code> גורמת ל-<code>Retry</code> הבא להתחיל שוב מ-<code>base</code>.</li><li>קריאה ל-<code>Add</code> בזמן ש-<code>Retry</code> מחכה מכניסה את המפתח לתור מיד.</li><li>אחרי <code>ShutDown</code>: המתודה <code>Get</code> עדיין מחלקת את המפתחות שבתור, ואז מחזירה <code>"", false</code>, גם לעובדים שכבר חסומים. ל-<code>Add</code>, ל-<code>Retry</code> ולניסיונות שעוד מחכים אין השפעה. מותר לקרוא לה פעמיים.</li></ul>`
  },
  files: { "queue.go": `package kata

import "time"

// Queue hands out keys to the workers of a controller.
type Queue struct {
	base time.Duration
	keys chan string
}

func New(base, max time.Duration) *Queue {
	return &Queue{base: base, keys: make(chan string, 1000)}
}

// Add says that key needs work.
func (q *Queue) Add(key string) { q.keys <- key }

// Retry adds key again after its backoff.
func (q *Queue) Retry(key string) { time.AfterFunc(q.base, func() { q.Add(key) }) }

// Forget ends the backoff of key: the work has succeeded.
func (q *Queue) Forget(key string) {}

// Get waits for the next key. ok is false after ShutDown, when nothing is left.
func (q *Queue) Get() (key string, ok bool) {
	key, ok = <-q.keys
	return key, ok
}

// Done says that the worker has finished with key. Every Get needs one.
func (q *Queue) Done(key string) {}

func (q *Queue) ShutDown() { close(q.keys) }
` },
  tests: { "queue_test.go": `package kata

import (
	"fmt"
	"slices"
	"sync"
	"testing"
	"testing/synctest"
	"time"
)

// noKey is what next returns when Get still blocks.
const noKey = "(nothing)"

// next returns the key that Get gives right now. A Get that blocks is left waiting and its later key is lost,
// so a test calls next again only after noKey if it doesn't need that key.
func next(q *Queue) string {
	ch := make(chan string, 1)
	go func() {
		if k, ok := q.Get(); ok {
			ch <- k
		} else {
			ch <- "(shut down)"
		}
	}()
	synctest.Wait()
	select {
	case k := <-ch:
		return k
	default:
		return noKey
	}
}

func wantNext(t *testing.T, q *Queue, want string) {
	t.Helper()
	if got := next(q); got != want {
		t.Errorf("Get gives %s, want %s", got, want)
	}
}

// bubble runs f on a fake clock and shuts the queue down at the end.
func bubble(t *testing.T, base, max time.Duration, f func(t *testing.T, q *Queue)) {
	t.Helper()
	synctest.Test(t, func(t *testing.T) {
		q := New(base, max)
		f(t, q)
		q.ShutDown()
		time.Sleep(24 * time.Hour) // late retries must not hurt
	})
}

func TestOrderAndDuplicates(t *testing.T) {
	bubble(t, time.Second, time.Minute, func(t *testing.T, q *Queue) {
		for _, k := range []string{"a", "b", "a", "c", "b", "a"} {
			q.Add(k)
		}
		for _, k := range []string{"a", "b", "c", noKey} {
			wantNext(t, q, k)
		}
	})
}

func TestAKeyInWorkIsNotHandedOutAgain(t *testing.T) {
	bubble(t, time.Second, time.Minute, func(t *testing.T, q *Queue) {
		q.Add("a")
		wantNext(t, q, "a")
		q.Add("a")
		q.Add("a")
		q.Add("b")
		wantNext(t, q, "b") // b doesn't wait for a
		q.Add("c")
		q.Done("a")
		wantNext(t, q, "c")
		wantNext(t, q, "a") // once more, for the changes that came during the work
		q.Done("a")
		wantNext(t, q, noKey)
	})
}

func TestDoneWakesAWaitingWorker(t *testing.T) {
	bubble(t, time.Second, time.Minute, func(t *testing.T, q *Queue) {
		q.Add("a")
		wantNext(t, q, "a")
		q.Add("a")
		got := ""
		go func() { got, _ = q.Get() }()
		synctest.Wait()
		if got != "" {
			t.Errorf("Get gave %q to a second worker while the first still has it", got)
		}
		q.Done("a")
		synctest.Wait()
		if got != "a" {
			t.Errorf("after Done the waiting worker got %q, want a", got)
		}
	})
}

// waitFor retries key once and returns how long it took to come back.
func waitFor(q *Queue, key string) time.Duration {
	start := time.Now()
	q.Retry(key)
	q.Done(key)
	q.Get()
	return time.Since(start)
}

func TestBackoffPerKey(t *testing.T) {
	bubble(t, time.Second, 10*time.Second, func(t *testing.T, q *Queue) {
		q.Add("bad")
		q.Get()
		for i, want := range []time.Duration{1, 2, 4, 8, 10, 10} {
			if got := waitFor(q, "bad"); got != want*time.Second {
				t.Errorf("retry %d came after %v, want %v", i+1, got, want*time.Second)
			}
		}
		q.Add("other")
		q.Get()
		if got := waitFor(q, "other"); got != time.Second {
			t.Errorf("the first retry of another key came after %v, want 1s", got)
		}
		for i := range 200 {
			if got := waitFor(q, "bad"); got != 10*time.Second {
				t.Fatalf("retry %d came after %v, want 10s (max)", i+7, got)
			}
		}
		q.Forget("bad")
		if got := waitFor(q, "bad"); got != time.Second {
			t.Errorf("after Forget the retry came after %v, want 1s", got)
		}
	})
}

func TestARetryWaitsForDone(t *testing.T) {
	bubble(t, time.Second, time.Minute, func(t *testing.T, q *Queue) {
		q.Add("a")
		q.Get()
		q.Retry("a")
		time.Sleep(time.Minute) // the worker is slow: the delay is over, and it still has the key
		q.Add("b")
		wantNext(t, q, "b")
		q.Done("a")
		wantNext(t, q, "a")
	})
}

func TestAddDuringABackoff(t *testing.T) {
	bubble(t, time.Hour, time.Hour, func(t *testing.T, q *Queue) {
		q.Add("a")
		q.Get()
		q.Retry("a")
		q.Done("a")
		q.Add("a") // the object has changed: don't wait an hour
		wantNext(t, q, "a")
	})
}

func TestManyWorkersLoseNothing(t *testing.T) {
	bubble(t, time.Millisecond, time.Second, func(t *testing.T, q *Queue) {
		var mu sync.Mutex
		wanted, synced, busy, tries := map[string]int{}, map[string]int{}, map[string]bool{}, 0
		for range 4 {
			go func() {
				for {
					k, ok := q.Get()
					if !ok {
						return
					}
					mu.Lock()
					if busy[k] {
						t.Errorf("two workers have %s at the same time", k)
					}
					busy[k] = true
					tries++
					state, fail := wanted[k], tries%5 == 0
					mu.Unlock()
					time.Sleep(3 * time.Millisecond)
					mu.Lock()
					busy[k] = false
					if !fail {
						synced[k] = state
					}
					mu.Unlock()
					if fail {
						q.Retry(k)
					} else {
						q.Forget(k)
					}
					q.Done(k)
				}
			}()
		}
		for i := range 500 {
			k := fmt.Sprintf("dep-%d", i%7)
			mu.Lock()
			wanted[k]++
			mu.Unlock()
			q.Add(k)
			if i%3 == 0 {
				time.Sleep(time.Millisecond)
			}
		}
		time.Sleep(time.Minute)
		mu.Lock()
		defer mu.Unlock()
		for k, n := range wanted {
			if synced[k] != n {
				t.Errorf("%s was synced at version %d, but it is at %d: a change was lost", k, synced[k], n)
			}
		}
		if tries > 400 {
			t.Errorf("500 changes led to %d syncs, want far fewer: waiting duplicates must be merged", tries)
		}
	})
}

func TestShutDown(t *testing.T) {
	bubble(t, time.Second, time.Minute, func(t *testing.T, q *Queue) {
		var mu sync.Mutex
		var got []string
		q.Add("x")
		q.Get()
		q.Retry("x")
		q.Done("x")
		q.Add("a")
		q.Add("b")
		q.ShutDown()
		func() {
			defer func() {
				if v := recover(); v != nil {
					t.Errorf("Add or Retry after ShutDown panics: %v", v)
				}
			}()
			q.Add("late")
			q.Retry("late")
		}()
		for range 3 {
			go func() {
				for {
					k, ok := q.Get()
					if !ok {
						return
					}
					mu.Lock()
					got = append(got, k)
					mu.Unlock()
					q.Done(k)
				}
			}()
		}
		time.Sleep(time.Hour)
		mu.Lock()
		defer mu.Unlock()
		slices.Sort(got)
		if !slices.Equal(got, []string{"a", "b"}) {
			t.Errorf("after ShutDown the workers got %q, want the two waiting keys a and b", got)
		}
	})
}

func TestShutDownWakesEverybody(t *testing.T) {
	bubble(t, time.Second, time.Minute, func(t *testing.T, q *Queue) {
		var wg sync.WaitGroup
		for range 5 {
			wg.Go(func() {
				if k, ok := q.Get(); ok || k != "" {
					t.Errorf("Get = %q, %v after ShutDown, want \\"\\", false", k, ok)
				}
			})
		}
		synctest.Wait()
		q.ShutDown()
		wg.Wait()
	})
}
` },
  solution: { "queue.go": `package kata

import (
	"sync"
	"time"
)

// Queue hands out keys to the workers of a controller.
type Queue struct {
	base, max time.Duration

	mu         sync.Mutex
	wake       *sync.Cond
	waiting    []string        // in order; every key in it is dirty and not processing
	dirty      map[string]bool // needs work
	processing map[string]bool // a worker has it
	delay      map[string]time.Duration
	down       bool
}

func New(base, max time.Duration) *Queue {
	q := &Queue{base: base, max: max, dirty: map[string]bool{}, processing: map[string]bool{}, delay: map[string]time.Duration{}}
	q.wake = sync.NewCond(&q.mu)
	return q
}

// Add says that key needs work.
func (q *Queue) Add(key string) {
	q.mu.Lock()
	defer q.mu.Unlock()
	if q.down || q.dirty[key] {
		return
	}
	q.dirty[key] = true
	if !q.processing[key] {
		q.push(key)
	}
}

func (q *Queue) push(key string) {
	q.waiting = append(q.waiting, key)
	q.wake.Signal()
}

// Retry adds key again after its backoff.
func (q *Queue) Retry(key string) {
	q.mu.Lock()
	defer q.mu.Unlock()
	if q.down {
		return
	}
	d := q.delay[key]
	if d == 0 {
		d = q.base
	}
	d = min(d, q.max)
	q.delay[key] = min(2*d, q.max) // stops growing at max, so it can't overflow
	time.AfterFunc(d, func() { q.Add(key) })
}

// Forget ends the backoff of key: the work has succeeded.
func (q *Queue) Forget(key string) {
	q.mu.Lock()
	defer q.mu.Unlock()
	delete(q.delay, key)
}

// Get waits for the next key. ok is false after ShutDown, when nothing is left.
func (q *Queue) Get() (key string, ok bool) {
	q.mu.Lock()
	defer q.mu.Unlock()
	for len(q.waiting) == 0 && !q.down {
		q.wake.Wait()
	}
	if len(q.waiting) == 0 {
		return "", false
	}
	key, q.waiting = q.waiting[0], q.waiting[1:]
	delete(q.dirty, key) // from now on, a new Add means new work
	q.processing[key] = true
	return key, true
}

// Done says that the worker has finished with key. Every Get needs one.
func (q *Queue) Done(key string) {
	q.mu.Lock()
	defer q.mu.Unlock()
	delete(q.processing, key)
	if q.dirty[key] {
		q.push(key)
	}
}

func (q *Queue) ShutDown() {
	q.mu.Lock()
	defer q.mu.Unlock()
	q.down = true
	q.wake.Broadcast()
}
` },
  hints: [
    { en: `Three structures under one mutex: an ordered slice of waiting keys, the set <code>dirty</code> and the set <code>processing</code>. A key in <code>processing</code> never enters the slice.`, he: `שלושה מבנים תחת mutex אחד: slice מסודר של מפתחות שמחכים, הקבוצה <code>dirty</code> והקבוצה <code>processing</code>. מפתח שנמצא ב-<code>processing</code> אף פעם לא נכנס ל-slice.` },
    { en: `<code>Get</code> removes the key from <code>dirty</code> when it hands it out, <b>before</b> the work. So a change that comes in during the work marks it dirty again, and <code>Done</code> puts it back.`, he: `המתודה <code>Get</code> מוציאה את המפתח מ-<code>dirty</code> כשהיא מוסרת אותו, <b>לפני</b> העבודה. לכן שינוי שמגיע תוך כדי העבודה מסמן אותו שוב, ו-<code>Done</code> מחזירה אותו לתור.` },
    { en: `Keep the next delay per key: <code>delay[key] = min(2*d, max)</code>. Computing <code>base &lt;&lt; failures</code> overflows after enough failures and gives zero or a negative delay. <code>Retry</code> is <code>time.AfterFunc(d, func() { q.Add(key) })</code>.`, he: `שמור לכל מפתח את ההשהיה הבאה: <code>delay[key] = min(2*d, max)</code>. החישוב <code>base &lt;&lt; failures</code> גולש אחרי מספיק כישלונות ונותן השהיה אפס או שלילית. המתודה <code>Retry</code> היא <code>time.AfterFunc(d, func() { q.Add(key) })</code>.` }
  ],
  after: {
    en: `<ul><li>This is the design of <code>k8s.io/client-go/util/workqueue</code>, which controller-runtime uses. The default backoff there starts at 5 ms and ends at 1000 s, about 16 minutes. That is why a fixed object sometimes "does nothing" for a while.</li><li>In controller-runtime, returning an error means <code>Retry</code>, and success means <code>Forget</code>. For "check again in a minute" return <code>RequeueAfter</code>: it is not a failure and doesn't grow.</li><li>A forgotten <code>Forget</code> is a quiet bug. Every later failure of that object starts with a long delay, and the map of delays grows for ever.</li><li>After a restart the queue is empty, and that is fine: the first list adds every object again. For this, the work must be idempotent and depend on the state, not on the event.</li></ul>`,
    he: `<ul><li>זה המבנה של <code>k8s.io/client-go/util/workqueue</code>, שגם controller-runtime משתמש בו. ה-backoff שם מתחיל כברירת מחדל ב-5 ms ומגיע עד 1000 שניות, בערך 16 דקות. בגלל זה אובייקט שכבר תוקן לפעמים "לא עושה כלום" זמן מה.</li><li>ב-controller-runtime החזרת שגיאה פירושה <code>Retry</code>, והצלחה פירושה <code>Forget</code>. בשביל "תבדוק שוב בעוד דקה" החזר <code>RequeueAfter</code>: זה לא כישלון, וההשהיה לא גדלה.</li><li>שכחה של <code>Forget</code> היא באג שקט. כל כישלון עתידי של האובייקט מתחיל עם השהיה ארוכה, וה-map של ההשהיות גדל לנצח.</li><li>אחרי restart התור ריק, וזה בסדר: ה-list הראשון מוסיף שוב את כל האובייקטים. בשביל זה העבודה חייבת להיות idempotent ולהסתמך על המצב, לא על האירוע.</li></ul>`
  }
}
);
