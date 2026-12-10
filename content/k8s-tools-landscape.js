window.INFRA = window.INFRA || { lessons: [], glossary: [], scenarios: [] };

INFRA.lessons.push({
  id: "k8s-tools-landscape",
  track: "kubernetes",
  order: 141,
  icon: "🧰",
  level: 2,
  minutes: 18,
  title: {
    en: "The Kubernetes Platform Toolbox: Each Category, the Alternatives, and What Replaced What",
    he: "ארגז הכלים של פלטפורמת Kubernetes: כל קטגוריה, החלופות, ומה החליף את מה"
  },
  tldr: {
    en: "A platform is about a dozen jobs (package, deliver, promote, scale Pods, scale nodes, route traffic, enforce policy, deliver secrets, issue certs, back up, count cost, isolate tenants). Pick one tool per job, know which one is fading (ingress-nginx, PodSecurityPolicy, node groups), and make sure no two controllers own the same field.",
    he: "פלטפורמה היא בערך תריסר תפקידים: לארוז, לעשות deploy, לקדם בין סביבות, להגדיל Pods, להגדיל nodes, לנתב traffic, לאכוף policy, להביא secrets, להנפיק תעודות, לגבות, לספור עלויות ולבודד tenants. בחר כלי אחד לכל תפקיד, תדע מה בדרך החוצה (ingress-nginx, PodSecurityPolicy, node groups), ותוודא ששני controller-ים לא שולטים באותו שדה."
  },
  analogy: {
    en: "Building a platform is like fitting out a professional kitchen. You need one oven, one dishwasher, one fridge, one fire-suppression system. Buying two ovens that both think they control the temperature does not make dinner faster, it burns it. And when the oven's manufacturer stops making spare parts (ingress-nginx), the oven still works tonight, but you plan the replacement before it breaks during a Friday rush.",
    he: "לבנות פלטפורמה זה כמו לצייד מטבח של מסעדה. צריך תנור אחד, מדיח אחד, מקרר אחד, מערכת כיבוי אחת. שני תנורים ששניהם חושבים שהם שולטים בטמפרטורה לא יגרמו לארוחה לצאת מהר יותר, הם ישרפו אותה. וכשהיצרן של התנור מפסיק לייצר חלקי חילוף (ingress-nginx), התנור עדיין עובד הערב, אבל אתה מתכנן החלפה לפני שהוא נשבר באמצע עומס של שישי בערב."
  },
  sections: [
    {
      h: { en: "What replaced what (late 2026)", he: "מה החליף את מה (סוף 2026)" },
      body: {
        en: `<p>Most "which tool?" debates are really "which generation?". These are the shifts that matter when you inherit a cluster:</p>
<table>
<tr><th>Old</th><th>Now</th><th>When</th></tr>
<tr><td>PodSecurityPolicy</td><td>Pod Security Admission (+ Kyverno/VAP)</td><td>PSP removed in 1.25</td></tr>
<tr><td>Ingress API + ingress-nginx</td><td>Gateway API + a maintained controller</td><td>ingress-nginx maintenance ended March 2026</td></tr>
<tr><td>Admission webhooks for simple rules</td><td>ValidatingAdmissionPolicy / MutatingAdmissionPolicy (CEL, in the API server)</td><td>GA in 1.30 / 1.36</td></tr>
<tr><td>Cluster Autoscaler + many node groups</td><td>Karpenter, AKS NAP, EKS Auto Mode, GKE Autopilot</td><td>Karpenter v1 API 2024</td></tr>
<tr><td>VPA resize = evict + restart</td><td>In-place Pod resize</td><td>GA in 1.35</td></tr>
<tr><td>Mesh = a sidecar per Pod</td><td>Istio ambient / Cilium (no sidecars)</td><td>Ambient GA in Istio 1.24</td></tr>
<tr><td>Cloud keys stored in Secrets</td><td>Workload identity (EKS Pod Identity/IRSA, AKS/GKE Workload Identity)</td><td>Default on all three clouds</td></tr>
</table>
<p>This lesson is a map. Each row in the tables below points to the deep lesson. Observability tools have their own map in <a href="#/lesson/obs-landscape">the observability landscape</a>, and scheduling knobs (taints, affinity) live in <a href="#/lesson/k8s-taints-deep">taints and tolerations in depth</a>.</p>`,
        he: `<p>רוב הוויכוחים על "איזה כלי?" הם בעצם ויכוחים על "איזה דור?". אלה המעברים שחשוב להכיר כשאתה יורש cluster:</p>
<table>
<tr><th>ישן</th><th>היום</th><th>מתי</th></tr>
<tr><td>PodSecurityPolicy</td><td>Pod Security Admission (ובנוסף Kyverno או VAP)</td><td>PSP הוסר בגרסה 1.25</td></tr>
<tr><td>Ingress API עם ingress-nginx</td><td>Gateway API עם controller שמתוחזק</td><td>התחזוקה של ingress-nginx הסתיימה במרץ 2026</td></tr>
<tr><td>Admission webhooks לחוקים פשוטים</td><td>ValidatingAdmissionPolicy ו-MutatingAdmissionPolicy (CEL בתוך ה-API server)</td><td>GA בגרסאות 1.30 ו-1.36</td></tr>
<tr><td>Cluster Autoscaler והרבה node groups</td><td>Karpenter, AKS NAP, EKS Auto Mode, GKE Autopilot</td><td>Karpenter API v1 ב-2024</td></tr>
<tr><td>שינוי גודל ב-VPA = eviction ו-restart</td><td>In-place Pod resize</td><td>GA בגרסה 1.35</td></tr>
<tr><td>Mesh = sidecar לכל Pod</td><td>Istio ambient או Cilium, בלי sidecars</td><td>Ambient הגיע ל-GA ב-Istio 1.24</td></tr>
<tr><td>מפתחות ענן ששמורים ב-Secrets</td><td>Workload identity (EKS Pod Identity או IRSA, Workload Identity ב-AKS וב-GKE)</td><td>ברירת המחדל בשלושת העננים</td></tr>
</table>
<p>השיעור הזה הוא מפה. כל שורה בטבלאות שבהמשך מפנה לשיעור המעמיק. לכלי observability יש מפה משלהם ב-<a href="#/lesson/obs-landscape">מפת ה-observability</a>, והכלים של scheduling (taints, affinity) נמצאים ב-<a href="#/lesson/k8s-taints-deep">taints ו-tolerations לעומק</a>.</p>`
      }
    },
    {
      h: { en: "Ship: packaging, GitOps, promotion, progressive delivery", he: "לשלוח: packaging, GitOps, קידום בין סביבות ו-progressive delivery" },
      body: {
        en: `<p><strong>Packaging &amp; config</strong> (deep dive: <a href="#/lesson/k8s-helm-deep">Helm in depth</a>)</p>
<table>
<tr><th>Tool</th><th>Model</th><th>Strength</th><th>Pick it when</th></tr>
<tr><td>Helm</td><td>Templates + values, versioned charts</td><td>Every vendor ships a chart</td><td>Third-party software; reusable app charts</td></tr>
<tr><td>Kustomize</td><td>Plain YAML + overlays (built into kubectl)</td><td>No templating language</td><td>Your own apps with dev/stage/prod diffs</td></tr>
<tr><td>cdk8s / Timoni</td><td>Real code (TS, Python, Go) / CUE</td><td>Types, loops, validation</td><td>Large, logic-heavy config; team likes code</td></tr>
</table>
<p><strong>GitOps &amp; promotion</strong> (<a href="#/lesson/k8s-argocd">Argo CD</a>, <a href="#/lesson/k8s-helm-gitops">Helm + GitOps</a>, <a href="#/lesson/k8s-gitops-at-scale">GitOps at scale</a>)</p>
<table>
<tr><th>Tool</th><th>Model</th><th>Strength</th><th>Pick it when</th></tr>
<tr><td>Argo CD</td><td>Application CRD, UI, ApplicationSets</td><td>Visibility for devs, hub-and-spoke</td><td>Teams want a UI; central fleet control</td></tr>
<tr><td>Flux</td><td>Toolkit of controllers, CLI-first</td><td>Composable, native SOPS decryption</td><td>Per-cluster autonomy, no UI needed</td></tr>
<tr><td>Kargo</td><td>Warehouse → Freight → Stages</td><td>Promotes versions dev → prod via Git</td><td>You script "bump tag in prod" by hand today</td></tr>
<tr><td>Sveltos / Rancher Fleet</td><td>Label-selected cluster profiles</td><td>Add-ons across hundreds of clusters</td><td>Fleet-wide add-ons, not app delivery</td></tr>
</table>
<p>Argo CD and Flux are both CNCF graduated; neither is "the old one". Kargo does not replace them: it decides <em>what version</em> each stage should run and writes it to Git, then Argo CD syncs it.</p>
<p><strong>Progressive delivery</strong> (<a href="#/lesson/k8s-argo-rollouts">Argo Rollouts</a>)</p>
<table>
<tr><th>Tool</th><th>Model</th><th>Strength</th><th>Pick it when</th></tr>
<tr><td>Argo Rollouts</td><td>Rollout CRD replaces Deployment</td><td>Canary/blue-green + AnalysisTemplates</td><td>You run Argo CD; want rich analysis</td></tr>
<tr><td>Flagger</td><td>Wraps an existing Deployment (primary + canary)</td><td>No manifest rewrite</td><td>You run Flux, a mesh or Gateway API</td></tr>
</table>`,
        he: `<p><strong>Packaging וקונפיגורציה</strong> (לעומק: <a href="#/lesson/k8s-helm-deep">Helm לעומק</a>)</p>
<table>
<tr><th>כלי</th><th>מודל</th><th>חוזקה</th><th>מתי לבחור</th></tr>
<tr><td>Helm</td><td>תבניות ו-values, charts עם גרסאות</td><td>כל vendor מספק chart</td><td>תוכנה של צד שלישי, charts לשימוש חוזר</td></tr>
<tr><td>Kustomize</td><td>YAML רגיל עם overlays, מובנה ב-kubectl</td><td>אין שפת תבניות</td><td>האפליקציות שלך עם הבדלים בין dev, stage ו-prod</td></tr>
<tr><td>cdk8s או Timoni</td><td>קוד אמיתי (TS, Python, Go) או CUE</td><td>טיפוסים, לולאות, ולידציה</td><td>קונפיגורציה גדולה עם הרבה לוגיקה</td></tr>
</table>
<p><strong>GitOps וקידום בין סביבות</strong> (<a href="#/lesson/k8s-argocd">Argo CD</a>, <a href="#/lesson/k8s-helm-gitops">Helm עם GitOps</a>, <a href="#/lesson/k8s-gitops-at-scale">GitOps בקנה מידה</a>)</p>
<table>
<tr><th>כלי</th><th>מודל</th><th>חוזקה</th><th>מתי לבחור</th></tr>
<tr><td>Argo CD</td><td>Application CRD, UI, ApplicationSets</td><td>שקיפות למפתחים, hub-and-spoke</td><td>הצוותים רוצים UI, שליטה מרכזית ב-fleet</td></tr>
<tr><td>Flux</td><td>ערכת controller-ים, קודם כל CLI</td><td>מודולרי, פענוח SOPS מובנה</td><td>כל cluster עצמאי, אין צורך ב-UI</td></tr>
<tr><td>Kargo</td><td>Warehouse ← Freight ← Stages</td><td>מקדם גרסאות מ-dev ל-prod דרך Git</td><td>היום אתה מעדכן tag ב-prod בסקריפט ידני</td></tr>
<tr><td>Sveltos או Rancher Fleet</td><td>פרופילים שנבחרים לפי labels של cluster</td><td>Add-ons על מאות cluster-ים</td><td>Add-ons לכל ה-fleet, לא deploy של אפליקציות</td></tr>
</table>
<p>גם Argo CD וגם Flux הם פרויקטים graduated ב-CNCF, ואף אחד מהם הוא לא "הישן". Kargo לא מחליף אותם: הוא מחליט <em>איזו גרסה</em> כל stage צריך להריץ וכותב את זה ל-Git, ואז Argo CD עושה sync.</p>
<p><strong>Progressive delivery</strong> (<a href="#/lesson/k8s-argo-rollouts">Argo Rollouts</a>)</p>
<table>
<tr><th>כלי</th><th>מודל</th><th>חוזקה</th><th>מתי לבחור</th></tr>
<tr><td>Argo Rollouts</td><td>Rollout CRD במקום Deployment</td><td>Canary ו-blue-green עם AnalysisTemplates</td><td>אתה כבר על Argo CD ורוצה ניתוח עשיר</td></tr>
<tr><td>Flagger</td><td>עוטף Deployment קיים (primary ו-canary)</td><td>בלי לשכתב manifests</td><td>אתה על Flux, mesh או Gateway API</td></tr>
</table>`
      }
    },
    {
      h: { en: "Scale: Pods and nodes", he: "לגדול: Pods ו-nodes" },
      body: {
        en: `<p><strong>Pod autoscaling</strong> (<a href="#/lesson/k8s-autoscaling">autoscaling basics</a>, <a href="#/lesson/k8s-hpa-deep">HPA in depth</a>, <a href="#/lesson/k8s-keda">KEDA</a>)</p>
<table>
<tr><th>Tool</th><th>Model</th><th>Strength</th><th>Pick it when</th></tr>
<tr><td>HPA</td><td>Built-in; more replicas on CPU/memory/custom metrics</td><td>Zero install, well understood</td><td>Stateless HTTP with a CPU signal</td></tr>
<tr><td>VPA</td><td>Add-on; changes requests per Pod</td><td>Right-sizing; in-place resize (GA in 1.35)</td><td>Singletons, or "Off" mode for recommendations</td></tr>
<tr><td>KEDA</td><td>ScaledObject that drives an HPA; 0 ↔ N</td><td>60+ event sources (queues, Kafka lag, cron)</td><td>Workers on queues; scale to zero</td></tr>
<tr><td>Knative Serving</td><td>Request-driven revisions</td><td>HTTP scale to zero, buffers the first request</td><td>Spiky HTTP APIs, serverless on your cluster</td></tr>
</table>
<p>VPA's <code>InPlaceOrRecreate</code> mode uses in-place resize, but it still evicts when the node has no room. KEDA creates and owns an HPA: never add your own HPA on the same Deployment.</p>
<p><strong>Node autoscaling</strong> (<a href="#/lesson/k8s-node-autoprovisioning">node autoprovisioning</a>)</p>
<table>
<tr><th>Tool</th><th>Model</th><th>Strength</th><th>Pick it when</th></tr>
<tr><td>Cluster Autoscaler</td><td>Resizes predefined node groups</td><td>Works everywhere, predictable</td><td>On-prem, Cluster API, fixed approved SKUs</td></tr>
<tr><td>Karpenter</td><td>Buys the right instance per Pending batch</td><td>~1 min nodes, consolidation, spot mix</td><td>EKS you run yourself; AWS provider is GA</td></tr>
<tr><td>AKS NAP</td><td>Managed Karpenter (Azure provider)</td><td>No Karpenter to operate</td><td>AKS; on by default in AKS Automatic</td></tr>
<tr><td>EKS Auto Mode / GKE Autopilot</td><td>The cloud runs nodes and core add-ons</td><td>Least node toil</td><td>Small team, standard workloads</td></tr>
</table>
<p>GKE Standard also has its own node auto-provisioning on top of Cluster Autoscaler, which creates node pools for you.</p>`,
        he: `<p><strong>Autoscaling של Pods</strong> (<a href="#/lesson/k8s-autoscaling">יסודות autoscaling</a>, <a href="#/lesson/k8s-hpa-deep">HPA לעומק</a>, <a href="#/lesson/k8s-keda">KEDA</a>)</p>
<table>
<tr><th>כלי</th><th>מודל</th><th>חוזקה</th><th>מתי לבחור</th></tr>
<tr><td>HPA</td><td>מובנה, מוסיף replicas לפי CPU, זיכרון או metrics מותאמים</td><td>בלי התקנה, מוכר לכולם</td><td>שירות HTTP stateless עם סיגנל CPU</td></tr>
<tr><td>VPA</td><td>Add-on שמשנה את ה-requests של כל Pod</td><td>Right-sizing, ו-in-place resize שהגיע ל-GA בגרסה 1.35</td><td>Singletons, או מצב Off רק בשביל המלצות</td></tr>
<tr><td>KEDA</td><td>ScaledObject שמפעיל HPA, מאפס ועד N</td><td>יותר מ-60 מקורות אירועים (תורים, Kafka lag, cron)</td><td>Workers על תורים, scale to zero</td></tr>
<tr><td>Knative Serving</td><td>Revisions שמונעים מבקשות</td><td>Scale to zero ל-HTTP, מחזיק את הבקשה הראשונה בתור</td><td>APIs עם עומס קופצני, serverless על ה-cluster שלך</td></tr>
</table>
<p>מצב <code>InPlaceOrRecreate</code> של VPA משתמש ב-in-place resize, אבל עדיין עושה eviction כשאין מקום על ה-node. KEDA יוצר HPA ומנהל אותו, אז לעולם אל תוסיף HPA משלך על אותו Deployment.</p>
<p><strong>Autoscaling של nodes</strong> (<a href="#/lesson/k8s-node-autoprovisioning">Node autoprovisioning</a>)</p>
<table>
<tr><th>כלי</th><th>מודל</th><th>חוזקה</th><th>מתי לבחור</th></tr>
<tr><td>Cluster Autoscaler</td><td>משנה גודל של node groups מוגדרים מראש</td><td>עובד בכל מקום, צפוי</td><td>On-prem, Cluster API, רשימת SKUs מאושרת</td></tr>
<tr><td>Karpenter</td><td>קונה את ה-instance המתאים לכל batch של Pods ב-Pending</td><td>Node תוך דקה בערך, consolidation, שילוב spot</td><td>EKS שאתה מתפעל בעצמך, ה-provider של AWS ב-GA</td></tr>
<tr><td>AKS NAP</td><td>Karpenter מנוהל (ה-provider של Azure)</td><td>אין Karpenter לתפעל</td><td>AKS, מופעל כברירת מחדל ב-AKS Automatic</td></tr>
<tr><td>EKS Auto Mode או GKE Autopilot</td><td>הענן מריץ את ה-nodes ואת ה-add-ons המרכזיים</td><td>הכי מעט עבודה על nodes</td><td>צוות קטן, workloads סטנדרטיים</td></tr>
</table>
<p>ל-GKE Standard יש גם node auto-provisioning משלו מעל Cluster Autoscaler, שיוצר בשבילך node pools.</p>`
      }
    },
    {
      h: { en: "Steer: Ingress, Gateway API and service mesh", he: "לנתב: Ingress, Gateway API ו-service mesh" },
      body: {
        en: `<p><strong>ingress-nginx is retired.</strong> SIG Network and the Security Response Committee announced in November 2025 that the community <code>kubernetes/ingress-nginx</code> controller gets best-effort maintenance until March 2026 and then no releases, no bug fixes and no security patches. Existing installs keep running and the artifacts stay downloadable, but every new CVE stays open. The <em>Ingress API</em> itself is not removed; it is frozen, and new features go to Gateway API. F5's NGINX Ingress Controller is a different project and is not part of this retirement.</p>
<p><strong>Gateway API</strong> (GA since v1.0 in October 2023) splits the job by role: the platform team owns <code>GatewayClass</code> and <code>Gateway</code> (listeners, TLS), app teams own <code>HTTPRoute</code>. Header matching, traffic splitting and cross-namespace rules are in the spec instead of controller-specific annotations. Deep dive: <a href="#/lesson/k8s-ingress-certs-dns">Ingress, certificates and DNS</a>.</p>
<pre>apiVersion: gateway.networking.k8s.io/v1
kind: HTTPRoute
metadata: { name: checkout, namespace: shop }
spec:
  parentRefs: [ { name: public, namespace: infra } ]
  rules:
    - backendRefs:
        - { name: checkout-v1, port: 80, weight: 90 }
        - { name: checkout-v2, port: 80, weight: 10 }   # canary without annotations</pre>
<table>
<tr><th>Controller</th><th>Model</th><th>Strength</th><th>Pick it when</th></tr>
<tr><td>Envoy Gateway</td><td>Envoy, Gateway API-native</td><td>Vendor-neutral, rich policies</td><td>Default choice for a new edge</td></tr>
<tr><td>Cilium</td><td>Gateway API inside the CNI (eBPF + Envoy)</td><td>One less component</td><td>Cilium is already your CNI</td></tr>
<tr><td>Istio</td><td>Gateway API for edge and mesh</td><td>Same config north-south and east-west</td><td>You run or plan Istio</td></tr>
<tr><td>Traefik / NGINX Gateway Fabric</td><td>Proxy-specific controllers</td><td>Familiar to NGINX/Traefik shops</td><td>Team knows that proxy well</td></tr>
<tr><td>Cloud controllers</td><td>AWS LB Controller, Azure App Gateway for Containers, GKE Gateway</td><td>Managed data plane</td><td>You want the LB outside the cluster</td></tr>
</table>
<p><strong>Service mesh</strong> (<a href="#/lesson/istio-in-production">Istio in production</a>, <a href="#/lesson/staff-service-mesh">mesh trade-offs</a>, <a href="#/lesson/staff-ebpf-cilium">eBPF and Cilium</a>): Istio sidecar mode puts Envoy in every Pod; Istio <em>ambient</em> uses a per-node <code>ztunnel</code> for mTLS and optional waypoint proxies for L7. Linkerd uses a small Rust sidecar and is the simplest to run, but since 2.15 open-source releases are edge-only and stable builds come from vendors. Cilium mesh does mTLS and L7 without sidecars. Add a mesh only for a real need: mTLS everywhere, L7 policy, or multi-cluster traffic (<a href="#/lesson/k8s-multi-cluster">multi-cluster</a>).</p>`,
        he: `<p><strong>ingress-nginx פרש.</strong> SIG Network וה-Security Response Committee הודיעו בנובמבר 2025 שה-controller הקהילתי <code>kubernetes/ingress-nginx</code> מקבל תחזוקה של best-effort עד מרץ 2026, ומאז אין releases, אין תיקוני באגים ואין security patches. התקנות קיימות ממשיכות לרוץ וה-artifacts עדיין זמינים להורדה, אבל כל CVE חדש נשאר פתוח. ה-<em>Ingress API</em> עצמו לא הוסר: הוא מוקפא, ופיצ'רים חדשים נכנסים ל-Gateway API. ה-NGINX Ingress Controller של F5 הוא פרויקט אחר, והפרישה לא חלה עליו.</p>
<p><strong>Gateway API</strong> (ב-GA מאז v1.0 באוקטובר 2023) מחלק את העבודה לפי תפקיד: צוות הפלטפורמה מחזיק את <code>GatewayClass</code> ואת <code>Gateway</code> (listeners ו-TLS), וצוותי האפליקציה מחזיקים את <code>HTTPRoute</code>. התאמה לפי headers, פיצול traffic וחוקים בין namespaces נמצאים ב-spec עצמו ולא ב-annotations של controller מסוים. לעומק: <a href="#/lesson/k8s-ingress-certs-dns">Ingress, תעודות ו-DNS</a>.</p>
<pre>apiVersion: gateway.networking.k8s.io/v1
kind: HTTPRoute
metadata: { name: checkout, namespace: shop }
spec:
  parentRefs: [ { name: public, namespace: infra } ]
  rules:
    - backendRefs:
        - { name: checkout-v1, port: 80, weight: 90 }
        - { name: checkout-v2, port: 80, weight: 10 }   # canary without annotations</pre>
<table>
<tr><th>Controller</th><th>מודל</th><th>חוזקה</th><th>מתי לבחור</th></tr>
<tr><td>Envoy Gateway</td><td>Envoy, בנוי מהיסוד ל-Gateway API</td><td>ניטרלי ל-vendor, policies עשירים</td><td>ברירת מחדל ל-edge חדש</td></tr>
<tr><td>Cilium</td><td>Gateway API בתוך ה-CNI (eBPF ו-Envoy)</td><td>רכיב אחד פחות</td><td>Cilium כבר ה-CNI שלך</td></tr>
<tr><td>Istio</td><td>Gateway API ל-edge ול-mesh</td><td>אותה קונפיגורציה ל-north-south ול-east-west</td><td>אתה מריץ Istio או מתכנן</td></tr>
<tr><td>Traefik או NGINX Gateway Fabric</td><td>Controllers של proxy מסוים</td><td>מוכר לצוותים שעובדים עם NGINX או Traefik</td><td>הצוות מכיר טוב את ה-proxy הזה</td></tr>
<tr><td>Controllers של הענן</td><td>AWS LB Controller, Application Gateway for Containers, GKE Gateway</td><td>Data plane מנוהל</td><td>אתה רוצה את ה-LB מחוץ ל-cluster</td></tr>
</table>
<p><strong>Service mesh</strong> (<a href="#/lesson/istio-in-production">Istio ב-production</a>, <a href="#/lesson/staff-service-mesh">שיקולי mesh</a>, <a href="#/lesson/staff-ebpf-cilium">eBPF ו-Cilium</a>): במצב sidecar של Istio יש Envoy בכל Pod. במצב <em>ambient</em> יש <code>ztunnel</code> אחד לכל node בשביל mTLS, ו-waypoint proxies אופציונליים בשביל L7. Linkerd משתמש ב-sidecar קטן שכתוב ב-Rust והוא הכי פשוט לתפעול, אבל מאז גרסה 2.15 ה-releases בקוד פתוח הם edge בלבד, ו-builds יציבים מגיעים מ-vendors. ה-mesh של Cilium עושה mTLS ו-L7 בלי sidecars. הוסף mesh רק כשיש צורך אמיתי: mTLS בכל מקום, policy ברמת L7, או traffic בין cluster-ים (<a href="#/lesson/k8s-multi-cluster">Multi-cluster</a>).</p>`
      }
    },
    {
      h: { en: "Guard: policy, secrets, certificates and DNS", he: "לשמור: policy, secrets, תעודות ו-DNS" },
      body: {
        en: `<p><strong>Policy &amp; admission</strong> (<a href="#/lesson/k8s-security-policy">security policy</a>)</p>
<table>
<tr><th>Tool</th><th>Model</th><th>Strength</th><th>Pick it when</th></tr>
<tr><td>Pod Security Admission</td><td>Built-in; namespace labels (privileged/baseline/restricted)</td><td>Zero install</td><td>Always, as the floor</td></tr>
<tr><td>ValidatingAdmissionPolicy</td><td>Built-in CEL rules (GA 1.30)</td><td>No webhook to go down</td><td>Simple deny rules</td></tr>
<tr><td>MutatingAdmissionPolicy</td><td>Built-in CEL mutations (GA 1.36)</td><td>No webhook for defaults</td><td>Simple defaults/labels on 1.36+</td></tr>
<tr><td>Kyverno</td><td>Policies as YAML; validate, mutate, generate, verify images</td><td>Readable, reports, image signatures</td><td>Most platform teams</td></tr>
<tr><td>OPA Gatekeeper</td><td>Rego constraint templates</td><td>Same language as OPA elsewhere</td><td>You already write Rego</td></tr>
</table>
<p><strong>Secrets</strong> (<a href="#/lesson/cloud-secrets-management">cloud secrets management</a>, <a href="#/lesson/staff-zero-trust-secrets">zero-trust secrets</a>)</p>
<table>
<tr><th>Tool</th><th>Model</th><th>Strength</th><th>Pick it when</th></tr>
<tr><td>External Secrets Operator</td><td>Syncs from a vault into a K8s Secret</td><td>Apps read normal Secrets</td><td>Source of truth is Secrets Manager, Key Vault or Vault</td></tr>
<tr><td>Secrets Store CSI Driver</td><td>Mounts secrets as files at Pod start</td><td>Can skip etcd entirely</td><td>Security wants no Secret objects</td></tr>
<tr><td>Sealed Secrets</td><td>Encrypt with the controller's key, commit to Git</td><td>No external vault</td><td>Small setup, no cloud vault</td></tr>
<tr><td>SOPS</td><td>Encrypt values in files with KMS/age</td><td>Flux decrypts natively</td><td>Flux shops; secrets live in Git</td></tr>
</table>
<p>Best secret is no secret: for calls to cloud APIs use <strong>workload identity</strong> (EKS Pod Identity or IRSA, AKS Workload Identity, GKE Workload Identity) so the Pod gets short-lived tokens and nothing to leak.</p>
<p><strong>Certificates &amp; DNS:</strong> <code>cert-manager</code> issues and renews TLS certificates (ACME/Let's Encrypt, private CAs, cloud CAs) from <code>Certificate</code> objects or Gateway/Ingress annotations; <code>ExternalDNS</code> creates Route 53 / Azure DNS / Cloudflare records from Services, Ingresses and Gateway API routes. They are the default pair; there is no serious rival inside the cluster. See <a href="#/lesson/k8s-ingress-certs-dns">Ingress, certificates and DNS</a>.</p>`,
        he: `<p><strong>Policy ו-admission</strong> (<a href="#/lesson/k8s-security-policy">Security policy</a>)</p>
<table>
<tr><th>כלי</th><th>מודל</th><th>חוזקה</th><th>מתי לבחור</th></tr>
<tr><td>Pod Security Admission</td><td>מובנה, labels על namespace (privileged, baseline, restricted)</td><td>בלי התקנה</td><td>תמיד, בתור רצפה</td></tr>
<tr><td>ValidatingAdmissionPolicy</td><td>חוקי CEL מובנים (GA בגרסה 1.30)</td><td>אין webhook שיכול ליפול</td><td>חוקי חסימה פשוטים</td></tr>
<tr><td>MutatingAdmissionPolicy</td><td>שינויים ב-CEL, מובנה (GA בגרסה 1.36)</td><td>ברירות מחדל בלי webhook</td><td>ברירות מחדל ו-labels פשוטים מגרסה 1.36</td></tr>
<tr><td>Kyverno</td><td>Policies ב-YAML: validate, mutate, generate, אימות images</td><td>קריא, דוחות, חתימות images</td><td>רוב צוותי הפלטפורמה</td></tr>
<tr><td>OPA Gatekeeper</td><td>Constraint templates ב-Rego</td><td>אותה שפה כמו OPA במקומות אחרים</td><td>אתה כבר כותב Rego</td></tr>
</table>
<p><strong>Secrets</strong> (<a href="#/lesson/cloud-secrets-management">ניהול secrets בענן</a>, <a href="#/lesson/staff-zero-trust-secrets">Secrets ב-zero trust</a>)</p>
<table>
<tr><th>כלי</th><th>מודל</th><th>חוזקה</th><th>מתי לבחור</th></tr>
<tr><td>External Secrets Operator</td><td>מסנכרן מ-vault לתוך Secret של Kubernetes</td><td>האפליקציה קוראת Secret רגיל</td><td>מקור האמת הוא Secrets Manager, Key Vault או Vault</td></tr>
<tr><td>Secrets Store CSI Driver</td><td>מרכיב secrets כקבצים כשה-Pod עולה</td><td>אפשר לא לגעת ב-etcd בכלל</td><td>האבטחה לא רוצה אובייקטי Secret</td></tr>
<tr><td>Sealed Secrets</td><td>מצפין עם המפתח של ה-controller ושומר ב-Git</td><td>בלי vault חיצוני</td><td>הקמה קטנה בלי vault בענן</td></tr>
<tr><td>SOPS</td><td>מצפין ערכים בקבצים עם KMS או age</td><td>Flux מפענח אותו באופן מובנה</td><td>צוותים על Flux, secrets שחיים ב-Git</td></tr>
</table>
<p>ה-secret הכי טוב הוא זה שלא קיים: לקריאות ל-API של הענן השתמש ב-<strong>workload identity</strong> (EKS Pod Identity או IRSA, Workload Identity ב-AKS וב-GKE). ה-Pod מקבל tokens קצרי חיים, ואין מה שידלוף.</p>
<p><strong>תעודות ו-DNS:</strong> <code>cert-manager</code> מנפיק ומחדש תעודות TLS (ACME ו-Let's Encrypt, CA פרטי, CA של הענן) מתוך אובייקטי <code>Certificate</code> או annotations על Gateway ו-Ingress. <code>ExternalDNS</code> יוצר רשומות ב-Route 53, ב-Azure DNS או ב-Cloudflare מתוך Services, Ingresses ו-routes של Gateway API. הם הזוג הסטנדרטי, ואין להם מתחרה רציני בתוך ה-cluster. ראה <a href="#/lesson/k8s-ingress-certs-dns">Ingress, תעודות ו-DNS</a>.</p>`
      }
    },
    {
      h: { en: "Keep: backup, cost, local clusters and multi-tenancy", he: "לשמר: גיבוי, עלויות, cluster-ים מקומיים ו-multi-tenancy" },
      body: {
        en: `<table>
<tr><th>Tool</th><th>Model</th><th>Strength</th><th>Pick it when</th></tr>
<tr><td>Velero</td><td>API objects to object storage + volume snapshots or Kopia file copy</td><td>Any cloud, migrations; CNCF Sandbox since 2026</td><td>Multi-cloud, or you want one tool</td></tr>
<tr><td>AWS Backup for EKS / Azure Backup for AKS / Backup for GKE</td><td>Managed cluster state + volumes</td><td>Vaults, retention, cross-account copies</td><td>Single cloud, compliance asks for central backup</td></tr>
<tr><td>OpenCost</td><td>Open-source cost allocation per namespace/label</td><td>Free, CNCF; behind the AKS cost analysis add-on</td><td>Showback per team</td></tr>
<tr><td>Kubecost</td><td>Commercial product built on OpenCost (IBM since 2024)</td><td>Multi-cluster views, savings advice</td><td>Many clusters, FinOps team</td></tr>
</table>
<p>With GitOps, most of the cluster is already in Git: the backup that matters is the <em>data</em> (PVs, databases) plus whatever is not in Git. Deep dives: <a href="#/lesson/pr-backups-strategy">backup strategy</a>, <a href="#/lesson/k8s-cost">Kubernetes cost</a>.</p>
<table>
<tr><th>Tool</th><th>Model</th><th>Strength</th><th>Pick it when</th></tr>
<tr><td>kind</td><td>Nodes as Docker containers</td><td>Seconds to start; what K8s CI uses</td><td>CI tests, multi-node on a laptop</td></tr>
<tr><td>k3d</td><td>k3s in Docker</td><td>Very light, built-in LB</td><td>Fast local dev loops</td></tr>
<tr><td>minikube</td><td>VM or container driver + add-ons</td><td>Closest to a "real" node</td><td>Learning, add-on demos</td></tr>
<tr><td>vCluster</td><td>A virtual control plane inside a namespace</td><td>Tenants get their own API server and CRDs</td><td>Per-team or per-PR clusters without new nodes</td></tr>
<tr><td>Capsule</td><td>Tenant CRD that groups namespaces</td><td>Self-service namespaces with quotas/policies</td><td>Many teams, one shared cluster</td></tr>
</table>
<p>Choosing between namespace, vCluster and a dedicated cluster per tenant: <a href="#/lesson/pr-multi-tenancy">multi-tenancy</a>.</p>`,
        he: `<table>
<tr><th>כלי</th><th>מודל</th><th>חוזקה</th><th>מתי לבחור</th></tr>
<tr><td>Velero</td><td>אובייקטי API ל-object storage, ובנוסף snapshots של volumes או העתקת קבצים עם Kopia</td><td>כל ענן, מיגרציות, ב-CNCF Sandbox מאז 2026</td><td>Multi-cloud, או כלי אחד לכל הסביבות</td></tr>
<tr><td>AWS Backup for EKS, Azure Backup for AKS, Backup for GKE</td><td>מצב ה-cluster וה-volumes, מנוהל</td><td>Vaults, retention, העתקה בין חשבונות</td><td>ענן אחד, ו-compliance דורש גיבוי מרכזי</td></tr>
<tr><td>OpenCost</td><td>הקצאת עלויות בקוד פתוח לפי namespace או label</td><td>חינם, CNCF, מנוע ה-add-on של AKS cost analysis</td><td>Showback לכל צוות</td></tr>
<tr><td>Kubecost</td><td>מוצר מסחרי שבנוי על OpenCost (של IBM מאז 2024)</td><td>תצוגה של הרבה cluster-ים, המלצות חיסכון</td><td>הרבה cluster-ים, צוות FinOps</td></tr>
</table>
<p>עם GitOps רוב ה-cluster כבר נמצא ב-Git, אז הגיבוי שבאמת חשוב הוא של ה-<em>data</em> (PVs, מסדי נתונים) ושל מה שלא נמצא ב-Git. לעומק: <a href="#/lesson/pr-backups-strategy">אסטרטגיית גיבוי</a>, <a href="#/lesson/k8s-cost">עלויות Kubernetes</a>.</p>
<table>
<tr><th>כלי</th><th>מודל</th><th>חוזקה</th><th>מתי לבחור</th></tr>
<tr><td>kind</td><td>Nodes שהם containers של Docker</td><td>עולה בשניות, זה מה שה-CI של Kubernetes משתמש בו</td><td>בדיקות ב-CI, כמה nodes על הלפטופ</td></tr>
<tr><td>k3d</td><td>k3s בתוך Docker</td><td>קל מאוד, LB מובנה</td><td>לולאות פיתוח מקומיות מהירות</td></tr>
<tr><td>minikube</td><td>VM או container driver, עם add-ons</td><td>הכי קרוב ל-node "אמיתי"</td><td>למידה, הדגמות של add-ons</td></tr>
<tr><td>vCluster</td><td>Control plane וירטואלי בתוך namespace</td><td>לכל tenant יש API server ו-CRDs משלו</td><td>Cluster לכל צוות או לכל PR בלי nodes חדשים</td></tr>
<tr><td>Capsule</td><td>Tenant CRD שמקבץ namespaces</td><td>Namespaces ב-self-service עם quotas ו-policies</td><td>הרבה צוותים על cluster משותף אחד</td></tr>
</table>
<p>איך לבחור בין namespace, vCluster ו-cluster ייעודי לכל tenant: <a href="#/lesson/pr-multi-tenancy">Multi-tenancy</a>.</p>`
      }
    },
    {
      h: { en: "A starter platform, and what changes at 50 clusters", he: "פלטפורמת פתיחה, ומה משתנה ב-50 cluster-ים" },
      body: {
        en: `<p><strong>5-person platform team, a few EKS or AKS clusters.</strong> Pick boring defaults, one per job:</p>
<table>
<tr><th>Job</th><th>EKS</th><th>AKS</th></tr>
<tr><td>Nodes</td><td>Karpenter, or EKS Auto Mode</td><td>NAP, or AKS Automatic</td></tr>
<tr><td>Delivery</td><td>Argo CD + Helm (vendors) + Kustomize (yours)</td><td>Same</td></tr>
<tr><td>Pod scaling</td><td>HPA; KEDA for queue workers; VPA in Off mode</td><td>Same (KEDA is an AKS add-on)</td></tr>
<tr><td>Edge</td><td>Gateway API (Envoy Gateway) behind an NLB</td><td>Application Gateway for Containers or Envoy Gateway</td></tr>
<tr><td>Certs/DNS</td><td>cert-manager + ExternalDNS</td><td>Same</td></tr>
<tr><td>Secrets</td><td>Pod Identity + ESO from Secrets Manager</td><td>Workload Identity + ESO or CSI from Key Vault</td></tr>
<tr><td>Policy</td><td>PSA baseline/restricted + Kyverno</td><td>Same (or Azure Policy add-on)</td></tr>
<tr><td>Backup / cost</td><td>Velero or AWS Backup; OpenCost</td><td>Velero or Azure Backup; cost analysis add-on</td></tr>
</table>
<p>No service mesh on day one. Add it when a concrete requirement (mTLS audit, L7 authz) shows up, and then prefer ambient or Cilium over sidecars.</p>
<p><strong>At 50 clusters</strong> the problems change from "install" to "keep 50 the same":</p>
<ul>
<li><strong>Fleet GitOps:</strong> Argo CD ApplicationSets with a cluster generator from a hub (or Flux per cluster + Sveltos/Fleet for add-ons). See <a href="#/lesson/k8s-gitops-at-scale">GitOps at scale</a>.</li>
<li><strong>Promotion:</strong> Kargo or a promotion pipeline, so "prod-eu got v42 only after staging passed" is enforced, not remembered.</li>
<li><strong>Progressive delivery:</strong> Argo Rollouts or Flagger with automatic rollback on error-rate analysis.</li>
<li><strong>Cluster lifecycle:</strong> clusters from Terraform/Crossplane/Cluster API, upgraded in waves (<a href="#/lesson/k8s-fleet-upgrades">fleet upgrades</a>, <a href="#/lesson/iac-landscape">IaC landscape</a>).</li>
<li><strong>Central policy and cost:</strong> one policy repo with Kyverno reports aggregated; multi-cluster cost (Kubecost or OpenCost + your own aggregation).</li>
<li><strong>Tenancy:</strong> vCluster or Capsule to stop spinning a real cluster per team.</li>
</ul>`,
        he: `<p><strong>צוות פלטפורמה של 5 אנשים, כמה cluster-ים של EKS או AKS.</strong> בחר ברירות מחדל משעממות, אחת לכל תפקיד:</p>
<table>
<tr><th>תפקיד</th><th>EKS</th><th>AKS</th></tr>
<tr><td>Nodes</td><td>Karpenter, או EKS Auto Mode</td><td>NAP, או AKS Automatic</td></tr>
<tr><td>Delivery</td><td>Argo CD, עם Helm לתוכנה של vendors ו-Kustomize לשלך</td><td>אותו דבר</td></tr>
<tr><td>Scaling של Pods</td><td>HPA, KEDA ל-workers של תורים, VPA במצב Off</td><td>אותו דבר (KEDA זמין כ-add-on של AKS)</td></tr>
<tr><td>Edge</td><td>Gateway API עם Envoy Gateway מאחורי NLB</td><td>Application Gateway for Containers או Envoy Gateway</td></tr>
<tr><td>תעודות ו-DNS</td><td>cert-manager ו-ExternalDNS</td><td>אותו דבר</td></tr>
<tr><td>Secrets</td><td>Pod Identity, ו-ESO מ-Secrets Manager</td><td>Workload Identity, ו-ESO או CSI מ-Key Vault</td></tr>
<tr><td>Policy</td><td>PSA ברמת baseline או restricted, ו-Kyverno</td><td>אותו דבר (או ה-add-on של Azure Policy)</td></tr>
<tr><td>גיבוי ועלויות</td><td>Velero או AWS Backup, ו-OpenCost</td><td>Velero או Azure Backup, וה-add-on של cost analysis</td></tr>
</table>
<p>בלי service mesh ביום הראשון. הוסף אותו כשמגיעה דרישה קונקרטית (ביקורת על mTLS, הרשאות ברמת L7), ואז העדף ambient או Cilium על פני sidecars.</p>
<p><strong>ב-50 cluster-ים</strong> הבעיה משתנה מ"להתקין" ל"לשמור על 50 זהים":</p>
<ul>
<li><strong>GitOps ל-fleet:</strong> ApplicationSets של Argo CD עם cluster generator מתוך hub, או Flux בכל cluster עם Sveltos או Fleet בשביל add-ons. ראה <a href="#/lesson/k8s-gitops-at-scale">GitOps בקנה מידה</a>.</li>
<li><strong>קידום בין סביבות:</strong> Kargo או pipeline של promotion, כדי שהכלל "prod-eu קיבל v42 רק אחרי ש-staging עבר" ייאכף ולא רק ייזכר.</li>
<li><strong>Progressive delivery:</strong> Argo Rollouts או Flagger, עם rollback אוטומטי לפי ניתוח של error rate.</li>
<li><strong>מחזור חיים של cluster-ים:</strong> cluster-ים שנוצרים מ-Terraform, Crossplane או Cluster API, ומשודרגים בגלים (<a href="#/lesson/k8s-fleet-upgrades">שדרוגי fleet</a>, <a href="#/lesson/iac-landscape">מפת ה-IaC</a>).</li>
<li><strong>Policy ועלויות במרכז:</strong> repo אחד של policies עם דוחות Kyverno מרוכזים, ועלויות על פני כל ה-cluster-ים (Kubecost, או OpenCost עם אגרגציה משלך).</li>
<li><strong>Tenancy:</strong> vCluster או Capsule, כדי להפסיק להרים cluster אמיתי לכל צוות.</li>
</ul>`
      }
    }
  ],
  diagram: "Git --(Helm/Kustomize)--> Argo CD | Flux --(Kargo promotes dev -> stage -> prod)--> cluster\n  admission: PSA + VAP/MAP + Kyverno | Gatekeeper\n  traffic:   cloud LB -> Gateway API controller -> HTTPRoute -> Service  [mesh: ambient | Linkerd | Cilium]\n  scale:     HPA | KEDA | VPA  (Pods)      Karpenter | NAP | Auto Mode | CA  (nodes)\n  guard:     cert-manager, ExternalDNS, ESO | CSI | SOPS, workload identity\n  keep:      Velero | cloud backup, OpenCost | Kubecost, vCluster | Capsule",
  handsOn: [
    {
      cmd: "kubectl get pods -A -l app.kubernetes.io/name=ingress-nginx -o custom-columns=NS:.metadata.namespace,IMAGE:.spec.containers[0].image",
      what: { en: "Find retired ingress-nginx controllers and their image versions: each hit is a migration to plan.", he: "מוצא controller-ים של ingress-nginx שפרש ואת גרסאות ה-image שלהם. כל תוצאה היא מיגרציה שצריך לתכנן." }
    },
    {
      cmd: "kubectl get crd -o name | grep -E 'argoproj|fluxcd|karpenter|keda|kyverno|gatekeeper|gateway.networking|cert-manager|external-secrets|velero' | cut -d/ -f2 | sed 's/^[^.]*\\.//' | sort | uniq -c",
      what: { en: "Inventory which platform tools are installed by their CRD API groups. Two tools for the same job (Argo CD and Flux, Kyverno and Gatekeeper) is a smell.", he: "מלאי של כלי הפלטפורמה המותקנים לפי ה-API groups של ה-CRDs. שני כלים לאותו תפקיד (Argo CD ו-Flux, Kyverno ו-Gatekeeper) הוא סימן אזהרה." }
    },
    {
      cmd: "kubectl get hpa -A -o custom-columns=NS:.metadata.namespace,HPA:.metadata.name,TARGET:.spec.scaleTargetRef.name,OWNER:.metadata.ownerReferences[0].kind",
      what: { en: "List HPAs with their target and owner. HPAs owned by a ScaledObject come from KEDA; a second HPA (no owner) on the same target means two controllers fighting over replicas.", he: "מציג את ה-HPAs עם ה-target וה-owner שלהם. HPA שה-owner שלו הוא ScaledObject הגיע מ-KEDA. HPA נוסף בלי owner על אותו target אומר ששני controller-ים נלחמים על מספר ה-replicas." }
    },
    {
      cmd: "kubectl label --dry-run=server --overwrite ns team-a pod-security.kubernetes.io/enforce=restricted",
      what: { en: "Preview Pod Security Admission: the API server prints a warning for every running Pod that would violate 'restricted', without changing anything.", he: "תצוגה מקדימה של Pod Security Admission: ה-API server מדפיס אזהרה על כל Pod רץ שהיה מפר את restricted, בלי לשנות שום דבר." }
    },
    {
      cmd: "kubectl get validatingwebhookconfigurations,mutatingwebhookconfigurations,validatingadmissionpolicies",
      what: { en: "See every admission hook in the request path. Each webhook with failurePolicy: Fail is a component that can block all deploys when it is down.", he: "מציג כל admission hook שנמצא בדרך של הבקשות. כל webhook עם failurePolicy: Fail הוא רכיב שיכול לחסום את כל ה-deploys כשהוא נופל." }
    }
  ],
  mnemonic: {
    en: "Ship, Scale, Steer, Guard, Keep: one tool per job, one controller per field.",
    he: "לשלוח, לגדול, לנתב, לשמור, לשמר: כלי אחד לכל תפקיד, controller אחד לכל שדה."
  },
  pitfalls: [
    {
      en: "Tool sprawl: every engineer adds a favorite (Argo CD and Flux, Kyverno and Gatekeeper, two ingress controllers). Each one is upgrades, CVEs and on-call pages. Write down one owner tool per job and remove the rest.",
      he: "ריבוי כלים: כל מהנדס מוסיף את הכלי האהוב עליו (Argo CD וגם Flux, Kyverno וגם Gatekeeper, שני ingress controllers). כל אחד מהם הוא שדרוגים, CVEs וקריאות on-call. תכתוב כלי אחד שאחראי על כל תפקיד, ותסיר את השאר."
    },
    {
      en: "Two controllers on one field: an HPA plus a KEDA ScaledObject on the same Deployment (KEDA already creates an HPA), or VPA in auto mode plus HPA on CPU. Replicas or requests flap every loop. Also: a replicas: field in Git while HPA scales, so Argo CD keeps resetting it (remove replicas from the manifest or ignore the diff).",
      he: "שני controller-ים על שדה אחד: HPA וגם ScaledObject של KEDA על אותו Deployment (KEDA כבר יוצר HPA), או VPA במצב אוטומטי יחד עם HPA על CPU. מספר ה-replicas או ה-requests קופץ בכל סיבוב. ועוד מקרה: שדה replicas ב-Git בזמן ש-HPA עושה scaling, ו-Argo CD כל הזמן מאפס אותו (הסר את replicas מה-manifest או הגדר ignore על ה-diff)."
    },
    {
      en: "Argo CD and Helm hooks: Argo CD renders charts with helm template and maps helm.sh/hook to its own sync hooks, so a pre-install hook runs on every sync, not once, and helm list shows nothing. Make hook Jobs idempotent or move them to Argo CD sync waves.",
      he: "Argo CD ו-Helm hooks: Argo CD מרנדר charts עם helm template וממפה את helm.sh/hook ל-sync hooks משלו. לכן hook של pre-install רץ בכל sync ולא רק פעם אחת, ו-helm list לא מראה כלום. תדאג שה-Jobs של ה-hooks יהיו idempotent, או תעביר אותם ל-sync waves של Argo CD."
    },
    {
      en: "Karpenter consolidation plus a descheduler: both evict Pods to 'improve' placement with different goals, so Pods bounce between nodes and nodes churn. Let one component own rebalancing, and protect workloads with PodDisruptionBudgets and Karpenter disruption budgets.",
      he: "Consolidation של Karpenter יחד עם descheduler: שניהם מפנים Pods כדי \"לשפר\" את הפיזור, כל אחד עם מטרה אחרת, ולכן Pods קופצים בין nodes ו-nodes מתחלפים כל הזמן. תן לרכיב אחד בלבד לאזן מחדש, והגן על ה-workloads עם PodDisruptionBudgets ועם disruption budgets של Karpenter."
    },
    {
      en: "Treating the ingress-nginx migration as a find-and-replace: nginx.ingress.kubernetes.io annotations (rewrites, snippets, auth, rate limits) have no 1:1 equivalent. ingress2gateway converts the basic resources; inventory the annotations first and test each behavior.",
      he: "להתייחס למיגרציה מ-ingress-nginx כאל חיפוש והחלפה: ל-annotations של nginx.ingress.kubernetes.io (rewrites, snippets, auth, rate limits) אין מקבילה אחד לאחד. הכלי ingress2gateway ממיר את המשאבים הבסיסיים, אבל קודם תעשה מלאי של ה-annotations ותבדוק כל התנהגות בנפרד."
    }
  ],
  interview: [
    {
      q: { en: "You have 40 clusters on ingress-nginx and maintenance has ended. What is your plan?", he: "יש לך 40 cluster-ים על ingress-nginx והתחזוקה שלו הסתיימה. מה התוכנית שלך?" },
      a: {
        en: "Nothing breaks today, but every new CVE stays open, so treat it as a security project with a deadline. 1) Inventory: controllers, versions, every Ingress and every nginx annotation in use (snippets and auth first, they are the risky ones). 2) Pick one Gateway API implementation (Envoy Gateway, Cilium if it is the CNI, or the cloud's controller) and run it side by side with its own LB. 3) Convert with ingress2gateway, hand-port annotations, and shift DNS per hostname with low TTL so rollback is a DNS change. 4) Roll out in waves: dev, low-traffic prod, then the rest, via GitOps. 5) Meanwhile reduce exposure: disable snippet annotations, restrict the admission webhook, and add a policy that blocks new Ingress objects.",
        he: "היום שום דבר לא נשבר, אבל כל CVE חדש נשאר פתוח, אז זה פרויקט אבטחה עם דדליין. 1) מלאי: controller-ים, גרסאות, כל Ingress וכל annotation של nginx שבשימוש (קודם snippets ו-auth, הם המסוכנים). 2) לבחור מימוש אחד של Gateway API (Envoy Gateway, Cilium אם הוא ה-CNI, או ה-controller של הענן) ולהריץ אותו במקביל עם LB משלו. 3) להמיר עם ingress2gateway, להעביר annotations ידנית, ולהעביר DNS לפי hostname עם TTL נמוך, כך ש-rollback הוא שינוי DNS. 4) לפרוס בגלים דרך GitOps: dev, prod עם מעט traffic, ואז השאר. 5) בינתיים להקטין חשיפה: לכבות snippet annotations, להגביל את ה-admission webhook, ולהוסיף policy שחוסם Ingress חדשים."
      }
    },
    {
      q: { en: "Argo CD, Flux and Kargo: how do they relate, and which would you pick?", he: "Argo CD, Flux ו-Kargo: מה הקשר ביניהם, ובמה היית בוחר?" },
      a: {
        en: "Argo CD and Flux solve the same problem, reconciling Git into clusters, so you pick one. Argo CD if developers want a UI and you want hub-and-spoke control with ApplicationSets; Flux if you prefer per-cluster, CLI-first controllers and native SOPS. Kargo sits above either: it tracks new artifacts (image tags, chart versions) as Freight and promotes them stage by stage by committing to Git, with verification gates. It replaces hand-written 'bump the tag in prod' scripts, not the GitOps engine.",
        he: "Argo CD ו-Flux פותרים את אותה בעיה, סנכרון של Git לתוך cluster-ים, אז בוחרים אחד. Argo CD אם המפתחים רוצים UI ואתה רוצה שליטת hub-and-spoke עם ApplicationSets. Flux אם אתה מעדיף controller-ים בכל cluster, עבודה מה-CLI ו-SOPS מובנה. Kargo יושב מעל שניהם: הוא עוקב אחרי artifacts חדשים (image tags, גרסאות chart) בתור Freight ומקדם אותם stage אחרי stage עם commits ל-Git ושערי אימות. הוא מחליף סקריפטים ידניים שמעדכנים tag ב-prod, לא את מנוע ה-GitOps."
      }
    },
    {
      q: { en: "When would you choose ValidatingAdmissionPolicy over Kyverno?", he: "מתי היית בוחר ב-ValidatingAdmissionPolicy ולא ב-Kyverno?" },
      a: {
        en: "For simple, high-value deny rules (no privileged, required labels, allowed registries) VAP runs inside the API server in CEL: no webhook Pods, no extra latency hop, and it cannot take down deploys by being unavailable. Kyverno wins when you need generate rules, image signature verification, policy reports or mutations on clusters older than 1.36. A common split: PSA as the floor, VAP for hard denies, Kyverno for everything richer.",
        he: "לחוקי חסימה פשוטים וחשובים (בלי privileged, labels חובה, registries מורשים) VAP רץ בתוך ה-API server ב-CEL: בלי Pods של webhook, בלי קפיצת latency נוספת, והוא לא יכול לחסום deploys כי הוא לא זמין. Kyverno עדיף כשצריך חוקי generate, אימות חתימות של images, דוחות policy, או mutations על cluster-ים מתחת לגרסה 1.36. חלוקה נפוצה: PSA בתור רצפה, VAP לחסימות קשיחות, ו-Kyverno לכל מה שעשיר יותר."
      }
    }
  ],
  quiz: [
    {
      q: { en: "What does the ingress-nginx retirement mean for a cluster still running it in late 2026?", he: "מה המשמעות של הפרישה של ingress-nginx ל-cluster שעדיין מריץ אותו בסוף 2026?" },
      options: [
        { en: "The Ingress API was removed, so Ingress objects stop working on upgrade", he: "ה-Ingress API הוסר, ולכן אובייקטי Ingress מפסיקים לעבוד בשדרוג" },
        { en: "It keeps working, but gets no releases, bug fixes or security patches", he: "הוא ממשיך לעבוד, אבל לא מקבל releases, תיקוני באגים או security patches" },
        { en: "The images were deleted from the registry and Pods fail to pull", he: "ה-images נמחקו מה-registry וה-Pods נכשלים ב-pull" },
        { en: "F5's NGINX Ingress Controller is retired with it", he: "גם ה-NGINX Ingress Controller של F5 פרש יחד איתו" }
      ],
      answer: 1,
      explain: { en: "Best-effort maintenance ended in March 2026. Existing installs and artifacts remain, the Ingress API is frozen but not removed, and F5's controller is a separate project. The risk is unpatched CVEs.", he: "התחזוקה של best-effort הסתיימה במרץ 2026. התקנות קיימות וה-artifacts נשארים, ה-Ingress API מוקפא אבל לא הוסר, וה-controller של F5 הוא פרויקט נפרד. הסיכון הוא CVEs שלא יתוקנו." }
    },
    {
      q: { en: "A team adds an HPA to a Deployment that already has a KEDA ScaledObject. What happens?", he: "צוות מוסיף HPA ל-Deployment שכבר יש עליו ScaledObject של KEDA. מה קורה?" },
      options: [
        { en: "KEDA merges both into one HPA", he: "KEDA ממזג את שניהם ל-HPA אחד" },
        { en: "Nothing, HPA wins and KEDA goes idle", he: "כלום, ה-HPA מנצח ו-KEDA נכנס להמתנה" },
        { en: "Two HPAs target the same Deployment and fight over replicas", he: "שני HPAs מכוונים לאותו Deployment ונלחמים על מספר ה-replicas" },
        { en: "The API server rejects the second HPA", he: "ה-API server דוחה את ה-HPA השני" }
      ],
      answer: 2,
      explain: { en: "KEDA scales by creating and owning its own HPA. A second HPA on the same target computes a different replica count each loop, so replicas flap. Use one ScaledObject with all triggers instead.", he: "KEDA עושה scaling בכך שהוא יוצר HPA משלו ומנהל אותו. HPA שני על אותו target מחשב מספר replicas אחר בכל סיבוב, ולכן ה-replicas קופצים. במקום זה, השתמש ב-ScaledObject אחד עם כל ה-triggers." }
    },
    {
      q: { en: "You want dev → staging → prod promotion where prod only gets a version after staging verified it. Which tool is built for exactly that?", he: "אתה רוצה קידום מ-dev ל-staging ול-prod, כש-prod מקבל גרסה רק אחרי ש-staging אימת אותה. איזה כלי נבנה בדיוק בשביל זה?" },
      options: [
        { en: "Kargo", he: "Kargo" },
        { en: "Flagger", he: "Flagger" },
        { en: "Kustomize", he: "Kustomize" },
        { en: "Sveltos", he: "Sveltos" }
      ],
      answer: 0,
      explain: { en: "Kargo models Warehouses, Freight and Stages, and promotes Freight downstream only after upstream verification, writing the change to Git. Flagger shifts traffic within one environment; Kustomize builds manifests; Sveltos distributes add-ons to clusters.", he: "Kargo מנהל Warehouses, Freight ו-Stages, ומקדם Freight הלאה רק אחרי אימות ב-stage הקודם, וכותב את השינוי ל-Git. Flagger מעביר traffic בתוך סביבה אחת, Kustomize בונה manifests, ו-Sveltos מפיץ add-ons ל-cluster-ים." }
    },
    {
      q: { en: "Which policy option has no webhook Pod that can go down and block deploys?", he: "לאיזו אפשרות policy אין Pod של webhook שיכול ליפול ולחסום deploys?" },
      options: [
        { en: "Kyverno", he: "Kyverno" },
        { en: "OPA Gatekeeper", he: "OPA Gatekeeper" },
        { en: "ValidatingAdmissionPolicy", he: "ValidatingAdmissionPolicy" },
        { en: "A custom admission webhook", he: "Admission webhook שכתבת בעצמך" }
      ],
      answer: 2,
      explain: { en: "ValidatingAdmissionPolicy (GA 1.30) evaluates CEL inside the API server. Kyverno, Gatekeeper and custom webhooks are called over HTTPS; with failurePolicy: Fail, their outage blocks matching requests.", he: "ValidatingAdmissionPolicy (GA בגרסה 1.30) מריץ CEL בתוך ה-API server. ל-Kyverno, ל-Gatekeeper ול-webhooks שכתבת בעצמך פונים ב-HTTPS, ועם failurePolicy: Fail, כשהם נופלים הם חוסמים את הבקשות שמתאימות להם." }
    }
  ],
  related: ["k8s-argocd", "k8s-gitops-at-scale", "k8s-helm-deep", "k8s-argo-rollouts", "k8s-keda", "k8s-hpa-deep", "k8s-node-autoprovisioning", "k8s-ingress-certs-dns", "istio-in-production", "k8s-security-policy", "k8s-cost", "k8s-multi-cluster", "k8s-operators-crds", "k8s-networking-cni"]
});
