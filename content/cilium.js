/* Cilium series: datapath, network policy, egress/BGP/multi-cluster, operations. Checked against the Cilium 1.20 docs.
   The eBPF basics are in content/ebpf.js, the short Cilium overview in staff-ebpf-cilium. Animated diagrams: content/visuals-cilium.js */
window.INFRA = window.INFRA || { lessons: [], glossary: [], scenarios: [] };
(function () {
const b = (en, he) => ({ en, he });
const pre = (s) => "<pre>" + s.trim().replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;") + "</pre>";
const sec = (hEn, hHe, en, he) => ({ h: b(hEn, hHe), body: b(en, he) });
const G = (term, lesson, en, he, aliases) => INFRA.glossary.push({ term, track: "kubernetes", lesson, def: b(en, he), ...(aliases ? { aliases } : {}) });

// ------------------------------------------------------------------ 1. datapath
const DP_VALUES = pre(`
# values.yaml: native routing, no kube-proxy
kubeProxyReplacement: true
k8sServiceHost: api.prod.internal   # the agent must reach the API server without kube-proxy
k8sServicePort: 6443
routingMode: native                 # default is tunnel
ipv4NativeRoutingCIDR: 10.0.0.0/8   # inside this range: no masquerading
bpf:
  masquerade: true                  # needed for eBPF host routing
`);
const DP_STATUS = pre(`
$ kubectl -n kube-system exec ds/cilium -- cilium-dbg status --verbose
KubeProxyReplacement:   True   [eth0 192.168.0.11 (Direct Routing)]
Routing:                Network: Native   Host: BPF
Masquerading:           BPF   [eth0]   10.0.0.0/8
`);
INFRA.lessons.push({
  id: "cilium-datapath", track: "kubernetes", order: 150, icon: "🐝", level: 3, minutes: 14,
  title: b("Cilium Datapath: Follow a Packet", "ה-datapath של Cilium: לעקוב אחרי packet"),
  tldr: b("Cilium replaces kube-proxy and most of the node's iptables path with eBPF programs at three points: the socket (pick a Service backend at connect time), the Pod's device (policy and forwarding) and the NIC (traffic from outside). The state lives in kernel maps. The two choices that matter most are tunnel or native routing, and whether host routing really runs in eBPF.",
          "Cilium מחליף את kube-proxy ואת רוב מסלול ה-iptables של ה-node בתוכניות eBPF בשלוש נקודות: ה-socket (בחירת backend כבר ב-connect), ההתקן של ה-Pod (policy והעברה) וכרטיס הרשת (traffic מבחוץ). ה-state נשמר ב-maps בתוך ה-kernel. שתי ההחלטות החשובות הן tunnel או native routing, והאם ה-host routing באמת רץ ב-eBPF."),
  analogy: b("The classic path is a mail room where every letter goes past a wall of sticky notes, read from the top, until one matches. Cilium moves the decision to the sender's desk: you write \"Orders department\" on the envelope, and a clerk with an indexed phone book immediately replaces it with a real room number. Nobody has to look at the wall again.",
             "המסלול הקלאסי הוא חדר דואר שבו כל מכתב עובר מול קיר של פתקים, שנקראים מלמעלה למטה, עד שאחד מתאים. Cilium מעביר את ההחלטה לשולחן של השולח: אתה כותב על המעטפה \"מחלקת הזמנות\", ופקיד עם ספר טלפונים ממוין מחליף את זה מיד במספר חדר אמיתי. אף אחד לא צריך להסתכל שוב על הקיר."),
  sections: [
    sec("The parts, and who is in the packet's path", "הרכיבים, ומי באמת במסלול של ה-packet",
      `<table><tr><th>Component</th><th>Job</th><th>In the packet path?</th></tr><tr><td><code>cilium-agent</code> (DaemonSet)</td><td>Turns Pods, Services and policies into eBPF programs and map entries</td><td>No, except the DNS proxy</td></tr><tr><td><code>cilium-cni</code></td><td>Called when a Pod is created: device, IP, programs</td><td>No</td></tr><tr><td>Cilium Operator</td><td>Cluster-wide chores, such as giving PodCIDRs to nodes</td><td>No</td></tr><tr><td>Envoy</td><td>L7 policy, Ingress, Gateway API</td><td>Only for L7 traffic</td></tr><tr><td>eBPF programs and maps</td><td>Forwarding, load balancing, L3/L4 policy</td><td><strong>Yes, all of it</strong></td></tr><tr><td>Hubble</td><td>Flow visibility, read from the datapath's events</td><td>No</td></tr></table><p>Remember the split: user space <em>decides</em>, the kernel <em>acts</em>. That explains most failure behaviour later on.</p>`,
      `<table><tr><th>רכיב</th><th>תפקיד</th><th>במסלול של ה-packet?</th></tr><tr><td><code>cilium-agent</code> (DaemonSet)</td><td>הופך Pods, Services ו-policies לתוכניות eBPF ולרשומות ב-maps</td><td>לא, חוץ מה-DNS proxy</td></tr><tr><td><code>cilium-cni</code></td><td>נקרא כשנוצר Pod: התקן, IP, תוכניות</td><td>לא</td></tr><tr><td>Cilium Operator</td><td>עבודות ברמת ה-cluster, כמו חלוקת PodCIDRs ל-nodes</td><td>לא</td></tr><tr><td>Envoy</td><td>L7 policy, Ingress, Gateway API</td><td>רק ל-traffic של L7</td></tr><tr><td>תוכניות eBPF ו-maps</td><td>העברה, load balancing, policy ב-L3/L4</td><td><strong>כן, הכול</strong></td></tr><tr><td>Hubble</td><td>נראות של flows, מתוך האירועים של ה-datapath</td><td>לא</td></tr></table><p>זכור את החלוקה: ה-user space <em>מחליט</em>, ה-kernel <em>מבצע</em>. זה מסביר כמעט כל התנהגות בזמן תקלה.</p>`),
    sec("Services without kube-proxy", "Services בלי kube-proxy",
      `<p><strong>Inside the cluster</strong> Cilium hooks the <code>connect()</code> system call. A hash lookup replaces the Service IP with a Pod IP in the socket itself, so there is no NAT per packet. This also means a packet capture on the Pod's interface shows the Pod IP, not the ClusterIP. Don't be surprised.</p><p><strong>From outside</strong> (NodePort, LoadBalancer) the work is done on the NIC, at tc or XDP. Two settings matter:</p><table><tr><th>Setting</th><th>Default</th><th>Alternative</th></tr><tr><td><code>loadBalancer.mode</code></td><td><code>snat</code>: replies go back through the first node, and the backend doesn't see the client IP</td><td><code>dsr</code>: the backend's node replies directly to the client and keeps its IP. Some cloud networks drop such packets: test it</td></tr><tr><td><code>loadBalancer.algorithm</code></td><td><code>random</code></td><td><code>maglev</code>: consistent hashing, so connections survive the loss of a load-balancing node. Table size 16381 by default</td></tr></table>`,
      `<p><strong>בתוך ה-cluster</strong> Cilium מתחבר ל-system call של <code>connect()</code>. חיפוש ב-hash מחליף את ה-IP של ה-Service ב-IP של Pod בתוך ה-socket עצמו, אז אין NAT לכל packet. המשמעות היא גם ש-packet capture על הממשק של ה-Pod מראה את ה-IP של ה-Pod ולא את ה-ClusterIP. אל תופתע.</p><p><strong>מבחוץ</strong> (NodePort, LoadBalancer) העבודה נעשית על כרטיס הרשת, ב-tc או ב-XDP. שתי הגדרות חשובות:</p><table><tr><th>הגדרה</th><th>ברירת מחדל</th><th>חלופה</th></tr><tr><td><code>loadBalancer.mode</code></td><td><code>snat</code>: התשובות חוזרות דרך ה-node הראשון, וה-backend לא רואה את ה-IP של ה-client</td><td><code>dsr</code>: ה-node של ה-backend עונה ישירות ל-client וה-IP נשמר. יש רשתות ענן שזורקות packets כאלה, אז תבדוק</td></tr><tr><td><code>loadBalancer.algorithm</code></td><td><code>random</code></td><td><code>maglev</code>: consistent hashing, כך שחיבורים שורדים נפילה של node שעושה load balancing. גודל הטבלה הוא 16381 כברירת מחדל</td></tr></table>`),
    sec("Tunnel or native routing", "Tunnel או native routing",
      `<table><tr><th></th><th>Tunnel (default)</th><th>Native routing</th></tr><tr><td>How</td><td>Pod packets are wrapped in VXLAN (UDP 8472) or Geneve (UDP 6081)</td><td>Pod packets go out as they are</td></tr><tr><td>The network must</td><td>Only connect node to node</td><td>Know where each PodCIDR lives: cloud routes, ENI mode, BGP, or one shared L2</td></tr><tr><td>Cost</td><td>About 50 bytes per packet</td><td>None</td></tr><tr><td>Choose it when</td><td>You don't control the network, or just want it to work</td><td>You want top throughput or real Pod IPs in the VPC</td></tr></table>${DP_VALUES}<blockquote>⚠️ Production tip: the typical tunnel outage is a firewall that blocks UDP 8472 between some nodes. Small clusters look fine, because Pods on the same node still talk. Run <code>cilium-health status</code> inside an agent: it probes every node.</blockquote>`,
      `<table><tr><th></th><th>Tunnel (ברירת מחדל)</th><th>Native routing</th></tr><tr><td>איך</td><td>ה-packets של ה-Pods נעטפים ב-VXLAN (UDP 8472) או ב-Geneve (UDP 6081)</td><td>ה-packets יוצאים כמו שהם</td></tr><tr><td>הרשת צריכה</td><td>רק לחבר בין node ל-node</td><td>לדעת איפה נמצא כל PodCIDR: routes בענן, מצב ENI, BGP, או L2 משותף</td></tr><tr><td>מחיר</td><td>בערך 50 bytes לכל packet</td><td>אין</td></tr><tr><td>מתי לבחור</td><td>אין לך שליטה ברשת, או שאתה רק רוצה שזה יעבוד</td><td>אתה רוצה throughput מרבי או כתובות Pod אמיתיות ב-VPC</td></tr></table>${DP_VALUES}<blockquote>⚠️ טיפ לייצור: התקלה האופיינית ב-tunnel היא firewall שחוסם UDP 8472 בין חלק מה-nodes. ב-cluster קטן הכול נראה תקין, כי Pods על אותו node עדיין מדברים. הרץ <code>cilium-health status</code> בתוך agent: הוא בודק את כל ה-nodes.</blockquote>`),
    sec("Is the fast path really on?", "האם המסלול המהיר באמת פעיל?",
      `<p>You can install Cilium and still pass through iptables. <strong>eBPF host routing</strong> needs both eBPF kube-proxy replacement and eBPF masquerading. If one is missing, the agent quietly uses the old path. Check it:</p>${DP_STATUS}<p><code>Host: Legacy</code> means the slow path. Further up the ladder:</p><ul><li><strong>netkit</strong> (<code>bpf.datapathMode: netkit</code>, kernel 6.8 or newer, still beta) replaces the veth pair and removes most of the cost of the Pod's network namespace. It isn't an in-place change.</li><li><strong>BIG TCP</strong> raises throughput on 100 Gbit links. It needs native routing, no encryption, and a supported NIC.</li><li><strong>XDP acceleration</strong> handles NodePort traffic in the driver.</li></ul><blockquote>💡 Real world: GKE Dataplane V2 and Azure CNI Powered by Cilium run this datapath, but the provider owns the configuration. You usually can't turn these switches yourself.</blockquote>`,
      `<p>אפשר להתקין Cilium ועדיין לעבור דרך iptables. <strong>eBPF host routing</strong> דורש גם kube-proxy replacement ב-eBPF וגם masquerading ב-eBPF. אם אחד חסר, ה-agent עובר בשקט למסלול הישן. ככה בודקים:</p>${DP_STATUS}<p>אם כתוב <code>Host: Legacy</code>, אתה במסלול האיטי. השלבים הבאים בסולם:</p><ul><li><strong>netkit</strong> (<code>bpf.datapathMode: netkit</code>, דורש kernel 6.8 ומעלה, עדיין beta) מחליף את ה-veth pair ומוריד את רוב העלות של ה-network namespace. אי אפשר להחליף אליו על cluster חי בלי החלפת Pods.</li><li><strong>BIG TCP</strong> מעלה throughput בקווים של 100 Gbit. הוא דורש native routing, בלי הצפנה, וכרטיס רשת נתמך.</li><li><strong>XDP acceleration</strong> מטפל ב-traffic של NodePort כבר ב-driver.</li></ul><blockquote>💡 מהשטח: GKE Dataplane V2 ו-Azure CNI Powered by Cilium מריצים את ה-datapath הזה, אבל ההגדרות בידי הספק. בדרך כלל אין לך גישה למתגים האלה.</blockquote>`),
    sec("Maps have a size", "ל-maps יש גודל",
      `<p>Every map is allocated with a limit. When it's full, behaviour changes suddenly:</p><table><tr><th>Map</th><th>Default limit</th><th>When it fills</th></tr><tr><td>Connection tracking</td><td>512k TCP, 256k other, per node</td><td>Old entries are pushed out or new connections fail</td></tr><tr><td>NAT</td><td>512k per node</td><td>Outgoing connections fail</td></tr><tr><td>Policy</td><td>16k entries <strong>per Pod</strong></td><td>Rules can't be installed: allowed traffic is dropped</td></tr><tr><td>Services and backends</td><td>64k each</td><td>New Services don't work on that node</td></tr></table><p>The metric is <code>cilium_bpf_map_pressure</code>, from 0 to 1. Alert at 0.8. On big nodes, <code>bpf.mapDynamicSizeRatio</code> sizes the connection maps from the node's memory.</p>`,
      `<p>כל map נוצר עם מגבלת גודל. כשהוא מתמלא ההתנהגות משתנה בבת אחת:</p><table><tr><th>Map</th><th>מגבלת ברירת מחדל</th><th>מה קורה כשהוא מלא</th></tr><tr><td>Connection tracking</td><td>512k ל-TCP, 256k לשאר, לכל node</td><td>רשומות ישנות נזרקות או שחיבורים חדשים נכשלים</td></tr><tr><td>NAT</td><td>512k לכל node</td><td>חיבורים יוצאים נכשלים</td></tr><tr><td>Policy</td><td>16k רשומות <strong>לכל Pod</strong></td><td>אי אפשר להתקין חוקים, ו-traffic מותר נזרק</td></tr><tr><td>Services ו-backends</td><td>64k לכל אחד</td><td>Services חדשים לא עובדים על ה-node הזה</td></tr></table><p>המטריקה היא <code>cilium_bpf_map_pressure</code>, מ-0 עד 1. הגדר alert ב-0.8. ב-nodes גדולים, <code>bpf.mapDynamicSizeRatio</code> קובע את גודל ה-maps של החיבורים לפי הזיכרון של ה-node.</p>`)
  ],
  handsOn: [
    { cmd: "kubectl -n kube-system exec ds/cilium -- cilium-dbg status --verbose | grep -E 'KubeProxyReplacement|Routing|Masquerading'", what: b("Is the fast path on? Look for Host: BPF.", "האם המסלול המהיר פעיל? חפש Host: BPF.") },
    { cmd: "kubectl -n kube-system exec ds/cilium -- cilium-dbg bpf lb list | head -20", what: b("The Service table as the kernel sees it on one node.", "טבלת ה-Services כמו שה-kernel רואה אותה ב-node אחד.") },
    { cmd: "kubectl -n kube-system exec ds/cilium -- cilium-dbg bpf ct list global | head", what: b("Live connection tracking entries.", "רשומות connection tracking חיות.") },
    { cmd: "kubectl -n kube-system exec ds/cilium -- cilium-health status", what: b("Node-to-node and Pod-to-Pod reachability from one agent.", "בדיקת קישוריות בין nodes ובין Pods מתוך agent אחד.") }
  ],
  mnemonic: b("Socket picks, device checks, NIC carries. User space decides, the kernel acts.", "ה-socket בוחר, ההתקן בודק, כרטיס הרשת מעביר. ה-user space מחליט, ה-kernel מבצע."),
  pitfalls: [
    b("<strong>Removing kube-proxy without <code>k8sServiceHost</code>.</strong> The agent looks for the API server through a Service that nobody implements yet, and never starts.", "<strong>להסיר את kube-proxy בלי <code>k8sServiceHost</code>.</strong> ה-agent מחפש את ה-API server דרך Service שעוד אף אחד לא מממש, ולא עולה."),
    b("<strong>Assuming you are on the fast path.</strong> One missing value gives <code>Host: Legacy</code> and no error. Check after every upgrade.", "<strong>להניח שאתה במסלול המהיר.</strong> ערך אחד חסר נותן <code>Host: Legacy</code> בלי שום שגיאה. בדוק אחרי כל שדרוג."),
    b("<strong>Istio with socket load balancing.</strong> The sidecar never sees the ClusterIP it routes by. Set <code>socketLB.hostNamespaceOnly=true</code>.", "<strong>Istio יחד עם load balancing ב-socket.</strong> ה-sidecar לא רואה את ה-ClusterIP שלפיו הוא מנתב. הגדר <code>socketLB.hostNamespaceOnly=true</code>.")
  ],
  interview: [
    { q: b("Why is Cilium's Service handling cheaper than iptables kube-proxy?", "למה הטיפול של Cilium ב-Services זול יותר מ-kube-proxy ב-iptables?"), a: b("Two reasons. The lookup is a hash map, so its cost doesn't grow with the number of Services, and an update changes one entry instead of rewriting rules. And inside the cluster it happens once per connection, at <code>connect()</code>, so there's no NAT on each packet. At small scale you won't feel the difference, and kube-proxy's nftables mode closes part of the gap.", "שתי סיבות. החיפוש הוא ב-hash map, אז העלות לא גדלה עם מספר ה-Services, ועדכון משנה רשומה אחת במקום לשכתב חוקים. ובתוך ה-cluster זה קורה פעם אחת לכל חיבור, ב-<code>connect()</code>, אז אין NAT על כל packet. ב-cluster קטן לא תרגיש הבדל, ומצב nftables של kube-proxy סוגר חלק מהפער.") },
    { q: b("Tunnel or native routing for a new EKS cluster?", "Tunnel או native routing ל-cluster חדש ב-EKS?"), a: b("It depends on addresses. Native routing with ENI mode gives Pods real VPC IPs, with no wrapping overhead, and security groups and flow logs see them, but it consumes VPC addresses. If the VPC is short on IPs, tunnel mode with a separate PodCIDR is simpler and costs about 50 bytes per packet. I'd state the throughput need and the IP budget before choosing.", "תלוי בכתובות. Native routing במצב ENI נותן ל-Pods כתובות VPC אמיתיות בלי עלות עטיפה, ו-security groups ו-flow logs רואים אותן, אבל הוא צורך כתובות מה-VPC. אם חסרות כתובות, מצב tunnel עם PodCIDR נפרד פשוט יותר ועולה בערך 50 bytes לכל packet. לפני הבחירה הייתי מציג את דרישת ה-throughput ואת תקציב הכתובות.") }
  ],
  quiz: [
    { q: b("A Pod connects to a ClusterIP with Cilium's socket load balancing. What destination does tcpdump show on the Pod's interface?", "ה-Pod מתחבר ל-ClusterIP, ו-Cilium עושה load balancing ב-socket. איזה יעד יראה tcpdump על הממשק של ה-Pod?"), options: [b("The ClusterIP", "ה-ClusterIP"), b("The backend Pod's IP", "ה-IP של ה-Pod שנבחר"), b("The node's IP", "ה-IP של ה-node"), b("Envoy's IP", "ה-IP של Envoy")], answer: 1, explain: b("The address is replaced at connect(), before a packet exists.", "הכתובת מוחלפת ב-connect(), לפני שקיים packet.") },
    { q: b("cilium-dbg status shows \"Host: Legacy\". What is the likely reason?", "הפקודה cilium-dbg status מראה \"Host: Legacy\". מה הסיבה הסבירה?"), options: [b("The Hubble UI is off", "ה-Hubble UI כבוי"), b("eBPF masquerading or kube-proxy replacement is not enabled", "masquerading ב-eBPF או kube-proxy replacement לא הופעלו"), b("The cluster uses IPv4", "ה-cluster משתמש ב-IPv4"), b("Too many Services", "יותר מדי Services")], answer: 1, explain: b("eBPF host routing needs both. Without them the node falls back to the normal network stack.", "eBPF host routing דורש את שניהם. בלעדיהם ה-node חוזר ל-network stack הרגיל.") },
    { q: b("Pods on the same node can talk, Pods on different nodes time out. Tunnel mode. What do you check first?", "Pods על אותו node מדברים, ובין nodes שונים יש timeout. מצב tunnel. מה בודקים קודם?"), options: [b("CoreDNS replicas", "כמה replicas יש ל-CoreDNS"), b("That UDP 8472 is open between the nodes", "ש-UDP 8472 פתוח בין ה-nodes"), b("The image pull secret", "ה-image pull secret"), b("The Service's session affinity", "ה-session affinity של ה-Service")], answer: 1, explain: b("Only traffic between nodes is wrapped in VXLAN, so a blocked port breaks exactly that.", "רק traffic בין nodes נעטף ב-VXLAN, ולכן port חסום שובר בדיוק אותו.") }
  ],
  related: ["staff-ebpf-cilium", "ebpf-fundamentals", "k8s-networking-cni", "k8s-services"]
});

// ------------------------------------------------------------------ 2. network policy
const NP_DENY = pre(`
# Step 1: everything in the namespace is closed, but DNS works
apiVersion: cilium.io/v2
kind: CiliumNetworkPolicy
metadata: { name: baseline, namespace: shop }
spec:
  endpointSelector: {}              # every Pod in the namespace
  ingress:
  - {}                              # selects ingress, allows nothing
  egress:
  - toEndpoints:
    - matchLabels:
        k8s:io.kubernetes.pod.namespace: kube-system
        k8s-app: kube-dns
    toPorts:
    - ports: [{ port: "53", protocol: ANY }]
      rules:
        dns: [{ matchPattern: "*" }]   # also what makes toFQDNs work
`);
const NP_L7 = pre(`
apiVersion: cilium.io/v2
kind: CiliumNetworkPolicy
metadata: { name: orders, namespace: shop }
spec:
  endpointSelector: { matchLabels: { app: orders } }
  ingress:
  - fromEndpoints: [{ matchLabels: { app: frontend } }]
    toPorts:
    - ports: [{ port: "8080", protocol: TCP }]
      rules:
        http:
        - { method: GET,  path: "/orders/[0-9]+" }
        - { method: POST, path: "/orders" }
  egress:
  - toFQDNs: [{ matchName: api.stripe.com }]
    toPorts: [{ ports: [{ port: "443", protocol: TCP }] }]
`);
const NP_AUDIT = pre(`
# audit one Pod's endpoint: log what WOULD be dropped, drop nothing
$ kubectl -n kube-system exec <agent-on-that-node> -c cilium-agent -- \\
    cilium-dbg endpoint config <endpoint-id> PolicyAuditMode=Enabled

$ hubble observe -t policy-verdict --namespace shop
shop/batch-6c9 (ID:5077) -> shop/orders-5c8 (ID:9921) policy-verdict:none INGRESS AUDITED (TCP Flags: SYN)
`);
INFRA.lessons.push({
  id: "cilium-network-policy", track: "kubernetes", order: 151, icon: "🛂", level: 3, minutes: 16,
  title: b("Cilium Network Policy: Identity, L7 and DNS Rules", "Network Policy ב-Cilium: identity, L7 וחוקי DNS"),
  tldr: b("Cilium gives each set of labels a numeric identity, and policy compares identities, not IPs. The first policy that selects a Pod closes that direction for everything not listed. L3/L4 is decided in the kernel (drop, seen as a timeout), L7 in a proxy (403). Roll out with Hubble and audit mode first, default deny last.",
          "Cilium נותן לכל צירוף labels מספר identity, וה-policy משווה identities ולא כתובות IP. ה-policy הראשון שבוחר Pod סוגר את הכיוון הזה לכל מה שלא רשום. L3/L4 מוחלט ב-kernel (drop, שנראה כמו timeout), ו-L7 מוחלט ב-proxy (403). מתחילים עם Hubble ו-audit mode, ורק בסוף default deny."),
  analogy: b("An IP-based firewall is a guard with a list of car plates: every time someone buys a new car, the list is wrong. Cilium's guard checks the employee badge. The car can change ten times a day, and the badge still says \"Finance\". L7 rules are a second guard inside, who also reads which room you asked for.",
             "firewall לפי IP הוא שומר עם רשימה של מספרי רכב: כל פעם שמישהו מחליף אוטו הרשימה שגויה. השומר של Cilium בודק תג עובד. האוטו יכול להתחלף עשר פעמים ביום, ועל התג עדיין כתוב \"כספים\". חוקי L7 הם שומר שני בפנים, שבודק גם לאיזה חדר ביקשת להיכנס."),
  sections: [
    sec("Default deny, one direction at a time", "Default deny, כיוון אחד בכל פעם",
      `<p>With the default enforcement mode, a Pod that no policy selects accepts and sends everything. The moment one policy with an <code>ingress</code> section selects it, all other ingress is denied. <code>egress</code> is counted separately.</p><ul><li>Policies only add up. There is no order and no priority between allow rules.</li><li><strong>Deny rules</strong> (<code>ingressDeny</code>, <code>egressDeny</code>) win over every allow. Use them for a few cluster-wide red lines.</li><li>Reply packets of an allowed connection are always allowed.</li></ul>${NP_DENY}<p>For the whole cluster, use <code>CiliumClusterwideNetworkPolicy</code>. To add a visibility rule without closing anything, set <code>enableDefaultDeny: { ingress: false, egress: false }</code>.</p>`,
      `<p>במצב ברירת המחדל, Pod שאף policy לא בוחר אותו מקבל ושולח הכול. ברגע ש-policy אחד עם <code>ingress</code> בוחר אותו, כל ingress אחר נחסם. ה-<code>egress</code> נספר בנפרד.</p><ul><li>policies רק מצטברים. אין סדר ואין עדיפות בין חוקי allow.</li><li><strong>חוקי deny</strong> (<code>ingressDeny</code>, <code>egressDeny</code>) מנצחים כל allow. השתמש בהם לכמה קווים אדומים ברמת ה-cluster.</li><li>packets של תשובה בחיבור מותר תמיד עוברים.</li></ul>${NP_DENY}<p>לכל ה-cluster משתמשים ב-<code>CiliumClusterwideNetworkPolicy</code>. כדי להוסיף חוק נראות בלי לסגור כלום, הגדר <code>enableDefaultDeny: { ingress: false, egress: false }</code>.</p>`),
    sec("Who can you name in a rule?", "את מי אפשר לרשום בחוק?",
      `<table><tr><th>Selector</th><th>Use it for</th></tr><tr><td><code>fromEndpoints</code> / <code>toEndpoints</code></td><td>Pods, by label. Without a namespace label it means the policy's own namespace</td></tr><tr><td><code>toEntities</code></td><td>Special groups: <code>kube-apiserver</code>, <code>host</code>, <code>remote-node</code>, <code>cluster</code>, <code>world</code></td></tr><tr><td><code>toFQDNs</code></td><td>External services by DNS name</td></tr><tr><td><code>toCIDR</code></td><td>External networks by IP range</td></tr></table><p>Don't use a CIDR for something inside the cluster. Pods and nodes have identities, and by default a CIDR rule doesn't match them, even if the IP is in the range. To reach the API server use the <code>kube-apiserver</code> entity.</p>`,
      `<table><tr><th>Selector</th><th>למה הוא מתאים</th></tr><tr><td><code>fromEndpoints</code> / <code>toEndpoints</code></td><td>Pods לפי label. בלי label של namespace הכוונה ל-namespace של ה-policy עצמו</td></tr><tr><td><code>toEntities</code></td><td>קבוצות מיוחדות: <code>kube-apiserver</code>, <code>host</code>, <code>remote-node</code>, <code>cluster</code>, <code>world</code></td></tr><tr><td><code>toFQDNs</code></td><td>שירותים חיצוניים לפי שם DNS</td></tr><tr><td><code>toCIDR</code></td><td>רשתות חיצוניות לפי טווח IP</td></tr></table><p>אל תשתמש ב-CIDR בשביל משהו בתוך ה-cluster. ל-Pods ול-nodes יש identity, וכברירת מחדל חוק CIDR לא תופס אותם גם אם ה-IP בטווח. כדי להגיע ל-API server השתמש ב-entity בשם <code>kube-apiserver</code>.</p>`),
    sec("L7 rules: from \"may connect\" to \"may ask\"", "חוקי L7: מ\"מותר להתחבר\" ל\"מותר לבקש\"",
      `${NP_L7}<table><tr><th></th><th>Denied at L3/L4</th><th>Denied at L7</th></tr><tr><td>Where</td><td>eBPF, in the kernel</td><td>Envoy on the node</td></tr><tr><td>The caller sees</td><td>A timeout</td><td>HTTP 403, or DNS REFUSED</td></tr><tr><td>Cost</td><td>Close to nothing</td><td>An extra proxy hop, only for ports with L7 rules</td></tr></table><p>The difference helps on call: <strong>a timeout smells like L4 policy, a sudden 403 that isn't in the app's log smells like L7 policy.</strong></p><ul><li>Envoy must be able to read the request. If the Pods speak TLS to each other, HTTP rules don't work without TLS termination in the proxy.</li><li>In Cilium 1.20 the Kafka rules were removed. Delete <code>kafka</code> blocks from old policies before you upgrade.</li></ul>`,
      `${NP_L7}<table><tr><th></th><th>נחסם ב-L3/L4</th><th>נחסם ב-L7</th></tr><tr><td>איפה</td><td>eBPF, ב-kernel</td><td>Envoy על ה-node</td></tr><tr><td>מה רואה מי שקרא</td><td>timeout</td><td>HTTP 403, או REFUSED ב-DNS</td></tr><tr><td>מחיר</td><td>כמעט אפס</td><td>תחנת proxy נוספת, רק ל-ports עם חוקי L7</td></tr></table><p>ההבדל עוזר ב-on-call: <strong>timeout מריח כמו policy של L4, ו-403 פתאומי שלא מופיע ב-log של האפליקציה מריח כמו policy של L7.</strong></p><ul><li>Envoy חייב להיות מסוגל לקרוא את הבקשה. אם ה-Pods מדברים ביניהם ב-TLS, חוקי HTTP לא יעבדו בלי TLS termination ב-proxy.</li><li>ב-Cilium 1.20 חוקי Kafka הוסרו. מחק בלוקים של <code>kafka</code> מ-policies ישנים לפני שאתה משדרג.</li></ul>`),
    sec("DNS-based egress", "egress לפי שם DNS",
      `<p><code>toFQDNs</code> needs the DNS rule you saw in the baseline. Cilium reads the answers and turns names into allowed IPs.</p><ul><li><code>*.example.com</code> matches <code>a.example.com</code>, but not <code>example.com</code> itself and not <code>a.b.example.com</code>. For any depth, write <code>**.example.com</code>.</li><li>An IP behind a big CDN is shared by many sites. Allowing one name can allow its neighbours on the same IP. For strict control, send egress through an HTTP proxy.</li><li>A wildcard like <code>*.amazonaws.com</code> can collect thousands of IPs and fill the policy map.</li></ul>`,
      `<p>הכלל <code>toFQDNs</code> צריך את חוק ה-DNS שראית ב-baseline. Cilium קורא את התשובות והופך שמות לכתובות מותרות.</p><ul><li>התבנית <code>*.example.com</code> תופסת את <code>a.example.com</code>, אבל לא את <code>example.com</code> עצמו ולא את <code>a.b.example.com</code>. לכל עומק כתוב <code>**.example.com</code>.</li><li>כתובת IP מאחורי CDN גדול משותפת להרבה אתרים. אישור של שם אחד יכול לאשר גם את השכנים שלו על אותו IP. לשליטה קפדנית, העבר את ה-egress דרך HTTP proxy.</li><li>תבנית רחבה כמו <code>*.amazonaws.com</code> יכולה לאסוף אלפי כתובות ולמלא את ה-policy map.</li></ul>`),
    sec("Rolling it out without an outage", "להכניס את זה בלי השבתה",
      `<ol><li><strong>Watch.</strong> Let Hubble run for at least a week, including the monthly job and the backup. Write down who talks to whom.</li><li><strong>Write allow rules</strong> from what you saw, one service at a time. Keep them in Git next to the service.</li><li><strong>Audit.</strong> Turn on audit mode for a few Pods in staging. It logs <code>AUDITED</code> where it would have dropped:</li></ol>${NP_AUDIT}<ol start="4"><li><strong>Enforce</strong> in one namespace, with an alert on <code>cilium_drop_count_total{reason="Policy denied"}</code>.</li><li><strong>Default deny</strong> last, when the audit is quiet.</li></ol><blockquote>⚠️ Production tip: audit mode covers L3/L4 only, and while it's on nothing is enforced. An endpoint's audit setting is also lost when the Cilium Pod restarts, and then the policy really drops.</blockquote>`,
      `<ol><li><strong>להסתכל.</strong> תן ל-Hubble לרוץ לפחות שבוע, כולל ה-job החודשי והגיבוי. רשום מי מדבר עם מי.</li><li><strong>לכתוב חוקי allow</strong> לפי מה שראית, שירות אחד בכל פעם. שמור אותם ב-Git ליד השירות.</li><li><strong>Audit.</strong> הפעל audit mode לכמה Pods ב-staging. הוא רושם <code>AUDITED</code> במקום שבו היה זורק:</li></ol>${NP_AUDIT}<ol start="4"><li><strong>לאכוף</strong> ב-namespace אחד, עם alert על <code>cilium_drop_count_total{reason="Policy denied"}</code>.</li><li><strong>Default deny</strong> בסוף, כשה-audit שקט.</li></ol><blockquote>⚠️ טיפ לייצור: audit mode מכסה רק L3/L4, וכל זמן שהוא דולק שום דבר לא נאכף. בנוסף, הגדרת ה-audit של endpoint נמחקת כשה-Pod של Cilium עושה restart, ואז ה-policy באמת זורק.</blockquote>`)
  ],
  playground: "netpol",
  handsOn: [
    { cmd: "hubble observe --namespace shop --verdict DROPPED -f", what: b("Live view of dropped flows, with both identities.", "תצוגה חיה של flows שנזרקו, עם שני ה-identities.") },
    { cmd: "kubectl get ciliumidentities --no-headers | wc -l", what: b("How many identities exist? Far more than you have kinds of workload means a noisy label.", "כמה identities קיימים? אם יש הרבה יותר מסוגי workloads, יש label רועש.") },
    { cmd: "kubectl -n kube-system exec ds/cilium -- cilium-dbg endpoint list", what: b("Per Pod on that node: identity, labels, and whether ingress and egress are enforced.", "לכל Pod על ה-node: identity, labels, והאם יש אכיפה ב-ingress וב-egress.") },
    { cmd: "kubectl -n shop exec deploy/frontend -- curl -s -o /dev/null -w '%{http_code}\\n' -X DELETE http://orders:8080/orders/42", what: b("Prove the L7 rule: 403 from the proxy, not from the app.", "להוכיח את חוק ה-L7: 403 מה-proxy, לא מהאפליקציה.") }
  ],
  mnemonic: b("Badge, not car plate. Timeout = L4, 403 = L7. Watch, write, audit, enforce, deny.", "תג עובד, לא מספר רכב. timeout זה L4, ו-403 זה L7. להסתכל, לכתוב, audit, לאכוף, ורק אז deny."),
  pitfalls: [
    b("<strong>Closing egress and forgetting DNS.</strong> Every name lookup fails and the whole service looks dead. Put the DNS rule in the first policy.", "<strong>לסגור egress ולשכוח את ה-DNS.</strong> כל פענוח שם נכשל וכל השירות נראה מת. שים את חוק ה-DNS ב-policy הראשון."),
    b("<strong>Labels that are unique per run</strong> (job ids, commit hashes) create an identity each. A cluster has about 65,000. Exclude them with the <code>labels</code> Helm value, for example <code>!controller-uid !job-name</code>.", "<strong>labels ייחודיים לכל ריצה</strong> (מזהי job, hash של commit) יוצרים identity לכל אחד. ל-cluster יש בערך 65,000. הוצא אותם עם ערך ה-Helm בשם <code>labels</code>, למשל <code>!controller-uid !job-name</code>."),
    b("<strong>A wrong namespace.</strong> <code>fromEndpoints</code> with only <code>app: frontend</code> means frontend in <em>this</em> namespace. Add <code>k8s:io.kubernetes.pod.namespace</code> for another one.", "<strong>namespace שגוי.</strong> <code>fromEndpoints</code> עם <code>app: frontend</code> בלבד מתכוון ל-frontend ב-namespace <em>הזה</em>. הוסף <code>k8s:io.kubernetes.pod.namespace</code> בשביל אחר.")
  ],
  interview: [
    { q: b("A service started returning timeouts right after a policy change. How do you prove it's the policy?", "שירות התחיל להחזיר timeouts מיד אחרי שינוי policy. איך מוכיחים שזה ה-policy?"), a: b("<code>hubble observe --to-pod shop/orders --verdict DROPPED</code>. If it shows <code>Policy denied</code> with the source identity, I have the proof and also the missing rule. If there are no drops I stop blaming policy and look at the backend, conntrack or the network. To recover, I revert the policy in Git instead of disabling enforcement for everybody.", "<code>hubble observe --to-pod shop/orders --verdict DROPPED</code>. אם מופיע <code>Policy denied</code> עם ה-identity של המקור, יש לי הוכחה וגם את החוק החסר. אם אין drops, אני מפסיק להאשים את ה-policy ובודק את ה-backend, את ה-conntrack או את הרשת. כדי להתאושש אני עושה revert ל-policy ב-Git, ולא מבטל אכיפה לכולם.") },
    { q: b("When would you use L7 policy, and when not?", "מתי תשתמש ב-L7 policy ומתי לא?"), a: b("For a few sensitive boundaries, such as \"batch may read orders but not delete them\", or an exposed admin path. Not everywhere: every L7 port adds a proxy hop, and its availability now depends on that proxy. And it is not user authorization. It knows which workload is calling, not which customer.", "לכמה גבולות רגישים, כמו \"batch יכול לקרוא הזמנות אבל לא למחוק\", או נתיב admin חשוף. לא בכל מקום: כל port עם L7 מוסיף תחנת proxy, והזמינות שלו תלויה עכשיו ב-proxy הזה. וזו לא הרשאה של משתמשים. הוא יודע איזה workload קורא, לא איזה לקוח.") }
  ],
  quiz: [
    { q: b("A Pod is selected by one policy, which has only an ingress section. What about its egress?", "על Pod חל policy אחד, ובו רק ingress. מה קורה עם ה-egress?"), options: [b("All denied", "הכול חסום"), b("All allowed", "הכול מותר"), b("Only DNS is allowed", "רק DNS מותר"), b("Only inside the namespace", "רק בתוך ה-namespace")], answer: 1, explain: b("Default deny is set per direction. No policy with an egress section selects this Pod, so its egress stays open.", "Default deny נקבע לכל כיוון בנפרד. אף policy עם egress לא בוחר את ה-Pod, אז ה-egress נשאר פתוח.") },
    { q: b("A caller gets a 403, and the application has no log line for the request. What is the best guess?", "מי שקורא מקבל 403, ולאפליקציה אין שורת log על הבקשה. מה הניחוש הטוב ביותר?"), options: [b("An L4 policy drop", "drop של L4 policy"), b("An L7 policy rejected it in Envoy", "L7 policy דחה אותה ב-Envoy"), b("DNS failed", "ה-DNS נכשל"), b("The Pod was OOMKilled", "ה-Pod קיבל OOMKilled")], answer: 1, explain: b("An L4 drop is a timeout. Only a proxy that understood the request can answer 403.", "drop ב-L4 נראה כמו timeout. רק proxy שהבין את הבקשה יכול לענות 403.") },
    { q: b("toFQDNs for api.stripe.com is in place, but connections are dropped. What is most likely missing?", "יש toFQDNs ל-api.stripe.com, אבל החיבורים נזרקים. מה כנראה חסר?"), options: [b("A CIDR rule", "חוק CIDR"), b("A DNS rule, so Cilium can see the answers", "חוק DNS, כדי ש-Cilium יראה את התשובות"), b("An ingress rule", "חוק ingress"), b("A restart of CoreDNS", "restart ל-CoreDNS")], answer: 1, explain: b("Without the DNS rule Cilium never learns which IPs belong to the name.", "בלי חוק ה-DNS, ה-Cilium לא לומד אילו כתובות שייכות לשם.") },
    { q: b("Which rule wins: an allow from frontend, or a clusterwide ingressDeny from the same identity?", "איזה חוק מנצח: allow מ-frontend, או ingressDeny ברמת ה-cluster על אותו identity?"), options: [b("The newest one", "החדש יותר"), b("The more specific one", "הספציפי יותר"), b("The deny", "ה-deny"), b("The namespaced one", "זה שב-namespace")], answer: 2, explain: b("Deny rules always take precedence over allow rules.", "חוקי deny תמיד גוברים על חוקי allow.") }
  ],
  related: ["cilium-datapath", "iso-4-k8s-networkpolicy", "k8s-security-policy", "staff-ebpf-cilium"]
});

// ------------------------------------------------------------------ 3. edge and multi-cluster
const ED_EGRESS = pre(`
apiVersion: cilium.io/v2
kind: CiliumEgressGatewayPolicy
metadata: { name: payments-to-bank }
spec:
  selectors:
  - podSelector:
      matchLabels:
        app: payments
        io.kubernetes.pod.namespace: shop
  destinationCIDRs: ["203.0.113.0/24"]
  egressGateway:
    nodeSelector: { matchLabels: { role: egress } }
    egressIP: 10.168.60.100        # must exist on that node. Or "interface:", not both
`);
const ED_LB = pre(`
apiVersion: cilium.io/v2
kind: CiliumLoadBalancerIPPool
metadata: { name: public }
spec:
  blocks: [{ cidr: 10.0.10.0/24 }]
---
apiVersion: cilium.io/v2
kind: CiliumBGPAdvertisement
metadata: { name: services, labels: { advertise: bgp } }
spec:
  advertisements:
  - advertisementType: Service
    service: { addresses: [LoadBalancerIP] }
    selector: { matchLabels: { expose: "true" } }
---
apiVersion: cilium.io/v2
kind: CiliumBGPPeerConfig
metadata: { name: tor }
spec:
  families:
  - afi: ipv4
    safi: unicast
    advertisements: { matchLabels: { advertise: bgp } }
---
apiVersion: cilium.io/v2
kind: CiliumBGPClusterConfig
metadata: { name: rack0 }
spec:
  nodeSelector: { matchLabels: { rack: rack0 } }
  bgpInstances:
  - name: main
    localASN: 65001
    peers:
    - { name: tor1, peerASN: 65000, peerAddress: 10.0.0.1, peerConfigRef: { name: tor } }
`);
const ED_MESH = pre(`
cilium clustermesh enable  --context $A
cilium clustermesh enable  --context $B
cilium clustermesh connect --context $A --destination-context $B
cilium clustermesh status  --context $A --wait

# the same Service, same name and namespace, in both clusters
metadata:
  name: orders
  annotations:
    service.cilium.io/global: "true"
    service.cilium.io/affinity: "local"    # none (default) | local | remote
`);
INFRA.lessons.push({
  id: "cilium-edge-multicluster", track: "kubernetes", order: 152, icon: "🌉", level: 3, minutes: 14,
  title: b("Cilium at the Edge: Egress IPs, BGP, Gateway API and Cluster Mesh", "Cilium בקצה: egress IPs, BGP, Gateway API ו-Cluster Mesh"),
  tldr: b("Four features for traffic that crosses the cluster's border. Egress gateway gives outgoing traffic a fixed IP. LB IPAM with BGP or L2 announcements gives bare-metal clusters working LoadBalancer Services. Gateway API routes HTTP through the node's Envoy. Cluster Mesh joins clusters so a Service can have Pods in both.",
          "ארבע יכולות ל-traffic שחוצה את גבול ה-cluster. ה-egress gateway נותן ל-traffic יוצא IP קבוע. LB IPAM עם BGP או L2 announcements נותן ל-clusters על bare metal Services מסוג LoadBalancer שעובדים. Gateway API מנתב HTTP דרך Envoy שעל ה-node. ו-Cluster Mesh מחבר clusters, כך של-Service יכולים להיות Pods בשניהם."),
  analogy: b("Think of the cluster as an office building. The egress gateway is the company's official stamp: whichever desk wrote the letter, the bank sees one sender. BGP tells the post office which street the building is on. The Gateway is the reception desk that reads the visitor's request. Cluster Mesh is a corridor to the second building, where the same department also has desks.",
             "חשוב על ה-cluster כבניין משרדים. ה-egress gateway הוא החותמת הרשמית של החברה: לא משנה איזה שולחן כתב את המכתב, הבנק רואה שולח אחד. BGP מספר לדואר באיזה רחוב הבניין נמצא. ה-Gateway הוא דלפק הקבלה שקורא מה המבקר רוצה. ו-Cluster Mesh הוא מסדרון לבניין השני, שגם בו יש שולחנות של אותה מחלקה."),
  sections: [
    sec("Egress gateway: a fixed outgoing IP", "Egress gateway: כתובת יציאה קבועה",
      `<p>Partners, banks and old databases protect themselves with IP allow-lists. The egress gateway sends chosen Pods' traffic through chosen nodes, with a stable source IP.</p>${ED_EGRESS}<p>It requires <code>egressGateway.enabled</code>, <code>bpf.masquerade</code> and <code>kubeProxyReplacement</code>. Know the limits:</p><ul><li>No gateway node matches: the traffic is <strong>dropped</strong>.</li><li>The gateway changes: its open connections break.</li><li>It can't use a gateway in another Cluster Mesh cluster.</li><li>In a cloud, compare it with a managed NAT gateway. If the whole subnet may share one IP, NAT is simpler. The egress gateway is for <em>some</em> Pods.</li></ul>`,
      `<p>שותפים, בנקים ו-databases ישנים מגינים על עצמם עם allow-list של כתובות IP. ה-egress gateway מעביר את ה-traffic של Pods שבחרת דרך nodes שבחרת, עם IP מקור קבוע.</p>${ED_EGRESS}<p>הוא דורש <code>egressGateway.enabled</code>, <code>bpf.masquerade</code> ו-<code>kubeProxyReplacement</code>. הכר את המגבלות:</p><ul><li>אף node לא מתאים ל-gateway: ה-traffic <strong>נזרק</strong>.</li><li>ה-gateway מתחלף: החיבורים הפתוחים דרכו נשברים.</li><li>אי אפשר להשתמש ב-gateway שנמצא ב-cluster אחר של Cluster Mesh.</li><li>בענן, השווה ל-NAT gateway מנוהל. אם מותר לכל ה-subnet לחלוק IP אחד, NAT פשוט יותר. ה-egress gateway מתאים כשמדובר <em>בחלק</em> מה-Pods.</li></ul>`),
    sec("LoadBalancer Services on bare metal: BGP or L2", "Services מסוג LoadBalancer על bare metal: BGP או L2",
      `<p>In a cloud, <code>type: LoadBalancer</code> creates a load balancer. On your own hardware it stays <code>&lt;pending&gt;</code>. Cilium splits the job in two: <strong>LB IPAM</strong> picks an address, then something must tell the network where it is.</p><table><tr><th></th><th>BGP</th><th>L2 announcements</th></tr><tr><td>How</td><td>Nodes tell the router \"this IP is behind me\"</td><td>One node answers ARP for the IP</td></tr><tr><td>Spreading traffic</td><td>Yes: the router splits it between nodes (ECMP)</td><td>No: one node receives everything for that IP</td></tr><tr><td>Failover</td><td>When the BGP session drops. The default hold time is 90 s, so tune it or use graceful restart</td><td>10 to 20 s with the default lease</td></tr><tr><td>Status</td><td>Stable API</td><td>Beta</td></tr><tr><td>Good for</td><td>Data centers with routers you can configure</td><td>A lab, an office, a small site</td></tr></table>${ED_LB}<p>The label chain is where people get stuck: ClusterConfig points to PeerConfig, which picks Advertisements by label, which pick Services by label. One mismatch and nothing is announced, with no error. Check with <code>cilium bgp peers</code> and <code>cilium bgp routes</code>.</p>`,
      `<p>בענן, <code>type: LoadBalancer</code> יוצר load balancer. על חומרה שלך הוא נשאר <code>&lt;pending&gt;</code>. Cilium מחלק את העבודה לשניים: <strong>LB IPAM</strong> בוחר כתובת, ואז מישהו צריך לספר לרשת איפה היא.</p><table><tr><th></th><th>BGP</th><th>L2 announcements</th></tr><tr><td>איך</td><td>ה-nodes אומרים ל-router \"ה-IP הזה מאחוריי\"</td><td>node אחד עונה ל-ARP בשביל ה-IP</td></tr><tr><td>חלוקת traffic</td><td>כן: ה-router מחלק בין ה-nodes (ECMP)</td><td>לא: node אחד מקבל הכול בשביל ה-IP הזה</td></tr><tr><td>Failover</td><td>כשה-BGP session נופל. ה-hold time הוא 90 שניות כברירת מחדל, אז כוון אותו או השתמש ב-graceful restart</td><td>בין 10 ל-20 שניות עם ה-lease של ברירת המחדל</td></tr><tr><td>סטטוס</td><td>API יציב</td><td>Beta</td></tr><tr><td>מתאים ל</td><td>data centers עם routers שאתה יכול להגדיר</td><td>מעבדה, משרד, אתר קטן</td></tr></table>${ED_LB}<p>שרשרת ה-labels היא המקום שבו נתקעים: ClusterConfig מצביע על PeerConfig, שבוחר Advertisements לפי label, והם בוחרים Services לפי label. אי התאמה אחת ושום דבר לא מפורסם, בלי שגיאה. בדוק עם <code>cilium bgp peers</code> ו-<code>cilium bgp routes</code>.</p>`),
    sec("Gateway API, and Cluster Mesh", "Gateway API, ואחריו Cluster Mesh",
      `<p><strong>Gateway API</strong> (<code>gatewayAPI.enabled=true</code>, after installing the CRDs) gives you HTTP routing, TLS and traffic splitting without a separate ingress controller. There's no gateway Pod to size: traffic arrives at any node, eBPF hands it to that node's Envoy, and Envoy forwards it to a Pod. Consequence: a heavy route uses CPU on the same Envoy that enforces L7 policy there.</p><p><strong>Cluster Mesh</strong> connects the datapaths of several clusters. Plan before you install, because some choices can't be changed later:</p><ul><li>A unique cluster <code>name</code> and <code>id</code> (1–255) for each one.</li><li>PodCIDRs that don't overlap, and nodes that can reach each other.</li><li>The same routing mode, and Cilium versions at most one minor apart.</li></ul>${ED_MESH}`,
      `<p><strong>Gateway API</strong> (<code>gatewayAPI.enabled=true</code>, אחרי התקנת ה-CRDs) נותן לך HTTP routing, TLS ופיצול traffic בלי ingress controller נפרד. אין Pod של gateway שצריך לקבוע לו גודל: ה-traffic מגיע לכל node, ה-eBPF מעביר אותו ל-Envoy של אותו node, ומשם ל-Pod. התוצאה: route עמוס צורך CPU מאותו Envoy שאוכף שם L7 policy.</p><p><strong>Cluster Mesh</strong> מחבר את ה-datapaths של כמה clusters. תכנן לפני ההתקנה, כי חלק מההחלטות אי אפשר לשנות אחר כך:</p><ul><li>לכל cluster יש <code>name</code> ו-<code>id</code> ייחודיים (1–255).</li><li>PodCIDRs שלא חופפים, ו-nodes שמגיעים זה לזה.</li><li>אותו routing mode, והפרש של גרסת minor אחת לכל היותר ב-Cilium.</li></ul>${ED_MESH}`),
    sec("Do you need a mesh of clusters?", "האם אתה צריך mesh של clusters?",
      `<table><tr><th>Need</th><th>Simplest thing that works</th></tr><tr><td>Survive the loss of a region</td><td>Two independent clusters behind global DNS or a global load balancer</td></tr><tr><td>One team's service calls another cluster's service</td><td>A private load balancer or a Gateway</td></tr><tr><td>Many services that call each other across clusters, with policy by workload</td><td>Cluster Mesh</td></tr><tr><td>Move a stateful system between clusters slowly</td><td>Cluster Mesh, with affinity</td></tr></table><p>A mesh also joins failure domains. A bad global Service or a wrong policy can now hurt two clusters, so keep most Services local and make a few of them global on purpose.</p><blockquote>💡 Real world: a common success is the cluster upgrade. Bring up a new cluster, mesh it, move Services one at a time with <code>affinity</code>, and delete the old one. No big-bang night.</blockquote>`,
      `<table><tr><th>צורך</th><th>הדבר הפשוט ביותר שעובד</th></tr><tr><td>לשרוד נפילה של region</td><td>שני clusters עצמאיים מאחורי DNS גלובלי או load balancer גלובלי</td></tr><tr><td>שירות של צוות אחד קורא לשירות ב-cluster אחר</td><td>load balancer פרטי או Gateway</td></tr><tr><td>הרבה שירותים שקוראים זה לזה בין clusters, עם policy לפי workload</td><td>Cluster Mesh</td></tr><tr><td>להעביר מערכת stateful בין clusters בהדרגה</td><td>Cluster Mesh עם affinity</td></tr></table><p>mesh גם מחבר failure domains. Service גלובלי תקול או policy שגוי יכולים עכשיו לפגוע בשני clusters, אז השאר את רוב ה-Services מקומיים, והפוך רק מעט מהם לגלובליים, בכוונה.</p><blockquote>💡 מהשטח: הצלחה נפוצה היא שדרוג cluster. מרימים cluster חדש, מחברים ב-mesh, מעבירים Services אחד אחד עם <code>affinity</code> ומוחקים את הישן. בלי לילה אחד גדול.</blockquote>`)
  ],
  handsOn: [
    { cmd: "kubectl -n kube-system exec ds/cilium -- cilium-dbg bpf egress list", what: b("Which Pod IPs go through which gateway, as the kernel sees it.", "אילו כתובות Pod יוצאות דרך איזה gateway, כמו שה-kernel רואה.") },
    { cmd: "cilium bgp peers && cilium bgp routes advertised ipv4 unicast", what: b("Are the sessions established, and what is really announced?", "האם ה-sessions למעלה, ומה באמת מפורסם?") },
    { cmd: "kubectl -n kube-system get lease | grep cilium-l2announce", what: b("Which node currently answers ARP for each Service IP.", "איזה node עונה עכשיו ל-ARP בשביל כל Service IP.") },
    { cmd: "cilium clustermesh status --context $A --wait", what: b("Are all nodes connected to the remote cluster?", "האם כל ה-nodes מחוברים ל-cluster המרוחק?") }
  ],
  mnemonic: b("Out: egress gateway. In: BGP or L2. Reading HTTP: Gateway. Across: Cluster Mesh.", "החוצה: egress gateway. פנימה: BGP או L2. לקרוא HTTP: Gateway. הצידה: Cluster Mesh."),
  pitfalls: [
    b("<strong>One egress gateway node.</strong> When it dies, the payments stop. Use several gateway nodes, and give the partner all their IPs.", "<strong>node אחד בתור egress gateway.</strong> כשהוא נופל, התשלומים נעצרים. השתמש בכמה gateway nodes, ותן לשותף את כל הכתובות."),
    b("<strong>L2 announcements as a load balancer.</strong> One node carries all the traffic of an IP. It gives you failover, not scale.", "<strong>L2 announcements בתור load balancer.</strong> node אחד נושא את כל ה-traffic של IP. זה נותן failover, לא scale."),
    b("<strong>Overlapping PodCIDRs.</strong> Two clusters built from the same template can't be meshed, and fixing it means rebuilding one. Give every cluster its own range from day one.", "<strong>PodCIDRs חופפים.</strong> שני clusters שנבנו מאותו template לא יכולים להתחבר, והתיקון הוא לבנות אחד מחדש. תן לכל cluster טווח משלו מהיום הראשון.")
  ],
  interview: [
    { q: b("A partner demands a single source IP from your Kubernetes service. What are your options?", "שותף דורש IP מקור אחד מהשירות שלך ב-Kubernetes. מה האפשרויות?"), a: b("If all egress of the subnet may share an IP: a managed NAT gateway. If only some Pods need it: an egress gateway policy with at least two gateway nodes, or a dedicated node pool behind its own NAT. I'd also ask whether the partner can accept mTLS or a private link instead, because an IP allow-list proves the network, not the workload.", "אם כל ה-egress של ה-subnet יכול לחלוק IP: NAT gateway מנוהל. אם רק חלק מה-Pods צריכים: egress gateway policy עם לפחות שני gateway nodes, או node pool ייעודי מאחורי NAT משלו. הייתי גם שואל אם השותף יכול לקבל mTLS או private link, כי allow-list של IP מוכיח מאיזו רשת באת, לא איזה workload אתה.") },
    { q: b("BGP or L2 announcements for a bare-metal cluster?", "BGP או L2 announcements ל-cluster על bare metal?"), a: b("BGP if I can configure the routers: it spreads traffic over the nodes and scales. L2 is for a flat network where I can't touch the routers: simple, but one node carries each IP, failover takes 10 to 20 seconds, and it is still beta.", "BGP אם אני יכול להגדיר את ה-routers: הוא מחלק traffic בין ה-nodes ויכול לגדול. L2 מתאים לרשת שטוחה שאין לי גישה ל-routers שלה: פשוט, אבל node אחד נושא כל IP, ה-failover לוקח 10 עד 20 שניות, וזה עדיין beta.") }
  ],
  quiz: [
    { q: b("The egress gateway's nodeSelector matches no node. What happens to the selected Pods' traffic?", "ה-nodeSelector של ה-egress gateway לא מתאים לאף node. מה קורה ל-traffic של ה-Pods שנבחרו?"), options: [b("It leaves with the node's IP", "הוא יוצא עם ה-IP של ה-node"), b("It is dropped", "הוא נזרק"), b("It waits in a queue", "הוא מחכה בתור"), b("It goes through Envoy", "הוא עובר דרך Envoy")], answer: 1, explain: b("It fails closed, so the partner never sees a wrong IP. Alert on it.", "הוא נכשל סגור, כדי שהשותף לא יראה IP שגוי. הגדר על זה alert.") },
    { q: b("What can BGP do for a Service IP that L2 announcements can't?", "מה BGP יכול לעשות בשביל Service IP ש-L2 announcements לא יכול?"), options: [b("Spread one IP's traffic over several nodes", "לחלק traffic של IP אחד בין כמה nodes"), b("Encrypt it", "להצפין אותו"), b("Work without any configuration", "לעבוד בלי שום הגדרה"), b("Terminate TLS", "לעשות TLS termination")], answer: 0, explain: b("The router learns the IP from many nodes and uses ECMP. With L2, a single node answers ARP.", "ה-router לומד את ה-IP מכמה nodes ומשתמש ב-ECMP. ב-L2 רק node אחד עונה ל-ARP.") },
    { q: b("What must be true before two clusters can be meshed?", "מה חייב להתקיים לפני שמחברים שני clusters ב-mesh?"), options: [b("The same cloud provider", "אותו ספק ענן"), b("The same Kubernetes version", "אותה גרסת Kubernetes"), b("PodCIDRs that don't overlap and different cluster ids", "PodCIDRs שלא חופפים ו-cluster ids שונים"), b("A shared etcd", "etcd משותף")], answer: 2, explain: b("Pods talk directly by IP, so every Pod IP must be unique across the mesh.", "Pods מדברים ישירות לפי IP, אז כל IP של Pod חייב להיות ייחודי בכל ה-mesh.") }
  ],
  related: ["cilium-datapath", "net-bgp-anycast", "k8s-multi-cluster", "aks-ingress-egress-ips"]
});

// ------------------------------------------------------------------ 4. operations
const OP_TRIAGE = pre(`
# 1. Is Cilium itself healthy?
cilium status                       # errors, and "Cluster Pods: N/M managed by Cilium"

# 2. Is the datapath dropping it, and why?
hubble observe --pod shop/orders --verdict DROPPED --since 5m
kubectl -n kube-system exec ds/cilium -- cilium-dbg monitor --type drop

# 3. Are the maps full?
kubectl -n kube-system exec ds/cilium -- cilium-dbg metrics list | grep map_pressure

# 4. Collect everything, for a ticket or a post-mortem
cilium sysdump
`);
const OP_UP = pre(`
# one minor version at a time, from the latest patch of the current one
helm get values cilium -n kube-system -o yaml > values.yaml

# pre-flight: pulls the new images on every node and checks your policies
helm template cilium/cilium --version 1.20.5 -n kube-system \\
  --set preflight.enabled=true --set agent=false --set operator.enabled=false \\
  > preflight.yaml
kubectl create -f preflight.yaml    # wait until it is READY on all nodes, then delete it

helm upgrade cilium cilium/cilium --version 1.20.5 -n kube-system \\
  -f values.yaml --set upgradeCompatibility=1.17   # the version first installed here
`);
const OP_MIG = pre(`
NODE=worker-07
kubectl cordon $NODE && kubectl drain --ignore-daemonsets $NODE
kubectl label node $NODE --overwrite io.cilium.migration/cilium-default=true
kubectl -n kube-system delete pod -l k8s-app=cilium --field-selector spec.nodeName=$NODE
# reboot the node, then:
cilium status --wait && kubectl uncordon $NODE
`);
INFRA.lessons.push({
  id: "cilium-operations", track: "kubernetes", order: 153, icon: "🧯", level: 3, minutes: 14,
  title: b("Running Cilium in Production: Debug, Upgrade, Migrate", "Cilium בייצור: דיבאג, שדרוג ו-migration"),
  tldr: b("The kernel keeps forwarding when the agent is down, but rules freeze, new Pods get stuck, and proxied traffic (DNS rules, L7) suffers. Debug in a fixed order: status, drops with a reason, map pressure, sysdump. Upgrade one minor at a time after a pre-flight. Migrate from another CNI node by node.",
          "ה-kernel ממשיך להעביר traffic כשה-agent למטה, אבל החוקים קופאים, Pods חדשים נתקעים ו-traffic שעובר דרך proxy (חוקי DNS ו-L7) נפגע. דיבאג בסדר קבוע: status, סיבת ה-drop, לחץ על ה-maps, ואז sysdump. משדרגים גרסת minor אחת בכל פעם אחרי pre-flight. עוברים מ-CNI אחר node אחרי node."),
  analogy: b("Cilium is a city's traffic system. The agent is the control room, and the lights on the street are the eBPF programs. If the control room loses power, the lights keep working with the last plan. Cars still move. But a road closed an hour ago is still green on the old plan, and no new lights can be installed.",
             "Cilium הוא מערכת הרמזורים של עיר. ה-agent הוא חדר הבקרה, והרמזורים ברחוב הם תוכניות ה-eBPF. אם בחדר הבקרה נופל החשמל, הרמזורים ממשיכים לעבוד לפי התוכנית האחרונה. המכוניות עדיין נוסעות. אבל כביש שנסגר לפני שעה עדיין ירוק בתוכנית הישנה, ואי אפשר להתקין רמזורים חדשים."),
  sections: [
    sec("Triage in four commands", "אבחון בארבע פקודות",
      `${OP_TRIAGE}<table><tr><th>Drop reason</th><th>Usually means</th><th>Next step</th></tr><tr><td><code>Policy denied</code></td><td>A missing allow rule, or the wrong identity</td><td>Compare the identity's labels with the rule</td></tr><tr><td><code>CT: Map insertion failed</code></td><td>The connection tracking map is full</td><td>Raise the map size, find who opens so many connections</td></tr><tr><td><code>No mapping for NAT masquerade</code></td><td>Out of source ports toward one destination</td><td>Reuse connections</td></tr><tr><td><code>Stale or unroutable IP</code></td><td>Traffic to or from a Pod that's gone</td><td>Normal for a moment during a rollout. Constant means the agent is behind</td></tr></table><p>If Hubble shows <code>FORWARDED</code> all the way, Cilium did its part. Look at the application.</p>`,
      `${OP_TRIAGE}<table><tr><th>סיבת drop</th><th>בדרך כלל אומר</th><th>הצעד הבא</th></tr><tr><td><code>Policy denied</code></td><td>חסר חוק allow, או שה-identity שגוי</td><td>להשוות את ה-labels של ה-identity לחוק</td></tr><tr><td><code>CT: Map insertion failed</code></td><td>ה-map של connection tracking מלא</td><td>להגדיל את ה-map, ולמצוא מי פותח כל כך הרבה חיבורים</td></tr><tr><td><code>No mapping for NAT masquerade</code></td><td>נגמרו source ports מול יעד אחד</td><td>להשתמש מחדש בחיבורים</td></tr><tr><td><code>Stale or unroutable IP</code></td><td>traffic אל Pod שכבר לא קיים או ממנו</td><td>תקין לרגע בזמן rollout. אם זה קבוע, ה-agent בפיגור</td></tr></table><p>אם Hubble מראה <code>FORWARDED</code> לכל אורך הדרך, Cilium עשה את שלו. עבור לאפליקציה.</p>`),
    sec("What to alert on", "על מה להגדיר alerts",
      `<table><tr><th>Signal</th><th>Why</th></tr><tr><td><code>cilium_bpf_map_pressure &gt; 0.8</code></td><td>The quietest way to an outage. Gives you days of warning</td></tr><tr><td><code>rate(cilium_drop_count_total[5m])</code> by <code>reason</code></td><td>Compare to normal: some drops always exist</td></tr><tr><td>Agent not ready on a node for 5 minutes</td><td>Rules are frozen and new Pods can't start there</td></tr><tr><td><code>cilium_endpoint_regenerations_total</code> with <code>outcome="fail"</code></td><td>Policy isn't reaching some Pods</td></tr><tr><td>Number of identities</td><td>Sudden growth is a noisy label. The limit is about 65,000</td></tr></table><p>Enable them with <code>prometheus.enabled</code> and <code>hubble.metrics.enabled</code>. Be careful with Hubble metrics labelled by Pod: they can create more time series than all your applications together.</p>`,
      `<table><tr><th>סיגנל</th><th>למה</th></tr><tr><td><code>cilium_bpf_map_pressure &gt; 0.8</code></td><td>הדרך השקטה ביותר להשבתה. נותן לך ימים של אזהרה</td></tr><tr><td><code>rate(cilium_drop_count_total[5m])</code> לפי <code>reason</code></td><td>להשוות למצב רגיל: תמיד יש קצת drops</td></tr><tr><td>agent לא מוכן על node במשך 5 דקות</td><td>החוקים קפואים ו-Pods חדשים לא עולים שם</td></tr><tr><td><code>cilium_endpoint_regenerations_total</code> עם <code>outcome="fail"</code></td><td>ה-policy לא מגיע לחלק מה-Pods</td></tr><tr><td>מספר ה-identities</td><td>גידול פתאומי הוא label רועש. המגבלה היא בערך 65,000</td></tr></table><p>מפעילים עם <code>prometheus.enabled</code> ו-<code>hubble.metrics.enabled</code>. היזהר ממטריקות של Hubble עם label לכל Pod: הן יכולות ליצור יותר time series מכל האפליקציות שלך יחד.</p>`),
    sec("Upgrades", "שדרוגים",
      `${OP_UP}<ul><li>Traffic with no policy, or only L3/L4 policy, barely notices. L7 policy, Ingress and Gateway API connections are reset when their proxy restarts. Schedule accordingly.</li><li>Don't use <code>--reuse-values</code> across minor versions: you'd miss new defaults.</li><li><code>upgradeCompatibility</code> keeps the old defaults, so the upgrade doesn't change the datapath at the same time. Switch to new defaults later, as a separate change.</li><li>Read the upgrade notes. 1.20 removed Kafka rules and the <code>v2alpha1</code> version of CiliumNodeConfig, for example.</li></ul><p>Rollback is <code>helm rollback</code>, also one minor version at a time.</p>`,
      `${OP_UP}<ul><li>traffic בלי policy, או רק עם policy של L3/L4, כמעט לא מרגיש. חיבורים דרך L7 policy, Ingress ו-Gateway API מתאפסים כשה-proxy שלהם עושה restart. תכנן בהתאם.</li><li>אל תשתמש ב-<code>--reuse-values</code> בין גרסאות minor: תפספס ברירות מחדל חדשות.</li><li>הערך <code>upgradeCompatibility</code> שומר על ברירות המחדל הישנות, כדי שהשדרוג לא ישנה באותו זמן גם את ה-datapath. לברירות המחדל החדשות עוברים אחר כך, כשינוי נפרד.</li><li>קרא את ה-upgrade notes. למשל, 1.20 הסירה את חוקי Kafka ואת הגרסה <code>v2alpha1</code> של CiliumNodeConfig.</li></ul><p>ה-rollback הוא <code>helm rollback</code>, גם הוא גרסת minor אחת בכל פעם.</p>`),
    sec("Moving from another CNI", "מעבר מ-CNI אחר",
      `<p>Two CNIs can't own the same Pod, but they can own different nodes. There are two safe ways:</p><table><tr><th>Way</th><th>Choose it when</th></tr><tr><td><strong>New cluster</strong>, then move the workloads</td><td>You have GitOps and few stateful services. Easiest to undo</td></tr><tr><td><strong>Node by node</strong>: Cilium runs beside the old CNI, with its own PodCIDR and its own tunnel port, and nodes switch one at a time</td><td>The cluster can't be rebuilt</td></tr></table>${OP_MIG}<p>During the move, Cilium's policy enforcement is off (<code>policyEnforcementMode: never</code>). If you depend on NetworkPolicy for compliance, that window must be approved. Don't start Monday's enforcement and the CNI move in one change.</p><blockquote>⚠️ Production tip: after the migration, check that <code>cilium status</code> says all Pods are managed. A Pod that started under the old CNI works, but has no identity, so policies don't see it correctly until it's restarted.</blockquote>`,
      `<p>שני CNIs לא יכולים לנהל את אותו Pod, אבל הם יכולים לנהל nodes שונים. יש שתי דרכים בטוחות:</p><table><tr><th>דרך</th><th>מתי לבחור</th></tr><tr><td><strong>cluster חדש</strong>, ואז להעביר את ה-workloads</td><td>יש לך GitOps ומעט שירותים stateful. הכי קל לחזור אחורה</td></tr><tr><td><strong>node אחרי node</strong>: Cilium רץ ליד ה-CNI הישן, עם PodCIDR משלו ו-tunnel port משלו, וה-nodes עוברים אחד אחד</td><td>אי אפשר לבנות את ה-cluster מחדש</td></tr></table>${OP_MIG}<p>בזמן המעבר, אכיפת ה-policy של Cilium כבויה (<code>policyEnforcementMode: never</code>). אם אתה תלוי ב-NetworkPolicy בשביל compliance, צריך אישור לחלון הזה. אל תתחיל אכיפה והחלפת CNI באותו שינוי.</p><blockquote>⚠️ טיפ לייצור: אחרי ה-migration בדוק ש-<code>cilium status</code> אומר שכל ה-Pods מנוהלים. Pod שעלה תחת ה-CNI הישן עובד, אבל אין לו identity, אז policies לא רואים אותו נכון עד שהוא עושה restart.</blockquote>`)
  ],
  handsOn: [
    { cmd: "cilium status --wait && cilium connectivity test", what: b("Full end-to-end test. It creates a test namespace: run it after an install or upgrade, not in the middle of an incident.", "בדיקה מלאה מקצה לקצה. היא יוצרת namespace לבדיקות: הרץ אותה אחרי התקנה או שדרוג, לא באמצע תקלה.") },
    { cmd: "kubectl get pods -A -o wide --field-selector spec.nodeName=$NODE | grep -v Running", what: b("Agent down on a node? See who is stuck in ContainerCreating there.", "ה-agent למטה על node? בדוק מי תקוע שם ב-ContainerCreating.") },
    { cmd: "hubble observe --since 10m --verdict DROPPED -o json | jq -r '.flow.drop_reason_desc' | sort | uniq -c | sort -rn", what: b("Rank the drop reasons of the last ten minutes.", "דירוג סיבות ה-drop של עשר הדקות האחרונות.") }
  ],
  mnemonic: b("Control room down, lights still on. Status, drops, maps, sysdump.", "חדר הבקרה למטה, הרמזורים עדיין עובדים. status, drops, maps, sysdump."),
  pitfalls: [
    b("<strong>Restarting all agents at once \"to fix it\".</strong> You lose the evidence, DNS rules stop everywhere together, and the API server gets a thundering herd. Take a sysdump, restart one node.", "<strong>לעשות restart לכל ה-agents יחד \"כדי לתקן\".</strong> אתה מאבד את הראיות, חוקי ה-DNS מפסיקים לעבוד בכל מקום יחד, וה-API server מקבל thundering herd. קח sysdump, ועשה restart ב-node אחד."),
    b("<strong>No resources for the agent.</strong> A CPU limit that is too low makes policy updates slow exactly when many Pods start. Give it requests and a critical priority class.", "<strong>בלי משאבים ל-agent.</strong> CPU limit נמוך מדי מאט עדכוני policy בדיוק כשהרבה Pods עולים. תן לו requests ו-priority class קריטי."),
    b("<strong>Changing the routing mode on a live cluster.</strong> Nodes with the old mode and nodes with the new one can't talk. Plan it like a migration.", "<strong>לשנות routing mode על cluster חי.</strong> nodes במצב הישן ו-nodes במצב החדש לא מדברים ביניהם. תכנן את זה כמו migration.")
  ],
  interview: [
    { q: b("The Cilium agent is in CrashLoopBackOff on one node. What is the impact, and what do you do?", "ה-agent של Cilium ב-CrashLoopBackOff על node אחד. מה ההשפעה ומה עושים?"), a: b("Existing L3/L4 connections continue, because the programs are in the kernel. New Pods there stay in ContainerCreating, policy and backend changes don't arrive, and Pods with DNS rules can fail to resolve names. So: cordon the node first, to stop new Pods landing on it. Then read the previous container's log and take a sysdump. If it isn't solved quickly, drain the node and continue the investigation without users on it.", "חיבורי L3/L4 קיימים ממשיכים, כי התוכניות ב-kernel. Pods חדשים שם נשארים ב-ContainerCreating, שינויי policy ו-backends לא מגיעים, ו-Pods עם חוקי DNS עלולים לא לפתור שמות. לכן קודם cordon ל-node, כדי שלא ינחתו עליו Pods חדשים. אחר כך log של הקונטיינר הקודם ו-sysdump. אם זה לא נפתר מהר, drain ל-node וממשיכים לחקור בלי משתמשים עליו.") },
    { q: b("How do you reduce the risk of a Cilium upgrade?", "איך מורידים את הסיכון בשדרוג של Cilium?"), a: b("Same version and values in staging first, with the connectivity test. One minor at a time, pre-flight to pull images and validate policies, <code>upgradeCompatibility</code> so the defaults don't move. A slow DaemonSet rollout with drops and DNS errors on a dashboard, and a rollback command written in the change ticket before starting.", "קודם אותה גרסה ואותם values ב-staging, עם connectivity test. גרסת minor אחת בכל פעם, pre-flight שמוריד images ובודק policies, ו-<code>upgradeCompatibility</code> כדי שברירות המחדל לא יזוזו. rollout איטי של ה-DaemonSet עם drops ושגיאות DNS על dashboard, ופקודת rollback שכתובה ב-ticket לפני שמתחילים.") }
  ],
  quiz: [
    { q: b("The agent on a node is down. What still works?", "ה-agent על node למטה. מה עדיין עובד?"), options: [b("Nothing", "כלום"), b("Existing Pods' L3/L4 traffic, with the last known rules", "traffic של L3/L4 ב-Pods קיימים, לפי החוקים האחרונים"), b("Starting new Pods", "הפעלת Pods חדשים"), b("New policies", "policies חדשים")], answer: 1, explain: b("Programs and maps stay in the kernel. Only the component that updates them is missing.", "התוכניות וה-maps נשארים ב-kernel. חסר רק מי שמעדכן אותם.") },
    { q: b("What does upgradeCompatibility do?", "מה עושה upgradeCompatibility?"), options: [b("Skips the pre-flight", "מדלג על ה-pre-flight"), b("Keeps the defaults of the version first installed", "שומר על ברירות המחדל של הגרסה שהותקנה לראשונה"), b("Allows jumping several minors", "מאפשר לדלג על כמה גרסאות minor"), b("Backs up the maps", "מגבה את ה-maps")], answer: 1, explain: b("So the upgrade changes the version, and not also the datapath's behaviour.", "כך השדרוג משנה את הגרסה, ולא גם את ההתנהגות של ה-datapath.") },
    { q: b("Hubble shows \"CT: Map insertion failed\". What is happening?", "Hubble מראה \"CT: Map insertion failed\". מה קורה?"), options: [b("A policy blocks the Pod", "policy חוסם את ה-Pod"), b("The connection tracking map is full", "ה-map של connection tracking מלא"), b("DNS is down", "ה-DNS למטה"), b("BGP lost its peer", "ה-BGP איבד את ה-peer")], answer: 1, explain: b("New connections can't be recorded. map_pressure would have warned you earlier.", "אי אפשר לרשום חיבורים חדשים. המטריקה map_pressure הייתה מזהירה אותך קודם.") }
  ],
  related: ["cilium-datapath", "cilium-network-policy", "ebpf-ecosystem", "k8s-day2-upgrades"]
});

// ------------------------------------------------------------------ glossary
G("Cilium identity", "cilium-network-policy", "A number Cilium gives to each distinct set of security labels. Policy compares identities instead of IPs.", "מספר ש-Cilium נותן לכל צירוף של labels שרלוונטיים לאבטחה. ה-policy משווה identities במקום כתובות IP.", ["security identity"]);
G("ipcache (Cilium)", "cilium-network-policy", "The eBPF map that translates an IP address to a Cilium identity on every node.", "ה-eBPF map שמתרגם כתובת IP ל-identity של Cilium בכל node.");
G("eBPF host routing", "cilium-datapath", "Forwarding between Pod and NIC inside eBPF, without the node's iptables. cilium-dbg status shows Host: BPF.", "העברה בין Pod לכרטיס הרשת בתוך eBPF, בלי ה-iptables של ה-node. ב-cilium-dbg status מופיע Host: BPF.");
G("netkit", "cilium-datapath", "A network device built for eBPF (kernel 6.7+) that replaces the veth pair between a Pod and its node.", "התקן רשת שנבנה בשביל eBPF (מ-kernel 6.7) ומחליף את ה-veth pair בין Pod ל-node שלו.");
G("Native routing", "cilium-datapath", "Pod packets cross the network without a tunnel, so the network must know where each PodCIDR is.", "ה-packets של ה-Pods עוברים ברשת בלי tunnel, ולכן הרשת חייבת לדעת איפה נמצא כל PodCIDR.");
G("DSR (Direct Server Return)", "cilium-datapath", "The backend answers the client directly instead of through the load balancer, and sees the real client IP.", "ה-backend עונה ישירות ל-client במקום דרך ה-load balancer, ורואה את ה-IP האמיתי שלו.", ["Direct Server Return"]);
G("Policy audit mode", "cilium-network-policy", "Cilium logs what a policy would have dropped, without dropping it.", "Cilium רושם ל-log מה ה-policy היה זורק, בלי לזרוק בפועל.");
G("Egress gateway", "cilium-edge-multicluster", "Sends chosen Pods' outgoing traffic through chosen nodes, so it leaves with a fixed IP.", "מעביר traffic יוצא של Pods שנבחרו דרך nodes שנבחרו, כך שהוא יוצא עם IP קבוע.");
G("LB IPAM", "cilium-edge-multicluster", "Cilium's allocator of IPs for LoadBalancer Services, from pools you define.", "הרכיב של Cilium שמקצה כתובות IP ל-Services מסוג LoadBalancer, מתוך pools שאתה מגדיר.");
})();
