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
  <version>4.2.1</version>            <!-- pins versions of everything below -->
</parent>
<dependencies>
  <dependency>
    <groupId>org.springframework.boot</groupId>
    <artifactId>spring-boot-starter-webmvc</artifactId>   <!-- no version: the parent decides -->
  </dependency>
  <dependency>
    <groupId>org.springframework.boot</groupId>
    <artifactId>spring-boot-starter-webmvc-test</artifactId>
    <scope>test</scope>
  </dependency>
</dependencies>`);
const J_TREE = pre(`
$ ./mvnw dependency:tree -Dincludes=:jackson-databind
[INFO] dev.shop:orders:jar:1.4.0
[INFO] \\- org.springframework.boot:spring-boot-starter-webmvc:jar:4.2.1:compile
[INFO]    \\- org.springframework.boot:spring-boot-starter-jackson:jar:4.2.1:compile
[INFO]       \\- org.springframework.boot:spring-boot-jackson:jar:4.2.1:compile
[INFO]          \\- tools.jackson.core:jackson-databind:jar:3.1.9:compile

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
  intro: b(
    `<p>A security scanner opens a ticket: your team's <code>orders</code> service contains a vulnerable library. You open the build file, and the library isn't there. An hour later the same service stops answering. The pod is Running, the CPU is almost idle, and the log shows nothing.</p>
<p>You know the language from the essentials lesson. What's missing is everything around it. We'll take <code>orders</code>, a Spring Boot service, from its build file to a running pod, and by the end you'll be able to find where a library came from, read a typical service class, override its configuration, build an image that pushes fast, and ask a stuck JVM what it's waiting for.</p>`,
    `<p>סורק אבטחה פותח ticket: בשירות <code>orders</code> של הצוות שלך יש ספרייה פגיעה. אתה פותח את קובץ ה-build, והספרייה לא שם. שעה אחר כך אותו שירות מפסיק לענות. ה-pod במצב Running, ה-CPU כמעט לא עובד, והלוג ריק.</p>
<p>את השפה אתה מכיר משיעור היסודות. מה שחסר הוא כל מה שמסביב. ניקח את <code>orders</code>, שירות Spring Boot, מקובץ ה-build ועד pod שרץ. בסוף תדע לגלות מאיפה הגיעה ספרייה, לקרוא class טיפוסי בשירות, לדרוס את ההגדרות שלו, לבנות image שנדחף מהר, ולשאול JVM תקוע למה הוא מחכה.</p>`),
  analogy: b("A Spring Boot service is a restaurant kitchen. The pom is the supplier list, Spring is the head chef who hands every cook the tools they need, Actuator is the window where the inspector can look in without stopping service, and jcmd is the camera you switch on when the orders stop coming out.",
             "שירות Spring Boot הוא מטבח של מסעדה. ה-pom הוא רשימת הספקים, Spring הוא השף הראשי שמחלק לכל טבח את הכלים שהוא צריך, Actuator הוא החלון שדרכו המפקח מסתכל פנימה בלי לעצור את השירות, ו-jcmd הוא המצלמה שמדליקים כשההזמנות מפסיקות לצאת."),
  sections: [
    sec("The library that isn't in your build file", "הספרייה שלא מופיעה בקובץ ה-build",
      `<p>Almost every Java service has the same folders:</p>${J_LAYOUT}<p>The first line matters most. Always build with the wrapper (<code>./mvnw</code>, or <code>./gradlew</code> in Gradle). It pins the version of the build tool, so CI and your laptop agree.</p><p>There are two common build tools. <strong>Maven</strong> is XML and convention: <code>./mvnw package</code> compiles, runs the tests and builds a jar. <strong>Gradle</strong> is a script in Kotlin or Groovy. It's faster with its build cache and gives more freedom, which also means more ways to make a mess. Our service uses Maven. Notice which entries in its <code>pom.xml</code> have a version and which don't:</p>${J_POM}<p>Only the parent has one. The Spring Boot starter parent picks versions that work together, so you upgrade one number instead of twenty.</p><p>Back to the ticket. The scanner says that jackson-databind is vulnerable, and this pom doesn't mention it. It came in <em>transitively</em>, as a dependency of a dependency. This command shows who brought it. Read the output from the bottom up:</p>${J_TREE}<p>So the web starter pulled it in through two more modules, and the fix is usually a newer parent version. Look at the group name too: Spring Boot 4 uses Jackson 3, which lives under <code>tools.jackson.core</code>. Jackson 2 lives under <code>com.fasterxml.jackson.core</code>, and other libraries may still bring it along.</p><p>After an upgrade you want proof that nothing broke. Tests live in <code>src/test/java</code> and run on every <code>package</code>. JUnit tests come in two forms, one case and a table of cases:</p>${J_TEST}<p>Spring adds tests for bigger pieces. <code>@WebMvcTest</code> starts only the web layer, and <code>@SpringBootTest</code> starts the whole app, so it's slower. Testcontainers gives the test a real Postgres in Docker.</p><blockquote>💡 What <code>spring-boot-maven-plugin</code> produces is a <strong>fat jar</strong>: your classes plus every dependency jar in one file that runs with <code>java -jar</code>. It's easy to ship and bad for image layers, as we'll see later.</blockquote><p>The build is clear. What does the code inside it look like?</p>`,
      `<p>כמעט לכל שירות Java יש אותן תיקיות:</p>${J_LAYOUT}<p>השורה הראשונה היא החשובה ביותר. תמיד בונים עם ה-wrapper (<code>./mvnw</code>, או <code>./gradlew</code> ב-Gradle). הוא נועל את הגרסה של כלי ה-build, וכך ה-CI והמחשב שלך מסכימים.</p><p>יש שני כלי build נפוצים. <strong>Maven</strong> הוא XML ומוסכמות: הפקודה <code>./mvnw package</code> מקמפלת, מריצה טסטים ובונה jar. <strong>Gradle</strong> הוא סקריפט ב-Kotlin או ב-Groovy. הוא מהיר יותר בזכות ה-build cache ונותן יותר חופש, כלומר גם יותר דרכים לעשות בלגן. השירות שלנו משתמש ב-Maven. שים לב לאילו רשומות ב-<code>pom.xml</code> יש גרסה ולאילו אין:</p>${J_POM}<p>רק ל-parent יש. ה-starter parent של Spring Boot בוחר גרסאות שמתאימות זו לזו, ולכן משדרגים מספר אחד ולא עשרים.</p><p>נחזור ל-ticket. הסורק טוען שיש חולשה ב-jackson-databind, וה-pom הזה לא מזכיר אותו. הוא נכנס <em>בעקיפין</em>, כ-dependency של dependency. הפקודה הבאה מראה מי הביא אותו. קרא את הפלט מלמטה למעלה:</p>${J_TREE}<p>כלומר ה-starter של ה-web הביא אותו דרך עוד שני מודולים, והתיקון הוא בדרך כלל גרסת parent חדשה יותר. שים לב גם לשם הקבוצה: Spring Boot 4 משתמש ב-Jackson 3, שנמצא תחת <code>tools.jackson.core</code>. הגרסה הקודמת, Jackson 2, נמצאת תחת <code>com.fasterxml.jackson.core</code>, וספריות אחרות עדיין יכולות להביא אותה איתן.</p><p>אחרי שדרוג אתה רוצה הוכחה ששום דבר לא נשבר. הטסטים יושבים ב-<code>src/test/java</code> ורצים בכל <code>package</code>. לטסטים של JUnit יש שתי צורות, מקרה אחד וטבלה של מקרים:</p>${J_TEST}<p>ל-Spring יש טסטים גם לחלקים גדולים יותר. <code>@WebMvcTest</code> מעלה רק את שכבת ה-web, ו-<code>@SpringBootTest</code> מעלה את כל האפליקציה ולכן איטי יותר. עם Testcontainers הטסט מקבל Postgres אמיתי בתוך Docker.</p><blockquote>💡 מה שיוצא מ-<code>spring-boot-maven-plugin</code> הוא <strong>fat jar</strong>: ה-classes שלך וכל ה-jars של ה-dependencies בקובץ אחד, שרץ עם <code>java -jar</code>. נוח לשלוח אותו, אבל הוא רע לשכבות של image, כמו שנראה בהמשך.</blockquote><p>ה-build ברור. איך נראה הקוד שבתוכו?</p>`),
    sec("Code you'll read every day: streams, Optional, exceptions", "קוד שתקרא כל יום: streams, Optional ו-exceptions",
      `<p>Most service classes are made of the same few patterns. The essentials lesson covered records, <code>==</code> and checked exceptions. Here is the rest. Read each chain from top to bottom, one step per line:</p>${J_STREAMS}<p>The first two blocks are <strong>streams</strong>: take a collection, keep some items, change them, collect the result. A stream is lazy and works once, like a LINQ query that you can read only one time. You may also meet <code>parallelStream()</code>. It runs on the shared ForkJoin pool, which has a single thread in a 2-CPU pod, so it's rarely worth it in a service.</p><p>The types around them are <strong>collections</strong>. <code>List</code>, <code>Map</code> and <code>Set</code> are interfaces, and <code>ArrayList</code> and <code>HashMap</code> are the usual implementations. Be careful with lists that come from <code>List.of(...)</code> and <code>.toList()</code>: they are <em>immutable</em>, so <code>add</code> throws <code>UnsupportedOperationException</code>.</p><p><strong>Optional</strong> says "there may be no value", and it's meant for return types. Don't use it for fields or parameters, and never call <code>.get()</code> without a check.</p><p>The last block is what saves you during an incident. When you read a <strong>stack trace</strong>, take the type and the message from the first line, then scroll to the <em>last</em> <code>Caused by:</code>. That's the root cause, and it's there only if whoever wrapped the exception passed <code>e</code> along.</p><p>Somebody has to create these classes and connect them to HTTP. Here that's Spring.</p>`,
      `<p>רוב ה-classes בשירות בנויים מאותם דפוסים מעטים. שיעור היסודות כיסה records, את <code>==</code> ו-checked exceptions. הנה השאר. קרא כל שרשרת מלמעלה למטה, שלב בכל שורה:</p>${J_STREAMS}<p>שני הבלוקים הראשונים הם <strong>streams</strong>: לוקחים אוסף, משאירים חלק מהפריטים, משנים אותם ואוספים את התוצאה. ה-stream עצלן ועובד פעם אחת, כמו שאילתת LINQ שאפשר לקרוא רק פעם אחת. אולי תפגוש גם את <code>parallelStream()</code>. הוא רץ על ה-ForkJoin pool המשותף, וב-pod של 2 CPU יש בו thread אחד, ולכן בשירות כמעט אף פעם לא כדאי להשתמש בו.</p><p>הטיפוסים שמסביב הם <strong>collections</strong>. <code>List</code>, <code>Map</code> ו-<code>Set</code> הם ממשקים, והמימושים הנפוצים הם <code>ArrayList</code> ו-<code>HashMap</code>. היזהר מרשימות שמגיעות מ-<code>List.of(...)</code> ומ-<code>.toList()</code>: <em>אי אפשר לשנות</em> אותן, וקריאה ל-<code>add</code> זורקת <code>UnsupportedOperationException</code>.</p><p>הטיפוס <strong>Optional</strong> אומר "אולי אין ערך", והוא נועד לערך החזרה. לא משתמשים בו לשדות או לפרמטרים, ואף פעם לא קוראים ל-<code>.get()</code> בלי בדיקה.</p><p>הבלוק האחרון הוא זה שיציל אותך בזמן תקלה. כשאתה קורא <strong>stack trace</strong>, קח מהשורה הראשונה את הסוג ואת ההודעה, ואז גלול ל-<code>Caused by:</code> <em>האחרון</em>. זו סיבת השורש, והיא נמצאת שם רק אם מי שעטף את ה-exception העביר הלאה את <code>e</code>.</p><p>מישהו צריך ליצור את ה-classes האלה ולחבר אותם ל-HTTP. בשירות שלנו זו העבודה של Spring.</p>`),
    sec("Spring Boot connects the parts, and the environment configures them", "החיבורים ב-Spring Boot, וההגדרות מהסביבה",
      `<p>Spring creates your classes (it calls them beans) and hands each one what its constructor asks for. This is <strong>dependency injection</strong>. In this controller, notice that nobody writes <code>new OrderService()</code>:</p>${J_CTRL}<p>The annotations map a URL to a method, and a missing order becomes a 404. The record at the bottom is typed configuration: its two fields are filled from the settings under <code>orders</code>. They come from this file. Look at the <code>\${DB_URL:...}</code> line and at the comment at the end:</p>${J_YML}<p><code>\${DB_URL:...}</code> means "take the env var, or this default". More generally, anything in the environment wins over the file. That's how one image runs in dev and in prod.</p><p>The <code>management</code> block turns on <strong>Actuator</strong>, the part of the service made for whoever operates it:</p><table><tr><th>Endpoint</th><th>Use</th></tr><tr><td><code>/actuator/health/liveness</code></td><td>Kubernetes <code>livenessProbe</code>. Checks the app only, never the database.</td></tr><tr><td><code>/actuator/health/readiness</code></td><td><code>readinessProbe</code>. Goes down during startup and graceful shutdown.</td></tr><tr><td><code>/actuator/prometheus</code></td><td>Micrometer metrics: <code>http_server_requests_seconds</code>, <code>jvm_memory_used_bytes</code>, <code>hikaricp_connections_pending</code>. Needs <code>micrometer-registry-prometheus</code>.</td></tr></table><blockquote>⚠️ Don't expose <code>/actuator/*</code> to the internet. <code>env</code>, <code>heapdump</code> and <code>threaddump</code> leak secrets. Use a separate <code>management.server.port</code> that only the cluster can reach.</blockquote><p>The service is ready to be packed.</p>`,
      `<p>את ה-classes שלך (Spring קורא להם beans) יוצר ה-framework עצמו, והוא נותן לכל אחד את מה שה-constructor שלו מבקש. זה <strong>dependency injection</strong>. שים לב שב-controller הזה אף אחד לא כותב <code>new OrderService()</code>:</p>${J_CTRL}<p>ה-annotations מחברות כתובת URL למתודה, והזמנה שלא נמצאה הופכת ל-404. ה-record שבתחתית הוא הגדרות עם טיפוסים: שני השדות שלו מתמלאים מההגדרות שתחת <code>orders</code>. הן מגיעות מהקובץ הזה. הסתכל על השורה עם <code>\${DB_URL:...}</code> ועל ההערה שבסוף:</p>${J_YML}<p>המשמעות של <code>\${DB_URL:...}</code> היא "קח את משתנה הסביבה, ואם אין, את ברירת המחדל הזאת". ובאופן כללי, כל מה שמוגדר ב-environment גובר על הקובץ. כך image אחד רץ גם ב-dev וגם ב-prod.</p><p>הבלוק <code>management</code> מפעיל את <strong>Actuator</strong>, החלק בשירות שמיועד למי שמתפעל אותו:</p><table><tr><th>Endpoint</th><th>שימוש</th></tr><tr><td><code>/actuator/health/liveness</code></td><td>בשביל <code>livenessProbe</code> ב-Kubernetes. בודק רק את האפליקציה, אף פעם לא את ה-DB.</td></tr><tr><td><code>/actuator/health/readiness</code></td><td>בשביל <code>readinessProbe</code>. יורד בזמן העלייה ובזמן graceful shutdown.</td></tr><tr><td><code>/actuator/prometheus</code></td><td>מטריקות של Micrometer, למשל <code>http_server_requests_seconds</code>, <code>jvm_memory_used_bytes</code> ו-<code>hikaricp_connections_pending</code>. צריך את <code>micrometer-registry-prometheus</code>.</td></tr></table><blockquote>⚠️ לא חושפים את <code>/actuator/*</code> לאינטרנט. הנקודות <code>env</code>, <code>heapdump</code> ו-<code>threaddump</code> מדליפות סודות. מגדירים <code>management.server.port</code> נפרד, שרק ה-cluster מגיע אליו.</blockquote><p>השירות מוכן לאריזה.</p>`),
    sec("An image that uploads only what changed", "להעלות ב-image רק את מה שהשתנה",
      `<p>The simple way is to copy the fat jar into an image as one layer. Then every commit uploads 80 MB of dependencies again, although none of them changed. The solution is to split the jar into layers, dependencies first and your code last. Look at the order of the <code>COPY --from=build</code> lines:</p>${J_DOCKER}<p>A layer is rebuilt only when it, or a layer before it, changed. A normal commit touches only <code>/out/application/</code>, so only that small layer is pushed and pulled.</p><p>The second stage starts from a <strong>JRE and not a JDK</strong>: no compiler, about half the size. The price is that <code>jcmd</code> and <code>jstack</code> aren't in the image, and we'll have to deal with that in the next section.</p><p>The <code>JAVA_TOOL_OPTIONS</code> line decides what happens to memory. By default the heap may take only 25% of the container limit (see the essentials lesson). <strong><code>MaxRAMPercentage=75</code></strong> raises that and leaves a quarter for metaspace, threads and direct buffers. <strong><code>ExitOnOutOfMemoryError</code></strong> is there because a JVM that ran out of memory is half-alive. Let it die so that Kubernetes restarts it, and keep the heap dump on a volume.</p><p>You can also skip the Dockerfile. Jib does the same split from the build tool:</p>${J_JIB}<p>A third way is <code>./mvnw spring-boot:build-image</code>, which uses Cloud Native Buildpacks and also computes the memory flags for you.</p><p>The pod is up. We can now return to the second problem from the beginning, the service that went silent.</p>`,
      `<p>הדרך הפשוטה היא להעתיק את ה-fat jar ל-image כשכבה אחת. אז כל commit מעלה מחדש 80 MB של dependencies, למרות ששום דבר בהם לא השתנה. הפתרון הוא לפרק את ה-jar לשכבות: קודם ה-dependencies, ובסוף הקוד שלך. הסתכל על הסדר של שורות ה-<code>COPY --from=build</code>:</p>${J_DOCKER}<p>שכבה נבנית מחדש רק אם היא, או שכבה שלפניה, השתנתה. commit רגיל נוגע רק ב-<code>/out/application/</code>, ולכן רק השכבה הקטנה הזאת נדחפת ונמשכת.</p><p>השלב השני מתחיל מ-<strong>JRE ולא מ-JDK</strong>: בלי קומפיילר, ובערך חצי מהגודל. המחיר הוא ש-<code>jcmd</code> ו-<code>jstack</code> לא נמצאים ב-image, ועם זה נצטרך להתמודד בסעיף הבא.</p><p>השורה <code>JAVA_TOOL_OPTIONS</code> קובעת מה קורה לזיכרון. כברירת מחדל ה-heap יכול לקחת רק 25% מה-limit של הקונטיינר, כמו שראינו ביסודות. <strong>הדגל <code>MaxRAMPercentage=75</code></strong> מעלה את זה ומשאיר רבע ל-metaspace, ל-threads ול-direct buffers. <strong>הדגל <code>ExitOnOutOfMemoryError</code></strong> נמצא שם כי JVM שנגמר לו הזיכרון הוא חצי חי. נותנים לו למות כדי ש-Kubernetes יעלה אותו מחדש, ושומרים את ה-heap dump על volume.</p><p>אפשר גם לוותר על ה-Dockerfile. הכלי Jib עושה את אותה חלוקה מתוך כלי ה-build:</p>${J_JIB}<p>דרך שלישית היא <code>./mvnw spring-boot:build-image</code>, שבונה עם Cloud Native Buildpacks וגם מחשבת בשבילך את דגלי הזיכרון.</p><p>ה-pod רץ. עכשיו אפשר לחזור לבעיה השנייה מההתחלה, השירות שהשתתק.</p>`),
    sec("Asking a stuck JVM what it's doing", "לשאול JVM תקוע מה הוא עושה",
      `<p>The JDK comes with tools that question a live process, and most of them go through <code>jcmd &lt;pid&gt;</code>. In a container the JVM is usually PID 1. The comments say which question each line answers:</p>${J_DEBUG}<p>Our image has only a JRE, so these commands aren't in it. Attach a debug container that has a JDK and shares the process namespace. It must run with the same user ID as the app:</p><pre>kubectl debug -it orders-7f9c --image=eclipse-temurin:25-jdk --target=app -- jcmd 1 Thread.print</pre><p>Now the silent service. <strong>Low CPU</strong> means that the threads are waiting. Take three thread dumps, 5 seconds apart, and see what repeats. If many threads are <code>BLOCKED</code> on the same lock, or all of them wait in <code>HikariPool.getConnection</code>, you have the answer. With <strong>high CPU</strong> ask a different question, which method is burning it, and answer it with JFR or an async-profiler flame graph.</p><p>Memory problems come in four kinds, and the exact text tells you which one you have:</p><table><tr><th>Symptom</th><th>What filled up</th><th>Next step</th></tr><tr><td><code>OutOfMemoryError: Java heap space</code></td><td>The heap</td><td>Heap dump, look for the biggest retained set (a cache with no limit, a list that never clears)</td></tr><tr><td><code>OutOfMemoryError: Metaspace</code></td><td>Class metadata</td><td>Class loader leak: redeploys inside one JVM, or a library generating classes</td></tr><tr><td><code>OutOfMemoryError: Direct buffer memory</code></td><td>Off-heap buffers (Netty, NIO)</td><td><code>-XX:MaxDirectMemorySize</code>, check for unreleased buffers</td></tr><tr><td><code>OOMKilled</code>, exit 137, no Java error</td><td>The container limit</td><td>Native Memory Tracking; heap + non-heap is bigger than the limit</td></tr></table><p>In the last row Java never complained, because the kernel killed the process from outside. A heap dump is not the first step there.</p><p>Both problems from the opening now have a first command: <code>dependency:tree</code> for the library, and <code>jcmd 1 Thread.print</code> for the silence. To go on, read <a href="#/lesson/runtime-threads-in-containers">threads and pools inside containers</a>, which explains the waiting threads, and <a href="#/lesson/obs-profiling-synthetics">continuous profiling</a>.</p>`,
      `<p>ה-JDK מגיע עם כלים ששואלים תהליך חי, ורובם עוברים דרך <code>jcmd &lt;pid&gt;</code>. בקונטיינר ה-JVM הוא בדרך כלל PID 1. ההערות אומרות על איזו שאלה כל שורה עונה:</p>${J_DEBUG}<p>ב-image שלנו יש רק JRE, ולכן הפקודות האלה לא נמצאות בו. מצמידים debug container שיש בו JDK ושחולק את ה-process namespace. הוא חייב לרוץ עם אותו user ID כמו האפליקציה:</p><pre>kubectl debug -it orders-7f9c --image=eclipse-temurin:25-jdk --target=app -- jcmd 1 Thread.print</pre><p>עכשיו השירות השקט. <strong>CPU נמוך</strong> אומר שה-threads מחכים. קח שלושה thread dumps בהפרש של 5 שניות, וראה מה חוזר. אם הרבה threads נמצאים ב-<code>BLOCKED</code> על אותו lock, או שכולם מחכים ב-<code>HikariPool.getConnection</code>, יש לך תשובה. כשיש <strong>CPU גבוה</strong> השאלה אחרת, איזו מתודה שורפת אותו, ועונים עליה עם הקלטת JFR או flame graph של async-profiler.</p><p>לבעיות זיכרון יש ארבעה סוגים, והטקסט המדויק אומר לך איזה מהם קיבלת:</p><table><tr><th>סימפטום</th><th>מה התמלא</th><th>הצעד הבא</th></tr><tr><td><code>OutOfMemoryError: Java heap space</code></td><td>ה-heap</td><td>לוקחים heap dump ומחפשים את מה שמחזיק הכי הרבה זיכרון: cache בלי גבול, רשימה שאף פעם לא מתרוקנת</td></tr><tr><td><code>OutOfMemoryError: Metaspace</code></td><td>המטא-דאטה של ה-classes</td><td>דליפה של class loader: הרבה redeploys בתוך אותו JVM, או ספרייה שמייצרת classes</td></tr><tr><td><code>OutOfMemoryError: Direct buffer memory</code></td><td>באפרים מחוץ ל-heap, למשל של Netty או NIO</td><td>מגדירים <code>-XX:MaxDirectMemorySize</code> ובודקים באפרים שלא משוחררים</td></tr><tr><td><code>OOMKilled</code>, קוד 137, בלי שגיאת Java</td><td>ה-limit של הקונטיינר</td><td>מפעילים Native Memory Tracking: ה-heap ומה שמחוצה לו גדולים יחד מה-limit</td></tr></table><p>בשורה האחרונה לא הופיעה ב-Java שום שגיאה, כי ה-kernel הרג את התהליך מבחוץ, ולכן heap dump הוא לא הצעד הראשון במקרה הזה.</p><p>לשתי הבעיות מהפתיחה יש עכשיו פקודה ראשונה: <code>dependency:tree</code> בשביל הספרייה, ו-<code>jcmd 1 Thread.print</code> בשביל השקט. להמשך, קרא על <a href="#/lesson/runtime-threads-in-containers">threads ו-pools בתוך containers</a>, שם מוסבר למה threads מחכים, ועל <a href="#/lesson/obs-profiling-synthetics">continuous profiling</a>.</p>`)
  ],
  handsOn: [
    { cmd: "./mvnw dependency:tree -Dincludes=:jackson-databind", what: b("Find which dependency pulled a library in. The first thing to run when a scanner flags a CVE you never added.", "למצוא איזה dependency הביא ספרייה מסוימת. הפקודה הראשונה כשסורק מסמן CVE בספרייה שלא הוספת.") },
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

// .NET 9 and older: end the file with "public partial class Program { }", so WebApplicationFactory<Program> can find it`);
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
  intro: b(
    `<p>You take over <code>orders-api</code>, an ASP.NET Core service. In the first week a colleague asks you to raise a limit in production without a new build. In the second week customers say that the order list gets slower every day. In the third, latency jumps to several seconds while the CPU is almost idle.</p>
<p>None of these is a question about C# syntax. They are about the project, the configuration, the queries and the runtime. We'll walk through the service in that order. By the end you'll be able to build and test it, override a setting from the pod, recognize an N+1 query, publish a small image, and catch a thread pool that ran out of free threads.</p>`,
    `<p>קיבלת לידיים את <code>orders-api</code>, שירות ASP.NET Core. בשבוע הראשון עמית מבקש ממך להעלות מגבלה ב-production בלי build חדש. בשבוע השני לקוחות מספרים שרשימת ההזמנות נעשית איטית יותר מיום ליום. בשלישי, ה-latency קופץ לכמה שניות בזמן שה-CPU כמעט לא עובד.</p>
<p>אף אחת מאלה היא לא שאלה על תחביר של C#. הן על הפרויקט, על ההגדרות, על השאילתות ועל ה-runtime, ובסדר הזה נעבור על השירות. בסוף תדע לבנות ולבדוק אותו, לדרוס הגדרה מתוך ה-pod, לזהות שאילתת N+1, לפרסם image קטן, ולזהות thread pool שנגמרו לו ה-threads הפנויים.</p>`),
  analogy: b("An ASP.NET Core app is an airport. Program.cs is the ground plan that says where every counter is. The DI container is staffing: one control tower for everyone (singleton), one check-in agent per passenger (scoped). Health checks are the departures board, and dotnet-counters is the control room screen you watch when queues build up.",
             "אפליקציית ASP.NET Core היא שדה תעופה. הקובץ Program.cs הוא תוכנית הבנייה שאומרת איפה כל דלפק. ה-DI container הוא מחלקת כוח אדם: מגדל פיקוח אחד לכולם (singleton), ופקיד צ'ק-אין אחד לכל נוסע (scoped). ה-health checks הם לוח ההמראות, ו-dotnet-counters הוא המסך בחדר הבקרה שמסתכלים עליו כשהתורים מתארכים."),
  sections: [
    sec("One CLI, one small XML file, and the tests", "פקודה אחת, קובץ XML קטן, והטסטים",
      `<p>In .NET one command, <code>dotnet</code>, does everything: it creates projects, restores NuGet packages, builds, tests and publishes. A typical repo is one solution with <code>src/</code> and <code>tests/</code>. These commands build one from nothing:</p>${C_CLI}<p>The last line is worth running on any repo you inherit. It lists packages with known vulnerabilities, including those that came in through other packages.</p><p>Each project is described by a <code>.csproj</code> file, which is short XML. Look at the SDK name in the first line and at the target framework:</p>${C_CSPROJ}<p><code>Sdk="Microsoft.NET.Sdk.Web"</code> brings in ASP.NET Core, and the target framework is the runtime version. Two more files keep versions under control. <code>global.json</code> pins the SDK. When there are many projects, <code>Directory.Packages.props</code> holds all package versions in one place (central package management), like Maven's parent pom.</p><p>The tests use xUnit, where <code>[Fact]</code> is one case and <code>[Theory]</code> is a table. In the last class, <code>WebApplicationFactory</code> runs the whole API in memory, with no port and no container:</p>${C_TEST}<p>Now for the first request, changing a limit without a new build.</p>`,
      `<p>ב-.NET פקודה אחת, <code>dotnet</code>, עושה הכול: יוצרת פרויקטים, מורידה חבילות NuGet, בונה, מריצה טסטים ומפרסמת. repo טיפוסי הוא solution אחד עם <code>src/</code> ו-<code>tests/</code>. הפקודות האלה בונות אחד מאפס:</p>${C_CLI}<p>את השורה האחרונה כדאי להריץ על כל repo שקיבלת בירושה. היא מציגה חבילות עם פגיעויות ידועות, כולל כאלה שנכנסו דרך חבילות אחרות.</p><p>כל פרויקט מתואר בקובץ <code>.csproj</code>, שהוא XML קצר. הסתכל על שם ה-SDK בשורה הראשונה ועל ה-target framework:</p>${C_CSPROJ}<p>השורה <code>Sdk="Microsoft.NET.Sdk.Web"</code> מביאה את ASP.NET Core, וה-target framework הוא גרסת ה-runtime. שני קבצים נוספים שומרים על הגרסאות. הקובץ <code>global.json</code> נועל את ה-SDK. כשיש הרבה פרויקטים, <code>Directory.Packages.props</code> מחזיק את כל גרסאות החבילות במקום אחד (ניהול חבילות מרכזי), כמו ה-parent pom ב-Maven.</p><p>הטסטים כתובים ב-xUnit, שבו <code>[Fact]</code> הוא מקרה אחד ו-<code>[Theory]</code> הוא טבלה. ב-class האחרון, <code>WebApplicationFactory</code> מריץ את כל ה-API בזיכרון, בלי port ובלי קונטיינר:</p>${C_TEST}<p>עכשיו לבקשה הראשונה, לשנות מגבלה בלי build חדש.</p>`),
    sec("Changing a setting without a new build", "לשנות הגדרה בלי build חדש",
      `<p>Configuration in ASP.NET Core is built from layers, and the last one wins. First comes <code>appsettings.json</code>, then <code>appsettings.{Environment}.json</code>, then environment variables, then the command line. So the limit can change in the Deployment alone. You only need to know that a nested key such as <code>Orders:MaxItems</code> becomes the env var <code>Orders__MaxItems</code>, with two underscores.</p><p>The sample has three parts: the file, the class that receives it, and the registrations in <code>Program.cs</code>:</p>${C_CONFIG}<p>Binding a section to a typed class is called the <strong>options pattern</strong>. Here it also validates: with <code>MaxItems=5000</code> the pod fails at startup and the rollout stops, instead of failing later on some request. A class that needs the settings asks for <code>IOptions&lt;T&gt;</code>, which is fixed, or <code>IOptionsMonitor&lt;T&gt;</code> if the value may change at runtime.</p><p>The last lines are <strong>dependency injection</strong>. You register each service once, and the framework passes it to every constructor that asks. The registration also sets the <strong>lifetime</strong>: singleton is one for the app, scoped is one per HTTP request, and transient is new every time. <code>DbContext</code> is scoped. (The essentials lesson covers the trap of a scoped service inside a singleton.)</p><p>One thing doesn't belong in <code>appsettings.json</code>: <strong>secrets</strong>. Take them from env vars filled by a Kubernetes Secret, or from a Key Vault configuration provider.</p><p>Next, the code that serves the orders.</p>`,
      `<p>ההגדרות ב-ASP.NET Core בנויות בשכבות, והאחרונה מנצחת. קודם נקרא <code>appsettings.json</code>, אחריו <code>appsettings.{Environment}.json</code>, אחר כך משתני הסביבה, ובסוף שורת הפקודה. לכן אפשר לשנות את המגבלה ב-Deployment בלבד. צריך רק לדעת שמפתח מקונן כמו <code>Orders:MaxItems</code> הופך למשתנה הסביבה <code>Orders__MaxItems</code>, עם שני קווים תחתונים.</p><p>בדוגמה יש שלושה חלקים: הקובץ, ה-class שמקבל אותו, והרישומים ב-<code>Program.cs</code>:</p>${C_CONFIG}<p>לקישור של section ל-class עם טיפוסים קוראים <strong>תבנית ה-options</strong>. כאן היא גם בודקת: עם <code>MaxItems=5000</code> ה-pod נכשל בעלייה וה-rollout נעצר, במקום שמשהו ייכשל אחר כך באחת הבקשות. class שצריך את ההגדרות מבקש <code>IOptions&lt;T&gt;</code> לערך קבוע, או <code>IOptionsMonitor&lt;T&gt;</code> אם הערך עשוי להשתנות בזמן ריצה.</p><p>השורות האחרונות הן <strong>dependency injection</strong>. רושמים כל שירות פעם אחת, וה-framework מעביר אותו לכל constructor שמבקש. הרישום קובע גם את <strong>אורך החיים</strong>: singleton הוא אחד לכל האפליקציה, scoped הוא אחד לכל בקשת HTTP, ו-transient הוא חדש בכל פעם. ה-<code>DbContext</code> הוא scoped. (את המלכודת של scoped בתוך singleton כיסינו ביסודות.)</p><p>דבר אחד לא שייך ל-<code>appsettings.json</code>: <strong>סודות</strong>. לוקחים אותם ממשתני סביבה שמגיעים מ-Secret של Kubernetes, או מ-configuration provider של Key Vault.</p><p>עכשיו לקוד שמגיש את ההזמנות.</p>`),
    sec("A small API that a cluster can run", "שירות קטן שה-cluster יודע להריץ",
      `<p>The <code>webapi</code> template gives you a <strong>minimal API</strong>: each route is a lambda in <code>Program.cs</code>, and its parameters are injected by type. The route itself takes two lines here. The rest makes the service ready for a cluster:</p>${C_API}<p>There are two health endpoints because Kubernetes asks two different questions. <code>/healthz/live</code> uses <code>Predicate = _ =&gt; false</code>, which means "run no checks", so it answers 200 as long as the process can serve. <code>/healthz/ready</code> includes the database check. When the database is down, the pod stops getting traffic but isn't restarted.</p><p><strong>OpenTelemetry</strong> records a trace for every request and every outgoing <code>HttpClient</code> call, plus runtime metrics such as GC and the thread pool, and sends them over OTLP to a collector. The address comes from <code>OTEL_EXPORTER_OTLP_ENDPOINT</code>, so the code is the same in every environment.</p><p>Notice also the <strong><code>CancellationToken</code></strong> in the route. Accept it and pass it down. When a client disconnects or the pod shuts down, the database query stops too.</p><p>Which brings us to that query.</p>`,
      `<p>התבנית <code>webapi</code> נותנת לך <strong>minimal API</strong>: כל route הוא lambda בתוך <code>Program.cs</code>, והפרמטרים שלו מוזרקים לפי טיפוס. ה-route עצמו תופס כאן שתי שורות. כל השאר מכין את השירות ל-cluster:</p>${C_API}<p>יש שני endpoints של health כי Kubernetes שואל שתי שאלות שונות. ב-<code>/healthz/live</code> כתוב <code>Predicate = _ =&gt; false</code>, כלומר "אל תריץ אף בדיקה", ולכן הוא מחזיר 200 כל עוד התהליך מסוגל לענות. ב-<code>/healthz/ready</code> נכללת גם בדיקת ה-DB. כשה-DB למטה, ה-pod מפסיק לקבל תעבורה אבל לא מופעל מחדש.</p><p>הספרייה <strong>OpenTelemetry</strong> רושמת trace לכל בקשה ולכל קריאה יוצאת של <code>HttpClient</code>, ועוד מטריקות של ה-runtime כמו GC ו-thread pool, ושולחת אותן ב-OTLP ל-collector. הכתובת מגיעה מ-<code>OTEL_EXPORTER_OTLP_ENDPOINT</code>, ולכן הקוד זהה בכל הסביבות.</p><p>שים לב גם ל-<strong><code>CancellationToken</code></strong> שב-route. מקבלים אותו ומעבירים הלאה. כשהלקוח מתנתק או כשה-pod נכבה, גם השאילתה ל-DB נעצרת.</p><p>וכך הגענו לשאילתה הזאת.</p>`),
    sec("The list that gets slower every day: EF Core and N+1", "הרשימה שנעשית איטית מיום ליום: EF Core ו-N+1",
      `<p>Most .NET services reach the database through <strong>EF Core</strong>. You may not write it every day, but you'll read it in incident reviews. A <code>DbContext</code> is one unit of work that tracks the objects you changed, a <code>DbSet&lt;T&gt;</code> is a table, and LINQ on it becomes SQL. In this sample, count how many queries the loop sends:</p>${C_EF}<p>One query for the orders, and then one for each order. This is called <strong>N+1</strong>, and it explains the complaint: every new order adds another round trip. The fix asks for everything in one query.</p><p>In production you recognize it by thousands of identical small queries in the database, and by latency that grows with the length of the list. To confirm it in a test environment, turn on SQL logging with <code>"Microsoft.EntityFrameworkCore.Database.Command": "Information"</code> and count.</p><p>EF Core also changes the schema. A change is a C# class called a <strong>migration</strong>, and these commands create one and turn it into something you can run:</p>${C_MIG}<blockquote>⚠️ Don't call <code>db.Database.Migrate()</code> at app startup with 10 replicas. Before EF Core 9 they race on the same schema. Since then a database-wide lock lets one run at a time, but the others wait, and the app needs permission to change the schema. Run the script or the bundle once, as a pipeline step or a Kubernetes Job before the rollout.</blockquote><p>Now the fix needs to reach production.</p>`,
      `<p>רוב שירותי ה-.NET מגיעים ל-DB דרך <strong>EF Core</strong>. אולי לא תכתוב אותו כל יום, אבל תקרא אותו בתחקירים. <code>DbContext</code> הוא יחידת עבודה אחת שעוקבת אחרי האובייקטים ששינית, <code>DbSet&lt;T&gt;</code> הוא טבלה, ו-LINQ עליו הופך ל-SQL. ספור כמה שאילתות שולחת הלולאה בדוגמה הזאת:</p>${C_EF}<p>שאילתה אחת להזמנות, ואז עוד אחת לכל הזמנה. לזה קוראים <strong>N+1</strong>, וזה מסביר את התלונה: כל הזמנה חדשה מוסיפה עוד סיבוב ל-DB. התיקון מבקש הכול בשאילתה אחת.</p><p>ב-production מזהים את זה לפי אלפי שאילתות קטנות וזהות ב-DB, ולפי latency שגדל עם אורך הרשימה. כדי לאמת בסביבת בדיקות, מפעילים לוג של SQL עם <code>"Microsoft.EntityFrameworkCore.Database.Command": "Information"</code> וסופרים.</p><p>EF Core גם משנה את הסכמה. כל שינוי הוא class ב-C# שנקרא <strong>migration</strong>, והפקודות האלה יוצרות אחד כזה והופכות אותו למשהו שאפשר להריץ:</p>${C_MIG}<blockquote>⚠️ לא קוראים ל-<code>db.Database.Migrate()</code> בעליית האפליקציה כשיש 10 replicas. לפני EF Core 9 כולן מתחרות על אותה סכמה. מאז יש נעילה על כל ה-DB שנותנת לאחת לרוץ בכל פעם, אבל האחרות מחכות, והאפליקציה צריכה הרשאה לשנות את הסכמה. מריצים את הסקריפט או את ה-bundle פעם אחת, כשלב ב-pipeline או כ-Job של Kubernetes לפני ה-rollout.</blockquote><p>עכשיו התיקון צריך להגיע ל-production.</p>`),
    sec("Publishing a small image: chiseled, trimming, AOT", "לפרסם image קטן: chiseled, trimming ו-AOT",
      `<p>The .NET SDK can build a container image by itself. The first command does it without a Dockerfile, and the second half does it the classic way. In both, look for the word <code>chiseled</code>:</p>${C_PUBLISH}<p>A <strong>chiseled</strong> image holds only the files that the runtime needs. There's no shell and no package manager, and the user is not root (UID 1654). Microsoft's size report for a small sample API shows about 53 MB compressed, against about 92 MB on the regular <code>aspnet</code> image. You also get fewer CVEs to triage. The price is that <code>exec</code> has no shell to open, so you debug with <code>kubectl debug</code>.</p><p>You can go further in two ways, and both have a cost. <strong>Trimming</strong> (<code>PublishTrimmed</code>) removes unused code from a self-contained app, one that carries its own runtime. Code that relies on reflection can break, and the build warns you where.</p><p><strong>Native AOT</strong> (<code>PublishAot</code>) compiles everything ahead of time to one native binary. It starts in tens of milliseconds and uses less memory. In return, no code can be generated at runtime, JSON needs source generators, and EF Core and many other libraries are limited. Peak throughput can also be lower than with the normal just-in-time compiler (JIT), which keeps optimizing hot code from what it sees (dynamic PGO). AOT fits functions, sidecars and CLIs. For a busy API like ours, the JIT is often the better deal.</p><p>Then comes the third week.</p>`,
      `<p>ה-SDK של .NET יודע לבנות container image בעצמו. הפקודה הראשונה כאן עושה את זה בלי Dockerfile, והחצי השני מראה את אותה תוצאה בדרך הקלאסית. בשניהם חפש את המילה <code>chiseled</code>:</p>${C_PUBLISH}<p>ב-image מסוג <strong>chiseled</strong> יש רק את הקבצים שה-runtime צריך. אין בו shell ואין package manager, והמשתמש אינו root (UID 1654). בדוח הגדלים של Microsoft, API קטן לדוגמה שוקל כך בערך 53 MB אחרי דחיסה, לעומת בערך 92 MB על ה-image הרגיל של <code>aspnet</code>. יש גם פחות CVEs לטפל בהם. המחיר: ל-<code>exec</code> אין shell לפתוח, ולכן מדבגים עם <code>kubectl debug</code>.</p><p>אפשר להתקדם עוד בשתי דרכים, ולשתיהן יש מחיר. הדרך הראשונה, <strong>Trimming</strong> (<code>PublishTrimmed</code>), מוחקת קוד שלא בשימוש מאפליקציה self-contained, כלומר כזאת שנושאת איתה את ה-runtime שלה. קוד שנשען על reflection עלול להישבר, וה-build מזהיר איפה.</p><p>הדרך השנייה, <strong>Native AOT</strong> (<code>PublishAot</code>), מקמפלת הכול מראש לקובץ native אחד. הוא עולה בעשרות אלפיות שנייה וצורך פחות זיכרון. בתמורה אי אפשר לייצר קוד בזמן ריצה, JSON צריך source generators, ול-EF Core ולהרבה ספריות אחרות יש מגבלות. גם מהירות השיא יכולה להיות נמוכה מזו של ה-JIT, הקומפיילר הרגיל שעובד בזמן ריצה וממשיך לייעל קוד חם לפי מה שהוא רואה (dynamic PGO). קומפילציה כזאת מתאימה ל-functions, ל-sidecars ול-CLIs. ל-API עמוס כמו שלנו, ה-JIT הוא לרוב העסקה הטובה יותר.</p><p>ואז מגיע השבוע השלישי.</p>`),
    sec("Slow while the CPU is idle: thread pool starvation", "איטי כשה-CPU פנוי: thread pool starvation",
      `<p>Latency is in seconds and the CPU is almost idle, so something is waiting. .NET has a family of small tools for asking what. Install each one once, for example <code>dotnet tool install -g dotnet-counters</code>. They talk to the runtime over a diagnostics socket in <code>/tmp</code>. A chiseled pod has nowhere to run them, so use a debug container with <code>--target</code>, or a sidecar that shares <code>/tmp</code>. The first four commands look at the live process, and the rest read a dump:</p>${C_DEBUG}<p>Each one fits a different question:</p><table><tr><th>Tool</th><th>When</th></tr><tr><td><code>dotnet-counters</code></td><td>First look: CPU, GC heap, exceptions per second, thread pool queue and thread count, requests per second.</td></tr><tr><td><code>dotnet-trace</code></td><td>High CPU or slow code: a sampled trace, opened in PerfView, Visual Studio or as speedscope.</td></tr><tr><td><code>dotnet-gcdump</code></td><td>Memory grows: which types hold the heap. Small file, but it forces a full GC.</td></tr><tr><td><code>dotnet-dump</code></td><td>Hang or deadlock: every thread's stack and every object. Big file; it contains secrets, so treat it like one.</td></tr></table><p>In our case <code>dotnet-counters</code> shows the pattern of <strong>thread pool starvation</strong>. The queue of the thread pool climbs, and the number of threads grows slowly, by one or two per second. Kestrel, the web server, also logs <em>"the heartbeat has been running for … which is longer than 00:00:01. This could be caused by thread pool starvation"</em>.</p><p>What happened? All the threads are blocked, each waiting for a result that needs a free thread to complete. The dump shows where: <code>clrstack -all</code> lists dozens of threads inside <code>Task.Wait</code> or <code>GetResult</code>. Find the <code>.Result</code> on that path and make it async.</p><p>So the three weeks came down to an env var with two underscores, a loop that queried once per order, and one blocking call. Start with the counters, and take a dump when you know what you're looking for. To see why <code>.Result</code> is dangerous in the first place, read <a href="#/lesson/pr-async-await">async/await across languages</a>. For the traces and metrics that the service sends, continue with the <a href="#/lesson/obs-otel-collector">OpenTelemetry Collector</a>.</p>`,
      `<p>ה-latency נמדד בשניות וה-CPU כמעט פנוי, כלומר משהו מחכה. ל-.NET יש משפחה של כלים קטנים ששואלים למה. מתקינים כל אחד פעם אחת, למשל <code>dotnet tool install -g dotnet-counters</code>. הם מדברים עם ה-runtime דרך socket של diagnostics בתוך <code>/tmp</code>. ב-pod מסוג chiseled אין איפה להריץ אותם, ולכן משתמשים ב-debug container עם <code>--target</code>, או ב-sidecar שחולק את <code>/tmp</code>. ארבע הפקודות הראשונות מסתכלות על התהליך החי, והשאר קוראות dump:</p>${C_DEBUG}<p>כל אחד מתאים לשאלה אחרת:</p><table><tr><th>כלי</th><th>מתי</th></tr><tr><td><code>dotnet-counters</code></td><td>מבט ראשון: CPU, ה-GC heap, exceptions בשנייה, התור ומספר ה-threads של ה-thread pool, ובקשות בשנייה.</td></tr><tr><td><code>dotnet-trace</code></td><td>CPU גבוה או קוד איטי: trace מדוגם, שפותחים ב-PerfView, ב-Visual Studio או כ-speedscope.</td></tr><tr><td><code>dotnet-gcdump</code></td><td>הזיכרון גדל: אילו טיפוסים מחזיקים את ה-heap. קובץ קטן, אבל הוא מכריח GC מלא.</td></tr><tr><td><code>dotnet-dump</code></td><td>שירות תקוע או deadlock: ה-stack של כל thread וכל אובייקט. קובץ גדול שמכיל סודות, ומתייחסים אליו בהתאם.</td></tr></table><p>במקרה שלנו <code>dotnet-counters</code> מראה את הדפוס של <strong>thread pool starvation</strong>. התור של ה-thread pool מטפס, ומספר ה-threads גדל לאט, אחד או שניים בשנייה. גם Kestrel, שרת ה-web, כותב בלוג אזהרה שה-heartbeat שלו רץ יותר משנייה, ושהסיבה יכולה להיות thread pool starvation.</p><p>מה קרה? כל ה-threads חסומים, וכל אחד מחכה לתוצאה שצריכה thread פנוי כדי להסתיים. ה-dump מראה איפה: הפקודה <code>clrstack -all</code> מציגה עשרות threads בתוך <code>Task.Wait</code> או <code>GetResult</code>. מוצאים את ה-<code>.Result</code> במסלול הזה והופכים אותו ל-async.</p><p>בסופו של דבר, שלושת השבועות הסתכמו במשתנה סביבה עם שני קווים תחתונים, בלולאה ששלחה שאילתה לכל הזמנה, ובקריאה חוסמת אחת. התחל מה-counters, וקח dump כשאתה יודע מה אתה מחפש. כדי להבין למה <code>.Result</code> מסוכן מלכתחילה, קרא על <a href="#/lesson/pr-async-await">async/await בכל השפות</a>. בשביל ה-traces והמטריקות שהשירות שולח, המשך אל <a href="#/lesson/obs-otel-collector">OpenTelemetry Collector</a>.</p>`)
  ],
  handsOn: [
    { cmd: "dotnet new webapi -n Orders.Api && dotnet run --project Orders.Api", what: b("A running minimal API in two commands. Open the URL it prints and try <code>/weatherforecast</code>.", "minimal API שרץ, בשתי פקודות. פותחים את הכתובת שהוא מדפיס ומנסים את <code>/weatherforecast</code>.") },
    { cmd: "dotnet publish -c Release -t:PublishContainer -p:ContainerFamily=noble-chiseled && docker images | head -3", what: b("Build a chiseled image without a Dockerfile and compare its size with the sdk image.", "לבנות image מסוג chiseled בלי Dockerfile, ולהשוות את הגודל שלו ל-image של sdk.") },
    { cmd: "dotnet-counters monitor -n Orders.Api --counters System.Runtime", what: b("Watch the thread pool queue and GC live while you send load with a tool like <code>hey</code> or k6.", "לעקוב בזמן אמת אחרי התור של ה-thread pool ואחרי ה-GC, בזמן ששולחים עומס עם כלי כמו <code>hey</code> או k6.") }
  ],
  mnemonic: b("New, bind, map, publish, count: dotnet new, options binding, MapHealthChecks, PublishContainer, dotnet-counters.", "יוצרים, קושרים, ממפים, מפרסמים וסופרים: dotnet new, קישור options, MapHealthChecks, PublishContainer ו-dotnet-counters."),
  pitfalls: [
    b("Running EF migrations from <code>Program.cs</code> on every replica. Before EF Core 9 the replicas race on the schema; since then they wait for a lock, and the app still needs rights to change the schema. Run them once, before the rollout.", "הרצת migrations של EF מתוך <code>Program.cs</code> בכל replica. לפני EF Core 9 ה-replicas מתחרות על הסכמה. מאז הן מחכות לנעילה, והאפליקציה עדיין צריכה הרשאה לשנות את הסכמה. מריצים אותם פעם אחת, לפני ה-rollout."),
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
