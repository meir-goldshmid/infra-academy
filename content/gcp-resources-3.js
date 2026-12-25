window.INFRA = window.INFRA || { lessons: [], glossary: [], scenarios: [] };

/* =========================================================================
   Google Cloud resources, part 3: Cloud Run, Secret Manager + Cloud KMS,
   Cloud SQL. One deep, practical lesson per service (track "gcp").
   ========================================================================= */
(function () {
const t = (en, he) => ({ en, he });

/* ---------------------------------------------------------------------- */
INFRA.lessons.push({
  id: "gcp-cloud-run",
  track: "gcp",
  order: 7,
  icon: "🏃",
  level: 3,
  minutes: 20,
  title: t("Cloud Run in Depth: Services, Jobs, Worker Pools, Revisions and Billing", "Cloud Run לעומק: services, jobs, worker pools, revisions ו-billing"),
  tldr: t(
    "Cloud Run runs any container that listens on a port, scales it from zero to hundreds of instances, and bills per 100 ms. Every deploy creates an immutable revision you can split traffic to or tag for a canary; one instance serves up to 1,000 concurrent requests (80 by default); request timeout goes up to 60 minutes. Jobs run to completion, worker pools pull from queues, Cloud Run functions are the same platform with a function entry point. Most production problems are concurrency, cold starts, the billing mode and an over-privileged default service account.",
    "Cloud Run מריץ כל קונטיינר שמאזין על port, עושה לו scale מאפס ועד מאות instances, ומחייב לפי 100 ms. כל deploy יוצר revision בלתי ניתן לשינוי שאפשר לפצל אליו traffic או לתת לו tag ל-canary; instance אחד מטפל בעד 1,000 בקשות במקביל (80 כברירת מחדל), וה-timeout של בקשה מגיע עד 60 דקות. Jobs רצים עד הסוף, worker pools מושכים מתורים, ו-Cloud Run functions הם אותה פלטפורמה עם entry point של פונקציה. רוב הבעיות בפרודקשן הן concurrency, cold starts, מצב ה-billing ו-service account ברירת מחדל עם יותר מדי הרשאות."
  ),
  intro: t(
`<p>You've moved the shop's API to Cloud Run, and the first week was quiet: one command to deploy, HTTPS included, nothing to patch. Then two strange things happen. Every morning the first customers wait four seconds for a page. And during a sale the API is fine, but the database refuses connections and takes everything down with it.</p>
<p>Both come from settings that have defaults, so nobody had chosen them. In this lesson we'll look at what Cloud Run does between your container and the customer: how it creates instances, how many requests each one takes, when you pay, and how a new version goes live without risk. By the end you'll be able to explain both incidents and set the values that prevent them.</p>`,
`<p>העברת את ה-API של החנות ל-Cloud Run, והשבוע הראשון היה שקט: פקודה אחת ל-deploy, HTTPS כלול, ואין מה לעדכן. ואז קורים שני דברים מוזרים. בכל בוקר הלקוחות הראשונים מחכים ארבע שניות לדף. ובזמן מבצע ה-API תקין, אבל ה-database מסרב לחיבורים ומפיל איתו הכול.</p>
<p>שניהם מגיעים מהגדרות שיש להן ברירת מחדל, ולכן אף אחד לא בחר אותן. בשיעור הזה נראה מה Cloud Run עושה בין הקונטיינר שלך ללקוח: איך הוא יוצר instances, כמה בקשות כל אחד לוקח, מתי משלמים, ואיך גרסה חדשה עולה לאוויר בלי סיכון. בסוף תדע להסביר את שתי התקלות ולקבוע את הערכים שמונעים אותן.</p>`
  ),
  analogy: t(
    "Cloud Run is a food-truck fleet on call. You hand over a recipe card (the container image); each truck (instance) can serve up to N customers at once (concurrency). When the queue grows, more trucks roll out; when the street is empty, the last truck goes home (scale to zero) and the first customer next morning waits while a truck drives over (cold start). Each recipe change prints a new numbered card (revision), and you can send 10% of customers to the trucks with the new card before switching everyone.",
    "Cloud Run זה צי של food trucks בכוננות. אתה מוסר כרטיס מתכון (ה-image של הקונטיינר); כל משאית (instance) יכולה לשרת עד N לקוחות בבת אחת (concurrency). כשהתור גדל, יוצאות עוד משאיות; כשהרחוב ריק, המשאית האחרונה הולכת הביתה (scale to zero), והלקוח הראשון בבוקר מחכה עד שמשאית מגיעה (cold start). כל שינוי במתכון מדפיס כרטיס ממוספר חדש (revision), ואפשר לשלוח 10% מהלקוחות למשאיות עם הכרטיס החדש לפני שמעבירים את כולם."
  ),
  sections: [
    {
      h: t("Four ways to run a container", "ארבע דרכים להריץ קונטיינר"),
      body: t(
`<p>You give Cloud Run a container image, and it runs it on Google's machines in a sandbox. There's no cluster to see and no VM to patch. The comparison with Lambda and Azure is in <a href="#/lesson/cloud-serverless">Serverless</a> and in <a href="#/lesson/faas-vs-container-serverless">FaaS vs Serverless Containers</a>. Here we operate it.</p>
<p>As of 2026 there are four resource types. To choose between them, ask who starts the work: a request, a schedule, a queue, or nobody because it never stops.</p>
<table>
<tr><th>Resource</th><th>What it does</th><th>Typical use</th></tr>
<tr><td><strong>Service</strong></td><td>Stable HTTPS endpoint (<code>*.run.app</code> or custom domain), request-driven autoscaling, revisions and traffic splitting</td><td>APIs, web apps, gRPC, Pub/Sub push and Eventarc targets, inference</td></tr>
<tr><td><strong>Job</strong></td><td>Runs tasks to completion, up to 10,000 tasks per execution in parallel, no endpoint</td><td>DB migrations, nightly exports, array jobs over a bucket</td></tr>
<tr><td><strong>Worker pool</strong></td><td>Always-on, pull-based, no URL, no request autoscaling (manual, or CREMA on Kafka lag / Pub/Sub backlog)</td><td>Kafka / Pub/Sub pull / RabbitMQ consumers</td></tr>
<tr><td><strong>Instance</strong> (Preview)</td><td>One long-lived, individually addressable singleton, up to 7 days between restarts</td><td>Long-running agents, dev environments, small always-on servers</td></tr>
</table>
<p>Our API is a <strong>service</strong>, and most of this lesson is about services. You may also meet <strong>Cloud Run functions</strong>, which is what Cloud Functions (2nd gen) became in 2024. You deploy a function from source, Cloud Build packs it into an image with buildpacks, and it runs as a normal Cloud Run service. Scaling, concurrency, revisions and IAM are the same, so everything here applies to functions too.</p>
<p>Cloud Run fits stateless HTTP and event work, in one container of up to 8 vCPU and 32 GiB (instances with a GPU go higher), when you want to pay nothing for idle time or don't want to operate a cluster.</p>
<p>It doesn't fit when you need DaemonSets, access to the node, privileged containers, persistent local disks or your own service mesh. For those, take <strong>GKE Autopilot</strong>. And if you use WebSockets, know that each one counts as a request and is cut at the timeout, 60 minutes at most, so clients must reconnect.</p>
<p>What happens when the first request of the morning arrives?</p>`,
`<p>אתה נותן ל-Cloud Run image של קונטיינר, והוא מריץ אותו על המכונות של Google בתוך sandbox. אין cluster שרואים ואין VM לעדכן. ההשוואה ל-Lambda ול-Azure נמצאת בשיעורים <a href="#/lesson/cloud-serverless">Serverless</a> ו-<a href="#/lesson/faas-vs-container-serverless">FaaS מול קונטיינרים serverless</a>. כאן אנחנו מתפעלים אותו.</p>
<p>נכון ל-2026 יש ארבעה סוגי משאבים. כדי לבחור ביניהם, שאל מי מתחיל את העבודה: בקשה, לוח זמנים, תור, או אף אחד כי היא לא נעצרת.</p>
<table>
<tr><th>משאב</th><th>מה הוא עושה</th><th>שימוש טיפוסי</th></tr>
<tr><td><strong>Service</strong></td><td>Endpoint יציב ב-HTTPS (<code>*.run.app</code> או domain משלך), autoscaling לפי בקשות, revisions ופיצול traffic</td><td>APIs, אפליקציות web, gRPC, יעד ל-Pub/Sub push ול-Eventarc, inference</td></tr>
<tr><td><strong>Job</strong></td><td>מריץ tasks עד הסוף, עד 10,000 tasks לכל execution במקביל, בלי endpoint</td><td>מיגרציות DB, ייצוא לילי, array jobs על bucket</td></tr>
<tr><td><strong>Worker pool</strong></td><td>דלוק תמיד, מבוסס pull, בלי URL ובלי autoscaling לפי בקשות (ידני, או CREMA לפי lag של Kafka או backlog של Pub/Sub)</td><td>צרכנים של Kafka, Pub/Sub pull ו-RabbitMQ</td></tr>
<tr><td><strong>Instance</strong> (Preview)</td><td>Singleton אחד ארוך-חיים עם כתובת משלו, עד 7 ימים בין restarts</td><td>Agents שרצים הרבה זמן, סביבות פיתוח, שרתים קטנים שדלוקים תמיד</td></tr>
</table>
<p>ה-API שלנו הוא <strong>service</strong>, ורוב השיעור עוסק ב-services. תוכל לפגוש גם את <strong>Cloud Run functions</strong>, מה ש-Cloud Functions (2nd gen) הפך להיות ב-2024. אתה עושה deploy לפונקציה מקוד מקור, Cloud Build אורז אותה ל-image עם buildpacks, והיא רצה כמו Cloud Run service רגיל. ה-scaling, ה-concurrency, ה-revisions וה-IAM זהים, ולכן כל מה שכתוב כאן נכון גם לפונקציות.</p>
<p>Cloud Run מתאים לעבודת HTTP ו-events בלי state, בקונטיינר אחד של עד 8 vCPU ו-32 GiB (instances עם GPU מגיעים ליותר), כשאתה לא רוצה לשלם על זמן סרק או לא רוצה לתפעל cluster.</p>
<p>הוא לא מתאים כשצריך DaemonSets, גישה ל-node, קונטיינרים privileged, דיסקים מקומיים קבועים או service mesh משלך. בשבילם קח <strong>GKE Autopilot</strong>. ואם אתה משתמש ב-WebSockets, דע שכל אחד נחשב לבקשה ונחתך ב-timeout, 60 דקות לכל היותר, ולכן הלקוחות חייבים להתחבר מחדש.</p>
<p>מה קורה כשהבקשה הראשונה של הבוקר מגיעה?</p>`
      )
    },
    {
      h: t("Instances, revisions and the moments you pay for", "instances, revisions והרגעים שמשלמים עליהם"),
      body: t(
`<p>At night nobody visits the shop, so Cloud Run removes all the instances. The first morning request finds none, and it has to wait for one: pull the image, start the process, pass the startup probe. That's a <strong>cold start</strong>, and it's our four seconds. <strong>Min instances</strong> keeps some warm, and you pay for them while they're idle. <code>--cpu-boost</code> gives extra CPU during startup. Smaller images, and creating heavy clients only when they're needed, shorten it further.</p>
<p>Once an instance is up, how many requests does it take at once? That's <strong>concurrency</strong>, up to 1,000. The console default is 80, and services created with gcloud or Terraform start from 80 × vCPUs. Set it to 1 only if your code really can't handle parallel requests, because it multiplies the instances, and the database connections with them.</p>
<p><strong>Max instances</strong> is the limit on the other side. It protects your bill and your database. The default regional quota is 100 instances per project, and you can ask for more. Nobody set it in our story, and that's the beginning of the second incident.</p>
<p>You also choose the <strong>billing mode</strong>, which decides when your code has a CPU. With <em>request-based</em> billing, the default, CPU is given only while a request is in flight. You pay per request, plus the instance time in which at least one request was running. With <em>instance-based</em> billing (<code>--no-cpu-throttling</code>) the CPU stays for the whole life of the instance, and there's no fee per request. You need it when threads work after the response was sent, such as OpenTelemetry exporters or goroutines. Jobs and worker pools are always instance-based.</p>
<p>The last concept is about versions. Every deploy or configuration change creates a <strong>revision</strong>, which never changes: an image digest plus settings. Traffic is a list of <code>revision: percent</code> pairs. Deploy with <code>--no-traffic --tag canary</code>, and the new revision gets its own URL (<code>https://canary---api-xyz-ew.a.run.app</code>) and 0% of the customers. You test it there, move 5% → 25% → 100%, or go back at once to the previous revision.</p>
<p>These are the numbers to design with. Find the row for the request timeout and the one for bandwidth, which people forget:</p>
<table>
<tr><th>Limit (as of 2026)</th><th>Value</th></tr>
<tr><td>Concurrency per instance</td><td>up to 1,000 (default 80, or 80 × vCPU from gcloud/Terraform)</td></tr>
<tr><td>Request timeout (services)</td><td>default 5 minutes, max 60 minutes</td></tr>
<tr><td>Job task timeout</td><td>up to 168 hours (7 days), 12 hours with GPUs</td></tr>
<tr><td>CPU / memory per instance</td><td>up to 8 vCPU and 32 GiB (GPU instances: larger, see GPU docs)</td></tr>
<tr><td>GPUs</td><td>NVIDIA L4 (24 GB VRAM) and RTX PRO 6000 Blackwell (96 GB, or 0.5 GPU with 48 GB); new projects get a small L4 quota automatically, more on request</td></tr>
<tr><td>HTTP/1 request / response size</td><td>32 MiB (no request limit with HTTP/2 end-to-end; responses can stream)</td></tr>
<tr><td>Container startup timeout</td><td>4 minutes</td></tr>
<tr><td>Services / jobs / worker pools</td><td>1,000 each per project and region</td></tr>
<tr><td>Bandwidth per instance</td><td>~600 Mbps (1 Gbps on Direct VPC egress into the VPC)</td></tr>
<tr><td>Free tier (request-based, per billing account per month)</td><td>180,000 vCPU-s, 360,000 GiB-s, 2 million requests</td></tr>
</table>
<p>They change often, so check the quota page before you build around one. Now let's deploy with chosen values.</p>`,
`<p>בלילה אף אחד לא מבקר בחנות, ולכן Cloud Run מוריד את כל ה-instances. הבקשה הראשונה בבוקר לא מוצאת אף אחד, והיא צריכה לחכות: למשוך את ה-image, להפעיל את התהליך, לעבור את ה-startup probe. זה <strong>cold start</strong>, ואלה ארבע השניות שלנו. <strong>Min instances</strong> שומר כמה מהם חמים, ומשלמים עליהם גם כשהם בטלים. הדגל <code>--cpu-boost</code> נותן עוד CPU בזמן העלייה. Images קטנים יותר, ויצירה של clients כבדים רק כשצריך אותם, מקצרים את זה עוד.</p>
<p>כש-instance כבר למעלה, כמה בקשות הוא לוקח בבת אחת? זה ה-<strong>concurrency</strong>, עד 1,000. ברירת המחדל ב-console היא 80, ו-services שנוצרו עם gcloud או Terraform מתחילים מ-80 כפול מספר ה-vCPUs. קבע 1 רק אם הקוד שלך באמת לא מסוגל לטפל בבקשות במקביל, כי זה מכפיל את ה-instances, ויחד איתם את החיבורים ל-database.</p>
<p><strong>Max instances</strong> הוא הגבול מהצד השני. הוא מגן על החשבון ועל ה-database. ברירת המחדל של ה-quota האזורי היא 100 instances לפרויקט, ואפשר לבקש יותר. בסיפור שלנו אף אחד לא הגדיר אותו, ומכאן מתחילה התקלה השנייה.</p>
<p>בוחרים גם <strong>billing mode</strong>, שקובע מתי לקוד שלך יש CPU. ב-<em>request-based</em>, ברירת המחדל, ה-CPU ניתן רק בזמן שבקשה בטיפול. משלמים לכל בקשה, ועוד על זמן ה-instance שבו רצה לפחות בקשה אחת. ב-<em>instance-based</em> (<code>--no-cpu-throttling</code>) ה-CPU נשאר לכל חיי ה-instance, ואין תשלום לבקשה. צריך אותו כש-threads עובדים אחרי שהתשובה נשלחה, כמו exporters של OpenTelemetry או goroutines. Jobs ו-worker pools הם תמיד instance-based.</p>
<p>המושג האחרון קשור לגרסאות. כל deploy או שינוי הגדרות יוצר <strong>revision</strong>, שאף פעם לא משתנה: image digest ועוד הגדרות. ה-traffic הוא רשימה של זוגות <code>revision: percent</code>. עשה deploy עם <code>--no-traffic --tag canary</code>, וה-revision החדש יקבל URL משלו (<code>https://canary---api-xyz-ew.a.run.app</code>) ו-0% מהלקוחות. שם בודקים אותו, מעבירים 5% ← 25% ← 100%, או חוזרים מיד ל-revision הקודם.</p>
<p>אלה המספרים שמתכננים איתם. מצא את השורה של ה-timeout לבקשה ואת זו של רוחב הפס, ששוכחים אותה:</p>
<table>
<tr><th>מגבלה (נכון ל-2026)</th><th>ערך</th></tr>
<tr><td>Concurrency ל-instance</td><td>עד 1,000 (ברירת מחדל 80, או 80 כפול vCPU מ-gcloud/Terraform)</td></tr>
<tr><td>Timeout לבקשה (services)</td><td>ברירת מחדל 5 דקות, מקסימום 60 דקות</td></tr>
<tr><td>Timeout ל-task של job</td><td>עד 168 שעות (7 ימים), 12 שעות עם GPU</td></tr>
<tr><td>CPU וזיכרון ל-instance</td><td>עד 8 vCPU ו-32 GiB (ב-instances עם GPU יותר, ראה תיעוד ה-GPU)</td></tr>
<tr><td>GPUs</td><td>NVIDIA L4 (24 GB VRAM) ו-RTX PRO 6000 Blackwell (96 GB, או חצי GPU עם 48 GB); פרויקטים חדשים מקבלים אוטומטית quota קטן ל-L4, ויותר לפי בקשה</td></tr>
<tr><td>גודל בקשה ותשובה ב-HTTP/1</td><td>32 MiB (בלי מגבלה על הבקשה ב-HTTP/2 מקצה לקצה; תשובות אפשר להזרים)</td></tr>
<tr><td>Timeout לעליית קונטיינר</td><td>4 דקות</td></tr>
<tr><td>Services / jobs / worker pools</td><td>1,000 מכל סוג לכל project ו-region</td></tr>
<tr><td>רוחב פס ל-instance</td><td>~600 Mbps (ו-1 Gbps ב-Direct VPC egress לתוך ה-VPC)</td></tr>
<tr><td>Free tier (request-based, לכל billing account בחודש)</td><td>180,000 vCPU-s, 360,000 GiB-s ו-2 מיליון בקשות</td></tr>
</table>
<p>הם משתנים הרבה, אז בדוק את דף ה-quotas לפני שאתה בונה סביב אחד מהם. עכשיו נעשה deploy עם ערכים שבחרנו.</p>`
      )
    },
    {
      h: t("Deploying with values you chose", "deploy עם ערכים שבחרת"),
      body: t(
`<p>Compare the first command with the previous section. Nearly every flag is a decision we've just discussed:</p>
<pre># 1. Deploy from source: Cloud Build + buildpacks build the image, no Dockerfile needed
$ gcloud run deploy api --source . --region europe-west1 \\
    --service-account api-sa@contoso-prod.iam.gserviceaccount.com \\
    --no-allow-unauthenticated --concurrency 80 --min-instances 1 --max-instances 50 \\
    --cpu 1 --memory 512Mi --cpu-boost --timeout 300 \\
    --set-secrets DB_PASS=db-pass:3,/secrets/api-key=api-key:latest

# 2. Canary: new revision with 0% traffic and its own URL
$ gcloud run deploy api --image europe-docker.pkg.dev/contoso-prod/app/api:1.5.0 \\
    --region europe-west1 --no-traffic --tag canary
$ gcloud run services update-traffic api --region europe-west1 --to-tags canary=10
$ gcloud run services describe api --region europe-west1 --format 'value(status.traffic)'
$ gcloud run services update-traffic api --region europe-west1 --to-latest   # promote

# 3. A function (Cloud Run functions) and a job
$ gcloud run deploy resize --source . --function resize_image --base-image python312 --region europe-west1
$ gcloud run jobs create migrate --image europe-docker.pkg.dev/contoso-prod/app/api:1.5.0 \\
    --command python --args manage.py,migrate --tasks 1 --max-retries 1 --region europe-west1
$ gcloud run jobs execute migrate --region europe-west1 --wait</pre>
<p>There's one warm instance for the morning and a maximum of 50 for the sale. The service has its own service account and is closed to anonymous callers. In the second block the new version goes live with no customers, gets 10%, and is then promoted. The third deploys a function and runs a database migration as a job, and <code>--wait</code> makes a CI pipeline fail if the migration fails.</p>
<p>In Terraform the same service sits behind a load balancer and reaches the private network. Look for <code>cpu_idle</code>, whose name hides an important choice:</p>
<pre>resource "google_cloud_run_v2_service" "api" {
  name     = "api"
  location = "europe-west1"
  ingress  = "INGRESS_TRAFFIC_INTERNAL_LOAD_BALANCER"

  template {
    service_account                  = google_service_account.api.email
    max_instance_request_concurrency = 80
    timeout                          = "300s"
    scaling {
      min_instance_count = 1
      max_instance_count = 50
    }

    containers {
      image = "europe-docker.pkg.dev/contoso-prod/app/api:1.5.0"
      resources {
        limits            = { cpu = "1", memory = "512Mi" }
        cpu_idle          = true   # request-based billing
        startup_cpu_boost = true
      }
      env {
        name = "DB_PASS"
        value_source {
          secret_key_ref {
            secret  = "db-pass"
            version = "3"
          }
        }
      }
      startup_probe {
        http_get { path = "/healthz" }
        period_seconds    = 2
        failure_threshold = 30
      }
    }
    vpc_access {
      network_interfaces {
        network    = "prod-vpc"
        subnetwork = "run-europe-west1"
      }
      egress = "PRIVATE_RANGES_ONLY"
    }
  }
}</pre>
<p><code>cpu_idle = true</code> means that the CPU is taken away between requests, so it's request-based billing. The secret is fixed to version 3, and we'll see why in a moment. The startup probe asks <code>/healthz</code> every 2 seconds, up to 30 times, so traffic arrives only when the application is ready.</p>
<p>The API also calls another private service, billing. It needs to prove who it is, with an ID token that Google signs:</p>
<pre>import google.auth.transport.requests, google.oauth2.id_token, requests

AUDIENCE = "https://billing-xyz-ew.a.run.app"
token = google.oauth2.id_token.fetch_id_token(google.auth.transport.requests.Request(), AUDIENCE)
r = requests.get(f"{AUDIENCE}/invoices/42", headers={"Authorization": f"Bearer {token}"}, timeout=10)</pre>
<p>The token names its audience, the service it's meant for. The receiving side checks that the caller holds <code>roles/run.invoker</code>, and neither side keeps a password.</p>
<p>We've just used three separate controls: who the service is, who may call it, and from where. They're easy to mix up.</p>`,
`<p>השווה את הפקודה הראשונה לחלק הקודם. כמעט כל דגל הוא החלטה שדיברנו עליה עכשיו:</p>
<pre># 1. Deploy from source: Cloud Build + buildpacks build the image, no Dockerfile needed
$ gcloud run deploy api --source . --region europe-west1 \\
    --service-account api-sa@contoso-prod.iam.gserviceaccount.com \\
    --no-allow-unauthenticated --concurrency 80 --min-instances 1 --max-instances 50 \\
    --cpu 1 --memory 512Mi --cpu-boost --timeout 300 \\
    --set-secrets DB_PASS=db-pass:3,/secrets/api-key=api-key:latest

# 2. Canary: new revision with 0% traffic and its own URL
$ gcloud run deploy api --image europe-docker.pkg.dev/contoso-prod/app/api:1.5.0 \\
    --region europe-west1 --no-traffic --tag canary
$ gcloud run services update-traffic api --region europe-west1 --to-tags canary=10
$ gcloud run services describe api --region europe-west1 --format 'value(status.traffic)'
$ gcloud run services update-traffic api --region europe-west1 --to-latest   # promote

# 3. A function (Cloud Run functions) and a job
$ gcloud run deploy resize --source . --function resize_image --base-image python312 --region europe-west1
$ gcloud run jobs create migrate --image europe-docker.pkg.dev/contoso-prod/app/api:1.5.0 \\
    --command python --args manage.py,migrate --tasks 1 --max-retries 1 --region europe-west1
$ gcloud run jobs execute migrate --region europe-west1 --wait</pre>
<p>יש instance חם אחד בשביל הבוקר ומקסימום של 50 בשביל המבצע. ל-service יש service account משלו והוא סגור לקריאות אנונימיות. בבלוק השני הגרסה החדשה עולה בלי לקוחות, מקבלת 10%, ואז מקבלת את כל ה-traffic. השלישי עושה deploy לפונקציה ומריץ מיגרציה של database כ-job, ו-<code>--wait</code> גורם ל-pipeline של CI להיכשל אם המיגרציה נכשלה.</p>
<p>ב-Terraform אותו service יושב מאחורי load balancer ומגיע לרשת הפרטית. חפש את <code>cpu_idle</code>, שהשם שלו מסתיר בחירה חשובה:</p>
<pre>resource "google_cloud_run_v2_service" "api" {
  name     = "api"
  location = "europe-west1"
  ingress  = "INGRESS_TRAFFIC_INTERNAL_LOAD_BALANCER"

  template {
    service_account                  = google_service_account.api.email
    max_instance_request_concurrency = 80
    timeout                          = "300s"
    scaling {
      min_instance_count = 1
      max_instance_count = 50
    }

    containers {
      image = "europe-docker.pkg.dev/contoso-prod/app/api:1.5.0"
      resources {
        limits            = { cpu = "1", memory = "512Mi" }
        cpu_idle          = true   # request-based billing
        startup_cpu_boost = true
      }
      env {
        name = "DB_PASS"
        value_source {
          secret_key_ref {
            secret  = "db-pass"
            version = "3"
          }
        }
      }
      startup_probe {
        http_get { path = "/healthz" }
        period_seconds    = 2
        failure_threshold = 30
      }
    }
    vpc_access {
      network_interfaces {
        network    = "prod-vpc"
        subnetwork = "run-europe-west1"
      }
      egress = "PRIVATE_RANGES_ONLY"
    }
  }
}</pre>
<p><code>cpu_idle = true</code> אומר שה-CPU נלקח בין בקשות, כלומר זה request-based billing. ה-secret קבוע על גרסה 3, ועוד רגע נראה למה. ה-startup probe שואל את <code>/healthz</code> כל 2 שניות, עד 30 פעמים, ולכן traffic מגיע רק כשהאפליקציה מוכנה.</p>
<p>ה-API גם קורא ל-service פרטי אחר, billing. הוא צריך להוכיח מי הוא, עם ID token ש-Google חותמת עליו:</p>
<pre>import google.auth.transport.requests, google.oauth2.id_token, requests

AUDIENCE = "https://billing-xyz-ew.a.run.app"
token = google.oauth2.id_token.fetch_id_token(google.auth.transport.requests.Request(), AUDIENCE)
r = requests.get(f"{AUDIENCE}/invoices/42", headers={"Authorization": f"Bearer {token}"}, timeout=10)</pre>
<p>ב-token כתוב ה-audience, השירות שהוא מיועד אליו. הצד המקבל בודק שלמי שקורא יש <code>roles/run.invoker</code>, ואף צד לא שומר סיסמה.</p>
<p>השתמשנו עכשיו בשלוש בקרות נפרדות: מי ה-service, מי רשאי לקרוא לו, ומאיפה. קל לבלבל ביניהן.</p>`
      )
    },
    {
      h: t("Who it is, who may call it, and from where", "מי הוא, מי רשאי לקרוא לו, ומאיפה"),
      body: t(
`<p><strong>Who it is.</strong> Every revision runs as a service account. If you don't name one, it gets the default account of Compute Engine, which in many projects still has the Editor role on the whole project. Create one account per service and give it only what it needs, such as <code>roles/secretmanager.secretAccessor</code> on its own secrets and <code>roles/cloudsql.client</code>. The code gets tokens from the metadata server, so a JSON key never belongs in the image.</p>
<p><strong>Who may call it</strong> is IAM. Use <code>--no-allow-unauthenticated</code>, and grant <code>roles/run.invoker</code> to specific callers: other service accounts, Pub/Sub push, Cloud Scheduler. Granting it to <code>allUsers</code> makes the service public. Requests that IAM denies aren't billed. For human users, put Identity-Aware Proxy (IAP) in front.</p>
<p><strong>From where</strong> is ingress. The default is <code>all</code>. <code>internal</code> accepts the VPC, a Shared VPC, an internal ALB and some Google services. <code>internal-and-cloud-load-balancing</code> adds the external Application Load Balancer. With it you get Cloud Armor and Cloud CDN, and the <code>run.app</code> URL stops answering the internet. Ingress and IAM don't replace each other, and you usually want both.</p>
<blockquote>⚠️ Production tip: the classic misconfiguration is a service with ingress <code>all</code>, <code>allUsers</code> as invoker and the default compute service account. Anyone on the internet then reaches code that holds project Editor. Check with <code>gcloud run services get-iam-policy</code> and the revision's <code>serviceAccountName</code>.</blockquote>
<p>The other direction is <strong>egress</strong>, how the service reaches a private database. <strong>Direct VPC egress</strong> places the instances on a subnet. There are no connector VMs to pay for, throughput is higher, and firewall rules work by network tags. The older <strong>Serverless VPC Access connector</strong> is a managed group of VMs with its own throughput limit, billed even when idle. Google recommends Direct VPC for new work. Each instance takes IPs from the subnet, so size it for <code>max-instances</code> with room to spare. With <code>--vpc-egress=all-traffic</code> the internet traffic also goes through your VPC, and Cloud NAT gives it a fixed IP.</p>
<p><strong>Secrets</strong> come from Secret Manager and not from plain environment variables, and the way you attach them decides how they change. As an environment variable, the value is read when the instance starts. So pin a version (<code>db-pass:3</code>) and create a new revision to rotate. As a <strong>volume</strong>, reading the file returns the current value, so <code>latest</code> works and no deploy is needed.</p>
<p>For the <strong>supply chain</strong>, deploy by digest, keep images in Artifact Registry, and enforce Binary Authorization if only signed images may run.</p>
<p>The door is closed. Now, the sale.</p>`,
`<p><strong>מי הוא.</strong> כל revision רץ עם service account. אם לא נתת שם, הוא מקבל את חשבון ברירת המחדל של Compute Engine, שבהרבה פרויקטים עדיין מחזיק Editor על כל הפרויקט. צור חשבון אחד לכל service ותן לו רק מה שהוא צריך, למשל <code>roles/secretmanager.secretAccessor</code> על ה-secrets שלו ו-<code>roles/cloudsql.client</code>. הקוד מקבל tokens מה-metadata server, ולכן ל-JSON key אין מקום ב-image.</p>
<p><strong>מי רשאי לקרוא לו</strong> זה IAM. השתמש ב-<code>--no-allow-unauthenticated</code>, ותן <code>roles/run.invoker</code> לקוראים מסוימים: service accounts אחרים, Pub/Sub push, Cloud Scheduler. מי שנותן אותו ל-<code>allUsers</code> הופך את ה-service לציבורי. על בקשות ש-IAM דוחה לא משלמים. למשתמשים אנושיים, שים לפניו Identity-Aware Proxy (IAP).</p>
<p><strong>מאיפה</strong> זה ingress. ברירת המחדל היא <code>all</code>. האפשרות <code>internal</code> מקבלת את ה-VPC, Shared VPC, internal ALB וחלק מהשירותים של Google. האפשרות <code>internal-and-cloud-load-balancing</code> מוסיפה את ה-external Application Load Balancer. איתה מקבלים Cloud Armor ו-Cloud CDN, וה-URL של <code>run.app</code> מפסיק לענות לאינטרנט. Ingress ו-IAM לא מחליפים זה את זה, ובדרך כלל צריך את שניהם.</p>
<blockquote>⚠️ טיפ לפרודקשן: ה-misconfiguration הקלאסי הוא service עם ingress <code>all</code>, invoker ל-<code>allUsers</code> וה-default service account של compute. כל אחד באינטרנט מגיע לקוד שמחזיק Editor על ה-project. בודקים עם <code>gcloud run services get-iam-policy</code> ועם השדה <code>serviceAccountName</code> של ה-revision.</blockquote>
<p>הכיוון השני הוא <strong>egress</strong>, איך ה-service מגיע ל-database פרטי. <strong>Direct VPC egress</strong> שם את ה-instances על subnet. אין VMs של connector לשלם עליהם, ה-throughput גבוה יותר, וחוקי firewall עובדים לפי network tags. ה-<strong>Serverless VPC Access connector</strong> הישן יותר הוא קבוצה מנוהלת של VMs עם מגבלת throughput משלה, והיא מחויבת גם כשהיא בטלה. Google ממליצה על Direct VPC לעבודה חדשה. כל instance לוקח IPs מה-subnet, אז קבע לו גודל לפי <code>max-instances</code> עם מרווח. עם <code>--vpc-egress=all-traffic</code> גם התעבורה לאינטרנט עוברת דרך ה-VPC שלך, ו-Cloud NAT נותן לה IP קבוע.</p>
<p><strong>Secrets</strong> מגיעים מ-Secret Manager ולא ממשתני סביבה גלויים, והדרך שבה מחברים אותם קובעת איך הם משתנים. כמשתנה סביבה, הערך נקרא כשה-instance עולה. לכן קבע גרסה (<code>db-pass:3</code>) וצור revision חדש כדי לעשות rotation. כ-<strong>volume</strong>, קריאה של הקובץ מחזירה את הערך הנוכחי, ולכן <code>latest</code> עובד ולא צריך deploy.</p>
<p>מצד ה-<strong>supply chain</strong>, עשה deploy לפי digest, שמור images ב-Artifact Registry, ואכוף Binary Authorization אם רק images חתומים רשאים לרוץ.</p>
<p>הדלת סגורה. עכשיו, המבצע.</p>`
      )
    },
    {
      h: t("The sale, the database and the bill", "המבצע, ה-database והחשבון"),
      body: t(
`<p>Cloud Run adds instances when the requests in flight get close to the <code>concurrency</code> limit, or when CPU stays high. It removes an instance after at most 15 idle minutes, and it can reach 1,000 quickly if the quota allows. The database can't grow like that. With 50 instances and a pool of 10 connections in each, you ask for 500 connections. That's how the sale took it down. Set <code>max-instances</code> to what the database can take, and look at managed pooling in <a href="#/lesson/gcp-cloud-sql">Cloud SQL in Depth</a>.</p>
<p>For <strong>health</strong>, new services get a TCP startup probe by default. If your app opens its port before it's ready, use an HTTP startup probe, and add a liveness probe that restarts an instance that is stuck. When an instance is removed, it gets <code>SIGTERM</code> and 10 seconds to finish.</p>
<p>A service is regional, and Google spreads its instances across zones for you. To survive a region, deploy the same service in 2+ regions behind a global external Application Load Balancer with serverless NEGs. A bad deploy is easier, because one command moves the traffic back: <code>update-traffic --to-revisions api-00041-abc=100</code>.</p>
<p><strong>The price</strong> in a Tier 1 region, request-based, as of 2026, is $0.000024 per vCPU-second and $0.0000025 per GiB-second while serving, and $0.40 per million requests, after the free tier above. Idle min instances cost much less. Instance-based billing has no fee per request and its own free tier (240,000 vCPU-s, 450,000 GiB-s).</p>
<p>Let's calculate our API: 1 vCPU and 512 MiB, 3 million requests a month of 200 ms each, about 10 of them at the same time on an instance. The billed time is 3M × 0.2 s / 10 = 60,000 s. That gives 60,000 vCPU-s and 30,000 GiB-s, all inside the free tier, and only the requests above 2 million cost money, about $0.40. With concurrency 1 the same traffic is 600,000 vCPU-s, about $10 a month after the free tier, and 10× the instances. The money is small here. The number of instances is what hurts the database.</p>
<p>Surprises on the bill usually come from min instances with instance-based billing in many services and regions, from a retry storm without <code>max-instances</code>, from source deploys that fill Artifact Registry, from request logs at high RPS, and from egress to the internet.</p>
<p><strong>Alert on</strong> the 5xx rate (<code>request_count</code> by <code>response_code_class</code>), on p95 and p99 of <code>request_latencies</code>, on <code>instance_count</code> near the maximum, on container CPU and memory (restarts after OOM), and on startup latency after deploys. Instance count and startup latency would have shown both of our incidents early.</p>`,
`<p>Cloud Run מוסיף instances כשהבקשות בטיפול מתקרבות למגבלת ה-<code>concurrency</code>, או כשה-CPU נשאר גבוה. הוא מוריד instance אחרי 15 דקות סרק לכל היותר, והוא יכול להגיע ל-1,000 מהר אם ה-quota מאפשר. ה-database לא יכול לגדול ככה. עם 50 instances ו-pool של 10 חיבורים בכל אחד, אתה מבקש 500 חיבורים. ככה המבצע הפיל אותו. קבע את <code>max-instances</code> לפי מה שה-database יכול לקבל, וקרא על pooling מנוהל בשיעור <a href="#/lesson/gcp-cloud-sql">Cloud SQL לעומק</a>.</p>
<p>מצד ה-<strong>health</strong>, services חדשים מקבלים TCP startup probe כברירת מחדל. אם האפליקציה שלך פותחת את ה-port לפני שהיא מוכנה, השתמש ב-HTTP startup probe, והוסף liveness probe שמפעיל מחדש instance שנתקע. כש-instance יורד, הוא מקבל <code>SIGTERM</code> ו-10 שניות לסיים.</p>
<p>Service הוא אזורי, ו-Google מפזרת את ה-instances שלו בין zones בשבילך. כדי לשרוד נפילה של region, עשה deploy לאותו service בשני regions או יותר, מאחורי global external Application Load Balancer עם serverless NEGs. עם deploy גרוע קל יותר, כי פקודה אחת מחזירה את ה-traffic: <code>update-traffic --to-revisions api-00041-abc=100</code>.</p>
<p><strong>המחיר</strong> ב-region מסוג Tier 1, ב-request-based, נכון ל-2026, הוא $0.000024 לכל vCPU-second ו-$0.0000025 לכל GiB-second בזמן טיפול בבקשות, ועוד $0.40 למיליון בקשות, אחרי ה-free tier שלמעלה. Min instances בטלים עולים הרבה פחות. ל-instance-based אין תשלום לבקשה, ויש free tier משלו (240,000 vCPU-s ועוד 450,000 GiB-s).</p>
<p>בוא נחשב את ה-API שלנו: vCPU אחד ו-512 MiB, 3 מיליון בקשות בחודש של 200 ms כל אחת, ובערך 10 מהן בו-זמנית על instance. הזמן המחויב הוא 3 מיליון כפול 0.2 שניות, חלקי 10, כלומר 60,000 שניות. אלה 60,000 vCPU-s ועוד 30,000 GiB-s, הכול בתוך ה-free tier, ורק הבקשות מעל 2 מיליון עולות כסף, בערך $0.40. עם concurrency של 1 אותו traffic הוא 600,000 vCPU-s, בערך $10 בחודש אחרי ה-free tier, ופי 10 instances. הכסף כאן קטן. מה שפוגע ב-database הוא מספר ה-instances.</p>
<p>הפתעות בחשבון מגיעות בדרך כלל מ-min instances עם instance-based billing בהרבה services ו-regions, מסערת retries בלי <code>max-instances</code>, מ-deploys מקוד מקור שממלאים את Artifact Registry, מלוגים של בקשות ב-RPS גבוה, ומ-egress לאינטרנט.</p>
<p><strong>הגדר התראות</strong> על שיעור 5xx (<code>request_count</code> לפי <code>response_code_class</code>), על p95 וגם p99 של <code>request_latencies</code>, על <code>instance_count</code> שמתקרב למקסימום, על CPU וזיכרון של הקונטיינר (restarts אחרי OOM), ועל startup latency אחרי deploys. המדדים של מספר ה-instances ושל זמן העלייה היו מראים את שתי התקלות שלנו מוקדם.</p>`
      )
    },
    {
      h: t("The same service on AWS and Azure", "אותו service ב-AWS וב-Azure"),
      body: t(
`<p>If your team works on several clouds, use this table to find the nearest neighbour of each feature:</p>
<table>
<tr><th>Cloud Run feature</th><th>AWS</th><th>Azure</th><th>Key difference</th></tr>
<tr><td>Service</td><td>ECS Express Mode, or ECS on Fargate behind an ALB (App Runner is closed to new customers)</td><td>Container Apps</td><td>Container Apps is the closest (KEDA scaling, revisions, scale to zero); Fargate doesn't scale to zero</td></tr>
<tr><td>Cloud Run functions</td><td>Lambda</td><td>Azure Functions (Flex Consumption)</td><td>Lambda runs one request per execution environment; Cloud Run functions take many</td></tr>
<tr><td>Job</td><td>AWS Batch / ECS RunTask, Lambda for short work</td><td>Container Apps jobs</td><td>Cloud Run jobs give array tasks with an index env var out of the box</td></tr>
<tr><td>Worker pool</td><td>ECS service consuming SQS</td><td>Container Apps with KEDA queue scaler</td><td>Worker pools scale manually or with CREMA</td></tr>
<tr><td>Traffic splitting by revision</td><td>Lambda aliases with weights, CodeDeploy</td><td>Container Apps revision weights and labels</td><td>Cloud Run tags give each revision its own URL</td></tr>
<tr><td>Direct VPC egress</td><td>Lambda / Fargate in VPC subnets (ENIs)</td><td>VNet integration</td><td>Similar idea: the workload gets IPs from your subnet</td></tr>
</table>
<p>Azure Container Apps is the closest overall. On AWS the closest used to be App Runner, and it no longer accepts new customers. AWS points them to ECS Express Mode.</p>
<p><strong>From Lambda</strong>, wrap the handlers in a small HTTP server, or use Cloud Run functions. Then raise the concurrency gradually. Lambda runs one request per environment, so global variables that were safe there may break here. API Gateway becomes a load balancer or the <code>run.app</code> URL. Calculate the database pools again, because there are fewer instances with more requests in each. <strong>From Container Apps</strong>, revisions, traffic weights and scale to zero map almost 1:1, and KEDA scalers become worker pools with CREMA, or Pub/Sub push to a service.</p>
<p>Our two incidents are now easy to explain. The slow morning was a cold start after a night with zero instances, and one min instance with <code>--cpu-boost</code> answers it. The sale multiplied instances by connections until the database gave up, and <code>max-instances</code> is the brake. Remember to choose four values on every new service: min, max, concurrency and the service account.</p>
<p>From here, <a href="#/lesson/rel-deployments">Safe Deployment Strategies</a> goes deeper into canaries, and <a href="#/lesson/gcp-secret-manager-kms">Secret Manager and Cloud KMS</a> into the secrets we attached.</p>`,
`<p>אם הצוות שלך עובד על כמה עננים, הטבלה הזאת עוזרת למצוא את השכן הקרוב של כל יכולת:</p>
<table>
<tr><th>יכולת ב-Cloud Run</th><th>AWS</th><th>Azure</th><th>ההבדל המרכזי</th></tr>
<tr><td>Service</td><td>ECS Express Mode, או ECS על Fargate מאחורי ALB (App Runner סגור ללקוחות חדשים)</td><td>Container Apps</td><td>Container Apps הכי קרוב (scaling עם KEDA, revisions, scale to zero); Fargate לא יורד לאפס</td></tr>
<tr><td>Cloud Run functions</td><td>Lambda</td><td>Azure Functions (Flex Consumption)</td><td>Lambda מריץ בקשה אחת ל-execution environment; Cloud Run functions מקבלות הרבה</td></tr>
<tr><td>Job</td><td>AWS Batch או ECS RunTask, ו-Lambda לעבודה קצרה</td><td>Container Apps jobs</td><td>Cloud Run jobs נותנים array tasks עם env var של אינדקס מהקופסה</td></tr>
<tr><td>Worker pool</td><td>ECS service שצורך מ-SQS</td><td>Container Apps עם KEDA queue scaler</td><td>Worker pools עושים scale ידני או עם CREMA</td></tr>
<tr><td>פיצול traffic לפי revision</td><td>Lambda aliases עם משקלים, CodeDeploy</td><td>משקלים ו-labels של revisions ב-Container Apps</td><td>ב-Cloud Run כל tag נותן ל-revision URL משלו</td></tr>
<tr><td>Direct VPC egress</td><td>Lambda או Fargate בתוך subnets של VPC (ENIs)</td><td>VNet integration</td><td>אותו רעיון: ה-workload מקבל IPs מה-subnet שלך</td></tr>
</table>
<p>בסך הכול, Azure Container Apps הוא הקרוב ביותר. ב-AWS הכי קרוב היה App Runner, אבל הוא כבר לא מקבל לקוחות חדשים. AWS מפנה אותם ל-ECS Express Mode.</p>
<p><strong>מ-Lambda</strong>, עטוף את ה-handlers בשרת HTTP קטן, או השתמש ב-Cloud Run functions. אחר כך העלה את ה-concurrency בהדרגה. Lambda מריץ בקשה אחת לכל סביבה, ולכן משתנים גלובליים שהיו בטוחים שם עלולים להישבר כאן. API Gateway הופך ל-load balancer או ל-URL של <code>run.app</code>. חשב מחדש את ה-pools של ה-database, כי יש פחות instances ויותר בקשות בכל אחד. <strong>מ-Container Apps</strong>, revisions, משקלי traffic ו-scale to zero עוברים כמעט אחד לאחד (1:1), ו-KEDA scalers הופכים ל-worker pools עם CREMA, או ל-Pub/Sub push אל service.</p>
<p>עכשיו קל להסביר את שתי התקלות שלנו. הבוקר האיטי היה cold start אחרי לילה עם אפס instances, ו-min instance אחד עם <code>--cpu-boost</code> פותר אותו. המבצע הכפיל instances בחיבורים עד שה-database נכנע, ו-<code>max-instances</code> הוא הבלם. זכור לבחור ארבעה ערכים בכל service חדש: min, max, concurrency וה-service account.</p>
<p>מכאן, השיעור על <a href="#/lesson/rel-deployments">אסטרטגיות deploy בטוחות</a> מעמיק ב-canaries, והשיעור על <a href="#/lesson/gcp-secret-manager-kms">Secret Manager ו-Cloud KMS</a> ב-secrets שחיברנו.</p>`
      )
    }
  ],
  diagram:
`client --HTTPS--> [GFE / optional external ALB + Cloud Armor]
                      |  ingress check, then IAM run.invoker check
                      v
              service "api"  traffic: rev-41 90% | rev-42 (tag canary) 10%
                      |
        +-------------+-------------+
     instance 1    instance 2    instance N      (each: up to 'concurrency' requests)
        |  identity: api-sa  (tokens from metadata server, no JSON keys)
        |  secrets: env var pinned v3 | volume /secrets/api-key = latest
        +--> Direct VPC egress --> subnet --> Cloud SQL private IP / Memorystore

job "migrate"   --> tasks 0..N-1 run to completion (CLOUD_RUN_TASK_INDEX)
worker pool     --> pulls from Pub/Sub / Kafka, no URL, manual or CREMA scaling`,
  handsOn: [
    { cmd: "gcloud run services describe api --region europe-west1 --format yaml", what: t("Read the live config: concurrency, timeout, service account, ingress, VPC egress, secrets and the traffic split.", "קורא את ההגדרות החיות: concurrency, timeout, service account, ingress, VPC egress, secrets ופיצול ה-traffic.") },
    { cmd: "gcloud run deploy api --image <image> --region europe-west1 --no-traffic --tag canary", what: t("Ship a canary revision with its own URL and 0% of production traffic, then curl the tag URL.", "מוציא revision של canary עם URL משלו ו-0% מה-traffic של פרודקשן, ואז עושה curl ל-URL של ה-tag.") },
    { cmd: "gcloud run services update-traffic api --region europe-west1 --to-tags canary=10", what: t("Shift 10% of traffic to the canary; watch 5xx and latency before going further.", "מעביר 10% מה-traffic ל-canary; עוקב אחרי 5xx ו-latency לפני שממשיכים.") },
    { cmd: "gcloud run services get-iam-policy api --region europe-west1", what: t("Check who holds roles/run.invoker. allUsers means the service is public.", "בודק למי יש roles/run.invoker. אם allUsers מופיע, ה-service ציבורי.") },
    { cmd: "gcloud run jobs execute migrate --region europe-west1 --wait", what: t("Run a migration job to completion and get its exit status in CI.", "מריץ job של מיגרציה עד הסוף ומקבל את סטטוס היציאה שלו ב-CI.") }
  ],
  mnemonic: t(
    "Revision, Tag, Concurrency, Billing: RTCB. Every deploy is a revision, every canary a tag, 80 by default up to 1,000, and CPU only during requests unless you pay for the whole instance.",
    "ארבע מילים: Revision, Tag, Concurrency, Billing. כל deploy הוא revision, כל canary הוא tag, 80 כברירת מחדל ועד 1,000, ו-CPU רק בזמן בקשות אלא אם אתה משלם על כל ה-instance."
  ),
  pitfalls: [
    t("Background work after the response on request-based billing: CPU is throttled to near zero, so telemetry exports and async jobs stall or get lost. Use instance-based billing, Cloud Tasks or a job.", "עבודת רקע אחרי התשובה ב-request-based billing: ה-CPU מוגבל כמעט לאפס, אז ייצוא telemetry ועבודות async נתקעים או הולכים לאיבוד. משתמשים ב-instance-based billing, ב-Cloud Tasks או ב-job."),
    t("No max-instances: a traffic spike or retry storm scales to hundreds of instances and exhausts Cloud SQL connections, turning a small incident into an outage.", "בלי max-instances: קפיצת traffic או סערת retries עושה scale למאות instances ומרוקנת את החיבורים של Cloud SQL, וכך תקלה קטנה הופכת ל-outage."),
    t("Running as the Compute Engine default service account: every service quietly gets project Editor.", "לרוץ עם ה-default service account של Compute Engine: כל service מקבל בשקט Editor על כל ה-project."),
    t("Secrets as env vars with version latest: rotation never reaches running instances until the next revision, and instances started at different times may hold different values.", "Secrets כ-env vars עם הגרסה latest: ה-rotation לא מגיע ל-instances שכבר רצים עד ה-revision הבא, ו-instances שעלו בזמנים שונים יכולים להחזיק ערכים שונים.")
  ],
  interview: [
    { q: t("Your Cloud Run API has p99 spikes of 4 seconds every morning. How do you investigate and fix it?", "ל-API שלך ב-Cloud Run יש קפיצות p99 של 4 שניות כל בוקר. איך תחקור ותתקן?"),
      a: t("Classic cold start after scale to zero overnight. Confirm with the startup latency metric and instance_count dropping to 0. Fixes: min-instances 1-2 (accept the idle cost), --cpu-boost, a smaller image and lazy initialization of heavy clients, a startup probe so traffic only arrives when the app is ready, and maybe higher concurrency so fewer instances are needed. If it's the database, warm the connection pool at startup.", "זה cold start קלאסי אחרי scale to zero בלילה. מאמתים עם המטריקה של startup latency ועם instance_count שיורד ל-0. התיקונים: min-instances של 1-2 (ומקבלים את עלות ה-idle), --cpu-boost, image קטן יותר ואתחול עצל של clients כבדים, startup probe כדי שה-traffic יגיע רק כשהאפליקציה מוכנה, ואולי concurrency גבוה יותר כדי שיידרשו פחות instances. אם הבעיה ב-DB, מחממים את ה-connection pool בעלייה.") },
    { q: t("How do you make a Cloud Run service reachable only through your load balancer with Cloud Armor, and only by your own services?", "איך תגרום ל-service ב-Cloud Run להיות נגיש רק דרך ה-load balancer שלך עם Cloud Armor, ורק ל-services שלך?"),
      a: t("Two independent controls. Network: ingress internal-and-cloud-load-balancing, with a serverless NEG behind an external Application Load Balancer that has a Cloud Armor policy; the run.app URL is then blocked from the internet. Identity: --no-allow-unauthenticated and roles/run.invoker only for the calling service accounts, which send Google-signed ID tokens. Add IAP if end users need access.", "שני מנגנונים בלתי תלויים. ברשת: ingress של internal-and-cloud-load-balancing, עם serverless NEG מאחורי external Application Load Balancer שיש לו policy של Cloud Armor; ה-URL של run.app חסום אז מהאינטרנט. בזהות: --no-allow-unauthenticated ו-roles/run.invoker רק ל-service accounts שקוראים, והם שולחים ID tokens חתומים של Google. אם משתמשי קצה צריכים גישה, מוסיפים IAP.") },
    { q: t("When would you choose a Cloud Run job or worker pool instead of a service?", "מתי תבחר ב-job או ב-worker pool של Cloud Run במקום service?"),
      a: t("A job when work has a start and an end: migrations, batch exports, array processing over files, with retries per task and up to 7 days per task. A worker pool when a process must run continuously and pull work (Kafka consumer, Pub/Sub pull) with no HTTP endpoint; you scale it manually or with CREMA on lag. A service is for request-driven traffic, including Pub/Sub push.", "Job כשלעבודה יש התחלה וסוף: מיגרציות, ייצוא batch, עיבוד array של קבצים, עם retries לכל task ועד 7 ימים ל-task. Worker pool כשתהליך חייב לרוץ כל הזמן ולמשוך עבודה (צרכן של Kafka, Pub/Sub pull) בלי endpoint של HTTP; עושים לו scale ידני או עם CREMA לפי lag. Service מיועד ל-traffic שמונע מבקשות, כולל Pub/Sub push.") }
  ],
  quiz: [
    { q: t("What is the maximum concurrency per Cloud Run instance, and the console default?", "מה ה-concurrency המקסימלי ל-instance ב-Cloud Run, ומה ברירת המחדל ב-console?"),
      options: [t("1 and 1, like Lambda", "1 ו-1, כמו Lambda"), t("250 and 50", "250 ו-50"), t("1,000 and 80", "1,000 ו-80"), t("Unlimited and 100", "ללא הגבלה ו-100")],
      answer: 2,
      explain: t("Up to 1,000 per instance; 80 by default in the console (80 × vCPU when created via gcloud or Terraform).", "עד 1,000 ל-instance; 80 כברירת מחדל ב-console (80 כפול vCPU כשיוצרים דרך gcloud או Terraform).") },
    { q: t("Your service flushes OpenTelemetry spans in a background thread after responding, and spans go missing. Why?", "ה-service שלך שולח spans של OpenTelemetry ב-thread ברקע אחרי התשובה, ו-spans נעלמים. למה?"),
      options: [t("Request-based billing throttles CPU outside requests", "ב-request-based billing ה-CPU מוגבל מחוץ לבקשות"), t("Cloud Run blocks outbound traffic by default", "Cloud Run חוסם traffic יוצא כברירת מחדל"), t("Concurrency is set too high", "ה-concurrency גבוה מדי"), t("Spans need a VPC connector", "Spans צריכים VPC connector")],
      answer: 0,
      explain: t("With request-based billing, CPU is allocated only while requests are in flight. Use instance-based billing (--no-cpu-throttling) or flush before returning.", "ב-request-based billing מקבלים CPU רק כשיש בקשות בטיפול. עוברים ל-instance-based billing (--no-cpu-throttling) או שולחים את ה-spans לפני שמחזירים תשובה.") },
    { q: t("You need private egress from Cloud Run to a Cloud SQL private IP without paying for idle VMs. What do you use?", "אתה צריך egress פרטי מ-Cloud Run ל-IP פרטי של Cloud SQL בלי לשלם על VMs ב-idle. במה תשתמש?"),
      options: [t("Serverless VPC Access connector", "Serverless VPC Access connector"), t("Cloud NAT only", "רק Cloud NAT"), t("A public IP with authorized networks", "IP ציבורי עם authorized networks"), t("Direct VPC egress", "Direct VPC egress")],
      answer: 3,
      explain: t("Direct VPC egress gives instances IPs on your subnet with no connector VMs; the connector is a VM group billed even when idle.", "Direct VPC egress נותן ל-instances כתובות IP ב-subnet שלך בלי VMs של connector; ה-connector הוא קבוצת VMs שמחויבת גם כשהיא idle.") },
    { q: t("How do you test a new revision in production with zero user traffic?", "איך בודקים revision חדש בפרודקשן בלי שום traffic של משתמשים?"),
      options: [t("Deploy to a second project", "לעשות deploy ל-project שני"), t("Deploy with --no-traffic --tag canary and call the tag URL", "לעשות deploy עם --no-traffic --tag canary ולקרוא ל-URL של ה-tag"), t("Set min-instances to 0", "להגדיר min-instances ל-0"), t("Use a Cloud Run job", "להשתמש ב-Cloud Run job")],
      answer: 1,
      explain: t("A tagged revision gets its own URL and receives traffic only from that URL until you shift a percentage to it.", "Revision עם tag מקבל URL משלו ומקבל traffic רק דרכו, עד שמעבירים אליו אחוז מה-traffic.") }
  ],
  related: ["cloud-serverless", "faas-vs-container-serverless", "compute-vm-vs-k8s-vs-serverless", "gcp-secret-manager-kms", "gcp-cloud-sql", "rel-deployments", "k8s-probes", "staff-zero-trust-secrets"]
});

/* ---------------------------------------------------------------------- */
INFRA.lessons.push({
  id: "gcp-secret-manager-kms",
  track: "gcp",
  order: 8,
  icon: "🔑",
  level: 3,
  minutes: 18,
  title: t("Secret Manager and Cloud KMS: Secrets, Keys, Envelope Encryption, No JSON Keys", "Secret Manager ו-Cloud KMS: סודות, מפתחות, envelope encryption ובלי JSON keys"),
  tldr: t(
    "Secret Manager stores small secrets (up to 64 KiB) as immutable versions you enable, disable or destroy, with IAM per secret and a replication policy; it sends rotation reminders to Pub/Sub but never rotates anything itself. Cloud KMS holds keys that never leave it, organized as key ring, key and key versions, in software, HSM or external protection; you encrypt data with local data keys and wrap them with KMS (envelope encryption). Destroying a key version waits 30 days by default. Workloads authenticate with attached service accounts and Workload Identity Federation, never with downloaded JSON keys.",
    "Secret Manager שומר סודות קטנים (עד 64 KiB) כגרסאות בלתי ניתנות לשינוי שאפשר להפעיל, לנטרל או להשמיד, עם IAM לכל secret ו-replication policy; הוא שולח תזכורות rotation ל-Pub/Sub, אבל אף פעם לא מבצע rotation בעצמו. Cloud KMS מחזיק מפתחות שלא יוצאים ממנו, בהיררכיה של key ring, key ו-key versions, ברמות הגנה software, HSM או external; מצפינים את המידע עם data keys מקומיים ועוטפים אותם ב-KMS (envelope encryption). השמדה של key version מחכה 30 יום כברירת מחדל. Workloads מזדהים עם service accounts מוצמדים ו-Workload Identity Federation, אף פעם לא עם JSON keys שהורדו."
  ),
  intro: t(
`<p>A security scan finds a file called <code>deployer-key.json</code> in an old branch of your repository. It's a service-account key, it was created two years ago "just for CI", and it still works. While you're deleting it, the reviewer asks two more questions: where does the application keep its database password, and who can decrypt the customers' files?</p>
<p>Three questions, and Google Cloud has a different tool for each. In this lesson we'll put the password in Secret Manager, encrypt the files with a key from Cloud KMS that nobody can copy, and let CI log in with no key at all. By the end you'll know which tool answers which question, and which actions can't be undone.</p>`,
`<p>סריקת אבטחה מוצאת קובץ בשם <code>deployer-key.json</code> ב-branch ישן של ה-repository שלך. זה key של service account, הוא נוצר לפני שנתיים "רק בשביל ה-CI", והוא עדיין עובד. בזמן שאתה מוחק אותו, מי שעושה את הביקורת שואל עוד שתי שאלות: איפה האפליקציה שומרת את הסיסמה ל-database, ומי יכול לפענח את הקבצים של הלקוחות?</p>
<p>שלוש שאלות, ול-Google Cloud יש כלי אחר לכל אחת. בשיעור הזה נשים את הסיסמה ב-Secret Manager, נצפין את הקבצים עם מפתח מ-Cloud KMS שאף אחד לא יכול להעתיק, וניתן ל-CI להתחבר בלי שום key. בסוף תדע איזה כלי עונה על איזו שאלה, ואילו פעולות אי אפשר לבטל.</p>`
  ),
  analogy: t(
    "Secret Manager is a bank's safe-deposit room: each box (secret) holds labeled envelopes (versions), and the access list on each box says who may open it. The bank will remind you by mail to change the contents every 30 days, but it won't do it for you. Cloud KMS is the bank's vault master key: it never leaves the vault. You bring a small sealed envelope (a data key) and the vault stamps it locked or unlocked; your actual documents are locked with that small key in your own office.",
    "Secret Manager הוא חדר הכספות של בנק: בכל כספת (secret) יש מעטפות עם תוויות (versions), ורשימת ההרשאות על כל כספת קובעת מי רשאי לפתוח אותה. הבנק ישלח לך תזכורת במייל להחליף את התוכן כל 30 יום, אבל הוא לא יחליף אותו בשבילך. Cloud KMS הוא המפתח הראשי של הכספת: הוא אף פעם לא יוצא ממנה. אתה מביא מעטפה קטנה סגורה (data key), והכספת נועלת או פותחת אותה; המסמכים עצמם ננעלים עם המפתח הקטן הזה, אצלך במשרד."
  ),
  sections: [
    {
      h: t("Do you need the value, or only the operation?", "אתה צריך את הערך, או רק את הפעולה?"),
      body: t(
`<p>The two services sound alike, and one question separates them. Does the application need the secret itself, or does it need something done with a key that it should never see? A database password has to be sent to the database, so the application needs the value. An encryption key only has to encrypt. See what each service gives back:</p>
<table>
<tr><th>Service</th><th>Stores</th><th>You get back</th><th>Use for</th></tr>
<tr><td><strong>Secret Manager</strong></td><td>Opaque bytes up to 64 KiB per version</td><td>The secret itself</td><td>DB passwords, API tokens, TLS private keys, webhook secrets</td></tr>
<tr><td><strong>Cloud KMS</strong></td><td>Cryptographic keys that never leave the service</td><td>Ciphertext, signatures, MACs. Never the key</td><td>Envelope encryption, CMEK for Google services, signing (JWT, artifacts)</td></tr>
<tr><td><strong>Parameter Manager</strong></td><td>Config up to 1 MiB, can reference secrets</td><td>Rendered config</td><td>Non-secret configuration and feature settings</td></tr>
</table>
<p>So the password goes to <strong>Secret Manager</strong>, and the key for the files stays in <strong>KMS</strong>.</p>
<p>Two mistakes come from mixing them. Secret Manager isn't for large files: encrypt a file in Cloud Storage with a key that KMS protects. And a value encrypted with KMS inside a configuration file isn't a secret store, because you lose versions, permissions per secret and an audit log by name.</p>
<p>Sometimes neither is right. For database credentials that are created on demand and live for minutes, use Vault, or better, IAM database authentication (see <a href="#/lesson/gcp-cloud-sql">Cloud SQL in Depth</a>). For public TLS certificates there's Certificate Manager. The wider picture, with Vault, the three clouds and secrets in Kubernetes, is in <a href="#/lesson/cloud-secrets-management">Secrets Management</a>.</p>
<p>Let's start with the password.</p>`,
`<p>שני השירותים נשמעים דומים, ושאלה אחת מפרידה ביניהם. האם האפליקציה צריכה את הסוד עצמו, או שהיא צריכה שמשהו ייעשה עם מפתח שאסור לה לראות? סיסמה ל-database צריך לשלוח ל-database, ולכן האפליקציה צריכה את הערך. מפתח הצפנה צריך רק להצפין. ראה מה כל שירות מחזיר:</p>
<table>
<tr><th>שירות</th><th>מה הוא שומר</th><th>מה אתה מקבל בחזרה</th><th>למה משתמשים בו</th></tr>
<tr><td><strong>Secret Manager</strong></td><td>Bytes אטומים, עד 64 KiB לגרסה</td><td>את הסוד עצמו</td><td>סיסמאות DB, טוקנים של API, מפתחות TLS פרטיים, secrets של webhooks</td></tr>
<tr><td><strong>Cloud KMS</strong></td><td>מפתחות קריפטוגרפיים שלא יוצאים מהשירות</td><td>Ciphertext, חתימות, MACs. אף פעם לא את המפתח</td><td>Envelope encryption, CMEK לשירותי Google, חתימות (JWT, artifacts)</td></tr>
<tr><td><strong>Parameter Manager</strong></td><td>קונפיגורציה עד 1 MiB, שיכולה להפנות ל-secrets</td><td>קונפיגורציה מרונדרת</td><td>הגדרות שאינן סודיות ו-feature settings</td></tr>
</table>
<p>אז הסיסמה הולכת ל-<strong>Secret Manager</strong>, והמפתח של הקבצים נשאר ב-<strong>KMS</strong>.</p>
<p>שתי טעויות נולדות מבלבול ביניהם. Secret Manager הוא לא לקבצים גדולים: את הקובץ מצפינים ב-Cloud Storage עם מפתח ש-KMS מגן עליו. וערך שהוצפן עם KMS בתוך קובץ קונפיגורציה הוא לא מאגר סודות, כי מאבדים גרסאות, הרשאות לכל secret ו-audit log לפי שם.</p>
<p>לפעמים אף אחד מהם לא מתאים. ל-credentials של database שנוצרים לפי דרישה וחיים דקות, השתמש ב-Vault, או עדיף, ב-IAM database authentication (ראה <a href="#/lesson/gcp-cloud-sql">Cloud SQL לעומק</a>). לתעודות TLS ציבוריות יש את Certificate Manager. התמונה הרחבה, עם Vault, שלושת העננים וסודות ב-Kubernetes, נמצאת בשיעור על <a href="#/lesson/cloud-secrets-management">ניהול סודות</a>.</p>
<p>נתחיל מהסיסמה.</p>`
      )
    },
    {
      h: t("Secret Manager: versions you can switch off", "Secret Manager: גרסאות שאפשר לכבות"),
      body: t(
`<p>A <strong>secret</strong> is a name with settings around it: replication, labels, annotations, rotation, expiration, CMEK and an IAM policy. The value itself is in a <strong>version</strong>, numbered 1, 2, 3… and never edited. To change a password, you add a version. <code>latest</code> always points to the newest <em>enabled</em> one, and you can create aliases of your own, such as <code>prod</code> or <code>previous</code>.</p>
<p>Each version is in one of three states. <em>Enabled</em> can be read. <em>Disabled</em> can't, but you can switch it on again. <em>Destroyed</em> has lost its value forever, and only the number remains. This gives a safe order for every rotation: add v4 → move the readers → disable v3 → wait → destroy v3. The disabled step answers "is anyone still using this?" while you can still go back.</p>
<p>When you create a secret, you also choose its <strong>replication policy</strong>. <em>Automatic</em> lets Google pick the locations and is billed as one. <em>User-managed</em> uses the regions that you list and is billed for each, which you need when a rule says where data must stay. <strong>Regional secrets</strong> are a separate option with their own regional endpoint. The secret lives and is read in exactly one region, and accepts many more writes per second.</p>
<p>The word <strong>rotation</strong> misleads many teams here. Secret Manager doesn't change your password. You set a <code>rotation_period</code> (1 hour or more), a <code>next_rotation_time</code> and Pub/Sub topics, and when the time comes it publishes a <code>SECRET_ROTATE</code> message. <em>Your</em> code, for example a Cloud Run function, has to create the new password in the database, add a version and retire the old one. If nobody listens to the topic, nothing happens.</p>
<p>For temporary credentials there's <strong>expiration</strong>: <code>--ttl</code> or <code>--expire-time</code> deletes the whole secret automatically.</p>
<p>In the limits and prices, note what counts as an active version:</p>
<table>
<tr><th>Secret Manager limit or price (as of 2026)</th><th>Value</th></tr>
<tr><td>Payload per version</td><td>64 KiB</td></tr>
<tr><td>Access requests</td><td>90,000 per minute per project</td></tr>
<tr><td>Read (metadata) / write requests</td><td>600 per minute per project each</td></tr>
<tr><td>Add version / update, global secret</td><td>2 per second per secret (soft); regional: 80 per second</td></tr>
<tr><td>Active version</td><td>$0.06 per version per location per month (enabled <em>and</em> disabled count)</td></tr>
<tr><td>Access operations</td><td>$0.03 per 10,000</td></tr>
<tr><td>Rotation notifications</td><td>$0.05 each</td></tr>
<tr><td>Free tier per billing account</td><td>6 active versions, 10,000 accesses, 3 rotation notifications a month</td></tr>
</table>
<p>A disabled version still costs money, so finish the rotation and destroy it. That covers the password. The files need the other service.</p>`,
`<p><strong>Secret</strong> הוא שם עם הגדרות סביבו: replication, labels, annotations, rotation, expiration, CMEK ו-IAM policy. הערך עצמו נמצא ב-<strong>version</strong>, גרסה עם מספר (1, 2, 3 וכן הלאה) שאף פעם לא עורכים. כדי להחליף סיסמה, מוסיפים גרסה. <code>latest</code> מצביע תמיד על הגרסה החדשה ביותר שהיא <em>enabled</em>, ואפשר ליצור aliases משלך, כמו <code>prod</code> או <code>previous</code>.</p>
<p>כל גרסה נמצאת באחד משלושה מצבים. <em>Enabled</em> אפשר לקרוא. <em>Disabled</em> אי אפשר, אבל אפשר להדליק אותה שוב. <em>Destroyed</em> איבדה את הערך לתמיד, ורק המספר נשאר. מכאן יוצא סדר בטוח לכל rotation: מוסיפים את v4 ← מעבירים את הקוראים ← מכבים את v3 ← מחכים ← משמידים את v3. שלב הכיבוי עונה על השאלה "מישהו עוד משתמש בזה?" כשעדיין אפשר לחזור.</p>
<p>כשיוצרים secret בוחרים גם <strong>replication policy</strong>. במצב <em>automatic</em> Google בוחרת את המיקומים, והחיוב הוא כמו על מיקום אחד. במצב <em>user-managed</em> אתה רושם את ה-regions ומשלם על כל אחד, וזה נחוץ כשיש כלל שקובע איפה המידע חייב להישאר. <strong>Regional secrets</strong> הם אפשרות נפרדת, עם endpoint אזורי משלהם. ה-secret חי ונקרא ב-region אחד בלבד, ומקבל הרבה יותר כתיבות בשנייה.</p>
<p>המילה <strong>rotation</strong> מטעה כאן הרבה צוותים. Secret Manager לא מחליף את הסיסמה שלך. אתה מגדיר <code>rotation_period</code> (שעה לפחות), <code>next_rotation_time</code> ו-topics של Pub/Sub, וכשהזמן מגיע הוא מפרסם הודעת <code>SECRET_ROTATE</code>. הקוד <em>שלך</em>, למשל Cloud Run function, צריך ליצור את הסיסמה החדשה ב-database, להוסיף גרסה ולהוציא את הישנה משימוש. אם אף אחד לא מאזין ל-topic, לא קורה כלום.</p>
<p>ל-credentials זמניים יש <strong>expiration</strong>: <code>--ttl</code> או <code>--expire-time</code> מוחקים את כל ה-secret אוטומטית.</p>
<p>במגבלות ובמחירים, שים לב מה נחשב גרסה פעילה:</p>
<table>
<tr><th>מגבלה או מחיר ב-Secret Manager (נכון ל-2026)</th><th>ערך</th></tr>
<tr><td>Payload לגרסה</td><td>64 KiB</td></tr>
<tr><td>בקשות access</td><td>90,000 בדקה לכל project</td></tr>
<tr><td>בקשות קריאת metadata וכתיבה</td><td>600 בדקה לכל project, לכל סוג</td></tr>
<tr><td>הוספת גרסה או עדכון, secret גלובלי</td><td>2 בשנייה לכל secret (soft); אזורי: 80 בשנייה</td></tr>
<tr><td>גרסה פעילה</td><td>$0.06 לגרסה לכל מיקום בחודש (גם enabled וגם disabled נספרות)</td></tr>
<tr><td>פעולות access</td><td>$0.03 ל-10,000</td></tr>
<tr><td>התראות rotation</td><td>$0.05 לכל אחת</td></tr>
<tr><td>Free tier לכל billing account</td><td>6 גרסאות פעילות, 10,000 פעולות access ו-3 התראות rotation בחודש</td></tr>
</table>
<p>גם גרסה ב-disabled עולה כסף, אז סיים את ה-rotation והשמד אותה. זה פותר את הסיסמה. הקבצים צריכים את השירות השני.</p>`
      )
    },
    {
      h: t("Cloud KMS: a key that never leaves", "Cloud KMS: מפתח שאף פעם לא יוצא"),
      body: t(
`<p>KMS arranges keys in three levels. A <strong>key ring</strong> is a named group in one <em>location</em>: a region, a multi-region or <code>global</code>. The location is fixed forever, and for CMEK it must match the place where the data lives. A <strong>key</strong> has a purpose (symmetric encryption, asymmetric signing or decryption, MAC, raw encryption), a protection level, and possibly a rotation schedule. Its name can never be used again, even after deletion. A <strong>key version</strong> holds the actual key material.</p>
<p>Versions make rotation painless. Encryption uses the <em>primary</em> version, and decryption finds the right version from the ciphertext, so old data stays readable. <code>--rotation-period 90d</code> creates a new primary on schedule, for symmetric keys only. You rotate asymmetric keys by hand. Rotation does <em>not</em> encrypt the old data again.</p>
<p><strong>Destroying</strong> a version is the action to fear. It first waits as <em>scheduled for destruction</em>, for 30 days by default. (You can set the delay when you create the key, and an org policy can enforce a minimum.) During the wait you can restore it. After it the key material is gone, and so is every byte that was encrypted only with it.</p>
<p>How strongly is the key protected? You choose one of these levels, and the price follows:</p>
<table>
<tr><th>Protection level</th><th>Where the key lives</th><th>Price per active version / month (as of 2026)</th></tr>
<tr><td><code>SOFTWARE</code></td><td>Google's KMS, FIPS 140-3 Level 1</td><td>$0.06</td></tr>
<tr><td><code>HSM</code> (Cloud HSM)</td><td>Google-run multi-tenant HSMs, FIPS 140-2 Level 3</td><td>$1.00 (AES and RSA 2048; EC and larger RSA cost more)</td></tr>
<tr><td><code>EXTERNAL</code> / <code>EXTERNAL_VPC</code> (Cloud EKM)</td><td>Your external key manager, over the internet or VPC</td><td>$3.00 plus the partner's fees</td></tr>
</table>
<p><code>SOFTWARE</code> is enough for most data. Choose the others when a regulation or a customer requires them. On top of that, cryptographic operations cost $0.03 per 10,000 (some HSM asymmetric ones cost more), while rotation and admin operations are free. The default quotas are 60,000 crypto requests per minute per project, and per region 500 per second for HSM symmetric operations and 50 per second for HSM asymmetric ones.</p>
<p>If every team has to ask for keys, they'll stop asking. <strong>Autokey</strong>, enabled on a folder or a project, solves this. When a developer creates a bucket or a Cloud SQL instance that supports CMEK, an HSM key is created and connected, with the right location and permissions. It's the recommended way to have CMEK everywhere.</p>
<p>Now our files. KMS encrypts at most 64 KiB per call, and each call goes over the network, so you can't send it a video. <strong>Envelope encryption</strong> solves that. For each object you create a random 256-bit key on your side, the <strong>DEK</strong> (data encryption key), and encrypt the data with it locally, using AES-GCM. Then you ask KMS to encrypt only the DEK with your KMS key, the <strong>KEK</strong> (key encryption key), and store the wrapped DEK next to the data. To read the file, KMS opens just the small DEK. Google services do exactly this when you set CMEK, and <a href="#/lesson/crypto-encryption-practice">Encryption in Practice</a> shows the general method.</p>
<p>Let's type all of it.</p>`,
`<p>KMS מסדר מפתחות בשלוש רמות. <strong>Key ring</strong> הוא קבוצה עם שם ב-<em>location</em> אחד: region, multi-region או <code>global</code>. ה-location קבוע לתמיד, ובשביל CMEK הוא חייב להתאים למקום שבו המידע נמצא. ל-<strong>key</strong> יש מטרה (הצפנה סימטרית, חתימה או פענוח אסימטריים, MAC, raw encryption), רמת הגנה, ואולי לוח זמנים ל-rotation. אי אפשר להשתמש שוב בשם שלו, גם אחרי מחיקה. <strong>Key version</strong> מחזיקה את חומר המפתח עצמו.</p>
<p>הגרסאות הופכות את ה-rotation לפשוט. הצפנה משתמשת בגרסת ה-<em>primary</em>, ופענוח מוצא את הגרסה הנכונה לפי ה-ciphertext, ולכן מידע ישן נשאר קריא. <code>--rotation-period 90d</code> יוצר primary חדש לפי לוח זמנים, רק למפתחות סימטריים. מפתחות אסימטריים מחליפים ידנית. ה-rotation <em>לא</em> מצפין מחדש את המידע הישן.</p>
<p><strong>השמדה</strong> של גרסה היא הפעולה שצריך לחשוש ממנה. קודם היא מחכה במצב <em>scheduled for destruction</em>, 30 יום כברירת מחדל. (אפשר לקבוע את ההשהיה כשיוצרים את המפתח, ו-org policy יכול לאכוף מינימום.) בזמן ההמתנה אפשר לשחזר אותה. אחריה חומר המפתח איננו, וגם כל byte שהוצפן רק איתו.</p>
<p>כמה חזק מוגן המפתח? בוחרים אחת מהרמות האלה, והמחיר בהתאם:</p>
<table>
<tr><th>רמת הגנה</th><th>איפה המפתח יושב</th><th>מחיר לגרסה פעילה בחודש (נכון ל-2026)</th></tr>
<tr><td><code>SOFTWARE</code></td><td>ה-KMS של Google, FIPS 140-3 Level 1</td><td>$0.06</td></tr>
<tr><td><code>HSM</code> (Cloud HSM)</td><td>HSMs משותפים ש-Google מפעילים, FIPS 140-2 Level 3</td><td>$1.00 (ל-AES ול-RSA 2048; EC ו-RSA גדול יותר עולים יותר)</td></tr>
<tr><td><code>EXTERNAL</code> / <code>EXTERNAL_VPC</code> (Cloud EKM)</td><td>מנהל המפתחות החיצוני שלך, דרך האינטרנט או VPC</td><td>$3.00 ועוד העמלות של השותף</td></tr>
</table>
<p>הרמה <code>SOFTWARE</code> מספיקה לרוב המידע. בחר באחרות כשרגולציה או לקוח דורשים אותן. מעבר לזה, פעולות קריפטוגרפיות עולות $0.03 לכל 10,000 (חלק מהפעולות האסימטריות ב-HSM יקרות יותר), ואילו rotation ופעולות ניהול הן בחינם. ה-quotas כברירת מחדל הם 60,000 בקשות crypto בדקה לפרויקט, ולכל region 500 בשנייה לפעולות סימטריות ב-HSM ו-50 בשנייה לאסימטריות.</p>
<p>אם כל צוות צריך לבקש מפתחות, הצוותים יפסיקו לבקש. <strong>Autokey</strong>, שמדליקים על folder או על פרויקט, פותר את זה. כשמפתח יוצר bucket או Cloud SQL instance שתומכים ב-CMEK, נוצר ומחובר מפתח HSM, עם ה-location וההרשאות הנכונים. זאת הדרך המומלצת לקבל CMEK בכל מקום.</p>
<p>עכשיו הקבצים שלנו. KMS מצפין עד 64 KiB בכל קריאה, וכל קריאה עוברת ברשת, ולכן אי אפשר לשלוח לו סרטון. <strong>Envelope encryption</strong> פותר את זה. לכל אובייקט יוצרים אצלך מפתח אקראי של 256 ביט, ה-<strong>DEK</strong> (data encryption key), ומצפינים איתו את המידע מקומית, עם AES-GCM. אחר כך מבקשים מ-KMS להצפין רק את ה-DEK עם מפתח ה-KMS שלך, ה-<strong>KEK</strong> (key encryption key), ושומרים את ה-DEK העטוף ליד המידע. כדי לקרוא את הקובץ, KMS פותח רק את ה-DEK הקטן. השירותים של Google עושים בדיוק את זה כשמגדירים CMEK, והשיעור <a href="#/lesson/crypto-encryption-practice">הצפנה בפועל</a> מראה את השיטה הכללית.</p>
<p>בוא נקליד את הכול.</p>`
      )
    },
    {
      h: t("The password and the key, step by step", "הסיסמה והמפתח, צעד אחר צעד"),
      body: t(
`<p>The first half handles the password and the second half the key. In the first, follow the versions: create, add, list, disable:</p>
<pre># Secret Manager
$ printf 'S3cr3t-v1' | gcloud secrets create db-pass --replication-policy automatic --data-file=-
$ printf 'S3cr3t-v2' | gcloud secrets versions add db-pass --data-file=-
$ gcloud secrets versions list db-pass
NAME  STATE    CREATED              DESTROYED
2     enabled  2026-12-13T09:12:41  -
1     enabled  2026-12-13T09:10:02  -
$ gcloud secrets versions access latest --secret db-pass
$ gcloud secrets versions disable 1 --secret db-pass      # first disable, watch for errors, then destroy
$ gcloud secrets add-iam-policy-binding db-pass \\
    --member serviceAccount:api-sa@contoso-prod.iam.gserviceaccount.com \\
    --role roles/secretmanager.secretAccessor
$ gcloud secrets update db-pass --add-topics projects/contoso-prod/topics/secret-rotation \\
    --next-rotation-time 2027-01-01T00:00:00Z --rotation-period 2592000s     # 30 days
$ gcloud secrets create eu-only-token --location europe-west1 --data-file token.txt   # regional secret

# Cloud KMS
$ gcloud kms keyrings create app --location europe-west1
$ gcloud kms keys create data-kek --keyring app --location europe-west1 --purpose encryption \\
    --protection-level hsm --rotation-period 90d --next-rotation-time 2027-03-01T00:00:00Z
$ gcloud kms encrypt --key data-kek --keyring app --location europe-west1 \\
    --plaintext-file dek.bin --ciphertext-file dek.bin.wrapped
$ gcloud kms keys versions list --key data-kek --keyring app --location europe-west1</pre>
<p><code>printf</code> is used and not <code>echo</code>, because <code>echo</code> adds a line break that would become part of the password. Version 1 is disabled and not destroyed, exactly the safe order from before. The binding gives one service account access to one secret. In the second half, <code>kms encrypt</code> receives a small file, <code>dek.bin</code>, which is a data key and not the data.</p>
<p>In Terraform, the secret is kept in one region, encrypted with your own key, and readable by one account. Compare the two resources: the first describes the secret, the second says who reads it:</p>
<pre>resource "google_secret_manager_secret" "db_pass" {
  secret_id = "db-pass"
  replication {
    user_managed {
      replicas {
        location = "europe-west1"
        customer_managed_encryption { kms_key_name = google_kms_crypto_key.sm_ew1.id }
      }
    }
  }
  rotation {
    rotation_period    = "2592000s"
    next_rotation_time = "2027-01-01T00:00:00Z"
  }
  topics { name = google_pubsub_topic.secret_rotation.id }
}

resource "google_secret_manager_secret_iam_member" "api_reads_db_pass" {
  secret_id = google_secret_manager_secret.db_pass.id
  role      = "roles/secretmanager.secretAccessor"
  member    = "serviceAccount:api-sa@contoso-prod.iam.gserviceaccount.com"
}</pre>
<p>Notice what's missing. The value of the password isn't in the code, because it would normally be saved in the Terraform state too. Add it separately, as we did with <code>gcloud</code>.</p>
<p>The application code does both jobs. First it reads a fixed version of the password, then it wraps a new data key:</p>
<pre>import os
from google.cloud import secretmanager, kms

sm = secretmanager.SecretManagerServiceClient()
pw = sm.access_secret_version(
    name="projects/contoso-prod/secrets/db-pass/versions/2").payload.data.decode()

KEK = "projects/contoso-prod/locations/europe-west1/keyRings/app/cryptoKeys/data-kek"
dek = os.urandom(32)                                   # fresh DEK per object
wrapped = kms.KeyManagementServiceClient().encrypt(
    request={"name": KEK, "plaintext": dek}).ciphertext
# encrypt the data locally with AES-GCM(dek), store wrapped next to it, drop dek</pre>
<p>In the second part KMS sees only 32 bytes. The file never leaves your program, and the KMS key never enters it.</p>
<p>The reviewer's two questions have answers. What's left is the file that started all this.</p>`,
`<p>החצי הראשון מטפל בסיסמה והחצי השני במפתח. בראשון, עקוב אחרי הגרסאות: יצירה, הוספה, רשימה, כיבוי:</p>
<pre># Secret Manager
$ printf 'S3cr3t-v1' | gcloud secrets create db-pass --replication-policy automatic --data-file=-
$ printf 'S3cr3t-v2' | gcloud secrets versions add db-pass --data-file=-
$ gcloud secrets versions list db-pass
NAME  STATE    CREATED              DESTROYED
2     enabled  2026-12-13T09:12:41  -
1     enabled  2026-12-13T09:10:02  -
$ gcloud secrets versions access latest --secret db-pass
$ gcloud secrets versions disable 1 --secret db-pass      # first disable, watch for errors, then destroy
$ gcloud secrets add-iam-policy-binding db-pass \\
    --member serviceAccount:api-sa@contoso-prod.iam.gserviceaccount.com \\
    --role roles/secretmanager.secretAccessor
$ gcloud secrets update db-pass --add-topics projects/contoso-prod/topics/secret-rotation \\
    --next-rotation-time 2027-01-01T00:00:00Z --rotation-period 2592000s     # 30 days
$ gcloud secrets create eu-only-token --location europe-west1 --data-file token.txt   # regional secret

# Cloud KMS
$ gcloud kms keyrings create app --location europe-west1
$ gcloud kms keys create data-kek --keyring app --location europe-west1 --purpose encryption \\
    --protection-level hsm --rotation-period 90d --next-rotation-time 2027-03-01T00:00:00Z
$ gcloud kms encrypt --key data-kek --keyring app --location europe-west1 \\
    --plaintext-file dek.bin --ciphertext-file dek.bin.wrapped
$ gcloud kms keys versions list --key data-kek --keyring app --location europe-west1</pre>
<p>משתמשים ב-<code>printf</code> ולא ב-<code>echo</code>, כי <code>echo</code> מוסיף ירידת שורה שהייתה הופכת לחלק מהסיסמה. גרסה 1 עוברת ל-disabled ולא מושמדת, בדיוק הסדר הבטוח מקודם. ה-binding נותן ל-service account אחד גישה ל-secret אחד. בחצי השני, <code>kms encrypt</code> מקבל קובץ קטן בשם <code>dek.bin</code>, שהוא data key ולא המידע עצמו.</p>
<p>ב-Terraform ה-secret נשמר ב-region אחד, מוצפן עם מפתח משלך, וחשבון אחד יכול לקרוא אותו. השווה בין שני ה-resources: הראשון מתאר את ה-secret, והשני אומר מי קורא אותו:</p>
<pre>resource "google_secret_manager_secret" "db_pass" {
  secret_id = "db-pass"
  replication {
    user_managed {
      replicas {
        location = "europe-west1"
        customer_managed_encryption { kms_key_name = google_kms_crypto_key.sm_ew1.id }
      }
    }
  }
  rotation {
    rotation_period    = "2592000s"
    next_rotation_time = "2027-01-01T00:00:00Z"
  }
  topics { name = google_pubsub_topic.secret_rotation.id }
}

resource "google_secret_manager_secret_iam_member" "api_reads_db_pass" {
  secret_id = google_secret_manager_secret.db_pass.id
  role      = "roles/secretmanager.secretAccessor"
  member    = "serviceAccount:api-sa@contoso-prod.iam.gserviceaccount.com"
}</pre>
<p>שים לב מה חסר. הערך של הסיסמה לא נמצא בקוד, כי בדרך כלל הוא היה נשמר גם ב-state של Terraform. הוסף אותו בנפרד, כמו שעשינו עם <code>gcloud</code>.</p>
<p>קוד האפליקציה עושה את שתי העבודות. קודם הוא קורא גרסה קבועה של הסיסמה, ואז הוא עוטף data key חדש:</p>
<pre>import os
from google.cloud import secretmanager, kms

sm = secretmanager.SecretManagerServiceClient()
pw = sm.access_secret_version(
    name="projects/contoso-prod/secrets/db-pass/versions/2").payload.data.decode()

KEK = "projects/contoso-prod/locations/europe-west1/keyRings/app/cryptoKeys/data-kek"
dek = os.urandom(32)                                   # fresh DEK per object
wrapped = kms.KeyManagementServiceClient().encrypt(
    request={"name": KEK, "plaintext": dek}).ciphertext
# encrypt the data locally with AES-GCM(dek), store wrapped next to it, drop dek</pre>
<p>בחלק השני KMS רואה רק 32 bytes. הקובץ לא יוצא מהתוכנית שלך, ומפתח ה-KMS לא נכנס אליה.</p>
<p>לשתי השאלות של הביקורת יש תשובות. נשאר הקובץ שהתחיל את כל זה.</p>`
      )
    },
    {
      h: t("Getting rid of the JSON key", "נפטרים מה-JSON key"),
      body: t(
`<p>A service-account key file is a password that never expires, and it finds its way into git, CI variables and laptops. The replacement depends on where the code runs:</p>
<ul>
<li><strong>On Google Cloud</strong> (Cloud Run, GCE, Cloud Build), attach a service account. The tokens come from the metadata server.</li>
<li><strong>On GKE</strong>, use Workload Identity Federation for GKE. A Kubernetes service account gets IAM roles directly, as the principal <code>principal://iam.googleapis.com/projects/PROJECT_NUMBER/locations/global/workloadIdentityPools/PROJECT_ID.svc.id.goog/subject/ns/NAMESPACE/sa/KSA</code>.</li>
<li><strong>From GitHub Actions, GitLab, AWS or Azure</strong>, use <strong>Workload Identity Federation</strong>. A pool with an OIDC or SAML provider trusts the token that the other system already issues, and an attribute condition limits it to your own repositories.</li>
</ul>
<p>Our <code>deployer-key.json</code> is the third case. The commands create the pool, then a provider that trusts GitHub, and then give one repository access to one secret. Look for the condition:</p>
<pre>$ gcloud iam workload-identity-pools create github --location global
$ gcloud iam workload-identity-pools providers create-oidc gh --location global \\
    --workload-identity-pool github --issuer-uri https://token.actions.githubusercontent.com \\
    --attribute-mapping google.subject=assertion.sub,attribute.repository=assertion.repository \\
    --attribute-condition "assertion.repository_owner=='contoso'"
$ gcloud secrets add-iam-policy-binding deploy-token --role roles/secretmanager.secretAccessor \\
    --member "principalSet://iam.googleapis.com/projects/123456789012/locations/global/workloadIdentityPools/github/attribute.repository/contoso/api"</pre>
<p>Without <code>assertion.repository_owner=='contoso'</code> the provider would accept tokens from any repository on GitHub. After this works, delete the key, and turn on the org policy <code>iam.disableServiceAccountKeyCreation</code> so that nobody creates the next one.</p>
<p>Then check who can do what. Give <code>roles/secretmanager.secretAccessor</code> <strong>on the one secret</strong> that a workload needs, because at project level every service can read every secret. An administrator who shouldn't read values gets <code>secretmanager.admin</code> <em>without</em> the accessor role. KMS separates the same way: <code>cloudkms.admin</code> manages keys and can't use them, and <code>cloudkms.cryptoKeyEncrypterDecrypter</code> uses them and can't manage.</p>
<p>To know who read what, turn on <strong>Data Access audit logs</strong>. Admin Activity logs are always on, but <code>AccessSecretVersion</code> and decrypt calls appear only in the Data Access logs.</p>
<p><strong>CMEK for the secrets themselves</strong> is possible too. By default Secret Manager uses keys that Google manages. With automatic replication your key must be in the <code>global</code> location, and with user-managed replication you need one in each region. When you disable that key, the secrets become unreadable. That's an emergency switch when you mean it and an outage when you don't.</p>
<p>Finally the <strong>network</strong>. Both services are Google APIs, so reach them through Private Google Access or a Private Service Connect endpoint. Put the projects in a <strong>VPC Service Controls</strong> perimeter, and a stolen token can't read secrets from outside.</p>
<p>It's safe. Will it stay up, and what does it cost?</p>`,
`<p>קובץ key של service account הוא סיסמה שאף פעם לא פגה, והוא מוצא את דרכו ל-git, למשתני CI ולמחשבים ניידים. התחליף תלוי במקום שבו הקוד רץ:</p>
<ul>
<li><strong>ב-Google Cloud</strong> (Cloud Run, GCE, Cloud Build), הצמד service account. ה-tokens מגיעים מה-metadata server.</li>
<li><strong>ב-GKE</strong>, השתמש ב-Workload Identity Federation for GKE. ל-service account של Kubernetes נותנים IAM roles ישירות, בתור ה-principal הזה: <code>principal://iam.googleapis.com/projects/PROJECT_NUMBER/locations/global/workloadIdentityPools/PROJECT_ID.svc.id.goog/subject/ns/NAMESPACE/sa/KSA</code>.</li>
<li><strong>מ-GitHub Actions, מ-GitLab, מ-AWS או מ-Azure</strong>, השתמש ב-<strong>Workload Identity Federation</strong>. Pool עם provider של OIDC או SAML סומך על ה-token שהמערכת השנייה כבר מנפיקה, ו-attribute condition מגביל אותו ל-repositories שלך.</li>
</ul>
<p>ה-<code>deployer-key.json</code> שלנו הוא המקרה השלישי. הפקודות יוצרות את ה-pool, אחר כך provider שסומך על GitHub, ואז נותנות ל-repository אחד גישה ל-secret אחד. חפש את התנאי:</p>
<pre>$ gcloud iam workload-identity-pools create github --location global
$ gcloud iam workload-identity-pools providers create-oidc gh --location global \\
    --workload-identity-pool github --issuer-uri https://token.actions.githubusercontent.com \\
    --attribute-mapping google.subject=assertion.sub,attribute.repository=assertion.repository \\
    --attribute-condition "assertion.repository_owner=='contoso'"
$ gcloud secrets add-iam-policy-binding deploy-token --role roles/secretmanager.secretAccessor \\
    --member "principalSet://iam.googleapis.com/projects/123456789012/locations/global/workloadIdentityPools/github/attribute.repository/contoso/api"</pre>
<p>בלי <code>assertion.repository_owner=='contoso'</code> ה-provider היה מקבל tokens מכל repository ב-GitHub. אחרי שזה עובד, מחק את ה-key, והדלק את ה-org policy בשם <code>iam.disableServiceAccountKeyCreation</code> כדי שאף אחד לא ייצור את הבא.</p>
<p>אחר כך בדוק מי יכול לעשות מה. תן <code>roles/secretmanager.secretAccessor</code> <strong>על ה-secret האחד</strong> שה-workload צריך, כי ברמת הפרויקט כל service יכול לקרוא כל secret. מנהל שלא אמור לקרוא ערכים מקבל <code>secretmanager.admin</code> <em>בלי</em> ה-role של accessor. גם ב-KMS יש אותה הפרדה: <code>cloudkms.admin</code> מנהל מפתחות ולא יכול להשתמש בהם, ו-<code>cloudkms.cryptoKeyEncrypterDecrypter</code> משתמש בהם ולא יכול לנהל.</p>
<p>כדי לדעת מי קרא מה, הדלק <strong>Data Access audit logs</strong>. ה-Admin Activity logs תמיד דולקים, אבל <code>AccessSecretVersion</code> וקריאות פענוח מופיעים רק ב-Data Access logs.</p>
<p>אפשר גם <strong>CMEK ל-secrets עצמם</strong>. כברירת מחדל Secret Manager משתמש במפתחות ש-Google מנהלת. עם automatic replication המפתח שלך חייב להיות ב-location בשם <code>global</code>, ועם user-managed replication צריך מפתח בכל region. כשמכבים את המפתח הזה, אי אפשר לקרוא את ה-secrets. זה מתג חירום כשמתכוונים לזה, ותקלה כשלא.</p>
<p>ולבסוף ה<strong>רשת</strong>. שני השירותים הם Google APIs, אז גש אליהם דרך Private Google Access או endpoint של Private Service Connect. שים את הפרויקטים ב-perimeter של <strong>VPC Service Controls</strong>, ו-token גנוב לא יוכל לקרוא secrets מבחוץ.</p>
<p>זה בטוח. האם זה יישאר באוויר, וכמה זה עולה?</p>`
      )
    },
    {
      h: t("Living with it: limits, cost and other clouds", "לחיות עם זה: מגבלות, עלות ועננים אחרים"),
      body: t(
`<p>90,000 secret reads per minute per project sounds like a lot, until 400 pods fetch 5 secrets on every request. Read secrets at startup (or mount them), keep them in memory, and refresh on a timer or on a rotation message. In KMS, envelope encryption needs one call per object and not one per block. The quota people really hit is the 500 per second per region for HSM.</p>
<p>Both services have high availability built in, so <strong>most failures are ones you cause</strong>. Someone destroys a version that a deployment still names. Someone disables a CMEK key. A key ring is in a region that doesn't match the data. A secret reaches its TTL. Set a minimum destroy delay with an org policy, and alert on <code>DestroyCryptoKeyVersion</code> and <code>DisableSecretVersion</code> in the audit logs.</p>
<p><strong>The cost</strong> is usually small. 200 secrets with 3 kept versions and automatic replication are 600 versions × $0.06, about $36 a month. But 50 million reads cost about $150, and that's the surprise, because it comes from fetching on every request. User-managed replication in 3 regions triples the version cost. In KMS, 100 HSM keys are about $100 a month, and each rotation adds a version that stays active, and billed, until you destroy it.</p>
<p><strong>Alert on</strong> failed secret reads (<code>PERMISSION_DENIED</code>, or <code>FAILED_PRECONDITION</code> on a disabled version), on KMS errors and quota per region, on key versions about to be destroyed, and on any new service-account key. Also catch a rotation message that wasn't followed by a new version, because it means that your rotation function failed silently.</p>
<p>On other clouds the pieces have these names. The first row holds the difference that matters most in daily work:</p>
<table>
<tr><th>Google Cloud</th><th>AWS</th><th>Azure</th><th>Key difference</th></tr>
<tr><td>Secret Manager</td><td>Secrets Manager (and SSM Parameter Store)</td><td>Key Vault secrets</td><td>AWS Secrets Manager can run rotation Lambdas for you (RDS built in); Google only notifies</td></tr>
<tr><td>Cloud KMS (software, HSM)</td><td>AWS KMS</td><td>Key Vault keys (Standard / Premium HSM), Managed HSM</td><td>Azure keeps secrets, keys and certificates in one vault resource</td></tr>
<tr><td>Cloud EKM</td><td>KMS External Key Store (XKS)</td><td>Managed HSM, key import (BYOK)</td><td>EKM keeps the key fully outside Google</td></tr>
<tr><td>Workload Identity Federation</td><td>IAM OIDC providers + IRSA / EKS Pod Identity</td><td>Workload identity federation on managed identities</td><td>Same idea everywhere: trade an external token for short-lived cloud credentials</td></tr>
</table>
<p><strong>When you migrate from AWS</strong>, rotation Lambdas of Secrets Manager become a Cloud Run function that you write and Pub/Sub triggers. KMS key policies become IAM bindings on the key. And code that calls <code>GetSecretValue</code> on every request should read at startup and cache.</p>
<p>So here's what you tell the reviewer. The password is in Secret Manager, readable by one account, and every read is logged. The files are encrypted with data keys that only our KMS key can open. CI has no key to leak. Remember two things for later: disable before you destroy, and rotation is a message that somebody has to answer.</p>
<p>To continue, read <a href="#/lesson/staff-zero-trust-secrets">Zero Trust, Workload Identity & Secrets at Scale</a> for many teams and clusters, or see how <a href="#/lesson/gcp-cloud-run">Cloud Run</a> attaches these secrets to a service.</p>`,
`<p>המגבלה, 90,000 קריאות של secrets בדקה לפרויקט, נשמעת הרבה, עד ש-400 Pods מביאים 5 secrets בכל בקשה. קרא secrets בעלייה (או חבר אותם כ-mount), שמור אותם בזיכרון, ורענן לפי טיימר או לפי הודעת rotation. ב-KMS, envelope encryption צריך קריאה אחת לאובייקט ולא אחת לכל בלוק. ה-quota שאנשים באמת פוגעים בו הוא 500 בשנייה לכל region ב-HSM.</p>
<p>בשני השירותים זמינות גבוהה מובנית, ולכן <strong>את רוב הכשלים אתה גורם בעצמך</strong>. מישהו משמיד גרסה ש-deployment עוד מצביע עליה. מישהו מכבה מפתח CMEK. ה-key ring נמצא ב-region שלא מתאים למידע. Secret מגיע ל-TTL שלו. קבע מינימום להשהיית ההשמדה עם org policy, והגדר התראה על <code>DestroyCryptoKeyVersion</code> ועל <code>DisableSecretVersion</code> ב-audit logs.</p>
<p><strong>העלות</strong> בדרך כלל קטנה. 200 secrets עם 3 גרסאות שמורות ו-automatic replication הם 600 גרסאות, כפול $0.06, בערך $36 בחודש. אבל 50 מיליון קריאות עולות בערך $150, וזאת ההפתעה, כי הן מגיעות מקריאה בכל בקשה. User-managed replication ב-3 regions משלש את עלות הגרסאות. ב-KMS, 100 מפתחות HSM עולים בערך $100 בחודש, וכל rotation מוסיף גרסה שנשארת פעילה, ומחויבת, עד שמשמידים אותה.</p>
<p><strong>הגדר התראות</strong> על קריאות secret שנכשלו (<code>PERMISSION_DENIED</code>, או <code>FAILED_PRECONDITION</code> על גרסה שכובתה), על שגיאות ו-quota של KMS לכל region, על גרסאות מפתח שעומדות להיות מושמדות, ועל כל key חדש של service account. תפוס גם הודעת rotation שלא הגיעה אחריה גרסה חדשה, כי זה אומר שפונקציית ה-rotation שלך נכשלה בשקט.</p>
<p>בעננים אחרים לחלקים יש את השמות האלה. בשורה הראשונה נמצא ההבדל הכי חשוב לעבודה היומיומית:</p>
<table>
<tr><th>Google Cloud</th><th>AWS</th><th>Azure</th><th>ההבדל המרכזי</th></tr>
<tr><td>Secret Manager</td><td>Secrets Manager (וגם SSM Parameter Store)</td><td>Key Vault secrets</td><td>ב-AWS Secrets Manager יכול להריץ בשבילך Lambdas של rotation (עם תמיכה מובנית ב-RDS); ב-Google יש רק התראה</td></tr>
<tr><td>Cloud KMS (software, HSM)</td><td>AWS KMS</td><td>Key Vault keys (Standard / Premium HSM), Managed HSM</td><td>ב-Azure שומרים secrets, keys ותעודות במשאב vault אחד</td></tr>
<tr><td>Cloud EKM</td><td>KMS External Key Store (XKS)</td><td>Managed HSM, ייבוא keys (BYOK)</td><td>ב-EKM ה-key נשאר לגמרי מחוץ ל-Google</td></tr>
<tr><td>Workload Identity Federation</td><td>IAM OIDC providers ועוד IRSA או EKS Pod Identity</td><td>Workload identity federation על managed identities</td><td>אותו רעיון בכל מקום: מחליפים token חיצוני ב-credentials קצרי-חיים של הענן</td></tr>
</table>
<p><strong>כשעוברים מ-AWS</strong>, ה-Lambdas של rotation ב-Secrets Manager הופכות ל-Cloud Run function שאתה כותב ו-Pub/Sub מפעיל. KMS key policies הופכים ל-IAM bindings על המפתח. וקוד שקורא ל-<code>GetSecretValue</code> בכל בקשה צריך לקרוא בעלייה ולשמור ב-cache.</p>
<p>אז זה מה שאתה עונה לביקורת. הסיסמה נמצאת ב-Secret Manager, חשבון אחד יכול לקרוא אותה, וכל קריאה נרשמת. הקבצים מוצפנים עם data keys שרק מפתח ה-KMS שלנו פותח. ל-CI אין key שיכול לדלוף. זכור שני דברים להמשך: מכבים לפני שמשמידים, ו-rotation הוא הודעה שמישהו חייב לענות עליה.</p>
<p>להמשך, קרא על <a href="#/lesson/staff-zero-trust-secrets">Zero Trust, Workload Identity וסודות ב-scale</a> כשיש הרבה צוותים ו-clusters, או ראה איך <a href="#/lesson/gcp-cloud-run">Cloud Run</a> מחבר את ה-secrets האלה ל-service.</p>`
      )
    }
  ],
  diagram:
`Secret Manager                                  Cloud KMS
secret "db-pass"  (IAM: api-sa = accessor)      key ring "app" @ europe-west1
  v1 destroyed                                    key "data-kek" (HSM, rotate 90d)
  v2 disabled   <- rollback point                   v1 enabled    (decrypts old data)
  v3 enabled    <- alias "latest"                   v2 primary    (encrypts new data)
  rotation 30d --> Pub/Sub SECRET_ROTATE            v0 scheduled for destruction (30 days)
                   --> your Cloud Run function
                       --> new password in DB --> add v4 --> disable v3

envelope:  data --AES-GCM(DEK)--> ciphertext     DEK --KMS encrypt(KEK)--> wrapped DEK
           store [wrapped DEK + ciphertext]; KEK never leaves KMS

identity:  GKE KSA / GitHub OIDC token --WIF--> short-lived Google token (no JSON key)`,
  handsOn: [
    { cmd: "gcloud secrets versions list <secret>", what: t("See every version and its state (enabled, disabled, destroyed) before you rotate or clean up.", "רואה כל גרסה ואת המצב שלה (enabled, disabled, destroyed) לפני rotation או ניקוי.") },
    { cmd: "gcloud secrets get-iam-policy <secret>", what: t("Check exactly which principals can read this secret; look for project-wide grants too.", "בודק בדיוק אילו principals יכולים לקרוא את ה-secret; מחפש גם הרשאות ברמת ה-project.") },
    { cmd: "gcloud kms keys describe <key> --keyring <ring> --location <loc>", what: t("Read the primary version, rotation period, next rotation time, protection level and destroy duration.", "קורא את גרסת ה-primary, תקופת ה-rotation, ה-rotation הבא, רמת ההגנה ומשך ההשמדה.") },
    { cmd: "gcloud iam service-accounts keys list --iam-account <sa> --managed-by user", what: t("Find user-managed JSON keys that should be replaced by attached identities or Workload Identity Federation.", "מוצא JSON keys שמנוהלים ידנית וצריך להחליף ב-identities מוצמדים או ב-Workload Identity Federation.") },
    { cmd: "gcloud logging read 'protoPayload.methodName=\"google.cloud.secretmanager.v1.SecretManagerService.AccessSecretVersion\"' --limit 20", what: t("Who read which secret recently (requires Data Access audit logs).", "מי קרא איזה secret לאחרונה (דורש Data Access audit logs).") }
  ],
  mnemonic: t(
    "Secrets give values, KMS gives operations. Disable before destroy; 30 days to change your mind. Google reminds, you rotate. No JSON keys: attach, or federate.",
    "Secrets נותנים ערכים, KMS נותן פעולות. Disable לפני destroy; 30 יום להתחרט. Google מזכירים, אתה מבצע rotation. בלי JSON keys: מצמידים או עושים federation."
  ),
  pitfalls: [
    t("Expecting Secret Manager to rotate the database password: it only publishes SECRET_ROTATE to Pub/Sub. Without a subscriber, nothing changes.", "לצפות ש-Secret Manager יחליף את סיסמת ה-DB: הוא רק מפרסם SECRET_ROTATE ל-Pub/Sub. בלי subscriber, שום דבר לא משתנה."),
    t("Granting secretAccessor at project level: every workload in the project can read every secret, including the ones it has no business with.", "לתת secretAccessor ברמת ה-project: כל workload ב-project יכול לקרוא כל secret, כולל כאלה שאין לו שום קשר אליהם."),
    t("Destroying a KMS key version (or disabling a CMEK key) without checking what it protects: after the scheduled destruction delay, that data is unrecoverable.", "להשמיד key version ב-KMS (או לנטרל key של CMEK) בלי לבדוק מה הוא מגן עליו: אחרי זמן ההשמדה המתוכנן, המידע הזה לא ניתן לשחזור."),
    t("Downloading a service-account JSON key for CI 'just for now': it never expires, gets copied, and shows up in a leak scan a year later. Use Workload Identity Federation.", "להוריד JSON key של service account ל-CI 'רק לבינתיים': הוא אף פעם לא פג, מועתק לכל מקום, ומופיע בסריקת דליפות שנה אחרי. משתמשים ב-Workload Identity Federation.")
  ],
  interview: [
    { q: t("Design rotation for a Cloud SQL password used by 30 Cloud Run services without downtime.", "תתכנן rotation לסיסמה של Cloud SQL ש-30 services ב-Cloud Run משתמשים בה, בלי downtime."),
      a: t("Use two database users (app_a, app_b) and alternate. Secret Manager rotation sends SECRET_ROTATE to Pub/Sub; a Cloud Run function sets a new password on the inactive user and adds a new version with user+password. Services mount the secret as a volume (latest is re-read) or pin versions and roll out a new revision. After all services read the new version, disable the old one, wait, destroy it. Better long term: IAM database authentication, so there's no password at all.", "משתמשים בשני users ב-DB (app_a, app_b) ומחליפים ביניהם. ה-rotation של Secret Manager שולח SECRET_ROTATE ל-Pub/Sub; Cloud Run function קובעת סיסמה חדשה ל-user שלא בשימוש ומוסיפה גרסה חדשה עם user וסיסמה. ה-services עושים mount ל-secret כ-volume (ו-latest נקרא מחדש) או מקבעים גרסאות ומוציאים revision חדש. אחרי שכל ה-services קוראים את הגרסה החדשה, עושים disable לישנה, מחכים ומשמידים. לטווח ארוך עדיף IAM database authentication, ואז אין סיסמה בכלל.") },
    { q: t("Explain envelope encryption and why you don't just call KMS encrypt on your files.", "תסביר envelope encryption ולמה לא פשוט קוראים ל-encrypt של KMS על הקבצים."),
      a: t("KMS encrypt takes at most 64 KiB and is a network call with quotas and per-operation cost. So you generate a DEK locally per object, encrypt the data locally with AES-GCM, and have KMS encrypt only the DEK with the KEK. Store the wrapped DEK with the data. Reading needs one KMS decrypt per object. Rotating the KEK doesn't require re-encrypting data, and revoking the KEK makes all wrapped DEKs useless.", "encrypt של KMS מקבל לכל היותר 64 KiB, והוא קריאת רשת עם quotas ועלות לכל פעולה. לכן מייצרים DEK מקומית לכל אובייקט, מצפינים את המידע מקומית עם AES-GCM, ומבקשים מ-KMS להצפין רק את ה-DEK עם ה-KEK. שומרים את ה-DEK העטוף יחד עם המידע. קריאה דורשת פענוח KMS אחד לכל אובייקט. Rotation של ה-KEK לא מחייב להצפין מחדש את המידע, וביטול ה-KEK הופך את כל ה-DEKs העטופים לחסרי ערך.") },
    { q: t("A GitHub Actions workflow deploys to Google Cloud with a JSON key stored as a repo secret. How do you replace it?", "Workflow ב-GitHub Actions עושה deploy ל-Google Cloud עם JSON key ששמור כ-secret ב-repo. איך מחליפים אותו?"),
      a: t("Create a workload identity pool and an OIDC provider for token.actions.githubusercontent.com, map assertion.repository and set an attribute condition on your org or repo. Grant the deploy roles (or roles/iam.workloadIdentityUser on a deploy service account) to the principalSet for that repository, use the google-github-actions auth step with the provider name, delete the JSON key, and enforce iam.disableServiceAccountKeyCreation.", "יוצרים workload identity pool ו-OIDC provider עבור token.actions.githubusercontent.com, ממפים את assertion.repository ומגדירים attribute condition על ה-org או ה-repo. נותנים את ה-roles של ה-deploy (או roles/iam.workloadIdentityUser על service account של deploy) ל-principalSet של ה-repo, משתמשים בשלב ה-auth של google-github-actions עם שם ה-provider, מוחקים את ה-JSON key ואוכפים iam.disableServiceAccountKeyCreation.") }
  ],
  quiz: [
    { q: t("You set a 30-day rotation period on a secret. What happens after 30 days?", "הגדרת rotation period של 30 יום על secret. מה קורה אחרי 30 יום?"),
      options: [t("Secret Manager generates a new random value", "Secret Manager מייצר ערך אקראי חדש"), t("The secret is deleted", "ה-secret נמחק"), t("A SECRET_ROTATE message is published to the configured Pub/Sub topics", "הודעת SECRET_ROTATE מתפרסמת ל-topics של Pub/Sub שהוגדרו"), t("All versions are disabled", "כל הגרסאות עוברות ל-disabled")],
      answer: 2,
      explain: t("Secret Manager only notifies. Your subscriber must create the new credential and add a version.", "Secret Manager רק מודיע. ה-subscriber שלך צריך ליצור את ה-credential החדש ולהוסיף גרסה.") },
    { q: t("What is the default delay before a Cloud KMS key version scheduled for destruction is destroyed?", "מה זמן ברירת המחדל עד שגרסת key ב-Cloud KMS שתוזמנה להשמדה באמת מושמדת?"),
      options: [t("Immediately", "מיד"), t("30 days", "30 יום"), t("24 hours", "24 שעות"), t("1 year", "שנה")],
      answer: 1,
      explain: t("30 days by default, configurable at key creation; restore is possible until then.", "30 יום כברירת מחדל, ואפשר לשנות ביצירת ה-key; עד אז אפשר לשחזר.") },
    { q: t("What is the maximum payload of one Secret Manager version?", "מה ה-payload המקסימלי של גרסה אחת ב-Secret Manager?"),
      options: [t("4 KiB", "4 KiB"), t("1 MiB", "1 MiB"), t("25 KiB", "25 KiB"), t("64 KiB", "64 KiB")],
      answer: 3,
      explain: t("64 KiB. Larger data belongs in Cloud Storage, encrypted with a KMS-wrapped key; non-secret config up to 1 MiB fits Parameter Manager.", "64 KiB. מידע גדול יותר שייך ל-Cloud Storage, מוצפן עם key שעטוף ב-KMS; קונפיגורציה לא סודית עד 1 MiB מתאימה ל-Parameter Manager.") },
    { q: t("Which role lets a KMS administrator manage keys without being able to decrypt data?", "איזה role מאפשר לאדמין של KMS לנהל keys בלי יכולת לפענח מידע?"),
      options: [t("roles/cloudkms.admin", "roles/cloudkms.admin"), t("roles/cloudkms.cryptoKeyEncrypterDecrypter", "roles/cloudkms.cryptoKeyEncrypterDecrypter"), t("roles/owner", "roles/owner"), t("roles/secretmanager.secretAccessor", "roles/secretmanager.secretAccessor")],
      answer: 0,
      explain: t("cloudkms.admin manages keys but has no encrypt/decrypt permission; cryptoKeyEncrypterDecrypter is the opposite. That's separation of duties.", "cloudkms.admin מנהל keys אבל אין לו הרשאת encrypt/decrypt; cryptoKeyEncrypterDecrypter הוא ההפך. זו הפרדת תפקידים.") }
  ],
  related: ["cloud-secrets-management", "crypto-encryption-practice", "staff-zero-trust-secrets", "cloud-iam-security", "pr-applied-crypto-pki", "gcp-cloud-run", "gcp-cloud-sql", "mind-k8s-expert-secrets"]
});

/* ---------------------------------------------------------------------- */
INFRA.lessons.push({
  id: "gcp-cloud-sql",
  track: "gcp",
  order: 9,
  icon: "🐬",
  level: 3,
  minutes: 20,
  title: t("Cloud SQL in Depth: Editions, HA, Replicas, Backups and Secure Connections", "Cloud SQL לעומק: editions, HA, replicas, גיבויים וחיבור מאובטח"),
  tldr: t(
    "Cloud SQL is managed MySQL, PostgreSQL and SQL Server on a VM with a persistent disk. Enterprise Plus adds a data cache, a 99.99% SLA that includes maintenance, sub-second maintenance downtime, 35-day PITR and managed connection pooling; Enterprise is cheaper with a 99.95% SLA and short maintenance blips. HA is a standby in a second zone with synchronous disk replication and roughly 60 seconds of failover; read replicas are asynchronous. Connect through the Auth Proxy or a language connector over private IP or Private Service Connect, ideally with IAM database authentication. Storage grows automatically and shrinking needs downtime.",
    "Cloud SQL הוא MySQL, PostgreSQL ו-SQL Server מנוהלים על VM עם persistent disk. Enterprise Plus מוסיף data cache, SLA של 99.99% שכולל maintenance, downtime של פחות משנייה ב-maintenance, PITR של 35 יום ו-connection pooling מנוהל; Enterprise זול יותר, עם SLA של 99.95% והפסקות קצרות ב-maintenance. HA הוא standby ב-zone שני עם replication סינכרוני לדיסק ו-failover של בערך 60 שניות; read replicas הם אסינכרוניים. מתחברים דרך ה-Auth Proxy או connector של השפה, על private IP או Private Service Connect, ועדיף עם IAM database authentication. ה-storage גדל אוטומטית, ולהקטין אותו דורש downtime."
  ),
  intro: t(
`<p>The orders database has run on Cloud SQL for a year, and nobody thought about it much. Then comes a planning meeting with three questions. Will we be down when a zone fails? Somebody deleted a table in staging, could we recover if it happened in production? And why does the database say it has no free connections every time Cloud Run scales up?</p>
<p>"It's managed" doesn't answer any of them. Google takes care of the machine and the patches, but the edition, the standby, the backups and the way applications connect are your choices. In this lesson we'll go through them on one PostgreSQL instance. By the end you'll be able to answer all three questions, with numbers.</p>`,
`<p>ה-database של ההזמנות רץ על Cloud SQL כבר שנה, ואף אחד לא חשב עליו יותר מדי. ואז מגיעה ישיבת תכנון עם שלוש שאלות. האם נהיה למטה כש-zone נופל? מישהו מחק טבלה ב-staging, האם היינו מצליחים לשחזר אם זה היה קורה בפרודקשן? ולמה ה-database אומר שאין חיבורים פנויים בכל פעם ש-Cloud Run גדל?</p>
<p>התשובה "זה מנוהל" לא עונה על אף אחת מהן. Google מטפלת במכונה ובעדכונים, אבל ה-edition, ה-standby, הגיבויים והדרך שבה אפליקציות מתחברות הם הבחירות שלך. בשיעור הזה נעבור עליהן על instance אחד של PostgreSQL. בסוף תוכל לענות על שלוש השאלות, עם מספרים.</p>`
  ),
  analogy: t(
    "Cloud SQL is a staffed apartment instead of your own house. You still choose the furniture (schema, indexes, queries), but the building handles plumbing, locks and repairs (patching, backups, failover). HA is a twin apartment on another floor with every change copied there before the door closes; if your floor floods, you move upstairs within a minute, same address. Maintenance is the building's monthly inspection: on Enterprise they knock and you step out for half a minute; on Enterprise Plus they barely ring the bell.",
    "Cloud SQL זה דירה עם שירותי ניהול במקום בית פרטי. את הרהיטים אתה עדיין בוחר (schema, indexes, queries), אבל הבניין מטפל באינסטלציה, במנעולים ובתיקונים (patching, גיבויים, failover). HA זו דירת תאומה בקומה אחרת, וכל שינוי מועתק אליה לפני שהדלת נסגרת; אם הקומה שלך מוצפת, אתה עובר למעלה תוך דקה, ובאותה כתובת. Maintenance זו הביקורת החודשית של הבניין: ב-Enterprise דופקים בדלת ואתה יוצא לחצי דקה; ב-Enterprise Plus בקושי מצלצלים."
  ),
  sections: [
    {
      h: t("A regular database, without the machine", "database רגיל, בלי המכונה"),
      body: t(
`<p>Cloud SQL runs a standard engine on a VM that Google manages, with a Hyperdisk or a persistent disk: MySQL 5.6 to 9.x, PostgreSQL up to the current major version, or SQL Server 2017 and later. You get automated backups, point-in-time recovery (PITR), patching, high availability and replicas. In exchange there's no SSH and no superuser, and you change settings with flags and not in <code>postgresql.conf</code>.</p>
<p>What stays your job on any managed database, and how RDS, Aurora and AlloyDB compare, is in <a href="#/lesson/db-managed-cloud">Managed Databases</a>. Within Google Cloud, start from the first row and move down only when you have the need that it describes:</p>
<table>
<tr><th>Need</th><th>Pick</th></tr>
<tr><td>A normal OLTP app on PostgreSQL / MySQL / SQL Server, up to a few TB and tens of thousands of QPS</td><td><strong>Cloud SQL</strong></td></tr>
<tr><td>PostgreSQL with heavy reads or analytics on the same data, faster failover, columnar engine, read pools</td><td><strong>AlloyDB</strong> (PostgreSQL-compatible, disaggregated storage, priced higher)</td></tr>
<tr><td>Writes beyond one primary, global strong consistency, 99.999%, horizontal scale</td><td><strong>Spanner</strong> (different data model and cost profile)</td></tr>
<tr><td>Extensions or superuser access Cloud SQL doesn't allow, or exotic replication</td><td>Self-managed on GKE (CloudNativePG) or GCE</td></tr>
</table>
<p>Don't use it as a queue or a cache. And if one PostgreSQL table is heading past 32 TB, or the instance past 64 TB, plan for sharding or Spanner before you get there.</p>
<p>Orders fit the first row. So the next decision is what to buy.</p>`,
`<p>Cloud SQL מריץ מנוע סטנדרטי על VM ש-Google מנהלת, עם Hyperdisk או persistent disk: MySQL מ-5.6 ועד 9.x, PostgreSQL עד הגרסה הראשית הנוכחית, או SQL Server מ-2017 ומעלה. אתה מקבל גיבויים אוטומטיים, שחזור לנקודת זמן (PITR), עדכונים, זמינות גבוהה ו-replicas. בתמורה אין SSH ואין superuser, ואת ההגדרות משנים עם flags ולא ב-<code>postgresql.conf</code>.</p>
<p>מה נשאר באחריות שלך בכל database מנוהל, ואיך RDS, Aurora ו-AlloyDB נראים זה ליד זה, מוסבר בשיעור <a href="#/lesson/db-managed-cloud">databases מנוהלים</a>. בתוך Google Cloud, התחל מהשורה הראשונה ורד רק כשיש לך את הצורך שהשורה מתארת:</p>
<table>
<tr><th>צורך</th><th>בחירה</th></tr>
<tr><td>אפליקציית OLTP רגילה על PostgreSQL, MySQL או SQL Server, עד כמה TB ועשרות אלפי QPS</td><td><strong>Cloud SQL</strong></td></tr>
<tr><td>PostgreSQL עם הרבה קריאות או אנליטיקה על אותו מידע, failover מהיר יותר, columnar engine, read pools</td><td><strong>AlloyDB</strong> (תואם PostgreSQL, storage מופרד, ויקר יותר)</td></tr>
<tr><td>כתיבות מעבר ל-primary אחד, consistency חזק גלובלי, 99.999%, scale אופקי</td><td><strong>Spanner</strong> (מודל מידע ופרופיל עלות אחרים)</td></tr>
<tr><td>Extensions או superuser ש-Cloud SQL לא מאפשר, או replication אקזוטי</td><td>ניהול עצמי על GKE (CloudNativePG) או על GCE</td></tr>
</table>
<p>אל תשתמש בו כתור או כ-cache. ואם טבלה אחת ב-PostgreSQL מתקרבת ל-32 TB, או ה-instance ל-64 TB, תכנן sharding או Spanner לפני שתגיע לשם.</p>
<p>ההזמנות מתאימות לשורה הראשונה. אז ההחלטה הבאה היא מה לקנות.</p>`
      )
    },
    {
      h: t("Editions, disks and the number of connections", "editions, דיסקים ומספר החיבורים"),
      body: t(
`<p>There are two editions, and they differ mostly in how long you're down. Compare the first three rows before you look at the machines:</p>
<table>
<tr><th>As of 2026</th><th>Enterprise</th><th>Enterprise Plus</th></tr>
<tr><td>SLA</td><td>99.95% (maintenance excluded)</td><td>99.99% (maintenance included)</td></tr>
<tr><td>Planned maintenance downtime</td><td>under 30 seconds on average (whole update ~5-10 minutes)</td><td>under 1 second (near-zero downtime)</td></tr>
<tr><td>PITR log retention</td><td>up to 7 days</td><td>up to 35 days</td></tr>
<tr><td>Data cache (local SSD for hot pages)</td><td>No</td><td>Yes (Google quotes up to 4× read performance)</td></tr>
<tr><td>Managed Connection Pooling</td><td>No</td><td>Yes</td></tr>
<tr><td>Read pools, advanced DR with write endpoint</td><td>No</td><td>Yes</td></tr>
<tr><td>Largest machines</td><td>up to 96 vCPU / 640 GB, shared-core for dev</td><td>N2 up to 128 vCPU / 864 GB; C4D up to 192 vCPU</td></tr>
<tr><td>Query insights retention</td><td>7 days</td><td>30 days, plus index advisor</td></tr>
</table>
<p>Enterprise Plus is worth its price when maintenance windows hurt, when a week of PITR is too short, or when you need the built-in pooling. You can upgrade in place later, with less than a second of downtime. The console suggests Enterprise Plus and the gcloud default depends on the engine version, so always pass <code>--edition</code> yourself.</p>
<p><strong>Storage</strong> goes up to 64 TB (3 TB on shared-core machines). A full disk takes the instance offline, so turn on <em>automatic storage increase</em>. Every 30 seconds Cloud SQL checks the free space and adds capacity when it's low. Set a limit for it too, because it only goes up. Shrinking is a separate manual operation that restarts the instance and can take long.</p>
<p><strong>Connections</strong> are our third question. In PostgreSQL each connection is a process with its own memory, so the default <code>max_connections</code> depends on the size of the machine:</p>
<table>
<tr><th>Memory from</th><th>Default <code>max_connections</code></th></tr>
<tr><td>the smallest machine</td><td>25</td></tr>
<tr><td>~1.7 GB</td><td>50</td></tr>
<tr><td>3.75 GB</td><td>100</td></tr>
<tr><td>6 GB</td><td>200</td></tr>
<tr><td>7.5 GB</td><td>400</td></tr>
<tr><td>15 GB</td><td>500</td></tr>
<tr><td>30 GB</td><td>600</td></tr>
<tr><td>60 GB</td><td>800</td></tr>
<tr><td>120 GB</td><td>1,000</td></tr>
</table>
<p>Even a machine with 120 GB starts at only 1,000. You can raise the number, but every connection costs memory. <strong>Managed Connection Pooling</strong> (Enterprise Plus) is the better answer when many clients share a few connections. It's a pooler on its own port, in transaction mode by default, with session mode available. Transaction mode has the same rules as PgBouncer: session advisory locks, <code>SET</code> outside a transaction and some uses of prepared statements break.</p>
<p>We have the choices. Let's create the instance.</p>`,
`<p>יש שני editions, וההבדל ביניהם הוא בעיקר כמה זמן אתה למטה. השווה את שלוש השורות הראשונות לפני שאתה מסתכל על המכונות:</p>
<table>
<tr><th>נכון ל-2026</th><th>Enterprise</th><th>Enterprise Plus</th></tr>
<tr><td>SLA</td><td>99.95% (בלי maintenance)</td><td>99.99% (כולל maintenance)</td></tr>
<tr><td>Downtime ב-maintenance מתוכנן</td><td>פחות מ-30 שניות בממוצע (כל העדכון ~5-10 דקות)</td><td>פחות משנייה (near-zero downtime)</td></tr>
<tr><td>שמירת לוגים ל-PITR</td><td>עד 7 ימים</td><td>עד 35 יום</td></tr>
<tr><td>Data cache (SSD מקומי לדפים חמים)</td><td>לא</td><td>כן (Google מדברים על עד פי 4 בביצועי קריאה)</td></tr>
<tr><td>Managed Connection Pooling</td><td>לא</td><td>כן</td></tr>
<tr><td>Read pools, DR מתקדם עם write endpoint</td><td>לא</td><td>כן</td></tr>
<tr><td>המכונות הגדולות ביותר</td><td>עד 96 vCPU ו-640 GB, shared-core לפיתוח</td><td>N2 עד 128 vCPU ו-864 GB; C4D עד 192 vCPU</td></tr>
<tr><td>שמירת Query insights</td><td>7 ימים</td><td>30 יום, ועוד index advisor</td></tr>
</table>
<p>Enterprise Plus שווה את המחיר כשחלונות maintenance כואבים, כששבוע של PITR קצר מדי, או כשצריך את ה-pooling המובנה. אפשר לשדרג במקום גם אחר כך, עם פחות משנייה של downtime. ה-console מציע Enterprise Plus, וברירת המחדל של gcloud תלויה בגרסת המנוע, אז תמיד ציין <code>--edition</code> בעצמך.</p>
<p><strong>האחסון</strong> מגיע עד 64 TB (עד 3 TB במכונות shared-core). דיסק מלא מוריד את ה-instance מהאוויר, ולכן הדלק <em>automatic storage increase</em>. כל 30 שניות Cloud SQL בודק את המקום הפנוי ומוסיף קיבולת כשהוא נמוך. קבע לזה גם גבול, כי זה רק עולה. הקטנה היא פעולה ידנית נפרדת שמפעילה מחדש את ה-instance ויכולה לקחת הרבה זמן.</p>
<p><strong>החיבורים</strong> הם השאלה השלישית שלנו. ב-PostgreSQL כל חיבור הוא תהליך עם זיכרון משלו, ולכן ברירת המחדל של <code>max_connections</code> תלויה בגודל המכונה:</p>
<table>
<tr><th>זיכרון החל מ</th><th>ברירת המחדל של <code>max_connections</code></th></tr>
<tr><td>המכונה הקטנה ביותר</td><td>25</td></tr>
<tr><td>1.7 GB בערך</td><td>50</td></tr>
<tr><td>3.75 GB</td><td>100</td></tr>
<tr><td>6 GB</td><td>200</td></tr>
<tr><td>7.5 GB</td><td>400</td></tr>
<tr><td>15 GB</td><td>500</td></tr>
<tr><td>30 GB</td><td>600</td></tr>
<tr><td>60 GB</td><td>800</td></tr>
<tr><td>120 GB</td><td>1,000</td></tr>
</table>
<p>גם מכונה עם 120 GB מתחילה רק ב-1,000. אפשר להעלות את המספר, אבל כל חיבור עולה בזיכרון. <strong>Managed Connection Pooling</strong> (ב-Enterprise Plus) הוא התשובה הטובה יותר כשהרבה clients חולקים מעט חיבורים. זה pooler על port משלו, ב-transaction mode כברירת מחדל, ואפשר גם session mode. ל-transaction mode יש אותם כללים כמו ב-PgBouncer: session advisory locks, <code>SET</code> מחוץ לטרנזקציה וחלק מהשימושים ב-prepared statements נשברים.</p>
<p>יש לנו את הבחירות. בוא ניצור את ה-instance.</p>`
      )
    },
    {
      h: t("An instance you can lose and get back", "instance שאפשר לאבד ולהחזיר"),
      body: t(
`<p>The first command is long because it answers most of the meeting at once. Look for four things: <code>REGIONAL</code>, <code>--no-assign-ip</code>, the PITR days and the maintenance window:</p>
<pre># Private-IP-only PostgreSQL, HA, PITR, maintenance window, IAM auth on
$ gcloud sql instances create orders-db --database-version POSTGRES_17 \\
    --edition enterprise-plus --tier db-perf-optimized-N-4 --region europe-west1 \\
    --availability-type REGIONAL --network projects/contoso-prod/global/networks/prod-vpc \\
    --no-assign-ip --storage-auto-increase --storage-auto-increase-limit 2000 \\
    --backup-start-time 02:00 --enable-point-in-time-recovery --retained-transaction-log-days 14 \\
    --maintenance-window-day SUN --maintenance-window-hour 3 \\
    --database-flags cloudsql.iam_authentication=on --deletion-protection

$ gcloud sql users create api-sa@contoso-prod.iam --instance orders-db --type cloud_iam_service_account
$ gcloud sql instances patch orders-db \\
    --deny-maintenance-period-start-date 2026-11-20 --deny-maintenance-period-end-date 2027-01-05 \\
    --deny-maintenance-period-time 00:00:00
$ gcloud sql instances create orders-db-ro --master-instance-name orders-db --region europe-west1
$ gcloud sql backups list --instance orders-db
$ gcloud sql instances clone orders-db orders-db-restore-1 --point-in-time 2026-12-13T08:41:00Z

# Local access through the Auth Proxy: IAM-authorized, TLS 1.3, no authorized networks
$ cloud-sql-proxy --private-ip --auto-iam-authn contoso-prod:europe-west1:orders-db --port 5432 &amp;
$ psql "host=127.0.0.1 user=me@contoso.com dbname=orders"</pre>
<p>The instance has a standby in a second zone, no public address, 14 days of recovery and a quiet hour on Sunday. The patch blocks maintenance during the holiday season. Then comes a read replica. The <code>clone --point-in-time</code> line is the answer to the deleted table: it builds a new instance with the data as it was at 08:41. The last two lines connect from your laptop through the Auth Proxy, with your own Google identity and no password.</p>
<p>The same instance in Terraform. Everything important is under <code>settings</code>:</p>
<pre>resource "google_sql_database_instance" "orders" {
  name                = "orders-db"
  database_version    = "POSTGRES_17"
  region              = "europe-west1"
  deletion_protection = true

  settings {
    edition           = "ENTERPRISE_PLUS"
    tier              = "db-perf-optimized-N-4"
    availability_type = "REGIONAL"
    disk_autoresize       = true
    disk_autoresize_limit = 2000
    ip_configuration {
      ipv4_enabled    = false
      private_network = google_compute_network.prod.id
      ssl_mode        = "ENCRYPTED_ONLY"
    }
    backup_configuration {
      enabled                        = true
      start_time                     = "02:00"
      point_in_time_recovery_enabled = true
      transaction_log_retention_days = 14
    }
    maintenance_window {
      day          = 7
      hour         = 3
      update_track = "stable"
    }
    database_flags {
      name  = "cloudsql.iam_authentication"
      value = "on"
    }
  }
}</pre>
<p><code>ipv4_enabled = false</code> and <code>ssl_mode</code> close the network side, and <code>deletion_protection</code> stops a careless <code>destroy</code>.</p>
<p>An application can connect in the same way, with a library in place of the proxy. Note that there's no password in this code, and look at the size of the pool:</p>
<pre>from google.cloud.sql.connector import Connector, IPTypes
import sqlalchemy

connector = Connector(ip_type=IPTypes.PRIVATE, refresh_strategy="lazy")
engine = sqlalchemy.create_engine(
    "postgresql+pg8000://",
    creator=lambda: connector.connect("contoso-prod:europe-west1:orders-db", "pg8000",
                                      user="api-sa@contoso-prod.iam", db="orders",
                                      enable_iam_auth=True),
    pool_size=5, max_overflow=2, pool_pre_ping=True)</pre>
<p>The connector gets a short-lived token for the service account and opens an encrypted connection. Each process keeps up to 5 connections, and 2 more under pressure. That small number is deliberate, as we'll see next.</p>`,
`<p>הפקודה הראשונה ארוכה כי היא עונה על רוב הישיבה בבת אחת. חפש ארבעה דברים: <code>REGIONAL</code>, <code>--no-assign-ip</code>, ימי ה-PITR וחלון ה-maintenance:</p>
<pre># Private-IP-only PostgreSQL, HA, PITR, maintenance window, IAM auth on
$ gcloud sql instances create orders-db --database-version POSTGRES_17 \\
    --edition enterprise-plus --tier db-perf-optimized-N-4 --region europe-west1 \\
    --availability-type REGIONAL --network projects/contoso-prod/global/networks/prod-vpc \\
    --no-assign-ip --storage-auto-increase --storage-auto-increase-limit 2000 \\
    --backup-start-time 02:00 --enable-point-in-time-recovery --retained-transaction-log-days 14 \\
    --maintenance-window-day SUN --maintenance-window-hour 3 \\
    --database-flags cloudsql.iam_authentication=on --deletion-protection

$ gcloud sql users create api-sa@contoso-prod.iam --instance orders-db --type cloud_iam_service_account
$ gcloud sql instances patch orders-db \\
    --deny-maintenance-period-start-date 2026-11-20 --deny-maintenance-period-end-date 2027-01-05 \\
    --deny-maintenance-period-time 00:00:00
$ gcloud sql instances create orders-db-ro --master-instance-name orders-db --region europe-west1
$ gcloud sql backups list --instance orders-db
$ gcloud sql instances clone orders-db orders-db-restore-1 --point-in-time 2026-12-13T08:41:00Z

# Local access through the Auth Proxy: IAM-authorized, TLS 1.3, no authorized networks
$ cloud-sql-proxy --private-ip --auto-iam-authn contoso-prod:europe-west1:orders-db --port 5432 &amp;
$ psql "host=127.0.0.1 user=me@contoso.com dbname=orders"</pre>
<p>ל-instance יש standby ב-zone שני, אין לו כתובת ציבורית, יש לו 14 ימים של שחזור ושעה שקטה ביום ראשון. ה-patch חוסם maintenance בעונת החגים. אחריו מגיע read replica. השורה <code>clone --point-in-time</code> היא התשובה לטבלה שנמחקה: היא בונה instance חדש עם המידע כמו שהיה ב-08:41. שתי השורות האחרונות מתחברות מהמחשב שלך דרך ה-Auth Proxy, עם זהות Google שלך ובלי סיסמה.</p>
<p>אותו instance ב-Terraform. כל מה שחשוב נמצא תחת <code>settings</code>:</p>
<pre>resource "google_sql_database_instance" "orders" {
  name                = "orders-db"
  database_version    = "POSTGRES_17"
  region              = "europe-west1"
  deletion_protection = true

  settings {
    edition           = "ENTERPRISE_PLUS"
    tier              = "db-perf-optimized-N-4"
    availability_type = "REGIONAL"
    disk_autoresize       = true
    disk_autoresize_limit = 2000
    ip_configuration {
      ipv4_enabled    = false
      private_network = google_compute_network.prod.id
      ssl_mode        = "ENCRYPTED_ONLY"
    }
    backup_configuration {
      enabled                        = true
      start_time                     = "02:00"
      point_in_time_recovery_enabled = true
      transaction_log_retention_days = 14
    }
    maintenance_window {
      day          = 7
      hour         = 3
      update_track = "stable"
    }
    database_flags {
      name  = "cloudsql.iam_authentication"
      value = "on"
    }
  }
}</pre>
<p><code>ipv4_enabled = false</code> ו-<code>ssl_mode</code> סוגרים את צד הרשת, ו-<code>deletion_protection</code> עוצר <code>destroy</code> לא זהיר.</p>
<p>גם אפליקציה יכולה להתחבר באותה דרך, עם ספרייה במקום ה-proxy. שים לב שאין סיסמה בקוד הזה, והסתכל על גודל ה-pool:</p>
<pre>from google.cloud.sql.connector import Connector, IPTypes
import sqlalchemy

connector = Connector(ip_type=IPTypes.PRIVATE, refresh_strategy="lazy")
engine = sqlalchemy.create_engine(
    "postgresql+pg8000://",
    creator=lambda: connector.connect("contoso-prod:europe-west1:orders-db", "pg8000",
                                      user="api-sa@contoso-prod.iam", db="orders",
                                      enable_iam_auth=True),
    pool_size=5, max_overflow=2, pool_pre_ping=True)</pre>
<p>ה-connector מקבל token קצר-חיים בשביל ה-service account ופותח חיבור מוצפן. כל תהליך מחזיק עד 5 חיבורים, ועוד 2 תחת לחץ. המספר הקטן הזה הוא בכוונה, ומיד נראה למה.</p>`
      )
    },
    {
      h: t("Connecting: which path, and who are you?", "להתחבר: באיזו דרך, ומי אתה?"),
      body: t(
`<p>A connection needs a network path and an identity. Start with the path. In the table, look at when each one stops working well:</p>
<table>
<tr><th>Path</th><th>How it works</th><th>Use when</th></tr>
<tr><td><strong>Private IP</strong> (private services access)</td><td>VPC peering to Google's service-producer network; you reserve an IP range for it</td><td>Default choice inside one VPC or Shared VPC. Not transitive: peered or on-prem networks need extra routing</td></tr>
<tr><td><strong>Private Service Connect</strong></td><td>An endpoint (an IP in <em>your</em> subnet) points to the instance's service attachment; allowed projects are listed on the instance</td><td>Many VPCs or projects, overlapping ranges, no peering wanted; Enterprise Plus write endpoints</td></tr>
<tr><td><strong>Public IP + authorized networks</strong></td><td>Internet-reachable IP, allow-list of CIDRs</td><td>Avoid. If you must have a public IP, use it only through the Auth Proxy or connectors with <em>no</em> authorized networks</td></tr>
</table>
<p>For one VPC, private IP is the simple choice. As soon as a second VPC or an on-prem network must reach the database, remember that peering isn't transitive, and look at Private Service Connect.</p>
<p>On top of the path comes the identity. The <strong>Auth Proxy</strong> and the <strong>language connectors</strong> (Python, Java, Go, Node) authorize each connection with IAM (<code>roles/cloudsql.client</code>) and wrap it in TLS 1.3, with certificates that rotate by themselves. They use ports 443 (API) and 3307 (data), and you manage no CA files and no lists of IPs. On GKE the proxy runs as a sidecar. Cloud Run has a built-in Cloud SQL connection.</p>
<p><strong>IAM database authentication</strong> then removes the password. A database user is linked to a Google user, group or service account, and logs in with a short-lived OAuth token. In <em>automatic</em> mode the proxy or connector gets the token for you. In <em>manual</em> mode you pass it as the password. You still give SQL permissions with <code>GRANT</code>, and users of an IAM group inherit them from the group.</p>
<p>A few settings complete the picture. Enforce TLS with <code>ssl_mode = ENCRYPTED_ONLY</code>, or <code>TRUSTED_CLIENT_CERTIFICATE_REQUIRED</code>, and keep <code>deletion_protection</code> on. <strong>CMEK</strong> encrypts the disk and the backups with your own KMS key. You choose it at creation, the key is in the same region, and if it's disabled the instance stops. There's <strong>no superuser</strong>: <code>cloudsqlsuperuser</code> comes close, but it can't touch the filesystem or Google's own replication slots, and some extensions and flags are allowed only from a list.</p>
<p>And here is the third question of the meeting, in numbers:</p>
<blockquote>⚠️ Production tip: Cloud Run's built-in Cloud SQL connection caps each instance at 100 connections to the database. 200 Cloud Run instances × 100 is 20,000 possible connections against a <code>max_connections</code> of 800. Set pool sizes and <code>max-instances</code> so their product fits, or put managed pooling in between.</blockquote>
<p>Multiply before you deploy: instances × pool size must stay below <code>max_connections</code>. With our pool of 5 plus 2 extra, 50 Cloud Run instances can open 350. The background on why more connections don't make a database faster is in <a href="#/lesson/db-workers-threads-pools">Workers Inside Databases</a>.</p>
<p>Two questions are still open, the failed zone and the deleted table.</p>`,
`<p>חיבור צריך נתיב ברשת וזהות. נתחיל מהנתיב. בטבלה, הסתכל מתי כל אחד מפסיק להתאים:</p>
<table>
<tr><th>דרך</th><th>איך זה עובד</th><th>מתי להשתמש</th></tr>
<tr><td><strong>Private IP</strong> (private services access)</td><td>VPC peering לרשת ה-service producer של Google; שומרים לזה טווח IP</td><td>הבחירה הרגילה בתוך VPC אחד או Shared VPC. לא טרנזיטיבי: רשתות ב-peering או on-prem צריכות routing נוסף</td></tr>
<tr><td><strong>Private Service Connect</strong></td><td>Endpoint (כתובת IP ב-subnet <em>שלך</em>) שמצביע על ה-service attachment של ה-instance; ה-projects המורשים רשומים על ה-instance</td><td>הרבה VPCs או projects, טווחים חופפים, כשלא רוצים peering; write endpoints של Enterprise Plus</td></tr>
<tr><td><strong>Public IP ועוד authorized networks</strong></td><td>IP שנגיש מהאינטרנט, ורשימת CIDRs מורשים</td><td>להימנע. אם חייבים IP ציבורי, משתמשים בו רק דרך ה-Auth Proxy או connectors, <em>בלי</em> authorized networks</td></tr>
</table>
<p>ל-VPC אחד, private IP הוא הבחירה הפשוטה. ברגע ש-VPC שני או רשת on-prem צריכים להגיע ל-database, זכור ש-peering הוא לא טרנזיטיבי, ובדוק את Private Service Connect.</p>
<p>מעל הנתיב מגיעה הזהות. ה-<strong>Auth Proxy</strong> וה-<strong>connectors לשפות</strong> (Python, Java, Go, Node) מאשרים כל חיבור עם IAM (<code>roles/cloudsql.client</code>) ועוטפים אותו ב-TLS 1.3, עם תעודות שמתחלפות לבד. הם משתמשים ב-port 443 (ל-API) וב-port 3307 (למידע), ואתה לא מנהל קבצי CA או רשימות IP. ב-GKE ה-proxy רץ כ-sidecar. ב-Cloud Run יש חיבור מובנה ל-Cloud SQL.</p>
<p>אחר כך <strong>IAM database authentication</strong> מבטל את הסיסמה. משתמש ב-database מקושר למשתמש, לקבוצה או ל-service account של Google, ונכנס עם OAuth token קצר-חיים. במצב <em>automatic</em> ה-proxy או ה-connector מביא את ה-token בשבילך. במצב <em>manual</em> אתה מעביר אותו בתור הסיסמה. הרשאות SQL עדיין נותנים עם <code>GRANT</code>, ומשתמשים של קבוצת IAM יורשים אותן מהקבוצה.</p>
<p>כמה הגדרות משלימות את התמונה. אכוף TLS עם <code>ssl_mode = ENCRYPTED_ONLY</code>, או <code>TRUSTED_CLIENT_CERTIFICATE_REQUIRED</code>, והשאר את <code>deletion_protection</code> דלוק. <strong>CMEK</strong> מצפין את הדיסק ואת הגיבויים עם מפתח KMS משלך. בוחרים בו ביצירה, המפתח באותו region, ואם מכבים אותו ה-instance נעצר. <strong>אין superuser</strong>: המשתמש <code>cloudsqlsuperuser</code> מתקרב, אבל הוא לא יכול לגעת במערכת הקבצים או ב-replication slots של Google, וחלק מה-extensions וה-flags מותרים רק מתוך רשימה.</p>
<p>והנה השאלה השלישית מהישיבה, במספרים:</p>
<blockquote>⚠️ טיפ לפרודקשן: החיבור המובנה של Cloud Run ל-Cloud SQL מגביל כל instance ל-100 חיבורים ל-DB. 200 instances של Cloud Run כפול 100 זה 20,000 חיבורים אפשריים מול <code>max_connections</code> של 800. תקבע גודל pool ו-<code>max-instances</code> כך שהמכפלה נכנסת, או תשים pooling מנוהל באמצע.</blockquote>
<p>הכפל לפני ה-deploy: מספר ה-instances כפול גודל ה-pool חייב להישאר מתחת ל-<code>max_connections</code>. עם ה-pool שלנו, 5 ועוד 2 תחת לחץ, 50 instances של Cloud Run יכולים לפתוח 350. הרקע, למה עוד חיבורים לא הופכים database למהיר יותר, נמצא בשיעור <a href="#/lesson/db-workers-threads-pools">workers בתוך databases</a>.</p>
<p>שתי שאלות עדיין פתוחות, ה-zone שנפל והטבלה שנמחקה.</p>`
      )
    },
    {
      h: t("A failed zone, a lost region, a deleted table", "zone שנפל, region שאבד, טבלה שנמחקה"),
      body: t(
`<p>Each of these three needs a different protection, and none of them covers for another.</p>
<p><strong>A failed zone</strong> is the job of HA (availability type <code>REGIONAL</code>). The primary is in zone A and a standby in zone B, and every write reaches both disks before the commit, so nothing is lost (RPO 0). Heartbeats run every second. When several are missed, the standby takes over the same IP. Expect about 60 seconds without a database. The standby answers no reads and costs about as much as the primary. You can move back later, when it suits you.</p>
<p><strong>A lost region</strong> needs a cross-region <strong>read replica</strong>. Replicas are asynchronous, they can be in the same region or another, and they can cascade. They also take read traffic. Promoting one is a manual step with no way back, and you lose whatever hadn't arrived yet, so the RPO is the replica lag. Enterprise Plus adds <strong>advanced DR</strong>: a chosen DR replica with switchover and failover, and a write endpoint, a DNS name that follows the primary so that applications keep their connection string.</p>
<p><strong>A deleted table</strong> is replicated at once to the standby and to every replica, so only backups help. There are daily automated backups, on-demand ones that stay until you delete them, and PITR from the transaction logs, up to 7 days on Enterprise and 35 on Enterprise Plus. A clone to a point in time has a <em>new IP</em>, so practise <code>clone --point-in-time</code> before you need it. If you delete the whole instance, its automated backups go with it, unless you enabled retained backups. <strong>Enhanced backups</strong> (the Backup and DR service) add enforced retention in a separate vault project.</p>
<p><strong>Maintenance</strong> is the downtime you can plan. Choose a weekly one-hour window and an update track (<code>week1</code>, <code>week2</code> or <code>week5</code>, which mean 7-14, 15-21 or 35-42 days after the notification), and deny periods of up to 90 days for freezes. Put staging on an earlier track than production. If you set nothing, Google uses its default window, on a weekday night or a weekend in the instance's time zone.</p>
<p><strong>The bill</strong> is mostly vCPU and memory per hour. HA doubles that line, and storage too. Then come backups larger than the instance, egress to cross-region replicas, and the premium of Enterprise Plus. Committed use discounts help for instances that always run. The surprises are development instances that run all weekend (stop them, or use shared-core), a disk that grew after one bulk load or a log table that nobody cleaned, and a full-size replica in another region "just in case".</p>
<p><strong>Alert on</strong> CPU above 80% for a while, on disk usage and the auto-increase limit, and on <code>postgresql.num_backends</code> against <code>max_connections</code>. Add replica lag (<code>replication/replica_lag</code>), the age of transaction IDs in PostgreSQL (wraparound), and failed backups.</p>`,
`<p>כל אחד משלושת המקרים צריך הגנה אחרת, ואף הגנה לא מכסה על האחרת.</p>
<p><strong>Zone שנפל</strong> הוא התפקיד של HA (availability type בשם <code>REGIONAL</code>). ה-primary נמצא ב-zone A וה-standby ב-zone B, וכל כתיבה מגיעה לשני הדיסקים לפני ה-commit, ולכן שום דבר לא הולך לאיבוד (RPO 0). בכל שנייה נשלח heartbeat. כשכמה מהם חסרים, ה-standby לוקח את אותו IP. צפה לבערך 60 שניות בלי database. ה-standby לא עונה לקריאות ועולה בערך כמו ה-primary. אפשר לחזור אחר כך, כשנוח לך.</p>
<p><strong>Region שאבד</strong> צריך <strong>read replica</strong> ב-region אחר. ה-replicas אסינכרוניים, הם יכולים להיות באותו region או באחר, ואפשר לשרשר אותם. הם גם מקבלים תעבורת קריאה. ה-promote של replica הוא צעד ידני בלי דרך חזרה, ומאבדים את מה שעוד לא הגיע, ולכן ה-RPO הוא ה-replica lag. Enterprise Plus מוסיף <strong>advanced DR</strong>: replica אחד שנבחר ל-DR, עם switchover ו-failover, ו-write endpoint, שם DNS שעוקב אחרי ה-primary כדי שהאפליקציות ישאירו את אותו connection string.</p>
<p><strong>טבלה שנמחקה</strong> משוכפלת מיד ל-standby ולכל replica, ולכן רק גיבויים עוזרים. יש גיבויים אוטומטיים יומיים, גיבויים לפי דרישה שנשארים עד שמוחקים אותם, ו-PITR מתוך ה-transaction logs, עד 7 ימים ב-Enterprise ועד 35 ב-Enterprise Plus. ל-clone לנקודת זמן יש <em>IP חדש</em>, אז תרגל <code>clone --point-in-time</code> לפני שתצטרך אותו. אם מוחקים את כל ה-instance, הגיבויים האוטומטיים שלו נמחקים איתו, אלא אם הדלקת retained backups. <strong>Enhanced backups</strong> (השירות Backup and DR) מוסיפים retention נאכף בפרויקט vault נפרד.</p>
<p><strong>Maintenance</strong> הוא ה-downtime שאפשר לתכנן. בחר חלון שבועי של שעה ו-update track (<code>week1</code>, <code>week2</code> או <code>week5</code>, כלומר 7 עד 14, 15 עד 21 או 35 עד 42 ימים אחרי ההודעה), ותקופות חסימה של עד 90 יום ל-freeze. שים את staging על track מוקדם יותר מפרודקשן. אם לא הגדרת כלום, Google משתמשת בחלון ברירת המחדל שלה, בלילה באמצע השבוע או בסוף השבוע, לפי אזור הזמן של ה-instance.</p>
<p><strong>החשבון</strong> הוא בעיקר vCPU וזיכרון לשעה. HA מכפיל את השורה הזאת, וגם את האחסון. אחר כך מגיעים גיבויים גדולים מה-instance, egress ל-replicas ב-regions אחרים, והתוספת של Enterprise Plus. Committed use discounts עוזרים ל-instances שרצים תמיד. ההפתעות הן instances של פיתוח שרצים כל סוף השבוע (עצור אותם, או השתמש ב-shared-core), דיסק שגדל אחרי טעינה גדולה אחת או טבלת logs שאף אחד לא ניקה, ו-replica בגודל מלא ב-region אחר "ליתר ביטחון".</p>
<p><strong>הגדר התראות</strong> על CPU מעל 80% לאורך זמן, על ניצול הדיסק והגבול של הגדילה האוטומטית, ועל <code>postgresql.num_backends</code> מול <code>max_connections</code>. הוסף replica lag (<code>replication/replica_lag</code>), את הגיל של transaction IDs ב-PostgreSQL (wraparound), וגיבויים שנכשלו.</p>`
      )
    },
    {
      h: t("If you come from RDS or Azure", "אם אתה מגיע מ-RDS או מ-Azure"),
      body: t(
`<p>The model is similar everywhere, a VM with a disk. The differences that surprise people are in the rows about HA and private IP:</p>
<table>
<tr><th>Cloud SQL feature</th><th>AWS</th><th>Azure</th><th>Key difference</th></tr>
<tr><td>Cloud SQL (MySQL / PostgreSQL / SQL Server)</td><td>RDS</td><td>Azure Database for PostgreSQL / MySQL Flexible Server, Azure SQL Managed Instance</td><td>Similar VM-plus-disk model everywhere</td></tr>
<tr><td>HA (regional, synchronous standby)</td><td>RDS Multi-AZ (instance or cluster with 2 readable standbys)</td><td>Zone-redundant HA</td><td>RDS Multi-AZ cluster standbys serve reads; Cloud SQL's standby doesn't</td></tr>
<tr><td>AlloyDB</td><td>Aurora PostgreSQL</td><td>No direct equivalent; Flexible Server is the closest</td><td>AlloyDB and Aurora separate compute from replicated storage</td></tr>
<tr><td>Auth Proxy + IAM DB auth</td><td>RDS IAM authentication, RDS Proxy</td><td>Microsoft Entra authentication</td><td>Cloud SQL connectors also handle TLS and authorization per connection</td></tr>
<tr><td>Managed Connection Pooling</td><td>RDS Proxy (separate, billed per vCPU)</td><td>Built-in PgBouncer on Flexible Server</td><td>Cloud SQL's is Enterprise Plus only</td></tr>
<tr><td>Private IP / PSC</td><td>VPC subnets, PrivateLink</td><td>VNet injection, private endpoints</td><td>Cloud SQL private IP rides on VPC peering, which isn't transitive</td></tr>
</table>
<p>On an RDS Multi-AZ cluster the standbys answer reads. Here the standby doesn't, so an application that relied on them needs a read replica.</p>
<p><strong>To migrate from RDS</strong>, Database Migration Service copies PostgreSQL or MySQL continuously into Cloud SQL and ends with a short cut-over. Parameter groups become database flags, RDS Proxy becomes managed pooling or pools in the application, and IAM authentication becomes Cloud SQL IAM users. Rehearse a PITR restore before you call it done.</p>
<p>Back to the meeting. If a zone fails we're down for about a minute and lose nothing, because the instance is <code>REGIONAL</code>. If somebody deletes a table, we clone the database to the minute before, and we've practised it. And the connections run out because instances × pool size is larger than <code>max_connections</code>, so we limit both or add pooling. The sentence to remember is that a replica isn't a backup, and a standby isn't a replica.</p>
<p>Continue with <a href="#/lesson/db-restore-runbook">the restore runbook</a> to turn the clone command into a drill, or with <a href="#/lesson/staff-postgres-at-scale">PostgreSQL at Scale</a> when the database itself becomes the bottleneck.</p>`,
`<p>המודל דומה בכל מקום, VM עם דיסק. ההבדלים שמפתיעים אנשים נמצאים בשורות של HA ושל private IP:</p>
<table>
<tr><th>יכולת ב-Cloud SQL</th><th>AWS</th><th>Azure</th><th>ההבדל המרכזי</th></tr>
<tr><td>Cloud SQL (MySQL / PostgreSQL / SQL Server)</td><td>RDS</td><td>Azure Database for PostgreSQL / MySQL Flexible Server, Azure SQL Managed Instance</td><td>מודל דומה של VM ודיסק בכל מקום</td></tr>
<tr><td>HA (אזורי, standby סינכרוני)</td><td>RDS Multi-AZ (instance, או cluster עם 2 standbys קריאים)</td><td>Zone-redundant HA</td><td>ב-RDS Multi-AZ cluster ה-standbys משרתים קריאות; ב-Cloud SQL ה-standby לא</td></tr>
<tr><td>AlloyDB</td><td>Aurora PostgreSQL</td><td>אין מקביל ישיר; Flexible Server הכי קרוב</td><td>ב-AlloyDB וב-Aurora ה-compute מופרד מ-storage משוכפל</td></tr>
<tr><td>Auth Proxy ו-IAM DB auth</td><td>RDS IAM authentication, RDS Proxy</td><td>Microsoft Entra authentication</td><td>ה-connectors של Cloud SQL מטפלים גם ב-TLS ובהרשאה לכל חיבור</td></tr>
<tr><td>Managed Connection Pooling</td><td>RDS Proxy (נפרד, ומחויב לפי vCPU)</td><td>PgBouncer מובנה ב-Flexible Server</td><td>ב-Cloud SQL זה רק ב-Enterprise Plus</td></tr>
<tr><td>Private IP / PSC</td><td>Subnets של VPC, PrivateLink</td><td>VNet injection, private endpoints</td><td>ה-private IP של Cloud SQL רוכב על VPC peering, שאינו טרנזיטיבי</td></tr>
</table>
<p>ב-RDS Multi-AZ cluster ה-standbys עונים לקריאות. כאן ה-standby לא עונה, ולכן אפליקציה שהסתמכה עליהם צריכה read replica.</p>
<p><strong>במעבר מ-RDS</strong>, Database Migration Service מעתיק PostgreSQL או MySQL ברציפות לתוך Cloud SQL ומסיים ב-cut-over קצר. Parameter groups הופכים ל-database flags, RDS Proxy הופך ל-pooling מנוהל או ל-pools באפליקציה, ו-IAM authentication הופך למשתמשי IAM ב-Cloud SQL. תרגל שחזור PITR לפני שאתה מכריז שסיימת.</p>
<p>נחזור לישיבה. אם zone נופל אנחנו למטה בערך דקה ולא מאבדים כלום, כי ה-instance הוא <code>REGIONAL</code>. אם מישהו מוחק טבלה, אנחנו עושים clone של ה-database לדקה שלפני, וכבר תרגלנו את זה. והחיבורים נגמרים כי מספר ה-instances כפול גודל ה-pool גדול מ-<code>max_connections</code>, ולכן מגבילים את שניהם או מוסיפים pooling. המשפט לזכור הוא ש-replica הוא לא גיבוי, ו-standby הוא לא replica.</p>
<p>המשך ל<a href="#/lesson/db-restore-runbook">מדריך השחזור</a> כדי להפוך את פקודת ה-clone לתרגיל, או ל-<a href="#/lesson/staff-postgres-at-scale">PostgreSQL ב-scale</a> כשה-database עצמו הופך לצוואר הבקבוק.</p>`
      )
    }
  ],
  diagram:
`app (Cloud Run / GKE)
  | Cloud SQL connector or Auth Proxy: IAM check (cloudsql.client) + TLS 1.3, IAM DB login token
  v
private IP (VPC peering)  or  PSC endpoint in your subnet  [public IP: avoid]
  |
  v
+---------------- region europe-west1 (availability type REGIONAL) ----------------+
|  zone b: PRIMARY  --sync write to both zones' disks-->  zone c: STANDBY (no reads) |
|     |  failover ~60 s, same IP                                                     |
|     +--async--> read replica (zone d)                                              |
+-------|----------------------------------------------------------------------------+
        +--async--> cross-region replica (europe-west4)  -- manual promote = DR, RPO = lag

backups: daily automated + on-demand  |  PITR: logs 7 d (Enterprise) / 35 d (Enterprise Plus)
maintenance: weekly 1-hour window + track week1/week2/week5 + deny period up to 90 days`,
  handsOn: [
    { cmd: "gcloud sql instances describe <instance> --format 'yaml(settings.edition,settings.availabilityType,settings.ipConfiguration,settings.backupConfiguration,settings.maintenanceWindow)'", what: t("Audit edition, HA, network exposure, backups/PITR and maintenance settings in one shot.", "בודק בבת אחת edition, HA, חשיפה ברשת, גיבויים ו-PITR והגדרות maintenance.") },
    { cmd: "cloud-sql-proxy --private-ip --auto-iam-authn <project>:<region>:<instance> --port 5432", what: t("Connect from your machine with IAM authorization, TLS and an IAM login, without authorized networks or passwords.", "מתחבר מהמחשב שלך עם הרשאת IAM, TLS והתחברות IAM, בלי authorized networks ובלי סיסמאות.") },
    { cmd: "gcloud sql instances clone <instance> <instance>-pitr --point-in-time <RFC3339 time>", what: t("Rehearse point-in-time recovery into a new instance; note the new IP.", "מתרגל point-in-time recovery ל-instance חדש; שים לב ל-IP החדש.") },
    { cmd: "gcloud sql instances failover <instance>", what: t("Trigger an HA failover in staging and measure how long your app is really down.", "מפעיל failover של HA ב-staging ומודד כמה זמן האפליקציה שלך באמת למטה.") },
    { cmd: "psql -c \"SELECT count(*), state FROM pg_stat_activity GROUP BY state;\"", what: t("See how many connections are active vs idle before you tune pools or max_connections.", "רואה כמה חיבורים פעילים וכמה idle לפני שמכווננים pools או max_connections.") }
  ],
  mnemonic: t(
    "Plus = four nines, sub-second maintenance, 35 days of PITR, pooling. HA = sync to a second zone, ~60 s, standby doesn't read. Replicas are async. Connect with Proxy + IAM, never public. Disks only grow on their own.",
    "Plus = ארבע תשיעיות, maintenance של פחות משנייה, 35 יום PITR ו-pooling. HA = סינכרוני ל-zone שני, ~60 שניות, וה-standby לא קורא. Replicas אסינכרוניים. מתחברים עם Proxy ו-IAM, אף פעם לא ציבורי. דיסקים גדלים לבד, אבל לא קטנים לבד."
  ),
  pitfalls: [
    t("Assuming the HA standby can serve reads or that read replicas are HA: the standby is invisible, replicas are async and promoting one is a manual, one-way step.", "להניח שה-standby של HA יכול לשרת קריאות או ש-read replicas הם HA: ה-standby שקוף, ה-replicas אסינכרוניים, ו-promote ל-replica הוא צעד ידני וחד-כיווני."),
    t("Public IP with 0.0.0.0/0 in authorized networks 'to make Cloud Run work': use private IP, PSC or the connectors instead.", "IP ציבורי עם 0.0.0.0/0 ב-authorized networks 'כדי ש-Cloud Run יעבוד': במקום זה משתמשים ב-private IP, ב-PSC או ב-connectors."),
    t("Letting storage auto-increase without a limit: a one-off import or log explosion grows the disk forever, and shrinking requires downtime.", "לתת ל-storage לגדול אוטומטית בלי limit: ייבוא חד-פעמי או התפוצצות של לוגים מגדילים את הדיסק לתמיד, והקטנה דורשת downtime."),
    t("No maintenance window or deny period: an Enterprise instance restarts for up to ~30 seconds in the middle of a launch or Black Friday.", "בלי maintenance window ובלי deny period: instance של Enterprise עושה restart של עד ~30 שניות באמצע השקה או Black Friday.")
  ],
  interview: [
    { q: t("Your Cloud SQL PostgreSQL hits 'remaining connection slots are reserved' during traffic spikes from Cloud Run. Walk through the fix.", "ה-PostgreSQL שלך ב-Cloud SQL מגיע ל-'remaining connection slots are reserved' בזמן קפיצות traffic מ-Cloud Run. תעבור על התיקון."),
      a: t("Do the math: max-instances × per-instance pool size must fit under max_connections minus reserved slots. Lower the pool per instance (2-5 is plenty at concurrency 80 for short queries), cap Cloud Run max-instances, and check pg_stat_activity for idle-in-transaction leaks. If you still need more clients than the database can hold, use Managed Connection Pooling (Enterprise Plus) in transaction mode, or PgBouncer. Raising max_connections or the tier is the last resort, since each backend costs memory.", "עושים חשבון: max-instances כפול גודל ה-pool לכל instance חייב להיכנס מתחת ל-max_connections פחות ה-slots השמורים. מקטינים את ה-pool לכל instance (2-5 מספיק ב-concurrency של 80 עם queries קצרים), מגבילים את max-instances ב-Cloud Run, ובודקים ב-pg_stat_activity דליפות של idle in transaction. אם עדיין צריך יותר clients ממה שה-DB מחזיק, משתמשים ב-Managed Connection Pooling (Enterprise Plus) במצב transaction, או ב-PgBouncer. להגדיל את max_connections או את ה-tier זה המוצא האחרון, כי כל backend עולה זיכרון.") },
    { q: t("Design DR for an orders database on Cloud SQL with RPO under 5 minutes and RTO under 30 minutes across regions.", "תתכנן DR ל-DB של הזמנות על Cloud SQL עם RPO מתחת ל-5 דקות ו-RTO מתחת ל-30 דקות בין regions."),
      a: t("Regional HA in the primary region for zone failures (RPO 0, ~1 minute). A cross-region read replica in a second region for regional failure, with replica lag alerting well under 5 minutes. On Enterprise Plus use advanced DR: a designated DR replica with switchover and the write endpoint so apps follow automatically. Otherwise script promote + DNS/connection update and run it as a drill. Keep backups and PITR, with retained or enhanced backups in another project for the 'someone deleted the instance' case.", "HA אזורי ב-region הראשי לנפילות zone (RPO של 0, בערך דקה). Read replica ב-region שני לנפילת region, עם התראה על lag של replica הרבה מתחת ל-5 דקות. ב-Enterprise Plus משתמשים ב-DR מתקדם: replica ייעודי ל-DR עם switchover ועם ה-write endpoint, כך שהאפליקציות עוקבות לבד. אחרת כותבים script ל-promote ולעדכון DNS או connection, ומריצים אותו כתרגיל. שומרים גיבויים ו-PITR, עם retained backups או enhanced backups ב-project אחר למקרה ש'מישהו מחק את ה-instance'.") },
    { q: t("When would you move from Cloud SQL to AlloyDB or Spanner?", "מתי תעבור מ-Cloud SQL ל-AlloyDB או ל-Spanner?"),
      a: t("AlloyDB when you're still happy with one PostgreSQL primary but need more read scale, faster failover, analytics on live data with the columnar engine, or bigger machines, and can pay for it. Spanner when one primary can't take the writes, you need multi-region strong consistency or 99.999%, and you can adapt schema and queries (interleaving, no sequential primary keys). If the issue is connections or slow queries, fix those first: neither migration solves a missing index.", "AlloyDB כשאתה עדיין בסדר עם primary אחד של PostgreSQL, אבל צריך יותר scale לקריאות, failover מהיר יותר, אנליטיקה על מידע חי עם ה-columnar engine או מכונות גדולות יותר, ויכול לשלם על זה. Spanner כש-primary אחד לא עומד בכתיבות, כשצריך consistency חזק בין regions או 99.999%, וכשאפשר להתאים את ה-schema וה-queries (interleaving, בלי primary keys רציפים). אם הבעיה היא חיבורים או queries איטיים, מתקנים קודם אותם: אף מיגרציה לא פותרת index חסר.") }
  ],
  quiz: [
    { q: t("What does Cloud SQL HA (availability type REGIONAL) give you?", "מה נותן HA של Cloud SQL (availability type REGIONAL)?"),
      options: [t("A readable standby in another region", "Standby קריא ב-region אחר"), t("A standby in a second zone with synchronous disk replication and ~60 s failover", "Standby ב-zone שני עם replication סינכרוני לדיסק ו-failover של ~60 שניות"), t("Two primaries that both accept writes", "שני primaries ששניהם מקבלים כתיבות"), t("Automatic cross-region failover with zero downtime", "Failover אוטומטי בין regions בלי downtime")],
      answer: 1,
      explain: t("Writes go to both zones' disks before commit; the standby takes the same IP on failover. It serves no reads and stays in the same region.", "כתיבות מגיעות לדיסקים בשני ה-zones לפני commit; ה-standby לוקח את אותה כתובת IP ב-failover. הוא לא משרת קריאות ונשאר באותו region.") },
    { q: t("Which is an Enterprise Plus-only feature?", "איזו יכולת קיימת רק ב-Enterprise Plus?"),
      options: [t("Automated backups", "גיבויים אוטומטיים"), t("Read replicas", "Read replicas"), t("IAM database authentication", "IAM database authentication"), t("Managed Connection Pooling and 35-day PITR", "Managed Connection Pooling ו-PITR של 35 יום")],
      answer: 3,
      explain: t("Enterprise Plus adds data cache, managed pooling, 35-day PITR, sub-second maintenance and a 99.99% SLA. Backups, replicas and IAM auth exist in both editions.", "Enterprise Plus מוסיף data cache, pooling מנוהל, PITR של 35 יום, maintenance של פחות משנייה ו-SLA של 99.99%. גיבויים, replicas ו-IAM auth קיימים בשתי ה-editions.") },
    { q: t("Automatic storage increase grew your instance from 500 GB to 3 TB after a bad import. What now?", "ההגדלה האוטומטית של ה-storage הגדילה את ה-instance שלך מ-500 GB ל-3 TB אחרי ייבוא גרוע. מה עכשיו?"),
      options: [t("It shrinks back automatically after a day", "הוא יקטן חזרה אוטומטית אחרי יום"), t("Delete the data and the disk shrinks on the next maintenance", "למחוק את המידע והדיסק יקטן ב-maintenance הבא"), t("Run a manual storage shrink (instance downtime) or migrate to a smaller instance", "להריץ storage shrink ידני (עם downtime ל-instance) או לעבור ל-instance קטן יותר"), t("Nothing: storage beyond usage is free", "כלום: storage מעבר לשימוש הוא בחינם")],
      answer: 2,
      explain: t("Increases are permanent; a manual shrink restarts the instance, or you migrate with Database Migration Service to avoid long downtime.", "ההגדלות קבועות; shrink ידני עושה restart ל-instance, או שעוברים עם Database Migration Service כדי להימנע מ-downtime ארוך.") },
    { q: t("What is the most secure default way for a GKE workload to connect to Cloud SQL?", "מה הדרך הכי מאובטחת כברירת מחדל ל-workload ב-GKE להתחבר ל-Cloud SQL?"),
      options: [t("Auth Proxy sidecar or a language connector over private IP, with IAM database authentication", "Auth Proxy כ-sidecar או connector של השפה על private IP, עם IAM database authentication"), t("Public IP with the node CIDR in authorized networks", "IP ציבורי עם ה-CIDR של ה-nodes ב-authorized networks"), t("A password in a ConfigMap", "סיסמה ב-ConfigMap"), t("SSH tunnel through a bastion VM", "SSH tunnel דרך bastion VM")],
      answer: 0,
      explain: t("Private network path plus IAM-authorized TLS connections and short-lived IAM tokens instead of passwords; the pod's identity comes from Workload Identity Federation for GKE.", "נתיב רשת פרטי, חיבורי TLS שמאושרים ב-IAM ו-tokens קצרי-חיים של IAM במקום סיסמאות; הזהות של ה-Pod מגיעה מ-Workload Identity Federation for GKE.") }
  ],
  related: ["db-managed-cloud", "db-replication", "db-backups", "db-restore-runbook", "staff-postgres-at-scale", "db-workers-threads-pools", "gcp-cloud-run", "gcp-secret-manager-kms", "saas-private-connectivity"]
});

})();
