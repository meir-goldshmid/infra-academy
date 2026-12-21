/* Programming Languages track: C and C++ for infra engineers. Build, read, debug and reason about C/C++ services and tools in production. */
window.INFRA = window.INFRA || { lessons: [], glossary: [], scenarios: [] };
(function () {
const b = (en, he) => ({ en, he });
const pre = (s) => "<pre>" + s.trim().replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;") + "</pre>";
const sec = (hEn, hHe, en, he) => ({ h: b(hEn, hHe), body: b(en, he) });
const G = (term, lesson, en, he, aliases) => INFRA.glossary.push(Object.assign({ term, track: "languages", lesson, def: b(en, he) }, aliases ? { aliases } : {}));

// ------------------------------------------------------------------ C
const C_BUILD = pre(`
// greet.h: the promise ("this function exists")
int greet(const char *name);

// greet.c: the implementation
#include <stdio.h>
#include "greet.h"
int greet(const char *name) { return printf("hello %s\\n", name); }

// main.c
#include "greet.h"
int main(void) { return greet("dev") < 0; }   // exit code 0 = success

$ gcc -Wall -Wextra -O2 -g -c greet.c     # compile only -> greet.o
$ gcc -Wall -Wextra -O2 -g -c main.c      # -> main.o (greet still unresolved)
$ gcc main.o greet.o -o hello             # link: resolve greet, printf
$ ./hello
hello dev

$ ar rcs libgreet.a greet.o                  # static lib: copied into each binary
$ gcc -shared -fPIC greet.c -o libgreet.so   # shared lib: loaded at run time
$ ldd ./hello
        linux-vdso.so.1 (0x00007ffd5e1f2000)
        libc.so.6 => /lib/x86_64-linux-gnu/libc.so.6 (0x00007f3a1c000000)
        /lib64/ld-linux-x86-64.so.2 (0x00007f3a1c3f0000)`);
const C_MAKE = pre(`
CC     = gcc
CFLAGS = -Wall -Wextra -O2 -g
OBJS   = main.o greet.o

hello: $(OBJS)
	$(CC) $(OBJS) -o $@

%.o: %.c greet.h
	$(CC) $(CFLAGS) -c $< -o $@

clean:
	rm -f hello $(OBJS)`);
const C_TYPES = pre(`
#include <stdint.h>
#include <stdio.h>
#include <string.h>

int main(void) {
    printf("%zu %zu %zu\\n", sizeof(int), sizeof(long), sizeof(void *)); // 4 8 8 on 64-bit Linux
    uint16_t port = 8080;            // fixed-width types for wire formats and files

    int ports[3] = {80, 443, 8080};
    int *p = ports;                  // the array name becomes a pointer to ports[0]
    printf("%d %d\\n", *(p + 1), p[1]);    // 443 443: p[i] is just *(p + i)

    char host[] = "db";              // 3 bytes: 'd' 'b' '\\0'
    printf("%zu %zu\\n", strlen(host), sizeof(host)); // 2 3

    int x = 5;
    int *px = &x;                    // & takes the address, * follows it
    *px = 7;                         // x is now 7
    return 0;
}`);
const C_MEM = pre(`
char *name(void) {
    char tmp[32] = "api";        // stack: freed automatically when name() returns
    return tmp;                  // BUG: dangling pointer to a dead stack frame
}

char *buf = malloc(16);          // heap: lives until free(), may return NULL
if (buf == NULL) return -1;
strcpy(buf, "far more than sixteen bytes"); // BUG: buffer overflow
free(buf);
printf("%s\\n", buf);             // BUG: use-after-free
free(buf);                       // BUG: double free, corrupts the allocator

for (;;) { char *line = malloc(4096); handle(line); }  // BUG: leak, never freed

snprintf(out, sizeof out, "%s:%d", host, port);  // the safe way: bounded, always ends with '\\0'`);
const C_ERR = pre(`
#include <errno.h>
#include <fcntl.h>
#include <stdio.h>
#include <string.h>
#include <unistd.h>

int fd = open("/etc/app.conf", O_RDONLY);   // libc wrapper around the openat syscall
if (fd == -1) {
    // errno is set only on failure: read it now, before another call changes it
    fprintf(stderr, "open /etc/app.conf: %s\\n", strerror(errno));
    return 1;                                // "No such file or directory" (ENOENT)
}
char buf[4096];
ssize_t n = read(fd, buf, sizeof buf);       // may return fewer bytes than asked, 0 = EOF
if (n == -1 && errno == EINTR) { /* interrupted by a signal: retry */ }
close(fd);

$ strace -f -e trace=openat,connect ./app
openat(AT_FDCWD, "/etc/app.conf", O_RDONLY) = -1 ENOENT (No such file or directory)
connect(3, {sa_family=AF_INET, sin_port=htons(5432), sin_addr=inet_addr("10.0.0.5")}, 16) = -1 ECONNREFUSED (Connection refused)`);
const C_DEBUG = pre(`
$ ulimit -c unlimited              # allow core files from this shell
$ ./app
Segmentation fault (core dumped)
$ coredumpctl gdb app              # systemd hosts; otherwise: gdb ./app core
(gdb) bt                           # backtrace: the call chain at the crash
#0  parse_header (line=0x0) at http.c:42
#1  handle_request (req=0x55d0c8e012a0) at server.c:118
#2  main (argc=1, argv=0x7ffc9b1e3e58) at main.c:20
(gdb) frame 0
(gdb) print line
$1 = 0x0                           # a NULL pointer was dereferenced
(gdb) info locals

$ gcc -g -O1 -fsanitize=address -fno-omit-frame-pointer app.c -o app
$ ./app
==4242==ERROR: AddressSanitizer: heap-use-after-free on address 0x602000000010
READ of size 1 at 0x602000000010 thread T0
    #0 0x4011a6 in main app.c:9

$ valgrind --leak-check=full ./app   # no rebuild, but 20-50x slower
==4243==    definitely lost: 64 bytes in 1 blocks`);
INFRA.lessons.push({
  id: "lang-c-essentials", track: "languages", order: 7, icon: "🧱", level: 1, minutes: 16, tags: ["linux", "debugging", "security"],
  title: b("C for Infra Engineers: Pointers, Memory, Syscalls and Crashes", "שפת C למהנדסי תשתיות: pointers, זיכרון, syscalls וקריסות"),
  tldr: b("C is a thin layer over the machine: you compile and link to a native binary, you manage memory by hand with malloc and free, failures come back as -1 plus errno, and every libc call you care about ends in a syscall. Learn those four ideas plus gdb and AddressSanitizer, and you can read and debug the C under your whole stack.",
          "שפת C היא שכבה דקה מעל המכונה: מקמפלים ומקשרים לבינארי native, מנהלים זיכרון ביד עם malloc ו-free, כישלון חוזר בתור -1 יחד עם errno, וכל קריאת libc שחשובה לך נגמרת ב-syscall. עם ארבעת הרעיונות האלה, ועם gdb ו-AddressSanitizer, אפשר לקרוא ולעשות debug ל-C שנמצא מתחת לכל ה-stack שלך."),
  analogy: b("Other languages rent you a furnished apartment with a cleaning service. C hands you the keys to an empty warehouse and a box of numbered shelves. You can put anything anywhere, very fast, but nobody stops you from stacking boxes on a shelf that belongs to someone else, and nobody cleans up after you.",
             "שפות אחרות משכירות לך דירה מרוהטת עם שירות ניקיון. שפת C נותנת לך מפתח למחסן ריק וארגז של מדפים ממוספרים. אפשר לשים כל דבר בכל מקום, ומהר מאוד, אבל אף אחד לא עוצר אותך כשאתה מערים ארגזים על מדף של מישהו אחר, ואף אחד לא מנקה אחריך."),
  sections: [
    sec("Compile, link, run", "קומפילציה, linking והרצה",
      `<p>A <code>.c</code> file is compiled to an object file (<code>.o</code>): machine code with holes where outside functions are called. A header (<code>.h</code>) only promises that a function exists. The <strong>linker</strong> fills the holes, from other <code>.o</code> files, from a <strong>static</strong> library (<code>.a</code>, copied into the binary) or from a <strong>shared</strong> library (<code>.so</code>, loaded by <code>ld-linux.so</code> each time the program starts).</p>${C_BUILD}<p><code>ldd</code> lists the shared libraries a binary needs. A line that says <code>not found</code> means the program will not start. Real projects use a Makefile, which rebuilds only what changed:</p>${C_MAKE}<blockquote>💡 Lines under a target must start with a real tab, not spaces. "missing separator" from make almost always means spaces.</blockquote>`,
      `<p>קובץ <code>.c</code> עובר קומפילציה לקובץ אובייקט (<code>.o</code>): קוד מכונה עם חורים בכל מקום שבו קוראים לפונקציה מבחוץ. קובץ header (<code>.h</code>) רק מבטיח שפונקציה קיימת. ה-<strong>linker</strong> ממלא את החורים: מקבצי <code>.o</code> אחרים, מספרייה <strong>סטטית</strong> (<code>.a</code>, שמועתקת לתוך הבינארי) או מספרייה <strong>משותפת</strong> (<code>.so</code>, ש-<code>ld-linux.so</code> טוען בכל פעם שהתוכנית עולה).</p>${C_BUILD}<p>הפקודה <code>ldd</code> מציגה את הספריות המשותפות שהבינארי צריך. שורה עם <code>not found</code> אומרת שהתוכנית לא תעלה. בפרויקטים אמיתיים יש Makefile, שבונה מחדש רק את מה שהשתנה:</p>${C_MAKE}<blockquote>💡 שורות מתחת ל-target חייבות להתחיל בטאב אמיתי ולא ברווחים. השגיאה "missing separator" של make כמעט תמיד אומרת שיש שם רווחים.</blockquote>`),
    sec("Types, pointers, arrays and strings", "טיפוסים, pointers, מערכים ומחרוזות",
      `<p>A C type is a size in bytes, and the size of <code>int</code> or <code>long</code> depends on the platform. For network protocols and file formats use <code>uint16_t</code>, <code>uint32_t</code>, <code>int64_t</code>. A <strong>pointer</strong> is a variable that holds an address: <code>&amp;x</code> takes the address, <code>*p</code> follows it.</p>${C_TYPES}<ul><li>An array does not know its own length. Pass it as a pointer <strong>and</strong> a length, always.</li><li>A string is a <code>char *</code> to bytes that end with a <code>'\\0'</code> byte. <code>strlen</code> walks until it finds one. Forget it, and the program reads whatever memory comes next.</li><li><code>NULL</code> is an address that is never valid. Following it gives a segfault (<code>SIGSEGV</code>, exit code 139).</li></ul>`,
      `<p>טיפוס ב-C הוא גודל בבתים, והגודל של <code>int</code> או <code>long</code> תלוי בפלטפורמה. לפרוטוקולי רשת ולפורמטים של קבצים משתמשים ב-<code>uint16_t</code>, <code>uint32_t</code> ו-<code>int64_t</code>. משתנה מסוג <strong>pointer</strong> מחזיק כתובת: <code>&amp;x</code> לוקח את הכתובת, ו-<code>*p</code> הולך אליה.</p>${C_TYPES}<ul><li>מערך לא יודע מה האורך שלו. מעבירים אותו תמיד בתור pointer <strong>וגם</strong> אורך.</li><li>מחרוזת היא <code>char *</code> לבתים שנגמרים בבית <code>'\\0'</code>. הפונקציה <code>strlen</code> הולכת קדימה עד שהיא מוצאת אותו. אם הוא חסר, התוכנית קוראת את מה שבא אחר כך בזיכרון.</li><li>הערך <code>NULL</code> הוא כתובת שאף פעם לא תקינה. גישה אליה נותנת segfault (<code>SIGSEGV</code>, קוד יציאה 139).</li></ul>`),
    sec("Stack, heap and the four classic bugs", "זיכרון: stack, heap וארבעת הבאגים הקלאסיים",
      `<p>Local variables live on the <strong>stack</strong> and vanish when the function returns. Memory from <code>malloc</code> lives on the <strong>heap</strong> until you call <code>free</code>, exactly once.</p>${C_MEM}<table><tr><th>Bug</th><th>What you see</th></tr><tr><td>Buffer overflow</td><td>random crashes far away, or a remote code execution CVE</td></tr><tr><td>Use-after-free</td><td>wrong data, crashes, exploitable</td></tr><tr><td>Double free</td><td><code>free(): double free detected</code>, abort</td></tr><tr><td>Leak</td><td>RSS grows until the OOM killer arrives</td></tr></table><p><strong>Undefined behavior</strong> (UB) is code the C standard gives no meaning to: signed integer overflow, reading uninitialized memory, going out of bounds, dereferencing NULL. The compiler may assume UB never happens and optimize on that basis, so the bug can show up only with <code>-O2</code>, only on one compiler version, or as a deleted safety check.</p>`,
      `<p>משתנים מקומיים יושבים על ה-<strong>stack</strong> ונעלמים כשהפונקציה חוזרת. זיכרון מ-<code>malloc</code> יושב ב-<strong>heap</strong> עד שקוראים ל-<code>free</code>, פעם אחת בדיוק.</p>${C_MEM}<table><tr><th>באג</th><th>מה רואים</th></tr><tr><td>Buffer overflow</td><td>קריסות אקראיות במקום אחר, או CVE של הרצת קוד מרחוק</td></tr><tr><td>Use-after-free</td><td>נתונים שגויים, קריסות, ניתן לניצול</td></tr><tr><td>Double free</td><td>ההודעה <code>free(): double free detected</code> ואז abort</td></tr><tr><td>דליפה (leak)</td><td>ה-RSS גדל עד שה-OOM killer מגיע</td></tr></table><p>המונח <strong>Undefined behavior</strong> (UB) מתאר קוד שלתקן של C אין בשבילו שום משמעות: overflow של מספר שלם עם סימן, קריאה של זיכרון שלא אותחל, חריגה מגבולות מערך, גישה ל-NULL. הקומפיילר רשאי להניח ש-UB לא קורה אף פעם ולבצע אופטימיזציה לפי זה. לכן הבאג יכול להופיע רק עם <code>-O2</code>, רק בגרסה אחת של הקומפיילר, או בתור בדיקת בטיחות שפשוט נמחקה.</p>`),
    sec("Errors, errno and the syscall boundary", "שגיאות, errno והגבול מול ה-kernel",
      `<p>C has no exceptions. A function signals failure with its return value (<code>-1</code> or <code>NULL</code>) and puts the reason in the global <code>errno</code>. Most of libc that touches the outside world (<code>open</code>, <code>read</code>, <code>connect</code>, and <code>malloc</code> through <code>mmap</code>/<code>brk</code>) is a thin wrapper over a <strong>syscall</strong>, and the errno names are the kernel's: <code>ENOENT</code>, <code>EACCES</code>, <code>ECONNREFUSED</code>, <code>EMFILE</code>.</p>${C_ERR}<p>Because everything ends in a syscall, <code>strace</code> shows what any program really does, in any language, without its source. The return value of <code>main</code> becomes the exit code you see in <code>echo $?</code> and in Kubernetes as <code>exitCode</code>.</p>`,
      `<p>אין exceptions ב-C. פונקציה מסמנת כישלון בערך החזרה (<code>-1</code> או <code>NULL</code>) ושמה את הסיבה במשתנה הגלובלי <code>errno</code>. רוב הפונקציות של libc שנוגעות בעולם החיצון (<code>open</code>, <code>read</code>, <code>connect</code>, וגם <code>malloc</code> דרך <code>mmap</code> ו-<code>brk</code>) הן עטיפה דקה מעל <strong>syscall</strong>, ושמות ה-errno הם של ה-kernel: <code>ENOENT</code>, <code>EACCES</code>, <code>ECONNREFUSED</code>, <code>EMFILE</code>.</p>${C_ERR}<p>מכיוון שהכל נגמר ב-syscall, הכלי <code>strace</code> מראה מה כל תוכנית עושה באמת, בכל שפה, גם בלי קוד המקור. ערך ההחזרה של <code>main</code> הופך לקוד היציאה שרואים ב-<code>echo $?</code> וב-Kubernetes בתור <code>exitCode</code>.</p>`),
    sec("Debugging a crash: gdb, core dumps, sanitizers", "לחקור קריסה: gdb, core dumps ו-sanitizers",
      `<p>Build with <code>-g</code> (debug symbols) even for release; it does not slow the code, and you can strip the symbols into a separate file. When a process crashes, a <strong>core dump</strong> is a snapshot of its memory, and <code>gdb</code> reads it after the fact.</p>${C_DEBUG}<ul><li><strong>AddressSanitizer</strong> (<code>-fsanitize=address</code>) catches overflows and use-after-free at the exact line, about 2x slower. Add <code>undefined</code> for UB. Use it in CI and tests, not in production.</li><li><strong>valgrind</strong> needs no rebuild but is much slower. Good for leaks in a binary you didn't build.</li></ul><blockquote>⚠️ In a container, where the core goes is decided by the host's <code>/proc/sys/kernel/core_pattern</code>, not by the container. On many nodes it pipes to <code>systemd-coredump</code> or to nothing. Check it before an incident, not during one.</blockquote>`,
      `<p>בונים עם <code>-g</code> (סמלי debug) גם בגרסת release. זה לא מאט את הקוד, ואפשר להוציא את הסמלים לקובץ נפרד. כשתהליך קורס, <strong>core dump</strong> הוא צילום של הזיכרון שלו, ו-<code>gdb</code> קורא אותו בדיעבד.</p>${C_DEBUG}<ul><li>הכלי <strong>AddressSanitizer</strong> (<code>-fsanitize=address</code>) תופס overflow ו-use-after-free בשורה המדויקת, במחיר של האטה פי 2 בערך. מוסיפים <code>undefined</code> כדי לתפוס UB. משתמשים בו ב-CI ובטסטים, לא בפרודקשן.</li><li>הכלי <strong>valgrind</strong> לא דורש בנייה מחדש, אבל הוא איטי בהרבה. מתאים לחיפוש דליפות בבינארי שלא אתה בנית.</li></ul><blockquote>⚠️ בתוך קונטיינר, לאן ה-core נכתב נקבע ב-<code>/proc/sys/kernel/core_pattern</code> של ה-host ולא בקונטיינר. בהרבה nodes הוא מועבר ל-<code>systemd-coredump</code> או לשום מקום. כדאי לבדוק את זה לפני תקלה, לא באמצעה.</blockquote>`),
    sec("Where infra people meet C", "איפה אנשי תשתיות פוגשים C",
      `<ul><li><strong>The Linux kernel</strong> and its modules and drivers. eBPF programs are a restricted C too.</li><li><strong>Servers you run:</strong> nginx, HAProxy, Redis, PostgreSQL (and its extensions), memcached, OpenSSH, OpenSSL, curl.</li><li><strong>CPython</strong> is C, and so are the native parts of wheels like <code>psycopg2</code> and <code>numpy</code>. A segfault in a Python service is usually in one of them.</li><li><strong>libc in your image.</strong> Debian, Ubuntu and distroless use glibc. Alpine uses musl. A binary linked against glibc fails on Alpine with <code>not found</code> because <code>/lib64/ld-linux-x86-64.so.2</code> is missing, and musl also differs in DNS resolution and <code>malloc</code> speed.</li><li><strong>CVEs.</strong> Heartbleed (an OpenSSL over-read), GHOST (a glibc overflow) and Baron Samedit (a sudo heap overflow) are all memory bugs. That is why memory-safe languages are pushed for new code, and why you patch these packages first.</li></ul>`,
      `<ul><li><strong>ה-kernel של Linux</strong>, עם המודולים וה-drivers שלו. גם תוכניות eBPF נכתבות בגרסה מוגבלת של C.</li><li><strong>שרתים שאתה מריץ:</strong> nginx, HAProxy, Redis, PostgreSQL (והתוספים שלו), memcached, OpenSSH, OpenSSL, curl.</li><li>גם <strong>CPython</strong> כתוב ב-C, וכך גם החלקים ה-native של חבילות כמו <code>psycopg2</code> ו-<code>numpy</code>. כששירות Python עושה segfault, בדרך כלל הבעיה באחת מהן.</li><li><strong>ה-libc שב-image.</strong> ב-Debian, ב-Ubuntu וב-distroless יש glibc, וב-Alpine יש musl. בינארי שקושר מול glibc נכשל ב-Alpine עם <code>not found</code>, כי <code>/lib64/ld-linux-x86-64.so.2</code> חסר. ל-musl יש גם הבדלים ב-DNS ובמהירות של <code>malloc</code>.</li><li><strong>חולשות CVE.</strong> החולשות Heartbleed (קריאה מעבר לגבול ב-OpenSSL), GHOST (overflow ב-glibc) ו-Baron Samedit (heap overflow ב-sudo) הן כולן באגים של זיכרון. בגלל זה דוחפים שפות עם memory safety לקוד חדש, ובגלל זה החבילות האלה הן הראשונות שמעדכנים.</li></ul>`)
  ],
  diagram: "main.c  --gcc -c-->  main.o  --\\\n                                  +--ld-->  hello  --exec-->  ld-linux.so loads libc.so.6  -->  process\ngreet.c --gcc -c-->  greet.o --/                                                                   |\n                                                         open() / read() / malloc()  -->  syscalls  -->  kernel",
  handsOn: [
    { cmd: "gcc -Wall -Wextra -g -O1 -fsanitize=address,undefined app.c -o app && ./app", what: b("Build with warnings and both sanitizers, then run. Any memory bug or UB is reported with the file and line.", "בנייה עם אזהרות ועם שני ה-sanitizers, ואז הרצה. כל באג זיכרון או UB מדווח עם שם הקובץ ומספר השורה.") },
    { cmd: "ldd /usr/bin/curl", what: b("See which shared libraries a real binary loads, and from which paths.", "לראות אילו ספריות משותפות בינארי אמיתי טוען, ומאיזה נתיב.") },
    { cmd: "strace -f -e trace=%file,%network curl -s https://example.org -o /dev/null", what: b("Watch the file and network syscalls of a program: config files it opens, DNS, the connect.", "לעקוב אחרי ה-syscalls של קבצים ורשת: קבצי config שהתוכנית פותחת, DNS וה-connect.") }
  ],
  mnemonic: b("Three questions for every line of C: who owns this memory, how big is it, and did that call fail?", "שלוש שאלות לכל שורת C: של מי הזיכרון הזה, מה הגודל שלו, והאם הקריאה הזאת נכשלה?"),
  pitfalls: [
    b("Ignoring return values. <code>malloc</code> can return NULL, <code>write</code> can write fewer bytes than asked, and <code>read</code> can be interrupted with <code>EINTR</code>.", "התעלמות מערכי החזרה. הפונקציה <code>malloc</code> יכולה להחזיר NULL, <code>write</code> יכולה לכתוב פחות בתים ממה שביקשו, ו-<code>read</code> יכולה להיקטע עם <code>EINTR</code>."),
    b("Using <code>strcpy</code>, <code>strcat</code>, <code>sprintf</code> or <code>gets</code>. They write past the buffer. Use <code>snprintf</code> and pass sizes.", "שימוש ב-<code>strcpy</code>, <code>strcat</code>, <code>sprintf</code> או <code>gets</code>. הן כותבות מעבר ל-buffer. משתמשים ב-<code>snprintf</code> ומעבירים גדלים."),
    b("Shipping binaries without symbols and without a place for core dumps. The first crash in production then tells you nothing.", "שחרור בינאריים בלי סמלים ובלי מקום ל-core dumps. אז הקריסה הראשונה בפרודקשן לא מלמדת אותך כלום."),
    b("Copying a binary built on Ubuntu into an Alpine image. It fails with <code>not found</code> even though the file is there.", "העתקה של בינארי שנבנה על Ubuntu לתוך image של Alpine. הוא נכשל עם <code>not found</code> למרות שהקובץ קיים.")
  ],
  interview: [
    { q: b("A C service segfaults in production inside a container. How do you investigate?", "שירות שכתוב ב-C עושה segfault בפרודקשן בתוך קונטיינר. איך חוקרים?"), a: b("Confirm the signal: exit code 139 is SIGSEGV. Make sure a core is kept (host core_pattern, systemd-coredump, ulimit -c), then open it with gdb and the matching debug symbols and run bt to get the crashing frame. In parallel, reproduce in a test build with -fsanitize=address, which points at the line of the overflow or use-after-free. Check what changed: a new input, a library version, a compiler flag.", "קודם מאמתים את ה-signal: קוד יציאה 139 הוא SIGSEGV. מוודאים שה-core נשמר (core_pattern של ה-host, systemd-coredump, ulimit -c), פותחים אותו ב-gdb עם סמלי ה-debug המתאימים, ומריצים bt כדי לקבל את ה-frame שקרס. במקביל משחזרים בבנייה של טסטים עם -fsanitize=address, שמצביעה על השורה של ה-overflow או ה-use-after-free. בודקים גם מה השתנה: קלט חדש, גרסת ספרייה, דגל של הקומפיילר.") },
    { q: b("What is undefined behavior, and why should an infra engineer care?", "מה זה undefined behavior, ולמה זה צריך לעניין מהנדס תשתיות?"), a: b("Code the standard gives no meaning to, like signed overflow or out-of-bounds access. The compiler assumes it never happens, so a compiler upgrade or a new -O level can change what the program does, even delete a bounds check. For infra it means a 'no code change' rebuild can break or open a hole, so run sanitizers in CI and roll compiler upgrades like any risky change.", "קוד שלתקן אין בשבילו משמעות, כמו overflow עם סימן או גישה מחוץ לגבולות. הקומפיילר מניח שזה לא קורה, ולכן שדרוג קומפיילר או רמת -O חדשה יכולים לשנות את מה שהתוכנית עושה, ואפילו למחוק בדיקת גבולות. בתשתיות זה אומר שבנייה מחדש בלי שינוי בקוד יכולה לשבור משהו או לפתוח חור. לכן מריצים sanitizers ב-CI ומעלים גרסת קומפיילר בזהירות, כמו כל שינוי מסוכן.") },
    { q: b("A binary runs on Debian but fails on Alpine with 'not found', and the file exists. Why?", "בינארי רץ על Debian ונכשל על Alpine עם 'not found', למרות שהקובץ קיים. למה?"), a: b("It is dynamically linked against glibc, and the 'not found' is about its loader, /lib64/ld-linux-x86-64.so.2, which Alpine (musl) doesn't have. Fix it by building on Alpine, linking statically, or using a glibc base like debian-slim or distroless.", "הוא מקושר דינמית מול glibc, וה-'not found' מתייחס ל-loader שלו, <code>/lib64/ld-linux-x86-64.so.2</code>, שלא קיים ב-Alpine (שמשתמש ב-musl). הפתרון: לבנות על Alpine, לקשר סטטית, או להשתמש ב-image בסיס עם glibc כמו debian-slim או distroless.") }
  ],
  quiz: [
    { q: b("char host[] = \"db\"; What are strlen(host) and sizeof(host)?", "בהינתן char host[] = \"db\", מה מחזירים strlen(host) ו-sizeof(host)?"), options: [b("2 and 2", "2 ו-2"), b("2 and 3", "2 ו-3"), b("3 and 3", "3 ו-3"), b("2 and 8", "2 ו-8")], answer: 1, explain: b("strlen counts up to the NUL byte. sizeof counts the array, NUL included.", "הפונקציה strlen סופרת עד בית ה-NUL. האופרטור sizeof סופר את כל המערך, כולל ה-NUL.") },
    { q: b("A program calls free(p) and then reads p[0]. What is this bug?", "תוכנית קוראת ל-free(p) ואחר כך קוראת את p[0]. איזה באג זה?"), options: [b("A memory leak", "דליפת זיכרון"), b("Double free", "שחרור כפול (double free)"), b("Use-after-free", "שימוש אחרי שחרור (use-after-free)"), b("Stack overflow", "גלישת stack")], answer: 2, explain: b("The memory may already belong to another allocation. AddressSanitizer reports it as heap-use-after-free.", "ייתכן שהזיכרון כבר שייך להקצאה אחרת. ה-AddressSanitizer מדווח על זה בתור heap-use-after-free.") },
    { q: b("open() returned -1. Where is the reason?", "הפונקציה open() החזירה -1. איפה נמצאת הסיבה?"), options: [b("In errno", "במשתנה errno"), b("In the return value", "בערך ההחזרה"), b("In an exception", "בתוך exception"), b("In stderr", "בפלט stderr")], answer: 0, explain: b("errno holds the code, such as ENOENT. Read it right away, before another call overwrites it.", "המשתנה errno מחזיק את הקוד, למשל ENOENT. קוראים אותו מיד, לפני שקריאה אחרת דורסת אותו.") },
    { q: b("Which tool shows the syscalls a running program makes, without its source code?", "איזה כלי מראה את ה-syscalls שתוכנית רצה מבצעת, בלי קוד המקור?"), options: [b("ldd", "ldd"), b("gdb", "gdb"), b("make", "make"), b("strace", "strace")], answer: 3, explain: b("strace traces syscalls with their arguments, results and errno names.", "הכלי strace עוקב אחרי syscalls, עם הפרמטרים, התוצאות ושמות ה-errno.") }
  ],
  related: ["lang-cpp-essentials", "linking-binaries", "compilers-how-code-runs", "memory", "processes-linux", "linux-crash-debugging", "linux-perf-tracing", "lang-compare"]
});

// ------------------------------------------------------------------ C++
const CPP_BASICS = pre(`
#include <string>
#include <unordered_map>
#include <vector>

struct Backend {
    std::string host;          // owns its bytes, grows by itself, no '\\0' bookkeeping
    int port = 80;
    bool healthy = true;
};

void markDown(Backend& b) { b.healthy = false; }   // reference: an alias, never null

int countHealthy(const std::vector<Backend>& pool) {  // const&: read-only, no copy
    int n = 0;
    for (const auto& b : pool) if (b.healthy) ++n;
    return n;
}

std::vector<Backend> pool{{"10.0.0.5", 8080}, {"10.0.0.6", 8080}};
std::unordered_map<std::string, int> hits;
hits["/health"]++;            // operator[] inserts 0 first if the key is missing
markDown(pool[0]);            // pool[0] changed, nothing copied`);
const CPP_RAII = pre(`
class Fd {
public:
    explicit Fd(const char* path) : fd_(::open(path, O_RDONLY)) {
        if (fd_ == -1) throw std::system_error(errno, std::generic_category(), path);
    }
    ~Fd() { if (fd_ != -1) ::close(fd_); }   // destructor: runs on every way out
    Fd(const Fd&) = delete;                   // no copies: exactly one owner
    int get() const { return fd_; }
private:
    int fd_;
};

void load() {
    Fd f("/etc/app.conf");
    parse(f.get());      // if parse throws, ~Fd still closes the file
}                        // f leaves scope here: closed, no free/close to forget

auto conn = std::make_unique<Conn>("db:5432");  // one owner, deleted automatically
pool.push_back(std::move(conn));                // ownership moves into the pool
// conn->query();                               // BUG: conn is now null

auto cfg = std::make_shared<Config>(loadConfig()); // shared owners, reference-counted
std::thread t([cfg] { watch(*cfg); });            // copying cfg adds an owner
t.detach();                                       // freed when the last owner is gone`);
const CPP_MODERN = pre(`
template <typename T>
T clampTo(T v, T lo, T hi) { return v < lo ? lo : (v > hi ? hi : v); }
clampTo(150, 0, 100);       // T = int: the compiler generates an int version
clampTo(1.5, 0.0, 1.0);     // T = double: a second, separate copy

std::sort(pool.begin(), pool.end(),
          [](const Backend& a, const Backend& b) { return a.port < b.port; }); // lambda
auto it = std::find_if(pool.begin(), pool.end(),
                       [](const auto& b) { return !b.healthy; });
if (it != pool.end()) { /* found one */ }

std::optional<int> parsePort(std::string_view s);   // C++17: a value or nothing
if (auto p = parsePort("8080")) listen(*p);
for (const auto& [path, n] : hits) { /* C++17 structured bindings */ }

// error codes instead of exceptions (C++23; absl::StatusOr in older code)
std::expected<Config, std::string> readConfig(std::string_view path);`);
const CPP_CMAKE = pre(`
# CMakeLists.txt
cmake_minimum_required(VERSION 3.20)
project(edgeproxy LANGUAGES CXX)

set(CMAKE_CXX_STANDARD 20)
set(CMAKE_CXX_STANDARD_REQUIRED ON)

find_package(OpenSSL REQUIRED)
add_executable(edgeproxy src/main.cpp src/router.cpp)
target_link_libraries(edgeproxy PRIVATE OpenSSL::SSL)
target_compile_options(edgeproxy PRIVATE -Wall -Wextra)

$ cmake -S . -B build -G Ninja -DCMAKE_BUILD_TYPE=RelWithDebInfo
$ cmake --build build -j

# in a runtime image older than the build image:
$ ./edgeproxy
./edgeproxy: /lib/x86_64-linux-gnu/libstdc++.so.6: version \`GLIBCXX_3.4.32' not found (required by ./edgeproxy)

$ objdump -T build/edgeproxy | grep -o 'GLIBCXX_[0-9.]*' | sort -Vu | tail -1   # what the binary needs
$ strings /lib/x86_64-linux-gnu/libstdc++.so.6 | grep '^GLIBCXX_' | sort -V | tail -1 # what the image has`);
const CPP_PERF = pre(`
# sanitizers: a test build, never production
$ cmake -B build-asan -DCMAKE_BUILD_TYPE=Debug \\
    -DCMAKE_CXX_FLAGS="-fsanitize=address,undefined -fno-omit-frame-pointer"
# -fsanitize=thread finds data races (it cannot be combined with address)

# where does the CPU go? (needs symbols, plus frame pointers or DWARF)
$ perf record -F 99 -g -p $(pidof edgeproxy) -- sleep 30
$ perf report --no-children | head -40
$ perf script | stackcollapse-perf.pl | flamegraph.pl > cpu.svg

$ c++filt _ZNSt6vectorIiSaIiEE9push_backERKi
std::vector<int, std::allocator<int> >::push_back(int const&)

terminate called after throwing an instance of 'std::out_of_range'
  what():  vector::_M_range_check: __n (which is 5) >= this->size() (which is 3)
Aborted (core dumped)          # an uncaught exception: SIGABRT, exit code 134`);
INFRA.lessons.push({
  id: "lang-cpp-essentials", track: "languages", order: 8, icon: "🧩", level: 2, minutes: 16, tags: ["linux", "debugging", "performance"],
  title: b("C++ for Infra Engineers: RAII, Smart Pointers, CMake and the ABI Trap", "שפת C++ למהנדסי תשתיות: RAII, smart pointers, CMake ומלכודת ה-ABI"),
  tldr: b("C++ is C plus ownership you can see in the types: destructors release resources at scope exit (RAII), unique_ptr and shared_ptr replace malloc and free, and the standard library gives you string, vector and hash maps. In production you mostly meet it through CMake builds, libstdc++ version errors in containers, sanitizer reports and perf flame graphs of Envoy, ClickHouse or PyTorch.",
          "שפת C++ היא C ועוד בעלות שרואים בטיפוסים: destructors משחררים משאבים ביציאה מה-scope (RAII), הטיפוסים unique_ptr ו-shared_ptr מחליפים את malloc ו-free, והספרייה הסטנדרטית נותנת string, vector ו-hash maps. בפרודקשן פוגשים אותה ב-Envoy, ב-ClickHouse וב-PyTorch, בעיקר דרך build עם CMake, דוחות של sanitizers ו-perf, ושגיאות של גרסת libstdc++ בתוך קונטיינרים."),
  analogy: b("C gives you the warehouse keys. C++ gives you the same warehouse with a rule: every box gets a label with its owner's name, and when the owner leaves the building the box is cleared away automatically. Boxes can be handed over (move) or shared with a sign-out sheet (shared_ptr). The warehouse is just as fast, but you can still ignore the labels if you insist.",
             "שפת C נותנת לך את המפתח למחסן. שפת C++ נותנת את אותו מחסן עם כלל: על כל ארגז יש תווית עם שם הבעלים, וכשהבעלים יוצא מהבניין הארגז מפונה אוטומטית. אפשר להעביר ארגז לבעלים חדש (move), או לשתף אותו עם דף חתימות (shared_ptr). המחסן מהיר בדיוק כמו קודם, אבל אם אתה מתעקש, עדיין אפשר להתעלם מהתוויות."),
  sections: [
    sec("What C++ adds: classes, references, containers", "מה C++ מוסיפה: classes, references ו-containers",
      `<p>Classes and structs bundle data with methods. A <strong>reference</strong> (<code>T&amp;</code>) is an alias for an existing object: no copy, no null, no <code>*</code> to write. <code>const T&amp;</code> is the default way to pass anything bigger than a number. Instead of <code>char*</code> and hand-sized arrays you use the standard containers.</p>${CPP_BASICS}<ul><li><code>std::string</code>: owns and resizes its buffer.</li><li><code>std::vector&lt;T&gt;</code>: a growable array, contiguous in memory, the default container.</li><li><code>std::unordered_map&lt;K, V&gt;</code>: a hash map. <code>std::map</code> is a sorted tree.</li></ul><blockquote>⚠️ Passing <code>std::vector&lt;Backend&gt;</code> by value copies every element. In a hot path, a missing <code>&amp;</code> is a real latency bug.</blockquote>`,
      `<p>ב-C++, classes ו-structs מאגדים נתונים עם מתודות. <strong>reference</strong> (<code>T&amp;</code>) הוא שם נוסף לאובייקט קיים: בלי עותק, בלי null ובלי <code>*</code>. הדרך הרגילה להעביר כל דבר שגדול ממספר היא <code>const T&amp;</code>. במקום <code>char*</code> ומערכים שמנהלים להם את הגודל ביד, משתמשים ב-containers הסטנדרטיים.</p>${CPP_BASICS}<ul><li>הטיפוס <code>std::string</code>: מחזיק את ה-buffer שלו ומגדיל אותו לבד.</li><li>הטיפוס <code>std::vector&lt;T&gt;</code>: מערך שגדל, רציף בזיכרון, ה-container של ברירת המחדל.</li><li>הטיפוס <code>std::unordered_map&lt;K, V&gt;</code>: טבלת hash. הטיפוס <code>std::map</code> הוא עץ ממוין.</li></ul><blockquote>⚠️ העברה של <code>std::vector&lt;Backend&gt;</code> לפי ערך מעתיקה כל איבר. בקוד חם, <code>&amp;</code> שחסר הוא באג latency אמיתי.</blockquote>`),
    sec("RAII, smart pointers and move", "מי הבעלים: RAII, smart pointers ו-move",
      `<p><strong>RAII</strong> (Resource Acquisition Is Initialization): a constructor grabs a resource, the destructor releases it, and the destructor runs whenever the object leaves scope, by return, by <code>break</code> or by an exception. Files, sockets, locks (<code>std::lock_guard</code>) and memory all work this way, so there is no <code>free</code> or <code>close</code> to forget.</p>${CPP_RAII}<ul><li><code>unique_ptr</code>: one owner, zero overhead. The default.</li><li><code>shared_ptr</code>: several owners, an atomic reference count. Use it only when ownership is really shared.</li><li><code>std::move</code> does not move anything by itself; it marks an object as "you may steal from me". A moved-from vector or string is cheap to create from and should not be used again except to assign a new value.</li></ul>`,
      `<p>העיקרון <strong>RAII</strong> (Resource Acquisition Is Initialization) פשוט: ה-constructor תופס משאב, ה-destructor משחרר אותו, וה-destructor רץ בכל פעם שהאובייקט יוצא מה-scope, בין אם דרך return, דרך <code>break</code> או דרך exception. קבצים, sockets, מנעולים (<code>std::lock_guard</code>) וזיכרון עובדים כולם כך, ולכן אין <code>free</code> או <code>close</code> לשכוח.</p>${CPP_RAII}<ul><li>הטיפוס <code>unique_ptr</code>: בעלים אחד, בלי תקורה. זו ברירת המחדל.</li><li>הטיפוס <code>shared_ptr</code>: כמה בעלים, עם מונה הפניות אטומי. משתמשים בו רק כשהבעלות באמת משותפת.</li><li>הפונקציה <code>std::move</code> לא מזיזה כלום בעצמה. היא מסמנת אובייקט בתור "מותר לקחת ממני". יצירה מ-vector או string שעברו move היא זולה, ואסור להשתמש בהם שוב, חוץ מלהציב בהם ערך חדש.</li></ul>`),
    sec("Templates, the STL, modern idioms and errors", "קריאת templates, ה-STL, סגנון מודרני ושגיאות",
      `<p>You need to <em>read</em> templates, not write clever ones. A template is a recipe: the compiler writes a separate copy of the code for each type you use it with, which is why C++ builds are slow and error messages are long. The STL is containers plus algorithms that work through iterators.</p>${CPP_MODERN}<p>Modern C++ (11, 17, 20) reads much closer to Go or C#: <code>auto</code>, range-for, lambdas, <code>std::optional</code>, <code>std::string_view</code>, structured bindings. If you see raw <code>new</code> and <code>delete</code>, it is either old code or a review comment.</p><p><strong>Errors:</strong> the language has exceptions, but many infra codebases ban them. Google's style, gRPC and Abseil-based code use status types (<code>absl::Status</code>), and LLVM builds with <code>-fno-exceptions</code>. An exception nobody catches calls <code>std::terminate</code>: the process aborts with SIGABRT, exit code 134.</p>`,
      `<p>צריך לדעת <em>לקרוא</em> templates, לא לכתוב templates מתוחכמים. כל template הוא מתכון: הקומפיילר כותב עותק נפרד של הקוד לכל טיפוס שמשתמשים בו. בגלל זה ה-build של C++ איטי, והודעות השגיאה ארוכות. ה-STL הוא containers יחד עם אלגוריתמים שעובדים דרך iterators.</p>${CPP_MODERN}<p>קוד C++ מודרני (11, 17, 20) נקרא הרבה יותר כמו Go או C#: <code>auto</code>, לולאת range-for, lambdas, <code>std::optional</code>, <code>std::string_view</code> ו-structured bindings. כשרואים <code>new</code> ו-<code>delete</code> חשופים, זה או קוד ישן או הערה ב-code review.</p><p><strong>שגיאות:</strong> לשפה יש exceptions, אבל הרבה פרויקטי תשתית אוסרים עליהם. הסגנון של Google, וגם gRPC וקוד שמבוסס על Abseil, משתמשים בטיפוסי status (<code>absl::Status</code>), ו-LLVM נבנה עם <code>-fno-exceptions</code>. כש-exception לא נתפס, נקראת <code>std::terminate</code>: התהליך עושה abort עם SIGABRT, וקוד היציאה הוא 134.</p>`),
    sec("Building with CMake, and the libstdc++ ABI trap", "בנייה עם CMake, ומלכודת ה-ABI של libstdc++",
      `<p>CMake does not build anything itself. It generates Ninja or Make files from a <code>CMakeLists.txt</code>. Modern CMake is target-based: you attach sources, libraries and flags to a target.</p>${CPP_CMAKE}<p>C++ binaries also link <code>libstdc++.so.6</code> dynamically, and each GCC release adds new symbol versions (<code>GLIBCXX_3.4.x</code>). A binary built in a newer image than the one it runs in fails to start. Fixes, in order of preference:</p><ol><li>Build and run on the <strong>same distro release</strong> (a multi-stage Dockerfile with matching bases).</li><li>Link the C++ runtime statically: <code>-static-libstdc++ -static-libgcc</code>.</li><li>Link fully statically, usually against musl. Watch out for DNS and <code>dlopen</code>.</li></ol><blockquote>⚠️ The ABI of <code>std::string</code> crosses library boundaries. Native extensions for a framework such as PyTorch must use the same compiler family and the same <code>_GLIBCXX_USE_CXX11_ABI</code> value as the framework, or you get undefined-symbol errors at import.</blockquote>`,
      `<p>הכלי CMake לא בונה כלום בעצמו. הוא מייצר קבצי Ninja או Make מתוך <code>CMakeLists.txt</code>. ב-CMake מודרני הכל מבוסס targets: מצמידים ל-target קבצי מקור, ספריות ודגלים.</p>${CPP_CMAKE}<p>בינאריים של C++ גם מקושרים דינמית ל-<code>libstdc++.so.6</code>, וכל גרסה של GCC מוסיפה גרסאות סמלים חדשות (<code>GLIBCXX_3.4.x</code>). בינארי שנבנה ב-image חדש יותר מזה שהוא רץ בו לא יעלה. הפתרונות, לפי סדר עדיפות:</p><ol><li>לבנות ולהריץ על <strong>אותה גרסת distro</strong> (Dockerfile מסוג multi-stage עם images בסיס תואמים).</li><li>לקשר סטטית את ה-runtime של C++: <code>-static-libstdc++ -static-libgcc</code>.</li><li>לקשר הכל סטטית, בדרך כלל מול musl. צריך להיזהר עם DNS ועם <code>dlopen</code>.</li></ol><blockquote>⚠️ ה-ABI של <code>std::string</code> עובר בין ספריות. תוספים native ל-framework כמו PyTorch חייבים להיבנות עם אותה משפחת קומפיילר ועם אותו ערך של <code>_GLIBCXX_USE_CXX11_ABI</code> כמו ה-framework. אחרת מקבלים שגיאות undefined symbol כבר ב-import.</blockquote>`),
    sec("Sanitizers, perf and flame graphs", "לחקור באגים וביצועים עם sanitizers ו-perf",
      `<p>The C tools all apply, and C++ adds two habits: read mangled names with <code>c++filt</code>, and know what an uncaught exception looks like.</p>${CPP_PERF}<ul><li><strong>ASan + UBSan</strong> in CI catch use-after-move bugs that turn into use-after-free, iterator invalidation and overflows.</li><li><strong>TSan</strong> (<code>-fsanitize=thread</code>) finds data races. Run it on the concurrency tests.</li><li><strong>perf</strong> samples the CPU. A flame graph shows where the time goes: wide boxes are the hot code. Release builds often lack frame pointers, so build with <code>-fno-omit-frame-pointer</code> or use <code>perf record --call-graph dwarf</code>.</li></ul>`,
      `<p>כל הכלים של C עובדים גם כאן, ו-C++ מוסיפה שני הרגלים: לקרוא שמות מעוותים (mangled) עם <code>c++filt</code>, ולזהות איך נראה exception שלא נתפס.</p>${CPP_PERF}<ul><li>הכלים <strong>ASan ו-UBSan</strong> ב-CI תופסים שימוש אחרי move שהופך ל-use-after-free, iterators שהפכו ללא תקפים, ו-overflows.</li><li>הכלי <strong>TSan</strong> (<code>-fsanitize=thread</code>) מוצא data races. מריצים אותו על טסטי המקביליות.</li><li>הכלי <strong>perf</strong> דוגם את ה-CPU. ב-flame graph רואים לאן הזמן הולך: קופסאות רחבות הן הקוד החם. ב-build של release בדרך כלל אין frame pointers, ולכן בונים עם <code>-fno-omit-frame-pointer</code> או משתמשים ב-<code>perf record --call-graph dwarf</code>.</li></ul>`),
    sec("Where infra meets C++", "איפה תשתיות פוגשות C++",
      `<table><tr><th>Project</th><th>What you will touch</th></tr><tr><td>Envoy (Istio, many gateways)</td><td>proxy crashes and stack traces, filters, tcmalloc memory stats</td></tr><tr><td>ClickHouse</td><td>query memory limits, jemalloc, core dumps on bad queries</td></tr><tr><td>RocksDB</td><td>embedded in Kafka Streams, TiKV and many databases: compaction and block cache tuning</td></tr><tr><td>MongoDB, ScyllaDB</td><td>server-side crashes, tcmalloc behaviour</td></tr><tr><td>PyTorch, TensorRT, ONNX Runtime, CUDA</td><td>matching CUDA, driver and libstdc++ versions; native extension builds</td></tr><tr><td>gRPC core</td><td>the engine under the Python, Ruby and PHP clients</td></tr></table><p>You rarely write this code. You build it, ship it with symbols, read its crashes and profiles, and file a bug report the maintainers can act on: version, backtrace, flame graph, reproducer.</p>`,
      `<table><tr><th>פרויקט</th><th>במה תיגע</th></tr><tr><td>Envoy (ב-Istio ובהרבה gateways)</td><td>קריסות של ה-proxy ו-stack traces, filters, נתוני זיכרון של tcmalloc</td></tr><tr><td>ClickHouse</td><td>מגבלות זיכרון לשאילתות, jemalloc, core dumps משאילתות בעייתיות</td></tr><tr><td>RocksDB</td><td>משובץ ב-Kafka Streams, ב-TiKV ובהרבה מסדי נתונים: כיוונון של compaction ושל ה-block cache</td></tr><tr><td>MongoDB, ScyllaDB</td><td>קריסות בצד השרת, ההתנהגות של tcmalloc</td></tr><tr><td>PyTorch, TensorRT, ONNX Runtime, CUDA</td><td>התאמה בין גרסאות CUDA, ה-driver ו-libstdc++, ובנייה של תוספים native</td></tr><tr><td>gRPC core</td><td>המנוע שמתחת ל-clients של Python, Ruby ו-PHP</td></tr></table><p>לרוב לא תכתוב את הקוד הזה. אתה בונה אותו, משחרר אותו עם סמלים, קורא את הקריסות ואת ה-profiles שלו, ופותח דיווח באג שה-maintainers יכולים לעבוד איתו: גרסה, backtrace, flame graph ודרך לשחזר.</p>`)
  ],
  diagram: "CMakeLists.txt --cmake--> build.ninja --ninja--> *.o --link--> edgeproxy\n                                                                    |\n                         runtime image:  libstdc++.so.6 (GLIBCXX_3.4.x)  >=  what the build compiler needs?\n                                           yes -> starts        no -> \"version GLIBCXX_... not found\"",
  handsOn: [
    { cmd: "g++ -std=c++20 -g -O1 -fsanitize=address,undefined app.cpp -o app && ./app", what: b("Build a small program with both sanitizers. Try reading a vector out of range or using a unique_ptr after std::move.", "בניית תוכנית קטנה עם שני ה-sanitizers. נסה לקרוא מ-vector מחוץ לטווח, או להשתמש ב-unique_ptr אחרי std::move.") },
    { cmd: "cmake -S . -B build -DCMAKE_BUILD_TYPE=RelWithDebInfo && cmake --build build -j", what: b("The standard out-of-source CMake build: optimized, with debug symbols.", "ה-build הסטנדרטי של CMake מחוץ לתיקיית המקור: עם אופטימיזציה ועם סמלי debug.") },
    { cmd: "objdump -T ./app | grep -o 'GLIBCXX_[0-9.]*' | sort -Vu | tail -1", what: b("The newest libstdc++ symbol version the binary needs. Compare it with the runtime image before you ship.", "גרסת הסמל החדשה ביותר של libstdc++ שהבינארי צריך. השווה אותה ל-image של זמן הריצה לפני שאתה משחרר.") }
  ],
  mnemonic: b("Scope owns it, unique_ptr by default, moved means gone, and build where you run.", "ה-scope הוא הבעלים, unique_ptr כברירת מחדל, מה שעבר move כבר לא שלך, ובונים איפה שמריצים."),
  pitfalls: [
    b("Using an object after <code>std::move</code>. A moved-from <code>unique_ptr</code> is null, and a moved-from string has an unspecified value.", "שימוש באובייקט אחרי <code>std::move</code>. מצביע <code>unique_ptr</code> שעבר move הוא null, ולמחרוזת שעברה move יש ערך לא מוגדר."),
    b("Keeping a reference or iterator into a <code>std::vector</code> and then calling <code>push_back</code>. If the vector grows, it moves to new memory and the old reference dangles.", "שמירת reference או iterator לתוך <code>std::vector</code> ואז קריאה ל-<code>push_back</code>. אם ה-vector גדל, הוא עובר לזיכרון חדש, וה-reference הישן מצביע על זיכרון משוחרר."),
    b("<code>shared_ptr</code> everywhere. Two objects that hold each other never reach a count of zero and leak. Break cycles with <code>weak_ptr</code>.", "שימוש ב-<code>shared_ptr</code> בכל מקום. שני אובייקטים שמחזיקים זה את זה לא מגיעים אף פעם למונה אפס, והזיכרון דולף. שוברים מעגלים עם <code>weak_ptr</code>."),
    b("Building in a new image and running in an older one. The result is <code>GLIBCXX_... not found</code> at start-up.", "ביצוע build ב-image חדש והרצה ב-image ישן יותר. התוצאה היא <code>GLIBCXX_... not found</code> כבר בעלייה.")
  ],
  interview: [
    { q: b("What is RAII, and why does it matter for a proxy like Envoy?", "מה זה RAII, ולמה זה חשוב ל-proxy כמו Envoy?"), a: b("Resources are tied to object lifetime: acquired in the constructor, released in the destructor at scope exit, on every path including exceptions. A proxy holds thousands of sockets, buffers and locks, and RAII releases each one deterministically and immediately, with no garbage-collector pauses, which is why C++ suits a low-latency data plane.", "משאבים קשורים לזמן החיים של אובייקט: נתפסים ב-constructor ומשתחררים ב-destructor ביציאה מה-scope, בכל מסלול, כולל exceptions. ל-proxy יש אלפי sockets, buffers ומנעולים, ו-RAII משחרר כל אחד מהם מיד ובאופן צפוי, בלי עצירות של garbage collector. בגלל זה C++ מתאימה ל-data plane שצריך latency נמוך.") },
    { q: b("unique_ptr or shared_ptr: which do you reach for, and why?", "מה בוחרים, unique_ptr או shared_ptr, ולמה?"), a: b("unique_ptr by default: one clear owner, no overhead, and ownership moves explicitly with std::move. shared_ptr only when several parts truly own the object and none outlives the others predictably. It costs an atomic count on every copy and can leak through cycles, which weak_ptr breaks.", "ברירת המחדל היא unique_ptr: בעלים אחד וברור, בלי תקורה, והבעלות עוברת במפורש עם std::move. משתמשים ב-shared_ptr רק כשכמה חלקים באמת מחזיקים באובייקט ואין דרך לדעת מי יחיה הכי הרבה. הוא עולה במונה אטומי בכל העתקה, ויכול לדלוף דרך מעגלים, שאותם שוברים עם weak_ptr.") },
    { q: b("A C++ service fails to start in a slim image with 'GLIBCXX_3.4.32 not found'. Explain and fix.", "שירות C++ לא עולה ב-image רזה, עם השגיאה 'GLIBCXX_3.4.32 not found'. הסבר ותקן."), a: b("It was compiled with a newer GCC than the runtime image's libstdc++ supports. Fix by building on the same base as the runtime (multi-stage with matching distro), by linking -static-libstdc++ -static-libgcc, or by upgrading the runtime base. Add an objdump -T check in CI so it fails at build time, not at deploy.", "הוא קומפל עם GCC חדש יותר ממה שה-libstdc++ שב-image של זמן הריצה תומך בו. הפתרון: לבנות על אותו בסיס של זמן הריצה (multi-stage עם אותה גרסת distro), לקשר עם -static-libstdc++ -static-libgcc, או לשדרג את ה-image הבסיסי. מוסיפים בדיקה עם objdump -T ב-CI, כדי שזה ייכשל ב-build ולא ב-deploy.") }
  ],
  quiz: [
    { q: b("When does the destructor of a local object run?", "מתי רץ ה-destructor של אובייקט מקומי?"), options: [b("When the garbage collector runs", "כשה-garbage collector רץ"), b("When it leaves scope, including when an exception passes through", "כשהוא יוצא מה-scope, גם כש-exception עובר דרכו"), b("Only when you call delete", "רק כשקוראים ל-delete"), b("When the process exits", "כשהתהליך מסתיים")], answer: 1, explain: b("That is RAII: release on every way out of the scope.", "זה בדיוק RAII: שחרור בכל דרך יציאה מה-scope.") },
    { q: b("auto b = std::move(a); where a is a std::unique_ptr. What is a now?", "אחרי auto b = std::move(a), כש-a הוא std::unique_ptr, מה יש ב-a?"), options: [b("A copy of the object", "עותק של האובייקט"), b("The same pointer as b", "אותו pointer כמו ב-b"), b("null", "הערך null"), b("A compile error", "שגיאת קומפילציה")], answer: 2, explain: b("Ownership moved to b. Using a now is a bug.", "הבעלות עברה ל-b. שימוש ב-a עכשיו הוא באג.") },
    { q: b("What does 'version GLIBCXX_3.4.32 not found' mean?", "מה המשמעות של 'version GLIBCXX_3.4.32 not found'?"), options: [b("The runtime libstdc++ is older than the build compiler's", "ה-libstdc++ בזמן הריצה ישן יותר מזה של הקומפיילר שבנה"), b("The source has a syntax error", "יש שגיאת תחביר בקוד"), b("glibc is missing on Alpine", "ה-glibc חסר ב-Alpine"), b("The binary is not executable", "לקובץ אין הרשאת הרצה")], answer: 0, explain: b("Build and run on matching bases, or link libstdc++ statically.", "בונים ומריצים על images בסיס תואמים, או מקשרים את libstdc++ סטטית.") },
    { q: b("Which build flag finds data races?", "איזה דגל build מוצא data races?"), options: [b("-fsanitize=address", "-fsanitize=address"), b("-O3", "-O3"), b("-fno-exceptions", "-fno-exceptions"), b("-fsanitize=thread", "-fsanitize=thread")], answer: 3, explain: b("ThreadSanitizer. It cannot be combined with AddressSanitizer in one build.", "זה ThreadSanitizer. אי אפשר לשלב אותו עם AddressSanitizer באותו build.") }
  ],
  related: ["lang-c-essentials", "linking-binaries", "linux-perf-tracing", "linux-crash-debugging", "lang-compare", "lang-go-basics"]
});

G("Undefined behavior", "lang-c-essentials", "Code the C or C++ standard gives no meaning to, such as signed overflow or out-of-bounds access. The compiler may assume it never happens.", "קוד שלתקן של C או C++ אין בשבילו משמעות, כמו overflow עם סימן או גישה מחוץ לגבולות. הקומפיילר רשאי להניח שזה לא קורה.", ["UB"]);
G("AddressSanitizer", "lang-c-essentials", "A compiler option (-fsanitize=address) that finds buffer overflows and use-after-free at run time, at the exact line.", "אפשרות קומפיילר (-fsanitize=address) שמוצאת buffer overflow ו-use-after-free בזמן ריצה, בשורה המדויקת.", ["ASan"]);
G("RAII", "lang-cpp-essentials", "Resource Acquisition Is Initialization: a C++ object acquires a resource in its constructor and releases it in its destructor, at scope exit.", "רכישת משאב באתחול: אובייקט C++ תופס משאב ב-constructor ומשחרר אותו ב-destructor, ביציאה מה-scope.");
G("Smart pointer", "lang-cpp-essentials", "A C++ object that owns heap memory and frees it automatically: unique_ptr (one owner) or shared_ptr (reference-counted).", "אובייקט C++ שמחזיק זיכרון ב-heap ומשחרר אותו אוטומטית: unique_ptr (בעלים אחד) או shared_ptr (עם מונה הפניות).", ["unique_ptr", "shared_ptr"]);
})();

