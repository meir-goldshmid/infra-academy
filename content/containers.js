// Track: containers — Docker & containers
window.INFRA = window.INFRA || { lessons: [], glossary: [], scenarios: [] };
var INFRA = window.INFRA; // explicit binding so the file also runs in non-browser sandboxes (tools/validate.js)

/* ============================== WHY DOCKER ============================== */
INFRA.lessons.push({
  id: "docker-why",
  track: "containers",
  order: 1,
  icon: "🚢",
  level: 1,
  minutes: 10,
  title: { en: "Why containers? The end of 'works on my machine'", he: "למה קונטיינרים? הסוף של 'אצלי זה עובד'" },
  tldr: {
    en: "A container image packages your app with its exact runtime and libraries, so it runs identically on your laptop, in CI and in production — it's a process with a lunchbox, not a mini-VM.",
    he: "Container image אורז את האפליקציה יחד עם ה-runtime והספריות המדויקים שלה, כך שהיא רצה זהה על הלפטופ, ב-CI ובפרודקשן — זה תהליך עם קופסת אוכל, לא VM מוקטן."
  },
  analogy: {
    en: "Before the 1950s, ships were loaded by hand: barrels, sacks, pianos, each packed differently, each port doing it its own way. The standard shipping container changed everything: the crane doesn't care if it holds bananas or laptops — every box has the same size and the same corners. Docker did that for software: the server doesn't care if it's Python 3.12 or Java 21 inside; it just runs the box.",
    he: "לפני שנות ה-50, אוניות הועמסו ביד: חביות, שקים, פסנתרים, כל אחד ארוז אחרת, וכל נמל עושה את זה בדרך שלו. המכולה הסטנדרטית שינתה הכל: לעגורן לא אכפת אם יש בפנים בננות או לפטופים — לכל קופסה אותו גודל ואותן פינות. Docker עשה את זה לתוכנה: לשרת לא אכפת אם בפנים יש Python 3.12 או Java 21; הוא פשוט מריץ את הקופסה."
  },
  intro: {
    en: `<p>A developer finishes a feature, runs it on their laptop, and everything works. The same commit goes to the server and dies on the first request, because a system library is missing there. Two people spend the afternoon comparing versions, and at some point somebody says the famous sentence: "but it works on my machine".</p>
<p>The annoying part is that the sentence is true. The code is the same in both places. What differs is everything around the code, and nobody shipped that part.</p>
<p>Containers exist to close exactly this gap. By the end of this lesson you'll be able to explain what an image is, what a container is, how both differ from a virtual machine, and which piece of the Docker world does what.</p>`,
    he: `<p>מפתח מסיים פיצ'ר, מריץ אותו על הלפטופ, והכול עובד. אותו commit עולה לשרת ונופל כבר בבקשה הראשונה, כי חסרה שם ספריית מערכת. שני אנשים מעבירים אחר צהריים שלם בהשוואת גרסאות, ובשלב מסוים מישהו אומר את המשפט המפורסם: "אבל אצלי זה עובד".</p>
<p>מה שמעצבן הוא שהמשפט נכון. הקוד זהה בשני המקומות. מה ששונה הוא כל מה שמסביב לקוד, ואת החלק הזה אף אחד לא שלח.</p>
<p>קונטיינרים נולדו כדי לסגור בדיוק את הפער הזה. בסוף השיעור תדע להסביר מה זה image, מה זה קונטיינר, במה שניהם שונים ממכונה וירטואלית, ומה התפקיד של כל חלק בעולם של Docker.</p>`
  },
  sections: [
    {
      h: { en: "What your code needs besides your code", he: "מה הקוד שלך צריך חוץ מהקוד" },
      body: {
        en: `<p>Try to list everything your app needs in order to run. The code is only the first item. It also needs a specific language runtime (Node 20, not 18), system libraries such as <code>libssl</code>, <code>libpq</code> or ImageMagick, environment variables, the right timezone data and a particular locale.</p>
<p>Your laptop has one combination of all these. The CI runner has another. The production server has a third, installed by hand 3 years ago by someone who has since left. So you get bugs that exist in only one environment, and deploys that are a wiki page with 40 steps. You also get "dependency hell": two apps on the same server that need different versions of the same library.</p>
<p>The classic answer was to make all the servers identical, with VMs or with config management tools such as Ansible. That's a constant fight, because servers drift apart as soon as you look away. Containers turned the problem around: <strong>ship the environment together with the app</strong>. Now the server needs to know only one thing, which is how to run containers.</p>
<blockquote>💡 Real world: onboarding a new developer goes from "follow the 2-day setup doc" to <code>git clone &amp;&amp; docker compose up</code>. That alone sells containers to most teams.</blockquote>
<p>So what does this package look like, the one that holds the app and its environment?</p>`,
        he: `<p>נסה לרשום את כל מה שהאפליקציה שלך צריכה כדי לרוץ. הקוד הוא רק הפריט הראשון. היא צריכה גם runtime מסוים (Node 20, לא 18), ספריות מערכת כמו <code>libssl</code>, <code>libpq</code> או ImageMagick, משתני סביבה, timezone data נכון ו-locale מסוים.</p>
<p>על הלפטופ שלך יש שילוב אחד של כל אלה. על ה-CI runner יש שילוב אחר. על שרת הפרודקשן יש שילוב שלישי, שמישהו התקין ביד לפני 3 שנים ומאז עזב. לכן מקבלים באגים שקיימים רק בסביבה אחת, ו-deploy שהוא עמוד wiki עם 40 צעדים. מקבלים גם "dependency hell": שתי אפליקציות על אותו שרת, שכל אחת מהן צריכה גרסה אחרת של אותה ספרייה.</p>
<p>הפתרון הקלאסי היה לדאוג שכל השרתים יהיו זהים, בעזרת VMs או כלי config management כמו Ansible. זה מאבק שלא נגמר, כי שרתים מתחילים להתרחק זה מזה ברגע שמפסיקים להסתכל. קונטיינרים הפכו את הבעיה: <strong>שולחים את הסביבה יחד עם האפליקציה</strong>. עכשיו השרת צריך לדעת רק דבר אחד, איך מריצים קונטיינרים.</p>
<blockquote>💡 מהשטח: קליטת מפתח חדש עוברת מ"תעקוב אחרי מסמך ה-setup של יומיים" ל-<code>git clone &amp;&amp; docker compose up</code>. רק זה כבר משכנע את רוב הצוותים.</blockquote>
<p>אז איך נראית החבילה הזו, שמחזיקה את האפליקציה ואת הסביבה שלה?</p>`
      }
    },
    {
      h: { en: "Image and container: the recipe and the dish", he: "Image וקונטיינר: המתכון והמנה" },
      body: {
        en: `<p>The package is called an <strong>image</strong>. It's a read-only template, made of a stack of filesystem layers: your app, its dependencies, and the basic files of an operating system such as Debian or Alpine. Next to the files there is some metadata, such as the default command, environment variables and exposed ports.</p>
<p>You build an image once and store it in a <strong>registry</strong> (Docker Hub, ECR, GHCR) under a name and a tag, like <code>myorg/api:1.4.2</code>. Any machine that can reach the registry can then download exactly the same files.</p>
<p>A <strong>container</strong> is what you get when you run an image. It consists of the image's layers, a thin writable layer on top of them, and an isolated process. One image can give you many containers, just as one class gives many objects, or one recipe gives many dishes. In the next commands, notice that we download once and run twice:</p>
<pre>docker pull nginx:1.27          # download the image (the recipe)
docker run -d --name web1 nginx:1.27   # container #1 (a dish)
docker run -d --name web2 nginx:1.27   # container #2, same image
docker ps                       # running containers
docker images                   # local images</pre>
<p>After this, <code>docker ps</code> shows two containers, <code>web1</code> and <code>web2</code>, while <code>docker images</code> shows a single nginx. Both containers share the same read-only layers, and each has its own writable layer.</p>
<p>That writable layer has a catch: it disappears when the container is removed. This is what people mean by <strong>cattle, not pets</strong>. You don't nurse a container back to health, you replace it. Anything you want to keep belongs in a volume or in an external service, such as a database or S3.</p>
<p>So far this sounds a lot like a small virtual machine. It isn't one, and the difference explains most of what containers are good and bad at.</p>`,
        he: `<p>לחבילה קוראים <strong>image</strong>. זו תבנית לקריאה בלבד, שבנויה מערימה של שכבות filesystem: האפליקציה, התלויות שלה, והקבצים הבסיסיים של מערכת הפעלה כמו Debian או Alpine. לצד הקבצים יש קצת metadata, כמו פקודת ברירת המחדל, משתני סביבה ופורטים.</p>
<p>בונים image פעם אחת ושומרים אותו ב-<strong>registry</strong> (Docker Hub, ECR, GHCR) תחת שם ו-tag, כמו <code>myorg/api:1.4.2</code>. מכאן כל מכונה שמגיעה ל-registry יכולה להוריד בדיוק את אותם קבצים.</p>
<p><strong>קונטיינר</strong> הוא מה שמקבלים כשמריצים image. הוא מורכב מהשכבות של ה-image, משכבה דקה מעליהן שאפשר לכתוב אליה, ומתהליך מבודד. מ-image אחד אפשר להריץ הרבה קונטיינרים, כמו class אחד והרבה objects, או מתכון אחד והרבה מנות. בפקודות הבאות שים לב שמורידים פעם אחת ומריצים פעמיים:</p>
<pre>docker pull nginx:1.27          # download the image (the recipe)
docker run -d --name web1 nginx:1.27   # container #1 (a dish)
docker run -d --name web2 nginx:1.27   # container #2, same image
docker ps                       # running containers
docker images                   # local images</pre>
<p>אחרי ההרצה, <code>docker ps</code> מראה שני קונטיינרים, <code>web1</code> ו-<code>web2</code>, ואילו <code>docker images</code> מראה nginx אחד בלבד. שני הקונטיינרים חולקים את אותן שכבות לקריאה בלבד, ולכל אחד יש שכבת כתיבה משלו.</p>
<p>בשכבת הכתיבה הזו יש מלכוד: היא נעלמת כשמוחקים את הקונטיינר. לזה מתכוונים כשאומרים <strong>cattle, not pets</strong>, בקר ולא חיות מחמד. לא מטפלים בקונטיינר חולה עד שיבריא, אלא מחליפים אותו. כל מה שרוצים לשמור הולך ל-volume או לשירות חיצוני, כמו DB או S3.</p>
<p>עד כאן זה נשמע כמו מכונה וירטואלית קטנה. זו לא מכונה וירטואלית, וההבדל מסביר את רוב היתרונות והחסרונות של קונטיינרים.</p>`
      }
    },
    {
      h: { en: "Why a container isn't a small VM", he: "למה קונטיינר הוא לא VM קטן" },
      body: {
        en: `<p>A VM emulates a whole machine and boots its own kernel. That costs GBs of disk and tens of seconds. A container is <strong>just a Linux process</strong>. The kernel of the host isolates it, using namespaces to limit what it can see and cgroups to limit what it can use.</p>
<p>There is no guest kernel, so there is nothing to boot. The start time is simply the time your app needs to start, often &lt; 1 s, and the image is often only 20–200 MB. You'll feel the consequences every day:</p>
<ul><li><strong>Density:</strong> a node holds dozens to hundreds of containers, instead of a handful of VMs.</li>
<li><strong>Speed:</strong> going from 3 to 30 replicas takes seconds, not minutes.</li>
<li><strong>The same kernel for all:</strong> a Linux container needs a Linux kernel. That's why Docker Desktop on Mac and Windows quietly runs a Linux VM for you.</li>
<li><strong>Weaker isolation:</strong> all the containers on a host share its kernel, so hardening matters. There is a <a href="#/lesson/container-security">separate lesson about that</a>.</li></ul>
<blockquote>💡 Real world: in production you almost always have both, with containers running on nodes that are VMs. The VM isolates tenants, and the container packages apps.</blockquote>
<p>We've said "Docker" quite a few times by now, as if it were one thing. Let's take it apart.</p>`,
        he: `<p>VM מדמה מכונה שלמה ומעלה kernel משלו. זה עולה GBs של דיסק ועשרות שניות. קונטיינר הוא <strong>פשוט תהליך Linux</strong>. ה-kernel של ה-host מבודד אותו: namespaces מגבילים מה הוא רואה, ו-cgroups מגבילים במה הוא יכול להשתמש.</p>
<p>אין guest kernel, ולכן אין מה לאתחל. זמן העלייה הוא פשוט הזמן שהאפליקציה שלך צריכה כדי לעלות, לרוב פחות משנייה, וה-image שוקל לרוב רק 20–200 MB. את ההשלכות תרגיש כל יום:</p>
<ul><li><strong>צפיפות:</strong> על node אחד רצים עשרות עד מאות קונטיינרים, במקום קומץ VMs.</li>
<li><strong>מהירות:</strong> מעבר מ-3 ל-30 רפליקות לוקח שניות ולא דקות.</li>
<li><strong>אותו kernel לכולם:</strong> קונטיינר של Linux צריך kernel של Linux. בגלל זה Docker Desktop מריץ בשקט VM של Linux כשעובדים על Mac או Windows.</li>
<li><strong>בידוד חלש יותר:</strong> כל הקונטיינרים על ה-host חולקים את ה-kernel שלו, ולכן הקשחה חשובה. יש על זה <a href="#/lesson/container-security">שיעור נפרד</a>.</li></ul>
<blockquote>💡 מהשטח: בפרודקשן כמעט תמיד יש את שניהם, קונטיינרים שרצים על nodes שהם VMs. ה-VM מבודד בין לקוחות, והקונטיינר אורז אפליקציות.</blockquote>
<p>כבר אמרנו "Docker" כמה פעמים, כאילו מדובר בדבר אחד. בוא נפרק אותו.</p>`
      }
    },
    {
      h: { en: "So what exactly is \"Docker\"?", he: "אז מה זה בעצם \"Docker\"?" },
      body: {
        en: `<p>"Docker" is a brand, a command-line tool and a background service (a daemon). Underneath, the industry agreed on common standards called <strong>OCI</strong> (Open Container Initiative). One of them defines the <em>image format</em> and another, the <em>runtime spec</em>, defines how to run it. Thanks to them, an image that you built with Docker also runs with Podman, containerd, CRI-O or Kubernetes, and you aren't locked in.</p>
<p>When you type <code>docker run</code>, the request passes through a short chain: <code>docker</code> CLI → <code>dockerd</code> → <strong>containerd</strong> → <strong>runc</strong>. containerd manages images and the life cycle of containers. runc is the low-level tool at the end. It asks the kernel to create the namespaces and cgroups, and then execs your process.</p>
<p>This chain also explains a headline that scared many people, "Kubernetes removed Docker". Kubernetes talks to containerd directly, through an interface called CRI, so it has no need for dockerd. In v1.24 it dropped the adapter for it (dockershim). Dockerfiles and images kept working unchanged, because they follow the OCI standard.</p>
<p>You'll meet some alternatives as well. <strong>Podman</strong> works without a daemon, is rootless by default, and accepts the same commands, so <code>alias docker=podman</code> is often enough. <strong>Buildah and BuildKit</strong> build images, sometimes inside CI with no Docker daemon at all. In older pipelines you'll also see <strong>Kaniko</strong>, but Google archived that project in 2025.</p>
<blockquote>⚠️ Production tip: Docker Desktop requires a paid license for larger companies. Podman Desktop, Rancher Desktop, Colima and OrbStack are common alternatives.</blockquote>
<p>Now back to the afternoon we began with. If the team had shipped an image, the missing library would have been inside it, and the server would have run the same files as the laptop. "It works on my machine" becomes good news, because the machine travels with the code.</p>
<p>Remember three things: an image is the recipe, a container is the dish, and a container is a process and not a small VM. The natural next step is to write a recipe of your own, in <a href="#/lesson/docker-images">Dockerfiles, layers and multi-stage builds</a>. If you'd rather run things first, go to <a href="#/lesson/docker-run">docker run</a>.</p>`,
        he: `<p>השם "Docker" הוא מותג, כלי של שורת פקודה ושירות רקע (daemon). מתחת למכסה, התעשייה הסכימה על תקנים משותפים בשם <strong>OCI</strong> (Open Container Initiative). תקן אחד מגדיר את <em>פורמט ה-image</em>, ותקן אחר, ה-<em>runtime spec</em>, מגדיר איך מריצים אותו. בזכותם image שבנית עם Docker רץ גם עם Podman, containerd, CRI-O או Kubernetes, ואין lock-in.</p>
<p>כשאתה מקליד <code>docker run</code>, הבקשה עוברת בשרשרת קצרה: ה-CLI <code>docker</code> ← <code>dockerd</code> ← <strong>containerd</strong> ← <strong>runc</strong>. התפקיד של containerd הוא לנהל images ואת מחזור החיים של הקונטיינרים. בסוף השרשרת נמצא runc, הכלי הנמוך ביותר. הוא מבקש מה-kernel ליצור את ה-namespaces וה-cgroups, ואז עושה exec לתהליך שלך.</p>
<p>השרשרת הזו מסבירה גם כותרת שהלחיצה הרבה אנשים, "Kubernetes הוריד את Docker". האמת היא ש-Kubernetes מדבר עם containerd ישירות, דרך ממשק בשם CRI, ולכן הוא לא צריך את dockerd. בגרסה 1.24 הוא ויתר על המתאם שחיבר ביניהם (dockershim). ה-Dockerfiles וה-images המשיכו לעבוד בלי שינוי, כי הם לפי התקן של OCI.</p>
<p>תפגוש גם כמה חלופות. <strong>Podman</strong> עובד בלי daemon, הוא rootless כברירת מחדל, ומקבל את אותן פקודות, כך שלעיתים קרובות מספיק <code>alias docker=podman</code>. הכלים <strong>Buildah ו-BuildKit</strong> בונים images, לפעמים בתוך CI שאין בו Docker daemon בכלל. ב-pipelines ישנים תפגוש גם את <strong>Kaniko</strong>, אבל Google העבירה את הפרויקט לארכיון ב-2025.</p>
<blockquote>⚠️ טיפ לפרודקשן: Docker Desktop דורש רישיון בתשלום בחברות גדולות. החלופות הנפוצות הן Podman Desktop, Rancher Desktop, Colima ו-OrbStack.</blockquote>
<p>נחזור לאחר הצהריים שבו התחלנו. אם הצוות היה שולח image, הספרייה החסרה הייתה בפנים, והשרת היה מריץ את אותם קבצים כמו הלפטופ. המשפט "אצלי זה עובד" הופך לחדשות טובות, כי המכונה נוסעת יחד עם הקוד.</p>
<p>שלושה דברים לזכור: image הוא המתכון, קונטיינר הוא המנה, וקונטיינר הוא תהליך ולא VM קטן. הצעד הבא הוא לכתוב מתכון משלך, בשיעור על <a href="#/lesson/docker-images">Dockerfiles, שכבות ו-multi-stage builds</a>. אם אתה מעדיף קודם להריץ, עבור אל <a href="#/lesson/docker-run">השיעור על docker run</a>.</p>`
      }
    }
  ],

  diagram: `  build once                     run anywhere
  Dockerfile --docker build--> IMAGE --push--> REGISTRY --pull--> laptop / CI / prod
                               (read-only layers)                     |
                                                                      v
                                                      CONTAINER = image + writable layer
                                                                  + isolated process

  docker CLI -> dockerd -> containerd -> runc -> kernel (namespaces + cgroups)`,
  handsOn: [
    { cmd: "docker run --rm hello-world", what: { en: "The 'hello world' of containers: pull, create, run, print, exit, remove.", he: "ה-hello world של קונטיינרים: pull, create, run, הדפסה, יציאה, מחיקה." } },
    { cmd: "docker run --rm -it python:3.12-slim python -c 'import sys; print(sys.version)'", what: { en: "Run a specific Python version without installing it on your machine.", he: "להריץ גרסת Python מסוימת בלי להתקין אותה על המחשב." } },
    { cmd: "docker run -d -p 8080:80 --name web nginx:1.27 && curl -s localhost:8080 | head -5", what: { en: "Start nginx in the background and hit it on localhost:8080.", he: "להרים nginx ברקע ולפנות אליו ב-localhost:8080." } },
    { cmd: "docker ps -a && docker images && docker rm -f web", what: { en: "List containers and images, then clean up.", he: "לראות קונטיינרים ו-images, ואז לנקות." } }
  ],
  mnemonic: {
    en: "\"Image = recipe, Container = dish, Registry = cookbook shelf.\" Build once, ship the box, run anywhere.",
    he: "\"Image = מתכון, קונטיינר = מנה, Registry = מדף ספרי מתכונים.\" בונים פעם אחת, שולחים את הקופסה, מריצים בכל מקום."
  },
  pitfalls: [
    { en: "Treating a container like a VM: SSHing in, installing packages by hand, storing data in its filesystem. It'll all vanish on the next deploy.", he: "להתייחס לקונטיינר כמו ל-VM: להיכנס ב-SSH, להתקין חבילות ביד, לשמור דאטה ב-filesystem שלו. הכל ייעלם ב-deploy הבא." },
    { en: "Assuming 'containerized' means 'secure'. Containers share the host kernel; they're isolation, not a sandbox.", he: "להניח ש'בקונטיינר' אומר 'מאובטח'. קונטיינרים חולקים את ה-kernel; זה בידוד, לא sandbox." },
    { en: "Building an image on an ARM Mac and deploying it to x86 servers: 'exec format error'. Use docker buildx --platform linux/amd64 or multi-arch builds.", he: "לבנות image על Mac עם ARM ולפרוס אותו לשרתי x86: 'exec format error'. תשתמש ב-docker buildx --platform linux/amd64 או ב-build רב-ארכיטקטורות." }
  ],
  interview: [
    {
      q: { en: "What's the difference between an image and a container?", he: "מה ההבדל בין image לקונטיינר?" },
      a: { en: "An image is an immutable, layered filesystem plus metadata — the template. A container is a runtime instance of an image: the image layers, a writable layer on top, and an isolated process with its own namespaces and cgroup limits. Many containers can run from one image.", he: "Image הוא filesystem בשכבות שלא משתנה, ועוד metadata — התבנית. קונטיינר הוא מופע ריצה של image: שכבות ה-image, שכבה כתיבה מעליהן, ותהליך מבודד עם namespaces ו-cgroup limits משלו. מ-image אחד אפשר להריץ הרבה קונטיינרים." }
    },
    {
      q: { en: "Kubernetes 'deprecated Docker'. Do I need to change my Dockerfiles?", he: "Kubernetes 'הוציא משימוש את Docker'. אני צריך לשנות את ה-Dockerfiles?" },
      a: { en: "No. Kubernetes removed dockershim and talks to containerd/CRI-O directly. Images built by Docker are standard OCI images and run unchanged. Only setups relying on the Docker daemon on nodes (e.g. mounting docker.sock) were affected.", he: "לא. Kubernetes הסיר את dockershim ומדבר ישירות עם containerd/CRI-O. Images שנבנו עם Docker הם images סטנדרטיים של OCI ורצים בלי שינוי. רק הגדרות שהסתמכו על Docker daemon על ה-nodes (למשל mount ל-docker.sock) הושפעו." }
    }
  ],
  quiz: [
    {
      q: { en: "Which statement about containers is correct?", he: "איזו טענה על קונטיינרים נכונה?" },
      options: [
        { en: "Each container boots its own Linux kernel", he: "כל קונטיינר מעלה kernel של Linux משלו" },
        { en: "A container is an isolated process sharing the host's kernel", he: "קונטיינר הוא תהליך מבודד שחולק את ה-kernel של ה-host" },
        { en: "Containers can run Windows apps natively on a Linux host", he: "קונטיינרים יכולים להריץ אפליקציות Windows באופן native על host של Linux" },
        { en: "Containers are a type of Type 2 hypervisor", he: "קונטיינרים הם סוג של hypervisor מסוג 2" }
      ],
      answer: 1,
      explain: { en: "No guest kernel — namespaces and cgroups isolate a normal process. That's why they start in milliseconds and need a matching kernel.", he: "אין guest kernel — namespaces ו-cgroups מבודדים תהליך רגיל. בגלל זה הם עולים תוך מילישניות וצריכים kernel תואם." }
    },
    {
      q: { en: "You write a file inside a running container, then 'docker rm' it and start a new one from the same image. Where's the file?", he: "כתבת קובץ בתוך קונטיינר רץ, ואז עשית לו docker rm והרמת חדש מאותו image. איפה הקובץ?" },
      options: [
        { en: "In the image, since containers write back to it", he: "ב-image, כי קונטיינרים כותבים אליו בחזרה" },
        { en: "In the registry", he: "ב-registry" },
        { en: "Gone — it lived in the removed container's writable layer", he: "נעלם — הוא חי בשכבה הכתיבה של הקונטיינר שנמחק" },
        { en: "In /tmp on the host", he: "ב-/tmp על ה-host" }
      ],
      answer: 2,
      explain: { en: "Images are read-only. Each container gets its own writable layer that is deleted with it. Persist data in volumes.", he: "Images הם לקריאה בלבד. לכל קונטיינר יש שכבה כתיבה משלו שנמחקת יחד איתו. דאטה שרוצים לשמור — ב-volumes." }
    },
    {
      q: { en: "What actually creates the namespaces and cgroups when a container starts?", he: "מה בפועל יוצר את ה-namespaces וה-cgroups כשקונטיינר עולה?" },
      options: [
        { en: "The Docker CLI", he: "ה-CLI של Docker" },
        { en: "The registry", he: "ה-registry" },
        { en: "The Dockerfile", he: "ה-Dockerfile" },
        { en: "A low-level OCI runtime like runc, via kernel syscalls", he: "runtime נמוך של OCI כמו runc, דרך syscalls ל-kernel" }
      ],
      answer: 3,
      explain: { en: "CLI → dockerd → containerd → runc → kernel. runc calls clone()/unshare() and writes cgroup files, then execs your process.", he: "CLI ← dockerd ← containerd ← runc ← kernel. runc קורא ל-clone()/unshare() וכותב לקבצי cgroup, ואז עושה exec לתהליך שלך." }
    }
  ],
  related: ["docker-images", "docker-run", "container-internals", "vms", "k8s-pods"]
});

