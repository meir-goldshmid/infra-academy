/* Hands-on labs: Cilium & eBPF (Hubble, CiliumNetworkPolicy, L7 and DNS policy, kube-proxy replacement).
   Engine: js/labs-cilium.js on top of js/labs-k8s.js. Format: CONTENT_SCHEMA.md ("Labs"). Every solution is played by node tools/test-labs.js. */
(function () {
  const I = window.INFRA = window.INFRA || {}; I.labs = I.labs || [];
  const b = (en, he) => ({ en, he });
  const ksys = "kubectl -n kube-system exec ds/cilium -- ";

  // the shop's images: what each app answers
  function shopImages(E, W) {
    E.addImage(W, "shop/payments", "2.3.1", { port: 8080, mem: 40, size: 48, logs: ["{\"level\":\"info\",\"msg\":\"payments listening\",\"addr\":\":8080\"}"],
      serve: (req) => { const m = (req.method || "GET").toUpperCase(), p = (req.path || "/").split("?")[0];
        if (p === "/healthz") return { status: 200, body: "ok" };
        if (p === "/api/v1/charge" && m === "POST") return { status: 201, body: "{\"status\":\"charged\",\"id\":\"ch_8f2a\"}", headers: { "content-type": "application/json" } };
        if (p === "/api/v1/charge") return { status: 405, body: "{\"error\":\"method not allowed\"}" };
        return { status: 200, body: "{\"service\":\"payments\",\"version\":\"2.3.1\"}", headers: { "content-type": "application/json" } }; } });
    E.addImage(W, "shop/checkout", "1.9.0", { port: 8080, mem: 40, size: 52, logs: ["{\"level\":\"info\",\"msg\":\"checkout listening\",\"addr\":\":8080\"}"], paths: { "/": "{\"service\":\"checkout\",\"version\":\"1.9.0\"}", "/healthz": "ok" } });
    E.addImage(W, "shop/orders-api", "3.2.0", { port: 8080, mem: 50, size: 61, logs: ["{\"level\":\"info\",\"msg\":\"orders-api listening\",\"addr\":\":8080\"}"],
      serve: (req) => { const m = (req.method || "GET").toUpperCase(), p = (req.path || "/").split("?")[0], j = { "content-type": "application/json" };
        if (p === "/healthz") return { status: 200, body: "ok" };
        let mm;
        if (p === "/api/v1/orders" && m === "GET") return { status: 200, body: "[{\"id\":\"41\",\"total\":42.5},{\"id\":\"42\",\"total\":18.0}]", headers: j };
        if (p === "/api/v1/orders" && m === "POST") return { status: 201, body: "{\"id\":\"43\"}", headers: j };
        if ((mm = p.match(/^\/api\/v1\/orders\/(\d+)$/))) { if (m === "GET") return { status: 200, body: `{"id":"${mm[1]}","total":18.0,"status":"paid"}`, headers: j }; if (m === "DELETE") return { status: 200, body: `{"deleted":"${mm[1]}"}`, headers: j }; }
        if (p.startsWith("/admin")) return { status: 200, body: "{\"admin\":true}", headers: j };
        return { status: 404, body: "{\"error\":\"not found\"}", headers: j }; } });
    E.addImage(W, "shop/reporting", "1.0.4", { port: 9000, mem: 30, size: 35, logs: ["{\"level\":\"info\",\"msg\":\"nightly report job scheduler started\"}"], paths: { "/healthz": "ok" } });
  }

  // ======================================================================
  const CNP_SKEL = [
    "# Allow ONLY checkout (namespace shop) to reach payments on TCP 8080.",
    "# Two Cilium details matter here:",
    "#  - in a CiliumNetworkPolicy, fromEndpoints only matches pods in the policy's own",
    "#    namespace unless the selector names another one with k8s:io.kubernetes.pod.namespace",
    "#  - ports in Cilium CRDs are strings (\"8080\"), not numbers",
    "apiVersion: cilium.io/v2",
    "kind: CiliumNetworkPolicy",
    "metadata:",
    "  name: allow-checkout-to-payments",
    "  namespace: payments",
    "spec:",
    "  endpointSelector:",
    "    matchLabels:",
    "      app: payments",
    "  ingress:",
    "    - fromEndpoints:",
    "        - matchLabels:",
    "            app: checkout",
    "            # TODO: checkout lives in another namespace",
    "      toPorts:",
    "        - ports:",
    "            - port: 8080      # TODO: a string",
    "              protocol: TCP",
    ""].join("\n");
  const CNP_OK = [
    "apiVersion: cilium.io/v2",
    "kind: CiliumNetworkPolicy",
    "metadata:",
    "  name: allow-checkout-to-payments",
    "  namespace: payments",
    "spec:",
    "  endpointSelector:",
    "    matchLabels:",
    "      app: payments",
    "  ingress:",
    "    - fromEndpoints:",
    "        - matchLabels:",
    "            app: checkout",
    "            k8s:io.kubernetes.pod.namespace: shop",
    "      toPorts:",
    "        - ports:",
    "            - port: \"8080\"",
    "              protocol: TCP",
    ""].join("\n");
  I.labs.push({
    id: "cilium-hubble-drops", topic: "cilium", level: 2, icon: "🐝", minutes: 30,
    title: b("Who dropped my packets? Hubble", "מי זרק לי את הפקטות? Hubble"),
    brief: b(
      "09:05, the page: <b>checkout: payment calls timing out, 100% of orders failing</b>. Nothing was deployed today, but a teammate from the security guild applied \"a default-deny\" to the <code>payments</code> namespace an hour ago. The cluster runs <b>Cilium</b> as its CNI, with kube-proxy replacement. Your job: prove where the packets die with <b>Hubble</b> (not with guesses), then write a <b>CiliumNetworkPolicy</b> that lets exactly checkout → payments:8080 through, and nothing else.",
      "09:05, ה-page: <b>checkout: קריאות התשלום נופלות על timeout, 100% מההזמנות נכשלות</b>. שום דבר לא עלה היום, אבל חבר צוות מגילדת האבטחה החיל לפני שעה \"default-deny\" על ה-namespace של <code>payments</code>. ה-cluster רץ עם <b>Cilium</b> בתור CNI, כולל kube-proxy replacement. המשימה שלך: להוכיח עם <b>Hubble</b> איפה הפקטות מתות (לא לנחש), ואז לכתוב <b>CiliumNetworkPolicy</b> שמעביר בדיוק את checkout אל payments:8080, ושום דבר אחר."),
    lessons: ["cilium-network-policy", "cilium-operations", "k8s-cni-compared", "k8s-security-policy"],
    commands: ["cilium status [--wait]", "cilium hubble enable", "cilium hubble port-forward &", "hubble status", "hubble observe --namespace <ns> --verdict DROPPED [--last N] [-f]", "hubble observe --from-pod <ns>/<pod> --to-namespace <ns> --verdict FORWARDED", "kubectl -n shop exec deploy/checkout -- curl -s --max-time 3 -X POST http://payments.payments:8080/api/v1/charge", "kubectl -n kube-system exec ds/cilium -- cilium-dbg monitor --type drop", "kubectl -n kube-system exec ds/cilium -- cilium-dbg endpoint list", "kubectl get netpol,cnp,ccnp -A", "kubectl get pods -n kube-system -l k8s-app=cilium -o wide", "nano policies/allow-checkout-to-payments.yaml", "kubectl apply -f policies/allow-checkout-to-payments.yaml", "kubectl get cnp -n payments"],
    view: ["k8s"],
    setup(W, E) {
      const c = I.labCluster(W, E, { namespaces: ["shop", "payments"], nodes: ["worker-1", "worker-2"], type: "m5.xlarge" });
      E.ciliumInstall(W, c, { kpr: true });
      shopImages(E, W);
      E.apply(W, c, [
        E.deployment("frontend", { ns: "shop", image: "nginx:1.27", replicas: 2, ports: [80] }),
        E.deployment("checkout", { ns: "shop", image: "shop/checkout:1.9.0", replicas: 2, ports: [8080] }),
        E.deployment("payments", { ns: "payments", image: "shop/payments:2.3.1", replicas: 2, ports: [8080] }),
        E.service("frontend", { ns: "shop", ports: [{ port: 80, targetPort: 80, protocol: "TCP" }] }),
        E.service("checkout", { ns: "shop", ports: [{ port: 8080, targetPort: 8080, protocol: "TCP" }] }),
        E.service("payments", { ns: "payments", ports: [{ port: 8080, targetPort: 8080, protocol: "TCP" }] }),
        { apiVersion: "networking.k8s.io/v1", kind: "NetworkPolicy", metadata: { name: "default-deny-ingress", namespace: "payments", creationTimestamp: -3600, annotations: { "policy.shop.example/owner": "security-guild", "policy.shop.example/ticket": "SEC-1187 zero-trust rollout" } }, spec: { podSelector: {}, policyTypes: ["Ingress"] } }
      ]);
      E.ciliumTraffic(W, [
        { ns: "shop", from: { app: "checkout" }, url: "http://payments.payments:8080/api/v1/charge", method: "POST", every: 4 },
        { ns: "shop", from: { app: "frontend" }, url: "http://checkout:8080/", every: 5 }
      ]);
      W.hosts.laptop.dirs.push("/home/dev/lab/policies");
      E.write(W, "/home/dev/lab/policies/allow-checkout-to-payments.yaml", CNP_SKEL);
    },
    warmup: 40,
    tasks: [
      { id: "status", t: b("Start where every Cilium incident starts: check that the agents, the operator and Envoy are healthy, and how many pods Cilium manages.", "התחל מאיפה שכל תקלת Cilium מתחילה: בדוק שה-agents, ה-operator ו-Envoy תקינים, וכמה Pod-ים Cilium מנהל."),
        why: b("All green: one agent per node (a DaemonSet), the operator, and Envoy for L7. So the CNI itself is healthy, and the problem is policy, not a broken datapath. Notice <b>Hubble Relay: disabled</b>: you will need it in a minute.", "הכול ירוק: agent אחד לכל node (DaemonSet), ה-operator, ו-Envoy בשביל L7. כלומר ה-CNI עצמו תקין, והבעיה היא policy, לא datapath שבור. שים לב ל-<b>Hubble Relay: disabled</b>: תצטרך אותו עוד דקה."),
        hints: [b("The cilium CLI on your laptop talks to the cluster through your kubeconfig, like kubectl.", "ה-CLI של cilium על הלפטופ מדבר עם ה-cluster דרך ה-kubeconfig, כמו kubectl."), b("<code>cilium status --wait</code>", "<code>cilium status --wait</code>")],
        check: (Q) => Q.ran(/^cilium status/) },
      { id: "repro", t: b("Reproduce the page from the app's point of view: from a <code>checkout</code> pod, POST to <code>http://payments.payments:8080/api/v1/charge</code>. Is it refused, or does it hang?", "שחזר את ה-page מנקודת המבט של האפליקציה: מתוך Pod של <code>checkout</code>, שלח POST ל-<code>http://payments.payments:8080/api/v1/charge</code>. החיבור נדחה, או שהוא נתקע?"),
        why: b("It hangs until the timeout. A <b>timeout</b>, not <i>connection refused</i>, is the fingerprint of a network policy: the packet is silently dropped, so the client waits. Refused would mean the packet arrived and nothing listened.", "הוא נתקע עד ה-timeout. <b>timeout</b>, ולא <i>connection refused</i>, הוא טביעת האצבע של network policy: הפקטה נזרקת בשקט, אז הלקוח מחכה. refused היה אומר שהפקטה הגיעה ואף אחד לא האזין."),
        hints: [b("<code>kubectl exec</code> runs a command inside the pod, with the pod's network and identity. Always set <code>--max-time</code> so a drop doesn't freeze your terminal.", "הפקודה <code>kubectl exec</code> מריצה פקודה בתוך ה-Pod, עם הרשת וה-identity שלו. תמיד תוסיף <code>--max-time</code> כדי ש-drop לא יקפיא לך את הטרמינל."), b("<code>kubectl -n shop exec deploy/checkout -- curl -s --max-time 3 -X POST http://payments.payments:8080/api/v1/charge</code>", "<code>kubectl -n shop exec deploy/checkout -- curl -s --max-time 3 -X POST http://payments.payments:8080/api/v1/charge</code>")],
        check: (Q) => Q.cil.mine(f => f.verdict === "DROPPED" && f.src.app === "checkout" && f.dst.app === "payments").length > 0 },
      { id: "hubble", t: b("Turn on the cluster-wide flow view: enable <b>Hubble Relay</b>, wait until it is ready, open a port-forward to it, and confirm with <code>hubble status</code> that all nodes are connected.", "הפעל את תצוגת ה-flows של כל ה-cluster: הפעל את <b>Hubble Relay</b>, חכה שיהיה מוכן, פתח אליו port-forward, ווודא עם <code>hubble status</code> שכל ה-nodes מחוברים."),
        why: b("Hubble itself runs inside every agent and already records flows from the eBPF datapath. <b>Relay</b> collects them from all nodes into one gRPC endpoint (port 4245), which is what the <code>hubble</code> CLI talks to.", "Hubble עצמו רץ בתוך כל agent וכבר רושם flows מה-datapath של eBPF. ה-<b>Relay</b> אוסף אותם מכל ה-nodes ל-endpoint אחד של gRPC (port 4245), ואליו ה-CLI של <code>hubble</code> מדבר."),
        hints: [b("Three steps: <code>cilium hubble enable</code>, then <code>cilium status --wait</code> until Hubble Relay is OK, then <code>cilium hubble port-forward &amp;</code>.", "שלושה צעדים: <code>cilium hubble enable</code>, אחר כך <code>cilium status --wait</code> עד ש-Hubble Relay מראה OK, ואז <code>cilium hubble port-forward &amp;</code>."), b("Then <code>hubble status</code>. (Shortcut on real clusters: <code>hubble observe -P</code> opens the port-forward for you.)", "ואז <code>hubble status</code>. (קיצור דרך ב-clusters אמיתיים: <code>hubble observe -P</code> פותח את ה-port-forward בשבילך.)")],
        check: (Q) => Q.cil.relay() && !!Q.cil.c().cilium.hubOK },
      { id: "observe", t: b("Ask Hubble for the dropped flows into the <code>payments</code> namespace. Read one line: who is the source, by which <b>identity</b>, in which direction was it denied, and why?", "בקש מ-Hubble את ה-flows שנזרקו בדרך ל-namespace של <code>payments</code>. קרא שורה אחת: מי המקור, עם איזה <b>identity</b>, באיזה כיוון זה נחסם, ולמה?"),
        why: b("<code>policy-verdict:none INGRESS DENIED</code> means: on the payments side (ingress), no rule matched, and the endpoint is in default-deny. The next line, <code>Policy denied DROPPED</code>, is the drop itself. Note that the background checkout traffic shows up too: Hubble sees every flow, not only your test.", "השורה <code>policy-verdict:none INGRESS DENIED</code> אומרת: בצד של payments (ingress) אף כלל לא התאים, וה-endpoint נמצא ב-default-deny. השורה הבאה, <code>Policy denied DROPPED</code>, היא ה-drop עצמו. שים לב שגם התעבורה הרגילה של checkout מופיעה: Hubble רואה כל flow, לא רק את הבדיקה שלך."),
        hints: [b("<code>hubble observe</code> filters by namespace, pod and verdict. Without <code>--last</code> it prints the last 20 flows.", "הפקודה <code>hubble observe</code> מסננת לפי namespace, Pod ו-verdict. בלי <code>--last</code> הוא מדפיס את 20 ה-flows האחרונים."), b("<code>hubble observe --namespace payments --verdict DROPPED --last 10</code>", "<code>hubble observe --namespace payments --verdict DROPPED --last 10</code>")],
        check: (Q) => Q.cil.shown(f => f.verdict === "DROPPED" && f.dst.app === "payments").length > 0 },
      { id: "monitor", t: b("See the same drops one level lower, from the agent itself: run the datapath monitor for drops inside a Cilium agent pod.", "ראה את אותם drops רמה אחת למטה, מתוך ה-agent עצמו: הרץ את ה-monitor של ה-datapath על drops בתוך Pod של agent של Cilium."),
        why: b("<code>cilium-dbg monitor</code> prints raw eBPF events on <b>that node only</b>: the endpoint ID, the identities (<code>12345-&gt;23456</code>) and the source file in the BPF program. It works even when Hubble is off, which makes it the tool of last resort.", "הפקודה <code>cilium-dbg monitor</code> מדפיסה אירועי eBPF גולמיים <b>רק על ה-node הזה</b>: ה-ID של ה-endpoint, ה-identities (<code>12345-&gt;23456</code>) וקובץ המקור בתוכנית ה-BPF. הוא עובד גם כש-Hubble כבוי, ולכן הוא הכלי של המוצא האחרון."),
        hints: [b("Since Cilium 1.15 the in-agent binary is <code>cilium-dbg</code>. <code>exec ds/cilium</code> picks one agent pod for you.", "מאז Cilium 1.15 הבינארי שבתוך ה-agent נקרא <code>cilium-dbg</code>. <code>exec ds/cilium</code> בוחר בשבילך Pod אחד של agent."), b("<code>kubectl -n kube-system exec ds/cilium -- cilium-dbg monitor --type drop</code> (if it shows nothing, that agent's node has no payments pod: pick another agent from <code>kubectl -n kube-system get pods -l k8s-app=cilium -o wide</code>)", "<code>kubectl -n kube-system exec ds/cilium -- cilium-dbg monitor --type drop</code> (אם לא מופיע כלום, על ה-node של ה-agent הזה אין Pod של payments: בחר agent אחר מתוך <code>kubectl -n kube-system get pods -l k8s-app=cilium -o wide</code>)")],
        check: (Q) => Q.ran(/cilium-dbg monitor\b.*(--type[ =]drop|-t drop)/) },
      { id: "find", t: b("Find the policy that put payments into default-deny. List every kind of network policy in the cluster, then confirm on an agent that the payments endpoints have <b>ingress enforcement Enabled</b>.", "מצא את ה-policy שהכניס את payments ל-default-deny. הצג כל סוג של network policy ב-cluster, ואז ודא על agent שב-endpoints של payments מופיע <b>ingress enforcement Enabled</b>."),
        why: b("It's a plain Kubernetes <b>NetworkPolicy</b> (<code>default-deny-ingress</code>, <code>podSelector: {}</code>). Cilium enforces Kubernetes NetworkPolicies and its own CRDs in the same engine, so you must look at all three kinds: <code>netpol</code>, <code>cnp</code> and <code>ccnp</code>. A cluster-wide CCNP is the one people forget.", "זה <b>NetworkPolicy</b> רגיל של Kubernetes (<code>default-deny-ingress</code>, <code>podSelector: {}</code>). Cilium אוכף NetworkPolicies של Kubernetes ואת ה-CRDs שלו באותו מנוע, אז צריך להסתכל על שלושת הסוגים: <code>netpol</code>, <code>cnp</code> ו-<code>ccnp</code>. CCNP ברמת ה-cluster הוא זה שאנשים שוכחים."),
        hints: [b("kubectl accepts several kinds at once, separated by commas, and <code>-A</code> for all namespaces.", "kubectl מקבל כמה סוגים בבת אחת, מופרדים בפסיקים, ו-<code>-A</code> לכל ה-namespaces."), b("<code>kubectl get netpol,cnp,ccnp -A</code>, then <code>kubectl -n kube-system exec ds/cilium -- cilium-dbg endpoint list</code>", "<code>kubectl get netpol,cnp,ccnp -A</code>, ואז <code>kubectl -n kube-system exec ds/cilium -- cilium-dbg endpoint list</code>")],
        check: (Q) => Q.ran(/get [^|]*(netpol|networkpolic)/) && Q.ran(/cilium-dbg endpoint (list|ls)/) },
      { id: "cnp", t: b("Write the fix in the editor: complete <code>policies/allow-checkout-to-payments.yaml</code> (two TODOs) so that only <code>shop/checkout</code> may reach <code>payments</code> on TCP 8080, then apply it. Don't delete the default-deny.", "כתוב את התיקון בעורך: השלם את <code>policies/allow-checkout-to-payments.yaml</code> (שני TODO) כך שרק <code>shop/checkout</code> יוכל להגיע ל-<code>payments</code> ב-TCP 8080, ואז החל אותו. אל תמחק את ה-default-deny."),
        why: b("Two classic traps: <code>port: 8080</code> as a number is rejected by the CRD schema (ports are strings), and <code>fromEndpoints</code> without <code>k8s:io.kubernetes.pod.namespace</code> only matches pods in <code>payments</code> itself, so the policy applies but still drops checkout. Hubble shows you the second one immediately.", "שתי מלכודות קלאסיות: <code>port: 8080</code> כמספר נדחה על ידי ה-schema של ה-CRD (ports הם strings), ו-<code>fromEndpoints</code> בלי <code>k8s:io.kubernetes.pod.namespace</code> תופס רק Pod-ים בתוך <code>payments</code> עצמו, כך שה-policy נכנס לתוקף ובכל זאת checkout נזרק. Hubble מראה לך את המלכודת השנייה מיד."),
        hints: [b("<code>nano policies/allow-checkout-to-payments.yaml</code>. Add the namespace label under <code>matchLabels</code>, and quote the port.", "<code>nano policies/allow-checkout-to-payments.yaml</code>. הוסף את ה-label של ה-namespace מתחת ל-<code>matchLabels</code>, ושים את ה-port במרכאות."), b("Under <code>app: checkout</code> add <code>k8s:io.kubernetes.pod.namespace: shop</code>; change the port to <code>port: \"8080\"</code>. Then <code>kubectl apply -f policies/allow-checkout-to-payments.yaml</code> and <code>kubectl get cnp -n payments</code> (VALID must be True).", "מתחת ל-<code>app: checkout</code> הוסף <code>k8s:io.kubernetes.pod.namespace: shop</code>; שנה את ה-port ל-<code>port: \"8080\"</code>. אחר כך <code>kubectl apply -f policies/allow-checkout-to-payments.yaml</code> ו-<code>kubectl get cnp -n payments</code> (VALID חייב להיות True).")],
        check: (Q) => { const p = Q.cil.cnps("payments").find(Q.cil.valid); if (!p || !Q.k.get("NetworkPolicy", "default-deny-ingress", "payments")) return false; const ok = Q.cil.req("http://payments.payments:8080/api/v1/charge", { app: "checkout" }, "shop", "POST"); const bad = Q.cil.req("http://payments.payments:8080/healthz", { app: "frontend" }, "shop"); return ok && ok.status === 201 && bad && bad.err === "timeout"; } },
      { id: "verify", t: b("Prove the fix with data, not hope: show checkout → payments flows that are now <b>FORWARDED</b>.", "הוכח את התיקון עם נתונים, לא עם תקווה: הצג flows מ-checkout ל-payments שעכשיו הם <b>FORWARDED</b>."),
        why: b("Now you see <code>policy-verdict:L3-L4 INGRESS ALLOWED</code> followed by <code>to-endpoint FORWARDED</code>. L3-L4 means the match used both the source identity and the port. This line is what you paste in the incident channel.", "עכשיו מופיע <code>policy-verdict:L3-L4 INGRESS ALLOWED</code> ואחריו <code>to-endpoint FORWARDED</code>. L3-L4 אומר שההתאמה השתמשה גם ב-identity של המקור וגם ב-port. את השורה הזאת מדביקים בערוץ של התקלה."),
        hints: [b("Filter by the source pod and the destination namespace, and only FORWARDED.", "סנן לפי ה-Pod של המקור, ה-namespace של היעד, ורק FORWARDED."), b("<code>hubble observe --from-pod shop/checkout --to-namespace payments --verdict FORWARDED --last 5</code>", "<code>hubble observe --from-pod shop/checkout --to-namespace payments --verdict FORWARDED --last 5</code>")],
        check: (Q) => { const p = Q.cil.cnps("payments").find(Q.cil.valid); return !!p && Q.cil.shown(f => f.verdict === "FORWARDED" && f.src.app === "checkout" && f.dst.app === "payments" && f.at >= p.metadata.creationTimestamp).length > 0; } },
      { id: "least", t: b("Least privilege check: from a <code>frontend</code> pod, try to reach payments. It must still be dropped.", "בדיקת least privilege: מתוך Pod של <code>frontend</code>, נסה להגיע ל-payments. זה חייב עדיין להיזרק."),
        why: b("frontend has a different identity (different labels), so no rule matches it and default-deny still applies. Always test the negative path after a policy change: an allow rule that is too broad looks exactly like a working fix.", "ל-frontend יש identity אחר (labels אחרים), אז אף כלל לא מתאים לו וה-default-deny עדיין חל. תמיד תבדוק את המסלול השלילי אחרי שינוי policy: כלל היתר רחב מדי נראה בדיוק כמו תיקון שעובד."),
        hints: [b("Same curl as before, from <code>deploy/frontend</code>.", "אותו curl כמו קודם, מתוך <code>deploy/frontend</code>."), b("<code>kubectl -n shop exec deploy/frontend -- curl -s --max-time 3 http://payments.payments:8080/healthz</code>", "<code>kubectl -n shop exec deploy/frontend -- curl -s --max-time 3 http://payments.payments:8080/healthz</code>")],
        check: (Q) => { const p = Q.cil.cnps("payments").find(Q.cil.valid); return !!p && Q.cil.mine(f => f.verdict === "DROPPED" && f.src.app === "frontend" && f.dst.app === "payments" && f.at >= p.metadata.creationTimestamp).length > 0; } },
      { id: "union", t: b("Decide: the Kubernetes <code>default-deny-ingress</code> is still there. Why does checkout get through now?", "החלט: ה-<code>default-deny-ingress</code> של Kubernetes עדיין קיים. למה checkout עובר עכשיו?"),
        ask: {
          q: b("Why does the CNP win over the default-deny NetworkPolicy?", "למה ה-CNP גובר על ה-NetworkPolicy של default-deny?"),
          options: [
            b("Cilium policies have higher priority than Kubernetes NetworkPolicies", "ל-policies של Cilium יש עדיפות גבוהה יותר מ-NetworkPolicies של Kubernetes"),
            b("Allow rules add up: default-deny only says 'deny what nothing allows', and the CNP allows checkout. The newest policy replaces the older one", "כללי היתר מצטברים: default-deny אומר רק 'חסום מה שאף כלל לא מתיר', וה-CNP מתיר את checkout. ה-policy החדש מחליף את הישן"),
            b("Allow rules add up: default-deny only says 'deny what nothing allows', and the CNP allows checkout. Both policies stay in force", "כללי היתר מצטברים: default-deny אומר רק 'חסום מה שאף כלל לא מתיר', וה-CNP מתיר את checkout. שני ה-policies נשארים בתוקף")
          ],
          answer: 2,
          why: [b("There is no priority between allow policies. Only explicit <b>deny</b> rules (<code>ingressDeny</code>/<code>egressDeny</code> in Cilium) beat allows.", "אין עדיפות בין policies של היתר. רק כללי <b>deny</b> מפורשים (<code>ingressDeny</code>/<code>egressDeny</code> ב-Cilium) גוברים על היתר."), b("Nothing is replaced: the default-deny still blocks frontend, as you just saw.", "שום דבר לא מוחלף: ה-default-deny עדיין חוסם את frontend, כמו שראית הרגע."), null],
          explain: b("Right. A pod selected by any policy for a direction is in default-deny for that direction; traffic passes if <b>any</b> rule from <b>any</b> policy (Kubernetes or Cilium) allows it, unless a deny rule matches. That's why default-deny + small allow policies is the safe pattern.", "נכון. Pod שנבחר על ידי policy כלשהו לכיוון מסוים נמצא ב-default-deny בכיוון הזה; תעבורה עוברת אם <b>כלל כלשהו</b> מ-<b>policy כלשהו</b> (של Kubernetes או של Cilium) מתיר אותה, אלא אם כלל deny תופס אותה. לכן default-deny ועוד policies קטנים של היתר הוא הדפוס הבטוח.")
        },
        hints: [b("Think about what frontend's result told you.", "תחשוב מה התוצאה של frontend אמרה לך.")] }
    ],
    debrief: b(
      "You debugged a network policy outage the way seniors do: health first (<code>cilium status</code>), reproduce from the app (a timeout, not refused), then evidence from the datapath (<code>hubble observe --verdict DROPPED</code> named the direction and the identity), then the smallest fix (a CNP that allows one identity on one port), then proof both ways (FORWARDED for checkout, still DROPPED for frontend). Policies are additive allow-lists on top of default-deny, and Cilium enforces Kubernetes and Cilium policies in one engine.",
      "דיבגת תקלת network policy כמו שעושים בכירים: קודם בריאות (<code>cilium status</code>), אחר כך שחזור מהאפליקציה (timeout, לא refused), אחר כך ראיות מה-datapath (<code>hubble observe --verdict DROPPED</code> הראה את הכיוון ואת ה-identity), אחר כך התיקון הקטן ביותר (CNP שמתיר identity אחד על port אחד), ולבסוף הוכחה לשני הכיוונים (FORWARDED ל-checkout, ועדיין DROPPED ל-frontend). policies הם רשימות היתר שמצטברות מעל default-deny, ו-Cilium אוכף policies של Kubernetes ושל Cilium במנוע אחד."),
    tips: [
      b("Live tail of drops while you change things: <code>hubble observe --verdict DROPPED -f</code> (add <code>--namespace payments</code> to cut the noise).", "למעקב חי אחרי drops בזמן שאתה משנה דברים, הרץ <code>hubble observe --verdict DROPPED -f</code>; הוסף <code>--namespace payments</code> כדי להוריד רעש."),
      b("<code>alias ks='kubectl -n kube-system'</code> then <code>ks exec ds/cilium -- cilium-dbg status</code>. Saves a lot of typing on Cilium pages.", "הגדר <code>alias ks='kubectl -n kube-system'</code> וכתוב <code>ks exec ds/cilium -- cilium-dbg status</code> במקום הפקודה המלאה. זה חוסך הרבה הקלדה בתקלות של Cilium."),
      b("<code>cilium status --wait</code> blocks until everything is ready: use it in scripts and after every Cilium change.", "הפקודה <code>cilium status --wait</code> מחכה עד שהכול מוכן: השתמש בו בסקריפטים ואחרי כל שינוי ב-Cilium."),
      b("Write policies visually at <code>editor.networkpolicy.io</code>: it draws the allowed flows and exports Kubernetes or Cilium YAML.", "אפשר לכתוב policies בצורה ויזואלית ב-<code>editor.networkpolicy.io</code>: הוא מצייר את ה-flows המותרים ומייצא YAML של Kubernetes או של Cilium."),
      b("Roll out zero trust as default-deny plus a DNS allow rule first, then one small allow policy per flow you see in Hubble.", "פורסים zero trust ככה: קודם default-deny ועוד כלל שמתיר DNS, ואז policy קטן של היתר לכל flow שאתה רואה ב-Hubble.")
    ],
    followups: [
      { level: 1, q: b("What is a Cilium identity, and why does Cilium use it instead of IP addresses?", "מה זה identity ב-Cilium, ולמה Cilium משתמש בו במקום בכתובות IP?"), a: b("A number derived from a pod's security-relevant labels plus its namespace. All pods with the same labels share it. Pod IPs change on every restart; identities don't, so policy maps stay small and stable, and a new replica is allowed instantly without rewriting rules.", "מספר שנגזר מה-labels הרלוונטיים לאבטחה של ה-Pod ומה-namespace שלו. לכל ה-Pod-ים עם אותם labels יש אותו מספר. כתובות IP של Pod-ים משתנות בכל restart, ה-identity לא, אז מפות ה-policy נשארות קטנות ויציבות, ו-replica חדש מקבל הרשאה מיד בלי לכתוב חוקים מחדש.") },
      { level: 2, q: b("Hubble shows DROPPED but the app logs show nothing. Why, and what does the client see?", "Hubble מראה DROPPED אבל בלוגים של האפליקציה אין כלום. למה, ומה הלקוח רואה?"), a: b("An L3/L4 drop happens in the kernel before the packet reaches the server socket, so the server never logs it. The client sees a connect timeout (SYN with no answer). With L7 rules it's different: Envoy answers 403 Access denied, which the client sees immediately.", "drop ב-L3/L4 קורה ב-kernel לפני שהפקטה מגיעה ל-socket של השרת, אז השרת אף פעם לא רושם את זה. הלקוח רואה timeout בהתחברות (SYN בלי תשובה). עם כללי L7 זה שונה: Envoy עונה 403 Access denied, והלקוח רואה את זה מיד.") },
      { level: 3, q: b("How would you roll out default-deny across 40 namespaces owned by different teams without an outage?", "איך היית פורס default-deny על 40 namespaces של צוותים שונים בלי תקלה?"), a: b("Observe first: collect two weeks of Hubble flows per namespace and generate allow policies from real traffic. Ship the allow policies before the deny. Use policy audit mode (<code>policy-audit-mode</code> or per-endpoint) so drops are logged as AUDIT, not enforced, and alert on audit verdicts. Then enable default-deny namespace by namespace with an owner on call, a runbook, and a one-line rollback. Keep a DNS allow and kube-apiserver allow in a CCNP so nobody forgets them.", "קודם מתבוננים: אוספים שבועיים של flows ב-Hubble לכל namespace ומייצרים policies של היתר מהתעבורה האמיתית. משחררים את ה-policies של ההיתר לפני ה-deny. משתמשים ב-audit mode (<code>policy-audit-mode</code> או ברמת endpoint) כך שה-drops נרשמים כ-AUDIT ולא נאכפים, ומתריעים על audit verdicts. אחר כך מפעילים default-deny namespace אחרי namespace, עם בעלים ב-on-call, runbook ו-rollback של שורה אחת. את ההיתר ל-DNS ול-kube-apiserver שמים ב-CCNP כדי שאף אחד לא ישכח אותם.") },
      { level: 4, q: b("Design network policy governance for a 300-engineer org: who writes policies, how are they reviewed, and how do you know they work?", "תכנן governance ל-network policies בארגון של 300 מהנדסים: מי כותב policies, איך עושים להם review, ואיך יודעים שהם עובדים?"), a: b("Platform owns CCNPs for baselines (default-deny, DNS, monitoring, kube-apiserver) and deny rules for hard boundaries (no prod to dev). App teams own namespaced CNPs next to their Helm charts, generated from Hubble data and reviewed in the same PR as the code that adds a dependency. CI validates schema and runs a policy test (expected allow/deny matrix). In prod: Hubble metrics on policy drops per namespace with alerts, a weekly report of unused allow rules, and audit mode for every new namespace's first week. Success metric: % of workloads under default-deny, and zero unexpected drop pages.", "ה-platform מחזיק CCNPs לבסיס (default-deny, DNS, monitoring, kube-apiserver) וכללי deny לגבולות קשיחים (אין prod אל dev). צוותי האפליקציה מחזיקים CNPs ברמת namespace ליד ה-Helm charts שלהם, שנוצרים מנתוני Hubble ועוברים review באותו PR של הקוד שמוסיף את התלות. ה-CI בודק schema ומריץ בדיקת policy (מטריצה צפויה של allow/deny). ב-production: metrics של Hubble על drops לפי namespace עם התראות, דוח שבועי של כללי היתר שלא בשימוש, ו-audit mode בשבוע הראשון של כל namespace חדש. מדד ההצלחה: אחוז ה-workloads תחת default-deny, ואפס pages על drops לא צפויים.") }
    ],
    solution: [
      "cilium status --wait",
      "kubectl -n shop exec deploy/checkout -- curl -s --max-time 3 -X POST http://payments.payments:8080/api/v1/charge",
      "hubble observe",
      "cilium hubble enable",
      "cilium status --wait",
      "cilium hubble port-forward &",
      "hubble status",
      "hubble observe --namespace payments --verdict DROPPED --last 10",
      ksys + "cilium-dbg monitor --type drop",
      "kubectl get netpol,cnp,ccnp -A",
      ksys + "cilium-dbg endpoint list",
      { write: "/home/dev/lab/policies/allow-checkout-to-payments.yaml", content: CNP_SKEL.replace("            # TODO: checkout lives in another namespace\n", "") },
      "kubectl apply -f policies/allow-checkout-to-payments.yaml",
      { write: "/home/dev/lab/policies/allow-checkout-to-payments.yaml", content: CNP_OK },
      "kubectl apply -f policies/allow-checkout-to-payments.yaml",
      "kubectl get cnp -n payments",
      "sleep 10",
      "hubble observe --from-pod shop/checkout --to-namespace payments --verdict FORWARDED --last 5",
      "kubectl -n shop exec deploy/frontend -- curl -s --max-time 3 http://payments.payments:8080/healthz",
      { answer: "union" }
    ]
  });

  // ======================================================================
  const L7_SKEL = [
    "# orders-api: the reporting job may READ orders, nothing else.",
    "# Allowed: GET /api/v1/...   Everything else (DELETE, POST, /admin) must get 403 from Envoy.",
    "apiVersion: cilium.io/v2",
    "kind: CiliumNetworkPolicy",
    "metadata:",
    "  name: orders-api-read-only",
    "  namespace: shop",
    "spec:",
    "  endpointSelector:",
    "    matchLabels:",
    "      app: orders-api",
    "  ingress:",
    "    - fromEndpoints:",
    "        - matchLabels:",
    "            app: reporting",
    "      toPorts:",
    "        - ports:",
    "            - port: \"8080\"",
    "              protocol: TCP",
    "          # TODO: add L7 rules here (rules: -> http: -> method + path regex)",
    ""].join("\n");
  const L7_OK = L7_SKEL.replace("          # TODO: add L7 rules here (rules: -> http: -> method + path regex)\n", "          rules:\n            http:\n              - method: GET\n                path: \"/api/v1/.*\"\n");
  const EG_SKEL = [
    "# checkout may only talk to the payment provider's API, over HTTPS.",
    "apiVersion: cilium.io/v2",
    "kind: CiliumNetworkPolicy",
    "metadata:",
    "  name: checkout-egress",
    "  namespace: shop",
    "spec:",
    "  endpointSelector:",
    "    matchLabels:",
    "      app: checkout",
    "  egress:",
    "    - toFQDNs:",
    "        - matchName: api.payments-provider.example",
    "      toPorts:",
    "        - ports:",
    "            - port: \"443\"",
    "              protocol: TCP",
    ""].join("\n");
  const EG_DNS = [
    "    # DNS to kube-dns, through Cilium's DNS proxy: this is how toFQDNs learns the IPs",
    "    - toEndpoints:",
    "        - matchLabels:",
    "            k8s:io.kubernetes.pod.namespace: kube-system",
    "            k8s:k8s-app: kube-dns",
    "      toPorts:",
    "        - ports:",
    "            - port: \"53\"",
    "              protocol: ANY",
    "          rules:",
    "            dns:",
    "              - matchPattern: \"*\"",
    ""].join("\n");
  const EG_OK = EG_SKEL + EG_DNS;
  I.labs.push({
    id: "cilium-l7-dns-policy", topic: "cilium", level: 3, icon: "🛂", minutes: 40,
    title: b("L7 and DNS policy: the API must only allow GET", "Policy של L7 ו-DNS: ה-API חייב להתיר רק GET"),
    brief: b(
      "Post-mortem action items from last night: (1) a misconfigured <code>reporting</code> job sent <code>DELETE /api/v1/orders/7</code> to <code>orders-api</code> and wiped real orders. L3/L4 policy can't help, because reporting is <i>supposed</i> to talk to orders-api: it just must only read. (2) Security wants <code>checkout</code> to reach exactly one external host, <code>api.payments-provider.example</code>, and nothing else on the internet. Do both with Cilium: an <b>HTTP-aware</b> rule enforced by Envoy, and <b>toFQDNs</b> egress. Expect one of them to break something on the way.",
      "משימות מה-post-mortem של אתמול בלילה: (1) job של <code>reporting</code> עם הגדרה שגויה שלח <code>DELETE /api/v1/orders/7</code> ל-<code>orders-api</code> ומחק הזמנות אמיתיות. policy של L3/L4 לא יעזור כאן, כי reporting <i>אמור</i> לדבר עם orders-api: הוא רק צריך לקרוא בלבד. (2) צוות האבטחה רוצה ש-<code>checkout</code> יגיע בדיוק ל-host חיצוני אחד, <code>api.payments-provider.example</code>, ולשום דבר אחר באינטרנט. תעשה את שניהם עם Cilium: כלל שמבין <b>HTTP</b> ונאכף על ידי Envoy, ו-egress עם <b>toFQDNs</b>. תצפה שאחד מהם ישבור משהו בדרך."),
    lessons: ["cilium-network-policy", "cilium-datapath", "k8s-security-policy", "k8s-networking-cni"],
    commands: ["kubectl -n shop exec deploy/reporting -- curl -s [-v] [-X DELETE] http://orders-api:8080/api/v1/orders/42", "nano policies/orders-api-l7.yaml", "nano policies/checkout-egress.yaml", "kubectl apply -f policies/<file>.yaml", "kubectl get cnp -n shop", "cilium hubble port-forward &", "hubble observe --namespace shop --protocol http [--http-status 403]", "hubble observe --pod shop/checkout --protocol dns", "kubectl -n shop exec deploy/checkout -- curl -s --max-time 5 https://api.payments-provider.example/v1/health", "kubectl -n kube-system exec ds/cilium -- cilium-dbg fqdn cache list", "kubectl -n kube-system exec ds/cilium -- cilium-dbg policy get"],
    view: ["k8s"],
    setup(W, E) {
      const c = I.labCluster(W, E, { namespaces: ["shop"], nodes: ["worker-1", "worker-2"], type: "m5.xlarge" });
      E.ciliumInstall(W, c, { kpr: true, relay: true });
      shopImages(E, W);
      W.internet = W.internet || {};
      W.internet["api.payments-provider.example"] = { ip: "203.0.113.10", serve: (req) => (req.path || "/").startsWith("/v1/health") ? { status: 200, body: "{\"status\":\"ok\",\"region\":\"eu-west\"}", headers: { "content-type": "application/json" } } : (req.path || "").startsWith("/v1/charges") ? { status: 200, body: "{\"id\":\"ch_3QK9\",\"status\":\"succeeded\"}", headers: { "content-type": "application/json" } } : { status: 404, body: "{\"error\":\"not_found\"}" } };
      W.internet["www.example.org"] = { ip: "93.184.215.14", body: "<!doctype html><html><head><title>Example Domain</title></head></html>" };
      E.apply(W, c, [
        E.deployment("orders-api", { ns: "shop", image: "shop/orders-api:3.2.0", replicas: 2, ports: [8080] }),
        E.deployment("reporting", { ns: "shop", image: "shop/reporting:1.0.4", replicas: 1, ports: [9000] }),
        E.deployment("checkout", { ns: "shop", image: "shop/checkout:1.9.0", replicas: 2, ports: [8080] }),
        E.service("orders-api", { ns: "shop", ports: [{ port: 8080, targetPort: 8080, protocol: "TCP" }] }),
        E.service("checkout", { ns: "shop", ports: [{ port: 8080, targetPort: 8080, protocol: "TCP" }] })
      ]);
      E.ciliumTraffic(W, [
        { ns: "shop", from: { app: "reporting" }, url: "http://orders-api:8080/api/v1/orders", every: 5 },
        { ns: "shop", from: { app: "reporting" }, url: "http://orders-api:8080/api/v1/orders/7", method: "DELETE", every: 30 },
        { ns: "shop", from: { app: "checkout" }, url: "https://api.payments-provider.example/v1/charges", method: "POST", every: 6 }
      ]);
      W.hosts.laptop.dirs.push("/home/dev/lab/policies");
      E.write(W, "/home/dev/lab/policies/orders-api-l7.yaml", L7_SKEL);
      E.write(W, "/home/dev/lab/policies/checkout-egress.yaml", EG_SKEL);
    },
    warmup: 40,
    tasks: [
      { id: "repro", t: b("Prove the hole first: from the <code>reporting</code> pod, send <code>DELETE /api/v1/orders/42</code> to <code>orders-api:8080</code>. It should succeed (that is the bug).", "קודם תוכיח את החור: מתוך ה-Pod של <code>reporting</code>, שלח <code>DELETE /api/v1/orders/42</code> ל-<code>orders-api:8080</code>. זה אמור להצליח (זה הבאג)."),
        why: b("Today nothing selects orders-api, so everything is allowed. Even a perfect L3/L4 policy (reporting → orders-api:8080) would still allow this DELETE: the method and path live inside the HTTP request, above L4.", "כרגע אף policy לא בוחר את orders-api, אז הכול מותר. גם policy מושלם של L3/L4 (רק reporting אל orders-api:8080) עדיין היה מתיר את ה-DELETE הזה: ה-method וה-path נמצאים בתוך בקשת ה-HTTP, מעל L4."),
        hints: [b("curl's <code>-X</code> sets the method.", "הדגל <code>-X</code> של curl קובע את ה-method."), b("<code>kubectl -n shop exec deploy/reporting -- curl -s -X DELETE http://orders-api:8080/api/v1/orders/42</code>", "<code>kubectl -n shop exec deploy/reporting -- curl -s -X DELETE http://orders-api:8080/api/v1/orders/42</code>")],
        check: (Q) => Q.ran(/exec .*reporting.*curl .*-X ?DELETE/) },
      { id: "l7", t: b("Complete <code>policies/orders-api-l7.yaml</code>: reporting may only send <code>GET</code> to paths matching <code>/api/v1/.*</code> on port 8080. Apply it.", "השלם את <code>policies/orders-api-l7.yaml</code>: מותר ל-reporting לשלוח רק <code>GET</code> ל-paths שמתאימים ל-<code>/api/v1/.*</code> ב-port 8080. החל אותו."),
        why: b("<code>rules.http</code> under <code>toPorts</code> makes Cilium redirect that port's traffic through its <b>Envoy</b> proxy, which parses each request. <code>method</code> and <code>path</code> are anchored regular expressions (<code>GET</code> means exactly GET).", "הבלוק <code>rules.http</code> מתחת ל-<code>toPorts</code> גורם ל-Cilium להעביר את התעבורה של ה-port הזה דרך ה-proxy של <b>Envoy</b>, שמפרק כל בקשה. <code>method</code> ו-<code>path</code> הם ביטויים רגולריים מעוגנים (<code>GET</code> אומר בדיוק GET)."),
        hints: [b("Replace the TODO line with a <code>rules:</code> block at the same indentation as <code>ports:</code>.", "החלף את שורת ה-TODO בבלוק <code>rules:</code> באותה הזחה של <code>ports:</code>."), b("<pre>          rules:\n            http:\n              - method: GET\n                path: \"/api/v1/.*\"</pre>then <code>kubectl apply -f policies/orders-api-l7.yaml</code>", "<pre>          rules:\n            http:\n              - method: GET\n                path: \"/api/v1/.*\"</pre>ואז <code>kubectl apply -f policies/orders-api-l7.yaml</code>")],
        check: (Q) => { const p = Q.cil.cnp("orders-api-read-only", "shop"); if (!Q.cil.valid(p)) return false; const g = Q.cil.req("http://orders-api:8080/api/v1/orders", { app: "reporting" }, "shop", "GET"), d = Q.cil.req("http://orders-api:8080/api/v1/orders/42", { app: "reporting" }, "shop", "DELETE"); return g && g.status === 200 && d && d.status === 403; } },
      { id: "test403", t: b("Test both sides from the reporting pod: a GET of <code>/api/v1/orders</code> must work, and the same DELETE as before must now be refused. What exactly comes back?", "בדוק את שני הצדדים מה-Pod של reporting: GET ל-<code>/api/v1/orders</code> חייב לעבוד, ואותו DELETE כמו קודם חייב להיחסם עכשיו. מה בדיוק חוזר?"),
        why: b("<b>403 Access denied</b>, instantly, from Envoy (<code>server: envoy</code> in <code>curl -v</code>). An L7 denial is an HTTP answer, not a drop: the TCP connection was allowed at L4, and the proxy rejected the request. That's much kinder to clients than a 3-second timeout.", "<b>403 Access denied</b>, מיד, מ-Envoy (<code>server: envoy</code> ב-<code>curl -v</code>). חסימה ב-L7 היא תשובת HTTP, לא drop: חיבור ה-TCP הותר ב-L4, וה-proxy דחה את הבקשה. זה הרבה יותר נחמד ללקוחות מ-timeout של 3 שניות."),
        hints: [b("Run two curls; add <code>-v</code> to the DELETE to see the status line and headers.", "הרץ שני curl; הוסף <code>-v</code> ל-DELETE כדי לראות את שורת הסטטוס וה-headers."), b("<code>kubectl -n shop exec deploy/reporting -- curl -s http://orders-api:8080/api/v1/orders</code> and <code>kubectl -n shop exec deploy/reporting -- curl -s -v -X DELETE http://orders-api:8080/api/v1/orders/42</code>", "<code>kubectl -n shop exec deploy/reporting -- curl -s http://orders-api:8080/api/v1/orders</code> ו-<code>kubectl -n shop exec deploy/reporting -- curl -s -v -X DELETE http://orders-api:8080/api/v1/orders/42</code>")],
        check: (Q) => Q.cil.mine(f => f.sub === "http-request" && f.verdict === "DROPPED" && f.http.method === "DELETE").length > 0 && Q.cil.mine(f => f.sub === "http-request" && f.verdict === "FORWARDED" && f.http.method === "GET").length > 0 },
      { id: "hubhttp", t: b("Look at the HTTP layer in Hubble: show the L7 flows in <code>shop</code>, and find the nightly job's DELETE being dropped too.", "תסתכל על שכבת ה-HTTP ב-Hubble: הצג את ה-flows של L7 ב-<code>shop</code>, ומצא גם את ה-DELETE של ה-job הלילי נזרק."),
        why: b("With an L7 rule in place, Hubble sees requests and responses: method, URL, status code and latency. <code>http-request DROPPED (HTTP/1.1 DELETE ...)</code> is your audit trail for the post-mortem, and <code>--http-status 5+</code> becomes a free error-rate view per service.", "כשיש כלל L7, Hubble רואה בקשות ותשובות: method, URL, status code ו-latency. <code>http-request DROPPED (HTTP/1.1 DELETE ...)</code> הוא ה-audit trail שלך ל-post-mortem, ו-<code>--http-status 5+</code> הופך לתצוגה חינמית של שיעור שגיאות לכל service."),
        hints: [b("Relay is already installed here, but you need the port-forward: <code>cilium hubble port-forward &amp;</code> (or <code>-P</code>).", "ה-Relay כבר מותקן כאן, אבל צריך port-forward: <code>cilium hubble port-forward &amp;</code> (או <code>-P</code>)."), b("<code>hubble observe --namespace shop --protocol http --last 20</code>", "<code>hubble observe --namespace shop --protocol http --last 20</code>")],
        check: (Q) => Q.cil.shown(f => !!f.http && f.verdict === "DROPPED").length > 0 },
      { id: "egress1", t: b("Now the egress lockdown. <code>policies/checkout-egress.yaml</code> allows checkout to reach only <code>api.payments-provider.example:443</code>. Apply it as it is, then call <code>https://api.payments-provider.example/v1/health</code> from checkout. What happens?", "עכשיו נעילת ה-egress. <code>policies/checkout-egress.yaml</code> מתיר ל-checkout להגיע רק ל-<code>api.payments-provider.example:443</code>. החל אותו כמו שהוא, ואז קרא ל-<code>https://api.payments-provider.example/v1/health</code> מתוך checkout. מה קורה?"),
        why: b("It fails before it even connects: the policy put checkout's <b>egress</b> into default-deny, and DNS (UDP 53 to kube-dns) is egress too. Hubble shows the dropped UDP flow to <code>kube-system/coredns</code>. Every egress lockdown that forgets DNS breaks the app this way.", "זה נכשל עוד לפני שיש חיבור: ה-policy הכניס את ה-<b>egress</b> של checkout ל-default-deny, וגם DNS (UDP 53 אל kube-dns) הוא egress. ב-Hubble רואים את ה-flow של UDP שנזרק בדרך ל-<code>kube-system/coredns</code>. כל נעילת egress ששוכחת DNS שוברת את האפליקציה בדיוק ככה."),
        hints: [b("<code>kubectl apply -f policies/checkout-egress.yaml</code>, then curl from <code>deploy/checkout</code> with <code>--max-time 5</code>.", "<code>kubectl apply -f policies/checkout-egress.yaml</code>, ואז curl מתוך <code>deploy/checkout</code> עם <code>--max-time 5</code>."), b("<code>kubectl -n shop exec deploy/checkout -- curl -s --max-time 5 https://api.payments-provider.example/v1/health</code>, then <code>hubble observe --pod shop/checkout --verdict DROPPED</code>", "<code>kubectl -n shop exec deploy/checkout -- curl -s --max-time 5 https://api.payments-provider.example/v1/health</code>, ואז <code>hubble observe --pod shop/checkout --verdict DROPPED</code>")],
        check: (Q) => !!Q.cil.cnp("checkout-egress", "shop") && Q.cil.mine(f => f.src.app === "checkout" && f.dport === 53 && f.verdict === "DROPPED").length > 0 },
      { id: "dns", t: b("Fix it the Cilium way: add a second egress rule to <code>checkout-egress.yaml</code> that allows DNS to the kube-dns pods <b>through the DNS proxy</b> (<code>rules.dns</code>), apply, and call the provider again. It must return 200.", "תקן את זה בדרך של Cilium: הוסף ל-<code>checkout-egress.yaml</code> כלל egress שני שמתיר DNS אל ה-Pod-ים של kube-dns <b>דרך ה-DNS proxy</b> (<code>rules.dns</code>), החל, וקרא שוב לספק. זה חייב להחזיר 200."),
        why: b("<code>toFQDNs</code> can't match a name in a packet (packets only carry IPs). Cilium learns which IPs belong to <code>api.payments-provider.example</code> by watching the pod's DNS answers in its <b>DNS proxy</b>, and only DNS that goes through <code>rules.dns</code> is watched. Allow port 53 without <code>rules.dns</code> and names resolve, but toFQDNs still drops.", "כלל <code>toFQDNs</code> לא יכול להתאים שם בתוך פקטה (בפקטות יש רק IP). Cilium לומד אילו IP שייכים ל-<code>api.payments-provider.example</code> כשהוא מסתכל על תשובות ה-DNS של ה-Pod ב-<b>DNS proxy</b> שלו, ורק DNS שעובר דרך <code>rules.dns</code> נבדק. אם תתיר port 53 בלי <code>rules.dns</code>, השמות ייפתרו, אבל toFQDNs עדיין יזרוק."),
        hints: [b("A second item under <code>egress:</code> with <code>toEndpoints</code> (namespace kube-system, label <code>k8s-app: kube-dns</code>), port \"53\" protocol ANY, and <code>rules: dns: - matchPattern: \"*\"</code>.", "פריט שני מתחת ל-<code>egress:</code> עם <code>toEndpoints</code> (namespace kube-system, label <code>k8s-app: kube-dns</code>), port \"53\" עם protocol ANY, ו-<code>rules: dns: - matchPattern: \"*\"</code>."), b("<pre>    - toEndpoints:\n        - matchLabels:\n            k8s:io.kubernetes.pod.namespace: kube-system\n            k8s:k8s-app: kube-dns\n      toPorts:\n        - ports:\n            - port: \"53\"\n              protocol: ANY\n          rules:\n            dns:\n              - matchPattern: \"*\"</pre>", "<pre>    - toEndpoints:\n        - matchLabels:\n            k8s:io.kubernetes.pod.namespace: kube-system\n            k8s:k8s-app: kube-dns\n      toPorts:\n        - ports:\n            - port: \"53\"\n              protocol: ANY\n          rules:\n            dns:\n              - matchPattern: \"*\"</pre>")],
        check: (Q) => { const p = Q.cil.cnp("checkout-egress", "shop"); if (!Q.cil.valid(p) || !JSON.stringify(p.spec).includes("\"dns\"")) return false; return Q.cil.mine(f => f.src.app === "checkout" && f.dst.world && f.dport === 443 && f.verdict === "FORWARDED").length > 0; } },
      { id: "cache", t: b("Look inside the DNS proxy's memory: list the FQDN cache on an agent and find the provider's name and IP.", "תסתכל לתוך הזיכרון של ה-DNS proxy: הצג את ה-FQDN cache על agent ומצא את השם וה-IP של הספק."),
        why: b("This table <i>is</i> the toFQDNs policy at runtime: name → IP, per endpoint, with the DNS TTL. When a toFQDNs rule mysteriously drops, check here first: an empty cache means the DNS answer never went through the proxy (wrong DNS rule, or the app uses its own resolver or a hard-coded IP).", "הטבלה הזאת <i>היא</i> ה-policy של toFQDNs בזמן ריצה: שם מול IP, לכל endpoint, עם ה-TTL של ה-DNS. כשכלל toFQDNs זורק בלי סיבה ברורה, בודקים כאן קודם: cache ריק אומר שתשובת ה-DNS אף פעם לא עברה דרך ה-proxy (כלל DNS שגוי, או שהאפליקציה משתמשת ב-resolver משלה או ב-IP קבוע)."),
        hints: [b("It's a <code>cilium-dbg fqdn</code> subcommand.", "זו פקודת משנה של <code>cilium-dbg fqdn</code>."), b("<code>kubectl -n kube-system exec ds/cilium -- cilium-dbg fqdn cache list</code>", "<code>kubectl -n kube-system exec ds/cilium -- cilium-dbg fqdn cache list</code>")],
        check: (Q) => Q.ran(/cilium-dbg fqdn cache (list|ls)/) },
      { id: "other", t: b("Prove the lockdown: from checkout, try any other site, for example <code>https://www.example.org/</code>. Name resolution works now, so what happens?", "הוכח את הנעילה: מתוך checkout, נסה אתר אחר כלשהו, למשל <code>https://www.example.org/</code>. פתרון שמות עובד עכשיו, אז מה קורה?"),
        why: b("DNS answers (the proxy allows <code>*</code>), but the TCP connection to the IP is dropped: that IP isn't mapped to an allowed FQDN. Hubble shows <code>policy-verdict:none EGRESS DENIED</code> towards <code>(world)</code>. This is what stops data exfiltration from a compromised pod.", "ה-DNS עונה (ה-proxy מתיר <code>*</code>), אבל חיבור ה-TCP ל-IP נזרק: ה-IP הזה לא ממופה ל-FQDN מותר. ב-Hubble רואים <code>policy-verdict:none EGRESS DENIED</code> לכיוון <code>(world)</code>. זה מה שעוצר הוצאת מידע מ-Pod שנפרץ."),
        hints: [b("Same curl, different host. Keep <code>--max-time</code>.", "אותו curl, host אחר. תשאיר <code>--max-time</code>."), b("<code>kubectl -n shop exec deploy/checkout -- curl -s --max-time 5 https://www.example.org/</code>", "<code>kubectl -n shop exec deploy/checkout -- curl -s --max-time 5 https://www.example.org/</code>")],
        check: (Q) => Q.cil.mine(f => f.src.app === "checkout" && f.dst.world && f.dst.ip === "93.184.215.14" && f.verdict === "DROPPED").length > 0 },
      { id: "hubdns", t: b("Show checkout's DNS traffic in Hubble: the queries and answers that the proxy saw.", "הצג ב-Hubble את תעבורת ה-DNS של checkout: השאילתות והתשובות שה-proxy ראה."),
        why: b("<code>dns-request proxy FORWARDED (DNS Query api.payments-provider.example. A)</code> and the answer with its IP and TTL. DNS visibility is a big win by itself: you see every external name your workloads resolve, which is the input for writing egress policies.", "אתה רואה את <code>dns-request proxy FORWARDED (DNS Query api.payments-provider.example. A)</code> ואת התשובה עם ה-IP וה-TTL. נראות של DNS היא רווח גדול בפני עצמו: אתה רואה כל שם חיצוני שה-workloads שלך פותרים, וזה החומר הגולמי לכתיבת policies של egress."),
        hints: [b("Filter by the pod and by protocol.", "סנן לפי ה-Pod ולפי protocol."), b("<code>hubble observe --pod shop/checkout --protocol dns --last 10</code>", "<code>hubble observe --pod shop/checkout --protocol dns --last 10</code>")],
        check: (Q) => Q.cil.shown(f => !!f.dns && f.src.app === "checkout").length > 0 },
      { id: "l7cost", t: b("Decide: a backend lead asks to add HTTP rules to all 60 services \"for safety\". What do you answer?", "החלט: ראש צוות backend מבקש להוסיף כללי HTTP לכל 60 ה-services \"ליתר ביטחון\". מה אתה עונה?"),
        ask: {
          q: b("What is the real cost of L7 rules in Cilium?", "מה המחיר האמיתי של כללי L7 ב-Cilium?"),
          options: [
            b("None: eBPF parses HTTP in the kernel at line rate", "אין: eBPF מפרק HTTP ב-kernel במהירות מלאה"),
            b("Every connection on that port goes through Envoy: added latency (typically sub-millisecond to a few ms at p99), CPU and memory on each node, and a new failure mode. Use it where method/path rules matter, not everywhere", "כל חיבור על ה-port הזה עובר דרך Envoy: latency נוסף (בדרך כלל מתחת למילישנייה ועד כמה ms ב-p99), CPU וזיכרון על כל node, ונקודת כשל חדשה. משתמשים בזה איפה שכללי method/path חשובים, לא בכל מקום"),
            b("It only works for HTTPS, so it is useless inside the cluster", "זה עובד רק עם HTTPS, אז זה חסר תועלת בתוך ה-cluster")
          ],
          answer: 1,
          why: [b("eBPF does L3/L4 in the kernel. HTTP parsing is done by Envoy in user space (the cilium-envoy DaemonSet).", "eBPF עושה L3/L4 ב-kernel. את פירוק ה-HTTP עושה Envoy ב-user space (ה-DaemonSet של cilium-envoy)."), null, b("The opposite: plain HTTP is what Envoy can read. For HTTPS it needs TLS interception with your own CA.", "ההפך: HTTP רגיל הוא מה ש-Envoy יכול לקרוא. בשביל HTTPS הוא צריך TLS interception עם CA משלך.")],
          explain: b("Right. L7 policy is a scalpel: put it on the few sensitive APIs (admin paths, destructive methods), measure p99 before and after, and size cilium-envoy's resources. L3/L4 identity policy covers the other 95% at kernel speed.", "נכון. policy של L7 הוא איזמל: שמים אותו על מעט APIs רגישים (paths של admin, methods הרסניים), מודדים p99 לפני ואחרי, ומתאימים את המשאבים של cilium-envoy. policy של identity ב-L3/L4 מכסה את שאר ה-95% במהירות של ה-kernel.")
        },
        hints: [b("Where does HTTP parsing happen: in the kernel, or in a proxy?", "איפה קורה פירוק ה-HTTP: ב-kernel, או ב-proxy?")] },
      { id: "dnswhy", t: b("Decide: why did the toFQDNs rule need the DNS rule with <code>rules.dns</code>, and not just an L4 allow of port 53?", "החלט: למה כלל ה-toFQDNs היה צריך את כלל ה-DNS עם <code>rules.dns</code>, ולא סתם היתר של port 53 ב-L4?"),
        ask: {
          q: b("What does rules.dns add?", "מה <code>rules.dns</code> מוסיף?"),
          options: [
            b("It makes DNS faster by caching answers on the node", "הוא מאיץ את ה-DNS כי הוא שומר תשובות ב-cache על ה-node"),
            b("It sends the pod's DNS through Cilium's DNS proxy, which records name → IP so toFQDNs can turn names into allowed IPs (and can refuse names outside the pattern)", "הוא מעביר את ה-DNS של ה-Pod דרך ה-DNS proxy של Cilium, ששומר שם מול IP כדי ש-toFQDNs יוכל להפוך שמות ל-IP מותרים (והוא יכול לסרב לשמות מחוץ לתבנית)"),
            b("Nothing, it's only documentation", "כלום, זה רק תיעוד")
          ],
          answer: 1,
          why: [b("Caching is a side effect at most. The point is visibility into the answers.", "cache הוא לכל היותר תופעת לוואי. העיקר הוא לראות את התשובות."), null, b("Remove it and the provider call breaks again, even with port 53 open.", "תוריד אותו והקריאה לספק תישבר שוב, גם אם port 53 פתוח.")],
          explain: b("Right. Packets carry IPs, policies speak names: the DNS proxy is the bridge. Tightening <code>matchPattern</code> to <code>*.payments-provider.example</code> also blocks DNS tunneling to other domains.", "נכון. בפקטות יש IP, ב-policies יש שמות: ה-DNS proxy הוא הגשר. אם תצמצם את <code>matchPattern</code> ל-<code>*.payments-provider.example</code>, תחסום גם DNS tunneling לדומיינים אחרים.")
        },
        hints: [b("Look at the fqdn cache again: who filled it?", "תסתכל שוב על ה-fqdn cache: מי מילא אותו?")] }
    ],
    debrief: b(
      "You enforced intent, not just reachability. The HTTP rule sent orders-api's port through Envoy and turned a destructive DELETE into an instant 403 (an L7 denial is an answer; an L3/L4 drop is a timeout). Then you locked checkout's egress to one FQDN and hit the classic trap: egress default-deny also blocks DNS. The fix wasn't \"open port 53\": it was DNS through Cilium's DNS proxy, which is how toFQDNs learns name → IP. Hubble showed every step at the HTTP and DNS level.",
      "אכפת כוונה, לא רק נגישות. כלל ה-HTTP העביר את ה-port של orders-api דרך Envoy והפך DELETE הרסני ל-403 מיידי (חסימת L7 היא תשובה; drop של L3/L4 הוא timeout). אחר כך נעלת את ה-egress של checkout ל-FQDN אחד ונפלת למלכודת הקלאסית: default-deny ב-egress חוסם גם DNS. התיקון לא היה \"לפתוח port 53\": הוא היה DNS דרך ה-DNS proxy של Cilium, ככה toFQDNs לומד שם מול IP. Hubble הראה כל שלב ברמת ה-HTTP וה-DNS."),
    tips: [
      b("See only L7 errors live: <code>hubble observe --protocol http --http-status 4+ -f</code>.", "כדי לראות רק שגיאות L7 בזמן אמת, הרץ <code>hubble observe --protocol http --http-status 4+ -f</code> והשאר אותו פתוח."),
      b("Start every egress lockdown with default-deny plus the DNS rule (<code>toEndpoints</code> kube-dns + <code>rules.dns</code>). Put that DNS rule in a CCNP once, for all namespaces.", "תתחיל כל נעילת egress עם default-deny ועוד כלל ה-DNS (<code>toEndpoints</code> של kube-dns ו-<code>rules.dns</code>). שים את כלל ה-DNS הזה פעם אחת ב-CCNP, לכל ה-namespaces."),
      b("<code>kubectl get cnp -A</code> has a <b>VALID</b> column: a policy the agent rejected is stored but enforces nothing. Check it after every apply.", "ל-<code>kubectl get cnp -A</code> יש עמודת <b>VALID</b>: policy שה-agent דחה נשמר אבל לא אוכף כלום. תבדוק אותה אחרי כל apply."),
      b("<code>ks exec ds/cilium -- cilium-dbg policy get</code> prints the policy the agent really computed, Kubernetes NetworkPolicies included.", "הפקודה <code>ks exec ds/cilium -- cilium-dbg policy get</code> מדפיסה את ה-policy שה-agent באמת חישב, כולל NetworkPolicies של Kubernetes."),
      b("Draft policies at <code>editor.networkpolicy.io</code>, then paste into the editor here with Ctrl+V and fix the indentation with Alt+arrows.", "תכתוב טיוטות של policies ב-<code>editor.networkpolicy.io</code>, ואז תדביק לעורך כאן עם Ctrl+V ותתקן הזחה עם Alt+חצים.")
    ],
    followups: [
      { level: 1, q: b("What does a client see when an L7 rule blocks it, compared with an L3/L4 rule?", "מה לקוח רואה כשכלל L7 חוסם אותו, לעומת כלל של L3/L4?"), a: b("L7: an immediate HTTP 403 with body \"Access denied\" from Envoy. L3/L4: no answer at all, so the client hits its connect timeout. The error type tells you which layer to look at.", "L7: תשובת HTTP 403 מיידית עם גוף \"Access denied\" מ-Envoy. L3/L4: שום תשובה, אז הלקוח נתקע עד ה-timeout של החיבור. סוג השגיאה אומר לך באיזו שכבה לחפש.") },
      { level: 2, q: b("toFQDNs works for most calls but randomly drops some to a CDN-hosted API. Why?", "toFQDNs עובד לרוב הקריאות אבל זורק באקראי חלק מהקריאות ל-API שיושב מאחורי CDN. למה?"), a: b("The CDN returns many IPs with short TTLs. If the app caches DNS longer than the TTL, or uses a connection pool to an IP Cilium has already expired, or resolves through a different path (a sidecar resolver, DoH, a hard-coded IP), the IP isn't in the FQDN cache. Fixes: respect TTLs in the app, raise <code>tofqdns-min-ttl</code>, make sure all DNS goes through kube-dns with <code>rules.dns</code>, and watch for <code>policy-verdict:none EGRESS DENIED</code> to world in Hubble.", "ה-CDN מחזיר הרבה IP עם TTL קצר. אם האפליקציה שומרת DNS ב-cache יותר מה-TTL, או משתמשת ב-connection pool ל-IP ש-Cilium כבר מחק, או פותרת שמות בדרך אחרת (resolver ב-sidecar, DoH, IP קבוע), ה-IP לא נמצא ב-FQDN cache. תיקונים: לכבד TTL באפליקציה, להעלות את <code>tofqdns-min-ttl</code>, לוודא שכל ה-DNS עובר דרך kube-dns עם <code>rules.dns</code>, ולחפש ב-Hubble <code>policy-verdict:none EGRESS DENIED</code> לכיוון world.") },
      { level: 3, q: b("An L7 policy is on a busy API and p99 latency went up 4 ms. How do you investigate and decide?", "יש policy של L7 על API עמוס, וה-p99 latency עלה ב-4 ms. איך אתה בודק ומחליט?"), a: b("Confirm it's the proxy: compare Hubble http-response latency with the app's own server timing, check cilium-envoy CPU throttling and memory on the busy nodes, and look at connection reuse (HTTP/1.1 without keep-alive costs a lot more through a proxy). Options: give cilium-envoy more CPU, narrow the L7 rule to the ports/paths that need it, move the check into the app or an API gateway, or accept the cost for a high-risk endpoint. Decide with numbers: risk removed vs. latency budget.", "קודם מוודאים שזה ה-proxy: משווים את ה-latency של http-response ב-Hubble ל-server timing של האפליקציה, בודקים CPU throttling וזיכרון של cilium-envoy על ה-nodes העמוסים, ומסתכלים על שימוש חוזר בחיבורים (HTTP/1.1 בלי keep-alive עולה הרבה יותר דרך proxy). אפשרויות: לתת ל-cilium-envoy יותר CPU, לצמצם את כלל ה-L7 רק ל-ports ול-paths שצריכים אותו, להעביר את הבדיקה לאפליקציה או ל-API gateway, או לקבל את המחיר ב-endpoint מסוכן. מחליטים עם מספרים: הסיכון שהוסר מול תקציב ה-latency.") },
      { level: 4, q: b("Compare enforcing \"reporting may only read orders\" in Cilium L7 policy, in a service mesh, and in the application. Which do you choose for a 300-service platform?", "השווה אכיפה של \"reporting רק קורא הזמנות\" ב-policy של L7 ב-Cilium, ב-service mesh, ובאפליקציה. מה תבחר לפלטפורמה של 300 services?"), a: b("Cilium L7: no app change, per-node proxy, identity from labels, good for a few guardrails; no mTLS identity by default, and HTTPS needs TLS interception. A mesh (Istio ambient or sidecars): mTLS workload identity, rich authz on JWT claims, retries and telemetry, but more moving parts and cost. The app: the most precise (it knows the user and the business rule), but every team implements it differently. For 300 services: authorization that depends on business data belongs in the app; service-to-service \"who may call which API\" in one platform layer (mesh authz if you run a mesh, otherwise Cilium L7 on sensitive APIs only); and Cilium L3/L4 identity policy everywhere as the baseline.", "Cilium L7: בלי שינוי באפליקציה, proxy לכל node, identity מה-labels, טוב לכמה מעקות בטיחות; אין זהות mTLS כברירת מחדל, ו-HTTPS דורש TLS interception. mesh (Istio ambient או sidecars): זהות workload עם mTLS, authz עשיר לפי claims של JWT, retries ו-telemetry, אבל יותר חלקים נעים ויותר עלות. האפליקציה: הכי מדויק (היא מכירה את המשתמש ואת חוק העסק), אבל כל צוות מממש אחרת. ל-300 services: הרשאה שתלויה בנתונים עסקיים שייכת לאפליקציה; \"מי מותר לקרוא לאיזה API\" בין services בשכבת platform אחת (authz של ה-mesh אם יש mesh, אחרת L7 של Cilium רק על APIs רגישים); ו-policy של identity ב-L3/L4 של Cilium בכל מקום כבסיס.") }
    ],
    solution: [
      "kubectl -n shop exec deploy/reporting -- curl -s -X DELETE http://orders-api:8080/api/v1/orders/42",
      { write: "/home/dev/lab/policies/orders-api-l7.yaml", content: L7_OK },
      "kubectl apply -f policies/orders-api-l7.yaml",
      "kubectl get cnp -n shop",
      "kubectl -n shop exec deploy/reporting -- curl -s http://orders-api:8080/api/v1/orders",
      "kubectl -n shop exec deploy/reporting -- curl -s -v -X DELETE http://orders-api:8080/api/v1/orders/42",
      "cilium hubble port-forward &",
      "sleep 30",
      "hubble observe --namespace shop --protocol http --last 20",
      "kubectl apply -f policies/checkout-egress.yaml",
      "kubectl -n shop exec deploy/checkout -- curl -s --max-time 5 https://api.payments-provider.example/v1/health",
      { write: "/home/dev/lab/policies/checkout-egress.yaml", content: EG_OK },
      "kubectl apply -f policies/checkout-egress.yaml",
      "kubectl -n shop exec deploy/checkout -- curl -s --max-time 5 https://api.payments-provider.example/v1/health",
      ksys + "cilium-dbg fqdn cache list",
      "kubectl -n shop exec deploy/checkout -- curl -s --max-time 5 https://www.example.org/",
      "hubble observe --pod shop/checkout --protocol dns --last 10",
      { answer: "l7cost" },
      { answer: "dnswhy" }
    ]
  });

  // ======================================================================
  I.labs.push({
    id: "cilium-kpr-ebpf", topic: "cilium", level: 3, icon: "⚡", minutes: 35,
    title: b("eBPF instead of kube-proxy", "eBPF במקום kube-proxy"),
    brief: b(
      "Last night the platform team finished migrating this cluster to Cilium <b>kube-proxy replacement</b> and deleted the kube-proxy DaemonSet. This morning <code>checkout</code> can't reach <code>orders</code> (\"connection refused\"), and the ops dashboard on NodePort 30080 answers on one node but not the other. The backend team is sure the migration broke Services. Before anyone rolls back a CNI migration, find out what really happened, using the tools that replaced kube-proxy: <code>cilium-dbg service list</code>, Endpoints and Hubble.",
      "אתמול בלילה צוות ה-platform סיים להעביר את ה-cluster הזה ל-<b>kube-proxy replacement</b> של Cilium ומחק את ה-DaemonSet של kube-proxy. הבוקר <code>checkout</code> לא מצליח להגיע ל-<code>orders</code> (\"connection refused\"), וה-dashboard של ה-ops על NodePort 30080 עונה על node אחד ולא על השני. צוות ה-backend בטוח שהמיגרציה שברה את ה-Services. לפני שמישהו עושה rollback למיגרציה של CNI, תברר מה באמת קרה, עם הכלים שהחליפו את kube-proxy: <code>cilium-dbg service list</code>, Endpoints ו-Hubble."),
    lessons: ["cilium-datapath", "k8s-services", "k8s-cni-compared", "ebpf-fundamentals", "k8s-networking-cni"],
    commands: ["cilium status", "kubectl -n kube-system exec ds/cilium -- cilium-dbg status | grep KubeProxyReplacement", "kubectl -n kube-system exec ds/cilium -- cilium-dbg status --verbose", "kubectl -n kube-system get ds", "kubectl -n kube-system exec ds/cilium -- iptables-save | grep KUBE-SVC", "kubectl -n kube-system exec ds/cilium -- cilium-dbg service list", "kubectl -n shop exec deploy/checkout -- curl -s --max-time 3 http://orders/api/v1/orders", "kubectl -n shop get svc,ep -o wide", "kubectl -n shop get pods --show-labels", "kubectl -n shop edit svc orders", "kubectl -n shop patch svc orders -p '{\"spec\":{...}}'", "kubectl get nodes -o wide", "curl -s --max-time 3 http://<node-ip>:30080/", "cilium connectivity test", "hubble observe --type drop -P"],
    view: ["k8s"],
    setup(W, E) {
      const c = I.labCluster(W, E, { namespaces: ["shop"], nodes: ["worker-1", "worker-2"], type: "m5.xlarge" });
      E.ciliumInstall(W, c, { kpr: true, relay: true });
      shopImages(E, W);
      E.apply(W, c, [
        E.deployment("orders-api", { ns: "shop", image: "shop/orders-api:3.2.0", replicas: 2, ports: [{ containerPort: 8080, name: "http" }] }),
        E.deployment("checkout", { ns: "shop", image: "shop/checkout:1.9.0", replicas: 1, ports: [8080] }),
        E.deployment("dashboard", { ns: "shop", image: "nginx:1.27", replicas: 1, ports: [80] }),
        // the Service still selects the old label: the app team renamed orders -> orders-api last night
        E.service("orders", { ns: "shop", selector: { app: "orders" }, ports: [{ name: "http", port: 80, targetPort: 8080, protocol: "TCP" }] }),
        E.service("checkout", { ns: "shop", ports: [{ port: 8080, targetPort: 8080, protocol: "TCP" }] }),
        E.service("dashboard", { ns: "shop", type: "NodePort", ports: [{ port: 80, targetPort: 80, nodePort: 30080, protocol: "TCP" }], spec: { externalTrafficPolicy: "Local" } })
      ]);
      E.ciliumTraffic(W, [{ ns: "shop", from: { app: "checkout" }, url: "http://orders/api/v1/orders", every: 5 }]);
    },
    warmup: 40,
    tasks: [
      { id: "kpr", t: b("Confirm the new datapath: check Cilium's health, then ask an agent whether <b>KubeProxyReplacement</b> is really on.", "וודא מה ה-datapath החדש: בדוק את הבריאות של Cilium, ואז שאל agent אם <b>KubeProxyReplacement</b> באמת פועל."),
        why: b("<code>KubeProxyReplacement: True</code> means each agent loads every Service into eBPF maps and translates ClusterIP and NodePort itself, at the socket (connect time) and at the interface. kube-proxy and its iptables rules are no longer in the path.", "השורה <code>KubeProxyReplacement: True</code> אומרת שכל agent טוען כל Service למפות של eBPF ומתרגם ClusterIP ו-NodePort בעצמו, ברמת ה-socket (בזמן connect) וברמת הממשק. kube-proxy וחוקי ה-iptables שלו כבר לא נמצאים בדרך."),
        hints: [b("The laptop CLI shows health; the agent (<code>cilium-dbg</code>) shows datapath details. Pipe to grep.", "ה-CLI בלפטופ מראה בריאות; ה-agent (<code>cilium-dbg</code>) מראה פרטי datapath. תעביר ל-grep."), b("<code>cilium status</code> and <code>kubectl -n kube-system exec ds/cilium -- cilium-dbg status | grep KubeProxyReplacement</code>", "<code>cilium status</code> ו-<code>kubectl -n kube-system exec ds/cilium -- cilium-dbg status | grep KubeProxyReplacement</code>")],
        check: (Q) => Q.ran(/^cilium status/) && Q.ran(/cilium-dbg status/) },
      { id: "noproxy", t: b("Prove kube-proxy is really gone: show that its DaemonSet doesn't exist, and that the node has no <code>KUBE-SVC</code> iptables chains.", "הוכח ש-kube-proxy באמת נעלם: הראה שה-DaemonSet שלו לא קיים, ושעל ה-node אין שרשראות <code>KUBE-SVC</code> ב-iptables."),
        why: b("The agent pod runs with <code>hostNetwork</code>, so <code>iptables-save</code> inside it shows the node's tables: only <code>CILIUM_*</code> feeder chains, zero <code>KUBE-SVC-*</code>. With kube-proxy, a big cluster has tens of thousands of those rules, evaluated linearly per new connection. eBPF uses hash-map lookups instead.", "ה-Pod של ה-agent רץ עם <code>hostNetwork</code>, אז <code>iptables-save</code> בתוכו מראה את הטבלאות של ה-node: רק שרשראות <code>CILIUM_*</code>, אפס <code>KUBE-SVC-*</code>. עם kube-proxy, ב-cluster גדול יש עשרות אלפי חוקים כאלה, שנבדקים אחד אחרי השני לכל חיבור חדש. eBPF משתמש במקום זה בחיפוש ב-hash map."),
        hints: [b("<code>kubectl -n kube-system get ds kube-proxy</code> should say NotFound.", "הפקודה <code>kubectl -n kube-system get ds kube-proxy</code> אמורה להחזיר שגיאת NotFound."), b("<code>kubectl -n kube-system exec ds/cilium -- iptables-save | grep KUBE-SVC</code> (no output = no kube-proxy rules)", "<code>kubectl -n kube-system exec ds/cilium -- iptables-save | grep KUBE-SVC</code> (אין פלט = אין חוקים של kube-proxy)")],
        check: (Q) => Q.ran(/get (ds|daemonsets?)\b/) && Q.ran(/iptables-save/) },
      { id: "repro", t: b("Reproduce the bug from checkout: call <code>http://orders/api/v1/orders</code>. Note the exact error.", "שחזר את הבאג מתוך checkout: קרא ל-<code>http://orders/api/v1/orders</code>. שים לב לשגיאה המדויקת."),
        why: b("<b>Connection refused</b> in 1 ms, not a timeout. With socket-level load balancing, Cilium answers the <code>connect()</code> itself when a Service has no backends. Hubble records it as <code>Service backend not found DROPPED</code>. So this is not a policy and not a broken datapath: the Service has nobody to send traffic to.", "<b>Connection refused</b> תוך 1 ms, לא timeout. עם load balancing ברמת ה-socket, Cilium עונה בעצמו ל-<code>connect()</code> כשל-Service אין backends. Hubble רושם את זה כ-<code>Service backend not found DROPPED</code>. כלומר זה לא policy וזה לא datapath שבור: ל-Service אין למי לשלוח תעבורה."),
        hints: [b("Exec into <code>deploy/checkout</code> in <code>shop</code>.", "תריץ exec לתוך <code>deploy/checkout</code> ב-<code>shop</code>."), b("<code>kubectl -n shop exec deploy/checkout -- curl -s --max-time 3 http://orders/api/v1/orders</code>", "<code>kubectl -n shop exec deploy/checkout -- curl -s --max-time 3 http://orders/api/v1/orders</code>")],
        check: (Q) => Q.cil.mine(f => f.type === "drop" && f.code === 158 && f.src.app === "checkout").length > 0 },
      { id: "svclist", t: b("Look at the eBPF load-balancer map on an agent. Find the <code>orders</code> ClusterIP frontend: what are its backends?", "תסתכל על מפת ה-load balancer של eBPF על agent. מצא את ה-frontend של ה-ClusterIP של <code>orders</code>: מה ה-backends שלו?"),
        why: b("The <code>orders</code> frontend (<code>10.96.x.y:80/TCP</code>) has <b>no backend lines</b>, while <code>checkout</code> and <code>kube-dns</code> do. This map is what replaced the KUBE-SVC chains. An empty frontend is the eBPF version of empty Endpoints: the datapath is fine, the data feeding it is empty.", "ל-frontend של <code>orders</code> (<code>10.96.x.y:80/TCP</code>) <b>אין שורות backend</b>, ול-<code>checkout</code> ול-<code>kube-dns</code> יש. המפה הזאת היא מה שהחליף את שרשראות ה-KUBE-SVC. frontend ריק הוא הגרסה של eBPF ל-Endpoints ריקים: ה-datapath תקין, המידע שמזין אותו ריק."),
        hints: [b("It's a <code>cilium-dbg service</code> subcommand.", "זו פקודת משנה של <code>cilium-dbg service</code>."), b("<code>kubectl -n kube-system exec ds/cilium -- cilium-dbg service list</code>", "<code>kubectl -n kube-system exec ds/cilium -- cilium-dbg service list</code>")],
        check: (Q) => Q.cil.c().cilium.svcSeen && Q.cil.c().cilium.svcSeen["shop/orders"] === 0 },
      { id: "cause", t: b("Find out why the Service has no backends. Compare what the Service selects with the labels the pods actually have.", "גלה למה ל-Service אין backends. השווה את מה שה-Service בוחר ל-labels שבאמת יש ל-Pod-ים."),
        why: b("The Service selects <code>app=orders</code>, but last night the app team renamed the Deployment and its labels to <code>app=orders-api</code>. No pod matches, so Endpoints are empty, so Cilium has nothing to load. Two changes landed the same night; the scary one (the CNI) was innocent.", "ה-Service בוחר <code>app=orders</code>, אבל אתמול בלילה צוות האפליקציה שינה את השם של ה-Deployment ואת ה-labels שלו ל-<code>app=orders-api</code>. אף Pod לא מתאים, אז ה-Endpoints ריקים, אז ל-Cilium אין מה לטעון. שני שינויים נכנסו באותו לילה; המפחיד מביניהם (ה-CNI) היה חף מפשע."),
        hints: [b("<code>kubectl -n shop get ep orders</code>, <code>kubectl -n shop get svc orders -o wide</code> (SELECTOR column) and <code>kubectl -n shop get pods --show-labels</code>.", "<code>kubectl -n shop get ep orders</code>, <code>kubectl -n shop get svc orders -o wide</code> (עמודת SELECTOR) ו-<code>kubectl -n shop get pods --show-labels</code>."), b("<code>kubectl -n shop describe svc orders</code> shows <b>Selector</b> and <b>Endpoints: &lt;none&gt;</b> together.", "הפקודה <code>kubectl -n shop describe svc orders</code> מראה <b>Selector</b> ו-<b>Endpoints: &lt;none&gt;</b> ביחד.")],
        check: (Q) => Q.ran(/(get (ep|endpoints|endpointslices?)\b|describe (svc|service)[ /]orders|get (svc|service)[ /]?orders.*-o (wide|yaml))/) && Q.ran(/--show-labels|get (po|pods?)\b.*-o (yaml|json)|-L app|describe (svc|service)[ /]orders/) },
      { id: "fix", t: b("Fix the Service (not the pods: other things may select <code>app=orders-api</code> now) and confirm that checkout gets the orders list.", "תקן את ה-Service (לא את ה-Pod-ים: ייתכן שדברים אחרים בוחרים עכשיו <code>app=orders-api</code>) ווודא ש-checkout מקבל את רשימת ההזמנות."),
        why: b("Endpoints fill in at once, the agents get the update from the API server, and every node's eBPF map gets the backends in milliseconds: there are no iptables chains to rewrite.", "ה-Endpoints מתמלאים מיד, ה-agents מקבלים את העדכון מה-API server, והמפה של eBPF בכל node מקבלת את ה-backends תוך מילישניות: אין שרשראות iptables לכתוב מחדש."),
        hints: [b("<code>kubectl -n shop edit svc orders</code> and change the selector, or use a merge patch.", "<code>kubectl -n shop edit svc orders</code> ושנה את ה-selector, או השתמש ב-merge patch."), b("<code>kubectl -n shop patch svc orders -p '{\"spec\":{\"selector\":{\"app\":\"orders-api\"}}}'</code>, then the same curl from checkout", "<code>kubectl -n shop patch svc orders -p '{\"spec\":{\"selector\":{\"app\":\"orders-api\"}}}'</code>, ואז אותו curl מתוך checkout")],
        check: (Q) => { if (!Q.k.endpoints("orders", "shop").length) return false; const r = Q.cil.req("http://orders/api/v1/orders", { app: "checkout" }, "shop"); return !!r && r.status === 200 && Q.cil.mine(f => f.src.app === "checkout" && f.dst.app === "orders-api" && f.verdict === "FORWARDED").length > 0; } },
      { id: "svclist2", t: b("Close the loop in the datapath: show that the <code>orders</code> frontend in the eBPF map now has backends.", "סגור את המעגל ב-datapath: הראה שעכשיו ל-frontend של <code>orders</code> במפת ה-eBPF יש backends."),
        why: b("Two lines under the <code>orders</code> frontend, <code>1 =&gt; 10.244.x.y:8080/TCP (active)</code> and <code>2 =&gt; ...</code>: one per ready pod, with the targetPort already resolved. Verifying at the layer you suspected is what makes the post-mortem credible.", "שתי שורות מתחת ל-frontend של <code>orders</code>, <code>1 =&gt; 10.244.x.y:8080/TCP (active)</code> ו-<code>2 =&gt; ...</code>: אחת לכל Pod מוכן, עם ה-targetPort כבר מתורגם. בדיקה בשכבה שחשדת בה היא מה שהופך את ה-post-mortem לאמין."),
        hints: [b("Same command as before.", "אותה פקודה כמו קודם."), b("<code>kubectl -n kube-system exec ds/cilium -- cilium-dbg service list</code>", "<code>kubectl -n kube-system exec ds/cilium -- cilium-dbg service list</code>")],
        check: (Q) => Q.cil.c().cilium.svcSeen && Q.cil.c().cilium.svcSeen["shop/orders"] > 0 },
      { id: "nodeport", t: b("Now the dashboard: find the nodes' internal IPs and curl NodePort <code>30080</code> on <b>each</b> node from your laptop (you are on the VPN). Which one answers?", "עכשיו ה-dashboard: מצא את ה-IP הפנימיים של ה-nodes ותריץ curl ל-NodePort <code>30080</code> על <b>כל</b> node מהלפטופ (אתה מחובר ל-VPN). איזה מהם עונה?"),
        why: b("Only the node that runs the dashboard pod answers; the other times out. The Service has <code>externalTrafficPolicy: Local</code>: a node only forwards NodePort traffic to backends on itself (keeping the client's source IP and skipping a second hop). <code>cilium-dbg service list</code> on the other node shows the NodePort frontend with no backends.", "רק ה-node שמריץ את ה-Pod של ה-dashboard עונה; השני נתקע על timeout. ל-Service יש <code>externalTrafficPolicy: Local</code>: node מעביר תעבורת NodePort רק ל-backends שנמצאים עליו (ככה נשמר ה-IP של הלקוח ואין קפיצה נוספת). <code>cilium-dbg service list</code> על ה-node השני מראה את ה-frontend של ה-NodePort בלי backends."),
        hints: [b("<code>kubectl get nodes -o wide</code> shows INTERNAL-IP.", "הפקודה <code>kubectl get nodes -o wide</code> מראה את עמודת INTERNAL-IP."), b("<code>curl -s --max-time 3 http://&lt;ip-of-worker-1&gt;:30080/</code> and the same for worker-2", "<code>curl -s --max-time 3 http://&lt;ip-of-worker-1&gt;:30080/</code> ואותו דבר ל-worker-2")],
        check: (Q) => Q.k.nodes().every(n => Q.ran(new RegExp("curl .*" + n.status.addresses[0].address.replace(/\./g, "\\.") + ":30080"))) },
      { id: "etp", t: b("Decide: the ops team wants the dashboard to answer on every node. What do you change, and what do you give up?", "החלט: צוות ה-ops רוצה שה-dashboard יענה על כל node. מה אתה משנה, ועל מה אתה מוותר?"),
        ask: {
          q: b("How do you make NodePort 30080 answer on every node?", "איך גורמים ל-NodePort 30080 לענות על כל node?"),
          options: [
            b("Bring kube-proxy back: Cilium can't do NodePort on all nodes", "להחזיר את kube-proxy: Cilium לא יודע לעשות NodePort על כל ה-nodes"),
            b("Set externalTrafficPolicy: Cluster (any node forwards to any backend, but the app sees the node's IP instead of the client's, unless you use DSR), or run a backend on every node", "לשנות ל-externalTrafficPolicy: Cluster (כל node מעביר לכל backend, אבל האפליקציה רואה את ה-IP של ה-node במקום של הלקוח, אלא אם משתמשים ב-DSR), או להריץ backend על כל node"),
            b("Open port 30080 in the node's iptables", "לפתוח את port 30080 ב-iptables של ה-node")
          ],
          answer: 1,
          why: [b("Cilium's KPR handles NodePort fully; the behaviour you saw is exactly what <code>Local</code> means, with or without kube-proxy.", "ה-KPR של Cilium מטפל ב-NodePort עד הסוף; מה שראית הוא בדיוק המשמעות של <code>Local</code>, עם kube-proxy או בלי."), null, b("Nothing is filtered by iptables here; the eBPF service map has no local backend on that node.", "שום דבר לא מסונן כאן ב-iptables; במפת השירותים של eBPF אין backend מקומי על ה-node הזה.")],
          explain: b("Right. <code>Local</code> = client IP preserved + no extra hop, but only nodes with a backend answer (a cloud LB health-checks nodes for exactly this reason). <code>Cluster</code> = every node answers, with SNAT. Cilium's DSR mode (<code>loadBalancer.mode=dsr</code>) gives you both: any node forwards, and the backend replies to the client directly with its real IP.", "נכון. <code>Local</code> = ה-IP של הלקוח נשמר ואין קפיצה נוספת, אבל רק nodes עם backend עונים (בגלל זה load balancer בענן עושה health check ל-nodes). <code>Cluster</code> = כל node עונה, עם SNAT. מצב DSR של Cilium (<code>loadBalancer.mode=dsr</code>) נותן את שניהם: כל node מעביר, וה-backend עונה ישירות ללקוח עם ה-IP האמיתי.")
        },
        hints: [b("<code>kubectl -n shop get svc dashboard -o yaml</code>: look at <code>externalTrafficPolicy</code>.", "<code>kubectl -n shop get svc dashboard -o yaml</code>: תסתכל על <code>externalTrafficPolicy</code>.")] },
      { id: "ct", t: b("Before you close the incident, run Cilium's built-in end-to-end test suite against the cluster.", "לפני שאתה סוגר את התקלה, הרץ על ה-cluster את חבילת הבדיקות המובנית של Cilium מקצה לקצה."),
        why: b("<code>cilium connectivity test</code> deploys clients and echo servers into <code>cilium-test-1</code> and checks pod-to-pod, pod-to-Service, NodePort, DNS, policies and L7 on this exact cluster. Run it after every upgrade or config change; delete the namespace when you're done.", "הפקודה <code>cilium connectivity test</code> פורסת clients ושרתי echo ל-<code>cilium-test-1</code> ובודק Pod אל Pod, Pod אל Service, NodePort, DNS, policies ו-L7 על ה-cluster הזה בדיוק. מריצים אותו אחרי כל שדרוג או שינוי config; מוחקים את ה-namespace בסוף."),
        hints: [b("It's a subcommand of the cilium CLI on your laptop.", "זו פקודת משנה של ה-CLI של cilium בלפטופ."), b("<code>cilium connectivity test</code> (in CI: <code>--test '!/pod-to-world'</code> to skip tests that need internet)", "<code>cilium connectivity test</code> (ב-CI: <code>--test '!/pod-to-world'</code> כדי לדלג על בדיקות שצריכות אינטרנט)")],
        check: (Q) => !!Q.cil.c().cilium.ctPassed },
      { id: "cni", t: b("Decide: a new team asks which CNI to use for a new EKS cluster that needs network policy, 2,000 nodes, and good debugging. What do you recommend?", "החלט: צוות חדש שואל באיזה CNI להשתמש ל-cluster חדש של EKS שצריך network policy, 2,000 nodes, ויכולת debug טובה. מה אתה ממליץ?"),
        ask: {
          q: b("Cilium, Calico or Flannel?", "Cilium, Calico או Flannel?"),
          options: [
            b("Flannel: the simplest, and simple is always best", "Flannel: הכי פשוט, ופשוט זה תמיד הכי טוב"),
            b("Cilium (or Calico in eBPF mode): identity-based policy including L7 and FQDN, kube-proxy replacement for 2,000 nodes, and Hubble for debugging. Calico iptables is a fine choice when the team already knows it and needs BGP-first networking", "Cilium (או Calico במצב eBPF): policy לפי identity כולל L7 ו-FQDN, kube-proxy replacement ל-2,000 nodes, ו-Hubble ל-debug. Calico עם iptables הוא בחירה טובה כשהצוות כבר מכיר אותו וצריך רשת שמבוססת קודם כול על BGP"),
            b("It doesn't matter: all CNIs enforce the same NetworkPolicy the same way", "זה לא משנה: כל ה-CNIs אוכפים את אותה NetworkPolicy באותה צורה")
          ],
          answer: 1,
          why: [b("Flannel does no NetworkPolicy at all: policies would be stored and silently ignored.", "Flannel לא אוכף NetworkPolicy בכלל: ה-policies יישמרו ויתעלמו מהם בשקט."), null, b("Standard NetworkPolicy is the common subset. Scale (iptables vs eBPF), L7/FQDN, observability and operations differ a lot.", "NetworkPolicy סטנדרטי הוא המכנה המשותף. הגודל (iptables מול eBPF), L7/FQDN, observability ותפעול שונים מאוד.")],
          explain: b("Right. At 2,000 nodes with policy and a need to debug, eBPF datapaths win: O(1) service lookups, identity-based policy, and flow visibility. On EKS, also weigh the AWS VPC CNI with its network policy agent (native ENI IPs) vs. Cilium in chaining or overlay mode, and who on your team can operate it at 3 a.m.", "נכון. ב-2,000 nodes עם policy וצורך ב-debug, datapaths של eBPF מנצחים: חיפוש service ב-O(1), policy לפי identity, ונראות של flows. ב-EKS צריך לשקול גם את ה-VPC CNI של AWS עם סוכן ה-network policy שלו (IP של ENI מקומיים) מול Cilium במצב chaining או overlay, ומי בצוות שלך יודע לתפעל את זה ב-3 בלילה.")
        },
        hints: [b("Which of the three enforces NetworkPolicy at all?", "מי מהשלושה בכלל אוכף NetworkPolicy?")] },
      { id: "identity", t: b("Decide: why is identity-based policy (Cilium) better than IP-based rules (iptables or cloud security groups) for pods?", "החלט: למה policy שמבוסס על identity (Cilium) עדיף על חוקים לפי IP (iptables או security groups בענן) בשביל Pod-ים?"),
        ask: {
          q: b("The main reason identity beats IPs inside Kubernetes:", "הסיבה העיקרית ש-identity עדיף על IP בתוך Kubernetes:"),
          options: [
            b("Pod IPs change on every reschedule; identities come from labels, so rules don't churn, the map stays small (one entry per identity, not per pod), and a new replica is allowed on its first packet", "כתובות ה-IP של Pod-ים משתנות בכל שיבוץ מחדש; identities באים מ-labels, אז החוקים לא משתנים כל הזמן, המפה נשארת קטנה (רשומה לכל identity, לא לכל Pod), ו-replica חדש מקבל הרשאה מהפקטה הראשונה"),
            b("Identities are encrypted, IPs are not", "identities מוצפנים, IP לא"),
            b("Identity policy is faster because it skips the kernel", "policy לפי identity מהיר יותר כי הוא עוקף את ה-kernel")
          ],
          answer: 0,
          why: [null, b("An identity is just a number in the packet's metadata (or the tunnel header). Encryption is separate (WireGuard or IPsec).", "identity הוא רק מספר במטא-דאטה של הפקטה (או ב-header של ה-tunnel). הצפנה היא נושא נפרד (WireGuard או IPsec)."), b("It runs in the kernel, as eBPF. The win is stability and scale, not bypassing anything.", "זה רץ ב-kernel, כ-eBPF. הרווח הוא יציבות וגודל, לא עקיפה של משהו.")],
          explain: b("Right. With 5,000 pods churning, IP rules mean constant rewrites and race windows where a new pod's IP isn't in the rules yet. Identity = labels + namespace, allocated once and shared by all replicas. The weak spot: whoever can set labels can change identity, so lock down who can create pods with which labels (RBAC, admission policy).", "נכון. עם 5,000 Pod-ים שמתחלפים, חוקים לפי IP אומרים כתיבה מחדש בלי הפסקה, וחלונות זמן שבהם ה-IP של Pod חדש עוד לא בחוקים. identity = labels ו-namespace, מוקצה פעם אחת ומשותף לכל ה-replicas. הנקודה החלשה: מי שיכול לקבוע labels יכול לשנות identity, אז צריך לנעול מי יכול ליצור Pod-ים ועם אילו labels (RBAC, admission policy).")
        },
        hints: [b("What happens to a pod's IP when it is rescheduled?", "מה קורה ל-IP של Pod כשמשבצים אותו מחדש?")] }
    ],
    debrief: b(
      "You verified a datapath migration instead of blaming it. KubeProxyReplacement was on, kube-proxy and its KUBE-SVC chains were gone, and Services lived in eBPF maps that <code>cilium-dbg service list</code> showed directly. \"Connection refused\" from a Service with no backends led to an empty frontend, then to a selector that no longer matched the renamed pods: an app change, not a CNI bug. The NodePort mystery was <code>externalTrafficPolicy: Local</code> doing exactly what it promises. Finally <code>cilium connectivity test</code> gave you an end-to-end green light before closing.",
      "בדקת מיגרציה של datapath במקום להאשים אותה. KubeProxyReplacement היה פעיל, kube-proxy ושרשראות ה-KUBE-SVC שלו נעלמו, וה-Services חיו במפות של eBPF ש-<code>cilium-dbg service list</code> הראה ישירות. \"Connection refused\" מ-Service בלי backends הוביל ל-frontend ריק, ומשם ל-selector שכבר לא תאם את ה-Pod-ים ששמם שונה: שינוי באפליקציה, לא באג ב-CNI. התעלומה של ה-NodePort הייתה <code>externalTrafficPolicy: Local</code> שעושה בדיוק מה שהוא מבטיח. ובסוף <code>cilium connectivity test</code> נתן אור ירוק מקצה לקצה לפני הסגירה."),
    tips: [
      b("<code>alias ks='kubectl -n kube-system'</code> and <code>alias cdbg='kubectl -n kube-system exec ds/cilium -- cilium-dbg'</code>: then just <code>cdbg service list</code>.", "הגדר <code>alias ks='kubectl -n kube-system'</code> ו-<code>alias cdbg='kubectl -n kube-system exec ds/cilium -- cilium-dbg'</code>; מעכשיו מספיק להקליד <code>cdbg service list</code> כדי לראות את מפת השירותים."),
      b("<code>cilium-dbg status --verbose</code> lists every KPR feature (Socket LB, NodePort range, DSR or SNAT): paste it into migration tickets.", "הפקודה <code>cilium-dbg status --verbose</code> מציגה כל יכולת של KPR (Socket LB, טווח NodePort, DSR או SNAT): תדביק את זה בטיקטים של מיגרציה."),
      b("Watch only drops, cluster-wide, live: <code>hubble observe --type drop -f</code>. <code>Service backend not found</code> there means an empty Service, not a policy.", "רק drops, בכל ה-cluster, בזמן אמת: <code>hubble observe --type drop -f</code>. אם מופיע שם <code>Service backend not found</code>, זה Service ריק, לא policy."),
      b("Before removing kube-proxy on a real cluster, set the Helm values <code>kubeProxyReplacement=true</code>, <code>k8sServiceHost</code> and <code>k8sServicePort</code>: without kube-proxy the agents can't reach the API server through its ClusterIP.", "לפני שמורידים kube-proxy ב-cluster אמיתי, מגדירים ב-Helm את <code>kubeProxyReplacement=true</code>, <code>k8sServiceHost</code> ו-<code>k8sServicePort</code>: בלי kube-proxy ה-agents לא יכולים להגיע ל-API server דרך ה-ClusterIP שלו."),
      b("<code>cilium connectivity test</code> leaves the <code>cilium-test-1</code> namespace behind: <code>kubectl delete ns cilium-test-1</code> when you're done.", "הבדיקה <code>cilium connectivity test</code> משאירה אחריה את ה-namespace <code>cilium-test-1</code>: כשסיימת, הרץ <code>kubectl delete ns cilium-test-1</code> כדי לנקות.")
    ],
    followups: [
      { level: 1, q: b("What does kube-proxy do, and what replaces it in Cilium?", "מה kube-proxy עושה, ומה מחליף אותו ב-Cilium?"), a: b("kube-proxy watches Services and Endpoints and programs each node (iptables or IPVS) to translate a ClusterIP or NodePort to a pod IP. Cilium's kube-proxy replacement does the same translation in eBPF: at the socket on connect() for pod traffic, and at the network interface for NodePort and LoadBalancer traffic.", "kube-proxy עוקב אחרי Services ו-Endpoints ומתכנת כל node (iptables או IPVS) לתרגם ClusterIP או NodePort ל-IP של Pod. ה-kube-proxy replacement של Cilium עושה את אותו תרגום ב-eBPF: ברמת ה-socket בזמן connect() לתעבורה של Pod-ים, וברמת ממשק הרשת לתעבורת NodePort ו-LoadBalancer.") },
      { level: 2, q: b("A Service works from pods but not from outside through its NodePort. How do you debug it with Cilium?", "Service עובד מתוך Pod-ים אבל לא מבחוץ דרך ה-NodePort שלו. איך אתה מדבג את זה עם Cilium?"), a: b("Check that KPR has NodePort enabled (<code>cilium-dbg status --verbose</code>), then <code>cilium-dbg service list</code> on the node you're hitting: is there a NodePort frontend for that node's IP, and does it have backends (externalTrafficPolicy: Local filters to local ones)? Then <code>hubble observe --to-port &lt;port&gt; --type drop</code>, and check cloud security groups and the NodePort range (30000-32767) on the node.", "בודקים ש-KPR מפעיל NodePort (<code>cilium-dbg status --verbose</code>), ואז <code>cilium-dbg service list</code> על ה-node שאליו פונים: יש frontend של NodePort ל-IP של ה-node הזה, ויש לו backends (externalTrafficPolicy: Local מסנן רק מקומיים)? אחר כך <code>hubble observe --to-port &lt;port&gt; --type drop</code>, ובודקים security groups בענן ואת טווח ה-NodePort (30000-32767) על ה-node.") },
      { level: 3, q: b("Plan a live migration of a production cluster from kube-proxy (iptables) to Cilium KPR.", "תכנן מיגרציה חיה של cluster ב-production מ-kube-proxy (iptables) ל-KPR של Cilium."), a: b("Test on a staging clone first with <code>cilium connectivity test</code>. Then: upgrade Cilium with <code>kubeProxyReplacement=true</code>, <code>k8sServiceHost/Port</code> set to the real API endpoint, while kube-proxy still runs (both can coexist briefly). Verify <code>cilium-dbg service list</code> matches Endpoints on every node. Remove the kube-proxy DaemonSet, then flush its leftover KUBE-* rules (reboot or roll nodes, or run kube-proxy --cleanup). Roll node pools gradually with alerts on 5xx and connection errors, keep a rollback (reapply the kube-proxy DaemonSet). Watch for apps relying on iptables-specific behaviour (hostPort, externalIPs, session affinity).", "קודם בודקים על עותק של staging עם <code>cilium connectivity test</code>. אחר כך: משדרגים את Cilium עם <code>kubeProxyReplacement=true</code>, ו-<code>k8sServiceHost/Port</code> מכוונים ל-endpoint האמיתי של ה-API, כש-kube-proxy עדיין רץ (שניהם יכולים לחיות יחד לזמן קצר). מוודאים ש-<code>cilium-dbg service list</code> תואם ל-Endpoints בכל node. מוחקים את ה-DaemonSet של kube-proxy, ואז מנקים את חוקי ה-KUBE-* שנשארו (reboot או החלפת nodes, או kube-proxy --cleanup). מגלגלים node pools בהדרגה עם התראות על 5xx ועל שגיאות חיבור, ושומרים rollback (להחיל שוב את ה-DaemonSet של kube-proxy). שמים לב לאפליקציות שתלויות בהתנהגות של iptables (hostPort, externalIPs, session affinity).") },
      { level: 4, q: b("Your company runs 40 clusters on three different CNIs. Make the case for (or against) standardizing on Cilium.", "בחברה שלך יש 40 clusters עם שלושה CNIs שונים. תציג את הטיעון בעד (או נגד) סטנדרטיזציה על Cilium."), a: b("For: one policy language (including L7, FQDN, cluster-wide), one observability tool (Hubble) for every on-call, KPR at scale, ClusterMesh for multi-cluster services, and one upgrade and CVE process. Against: migration risk on live clusters, kernel version requirements, the team's operational depth (eBPF debugging is a new skill), and managed-cloud integrations (VPC CNI features, support contracts). Decide with data: incidents per CNI, time to debug network tickets, node-count limits hit, and cost. Plan: new clusters on Cilium first, migrate the noisiest old ones by rebuilding (blue/green clusters) instead of in-place CNI swaps, and fund training and runbooks before the second wave.", "בעד: שפת policy אחת (כולל L7, FQDN וברמת ה-cluster), כלי observability אחד (Hubble) לכל on-call, KPR בגודל גדול, ClusterMesh ל-services בין clusters, ותהליך אחד של שדרוגים ו-CVEs. נגד: הסיכון במיגרציה של clusters חיים, דרישות לגרסת kernel, העומק התפעולי של הצוות (debug של eBPF הוא מיומנות חדשה), ואינטגרציות של ענן מנוהל (יכולות של VPC CNI, חוזי תמיכה). מחליטים עם נתונים: תקלות לכל CNI, זמן debug לטיקטים של רשת, מגבלות של מספר nodes שנתקלו בהן, ועלות. התוכנית: clusters חדשים על Cilium קודם, ואת הישנים והרועשים מעבירים על ידי בנייה מחדש (blue/green של clusters) במקום להחליף CNI במקום, ומממנים הדרכה ו-runbooks לפני הגל השני.") }
    ],
    solution: [
      "cilium status",
      ksys + "cilium-dbg status | grep KubeProxyReplacement",
      "kubectl -n kube-system get ds kube-proxy",
      "kubectl -n kube-system get ds",
      ksys + "iptables-save | grep KUBE-SVC",
      "kubectl -n shop exec deploy/checkout -- curl -s --max-time 3 http://orders/api/v1/orders",
      ksys + "cilium-dbg service list",
      "kubectl -n shop get ep orders",
      "kubectl -n shop get pods --show-labels",
      "kubectl -n shop patch svc orders -p '{\"spec\":{\"selector\":{\"app\":\"orders-api\"}}}'",
      "sleep 5",
      "kubectl -n shop exec deploy/checkout -- curl -s --max-time 3 http://orders/api/v1/orders",
      ksys + "cilium-dbg service list",
      "kubectl get nodes -o wide",
      (Q) => "curl -s --max-time 3 http://" + Q.k.nodes()[0].status.addresses[0].address + ":30080/",
      (Q) => "curl -s --max-time 3 http://" + Q.k.nodes()[1].status.addresses[0].address + ":30080/",
      { answer: "etp" },
      "cilium connectivity test",
      { answer: "cni" },
      { answer: "identity" }
    ]
  });
})();
