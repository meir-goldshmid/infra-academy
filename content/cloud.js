window.INFRA = window.INFRA || { lessons: [], glossary: [], scenarios: [] };

/* =========================================================================
   Track: cloud — Cloud models, regions, providers, storage, IaC, CI/CD,
   serverless, IAM & security, FinOps
   ========================================================================= */

window.INFRA.lessons.push({
  id: "cloud-models",
  track: "cloud",
  order: 1,
  icon: "🍕",
  level: 1,
  minutes: 11,
  title: { en: "Cloud Models: IaaS, PaaS, SaaS, FaaS", he: "מודלי ענן: IaaS, PaaS, SaaS, FaaS" },
  tldr: {
    en: "Every cloud model is just a line drawn through the stack: below it the provider owns the problem, above it you do — and that line also decides who gets paged at 3 AM.",
    he: "כל מודל ענן הוא בעצם קו שעובר דרך ה-stack: מתחתיו זו הבעיה של הספק, מעליו זו הבעיה שלך — והקו הזה גם קובע את מי מעירים ב-3 בלילה."
  },
  intro: {
    en: `<p>A security advisory lands in the team channel: a critical hole in OpenSSL, patch immediately. Someone writes, "We're in the cloud, so Amazon handles it, right?" Two people answer at once. One says yes, the other says no, and both can point at a server that proves them right.</p>
<p>They are both right because the company runs several kinds of cloud service, and each kind splits the work differently. In this lesson we'll draw that split as a line through the stack, see who is responsible for what on each side of it, and finish with a rule for choosing where the line should be in your next project.</p>`,
    he: `<p>הודעת אבטחה נוחתת בערוץ של הצוות: חור קריטי ב-OpenSSL, צריך לעדכן מיד. מישהו כותב: "אנחנו בענן, אז אמזון מטפלים בזה, לא?" שניים עונים לו באותו רגע. אחד אומר שכן, השני אומר שלא, וכל אחד מהם יכול להצביע על שרת שמוכיח שהוא צודק.</p>
<p>שניהם צודקים, כי החברה משתמשת בכמה סוגים של שירותי ענן, וכל סוג מחלק את העבודה אחרת. בשיעור הזה נצייר את החלוקה הזו כקו שעובר דרך ה-stack, נראה מי אחראי למה בכל צד שלו, ונסיים בכלל שעוזר לבחור איפה הקו צריך לעבור בפרויקט הבא שלך.</p>`
  },
  analogy: {
    en: "Pizza-as-a-Service. On-prem = you make pizza at home (buy the oven, flour, cheese, clean up). IaaS = take-and-bake: someone gives you the kitchen, you still cook. PaaS = delivery: pizza arrives hot, you provide the table and the drinks. SaaS = dining out: you just eat and complain about the service. FaaS = a single slice from a vending machine — you pay per slice, and the first one is a bit cold (cold start).",
    he: "פיצה כשירות. On-prem = מכינים פיצה בבית (קונים תנור, קמח, גבינה, ושוטפים כלים). IaaS = מקבלים מטבח מצויד, אבל אתה עדיין מבשל. PaaS = משלוח: הפיצה מגיעה חמה, אתה רק שם שולחן ושתייה. SaaS = מסעדה: אתה רק אוכל ומתלונן על השירות. FaaS = משולש פיצה ממכונה אוטומטית — משלמים לפי משולש, והראשון קצת קר (cold start)."
  },
  sections: [
    {
      h: { en: "One stack, one line", he: "ערימה אחת, קו אחד" },
      body: {
        en: `<p>Every application stands on the same pile of layers. From top to bottom: <strong>data → application → runtime → OS → virtualization → servers → storage → network → physical datacenter</strong>. Somebody has to take care of each of them, whether it's you or somebody you pay.</p>
<p>A cloud model is a line drawn through this pile. Below the line, the layers are the provider's job. Above it, they are yours. Moving from one model to the next simply moves the line up:</p>
<table>
<tr><th>Model</th><th>You manage</th><th>Provider manages</th><th>Examples</th></tr>
<tr><td>On-prem</td><td>Everything, including the A/C</td><td>Nothing</td><td>Your own racks</td></tr>
<tr><td>IaaS</td><td>OS, runtime, app, data</td><td>Hardware, hypervisor, network</td><td>EC2, Azure VMs, GCE</td></tr>
<tr><td>PaaS</td><td>App code + data</td><td>OS patching, runtime, scaling</td><td>App Service, Elastic Beanstalk, Cloud Run, Heroku, RDS</td></tr>
<tr><td>FaaS</td><td>A function + its config</td><td>Everything else, incl. scaling to zero</td><td>Lambda, Azure Functions, Cloud Functions</td></tr>
<tr><td>SaaS</td><td>Your data and users</td><td>The whole product</td><td>Gmail, Slack, Datadog, GitHub</td></tr>
</table>
<p>Read the "You manage" column from top to bottom and watch it shrink, from everything including the air conditioning down to your data and your users. Notice also what never leaves the column: your data stays your concern even in SaaS.</p>
<p>Real products don't always sit neatly on one row. Managed Kubernetes (EKS/AKS/GKE) falls between IaaS and PaaS: the provider runs the control plane, while the nodes and your YAML remain yours.</p>
<p>So the line tells you who does the daily work. It also decides something less pleasant, which is who is to blame when there's a break-in.</p>`,
        he: `<p>כל אפליקציה עומדת על אותה ערימה של שכבות. מלמעלה למטה: <strong>data ← application ← runtime ← OS ← virtualization ← servers ← storage ← network ← datacenter פיזי</strong>. מישהו חייב לטפל בכל אחת מהן, ואם זה לא אתה, זה מישהו שאתה משלם לו.</p>
<p>מודל ענן הוא קו שעובר דרך הערימה הזו. השכבות שמתחת לקו הן העבודה של הספק, ואלה שמעליו הן שלך. המעבר ממודל למודל פשוט מזיז את הקו למעלה:</p>
<table>
<tr><th>מודל</th><th>מה עליך</th><th>מה על הספק</th><th>דוגמאות</th></tr>
<tr><td>On-prem</td><td>הכל, כולל המזגן</td><td>כלום</td><td>ה-racks שלך</td></tr>
<tr><td>IaaS</td><td>OS, runtime, אפליקציה, data</td><td>חומרה, hypervisor, רשת</td><td>EC2, Azure VMs, GCE</td></tr>
<tr><td>PaaS</td><td>קוד ו-data</td><td>patching ל-OS, runtime, scaling</td><td>App Service, Elastic Beanstalk, Cloud Run, Heroku, RDS</td></tr>
<tr><td>FaaS</td><td>פונקציה וה-config שלה</td><td>כל השאר, כולל scale to zero</td><td>Lambda, Azure Functions, Cloud Functions</td></tr>
<tr><td>SaaS</td><td>ה-data והמשתמשים שלך</td><td>כל המוצר</td><td>Gmail, Slack, Datadog, GitHub</td></tr>
</table>
<p>קרא את העמודה "מה עליך" מלמעלה למטה וראה איך היא מתכווצת: מהכול, כולל המזגן, ועד ה-data והמשתמשים שלך. שים לב גם למה שאף פעם לא יוצא מהעמודה: ה-data נשאר באחריותך אפילו ב-SaaS.</p>
<p>מוצרים אמיתיים לא תמיד יושבים יפה בשורה אחת. Kubernetes מנוהל (EKS/AKS/GKE) נמצא בין IaaS ל-PaaS: הספק מפעיל את ה-control plane, וה-nodes וה-YAML נשארים שלך.</p>
<p>אז הקו אומר מי עושה את העבודה היומיומית. הוא קובע גם משהו פחות נעים: מי אשם כשיש פריצה.</p>`
      }
    },
    {
      h: { en: "Whose fault is a breach?", he: "באשמת מי הפריצה?" },
      body: {
        en: `<p>Cloud providers have a name for this split: the <strong>shared responsibility model</strong>. AWS puts it in two small words. The provider is responsible for security <em>of</em> the cloud: the buildings, the hypervisor, the global network. You are responsible for security <em>in</em> the cloud: IAM, your data, the network configuration, OS patches on your VMs, and the choice to encrypt.</p>
<p>The line moves with the model, just as before. On EC2, a kernel that nobody patched is <strong>your</strong> problem. On RDS, patching the database engine is Amazon's job, but a database with a public endpoint and the password <code>admin123</code> is still yours. In SaaS you manage almost nothing, and yet a document shared with the whole world by mistake is on you.</p>
<p>That answers the question from the team channel. The servers on EC2 need your patch today. The managed services get theirs from the provider.</p>
<blockquote>⚠️ Production tip: virtually every famous "cloud breach" (Capital One in 2019, countless open S3 buckets) happened on the <em>customer</em> side of the line. Nobody hacked the cloud itself. Somebody's configuration was wrong. "It's in the cloud, so it's secure" is not a security strategy.</blockquote>
<p>All of this assumes you are in the cloud to begin with. Do you have to be?</p>`,
        he: `<p>לחלוקה הזו יש שם אצל ספקי הענן: <strong>shared responsibility model</strong>, מודל האחריות המשותפת. ב-AWS מנסחים אותו בשתי מילים קטנות. הספק אחראי על האבטחה <em>של</em> הענן: המבנים, ה-hypervisor, הרשת הגלובלית. אתה אחראי על האבטחה <em>בתוך</em> הענן: IAM, ה-data שלך, הגדרות הרשת, patches ל-OS ב-VMs שלך, וההחלטה אם להצפין.</p>
<p>גם כאן הקו זז לפי המודל. אם יש לך שרת ב-EC2 ואף אחד לא עדכן בו את ה-kernel, זו <strong>הבעיה שלך</strong>. ב-RDS, ה-patch למנוע ה-DB הוא העבודה של AWS, אבל DB עם endpoint ציבורי והסיסמה <code>admin123</code> הוא עדיין שלך. ב-SaaS אתה כמעט לא מנהל כלום, ובכל זאת מסמך ששותף בטעות עם כל העולם הוא באחריותך.</p>
<p>זו גם התשובה לשאלה מהערוץ של הצוות. השרתים ב-EC2 צריכים את ה-patch שלך היום. השירותים המנוהלים מקבלים אותו מהספק.</p>
<blockquote>⚠️ Production tip: כמעט כל "פריצה לענן" מפורסמת (Capital One ב-2019, אינספור S3 buckets פתוחים) קרתה בצד של <em>הלקוח</em>. אף אחד לא פרץ לענן עצמו, מישהו פשוט הגדיר משהו לא נכון. "זה בענן, אז זה מאובטח" זו לא אסטרטגיית אבטחה.</blockquote>
<p>כל זה מניח שאתה בכלל בענן. האם חייבים להיות שם?</p>`
      }
    },
    {
      h: { en: "Do you have to be in the cloud at all?", he: "האם בכלל חייבים להיות בענן?" },
      body: {
        en: `<p>You don't. Some companies run their own datacenter and are right to do so. The difference between the options is mostly about when you pay and how fast you can change your mind.</p>
<p>With <strong>on-prem</strong>, you buy the servers up front (CapEx) and write them off over about 5 years. You control everything, and with a steady load the cost is predictable. The price is slowness and waste: procurement takes weeks, and you pay for your peak capacity 24/7, including at 4 AM on a holiday.</p>
<p>With the <strong>public cloud</strong>, you pay as you go (OpEx). A new VM is ready in about 60 seconds, you can be on several continents, and hundreds of managed services are waiting. In return you get surprises on the bill (traffic going out, called egress, is the usual one), vendor lock-in and less control.</p>
<p><strong>Hybrid</strong> means some of both: part of the workloads on-prem and part in the cloud, connected by a VPN or a dedicated link (AWS Direct Connect, Azure ExpressRoute, GCP Interconnect). You'll meet it in banks, in defense, and wherever data-residency rules dictate where data may live.</p>
<p><strong>Multi-cloud</strong> is a different thing: more than one public cloud. It usually happens because of an acquisition, or because one provider is best at a specific job. Choosing it only "to avoid lock-in" is rarely a great idea.</p>
<blockquote>💡 Real world: Dropbox moved most of its storage off AWS to its own datacenters ("Magic Pocket") and saved about $75M over two years. At a huge and stable scale, on-prem can win. For 99% of companies, it doesn't.</blockquote>
<p>Suppose, then, that you're with the 99%. Which of the cloud models should you take?</p>`,
        he: `<p>לא. יש חברות שמפעילות datacenter משלהן, ובצדק. ההבדל בין האפשרויות הוא בעיקר מתי משלמים, וכמה מהר אפשר להתחרט.</p>
<p>ב-<strong>on-prem</strong> קונים את השרתים מראש (CapEx) ומפחיתים את הערך שלהם על פני בערך 5 שנים. השליטה מלאה, ובעומס יציב העלות צפויה. המחיר הוא איטיות ובזבוז: רכש לוקח שבועות, ומשלמים על קיבולת השיא 24/7, גם ב-4 לפנות בוקר בחג.</p>
<p>ב-<strong>ענן ציבורי</strong> משלמים לפי שימוש (OpEx). VM חדש מוכן תוך כ-60 שניות, אפשר להיות בכמה יבשות, ומאות שירותים מנוהלים מחכים לך. בתמורה מקבלים הפתעות בחשבון (בדרך כלל על תעבורה שיוצאת החוצה, egress), תלות בספק (vendor lock-in) ופחות שליטה.</p>
<p><strong>Hybrid</strong> הוא קצת משניהם: חלק מה-workloads ב-on-prem וחלק בענן, מחוברים ב-VPN או בקו ייעודי (AWS Direct Connect, Azure ExpressRoute, GCP Interconnect). תפגוש את זה בבנקים, בתעשייה הביטחונית ובכל מקום שבו יש כללים לגבי המיקום של ה-data (data residency).</p>
<p><strong>Multi-cloud</strong> הוא דבר אחר: יותר מענן ציבורי אחד. זה קורה בדרך כלל בגלל רכישה של חברה, או כי ספק מסוים הכי טוב במשימה מסוימת (best-of-breed). לבחור בזה רק "כדי להימנע מ-lock-in" הוא לעתים רחוקות רעיון טוב.</p>
<blockquote>💡 Real world: חברת Dropbox העבירה את רוב האחסון שלה מ-AWS ל-datacenters משלה ("Magic Pocket") וחסכה כ-75 מיליון דולר בשנתיים. בסקייל ענק ויציב on-prem יכול לנצח. אצל 99% מהחברות הוא לא מנצח.</blockquote>
<p>נניח שאתה עם ה-99%. איזה ממודלי הענן כדאי לקחת?</p>`
      }
    },
    {
      h: { en: "Where should your line be?", he: "איפה הקו שלך צריך לעבור?" },
      body: {
        en: `<p>Here is the rule of thumb: <strong>go as high up the stack as your requirements allow</strong>. Every layer you own is a layer you patch, monitor, scale and get paged for. Start at the top and come down only when something forces you to.</p>
<p>What can force you? A few common cases show how the choice is made:</p>
<ul>
<li>A stateless HTTP API with spiky traffic fits FaaS or a container PaaS (Cloud Run, ECS Express Mode, Azure Container Apps). Nothing pulls it lower.</li>
<li>Many services that need custom networking, sidecars or operators are a reason to come down to managed Kubernetes.</li>
<li>A legacy app that needs a specific kernel module, or licensed software tied to a MAC address, needs a VM on IaaS.</li>
<li>Email, CRM and ticketing are SaaS. Never build your own Jira.</li>
</ul>
<p>In every line, the thing you gain or give up is the same: <strong>control vs. operational burden</strong>. A higher abstraction means less control and more lock-in, but far fewer pages at 3 AM.</p>
<p>Now go back to the OpenSSL message. The team argued because nobody had asked where the line passes for each service. Ask it when you choose a service, write the answer down, and the next advisory will take a minute to sort out. To see what "you own the OS" means in practice, continue to <a href="#/lesson/vms">virtual machines</a>. To see the opposite end, where even the server disappears, go to <a href="#/lesson/cloud-serverless">serverless</a>.</p>`,
        he: `<p>כלל האצבע: <strong>עלה הכי גבוה ב-stack שהדרישות שלך מאפשרות</strong>. כל שכבה שבבעלותך היא שכבה שאתה מעדכן, מנטר, עושה לה scale ומקבל עליה page. מתחילים מלמעלה, ויורדים רק כשמשהו מכריח.</p>
<p>מה יכול להכריח? כמה מקרים נפוצים מראים איך מקבלים את ההחלטה:</p>
<ul>
<li>API מעל HTTP בלי state ועם תעבורה קופצנית מתאים ל-FaaS או ל-PaaS של קונטיינרים (Cloud Run, ECS Express Mode, Azure Container Apps). שום דבר לא מושך אותו למטה.</li>
<li>הרבה סרוויסים שצריכים networking מותאם, sidecars או operators הם סיבה לרדת ל-Kubernetes מנוהל.</li>
<li>אפליקציית legacy שצריכה kernel module מסוים, או תוכנה עם רישיון שקשור ל-MAC address, צריכה VM ב-IaaS.</li>
<li>מייל, CRM וטיקטים הם SaaS. אף פעם אל תבנה Jira משלך.</li>
</ul>
<p>בכל השורות מרוויחים ומוותרים על אותם שני דברים: <strong>שליטה מול עומס תפעולי</strong>. אבסטרקציה גבוהה יותר אומרת פחות שליטה ויותר lock-in, אבל הרבה פחות pages ב-3 בלילה.</p>
<p>עכשיו חזור להודעה על OpenSSL. הצוות התווכח כי אף אחד לא שאל איפה הקו עובר בכל שירות. אם שואלים את זה כשבוחרים שירות, ורושמים את התשובה, את ההודעה הבאה ממיינים בדקה. כדי לראות מה זה אומר בפועל שה-OS שלך, המשך ל-<a href="#/lesson/vms">מכונות וירטואליות</a>. את הקצה השני, שבו גם השרת נעלם, תמצא בשיעור על <a href="#/lesson/cloud-serverless">serverless</a>.</p>`
      }
    }
  ],
  diagram: `           On-prem   IaaS     PaaS     FaaS     SaaS
Data       [you]     [you]    [you]    [you]    [you]
App        [you]     [you]    [you]    [you]    (prov)
Runtime    [you]     [you]    (prov)   (prov)   (prov)
OS         [you]     [you]    (prov)   (prov)   (prov)
Virt/HW    [you]     (prov)   (prov)   (prov)   (prov)
Network/DC [you]     (prov)   (prov)   (prov)   (prov)`,
  handsOn: [
    { cmd: "aws ec2 run-instances --image-id ami-0abcdef1234567890 --instance-type t3.micro --count 1", what: { en: "IaaS: you get a raw VM. Now you own patching, the firewall, and the OS.", he: "IaaS: מקבלים VM ריק. מעכשיו ה-patching, ה-firewall וה-OS עליך." } },
    { cmd: "gcloud run deploy hello --image=us-docker.pkg.dev/cloudrun/container/hello --region=europe-west1 --allow-unauthenticated", what: { en: "PaaS/serverless containers: one command, HTTPS URL, autoscaling, scale-to-zero.", he: "PaaS/קונטיינרים serverless: פקודה אחת, URL ב-HTTPS, autoscaling ו-scale to zero." } },
    { cmd: "az webapp up --name my-demo-app --runtime \"PYTHON:3.12\" --sku B1", what: { en: "Azure App Service: push code, the platform handles the OS and runtime.", he: "Azure App Service: דוחפים קוד, הפלטפורמה מטפלת ב-OS וב-runtime." } }
  ],
  mnemonic: {
    en: "\"I Pay So Fewer pages\": IaaS → PaaS → SaaS/FaaS — the higher you go, the fewer pages you get (and the less control you keep). Security: provider = OF the cloud, you = IN the cloud.",
    he: "ככל שעולים ב-stack (IaaS ← PaaS ← FaaS ← SaaS) — פחות pages ופחות שליטה. ואבטחה: הספק אחראי \"על הענן\", אתה אחראי \"על מה שבתוך הענן\"."
  },
  pitfalls: [
    { en: "Assuming the provider patches your VMs. On IaaS the guest OS is yours — unpatched EC2 instances are a classic audit finding.", he: "להניח שהספק עושה patch ל-VMs שלך. ב-IaaS ה-OS שלך — EC2 לא מעודכנים זה ממצא קלאסי באודיט." },
    { en: "Lift-and-shift of a whole datacenter to VMs and expecting savings. Without rightsizing and managed services you often pay MORE than on-prem.", he: "Lift-and-shift של datacenter שלם ל-VMs וציפייה לחסוך. בלי rightsizing ושירותים מנוהלים הרבה פעמים משלמים יותר מ-on-prem." },
    { en: "Going multi-cloud 'to avoid lock-in' and ending up with the lowest common denominator of both clouds and double the expertise needed.", he: "ללכת ל-multi-cloud \"כדי להימנע מ-lock-in\" ולקבל את המכנה המשותף הנמוך של שני העננים ופי שניים ידע נדרש." }
  ],
  interview: [
    {
      q: { en: "Explain the shared responsibility model with an example.", he: "הסבר את מודל האחריות המשותפת עם דוגמה." },
      a: { en: "Provider secures the cloud itself (datacenters, hardware, hypervisor); customer secures what they put in it (IAM, data, network rules, guest OS). Example: with RDS, AWS patches the Postgres engine, but if I open port 5432 to 0.0.0.0/0 that's my fault. The boundary shifts up as you move from IaaS to PaaS to SaaS.", he: "הספק מאבטח את הענן עצמו (datacenters, חומרה, hypervisor); הלקוח מאבטח את מה שהוא שם בתוכו (IAM, data, חוקי רשת, OS של ה-VM). דוגמה: ב-RDS, AWS עושים patch ל-Postgres, אבל אם פתחתי את פורט 5432 ל-0.0.0.0/0 זו אשמתי. הגבול עולה ככל שעוברים מ-IaaS ל-PaaS ל-SaaS." }
    },
    {
      q: { en: "When would you choose VMs over a PaaS?", he: "מתי תבחר VMs על פני PaaS?" },
      a: { en: "When you need control the PaaS doesn't expose: custom kernel/drivers (GPUs, specific modules), licensed software tied to hardware, long-running stateful processes, unusual networking, or very steady high load where reserved VMs are cheaper. Otherwise PaaS wins on operational cost.", he: "כשצריך שליטה שה-PaaS לא חושף: kernel/drivers מותאמים (GPU, modules ספציפיים), תוכנה מורשית שקשורה לחומרה, תהליכים stateful ארוכים, networking חריג, או עומס גבוה ויציב שבו VMs עם reservation זולים יותר. אחרת PaaS מנצח בעלות התפעולית." }
    }
  ],
  quiz: [
    {
      q: { en: "Your app runs on EC2. A critical OpenSSL CVE drops. Who patches the OS?", he: "האפליקציה שלך רצה על EC2. יוצא CVE קריטי ב-OpenSSL. מי עושה patch ל-OS?" },
      options: [
        { en: "AWS, automatically, within 24h", he: "AWS, אוטומטית, תוך 24 שעות" },
        { en: "You — the guest OS is the customer's responsibility in IaaS", he: "אתה — ה-OS של ה-VM באחריות הלקוח ב-IaaS" },
        { en: "Nobody needs to; the hypervisor isolates it", he: "אף אחד, ה-hypervisor מבודד את זה" },
        { en: "AWS, but only if you have Business support", he: "AWS, אבל רק אם יש לך Business support" }
      ],
      answer: 1,
      explain: { en: "In IaaS, everything from the guest OS up is yours. Tools like SSM Patch Manager help, but you still own it.", he: "ב-IaaS כל מה שמה-OS ומעלה שלך. כלים כמו SSM Patch Manager עוזרים, אבל האחריות עדיין שלך." }
    },
    {
      q: { en: "In pizza-as-a-service, 'delivery' (pizza arrives, you provide the table) maps to:", he: "בפיצה כשירות, \"משלוח\" (הפיצה מגיעה, אתה שם שולחן) מתאים ל:" },
      options: [
        { en: "IaaS", he: "IaaS" },
        { en: "On-prem", he: "On-prem" },
        { en: "PaaS", he: "PaaS" },
        { en: "SaaS", he: "SaaS" }
      ],
      answer: 2,
      explain: { en: "PaaS: the platform 'cooks' (OS, runtime, scaling); you bring your app and data.", he: "PaaS: הפלטפורמה \"מבשלת\" (OS, runtime, scaling); אתה מביא את האפליקציה וה-data." }
    },
    {
      q: { en: "A bank must keep customer data in its own datacenter but wants cloud burst capacity for analytics. This is:", he: "בנק חייב לשמור data של לקוחות ב-datacenter שלו אבל רוצה קיבולת ענן לאנליטיקה. זה:" },
      options: [
        { en: "Multi-cloud", he: "Multi-cloud" },
        { en: "Hybrid cloud", he: "Hybrid cloud" },
        { en: "SaaS", he: "SaaS" },
        { en: "Serverless", he: "Serverless" }
      ],
      answer: 1,
      explain: { en: "Hybrid = on-prem + public cloud, usually connected via Direct Connect/ExpressRoute. Multi-cloud means multiple public clouds.", he: "Hybrid = on-prem + ענן ציבורי, בדרך כלל מחוברים ב-Direct Connect/ExpressRoute. Multi-cloud זה כמה עננים ציבוריים." }
    },
    {
      q: { en: "Which breach is the cloud provider's responsibility?", he: "איזו פריצה היא באחריות ספק הענן?" },
      options: [
        { en: "An S3 bucket set to public read", he: "S3 bucket שהוגדר כ-public read" },
        { en: "Access keys committed to a public GitHub repo", he: "Access keys שנדחפו ל-repo ציבורי ב-GitHub" },
        { en: "A hypervisor escape letting one tenant read another's memory", he: "בריחה מה-hypervisor שמאפשרת ל-tenant אחד לקרוא זיכרון של אחר" },
        { en: "A security group allowing SSH from 0.0.0.0/0", he: "Security group שמאפשר SSH מ-0.0.0.0/0" }
      ],
      answer: 2,
      explain: { en: "The hypervisor is 'security OF the cloud' — the provider's side. The other three are classic customer misconfigurations.", he: "ה-hypervisor הוא \"אבטחה של הענן\" — הצד של הספק. שלושת האחרים הם טעויות קונפיגורציה קלאסיות של הלקוח." }
    }
  ],
  related: ["vms", "cloud-serverless", "cloud-iam-security"]
});