/* ============================== IMAGES ============================== */
INFRA.lessons.push({
  id: "docker-images",
  track: "containers",
  order: 2,
  icon: "🧱",
  level: 2,
  minutes: 15,
  title: { en: "Dockerfiles, layers & multi-stage builds", he: "Dockerfiles, שכבות ו-multi-stage builds" },
  tldr: {
    en: "Every Dockerfile instruction makes a cached layer; order them from 'rarely changes' to 'changes every commit', and use multi-stage builds so compilers never ship to production.",
    he: "כל הוראה ב-Dockerfile יוצרת שכבה עם cache; מסדרים אותן מ'כמעט לא משתנה' ל'משתנה בכל commit', ומשתמשים ב-multi-stage builds כדי שקומפיילרים לא יגיעו לפרודקשן."
  },
  analogy: {
    en: "A Dockerfile is a lasagna recipe, and each instruction adds a layer. Docker remembers every layer it has already baked. Change the cheese on top and it reuses the pasta and sauce underneath; change the bottom layer and it must rebake everything above it. A multi-stage build is cooking in a messy test kitchen and then plating only the finished dish — the pots, flour and knives stay behind.",
    he: "Dockerfile זה מתכון ללזניה, וכל הוראה מוסיפה שכבה. Docker זוכר כל שכבה שכבר אפה. משנים את הגבינה למעלה — הוא משתמש שוב בפסטה וברוטב שמתחת; משנים את השכבה התחתונה — הוא חייב לאפות מחדש את כל מה שמעליה. Multi-stage build זה לבשל במטבח ניסויים מבולגן, ואז להגיש רק את המנה המוכנה — הסירים, הקמח והסכינים נשארים מאחור."
  },
  intro: {
    en: `<p>You fix a typo in one error message and push. Then you wait, while CI downloads every dependency of the project all over again, as if it had never seen them. When the build is finally done, it pushes an image that weighs more than a gigabyte, for a service whose own code is a few megabytes.</p>
<p>Nothing is broken, and that's why it can stay this way for years. Yet both problems, the slow build and the huge image, usually come from the order of a few lines in the Dockerfile and from one missing idea.</p>
<p>In this lesson we'll go over the instructions you need, understand how Docker decides what to rebuild, and then split the build in two. At the end you'll be able to take a Dockerfile like that one and make it both fast and small.</p>`,
    he: `<p>אתה מתקן שגיאת כתיב בהודעה אחת ועושה push. ואז אתה מחכה, בזמן שה-CI מוריד מחדש את כל התלויות של הפרויקט, כאילו לא ראה אותן מעולם. כשה-build נגמר סוף סוף, הוא דוחף image ששוקל יותר מגיגה, בשביל service שהקוד שלו עצמו הוא כמה מגות.</p>
<p>שום דבר לא שבור, ולכן זה יכול להישאר ככה שנים. ובכל זאת, שתי הבעיות, ה-build האיטי וה-image הענק, מגיעות בדרך כלל מהסדר של כמה שורות ב-Dockerfile ומרעיון אחד שחסר.</p>
<p>בשיעור הזה נעבור על ההוראות שצריך, נבין איך Docker מחליט מה לבנות מחדש, ואז נפצל את ה-build לשניים. בסוף תוכל לקחת Dockerfile כזה ולהפוך אותו גם למהיר וגם לקטן.</p>`
  },
  sections: [
    {
      h: { en: "The handful of instructions you'll really use", he: "קומץ ההוראות שבאמת תשתמש בהן" },
      body: {
        en: `<p>A Dockerfile is a text file that Docker reads from top to bottom. Each line is an instruction, and most projects manage with about ten of them. Most of these run while the image is being <em>built</em>:</p>
<ul><li><code>FROM node:24-slim</code> chooses the base image you start from. Always pin a version, and never use a bare <code>latest</code>.</li>
<li><code>WORKDIR /app</code> sets the folder for the instructions that follow, and creates it if needed.</li>
<li><code>COPY package*.json ./</code> copies files from your project (the build context) into the image.</li>
<li><code>RUN npm ci</code> executes a command at build time. Whatever it changed in the filesystem becomes a layer.</li>
<li><code>ARG VERSION</code> is a build-time variable, passed with <code>--build-arg</code>. It isn't there at runtime.</li></ul>
<p>The others describe how the container behaves once it <em>runs</em>:</p>
<ul><li><code>ENV NODE_ENV=production</code> bakes an environment variable into the image. Never use it for secrets.</li>
<li><code>USER node</code> switches to a non-root user from this line on.</li>
<li><code>EXPOSE 3000</code> is documentation only. It does <em>not</em> publish the port.</li>
<li><code>HEALTHCHECK CMD node -e "fetch('http://localhost:3000/health').then(r =&gt; process.exit(r.ok ? 0 : 1), () =&gt; process.exit(1))"</code> tells Docker how to check that the app is alive. Many examples use <code>curl</code>, but slim images don't include it.</li>
<li><code>ENTRYPOINT</code> and <code>CMD</code> say what runs when the container starts.</li></ul>
<p>Two of these deserve another word. Write <code>CMD</code> in its JSON form (also called the exec form), <code>CMD ["node","server.js"]</code>. If you define both <code>ENTRYPOINT</code> and <code>CMD</code>, then <code>CMD</code> becomes the default arguments of <code>ENTRYPOINT</code>.</p>
<p>You'll also run into <code>ADD</code>, which looks just like <code>COPY</code>. It does more: it unpacks tarballs and fetches URLs. That's magic you rarely want, so prefer <code>COPY</code>.</p>
<p>Knowing the words is the easy part. What made our build slow is their order.</p>`,
        he: `<p>Dockerfile הוא קובץ טקסט ש-Docker קורא מלמעלה למטה. כל שורה היא הוראה, ורוב הפרויקטים מסתדרים עם בערך עשר הוראות. רובן פועלות בזמן שה-image <em>נבנה</em>:</p>
<ul><li><code>FROM node:24-slim</code> בוחר את ה-base image שממנו מתחילים. תמיד נועצים גרסה, ואף פעם לא משתמשים ב-<code>latest</code> סתם כך.</li>
<li><code>WORKDIR /app</code> קובע את התיקייה להוראות הבאות, ויוצר אותה אם צריך.</li>
<li><code>COPY package*.json ./</code> מעתיק קבצים מהפרויקט שלך (ה-build context) לתוך ה-image.</li>
<li><code>RUN npm ci</code> מריץ פקודה בזמן ה-build. מה שהיא שינתה ב-filesystem הופך לשכבה.</li>
<li><code>ARG VERSION</code> הוא משתנה של זמן build, שמעבירים עם <code>--build-arg</code>. בזמן ריצה הוא לא קיים.</li></ul>
<p>האחרות מתארות איך הקונטיינר יתנהג כשהוא <em>רץ</em>:</p>
<ul><li><code>ENV NODE_ENV=production</code> אופה משתנה סביבה לתוך ה-image. אף פעם לא משתמשים בו ל-secrets.</li>
<li><code>USER node</code> עובר מהשורה הזו והלאה למשתמש שאינו root.</li>
<li><code>EXPOSE 3000</code> הוא תיעוד בלבד. הוא <em>לא</em> מפרסם את הפורט.</li>
<li><code>HEALTHCHECK CMD node -e "fetch('http://localhost:3000/health').then(r =&gt; process.exit(r.ok ? 0 : 1), () =&gt; process.exit(1))"</code> אומר ל-Docker איך לבדוק שהאפליקציה חיה. בהרבה דוגמאות משתמשים ב-<code>curl</code>, אבל הוא לא קיים ב-images מסוג slim.</li>
<li><code>ENTRYPOINT</code> ו-<code>CMD</code> קובעים מה רץ כשהקונטיינר עולה.</li></ul>
<p>שתיים מהן צריכות עוד מילה. את <code>CMD</code> כותבים בצורת JSON (שנקראת גם exec form), כלומר <code>CMD ["node","server.js"]</code>. אם מגדירים גם <code>ENTRYPOINT</code> וגם <code>CMD</code>, אז <code>CMD</code> הופך לארגומנטים של ברירת המחדל של <code>ENTRYPOINT</code>.</p>
<p>תיתקל גם ב-<code>ADD</code>, שנראה בדיוק כמו <code>COPY</code>. הוא עושה יותר: פותח tarballs ומוריד URLs. זה קסם שכמעט אף פעם לא רוצים, ולכן עדיף <code>COPY</code>.</p>
<p>להכיר את המילים זה החלק הקל. מה שהאט את ה-build שלנו הוא הסדר שלהן.</p>`
      }
    },
    {
      h: { en: "Why did one typo reinstall everything?", he: "למה שגיאת כתיב אחת התקינה הכול מחדש?" },
      body: {
        en: `<p>Each <code>RUN</code>, <code>COPY</code> and <code>ADD</code> creates a layer, and Docker identifies the layer by a hash of its inputs. On the next build it walks down the file and asks at every step: did the instruction or its inputs change? As long as the answer is no, it takes the finished layer from the cache.</p>
<p><strong>The first instruction that changed invalidates the cache for everything after it.</strong> With that in mind, look at the version that made us wait:</p>
<pre>COPY . .
RUN npm ci</pre>
<p>The first line copies the whole project. Fix one typo and its input is different, so the line below it loses its cache too, and all the dependencies are installed again. That takes minutes, on every commit. Now the same thing in a better order:</p>
<pre>COPY package.json package-lock.json ./
RUN npm ci
COPY . .</pre>
<p>Here the install depends only on the lockfile. When you change code, Docker reuses the installed dependencies and repeats only the last <code>COPY</code>, so a normal commit takes seconds.</p>
<p>The trick works in every language. In Python, copy <code>requirements.txt</code> first. In Go, copy <code>go.mod go.sum</code> and run <code>go mod download</code>. In Java, copy <code>pom.xml</code> and run <code>mvn dependency:go-offline</code>.</p>
<p>Layers have another property that surprises people: they only add up. If you write <code>RUN apt-get install X</code> and then <code>RUN rm -rf /var/lib/apt/lists/*</code>, the image doesn't shrink, because the files still exist in the earlier layer. Clean up in the <em>same</em> <code>RUN</code>, joined with <code>&amp;&amp;</code>.</p>
<blockquote>💡 Real world: BuildKit has cache mounts. <code>RUN --mount=type=cache,target=/root/.npm npm ci</code> keeps the package manager's cache between builds without bloating the image.</blockquote>
<p>The build is fast now, but the image still weighs a gigabyte. What's in there?</p>`,
        he: `<p>כל <code>RUN</code>, <code>COPY</code> ו-<code>ADD</code> יוצר שכבה, ו-Docker מזהה את השכבה לפי hash של הקלטים שלה. ב-build הבא הוא עובר על הקובץ מלמעלה למטה ושואל בכל שלב: ההוראה או הקלטים שלה השתנו? כל עוד התשובה היא לא, הוא לוקח את השכבה המוכנה מה-cache.</p>
<p><strong>ההוראה הראשונה שהשתנתה מבטלת את ה-cache לכל מה שאחריה.</strong> עכשיו הסתכל על הגרסה שגרמה לנו לחכות:</p>
<pre>COPY . .
RUN npm ci</pre>
<p>השורה הראשונה מעתיקה את כל הפרויקט. מספיק לתקן שגיאת כתיב אחת כדי שהקלט שלה ישתנה, ואז גם השורה שמתחתיה מאבדת את ה-cache, וכל התלויות מותקנות מחדש. זה לוקח דקות, בכל commit. הנה אותו דבר בסדר טוב יותר:</p>
<pre>COPY package.json package-lock.json ./
RUN npm ci
COPY . .</pre>
<p>כאן ההתקנה תלויה רק ב-lockfile. כשמשנים קוד, Docker משתמש שוב בתלויות שכבר הותקנו וחוזר רק על ה-<code>COPY</code> האחרון, ולכן commit רגיל לוקח שניות.</p>
<p>הטריק עובד בכל שפה. ב-Python מעתיקים קודם את <code>requirements.txt</code>. ב-Go מעתיקים את <code>go.mod go.sum</code> ומריצים <code>go mod download</code>. ב-Java מעתיקים את <code>pom.xml</code> ומריצים <code>mvn dependency:go-offline</code>.</p>
<p>יש לשכבות עוד תכונה שמפתיעה אנשים: הן רק מצטברות. אם כותבים <code>RUN apt-get install X</code> ואחריו <code>RUN rm -rf /var/lib/apt/lists/*</code>, ה-image לא קטן, כי הקבצים עדיין קיימים בשכבה הקודמת. מנקים <em>באותו</em> <code>RUN</code>, ומחברים את הפקודות עם <code>&amp;&amp;</code>.</p>
<blockquote>💡 מהשטח: ל-BuildKit יש cache mounts. ההוראה <code>RUN --mount=type=cache,target=/root/.npm npm ci</code> שומרת את ה-cache של מנהל החבילות בין builds, בלי לנפח את ה-image.</blockquote>
<p>ה-build כבר מהיר, אבל ה-image עדיין שוקל גיגה. מה יש שם?</p>`
      }
    },
    {
      h: { en: "Build in one image, ship another", he: "בונים ב-image אחד, שולחים אחר" },
      body: {
        en: `<p>Mostly tools. To build the app you need compilers, dev dependencies, TypeScript or Maven. To run it you need none of them. They only take up space, and each extra binary is one more thing for an attacker to use.</p>
<p>A multi-stage build solves this with two <code>FROM</code> lines in one file. The first stage has all the tools and does the work. The second starts from a slim base and copies only the results. In this example, look for <code>--from=build</code>, which is where the files cross over:</p>
<pre># syntax=docker/dockerfile:1
# ---- build stage ----
FROM node:24-bookworm AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci                      # includes devDependencies (tsc, etc.)
COPY . .
RUN npm run build \\
 &amp;&amp; npm prune --omit=dev        # drop devDependencies

# ---- runtime stage ----
FROM node:24-bookworm-slim AS runtime
ENV NODE_ENV=production
WORKDIR /app
COPY --from=build --chown=node:node /app/node_modules ./node_modules
COPY --from=build --chown=node:node /app/dist ./dist
COPY --chown=node:node package.json ./
USER node
EXPOSE 3000
CMD ["node", "dist/server.js"]</pre>
<p>Only the last stage becomes your image. The compilers, the source code and the dev dependencies stay behind in the first one. A typical result is a build image of ~1.1 GB and a runtime image of <strong>~200 MB</strong>.</p>
<p>In Go the difference is even bigger, because the result of the build is a single static binary. You build with <code>golang:1.23</code>, and then <code>COPY --from=build /out/app /app</code> into <code>gcr.io/distroless/static</code> or <code>scratch</code>. The final image is <strong>~10–20 MB</strong>.</p>
<p>You may have noticed that the two stages start from different versions of the same base image. That choice deserves a closer look.</p>`,
        he: `<p>בעיקר כלים. כדי לבנות את האפליקציה צריך קומפיילרים, devDependencies, TypeScript או Maven. כדי להריץ אותה לא צריך אף אחד מהם. הם רק תופסים מקום, וכל binary מיותר הוא עוד משהו שתוקף יכול להשתמש בו.</p>
<p>multi-stage build פותר את זה עם שתי שורות <code>FROM</code> באותו קובץ. ב-stage הראשון יש את כל הכלים, ושם נעשית העבודה. ה-stage השני מתחיל מ-base רזה ומעתיק רק את התוצרים. בדוגמה הבאה חפש את <code>--from=build</code>, המקום שבו הקבצים עוברים מצד לצד:</p>
<pre># syntax=docker/dockerfile:1
# ---- build stage ----
FROM node:24-bookworm AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci                      # includes devDependencies (tsc, etc.)
COPY . .
RUN npm run build \\
 &amp;&amp; npm prune --omit=dev        # drop devDependencies

# ---- runtime stage ----
FROM node:24-bookworm-slim AS runtime
ENV NODE_ENV=production
WORKDIR /app
COPY --from=build --chown=node:node /app/node_modules ./node_modules
COPY --from=build --chown=node:node /app/dist ./dist
COPY --chown=node:node package.json ./
USER node
EXPOSE 3000
CMD ["node", "dist/server.js"]</pre>
<p>רק ה-stage האחרון הופך ל-image שלך. הקומפיילרים, קוד המקור וה-devDependencies נשארים מאחור, בראשון. תוצאה טיפוסית היא image של build ב-~1.1 GB ו-image של runtime ב-<strong>~200 MB</strong>.</p>
<p>ב-Go ההבדל גדול עוד יותר, כי התוצר של ה-build הוא binary סטטי אחד. בונים עם <code>golang:1.23</code>, ואז עושים <code>COPY --from=build /out/app /app</code> לתוך <code>gcr.io/distroless/static</code> או <code>scratch</code>. ה-image הסופי שוקל <strong>~10–20 MB</strong>.</p>
<p>אולי שמת לב ששני ה-stages מתחילים מגרסאות שונות של אותו base image. הבחירה הזו שווה מבט קרוב יותר.</p>`
      }
    },
    {
      h: { en: "Choosing a base, and what not to send", he: "לבחור base, ומה לא לשלוח" },
      body: {
        en: `<p>The same Node comes in several packages. As you go down the table, the image gets smaller and there is less to help you when something goes wrong:</p>
<table><tr><th>Base</th><th>Approx size</th><th>Notes</th></tr>
<tr><td><code>node:24</code> (Debian full)</td><td>~1 GB</td><td>Has compilers, git, everything. Good for build stages.</td></tr>
<tr><td><code>node:24-slim</code></td><td>~200 MB</td><td>Debian minus extras. Safe default runtime.</td></tr>
<tr><td><code>node:24-alpine</code></td><td>~130 MB</td><td>musl libc instead of glibc — native modules / DNS quirks can bite.</td></tr>
<tr><td><code>distroless</code></td><td>~20 MB + runtime</td><td>No shell, no package manager. Great for prod, harder to debug.</td></tr>
<tr><td><code>scratch</code></td><td>0 MB</td><td>Empty. Only for static binaries (Go, Rust).</td></tr></table>
<p>If you're not sure, use the full image for the build stage and <code>slim</code> for runtime. Move to distroless when your team is ready to debug without a shell. Choose Alpine only after you've tested your native modules on it.</p>
<p>There's one more place where megabytes sneak in. When you run <code>docker build .</code>, everything in that folder (the <strong>build context</strong>) is sent to the builder. Without a <code>.dockerignore</code> file, that includes <code>node_modules</code>, <code>.git</code>, and maybe a <code>.env</code> with secrets. You get slow builds, a cache that breaks for no reason, and leaked credentials. The fix is a short file next to the Dockerfile:</p>
<pre># .dockerignore
.git
node_modules
dist
*.log
.env*
Dockerfile
docker-compose*.yml
coverage/</pre>
<p>From now on, <code>COPY . .</code> can't pick up any of these by accident.</p>
<blockquote>⚠️ Production tip: smaller images are pulled faster, so autoscaling and node recovery are faster too, and they contain fewer CVEs. A 1.5 GB image on 50 new nodes means 75 GB of pulls in the middle of an incident.</blockquote>
<p>Let's return to the typo we started with. The lockfile is now copied before the code, so the dependencies come from the cache. The tools stay in the build stage, so the image that travels to production holds only what it needs.</p>
<p>Remember it as two rules. Put what rarely changes at the top of the file and what changes often at the bottom. And build with everything, but ship only the result. Next, see how to run what you've built in <a href="#/lesson/docker-run">docker run</a>, or continue to <a href="#/lesson/container-security">container security</a> to learn why the contents of an image matter so much.</p>`,
        he: `<p>אותו Node מגיע בכמה אריזות. ככל שיורדים בטבלה ה-image קטן יותר, ויש פחות כלים שיעזרו לך כשמשהו משתבש:</p>
<table><tr><th>Base</th><th>גודל בערך</th><th>הערות</th></tr>
<tr><td><code>node:24</code> (Debian מלא)</td><td>~1 GB</td><td>יש קומפיילרים, git, הכל. טוב ל-build stages.</td></tr>
<tr><td><code>node:24-slim</code></td><td>~200 MB</td><td>Debian בלי תוספות. ברירת מחדל בטוחה ל-runtime.</td></tr>
<tr><td><code>node:24-alpine</code></td><td>~130 MB</td><td>musl libc במקום glibc — מודולים native ומוזרויות DNS יכולים לנשוך.</td></tr>
<tr><td><code>distroless</code></td><td>~20 MB + runtime</td><td>בלי shell, בלי מנהל חבילות. מעולה לפרודקשן, קשה יותר לדבג.</td></tr>
<tr><td><code>scratch</code></td><td>0 MB</td><td>ריק. רק ל-binaries סטטיים (Go, Rust).</td></tr></table>
<p>אם אתה לא בטוח, השתמש ב-image המלא ב-stage של ה-build וב-<code>slim</code> בזמן ריצה. עבור ל-distroless כשהצוות מוכן לדבג בלי shell. בחר ב-Alpine רק אחרי שבדקת עליו את המודולים ה-native שלך.</p>
<p>יש עוד מקום שבו מגות מתגנבות פנימה. כשמריצים <code>docker build .</code>, כל מה שנמצא בתיקייה (ה-<strong>build context</strong>) נשלח ל-builder. בלי קובץ <code>.dockerignore</code> זה כולל את <code>node_modules</code>, את <code>.git</code>, ואולי גם <code>.env</code> עם secrets. מקבלים builds איטיים, cache שנשבר בלי סיבה ו-credentials שדולפים. התיקון הוא קובץ קצר ליד ה-Dockerfile:</p>
<pre># .dockerignore
.git
node_modules
dist
*.log
.env*
Dockerfile
docker-compose*.yml
coverage/</pre>
<p>מעכשיו <code>COPY . .</code> לא יכול לאסוף אף אחד מאלה בטעות.</p>
<blockquote>⚠️ טיפ לפרודקשן: images קטנים נמשכים מהר יותר, ולכן גם autoscaling ושחזור nodes מהירים יותר, ויש בהם פחות CVEs. אם ה-image שוקל 1.5 GB וצריך להגיע ל-50 nodes חדשים, אלה 75 GB של pulls באמצע תקלה.</blockquote>
<p>נחזור לשגיאת הכתיב שאיתה התחלנו. עכשיו ה-lockfile מועתק לפני הקוד, ולכן התלויות מגיעות מה-cache. הכלים נשארים ב-stage של ה-build, ולכן ב-image שנוסע לפרודקשן יש רק מה שצריך.</p>
<p>אפשר לזכור את זה כשני כללים. מה שכמעט לא משתנה נמצא למעלה בקובץ, ומה שמשתנה הרבה נמצא למטה. וגם: בונים עם הכול, אבל שולחים רק את התוצאה. מכאן אפשר ללמוד איך מריצים את מה שבנית, בשיעור על <a href="#/lesson/docker-run">docker run</a>, או להמשיך אל <a href="#/lesson/container-security">אבטחת קונטיינרים</a> ולהבין למה התוכן של ה-image כל כך חשוב.</p>`
      }
    }
  ],

  diagram: `  Dockerfile               layers (cached bottom-up)
  FROM node:24-slim   -->  [ base OS + node      ]  changes: rarely
  COPY package*.json  -->  [ manifests           ]  changes: on dep bump
  RUN npm ci          -->  [ node_modules        ]  (cache hit unless above changed)
  COPY . .            -->  [ your source code    ]  changes: every commit
  CMD [...]           -->  metadata

  multi-stage:  [ build: compilers + devDeps ] --COPY --from=build--> [ slim runtime ]`,
  handsOn: [
    { cmd: "docker build -t myapp:dev . && docker images myapp", what: { en: "Build your image and check its size.", he: "לבנות את ה-image ולבדוק את הגודל שלו." } },
    { cmd: "docker history myapp:dev", what: { en: "See every layer, the instruction that made it, and its size — find the fat ones.", he: "לראות כל שכבה, את ההוראה שיצרה אותה ואת הגודל — למצוא את השמנות." } },
    { cmd: "touch src/index.ts && docker build -t myapp:dev .", what: { en: "Change only code and watch 'CACHED' on the dependency step.", he: "לשנות רק קוד ולראות 'CACHED' בשלב של התלויות." } },
    { cmd: "docker build --target build -t myapp:build . && docker images | grep myapp", what: { en: "Build only the first stage and compare its size to the final image.", he: "לבנות רק את ה-stage הראשון ולהשוות את הגודל ל-image הסופי." } },
    { cmd: "docker run --rm -it wagoodman/dive myapp:dev", what: { en: "Explore layers interactively and find wasted space with dive.", he: "לחקור שכבות אינטראקטיבית ולמצוא מקום מבוזבז עם dive." } }
  ],
  mnemonic: {
    en: "\"Stable on top of the file, volatile at the bottom.\" Copy the lockfile, install, THEN copy the code. And: build fat, ship thin.",
    he: "\"היציב למעלה בקובץ, ההפכפך למטה.\" מעתיקים lockfile, מתקינים, ורק אז מעתיקים קוד. ובנוסף: בונים שמן, שולחים רזה."
  },
  pitfalls: [
    { en: "COPY . . before installing dependencies — every code change busts the cache and reinstalls everything.", he: "COPY . . לפני התקנת התלויות — כל שינוי קוד שובר את ה-cache ומתקין הכל מחדש." },
    { en: "Deleting files in a later RUN to 'shrink' the image. Earlier layers still contain them; clean up in the same RUN or use multi-stage.", he: "למחוק קבצים ב-RUN מאוחר יותר כדי 'להקטין' את ה-image. השכבות הקודמות עדיין מכילות אותם; מנקים באותו RUN או משתמשים ב-multi-stage." },
    { en: "Missing .dockerignore: huge contexts, broken caching, and .env secrets baked into images.", he: "בלי .dockerignore: context ענק, cache שבור, ו-secrets מ-.env שנאפים לתוך images." },
    { en: "Using FROM image:latest — builds aren't reproducible and a base image update can break prod silently.", he: "להשתמש ב-FROM image:latest — ה-builds לא ניתנים לשחזור ועדכון של ה-base image יכול לשבור את הפרודקשן בשקט." }
  ],
  interview: [
    {
      q: { en: "How does Docker layer caching work, and how do you optimize a Dockerfile for it?", he: "איך עובד ה-layer caching של Docker, ואיך מבצעים אופטימיזציה ל-Dockerfile בשבילו?" },
      a: { en: "Each instruction produces a layer keyed by the instruction and its inputs (for COPY, the file checksums). Docker reuses layers until the first change, then rebuilds everything after. So put rarely-changing steps first: base image, system packages, dependency manifests + install, and copy source code last.", he: "כל הוראה מייצרת שכבה שהמפתח שלה הוא ההוראה והקלטים שלה (ב-COPY, ה-checksums של הקבצים). Docker משתמש שוב בשכבות עד השינוי הראשון, ואז בונה מחדש את כל מה שאחריו. אז שמים קודם את מה שכמעט לא משתנה: base image, חבילות מערכת, קבצי התלויות + התקנה, ואת הקוד מעתיקים בסוף." }
    },
    {
      q: { en: "Why use multi-stage builds?", he: "למה להשתמש ב-multi-stage builds?" },
      a: { en: "To separate the build environment (compilers, dev deps, source) from the runtime image. The final image contains only the artifacts it needs, making it smaller, faster to pull, and with less attack surface — without maintaining separate Dockerfiles or build scripts.", he: "כדי להפריד בין סביבת ה-build (קומפיילרים, devDeps, קוד מקור) ל-image של זמן הריצה. ה-image הסופי מכיל רק את התוצרים שהוא צריך — קטן יותר, נמשך מהר יותר, ועם פחות attack surface — בלי לתחזק Dockerfiles או סקריפטי build נפרדים." }
    }
  ],
  quiz: [
    {
      q: { en: "Why does 'EXPOSE 8080' in a Dockerfile not make the app reachable from your laptop?", he: "למה 'EXPOSE 8080' ב-Dockerfile לא הופך את האפליקציה לנגישה מהלפטופ?" },
      options: [
        { en: "EXPOSE only works with docker compose", he: "EXPOSE עובד רק עם docker compose" },
        { en: "EXPOSE is documentation; you must publish with -p 8080:8080", he: "EXPOSE זה תיעוד; צריך לפרסם עם -p 8080:8080" },
        { en: "Port 8080 is reserved by Docker", he: "פורט 8080 שמור ל-Docker" },
        { en: "EXPOSE requires a HEALTHCHECK", he: "EXPOSE דורש HEALTHCHECK" }
      ],
      answer: 1,
      explain: { en: "EXPOSE is metadata. Publishing a port on the host is a runtime decision: docker run -p HOST:CONTAINER.", he: "EXPOSE הוא metadata. פרסום פורט על ה-host זו החלטה של זמן ריצה: docker run -p HOST:CONTAINER." }
    },
    {
      q: { en: "Which Dockerfile ordering gives the best cache reuse for a Python app?", he: "איזה סדר ב-Dockerfile נותן את ה-cache reuse הכי טוב לאפליקציית Python?" },
      options: [
        { en: "COPY . . → RUN pip install -r requirements.txt", he: "COPY . . ← RUN pip install -r requirements.txt" },
        { en: "RUN pip install flask → COPY . .", he: "RUN pip install flask ← COPY . ." },
        { en: "COPY requirements.txt . → RUN pip install -r requirements.txt → COPY . .", he: "COPY requirements.txt . ← RUN pip install -r requirements.txt ← COPY . ." },
        { en: "Order doesn't matter, Docker caches each file separately", he: "הסדר לא משנה, Docker עושה cache לכל קובץ בנפרד" }
      ],
      answer: 2,
      explain: { en: "The install layer depends only on requirements.txt, so code changes don't invalidate it.", he: "שכבת ההתקנה תלויה רק ב-requirements.txt, אז שינויי קוד לא מבטלים אותה." }
    },
    {
      q: { en: "A Dockerfile has 'RUN apt-get install -y build-essential' then 'RUN apt-get remove -y build-essential'. Image size?", he: "ב-Dockerfile יש 'RUN apt-get install -y build-essential' ואחריו 'RUN apt-get remove -y build-essential'. מה גודל ה-image?" },
      options: [
        { en: "Still includes build-essential's size, because the earlier layer holds the files", he: "עדיין כולל את הגודל של build-essential, כי השכבה הקודמת מחזיקה את הקבצים" },
        { en: "Back to the original size — the files were removed", he: "חוזר לגודל המקורי — הקבצים נמחקו" },
        { en: "Smaller than the base image", he: "קטן מה-base image" },
        { en: "The build fails", he: "ה-build נכשל" }
      ],
      answer: 0,
      explain: { en: "Layers are append-only; a later delete adds a 'whiteout' but the bytes remain in history. Use one RUN with && or a multi-stage build.", he: "שכבות רק מצטברות; מחיקה מאוחרת מוסיפה 'whiteout' אבל הבייטים נשארים בהיסטוריה. משתמשים ב-RUN אחד עם && או ב-multi-stage." }
    },
    {
      q: { en: "What's the main downside of a distroless runtime image?", he: "מה החיסרון העיקרי של image distroless ל-runtime?" },
      options: [
        { en: "It's larger than Debian slim", he: "הוא גדול יותר מ-Debian slim" },
        { en: "It can't run as non-root", he: "הוא לא יכול לרוץ כ-non-root" },
        { en: "It has more CVEs", he: "יש בו יותר CVEs" },
        { en: "No shell or tools, so 'docker exec sh' debugging doesn't work", he: "אין shell או כלים, אז דיבוג עם 'docker exec sh' לא עובד" }
      ],
      answer: 3,
      explain: { en: "That's the trade-off: tiny and secure, but you debug with ephemeral debug containers (kubectl debug) or :debug variants instead of a shell.", he: "זה ה-trade-off: קטנטן ומאובטח, אבל מדבגים עם debug containers זמניים (kubectl debug) או גרסאות :debug במקום shell." }
    }
  ],
  related: ["docker-why", "docker-run", "container-security", "container-internals"]
});

