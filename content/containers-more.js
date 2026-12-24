// Track: containers — deeper: runtimes & OCI, registries, BuildKit builds, slim/hardened images
window.INFRA = window.INFRA || { lessons: [], glossary: [], scenarios: [] };
var INFRA = window.INFRA; // explicit binding so the file also runs in non-browser sandboxes (tools/validate.js)

/* ============================== RUNTIMES & OCI ============================== */
INFRA.lessons.push({
  id: "container-runtimes-oci",
  track: "containers",
  order: 20,
  icon: "⚙️",
  level: 3,
  minutes: 12,
  title: { en: "Container runtimes & OCI: what actually runs your container", he: "Container runtimes ו-OCI: מה באמת מריץ את הקונטיינר שלך" },
  tldr: {
    en: "OCI defines three specs (image, runtime, distribution); Kubernetes talks CRI to a high-level runtime (containerd or CRI-O), which unpacks content-addressed layers and asks a low-level runtime (runc, crun, or a sandbox like gVisor/Kata) to create the process.",
    he: "OCI מגדיר שלושה תקנים (image, runtime, distribution); Kubernetes מדבר CRI עם runtime ברמה גבוהה (containerd או CRI-O), שפורס שכבות שמזוהות לפי hash ומבקש מ-runtime נמוך (runc, crun, או sandbox כמו gVisor/Kata) ליצור את התהליך."
  },
  intro: {
    en: `<p>A Pod misbehaves, so you connect to its node, type <code>docker ps</code>, and get <code>command not found</code>. Yet the node is running thirty containers, and some of them were built with <code>docker build</code> on your own laptop. If Docker isn't here, who is running them?</p>
<p>The answer is a chain of small programs, each with one job, and a set of standards that lets you replace any of them. In this lesson we'll follow an image from the registry until it becomes a process. By the end you'll know which tool to use on a node, what really happens when a container starts, and how to put a stronger wall around code you don't trust.</p>`,
    he: `<p>Pod אחד מתנהג לא יפה, אז אתה מתחבר ל-node שלו, מקליד <code>docker ps</code>, ומקבל <code>command not found</code>. ובכל זאת רצים על ה-node שלושים קונטיינרים, וחלקם נבנו עם <code>docker build</code> על הלפטופ שלך. אם Docker לא כאן, מי מריץ אותם?</p>
<p>התשובה היא שרשרת של תוכנות קטנות, שלכל אחת עבודה אחת, ואוסף תקנים שמאפשר להחליף כל אחת מהן. בשיעור הזה נלווה image מה-registry ועד שהוא הופך לתהליך. בסוף תדע באיזה כלי להשתמש על ה-node, מה באמת קורה כשקונטיינר עולה, ואיך לשים קיר חזק יותר סביב קוד שאתה לא סומך עליו.</p>`
  },
  analogy: {
    en: "Think of a restaurant. The OCI image spec is the standard recipe card format, the distribution spec is how the supplier delivers ingredients, and the runtime spec is the standard kitchen station. The kubelet is the head waiter taking orders (CRI), containerd/CRI-O is the kitchen manager who fetches ingredients and preps stations, and runc is the cook who actually fires the pan — then leaves. A sandboxed runtime is the same cook working inside a fireproof glass booth.",
    he: "תחשוב על מסעדה. ה-image spec של OCI הוא פורמט כרטיס מתכון סטנדרטי, ה-distribution spec הוא איך הספק מביא את חומרי הגלם, וה-runtime spec הוא עמדת מטבח סטנדרטית. ה-kubelet הוא המלצר הראשי שמקבל הזמנות (CRI), containerd או CRI-O הוא מנהל המטבח שמביא חומרי גלם ומכין עמדות, ו-runc הוא הטבח שבאמת מדליק את המחבת — ואז הולך. runtime עם sandbox זה אותו טבח, רק שהוא עובד בתוך תא זכוכית חסין אש."
  },
  sections: [
    {
      h: { en: "Three standards that everyone agreed on", he: "שלושה תקנים שכולם הסכימו עליהם" },
      body: {
        en: `<p>Your laptop's Docker and the node's runtime understand each other because both follow the Open Container Initiative (OCI). It publishes three specs:</p>
<ul><li>The <strong>image-spec</strong> says what an image <em>is</em>. A <strong>manifest</strong> (JSON) points to a <strong>config</strong> blob (entrypoint, env, user, architecture) and to an ordered list of <strong>layer</strong> blobs (tar archives, compressed with gzip or zstd). Multi-arch images add an <strong>image index</strong>, which points to one manifest per platform.</li>
<li>The <strong>runtime-spec</strong> says how to run it after it's unpacked. A <code>config.json</code> file describes the namespaces, cgroups, mounts, capabilities, seccomp, and the process to start.</li>
<li>The <strong>distribution-spec</strong> is the HTTP API of registries: <code>GET /v2/&lt;name&gt;/manifests/&lt;ref&gt;</code>, <code>GET /v2/&lt;name&gt;/blobs/&lt;digest&gt;</code>, and uploads in chunks.</li></ul>
<p>One idea connects all three: everything is <strong>content-addressable</strong>. A blob is stored and fetched by its own <code>sha256</code>. Look at the digests in this real manifest:</p>
<pre>$ crane manifest nginx:1.27 --platform linux/amd64 | jq '.layers[0], .config'
{ "mediaType": "application/vnd.oci.image.layer.v1.tar+gzip",
  "digest": "sha256:a2318d6c47ec...", "size": 28232473 }
{ "mediaType": "application/vnd.oci.image.config.v1+json",
  "digest": "sha256:3b25b682ea82...", "size": 8591 }</pre>
<p>The manifest lists the digests of its layers, so the digest of the manifest itself pins the whole image. It also means that two images with the same base layer share the same blob. It's pulled once, and stored once on the node.</p>
<blockquote>💡 Real world: a layer has two hashes. The <em>digest</em> belongs to the compressed blob that the registry stores, and the <em>diffID</em> belongs to the uncompressed tar and is written in the config. That's why compressing the same layer again with zstd gives a new digest but the same filesystem.</blockquote>
<p>The standards say what to run. Which programs do it?</p>`,
        he: `<p>ה-Docker של הלפטופ שלך וה-runtime של ה-node מבינים זה את זה כי שניהם הולכים לפי ה-Open Container Initiative (OCI). הוא מפרסם שלושה תקנים:</p>
<ul><li>ה-<strong>image-spec</strong> אומר מה זה image. ה-<strong>manifest</strong> (JSON) מצביע על blob של <strong>config</strong> (entrypoint, env, user, ארכיטקטורה) ועל רשימה מסודרת של blobs של <strong>layers</strong> (קבצי tar, דחוסים ב-gzip או zstd). images מרובי ארכיטקטורות מוסיפים <strong>image index</strong>, שמצביע על manifest אחד לכל פלטפורמה.</li>
<li>ה-<strong>runtime-spec</strong> אומר איך מריצים אותו אחרי שהוא נפרס. קובץ <code>config.json</code> מתאר את ה-namespaces, ה-cgroups, ה-mounts, ה-capabilities, ה-seccomp ואת התהליך שמפעילים.</li>
<li>ה-<strong>distribution-spec</strong> הוא ה-API ב-HTTP של registries: <code>GET /v2/&lt;name&gt;/manifests/&lt;ref&gt;</code>, <code>GET /v2/&lt;name&gt;/blobs/&lt;digest&gt;</code>, ו-uploads בחלקים.</li></ul>
<p>רעיון אחד מחבר את שלושתם: הכול <strong>content-addressable</strong>. כל blob נשמר ונשלף לפי ה-<code>sha256</code> של עצמו. הסתכל על ה-digests ב-manifest האמיתי הזה:</p>
<pre>$ crane manifest nginx:1.27 --platform linux/amd64 | jq '.layers[0], .config'
{ "mediaType": "application/vnd.oci.image.layer.v1.tar+gzip",
  "digest": "sha256:a2318d6c47ec...", "size": 28232473 }
{ "mediaType": "application/vnd.oci.image.config.v1+json",
  "digest": "sha256:3b25b682ea82...", "size": 8591 }</pre>
<p>ה-manifest מונה את ה-digests של השכבות שלו, ולכן ה-digest של ה-manifest עצמו נועל את כל ה-image. זה גם אומר ששני images עם אותה שכבת base חולקים את אותו blob. הוא נמשך פעם אחת, ונשמר פעם אחת על ה-node.</p>
<blockquote>💡 מהשטח: לכל שכבה יש שני hash-ים. ה-<em>digest</em> שייך ל-blob הדחוס שה-registry שומר, וה-<em>diffID</em> שייך ל-tar הלא דחוס ונכתב ב-config. בגלל זה דחיסה מחדש של אותה שכבה ב-zstd נותנת digest חדש אבל אותו filesystem.</blockquote>
<p>התקנים אומרים מה להריץ. אילו תוכנות עושות את זה?</p>`
      }
    },
    {
      h: { en: "The manager and the cook: containerd and runc", he: "המנהל והטבח: containerd ו-runc" },
      body: {
        en: `<p>People say "container runtime" about two different layers, and it helps to separate them:</p>
<table><tr><th>Layer</th><th>Examples</th><th>Job</th></tr>
<tr><td>High-level (CRI runtime)</td><td>containerd, CRI-O, (dockerd on top of containerd)</td><td>Pull &amp; verify images, unpack layers into snapshots (overlayfs), manage container lifecycle, networking hooks (CNI), logs, exec/attach</td></tr>
<tr><td>Low-level (OCI runtime)</td><td>runc (Go), crun (C), youki (Rust), runsc (gVisor), kata-runtime</td><td>Take an OCI bundle, create namespaces/cgroups, apply seccomp, exec the process — then exit</td></tr></table>
<p>On a node with containerd, the chain is <code>kubelet → (CRI gRPC) → containerd → containerd-shim-runc-v2 → runc → your process</code>. The surprising part is that runc exits as soon as the process has started. What stays is the <strong>shim</strong>, a small parent process that holds stdio and reports the exit code. You can see it in the process list:</p>
<pre>$ ps -ef --forest | grep -A2 containerd-shim
root  4121     1  containerd-shim-runc-v2 -namespace k8s.io -id 7f3a...
65532 4150  4121   \\_ /pause
65532 4402  4121   \\_ /app/server --port 8080</pre>
<p>The application's parent is process 4121, the shim, and there's no runc and no containerd above it. That's why you can restart containerd without killing the containers that are running.</p>
<p>Where do the other names fit? <strong>dockerd</strong> isn't a CRI runtime. It's a daemon for developers (build, compose, volumes, networks), and it uses containerd itself. <strong>CRI-O</strong> is a minimal runtime that implements only what Kubernetes needs, and OpenShift uses it. <strong>crun</strong> is a drop-in replacement for runc, written in C, with less memory and a faster start. It's the default for Podman on Fedora and RHEL.</p>
<p>So Kubernetes doesn't need Docker at all. How did it lose it?</p>`,
        he: `<p>אנשים אומרים "container runtime" על שתי שכבות שונות, וכדאי להפריד ביניהן:</p>
<table><tr><th>שכבה</th><th>דוגמאות</th><th>תפקיד</th></tr>
<tr><td>רמה גבוהה (CRI runtime)</td><td>containerd, CRI-O, (dockerd מעל containerd)</td><td>pull ואימות של images, פריסת שכבות ל-snapshots (overlayfs), ניהול מחזור חיים של קונטיינר, hooks לרשת (CNI), לוגים, exec/attach</td></tr>
<tr><td>רמה נמוכה (OCI runtime)</td><td>runc (Go), crun (C), youki (Rust), runsc (gVisor), kata-runtime</td><td>מקבל OCI bundle, יוצר namespaces ו-cgroups, מחיל seccomp, עושה exec לתהליך — ויוצא</td></tr></table>
<p>ב-node עם containerd, השרשרת היא <code>kubelet → (CRI gRPC) → containerd → containerd-shim-runc-v2 → runc → your process</code>. החלק המפתיע הוא ש-runc יוצא ברגע שהתהליך התחיל. מי שנשאר הוא ה-<strong>shim</strong>, תהליך אב קטן שמחזיק את ה-stdio ומדווח על ה-exit code. אפשר לראות אותו ברשימת התהליכים:</p>
<pre>$ ps -ef --forest | grep -A2 containerd-shim
root  4121     1  containerd-shim-runc-v2 -namespace k8s.io -id 7f3a...
65532 4150  4121   \\_ /pause
65532 4402  4121   \\_ /app/server --port 8080</pre>
<p>האבא של האפליקציה הוא תהליך 4121, ה-shim, ואין מעליו לא runc ולא containerd. בגלל זה אפשר לעשות restart ל-containerd בלי להרוג את הקונטיינרים שרצים.</p>
<p>ואיפה נכנסים השמות האחרים? <strong>dockerd</strong> הוא לא CRI runtime. הוא daemon למפתחים (build, compose, volumes, רשתות), ובעצמו משתמש ב-containerd. <strong>CRI-O</strong> הוא runtime מינימלי שמממש רק את מה ש-Kubernetes צריך, ו-OpenShift משתמש בו. <strong>crun</strong> הוא תחליף ישיר ל-runc, כתוב ב-C, עם פחות זיכרון ועלייה מהירה יותר. הוא ברירת המחדל של Podman ב-Fedora וב-RHEL.</p>
<p>אז Kubernetes בכלל לא צריך את Docker. איך הוא נפרד ממנו?</p>`
      }
    },
    {
      h: { en: "Why docker ps doesn't work, and what to type instead", he: "למה docker ps לא עובד, ומה מקלידים במקום" },
      body: {
        en: `<p>The kubelet talks to a runtime through a gRPC API called the <strong>Container Runtime Interface</strong> (CRI). It has two services, <code>RuntimeService</code> and <code>ImageService</code>, with calls such as <code>RunPodSandbox</code>, <code>CreateContainer</code> and <code>PullImage</code>. Docker never implemented it, so Kubernetes carried an adapter inside the kubelet, the <strong>dockershim</strong>.</p>
<p>The adapter was an extra hop and a maintenance burden, and Docker itself already ran on containerd. So dockershim was deprecated in 1.20 and removed in <strong>1.24</strong> (2022). The images didn't change. What broke were things that needed <code>/var/run/docker.sock</code> on the node, such as DinD builds and some logging and monitoring agents.</p>
<p>That's why your <code>docker ps</code> failed. There are three CLIs that you may use instead:</p>
<pre># crictl: talks CRI, sees what the kubelet sees (pods + containers) — your first tool
crictl pods --name api
crictl ps -a | grep api
crictl logs --tail 50 &lt;container-id&gt;
crictl inspecti registry.example.com/api:3f9a2c1
crictl rmi --prune                      # remove unused images (disk pressure)

# ctr: containerd's raw debug client; k8s images live in the k8s.io namespace
ctr -n k8s.io images ls | head
ctr -n k8s.io content ls | wc -l

# nerdctl: docker-compatible UX on containerd (run, build, compose)
nerdctl -n k8s.io ps</pre>
<p>Start with <code>crictl</code>, because it shows what the kubelet sees. <code>ctr</code> is for debugging containerd itself, and <code>nerdctl</code> is comfortable if your fingers already know Docker.</p>
<blockquote>⚠️ Production tip: images that you load with <code>ctr images pull</code> go into the <code>default</code> namespace of containerd, and the kubelet doesn't see them. To pre-load images by hand, use <code>ctr -n k8s.io images import</code> or <code>crictl pull</code>.</blockquote>
<p>All of this assumes that you trust the code inside the container. Sometimes you don't.</p>`,
        he: `<p>ה-kubelet מדבר עם ה-runtime דרך API ב-gRPC שנקרא <strong>Container Runtime Interface</strong> (CRI). יש בו שני שירותים, <code>RuntimeService</code> ו-<code>ImageService</code>, עם קריאות כמו <code>RunPodSandbox</code>, <code>CreateContainer</code> ו-<code>PullImage</code>. Docker אף פעם לא מימש אותו, ולכן Kubernetes סחב מתאם בתוך ה-kubelet, ה-<strong>dockershim</strong>.</p>
<p>המתאם היה hop מיותר ונטל תחזוקה, ו-Docker עצמו כבר רץ מעל containerd. לכן dockershim הוכרז deprecated בגרסה 1.20 והוסר ב-<strong>1.24</strong> (2022). ה-images לא השתנו. מה שנשבר הוא דברים שהיו צריכים את <code>/var/run/docker.sock</code> על ה-node, כמו builds של DinD וכמה agents של לוגים ומוניטורינג.</p>
<p>בגלל זה ה-<code>docker ps</code> שלך נכשל. יש שלושה כלי CLI שאפשר להשתמש בהם במקום:</p>
<pre># crictl: talks CRI, sees what the kubelet sees (pods + containers) — your first tool
crictl pods --name api
crictl ps -a | grep api
crictl logs --tail 50 &lt;container-id&gt;
crictl inspecti registry.example.com/api:3f9a2c1
crictl rmi --prune                      # remove unused images (disk pressure)

# ctr: containerd's raw debug client; k8s images live in the k8s.io namespace
ctr -n k8s.io images ls | head
ctr -n k8s.io content ls | wc -l

# nerdctl: docker-compatible UX on containerd (run, build, compose)
nerdctl -n k8s.io ps</pre>
<p>התחל עם <code>crictl</code>, כי הוא מראה את מה שה-kubelet רואה. הכלי <code>ctr</code> מיועד לתחקור של containerd עצמו, ו-<code>nerdctl</code> נוח אם האצבעות שלך כבר רגילות ל-Docker.</p>
<blockquote>⚠️ טיפ לפרודקשן: images שטוענים עם <code>ctr images pull</code> נכנסים ל-namespace בשם <code>default</code> של containerd, וה-kubelet לא רואה אותם. כדי לטעון images מראש באופן ידני, השתמש ב-<code>ctr -n k8s.io images import</code> או ב-<code>crictl pull</code>.</blockquote>
<p>כל זה מניח שאתה סומך על הקוד שבתוך הקונטיינר. לפעמים אתה לא.</p>`
      }
    },
    {
      h: { en: "When you don't trust the code: gVisor, Kata, Firecracker", he: "כשלא סומכים על הקוד: gVisor, Kata, Firecracker" },
      body: {
        en: `<p>Containers that run with runc share the kernel of the host. One kernel bug (Dirty Pipe), or an escape through runc itself (CVE-2024-21626, "Leaky Vessels"), can cross the boundary. That's a reasonable risk for your own services. For <strong>untrusted code</strong>, such as customers' plugins, CI jobs from forks or code written by an LLM, you want a stronger wall:</p>
<table><tr><th>Runtime</th><th>How</th><th>Cost</th><th>Seen in</th></tr>
<tr><td><strong>gVisor</strong> (runsc)</td><td>A user-space kernel (the Sentry, in Go) intercepts syscalls; the app never talks to the host kernel directly</td><td>Syscall-heavy and IO-heavy work slows noticeably; some syscalls unsupported</td><td>GKE Sandbox, Cloud Run (1st gen)</td></tr>
<tr><td><strong>Kata Containers</strong></td><td>Each pod gets a lightweight VM with its own guest kernel (QEMU, Cloud Hypervisor or Firecracker as VMM)</td><td>~100+ ms extra start, tens of MB memory per pod, needs nested virt or bare metal</td><td>Confidential/multi-tenant clusters</td></tr>
<tr><td><strong>Firecracker</strong></td><td>Minimal KVM microVM monitor (Rust); boots a microVM in ~125 ms with ~5 MB overhead</td><td>A VMM, not a CRI runtime by itself (use via Kata or firecracker-containerd)</td><td>AWS Lambda, Fargate</td></tr></table>
<p>In short, gVisor puts another kernel in user space between the application and the host, and Kata gives each Pod a small virtual machine. Both cost something, so you choose them per Pod. In Kubernetes you do it with a <strong>RuntimeClass</strong>. Its <code>handler</code> has to match a runtime that is configured in containerd or CRI-O on the node:</p>
<pre>apiVersion: node.k8s.io/v1
kind: RuntimeClass
metadata:
  name: gvisor
handler: runsc            # [plugins."io.containerd.grpc.v1.cri".containerd.runtimes.runsc]
scheduling:
  nodeSelector:
    sandbox.gke.io/runtime: gvisor   # only schedule on nodes that have it
overhead:
  podFixed: { cpu: 250m, memory: 120Mi }   # added to requests for scheduling
---
apiVersion: v1
kind: Pod
metadata: { name: untrusted-job }
spec:
  runtimeClassName: gvisor
  containers:
  - name: job
    image: registry.example.com/sandbox-runner:1.8.0</pre>
<p>The Pod asks for <code>gvisor</code> by name. The <code>nodeSelector</code> sends it only to nodes that have it, and <code>overhead</code> tells the scheduler to count the extra CPU and memory of the sandbox.</p>
<blockquote>💡 Real world: inside gVisor, <code>dmesg</code> prints a fake boot log from gVisor's own kernel ("Starting gVisor..."). It's a quick way to prove that the Pod really is in a sandbox.</blockquote>
<p>Whichever runtime you choose, something has to happen before it: the image has to arrive.</p>`,
        he: `<p>קונטיינרים שרצים עם runc חולקים את ה-kernel של ה-host. באג אחד ב-kernel (Dirty Pipe), או בריחה דרך runc עצמו (CVE-2024-21626, המכונה "Leaky Vessels"), יכולים לחצות את הגבול. לשירותים שלך זה סיכון סביר. ל<strong>קוד לא אמין</strong>, כמו plugins של לקוחות, ג'ובים של CI מ-forks או קוד שכתב LLM, אתה רוצה קיר חזק יותר:</p>
<table><tr><th>Runtime</th><th>איך</th><th>מחיר</th><th>איפה רואים</th></tr>
<tr><td><strong>gVisor</strong> (runsc)</td><td>kernel ב-user space (ה-Sentry, כתוב ב-Go) מיירט syscalls; האפליקציה אף פעם לא מדברת ישירות עם ה-kernel של ה-host</td><td>עבודה כבדה ב-syscalls וב-IO מואטת בצורה מורגשת; חלק מה-syscalls לא נתמכים</td><td>GKE Sandbox, Cloud Run (1st gen)</td></tr>
<tr><td><strong>Kata Containers</strong></td><td>כל pod מקבל VM קל עם guest kernel משלו (QEMU, Cloud Hypervisor או Firecracker בתור VMM)</td><td>בערך 100+ ms תוספת ב-start, עשרות MB זיכרון לכל pod, צריך nested virtualization או bare metal</td><td>clusters מרובי לקוחות או confidential</td></tr>
<tr><td><strong>Firecracker</strong></td><td>VMM מינימלי מעל KVM (Rust); מעלה microVM בערך ב-125 ms עם overhead של בערך 5 MB</td><td>זה VMM, לא CRI runtime בפני עצמו (משתמשים בו דרך Kata או firecracker-containerd)</td><td>AWS Lambda, Fargate</td></tr></table>
<p>בקצרה, gVisor שם kernel נוסף ב-user space בין האפליקציה ל-host, ו-Kata נותן לכל Pod מכונה וירטואלית קטנה. לשניהם יש מחיר, ולכן בוחרים בהם לכל Pod בנפרד. ב-Kubernetes עושים את זה עם <strong>RuntimeClass</strong>. ה-<code>handler</code> שלו חייב להתאים ל-runtime שמוגדר ב-containerd או ב-CRI-O על ה-node:</p>
<pre>apiVersion: node.k8s.io/v1
kind: RuntimeClass
metadata:
  name: gvisor
handler: runsc            # [plugins."io.containerd.grpc.v1.cri".containerd.runtimes.runsc]
scheduling:
  nodeSelector:
    sandbox.gke.io/runtime: gvisor   # only schedule on nodes that have it
overhead:
  podFixed: { cpu: 250m, memory: 120Mi }   # added to requests for scheduling
---
apiVersion: v1
kind: Pod
metadata: { name: untrusted-job }
spec:
  runtimeClassName: gvisor
  containers:
  - name: job
    image: registry.example.com/sandbox-runner:1.8.0</pre>
<p>ה-Pod מבקש את <code>gvisor</code> בשם. ה-<code>nodeSelector</code> שולח אותו רק ל-nodes שיש בהם gVisor, ו-<code>overhead</code> אומר ל-scheduler לספור גם את ה-CPU ואת הזיכרון הנוספים של ה-sandbox.</p>
<blockquote>💡 מהשטח: בתוך gVisor, הפקודה <code>dmesg</code> מדפיסה boot log מזויף מה-kernel של gVisor עצמו ("Starting gVisor..."). זאת דרך מהירה להוכיח שה-Pod באמת רץ ב-sandbox.</blockquote>
<p>לא משנה באיזה runtime בחרת, משהו חייב לקרות לפניו: ה-image צריך להגיע.</p>`
      }
    },
    {
      h: { en: "From a tag to a running process", he: "מ-tag לתהליך שרץ" },
      body: {
        en: `<p>Now we can put the whole story together. The kubelet asks containerd to start a container from an image that isn't on the node yet, and four things happen:</p>
<ol><li><strong>Resolve</strong>: the tag is turned into a manifest. If it's an index, containerd picks the manifest for the node's platform, <code>linux/amd64</code> or <code>linux/arm64</code>.</li>
<li><strong>Fetch</strong>: the missing blobs are downloaded by digest into the content store (<code>/var/lib/containerd/io.containerd.content.v1.content/blobs/sha256/</code>), and each hash is verified. Layers that are already there are skipped.</li>
<li><strong>Unpack</strong>: each layer is extracted into a snapshot (the overlayfs lower dirs under <code>/var/lib/containerd/io.containerd.snapshotter.v1.overlayfs/</code>).</li>
<li><strong>Create</strong>: containerd adds a writable snapshot on top, generates the OCI <code>config.json</code> from the Pod spec, and hands the bundle to the shim, which calls runc.</li></ol>
<p>Notice that the node keeps every image <strong>twice</strong>, as compressed blobs and as unpacked snapshots. A compressed image of 1 GB can use more than 3 GB of disk. When the disk reaches <code>imageGCHighThresholdPercent</code> (85% by default), the kubelet deletes unused images until it's down to the low threshold (80%).</p>
<blockquote>⚠️ Production tip: if "Pulling" takes 90 s on every scale-up, the reason is usually a 2 GB image and not the network. Make the image smaller, pre-pull it with a DaemonSet, or use lazy pulling (stargz/SOCI).</blockquote>
<p>So who runs your thirty containers? The kubelet orders them, containerd prepares them, runc starts them and leaves, and a shim stays with each Pod. Docker built some of the images, and because of the OCI standards nobody needed it after that. Next time, connect to the node and type <code>crictl ps</code>.</p>
<p>The next lesson, <a href="#/lesson/container-registries">registries</a>, covers the other side of the pull, including lazy pulling. If the image is the problem, go to <a href="#/lesson/container-slim-images">slim images</a>.</p>`,
        he: `<p>עכשיו אפשר לחבר את כל הסיפור. ה-kubelet מבקש מ-containerd להרים קונטיינר מ-image שעוד לא נמצא על ה-node, וקורים ארבעה דברים:</p>
<ol><li><strong>Resolve</strong>: ה-tag הופך ל-manifest. אם זה index, ה-containerd בוחר את ה-manifest של הפלטפורמה של ה-node, <code>linux/amd64</code> או <code>linux/arm64</code>.</li>
<li><strong>Fetch</strong>: ה-blobs החסרים יורדים לפי digest לתוך ה-content store (<code>/var/lib/containerd/io.containerd.content.v1.content/blobs/sha256/</code>), וכל hash מאומת. על שכבות שכבר נמצאות שם מדלגים.</li>
<li><strong>Unpack</strong>: כל שכבה נפרסת ל-snapshot (ה-lower dirs של overlayfs תחת <code>/var/lib/containerd/io.containerd.snapshotter.v1.overlayfs/</code>).</li>
<li><strong>Create</strong>: ה-containerd מוסיף למעלה snapshot לכתיבה, מייצר את ה-<code>config.json</code> של OCI מתוך ה-Pod spec, ומעביר את ה-bundle ל-shim, שקורא ל-runc.</li></ol>
<p>שים לב שה-node שומר כל image <strong>פעמיים</strong>, כ-blobs דחוסים וכ-snapshots פרוסים. image דחוס של 1 GB יכול לתפוס יותר מ-3 GB בדיסק. כשהדיסק מגיע ל-<code>imageGCHighThresholdPercent</code> (85% כברירת מחדל), ה-kubelet מוחק images שלא בשימוש עד שהוא יורד לסף התחתון (80%).</p>
<blockquote>⚠️ טיפ לפרודקשן: אם "Pulling" לוקח 90 שניות בכל scale-up, הסיבה היא בדרך כלל image של 2 GB ולא הרשת. הקטן את ה-image, עשה לו pre-pull עם DaemonSet, או השתמש ב-lazy pulling (stargz/SOCI).</blockquote>
<p>אז מי מריץ את שלושים הקונטיינרים שלך? ה-kubelet מזמין אותם, ה-containerd מכין אותם, ה-runc מפעיל אותם והולך, ו-shim נשאר עם כל Pod. Docker בנה חלק מה-images, ובזכות התקנים של OCI אף אחד לא היה צריך אותו אחר כך. בפעם הבאה התחבר ל-node והקלד <code>crictl ps</code>.</p>
<p>השיעור הבא, על <a href="#/lesson/container-registries">registries</a>, מכסה את הצד השני של ה-pull, כולל lazy pulling. אם הבעיה היא ה-image עצמו, עבור אל השיעור על <a href="#/lesson/container-slim-images">images רזים</a>.</p>`
      }
    }
  ],
  diagram: `  kubelet --CRI gRPC--> containerd / CRI-O --(pull by digest)--> registry (OCI distribution)
                              |  content store (blobs) -> snapshots (overlayfs)
                              v
                     containerd-shim-runc-v2  (stays: stdio, exit code)
                              |
             +----------------+-----------------+
             v                v                 v
           runc / crun     runsc (gVisor)     kata-runtime -> microVM (own kernel)
           host kernel     user-space kernel   guest kernel
         RuntimeClass.handler picks which one, per pod`,
  handsOn: [
    { cmd: "crictl ps -a && crictl images | head", what: { en: "On a k8s node: list containers and images exactly as the kubelet sees them.", he: "על node של k8s: לראות קונטיינרים ו-images בדיוק כמו שה-kubelet רואה אותם." } },
    { cmd: "docker buildx imagetools inspect nginx:1.27", what: { en: "See the image index: one manifest digest per platform (amd64, arm64, ...).", he: "לראות את ה-image index: digest של manifest לכל פלטפורמה (amd64, arm64, ...)." } },
    { cmd: "ps -ef --forest | grep -B1 -A3 containerd-shim", what: { en: "See the shim as the parent of the pause container and your app process.", he: "לראות את ה-shim כאבא של קונטיינר ה-pause ושל תהליך האפליקציה." } },
    { cmd: "kubectl get runtimeclass && kubectl get pod <pod> -o jsonpath='{.spec.runtimeClassName}'", what: { en: "Check which sandboxed runtimes the cluster offers and which one a pod uses.", he: "לבדוק אילו runtimes עם sandbox ה-cluster מציע ובאיזה pod מסוים משתמש." } }
  ],
  mnemonic: {
    en: "\"Kubelet orders, containerd preps, runc fires and leaves, the shim stays.\" Specs: Image, Runtime, Distribution = I.R.D.",
    he: "\"ה-kubelet מזמין, containerd מכין, runc מדליק והולך, ה-shim נשאר.\" התקנים: Image, Runtime, Distribution."
  },
  pitfalls: [
    { en: "Mounting /var/run/docker.sock into pods for builds or monitoring — on containerd nodes it doesn't exist, and where it does it's root on the host.", he: "לעשות mount ל-/var/run/docker.sock בתוך pods בשביל builds או מוניטורינג — על nodes עם containerd הוא לא קיים, ואיפה שכן, זה root על ה-host." },
    { en: "Pulling or importing images with ctr into the 'default' namespace and wondering why the kubelet still pulls them; k8s uses the 'k8s.io' namespace.", he: "לעשות pull או import עם ctr ל-namespace 'default' ולתהות למה ה-kubelet עדיין מושך אותם; k8s משתמש ב-namespace 'k8s.io'." },
    { en: "Adding a RuntimeClass without nodeSelector/tolerations: pods land on nodes without runsc and fail with 'no runtime for \"runsc\" is configured'.", he: "להוסיף RuntimeClass בלי nodeSelector או tolerations: ה-pods נוחתים על nodes בלי runsc ונכשלים עם 'no runtime for \"runsc\" is configured'." },
    { en: "Assuming gVisor is free: syscall-heavy workloads (databases, high-QPS networking) can lose a large share of throughput. Benchmark before moving them.", he: "להניח ש-gVisor בחינם: עומסים כבדים ב-syscalls (מסדי נתונים, רשת עם QPS גבוה) יכולים לאבד חלק גדול מה-throughput. תמדוד לפני שאתה מעביר אותם." }
  ],
  interview: [
    {
      q: { en: "Walk me through what happens between 'kubectl apply' of a pod and the process running on the node.", he: "תעביר אותי במה שקורה בין kubectl apply של pod לבין תהליך שרץ על ה-node." },
      a: { en: "API server stores the pod, scheduler binds it to a node, the kubelet sees it and calls the CRI runtime: RunPodSandbox (pause container + network namespace via CNI), PullImage (resolve tag to manifest for the node's platform, fetch missing blobs by digest, unpack to overlayfs snapshots), CreateContainer/StartContainer. containerd starts a shim, the shim calls runc with an OCI bundle, runc sets up namespaces, cgroups, seccomp and execs the entrypoint, then exits; the shim stays as parent.", he: "ה-API server שומר את ה-pod, ה-scheduler משייך אותו ל-node, ה-kubelet רואה אותו וקורא ל-CRI runtime: RunPodSandbox (קונטיינר pause ו-network namespace דרך CNI), PullImage (resolve של tag ל-manifest של הפלטפורמה של ה-node, הורדת blobs חסרים לפי digest, פריסה ל-snapshots של overlayfs), CreateContainer ו-StartContainer. containerd מרים shim, ה-shim קורא ל-runc עם OCI bundle, runc מגדיר namespaces, cgroups ו-seccomp, עושה exec ל-entrypoint ויוצא; ה-shim נשאר כאבא." }
    },
    {
      q: { en: "When would you use gVisor or Kata instead of runc?", he: "מתי תשתמש ב-gVisor או ב-Kata במקום runc?" },
      a: { en: "When the code is untrusted or tenants are hostile: user-submitted code, CI for external PRs, AI agent sandboxes, multi-tenant SaaS plugins. gVisor for good density and quick start with a syscall-interception boundary; Kata/Firecracker for a hardware-virtualization boundary with its own kernel. Pay attention to the overhead (RuntimeClass.overhead), syscall compatibility and IO performance; keep trusted, performance-sensitive workloads on runc.", he: "כשהקוד לא אמין או שהלקוחות עוינים: קוד שמשתמשים מעלים, CI ל-PRs חיצוניים, sandboxes של AI agents, plugins ב-SaaS מרובה לקוחות. gVisor בשביל צפיפות טובה ו-start מהיר עם גבול של יירוט syscalls; Kata או Firecracker בשביל גבול של וירטואליזציה בחומרה עם kernel משלו. צריך לשים לב ל-overhead (RuntimeClass.overhead), לתאימות syscalls ולביצועי IO; עומסים אמינים ורגישים לביצועים נשארים על runc." }
    }
  ],
  quiz: [
    {
      q: { en: "What did removing dockershim in Kubernetes 1.24 break?", he: "מה נשבר כש-Kubernetes 1.24 הסיר את dockershim?" },
      options: [
        { en: "All images built with docker build", he: "כל ה-images שנבנו עם docker build" },
        { en: "Workloads that depended on the Docker daemon/socket on the node", he: "עומסים שהסתמכו על ה-daemon או ה-socket של Docker על ה-node" },
        { en: "Multi-stage Dockerfiles", he: "Dockerfiles עם multi-stage" },
        { en: "Pulling from Docker Hub", he: "Pull מ-Docker Hub" }
      ],
      answer: 1,
      explain: { en: "Docker builds standard OCI images, which containerd and CRI-O run unchanged. Only things that talked to dockerd on the node (docker.sock mounts, DinD) broke.", he: "Docker בונה images סטנדרטיים של OCI, ש-containerd ו-CRI-O מריצים בלי שינוי. נשבר רק מה שדיבר עם dockerd על ה-node (mounts של docker.sock, DinD)." }
    },
    {
      q: { en: "Which component stays running as the parent of your container process on a containerd node?", he: "איזה רכיב נשאר רץ כאבא של תהליך הקונטיינר על node עם containerd?" },
      options: [
        { en: "runc", he: "runc" },
        { en: "the kubelet", he: "ה-kubelet" },
        { en: "containerd-shim-runc-v2", he: "containerd-shim-runc-v2" },
        { en: "dockerd", he: "dockerd" }
      ],
      answer: 2,
      explain: { en: "runc creates the container and exits. The shim keeps stdio and the exit status, so containerd itself can restart without killing containers.", he: "runc יוצר את הקונטיינר ויוצא. ה-shim מחזיק את ה-stdio ואת ה-exit status, כך ש-containerd עצמו יכול לעשות restart בלי להרוג קונטיינרים." }
    },
    {
      q: { en: "Two different images on a node both use the same debian:12 base layer. How many copies of that layer are pulled and stored?", he: "שני images שונים על node משתמשים באותה שכבת base של debian:12. כמה עותקים של השכבה הזו נמשכים ונשמרים?" },
      options: [
        { en: "One — layers are content-addressed by digest and shared", he: "אחד — שכבות מזוהות לפי digest ומשותפות" },
        { en: "Two — each image owns its layers", he: "שניים — לכל image יש שכבות משלו" },
        { en: "Depends on the tag names", he: "תלוי בשמות ה-tags" },
        { en: "Zero — base layers come from the host OS", he: "אפס — שכבות base מגיעות ממערכת ההפעלה של ה-host" }
      ],
      answer: 0,
      explain: { en: "Same bytes → same sha256 → same blob. The content store dedupes by digest, which is also why good base-image hygiene speeds up pulls across services.", he: "אותם בייטים ← אותו sha256 ← אותו blob. ה-content store עושה dedup לפי digest, ובגלל זה גם סדר טוב ב-base images מאיץ pulls בין שירותים." }
    },
    {
      q: { en: "A RuntimeClass named 'gvisor' has handler 'runsc'. What must be true on the node?", he: "ל-RuntimeClass בשם 'gvisor' יש handler 'runsc'. מה חייב להתקיים על ה-node?" },
      options: [
        { en: "Docker must be installed", he: "Docker חייב להיות מותקן" },
        { en: "The node must be a bare-metal server", he: "ה-node חייב להיות שרת bare metal" },
        { en: "containerd/CRI-O must have a runtime named 'runsc' configured", he: "ב-containerd או ב-CRI-O חייב להיות מוגדר runtime בשם 'runsc'" },
        { en: "The pod must run as root", he: "ה-pod חייב לרוץ כ-root" }
      ],
      answer: 2,
      explain: { en: "The handler is just a name the CRI runtime maps to a binary. Use scheduling.nodeSelector so pods only land on nodes that have it.", he: "ה-handler הוא רק שם שה-CRI runtime ממפה לקובץ הרצה. משתמשים ב-scheduling.nodeSelector כדי שה-pods ינחתו רק על nodes שיש להם אותו." }
    }
  ],
  related: ["docker-why", "container-internals", "container-security", "k8s-architecture", "k8s-pods", "container-registries"]
});

