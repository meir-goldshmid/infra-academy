/* Programming Languages track: Go "basic+". Build, test, ship and debug a real Go service (modules, net/http, slog, tests, static builds, containers, pprof). */
window.INFRA = window.INFRA || { lessons: [], glossary: [], scenarios: [] };
(function () {
const b = (en, he) => ({ en, he });
const pre = (s) => "<pre>" + s.trim().replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;") + "</pre>";
const sec = (hEn, hHe, en, he) => ({ h: b(hEn, hHe), body: b(en, he) });

const GO_MOD = pre(`
$ go mod init github.com/example/inventory
$ go get github.com/google/uuid@v1.6.0   # add or move one dependency to a version
$ go mod tidy                             # add what is imported, drop what is not
$ cat go.mod
module github.com/example/inventory

go 1.25.0                                 // minimum Go version, also turns on new behaviour

require github.com/google/uuid v1.6.0

// temporary: use a local fork until the fix is released
replace github.com/google/uuid => ../uuid-fork

# a typical service layout
inventory/
  go.mod  go.sum
  cmd/inventory/main.go        // package main: read config, wire things, start
  internal/api/handlers.go     // HTTP handlers
  internal/store/store.go      // only this module can import internal/...`);

const GO_HTTP = pre(`
type Item struct {
	ID   string \`json:"id"\`
	Name string \`json:"name"\`
}

func newMux(st Store) *http.ServeMux {
	mux := http.NewServeMux()
	mux.HandleFunc("GET /items/{id}", func(w http.ResponseWriter, r *http.Request) {
		item, err := st.Get(r.Context(), r.PathValue("id"))
		if errors.Is(err, ErrNotFound) {
			http.Error(w, "not found", http.StatusNotFound)
			return
		}
		w.Header().Set("Content-Type", "application/json")
		json.NewEncoder(w).Encode(item)
	})
	mux.HandleFunc("POST /items", func(w http.ResponseWriter, r *http.Request) {
		r.Body = http.MaxBytesReader(w, r.Body, 1<<20) // refuse bodies over 1 MiB
		var in Item
		if err := json.NewDecoder(r.Body).Decode(&in); err != nil {
			http.Error(w, "bad json", http.StatusBadRequest)
			return
		}
		// ... save, then 201
	})
	mux.HandleFunc("GET /healthz", func(w http.ResponseWriter, _ *http.Request) { w.Write([]byte("ok")) })
	return mux
}`);

const GO_SHUT = pre(`
func main() {
	ctx, stop := signal.NotifyContext(context.Background(), os.Interrupt, syscall.SIGTERM)
	defer stop()

	srv := &http.Server{
		Addr:              ":8080",
		Handler:           newMux(st),
		ReadHeaderTimeout: 5 * time.Second,   // the zero value means "wait forever"
		ReadTimeout:       10 * time.Second,
		WriteTimeout:      30 * time.Second,
		IdleTimeout:       120 * time.Second,
	}
	go func() {
		if err := srv.ListenAndServe(); err != nil && !errors.Is(err, http.ErrServerClosed) {
			slog.Error("listen failed", "err", err)
			os.Exit(1)
		}
	}()

	<-ctx.Done() // SIGTERM from Kubernetes
	shutCtx, cancel := context.WithTimeout(context.Background(), 20*time.Second) // below terminationGracePeriodSeconds (30s)
	defer cancel()
	if err := srv.Shutdown(shutCtx); err != nil { // stop accepting, wait for in-flight requests
		slog.Error("shutdown", "err", err)
	}
}`);

const GO_SLOG = pre(`
var version = "dev" // overwritten at build time with -ldflags -X

var (
	addr  = flag.String("addr", envOr("ADDR", ":8080"), "listen address")
	debug = flag.Bool("debug", os.Getenv("DEBUG") == "1", "debug logs")
)

func envOr(key, def string) string {
	if v, ok := os.LookupEnv(key); ok {
		return v
	}
	return def
}

func main() {
	flag.Parse() // a flag beats the env var, the env var beats the default
	level := slog.LevelInfo
	if *debug {
		level = slog.LevelDebug
	}
	log := slog.New(slog.NewJSONHandler(os.Stdout, &slog.HandlerOptions{Level: level})).
		With("service", "inventory", "version", version)
	slog.SetDefault(log)
	log.Info("listening", "addr", *addr)
}
// {"time":"2026-12-21T10:04:05.123Z","level":"INFO","msg":"listening","service":"inventory","version":"v1.4.0","addr":":8080"}`);

const GO_GEN = pre(`
// [T, U any] is a list of type parameters; the caller's types fill them in
func Map[T, U any](in []T, f func(T) U) []U {
	out := make([]U, 0, len(in))
	for _, v := range in {
		out = append(out, f(v))
	}
	return out
}

type Number interface{ ~int | ~int64 | ~float64 } // ~int: int or any type built on int

func Sum[N Number](xs []N) N {
	var s N
	for _, x := range xs {
		s += x
	}
	return s
}

names := Map(pods, func(p Pod) string { return p.Name }) // T=Pod, U=string are inferred
slices.Sort(names)                    // generic helpers in the standard library
ok := slices.Contains(names, "api")
replicas := ptr.To[int32](3)          // k8s.io/utils/ptr: a *int32 for a Deployment spec`);

const GO_TEST = pre(`
func TestParseQuantity(t *testing.T) {
	tests := []struct {
		name    string
		in      string
		want    int64
		wantErr bool
	}{
		{"millicores", "250m", 250, false},
		{"cores", "2", 2000, false},
		{"garbage", "two", 0, true},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			got, err := ParseQuantity(tt.in)
			if (err != nil) != tt.wantErr {
				t.Fatalf("err = %v, wantErr %v", err, tt.wantErr)
			}
			if got != tt.want {
				t.Errorf("ParseQuantity(%q) = %d, want %d", tt.in, got, tt.want)
			}
		})
	}
}

func TestGetItem(t *testing.T) {
	srv := httptest.NewServer(newMux(fakeStore{"42": {ID: "42", Name: "disk"}}))
	defer srv.Close()
	res, err := http.Get(srv.URL + "/items/42") // a real HTTP call to a local port
	if err != nil {
		t.Fatal(err)
	}
	defer res.Body.Close()
	if res.StatusCode != http.StatusOK {
		t.Fatalf("status = %d, want 200", res.StatusCode)
	}
}

func BenchmarkParseQuantity(b *testing.B) {
	for b.Loop() { // Go 1.24+. Older code: for i := 0; i < b.N; i++
		ParseQuantity("250m")
	}
}`);

const GO_TEST_RUN = pre(`
$ go test -race -cover ./...
ok   github.com/example/inventory/internal/api     1.204s  coverage: 81.3% of statements
ok   github.com/example/inventory/internal/store   0.311s  coverage: 74.0% of statements

$ go test -run 'TestParseQuantity/garbage' -v ./internal/...   # one sub-test
$ go test -bench=Parse -benchmem ./internal/quantity
BenchmarkParseQuantity-8   41235610   28.9 ns/op   0 B/op   0 allocs/op

$ go vet ./...            # ships with Go: printf args, copied locks, misplaced wg.Add (1.25)...
$ staticcheck ./...       # or: golangci-lint run (runs staticcheck, errcheck and many more)`);

const GO_BUILD = pre(`
$ CGO_ENABLED=0 GOOS=linux GOARCH=arm64 go build -trimpath \\
    -ldflags "-s -w -X main.version=$(git describe --tags)" \\
    -o bin/inventory ./cmd/inventory
$ file bin/inventory
bin/inventory: ELF 64-bit LSB executable, ARM aarch64, version 1 (SYSV), statically linked, stripped
$ go version -m bin/inventory | head -4   # Go version, module, deps and git commit are inside`);

const GO_DOCKER = pre(`
# syntax=docker/dockerfile:1
FROM --platform=$BUILDPLATFORM golang:1.27 AS build
WORKDIR /src
COPY go.mod go.sum ./
RUN go mod download                  # cached layer while dependencies do not change
COPY . .
ARG TARGETOS TARGETARCH VERSION=dev
RUN --mount=type=cache,target=/root/.cache/go-build \\
    CGO_ENABLED=0 GOOS=$TARGETOS GOARCH=$TARGETARCH \\
    go build -trimpath -ldflags "-s -w -X main.version=$VERSION" -o /out/inventory ./cmd/inventory

# CA certs, tzdata and a nonroot user; no shell, no package manager
FROM gcr.io/distroless/static-debian13:nonroot
COPY --from=build /out/inventory /inventory
# exec form: the binary is PID 1 and gets SIGTERM directly
ENTRYPOINT ["/inventory"]`);

const GO_K8S = pre(`
resources:
  requests: { cpu: "500m", memory: "512Mi" }
  limits:   { cpu: "2",    memory: "512Mi" }
env:
- name: GOMEMLIMIT
  value: "460MiB"            # ~90% of the memory limit: GC works harder before the OOM kill
# Go 1.25+ (go.mod says go 1.25): GOMAXPROCS = 2 from the CPU limit, nothing to set.
# Go 1.24 and older: the runtime sees every CPU of the node, so pass the limit in:
- name: GOMAXPROCS
  valueFrom:
    resourceFieldRef: { resource: limits.cpu, divisor: "1" }   # rounds up: 2`);

const GO_PPROF = pre(`
import _ "net/http/pprof" // registers /debug/pprof/* on http.DefaultServeMux

// in main(): a separate admin listener on localhost, never the public mux
go func() { slog.Info("pprof stopped", "err", http.ListenAndServe("localhost:6060", nil)) }()

$ kubectl port-forward deploy/inventory 6060
$ go tool pprof -http=:8081 'http://localhost:6060/debug/pprof/profile?seconds=30'   # CPU, flame graph
$ go tool pprof -top http://localhost:6060/debug/pprof/heap                         # who holds memory now
$ curl -s 'localhost:6060/debug/pprof/goroutine?debug=1' | head -4
goroutine profile: total 18342
18201 @ 0x43e2ce 0x44f1a5 0x6a1f4c 0x471e21
#	0x6a1f4c	github.com/example/inventory/internal/api.(*Client).watch+0x8c	internal/api/watch.go:57

$ GODEBUG=gctrace=1 ./inventory 2>&1 | grep '^gc'
gc 14 @2.104s 2%: 0.031+1.2+0.018 ms clock, 0.25+0.40/2.1/0+0.15 ms cpu, 38->39->20 MB, 40 MB goal, 0 MB stacks, 0 MB globals, 8 P`);

const GO_PANIC = pre(`
panic: runtime error: invalid memory address or nil pointer dereference
[signal SIGSEGV: segmentation violation code=0x1 addr=0x10 pc=0x6a2b31]

goroutine 412 [running]:
github.com/example/inventory/internal/api.(*Worker).sync(0x0, {0x7f1c20, 0xc0003a6000})
	github.com/example/inventory/internal/api/worker.go:48 +0x51
github.com/example/inventory/internal/api.(*Worker).Run.func1()
	github.com/example/inventory/internal/api/worker.go:31 +0x2c
created by github.com/example/inventory/internal/api.(*Worker).Run in goroutine 1
	github.com/example/inventory/internal/api/worker.go:29 +0x9e
exit status 2`);

INFRA.lessons.push({
  id: "lang-go-hands-on", track: "languages", order: 11, icon: "🐹", level: 2, minutes: 18, tags: ["golang"],
  title: b("A Real Go Service: Build, Test, Ship, Debug", "שירות Go אמיתי: לבנות, לבדוק, לשלוח ולדבג"),
  tldr: b("A production Go service is mostly the standard library: go.mod for dependencies, net/http with Go 1.22 routes and real timeouts, slog for JSON logs, table-driven tests with -race, one static binary in a distroless image, GOMEMLIMIT in the pod, and pprof when something goes wrong.",
          "שירות Go ב-production בנוי בעיקר מהספרייה הסטנדרטית: go.mod לתלויות, net/http עם הנתיבים של Go 1.22 ועם timeouts אמיתיים, slog ללוגים ב-JSON, טסטים מבוססי טבלה עם -race, קובץ הרצה סטטי אחד בתוך image של distroless, הגדרת GOMEMLIMIT ב-Pod, ו-pprof כשמשהו משתבש."),
  intro: b(
    `<p>You can already read Go, and today you get a task of your own: build <code>inventory</code>, a small HTTP service that will run in Kubernetes. The handler takes ten minutes. Then the questions start. Where do the files go? What happens to open requests during a deploy? How small can the image be? And who will find the memory leak at 3 a.m.?</p>
<p>We'll follow this one service from an empty folder to production. By the end you'll be able to lay out a module, serve HTTP with real timeouts and a clean shutdown, test it, ship it as one static file, and find out what a live process is doing. Almost all of it comes with Go itself.</p>`,
    `<p>אתה כבר יודע לקרוא Go, והיום קיבלת משימה משלך: לבנות את <code>inventory</code>, שירות HTTP קטן שירוץ ב-Kubernetes. ה-handler לוקח עשר דקות, ואז מתחילות השאלות. איפה שמים את הקבצים? מה קורה לבקשות פתוחות בזמן deploy? כמה קטן יכול להיות ה-image? ומי ימצא את דליפת הזיכרון בשלוש בלילה?</p>
<p>נלווה את השירות הזה מתיקייה ריקה ועד production. בסוף תדע לסדר מודול, להגיש HTTP עם timeouts אמיתיים וכיבוי מסודר, לבדוק את הקוד, לשלוח אותו כקובץ סטטי אחד, ולברר מה עושה תהליך חי. כמעט הכול מגיע יחד עם Go עצמה.</p>`),
  analogy: b("Go gives you a well-stocked toolbox instead of a hardware store. You don't shop for a web framework, a logger, a test runner and a profiler: they are already in the box, they all fit the same handle, and what you build comes out as one solid part you can bolt anywhere.",
             "Go נותנת לך ארגז כלים מאובזר במקום חנות לחומרי בניין. לא צריך לחפש framework ל-web, ספריית לוגים, מריץ טסטים ו-profiler: הכול כבר בארגז, הכול מתאים לאותה ידית, ומה שבנית יוצא כחלק אחד מוצק שאפשר להבריג בכל מקום."),
  sections: [
    sec("An empty folder becomes a module", "מתיקייה ריקה למודול",
      `<p>Go code lives in a <strong>module</strong>: a folder with a file called <code>go.mod</code>. The file records the module's import path, the minimum Go version and the exact version of every dependency. Here are the three commands that create and maintain it, the file they produce, and the folders of a typical service:</p>${GO_MOD}<p>A second file, <code>go.sum</code>, holds a hash of each dependency, so if someone moves a tag upstream, the build fails instead of quietly using other code. Commit both files. Run <code>go mod tidy</code> after every change of imports, and run it in CI too: if <code>git diff</code> isn't empty afterwards, fail the build.</p><p>Versions are semver tags. From v2 on, the major version is part of the import path (<code>.../v5</code>), so v1 and v5 can live side by side in one program. The <code>replace</code> line in the sample is for local work only. When someone imports your module, Go ignores it, so don't release with it.</p><p>The folders follow a convention: one folder per binary under <code>cmd/</code>, and the rest under <code>internal/</code>. The second name is more than a convention. The compiler blocks other modules from importing <code>internal/</code>, so you can change that code freely.</p><p>Two settings matter in a company network. <code>GOPRIVATE=github.com/yourorg/*</code> makes Go skip the public proxy and checksum database for your private repos. <code>go mod vendor</code> copies all dependencies into <code>vendor/</code>, and the build then uses them automatically, which helps when the build machine has no internet.</p><blockquote>💡 Since Go 1.21 the <code>go</code> line is a hard minimum, and a <code>toolchain</code> line can make an older <code>go</code> command download the right version. Since Go 1.24, a <code>tool</code> line tracks dev tools such as linters and generators: add one with <code>go get -tool</code>, run it with <code>go tool &lt;name&gt;</code>.</blockquote><p>The folders are ready. Which web framework do we install?</p>`,
      `<p>קוד Go חי בתוך <strong>מודול</strong>: תיקייה עם קובץ בשם <code>go.mod</code>. בקובץ רשומים ה-import path של המודול, גרסת Go המינימלית והגרסה המדויקת של כל תלות. הנה שלוש הפקודות שיוצרות ומתחזקות אותו, הקובץ שיוצא מהן, והתיקיות של שירות טיפוסי:</p>${GO_MOD}<p>קובץ שני, <code>go.sum</code>, שומר hash של כל תלות. אם מישהו מזיז tag במקור, ה-build נכשל ולא משתמש בשקט בקוד אחר. עושים commit לשני הקבצים. את <code>go mod tidy</code> מריצים אחרי כל שינוי ב-imports, וגם ב-CI: אם אחריו <code>git diff</code> לא ריק, מכשילים את ה-build.</p><p>הגרסאות הן tags של semver. מגרסה 2 והלאה, ה-major הוא חלק מה-import path (<code>.../v5</code>), ולכן v1 ו-v5 יכולות לחיות זו לצד זו באותה תוכנית. השורה <code>replace</code> שבדוגמה מיועדת רק לעבודה מקומית. כשמישהו מייבא את המודול שלך, Go מתעלמת ממנה, אז לא משחררים גרסה איתה.</p><p>התיקיות מסודרות לפי מוסכמה: תיקייה לכל binary תחת <code>cmd/</code>, וכל השאר תחת <code>internal/</code>. השם השני הוא יותר ממוסכמה. הקומפיילר לא נותן למודולים אחרים לייבא את <code>internal/</code>, ולכן אפשר לשנות את הקוד הזה בחופשיות.</p><p>שתי הגדרות חשובות ברשת של חברה. עם <code>GOPRIVATE=github.com/yourorg/*</code>, הפקודה מדלגת על ה-proxy הציבורי ועל מסד ה-checksums עבור הריפואים הפרטיים שלך. הפקודה <code>go mod vendor</code> מעתיקה את כל התלויות לתיקייה <code>vendor/</code>, ומשם ה-build לוקח אותן אוטומטית. זה עוזר כשלמכונת ה-build אין אינטרנט.</p><blockquote>💡 מאז Go 1.21 השורה <code>go</code> היא מינימום מחייב, ושורת <code>toolchain</code> יכולה לגרום לפקודת <code>go</code> ישנה להוריד את הגרסה הנכונה. מאז Go 1.24 שורת <code>tool</code> עוקבת אחרי כלי פיתוח כמו linters ו-generators: מוסיפים כלי עם <code>go get -tool</code> ומריצים אותו עם <code>go tool &lt;name&gt;</code>.</blockquote><p>התיקיות מוכנות. איזה framework ל-web נתקין?</p>`),
    sec("Serving HTTP, and stopping without dropping requests", "להגיש HTTP, ולהיכבות בלי להפיל בקשות",
      `<p>Probably none. Since Go 1.22, <code>http.ServeMux</code> from the standard library understands methods and wildcards in the path, so most services no longer need a router library. Look at the strings passed to <code>HandleFunc</code>:</p>${GO_HTTP}<p><code>"GET /items/{id}"</code> matches only GET (and HEAD), and <code>r.PathValue("id")</code> reads that part of the path. If you registered only GET for a path, a POST to it gets <strong>405</strong> with an <code>Allow</code> header, without a line of your code. <code>{path...}</code> takes the rest of the path.</p><p>When two patterns match, the more specific one wins, and <code>"/"</code> catches whatever nothing else matched. One surprise: this behaviour follows the <code>go</code> line in go.mod, so a module still on 1.21 gets the old rules.</p><p>Now the part people skip: timeouts and shutdown. In the next sample, look at the four timeouts and at what happens after <code>&lt;-ctx.Done()</code>:</p>${GO_SHUT}<p>Why not the short <code>http.ListenAndServe(":8080", mux)</code>? Because it builds a server with <strong>no timeouts</strong>, and one slow client that holds many connections open can exhaust it.</p><p>The second half handles a deploy. Kubernetes sends SIGTERM, and <code>signal.NotifyContext</code> (Go 1.16) turns it into a cancelled context, so <code>main</code> moves on. <code>Shutdown</code> closes the listeners, waits for the requests in progress and returns. Its timeout must be shorter than the pod's <code>terminationGracePeriodSeconds</code> (30s by default), or the kubelet sends SIGKILL in the middle.</p><blockquote>⚠️ The same trap waits on the client side: <code>http.Get</code> uses <code>http.DefaultClient</code>, which has no timeout. Use <code>&amp;http.Client{Timeout: 10 * time.Second}</code> or a request context with a deadline, and always <code>defer res.Body.Close()</code>.</blockquote><p>The service answers and stops cleanly. While it runs, how will you know what it's doing?</p>`,
      `<p>כנראה שאף אחד. מאז Go 1.22, ה-<code>http.ServeMux</code> של הספרייה הסטנדרטית מבין methods ו-wildcards בנתיב, ולכן רוב השירותים כבר לא צריכים ספריית router. הסתכל על המחרוזות שמועברות ל-<code>HandleFunc</code>:</p>${GO_HTTP}<p>התבנית <code>"GET /items/{id}"</code> תופסת רק GET (וגם HEAD), ו-<code>r.PathValue("id")</code> קורא את החלק הזה של הנתיב. אם רשמת לנתיב מסוים רק GET, בקשת POST אליו מקבלת <strong>405</strong> עם header של <code>Allow</code>, בלי שכתבת שורה. התבנית <code>{path...}</code> לוקחת את כל שאר הנתיב.</p><p>כששתי תבניות מתאימות, המפורטת יותר מנצחת, ו-<code>"/"</code> תופסת כל מה ששום תבנית אחרת לא תפסה. הפתעה אחת: ההתנהגות הזאת תלויה בשורה <code>go</code> שב-go.mod, ומודול שעדיין על 1.21 מקבל את הכללים הישנים.</p><p>עכשיו החלק שאנשים מדלגים עליו: timeouts וכיבוי. בדוגמה הבאה הסתכל על ארבעת ה-timeouts, ועל מה שקורה אחרי <code>&lt;-ctx.Done()</code>:</p>${GO_SHUT}<p>למה לא להסתפק ב-<code>http.ListenAndServe(":8080", mux)</code> הקצר? כי הוא בונה שרת <strong>בלי שום timeout</strong>, ולקוח איטי אחד שמחזיק הרבה חיבורים פתוחים יכול לגמור לו את המשאבים.</p><p>החצי השני מטפל ב-deploy. מ-Kubernetes מגיע SIGTERM, והפונקציה <code>signal.NotifyContext</code> (מאז Go 1.16) הופכת אותו ל-context מבוטל, וכך <code>main</code> ממשיכה הלאה. המתודה <code>Shutdown</code> סוגרת את ה-listeners, מחכה לבקשות שבאמצע וחוזרת. ה-timeout שלה חייב להיות קצר מ-<code>terminationGracePeriodSeconds</code> של ה-Pod (ברירת המחדל היא 30 שניות), אחרת ה-kubelet ישלח SIGKILL באמצע.</p><blockquote>⚠️ אותה מלכודת מחכה בצד הלקוח: <code>http.Get</code> משתמש ב-<code>http.DefaultClient</code>, ולו אין timeout. השתמש ב-<code>&amp;http.Client{Timeout: 10 * time.Second}</code> או ב-context עם deadline, ותמיד כתוב <code>defer res.Body.Close()</code>.</blockquote><p>השירות עונה ונכבה בצורה מסודרת. איך תדע מה הוא עושה בזמן שהוא רץ?</p>`),
    sec("Logs you can search, config in one place, and reading generics", "לוגים שאפשר לחפש בהם, קונפיגורציה במקום אחד וקריאת generics",
      `<p>From its logs. The standard structured logger is <code>log/slog</code> (Go 1.21): it writes key-value pairs with a level, and its JSON handler produces lines that Loki, Elasticsearch or CloudWatch can index without regexes. The sample also shows how the service reads its configuration. The last line is what it prints:</p>${GO_SLOG}<p><code>With(...)</code> attached <code>service</code> and <code>version</code> once, and they appear on every line from then on. Later, <code>log.With(...)</code> can add a request id in the same way. Pass pairs such as <code>"id", id</code>, not a formatted string like <code>fmt.Sprintf("id=%s", id)</code>, because you want fields that you can search by.</p><p>The configuration follows a simple rule: flags for humans, env vars for Kubernetes, and one place that reads both at startup and passes plain values down. If a required value is missing, fail right there and not on the first request.</p><p>Sooner or later you'll also meet square brackets in Go code. These are <strong>generics</strong> (Go 1.18), and you mostly need to <em>read</em> them, in libraries and in the standard library. Look at what stands inside the brackets:</p>${GO_GEN}<p>Read <code>[T any]</code> as "for any type T". A constraint such as <code>Number</code> lists the allowed types, and <code>comparable</code> allows <code>==</code>. The compiler usually infers <code>T</code> from the arguments, so the calls at the bottom look like ordinary ones. Go 1.21 added the generic packages <code>slices</code> and <code>maps</code> and the built-in <code>min</code> and <code>max</code>.</p><p>That's enough code to be worth testing.</p>`,
      `<p>מהלוגים שלו. ה-logger המובנה הסטנדרטי הוא <code>log/slog</code> (מאז Go 1.21): הוא כותב זוגות של מפתח וערך עם רמה, וה-handler של JSON מייצר שורות ש-Loki, Elasticsearch או CloudWatch יודעים לאנדקס בלי regex. הדוגמה מראה גם איך השירות קורא את הקונפיגורציה שלו. השורה האחרונה היא מה שהוא מדפיס:</p>${GO_SLOG}<p>הקריאה <code>With(...)</code> הצמידה את <code>service</code> ואת <code>version</code> פעם אחת, ומאותו רגע הם מופיעים בכל שורה. בהמשך אפשר להוסיף באותה דרך גם מזהה בקשה, עם <code>log.With(...)</code>. מעבירים זוגות כמו <code>"id", id</code> ולא מחרוזת מפורמטת כמו <code>fmt.Sprintf("id=%s", id)</code>, כי אנחנו רוצים שדות שאפשר לחפש לפיהם.</p><p>הקונפיגורציה עובדת לפי כלל פשוט: flags לבני אדם, משתני סביבה ל-Kubernetes, ומקום אחד שקורא את שניהם בעלייה ומעביר הלאה ערכים רגילים. אם חסר ערך חובה, נכשלים כבר שם ולא בבקשה הראשונה.</p><p>במוקדם או במאוחר תפגוש בקוד Go גם סוגריים מרובעים. אלה <strong>generics</strong> (מאז Go 1.18), ובעיקר צריך לדעת <em>לקרוא</em> אותם, בספריות ובספרייה הסטנדרטית. הסתכל מה כתוב בתוך הסוגריים:</p>${GO_GEN}<p>את <code>[T any]</code> קוראים "לכל טיפוס T". אילוץ (constraint) כמו <code>Number</code> מונה את הטיפוסים המותרים, ו-<code>comparable</code> מתיר <code>==</code>. בדרך כלל הקומפיילר מסיק את <code>T</code> מהארגומנטים, ולכן הקריאות שבתחתית נראות רגילות לגמרי. ב-Go 1.21 נוספו החבילות הגנריות <code>slices</code> ו-<code>maps</code> והפונקציות המובנות <code>min</code> ו-<code>max</code>.</p><p>יש לנו כבר מספיק קוד שכדאי לבדוק.</p>`),
    sec("Tests as a table, and tools that read your code", "טסטים בטבלה, וכלים שקוראים את הקוד שלך",
      `<p>Go tests usually look like a table. Each row is a case, <code>t.Run</code> gives it a name, and a new case costs one line. The second test in the sample calls our <code>newMux</code> through <code>httptest</code>, which starts a real HTTP server on a local port. The third function is a benchmark:</p>${GO_TEST}<p>If the <code>garbage</code> row fails, the output names that row, and you can run it alone. Here are the commands you'll use every day, with their output:</p>${GO_TEST_RUN}<p><strong><code>-race</code></strong> watches every memory access and fails when it actually sees a data race. It costs about 2-20x CPU and 5-10x memory, so it belongs in CI and not in production. <strong><code>-benchmem</code></strong> adds the last two columns of the benchmark, bytes and allocations per call. In hot code the allocations are often the real cost, not the calculation.</p><p>When even a local port is too much, use <strong><code>httptest.NewRecorder()</code></strong>: call <code>mux.ServeHTTP(rec, req)</code> and check <code>rec.Code</code> and <code>rec.Body</code>.</p><p>The last two commands find bugs without running the code. <strong><code>go vet</code></strong> comes with Go, and <code>go test</code> runs part of it by itself. <strong>staticcheck</strong> adds more bug patterns and deprecated APIs. <strong>golangci-lint</strong> runs both, plus dozens more, from one config file. Put one of them in CI.</p><p>The tests pass on your laptop. The cluster, though, runs Linux on arm64.</p>`,
      `<p>טסטים ב-Go נראים בדרך כלל כמו טבלה. כל שורה היא מקרה, <code>t.Run</code> נותן לו שם, ומקרה חדש עולה שורה אחת. הטסט השני בדוגמה קורא ל-<code>newMux</code> שלנו דרך <code>httptest</code>, שמעלה שרת HTTP אמיתי על port מקומי. הפונקציה השלישית היא מדידת ביצועים (benchmark):</p>${GO_TEST}<p>אם השורה <code>garbage</code> נכשלת, הפלט נוקב בשם שלה, ואפשר להריץ רק אותה. אלה הפקודות שתשתמש בהן כל יום, עם הפלט שלהן:</p>${GO_TEST_RUN}<p><strong>הדגל <code>-race</code></strong> עוקב אחרי כל גישה לזיכרון, ונכשל כשהוא באמת רואה data race. המחיר הוא פי 2 עד 20 ב-CPU ופי 5 עד 10 בזיכרון, ולכן מקומו ב-CI ולא ב-production. <strong>הדגל <code>-benchmem</code></strong> מוסיף את שתי העמודות האחרונות של ה-benchmark: בתים והקצאות לכל קריאה. בקוד חם ההקצאות הן לא פעם המחיר האמיתי, ולא החישוב.</p><p>כשאפילו port מקומי הוא יותר מדי, יש את <strong><code>httptest.NewRecorder()</code></strong>: קוראים ל-<code>mux.ServeHTTP(rec, req)</code> ובודקים את <code>rec.Code</code> ואת <code>rec.Body</code>.</p><p>שתי הפקודות האחרונות מוצאות באגים בלי להריץ את הקוד. <strong>הכלי <code>go vet</code></strong> מגיע עם Go, ו-<code>go test</code> מריץ חלק ממנו בעצמו. <strong>הכלי staticcheck</strong> מוסיף עוד דפוסי באגים ו-APIs שיצאו משימוש. <strong>הכלי golangci-lint</strong> מריץ את שניהם ועוד עשרות, מקובץ הגדרות אחד. שים אחד מהם ב-CI.</p><p>הטסטים עוברים על המחשב שלך. אבל ה-cluster מריץ לינוקס על arm64.</p>`),
    sec("One static file in a tiny image", "קובץ סטטי אחד ב-image זעיר",
      `<p>That's no obstacle. Go cross-compiles out of the box: set <code>GOOS</code> and <code>GOARCH</code>, and a Mac or a Windows laptop produces a Linux arm64 binary. Look for the words "statically linked" in the output:</p>${GO_BUILD}<p>Each flag has a job. <strong><code>CGO_ENABLED=0</code></strong> means no C code and no libc, so the file runs even in an image with nothing else in it. The <code>net</code> and <code>os/user</code> packages switch to their pure-Go versions. (cgo is already off by default when you cross-compile.) <strong><code>-s -w</code></strong> drops the symbol table and the DWARF debug info, often 25-30% of the size, and panic stack traces still show function names and lines. <strong><code>-trimpath</code></strong> removes your local paths, so the build is reproducible.</p><p><strong><code>-X main.version=...</code></strong> fills in the <code>version</code> that our logger prints. It sets a package-level <code>string</code> <em>variable</em> at link time. On a <code>const</code>, or with a wrong package path, it silently does nothing.</p><p>Now the image. Notice that there are two <code>FROM</code> lines, and that only one file moves from the first stage to the second:</p>${GO_DOCKER}<p>The build stage holds the whole toolchain (~800 MB). The final image is the binary plus ~2 MB. <code>--platform=$BUILDPLATFORM</code> runs the compiler natively on the build machine and lets Go cross-compile for each target, which is far faster than building arm64 under QEMU emulation.</p><blockquote>⚠️ You could go down to <code>FROM scratch</code>, an empty image, but it has no CA certificates, no <code>/etc/passwd</code> and no time zone data. The first outbound HTTPS call fails with <code>x509: certificate signed by unknown authority</code>. Copy the certs in, or use <code>distroless/static</code>, which has them.</blockquote><p>The image is in the registry. What changes when the process runs inside a pod with limits?</p>`,
      `<p>זה לא מכשול. Go יודעת לבנות לפלטפורמה אחרת בלי שום התקנה: מגדירים <code>GOOS</code> ו-<code>GOARCH</code>, ומחשב Mac או Windows מייצר binary ללינוקס על arm64. חפש בפלט את המילים "statically linked":</p>${GO_BUILD}<p>לכל דגל יש תפקיד. <strong>ההגדרה <code>CGO_ENABLED=0</code></strong> אומרת בלי קוד C ובלי libc, ולכן הקובץ רץ גם ב-image שאין בו שום דבר אחר. החבילות <code>net</code> ו-<code>os/user</code> עוברות לגרסאות שכתובות ב-Go טהור. (כשבונים לפלטפורמה אחרת, cgo כבר כבוי כברירת מחדל.) <strong>הדגלים <code>-s -w</code></strong> מורידים את טבלת הסמלים ואת מידע ה-DWARF, לא פעם 25-30% מהגודל, וה-stack trace של panic עדיין מראה שמות פונקציות ומספרי שורות. <strong>הדגל <code>-trimpath</code></strong> מוחק את הנתיבים המקומיים שלך, כדי שאפשר יהיה לשחזר את ה-build.</p><p><strong>הדגל <code>-X main.version=...</code></strong> ממלא את ה-<code>version</code> שה-logger שלנו מדפיס. הוא קובע בזמן ה-link ערך של <em>משתנה</em> <code>string</code> ברמת ה-package. על <code>const</code>, או עם נתיב package שגוי, הוא לא עושה כלום וגם לא מתריע.</p><p>עכשיו ה-image. שים לב שיש שתי שורות <code>FROM</code>, ושרק קובץ אחד עובר מהשלב הראשון לשני:</p>${GO_DOCKER}<p>בשלב ה-build נמצא כל ה-toolchain (בערך 800 MB). ה-image הסופי הוא ה-binary ועוד כ-2 MB. בזכות <code>--platform=$BUILDPLATFORM</code> הקומפיילר רץ ישירות על המעבד של מכונת ה-build, ו-Go בונה ממנו לכל יעד. זה הרבה יותר מהיר מלבנות arm64 באמולציה של QEMU.</p><blockquote>⚠️ אפשר לרדת עד <code>FROM scratch</code>, שהוא image ריק, אבל אין בו תעודות CA, אין <code>/etc/passwd</code> ואין נתוני אזורי זמן. קריאת ה-HTTPS הראשונה החוצה תיכשל עם <code>x509: certificate signed by unknown authority</code>. העתק את התעודות פנימה, או השתמש ב-<code>distroless/static</code> שכבר יש בו אותן.</blockquote><p>ה-image נמצא ב-registry. מה משתנה כשהתהליך רץ בתוך Pod עם limits?</p>`),
    sec("Inside the pod: limits, profiles and a panic", "בתוך ה-Pod: מגבלות, פרופילים ו-panic",
      `<p>Two settings decide how the Go runtime behaves under limits, one for memory and one for CPU:</p>${GO_K8S}<p><strong><code>GOMAXPROCS</code></strong> is how many threads run Go code at the same time. Before Go 1.25, a pod limited to 2 CPUs on a 64-core node ran 64 threads and got throttled, unless you set the env var above or used the <code>automaxprocs</code> library. Since <strong>Go 1.25</strong> (when go.mod says 1.25 or later), the default on Linux is the cgroup CPU limit, rounded up. It isn't set below 2 unless the machine has fewer CPUs, and it updates if the limit changes. CPU <em>requests</em> are ignored, so a pod with no CPU limit still gets every core of the node.</p><p><strong><code>GOMEMLIMIT</code></strong> (Go 1.19) is a <em>soft</em> limit: as the heap gets close to it, the garbage collector (GC) runs more often. The GC is capped at about 50% of the CPU. If the live data really doesn't fit, you still get OOMKilled, only after a slow period. It doesn't fix a leak.</p><p>So when memory climbs, profile instead of guessing. <code>net/http/pprof</code> exposes CPU, heap and goroutine profiles over HTTP. The sample opens it on localhost only, then collects each kind:</p>${GO_PPROF}<p>The <strong>CPU</strong> profile records 30 seconds, and the flame graph shows where the time goes. In the <strong>heap</strong> profile, <code>inuse_space</code> is what is held now. Switch to <code>alloc_space</code> to find what is allocated and thrown away all the time.</p><p>The goroutine profile found our leak. When the <code>go_goroutines</code> metric only goes up, <code>debug=1</code> groups goroutines by stack, and the biggest group (18201 above) points to the line. The usual causes are a send on a channel nobody reads, a missing <code>cancel()</code>, or an unclosed <code>res.Body</code>.</p><p><strong><code>gctrace</code></strong> prints one line per GC. <code>38-&gt;39-&gt;20 MB</code> is the heap at the start, at the end, and what stayed alive. <code>2%</code> is the share of CPU spent on GC since startup, and <code>8 P</code> is the GOMAXPROCS really in use.</p><p>One kind of failure leaves only text behind. Read this panic from the top:</p>${GO_PANIC}<p>Line 1 says <em>what</em> happened: a nil pointer. The first frame in your code says <em>where</em>: <code>worker.go:48</code>, and the receiver <code>0x0</code> shows that <code>*Worker</code> itself was nil. <code>created by</code> names the code that started this goroutine, and <code>exit status 2</code> is the exit code the pod will show. net/http recovers a panic inside a handler, but a panic in a goroutine that <em>you</em> started kills the whole process. <code>GOTRACEBACK=all</code> prints every goroutine.</p><p>That's the road from an empty folder to 3 a.m. Remember three things: set your own timeouts, keep the shutdown shorter than the grace period, and take a profile before you form a theory. To go on, read <a href="#/lesson/go-concurrency">Go concurrency for platform engineers</a>, where goroutine leaks are explained, and <a href="#/lesson/k8s-probes">probes and graceful shutdown</a>.</p>`,
      `<p>שתי הגדרות קובעות איך ה-runtime של Go מתנהג תחת מגבלות, אחת לזיכרון ואחת ל-CPU:</p>${GO_K8S}<p><strong>הערך <code>GOMAXPROCS</code></strong> הוא מספר ה-threads שמריצים קוד Go בו-זמנית. לפני Go 1.25, ל-Pod שמוגבל ל-2 ליבות על node של 64 ליבות היו 64 threads והוא סבל מ-throttling, אלא אם הגדרת את משתנה הסביבה שלמעלה או השתמשת בספרייה <code>automaxprocs</code>. מאז <strong>Go 1.25</strong> (כשב-go.mod כתוב 1.25 ומעלה), ברירת המחדל בלינוקס היא ה-CPU limit של ה-cgroup, מעוגל כלפי מעלה. היא לא יורדת מתחת ל-2, אלא אם למכונה יש פחות ליבות, והיא מתעדכנת אם ה-limit משתנה. ה-<em>requests</em> לא נלקחים בחשבון, ולכן Pod בלי CPU limit עדיין מקבל את כל הליבות של ה-node.</p><p><strong>הערך <code>GOMEMLIMIT</code></strong> (מאז Go 1.19) הוא גבול <em>רך</em>: ככל שה-heap מתקרב אליו, ה-garbage collector (ה-GC) רץ יותר. ה-GC מוגבל לבערך 50% מה-CPU. אם הנתונים החיים באמת לא נכנסים, עדיין תקבל OOMKilled, רק אחרי תקופה איטית. דליפה הוא לא מתקן.</p><p>לכן כשהזיכרון עולה, מודדים במקום לנחש. החבילה <code>net/http/pprof</code> חושפת דרך HTTP פרופילים של CPU, של ה-heap ושל ה-goroutines. הדוגמה פותחת אותה על localhost בלבד, ואז אוספת פרופיל מכל סוג:</p>${GO_PPROF}<p>פרופיל <strong>ה-CPU</strong> מקליט 30 שניות, וה-flame graph מראה לאן הזמן הולך. בפרופיל <strong>ה-heap</strong>, הערך <code>inuse_space</code> הוא מה שמוחזק עכשיו. עבור ל-<code>alloc_space</code> כדי למצוא מה מוקצה ונזרק בלי הפסקה.</p><p>פרופיל ה-goroutines מצא את הדליפה שלנו. כשהמדד <code>go_goroutines</code> רק עולה, הפרמטר <code>debug=1</code> מקבץ את ה-goroutines לפי stack, והקבוצה הכי גדולה (18201 בדוגמה) מצביעה על השורה. הסיבות הרגילות הן שליחה ל-channel שאף אחד לא קורא ממנו, <code>cancel()</code> שנשכח, או <code>res.Body</code> שלא נסגר.</p><p><strong>ההגדרה <code>gctrace</code></strong> מדפיסה שורה לכל GC. החלק <code>38-&gt;39-&gt;20 MB</code> הוא ה-heap בהתחלה, בסוף, ומה שנשאר חי. הערך <code>2%</code> הוא חלק ה-CPU שהלך ל-GC מאז העלייה, ו-<code>8 P</code> הוא ה-GOMAXPROCS שבאמת בשימוש.</p><p>סוג אחד של תקלה משאיר אחריו רק טקסט. קרא את ה-panic הזה מלמעלה:</p>${GO_PANIC}<p>השורה הראשונה אומרת <em>מה</em> קרה: מצביע nil. ה-frame הראשון בקוד שלך אומר <em>איפה</em>: <code>worker.go:48</code>, וה-receiver שהוא <code>0x0</code> מראה שה-<code>*Worker</code> עצמו היה nil. השורה <code>created by</code> נוקבת בקוד שהפעיל את ה-goroutine הזאת, ו-<code>exit status 2</code> הוא קוד היציאה שה-Pod יראה. החבילה net/http תופסת panic בתוך handler, אבל panic ב-goroutine <em>שאתה</em> הפעלת מפיל את כל התהליך. עם <code>GOTRACEBACK=all</code> מודפסות כל ה-goroutines.</p><p>זו הדרך מתיקייה ריקה ועד שלוש בלילה. זכור שלושה דברים: הגדר timeouts משלך, שמור שהכיבוי יהיה קצר מה-grace period, וקח פרופיל לפני שאתה בונה תאוריה. להמשך, קרא על <a href="#/lesson/go-concurrency">concurrency ב-Go למהנדסי פלטפורמה</a>, שם מוסברות דליפות של goroutines, ועל <a href="#/lesson/k8s-probes">probes וכיבוי מסודר</a>.</p>`)
  ],
  handsOn: [
    { cmd: "go test -race -cover ./...", what: b("Run every test with the race detector and print coverage per package.", "להריץ את כל הטסטים עם גלאי ה-data races ולהדפיס כיסוי לכל package.") },
    { cmd: "CGO_ENABLED=0 GOOS=linux GOARCH=arm64 go build -trimpath -ldflags \"-s -w -X main.version=v0.1.0\" -o bin/app ./cmd/app && file bin/app", what: b("Cross-compile a stripped static Linux arm64 binary and check what you got.", "לבנות binary סטטי ומוקטן ללינוקס על arm64, ולבדוק מה יצא.") },
    { cmd: "go tool pprof -http=:8081 'http://localhost:6060/debug/pprof/profile?seconds=30'", what: b("Record 30 seconds of CPU from a running service (after kubectl port-forward) and open the flame graph.", "להקליט 30 שניות של CPU משירות רץ (אחרי kubectl port-forward) ולפתוח את ה-flame graph.") }
  ],
  mnemonic: b("MOD, MUX, LOG, TEST, BUILD, PROF: six stops between go mod init and a service you can debug at 3 a.m.",
              "שש תחנות: mod ← mux ← slog ← test ← build ← pprof. זו הדרך מ-go mod init לשירות שאפשר לדבג בשלוש בלילה."),
  pitfalls: [
    b("<code>http.ListenAndServe</code> and <code>http.DefaultClient</code> have no timeouts. Build your own <code>http.Server</code> and <code>http.Client</code> with explicit ones.", "ל-<code>http.ListenAndServe</code> ול-<code>http.DefaultClient</code> אין timeouts בכלל. בונים <code>http.Server</code> ו-<code>http.Client</code> משלך, עם ערכים מפורשים."),
    b("Importing <code>net/http/pprof</code> and serving <code>http.DefaultServeMux</code> on the public port exposes your profiles to the world. Use your own mux for traffic and a localhost-only listener for pprof.", "ייבוא של <code>net/http/pprof</code> והגשת <code>http.DefaultServeMux</code> על ה-port הציבורי חושפים את הפרופילים לכל העולם. משתמשים ב-mux משלך לתעבורה, וב-listener נפרד על localhost בשביל pprof."),
    b("A <code>FROM scratch</code> image without CA certificates: every outbound HTTPS call fails with an x509 error.", "image על <code>FROM scratch</code> בלי תעודות CA: כל קריאת HTTPS החוצה נכשלת עם שגיאת x509."),
    b("Go 1.24 or older (or a go.mod still on an old <code>go</code> line) with a CPU limit and no <code>GOMAXPROCS</code>: dozens of threads, heavy throttling, bad p99 latency.", "גרסת Go 1.24 ומטה (או go.mod עם שורת <code>go</code> ישנה) עם CPU limit ובלי <code>GOMAXPROCS</code>: עשרות threads, הרבה throttling ו-latency גרוע ב-p99."),
    b("A <code>Shutdown</code> timeout longer than <code>terminationGracePeriodSeconds</code>: the kubelet kills the process in the middle of draining.", "timeout של <code>Shutdown</code> שארוך מ-<code>terminationGracePeriodSeconds</code>: ה-kubelet הורג את התהליך באמצע ההמתנה לבקשות.")
  ],
  interview: [
    { q: b("Kubernetes sends SIGTERM to your Go service. What should happen?", "Kubernetes שולח SIGTERM לשירות ה-Go שלך. מה צריך לקרות?"),
      a: b("signal.NotifyContext cancels the main context. I mark readiness as failing so the endpoints stop sending traffic, wait a few seconds for that to spread, then call srv.Shutdown with a timeout below terminationGracePeriodSeconds. It stops accepting, finishes in-flight requests, then I close the DB pool and flush logs and exit 0. Background goroutines watch the same context and return.",
           "הפונקציה signal.NotifyContext מבטלת את ה-context הראשי. אני מכשיל את ה-readiness כדי שה-endpoints יפסיקו לשלוח תעבורה, מחכה כמה שניות שזה יתפשט, ואז קורא ל-srv.Shutdown עם timeout קצר מ-terminationGracePeriodSeconds. השרת מפסיק לקבל חיבורים ומסיים את הבקשות שבאמצע, ואז אני סוגר את ה-pool של ה-DB, מרוקן את הלוגים ויוצא עם 0. גם ה-goroutines ברקע מאזינות לאותו context ויוצאות.") },
    { q: b("A Go pod's memory climbs for hours until it is OOMKilled. How do you investigate?", "הזיכרון של Pod עם Go עולה במשך שעות עד OOMKilled. איך אתה חוקר?"),
      a: b("First split heap from goroutines: check go_goroutines and the heap metrics. If goroutines grow, take /debug/pprof/goroutine?debug=1 and look at the biggest stack group, usually a blocked channel or a missing cancel. If the heap grows, take two heap profiles some minutes apart and compare them with pprof -base to see what grows: often a map used as a cache with no eviction. GOMEMLIMIT can buy time but does not fix a leak.",
           "קודם מפרידים בין heap ל-goroutines: בודקים את go_goroutines ואת מדדי ה-heap. אם ה-goroutines גדלות, לוקחים את /debug/pprof/goroutine?debug=1 ומסתכלים על קבוצת ה-stack הכי גדולה, בדרך כלל channel חסום או cancel שנשכח. אם ה-heap גדל, לוקחים שני heap profiles בהפרש של כמה דקות ומשווים עם pprof -base כדי לראות מה גדל. הרבה פעמים זה map שמשמש cache בלי פינוי. GOMEMLIMIT יכול לקנות זמן, אבל הוא לא מתקן דליפה.") },
    { q: b("Why build Go with CGO_ENABLED=0 and ship it on distroless instead of alpine?", "למה לבנות Go עם CGO_ENABLED=0 ולשלוח על distroless ולא על alpine?"),
      a: b("With cgo off the binary has no libc dependency, so it runs on a base with no OS packages at all. distroless/static adds only CA certs, tzdata and a nonroot user: a ~2 MB base, almost nothing for a scanner to flag and no shell for an attacker. Alpine brings musl, apk and a shell you don't need. For debugging there is kubectl debug with an ephemeral container.",
           "כש-cgo כבוי, ל-binary אין תלות ב-libc, ולכן הוא רץ על בסיס בלי שום חבילות מערכת. ה-image של distroless/static מוסיף רק תעודות CA, tzdata ומשתמש nonroot: בסיס של כ-2 MB, כמעט כלום שסורק פגיעויות ימצא, ואין shell לתוקף. alpine מביא את musl, את apk ו-shell שאתה לא צריך. בשביל דיבוג יש את kubectl debug עם ephemeral container.") }
  ],
  quiz: [
    { q: b("A Go 1.22+ service registers only <code>\"GET /items/{id}\"</code>. What does <code>POST /items/42</code> get?", "שירות על Go 1.22 ומעלה רושם רק את <code>\"GET /items/{id}\"</code>. מה תקבל בקשת <code>POST /items/42</code>?"),
      options: [b("200, the method is ignored", "200, ה-method לא משנה"), b("404 Not Found", "404 Not Found"), b("405 Method Not Allowed", "405 Method Not Allowed"), b("A panic", "תקלת panic")], answer: 2,
      explain: b("The path matches but the method doesn't, so ServeMux answers 405 with an Allow header.", "הנתיב מתאים אבל ה-method לא, ולכן ה-ServeMux עונה 405 עם header של Allow.") },
    { q: b("Go 1.25, go.mod says <code>go 1.25.0</code>. The pod has CPU request 500m and limit 1500m on a 16-core node. What is GOMAXPROCS by default?", "גרסת Go 1.25, וב-go.mod כתוב <code>go 1.25.0</code>. ל-Pod יש CPU request של 500m ו-limit של 1500m, על node עם 16 ליבות. מה ערך GOMAXPROCS כברירת מחדל?"),
      options: [b("1", "1"), b("2", "2"), b("16", "16"), b("It depends on the request", "תלוי ב-request")], answer: 1,
      explain: b("The runtime uses the CPU limit, rounds 1.5 up to 2, and ignores the request.", "ה-runtime לוקח את ה-CPU limit, מעגל 1.5 כלפי מעלה ל-2, ומתעלם מה-request.") },
    { q: b("An image built <code>FROM scratch</code> fails every outbound HTTPS call with an x509 error. Why?", "image שנבנה <code>FROM scratch</code> נכשל בכל קריאת HTTPS החוצה עם שגיאת x509. למה?"),
      options: [b("CGO_ENABLED=0 disables TLS", "CGO_ENABLED=0 מכבה TLS"), b("There are no CA certificates in the image", "אין תעודות CA ב-image"), b("-s -w removed the crypto code", "הדגלים -s -w מחקו את קוד ההצפנה"), b("scratch blocks outbound traffic", "scratch חוסם תעבורה יוצאת")], answer: 1,
      explain: b("Go's TLS is pure Go, but it verifies against the system's CA bundle, and scratch has none. Copy it in or use distroless/static.", "ה-TLS של Go כתוב ב-Go טהור, אבל הוא מאמת מול אוסף תעודות ה-CA של המערכת, וב-scratch אין כזה. מעתיקים אותו פנימה או עוברים ל-distroless/static.") },
    { q: b("You build with <code>-ldflags \"-X main.version=v1.2.3\"</code> but the binary still prints <code>dev</code>. What is a likely cause?", "בנית עם <code>-ldflags \"-X main.version=v1.2.3\"</code>, אבל ה-binary עדיין מדפיס <code>dev</code>. מה סיבה סבירה?"),
      options: [b("version is declared as a const", "המשתנה version הוגדר כ-const"), b("-X only works with CGO_ENABLED=1", "הדגל -X עובד רק עם CGO_ENABLED=1"), b("-trimpath erased it", "הדגל -trimpath מחק אותו"), b("go.sum is out of date", "הקובץ go.sum לא מעודכן")], answer: 0,
      explain: b("-X can only set a package-level string variable. On a const, or a wrong package path, it is silently ignored.", "הדגל -X יכול לקבוע רק משתנה string ברמת ה-package. על const, או עם נתיב package שגוי, הוא פשוט לא עושה כלום.") }
  ],
  related: ["lang-go-basics", "go-concurrency", "go-platform-toolbox", "docker-images", "k8s-resources", "k8s-probes"]
});
})();