window.INFRA.lessons.push({
  id: "cloud-regions-azs",
  track: "cloud",
  order: 2,
  icon: "🌍",
  level: 1,
  minutes: 11,
  title: { en: "Regions, Availability Zones & Edge", he: "Regions, Availability Zones ו-Edge" },
  tldr: {
    en: "A region is a city, an AZ is an independent building in that city (~1-2 ms apart), an edge location is a kiosk near your users — spread across AZs for HA, across regions for DR.",
    he: "Region זה עיר, AZ זה בניין עצמאי בתוך העיר (~1-2 ms ביניהם), edge location זה קיוסק ליד המשתמשים — פורסים על כמה AZs בשביל HA, ועל כמה regions בשביל DR."
  },
  intro: {
    en: `<p>On an October morning in 2025, people in many countries discovered that their apps had stopped working. Some of the companies behind those apps checked their setup and were puzzled. The outage was in Virginia, in AWS region us-east-1, and they didn't run a single server there.</p>
<p>How can a problem in one place take down systems that live somewhere else? To answer that, you need to know how a cloud provider arranges its buildings, what each arrangement protects you from, and what it doesn't. By the end you'll be able to say how many zones and regions your system needs, what that costs, and how to choose the first region.</p>`,
    he: `<p>בבוקר אחד באוקטובר 2025 אנשים בהרבה מדינות גילו שהאפליקציות שלהם הפסיקו לעבוד. חלק מהחברות שמאחורי האפליקציות האלה בדקו את המערכת שלהן והתבלבלו. התקלה הייתה בווירג'יניה, ב-region של AWS ששמו us-east-1, ולהן לא היה שם אפילו שרת אחד.</p>
<p>איך תקלה במקום אחד מפילה מערכות שנמצאות במקום אחר? כדי לענות צריך להבין איך ספק ענן מסדר את הבניינים שלו, מפני מה כל סידור מגן, ומפני מה לא. בסוף השיעור תדע להגיד כמה zones וכמה regions המערכת שלך צריכה, כמה זה עולה, ואיך בוחרים את ה-region הראשון.</p>`
  },
  analogy: {
    en: "Think of a hospital chain. A region is the city (Frankfurt). Availability zones are separate hospital buildings across town — each with its own power, generators and water, close enough that an ambulance gets between them in minutes. If one building floods, the others keep operating. Edge locations are the pharmacies on every corner: they don't do surgery, but they hand out the common stuff fast.",
    he: "תחשוב על רשת בתי חולים. Region זו העיר (פרנקפורט). Availability zones הם בניינים נפרדים ברחבי העיר — לכל אחד חשמל, גנרטורים ומים משלו, קרובים מספיק שאמבולנס יעבור ביניהם בדקות. אם בניין אחד מוצף, השאר ממשיכים לעבוד. Edge locations הם בתי המרקחת בכל פינה: לא עושים שם ניתוחים, אבל נותנים את הדברים הנפוצים מהר."
  },
  sections: [
    {
      h: { en: "Cities and buildings", he: "ערים ובניינים" },
      body: {
        en: `<p>Start with the big unit. A <strong>region</strong> is a geographic area: <code>us-east-1</code>, <code>westeurope</code>, <code>europe-west1</code>, or <code>il-central-1</code> in Tel Aviv. Regions are isolated from each other on purpose, so that a failure in one doesn't spread to the next. Most services live inside one region. When you create an S3 bucket, a VPC or an RDS instance, you create it <em>somewhere</em>.</p>
<p>Inside the region there are <strong>availability zones</strong> (AZs). An AZ is one or more datacenters with their own power, cooling and networking, typically tens of km from the other zones. Most regions have 3+ of them (<code>us-east-1a</code> … <code>us-east-1f</code>). If a region is a city, a zone is a building with its own generator.</p>
<p>The zones are connected by private fiber, and this is the number to remember: <strong>~1-2 ms round trip</strong>. It's short enough that a database can write to two buildings and wait for both before it answers, which is called synchronous replication.</p>
<p>Between regions, physics takes over. Frankfurt ↔ Virginia is about 90 ms RTT, Tel Aviv ↔ Frankfurt about 45-55 ms, and Virginia ↔ Sydney about 200 ms. Nobody wants to add that to every write, so replication across regions is usually <em>asynchronous</em>: answer now, copy a moment later.</p>
<blockquote>⚠️ Production tip: AWS shuffles AZ names per account, so your <code>us-east-1a</code> is not my <code>us-east-1a</code>. When two accounts need to agree on a zone, use AZ IDs (<code>use1-az1</code>).</blockquote>
<p>Whether two copies are 1-2 ms or 90 ms apart decides most of the design that follows.</p>`,
        he: `<p>נתחיל מהיחידה הגדולה. <strong>Region</strong> הוא אזור גיאוגרפי: <code>us-east-1</code>, <code>westeurope</code>, <code>europe-west1</code>, או <code>il-central-1</code> בתל אביב. ה-regions מבודדים זה מזה בכוונה, כדי שתקלה באחד לא תזלוג לאחר. רוב השירותים חיים בתוך region אחד (regional). כשאתה יוצר S3 bucket, VPC או RDS, אתה יוצר אותם <em>במקום מסוים</em>.</p>
<p>בתוך ה-region יש <strong>availability zones</strong>, בקיצור AZs. כל AZ הוא datacenter אחד או יותר עם חשמל, קירור ורשת משלו, בדרך כלל במרחק עשרות ק"מ מה-zones האחרים. ברוב ה-regions יש 3+ כאלה (<code>us-east-1a</code> … <code>us-east-1f</code>). אם region הוא עיר, zone הוא בניין עם גנרטור משלו.</p>
<p>סיבים פרטיים מחברים בין ה-zones, וזה המספר שכדאי לזכור: <strong>~1-2 ms round trip</strong>. זה קצר מספיק כדי ש-DB יכתוב לשני בניינים ויחכה לשניהם לפני שהוא עונה. לזה קוראים רפליקציה סינכרונית.</p>
<p>בין regions הפיזיקה קובעת. פרנקפורט ↔ וירג'יניה הם בערך 90 ms RTT, תל אביב ↔ פרנקפורט בערך 45-55 ms, ווירג'יניה ↔ סידני בערך 200 ms. אף אחד לא רוצה להוסיף את זה לכל כתיבה, ולכן רפליקציה בין regions היא בדרך כלל <em>אסינכרונית</em>: עונים עכשיו, ומעתיקים רגע אחר כך.</p>
<blockquote>⚠️ Production tip: ב-AWS שמות ה-AZs מעורבבים בכל account, ולכן ה-<code>us-east-1a</code> שלך הוא לא ה-<code>us-east-1a</code> שלי. כששני accounts צריכים להסכים על zone, משתמשים ב-AZ IDs (<code>use1-az1</code>).</blockquote>
<p>השאלה אם בין שני עותקים יש 1-2 ms או 90 ms קובעת את רוב התכנון שיבוא עכשיו.</p>`
      }
    },
    {
      h: { en: "What are you protecting against?", he: "מפני מה אתה מתגונן?" },
      body: {
        en: `<p>Ask what could break. If the answer is "a building", you need several zones. If the answer is "a whole city", you need another region.</p>
<p><strong>Multi-AZ gives you high availability.</strong> You spread instances over 3 AZs behind a load balancer, and use RDS Multi-AZ or zone-redundant storage for the data. When one datacenter fails, the others keep serving. Because the zones are 1-2 ms apart, the cost in speed is small, and this is the default for anything in production.</p>
<p><strong>Multi-region gives you disaster recovery</strong>, and also lower latency for users around the world. It survives the loss of a whole region, but it costs real money and real complexity: you replicate data, switch DNS during a failover, and pay egress for traffic between regions.</p>
<p>Even multi-AZ has a line on the bill that surprises people. In AWS, traffic <em>between AZs</em> isn't free. It costs about <strong>$0.01/GB in each direction</strong>. A chatty mesh of microservices spread over 3 AZs can reach thousands of dollars a month. In Kubernetes, topology-aware routing helps by keeping traffic inside the zone when possible.</p>
<p>Then there are services that don't belong to a region at all. IAM, Route 53 and CloudFront in AWS, Azure Front Door, and the GCP global HTTP(S) LB are <strong>global</strong>. It sounds safer, but look closer: the control plane of a "global" service often lives in one region. For AWS, that region is us-east-1, and here is the first clue to our October morning.</p>`,
        he: `<p>שאל מה יכול להתקלקל. אם התשובה היא "בניין", צריך כמה zones. אם התשובה היא "עיר שלמה", צריך עוד region.</p>
<p><strong>Multi-AZ נותן high availability.</strong> פורסים את ה-instances על 3 AZs מאחורי load balancer, ומשתמשים ב-RDS Multi-AZ או ב-zone-redundant storage בשביל ה-data. כש-datacenter אחד נופל, האחרים ממשיכים לשרת. בגלל שה-zones במרחק 1-2 ms זה מזה, המחיר במהירות קטן, וזה ה-default לכל דבר בפרודקשן.</p>
<p><strong>Multi-region נותן disaster recovery</strong>, וגם latency נמוך יותר למשתמשים ברחבי העולם. הוא שורד נפילה של region שלם, אבל עולה בכסף ובמורכבות אמיתיים: משכפלים data, מחליפים DNS בזמן failover, ומשלמים egress על תעבורה בין regions.</p>
<p>אפילו ל-multi-AZ יש שורה בחשבון שמפתיעה אנשים. ב-AWS, תעבורה <em>בין AZs</em> לא בחינם. היא עולה בערך <strong>$0.01/GB לכל כיוון</strong>. רשת פטפטנית (mesh) של microservices על 3 AZs יכולה להגיע לאלפי דולרים בחודש. ב-Kubernetes עוזר topology-aware routing, שמשאיר את התעבורה בתוך ה-zone כשאפשר.</p>
<p>ויש שירותים שבכלל לא שייכים ל-region. השירותים IAM, Route 53 ו-CloudFront ב-AWS, השירות Azure Front Door, וגם ה-global HTTP(S) LB של GCP הם <strong>global</strong>. זה נשמע בטוח יותר, אבל כדאי להסתכל מקרוב: ה-control plane של שירות "גלובלי" יושב הרבה פעמים ב-region אחד. ב-AWS זה us-east-1, וזה הרמז הראשון לבוקר ההוא באוקטובר.</p>`
      }
    },
    {
      h: { en: "Closer than a region: the edge", he: "קרוב יותר מ-region: ה-edge" },
      body: {
        en: `<p>Regions are few, and users are everywhere. To get closer to them, providers run hundreds of small sites called <strong>edge locations</strong> or <strong>PoPs</strong>. CloudFront has 600+ of them, compared with ~35 AWS regions. They don't run your whole system. They keep CDN caches, answer DNS (Route 53 answers from the edge), absorb DDoS attacks and run small pieces of code (CloudFront Functions, Lambda@Edge, Cloudflare Workers).</p>
<p>Is it worth it? Follow one file. A user in Tel Aviv downloads a 2 MB JS bundle from <code>us-east-1</code>. Every round trip costs about 140 ms, and the TCP and TLS handshakes need several of them before the first byte arrives. From a PoP in Tel Aviv, a round trip takes about 5 ms. That's why static assets always belong on a CDN.</p>
<blockquote>💡 Real world: us-east-1 had major outages in December 2021 and October 2025 that took down large parts of the internet, including companies that "weren't even in us-east-1". They depended on services whose control plane lives there. Know your hidden regional dependencies.</blockquote>
<p>So that's how a failure in Virginia reaches a company that has no servers in Virginia: through a service it uses without thinking of it as being anywhere. You can't move Amazon's control plane, but you can decide where your own system lives.</p>`,
        he: `<p>יש מעט regions, והמשתמשים בכל מקום. כדי להתקרב אליהם הספקים מפעילים מאות אתרים קטנים שנקראים <strong>edge locations</strong> או <strong>PoPs</strong>. ל-CloudFront יש 600+ כאלה, לעומת ~35 regions של AWS. הם לא מריצים את כל המערכת שלך. הם מחזיקים CDN cache, עונים על DNS (שירות Route 53 עונה מה-edge), סופגים התקפות DDoS ומריצים קטעי קוד קטנים (CloudFront Functions, Lambda@Edge, Cloudflare Workers).</p>
<p>האם זה שווה? נעקוב אחרי קובץ אחד. משתמש בתל אביב מוריד JS bundle של 2 MB מ-<code>us-east-1</code>. כל round trip עולה בערך 140 ms, וה-handshakes של TCP ו-TLS צריכים כמה כאלה עוד לפני שהבייט הראשון מגיע. מ-PoP בתל אביב, round trip לוקח בערך 5 ms. לכן assets סטטיים שייכים תמיד ל-CDN.</p>
<blockquote>💡 Real world: ל-us-east-1 היו נפילות גדולות בדצמבר 2021 ובאוקטובר 2025, והן הפילו חלקים גדולים מהאינטרנט, כולל חברות ש"בכלל לא היו ב-us-east-1". הן היו תלויות בשירותים שה-control plane שלהם יושב שם. כדאי להכיר את התלויות הנסתרות שלך ב-regions אחרים.</blockquote>
<p>כך תקלה בווירג'יניה מגיעה לחברה שאין לה שרתים בווירג'יניה: דרך שירות שהיא משתמשת בו בלי לחשוב שהוא נמצא במקום כלשהו. את ה-control plane של אמזון אי אפשר להזיז, אבל אפשר להחליט איפה המערכת שלך תשב.</p>`
      }
    },
    {
      h: { en: "Choosing your region", he: "איך בוחרים region" },
      body: {
        en: `<p>People often open this discussion with latency or price. In practice, something else decides first. Go through the questions in this order:</p>
<ol>
<li><strong>Are you allowed to?</strong> Compliance and data residency come before everything. GDPR doesn't strictly force you to host in the EU, but many customer contracts do. Israeli government and health data must often stay in Israel (<code>il-central-1</code>, Azure Israel Central, GCP <code>me-west1</code>). This is a hard constraint, and it can shorten your list to one.</li>
<li><strong>How far are the users?</strong> Measure latency with a tool such as cloudping or with <code>curl -w</code>. Don't guess.</li>
<li><strong>Does the region have what you need?</strong> New services and GPU instance types arrive first in us-east-1 and us-west-2. Smaller regions can lag by months.</li>
<li><strong>What does it cost?</strong> The same instance can be 10-30% more expensive in São Paulo or Tokyo than in Virginia or Ohio.</li>
<li><strong>Where would you fail over to?</strong> Azure has official region pairs. In the other clouds, pick a second region under the same legal jurisdiction, or your DR plan may break the rule from question 1.</li>
</ol>
<p>Now return to the companies from the opening. A second region of their own might not have helped them that morning. They needed to know which of their dependencies lived in us-east-1, and to have a plan for the day it's gone.</p>
<p>Keep three pairs in mind: zones for high availability, regions for disaster recovery, edge for speed. Next, see how the first pair is built in <a href="#/lesson/rel-ha">high availability</a>, and how the second is planned and tested in <a href="#/lesson/rel-bcdr">disaster recovery</a>.</p>`,
        he: `<p>הרבה פעמים פותחים את הדיון הזה ב-latency או במחיר. בפועל משהו אחר מכריע קודם. עבור על השאלות לפי הסדר הזה:</p>
<ol>
<li><strong>האם מותר?</strong> רגולציה ו-data residency באים לפני הכול. GDPR לא בדיוק מחייב לארח באירופה, אבל הרבה חוזים עם לקוחות כן. data ממשלתי ורפואי בישראל צריך לרוב להישאר בארץ (<code>il-central-1</code>, Azure Israel Central, GCP <code>me-west1</code>). זה אילוץ קשיח, והוא יכול לקצר את הרשימה ל-region אחד.</li>
<li><strong>כמה רחוק המשתמשים?</strong> מודדים latency עם כלי כמו cloudping או עם <code>curl -w</code>. לא מנחשים.</li>
<li><strong>האם יש שם את מה שאתה צריך?</strong> שירותים חדשים וסוגי GPU מגיעים קודם ל-us-east-1 ול-us-west-2. ב-regions קטנים הפיגור יכול להגיע לחודשים.</li>
<li><strong>כמה זה עולה?</strong> אותו instance יכול להיות יקר ב-10-30% בסאו פאולו או בטוקיו לעומת וירג'יניה או אוהיו.</li>
<li><strong>לאן תעשה failover?</strong> ב-Azure יש region pairs רשמיים. בשאר העננים בוחרים region שני תחת אותה סמכות שיפוטית, אחרת תוכנית ה-DR עלולה להפר את הכלל משאלה 1.</li>
</ol>
<p>עכשיו חזור לחברות מהפתיחה. ייתכן ש-region שני משלהן לא היה עוזר להן בבוקר ההוא. הן היו צריכות לדעת אילו מהתלויות שלהן יושבות ב-us-east-1, ולהחזיק תוכנית ליום שבו הוא נעלם.</p>
<p>שלושה זוגות שכדאי לזכור: zones בשביל high availability, אחר כך regions בשביל disaster recovery, ו-edge בשביל מהירות. איך בונים את הזוג הראשון תראה בשיעור על <a href="#/lesson/rel-ha">high availability</a>, ואיך מתכננים ובודקים את השני בשיעור על <a href="#/lesson/rel-bcdr">disaster recovery</a>.</p>`
      }
    }
  ],
  diagram: `Region eu-central-1 (Frankfurt)
 +-------------+   ~1-2ms   +-------------+   ~1-2ms   +-------------+
 |  AZ  a      |<---------->|  AZ  b      |<---------->|  AZ  c      |
 | app + DB pri|  sync repl | app + DB stby|            | app         |
 +-------------+            +-------------+            +-------------+
        \\________________ async replication ~90ms ________________
                                   v
                       Region us-east-1 (DR)
 Users --> Edge PoP (CDN cache, DNS, WAF) --> nearest region`,
  handsOn: [
    { cmd: "aws ec2 describe-availability-zones --region eu-central-1 --query 'AvailabilityZones[].[ZoneName,ZoneId]' --output table", what: { en: "List AZ names and their stable AZ IDs for your account.", he: "מציג את שמות ה-AZs וה-AZ IDs הקבועים שלהם ב-account שלך." } },
    { cmd: "aws ec2 describe-regions --query 'Regions[].RegionName' --output text", what: { en: "All regions enabled for your account (opt-in regions like il-central-1 must be enabled first).", he: "כל ה-regions שמופעלים ב-account (regions מסוג opt-in כמו il-central-1 צריך להפעיל קודם)." } },
    { cmd: "curl -o /dev/null -s -w 'connect=%{time_connect}s tls=%{time_appconnect}s total=%{time_total}s\\n' https://dynamodb.eu-central-1.amazonaws.com/ping", what: { en: "Measure real latency to a region endpoint from where you are.", he: "מודד latency אמיתי ל-endpoint של region מהמיקום שלך." } },
    { cmd: "az account list-locations -o table", what: { en: "Azure regions, including paired regions info via --query.", he: "רשימת ה-regions ב-Azure, כולל מידע על region pairs עם --query." } }
  ],
  mnemonic: {
    en: "\"AZ for HA, Region for DR, Edge for speed.\" And latency: 1 ms between buildings, ~90 ms across the ocean.",
    he: "\"AZ ל-HA, Region ל-DR, Edge למהירות.\" ו-latency: 1 ms בין בניינים, ~90 ms מעבר לאוקיינוס."
  },
  pitfalls: [
    { en: "Running 'HA' with 3 replicas that all landed in one AZ. Use topology spread constraints / placement across subnets in different AZs.", he: "להריץ \"HA\" עם 3 replicas שכולן נחתו באותו AZ. תשתמש ב-topology spread constraints / פיזור על subnets ב-AZs שונים." },
    { en: "Synchronous cross-region calls in the request path: every request pays 90+ ms and you've made two regions a single point of failure.", he: "קריאות סינכרוניות בין regions בתוך מסלול הבקשה: כל בקשה משלמת 90+ ms ועשית משני regions נקודת כשל אחת." },
    { en: "Ignoring cross-AZ data transfer cost — a Kafka cluster replicating across 3 AZs can cost more in transfer than in brokers.", he: "להתעלם מעלות תעבורה בין AZs — Kafka cluster שמשכפל על 3 AZs יכול לעלות יותר בתעבורה מאשר ב-brokers." }
  ],
  interview: [
    {
      q: { en: "What's the difference between multi-AZ and multi-region, and when do you need each?", he: "מה ההבדל בין multi-AZ ל-multi-region, ומתי צריך כל אחד?" },
      a: { en: "Multi-AZ protects against a datacenter failure with ~1-2 ms latency, so you can replicate synchronously and fail over automatically — baseline for production. Multi-region protects against a regional outage or serves global users, but latency forces async replication (non-zero RPO), and it's much costlier. Choose it based on RTO/RPO requirements and business cost of a regional outage.", he: "Multi-AZ מגן מפני נפילת datacenter עם ~1-2 ms latency, אז אפשר לשכפל סינכרונית ולעשות failover אוטומטי — הבסיס לפרודקשן. Multi-region מגן מפני נפילת region או משרת משתמשים גלובליים, אבל ה-latency מכריח רפליקציה אסינכרונית (RPO לא אפס), וזה הרבה יותר יקר. מחליטים לפי דרישות RTO/RPO והעלות העסקית של נפילת region." }
    },
    {
      q: { en: "How would you choose a region for a new Israeli health-tech product?", he: "איך תבחר region למוצר health-tech ישראלי חדש?" },
      a: { en: "Start with regulation: health data likely must stay in Israel, so il-central-1 / Israel Central / me-west1. Then verify the managed services I need exist there, check pricing, and pick a DR strategy that satisfies the same residency rules (maybe multi-AZ only, plus backups in-country).", he: "מתחילים ברגולציה: data רפואי כנראה חייב להישאר בישראל, אז il-central-1 / Israel Central / me-west1. אחר כך מוודאים שהשירותים המנוהלים שאני צריך קיימים שם, בודקים מחירים, ובוחרים אסטרטגיית DR שעומדת באותן דרישות residency (אולי רק multi-AZ, ו-backups בתוך הארץ)." }
    }
  ],
  quiz: [
    {
      q: { en: "Typical round-trip latency between two AZs in the same region is about:", he: "ה-latency הטיפוסי (round trip) בין שני AZs באותו region הוא בערך:" },
      options: [
        { en: "0.01 ms", he: "0.01 ms" },
        { en: "1-2 ms", he: "1-2 ms" },
        { en: "30-50 ms", he: "30-50 ms" },
        { en: "90 ms", he: "90 ms" }
      ],
      answer: 1,
      explain: { en: "AZs are tens of km apart on dedicated fiber: ~1-2 ms, which is why synchronous replication across AZs is practical.", he: "AZs מרוחקים עשרות ק\"מ על סיבים ייעודיים: ~1-2 ms, ובגלל זה רפליקציה סינכרונית בין AZs ישימה." }
    },
    {
      q: { en: "Your service must survive a full datacenter fire with zero data loss. Minimum design?", he: "השירות חייב לשרוד שריפה ב-datacenter שלם בלי איבוד data. מה התכנון המינימלי?" },
      options: [
        { en: "Bigger instance with more RAM", he: "Instance גדול יותר עם יותר RAM" },
        { en: "Multi-AZ with synchronous DB replication", he: "Multi-AZ עם רפליקציית DB סינכרונית" },
        { en: "Multi-region with async replication", he: "Multi-region עם רפליקציה אסינכרונית" },
        { en: "Nightly backups to S3", he: "Backups לילי ל-S3" }
      ],
      answer: 1,
      explain: { en: "A datacenter = an AZ. Sync replication across AZs gives RPO≈0. Async multi-region can lose the last seconds; nightly backups lose up to a day.", he: "Datacenter = AZ. רפליקציה סינכרונית בין AZs נותנת RPO≈0. Multi-region אסינכרוני יכול לאבד את השניות האחרונות; backup לילי מאבד עד יום." }
    },
    {
      q: { en: "What's usually the FIRST factor to check when picking a region?", he: "מה בדרך כלל הדבר הראשון לבדוק כשבוחרים region?" },
      options: [
        { en: "Which region has the cheapest t3.micro", he: "באיזה region ה-t3.micro הכי זול" },
        { en: "Which region is newest", he: "איזה region הכי חדש" },
        { en: "Compliance / data residency requirements", he: "דרישות רגולציה / data residency" },
        { en: "Alphabetical order", he: "סדר אלפביתי" }
      ],
      answer: 2,
      explain: { en: "Residency is a hard constraint; latency and price are optimizations within the allowed set.", he: "Residency זה אילוץ קשיח; latency ומחיר הם אופטימיזציות בתוך מה שמותר." }
    }
  ],
  related: ["rel-ha", "rel-bcdr", "net-vpc", "cloud-provider-map"]
});

