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
  analogy: t(
    "Cloud Run is a food-truck fleet on call. You hand over a recipe card (the container image); each truck (instance) can serve up to N customers at once (concurrency). When the queue grows, more trucks roll out; when the street is empty, the last truck goes home (scale to zero) and the first customer next morning waits while a truck drives over (cold start). Each recipe change prints a new numbered card (revision), and you can send 10% of customers to the trucks with the new card before switching everyone.",
    "Cloud Run זה צי של food trucks בכוננות. אתה מוסר כרטיס מתכון (ה-image של הקונטיינר); כל משאית (instance) יכולה לשרת עד N לקוחות בבת אחת (concurrency). כשהתור גדל, יוצאות עוד משאיות; כשהרחוב ריק, המשאית האחרונה הולכת הביתה (scale to zero), והלקוח הראשון בבוקר מחכה עד שמשאית מגיעה (cold start). כל שינוי במתכון מדפיס כרטיס ממוספר חדש (revision), ואפשר לשלוח 10% מהלקוחות למשאיות עם הכרטיס החדש לפני שמעבירים את כולם."
  ),
  sections: [
    {
      h: t("What it is and when to use it", "מה זה ומתי להשתמש בזה"),
      body: t(
`<p><strong>cloud-serverless</strong> and <strong>faas-vs-container-serverless</strong> compared Lambda, Azure Functions and Cloud Run at the concept level. This lesson is the Cloud Run operator's manual. As of 2026, Cloud Run has four resource types, all running sandboxed containers on the same platform:</p>
<table>
<tr><th>Resource</th><th>What it does</th><th>Typical use</th></tr>
<tr><td><strong>Service</strong></td><td>Stable HTTPS endpoint (<code>*.run.app</code> or custom domain), request-driven autoscaling, revisions and traffic splitting</td><td>APIs, web apps, gRPC, Pub/Sub push and Eventarc targets, inference</td></tr>
<tr><td><strong>Job</strong></td><td>Runs tasks to completion, up to 10,000 tasks per execution in parallel, no endpoint</td><td>DB migrations, nightly exports, array jobs over a bucket</td></tr>
<tr><td><strong>Worker pool</strong></td><td>Always-on, pull-based, no URL, no request autoscaling (manual, or CREMA on Kafka lag / Pub/Sub backlog)</td><td>Kafka / Pub/Sub pull / RabbitMQ consumers</td></tr>
<tr><td><strong>Instance</strong> (Preview)</td><td>One long-lived, individually addressable singleton, up to 7 days between restarts</td><td>Long-running agents, dev environments, small always-on servers</td></tr>
</table>
<p><strong>Cloud Run functions</strong> is what Cloud Functions (2nd gen) became in 2024: you deploy a function from source, Cloud Build packs it with buildpacks into an image, and it runs as a normal Cloud Run service. Same scaling, concurrency, revisions and IAM, so everything below applies to functions too.</p>
<p><strong>Use it</strong> for stateless HTTP and event workloads that fit in one container with up to 8 vCPU and 32 GiB (GPU instances go bigger), where scale-to-zero or zero cluster ops matter.</p>
<p><strong>Don't use it</strong> when you need DaemonSets, node-level access, privileged containers, persistent local disks or a custom service mesh: pick <strong>GKE Autopilot</strong>. For long-lived WebSocket sessions, remember every request (including a WebSocket) is cut at the timeout (max 60 minutes): clients must reconnect.</p>`,
`<p>השיעורים <strong>cloud-serverless</strong> ו-<strong>faas-vs-container-serverless</strong> השוו בין Lambda, Azure Functions ו-Cloud Run ברמת הקונספט. השיעור הזה הוא המדריך התפעולי ל-Cloud Run. נכון ל-2026, יש ל-Cloud Run ארבעה סוגי משאבים, וכולם מריצים קונטיינרים ב-sandbox על אותה פלטפורמה:</p>
<table>
<tr><th>משאב</th><th>מה הוא עושה</th><th>שימוש טיפוסי</th></tr>
<tr><td><strong>Service</strong></td><td>Endpoint יציב ב-HTTPS (<code>*.run.app</code> או domain משלך), autoscaling לפי בקשות, revisions ופיצול traffic</td><td>APIs, אפליקציות web, gRPC, יעד ל-Pub/Sub push ול-Eventarc, inference</td></tr>
<tr><td><strong>Job</strong></td><td>מריץ tasks עד הסוף, עד 10,000 tasks לכל execution במקביל, בלי endpoint</td><td>מיגרציות DB, ייצוא לילי, array jobs על bucket</td></tr>
<tr><td><strong>Worker pool</strong></td><td>דלוק תמיד, מבוסס pull, בלי URL ובלי autoscaling לפי בקשות (ידני, או CREMA לפי lag של Kafka או backlog של Pub/Sub)</td><td>צרכנים של Kafka, Pub/Sub pull ו-RabbitMQ</td></tr>
<tr><td><strong>Instance</strong> (Preview)</td><td>Singleton אחד ארוך-חיים עם כתובת משלו, עד 7 ימים בין restarts</td><td>Agents שרצים הרבה זמן, סביבות פיתוח, שרתים קטנים שדלוקים תמיד</td></tr>
</table>
<p><strong>Cloud Run functions</strong> זה מה ש-Cloud Functions (2nd gen) הפך להיות ב-2024: אתה עושה deploy לפונקציה מקוד המקור, Cloud Build אורז אותה עם buildpacks ל-image, והיא רצה כ-service רגיל של Cloud Run. אותו scaling, אותו concurrency, אותם revisions ואותו IAM, אז כל מה שכתוב כאן תקף גם לפונקציות.</p>
<p><strong>מתי כן:</strong> workloads סטייטלס של HTTP ו-events שנכנסים בקונטיינר אחד עם עד 8 vCPU ו-32 GiB (instances עם GPU גדולים יותר), כשחשוב לך scale to zero או אפס תפעול של cluster.</p>
<p><strong>מתי לא:</strong> כשאתה צריך DaemonSets, גישה ל-node, קונטיינרים privileged, דיסקים מקומיים קבועים או service mesh משלך, תבחר ב-<strong>GKE Autopilot</strong>. ל-WebSockets ארוכים תזכור שכל בקשה (כולל WebSocket) נחתכת ב-timeout (מקסימום 60 דקות), אז הלקוח חייב לדעת להתחבר מחדש.</p>`
      )
    },
    {
      h: t("The core model: revisions, traffic, concurrency, instances, billing", "מודל הליבה: revisions, traffic, concurrency, instances ו-billing"),
      body: t(
`<ul>
<li><strong>Revision</strong>: every deploy or config change creates an immutable revision (image digest + settings). Traffic is a list of <code>revision: percent</code> pairs. Deploy with <code>--no-traffic --tag canary</code> and the revision gets its own URL (<code>https://canary---api-xyz-ew.a.run.app</code>) with 0% of production traffic: test it, then shift 5% ← 25% ← 100% or roll back instantly to the previous revision.</li>
<li><strong>Concurrency</strong>: maximum simultaneous requests per instance, up to 1,000. The console default is 80; new services created with gcloud or Terraform default to 80 × vCPUs. Set 1 only if your code really can't handle parallel requests: it multiplies instances (and DB connections).</li>
<li><strong>Min / max instances</strong>: min keeps warm instances (no cold start, but billed while idle); max is your cost and DB-connection ceiling. Default regional quota is 100 instances per project, raisable.</li>
<li><strong>Billing mode</strong>: <em>request-based</em> (default) allocates CPU only while a request is in flight, and you pay per request plus instance time with at least one request. <em>Instance-based</em> (<code>--no-cpu-throttling</code>) keeps CPU for the whole instance lifetime, no per-request fee: needed for background threads after the response (OpenTelemetry exporters, goroutines). Jobs and worker pools are always instance-based.</li>
<li><strong>Cold start</strong>: new instance = pull image + start process + pass the startup probe. Mitigate with min instances, <code>--cpu-boost</code> (extra CPU during startup), smaller images and lazy initialization.</li>
</ul>
<table>
<tr><th>Limit (as of 2026)</th><th>Value</th></tr>
<tr><td>Concurrency per instance</td><td>up to 1,000 (default 80, or 80 × vCPU from gcloud/Terraform)</td></tr>
<tr><td>Request timeout (services)</td><td>default 5 minutes, max 60 minutes</td></tr>
<tr><td>Job task timeout</td><td>up to 168 hours (7 days), 12 hours with GPUs</td></tr>
<tr><td>CPU / memory per instance</td><td>up to 8 vCPU and 32 GiB (GPU instances: larger, see GPU docs)</td></tr>
<tr><td>GPUs</td><td>NVIDIA L4 (24 GB VRAM) and RTX PRO 6000 Blackwell (96 GB, or 0.5 GPU with 48 GB); GPU quota must be granted</td></tr>
<tr><td>HTTP/1 request / response size</td><td>32 MiB (no request limit with HTTP/2 end-to-end; responses can stream)</td></tr>
<tr><td>Container startup timeout</td><td>4 minutes</td></tr>
<tr><td>Services / jobs / worker pools</td><td>1,000 each per project and region</td></tr>
<tr><td>Bandwidth per instance</td><td>~600 Mbps (1 Gbps on Direct VPC egress into the VPC)</td></tr>
<tr><td>Free tier (request-based, per billing account per month)</td><td>180,000 vCPU-s, 360,000 GiB-s, 2 million requests</td></tr>
</table>
<p>Check the current quota page before you design around a number: these change often.</p>`,
`<ul>
<li><strong>Revision</strong>: כל deploy או שינוי הגדרות יוצר revision בלתי ניתן לשינוי (digest של ה-image ועוד ההגדרות). ה-traffic הוא רשימה של זוגות <code>revision: percent</code>. אם עושים deploy עם <code>--no-traffic --tag canary</code>, ה-revision מקבל URL משלו (<code>https://canary---api-xyz-ew.a.run.app</code>) עם 0% מה-traffic של פרודקשן: בודקים אותו, ואז מעבירים 5% ← 25% ← 100%, או עושים rollback מיידי ל-revision הקודם.</li>
<li><strong>Concurrency</strong>: מספר הבקשות המקסימלי במקביל ל-instance, עד 1,000. ברירת המחדל ב-console היא 80; services חדשים שנוצרים ב-gcloud או ב-Terraform מקבלים 80 כפול מספר ה-vCPU. תגדיר 1 רק אם הקוד שלך באמת לא מסוגל לטפל בבקשות במקביל, כי זה מכפיל את מספר ה-instances (ואת חיבורי ה-DB).</li>
<li><strong>Min / max instances</strong>: ה-min מחזיק instances חמים (בלי cold start, אבל משלמים עליהם גם כשהם idle); ה-max הוא תקרת העלות ותקרת חיבורי ה-DB שלך. ה-quota האזורית ברירת מחדל היא 100 instances לכל project, ואפשר להגדיל.</li>
<li><strong>מצב billing</strong>: <em>request-based</em> (ברירת מחדל) נותן CPU רק בזמן שבקשה בטיפול, ומשלמים לפי בקשה ועוד זמן instance שבו יש לפחות בקשה אחת. <em>Instance-based</em> (<code>--no-cpu-throttling</code>) משאיר CPU לכל חיי ה-instance, בלי תשלום לבקשה: צריך את זה לעבודת רקע אחרי התשובה (exporters של OpenTelemetry, goroutines). Jobs ו-worker pools תמיד instance-based.</li>
<li><strong>Cold start</strong>: instance חדש = משיכת image, הפעלת התהליך ומעבר של ה-startup probe. מקטינים אותו עם min instances, עם <code>--cpu-boost</code> (CPU נוסף בזמן העלייה), עם images קטנים ועם אתחול עצל.</li>
</ul>
<table>
<tr><th>מגבלה (נכון ל-2026)</th><th>ערך</th></tr>
<tr><td>Concurrency ל-instance</td><td>עד 1,000 (ברירת מחדל 80, או 80 כפול vCPU מ-gcloud/Terraform)</td></tr>
<tr><td>Timeout לבקשה (services)</td><td>ברירת מחדל 5 דקות, מקסימום 60 דקות</td></tr>
<tr><td>Timeout ל-task של job</td><td>עד 168 שעות (7 ימים), 12 שעות עם GPU</td></tr>
<tr><td>CPU וזיכרון ל-instance</td><td>עד 8 vCPU ו-32 GiB (ב-instances עם GPU יותר, ראה תיעוד ה-GPU)</td></tr>
<tr><td>GPUs</td><td>NVIDIA L4 (24 GB VRAM) ו-RTX PRO 6000 Blackwell (96 GB, או חצי GPU עם 48 GB); צריך לקבל quota ל-GPU</td></tr>
<tr><td>גודל בקשה ותשובה ב-HTTP/1</td><td>32 MiB (בלי מגבלה על הבקשה ב-HTTP/2 מקצה לקצה; תשובות אפשר להזרים)</td></tr>
<tr><td>Timeout לעליית קונטיינר</td><td>4 דקות</td></tr>
<tr><td>Services / jobs / worker pools</td><td>1,000 מכל סוג לכל project ו-region</td></tr>
<tr><td>רוחב פס ל-instance</td><td>~600 Mbps (ו-1 Gbps ב-Direct VPC egress לתוך ה-VPC)</td></tr>
<tr><td>Free tier (request-based, לכל billing account בחודש)</td><td>180,000 vCPU-s, 360,000 GiB-s ו-2 מיליון בקשות</td></tr>
</table>
<p>לפני שאתה מתכנן סביב מספר, תבדוק את דף ה-quotas העדכני: המספרים האלה משתנים הרבה.</p>`
      )
    },
    {
      h: t("Hands-on: deploy, canary, jobs, Terraform and a client", "Hands-on: deploy, canary, jobs, Terraform ולקוח"),
      body: t(
`<pre># 1. Deploy from source: Cloud Build + buildpacks build the image, no Dockerfile needed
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
<p>Terraform (<code>google_cloud_run_v2_service</code>), private behind a load balancer, with Direct VPC egress and a pinned secret:</p>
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
<p>Python: service-to-service call with a Google-signed ID token (the receiving service checks <code>roles/run.invoker</code>):</p>
<pre>import google.auth.transport.requests, google.oauth2.id_token, requests

AUDIENCE = "https://billing-xyz-ew.a.run.app"
token = google.oauth2.id_token.fetch_id_token(google.auth.transport.requests.Request(), AUDIENCE)
r = requests.get(f"{AUDIENCE}/invoices/42", headers={"Authorization": f"Bearer {token}"}, timeout=10)</pre>`,
`<pre># 1. Deploy from source: Cloud Build + buildpacks build the image, no Dockerfile needed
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
<p>Terraform עם <code>google_cloud_run_v2_service</code>: service פרטי מאחורי load balancer, עם Direct VPC egress ו-secret בגרסה קבועה:</p>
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
<p>Python: קריאה בין services עם ID token חתום של Google (ה-service המקבל בודק <code>roles/run.invoker</code>):</p>
<pre>import google.auth.transport.requests, google.oauth2.id_token, requests

AUDIENCE = "https://billing-xyz-ew.a.run.app"
token = google.oauth2.id_token.fetch_id_token(google.auth.transport.requests.Request(), AUDIENCE)
r = requests.get(f"{AUDIENCE}/invoices/42", headers={"Authorization": f"Bearer {token}"}, timeout=10)</pre>`
      )
    },
    {
      h: t("Security and networking", "אבטחה ורשת"),
      body: t(
`<ul>
<li><strong>Service identity</strong>: every revision runs as a service account. If you don't set one, it uses the Compute Engine default service account, which in many projects still has the project-wide Editor role. Create one service account per service with only what it needs (<code>roles/secretmanager.secretAccessor</code> on its secrets, <code>roles/cloudsql.client</code>, and so on). Code gets tokens from the metadata server; never ship a JSON key in the image.</li>
<li><strong>Who may call it (IAM)</strong>: <code>--no-allow-unauthenticated</code> and grant <code>roles/run.invoker</code> to specific callers (other service accounts, Pub/Sub push, Cloud Scheduler). <code>allUsers</code> as invoker makes it public. Requests denied by IAM are not billed. For end users, put Identity-Aware Proxy (IAP) in front.</li>
<li><strong>Where it may be called from (ingress)</strong>: <code>all</code> (default), <code>internal</code> (VPC, Shared VPC, internal ALB, some Google services) or <code>internal-and-cloud-load-balancing</code> (adds the external Application Load Balancer, so you get Cloud Armor and Cloud CDN and the <code>run.app</code> URL stops working from the internet). Ingress and IAM are independent: you usually want both.</li>
<li><strong>Egress to private resources</strong>: <strong>Direct VPC egress</strong> puts instances straight on a subnet: no connector VMs to pay for, higher throughput, scales with instances, firewall rules by network tags. The older <strong>Serverless VPC Access connector</strong> is a managed group of VMs (billed even when idle) with its own throughput ceiling; Google recommends Direct VPC for new work. Size the subnet for <code>max-instances</code> with headroom, because each instance takes IPs from it. <code>--vpc-egress=all-traffic</code> sends internet egress through your VPC too (Cloud NAT gives it a static IP).</li>
<li><strong>Secrets</strong>: reference Secret Manager instead of plain env vars. As an <strong>env var</strong> the value is read at instance start, so pin a version (<code>db-pass:3</code>) and roll a new revision to rotate. As a <strong>volume</strong>, reading the file fetches the current value, so <code>latest</code> works for rotation without redeploys.</li>
<li><strong>Supply chain</strong>: deploy by digest, keep images in Artifact Registry, and enforce Binary Authorization if only signed images may run.</li>
</ul>
<blockquote>⚠️ Production tip: the classic misconfiguration is a service with ingress <code>all</code>, <code>allUsers</code> as invoker and the default compute service account. Anyone on the internet then reaches code that holds project Editor. Check with <code>gcloud run services get-iam-policy</code> and the revision's <code>serviceAccountName</code>.</blockquote>`,
`<ul>
<li><strong>זהות ה-service</strong>: כל revision רץ כ-service account. אם לא הגדרת אחד, הוא רץ עם ה-default service account של Compute Engine, שבהרבה projects עדיין מחזיק את ה-role Editor על כל ה-project. תיצור service account נפרד לכל service, רק עם מה שהוא צריך (<code>roles/secretmanager.secretAccessor</code> על ה-secrets שלו, <code>roles/cloudsql.client</code> וכן הלאה). הקוד מקבל tokens משרת ה-metadata; אף פעם לא שמים JSON key בתוך ה-image.</li>
<li><strong>מי רשאי לקרוא (IAM)</strong>: <code>--no-allow-unauthenticated</code>, ונותנים <code>roles/run.invoker</code> לקוראים ספציפיים (service accounts אחרים, Pub/Sub push, Cloud Scheduler). אם נותנים invoker ל-<code>allUsers</code>, ה-service ציבורי. בקשות שנחסמו ב-IAM לא מחויבות. למשתמשי קצה שמים Identity-Aware Proxy (IAP) מלפנים.</li>
<li><strong>מאיפה מותר לקרוא (ingress)</strong>: <code>all</code> (ברירת מחדל), <code>internal</code> (VPC, Shared VPC, ALB פנימי וחלק משירותי Google), או <code>internal-and-cloud-load-balancing</code>, שמוסיף את ה-Application Load Balancer החיצוני. כך מקבלים Cloud Armor ו-Cloud CDN, וה-URL של <code>run.app</code> מפסיק לעבוד מהאינטרנט. Ingress ו-IAM בלתי תלויים זה בזה, ובדרך כלל תרצה את שניהם.</li>
<li><strong>Egress למשאבים פרטיים</strong>: <strong>Direct VPC egress</strong> שם את ה-instances ישירות על subnet: אין VMs של connector לשלם עליהם, יש throughput גבוה יותר, זה גדל יחד עם ה-instances, ואפשר לכתוב firewall rules לפי network tags. ה-<strong>Serverless VPC Access connector</strong> הישן הוא קבוצת VMs מנוהלת (מחויבת גם כשהיא idle) עם תקרת throughput משלה, ו-Google ממליצים על Direct VPC לעבודה חדשה. תתכנן את גודל ה-subnet לפי <code>max-instances</code> עם מרווח, כי כל instance לוקח ממנו כתובות IP. עם <code>--vpc-egress=all-traffic</code> גם ה-egress לאינטרנט עובר דרך ה-VPC שלך (ו-Cloud NAT נותן לו IP קבוע).</li>
<li><strong>Secrets</strong>: מפנים ל-Secret Manager במקום env vars רגילים. כ-<strong>env var</strong> הערך נקרא כשה-instance עולה, אז מקבעים גרסה (<code>db-pass:3</code>) ומוציאים revision חדש כדי לעשות rotation. כ-<strong>volume</strong>, כל קריאה של הקובץ מביאה את הערך הנוכחי, אז <code>latest</code> עובד ל-rotation בלי deploy.</li>
<li><strong>Supply chain</strong>: עושים deploy לפי digest, שומרים images ב-Artifact Registry, ואוכפים Binary Authorization אם מותר להריץ רק images חתומים.</li>
</ul>
<blockquote>⚠️ טיפ מפרודקשן: ה-misconfiguration הקלאסי הוא service עם ingress <code>all</code>, invoker ל-<code>allUsers</code> וה-default service account של compute. כל אחד באינטרנט מגיע לקוד שמחזיק Editor על ה-project. בודקים עם <code>gcloud run services get-iam-policy</code> ועם השדה <code>serviceAccountName</code> של ה-revision.</blockquote>`
      )
    },
    {
      h: t("Scale, reliability and cost", "Scale, אמינות ועלות"),
      body: t(
`<p><strong>Scaling</strong>: Cloud Run adds instances when in-flight requests approach <code>concurrency</code> or CPU stays high, and removes idle ones (after at most 15 minutes idle). It can go to 1,000 instances quickly if quota allows. Your database usually breaks first: 50 instances × a pool of 10 = 500 connections. Cap <code>max-instances</code> to what the database can take, and look at managed pooling (see <strong>gcp-cloud-sql</strong>).</p>
<p><strong>Health</strong>: new services get a TCP startup probe by default. Add an HTTP startup probe if your app opens its port before it's ready, and a liveness probe to restart wedged instances. On scale-in you get <code>SIGTERM</code> and 10 seconds to flush.</p>
<p><strong>Reliability</strong>: a service is regional and Google spreads instances across zones for you. For regional failover, deploy the same service to 2+ regions behind a global external Application Load Balancer with serverless NEGs. A bad deploy is a traffic switch away: <code>update-traffic --to-revisions api-00041-abc=100</code>.</p>
<p><strong>Pricing (Tier 1 region, request-based, as of 2026)</strong>: $0.000024 per vCPU-second and $0.0000025 per GiB-second while serving, $0.40 per million requests, after the free tier above. Min instances while idle bill at a much lower idle rate. Instance-based billing has no per-request fee and its own free tier (240,000 vCPU-s, 450,000 GiB-s).</p>
<p>Napkin math: 1 vCPU / 512 MiB, 3 million requests a month, 200 ms each, effective concurrency ~10. Billed instance time ≈ 3M × 0.2 s / 10 = 60,000 s, so 60,000 vCPU-s and 30,000 GiB-s, all inside the free tier; only the requests above 2 million cost money (~$0.40). The same traffic at concurrency 1 is 600,000 vCPU-s, about $10 a month after the free tier, and 10× the instances.</p>
<p><strong>Classic surprise bills</strong>: min instances on instance-based billing across many services and regions; no <code>max-instances</code> during a retry storm; source deploys filling Artifact Registry; request logs in Cloud Logging at high RPS; egress to the internet.</p>
<p><strong>Alert on</strong>: 5xx rate (<code>request_count</code> by <code>response_code_class</code>), p95/p99 <code>request_latencies</code>, <code>instance_count</code> near max-instances, container CPU and memory utilization (OOM restarts), and startup latency after deploys.</p>`,
`<p><strong>Scaling</strong>: Cloud Run מוסיף instances כשמספר הבקשות בטיפול מתקרב ל-<code>concurrency</code> או כשה-CPU גבוה לאורך זמן, ומוריד instances שישבו idle (לכל היותר אחרי 15 דקות). הוא מסוגל להגיע ל-1,000 instances מהר אם ה-quota מאפשרת. בדרך כלל ה-DB נשבר ראשון: 50 instances כפול pool של 10 = 500 חיבורים. תגביל את <code>max-instances</code> למה שה-DB מסוגל לקבל, ותסתכל על pooling מנוהל (ראה <strong>gcp-cloud-sql</strong>).</p>
<p><strong>בריאות</strong>: services חדשים מקבלים startup probe של TCP כברירת מחדל. תוסיף startup probe של HTTP אם האפליקציה פותחת port לפני שהיא מוכנה, ו-liveness probe כדי לעשות restart ל-instances תקועים. ב-scale-in מקבלים <code>SIGTERM</code> ו-10 שניות לסיים.</p>
<p><strong>אמינות</strong>: service הוא אזורי, ו-Google מפזרים את ה-instances בין zones בשבילך. ל-failover בין regions עושים deploy לאותו service בשני regions או יותר, מאחורי global external Application Load Balancer עם serverless NEGs. Deploy גרוע מתוקן בהחלפת traffic אחת: <code>update-traffic --to-revisions api-00041-abc=100</code>.</p>
<p><strong>תמחור (region ב-Tier 1, request-based, נכון ל-2026)</strong>: $0.000024 לכל vCPU-second ו-$0.0000025 לכל GiB-second בזמן טיפול בבקשות, ועוד $0.40 למיליון בקשות, אחרי ה-free tier שלמעלה. Min instances ב-idle מחויבים בתעריף idle נמוך בהרבה. ב-instance-based אין תשלום לבקשה, ויש free tier משלו (240,000 vCPU-s ו-450,000 GiB-s).</p>
<p>חשבון על גב מפית: 1 vCPU ו-512 MiB, 3 מיליון בקשות בחודש, 200 ms לבקשה, concurrency אפקטיבי של ~10. זמן ה-instance המחויב הוא <code>3M × 0.2 s / 10 = 60,000 s</code>, כלומר 60,000 vCPU-s ו-30,000 GiB-s, הכול בתוך ה-free tier; רק הבקשות מעל 2 מיליון עולות כסף (~$0.40). אותה תעבורה עם concurrency של 1 היא 600,000 vCPU-s, בערך $10 בחודש אחרי ה-free tier, ופי 10 instances.</p>
<p><strong>חשבונות מפתיעים קלאסיים</strong>: min instances עם instance-based billing על הרבה services ו-regions; אין <code>max-instances</code> בזמן סערת retries; deploys מקוד מקור שממלאים את Artifact Registry; לוגים של בקשות ב-Cloud Logging ב-RPS גבוה; egress לאינטרנט.</p>
<p><strong>על מה להתריע</strong>: שיעור 5xx (<code>request_count</code> לפי <code>response_code_class</code>), p95/p99 של <code>request_latencies</code>, <code>instance_count</code> שמתקרב ל-max-instances, ניצול CPU וזיכרון של הקונטיינר (restarts בגלל OOM), ו-latency של startup אחרי deploys.</p>`
      )
    },
    {
      h: t("Equivalents in other clouds", "המקבילים בעננים אחרים"),
      body: t(
`<table>
<tr><th>Cloud Run feature</th><th>AWS</th><th>Azure</th><th>Key difference</th></tr>
<tr><td>Service</td><td>App Runner, or ECS on Fargate behind an ALB</td><td>Container Apps</td><td>Container Apps is the closest (KEDA scaling, revisions, scale to zero); Fargate doesn't scale to zero</td></tr>
<tr><td>Cloud Run functions</td><td>Lambda</td><td>Azure Functions (Flex Consumption)</td><td>Lambda runs one request per execution environment; Cloud Run functions take many</td></tr>
<tr><td>Job</td><td>AWS Batch / ECS RunTask, Lambda for short work</td><td>Container Apps jobs</td><td>Cloud Run jobs give array tasks with an index env var out of the box</td></tr>
<tr><td>Worker pool</td><td>ECS service consuming SQS</td><td>Container Apps with KEDA queue scaler</td><td>Worker pools scale manually or with CREMA</td></tr>
<tr><td>Traffic splitting by revision</td><td>Lambda aliases with weights, CodeDeploy</td><td>Container Apps revision weights and labels</td><td>Cloud Run tags give each revision its own URL</td></tr>
<tr><td>Direct VPC egress</td><td>Lambda / Fargate in VPC subnets (ENIs)</td><td>VNet integration</td><td>Similar idea: the workload gets IPs from your subnet</td></tr>
</table>
<p><strong>Migrating from Lambda</strong>: wrap handlers in a small HTTP server (or use Cloud Run functions), raise concurrency gradually and fix thread-unsafe globals, replace API Gateway with a load balancer or the <code>run.app</code> URL, and recalculate DB pools: fewer instances, more requests each. <strong>From Container Apps</strong>: revisions, traffic weights and scale to zero map almost 1:1; KEDA scalers become worker pools with CREMA or Pub/Sub push to a service.</p>`,
`<table>
<tr><th>יכולת ב-Cloud Run</th><th>AWS</th><th>Azure</th><th>ההבדל המרכזי</th></tr>
<tr><td>Service</td><td>App Runner, או ECS על Fargate מאחורי ALB</td><td>Container Apps</td><td>Container Apps הכי קרוב (scaling עם KEDA, revisions, scale to zero); Fargate לא יורד לאפס</td></tr>
<tr><td>Cloud Run functions</td><td>Lambda</td><td>Azure Functions (Flex Consumption)</td><td>Lambda מריץ בקשה אחת ל-execution environment; Cloud Run functions מקבלות הרבה</td></tr>
<tr><td>Job</td><td>AWS Batch או ECS RunTask, ו-Lambda לעבודה קצרה</td><td>Container Apps jobs</td><td>Cloud Run jobs נותנים array tasks עם env var של אינדקס מהקופסה</td></tr>
<tr><td>Worker pool</td><td>ECS service שצורך מ-SQS</td><td>Container Apps עם KEDA queue scaler</td><td>Worker pools עושים scale ידני או עם CREMA</td></tr>
<tr><td>פיצול traffic לפי revision</td><td>Lambda aliases עם משקלים, CodeDeploy</td><td>משקלים ו-labels של revisions ב-Container Apps</td><td>ב-Cloud Run כל tag נותן ל-revision URL משלו</td></tr>
<tr><td>Direct VPC egress</td><td>Lambda או Fargate בתוך subnets של VPC (ENIs)</td><td>VNet integration</td><td>אותו רעיון: ה-workload מקבל IPs מה-subnet שלך</td></tr>
</table>
<p><strong>מעבר מ-Lambda</strong>: עוטפים את ה-handlers בשרת HTTP קטן (או משתמשים ב-Cloud Run functions), מעלים concurrency בהדרגה ומתקנים משתנים גלובליים שלא thread-safe, מחליפים את API Gateway ב-load balancer או ב-URL של <code>run.app</code>, ומחשבים מחדש את ה-pools של ה-DB: פחות instances, יותר בקשות לכל אחד. <strong>מעבר מ-Container Apps</strong>: revisions, משקלי traffic ו-scale to zero עוברים כמעט אחד לאחד; KEDA scalers הופכים ל-worker pools עם CREMA, או ל-Pub/Sub push ל-service.</p>`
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
  analogy: t(
    "Secret Manager is a bank's safe-deposit room: each box (secret) holds labeled envelopes (versions), and the access list on each box says who may open it. The bank will remind you by mail to change the contents every 30 days, but it won't do it for you. Cloud KMS is the bank's vault master key: it never leaves the vault. You bring a small sealed envelope (a data key) and the vault stamps it locked or unlocked; your actual documents are locked with that small key in your own office.",
    "Secret Manager הוא חדר הכספות של בנק: בכל כספת (secret) יש מעטפות עם תוויות (versions), ורשימת ההרשאות על כל כספת קובעת מי רשאי לפתוח אותה. הבנק ישלח לך תזכורת במייל להחליף את התוכן כל 30 יום, אבל הוא לא יחליף אותו בשבילך. Cloud KMS הוא המפתח הראשי של הכספת: הוא אף פעם לא יוצא ממנה. אתה מביא מעטפה קטנה סגורה (data key), והכספת נועלת או פותחת אותה; המסמכים עצמם ננעלים עם המפתח הקטן הזה, אצלך במשרד."
  ),
  sections: [
    {
      h: t("What they are and when to use which", "מה הם ומתי להשתמש בכל אחד"),
      body: t(
`<p><strong>cloud-secrets-management</strong> covered Vault, the three cloud secret stores and getting secrets into Kubernetes; <strong>crypto-encryption-practice</strong> covered envelope encryption in general. Here is how the Google Cloud pieces fit together:</p>
<table>
<tr><th>Service</th><th>Stores</th><th>You get back</th><th>Use for</th></tr>
<tr><td><strong>Secret Manager</strong></td><td>Opaque bytes up to 64 KiB per version</td><td>The secret itself</td><td>DB passwords, API tokens, TLS private keys, webhook secrets</td></tr>
<tr><td><strong>Cloud KMS</strong></td><td>Cryptographic keys that never leave the service</td><td>Ciphertext, signatures, MACs. Never the key</td><td>Envelope encryption, CMEK for Google services, signing (JWT, artifacts)</td></tr>
<tr><td><strong>Parameter Manager</strong></td><td>Config up to 1 MiB, can reference secrets</td><td>Rendered config</td><td>Non-secret configuration and feature settings</td></tr>
</table>
<p><strong>Pick Secret Manager</strong> when the application needs the value itself. <strong>Pick KMS</strong> when the application needs an operation done with a key it must never see. Don't put large files in Secret Manager (encrypt them in Cloud Storage with a KMS-wrapped key instead), and don't use KMS ciphertext in a config file as a poor man's secret store: you lose versions, IAM per secret and audit by name.</p>
<p><strong>Pick something else</strong> for dynamic, short-lived database credentials (Vault, or better: IAM database authentication, see <strong>gcp-cloud-sql</strong>) and for public TLS certificates (Certificate Manager).</p>`,
`<p>השיעור <strong>cloud-secrets-management</strong> כיסה את Vault, את שלושת ה-secret stores של העננים ואיך מכניסים secrets ל-Kubernetes; <strong>crypto-encryption-practice</strong> כיסה envelope encryption באופן כללי. כאן נראה איך החלקים של Google Cloud מתחברים:</p>
<table>
<tr><th>שירות</th><th>מה הוא שומר</th><th>מה אתה מקבל בחזרה</th><th>למה משתמשים בו</th></tr>
<tr><td><strong>Secret Manager</strong></td><td>Bytes אטומים, עד 64 KiB לגרסה</td><td>את הסוד עצמו</td><td>סיסמאות DB, טוקנים של API, מפתחות TLS פרטיים, secrets של webhooks</td></tr>
<tr><td><strong>Cloud KMS</strong></td><td>מפתחות קריפטוגרפיים שלא יוצאים מהשירות</td><td>Ciphertext, חתימות, MACs. אף פעם לא את המפתח</td><td>Envelope encryption, CMEK לשירותי Google, חתימות (JWT, artifacts)</td></tr>
<tr><td><strong>Parameter Manager</strong></td><td>קונפיגורציה עד 1 MiB, שיכולה להפנות ל-secrets</td><td>קונפיגורציה מרונדרת</td><td>הגדרות שאינן סודיות ו-feature settings</td></tr>
</table>
<p><strong>תבחר ב-Secret Manager</strong> כשהאפליקציה צריכה את הערך עצמו. <strong>תבחר ב-KMS</strong> כשהאפליקציה צריכה פעולה עם מפתח שאסור לה לראות. אל תשים קבצים גדולים ב-Secret Manager (במקום זה מצפינים אותם ב-Cloud Storage עם מפתח שעטוף ב-KMS), ואל תשתמש ב-ciphertext של KMS בקובץ קונפיגורציה כתחליף ל-secret store: אתה מאבד גרסאות, IAM לכל secret ו-audit לפי שם.</p>
<p><strong>תבחר במשהו אחר</strong> ל-credentials קצרי-חיים ודינמיים ל-DB (Vault, או עדיף: IAM database authentication, ראה <strong>gcp-cloud-sql</strong>) ולתעודות TLS ציבוריות (Certificate Manager).</p>`
      )
    },
    {
      h: t("Secret Manager: secrets, versions, replication, rotation", "Secret Manager: secrets, versions, replication ו-rotation"),
      body: t(
`<ul>
<li><strong>Secret</strong> = name + metadata (replication, labels, annotations, rotation, expiration, CMEK, IAM policy). <strong>Version</strong> = the payload, numbered 1, 2, 3… and immutable. <code>latest</code> is an alias for the newest <em>enabled</em> version; you can add your own aliases (<code>prod</code>, <code>previous</code>).</li>
<li><strong>Version states</strong>: <em>enabled</em> (readable), <em>disabled</em> (access fails, can be re-enabled: your safe "did anyone still use this?" step), <em>destroyed</em> (payload gone forever, version number stays). Rotate as: add v4 ← move readers ← disable v3 ← wait ← destroy v3.</li>
<li><strong>Replication policy</strong>, chosen at creation: <em>automatic</em> (Google picks locations, billed as one location) or <em>user-managed</em> (you list the regions, billed per region; needed for data-residency rules). <strong>Regional secrets</strong> are a separate regional endpoint: the secret lives and is accessed in exactly one region, with much higher write rate limits.</li>
<li><strong>Rotation is a reminder, not an action</strong>: set <code>rotation_period</code> (minimum 1 hour) and <code>next_rotation_time</code> plus Pub/Sub topics. At that time Secret Manager publishes a <code>SECRET_ROTATE</code> message; <em>your</em> subscriber (a Cloud Run function) must create the new credential in the target system, add a version, and retire the old one.</li>
<li><strong>Expiration</strong>: <code>--ttl</code> or <code>--expire-time</code> deletes the whole secret automatically, handy for temporary credentials.</li>
</ul>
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
</table>`,
`<ul>
<li><strong>Secret</strong> = שם ועוד metadata (replication, labels, annotations, rotation, expiration, CMEK, IAM policy). <strong>Version</strong> = ה-payload, ממוספר 1, 2, 3 וכן הלאה, ובלתי ניתן לשינוי. <code>latest</code> הוא alias לגרסה ה<em>פעילה</em> החדשה ביותר; אפשר להוסיף aliases משלך (<code>prod</code>, <code>previous</code>).</li>
<li><strong>מצבי גרסה</strong>: <em>enabled</em> (אפשר לקרוא), <em>disabled</em> (גישה נכשלת, ואפשר להפעיל שוב: זה הצעד הבטוח של "מישהו עוד משתמש בזה?"), <em>destroyed</em> (ה-payload נמחק לתמיד, מספר הגרסה נשאר). Rotation נראה כך: מוסיפים v4 ← מעבירים את הקוראים ← disable ל-v3 ← מחכים ← destroy ל-v3.</li>
<li><strong>Replication policy</strong>, נבחרת ביצירה: <em>automatic</em> (Google בוחרים מיקומים, ומחויב כמיקום אחד) או <em>user-managed</em> (אתה בוחר את ה-regions, ומחויב לכל region; צריך את זה לדרישות של data residency). <strong>Regional secrets</strong> הם endpoint אזורי נפרד: ה-secret חי ונקרא ב-region אחד בדיוק, עם מגבלות כתיבה גבוהות בהרבה.</li>
<li><strong>Rotation הוא תזכורת, לא פעולה</strong>: מגדירים <code>rotation_period</code> (לפחות שעה) ו-<code>next_rotation_time</code> ועוד topics של Pub/Sub. בזמן הזה Secret Manager מפרסם הודעת <code>SECRET_ROTATE</code>; ה-subscriber <em>שלך</em> (Cloud Run function) צריך ליצור את ה-credential החדש במערכת היעד, להוסיף גרסה ולהוציא משימוש את הישנה.</li>
<li><strong>תפוגה</strong>: <code>--ttl</code> או <code>--expire-time</code> מוחקים את כל ה-secret אוטומטית, נוח ל-credentials זמניים.</li>
</ul>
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
</table>`
      )
    },
    {
      h: t("Cloud KMS: key rings, keys, versions, protection levels, envelope encryption", "Cloud KMS: key rings, keys, versions, רמות הגנה ו-envelope encryption"),
      body: t(
`<ul>
<li><strong>Key ring</strong>: a named group of keys in one <em>location</em> (a region, a multi-region or <code>global</code>). The location is fixed forever, and must match where the data lives for CMEK.</li>
<li><strong>Key</strong>: has a purpose (symmetric encrypt/decrypt, asymmetric sign, asymmetric decrypt, MAC, raw encryption), a protection level and an optional rotation schedule. Key names are never reusable, even after deletion.</li>
<li><strong>Key version</strong>: the actual key material. Encrypt uses the <em>primary</em> version; decrypt finds the right version from the ciphertext automatically, so old data keeps decrypting after rotation.</li>
<li><strong>Rotation</strong>: <code>--rotation-period 90d</code> creates a new primary version on schedule (symmetric keys only; asymmetric keys are rotated by hand). Rotation does <em>not</em> re-encrypt existing data.</li>
<li><strong>Destroy</strong>: a version goes to <em>scheduled for destruction</em> for 30 days by default (configurable at key creation; an org policy can enforce a minimum), during which you can restore it. After that the material is gone, and so is every byte encrypted only with it.</li>
<li><strong>Autokey</strong>: enable it on a folder or project and developers who create a CMEK-capable resource (a bucket, a Cloud SQL instance) get an HSM key created and wired up for them, with the right location and service-agent permissions. It's the recommended way to get CMEK everywhere without a ticket per key.</li>
</ul>
<table>
<tr><th>Protection level</th><th>Where the key lives</th><th>Price per active version / month (as of 2026)</th></tr>
<tr><td><code>SOFTWARE</code></td><td>Google's KMS, FIPS 140-3 Level 1</td><td>$0.06</td></tr>
<tr><td><code>HSM</code> (Cloud HSM)</td><td>Google-run multi-tenant HSMs, FIPS 140-2 Level 3</td><td>$1.00 (AES and RSA 2048; EC and larger RSA cost more)</td></tr>
<tr><td><code>EXTERNAL</code> / <code>EXTERNAL_VPC</code> (Cloud EKM)</td><td>Your external key manager, over the internet or VPC</td><td>$3.00 plus the partner's fees</td></tr>
</table>
<p>Cryptographic operations cost $0.03 per 10,000 (some HSM asymmetric operations cost more); rotation and admin operations are free. Default quotas: 60,000 crypto requests per minute per project, and per region 500 per second for HSM symmetric and 50 per second for HSM asymmetric operations.</p>
<p><strong>Envelope encryption</strong>: KMS encrypt accepts at most 64 KiB, and every call is a network round trip. So you generate a fresh random 256-bit <strong>DEK</strong> locally for each object, encrypt the data with AES-GCM locally, ask KMS to encrypt the DEK with the <strong>KEK</strong> (your KMS key), and store the wrapped DEK next to the ciphertext. To read, KMS decrypts only the small DEK. Google services do exactly this for you when you set CMEK.</p>`,
`<ul>
<li><strong>Key ring</strong>: קבוצה עם שם של keys ב-<em>location</em> אחד (region, multi-region או <code>global</code>). ה-location קבוע לתמיד, ובשביל CMEK הוא חייב להתאים למקום שבו המידע יושב.</li>
<li><strong>Key</strong>: יש לו מטרה (הצפנה ופענוח סימטריים, חתימה אסימטרית, פענוח אסימטרי, MAC, raw encryption), רמת הגנה ולוח rotation אופציונלי. שמות של keys לא חוזרים לשימוש, גם אחרי מחיקה.</li>
<li><strong>Key version</strong>: חומר המפתח בפועל. הצפנה משתמשת בגרסה ה-<em>primary</em>; פענוח מוצא לבד את הגרסה הנכונה מתוך ה-ciphertext, אז מידע ישן ממשיך להתפענח אחרי rotation.</li>
<li><strong>Rotation</strong>: עם <code>--rotation-period 90d</code> נוצרת גרסת primary חדשה לפי לוח זמנים (רק ל-keys סימטריים; keys אסימטריים מחליפים ידנית). Rotation <em>לא</em> מצפין מחדש מידע קיים.</li>
<li><strong>השמדה</strong>: גרסה עוברת למצב <em>scheduled for destruction</em> ל-30 יום כברירת מחדל (אפשר לשנות ביצירת ה-key, ו-org policy יכולה לאכוף מינימום), ובזמן הזה אפשר לשחזר אותה. אחרי זה החומר נעלם, ואיתו כל byte שהוצפן רק איתו.</li>
<li><strong>Autokey</strong>: מפעילים אותו על folder או project, ומפתחים שיוצרים משאב שתומך ב-CMEK (bucket, instance של Cloud SQL) מקבלים key של HSM שנוצר ומחובר בשבילם, עם ה-location הנכון וההרשאות ל-service agent. זו הדרך המומלצת לקבל CMEK בכל מקום בלי ticket לכל key.</li>
</ul>
<table>
<tr><th>רמת הגנה</th><th>איפה המפתח יושב</th><th>מחיר לגרסה פעילה בחודש (נכון ל-2026)</th></tr>
<tr><td><code>SOFTWARE</code></td><td>ה-KMS של Google, FIPS 140-3 Level 1</td><td>$0.06</td></tr>
<tr><td><code>HSM</code> (Cloud HSM)</td><td>HSMs משותפים ש-Google מפעילים, FIPS 140-2 Level 3</td><td>$1.00 (ל-AES ול-RSA 2048; EC ו-RSA גדול יותר עולים יותר)</td></tr>
<tr><td><code>EXTERNAL</code> / <code>EXTERNAL_VPC</code> (Cloud EKM)</td><td>מנהל המפתחות החיצוני שלך, דרך האינטרנט או VPC</td><td>$3.00 ועוד העמלות של השותף</td></tr>
</table>
<p>פעולות קריפטוגרפיות עולות $0.03 ל-10,000 (חלק מהפעולות האסימטריות ב-HSM יקרות יותר); rotation ופעולות ניהול בחינם. Quotas ברירת מחדל: 60,000 בקשות קריפטו בדקה לכל project, ולכל region 500 בשנייה לפעולות HSM סימטריות ו-50 בשנייה לאסימטריות.</p>
<p><strong>Envelope encryption</strong>: הצפנה ב-KMS מקבלת לכל היותר 64 KiB, וכל קריאה היא round trip ברשת. לכן מייצרים מקומית <strong>DEK</strong> אקראי חדש של 256 bit לכל אובייקט, מצפינים את המידע מקומית עם AES-GCM, מבקשים מ-KMS להצפין את ה-DEK עם ה-<strong>KEK</strong> (ה-key שלך ב-KMS), ושומרים את ה-DEK העטוף ליד ה-ciphertext. כדי לקרוא, KMS מפענח רק את ה-DEK הקטן. שירותי Google עושים בדיוק את זה בשבילך כשמגדירים CMEK.</p>`
      )
    },
    {
      h: t("Hands-on: secrets, keys, IAM and code", "Hands-on: secrets, keys, IAM וקוד"),
      body: t(
`<pre># Secret Manager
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
<p>Terraform: a secret with user-managed replication, CMEK and one accessor:</p>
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
<p>Python: read a pinned secret version, and wrap a local data key with KMS:</p>
<pre>import os
from google.cloud import secretmanager, kms

sm = secretmanager.SecretManagerServiceClient()
pw = sm.access_secret_version(
    name="projects/contoso-prod/secrets/db-pass/versions/2").payload.data.decode()

KEK = "projects/contoso-prod/locations/europe-west1/keyRings/app/cryptoKeys/data-kek"
dek = os.urandom(32)                                   # fresh DEK per object
wrapped = kms.KeyManagementServiceClient().encrypt(
    request={"name": KEK, "plaintext": dek}).ciphertext
# encrypt the data locally with AES-GCM(dek), store wrapped next to it, drop dek</pre>`,
`<pre># Secret Manager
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
<p>Terraform: secret עם user-managed replication, CMEK ו-accessor אחד:</p>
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
<p>Python: קריאה של גרסת secret קבועה, ועטיפה של data key מקומי עם KMS:</p>
<pre>import os
from google.cloud import secretmanager, kms

sm = secretmanager.SecretManagerServiceClient()
pw = sm.access_secret_version(
    name="projects/contoso-prod/secrets/db-pass/versions/2").payload.data.decode()

KEK = "projects/contoso-prod/locations/europe-west1/keyRings/app/cryptoKeys/data-kek"
dek = os.urandom(32)                                   # fresh DEK per object
wrapped = kms.KeyManagementServiceClient().encrypt(
    request={"name": KEK, "plaintext": dek}).ciphertext
# encrypt the data locally with AES-GCM(dek), store wrapped next to it, drop dek</pre>`
      )
    },
    {
      h: t("Security, networking and Workload Identity Federation", "אבטחה, רשת ו-Workload Identity Federation"),
      body: t(
`<ul>
<li><strong>IAM per secret, not per project</strong>: <code>roles/secretmanager.secretAccessor</code> on the one secret a workload needs. Granting it at project level lets every service read every secret. Admins get <code>secretmanager.admin</code> <em>without</em> accessor if they shouldn't read values. In KMS, split <code>cloudkms.admin</code> (manage keys, can't use them) from <code>cloudkms.cryptoKeyEncrypterDecrypter</code> (use, can't manage).</li>
<li><strong>Audit</strong>: turn on Data Access audit logs for Secret Manager and KMS. Admin Activity logs are always on, but <code>AccessSecretVersion</code> and decrypt calls only show up in Data Access logs.</li>
<li><strong>CMEK</strong>: Secret Manager encrypts with Google-managed keys by default; CMEK adds your KMS key. With automatic replication the key must be in the <code>global</code> location; with user-managed replication you need a key per replica region. Disable the key and the secrets become unreadable: a kill switch, and an outage if done by mistake.</li>
<li><strong>Network</strong>: both APIs are Google APIs. Reach them privately with Private Google Access or a Private Service Connect endpoint for Google APIs, and put the projects in a <strong>VPC Service Controls</strong> perimeter so a stolen token can't read secrets from outside your network.</li>
<li><strong>No service-account JSON keys</strong>. A key file is a password that never expires and ends up in git, CI variables and laptops. Instead:
<ul>
<li>On Google Cloud (Cloud Run, GCE, Cloud Build): attach a service account; tokens come from the metadata server.</li>
<li>On GKE: <strong>Workload Identity Federation for GKE</strong>. A Kubernetes service account gets IAM roles directly, as the principal <code>principal://iam.googleapis.com/projects/PROJECT_NUMBER/locations/global/workloadIdentityPools/PROJECT_ID.svc.id.goog/subject/ns/NAMESPACE/sa/KSA</code>.</li>
<li>From GitHub Actions, GitLab, AWS or Azure: <strong>Workload Identity Federation</strong>. A pool + OIDC/SAML provider trusts the external token, with an attribute condition (for example <code>assertion.repository_owner=='contoso'</code>) so only your repos qualify.</li>
<li>Enforce it: org policy <code>iam.disableServiceAccountKeyCreation</code>.</li>
</ul></li>
</ul>
<pre>$ gcloud iam workload-identity-pools create github --location global
$ gcloud iam workload-identity-pools providers create-oidc gh --location global \\
    --workload-identity-pool github --issuer-uri https://token.actions.githubusercontent.com \\
    --attribute-mapping google.subject=assertion.sub,attribute.repository=assertion.repository \\
    --attribute-condition "assertion.repository_owner=='contoso'"
$ gcloud secrets add-iam-policy-binding deploy-token --role roles/secretmanager.secretAccessor \\
    --member "principalSet://iam.googleapis.com/projects/123456789012/locations/global/workloadIdentityPools/github/attribute.repository/contoso/api"</pre>`,
`<ul>
<li><strong>IAM לכל secret, לא לכל project</strong>: <code>roles/secretmanager.secretAccessor</code> רק על ה-secret שה-workload צריך. אם נותנים את זה ברמת ה-project, כל service קורא כל secret. אדמינים מקבלים <code>secretmanager.admin</code> <em>בלי</em> accessor אם הם לא אמורים לראות ערכים. ב-KMS מפרידים בין <code>cloudkms.admin</code> (מנהל keys ולא משתמש בהם) לבין <code>cloudkms.cryptoKeyEncrypterDecrypter</code> (משתמש ולא מנהל).</li>
<li><strong>Audit</strong>: מדליקים Data Access audit logs ל-Secret Manager ול-KMS. לוגים של Admin Activity תמיד דלוקים, אבל קריאות <code>AccessSecretVersion</code> ופענוחים מופיעים רק ב-Data Access logs.</li>
<li><strong>CMEK</strong>: Secret Manager מצפין כברירת מחדל עם מפתחות ש-Google מנהלים; CMEK מוסיף את ה-key שלך מ-KMS. עם automatic replication ה-key חייב להיות ב-location <code>global</code>; עם user-managed replication צריך key לכל region של replica. אם מנטרלים את ה-key, ה-secrets הופכים לבלתי קריאים: זה kill switch, וגם outage אם זה קרה בטעות.</li>
<li><strong>רשת</strong>: שני ה-APIs הם Google APIs. מגיעים אליהם באופן פרטי עם Private Google Access או עם endpoint של Private Service Connect ל-Google APIs, ושמים את ה-projects בתוך perimeter של <strong>VPC Service Controls</strong>, כדי ש-token גנוב לא יוכל לקרוא secrets מחוץ לרשת שלך.</li>
<li><strong>בלי JSON keys של service accounts</strong>. קובץ key הוא סיסמה שלא פגה אף פעם, ובסוף הוא מגיע ל-git, למשתני CI ולמחשבים ניידים. במקום זה:
<ul>
<li>בתוך Google Cloud (Cloud Run, GCE, Cloud Build): מצמידים service account, וה-tokens מגיעים משרת ה-metadata.</li>
<li>ב-GKE: <strong>Workload Identity Federation for GKE</strong>. Kubernetes service account מקבל IAM roles ישירות, כ-principal מהצורה <code>principal://iam.googleapis.com/projects/PROJECT_NUMBER/locations/global/workloadIdentityPools/PROJECT_ID.svc.id.goog/subject/ns/NAMESPACE/sa/KSA</code>.</li>
<li>מ-GitHub Actions, GitLab, AWS או Azure: <strong>Workload Identity Federation</strong>. Pool ועוד provider של OIDC/SAML סומכים על ה-token החיצוני, עם attribute condition (למשל <code>assertion.repository_owner=='contoso'</code>) כדי שרק ה-repos שלך יעברו.</li>
<li>אוכפים את זה עם ה-org policy <code>iam.disableServiceAccountKeyCreation</code>.</li>
</ul></li>
</ul>
<pre>$ gcloud iam workload-identity-pools create github --location global
$ gcloud iam workload-identity-pools providers create-oidc gh --location global \\
    --workload-identity-pool github --issuer-uri https://token.actions.githubusercontent.com \\
    --attribute-mapping google.subject=assertion.sub,attribute.repository=assertion.repository \\
    --attribute-condition "assertion.repository_owner=='contoso'"
$ gcloud secrets add-iam-policy-binding deploy-token --role roles/secretmanager.secretAccessor \\
    --member "principalSet://iam.googleapis.com/projects/123456789012/locations/global/workloadIdentityPools/github/attribute.repository/contoso/api"</pre>`
      )
    },
    {
      h: t("Scale, reliability, cost and equivalents", "Scale, אמינות, עלות ומקבילים"),
      body: t(
`<p><strong>Scale</strong>: 90,000 secret accesses per minute per project sounds like a lot until 400 pods fetch 5 secrets on every request. Read secrets at startup (or mount them) and cache them in memory; refresh on a timer or on a rotation event. For KMS, envelope encryption keeps you to one call per object, not per read of every block, and the 500 QPS per region HSM quota is the one people hit.</p>
<p><strong>Reliability</strong>: both are regional or multi-regional services with high availability built in. Your failure modes are self-inflicted: a destroyed secret version still referenced by a pinned deployment, a disabled CMEK key, a KMS key ring in a region that doesn't match the data, or an expired secret TTL. Put an org-policy minimum on the destroy delay and alert on <code>DestroyCryptoKeyVersion</code> and <code>DisableSecretVersion</code> in audit logs.</p>
<p><strong>Cost</strong>: usually small. Napkin: 200 secrets × 3 kept versions × automatic replication = 600 versions × $0.06 ≈ $36 a month; 50 million accesses ≈ $150. That second number is the surprise: it comes from fetching on every request. With user-managed replication in 3 regions the version cost triples. KMS: 100 HSM keys ≈ $100 a month, plus rotations creating versions that stay active (and billed) until you destroy them.</p>
<p><strong>Alert on</strong>: secret access errors (PERMISSION_DENIED, FAILED_PRECONDITION on disabled versions), KMS request errors and quota usage per region, upcoming key-version destruction, rotation messages that were published but produced no new version (a rotation function that silently failed), and any service-account key creation.</p>
<table>
<tr><th>Google Cloud</th><th>AWS</th><th>Azure</th><th>Key difference</th></tr>
<tr><td>Secret Manager</td><td>Secrets Manager (and SSM Parameter Store)</td><td>Key Vault secrets</td><td>AWS Secrets Manager can run rotation Lambdas for you (RDS built in); Google only notifies</td></tr>
<tr><td>Cloud KMS (software, HSM)</td><td>AWS KMS</td><td>Key Vault keys (Standard / Premium HSM), Managed HSM</td><td>Azure keeps secrets, keys and certificates in one vault resource</td></tr>
<tr><td>Cloud EKM</td><td>KMS External Key Store (XKS)</td><td>Managed HSM, key import (BYOK)</td><td>EKM keeps the key fully outside Google</td></tr>
<tr><td>Workload Identity Federation</td><td>IAM OIDC providers + IRSA / EKS Pod Identity</td><td>Workload identity federation on managed identities</td><td>Same idea everywhere: trade an external token for short-lived cloud credentials</td></tr>
</table>
<p><strong>Migrating from AWS</strong>: Secrets Manager rotation Lambdas become a Pub/Sub-triggered Cloud Run function you write; KMS key policies become IAM bindings on the key; per-request <code>GetSecretValue</code> habits should become startup reads plus cache.</p>`,
`<p><strong>Scale</strong>: 90,000 גישות ל-secrets בדקה לכל project נשמע הרבה, עד ש-400 Pod-ים מושכים 5 secrets בכל בקשה. קוראים secrets בעלייה (או עושים להם mount) ושומרים אותם בזיכרון; מרעננים לפי טיימר או לפי event של rotation. ב-KMS, envelope encryption שומר על קריאה אחת לכל אובייקט ולא לכל קריאה של כל block, וה-quota של 500 QPS לכל region ב-HSM היא זו שאנשים נתקלים בה.</p>
<p><strong>אמינות</strong>: שני השירותים אזוריים או multi-regional עם זמינות גבוהה מובנית. תקלות אצלך הן תוצרת בית: גרסת secret שהושמדה ועדיין מוצמדת ל-deployment, key של CMEK שנוטרל, key ring ב-region שלא מתאים למידע, או TTL של secret שפג. מגדירים ב-org policy מינימום לזמן ההשמדה, ומתריעים על <code>DestroyCryptoKeyVersion</code> ועל <code>DisableSecretVersion</code> ב-audit logs.</p>
<p><strong>עלות</strong>: בדרך כלל קטנה. חשבון מהיר: 200 secrets כפול 3 גרסאות שנשמרות, ב-automatic replication, זה 600 גרסאות כפול $0.06, בערך $36 בחודש; 50 מיליון גישות זה בערך $150. המספר השני הוא ההפתעה, והוא נובע ממשיכה בכל בקשה. עם user-managed replication בשלושה regions עלות הגרסאות משולשת. ב-KMS: 100 keys של HSM זה בערך $100 בחודש, ועוד rotations שיוצרים גרסאות שנשארות פעילות (ומחויבות) עד שמשמידים אותן.</p>
<p><strong>על מה להתריע</strong>: שגיאות גישה ל-secrets (PERMISSION_DENIED, ו-FAILED_PRECONDITION על גרסאות disabled), שגיאות בקשות ל-KMS וניצול quota לכל region, השמדה מתוכננת של key versions, הודעות rotation שפורסמו בלי שנוצרה גרסה חדשה (פונקציית rotation שנכשלה בשקט), וכל יצירה של service-account key.</p>
<table>
<tr><th>Google Cloud</th><th>AWS</th><th>Azure</th><th>ההבדל המרכזי</th></tr>
<tr><td>Secret Manager</td><td>Secrets Manager (וגם SSM Parameter Store)</td><td>Key Vault secrets</td><td>ב-AWS Secrets Manager יכול להריץ בשבילך Lambdas של rotation (עם תמיכה מובנית ב-RDS); ב-Google יש רק התראה</td></tr>
<tr><td>Cloud KMS (software, HSM)</td><td>AWS KMS</td><td>Key Vault keys (Standard / Premium HSM), Managed HSM</td><td>ב-Azure שומרים secrets, keys ותעודות במשאב vault אחד</td></tr>
<tr><td>Cloud EKM</td><td>KMS External Key Store (XKS)</td><td>Managed HSM, ייבוא keys (BYOK)</td><td>ב-EKM ה-key נשאר לגמרי מחוץ ל-Google</td></tr>
<tr><td>Workload Identity Federation</td><td>IAM OIDC providers ועוד IRSA או EKS Pod Identity</td><td>Workload identity federation על managed identities</td><td>אותו רעיון בכל מקום: מחליפים token חיצוני ב-credentials קצרי-חיים של הענן</td></tr>
</table>
<p><strong>מעבר מ-AWS</strong>: Lambdas של rotation ב-Secrets Manager הופכות ל-Cloud Run function שאתה כותב ומופעלת מ-Pub/Sub; key policies של KMS הופכות ל-IAM bindings על ה-key; ההרגל לקרוא <code>GetSecretValue</code> בכל בקשה צריך להפוך לקריאה בעלייה ועוד cache.</p>`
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
  analogy: t(
    "Cloud SQL is a staffed apartment instead of your own house. You still choose the furniture (schema, indexes, queries), but the building handles plumbing, locks and repairs (patching, backups, failover). HA is a twin apartment on another floor with every change copied there before the door closes; if your floor floods, you move upstairs within a minute, same address. Maintenance is the building's monthly inspection: on Enterprise they knock and you step out for half a minute; on Enterprise Plus they barely ring the bell.",
    "Cloud SQL זה דירה עם שירותי ניהול במקום בית פרטי. את הרהיטים אתה עדיין בוחר (schema, indexes, queries), אבל הבניין מטפל באינסטלציה, במנעולים ובתיקונים (patching, גיבויים, failover). HA זו דירת תאומה בקומה אחרת, וכל שינוי מועתק אליה לפני שהדלת נסגרת; אם הקומה שלך מוצפת, אתה עובר למעלה תוך דקה, ובאותה כתובת. Maintenance זו הביקורת החודשית של הבניין: ב-Enterprise דופקים בדלת ואתה יוצא לחצי דקה; ב-Enterprise Plus בקושי מצלצלים."
  ),
  sections: [
    {
      h: t("What it is and when to use it", "מה זה ומתי להשתמש בזה"),
      body: t(
`<p><strong>db-managed-cloud</strong> compared RDS, Aurora, Cloud SQL and AlloyDB and listed what stays your job on any managed database. This lesson is Cloud SQL specifically: the knobs, the numbers, and the traps.</p>
<p>Cloud SQL runs a stock engine (MySQL 5.6 to 9.x, PostgreSQL up to the current major, SQL Server 2017 and later) on a Google-managed VM with a Hyperdisk or persistent disk. You get automated backups, PITR, patching, HA, replicas, flags instead of <code>postgresql.conf</code>, and no SSH or superuser.</p>
<table>
<tr><th>Need</th><th>Pick</th></tr>
<tr><td>A normal OLTP app on PostgreSQL / MySQL / SQL Server, up to a few TB and tens of thousands of QPS</td><td><strong>Cloud SQL</strong></td></tr>
<tr><td>PostgreSQL with heavy reads or analytics on the same data, faster failover, columnar engine, read pools</td><td><strong>AlloyDB</strong> (PostgreSQL-compatible, disaggregated storage, priced higher)</td></tr>
<tr><td>Writes beyond one primary, global strong consistency, 99.999%, horizontal scale</td><td><strong>Spanner</strong> (different data model and cost profile)</td></tr>
<tr><td>Extensions or superuser access Cloud SQL doesn't allow, or exotic replication</td><td>Self-managed on GKE (CloudNativePG) or GCE</td></tr>
</table>
<p><strong>Don't use it</strong> as a queue, a cache, or for a single table heading past 32 TB (PostgreSQL's per-table limit here) or an instance beyond 64 TB: by then you need sharding or Spanner.</p>`,
`<p>השיעור <strong>db-managed-cloud</strong> השווה בין RDS, Aurora, Cloud SQL ו-AlloyDB, ופירט מה נשאר באחריותך בכל DB מנוהל. השיעור הזה עוסק רק ב-Cloud SQL: ההגדרות, המספרים והמלכודות.</p>
<p>Cloud SQL מריץ engine רגיל (MySQL מ-5.6 ועד 9.x, PostgreSQL עד הגרסה הראשית העדכנית, SQL Server מ-2017 והלאה) על VM ש-Google מנהלים, עם Hyperdisk או persistent disk. מקבלים גיבויים אוטומטיים, PITR, patching, HA, replicas, flags במקום <code>postgresql.conf</code>, ובלי SSH ובלי superuser.</p>
<table>
<tr><th>צורך</th><th>בחירה</th></tr>
<tr><td>אפליקציית OLTP רגילה על PostgreSQL, MySQL או SQL Server, עד כמה TB ועשרות אלפי QPS</td><td><strong>Cloud SQL</strong></td></tr>
<tr><td>PostgreSQL עם הרבה קריאות או אנליטיקה על אותו מידע, failover מהיר יותר, columnar engine, read pools</td><td><strong>AlloyDB</strong> (תואם PostgreSQL, storage מופרד, ויקר יותר)</td></tr>
<tr><td>כתיבות מעבר ל-primary אחד, consistency חזק גלובלי, 99.999%, scale אופקי</td><td><strong>Spanner</strong> (מודל מידע ופרופיל עלות אחרים)</td></tr>
<tr><td>Extensions או superuser ש-Cloud SQL לא מאפשר, או replication אקזוטי</td><td>ניהול עצמי על GKE (CloudNativePG) או על GCE</td></tr>
</table>
<p><strong>מתי לא:</strong> כתור, כ-cache, או לטבלה אחת שמתקרבת ל-32 TB (המגבלה לטבלה ב-PostgreSQL כאן) או ל-instance מעל 64 TB: בשלב הזה צריך sharding או Spanner.</p>`
      )
    },
    {
      h: t("The core model: editions, machine sizes, storage, connections", "מודל הליבה: editions, גדלי מכונה, storage וחיבורים"),
      body: t(
`<table>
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
<p>An in-place upgrade from Enterprise to Enterprise Plus takes sub-second downtime. The console defaults to Enterprise Plus; gcloud defaults depend on engine version, so always pass <code>--edition</code>.</p>
<ul>
<li><strong>Storage</strong>: up to 64 TB (3 TB on shared-core). With <em>automatic storage increase</em> Cloud SQL checks every 30 seconds and adds capacity when free space drops below a threshold. The increase is permanent: shrinking is a separate manual operation that restarts the instance and can take long. Set an auto-increase limit. A full disk takes the instance offline.</li>
<li><strong>Connections</strong>: PostgreSQL's <code>max_connections</code> default depends on memory: 25 (tiny), 50 (~1.7 GB), 100 (3.75 GB+), 200 (6 GB+), 400 (7.5 GB+), 500 (15 GB+), 600 (30 GB+), 800 (60 GB+), 1,000 (120 GB+). Each PostgreSQL connection is a process with its own memory, so more connections is not free.</li>
<li><strong>Managed Connection Pooling</strong> (Enterprise Plus): a built-in pooler, transaction mode by default (session mode available), on its own port. Transaction mode breaks session features (session advisory locks, <code>SET</code> outside a transaction, some prepared-statement usage): same rules as PgBouncer.</li>
</ul>`,
`<table>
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
<p>שדרוג במקום מ-Enterprise ל-Enterprise Plus לוקח downtime של פחות משנייה. ה-console בוחר Enterprise Plus כברירת מחדל; ב-gcloud ברירת המחדל תלויה בגרסת ה-engine, אז תמיד תעביר <code>--edition</code>.</p>
<ul>
<li><strong>Storage</strong>: עד 64 TB (3 TB ב-shared-core). עם <em>automatic storage increase</em>, Cloud SQL בודק כל 30 שניות ומוסיף נפח כשהמקום הפנוי יורד מתחת לסף. ההגדלה קבועה: הקטנה היא פעולה ידנית נפרדת שעושה restart ל-instance ויכולה לקחת זמן. תגדיר limit להגדלה האוטומטית. דיסק מלא מוריד את ה-instance.</li>
<li><strong>חיבורים</strong>: ברירת המחדל של <code>max_connections</code> ב-PostgreSQL תלויה בזיכרון: 25 (tiny), 50 (~1.7 GB), 100 (מ-3.75 GB), 200 (מ-6 GB), 400 (מ-7.5 GB), 500 (מ-15 GB), 600 (מ-30 GB), 800 (מ-60 GB), 1,000 (מ-120 GB). כל חיבור ב-PostgreSQL הוא תהליך עם זיכרון משלו, אז עוד חיבורים זה לא בחינם.</li>
<li><strong>Managed Connection Pooling</strong> (Enterprise Plus): pooler מובנה, במצב transaction כברירת מחדל (יש גם מצב session), על port משלו. מצב transaction שובר יכולות של session (advisory locks ברמת session, <code>SET</code> מחוץ ל-transaction, חלק מהשימושים ב-prepared statements): אותם כללים כמו ב-PgBouncer.</li>
</ul>`
      )
    },
    {
      h: t("Hands-on: create, connect, back up", "Hands-on: יצירה, חיבור וגיבוי"),
      body: t(
`<pre># Private-IP-only PostgreSQL, HA, PITR, maintenance window, IAM auth on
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
<p>Terraform:</p>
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
<p>Python with the Cloud SQL Python Connector and automatic IAM auth (no password, no proxy process):</p>
<pre>from google.cloud.sql.connector import Connector, IPTypes
import sqlalchemy

connector = Connector(ip_type=IPTypes.PRIVATE, refresh_strategy="lazy")
engine = sqlalchemy.create_engine(
    "postgresql+pg8000://",
    creator=lambda: connector.connect("contoso-prod:europe-west1:orders-db", "pg8000",
                                      user="api-sa@contoso-prod.iam", db="orders",
                                      enable_iam_auth=True),
    pool_size=5, max_overflow=2, pool_pre_ping=True)</pre>`,
`<pre># Private-IP-only PostgreSQL, HA, PITR, maintenance window, IAM auth on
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
<p>Terraform:</p>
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
<p>Python עם Cloud SQL Python Connector ו-IAM auth אוטומטי (בלי סיסמה ובלי תהליך proxy):</p>
<pre>from google.cloud.sql.connector import Connector, IPTypes
import sqlalchemy

connector = Connector(ip_type=IPTypes.PRIVATE, refresh_strategy="lazy")
engine = sqlalchemy.create_engine(
    "postgresql+pg8000://",
    creator=lambda: connector.connect("contoso-prod:europe-west1:orders-db", "pg8000",
                                      user="api-sa@contoso-prod.iam", db="orders",
                                      enable_iam_auth=True),
    pool_size=5, max_overflow=2, pool_pre_ping=True)</pre>`
      )
    },
    {
      h: t("Security and networking: how to connect", "אבטחה ורשת: איך מתחברים"),
      body: t(
`<table>
<tr><th>Path</th><th>How it works</th><th>Use when</th></tr>
<tr><td><strong>Private IP</strong> (private services access)</td><td>VPC peering to Google's service-producer network; you reserve an IP range for it</td><td>Default choice inside one VPC or Shared VPC. Not transitive: peered or on-prem networks need extra routing</td></tr>
<tr><td><strong>Private Service Connect</strong></td><td>An endpoint (an IP in <em>your</em> subnet) points to the instance's service attachment; allowed projects are listed on the instance</td><td>Many VPCs or projects, overlapping ranges, no peering wanted; Enterprise Plus write endpoints</td></tr>
<tr><td><strong>Public IP + authorized networks</strong></td><td>Internet-reachable IP, allow-list of CIDRs</td><td>Avoid. If you must have a public IP, use it only through the Auth Proxy or connectors with <em>no</em> authorized networks</td></tr>
</table>
<ul>
<li><strong>Cloud SQL Auth Proxy and language connectors</strong> (Python, Java, Go, Node): authorize each connection with IAM (<code>roles/cloudsql.client</code>) and wrap it in TLS 1.3 with automatically rotated certificates, over ports 443 (API) and 3307 (data). No CA bundles to manage and no IP allow-lists. Run the proxy as a sidecar on GKE, or use the built-in Cloud SQL connection on Cloud Run.</li>
<li><strong>IAM database authentication</strong>: a database user mapped to a Google user, group or service account; the login password is a short-lived OAuth token. <em>Automatic</em> mode lets the proxy or connector fetch and inject the token; <em>manual</em> mode means you pass a token as the password. You still <code>GRANT</code> SQL privileges to that user, and IAM-group users inherit privileges from the group.</li>
<li><strong>Enforce TLS</strong> with <code>ssl_mode = ENCRYPTED_ONLY</code> (or <code>TRUSTED_CLIENT_CERTIFICATE_REQUIRED</code>), and turn on <code>deletion_protection</code>.</li>
<li><strong>CMEK</strong>: encrypt the disk and backups with your KMS key (set at creation, key in the same region). If the key is disabled, the instance stops.</li>
<li><strong>Superuser</strong>: there's none. <code>cloudsqlsuperuser</code> is close but can't touch the filesystem or replication slots belonging to Google. Some extensions and flags are allowed only from a list.</li>
</ul>
<blockquote>⚠️ Production tip: Cloud Run's built-in Cloud SQL connection caps each instance at 100 connections to the database. 200 Cloud Run instances × 100 is 20,000 possible connections against a <code>max_connections</code> of 800. Set pool sizes and <code>max-instances</code> so their product fits, or put managed pooling in between.</blockquote>`,
`<table>
<tr><th>דרך</th><th>איך זה עובד</th><th>מתי להשתמש</th></tr>
<tr><td><strong>Private IP</strong> (private services access)</td><td>VPC peering לרשת ה-service producer של Google; שומרים לזה טווח IP</td><td>הבחירה הרגילה בתוך VPC אחד או Shared VPC. לא טרנזיטיבי: רשתות ב-peering או on-prem צריכות routing נוסף</td></tr>
<tr><td><strong>Private Service Connect</strong></td><td>Endpoint (כתובת IP ב-subnet <em>שלך</em>) שמצביע על ה-service attachment של ה-instance; ה-projects המורשים רשומים על ה-instance</td><td>הרבה VPCs או projects, טווחים חופפים, כשלא רוצים peering; write endpoints של Enterprise Plus</td></tr>
<tr><td><strong>Public IP ועוד authorized networks</strong></td><td>IP שנגיש מהאינטרנט, ורשימת CIDRs מורשים</td><td>להימנע. אם חייבים IP ציבורי, משתמשים בו רק דרך ה-Auth Proxy או connectors, <em>בלי</em> authorized networks</td></tr>
</table>
<ul>
<li><strong>Cloud SQL Auth Proxy ו-connectors לשפות</strong> (Python, Java, Go, Node): מאשרים כל חיבור עם IAM (<code>roles/cloudsql.client</code>) ועוטפים אותו ב-TLS 1.3 עם תעודות שמתחלפות אוטומטית, על ports 443 (API) ו-3307 (מידע). אין CA bundles לנהל ואין רשימות IP מורשות. ב-GKE מריצים את ה-proxy כ-sidecar, וב-Cloud Run משתמשים בחיבור המובנה ל-Cloud SQL.</li>
<li><strong>IAM database authentication</strong>: user ב-DB שממופה ל-user, group או service account של Google; הסיסמה בהתחברות היא OAuth token קצר-חיים. במצב <em>automatic</em> ה-proxy או ה-connector מביאים ומזריקים את ה-token; במצב <em>manual</em> אתה מעביר token בתור סיסמה. עדיין צריך לעשות <code>GRANT</code> להרשאות SQL ל-user הזה, ו-users של IAM group יורשים הרשאות מה-group.</li>
<li><strong>אוכפים TLS</strong> עם <code>ssl_mode = ENCRYPTED_ONLY</code> (או <code>TRUSTED_CLIENT_CERTIFICATE_REQUIRED</code>), ומדליקים <code>deletion_protection</code>.</li>
<li><strong>CMEK</strong>: מצפינים את הדיסק והגיבויים עם ה-key שלך מ-KMS (נקבע ביצירה, key באותו region). אם ה-key מנוטרל, ה-instance נעצר.</li>
<li><strong>Superuser</strong>: אין. <code>cloudsqlsuperuser</code> קרוב, אבל לא נוגע ב-filesystem או ב-replication slots ששייכים ל-Google. חלק מה-extensions וה-flags מותרים רק מתוך רשימה.</li>
</ul>
<blockquote>⚠️ טיפ מפרודקשן: החיבור המובנה של Cloud Run ל-Cloud SQL מגביל כל instance ל-100 חיבורים ל-DB. 200 instances של Cloud Run כפול 100 זה 20,000 חיבורים אפשריים מול <code>max_connections</code> של 800. תקבע גודל pool ו-<code>max-instances</code> כך שהמכפלה נכנסת, או תשים pooling מנוהל באמצע.</blockquote>`
      )
    },
    {
      h: t("Scale, reliability and cost", "Scale, אמינות ועלות"),
      body: t(
`<p><strong>HA (availability type REGIONAL)</strong>: primary in zone A, standby in zone B, every write synchronously replicated to both zones' disks before commit, so RPO is 0 for a zone failure. Heartbeats run every second; after several are missed, the standby takes over the same IP. Expect about 60 seconds of unavailability. The standby serves no reads and costs about as much as the primary. After failover you can fail back on purpose.</p>
<p><strong>Read replicas</strong>: asynchronous, same region or <strong>cross-region</strong>, and replicas can cascade. Use them to scale reads and for DR: promoting a cross-region replica is a manual, one-way step with RPO equal to replica lag. Enterprise Plus adds <strong>advanced DR</strong>: a designated DR replica with switchover and replica failover, plus a write endpoint DNS name that follows the primary so apps don't change connection strings.</p>
<p><strong>Backups</strong>: automated daily backups with configurable retention, on-demand backups kept until you delete them, and PITR from transaction logs (7 days max on Enterprise, 35 on Enterprise Plus). A restore or PITR creates or overwrites an instance with a <em>new IP</em>; practise <code>clone --point-in-time</code>. If you delete an instance, automated backups go with it unless you enabled retained backups. <strong>Enhanced backups</strong> (Backup and DR service) add enforced retention in a separate vault project.</p>
<p><strong>Maintenance</strong>: pick a one-hour weekly window, an update track (<code>week1</code>, <code>week2</code>, <code>week5</code> = 7-14, 15-21 or 35-42 days after notification), and deny periods of up to 90 days for freezes. Put staging on an earlier track than production. Without a window, maintenance lands in the default weekday-night or weekend window in the instance's time zone.</p>
<p><strong>Cost levers</strong>: vCPU and memory per hour (the biggest line; HA doubles it), storage per GB-month (HA doubles that too), backups beyond the instance's size, network egress for cross-region replicas, and Enterprise Plus premium. Committed use discounts lower the price of steady instances. Classic surprises: dev instances that run all weekend (stop them, or use shared-core), storage auto-increase after a one-off bulk load or a runaway log table, and cross-region replicas kept "just in case" at full size.</p>
<p><strong>Alert on</strong>: CPU over 80% sustained, disk utilization and the auto-increase limit, <code>postgresql.num_backends</code> against <code>max_connections</code>, replica lag (<code>replication/replica_lag</code>), transaction ID wraparound age on PostgreSQL, and failed backups.</p>`,
`<p><strong>HA (availability type REGIONAL)</strong>: ה-primary ב-zone A, ה-standby ב-zone B, וכל כתיבה משוכפלת באופן סינכרוני לדיסקים בשני ה-zones לפני commit, כך שה-RPO הוא 0 בנפילת zone. Heartbeats רצים כל שנייה; אחרי שכמה מהם לא מגיעים, ה-standby לוקח את אותה כתובת IP. תצפה לבערך 60 שניות של חוסר זמינות. ה-standby לא משרת קריאות, ועולה בערך כמו ה-primary. אחרי failover אפשר לעשות failback מכוון.</p>
<p><strong>Read replicas</strong>: אסינכרוניים, באותו region או <strong>cross-region</strong>, ואפשר לשרשר replicas. משתמשים בהם להגדלת קריאות ול-DR: promote ל-replica ב-region אחר הוא צעד ידני וחד-כיווני, וה-RPO שווה ל-lag של ה-replica. Enterprise Plus מוסיף <strong>DR מתקדם</strong>: replica ייעודי ל-DR עם switchover ו-replica failover, ועוד שם DNS של write endpoint שעוקב אחרי ה-primary, כך שאפליקציות לא צריכות לשנות connection strings.</p>
<p><strong>גיבויים</strong>: גיבויים אוטומטיים יומיים עם retention שאפשר להגדיר, גיבויי on-demand שנשמרים עד שמוחקים אותם, ו-PITR מלוגים של transactions (עד 7 ימים ב-Enterprise, ועד 35 ב-Enterprise Plus). Restore או PITR יוצרים instance או דורסים instance עם <em>IP חדש</em>; תתרגל <code>clone --point-in-time</code>. אם מוחקים instance, הגיבויים האוטומטיים נמחקים איתו, אלא אם הפעלת retained backups. <strong>Enhanced backups</strong> (שירות Backup and DR) מוסיפים retention אכוף ב-vault שיושב ב-project נפרד.</p>
<p><strong>Maintenance</strong>: בוחרים חלון שבועי של שעה, update track (<code>week1</code>, <code>week2</code>, <code>week5</code>, כלומר 7-14, 15-21 או 35-42 ימים אחרי ההודעה), ו-deny periods של עד 90 יום לתקופות הקפאה. שמים את staging על track מוקדם יותר מפרודקשן. בלי חלון, ה-maintenance נופל בחלון ברירת המחדל של לילות אמצע השבוע או של סוף השבוע, לפי אזור הזמן של ה-instance.</p>
<p><strong>מנופי עלות</strong>: vCPU וזיכרון לשעה (השורה הגדולה; HA מכפיל אותה), storage לכל GB בחודש (גם אותו HA מכפיל), גיבויים מעבר לגודל ה-instance, egress ברשת ל-replicas ב-regions אחרים, והתוספת של Enterprise Plus. Committed use discounts מורידים את המחיר של instances יציבים. הפתעות קלאסיות: instances של dev שרצים כל סוף השבוע (עוצרים אותם, או משתמשים ב-shared-core), הגדלה אוטומטית של storage אחרי טעינה חד-פעמית גדולה או טבלת לוגים שיצאה משליטה, ו-replicas ב-region אחר שנשמרים "ליתר ביטחון" בגודל מלא.</p>
<p><strong>על מה להתריע</strong>: CPU מעל 80% לאורך זמן, ניצול דיסק וה-limit של ההגדלה האוטומטית, <code>postgresql.num_backends</code> מול <code>max_connections</code>, lag של replicas (<code>replication/replica_lag</code>), הגיל של transaction ID wraparound ב-PostgreSQL, וגיבויים שנכשלו.</p>`
      )
    },
    {
      h: t("Equivalents in other clouds", "המקבילים בעננים אחרים"),
      body: t(
`<table>
<tr><th>Cloud SQL feature</th><th>AWS</th><th>Azure</th><th>Key difference</th></tr>
<tr><td>Cloud SQL (MySQL / PostgreSQL / SQL Server)</td><td>RDS</td><td>Azure Database for PostgreSQL / MySQL Flexible Server, Azure SQL Managed Instance</td><td>Similar VM-plus-disk model everywhere</td></tr>
<tr><td>HA (regional, synchronous standby)</td><td>RDS Multi-AZ (instance or cluster with 2 readable standbys)</td><td>Zone-redundant HA</td><td>RDS Multi-AZ cluster standbys serve reads; Cloud SQL's standby doesn't</td></tr>
<tr><td>AlloyDB</td><td>Aurora PostgreSQL</td><td>No direct equivalent; Flexible Server is the closest</td><td>AlloyDB and Aurora separate compute from replicated storage</td></tr>
<tr><td>Auth Proxy + IAM DB auth</td><td>RDS IAM authentication, RDS Proxy</td><td>Microsoft Entra authentication</td><td>Cloud SQL connectors also handle TLS and authorization per connection</td></tr>
<tr><td>Managed Connection Pooling</td><td>RDS Proxy (separate, billed per vCPU)</td><td>Built-in PgBouncer on Flexible Server</td><td>Cloud SQL's is Enterprise Plus only</td></tr>
<tr><td>Private IP / PSC</td><td>VPC subnets, PrivateLink</td><td>VNet injection, private endpoints</td><td>Cloud SQL private IP rides on VPC peering, which isn't transitive</td></tr>
</table>
<p><strong>Migrating from RDS</strong>: Database Migration Service does continuous replication from RDS PostgreSQL/MySQL into Cloud SQL, then a short cutover. Map parameter groups to database flags, RDS Proxy to managed pooling or app-side pools, IAM auth to Cloud SQL IAM users, and note the HA standby isn't readable here. Rehearse a PITR restore before you call it done.</p>`,
`<table>
<tr><th>יכולת ב-Cloud SQL</th><th>AWS</th><th>Azure</th><th>ההבדל המרכזי</th></tr>
<tr><td>Cloud SQL (MySQL / PostgreSQL / SQL Server)</td><td>RDS</td><td>Azure Database for PostgreSQL / MySQL Flexible Server, Azure SQL Managed Instance</td><td>מודל דומה של VM ודיסק בכל מקום</td></tr>
<tr><td>HA (אזורי, standby סינכרוני)</td><td>RDS Multi-AZ (instance, או cluster עם 2 standbys קריאים)</td><td>Zone-redundant HA</td><td>ב-RDS Multi-AZ cluster ה-standbys משרתים קריאות; ב-Cloud SQL ה-standby לא</td></tr>
<tr><td>AlloyDB</td><td>Aurora PostgreSQL</td><td>אין מקביל ישיר; Flexible Server הכי קרוב</td><td>ב-AlloyDB וב-Aurora ה-compute מופרד מ-storage משוכפל</td></tr>
<tr><td>Auth Proxy ו-IAM DB auth</td><td>RDS IAM authentication, RDS Proxy</td><td>Microsoft Entra authentication</td><td>ה-connectors של Cloud SQL מטפלים גם ב-TLS ובהרשאה לכל חיבור</td></tr>
<tr><td>Managed Connection Pooling</td><td>RDS Proxy (נפרד, ומחויב לפי vCPU)</td><td>PgBouncer מובנה ב-Flexible Server</td><td>ב-Cloud SQL זה רק ב-Enterprise Plus</td></tr>
<tr><td>Private IP / PSC</td><td>Subnets של VPC, PrivateLink</td><td>VNet injection, private endpoints</td><td>ה-private IP של Cloud SQL רוכב על VPC peering, שאינו טרנזיטיבי</td></tr>
</table>
<p><strong>מעבר מ-RDS</strong>: Database Migration Service עושה replication רציף מ-RDS PostgreSQL/MySQL ל-Cloud SQL, ואחר כך cutover קצר. ממפים parameter groups ל-database flags, RDS Proxy ל-pooling מנוהל או ל-pools באפליקציה, IAM auth ל-IAM users של Cloud SQL, ושמים לב שה-standby של HA לא קריא כאן. לפני שמכריזים שסיימנו, מתרגלים restore של PITR.</p>`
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