/* ============================== REGISTRIES ============================== */
INFRA.lessons.push({
  id: "container-registries",
  track: "containers",
  order: 21,
  icon: "🏬",
  level: 2,
  minutes: 12,
  title: { en: "Registries & image distribution at scale", he: "Registries והפצת images בסקייל" },
  tldr: {
    en: "Deploy by digest, pull from a registry close to your nodes with node-level IAM, cache public images behind a pull-through mirror, and treat retention policies as code that can delete what production is still running.",
    he: "עושים deploy לפי digest, מושכים מ-registry קרוב ל-nodes עם IAM ברמת ה-node, שמים cache ל-images ציבוריים מאחורי pull-through mirror, ומתייחסים ל-retention policies כקוד שיכול למחוק מה שפרודקשן עדיין מריץ."
  },
  intro: {
    en: `<p>Traffic goes up, the autoscaler adds nodes, and the new Pods sit in <code>ImagePullBackOff</code>. The old Pods run the very same image without a problem. Nobody deployed anything today. How can an image that is running in production be impossible to pull?</p>
<p>In this lesson we'll choose a registry and let nodes log in without passwords, pin the images that we deploy, avoid the limits of Docker Hub, and clean up without deleting what's still running. At the end there's a table that takes you from the error message to the fix.</p>`,
    he: `<p>התעבורה עולה, ה-autoscaler מוסיף nodes, וה-Pods החדשים יושבים ב-<code>ImagePullBackOff</code>. ה-Pods הישנים מריצים בדיוק את אותו image בלי בעיה. אף אחד לא עשה היום deploy. איך יכול להיות שאי אפשר למשוך image שרץ בפרודקשן?</p>
<p>בשיעור הזה נבחר registry וניתן ל-nodes להתחבר בלי סיסמאות, ננעל את ה-images שאנחנו פורסים, נתחמק מהמגבלות של Docker Hub, וננקה בלי למחוק את מה שעדיין רץ. בסוף מחכה טבלה שלוקחת אותך מהודעת השגיאה אל התיקון.</p>`
  },
  analogy: {
    en: "A registry is a central warehouse. Tags are shelf labels anyone with a marker can move; digests are the serial number stamped into the product. A pull-through cache is the local branch store that orders from the warehouse once and then serves the neighborhood. A retention policy is the warehouse clearing old stock — great, unless a customer still needs a spare part for the model they bought.",
    he: "Registry הוא מחסן מרכזי. Tags הם מדבקות על המדפים שכל מי שיש לו טוש יכול להזיז; digests הם המספר הסידורי שמוטבע במוצר. pull-through cache הוא הסניף השכונתי שמזמין מהמחסן פעם אחת ואז משרת את כל השכונה. retention policy זה המחסן שמפנה מלאי ישן — מעולה, אלא אם לקוח עדיין צריך חלק חילוף לדגם שהוא קנה."
  },
  sections: [
    {
      h: { en: "Choosing a registry, and letting nodes in without passwords", he: "לבחור registry, ולתת ל-nodes להיכנס בלי סיסמאות" },
      body: {
        en: `<p>If you work in one cloud, its own registry is usually the natural choice: it's close to your nodes and knows your IAM. The right column of this table shows what tends to surprise people later:</p>
<table><tr><th>Registry</th><th>Good at</th><th>Watch out</th></tr>
<tr><td><strong>AWS ECR</strong></td><td>Per-region, IAM-native, lifecycle policies, cross-region/cross-account replication, pull-through cache rules, tag immutability, Inspector scanning</td><td>Private clusters need VPC endpoints (<code>ecr.api</code>, <code>ecr.dkr</code>) <em>and</em> the S3 gateway endpoint — layers are served from S3</td></tr>
<tr><td><strong>Azure ACR</strong></td><td>Geo-replication (Premium SKU), <code>az aks update --attach-acr</code>, ACR Tasks builds, artifact cache</td><td>SKU limits (throughput, private link and geo-replication need Premium)</td></tr>
<tr><td><strong>Google Artifact Registry</strong></td><td>Multi-region locations (<code>us</code>, <code>europe</code>), remote repositories (pull-through), cleanup policies, GKE image streaming</td><td>Container Registry (gcr.io) is the legacy product — migrate</td></tr>
<tr><td><strong>Harbor</strong></td><td>Self-hosted, CNCF graduated: projects, RBAC, proxy-cache projects, replication, built-in Trivy, signing</td><td>You operate it — storage, HA, Postgres, Redis, upgrades</td></tr>
<tr><td><strong>GHCR</strong></td><td>Next to the code; CI pushes with <code>GITHUB_TOKEN</code></td><td>Not region-local to your clusters; mind egress and availability coupling to GitHub</td></tr></table>
<p>Whichever you choose, the nodes have to log in. <strong>Prefer the identity of the node to pull secrets.</strong> On EKS, the node's IAM role gets <code>AmazonEC2ContainerRegistryReadOnly</code> (or the narrower pull-only policy), and the kubelet's ECR credential provider fetches tokens by itself (a token lasts 12 h). On GKE, the node's service account needs <code>roles/artifactregistry.reader</code>. On AKS, the kubelet's managed identity gets <code>AcrPull</code>. In all three, no password is stored in the cluster.</p>
<p>Keep <code>imagePullSecrets</code> for registries of other companies, where you have no such identity. You create a secret, and then attach it to a Pod or, more conveniently, to the ServiceAccount:</p>
<pre>kubectl create secret docker-registry vendor-pull \\
  --docker-server=registry.vendor.io --docker-username='robot$ci' \\
  --docker-password="$TOKEN" -n payments
# then: spec.imagePullSecrets: [{ name: vendor-pull }]  — or attach it to the ServiceAccount
kubectl patch serviceaccount default -n payments \\
  -p '{"imagePullSecrets":[{"name":"vendor-pull"}]}'</pre>
<blockquote>⚠️ Production tip: a pull secret belongs to one namespace. The most common "unauthorized" in a new namespace is a secret that exists only in the old one.</blockquote>
<p>The nodes can pull. What exactly should they ask for?</p>`,
        he: `<p>אם אתה עובד בענן אחד, ה-registry שלו הוא בדרך כלל הבחירה הטבעית: הוא קרוב ל-nodes שלך ומכיר את ה-IAM שלך. העמודה האחרונה בטבלה מראה מה מפתיע אנשים אחר כך:</p>
<table><tr><th>Registry</th><th>חזק ב-</th><th>שים לב</th></tr>
<tr><td><strong>AWS ECR</strong></td><td>לכל region, IAM מובנה, lifecycle policies, רפליקציה בין regions ובין accounts, חוקי pull-through cache, tag immutability, סריקה עם Inspector</td><td>clusters פרטיים צריכים VPC endpoints (<code>ecr.api</code>, <code>ecr.dkr</code>) <em>וגם</em> את ה-gateway endpoint של S3 — השכבות מוגשות מ-S3</td></tr>
<tr><td><strong>Azure ACR</strong></td><td>Geo-replication (SKU Premium), <code>az aks update --attach-acr</code>, builds עם ACR Tasks, artifact cache</td><td>מגבלות SKU (throughput; private link ו-geo-replication דורשים Premium)</td></tr>
<tr><td><strong>Google Artifact Registry</strong></td><td>מיקומים multi-region (<code>us</code>, <code>europe</code>), remote repositories (pull-through), cleanup policies, image streaming ב-GKE</td><td>Container Registry (gcr.io) הוא המוצר הישן — תעבור</td></tr>
<tr><td><strong>Harbor</strong></td><td>Self-hosted, CNCF graduated: פרויקטים, RBAC, פרויקטים של proxy cache, רפליקציה, Trivy מובנה, חתימות</td><td>אתה מתפעל אותו — storage, HA, Postgres, Redis, שדרוגים</td></tr>
<tr><td><strong>GHCR</strong></td><td>ליד הקוד; ה-CI עושה push עם <code>GITHUB_TOKEN</code></td><td>לא נמצא באותו region כמו ה-clusters; שים לב ל-egress ולתלות בזמינות של GitHub</td></tr></table>
<p>בכל בחירה, ה-nodes צריכים להתחבר. <strong>העדף את הזהות של ה-node על פני pull secrets.</strong> ב-EKS, ה-IAM role של ה-node מקבל <code>AmazonEC2ContainerRegistryReadOnly</code> (או את ה-policy המצומצם יותר שמאפשר רק pull), וה-credential provider של ECR ב-kubelet מביא tokens בעצמו (token תקף ל-12 שעות). ב-GKE, ה-service account של ה-node צריך <code>roles/artifactregistry.reader</code>. ב-AKS, ה-managed identity של ה-kubelet מקבלת <code>AcrPull</code>. בשלושתם לא שומרים שום סיסמה ב-cluster.</p>
<p>השאר את <code>imagePullSecrets</code> ל-registries של חברות אחרות, שבהן אין לך זהות כזאת. יוצרים secret, ואז מחברים אותו ל-Pod, או בצורה נוחה יותר ל-ServiceAccount:</p>
<pre>kubectl create secret docker-registry vendor-pull \\
  --docker-server=registry.vendor.io --docker-username='robot$ci' \\
  --docker-password="$TOKEN" -n payments
# then: spec.imagePullSecrets: [{ name: vendor-pull }]  — or attach it to the ServiceAccount
kubectl patch serviceaccount default -n payments \\
  -p '{"imagePullSecrets":[{"name":"vendor-pull"}]}'</pre>
<blockquote>⚠️ טיפ לפרודקשן: pull secret שייך ל-namespace אחד. ה-"unauthorized" הכי נפוץ ב-namespace חדש הוא secret שקיים רק בישן.</blockquote>
<p>ה-nodes יכולים למשוך. מה בדיוק הם צריכים לבקש?</p>`
      }
    },
    {
      h: { en: "Which image did we deploy? Tags and digests", he: "איזה image פרסנו? tags ו-digests" },
      body: {
        en: `<p>A tag can move to another image, and a digest can't (see <a href="#/lesson/container-security">container security</a>). But nobody wants to read digests all day. The practical answer is to use both: CI tags the image with the git SHA, and the deploy tool (Argo CD Image Updater, Kustomize, Helm values) writes <strong>tag@digest</strong> into the manifest.</p>
<pre>image: 123456789012.dkr.ecr.eu-west-1.amazonaws.com/payments:3f9a2c1@sha256:9b2e...c41d
# If both are given, the digest wins; the tag is only a label.</pre>
<p>The second question is when the kubelet contacts the registry at all. That's what <code>imagePullPolicy</code> decides, and its default depends on how you wrote the tag:</p>
<table><tr><th>Policy</th><th>Default when</th><th>Behavior</th></tr>
<tr><td><code>IfNotPresent</code></td><td>Tag other than <code>:latest</code>, or a digest</td><td>Pull only if the image isn't on the node</td></tr>
<tr><td><code>Always</code></td><td>Tag is <code>:latest</code> or omitted</td><td>Resolve the tag on every container start (cheap if layers are cached — a manifest HEAD/GET — but fails if the registry is down)</td></tr>
<tr><td><code>Never</code></td><td>—</td><td>Only use a pre-loaded image (air-gapped, kind/minikube)</td></tr></table>
<p><code>Always</code> doesn't download the image again every time. When the layers are on the node, it only checks the manifest. But that check needs a registry that answers.</p>
<blockquote>💡 Real world: with <code>Always</code>, a registry outage turns every Pod restart into <code>ErrImagePull</code>, even though the image is sitting on the disk. A digest with <code>IfNotPresent</code> makes restarts independent of the registry.</blockquote>
<p>Your own images are now under control. But a cluster also runs a lot of images that you didn't build.</p>`,
        he: `<p>את ה-tag אפשר להזיז ל-image אחר, ואת ה-digest לא (ראה את השיעור על <a href="#/lesson/container-security">אבטחת קונטיינרים</a>). אבל אף אחד לא רוצה לקרוא digests כל היום. התשובה המעשית היא להשתמש בשניהם: ה-CI מתייג את ה-image לפי ה-git SHA, וכלי ה-deploy (Argo CD Image Updater, Kustomize, Helm values) כותב <strong>tag@digest</strong> ל-manifest.</p>
<pre>image: 123456789012.dkr.ecr.eu-west-1.amazonaws.com/payments:3f9a2c1@sha256:9b2e...c41d
# If both are given, the digest wins; the tag is only a label.</pre>
<p>השאלה השנייה היא מתי ה-kubelet בכלל פונה ל-registry. את זה קובע <code>imagePullPolicy</code>, וברירת המחדל שלו תלויה באיך כתבת את ה-tag:</p>
<table><tr><th>Policy</th><th>ברירת מחדל כש-</th><th>התנהגות</th></tr>
<tr><td><code>IfNotPresent</code></td><td>tag שהוא לא <code>:latest</code>, או digest</td><td>pull רק אם ה-image לא נמצא על ה-node</td></tr>
<tr><td><code>Always</code></td><td>ה-tag הוא <code>:latest</code> או שאין tag</td><td>resolve ל-tag בכל start של קונטיינר (זול אם השכבות ב-cache — רק HEAD/GET ל-manifest — אבל נכשל אם ה-registry למטה)</td></tr>
<tr><td><code>Never</code></td><td>—</td><td>משתמש רק ב-image שנטען מראש (air-gapped, kind/minikube)</td></tr></table>
<p>המדיניות <code>Always</code> לא מורידה את ה-image מחדש בכל פעם. כשהשכבות כבר על ה-node, היא רק בודקת את ה-manifest. אבל הבדיקה הזאת צריכה registry שעונה.</p>
<blockquote>💡 מהשטח: עם <code>Always</code>, נפילה של ה-registry הופכת כל restart של Pod ל-<code>ErrImagePull</code>, למרות שה-image יושב על הדיסק. digest יחד עם <code>IfNotPresent</code> הופך את ה-restarts לבלתי תלויים ב-registry.</blockquote>
<p>ה-images שלך תחת שליטה. אבל ב-cluster רצים גם הרבה images שלא אתה בנית.</p>`
      }
    },
    {
      h: { en: "Docker Hub and the 429 that hits everyone at once", he: "Docker Hub וה-429 שפוגע בכולם בבת אחת" },
      body: {
        en: `<p>Docker Hub limits how much you can pull. The published limits are <strong>100 pulls per 6 hours per IP</strong> for anonymous users, and <strong>200 pulls per 6 hours</strong> for free accounts that log in. Paid plans have no such limit, but the numbers do change, so check the current docs.</p>
<p>A hundred sounds like a lot, until you remember the NAT gateway: it makes your whole cluster look like <em>one IP</em>. One Karpenter scale-up of 40 nodes, with 3 DaemonSets from Docker Hub, is 120 pulls. Then you see this:</p>
<pre>Failed to pull image "fluent/fluent-bit:3.1": ... 429 Too Many Requests
toomanyrequests: You have reached your unauthenticated pull rate limit.</pre>
<p>Logging in raises the limit. The fix that lasts is a <strong>pull-through cache</strong>: your own registry fetches the image from Docker Hub once, and then serves it to everybody. In ECR it's one rule:</p>
<pre># ECR pull-through cache rule (Docker Hub upstream needs a Secrets Manager credential)
aws ecr create-pull-through-cache-rule \\
  --ecr-repository-prefix docker-hub \\
  --upstream-registry-url registry-1.docker.io \\
  --credential-arn arn:aws:secretsmanager:eu-west-1:123456789012:secret:ecr-pullthroughcache/dockerhub
# then use: 123456789012.dkr.ecr.eu-west-1.amazonaws.com/docker-hub/fluent/fluent-bit:3.1</pre>
<p>The image now has a new name that starts with your registry. If you don't want to change all the manifests, do it on the node. A <strong>mirror</strong> in containerd redirects <code>docker.io/...</code> without anybody noticing:</p>
<pre># /etc/containerd/certs.d/docker.io/hosts.toml   (config_path = "/etc/containerd/certs.d")
server = "https://registry-1.docker.io"

[host."https://harbor.internal.example.com/v2/dockerhub-proxy"]
  capabilities = ["pull", "resolve"]
  override_path = true</pre>
<blockquote>⚠️ Production tip: when a mirror is down, containerd falls back to the upstream. That's good for availability, and bad if you rely on the mirror because of rate limits. Monitor the mirror's hit ratio, and the 429s from upstream.</blockquote>
<p>A 429 at least says what's wrong. The next problem is quieter, because we cause it ourselves.</p>`,
        he: `<p>Docker Hub מגביל כמה אפשר למשוך. המגבלות שפורסמו הן <strong>100 pulls ב-6 שעות לכל IP</strong> למשתמשים אנונימיים, ו-<strong>200 pulls ב-6 שעות</strong> לחשבונות חינמיים שמתחברים. בתוכניות בתשלום אין מגבלה כזאת, אבל המספרים משתנים, אז בדוק את התיעוד העדכני.</p>
<p>מאה נשמע הרבה, עד שנזכרים ב-NAT gateway: הוא גורם לכל ה-cluster שלך להיראות כמו <em>IP אחד</em>. scale-up אחד של Karpenter ל-40 nodes, עם 3 DaemonSets מ-Docker Hub, הוא 120 pulls. ואז רואים את זה:</p>
<pre>Failed to pull image "fluent/fluent-bit:3.1": ... 429 Too Many Requests
toomanyrequests: You have reached your unauthenticated pull rate limit.</pre>
<p>התחברות עם חשבון מעלה את המגבלה. הפתרון שמחזיק לאורך זמן הוא <strong>pull-through cache</strong>: ה-registry שלך מושך את ה-image מ-Docker Hub פעם אחת, ואז מגיש אותו לכולם. ב-ECR זה חוק אחד:</p>
<pre># ECR pull-through cache rule (Docker Hub upstream needs a Secrets Manager credential)
aws ecr create-pull-through-cache-rule \\
  --ecr-repository-prefix docker-hub \\
  --upstream-registry-url registry-1.docker.io \\
  --credential-arn arn:aws:secretsmanager:eu-west-1:123456789012:secret:ecr-pullthroughcache/dockerhub
# then use: 123456789012.dkr.ecr.eu-west-1.amazonaws.com/docker-hub/fluent/fluent-bit:3.1</pre>
<p>ל-image יש עכשיו שם חדש, שמתחיל ב-registry שלך. אם אתה לא רוצה לשנות את כל המניפסטים, עשה את זה על ה-node. <strong>Mirror</strong> ב-containerd מפנה את <code>docker.io/...</code> למקום אחר בלי שאף אחד ירגיש:</p>
<pre># /etc/containerd/certs.d/docker.io/hosts.toml   (config_path = "/etc/containerd/certs.d")
server = "https://registry-1.docker.io"

[host."https://harbor.internal.example.com/v2/dockerhub-proxy"]
  capabilities = ["pull", "resolve"]
  override_path = true</pre>
<blockquote>⚠️ טיפ לפרודקשן: כשה-mirror למטה, ה-containerd חוזר ל-upstream. זה טוב לזמינות, ורע אם אתה סומך על ה-mirror בגלל ה-rate limits. נטר את ה-hit ratio של ה-mirror ואת ה-429 שמגיעים מה-upstream.</blockquote>
<p>קוד 429 לפחות אומר מה הבעיה. הבעיה הבאה שקטה יותר, כי אנחנו גורמים לה בעצמנו.</p>`
      }
    },
    {
      h: { en: "Cleaning up without deleting production", he: "לנקות בלי למחוק את פרודקשן" },
      body: {
        en: `<p>A registry grows forever if you let it. A monorepo that pushes 300 images a day of 400 MB each adds about 3.6 TB a month before dedup. <strong>Lifecycle policies</strong> clean up, and they're also the most common way in which teams delete an image that production still runs. So read a policy by asking what it might catch by mistake:</p>
<pre>{ "rules": [
  { "rulePriority": 1, "description": "untagged after 7 days",
    "selection": { "tagStatus": "untagged", "countType": "sinceImagePushed",
                   "countUnit": "days", "countNumber": 7 },
    "action": { "type": "expire" } },
  { "rulePriority": 2, "description": "PR builds after 14 days",
    "selection": { "tagStatus": "tagged", "tagPrefixList": ["pr-"],
                   "countType": "sinceImagePushed", "countUnit": "days", "countNumber": 14 },
    "action": { "type": "expire" } }
] }
# Release tags (v*, release-*) have NO rule => kept. Never "keep last N" on everything.</pre>
<p>This one deletes untagged images after 7 days and PR builds after 14. The comment at the end is the important part: no rule touches release tags. "Keep the last 30 images" looks simpler, but a busy week of builds pushes out the version that you deployed a month ago.</p>
<p>The next thing is distance. With <strong>replication</strong>, nodes pull from a registry in their own region. It's faster, there's no cross-region egress, and an outage in another region doesn't block your scale-ups. ECR has replication rules (across regions and accounts), ACR has geo-replication, Artifact Registry has multi-region repositories, and Harbor has push and pull replication. Replication is asynchronous (usually seconds to minutes), so before you deploy, check that the image has arrived in the target region.</p>
<p>What about huge images? Normally a container can't start until every layer has been downloaded and unpacked, although studies show that most containers read only a small part of their image at startup. <strong>Lazy pulling</strong> uses that: <strong>eStargz</strong> (stargz-snapshotter), AWS <strong>SOCI</strong> (Seekable OCI, used by Fargate) and <strong>GKE image streaming</strong> mount the image remotely, and fetch parts of files when they're needed. A 3 GB ML image can go from about 60 s to a few seconds. The price is that later reads go to the network.</p>
<blockquote>💡 Real world: before you try lazy pulling, look at the size of the image. Moving a Python service from 2.1 GB to 180 MB usually beats any snapshotter.</blockquote>
<p>Now you have everything you need to read the error from the beginning.</p>`,
        he: `<p>Registry גדל לנצח אם נותנים לו. monorepo שדוחף 300 images ביום, כל אחד 400 MB, מוסיף בערך 3.6 TB בחודש לפני dedup. את הניקוי עושות <strong>Lifecycle policies</strong>, והן גם הדרך הכי נפוצה שבה צוותים מוחקים image שפרודקשן עדיין מריץ. לכן קרא policy מתוך השאלה מה הוא עלול לתפוס בטעות:</p>
<pre>{ "rules": [
  { "rulePriority": 1, "description": "untagged after 7 days",
    "selection": { "tagStatus": "untagged", "countType": "sinceImagePushed",
                   "countUnit": "days", "countNumber": 7 },
    "action": { "type": "expire" } },
  { "rulePriority": 2, "description": "PR builds after 14 days",
    "selection": { "tagStatus": "tagged", "tagPrefixList": ["pr-"],
                   "countType": "sinceImagePushed", "countUnit": "days", "countNumber": 14 },
    "action": { "type": "expire" } }
] }
# Release tags (v*, release-*) have NO rule => kept. Never "keep last N" on everything.</pre>
<p>ה-policy הזה מוחק images בלי tag אחרי 7 ימים ו-builds של PR אחרי 14. ההערה בסוף היא החלק החשוב: אף חוק לא נוגע ב-tags של release. "לשמור את 30 ה-images האחרונים" נראה פשוט יותר, אבל שבוע עמוס ב-builds דוחק החוצה את הגרסה שפרסת לפני חודש.</p>
<p>הדבר הבא הוא מרחק. עם <strong>רפליקציה</strong>, ה-nodes מושכים מ-registry שנמצא ב-region שלהם. זה מהיר יותר, אין egress בין regions, ונפילה ב-region אחר לא חוסמת לך scale-ups. ל-ECR יש replication rules (בין regions ובין accounts), ל-ACR יש geo-replication, ל-Artifact Registry יש repositories שהם multi-region, ול-Harbor יש רפליקציה של push ושל pull. הרפליקציה אסינכרונית (בדרך כלל שניות עד דקות), ולכן לפני deploy בדוק שה-image כבר הגיע ל-region היעד.</p>
<p>ומה עם images ענקיים? בדרך כלל קונטיינר לא יכול לעלות עד שכל השכבות ירדו ונפרסו, למרות שמחקרים מראים שרוב הקונטיינרים קוראים בעלייה רק חלק קטן מה-image. את זה מנצל <strong>Lazy pulling</strong>: הכלים <strong>eStargz</strong> (stargz-snapshotter), <strong>SOCI</strong> של AWS (Seekable OCI, ש-Fargate משתמש בו) ו-<strong>image streaming של GKE</strong> עושים mount ל-image מרחוק, ומביאים חלקי קבצים כשצריך אותם. image של ML בגודל 3 GB יכול לרדת מבערך 60 שניות לכמה שניות. המחיר הוא שקריאות מאוחרות יותר הולכות לרשת.</p>
<blockquote>💡 מהשטח: לפני שאתה מנסה lazy pulling, הסתכל על גודל ה-image. מעבר של שירות Python מ-2.1 GB ל-180 MB בדרך כלל מנצח כל snapshotter.</blockquote>
<p>עכשיו יש לך את כל מה שצריך כדי לקרוא את השגיאה מההתחלה.</p>`
      }
    },
    {
      h: { en: "ImagePullBackOff: from the message to the cause", he: "ImagePullBackOff: מההודעה אל הסיבה" },
      body: {
        en: `<p><code>ErrImagePull</code> is the attempt that failed. <code>ImagePullBackOff</code> only means that the kubelet is waiting before it tries again, and the wait grows up to 5 minutes. Neither tells you why. The real reason is always in <code>kubectl describe pod</code>, under Events, so find its words in this table:</p>
<table><tr><th>Event message contains</th><th>Cause</th><th>Fix</th></tr>
<tr><td><code>not found</code> / <code>manifest unknown</code></td><td>Typo, tag never pushed, or deleted by a lifecycle policy</td><td><code>aws ecr describe-images --image-ids imageTag=...</code>; rebuild/re-push; fix retention</td></tr>
<tr><td><code>unauthorized</code> / <code>403</code> / <code>no basic auth credentials</code></td><td>Missing pull secret in this namespace, node role lacks pull permission, cross-account repo policy</td><td>Fix IAM/repo policy or secret; check the ServiceAccount</td></tr>
<tr><td><code>429 Too Many Requests</code></td><td>Docker Hub (or other) rate limit</td><td>Pull-through cache / mirror, authenticate</td></tr>
<tr><td><code>no match for platform in manifest</code></td><td>arm64 node, amd64-only image (or vice versa)</td><td>Multi-arch build, or nodeSelector <code>kubernetes.io/arch</code></td></tr>
<tr><td><code>i/o timeout</code> / <code>dial tcp ... connect: connection refused</code></td><td>No route: missing VPC endpoint/NAT, firewall, DNS, proxy</td><td>Test from the node: <code>crictl pull</code>, <code>curl -v https://&lt;registry&gt;/v2/</code></td></tr>
<tr><td><code>context deadline exceeded</code> on a huge image</td><td>Slow pull of multi-GB layers</td><td>Smaller image, pre-pull, lazy pulling, raise <code>runtimeRequestTimeout</code> last</td></tr></table>
<p>The message also tells you how far the request got. <code>not found</code> means that the registry answered, so the network and probably the login are fine. A timeout means that you never reached it. Notice too that a private EKS cluster can log in to ECR and still time out on the layers, because they come from S3 and need an endpoint of their own.</p>
<blockquote>⚠️ Production tip: Pods on old nodes keep working because the image is cached there. The problem appears only on <em>new</em> nodes or on Pods that move, often hours after the change that caused it.</blockquote>
<p>And that's the answer to our mystery. A lifecycle policy deleted the image, the old nodes still had a copy, and the first new node told the truth. To prevent it, remember four habits: pull with the node's identity, deploy by digest, cache public images, and never let a cleanup rule touch a release.</p>
<p>You can practice this exact incident in the on-call scenario <a href="#/oncall/imagepullbackoff-outage">Black Friday scale-up</a>. To make the images quicker to build and pull, continue with <a href="#/lesson/container-builds-buildkit">BuildKit</a>.</p>`,
        he: `<p>המצב <code>ErrImagePull</code> הוא הניסיון שנכשל. <code>ImagePullBackOff</code> אומר רק שה-kubelet מחכה לפני שהוא מנסה שוב, וההמתנה גדלה עד 5 דקות. אף אחד מהם לא אומר למה. הסיבה האמיתית נמצאת תמיד ב-<code>kubectl describe pod</code>, תחת Events, אז מצא את המילים שלה בטבלה הזאת:</p>
<table><tr><th>הודעת ה-event מכילה</th><th>סיבה</th><th>תיקון</th></tr>
<tr><td><code>not found</code> / <code>manifest unknown</code></td><td>שגיאת הקלדה, tag שאף פעם לא נדחף, או שנמחק ע"י lifecycle policy</td><td><code>aws ecr describe-images --image-ids imageTag=...</code>; build ו-push מחדש; לתקן את ה-retention</td></tr>
<tr><td><code>unauthorized</code> / <code>403</code> / <code>no basic auth credentials</code></td><td>חסר pull secret ב-namespace הזה, ל-role של ה-node אין הרשאת pull, repo policy בין accounts</td><td>לתקן IAM, repo policy או secret; לבדוק את ה-ServiceAccount</td></tr>
<tr><td><code>429 Too Many Requests</code></td><td>rate limit של Docker Hub (או אחר)</td><td>pull-through cache או mirror, לעשות אימות</td></tr>
<tr><td><code>no match for platform in manifest</code></td><td>node של arm64 ו-image רק ל-amd64 (או הפוך)</td><td>build מרובה ארכיטקטורות, או nodeSelector על <code>kubernetes.io/arch</code></td></tr>
<tr><td><code>i/o timeout</code> / <code>dial tcp ... connect: connection refused</code></td><td>אין route: חסר VPC endpoint או NAT, firewall, DNS, proxy</td><td>לבדוק מה-node: <code>crictl pull</code>, <code>curl -v https://&lt;registry&gt;/v2/</code></td></tr>
<tr><td><code>context deadline exceeded</code> על image ענק</td><td>pull איטי של שכבות של כמה GB</td><td>image קטן יותר, pre-pull, lazy pulling, ורק בסוף להגדיל את <code>runtimeRequestTimeout</code></td></tr></table>
<p>ההודעה גם מגלה עד לאן הבקשה הגיעה. <code>not found</code> אומר שה-registry ענה, ולכן הרשת, וכנראה גם ההתחברות, תקינות. timeout אומר שבכלל לא הגעת אליו. שים לב גם ש-cluster פרטי של EKS יכול להתחבר ל-ECR ועדיין לקבל timeout על השכבות, כי הן מגיעות מ-S3 וצריכות endpoint משלהן.</p>
<blockquote>⚠️ טיפ לפרודקשן: Pods על nodes ישנים ממשיכים לעבוד כי ה-image נמצא שם ב-cache. התקלה מופיעה רק על nodes <em>חדשים</em> או ב-Pods שעוברים מקום, הרבה פעמים שעות אחרי השינוי שגרם לה.</blockquote>
<p>וזאת התשובה לתעלומה שלנו. ה-lifecycle policy מחק את ה-image, ל-nodes הישנים עדיין היה עותק, וה-node החדש הראשון גילה את האמת. כדי למנוע את זה, זכור ארבעה הרגלים: למשוך עם הזהות של ה-node, לפרוס לפי digest, לשים cache ל-images ציבוריים, ואף פעם לא לתת לחוק ניקוי לגעת ב-release.</p>
<p>אפשר לתרגל בדיוק את האינסידנט הזה בתרחיש ה-on-call של <a href="#/oncall/imagepullbackoff-outage">ה-scale-up של Black Friday</a>. כדי שיהיה מהיר יותר לבנות ולמשוך את ה-images, המשך אל השיעור על <a href="#/lesson/container-builds-buildkit">BuildKit</a>.</p>`
      }
    }
  ],
  diagram: `  CI --push api:3f9a2c1--> ECR eu-west-1 --replication--> ECR us-east-1
                               |                                  |
               lifecycle policy (keep releases!)                  |
                               v                                  v
   nodes (IAM role, IfNotPresent, pull by digest)      nodes in us-east-1
        |
        +--docker.io/...--> containerd mirror --> pull-through cache --(once)--> Docker Hub
                                                                     (rate limited per IP)`,
  handsOn: [
    { cmd: "kubectl describe pod <pod> | sed -n '/Events/,$p'", what: { en: "Read the exact pull failure reason (not found / unauthorized / 429 / platform / timeout).", he: "לקרוא את הסיבה המדויקת לכישלון ה-pull (not found / unauthorized / 429 / פלטפורמה / timeout)." } },
    { cmd: "aws ecr describe-images --repository-name payments --image-ids imageTag=3f9a2c1", what: { en: "Check the tag still exists and get its digest and push date.", he: "לבדוק שה-tag עדיין קיים ולקבל את ה-digest ואת תאריך ה-push." } },
    { cmd: "aws ecr get-lifecycle-policy-preview --repository-name payments", what: { en: "Preview which images a lifecycle policy would expire before enabling it.", he: "לראות מראש אילו images ה-lifecycle policy ימחק לפני שמפעילים אותו." } },
    { cmd: "TOKEN=$(curl -s 'https://auth.docker.io/token?service=registry.docker.io&scope=repository:ratelimitpreview/test:pull' | jq -r .token); curl -sI -H \"Authorization: Bearer $TOKEN\" https://registry-1.docker.io/v2/ratelimitpreview/test/manifests/latest | grep -i ratelimit", what: { en: "See your current Docker Hub rate-limit headers from this IP.", he: "לראות את ה-headers של ה-rate limit של Docker Hub מה-IP הנוכחי." } }
  ],
  mnemonic: {
    en: "\"Tag to read, digest to run; cache the public, replicate the private; never let retention touch a release.\"",
    he: "\"Tag לקריאה, digest להרצה; cache לציבורי, רפליקציה לפרטי; retention לא נוגע ב-release.\""
  },
  pitfalls: [
    { en: "A 'keep the last 20 images' lifecycle rule on a repo that also receives per-commit builds: a rarely deployed service's production image gets expired, and the next node scale-up hits 'not found'.", he: "חוק lifecycle של 'תשמור את 20 ה-images האחרונים' על repo שמקבל גם builds לכל commit: ה-image של פרודקשן של שירות שעושים לו deploy לעתים רחוקות נמחק, וה-scale-up הבא של nodes נתקל ב-'not found'." },
    { en: "Private EKS cluster with ecr.api and ecr.dkr endpoints but no S3 gateway endpoint: auth works, manifest works, layer download times out.", he: "Cluster פרטי של EKS עם endpoints ל-ecr.api ול-ecr.dkr אבל בלי gateway endpoint ל-S3: האימות עובד, ה-manifest עובד, הורדת השכבות נתקעת ב-timeout." },
    { en: "Pulling DaemonSet images from Docker Hub through a single NAT IP: every big scale-up burns the anonymous rate limit.", he: "למשוך images של DaemonSets מ-Docker Hub דרך IP אחד של NAT: כל scale-up גדול שורף את ה-rate limit האנונימי." },
    { en: "Using imagePullPolicy: Always for 'freshness' — it couples every pod start to registry availability.", he: "להשתמש ב-imagePullPolicy: Always בשביל 'טריות' — זה קושר כל עלייה של pod לזמינות של ה-registry." }
  ],
  interview: [
    {
      q: { en: "How do you make image pulls resilient for a multi-region Kubernetes platform?", he: "איך הופכים pulls של images לעמידים בפלטפורמת Kubernetes מרובת regions?" },
      a: { en: "Regional registry replicas (ECR replication / ACR geo-replication) so nodes pull in-region; deploy by digest with IfNotPresent so restarts don't depend on the registry; pull-through cache for all public images with node-level mirrors; node IAM instead of static secrets; retention that never expires release tags plus a check that running digests are protected; private endpoints for the registry; monitor pull latency and failures per region.", he: "רפליקות אזוריות של ה-registry (ECR replication / ACR geo-replication) כדי שה-nodes ימשכו באותו region; deploy לפי digest עם IfNotPresent כדי ש-restarts לא יהיו תלויים ב-registry; pull-through cache לכל ה-images הציבוריים עם mirrors ברמת ה-node; IAM של node במקום secrets סטטיים; retention שאף פעם לא מוחק release tags ועוד בדיקה שה-digests שרצים מוגנים; private endpoints ל-registry; ניטור של latency וכישלונות pull לכל region." }
    },
    {
      q: { en: "A pod is in ImagePullBackOff. What's your process?", he: "Pod נמצא ב-ImagePullBackOff. מה התהליך שלך?" },
      a: { en: "kubectl describe pod and read the Events message — it names the class: not found, unauthorized, 429, platform mismatch or network. Then verify from the source of truth: does the tag/digest exist in the registry, does the node role/secret have access in that namespace, can the node reach the registry (crictl pull on the node). Also check scope: only new nodes? one namespace? one registry? That points to retention, IAM or network changes.", he: "kubectl describe pod וקוראים את הודעת ה-Events — היא אומרת את סוג הבעיה: not found, unauthorized, 429, אי-התאמת פלטפורמה או רשת. אחר כך מאמתים מול מקור האמת: האם ה-tag או ה-digest קיים ב-registry, האם ל-role של ה-node או ל-secret יש גישה ב-namespace הזה, האם ה-node מגיע ל-registry (crictl pull על ה-node). ובודקים היקף: רק nodes חדשים? namespace אחד? registry אחד? זה מצביע על שינוי ב-retention, ב-IAM או ברשת." }
    }
  ],
  quiz: [
    {
      q: { en: "A pod spec says image: api:latest with no imagePullPolicy. What policy applies?", he: "ב-pod spec כתוב image: api:latest בלי imagePullPolicy. איזה policy חל?" },
      options: [
        { en: "IfNotPresent", he: "IfNotPresent" },
        { en: "Always", he: "Always" },
        { en: "Never", he: "Never" },
        { en: "OnFailure", he: "OnFailure" }
      ],
      answer: 1,
      explain: { en: ":latest (or no tag) defaults to Always; any other tag or a digest defaults to IfNotPresent.", he: ":latest (או בלי tag) מקבל Always כברירת מחדל; כל tag אחר או digest מקבל IfNotPresent." }
    },
    {
      q: { en: "Only pods on newly launched nodes are in ImagePullBackOff with 'manifest unknown'; old pods run fine. Most likely?", he: "רק pods על nodes חדשים נמצאים ב-ImagePullBackOff עם 'manifest unknown'; ה-pods הישנים רצים בסדר. מה הכי סביר?" },
      options: [
        { en: "The registry is down", he: "ה-registry למטה" },
        { en: "The image was deleted (e.g. lifecycle policy); old nodes still have it cached", he: "ה-image נמחק (למשל ע\"י lifecycle policy); ל-nodes הישנים הוא עדיין ב-cache" },
        { en: "CPU limits are too low", he: "ה-CPU limits נמוכים מדי" },
        { en: "The Service selector is wrong", he: "ה-selector של ה-Service שגוי" }
      ],
      answer: 1,
      explain: { en: "'manifest unknown' means the registry answered but the tag/digest doesn't exist. Cached copies on old nodes hide the problem until new capacity arrives.", he: "'manifest unknown' אומר שה-registry ענה אבל ה-tag או ה-digest לא קיימים. העותקים ב-cache על ה-nodes הישנים מסתירים את הבעיה עד שמגיעה קיבולת חדשה." }
    },
    {
      q: { en: "Why does a NAT gateway make Docker Hub rate limits worse?", he: "למה NAT gateway מחמיר את בעיית ה-rate limits של Docker Hub?" },
      options: [
        { en: "NAT strips authentication headers", he: "NAT מוחק headers של אימות" },
        { en: "NAT adds latency that triggers retries", he: "NAT מוסיף latency שגורם ל-retries" },
        { en: "All nodes share one public IP, so they share one anonymous limit", he: "כל ה-nodes חולקים IP ציבורי אחד, אז הם חולקים מגבלה אנונימית אחת" },
        { en: "Docker Hub blocks cloud IP ranges", he: "Docker Hub חוסם טווחי IP של עננים" }
      ],
      answer: 2,
      explain: { en: "Anonymous limits are per source IP. Behind NAT, the whole cluster counts as one client — a pull-through cache fixes it.", he: "המגבלות האנונימיות הן לכל IP מקור. מאחורי NAT, כל ה-cluster נחשב כלקוח אחד — pull-through cache פותר את זה." }
    },
    {
      q: { en: "A private EKS cluster can authenticate to ECR but layer downloads time out. What's missing?", he: "Cluster פרטי של EKS מצליח להתאמת מול ECR אבל הורדת השכבות נתקעת ב-timeout. מה חסר?" },
      options: [
        { en: "An S3 gateway VPC endpoint", he: "Gateway VPC endpoint ל-S3" },
        { en: "A bigger node instance type", he: "Instance type גדול יותר ל-nodes" },
        { en: "A Docker Hub account", he: "חשבון ב-Docker Hub" },
        { en: "imagePullPolicy: Never", he: "imagePullPolicy: Never" }
      ],
      answer: 0,
      explain: { en: "ECR serves layer blobs from S3. Without the S3 endpoint (or NAT), manifests resolve but blobs never arrive.", he: "ECR מגיש את ה-blobs של השכבות מ-S3. בלי endpoint ל-S3 (או NAT), ה-manifests נפתרים אבל ה-blobs לא מגיעים." }
    }
  ],
  related: ["container-security", "container-runtimes-oci", "k8s-debugging", "k8s-troubleshooting-playbook", "cloud-cicd", "cloud-airgapped"]
});