window.INFRA.lessons.push({
  id: "cloud-provider-map",
  track: "cloud",
  order: 3,
  icon: "🗺️",
  level: 1,
  minutes: 11,
  title: { en: "AWS vs Azure vs GCP: The Rosetta Stone", he: "AWS מול Azure מול GCP: מילון התרגום" },
  tldr: {
    en: "The three big clouds sell the same ~15 building blocks under different names — learn the concept once, then translate.",
    he: "שלושת העננים הגדולים מוכרים את אותן ~15 אבני בניין בשמות שונים — לומדים את הקונספט פעם אחת, ואז רק מתרגמים."
  },
  intro: {
    en: `<p>You know AWS well, and today you joined a team that works on Azure. In the first meeting someone says, "The app runs in Container Apps, the files are in Blob, the password is in Key Vault, and nothing works because of an NSG." You understand every sentence except the nouns.</p>
<p>The good news is that you already know most of this system. The three big clouds sell the same building blocks under different names. In this lesson we'll translate the names, one group at a time, and then spend the last part on the few places where the clouds really differ, because that's where your first week will go.</p>`,
    he: `<p>אתה מכיר היטב את AWS, והיום הצטרפת לצוות שעובד על Azure. בפגישה הראשונה מישהו אומר: "האפליקציה רצה ב-Container Apps, הקבצים ב-Blob, הסיסמה ב-Key Vault, ושום דבר לא עובד בגלל NSG". אתה מבין כל משפט, חוץ מהשמות.</p>
<p>החדשות הטובות הן שאת רוב המערכת הזו אתה כבר מכיר. שלושת העננים הגדולים מוכרים את אותן אבני בניין בשמות שונים. בשיעור הזה נתרגם את השמות, קבוצה אחרי קבוצה, ואת החלק האחרון נקדיש למקומות המעטים שבהם העננים באמת שונים, כי לשם ילך השבוע הראשון שלך.</p>`
  },
  analogy: {
    en: "It's like supermarket chains in three countries. Every one has milk, bread and eggs — but one calls the aisle 'Dairy', another 'Fresh', and a third hides the milk next to the yogurt with a weird brand name. Once you know you're looking for milk (object storage), finding 'S3', 'Blob' or 'GCS' is just reading the signs.",
    he: "זה כמו רשתות סופרמרקט בשלוש מדינות. בכולן יש חלב, לחם וביצים — אבל אחת קוראת למעבר \"מוצרי חלב\", אחרת \"טרי\", ושלישית מחביאה את החלב ליד היוגורטים עם שם מותג מוזר. ברגע שאתה יודע שאתה מחפש חלב (object storage), למצוא S3, Blob או GCS זה רק לקרוא שלטים."
  },
  sections: [
    {
      h: { en: "Where does the code run?", he: "איפה הקוד רץ?" },
      body: {
        en: `<p>Begin with whatever runs your application. Find the word you already know in one column, and read across the row:</p>
<table>
<tr><th>Concept</th><th>AWS</th><th>Azure</th><th>GCP</th></tr>
<tr><td>VMs</td><td>EC2</td><td>Virtual Machines</td><td>Compute Engine</td></tr>
<tr><td>VM autoscaling group</td><td>Auto Scaling Group</td><td>VM Scale Sets</td><td>Managed Instance Groups</td></tr>
<tr><td>Managed Kubernetes</td><td>EKS</td><td>AKS</td><td>GKE</td></tr>
<tr><td>Serverless containers</td><td>ECS Express Mode / ECS Fargate</td><td>Container Apps</td><td>Cloud Run</td></tr>
<tr><td>Functions (FaaS)</td><td>Lambda</td><td>Azure Functions</td><td>Cloud Run functions</td></tr>
<tr><td>PaaS web apps</td><td>Elastic Beanstalk</td><td>App Service</td><td>App Engine</td></tr>
<tr><td>Container registry</td><td>ECR</td><td>ACR</td><td>Artifact Registry</td></tr>
</table>
<p>So "the app runs in Container Apps" means a serverless container: you hand over an image, and the platform runs it, much like Cloud Run or ECS on Fargate.</p>
<p>Matching names don't mean identical products, and Kubernetes is a good example. GKE is widely considered the most polished of the three, which makes sense because Google invented Kubernetes. AKS has a free tier for the control plane. EKS charges about $0.10 an hour per cluster (about $73 a month) before you've run a single pod.</p>
<p>One name you'll still see in older articles is App Runner, long the usual AWS answer in the serverless containers row. It's closed to new customers, and AWS now points them to ECS Express Mode.</p>
<p>The code has a home. Now, where does it keep its data?</p>`,
        he: `<p>נתחיל ממה שמריץ את האפליקציה. מצא את המילה שאתה כבר מכיר באחת העמודות, וקרא לאורך השורה:</p>
<table>
<tr><th>קונספט</th><th>AWS</th><th>Azure</th><th>GCP</th></tr>
<tr><td>VMs</td><td>EC2</td><td>Virtual Machines</td><td>Compute Engine</td></tr>
<tr><td>קבוצת autoscaling ל-VMs</td><td>Auto Scaling Group</td><td>VM Scale Sets</td><td>Managed Instance Groups</td></tr>
<tr><td>Kubernetes מנוהל</td><td>EKS</td><td>AKS</td><td>GKE</td></tr>
<tr><td>קונטיינרים serverless</td><td>ECS Express Mode / ECS Fargate</td><td>Container Apps</td><td>Cloud Run</td></tr>
<tr><td>פונקציות (FaaS)</td><td>Lambda</td><td>Azure Functions</td><td>Cloud Run functions</td></tr>
<tr><td>PaaS לאפליקציות web</td><td>Elastic Beanstalk</td><td>App Service</td><td>App Engine</td></tr>
<tr><td>Container registry</td><td>ECR</td><td>ACR</td><td>Artifact Registry</td></tr>
</table>
<p>כלומר, "האפליקציה רצה ב-Container Apps" אומר קונטיינר serverless: אתה מוסר image, והפלטפורמה מריצה אותו, בדומה ל-Cloud Run או ל-ECS על Fargate.</p>
<p>שמות מקבילים הם לא מוצרים זהים, ו-Kubernetes הוא דוגמה טובה. GKE נחשב למלוטש מבין השלושה, וזה הגיוני, כי גוגל המציאו את Kubernetes (K8s). ב-AKS יש tier חינמי ל-control plane. ב-EKS משלמים בערך $0.10 לשעה לכל cluster (כ-$73 בחודש) עוד לפני שהרצת pod אחד.</p>
<p>שם אחד שעוד תפגוש במאמרים ישנים הוא App Runner, שהיה שנים התשובה הרגילה של AWS בשורה של קונטיינרים serverless. הוא סגור ללקוחות חדשים, והיום AWS מפנים אותם אל ECS Express Mode.</p>
<p>לקוד יש בית. איפה הוא שומר את ה-data?</p>`
      }
    },
    {
      h: { en: "Where does the data live?", he: "איפה ה-data נמצא?" },
      body: {
        en: `<p>This is the longest table, because data comes in many shapes. Don't memorize it. Read the left column first, as a list of questions that any system has to answer: files, disks, tables, queues, analytics. Then look up the names when you need them.</p>
<table>
<tr><th>Concept</th><th>AWS</th><th>Azure</th><th>GCP</th></tr>
<tr><td>Object storage</td><td>S3</td><td>Blob Storage</td><td>Cloud Storage (GCS)</td></tr>
<tr><td>Block disks</td><td>EBS</td><td>Managed Disks</td><td>Persistent Disk / Hyperdisk</td></tr>
<tr><td>Shared file (NFS/SMB)</td><td>EFS / FSx</td><td>Azure Files</td><td>Filestore</td></tr>
<tr><td>Managed SQL</td><td>RDS / Aurora</td><td>Azure SQL / Database for PostgreSQL</td><td>Cloud SQL / AlloyDB</td></tr>
<tr><td>NoSQL key-value/doc</td><td>DynamoDB</td><td>Cosmos DB</td><td>Firestore / Bigtable</td></tr>
<tr><td>Global SQL</td><td>Aurora DSQL</td><td>No direct match (Azure SQL with geo-replicas is closest)</td><td>Spanner</td></tr>
<tr><td>Cache</td><td>ElastiCache</td><td>Azure Managed Redis</td><td>Memorystore</td></tr>
<tr><td>Queue</td><td>SQS</td><td>Storage Queues / Service Bus</td><td>Cloud Tasks / Pub/Sub</td></tr>
<tr><td>Pub/sub &amp; events</td><td>SNS / EventBridge</td><td>Event Grid / Service Bus topics</td><td>Pub/Sub / Eventarc</td></tr>
<tr><td>Streaming / Kafka</td><td>Kinesis / MSK</td><td>Event Hubs (Kafka API)</td><td>Pub/Sub / Managed Kafka</td></tr>
<tr><td>Data warehouse</td><td>Redshift</td><td>Synapse / Fabric</td><td>BigQuery</td></tr>
</table>
<p>"The files are in Blob" is now solved: Blob is the S3 of Azure. The rows to be careful with are the queues and events. The names stand on the same line, but the delivery promises differ. SQS, for instance, is a queue that consumers pull from, while GCP Pub/Sub can push or be pulled, with different rules for ordering and retries. When you translate a design that depends on such a detail, read the guarantees and not only the name.</p>
<p>In the cache row, note that Azure's older product, Azure Cache for Redis, is being retired, and Microsoft directs its users to Azure Managed Redis.</p>
<p>What's left is everything around the application: who can reach it, who may touch it, and how you know what happened.</p>`,
        he: `<p>זו הטבלה הארוכה ביותר, כי ל-data יש הרבה צורות. אין צורך לשנן אותה. קרא קודם את העמודה הראשונה, כרשימה של שאלות שכל מערכת צריכה לענות עליהן: קבצים, דיסקים, טבלאות, תורים, אנליטיקה. את השמות מחפשים כשצריך.</p>
<table>
<tr><th>קונספט</th><th>AWS</th><th>Azure</th><th>GCP</th></tr>
<tr><td>Object storage</td><td>S3</td><td>Blob Storage</td><td>Cloud Storage (GCS)</td></tr>
<tr><td>דיסקים (block)</td><td>EBS</td><td>Managed Disks</td><td>Persistent Disk / Hyperdisk</td></tr>
<tr><td>File משותף (NFS/SMB)</td><td>EFS / FSx</td><td>Azure Files</td><td>Filestore</td></tr>
<tr><td>SQL מנוהל</td><td>RDS / Aurora</td><td>Azure SQL / Database for PostgreSQL</td><td>Cloud SQL / AlloyDB</td></tr>
<tr><td>NoSQL: מסמכים ו-key-value</td><td>DynamoDB</td><td>Cosmos DB</td><td>Firestore / Bigtable</td></tr>
<tr><td>SQL גלובלי</td><td>Aurora DSQL</td><td>אין מקבילה ישירה (הכי קרוב: Azure SQL עם geo-replicas)</td><td>Spanner</td></tr>
<tr><td>Cache</td><td>ElastiCache</td><td>Azure Managed Redis</td><td>Memorystore</td></tr>
<tr><td>תור</td><td>SQS</td><td>Storage Queues / Service Bus</td><td>Cloud Tasks / Pub/Sub</td></tr>
<tr><td>Pub/sub ו-events</td><td>SNS / EventBridge</td><td>Event Grid / Service Bus topics</td><td>Pub/Sub / Eventarc</td></tr>
<tr><td>Streaming / Kafka</td><td>Kinesis / MSK</td><td>Event Hubs (Kafka API)</td><td>Pub/Sub / Managed Kafka</td></tr>
<tr><td>Data warehouse</td><td>Redshift</td><td>Synapse / Fabric</td><td>BigQuery</td></tr>
</table>
<p>המשפט "הקבצים ב-Blob" נפתר: Blob הוא ה-S3 של Azure. השורות שצריך להיזהר בהן הן התורים וה-events. השמות עומדים באותה שורה, אבל ההבטחות לגבי מסירת ההודעות שונות. SQS, למשל, הוא תור שה-consumers מושכים ממנו (pull), ואילו ב-Pub/Sub של GCP אפשר גם push וגם pull, עם כללים אחרים לסדר ול-retries. כשמתרגמים ארכיטקטורה שתלויה בפרט כזה, קוראים את ההבטחות ולא רק את השם.</p>
<p>בשורת ה-cache שים לב שהמוצר הישן של Azure, שנקרא Azure Cache for Redis, נמצא בתהליך סגירה, ומיקרוסופט מפנה את המשתמשים שלו אל Azure Managed Redis.</p>
<p>נשאר כל מה שמסביב לאפליקציה: מי יכול להגיע אליה, למי מותר לגעת בה, ואיך יודעים מה קרה.</p>`
      }
    },
    {
      h: { en: "Who gets in, and who is watching?", he: "מי נכנס, ומי מסתכל?" },
      body: {
        en: `<p>The last table covers networking, permissions and operations. It holds the two names that stopped you in the meeting, NSG and Key Vault:</p>
<table>
<tr><th>Concept</th><th>AWS</th><th>Azure</th><th>GCP</th></tr>
<tr><td>Private network</td><td>VPC</td><td>VNet</td><td>VPC (global!)</td></tr>
<tr><td>Firewall rules</td><td>Security Groups / NACLs</td><td>NSGs</td><td>VPC firewall rules</td></tr>
<tr><td>L7 load balancer</td><td>ALB</td><td>Application Gateway / Front Door</td><td>HTTP(S) Load Balancer</td></tr>
<tr><td>L4 load balancer</td><td>NLB</td><td>Azure Load Balancer</td><td>Network LB</td></tr>
<tr><td>DNS</td><td>Route 53</td><td>Azure DNS</td><td>Cloud DNS</td></tr>
<tr><td>CDN</td><td>CloudFront</td><td>Front Door</td><td>Cloud CDN</td></tr>
<tr><td>IAM</td><td>IAM (users, roles, policies)</td><td>Entra ID + Azure RBAC</td><td>Cloud IAM (service accounts)</td></tr>
<tr><td>Secrets</td><td>Secrets Manager / SSM Parameter Store</td><td>Key Vault</td><td>Secret Manager</td></tr>
<tr><td>Keys (KMS)</td><td>KMS</td><td>Key Vault (keys) / Managed HSM</td><td>Cloud KMS</td></tr>
<tr><td>Metrics &amp; monitoring</td><td>CloudWatch</td><td>Azure Monitor</td><td>Cloud Monitoring</td></tr>
<tr><td>Logging</td><td>CloudWatch Logs</td><td>Log Analytics</td><td>Cloud Logging</td></tr>
<tr><td>Audit log</td><td>CloudTrail</td><td>Activity Log</td><td>Cloud Audit Logs</td></tr>
<tr><td>IaC (native)</td><td>CloudFormation / CDK</td><td>ARM / Bicep</td><td>Infrastructure Manager</td></tr>
</table>
<p>An NSG is a set of firewall rules, close to a security group. So "nothing works because of an NSG" is a sentence you've said many times, only with other letters. Key Vault is where secrets live, and in Azure it holds encryption keys as well.</p>
<p>Two rows here will help you in the first incident. "Metrics & monitoring" tells you how the system feels. "Audit log" tells you who changed it: CloudTrail, Activity Log or Cloud Audit Logs, depending on the cloud. People often look for the second answer in the first place, and find nothing.</p>
<p>One cell has an exclamation mark: the GCP VPC is global. It's the first sign that translating names isn't enough.</p>`,
        he: `<p>הטבלה האחרונה מכסה רשת, הרשאות ותפעול. נמצאים בה שני השמות שעצרו אותך בפגישה, NSG ו-Key Vault:</p>
<table>
<tr><th>קונספט</th><th>AWS</th><th>Azure</th><th>GCP</th></tr>
<tr><td>רשת פרטית</td><td>VPC</td><td>VNet</td><td>VPC (גלובלי!)</td></tr>
<tr><td>חוקי firewall</td><td>Security Groups / NACLs</td><td>NSGs</td><td>VPC firewall rules</td></tr>
<tr><td>Load balancer ב-L7</td><td>ALB</td><td>Application Gateway / Front Door</td><td>HTTP(S) Load Balancer</td></tr>
<tr><td>Load balancer ב-L4</td><td>NLB</td><td>Azure Load Balancer</td><td>Network LB</td></tr>
<tr><td>DNS</td><td>Route 53</td><td>Azure DNS</td><td>Cloud DNS</td></tr>
<tr><td>CDN</td><td>CloudFront</td><td>Front Door</td><td>Cloud CDN</td></tr>
<tr><td>IAM</td><td>IAM (users, roles, policies)</td><td>Entra ID + Azure RBAC</td><td>Cloud IAM (service accounts)</td></tr>
<tr><td>Secrets</td><td>Secrets Manager / SSM Parameter Store</td><td>Key Vault</td><td>Secret Manager</td></tr>
<tr><td>מפתחות (KMS)</td><td>KMS</td><td>Key Vault (keys) / Managed HSM</td><td>Cloud KMS</td></tr>
<tr><td>Metrics וניטור</td><td>CloudWatch</td><td>Azure Monitor</td><td>Cloud Monitoring</td></tr>
<tr><td>Logging</td><td>CloudWatch Logs</td><td>Log Analytics</td><td>Cloud Logging</td></tr>
<tr><td>Audit log</td><td>CloudTrail</td><td>Activity Log</td><td>Cloud Audit Logs</td></tr>
<tr><td>IaC מקורי</td><td>CloudFormation / CDK</td><td>ARM / Bicep</td><td>Infrastructure Manager</td></tr>
</table>
<p>NSG הוא אוסף חוקי firewall, קרוב ל-security group. כלומר, "שום דבר לא עובד בגלל NSG" הוא משפט שאמרת הרבה פעמים, רק באותיות אחרות. Key Vault הוא המקום של ה-secrets, וב-Azure הוא מחזיק גם מפתחות הצפנה.</p>
<p>שתי שורות כאן יעזרו לך בתקלה הראשונה. השורה "Metrics וניטור" אומרת איך המערכת מרגישה. השורה "Audit log" אומרת מי שינה אותה: CloudTrail, Activity Log או Cloud Audit Logs, לפי הענן. הרבה פעמים מחפשים את התשובה השנייה במקום הראשון, ולא מוצאים כלום.</p>
<p>בתא אחד יש סימן קריאה: ה-VPC של GCP הוא גלובלי. זה הסימן הראשון לכך שלא מספיק לתרגם שמות.</p>`
      }
    },
    {
      h: { en: "Same words, different maps", he: "אותן מילים, מפות שונות" },
      body: {
        en: `<p>Names are the easy part. What takes time is that each cloud has its own <strong>mental model</strong>, and three differences matter most.</p>
<p>The first is how things are organized. In AWS you have Organization → OU → Account, and the account is the hard wall between systems. Azure has Tenant (Entra ID) → Management Group → Subscription → <em>Resource Group</em>. GCP has Organization → Folder → <em>Project</em>. If you're looking for "the place where my team's things live and are billed", it's the account, the subscription and the project.</p>
<p>The second is how far a network reaches. An AWS VPC and an Azure VNet belong to one region, so connecting two regions takes work, such as peering. A GCP VPC is <em>global</em> with regional subnets, and two regions in it are already connected.</p>
<p>The third is identity. Azure is built on Entra ID (formerly Azure AD), so signing people in with SSO is native. AWS adds it with IAM Identity Center. GCP leans on Google accounts and Workspace.</p>
<blockquote>💡 Real world: when people switch clouds, they lose the most time on IAM and networking, not on compute. A VM is a VM. "Why can't my pod reach the database?" is where the week goes.</blockquote>
<p>Listen to that opening sentence again: a serverless container, object storage, a secret store, and a firewall rule that blocks traffic. You could have helped in that meeting. For your first day on a new cloud, run its "whoami" command, find your account, subscription or project, and then read how its network and permissions work. The best next stops are <a href="#/lesson/net-vpc">the VPC lesson</a> and <a href="#/lesson/cloud-iam-security">cloud IAM</a>.</p>`,
        he: `<p>השמות הם החלק הקל. מה שלוקח זמן הוא שלכל ענן יש <strong>מודל מנטלי</strong> משלו, ושלושה הבדלים חשובים יותר מכולם.</p>
<p>ההבדל הראשון הוא איך מסדרים דברים. ב-AWS יש Organization ← OU ← Account, וה-account הוא הקיר הקשיח בין מערכות. ב-Azure יש Tenant (Entra ID) ← Management Group ← Subscription ← <em>Resource Group</em>. ב-GCP יש Organization ← Folder ← <em>Project</em>. אם אתה מחפש את "המקום שבו הדברים של הצוות שלי נמצאים ומחויבים", אלה ה-account, ה-subscription וה-project.</p>
<p>ההבדל השני הוא עד לאן מגיעה רשת. VPC ב-AWS ו-VNet ב-Azure שייכים ל-region אחד (regional), ולכן חיבור בין שני regions דורש עבודה, למשל peering. VPC ב-GCP הוא <em>גלובלי</em>, עם subnets לכל region, ושני regions בתוכו כבר מחוברים.</p>
<p>ההבדל השלישי הוא זהות. Azure בנוי על Entra ID (לשעבר Azure AD), ולכן כניסה של אנשים עם SSO מובנית בו. ב-AWS מוסיפים את זה עם IAM Identity Center. ב-GCP נשענים על חשבונות Google ועל Workspace.</p>
<blockquote>💡 Real world: כשעוברים ענן, רוב הזמן הולך על IAM ועל רשת, לא על compute. VM הוא VM. "למה ה-pod שלי לא מגיע ל-DB?" זו השאלה שאוכלת את השבוע.</blockquote>
<p>עכשיו קרא שוב את המשפט מהפתיחה: קונטיינר serverless, אחסון אובייקטים, כספת סודות, וחוק firewall שחוסם תעבורה. יכולת לעזור בפגישה הזו. ביום הראשון בענן חדש מריצים את פקודת ה-"whoami" שלו, מוצאים את ה-account, ה-subscription או ה-project שלך, ואז קוראים איך עובדות בו הרשת וההרשאות. התחנות הבאות הטובות ביותר הן <a href="#/lesson/net-vpc">השיעור על VPC</a> ו-<a href="#/lesson/cloud-iam-security">IAM בענן</a>.</p>`
      }
    }
  ],
  handsOn: [
    { cmd: "aws sts get-caller-identity", what: { en: "AWS 'whoami' — which account and role am I using right now?", he: "ה-\"whoami\" של AWS — באיזה account ו-role אני משתמש עכשיו?" } },
    { cmd: "az account show -o table", what: { en: "Azure 'whoami' — current tenant and subscription.", he: "ה-\"whoami\" של Azure — ה-tenant וה-subscription הנוכחיים." } },
    { cmd: "gcloud config list && gcloud projects list", what: { en: "GCP 'whoami' — active account and project.", he: "ה-\"whoami\" של GCP — החשבון והפרויקט הפעילים." } },
    { cmd: "aws s3 ls; az storage account list -o table; gcloud storage ls", what: { en: "Same concept, three CLIs: list object storage.", he: "אותו קונספט, שלושה CLIs: רשימת object storage." } }
  ],
  mnemonic: {
    en: "\"S3 = Blob = GCS, EC2 = VM = GCE, EKS/AKS/GKE — the K is always Kubernetes.\" Hierarchy: AWS Account, Azure Resource Group, GCP Project.",
    he: "\"S3 = Blob = GCS, EC2 = VM = GCE, EKS/AKS/GKE — ה-K תמיד Kubernetes.\" היררכיה: ב-AWS זה Account, ב-Azure זה Resource Group, ב-GCP זה Project."
  },
  pitfalls: [
    { en: "Assuming 'equivalent' means identical: SQS is a pull queue, GCP Pub/Sub is push-or-pull with different ordering and retry semantics. Read the guarantees, not just the name.", he: "להניח ש\"מקביל\" זה זהה: SQS זה תור pull, ו-Pub/Sub של GCP זה push או pull עם סמנטיקה שונה של ordering ו-retries. קוראים את ההבטחות, לא רק את השם." },
    { en: "Using one AWS account for prod, staging and dev. The account is the blast-radius boundary — use separate accounts via AWS Organizations.", he: "להשתמש ב-account אחד של AWS לפרוד, staging ו-dev. ה-account הוא גבול ה-blast radius — תשתמש ב-accounts נפרדים דרך AWS Organizations." },
    { en: "Confusing Azure Entra ID roles (directory: who can manage users) with Azure RBAC roles (resources: who can manage VMs).", he: "לבלבל בין roles של Entra ID (directory: מי מנהל משתמשים) לבין roles של Azure RBAC (משאבים: מי מנהל VMs)." }
  ],
  interview: [
    {
      q: { en: "You know AWS well. How would you ramp up on GCP in a week?", he: "אתה מכיר AWS טוב. איך תיכנס ל-GCP בשבוע?" },
      a: { en: "Map concepts (Project ≈ Account, GCS ≈ S3, GKE ≈ EKS), then focus on what's different: global VPCs, IAM bindings on resources with service accounts and Workload Identity, and the project/folder hierarchy. Then deploy something end-to-end with Terraform to hit the real friction.", he: "ממפה קונספטים (Project ≈ Account, GCS ≈ S3, GKE ≈ EKS), ואז מתמקד במה ששונה: VPC גלובלי, IAM bindings על משאבים עם service accounts ו-Workload Identity, וההיררכיה של project/folder. ואז מעלה משהו end-to-end עם Terraform כדי להיתקל בחיכוך האמיתי." }
    },
    {
      q: { en: "What's the equivalent of an AWS account in Azure?", he: "מה המקבילה ל-AWS account ב-Azure?" },
      a: { en: "Closest is a Subscription — it's the billing and quota boundary. Resource Groups are a finer grouping inside it with no strong AWS equivalent (tags or CloudFormation stacks come closest).", he: "הכי קרוב זה Subscription — גבול ה-billing וה-quota. Resource Groups הם קיבוץ עדין יותר בתוכו בלי מקבילה חזקה ב-AWS (tags או CloudFormation stacks הכי קרובים)." }
    }
  ],
  quiz: [
    {
      q: { en: "The Azure equivalent of AWS S3 is:", he: "המקבילה ב-Azure ל-S3 של AWS היא:" },
      options: [
        { en: "Azure Files", he: "Azure Files" },
        { en: "Managed Disks", he: "Managed Disks" },
        { en: "Blob Storage", he: "Blob Storage" },
        { en: "Cosmos DB", he: "Cosmos DB" }
      ],
      answer: 2,
      explain: { en: "Blob Storage is object storage. Azure Files is SMB/NFS file shares, Managed Disks are block storage.", he: "Blob Storage זה object storage. Azure Files זה file shares ב-SMB/NFS, ו-Managed Disks זה block storage." }
    },
    {
      q: { en: "Which cloud's VPC spans all regions by default?", he: "ה-VPC של איזה ענן משתרע על כל ה-regions כברירת מחדל?" },
      options: [
        { en: "AWS", he: "AWS" },
        { en: "Azure", he: "Azure" },
        { en: "GCP", he: "GCP" },
        { en: "All of them", he: "כולם" }
      ],
      answer: 2,
      explain: { en: "GCP VPCs are global with regional subnets. AWS VPCs and Azure VNets are regional and need peering/transit to connect regions.", he: "VPC ב-GCP הוא גלובלי עם subnets אזוריים. VPC ב-AWS ו-VNet ב-Azure הם regional וצריכים peering/transit כדי לחבר regions." }
    },
    {
      q: { en: "Where would you look to find out who deleted a security group in AWS yesterday?", he: "איפה תחפש מי מחק security group ב-AWS אתמול?" },
      options: [
        { en: "CloudWatch Metrics", he: "CloudWatch Metrics" },
        { en: "CloudTrail", he: "CloudTrail" },
        { en: "VPC Flow Logs", he: "VPC Flow Logs" },
        { en: "AWS Config Rules only", he: "רק AWS Config Rules" }
      ],
      answer: 1,
      explain: { en: "CloudTrail records API calls (who, what, when, from where). Azure: Activity Log. GCP: Cloud Audit Logs. Flow Logs record network traffic, not API calls.", he: "CloudTrail מתעד קריאות API (מי, מה, מתי, מאיפה). ב-Azure: Activity Log. ב-GCP: Cloud Audit Logs. Flow Logs מתעדים תעבורת רשת, לא קריאות API." }
    },
    {
      q: { en: "GKE, AKS and EKS are all:", he: "GKE, AKS ו-EKS הם כולם:" },
      options: [
        { en: "Key management services", he: "שירותי ניהול מפתחות" },
        { en: "Managed Kubernetes services", he: "שירותי Kubernetes מנוהלים" },
        { en: "Event buses", he: "Event buses" },
        { en: "Edge key-value stores", he: "Key-value stores ב-edge" }
      ],
      answer: 1,
      explain: { en: "The K is Kubernetes: Google/Azure/Elastic Kubernetes Service.", he: "ה-K זה Kubernetes: Google/Azure/Elastic Kubernetes Service." }
    }
  ],
  related: ["cloud-storage", "cloud-iam-security", "net-vpc"]
});

window.INFRA.lessons.push({
  id: "cloud-storage",
  track: "cloud",
  order: 4,
  icon: "🗄️",
  level: 2,
  minutes: 11,
  title: { en: "Cloud Storage: Object, Block, File", he: "אחסון בענן: Object, Block, File" },
  tldr: {
    en: "Object storage is an infinite key→blob warehouse over HTTP, block storage is a virtual hard drive for one VM, file storage is a shared network folder — pick by access pattern, then tier by temperature.",
    he: "Object storage זה מחסן אינסופי של key←blob מעל HTTP, block storage זה דיסק וירטואלי ל-VM אחד, file storage זו תיקייה משותפת ברשת — בוחרים לפי דפוס הגישה, ואז מחלקים ל-tiers לפי \"טמפרטורה\"."
  },
  intro: {
    en: `<p>A teammate opens a pull request with a clever idea. The database disk is getting expensive, and S3 costs about a third as much per gigabyte, so why not mount a bucket and keep the PostgreSQL files there?</p>
<p>The price is right and the idea is still wrong, and explaining why is a good way to understand cloud storage. In this lesson we'll meet the three kinds of storage, see what "11 nines" does and doesn't promise, and learn how to pay less for old data. At the end we'll come back to the pull request with a better way to save money.</p>`,
    he: `<p>חבר צוות פותח pull request עם רעיון מתוחכם. הדיסק של ה-database מתייקר, ו-S3 עולה בערך שליש לכל GB, אז למה לא לעשות mount ל-bucket ולשמור שם את הקבצים של PostgreSQL?</p>
<p>המחיר נכון, והרעיון עדיין שגוי, וההסבר למה הוא דרך טובה להבין אחסון בענן. בשיעור הזה נכיר את שלושת סוגי האחסון, נראה מה "11 תשיעיות" מבטיחות ומה לא, ונלמד לשלם פחות על data ישן. בסוף נחזור ל-pull request עם דרך טובה יותר לחסוך.</p>`
  },
  analogy: {
    en: "Object storage is a giant coat check: you hand over a whole coat, get a ticket (the key), and get the whole coat back — you can't swap one button. Block storage is your own desk drawer: fast, you can rearrange any item, but it's attached to your desk only. File storage is the office shared cabinet: everyone can open the same folders at once, but you queue at it on busy days.",
    he: "Object storage זה מלתחה ענקית: נותנים מעיל שלם, מקבלים פתק (ה-key), ומקבלים את המעיל השלם בחזרה — אי אפשר להחליף כפתור אחד. Block storage זו המגירה שלך בשולחן: מהיר, אפשר לסדר כל פריט, אבל היא מחוברת רק לשולחן שלך. File storage זה הארון המשותף במשרד: כולם פותחים את אותן תיקיות בו-זמנית, אבל בימים עמוסים יש תור."
  },
  sections: [
    {
      h: { en: "Three ways to keep a byte", he: "שלוש דרכים לשמור בייט" },
      body: {
        en: `<p>Clouds offer three kinds of storage, and they differ in how you talk to them. <strong>Object</strong> storage is a service you call over HTTP: give me the thing under this key. <strong>Block</strong> storage is a raw disk attached to a machine, and you put a filesystem on it. <strong>File</strong> storage is a shared folder that many machines mount.</p>
<p>Everything else in the table follows from that one difference:</p>
<table>
<tr><th></th><th>Object</th><th>Block</th><th>File</th></tr>
<tr><td>AWS / Azure / GCP</td><td>S3 / Blob / GCS</td><td>EBS / Managed Disks / Persistent Disk</td><td>EFS / Azure Files / Filestore</td></tr>
<tr><td>Interface</td><td>HTTP API (PUT/GET key)</td><td>Raw disk, you put a filesystem on it</td><td>NFS / SMB mount</td></tr>
<tr><td>Attach to</td><td>Anything with network</td><td>One VM (mostly), same AZ</td><td>Many VMs/pods at once</td></tr>
<tr><td>Latency</td><td>~10-100 ms per request</td><td>sub-ms to ~1 ms</td><td>~1-10 ms</td></tr>
<tr><td>Scale</td><td>Practically unlimited</td><td>Up to 16-64 TiB per volume</td><td>Petabytes, elastic</td></tr>
<tr><td>Price (approx, per GB-month)</td><td>~$0.023</td><td>~$0.08 (gp3)</td><td>~$0.30 (EFS standard)</td></tr>
<tr><td>Use for</td><td>Backups, media, data lakes, static sites, logs</td><td>DB data dirs, boot disks</td><td>Shared content, legacy apps, ML datasets</td></tr>
</table>
<p>The price row is what tempted our teammate. The reason it can't work is that objects are <strong>immutable</strong>. To change one byte, you rewrite the whole object. A database changes small pieces of its files all day long and expects each change to take about a millisecond, so Postgres can't run on S3. For 50 PB of logs, which are written once and rarely read, S3 is exactly right.</p>
<p>Before we trust it with those logs, let's see how safe they are there.</p>`,
        he: `<p>בענן יש שלושה סוגי אחסון, והם נבדלים בדרך שבה מדברים איתם. <strong>Object</strong> storage הוא שירות שקוראים לו ב-HTTP: תן לי את מה ששמור תחת ה-key הזה. <strong>Block</strong> storage הוא דיסק גולמי שמחובר למכונה, ושמים עליו filesystem. <strong>File</strong> storage הוא תיקייה משותפת שהרבה מכונות עושות לה mount.</p>
<p>כל שאר הטבלה נובע מההבדל הזה:</p>
<table>
<tr><th></th><th>Object</th><th>Block</th><th>File</th></tr>
<tr><td>AWS / Azure / GCP</td><td>S3 / Blob / GCS</td><td>EBS / Managed Disks / Persistent Disk</td><td>EFS / Azure Files / Filestore</td></tr>
<tr><td>ממשק</td><td>HTTP API (PUT/GET לפי key)</td><td>דיסק גולמי, שמים עליו filesystem</td><td>mount של NFS / SMB</td></tr>
<tr><td>מחובר ל</td><td>כל דבר עם רשת</td><td>VM אחד (ברוב המקרים), באותו AZ</td><td>הרבה VMs/pods במקביל</td></tr>
<tr><td>Latency</td><td>~10-100 ms לבקשה</td><td>פחות מ-ms עד ~1 ms</td><td>~1-10 ms</td></tr>
<tr><td>סקייל</td><td>כמעט אינסופי</td><td>עד 16-64 TiB ל-volume</td><td>פטה-בייטים, אלסטי</td></tr>
<tr><td>מחיר (בערך, ל-GB לחודש)</td><td>~$0.023</td><td>~$0.08 (gp3)</td><td>~$0.30 (EFS standard)</td></tr>
<tr><td>משמש ל</td><td>Backups, מדיה, data lakes, אתרים סטטיים, לוגים</td><td>תיקיית data של DB, דיסקי boot</td><td>תוכן משותף, אפליקציות legacy, datasets ל-ML</td></tr>
</table>
<p>שורת המחיר היא זו שפיתתה את חבר הצוות. הרעיון לא עובד כי objects הם <strong>immutable</strong>: כדי לשנות בייט אחד כותבים מחדש את כל האובייקט. database משנה חתיכות קטנות מהקבצים שלו כל היום, ומצפה שכל שינוי ייקח בערך מילישנייה, ולכן אי אפשר להריץ Postgres על S3. ל-50 PB של לוגים, שנכתבים פעם אחת וכמעט לא נקראים, S3 הוא בדיוק הדבר הנכון.</p>
<p>לפני שמפקידים שם את הלוגים, כדאי לבדוק כמה הם בטוחים.</p>`
      }
    },
    {
      h: { en: "What do 11 nines promise?", he: "מה 11 תשיעיות מבטיחות?" },
      body: {
        en: `<p>Two words sound alike and answer different questions. <strong>Durability</strong> asks whether your data still exists. <strong>Availability</strong> asks whether you can read it <em>right now</em>.</p>
<p>S3 Standard is designed for <strong>99.999999999%</strong> durability, the famous 11 nines. In practice: store 10 million objects, and expect to lose one every ~10,000 years. It gets there by keeping copies in ≥3 AZs and constantly checking checksums and repairing.</p>
<p>Its availability is designed for 99.99%, which allows about 52 minutes of errors a year, and the SLA promises 99.9%. S3 One Zone-IA has the same 11 nines on paper, but it lives in a single AZ, so a disaster there can destroy the data.</p>
<p>Disks play in another league. An EBS gp3 volume has a durability of about 99.8-99.9% a year, meaning that 0.1-0.2% of volumes fail annually. An io2 volume reaches 99.999%. With many disks, some will fail, and that's why <strong>you take snapshots of EBS volumes</strong>. The snapshots are stored in S3.</p>
<blockquote>⚠️ Production tip: 11 nines don't protect you from <code>aws s3 rm --recursive</code>. The cloud keeps your mistakes just as faithfully as your data. Turn on <strong>versioning</strong>, MFA delete or Object Lock for anything you can't afford to lose.</blockquote>
<p>The data is safe, then. The next question is how much you pay to keep it for years.</p>`,
        he: `<p>שתי מילים נשמעות דומה ועונות על שאלות שונות. <strong>Durability</strong> שואלת אם ה-data עדיין קיים. <strong>Availability</strong> שואלת אם אפשר לקרוא אותו <em>עכשיו</em>.</p>
<p>S3 Standard מתוכנן ל-durability של <strong>99.999999999%</strong>, אלה 11 התשיעיות המפורסמות. בפועל: אם שומרים 10 מיליון אובייקטים, מצפים לאבד אחד כל ~10,000 שנה. מגיעים לזה עם עותקים ב-≥3 AZs, ועם בדיקת checksum ותיקון כל הזמן.</p>
<p>ה-availability שלו מתוכנן ל-99.99%, כלומר עד בערך 52 דקות של שגיאות בשנה, וה-SLA מבטיח 99.9%. ל-S3 One Zone-IA יש אותן 11 תשיעיות על הנייר, אבל הוא חי ב-AZ אחד, ואסון שם יכול למחוק את ה-data.</p>
<p>דיסקים משחקים בליגה אחרת. ל-volume מסוג EBS gp3 יש durability של בערך 99.8-99.9% בשנה, כלומר 0.1-0.2% מה-volumes נכשלים בכל שנה. io2 מגיע ל-99.999%. כשיש הרבה דיסקים, חלקם ייכשלו, ולכן <strong>עושים snapshots ל-EBS volumes</strong>. ה-snapshots עצמם נשמרים ב-S3.</p>
<blockquote>⚠️ Production tip: 11 תשיעיות לא מגינות עליך מ-<code>aws s3 rm --recursive</code>. הענן שומר על הטעויות שלך באותה נאמנות שבה הוא שומר על ה-data. הפעל <strong>versioning</strong>, MFA delete או Object Lock לכל מה שאסור לאבד.</blockquote>
<p>אז ה-data בטוח. השאלה הבאה היא כמה משלמים כדי לשמור אותו שנים.</p>`
      }
    },
    {
      h: { en: "Paying less for cold data", he: "לשלם פחות על data קר" },
      body: {
        en: `<p>Most data is read often in its first days and almost never after that. Object storage lets the price follow this pattern: the colder the class, the less you pay to keep the data, and the more you pay (in money or in waiting) to read it.</p>
<table>
<tr><th>S3 class</th><th>~$/GB-month</th><th>Retrieval</th></tr>
<tr><td>Standard</td><td>0.023</td><td>instant, free</td></tr>
<tr><td>Standard-IA (min 30 days)</td><td>0.0125</td><td>instant, $0.01/GB</td></tr>
<tr><td>Glacier Instant Retrieval</td><td>0.004</td><td>instant, $0.03/GB</td></tr>
<tr><td>Glacier Deep Archive (min 180 days)</td><td>0.00099</td><td>12-48 hours</td></tr>
</table>
<p>Look at both ends. Deep Archive costs about a twentieth of Standard, but a read takes 12-48 hours, so it fits data you keep because you must. The minimums matter too: delete an object earlier, and you still pay for the full period.</p>
<p>Other clouds have the same ladder with other names. Azure has Hot / Cool / Cold / Archive, and GCP has Standard / Nearline / Coldline / Archive.</p>
<p>Nobody moves objects by hand. You write a lifecycle rule once, and the bucket follows it. This one lets logs cool down gradually:</p>
<pre>{ "Rules": [{
  "ID": "logs-aging", "Status": "Enabled",
  "Filter": { "Prefix": "logs/" },
  "Transitions": [
    { "Days": 30,  "StorageClass": "STANDARD_IA" },
    { "Days": 90,  "StorageClass": "GLACIER_IR" },
    { "Days": 365, "StorageClass": "DEEP_ARCHIVE" } ],
  "Expiration": { "Days": 2555 } }] }</pre>
<p>After 30 days the logs move to Standard-IA, after 90 to Glacier Instant Retrieval, after a year to Deep Archive, and after 2,555 days (7 years) they are deleted. If you don't know how the data will be read, <strong>S3 Intelligent-Tiering</strong> moves objects for you, for a small monitoring fee.</p>
<p>That takes care of files. A disk can't be put on ice while a database is using it, so there we save differently.</p>`,
        he: `<p>את רוב ה-data קוראים הרבה בימים הראשונים, וכמעט אף פעם אחר כך. ב-object storage המחיר יכול לעקוב אחרי הדפוס הזה: ככל שה-class קר יותר, משלמים פחות על השמירה, ויותר (בכסף או בהמתנה) על הקריאה.</p>
<table>
<tr><th>S3 class</th><th>~$ ל-GB לחודש</th><th>שליפה</th></tr>
<tr><td>Standard</td><td>0.023</td><td>מיידית, בחינם</td></tr>
<tr><td>Standard-IA (מינימום 30 יום)</td><td>0.0125</td><td>מיידית, $0.01 ל-GB</td></tr>
<tr><td>Glacier Instant Retrieval</td><td>0.004</td><td>מיידית, $0.03 ל-GB</td></tr>
<tr><td>Glacier Deep Archive (מינימום 180 יום)</td><td>0.00099</td><td>12-48 שעות</td></tr>
</table>
<p>הסתכל על שני הקצוות. Deep Archive עולה בערך חלק אחד מעשרים של Standard, אבל קריאה לוקחת 12-48 שעות, ולכן הוא מתאים ל-data ששומרים כי חייבים. גם המינימום חשוב: אם מוחקים אובייקט מוקדם יותר, משלמים בכל זאת על התקופה המלאה.</p>
<p>בעננים האחרים יש אותו סולם בשמות אחרים. ב-Azure יש Hot / Cool / Cold / Archive, וב-GCP יש Standard / Nearline / Coldline / Archive.</p>
<p>אף אחד לא מעביר אובייקטים ביד. כותבים lifecycle rule פעם אחת, וה-bucket פועל לפיו. הכלל הזה מקרר לוגים בהדרגה:</p>
<pre>{ "Rules": [{
  "ID": "logs-aging", "Status": "Enabled",
  "Filter": { "Prefix": "logs/" },
  "Transitions": [
    { "Days": 30,  "StorageClass": "STANDARD_IA" },
    { "Days": 90,  "StorageClass": "GLACIER_IR" },
    { "Days": 365, "StorageClass": "DEEP_ARCHIVE" } ],
  "Expiration": { "Days": 2555 } }] }</pre>
<p>אחרי 30 יום הלוגים עוברים ל-Standard-IA, אחרי 90 ל-Glacier Instant Retrieval, אחרי שנה ל-Deep Archive, ואחרי 2,555 ימים (7 שנים) הם נמחקים. אם אתה לא יודע איך יקראו את ה-data, השירות <strong>S3 Intelligent-Tiering</strong> מזיז אובייקטים בשבילך תמורת עמלת ניטור קטנה.</p>
<p>זה מטפל בקבצים. דיסק אי אפשר להקפיא בזמן ש-database עובד עליו, ולכן שם חוסכים אחרת.</p>`
      }
    },
    {
      h: { en: "The disk that is really a network", he: "הדיסק שהוא בעצם רשת" },
      body: {
        en: `<p>A cloud disk isn't inside your machine. It's attached over the network, and you buy its speed explicitly. Two numbers describe it: IOPS, how many operations a second, and throughput, how many megabytes a second.</p>
<p>An EBS <strong>gp3</strong> volume starts with 3,000 IOPS and 125 MB/s at any size, and you can pay for more, up to 80,000 IOPS and 2,000 MiB/s. For heavy databases, <strong>io2</strong> goes up to 256,000 IOPS on Nitro-based instances, with sub-ms latency. Check the machine as well: every instance has its own cap on EBS bandwidth, so a tiny instance can't drive a huge disk.</p>
<p>Block volumes are also <strong>zonal</strong>. A volume in <code>eu-central-1a</code> can't attach to a VM in <code>1b</code>. In Kubernetes this explains a well-known mystery: a node dies, and its StatefulSet pod stays Pending, because the PersistentVolume is stuck in the other AZ. Azure ZRS disks and GCP regional PDs copy the data across zones to avoid that.</p>
<blockquote>💡 Real world: moving from gp2 to gp3 usually saves about 20% with the same performance or better. It's one of the easiest FinOps wins, and <code>aws ec2 modify-volume</code> does it online.</blockquote>
<p>And this is the answer to the pull request. The database stays on block storage, where it can change a few bytes quickly. To cut the bill, move the volume to gp3, and send old backups and logs to S3 with a lifecycle rule.</p>
<p>Choose by access pattern first and by price second. To see what IOPS and latency mean on a real disk, continue to <a href="#/lesson/storage-io">storage and I/O</a>. To see what else hides in the bill, go to <a href="#/lesson/cloud-finops">FinOps</a>.</p>`,
        he: `<p>דיסק בענן לא נמצא בתוך המכונה שלך. הוא מחובר אליה דרך הרשת, ואת המהירות שלו קונים במפורש. שני מספרים מתארים אותה: IOPS, כמה פעולות בשנייה, ו-throughput, כמה מגה-בייטים בשנייה.</p>
<p>EBS volume מסוג <strong>gp3</strong> מתחיל עם 3,000 IOPS ו-125 MB/s בכל גודל, ואפשר לשלם על יותר, עד 80,000 IOPS ו-2,000 MiB/s. ל-DBs כבדים, <strong>io2</strong> מגיע עד 256,000 IOPS ב-instances מבוססי Nitro, עם latency מתחת ל-ms. בדוק גם את המכונה: לכל instance יש תקרת EBS bandwidth משלו, ולכן instance קטנטן לא יכול לנצל דיסק ענק.</p>
<p>block volumes הם גם <strong>zonal</strong>. volume ב-<code>eu-central-1a</code> לא יכול להתחבר ל-VM ב-<code>1b</code>. ב-Kubernetes זה מסביר תעלומה מוכרת: node מת, וה-pod של ה-StatefulSet שלו נשאר Pending, כי ה-PersistentVolume תקוע ב-AZ האחר. דיסקים מסוג ZRS ב-Azure ו-regional PD ב-GCP מעתיקים את ה-data בין zones כדי למנוע את זה.</p>
<blockquote>💡 Real world: מעבר מ-gp2 ל-gp3 חוסך בדרך כלל כ-20%, עם אותם ביצועים או טובים יותר. זה אחד ה-FinOps wins הקלים ביותר, והפקודה <code>aws ec2 modify-volume</code> עושה את זה online.</blockquote>
<p>וזו גם התשובה ל-pull request. ה-database נשאר על block storage, שם הוא יכול לשנות כמה בייטים במהירות. כדי להקטין את החשבון, מעבירים את ה-volume ל-gp3, ושולחים backups ולוגים ישנים ל-S3 עם lifecycle rule.</p>
<p>בוחרים קודם לפי דפוס הגישה, ורק אחר כך לפי המחיר. כדי לראות מה IOPS ו-latency אומרים על דיסק אמיתי, המשך לשיעור על <a href="#/lesson/storage-io">אחסון ו-I/O</a>. מה עוד מסתתר בחשבון תגלה בשיעור על <a href="#/lesson/cloud-finops">FinOps</a>.</p>`
      }
    }
  ],
  handsOn: [
    { cmd: "aws s3 cp ./backup.tar.gz s3://my-bucket/backups/ --storage-class STANDARD_IA", what: { en: "Upload straight into a cheaper tier.", he: "העלאה ישירות ל-tier זול יותר." } },
    { cmd: "aws s3api put-bucket-versioning --bucket my-bucket --versioning-configuration Status=Enabled", what: { en: "Turn on versioning so deletes and overwrites are recoverable.", he: "מפעיל versioning כדי שמחיקות ודריסות יהיו הפיכות." } },
    { cmd: "aws ec2 modify-volume --volume-id vol-0123456789abcdef0 --volume-type gp3 --iops 6000 --throughput 250", what: { en: "Convert a disk to gp3 and raise IOPS online, no downtime.", he: "ממיר דיסק ל-gp3 ומעלה IOPS אונליין, בלי downtime." } },
    { cmd: "fio --name=randread --rw=randread --bs=4k --size=1G --iodepth=32 --runtime=30 --direct=1", what: { en: "Benchmark the random-read IOPS your block volume actually delivers.", he: "בנצ'מרק ל-IOPS של קריאה רנדומלית שה-volume באמת נותן." } }
  ],
  mnemonic: {
    en: "\"Object = Online warehouse, Block = Boot disk, File = Folder for everyone.\" And: Durability = Don't lose it; Availability = Access it now.",
    he: "\"Object = מחסן ברשת, Block = דיסק של מחשב אחד, File = תיקייה של כולם.\" ו-Durability = לא לאבד; Availability = לגשת עכשיו."
  },
  pitfalls: [
    { en: "Putting a database on EFS/NFS for 'shared storage'. Latency and locking semantics will hurt; use block storage and DB-level replication.", he: "לשים DB על EFS/NFS בשביל \"אחסון משותף\". ה-latency וסמנטיקת ה-locking יכאיבו; משתמשים ב-block storage ורפליקציה ברמת ה-DB." },
    { en: "Moving millions of tiny objects to Glacier: per-object transition fees and minimum-size billing can cost more than you save.", he: "להעביר מיליוני אובייקטים קטנטנים ל-Glacier: עמלות מעבר לכל אובייקט וחיוב לפי גודל מינימלי יכולים לעלות יותר ממה שחוסכים." },
    { en: "Forgetting orphaned EBS volumes and old snapshots after deleting VMs — silent money leaks.", he: "לשכוח EBS volumes יתומים ו-snapshots ישנים אחרי מחיקת VMs — דליפות כסף שקטות." }
  ],
  interview: [
    {
      q: { en: "S3 has 11 nines of durability. Do I still need backups?", he: "ל-S3 יש 11 תשיעיות של durability. אני עדיין צריך backups?" },
      a: { en: "Yes. Durability protects against hardware loss, not against deletion, overwrite, ransomware, a compromised IAM key, or a region-wide issue. Use versioning, Object Lock, cross-region or cross-account replication, and test restores.", he: "כן. Durability מגן מפני אובדן חומרה, לא מפני מחיקה, דריסה, ransomware, IAM key שנפרץ, או בעיה ברמת region. משתמשים ב-versioning, Object Lock, רפליקציה cross-region או cross-account, ובודקים restore." }
    },
    {
      q: { en: "Why might a StatefulSet pod stay Pending after its node fails?", he: "למה pod של StatefulSet יכול להישאר Pending אחרי שה-node שלו נפל?" },
      a: { en: "Its PersistentVolume is a zonal block disk (EBS/PD). The scheduler must place the pod in the same AZ; if there's no capacity there, it stays Pending. Fixes: capacity in every AZ, regional disks, or app-level replication.", he: "ה-PersistentVolume שלו הוא דיסק block זונלי (EBS/PD). ה-scheduler חייב לשים את ה-pod באותו AZ; אם אין שם קיבולת, הוא נשאר Pending. פתרונות: קיבולת בכל AZ, דיסקים regional, או רפליקציה ברמת האפליקציה." }
    }
  ],
  quiz: [
    {
      q: { en: "You need a disk for a PostgreSQL data directory. Best choice?", he: "צריך דיסק לתיקיית ה-data של PostgreSQL. מה הכי מתאים?" },
      options: [
        { en: "S3 mounted with a FUSE driver", he: "S3 עם mount דרך FUSE" },
        { en: "Block storage (EBS gp3/io2, Managed Disk, PD)", he: "Block storage (EBS gp3/io2, Managed Disk, PD)" },
        { en: "EFS shared across all app servers", he: "EFS משותף לכל שרתי האפליקציה" },
        { en: "Glacier Instant Retrieval", he: "Glacier Instant Retrieval" }
      ],
      answer: 1,
      explain: { en: "Databases need low-latency random I/O and in-place writes — that's block storage. Object storage is immutable and slow per-request; NFS adds latency and locking issues.", he: "DBs צריכים I/O רנדומלי עם latency נמוך וכתיבה במקום — זה block storage. Object storage הוא immutable ואיטי לכל בקשה; NFS מוסיף latency ובעיות locking." }
    },
    {
      q: { en: "'11 nines' in S3 refers to:", he: "\"11 תשיעיות\" ב-S3 מתייחס ל:" },
      options: [
        { en: "Availability — S3 is never down", he: "Availability — S3 אף פעם לא נופל" },
        { en: "Durability — probability of not losing an object", he: "Durability — ההסתברות לא לאבד אובייקט" },
        { en: "The SLA refund percentage", he: "אחוז ההחזר ב-SLA" },
        { en: "Read latency in nanoseconds", he: "Latency של קריאה בננו-שניות" }
      ],
      answer: 1,
      explain: { en: "Durability is 11 nines; availability for S3 Standard is designed at 99.99% with a 99.9% SLA.", he: "Durability זה 11 תשיעיות; ה-availability של S3 Standard מתוכנן ל-99.99% עם SLA של 99.9%." }
    },
    {
      q: { en: "Compliance requires keeping audit logs 7 years; they're almost never read. Cheapest correct approach?", he: "רגולציה מחייבת לשמור audit logs 7 שנים; כמעט אף פעם לא קוראים אותם. מה הגישה הכי זולה ונכונה?" },
      options: [
        { en: "Keep them in S3 Standard forever", he: "להשאיר אותם ב-S3 Standard לתמיד" },
        { en: "Store them on a big EBS volume", he: "לשמור אותם על EBS volume גדול" },
        { en: "Lifecycle rule to Glacier Deep Archive + Object Lock, expire after 7 years", he: "Lifecycle rule ל-Glacier Deep Archive + Object Lock, ומחיקה אחרי 7 שנים" },
        { en: "Delete after 30 days and hope", he: "למחוק אחרי 30 יום ולקוות" }
      ],
      answer: 2,
      explain: { en: "Deep Archive is ~23x cheaper than Standard; Object Lock makes them tamper-proof; expiration keeps you from paying forever.", he: "Deep Archive זול פי ~23 מ-Standard; Object Lock הופך אותם לבלתי ניתנים לשינוי; ה-expiration מונע תשלום לנצח." }
    }
  ],
  related: ["storage-io", "db-backups", "cloud-finops"]
});

