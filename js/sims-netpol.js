/* Network policy lab: switch policies on and off and see which flows live, and how a blocked one fails. */
(function () {
  "use strict";
  const I = window.INFRA; I.sims = I.sims || {};
  const FLOWS = [
    { f: "frontend", t: "orders", r: "GET /orders/42" }, { f: "frontend", t: "orders", r: "DELETE /orders/42" },
    { f: "batch", t: "orders", r: "GET /orders/42" }, { f: "orders", t: "CoreDNS", r: "DNS: api.stripe.com" },
    { f: "orders", t: "api.stripe.com", r: "TCP 443" }, { f: "orders", t: "evil.example", r: "TCP 443" }
  ];
  const P = [
    ["front", "orders: allow ingress from frontend, port 8080", "orders: לאשר ingress מ-frontend, port 8080"],
    ["l7", "orders: L7 rule, only GET and POST", "orders: חוק L7, רק GET ו-POST"],
    ["dns", "orders: allow egress to DNS, with a DNS rule", "orders: לאשר egress ל-DNS, עם חוק DNS"],
    ["fqdn", "orders: allow egress toFQDNs api.stripe.com", "orders: לאשר egress עם toFQDNs ל-api.stripe.com"],
    ["denyall", "Namespace: default deny, both directions", "כל ה-namespace: default deny, בשני הכיוונים"],
    ["batchdeny", "Clusterwide: ingressDeny from batch", "ברמת ה-cluster: ingressDeny מ-batch"]
  ];
  I.sims.netpol = {
    icon: "🛂", track: "kubernetes",
    title: { en: "Network policy lab", he: "מעבדת Network Policy" },
    desc: { en: "Turn Cilium policies on one by one. See which calls survive, and whether the caller gets a timeout or a 403.", he: "הפעל policies של Cilium אחד אחד. ראה אילו קריאות שורדות, והאם מי שקרא מקבל timeout או 403." },
    mount(el, H) {
      const t = (en, he) => H.lang === "he" ? he : en;
      el.innerHTML = `<div class="np-pol">${P.map(([id, en, he]) => `<label><input type="checkbox" data-p="${id}"> <span>${t(en, he)}</span></label>`).join("")}</div>
        <table class="np-t"><thead><tr><th>${t("Call", "קריאה")}</th><th>${t("Result", "תוצאה")}</th><th>${t("Why", "למה")}</th></tr></thead><tbody></tbody></table><div class="sim-lesson" aria-live="polite"></div>`;
      const on = {}, $ = (s) => el.querySelector(s);
      const ok = (why) => ({ k: "ok", why }), drop = (why) => ({ k: "drop", why });
      function verdict(i) {
        const ingClosed = on.front || on.l7 || on.denyall, egClosed = on.dns || on.fqdn || on.denyall;
        // frontend and batch live in the same namespace, so default deny also closes their egress
        const senderClosed = i < 3 && on.denyall;
        if (senderClosed) return drop(t("The sender's own egress is closed: default deny covers both ends, and no policy opens it.", "ה-egress של השולח עצמו סגור: default deny חל על שני הצדדים, ואף policy לא פותח אותו."));
        if (i === 2) { if (on.batchdeny) return drop(t("Deny wins over any allow.", "deny מנצח כל allow.")); return ingClosed ? drop(t("orders is selected by a policy, and batch is not on the list.", "יש policy שבוחר את orders, ו-batch לא ברשימה.")) : ok(t("No policy closes ingress for orders: everything is open.", "אף policy לא סוגר ingress ל-orders: הכול פתוח.")); }
        if (i < 2) {
          if (!ingClosed) return ok(t("No policy closes ingress for orders: everything is open.", "אף policy לא סוגר ingress ל-orders: הכול פתוח."));
          if (on.front) return ok(on.l7 ? t("Allowed by the L4 rule. An L4 allow without HTTP rules lets every method through, so it cancels the L7 restriction.", "מאושר לפי חוק ה-L4. חוק L4 בלי חוקי HTTP מעביר כל method, ולכן הוא מבטל את ההגבלה של L7.") : t("frontend is allowed on this port. L4 doesn't look at the method.", "ה-frontend מאושר על ה-port הזה. L4 לא מסתכל על ה-method."));
          return i === 0 ? ok(t("The proxy read the request: GET is on the list.", "ה-proxy קרא את הבקשה: GET ברשימה.")) : { k: "403", why: t("The connection is allowed, but the proxy refuses DELETE.", "החיבור מאושר, אבל ה-proxy מסרב ל-DELETE.") };
        }
        if (!egClosed) return ok(t("No policy closes egress for orders: everything is open.", "אף policy לא סוגר egress ל-orders: הכול פתוח."));
        if (i === 3) return on.dns ? ok(t("The DNS rule allows it.", "חוק ה-DNS מאשר.")) : drop(t("Egress is closed and nobody opened DNS. The classic mistake.", "ה-egress סגור ואף אחד לא פתח DNS. הטעות הקלאסית."));
        if (i === 4) return on.fqdn ? (on.dns ? ok(t("Cilium saw the DNS answer and allowed that IP.", "Cilium ראה את תשובת ה-DNS ואישר את ה-IP הזה.")) : drop(t("toFQDNs without a DNS rule: no IP was ever learned.", "toFQDNs בלי חוק DNS: אף IP לא נלמד."))) : drop(t("Egress is closed and the name isn't allowed.", "ה-egress סגור והשם לא מאושר."));
        return drop(t("Not on the egress list. This is what stops data theft.", "לא ברשימת ה-egress. זה מה שעוצר גניבת מידע."));
      }
      function draw() {
        const v = FLOWS.map((_, i) => verdict(i));
        $("tbody").innerHTML = FLOWS.map((f, i) => `<tr class="np-${v[i].k === "ok" ? "ok" : "no"}"><td><span dir="ltr"><b>${f.f}</b> → <b>${f.t}</b><br><code>${f.r}</code></span></td><td><b>${v[i].k === "ok" ? "✓ " + t("works", "עובד") : v[i].k === "403" ? "✕ HTTP 403" : "✕ timeout"}</b></td><td>${v[i].why}</td></tr>`).join("");
        const want = ["ok", "403", "drop", "ok", "ok", "drop"], good = v.every((x, i) => x.k === want[i]);
        $(".sim-lesson").innerHTML = good ? t("✅ Goal reached: frontend can read but not delete, batch is out, and orders reaches only Stripe.", "✅ הגעת ליעד: frontend יכול לקרוא אבל לא למחוק, batch בחוץ, ו-orders מגיע רק ל-Stripe.")
          : t("🎯 Goal: frontend may GET but not DELETE, batch is blocked, and orders may reach only api.stripe.com. Then add default deny for the namespace and see what else you would have to open.", "🎯 היעד: frontend יכול לעשות GET אבל לא DELETE, batch חסום, ו-orders מגיע רק ל-api.stripe.com. אחר כך הוסף default deny לכל ה-namespace וראה מה עוד תצטרך לפתוח.");
      }
      el.querySelectorAll("[data-p]").forEach(c => c.onchange = () => { on[c.dataset.p] = c.checked; draw(); });
      draw();
      return null;
    }
  };
})();