/* ============================== DOCKER RUN ============================== */
INFRA.lessons.push({
  id: "docker-run",
  track: "containers",
  order: 3,
  icon: "▶️",
  level: 1,
  minutes: 14,
  title: { en: "docker run: ports, volumes, networks & debugging", he: "docker run: פורטים, volumes, רשתות ודיבוג" },
  tldr: {
    en: "docker run turns an image into a running container; -p opens a door from the host, -v gives it persistent storage, networks let containers find each other by name, and logs/exec/inspect are your debugging trio.",
    he: "docker run הופך image לקונטיינר רץ; -p פותח דלת מה-host, -v נותן אחסון קבוע, רשתות מאפשרות לקונטיינרים למצוא אחד את השני לפי שם, ו-logs/exec/inspect הם שלישיית הדיבוג."
  },
  analogy: {
    en: "A container is a hotel room. -p is the reception forwarding calls from the hotel's public number (host port) to your room's extension (container port). A volume is a safe-deposit box in the hotel basement: check out, check into another room, your stuff is still there. A bind mount is bringing your own suitcase from home. A Docker network is the hotel's internal phone directory — you dial 'db' and it rings the right room.",
    he: "קונטיינר זה חדר במלון. -p זה הקבלה שמעבירה שיחות מהמספר הציבורי של המלון (פורט ב-host) לשלוחה של החדר שלך (פורט בקונטיינר). Volume זו כספת במרתף המלון: עושים check-out, נכנסים לחדר אחר, והדברים שלך עדיין שם. Bind mount זה להביא מזוודה מהבית. רשת של Docker זה ספר הטלפונים הפנימי של המלון — מחייגים 'db' וזה מצלצל בחדר הנכון."
  },
  intro: {
    en: `<p>"The container is up, but the page doesn't load." You check: <code>docker ps</code> says it has been running for two minutes. The log says the server is listening on port 3000. You open <code>localhost:3000</code> in the browser, and get nothing.</p>
<p>Everybody who works with Docker has been there, and usually the image is perfectly fine. A container is closed on all sides by default: nobody outside can call it, it can't find its neighbours by name, and what it writes is lost when it's removed. The flags of <code>docker run</code> are how you open each of these doors on purpose.</p>
<p>We'll open them one at a time: ports, then storage, then networking between containers. After that, you'll have a short routine for finding out why a container that is "up" doesn't work.</p>`,
    he: `<p>"הקונטיינר למעלה, אבל העמוד לא נטען". אתה בודק: <code>docker ps</code> אומר שהוא רץ כבר שתי דקות. בלוג כתוב שהשרת מאזין על פורט 3000. אתה פותח <code>localhost:3000</code> בדפדפן, ושום דבר.</p>
<p>כל מי שעובד עם Docker היה שם, ובדרך כלל ה-image בסדר גמור. קונטיינר סגור מכל הכיוונים כברירת מחדל: אף אחד מבחוץ לא יכול לפנות אליו, הוא לא מוצא את השכנים שלו לפי שם, ומה שהוא כותב הולך לאיבוד כשמוחקים אותו. הדגלים של <code>docker run</code> הם הדרך לפתוח כל אחת מהדלתות האלה בכוונה.</p>
<p>נפתח אותן אחת אחת: פורטים, אחר כך אחסון, ואז רשת בין קונטיינרים. בסוף תהיה לך שגרה קצרה לברר למה קונטיינר ש"למעלה" לא עובד.</p>`
  },
  sections: [
    {
      h: { en: "Reading a long docker run command", he: "איך קוראים פקודת docker run ארוכה" },
      body: {
        en: `<p>Sooner or later you'll find a command like this in a README or a script. It looks like a wall, but it's really a list of independent decisions. Read it one line at a time:</p>
<pre>docker run -d --name api \\
  -p 8080:3000 \\
  -e DATABASE_URL=postgres://app:pw@db:5432/app \\
  --env-file .env \\
  -v api-data:/var/lib/api \\
  --memory 512m --cpus 1.5 \\
  --network appnet \\
  --restart unless-stopped \\
  myorg/api:1.4.2</pre>
<p>The last line is the image. Everything before it answers a question about how to run it.</p>
<p><strong>How will I use it?</strong> <code>-d</code> (detached) runs it in the background. Without it, your terminal stays attached to the container's stdout. When you want a shell instead, use <code>-it</code>, which means interactive with a terminal: <code>docker run -it --rm ubuntu bash</code>.</p>
<p><strong>What happens when it exits?</strong> <code>--rm</code> deletes the container, which is great for one-off commands. <code>--restart</code> takes one of <code>no | on-failure | always | unless-stopped</code> and brings it back. The two contradict each other, and Docker refuses to start a container that has both. Our API is a service that should stay up, so it gets <code>--restart</code>.</p>
<p><strong>How is it configured?</strong> With environment variables, one by one using <code>-e</code>, or from a file using <code>--env-file</code>. This is how apps that follow the 12-factor guidelines receive their config, so the same image can run anywhere.</p>
<p><strong>How much may it use?</strong> <code>--memory 512m</code> is a hard limit. Go over it, and the kernel kills the process (an OOM kill, exit code 137). <code>--cpus 1.5</code> is a quota of 1.5 CPUs, enforced by the kernel's CFS scheduler. Go over that, and the process is only slowed down (throttling).</p>
<blockquote>⚠️ Production tip: never run without <code>--memory</code> on a shared host. One leaking container can push the whole host into the OOM killer, and take unrelated containers down with it.</blockquote>
<p>We skipped <code>-p</code>, <code>-v</code> and <code>--network</code>. Each of them gets its own section, and the first one is the reason our page doesn't load.</p>`,
        he: `<p>במוקדם או במאוחר תמצא פקודה כזו ב-README או בסקריפט. היא נראית כמו קיר, אבל היא בסך הכול רשימה של החלטות נפרדות. קרא אותה שורה אחרי שורה:</p>
<pre>docker run -d --name api \\
  -p 8080:3000 \\
  -e DATABASE_URL=postgres://app:pw@db:5432/app \\
  --env-file .env \\
  -v api-data:/var/lib/api \\
  --memory 512m --cpus 1.5 \\
  --network appnet \\
  --restart unless-stopped \\
  myorg/api:1.4.2</pre>
<p>השורה האחרונה היא ה-image. כל מה שלפניה עונה על שאלה אחת לגבי הדרך להריץ אותו.</p>
<p><strong>איך אשתמש בו?</strong> הדגל <code>-d</code> (קיצור של detached) מריץ אותו ברקע. בלעדיו הטרמינל שלך נשאר מחובר ל-stdout של הקונטיינר. כשרוצים דווקא shell משתמשים ב-<code>-it</code>, כלומר מצב אינטראקטיבי עם טרמינל: <code>docker run -it --rm ubuntu bash</code>.</p>
<p><strong>מה קורה כשהוא יוצא?</strong> הדגל <code>--rm</code> מוחק את הקונטיינר, וזה מצוין לפקודות חד-פעמיות. הדגל <code>--restart</code> מקבל אחד מהערכים <code>no | on-failure | always | unless-stopped</code> ומחזיר אותו לחיים. השניים סותרים זה את זה, ו-Docker מסרב להריץ קונטיינר עם שניהם. ה-API שלנו הוא שירות שצריך להישאר למעלה, ולכן הוא מקבל <code>--restart</code>.</p>
<p><strong>איך מגדירים אותו?</strong> עם משתני סביבה, אחד אחד בעזרת <code>-e</code> או מקובץ בעזרת <code>--env-file</code>. כך אפליקציות שבנויות לפי עקרונות 12-factor מקבלות את ה-config שלהן, ואותו image יכול לרוץ בכל מקום.</p>
<p><strong>כמה מותר לו לצרוך?</strong> הדגל <code>--memory 512m</code> הוא limit קשיח. מי שעובר אותו נהרג על ידי ה-kernel (קוראים לזה OOM kill, עם exit code 137). הדגל <code>--cpus 1.5</code> הוא מכסה של 1.5 CPUs, שאוכף ה-scheduler של ה-kernel (CFS). מי שעובר אותה רק מואט, וזה נקרא throttling.</p>
<blockquote>⚠️ טיפ לפרודקשן: לעולם אל תריץ בלי <code>--memory</code> על host משותף. קונטיינר אחד עם דליפה יכול לדחוף את כל ה-host ל-OOM killer, ולקחת איתו קונטיינרים שאין להם שום קשר.</blockquote>
<p>דילגנו על <code>-p</code>, על <code>-v</code> ועל <code>--network</code>. כל אחד מהם מקבל חלק משלו, והראשון הוא הסיבה שהעמוד שלנו לא נטען.</p>`
      }
    },
    {
      h: { en: "Ports: why the browser sees nothing", he: "פורטים: למה הדפדפן לא רואה כלום" },
      body: {
        en: `<p>Every container has its own network namespace. That means its own IP (for example <code>172.17.0.5</code>) and also its own <code>localhost</code>. When our server listens on port 3000, it's the container's port 3000. On your laptop, nothing is listening there.</p>
<p><code>-p 8080:3000</code> connects the two. It tells Docker to forward port 8080 of the host to port 3000 of the container, using NAT rules in iptables or nftables. The left side is outside and the right side is inside: "<strong>host first, then container</strong>". Several variations are useful:</p>
<ul><li><code>-p 8080:3000</code> binds on all the interfaces of the host (0.0.0.0), so other people on your network can reach it too.</li>
<li><code>-p 127.0.0.1:8080:3000</code> is reachable only from the host itself. Use this for local databases.</li>
<li><code>-p 3000</code> picks a random host port. Find out which one with <code>docker port api</code>.</li>
<li><code>-P</code> publishes every port that the image marked with <code>EXPOSE</code>, on random host ports.</li></ul>
<p>What if you did publish the port, and there is still no answer? Check where the app listens. If it listens on <code>127.0.0.1:3000</code> inside the container, it accepts only calls from the container itself. The forwarded traffic arrives on another interface (eth0), and nobody is there. Make the app listen on <code>0.0.0.0</code>.</p>
<p>The other classic is an error at startup, <code>bind: address already in use</code>. It means that something on the host already owns port 8080, and <code>lsof -i :8080</code> will tell you what.</p>
<blockquote>⚠️ Production tip: on many Linux setups, ports that Docker publishes bypass the rules of UFW or firewalld, because Docker inserts its own iptables rules first. A Postgres with <code>-p 5432:5432</code> on a cloud VM can be open to the internet despite "the firewall".</blockquote>
<p>Now the page loads, and people start to use the app. The next question is where their data goes.</p>`,
        he: `<p>לכל קונטיינר יש network namespace משלו. כלומר, יש לו IP משלו (למשל <code>172.17.0.5</code>) וגם <code>localhost</code> משלו. כשהשרת שלנו מאזין על פורט 3000, זה פורט 3000 של הקונטיינר. על הלפטופ שלך אף אחד לא מאזין שם.</p>
<p>הדגל <code>-p 8080:3000</code> מחבר בין השניים. הוא אומר ל-Docker להעביר את פורט 8080 של ה-host לפורט 3000 של הקונטיינר, בעזרת חוקי NAT של iptables או nftables. צד שמאל הוא בחוץ וצד ימין הוא בפנים: "<strong>קודם host, אחר כך קונטיינר</strong>". יש כמה וריאציות שימושיות:</p>
<ul><li><code>-p 8080:3000</code> מאזין על כל ה-interfaces של ה-host (0.0.0.0), ולכן גם אחרים ברשת שלך יכולים להגיע אליו.</li>
<li><code>-p 127.0.0.1:8080:3000</code> נגיש רק מה-host עצמו. ככה מריצים DBs לוקאליים.</li>
<li><code>-p 3000</code> בוחר פורט אקראי ב-host. מגלים איזה עם <code>docker port api</code>.</li>
<li><code>-P</code> מפרסם כל פורט שה-image סימן ב-<code>EXPOSE</code>, על פורטים אקראיים ב-host.</li></ul>
<p>ומה אם פרסמת את הפורט, ועדיין אין תשובה? בדוק איפה האפליקציה מאזינה. אם היא מאזינה על <code>127.0.0.1:3000</code> בתוך הקונטיינר, היא מקבלת רק פניות מהקונטיינר עצמו. ה-traffic שמועבר מבחוץ מגיע ל-interface אחר (eth0), ושם אף אחד לא מחכה לו. צריך לגרום לאפליקציה להאזין על <code>0.0.0.0</code>.</p>
<p>הקלאסיקה השנייה היא שגיאה בעלייה, <code>bind: address already in use</code>. היא אומרת שמשהו על ה-host כבר תופס את פורט 8080, והפקודה <code>lsof -i :8080</code> תגלה לך מי.</p>
<blockquote>⚠️ טיפ לפרודקשן: בהרבה התקנות Linux, פורטים ש-Docker מפרסם עוקפים את החוקים של UFW או firewalld, כי Docker מכניס חוקי iptables משלו לפניהם. אם Postgres רץ עם <code>-p 5432:5432</code> על VM בענן, הוא יכול להיות פתוח לאינטרנט למרות "ה-firewall".</blockquote>
<p>עכשיו העמוד נטען, ואנשים מתחילים להשתמש באפליקציה. השאלה הבאה היא לאן הולכים הנתונים שלהם.</p>`
      }
    },
    {
      h: { en: "Where data lives after the container is gone", he: "איפה הנתונים גרים אחרי שהקונטיינר נעלם" },
      body: {
        en: `<p>Whatever a container writes inside itself is deleted together with it. To keep data, you connect a piece of storage from outside, and there are two main ways to do it.</p>
<p>A <strong>named volume</strong> looks like <code>-v pgdata:/var/lib/postgresql/data</code>. You give a name, and Docker decides where to keep the files (under <code>/var/lib/docker/volumes/</code>). A volume survives when the container is removed, and it doesn't depend on the folders of a specific machine. That makes it the right choice for <strong>database data</strong> and for anything else the app owns. You manage volumes with <code>docker volume ls</code> and <code>docker volume rm</code>.</p>
<p>A <strong>bind mount</strong> looks like <code>-v "$PWD/src":/app/src</code>, or in the longer form <code>--mount type=bind,src=...,dst=...</code>. Here you choose an exact path on the host, and the container sees that same folder. It's perfect for <strong>local development</strong>: you edit the code on your machine, and the app in the container reloads. It's also a handy way to pass in a config file, such as <code>-v ./nginx.conf:/etc/nginx/nginx.conf:ro</code>.</p>
<p>Bind mounts have a price. They depend on paths that exist on the host, file permissions and UIDs often don't match, and on Mac and Windows they are slow, because each file has to be synced through a VM.</p>
<p>There is also a third kind for things you don't want to keep. <strong>tmpfs</strong>, for example <code>--tmpfs /tmp</code>, is scratch space in memory that's gone when the container stops.</p>
<p>The rule of thumb is <em>volumes for data, bind mounts for development and config</em>. Add <code>:ro</code> whenever the container only needs to read.</p>
<blockquote>💡 Real world: <code>docker compose down -v</code> deletes named volumes too. Many developers have wiped their local database with that one extra <code>-v</code>.</blockquote>
<p>So now we have an app and a database that keeps its data. How does the app find the database?</p>`,
        he: `<p>כל מה שקונטיינר כותב בתוך עצמו נמחק יחד איתו. כדי לשמור נתונים מחברים אליו אחסון מבחוץ, ויש לזה שתי דרכים עיקריות.</p>
<p><strong>Named volume</strong> נראה כך: <code>-v pgdata:/var/lib/postgresql/data</code>. אתה נותן שם, ו-Docker מחליט איפה לשמור את הקבצים (תחת <code>/var/lib/docker/volumes/</code>). ה-volume שורד כשמוחקים את הקונטיינר, והוא לא תלוי בתיקיות של מכונה מסוימת. לכן הוא הבחירה הנכונה ל<strong>נתונים של DB</strong> ולכל דבר אחר ששייך לאפליקציה. מנהלים volumes עם <code>docker volume ls</code> ו-<code>docker volume rm</code>.</p>
<p><strong>Bind mount</strong> נראה כך: <code>-v "$PWD/src":/app/src</code>, או בצורה הארוכה <code>--mount type=bind,src=...,dst=...</code>. כאן אתה בוחר נתיב מדויק ב-host, והקונטיינר רואה את אותה תיקייה עצמה. זה מושלם ל<strong>פיתוח לוקאלי</strong>: אתה עורך את הקוד במחשב שלך, והאפליקציה בקונטיינר נטענת מחדש. זו גם דרך נוחה להעביר קובץ config, למשל <code>-v ./nginx.conf:/etc/nginx/nginx.conf:ro</code>.</p>
<p>ל-bind mounts יש מחיר. הם תלויים בנתיבים שקיימים ב-host, ההרשאות וה-UIDs של הקבצים לא תמיד מתאימים, ועל Mac ו-Windows הם איטיים, כי כל קובץ צריך להסתנכרן דרך VM.</p>
<p>יש גם סוג שלישי, לדברים שלא רוצים לשמור. <strong>tmpfs</strong>, למשל <code>--tmpfs /tmp</code>, הוא מקום עבודה בזיכרון שנעלם כשהקונטיינר נעצר.</p>
<p>כלל האצבע הוא <em>volumes לנתונים, bind mounts לפיתוח ול-config</em>. מוסיפים <code>:ro</code> בכל פעם שהקונטיינר צריך רק לקרוא.</p>
<blockquote>💡 מהשטח: <code>docker compose down -v</code> מוחק גם את ה-named volumes. הרבה מפתחים מחקו את ה-DB הלוקאלי שלהם בגלל ה-<code>-v</code> המיותר הזה.</blockquote>
<p>עכשיו יש לנו אפליקציה, ויש DB ששומר את הנתונים שלו. איך האפליקציה מוצאת את ה-DB?</p>`
      }
    },
    {
      h: { en: "Finding the neighbours, and finding the fault", he: "למצוא את השכנים, ולמצוא את התקלה" },
      body: {
        en: `<p>On the default <code>bridge</code> network, containers can reach each other only by IP, and the IP can change every time. So don't use the default. Create a <strong>user-defined network</strong>, and Docker's built-in DNS server (<code>127.0.0.11</code>) starts to resolve <strong>container names</strong>:</p>
<pre>docker network create appnet
docker run -d --name db --network appnet -e POSTGRES_PASSWORD=pw postgres:16
docker run -d --name api --network appnet -e DB_HOST=db myorg/api:1.4.2
# inside api: "db" resolves to the postgres container</pre>
<p>We called the container <code>db</code>, so <code>db</code> is now an address. The api connects to <code>db</code> on port 5432, the <strong>container's port</strong>, and no <code>-p</code> was needed. Publishing is only for traffic that comes from outside. Two other network drivers exist: <code>host</code> skips the isolation and uses the host's network stack directly (fast, Linux only), and <code>none</code> gives no network at all.</p>
<p>That leaves the routine we promised. When a container is up but doesn't work, three commands answer most questions, in this order:</p>
<ol><li><code>docker logs -f --tail 100 api</code> shows what the app said. It reads stdout and stderr, so in containers write logs there and not to files.</li>
<li><code>docker exec -it api sh</code> opens a shell inside the running container, if the image has one. From there you can check environment variables and files, and call the app from the inside: <code>wget -qO- localhost:3000/health</code>.</li>
<li><code>docker inspect api</code> prints everything Docker knows as JSON: IP, mounts, env, restart count, exit code and OOMKilled. You can also ask for one detail: <code>docker inspect -f '{{.State.ExitCode}} {{.State.OOMKilled}}' api</code>.</li></ol>
<p>If the question is about load, add <code>docker stats</code>, which shows live CPU and memory for each container.</p>
<p>Try the routine on the page that didn't load. The log says "listening on 3000", so the app is alive. A call from inside with <code>exec</code> gets an answer, so the app works. That leaves the door between the host and the container, and indeed nobody wrote <code>-p</code>. One flag, and the page is up.</p>
<p>What to remember: <code>-p</code> is outside:inside, volumes keep what containers forget, and on a shared network a container's name is its address. If typing all these flags feels like something a file should do for you, you're right. Continue to <a href="#/lesson/docker-compose">Docker Compose</a>. To see what "its own localhost" means in the kernel, read <a href="#/lesson/container-internals">container internals</a>.</p>`,
        he: `<p>ברשת ה-<code>bridge</code> של ברירת המחדל קונטיינרים יכולים להגיע אחד לשני רק לפי IP, וה-IP יכול להשתנות בכל פעם. לכן לא משתמשים בברירת המחדל. יוצרים <strong>user-defined network</strong>, ואז שרת ה-DNS המובנה של Docker (<code>127.0.0.11</code>) מתחיל לתרגם <strong>שמות של קונטיינרים</strong>:</p>
<pre>docker network create appnet
docker run -d --name db --network appnet -e POSTGRES_PASSWORD=pw postgres:16
docker run -d --name api --network appnet -e DB_HOST=db myorg/api:1.4.2
# inside api: "db" resolves to the postgres container</pre>
<p>קראנו לקונטיינר <code>db</code>, ולכן <code>db</code> הוא עכשיו כתובת. ה-api מתחבר אל <code>db</code> בפורט 5432, שהוא <strong>הפורט של הקונטיינר</strong>, ולא היה צורך ב-<code>-p</code>. מפרסמים פורט רק בשביל traffic שמגיע מבחוץ. יש עוד שני סוגי רשת: <code>host</code> מוותר על הבידוד ומשתמש ישירות ב-network stack של ה-host (מהיר, ורק ב-Linux), ו-<code>none</code> לא נותן רשת בכלל.</p>
<p>נשארה השגרה שהבטחנו. כשקונטיינר למעלה אבל לא עובד, שלוש פקודות עונות על רוב השאלות, לפי הסדר הזה:</p>
<ol><li><code>docker logs -f --tail 100 api</code> מראה מה האפליקציה אמרה. הפקודה קוראת את stdout ו-stderr, ולכן בקונטיינרים כותבים לוגים לשם ולא לקבצים.</li>
<li><code>docker exec -it api sh</code> פותח shell בתוך הקונטיינר הרץ, אם יש כזה ב-image. משם אפשר לבדוק משתני סביבה וקבצים, ולפנות לאפליקציה מבפנים: <code>wget -qO- localhost:3000/health</code>.</li>
<li><code>docker inspect api</code> מדפיס כל מה ש-Docker יודע בתור JSON: IP, mounts, env, מספר ה-restarts, exit code ו-OOMKilled. אפשר גם לבקש פרט אחד: <code>docker inspect -f '{{.State.ExitCode}} {{.State.OOMKilled}}' api</code>.</li></ol>
<p>אם השאלה היא על עומס, מוסיפים את <code>docker stats</code>, שמראה CPU וזיכרון בזמן אמת לכל קונטיינר.</p>
<p>ננסה את השגרה על העמוד שלא נטען. בלוג כתוב שהשרת מאזין על 3000, אז האפליקציה חיה. פנייה מבפנים עם <code>exec</code> מקבלת תשובה, אז האפליקציה עובדת. נשארה הדלת בין ה-host לקונטיינר, ובאמת אף אחד לא כתב <code>-p</code>. דגל אחד, והעמוד עולה.</p>
<p>מה לזכור: <code>-p</code> הוא בחוץ:בפנים, volumes שומרים את מה שקונטיינרים שוכחים, וברשת משותפת השם של הקונטיינר הוא הכתובת שלו. אם נראה לך שקובץ צריך להקליד את כל הדגלים האלה במקומך, אתה צודק. המשך אל <a href="#/lesson/docker-compose">Docker Compose</a>. כדי לראות מה זה "localhost משלו" ברמת ה-kernel, קרא את השיעור <a href="#/lesson/container-internals">מאחורי הקלעים של קונטיינרים</a>.</p>`
      }
    }
  ],

  diagram: `  laptop :8080 --(-p 8080:3000, iptables DNAT)--> [ api  172.18.0.3:3000 ]
                                                       |  network "appnet"
                                                       |  DNS: db -> 172.18.0.2
                                                  [ db   172.18.0.2:5432 ]
                                                       |
                                       -v pgdata:/var/lib/postgresql/data  (named volume)`,
  handsOn: [
    { cmd: "docker run -d --name pg -p 127.0.0.1:5432:5432 -e POSTGRES_PASSWORD=pw -v pgdata:/var/lib/postgresql/data postgres:16", what: { en: "A local Postgres bound to localhost only, with data in a named volume.", he: "Postgres לוקאלי שמאזין רק ל-localhost, עם דאטה ב-named volume." } },
    { cmd: "docker rm -f pg && docker run -d --name pg -p 127.0.0.1:5432:5432 -e POSTGRES_PASSWORD=pw -v pgdata:/var/lib/postgresql/data postgres:16", what: { en: "Delete and recreate the container — your data survives in the volume.", he: "למחוק וליצור מחדש את הקונטיינר — הדאטה שורד ב-volume." } },
    { cmd: "docker network create appnet && docker run --rm --network appnet --name a -d nginx:1.27 && docker run --rm --network appnet busybox wget -qO- http://a", what: { en: "Containers on a user-defined network resolve each other by name.", he: "קונטיינרים על user-defined network מוצאים אחד את השני לפי שם." } },
    { cmd: "docker stats --no-stream && docker inspect -f '{{.State.Status}} exit={{.State.ExitCode}} oom={{.State.OOMKilled}}' pg", what: { en: "Live resource usage and the container's exit/OOM status.", he: "שימוש במשאבים בזמן אמת וסטטוס היציאה/OOM של הקונטיינר." } }
  ],
  mnemonic: {
    en: "\"-p is Outside:Inside\" — host on the left, container on the right. -v: Volumes Vault your data, Bind mounts Bring your own files.",
    he: "\"-p זה בחוץ:בפנים\" — host משמאל, קונטיינר מימין. -v: volume זה כספת לדאטה, bind mount זה להביא את הקבצים מהבית."
  },
  pitfalls: [
    { en: "Using 'localhost' to reach another container. Inside a container, localhost is itself — use the container/service name on a shared network.", he: "להשתמש ב-localhost כדי להגיע לקונטיינר אחר. בתוך קונטיינר localhost זה הוא עצמו — משתמשים בשם הקונטיינר/השירות על רשת משותפת." },
    { en: "Publishing databases with -p 5432:5432 on a server — exposed on every interface, possibly bypassing the host firewall.", he: "לפרסם דאטאבייס עם -p 5432:5432 על שרת — חשוף על כל ה-interfaces, ואולי עוקף את ה-firewall של ה-host." },
    { en: "Storing DB data in the container's writable layer (no volume). docker rm = data gone.", he: "לשמור דאטה של DB בשכבה הכתיבה של הקונטיינר (בלי volume). docker rm = הדאטה נעלם." },
    { en: "Writing logs to files inside the container instead of stdout: docker logs shows nothing and the disk slowly fills.", he: "לכתוב לוגים לקבצים בתוך הקונטיינר במקום ל-stdout: docker logs לא מראה כלום והדיסק מתמלא לאט." }
  ],
  interview: [
    {
      q: { en: "What's the difference between a volume and a bind mount?", he: "מה ההבדל בין volume ל-bind mount?" },
      a: { en: "A named volume is storage managed by Docker, independent of host paths, ideal for persistent app data. A bind mount maps an arbitrary host path into the container, ideal for dev hot-reload and injecting config, but couples the container to the host's filesystem layout and permissions.", he: "Named volume הוא אחסון ש-Docker מנהל, בלי תלות בנתיבים של ה-host, אידיאלי לדאטה קבוע של אפליקציה. Bind mount ממפה נתיב שרירותי ב-host לתוך הקונטיינר, אידיאלי ל-hot-reload בפיתוח ולהזרקת config, אבל קושר את הקונטיינר למבנה ה-filesystem וההרשאות של ה-host." }
    },
    {
      q: { en: "Two containers need to talk. How do you set that up?", he: "שני קונטיינרים צריכים לדבר. איך מגדירים את זה?" },
      a: { en: "Put them on the same user-defined network (docker network create, or compose does it automatically). Docker's embedded DNS resolves container/service names, so one connects to the other at name:containerPort. No -p needed for internal traffic.", he: "שמים אותם על אותה user-defined network (docker network create, או ש-compose עושה את זה אוטומטית). ה-DNS המובנה של Docker מתרגם שמות של קונטיינרים/שירותים, אז אחד מתחבר לשני ב-name:containerPort. לא צריך -p ל-traffic פנימי." }
    }
  ],
  quiz: [
    {
      q: { en: "'docker run -p 9000:80 nginx' — which URL works from your laptop?", he: "'docker run -p 9000:80 nginx' — איזה URL עובד מהלפטופ?" },
      options: [
        { en: "http://localhost:80", he: "http://localhost:80" },
        { en: "http://localhost:9000", he: "http://localhost:9000" },
        { en: "http://nginx:9000", he: "http://nginx:9000" },
        { en: "http://localhost:9080", he: "http://localhost:9080" }
      ],
      answer: 1,
      explain: { en: "HOST:CONTAINER — host port 9000 forwards to container port 80.", he: "HOST:CONTAINER — פורט 9000 ב-host מועבר לפורט 80 בקונטיינר." }
    },
    {
      q: { en: "Your api container connects to 'localhost:5432' but Postgres runs in another container. What should it use?", he: "קונטיינר ה-api מתחבר ל-'localhost:5432' אבל Postgres רץ בקונטיינר אחר. במה הוא צריך להשתמש?" },
      options: [
        { en: "The host's public IP and the published port", he: "ה-IP הציבורי של ה-host והפורט המפורסם" },
        { en: "127.0.0.1:5432 with --privileged", he: "127.0.0.1:5432 עם --privileged" },
        { en: "The postgres container's name on a shared user-defined network, port 5432", he: "שם הקונטיינר של postgres על user-defined network משותפת, פורט 5432" },
        { en: "It's impossible without Kubernetes", he: "זה בלתי אפשרי בלי Kubernetes" }
      ],
      answer: 2,
      explain: { en: "localhost inside the api container is the api container. Use Docker's DNS: db:5432 on the same network.", he: "localhost בתוך קונטיינר ה-api הוא קונטיינר ה-api. משתמשים ב-DNS של Docker: db:5432 על אותה רשת." }
    },
    {
      q: { en: "Where should a production Postgres container keep its data?", he: "איפה קונטיינר Postgres בפרודקשן צריך לשמור את הדאטה?" },
      options: [
        { en: "In a named volume (or a managed DB service instead)", he: "ב-named volume (או בכלל בשירות DB מנוהל)" },
        { en: "In the container's writable layer", he: "בשכבה הכתיבה של הקונטיינר" },
        { en: "In a tmpfs mount for speed", he: "ב-tmpfs בשביל מהירות" },
        { en: "Baked into the image at build time", he: "אפוי לתוך ה-image בזמן ה-build" }
      ],
      answer: 0,
      explain: { en: "The writable layer and tmpfs die with the container; images are immutable. Volumes persist independently.", he: "השכבה הכתיבה ו-tmpfs מתים עם הקונטיינר; images לא משתנים. Volumes שורדים באופן עצמאי." }
    }
  ],
  related: ["docker-images", "docker-compose", "container-internals", "memory"]
});