window.INFRA.lessons.push({
  id: "cloud-iac",
  track: "cloud",
  order: 5,
  icon: "🏗️",
  level: 2,
  minutes: 14,
  title: { en: "Infrastructure as Code & Terraform", he: "Infrastructure as Code ו-Terraform" },
  tldr: {
    en: "Describe infrastructure in versioned code, let a tool diff desired vs actual state, review the plan in a PR, then apply — no more snowflake servers clicked together in a console.",
    he: "מתארים תשתית בקוד עם version control, נותנים לכלי לעשות diff בין המצב הרצוי למצוי, עושים review ל-plan ב-PR, ואז apply — בלי שרתים-פתיתי-שלג שנבנו בקליקים בקונסול."
  },
  intro: {
    en: `<p>You need a second copy of production, for a load test, by Thursday. The first one was built two years ago by an engineer who has since left, mostly by clicking in the AWS console. There's a wiki page. It has screenshots, and the console no longer looks like that.</p>
<p>If the environment had been written as code, Thursday would be easy. In this lesson we'll describe infrastructure in Terraform, read a plan before it does damage, look after the state file that everything depends on, and deal with changes that people make behind Terraform's back, including the environment that was built by hand.</p>`,
    he: `<p>אתה צריך עותק שני של הפרודקשן, בשביל load test, עד יום חמישי. את הראשון בנה לפני שנתיים מהנדס שכבר עזב, בעיקר בקליקים בקונסול של AWS. יש דף wiki. יש בו צילומי מסך, והקונסול כבר לא נראה ככה.</p>
<p>אם הסביבה הייתה כתובה כקוד, יום חמישי היה קל. בשיעור הזה נתאר תשתית ב-Terraform, נקרא plan לפני שהוא גורם נזק, נשמור על קובץ ה-state שהכול תלוי בו, ונטפל בשינויים שאנשים עושים מאחורי הגב של Terraform, כולל הסביבה שנבנתה ביד.</p>`
  },
  analogy: {
    en: "Terraform is an architect's blueprint plus a very literal contractor. You draw the house (code). The contractor compares the blueprint to what's on the lot (state + real cloud), writes a work order ('add 1 window, demolish 1 garage') — that's the plan — and only builds after you sign it. If someone secretly adds a balcony (console click), the next survey flags it as drift.",
    he: "Terraform זה תוכנית של אדריכל ועוד קבלן מאוד מילולי. אתה משרטט את הבית (קוד). הקבלן משווה את התוכנית למה שיש על המגרש (state + הענן האמיתי), כותב הזמנת עבודה (\"להוסיף חלון אחד, להרוס מוסך אחד\") — זה ה-plan — ובונה רק אחרי שחתמת. אם מישהו הוסיף מרפסת בסתר (קליק בקונסול), הסקר הבא יסמן את זה כ-drift."
  },
  sections: [
    {
      h: { en: "Why not just click?", he: "למה לא פשוט ללחוץ?" },
      body: {
        en: `<p>Clicking in the console is a fine way to learn and a terrible way to run production, because a click leaves nothing behind. Infrastructure as Code (IaC) turns each decision into a line in a file, and four good things follow:</p>
<ul>
<li><strong>Reproducibility</strong>: you can bring up an identical staging environment, or rebuild production in another region during DR.</li>
<li><strong>Review</strong>: a change to the infrastructure goes through a pull request, with a diff anyone can read.</li>
<li><strong>History and blame</strong>: <code>git log</code> tells you who opened port 22, and why.</li>
<li><strong>Drift detection</strong>: you find out when reality no longer matches the code.</li>
</ul>
<p>Why not a bash script, then? A script with the <code>aws</code> CLI is also code, but it's <strong>imperative</strong>: a list of steps. Run it twice, and the second run fails because everything already exists. Terraform, CloudFormation and Bicep are <strong>declarative</strong>. You describe the end state, and the tool works out the steps. That makes them <em>idempotent</em>: apply twice, and you get the same result.</p>
<p>Let's see what a description of the end state looks like.</p>`,
        he: `<p>קליקים בקונסול הם דרך טובה ללמוד ודרך נוראית לנהל פרודקשן, כי קליק לא משאיר אחריו כלום. Infrastructure as Code, בקיצור IaC, הופך כל החלטה לשורה בקובץ, ומזה יוצאים ארבעה דברים טובים:</p>
<ul>
<li><strong>שחזוריות</strong>: אפשר להרים סביבת staging זהה, או לבנות מחדש את הפרודקשן ב-region אחר בזמן DR.</li>
<li><strong>Review</strong>: שינוי בתשתית עובר דרך pull request, עם diff שכל אחד יכול לקרוא.</li>
<li><strong>היסטוריה ו-blame</strong>: הפקודה <code>git log</code> מספרת מי פתח את פורט 22, ולמה.</li>
<li><strong>זיהוי drift</strong>: מגלים מתי המציאות כבר לא תואמת את הקוד.</li>
</ul>
<p>אז למה לא סקריפט bash? סקריפט עם <code>aws</code> CLI הוא גם קוד, אבל הוא <strong>imperative</strong>: רשימה של צעדים. אם מריצים אותו פעמיים, הוא נשבר בפעם השנייה כי הכול כבר קיים. הכלים Terraform, CloudFormation ו-Bicep הם <strong>declarative</strong>. אתה מתאר את מצב הסיום, והכלי מוצא את הצעדים. לכן הם <em>idempotent</em>: עושים apply פעמיים ומקבלים אותה תוצאה.</p>
<p>בוא נראה איך נראה תיאור של מצב סיום.</p>`
      }
    },
    {
      h: { en: "A bucket, in code", he: "bucket, בקוד" },
      body: {
        en: `<p>Four words cover most of Terraform. A <strong>provider</strong> is a plugin that talks to some API (aws, azurerm, google, kubernetes, cloudflare, datadog…). A <strong>resource</strong> is a thing you want to exist. A <strong>data source</strong> reads something that already exists. <strong>Variables and outputs</strong> carry values in and out.</p>
<p>Here they are together, in a file that creates a bucket with versioning. While you read, look for the place where one resource mentions another:</p>
<pre>terraform {
  required_providers {
    aws = { source = "hashicorp/aws", version = "~&gt; 6.0" }
  }
}
provider "aws" { region = "eu-central-1" }

variable "env" { type = string }

resource "aws_s3_bucket" "assets" {
  bucket = "acme-assets-\${var.env}"
  tags   = { env = var.env, team = "web" }
}

resource "aws_s3_bucket_versioning" "assets" {
  bucket = aws_s3_bucket.assets.id   # implicit dependency
  versioning_configuration { status = "Enabled" }
}

output "bucket_arn" { value = aws_s3_bucket.assets.arn }</pre>
<p>The versioning block uses <code>aws_s3_bucket.assets.id</code>. From that reference Terraform learns that the bucket must be created first. It collects all such references into a <strong>dependency graph</strong>, and creates in parallel whatever doesn't depend on something else. You never write the order yourself.</p>
<p>Working with it has three steps. <code>init</code> downloads the providers. <code>plan</code> shows what would change. <code>apply</code> does it. The plan is the step that saves you, and it speaks in symbols: <code>+</code> create, <code>~</code> update in place, <code>-/+</code> replace, <code>-</code> destroy.</p>
<p>To calculate that difference, Terraform has to remember what it built last time. Where does it keep that?</p>`,
        he: `<p>ארבע מילים מכסות את רוב Terraform. <strong>Provider</strong> הוא plugin שמדבר עם API מסוים (aws, azurerm, google, kubernetes, cloudflare, datadog…). <strong>Resource</strong> הוא דבר שאתה רוצה שיהיה קיים. <strong>Data source</strong> קורא משהו שכבר קיים. <strong>Variables ו-outputs</strong> מכניסים ומוציאים ערכים.</p>
<p>הנה כולם ביחד, בקובץ שיוצר bucket עם versioning. תוך כדי קריאה, חפש את המקום שבו resource אחד מזכיר אחר:</p>
<pre>terraform {
  required_providers {
    aws = { source = "hashicorp/aws", version = "~&gt; 6.0" }
  }
}
provider "aws" { region = "eu-central-1" }

variable "env" { type = string }

resource "aws_s3_bucket" "assets" {
  bucket = "acme-assets-\${var.env}"
  tags   = { env = var.env, team = "web" }
}

resource "aws_s3_bucket_versioning" "assets" {
  bucket = aws_s3_bucket.assets.id   # implicit dependency
  versioning_configuration { status = "Enabled" }
}

output "bucket_arn" { value = aws_s3_bucket.assets.arn }</pre>
<p>הבלוק של ה-versioning משתמש ב-<code>aws_s3_bucket.assets.id</code>. מההפניה הזו Terraform לומד שצריך ליצור קודם את ה-bucket. הוא אוסף את כל ההפניות ל<strong>גרף תלויות</strong>, ויוצר במקביל כל מה שלא תלוי במשהו אחר. את הסדר אתה לא כותב אף פעם.</p>
<p>העבודה מתחלקת לשלושה צעדים. <code>init</code> מוריד את ה-providers. <code>plan</code> מראה מה ישתנה. <code>apply</code> מבצע. ה-plan הוא הצעד שמציל אותך, והוא מדבר בסימנים: <code>+</code> יצירה, <code>~</code> עדכון במקום, <code>-/+</code> החלפה, <code>-</code> מחיקה.</p>
<p>כדי לחשב את ההבדל הזה, Terraform חייב לזכור מה הוא בנה בפעם הקודמת. איפה הוא שומר את זה?</p>`
      }
    },
    {
      h: { en: "The file you never edit", he: "הקובץ שאף פעם לא עורכים" },
      body: {
        en: `<p>The memory is a file called <code>terraform.tfstate</code>. It connects a name in your code (<code>aws_s3_bucket.assets</code>) to a real thing in the cloud (<code>acme-assets-prod</code>). Without it, Terraform doesn't know what it owns. It also holds <strong>secrets in plaintext</strong>, such as database passwords and keys, so treat the whole file as a secret.</p>
<p>This rules out a laptop and it rules out git. A team needs a <strong>remote backend with locking</strong>, so that two engineers can't apply at the same moment and corrupt the state:</p>
<pre>terraform {
  backend "s3" {
    bucket       = "acme-tf-state"
    key          = "prod/network/terraform.tfstate"
    region       = "eu-central-1"
    encrypt      = true
    use_lockfile = true   # S3-native locking (older setups: dynamodb_table)
  }
}</pre>
<p>The state now lives in an encrypted bucket, and <code>use_lockfile</code> makes the second engineer wait for the first. On Azure the backend is <code>azurerm</code>, where a blob lease is the lock, and on GCP it's <code>gcs</code>. Services such as HCP Terraform (formerly Terraform Cloud), Spacelift and env0 manage the state for you.</p>
<p>Look also at the <code>key</code>: this state holds only the production network. Split the state by environment and by layer (network, data, apps). Plans stay fast, and a mistake in one layer has a small blast radius.</p>
<blockquote>⚠️ Production tip: if a plan shows <code>-/+ destroy and then create replacement</code> on a database, STOP. Some attributes (engine, AZ, identifier) force a replacement. Add <code>lifecycle { prevent_destroy = true }</code> to stateful resources.</blockquote>
<p>So far everything has gone through the code. In real life, not everybody does.</p>`,
        he: `<p>הזיכרון הוא קובץ בשם <code>terraform.tfstate</code>. הוא מחבר בין שם בקוד (<code>aws_s3_bucket.assets</code>) לבין דבר אמיתי בענן (<code>acme-assets-prod</code>). בלעדיו Terraform לא יודע מה שלו. יש בו גם <strong>secrets בטקסט גלוי</strong>, כמו סיסמאות DB ומפתחות, ולכן מתייחסים לכל הקובץ כמו ל-secret.</p>
<p>זה פוסל לפטופ, וזה פוסל git. צוות צריך <strong>remote backend עם locking</strong>, כדי ששני מהנדסים לא יעשו apply באותו רגע וישחיתו את ה-state:</p>
<pre>terraform {
  backend "s3" {
    bucket       = "acme-tf-state"
    key          = "prod/network/terraform.tfstate"
    region       = "eu-central-1"
    encrypt      = true
    use_lockfile = true   # S3-native locking (older setups: dynamodb_table)
  }
}</pre>
<p>ה-state יושב עכשיו ב-bucket מוצפן, ו-<code>use_lockfile</code> גורם למהנדס השני לחכות לראשון. ב-Azure ה-backend הוא <code>azurerm</code>, ושם blob lease הוא ה-lock, וב-GCP הוא <code>gcs</code>. שירותים כמו HCP Terraform (לשעבר Terraform Cloud), Spacelift ו-env0 מנהלים את ה-state בשבילך.</p>
<p>הסתכל גם על ה-<code>key</code>: ה-state הזה מחזיק רק את הרשת של הפרודקשן. מפצלים את ה-state לפי סביבה ולפי שכבה (network, data, apps). כך ה-plans נשארים מהירים, ולטעות בשכבה אחת יש blast radius קטן.</p>
<blockquote>⚠️ Production tip: אם ה-plan מראה <code>-/+ destroy and then create replacement</code> על database, עוצרים. יש attributes (engine, AZ, identifier) שמכריחים החלפה. הוסף <code>lifecycle { prevent_destroy = true }</code> למשאבים stateful.</blockquote>
<p>עד עכשיו הכול עבר דרך הקוד. בחיים האמיתיים, לא כולם עוברים דרכו.</p>`
      }
    },
    {
      h: { en: "Reuse, surprises and adoption", he: "שימוש חוזר, הפתעות ואימוץ" },
      body: {
        en: `<p>Once one environment is in code, you'll want another without copying files. A <strong>module</strong> is a function for infrastructure: a <code>vpc</code> module takes inputs (CIDR, AZs) and returns outputs (subnet IDs). Pin its version, as in <code>source = "terraform-aws-modules/vpc/aws"</code> with <code>version = "5.8.1"</code>, and keep the differences between environments in variables.</p>
<p>Then somebody fixes an incident in the console at 2 AM, and the code no longer tells the truth. This is <strong>drift</strong>. The next <code>terraform plan</code> shows it and offers to undo the change. To find out sooner, run <code>plan -detailed-exitcode</code> in CI every day. Exit code 2 means there are changes.</p>
<p>And what about the things that were built by hand, long before the code? <strong>Import</strong> adopts them. Write a block such as <code>import { to = aws_s3_bucket.legacy  id = "old-bucket" }</code>, run <code>terraform plan -generate-config-out=gen.tf</code>, and Terraform writes the code for you.</p>
<p>One trap waits in lists. With <code>count</code>, resources are numbered by position, so removing item 0 shifts all the others, and Terraform wants to recreate everything after it. Use <code>for_each</code> over a map, where each item has a name of its own.</p>`,
        he: `<p>ברגע שסביבה אחת כתובה בקוד, תרצה עוד אחת בלי להעתיק קבצים. <strong>Module</strong> הוא פונקציה של תשתית: module של <code>vpc</code> מקבל inputs (CIDR, AZs) ומחזיר outputs (subnet IDs). נועלים את הגרסה שלו, למשל <code>source = "terraform-aws-modules/vpc/aws"</code> עם <code>version = "5.8.1"</code>, ושומרים את ההבדלים בין הסביבות במשתנים.</p>
<p>ואז מישהו מתקן תקלה בקונסול ב-2 בלילה, והקוד כבר לא אומר אמת. זה <strong>drift</strong>. ה-<code>terraform plan</code> הבא יראה את זה ויציע לבטל את השינוי. כדי לגלות מוקדם יותר, מריצים <code>plan -detailed-exitcode</code> ב-CI כל יום. exit code 2 אומר שיש שינויים.</p>
<p>ומה עם הדברים שנבנו ביד, הרבה לפני הקוד? <strong>Import</strong> מאמץ אותם. כותבים בלוק כמו <code>import { to = aws_s3_bucket.legacy  id = "old-bucket" }</code>, מריצים <code>terraform plan -generate-config-out=gen.tf</code>, ו-Terraform כותב את הקוד בשבילך.</p>
<p>מלכודת אחת מחכה ברשימות. עם <code>count</code> המשאבים ממוספרים לפי מיקום, ולכן הסרה של פריט 0 מזיזה את כל האחרים, ו-Terraform רוצה ליצור מחדש את כל מה שאחריו. השתמש ב-<code>for_each</code> על map, שבו לכל פריט יש שם משלו.</p>`
      }
    },
    {
      h: { en: "Is Terraform the right tool for you?", he: "האם Terraform הוא הכלי בשבילך?" },
      body: {
        en: `<p>Terraform isn't the only option, and the alternatives differ mainly in two things: which language you write, and who keeps the state.</p>
<table>
<tr><th>Tool</th><th>Language</th><th>Clouds</th><th>State</th></tr>
<tr><td>Terraform / OpenTofu</td><td>HCL</td><td>Any (3,000+ providers)</td><td>You manage (remote backend)</td></tr>
<tr><td>Pulumi</td><td>TypeScript, Python, Go, C#</td><td>Any</td><td>Pulumi Cloud or self-managed</td></tr>
<tr><td>CloudFormation</td><td>YAML/JSON</td><td>AWS only</td><td>Managed by AWS (stacks)</td></tr>
<tr><td>AWS CDK</td><td>TS/Python/Java… → synthesizes CloudFormation</td><td>AWS</td><td>CloudFormation</td></tr>
<tr><td>Bicep</td><td>Bicep DSL → ARM JSON</td><td>Azure only</td><td>Azure itself (no state file)</td></tr>
<tr><td>Crossplane</td><td>Kubernetes CRDs</td><td>Any</td><td>The K8s API</td></tr>
</table>
<p>OpenTofu needs a word. It's the open-source fork of Terraform, created after HashiCorp changed the license to BSL in 2023, and its CLI is compatible.</p>
<p>How do you choose? Several clouds or SaaS providers point to Terraform or OpenTofu. A team that works only on Azure will enjoy Bicep, which has no state file to look after. Developers who can't stand HCL will be happier with Pulumi or CDK.</p>
<blockquote>💡 Real world: whatever you pick, the test of maturity is one question: "Can we lock the production console to read-only?" If people still need to click, your IaC isn't done.</blockquote>
<p>Back to Thursday. The old environment was clicked together, so you start with <code>import</code>, and let Terraform generate the first version of the code. Clean it up, move the environment name into a variable, and the second copy is one <code>apply</code> away. The third one will be boring, which is the whole point.</p>
<p>Remember the order: init, plan, <em>read the plan</em>, apply. The next step is to stop running it from your laptop, which is the subject of <a href="#/lesson/cloud-cicd">CI/CD pipelines</a>.</p>`,
        he: `<p>Terraform הוא לא האפשרות היחידה, והחלופות נבדלות בעיקר בשני דברים: באיזו שפה כותבים, ומי שומר את ה-state.</p>
<table>
<tr><th>כלי</th><th>שפה</th><th>עננים</th><th>State</th></tr>
<tr><td>Terraform / OpenTofu</td><td>HCL</td><td>כל ענן (3,000+ providers)</td><td>אתה מנהל (remote backend)</td></tr>
<tr><td>Pulumi</td><td>TypeScript, Python, Go, C#</td><td>כל ענן</td><td>Pulumi Cloud או self-managed</td></tr>
<tr><td>CloudFormation</td><td>YAML/JSON</td><td>רק AWS</td><td>מנוהל ע"י AWS (stacks)</td></tr>
<tr><td>AWS CDK</td><td>TS/Python/Java… ← מייצר CloudFormation</td><td>AWS</td><td>CloudFormation</td></tr>
<tr><td>Bicep</td><td>Bicep DSL → ARM JSON</td><td>רק Azure</td><td>Azure עצמו (אין קובץ state)</td></tr>
<tr><td>Crossplane</td><td>Kubernetes CRDs</td><td>כל ענן</td><td>ה-API של K8s</td></tr>
</table>
<p>OpenTofu צריך הסבר קצר. זה ה-fork בקוד פתוח של Terraform, שנוצר אחרי ש-HashiCorp שינו את הרישיון ל-BSL ב-2023, וה-CLI שלו תואם.</p>
<p>איך בוחרים? כמה עננים או SaaS providers מובילים אל Terraform או OpenTofu. צוות שעובד רק על Azure ייהנה מ-Bicep, שאין בו קובץ state לשמור עליו. מפתחים שלא סובלים HCL יהיו מרוצים יותר מ-Pulumi או מ-CDK.</p>
<blockquote>💡 Real world: לא משנה במה בחרת, מבחן הבגרות הוא שאלה אחת: "אפשר לנעול את הקונסול של הפרודקשן ל-read-only?" אם אנשים עדיין צריכים ללחוץ, ה-IaC שלך לא גמור.</blockquote>
<p>חזרה ליום חמישי. הסביבה הישנה נבנתה בקליקים, ולכן מתחילים ב-<code>import</code>, ונותנים ל-Terraform לייצר את הגרסה הראשונה של הקוד. מנקים אותה, מעבירים את שם הסביבה למשתנה, והעותק השני נמצא במרחק <code>apply</code> אחד. העותק השלישי כבר יהיה משעמם, וזאת בדיוק המטרה.</p>
<p>זכור את הסדר: init, plan, <em>לקרוא את ה-plan</em>, apply. הצעד הבא הוא להפסיק להריץ את זה מהלפטופ, ועל זה השיעור על <a href="#/lesson/cloud-cicd">CI/CD pipelines</a>.</p>`
      }
    }
  ],
  diagram: `  code (*.tf) ----+
                  |   terraform plan          terraform apply
  state (remote) -+--> [ diff engine ] --> plan --(PR review)--> cloud APIs
                  |          ^                                     |
  real cloud -----+          +------------- refresh <--------------+
                      +  create   ~ update   -/+ replace   - destroy`,
  handsOn: [
    { cmd: "terraform init && terraform fmt -recursive && terraform validate", what: { en: "Download providers, format code, catch syntax/type errors before planning.", he: "מוריד providers, מפרמט קוד, ותופס שגיאות תחביר/טיפוסים לפני plan." } },
    { cmd: "terraform plan -out=tfplan -var env=staging", what: { en: "Save the exact plan so apply runs what was reviewed, nothing else.", he: "שומר את ה-plan המדויק כדי שה-apply יריץ בדיוק את מה שעבר review, ותו לא." } },
    { cmd: "terraform apply tfplan", what: { en: "Apply the saved plan (no re-planning surprises).", he: "מריץ את ה-plan השמור (בלי הפתעות של plan מחדש)." } },
    { cmd: "terraform state list && terraform state show aws_s3_bucket.assets", what: { en: "Inspect what Terraform thinks it manages.", he: "בודק מה Terraform חושב שהוא מנהל." } },
    { cmd: "terraform plan -detailed-exitcode; echo $?", what: { en: "Drift check: 0 = clean, 2 = differences, 1 = error. Great for a nightly CI job.", he: "בדיקת drift: 0 = נקי, 2 = יש הבדלים, 1 = שגיאה. מעולה ל-job לילי ב-CI." } }
  ],
  mnemonic: {
    en: "\"Init, Plan, Apply — Read the plan or cry.\" And: State is Sacred, Shared (remote) and Secret.",
    he: "\"Init, Plan, Apply — מי שלא קורא את ה-plan, בוכה.\" ו-State: קדוש, משותף (remote) וסודי."
  },
  pitfalls: [
    { en: "Committing terraform.tfstate to git — it holds plaintext secrets and causes merge conflicts. Use a remote, encrypted, locked backend.", he: "לעשות commit ל-terraform.tfstate ל-git — יש בו secrets גלויים והוא גורם ל-merge conflicts. משתמשים ב-backend מרוחק, מוצפן ונעול." },
    { en: "Rubber-stamping plans. A renamed resource or a ForceNew attribute shows as destroy+create — on a database that's data loss. Use <code>moved {}</code> blocks for renames.", he: "לאשר plans בלי לקרוא. resource ששינו לו שם או attribute מסוג ForceNew מופיע כ-destroy+create — על DB זה איבוד data. משתמשים בבלוקי moved {} לשינוי שמות." },
    { en: "One giant state for everything: 15-minute plans, and a typo in the app layer can touch the VPC. Split by layer and environment.", he: "State ענק אחד לכל דבר: plans של 15 דקות, וטעות הקלדה בשכבת האפליקציה יכולה לגעת ב-VPC. מפצלים לפי שכבה וסביבה." },
    { en: "Unpinned provider/module versions — a new major version silently changes behavior. Commit .terraform.lock.hcl and pin versions.", he: "גרסאות לא נעולות ל-providers/modules — major חדש משנה התנהגות בשקט. עושים commit ל-.terraform.lock.hcl ונועלים גרסאות." }
  ],
  interview: [
    {
      q: { en: "What is Terraform state and why does it need locking?", he: "מה זה Terraform state ולמה הוא צריך locking?" },
      a: { en: "State maps resources in code to real-world IDs and caches attributes, so Terraform can compute diffs and know what it owns. If two applies run concurrently, both read the same state, make changes, and the last write wins — losing track of resources or corrupting state. Locking (S3 lockfile, DynamoDB, blob lease, HCP Terraform) serializes operations.", he: "ה-state ממפה בין משאבים בקוד ל-IDs אמיתיים ושומר attributes, כדי ש-Terraform יחשב diffs וידע מה שלו. אם שני applies רצים במקביל, שניהם קוראים את אותו state, משנים, והכתיבה האחרונה מנצחת — מאבדים מעקב אחרי משאבים או משחיתים את ה-state. Locking (S3 lockfile, DynamoDB, blob lease, HCP Terraform) מסדר את הפעולות אחת אחרי השנייה." }
    },
    {
      q: { en: "Someone changed a security group manually in prod. What happens on the next plan and what do you do?", he: "מישהו שינה security group ידנית בפרוד. מה קורה ב-plan הבא ומה עושים?" },
      a: { en: "Terraform refreshes, sees the drift and proposes reverting to the code. First understand WHY it was changed (maybe an incident fix). If it's needed, codify it in a PR; if not, apply to revert. Then prevent recurrence: read-only console in prod, scheduled drift detection.", he: "Terraform עושה refresh, רואה את ה-drift ומציע להחזיר למה שבקוד. קודם מבינים למה שינו (אולי תיקון בזמן אינסידנט). אם זה נחוץ — מכניסים לקוד ב-PR; אם לא — apply כדי להחזיר. ואז מונעים חזרה: קונסול read-only בפרוד, drift detection מתוזמן." }
    },
    {
      q: { en: "count vs for_each?", he: "count מול for_each?" },
      a: { en: "count indexes by position, so removing an element shifts indexes and causes unintended destroy/recreate. for_each keys by a stable map key or set value, so adding/removing one item only affects that item.", he: "count מאנדקס לפי מיקום, אז הסרת איבר מזיזה אינדקסים וגורמת ל-destroy/recreate לא רצוי. for_each משתמש במפתח יציב של map או set, אז הוספה/הסרה של פריט אחד משפיעה רק עליו." }
    }
  ],
  quiz: [
    {
      q: { en: "Your plan shows -/+ next to aws_db_instance.main. What does it mean?", he: "ה-plan מראה -/+ ליד aws_db_instance.main. מה זה אומר?" },
      options: [
        { en: "An in-place update, safe", he: "עדכון במקום, בטוח" },
        { en: "The DB will be destroyed and recreated — possible data loss", he: "ה-DB יימחק וייווצר מחדש — אפשרות לאיבוד data" },
        { en: "Terraform will import the DB", he: "Terraform יעשה import ל-DB" },
        { en: "Only tags will change", he: "רק tags ישתנו" }
      ],
      answer: 1,
      explain: { en: "-/+ means replace. ~ is in-place update. On stateful resources, replacement must be caught in review — use prevent_destroy.", he: "-/+ זו החלפה. ~ זה עדכון במקום. במשאבים stateful חייבים לתפוס החלפה ב-review — משתמשים ב-prevent_destroy." }
    },
    {
      q: { en: "Best place to store Terraform state for a team?", he: "איפה הכי נכון לשמור Terraform state בצוות?" },
      options: [
        { en: "In the git repo next to the code", he: "ב-git repo ליד הקוד" },
        { en: "On the tech lead's laptop", he: "על הלפטופ של ה-tech lead" },
        { en: "A remote encrypted backend with locking (S3/GCS/Blob/HCP Terraform)", he: "Backend מרוחק ומוצפן עם locking (S3/GCS/Blob/HCP Terraform)" },
        { en: "In a Kubernetes ConfigMap", he: "ב-ConfigMap של Kubernetes" }
      ],
      answer: 2,
      explain: { en: "State contains secrets and must be shared and locked. Git leaks secrets and can't lock; laptops aren't shared.", he: "State מכיל secrets וחייב להיות משותף ונעול. Git מדליף secrets ולא יודע לנעול; לפטופ לא משותף." }
    },
    {
      q: { en: "Which tool is Azure-only and needs no state file?", he: "איזה כלי הוא Azure-only ולא צריך קובץ state?" },
      options: [
        { en: "Pulumi", he: "Pulumi" },
        { en: "Bicep", he: "Bicep" },
        { en: "OpenTofu", he: "OpenTofu" },
        { en: "Crossplane", he: "Crossplane" }
      ],
      answer: 1,
      explain: { en: "Bicep compiles to ARM templates and Azure Resource Manager itself tracks deployments — no separate state file.", he: "Bicep מתקמפל ל-ARM templates ו-Azure Resource Manager עצמו עוקב אחרי ה-deployments — אין קובץ state נפרד." }
    },
    {
      q: { en: "terraform plan -detailed-exitcode returns 2. This means:", he: "terraform plan -detailed-exitcode מחזיר 2. זה אומר:" },
      options: [
        { en: "Error in the configuration", he: "שגיאה בקונפיגורציה" },
        { en: "No changes", he: "אין שינויים" },
        { en: "Success, with changes pending (possible drift)", he: "הצלחה, עם שינויים ממתינים (אולי drift)" },
        { en: "State is locked", he: "ה-state נעול" }
      ],
      answer: 2,
      explain: { en: "0 = no changes, 1 = error, 2 = changes present. Perfect signal for automated drift detection.", he: "0 = אין שינויים, 1 = שגיאה, 2 = יש שינויים. סיגנל מושלם לזיהוי drift אוטומטי." }
    }
  ],
  related: ["cloud-cicd", "k8s-helm-gitops", "cloud-iam-security"]
});