/* ============================== BUILDKIT BUILDS ============================== */
INFRA.lessons.push({
  id: "container-builds-buildkit",
  track: "containers",
  order: 22,
  icon: "🏗️",
  level: 3,
  minutes: 13,
  title: { en: "Fast & secure builds: BuildKit, buildx, rootless CI", he: "Builds מהירים ומאובטחים: BuildKit, buildx ו-CI בלי root" },
  tldr: {
    en: "BuildKit gives you cache mounts, secret mounts and a registry-backed cache that survives ephemeral CI runners; order layers for cache hits, build multi-arch on native runners instead of QEMU when you can, and build rootless — no Docker socket in CI.",
    he: "BuildKit נותן לך cache mounts, secret mounts ו-cache שיושב ב-registry ושורד CI runners זמניים; מסדרים שכבות בשביל cache hits, בונים multi-arch על runners native במקום QEMU כשאפשר, ובונים בלי root — בלי Docker socket ב-CI."
  },
  intro: {
    en: `<p>You fix a typo, push, and go to make coffee. When you come back, CI is still installing the same packages that it installed an hour ago for the previous commit. Ten minutes for one changed line, many times a day, for everybody on the team.</p>
<p>The builder can do much better, but you have to tell it what to keep and where. In this lesson we'll take a build of almost ten minutes down to under two, build for ARM without waiting 40 minutes, and see how to do it without leaking a token or giving CI root on your nodes.</p>`,
    he: `<p>תיקנת שגיאת כתיב, עשית push והלכת להכין קפה. כשחזרת, ה-CI עדיין מתקין את אותן חבילות שהוא התקין לפני שעה בשביל ה-commit הקודם. עשר דקות על שורה אחת שהשתנתה, הרבה פעמים ביום, לכל אחד בצוות.</p>
<p>ה-builder מסוגל להרבה יותר, אבל צריך להגיד לו מה לשמור ואיפה. בשיעור הזה נוריד build של כמעט עשר דקות לפחות משתיים, נבנה ל-ARM בלי לחכות 40 דקות, ונראה איך עושים את זה בלי להדליף token ובלי לתת ל-CI הרשאות root על ה-nodes שלך.</p>`
  },
  analogy: {
    en: "The classic builder is a cook who throws away the whole kitchen after every meal and re-buys spices each morning. BuildKit keeps a pantry (cache mounts), hands the cook the safe key only while cooking and takes it back (secret mounts), and keeps a photo of each finished prep step at the central warehouse so any new kitchen can skip straight to the steps that changed (registry cache).",
    he: "ה-builder הקלאסי הוא טבח שזורק את כל המטבח אחרי כל ארוחה וקונה תבלינים מחדש כל בוקר. BuildKit שומר מזווה (cache mounts), נותן לטבח את המפתח לכספת רק בזמן הבישול ולוקח אותו בחזרה (secret mounts), ושומר תמונה של כל שלב הכנה גמור במחסן המרכזי, כך שכל מטבח חדש יכול לקפוץ ישר לשלבים שהשתנו (registry cache)."
  },
  sections: [
    {
      h: { en: "Cache mounts and secret mounts", he: "cache mounts ו-secret mounts" },
      body: {
        en: `<p>BuildKit has been the default builder since Docker Engine 23.0. It looks at the Dockerfile as a graph: stages that don't depend on each other run in parallel, and stages that nobody uses are skipped. It also adds <code>RUN --mount</code>, which lends a step something that never enters the image. Look at the two kinds here, a cache and a secret:</p>
<pre># syntax=docker/dockerfile:1
FROM python:3.12-slim AS build
WORKDIR /app
COPY requirements.txt .
# pip's download cache persists across builds on this builder, but is NOT in the image
RUN --mount=type=cache,target=/root/.cache/pip \\
    pip install --prefix=/install -r requirements.txt

FROM node:22-slim AS web
WORKDIR /web
COPY package.json package-lock.json ./
# private registry token available only during this RUN; never written to a layer
RUN --mount=type=secret,id=npmrc,target=/root/.npmrc \\
    --mount=type=cache,target=/root/.npm \\
    npm ci
COPY . .
RUN npm run build</pre>
<p>pip and npm keep their downloads between builds, and the image doesn't grow. The token in <code>.npmrc</code> exists only while that one <code>RUN</code> is running. You hand it over on the command line:</p>
<pre>docker buildx build --secret id=npmrc,src=$HOME/.npmrc -t api:dev .</pre>
<p>Two other mounts are useful: <code>type=ssh</code> forwards your SSH agent, for a <code>git clone</code> of private repos, and <code>type=bind</code> reads files from another stage or from the context without a <code>COPY</code> layer. For other languages, point the cache mount at <code>/root/.cache/go-build</code> and <code>/go/pkg/mod</code> (Go), <code>/root/.m2</code> (Maven), or <code>/var/cache/apt</code> (apt, with <code>sharing=locked</code>).</p>
<blockquote>⚠️ Production tip: <code>ARG NPM_TOKEN</code> or <code>ENV</code> leaks into the image history (<code>docker history --no-trunc</code>) and into the build provenance. Secrets go in <code>--mount=type=secret</code>, full stop.</blockquote>
<p>On your laptop this already makes builds fast. In CI you may not feel any difference.</p>`,
        he: `<p>BuildKit הוא ה-builder ברירת המחדל מאז Docker Engine 23.0. הוא מסתכל על ה-Dockerfile כעל גרף: stages שלא תלויים זה בזה רצים במקביל, ועל stages שאף אחד לא משתמש בהם הוא מדלג. הוא גם מוסיף את <code>RUN --mount</code>, שמשאיל לשלב משהו שאף פעם לא נכנס ל-image. הסתכל על שני הסוגים כאן, cache ו-secret:</p>
<pre># syntax=docker/dockerfile:1
FROM python:3.12-slim AS build
WORKDIR /app
COPY requirements.txt .
# pip's download cache persists across builds on this builder, but is NOT in the image
RUN --mount=type=cache,target=/root/.cache/pip \\
    pip install --prefix=/install -r requirements.txt

FROM node:22-slim AS web
WORKDIR /web
COPY package.json package-lock.json ./
# private registry token available only during this RUN; never written to a layer
RUN --mount=type=secret,id=npmrc,target=/root/.npmrc \\
    --mount=type=cache,target=/root/.npm \\
    npm ci
COPY . .
RUN npm run build</pre>
<p>pip ו-npm שומרים את ההורדות שלהם בין builds, וה-image לא גדל. ה-token שב-<code>.npmrc</code> קיים רק בזמן שאותו <code>RUN</code> רץ. מעבירים אותו בשורת הפקודה:</p>
<pre>docker buildx build --secret id=npmrc,src=$HOME/.npmrc -t api:dev .</pre>
<p>יש עוד שני mounts שימושיים: <code>type=ssh</code> מעביר את ה-SSH agent שלך, בשביל <code>git clone</code> של repos פרטיים, ו-<code>type=bind</code> קורא קבצים מ-stage אחר או מה-context בלי שכבת <code>COPY</code>. בשפות אחרות, הפנה את ה-cache mount אל <code>/root/.cache/go-build</code> ו-<code>/go/pkg/mod</code> (ב-Go), אל <code>/root/.m2</code> (ב-Maven), או אל <code>/var/cache/apt</code> (ב-apt, עם <code>sharing=locked</code>).</p>
<blockquote>⚠️ טיפ לפרודקשן: <code>ARG NPM_TOKEN</code> או <code>ENV</code> דולפים להיסטוריה של ה-image (<code>docker history --no-trunc</code>) ול-build provenance. Secrets הולכים ל-<code>--mount=type=secret</code>, נקודה.</blockquote>
<p>בלפטופ שלך זה כבר הופך את ה-builds למהירים. ב-CI יכול להיות שלא תרגיש שום הבדל.</p>`
      }
    },
    {
      h: { en: "Why CI forgets everything, and how to remind it", he: "למה ה-CI שוכח הכול, ואיך מזכירים לו" },
      body: {
        en: `<p>On a hosted CI runner, every job starts on a clean machine with an empty Docker cache. Ordering your layers well, as we did in <a href="#/lesson/docker-images">Docker images</a>, gives nothing if yesterday's layers are gone. So export the cache. BuildKit can push it to a registry, and pull it back on the next run:</p>
<pre>docker buildx create --use --name ci --driver docker-container
docker buildx build \\
  --cache-from type=registry,ref=$REG/api:buildcache \\
  --cache-to   type=registry,ref=$REG/api:buildcache,mode=max \\
  -t $REG/api:$GIT_SHA --push .
# GitHub Actions alternative: --cache-from type=gha --cache-to type=gha,mode=max</pre>
<p>The word that matters is <code>mode</code>. The default, <code>min</code>, exports only the layers of the final image. <code>max</code> also exports the stages in the middle, including the expensive <code>build</code> stage, and that's usually what you want. Cache <em>mounts</em> are <strong>not</strong> exported this way, so on ephemeral runners the layer cache does the heavy lifting.</p>
<p>Here are typical numbers for a Node + Go service in a monorepo, on GitHub-hosted runners. The "Code-only change" column is the one you feel every day:</p>
<table><tr><th>Setup</th><th>Clean build</th><th>Code-only change</th><th>Dependency change</th></tr>
<tr><td>Classic, no cache export</td><td>9m 40s</td><td>9m 40s</td><td>9m 40s</td></tr>
<tr><td>Layer order fixed + registry cache (mode=max)</td><td>9m 40s</td><td>1m 50s</td><td>5m 10s</td></tr>
<tr><td>+ persistent builder with cache mounts (self-hosted)</td><td>9m 40s</td><td>1m 20s</td><td>2m 05s</td></tr></table>
<blockquote>💡 Real world: a single <code>COPY . .</code> before <code>npm ci</code>, or a <code>.git</code> directory missing from <code>.dockerignore</code>, invalidates everything below it on every commit. Run <code>docker buildx build --progress=plain</code> and read which steps say <code>CACHED</code>.</blockquote>
<p>The build is fast now, for one architecture. Then somebody asks for ARM.</p>`,
        he: `<p>ב-CI runner מנוהל, כל ג'וב מתחיל על מכונה נקייה עם cache ריק של Docker. סדר שכבות טוב, כמו שעשינו בשיעור על <a href="#/lesson/docker-images">Docker images</a>, לא נותן כלום אם השכבות של אתמול נעלמו. לכן מייצאים את ה-cache. BuildKit יודע לדחוף אותו ל-registry, ולמשוך אותו בחזרה בריצה הבאה:</p>
<pre>docker buildx create --use --name ci --driver docker-container
docker buildx build \\
  --cache-from type=registry,ref=$REG/api:buildcache \\
  --cache-to   type=registry,ref=$REG/api:buildcache,mode=max \\
  -t $REG/api:$GIT_SHA --push .
# GitHub Actions alternative: --cache-from type=gha --cache-to type=gha,mode=max</pre>
<p>המילה החשובה היא <code>mode</code>. ברירת המחדל, <code>min</code>, מייצאת רק את השכבות של ה-image הסופי. <code>max</code> מייצא גם את ה-stages שבאמצע, כולל ה-stage היקר של ה-<code>build</code>, ובדרך כלל זה מה שאתה רוצה. ה-cache <em>mounts</em> <strong>לא</strong> מיוצאים ככה, ולכן ב-runners זמניים ה-cache של השכבות עושה את העבודה הכבדה.</p>
<p>הנה מספרים טיפוסיים לשירות של Node ו-Go ב-monorepo, על runners מנוהלים של GitHub. את העמודה "שינוי רק בקוד" אתה מרגיש כל יום:</p>
<table><tr><th>הגדרה</th><th>Build נקי</th><th>שינוי רק בקוד</th><th>שינוי בתלויות</th></tr>
<tr><td>קלאסי, בלי ייצוא cache</td><td>9m 40s</td><td>9m 40s</td><td>9m 40s</td></tr>
<tr><td>סדר שכבות מתוקן + registry cache (mode=max)</td><td>9m 40s</td><td>1m 50s</td><td>5m 10s</td></tr>
<tr><td>+ builder קבוע עם cache mounts (self-hosted)</td><td>9m 40s</td><td>1m 20s</td><td>2m 05s</td></tr></table>
<blockquote>💡 מהשטח: <code>COPY . .</code> אחד לפני <code>npm ci</code>, או תיקיית <code>.git</code> שחסרה ב-<code>.dockerignore</code>, פוסלים את כל מה שמתחתם בכל commit. הרץ <code>docker buildx build --progress=plain</code> וקרא ליד אילו שלבים כתוב <code>CACHED</code>.</blockquote>
<p>ה-build מהיר עכשיו, לארכיטקטורה אחת. ואז מישהו מבקש ARM.</p>`
      }
    },
    {
      h: { en: "One tag for Intel and ARM", he: "tag אחד ל-Intel ול-ARM" },
      body: {
        en: `<p>It's a reasonable request: ARM nodes (Graviton, Ampere, Axion) are often about 20% cheaper for similar performance. You want images for both <code>linux/amd64</code> and <code>linux/arm64</code> behind one tag, which is an OCI image index. The easy way is to let your amd64 runner pretend to be ARM, with QEMU:</p>
<pre># Easy path: emulate arm64 on an amd64 runner via QEMU binfmt
docker run --privileged --rm tonistiigi/binfmt --install arm64
docker buildx build --platform linux/amd64,linux/arm64 -t $REG/api:$GIT_SHA --push .</pre>
<p>It works, but every <code>RUN</code> of the foreign architecture is emulated. Compiling (Go, Rust, C extensions, native <code>npm</code> modules) is commonly <strong>5-20× slower</strong>, so a native build of 4 minutes becomes 40 or more. There are two better ways:</p>
<ul><li><strong>Cross-compile</strong>: start the stage with <code>FROM --platform=$BUILDPLATFORM golang:1.27 AS build</code> and run <code>GOOS=$TARGETOS GOARCH=$TARGETARCH go build</code>. The compiler runs natively, and only its output is for arm64.</li>
<li><strong>A native runner for each architecture</strong>: GitHub offers hosted ARM Linux runners (<code>ubuntu-24.04-arm</code>), or you can attach remote nodes to buildx (<code>docker buildx create --append ssh://arm-builder</code>).</li></ul>
<p>With separate runners you get two images, so the last step joins them under one tag:</p>
<pre># job matrix: build amd64 on x86 runner, arm64 on ARM runner, push by digest, then:
docker buildx imagetools create -t $REG/api:$GIT_SHA \\
  $REG/api@sha256:aaa...(amd64)  $REG/api@sha256:bbb...(arm64)</pre>
<blockquote>⚠️ Production tip: check the index before you ship. <code>docker buildx imagetools inspect $REG/api:$GIT_SHA</code> must list both platforms. Otherwise arm64 nodes fail with <code>no match for platform in manifest</code>, or worse, with <code>exec format error</code> when a single-arch image is mislabeled.</blockquote>
<p>We know what to build. On which machine, and with what permissions?</p>`,
        he: `<p>זאת בקשה הגיונית: nodes של ARM (Graviton, Ampere, Axion) לרוב זולים בערך ב-20% לביצועים דומים. אתה רוצה images גם ל-<code>linux/amd64</code> וגם ל-<code>linux/arm64</code> מאחורי tag אחד, וזה image index של OCI. הדרך הקלה היא לתת ל-runner שלך, שהוא amd64, להעמיד פני ARM בעזרת QEMU:</p>
<pre># Easy path: emulate arm64 on an amd64 runner via QEMU binfmt
docker run --privileged --rm tonistiigi/binfmt --install arm64
docker buildx build --platform linux/amd64,linux/arm64 -t $REG/api:$GIT_SHA --push .</pre>
<p>זה עובד, אבל כל <code>RUN</code> של הארכיטקטורה הזרה רץ באמולציה. קומפילציה (Go, Rust, הרחבות C, מודולים native של <code>npm</code>) לרוב <strong>איטית פי 5-20</strong>, ולכן build native של 4 דקות הופך ל-40 ויותר. יש שתי דרכים טובות יותר:</p>
<ul><li><strong>Cross-compile</strong>: מתחילים את ה-stage עם <code>FROM --platform=$BUILDPLATFORM golang:1.27 AS build</code> ומריצים <code>GOOS=$TARGETOS GOARCH=$TARGETARCH go build</code>. הקומפיילר רץ native, ורק התוצר שלו מיועד ל-arm64.</li>
<li><strong>Runner native לכל ארכיטקטורה</strong>: ל-GitHub יש runners מנוהלים של Linux על ARM (<code>ubuntu-24.04-arm</code>), ואפשר גם לחבר nodes מרוחקים ל-buildx (<code>docker buildx create --append ssh://arm-builder</code>).</li></ul>
<p>עם runners נפרדים מקבלים שני images, ולכן הצעד האחרון מחבר אותם תחת tag אחד:</p>
<pre># job matrix: build amd64 on x86 runner, arm64 on ARM runner, push by digest, then:
docker buildx imagetools create -t $REG/api:$GIT_SHA \\
  $REG/api@sha256:aaa...(amd64)  $REG/api@sha256:bbb...(arm64)</pre>
<blockquote>⚠️ טיפ לפרודקשן: בדוק את ה-index לפני שמשחררים. הפקודה <code>docker buildx imagetools inspect $REG/api:$GIT_SHA</code> חייבת להראות את שתי הפלטפורמות. אחרת nodes של arm64 נכשלים עם <code>no match for platform in manifest</code>, או גרוע יותר, עם <code>exec format error</code> כש-image של ארכיטקטורה אחת מתויג לא נכון.</blockquote>
<p>אנחנו יודעים מה לבנות. על איזו מכונה, ועם אילו הרשאות?</p>`
      }
    },
    {
      h: { en: "Building in CI without giving it the node", he: "לבנות ב-CI בלי לתת לו את ה-node" },
      body: {
        en: `<p>The quick way to build inside a CI Pod is to mount <code>/var/run/docker.sock</code>, or to run Docker-in-Docker with <code>privileged: true</code>. Both give every pipeline root on the node, and on containerd nodes there is no such socket anyway. Use a builder that needs no daemon and no root:</p>
<table><tr><th>Tool</th><th>Notes</th></tr>
<tr><td><strong>BuildKit rootless</strong> (<code>moby/buildkit:rootless</code>)</td><td>Same engine as <code>docker buildx</code>, same cache features. Runs as UID 1000 with user namespaces; on k8s typically needs seccomp/AppArmor <code>Unconfined</code>, or <code>--oci-worker-no-process-sandbox</code>. Or run a shared buildkitd Deployment and connect with <code>buildctl --addr tcp://...</code> (mTLS).</td></tr>
<tr><td><strong>Buildah</strong></td><td>Daemonless, Dockerfile-compatible (<code>buildah build</code>), the engine behind <code>podman build</code>. Rootless with <code>/etc/subuid</code> + fuse-overlayfs, or <code>--isolation chroot</code> inside an unprivileged pod.</td></tr>
<tr><td><strong>Kaniko</strong></td><td>Was the go-to for in-cluster builds without privileges. Google archived the upstream repo in 2025; a community/Chainguard-maintained fork continues. Fine to keep running, but evaluate BuildKit or Buildah for new pipelines.</td></tr>
<tr><td><strong>Podman</strong></td><td>Daemonless, rootless-by-default Docker-compatible CLI (<code>alias docker=podman</code>); great on dev machines and VM-based CI runners.</td></tr></table>
<p>For a new pipeline on Kubernetes, rootless BuildKit is a good first choice, because it's the same engine that you already use on your laptop. This builds, pushes and uses the registry cache, all without a daemon:</p>
<pre># GitLab/any k8s runner: rootless BuildKit, daemonless, push with registry cache
buildctl-daemonless.sh build \\
  --frontend dockerfile.v0 --local context=. --local dockerfile=. \\
  --output type=image,name=$REG/api:$GIT_SHA,push=true \\
  --export-cache type=registry,ref=$REG/api:buildcache,mode=max \\
  --import-cache type=registry,ref=$REG/api:buildcache</pre>
<blockquote>💡 Real world: a common platform setup is one dedicated buildkitd pool, on its own nodes and with persistent cache volumes, that all pipelines share over mTLS. The cache is always warm, and no CI Pod is privileged.</blockquote>
<p>One question is left: how will you prove later what's inside this image?</p>`,
        he: `<p>הדרך המהירה לבנות בתוך Pod של CI היא לעשות mount ל-<code>/var/run/docker.sock</code>, או להריץ Docker-in-Docker עם <code>privileged: true</code>. שתיהן נותנות לכל pipeline הרשאות root על ה-node, וב-nodes עם containerd ממילא אין socket כזה. השתמש ב-builder שלא צריך daemon ולא צריך root:</p>
<table><tr><th>כלי</th><th>הערות</th></tr>
<tr><td><strong>BuildKit rootless</strong> (<code>moby/buildkit:rootless</code>)</td><td>אותו מנוע כמו <code>docker buildx</code>, אותן יכולות cache. רץ כ-UID 1000 עם user namespaces; ב-k8s בדרך כלל צריך seccomp או AppArmor במצב <code>Unconfined</code>, או <code>--oci-worker-no-process-sandbox</code>. אפשר גם להריץ Deployment משותף של buildkitd ולהתחבר עם <code>buildctl --addr tcp://...</code> (mTLS).</td></tr>
<tr><td><strong>Buildah</strong></td><td>בלי daemon, תואם Dockerfile (<code>buildah build</code>), המנוע שמאחורי <code>podman build</code>. בלי root עם <code>/etc/subuid</code> ו-fuse-overlayfs, או <code>--isolation chroot</code> בתוך pod בלי הרשאות.</td></tr>
<tr><td><strong>Kaniko</strong></td><td>היה הבחירה הקלאסית ל-builds בתוך ה-cluster בלי הרשאות. Google העבירו את ה-repo המקורי לארכיון ב-2025; fork שמתוחזק ע"י הקהילה ו-Chainguard ממשיך. אפשר להמשיך להריץ, אבל ל-pipelines חדשים כדאי לבחון BuildKit או Buildah.</td></tr>
<tr><td><strong>Podman</strong></td><td>CLI תואם Docker, בלי daemon ובלי root כברירת מחדל (<code>alias docker=podman</code>); מעולה על מחשבי פיתוח וב-CI runners שרצים על VMs.</td></tr></table>
<p>ל-pipeline חדש על Kubernetes, BuildKit rootless הוא בחירה ראשונה טובה, כי זה אותו מנוע שאתה כבר משתמש בו בלפטופ. הפקודה הזאת בונה, דוחפת ומשתמשת ב-registry cache, והכול בלי daemon:</p>
<pre># GitLab/any k8s runner: rootless BuildKit, daemonless, push with registry cache
buildctl-daemonless.sh build \\
  --frontend dockerfile.v0 --local context=. --local dockerfile=. \\
  --output type=image,name=$REG/api:$GIT_SHA,push=true \\
  --export-cache type=registry,ref=$REG/api:buildcache,mode=max \\
  --import-cache type=registry,ref=$REG/api:buildcache</pre>
<blockquote>💡 מהשטח: setup נפוץ בפלטפורמות הוא pool ייעודי של buildkitd, על nodes משלו ועם volumes קבועים ל-cache, שכל ה-pipelines חולקים דרך mTLS. ה-cache תמיד חם, ואף Pod של CI לא רץ עם privileged.</blockquote>
<p>נשארה שאלה אחת: איך תוכיח אחר כך מה יש בתוך ה-image הזה?</p>`
      }
    },
    {
      h: { en: "Same source, same image, and a proof", he: "אותו מקור, אותו image, והוכחה" },
      body: {
        en: `<p>A build is <strong>reproducible</strong> when the same source always gives the same image digest. Then you can verify that the image in production really came from commit <code>3f9a2c1</code>, and you can rebuild a deleted image bit for bit. Three things usually get in the way:</p>
<ul><li><strong>Floating base images</strong>. Pin <code>FROM python:3.12-slim@sha256:...</code>, and let Renovate or Dependabot update the digest through PRs.</li>
<li><strong>Unpinned packages</strong>. Use lockfiles (<code>package-lock.json</code>, <code>poetry.lock</code>, <code>go.sum</code>), run <code>npm ci</code> and not <code>npm install</code>, and avoid <code>apt-get upgrade</code> in the Dockerfile.</li>
<li><strong>Timestamps</strong>. Set <code>SOURCE_DATE_EPOCH=$(git log -1 --format=%ct)</code>. Recent versions of BuildKit can also rewrite the timestamps of files in the layers (<code>--output type=image,rewrite-timestamp=true</code>).</li></ul>
<p>The build is also the best moment to write down where the image came from. BuildKit creates SLSA <strong>provenance</strong> and an <strong>SBOM</strong>, and stores them as attestations next to the image in the registry. Then cosign signs the digest:</p>
<pre>docker buildx build --provenance=mode=max --sbom=true -t $REG/api:$GIT_SHA --push .
cosign sign --yes $REG/api@sha256:9b2e...c41d       # keyless via OIDC in CI</pre>
<blockquote>⚠️ Production tip: <code>--provenance=mode=max</code> records the build args. That's one more reason why secrets never go in <code>ARG</code>.</blockquote>
<p>Now fix that typo again. The runner is still empty, but it pulls yesterday's layers from the registry, rebuilds only the code, and finishes in under two minutes. If you do just one thing after this lesson, add <code>--cache-to</code> with <code>mode=max</code> and read the output with <code>--progress=plain</code>.</p>
<p>A fast build of a huge image is still a slow deploy, so continue with <a href="#/lesson/container-slim-images">slim images</a>. To see where the build fits in the whole pipeline, follow <a href="#/lesson/flow-commit-to-prod">a commit all the way to production</a>.</p>`,
        he: `<p>build הוא <strong>reproducible</strong> כשאותו מקור נותן תמיד את אותו digest של image. ככה אפשר לאמת שה-image בפרודקשן באמת הגיע מ-commit <code>3f9a2c1</code>, ואפשר לבנות מחדש image שנמחק, עד הביט. שלושה דברים מפריעים בדרך כלל:</p>
<ul><li><strong>Base images שזזים</strong>. נעל <code>FROM python:3.12-slim@sha256:...</code>, ותן ל-Renovate או ל-Dependabot לעדכן את ה-digest דרך PRs.</li>
<li><strong>חבילות לא נעולות</strong>. השתמש ב-lockfiles (<code>package-lock.json</code>, <code>poetry.lock</code>, <code>go.sum</code>), הרץ <code>npm ci</code> ולא <code>npm install</code>, והימנע מ-<code>apt-get upgrade</code> ב-Dockerfile.</li>
<li><strong>Timestamps</strong>. הגדר <code>SOURCE_DATE_EPOCH=$(git log -1 --format=%ct)</code>. גרסאות חדשות של BuildKit יודעות גם לשכתב את ה-timestamps של הקבצים בשכבות (<code>--output type=image,rewrite-timestamp=true</code>).</li></ul>
<p>ה-build הוא גם הרגע הטוב ביותר לרשום מאיפה ה-image הגיע. BuildKit מייצר <strong>provenance</strong> של SLSA ו-<strong>SBOM</strong>, ושומר אותם כ-attestations ליד ה-image ב-registry. אחר כך cosign חותם על ה-digest:</p>
<pre>docker buildx build --provenance=mode=max --sbom=true -t $REG/api:$GIT_SHA --push .
cosign sign --yes $REG/api@sha256:9b2e...c41d       # keyless via OIDC in CI</pre>
<blockquote>⚠️ טיפ לפרודקשן: <code>--provenance=mode=max</code> מתעד את ה-build args. זאת עוד סיבה לכך ש-secrets אף פעם לא נכנסים ל-<code>ARG</code>.</blockquote>
<p>עכשיו תקן שוב את שגיאת הכתיב. ה-runner עדיין ריק, אבל הוא מושך מה-registry את השכבות של אתמול, בונה מחדש רק את הקוד, ומסיים תוך פחות משתי דקות. אם תעשה רק דבר אחד אחרי השיעור הזה, הוסף <code>--cache-to</code> עם <code>mode=max</code> וקרא את הפלט עם <code>--progress=plain</code>.</p>
<p>build מהיר של image ענק הוא עדיין deploy איטי, אז המשך אל השיעור על <a href="#/lesson/container-slim-images">images רזים</a>. כדי לראות איפה ה-build נמצא בתוך כל ה-pipeline, לווה <a href="#/lesson/flow-commit-to-prod">commit אחד עד פרודקשן</a>.</p>`
      }
    }
  ],
  diagram: `  git push -> CI runner (ephemeral, no docker.sock)
                 |  buildkitd (rootless) / buildx
                 |   --cache-from registry:buildcache  <-- previous run's layers
                 |   RUN --mount=type=cache  (pip/npm/go caches)
                 |   RUN --mount=type=secret (token never in a layer)
                 v
     amd64 runner ---build---> api@sha256:aaa
     arm64 runner ---build---> api@sha256:bbb      (or QEMU: 5-20x slower)
                 \\______ imagetools create ______/
                              api:3f9a2c1 (index) + SBOM + provenance + cosign signature`,
  handsOn: [
    { cmd: "docker buildx build --progress=plain -t test . 2>&1 | grep -E 'CACHED|DONE'", what: { en: "See which steps hit the cache and which rebuilt — find the line that busts it.", he: "לראות אילו שלבים פגעו ב-cache ואילו נבנו מחדש — למצוא את השורה ששוברת אותו." } },
    { cmd: "docker buildx build --secret id=npmrc,src=$HOME/.npmrc -t test . && docker history --no-trunc test | grep -i npmrc", what: { en: "Prove the secret mount leaves no trace in image history.", he: "להוכיח שה-secret mount לא משאיר עקבות בהיסטוריה של ה-image." } },
    { cmd: "docker buildx build --platform linux/amd64,linux/arm64 -t $REG/test:multi --push . && docker buildx imagetools inspect $REG/test:multi", what: { en: "Build a multi-arch image and inspect the index for both platforms.", he: "לבנות image מרובה ארכיטקטורות ולבדוק שה-index מכיל את שתי הפלטפורמות." } },
    { cmd: "docker buildx du && docker buildx prune --filter until=72h", what: { en: "Check and trim the builder's cache usage on a self-hosted runner.", he: "לבדוק ולקצץ את השימוש ב-cache של ה-builder על runner שהוא self-hosted." } }
  ],
  mnemonic: {
    en: "\"Cache it, mount it, ship it from the registry.\" Secrets mount, never ARG; cross-compile, don't emulate; no socket in CI.",
    he: "\"Cache, mount, ומה-registry.\" Secrets ב-mount, אף פעם לא ב-ARG; cross-compile, לא אמולציה; בלי socket ב-CI."
  },
  pitfalls: [
    { en: "Expecting --mount=type=cache to speed up builds on ephemeral hosted runners — the cache mount lives on the builder and is gone next job; export layer cache to a registry or use a persistent builder.", he: "לצפות ש---mount=type=cache יאיץ builds על runners מנוהלים זמניים — ה-cache mount חי על ה-builder ונעלם בג'וב הבא; תייצא cache של שכבות ל-registry או תשתמש ב-builder קבוע." },
    { en: "Passing tokens with ARG/ENV: they end up in image history and provenance attestations.", he: "להעביר tokens עם ARG או ENV: הם נגמרים בהיסטוריה של ה-image וב-attestations של provenance." },
    { en: "Building arm64 under QEMU for a compiled language and accepting 45-minute pipelines — cross-compile with $BUILDPLATFORM or use native ARM runners.", he: "לבנות arm64 תחת QEMU לשפה מקומפלת ולהשלים עם pipelines של 45 דקות — תעשה cross-compile עם $BUILDPLATFORM או תשתמש ב-runners native של ARM." },
    { en: "Privileged Docker-in-Docker or docker.sock mounts in shared CI: any pipeline (or malicious PR) can take over the node.", he: "Docker-in-Docker עם privileged או mount ל-docker.sock ב-CI משותף: כל pipeline (או PR זדוני) יכול להשתלט על ה-node." }
  ],
  interview: [
    {
      q: { en: "Our Docker builds take 12 minutes in CI on every commit. How do you bring that down?", he: "ה-builds של Docker לוקחים אצלנו 12 דקות ב-CI בכל commit. איך מורידים את זה?" },
      a: { en: "Measure first with --progress=plain to see which step rebuilds. Fix layer order (copy lockfiles, install deps, then copy source), tighten .dockerignore, split into multi-stage so stages run in parallel. Export BuildKit cache to the registry (mode=max) or the CI cache backend so ephemeral runners start warm. Use cache mounts on a persistent builder pool. For multi-arch, stop emulating compile steps: cross-compile or use native runners. Typical result: code-only commits drop to 1-2 minutes.", he: "קודם מודדים עם --progress=plain כדי לראות איזה שלב נבנה מחדש. מתקנים את סדר השכבות (להעתיק lockfiles, להתקין תלויות, ורק אז להעתיק קוד), מהדקים את .dockerignore, מפצלים ל-multi-stage כדי ש-stages ירוצו במקביל. מייצאים את ה-cache של BuildKit ל-registry (mode=max) או ל-cache של ה-CI כדי ש-runners זמניים יתחילו חמים. משתמשים ב-cache mounts על pool קבוע של builders. ל-multi-arch, מפסיקים להריץ קומפילציה באמולציה: cross-compile או runners native. תוצאה טיפוסית: commits של קוד בלבד יורדים ל-1-2 דקות." }
    },
    {
      q: { en: "How do you build images inside Kubernetes CI runners without privileged pods?", he: "איך בונים images בתוך CI runners על Kubernetes בלי pods עם privileged?" },
      a: { en: "Use a rootless, daemonless builder: BuildKit rootless (buildctl-daemonless or a shared buildkitd over mTLS), or Buildah with chroot isolation. Kaniko was the classic answer but its upstream was archived in 2025, so new setups lean to BuildKit/Buildah. Never mount docker.sock. Push with registry cache, and generate SBOM/provenance and sign by digest in the same pipeline.", he: "משתמשים ב-builder בלי root ובלי daemon: BuildKit rootless (buildctl-daemonless או buildkitd משותף דרך mTLS), או Buildah עם בידוד chroot. Kaniko היה התשובה הקלאסית אבל ה-repo המקורי שלו עבר לארכיון ב-2025, אז setups חדשים נוטים ל-BuildKit או Buildah. אף פעם לא עושים mount ל-docker.sock. דוחפים עם registry cache, ובאותו pipeline מייצרים SBOM ו-provenance וחותמים לפי digest." }
    }
  ],
  quiz: [
    {
      q: { en: "Which is the right way to give 'npm ci' a private registry token during a build?", he: "מה הדרך הנכונה לתת ל-npm ci token של registry פרטי בזמן build?" },
      options: [
        { en: "ARG NPM_TOKEN and --build-arg", he: "ARG NPM_TOKEN ו---build-arg" },
        { en: "COPY .npmrc then RUN rm .npmrc", he: "COPY .npmrc ואז RUN rm .npmrc" },
        { en: "RUN --mount=type=secret,id=npmrc,target=/root/.npmrc npm ci", he: "RUN --mount=type=secret,id=npmrc,target=/root/.npmrc npm ci" },
        { en: "ENV NPM_TOKEN in the Dockerfile", he: "ENV NPM_TOKEN ב-Dockerfile" }
      ],
      answer: 2,
      explain: { en: "Secret mounts exist only for that RUN and are never written to a layer. COPY+rm still leaves the file in the earlier layer; ARG/ENV show up in history/provenance.", he: "Secret mounts קיימים רק לאותו RUN ואף פעם לא נכתבים לשכבה. COPY ואחריו rm עדיין משאיר את הקובץ בשכבה הקודמת; ARG ו-ENV מופיעים בהיסטוריה וב-provenance." }
    },
    {
      q: { en: "On GitHub-hosted runners, builds never hit the cache even though the Dockerfile is well-ordered. Why?", he: "על runners מנוהלים של GitHub, ה-builds אף פעם לא פוגעים ב-cache למרות שה-Dockerfile מסודר טוב. למה?" },
      options: [
        { en: "BuildKit doesn't support caching", he: "BuildKit לא תומך ב-cache" },
        { en: "Each job starts on a fresh runner with an empty cache unless you use --cache-from/--cache-to", he: "כל ג'וב מתחיל על runner חדש עם cache ריק, אלא אם משתמשים ב---cache-from/--cache-to" },
        { en: "Layer caching only works for multi-arch images", he: "Cache של שכבות עובד רק ל-images מרובי ארכיטקטורות" },
        { en: "The registry rejects cached layers", he: "ה-registry דוחה שכבות מה-cache" }
      ],
      answer: 1,
      explain: { en: "Ephemeral runners lose local state. Export cache to the registry (type=registry, mode=max) or the GHA backend (type=gha) and import it next run.", he: "Runners זמניים מאבדים state מקומי. מייצאים cache ל-registry (type=registry, mode=max) או ל-backend של GHA (type=gha) ומייבאים אותו בריצה הבאה." }
    },
    {
      q: { en: "Your arm64 build of a Go service takes 40 minutes under QEMU. Best fix?", he: "ה-build של arm64 לשירות Go לוקח 40 דקות תחת QEMU. מה התיקון הכי טוב?" },
      options: [
        { en: "Give the runner more RAM", he: "לתת ל-runner יותר RAM" },
        { en: "Drop arm64 support", he: "לוותר על תמיכה ב-arm64" },
        { en: "Cross-compile in a $BUILDPLATFORM stage with GOARCH=$TARGETARCH, or build on a native ARM runner", he: "לעשות cross-compile ב-stage של $BUILDPLATFORM עם GOARCH=$TARGETARCH, או לבנות על runner native של ARM" },
        { en: "Use imagePullPolicy: Always", he: "להשתמש ב-imagePullPolicy: Always" }
      ],
      answer: 2,
      explain: { en: "Go cross-compiles trivially: the compiler runs natively and only the binary targets arm64. For languages that can't, use native runners and merge with imagetools create.", he: "Go עושה cross-compile בקלות: הקומפיילר רץ native ורק הבינארי מכוון ל-arm64. לשפות שלא יכולות, משתמשים ב-runners native ומחברים עם imagetools create." }
    }
  ],
  related: ["docker-images", "container-slim-images", "container-registries", "cloud-cicd", "staff-supply-chain", "flow-commit-to-prod"]
});