/* ============================== COMPOSE ============================== */
INFRA.lessons.push({
  id: "docker-compose",
  track: "containers",
  order: 4,
  icon: "🎼",
  level: 1,
  minutes: 12,
  title: { en: "Docker Compose: your whole stack in one file", he: "Docker Compose: כל ה-stack בקובץ אחד" },
  tldr: {
    en: "Compose describes a multi-container app (api + db + redis) declaratively in one YAML file and runs it with 'docker compose up' — perfect for dev and single hosts, not a replacement for Kubernetes.",
    he: "Compose מתאר אפליקציה מרובת קונטיינרים (api + db + redis) בצורה דקלרטיבית בקובץ YAML אחד ומריץ אותה עם 'docker compose up' — מושלם לפיתוח ול-host בודד, לא תחליף ל-Kubernetes."
  },
  analogy: {
    en: "If docker run is a single musician you instruct by shouting flags, Compose is the sheet music for the whole band: who plays (services), which instruments (images), who must be warmed up before whom (depends_on + healthchecks), and which room they play in (network). Hand the score to anyone and they get the same concert. Kubernetes is the touring company that also replaces sick musicians mid-show across many stages.",
    he: "אם docker run זה נגן בודד שאתה צועק עליו דגלים, Compose זה התווים של כל הלהקה: מי מנגן (services), על מה (images), מי חייב להתחמם לפני מי (depends_on + healthchecks), ובאיזה אולם (network). נותנים את התווים לכל אחד ומקבלים אותה הופעה. Kubernetes זו חברת ההפקות שגם מחליפה נגנים חולים באמצע ההופעה, על הרבה במות במקביל."
  },
  intro: {
    en: `<p>You join a project and open the README. To run the system locally, it says, start Postgres with this command, then Redis with that one, create a network, wait a moment, and then start the API with these nine flags. You miss one flag, and the API can't find the database. The person who wrote the README has already added a new variable and forgot to mention it.</p>
<p>Every one of these commands is fine. The trouble is that together they describe a system, and the description lives in a text that nobody runs.</p>
<p>Docker Compose turns that text into a file that does run. In this lesson we'll read a real one, fix the bug that almost every first Compose file has, learn the daily commands, and see where Compose ends and Kubernetes begins.</p>`,
    he: `<p>אתה מצטרף לפרויקט ופותח את ה-README. כדי להריץ את המערכת לוקאלית, כתוב שם, הרם Postgres עם הפקודה הזו, אחר כך Redis עם ההיא, צור רשת, חכה רגע, ואז הרם את ה-API עם תשעת הדגלים האלה. פספסת דגל אחד, וה-API לא מוצא את ה-DB. ומי שכתב את ה-README כבר הוסיף משתנה חדש ושכח לציין אותו.</p>
<p>כל אחת מהפקודות האלה בסדר גמור. הבעיה היא שביחד הן מתארות מערכת, והתיאור נמצא בטקסט שאף אחד לא מריץ.</p>
<p>Docker Compose הופך את הטקסט הזה לקובץ שכן רץ. בשיעור הזה נקרא קובץ אמיתי, נתקן את הבאג שיש כמעט בכל קובץ Compose ראשון, נכיר את הפקודות היומיומיות, ונראה איפה Compose נגמר ו-Kubernetes מתחיל.</p>`
  },
  sections: [
    {
      h: { en: "The README as a file: app, Postgres and Redis", he: "ה-README בתור קובץ: אפליקציה, Postgres ו-Redis" },
      body: {
        en: `<p>Here is a complete <code>compose.yaml</code> for the project from the README. Each entry under <code>services</code> is one container. While you read, look at the two URLs of the api, and ask yourself where the names <code>db</code> and <code>cache</code> come from:</p>
<pre>services:
  api:
    build: .                       # build from ./Dockerfile
    ports:
      - "8080:3000"
    environment:
      DATABASE_URL: postgres://app:app@db:5432/app
      REDIS_URL: redis://cache:6379
    depends_on:
      db:
        condition: service_healthy
      cache:
        condition: service_started
    restart: unless-stopped

  db:
    image: postgres:16
    environment:
      POSTGRES_USER: app
      POSTGRES_PASSWORD: app       # dev only!
      POSTGRES_DB: app
    volumes:
      - pgdata:/var/lib/postgresql/data
    healthcheck:
      test: ["CMD-SHELL", "pg_isready -U app -d app"]
      interval: 5s
      timeout: 3s
      retries: 10

  cache:
    image: redis:7-alpine
    command: ["redis-server", "--maxmemory", "128mb", "--maxmemory-policy", "allkeys-lru"]

volumes:
  pgdata:</pre>
<p>If you know <code>docker run</code>, you already know most of this file. <code>ports</code> is <code>-p</code>, <code>environment</code> is <code>-e</code> and <code>volumes</code> is <code>-v</code>. The difference is that you describe the result you want, and Compose works out the commands.</p>
<p>And the names? Compose creates a network called after the project and puts all the services on it. On that network, every service name is a DNS name. That's why the api can simply write <code>@db:5432</code>.</p>
<p>Now one command replaces the whole README: <code>docker compose up -d --build</code>. It builds the api, creates the network, starts db, waits until <code>pg_isready</code> succeeds, and only then starts the api.</p>
<p>Why does it wait? That small detail is worth a section of its own.</p>`,
        he: `<p>הנה קובץ <code>compose.yaml</code> שלם לפרויקט מה-README. כל רשומה תחת <code>services</code> היא קונטיינר אחד. תוך כדי קריאה הסתכל על שתי הכתובות של ה-api, ושאל את עצמך מאיפה מגיעים השמות <code>db</code> ו-<code>cache</code>:</p>
<pre>services:
  api:
    build: .                       # build from ./Dockerfile
    ports:
      - "8080:3000"
    environment:
      DATABASE_URL: postgres://app:app@db:5432/app
      REDIS_URL: redis://cache:6379
    depends_on:
      db:
        condition: service_healthy
      cache:
        condition: service_started
    restart: unless-stopped

  db:
    image: postgres:16
    environment:
      POSTGRES_USER: app
      POSTGRES_PASSWORD: app       # dev only!
      POSTGRES_DB: app
    volumes:
      - pgdata:/var/lib/postgresql/data
    healthcheck:
      test: ["CMD-SHELL", "pg_isready -U app -d app"]
      interval: 5s
      timeout: 3s
      retries: 10

  cache:
    image: redis:7-alpine
    command: ["redis-server", "--maxmemory", "128mb", "--maxmemory-policy", "allkeys-lru"]

volumes:
  pgdata:</pre>
<p>אם אתה מכיר את <code>docker run</code>, אתה כבר מכיר את רוב הקובץ. המפתח <code>ports</code> הוא <code>-p</code>, המפתח <code>environment</code> הוא <code>-e</code>, ו-<code>volumes</code> הוא <code>-v</code>. ההבדל הוא שאתה מתאר את התוצאה שאתה רוצה, ו-Compose כבר מסתדר עם הפקודות.</p>
<p>ומה עם השמות? Compose יוצר רשת על שם הפרויקט ומכניס אליה את כל השירותים. ברשת הזו כל שם של שירות הוא שם DNS. לכן ה-api יכול פשוט לכתוב <code>@db:5432</code>.</p>
<p>עכשיו פקודה אחת מחליפה את כל ה-README: <code>docker compose up -d --build</code>. היא בונה את ה-api, יוצרת את הרשת, מרימה את db, מחכה ש-<code>pg_isready</code> יצליח, ורק אז מרימה את ה-api.</p>
<p>למה היא מחכה? לפרט הקטן הזה מגיע חלק משלו.</p>`
      }
    },
    {
      h: { en: "Started doesn't mean ready", he: "\"עלה\" זה עוד לא \"מוכן\"" },
      body: {
        en: `<p>The first version that most people write is shorter: <code>depends_on: [db]</code>. It looks right, and it even works sometimes. But this form controls only the <strong>start order</strong>. Compose starts the db container, and immediately after it the api.</p>
<p>Postgres needs a few seconds to initialize. The api is quicker, so it tries to connect, gets <code>ECONNREFUSED</code> and crashes. You run the command again, this time the database is already up, and everything works. This is the #1 Compose bug, and it's confusing exactly because the second attempt succeeds.</p>
<p>The fix is the long form you saw in the file, with <code>condition: service_healthy</code>. It waits until the <strong>healthcheck</strong> of the other service passes. A good healthcheck tests real readiness: <code>pg_isready</code> for Postgres, <code>redis-cli ping</code> for Redis, or <code>curl -f http://localhost:3000/health</code> for an HTTP app. The command runs inside the container, so the tool has to exist in the image.</p>
<p>There are two more conditions. <code>service_started</code> is the same as the short form. <code>service_completed_successfully</code> waits for a container that does its job and exits, which is perfect for a one-time <code>migrate</code> service that runs the database migrations before the api starts.</p>
<blockquote>⚠️ Production tip: healthchecks help only at startup. If the database restarts an hour later, your app still has to <strong>retry its connections with backoff</strong>. Never rely on start order for resilience. Kubernetes doesn't even have depends_on.</blockquote>
<p>The stack now comes up reliably. Let's see what working with it looks like during the day.</p>`,
        he: `<p>הגרסה הראשונה שרוב האנשים כותבים קצרה יותר: <code>depends_on: [db]</code>. היא נראית נכונה, ולפעמים היא אפילו עובדת. אבל הצורה הזו שולטת רק ב<strong>סדר העלייה</strong>. Compose מרים את הקונטיינר של db, ומיד אחריו את ה-api.</p>
<p>ל-Postgres לוקח כמה שניות להתאתחל. ה-api זריז יותר, אז הוא מנסה להתחבר, מקבל <code>ECONNREFUSED</code> וקורס. אתה מריץ שוב, הפעם ה-DB כבר למעלה, והכול עובד. זה הבאג מספר 1 ב-Compose, והוא מבלבל בדיוק בגלל שהניסיון השני מצליח.</p>
<p>הפתרון הוא הצורה המלאה שראית בקובץ, עם <code>condition: service_healthy</code>. היא מחכה עד שה-<strong>healthcheck</strong> של השירות השני עובר. healthcheck טוב בודק מוכנות אמיתית: <code>pg_isready</code> ל-Postgres, <code>redis-cli ping</code> ל-Redis, או <code>curl -f http://localhost:3000/health</code> לאפליקציית HTTP. הפקודה רצה בתוך הקונטיינר, ולכן הכלי חייב להיות קיים ב-image.</p>
<p>יש עוד שני תנאים. <code>service_started</code> זהה לצורה הקצרה. <code>service_completed_successfully</code> מחכה לקונטיינר שעושה את העבודה שלו ויוצא, וזה מושלם לשירות <code>migrate</code> חד-פעמי שמריץ את ה-migrations של ה-DB לפני שה-api עולה.</p>
<blockquote>⚠️ טיפ לפרודקשן: healthchecks עוזרים רק בעלייה. אם ה-DB עושה restart שעה אחר כך, האפליקציה עדיין חייבת <strong>לנסות להתחבר שוב עם backoff</strong>. לעולם אל תסמוך על סדר עלייה בשביל חוסן. ב-Kubernetes אפילו אין depends_on.</blockquote>
<p>ה-stack כבר עולה בצורה אמינה. בוא נראה איך עובדים איתו במשך היום.</p>`
      }
    },
    {
      h: { en: "Working with the stack every day", he: "לעבוד עם ה-stack ביום-יום" },
      body: {
        en: `<p>You'll use the same few commands over and over. The first five are harmless. Read the last two carefully, because a single flag separates them:</p>
<pre>docker compose up -d --build     # start/refresh everything
docker compose ps                # status + health
docker compose logs -f api       # follow one service
docker compose exec db psql -U app   # shell into a service
docker compose run --rm api npm test # one-off command
docker compose down              # stop + remove containers &amp; network
docker compose down -v           # ...AND delete volumes (bye, data)</pre>
<p><code>down</code> removes containers, and that's fine, since your data sits in the <code>pgdata</code> volume. <code>down -v</code> removes the volume as well, and the local database goes with it.</p>
<p>Developers usually need things that production doesn't, such as a debug port, or their source code mounted into the container for hot reload. You don't need a second copy of the file for that. Compose automatically merges <code>compose.yaml</code> with a file called <code>compose.override.yaml</code>. Keep the base file close to production, and put the development conveniences in the override. To choose the files yourself, use <code>-f</code>: <code>docker compose -f compose.yaml -f compose.ci.yaml up</code>.</p>
<p>Secrets and values that differ between developers go in a <code>.env</code> file next to the compose file. Compose loads it on its own and fills in the variables. Add <code>.env</code> to <code>.gitignore</code>, so that it never reaches the repo. And if some services are needed only sometimes, such as Grafana or a mail catcher, give them a <strong>profile</strong>. They stay in the file but start only with <code>--profile tools</code>.</p>
<blockquote>💡 Real world: Compose is also great for integration tests in CI. Spin up a real Postgres and Redis for each pipeline run, run the tests, and finish with <code>down -v</code>. No shared test database, and no flaky mocks.</blockquote>
<p>It's so comfortable that a question always comes up: why not run production this way too?</p>`,
        he: `<p>תשתמש שוב ושוב באותן כמה פקודות. החמש הראשונות לא מזיקות. את שתי האחרונות קרא בעיון, כי רק דגל אחד מפריד ביניהן:</p>
<pre>docker compose up -d --build     # start/refresh everything
docker compose ps                # status + health
docker compose logs -f api       # follow one service
docker compose exec db psql -U app   # shell into a service
docker compose run --rm api npm test # one-off command
docker compose down              # stop + remove containers &amp; network
docker compose down -v           # ...AND delete volumes (bye, data)</pre>
<p>הפקודה <code>down</code> מוחקת קונטיינרים, וזה בסדר, כי הנתונים שלך נמצאים ב-volume בשם <code>pgdata</code>. הפקודה <code>down -v</code> מוחקת גם את ה-volume, וה-DB הלוקאלי הולך איתו.</p>
<p>מפתחים צריכים בדרך כלל דברים שפרודקשן לא צריך, כמו פורט לדיבאגר, או קוד המקור שלהם ממופה לתוך הקונטיינר בשביל hot reload. לא צריך בשביל זה עותק שני של הקובץ. Compose ממזג אוטומטית את <code>compose.yaml</code> עם קובץ בשם <code>compose.override.yaml</code>. שמור על קובץ הבסיס דומה לפרודקשן, ושים את הנוחות של הפיתוח ב-override. כדי לבחור את הקבצים בעצמך משתמשים ב-<code>-f</code>: <code>docker compose -f compose.yaml -f compose.ci.yaml up</code>.</p>
<p>Secrets וערכים שמשתנים ממפתח למפתח הולכים לקובץ <code>.env</code> ליד קובץ ה-compose. Compose טוען אותו לבד וממלא את המשתנים. הוסף את <code>.env</code> ל-<code>.gitignore</code>, כדי שהוא לא יגיע ל-repo. ואם יש שירותים שצריך רק לפעמים, כמו Grafana או mail catcher, תן להם <strong>profile</strong>. הם נשארים בקובץ, אבל עולים רק עם <code>--profile tools</code>.</p>
<blockquote>💡 מהשטח: Compose מעולה גם לבדיקות אינטגרציה ב-CI. מרימים Postgres ו-Redis אמיתיים לכל ריצת pipeline, מריצים את הבדיקות ומסיימים עם <code>down -v</code>. בלי DB בדיקות משותף, ובלי mocks שמתנהגים מוזר.</blockquote>
<p>זה כל כך נוח, שתמיד עולה השאלה: למה לא להריץ ככה גם את הפרודקשן?</p>`
      }
    },
    {
      h: { en: "Is Compose enough for production?", he: "האם Compose מספיק לפרודקשן?" },
      body: {
        en: `<p>Sometimes it is. The deciding fact is in the first row of this table: Compose knows about one host. Most of the other differences follow from that.</p>
<table><tr><th></th><th>Compose</th><th>Kubernetes</th></tr>
<tr><td>Scope</td><td>One host</td><td>A cluster of many nodes</td></tr>
<tr><td>Self-healing</td><td>restart policy on the same host</td><td>Reschedules Pods to healthy nodes</td></tr>
<tr><td>Scaling</td><td><code>--scale api=3</code>, manual</td><td>HPA, cluster autoscaler</td></tr>
<tr><td>Rolling updates</td><td>Basic / none</td><td>Built in, with readiness gates</td></tr>
<tr><td>Load balancing, ingress, secrets, RBAC</td><td>DIY</td><td>Built in</td></tr>
<tr><td>Learning curve</td><td>An afternoon</td><td>Weeks</td></tr></table>
<p>If the host dies, Compose has nowhere else to run your containers, and Kubernetes does. If you deploy a new version, Compose may leave you a few seconds without service, while Kubernetes replaces Pods gradually and checks that each one is ready.</p>
<p>So use <strong>Compose</strong> for local development, integration tests in CI, demos, and small production apps on a single VM, where a few seconds of downtime during a deploy are acceptable. Move to <strong>Kubernetes</strong>, or to a managed container platform like ECS, Cloud Run or Azure Container Apps, when you need several nodes, deploys with no downtime, autoscaling, or many teams on the same infrastructure.</p>
<blockquote>💡 Real world: plenty of profitable SaaS products run on one beefy VM with Compose and nightly backups. Don't adopt Kubernetes because it's cool. Adopt it when the single host is the problem.</blockquote>
<p>Back to that README. It can now shrink to two lines, <code>git clone</code> and <code>docker compose up</code>. When somebody adds a variable, they add it to the file, or the system doesn't start for them either. The description can't go stale, because everyone runs it.</p>
<p>What to remember: one file describes the whole system, a service's name is its address, and "started" isn't "ready", so add a healthcheck and still retry in the app. If the single host has become your problem, continue to <a href="#/lesson/k8s-architecture">the architecture of Kubernetes</a>. If a flag in the file wasn't clear, go back to <a href="#/lesson/docker-run">docker run</a>.</p>`,
        he: `<p>לפעמים כן. העובדה שמכריעה נמצאת בשורה הראשונה של הטבלה: Compose מכיר host אחד. רוב ההבדלים האחרים נובעים מזה.</p>
<table><tr><th></th><th>Compose</th><th>Kubernetes</th></tr>
<tr><td>היקף</td><td>host אחד</td><td>cluster של הרבה nodes</td></tr>
<tr><td>Self-healing</td><td>restart policy על אותו host</td><td>מתזמן Pods מחדש על nodes בריאים</td></tr>
<tr><td>Scaling</td><td><code>--scale api=3</code>, ידני</td><td>HPA, cluster autoscaler</td></tr>
<tr><td>Rolling updates</td><td>בסיסי / אין</td><td>מובנה, עם readiness gates</td></tr>
<tr><td>Load balancing, ingress, secrets, RBAC</td><td>תעשה לבד</td><td>מובנה</td></tr>
<tr><td>עקומת למידה</td><td>אחר צהריים</td><td>שבועות</td></tr></table>
<p>אם ה-host מת, ל-Compose אין איפה להריץ את הקונטיינרים שלך, ול-Kubernetes יש. כשעושים deploy לגרסה חדשה, Compose עלול להשאיר אותך כמה שניות בלי שירות, ואילו Kubernetes מחליף Pods בהדרגה ובודק שכל אחד מהם מוכן.</p>
<p>לכן <strong>Compose</strong> מתאים לפיתוח לוקאלי, לבדיקות אינטגרציה ב-CI, לדמואים, ולאפליקציות פרודקשן קטנות על VM אחד, כשכמה שניות downtime בזמן deploy הן בסדר. עוברים ל-<strong>Kubernetes</strong>, או לפלטפורמת קונטיינרים מנוהלת כמו ECS, Cloud Run או Azure Container Apps, כשצריך כמה nodes, deploys בלי downtime, autoscaling, או הרבה צוותים על אותה תשתית.</p>
<blockquote>💡 מהשטח: לא מעט מוצרי SaaS רווחיים רצים על VM אחד חזק עם Compose וגיבוי לילי. אל תאמץ Kubernetes כי זה מגניב. אמץ אותו כשה-host הבודד הוא הבעיה.</blockquote>
<p>נחזור ל-README. עכשיו הוא יכול להתכווץ לשתי שורות, <code>git clone</code> ו-<code>docker compose up</code>. מי שמוסיף משתנה מוסיף אותו לקובץ, אחרת המערכת לא עולה גם אצלו. התיאור לא יכול להתיישן, כי כולם מריצים אותו.</p>
<p>מה לזכור: קובץ אחד מתאר את כל המערכת, השם של שירות הוא הכתובת שלו, ו"עלה" זה לא "מוכן", אז מוסיפים healthcheck ובכל זאת עושים retry באפליקציה. אם ה-host הבודד כבר הפך לבעיה שלך, המשך אל <a href="#/lesson/k8s-architecture">הארכיטקטורה של Kubernetes</a>. אם אחד הדגלים בקובץ לא היה ברור, חזור אל <a href="#/lesson/docker-run">השיעור על docker run</a>.</p>`
      }
    }
  ],


  diagram: `  docker compose up
        |
        v
  network "myapp_default"  (DNS: api, db, cache)
   [ db  postgres:16 ] --healthcheck pg_isready--> healthy
   [ cache redis:7  ]  started                        |
                                                       v
   [ api  build: . ]  starts only after db is healthy   -p 8080:3000 -> laptop
   volume pgdata --> db`,
  handsOn: [
    { cmd: "docker compose up -d --build && docker compose ps", what: { en: "Bring the stack up and watch db go from 'starting' to 'healthy' before api starts.", he: "להרים את ה-stack ולראות את db עובר מ-starting ל-healthy לפני שה-api עולה." } },
    { cmd: "docker compose exec cache redis-cli ping", what: { en: "Run a command inside a service by its name.", he: "להריץ פקודה בתוך שירות לפי השם שלו." } },
    { cmd: "docker compose config", what: { en: "Print the fully merged, variable-substituted config — great for debugging overrides and .env.", he: "להדפיס את ה-config הממוזג אחרי החלפת משתנים — מעולה לדיבוג overrides ו-.env." } },
    { cmd: "docker compose down && docker compose up -d && docker compose exec db psql -U app -c '\\dt'", what: { en: "Recreate containers and confirm data survived in the named volume.", he: "ליצור מחדש את הקונטיינרים ולוודא שהדאטה שרד ב-named volume." } }
  ],
  mnemonic: {
    en: "\"Started is not Ready.\" depends_on orders, healthcheck confirms. Compose = one host, one file, one command.",
    he: "\"עלה זה לא מוכן.\" depends_on קובע סדר, healthcheck מאשר. Compose = host אחד, קובץ אחד, פקודה אחת."
  },
  pitfalls: [
    { en: "Using short depends_on and expecting the DB to be ready. Use condition: service_healthy plus a real healthcheck, and retry in the app.", he: "להשתמש ב-depends_on הקצר ולצפות שה-DB יהיה מוכן. משתמשים ב-condition: service_healthy עם healthcheck אמיתי, ועושים retry באפליקציה." },
    { en: "Running 'docker compose down -v' out of habit and deleting your local database volume.", he: "להריץ 'docker compose down -v' מתוך הרגל ולמחוק את ה-volume של ה-DB הלוקאלי." },
    { en: "Committing real passwords in compose.yaml. Use .env (gitignored) or Docker secrets; keep 'app/app' strictly for local dev.", he: "לעשות commit לסיסמאות אמיתיות ב-compose.yaml. משתמשים ב-.env (ב-gitignore) או ב-Docker secrets; את 'app/app' משאירים רק לפיתוח לוקאלי." },
    { en: "Publishing ports for db and redis 'just in case' — internal services don't need -p; only expose what you must, and bind to 127.0.0.1.", he: "לפרסם פורטים ל-db ול-redis 'ליתר ביטחון' — שירותים פנימיים לא צריכים -p; חושפים רק מה שחייבים, ועל 127.0.0.1." }
  ],
  interview: [
    {
      q: { en: "Your API container crashes on 'docker compose up' with connection refused to Postgres, but works on restart. Why and how to fix?", he: "קונטיינר ה-API קורס ב-'docker compose up' עם connection refused ל-Postgres, אבל עובד אחרי restart. למה ואיך מתקנים?" },
      a: { en: "depends_on only waits for the db container to start, not for Postgres to accept connections. Add a healthcheck (pg_isready) to db and depends_on with condition: service_healthy; additionally make the app retry DB connections with backoff.", he: "depends_on מחכה רק שהקונטיינר של ה-db יעלה, לא ש-Postgres יקבל חיבורים. מוסיפים healthcheck (pg_isready) ל-db ו-depends_on עם condition: service_healthy; ובנוסף גורמים לאפליקציה לעשות retry לחיבור עם backoff." }
    },
    {
      q: { en: "When would you choose Compose over Kubernetes for production?", he: "מתי תבחר Compose על פני Kubernetes לפרודקשן?" },
      a: { en: "Small apps on a single host with modest availability needs: internal tools, early-stage products, edge boxes. Compose is simpler to operate and reason about. Once you need multi-node HA, zero-downtime rolling deploys, autoscaling or multi-team tenancy, Kubernetes or a managed container service is worth its complexity.", he: "אפליקציות קטנות על host בודד עם דרישות זמינות צנועות: כלים פנימיים, מוצרים בשלב מוקדם, קופסאות edge. Compose פשוט יותר לתפעול ולהבנה. ברגע שצריך HA על כמה nodes, rolling deploys בלי downtime, autoscaling או כמה צוותים על אותה תשתית — Kubernetes או שירות קונטיינרים מנוהל שווים את המורכבות." }
    }
  ],
  quiz: [
    {
      q: { en: "In a compose file, how does the api service reach Redis defined as service 'cache'?", he: "בקובץ compose, איך שירות ה-api מגיע ל-Redis שמוגדר כשירות 'cache'?" },
      options: [
        { en: "redis://localhost:6379", he: "redis://localhost:6379" },
        { en: "redis://cache:6379", he: "redis://cache:6379" },
        { en: "Only via a published port on the host", he: "רק דרך פורט מפורסם על ה-host" },
        { en: "redis://172.17.0.1:6379", he: "redis://172.17.0.1:6379" }
      ],
      answer: 1,
      explain: { en: "Compose puts services on a shared network where each service name is a DNS name. localhost would be the api container itself.", he: "Compose שם את השירותים על רשת משותפת שבה כל שם שירות הוא שם DNS. localhost זה קונטיינר ה-api עצמו." }
    },
    {
      q: { en: "What does 'depends_on: [db]' (short form) guarantee?", he: "מה 'depends_on: [db]' (הצורה הקצרה) מבטיח?" },
      options: [
        { en: "db accepts connections before api starts", he: "ש-db מקבל חיבורים לפני שה-api עולה" },
        { en: "api restarts if db crashes", he: "שה-api יעשה restart אם db קורס" },
        { en: "db's container is started before api's container", he: "שהקונטיינר של db מורם לפני הקונטיינר של api" },
        { en: "db and api run on the same CPU", he: "ש-db ו-api רצים על אותו CPU" }
      ],
      answer: 2,
      explain: { en: "Short form = start order only. Readiness needs condition: service_healthy with a healthcheck.", he: "הצורה הקצרה = רק סדר עלייה. מוכנות דורשת condition: service_healthy עם healthcheck." }
    },
    {
      q: { en: "Which command wipes your local Postgres data defined in a named volume?", he: "איזו פקודה מוחקת את הדאטה של Postgres הלוקאלי שמוגדר ב-named volume?" },
      options: [
        { en: "docker compose down -v", he: "docker compose down -v" },
        { en: "docker compose down", he: "docker compose down" },
        { en: "docker compose restart db", he: "docker compose restart db" },
        { en: "docker compose stop", he: "docker compose stop" }
      ],
      answer: 0,
      explain: { en: "-v removes named volumes declared in the file. Plain down removes containers and the network but keeps volumes.", he: "-v מוחק את ה-named volumes שהוגדרו בקובץ. down רגיל מוחק קונטיינרים ורשת אבל משאיר volumes." }
    }
  ],
  related: ["docker-run", "docker-images", "k8s-pods", "k8s-architecture"]
});

