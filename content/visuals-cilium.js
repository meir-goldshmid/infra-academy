// Visual explainers for eBPF, Cilium and Kubernetes autoscaling (VPA, Karpenter). Format: CONTENT_SCHEMA.md ("Visual explainer")
window.INFRA = window.INFRA || { lessons: [], glossary: [], scenarios: [] };
INFRA.visuals = INFRA.visuals || {};
(function () {
  const b = (en, he) => ({ en, he });
  const V = (id, ...list) => { INFRA.visuals[id] = (INFRA.visuals[id] || []).concat(list); };

  V("k8s-scaling-together", {
    kind: "scene", h: 270,
    t: b("When HPA and VPA fight over the same CPU number", "כש-HPA ו-VPA רבים על אותו מספר CPU"),
    nodes: { t: [80, 60, "Traffic", b("steady", "יציב")], d: [360, 60, "Deployment", b("4 Pods × 500m", "4 Pods × 500m"), { w: 190 }], h: [620, 60, "HPA", b("target 70% CPU", "יעד 70% CPU"), { w: 150 }], v: [620, 215, "VPA", b("right-sizes requests", "מתאים requests"), { w: 150 }], m: [360, 215, "metrics-server", b("450m per Pod = 90%", "450m לכל Pod = 90%"), { w: 200 }] },
    links: [["t", "d"], ["d", "m"], ["h", "d"], ["v", "d"], ["m", "h"], ["m", "v"]],
    steps: [
      { go: ["t>d", "d>m"], say: b("Four Pods each request 500m and use 450m. HPA measures usage <em>divided by the request</em>: 90%.", "ארבעה Pods, כל אחד מבקש 500m ומשתמש ב-450m. ה-HPA מודד שימוש <em>חלקי ה-request</em>: 90%."), pkt: "450m / 500m = 90%" },
      { go: "h>d", say: b("HPA wants more Pods: 4 × 90 / 70, rounded up, is 6. The same traffic now spreads to 300m per Pod.", "ה-HPA רוצה עוד Pods: 4 × 90 / 70, מעוגל למעלה, זה 6. אותו traffic מתחלק עכשיו ל-300m לכל Pod."), pkt: "ceil(4 * 90 / 70) = 6", set: { d: "6 Pods × 500m", m: b("300m per Pod = 60%", "300m לכל Pod = 60%") } },
      { go: "v>d", say: b("VPA looks at its history, which still remembers the busy Pods, and raises the request to 600m.", "ה-VPA מסתכל על ההיסטוריה, שעדיין זוכרת את ה-Pods העמוסים, ומעלה את ה-request ל-600m."), pkt: "requests.cpu: 500m -> 600m", set: { d: "6 Pods × 600m", m: b("300m per Pod = 50%", "300m לכל Pod = 50%") } },
      { go: "h>d", drop: true, say: b("The usage didn't change, but the percentage dropped. HPA removes a Pod, each remaining one works harder, and VPA reacts again.", "השימוש לא השתנה, אבל האחוז ירד. ה-HPA מוריד Pod, כל אחד מהנותרים עובד קשה יותר, וה-VPA מגיב שוב."), pkt: "ceil(6 * 50 / 70) = 5", set: { d: "5 Pods × 600m", m: b("360m per Pod = 60%", "360m לכל Pod = 60%") } },
      { hot: ["h", "v"], say: b("The fix: give each one its own signal. HPA on requests per second or queue length, VPA on CPU and memory. Or run VPA with <code>updateMode: \"Off\"</code> and only read its advice.", "התיקון: לתת לכל אחד אות משלו. HPA לפי בקשות בשנייה או אורך תור, VPA לפי CPU וזיכרון. או להריץ VPA עם <code>updateMode: \"Off\"</code> ורק לקרוא את ההמלצות."), set: { h: b("target 100 req/s", "יעד 100 req/s") } }
    ]
  });

  V("k8s-node-autoprovisioning", {
    kind: "scene", h: 330,
    t: b("Karpenter: from a Pending Pod to a new machine, and back", "Karpenter: מ-Pod ב-Pending למכונה חדשה, ובחזרה"),
    boxes: [[425, 10, 285, 310, "Nodes"]],
    nodes: { h: [85, 60, "HPA", "3 to 6 Pods"], p: [290, 60, b("New Pods", "Pods חדשים"), "-", { w: 150 }], s: [85, 185, "Scheduler"], k: [290, 185, "Karpenter", b("NodePool rules", "כללי NodePool"), { w: 150 }], c: [290, 285, "EC2 API", "", { w: 150, h: 44 }], n1: [570, 85, "Node 1", b("requests: 95%", "requests: 95%"), { w: 200 }], n2: [570, 185, "Node 2", b("requests: 90%", "requests: 90%"), { w: 200 }], n3: [570, 280, "Node 3", "-", { w: 200 }] },
    links: [["h", "p"], ["s", "p"], ["p", "k"], ["k", "c"], ["c", "n3"], ["p", "n1"], ["k", "n2"]],
    steps: [
      { go: "h>p", say: b("Traffic grows, and HPA asks for three more Pods of 1 CPU each.", "ה-traffic גדל, וה-HPA מבקש עוד שלושה Pods של 1 CPU כל אחד."), set: { p: b("3 created", "נוצרו 3") } },
      { go: "s>p", drop: true, say: b("The scheduler adds up <em>requests</em>, not real usage. No node has a free CPU to promise, so the Pods stay Pending.", "ה-scheduler סופר <em>requests</em>, לא שימוש אמיתי. לאף node אין CPU פנוי להבטיח, אז ה-Pods נשארים ב-Pending."), pkt: "0/2 nodes are available: 2 Insufficient cpu", set: { p: "3 Pending" } },
      { go: "p>k", say: b("Karpenter sees them. It waits a moment to collect more, then reads their requests, affinity and tolerations as one group.", "Karpenter רואה אותם. הוא מחכה רגע כדי לאסוף עוד, ואז קורא את ה-requests, ה-affinity וה-tolerations שלהם כקבוצה אחת.") },
      { go: "k>c", say: b("It picks instance types that fit the group and the NodePool's limits, and asks the cloud for one directly. No node group in between.", "הוא בוחר סוגי מכונות שמתאימים לקבוצה ולמגבלות של ה-NodePool, ומבקש אחת ישירות מהענן. אין node group באמצע."), pkt: "CreateFleet: m7g.xlarge | m7i.xlarge | c7i.xlarge (4 vCPU)" },
      { go: "c>n3", say: b("The machine boots and joins the cluster. This takes about a minute, and no setting makes it zero.", "המכונה עולה ומצטרפת ל-cluster. זה לוקח בערך דקה, ואין הגדרה שהופכת את זה לאפס."), set: { n3: b("joining", "מצטרף") } },
      { hot: ["s", "p", "n3"], say: b("The <em>scheduler</em> places the Pods. Karpenter only made room.", "ה-<em>scheduler</em> משבץ את ה-Pods. Karpenter רק פינה להם מקום."), set: { n3: "requests: 80%", p: b("Running", "רצים") } },
      { go: "k>n2", dead: ["n2"], say: b("At night the traffic drops. Karpenter sees that Node 2's Pods fit elsewhere, drains it and terminates it. This is where the money is saved, and why you need a PodDisruptionBudget.", "בלילה ה-traffic יורד. Karpenter רואה שה-Pods של Node 2 נכנסים במקום אחר, מרוקן אותו וסוגר אותו. כאן נחסך הכסף, ולכן אתה צריך PodDisruptionBudget."), pkt: "consolidation: WhenEmptyOrUnderutilized", set: { n1: "requests: 60%", n2: b("removed", "הוסר"), n3: "requests: 55%", p: b("3 removed", "הוסרו 3") } }
    ]
  });

  // ================= eBPF =================
  V("ebpf-fundamentals", {
    kind: "scene", h: 340,
    t: b("From C code to a running kernel probe", "מקוד C ועד probe שרץ ב-kernel"),
    boxes: [[10, 10, 700, 110, "User space"], [10, 140, 700, 190, "Kernel"]],
    nodes: { c: [90, 75, "probe.c", "clang -target bpf", { w: 140 }], o: [290, 75, "bytecode", "probe.o"], l: [490, 75, "Loader", "bpf() syscall"], v: [490, 190, "Verifier", b("checks every path", "בודק כל מסלול"), { w: 150 }], j: [300, 190, "JIT", b("native code", "קוד מכונה")], h: [110, 190, "Hook", "sys_enter_execve", { w: 150 }], m: [300, 290, "Map", b("empty", "ריק"), { w: 150 }], ev: [110, 290, b("Some process", "תהליך כלשהו"), "execve()", { w: 150 }] },
    links: [["c", "o"], ["o", "l"], ["l", "v"], ["v", "j"], ["j", "h"], ["ev", "h"], ["h", "m"], ["m", "l"]],
    steps: [
      { go: "c>o>l", say: b("You write restricted C. clang compiles it to eBPF bytecode: instructions for a small virtual machine, not for your CPU.", "אתה כותב C מוגבל. clang מקמפל אותו ל-bytecode של eBPF: הוראות למכונה וירטואלית קטנה, לא ל-CPU שלך.") },
      { go: "l>v", say: b("The loader hands the bytecode to the kernel with one syscall.", "ה-loader מוסר את ה-bytecode ל-kernel עם syscall אחד."), pkt: "bpf(BPF_PROG_LOAD, ...)" },
      { hot: ["v"], say: b("The verifier walks the possible paths: every loop must end, every pointer must be checked before use. This is what makes it safe to run inside the kernel.", "ה-verifier עובר על המסלולים האפשריים: כל לולאה חייבת להסתיים, וכל pointer חייב להיבדק לפני שימוש. זה מה שהופך את ההרצה בתוך ה-kernel לבטוחה.") },
      { go: "v>l", drop: true, say: b("Missed a NULL check? The program is rejected at load time with a log. Nothing ran, nothing crashed.", "שכחת בדיקת NULL? התוכנית נדחית כבר בטעינה, עם log. שום דבר לא רץ ושום דבר לא קרס."), pkt: "R0 invalid mem access 'map_value_or_null'" },
      { go: "v>j>h", say: b("Accepted programs are compiled to native instructions and attached to a hook, here the execve tracepoint.", "תוכנית שאושרה מתורגמת להוראות מכונה ומתחברת ל-hook, כאן ל-tracepoint של execve.") },
      { go: "ev>h>m", say: b("Any process calls execve. Your program runs right there, in well under a microsecond, and adds to a map.", "תהליך כלשהו קורא ל-execve. התוכנית שלך רצה במקום, הרבה פחות ממיקרו-שנייה, ומעדכנת map."), pkt: "counts[pid] += 1", set: { m: "pid 4211: 1" } },
      { go: "m>l", say: b("Your tool reads the map whenever it likes. Only the summary crosses to user space, not every event: that's why it's cheap.", "הכלי שלך קורא את ה-map מתי שנוח לו. רק הסיכום עובר ל-user space, לא כל אירוע, ולכן זה זול.") }
    ]
  });

  V("ebpf-ecosystem", {
    kind: "scene", h: 300,
    t: b("One packet in, five places to hook it", "packet אחד נכנס, חמישה מקומות להתחבר אליו"),
    nodes: { n: [75, 60, "NIC"], x: [235, 60, "XDP", b("in the driver", "ב-driver")], t: [415, 60, "tc ingress", b("packet + metadata", "packet ו-metadata"), { w: 150 }], k: [620, 60, b("TCP/IP stack", "TCP/IP stack"), "kprobes", { w: 140 }], s: [620, 170, "Socket", "sockops, cgroup", { w: 140 }], a: [415, 170, b("Application", "האפליקציה"), "uprobes", { w: 150 }], y: [415, 265, "Syscalls", "tracepoints, LSM", { w: 150 }], d: [235, 170, "XDP_DROP", "-"] },
    links: [["n", "x"], ["x", "t"], ["x", "d"], ["t", "k"], ["k", "s"], ["s", "a"], ["a", "y"]],
    steps: [
      { go: "n>x", say: b("XDP sees the packet first, before the kernel allocates anything for it. Millions of packets per second per core.", "ה-XDP רואה את ה-packet ראשון, לפני שה-kernel מקצה בשבילו משהו. מיליוני packets בשנייה לכל ליבה.") },
      { go: "x>d", drop: true, say: b("That makes it the place to drop a DDoS: refusing a packet here costs almost nothing.", "לכן זה המקום להפיל DDoS: לסרב ל-packet כאן כמעט לא עולה כלום."), set: { d: "DDoS" } },
      { go: "x>t", say: b("At tc, the kernel has wrapped the packet with metadata. Cilium does most of its work here: policy, load balancing, redirects. It also works on the way out, where XDP doesn't.", "ב-tc ה-kernel כבר עטף את ה-packet ב-metadata. רוב העבודה של Cilium קורית כאן: policy, load balancing והפניות. זה עובד גם ביציאה, ו-XDP לא.") },
      { go: "t>k>s", say: b("Deeper in, kprobes watch kernel functions such as retransmits, and socket hooks see connections instead of packets.", "עמוק יותר, kprobes צופים בפונקציות של ה-kernel כמו retransmits, ו-hooks של sockets רואים חיבורים במקום packets."), pkt: "kprobe:tcp_retransmit_skb" },
      { go: "s>a", say: b("Uprobes attach to functions in the program itself. Attach to the TLS library and you see the text before it is encrypted, without changing the app.", "ה-uprobes מתחברים לפונקציות בתוכנית עצמה. חיבור לספריית ה-TLS מראה את הטקסט לפני ההצפנה, בלי לשנות את האפליקציה."), pkt: "uprobe:libssl:SSL_write" },
      { go: "a>y", say: b("Security tools sit on syscalls and LSM hooks. Falco reports a shell in a container; Tetragon can also kill it.", "כלי אבטחה יושבים על syscalls ועל LSM hooks. Falco מדווח על shell בתוך container, ו-Tetragon יכול גם להרוג אותו."), pkt: "execve(\"/bin/sh\")" }
    ]
  });

  V("staff-ebpf-cilium", {
    kind: "line", after: 1,
    t: b("Finding a Service: a list against a hash table", "למצוא Service: רשימה מול hash table"),
    intro: b("How many rules does the first packet of a connection pass before it finds its Service?", "כמה חוקים עובר ה-packet הראשון של חיבור עד שהוא מוצא את ה-Service שלו?"),
    x: { label: b("Services in the cluster (log scale)", "כמה Services יש ב-cluster (סקאלה לוגריתמית)"), short: "Services", min: 10, max: 10000, log: true, ticks: [10, 100, 1000, 10000] },
    y: { label: b("Entries checked, on average (log scale)", "רשומות שנבדקות בממוצע (סקאלה לוגריתמית)"), min: 1, max: 10000, log: true, ticks: [1, 10, 100, 1000, 10000] },
    series: [{ n: b("kube-proxy, iptables mode", "kube-proxy במצב iptables"), f: (n) => n / 2 }, { n: b("Hash lookup (Cilium eBPF)", "חיפוש ב-hash (Cilium eBPF)"), f: () => 1 }],
    note: b("Counts of checks, not milliseconds. Later packets skip the list thanks to conntrack. kube-proxy's nftables mode also uses a map and stays flat.", "מספר בדיקות, לא אלפיות שנייה. ה-packets הבאים מדלגים על הרשימה בזכות conntrack. גם מצב nftables של kube-proxy משתמש ב-map ונשאר שטוח.")
  });

  // ================= Cilium =================
  V("cilium-datapath", {
    kind: "scene", h: 350,
    t: b("Follow one packet through Cilium", "לעקוב אחרי packet אחד דרך Cilium"),
    intro: b("A frontend Pod calls http://orders. The right Pod is on another node.", "Pod של frontend קורא ל-http://orders. ה-Pod המתאים נמצא ב-node אחר."),
    boxes: [[10, 10, 335, 270, "Node 1"], [375, 10, 335, 270, "Node 2"]],
    nodes: { a: [90, 75, "frontend", "10.0.1.15", { w: 130 }], s: [260, 75, "Socket LB", "cgroup hook", { w: 130 }], t: [90, 170, "tc / netkit", b("on the Pod's device", "על ההתקן של ה-Pod"), { w: 140 }], m: [260, 170, "BPF maps", "lb, ct, policy", { w: 130 }], e1: [175, 247, "eth0", "", { w: 100, h: 40 }], e2: [540, 247, "eth0", "", { w: 100, h: 40 }], t2: [460, 160, b("Policy check", "בדיקת policy"), "tc", { w: 130 }], z: [630, 75, "orders", "10.0.2.30", { w: 130 }], net: [360, 325, b("Network", "הרשת"), "", { w: 120, h: 40 }] },
    links: [["a", "s"], ["s", "m"], ["a", "t"], ["t", "m"], ["t", "e1"], ["e1", "net"], ["net", "e2"], ["e2", "t2"], ["t2", "z"]],
    steps: [
      { go: "a>s", say: b("The app calls connect() to the Service IP. Cilium catches the <em>system call</em>, before any packet exists.", "האפליקציה קוראת ל-connect() מול ה-IP של ה-Service. Cilium תופס את ה-<em>system call</em>, עוד לפני שקיים packet."), pkt: "connect(10.96.0.42:80)" },
      { go: "s>m>s>a", say: b("One hash lookup picks a backend and the socket is rewritten. From here on the app talks straight to a Pod IP: no per-packet NAT.", "חיפוש אחד ב-hash בוחר backend וה-socket משוכתב. מכאן האפליקציה מדברת ישירות עם IP של Pod, בלי NAT לכל packet."), pkt: "connect(10.0.2.30:8080)" },
      { go: "a>t>m", say: b("The packet leaves the Pod and meets the eBPF program on its device. It checks conntrack, and for a new connection, the egress policy.", "ה-packet יוצא מה-Pod ופוגש את תוכנית ה-eBPF על ההתקן שלו. היא בודקת conntrack, ובחיבור חדש גם את ה-egress policy."), pkt: "identity 4211 -> identity 9921 : ALLOWED" },
      { go: "t>e1", say: b("With eBPF host routing it is redirected straight to eth0, skipping the node's iptables and much of its network stack.", "עם eBPF host routing הוא מופנה ישר ל-eth0, ומדלג על ה-iptables ועל רוב ה-network stack של ה-node."), pkt: "bpf_redirect_neigh()" },
      { go: "e1>net>e2", say: b("Tunnel mode wraps it in VXLAN, with the sender's identity inside the header. Native routing sends it as it is, and the receiver looks the identity up by IP.", "במצב tunnel הוא נעטף ב-VXLAN, וזהות השולח נמצאת בתוך ה-header. ב-native routing הוא נשלח כמו שהוא, והמקבל מוצא את הזהות לפי ה-IP."), pkt: "VXLAN (UDP 8472) VNI = 4211" },
      { go: "e2>t2>z", say: b("On Node 2 the ingress policy of orders decides again. Allowed, so it is delivered. The whole path is programs and maps.", "ב-Node 2 ה-ingress policy של orders מחליט שוב. מותר, אז ה-packet נמסר. כל הדרך היא תוכניות ו-maps."), pkt: "hubble: frontend -> orders:8080  FORWARDED" }
    ]
  });

  V("cilium-network-policy", {
    kind: "scene", h: 340,
    t: b("Identity: why policy survives a Pod restart", "Identity: למה ה-policy שורד restart של Pod"),
    nodes: { f: [90, 80, "frontend", "10.0.1.15", { w: 140 }], x: [90, 250, "batch", "10.0.1.99", { w: 140 }], ip: [350, 80, "ipcache", b("IP to identity", "מ-IP ל-identity"), { w: 170 }], p: [350, 250, "Policy map", b("for orders", "של orders"), { w: 170 }], o: [620, 165, "orders", "identity 9921", { w: 140 }] },
    links: [["f", "ip"], ["x", "ip"], ["ip", "p"], ["p", "o"]],
    steps: [
      { hot: ["f", "x"], say: b("Cilium gives every distinct set of security labels a number. All frontend Pods in the cluster share one identity, however many there are.", "Cilium נותן מספר לכל צירוף של labels שרלוונטיים לאבטחה. כל ה-Pods של frontend ב-cluster חולקים identity אחד, לא משנה כמה הם."), pkt: "app=frontend, ns=shop -> 4211\napp=batch, ns=shop    -> 5077", set: { f: "identity 4211", x: "identity 5077" } },
      { go: "f>ip>p>o", say: b("A packet from frontend arrives. Its IP turns into 4211, and the policy map of orders has an entry for 4211 on port 8080.", "מגיע packet מ-frontend. ה-IP שלו הופך ל-4211, וב-policy map של orders יש רשומה ל-4211 על port 8080."), pkt: "{identity 4211, 8080/TCP} -> ALLOW" },
      { go: "x>ip>p", drop: true, say: b("batch has no entry. orders is selected by a policy, so anything not listed is dropped. The caller sees a timeout, not a refusal.", "ל-batch אין רשומה. על orders חל policy, אז כל מה שלא ברשימה נזרק. מי שקורא רואה timeout ולא סירוב."), pkt: "{identity 5077, 8080/TCP} -> no match: Policy denied" },
      { hot: ["f", "ip"], say: b("frontend is redeployed and gets a new IP. Only the ipcache changes. The policy maps stay as they are, on every node.", "ה-frontend עובר deploy ומקבל IP חדש. רק ה-ipcache משתנה. ה-policy maps נשארים כמו שהם, בכל ה-nodes."), pkt: "10.0.3.71 -> 4211", set: { f: b("new IP, still 4211", "IP חדש, עדיין 4211") } },
      { hot: ["f"], dead: ["p"], say: b("The trap: a label that is unique per Pod creates an identity per Pod. Thousands of identities fill the policy maps. Exclude such labels from identity.", "המלכודת: label ייחודי לכל Pod יוצר identity לכל Pod. אלפי identities ממלאים את ה-policy maps. הוצא labels כאלה מה-identity."), pkt: "run-id=8f3a... -> 5078, 5079, 5080, ..." }
    ]
  }, {
    kind: "scene", h: 330, after: 4,
    t: b("toFQDNs: a firewall rule written as a name", "toFQDNs: חוק firewall שכתוב כשם"),
    nodes: { a: [90, 165, "orders", b("egress policy", "egress policy"), { w: 140 }], d: [320, 55, "DNS proxy", b("in the Cilium agent", "בתוך ה-agent של Cilium"), { w: 170 }], c: [590, 55, "CoreDNS"], m: [320, 270, b("Allowed IPs", "כתובות מותרות"), b("empty", "ריק"), { w: 190 }], s: [610, 165, "api.stripe.com", "198.51.100.20", { w: 150 }], e: [610, 270, "evil.example", "203.0.113.66", { w: 150 }] },
    links: [["a", "d"], ["d", "c"], ["d", "m"], ["a", "m"], ["m", "s"], ["m", "e"]],
    steps: [
      { go: "a>d>c", say: b("Packets carry IPs, not names. So Cilium has to watch the DNS question: a DNS rule sends it through the agent's proxy.", "ב-packets יש כתובות IP, לא שמות. לכן Cilium חייב לראות את שאילתת ה-DNS: חוק DNS מעביר אותה דרך ה-proxy של ה-agent."), pkt: "A? api.stripe.com" },
      { go: "c>d>m", say: b("The answer matches the policy's name, so its IPs are added to the allowed set before the app gets the reply.", "התשובה מתאימה לשם שב-policy, אז הכתובות שלה נכנסות לרשימה המותרת עוד לפני שהאפליקציה מקבלת תשובה."), pkt: "198.51.100.20", set: { m: "198.51.100.20" } },
      { go: "a>m>s", say: b("The connection is allowed, now by IP.", "החיבור מאושר, עכשיו לפי IP."), pkt: "198.51.100.20:443 -> ALLOW" },
      { go: "a>m", drop: true, say: b("Connecting to another address, even one typed by hand, isn't in the set: dropped.", "חיבור לכתובת אחרת, גם אם הקלידו אותה ידנית, לא ברשימה: נזרק."), pkt: "203.0.113.66:443 -> DROP" },
      { go: "a>d", drop: true, dead: ["d"], say: b("Forget the DNS rule and Cilium never learns any IP, so everything to that name is dropped. It's the most common toFQDNs mistake.", "שכחת את חוק ה-DNS? Cilium לא לומד אף IP, וכל מה שהולך לשם הזה נזרק. זו הטעות הכי נפוצה עם toFQDNs."), set: { m: b("empty", "ריק") } }
    ]
  });

  V("cilium-edge-multicluster", {
    kind: "scene", h: 300,
    t: b("Egress gateway: one fixed IP for the partner's allow-list", "Egress gateway: כתובת קבועה אחת בשביל ה-allow-list של השותף"),
    boxes: [[10, 10, 470, 280, "Cluster"]],
    nodes: { a: [100, 85, "payments", b("on Node 1", "על Node 1"), { w: 140 }], o: [100, 215, "web", b("on Node 2", "על Node 2"), { w: 140 }], g: [370, 85, "Gateway node", "10.168.60.100", { w: 160 }], n: [370, 215, b("Its own node", "ה-node שלו"), "192.168.0.12", { w: 160 }], p: [620, 85, b("Partner bank", "בנק שותף"), b("allows one IP", "מאשר IP אחד"), { w: 150 }], i: [620, 215, "Internet"] },
    links: [["a", "g"], ["g", "p"], ["o", "n"], ["n", "i"]],
    steps: [
      { go: "o>n>i", say: b("Normally a Pod leaves the cluster with the IP of the node it happens to run on. After a reschedule, that IP changes.", "בדרך כלל Pod יוצא מה-cluster עם ה-IP של ה-node שעליו הוא רץ במקרה. אחרי reschedule ה-IP הזה משתנה."), pkt: "src 192.168.0.12" },
      { go: "a>g", say: b("An egress policy selects the payments Pods and a destination range. Their traffic is sent to the gateway node first.", "ה-egress policy בוחר את ה-Pods של payments וטווח יעד. ה-traffic שלהם נשלח קודם ל-gateway node."), pkt: "CiliumEgressGatewayPolicy: app=payments, 203.0.113.0/24" },
      { go: "g>p", say: b("The gateway replaces the source with its egress IP. The bank always sees the same address.", "ה-gateway מחליף את המקור ב-egress IP שלו. הבנק תמיד רואה את אותה כתובת."), pkt: "src 10.168.60.100  dst 203.0.113.9:443" },
      { go: "a>g", drop: true, dead: ["g"], say: b("If no node matches the gateway selector, the traffic is dropped, not sent out another way. Losing a gateway also breaks its open connections.", "אם אף node לא מתאים ל-selector של ה-gateway, ה-traffic נזרק ולא יוצא בדרך אחרת. נפילה של gateway גם שוברת את החיבורים הפתוחים דרכו.") },
      { go: "a>g", say: b("And a new Pod can send its first packets <em>before</em> the policy reaches it, with the wrong source IP. Make the app retry.", "ובנוסף, Pod חדש יכול לשלוח את ה-packets הראשונים <em>לפני</em> שה-policy הגיע אליו, עם IP מקור לא נכון. דאג שהאפליקציה תעשה retry.") }
    ]
  }, {
    kind: "scene", h: 330, after: 3,
    t: b("Cluster Mesh: one Service, two clusters", "Cluster Mesh: Service אחד, שני clusters"),
    boxes: [[10, 10, 335, 310, "Cluster A · id 1"], [375, 10, 335, 310, "Cluster B · id 2"]],
    nodes: { f: [90, 85, "frontend"], s: [255, 85, "orders", b("global Service", "Service גלובלי"), { w: 140 }], a1: [90, 215, "orders-a1", "10.1.0.8"], a2: [255, 215, "orders-a2", "10.1.4.2"], b1: [460, 215, "orders-b1", "10.2.0.5"], b2: [625, 215, "orders-b2", "10.2.3.9"], m: [540, 85, "clustermesh-apiserver", b("shares state", "משתף מצב"), { w: 190 }] },
    links: [["f", "s"], ["s", "a1"], ["s", "a2"], ["s", "b1"], ["s", "b2"], ["m", "s"]],
    steps: [
      { go: "m>s", say: b("The same Service exists in both clusters with one annotation. Agents in A read B's Pods and identities from B's clustermesh-apiserver.", "אותו Service קיים בשני ה-clusters עם annotation אחד. ה-agents ב-A קוראים את ה-Pods ואת ה-identities של B מה-clustermesh-apiserver שלו."), pkt: "service.cilium.io/global: \"true\"" },
      { go: ["f>s", "s>a1", "s>a2", "s>b1", "s>b2"], say: b("By default, traffic spreads over the Pods of both clusters, directly from Pod to Pod. No gateway in the middle, so the PodCIDRs must not overlap.", "כברירת מחדל ה-traffic מתחלק בין ה-Pods של שני ה-clusters, ישירות מ-Pod ל-Pod. אין gateway באמצע, ולכן אסור ל-PodCIDRs לחפוף.") },
      { go: ["f>s", "s>a1", "s>a2"], say: b("Usually you prefer local Pods, to avoid cross-region latency and cost, and keep the other cluster as a backup.", "בדרך כלל עדיפים Pods מקומיים, כדי לחסוך latency ועלות בין regions, וה-cluster השני נשאר גיבוי."), pkt: "service.cilium.io/affinity: \"local\"" },
      { go: ["f>s", "s>b1", "s>b2"], dead: ["a1", "a2"], say: b("All local Pods fail a bad release. Traffic moves to cluster B, with the same Service name and no DNS change.", "כל ה-Pods המקומיים נפלו בגלל גרסה גרועה. ה-traffic עובר ל-cluster B, עם אותו שם Service ובלי שינוי DNS.") }
    ]
  });

  V("cilium-operations", {
    kind: "scene", h: 330,
    t: b("What still works while the agent is down?", "מה ממשיך לעבוד כשה-agent למטה?"),
    boxes: [[10, 10, 440, 310, b("One node", "node אחד")]],
    nodes: { a: [100, 80, "Pod A"], k: [330, 80, b("eBPF in the kernel", "eBPF ב-kernel"), b("programs + maps", "תוכניות ו-maps"), { w: 190 }], g: [330, 185, "cilium-agent", "running", { w: 190 }], v: [330, 280, "DNS proxy", b("part of the agent", "חלק מה-agent"), { w: 190 }], z: [620, 80, "Pod B"], api: [620, 185, "API server"], n: [100, 185, b("New Pod", "Pod חדש"), "-"], w: [620, 280, "CoreDNS", "", { w: 130 }] },
    links: [["a", "k"], ["k", "z"], ["api", "g"], ["g", "k"], ["n", "g"], ["a", "v"], ["v", "w"]],
    steps: [
      { go: "api>g>k", say: b("Normal: the agent turns Kubernetes objects into eBPF programs and map entries. It writes the rules, the kernel applies them.", "מצב רגיל: ה-agent הופך אובייקטים של Kubernetes לתוכניות eBPF ולרשומות ב-maps. הוא כותב את החוקים, ה-kernel מפעיל אותם.") },
      { go: "a>k>z", dead: ["g"], say: b("The agent crashes or is being upgraded. Existing L3/L4 traffic keeps flowing, because the programs and maps stay in the kernel.", "ה-agent קרס או נמצא בשדרוג. ה-traffic הקיים ב-L3/L4 ממשיך לזרום, כי התוכניות וה-maps נשארים ב-kernel."), set: { g: b("down", "למטה") } },
      { go: "api>g", drop: true, dead: ["g"], say: b("But the rules are frozen. New policies and new backends don't reach this node, so it can keep sending to Pods that no longer exist.", "אבל החוקים קפואים. policies ו-backends חדשים לא מגיעים ל-node הזה, והוא עלול להמשיך לשלוח ל-Pods שכבר לא קיימים.") },
      { go: "n>g", drop: true, dead: ["g"], say: b("New Pods on the node get stuck: the CNI plugin needs the agent to give them an IP.", "Pods חדשים על ה-node נתקעים: ה-CNI plugin צריך את ה-agent כדי לתת להם IP."), pkt: "FailedCreatePodSandBox", set: { n: "ContainerCreating" } },
      { go: "a>v", drop: true, dead: ["g", "v"], say: b("By default the DNS proxy lives inside the agent, so Pods with DNS rules can't resolve names until it returns.", "כברירת מחדל ה-DNS proxy חי בתוך ה-agent, אז Pods עם חוקי DNS לא מצליחים לפתור שמות עד שהוא חוזר.") },
      { go: ["g>k", "a>k>z"], say: b("It's back: it restores its state, catches up with the API server, and updates only what changed. This is why you roll it node by node.", "הוא חזר: משחזר את המצב, משלים פערים מול ה-API server ומעדכן רק את מה שהשתנה. לכן משדרגים node אחרי node."), set: { g: "running", n: "Running" } }
    ]
  });
})();
