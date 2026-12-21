/* Programming Languages track: Java and C# "basic+". Build, run, operate and debug a real service, one step beyond the essentials lessons. */
window.INFRA = window.INFRA || { lessons: [], glossary: [], scenarios: [] };
(function () {
const b = (en, he) => ({ en, he });
const pre = (s) => "<pre>" + s.trim().replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;") + "</pre>";
const sec = (hEn, hHe, en, he) => ({ h: b(hEn, hHe), body: b(en, he) });

// ------------------------------------------------------------------ Java hands-on
const J_LAYOUT = pre(`
orders/
  mvnw, .mvn/           # Maven wrapper: pinned Maven version, use it instead of a local mvn
  pom.xml               # or build.gradle.kts + gradlew
  src/main/java/dev/shop/orders/OrdersApplication.java
  src/main/resources/application.yml
  src/test/java/dev/shop/orders/PricingTest.java
  target/               # build output (build/ in Gradle)`);
const J_POM = pre(`
<parent>
  <groupId>org.springframework.boot</groupId>
  <artifactId>spring-boot-starter-parent</artifactId>
  <version>3.5.0</version>            <!-- pins versions of everything below -->
</parent>
<dependencies>
  <dependency>
    <groupId>org.springframework.boot</groupId>
    <artifactId>spring-boot-starter-web</artifactId>   <!-- no version: the parent decides -->
  </dependency>
  <dependency>
    <groupId>org.springframework.boot</groupId>
    <artifactId>spring-boot-starter-test</artifactId>
    <scope>test</scope>
  </dependency>
</dependencies>`);
const J_TREE = pre(`
$ ./mvnw dependency:tree -Dincludes=com.fasterxml.jackson.core
[INFO] dev.shop:orders:jar:1.4.0
[INFO] \\- org.springframework.boot:spring-boot-starter-web:jar:3.5.0:compile
[INFO]    \\- org.springframework.boot:spring-boot-starter-json:jar:3.5.0:compile
[INFO]       \\- com.fasterxml.jackson.core:jackson-databind:jar:2.19.0:compile

# Gradle equivalent
$ ./gradlew dependencyInsight --dependency jackson-databind --configuration runtimeClasspath`);
const J_TEST = pre(`
class PricingTest {
  @Test
  void addsTax() {
    assertEquals(110, Pricing.withTax(100));
  }

  @ParameterizedTest
  @CsvSource({ "0,0", "100,110", "250,275" })
  void table(int net, int gross) {
    assertEquals(gross, Pricing.withTax(net));
  }
}`);
const J_STREAMS = pre(`
// filter -> map -> collect: read it top to bottom
List<String> bigCustomers = orders.stream()
    .filter(o -> o.total() > 100)
    .map(Order::customer)          // method reference = o -> o.customer()
    .distinct()
    .toList();

Map<String, Long> perRegion = orders.stream()
    .collect(Collectors.groupingBy(Order::region, Collectors.counting()));

// Optional: "maybe a value", chained instead of if (x != null)
Order o = repo.findById(id)
    .filter(Order::isActive)
    .orElseThrow(() -> new OrderNotFound(id));

// Wrap, never swallow: keep the cause so the stack trace shows "Caused by:"
try { client.send(o); }
catch (IOException e) { throw new UncheckedIOException("send order " + id, e); }`);
const J_CTRL = pre(`
@RestController
@RequestMapping("/orders")
class OrderController {
  private final OrderService svc;

  OrderController(OrderService svc) { this.svc = svc; }   // constructor injection

  @GetMapping("/{id}")
  Order get(@PathVariable long id) {
    return svc.find(id).orElseThrow(
        () -> new ResponseStatusException(HttpStatus.NOT_FOUND));
  }
}

@ConfigurationProperties("orders")
record OrdersProps(Duration paymentTimeout, int maxItems) {}`);
const J_YML = pre(`
# src/main/resources/application.yml
server:
  port: 8080
  shutdown: graceful            # finish in-flight requests on SIGTERM
spring:
  datasource:
    url: \${DB_URL:jdbc:postgresql://localhost:5432/orders}
orders:
  payment-timeout: 2s
  max-items: 50
management:
  endpoints.web.exposure.include: health,info,prometheus
  endpoint.health.probes.enabled: true   # /actuator/health/liveness and /readiness

# In the pod, env vars override the file (relaxed binding):
#   ORDERS_MAXITEMS=80   SPRING_DATASOURCE_URL=jdbc:postgresql://db:5432/orders`);
const J_DOCKER = pre(`
FROM eclipse-temurin:25-jdk AS build
WORKDIR /src
COPY . .
RUN ./mvnw -q package -DskipTests && cp target/*.jar app.jar \\
 && java -Djarmode=tools -jar app.jar extract --layers --launcher --destination /out

# runtime stage: JRE only, no compiler, smaller
FROM eclipse-temurin:25-jre
WORKDIR /app
# dependencies change rarely: cached layers first
COPY --from=build /out/dependencies/ ./
COPY --from=build /out/spring-boot-loader/ ./
COPY --from=build /out/snapshot-dependencies/ ./
# your code: the only layer that changes per commit
COPY --from=build /out/application/ ./
USER 10001
ENV JAVA_TOOL_OPTIONS="-XX:MaxRAMPercentage=75 -XX:+ExitOnOutOfMemoryError -XX:+HeapDumpOnOutOfMemoryError -XX:HeapDumpPath=/dumps"
ENTRYPOINT ["java", "org.springframework.boot.loader.launch.JarLauncher"]`);
const J_JIB = pre(`
# No Dockerfile, no Docker daemon: Jib builds the same layers and pushes
./mvnw compile com.google.cloud.tools:jib-maven-plugin:build -Dimage=registry.local/shop/orders:1.4.0`);
const J_DEBUG = pre(`
jcmd 1 Thread.print > threads-1.txt               # thread dump (also: jstack 1); take 3, 5 s apart
jcmd 1 GC.heap_info                               # heap used / committed now
jmap -histo:live 1 | head -20                     # top classes by bytes (forces a full GC)
jcmd 1 GC.heap_dump /tmp/heap.hprof               # full heap dump: open in Eclipse MAT
jcmd 1 JFR.start duration=60s filename=/tmp/app.jfr   # flight recording, ~1% overhead
jcmd 1 VM.native_memory summary                   # needs -XX:NativeMemoryTracking=summary at start
asprof -d 30 -e cpu -f /tmp/flame.html 1          # async-profiler flame graph

# GC log, set at startup:
-Xlog:gc*:file=/tmp/gc.log:time,uptime,level,tags:filecount=5,filesize=10m`);
INFRA.lessons.push({
  id: "lang-java-hands-on", track: "languages", order: 9, icon: "🛠", level: 2, minutes: 18, tags: ["jvm"],
  title: b("Java Hands-On: Build, Ship and Debug a Spring Boot Service", "Java בידיים: לבנות, לשלוח ולדבג שירות Spring Boot"),
  tldr: b("After the essentials, this is what you touch on a real Java service: Maven or Gradle and the dependency tree, streams and Optional, a Spring Boot controller with config from env and Actuator metrics, a JUnit test, a layered image on a JRE base, and the jcmd toolbox for when it hangs or runs out of memory.",
          "אחרי היסודות, זה מה שנוגעים בו בשירות Java אמיתי: Maven או Gradle ועץ ה-dependencies, streams ו-Optional, controller של Spring Boot עם הגדרות מ-env ומטריקות מ-Actuator, טסט ב-JUnit, image בשכבות על בסיס JRE, וארגז הכלים של jcmd לרגע שהשירות נתקע או שהזיכרון נגמר."),
  analogy: b("A Spring Boot service is a restaurant kitchen. The pom is the supplier list, Spring is the head chef who hands every cook the tools they need, Actuator is the window where the inspector can look in without stopping service, and jcmd is the camera you switch on when the orders stop coming out.",
             "שירות Spring Boot הוא מטבח של מסעדה. ה-pom הוא רשימת הספקים, Spring הוא השף הראשי שמחלק לכל טבח את הכלים שהוא צריך, Actuator הוא החלון שדרכו המפקח מסתכל פנימה בלי לעצור את השירות, ו-jcmd הוא המצלמה שמדליקים כשההזמנות מפסיקות לצאת."),
  sections: [
    sec("Maven or Gradle: layout, dependencies, tests", "כלי ה-build: מבנה, dependencies וטסטים",
      `<p>Every Java service has the same shape. Always run the wrapper (<code>./mvnw</code>, <code>./gradlew</code>): it pins the build tool version, so CI and your laptop agree.</p>${J_LAYOUT}<p><strong>Maven</strong> is XML and convention: <code>./mvnw package</code> runs compile, test and jar. <strong>Gradle</strong> is a Kotlin or Groovy script: faster with its build cache, more freedom, more ways to make a mess. Spring Boot projects use the starter parent, which picks compatible versions for you:</p>${J_POM}<p>A CVE scanner says "jackson-databind 2.x is vulnerable", and your pom doesn't mention it. It came in <em>transitively</em>. Find who pulled it:</p>${J_TREE}<p>Tests live in <code>src/test/java</code> and run on every <code>package</code>. JUnit 5 in two forms you will read all the time:</p>${J_TEST}<p>Spring adds slices: <code>@WebMvcTest</code> starts only the web layer, <code>@SpringBootTest</code> starts the whole app (slower). Testcontainers starts a real Postgres in Docker for the test.</p><blockquote>💡 The output of <code>spring-boot-maven-plugin</code> is a <strong>fat jar</strong>: your classes plus every dependency jar inside one file, runnable with <code>java -jar</code>. Easy to ship, bad for image layers (see below).</blockquote>`,
      `<p>לכל שירות Java יש אותו מבנה. תמיד מריצים את ה-wrapper (<code>./mvnw</code>, <code>./gradlew</code>): הוא נועל את גרסת כלי ה-build, וכך ה-CI והמחשב שלך מסכימים.</p>${J_LAYOUT}<p>הכלי <strong>Maven</strong> הוא XML ומוסכמות: <code>./mvnw package</code> מקמפל, מריץ טסטים ובונה jar. הכלי <strong>Gradle</strong> הוא סקריפט ב-Kotlin או ב-Groovy: מהיר יותר בזכות ה-build cache, נותן יותר חופש, וגם יותר דרכים לעשות בלגן. פרויקטים של Spring Boot יורשים מה-starter parent, שבוחר בשבילך גרסאות שמתאימות זו לזו:</p>${J_POM}<p>סורק ה-CVE מודיע שיש חולשה ב-jackson-databind, וה-pom שלך בכלל לא מזכיר אותו. הוא נכנס <em>בעקיפין</em>, כ-dependency של dependency. כך מוצאים מי הביא אותו:</p>${J_TREE}<p>הטסטים יושבים ב-<code>src/test/java</code> ורצים בכל <code>package</code>. אלה שתי הצורות של JUnit 5 שתקרא כל הזמן:</p>${J_TEST}<p>ל-Spring יש גם טסטים חלקיים: <code>@WebMvcTest</code> מעלה רק את שכבת ה-web, ו-<code>@SpringBootTest</code> מעלה את כל האפליקציה ולכן איטי יותר. עם Testcontainers הטסט מקבל Postgres אמיתי בתוך Docker.</p><blockquote>💡 הפלט של <code>spring-boot-maven-plugin</code> הוא <strong>fat jar</strong>: ה-classes שלך וכל ה-jars של ה-dependencies בקובץ אחד, שרץ עם <code>java -jar</code>. נוח לשלוח, אבל רע לשכבות של image, כמו שנראה בהמשך.</blockquote>`),
    sec("Code you read every day: streams, Optional, exceptions", "קוד שתקרא כל יום: streams, Optional ו-exceptions",
      `<p>The essentials lesson covered records, <code>==</code> and checked exceptions. Here is the code that fills most service classes:</p>${J_STREAMS}<ul><li><strong>Collections:</strong> <code>List</code>, <code>Map</code>, <code>Set</code> are interfaces; <code>ArrayList</code>, <code>HashMap</code> are the usual implementations. <code>List.of(...)</code> and <code>.toList()</code> return <em>immutable</em> lists: <code>add</code> throws <code>UnsupportedOperationException</code>.</li><li><strong>Streams</strong> are lazy and single-use, like a LINQ query that you can read only once. <code>parallelStream()</code> runs on the shared ForkJoin pool, which in a 2-CPU pod is one thread: rarely worth it in a service.</li><li><strong>Optional</strong> is a return type. Don't use it for fields or parameters, and never call <code>.get()</code> without a check.</li><li><strong>Stack traces:</strong> read the first line for the type and message, then scroll to the <em>last</em> <code>Caused by:</code>. That is the root cause, and it exists only if whoever wrapped the exception passed <code>e</code> along.</li></ul>`,
      `<p>שיעור היסודות כיסה records, את <code>==</code> ו-checked exceptions. זה הקוד שממלא את רוב ה-classes בשירות:</p>${J_STREAMS}<ul><li><strong>Collections:</strong> הטיפוסים <code>List</code>, <code>Map</code> ו-<code>Set</code> הם ממשקים, והמימושים הנפוצים הם <code>ArrayList</code> ו-<code>HashMap</code>. מה שחוזר מ-<code>List.of(...)</code> ומ-<code>.toList()</code> הוא רשימה <em>שאי אפשר לשנות</em>: קריאה ל-<code>add</code> זורקת <code>UnsupportedOperationException</code>.</li><li><strong>Streams</strong> הם עצלים ולשימוש חד-פעמי, כמו שאילתת LINQ שאפשר לקרוא רק פעם אחת. הפונקציה <code>parallelStream()</code> רצה על ה-ForkJoin pool המשותף, וב-pod של 2 CPU יש בו thread אחד. בשירות זה כמעט אף פעם לא שווה את זה.</li><li><strong>Optional</strong> נועד לערך החזרה. לא משתמשים בו לשדות או לפרמטרים, ואף פעם לא קוראים ל-<code>.get()</code> בלי בדיקה.</li><li><strong>קריאת stack trace:</strong> בשורה הראשונה יש את הסוג ואת ההודעה. אחר כך גוללים ל-<code>Caused by:</code> <em>האחרון</em>. זו סיבת השורש, והיא קיימת רק אם מי שעטף את ה-exception העביר הלאה את <code>e</code>.</li></ul>`),
    sec("A Spring Boot service: controller, config, Actuator", "שירות Spring Boot: controller, הגדרות ו-Actuator",
      `<p>Spring creates your classes (beans) and passes each one what its constructor asks for. That is dependency injection: no <code>new OrderService()</code> anywhere.</p>${J_CTRL}<p>Configuration comes from <code>application.yml</code>, and anything in the environment wins over the file. That is how the same image runs in dev and prod:</p>${J_YML}<p><strong>Actuator</strong> gives the operator's view:</p><table><tr><th>Endpoint</th><th>Use</th></tr><tr><td><code>/actuator/health/liveness</code></td><td>Kubernetes <code>livenessProbe</code>. Checks the app only, never the database.</td></tr><tr><td><code>/actuator/health/readiness</code></td><td><code>readinessProbe</code>. Goes down during startup and graceful shutdown.</td></tr><tr><td><code>/actuator/prometheus</code></td><td>Micrometer metrics: <code>http_server_requests_seconds</code>, <code>jvm_memory_used_bytes</code>, <code>hikaricp_connections_pending</code>. Needs <code>micrometer-registry-prometheus</code>.</td></tr></table><blockquote>⚠️ Don't expose <code>/actuator/*</code> to the internet. <code>env</code>, <code>heapdump</code> and <code>threaddump</code> leak secrets. Use a separate <code>management.server.port</code> that only the cluster can reach.</blockquote>`,
      `<p>ה-framework של Spring יוצר בעצמו את ה-classes שלך (beans) ומעביר לכל אחד את מה שה-constructor שלו מבקש. זה dependency injection: אין <code>new OrderService()</code> בשום מקום.</p>${J_CTRL}<p>ההגדרות מגיעות מ-<code>application.yml</code>, וכל מה שמוגדר ב-environment גובר על הקובץ. כך אותו image רץ גם ב-dev וגם ב-prod:</p>${J_YML}<p>הרכיב <strong>Actuator</strong> נותן את המבט של מי שמתפעל את השירות:</p><table><tr><th>Endpoint</th><th>שימוש</th></tr><tr><td><code>/actuator/health/liveness</code></td><td>בשביל <code>livenessProbe</code> ב-Kubernetes. בודק רק את האפליקציה, אף פעם לא את ה-DB.</td></tr><tr><td><code>/actuator/health/readiness</code></td><td>בשביל <code>readinessProbe</code>. יורד בזמן העלייה ובזמן graceful shutdown.</td></tr><tr><td><code>/actuator/prometheus</code></td><td>מטריקות של Micrometer, למשל <code>http_server_requests_seconds</code>, <code>jvm_memory_used_bytes</code> ו-<code>hikaricp_connections_pending</code>. צריך את <code>micrometer-registry-prometheus</code>.</td></tr></table><blockquote>⚠️ לא חושפים את <code>/actuator/*</code> לאינטרנט. הנקודות <code>env</code>, <code>heapdump</code> ו-<code>threaddump</code> מדליפות סודות. מגדירים <code>management.server.port</code> נפרד, שרק ה-cluster מגיע אליו.</blockquote>`),
    sec("Into a container image: layers, JRE, memory flags", "בניית image: שכבות, JRE ודגלי זיכרון",
      `<p>Copy the fat jar as one layer and every commit re-uploads 80 MB of dependencies that didn't change. Split it: dependencies first, your code last.</p>${J_DOCKER}<p>Or skip the Dockerfile:</p>${J_JIB}<ul><li><strong>JRE, not JDK,</strong> at runtime: no compiler, about half the size. The price: <code>jcmd</code> and <code>jstack</code> are not in the image (see the next section).</li><li><strong><code>MaxRAMPercentage=75</code></strong>: the default heap is 25% of the limit (essentials lesson). Leave the other 25% for metaspace, threads and direct buffers.</li><li><strong><code>ExitOnOutOfMemoryError</code></strong>: a JVM that hit OOM is half-alive. Let it die so Kubernetes restarts it, and keep the heap dump on a volume.</li></ul><p><code>./mvnw spring-boot:build-image</code> (Cloud Native Buildpacks) is a third way that also computes memory flags for you.</p>`,
      `<p>אם מעתיקים את ה-fat jar כשכבה אחת, כל commit מעלה מחדש 80 MB של dependencies שלא השתנו. לכן מפרקים אותו: קודם ה-dependencies, ובסוף הקוד שלך.</p>${J_DOCKER}<p>או בלי Dockerfile בכלל:</p>${J_JIB}<ul><li><strong>בזמן ריצה JRE ולא JDK:</strong> בלי קומפיילר, ובערך חצי מהגודל. המחיר: <code>jcmd</code> ו-<code>jstack</code> לא נמצאים ב-image, ועל זה בסעיף הבא.</li><li><strong>הדגל <code>MaxRAMPercentage=75</code>:</strong> ברירת המחדל של ה-heap היא 25% מה-limit, כמו שראינו ביסודות. את ה-25% הנותרים משאירים ל-metaspace, ל-threads ול-direct buffers.</li><li><strong>הדגל <code>ExitOnOutOfMemoryError</code>:</strong> JVM שקיבל OOM הוא חצי חי. נותנים לו למות כדי ש-Kubernetes יעלה אותו מחדש, ושומרים את ה-heap dump על volume.</li></ul><p>דרך שלישית היא <code>./mvnw spring-boot:build-image</code>, שבונה עם Cloud Native Buildpacks וגם מחשב בשבילך את דגלי הזיכרון.</p>`),
    sec("Debugging in production: dumps, JFR and the four OOMs", "דיבאג בפרודקשן: dumps, JFR וארבעת סוגי ה-OOM",
      `<p>The JDK ships the tools; everything goes through <code>jcmd &lt;pid&gt;</code>. In a container the JVM is usually PID 1.</p>${J_DEBUG}<p>No JDK in the image? Attach a debug container that shares the process namespace: <code>kubectl debug -it orders-7f9c --image=eclipse-temurin:25-jdk --target=app -- jcmd 1 Thread.print</code>. It needs the same user ID as the app.</p><table><tr><th>Symptom</th><th>What filled up</th><th>Next step</th></tr><tr><td><code>OutOfMemoryError: Java heap space</code></td><td>The heap</td><td>Heap dump, look for the biggest retained set (a cache with no limit, a list that never clears)</td></tr><tr><td><code>OutOfMemoryError: Metaspace</code></td><td>Class metadata</td><td>Class loader leak: redeploys inside one JVM, or a library generating classes</td></tr><tr><td><code>OutOfMemoryError: Direct buffer memory</code></td><td>Off-heap buffers (Netty, NIO)</td><td><code>-XX:MaxDirectMemorySize</code>, check for unreleased buffers</td></tr><tr><td><code>OOMKilled</code>, exit 137, no Java error</td><td>The container limit</td><td>Native Memory Tracking; heap + non-heap is bigger than the limit</td></tr></table><p>Hangs at low CPU: take three thread dumps 5 seconds apart. Threads in <code>BLOCKED</code> on the same lock, or all waiting in <code>HikariPool.getConnection</code>, tell you the story. High CPU: JFR or an async-profiler flame graph shows which method.</p>`,
      `<p>הכלים מגיעים עם ה-JDK, והכול עובר דרך <code>jcmd &lt;pid&gt;</code>. בקונטיינר ה-JVM הוא בדרך כלל PID 1.</p>${J_DEBUG}<p>אין JDK ב-image? מצמידים debug container שחולק את ה-process namespace:</p><pre>kubectl debug -it orders-7f9c --image=eclipse-temurin:25-jdk --target=app -- jcmd 1 Thread.print</pre><p>הוא צריך לרוץ עם אותו user ID כמו האפליקציה.</p><table><tr><th>סימפטום</th><th>מה התמלא</th><th>הצעד הבא</th></tr><tr><td><code>OutOfMemoryError: Java heap space</code></td><td>ה-heap</td><td>לוקחים heap dump ומחפשים את מה שמחזיק הכי הרבה זיכרון: cache בלי גבול, רשימה שאף פעם לא מתרוקנת</td></tr><tr><td><code>OutOfMemoryError: Metaspace</code></td><td>המטא-דאטה של ה-classes</td><td>דליפה של class loader: הרבה redeploys בתוך אותו JVM, או ספרייה שמייצרת classes</td></tr><tr><td><code>OutOfMemoryError: Direct buffer memory</code></td><td>באפרים מחוץ ל-heap, למשל של Netty או NIO</td><td>מגדירים <code>-XX:MaxDirectMemorySize</code> ובודקים באפרים שלא משוחררים</td></tr><tr><td><code>OOMKilled</code>, קוד 137, בלי שגיאת Java</td><td>ה-limit של הקונטיינר</td><td>מפעילים Native Memory Tracking: ה-heap ומה שמחוצה לו גדולים יחד מה-limit</td></tr></table><p>שירות תקוע עם CPU נמוך: לוקחים שלושה thread dumps בהפרש של 5 שניות. אם ה-threads נמצאים ב-<code>BLOCKED</code> על אותו lock, או שכולם מחכים ב-<code>HikariPool.getConnection</code>, יש לך את הסיפור. אם ה-CPU גבוה, הקלטת JFR או flame graph של async-profiler יראו באיזו מתודה.</p>`)
  ],
  handsOn: [
    { cmd: "./mvnw dependency:tree -Dincludes=com.fasterxml.jackson.core", what: b("Find which dependency pulled a library in. The first thing to run when a scanner flags a CVE you never added.", "למצוא איזה dependency הביא ספרייה מסוימת. הפקודה הראשונה כשסורק מסמן CVE בספרייה שלא הוספת.") },
    { cmd: "kubectl exec deploy/orders -- curl -s localhost:8080/actuator/prometheus | grep -E 'jvm_memory_used_bytes|hikaricp_connections_pending'", what: b("Heap and connection pool waits, straight from the pod.", "זיכרון ה-heap וההמתנות ל-connection pool, ישר מה-pod.") },
    { cmd: "jcmd 1 JFR.start duration=60s filename=/tmp/app.jfr && sleep 65 && ls -lh /tmp/app.jfr", what: b("Record one minute of CPU, allocations, locks and GC with about 1% overhead. Open the file in JDK Mission Control.", "הקלטה של דקה אחת: CPU, הקצאות, locks ו-GC, בתקורה של בערך 1%. פותחים את הקובץ ב-JDK Mission Control.") }
  ],
  mnemonic: b("Tree, YAML, layers, jcmd: find the dependency, override with env, split the jar, dump the threads.", "עץ, YAML, שכבות, jcmd: מוצאים את ה-dependency, דורסים עם env, מפרקים את ה-jar ולוקחים thread dump."),
  pitfalls: [
    b("A liveness probe that checks the database. The DB has a hiccup, Kubernetes restarts every pod at once, and they all warm up together.", "בדיקת liveness שבודקת את ה-DB. ל-DB יש שיהוק, Kubernetes מפעיל מחדש את כל ה-pods בבת אחת, וכולם מתחממים ביחד."),
    b("Catching an exception and throwing a new one without the cause. The log shows a message, and the real error is gone.", "תפיסת exception וזריקת exception חדש בלי ה-cause. בלוג יש הודעה, והשגיאה האמיתית נעלמה."),
    b("Shipping the fat jar as one image layer: every build pushes and pulls the full 100 MB again.", "שליחת ה-fat jar כשכבה אחת ב-image: כל build דוחף ומושך מחדש את כל ה-100 MB."),
    b("Running <code>jmap -histo:live</code> or a heap dump on a busy pod. Both pause the JVM; a 4 GB heap dump can freeze it for seconds and fail the liveness probe.", "הרצת <code>jmap -histo:live</code> או heap dump על pod עמוס. שניהם עוצרים את ה-JVM, ו-heap dump של 4 GB יכול להקפיא אותו לכמה שניות ולהכשיל את בדיקת ה-liveness.")
  ],
  interview: [
    { q: b("A Spring Boot service stops answering, CPU is near zero, the pod is Running. What do you do?", "שירות Spring Boot מפסיק לענות, ה-CPU כמעט אפס וה-pod במצב Running. מה אתה עושה?"), a: b("Low CPU means threads are waiting. I take two or three thread dumps a few seconds apart with jcmd Thread.print and look at what the request threads are doing: waiting for a Hikari connection, blocked on one lock, or stuck in an HTTP call with no timeout. Then I check hikaricp_connections_pending and the downstream latency to confirm, and fix the cause: a timeout, a bigger or freed pool, or the slow query.", "CPU נמוך אומר שה-threads מחכים. אני לוקח שניים או שלושה thread dumps בהפרש של כמה שניות עם jcmd Thread.print, ובודק מה ה-threads של הבקשות עושים: מחכים ל-connection מ-Hikari, חסומים על אותו lock, או תקועים בקריאת HTTP בלי timeout. אחר כך מאמת עם hikaricp_connections_pending ועם ה-latency של התלויות, ומתקן את הסיבה: timeout, pool גדול יותר או כזה שמשחררים בו חיבורים, או השאילתה האיטית.") },
    { q: b("How do you build a small, fast-to-push image for a Spring Boot app?", "איך בונים image קטן ומהיר לדחיפה לאפליקציית Spring Boot?"), a: b("Multi-stage build: compile with the JDK, run on a JRE image as non-root. Extract the jar into layers so dependencies are a cached layer and only the application layer changes per commit; Jib or buildpacks do the same without a Dockerfile. Set MaxRAMPercentage around 75 and ExitOnOutOfMemoryError.", "build בכמה שלבים: מקמפלים עם JDK ומריצים על image של JRE, לא כ-root. מפרקים את ה-jar לשכבות, כך שה-dependencies הם שכבה שנשמרת ב-cache ורק שכבת האפליקציה משתנה בכל commit. Jib או buildpacks עושים את אותו הדבר בלי Dockerfile. מגדירים MaxRAMPercentage של בערך 75 ו-ExitOnOutOfMemoryError.") },
    { q: b("Pod is OOMKilled, no Java error in the logs. Heap dump or not?", "ה-pod קיבל OOMKilled ואין שגיאת Java בלוגים. לוקחים heap dump?"), a: b("Not first. No OutOfMemoryError means the heap was not the part that grew past the limit. I compare the container's working set with heap used, start the JVM with -XX:NativeMemoryTracking=summary and read jcmd VM.native_memory, and look for many threads, direct buffers or metaspace growth.", "לא כצעד ראשון. אם אין OutOfMemoryError, ה-heap הוא לא מה שעבר את ה-limit. אני משווה את ה-working set של הקונטיינר ל-heap שבשימוש, מעלה את ה-JVM עם -XX:NativeMemoryTracking=summary וקורא את jcmd VM.native_memory, ומחפש הרבה threads, direct buffers או metaspace שגדל.") }
  ],
  quiz: [
    { q: b("A scanner flags a library that is not in your pom.xml. What do you run?", "סורק מסמן ספרייה שלא מופיעה ב-pom.xml שלך. מה מריצים?"), options: [b("<code>./mvnw clean</code>", "<code>./mvnw clean</code>"), b("<code>./mvnw dependency:tree</code>", "<code>./mvnw dependency:tree</code>"), b("<code>jcmd 1 VM.flags</code>", "<code>jcmd 1 VM.flags</code>"), b("<code>java -version</code>", "<code>java -version</code>")], answer: 1, explain: b("It is a transitive dependency; the tree shows which direct dependency brought it.", "זה dependency עקיף, והעץ מראה איזה dependency ישיר הביא אותו.") },
    { q: b("In the pod, <code>SPRING_DATASOURCE_URL</code> is set and application.yml has another URL. Which wins?", "ב-pod מוגדר <code>SPRING_DATASOURCE_URL</code>, וב-application.yml יש כתובת אחרת. מי מנצח?"), options: [b("The file", "הקובץ"), b("The env var", "משתנה הסביבה"), b("Startup fails", "העלייה נכשלת"), b("The first one alphabetically", "הראשון לפי סדר אלפביתי")], answer: 1, explain: b("Environment variables rank above application.yml, so one image serves every environment.", "משתני סביבה גוברים על application.yml, וכך image אחד משרת את כל הסביבות.") },
    { q: b("Which liveness endpoint is right for Kubernetes?", "איזה endpoint מתאים ל-liveness ב-Kubernetes?"), options: [b("<code>/actuator/health</code> including the DB check", "<code>/actuator/health</code> כולל בדיקת ה-DB"), b("<code>/actuator/health/liveness</code>", "<code>/actuator/health/liveness</code>"), b("<code>/actuator/env</code>", "<code>/actuator/env</code>"), b("<code>/orders/1</code>", "<code>/orders/1</code>")], answer: 1, explain: b("Liveness should check only the process. A DB outage must not restart every pod.", "בדיקת liveness צריכה לבדוק רק את התהליך. תקלה ב-DB לא אמורה להפעיל מחדש את כל ה-pods.") },
    { q: b("The log says <code>OutOfMemoryError: Metaspace</code>. What leaked?", "בלוג כתוב <code>OutOfMemoryError: Metaspace</code>. מה דלף?"), options: [b("Objects in the heap", "אובייקטים ב-heap"), b("Class metadata, often through class loaders", "מטא-דאטה של classes, בדרך כלל דרך class loaders"), b("Network sockets", "sockets של רשת"), b("Container disk", "הדיסק של הקונטיינר")], answer: 1, explain: b("Metaspace holds loaded classes, outside the heap.", "ה-metaspace מחזיק את ה-classes שנטענו, מחוץ ל-heap.") }
  ],
  related: ["lang-java-essentials", "jvm-dotnet-go-web", "runtime-threads-in-containers", "container-slim-images", "obs-profiling-synthetics", "pr-unit-testing-craft", "k8s-probes"]
});

// ------------------------------------------------------------------ C# hands-on
const C_CLI = pre(`
dotnet new sln -n Orders
dotnet new webapi -n Orders.Api -o src/Orders.Api          # minimal API template
dotnet new xunit  -n Orders.Tests -o tests/Orders.Tests
dotnet sln add src/Orders.Api tests/Orders.Tests
dotnet add tests/Orders.Tests reference src/Orders.Api
dotnet add src/Orders.Api package Npgsql.EntityFrameworkCore.PostgreSQL
dotnet build && dotnet test
dotnet list package --vulnerable --include-transitive       # NuGet CVE check`);
const C_CSPROJ = pre(`
<Project Sdk="Microsoft.NET.Sdk.Web">
  <PropertyGroup>
    <TargetFramework>net10.0</TargetFramework>
    <Nullable>enable</Nullable>
    <TreatWarningsAsErrors>true</TreatWarningsAsErrors>
  </PropertyGroup>
  <ItemGroup>
    <PackageReference Include="Npgsql.EntityFrameworkCore.PostgreSQL" Version="10.0.0" />
  </ItemGroup>
</Project>`);
const C_TEST = pre(`
public class PricingTests
{
    [Fact]
    public void AddsTax() => Assert.Equal(110m, Pricing.WithTax(100m));

    [Theory]
    [InlineData(0, 0)]
    [InlineData(250, 275)]
    public void Table(decimal net, decimal gross) => Assert.Equal(gross, Pricing.WithTax(net));
}

// Whole API in memory, real HTTP pipeline (Microsoft.AspNetCore.Mvc.Testing)
public class ApiTests(WebApplicationFactory<Program> f) : IClassFixture<WebApplicationFactory<Program>>
{
    [Fact]
    public async Task Health_is_ok() =>
        (await f.CreateClient().GetAsync("/healthz/live")).EnsureSuccessStatusCode();
}`);
const C_CONFIG = pre(`
// appsettings.json
{ "Orders": { "PaymentTimeout": "00:00:02", "MaxItems": 50 },
  "ConnectionStrings": { "Db": "Host=localhost;Database=orders" } }

// In the pod, env vars win; ":" becomes "__"
//   Orders__MaxItems=80   ConnectionStrings__Db=Host=db;Database=orders

public sealed class OrdersOptions
{
    [Range(1, 500)] public int MaxItems { get; init; }
    public TimeSpan PaymentTimeout { get; init; }
}

builder.Services.AddOptions<OrdersOptions>()
    .BindConfiguration("Orders")
    .ValidateDataAnnotations()
    .ValidateOnStart();                       // bad config = pod fails at startup, not at 3am

builder.Services.AddSingleton<IClock, SystemClock>();   // one for the app
builder.Services.AddScoped<OrderService>();             // one per request
builder.Services.AddDbContext<OrdersDb>(o =>
    o.UseNpgsql(builder.Configuration.GetConnectionString("Db")));`);
const C_API = pre(`
var builder = WebApplication.CreateBuilder(args);

builder.Services.AddHealthChecks()
    .AddDbContextCheck<OrdersDb>(tags: ["ready"]);

builder.Services.AddOpenTelemetry()
    .ConfigureResource(r => r.AddService("orders-api"))
    .WithTracing(t => t.AddAspNetCoreInstrumentation()
                       .AddHttpClientInstrumentation()
                       .AddOtlpExporter())         // OTEL_EXPORTER_OTLP_ENDPOINT
    .WithMetrics(m => m.AddAspNetCoreInstrumentation()
                       .AddRuntimeInstrumentation()
                       .AddOtlpExporter());

var app = builder.Build();

app.MapGet("/orders/{id:long}", async (long id, OrderService svc, CancellationToken ct) =>
    await svc.FindAsync(id, ct) is { } o ? Results.Ok(o) : Results.NotFound());

app.MapHealthChecks("/healthz/live", new() { Predicate = _ => false });  // process only
app.MapHealthChecks("/healthz/ready", new() { Predicate = c => c.Tags.Contains("ready") });

app.Run();

public partial class Program { }   // lets WebApplicationFactory<Program> find it`);
const C_EF = pre(`
public class OrdersDb(DbContextOptions<OrdersDb> o) : DbContext(o)
{
    public DbSet<Order> Orders => Set<Order>();
    public DbSet<Customer> Customers => Set<Customer>();
}

// N+1: one query for the orders, then one per order for its customer
var orders = await db.Orders.Where(o => o.Day == today).ToListAsync(ct);
foreach (var o in orders)
    o.Customer = await db.Customers.FindAsync([o.CustomerId], ct);   // 500 orders = 501 queries

// Fix: one query with a JOIN, or project only what you need
var rows = await db.Orders.AsNoTracking()
    .Where(o => o.Day == today)
    .Select(o => new { o.Id, o.Total, Customer = o.Customer.Name })
    .ToListAsync(ct);`);
const C_MIG = pre(`
dotnet ef migrations add AddOrderDay                 # generates C# in Migrations/
dotnet ef migrations script --idempotent -o up.sql   # what DBAs and pipelines review
dotnet ef migrations bundle -o efbundle              # one binary a Job can run`);
const C_PUBLISH = pre(`
# .NET 8+: the SDK builds the image itself, no Dockerfile
dotnet publish src/Orders.Api -c Release -t:PublishContainer \\
  -p:ContainerRepository=shop/orders-api \\
  -p:ContainerImageTag=1.4.0 \\
  -p:ContainerFamily=noble-chiseled        # Ubuntu chiseled: no shell, non-root

# Or a Dockerfile
FROM mcr.microsoft.com/dotnet/sdk:10.0 AS build
WORKDIR /src
COPY . .
RUN dotnet publish src/Orders.Api -c Release -o /app
FROM mcr.microsoft.com/dotnet/aspnet:10.0-noble-chiseled
WORKDIR /app
COPY --from=build /app .
ENTRYPOINT ["dotnet", "Orders.Api.dll"]`);
const C_DEBUG = pre(`
dotnet-counters monitor -p 1 --counters System.Runtime,Microsoft.AspNetCore.Hosting
dotnet-trace collect -p 1 --duration 00:00:00:30        # CPU and events -> .nettrace
dotnet-gcdump collect -p 1                              # managed heap graph only, small
dotnet-dump collect -p 1                                # full process dump

dotnet-dump analyze core_20261221_101500
> threadpool                 # queue length, worker threads
> clrstack -all              # every managed thread's stack
> dumpheap -stat             # objects by type and bytes`);
INFRA.lessons.push({
  id: "lang-csharp-hands-on", track: "languages", order: 10, icon: "🛠", level: 2, minutes: 18, tags: ["dotnet"],
  title: b("C# Hands-On: Build, Ship and Debug an ASP.NET Core Service", "C# בידיים: לבנות, לשלוח ולדבג שירות ASP.NET Core"),
  tldr: b("After the essentials, this is what you touch on a real .NET service: the dotnet CLI and csproj, DI and the options pattern with env overrides, a minimal API with health checks and OpenTelemetry, enough EF Core to spot N+1, xUnit, a chiseled image straight from dotnet publish, and the dotnet-counters, trace, dump and gcdump tools.",
          "אחרי היסודות, זה מה שנוגעים בו בשירות .NET אמיתי: ה-CLI של dotnet וקובץ ה-csproj, DI ותבנית ה-options עם דריסה מ-env, minimal API עם health checks ו-OpenTelemetry, מספיק EF Core כדי לזהות N+1, טסטים ב-xUnit, image מסוג chiseled ישר מ-dotnet publish, והכלים dotnet-counters, trace, dump ו-gcdump."),
  analogy: b("An ASP.NET Core app is an airport. Program.cs is the ground plan that says where every counter is. The DI container is staffing: one control tower for everyone (singleton), one check-in agent per passenger (scoped). Health checks are the departures board, and dotnet-counters is the control room screen you watch when queues build up.",
             "אפליקציית ASP.NET Core היא שדה תעופה. הקובץ Program.cs הוא תוכנית הבנייה שאומרת איפה כל דלפק. ה-DI container הוא מחלקת כוח אדם: מגדל פיקוח אחד לכולם (singleton), ופקיד צ'ק-אין אחד לכל נוסע (scoped). ה-health checks הם לוח ההמראות, ו-dotnet-counters הוא המסך בחדר הבקרה שמסתכלים עליו כשהתורים מתארכים."),
  sections: [
    sec("The dotnet CLI, csproj and tests", "ה-CLI של dotnet, קובץ ה-csproj והטסטים",
      `<p>One CLI does everything: create, restore NuGet packages, build, test, publish. A typical repo is one solution with <code>src/</code> and <code>tests/</code>:</p>${C_CLI}<p>The <code>.csproj</code> is short XML. <code>Sdk="Microsoft.NET.Sdk.Web"</code> brings ASP.NET Core; the target framework is the runtime version.</p>${C_CSPROJ}<p>Pin the SDK with <code>global.json</code> and, for many projects, move versions to <code>Directory.Packages.props</code> (central package management), the .NET version of Maven's parent pom.</p><p>Tests with xUnit: <code>[Fact]</code> is one case, <code>[Theory]</code> a table. <code>WebApplicationFactory</code> runs the whole API in memory, no port, no container:</p>${C_TEST}`,
      `<p>CLI אחד עושה הכול: יוצר פרויקטים, מוריד חבילות NuGet, בונה, מריץ טסטים ומפרסם. repo טיפוסי הוא solution אחד עם <code>src/</code> ו-<code>tests/</code>:</p>${C_CLI}<p>קובץ ה-<code>.csproj</code> הוא XML קצר. השורה <code>Sdk="Microsoft.NET.Sdk.Web"</code> מביאה את ASP.NET Core, וה-target framework הוא גרסת ה-runtime.</p>${C_CSPROJ}<p>את גרסת ה-SDK נועלים עם <code>global.json</code>. כשיש הרבה פרויקטים, מעבירים את הגרסאות ל-<code>Directory.Packages.props</code> (ניהול חבילות מרכזי), המקבילה של ה-parent pom ב-Maven.</p><p>טסטים ב-xUnit: <code>[Fact]</code> הוא מקרה אחד ו-<code>[Theory]</code> הוא טבלה. בעזרת <code>WebApplicationFactory</code> כל ה-API רץ בזיכרון, בלי port ובלי קונטיינר:</p>${C_TEST}`),
    sec("Dependency injection and configuration", "הזרקת תלויות והגדרות",
      `<p>Everything is registered in <code>Program.cs</code> and handed out by constructor. Configuration is layered, last wins: <code>appsettings.json</code> → <code>appsettings.{Environment}.json</code> → environment variables → command line. A nested key <code>Orders:MaxItems</code> becomes the env var <code>Orders__MaxItems</code>.</p>${C_CONFIG}<ul><li><strong>Options pattern:</strong> bind a section to a typed class and validate it at startup. Inject <code>IOptions&lt;T&gt;</code> (fixed), or <code>IOptionsMonitor&lt;T&gt;</code> if it may change at runtime.</li><li><strong>Lifetimes:</strong> singleton, scoped (one per HTTP request), transient (new every time). <code>DbContext</code> is scoped. The essentials lesson covers the scoped-in-singleton trap.</li><li><strong>Secrets:</strong> not in <code>appsettings.json</code>. Env vars from a Kubernetes Secret, or a Key Vault configuration provider.</li></ul>`,
      `<p>הכול נרשם ב-<code>Program.cs</code> ומגיע לכל class דרך ה-constructor. ההגדרות בנויות בשכבות, והאחרונה מנצחת: <code>appsettings.json</code> ← <code>appsettings.{Environment}.json</code> ← משתני סביבה ← שורת הפקודה. מפתח מקונן כמו <code>Orders:MaxItems</code> הופך למשתנה הסביבה <code>Orders__MaxItems</code>.</p>${C_CONFIG}<ul><li><strong>תבנית ה-options:</strong> קושרים section ל-class עם טיפוסים ובודקים אותו בעלייה. מזריקים <code>IOptions&lt;T&gt;</code> לערך קבוע, או <code>IOptionsMonitor&lt;T&gt;</code> אם הוא עשוי להשתנות בזמן ריצה.</li><li><strong>אורך חיים:</strong> singleton, scoped (אחד לכל בקשת HTTP) ו-transient (חדש בכל פעם). ה-<code>DbContext</code> הוא scoped. את המלכודת של scoped בתוך singleton כיסינו ביסודות.</li><li><strong>סודות:</strong> לא ב-<code>appsettings.json</code>. משתמשים במשתני סביבה מ-Secret של Kubernetes, או ב-configuration provider של Key Vault.</li></ul>`),
    sec("A minimal API with health checks and OpenTelemetry", "שירות קטן: minimal API, health checks ו-OpenTelemetry",
      `<p>The <code>webapi</code> template gives a minimal API: routes as lambdas in <code>Program.cs</code>, parameters injected by type. Add two health endpoints and OpenTelemetry, and the service is ready for a cluster:</p>${C_API}<ul><li><strong>Live vs ready:</strong> <code>Predicate = _ =&gt; false</code> runs no checks, so liveness answers 200 while the process can serve. Readiness includes the DB check.</li><li><strong>OpenTelemetry:</strong> traces for every request and outgoing <code>HttpClient</code> call, plus runtime metrics (GC, thread pool), sent over OTLP to a collector. The endpoint comes from <code>OTEL_EXPORTER_OTLP_ENDPOINT</code>, so no code change between environments.</li><li><strong>CancellationToken:</strong> accept it and pass it down. When a client disconnects or the pod shuts down, the DB query stops too.</li></ul>`,
      `<p>התבנית <code>webapi</code> נותנת minimal API: ה-routes הם lambdas בתוך <code>Program.cs</code>, והפרמטרים מוזרקים לפי טיפוס. מוסיפים שני endpoints של health ואת OpenTelemetry, והשירות מוכן ל-cluster:</p>${C_API}<ul><li><strong>ההבדל בין live ל-ready:</strong> עם <code>Predicate = _ =&gt; false</code> לא רצה אף בדיקה, ולכן ה-liveness מחזיר 200 כל עוד התהליך מסוגל לענות. ה-readiness כולל את בדיקת ה-DB.</li><li><strong>מעקב עם OpenTelemetry:</strong> trace לכל בקשה ולכל קריאה יוצאת של <code>HttpClient</code>, ועוד מטריקות של ה-runtime כמו GC ו-thread pool. הכול נשלח ב-OTLP ל-collector. הכתובת מגיעה מ-<code>OTEL_EXPORTER_OTLP_ENDPOINT</code>, ולכן אין שינוי קוד בין סביבות.</li><li><strong>ביטול בקשות עם CancellationToken:</strong> מקבלים אותו ומעבירים הלאה. כשהלקוח מתנתק או שה-pod נכבה, גם השאילתה ל-DB נעצרת.</li></ul>`),
    sec("EF Core at reading level: DbContext, migrations, N+1", "לקרוא EF Core: DbContext, migrations ו-N+1",
      `<p>You may not write EF Core every day, but you will read it in incident reviews. A <code>DbContext</code> is one unit of work with its own change tracker; a <code>DbSet&lt;T&gt;</code> is a table. LINQ on it becomes SQL.</p>${C_EF}<p>How to spot N+1 in production: the DB shows thousands of identical small queries, and the endpoint's latency grows with the size of the list. Turn on SQL logging with <code>"Microsoft.EntityFrameworkCore.Database.Command": "Information"</code> in a test environment and count.</p><p>Migrations are C# classes that change the schema:</p>${C_MIG}<blockquote>⚠️ Don't call <code>db.Database.Migrate()</code> at app startup with 10 replicas: they race on the same schema. Run the script or bundle once, as a pipeline step or a Kubernetes Job before the rollout.</blockquote>`,
      `<p>אולי לא תכתוב EF Core כל יום, אבל תקרא אותו בתחקירים. <code>DbContext</code> הוא יחידת עבודה אחת עם change tracker משלה, ו-<code>DbSet&lt;T&gt;</code> הוא טבלה. LINQ עליו הופך ל-SQL.</p>${C_EF}<p>איך מזהים N+1 בפרודקשן: ב-DB רואים אלפי שאילתות קטנות וזהות, וה-latency של ה-endpoint גדל עם אורך הרשימה. בסביבת בדיקות מפעילים לוג של SQL עם <code>"Microsoft.EntityFrameworkCore.Database.Command": "Information"</code> וסופרים.</p><p>ה-migrations הם classes ב-C# שמשנים את הסכמה:</p>${C_MIG}<blockquote>⚠️ לא קוראים ל-<code>db.Database.Migrate()</code> בעליית האפליקציה כשיש 10 replicas: כולן מתחרות על אותה סכמה. מריצים את הסקריפט או את ה-bundle פעם אחת, כשלב ב-pipeline או כ-Job של Kubernetes לפני ה-rollout.</blockquote>`),
    sec("Publishing a container: chiseled, trimming, AOT", "פרסום לקונטיינר: chiseled, trimming ו-AOT",
      `${C_PUBLISH}<ul><li><strong>Chiseled</strong> images hold only the runtime's files: about 110 MB for <code>aspnet</code> instead of about 220 MB, no shell, no package manager, a non-root user (UID 1654). Fewer CVEs to triage. Debug with <code>kubectl debug</code>, not <code>exec</code>.</li><li><strong>Trimming</strong> (<code>PublishTrimmed</code>) removes unused code from a self-contained app. Reflection-heavy code can break, and the build warns where.</li><li><strong>Native AOT</strong> (<code>PublishAot</code>) compiles to one native binary: starts in tens of milliseconds and uses less memory. The trade-off: no runtime code generation, JSON needs source generators, EF Core and many libraries are limited, and peak throughput can be lower than JIT with dynamic PGO. Good for functions, sidecars and CLIs; for a busy API the JIT is often the better deal.</li></ul>`,
      `${C_PUBLISH}<ul><li><strong>Chiseled:</strong> ה-images האלה מכילים רק את הקבצים של ה-runtime. בערך 110 MB ל-<code>aspnet</code> במקום בערך 220 MB, בלי shell, בלי package manager, ועם משתמש שאינו root (UID 1654). פחות CVEs לטפל בהם. מדבגים עם <code>kubectl debug</code> ולא עם <code>exec</code>.</li><li><strong>קיצוץ קוד, Trimming</strong> (<code>PublishTrimmed</code>) מוחק קוד שלא בשימוש מאפליקציה self-contained. קוד שנשען על reflection עלול להישבר, וה-build מזהיר איפה.</li><li><strong>קומפילציה מראש, Native AOT</strong> (<code>PublishAot</code>) מקמפל לקובץ native אחד: עולה בעשרות אלפיות שנייה וצורך פחות זיכרון. המחיר: אין יצירת קוד בזמן ריצה, JSON צריך source generators, ל-EF Core ולהרבה ספריות יש מגבלות, ומהירות השיא יכולה להיות נמוכה מ-JIT עם dynamic PGO. מתאים ל-functions, ל-sidecars ול-CLIs. ל-API עמוס ה-JIT הוא לרוב העסקה הטובה יותר.</li></ul>`),
    sec("Debugging in production and thread pool starvation", "דיבאג בפרודקשן ו-thread pool starvation",
      `<p>Install once with <code>dotnet tool install -g dotnet-counters</code> (same for the others). They talk to the runtime over a diagnostics socket in <code>/tmp</code>, so in a chiseled pod run them from a debug container with <code>--target</code>, or a sidecar that shares <code>/tmp</code>.</p>${C_DEBUG}<table><tr><th>Tool</th><th>When</th></tr><tr><td><code>dotnet-counters</code></td><td>First look: CPU, GC heap, exceptions per second, thread pool queue and thread count, requests per second.</td></tr><tr><td><code>dotnet-trace</code></td><td>High CPU or slow code: a sampled trace, opened in PerfView, Visual Studio or as speedscope.</td></tr><tr><td><code>dotnet-gcdump</code></td><td>Memory grows: which types hold the heap. Small file, but it forces a full GC.</td></tr><tr><td><code>dotnet-dump</code></td><td>Hang or deadlock: every thread's stack and every object. Big file; it contains secrets, so treat it like one.</td></tr></table><p><strong>Starvation signs, all together:</strong> latency in seconds with low CPU; the thread pool queue length climbs; the thread count grows slowly, a thread or two per second; Kestrel logs <em>"the heartbeat has been running for … which is longer than 00:00:01. This could be caused by thread pool starvation"</em>. In the dump, <code>clrstack -all</code> shows dozens of threads in <code>Task.Wait</code> or <code>GetResult</code>. Find the <code>.Result</code> on that path and make it async.</p>`,
      `<p>מתקינים פעם אחת עם <code>dotnet tool install -g dotnet-counters</code>, וכך גם את השאר. הכלים מדברים עם ה-runtime דרך socket של diagnostics בתוך <code>/tmp</code>. לכן ב-pod מסוג chiseled מריצים אותם מ-debug container עם <code>--target</code>, או מ-sidecar שחולק את <code>/tmp</code>.</p>${C_DEBUG}<table><tr><th>כלי</th><th>מתי</th></tr><tr><td><code>dotnet-counters</code></td><td>מבט ראשון: CPU, ה-GC heap, exceptions בשנייה, התור ומספר ה-threads של ה-thread pool, ובקשות בשנייה.</td></tr><tr><td><code>dotnet-trace</code></td><td>CPU גבוה או קוד איטי: trace מדוגם, שפותחים ב-PerfView, ב-Visual Studio או כ-speedscope.</td></tr><tr><td><code>dotnet-gcdump</code></td><td>הזיכרון גדל: אילו טיפוסים מחזיקים את ה-heap. קובץ קטן, אבל הוא מכריח GC מלא.</td></tr><tr><td><code>dotnet-dump</code></td><td>שירות תקוע או deadlock: ה-stack של כל thread וכל אובייקט. קובץ גדול שמכיל סודות, ומתייחסים אליו בהתאם.</td></tr></table><p><strong>סימני starvation, כולם יחד:</strong> latency של שניות עם CPU נמוך. אורך התור של ה-thread pool מטפס. מספר ה-threads גדל לאט, thread או שניים בשנייה. ב-Kestrel מופיעה אזהרה ש-heartbeat רץ יותר משנייה, ושהסיבה יכולה להיות thread pool starvation. ב-dump, הפקודה <code>clrstack -all</code> מראה עשרות threads בתוך <code>Task.Wait</code> או <code>GetResult</code>. מוצאים את ה-<code>.Result</code> במסלול הזה והופכים אותו ל-async.</p>`)
  ],
  handsOn: [
    { cmd: "dotnet new webapi -n Orders.Api && dotnet run --project Orders.Api", what: b("A running minimal API in two commands. Open the URL it prints and try <code>/weatherforecast</code>.", "minimal API שרץ, בשתי פקודות. פותחים את הכתובת שהוא מדפיס ומנסים את <code>/weatherforecast</code>.") },
    { cmd: "dotnet publish -c Release -t:PublishContainer -p:ContainerFamily=noble-chiseled && docker images | head -3", what: b("Build a chiseled image without a Dockerfile and compare its size with the sdk image.", "לבנות image מסוג chiseled בלי Dockerfile, ולהשוות את הגודל שלו ל-image של sdk.") },
    { cmd: "dotnet-counters monitor -n Orders.Api --counters System.Runtime", what: b("Watch the thread pool queue and GC live while you send load with a tool like <code>hey</code> or k6.", "לעקוב בזמן אמת אחרי התור של ה-thread pool ואחרי ה-GC, בזמן ששולחים עומס עם כלי כמו <code>hey</code> או k6.") }
  ],
  mnemonic: b("New, bind, map, publish, count: dotnet new, options binding, MapHealthChecks, PublishContainer, dotnet-counters.", "יוצרים, קושרים, ממפים, מפרסמים וסופרים: dotnet new, קישור options, MapHealthChecks, PublishContainer ו-dotnet-counters."),
  pitfalls: [
    b("Running EF migrations from <code>Program.cs</code> on every replica. Rollouts race on the schema; run them once, before the rollout.", "הרצת migrations של EF מתוך <code>Program.cs</code> בכל replica. ה-rollouts מתחרים על הסכמה. מריצים אותם פעם אחת, לפני ה-rollout."),
    b("A loop that touches a navigation property or queries per item: N+1. Use <code>Include</code> or a <code>Select</code> projection.", "לולאה שניגשת ל-navigation property או מריצה שאילתה לכל פריט: זה N+1. משתמשים ב-<code>Include</code> או ב-projection עם <code>Select</code>."),
    b("Config keys with a single underscore in env (<code>Orders_MaxItems</code>). They are silently ignored; nested keys need <code>__</code>.", "מפתחות הגדרה במשתני סביבה עם קו תחתון אחד (<code>Orders_MaxItems</code>). הם פשוט לא נקראים, בלי שגיאה. מפתח מקונן צריך <code>__</code>."),
    b("Turning on Native AOT for an API that uses EF Core and reflection-based JSON. It builds with warnings and fails at runtime.", "הפעלת Native AOT ל-API שמשתמש ב-EF Core וב-JSON מבוסס reflection. ה-build עובר עם אזהרות, והשירות נכשל בזמן ריצה.")
  ],
  interview: [
    { q: b("How do you configure one ASP.NET Core image for dev, staging and prod?", "איך מגדירים image אחד של ASP.NET Core ל-dev, staging ו-prod?"), a: b("Defaults in appsettings.json, per-environment values from env vars set by the Deployment (Orders__MaxItems, ConnectionStrings__Db), secrets from a Kubernetes Secret or Key Vault. Bind sections to options classes with ValidateOnStart so a bad value fails the pod at startup and the rollout stops.", "ברירות מחדל ב-appsettings.json, ערכים לכל סביבה ממשתני סביבה שה-Deployment מגדיר (Orders__MaxItems, ConnectionStrings__Db), וסודות מ-Secret של Kubernetes או מ-Key Vault. קושרים sections ל-options classes עם ValidateOnStart, כך שערך שגוי מכשיל את ה-pod בעלייה וה-rollout נעצר.") },
    { q: b("An endpoint got slow as the customer list grew. CPU is fine. Where do you look?", "endpoint נעשה איטי ככל שרשימת הלקוחות גדלה. ה-CPU בסדר. איפה מחפשים?"), a: b("Latency that scales with list size smells of N+1. I look at the trace: hundreds of short DB spans under one request confirm it. In the code I find a loop that queries or lazy-loads per item, and replace it with one query using Include or a Select projection, plus AsNoTracking for reads.", "latency שגדל עם אורך הרשימה מריח כמו N+1. אני מסתכל ב-trace: מאות spans קצרים של DB תחת בקשה אחת מאשרים את זה. בקוד אני מוצא לולאה ששולחת שאילתה או טוענת lazy לכל פריט, ומחליף אותה בשאילתה אחת עם Include או projection עם Select, ועוד AsNoTracking לקריאות.") },
    { q: b("Native AOT or JIT for a new service?", "Native AOT או JIT לשירות חדש?"), a: b("AOT when start time and memory dominate: scale-to-zero, functions, sidecars, CLIs, and the code avoids reflection. JIT for a long-running, busy API that uses EF Core and many libraries: full compatibility and higher peak throughput thanks to tiered compilation and dynamic PGO.", "AOT כשזמן העלייה והזיכרון הם העיקר: scale-to-zero, functions, sidecars ו-CLIs, וכשהקוד לא נשען על reflection. JIT ל-API עמוס שרץ לאורך זמן ומשתמש ב-EF Core ובהרבה ספריות: תאימות מלאה ומהירות שיא גבוהה יותר בזכות tiered compilation ו-dynamic PGO.") }
  ],
  quiz: [
    { q: b("Which env var overrides <code>Orders:MaxItems</code>?", "איזה משתנה סביבה דורס את <code>Orders:MaxItems</code>?"), options: [b("<code>Orders_MaxItems</code>", "<code>Orders_MaxItems</code>"), b("<code>Orders__MaxItems</code>", "<code>Orders__MaxItems</code>"), b("<code>ORDERS.MAXITEMS</code>", "<code>ORDERS.MAXITEMS</code>"), b("<code>MaxItems</code>", "<code>MaxItems</code>")], answer: 1, explain: b("A double underscore stands for the colon in nested keys.", "קו תחתון כפול מחליף את הנקודתיים במפתח מקונן.") },
    { q: b("What should the liveness endpoint check?", "מה צריכה בדיקת ה-liveness לבדוק?"), options: [b("The database", "את ה-DB"), b("Every downstream API", "את כל ה-APIs שהשירות קורא להם"), b("Only that the process can answer", "רק שהתהליך מסוגל לענות"), b("Disk space", "מקום פנוי בדיסק")], answer: 2, explain: b("Dependencies belong in readiness. A DB outage should take pods out of the Service, not restart them.", "התלויות שייכות ל-readiness. תקלה ב-DB צריכה להוציא pods מה-Service, לא להפעיל אותם מחדש.") },
    { q: b("Latency 4 s, CPU 8%, thread count rising one per second. Which tool first?", "latency של 4 שניות, CPU של 8%, ומספר ה-threads עולה באחד בשנייה. באיזה כלי מתחילים?"), options: [b("<code>dotnet-gcdump</code>", "<code>dotnet-gcdump</code>"), b("<code>dotnet-counters</code>, then <code>dotnet-dump</code>", "<code>dotnet-counters</code>, ואחריו <code>dotnet-dump</code>"), b("<code>dotnet ef migrations</code>", "<code>dotnet ef migrations</code>"), b("<code>dotnet publish</code>", "<code>dotnet publish</code>")], answer: 1, explain: b("Counters confirm a growing thread pool queue; the dump shows the threads blocked in .Result or Wait.", "ה-counters מאשרים שהתור של ה-thread pool גדל, וה-dump מראה את ה-threads שחסומים ב-.Result או ב-Wait.") },
    { q: b("What do you give up with a chiseled image?", "על מה מוותרים ב-image מסוג chiseled?"), options: [b("The .NET runtime", "ה-runtime של .NET"), b("A shell and package manager inside the container", "shell ו-package manager בתוך הקונטיינר"), b("Support for HTTPS", "תמיכה ב-HTTPS"), b("Garbage collection", "את ה-GC")], answer: 1, explain: b("It keeps the runtime and drops the OS tools, so you debug from an ephemeral container.", "הוא שומר את ה-runtime ומוותר על כלי מערכת ההפעלה, ולכן מדבגים מ-ephemeral container.") }
  ],
  related: ["lang-csharp-essentials", "jvm-dotnet-go-web", "runtime-threads-in-containers", "container-slim-images", "obs-otel-collector", "pr-async-await", "k8s-probes"]
});

})();
