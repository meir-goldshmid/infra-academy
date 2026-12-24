// Track: linux — command-line fluency for DevOps/SRE: files, permissions, text, processes, systemd, networking, disks, SSH, bash, performance
window.INFRA = window.INFRA || { lessons: [], glossary: [], scenarios: [] };
var INFRA = window.INFRA; // explicit binding so the file also runs in non-browser sandboxes (tools/validate.js)

/* ============================== 1. FILES & NAVIGATION ============================== */
INFRA.lessons.push({
  id: "linux-files-navigation",
  track: "linux",
  order: 1,
  icon: "🗂️",
  level: 1,
  minutes: 16,
  title: { en: "Files & navigation: where everything lives", he: "קבצים וניווט: איפה כל דבר גר" },
  tldr: {
    en: "Linux is one big tree starting at /, and almost everything in it — disks, processes, sockets — is a file you can ls, cat and find.",
    he: "Linux זה עץ אחד גדול שמתחיל ב-/, וכמעט כל דבר בו — דיסקים, תהליכים, sockets — הוא קובץ שאפשר לעשות לו ls, cat ו-find."
  },
  intro: {
    en: `<p>You've just been given SSH access to a server that nobody documented. The person who built it has left, the site it runs is misbehaving, and all you have is a prompt with a blinking cursor. Where is the configuration? Where are the logs? What is eating the disk?</p><p>The good news is that Linux servers are a lot more alike than they look. Things have fixed places, and once you know the map, a stranger's machine stops being strange. In this lesson we'll walk through that map, move around it, learn to copy and delete without causing a disaster, and finish by looking inside a running process using nothing but <code>cat</code> and <code>ls</code>.</p>`,
    he: `<p>קיבלת עכשיו גישת SSH לשרת שאף אחד לא תיעד. מי שבנה אותו כבר עזב, האתר שרץ עליו מתנהג מוזר, וכל מה שיש לך זה prompt עם סמן מהבהב. איפה הקונפיגורציה? איפה הלוגים? ומה אוכל את הדיסק?</p><p>החדשות הטובות הן ששרתי Linux דומים זה לזה הרבה יותר ממה שנראה בהתחלה. לדברים יש מקומות קבועים, וברגע שמכירים את המפה, גם מכונה של מישהו אחר מפסיקה להיות זרה. בשיעור הזה נעבור על המפה, נסתובב בה, נלמד להעתיק ולמחוק בלי לגרום לאסון, ובסוף נציץ לתוך תהליך רץ בעזרת <code>cat</code> ו-<code>ls</code> בלבד.</p>`
  },
  analogy: {
    en: "The Linux filesystem is a well-run hotel. /etc is the front desk with all the rules and configs, /var/log is the security camera archive, /home are the guest rooms, /tmp is the lobby where anything left overnight gets thrown out, and /proc is a magic window that shows you live what every guest is doing right now — it's not really stored anywhere, the hotel just narrates it on demand.",
    he: "מערכת הקבצים של Linux היא כמו מלון מסודר. /etc זו הקבלה עם כל החוקים והקונפיגורציות, /var/log זה ארכיון מצלמות האבטחה, /home אלה החדרים של האורחים, /tmp זה הלובי — מה שנשאר שם בלילה נזרק, ו-/proc זה חלון קסם שמראה לך בלייב מה כל אורח עושה עכשיו — זה לא באמת שמור בשום מקום, המלון פשוט מספר לך את זה כשאתה שואל."
  },
  sections: [
    {
      h: { en: "A map you can learn in 60 seconds", he: "מפה שלומדים ב-60 שניות" },
      body: {
        en: `<p>If you come from Windows, the first surprise is that there are no drive letters. There is one tree, and everything hangs off its root, <code>/</code>. A second disk doesn't become <code>D:</code>, it shows up as a directory somewhere inside the same tree.</p>
<p>The layout of that tree is a convention called the <strong>Filesystem Hierarchy</strong>, and distributions follow it closely. You don't need all of it. These are the directories you'll actually touch when you're on-call:</p>
<table>
<tr><th>Path</th><th>What lives there</th></tr>
<tr><td><code>/etc</code></td><td>System-wide config: <code>nginx/</code>, <code>ssh/sshd_config</code>, <code>fstab</code>, <code>hosts</code></td></tr>
<tr><td><code>/var/log</code></td><td>Logs: <code>syslog</code>/<code>messages</code>, <code>nginx/access.log</code>, <code>auth.log</code></td></tr>
<tr><td><code>/var/lib</code></td><td>App state: <code>docker/</code>, <code>postgresql/</code>, <code>kubelet/</code> (often the disk hog)</td></tr>
<tr><td><code>/proc</code>, <code>/sys</code></td><td>Virtual: live kernel &amp; process info, nothing on disk</td></tr>
<tr><td><code>/tmp</code></td><td>Scratch space, often wiped on reboot (sometimes tmpfs = RAM)</td></tr>
<tr><td><code>/home</code>, <code>/root</code></td><td>User homes; root's home is separate</td></tr>
<tr><td><code>/opt</code></td><td>Third-party apps installed as a self-contained bundle</td></tr>
<tr><td><code>/usr/bin</code>, <code>/usr/local/bin</code></td><td>Binaries; <code>/usr/local</code> = installed by you, not the package manager</td></tr>
<tr><td><code>/dev</code></td><td>Devices: <code>/dev/sda</code>, <code>/dev/null</code>, <code>/dev/urandom</code></td></tr>
</table>
<p>Two rows deserve a second look. <code>/proc</code> and <code>/sys</code> look like ordinary directories, but nothing in them is stored on disk: the kernel makes up their content at the moment you read it. And <code>/var/lib</code> is where applications keep their state, which is why it so often turns out to be the thing that filled the disk.</p>
<blockquote>💡 Real world: back to our undocumented server. "Where's the config?" is <code>/etc</code>. "Why did it crash?" is <code>/var/log</code> or <code>journalctl</code>. "Why is the disk full?" is usually <code>/var/lib/docker</code> or <code>/var/log</code>. Those three answers cover most of your first year on-call.</blockquote>
<p>So we know where to look. Now let's get there.</p>`,
        he: `<p>אם אתה מגיע מ-Windows, ההפתעה הראשונה היא שאין אותיות כונן. יש עץ אחד, והכול תלוי על השורש שלו, <code>/</code>. דיסק שני לא הופך ל-<code>D:</code>, אלא מופיע כתיקייה במקום כלשהו באותו עץ.</p>
<p>המבנה של העץ הוא מוסכמה שנקראת <strong>Filesystem Hierarchy</strong>, וההפצות השונות נצמדות אליה. לא צריך להכיר את כולה. אלה התיקיות שבאמת תיגע בהן ב-on-call:</p>
<table>
<tr><th>נתיב</th><th>מה יש שם</th></tr>
<tr><td><code>/etc</code></td><td>קונפיגורציה של המערכת: <code>nginx/</code>, <code>ssh/sshd_config</code>, <code>fstab</code>, <code>hosts</code></td></tr>
<tr><td><code>/var/log</code></td><td>לוגים: <code>syslog</code>/<code>messages</code>, <code>nginx/access.log</code>, <code>auth.log</code></td></tr>
<tr><td><code>/var/lib</code></td><td>state של אפליקציות: <code>docker/</code>, <code>postgresql/</code>, <code>kubelet/</code> (בדרך כלל זה מה שאוכל את הדיסק)</td></tr>
<tr><td><code>/proc</code>, <code>/sys</code></td><td>וירטואלי: מידע חי מה-kernel ועל תהליכים, שום דבר לא יושב על הדיסק</td></tr>
<tr><td><code>/tmp</code></td><td>שטח זמני, לרוב נמחק ב-reboot (לפעמים tmpfs = זיכרון)</td></tr>
<tr><td><code>/home</code>, <code>/root</code></td><td>תיקיות הבית של המשתמשים; ל-root יש בית נפרד</td></tr>
<tr><td><code>/opt</code></td><td>אפליקציות צד שלישי שמותקנות כחבילה סגורה</td></tr>
<tr><td><code>/usr/bin</code>, <code>/usr/local/bin</code></td><td>בינאריים; <code>/usr/local</code> = מה שאתה התקנת, לא ה-package manager</td></tr>
<tr><td><code>/dev</code></td><td>התקנים: <code>/dev/sda</code>, <code>/dev/null</code>, <code>/dev/urandom</code></td></tr>
</table>
<p>שתי שורות שוות מבט נוסף. <code>/proc</code> ו-<code>/sys</code> נראות כמו תיקיות רגילות, אבל שום דבר בהן לא שמור על הדיסק: ה-kernel ממציא את התוכן שלהן ברגע שאתה קורא. ו-<code>/var/lib</code> היא המקום שבו אפליקציות שומרות את ה-state שלהן, ולכן פעמים רבות מתברר שהיא זו שמילאה את הדיסק.</p>
<blockquote>💡 מהשטח: נחזור לשרת הלא מתועד. "איפה הקונפיג?" ב-<code>/etc</code>. "למה זה קרס?" ב-<code>/var/log</code> או ב-<code>journalctl</code>. "למה הדיסק מלא?" בדרך כלל בגלל <code>/var/lib/docker</code> או <code>/var/log</code>. שלוש התשובות האלה מכסות את רוב השנה הראשונה שלך ב-on-call.</blockquote>
<p>אז אנחנו יודעים איפה לחפש. עכשיו צריך להגיע לשם.</p>`
      }
    },
    {
      h: { en: "Moving around, and reading what ls tells you", he: "להסתובב, ולקרוא את מה ש-ls מספר" },
      body: {
        en: `<p><code>pwd</code> answers "where am I?", and <code>cd</code> takes you somewhere else. Three short forms save a lot of typing: <code>cd ..</code> goes up one level, <code>cd</code> alone takes you home, and <code>cd -</code> jumps back to the previous directory. That last one is the most underrated shortcut in the shell.</p>
<p>Once you've arrived, you want to see what's there. This is the command you'll type 1000 times a day. Before reading on, try to spot the file that deserves attention:</p>
<pre>$ ls -lah /var/log/nginx
total 1.3G
drwxr-xr-x  2 root     adm   4.0K Nov 12 06:25 .
drwxrwxr-x 12 root     syslog 4.0K Nov 12 00:00 ..
-rw-r-----  1 www-data adm   1.2G Nov 12 14:03 access.log
-rw-r-----  1 www-data adm    48M Nov 11 23:59 access.log.1
-rw-r-----  1 www-data adm   3.1K Nov 12 13:58 error.log</pre>
<p>It's <code>access.log</code>, at 1.2G. We can see that size at a glance because of <code>-h</code>, which prints human sizes. <code>-l</code> asks for the long format (permissions, owner, group, size and the time of the last change), and <code>-a</code> includes dotfiles, the files whose name starts with a dot and which <code>ls</code> normally hides.</p>
<p>The very first character of each line tells you what kind of thing it is. You'll mostly meet <code>-</code> for a file, <code>d</code> for a directory and <code>l</code> for a symlink. The rarer ones are <code>c</code> and <code>b</code> for devices, <code>s</code> for a socket and <code>p</code> for a pipe.</p>
<p>Sorting is where <code>ls</code> becomes a debugging tool. <code>-S</code> sorts by size. <code>-t</code> sorts by time, newest first, and <code>-r</code> reverses the order. Put them together as <code>ls -lahtr</code> and the most recently written file lands at the bottom, right above your prompt, which is exactly where you want it when you're asking "what was just written here?".</p>
<p>Looking is harmless. The next group of commands isn't.</p>`,
        he: `<p>הפקודה <code>pwd</code> עונה על השאלה "איפה אני?", ו-<code>cd</code> לוקחת אותך למקום אחר. שלוש צורות קצרות חוסכות הרבה הקלדה: <code>cd ..</code> עולה רמה אחת, <code>cd</code> לבד לוקח אותך הביתה, ו-<code>cd -</code> קופץ חזרה לתיקייה הקודמת. האחרון הוא הקיצור הכי לא מוערך ב-shell.</p>
<p>כשהגעת, אתה רוצה לראות מה יש שם. זו הפקודה שתקליד 1000 פעם ביום. לפני שאתה ממשיך לקרוא, נסה למצוא את הקובץ שדורש תשומת לב:</p>
<pre>$ ls -lah /var/log/nginx
total 1.3G
drwxr-xr-x  2 root     adm   4.0K Nov 12 06:25 .
drwxrwxr-x 12 root     syslog 4.0K Nov 12 00:00 ..
-rw-r-----  1 www-data adm   1.2G Nov 12 14:03 access.log
-rw-r-----  1 www-data adm    48M Nov 11 23:59 access.log.1
-rw-r-----  1 www-data adm   3.1K Nov 12 13:58 error.log</pre>
<p>זה <code>access.log</code>, עם 1.2G. רואים את הגודל במבט אחד בזכות <code>-h</code>, שמדפיס גדלים קריאים. הדגל <code>-l</code> מבקש פורמט ארוך (הרשאות, owner, group, גודל וזמן השינוי האחרון), ו-<code>-a</code> כולל גם dotfiles, כלומר קבצים שהשם שלהם מתחיל בנקודה ו-<code>ls</code> בדרך כלל מסתיר.</p>
<p>התו הראשון בכל שורה אומר לך במה מדובר. לרוב תפגוש <code>-</code> לקובץ, <code>d</code> לתיקייה ו-<code>l</code> ל-symlink. הנדירים יותר הם <code>c</code> ו-<code>b</code> ל-devices, <code>s</code> ל-socket ו-<code>p</code> ל-pipe.</p>
<p>המיון הוא מה שהופך את <code>ls</code> לכלי דיבאג. הדגל <code>-S</code> ממיין לפי גודל. <code>-t</code> ממיין לפי זמן, מהחדש לישן, ו-<code>-r</code> הופך את הסדר. חבר אותם יחד ל-<code>ls -lahtr</code>, והקובץ האחרון שנכתב ינחת בתחתית, ממש מעל ה-prompt. זה בדיוק המקום שבו תרצה אותו כשאתה שואל "מה נכתב כאן עכשיו?".</p>
<p>להסתכל זה לא מזיק. קבוצת הפקודות הבאה כבר יכולה להזיק.</p>`
      }
    },
    {
      h: { en: "Copy, move, delete, and why rm has such a reputation", he: "להעתיק, להעביר, למחוק, ולמה ל-rm יש שם כזה" },
      body: {
        en: `<p>Before you change a config file on a server you don't know, copy it. Watch how these three lines handle a backup, a rename and a careful delete:</p>
<pre>$ cp -a /etc/nginx /etc/nginx.bak-$(date +%F)
$ mv app.log app.log.old
$ rm -ri ./build        # -i: ask before each delete</pre>
<p>The first line uses <code>cp -a src/ dst/</code> rather than <code>cp -r</code>. Both copy a whole directory, but <code>-a</code> also <em>preserves</em> permissions, owners and timestamps, so the backup can really replace the original. The <code>$(date +%F)</code> part adds today's date to the name.</p>
<p><code>mv</code> behaves in two ways. Inside one filesystem it's only a rename, so it's instant even for a huge file. Between two filesystems it has to copy the data and then delete the original, and that is slow.</p>
<p>Then there's <code>rm -r dir</code>, which deletes a directory with everything in it. Adding <code>-f</code> silences the questions and the errors. There is <strong>no trash can</strong>.</p>
<p>The classic disaster doesn't even need a typo, only an empty variable. The line <code>rm -rf "$BUILD_DIR/"*</code> looks reasonable. If <code>BUILD_DIR</code> was never set, what the shell actually runs is <code>rm -rf /*</code>. Steam's Linux client shipped exactly this bug in 2015 and wiped users' home directories. And in 2017 a GitLab engineer ran <code>rm -rf</code> on the wrong server, and 300GB of the production database were gone.</p>
<blockquote>⚠️ Production tip: before any <code>rm -rf</code>, run <code>ls</code> on the same path and look at what comes back. In scripts, use <code>set -u</code> and write <code>rm -rf "\${DIR:?DIR is empty}"/</code>, so bash aborts when DIR is empty. And always check the hostname in your prompt.</blockquote>
<p>All of this assumes you know which file you want. What if you don't?</p>`,
        he: `<p>לפני שמשנים קובץ קונפיג בשרת שלא מכירים, מעתיקים אותו. שים לב איך שלוש השורות האלה עושות גיבוי, שינוי שם ומחיקה זהירה:</p>
<pre>$ cp -a /etc/nginx /etc/nginx.bak-$(date +%F)
$ mv app.log app.log.old
$ rm -ri ./build        # -i: ask before each delete</pre>
<p>השורה הראשונה משתמשת ב-<code>cp -a src/ dst/</code> ולא ב-<code>cp -r</code>. שתיהן מעתיקות תיקייה שלמה, אבל <code>-a</code> גם <em>שומר</em> הרשאות, owners ו-timestamps, ולכן הגיבוי באמת יכול להחליף את המקור. החלק <code>$(date +%F)</code> מוסיף לשם את התאריך של היום.</p>
<p>הפקודה <code>mv</code> מתנהגת בשתי דרכים. בתוך אותו filesystem היא רק משנה שם, ולכן היא מיידית גם לקובץ ענק. בין שני filesystems היא חייבת להעתיק את הנתונים ואז למחוק את המקור, וזה איטי.</p>
<p>ויש את <code>rm -r dir</code>, שמוחק תיקייה עם כל מה שבתוכה. הדגל <code>-f</code> משתיק את השאלות ואת השגיאות. <strong>אין סל מחזור</strong>.</p>
<p>האסון הקלאסי אפילו לא צריך טעות הקלדה, מספיק משתנה ריק. השורה <code>rm -rf "$BUILD_DIR/"*</code> נראית הגיונית. אבל אם <code>BUILD_DIR</code> לא הוגדר, מה שה-shell מריץ בפועל הוא <code>rm -rf /*</code>. ה-client של Steam ל-Linux שוחרר ב-2015 עם הבאג הזה בדיוק, ומחק למשתמשים את תיקיית הבית. וב-2017 מהנדס ב-GitLab הריץ <code>rm -rf</code> על השרת הלא נכון, ו-300GB של ה-database בפרודקשן נעלמו.</p>
<blockquote>⚠️ טיפ לפרודקשן: לפני כל <code>rm -rf</code>, הרץ <code>ls</code> על אותו נתיב והסתכל מה חוזר. בסקריפטים השתמש ב-<code>set -u</code> וכתוב <code>rm -rf "\${DIR:?DIR is empty}"/</code>, וכך bash יעצור כש-DIR ריק. ותמיד בדוק מה ה-hostname שמופיע ב-prompt.</blockquote>
<p>כל זה מניח שאתה יודע איזה קובץ אתה מחפש. ומה אם לא?</p>`
      }
    },
    {
      h: { en: "Finding a file when you don't know its name", he: "למצוא קובץ כשלא יודעים איך קוראים לו" },
      body: {
        en: `<p>"There's something huge on this disk" isn't a file name, but <code>find</code> can work with it. It walks the tree live and filters by almost anything. The structure is always the same: <code>find PATH tests actions</code>. Start with three searches that only look:</p>
<pre>$ find /var/log -name "*.gz" -mtime +30            # gzipped logs older than 30 days
$ find / -xdev -type f -size +500M 2&gt;/dev/null     # big files, stay on this filesystem
$ find . -name "*.tmp" -mmin -10                   # touched in the last 10 minutes</pre>
<p>The number after <code>-mtime</code> is a number of days, and its sign is what people mix up. <code>-mtime +30</code> means changed more than 30 days ago, and <code>-30</code> means less than 30 days ago. <code>-mmin</code> works the same way in minutes. In the second line, <code>-xdev</code> keeps the search on one filesystem, and <code>2&gt;/dev/null</code> hides the "Permission denied" noise.</p>
<p>Once the list looks right, you can ask <code>find</code> to act on what it found:</p>
<pre>$ find /var/log -name "*.log.*" -mtime +7 -exec rm {} \\;
$ find . -type f -name "*.py" -exec grep -l "TODO" {} +</pre>
<p>Look at how the two lines end. <code>-exec ... {} \\;</code> starts the command once per file, so a thousand files mean a thousand processes. <code>{} +</code> packs many files into a single call and is much faster.</p>
<p>For deleting there's a built-in <code>-delete</code>, which is better than <code>-exec rm</code>, with one trap: put it <em>last</em>. The conditions are evaluated from left to right, so <code>find . -delete -name x</code> deletes everything before it ever gets to check the name.</p>
<p>A few smaller tools complete the picture. <code>locate nginx.conf</code> searches an index that was built in advance, so it's instant but may be out of date (<code>updatedb</code> refreshes it). <code>tree -L 2</code> draws the directory structure. <code>file mystery.bin</code> tells you what something really is, such as "ELF 64-bit" or "gzip compressed", whatever its extension claims. And <code>stat</code> shows the size, the inode, the permissions and all three timestamps (access, modify and change).</p>
<p>We've just used the word "inode" without explaining it. It's the key to the last piece of the map.</p>`,
        he: `<p>"יש פה משהו ענק על הדיסק" זה לא שם של קובץ, אבל ל-<code>find</code> זה מספיק. הוא סורק את העץ בזמן אמת ומסנן לפי כמעט כל דבר. המבנה תמיד זהה: <code>find PATH tests actions</code>. נתחיל בשלושה חיפושים שרק מסתכלים:</p>
<pre>$ find /var/log -name "*.gz" -mtime +30            # gzipped logs older than 30 days
$ find / -xdev -type f -size +500M 2&gt;/dev/null     # big files, stay on this filesystem
$ find . -name "*.tmp" -mmin -10                   # touched in the last 10 minutes</pre>
<p>המספר אחרי <code>-mtime</code> הוא מספר ימים, ואנשים מתבלבלים דווקא בסימן שלו. <code>-mtime +30</code> פירושו שהקובץ השתנה לפני יותר מ-30 יום, ו-<code>-30</code> פירושו לפני פחות מ-30 יום. <code>-mmin</code> עובד אותו דבר, בדקות. בשורה השנייה <code>-xdev</code> משאיר את החיפוש ב-filesystem אחד, ו-<code>2&gt;/dev/null</code> מסתיר את הרעש של "Permission denied".</p>
<p>כשהרשימה נראית נכונה, אפשר לבקש מ-<code>find</code> גם לפעול על מה שמצא:</p>
<pre>$ find /var/log -name "*.log.*" -mtime +7 -exec rm {} \\;
$ find . -type f -name "*.py" -exec grep -l "TODO" {} +</pre>
<p>שים לב איך שתי השורות נגמרות. <code>-exec ... {} \\;</code> מפעיל את הפקודה פעם אחת לכל קובץ, כך שאלף קבצים הם אלף תהליכים. <code>{} +</code> אורז הרבה קבצים לקריאה אחת, וזה הרבה יותר מהיר.</p>
<p>למחיקה יש פעולה מובנית, <code>-delete</code>, והיא עדיפה על <code>-exec rm</code>. יש בה מלכודת אחת: היא חייבת להיות <em>בסוף</em>. התנאים נבדקים משמאל לימין, ולכן <code>find . -delete -name x</code> מוחק הכול עוד לפני שהוא מגיע לבדוק את השם.</p>
<p>כמה כלים קטנים משלימים את התמונה. <code>locate nginx.conf</code> מחפש באינדקס שנבנה מראש, ולכן הוא מיידי אבל לא תמיד מעודכן (<code>updatedb</code> מרענן אותו). <code>tree -L 2</code> מצייר את מבנה התיקיות. <code>file mystery.bin</code> אומר לך מה הקובץ באמת, למשל "ELF 64-bit" או "gzip compressed", בלי קשר לסיומת שלו. ו-<code>stat</code> מציג את הגודל, ה-inode, ההרשאות ושלושת ה-timestamps (access, modify ו-change).</p>
<p>הרגע השתמשנו במילה "inode" בלי להסביר אותה. היא המפתח לחלק האחרון במפה.</p>`
      }
    },
    {
      h: { en: "One file, two names, and a process you can read like a book", he: "קובץ אחד, שני שמות, ותהליך שאפשר לקרוא כמו ספר" },
      body: {
        en: `<p>An <strong>inode</strong> is the record that describes a file on disk. The name you see in a directory is only a label pointing to it. That means a file can have more than one name, and there are two ways to give it one.</p>
<p>A <strong>symlink</strong> points to a <em>path</em>. Deploy tools love it: <code>ln -s /opt/app/releases/v42 /opt/app/current</code> makes <code>current</code> lead to version 42, and on the next release they flip it to the new directory in one atomic step with <code>ln -sfn</code>. Rolling back is the same one-line command with the old version. A <strong>hard link</strong>, which is <code>ln</code> without <code>-s</code>, is a second name for the same inode. The data lives until the last name is gone.</p>
<p>This idea of a name that leads to something goes much further in Linux. People say that "everything is a file", and what they mean is that the same simple tools work on things that aren't files at all. Try reading the system load, and then the command line that started process 1234:</p>
<pre>$ cat /proc/loadavg
0.42 0.37 0.30 2/613 18234
$ cat /proc/1234/cmdline | tr '\\0' ' '
/usr/bin/java -Xmx2g -jar app.jar</pre>
<p>Now let's ask what that same process is holding open, and meet a device that swallows whatever you write to it:</p>
<pre>$ ls -l /proc/1234/fd | head -3
lr-x------ 1 app app 64 Nov 12 14:01 0 -&gt; /dev/null
l-wx------ 1 app app 64 Nov 12 14:01 1 -&gt; /var/log/app/out.log
lrwx------ 1 app app 64 Nov 12 14:01 7 -&gt; socket:[884213]
$ echo "test" &gt; /dev/null       # the black hole</pre>
<p>Each number is a <strong>file descriptor</strong>, a handle to something the process has open. Number 1 is its normal output, and we can see that it goes to <code>/var/log/app/out.log</code>. Number 7 is a network connection. In ten seconds you've found a log file that nobody documented.</p>
<blockquote>💡 Real world: <code>/proc/PID/environ</code>, <code>/proc/PID/fd</code> and <code>/proc/PID/cwd</code> show you the environment variables, the open files and the working directory of a running process, without restarting it or attaching a debugger. It's perfect for "which config file is this thing actually using?".</blockquote>
<p>So here is the undocumented server again, and this time you have a plan. Look in <code>/etc</code> for the rules, in <code>/var/log</code> for the story and in <code>/proc</code> for what's happening right now. Copy before you change, and list before you delete. If you try this and get "Permission denied", you're ready for the next lesson, <a href="#/lesson/linux-permissions-users">permissions and users</a>. And if the disk is the thing that worries you, go on to <a href="#/lesson/linux-disks-storage">disks and storage</a>.</p>`,
        he: `<p><strong>inode</strong> הוא הרשומה שמתארת קובץ על הדיסק. השם שאתה רואה בתיקייה הוא רק תווית שמצביעה עליה. מכאן שלקובץ יכול להיות יותר משם אחד, ויש שתי דרכים לתת לו שם נוסף.</p>
<p><strong>symlink</strong> מצביע על <em>נתיב</em>. כלי deploy אוהבים אותו: <code>ln -s /opt/app/releases/v42 /opt/app/current</code> גורם ל-<code>current</code> להוביל לגרסה 42, ובגרסה הבאה מעבירים אותו לתיקייה החדשה בצעד אטומי אחד עם <code>ln -sfn</code>. גם rollback הוא אותה שורה אחת, עם הגרסה הישנה. <strong>hard link</strong>, כלומר <code>ln</code> בלי <code>-s</code>, הוא שם נוסף לאותו inode. הנתונים חיים עד שהשם האחרון נמחק.</p>
<p>הרעיון הזה, שם שמוביל למשהו, הולך ב-Linux הרבה יותר רחוק. אומרים ש"הכול זה קובץ", והכוונה היא שאותם כלים פשוטים עובדים גם על דברים שהם בכלל לא קבצים. נסה לקרוא את העומס על המערכת, ואחר כך את שורת הפקודה שהפעילה את תהליך 1234:</p>
<pre>$ cat /proc/loadavg
0.42 0.37 0.30 2/613 18234
$ cat /proc/1234/cmdline | tr '\\0' ' '
/usr/bin/java -Xmx2g -jar app.jar</pre>
<p>עכשיו נשאל מה אותו תהליך מחזיק פתוח, ונכיר device שבולע כל מה שכותבים אליו:</p>
<pre>$ ls -l /proc/1234/fd | head -3
lr-x------ 1 app app 64 Nov 12 14:01 0 -&gt; /dev/null
l-wx------ 1 app app 64 Nov 12 14:01 1 -&gt; /var/log/app/out.log
lrwx------ 1 app app 64 Nov 12 14:01 7 -&gt; socket:[884213]
$ echo "test" &gt; /dev/null       # the black hole</pre>
<p>כל מספר הוא <strong>file descriptor</strong>, ידית למשהו שהתהליך מחזיק פתוח. מספר 1 הוא הפלט הרגיל שלו, ורואים שהוא הולך ל-<code>/var/log/app/out.log</code>. מספר 7 הוא חיבור רשת. תוך עשר שניות מצאת קובץ לוג שאף אחד לא תיעד.</p>
<blockquote>💡 מהשטח: הנתיבים <code>/proc/PID/environ</code>, <code>/proc/PID/fd</code> ו-<code>/proc/PID/cwd</code> מראים לך את משתני הסביבה, הקבצים הפתוחים ותיקיית העבודה של תהליך רץ, בלי restart ובלי debugger. זה מושלם לשאלה "איזה קובץ קונפיג הדבר הזה באמת קורא?".</blockquote>
<p>אז הנה שוב השרת הלא מתועד, והפעם יש לך תוכנית. את החוקים מחפשים ב-<code>/etc</code>, את הסיפור ב-<code>/var/log</code>, ואת מה שקורה עכשיו ב-<code>/proc</code>. מעתיקים לפני שמשנים, ומסתכלים ברשימה לפני שמוחקים. אם תנסה את זה ותקבל "Permission denied", אתה מוכן לשיעור הבא, <a href="#/lesson/linux-permissions-users">הרשאות ומשתמשים</a>. ואם מה שמטריד אותך הוא הדיסק, המשך אל <a href="#/lesson/linux-disks-storage">דיסקים ואחסון</a>.</p>`
      }
    }
  ],
  diagram: "/\n├── etc/        config (nginx/, ssh/, fstab, hosts)\n├── var/\n│   ├── log/    logs  ← 'why did it crash?'\n│   └── lib/    app state (docker/, postgresql/) ← 'why is disk full?'\n├── proc/       live process & kernel info (virtual)\n├── tmp/        scratch, wiped on reboot\n├── home/       users\n├── opt/        self-contained 3rd-party apps\n├── usr/bin/    binaries (usr/local/bin = yours)\n└── dev/        devices (sda, null, urandom)",
  handsOn: [
    { cmd: "ls -lahtr /var/log", what: { en: "Long listing incl. hidden files, human sizes, oldest first — the newest log lands right above your prompt.", he: "רשימה מלאה כולל קבצים נסתרים, גדלים קריאים, מהישן לחדש — הלוג הכי חדש נוחת ממש מעל ה-prompt." } },
    { cmd: "find / -xdev -type f -size +500M -exec ls -lh {} + 2>/dev/null", what: { en: "Find files over 500MB on the root filesystem only (-xdev skips other mounts), with sizes.", he: "מוצא קבצים מעל 500MB רק ב-filesystem של / (-xdev מדלג על mounts אחרים), עם הגדלים." } },
    { cmd: "find /var/log -name '*.gz' -mtime +30 -delete", what: { en: "Delete compressed logs older than 30 days. Run it without -delete first to preview.", he: "מוחק לוגים דחוסים ישנים מ-30 יום. תריץ קודם בלי -delete כדי לראות מה ייפול." } },
    { cmd: "find . -type f -mmin -15", what: { en: "Which files changed in the last 15 minutes? Great for 'what did that deploy touch?'", he: "אילו קבצים השתנו ב-15 הדקות האחרונות? מעולה לשאלה 'מה ה-deploy הזה נגע?'" } },
    { cmd: "ln -sfn /opt/app/releases/v43 /opt/app/current", what: { en: "Atomically repoint the 'current' symlink to a new release (-n treats an existing link-to-dir as a file).", he: "מעביר את ה-symlink של current לגרסה חדשה באופן אטומי (-n מתייחס ל-link קיים לתיקייה כקובץ)." } },
    { cmd: "stat -c '%n %s bytes, inode %i, modified %y' /etc/nginx/nginx.conf", what: { en: "Show exact size, inode and last-modified time of a file in a custom format.", he: "מציג גודל מדויק, inode וזמן שינוי אחרון של קובץ בפורמט מותאם." } },
    { cmd: "tree -L 2 -d /etc/nginx", what: { en: "Draw only the directory structure, two levels deep.", he: "מצייר רק את מבנה התיקיות, שתי רמות לעומק." } },
    { cmd: "cp -a /etc/nginx /etc/nginx.bak-$(date +%F)", what: { en: "Back up a config dir with perms and timestamps preserved, dated suffix (e.g. nginx.bak-2026-11-12).", he: "גיבוי של תיקיית קונפיג עם שמירת הרשאות ו-timestamps, עם תאריך בשם (למשל nginx.bak-2026-11-12)." } },
    { cmd: "ls -l /proc/$(pgrep -o nginx)/fd", what: { en: "List every file, socket and pipe the oldest nginx process has open.", he: "מציג כל קובץ, socket ו-pipe שתהליך ה-nginx הוותיק ביותר מחזיק פתוחים." } }
  ],
  mnemonic: {
    en: "\"Every Valuable Process Talks Home Often\": /Etc config, /Var logs, /Proc live, /Tmp trash, /Home users, /Opt apps. And find's age: +N = older than N days (plus = past), -N = newer.",
    he: "\"אֶתֶר־וַר־פְּרוֹק\": /etc = הוראות, /var = מה שמשתנה (לוגים), /proc = מה שקורה עכשיו. ולגבי find: +N = ותיק מ-N ימים (פלוס = עבר), -N = חדש מ-N."
  },
  pitfalls: [
    { en: "rm -rf with an unset variable or a stray space (rm -rf / tmp/x) — always preview with ls and use ${VAR:?} in scripts.", he: "rm -rf עם משתנה ריק או רווח מיותר (rm -rf / tmp/x) — תמיד תבדוק קודם עם ls ותשתמש ב-${VAR:?} בסקריפטים." },
    { en: "Putting -delete before the filters in find: it's evaluated left to right, so find . -delete -name '*.log' deletes everything.", he: "לשים -delete לפני הפילטרים ב-find: הוא מוערך משמאל לימין, אז find . -delete -name '*.log' מוחק הכל." },
    { en: "find / without -xdev wanders into /proc, NFS mounts and container overlays — slow and noisy. Add -xdev and 2>/dev/null.", he: "find / בלי -xdev נכנס ל-/proc, ל-NFS ול-overlays של קונטיינרים — איטי ומלא רעש. תוסיף -xdev ו-2>/dev/null." },
    { en: "Trusting locate for a file created 5 minutes ago — its database is refreshed daily. Use find for fresh files.", he: "לסמוך על locate בשביל קובץ שנוצר לפני 5 דקות — ה-DB שלו מתעדכן פעם ביום. לקבצים טריים תשתמש ב-find." }
  ],
  interview: [
    { q: { en: "What's the difference between a hard link and a symlink?", he: "מה ההבדל בין hard link ל-symlink?" },
      a: { en: "A hard link is another directory entry pointing to the same inode; deleting the original name doesn't delete the data, and it can't cross filesystems or point to directories. A symlink is a tiny file containing a path; it can cross filesystems and point to dirs, but breaks (dangles) if the target is removed.", he: "hard link זה עוד רשומה בתיקייה שמצביעה לאותו inode; מחיקת השם המקורי לא מוחקת את הדאטה, והוא לא יכול לחצות filesystems או להצביע לתיקיות. symlink זה קובץ קטנטן שמכיל נתיב; הוא יכול לחצות filesystems ולהצביע לתיקיות, אבל נשבר (dangling) אם המטרה נמחקת." } },
    { q: { en: "What does 'everything is a file' mean in Linux? Give examples.", he: "מה המשמעות של 'הכל זה קובץ' ב-Linux? תן דוגמאות." },
      a: { en: "Devices, processes, kernel tunables, sockets and pipes are exposed through the file API: /dev/sda is a disk, /proc/PID/ shows a process's fds and memory, /sys exposes hardware, /proc/sys/net/... are tunables you can echo into. So the same tools (cat, ls, echo >) work on all of them.", he: "devices, תהליכים, פרמטרים של ה-kernel, sockets ו-pipes חשופים דרך ה-API של קבצים: /dev/sda זה דיסק, /proc/PID/ מראה fds וזיכרון של תהליך, /sys חושף חומרה, ו-/proc/sys/net/... זה tunables שאפשר לעשות להם echo. אז אותם כלים (cat, ls, echo >) עובדים על כולם." } },
    { q: { en: "How would you find all files larger than 1GB modified in the last day?", he: "איך תמצא את כל הקבצים מעל 1GB ששונו ביום האחרון?" },
      a: { en: "find / -xdev -type f -size +1G -mtime -1 -exec ls -lh {} + 2>/dev/null. -xdev keeps it on one filesystem, -mtime -1 means less than 1 day old, and {} + batches the ls calls.", he: "find / -xdev -type f -size +1G -mtime -1 -exec ls -lh {} + 2>/dev/null. -xdev משאיר אותו על filesystem אחד, -mtime -1 זה פחות מיום, ו-{} + מקבץ את קריאות ה-ls." } }
  ],
  quiz: [
    { q: { en: "Where would you look first for nginx's configuration?", he: "איפה תחפש קודם את הקונפיגורציה של nginx?" },
      options: [ { en: "/var/lib/nginx", he: "/var/lib/nginx" }, { en: "/etc/nginx", he: "/etc/nginx" }, { en: "/usr/bin/nginx", he: "/usr/bin/nginx" }, { en: "/proc/nginx", he: "/proc/nginx" } ],
      answer: 1, explain: { en: "/etc holds system-wide configuration. /var/lib is state, /usr/bin is the binary, /proc is per-PID, not per-name.", he: "/etc מחזיק קונפיגורציה של המערכת. /var/lib זה state, /usr/bin זה הבינארי, ו-/proc מסודר לפי PID ולא לפי שם." } },
    { q: { en: "What does find /var/log -mtime +7 match?", he: "מה find /var/log -mtime +7 מוצא?" },
      options: [ { en: "Files modified in the last 7 days", he: "קבצים ששונו ב-7 הימים האחרונים" }, { en: "Files modified more than 7 days ago", he: "קבצים ששונו לפני יותר מ-7 ימים" }, { en: "Files larger than 7 blocks", he: "קבצים גדולים מ-7 בלוקים" }, { en: "Files accessed exactly 7 days ago", he: "קבצים שנקראו בדיוק לפני 7 ימים" } ],
      answer: 1, explain: { en: "+N means 'more than N days ago' (older); -N means newer than N days.", he: "+N אומר 'לפני יותר מ-N ימים' (ישן יותר); -N אומר חדש מ-N ימים." } },
    { q: { en: "Why is '-exec cmd {} +' usually faster than '-exec cmd {} \\;'?", he: "למה '-exec cmd {} +' בדרך כלל מהיר יותר מ-'-exec cmd {} \\;'?" },
      options: [ { en: "It runs commands in parallel threads", he: "הוא מריץ פקודות ב-threads מקבילים" }, { en: "It passes many files to a single invocation instead of one process per file", he: "הוא מעביר הרבה קבצים להרצה אחת במקום תהליך לכל קובץ" }, { en: "It skips files it can't read", he: "הוא מדלג על קבצים שהוא לא יכול לקרוא" }, { en: "It caches results in locate's database", he: "הוא שומר תוצאות ב-DB של locate" } ],
      answer: 1, explain: { en: "Spawning a process per file is expensive; + appends as many paths as fit on one command line, like xargs.", he: "להרים תהליך לכל קובץ זה יקר; + מצרף כמה שיותר נתיבים לשורת פקודה אחת, כמו xargs." } },
    { q: { en: "You delete the original name of a file that has a hard link. What happens to the data?", he: "מחקת את השם המקורי של קובץ שיש לו hard link. מה קורה לדאטה?" },
      options: [ { en: "It's deleted; the hard link dangles", he: "היא נמחקת; ה-hard link נשאר תלוי באוויר" }, { en: "It stays, reachable via the other name, until the last link is removed", he: "היא נשארת, נגישה דרך השם השני, עד שה-link האחרון נמחק" }, { en: "It moves to /tmp", he: "היא עוברת ל-/tmp" }, { en: "The kernel refuses to delete it", he: "ה-kernel מסרב למחוק" } ],
      answer: 1, explain: { en: "Names point at an inode; the inode's data is freed only when its link count (and open-fd count) hits zero. Dangling is a symlink behavior.", he: "שמות מצביעים על inode; הדאטה משתחררת רק כשמונה ה-links (וה-fds הפתוחים) מגיע לאפס. 'תלוי באוויר' זו התנהגות של symlink." } }
  ],
  playground: "terminal",
  related: ["linux-permissions-users", "linux-disks-storage", "linux-toolkit"]
});

/* ============================== 2. PERMISSIONS & USERS ============================== */
INFRA.lessons.push({
  id: "linux-permissions-users",
  track: "linux",
  order: 2,
  icon: "🔐",
  level: 1,
  minutes: 15,
  title: { en: "Permissions & users: rwx, chmod, chown, sudo", he: "הרשאות ומשתמשים: rwx, chmod, chown, sudo" },
  tldr: {
    en: "Every file has an owner, a group and three rwx triplets (user/group/other); 'Permission denied' is almost always one of those bits — on the file or on a directory above it.",
    he: "לכל קובץ יש owner, group ושלוש שלשות rwx (user/group/other); 'Permission denied' זה כמעט תמיד אחד מהביטים האלה — על הקובץ או על תיקייה מעליו."
  },
  intro: {
    en: `<p>You copy a config file to the server, open it to make sure it's fine, and restart the service. The service refuses to start: <code>Permission denied</code>. You open the file again, and it reads perfectly well. How can a file be both readable and forbidden?</p><p>At this point someone usually suggests <code>chmod 777</code>. It often "works", and it's almost always a mistake. In this lesson you'll learn to read what Linux is telling you with those strange <code>rwxr-xr-x</code> strings, to set the permissions you really need, and to find in a minute which file or directory is saying no, and to whom.</p>`,
    he: `<p>העתקת קובץ קונפיג לשרת, פתחת אותו כדי לוודא שהוא תקין, והפעלת מחדש את השירות. השירות מסרב לעלות: <code>Permission denied</code>. אתה פותח שוב את הקובץ, והוא נקרא בלי שום בעיה. איך קובץ יכול להיות גם קריא וגם אסור?</p><p>בשלב הזה מישהו תמיד מציע <code>chmod 777</code>. זה הרבה פעמים "עובד", וזו כמעט תמיד טעות. בשיעור הזה תלמד לקרוא את מה ש-Linux אומר לך במחרוזות המוזרות מסוג <code>rwxr-xr-x</code>, לתת בדיוק את ההרשאות שצריך, ולמצוא תוך דקה איזה קובץ או תיקייה אומרים לא, ולמי.</p>`
  },
  analogy: {
    en: "Think of an office building with keycards. Each room (file) has a sign: what the owner can do, what their team can do, and what visitors can do — read the whiteboard, write on it, or walk through the door (execute). sudo is the facilities manager's master key: powerful, logged, and you should feel slightly nervous every time you borrow it.",
    he: "תחשוב על בניין משרדים עם כרטיסי כניסה. על כל חדר (קובץ) יש שלט: מה הבעלים יכול לעשות, מה הצוות שלו יכול, ומה מבקרים יכולים — לקרוא את הלוח, לכתוב עליו, או לעבור בדלת (execute). sudo זה המפתח הראשי של אב הבית: חזק, מתועד, וכל פעם שאתה שואל אותו אתה אמור להרגיש קצת לחוץ."
  },
  sections: [
    {
      h: { en: "What rwxr-xr-x is trying to say", he: "מה rwxr-xr-x מנסה להגיד" },
      body: {
        en: `<p>Every file in Linux belongs to one user and one group, and it carries a small table of who may do what. <code>ls -l</code> prints that table in the first column. Look at a script, a private key and a directory:</p>
<pre>$ ls -ld deploy.sh id_ed25519 /var/www
-rwxr-xr-x 1 dev  devops  812 Nov 12 10:01 deploy.sh
-rw------- 1 dev  dev     411 Nov 10 09:12 id_ed25519
drwxr-x--- 5 www-data www-data 4096 Nov 11 18:40 /var/www</pre>
<p>Skip the first character, which is the type (<code>-</code> for a file, <code>d</code> for a directory). What's left are three groups of three: what the <strong>user</strong> who owns the file may do, what its <strong>group</strong> may do, and what everybody else, called <strong>other</strong>, may do. In each group, <code>r</code> is read, <code>w</code> is write, <code>x</code> is execute, and <code>-</code> means "not allowed".</p>
<p>So anyone can run <code>deploy.sh</code>, but only <code>dev</code> can change it, and the key is open to its owner alone.</p>
<p>On a <strong>directory</strong> the same letters mean something different, and this is where people get burned. <code>r</code> lets you list the names inside. <code>w</code> lets you create, delete and rename entries. <code>x</code> lets you pass through: <code>cd</code> into the directory, or reach a file inside it by its path. To read <code>/var/www/html/index.html</code>, you need <code>x</code> on <em>every</em> directory along the way, plus <code>r</code> on the file itself.</p>
<blockquote>💡 Real world: deleting a file is a permission of the <em>directory</em>. If you have <code>w</code> on the directory, you can delete a file you aren't even allowed to read. In a shared directory such as <code>/tmp</code> that would be a problem, so it has a sticky bit (the <code>t</code> in <code>drwxrwxrwt</code>), which lets only the owner of a file delete it.</blockquote>
<p>We can read permissions now. The next step is to set them.</p>`,
        he: `<p>כל קובץ ב-Linux שייך למשתמש אחד ול-group אחד, ונושא איתו טבלה קטנה של מי רשאי לעשות מה. הפקודה <code>ls -l</code> מדפיסה את הטבלה הזו בעמודה הראשונה. הסתכל על סקריפט, על מפתח פרטי ועל תיקייה:</p>
<pre>$ ls -ld deploy.sh id_ed25519 /var/www
-rwxr-xr-x 1 dev  devops  812 Nov 12 10:01 deploy.sh
-rw------- 1 dev  dev     411 Nov 10 09:12 id_ed25519
drwxr-x--- 5 www-data www-data 4096 Nov 11 18:40 /var/www</pre>
<p>דלג על התו הראשון, שהוא הסוג (<code>-</code> לקובץ, <code>d</code> לתיקייה). נשארות שלוש שלשות: מה מותר ל-<strong>user</strong> שהוא הבעלים, מה מותר ל-<strong>group</strong>, ומה מותר לכל השאר, שנקראים <strong>other</strong>. בכל שלשה <code>r</code> הוא קריאה, <code>w</code> כתיבה, <code>x</code> הרצה, ו-<code>-</code> אומר "אסור".</p>
<p>לכן כל אחד יכול להריץ את <code>deploy.sh</code>, אבל רק <code>dev</code> יכול לשנות אותו, והמפתח פתוח לבעלים שלו בלבד.</p>
<p>על <strong>תיקייה</strong> אותן אותיות אומרות משהו אחר, ופה אנשים נשרפים. <code>r</code> מאפשר לראות את רשימת השמות שבפנים. <code>w</code> מאפשר ליצור, למחוק ולשנות שמות. <code>x</code> מאפשר לעבור דרכה: לעשות אליה <code>cd</code>, או להגיע לקובץ שבתוכה לפי הנתיב שלו. כדי לקרוא את <code>/var/www/html/index.html</code> צריך <code>x</code> על <em>כל</em> תיקייה בדרך, ועוד <code>r</code> על הקובץ עצמו.</p>
<blockquote>💡 מהשטח: מחיקת קובץ היא הרשאה של <em>התיקייה</em>. אם יש לך <code>w</code> על התיקייה, אתה יכול למחוק קובץ שאפילו אסור לך לקרוא. בתיקייה משותפת כמו <code>/tmp</code> זו בעיה, ולכן יש לה sticky bit (ה-<code>t</code> שבסוף <code>drwxrwxrwt</code>), שמאפשר רק לבעלים של קובץ למחוק אותו.</blockquote>
<p>עכשיו אנחנו יודעים לקרוא הרשאות. השלב הבא הוא לתת אותן.</p>`
      }
    },
    {
      h: { en: "Where the numbers 644 and 755 come from", he: "מאיפה באים המספרים 644 ו-755" },
      body: {
        en: `<p>You've surely seen commands like <code>chmod 755</code>. The number isn't magic. Each permission has a value, <strong>r=4, w=2, x=1</strong>, and you add up the values in each group of three. Read and write is 4+2=6. Read, write and execute is 7. Three digits, three groups. In practice you'll meet the same four combinations again and again:</p>
<table>
<tr><th>Mode</th><th>String</th><th>Typical use</th></tr>
<tr><td>755</td><td>rwxr-xr-x</td><td>scripts, binaries, directories</td></tr>
<tr><td>644</td><td>rw-r--r--</td><td>regular files, configs</td></tr>
<tr><td>600</td><td>rw-------</td><td>private keys, secrets, .env</td></tr>
<tr><td>700</td><td>rwx------</td><td><code>~/.ssh</code> directory</td></tr>
</table>
<p>Changing one specific thing is easier with letters. In the second line below, <code>u+x,go-w</code> reads "give the user execute, take write away from group and other":</p>
<pre>$ chmod 600 ~/.ssh/id_ed25519
$ chmod u+x,go-w deploy.sh        # symbolic: add/remove specific bits
$ chmod -R g+rX /srv/shared        # capital X = exec only on dirs (and already-exec files)
$ sudo chown -R www-data:www-data /var/www/html</pre>
<p>The capital <code>X</code> in the third line is worth remembering. It adds execute only to directories, and to files that were already executable. A lowercase <code>x</code> with <code>-R</code> would turn every text file in the tree into a "program". The last line, <code>chown</code>, changes who owns the files, as <code>user:group</code>.</p>
<p>One question remains. When you create a new file without asking for any permissions, who decides what it gets?</p>
<pre>$ umask
0022</pre>
<p>The <strong>umask</strong> does. It's a mask that is subtracted from the default, which is 666 for files and 777 for directories. With <code>022</code>, new files come out as <code>644</code> and new directories as <code>755</code>. If a service writes secrets, set <code>umask 077</code> for it, and nothing it creates will be readable by the group or by the rest of the world by accident.</p>
<p>So we know what may be done. But who is doing it?</p>`,
        he: `<p>בטח ראית פקודות כמו <code>chmod 755</code>. המספר הוא לא קסם. לכל הרשאה יש ערך, <strong>r=4, w=2, x=1</strong>, ובכל שלשה מחברים את הערכים. קריאה וכתיבה זה 4+2=6. קריאה, כתיבה והרצה זה 7. שלוש ספרות, שלוש שלשות. בפועל תפגוש שוב ושוב את אותם ארבעה צירופים:</p>
<table>
<tr><th>Mode</th><th>מחרוזת</th><th>שימוש נפוץ</th></tr>
<tr><td>755</td><td>rwxr-xr-x</td><td>סקריפטים, בינאריים, תיקיות</td></tr>
<tr><td>644</td><td>rw-r--r--</td><td>קבצים רגילים, קונפיגים</td></tr>
<tr><td>600</td><td>rw-------</td><td>מפתחות פרטיים, secrets, .env</td></tr>
<tr><td>700</td><td>rwx------</td><td>התיקייה <code>~/.ssh</code></td></tr>
</table>
<p>כשרוצים לשנות דבר אחד מסוים, קל יותר לעבוד עם אותיות. בשורה השנייה כאן, <code>u+x,go-w</code> נקרא "תן ל-user הרצה, וקח מ-group ומ-other כתיבה":</p>
<pre>$ chmod 600 ~/.ssh/id_ed25519
$ chmod u+x,go-w deploy.sh        # symbolic: add/remove specific bits
$ chmod -R g+rX /srv/shared        # capital X = exec only on dirs (and already-exec files)
$ sudo chown -R www-data:www-data /var/www/html</pre>
<p>את ה-<code>X</code> הגדולה בשורה השלישית כדאי לזכור. היא מוסיפה הרצה רק לתיקיות, ולקבצים שכבר היו ניתנים להרצה. <code>x</code> קטנה יחד עם <code>-R</code> הייתה הופכת כל קובץ טקסט בעץ ל"תוכנית". השורה האחרונה, <code>chown</code>, משנה את הבעלות על הקבצים, בצורה <code>user:group</code>.</p>
<p>נשארה שאלה אחת. כשאתה יוצר קובץ חדש בלי לבקש שום הרשאה, מי מחליט מה הוא מקבל?</p>
<pre>$ umask
0022</pre>
<p>ה-<strong>umask</strong>. זו מסכה שמורידים מברירת המחדל, שהיא 666 לקבצים ו-777 לתיקיות. עם <code>022</code>, קבצים חדשים יוצאים <code>644</code> ותיקיות חדשות <code>755</code>. אם שירות כותב secrets, הגדר לו <code>umask 077</code>, וכך שום דבר שהוא יוצר לא יהיה קריא בטעות ל-group או לשאר העולם.</p>
<p>אז אנחנו יודעים מה מותר לעשות. אבל מי עושה את זה?</p>`
      }
    },
    {
      h: { en: "Who is asking? Users, groups and sudo", he: "מי שואל? משתמשים, groups ו-sudo" },
      body: {
        en: `<p>The kernel never asks what your name is. It looks at numbers: a user ID and a list of group IDs. This is how you see your own, and how you look up a user and a group:</p>
<pre>$ id
uid=1000(dev) gid=1000(dev) groups=1000(dev),27(sudo),998(docker)
$ grep www-data /etc/passwd
www-data:x:33:33:www-data:/var/www:/usr/sbin/nologin
$ getent group docker
docker:x:998:dev,jenkins</pre>
<p>Here <code>dev</code> belongs to the <code>sudo</code> and <code>docker</code> groups. The second command shows a line from <code>/etc/passwd</code>, whose fields are <code>name:x:UID:GID:comment:home:shell</code>. The <code>x</code> means that the password hash isn't here but in <code>/etc/shadow</code>, which ordinary users can't read. <code>www-data</code> is a service account, a user that exists only so that a program can run as somebody with few rights. Nobody logs in with it, so its shell is <code>/usr/sbin/nologin</code>.</p>
<p>Adding a user to a group takes one command, and one letter in it matters a lot:</p>
<pre>$ sudo usermod -aG docker jenkins     # -a = APPEND, never forget it</pre>
<p>The <code>-a</code> means append. Without it, the user is removed from all the other groups, possibly including <code>sudo</code>. The change also takes effect only at the <em>next login</em>, so run <code>newgrp docker</code>, or log out and back in.</p>
<p>When you really need more power, <code>sudo cmd</code> runs one command as root and records it in <code>/var/log/auth.log</code>. It isn't only about root, though: <code>sudo -u postgres psql</code> runs a command as another user, and <code>sudo -l</code> lists what you're allowed to do. Edit the rules only with <code>visudo</code>. It checks the syntax before saving, and a broken sudoers file can lock everyone out.</p>
<p>Finally, a small puzzle. An ordinary user can't write to <code>/etc/shadow</code>, so how does <code>passwd</code> change your password? The answer is <strong>setuid</strong>, a bit set with <code>chmod u+s</code> and shown as <code>rwsr-xr-x</code>. A program with this bit runs as its <em>owner</em>, not as whoever started it. It's useful and also dangerous: a bug in such a program, when root owns it, hands root to whoever finds it (this is called privilege escalation). You can list these programs with <code>find / -perm -4000</code>.</p>
<p>Now we have all the pieces. Let's go back to our service.</p>`,
        he: `<p>ה-kernel אף פעם לא שואל איך קוראים לך. הוא מסתכל על מספרים: מזהה משתמש ורשימה של מזהי groups. כך רואים את שלך, וכך מחפשים משתמש ו-group:</p>
<pre>$ id
uid=1000(dev) gid=1000(dev) groups=1000(dev),27(sudo),998(docker)
$ grep www-data /etc/passwd
www-data:x:33:33:www-data:/var/www:/usr/sbin/nologin
$ getent group docker
docker:x:998:dev,jenkins</pre>
<p>כאן <code>dev</code> שייך ל-groups בשם <code>sudo</code> ו-<code>docker</code>. הפקודה השנייה מציגה שורה מתוך <code>/etc/passwd</code>, והשדות בה הם <code>name:x:UID:GID:comment:home:shell</code>. ה-<code>x</code> אומר שה-hash של הסיסמה לא נמצא כאן אלא ב-<code>/etc/shadow</code>, קובץ שמשתמשים רגילים לא יכולים לקרוא. <code>www-data</code> הוא service account, משתמש שקיים רק כדי שתוכנה תרוץ בתור מישהו עם מעט זכויות. אף אחד לא אמור להתחבר איתו, ולכן ה-shell שלו הוא <code>/usr/sbin/nologin</code>.</p>
<p>כדי להוסיף משתמש ל-group צריך פקודה אחת, ואות אחת בה חשובה מאוד:</p>
<pre>$ sudo usermod -aG docker jenkins     # -a = APPEND, never forget it</pre>
<p>ה-<code>-a</code> פירושו append, כלומר הוספה. בלעדיו המשתמש יוצא מכל שאר ה-groups שלו, ואולי גם מ-<code>sudo</code>. בנוסף, השינוי נכנס לתוקף רק ב<em>התחברות הבאה</em>, ולכן הרץ <code>newgrp docker</code>, או התנתק והתחבר מחדש.</p>
<p>כשבאמת צריך יותר כוח, <code>sudo cmd</code> מריץ פקודה אחת כ-root ורושם אותה ב-<code>/var/log/auth.log</code>. אבל זה לא רק בשביל root: הפקודה <code>sudo -u postgres psql</code> מריצה בתור משתמש אחר, ו-<code>sudo -l</code> מציגה מה מותר לך. את החוקים עורכים רק עם <code>visudo</code>. הוא בודק את ה-syntax לפני השמירה, וקובץ sudoers שבור יכול לנעול את כולם בחוץ.</p>
<p>ולסיום, חידה קטנה. משתמש רגיל לא יכול לכתוב ל-<code>/etc/shadow</code>, אז איך <code>passwd</code> משנה לך את הסיסמה? התשובה היא <strong>setuid</strong>, ביט שמדליקים עם <code>chmod u+s</code> ונראה כך: <code>rwsr-xr-x</code>. תוכנה עם הביט הזה רצה בתור ה<em>בעלים</em> שלה, ולא בתור מי שהפעיל אותה. זה שימושי וגם מסוכן: באג בתוכנה כזו, כשהבעלים הוא root, נותן root למי שמוצא אותו (לזה קוראים privilege escalation). את התוכנות האלה אפשר למצוא עם <code>find / -perm -4000</code>.</p>
<p>עכשיו יש לנו את כל החלקים. בוא נחזור לשירות שלנו.</p>`
      }
    },
    {
      h: { en: "Back to our service: who said no?", he: "בחזרה לשירות שלנו: מי אמר לא?" },
      body: {
        en: `<p>The reason the file "works for you" is simple: you tested it as yourself, and the service runs as somebody else. So the debugging always follows the same three questions: <strong>who am I, who owns it, and what about every directory on the path?</strong> Start by becoming the service's user, and then check the whole path with <code>namei -l</code>:</p>
<pre>$ sudo -u www-data cat /srv/app/config/db.yml
cat: /srv/app/config/db.yml: Permission denied
$ namei -l /srv/app/config/db.yml
f: /srv/app/config/db.yml
drwxr-xr-x root  root  /
drwxr-xr-x root  root  srv
drwx------ deploy deploy app        &lt;-- here: no x for others
drwxr-xr-x deploy deploy config
-rw-r--r-- deploy deploy db.yml</pre>
<p>Look at the last line first. The file itself is <code>rw-r--r--</code>, readable by everyone, so changing its permissions wouldn't help at all. The problem is two levels higher: the <code>app</code> directory is <code>drwx------</code>, without <code>x</code> for others, so <code>www-data</code> can't pass through it. In real life the culprit is usually a parent directory like this one.</p>
<p>If every line looks right and it still fails, the refusal comes from somewhere else. Suspect SELinux or AppArmor, security layers that sit on top of the ordinary permissions (<code>ls -Z</code> and <code>ausearch -m avc</code> will show you), or a filesystem that was mounted read-only or noexec.</p>
<p>There's one program that turns the story around and refuses when permissions are too <em>open</em>, and that's SSH. If others can read your private key, <code>ssh</code> won't use it and prints <code>WARNING: UNPROTECTED PRIVATE KEY FILE!</code>. On the server side, <code>sshd</code> ignores <code>authorized_keys</code> when <code>~</code>, <code>~/.ssh</code> or the file itself can be written by the group or the world (a setting called StrictModes). One line fixes both the directory and the files: <code>chmod 700 ~/.ssh; chmod 600 ~/.ssh/id_* ~/.ssh/authorized_keys</code>.</p>
<blockquote>⚠️ Production tip: <code>chmod -R 777</code> "to make it work" is never the fix. It hides the real problem, and it turns a config directory into something that any compromised process can rewrite.</blockquote>
<p>So a file can be readable and forbidden at the same time, because the question is never "is it readable?" but "readable by whom, and can they get there?". Remember that, and test as the right user before you touch any bit. From here you can continue to <a href="#/lesson/linux-ssh-remote">SSH and remote work</a>, where these permissions matter every day, or to <a href="#/lesson/linux-processes">processes</a>, to see how a service gets its identity in the first place.</p>`,
        he: `<p>הסיבה שהקובץ "עובד אצלך" פשוטה: בדקת אותו בתור עצמך, והשירות רץ בתור מישהו אחר. לכן הדיבאג תמיד הולך לפי אותן שלוש שאלות: <strong>מי אני, למי זה שייך, ומה עם כל תיקייה בדרך?</strong> מתחילים בלהפוך למשתמש של השירות, ואז בודקים את כל הנתיב עם <code>namei -l</code>:</p>
<pre>$ sudo -u www-data cat /srv/app/config/db.yml
cat: /srv/app/config/db.yml: Permission denied
$ namei -l /srv/app/config/db.yml
f: /srv/app/config/db.yml
drwxr-xr-x root  root  /
drwxr-xr-x root  root  srv
drwx------ deploy deploy app        &lt;-- here: no x for others
drwxr-xr-x deploy deploy config
-rw-r--r-- deploy deploy db.yml</pre>
<p>הסתכל קודם על השורה האחרונה. הקובץ עצמו הוא <code>rw-r--r--</code>, קריא לכולם, ולכן שינוי ההרשאות שלו לא היה עוזר בכלל. הבעיה נמצאת שתי רמות מעליו: התיקייה <code>app</code> היא <code>drwx------</code>, בלי <code>x</code> לאחרים, ולכן <code>www-data</code> לא יכול לעבור דרכה. גם בחיים האמיתיים האשם הוא בדרך כלל תיקיית אב כזו.</p>
<p>אם כל השורות נראות תקינות וזה עדיין נכשל, הסירוב מגיע ממקום אחר. חשוד ב-SELinux או ב-AppArmor, שכבות אבטחה שיושבות מעל ההרשאות הרגילות (<code>ls -Z</code> ו-<code>ausearch -m avc</code> יראו לך), או ב-filesystem שעבר mount במצב read-only או noexec.</p>
<p>יש תוכנה אחת שהופכת את הסיפור ומסרבת דווקא כשההרשאות <em>פתוחות</em> מדי, והיא SSH. אם אחרים יכולים לקרוא את המפתח הפרטי שלך, <code>ssh</code> לא ישתמש בו וידפיס <code>WARNING: UNPROTECTED PRIVATE KEY FILE!</code>. בצד השרת, <code>sshd</code> מתעלם מ-<code>authorized_keys</code> כשה-group או העולם יכולים לכתוב אל <code>~</code>, אל <code>~/.ssh</code> או אל הקובץ עצמו (הגדרה שנקראת StrictModes). שורה אחת מתקנת גם את התיקייה וגם את הקבצים: <code>chmod 700 ~/.ssh; chmod 600 ~/.ssh/id_* ~/.ssh/authorized_keys</code>.</p>
<blockquote>⚠️ טיפ לפרודקשן: להריץ <code>chmod -R 777</code> "כדי שיעבוד" זה אף פעם לא התיקון. זה מסתיר את הבעיה האמיתית, והופך תיקיית קונפיג למשהו שכל תהליך פרוץ יכול לשכתב.</blockquote>
<p>אז כן, קובץ יכול להיות קריא ואסור באותו זמן, כי השאלה היא אף פעם לא "האם הוא קריא?" אלא "קריא למי, והאם הוא יכול להגיע אליו?". זכור את זה, ובדוק בתור המשתמש הנכון לפני שאתה נוגע בביט כלשהו. מכאן אפשר להמשיך אל <a href="#/lesson/linux-ssh-remote">SSH ועבודה מרחוק</a>, שם ההרשאות האלה חשובות כל יום, או אל <a href="#/lesson/linux-processes">תהליכים</a>, כדי לראות מאיפה שירות מקבל את הזהות שלו.</p>`
      }
    }
  ],
  diagram: "-rwxr-x---  1  deploy  devops  ...\n│└┬┘└┬┘└┬┘     └─owner └─group\n│ │  │  └ other: ---  = 0\n│ │  └─── group: r-x  = 4+0+1 = 5\n│ └────── user:  rwx  = 4+2+1 = 7   → chmod 750\n└──────── type: - file, d dir, l link",
  handsOn: [
    { cmd: "chmod 700 ~/.ssh && chmod 600 ~/.ssh/id_ed25519 ~/.ssh/authorized_keys", what: { en: "Fix the classic SSH 'unprotected private key' / ignored authorized_keys problem.", he: "מתקן את הבעיה הקלאסית של SSH — 'unprotected private key' או authorized_keys שמתעלמים ממנו." } },
    { cmd: "namei -l /srv/app/config/db.yml", what: { en: "Show owner and permissions of every directory along a path — finds the parent dir blocking access.", he: "מציג owner והרשאות לכל תיקייה לאורך הנתיב — מוצא את תיקיית האב שחוסמת." } },
    { cmd: "sudo -u www-data test -r /srv/app/config/db.yml && echo readable || echo DENIED", what: { en: "Test whether a specific service user can read a file, without guessing.", he: "בודק אם משתמש שירות מסוים יכול לקרוא קובץ, בלי לנחש." } },
    { cmd: "sudo chown -R www-data:www-data /var/www/html", what: { en: "Recursively give a directory to the web server user and group.", he: "מעביר תיקייה רקורסיבית לבעלות המשתמש וה-group של שרת ה-web." } },
    { cmd: "chmod -R u=rwX,g=rX,o= /srv/app", what: { en: "Sane recursive perms: X sets execute only on dirs, so files get 640 and dirs 750.", he: "הרשאות רקורסיביות שפויות: X נותן execute רק לתיקיות, אז קבצים יוצאים 640 ותיקיות 750." } },
    { cmd: "sudo usermod -aG docker $USER && newgrp docker", what: { en: "Add yourself to the docker group (append!) and activate it in the current shell.", he: "מוסיף אותך ל-group של docker (append!) ומפעיל את זה ב-shell הנוכחי." } },
    { cmd: "find / -xdev -perm -4000 -type f 2>/dev/null", what: { en: "List all setuid binaries — a standard security audit check.", he: "מציג את כל הבינאריים עם setuid — בדיקת אבטחה סטנדרטית." } },
    { cmd: "sudo grep -E 'sudo|Failed password' /var/log/auth.log | tail -20", what: { en: "Who used sudo recently, and who's brute-forcing SSH.", he: "מי השתמש ב-sudo לאחרונה, ומי מנסה brute-force על SSH." } }
  ],
  mnemonic: {
    en: "\"Read 4, Write 2, eXecute 1 — 7 is all, 5 is look-and-run, 4 is look-only.\" For SSH: 'seven-hundred the folder, six-hundred the key'.",
    he: "\"קריאה 4, כתיבה 2, הרצה 1 — 7 זה הכל, 5 זה לראות ולהריץ, 4 זה רק לראות.\" ול-SSH: 'שבע מאות לתיקייה, שש מאות למפתח'."
  },
  pitfalls: [
    { en: "usermod -G docker user without -a replaces ALL the user's supplementary groups — they can lose sudo.", he: "usermod -G docker user בלי -a מחליף את כל ה-groups של המשתמש — הוא יכול לאבד sudo." },
    { en: "Fixing perms on the file but not the parent directory: without x on every dir in the path, the file is unreachable.", he: "לתקן הרשאות על הקובץ ולא על תיקיית האב: בלי x על כל תיקייה בנתיב, אי אפשר להגיע לקובץ." },
    { en: "chmod -R 755 on a tree makes every data file executable; use X (capital) or find -type d / -type f separately.", he: "chmod -R 755 על עץ הופך כל קובץ דאטה ל-executable; תשתמש ב-X גדולה או ב-find -type d / -type f בנפרד." },
    { en: "sudo echo x > /etc/file fails: the redirect is done by your unprivileged shell. Use echo x | sudo tee /etc/file.", he: "sudo echo x > /etc/file נכשל: ה-redirect נעשה ע\"י ה-shell שלך שאין לו הרשאות. תשתמש ב-echo x | sudo tee /etc/file." }
  ],
  interview: [
    { q: { en: "What does chmod 640 mean, and what does x mean on a directory?", he: "מה המשמעות של chmod 640, ומה x אומר על תיקייה?" },
      a: { en: "640 = owner rw (6), group r (4), others nothing (0). On a directory, x is the search/traverse permission: you can cd into it and access entries by name; without it you can't reach anything inside even if you know the name.", he: "640 = לבעלים rw (6), ל-group r (4), לאחרים כלום (0). על תיקייה, x זו הרשאת מעבר: אפשר לעשות לה cd ולגשת לרשומות לפי שם; בלעדיה אי אפשר להגיע לשום דבר בפנים גם אם יודעים את השם." } },
    { q: { en: "A service gets 'Permission denied' reading its config. How do you debug?", he: "שירות מקבל 'Permission denied' כשהוא קורא את הקונפיג. איך מדבגים?" },
      a: { en: "Find the user it runs as (ps -o user= -p PID or the unit's User=), reproduce with sudo -u that-user cat file, run namei -l on the path to check every parent dir, then check SELinux/AppArmor denials and mount options (noexec/ro) if the mode bits look fine.", he: "מוצאים איזה user הוא רץ (ps -o user= -p PID או User= ב-unit), משחזרים עם sudo -u אותו-user cat file, מריצים namei -l על הנתיב כדי לבדוק כל תיקיית אב, ואם הביטים תקינים — בודקים SELinux/AppArmor ואת אפשרויות ה-mount (noexec/ro)." } },
    { q: { en: "What is umask and how does 027 affect new files?", he: "מה זה umask ואיך 027 משפיע על קבצים חדשים?" },
      a: { en: "umask removes bits from the default creation mode (666 files / 777 dirs). With 027, files become 640 and dirs 750: group can read, others get nothing.", he: "umask מוריד ביטים ממצב ברירת המחדל (666 לקבצים / 777 לתיקיות). עם 027 קבצים יוצאים 640 ותיקיות 750: ה-group יכול לקרוא, אחרים לא מקבלים כלום." } }
  ],
  quiz: [
    { q: { en: "Which mode is correct for an SSH private key?", he: "איזה mode נכון למפתח SSH פרטי?" },
      options: [ { en: "644", he: "644" }, { en: "600", he: "600" }, { en: "755", he: "755" }, { en: "666", he: "666" } ],
      answer: 1, explain: { en: "Only the owner may read/write it. ssh refuses keys that others can read (644 is world-readable).", he: "רק הבעלים קורא/כותב. ssh מסרב למפתחות שאחרים יכולים לקרוא (644 קריא לכולם)." } },
    { q: { en: "You have rw on a file but get 'Permission denied' opening it by full path. Most likely cause?", he: "יש לך rw על קובץ אבל אתה מקבל 'Permission denied' כשאתה פותח אותו לפי נתיב מלא. הסיבה הסבירה?" },
      options: [ { en: "The file's group is wrong", he: "ה-group של הקובץ לא נכון" }, { en: "A parent directory lacks x for you", he: "לתיקיית אב חסר x בשבילך" }, { en: "umask is 022", he: "ה-umask הוא 022" }, { en: "The file isn't executable", he: "הקובץ לא executable" } ],
      answer: 1, explain: { en: "Path traversal needs x on every directory. Opening for read doesn't need x on the file itself.", he: "מעבר בנתיב דורש x על כל תיקייה. פתיחה לקריאה לא דורשת x על הקובץ עצמו." } },
    { q: { en: "With umask 022, what mode does a newly created regular file get?", he: "עם umask 022, איזה mode מקבל קובץ רגיל חדש?" },
      options: [ { en: "755", he: "755" }, { en: "644", he: "644" }, { en: "600", he: "600" }, { en: "022", he: "022" } ],
      answer: 1, explain: { en: "Files start from 666 (no x by default) minus 022 = 644. Directories start at 777 → 755.", he: "קבצים מתחילים מ-666 (בלי x כברירת מחדל) פחות 022 = 644. תיקיות מתחילות מ-777 ← 755." } },
    { q: { en: "Why does 'sudo echo 1 > /proc/sys/net/ipv4/ip_forward' fail?", he: "למה 'sudo echo 1 > /proc/sys/net/ipv4/ip_forward' נכשל?" },
      options: [ { en: "echo isn't allowed under sudo", he: "אסור להריץ echo עם sudo" }, { en: "The redirection is performed by your non-root shell before sudo runs", he: "ה-redirect מתבצע ע\"י ה-shell שלך (לא root) לפני ש-sudo רץ" }, { en: "/proc is read-only", he: "/proc הוא read-only" }, { en: "You need chmod +x on the file", he: "צריך chmod +x על הקובץ" } ],
      answer: 1, explain: { en: "Only echo runs as root. Use: echo 1 | sudo tee /proc/sys/net/ipv4/ip_forward (or sysctl -w).", he: "רק echo רץ כ-root. תשתמש ב: echo 1 | sudo tee /proc/sys/net/ipv4/ip_forward (או sysctl -w)." } }
  ],
  playground: "terminal",
  related: ["linux-files-navigation", "linux-ssh-remote", "processes-linux"]
});

/* ============================== 3. TEXT PROCESSING ============================== */
INFRA.lessons.push({
  id: "linux-text-processing",
  track: "linux",
  order: 3,
  icon: "🔪",
  level: 2,
  minutes: 19,
  title: { en: "Text processing & pipes: grep, awk, sed, jq", he: "עיבוד טקסט ו-pipes: grep, awk, sed, jq" },
  tldr: {
    en: "Small tools that each do one thing, glued with pipes, turn a 2GB access log into an answer in one line — no Python, no Splunk, no waiting.",
    he: "כלים קטנים שכל אחד עושה דבר אחד, מודבקים עם pipes, הופכים access log של 2GB לתשובה בשורה אחת — בלי Python, בלי Splunk, בלי לחכות."
  },
  intro: {
    en: `<p>Traffic to your site has tripled in the last few minutes, and somebody writes in the chat: "Are we being attacked, or did marketing send a newsletter?" The dashboard is still loading. What you do have is SSH to the web server, and a 2GB access log.</p><p>The answer is in that file, and you can pull it out with one line. Not because you know a clever program, but because you know five simple ones and how to connect them. In this lesson we'll search, redirect, slice and count, and then put it all together on a real nginx log.</p>`,
    he: `<p>התנועה לאתר שלך קפצה פי שלושה בדקות האחרונות, ומישהו כותב בצ'אט: "תוקפים אותנו, או שהשיווק שלח ניוזלטר?" הדשבורד עדיין נטען. מה שיש לך זה SSH לשרת ה-web, ו-access log של 2GB.</p><p>התשובה נמצאת בקובץ הזה, ואפשר לשלוף אותה בשורה אחת. לא כי אתה מכיר תוכנה מתוחכמת, אלא כי אתה מכיר חמש תוכנות פשוטות ויודע לחבר ביניהן. בשיעור הזה נחפש, נפנה פלט, נחתוך ונספור, ובסוף נחבר הכול על לוג אמיתי של nginx.</p>`
  },
  analogy: {
    en: "A pipeline is a factory conveyor belt. grep is the quality inspector throwing away irrelevant parts, cut and awk are the workers snapping off the one piece you need, sort lines them up, uniq -c counts identical ones, and head puts the top 10 on the manager's desk. Each worker is dumb and fast; the belt is where the intelligence lives.",
    he: "pipeline זה פס ייצור במפעל. grep הוא בודק האיכות שזורק חלקים לא רלוונטיים, cut ו-awk הם העובדים שתולשים את החתיכה שאתה צריך, sort מסדר אותם בשורה, uniq -c סופר את הזהים, ו-head שם את ה-top 10 על השולחן של המנהל. כל עובד טיפש ומהיר; האינטליגנציה נמצאת בפס."
  },
  sections: [
    {
      h: { en: "First, find the lines that matter", he: "קודם כול, למצוא את השורות החשובות" },
      body: {
        en: `<p>For a small file, <code>cat</code> is enough. On a 2GB one it would flood your terminal, so open it with <code>less</code>, which shows one screen at a time. Inside it, <code>/pattern</code> searches, <code>n</code> jumps to the next match, <code>G</code> goes to the end, and <code>F</code> keeps following the file as it grows.</p>
<p>If only the edges interest you, use <code>head -n 20</code> or <code>tail -n 50</code>. To watch a log live, choose <code>tail -F</code> with a capital F. When the log is rotated, the lowercase <code>-f</code> keeps staring at the old, renamed file, while <code>-F</code> moves on to the new one <em>even across rotation</em>.</p>
<p>Usually, though, you don't want to read the log at all. You want the lines that matter, and that's the job of <code>grep</code>:</p>
<pre>$ grep -i "error" app.log              # case-insensitive
$ grep -rn "DB_HOST" /etc/myapp/        # recursive, with line numbers
$ grep -v "healthcheck" access.log      # invert: hide noise
$ grep -c " 502 " access.log            # count matching lines
1843
$ grep -E "timeout|refused" app.log     # extended regex: alternation</pre>
<p>Each flag answers a different need: ignore case, search a whole directory with line numbers, <em>hide</em> the lines that match, count instead of printing, and look for one of several words.</p>
<p>Two more forms print either less than the line, or more:</p>
<pre>$ grep -oE "user_id=[0-9]+" app.log | head -3
user_id=4411
user_id=4411
user_id=93
$ grep -B 5 -A 20 "OutOfMemoryError" app.log   # 5 lines before, 20 after</pre>
<p><code>-o</code> gives you clean values, ready to be fed into <code>sort | uniq -c</code>, as we'll do soon. <code>-B</code> and <code>-A</code> add the lines before and after, which is how you catch a whole stack trace. Also useful are <code>-l</code> (only file names), <code>-w</code> (whole words) and <code>zgrep</code>, which searches <code>.gz</code> logs without unpacking them.</p>
<p>So one tool finds lines. How do we pass them to the next one?</p>`,
        he: `<p>לקובץ קטן מספיק <code>cat</code>. על קובץ של 2GB הוא היה מציף לך את הטרמינל, ולכן פותחים אותו עם <code>less</code>, שמציג מסך אחד בכל פעם. בתוכו <code>/pattern</code> מחפש, <code>n</code> קופץ להתאמה הבאה, <code>G</code> הולך לסוף, ו-<code>F</code> ממשיך לעקוב אחרי הקובץ כשהוא גדל.</p>
<p>אם מעניינים אותך רק הקצוות, השתמש ב-<code>head -n 20</code> או ב-<code>tail -n 50</code>. כדי לעקוב אחרי לוג בלייב, בחר ב-<code>tail -F</code> עם F גדולה. כשהלוג עובר rotation, ה-<code>-f</code> הקטנה ממשיכה לבהות בקובץ הישן ששינה את שמו, ואילו <code>-F</code> עוברת לקובץ החדש <em>גם אחרי rotation</em>.</p>
<p>אבל בדרך כלל אתה בכלל לא רוצה לקרוא את הלוג. אתה רוצה את השורות החשובות, וזו העבודה של <code>grep</code>:</p>
<pre>$ grep -i "error" app.log              # case-insensitive
$ grep -rn "DB_HOST" /etc/myapp/        # recursive, with line numbers
$ grep -v "healthcheck" access.log      # invert: hide noise
$ grep -c " 502 " access.log            # count matching lines
1843
$ grep -E "timeout|refused" app.log     # extended regex: alternation</pre>
<p>כל דגל עונה על צורך אחר: להתעלם מאותיות גדולות וקטנות, לחפש בתיקייה שלמה עם מספרי שורות, <em>להסתיר</em> את השורות שמתאימות, לספור במקום להדפיס, ולחפש אחת מכמה מילים.</p>
<p>עוד שתי צורות מדפיסות פחות מהשורה, או יותר ממנה:</p>
<pre>$ grep -oE "user_id=[0-9]+" app.log | head -3
user_id=4411
user_id=4411
user_id=93
$ grep -B 5 -A 20 "OutOfMemoryError" app.log   # 5 lines before, 20 after</pre>
<p>הדגל <code>-o</code> נותן ערכים נקיים, מוכנים להזנה ל-<code>sort | uniq -c</code>, כמו שנעשה עוד מעט. <code>-B</code> ו-<code>-A</code> מוסיפים את השורות שלפני ואחרי, וכך תופסים stack trace שלם. שימושיים גם <code>-l</code> (רק שמות קבצים), <code>-w</code> (מילים שלמות) ו-<code>zgrep</code>, שמחפש בלוגים מסוג <code>.gz</code> בלי לפתוח אותם.</p>
<p>אז כלי אחד מוצא שורות. איך מעבירים אותן לכלי הבא?</p>`
      }
    },
    {
      h: { en: "Three streams, and where they flow", he: "שלושה streams, ולאן הם זורמים" },
      body: {
        en: `<p>Every process starts its life with three open channels: <strong>0 is stdin</strong>, its input, <strong>1 is stdout</strong>, its normal output, and <strong>2 is stderr</strong>, where errors go. The pipe, <code>|</code>, connects the stdout of the command on its left to the stdin of the command on its right. The other signs send a stream to a file. The first five lines cover most of what you'll need:</p>
<pre>$ cmd &gt; out.txt            # stdout to file (truncate!)
$ cmd &gt;&gt; out.txt           # append
$ cmd 2&gt; err.txt           # only stderr
$ cmd &gt; all.log 2&gt;&amp;1       # both: stdout to file, THEN stderr to where stdout points
$ cmd &amp;&gt; all.log           # bash shorthand for the same</pre>
<p>One arrow replaces the file's content, two arrows add to its end. The line to understand is the fourth, because <strong>order matters</strong>. Read <code>2&gt;&amp;1</code> as "make 2 a copy of 1 <em>as it is right now</em>". In <code>cmd &gt; all.log 2&gt;&amp;1</code>, stdout already points to the file, so stderr follows it there. Write it the other way around, <code>2&gt;&amp;1 &gt; file</code>, and stderr goes to the <em>terminal</em>, because that's where stdout pointed at that moment.</p>
<p>The rest are combinations you'll meet in cron jobs and deploy scripts:</p>
<pre>$ cmd &gt; /dev/null 2&gt;&amp;1     # silence everything (cron classic)
$ cmd 2&gt;&amp;1 | grep -i warn  # pipe stderr too
$ ./deploy.sh | tee deploy.log   # see it AND save it
$ echo "10.0.0.5 db" | sudo tee -a /etc/hosts</pre>
<p><code>/dev/null</code> is the black hole that throws everything away. <code>tee</code> splits the flow, so you both see the output and save it. The last line shows a neat use of it: a plain <code>&gt;&gt;</code> would be done by your own shell, without root's permissions, while <code>sudo tee -a</code> does the writing as root.</p>
<blockquote>⚠️ Production tip: <code>&gt; file</code> empties the file before the command even starts. So <code>sort file &gt; file</code> leaves you with an empty file. Write to a temporary file and then <code>mv</code> it, or use <code>sponge</code> from moreutils.</blockquote>
<p>Now that things can flow, let's put some workers along the belt.</p>`,
        he: `<p>כל תהליך מתחיל את חייו עם שלושה ערוצים פתוחים: <strong>0 הוא stdin</strong>, הקלט שלו, <strong>1 הוא stdout</strong>, הפלט הרגיל, ו-<strong>2 הוא stderr</strong>, שאליו הולכות השגיאות. ה-pipe, כלומר <code>|</code>, מחבר את ה-stdout של הפקודה הראשונה ל-stdin של הפקודה שאחריה. שאר הסימנים שולחים stream לקובץ. חמש השורות הראשונות מכסות את רוב מה שתצטרך:</p>
<pre>$ cmd &gt; out.txt            # stdout to file (truncate!)
$ cmd &gt;&gt; out.txt           # append
$ cmd 2&gt; err.txt           # only stderr
$ cmd &gt; all.log 2&gt;&amp;1       # both: stdout to file, THEN stderr to where stdout points
$ cmd &amp;&gt; all.log           # bash shorthand for the same</pre>
<p>חץ אחד מחליף את תוכן הקובץ, שני חצים מוסיפים לסופו. השורה שצריך להבין היא הרביעית, כי <strong>הסדר חשוב</strong>. קרא את <code>2&gt;&amp;1</code> בתור "תעשה את 2 עותק של 1, <em>כמו שהוא ברגע זה</em>". בפקודה <code>cmd &gt; all.log 2&gt;&amp;1</code> ה-stdout כבר מצביע על הקובץ, ולכן ה-stderr הולך אחריו. בסדר ההפוך, <code>2&gt;&amp;1 &gt; file</code>, ה-stderr נשלח ל<em>טרמינל</em>, כי לשם ה-stdout הצביע באותו רגע.</p>
<p>השאר הם צירופים שתפגוש ב-cron jobs ובסקריפטים של deploy:</p>
<pre>$ cmd &gt; /dev/null 2&gt;&amp;1     # silence everything (cron classic)
$ cmd 2&gt;&amp;1 | grep -i warn  # pipe stderr too
$ ./deploy.sh | tee deploy.log   # see it AND save it
$ echo "10.0.0.5 db" | sudo tee -a /etc/hosts</pre>
<p>הנתיב <code>/dev/null</code> הוא החור השחור שזורק הכול. <code>tee</code> מפצל את הזרימה, כך שאתה גם רואה את הפלט וגם שומר אותו. השורה האחרונה מראה שימוש יפה בו: <code>&gt;&gt;</code> רגיל היה מתבצע על ידי ה-shell שלך, בלי ההרשאות של root, ואילו <code>sudo tee -a</code> כותב כ-root.</p>
<blockquote>⚠️ טיפ לפרודקשן: <code>&gt; file</code> מרוקן את הקובץ עוד לפני שהפקודה מתחילה. לכן <code>sort file &gt; file</code> משאיר אותך עם קובץ ריק. כתוב לקובץ זמני ואז העבר אותו עם <code>mv</code>, או השתמש ב-<code>sponge</code> מתוך moreutils.</blockquote>
<p>עכשיו, כשדברים יכולים לזרום, בוא נעמיד כמה עובדים לאורך הפס.</p>`
      }
    },
    {
      h: { en: "Small tools that cut, count and replace", he: "כלים קטנים שחותכים, סופרים ומחליפים" },
      body: {
        en: `<p>Each of the next tools does one thing, and that's exactly why they combine so well. The first group picks fields, sorts and counts:</p>
<pre>$ cut -d: -f1,7 /etc/passwd | head -2       # fields 1 and 7, ':' delimiter
root:/bin/bash
daemon:/usr/sbin/nologin
$ sort -t, -k3 -nr data.csv | head           # by 3rd CSV column, numeric, descending
$ sort | uniq -c | sort -rn                  # THE frequency-count idiom
$ wc -l access.log                           # count lines
2381120 access.log</pre>
<p><code>cut</code> takes columns: here fields 1 and 7, separated by a colon. <code>sort -t, -k3 -nr</code> sorts by the third column, as numbers, from the largest down. The fourth command, <code>sort | uniq -c | sort -rn</code>, is <strong>the</strong> frequency-count idiom, and it's worth learning by heart. It answers every question of the form "which value appears the most?".</p>
<p>Why sort twice? Because <code>uniq</code> only merges <em>adjacent</em> duplicates. The first <code>sort</code> brings equal lines together, <code>uniq -c</code> counts them, and the second sort ranks the counts. Forget the first one, and you get wrong numbers without any error. By the way, <code>sort -h</code> understands human sizes such as <code>2K 1M 3G</code>.</p>
<p>The second group changes text rather than counting it:</p>
<pre>$ tr 'a-z' 'A-Z' &lt; names.txt                 # translate chars
$ tr -s ' ' &lt; ps.txt                         # squeeze repeated spaces (great before cut)
$ sed 's/http:/https:/g' urls.txt            # substitute, print result
$ sed -i.bak 's/^max_connections.*/max_connections = 500/' /etc/app.conf
$ sed -n '100,120p' big.log                  # print only lines 100-120
$ sed '/^#/d; /^$/d' nginx.conf              # strip comments and blank lines</pre>
<p><code>tr</code> works on single characters. <code>sed</code> works on whole lines: it replaces text, prints a range of lines, or drops the ones you don't want. By default it only prints the result. <code>sed -i</code> changes the file itself, so prefer <code>-i.bak</code>, which keeps a backup. On macOS, <code>-i ''</code> is required, a classic trap when a script moves between machines.</p>
<p>What do you do when the data isn't separated so neatly?</p>`,
        he: `<p>כל אחד מהכלים הבאים עושה דבר אחד, ובדיוק בגלל זה הם מתחברים כל כך טוב. הקבוצה הראשונה בוחרת שדות, ממיינת וסופרת:</p>
<pre>$ cut -d: -f1,7 /etc/passwd | head -2       # fields 1 and 7, ':' delimiter
root:/bin/bash
daemon:/usr/sbin/nologin
$ sort -t, -k3 -nr data.csv | head           # by 3rd CSV column, numeric, descending
$ sort | uniq -c | sort -rn                  # THE frequency-count idiom
$ wc -l access.log                           # count lines
2381120 access.log</pre>
<p>הפקודה <code>cut</code> לוקחת עמודות: כאן שדות 1 ו-7, עם נקודתיים כמפריד. <code>sort -t, -k3 -nr</code> ממיין לפי העמודה השלישית, כמספרים, מהגדול לקטן. הפקודה הרביעית, <code>sort | uniq -c | sort -rn</code>, היא <strong>התבנית</strong> לספירת שכיחות, ושווה לזכור אותה בעל פה. היא עונה על כל שאלה מהסוג "איזה ערך מופיע הכי הרבה?".</p>
<p>למה למיין פעמיים? כי <code>uniq</code> מאחד רק כפילויות <em>צמודות</em>. ה-<code>sort</code> הראשון מקרב שורות זהות זו לזו, <code>uniq -c</code> סופר אותן, והמיון השני מדרג את הספירות. אם שוכחים את הראשון, מקבלים מספרים שגויים בלי שום שגיאה. אגב, <code>sort -h</code> מבין גדלים קריאים כמו <code>2K 1M 3G</code>.</p>
<p>הקבוצה השנייה משנה טקסט במקום לספור אותו:</p>
<pre>$ tr 'a-z' 'A-Z' &lt; names.txt                 # translate chars
$ tr -s ' ' &lt; ps.txt                         # squeeze repeated spaces (great before cut)
$ sed 's/http:/https:/g' urls.txt            # substitute, print result
$ sed -i.bak 's/^max_connections.*/max_connections = 500/' /etc/app.conf
$ sed -n '100,120p' big.log                  # print only lines 100-120
$ sed '/^#/d; /^$/d' nginx.conf              # strip comments and blank lines</pre>
<p>הפקודה <code>tr</code> עובדת על תווים בודדים. <code>sed</code> עובד על שורות שלמות: מחליף טקסט, מדפיס טווח של שורות, או מסיר את אלה שלא צריך. כברירת מחדל הוא רק מדפיס את התוצאה. <code>sed -i</code> משנה את הקובץ עצמו, ולכן עדיף <code>-i.bak</code>, ששומר גיבוי. ב-macOS חייבים לכתוב <code>-i ''</code>, מלכודת קלאסית כשסקריפט עובר ממכונה למכונה.</p>
<p>ומה עושים כשהנתונים לא מופרדים כל כך יפה?</p>`
      }
    },
    {
      h: { en: "When cut isn't enough: awk, xargs and jq", he: "כש-cut לא מספיק: awk, xargs ו-jq" },
      body: {
        en: `<p><strong>awk</strong> splits every line on whitespace and gives the pieces names: <code>$1, $2, ... $NF</code>, where the last one is the last field. Then it runs <code>pattern { action }</code>, meaning "for lines that match this, do that". It's a whole language, but 90% of its use looks like these lines:</p>
<pre>$ awk '{print $1}' access.log                         # 1st column (client IP)
$ awk '$9 &gt;= 500' access.log                          # filter: status &gt;= 500
$ awk '{sum += $10} END {print sum/1024/1024 " MB"}' access.log
18342.7 MB
$ awk -F: '$3 &gt;= 1000 {print $1}' /etc/passwd         # human users
$ awk '{c[$9]++} END {for (s in c) print s, c[s]}' access.log</pre>
<p>The first prints a column and the second filters rows by a value. The third adds up a column and prints the total at the <code>END</code>, about 18 GB here. The fourth uses <code>-F:</code> to split on a colon, and the last one counts how many times each status appears, without sorting anything.</p>
<p><strong>xargs</strong> solves another problem: some commands don't read stdin, they want arguments. It takes lines and turns them into arguments:</p>
<pre>$ cat hosts.txt | xargs -P10 -I{} ssh {} uptime
$ find . -name "*.log" -print0 | xargs -0 gzip</pre>
<p>In the first line, <code>-I{}</code> marks where the host name goes, and <code>-P10</code> runs ten at a time (<code>-P8</code> would run eight, and <code>-n1</code> passes one argument per call). In the second, <code>-0</code> works together with <code>find -print0</code>, so that file names with spaces survive the trip.</p>
<p>Finally, modern tools often speak JSON, where lines and columns mean very little. For that there's <strong>jq</strong>, which is awk for JSON:</p>
<pre>$ kubectl get pods -o json | jq -r '.items[] | select(.status.phase!="Running") | .metadata.name'
$ jq -r 'select(.level=="error") | [.ts, .msg] | @tsv' app.json.log
$ curl -s api/health | jq '.checks | keys'</pre>
<p>The first line, for example, lists the pods that aren't running. That's the whole toolbox. Time to answer the question from the chat.</p>`,
        he: `<p><strong>awk</strong> מפצל כל שורה לפי רווחים ונותן לחתיכות שמות: <code>$1, $2, ... $NF</code>, כשהאחרון הוא השדה האחרון. אחר כך הוא מריץ <code>pattern { action }</code>, כלומר "לשורות שמתאימות לזה, תעשה את זה". זו שפה שלמה, אבל 90% מהשימוש בה נראה כמו השורות האלה:</p>
<pre>$ awk '{print $1}' access.log                         # 1st column (client IP)
$ awk '$9 &gt;= 500' access.log                          # filter: status &gt;= 500
$ awk '{sum += $10} END {print sum/1024/1024 " MB"}' access.log
18342.7 MB
$ awk -F: '$3 &gt;= 1000 {print $1}' /etc/passwd         # human users
$ awk '{c[$9]++} END {for (s in c) print s, c[s]}' access.log</pre>
<p>הראשונה מדפיסה עמודה, והשנייה מסננת שורות לפי ערך. השלישית מסכמת עמודה ומדפיסה את הסכום בסוף, ב-<code>END</code>, כאן בערך 18 GB. הרביעית משתמשת ב-<code>-F:</code> כדי לפצל לפי נקודתיים, והאחרונה סופרת כמה פעמים כל status מופיע, בלי למיין כלום.</p>
<p><strong>xargs</strong> פותר בעיה אחרת: יש פקודות שלא קוראות מ-stdin אלא רוצות ארגומנטים. הוא לוקח שורות והופך אותן לארגומנטים:</p>
<pre>$ cat hosts.txt | xargs -P10 -I{} ssh {} uptime
$ find . -name "*.log" -print0 | xargs -0 gzip</pre>
<p>בשורה הראשונה <code>-I{}</code> מסמן לאן נכנס שם השרת, ו-<code>-P10</code> מריץ עשרה במקביל (<code>-P8</code> היה מריץ שמונה, ו-<code>-n1</code> מעביר ארגומנט אחד לכל קריאה). בשנייה, <code>-0</code> עובד יחד עם <code>find -print0</code>, כדי ששמות קבצים עם רווחים ישרדו את הדרך.</p>
<p>ולבסוף, כלים מודרניים מדברים הרבה פעמים JSON, ושם לשורות ולעמודות אין כמעט משמעות. בשביל זה יש את <strong>jq</strong>, שהוא awk ל-JSON:</p>
<pre>$ kubectl get pods -o json | jq -r '.items[] | select(.status.phase!="Running") | .metadata.name'
$ jq -r 'select(.level=="error") | [.ts, .msg] | @tsv' app.json.log
$ curl -s api/health | jq '.checks | keys'</pre>
<p>השורה הראשונה, למשל, מציגה את ה-pods שלא רצים. זה כל ארגז הכלים. הגיע הזמן לענות על השאלה מהצ'אט.</p>`
      }
    },
    {
      h: { en: "Attack or newsletter? Asking the access log", he: "מתקפה או ניוזלטר? שואלים את ה-access log" },
      body: {
        en: `<p>nginx's "combined" log format has one request per line, and by awk's count the interesting fields are <code>$1</code> the IP, <code>$4</code> the time (it looks like <code>[12/Nov/2026:14:03:22</code>), <code>$7</code> the path, <code>$9</code> the status and <code>$10</code> the size in bytes. So who is calling us?</p>
<pre>$ awk '{print $1}' access.log | sort | uniq -c | sort -rn | head -10   # top 10 IPs
  48211 203.0.113.77
   9120 198.51.100.4
   ...</pre>
<p>Read the line as a sentence: take the IP from each line, bring equal ones together, count them, rank them, show ten. One address made 48,211 requests, five times as many as the next one. A newsletter brings many people with a few requests each. This looks like one very busy client.</p>
<p>The next question is always "since when?". Here we cut the time down to the minute and count the 5xx errors in each one:</p>
<pre>$ awk '$9 ~ /^5/ {print substr($4, 2, 17)}' access.log | uniq -c | tail -5   # 5xx per minute
     3 12/Nov/2026:14:01
     4 12/Nov/2026:14:02
   912 12/Nov/2026:14:03     &lt;-- incident starts here</pre>
<p>From 4 errors a minute to 912. That's the minute to compare with your deploys and alerts. Notice that there's no <code>sort</code> before <code>uniq</code> this time: a log is already written in time order, so equal minutes are adjacent anyway.</p>
<p>Three more lines complete the picture: how much data we served, which endpoints are the hottest, and a live stream of errors to leave open while you work on the fix:</p>
<pre>$ awk '{s += $10} END {printf "%.1f GB\\n", s/1e9}' access.log           # total bytes served
$ awk '{print $7}' access.log | cut -d'?' -f1 | sort | uniq -c | sort -rn | head   # hottest endpoints
$ tail -F access.log | awk '$9 &gt;= 500 {print $9, $7}'                  # live 5xx stream</pre>
<blockquote>💡 Real world: during an incident, the top-IPs line answers "are we being scraped, or is this real traffic?" in 3 seconds, long before the dashboard finishes loading.</blockquote>
<p>So you can answer the chat, and with a number. What's worth remembering isn't the exact line but the way it's built: find, cut, sort, count, rank. Build it one stage at a time, look at the output after each <code>|</code>, and add the next. When a line like this becomes something you run every week, it's time to turn it into a script, and that's the subject of <a href="#/lesson/linux-bash-scripting">bash scripting</a>. For logs from many servers at once, see <a href="#/lesson/obs-logs">logs in observability</a>.</p>`,
        he: `<p>בפורמט "combined" של nginx יש בקשה אחת בכל שורה, ולפי הספירה של awk השדות המעניינים הם <code>$1</code> ה-IP, <code>$4</code> הזמן (הוא נראה כך: <code>[12/Nov/2026:14:03:22</code>), <code>$7</code> ה-path, <code>$9</code> ה-status ו-<code>$10</code> הגודל ב-bytes. אז מי פונה אלינו?</p>
<pre>$ awk '{print $1}' access.log | sort | uniq -c | sort -rn | head -10   # top 10 IPs
  48211 203.0.113.77
   9120 198.51.100.4
   ...</pre>
<p>קרא את השורה כמו משפט: קח את ה-IP מכל שורה, קרב זהים זה לזה, ספור אותם, דרג, והצג עשרה. כתובת אחת שלחה 48,211 בקשות, פי חמישה מהבאה אחריה. ניוזלטר מביא הרבה אנשים עם מעט בקשות לכל אחד. זה נראה כמו client אחד עסוק מאוד.</p>
<p>השאלה הבאה היא תמיד "ממתי?". כאן אנחנו מקצרים את הזמן לרמת הדקה וסופרים את שגיאות ה-5xx בכל דקה:</p>
<pre>$ awk '$9 ~ /^5/ {print substr($4, 2, 17)}' access.log | uniq -c | tail -5   # 5xx per minute
     3 12/Nov/2026:14:01
     4 12/Nov/2026:14:02
   912 12/Nov/2026:14:03     &lt;-- incident starts here</pre>
<p>מ-4 שגיאות בדקה ל-912. זו הדקה שמשווים ל-deploys ול-alerts. שים לב שהפעם אין <code>sort</code> לפני <code>uniq</code>: לוג נכתב ממילא לפי סדר הזמן, ולכן דקות זהות כבר צמודות.</p>
<p>עוד שלוש שורות משלימות את התמונה: כמה נתונים הגשנו, אילו endpoints הכי חמים, וזרם חי של שגיאות להשאיר פתוח בזמן שעובדים על התיקון:</p>
<pre>$ awk '{s += $10} END {printf "%.1f GB\\n", s/1e9}' access.log           # total bytes served
$ awk '{print $7}' access.log | cut -d'?' -f1 | sort | uniq -c | sort -rn | head   # hottest endpoints
$ tail -F access.log | awk '$9 &gt;= 500 {print $9, $7}'                  # live 5xx stream</pre>
<blockquote>💡 מהשטח: באמצע תקלה, השורה של top IPs עונה על "סורקים אותנו, או שזו תנועה אמיתית?" תוך 3 שניות, הרבה לפני שהדשבורד מסיים להיטען.</blockquote>
<p>אז אתה יכול לענות בצ'אט, ועם מספר. מה ששווה לזכור הוא לא השורה המדויקת אלא הדרך שבה היא בנויה: מוצאים, חותכים, ממיינים, סופרים, מדרגים. בנה אותה שלב אחר שלב, הסתכל על הפלט אחרי כל <code>|</code>, והוסף את הבא. כששורה כזו הופכת למשהו שאתה מריץ כל שבוע, הגיע הזמן להפוך אותה לסקריפט, וזה הנושא של <a href="#/lesson/linux-bash-scripting">השיעור על bash</a>. ללוגים מהרבה שרתים בבת אחת, המשך אל <a href="#/lesson/obs-logs">לוגים ב-observability</a>.</p>`
      }
    }
  ],
  diagram: "access.log ─▶ awk '{print $1}' ─▶ sort ─▶ uniq -c ─▶ sort -rn ─▶ head -10\n   (2GB)        (IPs only)       (group)   (count)    (rank)      (top 10)\n\nfd 0 stdin ──▶ [ process ] ──▶ fd 1 stdout ──▶ | next cmd / > file\n                    └────────▶ fd 2 stderr ──▶ terminal (unless 2>&1)",
  handsOn: [
    { cmd: "awk '{print $1}' /var/log/nginx/access.log | sort | uniq -c | sort -rn | head -10", what: { en: "Top 10 client IPs by request count — the #1 incident one-liner.", he: "10 ה-IPs עם הכי הרבה בקשות — ה-one-liner מספר 1 בתקלות." } },
    { cmd: "awk '$9 ~ /^5/ {print substr($4,2,17)}' /var/log/nginx/access.log | uniq -c", what: { en: "Count 5xx responses per minute to see exactly when an incident started.", he: "סופר תשובות 5xx לכל דקה כדי לראות בדיוק מתי התקלה התחילה." } },
    { cmd: "awk '{s+=$10} END {printf \"%.2f GB\\n\", s/1e9}' /var/log/nginx/access.log", what: { en: "Sum the response-size column to get total bytes served.", he: "סוכם את עמודת גודל התשובה — כמה bytes הוגשו בסך הכל." } },
    { cmd: "grep -rn --include='*.yaml' 'image:' .", what: { en: "Recursively find every image: line in YAML files, with file and line number.", he: "מוצא רקורסיבית כל שורת image: בקבצי YAML, עם שם קובץ ומספר שורה." } },
    { cmd: "grep -B 3 -A 15 'Exception' app.log | less", what: { en: "Show each exception with 3 lines of context before and the stack trace after.", he: "מציג כל exception עם 3 שורות הקשר לפני וה-stack trace אחרי." } },
    { cmd: "tail -F /var/log/nginx/access.log | grep --line-buffered ' 50[0-9] '", what: { en: "Live-follow a log (surviving rotation) and show only 5xx lines as they arrive.", he: "עוקב בלייב אחרי לוג (שורד rotation) ומציג רק שורות 5xx כשהן מגיעות." } },
    { cmd: "sed -i.bak 's/^\\(worker_connections\\).*/\\1 4096;/' /etc/nginx/nginx.conf", what: { en: "In-place edit of a config value, keeping nginx.conf.bak as a backup.", he: "עריכה במקום של ערך בקונפיג, עם nginx.conf.bak כגיבוי." } },
    { cmd: "kubectl get pods -A -o json | jq -r '.items[] | select(.status.phase!=\"Running\") | \"\\(.metadata.namespace)/\\(.metadata.name)\"'", what: { en: "List every pod that isn't Running, as namespace/name, using jq.", he: "מציג כל pod שלא במצב Running, בפורמט namespace/name, עם jq." } },
    { cmd: "./deploy.sh 2>&1 | tee deploy-$(date +%s).log", what: { en: "Run a script, see stdout+stderr live and save everything to a timestamped log.", he: "מריץ סקריפט, רואה stdout+stderr בלייב ושומר הכל ללוג עם timestamp." } },
    { cmd: "find . -name '*.log' -mtime +3 -print0 | xargs -0 -P4 gzip", what: { en: "Compress logs older than 3 days, 4 in parallel, safe for filenames with spaces.", he: "דוחס לוגים ישנים מ-3 ימים, 4 במקביל, בטוח לשמות קבצים עם רווחים." } }
  ],
  mnemonic: {
    en: "\"Grep finds it, Cut/Awk slices it, Sort lines it up, Uniq counts it, Head shows the winners\" — G-C-S-U-H: 'Good Coders Sort Until Happy'. And for redirects: '2>&1 goes LAST'.",
    he: "\"grep מוצא, awk חותך, sort מסדר, uniq סופר, head מכריז על המנצחים\". ולגבי redirect: '2>&1 תמיד בסוף' — קודם אומרים לאן stdout הולך, ואז ש-stderr ילך אחריו."
  },
  pitfalls: [
    { en: "uniq without sort first only merges adjacent duplicates — your counts will be silently wrong.", he: "uniq בלי sort לפני מאחד רק כפילויות צמודות — הספירה תהיה שגויה בשקט." },
    { en: "cmd 2>&1 > file vs cmd > file 2>&1: only the second captures stderr in the file.", he: "cmd 2>&1 > file לעומת cmd > file 2>&1: רק השני תופס את stderr בקובץ." },
    { en: "tail -f on a log that gets rotated keeps following the old file forever; use tail -F.", he: "tail -f על לוג שעובר rotation ממשיך לעקוב אחרי הקובץ הישן לנצח; תשתמש ב-tail -F." },
    { en: "grep in a live pipeline buffers output; add --line-buffered (and stdbuf -oL for other tools) or you'll see nothing for minutes.", he: "grep בתוך pipeline חי עושה buffering; תוסיף --line-buffered (ו-stdbuf -oL לכלים אחרים) אחרת לא תראה כלום דקות שלמות." }
  ],
  interview: [
    { q: { en: "Find the top 10 IPs hitting a server from its nginx access log.", he: "מצא את 10 ה-IPs שהכי פונים לשרת מתוך ה-access log של nginx." },
      a: { en: "awk '{print $1}' access.log | sort | uniq -c | sort -rn | head -10. awk extracts the IP column, sort groups identical IPs, uniq -c counts them, sort -rn orders by count descending, head keeps the top 10. On huge files, awk '{c[$1]++} END {for (i in c) print c[i], i}' | sort -rn | head avoids sorting every line.", he: "awk '{print $1}' access.log | sort | uniq -c | sort -rn | head -10. awk שולף את עמודת ה-IP, sort מקבץ IPs זהים, uniq -c סופר, sort -rn מסדר לפי ספירה בסדר יורד, ו-head משאיר 10. בקבצים ענקיים, awk '{c[$1]++} END {for (i in c) print c[i], i}' | sort -rn | head חוסך למיין כל שורה." } },
    { q: { en: "What does 2>&1 do and why does its position matter?", he: "מה 2>&1 עושה ולמה המיקום שלו חשוב?" },
      a: { en: "It duplicates file descriptor 2 (stderr) onto whatever fd 1 (stdout) points to at that moment. Redirections are processed left to right, so > file 2>&1 sends both to the file, while 2>&1 > file points stderr at the terminal and only then moves stdout to the file.", he: "הוא משכפל את file descriptor 2 (stderr) למה ש-fd 1 (stdout) מצביע עליו באותו רגע. ה-redirects מעובדים משמאל לימין, אז > file 2>&1 שולח את שניהם לקובץ, ואילו 2>&1 > file מכוון את stderr לטרמינל ורק אז מעביר את stdout לקובץ." } },
    { q: { en: "When would you use awk over cut?", he: "מתי תעדיף awk על cut?" },
      a: { en: "cut needs a single-character delimiter and can't handle runs of spaces; awk splits on any whitespace by default, can filter rows ($9 >= 500), do math (sums, averages), aggregate with associative arrays and format output. cut is fine for clean delimited data like /etc/passwd or CSV.", he: "cut צריך delimiter של תו אחד ולא מתמודד עם רצף רווחים; awk מפצל לפי כל whitespace כברירת מחדל, יכול לסנן שורות ($9 >= 500), לעשות חשבון (סכומים, ממוצעים), לצבור עם מערכים אסוציאטיביים ולעצב פלט. cut מספיק לדאטה מסודר עם delimiter כמו /etc/passwd או CSV." } }
  ],
  quiz: [
    { q: { en: "Which pipeline correctly counts occurrences of each status code (field 9)?", he: "איזה pipeline סופר נכון את המופעים של כל status code (שדה 9)?" },
      options: [ { en: "awk '{print $9}' log | uniq -c", he: "awk '{print $9}' log | uniq -c" }, { en: "awk '{print $9}' log | sort | uniq -c", he: "awk '{print $9}' log | sort | uniq -c" }, { en: "cut -f9 log | wc -l", he: "cut -f9 log | wc -l" }, { en: "grep -c '$9' log", he: "grep -c '$9' log" } ],
      answer: 1, explain: { en: "uniq only merges adjacent duplicates, so sort first. cut -f9 uses TAB by default and wc -l just counts lines.", he: "uniq מאחד רק כפילויות צמודות, אז קודם sort. cut -f9 משתמש ב-TAB כברירת מחדל ו-wc -l רק סופר שורות." } },
    { q: { en: "You want both stdout and stderr of a cron job discarded. Which is correct?", he: "אתה רוצה לזרוק גם stdout וגם stderr של cron job. מה נכון?" },
      options: [ { en: "job 2>&1 > /dev/null", he: "job 2>&1 > /dev/null" }, { en: "job > /dev/null 2>&1", he: "job > /dev/null 2>&1" }, { en: "job | /dev/null", he: "job | /dev/null" }, { en: "job 1>2 /dev/null", he: "job 1>2 /dev/null" } ],
      answer: 1, explain: { en: "First point stdout at /dev/null, then make stderr a copy of it. The first option leaves stderr on the original stdout (cron mail).", he: "קודם מכוונים את stdout ל-/dev/null, ואז עושים את stderr עותק שלו. האופציה הראשונה משאירה את stderr על ה-stdout המקורי (מייל מ-cron)." } },
    { q: { en: "What does grep -v healthcheck access.log do?", he: "מה grep -v healthcheck access.log עושה?" },
      options: [ { en: "Shows verbose matches for healthcheck", he: "מציג התאמות מפורטות ל-healthcheck" }, { en: "Prints lines that do NOT contain 'healthcheck'", he: "מדפיס שורות שלא מכילות 'healthcheck'" }, { en: "Prints grep's version", he: "מדפיס את הגרסה של grep" }, { en: "Counts healthcheck lines", he: "סופר שורות healthcheck" } ],
      answer: 1, explain: { en: "-v inverts the match — the go-to way to strip noise from logs.", he: "-v הופך את ההתאמה — הדרך הקלאסית לנקות רעש מלוגים." } },
    { q: { en: "After 'sort data.txt > data.txt', what's in data.txt?", he: "אחרי 'sort data.txt > data.txt', מה יש ב-data.txt?" },
      options: [ { en: "The sorted data", he: "הדאטה ממוין" }, { en: "Nothing — the shell truncated it before sort read it", he: "כלום — ה-shell רוקן אותו לפני ש-sort קרא" }, { en: "The original data unchanged", he: "הדאטה המקורי בלי שינוי" }, { en: "An error is printed and the file is untouched", he: "מודפסת שגיאה והקובץ לא נגעו בו" } ],
      answer: 1, explain: { en: "The shell opens and truncates the output file before running sort. Use sort -o data.txt data.txt or a temp file.", he: "ה-shell פותח ומרוקן את קובץ הפלט לפני שהוא מריץ את sort. תשתמש ב-sort -o data.txt data.txt או בקובץ זמני." } }
  ],
  playground: "terminal",
  related: ["linux-files-navigation", "obs-logs", "linux-bash-scripting", "linux-toolkit"]
});

/* ============================== 4. PROCESSES ============================== */
INFRA.lessons.push({
  id: "linux-processes",
  track: "linux",
  order: 4,
  icon: "⚙️",
  level: 2,
  minutes: 17,
  title: { en: "Processes: ps, kill, signals, jobs, /proc, strace", he: "תהליכים: ps, kill, signals, jobs, /proc, strace" },
  tldr: {
    en: "Find it with ps/pgrep, ask it nicely with SIGTERM, force it with SIGKILL only as a last resort, and when it's misbehaving silently, look inside with /proc, lsof and strace.",
    he: "מוצאים עם ps/pgrep, מבקשים יפה עם SIGTERM, מכריחים עם SIGKILL רק כמוצא אחרון, וכשמשהו מתנהג מוזר בשקט — מציצים פנימה עם /proc, lsof ו-strace."
  },
  intro: {
    en: `<p>You deploy a new version of the API, and it won't start: the port is already in use. The old version was supposed to stop a minute ago, but something is still sitting there, holding port 8080 and not answering anybody. A colleague leans over and says, "just <code>kill -9</code> it".</p><p>That may work, and it may also cost you a corrupted file. Before you pull the plug, it's worth knowing what's running, what it's doing, and how to ask it to leave. By the end of this lesson you'll be able to find any process, stop it properly, and look inside one that seems stuck instead of guessing.</p>`,
    he: `<p>אתה עושה deploy לגרסה חדשה של ה-API, והיא לא עולה: הפורט כבר תפוס. הגרסה הישנה הייתה אמורה להיעצר לפני דקה, אבל משהו עדיין יושב שם, מחזיק את פורט 8080 ולא עונה לאף אחד. קולגה מציץ ואומר: "פשוט תעשה לו <code>kill -9</code>".</p><p>אולי זה יעבוד, ואולי זה יעלה לך בקובץ מושחת. לפני שמנתקים מהחשמל, כדאי לדעת מה רץ, מה הוא עושה, ואיך מבקשים ממנו לצאת. בסוף השיעור תדע למצוא כל תהליך, לעצור אותו כמו שצריך, ולהציץ לתוך תהליך שנראה תקוע במקום לנחש.</p>`
  },
  analogy: {
    en: "Processes are employees. ps is the staff directory. SIGTERM is your manager saying 'please wrap up and go home' — they save their work and close the door. SIGKILL is security physically removing them from the building mid-sentence: fast, but whatever was half-written stays half-written. A zombie is an employee who already left but whose desk nobody cleared because their manager (parent) never signed the exit form.",
    he: "תהליכים הם עובדים. ps זה ספר הטלפונים של החברה. SIGTERM זה המנהל שאומר 'תסגור מה שאתה עושה ולך הביתה' — העובד שומר ונועל את הדלת. SIGKILL זה המאבטח שמוציא אותו מהבניין באמצע משפט: מהיר, אבל כל מה שנכתב חצי נשאר חצי. zombie זה עובד שכבר עזב אבל אף אחד לא פינה לו את השולחן, כי המנהל שלו (ה-parent) אף פעם לא חתם על טופס העזיבה."
  },
  sections: [
    {
      h: { en: "Who is running here?", he: "מי רץ כאן?" },
      body: {
        en: `<p>A process is a program that's running right now, and the kernel gives each one a number, its <strong>PID</strong>. There are two common ways to list them all. The first tells you what each process consumes, and here it's sorted by memory:</p>
<pre>$ ps aux --sort=-%mem | head -4
USER       PID %CPU %MEM    VSZ   RSS TTY  STAT START   TIME COMMAND
app       4121 87.3 41.2 9.1g  3.3g ?    Sl   09:12  91:02 java -Xmx4g -jar api.jar
postgres  1203  4.1 12.0 2.2g  980m ?    Ss   Nov10  40:11 postgres: checkpointer
root       812  0.3  0.4 1.2g   33m ?    Ssl  Nov10   5:40 /usr/bin/containerd</pre>
<p>Our API is at the top, using 41.2% of the memory. The column to read is <strong>RSS</strong>, the RAM it really occupies (3.3g). <strong>VSZ</strong> is virtual memory, and you can mostly ignore it.</p>
<p>The <strong>STAT</strong> column tells you what state the process is in. <code>R</code> is running and <code>S</code> is sleeping, which is normal. <code>T</code> is stopped. <code>Z</code> is a zombie, and we'll get to those. <code>D</code> is the unpleasant one: "uninterruptible", usually stuck waiting for a disk or for NFS, and it can't even be killed.</p>
<p><code>ps aux</code> shows %CPU, %MEM and RSS. Its sibling <code>ps -ef</code> shows <strong>PPID</strong>, the parent's PID, so you can see who started whom. The other lines here look for a process by name:</p>
<pre>$ ps -ef --forest | grep -A3 [n]ginx
root      1501     1  0 Nov10 ?  00:00:00 nginx: master process /usr/sbin/nginx
www-data  1502  1501  0 Nov10 ?  00:02:11  \\_ nginx: worker process
$ pgrep -a -f "api.jar"
4121 java -Xmx4g -jar api.jar
$ ps -o pid,ppid,stat,etime,cmd -p 4121</pre>
<p>Why the odd <code>[n]ginx</code>? Without the brackets, <code>grep</code> would also find its own command line. It's a nice trick, but <code>pgrep -af</code> does the job without it, and it gives us our number: 4121. Now, how do we ask it to leave?</p>`,
        he: `<p>תהליך הוא תוכנה שרצה ברגע זה, וה-kernel נותן לכל אחד מספר, <strong>PID</strong>. יש שתי דרכים נפוצות להציג את כולם. הראשונה מספרת כמה כל תהליך צורך, וכאן היא ממוינת לפי זיכרון:</p>
<pre>$ ps aux --sort=-%mem | head -4
USER       PID %CPU %MEM    VSZ   RSS TTY  STAT START   TIME COMMAND
app       4121 87.3 41.2 9.1g  3.3g ?    Sl   09:12  91:02 java -Xmx4g -jar api.jar
postgres  1203  4.1 12.0 2.2g  980m ?    Ss   Nov10  40:11 postgres: checkpointer
root       812  0.3  0.4 1.2g   33m ?    Ssl  Nov10   5:40 /usr/bin/containerd</pre>
<p>ה-API שלנו בראש, עם 41.2% מהזיכרון. העמודה שקוראים היא <strong>RSS</strong>, ה-RAM שהוא באמת תופס (3.3g). <strong>VSZ</strong> הוא זיכרון וירטואלי, ולרוב אפשר להתעלם ממנו.</p>
<p>העמודה <strong>STAT</strong> אומרת באיזה מצב התהליך. <code>R</code> הוא רץ ו-<code>S</code> הוא ישן, וזה תקין. <code>T</code> הוא עצור. <code>Z</code> הוא zombie, ועוד נגיע אליו. <code>D</code> הוא הלא נעים: uninterruptible, בדרך כלל תקוע בהמתנה לדיסק או ל-NFS, ואי אפשר אפילו להרוג אותו.</p>
<p>הפקודה <code>ps aux</code> מציגה %CPU, %MEM ו-RSS. אחותה <code>ps -ef</code> מציגה <strong>PPID</strong>, ה-PID של ההורה, וכך רואים מי הפעיל את מי. שאר השורות כאן מחפשות תהליך לפי שם:</p>
<pre>$ ps -ef --forest | grep -A3 [n]ginx
root      1501     1  0 Nov10 ?  00:00:00 nginx: master process /usr/sbin/nginx
www-data  1502  1501  0 Nov10 ?  00:02:11  \\_ nginx: worker process
$ pgrep -a -f "api.jar"
4121 java -Xmx4g -jar api.jar
$ ps -o pid,ppid,stat,etime,cmd -p 4121</pre>
<p>למה הכתיב המוזר <code>[n]ginx</code>? בלי הסוגריים, <code>grep</code> היה מוצא גם את שורת הפקודה של עצמו. זה טריק נחמד, אבל <code>pgrep -af</code> עושה את העבודה בלעדיו, והוא נותן לנו את המספר: 4121. עכשיו, איך מבקשים ממנו לצאת?</p>`
      }
    },
    {
      h: { en: "Asking nicely, and what kill -9 really does", he: "לבקש יפה, ומה kill -9 באמת עושה" },
      body: {
        en: `<p>Despite its name, <code>kill</code> doesn't kill. It sends a <strong>signal</strong>, a small message with a number, and what happens next depends on which one you sent. These are the ones you'll use:</p>
<table>
<tr><th>Signal</th><th>#</th><th>Meaning</th></tr>
<tr><td>SIGTERM</td><td>15</td><td>Default of <code>kill</code>. "Please exit." Can be caught: app drains connections, flushes, exits.</td></tr>
<tr><td>SIGKILL</td><td>9</td><td>Kernel removes the process. Can't be caught, no cleanup, no flush.</td></tr>
<tr><td>SIGHUP</td><td>1</td><td>Many daemons (nginx, sshd, haproxy) reload config on HUP.</td></tr>
<tr><td>SIGINT</td><td>2</td><td>Ctrl+C.</td></tr>
<tr><td>SIGSTOP / SIGCONT</td><td>19 / 18</td><td>Freeze / resume (Ctrl+Z sends SIGTSTP).</td></tr>
</table>
<p>The important difference is between the first two. SIGTERM reaches the program, which can finish the requests it's handling, write what's still in memory, and exit. SIGKILL never reaches it. The kernel simply removes the process, wherever it happened to be. So the right order is to ask, wait, check, and only then force:</p>
<pre>$ kill 4121                 # SIGTERM
$ sleep 10; kill -0 4121 &amp;&amp; echo "still alive"
still alive
$ kill -9 4121              # last resort</pre>
<p><code>kill -0</code> sends nothing at all. It only checks that the process exists and that you're allowed to signal it, which makes it a handy "are you still there?". Signals are also good for more than stopping:</p>
<pre>$ kill -HUP $(cat /run/nginx.pid)
$ pkill -f "celery worker"  # by command-line pattern
$ killall -USR1 dd          # dd prints progress on USR1</pre>
<p>The first line makes nginx reload its configuration. The second finds its target by a pattern in the command line, and the third asks <code>dd</code> to print its progress.</p>
<blockquote>⚠️ Production tip: always TERM, wait, and only then KILL. Going straight to <code>-9</code> can leave corrupt files, stale lock and PID files, and data that was never written. Kubernetes does the same thing: it sends SIGTERM, waits for <code>terminationGracePeriodSeconds</code> (30s), and then sends SIGKILL.</blockquote>
<p>So the old API is gone, properly this time. But sometimes the problem is the opposite: a process that dies when you didn't want it to.</p>`,
        he: `<p>למרות השם, <code>kill</code> לא הורג. הוא שולח <strong>signal</strong>, הודעה קטנה עם מספר, ומה שקורה אחר כך תלוי באיזו הודעה שלחת. אלה ההודעות שתשתמש בהן:</p>
<table>
<tr><th>Signal</th><th>#</th><th>משמעות</th></tr>
<tr><td>SIGTERM</td><td>15</td><td>ברירת המחדל של <code>kill</code>. "בבקשה תצא." אפשר לתפוס אותו: האפליקציה מנקזת חיבורים, עושה flush ויוצאת.</td></tr>
<tr><td>SIGKILL</td><td>9</td><td>ה-kernel מעיף את התהליך. אי אפשר לתפוס, אין ניקוי, אין flush.</td></tr>
<tr><td>SIGHUP</td><td>1</td><td>הרבה daemons (nginx, sshd, haproxy) טוענים קונפיג מחדש על HUP.</td></tr>
<tr><td>SIGINT</td><td>2</td><td>Ctrl+C.</td></tr>
<tr><td>SIGSTOP / SIGCONT</td><td>19 / 18</td><td>הקפאה / המשך (Ctrl+Z שולח SIGTSTP).</td></tr>
</table>
<p>ההבדל החשוב הוא בין שתי הראשונות. SIGTERM מגיע לתוכנה, והיא יכולה לסיים את הבקשות שבאמצע, לכתוב את מה שעוד בזיכרון, ולצאת. SIGKILL אף פעם לא מגיע אליה. ה-kernel פשוט מסלק את התהליך, איפה שלא היה. לכן הסדר הנכון הוא לבקש, לחכות, לבדוק, ורק אז להכריח:</p>
<pre>$ kill 4121                 # SIGTERM
$ sleep 10; kill -0 4121 &amp;&amp; echo "still alive"
still alive
$ kill -9 4121              # last resort</pre>
<p>הפקודה <code>kill -0</code> לא שולחת כלום. היא רק בודקת שהתהליך קיים ושמותר לך לשלוח לו signal, וזו דרך נוחה לשאול "אתה עדיין שם?". ו-signals טובים לא רק לעצירה:</p>
<pre>$ kill -HUP $(cat /run/nginx.pid)
$ pkill -f "celery worker"  # by command-line pattern
$ killall -USR1 dd          # dd prints progress on USR1</pre>
<p>השורה הראשונה גורמת ל-nginx לטעון מחדש את הקונפיגורציה. השנייה מוצאת את המטרה לפי תבנית בשורת הפקודה, והשלישית מבקשת מ-<code>dd</code> להדפיס את ההתקדמות שלו.</p>
<blockquote>⚠️ טיפ לפרודקשן: תמיד TERM, לחכות, ורק אז KILL. מי שקופץ ישר ל-<code>-9</code> עלול להישאר עם קבצים מושחתים, עם lock files ו-PID files ישנים, ועם נתונים שלא נכתבו. גם Kubernetes עובד כך: הוא שולח SIGTERM, מחכה <code>terminationGracePeriodSeconds</code> (30 שניות), ואז שולח SIGKILL.</blockquote>
<p>אז ה-API הישן נעלם, והפעם כמו שצריך. אבל לפעמים הבעיה הפוכה: תהליך שמת כשלא רצית.</p>`
      }
    },
    {
      h: { en: "Running things in the background, and keeping them alive", he: "להריץ דברים ברקע, ולהשאיר אותם בחיים" },
      body: {
        en: `<p>You started something long, and now your terminal is busy. You don't have to open another one. Here a job starts in the background with <code>&amp;</code>, and a second one, where we forgot the <code>&amp;</code>, is frozen with Ctrl+Z and sent there afterwards:</p>
<pre>$ ./backup.sh &amp;            # start in background
[1] 22311
$ long_task                  # oops, forgot &amp; → press Ctrl+Z
^Z
[2]+  Stopped    long_task
$ bg %2                      # continue it in the background
$ jobs -l
[1]- 22311 Running   ./backup.sh &amp;
[2]+ 22340 Running   long_task &amp;
$ fg %1                      # bring back to foreground</pre>
<p>The number in square brackets is the job number inside this shell, which is why we write <code>%1</code> and <code>%2</code>. <code>jobs</code> lists them, <code>bg</code> continues one in the background, and <code>fg</code> brings one back.</p>
<p>There's a catch. When your SSH session dies, the shell sends SIGHUP to its jobs, and they die with it. Two commands prevent that. <code>nohup</code> is for when you know in advance, and <code>disown</code> is for a job that's already running:</p>
<pre>$ nohup ./migrate.sh &gt; migrate.log 2&gt;&amp;1 &amp;   # survives logout (ignores SIGHUP)
$ disown -h %2               # detach an already-running job from the shell</pre>
<p>For anything interactive or really long, <code>tmux</code> is a better answer, and we'll meet it in the <a href="#/lesson/linux-ssh-remote">SSH lesson</a>.</p>
<p>A background job can also be a bad neighbour. If a backup slows down the website that shares the machine, lower its priority:</p>
<pre>$ nice -n 19 tar czf /backup/www.tgz /var/www   # lowest CPU priority
$ renice -n 10 -p 4121       # lower priority of a running process
$ ionice -c3 -p 4121         # idle IO class: only touch disk when nobody else wants it</pre>
<p>Niceness goes from -20, the greediest, to 19, the most polite. Only root can go below 0. <code>ionice</code> does the same for the disk.</p>`,
        he: `<p>התחלת משהו ארוך, ועכשיו הטרמינל תפוס. לא חייבים לפתוח עוד אחד. כאן job אחד מתחיל ברקע עם <code>&amp;</code>, ו-job שני, ששכחנו לו את ה-<code>&amp;</code>, מוקפא עם Ctrl+Z ונשלח לרקע אחר כך:</p>
<pre>$ ./backup.sh &amp;            # start in background
[1] 22311
$ long_task                  # oops, forgot &amp; → press Ctrl+Z
^Z
[2]+  Stopped    long_task
$ bg %2                      # continue it in the background
$ jobs -l
[1]- 22311 Running   ./backup.sh &amp;
[2]+ 22340 Running   long_task &amp;
$ fg %1                      # bring back to foreground</pre>
<p>המספר בסוגריים המרובעים הוא מספר ה-job בתוך ה-shell הזה, ולכן כותבים <code>%1</code> ו-<code>%2</code>. הפקודה <code>jobs</code> מציגה את כולם, <code>bg</code> ממשיכה אחד ברקע, ו-<code>fg</code> מחזירה אחד לחזית.</p>
<p>יש כאן מלכוד. כשה-session של SSH מת, ה-shell שולח SIGHUP ל-jobs שלו, והם מתים איתו. שתי פקודות מונעות את זה. <code>nohup</code> מתאימה כשיודעים מראש, ו-<code>disown</code> מתאימה ל-job שכבר רץ:</p>
<pre>$ nohup ./migrate.sh &gt; migrate.log 2&gt;&amp;1 &amp;   # survives logout (ignores SIGHUP)
$ disown -h %2               # detach an already-running job from the shell</pre>
<p>לכל דבר אינטראקטיבי או ארוך באמת, <code>tmux</code> היא תשובה טובה יותר, ונכיר אותה ב<a href="#/lesson/linux-ssh-remote">שיעור על SSH</a>.</p>
<p>תהליך ברקע יכול להיות גם שכן רע. אם גיבוי מאט את האתר שרץ על אותה מכונה, מורידים לו את העדיפות:</p>
<pre>$ nice -n 19 tar czf /backup/www.tgz /var/www   # lowest CPU priority
$ renice -n 10 -p 4121       # lower priority of a running process
$ ionice -c3 -p 4121         # idle IO class: only touch disk when nobody else wants it</pre>
<p>ה-niceness נע בין -20, החמדן ביותר, ל-19, המנומס ביותר. רק root יכול לרדת מתחת ל-0. הפקודה <code>ionice</code> עושה את אותו דבר לדיסק.</p>`
      }
    },
    {
      h: { en: "How a process ends: zombies, orphans and exit codes", he: "איך תהליך נגמר: zombies, orphans ו-exit codes" },
      body: {
        en: `<p>A process that has finished doesn't disappear at once. It leaves behind an exit code, and waits for its parent to call <code>wait()</code> and read it. Until that happens it's a <strong>zombie</strong>, marked <code>Z</code> or <code>&lt;defunct&gt;</code>. This is how you find them, along with their parent:</p>
<pre>$ ps -eo pid,ppid,stat,cmd | awk '$3 ~ /Z/'
 9911  4121 Z    [python] &lt;defunct&gt;
$ ps -o pid,cmd -p 4121       # meet the negligent parent</pre>
<p>A zombie uses no CPU and no memory, only a slot in the PID table, so one or two are nothing to worry about. Thousands mean that the parent has a bug and never collects its children. You can't kill a zombie, because it's already dead. You fix or kill the <em>parent</em>.</p>
<p>The opposite case is an <strong>orphan</strong>: a live process whose parent has died. PID 1, normally systemd, adopts it and collects it properly when it ends. In a container your application often <em>is</em> PID 1, and it was never written to collect anybody. That's why <code>tini</code> and <code>docker run --init</code> exist.</p>
<p>And the exit code itself? <code>0</code> means success, and anything else is a failure. The shell keeps the last one in <code>$?</code>:</p>
<pre>$ grep -q root /etc/passwd; echo $?
0
$ ls /nope; echo $?
2
$ kill -9 $!; wait $!; echo $?
137        # 128 + 9 → killed by SIGKILL (hello, OOMKilled!)</pre>
<p>The last number is worth remembering. A process killed by a signal reports 128 plus the signal's number, so 137 is 128+9: somebody sent SIGKILL. In containers, that somebody is very often the kernel itself, because the memory ran out.</p>`,
        he: `<p>תהליך שסיים לא נעלם מיד. הוא משאיר אחריו exit code, ומחכה שההורה שלו יקרא ל-<code>wait()</code> ויקבל אותו. עד שזה קורה הוא <strong>zombie</strong>, ומסומן ב-<code>Z</code> או ב-<code>&lt;defunct&gt;</code>. כך מוצאים אותם, יחד עם ההורה שלהם:</p>
<pre>$ ps -eo pid,ppid,stat,cmd | awk '$3 ~ /Z/'
 9911  4121 Z    [python] &lt;defunct&gt;
$ ps -o pid,cmd -p 4121       # meet the negligent parent</pre>
<p>zombie לא צורך CPU ולא זיכרון, רק תופס מקום בטבלת ה-PIDs, ולכן אחד או שניים הם לא סיבה לדאגה. אלפים כאלה אומרים שיש בהורה באג, והוא אף פעם לא אוסף את הילדים שלו. אי אפשר להרוג zombie, כי הוא כבר מת. מתקנים או הורגים את ה<em>הורה</em>.</p>
<p>המקרה ההפוך הוא <strong>orphan</strong>: תהליך חי שההורה שלו מת. PID 1, בדרך כלל systemd, מאמץ אותו ואוסף אותו כמו שצריך כשהוא נגמר. בקונטיינר האפליקציה שלך היא לרוב <em>בעצמה</em> PID 1, ואף אחד לא כתב אותה כדי לאסוף תהליכים. בגלל זה קיימים <code>tini</code> ו-<code>docker run --init</code>.</p>
<p>ומה עם ה-exit code עצמו? <code>0</code> פירושו הצלחה, וכל דבר אחר הוא כישלון. ה-shell שומר את האחרון ב-<code>$?</code>:</p>
<pre>$ grep -q root /etc/passwd; echo $?
0
$ ls /nope; echo $?
2
$ kill -9 $!; wait $!; echo $?
137        # 128 + 9 → killed by SIGKILL (hello, OOMKilled!)</pre>
<p>את המספר האחרון שווה לזכור. תהליך שנהרג מ-signal מדווח 128 ועוד מספר ה-signal, ולכן 137 הוא 128+9: מישהו שלח SIGKILL. בקונטיינרים המישהו הזה הוא הרבה פעמים ה-kernel עצמו, כי נגמר הזיכרון.</p>`
      }
    },
    {
      h: { en: "\"It's stuck\": looking inside a live process", he: "\"זה תקוע\": להציץ לתוך תהליך חי" },
      body: {
        en: `<p>Let's return to the process that held port 8080 and didn't answer. Before killing it, we could have asked what it was doing. The kernel tells you a surprising amount through <code>/proc/PID</code>, no tools required:</p>
<pre>$ cat /proc/4121/status | grep -E "State|VmRSS|Threads"
State:  S (sleeping)
VmRSS:  3401224 kB
Threads:        212
$ tr '\\0' '\\n' &lt; /proc/4121/environ | grep DB_
DB_HOST=db-prod.internal
$ ls -l /proc/4121/cwd
lrwxrwxrwx 1 app app 0 Nov 12 14:10 /proc/4121/cwd -&gt; /opt/api
$ ls /proc/4121/fd | wc -l
1021                          # close to ulimit -n 1024? → "Too many open files"</pre>
<p>We see that it's sleeping, that it has 212 threads, which database it talks to and where it runs from. The last number is the suspicious one: 1021 open files, when the usual limit is 1024. This process is about to fail with "Too many open files".</p>
<p>Next, <code>lsof</code> translates open files into names, and answers the question from the beginning: who is holding port 8080? And when even that doesn't explain it, <code>strace</code> shows every request the process makes to the kernel:</p>
<pre>$ lsof -p 4121 | grep -E "REG|IPv4" | head
$ lsof -i :8080               # who is listening/connected on port 8080
$ strace -f -p 4121 -e trace=network,openat -s 200
connect(87, {sa_family=AF_INET, sin_port=htons(5432), sin_addr=inet_addr("10.0.3.12")}, 16) = -1 ETIMEDOUT
$ strace -c -p 4121           # Ctrl+C after 10s → syscall summary</pre>
<p>There's our answer. The process isn't hung at all. It's trying to reach the database at 10.0.3.12, and nobody replies: <code>connect(...) = -1 ETIMEDOUT</code>. A process that looks stuck for 30 seconds is very often simply waiting for the network, and killing it would have fixed nothing.</p>
<blockquote>💡 Real world: strace is expensive and can slow a process down 10x or more. In production, use it briefly and filter with <code>-e</code>. For long investigations, prefer <code>perf</code> or eBPF tools.</blockquote>
<p>So the next time someone says "just <code>kill -9</code> it", you have a better order: find it, look inside, ask with SIGTERM, wait, and only then force. From here, go on to <a href="#/lesson/linux-systemd-logs">systemd and logs</a>, where something else does the starting and stopping for you. And if the trail leads to the network, as it did here, continue to <a href="#/lesson/linux-networking-commands">networking commands</a>.</p>`,
        he: `<p>נחזור לתהליך שהחזיק את פורט 8080 ולא ענה. לפני שהרגנו אותו, יכולנו לשאול מה הוא עושה. ה-kernel מספר לך הרבה מאוד דרך <code>/proc/PID</code>, בלי שום כלי נוסף:</p>
<pre>$ cat /proc/4121/status | grep -E "State|VmRSS|Threads"
State:  S (sleeping)
VmRSS:  3401224 kB
Threads:        212
$ tr '\\0' '\\n' &lt; /proc/4121/environ | grep DB_
DB_HOST=db-prod.internal
$ ls -l /proc/4121/cwd
lrwxrwxrwx 1 app app 0 Nov 12 14:10 /proc/4121/cwd -&gt; /opt/api
$ ls /proc/4121/fd | wc -l
1021                          # close to ulimit -n 1024? → "Too many open files"</pre>
<p>רואים שהוא ישן, שיש לו 212 threads, לאיזה database הוא פונה ומאיפה הוא רץ. המספר האחרון הוא החשוד: 1021 קבצים פתוחים, כשהמגבלה הרגילה היא 1024. התהליך הזה עומד ליפול על "Too many open files".</p>
<p>אחר כך <code>lsof</code> מתרגם קבצים פתוחים לשמות, ועונה על השאלה מההתחלה: מי מחזיק את פורט 8080? וכשגם זה לא מסביר, <code>strace</code> מראה כל בקשה שהתהליך שולח ל-kernel:</p>
<pre>$ lsof -p 4121 | grep -E "REG|IPv4" | head
$ lsof -i :8080               # who is listening/connected on port 8080
$ strace -f -p 4121 -e trace=network,openat -s 200
connect(87, {sa_family=AF_INET, sin_port=htons(5432), sin_addr=inet_addr("10.0.3.12")}, 16) = -1 ETIMEDOUT
$ strace -c -p 4121           # Ctrl+C after 10s → syscall summary</pre>
<p>הנה התשובה. התהליך בכלל לא תקוע. הוא מנסה להגיע ל-database בכתובת 10.0.3.12, ואף אחד לא עונה: <code>connect(...) = -1 ETIMEDOUT</code>. תהליך שנראה תקוע 30 שניות הוא הרבה פעמים פשוט תהליך שמחכה לרשת, ולהרוג אותו לא היה פותר כלום.</p>
<blockquote>💡 מהשטח: strace הוא כלי יקר, ויכול להאט תהליך פי 10 ויותר. בפרודקשן השתמש בו לזמן קצר וסנן עם <code>-e</code>. לחקירות ארוכות עדיפים <code>perf</code> או כלי eBPF.</blockquote>
<p>אז בפעם הבאה שמישהו אומר "פשוט תעשה לו <code>kill -9</code>", יש לך סדר טוב יותר: למצוא, להציץ פנימה, לבקש עם SIGTERM, לחכות, ורק אז להכריח. מכאן המשך אל <a href="#/lesson/linux-systemd-logs">systemd ולוגים</a>, שם מישהו אחר מפעיל ועוצר בשבילך. ואם העקבות מובילים לרשת, כמו כאן, המשך אל <a href="#/lesson/linux-networking-commands">פקודות רשת</a>.</p>`
      }
    }
  ],
  diagram: "kill PID ──SIGTERM(15)──▶ app: drain, flush, exit(0)   ✔ graceful\n             │ still alive after grace period?\n             ▼\nkill -9 ──SIGKILL(9)──▶ kernel removes it  ✖ no cleanup → exit 137\n\nchild exits ─▶ ZOMBIE ─(parent wait())─▶ reaped\nparent dies ─▶ ORPHAN ─▶ adopted by PID 1",
  handsOn: [
    { cmd: "ps aux --sort=-%cpu | head -10", what: { en: "Top 10 processes by CPU usage (use -%mem for memory).", he: "10 התהליכים שהכי צורכים CPU (-%mem לזיכרון)." } },
    { cmd: "ps -ef --forest", what: { en: "Full process tree with PPIDs — see who spawned whom.", he: "עץ תהליכים מלא עם PPID — רואים מי הוליד את מי." } },
    { cmd: "pgrep -af java", what: { en: "Find PIDs and full command lines matching a pattern (no grep-matching-itself problem).", he: "מוצא PIDs ושורות פקודה מלאות לפי תבנית (בלי הבעיה של grep שמוצא את עצמו)." } },
    { cmd: "kill -TERM 4121; sleep 15; kill -0 4121 2>/dev/null && kill -KILL 4121", what: { en: "Graceful stop with a 15s grace period, then force-kill only if it's still alive.", he: "עצירה עדינה עם 15 שניות חסד, ו-kill -9 רק אם הוא עדיין חי." } },
    { cmd: "sudo kill -HUP $(cat /run/nginx.pid)", what: { en: "Tell nginx to reload its config without dropping connections.", he: "אומר ל-nginx לטעון קונפיג מחדש בלי להפיל חיבורים." } },
    { cmd: "nohup ./long-job.sh > job.log 2>&1 &", what: { en: "Run a job in the background that survives closing your SSH session.", he: "מריץ job ברקע ששורד סגירה של ה-session של SSH." } },
    { cmd: "ps -eo pid,ppid,stat,cmd | awk '$3 ~ /Z/'", what: { en: "List zombie processes along with their parent PID (the one to fix).", he: "מציג תהליכי zombie יחד עם ה-PPID שלהם (זה שצריך לתקן)." } },
    { cmd: "sudo lsof -i :8080", what: { en: "Which process is listening on or connected to port 8080.", he: "איזה תהליך מאזין או מחובר לפורט 8080." } },
    { cmd: "sudo strace -f -tt -p 4121 -e trace=network,openat -s 200", what: { en: "Live-trace a running process's network and file-open syscalls with timestamps.", he: "מעקב חי אחרי syscalls של רשת ופתיחת קבצים של תהליך רץ, עם timestamps." } },
    { cmd: "ls /proc/4121/fd | wc -l; grep 'open files' /proc/4121/limits", what: { en: "Compare a process's open file descriptors with its limit — diagnoses 'Too many open files'.", he: "משווה את מספר ה-fds הפתוחים של תהליך למגבלה שלו — מאבחן 'Too many open files'." } }
  ],
  mnemonic: {
    en: "\"15 asks, 9 axes, 1 refreshes\" — TERM asks politely, KILL takes the axe, HUP reloads. Exit code 128+N = killed by signal N (137 = 9, 143 = 15).",
    he: "\"15 מבקש, 9 שוחט, 1 מרענן\" — TERM מבקש יפה, KILL בלי שאלות, HUP טוען מחדש. exit code של 128+N = נהרג מ-signal מספר N (137 = 9, 143 = 15)."
  },
  pitfalls: [
    { en: "Defaulting to kill -9: no graceful shutdown, possible data corruption and stale locks. TERM first, always.", he: "kill -9 כברירת מחדל: אין כיבוי מסודר, אפשרות להשחתת דאטה ו-locks תקועים. תמיד TERM קודם." },
    { en: "Trying to kill a zombie or a D-state process: zombies are already dead (fix the parent), D-state waits on I/O (fix the disk/NFS).", he: "לנסות להרוג zombie או תהליך במצב D: zombie כבר מת (תתקן את ה-parent), D מחכה ל-I/O (תתקן את הדיסק/NFS)." },
    { en: "pkill -f with a loose pattern ('python') kills far more than you intended. Preview with pgrep -af first.", he: "pkill -f עם תבנית רחבה ('python') הורג הרבה יותר ממה שהתכוונת. תבדוק קודם עם pgrep -af." },
    { en: "Running a long job with & and logging out — it receives SIGHUP and dies. Use nohup, disown, tmux or a systemd unit.", he: "להריץ job ארוך עם & ולהתנתק — הוא מקבל SIGHUP ומת. תשתמש ב-nohup, disown, tmux או unit של systemd." }
  ],
  interview: [
    { q: { en: "What's the difference between SIGTERM and SIGKILL?", he: "מה ההבדל בין SIGTERM ל-SIGKILL?" },
      a: { en: "SIGTERM (15) is a request: the process can catch it, finish in-flight work, flush and exit cleanly — or even ignore it. SIGKILL (9) is handled by the kernel; the process can't catch or ignore it and gets no chance to clean up. Best practice is TERM, wait a grace period, then KILL — what systemd and Kubernetes both do.", he: "SIGTERM (15) זו בקשה: התהליך יכול לתפוס אותה, לסיים עבודה שבאמצע, לעשות flush ולצאת נקי — או אפילו להתעלם. SIGKILL (9) מטופל ע\"י ה-kernel; התהליך לא יכול לתפוס או להתעלם ולא מקבל הזדמנות לנקות. הנוהל הנכון: TERM, לחכות grace period, ואז KILL — מה ש-systemd ו-Kubernetes עושים." } },
    { q: { en: "What is a zombie process and how do you get rid of it?", he: "מה זה zombie process ואיך נפטרים ממנו?" },
      a: { en: "A process that has exited but whose parent hasn't called wait() to collect its exit status. It holds only a PID table entry. You can't kill it; you make the parent reap it (send SIGCHLD, fix the bug) or kill the parent so PID 1 adopts and reaps it.", he: "תהליך שיצא אבל ה-parent שלו לא קרא ל-wait() כדי לאסוף את ה-exit status. הוא תופס רק רשומה בטבלת ה-PIDs. אי אפשר להרוג אותו; גורמים ל-parent לאסוף אותו (SIGCHLD, תיקון הבאג) או הורגים את ה-parent ואז PID 1 מאמץ ואוסף." } },
    { q: { en: "A process seems hung. How do you find out what it's doing?", he: "תהליך נראה תקוע. איך מבינים מה הוא עושה?" },
      a: { en: "Check its state in ps (D = blocked on I/O, S = sleeping), look at /proc/PID/stack and wchan, list open files and sockets with lsof -p, then strace -p PID to see the syscall it's blocked on (e.g. a connect() timing out, a futex wait, a read on a socket). For JVMs, a thread dump (jstack) complements this.", he: "בודקים את ה-state ב-ps (D = חסום על I/O, S = ישן), מסתכלים על /proc/PID/stack ו-wchan, מציגים קבצים ו-sockets פתוחים עם lsof -p, ואז strace -p PID כדי לראות על איזה syscall הוא חסום (למשל connect() שעושה timeout, futex, read על socket). ב-JVM משלימים עם thread dump (jstack)." } }
  ],
  quiz: [
    { q: { en: "A container exits with code 137. What most likely happened?", he: "קונטיינר יוצא עם קוד 137. מה כנראה קרה?" },
      options: [ { en: "It exited normally", he: "הוא יצא כרגיל" }, { en: "It was killed with SIGKILL (e.g. OOM killer)", he: "הוא נהרג עם SIGKILL (למשל OOM killer)" }, { en: "A file was not found", he: "קובץ לא נמצא" }, { en: "It received SIGHUP", he: "הוא קיבל SIGHUP" } ],
      answer: 1, explain: { en: "128 + 9 = 137 → SIGKILL. SIGTERM would give 143, SIGHUP 129.", he: "128 + 9 = 137 ← SIGKILL. SIGTERM היה נותן 143, SIGHUP 129." } },
    { q: { en: "Which signal makes nginx reload its configuration?", he: "איזה signal גורם ל-nginx לטעון קונפיג מחדש?" },
      options: [ { en: "SIGKILL", he: "SIGKILL" }, { en: "SIGHUP", he: "SIGHUP" }, { en: "SIGSTOP", he: "SIGSTOP" }, { en: "SIGINT", he: "SIGINT" } ],
      answer: 1, explain: { en: "HUP is the conventional reload signal for daemons; nginx starts new workers with the new config and gracefully retires the old ones.", he: "HUP הוא ה-signal המקובל ל-reload ב-daemons; nginx מרים workers חדשים עם הקונפיג החדש ומוריד את הישנים בעדינות." } },
    { q: { en: "You see 2,000 processes in state Z. What do you do?", he: "אתה רואה 2,000 תהליכים במצב Z. מה עושים?" },
      options: [ { en: "kill -9 each zombie", he: "kill -9 לכל zombie" }, { en: "Find their parent (PPID) and fix/restart it", he: "למצוא את ה-parent (PPID) ולתקן/לאתחל אותו" }, { en: "Reboot is the only option", he: "reboot זו האופציה היחידה" }, { en: "Increase RAM", he: "להגדיל RAM" } ],
      answer: 1, explain: { en: "Zombies are already dead; only their parent can reap them. Kill/restart the parent and PID 1 reaps the leftovers.", he: "zombies כבר מתים; רק ה-parent יכול לאסוף אותם. הורגים/מאתחלים את ה-parent ו-PID 1 אוסף את השאריות." } },
    { q: { en: "What does 'kill -0 PID' do?", he: "מה 'kill -0 PID' עושה?" },
      options: [ { en: "Kills the process with the highest priority", he: "הורג את התהליך עם העדיפות הכי גבוהה" }, { en: "Checks whether the process exists and can be signaled, without sending anything", he: "בודק שהתהליך קיים ושאפשר לשלוח לו signal, בלי לשלוח כלום" }, { en: "Sends SIGTERM", he: "שולח SIGTERM" }, { en: "Kills the whole process group", he: "הורג את כל קבוצת התהליכים" } ],
      answer: 1, explain: { en: "Signal 0 performs only the permission/existence check — handy in scripts: kill -0 $PID && echo alive.", he: "signal 0 עושה רק את בדיקת הקיום וההרשאה — שימושי בסקריפטים: kill -0 $PID && echo alive." } }
  ],
  playground: "terminal",
  related: ["processes-linux", "linux-systemd-logs", "linux-performance-60s", "container-internals"]
});

/* ============================== 5. SYSTEMD & LOGS ============================== */
INFRA.lessons.push({
  id: "linux-systemd-logs",
  track: "linux",
  order: 5,
  icon: "🛎️",
  level: 2,
  minutes: 16,
  title: { en: "systemd, journalctl, logs & cron", he: "systemd, journalctl, לוגים ו-cron" },
  tldr: {
    en: "systemd starts, restarts and supervises your services; journalctl is where their stdout goes; cron and timers run things on a schedule — learn the five verbs and you can run anything as a proper service.",
    he: "systemd מרים, מאתחל ומשגיח על השירותים שלך; journalctl זה לאן שה-stdout שלהם הולך; cron ו-timers מריצים דברים לפי לוח זמנים — תלמד את חמשת הפעלים ותוכל להריץ כל דבר כשירות אמיתי."
  },
  intro: {
    en: `<p>You wrote a small API, copied it to a server, started it with <code>./server &amp;</code> and went home. It ran beautifully for weeks. Then the machine was rebooted for a security update, and the API never came back. Nobody noticed until a customer called, and there isn't a single log line that explains anything.</p><p>Nothing was wrong with the code. What was missing is somebody to look after it: to start it at boot, restart it when it falls, and write down what it says. On most Linux servers that somebody is <strong>systemd</strong>. In this lesson we'll turn that API into a proper service, read its logs, and then schedule jobs to run on time.</p>`,
    he: `<p>כתבת API קטן, העתקת אותו לשרת, הפעלת אותו עם <code>./server &amp;</code> והלכת הביתה. הוא רץ יפה במשך שבועות. ואז המכונה עברה reboot בגלל עדכון אבטחה, וה-API לא חזר. אף אחד לא שם לב עד שלקוח התקשר, ואין אפילו שורת לוג אחת שמסבירה משהו.</p><p>הקוד היה בסדר גמור. מה שהיה חסר זה מישהו שישגיח עליו: שירים אותו ב-boot, יאתחל אותו כשהוא נופל, וירשום את מה שהוא אומר. ברוב שרתי ה-Linux המישהו הזה הוא <strong>systemd</strong>. בשיעור הזה נהפוך את ה-API לשירות אמיתי, נקרא את הלוגים שלו, ואז נתזמן משימות שירוצו בזמן.</p>`
  },
  analogy: {
    en: "systemd is the building's facilities manager. Each service has a job card (unit file) saying how to start it, who it runs as, and what to do if it collapses (Restart=on-failure). The journal is the manager's logbook where everything any worker shouts gets written down with a timestamp. cron is the alarm clock on the wall; systemd timers are the same alarm clock, but the manager also writes down whether the job actually succeeded.",
    he: "systemd הוא אב הבית של הבניין. לכל שירות יש כרטיס עבודה (unit file) שאומר איך מרימים אותו, תחת איזה משתמש הוא רץ, ומה עושים אם הוא קורס (Restart=on-failure). ה-journal הוא היומן של אב הבית, שבו כל מה שעובד צועק נרשם עם timestamp. cron זה השעון המעורר על הקיר; systemd timers זה אותו שעון, רק שאב הבית גם רושם אם המשימה באמת הצליחה."
  },
  sections: [
    {
      h: { en: "One command tells you how a service feels", he: "פקודה אחת שמספרת מה שלום השירות" },
      body: {
        en: `<p>You control systemd with <code>systemctl</code>. For any broken service, the first thing to type is <code>status</code>. Here is a healthy nginx, with one hint of trouble at the bottom:</p>
<pre>$ systemctl status nginx
● nginx.service - A high performance web server
     Loaded: loaded (/lib/systemd/system/nginx.service; enabled; preset: enabled)
     Active: active (running) since Tue 2026-11-10 08:02:11 UTC; 2 days ago
   Main PID: 1501 (nginx)
      Tasks: 5 (limit: 9387)
     Memory: 14.2M
     CGroup: /system.slice/nginx.service
             ├─1501 "nginx: master process /usr/sbin/nginx"
             └─1502 "nginx: worker process"
Nov 12 13:58:01 web-1 nginx[1502]: upstream timed out (110) while reading ...</pre>
<p>In one screen you get the state, since when, the main PID, the memory, the tree of processes that belong to the service <em>and</em> the last 10 log lines. nginx itself is fine here. The log says that a server behind it stopped answering, so now you know where to look.</p>
<p>Changing the state takes a few more verbs:</p>
<pre>$ sudo systemctl restart api        # stop + start
$ sudo systemctl reload nginx       # HUP-style reload, if the unit supports it
$ sudo systemctl enable --now api   # start at boot AND start now
$ sudo systemctl disable api        # don't start at boot (still running!)
$ systemctl is-active api; systemctl is-enabled api
$ systemctl --failed                # every failed unit on the box
$ systemctl list-units --type=service --state=running
$ sudo systemctl daemon-reload      # after editing ANY unit file</pre>
<p>The pair that confuses everyone is <strong>enable</strong> and <strong>start</strong>. <code>start</code> is about now, and <code>enable</code> is about the next boot. They don't depend on each other. A service that was started but never enabled is running today and gone after the next reboot, which is exactly what happened to our API. <code>enable --now</code> does both.</p>
<p>But <code>systemctl</code> can only manage a service that it has heard of. How do we introduce ours?</p>`,
        he: `<p>שולטים ב-systemd בעזרת <code>systemctl</code>. לכל שירות שבור, הדבר הראשון להקליד הוא <code>status</code>. הנה nginx בריא, עם רמז אחד לבעיה בתחתית:</p>
<pre>$ systemctl status nginx
● nginx.service - A high performance web server
     Loaded: loaded (/lib/systemd/system/nginx.service; enabled; preset: enabled)
     Active: active (running) since Tue 2026-11-10 08:02:11 UTC; 2 days ago
   Main PID: 1501 (nginx)
      Tasks: 5 (limit: 9387)
     Memory: 14.2M
     CGroup: /system.slice/nginx.service
             ├─1501 "nginx: master process /usr/sbin/nginx"
             └─1502 "nginx: worker process"
Nov 12 13:58:01 web-1 nginx[1502]: upstream timed out (110) while reading ...</pre>
<p>במסך אחד מקבלים את המצב, ממתי, ה-PID הראשי, הזיכרון, עץ התהליכים ששייכים לשירות, <em>וגם</em> את 10 שורות הלוג האחרונות. ה-nginx עצמו בסדר כאן. הלוג אומר ששרת שנמצא מאחוריו הפסיק לענות, ועכשיו אתה יודע איפה לחפש.</p>
<p>כדי לשנות את המצב צריך עוד כמה פעלים:</p>
<pre>$ sudo systemctl restart api        # stop + start
$ sudo systemctl reload nginx       # HUP-style reload, if the unit supports it
$ sudo systemctl enable --now api   # start at boot AND start now
$ sudo systemctl disable api        # don't start at boot (still running!)
$ systemctl is-active api; systemctl is-enabled api
$ systemctl --failed                # every failed unit on the box
$ systemctl list-units --type=service --state=running
$ sudo systemctl daemon-reload      # after editing ANY unit file</pre>
<p>הצמד שמבלבל את כולם הוא <strong>enable</strong> ו-<strong>start</strong>. הפועל <code>start</code> מדבר על עכשיו, ו-<code>enable</code> מדבר על ה-boot הבא. הם לא תלויים זה בזה. שירות שהפעילו ולא עשו לו enable רץ היום ונעלם אחרי ה-reboot הבא, וזה בדיוק מה שקרה ל-API שלנו. <code>enable --now</code> עושה את שניהם.</p>
<p>אבל <code>systemctl</code> יכול לנהל רק שירות שהוא מכיר. איך מציגים לו את שלנו?</p>`
      }
    },
    {
      h: { en: "Turning our API into a real service", he: "להפוך את ה-API שלנו לשירות אמיתי" },
      body: {
        en: `<p>You describe a service to systemd in a small text file called a <strong>unit file</strong>. It answers three questions: what is this and what does it need first, how do we run it, and when should it start. This is a complete one:</p>
<pre>$ sudo tee /etc/systemd/system/api.service &gt;/dev/null &lt;&lt;'EOF'
[Unit]
Description=Orders API
After=network-online.target
Wants=network-online.target

[Service]
User=api
WorkingDirectory=/opt/api
EnvironmentFile=/etc/api/env
ExecStart=/opt/api/bin/server --port 8080
Restart=on-failure
RestartSec=5
LimitNOFILE=65536

[Install]
WantedBy=multi-user.target
EOF</pre>
<p><code>ExecStart</code> is the command. Write it as an absolute path, and the program must stay in the <em>foreground</em>: no <code>&amp;</code>, and no sending itself to the background. systemd is watching the process it started, and if that process disappears, systemd concludes that the service has died.</p>
<p><code>Restart=on-failure</code> brings the service back after a crash or a non-zero exit, but not after you stopped it on purpose. <code>User=</code> makes sure it never runs as root. <code>LimitNOFILE</code> is the cure for "too many open files", and it has to be written here, because the limits in <code>/etc/security/limits.conf</code> do <em>not</em> apply to systemd services.</p>
<p>systemd doesn't watch the directory for new files, so tell it to read again, and then start the service:</p>
<pre>$ sudo systemctl daemon-reload
$ sudo systemctl enable --now api</pre>
<blockquote>⚠️ Production tip: never edit the files in <code>/lib/systemd/system</code>. They belong to packages, and the next upgrade overwrites them. Use <code>systemctl edit nginx</code>, which puts only your changes in <code>/etc/systemd/system/nginx.service.d/override.conf</code>.</blockquote>
<p>The API now survives crashes and reboots. What does it have to say for itself?</p>`,
        he: `<p>מתארים שירות ל-systemd בקובץ טקסט קטן שנקרא <strong>unit file</strong>. הוא עונה על שלוש שאלות: מה זה ומה צריך לעלות לפניו, איך מריצים אותו, ומתי הוא צריך להתחיל. הנה קובץ שלם:</p>
<pre>$ sudo tee /etc/systemd/system/api.service &gt;/dev/null &lt;&lt;'EOF'
[Unit]
Description=Orders API
After=network-online.target
Wants=network-online.target

[Service]
User=api
WorkingDirectory=/opt/api
EnvironmentFile=/etc/api/env
ExecStart=/opt/api/bin/server --port 8080
Restart=on-failure
RestartSec=5
LimitNOFILE=65536

[Install]
WantedBy=multi-user.target
EOF</pre>
<p>השדה <code>ExecStart</code> הוא הפקודה. כתוב אותו כנתיב מלא. התוכנה חייבת להישאר ב-<em>foreground</em>: בלי <code>&amp;</code>, ובלי לשלוח את עצמה לרקע. systemd משגיח על התהליך שהוא הפעיל, ואם התהליך הזה נעלם, הוא מסיק שהשירות מת.</p>
<p>ההגדרה <code>Restart=on-failure</code> מחזירה את השירות אחרי קריסה או אחרי יציאה עם קוד שאינו 0, אבל לא אחרי שעצרת אותו בכוונה. <code>User=</code> דואג שהוא לעולם לא ירוץ כ-root. <code>LimitNOFILE</code> הוא התרופה ל-"too many open files", וחייבים לכתוב אותו כאן, כי המגבלות שב-<code>/etc/security/limits.conf</code> <em>לא</em> חלות על שירותי systemd.</p>
<p>systemd לא עוקב אחרי קבצים חדשים בתיקייה, ולכן מבקשים ממנו לקרוא מחדש, ואז מפעילים:</p>
<pre>$ sudo systemctl daemon-reload
$ sudo systemctl enable --now api</pre>
<blockquote>⚠️ טיפ לפרודקשן: אף פעם אל תערוך את הקבצים ב-<code>/lib/systemd/system</code>. הם שייכים לחבילות, והשדרוג הבא ידרוס אותם. השתמש ב-<code>systemctl edit nginx</code>, ששומר רק את השינויים שלך ב-<code>/etc/systemd/system/nginx.service.d/override.conf</code>.</blockquote>
<p>ה-API שורד עכשיו קריסות ו-reboots. ומה יש לו לספר?</p>`
      }
    },
    {
      h: { en: "Reading what the service wrote", he: "לקרוא את מה שהשירות כתב" },
      body: {
        en: `<p>Whatever a service prints is collected by systemd in the <strong>journal</strong>, with a timestamp and the name of the unit. You read it with <code>journalctl</code>, and most of the skill is in narrowing it down: by unit, by time and by severity.</p>
<pre>$ journalctl -u api -f                       # follow one service (like tail -f)
$ journalctl -u api --since "10 min ago"
$ journalctl -u api --since "2026-11-12 13:55" --until "2026-11-12 14:10"
$ journalctl -u api -p err -b                # errors only, since this boot
$ journalctl -u api -n 100 --no-pager | grep -i timeout
$ journalctl -k | tail                       # kernel messages (= dmesg)
$ journalctl -b -1 -p warning                # previous boot — why did it reboot?
$ journalctl -u api -o json-pretty -n 1      # structured fields</pre>
<p>The two lines to remember are <code>-u api -f</code>, to follow one service live, and <code>-b -1</code>, to read the previous boot. That second one answers "why did this machine restart?", because the last messages before the fall are usually still there.</p>
<p>The journal also takes up space, and sometimes a lot of it. Check, and cut it down if needed:</p>
<pre>$ journalctl --disk-usage
Archived and active journals take 3.9G in the file system.
$ sudo journalctl --vacuum-size=500M</pre>
<p>Not everything goes through the journal. In <code>/var/log</code> you'll still find <code>syslog</code> on Debian and Ubuntu or <code>messages</code> on RHEL, <code>auth.log</code> or <code>secure</code> for logins and sudo, <code>kern.log</code>, and directories such as <code>nginx/</code>. When an application writes its own file, somebody has to keep that file from growing forever. That's the job of <strong>logrotate</strong>:</p>
<pre>/var/log/api/*.log {
    daily
    rotate 14
    compress
    delaycompress
    missingok
    notifempty
    # or: postrotate + systemctl kill -s HUP api
    copytruncate
}</pre>
<p>This keeps 14 daily copies, compressed, and deletes the rest. <code>copytruncate</code> is meant for applications that can't reopen their log file. It copies the file and empties the original, and may lose a few lines on the way. Run <code>logrotate -d /etc/logrotate.d/api</code> for a dry run, and use <code>-f</code> to force a real rotation.</p>
<p>So far everything runs all the time. What about work that should happen once a night?</p>`,
        he: `<p>כל מה ששירות מדפיס נאסף על ידי systemd ב-<strong>journal</strong>, עם timestamp ועם שם ה-unit. קוראים אותו עם <code>journalctl</code>, ורוב המיומנות היא בצמצום: לפי unit, לפי זמן ולפי חומרה.</p>
<pre>$ journalctl -u api -f                       # follow one service (like tail -f)
$ journalctl -u api --since "10 min ago"
$ journalctl -u api --since "2026-11-12 13:55" --until "2026-11-12 14:10"
$ journalctl -u api -p err -b                # errors only, since this boot
$ journalctl -u api -n 100 --no-pager | grep -i timeout
$ journalctl -k | tail                       # kernel messages (= dmesg)
$ journalctl -b -1 -p warning                # previous boot — why did it reboot?
$ journalctl -u api -o json-pretty -n 1      # structured fields</pre>
<p>שתי הצורות ששווה לזכור הן <code>-u api -f</code>, מעקב חי אחרי שירות אחד, ו-<code>-b -1</code>, קריאה של ה-boot הקודם. השנייה עונה על השאלה "למה המכונה הזו עלתה מחדש?", כי ההודעות האחרונות לפני הנפילה בדרך כלל עדיין שם.</p>
<p>ה-journal גם תופס מקום, ולפעמים הרבה. כך בודקים, ומקצצים אם צריך:</p>
<pre>$ journalctl --disk-usage
Archived and active journals take 3.9G in the file system.
$ sudo journalctl --vacuum-size=500M</pre>
<p>לא הכול עובר דרך ה-journal. בתיקייה <code>/var/log</code> עדיין תמצא את <code>syslog</code> ב-Debian וב-Ubuntu או את <code>messages</code> ב-RHEL, את <code>auth.log</code> או <code>secure</code> להתחברויות ול-sudo, את <code>kern.log</code>, ותיקיות כמו <code>nginx/</code>. כשאפליקציה כותבת לקובץ משלה, מישהו צריך לדאוג שהקובץ לא יגדל לנצח. זה התפקיד של <strong>logrotate</strong>:</p>
<pre>/var/log/api/*.log {
    daily
    rotate 14
    compress
    delaycompress
    missingok
    notifempty
    # or: postrotate + systemctl kill -s HUP api
    copytruncate
}</pre>
<p>ההגדרה הזו שומרת 14 עותקים יומיים, דחוסים, ומוחקת את השאר. <code>copytruncate</code> מיועד לאפליקציות שלא יודעות לפתוח מחדש את קובץ הלוג. הוא מעתיק את הקובץ ומרוקן את המקור, ועלול לאבד כמה שורות בדרך. הרץ <code>logrotate -d /etc/logrotate.d/api</code> כדי לקבל dry run, והשתמש ב-<code>-f</code> כדי לכפות rotation אמיתי.</p>
<p>עד כאן הכול רץ כל הזמן. ומה עם עבודה שצריכה לקרות פעם בלילה?</p>`
      }
    },
    {
      h: { en: "Running things on time: cron and systemd timers", he: "להריץ דברים בזמן: cron ו-systemd timers" },
      body: {
        en: `<p>The classic answer is <strong>cron</strong>. Each line in its table has five time fields and a command. Read the fields from left to right, where <code>*</code> means "every":</p>
<pre># ┌──────── minute (0-59)
# │ ┌────── hour (0-23)
# │ │ ┌──── day of month (1-31)
# │ │ │ ┌── month (1-12)
# │ │ │ │ ┌ day of week (0-7, 0 and 7 = Sunday)
# │ │ │ │ │
  */5 * * * *  /opt/bin/healthcheck.sh &gt;&gt; /var/log/hc.log 2&gt;&amp;1
  30 2 * * *   /opt/bin/backup.sh                 # 02:30 every day
  0 9 * * 1-5  /opt/bin/report.sh                 # 09:00 on weekdays
  0 0 1 * *    /opt/bin/monthly.sh                # midnight on the 1st</pre>
<p><code>crontab -e</code> edits your own table and <code>crontab -l</code> prints it. System jobs live in <code>/etc/cron.d/</code>, where each line has one more column, the <em>user</em> to run as.</p>
<p>Sooner or later everybody says, "it works in my shell but not in cron". The #1 reason is that cron doesn't load your profile and has only a minimal <code>PATH</code>. So write absolute paths, and send the output to a log file as the first job does. Otherwise the error message simply gets lost.</p>
<p><strong>systemd timers</strong> do the same job with two files, a <code>.service</code> that says what to run and a <code>.timer</code> that says when, for example <code>OnCalendar=*-*-* 02:30:00</code>. It's more writing, and in return you get things cron doesn't have. The output goes to the journal. <code>Persistent=true</code> runs a job that was missed while the machine was off. <code>systemctl list-timers</code> shows when each one last ran and when it runs next. And <code>RandomizedDelaySec=</code> adds a random delay, to prevent a "thundering herd".</p>
<blockquote>💡 Real world: a job with <code>*/5</code> on 500 servers fires on all of them at :00, :05 and so on, and they all hit the same API at the same second. A timer with <code>RandomizedDelaySec=60</code> spreads them out for free.</blockquote>
<p>Let's go back to the API that vanished. With a unit file it would have started with the machine, <code>Restart=on-failure</code> would have picked it up after a crash, and <code>journalctl -u api</code> would have told you why. The rule is short: if it has to be running tomorrow, it shouldn't be started by hand. When a log does fill the disk, the next lesson to open is <a href="#/lesson/linux-disks-storage">disks and storage</a>, and to understand the signals that systemd sends when it stops a service, see <a href="#/lesson/linux-processes">processes</a>.</p>`,
        he: `<p>התשובה הקלאסית היא <strong>cron</strong>. בכל שורה בטבלה שלו יש חמישה שדות זמן ופקודה. קרא את השדות משמאל לימין, כש-<code>*</code> אומר "כל":</p>
<pre># ┌──────── minute (0-59)
# │ ┌────── hour (0-23)
# │ │ ┌──── day of month (1-31)
# │ │ │ ┌── month (1-12)
# │ │ │ │ ┌ day of week (0-7, 0 and 7 = Sunday)
# │ │ │ │ │
  */5 * * * *  /opt/bin/healthcheck.sh &gt;&gt; /var/log/hc.log 2&gt;&amp;1
  30 2 * * *   /opt/bin/backup.sh                 # 02:30 every day
  0 9 * * 1-5  /opt/bin/report.sh                 # 09:00 on weekdays
  0 0 1 * *    /opt/bin/monthly.sh                # midnight on the 1st</pre>
<p>הפקודה <code>crontab -e</code> עורכת את הטבלה שלך, ו-<code>crontab -l</code> מדפיסה אותה. משימות של המערכת יושבות ב-<code>/etc/cron.d/</code>, ושם יש בכל שורה עמודה נוספת, ה-<em>user</em> שמריצים בשמו.</p>
<p>במוקדם או במאוחר כל אחד אומר "זה עובד אצלי ב-shell אבל לא ב-cron". הסיבה מספר 1 היא ש-cron לא טוען את ה-profile שלך, ויש לו רק <code>PATH</code> מינימלי. לכן כתוב נתיבים מלאים, ושלח את הפלט לקובץ לוג כמו במשימה הראשונה. אחרת הודעת השגיאה פשוט הולכת לאיבוד.</p>
<p><strong>systemd timers</strong> עושים את אותה עבודה בעזרת שני קבצים: <code>.service</code> שאומר מה להריץ, ו-<code>.timer</code> שאומר מתי, למשל <code>OnCalendar=*-*-* 02:30:00</code>. צריך לכתוב יותר, ובתמורה מקבלים דברים שאין ב-cron. הפלט הולך ל-journal. ההגדרה <code>Persistent=true</code> מריצה משימה שפוספסה בזמן שהמכונה הייתה כבויה. <code>systemctl list-timers</code> מראה מתי כל אחת רצה לאחרונה ומתי תרוץ שוב. ו-<code>RandomizedDelaySec=</code> מוסיף השהיה אקראית, כדי למנוע "thundering herd".</p>
<blockquote>💡 מהשטח: משימה עם <code>*/5</code> על 500 שרתים יורה בכולם ב-:00, ב-:05 וכן הלאה, וכולם פונים לאותו API באותה שנייה. timer עם <code>RandomizedDelaySec=60</code> מפזר אותם בחינם.</blockquote>
<p>נחזור ל-API שנעלם. עם unit file הוא היה עולה יחד עם המכונה, <code>Restart=on-failure</code> היה מרים אותו אחרי קריסה, ו-<code>journalctl -u api</code> היה מספר לך למה. הכלל קצר: אם משהו צריך לרוץ גם מחר, לא מפעילים אותו ביד. כשלוג בכל זאת ממלא את הדיסק, השיעור הבא לפתוח הוא <a href="#/lesson/linux-disks-storage">דיסקים ואחסון</a>, וכדי להבין את ה-signals ש-systemd שולח כשהוא עוצר שירות, המשך אל <a href="#/lesson/linux-processes">תהליכים</a>.</p>`
      }
    }
  ],
  diagram: "unit file ──daemon-reload──▶ systemd ──start──▶ ExecStart (foreground)\n                                 │                     │ crash / exit≠0\n                                 │◀── Restart=on-failure (after RestartSec)\n                                 └── stdout/stderr ──▶ journald ──▶ journalctl -u api\n\ncron:  m  h  dom  mon  dow   command\n      */5 *   *    *    *    /opt/bin/hc.sh",
  handsOn: [
    { cmd: "systemctl status api --no-pager -l", what: { en: "State, PID, memory, cgroup and the last log lines of a service, without truncation.", he: "מצב, PID, זיכרון, cgroup ושורות הלוג האחרונות של שירות, בלי חיתוך." } },
    { cmd: "journalctl -u api -f", what: { en: "Follow a service's logs live, like tail -f.", he: "עוקב אחרי הלוגים של שירות בלייב, כמו tail -f." } },
    { cmd: "journalctl -u api --since '30 min ago' -p err --no-pager", what: { en: "Only error-level (and worse) log lines from the last 30 minutes.", he: "רק שורות לוג ברמת error ומעלה מ-30 הדקות האחרונות." } },
    { cmd: "journalctl -b -1 -n 50 --no-pager", what: { en: "Last 50 lines of the previous boot — find out why the box rebooted or crashed.", he: "50 השורות האחרונות מה-boot הקודם — להבין למה השרת עשה reboot או קרס." } },
    { cmd: "systemctl --failed", what: { en: "List every unit currently in the failed state.", he: "מציג כל unit שנמצא כרגע במצב failed." } },
    { cmd: "sudo systemctl daemon-reload && sudo systemctl enable --now api", what: { en: "After creating/editing a unit file: reload systemd, enable at boot and start now.", he: "אחרי יצירה/עריכה של unit file: טוען מחדש את systemd, מפעיל ב-boot ומרים עכשיו." } },
    { cmd: "sudo systemctl edit api", what: { en: "Create a drop-in override (e.g. add LimitNOFILE or Environment) without touching the vendor unit.", he: "יוצר drop-in override (למשל להוסיף LimitNOFILE או Environment) בלי לגעת ב-unit של הספק." } },
    { cmd: "systemctl list-timers --all", what: { en: "Show all systemd timers with their last and next run times.", he: "מציג את כל ה-systemd timers עם זמני הריצה האחרונה והבאה." } },
    { cmd: "crontab -l; ls /etc/cron.d/", what: { en: "List your cron jobs and the system-wide ones.", he: "מציג את ה-cron jobs שלך ואת אלה של המערכת." } },
    { cmd: "sudo logrotate -d /etc/logrotate.d/nginx", what: { en: "Dry-run a logrotate config to see what it would rotate and why.", he: "dry-run לקונפיג של logrotate — לראות מה הוא היה מסובב ולמה." } }
  ],
  mnemonic: {
    en: "Cron fields: \"Mighty Hackers Destroy My Weekend\" — Minute, Hour, Day-of-month, Month, Weekday. And systemd: 'edit → daemon-reload → restart', never skip the middle.",
    he: "שדות cron: \"דקה, שעה, יום, חודש, יום-בשבוע\" — מהקטן לגדול, ורק יום-בשבוע בסוף כי הוא 'מחוץ לסדר'. ולגבי systemd: 'עורכים ← daemon-reload ← restart', אף פעם לא מדלגים על האמצע."
  },
  pitfalls: [
    { en: "Editing a unit file and forgetting daemon-reload — systemd keeps running the old definition (and warns you in status).", he: "לערוך unit file ולשכוח daemon-reload — systemd ממשיך להריץ את ההגדרה הישנה (ומזהיר על זה ב-status)." },
    { en: "ExecStart that daemonizes (forks into the background): systemd thinks it exited and restarts it in a loop. Run in the foreground or use Type=forking with PIDFile.", he: "ExecStart שעושה daemonize (fork לרקע): systemd חושב שהוא יצא ומאתחל אותו בלולאה. תריץ ב-foreground או תשתמש ב-Type=forking עם PIDFile." },
    { en: "cron jobs relying on PATH, aliases or env vars from .bashrc — cron has none of them. Use absolute paths and set variables in the crontab.", he: "cron jobs שמסתמכים על PATH, aliases או משתני סביבה מ-.bashrc — ל-cron אין אף אחד מהם. תשתמש בנתיבים מלאים ותגדיר משתנים ב-crontab." },
    { en: "% in a crontab line is special (newline) — date +%F must be escaped as date +\\%F.", he: "% בשורת crontab הוא תו מיוחד (שורה חדשה) — date +%F צריך להיכתב date +\\%F." }
  ],
  interview: [
    { q: { en: "What's the difference between systemctl enable and systemctl start?", he: "מה ההבדל בין systemctl enable ל-systemctl start?" },
      a: { en: "start runs the unit now; enable creates symlinks so it starts automatically at boot (per its [Install] WantedBy target). They're independent; enable --now does both. A service can be running but disabled (gone after reboot) or enabled but stopped.", he: "start מריץ את ה-unit עכשיו; enable יוצר symlinks כדי שיעלה אוטומטית ב-boot (לפי ה-WantedBy ב-[Install]). הם בלתי תלויים; enable --now עושה את שניהם. שירות יכול לרוץ אבל להיות disabled (ייעלם אחרי reboot) או להיות enabled אבל עצור." } },
    { q: { en: "A service keeps crashing. Walk me through debugging it.", he: "שירות ממשיך לקרוס. תעביר אותי בדיבאג." },
      a: { en: "systemctl status to see exit code/signal and restart count; journalctl -u svc -n 200 --no-pager for the actual error; check if it's OOM (journalctl -k | grep -i oom, exit 137); run the ExecStart command manually as the same User with the same EnvironmentFile; check file/port permissions and limits (LimitNOFILE); finally systemctl show svc for effective settings.", he: "systemctl status לראות exit code/signal וכמה restarts היו; journalctl -u svc -n 200 --no-pager לשגיאה האמיתית; לבדוק אם זה OOM (journalctl -k | grep -i oom, exit 137); להריץ את פקודת ה-ExecStart ידנית עם אותו User ואותו EnvironmentFile; לבדוק הרשאות לקבצים/פורטים ומגבלות (LimitNOFILE); ולבסוף systemctl show svc להגדרות האפקטיביות." } },
    { q: { en: "Why might you choose a systemd timer over cron?", he: "למה לבחור systemd timer על פני cron?" },
      a: { en: "Logs and exit status go to the journal automatically, Persistent=true catches up on missed runs, RandomizedDelaySec spreads load, the job gets cgroup resource limits and dependency ordering, and you can trigger it manually with systemctl start. cron is simpler and universal.", he: "הלוגים וה-exit status נכנסים ל-journal אוטומטית, Persistent=true משלים ריצות שפוספסו, RandomizedDelaySec מפזר עומס, ה-job מקבל מגבלות משאבים של cgroup וסדר תלויות, ואפשר להפעיל ידנית עם systemctl start. cron פשוט יותר וקיים בכל מקום." } }
  ],
  quiz: [
    { q: { en: "When does '0 3 * * 0' run?", he: "מתי '0 3 * * 0' רץ?" },
      options: [ { en: "Every day at 00:03", he: "כל יום ב-00:03" }, { en: "Sundays at 03:00", he: "בימי ראשון ב-03:00" }, { en: "Every 3 hours", he: "כל 3 שעות" }, { en: "On the 3rd of each month", he: "ב-3 לכל חודש" } ],
      answer: 1, explain: { en: "minute=0, hour=3, any day-of-month, any month, weekday 0 = Sunday.", he: "דקה=0, שעה=3, כל יום בחודש, כל חודש, יום בשבוע 0 = ראשון." } },
    { q: { en: "You edited /etc/systemd/system/api.service. What must you run before restarting?", he: "ערכת את /etc/systemd/system/api.service. מה חייבים להריץ לפני restart?" },
      options: [ { en: "systemctl enable api", he: "systemctl enable api" }, { en: "systemctl daemon-reload", he: "systemctl daemon-reload" }, { en: "journalctl --vacuum-size", he: "journalctl --vacuum-size" }, { en: "Nothing, systemd watches the file", he: "כלום, systemd עוקב אחרי הקובץ" } ],
      answer: 1, explain: { en: "systemd caches unit definitions; daemon-reload re-reads them.", he: "systemd שומר את הגדרות ה-units בזיכרון; daemon-reload קורא אותן מחדש." } },
    { q: { en: "Which journalctl command shows only errors for the 'api' unit since the current boot?", he: "איזו פקודת journalctl מציגה רק errors של ה-unit 'api' מה-boot הנוכחי?" },
      options: [ { en: "journalctl api --errors", he: "journalctl api --errors" }, { en: "journalctl -u api -p err -b", he: "journalctl -u api -p err -b" }, { en: "journalctl -f api | grep error", he: "journalctl -f api | grep error" }, { en: "journalctl -k -u api", he: "journalctl -k -u api" } ],
      answer: 1, explain: { en: "-u selects the unit, -p err filters priority err and above, -b limits to this boot.", he: "-u בוחר את ה-unit, -p err מסנן עדיפות err ומעלה, ו--b מגביל ל-boot הנוכחי." } },
    { q: { en: "With Restart=on-failure, which event does NOT trigger a restart?", he: "עם Restart=on-failure, איזה אירוע לא יגרום ל-restart?" },
      options: [ { en: "Process exits with code 1", he: "התהליך יוצא עם קוד 1" }, { en: "Process is killed by SIGSEGV", he: "התהליך נהרג מ-SIGSEGV" }, { en: "systemctl stop api", he: "systemctl stop api" }, { en: "Watchdog timeout", he: "timeout של watchdog" } ],
      answer: 2, explain: { en: "A manual stop is a clean, intended stop. on-failure covers non-zero exits, crash signals, timeouts and watchdog failures.", he: "stop ידני זו עצירה נקייה ומכוונת. on-failure מכסה exit שאינו 0, signals של קריסה, timeouts וכישלונות watchdog." } }
  ],
  playground: "terminal",
  related: ["linux-processes", "obs-logs", "linux-disks-storage"]
});

/* ============================== 6. NETWORKING COMMANDS ============================== */
INFRA.lessons.push({
  id: "linux-networking-commands",
  track: "linux",
  order: 6,
  icon: "🌐",
  level: 2,
  minutes: 17,
  title: { en: "Networking commands: ip, ss, dig, curl, nc, tcpdump", he: "פקודות רשת: ip, ss, dig, curl, nc, tcpdump" },
  tldr: {
    en: "Debug the network bottom-up: do I have an IP and route (ip), is anything listening (ss), does the name resolve (dig), can I reach the port (nc), does the app answer (curl) — and when all else fails, look at the packets (tcpdump).",
    he: "מדבגים רשת מלמטה למעלה: יש לי IP ו-route (ip), משהו מאזין (ss), השם מתורגם (dig), אני מגיע לפורט (nc), האפליקציה עונה (curl) — וכשכלום לא עוזר, מסתכלים על הפקטות (tcpdump)."
  },
  intro: {
    en: `<p>The application can't reach the database. The developer says it's the network. The network team says everything is green. The database team says nobody is even trying to connect. All three are sure, and nobody has measured anything.</p><p>You can settle this from the application's own server, in a few minutes, by asking small questions in order. Do I have an address and a route? Is the name translated correctly? Does anything answer on that port? How long does each part take? In this lesson you'll learn the one command that answers each question, and how to tell from the kind of failure whose problem it is.</p>`,
    he: `<p>האפליקציה לא מגיעה ל-database. המפתח אומר שזו הרשת. צוות הרשת אומר שהכול ירוק. צוות ה-database אומר שאף אחד בכלל לא מנסה להתחבר. שלושתם בטוחים, ואף אחד לא מדד כלום.</p><p>אפשר להכריע את זה מהשרת של האפליקציה, תוך כמה דקות, אם שואלים שאלות קטנות לפי הסדר. יש לי כתובת ו-route? השם מתורגם נכון? מישהו עונה בפורט הזה? כמה זמן לוקח כל חלק? בשיעור הזה תלמד את הפקודה האחת שעונה על כל שאלה, ואיך להבין מסוג הכישלון של מי הבעיה.</p>`
  },
  analogy: {
    en: "Sending a request is mailing a letter. ip a checks that your house has an address; ip r checks you know which post office to use; dig looks up the recipient's address in the phone book; nc knocks on their door to see if anyone's home; curl actually hands over the letter and reads the reply; tcpdump is the CCTV footage of the mailman to prove what really happened.",
    he: "לשלוח בקשה זה כמו לשלוח מכתב. ip a בודק שלבית שלך יש כתובת; ip r בודק שאתה יודע לאיזה סניף דואר ללכת; dig מחפש את הכתובת של הנמען בספר הטלפונים; nc דופק על הדלת לראות אם מישהו בבית; curl באמת מוסר את המכתב וקורא את התשובה; ו-tcpdump זה הצילומים של מצלמת האבטחה שמוכיחים מה הדוור באמת עשה."
  },
  sections: [
    {
      h: { en: "Start at home: do I have an address, and who is listening?", he: "מתחילים מהבית: יש לי כתובת, ומי מאזין?" },
      body: {
        en: `<p>We go from the bottom up, so the first question is about this machine. <code>ip -br a</code> lists the network interfaces with their addresses, and <code>ip r</code> shows where packets leave from:</p>
<pre>$ ip -br a
lo        UNKNOWN  127.0.0.1/8 ::1/128
eth0      UP       10.0.1.23/24 fe80::4a1:2ff:fe3c:11/64
docker0   DOWN     172.17.0.1/16
$ ip r
default via 10.0.1.1 dev eth0 proto dhcp metric 100
10.0.1.0/24 dev eth0 proto kernel scope link src 10.0.1.23
172.17.0.0/16 dev docker0 proto kernel scope link src 172.17.0.1
$ ip r get 8.8.8.8
8.8.8.8 via 10.0.1.1 dev eth0 src 10.0.1.23</pre>
<p><code>eth0</code> is up with the address 10.0.1.23. The line that starts with <code>default</code> names the router that takes everything not covered by a more specific line. If you aren't sure which path a certain destination uses, ask with <code>ip r get</code>, as in the last command.</p>
<p>The second question is who is waiting for connections. Look closely at the address column here, because one of these services can't be reached from outside:</p>
<pre>$ sudo ss -tulpn
Netid State  Local Address:Port  Peer Address:Port Process
tcp   LISTEN 127.0.0.1:5432      0.0.0.0:*         users:(("postgres",pid=1203,fd=6))
tcp   LISTEN 0.0.0.0:80          0.0.0.0:*         users:(("nginx",pid=1501,fd=8))
tcp   LISTEN *:8080              *:*               users:(("java",pid=4121,fd=41))
udp   UNCONN 127.0.0.53%lo:53    0.0.0.0:*         users:(("systemd-resolve",pid=601,fd=13))</pre>
<p>The letters of <code>ss -tulpn</code> stand for <strong>t</strong>cp, <strong>u</strong>dp, <strong>l</strong>istening, <strong>p</strong>rocess and <strong>n</strong>umeric. The service that can't be reached is Postgres: it listens on <code>127.0.0.1:5432</code>, which means only programs on this same host can connect. <code>0.0.0.0</code> or <code>*</code> means all interfaces. When something "works on the box, but it's connection refused from outside", check this column first. It's the #1 gotcha.</p>
<p><code>ss</code> also counts: <code>ss -tan state established | wc -l</code> tells you how many connections are open, and <code>ss -s</code> prints a summary that includes TIME-WAIT. You'll still see <code>ifconfig</code> and <code>netstat</code> in many guides. They're deprecated, but they show the same information.</p>
<p>Our side looks fine. Is the other side really where we think it is?</p>`,
        he: `<p>הולכים מלמטה למעלה, ולכן השאלה הראשונה היא על המכונה הזו. הפקודה <code>ip -br a</code> מציגה את ממשקי הרשת עם הכתובות שלהם, ו-<code>ip r</code> מראה מאיפה הפקטות יוצאות:</p>
<pre>$ ip -br a
lo        UNKNOWN  127.0.0.1/8 ::1/128
eth0      UP       10.0.1.23/24 fe80::4a1:2ff:fe3c:11/64
docker0   DOWN     172.17.0.1/16
$ ip r
default via 10.0.1.1 dev eth0 proto dhcp metric 100
10.0.1.0/24 dev eth0 proto kernel scope link src 10.0.1.23
172.17.0.0/16 dev docker0 proto kernel scope link src 172.17.0.1
$ ip r get 8.8.8.8
8.8.8.8 via 10.0.1.1 dev eth0 src 10.0.1.23</pre>
<p>הממשק <code>eth0</code> פעיל עם הכתובת 10.0.1.23. השורה שמתחילה ב-<code>default</code> אומרת מיהו ה-router שמקבל את כל מה שלא מכוסה בשורה ספציפית יותר. אם אתה לא בטוח באיזה מסלול הולכים ליעד מסוים, שאל עם <code>ip r get</code>, כמו בפקודה האחרונה.</p>
<p>השאלה השנייה היא מי מחכה לחיבורים. הסתכל טוב על עמודת הכתובת כאן, כי לאחד מהשירותים האלה אי אפשר להגיע מבחוץ:</p>
<pre>$ sudo ss -tulpn
Netid State  Local Address:Port  Peer Address:Port Process
tcp   LISTEN 127.0.0.1:5432      0.0.0.0:*         users:(("postgres",pid=1203,fd=6))
tcp   LISTEN 0.0.0.0:80          0.0.0.0:*         users:(("nginx",pid=1501,fd=8))
tcp   LISTEN *:8080              *:*               users:(("java",pid=4121,fd=41))
udp   UNCONN 127.0.0.53%lo:53    0.0.0.0:*         users:(("systemd-resolve",pid=601,fd=13))</pre>
<p>האותיות של <code>ss -tulpn</code> הן <strong>t</strong>cp, <strong>u</strong>dp, <strong>l</strong>istening, <strong>p</strong>rocess ו-<strong>n</strong>umeric. השירות שאי אפשר להגיע אליו הוא Postgres: הוא מאזין על <code>127.0.0.1:5432</code>, כלומר רק תוכנות על אותו שרת יכולות להתחבר. <code>0.0.0.0</code> או <code>*</code> אומר כל הממשקים. כשמשהו "עובד על השרת, אבל מבחוץ מקבלים connection refused", בדוק קודם את העמודה הזו. זו המלכודת מספר 1.</p>
<p>הפקודה <code>ss</code> גם יודעת לספור: <code>ss -tan state established | wc -l</code> אומרת כמה חיבורים פתוחים, ו-<code>ss -s</code> מדפיסה סיכום שכולל TIME-WAIT. בהרבה מדריכים עדיין תראה <code>ifconfig</code> ו-<code>netstat</code>. הם deprecated, אבל מציגים את אותו מידע.</p>
<p>הצד שלנו נראה תקין. והאם הצד השני באמת נמצא איפה שאנחנו חושבים?</p>`
      }
    },
    {
      h: { en: "Is that the right address? Ping, mtr and DNS", he: "זו הכתובת הנכונה? ping, mtr ו-DNS" },
      body: {
        en: `<p><code>ping</code> asks a machine "are you there?", and <code>mtr</code> shows every hop on the way, with the packet loss at each one:</p>
<pre>$ ping -c 3 10.0.3.12
64 bytes from 10.0.3.12: icmp_seq=1 ttl=64 time=0.412 ms
3 packets transmitted, 3 received, 0% packet loss
$ mtr -rwc 50 api.example.com        # traceroute + ping per hop, report mode</pre>
<p>A successful ping is good news. A failed one proves very little, because ICMP, the protocol that ping uses, is often blocked by security groups. So don't declare a server dead on that basis alone.</p>
<p>Next comes the name. Applications connect to <code>db.internal</code>, not to a number, and <code>dig</code> asks DNS what that name means:</p>
<pre>$ dig +short api.example.com
api-lb-123.eu-west-1.elb.amazonaws.com.
52.18.44.10
$ dig api.example.com @8.8.8.8       # ask a specific resolver
$ dig +trace example.com             # walk from the root servers down
$ dig -x 52.18.44.10 +short          # reverse lookup
$ host -t MX example.com</pre>
<p>Asking a second resolver with <code>@8.8.8.8</code>, or walking from the root servers with <code>+trace</code>, tells you whether the problem is your DNS server or the record itself. But there's a trap here: <code>dig</code> talks straight to DNS and <em>ignores</em> <code>/etc/hosts</code>. Your application doesn't. Here is the resolver configuration, and a lookup done the way an application does it:</p>
<pre>$ cat /etc/resolv.conf               # inside a Kubernetes Pod
nameserver 10.96.0.10
search svc.cluster.local cluster.local
options ndots:5
$ getent hosts db.internal           # resolve the way apps do (hosts file + DNS)
10.0.3.12       db.internal</pre>
<p><code>getent hosts</code> follows <code>/etc/nsswitch.conf</code>, just like the application. So if <code>dig</code> and the application disagree, somebody probably left a line in <code>/etc/hosts</code>.</p>
<blockquote>💡 Real world: in Kubernetes, <code>ndots:5</code> together with the <code>search</code> domains makes every lookup of an external name try 4-5 suffixes first. A dot at the end of the name (<code>api.example.com.</code>) skips them, a cheap way to win back latency.</blockquote>
<p>The name leads to the right address. Does anybody open the door there?</p>`,
        he: `<p>הפקודה <code>ping</code> שואלת מכונה "אתה שם?", ו-<code>mtr</code> מראה כל תחנה בדרך, עם איבוד הפקטות בכל אחת:</p>
<pre>$ ping -c 3 10.0.3.12
64 bytes from 10.0.3.12: icmp_seq=1 ttl=64 time=0.412 ms
3 packets transmitted, 3 received, 0% packet loss
$ mtr -rwc 50 api.example.com        # traceroute + ping per hop, report mode</pre>
<p>ping שהצליח הוא חדשות טובות. ping שנכשל מוכיח מעט מאוד, כי ICMP, הפרוטוקול שבו הוא משתמש, חסום הרבה פעמים ב-security groups. אז אל תכריז על שרת מת רק בגלל זה.</p>
<p>אחר כך מגיע השם. אפליקציות מתחברות אל <code>db.internal</code> ולא אל מספר, ו-<code>dig</code> שואל את ה-DNS מה השם אומר:</p>
<pre>$ dig +short api.example.com
api-lb-123.eu-west-1.elb.amazonaws.com.
52.18.44.10
$ dig api.example.com @8.8.8.8       # ask a specific resolver
$ dig +trace example.com             # walk from the root servers down
$ dig -x 52.18.44.10 +short          # reverse lookup
$ host -t MX example.com</pre>
<p>לשאול resolver נוסף עם <code>@8.8.8.8</code>, או ללכת משרתי ה-root עם <code>+trace</code>, מגלה אם הבעיה היא בשרת ה-DNS שלך או ברשומה עצמה. אבל יש כאן מלכודת: <code>dig</code> מדבר ישירות עם ה-DNS ו<em>מתעלם</em> מ-<code>/etc/hosts</code>. האפליקציה שלך לא. הנה הקונפיגורציה של ה-resolver, ותרגום של שם באותה דרך שבה אפליקציה עושה את זה:</p>
<pre>$ cat /etc/resolv.conf               # inside a Kubernetes Pod
nameserver 10.96.0.10
search svc.cluster.local cluster.local
options ndots:5
$ getent hosts db.internal           # resolve the way apps do (hosts file + DNS)
10.0.3.12       db.internal</pre>
<p>הפקודה <code>getent hosts</code> הולכת לפי <code>/etc/nsswitch.conf</code>, בדיוק כמו האפליקציה. לכן אם <code>dig</code> והאפליקציה לא מסכימים, כנראה מישהו השאיר שורה ב-<code>/etc/hosts</code>.</p>
<blockquote>💡 מהשטח: ב-Kubernetes, <code>ndots:5</code> יחד עם ה-domains של <code>search</code> גורמים לכל תרגום של שם חיצוני לנסות קודם 4-5 סיומות. נקודה בסוף השם (<code>api.example.com.</code>) מדלגת עליהן, דרך זולה להרוויח latency.</blockquote>
<p>השם מוביל לכתובת הנכונה. האם מישהו פותח שם את הדלת?</p>`
      }
    },
    {
      h: { en: "Knocking on the port, and timing the answer", he: "לדפוק על הפורט, ולמדוד את התשובה" },
      body: {
        en: `<p>For the database, the direct question is "is this port open?", and <code>nc -zv</code> asks exactly that. Compare the two answers here:</p>
<pre>$ nc -zv db.internal 5432
Connection to db.internal (10.0.3.12) 5432 port [tcp/postgresql] succeeded!
$ nc -zv -w 3 10.0.3.12 6379
nc: connect to 10.0.3.12 port 6379 (tcp) timed out: Operation now in progress</pre>
<p>This is the most useful distinction in the whole lesson, so take a moment with it. <strong>Refused</strong> means that the host answered "nobody is listening here" (or a firewall rule rejected you), so go and check the service. <strong>Timed out</strong> means that nobody answered at all. The packets were dropped on the way, so look at the firewall, the security group or the routing.</p>
<p>When the port belongs to a web service, <code>curl</code> goes one step further and really talks to it. The basic uses are looking at the headers, seeing the TLS handshake, sending a request with a body, aiming at one specific backend and downloading a file:</p>
<pre>$ curl -sI https://api.example.com/health        # HEAD: status + headers only
HTTP/2 200
content-type: application/json
x-request-id: 8f1c2a
$ curl -v https://api.example.com 2&gt;&amp;1 | grep -E "^\\* (Connected|SSL|Server cert)|^&lt; HTTP"
$ curl -X POST -H "Content-Type: application/json" -H "Authorization: Bearer $TOKEN" \\
       -d '{"sku":"A1","qty":2}' https://api.example.com/orders
$ curl --resolve api.example.com:443:10.0.1.50 https://api.example.com/   # hit ONE backend, keep SNI/Host
$ curl -L -o app.tgz https://example.com/app.tgz    # follow redirects, save
$ wget -c https://example.com/big.iso               # resume a download</pre>
<p><code>--resolve</code> is a gem: it sends the request to one server behind the load balancer while keeping the right host name, so you can find the single sick machine among the healthy ones.</p>
<p>And when the complaint is "it's slow" rather than "it's down", one long line splits the time into its parts:</p>
<pre>$ curl -s -o /dev/null -w "dns=%{time_namelookup} tcp=%{time_connect} tls=%{time_appconnect} ttfb=%{time_starttransfer} total=%{time_total} code=%{http_code}\\n" https://api.example.com
dns=0.004 tcp=0.021 tls=0.058 ttfb=0.912 total=0.915 code=200</pre>
<p>The times are counted from the start of the request. DNS, TCP and TLS were all done after 0.058 seconds, and the first byte of the answer (TTFB) came only at 0.91s. <code>-w</code> has just settled the argument: the network is fine, and the <em>application</em> is slow.</p>
<p>And if the answers still don't make sense? Then we stop asking and look at the wire.</p>`,
        he: `<p>כשמדובר ב-database, השאלה הישירה היא "הפורט הזה פתוח?", ו-<code>nc -zv</code> שואל בדיוק את זה. השווה בין שתי התשובות כאן:</p>
<pre>$ nc -zv db.internal 5432
Connection to db.internal (10.0.3.12) 5432 port [tcp/postgresql] succeeded!
$ nc -zv -w 3 10.0.3.12 6379
nc: connect to 10.0.3.12 port 6379 (tcp) timed out: Operation now in progress</pre>
<p>זו ההבחנה הכי שימושית בכל השיעור, אז שווה לעצור עליה רגע. <strong>Refused</strong> אומר שהשרת ענה "אף אחד לא מאזין כאן" (או שחוק firewall דחה אותך), ולכן הולכים לבדוק את השירות. <strong>Timed out</strong> אומר שאף אחד לא ענה בכלל. הפקטות נזרקו בדרך, ולכן מסתכלים על ה-firewall, על ה-security group או על ה-routing.</p>
<p>כשהפורט שייך לשירות web, הפקודה <code>curl</code> הולכת צעד נוסף ובאמת מדברת איתו. השימושים הבסיסיים הם להסתכל על ה-headers, לראות את ה-TLS handshake, לשלוח בקשה עם body, לכוון ל-backend אחד מסוים ולהוריד קובץ:</p>
<pre>$ curl -sI https://api.example.com/health        # HEAD: status + headers only
HTTP/2 200
content-type: application/json
x-request-id: 8f1c2a
$ curl -v https://api.example.com 2&gt;&amp;1 | grep -E "^\\* (Connected|SSL|Server cert)|^&lt; HTTP"
$ curl -X POST -H "Content-Type: application/json" -H "Authorization: Bearer $TOKEN" \\
       -d '{"sku":"A1","qty":2}' https://api.example.com/orders
$ curl --resolve api.example.com:443:10.0.1.50 https://api.example.com/   # hit ONE backend, keep SNI/Host
$ curl -L -o app.tgz https://example.com/app.tgz    # follow redirects, save
$ wget -c https://example.com/big.iso               # resume a download</pre>
<p>הדגל <code>--resolve</code> הוא פנינה: הוא שולח את הבקשה לשרת אחד מאחורי ה-load balancer ושומר על שם ה-host הנכון, וכך מוצאים את המכונה החולה היחידה בין הבריאות.</p>
<p>וכשהתלונה היא "זה איטי" ולא "זה למטה", שורה ארוכה אחת מפרקת את הזמן לחלקים:</p>
<pre>$ curl -s -o /dev/null -w "dns=%{time_namelookup} tcp=%{time_connect} tls=%{time_appconnect} ttfb=%{time_starttransfer} total=%{time_total} code=%{http_code}\\n" https://api.example.com
dns=0.004 tcp=0.021 tls=0.058 ttfb=0.912 total=0.915 code=200</pre>
<p>הזמנים נמדדים מתחילת הבקשה. DNS, TCP ו-TLS הסתיימו כולם אחרי 0.058 שניות, והבייט הראשון של התשובה (TTFB) הגיע רק ב-0.91 שניות. הדגל <code>-w</code> הכריע עכשיו את הוויכוח: הרשת בסדר, וה<em>אפליקציה</em> איטית.</p>
<p>ואם התשובות עדיין לא מסתדרות? אז מפסיקים לשאול ומסתכלים על הקו עצמו.</p>`
      }
    },
    {
      h: { en: "When everybody is sure: look at the packets", he: "כשכולם בטוחים: מסתכלים על הפקטות" },
      body: {
        en: `<p><code>tcpdump</code> shows what really went over the wire, whatever anyone believes. Here we capture the traffic to the database port:</p>
<pre>$ sudo tcpdump -i eth0 -nn port 5432 -c 20
14:21:07.112 IP 10.0.1.23.51544 &gt; 10.0.3.12.5432: Flags [S], seq 1203..., length 0
14:21:08.115 IP 10.0.1.23.51544 &gt; 10.0.3.12.5432: Flags [S], seq 1203..., length 0   &lt;-- SYN retransmit, no reply</pre>
<p>The letters in brackets are TCP flags. <code>[S]</code> is a SYN, the request to open a connection. <code>[S.]</code> is the SYN-ACK that should come back, <code>[.]</code> is an ACK, <code>[P.]</code> carries data, <code>[F.]</code> closes politely and <code>[R]</code> resets. Here we see a SYN, and a second later the same SYN again, with no reply. Something on the way is dropping it. An immediate <code>[R]</code> would have meant a closed port or a firewall that rejects.</p>
<p>The filter can be anything you like, and a capture can be saved for Wireshark:</p>
<pre>$ sudo tcpdump -i any -nn host 10.0.3.12 and tcp port 443
$ sudo tcpdump -i eth0 -nn -A 'tcp port 80 and (tcp[tcpflags] &amp; tcp-push != 0)'   # HTTP payloads
$ sudo tcpdump -i eth0 -w /tmp/cap.pcap port 53     # save, open later in Wireshark</pre>
<p>If the suspicion falls on this machine's own firewall, print its rules:</p>
<pre>$ sudo iptables -L -n -v --line-numbers | head -20
Chain INPUT (policy DROP 1840 packets, 110K bytes)
num  pkts bytes target  prot opt in  out source     destination
1    2.1M  890M ACCEPT  all  --  lo  *   0.0.0.0/0  0.0.0.0/0
2    9.8M  6.1G ACCEPT  all  --  *   *   0.0.0.0/0  0.0.0.0/0  ctstate RELATED,ESTABLISHED
3     412 24720 ACCEPT  tcp  --  *   *   0.0.0.0/0  0.0.0.0/0  tcp dpt:22
$ sudo ufw status verbose
$ sudo nft list ruleset           # modern distros: iptables is often a wrapper over nftables</pre>
<p>The word to look for is in the second line: <code>policy DROP</code>. Whatever isn't explicitly allowed below is thrown away silently, and that's precisely what a timeout looks like from the other side. Depending on the distribution, the rules may be managed by <code>ufw</code> or <code>nft</code>.</p>
<blockquote>⚠️ Production tip: always run tcpdump with <code>-nn</code>, or it starts looking up names and creates DNS traffic of its own. On a busy server add a filter and a <code>-c</code> count. And before you touch firewall rules over SSH, schedule your own rescue: <code>sudo at now + 5 min &lt;&lt;&lt; "ufw disable"</code>.</blockquote>
<p>So who was right in our argument? The database team saw nobody connecting, and the application really was trying. Both were telling the truth: the SYNs left and never arrived, because a firewall between them was dropping them. That took three questions, asked from the bottom up: address, name, port. To practise the full method, continue to <a href="#/lesson/net-troubleshooting">network troubleshooting</a>, and if the name was the weak link, to <a href="#/lesson/net-dns">DNS</a>.</p>`,
        he: `<p>הכלי <code>tcpdump</code> מראה מה באמת עבר על הקו, בלי קשר למה שכל אחד מאמין. כאן אנחנו לוכדים את התעבורה לפורט של ה-database:</p>
<pre>$ sudo tcpdump -i eth0 -nn port 5432 -c 20
14:21:07.112 IP 10.0.1.23.51544 &gt; 10.0.3.12.5432: Flags [S], seq 1203..., length 0
14:21:08.115 IP 10.0.1.23.51544 &gt; 10.0.3.12.5432: Flags [S], seq 1203..., length 0   &lt;-- SYN retransmit, no reply</pre>
<p>האותיות בסוגריים הן flags של TCP. <code>[S]</code> הוא SYN, הבקשה לפתוח חיבור. <code>[S.]</code> הוא ה-SYN-ACK שאמור לחזור, <code>[.]</code> הוא ACK, <code>[P.]</code> נושא דאטה, <code>[F.]</code> סוגר בנימוס ו-<code>[R]</code> מאפס. כאן רואים SYN, ושנייה אחר כך שוב אותו SYN, בלי תשובה. משהו בדרך זורק אותו. <code>[R]</code> מיידי היה אומר שהפורט סגור, או שיש firewall שדוחה.</p>
<p>הפילטר יכול להיות כל מה שתרצה, ואפשר גם לשמור לכידה בשביל Wireshark:</p>
<pre>$ sudo tcpdump -i any -nn host 10.0.3.12 and tcp port 443
$ sudo tcpdump -i eth0 -nn -A 'tcp port 80 and (tcp[tcpflags] &amp; tcp-push != 0)'   # HTTP payloads
$ sudo tcpdump -i eth0 -w /tmp/cap.pcap port 53     # save, open later in Wireshark</pre>
<p>אם החשד נופל על ה-firewall של המכונה הזו עצמה, הדפס את החוקים שלו:</p>
<pre>$ sudo iptables -L -n -v --line-numbers | head -20
Chain INPUT (policy DROP 1840 packets, 110K bytes)
num  pkts bytes target  prot opt in  out source     destination
1    2.1M  890M ACCEPT  all  --  lo  *   0.0.0.0/0  0.0.0.0/0
2    9.8M  6.1G ACCEPT  all  --  *   *   0.0.0.0/0  0.0.0.0/0  ctstate RELATED,ESTABLISHED
3     412 24720 ACCEPT  tcp  --  *   *   0.0.0.0/0  0.0.0.0/0  tcp dpt:22
$ sudo ufw status verbose
$ sudo nft list ruleset           # modern distros: iptables is often a wrapper over nftables</pre>
<p>המילים שמחפשים נמצאות בשורה השנייה: <code>policy DROP</code>. כל מה שלא הותר במפורש למטה נזרק בשקט, ובדיוק כך נראה timeout מהצד השני. תלוי בהפצה, ייתכן שהחוקים מנוהלים על ידי <code>ufw</code> או <code>nft</code>.</p>
<blockquote>⚠️ טיפ לפרודקשן: תמיד הרץ את tcpdump עם <code>-nn</code>, אחרת הוא מתחיל לתרגם שמות ומייצר תעבורת DNS משלו. בשרת עמוס הוסף פילטר והגבלת כמות עם <code>-c</code>. ולפני שאתה נוגע בחוקי firewall דרך SSH, תזמן לעצמך חילוץ: <code>sudo at now + 5 min &lt;&lt;&lt; "ufw disable"</code>.</blockquote>
<p>אז מי צדק בוויכוח שלנו? צוות ה-database ראה שאף אחד לא מתחבר, והאפליקציה באמת ניסתה. שניהם אמרו אמת: ה-SYNs יצאו ולא הגיעו, כי firewall בדרך זרק אותם. הספיקו לזה שלוש שאלות, מלמטה למעלה: כתובת, שם, פורט. כדי לתרגל את השיטה המלאה המשך אל <a href="#/lesson/net-troubleshooting">פתרון תקלות רשת</a>, ואם השם היה החוליה החלשה, אל <a href="#/lesson/net-dns">DNS</a>.</p>`
      }
    }
  ],
  diagram: "Bottom-up checklist (stop at the first failure):\n 1. ip -br a / ip r        → do I have an IP & a route?\n 2. getent hosts / dig     → does the name resolve (to the right IP)?\n 3. ping / mtr             → is the host reachable? (ICMP may be blocked)\n 4. nc -zv host port       → TCP open? refused = nobody listening, timeout = firewall\n 5. ss -tulpn (server)     → listening on 0.0.0.0 or only 127.0.0.1?\n 6. curl -v -w timings     → TLS ok? HTTP code? where is the time spent?\n 7. tcpdump -nn            → what packets actually flow?",
  handsOn: [
    { cmd: "sudo ss -tulpn", what: { en: "Every listening TCP/UDP socket with the owning process and bind address.", he: "כל socket מאזין ב-TCP/UDP עם התהליך שמחזיק אותו וכתובת ה-bind." } },
    { cmd: "ip -br a && ip r", what: { en: "Brief view of interfaces/IPs, then the routing table (look for the default route).", he: "תצוגה מקוצרת של ממשקים ו-IPs, ואז טבלת הניתוב (לחפש את ה-default route)." } },
    { cmd: "nc -zv -w 3 db.internal 5432", what: { en: "Check if a TCP port is open with a 3s timeout — refused vs timed out tells you a lot.", he: "בודק אם פורט TCP פתוח עם timeout של 3 שניות — refused מול timed out אומר המון." } },
    { cmd: "curl -s -o /dev/null -w 'dns=%{time_namelookup} connect=%{time_connect} tls=%{time_appconnect} ttfb=%{time_starttransfer} total=%{time_total} code=%{http_code}\\n' https://example.com", what: { en: "Break an HTTP request's latency into DNS, TCP, TLS, time-to-first-byte and total.", he: "מפרק את ה-latency של בקשת HTTP ל-DNS, TCP, TLS, time-to-first-byte וסה\"כ." } },
    { cmd: "curl -sv --resolve api.example.com:443:10.0.1.50 https://api.example.com/health", what: { en: "Send a request to one specific backend IP while keeping the right Host/SNI — bypass the LB/DNS.", he: "שולח בקשה ל-IP של backend ספציפי עם ה-Host/SNI הנכונים — עוקף את ה-LB וה-DNS." } },
    { cmd: "dig +short api.example.com @1.1.1.1", what: { en: "Resolve a name via a specific public resolver — compare with your local resolver to spot DNS issues.", he: "מתרגם שם דרך resolver ציבורי מסוים — משווים ל-resolver המקומי כדי לזהות בעיות DNS." } },
    { cmd: "getent hosts db.internal", what: { en: "Resolve exactly like applications do (honors /etc/hosts and nsswitch).", he: "מתרגם בדיוק כמו שאפליקציות עושות (כולל /etc/hosts ו-nsswitch)." } },
    { cmd: "mtr -rwc 100 api.example.com", what: { en: "Per-hop loss and latency report over 100 probes — find where packets get lost.", he: "דוח איבוד פקטות ו-latency לכל hop על 100 בדיקות — למצוא איפה פקטות הולכות לאיבוד." } },
    { cmd: "sudo tcpdump -i any -nn -c 50 host 10.0.3.12 and port 5432", what: { en: "Capture 50 packets to/from a DB host on port 5432 — see SYNs, resets, retransmits.", he: "לוכד 50 פקטות מ/אל שרת DB בפורט 5432 — רואים SYNs, resets ו-retransmits." } },
    { cmd: "ss -tan | awk 'NR>1 {print $1}' | sort | uniq -c | sort -rn", what: { en: "Count TCP connections by state (ESTAB, TIME-WAIT, CLOSE-WAIT...). Lots of CLOSE-WAIT = app not closing sockets.", he: "סופר חיבורי TCP לפי state (ESTAB, TIME-WAIT, CLOSE-WAIT...). הרבה CLOSE-WAIT = האפליקציה לא סוגרת sockets." } }
  ],
  mnemonic: {
    en: "\"ss -tulpn\" reads like 'tulip-n' 🌷 — Tcp, Udp, Listening, Process, Numeric. Debug order bottom-up: \"I Really Do Need Coffee Today\" — Ip, Route, Dig, Nc, Curl, Tcpdump.",
    he: "ss -tulpn = \"טוליפ-N\" 🌷. וסדר הדיבאג מלמטה למעלה: IP ← route ← DNS ← פורט ← אפליקציה ← פקטות. \"אני רוצה דואר, נו, כבר, תכף\" — ip, route, dig, nc, curl, tcpdump."
  },
  pitfalls: [
    { en: "Concluding a host is down because ping fails — ICMP is commonly blocked. Test the actual port with nc or curl.", he: "להסיק שהשרת למטה כי ping נכשל — ICMP חסום הרבה פעמים. תבדוק את הפורט עצמו עם nc או curl." },
    { en: "Using dig to debug what the app sees — dig bypasses /etc/hosts. Use getent hosts.", he: "להשתמש ב-dig כדי להבין מה האפליקציה רואה — dig עוקף את /etc/hosts. תשתמש ב-getent hosts." },
    { en: "Service bound to 127.0.0.1 and wondering why it's unreachable from other hosts — check the Local Address column in ss.", he: "שירות שמאזין על 127.0.0.1 ותוהים למה אי אפשר להגיע אליו משרתים אחרים — תבדוק את עמודת Local Address ב-ss." },
    { en: "Running tcpdump without -nn and filters on a busy server — it floods your terminal and generates its own DNS lookups.", he: "להריץ tcpdump בלי -nn ובלי פילטרים על שרת עמוס — מציף את הטרמינל ומייצר lookups של DNS משלו." }
  ],
  interview: [
    { q: { en: "An app can't connect to a database. How do you troubleshoot from the app host?", he: "אפליקציה לא מצליחה להתחבר ל-DB. איך מדבגים מהשרת של האפליקציה?" },
      a: { en: "Resolve the DB name (getent hosts / dig) and verify the IP; nc -zv host port: 'refused' means reachable but nothing listening (check ss -tlnp on the DB and its bind address), 'timeout' means filtered (security groups, NACLs, iptables, routing — ip r get). If TCP works, test auth/TLS with the real client (psql) and check DB logs and max_connections. tcpdump confirms whether SYNs get answered.", he: "מתרגמים את שם ה-DB (getent hosts / dig) ומוודאים את ה-IP; nc -zv host port: 'refused' = נגיש אבל אף אחד לא מאזין (לבדוק ss -tlnp על ה-DB ואת כתובת ה-bind), 'timeout' = מסונן (security groups, NACLs, iptables, routing — ip r get). אם TCP עובד, בודקים auth/TLS עם ה-client האמיתי (psql) ומסתכלים בלוגים של ה-DB וב-max_connections. tcpdump מאשר אם ה-SYNs מקבלים תשובה." } },
    { q: { en: "What's the difference between 'connection refused' and 'connection timed out'?", he: "מה ההבדל בין 'connection refused' ל-'connection timed out'?" },
      a: { en: "Refused: the target host answered with a TCP RST — it's reachable but no process listens on that port (or a firewall REJECTs). Timed out: no answer at all — packets are dropped by a firewall/security group, routing is broken or the host is down.", he: "Refused: השרת ענה עם TCP RST — הוא נגיש אבל אף תהליך לא מאזין על הפורט (או firewall עם REJECT). Timed out: אין תשובה בכלל — הפקטות נזרקות ע\"י firewall/security group, ה-routing שבור או שהשרת למטה." } },
    { q: { en: "A request is slow. How do you tell if it's the network or the server?", he: "בקשה איטית. איך יודעים אם זו הרשת או השרת?" },
      a: { en: "curl -w with time_namelookup, time_connect, time_appconnect and time_starttransfer. If DNS/connect/TLS are small and TTFB is large, the server is slow to produce the response. If connect is large, it's network latency or SYN backlog/packet loss (check mtr). Compare from a host closer to the server.", he: "curl -w עם time_namelookup, time_connect, time_appconnect ו-time_starttransfer. אם DNS/connect/TLS קטנים ו-TTFB גדול — השרת איטי בייצור התשובה. אם connect גדול — latency ברשת או backlog של SYN/איבוד פקטות (לבדוק עם mtr). משווים מול שרת שקרוב יותר." } }
  ],
  quiz: [
    { q: { en: "ss shows 'LISTEN 127.0.0.1:6379'. A remote client gets 'connection refused'. Why?", he: "ss מראה 'LISTEN 127.0.0.1:6379'. client מרוחק מקבל 'connection refused'. למה?" },
      options: [ { en: "Redis is down", he: "Redis למטה" }, { en: "Redis listens only on loopback, so the external interface has no listener on 6379", he: "Redis מאזין רק על loopback, אז בממשק החיצוני אין מאזין על 6379" }, { en: "DNS is broken", he: "DNS שבור" }, { en: "The security group drops the packets", he: "ה-security group זורק את הפקטות" } ],
      answer: 1, explain: { en: "Bound to 127.0.0.1 = only local connections. A dropping firewall would cause a timeout, not a refusal.", he: "bind ל-127.0.0.1 = רק חיבורים מקומיים. firewall שזורק היה גורם ל-timeout, לא ל-refused." } },
    { q: { en: "Which command resolves a hostname the same way applications do, including /etc/hosts?", he: "איזו פקודה מתרגמת hostname בדיוק כמו אפליקציות, כולל /etc/hosts?" },
      options: [ { en: "dig", he: "dig" }, { en: "getent hosts", he: "getent hosts" }, { en: "nslookup", he: "nslookup" }, { en: "host", he: "host" } ],
      answer: 1, explain: { en: "dig, host and nslookup query DNS servers directly. getent uses the system resolver (nsswitch: files, then dns).", he: "dig, host ו-nslookup שואלים שרתי DNS ישירות. getent משתמש ב-resolver של המערכת (nsswitch: קודם files, אחר כך dns)." } },
    { q: { en: "curl timing shows connect=0.02s, tls=0.05s, ttfb=2.8s. Where is the bottleneck?", he: "ה-timing של curl מראה connect=0.02s, tls=0.05s, ttfb=2.8s. איפה צוואר הבקבוק?" },
      options: [ { en: "DNS", he: "DNS" }, { en: "Network latency", he: "latency ברשת" }, { en: "Server-side processing", he: "עיבוד בצד השרת" }, { en: "TLS handshake", he: "ה-TLS handshake" } ],
      answer: 2, explain: { en: "Connection and TLS were fast; the server took ~2.7s after the request was sent to return the first byte.", he: "החיבור וה-TLS היו מהירים; השרת לקח בערך 2.7 שניות מרגע שליחת הבקשה עד הבייט הראשון." } },
    { q: { en: "tcpdump shows repeated [S] packets to port 5432 with no reply. Most likely?", he: "tcpdump מראה פקטות [S] חוזרות לפורט 5432 בלי תשובה. מה הכי סביר?" },
      options: [ { en: "Postgres is overloaded with queries", he: "Postgres עמוס בשאילתות" }, { en: "A firewall/security group is dropping the SYNs", he: "firewall/security group זורק את ה-SYNs" }, { en: "Wrong password", he: "סיסמה שגויה" }, { en: "The port is closed and sending resets", he: "הפורט סגור ושולח resets" } ],
      answer: 1, explain: { en: "SYN retransmits with no SYN-ACK or RST = packets vanish on the way. A closed port would answer with [R].", he: "retransmit של SYN בלי SYN-ACK ובלי RST = פקטות נעלמות בדרך. פורט סגור היה עונה עם [R]." } }
  ],
  playground: "terminal",
  related: ["net-troubleshooting", "net-dns", "linux-ssh-remote"]
});

/* ============================== 7. DISKS & STORAGE ============================== */
INFRA.lessons.push({
  id: "linux-disks-storage",
  track: "linux",
  order: 7,
  icon: "💽",
  level: 2,
  minutes: 15,
  title: { en: "Disks & storage: df, du, lsblk, mount, inodes", he: "דיסקים ואחסון: df, du, lsblk, mount, inodes" },
  tldr: {
    en: "df tells you a filesystem is full, du tells you which directory is to blame — and when they disagree, a process is holding a deleted file open.",
    he: "df אומר לך שה-filesystem מלא, du אומר לך איזו תיקייה אשמה — וכשהם לא מסכימים, יש תהליך שמחזיק קובץ מחוק פתוח."
  },
  intro: {
    en: `<p>An alert says the disk is almost full. You find the culprit quickly, a 20GB log file, delete it, and check again. Nothing has changed. The file is gone, <code>ls</code> doesn't show it, and the disk is exactly as full as before.</p><p>It feels like a bug, but Linux is doing just what it promised. To see why, you need to know the difference between a file's name and the file itself. In this lesson we'll find what's eating a disk, get those 20GB back without restarting anything, add a new disk that survives a reboot, and end with a checklist for the day the disk hits 100%.</p>`,
    he: `<p>הגיע alert: הדיסק כמעט מלא. אתה מוצא מהר את האשם, קובץ לוג של 20GB, מוחק אותו ובודק שוב. שום דבר לא השתנה. הקובץ איננו, <code>ls</code> לא מציג אותו, והדיסק מלא בדיוק כמו קודם.</p><p>זה מרגיש כמו באג, אבל Linux עושה בדיוק את מה שהבטיח. כדי להבין למה, צריך להכיר את ההבדל בין השם של הקובץ לבין הקובץ עצמו. בשיעור הזה נמצא מה אוכל את הדיסק, נחזיר את ה-20GB האלה בלי להפעיל מחדש כלום, נוסיף דיסק חדש ששורד reboot, ונסיים ברשימת בדיקות ליום שבו הדיסק מגיע ל-100%.</p>`
  },
  analogy: {
    en: "df is the parking garage's sign at the entrance: 'FULL'. du is walking every floor counting cars. Sometimes the sign says full but you count empty spots — because some cars were 'deleted' from the registry yet are still physically parked, their drivers (processes) still holding the keys. Until the driver leaves, the spot isn't free. Inodes are the number of parking tickets: you can run out of tickets while spots are still free.",
    he: "df זה השלט בכניסה לחניון: 'מלא'. du זה ללכת בכל קומה ולספור מכוניות. לפעמים השלט אומר מלא אבל אתה סופר מקומות פנויים — כי חלק מהמכוניות 'נמחקו' מהרישום אבל עדיין חונות פיזית, והנהגים שלהן (תהליכים) עדיין מחזיקים את המפתחות. עד שהנהג יוצא, המקום לא מתפנה. inodes זה מספר כרטיסי החניה: אפשר שייגמרו הכרטיסים כשיש עוד מקום."
  },
  sections: [
    {
      h: { en: "How full is it, and what filled it?", he: "כמה הוא מלא, ומה מילא אותו?" },
      body: {
        en: `<p>These are two different questions, and each has its own command. <code>df</code> asks the <em>filesystem</em> how many blocks are in use, and the answer is immediate:</p>
<pre>$ df -h
Filesystem      Size  Used Avail Use% Mounted on
/dev/nvme0n1p1   50G   48G  2.0G  97% /
/dev/nvme1n1    200G   61G  140G  31% /var/lib/docker
tmpfs           3.9G  1.2M  3.9G   1% /run
$ df -h /var/log                 # which filesystem holds this path?</pre>
<p>The root filesystem is at 97%, while the disk that holds Docker's data has plenty of room. That's worth noticing, because freeing space on the wrong disk is a common waste of time. When you aren't sure which one holds a certain path, give the path to <code>df</code>, as in the last line.</p>
<p>Now, what filled it? <code>du</code> walks through the directories and adds up the sizes of the files it meets, so on a big tree it takes a while:</p>
<pre>$ sudo du -sh /var/* 2&gt;/dev/null | sort -h | tail -5
1.1G    /var/cache
3.4G    /var/lib
29G     /var/log
$ sudo du -xh --max-depth=1 / 2&gt;/dev/null | sort -h | tail
$ sudo ncdu -x /                 # interactive: arrows to drill down, d to delete</pre>
<p>There it is: 29G under <code>/var/log</code>. We could read the list easily because <code>sort -h</code> understands sizes written with <code>K/M/G</code>. The <code>-x</code> flag keeps <code>du</code> on one filesystem. Without it, it also counts <code>/proc</code>, other disks and NFS. And <code>ncdu</code> does the same job interactively, so you can walk down into the big directories.</p>
<p>One detail saves confusion: ext4 reserves about 5% of the space for root by default. That's why <code>Used + Avail</code> may not add up to <code>Size</code>, and why root can still write when ordinary users already get "No space left on device".</p>
<p>So <code>df</code> and <code>du</code> look at the same disk from two sides. What does it mean when they disagree?</p>`,
        he: `<p>אלה שתי שאלות שונות, ולכל אחת יש פקודה משלה. <code>df</code> שואל את ה-<em>filesystem</em> כמה בלוקים בשימוש, והתשובה מיידית:</p>
<pre>$ df -h
Filesystem      Size  Used Avail Use% Mounted on
/dev/nvme0n1p1   50G   48G  2.0G  97% /
/dev/nvme1n1    200G   61G  140G  31% /var/lib/docker
tmpfs           3.9G  1.2M  3.9G   1% /run
$ df -h /var/log                 # which filesystem holds this path?</pre>
<p>ה-filesystem של השורש נמצא ב-97%, ואילו בדיסק של Docker יש הרבה מקום. כדאי לשים לב לזה, כי לפנות מקום בדיסק הלא נכון זה בזבוז זמן נפוץ. כשאתה לא בטוח על איזה דיסק יושב נתיב מסוים, תן את הנתיב ל-<code>df</code>, כמו בשורה האחרונה.</p>
<p>ועכשיו, מה מילא אותו? <code>du</code> עובר על התיקיות ומסכם את הגדלים של הקבצים שהוא פוגש, ולכן בעץ גדול זה לוקח זמן:</p>
<pre>$ sudo du -sh /var/* 2&gt;/dev/null | sort -h | tail -5
1.1G    /var/cache
3.4G    /var/lib
29G     /var/log
$ sudo du -xh --max-depth=1 / 2&gt;/dev/null | sort -h | tail
$ sudo ncdu -x /                 # interactive: arrows to drill down, d to delete</pre>
<p>הנה זה: 29G תחת <code>/var/log</code>. קל היה לקרוא את הרשימה כי <code>sort -h</code> מבין גדלים שכתובים עם <code>K/M/G</code>. הדגל <code>-x</code> משאיר את <code>du</code> ב-filesystem אחד. בלעדיו הוא סופר גם את <code>/proc</code>, דיסקים אחרים ו-NFS. ו-<code>ncdu</code> עושה את אותה עבודה באופן אינטראקטיבי, כך שאפשר לצלול לתוך התיקיות הגדולות.</p>
<p>פרט אחד חוסך בלבול: ext4 שומר כברירת מחדל בערך 5% מהמקום ל-root. בגלל זה <code>Used + Avail</code> לא תמיד מסתכם ל-<code>Size</code>, ובגלל זה root עדיין יכול לכתוב כשמשתמשים רגילים כבר מקבלים "No space left on device".</p>
<p>אז <code>df</code> ו-<code>du</code> מסתכלים על אותו דיסק משני צדדים. מה זה אומר כשהם לא מסכימים?</p>`
      }
    },
    {
      h: { en: "The file is gone, so why is the disk still full?", he: "הקובץ נמחק, אז למה הדיסק עדיין מלא?" },
      body: {
        en: `<p>This is our opening mystery. You ran <code>rm</code> on a 20GB log, <code>du</code> dropped by 20GB, and <code>df</code> didn't move. The reason is that <code>rm</code> removes only the <em>name</em>. The data itself, the inode and its blocks, is released when the last name is gone <strong>and</strong> no process holds the file open. The application that writes the log still has it open, and keeps on writing to it.</p>
<p>So we need to find files that are open but have no name. <code>lsof +L1</code> lists exactly those, files with a link count smaller than 1:</p>
<pre>$ sudo lsof +L1
COMMAND  PID     USER  FD  TYPE DEVICE    SIZE/OFF NLINK  NODE NAME
java    4121      app  7w   REG  259,1 21474836480     0 39321 /var/log/api/app.log (deleted)
$ sudo ls -l /proc/4121/fd/7
l-wx------ 1 app app 64 Nov 12 14:30 7 -&gt; /var/log/api/app.log (deleted)</pre>
<p>Process 4121 holds a file of 21474836480 bytes, which are our 20GB, marked <code>(deleted)</code>. Its file descriptor is number 7. We could restart or reload the process, and it would open a new file. But if this is a bad moment for a restart, we can empty the file through the back door that the kernel keeps in <code>/proc/PID/fd/N</code>:</p>
<pre>$ sudo truncate -s 0 /proc/4121/fd/7     # free the space WITHOUT restarting
$ df -h /
/dev/nvme0n1p1   50G   28G   22G  56% /</pre>
<p>From 97% to 56%, and the process didn't notice a thing.</p>
<blockquote>⚠️ Production tip: to empty a log that's in use, <strong>truncate it, don't delete it</strong>. Either <code>: &gt; /var/log/api/app.log</code> or <code>truncate -s 0 file</code> will do. The process keeps its file descriptor, the space is free at once, and nobody gets paged twice.</blockquote>
<p>Sometimes, though, there's nothing left to clean, and the honest answer is a bigger disk.</p>`,
        he: `<p>זו התעלומה שפתחנו איתה. עשית <code>rm</code> ללוג של 20GB, <code>du</code> ירד ב-20GB, ו-<code>df</code> לא זז. הסיבה היא ש-<code>rm</code> מוחק רק את ה<em>שם</em>. הנתונים עצמם, ה-inode והבלוקים שלו, משתחררים כשהשם האחרון נעלם <strong>וגם</strong> אף תהליך לא מחזיק את הקובץ פתוח. האפליקציה שכותבת את הלוג עדיין מחזיקה אותו, וממשיכה לכתוב אליו.</p>
<p>אז צריך למצוא קבצים פתוחים שאין להם שם. הפקודה <code>lsof +L1</code> מציגה בדיוק אותם, קבצים שה-link count שלהם קטן מ-1:</p>
<pre>$ sudo lsof +L1
COMMAND  PID     USER  FD  TYPE DEVICE    SIZE/OFF NLINK  NODE NAME
java    4121      app  7w   REG  259,1 21474836480     0 39321 /var/log/api/app.log (deleted)
$ sudo ls -l /proc/4121/fd/7
l-wx------ 1 app app 64 Nov 12 14:30 7 -&gt; /var/log/api/app.log (deleted)</pre>
<p>תהליך 4121 מחזיק קובץ של 21474836480 bytes, שהם ה-20GB שלנו, עם הסימון <code>(deleted)</code>. ה-file descriptor שלו הוא מספר 7. אפשר לעשות לתהליך restart או reload, והוא יפתח קובץ חדש. אבל אם זה רגע רע ל-restart, אפשר לרוקן את הקובץ דרך הדלת האחורית שה-kernel שומר ב-<code>/proc/PID/fd/N</code>:</p>
<pre>$ sudo truncate -s 0 /proc/4121/fd/7     # free the space WITHOUT restarting
$ df -h /
/dev/nvme0n1p1   50G   28G   22G  56% /</pre>
<p>ירדנו מ-97% ל-56%, והתהליך לא הרגיש כלום.</p>
<blockquote>⚠️ טיפ לפרודקשן: כדי לרוקן לוג שנמצא בשימוש, <strong>עושים לו truncate ולא מוחקים</strong>. אפשר עם <code>: &gt; /var/log/api/app.log</code> או עם <code>truncate -s 0 file</code>. התהליך שומר על ה-file descriptor שלו, המקום מתפנה מיד, ואף אחד לא מקבל page פעמיים.</blockquote>
<p>אבל לפעמים כבר אין מה לנקות, והתשובה הכנה היא דיסק גדול יותר.</p>`
      }
    },
    {
      h: { en: "Adding a disk that's still there after a reboot", he: "להוסיף דיסק שיישאר גם אחרי reboot" },
      body: {
        en: `<p>You attached a new volume in the cloud console. On the server it's only a raw device, and <code>lsblk -f</code> shows it at the bottom, with no filesystem and no mount point:</p>
<pre>$ lsblk -f
NAME        FSTYPE LABEL UUID                                 MOUNTPOINTS
nvme0n1
└─nvme0n1p1 ext4   root  3b1c...-a7e2                         /
nvme1n1     xfs          9f02...-11cd                         /var/lib/docker
nvme2n1                                                       (new, empty EBS volume)</pre>
<p>To make it usable we create a filesystem on it with <code>mkfs</code>, and then <strong>mount</strong> it, which means attaching it to a directory in the tree. Check the device name twice, because <code>mkfs</code> erases whatever was there:</p>
<pre>$ sudo mkfs.xfs /dev/nvme2n1
$ sudo mkdir -p /data &amp;&amp; sudo mount /dev/nvme2n1 /data
$ sudo blkid /dev/nvme2n1
/dev/nvme2n1: UUID="5e7a...-c901" TYPE="xfs"</pre>
<p>It works, but only until the next reboot. To make it permanent, add a line to <code>/etc/fstab</code>, the list of what to mount at boot, and test that line right away:</p>
<pre>$ echo 'UUID=5e7a...-c901  /data  xfs  defaults,nofail,noatime  0 2' | sudo tee -a /etc/fstab
$ sudo umount /data &amp;&amp; sudo mount -a &amp;&amp; findmnt /data   # TEST fstab before rebooting!</pre>
<p>The fields are <code>device mountpoint fstype options dump fsck-order</code>. Two choices here are deliberate. We wrote the <strong>UUID</strong> and not <code>/dev/nvme2n1</code>, because device names can change between boots, especially in the cloud. And <code>nofail</code> lets the machine boot even if the volume is missing. Without it, the server stops in emergency mode, and you'll need a serial console to rescue it.</p>
<p>The last command is your safety net: <code>mount -a</code> mounts everything in the file, so a typo shows up now and not during a reboot. To see what's mounted and with which options (<code>ro</code>, <code>noexec</code> and so on), use <code>findmnt</code> or <code>mount | column -t</code>.</p>
<p>Now you have plenty of gigabytes. Can a disk be full even so?</p>`,
        he: `<p>חיברת volume חדש דרך הקונסולה של הענן. בשרת הוא רק device גולמי, ו-<code>lsblk -f</code> מציג אותו בתחתית, בלי filesystem ובלי mount point:</p>
<pre>$ lsblk -f
NAME        FSTYPE LABEL UUID                                 MOUNTPOINTS
nvme0n1
└─nvme0n1p1 ext4   root  3b1c...-a7e2                         /
nvme1n1     xfs          9f02...-11cd                         /var/lib/docker
nvme2n1                                                       (new, empty EBS volume)</pre>
<p>כדי שאפשר יהיה להשתמש בו יוצרים עליו filesystem עם <code>mkfs</code>, ואז עושים לו <strong>mount</strong>, כלומר מחברים אותו לתיקייה בעץ. בדוק פעמיים את שם ה-device, כי <code>mkfs</code> מוחק את מה שהיה שם:</p>
<pre>$ sudo mkfs.xfs /dev/nvme2n1
$ sudo mkdir -p /data &amp;&amp; sudo mount /dev/nvme2n1 /data
$ sudo blkid /dev/nvme2n1
/dev/nvme2n1: UUID="5e7a...-c901" TYPE="xfs"</pre>
<p>זה עובד, אבל רק עד ה-reboot הבא. כדי שזה יהיה קבוע מוסיפים שורה ל-<code>/etc/fstab</code>, הרשימה של מה שעושים לו mount ב-boot, ובודקים את השורה מיד:</p>
<pre>$ echo 'UUID=5e7a...-c901  /data  xfs  defaults,nofail,noatime  0 2' | sudo tee -a /etc/fstab
$ sudo umount /data &amp;&amp; sudo mount -a &amp;&amp; findmnt /data   # TEST fstab before rebooting!</pre>
<p>השדות הם <code>device mountpoint fstype options dump fsck-order</code>. שתי בחירות כאן הן מכוונות. כתבנו את ה-<strong>UUID</strong> ולא את <code>/dev/nvme2n1</code>, כי שמות של devices יכולים להשתנות בין boots, במיוחד בענן. ו-<code>nofail</code> מאפשר למכונה לעלות גם אם ה-volume חסר. בלעדיו השרת נעצר ב-emergency mode, ותצטרך serial console כדי לחלץ אותו.</p>
<p>הפקודה האחרונה היא רשת הביטחון שלך: <code>mount -a</code> עושה mount לכל מה שבקובץ, ולכן טעות הקלדה מתגלה עכשיו ולא באמצע reboot. כדי לראות מה מחובר ועם אילו options (<code>ro</code>, <code>noexec</code> וכדומה), השתמש ב-<code>findmnt</code> או ב-<code>mount | column -t</code>.</p>
<p>עכשיו יש לך הרבה גיגות. האם דיסק יכול להיות מלא גם ככה?</p>`
      }
    },
    {
      h: { en: "Full with room to spare, and a plan for 100%", he: "מלא כשיש מקום, ותוכנית ליום של 100%" },
      body: {
        en: `<p>Yes, it can. The error says there's no space, and more than half of the disk is free:</p>
<pre>$ touch /var/tmp/x
touch: cannot touch '/var/tmp/x': No space left on device
$ df -h /var  → 40% used    $ df -i /var
Filesystem      Inodes   IUsed IFree IUse% Mounted on
/dev/nvme0n1p1 3276800 3276800     0  100% /</pre>
<p>What ran out is the <strong>inodes</strong>. Every file uses one, for its metadata: owner, permissions and pointers to its blocks. On ext4 their number is fixed when the filesystem is created. Millions of tiny files, such as PHP sessions, a mail queue or cache shards, can use them all up while gigabytes are still free. So instead of looking for big files, look for the directory with the <em>most</em> files:</p>
<pre>$ sudo find /var -xdev -type f | cut -d/ -f2-4 | sort | uniq -c | sort -rn | head -3
3104221 var/lib/php</pre>
<p>Three million PHP session files. Now we have everything we need for a plan. When <code>/</code> hits 100%, go in this order:</p>
<ol>
<li>Run <code>df -h</code> and <code>df -i</code>. Is it blocks or inodes?</li>
<li>Run <code>du -xh --max-depth=1 / | sort -h</code> and go down into the biggest directory, or use <code>ncdu -x /</code>.</li>
<li>Look for single huge files: <code>find / -xdev -type f -size +1G -exec ls -lh {} +</code>.</li>
<li>If the numbers don't match, check for deleted files that are still open, with <code>lsof +L1</code>.</li>
<li>Take the quick wins: <code>journalctl --vacuum-size=500M</code>, <code>docker system prune</code>, <code>apt-get clean</code>, and truncate the logs that ran wild.</li>
<li>Fix the cause, whether it's logrotate, the log level or the retention, and add an alert at 80%.</li>
</ol>
<p>The last step is the one people skip, and then they meet the same alert again.</p>
<blockquote>💡 Real world: a full disk rarely looks like a full disk. It looks like Postgres refusing to write, Docker failing to pull an image, or an SSH login that hangs because bash can't write its history. In any strange incident, run <code>df -h</code> early.</blockquote>
<p>What should stay with you is the distinction from the beginning: a name isn't the file. <code>du</code> counts what has a name, <code>df</code> counts what takes up space, and <code>lsof +L1</code> explains the gap. To make sure a log never gets that big again, continue to <a href="#/lesson/linux-systemd-logs">systemd and logs</a>. And if the disk isn't full but <em>slow</em>, go on to <a href="#/lesson/linux-performance-60s">performance in 60 seconds</a>.</p>`,
        he: `<p>כן, הוא יכול. השגיאה אומרת שאין מקום, ויותר מחצי הדיסק פנוי:</p>
<pre>$ touch /var/tmp/x
touch: cannot touch '/var/tmp/x': No space left on device
$ df -h /var  → 40% used    $ df -i /var
Filesystem      Inodes   IUsed IFree IUse% Mounted on
/dev/nvme0n1p1 3276800 3276800     0  100% /</pre>
<p>מה שנגמר הוא ה-<strong>inodes</strong>. כל קובץ משתמש באחד בשביל המטא-דאטה שלו: owner, הרשאות ומצביעים לבלוקים. ב-ext4 המספר שלהם נקבע ברגע שיוצרים את ה-filesystem. מיליוני קבצים קטנטנים, כמו sessions של PHP, תור מיילים או cache shards, יכולים לגמור את כולם כשיש עוד גיגות פנויים. לכן במקום לחפש קבצים גדולים, מחפשים את התיקייה עם <em>הכי הרבה</em> קבצים:</p>
<pre>$ sudo find /var -xdev -type f | cut -d/ -f2-4 | sort | uniq -c | sort -rn | head -3
3104221 var/lib/php</pre>
<p>שלושה מיליון קבצים של sessions ב-PHP. עכשיו יש לנו כל מה שצריך לתוכנית. כש-<code>/</code> מגיע ל-100%, הולכים לפי הסדר הזה:</p>
<ol>
<li>הרץ <code>df -h</code> ו-<code>df -i</code>. נגמרו הבלוקים או ה-inodes?</li>
<li>הרץ <code>du -xh --max-depth=1 / | sort -h</code> ורד לתוך התיקייה הגדולה ביותר, או השתמש ב-<code>ncdu -x /</code>.</li>
<li>חפש קבצים בודדים ענקיים: <code>find / -xdev -type f -size +1G -exec ls -lh {} +</code>.</li>
<li>אם המספרים לא מסתדרים, חפש קבצים מחוקים שעדיין פתוחים, עם <code>lsof +L1</code>.</li>
<li>קח את הניצחונות המהירים: <code>journalctl --vacuum-size=500M</code>, <code>docker system prune</code>, <code>apt-get clean</code>, ו-truncate ללוגים שהשתוללו.</li>
<li>תקן את הסיבה, בין שהיא ב-logrotate, ב-log level או ב-retention, והוסף alert ב-80%.</li>
</ol>
<p>על השלב האחרון אנשים מדלגים, ואז הם פוגשים שוב את אותו alert.</p>
<blockquote>💡 מהשטח: דיסק מלא כמעט אף פעם לא נראה כמו דיסק מלא. הוא נראה כמו Postgres שמסרב לכתוב, כמו Docker שנכשל ב-pull, או כמו login ב-SSH שנתקע כי bash לא מצליח לכתוב את ה-history שלו. בכל תקלה מוזרה, הרץ <code>df -h</code> מוקדם.</blockquote>
<p>מה שצריך להישאר איתך הוא ההבחנה מההתחלה: השם הוא לא הקובץ. <code>du</code> סופר את מה שיש לו שם, <code>df</code> סופר את מה שתופס מקום, ו-<code>lsof +L1</code> מסביר את הפער. כדי שלוג לא יגדל ככה שוב, המשך אל <a href="#/lesson/linux-systemd-logs">systemd ולוגים</a>. ואם הדיסק לא מלא אלא <em>איטי</em>, המשך אל <a href="#/lesson/linux-performance-60s">ביצועים ב-60 שניות</a>.</p>`
      }
    }
  ],
  diagram: "df (asks the filesystem)        du (walks the tree)\n   used = all allocated blocks     used = sum of files it can SEE\n                 \\                 /\n                  diff = deleted files still held open\n                         → lsof +L1  → restart / truncate /proc/PID/fd/N\n\nfile name ──▶ inode (perms, owner, size, block ptrs) ──▶ data blocks",
  handsOn: [
    { cmd: "df -hT && df -i", what: { en: "Free space per filesystem with type, then inode usage — rule out both kinds of 'disk full'.", he: "מקום פנוי לכל filesystem כולל סוג, ואז שימוש ב-inodes — לשלול את שני סוגי ה'דיסק מלא'." } },
    { cmd: "sudo du -xh --max-depth=1 / 2>/dev/null | sort -h | tail -15", what: { en: "Biggest top-level directories on the root filesystem, sorted by human size.", he: "התיקיות הכי גדולות ברמה העליונה של /, ממוינות לפי גודל קריא." } },
    { cmd: "sudo find / -xdev -type f -size +1G -exec ls -lh {} + 2>/dev/null | sort -k5 -h", what: { en: "Every file over 1GB on the root filesystem, smallest to largest.", he: "כל קובץ מעל 1GB ב-filesystem של /, מהקטן לגדול." } },
    { cmd: "sudo lsof +L1", what: { en: "Deleted files still held open by processes — the reason df and du disagree.", he: "קבצים מחוקים שתהליכים עדיין מחזיקים פתוחים — הסיבה ש-df ו-du לא מסכימים." } },
    { cmd: "sudo truncate -s 0 /var/log/app/huge.log", what: { en: "Empty a live log file in place without breaking the writer's file descriptor.", he: "מרוקן קובץ לוג חי במקום, בלי לשבור את ה-file descriptor של מי שכותב אליו." } },
    { cmd: "lsblk -f", what: { en: "All block devices and partitions with filesystem type, UUID and mount point — spot the new unmounted volume.", he: "כל ה-block devices והמחיצות עם סוג filesystem, UUID ונקודת mount — לזהות volume חדש שלא mounted." } },
    { cmd: "sudo mount -a && findmnt --verify", what: { en: "Apply /etc/fstab and validate it — do this BEFORE rebooting after editing fstab.", he: "מחיל את /etc/fstab ומוודא אותו — לעשות את זה לפני reboot אחרי עריכת fstab." } },
    { cmd: "sudo ncdu -x /var", what: { en: "Interactive disk-usage browser for /var, staying on one filesystem.", he: "דפדפן אינטראקטיבי לשימוש בדיסק ב-/var, נשאר על filesystem אחד." } },
    { cmd: "sudo journalctl --vacuum-size=500M && sudo docker system prune -f", what: { en: "Two quick space wins: cap the systemd journal and remove unused Docker data.", he: "שני ניצחונות מהירים: להגביל את ה-journal ולמחוק דאטה לא בשימוש של Docker." } }
  ],
  mnemonic: {
    en: "\"df = Disk Free (the filesystem's opinion), du = Directory Usage (the files' opinion).\" When they argue, ask lsof +L1 — 'the ghost files'.",
    he: "\"df = מה ה-filesystem חושב, du = מה הקבצים חושבים.\" כשהם רבים — תשאל את lsof +L1, 'קבצי הרפאים'. ותזכור: מוחקים לוג חי עם truncate, לא עם rm."
  },
  pitfalls: [
    { en: "rm-ing a huge log that a process still writes to — space isn't freed until the process closes it. Truncate instead.", he: "לעשות rm ללוג ענק שתהליך עדיין כותב אליו — המקום לא מתפנה עד שהתהליך סוגר. תעשה truncate במקום." },
    { en: "Using /dev/sdX names in /etc/fstab — they can change across reboots. Use UUID= and add nofail for non-root volumes.", he: "להשתמש בשמות /dev/sdX ב-/etc/fstab — הם יכולים להשתנות בין reboots. תשתמש ב-UUID= ותוסיף nofail ל-volumes שאינם root." },
    { en: "Editing fstab and rebooting without mount -a — a typo means the server won't boot.", he: "לערוך fstab ולעשות reboot בלי mount -a — טעות הקלדה אחת והשרת לא עולה." },
    { en: "Seeing 'No space left on device' with free GBs and not checking df -i — inodes are exhausted.", he: "לראות 'No space left on device' כשיש גיגות פנויים ולא לבדוק df -i — נגמרו ה-inodes." }
  ],
  interview: [
    { q: { en: "df says the disk is 100% full but du only finds 50% used. What's going on?", he: "df אומר שהדיסק מלא ב-100% אבל du מוצא רק 50% בשימוש. מה קורה?" },
      a: { en: "Most likely deleted files still held open by a running process: the name is gone (du can't see it) but the blocks aren't freed (df counts them). Find them with lsof +L1, then restart/reload the process or truncate through /proc/PID/fd/N. Other causes: files hidden under a mount point, or du not run as root.", he: "כנראה קבצים מחוקים שתהליך רץ עדיין מחזיק פתוחים: השם נעלם (du לא רואה) אבל הבלוקים לא שוחררו (df סופר אותם). מוצאים עם lsof +L1, ואז restart/reload לתהליך או truncate דרך /proc/PID/fd/N. סיבות נוספות: קבצים שמוסתרים מתחת ל-mount point, או du שלא רץ כ-root." } },
    { q: { en: "What is an inode and how can you run out of them?", he: "מה זה inode ואיך אפשר שייגמרו?" },
      a: { en: "An inode is the on-disk structure holding a file's metadata (type, perms, owner, timestamps, size, pointers to data blocks) — everything except its name. ext4 allocates a fixed number at mkfs time; millions of small files can consume all inodes while blocks remain free, giving 'No space left on device'. Check with df -i.", he: "inode זה מבנה על הדיסק שמחזיק את המטא-דאטה של קובץ (סוג, הרשאות, owner, timestamps, גודל, מצביעים לבלוקים) — הכל חוץ מהשם. ext4 מקצה מספר קבוע ב-mkfs; מיליוני קבצים קטנים יכולים לגמור את כל ה-inodes כשעדיין יש בלוקים פנויים, ואז מקבלים 'No space left on device'. בודקים עם df -i." } },
    { q: { en: "How do you safely add a new data disk so it survives reboots?", he: "איך מוסיפים דיסק דאטה חדש בצורה בטוחה כך שישרוד reboot?" },
      a: { en: "Identify it with lsblk, mkfs it, mount it to test, get its UUID with blkid, add a UUID= line with nofail to /etc/fstab, then umount and mount -a (or findmnt --verify) to validate before any reboot.", he: "מזהים עם lsblk, עושים mkfs, עושים mount לבדיקה, לוקחים UUID עם blkid, מוסיפים שורת UUID= עם nofail ל-/etc/fstab, ואז umount ו-mount -a (או findmnt --verify) כדי לוודא לפני reboot." } }
  ],
  quiz: [
    { q: { en: "You deleted a 10GB log but df shows no change. What's the most likely reason?", he: "מחקת לוג של 10GB אבל df לא השתנה. מה הסיבה הכי סבירה?" },
      options: [ { en: "df caches results for an hour", he: "df שומר תוצאות בזיכרון לשעה" }, { en: "A process still has the file open", he: "תהליך עדיין מחזיק את הקובץ פתוח" }, { en: "The file went to the trash", he: "הקובץ עבר לסל המחזור" }, { en: "You need to run sync", he: "צריך להריץ sync" } ],
      answer: 1, explain: { en: "Blocks are freed only when the last link AND the last open fd are gone. lsof +L1 shows the culprit.", he: "בלוקים משתחררים רק כשה-link האחרון וגם ה-fd הפתוח האחרון נעלמים. lsof +L1 מראה את האשם." } },
    { q: { en: "'No space left on device' but df -h shows 40% used. What do you check next?", he: "'No space left on device' אבל df -h מראה 40% בשימוש. מה בודקים?" },
      options: [ { en: "free -m", he: "free -m" }, { en: "df -i", he: "df -i" }, { en: "lsblk", he: "lsblk" }, { en: "ulimit -n", he: "ulimit -n" } ],
      answer: 1, explain: { en: "Inode exhaustion produces the same error while blocks are still free.", he: "כשנגמרים ה-inodes מקבלים את אותה שגיאה למרות שיש בלוקים פנויים." } },
    { q: { en: "Why use UUID= instead of /dev/nvme1n1 in /etc/fstab?", he: "למה להשתמש ב-UUID= ולא ב-/dev/nvme1n1 ב-/etc/fstab?" },
      options: [ { en: "UUIDs mount faster", he: "UUID עושה mount מהר יותר" }, { en: "Device names can change between boots; UUIDs are stable", he: "שמות devices יכולים להשתנות בין boots; UUID יציב" }, { en: "fstab doesn't support /dev paths", he: "fstab לא תומך בנתיבי /dev" }, { en: "UUIDs enable encryption", he: "UUID מאפשר הצפנה" } ],
      answer: 1, explain: { en: "Enumeration order isn't guaranteed (especially with NVMe/EBS); the filesystem UUID always identifies the same volume.", he: "סדר הזיהוי לא מובטח (במיוחד עם NVMe/EBS); ה-UUID של ה-filesystem תמיד מזהה את אותו volume." } },
    { q: { en: "Best way to free space from a 30GB log that nginx is actively writing?", he: "מה הדרך הכי טובה לפנות מקום מלוג של 30GB ש-nginx כותב אליו כרגע?" },
      options: [ { en: "rm the file", he: "rm לקובץ" }, { en: "truncate -s 0 the file (then fix logrotate)", he: "truncate -s 0 לקובץ (ואז לתקן logrotate)" }, { en: "mv it to /tmp", he: "mv ל-/tmp" }, { en: "chmod 000 the file", he: "chmod 000 לקובץ" } ],
      answer: 1, explain: { en: "rm and mv (on the same FS) keep the space held by nginx's open fd. Truncate frees it immediately.", he: "rm ו-mv (באותו FS) משאירים את המקום תפוס דרך ה-fd הפתוח של nginx. truncate משחרר מיד." } }
  ],
  playground: "terminal",
  related: ["storage-io", "linux-files-navigation", "linux-systemd-logs", "linux-performance-60s"]
});

/* ============================== 8. SSH & REMOTE WORK ============================== */
INFRA.lessons.push({
  id: "linux-ssh-remote",
  track: "linux",
  order: 8,
  icon: "🔑",
  level: 2,
  minutes: 16,
  title: { en: "SSH & remote work: keys, config, rsync, tunnels, tmux", he: "SSH ועבודה מרחוק: מפתחות, config, rsync, מנהרות, tmux" },
  tldr: {
    en: "Use ed25519 keys and a ~/.ssh/config so every server is one short word away, move files with rsync, reach private services with -L/-J tunnels, and always work inside tmux so a dropped Wi-Fi doesn't kill a migration.",
    he: "משתמשים במפתחות ed25519 וב-~/.ssh/config כך שכל שרת במרחק מילה אחת, מעבירים קבצים עם rsync, מגיעים לשירותים פרטיים עם מנהרות -L/-J, ותמיד עובדים בתוך tmux כדי ש-WiFi שנפל לא יהרוג migration באמצע."
  },
  intro: {
    en: `<p>You're on a train, connected to a production server, and a database migration has been running for a while. The train enters a tunnel, the Wi-Fi drops, and the terminal freezes. Is the migration still running? Did it stop in the middle? You have no way of knowing until you're back online, and by then it will be too late to change anything.</p><p>SSH is the tool you'll use every day for years, and a few habits make the difference between a comfortable day and a bad one. In this lesson we'll set up a key, give every server a short name, copy files safely, reach a database that isn't open to the internet, and make sure that the next tunnel doesn't matter.</p>`,
    he: `<p>אתה ברכבת, מחובר לשרת פרודקשן, ו-migration של ה-database רץ כבר זמן מה. הרכבת נכנסת למנהרה, ה-Wi-Fi נופל, והטרמינל קופא. ה-migration עדיין רץ? הוא נעצר באמצע? אין לך דרך לדעת עד שתחזור לרשת, ואז כבר יהיה מאוחר לשנות משהו.</p><p>SSH הוא הכלי שתשתמש בו כל יום במשך שנים, וכמה הרגלים עושים את ההבדל בין יום נוח ליום רע. בשיעור הזה נגדיר מפתח, ניתן לכל שרת שם קצר, נעתיק קבצים בבטחה, נגיע ל-database שלא פתוח לאינטרנט, ונדאג שהמנהרה הבאה כבר לא תשנה.</p>`
  },
  analogy: {
    en: "Your SSH key pair is a padlock and its only key. You hand out copies of the padlock (public key) to every server — they bolt it on the door (authorized_keys). The key (private key) never leaves your pocket. A jump host is the building lobby you must pass through to reach the offices; port forwarding is a pneumatic tube through the lobby wall straight to one office's desk. tmux is leaving your desk with all papers open — when you come back, everything is exactly where you left it.",
    he: "זוג מפתחות SSH זה מנעול והמפתח היחיד שלו. אתה מחלק עותקים של המנעול (המפתח הציבורי) לכל שרת — הם מבריגים אותו על הדלת (authorized_keys). המפתח עצמו (הפרטי) לא יוצא לך מהכיס. jump host זה הלובי של הבניין שחייבים לעבור דרכו כדי להגיע למשרדים; port forwarding זה צינור דואר פנאומטי דרך הקיר של הלובי ישר לשולחן במשרד אחד. tmux זה לעזוב את השולחן עם כל הניירות פתוחים — כשאתה חוזר, הכל בדיוק איפה שהשארת."
  },
  sections: [
    {
      h: { en: "A key instead of a password", he: "מפתח במקום סיסמה" },
      body: {
        en: `<p>A password travels to the server, and can be guessed. A key works differently. You create a pair: a <strong>private key</strong> that never leaves your laptop, and a <strong>public key</strong> that you hand to every server. The server uses the public one to check that you hold the private one, without ever seeing it. Creating a pair and installing it takes two commands:</p>
<pre>$ ssh-keygen -t ed25519 -C "dev@laptop-2026" -f ~/.ssh/id_ed25519
Generating public/private ed25519 key pair.
Enter passphrase (empty for no passphrase): ********
Your public key has been saved in /home/dev/.ssh/id_ed25519.pub
$ ssh-copy-id -i ~/.ssh/id_ed25519.pub ubuntu@10.0.1.23
Number of key(s) added: 1</pre>
<p><strong>ed25519</strong> is the type of key to choose. It's short, fast and secure, and preferable to RSA. If something old forces you to use RSA, use 4096 bits. <code>ssh-copy-id</code> adds the <code>.pub</code> file to <code>~/.ssh/authorized_keys</code> on the server, with the right permissions. If you don't have it, this does the same: <code>cat ~/.ssh/id_ed25519.pub | ssh host 'cat &gt;&gt; ~/.ssh/authorized_keys'</code>.</p>
<p>Always give a laptop key a passphrase, so that a stolen laptop isn't a stolen server. You won't have to type it every time, because <code>ssh-agent</code> (or the Keychain on macOS) remembers it for you:</p>
<pre>$ eval "$(ssh-agent -s)" &amp;&amp; ssh-add ~/.ssh/id_ed25519   # type the passphrase once
$ ssh-add -l
256 SHA256:Xq3v...9ZQ dev@laptop-2026 (ED25519)
$ ssh -v ubuntu@10.0.1.23 2&gt;&amp;1 | grep -E "Offering|Authenticated|denied"</pre>
<p>The last line is for the day it doesn't work. <code>ssh -v</code>, up to <code>-vvv</code>, shows which keys were offered and what the server answered. The other half of the story is on the server, in <code>journalctl -u ssh</code> or <code>/var/log/auth.log</code>, and often it says "bad ownership or modes": the permissions are too open.</p>
<p>Now you can log in safely. But do you really want to type the user, the address and the key each time?</p>`,
        he: `<p>סיסמה נשלחת לשרת, ואפשר לנחש אותה. מפתח עובד אחרת. יוצרים זוג: <strong>מפתח פרטי</strong> שלעולם לא יוצא מהלפטופ שלך, ו<strong>מפתח ציבורי</strong> שנותנים לכל שרת. השרת משתמש בציבורי כדי לבדוק שאתה מחזיק בפרטי, בלי לראות אותו אף פעם. ליצור זוג ולהתקין אותו לוקח שתי פקודות:</p>
<pre>$ ssh-keygen -t ed25519 -C "dev@laptop-2026" -f ~/.ssh/id_ed25519
Generating public/private ed25519 key pair.
Enter passphrase (empty for no passphrase): ********
Your public key has been saved in /home/dev/.ssh/id_ed25519.pub
$ ssh-copy-id -i ~/.ssh/id_ed25519.pub ubuntu@10.0.1.23
Number of key(s) added: 1</pre>
<p>סוג המפתח שכדאי לבחור הוא <strong>ed25519</strong>. הוא קצר, מהיר ומאובטח, ועדיף על RSA. אם משהו ישן מכריח אותך להשתמש ב-RSA, בחר 4096 ביט. הפקודה <code>ssh-copy-id</code> מוסיפה את קובץ ה-<code>.pub</code> אל <code>~/.ssh/authorized_keys</code> בשרת, עם ההרשאות הנכונות. אם היא לא מותקנת אצלך, זה עושה את אותו דבר: <code>cat ~/.ssh/id_ed25519.pub | ssh host 'cat &gt;&gt; ~/.ssh/authorized_keys'</code>.</p>
<p>תמיד תן passphrase למפתח שיושב בלפטופ, כדי שלפטופ גנוב לא יהיה גם שרת גנוב. לא תצטרך להקליד אותו בכל פעם, כי <code>ssh-agent</code> (או ה-Keychain ב-macOS) זוכר אותו בשבילך:</p>
<pre>$ eval "$(ssh-agent -s)" &amp;&amp; ssh-add ~/.ssh/id_ed25519   # type the passphrase once
$ ssh-add -l
256 SHA256:Xq3v...9ZQ dev@laptop-2026 (ED25519)
$ ssh -v ubuntu@10.0.1.23 2&gt;&amp;1 | grep -E "Offering|Authenticated|denied"</pre>
<p>השורה האחרונה היא ליום שבו זה לא עובד. <code>ssh -v</code>, ועד <code>-vvv</code>, מראה אילו מפתחות הוצעו ומה השרת ענה. החצי השני של הסיפור נמצא בשרת, ב-<code>journalctl -u ssh</code> או ב-<code>/var/log/auth.log</code>, והרבה פעמים כתוב שם "bad ownership or modes": ההרשאות פתוחות מדי.</p>
<p>עכשיו אתה יכול להתחבר בבטחה. אבל אתה באמת רוצה להקליד בכל פעם את המשתמש, הכתובת והמפתח?</p>`
      }
    },
    {
      h: { en: "Every server one short word away", he: "כל שרת במרחק מילה אחת" },
      body: {
        en: `<p>Everything you type after <code>ssh</code> can live in a file, <code>~/.ssh/config</code>. In this example the production servers aren't reachable directly. You have to pass through a <strong>bastion</strong>, a single guarded entrance, and the config takes care of that too:</p>
<pre>$ cat ~/.ssh/config
Host bastion
    HostName bastion.prod.example.com
    User dev
    IdentityFile ~/.ssh/id_ed25519

Host prod-*
    User ubuntu
    ProxyJump bastion
    IdentityFile ~/.ssh/id_ed25519

Host prod-db1
    HostName 10.0.3.12

Host *
    ServerAliveInterval 30
    ServerAliveCountMax 4
    AddKeysToAgent yes
$ ssh prod-db1                     # → hops through bastion automatically
$ ssh -J dev@bastion.prod.example.com ubuntu@10.0.3.12   # same, ad hoc</pre>
<p>With this file, <code>ssh prod-db1</code> is all you need. The name matches both <code>prod-*</code> and <code>prod-db1</code>, so SSH collects the user, the key, the address and the jump through the bastion. The last command does the same without a config file. <code>ServerAliveInterval</code> sends a small sign of life, so that a NAT or a firewall doesn't cut a quiet session.</p>
<p><code>ProxyJump</code>, or <code>-J</code> on the command line, opens a TCP tunnel <em>through</em> the bastion. Your private key never touches it. You'll also see people use <strong>agent forwarding</strong> (<code>ssh -A</code>, or <code>ForwardAgent yes</code>) for the same purpose, and that's a different story. It exposes your agent on the remote server, and while you're connected, anyone who is root there can use your keys to log in elsewhere <em>as you</em>.</p>
<blockquote>⚠️ Production tip: never put <code>ForwardAgent yes</code> under <code>Host *</code>. To hop between servers use <code>ProxyJump</code>. If you really need forwarding, for a git pull on a server for example, enable it for that one host, and only if you trust it.</blockquote>
<p>We're inside. Next, we usually need to bring something with us.</p>`,
        he: `<p>כל מה שאתה מקליד אחרי <code>ssh</code> יכול לשבת בקובץ, <code>~/.ssh/config</code>. בדוגמה הזו אי אפשר להגיע ישירות לשרתי הפרודקשן. חייבים לעבור דרך <strong>bastion</strong>, כניסה אחת שמורה, והקונפיג מטפל גם בזה:</p>
<pre>$ cat ~/.ssh/config
Host bastion
    HostName bastion.prod.example.com
    User dev
    IdentityFile ~/.ssh/id_ed25519

Host prod-*
    User ubuntu
    ProxyJump bastion
    IdentityFile ~/.ssh/id_ed25519

Host prod-db1
    HostName 10.0.3.12

Host *
    ServerAliveInterval 30
    ServerAliveCountMax 4
    AddKeysToAgent yes
$ ssh prod-db1                     # → hops through bastion automatically
$ ssh -J dev@bastion.prod.example.com ubuntu@10.0.3.12   # same, ad hoc</pre>
<p>עם הקובץ הזה, <code>ssh prod-db1</code> הוא כל מה שצריך. השם מתאים גם ל-<code>prod-*</code> וגם ל-<code>prod-db1</code>, ולכן SSH אוסף את המשתמש, המפתח, הכתובת והקפיצה דרך ה-bastion. הפקודה האחרונה עושה את אותו דבר בלי קובץ קונפיג. ההגדרה <code>ServerAliveInterval</code> שולחת סימן חיים קטן, כדי ש-NAT או firewall לא ינתקו session שקט.</p>
<p>ההגדרה <code>ProxyJump</code>, או <code>-J</code> בשורת הפקודה, פותחת מנהרת TCP <em>דרך</em> ה-bastion. המפתח הפרטי שלך לא נוגע בו אף פעם. תראה גם אנשים שמשתמשים לאותה מטרה ב-<strong>agent forwarding</strong> (<code>ssh -A</code>, או <code>ForwardAgent yes</code>), וזה כבר סיפור אחר. הוא חושף את ה-agent שלך בשרת המרוחק, וכל עוד אתה מחובר, מי שהוא root שם יכול להשתמש במפתחות שלך כדי להתחבר למקומות אחרים <em>בתור אתה</em>.</p>
<blockquote>⚠️ טיפ לפרודקשן: אף פעם אל תשים <code>ForwardAgent yes</code> תחת <code>Host *</code>. כדי לקפוץ בין שרתים השתמש ב-<code>ProxyJump</code>. אם אתה באמת צריך forwarding, למשל בשביל git pull על שרת, הפעל אותו רק ל-host הזה, ורק אם אתה סומך עליו.</blockquote>
<p>אנחנו בפנים. ועכשיו, בדרך כלל, צריך להביא משהו איתנו.</p>`
      }
    },
    {
      h: { en: "Copying files without copying everything", he: "להעתיק קבצים בלי להעתיק הכול" },
      body: {
        en: `<p>For a single file, <code>scp</code> works just like <code>cp</code> with a server name in front of the path:</p>
<pre>$ scp app.tgz prod-web1:/tmp/                 # simple one-off copy
$ scp prod-web1:/var/log/nginx/error.log .</pre>
<p>For a whole directory, or for something you'll copy again tomorrow, use <code>rsync</code>. It compares the two sides and sends only the <em>differences</em>. Look at the last line of its output:</p>
<pre>$ rsync -avz --progress ./build/ prod-web1:/var/www/app/
sending incremental file list
index.html
     12,410 100%   11.83MB/s    0:00:00
assets/main.4f1c.js
  1,204,551 100%    9.12MB/s    0:00:00
sent 412,118 bytes  received 1,204 bytes  total size 48,221,903  speedup is 116.67</pre>
<p>The site is 48,221,903 bytes, and only 412,118 were sent. That's what "speedup is 116.67" means, and it's why running the same command again is cheap. As for the flags, <code>-a</code> (archive) copies recursively and keeps permissions, times, symlinks and owners, <code>-v</code> is verbose, <code>-z</code> compresses on the way, and <code>--progress</code> shows how each file is doing.</p>
<p>Now a small character with big consequences: the slash at the end of the source. <code>build/</code> means "the contents of build", and <code>build</code> means "the directory itself", so you'd end up with <code>app/build/</code> on the server. It becomes serious together with <code>--delete</code>, which removes from the destination whatever isn't in the source. With a wrong path, that's an <code>rm -rf</code> with extra steps. So ask for a rehearsal first:</p>
<pre>$ rsync -avz --delete --dry-run ./build/ prod-web1:/var/www/app/   # preview deletions!
$ rsync -avzP -e "ssh -J bastion" bigdump.sql.gz db1:/backup/    # -P = --partial --progress</pre>
<p><code>--dry-run</code> prints what would happen without doing it. The second line copies a big file through the bastion, and <code>-P</code> keeps the partial file, so a transfer that was cut off resumes instead of starting over.</p>
<p>Files are one thing. What about a database that no one outside the network can reach?</p>`,
        he: `<p>לקובץ בודד, <code>scp</code> עובד בדיוק כמו <code>cp</code> עם שם של שרת לפני הנתיב:</p>
<pre>$ scp app.tgz prod-web1:/tmp/                 # simple one-off copy
$ scp prod-web1:/var/log/nginx/error.log .</pre>
<p>לתיקייה שלמה, או למשהו שתעתיק שוב מחר, השתמש ב-<code>rsync</code>. הוא משווה בין שני הצדדים ושולח רק את ה<em>הבדלים</em>. הסתכל על השורה האחרונה בפלט שלו:</p>
<pre>$ rsync -avz --progress ./build/ prod-web1:/var/www/app/
sending incremental file list
index.html
     12,410 100%   11.83MB/s    0:00:00
assets/main.4f1c.js
  1,204,551 100%    9.12MB/s    0:00:00
sent 412,118 bytes  received 1,204 bytes  total size 48,221,903  speedup is 116.67</pre>
<p>האתר שוקל 48,221,903 bytes, ונשלחו רק 412,118. זה הפירוש של "speedup is 116.67", ולכן הרצה חוזרת של אותה פקודה זולה. לגבי הדגלים: <code>-a</code> (archive) מעתיק רקורסיבית ושומר הרשאות, זמנים, symlinks ו-owners, <code>-v</code> מפרט, <code>-z</code> דוחס בדרך, ו-<code>--progress</code> מראה את ההתקדמות של כל קובץ.</p>
<p>ועכשיו תו קטן עם השלכות גדולות: ה-slash בסוף המקור. <code>build/</code> אומר "התוכן של build", ו-<code>build</code> אומר "התיקייה עצמה", כך שתקבל <code>app/build/</code> בשרת. זה נעשה רציני יחד עם <code>--delete</code>, שמוחק מהיעד כל מה שלא נמצא במקור. עם נתיב שגוי, זה <code>rm -rf</code> עם כמה צעדים נוספים. לכן מבקשים קודם חזרה גנרלית:</p>
<pre>$ rsync -avz --delete --dry-run ./build/ prod-web1:/var/www/app/   # preview deletions!
$ rsync -avzP -e "ssh -J bastion" bigdump.sql.gz db1:/backup/    # -P = --partial --progress</pre>
<p>הדגל <code>--dry-run</code> מדפיס מה היה קורה, בלי לעשות את זה. השורה השנייה מעתיקה קובץ גדול דרך ה-bastion, ו-<code>-P</code> שומר את הקובץ החלקי, כך שהעברה שנקטעה ממשיכה במקום להתחיל מההתחלה.</p>
<p>קבצים זה דבר אחד. ומה עם database שאף אחד מחוץ לרשת לא יכול להגיע אליו?</p>`
      }
    },
    {
      h: { en: "Two kinds of tunnels, and why the next one won't hurt", he: "שני סוגים של מנהרות, ולמה הבאה לא תכאב" },
      body: {
        en: `<p>SSH can carry other connections inside its own. That's called <strong>port forwarding</strong>, or a tunnel. The first command below makes a private database appear on your laptop, on port 5433, and the second one connects to it as if it were local:</p>
<pre>$ ssh -N -L 5433:prod-db.internal:5432 bastion     # local 5433 → DB via bastion
$ psql -h localhost -p 5433 -U readonly orders
$ ssh -N -L 8080:localhost:9090 prod-mon1           # reach Prometheus UI bound to localhost
$ ssh -N -R 9000:localhost:3000 dev-box             # remote 9000 → my laptop's :3000
$ ssh -f -N -D 1080 bastion                         # SOCKS proxy for your browser</pre>
<p>Read <code>-L LOCALPORT:TARGET:TARGETPORT</code> as "open LOCALPORT on <em>my</em> machine, and pass the traffic through the SSH server to TARGET:TARGETPORT". The target is looked up <em>from the SSH server</em>, so <code>localhost</code> in the third line is <code>prod-mon1</code> itself, not your laptop. <code>-R</code> is the mirror image: a port on the remote side that leads back to you. <code>-N</code> means "no shell", and <code>-f</code> sends it to the background.</p>
<p>And now the other tunnel, the one with the train in it. When an SSH connection drops, the server sends SIGHUP to everything you started in that session, and it dies. <code>tmux</code> solves this by keeping the session on the server, independent of your connection:</p>
<pre>$ tmux new -s migrate          # start a named session
$ ./run-migration.sh           # ...Wi-Fi drops, laptop sleeps...
$ ssh -t prod-db1 tmux attach -t migrate   # still running, output intact
# Ctrl-b d  detach | Ctrl-b c  new window | Ctrl-b %  split | tmux ls  list sessions</pre>
<p>You start a named session and run the migration inside it. When the Wi-Fi returns, you connect again and attach to the same session, and there it is, still running, with all its output. Ctrl-b and then d leaves a session without stopping it.</p>
<blockquote>💡 Real world: rule #1 of working on production is that anything longer than a coffee break (a migration, a big rsync, reindexing) runs inside <code>tmux</code>. On old servers you'll find <code>screen -S name</code> and <code>screen -r</code>, which do the same.</blockquote>
<p>So on the next train ride, the answer to "is it still running?" is simply yes. Start with three things today: an ed25519 key with a passphrase, a <code>~/.ssh/config</code> with your servers, and <code>tmux</code> before every long command. If your key is refused, go back to <a href="#/lesson/linux-permissions-users">permissions</a>. If a port doesn't answer, continue to <a href="#/lesson/linux-networking-commands">networking commands</a>.</p>`,
        he: `<p>SSH יכול לשאת חיבורים אחרים בתוך החיבור שלו. לזה קוראים <strong>port forwarding</strong>, או מנהרה. הפקודה הראשונה כאן גורמת ל-database פרטי להופיע בלפטופ שלך, בפורט 5433, והשנייה מתחברת אליו כאילו היה מקומי:</p>
<pre>$ ssh -N -L 5433:prod-db.internal:5432 bastion     # local 5433 → DB via bastion
$ psql -h localhost -p 5433 -U readonly orders
$ ssh -N -L 8080:localhost:9090 prod-mon1           # reach Prometheus UI bound to localhost
$ ssh -N -R 9000:localhost:3000 dev-box             # remote 9000 → my laptop's :3000
$ ssh -f -N -D 1080 bastion                         # SOCKS proxy for your browser</pre>
<p>קרא את <code>-L LOCALPORT:TARGET:TARGETPORT</code> בתור "פתח LOCALPORT על המכונה <em>שלי</em>, והעבר את התעבורה דרך שרת ה-SSH אל TARGET:TARGETPORT". את היעד מחפשים <em>מהצד של שרת ה-SSH</em>, ולכן <code>localhost</code> בשורה השלישית הוא <code>prod-mon1</code> עצמו ולא הלפטופ שלך. <code>-R</code> הוא תמונת המראה: פורט בצד המרוחק שמוביל חזרה אליך. <code>-N</code> אומר "בלי shell", ו-<code>-f</code> שולח לרקע.</p>
<p>ועכשיו למנהרה השנייה, זו עם הרכבת. כשחיבור SSH נופל, כל מה שהפעלת באותו session מקבל SIGHUP ומת. <code>tmux</code> פותר את זה בכך שה-session נשמר על השרת, בלי תלות בחיבור שלך:</p>
<pre>$ tmux new -s migrate          # start a named session
$ ./run-migration.sh           # ...Wi-Fi drops, laptop sleeps...
$ ssh -t prod-db1 tmux attach -t migrate   # still running, output intact
# Ctrl-b d  detach | Ctrl-b c  new window | Ctrl-b %  split | tmux ls  list sessions</pre>
<p>פותחים session עם שם ומריצים בתוכו את ה-migration. כשה-Wi-Fi חוזר, מתחברים שוב ונכנסים לאותו session, והוא שם, עדיין רץ, עם כל הפלט שלו. Ctrl-b ואחריו d יוצא מה-session בלי לעצור אותו.</p>
<blockquote>💡 מהשטח: חוק מספר 1 בעבודה על פרודקשן הוא שכל דבר ארוך יותר מהפסקת קפה (migration, העתקת rsync גדולה, reindex) רץ בתוך <code>tmux</code>. בשרתים ישנים תמצא את <code>screen -S name</code> ו-<code>screen -r</code>, שעושים אותו דבר.</blockquote>
<p>אז בנסיעה הבאה, התשובה ל"זה עדיין רץ?" היא פשוט כן. התחל היום משלושה דברים: מפתח ed25519 עם passphrase, קובץ <code>~/.ssh/config</code> עם השרתים שלך, ו-<code>tmux</code> לפני כל פקודה ארוכה. אם המפתח שלך נדחה, חזור אל <a href="#/lesson/linux-permissions-users">הרשאות</a>. אם פורט לא עונה, המשך אל <a href="#/lesson/linux-networking-commands">פקודות רשת</a>.</p>`
      }
    }
  ],
  diagram: "laptop ──ssh -J bastion──▶ bastion ──TCP──▶ prod-db1 (10.0.3.12)\n   key stays here ✔            (no key copied)\n\nssh -L 5433:prod-db:5432 bastion\n laptop:5433 ═══ encrypted ═══▶ bastion ──▶ prod-db:5432\n\nssh -R 9000:localhost:3000 dev-box\n dev-box:9000 ═══ encrypted ═══▶ laptop:3000",
  handsOn: [
    { cmd: "ssh-keygen -t ed25519 -C \"you@laptop\" -f ~/.ssh/id_ed25519", what: { en: "Generate a modern ed25519 key pair (set a passphrase when prompted).", he: "יוצר זוג מפתחות ed25519 מודרני (לשים passphrase כשהוא שואל)." } },
    { cmd: "ssh-copy-id -i ~/.ssh/id_ed25519.pub ubuntu@10.0.1.23", what: { en: "Install your public key on a server's authorized_keys with the right permissions.", he: "מתקין את המפתח הציבורי שלך ב-authorized_keys בשרת עם ההרשאות הנכונות." } },
    { cmd: "ssh -J ubuntu@bastion.example.com ubuntu@10.0.3.12", what: { en: "Connect to a private host through a bastion without copying keys to it.", he: "מתחבר לשרת פרטי דרך bastion בלי להעתיק אליו מפתחות." } },
    { cmd: "ssh -N -L 5433:prod-db.internal:5432 bastion", what: { en: "Tunnel local port 5433 to a private database through the bastion; then connect to localhost:5433.", he: "מנהרה מפורט מקומי 5433 ל-DB פרטי דרך ה-bastion; ואז מתחברים ל-localhost:5433." } },
    { cmd: "rsync -avz --progress --delete --dry-run ./build/ web1:/var/www/app/", what: { en: "Preview an exact-mirror deploy (incl. deletions) — remove --dry-run to execute.", he: "תצוגה מקדימה של deploy כמראה מדויקת (כולל מחיקות) — להוריד --dry-run כדי לבצע." } },
    { cmd: "rsync -avzP user@host:/backup/db.sql.gz .", what: { en: "Pull a big file with progress and resume support if the connection drops.", he: "מושך קובץ גדול עם progress ותמיכה בהמשך אם החיבור נופל." } },
    { cmd: "tmux new -s work || tmux attach -t work", what: { en: "Start (or re-attach to) a named tmux session that survives SSH disconnects.", he: "מרים (או מתחבר מחדש ל-) session של tmux עם שם ששורד ניתוקי SSH." } },
    { cmd: "ssh -vvv prod-web1 2>&1 | grep -iE 'offering|accepted|denied|identity'", what: { en: "Debug key authentication: which identities were offered and what the server said.", he: "דיבאג של אימות מפתחות: אילו identities הוצעו ומה השרת ענה." } },
    { cmd: "ssh prod-web1 'sudo journalctl -u nginx -n 50 --no-pager'", what: { en: "Run a one-off remote command and get its output locally, no interactive shell.", he: "מריץ פקודה חד-פעמית מרחוק ומקבל את הפלט מקומית, בלי shell אינטראקטיבי." } }
  ],
  mnemonic: {
    en: "\"-L brings it Local, -R sends it Remote.\" And rsync: 'slash = contents, no slash = the folder itself'. Jump with -J, never -A.",
    he: "\"-L מביא את זה ל-Local, -R שולח את זה ל-Remote.\" ב-rsync: 'עם slash = התוכן, בלי slash = התיקייה עצמה'. קופצים עם -J, אף פעם לא עם -A."
  },
  pitfalls: [
    { en: "Enabling ForwardAgent globally — root on any host you visit can use your keys while you're logged in. Use ProxyJump.", he: "להפעיל ForwardAgent גלובלית — root בכל שרת שאתה נכנס אליו יכול להשתמש במפתחות שלך כל עוד אתה מחובר. תשתמש ב-ProxyJump." },
    { en: "rsync --delete with a missing trailing slash or wrong destination — it happily deletes the mismatch. Always --dry-run first.", he: "rsync --delete עם slash חסר או יעד שגוי — הוא ימחק בשמחה את כל מה שלא תואם. תמיד --dry-run קודם." },
    { en: "Running a long migration directly in an SSH session — a network blip sends SIGHUP and kills it halfway. Use tmux/screen.", he: "להריץ migration ארוך ישירות ב-session של SSH — הפרעה ברשת שולחת SIGHUP והורגת אותו באמצע. תשתמש ב-tmux/screen." },
    { en: "Private key or ~/.ssh with loose permissions — ssh refuses the key / sshd ignores authorized_keys. 700 for the dir, 600 for keys.", he: "מפתח פרטי או ~/.ssh עם הרשאות פתוחות — ssh מסרב למפתח / sshd מתעלם מ-authorized_keys. 700 לתיקייה, 600 למפתחות." }
  ],
  interview: [
    { q: { en: "How does SSH public-key authentication work?", he: "איך עובד אימות SSH עם מפתח ציבורי?" },
      a: { en: "The server has your public key in authorized_keys. During login the client proves possession of the matching private key by signing session-specific data; the server verifies the signature with the public key. The private key never leaves the client, and the session is encrypted with keys from a Diffie-Hellman exchange; the server's host key (known_hosts) protects you from MITM.", he: "בשרת יש את המפתח הציבורי שלך ב-authorized_keys. בזמן ההתחברות ה-client מוכיח שיש לו את המפתח הפרטי התואם ע\"י חתימה על דאטה ייחודי ל-session; השרת מאמת את החתימה עם המפתח הציבורי. המפתח הפרטי לא עוזב את ה-client, וה-session מוצפן עם מפתחות מ-Diffie-Hellman; ה-host key של השרת (known_hosts) מגן מפני MITM." } },
    { q: { en: "How do you reach a database in a private subnet from your laptop?", he: "איך מגיעים מהלפטופ ל-DB ב-subnet פרטי?" },
      a: { en: "Through a bastion with a local port forward: ssh -N -L 5433:db.internal:5432 bastion, then connect the client to localhost:5433. Alternatives: SSM Session Manager port forwarding (no open port 22), a VPN, or ProxyJump for shell access.", he: "דרך bastion עם local port forward: ssh -N -L 5433:db.internal:5432 bastion, ואז מחברים את ה-client ל-localhost:5433. חלופות: port forwarding של SSM Session Manager (בלי פורט 22 פתוח), VPN, או ProxyJump לגישת shell." } },
    { q: { en: "Why is rsync usually better than scp?", he: "למה rsync בדרך כלל עדיף על scp?" },
      a: { en: "rsync transfers only changed parts (delta algorithm), can resume (--partial), preserves metadata with -a, supports --delete for mirroring, --dry-run for previews, excludes, and bandwidth limits. scp is fine for a quick single file.", he: "rsync מעביר רק חלקים שהשתנו (אלגוריתם delta), יכול להמשיך העברה (--partial), שומר מטא-דאטה עם -a, תומך ב---delete למראה, --dry-run לתצוגה מקדימה, excludes והגבלת רוחב פס. scp מספיק לקובץ בודד מהיר." } }
  ],
  quiz: [
    { q: { en: "What does 'ssh -L 8080:localhost:9090 mon1' do?", he: "מה 'ssh -L 8080:localhost:9090 mon1' עושה?" },
      options: [ { en: "Exposes your laptop's port 9090 on mon1:8080", he: "חושף את פורט 9090 של הלפטופ ב-mon1:8080" }, { en: "Opens port 8080 on your laptop forwarding to port 9090 on mon1 itself", he: "פותח פורט 8080 בלפטופ שמעביר לפורט 9090 על mon1 עצמו" }, { en: "Forwards 8080 to 9090 on your laptop", he: "מעביר 8080 ל-9090 בלפטופ שלך" }, { en: "Creates a SOCKS proxy", he: "יוצר SOCKS proxy" } ],
      answer: 1, explain: { en: "With -L, 'localhost' is resolved from the SSH server's point of view — so it's mon1's own 9090.", he: "עם -L, ה-'localhost' מתורגם מנקודת המבט של שרת ה-SSH — כלומר ה-9090 של mon1 עצמו." } },
    { q: { en: "Which is the safest way to SSH into a private host via a bastion?", he: "מה הדרך הכי בטוחה להתחבר לשרת פרטי דרך bastion?" },
      options: [ { en: "Copy your private key to the bastion", he: "להעתיק את המפתח הפרטי ל-bastion" }, { en: "ssh -A bastion, then ssh from there", he: "ssh -A ל-bastion, ומשם ssh" }, { en: "ssh -J bastion target", he: "ssh -J bastion target" }, { en: "Use password auth on the target", he: "להשתמש בסיסמה על השרת" } ],
      answer: 2, explain: { en: "ProxyJump tunnels through the bastion; your key and agent never live there.", he: "ProxyJump עושה מנהרה דרך ה-bastion; המפתח וה-agent שלך אף פעם לא נמצאים שם." } },
    { q: { en: "rsync -a src dest/ vs rsync -a src/ dest/ — what's the difference?", he: "rsync -a src dest/ לעומת rsync -a src/ dest/ — מה ההבדל?" },
      options: [ { en: "No difference", he: "אין הבדל" }, { en: "The first creates dest/src/, the second copies src's contents into dest/", he: "הראשון יוצר dest/src/, השני מעתיק את התוכן של src לתוך dest/" }, { en: "The first is not recursive", he: "הראשון לא רקורסיבי" }, { en: "The second deletes extra files", he: "השני מוחק קבצים עודפים" } ],
      answer: 1, explain: { en: "A trailing slash on the source means 'the contents of'. Without it, the directory itself is copied.", he: "slash בסוף המקור = 'התוכן של'. בלעדיו, התיקייה עצמה מועתקת." } }
  ],
  playground: "terminal",
  related: ["linux-permissions-users", "linux-networking-commands", "linux-processes"]
});

/* ============================== 9. BASH SCRIPTING ============================== */
INFRA.lessons.push({
  id: "linux-bash-scripting",
  track: "linux",
  order: 9,
  icon: "📜",
  level: 2,
  minutes: 19,
  title: { en: "Bash scripting that doesn't bite: quoting, set -euo pipefail, retries", he: "Bash scripting שלא נושך: quoting, set -euo pipefail, retries" },
  tldr: {
    en: "Start every script with #!/usr/bin/env bash and set -euo pipefail, quote every variable, check exit codes, and run shellcheck — that's 90% of the difference between a script that works and one that deletes the wrong thing at 3am.",
    he: "כל סקריפט מתחיל ב-#!/usr/bin/env bash וב-set -euo pipefail, עוטפים כל משתנה במרכאות, בודקים exit codes ומריצים shellcheck — זה 90% מההבדל בין סקריפט שעובד לסקריפט שמוחק את הדבר הלא נכון ב-3 בלילה."
  },
  intro: {
    en: `<p>A small cleanup script has been running every night for a year. It has two lines: go into the build directory, and delete everything there. One day somebody renamed that directory. That night the first line failed, bash shrugged and moved on to the second, and deleted everything in whatever directory it happened to be standing in.</p><p>The script didn't have a bug in the usual sense. It did exactly what bash does by default, which is to keep going. In this lesson we'll change that default. We'll write variables that don't fall apart on a space, make a script stop when something breaks, and build a health check with retries that you can really use in a deploy.</p>`,
    he: `<p>סקריפט ניקוי קטן רץ כל לילה כבר שנה. יש בו שתי שורות: היכנס לתיקיית ה-build, ומחק את כל מה שיש בה. יום אחד מישהו שינה לתיקייה את השם. באותו לילה השורה הראשונה נכשלה, bash משך בכתפיים והמשיך לשנייה, ומחק את כל מה שהיה בתיקייה שבה הוא עמד במקרה.</p><p>לא היה בסקריפט באג במובן הרגיל. הוא עשה בדיוק את מה ש-bash עושה כברירת מחדל: ממשיך הלאה. בשיעור הזה נשנה את ברירת המחדל הזו. נכתוב משתנים שלא מתפרקים בגלל רווח, נגרום לסקריפט לעצור כשמשהו נשבר, ונבנה health check עם retries שבאמת אפשר להשתמש בו ב-deploy.</p>`
  },
  analogy: {
    en: "A bash script without set -euo pipefail is an intern who, when one step fails, shrugs and keeps going with the next instruction — 'couldn't cd into the build dir? No worries, I'll just run rm -rf * right here.' set -e is teaching the intern to stop and call you when something breaks; quoting is teaching them that 'John Smith' is one person, not two.",
    he: "סקריפט bash בלי set -euo pipefail זה מתמחה שכשצעד אחד נכשל, מושך בכתפיים וממשיך להוראה הבאה — 'לא הצלחתי לעשות cd לתיקיית ה-build? לא נורא, אריץ rm -rf * פה איפה שאני עומד.' set -e זה ללמד את המתמחה לעצור ולהתקשר אליך כשמשהו נשבר; quoting זה ללמד אותו ש-'John Smith' זה בן אדם אחד, לא שניים."
  },
  sections: [
    {
      h: { en: "Variables, and the quotes that save you", he: "משתנים, והמרכאות שמצילות אותך" },
      body: {
        en: `<p>Here is the opening of a typical script. See if you can find the comment that's written in capital letters, because it's the most important line:</p>
<pre>#!/usr/bin/env bash
set -euo pipefail

NAME="orders-api"                 # no spaces around =
ENV="\${1:-staging}"               # $1 or default "staging"
TS=$(date +%Y%m%d-%H%M%S)         # command substitution
LOG_DIR="/var/log/$NAME"
FILES=("a b.txt" "c.txt")         # array

echo "Deploying $NAME to $ENV at $TS"
echo "Second file: \${FILES[1]}, count: \${#FILES[@]}"
cp "$SRC" "$DST"                  # ALWAYS quote</pre>
<p>The first line, the <strong>shebang</strong>, says which program should run the file. <code>/usr/bin/env bash</code> finds bash on the PATH, which matters on systems such as macOS and NixOS. Make the file executable with <code>chmod +x</code> and run it as <code>./script.sh</code>, or skip that and run <code>bash script.sh</code>. The second line is the safety belt, and we'll get to it in a moment.</p>
<p>Why quote everything? Because bash replaces a variable with its text and <em>then</em> splits the line into words. If <code>$FILE</code> contains <code>my report.pdf</code> and you write it without quotes, the command receives <em>two</em> arguments, <code>my</code> and <code>report.pdf</code>. An unquoted <code>*</code> is replaced by the name of every file in the directory. Inside <code>"double"</code> quotes, <code>$vars</code> and <code>$(cmds)</code> are still replaced, but the result stays one word. Inside <code>'single'</code> quotes nothing is replaced at all.</p>
<p>The braces in <code>\${VAR}</code> mark where the name ends. In <code>"\${NAME}_backup"</code> they're required, because without them bash would look for a variable called <code>NAME_backup</code>.</p>
<p>A few variables are filled in for you. <code>$1..$9</code> are the arguments and <code>$#</code> is their count. <code>"$@"</code> is all of them, each as a separate word, and it should always be quoted. <code>$?</code> is the exit code of the last command, <code>$$</code> is the script's own PID, and <code>$!</code> is the PID of the last command you sent to the background.</p>
<p>Quotes protect the data. What protects us from a command that fails?</p>`,
        he: `<p>הנה פתיחה של סקריפט טיפוסי. נסה למצוא את ההערה שכתובה באותיות גדולות, כי זו השורה הכי חשובה:</p>
<pre>#!/usr/bin/env bash
set -euo pipefail

NAME="orders-api"                 # no spaces around =
ENV="\${1:-staging}"               # $1 or default "staging"
TS=$(date +%Y%m%d-%H%M%S)         # command substitution
LOG_DIR="/var/log/$NAME"
FILES=("a b.txt" "c.txt")         # array

echo "Deploying $NAME to $ENV at $TS"
echo "Second file: \${FILES[1]}, count: \${#FILES[@]}"
cp "$SRC" "$DST"                  # ALWAYS quote</pre>
<p>השורה הראשונה, ה-<strong>shebang</strong>, אומרת איזו תוכנה תריץ את הקובץ. <code>/usr/bin/env bash</code> מוצא את bash ב-PATH, וזה חשוב במערכות כמו macOS ו-NixOS. הפוך את הקובץ לניתן להרצה עם <code>chmod +x</code> והפעל אותו בתור <code>./script.sh</code>, או דלג על זה והרץ <code>bash script.sh</code>. השורה השנייה היא חגורת הבטיחות, ונגיע אליה עוד רגע.</p>
<p>למה לשים הכול במרכאות? כי bash מחליף משתנה בטקסט שלו, <em>ורק אז</em> מפצל את השורה למילים. אם <code>$FILE</code> מכיל <code>my report.pdf</code> ואתה כותב אותו בלי מרכאות, הפקודה מקבלת <em>שני</em> ארגומנטים, <code>my</code> ו-<code>report.pdf</code>. <code>*</code> בלי מרכאות מוחלף בשמות של כל הקבצים בתיקייה. בתוך מרכאות <code>"כפולות"</code>, הביטויים <code>$vars</code> ו-<code>$(cmds)</code> עדיין מוחלפים, אבל התוצאה נשארת מילה אחת. בתוך מרכאות <code>'בודדות'</code> שום דבר לא מוחלף.</p>
<p>הסוגריים המסולסלים ב-<code>\${VAR}</code> מסמנים איפה השם נגמר. ב-<code>"\${NAME}_backup"</code> הם חובה, כי בלעדיהם bash היה מחפש משתנה בשם <code>NAME_backup</code>.</p>
<p>כמה משתנים מתמלאים בשבילך. <code>$1..$9</code> הם הארגומנטים, ו-<code>$#</code> הוא המספר שלהם. <code>"$@"</code> הוא כולם יחד, כל אחד כמילה נפרדת, ותמיד כותבים אותו במרכאות. <code>$?</code> הוא ה-exit code של הפקודה האחרונה, <code>$$</code> הוא ה-PID של הסקריפט עצמו, ו-<code>$!</code> הוא ה-PID של הפקודה האחרונה ששלחת לרקע.</p>
<p>המרכאות מגינות על הנתונים. ומה מגן עלינו מפקודה שנכשלת?</p>`
      }
    },
    {
      h: { en: "Teaching bash to stop", he: "ללמד את bash לעצור" },
      body: {
        en: `<p>Every command returns an exit code: <code>0</code> when it went well, and something else when it didn't. By default bash ignores that number. The line <code>set -euo pipefail</code> at the top of a script makes it care, and each part covers a different kind of silence:</p>
<table>
<tr><th>Flag</th><th>Effect</th><th>Without it…</th></tr>
<tr><td><code>-e</code></td><td>exit on any command failure</td><td><code>cd /build</code> fails, next line <code>rm -rf *</code> runs in the wrong dir</td></tr>
<tr><td><code>-u</code></td><td>unset variable = error</td><td><code>rm -rf "$DIR/"</code> with typo <code>$DIRR</code> → <code>rm -rf /</code> (GNU rm refuses this one, but not <code>/*</code>)</td></tr>
<tr><td><code>-o pipefail</code></td><td>pipeline fails if <em>any</em> stage fails</td><td><code>curl bad-url | jq .</code> "succeeds" because jq's exit code wins</td></tr>
</table>
<p>The first row is our story from the beginning. With <code>-e</code>, the script would have stopped at the failed <code>cd</code>, and nothing would have been deleted.</p>
<p>Sometimes a failure is expected, and you want to decide what to do about it. Then you check it yourself:</p>
<pre>if ! curl -fsS "$URL" -o /tmp/payload.json; then
  echo "download failed" &gt;&amp;2
  exit 1
fi
grep -q "ready" status.txt &amp;&amp; echo "ready" || echo "not ready"
count=$(grep -c ERROR app.log || true)   # grep exits 1 on no match — don't let -e kill us</pre>
<p>Two details here are easy to miss. <code>curl -f</code> turns an HTTP 4xx/5xx answer into a non-zero exit code. Without it, a page that says "500" counts as success. And <code>grep</code> returns 1 when it simply finds nothing, so <code>|| true</code> keeps <code>-e</code> from killing the script over an empty result.</p>
<p>You can also ask bash to run something when an error happens, or whenever the script ends, however it ends:</p>
<pre>trap 'echo "failed at line $LINENO" &gt;&amp;2' ERR
trap 'rm -f "$TMP"' EXIT                 # cleanup no matter how we exit</pre>
<p>As for conventions, <code>0</code> is OK, <code>1</code> is a general error and <code>2</code> is wrong usage. Send error messages to <strong>stderr</strong> with <code>&gt;&amp;2</code>, so that whoever calls your script receives a clean stdout.</p>
<blockquote>⚠️ Production tip: <code>set -e</code> has holes. It's ignored inside an <code>if</code> condition, in <code>&amp;&amp;</code> and <code>||</code> chains, and in functions called from them. For the commands that really matter, check explicitly.</blockquote>
<p>We used <code>if</code> here without introducing it. Let's look at the building blocks.</p>`,
        he: `<p>כל פקודה מחזירה exit code: <code>0</code> כשהכול הלך טוב, ומשהו אחר כשלא. כברירת מחדל bash מתעלם מהמספר הזה. השורה <code>set -euo pipefail</code> בראש הסקריפט גורמת לו להתייחס אליו, וכל חלק בה מטפל בסוג אחר של שתיקה:</p>
<table>
<tr><th>Flag</th><th>מה הוא עושה</th><th>בלעדיו…</th></tr>
<tr><td><code>-e</code></td><td>יציאה בכל כישלון של פקודה</td><td><code>cd /build</code> נכשל, והשורה הבאה <code>rm -rf *</code> רצה בתיקייה הלא נכונה</td></tr>
<tr><td><code>-u</code></td><td>משתנה לא מוגדר = שגיאה</td><td><code>rm -rf "$DIR/"</code> עם טעות הקלדה <code>$DIRR</code> ← <code>rm -rf /</code> (GNU rm מסרב לזה, אבל לא ל-<code>/*</code>)</td></tr>
<tr><td><code>-o pipefail</code></td><td>pipeline נכשל אם <em>כל</em> שלב בו נכשל</td><td><code>curl bad-url | jq .</code> "מצליח" כי ה-exit code של jq מנצח</td></tr>
</table>
<p>השורה הראשונה בטבלה היא הסיפור שלנו מההתחלה. עם <code>-e</code>, הסקריפט היה נעצר ב-<code>cd</code> שנכשל, ושום דבר לא היה נמחק.</p>
<p>לפעמים כישלון הוא צפוי, ואתה רוצה להחליט מה לעשות איתו. אז בודקים אותו לבד:</p>
<pre>if ! curl -fsS "$URL" -o /tmp/payload.json; then
  echo "download failed" &gt;&amp;2
  exit 1
fi
grep -q "ready" status.txt &amp;&amp; echo "ready" || echo "not ready"
count=$(grep -c ERROR app.log || true)   # grep exits 1 on no match — don't let -e kill us</pre>
<p>שני פרטים כאן קל לפספס. <code>curl -f</code> הופך תשובת HTTP מסוג 4xx/5xx ל-exit code שאינו 0. בלעדיו, דף שכתוב בו "500" נחשב הצלחה. ו-<code>grep</code> מחזיר 1 כשהוא פשוט לא מצא כלום, ולכן <code>|| true</code> מונע מ-<code>-e</code> להרוג את הסקריפט בגלל תוצאה ריקה.</p>
<p>אפשר גם לבקש מ-bash להריץ משהו כשקורית שגיאה, או בכל פעם שהסקריפט נגמר, לא משנה איך:</p>
<pre>trap 'echo "failed at line $LINENO" &gt;&amp;2' ERR
trap 'rm -f "$TMP"' EXIT                 # cleanup no matter how we exit</pre>
<p>לגבי המוסכמות: <code>0</code> הוא תקין, <code>1</code> הוא שגיאה כללית ו-<code>2</code> הוא שימוש שגוי. שלח הודעות שגיאה ל-<strong>stderr</strong> עם <code>&gt;&amp;2</code>, כדי שמי שקורא לסקריפט שלך יקבל stdout נקי.</p>
<blockquote>⚠️ טיפ לפרודקשן: ל-<code>set -e</code> יש חורים. הוא לא פועל בתוך תנאי של <code>if</code>, בשרשראות של <code>&amp;&amp;</code> ו-<code>||</code>, ובפונקציות שנקראות מתוכם. את הפקודות שבאמת חשובות, בדוק במפורש.</blockquote>
<p>השתמשנו כאן ב-<code>if</code> בלי להציג אותו. בוא נסתכל על אבני הבניין.</p>`
      }
    },
    {
      h: { en: "Conditions, loops and functions", he: "תנאים, לולאות ופונקציות" },
      body: {
        en: `<p>Conditions in bash go inside double square brackets, and arithmetic inside double parentheses:</p>
<pre>if [[ -f "$CONF" &amp;&amp; -r "$CONF" ]]; then echo "config ok"; fi
if [[ "$ENV" == "prod" ]]; then confirm; fi
if (( count &gt; 100 )); then echo "too many"; fi      # arithmetic</pre>
<p>You'll also see single brackets in older scripts. In bash, prefer <code>[[ ]]</code> over <code>[ ]</code>: it doesn't split words behind your back, and it supports <code>&amp;&amp;</code>, patterns with <code>==</code> and regular expressions with <code>=~</code>. The tests you'll use most are <code>-f</code> (a file exists), <code>-d</code> (a directory exists), <code>-z</code> (the string is empty) and <code>-n</code> (it isn't).</p>
<p>A <code>for</code> loop goes over a list: servers, or files that match a pattern. To go over <em>lines</em>, use <code>while read</code>:</p>
<pre>for host in web1 web2 web3; do
  ssh "$host" 'systemctl is-active nginx' || echo "$host: nginx DOWN"
done
for f in /var/log/app/*.log; do gzip "$f"; done

while read -r ip count; do
  echo "$ip made $count requests"
done &lt; &lt;(awk '{print $1}' access.log | sort | uniq -c | awk '{print $2, $1}' | head -5)</pre>
<p>The last loop reads pairs of an IP and its number of requests from a pipeline. <code>while read -r</code> is the right way to process lines. The tempting <code>for line in $(cat f)</code> splits on spaces, not on lines, so it breaks on the first line that contains two words.</p>
<p>Functions keep repetition out. These two appear in almost every good script, one to write a message with the time and one to give up with an explanation:</p>
<pre>log() { echo "[$(date +%H:%M:%S)] $*" &gt;&amp;2; }
die() { log "ERROR: $*"; exit 1; }
[[ $# -ge 1 ]] || die "usage: $0 &lt;env&gt;"</pre>
<p>Finally, to write a file of several lines from inside a script, use a <strong>here-doc</strong>. Everything up to the closing word becomes the content:</p>
<pre>cat &gt; /etc/app/config.yaml &lt;&lt;EOF
env: $ENV
generated: $TS
EOF
cat &lt;&lt;'EOF'                # quoted delimiter = no expansion: $HOME stays literal
EOF</pre>
<p>The difference between the two is the quotes around the first <code>EOF</code>. Without them variables are replaced by their values, and with them the text stays exactly as written. Now let's put all of this into one script that earns its keep.</p>`,
        he: `<p>תנאים ב-bash כותבים בתוך סוגריים מרובעים כפולים, וחשבון בתוך סוגריים עגולים כפולים:</p>
<pre>if [[ -f "$CONF" &amp;&amp; -r "$CONF" ]]; then echo "config ok"; fi
if [[ "$ENV" == "prod" ]]; then confirm; fi
if (( count &gt; 100 )); then echo "too many"; fi      # arithmetic</pre>
<p>בסקריפטים ישנים תראה גם סוגריים בודדים. ב-bash עדיף <code>[[ ]]</code> על <code>[ ]</code>: הוא לא מפצל מילים מאחורי הגב שלך, והוא תומך ב-<code>&amp;&amp;</code>, בתבניות עם <code>==</code> ובביטויים רגולריים עם <code>=~</code>. הבדיקות הנפוצות ביותר הן <code>-f</code> (הקובץ קיים), <code>-d</code> (התיקייה קיימת), <code>-z</code> (המחרוזת ריקה) ו-<code>-n</code> (היא לא ריקה).</p>
<p>לולאת <code>for</code> עוברת על רשימה: שרתים, או קבצים שמתאימים לתבנית. כדי לעבור על <em>שורות</em>, משתמשים ב-<code>while read</code>:</p>
<pre>for host in web1 web2 web3; do
  ssh "$host" 'systemctl is-active nginx' || echo "$host: nginx DOWN"
done
for f in /var/log/app/*.log; do gzip "$f"; done

while read -r ip count; do
  echo "$ip made $count requests"
done &lt; &lt;(awk '{print $1}' access.log | sort | uniq -c | awk '{print $2, $1}' | head -5)</pre>
<p>הלולאה האחרונה קוראת מתוך pipeline זוגות של IP ומספר הבקשות שלו. <code>while read -r</code> היא הדרך הנכונה לעבור על שורות. הצורה המפתה <code>for line in $(cat f)</code> מפצלת לפי רווחים ולא לפי שורות, ולכן היא נשברת בשורה הראשונה שיש בה שתי מילים.</p>
<p>פונקציות חוסכות חזרות. שתי אלה מופיעות כמעט בכל סקריפט טוב, אחת כותבת הודעה עם השעה, והשנייה מוותרת עם הסבר:</p>
<pre>log() { echo "[$(date +%H:%M:%S)] $*" &gt;&amp;2; }
die() { log "ERROR: $*"; exit 1; }
[[ $# -ge 1 ]] || die "usage: $0 &lt;env&gt;"</pre>
<p>ולבסוף, כדי לכתוב מתוך סקריפט קובץ של כמה שורות, משתמשים ב-<strong>here-doc</strong>. כל מה שמופיע עד מילת הסיום הופך לתוכן:</p>
<pre>cat &gt; /etc/app/config.yaml &lt;&lt;EOF
env: $ENV
generated: $TS
EOF
cat &lt;&lt;'EOF'                # quoted delimiter = no expansion: $HOME stays literal
EOF</pre>
<p>ההבדל בין השניים הוא המרכאות סביב ה-<code>EOF</code> הראשון. בלעדיהן המשתנים מוחלפים בערכים שלהם, ואיתן הטקסט נשאר בדיוק כמו שנכתב. עכשיו נחבר את כל זה לסקריפט אחד שמצדיק את קיומו.</p>`
      }
    },
    {
      h: { en: "A script you can trust: a health check with retries", he: "סקריפט שאפשר לסמוך עליו: health check עם retries" },
      body: {
        en: `<p>After a deploy, the new version needs some time to come up. We want a script that asks "are you healthy?" again and again, waits a little longer each time, and gives up in the end. Try to recognize the pieces you already know:</p>
<pre>#!/usr/bin/env bash
# wait-healthy.sh — poll a health endpoint until it's 200 or we give up
set -euo pipefail

URL="\${1:?usage: $0 &lt;url&gt; [retries] [delay]}"
RETRIES="\${2:-10}"
DELAY="\${3:-3}"

log() { printf '[%s] %s\\n' "$(date +%T)" "$*" &gt;&amp;2; }

for ((i = 1; i &lt;= RETRIES; i++)); do
  code=$(curl -s -o /dev/null -w '%{http_code}' --max-time 5 "$URL" || true)
  if [[ "$code" == "200" ]]; then
    log "healthy after $i attempt(s)"
    exit 0
  fi
  log "attempt $i/$RETRIES: got $code, retrying in \${DELAY}s"
  sleep "$DELAY"
  DELAY=$(( DELAY * 2 &gt; 30 ? 30 : DELAY * 2 ))   # exponential backoff, capped
done
log "UNHEALTHY after $RETRIES attempts"
exit 1</pre>
<p><code>\${1:?...}</code> stops with a usage message when the URL is missing, and <code>\${2:-10}</code> supplies a default. Each attempt is limited by <code>--max-time</code>, so a frozen server can't freeze the script too. The delay doubles after every failure up to a ceiling of 30 seconds, a pattern called <strong>exponential backoff</strong> that gives a struggling service room to breathe. The exit code tells the caller how it ended. Here's a run that succeeds on the third attempt:</p>
<pre>$ ./wait-healthy.sh http://localhost:8080/health 5 2
[14:02:01] attempt 1/5: got 000, retrying in 2s
[14:02:03] attempt 2/5: got 503, retrying in 4s
[14:02:07] healthy after 3 attempt(s)</pre>
<p>In CI, this exact pattern decides the fate of a deploy: roll out, run <code>wait-healthy</code>, and roll back if it fails.</p>
<p>One more friend checks the scripts themselves. <code>shellcheck</code> reads a script without running it and points at the traps:</p>
<pre>$ shellcheck deploy.sh
In deploy.sh line 12:
rm -rf $BUILD_DIR/*
       ^--------^ SC2086: Double quote to prevent globbing and word splitting.</pre>
<p>That's the missing quotes from the first section, found by a machine before production found them.</p>
<blockquote>💡 Real world: run <code>shellcheck</code> in CI on every <code>*.sh</code> file. It catches unquoted variables, useless <code>cat</code>s and the traps of <code>set -e</code>. And when a script passes ~100 lines, or needs real JSON or HTTP logic, move to Python or Go.</blockquote>
<p>The cleanup script from the beginning needs only one more line to be safe: <code>set -euo pipefail</code>. Make it a habit, quote every variable, and let shellcheck argue with you. To see what else can go inside those pipelines, go back to <a href="#/lesson/linux-text-processing">text processing</a>. And to run your script every night and know if it failed, continue to <a href="#/lesson/linux-systemd-logs">systemd timers</a>.</p>`,
        he: `<p>אחרי deploy, הגרסה החדשה צריכה קצת זמן כדי לעלות. אנחנו רוצים סקריפט ששואל שוב ושוב "אתה בריא?", מחכה בכל פעם קצת יותר, ובסוף מוותר. נסה לזהות את החלקים שאתה כבר מכיר:</p>
<pre>#!/usr/bin/env bash
# wait-healthy.sh — poll a health endpoint until it's 200 or we give up
set -euo pipefail

URL="\${1:?usage: $0 &lt;url&gt; [retries] [delay]}"
RETRIES="\${2:-10}"
DELAY="\${3:-3}"

log() { printf '[%s] %s\\n' "$(date +%T)" "$*" &gt;&amp;2; }

for ((i = 1; i &lt;= RETRIES; i++)); do
  code=$(curl -s -o /dev/null -w '%{http_code}' --max-time 5 "$URL" || true)
  if [[ "$code" == "200" ]]; then
    log "healthy after $i attempt(s)"
    exit 0
  fi
  log "attempt $i/$RETRIES: got $code, retrying in \${DELAY}s"
  sleep "$DELAY"
  DELAY=$(( DELAY * 2 &gt; 30 ? 30 : DELAY * 2 ))   # exponential backoff, capped
done
log "UNHEALTHY after $RETRIES attempts"
exit 1</pre>
<p>הביטוי <code>\${1:?...}</code> עוצר עם הודעת שימוש כשחסר URL, ו-<code>\${2:-10}</code> נותן ברירת מחדל. כל ניסיון מוגבל בעזרת <code>--max-time</code>, כדי ששרת קפוא לא יקפיא גם את הסקריפט. ההמתנה מוכפלת אחרי כל כישלון עד תקרה של 30 שניות, תבנית שנקראת <strong>exponential backoff</strong> ונותנת לשירות מתקשה מקום לנשום. ה-exit code מספר למי שקרא לסקריפט איך זה נגמר. הנה הרצה שמצליחה בניסיון השלישי:</p>
<pre>$ ./wait-healthy.sh http://localhost:8080/health 5 2
[14:02:01] attempt 1/5: got 000, retrying in 2s
[14:02:03] attempt 2/5: got 503, retrying in 4s
[14:02:07] healthy after 3 attempt(s)</pre>
<p>ב-CI, התבנית הזו בדיוק מכריעה את גורלו של deploy: עושים rollout, מריצים <code>wait-healthy</code>, ואם הוא נכשל עושים rollback.</p>
<p>יש עוד חבר אחד, שבודק את הסקריפטים עצמם. <code>shellcheck</code> קורא סקריפט בלי להריץ אותו, ומצביע על המלכודות:</p>
<pre>$ shellcheck deploy.sh
In deploy.sh line 12:
rm -rf $BUILD_DIR/*
       ^--------^ SC2086: Double quote to prevent globbing and word splitting.</pre>
<p>אלה המרכאות החסרות מהחלק הראשון, ומכונה מצאה אותן לפני שהפרודקשן מצא.</p>
<blockquote>💡 מהשטח: הרץ <code>shellcheck</code> ב-CI על כל קובץ <code>*.sh</code>. הוא תופס משתנים בלי מרכאות, פקודות <code>cat</code> מיותרות ומלכודות של <code>set -e</code>. וכשסקריפט עובר בערך 100 שורות, או צריך לוגיקה אמיתית של JSON או HTTP, עבור ל-Python או ל-Go.</blockquote>
<p>לסקריפט הניקוי מההתחלה חסרה רק שורה אחת כדי להיות בטוח: <code>set -euo pipefail</code>. הפוך אותה להרגל, שים כל משתנה במרכאות, ותן ל-shellcheck להתווכח איתך. כדי לראות מה עוד אפשר להכניס ל-pipelines האלה, חזור אל <a href="#/lesson/linux-text-processing">עיבוד טקסט</a>. וכדי להריץ את הסקריפט כל לילה ולדעת אם הוא נכשל, המשך אל <a href="#/lesson/linux-systemd-logs">systemd timers</a>.</p>`
      }
    }
  ],
  diagram: "#!/usr/bin/env bash\nset -euo pipefail          ← -e stop on error | -u no unset vars | pipefail: any stage fails\ntrap cleanup EXIT          ← always clean up\nmain() { parse \"$@\" → validate → do work → check $? }\nmain \"$@\"\n\nexit 0 = OK   1 = error   2 = usage   126 = not executable   127 = not found   128+N = signal N",
  handsOn: [
    { cmd: "bash -n deploy.sh && shellcheck deploy.sh", what: { en: "Syntax-check a script without running it, then lint it for real bugs (quoting, traps).", he: "בודק syntax של סקריפט בלי להריץ, ואז lint לבאגים אמיתיים (quoting, מלכודות)." } },
    { cmd: "bash -x ./deploy.sh staging", what: { en: "Trace execution: prints every command after expansion — the fastest way to debug a script.", he: "מעקב הרצה: מדפיס כל פקודה אחרי הרחבה — הדרך הכי מהירה לדבג סקריפט." } },
    { cmd: "for h in web{1..5}; do echo -n \"$h: \"; ssh -o ConnectTimeout=3 \"$h\" 'systemctl is-active nginx' || true; done", what: { en: "Loop over hosts web1..web5 and report nginx status on each, tolerating unreachable hosts.", he: "לולאה על web1..web5 ודיווח על מצב nginx בכל אחד, בלי ליפול על שרת לא נגיש." } },
    { cmd: "until curl -fsS http://localhost:8080/health >/dev/null; do echo waiting; sleep 2; done", what: { en: "One-line retry loop: wait until a service's health endpoint returns 2xx.", he: "לולאת retry בשורה אחת: מחכה עד שה-health endpoint של שירות מחזיר 2xx." } },
    { cmd: "while read -r line; do echo \"processing: $line\"; done < hosts.txt", what: { en: "Correctly iterate over a file line by line (handles spaces, unlike for-in-cat).", he: "מעבר נכון על קובץ שורה-שורה (מתמודד עם רווחים, בניגוד ל-for על cat)." } },
    { cmd: "cat <<'EOF' > /tmp/run.sh\n#!/usr/bin/env bash\necho \"$HOME stays literal\"\nEOF", what: { en: "Write a file with a here-doc; quoting 'EOF' prevents $variable expansion.", he: "כותב קובץ עם here-doc; ה-'EOF' במרכאות מונע הרחבה של $משתנים." } },
    { cmd: "some_cmd; echo \"exit code: $?\"", what: { en: "Print the exit code of the last command — 0 success, 127 not found, 137 SIGKILL.", he: "מדפיס את ה-exit code של הפקודה האחרונה — 0 הצלחה, 127 לא נמצא, 137 SIGKILL." } },
    { cmd: "TMP=$(mktemp -d) && trap 'rm -rf \"$TMP\"' EXIT", what: { en: "Create a safe temp directory and guarantee it's deleted when the script exits.", he: "יוצר תיקייה זמנית בטוחה ומבטיח שתימחק כשהסקריפט יוצא." } }
  ],
  mnemonic: {
    en: "\"EUP — Every Unquoted Pipe hurts\": set -e, -u, -o pipefail. And 'Quote it unless you can explain why not.'",
    he: "\"EUP\" — set -e, -u, -o pipefail בראש כל סקריפט. וכלל הזהב: 'שים מרכאות, אלא אם אתה יכול להסביר למה לא.'"
  },
  pitfalls: [
    { en: "Unquoted variables: a filename with a space becomes two arguments, an empty var disappears entirely (rm -rf $DIR/ → rm -rf /).", he: "משתנים בלי מרכאות: שם קובץ עם רווח הופך לשני ארגומנטים, ומשתנה ריק פשוט נעלם (rm -rf $DIR/ ← rm -rf /)." },
    { en: "Pipelines without pipefail: curl fails, jq happily parses nothing, the script reports success.", he: "pipelines בלי pipefail: curl נכשל, jq מפענח בשמחה כלום, והסקריפט מדווח הצלחה." },
    { en: "Spaces around = in assignments (VAR = x) — bash runs a command named VAR. No spaces: VAR=x.", he: "רווחים סביב = בהשמה (VAR = x) — bash מנסה להריץ פקודה בשם VAR. בלי רווחים: VAR=x." },
    { en: "grep/diff returning 1 for 'no match/different' under set -e kills the script. Append || true or test explicitly.", he: "grep/diff שמחזירים 1 על 'אין התאמה/שונה' תחת set -e הורגים את הסקריפט. תוסיף || true או תבדוק במפורש." }
  ],
  interview: [
    { q: { en: "What does set -euo pipefail do and why use it?", he: "מה set -euo pipefail עושה ולמה להשתמש בו?" },
      a: { en: "-e exits on the first failing command, -u treats unset variables as errors, -o pipefail makes a pipeline's status the last non-zero exit of any stage. Together they turn silent failures into loud ones, preventing a script from continuing in a broken state (e.g. after a failed cd).", he: "-e יוצא בפקודה הראשונה שנכשלת, -u מתייחס למשתנים לא מוגדרים כשגיאה, -o pipefail גורם לסטטוס של pipeline להיות ה-exit האחרון שאינו 0 מכל שלב. ביחד הם הופכים כישלונות שקטים לרועשים, ומונעים מסקריפט להמשיך במצב שבור (למשל אחרי cd שנכשל)." } },
    { q: { en: "What's the difference between \"$@\" and $*?", he: "מה ההבדל בין \"$@\" ל-$*?" },
      a: { en: "\"$@\" expands to each positional argument as a separate, intact word — the right way to pass arguments through. $* (unquoted) re-splits everything on whitespace; \"$*\" joins all args into one string. Use \"$@\" almost always.", he: "\"$@\" מתרחב לכל ארגומנט כמילה נפרדת ושלמה — הדרך הנכונה להעביר ארגומנטים הלאה. $* (בלי מרכאות) מפצל הכל מחדש לפי רווחים; \"$*\" מחבר את כולם למחרוזת אחת. כמעט תמיד משתמשים ב-\"$@\"." } },
    { q: { en: "How would you write a retry with backoff in bash?", he: "איך תכתוב retry עם backoff ב-bash?" },
      a: { en: "A for loop up to N attempts; run the command inside if (so set -e doesn't abort), exit 0 on success, otherwise log to stderr, sleep $delay and double it with a cap (delay=$((delay*2))). After the loop, exit non-zero. Add timeouts on the command itself (curl --max-time) so one attempt can't hang forever.", he: "לולאת for עד N ניסיונות; מריצים את הפקודה בתוך if (כדי ש-set -e לא יעצור), exit 0 בהצלחה, אחרת לוג ל-stderr, sleep $delay ומכפילים עם תקרה (delay=$((delay*2))). אחרי הלולאה — exit שאינו 0. מוסיפים timeout לפקודה עצמה (curl --max-time) כדי שניסיון אחד לא ייתקע לנצח." } }
  ],
  quiz: [
    { q: { en: "FILE='my report.pdf'; rm $FILE — what happens?", he: "FILE='my report.pdf'; rm $FILE — מה קורה?" },
      options: [ { en: "my report.pdf is deleted", he: "my report.pdf נמחק" }, { en: "rm tries to delete two files: 'my' and 'report.pdf'", he: "rm מנסה למחוק שני קבצים: 'my' ו-'report.pdf'" }, { en: "Syntax error", he: "שגיאת syntax" }, { en: "Nothing, rm needs -f", he: "כלום, rm צריך -f" } ],
      answer: 1, explain: { en: "Unquoted expansion undergoes word splitting. Use rm \"$FILE\".", he: "הרחבה בלי מרכאות עוברת word splitting. תשתמש ב-rm \"$FILE\"." } },
    { q: { en: "With set -e but WITHOUT pipefail, what's the exit status of 'false | true'?", he: "עם set -e אבל בלי pipefail, מה ה-exit status של 'false | true'?" },
      options: [ { en: "1 — the script exits", he: "1 — הסקריפט יוצא" }, { en: "0 — the pipeline's status is the last command's", he: "0 — הסטטוס של pipeline הוא של הפקודה האחרונה" }, { en: "2", he: "2" }, { en: "It depends on the shell version only", he: "תלוי רק בגרסת ה-shell" } ],
      answer: 1, explain: { en: "Without pipefail, only the last stage counts, so failures earlier in the pipe are hidden.", he: "בלי pipefail רק השלב האחרון נחשב, אז כישלונות מוקדמים ב-pipe מוסתרים." } },
    { q: { en: "What does ${1:?missing arg} do?", he: "מה ${1:?missing arg} עושה?" },
      options: [ { en: "Defaults $1 to 'missing arg'", he: "נותן ל-$1 ערך ברירת מחדל 'missing arg'" }, { en: "Aborts with 'missing arg' if $1 is unset or empty", he: "עוצר עם 'missing arg' אם $1 לא מוגדר או ריק" }, { en: "Checks if $1 is a file", he: "בודק אם $1 הוא קובץ" }, { en: "Prints $1 with a question mark", he: "מדפיס את $1 עם סימן שאלה" } ],
      answer: 1, explain: { en: ":- gives a default, :? fails with a message — perfect for required arguments.", he: ":- נותן ברירת מחדל, :? נכשל עם הודעה — מושלם לארגומנטים חובה." } },
    { q: { en: "In a here-doc, what's the effect of quoting the delimiter (<<'EOF')?", he: "ב-here-doc, מה ההשפעה של מרכאות סביב ה-delimiter (<<'EOF')?" },
      options: [ { en: "The body is executed as a command", he: "התוכן מורץ כפקודה" }, { en: "Variables and $(...) inside are NOT expanded", he: "משתנים ו-$(...) בפנים לא מורחבים" }, { en: "Leading tabs are stripped", he: "tabs בתחילת שורה מוסרים" }, { en: "It appends instead of overwriting", he: "זה מוסיף במקום לדרוס" } ],
      answer: 1, explain: { en: "A quoted delimiter makes the body literal. Tab stripping is <<-, appending is >>.", he: "delimiter במרכאות הופך את התוכן למילולי. הסרת tabs זה <<-, הוספה זה >>." } }
  ],
  playground: "terminal",
  related: ["linux-text-processing", "linux-processes", "linux-toolkit"]
});

/* ============================== 10. PERFORMANCE IN 60 SECONDS ============================== */
INFRA.lessons.push({
  id: "linux-performance-60s",
  track: "linux",
  order: 10,
  icon: "⏱️",
  level: 3,
  minutes: 20,
  title: { en: "Linux performance analysis in 60 seconds", he: "ניתוח ביצועים ב-Linux ב-60 שניות" },
  tldr: {
    en: "Ten commands, one minute, in a fixed order: uptime, dmesg, vmstat, mpstat, pidstat, iostat, free, sar DEV, sar TCP, top — and you'll know whether the box is starved for CPU, memory, disk or network before anyone opens a dashboard.",
    he: "עשר פקודות, דקה אחת, בסדר קבוע: uptime, dmesg, vmstat, mpstat, pidstat, iostat, free, sar DEV, sar TCP, top — ותדע אם לשרת חסר CPU, זיכרון, דיסק או רשת עוד לפני שמישהו פתח דשבורד."
  },
  intro: {
    en: `<p>"The server is slow." That's the whole message. The person who sent it is already suggesting a restart, and somebody else wants a bigger machine. Both may work, and neither will tell you what happened or stop it from happening again tomorrow.</p><p>Before you change anything, take one minute. Brendan Gregg's team at Netflix published a list of ten commands to run in a fixed order as soon as you connect to a sick server. None of them fixes anything. Together they tell you which resource is in trouble: CPU, memory, disk or network. We'll follow one server through the whole list, learn which number to read in each output, and end with a table that turns what you see into what to do next.</p>`,
    he: `<p>"השרת איטי". זו כל ההודעה. מי ששלח אותה כבר מציע restart, ומישהו אחר רוצה מכונה גדולה יותר. אולי שניהם יעזרו, אבל אף אחד מהם לא יספר לך מה קרה, ולא ימנע מזה לקרות שוב מחר.</p><p>לפני שמשנים משהו, קח דקה אחת. הצוות של Brendan Gregg ב-Netflix פרסם רשימה של עשר פקודות שמריצים בסדר קבוע, ברגע שמתחברים לשרת חולה. אף אחת מהן לא מתקנת כלום. ביחד הן מגלות איזה משאב בצרה: CPU, זיכרון, דיסק או רשת. נלווה שרת אחד לאורך כל הרשימה, נלמד איזה מספר לקרוא בכל פלט, ונסיים בטבלה שמתרגמת את מה שרואים לצעד הבא.</p>`
  },
  analogy: {
    en: "It's an ER triage. You don't start with an MRI; you check pulse, breathing, blood pressure and temperature in a fixed order, in a minute, and the numbers tell you which specialist to call. uptime is the pulse, dmesg is 'any recent trauma?', vmstat is the full vitals monitor, and iostat/sar are the specialists' quick tests. This checklist comes from Brendan Gregg's Netflix team — it's how they triage a sick instance.",
    he: "זה טריאז' במיון. לא מתחילים מ-MRI; בודקים דופק, נשימה, לחץ דם וחום בסדר קבוע, תוך דקה, והמספרים אומרים לאיזה מומחה לקרוא. uptime זה הדופק, dmesg זה 'הייתה איזו טראומה לאחרונה?', vmstat זה מוניטור המדדים המלא, ו-iostat/sar הם הבדיקות המהירות של המומחים. הצ'קליסט הזה מגיע מהצוות של Brendan Gregg ב-Netflix — ככה הם עושים טריאז' לשרת חולה."
  },
  sections: [
    {
      h: { en: "Commands 1-2: take the pulse, ask about recent injuries", he: "פקודות 1-2: למדוד דופק, ולשאול על פציעות אחרונות" },
      body: {
        en: `<p>The first command costs you one second. Put it next to the number of CPUs, which <code>nproc</code> prints, because without that it means nothing:</p>
<pre>$ uptime
 14:31:02 up 41 days,  3:12,  2 users,  load average: 30.02, 26.43, 19.02
$ nproc
8</pre>
<p><strong>Load average</strong> is the average number of tasks that were running <em>or waiting</em>, over the last 1, 5 and 15 minutes. On this server it's 30 with 8 CPUs, so a long queue has formed. The three numbers also show the <em>trend</em>. The first is the newest, so 30, 26, 19 tells you that things are getting worse, not better.</p>
<p>What are they waiting for? You can't tell yet. On Linux the load counts tasks waiting for a CPU, and also tasks in the uninterruptible D-state, which usually means waiting for a disk. So keep the number in mind, and ask the kernel whether something happened recently:</p>
<pre>$ dmesg -T | tail
[Thu Nov 12 14:29:51 2026] Out of memory: Killed process 4121 (java) total-vm:9123412kB, anon-rss:7340032kB
[Thu Nov 12 14:30:02 2026] TCP: request_sock_TCP: Possible SYN flooding on port 443. Sending cookies.
[Thu Nov 12 14:30:40 2026] blk_update_request: I/O error, dev nvme1n1, sector 2097152</pre>
<p><code>dmesg</code> shows what applications never write to their logs, and this server has three serious stories to tell. The kernel killed <code>java</code> because the memory ran out (an <strong>OOM kill</strong>), it suspects a flood of new connections (a SYN flood), and there's an I/O error on a disk. Segfaults and network card resets appear here too. These ten seconds sometimes solve the whole incident.</p>
<blockquote>💡 Real world: high load with <em>low</em> CPU usage almost always means that processes are stuck in D-state on slow storage or NFS. It's a disk problem dressed up as a CPU problem, and it's the reason that load alone never tells you where the bottleneck is.</blockquote>
<p>So is our queue waiting for CPU, or for the disk? The next three commands answer that.</p>`,
        he: `<p>הפקודה הראשונה עולה לך שנייה אחת. שים אותה ליד מספר ה-CPUs, ש-<code>nproc</code> מדפיס, כי בלעדיו היא לא אומרת כלום:</p>
<pre>$ uptime
 14:31:02 up 41 days,  3:12,  2 users,  load average: 30.02, 26.43, 19.02
$ nproc
8</pre>
<p><strong>Load average</strong> הוא המספר הממוצע של tasks שרצו <em>או חיכו</em>, בדקה האחרונה, ב-5 הדקות האחרונות וב-15 הדקות האחרונות. בשרת הזה הוא 30 על 8 CPUs, כלומר נוצר תור ארוך. שלושת המספרים מראים גם את ה<em>מגמה</em>. הראשון הוא החדש ביותר, ולכן 30 ← 26 ← 19 אומר שהמצב מחמיר ולא משתפר.</p>
<p>למה הם מחכים? עוד אי אפשר לדעת. ב-Linux ה-load סופר tasks שמחכים ל-CPU, וגם tasks במצב D (uninterruptible), שבדרך כלל אומר המתנה לדיסק. אז זכור את המספר, ושאל את ה-kernel אם קרה משהו לאחרונה:</p>
<pre>$ dmesg -T | tail
[Thu Nov 12 14:29:51 2026] Out of memory: Killed process 4121 (java) total-vm:9123412kB, anon-rss:7340032kB
[Thu Nov 12 14:30:02 2026] TCP: request_sock_TCP: Possible SYN flooding on port 443. Sending cookies.
[Thu Nov 12 14:30:40 2026] blk_update_request: I/O error, dev nvme1n1, sector 2097152</pre>
<p>הפקודה <code>dmesg</code> מציגה את מה שאפליקציות אף פעם לא כותבות ללוג שלהן, ולשרת הזה יש שלושה סיפורים רציניים. ה-kernel הרג את <code>java</code> כי נגמר הזיכרון (<strong>OOM kill</strong>), הוא חושד בהצפה של חיבורים חדשים (SYN flood), ויש שגיאת I/O באחד הדיסקים. גם segfaults ו-resets של כרטיס הרשת מופיעים כאן. עשר השניות האלה פותרות לפעמים את כל התקלה.</p>
<blockquote>💡 מהשטח: load גבוה עם שימוש <em>נמוך</em> ב-CPU אומר כמעט תמיד שתהליכים תקועים במצב D על storage איטי או NFS. זו בעיית דיסק שמתחפשת לבעיית CPU, והיא הסיבה ש-load לבדו אף פעם לא אומר איפה צוואר הבקבוק.</blockquote>
<p>אז התור שלנו מחכה ל-CPU או לדיסק? שלוש הפקודות הבאות עונות על זה.</p>`
      }
    },
    {
      h: { en: "Commands 3-5: is the CPU busy, and who keeps it busy?", he: "פקודות 3-5: ה-CPU עסוק, ומי מעסיק אותו?" },
      body: {
        en: `<p><code>vmstat 1</code> prints one line per second, with the whole machine in it. It looks intimidating, but you only need a few columns. Skip the first line, which is an average since boot, and look at <code>r</code> and at the group on the right:</p>
<pre>$ vmstat 1
procs -----------memory---------- ---swap-- -----io---- -system-- ------cpu-----
 r  b   swpd   free   buff  cache   si   so    bi    bo   in   cs us sy id wa st
34  0      0 200889  73708 591828    0    0     0     5    6   10 96  1  3  0  0
32  0      0 200937  73708 591860    0    0     0   592 13284 4282 98  1  1  0  0</pre>
<p><code>r</code> is the number of tasks that want a CPU right now. Here it's above 30 on a machine with 8, so the CPU is saturated, and we have our answer about the queue. <code>b</code> counts tasks blocked on I/O, and it's zero. <code>si/so</code> are memory pages moving in and out of swap, and anything other than zero there means memory pressure.</p>
<p>The columns <code>us/sy/id/wa/st</code> divide the CPU's time: your programs, the kernel, idle, <strong>iowait</strong> (idle while waiting for a disk) and <strong>steal</strong>. Steal is time that the hypervisor gave to somebody else, because of a noisy neighbour or because a burstable instance is running out of credits. Here 96-98% goes to <code>us</code>, meaning ordinary program code.</p>
<p>Next, is the work spread evenly, and which process is doing it?</p>
<pre>$ mpstat -P ALL 1
CPU    %usr   %nice    %sys %iowait    %irq   %soft  %steal  %idle
all   98.47    0.00    0.75    0.00    0.00    0.00    0.00    0.78
  0   96.04    0.00    2.97    0.00    0.00    0.00    0.00    0.99
  1   97.00    0.00    1.00    0.00    0.00    0.00    0.00    2.00
$ pidstat 1
UID   PID    %usr %system  %guest   %CPU   CPU  Command
1000  4121  765.00    3.00    0.00  768.00    2  java
1000  9902   12.00    1.00    0.00   13.00    5  node</pre>
<p><strong>mpstat -P ALL</strong> shows each CPU separately, and here they're all busy. If one were at 100% and the rest idle, you'd be looking at a single-threaded program, or at one busy hardware interrupt (IRQ), and adding CPUs wouldn't help. <strong>pidstat</strong> is like <code>top</code> without clearing the screen, so you can scroll back and paste it into the incident channel. It names the culprit: <code>java</code> at 768%, which is about 7.7 cores.</p>
<p>It's tempting to stop here. Don't, because a server can have more than one problem.</p>`,
        he: `<p>הפקודה <code>vmstat 1</code> מדפיסה שורה אחת בשנייה, ובה כל המכונה. היא נראית מאיימת, אבל צריך רק כמה עמודות. דלג על השורה הראשונה, שהיא ממוצע מאז ה-boot, והסתכל על <code>r</code> ועל הקבוצה שבצד ימין:</p>
<pre>$ vmstat 1
procs -----------memory---------- ---swap-- -----io---- -system-- ------cpu-----
 r  b   swpd   free   buff  cache   si   so    bi    bo   in   cs us sy id wa st
34  0      0 200889  73708 591828    0    0     0     5    6   10 96  1  3  0  0
32  0      0 200937  73708 591860    0    0     0   592 13284 4282 98  1  1  0  0</pre>
<p>העמודה <code>r</code> היא מספר ה-tasks שרוצים CPU ברגע זה. כאן היא מעל 30 במכונה עם 8, כלומר ה-CPU רווי, וקיבלנו תשובה לגבי התור. <code>b</code> סופרת tasks שחסומים על I/O, והיא אפס. <code>si/so</code> הם דפי זיכרון שנכנסים ל-swap ויוצאים ממנו, וכל ערך שאינו אפס שם אומר לחץ זיכרון.</p>
<p>העמודות <code>us/sy/id/wa/st</code> מחלקות את הזמן של ה-CPU: התוכנות שלך, ה-kernel, זמן פנוי, <strong>iowait</strong> (פנוי בזמן שמחכים לדיסק) ו-<strong>steal</strong>. steal הוא זמן שה-hypervisor נתן למישהו אחר, בגלל שכן רועש או כי ל-instance מסוג burstable נגמרים ה-credits. כאן 96-98% הולכים ל-<code>us</code>, כלומר לקוד רגיל של תוכנות.</p>
<p>השאלה הבאה: האם העבודה מתחלקת שווה, ואיזה תהליך עושה אותה?</p>
<pre>$ mpstat -P ALL 1
CPU    %usr   %nice    %sys %iowait    %irq   %soft  %steal  %idle
all   98.47    0.00    0.75    0.00    0.00    0.00    0.00    0.78
  0   96.04    0.00    2.97    0.00    0.00    0.00    0.00    0.99
  1   97.00    0.00    1.00    0.00    0.00    0.00    0.00    2.00
$ pidstat 1
UID   PID    %usr %system  %guest   %CPU   CPU  Command
1000  4121  765.00    3.00    0.00  768.00    2  java
1000  9902   12.00    1.00    0.00   13.00    5  node</pre>
<p><strong>mpstat -P ALL</strong> מציג כל CPU בנפרד, וכאן כולם עסוקים. אם אחד היה ב-100% והשאר פנויים, היית מסתכל על תוכנה שהיא single-threaded, או על interrupt אחד עמוס של החומרה (IRQ), ותוספת CPUs לא הייתה עוזרת. <strong>pidstat</strong> דומה ל-<code>top</code> אבל לא מנקה את המסך, ולכן אפשר לגלול אחורה ולהדביק אותו בערוץ של התקלה. הוא אומר מי האשם: <code>java</code> עם 768%, שהם בערך 7.7 ליבות.</p>
<p>מפתה לעצור כאן. אל תעצור, כי לשרת יכולה להיות יותר מבעיה אחת.</p>`
      }
    },
    {
      h: { en: "Commands 6-7: the disk and the memory", he: "פקודות 6-7: הדיסק והזיכרון" },
      body: {
        en: `<p>Remember the I/O error in <code>dmesg</code>? <code>iostat</code> shows how each disk is feeling. <code>-x</code> adds the detailed columns and <code>-z</code> hides disks that do nothing:</p>
<pre>$ iostat -xz 1
Device   r/s     w/s   rkB/s    wkB/s  r_await w_await aqu-sz  %util
nvme0n1  0.00   12.0    0.00    96.00     0.00    0.42   0.01   0.80
nvme1n1 812.0  1403.0 51968.0 112240.0   18.30   41.70  61.20  99.60</pre>
<p>Compare the two lines. <code>nvme0n1</code> is resting. On <code>nvme1n1</code> a write takes 41.70 ms, and that's what <code>r_await/w_await</code> measure: milliseconds per request, including the time it waits in the queue. On SSD or NVMe, tens of ms is bad. <code>aqu-sz</code> is the average length of the queue, and above 1 means that requests are waiting. Here it's 61.</p>
<p><code>%util</code> is the share of time that the disk was busy, and it needs care. On a single spinning disk, ~100% means it's saturated. NVMe drives and RAID arrays serve many requests in parallel, so they can show 100% and still have room. Judge them by the wait and the queue. By those measures, <code>nvme1n1</code> is clearly a bottleneck.</p>
<p>Now memory, and here is the most misread number in Linux:</p>
<pre>$ free -m
               total        used        free      shared  buff/cache   available
Mem:           15883       14921         211          44         750         612
Swap:           2047        1980          67</pre>
<p>Ignore the <code>free</code> column. Linux uses spare RAM as a cache for files (the page cache) and gives it back on demand, so a low number there is normal and healthy. Read <strong>available</strong>. On this server it's 612MB out of 15.8GB, <em>and</em> the swap is nearly full, which is real pressure. Expect movement in <code>si/so</code>, and soon another OOM kill in <code>dmesg</code>.</p>
<p>Three resources down, one to go.</p>`,
        he: `<p>זוכר את שגיאת ה-I/O ב-<code>dmesg</code>? הפקודה <code>iostat</code> מראה מה שלום כל דיסק. הדגל <code>-x</code> מוסיף את העמודות המפורטות, ו-<code>-z</code> מסתיר דיסקים שלא עושים כלום:</p>
<pre>$ iostat -xz 1
Device   r/s     w/s   rkB/s    wkB/s  r_await w_await aqu-sz  %util
nvme0n1  0.00   12.0    0.00    96.00     0.00    0.42   0.01   0.80
nvme1n1 812.0  1403.0 51968.0 112240.0   18.30   41.70  61.20  99.60</pre>
<p>השווה בין שתי השורות. <code>nvme0n1</code> נח. ב-<code>nvme1n1</code> כתיבה לוקחת 41.70 ms, וזה מה שהעמודות <code>r_await/w_await</code> מודדות: מילישניות לכל בקשה, כולל הזמן שהיא מחכה בתור. ב-SSD או ב-NVMe, עשרות ms זה רע. <code>aqu-sz</code> הוא האורך הממוצע של התור, ומעל 1 פירושו שבקשות מחכות. כאן הוא 61.</p>
<p>העמודה <code>%util</code> היא החלק מהזמן שבו הדיסק היה עסוק, וצריך להיזהר איתה. בדיסק מסתובב בודד, קרוב ל-100% אומר שהוא רווי. כונני NVMe ומערכי RAID משרתים הרבה בקשות במקביל, ולכן הם יכולים להראות 100% ועדיין יש להם מקום. אותם שופטים לפי זמן ההמתנה והתור. לפי המדדים האלה, <code>nvme1n1</code> הוא בבירור צוואר בקבוק.</p>
<p>עכשיו הזיכרון, וכאן נמצא המספר שהכי הרבה אנשים קוראים לא נכון ב-Linux:</p>
<pre>$ free -m
               total        used        free      shared  buff/cache   available
Mem:           15883       14921         211          44         750         612
Swap:           2047        1980          67</pre>
<p>התעלם מהעמודה <code>free</code>. Linux משתמש ב-RAM פנוי כ-cache לקבצים (ה-page cache) ומחזיר אותו לפי דרישה, ולכן מספר נמוך שם הוא נורמלי ובריא. קרא את <strong>available</strong>. בשרת הזה הוא 612MB מתוך 15.8GB, <em>וגם</em> ה-swap כמעט מלא, וזה כבר לחץ אמיתי. צפה לתנועה ב-<code>si/so</code>, ובקרוב לעוד OOM kill ב-<code>dmesg</code>.</p>
<p>בדקנו שלושה משאבים, ונשאר אחד.</p>`
      }
    },
    {
      h: { en: "Commands 8-10: the network, and one last look", he: "פקודות 8-10: הרשת, ומבט אחד אחרון" },
      body: {
        en: `<p><code>sar</code> covers the network from two angles. First, how much data passes through each interface:</p>
<pre>$ sar -n DEV 1
IFACE   rxpck/s  txpck/s    rxkB/s    txkB/s  %ifutil
eth0   22190.0  18765.0  118034.1  121410.6    96.70
lo        14.0     14.0       1.4       1.4     0.00</pre>
<p>Compare <code>rxkB/s</code> and <code>txkB/s</code>, each on its own, with the limit of the network card or of the instance. As a rule of thumb, ~120MB/s is about 1 Gbit/s. Here <code>%ifutil</code> is 96.7, so this pipe is full as well.</p>
<p>Second, what the TCP connections are going through:</p>
<pre>$ sar -n TCP,ETCP 1
active/s passive/s    iseg/s    oseg/s
    1.00    412.00  21544.00  19870.00
atmptf/s  estres/s retrans/s isegerr/s   orsts/s
    0.00      3.00    214.00      0.00     51.00</pre>
<p><code>active/s</code> counts connections that this server opened, and <code>passive/s</code> counts the ones it accepted, a rough measure of how much work arrives. <code>retrans/s</code> is the one to worry about: packets that had to be sent again. When it's high compared with <code>oseg/s</code>, the segments sent, packets are being lost, or the other side can't keep up.</p>
<p>Only now do we open the tool that most people open first:</p>
<pre>$ top        # then: 1 = per-CPU, M = sort by mem, P = by CPU, c = full cmd, H = threads</pre>
<p><strong>top</strong> comes last because by now you know what to look for. Use it to confirm what you've seen and to catch what you missed: the load line, <code>%wa</code>, <code>st</code> and the processes at the top.</p>
<blockquote>⚠️ Production tip: mpstat, pidstat, iostat and sar come from a package called <code>sysstat</code>. Install it on <em>every</em> base image <em>before</em> you need it, because with a full disk or a hung package mirror you won't be able to. Enable its collector too, and <code>sar -u -f /var/log/sysstat/saXX</code> will show you what happened yesterday at 3am.</blockquote>
<p>One minute has passed, and we have a pile of numbers. What do they say together?</p>`,
        he: `<p>הפקודה <code>sar</code> מכסה את הרשת משתי זוויות. קודם כול, כמה נתונים עוברים בכל ממשק:</p>
<pre>$ sar -n DEV 1
IFACE   rxpck/s  txpck/s    rxkB/s    txkB/s  %ifutil
eth0   22190.0  18765.0  118034.1  121410.6    96.70
lo        14.0     14.0       1.4       1.4     0.00</pre>
<p>השווה את <code>rxkB/s</code> ואת <code>txkB/s</code>, כל אחד בנפרד, למגבלה של כרטיס הרשת או של ה-instance. ככלל אצבע, קצב של 120MB/s הוא בערך 1 Gbit/s. כאן <code>%ifutil</code> הוא 96.7, כלומר גם הצינור הזה מלא.</p>
<p>ושנית, מה עובר על חיבורי ה-TCP:</p>
<pre>$ sar -n TCP,ETCP 1
active/s passive/s    iseg/s    oseg/s
    1.00    412.00  21544.00  19870.00
atmptf/s  estres/s retrans/s isegerr/s   orsts/s
    0.00      3.00    214.00      0.00     51.00</pre>
<p>העמודה <code>active/s</code> סופרת חיבורים שהשרת הזה פתח, ו-<code>passive/s</code> סופרת את אלה שהוא קיבל, מדד גס לכמות העבודה שמגיעה. <code>retrans/s</code> היא זו שצריכה להדאיג: פקטות שהיה צריך לשלוח שוב. כשהיא גבוהה ביחס ל-<code>oseg/s</code>, מספר ה-segments שנשלחו, יש איבוד פקטות, או שהצד השני לא עומד בקצב.</p>
<p>רק עכשיו פותחים את הכלי שרוב האנשים פותחים ראשון:</p>
<pre>$ top        # then: 1 = per-CPU, M = sort by mem, P = by CPU, c = full cmd, H = threads</pre>
<p><strong>top</strong> מגיע אחרון כי עכשיו אתה כבר יודע מה לחפש. השתמש בו כדי לאשר את מה שראית ולתפוס את מה שפספסת: שורת ה-load, <code>%wa</code>, <code>st</code> והתהליכים שבראש הרשימה.</p>
<blockquote>⚠️ טיפ לפרודקשן: הכלים mpstat, pidstat, iostat ו-sar מגיעים מחבילה בשם <code>sysstat</code>. התקן אותה על <em>כל</em> base image <em>לפני</em> שאתה צריך אותה, כי עם דיסק מלא או mirror תקוע של חבילות כבר לא תוכל. הפעל גם את ה-collector שלה, ואז <code>sar -u -f /var/log/sysstat/saXX</code> יראה לך מה קרה אתמול ב-3 בלילה.</blockquote>
<p>עברה דקה, ויש לנו ערימה של מספרים. מה הם אומרים ביחד?</p>`
      }
    },
    {
      h: { en: "From \"it's slow\" to the next step", he: "מ\"השרת איטי\" לצעד הבא" },
      body: {
        en: `<p>Each symptom points to a resource, and each resource has a natural next question. Keep this table near you until you know it by heart:</p>
<table>
<tr><th>You see</th><th>It means</th><th>Next step</th></tr>
<tr><td>vmstat <code>r</code> &gt; nproc, <code>us</code> ~100%</td><td>CPU saturation</td><td>pidstat → profile the hot process (perf top), scale out</td></tr>
<tr><td>high <code>sy</code></td><td>kernel time: syscalls, context switches</td><td>strace -c, check <code>cs</code> column, lock contention</td></tr>
<tr><td>high <code>wa</code>, <code>b</code> &gt; 0, high load + idle CPU</td><td>waiting on disk</td><td>iostat -xz → which device; iotop/pidstat -d → which process</td></tr>
<tr><td><code>st</code> &gt; 5-10%</td><td>hypervisor stealing CPU</td><td>bigger / non-burstable instance, check CPU credits</td></tr>
<tr><td>low <code>available</code>, <code>si/so</code> &gt; 0, OOM in dmesg</td><td>memory pressure</td><td>ps --sort=-rss, fix leak / raise limits</td></tr>
<tr><td>%ifutil ~100, retrans/s high</td><td>network saturation or loss</td><td>ss -ti, mtr, check instance bandwidth limits</td></tr>
</table>
<p>There's a method behind the table. Brendan Gregg calls it <strong>USE</strong>: for every resource, check <strong>U</strong>tilization (how busy it is), <strong>S</strong>aturation (whether work is queueing) and <strong>E</strong>rrors. These 60 seconds cover all three for the CPU, the memory, the disk and the network.</p>
<p>Now let's answer the message we started with. The CPU is saturated, and <code>java</code> uses about 7.7 of the 8 cores. The memory is nearly gone, and one <code>java</code> process was already killed for it. One disk has a long queue and has reported errors, and the network is close to its limit. That's a very different answer from "it's slow, let's restart". A restart would have cleared the memory, hidden the evidence, and left the failing disk in place.</p>
<p>What should you take from this? Always the same order, always the whole list, and don't stop at the first red number. Try it on a healthy server too, so that you'll know what normal looks like. From here, follow the resource that failed: <a href="#/lesson/linux-processes">look inside the process</a> that's eating the CPU, or continue to <a href="#/lesson/storage-io">storage and I/O</a> if it was the disk.</p>`,
        he: `<p>כל סימפטום מצביע על משאב, ולכל משאב יש שאלת המשך טבעית. שמור את הטבלה הזו קרוב אליך עד שתכיר אותה בעל פה:</p>
<table>
<tr><th>מה רואים</th><th>מה זה אומר</th><th>הצעד הבא</th></tr>
<tr><td>vmstat <code>r</code> &gt; nproc, <code>us</code> ~100%</td><td>רוויית CPU</td><td>pidstat ← profile לתהליך החם (perf top), scale out</td></tr>
<tr><td><code>sy</code> גבוה</td><td>זמן kernel: syscalls, context switches</td><td>strace -c, לבדוק את עמודת <code>cs</code>, lock contention</td></tr>
<tr><td><code>wa</code> גבוה, <code>b</code> &gt; 0, load גבוה + CPU פנוי</td><td>מחכים לדיסק</td><td>iostat -xz ← איזה device; iotop/pidstat -d ← איזה תהליך</td></tr>
<tr><td><code>st</code> &gt; 5-10%</td><td>ה-hypervisor גונב CPU</td><td>instance גדול יותר / לא burstable, לבדוק CPU credits</td></tr>
<tr><td><code>available</code> נמוך, <code>si/so</code> &gt; 0, OOM ב-dmesg</td><td>לחץ זיכרון</td><td>ps --sort=-rss, לתקן leak / להעלות limits</td></tr>
<tr><td>%ifutil ~100, retrans/s גבוה</td><td>רוויית רשת או איבוד פקטות</td><td>ss -ti, mtr, לבדוק מגבלות רוחב פס של ה-instance</td></tr>
</table>
<p>מאחורי הטבלה יש שיטה. Brendan Gregg קורא לה <strong>USE</strong>: לכל משאב בודקים <strong>U</strong>tilization (כמה הוא עסוק), <strong>S</strong>aturation (האם נוצר תור) ו-<strong>E</strong>rrors (שגיאות). 60 השניות האלה מכסות את שלושתם ב-CPU, בזיכרון, בדיסק וברשת.</p>
<p>עכשיו אפשר לענות על ההודעה שהתחלנו ממנה. ה-CPU רווי, ו-<code>java</code> משתמש בערך ב-7.7 מתוך 8 הליבות. הזיכרון כמעט נגמר, ותהליך <code>java</code> אחד כבר נהרג בגלל זה. באחד הדיסקים יש תור ארוך והוא דיווח על שגיאות, והרשת קרובה לקצה שלה. זו תשובה שונה מאוד מ"זה איטי, בוא נעשה restart". ה-restart היה מנקה את הזיכרון, מסתיר את הראיות, ומשאיר את הדיסק התקול במקומו.</p>
<p>מה לקחת מכאן? תמיד אותו סדר, תמיד כל הרשימה, ולא לעצור במספר האדום הראשון. נסה את זה גם על שרת בריא, כדי שתדע איך נראה מצב תקין. מכאן לך אחרי המשאב שנכשל: <a href="#/lesson/linux-processes">הצץ לתוך התהליך</a> שאוכל את ה-CPU, או המשך אל <a href="#/lesson/storage-io">אחסון ו-I/O</a> אם זה היה הדיסק.</p>`
      }
    }
  ],
  diagram: "  1 uptime          load trend vs nproc\n  2 dmesg -T|tail   OOM, I/O errors, SYN flood\n  3 vmstat 1        r, b, si/so, us sy id wa st\n  4 mpstat -P ALL 1 per-CPU imbalance\n  5 pidstat 1       which process eats CPU\n  6 iostat -xz 1    await, aqu-sz, %util per disk\n  7 free -m         'available', swap\n  8 sar -n DEV 1    NIC throughput vs limit\n  9 sar -n TCP,ETCP 1  conn rate, retransmits\n 10 top             confirm\n\n CPU ─┐  Memory ─┐  Disk ─┐  Network ─┐   → Utilization? Saturation? Errors?",
  handsOn: [
    { cmd: "uptime; nproc", what: { en: "Load averages (1/5/15 min) next to the CPU count — is work queueing, and is it getting worse?", he: "load averages (1/5/15 דקות) ליד מספר ה-CPUs — יש תור, והוא מחמיר?" } },
    { cmd: "dmesg -T | tail -20", what: { en: "Recent kernel messages with human timestamps: OOM kills, disk errors, network drops.", he: "הודעות kernel אחרונות עם זמנים קריאים: OOM kills, שגיאות דיסק, נפילות רשת." } },
    { cmd: "vmstat 1 5", what: { en: "Five 1-second samples of run queue, swap, I/O and CPU split (us/sy/id/wa/st). Ignore line 1.", he: "חמש דגימות של שנייה: תור ריצה, swap, I/O וחלוקת CPU (us/sy/id/wa/st). מתעלמים משורה 1." } },
    { cmd: "mpstat -P ALL 1 3", what: { en: "Per-CPU utilization — spot a single pegged core (single-threaded bottleneck or IRQ).", he: "ניצולת לכל CPU — לזהות ליבה אחת תקועה ב-100% (צוואר בקבוק single-threaded או IRQ)." } },
    { cmd: "pidstat 1 5", what: { en: "Per-process CPU usage over time, without top's screen clearing.", he: "שימוש CPU לכל תהליך לאורך זמן, בלי שהמסך מתנקה כמו ב-top." } },
    { cmd: "iostat -xz 1 5", what: { en: "Extended per-disk stats, hiding idle devices: latency (await), queue (aqu-sz), %util.", he: "סטטיסטיקות מורחבות לכל דיסק בלי devices רדומים: latency (await), תור (aqu-sz), %util." } },
    { cmd: "free -m", what: { en: "Memory in MB — look at 'available' (not 'free') and whether swap is in use.", he: "זיכרון ב-MB — מסתכלים על 'available' (לא 'free') והאם ה-swap בשימוש." } },
    { cmd: "sar -n DEV 1 5", what: { en: "Network throughput per interface (packets and kB/s) — compare against the instance bandwidth.", he: "תפוקת רשת לכל ממשק (פקטות ו-kB/s) — להשוות למגבלת רוחב הפס של ה-instance." } },
    { cmd: "sar -n TCP,ETCP 1 5", what: { en: "TCP connection rates and retransmits per second — new-connection storms and packet loss.", he: "קצב חיבורי TCP ו-retransmits לשנייה — סערות חיבורים חדשים ואיבוד פקטות." } },
    { cmd: "pidstat -d 1 5", what: { en: "Per-process disk read/write rates — find who is hammering the disk.", he: "קצב קריאה/כתיבה לדיסק לכל תהליך — למצוא מי מפציץ את הדיסק." } }
  ],
  mnemonic: {
    en: "\"U Do Very Many Pretty Important Fixes So Saturation Ends\": Uptime, Dmesg, Vmstat, Mpstat, Pidstat, Iostat, Free, Sar DEV, Sar TCP, (top) — and for every resource ask U-S-E: Utilization, Saturation, Errors.",
    he: "כמו טריאז' במיון: 'דופק ← טראומה ← מוניטור ← מומחים ← אישור' = uptime ← dmesg ← vmstat/mpstat/pidstat ← iostat/free/sar ← top. ולכל משאב שואלים USE: ניצולת, תור, שגיאות."
  },
  pitfalls: [
    { en: "Reading load average as CPU usage — on Linux it includes tasks waiting on disk (D-state). Always compare with vmstat's us/wa.", he: "לקרוא load average כשימוש CPU — ב-Linux הוא כולל tasks שמחכים לדיסק (מצב D). תמיד להשוות ל-us/wa ב-vmstat." },
    { en: "Panicking about low 'free' memory — Linux fills spare RAM with page cache. Watch 'available' and swap activity.", he: "להיבהל מ-'free' נמוך — Linux ממלא RAM פנוי ב-page cache. מסתכלים על 'available' ועל פעילות swap." },
    { en: "Trusting the first line of vmstat/iostat — it's the average since boot, not now.", he: "לסמוך על השורה הראשונה של vmstat/iostat — זה ממוצע מאז ה-boot, לא מה שקורה עכשיו." },
    { en: "Treating %util ~100% on NVMe/RAID as saturation — these devices handle many parallel I/Os; check await and aqu-sz instead.", he: "להתייחס ל-%util ~100% ב-NVMe/RAID כרוויה — הם מטפלים בהרבה I/Os במקביל; תסתכל על await ו-aqu-sz במקום." }
  ],
  interview: [
    { q: { en: "You SSH into a slow server. What do you run in the first minute?", he: "נכנסת ב-SSH לשרת איטי. מה אתה מריץ בדקה הראשונה?" },
      a: { en: "uptime (load trend vs nproc), dmesg -T | tail (OOM, disk errors), vmstat 1 (run queue, swap, us/sy/wa/st), mpstat -P ALL 1 (per-CPU imbalance), pidstat 1 (top CPU consumers), iostat -xz 1 (disk latency/queue), free -m (available memory), sar -n DEV 1 and sar -n TCP,ETCP 1 (network throughput, retransmits), then top. That classifies the bottleneck as CPU, memory, disk or network before deeper profiling.", he: "uptime (מגמת load מול nproc), dmesg -T | tail (OOM, שגיאות דיסק), vmstat 1 (תור ריצה, swap, us/sy/wa/st), mpstat -P ALL 1 (חוסר איזון בין CPUs), pidstat 1 (מי אוכל CPU), iostat -xz 1 (latency ותור בדיסק), free -m (זיכרון available), sar -n DEV 1 ו-sar -n TCP,ETCP 1 (תפוקת רשת, retransmits), ואז top. ככה מסווגים את צוואר הבקבוק ל-CPU, זיכרון, דיסק או רשת לפני profiling עמוק." } },
    { q: { en: "Load average is 40 on a 16-core box but CPU is 70% idle. What's happening?", he: "load average הוא 40 על שרת עם 16 ליבות אבל ה-CPU 70% idle. מה קורה?" },
      a: { en: "Linux load counts tasks in uninterruptible sleep (D-state), typically blocked on disk or NFS I/O. Confirm with vmstat (b column, wa), ps -eo stat,pid,cmd | grep '^D', and iostat -xz for a device with high await/queue. The fix is on the storage side, not more CPU.", he: "ה-load ב-Linux סופר tasks ב-uninterruptible sleep (מצב D), בדרך כלל חסומים על I/O לדיסק או NFS. מאשרים עם vmstat (עמודת b, wa), ps -eo stat,pid,cmd | grep '^D', ו-iostat -xz כדי למצוא device עם await/תור גבוהים. התיקון בצד ה-storage, לא עוד CPU." } },
    { q: { en: "What is CPU steal time and when does it matter?", he: "מה זה CPU steal time ומתי זה משנה?" },
      a: { en: "The percentage of time a virtual CPU wanted to run but the hypervisor was serving another guest. Sustained steal above ~5-10% means noisy neighbors or exhausted burst credits (e.g. AWS t3). Your app slows down while its own CPU% looks moderate. Fix: larger or dedicated/non-burstable instance types.", he: "אחוז הזמן שה-vCPU רצה לרוץ אבל ה-hypervisor שירת guest אחר. steal קבוע מעל ~5-10% אומר שכנים רועשים או credits של burst שנגמרו (למשל t3 ב-AWS). האפליקציה מאטה בזמן שה-CPU% שלה נראה סביר. התיקון: instance גדול יותר או dedicated/לא burstable." } }
  ],
  quiz: [
    { q: { en: "vmstat shows r=2, b=12, wa=55, us=5 on an 8-CPU box. What's the bottleneck?", he: "vmstat מראה r=2, b=12, wa=55, us=5 על שרת עם 8 CPUs. מה צוואר הבקבוק?" },
      options: [ { en: "CPU", he: "CPU" }, { en: "Disk I/O", he: "I/O לדיסק" }, { en: "Network", he: "רשת" }, { en: "Nothing, the box is idle", he: "כלום, השרת idle" } ],
      answer: 1, explain: { en: "Many tasks blocked (b) and high iowait with little user CPU = waiting on storage. Next: iostat -xz 1.", he: "הרבה tasks חסומים (b) ו-iowait גבוה עם מעט user CPU = מחכים ל-storage. הצעד הבא: iostat -xz 1." } },
    { q: { en: "free -m shows free=180MB, available=9800MB of 16GB, swap unused. Is memory a problem?", he: "free -m מראה free=180MB, available=9800MB מתוך 16GB, swap לא בשימוש. יש בעיית זיכרון?" },
      options: [ { en: "Yes, only 180MB free", he: "כן, רק 180MB פנויים" }, { en: "No — most RAM is reclaimable page cache", he: "לא — רוב ה-RAM הוא page cache שאפשר לשחרר" }, { en: "Yes, swap should be in use", he: "כן, ה-swap אמור להיות בשימוש" }, { en: "Can't tell without a reboot", he: "אי אפשר לדעת בלי reboot" } ],
      answer: 1, explain: { en: "'available' estimates memory usable without swapping. ~9.8GB available is healthy.", he: "'available' מעריך כמה זיכרון אפשר להשתמש בלי swap. ~9.8GB זמינים זה בריא." } },
    { q: { en: "Which command best reveals one CPU core pegged at 100% while others idle?", he: "איזו פקודה הכי טובה לגלות ליבה אחת ב-100% כשהשאר idle?" },
      options: [ { en: "uptime", he: "uptime" }, { en: "mpstat -P ALL 1", he: "mpstat -P ALL 1" }, { en: "free -m", he: "free -m" }, { en: "iostat -xz 1", he: "iostat -xz 1" } ],
      answer: 1, explain: { en: "mpstat -P ALL breaks utilization down per CPU; aggregate tools hide imbalance (1 of 16 cores = ~6%).", he: "mpstat -P ALL מפרק ניצולת לכל CPU; כלים מצרפיים מסתירים חוסר איזון (ליבה 1 מ-16 = ~6%)." } },
    { q: { en: "dmesg shows 'Out of memory: Killed process 4121 (java)'. Which exit code did java likely report?", he: "dmesg מראה 'Out of memory: Killed process 4121 (java)'. איזה exit code כנראה דווח ל-java?" },
      options: [ { en: "0", he: "0" }, { en: "1", he: "1" }, { en: "137", he: "137" }, { en: "143", he: "143" } ],
      answer: 2, explain: { en: "The OOM killer sends SIGKILL (9): 128 + 9 = 137. 143 would be SIGTERM.", he: "ה-OOM killer שולח SIGKILL (9): 128 + 9 = 137. 143 זה SIGTERM." } }
  ],
  playground: "terminal",
  related: ["cpu", "memory", "storage-io", "linux-processes", "linux-disks-storage", "net-troubleshooting"]
});

/* ============================== GLOSSARY ============================== */
[
  ["inode", "The on-disk record holding a file's metadata (type, owner, permissions, timestamps, size, block pointers) — everything except its name. Check usage with df -i.", "הרשומה על הדיסק שמחזיקה את המטא-דאטה של קובץ (סוג, owner, הרשאות, timestamps, גודל, מצביעים לבלוקים) — הכל חוץ מהשם. בודקים שימוש עם df -i.", "linux-disks-storage"],
  ["Symlink", "A special file containing a path to another file or directory (ln -s). Can cross filesystems; dangles if the target is removed.", "קובץ מיוחד שמכיל נתיב לקובץ או תיקייה אחרים (ln -s). יכול לחצות filesystems; נשאר תלוי באוויר אם היעד נמחק.", "linux-files-navigation"],
  ["/proc", "A virtual filesystem exposing live kernel and per-process information (/proc/PID/fd, /proc/loadavg, /proc/meminfo). Nothing is stored on disk.", "filesystem וירטואלי שחושף מידע חי מה-kernel ועל כל תהליך (/proc/PID/fd, /proc/loadavg, /proc/meminfo). שום דבר לא שמור על הדיסק.", "linux-files-navigation"],
  ["Permission bits (rwx)", "Read/write/execute flags for user, group and other; numeric r=4, w=2, x=1 (e.g. 755, 644, 600). On directories x means 'may traverse'.", "דגלי קריאה/כתיבה/הרצה ל-user, group ו-other; במספרים r=4, w=2, x=1 (למשל 755, 644, 600). על תיקייה x אומר 'מותר לעבור דרכה'.", "linux-permissions-users"],
  ["umask", "A mask of permission bits removed from newly created files and dirs. umask 022 → files 644, dirs 755; 077 → private by default.", "מסכה של ביטי הרשאות שמורדים מקבצים ותיקיות חדשים. umask 022 ← קבצים 644, תיקיות 755; 077 ← פרטי כברירת מחדל.", "linux-permissions-users"],
  ["sudo", "Runs a single command as root (or another user) per rules in /etc/sudoers, logging every use. Edit rules only with visudo.", "מריץ פקודה אחת כ-root (או כמשתמש אחר) לפי חוקים ב-/etc/sudoers, ומתעד כל שימוש. עורכים חוקים רק עם visudo.", "linux-permissions-users"],
  ["setuid", "A permission bit (rwsr-xr-x) that makes an executable run with its owner's privileges, e.g. passwd. A common privilege-escalation target.", "ביט הרשאה (rwsr-xr-x) שגורם לבינארי לרוץ עם ההרשאות של הבעלים שלו, למשל passwd. מטרה נפוצה ל-privilege escalation.", "linux-permissions-users"],
  ["stdin / stdout / stderr", "The three standard streams every process starts with: fd 0 input, fd 1 normal output, fd 2 errors and diagnostics.", "שלושת ה-streams הסטנדרטיים שכל תהליך מתחיל איתם: fd 0 קלט, fd 1 פלט רגיל, fd 2 שגיאות ואבחון.", "linux-text-processing"],
  ["Pipe", "The | operator connecting one process's stdout to the next one's stdin, so small tools compose into pipelines.", "האופרטור | שמחבר את ה-stdout של תהליך אחד ל-stdin של הבא, כך שכלים קטנים מתחברים ל-pipelines.", "linux-text-processing"],
  ["File descriptor", "A small integer a process uses to refer to an open file, socket or pipe (0,1,2 are the std streams). Listed in /proc/PID/fd; limited by ulimit -n.", "מספר קטן שתהליך משתמש בו כדי להתייחס לקובץ, socket או pipe פתוח (0,1,2 הם ה-streams הסטנדרטיים). מופיעים ב-/proc/PID/fd; מוגבלים ע\"י ulimit -n.", "linux-processes"],
  ["PID", "Process ID: the unique number the kernel assigns to each running process. PID 1 is init (systemd) and adopts orphans.", "Process ID: המספר הייחודי שה-kernel נותן לכל תהליך רץ. PID 1 הוא ה-init (systemd) והוא מאמץ orphans.", "linux-processes"],
  ["Signal", "An asynchronous notification sent to a process (kill -SIGNAL PID), e.g. TERM to stop, HUP to reload, KILL to force-terminate.", "הודעה אסינכרונית שנשלחת לתהליך (kill -SIGNAL PID), למשל TERM לעצירה, HUP ל-reload, KILL להריגה בכוח.", "linux-processes"],
  ["SIGTERM", "Signal 15, the default of kill: a polite request to exit that the process can catch to shut down gracefully. Exit code 143 if unhandled.", "signal 15, ברירת המחדל של kill: בקשה מנומסת לצאת שהתהליך יכול לתפוס כדי לכבות בצורה מסודרת. exit code 143 אם לא טופל.", "linux-processes"],
  ["SIGKILL", "Signal 9: the kernel terminates the process immediately; it can't be caught or ignored, so there's no cleanup. Exit code 137 (also what OOM kills give).", "signal 9: ה-kernel מסיים את התהליך מיד; אי אפשר לתפוס או להתעלם, אז אין ניקוי. exit code 137 (גם מה ש-OOM kill נותן).", "linux-processes"],
  ["SIGHUP", "Signal 1: originally 'terminal hung up' (kills jobs on logout); by convention daemons like nginx reload their config on it.", "signal 1: במקור 'הטרמינל נותק' (הורג jobs ביציאה); במוסכמה, daemons כמו nginx טוענים קונפיג מחדש כשהם מקבלים אותו.", "linux-processes"],
  ["Zombie process", "A process that has exited but whose parent hasn't wait()ed for its exit status. Uses only a PID slot; fixed by reaping or killing the parent.", "תהליך שיצא אבל ה-parent שלו לא עשה wait() לסטטוס היציאה. תופס רק PID; מתקנים ע\"י איסוף או הריגת ה-parent.", "linux-processes"],
  ["Orphan process", "A running process whose parent died; it's re-parented to PID 1 (or a subreaper), which reaps it when it exits.", "תהליך רץ שה-parent שלו מת; הוא מאומץ ע\"י PID 1 (או subreaper), שאוסף אותו כשהוא יוצא.", "linux-processes"],
  ["Exit code", "The 0-255 status a process returns: 0 success, non-zero failure, 126 not executable, 127 not found, 128+N killed by signal N. Read via $?.", "הסטטוס 0-255 שתהליך מחזיר: 0 הצלחה, אחר = כישלון, 126 לא executable, 127 לא נמצא, 128+N נהרג מ-signal N. קוראים עם $?.", "linux-bash-scripting"],
  ["systemd unit", "A config file (.service, .timer, .socket, .mount) describing something systemd manages: how to start it, as whom, dependencies and restart policy.", "קובץ קונפיג (.service, .timer, .socket, .mount) שמתאר משהו ש-systemd מנהל: איך להרים, תחת איזה משתמש, תלויות ומדיניות restart.", "linux-systemd-logs"],
  ["journald / journalctl", "systemd's logging service, capturing stdout/stderr of units and kernel messages in a structured journal; journalctl queries it (-u, -f, --since, -p).", "שירות הלוגים של systemd, שתופס stdout/stderr של units והודעות kernel ב-journal מובנה; journalctl מתשאל אותו (-u, -f, --since, -p).", "linux-systemd-logs"],
  ["cron", "The classic time-based job scheduler; each crontab line has 5 fields (minute hour day-of-month month day-of-week) and a command.", "מתזמן המשימות הקלאסי לפי זמן; בכל שורת crontab יש 5 שדות (דקה, שעה, יום בחודש, חודש, יום בשבוע) ופקודה.", "linux-systemd-logs"],
  ["logrotate", "A tool that rotates, compresses and deletes old log files on a schedule so logs don't fill the disk.", "כלי שמסובב, דוחס ומוחק קבצי לוג ישנים לפי לוח זמנים, כדי שהלוגים לא ימלאו את הדיסק.", "linux-systemd-logs"],
  ["Socket", "An endpoint for network or inter-process communication, identified by IP:port (or a file path for Unix sockets). ss -tulpn lists listening sockets.", "נקודת קצה לתקשורת רשת או בין תהליכים, מזוהה ע\"י IP:port (או נתיב קובץ ב-Unix sockets). ss -tulpn מציג sockets מאזינים.", "linux-networking-commands"],
  ["Deleted-but-open file", "A file removed with rm while a process still holds it open: its space stays used until the fd closes. Find with lsof +L1.", "קובץ שנמחק עם rm בזמן שתהליך עדיין מחזיק אותו פתוח: המקום נשאר תפוס עד שה-fd נסגר. מוצאים עם lsof +L1.", "linux-disks-storage"],
  ["SSH key pair", "A private key (kept secret, mode 600) and public key (placed in the server's authorized_keys) used for passwordless, cryptographic login. Prefer ed25519.", "מפתח פרטי (נשמר בסוד, mode 600) ומפתח ציבורי (נכנס ל-authorized_keys בשרת) לכניסה קריפטוגרפית בלי סיסמה. עדיף ed25519.", "linux-ssh-remote"],
  ["Bastion / jump host", "A hardened, internet-facing host used as the single entry point to private servers; reached through with ssh -J / ProxyJump.", "שרת מוקשח שפונה לאינטרנט ומשמש נקודת כניסה יחידה לשרתים פרטיים; עוברים דרכו עם ssh -J / ProxyJump.", "linux-ssh-remote"],
  ["Port forwarding (SSH tunnel)", "Carrying a TCP port through an SSH connection: -L exposes a remote service on a local port, -R exposes a local service on the remote side.", "העברת פורט TCP דרך חיבור SSH: -L חושף שירות מרוחק על פורט מקומי, -R חושף שירות מקומי בצד המרוחק.", "linux-ssh-remote"],
  ["tmux", "A terminal multiplexer: sessions keep running on the server after you disconnect and can be re-attached (tmux attach).", "terminal multiplexer: ה-sessions ממשיכים לרוץ על השרת אחרי שהתנתקת ואפשר להתחבר אליהם מחדש (tmux attach).", "linux-ssh-remote"],
  ["set -euo pipefail", "Bash strict mode: exit on error (-e), fail on unset variables (-u), and make pipelines fail if any stage fails (pipefail).", "strict mode של bash: יציאה בשגיאה (-e), כישלון על משתנה לא מוגדר (-u), ו-pipeline נכשל אם שלב כלשהו נכשל (pipefail).", "linux-bash-scripting"],
  ["Load average", "Average number of tasks running or waiting (CPU run queue plus uninterruptible I/O on Linux) over 1, 5 and 15 minutes; compare to nproc.", "הממוצע של מספר ה-tasks שרצים או מחכים (תור ה-CPU ועוד I/O מסוג uninterruptible ב-Linux) על פני 1, 5 ו-15 דקות; משווים ל-nproc.", "linux-performance-60s"],
  ["iowait", "CPU time spent idle while there was outstanding disk I/O (the wa column). High iowait points to storage, not CPU, as the bottleneck.", "זמן CPU שעבר ב-idle בזמן שהיה I/O לדיסק שעוד לא הסתיים (עמודת wa). iowait גבוה מצביע על ה-storage, לא ה-CPU, כצוואר הבקבוק.", "linux-performance-60s"],
  ["CPU steal time", "Time a virtual CPU was ready to run but the hypervisor ran someone else (st column). Sustained >5-10% = noisy neighbors or exhausted burst credits.", "זמן שבו ה-vCPU היה מוכן לרוץ אבל ה-hypervisor הריץ מישהו אחר (עמודת st). מעל 5-10% לאורך זמן = שכנים רועשים או credits של burst שנגמרו.", "linux-performance-60s"],
  ["OOM killer", "The kernel mechanism that SIGKILLs a process when memory is exhausted; logged in dmesg as 'Out of memory: Killed process'.", "המנגנון ב-kernel ששולח SIGKILL לתהליך כשהזיכרון נגמר; מתועד ב-dmesg בתור 'Out of memory: Killed process'.", "linux-performance-60s"],
  ["USE method", "Brendan Gregg's checklist: for every resource (CPU, memory, disk, network) check Utilization, Saturation and Errors.", "הצ'קליסט של Brendan Gregg: לכל משאב (CPU, זיכרון, דיסק, רשת) בודקים Utilization, Saturation ו-Errors.", "linux-performance-60s"]
].forEach(([term, en, he, lesson]) => INFRA.glossary.push({ term, track: "linux", def: { en, he }, lesson }));
