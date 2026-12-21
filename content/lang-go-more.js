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
FROM --platform=$BUILDPLATFORM golang:1.25 AS build
WORKDIR /src
COPY go.mod go.sum ./
RUN go mod download                  # cached layer while dependencies do not change
COPY . .
ARG TARGETOS TARGETARCH VERSION=dev
RUN --mount=type=cache,target=/root/.cache/go-build \\
    CGO_ENABLED=0 GOOS=$TARGETOS GOARCH=$TARGETARCH \\
    go build -trimpath -ldflags "-s -w -X main.version=$VERSION" -o /out/inventory ./cmd/inventory

# CA certs, tzdata and a nonroot user; no shell, no package manager
FROM gcr.io/distroless/static-debian12:nonroot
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
  analogy: b("Go gives you a well-stocked toolbox instead of a hardware store. You don't shop for a web framework, a logger, a test runner and a profiler: they are already in the box, they all fit the same handle, and what you build comes out as one solid part you can bolt anywhere.",
             "Go נותנת לך ארגז כלים מאובזר במקום חנות לחומרי בניין. לא צריך לחפש framework ל-web, ספריית לוגים, מריץ טסטים ו-profiler: הכול כבר בארגז, הכול מתאים לאותה ידית, ומה שבנית יוצא כחלק אחד מוצק שאפשר להבריג בכל מקום."),
  sections: [
    sec("Modules and project layout", "מודולים ומבנה הפרויקט",
      `<p>A <strong>module</strong> is a folder with a <code>go.mod</code>: its import path, the minimum Go version and the exact version of every dependency. <code>go.sum</code> holds a hash of each one, so a changed tag upstream fails the build. Commit both.</p>${GO_MOD}<ul><li><strong>Versions are semver tags.</strong> From v2 on, the major version is part of the path (<code>.../v5</code>), so v1 and v5 can live side by side.</li><li><strong><code>go mod tidy</code></strong> after every import change. In CI, run it and fail if <code>git diff</code> is not empty.</li><li><strong><code>replace</code></strong> works only in your own module; when someone imports you, it is ignored. Don't release with it.</li><li><strong>Private repos:</strong> set <code>GOPRIVATE=github.com/yourorg/*</code> so the public proxy and checksum database are skipped.</li><li><strong>Vendoring:</strong> <code>go mod vendor</code> copies the code into <code>vendor/</code>, and the build uses it automatically. Useful for air-gapped builds.</li><li><strong>Layout:</strong> one folder per binary under <code>cmd/</code>, and the rest under <code>internal/</code>. The compiler blocks imports of <code>internal/</code> from other modules, so you can change it freely.</li></ul><blockquote>💡 Since Go 1.21 the <code>go</code> line is a hard minimum, and a <code>toolchain</code> line can make an older <code>go</code> command download the right version. Since Go 1.24, a <code>tool</code> line tracks dev tools (linters, generators): <code>go get -tool</code>, then <code>go tool &lt;name&gt;</code>.</blockquote>`,
      `<p><strong>מודול</strong> הוא תיקייה עם <code>go.mod</code>: ה-import path שלו, גרסת Go המינימלית והגרסה המדויקת של כל תלות. הקובץ <code>go.sum</code> שומר hash של כל אחת, כך שאם מישהו שינה tag במקור, ה-build נכשל. עושים commit לשניהם.</p>${GO_MOD}<ul><li><strong>גרסאות הן tags של semver.</strong> מגרסה 2 והלאה, ה-major הוא חלק מהנתיב (<code>.../v5</code>), ולכן v1 ו-v5 יכולות לחיות זו לצד זו.</li><li><strong>מריצים <code>go mod tidy</code></strong> אחרי כל שינוי ב-imports. ב-CI מריצים אותו ומכשילים את ה-build אם <code>git diff</code> לא ריק.</li><li><strong>ההוראה <code>replace</code></strong> עובדת רק במודול שלך. כשמישהו מייבא אותך היא לא נלקחת בחשבון, אז לא משחררים גרסה איתה.</li><li><strong>ריפו פרטי:</strong> מגדירים <code>GOPRIVATE=github.com/yourorg/*</code> כדי לדלג על ה-proxy הציבורי ועל מסד ה-checksums.</li><li><strong>Vendoring:</strong> הפקודה <code>go mod vendor</code> מעתיקה את הקוד לתיקיית <code>vendor/</code>, וה-build משתמש בה אוטומטית. שימושי בסביבה בלי אינטרנט.</li><li><strong>מבנה:</strong> תיקייה לכל binary תחת <code>cmd/</code>, וכל השאר תחת <code>internal/</code>. הקומפיילר חוסם import של <code>internal/</code> ממודולים אחרים, אז אפשר לשנות אותו בחופשיות.</li></ul><blockquote>💡 מאז Go 1.21 השורה <code>go</code> היא מינימום מחייב, ושורת <code>toolchain</code> יכולה לגרום לפקודת <code>go</code> ישנה להוריד את הגרסה הנכונה. מאז Go 1.24 שורת <code>tool</code> עוקבת אחרי כלי פיתוח (linters, generators): מוסיפים עם <code>go get -tool</code> ומריצים עם <code>go tool &lt;name&gt;</code>.</blockquote>`),
    sec("An HTTP service with only the standard library", "שירות HTTP עם הספרייה הסטנדרטית בלבד",
      `<p>Since Go 1.22, <code>http.ServeMux</code> understands methods and path wildcards, so most services no longer need a router library.</p>${GO_HTTP}<ul><li><code>"GET /items/{id}"</code> matches only GET (and HEAD), and <code>r.PathValue("id")</code> reads the segment. A POST to that path gets <strong>405</strong> with an <code>Allow</code> header, for free. <code>{path...}</code> takes the rest of the path.</li><li>When two patterns match, the more specific one wins. <code>"/"</code> matches everything that nothing else matched.</li><li>The new patterns follow the <code>go</code> line in go.mod: a module still on 1.21 gets the old behaviour.</li></ul><p>Now the part people skip: timeouts and shutdown.</p>${GO_SHUT}<p><code>http.ListenAndServe(":8080", mux)</code> builds a server with <strong>no timeouts</strong>: one slow client holding connections open can exhaust you. <code>signal.NotifyContext</code> (Go 1.16) turns SIGTERM into a cancelled context. <code>Shutdown</code> closes the listeners, waits for in-flight requests and returns. Keep its timeout below the pod's <code>terminationGracePeriodSeconds</code> (30s by default), or the kubelet sends SIGKILL in the middle.</p><blockquote>⚠️ The same trap on the client side: <code>http.Get</code> uses <code>http.DefaultClient</code>, which has no timeout. Use <code>&amp;http.Client{Timeout: 10 * time.Second}</code> or a request context with a deadline, and always <code>defer res.Body.Close()</code>.</blockquote>`,
      `<p>מאז Go 1.22, ה-<code>http.ServeMux</code> מבין methods ו-wildcards בנתיב, ולכן רוב השירותים כבר לא צריכים ספריית router.</p>${GO_HTTP}<ul><li>התבנית <code>"GET /items/{id}"</code> תופסת רק GET (וגם HEAD), ו-<code>r.PathValue("id")</code> קורא את המקטע. בקשת POST לאותו נתיב מקבלת <strong>405</strong> עם header של <code>Allow</code>, בלי שכתבת שורה. התבנית <code>{path...}</code> לוקחת את כל שאר הנתיב.</li><li>כששתי תבניות מתאימות, המפורטת יותר מנצחת. התבנית <code>"/"</code> תופסת כל מה ששום דבר אחר לא תפס.</li><li>התבניות החדשות תלויות בשורה <code>go</code> ב-go.mod: מודול שעדיין על 1.21 מקבל את ההתנהגות הישנה.</li></ul><p>עכשיו החלק שאנשים מדלגים עליו: timeouts וכיבוי מסודר.</p>${GO_SHUT}<p>הקריאה <code>http.ListenAndServe(":8080", mux)</code> בונה שרת <strong>בלי שום timeout</strong>: לקוח איטי אחד שמחזיק חיבורים פתוחים יכול לגמור לך את המשאבים. הפונקציה <code>signal.NotifyContext</code> (מאז Go 1.16) הופכת SIGTERM ל-context מבוטל. המתודה <code>Shutdown</code> סוגרת את ה-listeners, מחכה לבקשות שבאמצע וחוזרת. שומרים את ה-timeout שלה מתחת ל-<code>terminationGracePeriodSeconds</code> של ה-Pod (ברירת מחדל 30 שניות), אחרת ה-kubelet ישלח SIGKILL באמצע.</p><blockquote>⚠️ אותה מלכודת בצד הלקוח: <code>http.Get</code> משתמש ב-<code>http.DefaultClient</code>, ולו אין timeout. משתמשים ב-<code>&amp;http.Client{Timeout: 10 * time.Second}</code> או ב-context עם deadline, ותמיד כותבים <code>defer res.Body.Close()</code>.</blockquote>`),
    sec("Logs, config and reading generics", "לוגים, קונפיגורציה וקריאת generics",
      `<p><code>log/slog</code> (Go 1.21) is the standard structured logger: key-value pairs, levels, and a JSON handler that Loki, Elasticsearch or CloudWatch can index without regexes.</p>${GO_SLOG}<ul><li>Use <code>log.With(...)</code> to attach fields once (service, version, request id) instead of repeating them.</li><li>Pass pairs, not formatted strings: <code>"id", id</code>, not <code>fmt.Sprintf("id=%s", id)</code>. Searchable fields are the point.</li><li>Config: flags for humans, env vars for Kubernetes, one place that reads both at startup, then plain values passed down. Fail fast at startup on a missing value, not on the first request.</li></ul><p><strong>Generics</strong> (Go 1.18) you mostly need to <em>read</em>, in libraries and in the standard library:</p>${GO_GEN}<p>Read <code>[T any]</code> as "for any type T". A constraint like <code>Number</code> lists the allowed types, <code>comparable</code> allows <code>==</code>, and the compiler usually infers <code>T</code> from the arguments. Go 1.21 added the generic <code>slices</code> and <code>maps</code> packages and the built-in <code>min</code> and <code>max</code>.</p>`,
      `<p>החבילה <code>log/slog</code> (מאז Go 1.21) היא ה-logger המובנה הסטנדרטי: זוגות של מפתח וערך, רמות, ו-handler של JSON ש-Loki, Elasticsearch או CloudWatch יודעים לאנדקס בלי regex.</p>${GO_SLOG}<ul><li>עם <code>log.With(...)</code> מצמידים שדות פעם אחת (שירות, גרסה, מזהה בקשה) במקום לחזור עליהם.</li><li>מעבירים זוגות ולא מחרוזת מפורמטת: <code>"id", id</code> ולא <code>fmt.Sprintf("id=%s", id)</code>. כל הרעיון הוא שדות שאפשר לחפש לפיהם.</li><li>קונפיגורציה: flags לבני אדם, משתני סביבה ל-Kubernetes, מקום אחד שקורא את שניהם בעלייה, ומשם מעבירים ערכים רגילים הלאה. אם חסר ערך, נכשלים כבר בעלייה ולא בבקשה הראשונה.</li></ul><p>את <strong>ה-generics</strong> (מאז Go 1.18) צריך בעיקר <em>לקרוא</em>, בספריות ובספרייה הסטנדרטית:</p>${GO_GEN}<p>את <code>[T any]</code> קוראים "לכל טיפוס T". constraint כמו <code>Number</code> מונה את הטיפוסים המותרים, <code>comparable</code> מתיר <code>==</code>, ובדרך כלל הקומפיילר מסיק את <code>T</code> מהארגומנטים. ב-Go 1.21 נוספו החבילות הגנריות <code>slices</code> ו-<code>maps</code> והפונקציות המובנות <code>min</code> ו-<code>max</code>.</p>`),
    sec("Tests, benchmarks and linters", "טסטים, מדידות ביצועים ו-linters",
      `<p>The Go test style is a table: each row is a case, <code>t.Run</code> gives it a name, and adding a case is one line. <code>httptest</code> tests handlers through real HTTP without a real network.</p>${GO_TEST}${GO_TEST_RUN}<ul><li><strong><code>-race</code></strong> instruments memory access and fails on a data race it actually sees. It costs about 2-20x CPU and 5-10x memory, so run it in CI, not in production.</li><li><strong><code>httptest.NewRecorder()</code></strong> is the lighter option: call <code>mux.ServeHTTP(rec, req)</code> and check <code>rec.Code</code> and <code>rec.Body</code>, no port at all.</li><li><strong><code>-benchmem</code></strong> shows allocations per call. In hot paths, allocations are often the cost, not the CPU.</li><li><strong><code>go vet</code></strong> comes with Go and <code>go test</code> runs part of it by itself. <strong>staticcheck</strong> adds bug patterns and deprecated APIs. <strong>golangci-lint</strong> runs both plus dozens more from one config file. Put one of them in CI.</li></ul>`,
      `<p>סגנון הטסטים ב-Go הוא טבלה: כל שורה היא מקרה, <code>t.Run</code> נותן לו שם, ולהוסיף מקרה זה שורה אחת. בעזרת <code>httptest</code> בודקים handlers דרך HTTP אמיתי, בלי רשת אמיתית.</p>${GO_TEST}${GO_TEST_RUN}<ul><li><strong>הדגל <code>-race</code></strong> עוקב אחרי גישות לזיכרון ומכשיל את הטסט על data race שהוא באמת רואה. המחיר הוא פי 2-20 ב-CPU ופי 5-10 בזיכרון, אז מריצים אותו ב-CI ולא ב-production.</li><li><strong>האפשרות הקלה יותר היא <code>httptest.NewRecorder()</code></strong>: קוראים ל-<code>mux.ServeHTTP(rec, req)</code> ובודקים את <code>rec.Code</code> ואת <code>rec.Body</code>, בלי port בכלל.</li><li><strong>הדגל <code>-benchmem</code></strong> מראה הקצאות זיכרון לכל קריאה. בנתיבים חמים, ההקצאות הן לרוב המחיר האמיתי ולא ה-CPU.</li><li><strong>הכלי <code>go vet</code></strong> מגיע עם Go, ו-<code>go test</code> מריץ חלק ממנו בעצמו. <strong>staticcheck</strong> מוסיף דפוסי באגים ו-APIs שיצאו משימוש. <strong>golangci-lint</strong> מריץ את שניהם ועוד עשרות, מקובץ הגדרות אחד. שים אחד מהם ב-CI.</li></ul>`),
    sec("Build a small static binary and a minimal image", "לבנות קובץ הרצה סטטי ו-image מינימלי",
      `<p>Go cross-compiles out of the box: set <code>GOOS</code> and <code>GOARCH</code> and you get a Linux arm64 binary from a Mac or a Windows laptop.</p>${GO_BUILD}<ul><li><strong><code>CGO_ENABLED=0</code></strong>: no C code and no libc, so the binary runs on <code>scratch</code> or distroless. The <code>net</code> and <code>os/user</code> packages switch to their pure-Go versions. cgo is already off by default when cross-compiling.</li><li><strong><code>-s -w</code></strong> drops the symbol table and DWARF debug info, often 25-30% smaller. Panic stack traces still show function names and lines.</li><li><strong><code>-X main.version=...</code></strong> sets a package-level <code>string</code> <em>variable</em> at link time. On a <code>const</code>, or with the wrong package path, it silently does nothing.</li><li><strong><code>-trimpath</code></strong> removes your local paths from the binary, so builds are reproducible.</li></ul>${GO_DOCKER}<p>The build stage has the whole toolchain (~800 MB); the final image is the binary plus ~2 MB. <code>--platform=$BUILDPLATFORM</code> compiles natively and lets Go cross-compile for each target, which is far faster than building arm64 under QEMU.</p><blockquote>⚠️ <code>FROM scratch</code> has no CA certificates, no <code>/etc/passwd</code> and no time zone data. The first outbound HTTPS call fails with <code>x509: certificate signed by unknown authority</code>. Copy the certs in, or use <code>distroless/static</code>, which has them.</blockquote>`,
      `<p>Go יודעת לבנות לפלטפורמה אחרת בלי שום התקנה: מגדירים <code>GOOS</code> ו-<code>GOARCH</code> ומקבלים binary ללינוקס על arm64 מתוך Mac או מחשב Windows.</p>${GO_BUILD}<ul><li><strong>הגדרת <code>CGO_ENABLED=0</code></strong>: בלי קוד C ובלי libc, ולכן ה-binary רץ על <code>scratch</code> או על distroless. החבילות <code>net</code> ו-<code>os/user</code> עוברות לגרסאות שכתובות ב-Go טהור. כשבונים לפלטפורמה אחרת, cgo כבר כבוי כברירת מחדל.</li><li><strong>הדגלים <code>-s -w</code></strong> מורידים את טבלת הסמלים ואת מידע ה-DWARF, ולרוב חוסכים 25-30% מהגודל. ה-stack trace של panic עדיין מראה שמות פונקציות ומספרי שורות.</li><li><strong>הדגל <code>-X main.version=...</code></strong> קובע בזמן ה-link ערך של <em>משתנה</em> <code>string</code> ברמת ה-package. על <code>const</code>, או עם נתיב package שגוי, הוא פשוט לא עושה כלום ולא מתריע.</li><li><strong>הדגל <code>-trimpath</code></strong> מוריד את הנתיבים המקומיים שלך מה-binary, כדי שה-build יהיה ניתן לשחזור.</li></ul>${GO_DOCKER}<p>בשלב ה-build יש את כל ה-toolchain (בערך 800 MB). ה-image הסופי הוא ה-binary ועוד כ-2 MB. בזכות <code>--platform=$BUILDPLATFORM</code> הקומפילציה רצה על המעבד המקומי ו-Go בונה לכל יעד, וזה הרבה יותר מהיר מלבנות arm64 בתוך QEMU.</p><blockquote>⚠️ ב-<code>FROM scratch</code> אין תעודות CA, אין <code>/etc/passwd</code> ואין נתוני אזורי זמן. קריאת ה-HTTPS הראשונה החוצה תיכשל עם <code>x509: certificate signed by unknown authority</code>. מעתיקים את התעודות פנימה, או משתמשים ב-<code>distroless/static</code> שכבר יש בו אותן.</blockquote>`),
    sec("Inside the container: CPU, memory and debugging a live service", "בתוך הקונטיינר: CPU, זיכרון ודיבוג של שירות חי",
      `<p>Two runtime settings decide how Go behaves inside a pod.</p>${GO_K8S}<ul><li><strong><code>GOMAXPROCS</code></strong> is how many threads run Go code at once. Since <strong>Go 1.25</strong> (when go.mod says 1.25 or later), on Linux it defaults to the cgroup CPU limit, rounded up, and not below 2 unless the machine has fewer CPUs, and it updates if the limit changes. CPU <em>requests</em> are ignored, and a pod with no CPU limit still gets every core of the node. Before 1.25, a 2-CPU pod on a 64-core node ran 64 threads and got throttled; the fix was the env var above or the <code>automaxprocs</code> library.</li><li><strong><code>GOMEMLIMIT</code></strong> (Go 1.19) is a <em>soft</em> limit: as the heap gets close, the GC runs more often. It caps GC at about 50% of CPU, so if the live data really doesn't fit, you still get OOMKilled, just after a slow period. It doesn't fix a leak.</li></ul><p>When it misbehaves in production, profile it instead of guessing. <code>net/http/pprof</code> exposes CPU, heap and goroutine profiles over HTTP.</p>${GO_PPROF}<ul><li><strong>CPU</strong>: records 30 seconds, and the flame graph shows where the time goes. <strong>Heap</strong>: <code>inuse_space</code> is what is held now; switch to <code>alloc_space</code> to find what churns.</li><li><strong>Goroutine leak</strong>: the <code>go_goroutines</code> metric only goes up. <code>debug=1</code> groups goroutines by stack, and the biggest group (18201 above) points to the line. Usual causes: a send on a channel nobody reads, a missing <code>cancel()</code>, an unclosed <code>res.Body</code>.</li><li><strong><code>gctrace</code></strong>: one line per GC. <code>38-&gt;39-&gt;20 MB</code> is heap at start, at end, and live after; <code>2%</code> is the share of CPU spent on GC since start; <code>8 P</code> is the GOMAXPROCS it really uses.</li></ul><p>And a panic trace, read from the top:</p>${GO_PANIC}<p>Line 1 says <em>what</em> (a nil pointer). The first frame in your code says <em>where</em>: <code>worker.go:48</code>, and the receiver <code>0x0</code> shows <code>*Worker</code> itself was nil. <code>created by</code> says which code started this goroutine. <code>exit status 2</code> is what the pod shows as the exit code. net/http recovers panics inside a handler, but a panic in a goroutine <em>you</em> started kills the whole process. Set <code>GOTRACEBACK=all</code> to print every goroutine.</p>`,
      `<p>שתי הגדרות runtime קובעות איך Go מתנהגת בתוך Pod.</p>${GO_K8S}<ul><li><strong>הערך <code>GOMAXPROCS</code></strong> הוא מספר ה-threads שמריצים קוד Go בו-זמנית. מאז <strong>Go 1.25</strong> (כשב-go.mod כתוב 1.25 ומעלה), בלינוקס ברירת המחדל שלו היא ה-CPU limit של ה-cgroup, מעוגל כלפי מעלה ולא פחות מ-2, אלא אם למכונה יש פחות ליבות. הוא גם מתעדכן אם ה-limit משתנה. ה-<em>requests</em> לא נלקחים בחשבון, ו-Pod בלי CPU limit עדיין מקבל את כל הליבות של ה-node. לפני 1.25, Pod עם 2 ליבות על node של 64 ליבות הריץ 64 threads וסבל מ-throttling. הפתרון היה משתנה הסביבה שלמעלה, או הספרייה <code>automaxprocs</code>.</li><li><strong>הערך <code>GOMEMLIMIT</code></strong> (מאז Go 1.19) הוא גבול <em>רך</em>: כשה-heap מתקרב אליו, ה-GC רץ יותר. ה-GC מוגבל לבערך 50% מה-CPU, אז אם הנתונים החיים באמת לא נכנסים, עדיין תקבל OOMKilled, רק אחרי תקופה איטית. זה לא מתקן דליפה.</li></ul><p>כשמשהו מתנהג מוזר ב-production, מודדים במקום לנחש. החבילה <code>net/http/pprof</code> חושפת דרך HTTP פרופילים של CPU, של ה-heap ושל ה-goroutines.</p>${GO_PPROF}<ul><li><strong>CPU</strong>: מקליט 30 שניות, וה-flame graph מראה לאן הזמן הולך. <strong>Heap</strong>: <code>inuse_space</code> הוא מה שמוחזק עכשיו. עוברים ל-<code>alloc_space</code> כדי למצוא מה מוקצה ונזרק בלי הפסקה.</li><li><strong>דליפת goroutines</strong>: המדד <code>go_goroutines</code> רק עולה. עם <code>debug=1</code> ה-goroutines מקובצות לפי stack, והקבוצה הכי גדולה (18201 בדוגמה) מצביעה על השורה. הסיבות הרגילות: שליחה ל-channel שאף אחד לא קורא ממנו, <code>cancel()</code> שנשכח, או <code>res.Body</code> שלא נסגר.</li><li><strong>הפלט של <code>gctrace</code></strong>: שורה לכל GC. החלק <code>38-&gt;39-&gt;20 MB</code> הוא גודל ה-heap בהתחלה, בסוף, ומה שנשאר חי. <code>2%</code> הוא חלק ה-CPU שהלך ל-GC מאז העלייה, ו-<code>8 P</code> הוא ה-GOMAXPROCS שבאמת בשימוש.</li></ul><p>ועכשיו stack trace של panic, קוראים מלמעלה:</p>${GO_PANIC}<p>השורה הראשונה אומרת <em>מה</em> קרה (מצביע nil). ה-frame הראשון בקוד שלך אומר <em>איפה</em>: <code>worker.go:48</code>, וה-receiver שהוא <code>0x0</code> מראה שה-<code>*Worker</code> עצמו היה nil. השורה <code>created by</code> אומרת איזה קוד הפעיל את ה-goroutine הזאת, ו-<code>exit status 2</code> הוא מה שה-Pod יראה כקוד היציאה. ספריית net/http תופסת panic בתוך handler, אבל panic ב-goroutine <em>שאתה</em> הפעלת מפיל את כל התהליך. עם <code>GOTRACEBACK=all</code> מודפסות כל ה-goroutines.</p>`)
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