/* ============================== SLIM & HARDENED IMAGES ============================== */
INFRA.lessons.push({
  id: "container-slim-images",
  track: "containers",
  order: 23,
  icon: "🪶",
  level: 2,
  minutes: 12,
  title: { en: "Slim & hardened images: distroless, Wolfi, scratch, and CVE triage", he: "Images רזים ומוקשחים: distroless, Wolfi, scratch וטריאז' של CVEs" },
  tldr: {
    en: "Ship only what the process needs: a static binary on scratch, a runtime on distroless/Chainguard/chiseled, or a slim Debian base — run as non-root with a read-only rootfs, debug with ephemeral containers instead of a shell, and triage scanner output by fixability and reachability, not raw count.",
    he: "שולחים רק מה שהתהליך צריך: בינארי סטטי על scratch, runtime על distroless, Chainguard או chiseled, או base רזה של Debian — מריצים כ-non-root עם rootfs לקריאה בלבד, מדבגים עם ephemeral containers במקום shell, ועושים טריאז' לפלט של הסורק לפי האם יש תיקון והאם הקוד נגיש, לא לפי המספר הגולמי."
  },
  intro: {
    en: `<p>The security scanner sends you a report on a small Node service: hundreds of vulnerabilities. You open it and find problems in Perl, in ImageMagick and in Subversion. Your service uses none of them. You didn't install them either. They came with the line <code>FROM node:22</code>.</p>
<p>That one line also decides how long a new node waits for the image, and what an attacker finds if they get in. In this lesson we'll choose a base that contains only what the process needs, avoid the traps on the way, debug a container that has no shell, and turn a list of hundreds into the few items that are really worth fixing.</p>`,
    he: `<p>סורק האבטחה שולח לך דוח על שירות Node קטן: מאות פגיעויות. אתה פותח אותו ומוצא בעיות ב-Perl, ב-ImageMagick וב-Subversion. השירות שלך לא משתמש באף אחד מהם. גם לא אתה התקנת אותם. הם הגיעו עם השורה <code>FROM node:22</code>.</p>
<p>השורה הזאת קובעת גם כמה זמן node חדש מחכה ל-image, ומה תוקף מוצא אם הוא מצליח להיכנס. בשיעור הזה נבחר base שיש בו רק מה שהתהליך צריך, נתחמק מהמלכודות בדרך, נדבג קונטיינר שאין בו shell, ונהפוך רשימה של מאות לכמה הפריטים שבאמת שווה לתקן.</p>`
  },
  analogy: {
    en: "A full base image is moving house with every drawer and junk box \"just in case\" — every box is something a burglar can use. A slim image is packing a carry-on: only what you'll actually use on this trip. And when you need a screwdriver at the destination, you don't pack one forever — you borrow one from the neighbor for ten minutes (kubectl debug).",
    he: "Base image מלא זה לעבור דירה עם כל מגירה וכל קופסת זבל \"ליתר ביטחון\" — כל קופסה היא משהו שפורץ יכול להשתמש בו. image רזה זה לארוז טרולי: רק מה שבאמת תשתמש בו בטיול הזה. וכשאתה צריך מברג ביעד, אתה לא סוחב אחד לתמיד — אתה שואל מהשכן לעשר דקות (kubectl debug)."
  },
  sections: [
    {
      h: { en: "Choosing the first line: what's inside each base", he: "לבחור את השורה הראשונה: מה יש בכל base" },
      body: {
        en: `<p>There are more choices than "full" and "alpine". The table goes roughly from the emptiest to the most familiar:</p>
<table><tr><th>Base</th><th>What's inside</th><th>Typical size</th><th>Use for</th></tr>
<tr><td><code>scratch</code></td><td>Nothing, an empty filesystem</td><td>= your binary (5-20 MB)</td><td>Static Go/Rust binaries</td></tr>
<tr><td><code>gcr.io/distroless/static-debian13</code></td><td>CA certs, tzdata, <code>/etc/passwd</code> with <code>nonroot</code> (65532)</td><td>~2 MB</td><td>Static binaries that need TLS/timezones</td></tr>
<tr><td><code>gcr.io/distroless/base-debian13</code>, <code>java21-debian13</code>, <code>nodejs22-debian13</code>, <code>python3-debian13</code></td><td>glibc (+ runtime), no shell, no package manager</td><td>~20-200 MB</td><td>Dynamically linked apps, JVM, Node, Python</td></tr>
<tr><td><strong>Chainguard images</strong> (<code>cgr.dev/chainguard/*</code>)</td><td>Built on <strong>Wolfi</strong> (glibc "undistro"), rebuilt daily, SBOM + signatures; <code>-dev</code> variants include a shell/apk</td><td>Small</td><td>Low-CVE production bases (free tier offers limited tags; pinned versions are commercial)</td></tr>
<tr><td><strong>Ubuntu chiseled</strong></td><td>Ubuntu packages sliced to only needed files with <code>chisel</code>; no shell</td><td>Small</td><td>.NET (Microsoft ships <code>-chiseled</code> tags), Ubuntu-standardized orgs</td></tr>
<tr><td><code>*-slim</code> (Debian)</td><td>Debian minus docs/extras; has shell + apt</td><td>~75-150 MB</td><td>Default pragmatic choice</td></tr>
<tr><td><code>alpine</code></td><td>BusyBox + apk + <strong>musl</strong> libc</td><td>~8 MB</td><td>Small tools; be careful with glibc-assuming apps</td></tr></table>
<p>What does it change in practice? For the same Node application, <code>node:22</code> gives about 1.1 GB, <code>node:22-slim</code> about 240 MB, and the distroless nodejs image about 170 MB. In Python, <code>python:3.12</code> is about 1 GB and <code>-slim</code> about 150 MB. A Go service on <code>scratch</code> can be 12 MB, and this is how you build it:</p>
<pre># Go on scratch: static binary + certs + non-root user
FROM golang:1.27 AS build
WORKDIR /src
COPY go.mod go.sum ./
RUN go mod download
COPY . .
RUN CGO_ENABLED=0 go build -trimpath -ldflags="-s -w" -o /out/api ./cmd/api

FROM scratch
COPY --from=build /etc/ssl/certs/ca-certificates.crt /etc/ssl/certs/
COPY --from=build /out/api /api
USER 65532:65532
ENTRYPOINT ["/api"]</pre>
<p>The first stage has the whole Go toolchain, and none of it reaches the second. The final image holds two files, the certificates and the binary.</p>
<blockquote>⚠️ Production tip: on <code>scratch</code> there are no CA certs (TLS fails with <code>x509: certificate signed by unknown authority</code>), no <code>/etc/passwd</code>, and no tzdata (<code>time.LoadLocation</code> fails, unless you embed it with <code>import _ "time/tzdata"</code>). <code>distroless/static</code> solves all three.</blockquote>
<p>Alpine is on the list too, small and with a shell. Why isn't it simply the answer?</p>`,
        he: `<p>יש יותר אפשרויות מ"מלא" ו-"alpine". הטבלה מסודרת בערך מהריק ביותר אל המוכר ביותר:</p>
<table><tr><th>Base</th><th>מה יש בפנים</th><th>גודל טיפוסי</th><th>מתאים ל-</th></tr>
<tr><td><code>scratch</code></td><td>כלום, filesystem ריק</td><td>= הבינארי שלך (5-20 MB)</td><td>בינאריים סטטיים של Go או Rust</td></tr>
<tr><td><code>gcr.io/distroless/static-debian13</code></td><td>CA certs, tzdata, <code>/etc/passwd</code> עם <code>nonroot</code> (65532)</td><td>בערך 2 MB</td><td>בינאריים סטטיים שצריכים TLS או timezones</td></tr>
<tr><td><code>gcr.io/distroless/base-debian13</code>, <code>java21-debian13</code>, <code>nodejs22-debian13</code>, <code>python3-debian13</code></td><td>glibc (+ runtime), בלי shell, בלי מנהל חבילות</td><td>בערך 20-200 MB</td><td>אפליקציות עם linking דינמי, JVM, Node, Python</td></tr>
<tr><td><strong>Chainguard images</strong> (<code>cgr.dev/chainguard/*</code>)</td><td>בנויים על <strong>Wolfi</strong> ("undistro" עם glibc), נבנים מחדש כל יום, עם SBOM וחתימות; גרסאות <code>-dev</code> כוללות shell ו-apk</td><td>קטן</td><td>bases לפרודקשן עם מעט CVEs (ה-tier החינמי נותן tags מוגבלים; גרסאות נעולות הן מסחריות)</td></tr>
<tr><td><strong>Ubuntu chiseled</strong></td><td>חבילות Ubuntu שנחתכו רק לקבצים הנחוצים עם <code>chisel</code>; בלי shell</td><td>קטן</td><td>.NET (Microsoft מפרסמים tags של <code>-chiseled</code>), ארגונים שעובדים בסטנדרט של Ubuntu</td></tr>
<tr><td><code>*-slim</code> (Debian)</td><td>Debian בלי docs ותוספות; יש shell ו-apt</td><td>בערך 75-150 MB</td><td>הבחירה הפרגמטית כברירת מחדל</td></tr>
<tr><td><code>alpine</code></td><td>BusyBox, apk ו-libc של <strong>musl</strong></td><td>בערך 8 MB</td><td>כלים קטנים; זהירות עם אפליקציות שמניחות glibc</td></tr></table>
<p>מה זה משנה בפועל? לאותה אפליקציית Node, <code>node:22</code> נותן בערך 1.1 GB, <code>node:22-slim</code> בערך 240 MB, וה-image של nodejs ב-distroless בערך 170 MB. ב-Python, <code>python:3.12</code> הוא בערך 1 GB ו-<code>-slim</code> בערך 150 MB. שירות Go על <code>scratch</code> יכול להיות 12 MB, וככה בונים אותו:</p>
<pre># Go on scratch: static binary + certs + non-root user
FROM golang:1.27 AS build
WORKDIR /src
COPY go.mod go.sum ./
RUN go mod download
COPY . .
RUN CGO_ENABLED=0 go build -trimpath -ldflags="-s -w" -o /out/api ./cmd/api

FROM scratch
COPY --from=build /etc/ssl/certs/ca-certificates.crt /etc/ssl/certs/
COPY --from=build /out/api /api
USER 65532:65532
ENTRYPOINT ["/api"]</pre>
<p>ב-stage הראשון נמצא כל ה-toolchain של Go, ושום דבר ממנו לא מגיע לשני. ב-image הסופי יש שני קבצים, התעודות והבינארי.</p>
<blockquote>⚠️ טיפ לפרודקשן: ב-<code>scratch</code> אין CA certs (TLS נכשל עם <code>x509: certificate signed by unknown authority</code>), אין <code>/etc/passwd</code>, ואין tzdata (<code>time.LoadLocation</code> נכשל, אלא אם מטמיעים אותו עם <code>import _ "time/tzdata"</code>). <code>distroless/static</code> פותר את שלושתם.</blockquote>
<p>גם Alpine נמצא ברשימה, קטן ועם shell. למה הוא לא פשוט התשובה?</p>`
      }
    },
    {
      h: { en: "Alpine: small, but not the same Linux", he: "Alpine: קטן, אבל לא אותו Linux" },
      body: {
        en: `<p>Alpine is tiny because it uses the <strong>musl</strong> C library and BusyBox instead of glibc and GNU coreutils. For static tools that's fine. Real applications often assume glibc without knowing it, and then you meet these problems:</p>
<ul><li><strong>Prebuilt binaries and wheels</strong>. Python's <code>manylinux</code> wheels are built for glibc. On Alpine, pip looks for a <code>musllinux</code> wheel, and if there isn't one it compiles from source, which needs gcc, takes minutes and makes the image bigger. The same happens with native Node modules and some JDK builds.</li>
<li><strong>DNS</strong>. The musl resolver asks all the nameservers in parallel, and before musl 1.2.4 (Alpine 3.18) it couldn't fall back to TCP. Answers larger than 512 bytes (big SRV/TXT records, many A records) simply failed. Together with the search domains and <code>ndots:5</code> of Kubernetes, you get lookup failures that come and go.</li>
<li><strong>Performance</strong>. The default malloc of musl can be noticeably slower in multi-threaded programs that allocate a lot. Some teams swap in jemalloc or mimalloc, or move to a glibc base.</li>
<li><strong>Locale, iconv</strong> and other behaviors that are specific to glibc differ in small ways.</li></ul>
<p>The first problem is the easiest to see. Install the same package on both bases:</p>
<pre>$ docker run --rm python:3.12-alpine pip install pandas 2>&amp;1 | tail -2
# without a musllinux wheel: "Building wheel for pandas (pyproject.toml) ..." for minutes
$ docker run --rm python:3.12-slim pip install pandas 2>&amp;1 | tail -1
Successfully installed numpy-... pandas-...     # seconds, prebuilt manylinux wheel</pre>
<blockquote>💡 Real world: if you want an image that is small and also has glibc, pick distroless, Chainguard (Wolfi is based on glibc) or Debian slim. Choose Alpine deliberately, not by default.</blockquote>
<p>You have a smaller base. Is it also safer, or does the report just look nicer?</p>`,
        he: `<p>Alpine קטן כי הוא משתמש בספריית ה-C של <strong>musl</strong> וב-BusyBox במקום glibc ו-GNU coreutils. לכלים סטטיים זה בסדר. אפליקציות אמיתיות הרבה פעמים מניחות glibc בלי לדעת את זה, ואז פוגשים את הבעיות האלה:</p>
<ul><li><strong>בינאריים ו-wheels מוכנים מראש</strong>. ה-wheels של <code>manylinux</code> ב-Python בנויים ל-glibc. על Alpine, ה-pip מחפש wheel של <code>musllinux</code>, ואם אין כזה הוא מקמפל מהמקור, וזה דורש gcc, לוקח דקות ומגדיל את ה-image. אותו דבר קורה עם מודולים native של Node ועם חלק מה-builds של JDK.</li>
<li><strong>DNS</strong>. ה-resolver של musl שואל את כל ה-nameservers במקביל, ולפני musl 1.2.4 (Alpine 3.18) הוא לא ידע לעבור ל-TCP. תשובות גדולות מ-512 בייט (רשומות SRV/TXT גדולות, הרבה רשומות A) פשוט נכשלו. ביחד עם ה-search domains ו-<code>ndots:5</code> של Kubernetes, מקבלים כישלונות lookup שבאים והולכים.</li>
<li><strong>ביצועים</strong>. ה-malloc ברירת המחדל של musl יכול להיות איטי בצורה מורגשת בתוכנות מרובות threads שמקצות הרבה זיכרון. יש צוותים שמחליפים ל-jemalloc או mimalloc, או עוברים ל-base עם glibc.</li>
<li><strong>Locale, iconv</strong> והתנהגויות אחרות שספציפיות ל-glibc שונות בפרטים קטנים.</li></ul>
<p>את הבעיה הראשונה הכי קל לראות. התקן את אותה חבילה על שני ה-bases:</p>
<pre>$ docker run --rm python:3.12-alpine pip install pandas 2>&amp;1 | tail -2
# without a musllinux wheel: "Building wheel for pandas (pyproject.toml) ..." for minutes
$ docker run --rm python:3.12-slim pip install pandas 2>&amp;1 | tail -1
Successfully installed numpy-... pandas-...     # seconds, prebuilt manylinux wheel</pre>
<blockquote>💡 מהשטח: אם אתה רוצה image קטן שיש בו גם glibc, בחר distroless, Chainguard (Wolfi מבוסס על glibc) או Debian slim. בחר ב-Alpine בכוונה, לא כברירת מחדל.</blockquote>
<p>יש לך base קטן יותר. האם הוא גם בטוח יותר, או שרק הדוח נראה יפה יותר?</p>`
      }
    },
    {
      h: { en: "What the number of CVEs really says", he: "מה מספר ה-CVEs באמת אומר" },
      body: {
        en: `<p>Here is an illustration of what Trivy finds in different bases for the same application. The numbers move every week, so run it yourself:</p>
<table><tr><th>Image</th><th>Packages</th><th>CVEs (all)</th><th>HIGH+CRITICAL</th></tr>
<tr><td><code>node:22</code> (Debian full)</td><td>~400+</td><td>hundreds</td><td>dozens</td></tr>
<tr><td><code>node:22-slim</code></td><td>~100</td><td>tens</td><td>a few</td></tr>
<tr><td>distroless nodejs22</td><td>~20</td><td>a handful</td><td>usually 0-2</td></tr>
<tr><td>Chainguard node</td><td>~15</td><td>often 0</td><td>often 0</td></tr></table>
<p>Fewer packages mean fewer CVEs to go through, and fewer tools for an attacker, who finds no <code>sh</code>, no <code>curl</code> and no <code>apt</code>. But the count isn't the risk. Most of the CVEs in a full image are LOW, have no fix, or sit in packages that your process never loads. There's also a benefit that has nothing to do with security: a smaller image is pulled faster on every scale-up and node replacement.</p>
<p>A slim image is half of the hardening. The other half is in the Pod, where you limit what the process may do:</p>
<pre>securityContext:            # container level
  runAsNonRoot: true
  runAsUser: 65532
  allowPrivilegeEscalation: false
  readOnlyRootFilesystem: true
  capabilities: { drop: ["ALL"] }
  seccompProfile: { type: RuntimeDefault }
volumeMounts:
- { name: tmp, mountPath: /tmp }    # apps that need scratch space get an emptyDir
volumes:
- { name: tmp, emptyDir: { sizeLimit: 256Mi } }</pre>
<p>The process isn't root, can't get more privileges, and can't write to its own filesystem. The <code>emptyDir</code> at the end is there because many applications still need a place for temporary files.</p>
<blockquote>⚠️ Production tip: <code>runAsNonRoot: true</code> with an image whose <code>USER</code> is a name and not a number fails with <code>container has runAsNonRoot and image has non-numeric user</code>. Use <code>USER 65532</code> or set <code>runAsUser</code>.</blockquote>
<p>The attacker has no shell now. And neither do you.</p>`,
        he: `<p>הנה המחשה של מה ש-Trivy מוצא ב-bases שונים לאותה אפליקציה. המספרים זזים כל שבוע, אז הרץ בעצמך:</p>
<table><tr><th>Image</th><th>חבילות</th><th>CVEs (הכל)</th><th>HIGH+CRITICAL</th></tr>
<tr><td><code>node:22</code> (Debian מלא)</td><td>בערך 400+</td><td>מאות</td><td>עשרות</td></tr>
<tr><td><code>node:22-slim</code></td><td>בערך 100</td><td>עשרות</td><td>כמה</td></tr>
<tr><td>distroless nodejs22</td><td>בערך 20</td><td>קומץ</td><td>בדרך כלל 0-2</td></tr>
<tr><td>Chainguard node</td><td>בערך 15</td><td>הרבה פעמים 0</td><td>הרבה פעמים 0</td></tr></table>
<p>פחות חבילות אומר פחות CVEs לעבור עליהם, ופחות כלים לתוקף, שלא מוצא <code>sh</code>, <code>curl</code> או <code>apt</code>. אבל המספר הוא לא הסיכון. רוב ה-CVEs ב-image מלא הם LOW, או בלי תיקון, או בחבילות שהתהליך שלך אף פעם לא טוען. יש גם יתרון שלא קשור לאבטחה: image קטן נמשך מהר יותר בכל scale-up ובכל החלפה של node.</p>
<p>image רזה הוא חצי מההקשחה. החצי השני נמצא ב-Pod, שבו מגבילים מה התהליך רשאי לעשות:</p>
<pre>securityContext:            # container level
  runAsNonRoot: true
  runAsUser: 65532
  allowPrivilegeEscalation: false
  readOnlyRootFilesystem: true
  capabilities: { drop: ["ALL"] }
  seccompProfile: { type: RuntimeDefault }
volumeMounts:
- { name: tmp, mountPath: /tmp }    # apps that need scratch space get an emptyDir
volumes:
- { name: tmp, emptyDir: { sizeLimit: 256Mi } }</pre>
<p>התהליך לא רץ כ-root, לא יכול לקבל עוד הרשאות, ולא יכול לכתוב ל-filesystem של עצמו. ה-<code>emptyDir</code> בסוף נמצא שם כי הרבה אפליקציות עדיין צריכות מקום לקבצים זמניים.</p>
<blockquote>⚠️ טיפ לפרודקשן: <code>runAsNonRoot: true</code> עם image שה-<code>USER</code> שלו הוא שם ולא מספר נכשל עם <code>container has runAsNonRoot and image has non-numeric user</code>. השתמש ב-<code>USER 65532</code> או הגדר <code>runAsUser</code>.</blockquote>
<p>לתוקף אין עכשיו shell. וגם לך אין.</p>`
      }
    },
    {
      h: { en: "Debugging a container that has no shell", he: "לדבג קונטיינר שאין בו shell" },
      body: {
        en: `<p>"But how do I debug it?" is the first objection to distroless. The answer is that the tools don't have to live in the image. You <strong>attach</strong> them when you need them, in an <strong>ephemeral container</strong> (GA since Kubernetes 1.25) that shares the namespaces of the Pod. First we see the problem, and then three ways around it:</p>
<pre>$ kubectl exec -it api-7d9f-x2k -- sh
error: ... exec: "sh": executable file not found in $PATH

# attach a debug container that targets the app container's process namespace
$ kubectl debug -it api-7d9f-x2k --image=busybox:1.36 --target=api -- sh
/ # ps aux                       # sees the app's processes
PID   USER     COMMAND
    1 65532    /api
/ # ls /proc/1/root/etc/ssl/certs   # browse the app's filesystem via /proc
/ # wget -qO- localhost:8080/healthz

# copy the pod with a different image/command (e.g. to start it without crashing)
$ kubectl debug api-7d9f-x2k -it --copy-to=api-debug --container=api --image=cgr.dev/chainguard/node:latest-dev -- sh

# debug the node itself (host fs mounted at /host)
$ kubectl debug node/ip-10-0-11-87 -it --image=ubuntu:24.04</pre>
<p>In the first way, <code>--target=api</code> lets the debug container see the application's processes, and <code>/proc/1/root</code> is the application's filesystem. The second starts a copy of the Pod with another command, which helps when the original crashes right away. The third is for problems of the node itself.</p>
<p>There are other options as well. Distroless has <code>:debug</code> tags with a BusyBox shell (for staging only), the <code>-dev</code> variants of Chainguard include a shell and apk, and platform engineers can use <code>nsenter</code> from the node.</p>
<blockquote>💡 Real world: an ephemeral container can't be removed until the Pod is deleted, and by default it has no resource limits. That's fine for debugging, but in RBAC allow <code>pods/ephemeralcontainers</code> only to the people who should do it.</blockquote>
<p>With that objection answered, let's go back to the scanner's report.</p>`,
        he: `<p>"אבל איך אני מדבג את זה?" היא ההתנגדות הראשונה ל-distroless. התשובה היא שהכלים לא חייבים לגור ב-image. <strong>מחברים</strong> אותם כשצריך, בתוך <strong>ephemeral container</strong> (GA מאז Kubernetes 1.25) שחולק את ה-namespaces של ה-Pod. קודם רואים את הבעיה, ואחריה שלוש דרכים לעקוף אותה:</p>
<pre>$ kubectl exec -it api-7d9f-x2k -- sh
error: ... exec: "sh": executable file not found in $PATH

# attach a debug container that targets the app container's process namespace
$ kubectl debug -it api-7d9f-x2k --image=busybox:1.36 --target=api -- sh
/ # ps aux                       # sees the app's processes
PID   USER     COMMAND
    1 65532    /api
/ # ls /proc/1/root/etc/ssl/certs   # browse the app's filesystem via /proc
/ # wget -qO- localhost:8080/healthz

# copy the pod with a different image/command (e.g. to start it without crashing)
$ kubectl debug api-7d9f-x2k -it --copy-to=api-debug --container=api --image=cgr.dev/chainguard/node:latest-dev -- sh

# debug the node itself (host fs mounted at /host)
$ kubectl debug node/ip-10-0-11-87 -it --image=ubuntu:24.04</pre>
<p>בדרך הראשונה, <code>--target=api</code> נותן לקונטיינר הדיבוג לראות את התהליכים של האפליקציה, ו-<code>/proc/1/root</code> הוא ה-filesystem שלה. השנייה מעלה עותק של ה-Pod עם פקודה אחרת, וזה עוזר כשהמקורי קורס מיד. השלישית מיועדת לבעיות של ה-node עצמו.</p>
<p>יש גם אפשרויות אחרות. ל-distroless יש tags של <code>:debug</code> עם shell של BusyBox (רק ל-staging), גרסאות ה-<code>-dev</code> של Chainguard כוללות shell ו-apk, ומהנדסי פלטפורמה יכולים להשתמש ב-<code>nsenter</code> מתוך ה-node.</p>
<blockquote>💡 מהשטח: אי אפשר להסיר ephemeral container עד שה-Pod נמחק, וכברירת מחדל אין לו resource limits. לדיבוג זה בסדר, אבל ב-RBAC תן <code>pods/ephemeralcontainers</code> רק לאנשים שאמורים לעשות את זה.</blockquote>
<p>אחרי שענינו על ההתנגדות הזאת, נחזור לדוח של הסורק.</p>`
      }
    },
    {
      h: { en: "From hundreds of findings to the few that matter", he: "ממאות ממצאים למעטים שחשובים" },
      body: {
        en: `<p>The first step is to ask the scanner a better question. <code>--ignore-unfixed</code> hides everything that you can't fix today anyway:</p>
<pre>$ trivy image --severity HIGH,CRITICAL --ignore-unfixed $REG/api:3f9a2c1
$REG/api:3f9a2c1 (debian 12.8)
Total: 2 (HIGH: 1, CRITICAL: 1)
┌──────────┬────────────────┬──────────┬───────────────────┬───────────────┐
│ Library  │ Vulnerability  │ Severity │ Installed Version │ Fixed Version │
├──────────┼────────────────┼──────────┼───────────────────┼───────────────┤
│ libssl3  │ CVE-2024-XXXXX │ CRITICAL │ 3.0.14-1~deb12u2  │ 3.0.15-1~deb12u1 │
│ zlib1g   │ CVE-2023-XXXXX │ HIGH     │ 1:1.2.13.dfsg-1   │ 1:1.2.13.dfsg-1+deb12u1 │
└──────────┴────────────────┴──────────┴───────────────────┴───────────────┘
$ grype $REG/api:3f9a2c1 --only-fixed --fail-on high      # alternative scanner, CI gate</pre>
<p>Two findings are left, and next to each one there's a version that fixes it. Work through what remains in this order:</p>
<ol><li><strong>Is there a fix?</strong> If so, it's usually "rebuild on the latest patched base". Automate it with weekly rebuilds and with Renovate PRs that update the base digest. Let CI fail only on fixable HIGH and CRITICAL findings (<code>--ignore-unfixed</code>, <code>--only-fixed</code>).</li>
<li><strong>Can anybody reach it?</strong> A CVE in <code>perl</code>, in an image that runs a Go binary, isn't on your attack path. EPSS and the CISA KEV list tell you which ones are really being exploited.</li>
<li><strong>Not affected? Write it down</strong>, with a reason and an expiry date. Use <code>.trivyignore</code>, or better, <strong>VEX</strong> statements (OpenVEX) that scanners understand: <code>trivy image --vex ./api.openvex.json ...</code></li>
<li><strong>Rescan what's running</strong>, not only what you build. New CVEs are published for old images every day (Trivy Operator, ECR enhanced scanning, Artifact Analysis).</li></ol>
<blockquote>⚠️ Production tip: a policy of "zero CVEs of any severity" on a full Debian base is unreachable, and it teaches engineers to ignore the scanner. Shrink the base first, and then enforce a strict gate on what's left.</blockquote>
<p>Back to the report from the beginning. You change one line to a slim or distroless base, and most of the findings disappear together with Perl and ImageMagick. What's left is short enough to read. So the question for every image is simple: what does this process need in order to run? Everything else is weight, and work for you.</p>
<p>To continue with what the Pod may do and how to enforce it on everybody, read <a href="#/lesson/k8s-security-policy">Kubernetes security and policy</a>. For the kernel mechanisms underneath, see <a href="#/lesson/container-security">container security</a>.</p>`,
        he: `<p>הצעד הראשון הוא לשאול את הסורק שאלה טובה יותר. הדגל <code>--ignore-unfixed</code> מסתיר את כל מה שממילא אי אפשר לתקן היום:</p>
<pre>$ trivy image --severity HIGH,CRITICAL --ignore-unfixed $REG/api:3f9a2c1
$REG/api:3f9a2c1 (debian 12.8)
Total: 2 (HIGH: 1, CRITICAL: 1)
┌──────────┬────────────────┬──────────┬───────────────────┬───────────────┐
│ Library  │ Vulnerability  │ Severity │ Installed Version │ Fixed Version │
├──────────┼────────────────┼──────────┼───────────────────┼───────────────┤
│ libssl3  │ CVE-2024-XXXXX │ CRITICAL │ 3.0.14-1~deb12u2  │ 3.0.15-1~deb12u1 │
│ zlib1g   │ CVE-2023-XXXXX │ HIGH     │ 1:1.2.13.dfsg-1   │ 1:1.2.13.dfsg-1+deb12u1 │
└──────────┴────────────────┴──────────┴───────────────────┴───────────────┘
$ grype $REG/api:3f9a2c1 --only-fixed --fail-on high      # alternative scanner, CI gate</pre>
<p>נשארו שני ממצאים, וליד כל אחד יש גרסה שמתקנת אותו. עבור על מה שנשאר לפי הסדר הזה:</p>
<ol><li><strong>יש תיקון?</strong> אם כן, הוא בדרך כלל "build מחדש על ה-base המעודכן". הפוך את זה לאוטומטי עם builds שבועיים ועם PRs של Renovate שמעדכנים את ה-digest של ה-base. תן ל-CI להיכשל רק על HIGH ו-CRITICAL שיש להם תיקון (<code>--ignore-unfixed</code>, <code>--only-fixed</code>).</li>
<li><strong>מישהו יכול להגיע אליו?</strong> CVE ב-<code>perl</code>, בתוך image שמריץ בינארי של Go, לא נמצא במסלול התקיפה שלך. EPSS ורשימת KEV של CISA אומרים לך אילו מהם באמת מנוצלים.</li>
<li><strong>לא מושפע? רשום את זה</strong>, עם סיבה ותאריך תפוגה. השתמש ב-<code>.trivyignore</code>, או עדיף, בהצהרות <strong>VEX</strong> (OpenVEX) שהסורקים מבינים: <code>trivy image --vex ./api.openvex.json ...</code></li>
<li><strong>סרוק מחדש את מה שרץ</strong>, לא רק את מה שאתה בונה. כל יום מתפרסמים CVEs חדשים על images ישנים (Trivy Operator, ECR enhanced scanning, Artifact Analysis).</li></ol>
<blockquote>⚠️ טיפ לפרודקשן: מדיניות של "אפס CVEs בכל חומרה" על base מלא של Debian היא בלתי אפשרית, ומלמדת מהנדסים להתעלם מהסורק. קודם הקטן את ה-base, ואז אכוף gate קשוח על מה שנשאר.</blockquote>
<p>נחזור לדוח מההתחלה. אתה משנה שורה אחת ל-base של slim או distroless, ורוב הממצאים נעלמים ביחד עם Perl ו-ImageMagick. מה שנשאר קצר מספיק כדי לקרוא. לכן השאלה על כל image פשוטה: מה התהליך הזה צריך כדי לרוץ? כל השאר הוא משקל, ועבודה בשבילך.</p>
<p>כדי להמשיך למה שה-Pod רשאי לעשות, ולאיך אוכפים את זה על כולם, קרא את השיעור על <a href="#/lesson/k8s-security-policy">אבטחה ו-policy ב-Kubernetes</a>. על המנגנונים של ה-kernel שמתחת, קרא את השיעור על <a href="#/lesson/container-security">אבטחת קונטיינרים</a>.</p>`
      }
    }
  ],
  diagram: `   attack surface / size / CVEs
   high |  ubuntu, node:22 (full)        ~1 GB, hundreds of CVEs
        |  *-slim (Debian)               ~150 MB, tens
        |  alpine (musl!)                ~8 MB base
        |  distroless / chiseled / Wolfi tens of MB, ~0-5
   low  |  scratch + static binary       = binary size
        +-------------------------------------------------
   + runtime: runAsNonRoot, readOnlyRootFilesystem, drop ALL caps
   + debug:   kubectl debug --target (ephemeral container), not a shell in the image`,
  handsOn: [
    { cmd: "docker images --format '{{.Repository}}:{{.Tag}} {{.Size}}' | grep -E 'node|python|distroless'", what: { en: "Compare the sizes of full, slim and distroless bases you have locally.", he: "להשוות גדלים של bases מלאים, slim ו-distroless שיש לך מקומית." } },
    { cmd: "trivy image --severity HIGH,CRITICAL --ignore-unfixed node:22 && trivy image --severity HIGH,CRITICAL --ignore-unfixed gcr.io/distroless/nodejs22-debian13", what: { en: "See the fixable HIGH/CRITICAL difference between a full and a distroless base.", he: "לראות את ההבדל ב-HIGH/CRITICAL שיש להם תיקון בין base מלא ל-distroless." } },
    { cmd: "kubectl debug -it <pod> --image=busybox:1.36 --target=<container> -- sh", what: { en: "Attach an ephemeral debug container to a shell-less pod and inspect /proc/1/root.", he: "לחבר ephemeral container לדיבוג ל-pod בלי shell ולבדוק את /proc/1/root." } },
    { cmd: "docker run --rm --read-only --user 65532 --cap-drop ALL <image>", what: { en: "Test locally that your image works non-root with a read-only rootfs before production does it for you.", he: "לבדוק מקומית שה-image עובד כ-non-root עם rootfs לקריאה בלבד, לפני שפרודקשן יעשה את זה בשבילך." } }
  ],
  mnemonic: {
    en: "\"Pack a carry-on, borrow the screwdriver.\" Scratch for static, distroless for runtimes, alpine only on purpose; triage by Fixable → Reachable → Documented.",
    he: "\"אורזים טרולי, שואלים מברג מהשכן.\" Scratch לסטטי, distroless ל-runtimes, alpine רק בכוונה; טריאז' לפי: יש תיקון ← נגיש ← מתועד."
  },
  pitfalls: [
    { en: "Moving to scratch and getting 'x509: certificate signed by unknown authority' or timezone errors — copy CA certs and tzdata, or use distroless/static.", he: "לעבור ל-scratch ולקבל 'x509: certificate signed by unknown authority' או שגיאות timezone — תעתיק CA certs ו-tzdata, או תשתמש ב-distroless/static." },
    { en: "Switching a Python/Node service to Alpine for size and getting 10-minute builds compiling wheels, or intermittent DNS failures from musl's resolver.", he: "להעביר שירות Python או Node ל-Alpine בשביל הגודל ולקבל builds של 10 דקות שמקמפלים wheels, או כישלוני DNS לסירוגין בגלל ה-resolver של musl." },
    { en: "Adding curl and bash 'for debugging' back into the production image — use kubectl debug with an ephemeral container instead.", he: "להחזיר curl ו-bash ל-image של פרודקשן 'בשביל דיבוג' — תשתמש ב-kubectl debug עם ephemeral container במקום." },
    { en: "Turning on readOnlyRootFilesystem without giving the app a writable /tmp (emptyDir): crashes on first temp file or cache write.", he: "להפעיל readOnlyRootFilesystem בלי לתת לאפליקציה /tmp לכתיבה (emptyDir): קריסה בקובץ הזמני הראשון או בכתיבה הראשונה ל-cache." }
  ],
  interview: [
    {
      q: { en: "The security team wants zero CVEs in all images. How do you respond?", he: "צוות האבטחה רוצה אפס CVEs בכל ה-images. מה אתה עונה?" },
      a: { en: "Agree on risk, not count. First shrink the attack surface: move to distroless/Chainguard/chiseled or slim bases and rebuild automatically on base updates — that removes most findings. Then gate CI on fixable HIGH/CRITICAL, prioritize by exploitability (KEV, EPSS) and reachability, and document not-affected findings with VEX and expiry dates. Continuously rescan running images, and enforce runtime hardening (non-root, read-only rootfs, dropped caps) so the remaining CVEs are harder to exploit.", he: "מסכימים על סיכון, לא על מספר. קודם מקטינים את שטח התקיפה: עוברים ל-bases של distroless, Chainguard, chiseled או slim ובונים מחדש אוטומטית כשה-base מתעדכן — זה מוריד את רוב הממצאים. אחר כך מכשילים CI רק על HIGH או CRITICAL שיש להם תיקון, מתעדפים לפי ניצול בפועל (KEV, EPSS) ונגישות, ומתעדים ממצאים שלא משפיעים עם VEX ותאריכי תפוגה. סורקים כל הזמן את ה-images שרצים, ואוכפים הקשחה ב-runtime (non-root, rootfs לקריאה בלבד, capabilities מורדות) כדי שה-CVEs שנשארו יהיו קשים יותר לניצול." }
    },
    {
      q: { en: "How do you debug a production pod running a distroless image?", he: "איך מדבגים pod בפרודקשן שמריץ image של distroless?" },
      a: { en: "kubectl debug with an ephemeral container (busybox or a -dev image) and --target=<container> to share the process namespace; inspect /proc/1/root for the filesystem, use localhost for network checks. If the pod crashes on start, use --copy-to with a different command/image. For node-level issues, kubectl debug node/<name>. Logs, metrics and traces should answer most questions before you need any of this.", he: "kubectl debug עם ephemeral container (busybox או image של -dev) ו---target=<container> כדי לחלוק את ה-process namespace; בודקים את ה-filesystem דרך /proc/1/root, ומשתמשים ב-localhost לבדיקות רשת. אם ה-pod קורס בעלייה, משתמשים ב---copy-to עם פקודה או image אחרים. לבעיות ברמת ה-node, kubectl debug node/<name>. לוגים, metrics ו-traces אמורים לענות על רוב השאלות לפני שצריך משהו מזה." }
    }
  ],
  quiz: [
    {
      q: { en: "A Go service on 'FROM scratch' fails HTTPS calls with 'x509: certificate signed by unknown authority'. Fix?", he: "שירות Go על FROM scratch נכשל בקריאות HTTPS עם 'x509: certificate signed by unknown authority'. התיקון?" },
      options: [
        { en: "Set CGO_ENABLED=1", he: "להגדיר CGO_ENABLED=1" },
        { en: "Copy ca-certificates.crt into the image, or use distroless/static", he: "להעתיק את ca-certificates.crt ל-image, או להשתמש ב-distroless/static" },
        { en: "Run the container as root", he: "להריץ את הקונטיינר כ-root" },
        { en: "Disable TLS verification", he: "לבטל את אימות ה-TLS" }
      ],
      answer: 1,
      explain: { en: "scratch is empty — no CA bundle. Copy it from the build stage or use distroless/static, which includes CA certs, tzdata and a nonroot user.", he: "scratch ריק — אין CA bundle. מעתיקים אותו מה-stage של ה-build או משתמשים ב-distroless/static, שכולל CA certs, tzdata ומשתמש nonroot." }
    },
    {
      q: { en: "Which is a real Alpine/musl gotcha?", he: "מה מהבאים הוא מלכודת אמיתית של Alpine ו-musl?" },
      options: [
        { en: "Alpine images can't run as non-root", he: "Images של Alpine לא יכולים לרוץ כ-non-root" },
        { en: "manylinux Python wheels target glibc, so pip may compile from source", he: "Wheels של manylinux ב-Python מכוונים ל-glibc, אז pip עלול לקמפל מהמקור" },
        { en: "Alpine has no package manager", he: "ל-Alpine אין מנהל חבילות" },
        { en: "musl doesn't support TLS", he: "musl לא תומך ב-TLS" }
      ],
      answer: 1,
      explain: { en: "Prebuilt glibc binaries don't fit musl. Without a musllinux wheel pip builds from source — slow builds and bigger images. DNS resolver differences are the other classic.", he: "בינאריים מוכנים של glibc לא מתאימים ל-musl. בלי wheel של musllinux, pip בונה מהמקור — builds איטיים ו-images גדולים יותר. ההבדלים ב-resolver של DNS הם הקלאסיקה השנייה." }
    },
    {
      q: { en: "kubectl exec into a distroless pod fails: 'sh: executable file not found'. Best way to inspect it?", he: "kubectl exec ל-pod של distroless נכשל: 'sh: executable file not found'. מה הדרך הכי טובה לבדוק אותו?" },
      options: [
        { en: "Rebuild the image with bash and redeploy", he: "לבנות מחדש את ה-image עם bash ולעשות deploy" },
        { en: "SSH into the pod", he: "להיכנס ל-pod ב-SSH" },
        { en: "kubectl debug -it <pod> --image=busybox --target=<container>", he: "kubectl debug -it <pod> --image=busybox --target=<container>" },
        { en: "docker exec on your laptop", he: "docker exec על הלפטופ שלך" }
      ],
      answer: 2,
      explain: { en: "An ephemeral container shares the pod's namespaces; with --target it sees the app's processes and filesystem via /proc/1/root — no change to the production image.", he: "Ephemeral container חולק את ה-namespaces של ה-pod; עם --target הוא רואה את התהליכים של האפליקציה ואת ה-filesystem שלה דרך /proc/1/root — בלי לשנות את ה-image של פרודקשן." }
    },
    {
      q: { en: "What's the most effective CI gate for CVEs?", he: "מה ה-gate הכי אפקטיבי ל-CVEs ב-CI?" },
      options: [
        { en: "Fail on any CVE of any severity", he: "להכשיל על כל CVE בכל חומרה" },
        { en: "Never fail, only report", he: "אף פעם לא להכשיל, רק לדווח" },
        { en: "Fail on fixable HIGH/CRITICAL, with documented (VEX) exceptions that expire", he: "להכשיל על HIGH או CRITICAL שיש להם תיקון, עם חריגות מתועדות (VEX) שפגות" },
        { en: "Fail only if the image is over 500 MB", he: "להכשיל רק אם ה-image גדול מ-500 MB" }
      ],
      answer: 2,
      explain: { en: "Actionable and enforceable: engineers can fix what has a fix (usually by rebuilding on a patched base), and justified exceptions don't block forever.", he: "בר-ביצוע ואכיף: מהנדסים יכולים לתקן מה שיש לו תיקון (בדרך כלל ב-build מחדש על base מעודכן), וחריגות מוצדקות לא חוסמות לנצח." }
    }
  ],
  related: ["container-security", "docker-images", "container-builds-buildkit", "k8s-debugging", "k8s-security-policy", "staff-supply-chain"]
});