window.INFRA.lessons.push({
  id: "cloud-cicd",
  track: "cloud",
  order: 6,
  icon: "🚀",
  level: 2,
  minutes: 13,
  title: { en: "CI/CD Pipelines & GitOps", he: "CI/CD Pipelines ו-GitOps" },
  tldr: {
    en: "CI proves every commit works and builds one immutable artifact; CD promotes that same artifact through environments — automatically to prod (deployment) or with a button (delivery).",
    he: "CI מוכיח שכל commit עובד ובונה artifact אחד immutable; CD מקדם את אותו artifact בין סביבות — אוטומטית עד פרוד (deployment) או עם כפתור (delivery)."
  },
  intro: {
    en: `<p>The release passed every test on staging. An hour later production is down with an error nobody has seen before. The team compares the two environments and finds the same commit, the same settings, and two different Docker images. The pipeline had built the image twice, and between the builds the base image got an update.</p>
<p>Staging tested one thing and production ran another. A good pipeline makes that impossible. In this lesson we'll follow one commit from push to production, write a real pipeline in GitHub Actions, get rid of the cloud key stored in it, and finish with GitOps, where a deploy is a merge.</p>`,
    he: `<p>ה-release עבר את כל הטסטים ב-staging. שעה אחר כך הפרודקשן למטה, עם שגיאה שאף אחד לא ראה. הצוות משווה בין שתי הסביבות ומוצא אותו commit, אותן הגדרות, ושני Docker images שונים. ה-pipeline בנה את ה-image פעמיים, ובין שתי הבניות ה-base image קיבל עדכון.</p>
<p>ב-staging בדקו דבר אחד, ובפרודקשן רץ דבר אחר. pipeline טוב הופך את זה לבלתי אפשרי. בשיעור הזה נעקוב אחרי commit אחד מה-push ועד הפרודקשן, נכתוב pipeline אמיתי ב-GitHub Actions, ניפטר ממפתח הענן ששמור בו, ונסיים ב-GitOps, שבו deploy הוא merge.</p>`
  },
  analogy: {
    en: "A car factory. CI is the assembly line with quality checks at every station — a car with a faulty brake never leaves the line. The artifact is the finished car with a VIN. CD is the shipping process: the same car (same VIN!) goes to the test track (staging), then to the dealership (prod). You don't rebuild the car at each stop — you'd never know if the second one has the same brakes.",
    he: "מפעל רכב. CI זה פס הייצור עם בדיקות איכות בכל תחנה — רכב עם בלם תקול לא יוצא מהפס. ה-artifact הוא הרכב הגמור עם מספר שלדה. CD זה תהליך המשלוח: אותו רכב (אותו מספר שלדה!) הולך למסלול הניסוי (staging), ואז לסוכנות (prod). לא בונים את הרכב מחדש בכל תחנה — אחרת אין לך מושג אם לשני יש אותם בלמים."
  },
  sections: [
    {
      h: { en: "Three terms, one question", he: "שלושה מונחים, שאלה אחת" },
      body: {
        en: `<p>CI and CD are often said in one breath, but they name three different habits. The question that separates them is how far a commit travels with no human involved.</p>
<p><strong>Continuous Integration</strong> covers the first part. Every push or PR runs the build, tests, lint and security scans, and people merge to main often, at least daily. The goal is that main is always green.</p>
<p><strong>Continuous Delivery</strong> goes further. Every green build of main becomes an artifact that is ready to release, and it's deployed to staging automatically. Going to production is a <em>business decision</em>: one click, one approval.</p>
<p><strong>Continuous Deployment</strong> removes the click. Every green commit reaches production by itself, protected by tests, canaries and automatic rollback.</p>
<p>How do you know whether you're good at this? The DORA metrics measure it: <strong>deployment frequency</strong>, <strong>lead time for changes</strong>, <strong>change failure rate</strong> and <strong>time to restore</strong>. Elite teams deploy several times a day, with a lead time under a day. They also have <em>fewer</em> failures, which surprises people until they think about it: a small change is easy to understand and easy to undo.</p>`,
        he: `<p>אומרים CI ו-CD בנשימה אחת, אבל אלה שלושה הרגלים שונים. השאלה שמפרידה ביניהם היא כמה רחוק commit מגיע בלי שאדם מתערב.</p>
<p><strong>Continuous Integration</strong> מכסה את החלק הראשון. כל push או PR מריץ build, טסטים, lint וסריקות אבטחה, ועושים merge ל-main לעתים קרובות, לפחות פעם ביום. המטרה היא ש-main תמיד יהיה ירוק.</p>
<p><strong>Continuous Delivery</strong> הולך רחוק יותר. כל build ירוק של main הופך ל-artifact שמוכן לשחרור, ונפרס אוטומטית ל-staging. העלייה לפרודקשן היא <em>החלטה עסקית</em>: קליק אחד, אישור אחד.</p>
<p><strong>Continuous Deployment</strong> מוותר על הקליק. כל commit ירוק מגיע לפרודקשן לבד, מוגן על ידי טסטים, canaries ו-rollback אוטומטי.</p>
<p>איך יודעים אם אתה טוב בזה? מדדי DORA מודדים את זה: <strong>deployment frequency</strong>, <strong>lead time for changes</strong>, <strong>change failure rate</strong> ו-<strong>time to restore</strong>. צוותי elite פורסים כמה פעמים ביום (on demand), עם lead time של פחות מיום. יש להם גם <em>פחות</em> תקלות, וזה מפתיע עד שחושבים על זה: שינוי קטן קל להבין וקל לבטל.</p>`
      }
    },
    {
      h: { en: "One build travels the whole way", he: "build אחד עושה את כל הדרך" },
      body: {
        en: `<p>A typical pipeline is a line of stations: <strong>checkout → install deps (cached) → lint/static analysis → unit tests → build → security scan (SAST, dependency CVEs, image scan) → push artifact → deploy to staging → integration/e2e tests → (approval) → deploy prod (canary → full) → smoke tests</strong>. Notice that "build" appears once.</p>
<p>This is the rule that was broken in our opening: <strong>build once, deploy many</strong>. The artifact is a Docker image such as <code>registry/app:3f2a9c1</code>, tagged with the git SHA, or better, pinned by its digest <code>@sha256:…</code>. Staging and production run the <em>same bytes</em>, and only the configuration (environment variables, secrets) is different. For the same reason, never run <code>:latest</code> in production. You can't tell what is running, and you can't roll back to it.</p>
<p>Speed matters as well. When a pipeline takes 40 minutes, people collect changes into big batches and look for ways around it. Cache the dependencies, run tests in parallel, and fail fast: lint should complain before 20 minutes of e2e tests, not after.</p>
<blockquote>💡 Real world: Google, Amazon and Meta deploy thousands of times a day. Amazon reported a deploy every ~11.6 seconds back in 2011. They don't rely on heroic engineers. They rely on small changes and boring automation.</blockquote>
<p>Let's turn those stations into a file.</p>`,
        he: `<p>pipeline טיפוסי הוא שורה של תחנות: <strong>checkout ← התקנת dependencies (עם cache) ← lint וניתוח סטטי ← unit tests ← build ← סריקת אבטחה (SAST, CVEs ב-dependencies, סריקת image) ← push ל-artifact ← deploy ל-staging ← טסטים integration/e2e ← (אישור) ← deploy לפרודקשן (canary ← מלא) ← smoke tests</strong>. שים לב ש-build מופיע פעם אחת.</p>
<p>זה הכלל שנשבר בפתיחה: <strong>build once, deploy many</strong>. ה-artifact הוא Docker image כמו <code>registry/app:3f2a9c1</code>, מתויג לפי git SHA, או עדיף, נעול לפי ה-digest שלו <code>@sha256:…</code>. ב-staging ובפרודקשן רצים <em>אותם בייטים</em>, ורק הקונפיגורציה (env vars, secrets, כלומר ה-config) שונה. מאותה סיבה אף פעם לא מריצים <code>:latest</code> בפרודקשן. אי אפשר לדעת מה רץ, ואי אפשר לחזור אליו ב-rollback.</p>
<p>גם מהירות חשובה. כש-pipeline לוקח 40 דקות, אנשים אוספים שינויים לחבילות גדולות ומחפשים איך לעקוף אותו. עושים cache ל-dependencies, מריצים טסטים במקביל, ונכשלים מהר (fail fast): lint צריך להתלונן לפני 20 דקות של e2e, לא אחריהן.</p>
<blockquote>💡 Real world: גוגל, אמזון ומטא פורסים אלפי פעמים ביום. אמזון דיווחו על deploy כל ~11.6 שניות כבר ב-2011. הם לא נשענים על מהנדסים גיבורים. הם נשענים על שינויים קטנים ועל אוטומציה משעממת.</blockquote>
<p>בוא נהפוך את התחנות האלה לקובץ.</p>`
      }
    },
    {
      h: { en: "The same thing in GitHub Actions", he: "אותו דבר ב-GitHub Actions" },
      body: {
        en: `<p>This workflow has two jobs. <code>test</code> runs on every push and pull request. <code>deploy</code> waits for it and runs only on main. While you read, look for the place where AWS credentials are defined:</p>
<pre>name: ci-cd
on:
  push: { branches: [main] }
  pull_request:
permissions:
  id-token: write   # needed for OIDC
  contents: read
jobs:
  test:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v7
      - uses: actions/setup-node@v7
        with: { node-version: 24, cache: npm }
      - run: npm ci
      - run: npm run lint &amp;&amp; npm test
  deploy:
    needs: test
    if: github.ref == 'refs/heads/main'
    runs-on: ubuntu-latest
    environment: production        # protection rules + approvals
    steps:
      - uses: actions/checkout@v7
      - uses: aws-actions/configure-aws-credentials@v4
        with:
          role-to-assume: arn:aws:iam::123456789012:role/gha-deploy
          aws-region: eu-central-1
      - uses: aws-actions/amazon-ecr-login@v2
      - run: |
          IMAGE=123456789012.dkr.ecr.eu-central-1.amazonaws.com/app:\${{ github.sha }}
          docker build -t $IMAGE . &amp;&amp; docker push $IMAGE</pre>
<p>Did you find them? There's no <code>AWS_ACCESS_KEY_ID</code> anywhere. The job only names a role it wants to use, and has a permission called <code>id-token: write</code>. The rest is an exchange between GitHub and AWS, which we'll open up in a moment.</p>
<p>Three more details are worth copying. <code>needs: test</code> means that nothing is deployed from a red build. <code>environment: production</code> attaches approvals and protection rules. And the image is tagged with <code>github.sha</code>, so every image leads back to exactly one commit.</p>`,
        he: `<p>ב-workflow הזה יש שני jobs. <code>test</code> רץ על כל push ו-pull request. <code>deploy</code> מחכה לו ורץ רק על main. תוך כדי קריאה, חפש את המקום שבו מוגדרים ה-credentials של AWS:</p>
<pre>name: ci-cd
on:
  push: { branches: [main] }
  pull_request:
permissions:
  id-token: write   # needed for OIDC
  contents: read
jobs:
  test:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v7
      - uses: actions/setup-node@v7
        with: { node-version: 24, cache: npm }
      - run: npm ci
      - run: npm run lint &amp;&amp; npm test
  deploy:
    needs: test
    if: github.ref == 'refs/heads/main'
    runs-on: ubuntu-latest
    environment: production        # protection rules + approvals
    steps:
      - uses: actions/checkout@v7
      - uses: aws-actions/configure-aws-credentials@v4
        with:
          role-to-assume: arn:aws:iam::123456789012:role/gha-deploy
          aws-region: eu-central-1
      - uses: aws-actions/amazon-ecr-login@v2
      - run: |
          IMAGE=123456789012.dkr.ecr.eu-central-1.amazonaws.com/app:\${{ github.sha }}
          docker build -t $IMAGE . &amp;&amp; docker push $IMAGE</pre>
<p>מצאת? אין שום <code>AWS_ACCESS_KEY_ID</code>. ה-job רק מציין role שהוא רוצה להשתמש בו, ויש לו הרשאה בשם <code>id-token: write</code>. השאר הוא חילופי דברים בין GitHub ל-AWS דרך OIDC, ועוד רגע נפתח אותם.</p>
<p>עוד שלושה פרטים ששווה להעתיק. <code>needs: test</code> אומר ששום דבר לא נפרס מ-build אדום. <code>environment: production</code> מצרף אישורים וכללי הגנה. וה-image מתויג עם <code>github.sha</code>, כך שכל image מוביל בחזרה ל-commit אחד בדיוק.</p>`
      }
    },
    {
      h: { en: "How does it log in without a key?", he: "איך הוא מתחבר בלי מפתח?" },
      body: {
        en: `<p>The old way was to create an IAM user, paste its access key into the CI secrets, and forget about it for 4 years. That key works from anywhere on the internet, which makes it a favourite of attackers. In the CircleCI incident of January 2023, customers had to rotate every secret they had stored there.</p>
<p>The modern way is <strong>OIDC federation</strong>. For each job, GitHub or GitLab issues a signed JWT that says, "I am repo <code>acme/app</code>, branch <code>main</code>, environment <code>production</code>". The cloud trusts that issuer, checks the signature, and gives back <strong>temporary credentials (~1 hour)</strong>. What remains is to say who may use the role, and this is the job of its trust policy:</p>
<pre>"Condition": {
  "StringEquals": { "token.actions.githubusercontent.com:aud": "sts.amazonaws.com" },
  "StringLike":   { "token.actions.githubusercontent.com:sub": "repo:acme/app:environment:production" }
}</pre>
<p>Only a job from <code>acme/app</code> that runs in the <code>production</code> environment gets in. Before you copy the <code>sub</code> line, print the claims of your own token: in repositories that use GitHub's immutable subject claims, the owner and the repo also carry a numeric ID.</p>
<p>Azure and GCP both call this Workload Identity Federation. The idea is the same in all of them: <strong>there is nothing static to leak</strong>.</p>
<blockquote>⚠️ Production tip: a trust policy with <code>repo:acme/*</code> lets ANY repo in the organization deploy to production, including an intern's test repo. Pin the repo, and the branch or environment.</blockquote>`,
        he: `<p>בדרך הישנה יצרו IAM user, הדביקו את ה-access key שלו ב-secrets של ה-CI, ושכחו ממנו ל-4 שנים. המפתח הזה עובד מכל מקום באינטרנט, ולכן תוקפים אוהבים אותו. באירוע של CircleCI בינואר 2023 הלקוחות נאלצו להחליף כל secret ששמרו שם.</p>
<p>הדרך המודרנית היא <strong>OIDC federation</strong>. לכל job, המערכת של GitHub או GitLab מנפיקה JWT חתום שאומר: "אני repo <code>acme/app</code>, branch <code>main</code>, environment <code>production</code>". הענן סומך על ה-issuer הזה, בודק את החתימה, ומחזיר <strong>credentials זמניים (~שעה)</strong>. נשאר להגיד למי מותר להשתמש ב-IAM role, וזה התפקיד של ה-trust policy שלו:</p>
<pre>"Condition": {
  "StringEquals": { "token.actions.githubusercontent.com:aud": "sts.amazonaws.com" },
  "StringLike":   { "token.actions.githubusercontent.com:sub": "repo:acme/app:environment:production" }
}</pre>
<p>רק job מ-<code>acme/app</code> שרץ ב-environment בשם <code>production</code> נכנס. לפני שאתה מעתיק את השורה של <code>sub</code>, הדפס את ה-claims של ה-token שלך: ב-repos שמשתמשים ב-immutable subject claims של GitHub, לבעלים ול-repo מצורף גם ID מספרי.</p>
<p>גם ב-Azure וגם ב-GCP זה נקרא Workload Identity Federation. הרעיון זהה בכולם: <strong>אין שום דבר סטטי שיכול לדלוף</strong>.</p>
<blockquote>⚠️ Production tip: trust policy עם <code>repo:acme/*</code> מאפשר לכל repo בארגון לפרוס לפרודקשן, כולל repo ניסיוני של סטודנט. נועלים את ה-repo, ואת ה-branch או ה-environment.</blockquote>`
      }
    },
    {
      h: { en: "When a deploy is just a merge", he: "כש-deploy הוא פשוט merge" },
      body: {
        en: `<p>Moving the same artifact from dev to staging to production is called <strong>promotion</strong>. Between the stages stand gates: the tests passed, someone approved, the change window is open, the SLO is healthy. GitHub "environments" give you required reviewers, wait timers and secrets that belong to one environment.</p>
<p>In the pipeline so far, CI pushes the change into the target. <strong>GitOps</strong> turns this around. A git repo holds the desired state of the cluster (Helm values, manifests with image tags), and an agent inside the cluster, <strong>Argo CD</strong> or <strong>Flux</strong>, keeps pulling the cluster toward what git says. The last step of CI is only a commit: "bump the image tag to <code>3f2a9c1</code> in <code>envs/prod/values.yaml</code>".</p>
<p>You gain several things at once. Git is the audit log, rollback is <code>git revert</code>, CI needs no credentials for the cluster, and a manual <code>kubectl edit</code> is undone automatically.</p>
<blockquote>💡 Real world: a common setup has two repos: <code>app</code> (the code, where CI builds the image) and <code>platform-config</code> (GitOps, watched by Argo CD). A bot opens a PR in the config repo that bumps the tag, and merging it is the deploy.</blockquote>
<p>Return to the broken release. With one build per commit and one digest that moves between environments, "staging tested something else" can't happen. Keep two sentences from this lesson: build once and deploy many, and trust tokens instead of keys. From here, see GitOps in depth in <a href="#/lesson/k8s-helm-gitops">Helm and GitOps</a>, or learn what stands behind that role in <a href="#/lesson/cloud-iam-security">cloud IAM</a>.</p>`,
        he: `<p>להעביר את אותו artifact מ-dev ל-staging ואז לפרודקשן נקרא <strong>promotion</strong>. בין השלבים עומדים gates: הטסטים עברו, מישהו אישר, חלון השינויים פתוח, ה-SLO תקין. ה-"environments" של GitHub נותנים reviewers חובה, טיימרים, ו-secrets ששייכים לסביבה אחת.</p>
<p>ב-pipeline שראינו עד עכשיו, ה-CI דוחף (push) את השינוי אל היעד. <strong>GitOps</strong> הופך את הכיוון ל-pull. repo ב-git מחזיק את המצב הרצוי של ה-cluster (Helm values, manifests עם image tags), ו-agent בתוך ה-cluster, למשל <strong>Argo CD</strong> או <strong>Flux</strong>, מושך כל הזמן את ה-cluster אל מה שכתוב ב-git. הצעד האחרון של ה-CI הוא רק commit: "להעלות את ה-image tag ל-<code>3f2a9c1</code> בקובץ <code>envs/prod/values.yaml</code>".</p>
<p>מרוויחים כמה דברים בבת אחת. git הוא ה-audit log, עושים rollback עם <code>git revert</code>, ה-CI לא צריך credentials ל-cluster, ו-drift שנוצר מ-<code>kubectl edit</code> ידני מתבטל אוטומטית.</p>
<blockquote>💡 Real world: setup נפוץ הוא שני repos: <code>app</code> (הקוד, שם ה-CI בונה image) ו-<code>platform-config</code> (ה-GitOps, ש-Argo CD עוקב אחריו). בוט פותח PR ב-repo הקונפיגורציה שמעלה את ה-tag, וה-merge שלו הוא ה-deploy.</blockquote>
<p>חזור ל-release השבור. עם build אחד לכל commit, ו-digest אחד שעובר בין הסביבות, "ב-staging בדקו משהו אחר" כבר לא יכול לקרות. קח מהשיעור שני משפטים: בונים פעם אחת ופורסים הרבה, וסומכים על tokens במקום על מפתחות. מכאן אפשר להעמיק ב-<a href="#/lesson/k8s-helm-gitops">Helm ו-GitOps</a>, או להבין מה עומד מאחורי ה-role הזה בשיעור על <a href="#/lesson/cloud-iam-security">IAM בענן</a>.</p>`
      }
    }
  ],
  diagram: `dev pushes -> [CI: lint -> test -> build -> scan -> push image:sha]
                                                   |
                         commit tag bump -> config repo (git = desired state)
                                                   |
                          Argo CD / Flux pulls & reconciles
                     dev cluster --> staging cluster --(approval)--> prod (canary -> 100%)`,
  handsOn: [
    { cmd: "gh workflow run ci-cd.yml --ref main && gh run watch", what: { en: "Trigger a GitHub Actions workflow and stream its progress from the terminal.", he: "מפעיל workflow ב-GitHub Actions ומציג את ההתקדמות בטרמינל." } },
    { cmd: "act -j test", what: { en: "Run a GitHub Actions job locally in Docker with nektos/act to debug faster.", he: "מריץ job של GitHub Actions מקומית ב-Docker עם nektos/act כדי לדבג מהר יותר." } },
    { cmd: "argocd app diff my-app && argocd app sync my-app", what: { en: "See what Argo CD would change, then sync the cluster to git.", he: "רואים מה Argo CD ישנה, ואז מסנכרנים את ה-cluster ל-git." } },
    { cmd: "aws iam create-open-id-connect-provider --url https://token.actions.githubusercontent.com --client-id-list sts.amazonaws.com", what: { en: "One-time: let AWS trust GitHub's OIDC tokens (thumbprint no longer required for GitHub).", he: "פעם אחת: לגרום ל-AWS לסמוך על ה-OIDC tokens של GitHub (כבר לא צריך thumbprint עבור GitHub)." } }
  ],
  mnemonic: {
    en: "\"Build once, deploy many; trust tokens, not keys.\" Delivery = a button to prod; Deployment = no button.",
    he: "\"בונים פעם אחת, פורסים הרבה; סומכים על tokens, לא על מפתחות.\" Delivery = יש כפתור לפרוד; Deployment = אין כפתור."
  },
  pitfalls: [
    { en: "Rebuilding the image per environment — staging tested different bytes than prod is running. Promote the same digest.", he: "לבנות image מחדש לכל סביבה — ב-staging בדקו בייטים אחרים ממה שרץ בפרוד. מקדמים את אותו digest." },
    { en: "Long-lived cloud keys stored as CI secrets. Use OIDC federation with tightly scoped trust conditions.", he: "מפתחות ענן ארוכי-טווח ב-secrets של ה-CI. משתמשים ב-OIDC federation עם תנאי trust מצומצמים." },
    { en: "Running untrusted PR code (from forks) with access to secrets via pull_request_target — classic supply-chain hole.", he: "להריץ קוד PR לא אמין (מ-forks) עם גישה ל-secrets דרך pull_request_target — חור supply-chain קלאסי." },
    { en: "Flaky tests that everyone just re-runs. They train the team to ignore red builds; quarantine and fix them.", he: "טסטים flaky שכולם פשוט מריצים מחדש. זה מאמן את הצוות להתעלם מ-build אדום; מבודדים ומתקנים." }
  ],
  interview: [
    {
      q: { en: "Continuous delivery vs continuous deployment?", he: "Continuous delivery מול continuous deployment?" },
      a: { en: "Both keep every main commit releasable and automatically deployed to pre-prod. Delivery has a manual approval before prod; deployment has none — every green commit reaches prod automatically, relying on tests, canaries and auto-rollback.", he: "בשניהם כל commit ב-main מוכן לשחרור ונפרס אוטומטית ל-pre-prod. ב-delivery יש אישור ידני לפני פרוד; ב-deployment אין — כל commit ירוק מגיע לפרוד אוטומטית, בהסתמך על טסטים, canaries ו-rollback אוטומטי." }
    },
    {
      q: { en: "How do you give a CI pipeline access to AWS securely?", he: "איך נותנים ל-pipeline של CI גישה ל-AWS בצורה מאובטחת?" },
      a: { en: "OIDC federation: register the CI's OIDC issuer as an identity provider, create a role whose trust policy only accepts tokens for a specific repo and branch/environment, grant it least-privilege permissions. The job exchanges its JWT for ~1h temporary credentials — no static keys to leak or rotate.", he: "OIDC federation: רושמים את ה-OIDC issuer של ה-CI כ-identity provider, יוצרים role שה-trust policy שלו מקבל רק tokens של repo מסוים ו-branch/environment, ונותנים לו הרשאות least privilege. ה-job מחליף את ה-JWT ב-credentials זמניים לשעה — אין מפתחות סטטיים שידלפו או שצריך לסובב." }
    }
  ],
  quiz: [
    {
      q: { en: "Your pipeline rebuilds the Docker image separately for staging and prod. Main risk?", he: "ה-pipeline בונה את ה-Docker image מחדש בנפרד ל-staging ולפרוד. מה הסיכון המרכזי?" },
      options: [
        { en: "Slightly higher CI cost, nothing else", he: "עלות CI קצת גבוהה יותר, וזהו" },
        { en: "Prod may run different bytes than what was tested (new base image, deps)", he: "בפרוד עלולים לרוץ בייטים שונים ממה שנבדק (base image חדש, dependencies)" },
        { en: "Docker doesn't allow the same tag twice", he: "Docker לא מאפשר אותו tag פעמיים" },
        { en: "It breaks GitOps", he: "זה שובר GitOps" }
      ],
      answer: 1,
      explain: { en: "Build once, deploy many. Floating base tags and dependency ranges mean two builds of the same commit can differ.", he: "Build once, deploy many. Base tags צפים וטווחי גרסאות של dependencies אומרים ששני builds של אותו commit יכולים להיות שונים." }
    },
    {
      q: { en: "What does OIDC in CI replace?", he: "מה OIDC ב-CI מחליף?" },
      options: [
        { en: "Unit tests", he: "Unit tests" },
        { en: "Long-lived cloud access keys stored as secrets", he: "מפתחות גישה לענן ארוכי-טווח שנשמרים כ-secrets" },
        { en: "The container registry", he: "ה-container registry" },
        { en: "TLS certificates", he: "תעודות TLS" }
      ],
      answer: 1,
      explain: { en: "Each job gets a signed identity token and exchanges it for short-lived credentials. Nothing static to leak.", he: "כל job מקבל identity token חתום ומחליף אותו ב-credentials קצרי-מועד. אין שום דבר סטטי שידלוף." }
    },
    {
      q: { en: "In GitOps, how is a production deploy typically triggered?", he: "ב-GitOps, איך בדרך כלל מופעל deploy לפרוד?" },
      options: [
        { en: "CI runs kubectl apply with an admin kubeconfig", he: "ה-CI מריץ kubectl apply עם kubeconfig של admin" },
        { en: "An engineer SSHs into a node", he: "מהנדס נכנס ב-SSH ל-node" },
        { en: "Merging a commit that changes the desired state in git; an in-cluster agent syncs it", he: "Merge של commit שמשנה את המצב הרצוי ב-git; agent בתוך ה-cluster מסנכרן" },
        { en: "Restarting the Argo CD pod", he: "ריסטרט ל-pod של Argo CD" }
      ],
      answer: 2,
      explain: { en: "GitOps is pull-based: Argo CD/Flux reconcile the cluster to git. Rollback = git revert.", he: "GitOps מבוסס pull: Argo CD/Flux מסנכרנים את ה-cluster ל-git. Rollback = git revert." }
    },
    {
      q: { en: "Which DORA metric captures 'how often our deploys cause incidents'?", he: "איזה מדד DORA מודד \"כמה פעמים ה-deploys שלנו גורמים לתקלות\"?" },
      options: [
        { en: "Deployment frequency", he: "Deployment frequency" },
        { en: "Lead time for changes", he: "Lead time for changes" },
        { en: "Change failure rate", he: "Change failure rate" },
        { en: "MTTR", he: "MTTR" }
      ],
      answer: 2,
      explain: { en: "Change failure rate = % of deployments causing a failure in production.", he: "Change failure rate = אחוז ה-deployments שגורמים לתקלה בפרודקשן." }
    }
  ],
  related: ["k8s-helm-gitops", "cloud-iac", "cloud-iam-security"]
});