/* ============================== INTERNALS ============================== */
INFRA.lessons.push({
  id: "container-internals",
  track: "containers",
  order: 5,
  icon: "🔬",
  level: 3,
  minutes: 15,
  title: { en: "Container internals: namespaces, cgroups, overlayfs", he: "מאחורי הקלעים: namespaces, cgroups, overlayfs" },
  tldr: {
    en: "A container is just a Linux process wearing three costumes: namespaces limit what it can SEE, cgroups limit what it can USE, and overlayfs gives it a layered filesystem — no magic, no VM.",
    he: "קונטיינר הוא פשוט תהליך Linux שלובש שלוש תחפושות: namespaces מגבילים מה הוא רואה, cgroups מגבילים במה הוא משתמש, ו-overlayfs נותן לו filesystem בשכבות — בלי קסמים, בלי VM."
  },
  analogy: {
    en: "Picture a process inside a VR headset. Namespaces are the headset: it sees its own little world — its own PID 1, its own network card, its own hostname, its own root folder — and has no idea 300 other processes share the room. Cgroups are the leash and the diet: it can only eat 512 MB and run 1.5 CPUs' worth. Overlayfs is a pile of transparent sheets: read-only drawings from the image underneath, and a fresh sheet on top where it can scribble.",
    he: "תדמיין תהליך עם משקפי VR. Namespaces הם המשקפיים: הוא רואה עולם קטן משלו — PID 1 משלו, כרטיס רשת משלו, hostname משלו, תיקיית root משלו — ואין לו מושג ש-300 תהליכים אחרים חולקים איתו את החדר. Cgroups הם הרצועה והדיאטה: מותר לו לאכול רק 512 MB ולרוץ על 1.5 CPUs. Overlayfs זו ערימה של שקפים: ציורים לקריאה בלבד מה-image למטה, ודף חדש למעלה שעליו מותר לו לשרבט."
  },
  intro: {
    en: `<p>You log in to a server to find out what is eating the CPU, and run <code>top</code>. Near the top of the list there's a familiar name: your own application. But the application runs in a container. Isn't it supposed to be sealed in there? How come the host sees it as if it were any other program?</p>
<p>The short answer is that it <em>is</em> any other program. There's no box. What we call a container is an ordinary process, plus a few settings that the kernel applies to it.</p>
<p>In this lesson we'll catch one container from both sides and then go through those settings: what the process can see, how much it can use, and where its files come from. By the end you'll be able to explain a container without the word "magic", and to debug one from the host when it has no shell.</p>`,
    he: `<p>אתה מתחבר לשרת כדי לברר מי אוכל את ה-CPU, ומריץ <code>top</code>. גבוה ברשימה מופיע שם מוכר: האפליקציה שלך. אבל האפליקציה רצה בקונטיינר. היא לא אמורה להיות סגורה שם? איך ה-host רואה אותה כאילו היא סתם עוד תוכנית?</p>
<p>התשובה הקצרה היא שהיא <em>באמת</em> סתם עוד תוכנית. אין שום קופסה. מה שאנחנו קוראים לו קונטיינר הוא תהליך רגיל, ועוד כמה הגדרות שה-kernel מפעיל עליו.</p>
<p>בשיעור הזה נתפוס קונטיינר אחד משני הצדדים, ואז נעבור על ההגדרות האלה: מה התהליך רואה, כמה מותר לו לצרוך, ומאיפה מגיעים הקבצים שלו. בסוף תדע להסביר קונטיינר בלי המילה "קסם", וגם לדבג אותו מה-host כשאין בו shell.</p>`
  },
  sections: [
    {
      h: { en: "One process, seen from two sides", he: "תהליך אחד, משני צדדים" },
      body: {
        en: `<p>Let's check the claim instead of believing it. We'll start a container that does nothing but sleep, and look for it twice: first from the <strong>host</strong>, and then from the inside. Compare the PID column in the two outputs:</p>
<pre>$ docker run -d --name sleepy alpine sleep 9999
$ ps -ef | grep 'sleep 9999'
root   48211  48188  0 10:02 ?   00:00:00 sleep 9999
$ docker exec sleepy ps
PID   USER     COMMAND
    1 root     sleep 9999</pre>
<p>It's the same process with two identities, PID 48211 on the host and PID 1 inside. There is no hidden operating system and no guest kernel. The kernel of the host schedules this process like any other, <code>top</code> shows it, and <code>kill -9 48211</code> on the host kills "the container". (A plain <code>kill</code> isn't enough here: PID 1 of a namespace ignores SIGTERM unless the program handles it, and <code>sleep</code> doesn't.)</p>
<p>What makes it feel like a separate machine is a handful of kernel features that the runtime (runc) switches on when it creates the process. It calls <code>clone()</code> with namespace flags, writes the limits into cgroup files, and uses <code>pivot_root</code> to move the process into an overlay filesystem. We'll take these three one by one.</p>
<blockquote>💡 Real world: this is why a container starts in milliseconds, since creating namespaces and cgroups takes just a few syscalls. It's also why a bug in the kernel can break the isolation: everyone shares one kernel.</blockquote>
<p>First question: if it's all one machine, why did <code>ps</code> inside the container show only one process?</p>`,
        he: `<p>בוא נבדוק את הטענה במקום להאמין לה. נרים קונטיינר שלא עושה כלום חוץ מלישון, ונחפש אותו פעמיים: קודם מה-<strong>host</strong>, ואחר כך מבפנים. השווה את עמודת ה-PID בשני הפלטים:</p>
<pre>$ docker run -d --name sleepy alpine sleep 9999
$ ps -ef | grep 'sleep 9999'
root   48211  48188  0 10:02 ?   00:00:00 sleep 9999
$ docker exec sleepy ps
PID   USER     COMMAND
    1 root     sleep 9999</pre>
<p>זה אותו תהליך עם שתי זהויות, PID 48211 על ה-host ו-PID 1 בפנים. אין מערכת הפעלה נסתרת ואין guest kernel. ה-kernel של ה-host מתזמן את התהליך הזה כמו כל אחד אחר, <code>top</code> מראה אותו, ו-<code>kill -9 48211</code> על ה-host הורג את ה"קונטיינר". (פקודת <code>kill</code> רגילה לא מספיקה כאן: PID 1 של namespace מתעלם מ-SIGTERM אם התוכנית לא מטפלת בו, ו-<code>sleep</code> לא מטפל.)</p>
<p>מה שגורם לזה להרגיש כמו מכונה נפרדת הוא קומץ פיצ'רים של ה-kernel, שה-runtime (כלומר runc) מפעיל כשהוא יוצר את התהליך. הוא קורא ל-<code>clone()</code> עם דגלים של namespaces, כותב את ה-limits לקבצי cgroup, ומשתמש ב-<code>pivot_root</code> כדי להעביר את התהליך לתוך overlay filesystem. ניקח את השלושה אחד אחד.</p>
<blockquote>💡 מהשטח: בגלל זה קונטיינר עולה תוך מילישניות, כי יצירת namespaces ו-cgroups היא רק כמה syscalls. ובגלל זה גם באג ב-kernel יכול לשבור את הבידוד: כולם חולקים kernel אחד.</blockquote>
<p>שאלה ראשונה: אם זו מכונה אחת, למה <code>ps</code> בתוך הקונטיינר הראה רק תהליך אחד?</p>`
      }
    },
    {
      h: { en: "Namespaces: what the process can see", he: "Namespaces: מה התהליך רואה" },
      body: {
        en: `<p>Because the kernel answered it with a partial view. A <strong>namespace</strong> is a private copy of one part of the system. A process inside the namespace asks "which processes are there?" or "which network cards?", and gets an answer that covers only its own copy.</p>
<p>There's a separate namespace for each part, and a container normally gets a new one of each:</p>
<table><tr><th>Namespace</th><th>Isolates</th><th>Effect in a container</th></tr>
<tr><td><strong>pid</strong></td><td>Process IDs</td><td>Your app is PID 1 and sees only its own processes</td></tr>
<tr><td><strong>net</strong></td><td>Network stack</td><td>Own interfaces (eth0, lo), IPs, routing table, ports, iptables</td></tr>
<tr><td><strong>mnt</strong></td><td>Mount points</td><td>Own root filesystem (the image), own mounts</td></tr>
<tr><td><strong>uts</strong></td><td>Hostname</td><td><code>hostname</code> returns the container ID / Pod name</td></tr>
<tr><td><strong>ipc</strong></td><td>SysV IPC, POSIX message queues, shared memory</td><td>Can't touch other apps' shared memory</td></tr>
<tr><td><strong>user</strong></td><td>UIDs/GIDs</td><td>Root inside can map to an unprivileged UID outside (rootless containers)</td></tr>
<tr><td><strong>cgroup</strong></td><td>cgroup view</td><td>Sees its own cgroup as the root</td></tr></table>
<p>You've already met the effects in daily work. The <code>net</code> namespace is why each container has its own <code>localhost</code>. The <code>uts</code> namespace is why the prompt inside a container shows a strange hostname.</p>
<p>Namespaces can also be <strong>shared</strong>, and that explains Pods. A Kubernetes Pod is a few containers that share one net namespace, so they reach each other on <code>localhost</code>. They can share IPC and PID as well, if you ask for it. In the same way, <code>docker run --network host</code> simply skips the creation of a net namespace.</p>
<p>You don't even need Docker to try it. Run <code>sudo unshare --pid --fork --mount-proc bash</code> and then <code>ps</code>. You are now PID 1 in a fresh PID namespace, in a tiny container that you made by hand.</p>
<p>So a process can be made blind to its neighbours. But a blind process can still eat all the memory of the machine, and hiding doesn't help there.</p>`,
        he: `<p>כי ה-kernel ענה לו עם תמונה חלקית. <strong>namespace</strong> הוא עותק פרטי של חלק אחד מהמערכת. תהליך שנמצא בתוך ה-namespace שואל "אילו תהליכים יש?" או "אילו כרטיסי רשת יש?", ומקבל תשובה שמתייחסת רק לעותק שלו.</p>
<p>יש namespace נפרד לכל חלק, וקונטיינר מקבל בדרך כלל אחד חדש מכל סוג:</p>
<table><tr><th>Namespace</th><th>מה מבודד</th><th>האפקט בקונטיינר</th></tr>
<tr><td><strong>pid</strong></td><td>מזהי תהליכים</td><td>האפליקציה היא PID 1 ורואה רק את התהליכים שלה</td></tr>
<tr><td><strong>net</strong></td><td>ה-network stack</td><td>interfaces משלה (eth0, lo), IPs, טבלת ניתוב, פורטים, iptables</td></tr>
<tr><td><strong>mnt</strong></td><td>נקודות mount</td><td>root filesystem משלה (ה-image), mounts משלה</td></tr>
<tr><td><strong>uts</strong></td><td>Hostname</td><td><code>hostname</code> מחזיר את ה-container ID / שם ה-Pod</td></tr>
<tr><td><strong>ipc</strong></td><td>SysV IPC, תורי הודעות POSIX, shared memory</td><td>לא יכולה לגעת ב-shared memory של אפליקציות אחרות</td></tr>
<tr><td><strong>user</strong></td><td>UIDs/GIDs</td><td>root בפנים יכול להיות ממופה ל-UID לא מורשה בחוץ (rootless containers)</td></tr>
<tr><td><strong>cgroup</strong></td><td>התצוגה של cgroups</td><td>רואה את ה-cgroup שלה כשורש</td></tr></table>
<p>את ההשפעות כבר פגשת בעבודה. בגלל ה-namespace של <code>net</code> לכל קונטיינר יש <code>localhost</code> משלו. בגלל ה-namespace של <code>uts</code> מופיע hostname מוזר ב-prompt של קונטיינר.</p>
<p>אפשר גם <strong>לשתף</strong> namespaces, וזה מסביר מה זה Pod. ב-Kubernetes, Pod הוא כמה קונטיינרים שחולקים net namespace אחד, ולכן הם מגיעים אחד לשני ב-<code>localhost</code>. הם יכולים לחלוק גם IPC ו-PID, אם מבקשים. באותו אופן, <code>docker run --network host</code> פשוט מדלג על יצירת net namespace.</p>
<p>אפשר לנסות את זה אפילו בלי Docker. הרץ <code>sudo unshare --pid --fork --mount-proc bash</code> ואחר כך <code>ps</code>. עכשיו אתה PID 1 ב-PID namespace חדש, בתוך קונטיינר זעיר שבנית ביד.</p>
<p>אז אפשר לגרום לתהליך לא לראות את השכנים שלו. אבל תהליך שלא רואה עדיין יכול לאכול את כל הזיכרון של המכונה, ונגד זה ההסתרה לא עוזרת.</p>`
      }
    },
    {
      h: { en: "cgroups: how much it may use", he: "cgroups: כמה מותר לו לצרוך" },
      body: {
        en: `<p>That's the job of <strong>control groups</strong>, or cgroups. The kernel arranges processes in a tree of groups, measures what each group uses, and enforces limits on it. Modern distros use <strong>cgroup v2</strong>, a single tree that you can browse as files under <code>/sys/fs/cgroup</code>.</p>
<p>So <code>docker run --memory 256m --cpus 0.5</code> isn't an abstract setting. It literally writes numbers into files, and we can read them. The last file is the interesting one, because it shows what the limit does to the app:</p>
<pre>$ cat /sys/fs/cgroup/system.slice/docker-&lt;id&gt;.scope/memory.max
268435456                       # 256 MiB, hard limit -&gt; OOM kill
$ cat /sys/fs/cgroup/system.slice/docker-&lt;id&gt;.scope/cpu.max
50000 100000                    # 50 ms quota per 100 ms period = 0.5 CPU
$ cat .../cpu.stat
nr_periods 1200
nr_throttled 340                # throttled in 28% of periods!
throttled_usec 9120000</pre>
<p>The memory file holds 256 MiB in bytes. The CPU file says "50 ms of CPU in each 100 ms", which is half a CPU. And <code>cpu.stat</code> tells us that in 340 of 1200 periods the app used up its share and had to stop and wait. That's 28% of the periods, on a container whose CPU graph may look perfectly calm.</p>
<p>The two resources behave very differently when you hit the limit. <strong>Memory</strong> can't be compressed: go over <code>memory.max</code>, and the kernel OOM-kills a process in that cgroup (exit 137). <strong>CPU</strong> can: go over the quota, and you're only throttled until the next period.</p>
<p>In Kubernetes these are the same files. <code>requests</code> become <code>cpu.weight</code>, your relative share when there is competition, and <code>limits</code> become <code>cpu.max</code> and <code>memory.max</code>. cgroups can also limit the number of processes (<code>pids.max</code>, which stops a fork bomb) and disk IO (<code>io.max</code>).</p>
<blockquote>⚠️ Production tip: an app that reads <code>/proc/meminfo</code> or naively counts CPUs sees the resources of the <em>host</em>, not of its cgroup. Use runtimes that know about containers (JVM 10+, or Go 1.25+ for GOMAXPROCS), or set the number of workers explicitly.</blockquote>
<p>We know what the process sees and how much it may use. What's left is the ground it stands on, its files.</p>`,
        he: `<p>זה התפקיד של <strong>control groups</strong>, או בקיצור cgroups. ה-kernel מסדר תהליכים בעץ של קבוצות, מודד כמה כל קבוצה צורכת, ואוכף עליה limits. הפצות מודרניות משתמשות ב-<strong>cgroup v2</strong>, עץ אחד שאפשר לדפדף בו כמו בקבצים תחת <code>/sys/fs/cgroup</code>.</p>
<p>לכן <code>docker run --memory 256m --cpus 0.5</code> הוא לא הגדרה מופשטת. הוא ממש כותב מספרים לקבצים, ואנחנו יכולים לקרוא אותם. הקובץ האחרון הוא המעניין, כי הוא מראה מה ה-limit עושה לאפליקציה:</p>
<pre>$ cat /sys/fs/cgroup/system.slice/docker-&lt;id&gt;.scope/memory.max
268435456                       # 256 MiB, hard limit -&gt; OOM kill
$ cat /sys/fs/cgroup/system.slice/docker-&lt;id&gt;.scope/cpu.max
50000 100000                    # 50 ms quota per 100 ms period = 0.5 CPU
$ cat .../cpu.stat
nr_periods 1200
nr_throttled 340                # throttled in 28% of periods!
throttled_usec 9120000</pre>
<p>בקובץ של הזיכרון כתוב 256 MiB בבייטים. בקובץ של ה-CPU כתוב "50 ms של CPU בכל 100 ms", כלומר חצי CPU. והקובץ <code>cpu.stat</code> מספר שב-340 מתוך 1200 periods האפליקציה גמרה את החלק שלה ונאלצה לעצור ולחכות. אלה 28% מה-periods, בקונטיינר שגרף ה-CPU שלו יכול להיראות רגוע לגמרי.</p>
<p>שני המשאבים מתנהגים אחרת לגמרי כשמגיעים ל-limit. את ה<strong>זיכרון</strong> אי אפשר "לדחוס": מי שעובר את <code>memory.max</code> מקבל מה-kernel OOM kill לתהליך ב-cgroup הזה (exit 137). את ה-<strong>CPU</strong> אפשר: מי שעובר את המכסה רק מקבל throttling עד ה-period הבא.</p>
<p>ב-Kubernetes אלה אותם קבצים. ה-<code>requests</code> הופכים ל-<code>cpu.weight</code>, החלק היחסי שלך כשיש תחרות, וה-<code>limits</code> הופכים ל-<code>cpu.max</code> ול-<code>memory.max</code>. בעזרת cgroups אפשר להגביל גם את מספר התהליכים (<code>pids.max</code>, שעוצר fork bomb) ואת ה-IO לדיסק (<code>io.max</code>).</p>
<blockquote>⚠️ טיפ לפרודקשן: אפליקציה שקוראת את <code>/proc/meminfo</code> או סופרת CPUs בצורה נאיבית רואה את המשאבים של <em>ה-host</em>, ולא של ה-cgroup שלה. משתמשים ב-runtimes שמכירים קונטיינרים (JVM 10+, או Go 1.25+ בשביל GOMAXPROCS), או קובעים את מספר ה-workers במפורש.</blockquote>
<p>אנחנו יודעים מה התהליך רואה וכמה מותר לו לצרוך. נשארה הקרקע שהוא עומד עליה, הקבצים שלו.</p>`
      }
    },
    {
      h: { en: "overlayfs: many containers, one copy of the files", he: "overlayfs: הרבה קונטיינרים, עותק אחד של הקבצים" },
      body: {
        en: `<p>Suppose you run 50 containers from an image of 500 MB. You might expect 25 GB on disk. In fact it takes about 500 MB, plus the small differences of each container. The layers of the image are stored once and shared by everybody, and <strong>OverlayFS</strong> stacks them into a single view:</p>
<ul><li><strong>lowerdir</strong> holds the layers of the image, one on top of another, read-only.</li>
<li><strong>upperdir</strong> is the private writable layer of this container.</li>
<li><strong>merged</strong> is the combined result, which the process sees as <code>/</code>.</li></ul>
<p>What happens when the process touches a file? Reading is simple: it gets the file from the highest layer that has it. Writing to a file that came from the image is more expensive. First the whole file is copied to upperdir, and only then is it changed. This is called <strong>copy-up</strong>, and it means that adding one line to a 2 GB file copies 2 GB. Deleting doesn't remove anything from the image. A marker called a "whiteout" in upperdir just hides the file below.</p>
<p>You can see the actual folders of our <code>sleepy</code> container:</p>
<pre>$ docker inspect -f '{{json .GraphDriver.Data}}' sleepy
{"LowerDir":"/var/lib/docker/overlay2/9c1.../diff:...",
 "UpperDir":"/var/lib/docker/overlay2/4fa.../diff",
 "MergedDir":"/var/lib/docker/overlay2/4fa.../merged"}</pre>
<p>Those are ordinary folders on the host. (This is the classic <code>overlay2</code> storage driver. New installations of Docker Engine 29 and later keep images in containerd, so the paths there look different, but the idea is the same.) The cost of copy-up is also the reason that heavy writes, such as a database, belong in volumes, which bypass overlayfs entirely.</p>
<blockquote>💡 Real world: the formula for a container is <strong>namespaces + cgroups + an overlayfs root + (seccomp, capabilities, AppArmor/SELinux)</strong>. The ones in parentheses are the security layer, and the next lesson is about them.</blockquote>
<p>Now the <code>top</code> screen from the beginning makes sense. The host sees your application because it's a process of the host. The application doesn't see the host, because its namespaces show it a smaller world. This also gives you a debugging trick: with <code>nsenter</code> you can enter only the network namespace of a container and use the tools of the host, even when the image has no shell. You'll find the command in the hands-on part below.</p>
<p>If you remember one sentence, make it this one: namespaces are what it sees, cgroups are what it uses, overlay is what it stands on. From here, continue to <a href="#/lesson/container-security">container security</a> to see how strong these walls really are, or to <a href="#/lesson/k8s-resources">requests and limits in Kubernetes</a> to put the cgroup numbers to work.</p>`,
        he: `<p>נניח שאתה מריץ 50 קונטיינרים מ-image של 500 MB. אפשר לצפות ל-25 GB בדיסק. בפועל זה תופס בערך 500 MB, ועוד ההבדלים הקטנים של כל קונטיינר. השכבות של ה-image נשמרות פעם אחת ומשותפות לכולם, ו-<strong>OverlayFS</strong> מערים אותן לתצוגה אחת:</p>
<ul><li><strong>lowerdir</strong> מחזיק את השכבות של ה-image, אחת על השנייה, לקריאה בלבד.</li>
<li><strong>upperdir</strong> הוא שכבת הכתיבה הפרטית של הקונטיינר הזה.</li>
<li><strong>merged</strong> הוא התוצאה המשולבת, שהתהליך רואה בתור <code>/</code>.</li></ul>
<p>מה קורה כשהתהליך נוגע בקובץ? קריאה היא פשוטה: הוא מקבל את הקובץ מהשכבה הגבוהה ביותר שיש בה אותו. כתיבה לקובץ שהגיע מה-image יקרה יותר. קודם מעתיקים את כל הקובץ ל-upperdir, ורק אז משנים אותו. לזה קוראים <strong>copy-up</strong>, והמשמעות היא שהוספת שורה אחת לקובץ של 2 GB מעתיקה 2 GB. מחיקה לא מסירה כלום מה-image. סימן שנקרא "whiteout" ב-upperdir פשוט מסתיר את הקובץ שמתחת.</p>
<p>אפשר לראות את התיקיות האמיתיות של הקונטיינר <code>sleepy</code> שלנו:</p>
<pre>$ docker inspect -f '{{json .GraphDriver.Data}}' sleepy
{"LowerDir":"/var/lib/docker/overlay2/9c1.../diff:...",
 "UpperDir":"/var/lib/docker/overlay2/4fa.../diff",
 "MergedDir":"/var/lib/docker/overlay2/4fa.../merged"}</pre>
<p>אלה תיקיות רגילות על ה-host. (זה ה-storage driver הקלאסי, <code>overlay2</code>. התקנות חדשות של Docker Engine מגרסה 29 שומרות את ה-images ב-containerd, ולכן הנתיבים שם נראים אחרת, אבל הרעיון זהה.) המחיר של copy-up הוא גם הסיבה שכתיבות כבדות, כמו של DB, שייכות ל-volumes, שעוקפים את overlayfs לגמרי.</p>
<blockquote>💡 מהשטח: הנוסחה של קונטיינר היא <strong>namespaces + cgroups + root ב-overlayfs + (seccomp, capabilities, AppArmor/SELinux)</strong>. מה שבסוגריים הוא שכבת האבטחה, ועליה השיעור הבא.</blockquote>
<p>עכשיו המסך של <code>top</code> מההתחלה ברור. ה-host רואה את האפליקציה שלך כי היא תהליך של ה-host. האפליקציה לא רואה את ה-host, כי ה-namespaces מראים לה עולם קטן יותר. מכאן מגיע גם טריק לדיבוג: עם <code>nsenter</code> אפשר להיכנס רק ל-network namespace של קונטיינר ולהשתמש בכלים של ה-host, גם כשאין shell ב-image. הפקודה מחכה לך בחלק ה-hands-on בהמשך.</p>
<p>אם תזכור משפט אחד, שיהיה זה: namespaces הם מה שהוא רואה, cgroups הם מה שהוא צורך, ו-overlay הוא מה שהוא עומד עליו. מכאן המשך אל <a href="#/lesson/container-security">אבטחת קונטיינרים</a> כדי לראות כמה הקירות האלה באמת חזקים, או אל <a href="#/lesson/k8s-resources">requests ו-limits ב-Kubernetes</a> כדי להפעיל את המספרים של cgroups בעבודה.</p>`
      }
    }
  ],


  diagram: `                  HOST KERNEL (one, shared)
  +-----------------------------------------------------------+
  |  process 48211 "sleep 9999"                               |
  |   namespaces: pid(=1 inside) net mnt uts ipc user cgroup  |  -> what it SEES
  |   cgroup:     memory.max=256M  cpu.max=50000 100000       |  -> what it USES
  |   root fs:    overlayfs                                   |  -> what it STANDS ON
  |               merged  = upper (rw, container) + lower (ro, image layers)
  +-----------------------------------------------------------+`,
  handsOn: [
    { cmd: "docker run -d --name sleepy alpine sleep 9999 && docker inspect -f '{{.State.Pid}}' sleepy", what: { en: "Get the container's real PID on the host.", he: "לקבל את ה-PID האמיתי של הקונטיינר על ה-host." } },
    { cmd: "sudo ls -l /proc/$(docker inspect -f '{{.State.Pid}}' sleepy)/ns", what: { en: "See the namespace handles of the container process; compare with /proc/self/ns.", he: "לראות את ה-namespaces של תהליך הקונטיינר; להשוות ל-/proc/self/ns." } },
    { cmd: "sudo nsenter -t $(docker inspect -f '{{.State.Pid}}' sleepy) -n ip addr", what: { en: "Enter only the container's network namespace with a host tool — debugging without a shell in the image.", he: "להיכנס רק ל-network namespace של הקונטיינר עם כלי מה-host — דיבוג בלי shell ב-image." } },
    { cmd: "docker run --rm --memory 64m --cpus 0.25 alpine sh -c 'cat /sys/fs/cgroup/memory.max /sys/fs/cgroup/cpu.max'", what: { en: "Read your own cgroup limits from inside a container (cgroup v2).", he: "לקרוא את ה-cgroup limits מתוך הקונטיינר עצמו (cgroup v2)." } },
    { cmd: "sudo unshare --pid --fork --mount-proc --uts bash -c 'hostname box; hostname; ps'", what: { en: "Build a mini-container by hand: new PID + UTS namespaces, no Docker.", he: "לבנות מיני-קונטיינר ביד: PID ו-UTS namespaces חדשים, בלי Docker." } }
  ],
  mnemonic: {
    en: "\"Namespaces = what you SEE, cgroups = what you USE, overlay = what you STAND on.\" Namespaces: \"PNMUIU\" — Please Never Mount Unknown IPC Users (pid, net, mnt, uts, ipc, user).",
    he: "\"Namespaces = מה רואים, cgroups = במה משתמשים, overlay = על מה עומדים.\" ושישת ה-namespaces באנגלית: \"Please Never Mount Unknown IPC Users\" — pid, net, mnt, uts, ipc, user."
  },
  pitfalls: [
    { en: "Believing containers are lightweight VMs with their own kernel — leads to wrong security and kernel-tuning assumptions (sysctls are often host-wide).", he: "להאמין שקונטיינרים הם VMs קלים עם kernel משלהם — מוביל להנחות שגויות על אבטחה ועל כיוונון kernel (הרבה sysctls הם ברמת ה-host)." },
    { en: "Heavy writes into the container filesystem (databases, big logs): copy-up and overlay overhead. Use volumes.", he: "כתיבות כבדות ל-filesystem של הקונטיינר (דאטאבייסים, לוגים גדולים): copy-up ו-overhead של overlay. משתמשים ב-volumes." },
    { en: "Sizing thread pools or heap from host-wide /proc values inside a cgroup-limited container — instant OOM or throttling.", he: "לקבוע גודל thread pool או heap לפי ערכי /proc של כל ה-host בתוך קונטיינר מוגבל ב-cgroup — OOM או throttling מיידי." }
  ],
  interview: [
    {
      q: { en: "What is a container, at the Linux level?", he: "מה זה קונטיינר, ברמת Linux?" },
      a: { en: "A normal process (or group) started with its own namespaces (pid, net, mnt, uts, ipc, user, cgroup) for isolation of what it sees, placed in a cgroup that limits CPU, memory, PIDs and IO, with an overlayfs root filesystem built from image layers, plus security filters like seccomp and dropped capabilities.", he: "תהליך רגיל (או קבוצה) שמופעל עם namespaces משלו (pid, net, mnt, uts, ipc, user, cgroup) לבידוד של מה שהוא רואה, בתוך cgroup שמגביל CPU, זיכרון, PIDs ו-IO, עם root filesystem ב-overlayfs שנבנה משכבות ה-image, ועוד מסנני אבטחה כמו seccomp ו-capabilities מוסרות." }
    },
    {
      q: { en: "How do containers in the same Kubernetes Pod talk over localhost?", he: "איך קונטיינרים באותו Pod ב-Kubernetes מדברים על localhost?" },
      a: { en: "They share a single network namespace (created by the pause/sandbox container), so they have the same interfaces, IP and loopback. They must use different ports. Their filesystems (mnt namespaces) remain separate unless they share volumes.", he: "הם חולקים network namespace אחד (שנוצר ע\"י קונטיינר ה-pause/sandbox), אז יש להם אותם interfaces, אותו IP ואותו loopback. הם חייבים להשתמש בפורטים שונים. ה-filesystems שלהם (mnt namespaces) נשארים נפרדים אלא אם הם חולקים volumes." }
    }
  ],
  quiz: [
    {
      q: { en: "Which kernel feature limits how much memory a container can use?", he: "איזה פיצ'ר של ה-kernel מגביל כמה זיכרון קונטיינר יכול לצרוך?" },
      options: [
        { en: "The mnt namespace", he: "ה-mnt namespace" },
        { en: "OverlayFS", he: "OverlayFS" },
        { en: "seccomp", he: "seccomp" },
        { en: "cgroups (memory.max)", he: "cgroups (memory.max)" }
      ],
      answer: 3,
      explain: { en: "Namespaces control visibility, cgroups control consumption. memory.max is the cgroup v2 hard limit.", he: "Namespaces שולטים בנראות, cgroups שולטים בצריכה. memory.max הוא ה-limit הקשיח ב-cgroup v2." }
    },
    {
      q: { en: "Two containers in one Pod reach each other on localhost because they share which namespace?", he: "שני קונטיינרים באותו Pod מגיעים אחד לשני ב-localhost כי הם חולקים איזה namespace?" },
      options: [
        { en: "pid", he: "pid" },
        { en: "net", he: "net" },
        { en: "mnt", he: "mnt" },
        { en: "uts", he: "uts" }
      ],
      answer: 1,
      explain: { en: "A shared net namespace means a shared IP, interfaces and loopback. pid sharing is optional; mnt stays separate.", he: "net namespace משותף אומר IP, interfaces ו-loopback משותפים. שיתוף pid הוא אופציונלי; mnt נשאר נפרד." }
    },
    {
      q: { en: "A container appends 10 MB to a 3 GB file that came from the image. What happens on overlayfs?", he: "קונטיינר מוסיף 10 MB לקובץ של 3 GB שהגיע מה-image. מה קורה ב-overlayfs?" },
      options: [
        { en: "Only 10 MB is written to the upper layer", he: "רק 10 MB נכתבים לשכבה העליונה" },
        { en: "The image layer is modified in place", he: "שכבת ה-image משתנה במקום" },
        { en: "The whole 3 GB file is copied up to the writable layer, then modified", he: "כל הקובץ של 3 GB מועתק לשכבה הכתיבה, ואז משתנה" },
        { en: "The write fails, image files are read-only", he: "הכתיבה נכשלת, קבצי image הם לקריאה בלבד" }
      ],
      answer: 2,
      explain: { en: "Copy-up works at file granularity. That's why write-heavy data belongs in volumes.", he: "Copy-up עובד ברמת קובץ שלם. בגלל זה דאטה עם הרבה כתיבות שייך ל-volumes." }
    }
  ],
  playground: "resources",
  related: ["cpu", "memory", "processes-linux", "container-security", "k8s-resources", "k8s-pods"]
});