/* ============================== GLOSSARY ============================== */
[
  { term: "CRI", track: "containers", def: { en: "Container Runtime Interface: the gRPC API the kubelet uses to talk to containerd or CRI-O (run pod sandboxes, pull images, start containers).", he: "Container Runtime Interface: ה-API ב-gRPC שה-kubelet משתמש בו כדי לדבר עם containerd או CRI-O (להרים pod sandboxes, למשוך images, להפעיל קונטיינרים)." }, lesson: "container-runtimes-oci" },
  { term: "runc", track: "containers", def: { en: "The reference low-level OCI runtime: creates namespaces, cgroups and seccomp for a bundle, execs the process, then exits.", he: "ה-runtime הנמוך של OCI שמשמש כ-reference: יוצר namespaces, cgroups ו-seccomp ל-bundle, עושה exec לתהליך ויוצא." }, lesson: "container-runtimes-oci" },
  { term: "RuntimeClass", track: "containers", def: { en: "Kubernetes object that selects the low-level runtime per pod (e.g. runc vs gVisor's runsc vs Kata) via a handler name.", he: "אובייקט של Kubernetes שבוחר את ה-runtime הנמוך לכל pod (למשל runc מול runsc של gVisor מול Kata) לפי שם handler." }, lesson: "container-runtimes-oci" },
  { term: "Pull-through cache", track: "containers", def: { en: "A registry that fetches images from an upstream (e.g. Docker Hub) on first pull and serves later pulls locally — avoids rate limits and egress.", he: "Registry שמושך images מ-upstream (למשל Docker Hub) ב-pull הראשון ומגיש את ה-pulls הבאים מקומית — חוסך rate limits ו-egress." }, lesson: "container-registries" },
  { term: "imagePullPolicy", track: "containers", def: { en: "When the kubelet contacts the registry: IfNotPresent (default for pinned tags/digests), Always (default for :latest), Never.", he: "מתי ה-kubelet פונה ל-registry: IfNotPresent (ברירת מחדל ל-tags נעולים ול-digests), Always (ברירת מחדל ל-:latest), Never." }, lesson: "container-registries" },
  { term: "Lazy pulling", track: "containers", def: { en: "Starting a container before its image is fully downloaded by fetching file chunks on demand (eStargz, AWS SOCI, GKE image streaming).", he: "להרים קונטיינר לפני שה-image ירד במלואו, ע\"י הבאת חלקי קבצים לפי דרישה (eStargz, SOCI של AWS, image streaming של GKE)." }, lesson: "container-registries" },
  { term: "BuildKit", track: "containers", def: { en: "Docker's modern build engine: parallel DAG builds, RUN --mount cache/secret/ssh mounts, exportable cache, SBOM and provenance attestations.", he: "מנוע ה-build המודרני של Docker: builds מקבילים כ-DAG, mounts של cache, secret ו-ssh ב-RUN --mount, cache שאפשר לייצא, attestations של SBOM ו-provenance." }, lesson: "container-builds-buildkit" },
  { term: "buildx", track: "containers", def: { en: "Docker CLI plugin that drives BuildKit: multi-platform builds, remote builders, cache import/export, imagetools for image indexes.", he: "Plugin של ה-CLI של Docker שמפעיל את BuildKit: builds מרובי פלטפורמות, builders מרוחקים, ייבוא וייצוא cache, ו-imagetools ל-image indexes." }, lesson: "container-builds-buildkit" },
  { term: "Cache mount", track: "containers", def: { en: "RUN --mount=type=cache: a persistent directory (pip/npm/go caches) reused across builds on a builder but never stored in the image.", he: "RUN --mount=type=cache: תיקייה קבועה (cache של pip, npm או go) שנשמרת בין builds על אותו builder אבל אף פעם לא נכנסת ל-image." }, lesson: "container-builds-buildkit" },
  { term: "Wolfi", track: "containers", def: { en: "Chainguard's minimal glibc-based 'undistro' built for containers; the base of Chainguard images, rebuilt continuously for low CVE counts.", he: "ה-'undistro' המינימלי של Chainguard, מבוסס glibc ובנוי לקונטיינרים; הבסיס של Chainguard images, נבנה מחדש כל הזמן בשביל מעט CVEs." }, lesson: "container-slim-images" },
  { term: "musl", track: "containers", def: { en: "Lightweight C library used by Alpine instead of glibc; smaller, but breaks glibc-built binaries/wheels and resolves DNS differently.", he: "ספריית C קלה ש-Alpine משתמש בה במקום glibc; קטנה יותר, אבל שוברת בינאריים ו-wheels שנבנו ל-glibc ופותרת DNS אחרת." }, lesson: "container-slim-images" },
  { term: "Chainguard Images", track: "containers", def: { en: "Minimal, signed container base images built on Wolfi and rebuilt continuously to keep CVE counts near zero; -dev variants add a shell.", he: "Base images מינימליים וחתומים שבנויים על Wolfi ונבנים מחדש כל הזמן כדי לשמור על כמעט אפס CVEs; גרסאות -dev מוסיפות shell." }, lesson: "container-slim-images" },
].forEach(function (g) { INFRA.glossary.push(g); });