window.INFRA.lessons.push({
  id: "cloud-serverless",
  track: "cloud",
  order: 7,
  icon: "⚡",
  level: 2,
  minutes: 12,
  title: { en: "Serverless: Lambda, Functions, Cloud Run", he: "Serverless: Lambda, Functions, Cloud Run" },
  tldr: {
    en: "Serverless = you ship code, the platform runs it per event, scales from zero to thousands in seconds, and bills per millisecond — great for spiky work, pricey for constant load, with cold starts as the tax.",
    he: "Serverless = שולחים קוד, הפלטפורמה מריצה אותו לכל event, עושה scale מאפס לאלפים בשניות, ומחייבת לפי מילי-שנייה — מעולה לעומס קופצני, יקר לעומס קבוע, ו-cold starts הם המס."
  },
  intro: {
    en: `<p>Two teams moved to Lambda in the same quarter. The first runs an API that gets a million requests a month, and its bill dropped to about two dollars. The second runs an API with a hundred requests every second, and it now pays about five times what its old servers cost. Both teams followed the same advice: "go serverless, it's cheaper."</p>
<p>In this lesson we'll see what serverless really gives you, why the first request is sometimes slow, and what a function must handle when events arrive twice. At the end we'll do the arithmetic for both teams, so that you can do it for yours before you move.</p>`,
    he: `<p>שני צוותים עברו ל-Lambda באותו רבעון. לראשון יש API שמקבל מיליון בקשות בחודש, והחשבון שלו ירד לבערך שני דולרים. לשני יש API עם מאה בקשות בכל שנייה, והוא משלם עכשיו בערך פי חמישה ממה שעלו השרתים הישנים. שני הצוותים הלכו לפי אותה עצה: "עברו ל-serverless, זה יותר זול".</p>
<p>בשיעור הזה נראה מה serverless באמת נותן, למה הבקשה הראשונה לפעמים איטית, ועם מה פונקציה צריכה להתמודד כש-events מגיעים פעמיים. בסוף נעשה את החשבון של שני הצוותים, כדי שתוכל לעשות אותו גם לצוות שלך לפני שעוברים.</p>`
  },
  analogy: {
    en: "Serverless is a taxi; a VM is owning a car. With a taxi you pay only for the ride, never for parking, and a hundred taxis can show up for a wedding. But if you drive 8 hours every day, a taxi gets expensive fast, and sometimes you wait a few minutes for one to arrive (cold start).",
    he: "Serverless זה מונית; VM זה רכב פרטי. במונית משלמים רק על הנסיעה, אף פעם לא על חניה, ומאה מוניות יכולות להגיע לחתונה. אבל אם נוסעים 8 שעות כל יום, מונית נהיית יקרה מהר, ולפעמים מחכים כמה דקות שתגיע (cold start)."
  },
  sections: [
    {
      h: { en: "There are servers, just not yours", he: "יש שרתים, הם פשוט לא שלך" },
      body: {
        en: `<p>The name is a small lie. There are servers, but you don't see them, you don't patch them, and you don't pay for them while they're idle. You hand over code, and the platform runs it when something happens. In short: <strong>no capacity planning, scale to zero, pay per use, event-driven</strong>.</p>
<p>The three big platforms agree on that and differ in the details:</p>
<table>
<tr><th></th><th>AWS Lambda</th><th>Azure Functions</th><th>Google Cloud Run</th></tr>
<tr><td>Unit</td><td>Function (zip or container image)</td><td>Function</td><td>Any container listening on $PORT</td></tr>
<tr><td>Max duration</td><td>30 min</td><td>5-10 min (Consumption), unlimited on Flex Consumption and Premium</td><td>60 min per request (jobs: up to 7 days)</td></tr>
<tr><td>Memory</td><td>128 MB - 10 GB (CPU scales with memory)</td><td>1.5 GB (Consumption) / up to 14 GB Premium</td><td>up to 32 GiB</td></tr>
<tr><td>Concurrency per instance</td><td>1 request</td><td>Multiple</td><td>Up to 1000 (default 80)</td></tr>
</table>
<p>The last row matters more than it seems. A Lambda environment handles one request at a time, so 500 concurrent requests mean 500 execution environments, and 500 connections to your database if each one opens its own. A Cloud Run instance serves many requests together, much like an ordinary web server.</p>
<p>Those environments have to come from somewhere, and creating one takes time.</p>`,
        he: `<p>השם הוא שקר קטן. יש שרתים, אבל אתה לא רואה אותם, לא עושה להם patch ולא משלם עליהם כשהם idle. אתה מוסר קוד, והפלטפורמה מריצה אותו כשמשהו קורה. בקצרה: <strong>אין תכנון קיבולת, scale to zero, תשלום לפי שימוש, מונחה events</strong>.</p>
<p>שלוש הפלטפורמות הגדולות מסכימות על זה ונבדלות בפרטים:</p>
<table>
<tr><th></th><th>AWS Lambda</th><th>Azure Functions</th><th>Google Cloud Run</th></tr>
<tr><td>יחידה</td><td>פונקציה (zip או container image)</td><td>פונקציה</td><td>כל קונטיינר שמאזין ל-$PORT</td></tr>
<tr><td>זמן ריצה מקסימלי</td><td>30 דקות</td><td>5-10 דקות (Consumption), ללא הגבלה ב-Flex Consumption וב-Premium</td><td>60 דקות לבקשה (jobs: עד 7 ימים)</td></tr>
<tr><td>זיכרון</td><td>128 MB - 10 GB (ה-CPU גדל עם הזיכרון)</td><td>1.5 GB (Consumption) / עד 14 GB ב-Premium</td><td>עד 32 GiB</td></tr>
<tr><td>Concurrency ל-instance</td><td>בקשה אחת</td><td>כמה</td><td>עד 1000 (ברירת מחדל 80)</td></tr>
</table>
<p>השורה האחרונה חשובה יותר ממה שנראה. environment של Lambda מטפל בבקשה אחת בכל פעם, ולכן 500 בקשות במקביל הן 500 execution environments, וגם 500 חיבורי DB אם כל אחד פותח חיבור משלו. instance של Cloud Run משרת הרבה בקשות ביחד, בדומה לשרת web רגיל.</p>
<p>ה-environments האלה צריכים להגיע מאיפשהו, ויצירה של אחד כזה לוקחת זמן.</p>`
      }
    },
    {
      h: { en: "Why is the first request slow?", he: "למה הבקשה הראשונה איטית?" },
      body: {
        en: `<p>When a request arrives and no warm environment is free, the platform builds one. It allocates a micro-VM (Firecracker, for Lambda), downloads your code or image, starts the runtime, and runs your init code: imports, database clients, config. Only then does it call your function. All this is a <strong>cold start</strong>.</p>
<p>How long does it take? With Node, Python or Go, typically <strong>~100-400 ms</strong>. With Java or .NET and a heavy framework, <strong>1-5+ s</strong>. Putting the function inside a VPC used to make it far worse, but that's mostly fixed.</p>
<p>Much of that time is yours to shorten. Keep the package small, and load rarely used dependencies only when they are needed. Create clients <em>outside</em> the handler, because code there runs once, and warm invocations reuse the result. For Java, Python and .NET, Lambda SnapStart starts from a snapshot of the initialized runtime.</p>
<p>You can also pay to avoid the problem: <strong>provisioned concurrency</strong> in Lambda, the Premium plan in Azure and <code>min-instances</code> in Cloud Run all keep N instances warm. It works, but you're paying for idle again.</p>
<blockquote>💡 Real world: with steady traffic, cold starts usually hit &lt;1% of requests. They hurt most on endpoints that are called rarely and need to be fast, exactly the ones where a user notices a 3-second login.</blockquote>
<p>For work that no user is waiting for, a cold start hardly matters. That's where functions feel most at home.</p>`,
        he: `<p>כשמגיעה בקשה ואין environment חם פנוי, הפלטפורמה בונה אחד. היא מקצה micro-VM (ב-Lambda זה Firecracker), מורידה את הקוד או את ה-image, מפעילה את ה-runtime, ומריצה את קוד ה-init שלך: imports, DB clients, config. רק אז היא קוראת לפונקציה. לכל זה קוראים <strong>cold start</strong>.</p>
<p>כמה זמן זה לוקח? ב-Node, Python או Go בדרך כלל <strong>~100-400 ms</strong>. ב-Java או ב-.NET עם frameworks כבדים, <strong>1-5+ שניות</strong>. פעם פונקציה בתוך VPC הייתה איטית הרבה יותר, והיום זה ברובו תוקן.</p>
<p>חלק גדול מהזמן הזה בידיים שלך. שמור על חבילה קטנה, ועשה lazy-load ל-dependencies שמשתמשים בהם לעתים רחוקות. צור clients <em>מחוץ</em> ל-handler, כי הקוד שם רץ פעם אחת, והפעלות חמות משתמשות בתוצאה שוב. ל-Java, Python ו-.NET יש Lambda SnapStart, שמתחיל מ-snapshot של runtime שכבר עבר אתחול.</p>
<p>אפשר גם לשלם כדי להימנע מהבעיה: <strong>provisioned concurrency</strong> ב-Lambda, ה-Premium plan ב-Azure ו-<code>min-instances</code> ב-Cloud Run מחזיקים N instances חמים. זה עובד, אבל שוב משלמים על idle.</p>
<blockquote>💡 Real world: בתעבורה יציבה cold starts פוגעים בדרך כלל בפחות מ-1% מהבקשות. הם כואבים בעיקר ב-endpoints שנקראים לעתים רחוקות וצריכים להיות מהירים, בדיוק אלה שבהם משתמש שם לב ל-login של 3 שניות.</blockquote>
<p>בעבודה שאף משתמש לא מחכה לה, cold start כמעט לא משנה. שם הפונקציות מרגישות הכי בבית.</p>`
      }
    },
    {
      h: { en: "Glue between services", he: "דבק בין שירותים" },
      body: {
        en: `<p>A function wakes up because something happened. The typical "somethings" are these:</p>
<ul>
<li><strong>HTTP</strong>: a request through API Gateway, a Function URL or a Cloud Run URL.</li>
<li><strong>Storage</strong>: an image is uploaded to S3, and the function creates a thumbnail.</li>
<li><strong>Queue or stream</strong>: messages from SQS, Kinesis, Kafka, Pub/Sub or Service Bus arrive in batches.</li>
<li><strong>Schedule</strong>: EventBridge Scheduler, Cloud Scheduler or a timer trigger starts a nightly cleanup, a cron without a server.</li>
<li><strong>Database changes</strong>: DynamoDB Streams or the Cosmos DB change feed report every update.</li>
</ul>
<p>There's a catch that isn't visible in a demo. Event delivery is <strong>at-least-once</strong>, so sooner or later the same event will reach your function twice. If the function charges a credit card, the customer is charged twice. Make the handler <strong>idempotent</strong>: remember event IDs you've already handled, or use conditional writes.</p>
<p>Also decide what happens to an event that always fails. Without a <strong>DLQ or an on-failure destination</strong>, it may be retried again and again and then be lost.</p>
<blockquote>⚠️ Production tip: never let a Lambda that is triggered by uploads to bucket X write its output back to bucket X under the same prefix. That's infinite recursion and an infinite bill. AWS now detects some of these loops, but don't rely on it.</blockquote>
<p>And since we've mentioned the bill, it's time to open it.</p>`,
        he: `<p>פונקציה מתעוררת כי משהו קרה. אלה ה"משהו" הנפוצים:</p>
<ul>
<li><strong>HTTP</strong>: בקשה דרך API Gateway, דרך Function URL או דרך URL של Cloud Run.</li>
<li><strong>Storage</strong>: תמונה עלתה ל-S3, והפונקציה יוצרת thumbnail.</li>
<li><strong>תור או stream</strong>: הודעות מ-SQS, Kinesis, Kafka, Pub/Sub או Service Bus מגיעות ב-batches.</li>
<li><strong>Schedule</strong>: שירות כמו EventBridge Scheduler, Cloud Scheduler או timer trigger מפעיל ניקוי לילי, cron בלי שרת.</li>
<li><strong>שינויים ב-DB</strong>: DynamoDB Streams או ה-change feed של Cosmos DB מדווחים על כל עדכון.</li>
</ul>
<p>יש כאן מלכודת שלא רואים בדמו. מסירת events (event-driven) היא <strong>at-least-once</strong>, ולכן במוקדם או במאוחר אותו event יגיע לפונקציה פעמיים. אם הפונקציה מחייבת כרטיס אשראי, הלקוח יחויב פעמיים. כתוב handlers שהם <strong>idempotent</strong>: זכור event IDs שכבר טיפלת בהם (dedupe), או השתמש ב-conditional writes.</p>
<p>צריך גם להחליט מה קורה ל-event שתמיד נכשל. בלי <strong>DLQ או on-failure destination</strong>, הוא עלול לנסות שוב ושוב ואז ללכת לאיבוד.</p>
<blockquote>⚠️ Production tip: אף פעם אל תיתן ל-Lambda שמופעלת מהעלאות ל-bucket X לכתוב את הפלט בחזרה ל-bucket X באותו prefix. זו רקורסיה אינסופית וחשבון אינסופי. AWS מזהים היום חלק מהלולאות האלה, אבל אל תסמוך על זה.</blockquote>
<p>ואם כבר הזכרנו את החשבון, הגיע הזמן לפתוח אותו.</p>`
      }
    },
    {
      h: { en: "Two teams, two bills", he: "שני צוותים, שני חשבונות" },
      body: {
        en: `<p>Lambda (x86, us-east-1) charges <strong>$0.20 per 1M requests plus ~$0.0000167 per GB-second</strong>, which is memory multiplied by time. The free tier covers 1M requests and 400K GB-s a month, and we'll ignore it here.</p>
<p><strong>The first team</strong> gets 1M requests/month, 200 ms each, with 512 MB. That's 100,000 GB-s, so $1.67 for compute and $0.20 for requests: about <strong>$2 a month</strong>. A t3.small running 24/7 costs about $15, and it would sit idle most of the time. Serverless wins big.</p>
<p><strong>The second team</strong> has the same function at 100 req/s sustained, about 260M requests a month. That's 26M GB-s: ~$433 for compute and $52 for requests, about <strong>$485 a month</strong>. API Gateway, at ~$1 per million, adds another $260. Two c7g.large instances behind a load balancer (LB) handle the same traffic for about $150.</p>
<p>Nothing changed except how busy the function is. That gives a rule of thumb: serverless is cheaper when an equivalent server would be used less than ~20-30% of the time on average. Count the hidden costs too: API Gateway, NAT for functions in a VPC, and CloudWatch Logs ingestion ($0.50/GB) are sometimes larger than the compute.</p>
<p>On the other side of the scale, put the engineers' time. Not patching and not planning capacity is a real saving, and it may justify a somewhat higher bill.</p>
<p>So the advice both teams followed was only half of a sentence. Spiky work goes to serverless, steady work goes to servers. To compare it with the other cloud models, see <a href="#/lesson/cloud-models">IaaS, PaaS and the rest</a>. To make events safe to process twice, continue to <a href="#/lesson/arch-queues">queues</a>.</p>`,
        he: `<p>Lambda (x86, us-east-1) גובה <strong>$0.20 למיליון בקשות ועוד ~$0.0000167 ל-GB-second</strong>, כלומר זיכרון כפול זמן. ה-free tier מכסה מיליון בקשות ו-400K GB-s בחודש, וכאן נתעלם ממנו.</p>
<p><strong>הצוות הראשון</strong> מקבל מיליון בקשות בחודש, 200 ms כל אחת, עם 512 MB. אלה 100,000 GB-s, כלומר $1.67 על compute ו-$0.20 על בקשות: בערך <strong>$2 בחודש</strong>. שרת t3.small שרץ 24/7 עולה בערך $15, ורוב הזמן הוא היה עומד בלי עבודה. Serverless מנצח בגדול.</p>
<p><strong>לצוות השני</strong> יש אותה פונקציה עם 100 בקשות בשנייה באופן קבוע, בערך 260 מיליון בקשות בחודש. אלה 26M GB-s: בערך $433 על compute ו-$52 על בקשות, ביחד כ-<strong>$485 בחודש</strong>. שירות API Gateway, במחיר של ~$1 למיליון, מוסיף עוד $260. שני c7g.large מאחורי LB מטפלים באותה תעבורה בבערך $150.</p>
<p>שום דבר לא השתנה חוץ מכמה הפונקציה עסוקה. מכאן כלל האצבע: serverless זול יותר כששרת מקביל היה מנוצל בממוצע פחות מ-~20-30% (ה-utilization שלו). סופרים גם את העלויות הנסתרות: API Gateway, תעבורת NAT של פונקציות בתוך VPC, ו-ingestion ל-CloudWatch Logs ($0.50 ל-GB) גדולים לפעמים מה-compute עצמו.</p>
<p>בצד השני של המאזניים שים את הזמן של המהנדסים. בלי patching ובלי תכנון קיבולת זה חיסכון אמיתי, והוא יכול להצדיק חשבון קצת יותר גבוה.</p>
<p>אז העצה ששני הצוותים שמעו הייתה רק חצי משפט. עבודה קופצנית הולכת ל-serverless, ועבודה יציבה הולכת לשרתים. כדי להשוות למודלי הענן האחרים, חזור ל-<a href="#/lesson/cloud-models">IaaS, PaaS והשאר</a>. כדי שיהיה בטוח לעבד event פעמיים, המשך לשיעור על <a href="#/lesson/arch-queues">תורים</a>.</p>`
      }
    }
  ],
  diagram: `event (HTTP / S3 upload / SQS msg / cron)
        |
        v
  [warm instance?] --yes--> run handler (~ms)
        | no
        v
  cold start: micro-VM -> fetch code -> runtime init -> your init  (100ms - 5s)
        |
        v
  run handler --> success | error -> retry -> DLQ`,
  handsOn: [
    { cmd: "aws lambda invoke --function-name thumbnailer --payload '{\"key\":\"cat.jpg\"}' --cli-binary-format raw-in-base64-out out.json && cat out.json", what: { en: "Invoke a Lambda directly and read its response.", he: "מפעיל Lambda ישירות וקורא את התשובה." } },
    { cmd: "aws logs tail /aws/lambda/thumbnailer --follow --filter-pattern 'Init Duration'", what: { en: "Spot cold starts: the REPORT line includes 'Init Duration' only on cold invocations.", he: "מזהים cold starts: שורת ה-REPORT מכילה 'Init Duration' רק בהפעלות קרות." } },
    { cmd: "gcloud run deploy api --image=europe-docker.pkg.dev/acme/app/api:3f2a9c1 --min-instances=1 --max-instances=50 --concurrency=80 --region=europe-west1", what: { en: "Cloud Run with one warm instance (no cold start for the first user) and a cost ceiling via max-instances.", he: "Cloud Run עם instance חם אחד (בלי cold start למשתמש הראשון) ותקרת עלות דרך max-instances." } },
    { cmd: "aws lambda put-function-concurrency --function-name thumbnailer --reserved-concurrent-executions 50", what: { en: "Cap concurrency so a burst can't exhaust your DB connections or account limit.", he: "מגביל concurrency כדי ש-burst לא ימצה את חיבורי ה-DB או את ה-limit של ה-account." } }
  ],
  mnemonic: {
    en: "\"Spiky? Go serverless. Steady? Go servers.\" Plus the 3 I's of good functions: Idempotent, Initialized outside the handler, Instrumented with a DLQ.",
    he: "\"קופצני? serverless. יציב? שרתים.\" ועוד שלושה כללים לפונקציה טובה: idempotent, אתחול מחוץ ל-handler, ו-DLQ מוגדר."
  },
  pitfalls: [
    { en: "Opening a new DB connection per invocation with 1,000 concurrent Lambdas — instant 'too many connections'. Use RDS Proxy or a connection-friendly data store, and cap concurrency.", he: "לפתוח חיבור DB חדש בכל הפעלה עם 1,000 Lambdas במקביל — מיד 'too many connections'. משתמשים ב-RDS Proxy או ב-data store שמתאים לזה, ומגבילים concurrency." },
    { en: "Non-idempotent handlers: an SQS retry charges the customer twice.", he: "Handlers לא idempotent: retry של SQS מחייב את הלקוח פעמיים." },
    { en: "Using functions for long, steady, CPU-heavy work (video transcoding all day) — both the 30-min limit and the bill will hurt.", he: "להשתמש בפונקציות לעבודה ארוכה, קבועה וכבדת CPU (טרנסקודינג וידאו כל היום) — גם מגבלת 30 הדקות וגם החשבון יכאיבו." }
  ],
  interview: [
    {
      q: { en: "What causes a cold start and how do you reduce it?", he: "מה גורם ל-cold start ואיך מקטינים אותו?" },
      a: { en: "A new execution environment must be created: micro-VM, code download, runtime boot, and your init code. Reduce with smaller packages, lighter runtimes, lazy imports, initializing clients outside the handler, SnapStart, or paying for warm capacity (provisioned concurrency / min instances).", he: "צריך ליצור execution environment חדש: micro-VM, הורדת קוד, עליית runtime, וקוד ה-init שלך. מקטינים עם חבילות קטנות, runtimes קלים, lazy imports, אתחול clients מחוץ ל-handler, SnapStart, או תשלום על קיבולת חמה (provisioned concurrency / min instances)." }
    },
    {
      q: { en: "When would you NOT choose serverless?", he: "מתי לא תבחר serverless?" },
      a: { en: "Sustained high-throughput load (cheaper on reserved VMs/containers), long-running or stateful processes, strict p99 latency where cold starts are unacceptable, workloads needing GPUs or special hardware, or when per-instance concurrency limits overwhelm downstream systems.", he: "עומס גבוה ויציב (זול יותר על VMs/קונטיינרים עם reservation), תהליכים ארוכים או stateful, דרישות p99 latency קשוחות שבהן cold start לא מקובל, workloads שצריכים GPU או חומרה מיוחדת, או כשה-concurrency לכל instance מציף מערכות downstream." }
    }
  ],
  quiz: [
    {
      q: { en: "Which workload is the BEST fit for Lambda/Functions?", he: "איזה workload הכי מתאים ל-Lambda/Functions?" },
      options: [
        { en: "A WebSocket server holding 50K connections 24/7", he: "שרת WebSocket שמחזיק 50K חיבורים 24/7" },
        { en: "Resizing images when users upload them (bursty, a few thousand/day)", he: "שינוי גודל תמונות כשמשתמשים מעלים אותן (קופצני, כמה אלפים ביום)" },
        { en: "A 3-hour nightly ML training job on GPUs", he: "אימון ML של 3 שעות כל לילה על GPUs" },
        { en: "A PostgreSQL primary", he: "PostgreSQL primary" }
      ],
      answer: 1,
      explain: { en: "Event-driven, short, bursty, stateless — textbook serverless. The others are long-running, stateful, or need special hardware.", he: "מונחה events, קצר, קופצני, stateless — serverless מהספר. האחרים ארוכים, stateful, או צריכים חומרה מיוחדת." }
    },
    {
      q: { en: "Where should you create the DB client in a Lambda handler file?", he: "איפה צריך ליצור את ה-DB client בקובץ של Lambda?" },
      options: [
        { en: "Inside the handler, so each request gets a fresh one", he: "בתוך ה-handler, כדי שכל בקשה תקבל חדש" },
        { en: "Outside the handler, at module scope, so warm invocations reuse it", he: "מחוץ ל-handler, ברמת ה-module, כדי שהפעלות חמות ישתמשו בו מחדש" },
        { en: "In a separate Lambda", he: "ב-Lambda נפרדת" },
        { en: "It doesn't matter", he: "זה לא משנה" }
      ],
      answer: 1,
      explain: { en: "Module-scope code runs once per execution environment (during init) and survives between warm invocations.", he: "קוד ברמת ה-module רץ פעם אחת לכל execution environment (בזמן ה-init) ושורד בין הפעלות חמות." }
    },
    {
      q: { en: "An SQS-triggered function sometimes processes the same message twice. Correct fix?", he: "פונקציה שמופעלת מ-SQS לפעמים מעבדת את אותה הודעה פעמיים. מה התיקון הנכון?" },
      options: [
        { en: "Open a support ticket — SQS is broken", he: "לפתוח טיקט — SQS שבור" },
        { en: "Make the handler idempotent (dedupe by message ID / conditional write)", he: "להפוך את ה-handler ל-idempotent (dedupe לפי message ID / conditional write)" },
        { en: "Set memory to 10 GB", he: "להגדיר זיכרון ל-10 GB" },
        { en: "Disable retries entirely", he: "לבטל retries לגמרי" }
      ],
      answer: 1,
      explain: { en: "Standard SQS is at-least-once by design. Idempotency is the consumer's job; disabling retries just loses messages.", he: "SQS standard הוא at-least-once בכוונה. Idempotency זה התפקיד של ה-consumer; ביטול retries רק מאבד הודעות." }
    }
  ],
  related: ["cloud-models", "cloud-finops", "arch-queues"]
});

