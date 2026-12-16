// Visual explainers for existing lessons (Kubernetes, containers, networking). Format: CONTENT_SCHEMA.md ("Visual explainer"); renderer: js/visuals.js
window.INFRA = window.INFRA || { lessons: [], glossary: [], scenarios: [] };
INFRA.visuals = INFRA.visuals || {};
(function () {
  const b = (en, he) => ({ en, he });
  const V = (id, ...list) => { INFRA.visuals[id] = (INFRA.visuals[id] || []).concat(list); };
  const ms = (x) => x >= 1000 ? +(x / 1000).toFixed(1) + " s" : +x.toFixed(x < 10 ? 1 : 0) + " ms";

  // ================= Kubernetes =================
  V("k8s-architecture", {
    kind: "scene", h: 380,
    t: b("From kubectl apply to a running Pod", "מ-kubectl apply ועד Pod שרץ"),
    boxes: [[200, 10, 510, 215, "Control plane"], [200, 245, 510, 125, "Node"]],
    nodes: { you: [80, 110, "kubectl"], api: [290, 110, "API server"], etcd: [445, 190, "etcd", "", { h: 44 }], cm: [600, 70, "Controllers", "controller-manager", { w: 160 }], sch: [625, 150, "Scheduler"], kub: [290, 315, "kubelet"], cri: [450, 315, "containerd"], pod: [620, 315, "Pod", "-"] },
    links: [["you", "api"], ["api", "etcd"], ["api", "cm"], ["api", "sch"], ["api", "kub"], ["kub", "cri"], ["cri", "pod"]],
    steps: [
      { go: "you>api", say: b("You send a Deployment. The API server authenticates you, checks RBAC, runs admission and validates the object.", "אתה שולח Deployment. ה-API server מאמת אותך, בודק RBAC, מריץ admission ומוודא שהאובייקט תקין."), pkt: "POST /apis/apps/v1/namespaces/shop/deployments" },
      { go: "api>etcd", say: b("The object is written to etcd, and your command returns. Nothing is running yet: you only saved a wish.", "האובייקט נכתב ל-etcd והפקודה שלך חוזרת. עוד שום דבר לא רץ: רק שמרת בקשה."), set: { etcd: "Deployment" } },
      { go: "api>cm>api", say: b("The Deployment controller was watching. It creates a ReplicaSet, and the ReplicaSet controller creates a Pod object with no node.", "ה-Deployment controller עוקב אחרי שינויים. הוא יוצר ReplicaSet, וה-ReplicaSet controller יוצר אובייקט Pod בלי node."), pkt: "Pod web-7d9f  nodeName: (empty)  phase: Pending", set: { pod: "Pending" } },
      { go: "api>sch>api", say: b("The scheduler sees a Pod without a node. It filters out nodes that can't fit it, scores the rest, and writes its choice.", "ה-scheduler רואה Pod בלי node. הוא מסנן nodes שאין בהם מקום, נותן ציון לשאר וכותב את הבחירה."), pkt: "POST .../pods/web-7d9f/binding  target: node-3" },
      { go: "api>kub", say: b("The kubelet on node-3 watches for Pods assigned to it. Nobody pushed work to the node: it noticed.", "ה-kubelet ב-node-3 עוקב אחרי Pods ששויכו אליו. אף אחד לא דחף עבודה ל-node, הוא שם לב בעצמו."), set: { kub: "node-3" } },
      { go: "kub>cri>pod", say: b("It asks containerd to create the sandbox, the CNI plugin gives it an IP, the image is pulled and the container starts.", "הוא מבקש מ-containerd ליצור sandbox, ה-CNI plugin נותן כתובת IP, ה-image יורד והקונטיינר עולה."), set: { pod: "Running" } },
      { go: "kub>api>etcd", say: b("The kubelet reports status back. Every step went through the API server: the components never call each other directly.", "ה-kubelet מדווח status חזרה. כל שלב עבר דרך ה-API server: הרכיבים אף פעם לא קוראים ישירות זה לזה."), pkt: "status.phase: Running  Ready: True" }
    ]
  });

  V("k8s-services", {
    kind: "scene", h: 330,
    t: b("How a ClusterIP finds a Pod", "איך ClusterIP מוצא Pod"),
    intro: b("A ClusterIP belongs to no machine. Every node just knows how to rewrite it.", "ה-ClusterIP לא שייך לאף מכונה. כל node פשוט יודע איך לשכתב אותו."),
    nodes: { c: [80, 165, "Client Pod", "10.1.1.5"], d: [240, 50, "CoreDNS"], k: [300, 165, b("Node rules", "חוקי ה-node"), "kube-proxy", { w: 140 }], e: [300, 285, "EndpointSlice", "A, B, C", { w: 140 }], p1: [620, 60, "Pod A", "10.1.2.7 Ready"], p2: [620, 165, "Pod B", "10.1.3.4 Ready"], p3: [620, 270, "Pod C", "10.1.4.9 Ready"] },
    links: [["c", "d"], ["c", "k"], ["e", "k"], ["k", "p1"], ["k", "p2"], ["k", "p3"]],
    steps: [
      { go: "c>d>c", say: b("The client asks DNS for the Service name and gets one stable virtual IP.", "ה-client שואל את ה-DNS על שם ה-Service ומקבל IP וירטואלי אחד וקבוע."), pkt: "orders.shop.svc.cluster.local -> 10.96.0.42" },
      { go: "c>k", say: b("It connects to that IP. The packet never reaches a machine called 10.96.0.42, because there isn't one.", "הוא מתחבר לכתובת הזו. ה-packet לא יגיע למכונה עם הכתובת 10.96.0.42, כי אין כזו."), pkt: "src 10.1.1.5  dst 10.96.0.42:80" },
      { go: "k>p2", say: b("Rules on the client's own node pick one ready Pod and rewrite the destination (DNAT). conntrack remembers the choice for this connection.", "חוקים ב-node של ה-client עצמו בוחרים Pod אחד שמוכן ומשכתבים את היעד (DNAT). ה-conntrack זוכר את הבחירה לחיבור הזה."), pkt: "src 10.1.1.5  dst 10.1.3.4:8080" },
      { hot: ["e"], dead: ["p3"], say: b("Pod C fails its readiness probe. It is marked not ready in the EndpointSlice, and every node updates its rules.", "ה-readiness probe של Pod C נכשל. הוא מסומן כלא מוכן ב-EndpointSlice, וכל node מעדכן את החוקים שלו."), set: { p3: "NotReady", e: "A, B" } },
      { go: ["k>p1", "k>p2"], dead: ["p3"], say: b("New connections go only to A and B. Connections already open to C are not moved: that's why graceful shutdown matters.", "חיבורים חדשים הולכים רק ל-A ול-B. חיבורים שכבר פתוחים ל-C לא עוברים, ולכן graceful shutdown חשוב.") }
    ]
  });

  V("k8s-deployments", {
    kind: "lanes", unit: "s", ml: 80,
    t: b("Rolling update: move the two knobs", "Rolling update: שחק עם שני הפרמטרים"),
    intro: b("4 replicas. A new Pod takes 10 s to become ready, an old one takes 5 s to shut down.", "4 replicas. ל-Pod חדש לוקח 10 שניות להיות מוכן, ולישן לוקח 5 שניות להיסגר."),
    params: [{ id: "s", label: b("maxSurge (extra Pods allowed)", "maxSurge (כמה Pods נוספים מותר)"), min: 0, max: 4, step: 1, val: 1 }, { id: "u", label: b("maxUnavailable (missing Pods allowed)", "maxUnavailable (כמה Pods מותר שיחסרו)"), min: 0, max: 4, step: 1, val: 0 }],
    legend: [["alt", b("Old version, serving", "גרסה ישנה, משרתת")], ["wait", b("Shutting down", "נסגר")], ["warm", b("New version, starting", "גרסה חדשה, עולה")], ["run", b("New version, serving", "גרסה חדשה, משרתת")]],
    data(p) {
      const R = 4, old = [0, 1, 2, 3].map(() => ({ kill: null })), nw = [], bad = !p.s && !p.u;
      let minA = R, peak = R, end = 60;
      for (let t = 0; t <= 60 && !bad; t++) {
        const alive = () => old.filter(o => o.kill === null), avail = () => alive().length + nw.filter(n => n <= t - 10).length;
        let go = true;
        while (go) {
          go = false;
          if (nw.length < R && alive().length + nw.length < R + p.s) { nw.push(t); go = true; }
          const o = alive()[0];
          if (o && avail() > R - p.u) { o.kill = t; go = true; }
          peak = Math.max(peak, alive().length + nw.length);
        }
        minA = Math.min(minA, avail());
        if (nw.length === R && nw.every(n => n <= t - 10) && !alive().length) { end = t; break; }
      }
      const max = bad ? 60 : end + 10, ticks = [];
      for (let x = 0; x <= max; x += max > 30 ? 10 : 5) ticks.push(x);
      return {
        max, ticks,
        rows: old.map((o, i) => ({ n: "old-" + (i + 1), s: o.kill === null ? [[0, max, "alt"]] : [...(o.kill ? [[0, o.kill, "alt"]] : []), [o.kill, o.kill + 5, "wait"]] }))
          .concat([0, 1, 2, 3].map(i => ({ n: "new-" + (i + 1), s: nw[i] == null ? [] : [[nw[i], nw[i] + 10, "warm"], [nw[i] + 10, max, "run"]] }))),
        say: bad ? b("<b>Both at 0:</b> no Pod may be added and none may be removed, so the rollout could never move. The API server rejects this.", "<b>שניהם 0:</b> אסור להוסיף Pod ואסור להוריד, אז ה-rollout לא יכול לזוז. ה-API server דוחה הגדרה כזו.")
          : b(`The rollout takes <b>${end} s</b>. Serving Pods never drop below <b>${minA}</b> of 4, and at the peak <b>${peak}</b> Pods run at once, not counting the ones shutting down.${minA === 0 ? " <b>Zero serving Pods is an outage.</b>" : ""}`, `ה-rollout לוקח <b>${end} שניות</b>. מספר ה-Pods שמשרתים לא יורד מתחת ל-<b>${minA}</b> מתוך 4, ובשיא רצים <b>${peak}</b> Pods, בלי לספור את אלה שנסגרים.${minA === 0 ? " <b>אפס Pods שמשרתים זו השבתה.</b>" : ""}`)
      };
    }
  });

  V("k8s-resources", {
    kind: "lanes", unit: " ms", ml: 80,
    t: b("CPU limit: why 4 threads get frozen", "CPU limit: למה 4 threads קופאים"),
    intro: b("One request needs 160 ms of CPU work, split evenly between the threads, on a node with free cores. The limit refills every 100 ms.", "בקשה אחת צריכה 160 ms של עבודת CPU, מחולקת שווה בין ה-threads, על node עם ליבות פנויות. ה-limit מתמלא מחדש כל 100 ms."),
    params: [{ id: "lim", label: b("CPU limit (m)", "CPU limit (m)"), min: 200, max: 4000, step: 100, val: 800 }, { id: "th", label: b("Busy threads", "Threads פעילים"), min: 1, max: 8, step: 1, val: 4 }],
    legend: [["run", b("Running", "רץ")], ["stop", b("Throttled", "Throttled")]],
    data(p) {
      const quota = p.lim / 10, segs = []; let left = 160, t = 0, froze = 0;
      while (left > 1e-6 && t < 5000) {
        const can = Math.min(left, quota, p.th * 100), run = can / p.th;
        segs.push([t, t + run, "run"]); left -= can;
        if (left > 1e-6) { if (run < 100 - 1e-6) { segs.push([t + run, t + 100, "stop"]); froze += 100 - run; } t += 100; } else t += run;
      }
      const step = t <= 250 ? 50 : t <= 600 ? 100 : 200, max = Math.max(step, Math.ceil(t / step) * step), ticks = [];
      for (let x = 0; x <= max; x += step) ticks.push(x);
      const tight = froze > 0 && p.th * 1000 > p.lim;
      return {
        max, ticks, rows: Array.from({ length: p.th }, (_, i) => ({ n: "thread " + (i + 1), s: segs })),
        say: b(`Quota: <b>${quota} ms</b> of CPU per 100 ms, shared by all threads. The request takes <b>${Math.round(t)} ms</b>; without a limit it would take ${Math.round(160 / p.th)} ms. Time frozen: ${Math.round(froze)} ms.${tight ? " More threads only burn the quota sooner." : ""}`, `המכסה: <b>${quota} ms</b> של CPU בכל 100 ms, משותפת לכל ה-threads. הבקשה לוקחת <b>${Math.round(t)} ms</b>, ובלי limit הייתה לוקחת ${Math.round(160 / p.th)} ms. זמן קפוא: ${Math.round(froze)} ms.${tight ? " עוד threads רק שורפים את המכסה מהר יותר." : ""}`)
      };
    }
  }, {
    kind: "scene", h: 300,
    t: b("QoS: who gets evicted when memory runs out", "QoS: מי מפונה כשהזיכרון נגמר"),
    boxes: [[10, 10, 700, 280, b("Node · memory under pressure", "Node · לחץ זיכרון")]],
    nodes: { k: [110, 150, "kubelet", b("ranks Pods", "מדרג Pods"), { w: 150 }], g: [420, 70, "Guaranteed", b("uses 900 of 1000Mi", "900 מתוך 1000Mi"), { w: 220 }], u: [420, 150, "Burstable", b("uses 300, request 500Mi", "משתמש ב-300, request 500Mi"), { w: 220 }], e: [420, 230, "BestEffort", b("uses 200, request 0", "משתמש ב-200, request 0"), { w: 220 }], v: [630, 230, "Evicted", "-", { w: 110 }] },
    links: [["k", "g"], ["k", "u"], ["k", "e"], ["e", "v"]],
    steps: [
      { hot: ["g", "u", "e"], say: b("You never set the class. Equal requests and limits for CPU and memory in every container: Guaranteed. Nothing set: BestEffort. Anything in between: Burstable.", "את ה-class לא מגדירים ידנית. requests ו-limits זהים ל-CPU ולזיכרון בכל container: Guaranteed. לא הוגדר כלום: BestEffort. כל מה שבאמצע: Burstable.") },
      { go: "k>e", say: b("Free memory falls below the eviction threshold. The kubelet first asks: who uses more than they requested? Against a request of 0, any use is too much.", "הזיכרון הפנוי יורד מתחת לסף ה-eviction. ה-kubelet שואל קודם: מי משתמש ביותר ממה שביקש? מול request של 0, כל שימוש הוא חריגה."), pkt: "memory.available < 100Mi" },
      { go: "e>v", drop: true, dead: ["e"], say: b("The BestEffort Pod is evicted first. Its controller creates a replacement, usually on another node.", "ה-Pod מסוג BestEffort מפונה ראשון. ה-controller שלו יוצר תחליף, בדרך כלל על node אחר."), pkt: "Status: Failed  Reason: Evicted", set: { v: "reason: memory" } },
      { go: "k>u", dead: ["e"], say: b("Now Burstable grows to 800Mi, above its request of 500Mi. It becomes the next candidate. While it stayed under 500Mi it was about as safe as Guaranteed.", "עכשיו Burstable גדל ל-800Mi, מעל ה-request שלו שהוא 500Mi, והופך למועמד הבא. כל עוד נשאר מתחת ל-500Mi הוא היה בטוח בערך כמו Guaranteed."), set: { u: b("uses 800, request 500Mi", "משתמש ב-800, request 500Mi") } },
      { go: "k>g", dead: ["e"], say: b("Guaranteed can't exceed its request, because its limit is the same number. It's last in line, but it is not immune: above its own limit it is OOMKilled.", "Guaranteed לא יכול לעבור את ה-request שלו, כי ה-limit הוא אותו מספר. הוא אחרון בתור, אבל לא חסין: מעל ה-limit שלו הוא יקבל OOMKilled."), pkt: "oom_score_adj: Guaranteed -997 | Burstable 2..999 | BestEffort 1000" }
    ]
  });

  V("k8s-networking-cni", {
    kind: "scene", h: 330,
    t: b("Pod to Pod on another node, through an overlay", "מ-Pod ל-Pod ב-node אחר, דרך overlay"),
    boxes: [[10, 20, 300, 230, "Node 1 · 192.168.0.11"], [410, 20, 300, 230, "Node 2 · 192.168.0.12"]],
    nodes: { a: [85, 100, "Pod A", "10.1.1.5"], r: [85, 205, "veth", b("pod's cable", "הכבל של ה-Pod")], v1: [235, 160, "VXLAN", b("wraps", "עוטף"), { w: 110 }], v2: [485, 160, "VXLAN", b("unwraps", "מקלף"), { w: 110 }], r2: [635, 205, "veth"], z: [635, 100, "Pod B", "10.1.2.8"], net: [360, 295, b("Physical network", "הרשת הפיזית"), b("knows only node IPs", "מכירה רק כתובות של nodes"), { w: 210 }] },
    links: [["a", "r"], ["r", "v1"], ["v1", "net"], ["net", "v2"], ["v2", "r2"], ["r2", "z"]],
    steps: [
      { go: "a>r", say: b("Pod A sends to Pod B. The packet leaves its namespace through a veth pair: a virtual cable with one end in the Pod and one on the node.", "Pod A שולח ל-Pod B. ה-packet יוצא מה-namespace דרך veth pair: כבל וירטואלי שקצה אחד שלו ב-Pod והשני ב-node."), pkt: "src 10.1.1.5  dst 10.1.2.8" },
      { go: "r>v1", say: b("The node looks up who owns 10.1.2.0/24. Answer: Node 2. The packet is wrapped in a new one addressed to that node.", "ה-node בודק למי שייך 10.1.2.0/24. התשובה: Node 2. ה-packet נעטף ב-packet חדש שממוען ל-node הזה."), pkt: "[192.168.0.11 -> 192.168.0.12 UDP [10.1.1.5 -> 10.1.2.8]]" },
      { go: "v1>net>v2", say: b("The physical network sees ordinary UDP between two machines. It doesn't need to know that Pods exist. The price: about 50 bytes of every packet.", "הרשת הפיזית רואה UDP רגיל בין שתי מכונות ולא צריכה לדעת שקיימים Pods. המחיר: בערך 50 bytes מכל packet."), pkt: "MTU 1500 - 50 = 1450 inside the pod" },
      { go: "v2>r2>z", say: b("Node 2 removes the wrapper and delivers the original packet. Pod B sees Pod A's real IP.", "Node 2 מסיר את העטיפה ומוסר את ה-packet המקורי. Pod B רואה את ה-IP האמיתי של Pod A."), pkt: "src 10.1.1.5  dst 10.1.2.8" },
      { go: "v1>net", drop: true, say: b("Classic failure: the firewall between nodes blocks the overlay's UDP port. Pods on the same node can talk, Pods on different nodes time out.", "התקלה הקלאסית: firewall בין ה-nodes חוסם את ה-UDP port של ה-overlay. Pods באותו node מדברים, ובין nodes שונים יש timeout."), pkt: "UDP 4789 (standard VXLAN) or 8472 (Cilium, Flannel)" }
    ]
  });

  V("container-runtimes-oci", {
    kind: "scene", h: 250,
    t: b("Who really starts your container", "מי באמת מפעיל את הקונטיינר שלך"),
    nodes: { k: [75, 60, "kubelet", "CRI (gRPC)"], d: [75, 190, "docker CLI", "dockerd"], c: [255, 125, "containerd", "images, lifecycle", { w: 140 }], s: [425, 125, "shim", b("one per Pod", "אחד לכל Pod")], r: [425, 215, "runc", "", { h: 44 }], p: [620, 125, b("Your process", "התהליך שלך"), "-", { w: 140 }] },
    links: [["k", "c"], ["d", "c"], ["c", "s"], ["s", "r"], ["r", "p"], ["s", "p"]],
    steps: [
      { go: ["k>c", "d>c"], say: b("Kubernetes and Docker reach the same place: containerd. It pulls the image and unpacks its layers.", "Kubernetes ו-Docker מגיעים לאותו מקום: containerd. הוא מוריד את ה-image ופורס את השכבות.") },
      { go: "c>s", say: b("containerd starts a small shim process to babysit the container.", "ה-containerd מפעיל תהליך קטן בשם shim שישמור על הקונטיינר.") },
      { go: "s>r>p", say: b("The shim runs runc. runc creates namespaces and cgroups, then your program replaces it.", "ה-shim מריץ את runc. הוא יוצר namespaces ו-cgroups, ואז התוכנית שלך תופסת את מקומו."), pkt: "clone(CLONE_NEWPID|CLONE_NEWNS|CLONE_NEWNET...) -> execve(/app)", set: { p: "PID 1" } },
      { hot: ["s", "p"], dead: ["r"], say: b("runc is gone: it only lives for milliseconds. What's left is an ordinary Linux process with the shim as its parent.", "ה-runc כבר לא קיים, הוא חי רק אלפיות שנייה. נשאר תהליך Linux רגיל, וה-shim הוא ההורה שלו.") },
      { hot: ["s", "p"], dead: ["r", "c"], say: b("That's why you can restart or upgrade containerd without killing containers: the shim holds them.", "לכן אפשר לעשות restart או שדרוג ל-containerd בלי להרוג קונטיינרים: ה-shim מחזיק אותם.") }
    ]
  });

  // ================= Networking =================
  V("net-dns", {
    kind: "scene", h: 330,
    t: b("One DNS lookup, hop by hop", "שאילתת DNS אחת, תחנה אחרי תחנה"),
    nodes: { a: [80, 165, b("Browser", "הדפדפן"), ""], r: [290, 165, "Resolver", b("cache: empty", "ה-cache ריק"), { w: 160 }], root: [600, 45, "Root", "."], tld: [600, 125, "TLD", "com"], au: [600, 205, "Authoritative", "shop.com", { w: 140 }], s: [80, 285, b("Web server", "שרת ה-web"), "203.0.113.10"] },
    links: [["a", "r"], ["r", "root"], ["r", "tld"], ["r", "au"], ["a", "s"]],
    steps: [
      { go: "a>r", say: b("The browser asks one question to one resolver. The resolver does all the running around.", "הדפדפן שואל שאלה אחת את ה-resolver. כל ההתרוצצות עליו."), pkt: "www.shop.com  A ?" },
      { go: "r>root>r", say: b("A root server doesn't know the address, but knows who runs .com.", "ה-root לא יודע את הכתובת, אבל יודע מי מנהל את com."), pkt: "com.  NS  a.gtld-servers.net" },
      { go: "r>tld>r", say: b("The .com servers know who is responsible for shop.com.", "השרתים של com יודעים מי אחראי על shop.com."), pkt: "shop.com.  NS  ns1.dns-host.net" },
      { go: "r>au>r", say: b("The authoritative server holds the real record, with a TTL.", "השרת ה-authoritative מחזיק את הרשומה האמיתית, עם TTL."), pkt: "www.shop.com.  300  A  203.0.113.10", set: { r: "cache: 300 s" } },
      { go: "r>a", say: b("The answer returns and is cached. For the next 300 seconds nobody asks upstream.", "התשובה חוזרת ונשמרת ב-cache. ב-300 השניות הבאות אף אחד לא שואל למעלה.") },
      { go: "a>s", say: b("Only now does the browser open a connection to the server.", "רק עכשיו הדפדפן פותח חיבור לשרת."), pkt: "TCP SYN -> 203.0.113.10:443" },
      { hot: ["r", "au"], say: b("You change the record. The resolver keeps giving the old IP until its TTL runs out. That's why you lower the TTL <em>before</em> a migration.", "אתה משנה את הרשומה. ה-resolver ימשיך לתת את ה-IP הישן עד שה-TTL נגמר, ולכן מורידים TTL <em>לפני</em> migration."), set: { au: "203.0.113.99", r: b("still the old IP", "עדיין ה-IP הישן") } }
    ]
  });

  V("net-http-tls", {
    kind: "scene", h: 250,
    t: b("HTTPS: what happens before the first byte", "HTTPS: מה קורה לפני ה-byte הראשון"),
    intro: b("TLS 1.3 over TCP, on a link with 50 ms of round-trip time.", "TLS 1.3 מעל TCP, על קו עם round trip של 50 ms."),
    nodes: { c: [110, 70, b("Browser", "הדפדפן"), "0 ms", { w: 150 }], s: [610, 70, b("Server", "השרת"), "certificate + key", { w: 150 }], k: [110, 190, b("Session keys", "מפתחות session"), b("none yet", "עדיין אין"), { w: 150 }], k2: [610, 190, b("Session keys", "מפתחות session"), b("none yet", "עדיין אין"), { w: 150 }] },
    links: [["c", "s"], ["c", "k"], ["s", "k2"]],
    steps: [
      { go: "c>s", say: b("TCP first: the browser asks to open a connection.", "קודם TCP: הדפדפן מבקש לפתוח חיבור."), pkt: "SYN" },
      { go: "s>c", say: b("The server agrees. One round trip used, and nothing secret has been said.", "השרת מסכים. עבר round trip אחד, ועוד לא נאמר שום דבר סודי."), pkt: "SYN-ACK", set: { c: "50 ms" } },
      { go: "c>s", say: b("ClientHello: the hostname (SNI, usually readable on the wire) and half of a key exchange.", "ה-ClientHello: שם ה-host ב-SNI (בדרך כלל גלוי על הקו) וחצי מהחלפת המפתחות."), pkt: "ClientHello  SNI: shop.com  key_share: X25519" },
      { go: "s>c", say: b("The server sends its half. Both sides can now compute the same keys, so the certificate already travels encrypted.", "השרת שולח את החצי שלו. שני הצדדים כבר יכולים לחשב את אותם מפתחות, אז ה-certificate עובר מוצפן."), pkt: "ServerHello + {Certificate, CertificateVerify, Finished}", set: { c: "100 ms", k2: b("ready", "מוכן"), k: b("ready", "מוכן") } },
      { hot: ["c"], say: b("The browser checks the name, the dates, and a chain to a trusted root. If any of them fails, you see the warning page and the request is never sent.", "הדפדפן בודק את השם, את התאריכים ואת השרשרת עד root מהימן. אם משהו נכשל, תראה מסך אזהרה והבקשה לא תישלח.") },
      { go: "c>s", say: b("Finished and the first HTTP request go together.", "ה-Finished ובקשת ה-HTTP הראשונה יוצאים יחד."), pkt: "{Finished} {GET / HTTP/2}" },
      { go: "s>c", say: b("The first byte arrives after 3 round trips: TCP, TLS, then the request. A server closer to the user shortens all three, which is much of what a CDN gives you.", "ה-byte הראשון מגיע אחרי 3 round trips: TCP, TLS ואז הבקשה. שרת קרוב יותר למשתמש מקצר את שלושתם, וזה חלק גדול מהערך של CDN."), pkt: "200 OK", set: { c: "150 ms" } }
    ]
  });

  V("net-nat-conntrack", {
    kind: "scene", h: 280,
    t: b("NAT: one public IP for many machines", "NAT: כתובת ציבורית אחת להרבה מכונות"),
    nodes: { a: [80, 60, "Host A", "10.0.1.5"], c: [80, 180, "Host B", "10.0.1.6"], n: [320, 120, "NAT gateway", "198.51.100.1", { w: 150 }], t: [320, 235, "conntrack", b("0 entries", "0 רשומות"), { w: 190 }], s: [620, 120, b("Payment API", "API של תשלומים"), "203.0.113.80:443", { w: 150 }] },
    links: [["a", "n"], ["c", "n"], ["n", "t"], ["n", "s"]],
    steps: [
      { go: "a>n", say: b("Host A opens a connection from a private address. The internet can't reply to 10.0.1.5.", "Host A פותח חיבור מכתובת פרטית. האינטרנט לא יכול לענות ל-10.0.1.5."), pkt: "10.0.1.5:50000 -> 203.0.113.80:443" },
      { go: "n>t", say: b("The gateway picks a free public port and writes the pair down.", "ה-gateway בוחר port ציבורי פנוי ורושם את הזוג."), pkt: "10.0.1.5:50000  <=>  198.51.100.1:20001", set: { t: b("1 entry", "רשומה אחת") } },
      { go: "n>s", say: b("The server sees only the gateway.", "השרת רואה רק את ה-gateway."), pkt: "198.51.100.1:20001 -> 203.0.113.80:443" },
      { go: "s>n>a", say: b("The reply comes to port 20001. The table says who that is, and the address is rewritten back.", "התשובה מגיעה ל-port 20001. הטבלה אומרת מי זה, והכתובת משוכתבת חזרה."), pkt: "203.0.113.80:443 -> 10.0.1.5:50000" },
      { go: "c>n>s", say: b("Host B can use the same source port: it gets a different public one.", "Host B יכול להשתמש באותו source port: הוא מקבל port ציבורי אחר."), pkt: "198.51.100.1:20002 -> 203.0.113.80:443", set: { t: b("2 entries", "2 רשומות") } },
      { go: "c>n", drop: true, say: b("The limit: about 64,000 ports per public IP <em>toward the same destination</em>. Thousands of short connections to one API can exhaust it, and new ones fail. Reuse connections, or add IPs.", "המגבלה: בערך 64,000 ports לכל IP ציבורי <em>מול אותו יעד</em>. אלפי חיבורים קצרים ל-API אחד יכולים למצות אותה, וחיבורים חדשים נכשלים. השתמש מחדש בחיבורים, או הוסף כתובות."), pkt: "SNAT port exhaustion", set: { t: b("full", "מלא") } }
    ]
  });

  V("net-tcp-deep", {
    kind: "line",
    t: b("Distance limits a single connection", "המרחק מגביל חיבור בודד"),
    intro: b("TCP may have only one window of unacknowledged data in flight, so speed ≤ window ÷ RTT, whatever the link can do.", "ל-TCP מותר להחזיק באוויר רק window אחד של נתונים בלי אישור. לכן המהירות חסומה ב-window חלקי RTT, גם אם הקו מהיר יותר."),
    params: [{ id: "w", label: "Window (KB)", min: 64, max: 8192, step: 64, val: 64 }, { id: "l", label: b("Link (Mbit/s)", "קו (Mbit/s)"), min: 100, max: 10000, step: 100, val: 1000 }],
    x: { label: b("Round-trip time (log scale)", "Round-trip time (סקאלה לוגריתמית)"), short: "RTT", min: 1, max: 300, log: true, ticks: [1, 3, 10, 30, 100, 300], fmt: ms },
    y: { label: b("Max throughput of one connection, Mbit/s (log scale)", "throughput מרבי לחיבור אחד, Mbit/s (סקאלה לוגריתמית)"), min: 1, max: 10000, log: true, ticks: [1, 10, 100, 1000, 10000] },
    series: [{ n: b("Max throughput", "throughput מרבי"), f: (x, p) => Math.min(p.l, p.w * 1024 * 8 / (x / 1000) / 1e6) }],
    note: b("Same region is about 1 ms, US coast to coast about 60–70 ms, Europe to Australia about 250–300 ms. Packet loss lowers the line further.", "באותו region זה בערך 1 ms, מחוף לחוף בארה\"ב בערך 60–70 ms, ומאירופה לאוסטרליה בערך 250–300 ms. איבוד packets מוריד את הקו עוד יותר.")
  });
})();