/* ============================== SECURITY ============================== */
INFRA.lessons.push({
  id: "container-security",
  track: "containers",
  order: 6,
  icon: "🛡️",
  level: 2,
  minutes: 14,
  title: { en: "Container security: images, users & secrets", he: "אבטחת קונטיינרים: images, users ו-secrets" },
  tldr: {
    en: "Pin images by digest, scan them, ship minimal bases, run as non-root on a read-only filesystem with dropped capabilities, and keep secrets out of images — every layer is readable by anyone who can pull it.",
    he: "נועצים images לפי digest, סורקים אותם, שולחים base מינימלי, מריצים כ-non-root על filesystem לקריאה בלבד עם capabilities מוסרות, ומחזיקים secrets מחוץ ל-images — כל שכבה קריאה לכל מי שיכול לעשות pull."
  },
  analogy: {
    en: "An image is a sealed package you'll install in your house. A tag is the label on the box ('v1.4') — anyone with a marker can relabel a different box. A digest is the box's DNA test. Scanning is the X-ray at the airport. Running as root is handing the delivery guy your master key. A read-only filesystem is gluing the furniture to the floor so nobody can rearrange it. And a secret in an image is taping your house key to the outside of the package.",
    he: "Image זו חבילה סגורה שאתה עומד להתקין בבית. Tag זו התווית על הקופסה ('v1.4') — כל מי שיש לו טוש יכול להדביק אותה על קופסה אחרת. Digest זו בדיקת DNA של הקופסה. סריקה זה מכונת השיקוף בשדה התעופה. להריץ כ-root זה לתת לשליח את המפתח הראשי של הבית. filesystem לקריאה בלבד זה להדביק את הרהיטים לרצפה כדי שאף אחד לא יזיז אותם. ו-secret בתוך image זה להדביק את מפתח הבית מבחוץ על החבילה."
  },
  intro: {
    en: `<p>A developer needed a private package during the build, so they copied a token file into the image, installed the package, and deleted the file in the next line. The Dockerfile passed code review. The final container really doesn't contain the file. Weeks later the security team writes: "Your token is in the image. It took us a minute to read it."</p>
<p>Nobody here was careless. They thought of an image as a folder in which deleted means deleted. An image is closer to a parcel that keeps every version of its contents, and that anyone with access can open.</p>
<p>In this lesson we'll follow an image from the registry to a running container and ask four questions on the way. Is it really the image you tested? What's inside it? What could an attacker do from there? And where do the secrets go? You'll leave with settings that you can copy into your own project.</p>`,
    he: `<p>מפתח היה צריך חבילה פרטית בזמן ה-build, אז הוא העתיק קובץ עם token לתוך ה-image, התקין את החבילה, ומחק את הקובץ בשורה הבאה. ה-Dockerfile עבר code review. בקונטיינר הסופי הקובץ באמת לא נמצא. כמה שבועות אחר כך צוות האבטחה כותב: "ה-token שלכם נמצא ב-image. לקח לנו דקה לקרוא אותו."</p>
<p>אף אחד כאן לא התרשל. הם חשבו על image כעל תיקייה, שבה מחוק זה מחוק. אבל image דומה יותר לחבילה ששומרת כל גרסה של התוכן שלה, וכל מי שיש לו גישה יכול לפתוח אותה.</p>
<p>בשיעור הזה נלווה image מה-registry ועד לקונטיינר רץ, ונשאל בדרך ארבע שאלות. האם זה באמת ה-image שבדקת? מה יש בפנים? מה תוקף יכול לעשות משם? ולאן הולכים ה-secrets? תצא מכאן עם הגדרות שאפשר להעתיק לפרויקט שלך.</p>`
  },
  sections: [
    {
      h: { en: "Is this really the image you tested?", he: "זה באמת ה-image שבדקת?" },
      body: {
        en: `<p>Images are stored in a <strong>registry</strong>: Docker Hub, GitHub Container Registry (ghcr.io), AWS ECR, Google Artifact Registry, Azure ACR or Harbor. Keep your own images in a private one. For public images, consider a pull-through cache, because Docker Hub limits the rate of anonymous pulls.</p>
<p>When you ask for <code>nginx:1.27</code> or <code>api:latest</code>, you're using a <strong>tag</strong>, and a tag is a <strong>pointer that can move</strong>. Tomorrow the publisher can point the same name at a different image, and you'd never know. A <strong>digest</strong>, such as <code>nginx@sha256:4c0f...</code>, is the SHA-256 of the image's manifest. It's calculated from the content, so it's <strong>immutable</strong>: the same digest means the same image, byte for byte.</p>
<p>You don't have to choose between the two. Docker prints the digest when you pull, and you can write both:</p>
<pre>$ docker pull nginx:1.27
Digest: sha256:4c0fdaa8b6341bfdeca5f18f7837462c80cff90527ee35ef185571e1c327beac
# pin in production manifests:
image: nginx:1.27@sha256:4c0fdaa8b6341bfd...   # tag for humans, digest for machines</pre>
<p>People read the tag, and machines obey the digest. If somebody moves the tag, your deployment isn't affected.</p>
<p>For images that you build yourself, let CI tag them with something unique that you can trace, such as the git SHA (<code>api:3f9a2c1</code>), and never deploy <code>latest</code>. In ECR and ACR you can also switch on <strong>tag immutability</strong>, so that an existing tag can't be overwritten.</p>
<blockquote>⚠️ Production tip: in Kubernetes, "latest" also changes the default to <code>imagePullPolicy: Always</code>, and makes rollbacks meaningless. You can't roll back to a tag that now points to the broken image.</blockquote>
<p>So we know that it's the same image. That says nothing about whether it's a good one.</p>`,
        he: `<p>את ה-images שומרים ב-<strong>registry</strong>: Docker Hub, GitHub Container Registry (ghcr.io), AWS ECR, Google Artifact Registry, Azure ACR או Harbor. את ה-images שלך החזק ב-registry פרטי. בשביל images ציבוריים שקול pull-through cache, כי Docker Hub מגביל את הקצב של pulls אנונימיים.</p>
<p>כשאתה מבקש <code>nginx:1.27</code> או <code>api:latest</code>, אתה משתמש ב-<strong>tag</strong>, ו-tag הוא <strong>מצביע שאפשר להזיז</strong>. מחר המפרסם יכול להפנות את אותו שם ל-image אחר, ולא תדע על זה. <strong>digest</strong>, כמו <code>nginx@sha256:4c0f...</code>, הוא ה-SHA-256 של ה-manifest של ה-image. הוא מחושב מהתוכן, ולכן הוא <strong>בלתי משתנה</strong>: אותו digest אומר אותו image, עד הבייט האחרון.</p>
<p>לא חייבים לבחור בין השניים. Docker מדפיס את ה-digest בזמן pull, ואפשר לכתוב את שניהם:</p>
<pre>$ docker pull nginx:1.27
Digest: sha256:4c0fdaa8b6341bfdeca5f18f7837462c80cff90527ee35ef185571e1c327beac
# pin in production manifests:
image: nginx:1.27@sha256:4c0fdaa8b6341bfd...   # tag for humans, digest for machines</pre>
<p>אנשים קוראים את ה-tag, ומכונות מצייתות ל-digest. אם מישהו מזיז את ה-tag, ה-deployment שלך לא מושפע.</p>
<p>ל-images שאתה בונה בעצמך, תן ל-CI לתייג במשהו ייחודי שאפשר לעקוב אחריו, כמו ה-git SHA (<code>api:3f9a2c1</code>), ואף פעם אל תעשה deploy ל-<code>latest</code>. ב-ECR וב-ACR אפשר גם להפעיל <strong>tag immutability</strong>, כדי שאי אפשר יהיה לדרוס tag קיים.</p>
<blockquote>⚠️ טיפ לפרודקשן: ב-Kubernetes, "latest" גם משנה את ברירת המחדל ל-<code>imagePullPolicy: Always</code>, והופך rollbacks לחסרי משמעות. אי אפשר לחזור ל-tag שעכשיו מצביע על ה-image השבור.</blockquote>
<p>אז אנחנו יודעים שזה אותו image. זה לא אומר כלום על השאלה אם הוא טוב.</p>`
      }
    },
    {
      h: { en: "What's inside, and do you need it?", he: "מה יש בפנים, והאם צריך את זה?" },
      body: {
        en: `<p>Every package in an image is code that may turn out to be vulnerable, and most of these packages you never chose. They came with the base image. An <strong>image scanner</strong> (Trivy, Grype, Docker Scout, Snyk, or the one built into ECR and ACR) lists the OS packages and the dependencies of your language, and compares them with databases of known vulnerabilities, called CVEs:</p>
<pre>$ trivy image --severity HIGH,CRITICAL myorg/api:3f9a2c1
myorg/api:3f9a2c1 (debian 12.7)
Total: 3 (HIGH: 2, CRITICAL: 1)
| openssl | CVE-2024-XXXX | CRITICAL | 3.0.14-1 | 3.0.15-1 |</pre>
<p>Read the last line from left to right: the package, the vulnerability, how severe it is, the version you have, and the version that fixes it. A finding with a fixed version is one that you can act on today.</p>
<p>So run a scan in CI, and fail the build on CRITICAL findings that have a fix. Scan old images again on a schedule too, because new CVEs are discovered in code that hasn't changed. It also helps to generate an <strong>SBOM</strong>, a list of everything in the image, with <code>syft</code> or <code>docker buildx --sbom</code>. When the next log4shell arrives, you'll answer "are we affected?" in minutes.</p>
<p>Still, the best fix is to have fewer packages. A full <code>node:24</code> image may report hundreds of CVEs, <code>node:24-slim</code> a few dozen, and a <strong>distroless</strong> image, which has no shell, no package manager and no coreutils, only a handful. There's a bonus: an attacker who manages to run code there finds no <code>curl</code>, <code>sh</code> or <code>apt</code> to work with.</p>
<blockquote>💡 Real world: distroless images from Chainguard or Google, together with a weekly rebuild from patched bases, will cut the noise of your scanner by an order of magnitude.</blockquote>
<p>Even so, assume that one day someone will get in. What will they be able to do?</p>`,
        he: `<p>כל חבילה ב-image היא קוד שעלול להתגלות כפגיע, ואת רוב החבילות האלה מעולם לא בחרת. הן הגיעו עם ה-base image. <strong>סורק images</strong> (Trivy, Grype, Docker Scout, Snyk, או הסורק המובנה של ECR ו-ACR) מונה את החבילות של מערכת ההפעלה ואת התלויות של השפה שלך, ומשווה אותן למאגרים של פגיעויות ידועות, שנקראות CVEs:</p>
<pre>$ trivy image --severity HIGH,CRITICAL myorg/api:3f9a2c1
myorg/api:3f9a2c1 (debian 12.7)
Total: 3 (HIGH: 2, CRITICAL: 1)
| openssl | CVE-2024-XXXX | CRITICAL | 3.0.14-1 | 3.0.15-1 |</pre>
<p>קרא את השורה האחרונה משמאל לימין: החבילה, הפגיעות, כמה היא חמורה, הגרסה שיש לך, והגרסה שמתקנת אותה. ממצא שיש לו גרסה מתוקנת הוא ממצא שאפשר לטפל בו היום.</p>
<p>לכן מריצים סריקה ב-CI, ומכשילים את ה-build על ממצאי CRITICAL שיש להם תיקון. סורקים שוב באופן קבוע גם images ישנים, כי CVEs חדשים מתגלים בקוד שלא השתנה. כדאי גם לייצר <strong>SBOM</strong>, רשימה של כל מה שיש ב-image, עם <code>syft</code> או <code>docker buildx --sbom</code>. כשיגיע ה-log4shell הבא, תענה על "אנחנו מושפעים?" תוך דקות.</p>
<p>ועדיין, התיקון הכי טוב הוא שיהיו פחות חבילות. image מלא של <code>node:24</code> יכול להראות מאות CVEs, <code>node:24-slim</code> כמה עשרות, ו-image מסוג <strong>distroless</strong>, שאין בו shell, מנהל חבילות או coreutils, רק קומץ. יש גם בונוס: תוקף שהצליח להריץ שם קוד לא מוצא <code>curl</code>, <code>sh</code> או <code>apt</code> לעבוד איתם.</p>
<blockquote>💡 מהשטח: images מסוג distroless של Chainguard או Google, יחד עם build מחדש כל שבוע מ-base מעודכן, יורידו את הרעש מהסורק בסדר גודל.</blockquote>
<p>ובכל זאת, תניח שיום אחד מישהו ייכנס. מה הוא יוכל לעשות?</p>`
      }
    },
    {
      h: { en: "If someone gets in, how far can they go?", he: "אם מישהו נכנס, כמה רחוק הוא יגיע?" },
      body: {
        en: `<p>By default a container runs as <strong>root (UID 0)</strong>. For the kernel, it's the same UID 0 as root on the host, only fenced in by namespaces and capabilities. If an attacker escapes from a container as root, the game is over. If they escape as UID 10001, you have a much smaller problem.</p>
<p>So we take power away in two places. In the image we create a regular user, and at runtime we <em>also</em> enforce it, in case somebody forgets. The second half of this sample is a block that you can copy into a Pod spec:</p>
<pre># Dockerfile
RUN useradd --uid 10001 --no-create-home app
USER 10001

# Kubernetes Pod spec
securityContext:
  runAsNonRoot: true
  runAsUser: 10001
  readOnlyRootFilesystem: true
  allowPrivilegeEscalation: false
  capabilities:
    drop: ["ALL"]
  seccompProfile:
    type: RuntimeDefault</pre>
<p>Each line closes one door. <strong>A read-only root filesystem</strong> means that an attacker can't drop a binary or change your code. If the app needs scratch space, mount an <code>emptyDir</code>, or in Docker <code>--tmpfs /tmp</code>.</p>
<p><strong>Dropping all capabilities</strong> goes one step further. Linux splits the power of root into ~40 separate capabilities, such as NET_ADMIN and SYS_ADMIN. Most apps need none of them. Drop them all, and add back only what's missing, for example <code>NET_BIND_SERVICE</code> in order to listen on port 80. Or simply listen on 8080, and you won't need that one either.</p>
<blockquote>⚠️ Production tip: <code>--privileged</code>, or mounting <code>/var/run/docker.sock</code> into a container, each equal <strong>root on the host</strong>. Treat them as if you were handing out root SSH keys.</blockquote>
<p>We've limited what an intruder can do. One thing would still make their day: a password lying around.</p>`,
        he: `<p>כברירת מחדל קונטיינר רץ כ-<strong>root (UID 0)</strong>. מבחינת ה-kernel זה אותו UID 0 כמו root של ה-host, רק מגודר בעזרת namespaces ו-capabilities. אם תוקף בורח מהקונטיינר כ-root, המשחק נגמר. אם הוא בורח כ-UID 10001, הבעיה שלך הרבה יותר קטנה.</p>
<p>לכן לוקחים כוח בשני מקומות. ב-image יוצרים משתמש רגיל, ובזמן ריצה <em>גם</em> אוכפים את זה, למקרה שמישהו ישכח. החצי השני של הדוגמה הוא בלוק שאפשר להעתיק ל-Pod spec:</p>
<pre># Dockerfile
RUN useradd --uid 10001 --no-create-home app
USER 10001

# Kubernetes Pod spec
securityContext:
  runAsNonRoot: true
  runAsUser: 10001
  readOnlyRootFilesystem: true
  allowPrivilegeEscalation: false
  capabilities:
    drop: ["ALL"]
  seccompProfile:
    type: RuntimeDefault</pre>
<p>כל שורה סוגרת דלת אחת. <strong>Root filesystem לקריאה בלבד</strong> אומר שתוקף לא יכול להוריד לשם binary או לשנות את הקוד שלך. אם האפליקציה צריכה מקום עבודה זמני, עושים mount ל-<code>emptyDir</code>, או ב-Docker <code>--tmpfs /tmp</code>.</p>
<p><strong>הורדת כל ה-capabilities</strong> הולכת צעד נוסף. Linux מפצל את הכוח של root ל-~40 capabilities נפרדות, כמו NET_ADMIN ו-SYS_ADMIN. רוב האפליקציות לא צריכות אף אחת מהן. מורידים את כולן ומחזירים רק מה שחסר, למשל <code>NET_BIND_SERVICE</code> כדי להאזין על פורט 80. או פשוט מאזינים על 8080, ואז גם היא לא נחוצה.</p>
<blockquote>⚠️ טיפ לפרודקשן: <code>--privileged</code>, או mount של <code>/var/run/docker.sock</code> לתוך קונטיינר, כל אחד מהם שווה <strong>root על ה-host</strong>. התייחס אליהם כאילו אתה מחלק מפתחות SSH של root.</blockquote>
<p>הגבלנו את מה שפולש יכול לעשות. דבר אחד עדיין יעשה לו את היום: סיסמה שמתגלגלת בשטח.</p>`
      }
    },
    {
      h: { en: "The token that was \"deleted\"", he: "ה-token ש\"נמחק\"" },
      body: {
        en: `<p>Now we can explain the message from the security team. An image is a stack of layers, and anyone who can pull it can read <strong>every layer</strong>. <code>docker history --no-trunc</code> shows the values of <code>ENV</code> and <code>ARG</code>. <code>docker save</code> writes the image to a tar file, and unpacking that shows every file, including one you "deleted" in a later layer. The delete only hid it.</p>
<p>So a secret must never enter a layer in the first place. That rules out <code>COPY .env</code>, <code>ENV API_KEY=...</code>, and <code>ARG NPM_TOKEN</code> used in a regular <code>RUN</code>. What do you do instead? It depends on when you need the secret:</p>
<ul><li><strong>During the build</strong>, for example for a private npm or pip registry, use a BuildKit secret mount. In the Dockerfile write <code>RUN --mount=type=secret,id=npmrc,target=/root/.npmrc npm ci</code>, and build with <code>docker build --secret id=npmrc,src=$HOME/.npmrc .</code>. The secret exists only while that <code>RUN</code> is running, and is never written to a layer.</li>
<li><strong>At runtime</strong>, inject it as an environment variable or as a mounted file from a Kubernetes Secret. Ideally that Secret is synced from a real secret manager (Vault, AWS Secrets Manager, Azure Key Vault) using External Secrets or a CSI driver.</li></ul>
<p>Between the two runtime options, prefer files. Environment variables tend to leak into crash dumps, <code>/proc/PID/environ</code> and debug endpoints.</p>
<p>One last lock belongs on the registry itself. Sign the images you ship with <strong>cosign</strong> (from the Sigstore project), and let the cluster admit only signed images from your registry. Then a stolen registry password isn't enough to sneak in a malicious image.</p>
<blockquote>💡 Real world: secret scanners regularly find live AWS keys in public images on Docker Hub. Assume that any image may one day become public, and build accordingly.</blockquote>
<p>With the secret mount, the developer from our story would have installed the same package with the same token, and the security team would have found nothing. That's the pattern of this whole lesson: pin by digest, scan in CI, keep the image small, drop root and capabilities, and keep secrets outside.</p>
<p>To make images smaller, return to <a href="#/lesson/docker-images">multi-stage builds</a>. To understand the walls that an attacker has to break, read <a href="#/lesson/container-internals">container internals</a>.</p>`,
        he: `<p>עכשיו אפשר להסביר את ההודעה מצוות האבטחה. image הוא ערימה של שכבות, וכל מי שיכול לעשות לו pull יכול לקרוא <strong>כל שכבה</strong>. הפקודה <code>docker history --no-trunc</code> מראה את הערכים של <code>ENV</code> ושל <code>ARG</code>. הפקודה <code>docker save</code> כותבת את ה-image לקובץ tar, ומי שפותח אותו רואה כל קובץ, כולל קובץ ש"מחקת" בשכבה מאוחרת יותר. המחיקה רק הסתירה אותו.</p>
<p>לכן secret לא צריך להיכנס לשכבה מלכתחילה. זה פוסל את <code>COPY .env</code>, את <code>ENV API_KEY=...</code>, ואת <code>ARG NPM_TOKEN</code> שמשמש ב-<code>RUN</code> רגיל. אז מה עושים במקום? תלוי מתי צריך את ה-secret:</p>
<ul><li><strong>בזמן ה-build</strong>, למשל בשביל registry פרטי של npm או pip, משתמשים ב-secret mount של BuildKit. ב-Dockerfile כותבים <code>RUN --mount=type=secret,id=npmrc,target=/root/.npmrc npm ci</code>, ובונים עם <code>docker build --secret id=npmrc,src=$HOME/.npmrc .</code>. ה-secret קיים רק בזמן שה-<code>RUN</code> הזה רץ, ואף פעם לא נכתב לשכבה.</li>
<li><strong>בזמן ריצה</strong>, מזריקים אותו כמשתנה סביבה או כקובץ ממופה מתוך Kubernetes Secret. עדיף שה-Secret הזה יסונכרן מ-secret manager אמיתי (Vault, AWS Secrets Manager, Azure Key Vault), בעזרת External Secrets או CSI driver.</li></ul>
<p>מבין שתי האפשרויות של זמן ריצה, עדיף קבצים. משתני סביבה נוטים לדלוף ל-crash dumps, ל-<code>/proc/PID/environ</code> ול-debug endpoints.</p>
<p>מנעול אחרון שייך ל-registry עצמו. חותמים על ה-images ששולחים עם <strong>cosign</strong> (מפרויקט Sigstore), ומגדירים שה-cluster יקבל רק images חתומים מה-registry שלך. כך סיסמה גנובה ל-registry לא מספיקה כדי להשחיל image זדוני.</p>
<blockquote>💡 מהשטח: סורקי secrets מוצאים באופן קבוע מפתחות AWS פעילים ב-images ציבוריים ב-Docker Hub. תניח שכל image עלול יום אחד להיות ציבורי, ותבנה בהתאם.</blockquote>
<p>עם secret mount, המפתח מהסיפור שלנו היה מתקין את אותה חבילה עם אותו token, וצוות האבטחה לא היה מוצא כלום. זה הדפוס של כל השיעור: נועצים לפי digest, סורקים ב-CI, שומרים על image קטן, מורידים root ו-capabilities, ומשאירים secrets בחוץ.</p>
<p>כדי להקטין את ה-images, חזור אל <a href="#/lesson/docker-images">multi-stage builds</a>. כדי להבין את הקירות שתוקף צריך לשבור, קרא את השיעור <a href="#/lesson/container-internals">מאחורי הקלעים של קונטיינרים</a>.</p>`
      }
    }
  ],


  diagram: `  build -----------> scan ---------> sign -----------> registry ---------> admit ----------> run
  multi-stage        trivy/grype     cosign             private,           policy:            non-root, ro rootfs,
  minimal base       SBOM            digest             tag-immutable      signed + digest    drop ALL caps, seccomp,
  no secrets in      fail on CRIT                                                             secrets from vault
  layers`,
  handsOn: [
    { cmd: "docker buildx imagetools inspect nginx:1.27", what: { en: "See the digest(s) behind a tag (one per architecture).", he: "לראות את ה-digest(s) שמאחורי tag (אחד לכל ארכיטקטורה)." } },
    { cmd: "docker run --rm aquasec/trivy:latest image --severity HIGH,CRITICAL python:3.12", what: { en: "Scan a public image for high and critical CVEs; then compare with python:3.12-slim.", he: "לסרוק image ציבורי ל-CVEs ברמת HIGH ו-CRITICAL; ואז להשוות ל-python:3.12-slim." } },
    { cmd: "docker run --rm --user 10001 --read-only --tmpfs /tmp --cap-drop ALL --security-opt no-new-privileges alpine sh -c 'id; touch /x || echo read-only works'", what: { en: "Run a hardened container: non-root, read-only rootfs, no capabilities.", he: "להריץ קונטיינר מוקשח: non-root, rootfs לקריאה בלבד, בלי capabilities." } },
    { cmd: "docker history --no-trunc myorg/api:dev | grep -i -E 'key|token|secret|password'", what: { en: "Hunt for secrets leaked into image metadata/layers.", he: "לחפש secrets שדלפו ל-metadata או לשכבות של ה-image." } }
  ],
  mnemonic: {
    en: "\"PIN, SCAN, SHRINK, DROP, HIDE\": pin by digest, scan in CI, shrink the base, drop root & capabilities, hide secrets outside the image.",
    he: "\"נעץ, סרוק, כווץ, הורד, הסתר\": נועצים digest, סורקים ב-CI, מכווצים את ה-base, מורידים root ו-capabilities, מסתירים secrets מחוץ ל-image."
  },
  pitfalls: [
    { en: "Deploying ':latest' — not reproducible, rollbacks break, and you can't tell what's actually running.", he: "לעשות deploy ל-':latest' — לא ניתן לשחזור, rollbacks נשברים, ואי אפשר לדעת מה באמת רץ." },
    { en: "ENV or ARG with secrets in the Dockerfile — visible to anyone with docker history.", he: "ENV או ARG עם secrets ב-Dockerfile — גלוי לכל מי שמריץ docker history." },
    { en: "Running as root 'because the app needs to write files'. Make the needed paths writable for a non-root UID or mount a volume/tmpfs.", he: "לרוץ כ-root 'כי האפליקציה צריכה לכתוב קבצים'. נותנים הרשאות כתיבה לנתיבים הנדרשים ל-UID שאינו root או עושים mount ל-volume/tmpfs." },
    { en: "Mounting docker.sock into CI or monitoring containers — that's full root on the host if the container is compromised.", he: "לעשות mount ל-docker.sock בקונטיינרים של CI או ניטור — זה root מלא על ה-host אם הקונטיינר נפרץ." }
  ],
  interview: [
    {
      q: { en: "Tag vs digest — which do you deploy and why?", he: "Tag או digest — מה פורסים ולמה?" },
      a: { en: "A tag is a mutable pointer, a digest is the immutable content hash. For production, deploy by digest (or an immutable, unique tag like the git SHA with registry tag immutability) so what you tested is exactly what runs, rollbacks are deterministic, and nobody can swap the image under the same name.", he: "Tag הוא מצביע שאפשר להזיז, digest הוא hash בלתי משתנה של התוכן. בפרודקשן פורסים לפי digest (או tag ייחודי ובלתי משתנה כמו ה-git SHA, עם tag immutability ב-registry) — כדי שמה שנבדק הוא בדיוק מה שרץ, rollbacks יהיו דטרמיניסטיים, ואף אחד לא יוכל להחליף את ה-image תחת אותו שם." }
    },
    {
      q: { en: "How would you harden a container running in Kubernetes?", he: "איך תקשיח קונטיינר שרץ ב-Kubernetes?" },
      a: { en: "Minimal/distroless base, scanned in CI, signed and pulled by digest. securityContext: runAsNonRoot, readOnlyRootFilesystem, allowPrivilegeEscalation false, drop ALL capabilities, seccomp RuntimeDefault. Resource limits. Secrets mounted from a secret manager, not baked in. NetworkPolicies to restrict traffic, and admission policies (Pod Security Standards 'restricted', Kyverno/Gatekeeper) to enforce it all.", he: "Base מינימלי/distroless, סרוק ב-CI, חתום ונמשך לפי digest. securityContext: runAsNonRoot, readOnlyRootFilesystem, allowPrivilegeEscalation false, הורדת כל ה-capabilities, seccomp RuntimeDefault. Resource limits. Secrets שממופים מ-secret manager, לא אפויים פנימה. NetworkPolicies להגבלת traffic, ו-admission policies (Pod Security Standards ברמת restricted, Kyverno/Gatekeeper) כדי לאכוף את כל זה." }
    }
  ],
  quiz: [
    {
      q: { en: "A Dockerfile has 'COPY .env .' then 'RUN rm .env'. Is the secret safe?", he: "ב-Dockerfile יש 'COPY .env .' ואחריו 'RUN rm .env'. ה-secret בטוח?" },
      options: [
        { en: "Yes, the file is deleted before the image is finished", he: "כן, הקובץ נמחק לפני שה-image מסתיים" },
        { en: "Yes, if the image is pushed to a private registry", he: "כן, אם ה-image נדחף ל-registry פרטי" },
        { en: "Only if you build with --no-cache", he: "רק אם בונים עם --no-cache" },
        { en: "No — the COPY layer still contains .env and can be extracted", he: "לא — שכבת ה-COPY עדיין מכילה את .env ואפשר לחלץ אותו" }
      ],
      answer: 3,
      explain: { en: "Layers are immutable; the delete only hides it in a later layer. Use BuildKit secret mounts or runtime injection.", he: "שכבות לא משתנות; המחיקה רק מסתירה את הקובץ בשכבה מאוחרת. משתמשים ב-secret mounts של BuildKit או בהזרקה בזמן ריצה." }
    },
    {
      q: { en: "What does pinning 'image: api@sha256:...' guarantee?", he: "מה נעיצת 'image: api@sha256:...' מבטיחה?" },
      options: [
        { en: "The image has no vulnerabilities", he: "שאין ב-image חולשות" },
        { en: "Exactly the same image content every time it's pulled", he: "בדיוק אותו תוכן image בכל pull" },
        { en: "The image is signed by the publisher", he: "שה-image חתום ע\"י המפרסם" },
        { en: "The image runs as non-root", he: "שה-image רץ כ-non-root" }
      ],
      answer: 1,
      explain: { en: "A digest is a content hash: immutability, not safety. Signing, scanning and runtime settings are separate controls.", he: "Digest הוא hash של התוכן: אי-שינוי, לא בטיחות. חתימה, סריקה והגדרות runtime הם בקרות נפרדות." }
    },
    {
      q: { en: "Which runtime setting is effectively equivalent to giving the container root on the host?", he: "איזו הגדרת runtime שווה בפועל לתת לקונטיינר root על ה-host?" },
      options: [
        { en: "Mounting /var/run/docker.sock into it", he: "לעשות לו mount ל-/var/run/docker.sock" },
        { en: "--read-only", he: "--read-only" },
        { en: "--cap-drop ALL", he: "--cap-drop ALL" },
        { en: "--memory 512m", he: "--memory 512m" }
      ],
      answer: 0,
      explain: { en: "With the Docker socket, the container can start a new privileged container that mounts the host's / — full takeover. The others reduce privilege.", he: "עם ה-socket של Docker, הקונטיינר יכול להרים קונטיינר privileged חדש שעושה mount ל-/ של ה-host — השתלטות מלאה. האחרים מורידים הרשאות." }
    }
  ],
  related: ["docker-images", "container-internals", "vms", "k8s-pods"]
});