/* ============================== SCENARIO ============================== */
INFRA.scenarios.push({
  id: "imagepullbackoff-outage",
  icon: "📦",
  title: { en: "Black Friday scale-up, new pods stuck in ImagePullBackOff", he: "Scale-up של Black Friday, pods חדשים תקועים ב-ImagePullBackOff" },
  start: "s1",
  steps: {
    s1: {
      text: {
        en: "Black Friday, 09:12. Traffic is 3× normal. PagerDuty: 'payments p99 latency 2.4s, error rate 4%'. The HPA scaled payments from 10 to 30 replicas and Karpenter launched 12 new nodes 6 minutes ago — but only 10 payments pods are Ready.",
        he: "Black Friday, 09:12. התעבורה פי 3 מהרגיל. PagerDuty: 'payments p99 latency 2.4s, error rate 4%'. ה-HPA הגדיל את payments מ-10 ל-30 replicas ו-Karpenter הרים 12 nodes חדשים לפני 6 דקות — אבל רק 10 pods של payments במצב Ready."
      },
      data: `$ kubectl get pods -n payments -o wide | awk 'NR==1 || /payments-api/' | head -6
NAME                            READY   STATUS             RESTARTS   AGE   NODE
payments-api-6c9d8f7b4-2hxkq    1/1     Running            0          9d    ip-10-0-3-17
payments-api-6c9d8f7b4-8mvz2    0/1     ImagePullBackOff   0          6m    ip-10-0-41-202
payments-api-6c9d8f7b4-c7tqw    0/1     ImagePullBackOff   0          6m    ip-10-0-44-9
payments-api-6c9d8f7b4-k2wnr    0/1     ErrImagePull       0          6m    ip-10-0-41-202
... (16 more not Ready, all on nodes younger than 7m)
$ kubectl get pods -A | grep -c -E 'ImagePullBackOff|ErrImagePull'
31`,
      choices: [
        { label: { en: "kubectl describe one of the failing payments pods and read the Events", he: "kubectl describe לאחד ה-pods של payments שנכשלים ולקרוא את ה-Events" }, next: "s2", score: 15,
          feedback: { en: "Right. ImagePullBackOff is a symptom; the Events message tells you which of ~6 causes it is.", he: "נכון. ImagePullBackOff הוא סימפטום; הודעת ה-Events אומרת לך איזו מתוך בערך 6 סיבות זו." } },
        { label: { en: "kubectl rollout undo deployment/payments-api", he: "kubectl rollout undo deployment/payments-api" }, next: "s2", score: 0,
          feedback: { en: "Nothing was deployed today — the ReplicaSet is 9 days old. Undo would roll to an even older image and still not explain the pull failure. You lost 3 minutes; now you describe the pod.", he: "שום דבר לא עלה היום — ה-ReplicaSet בן 9 ימים. Undo יחזיר ל-image עוד יותר ישן ועדיין לא יסביר את כישלון ה-pull. איבדת 3 דקות; עכשיו אתה עושה describe ל-pod." } },
        { label: { en: "Drain and recycle all 12 new nodes — they look broken", he: "לעשות drain ולמחזר את כל 12 ה-nodes החדשים — הם נראים שבורים" }, next: "lose", score: -20,
          feedback: { en: "New nodes will pull the same way and fail the same way, while you burn 10 minutes of peak traffic on node churn.", he: "Nodes חדשים ימשכו באותה דרך וייכשלו באותה דרך, ובינתיים אתה שורף 10 דקות של שיא תעבורה על החלפת nodes." } }
      ]
    },
    s2: {
      text: {
        en: "The events show two different failures. 22 pods (payments-api) say one thing; 9 pods (the fluent-bit DaemonSet on the new nodes) say another.",
        he: "ה-events מראים שני כישלונות שונים. 22 pods (payments-api) אומרים דבר אחד; 9 pods (ה-DaemonSet של fluent-bit על ה-nodes החדשים) אומרים דבר אחר."
      },
      data: `payments-api-6c9d8f7b4-8mvz2 Events:
  Warning  Failed   6m   kubelet  Failed to pull image "123456789012.dkr.ecr.eu-west-1.amazonaws.com/payments:7e41b9a":
           rpc error: code = NotFound desc = failed to pull and unpack image ...: not found
  Normal   BackOff  1m (x14)  kubelet  Back-off pulling image "...payments:7e41b9a"

fluent-bit-x8k2p Events:
  Warning  Failed   5m   kubelet  Failed to pull image "fluent/fluent-bit:3.1": ... 429 Too Many Requests
           toomanyrequests: You have reached your unauthenticated pull rate limit.`,
      choices: [
        { label: { en: "Payments first (revenue): check whether tag 7e41b9a still exists in ECR", he: "קודם payments (הכנסות): לבדוק אם ה-tag 7e41b9a עדיין קיים ב-ECR" }, next: "s3", score: 15,
          feedback: { en: "Correct priority. 'not found' means the registry answered — auth and network are fine — but the image isn't there.", he: "סדר עדיפויות נכון. 'not found' אומר שה-registry ענה — האימות והרשת בסדר — אבל ה-image לא שם." } },
        { label: { en: "Fix the Docker Hub rate limit first, it affects more nodes", he: "קודם לתקן את ה-rate limit של Docker Hub, זה משפיע על יותר nodes" }, next: "s3", score: 3,
          feedback: { en: "Logging gaps hurt, but checkout is failing right now. You fix it later; payments first.", he: "חורים בלוגים כואבים, אבל ה-checkout נכשל עכשיו. מתקנים את זה אחר כך; קודם payments." } },
        { label: { en: "Add an imagePullSecret for ECR to the payments namespace", he: "להוסיף imagePullSecret של ECR ל-namespace של payments" }, next: "s3", score: -5,
          feedback: { en: "This isn't 'unauthorized'. The node IAM role already pulls from ECR fine — the old pods proved it 9 days ago. Read the error class.", he: "זה לא 'unauthorized'. ה-IAM role של ה-node כבר מושך מ-ECR בלי בעיה — ה-pods הישנים הוכיחו את זה לפני 9 ימים. תקרא את סוג השגיאה." } }
      ]
    },
    s3: {
      text: {
        en: "The image is gone. Old pods still run because their nodes cached it 9 days ago. CloudTrail shows the deletions came from ECR's lifecycle policy at 03:00 last night.",
        he: "ה-image נעלם. ה-pods הישנים עדיין רצים כי ה-nodes שלהם שמרו אותו ב-cache לפני 9 ימים. CloudTrail מראה שהמחיקות הגיעו מה-lifecycle policy של ECR ב-03:00 בלילה."
      },
      data: `$ aws ecr describe-images --repository-name payments --image-ids imageTag=7e41b9a
An error occurred (ImageNotFoundException): The image with imageId {imageTag:'7e41b9a'} does not exist

$ aws ecr get-lifecycle-policy --repository-name payments --query lifecyclePolicyText --output text | jq '.rules[0]'
{ "rulePriority": 1, "description": "keep last 30 images",
  "selection": { "tagStatus": "any", "countType": "imageCountMoreThan", "countNumber": 30 },
  "action": { "type": "expire" } }

$ aws ecr describe-images --repository-name payments --query 'length(imageDetails)'
30          # CI pushed 46 per-commit images for unreleased branches this week`,
      choices: [
        { label: { en: "Rebuild and push the exact commit 7e41b9a (pinned base digest + lockfiles), tagged 7e41b9a", he: "לבנות מחדש ולדחוף בדיוק את commit 7e41b9a (digest נעול של base + lockfiles), עם tag 7e41b9a" }, next: "s4", score: 15,
          feedback: { en: "Same code that's been in prod for 9 days — no new risk. With registry build cache the rebuild takes ~3 minutes.", he: "אותו קוד שנמצא בפרודקשן כבר 9 ימים — בלי סיכון חדש. עם build cache ב-registry ה-build מחדש לוקח בערך 3 דקות." } },
        { label: { en: "Point the Deployment at the newest image still in ECR", he: "להפנות את ה-Deployment ל-image הכי חדש שעדיין נמצא ב-ECR" }, next: "s4", score: -10,
          feedback: { en: "That's an untested build from an unreleased branch, deployed during peak. It happens to boot, but now you're debugging two problems if anything regresses.", he: "זה build שלא נבדק מ-branch שלא שוחרר, ב-deploy בשעת שיא. במקרה הוא עולה, אבל אם משהו נשבר אתה מדבג עכשיו שתי בעיות." } },
        { label: { en: "Copy the image from an old node's containerd store and push it back to ECR", he: "להעתיק את ה-image מה-store של containerd על node ישן ולדחוף אותו בחזרה ל-ECR" }, next: "s4", score: 8,
          feedback: { en: "Clever and it works (ctr -n k8s.io images export, then push) — it even restores the original digest. It's fiddly under pressure; a reproducible rebuild is the cleaner path. Both get payments back.", he: "מתוחכם וזה עובד (ctr -n k8s.io images export ואז push) — זה אפילו משחזר את ה-digest המקורי. זה מסורבל תחת לחץ; build מחדש שניתן לשחזר הוא הדרך הנקייה יותר. שתי הדרכים מחזירות את payments." } }
      ]
    },
    s4: {
      text: {
        en: "09:24 — the image is back in ECR. The kubelet's back-off retries within a few minutes; payments pods go Ready, p99 drops to 180 ms. fluent-bit is still 429-ing on the new nodes, and logs from 14 nodes are missing. Karpenter will add more nodes at the 12:00 peak.",
        he: "09:24 — ה-image חזר ל-ECR. ה-back-off של ה-kubelet מנסה שוב תוך כמה דקות; ה-pods של payments עוברים ל-Ready, ה-p99 יורד ל-180 ms. fluent-bit עדיין מקבל 429 על ה-nodes החדשים, וחסרים לוגים מ-14 nodes. Karpenter יוסיף עוד nodes בשיא של 12:00."
      },
      data: `$ kubectl get pods -n payments | grep -c Running
30
$ kubectl get ds fluent-bit -n logging
NAME         DESIRED   CURRENT   READY   UP-TO-DATE   AVAILABLE
fluent-bit   24        24        10      24           10
# all nodes egress through 1 NAT gateway => one public IP for Docker Hub`,
      choices: [
        { label: { en: "Create an ECR pull-through cache rule for Docker Hub (with credentials) and point the DaemonSet at it", he: "ליצור חוק pull-through cache ב-ECR ל-Docker Hub (עם credentials) ולהפנות את ה-DaemonSet אליו" }, next: "s5", score: 15,
          feedback: { en: "Structural fix: one authenticated upstream pull, every node then pulls in-region from ECR via its IAM role.", he: "תיקון מבני: pull מאומת אחד מה-upstream, ואז כל node מושך מ-ECR באותו region דרך ה-IAM role שלו." } },
        { label: { en: "Wait for the six-hour rate-limit window to reset", he: "לחכות שחלון ה-rate limit של שש השעות יתאפס" }, next: "s5", score: -5,
          feedback: { en: "The window is six hours, so it may not reset before the 12:00 scale-up. Even if it does, 100 pulls per IP don't last long when new nodes keep arriving behind one NAT gateway.", he: "החלון הוא שש שעות, אז יכול להיות שהוא לא יתאפס לפני ה-scale-up של 12:00. וגם אם כן, 100 pulls לכל IP לא מספיקים להרבה זמן כש-nodes חדשים ממשיכים להגיע מאחורי NAT gateway אחד." } },
        { label: { en: "Set imagePullPolicy: Always on fluent-bit so it keeps retrying", he: "להגדיר imagePullPolicy: Always ל-fluent-bit כדי שימשיך לנסות" }, next: "s5", score: -10,
          feedback: { en: "Always makes it worse: more registry calls on every restart. The kubelet already retries with back-off.", he: "Always מחמיר: יותר פניות ל-registry בכל restart. ה-kubelet כבר מנסה שוב עם back-off." } }
      ]
    },
    s5: {
      text: {
        en: "Everything is green by 09:40. In the postmortem, what's the most important action item to prevent a repeat?",
        he: "הכל ירוק עד 09:40. ב-postmortem, מה ה-action item הכי חשוב כדי שזה לא יחזור?"
      },
      data: `Timeline:
03:00  ECR lifecycle 'keep last 30 images' expires payments:7e41b9a (running in prod)
09:06  Karpenter adds 12 nodes; new pods: NotFound + Docker Hub 429
09:24  image rebuilt & pushed; payments recovered
09:38  fluent-bit via ECR pull-through cache; logs recovered
Impact: 18 min degraded checkout, ~4% errors at peak`,
      choices: [
        { label: { en: "Rewrite retention: never expire release/deployed tags (expire only pr-/untagged by age), preview policies before applying, alert when a running digest isn't in the registry, and route all public images through the pull-through cache", he: "לשכתב את ה-retention: אף פעם לא למחוק tags של release או כאלה שרצים (למחוק רק pr- ו-untagged לפי גיל), לעשות preview ל-policies לפני החלה, להתריע כש-digest שרץ לא נמצא ב-registry, ולנתב את כל ה-images הציבוריים דרך ה-pull-through cache" }, next: "win", score: 20,
          feedback: { en: "This fixes both root causes and adds detection that would have caught it at 03:00 instead of at peak.", he: "זה מתקן את שני שורשי הבעיה ומוסיף זיהוי שהיה תופס את זה ב-03:00 במקום בשעת השיא." } },
        { label: { en: "Disable lifecycle policies entirely", he: "לבטל לגמרי את ה-lifecycle policies" }, next: "lose", score: -10,
          feedback: { en: "Storage grows by terabytes a month and the Docker Hub problem remains. Retention isn't the enemy — a rule that ignores what's running is.", he: "ה-storage גדל בטרה-בייטים בחודש ובעיית Docker Hub נשארת. retention הוא לא האויב — חוק שמתעלם ממה שרץ הוא האויב." } },
        { label: { en: "Pre-pull all images onto nodes with a DaemonSet", he: "לעשות pre-pull לכל ה-images על ה-nodes עם DaemonSet" }, next: "lose", score: -5,
          feedback: { en: "Pre-pulling speeds up starts, but a deleted image can't be pre-pulled either. It doesn't address the cause.", he: "Pre-pull מאיץ עליות, אבל גם image שנמחק אי אפשר למשוך מראש. זה לא מטפל בסיבה." } }
      ]
    },
    win: {
      text: {
        en: "Resolved in 18 minutes with a clean, reproducible rebuild, and the platform is now protected: deployed tags are never expired, public images come through a pull-through cache, and an alert compares running digests to the registry. You treated ImagePullBackOff as a symptom and read the cause.",
        he: "נפתר תוך 18 דקות עם build מחדש נקי שניתן לשחזר, והפלטפורמה מוגנת עכשיו: tags שרצים אף פעם לא נמחקים, images ציבוריים מגיעים דרך pull-through cache, והתראה משווה digests שרצים מול ה-registry. התייחסת ל-ImagePullBackOff כסימפטום וקראת את הסיבה."
      },
      end: "win"
    },
    lose: {
      text: {
        en: "The outage stretched or will recur: either you churned nodes that fail the same way, or the postmortem didn't fix the rule that deleted a running image. ImagePullBackOff always has a specific reason in the events — not found, unauthorized, 429, platform or network — and each has a specific fix.",
        he: "התקלה התארכה או שהיא תחזור: או שמחזרת nodes שנכשלים באותה דרך, או שה-postmortem לא תיקן את החוק שמחק image שרץ. ל-ImagePullBackOff תמיד יש סיבה ספציפית ב-events — not found, unauthorized, 429, פלטפורמה או רשת — ולכל אחת יש תיקון ספציפי."
      },
      end: "lose"
    }
  },
  lessons: ["container-registries", "container-builds-buildkit", "k8s-debugging", "container-runtimes-oci"]
});