window.INFRA.lessons.push({
  id: "cloud-iam-security",
  track: "cloud",
  order: 8,
  icon: "🔐",
  level: 2,
  minutes: 15,
  title: { en: "Cloud IAM & Security", he: "IAM ואבטחה בענן" },
  tldr: {
    en: "In the cloud, identity is the new perimeter: every API call is checked against policies (explicit deny wins, default is deny), so give workloads short-lived roles with least privilege, keep secrets in a vault, encrypt everything, and log every call.",
    he: "בענן, הזהות היא ה-perimeter החדש: כל קריאת API נבדקת מול policies (explicit deny מנצח, ברירת המחדל היא deny), אז נותנים ל-workloads roles קצרי-מועד עם least privilege, שומרים secrets בכספת, מצפינים הכל, ומתעדים כל קריאה."
  },
  intro: {
    en: `<p>The task looks small. A service that runs in Kubernetes needs to save uploaded files to S3. Someone creates an access key and puts it in an environment variable. It answers AccessDenied, so someone else changes the policy to <code>s3:*</code> on <code>*</code>. Now it works, and the ticket is closed.</p>
<p>In ten minutes, two people have created a permanent password to every file the company has, and they've put it in a place where it's easy to leak. In this lesson we'll do the same task properly. You'll learn to read a policy, to understand why AWS says no, to give a pod an identity with no key, and to leave a trail that an attacker can't erase.</p>`,
    he: `<p>המשימה נראית קטנה. service שרץ ב-Kubernetes צריך לשמור קבצים שהועלו ב-S3. מישהו יוצר access key ושם אותו במשתנה סביבה. התשובה היא AccessDenied, אז מישהו אחר משנה את ה-policy ל-<code>s3:*</code> על <code>*</code>. עכשיו זה עובד, והטיקט נסגר.</p>
<p>תוך עשר דקות שני אנשים יצרו סיסמה קבועה לכל קובץ שיש לחברה, ושמו אותה במקום שקל לה לדלוף ממנו. בשיעור הזה נעשה את אותה משימה כמו שצריך. תלמד לקרוא policy, להבין למה AWS אומרים לא, לתת ל-pod זהות בלי מפתח, ולהשאיר עקבות שתוקף לא יכול למחוק.</p>`
  },
  analogy: {
    en: "IAM is a hotel key-card system. Identities are guests and staff; policies are what each card opens. A role is the housekeeping card you check out at the start of a shift and return at the end — nobody takes it home. Least privilege: the pool guy's card doesn't open the safe. And CloudTrail is the log of every door swipe, which is how you find out who was in room 404 at 3 AM.",
    he: "IAM זה מערכת כרטיסי-מפתח של מלון. Identities הם האורחים והצוות; policies הם מה שכל כרטיס פותח. Role זה כרטיס של צוות הניקיון שלוקחים בתחילת משמרת ומחזירים בסופה — אף אחד לא לוקח אותו הביתה. Least privilege: הכרטיס של איש הבריכה לא פותח את הכספת. ו-CloudTrail זה הלוג של כל העברת כרטיס בדלת — ככה מגלים מי היה בחדר 404 ב-3 בלילה."
  },
  sections: [
    {
      h: { en: "Who are you, and what may you do?", he: "מי אתה, ומה מותר לך?" },
      body: {
        en: `<p>Every call to a cloud API answers two questions. The <strong>principal</strong> is the "who": a person, a group, or a workload identity such as a role, a service account or a managed identity. The <strong>policy</strong> is the "what": a JSON document with an Effect, an Action, a Resource and sometimes a Condition.</p>
<p>Here is the policy our service should have had. Read it as a sentence:</p>
<pre>{
  "Version": "2012-10-17",
  "Statement": [{
    "Effect": "Allow",
    "Action": ["s3:GetObject", "s3:PutObject"],
    "Resource": "arn:aws:s3:::acme-uploads/tenants/*",
    "Condition": { "Bool": { "aws:SecureTransport": "true" } }
  }]
}</pre>
<p>"Allow reading and writing objects, only under <code>tenants/</code> in this one bucket, and only over TLS." Compare that with <code>s3:*</code> on <code>*</code>, which also means "delete every bucket".</p>
<p>A policy is attached to somebody, and the best somebody is a <strong>role</strong>. A role has no password and no keys. You <em>assume</em> it, and STS gives you temporary credentials, typically for 1 hour. People should sign in with SSO (IAM Identity Center, Entra ID, Google Workspace) and assume roles as well, so there are <strong>no IAM users with access keys for people</strong>.</p>
<p>The other clouds say it a bit differently. In Azure, an Entra ID identity gets an RBAC role assignment at some scope: management group, subscription, resource group or resource. In GCP, an IAM binding connects a member and a role on an org, folder, project or resource.</p>
<p>A service usually has more than one policy that speaks about it. What if they disagree?</p>`,
        he: `<p>כל קריאה ל-API של ענן עונה על שתי שאלות. ה-<strong>principal</strong> הוא ה"מי": אדם, קבוצה, או זהות של workload כמו role, service account או managed identity. ה-<strong>policy</strong> הוא ה"מה": מסמך JSON עם Effect, Action, Resource, ולפעמים Condition.</p>
<p>הנה ה-policy שה-service שלנו היה צריך לקבל. קרא אותו כמו משפט:</p>
<pre>{
  "Version": "2012-10-17",
  "Statement": [{
    "Effect": "Allow",
    "Action": ["s3:GetObject", "s3:PutObject"],
    "Resource": "arn:aws:s3:::acme-uploads/tenants/*",
    "Condition": { "Bool": { "aws:SecureTransport": "true" } }
  }]
}</pre>
<p>"מותר לקרוא ולכתוב אובייקטים, רק תחת <code>tenants/</code> ב-bucket הזה, ורק מעל TLS". השווה את זה ל-<code>s3:*</code> על <code>*</code>, שאומר גם "מותר למחוק כל bucket".</p>
<p>policy מצורף למישהו, והמישהו הכי טוב הוא <strong>role</strong>. ל-role אין סיסמה ואין מפתחות. עושים לו <em>assume</em>, ו-STS נותן credentials זמניים, בדרך כלל לשעה. גם אנשים צריכים להיכנס עם SSO (IAM Identity Center, Entra ID, Google Workspace) ולעשות assume ל-roles, כך ש<strong>אין IAM users עם access keys לאנשים</strong>.</p>
<p>בעננים האחרים אומרים את זה קצת אחרת. ב-Azure, זהות של Entra ID מקבלת RBAC role assignment ב-scope מסוים: management group, subscription, resource group או resource. ב-GCP, ה-IAM binding מחבר member ו-role על org, folder, project או resource.</p>
<p>בדרך כלל יש יותר מ-policy אחד שמדבר על אותו service. מה קורה כשהם לא מסכימים?</p>`
      }
    },
    {
      h: { en: "Why does AWS say no?", he: "למה AWS אומרים לא?" },
      body: {
        en: `<p>AWS always answers by the same order, and it begins with "no". A little simplified:</p>
<ol>
<li>Everything is denied by default. This is the <strong>implicit deny</strong>.</li>
<li>If any applicable policy (SCP, permission boundary, identity policy, resource policy, session policy) has an <strong>explicit Deny</strong>, the answer is <strong>DENIED</strong>. No Allow can override it.</li>
<li>Organization SCPs and permission boundaries are <em>ceilings</em>. They give nothing, but the action has to be allowed by them too.</li>
<li>Then an <strong>explicit Allow</strong> in an identity or resource policy is enough to let the request through.</li>
<li>If nothing matched, we're back at the implicit deny.</li>
</ol>
<p>The second step is what makes Deny so useful for guardrails. An SCP that says "Deny <code>*</code> outside eu-central-1 and il-central-1", or "Deny <code>cloudtrail:StopLogging</code>", can't be undone by an admin in a member account.</p>
<p>For everything else, aim for <strong>least privilege</strong>. Start from a managed read-only policy, let IAM Access Analyzer generate a tight policy from what the service really did, avoid <code>"Action": "*"</code> and <code>"Resource": "*"</code>, and remove unused permissions regularly.</p>
<blockquote>💡 Real world: when you get AccessDenied, check in this order: SCP, permission boundary, identity policy, resource policy (the bucket policy and the KMS key policy!), session tags. The KMS key policy is the one everyone forgets.</blockquote>
<p>Had our team followed that list, they'd have found the one missing permission instead of opening everything. The key in the environment variable is still there, though.</p>`,
        he: `<p>AWS תמיד עונים לפי אותו סדר, והוא מתחיל ב"לא". בפשטות:</p>
<ol>
<li>הכול אסור כברירת מחדל. זה ה-<strong>implicit deny</strong>.</li>
<li>אם יש <strong>Deny מפורש</strong> ב-policy רלוונטי כלשהו (SCP, permission boundary, identity policy, resource policy, session policy), התשובה היא <strong>DENIED</strong>. שום Allow לא יכול לעקוף אותו.</li>
<li>ה-SCPs של ה-Organization וה-permission boundaries הם <em>תקרה</em>. הם לא נותנים כלום, אבל גם הם צריכים לאפשר את הפעולה.</li>
<li>אחר כך <strong>Allow מפורש</strong> ב-identity policy או ב-resource policy מספיק כדי להעביר את הבקשה.</li>
<li>אם שום דבר לא התאים, חזרנו ל-implicit deny.</li>
</ol>
<p>הצעד השני הוא מה שהופך את Deny לשימושי כל כך ב-guardrails. SCP שאומר "Deny <code>*</code> מחוץ ל-eu-central-1 ו-il-central-1", או "Deny <code>cloudtrail:StopLogging</code>", לא ניתן לביטול על ידי admin ב-account בן.</p>
<p>בכל השאר שואפים ל-<strong>least privilege</strong>. מתחילים מ-policy מנוהל של read-only, נותנים ל-IAM Access Analyzer לייצר policy הדוק (policy generation) ממה שה-service באמת עשה, נמנעים מ-<code>"Action": "*"</code> ומ-<code>"Resource": "*"</code>, ומסירים באופן קבוע הרשאות שלא בשימוש.</p>
<blockquote>💡 Real world: כשמקבלים AccessDenied, בודקים לפי הסדר: SCP, permission boundary, identity policy, resource policy (ה-bucket policy וה-KMS key policy!), ו-session tags. את ה-KMS key policy כולם שוכחים.</blockquote>
<p>אם הצוות שלנו היה עובר על הרשימה הזו, הוא היה מוצא את ההרשאה האחת שחסרה במקום לפתוח הכול. אבל המפתח במשתנה הסביבה עדיין שם.</p>`
      }
    },
    {
      h: { en: "An identity for a pod", he: "זהות ל-pod" },
      body: {
        en: `<p>The way to remove the key is to stop giving the code a secret and give the <em>workload</em> an identity. The platform vouches for it, and the SDK fetches short-lived credentials by itself. Each platform has its own name for this:</p>
<ul>
<li><strong>EC2</strong> uses an instance profile, with credentials from the metadata service (IMDSv2).</li>
<li><strong>EKS</strong> uses IRSA or EKS Pod Identity, where a Kubernetes ServiceAccount maps to an IAM role.</li>
<li><strong>AKS</strong> uses Microsoft Entra Workload ID, and <strong>Azure VMs and App Service</strong> use a Managed Identity.</li>
<li><strong>GKE</strong> uses Workload Identity Federation for GKE, which maps a KSA (a Kubernetes service account) to a Google service account.</li>
</ul>
<p>With IRSA, the connection is one annotation:</p>
<pre>apiVersion: v1
kind: ServiceAccount
metadata:
  name: uploader
  namespace: web
  annotations:
    eks.amazonaws.com/role-arn: arn:aws:iam::123456789012:role/web-uploader</pre>
<p>A pod that uses the <code>uploader</code> ServiceAccount now acts as the <code>web-uploader</code> role. The AWS SDK finds these credentials through its default chain, with zero code changes, and they rotate automatically. There's nothing left to leak in git or in a layer of a Docker image.</p>
<blockquote>⚠️ Production tip: enforce IMDSv2 (<code>HttpTokens=required</code>) on EC2. In the 2019 Capital One breach, the attacker used SSRF to read role credentials from IMDSv1 and downloaded 100M+ customer records from S3.</blockquote>
<p>Some secrets can't be replaced by a role, such as the password of a database or a token for someone else's API. They need a safe place.</p>`,
        he: `<p>כדי להיפטר מהמפתח מפסיקים לתת לקוד סוד, ונותנים ל-<em>workload</em> זהות. הפלטפורמה ערבה לה, וה-SDK מביא לבד credentials קצרי-מועד. לכל פלטפורמה יש שם משלה לזה:</p>
<ul>
<li>ב-<strong>EC2</strong> משתמשים ב-instance profile, וה-credentials מגיעים משירות ה-metadata (IMDSv2).</li>
<li>ב-<strong>EKS</strong> משתמשים ב-IRSA או ב-EKS Pod Identity, ושם ServiceAccount של Kubernetes ממופה ל-IAM role.</li>
<li>ב-<strong>AKS</strong> משתמשים ב-Microsoft Entra Workload ID, וב-<strong>Azure VMs וב-App Service</strong> ב-Managed Identity.</li>
<li>ב-<strong>GKE</strong> משתמשים ב-Workload Identity Federation for GKE, שממפה KSA (service account של Kubernetes) ל-Google service account.</li>
</ul>
<p>עם IRSA, החיבור הוא annotation אחד:</p>
<pre>apiVersion: v1
kind: ServiceAccount
metadata:
  name: uploader
  namespace: web
  annotations:
    eks.amazonaws.com/role-arn: arn:aws:iam::123456789012:role/web-uploader</pre>
<p>pod שמשתמש ב-ServiceAccount בשם <code>uploader</code> פועל עכשיו בתור ה-role <code>web-uploader</code>. ה-SDK של AWS מוצא את ה-credentials האלה דרך ה-default credential chain שלו, בלי שינוי בקוד, והם מתחלפים אוטומטית. לא נשאר מה שידלוף ב-git או ב-layer של Docker image.</p>
<blockquote>⚠️ Production tip: אכוף IMDSv2 (<code>HttpTokens=required</code>) על EC2. בפריצה ל-Capital One ב-2019 התוקף השתמש ב-SSRF כדי לקרוא credentials של role מ-IMDSv1, והוריד מ-S3 יותר מ-100 מיליון רשומות של לקוחות.</blockquote>
<p>יש סודות שאי אפשר להחליף ב-role, כמו סיסמה ל-database או token ל-API של מישהו אחר. הם צריכים מקום בטוח.</p>`
      }
    },
    {
      h: { en: "Where the remaining secrets live", he: "איפה נמצאים הסודות שנשארו" },
      body: {
        en: `<p>A <strong>secrets manager</strong> (AWS Secrets Manager, Azure Key Vault, GCP Secret Manager, HashiCorp Vault) keeps passwords and API tokens encrypted. IAM decides who can read them, every read is logged, old versions are kept, and <strong>automatic rotation</strong> replaces them on schedule. In Kubernetes (K8s), the External Secrets Operator or the Secrets Store CSI driver brings them into pods.</p>
<p>Behind the encryption stands <strong>KMS</strong>, which holds encryption keys inside hardware modules (HSMs). The keys never leave. So how can it encrypt a terabyte? With <strong>envelope encryption</strong>: a small data key encrypts your data, and KMS encrypts only the data key. It has a sharp consequence. Disable or delete the KMS key, and everything under it becomes unreadable, which is known as crypto-shredding. That's why deletion has a waiting period of 7-30 days.</p>
<p>Encryption is needed in two places. <strong>At rest</strong>, turn on KMS encryption for S3, EBS and RDS by default (S3 already encrypts every new object). Customer-managed keys (CMK) give you control over the key policy and the rotation. <strong>In transit</strong>, use TLS 1.2+ everywhere, including inside the VPC. A condition on <code>aws:SecureTransport</code> enforces it, as in our first policy, and a service mesh can add mTLS.</p>
<p>We've closed the door. It's still worth knowing who tried the handle.</p>`,
        he: `<p><strong>Secrets manager</strong> (AWS Secrets Manager, Azure Key Vault, GCP Secret Manager, HashiCorp Vault) שומר סיסמאות ו-API tokens מוצפנים. IAM קובע מי יכול לקרוא אותם, כל קריאה נרשמת ב-audit log, גרסאות ישנות נשמרות, ו-<strong>rotation אוטומטי</strong> מחליף אותם לפי לוח זמנים. ב-Kubernetes (K8s), ה-External Secrets Operator או ה-Secrets Store CSI driver מביאים אותם לתוך ה-pods.</p>
<p>מאחורי ההצפנה עומד <strong>KMS</strong>, שמחזיק מפתחות הצפנה בתוך מודולי חומרה (HSMs). המפתחות לא יוצאים משם אף פעם. אז איך הוא מצפין טרה-בייט? עם <strong>envelope encryption</strong>. מפתח קטן שנקרא data key מצפין את ה-data שלך, ו-KMS מצפין רק את ה-data key. לזה יש תוצאה חדה: אם משביתים או מוחקים את ה-KMS key, כל מה שתחתיו הופך לבלתי קריא, מה שנקרא crypto-shredding. לכן למחיקה יש תקופת המתנה של 7-30 יום.</p>
<p>הצפנה נחוצה בשני מקומות. <strong>At rest</strong>: הפעל כברירת מחדל הצפנת KMS ב-S3, ב-EBS וב-RDS (שירות S3 כבר מצפין כל אובייקט חדש). Customer-managed keys, בקיצור CMK, נותנים שליטה על ה-key policy ועל ה-rotation. <strong>In transit</strong>: השתמש ב-TLS 1.2+ בכל מקום, גם בתוך ה-VPC. תנאי על <code>aws:SecureTransport</code> אוכף את זה, כמו ב-policy הראשון שלנו, ו-service mesh יכול להוסיף mTLS.</p>
<p>סגרנו את הדלת. עדיין כדאי לדעת מי ניסה את הידית.</p>`
      }
    },
    {
      h: { en: "Leave a trail, and close the famous holes", he: "להשאיר עקבות, ולסגור את החורים המפורסמים" },
      body: {
        en: `<p><strong>CloudTrail</strong> (Activity Log in Azure, Cloud Audit Logs in GCP) records every API call to the control plane: who, what, when, and from which IP. Send it as an <strong>organization trail</strong> to a separate, locked log-archive account with Object Lock. Then even an attacker with admin rights in a workload account can't erase their tracks. GuardDuty, Defender for Cloud and Security Command Center add threat detection on top.</p>
<p>What will you be looking for? Mostly the same few mistakes, almost all of them on the customer's side:</p>
<ul>
<li><strong>Public buckets.</strong> Turn on S3 Block Public Access for the whole <em>account</em>.</li>
<li><strong>Leaked access keys.</strong> Bots scan GitHub, find a new key within <em>minutes</em> and start mining crypto with it. Use OIDC and roles, and enable secret scanning with push protection.</li>
<li><strong>Over-privileged roles.</strong> With <code>AdministratorAccess</code> on a web app, any RCE becomes a takeover of the account.</li>
<li><strong>Open management ports.</strong> SSH, RDP or a database open to 0.0.0.0/0. Use SSM Session Manager, Bastion or IAP instead.</li>
<li><strong>SSRF → metadata service.</strong> Enforce IMDSv2.</li>
</ul>
<p>Our ten-minute ticket hit two items on this list. The proper version isn't much longer: a role with the policy from the first section, one annotation on a ServiceAccount, and no key anywhere.</p>
<p>Remember it in three lines. Deny is the default and Deny wins. Workloads get roles, not keys. Every call is written down somewhere an attacker can't reach. Next, see how the same idea removes keys from <a href="#/lesson/cloud-cicd">CI/CD</a>, and how the network adds another layer in <a href="#/lesson/net-firewalls">firewalls</a>.</p>`,
        he: `<p><strong>CloudTrail</strong> (ב-Azure זה Activity Log, ב-GCP זה Cloud Audit Logs) רושם כל קריאת API ל-control plane: מי, מה, מתי ומאיזה IP. שולחים אותו כ-<strong>organization trail</strong> ל-account נפרד ונעול של ארכיון לוגים, עם Object Lock. כך גם תוקף עם הרשאות admin ב-account של workload לא יכול למחוק את העקבות שלו. GuardDuty, Defender for Cloud ו-Security Command Center מוסיפים מעל זה זיהוי איומים.</p>
<p>מה תחפש שם? בעיקר את אותן טעויות מעטות, כמעט כולן בצד של הלקוח:</p>
<ul>
<li><strong>Buckets ציבוריים.</strong> הפעל S3 Block Public Access לכל ה-<em>account</em>.</li>
<li><strong>Access keys שדלפו.</strong> בוטים סורקים את GitHub, מוצאים מפתח חדש תוך <em>דקות</em> ומתחילים לכרות איתו קריפטו. השתמש ב-OIDC וב-roles, והפעל secret scanning עם push protection.</li>
<li><strong>Roles עם יותר מדי הרשאות.</strong> כשיש <code>AdministratorAccess</code> לאפליקציית web, כל RCE הופך להשתלטות על ה-account.</li>
<li><strong>פורטי ניהול פתוחים.</strong> SSH, RDP או DB שפתוחים ל-0.0.0.0/0. השתמש במקומם ב-SSM Session Manager, ב-Bastion או ב-IAP.</li>
<li><strong>SSRF ← שירות ה-metadata.</strong> אכוף IMDSv2.</li>
</ul>
<p>הטיקט של עשר הדקות פגע בשני סעיפים ברשימה. הגרסה הנכונה לא ארוכה בהרבה: role עם ה-policy מהחלק הראשון, annotation אחד על ServiceAccount, ושום מפתח בשום מקום.</p>
<p>זכור את זה בשלוש שורות. Deny הוא ברירת המחדל, ו-Deny מנצח. workloads מקבלים roles ולא מפתחות. כל קריאה נרשמת במקום שתוקף לא מגיע אליו. בהמשך תראה איך אותו רעיון מוציא את המפתחות גם מ-<a href="#/lesson/cloud-cicd">CI/CD</a>, ואיך הרשת מוסיפה עוד שכבה בשיעור על <a href="#/lesson/net-firewalls">firewalls</a>.</p>`
      }
    }
  ],
  diagram: `request: role/web-uploader -> s3:PutObject on acme-uploads/x
   |
   +-> any explicit DENY (SCP / boundary / identity / resource / session)? --yes--> DENY
   |                                     no
   +-> allowed by SCP & boundary ceilings? --no--> DENY
   |                                     yes
   +-> explicit ALLOW (identity or resource policy)? --yes--> ALLOW
   |                                     no
   +-> implicit DENY`,
  handsOn: [
    { cmd: "aws sts get-caller-identity", what: { en: "First step of every AccessDenied investigation: who am I actually?", he: "הצעד הראשון בכל חקירת AccessDenied: מי אני בעצם?" } },
    { cmd: "aws iam simulate-principal-policy --policy-source-arn arn:aws:iam::123456789012:role/web-uploader --action-names s3:DeleteObject --resource-arns arn:aws:s3:::acme-uploads/x", what: { en: "Ask IAM 'would this be allowed?' without actually doing it.", he: "שואלים את IAM \"האם זה יותר?\" בלי לבצע בפועל." } },
    { cmd: "aws s3control put-public-access-block --account-id 123456789012 --public-access-block-configuration BlockPublicAcls=true,IgnorePublicAcls=true,BlockPublicPolicy=true,RestrictPublicBuckets=true", what: { en: "Block public S3 access for the whole account in one command.", he: "חוסם גישה ציבורית ל-S3 לכל ה-account בפקודה אחת." } },
    { cmd: "aws cloudtrail lookup-events --lookup-attributes AttributeKey=EventName,AttributeValue=DeleteBucket --max-results 5", what: { en: "Find who deleted a bucket (last 90 days of management events).", he: "מוצאים מי מחק bucket (90 הימים האחרונים של management events)." } },
    { cmd: "gitleaks detect --source . -v", what: { en: "Scan a repo's history for leaked keys before attackers do.", he: "סורק את ההיסטוריה של repo למפתחות שדלפו לפני שהתוקפים יעשו את זה." } }
  ],
  mnemonic: {
    en: "\"Deny by default, Deny wins, Allow is earned.\" And for workloads: Roles, not keys — temporary beats permanent.",
    he: "\"Deny כברירת מחדל, Deny מנצח, Allow צריך להרוויח.\" ול-workloads: roles, לא מפתחות — זמני מנצח קבוע."
  },
  pitfalls: [
    { en: "Access keys for humans and apps. They never expire, get copied into .env files and Slack. Use SSO for people, roles/workload identity for apps.", he: "Access keys לבני אדם ולאפליקציות. הם לא פגים, ומועתקים לקבצי .env ול-Slack. SSO לאנשים, roles/workload identity לאפליקציות." },
    { en: "<code>\"Resource\": \"*\"</code> with <code>s3:*</code> because 'it didn't work otherwise'. Find the missing permission (often the KMS key policy) instead of opening everything.", he: "<code>\"Resource\": \"*\"</code> עם <code>s3:*</code> כי \"אחרת זה לא עבד\". מוצאים את ההרשאה החסרה (הרבה פעמים ה-KMS key policy) במקום לפתוח הכל." },
    { en: "Kubernetes Secrets assumed encrypted — by default they're base64 in etcd. Enable etcd encryption with KMS or use an external secrets manager.", he: "להניח ש-Secrets של Kubernetes מוצפנים — כברירת מחדל הם base64 ב-etcd. מפעילים הצפנת etcd עם KMS או משתמשים ב-secrets manager חיצוני." },
    { en: "CloudTrail in the same account the attacker controls, without log-file validation or Object Lock — they'll just delete it.", he: "CloudTrail באותו account שהתוקף שולט בו, בלי log-file validation או Object Lock — הוא פשוט ימחק אותו." }
  ],
  interview: [
    {
      q: { en: "An identity policy allows s3:GetObject, but an SCP denies it. Result?", he: "Identity policy מאפשר s3:GetObject, אבל SCP חוסם. מה התוצאה?" },
      a: { en: "Denied. Explicit deny anywhere in the evaluation chain always wins, and SCPs are permission ceilings for the whole account — even the account's root/admin can't bypass them.", he: "חסום. Deny מפורש בכל מקום בשרשרת ההערכה תמיד מנצח, ו-SCPs הם תקרת הרשאות לכל ה-account — אפילו root/admin של ה-account לא יכול לעקוף אותם." }
    },
    {
      q: { en: "A developer pushed an AWS access key to a public repo 10 minutes ago. What do you do?", he: "מפתח דחף AWS access key ל-repo ציבורי לפני 10 דקות. מה עושים?" },
      a: { en: "Assume it's already compromised. Deactivate/delete the key immediately, check CloudTrail for activity by that key (new users, roles, instances in unusual regions), revoke any sessions/resources created, rotate related secrets, then remove it from git history — and fix the root cause by moving to roles/OIDC and enabling push protection.", he: "מניחים שהוא כבר נפרץ. מבטלים/מוחקים את המפתח מיד, בודקים ב-CloudTrail פעילות של המפתח (users חדשים, roles, instances ב-regions חריגים), מבטלים sessions ומשאבים שנוצרו, מסובבים secrets קשורים, ואז מוחקים מההיסטוריה של git — ומתקנים את שורש הבעיה ע\"י מעבר ל-roles/OIDC והפעלת push protection." }
    },
    {
      q: { en: "Explain envelope encryption.", he: "הסבר envelope encryption." },
      a: { en: "Data is encrypted locally with a random data key (fast, symmetric). The data key itself is encrypted by a master key in KMS and stored next to the data. To decrypt, you ask KMS to decrypt the data key (IAM-checked, audited), then decrypt the data locally. The master key never leaves the HSM, and large data never goes to KMS.", he: "ה-data מוצפן מקומית עם data key רנדומלי (מהיר, סימטרי). ה-data key עצמו מוצפן ע\"י master key ב-KMS ונשמר ליד ה-data. כדי לפענח מבקשים מ-KMS לפענח את ה-data key (נבדק ב-IAM, מתועד), ואז מפענחים את ה-data מקומית. ה-master key לא יוצא מה-HSM, ו-data גדול אף פעם לא נשלח ל-KMS." }
    }
  ],
  quiz: [
    {
      q: { en: "A role has an Allow for s3:* on a bucket, and the bucket policy has an explicit Deny for that role. The request is:", he: "ל-role יש Allow ל-s3:* על bucket, וב-bucket policy יש Deny מפורש ל-role הזה. הבקשה:" },
      options: [
        { en: "Allowed — identity policies take precedence", he: "מאושרת — identity policies קודמים" },
        { en: "Denied — explicit deny always wins", he: "נדחית — deny מפורש תמיד מנצח" },
        { en: "Allowed only for GetObject", he: "מאושרת רק ל-GetObject" },
        { en: "Depends on which policy was created last", he: "תלוי איזה policy נוצר אחרון" }
      ],
      answer: 1,
      explain: { en: "Explicit Deny anywhere beats any Allow. Order of creation is irrelevant.", he: "Deny מפורש בכל מקום מנצח כל Allow. סדר היצירה לא רלוונטי." }
    },
    {
      q: { en: "Best way for a pod in EKS to access DynamoDB?", he: "מה הדרך הכי טובה ל-pod ב-EKS לגשת ל-DynamoDB?" },
      options: [
        { en: "Access key in a Kubernetes Secret", he: "Access key ב-Secret של Kubernetes" },
        { en: "Access key baked into the Docker image", he: "Access key אפוי בתוך ה-Docker image" },
        { en: "ServiceAccount mapped to an IAM role (IRSA / Pod Identity)", he: "ServiceAccount שממופה ל-IAM role (IRSA / Pod Identity)" },
        { en: "Give the node role AdministratorAccess", he: "לתת ל-role של ה-node הרשאת AdministratorAccess" }
      ],
      answer: 2,
      explain: { en: "Workload identity gives each pod its own short-lived, least-privilege credentials. A broad node role is shared by every pod on the node.", he: "Workload identity נותן לכל pod credentials קצרי-מועד עם least privilege משלו. Role רחב של node משותף לכל ה-pods על ה-node." }
    },
    {
      q: { en: "Which control would have prevented the SSRF → instance-credentials theft pattern (Capital One)?", he: "איזה control היה מונע את דפוס ה-SSRF ← גניבת credentials מה-instance (Capital One)?" },
      options: [
        { en: "Enforcing IMDSv2 (session tokens required)", he: "אכיפת IMDSv2 (חובת session tokens)" },
        { en: "Bigger instance type", he: "Instance type גדול יותר" },
        { en: "Enabling S3 versioning", he: "הפעלת S3 versioning" },
        { en: "Switching to gp3 disks", he: "מעבר לדיסקים gp3" }
      ],
      answer: 0,
      explain: { en: "IMDSv2 requires a PUT to obtain a token first, which simple SSRF can't do. Least-privilege on the role would also have limited the blast radius.", he: "IMDSv2 דורש PUT כדי לקבל token קודם, וזה משהו ש-SSRF פשוט לא יכול לעשות. Least privilege על ה-role היה גם מצמצם את ה-blast radius." }
    },
    {
      q: { en: "What does disabling a KMS key effectively do to data encrypted with it?", he: "מה השבתת KMS key עושה בפועל ל-data שהוצפן איתו?" },
      options: [
        { en: "Nothing, data is decrypted automatically", he: "כלום, ה-data מפוענח אוטומטית" },
        { en: "Makes it unreadable until the key is re-enabled (deleting it = permanent)", he: "הופך אותו לבלתי קריא עד שמפעילים את המפתח שוב (מחיקה = לתמיד)" },
        { en: "Moves it to Glacier", he: "מעביר אותו ל-Glacier" },
        { en: "Re-encrypts it with a default key", he: "מצפין אותו מחדש עם מפתח ברירת מחדל" }
      ],
      answer: 1,
      explain: { en: "Without the key, data keys can't be decrypted. That's why deletion has a mandatory 7-30 day waiting period.", he: "בלי המפתח אי אפשר לפענח את ה-data keys. בגלל זה למחיקה יש תקופת המתנה חובה של 7-30 יום." }
    }
  ],
  related: ["net-firewalls", "net-vpc", "cloud-cicd", "cloud-models"]
});