/* ============================== GLOSSARY ============================== */
[
  { term: "Container", def: { en: "An isolated Linux process (namespaces + cgroups + overlay root fs) running from an image.", he: "תהליך Linux מבודד (namespaces + cgroups + root fs ב-overlay) שרץ מתוך image." }, lesson: "docker-why" },
  { term: "Image", def: { en: "Read-only, layered filesystem plus metadata used as the template for containers.", he: "Filesystem בשכבות לקריאה בלבד ועוד metadata, שמשמש כתבנית לקונטיינרים." }, lesson: "docker-why" },
  { term: "OCI", def: { en: "Open Container Initiative: standard image and runtime specs, so images run on Docker, containerd, Podman, CRI-O.", he: "Open Container Initiative: תקנים ל-image ול-runtime, כך ש-images רצים על Docker, containerd, Podman, CRI-O." }, lesson: "docker-why" },
  { term: "containerd", def: { en: "Container runtime daemon that manages images and container lifecycle; used directly by Kubernetes via CRI.", he: "Daemon של container runtime שמנהל images ומחזור חיים של קונטיינרים; Kubernetes משתמש בו ישירות דרך CRI." }, lesson: "docker-why" },
  { term: "Dockerfile", def: { en: "Text recipe of instructions (FROM, RUN, COPY, CMD...) to build an image.", he: "מתכון טקסטואלי של הוראות (FROM, RUN, COPY, CMD...) לבניית image." }, lesson: "docker-images" },
  { term: "Layer", def: { en: "A cached, immutable filesystem diff produced by a Dockerfile instruction.", he: "הפרש filesystem בלתי משתנה עם cache, שנוצר ע\"י הוראה ב-Dockerfile." }, lesson: "docker-images" },
  { term: "Multi-stage build", def: { en: "Dockerfile with several FROM stages; only artifacts are copied into the slim final image.", he: "Dockerfile עם כמה שלבי FROM; רק התוצרים מועתקים ל-image הסופי הרזה." }, lesson: "docker-images" },
  { term: ".dockerignore", def: { en: "List of paths excluded from the build context (node_modules, .git, .env).", he: "רשימת נתיבים שלא נשלחים ל-build context (node_modules, .git, .env)." }, lesson: "docker-images" },
  { term: "Distroless", def: { en: "Minimal base images with only the runtime and app, no shell or package manager.", he: "Base images מינימליים עם runtime ואפליקציה בלבד, בלי shell ובלי מנהל חבילות." }, lesson: "docker-images" },
  { term: "Port mapping", def: { en: "-p HOST:CONTAINER forwards a host port into a container's network namespace.", he: "-p HOST:CONTAINER מעביר פורט מה-host לתוך ה-network namespace של הקונטיינר." }, lesson: "docker-run" },
  { term: "Volume", def: { en: "Docker-managed persistent storage that survives container removal.", he: "אחסון קבוע ש-Docker מנהל ושורד מחיקה של הקונטיינר." }, lesson: "docker-run" },
  { term: "Bind mount", def: { en: "Mounting a specific host path into a container; common for dev and config files.", he: "Mount של נתיב ספציפי ב-host לתוך קונטיינר; נפוץ לפיתוח ולקבצי config." }, lesson: "docker-run" },
  { term: "Docker Compose", def: { en: "Tool to define and run multi-container apps on one host from a YAML file.", he: "כלי להגדרה ולהרצה של אפליקציות מרובות קונטיינרים על host אחד מקובץ YAML." }, lesson: "docker-compose" },
  { term: "Healthcheck", def: { en: "Command run periodically to decide whether a container is healthy/ready.", he: "פקודה שרצה מחזורית כדי לקבוע אם קונטיינר בריא/מוכן." }, lesson: "docker-compose" },
  { term: "Namespace", def: { en: "Kernel feature isolating what a process sees: pid, net, mnt, uts, ipc, user, cgroup.", he: "פיצ'ר של ה-kernel שמבודד מה תהליך רואה: pid, net, mnt, uts, ipc, user, cgroup." }, lesson: "container-internals" },
  { term: "cgroup", def: { en: "Kernel control group limiting and accounting CPU, memory, PIDs and IO for processes.", he: "Control group של ה-kernel שמגביל ומודד CPU, זיכרון, PIDs ו-IO לתהליכים." }, lesson: "container-internals" },
  { term: "OverlayFS", def: { en: "Union filesystem stacking read-only image layers under a writable container layer (copy-on-write).", he: "Union filesystem שמערים שכבות image לקריאה בלבד מתחת לשכבת כתיבה של הקונטיינר (copy-on-write)." }, lesson: "container-internals" },
  { term: "Image digest", def: { en: "Immutable sha256 content hash identifying an exact image (name@sha256:...).", he: "Hash sha256 בלתי משתנה של התוכן שמזהה image מדויק (name@sha256:...)." }, lesson: "container-security" },
  { term: "Registry", def: { en: "Server storing and distributing images (Docker Hub, ECR, GHCR, ACR, Harbor).", he: "שרת שמאחסן ומפיץ images (Docker Hub, ECR, GHCR, ACR, Harbor)." }, lesson: "container-security" },
  { term: "Linux capabilities", def: { en: "Root's powers split into units (NET_ADMIN, SYS_ADMIN...); drop ALL and add back only what's needed.", he: "הכוחות של root מפוצלים ליחידות (NET_ADMIN, SYS_ADMIN...); מורידים הכל ומחזירים רק מה שצריך." }, lesson: "container-security" }
].forEach(g => INFRA.glossary.push(Object.assign({ track: "containers" }, g)));