window.INFRA.lessons.push({
  id: "cloud-finops",
  track: "cloud",
  order: 9,
  icon: "💸",
  level: 2,
  minutes: 13,
  title: { en: "FinOps: Understanding the Cloud Bill", he: "FinOps: להבין את חשבון הענן" },
  tldr: {
    en: "The cloud bill is a design document: compute is the obvious line, but egress, NAT gateways, cross-AZ traffic and log ingestion are the silent killers — tag everything, commit for the baseline, spot the flexible, rightsize the rest, and alert on anomalies.",
    he: "חשבון הענן הוא מסמך ארכיטקטורה: compute זו השורה הברורה, אבל egress, NAT gateways, תעבורה בין AZs ו-ingestion של לוגים הם הרוצחים השקטים — מתייגים הכל, מתחייבים על ה-baseline, spot למה שגמיש, rightsizing לשאר, ו-alerts על חריגות."
  },
  intro: {
    en: `<p>The invoice has tripled. No new product was launched, traffic is about the same, and finance would like an explanation by tomorrow. You open the bill, expecting to find too many servers. The servers are fine. The line that grew is called NatGateway-Bytes.</p>
<p>Cloud bills are full of lines like that, because every architecture decision has a price tag that nobody saw when the decision was made. In this lesson we'll learn where the money goes, how to get the same machines for less, how to stop paying for what isn't used, and how to hear about the next jump after a day and not after a month.</p>`,
    he: `<p>החשבונית קפצה פי שלושה. אף מוצר חדש לא הושק, התעבורה בערך אותו דבר, ומחלקת הכספים רוצה הסבר עד מחר. אתה פותח את החשבון ומצפה למצוא יותר מדי שרתים. השרתים בסדר. השורה שגדלה נקראת NatGateway-Bytes.</p>
<p>חשבונות ענן מלאים בשורות כאלה, כי לכל החלטת ארכיטקטורה יש תג מחיר שאף אחד לא ראה כשקיבלו אותה. בשיעור הזה נלמד לאן הולך הכסף, איך משלמים פחות על אותן מכונות, איך מפסיקים לשלם על מה שלא בשימוש, ואיך שומעים על הקפיצה הבאה אחרי יום ולא אחרי חודש.</p>`
  },
  analogy: {
    en: "The cloud is a hotel minibar with a magic restocking fairy. Everything you grab is instantly replaced and nobody stops you — then checkout arrives. The room rate (compute) you knew about. The $9 water bottles (egress), the room-service delivery fee on every order (NAT processing), and the 'leaving the lights on in 40 rooms you forgot you booked' (idle resources) are what make you gasp.",
    he: "הענן הוא מיני-בר במלון עם פיה שממלאת אותו מחדש. כל מה שלוקחים מתמלא מיד ואף אחד לא עוצר אותך — ואז מגיע ה-checkout. את מחיר החדר (compute) ידעת. בקבוקי מים ב-$9 (egress), דמי משלוח על כל הזמנה לחדר (NAT processing), ו\"השארת אור דלוק ב-40 חדרים ששכחת שהזמנת\" (משאבים idle) — זה מה שגורם לך להחוויר."
  },
  sections: [
    {
      h: { en: "Where does the money go?", he: "לאן הולך הכסף?" },
      body: {
        en: `<p>Everyone expects to pay for machines. The surprises are the lines in bold: data leaving the cloud, data passing through a NAT gateway, and logs. All of them are billed by the gigabyte, so they grow quietly with use:</p>
<table>
<tr><th>Driver</th><th>Typical AWS price</th><th>Why it bites</th></tr>
<tr><td>Compute (EC2, nodes)</td><td>m7i.large ~$0.10/h ≈ $73/mo</td><td>Overprovisioned "just in case", idle dev envs 24/7</td></tr>
<tr><td><strong>Internet egress</strong></td><td>~$0.09/GB (first 10 TB)</td><td>Ingress is free, egress isn't. 100 TB/mo ≈ $7,000+</td></tr>
<tr><td><strong>NAT Gateway</strong></td><td>$0.045/h + <strong>$0.045/GB processed</strong></td><td>Private subnets pulling images/S3 data through NAT pay per GB</td></tr>
<tr><td>Cross-AZ traffic</td><td>$0.01/GB each way</td><td>Chatty services, Kafka/DB replication</td></tr>
<tr><td>Storage</td><td>S3 $0.023/GB, gp3 $0.08/GB</td><td>Orphaned volumes, snapshots forever, no lifecycle</td></tr>
<tr><td><strong>Logs</strong></td><td>CloudWatch ingest ~$0.50/GB</td><td>DEBUG logging in prod = 10-50x volume</td></tr>
<tr><td>Managed extras</td><td>Load balancers ~$16+/mo each, public IPv4 $0.005/h</td><td>One ALB per microservice per env adds up</td></tr>
</table>
<p>Read the last column slowly, and count how many of these exist in your own system. Most of them aren't mistakes that someone made one day. They are defaults that nobody has questioned.</p>
<p>Now the triple invoice can be explained.</p>
<blockquote>💡 Real world: this is the most common "why did our bill triple?" story. Pods in private subnets pull large container images and S3 data through a NAT gateway, and pay for each gigabyte. The fix: <strong>VPC gateway endpoints for S3 and DynamoDB are free</strong> and bypass NAT entirely. Interface endpoints for ECR cost far less than NAT processing at volume.</blockquote>
<p>That's a leak, and leaks you simply close. The machines themselves you need, so the question there is what price you pay for them.</p>`,
        he: `<p>כולם מצפים לשלם על מכונות. ההפתעות הן השורות המודגשות: data שיוצא מהענן, data שעובר דרך NAT gateway, ולוגים. על כולם מחייבים לפי GB, ולכן הם גדלים בשקט ביחד עם השימוש:</p>
<table>
<tr><th>מקור עלות</th><th>מחיר טיפוסי ב-AWS</th><th>למה זה נושך</th></tr>
<tr><td>Compute (EC2, nodes)</td><td>m7i.large ~$0.10 לשעה ≈ $73 לחודש</td><td>הקצאת יתר "ליתר ביטחון", סביבות dev דולקות 24/7</td></tr>
<tr><td><strong>Egress לאינטרנט</strong></td><td>~$0.09 ל-GB (10 TB ראשונים)</td><td>Ingress בחינם, egress לא. 100 TB בחודש ≈ $7,000+</td></tr>
<tr><td><strong>NAT Gateway</strong></td><td>$0.045 לשעה + <strong>$0.045 לכל GB שעובר</strong></td><td>Subnets פרטיים שמושכים images/data מ-S3 דרך NAT משלמים לפי GB</td></tr>
<tr><td>תעבורה בין AZs</td><td>$0.01 ל-GB לכל כיוון</td><td>סרוויסים פטפטנים, רפליקציה של Kafka/DB</td></tr>
<tr><td>אחסון</td><td>S3 $0.023 ל-GB, gp3 $0.08 ל-GB</td><td>Volumes יתומים, snapshots לנצח, בלי lifecycle</td></tr>
<tr><td><strong>לוגים</strong></td><td>ingest ל-CloudWatch ~$0.50 ל-GB</td><td>DEBUG logging בפרוד = פי 10-50 בנפח</td></tr>
<tr><td>תוספות מנוהלות</td><td>Load balancers ~$16+ לחודש כל אחד, public IPv4 $0.005 לשעה</td><td>ALB לכל microservice בכל סביבה מצטבר</td></tr>
</table>
<p>קרא את העמודה האחרונה לאט, וספור כמה מהדברים האלה קיימים אצלך. רובם הם לא טעות שמישהו עשה ביום אחד. הם ברירות מחדל שאף אחד לא שאל עליהן.</p>
<p>עכשיו אפשר להסביר את החשבונית המשולשת.</p>
<blockquote>💡 Real world: זה הסיפור הנפוץ ביותר של "למה החשבון שלנו שולש?". pods ב-subnets פרטיים מושכים container images גדולים ו-data מ-S3 דרך NAT gateway, ומשלמים על כל GB. התיקון: <strong>VPC gateway endpoints ל-S3 ול-DynamoDB הם בחינם</strong> ועוקפים את ה-NAT לגמרי. interface endpoints ל-ECR עולים הרבה פחות מ-NAT processing בנפחים גדולים.</blockquote>
<p>זו דליפה, ודליפות פשוט סוגרים. את המכונות עצמן אתה צריך, ולכן שם השאלה היא באיזה מחיר.</p>`
      }
    },
    {
      h: { en: "The same machine at three prices", he: "אותה מכונה בשלושה מחירים" },
      body: {
        en: `<p>The cloud sells one machine in three ways. You can pay full price and leave whenever you like, promise to stay and get a discount, or take spare capacity that may be taken back:</p>
<table>
<tr><th>Model</th><th>Discount vs on-demand</th><th>Catch</th><th>Use for</th></tr>
<tr><td>On-demand</td><td>0%</td><td>Most expensive</td><td>Spiky, unknown, short-lived</td></tr>
<tr><td>Savings Plans / Reserved Instances (AWS), Reservations / Savings Plan (Azure), CUDs (GCP)</td><td>~30-72%</td><td>1 or 3 year commitment ($/hour or specific instance)</td><td>The steady baseline you'll run anyway</td></tr>
<tr><td>Spot / Spot VMs / Preemptible</td><td>~60-90%</td><td>Can be reclaimed with 2 min (AWS) / 30 s (GCP, Azure) notice</td><td>Stateless, fault-tolerant: CI runners, batch, K8s workers with PDBs</td></tr>
</table>
<p>Notice how the discount grows with the risk you accept. With spot you save the most, and in return you get 2 minutes' notice (30 seconds on GCP and Azure) before the machine disappears.</p>
<p>A sensible strategy uses all three. Look at the last 30-60 days and find the <strong>floor that is always on</strong>. Cover, say, 70-80% of it with a Compute Savings Plan, which applies across instance families, regions, Fargate and Lambda. Run what comes on top as on-demand and spot. GCP also gives <em>sustained use discounts</em> automatically to VMs that run most of the month.</p>
<blockquote>⚠️ Production tip: commit <em>after</em> rightsizing, not before. Otherwise you lock in a 3-year discount on servers that are 4x too big.</blockquote>
<p>Are yours too big? Probably, and it's easy to check.</p>`,
        he: `<p>הענן מוכר מכונה אחת בשלוש דרכים. אפשר לשלם מחיר מלא ולעזוב מתי שרוצים, להתחייב להישאר ולקבל הנחה, או לקחת קיבולת עודפת שיכולים לקחת ממך בחזרה:</p>
<table>
<tr><th>מודל</th><th>הנחה ביחס ל-on-demand</th><th>הקאץ'</th><th>מתאים ל</th></tr>
<tr><td>On-demand</td><td>0%</td><td>הכי יקר</td><td>קופצני, לא ידוע, קצר-מועד</td></tr>
<tr><td>Savings Plans / Reserved Instances (AWS), Reservations / Savings Plan (Azure), CUDs (GCP)</td><td>~30-72%</td><td>התחייבות ל-1 או 3 שנים ($ לשעה או instance ספציפי)</td><td>ה-baseline היציב שממילא ירוץ</td></tr>
<tr><td>Spot / Spot VMs / Preemptible</td><td>~60-90%</td><td>יכולים להילקח עם התראה של 2 דקות (AWS) / 30 שניות (GCP, Azure)</td><td>Stateless ועמיד לתקלות: CI runners, batch, K8s workers עם PDBs</td></tr>
</table>
<p>שים לב איך ההנחה גדלה עם הסיכון שאתה מקבל. ב-spot חוסכים הכי הרבה, ובתמורה מקבלים התראה של 2 דקות (30 שניות ב-GCP וב-Azure) לפני שהמכונה נעלמת.</p>
<p>אסטרטגיה הגיונית משתמשת בשלושתן. הסתכל על 30-60 הימים האחרונים ומצא את <strong>הרצפה שתמיד דולקת</strong>. כסה, נניח, 70-80% ממנה עם Compute Savings Plan, שחל על משפחות instances שונות, regions, Fargate ו-Lambda. את מה שמעל מריצים ב-on-demand וב-spot. ב-GCP יש גם <em>sustained use discounts</em> אוטומטיים ל-VMs שרצים רוב החודש.</p>
<blockquote>⚠️ Production tip: מתחייבים <em>אחרי</em> rightsizing, לא לפני. אחרת נועלים הנחה ל-3 שנים על שרתים שגדולים פי 4 ממה שצריך.</blockquote>
<p>האם השרתים שלך גדולים מדי? כנראה שכן, וקל לבדוק.</p>`
      }
    },
    {
      h: { en: "Paying for what you use, not for what you asked", he: "לשלם על מה שמשתמשים, לא על מה שביקשת" },
      body: {
        en: `<p>Most fleets run at <strong>10-20% average CPU</strong>. The rest is paid for and never used. <strong>Rightsizing</strong> means matching the machine to the real usage, and it starts with measuring properly: look at p95 CPU and memory over 2-4 weeks, not at one quiet day. AWS Compute Optimizer, Azure Advisor and GCP Recommender do this for VMs, and Kubecost or OpenCost for Kubernetes (K8s).</p>
<p>In Kubernetes the waste hides in <strong>requests</strong>. A pod that requests 2 CPU and uses 0.2 still reserves the 2, and somebody pays for the node beneath it. VPA recommendations help you set realistic numbers. Changing the hardware helps as well: Graviton (ARM) instances are typically about 20% cheaper with better price-performance.</p>
<p>The second tool is time. <strong>Autoscaling saves money only if it scales down.</strong> HPA removes pods, and Cluster Autoscaler or Karpenter removes nodes, but only if a node can really drain. A strict PDB, or a pod with local storage, can keep an empty node alive for weeks.</p>
<p>The cheapest machine is the one that's off. A week has 168 hours, and a team works about 50 of them. Shut down dev and staging on nights and weekends, and their compute costs <strong>~70% less</strong>.</p>
<p>All of this needs someone who cares about the number. How do you make a team care?</p>`,
        he: `<p>רוב ה-fleets רצים על <strong>10-20% CPU בממוצע</strong>. על השאר משלמים ולא משתמשים. <strong>Rightsizing</strong> הוא להתאים את המכונה לשימוש האמיתי, והוא מתחיל במדידה נכונה: מסתכלים על p95 של CPU וזיכרון על פני 2-4 שבועות, לא על יום אחד שקט. הכלים AWS Compute Optimizer, Azure Advisor ו-GCP Recommender עושים את זה ל-VMs, ו-Kubecost או OpenCost ל-Kubernetes (K8s).</p>
<p>ב-Kubernetes הבזבוז מסתתר ב-<strong>requests</strong>. pod שמבקש 2 CPU ומשתמש ב-0.2 בכל זאת שומר לעצמו 2, ומישהו משלם על ה-node שמתחתיו. ההמלצות של VPA עוזרות לקבוע מספרים ריאליים. גם החלפת החומרה עוזרת: instances של Graviton (ARM) זולים בדרך כלל בכ-20%, עם price-performance טוב יותר.</p>
<p>הכלי השני הוא זמן. <strong>Autoscaling חוסך כסף רק אם הוא יורד למטה.</strong> HPA מוריד pods, ו-Cluster Autoscaler או Karpenter מורידים nodes, אבל רק אם אפשר באמת לרוקן את ה-node. PDB קשוח, או pod עם local storage, יכולים להחזיק node ריק בחיים במשך שבועות.</p>
<p>המכונה הזולה ביותר היא זו שכבויה. בשבוע יש 168 שעות, וצוות עובד בערך 50 מהן. אם מכבים את dev ו-staging (כל ה-non-prod) בלילות ובסופי שבוע, ה-compute שלהם עולה <strong>~70% פחות</strong>.</p>
<p>כל זה צריך מישהו שאכפת לו מהמספר. איך גורמים לצוות שיהיה לו אכפת?</p>`
      }
    },
    {
      h: { en: "Whose dollar is this?", he: "של מי הדולר הזה?" },
      body: {
        en: `<p>Show the team its own number. That's only possible when every resource says whom it belongs to, so begin with <strong>tags</strong>: <code>team</code>, <code>service</code>, <code>env</code> and <code>cost-center</code> on everything. Don't ask people to remember. Put the tags in the provider block, and Terraform adds them to every resource:</p>
<pre>provider "aws" {
  region = "eu-central-1"
  default_tags { tags = { team = "payments", env = "prod", service = "checkout" } }
}</pre>
<p>Policies catch what escapes: AWS Tag Policies and SCPs, or an Azure Policy of the type "require tag".</p>
<p>With tags in place, there are two ways to use them. In <strong>showback</strong>, every team sees its costs. In <strong>chargeback</strong>, the money really leaves its budget. Showback alone changes behaviour surprisingly fast.</p>
<p>Then choose a number that means something. A growing bill isn't bad if the business grows faster, so follow <strong>unit economics</strong>: the cost per customer, per 1K requests, per GB processed. If the cost per order is falling, you're fine.</p>
<p>Finally, set up <strong>budgets and anomaly detection</strong>: AWS Budgets and Cost Anomaly Detection, Azure Cost Management alerts, GCP budget alerts. Alert on daily spend and not on the monthly invoice, because by then you're 30 days late.</p>
<p>That last step would have changed the story we opened with. Somebody would have had a message the morning after the NAT line jumped, with a tag that names the service, and a free endpoint would have closed the matter before finance noticed.</p>
<p>Remember the order: close the leaks, rightsize, commit to the floor, and watch every day. To cut the storage line, see <a href="#/lesson/cloud-storage">cloud storage</a>. To understand why private subnets need a NAT in the first place, read <a href="#/lesson/net-vpc">the VPC lesson</a>.</p>`,
        he: `<p>מראים לצוות את המספר שלו. זה אפשרי רק כשכל משאב אומר למי הוא שייך, ולכן מתחילים ב-<strong>tags</strong>, כלומר tagging policy: <code>team</code>, <code>service</code>, <code>env</code> ו-<code>cost-center</code> על הכול. אל תבקש מאנשים לזכור. שים את ה-tags בבלוק ה-provider (עם <code>default_tags</code>), ו-Terraform מוסיף אותם לכל משאב:</p>
<pre>provider "aws" {
  region = "eu-central-1"
  default_tags { tags = { team = "payments", env = "prod", service = "checkout" } }
}</pre>
<p>מה שבורח נתפס ב-policies: ב-AWS אלה Tag Policies ו-SCPs, וב-Azure זה Azure Policy מסוג "require tag".</p>
<p>כשיש tags, אפשר להשתמש בהם בשתי דרכים. ב-<strong>showback</strong> כל צוות רואה את העלויות שלו. ב-<strong>chargeback</strong> הכסף באמת יורד מהתקציב שלו. רק showback לבד משנה התנהגות מהר באופן מפתיע.</p>
<p>אחר כך בוחרים מספר שאומר משהו. חשבון שגדל הוא לא דבר רע אם העסק גדל מהר יותר, ולכן עוקבים אחרי <strong>unit economics</strong>: העלות ללקוח, ל-1K בקשות, ל-GB מעובד. אם העלות להזמנה יורדת, הכול בסדר.</p>
<p>לבסוף מגדירים <strong>budgets ו-anomaly detection</strong>: ב-AWS אלה AWS Budgets ו-Cost Anomaly Detection, ב-Azure ההתראות של Azure Cost Management, וב-GCP ה-budget alerts. מתריעים על הוצאה יומית ולא על החשבונית החודשית, כי אז כבר מאחרים ב-30 יום.</p>
<p>הצעד האחרון הזה היה משנה את הסיפור מהפתיחה. מישהו היה מקבל הודעה בבוקר שאחרי הקפיצה של שורת ה-NAT, עם tag שאומר איזה service אשם, ו-endpoint בחינם היה סוגר את העניין לפני שמחלקת הכספים שמה לב.</p>
<p>זכור את הסדר: סוגרים דליפות, עושים rightsizing, מתחייבים על הרצפה, ומסתכלים כל יום. כדי להקטין את שורת האחסון, המשך לשיעור על <a href="#/lesson/cloud-storage">אחסון בענן</a>. כדי להבין למה subnets פרטיים בכלל צריכים NAT, קרא את <a href="#/lesson/net-vpc">השיעור על VPC</a>.</p>`
      }
    }
  ],
  handsOn: [
    { cmd: "aws ce get-cost-and-usage --time-period Start=2026-10-01,End=2026-11-01 --granularity MONTHLY --metrics UnblendedCost --group-by Type=DIMENSION,Key=SERVICE", what: { en: "Last month's cost broken down by service — find your top 5 lines.", he: "העלות של החודש שעבר לפי שירות — מוצאים את 5 השורות הגדולות." } },
    { cmd: "aws ce get-cost-and-usage --time-period Start=2026-11-01,End=2026-11-12 --granularity DAILY --metrics UnblendedCost --group-by Type=DIMENSION,Key=USAGE_TYPE", what: { en: "Daily cost by usage type: look for NatGateway-Bytes, DataTransfer-Out-Bytes, DataProcessing-Bytes (logs).", he: "עלות יומית לפי usage type: מחפשים NatGateway-Bytes, DataTransfer-Out-Bytes, DataProcessing-Bytes (לוגים)." } },
    { cmd: "aws ec2 describe-volumes --filters Name=status,Values=available --query 'Volumes[].[VolumeId,Size,CreateTime]' --output table", what: { en: "Unattached EBS volumes = money for nothing.", he: "EBS volumes לא מחוברים = כסף על כלום." } },
    { cmd: "aws ec2 create-vpc-endpoint --vpc-id vpc-0abc123 --service-name com.amazonaws.eu-central-1.s3 --route-table-ids rtb-0def456", what: { en: "Free S3 gateway endpoint — S3 traffic stops going through the NAT gateway.", he: "S3 gateway endpoint בחינם — תעבורת S3 מפסיקה לעבור דרך ה-NAT gateway." } },
    { cmd: "kubectl top pods -A --sort-by=cpu | head -20", what: { en: "Compare actual usage with requests to spot over-requested workloads.", he: "משווים שימוש בפועל ל-requests כדי למצוא workloads שמבקשים יותר מדי." } }
  ],
  mnemonic: {
    en: "\"Commit the floor, Spot the spikes, Tag the rest, Watch the exits (egress, NAT, logs).\"",
    he: "\"מתחייבים על הרצפה, spot לקפיצות, מתייגים את השאר, ושומרים על היציאות (egress, NAT, לוגים).\""
  },
  pitfalls: [
    { en: "Sending S3/ECR traffic through a NAT gateway instead of VPC endpoints — paying $0.045/GB for traffic that could be free.", he: "להעביר תעבורת S3/ECR דרך NAT gateway במקום VPC endpoints — משלמים $0.045 ל-GB על תעבורה שיכולה להיות בחינם." },
    { en: "Leaving DEBUG logging on after an incident. At $0.50/GB ingest, an extra 1 TB/day is ~$15K/month.", he: "להשאיר DEBUG logging אחרי אינסידנט. ב-$0.50 ל-GB ingest, עוד 1 TB ביום זה ~$15K בחודש." },
    { en: "Buying 3-year reservations for instance types you'll migrate off in 6 months. Prefer flexible Compute Savings Plans.", he: "לקנות reservations ל-3 שנים על instance types שתעבור מהם בעוד חצי שנה. עדיף Compute Savings Plans גמישים." },
    { en: "Running stateful single-replica workloads on spot without handling interruptions.", he: "להריץ workloads stateful עם replica אחת על spot בלי לטפל ב-interruptions." }
  ],
  interview: [
    {
      q: { en: "The cloud bill jumped 40% this month. How do you investigate?", he: "חשבון הענן קפץ ב-40% החודש. איך חוקרים?" },
      a: { en: "Cost Explorer grouped by service, then by usage type and tag, daily granularity to find when it started. Correlate the start date with deploys/config changes. Usual suspects: data transfer/NAT bytes, log ingestion, new untagged resources, autoscaling that didn't scale down. Fix, then add a budget/anomaly alert so next time it's caught in a day.", he: "Cost Explorer לפי שירות, ואז לפי usage type ו-tag, ברזולוציה יומית כדי למצוא מתי זה התחיל. מצליבים את תאריך ההתחלה עם deploys/שינויי config. החשודים הרגילים: data transfer/NAT bytes, ingestion של לוגים, משאבים חדשים בלי tags, autoscaling שלא ירד. מתקנים, ואז מוסיפים budget/anomaly alert כדי שבפעם הבאה זה ייתפס תוך יום." }
    },
    {
      q: { en: "When would you use spot instances in Kubernetes?", he: "מתי תשתמש ב-spot instances ב-Kubernetes?" },
      a: { en: "For stateless, horizontally scaled workloads with multiple replicas, PDBs and graceful shutdown handling: web tiers, workers, CI runners, batch. Diversify instance types and AZs (Karpenter does this), keep a small on-demand baseline for critical pods, and never put single-replica stateful services there.", he: "ל-workloads stateless שעושים scale אופקי עם כמה replicas, PDBs וטיפול ב-graceful shutdown: שכבות web, workers, CI runners, batch. מגוונים instance types ו-AZs (Karpenter עושה את זה), שומרים baseline קטן של on-demand לפודים קריטיים, ואף פעם לא שמים שם שירותים stateful עם replica אחת." }
    }
  ],
  quiz: [
    {
      q: { en: "Pods in private subnets download 50 TB/month from S3 via a NAT gateway. Cheapest fix?", he: "Pods ב-subnets פרטיים מורידים 50 TB בחודש מ-S3 דרך NAT gateway. מה התיקון הכי זול?" },
      options: [
        { en: "Move pods to public subnets with public IPs", he: "להעביר את ה-pods ל-subnets ציבוריים עם public IPs" },
        { en: "Add an S3 gateway VPC endpoint (free)", he: "להוסיף S3 gateway VPC endpoint (בחינם)" },
        { en: "Buy a Savings Plan", he: "לקנות Savings Plan" },
        { en: "Use a bigger NAT gateway", he: "להשתמש ב-NAT gateway גדול יותר" }
      ],
      answer: 1,
      explain: { en: "50 TB × $0.045/GB ≈ $2,300/month in NAT processing, gone. Gateway endpoints for S3/DynamoDB have no hourly or per-GB charge.", he: "50 TB × $0.045 ל-GB ≈ $2,300 בחודש על NAT processing — נעלם. ל-gateway endpoints של S3/DynamoDB אין חיוב לשעה או ל-GB." }
    },
    {
      q: { en: "Which workload fits spot instances best?", he: "איזה workload הכי מתאים ל-spot instances?" },
      options: [
        { en: "A single-node PostgreSQL primary", he: "PostgreSQL primary על node אחד" },
        { en: "CI build runners", he: "CI build runners" },
        { en: "The only Kafka controller", he: "ה-Kafka controller היחיד" },
        { en: "A license server that must never restart", he: "שרת רישיונות שאסור לו לעשות restart" }
      ],
      answer: 1,
      explain: { en: "CI jobs are short, retryable and stateless — losing a runner just means re-running a job.", he: "CI jobs קצרים, ניתנים ל-retry ו-stateless — לאבד runner זה רק להריץ job שוב." }
    },
    {
      q: { en: "What should you do BEFORE buying a 3-year commitment?", he: "מה צריך לעשות לפני שקונים התחייבות ל-3 שנים?" },
      options: [
        { en: "Rightsize and cover only the steady baseline", he: "Rightsizing ולכסות רק את ה-baseline היציב" },
        { en: "Double the fleet to get a bigger discount", he: "להכפיל את ה-fleet כדי לקבל הנחה גדולה יותר" },
        { en: "Turn off tagging", he: "לכבות tagging" },
        { en: "Nothing, commitments are always good", he: "כלום, התחייבויות תמיד טובות" }
      ],
      answer: 0,
      explain: { en: "Commit on what you'll certainly run after optimization; otherwise you lock in waste for years.", he: "מתחייבים על מה שבטוח ירוץ אחרי אופטימיזציה; אחרת נועלים בזבוז לשנים." }
    },
    {
      q: { en: "Showback means:", he: "Showback זה:" },
      options: [
        { en: "Each team's budget is actually charged for its cloud usage", he: "התקציב של כל צוות באמת מחויב על השימוש שלו בענן" },
        { en: "Teams see the costs attributed to them, without internal billing", he: "צוותים רואים את העלויות שמשויכות אליהם, בלי חיוב פנימי" },
        { en: "The cloud provider refunds unused capacity", he: "ספק הענן מחזיר כסף על קיבולת לא מנוצלת" },
        { en: "A dashboard of spot interruption events", he: "Dashboard של spot interruptions" }
      ],
      answer: 1,
      explain: { en: "Showback = visibility; chargeback = actual internal billing. Both depend on good tagging.", he: "Showback = נראות; chargeback = חיוב פנימי בפועל. שניהם תלויים ב-tagging טוב." }
    }
  ],
  playground: "scaling",
  related: ["cloud-storage", "cloud-serverless", "net-vpc"]
});

/* ------------------------------- Glossary ------------------------------- */
[
  ["IaaS", "Infrastructure as a Service: rent raw VMs, disks and networks; you manage the OS and up.", "Infrastructure as a Service: שוכרים VMs, דיסקים ורשתות; מה-OS ומעלה עליך.", "cloud-models"],
  ["PaaS", "Platform as a Service: deploy code, the platform runs the OS, runtime and scaling.", "Platform as a Service: פורסים קוד, הפלטפורמה מנהלת OS, runtime ו-scaling.", "cloud-models"],
  ["SaaS", "Software as a Service: a complete product you just use (Gmail, Slack, Datadog).", "Software as a Service: מוצר שלם שרק משתמשים בו (Gmail, Slack, Datadog).", "cloud-models"],
  ["FaaS", "Functions as a Service: event-triggered functions billed per invocation and duration (Lambda, Azure Functions).", "Functions as a Service: פונקציות שמופעלות מ-events ומחויבות לפי הפעלה ומשך (Lambda, Azure Functions).", "cloud-models"],
  ["Shared Responsibility Model", "Provider secures the cloud itself; customer secures what they run and configure in it.", "הספק מאבטח את הענן עצמו; הלקוח מאבטח את מה שהוא מריץ ומגדיר בתוכו.", "cloud-models"],
  ["Region", "A geographic area with multiple isolated availability zones (e.g., eu-central-1).", "אזור גיאוגרפי עם כמה availability zones מבודדים (למשל eu-central-1).", "cloud-regions-azs"],
  ["Availability Zone (AZ)", "One or more datacenters with independent power and networking inside a region, ~1-2 ms apart.", "Datacenter אחד או יותר עם חשמל ורשת עצמאיים בתוך region, ~1-2 ms זה מזה.", "cloud-regions-azs"],
  ["Edge Location", "Small PoP close to users running CDN cache, DNS and edge compute.", "PoP קטן קרוב למשתמשים שמריץ CDN cache, DNS ו-edge compute.", "cloud-regions-azs"],
  ["Data Residency", "Requirement that data be stored and processed within a specific country or jurisdiction.", "דרישה שה-data יישמר ויעובד בתוך מדינה או סמכות שיפוטית מסוימת.", "cloud-regions-azs"],
  ["Object Storage", "Flat key→blob storage over HTTP with near-unlimited scale (S3, Blob, GCS).", "אחסון שטוח של key←blob מעל HTTP עם סקייל כמעט אינסופי (S3, Blob, GCS).", "cloud-storage"],
  ["Block Storage", "Network-attached virtual disk for a single VM (EBS, Managed Disks, Persistent Disk).", "דיסק וירטואלי שמחובר ברשת ל-VM אחד (EBS, Managed Disks, Persistent Disk).", "cloud-storage"],
  ["Durability", "Probability that stored data is not lost; S3 is designed for 11 nines.", "ההסתברות שה-data השמור לא יאבד; S3 מתוכנן ל-11 תשיעיות.", "cloud-storage"],
  ["Infrastructure as Code (IaC)", "Defining infrastructure in versioned, reviewable code instead of manual console changes.", "הגדרת תשתית בקוד עם גרסאות ו-review במקום שינויים ידניים בקונסול.", "cloud-iac"],
  ["Terraform State", "File mapping Terraform resources to real cloud IDs; must be remote, locked and treated as secret.", "קובץ שממפה משאבי Terraform ל-IDs אמיתיים בענן; חייב להיות מרוחק, נעול, ומטופל כ-secret.", "cloud-iac"],
  ["Drift", "Difference between the real infrastructure and what the IaC code declares.", "ההבדל בין התשתית בפועל למה שקוד ה-IaC מגדיר.", "cloud-iac"],
  ["Continuous Delivery", "Every change is automatically built, tested and release-ready; prod deploy needs one approval.", "כל שינוי נבנה, נבדק ומוכן לשחרור אוטומטית; deploy לפרוד דורש אישור אחד.", "cloud-cicd"],
  ["Continuous Deployment", "Every change that passes the pipeline goes to production automatically, no human gate.", "כל שינוי שעובר את ה-pipeline עולה לפרוד אוטומטית, בלי שער אנושי.", "cloud-cicd"],
  ["OIDC Federation", "CI jobs or workloads exchange a signed identity token for short-lived cloud credentials — no static keys.", "Jobs של CI או workloads מחליפים identity token חתום ב-credentials זמניים לענן — בלי מפתחות סטטיים.", "cloud-cicd"],
  ["Cold Start", "Extra latency when a serverless platform must create a new execution environment before handling a request.", "Latency נוסף כשפלטפורמת serverless צריכה ליצור execution environment חדש לפני טיפול בבקשה.", "cloud-serverless"],
  ["IAM Role", "An identity without long-term credentials, assumed to obtain temporary credentials.", "זהות בלי credentials ארוכי-טווח, שעושים לה assume כדי לקבל credentials זמניים.", "cloud-iam-security"],
  ["Least Privilege", "Grant only the permissions needed for the task, nothing more.", "לתת רק את ההרשאות שנחוצות למשימה, ולא יותר.", "cloud-iam-security"],
  ["Explicit Deny", "A Deny statement that overrides any Allow in IAM policy evaluation.", "הצהרת Deny שגוברת על כל Allow בהערכת IAM policies.", "cloud-iam-security"],
  ["Workload Identity", "Binding a pod/VM/function to a cloud identity so it gets auto-rotated credentials without keys.", "קישור pod/VM/פונקציה לזהות בענן כדי שיקבל credentials שמתחלפים אוטומטית, בלי מפתחות.", "cloud-iam-security"],
  ["KMS", "Key Management Service: managed HSM-backed encryption keys used for envelope encryption.", "Key Management Service: מפתחות הצפנה מנוהלים על גבי HSM, לשימוש ב-envelope encryption.", "cloud-iam-security"],
  ["CloudTrail", "AWS audit log of every API call: who did what, when, from where.", "ה-audit log של AWS לכל קריאת API: מי עשה מה, מתי, ומאיפה.", "cloud-iam-security"],
  ["Egress", "Data leaving the cloud (or a region/AZ); billed per GB, unlike mostly-free ingress.", "Data שיוצא מהענן (או מ-region/AZ); מחויב לפי GB, בניגוד ל-ingress שברובו בחינם.", "cloud-finops"],
  ["NAT Gateway", "Managed outbound internet for private subnets; charged hourly plus per GB processed.", "יציאה מנוהלת לאינטרנט מ-subnets פרטיים; מחויב לפי שעה ועוד לפי GB שעובר.", "cloud-finops"],
  ["Savings Plan", "Commit to $/hour of compute for 1-3 years in exchange for up to ~72% discount.", "התחייבות ל-$ לשעה של compute ל-1-3 שנים בתמורה להנחה של עד ~72%.", "cloud-finops"],
  ["Spot Instance", "Spare capacity at 60-90% discount that can be reclaimed with short notice.", "קיבולת עודפת בהנחה של 60-90% שיכולה להילקח בהתראה קצרה.", "cloud-finops"],
  ["Showback", "Reporting cloud costs per team/service without actually charging their budgets.", "דיווח עלויות ענן לפי צוות/שירות בלי לחייב בפועל את התקציב שלהם.", "cloud-finops"]
].forEach(([term, en, he, lesson]) => window.INFRA.glossary.push({ term, track: "cloud", def: { en, he }, lesson }));
