window.INFRA = window.INFRA || { lessons: [], glossary: [], scenarios: [] };

/* API gateway product comparison + service discovery deep dive (networking track). */
(function () {
  const T = (en, he) => ({ en, he });

  // ------------------------------------------------------------------ API gateways compared
  INFRA.lessons.push({
    id: "api-gateways-compare",
    track: "networking",
    order: 158,
    icon: "🏷️",
    level: 3,
    minutes: 18,
    title: T(
      "API gateways compared: AWS, Azure APIM, Apigee, Kong, Tyk, KrakenD, Envoy, Traefik, NGINX and Gateway API",
      "השוואת API gateways: AWS, Azure APIM, Apigee, Kong, Tyk, KrakenD, Envoy, Traefik, NGINX ו-Gateway API"
    ),
    tldr: T(
      "Gateways come in four families: managed per-request cloud gateways (AWS API Gateway, Google API Gateway), API management platforms with portals and monetization (Azure APIM, Apigee, Kong Konnect, Tyk), self-hosted proxies you run yourself (Kong, KrakenD, Envoy Gateway, Traefik, NGINX), and edge API security (Cloudflare API Shield). Choose by where your backends live, your traffic volume (per-request pricing grows linearly, a proxy fleet does not), whether you need a developer portal, and how much lock-in you accept. On Kubernetes, write routes in Gateway API so you can swap the implementation later.",
      "יש ארבע משפחות של gateways: gateways מנוהלים בענן שמתומחרים לפי בקשה (AWS API Gateway, Google API Gateway), פלטפורמות API management עם portal ו-monetization (Azure APIM, Apigee, Kong Konnect, Tyk), proxies שאתה מריץ בעצמך (Kong, KrakenD, Envoy Gateway, Traefik, NGINX), ושכבת אבטחת API ב-edge (Cloudflare API Shield). בוחרים לפי איפה ה-backends יושבים, נפח התעבורה (תמחור לפי בקשה גדל ליניארית, צי של proxies לא), האם צריך developer portal, וכמה lock-in אתה מוכן לקבל. ב-Kubernetes כותבים את ה-routes ב-Gateway API, כדי שאפשר יהיה להחליף את המימוש בהמשך."
    ),
  intro: T(
`<p>"We need an API gateway." Everybody in the meeting agrees, and then everybody names a different product. One wants AWS API Gateway because the functions are already on Lambda. One has used Kong. One says that Envoy is free. The manager asks what it will cost at ten times the traffic, and nobody knows.</p>
<p>They aren't really arguing about products. They answer different questions: where the services run, who the customers of the API are, and who will be on call. In this lesson we'll sort the products into families, compare them, and calculate a bill at two sizes. By the end you'll be able to go through six questions and arrive with a short list and a reason.</p>`,
`<p>"אנחנו צריכים API gateway." כולם בישיבה מסכימים, ואז כל אחד אומר שם של מוצר אחר. אחד רוצה AWS API Gateway כי הפונקציות כבר על Lambda. אחד עבד עם Kong. אחד אומר ש-Envoy הוא בחינם. המנהל שואל כמה זה יעלה עם פי עשרה תעבורה, ואף אחד לא יודע.</p>
<p>הם לא באמת מתווכחים על מוצרים. הם עונים על שאלות שונות: איפה השירותים רצים, מי הלקוחות של ה-API, ומי יהיה on-call. בשיעור הזה נמיין את המוצרים למשפחות, נשווה ביניהם, ונחשב חשבון בשני גדלים. בסוף תוכל לעבור על שש שאלות ולהגיע עם רשימה קצרה ועם נימוק.</p>`
  ),
    analogy: T(
      "Picking a gateway is like picking how to run the front desk of a building. A managed cloud gateway is a staffing agency: you pay per visitor checked in, never hire anyone, and accept the agency's rules (29-second conversations, no visitors carrying more than 10 MB). An API management platform is a full concierge company that also prints visitor badges, publishes the building directory and bills tenants. A self-hosted proxy is hiring your own guards: cheaper at high traffic, exactly your rules, but you handle sick days at 3 a.m. Gateway API is the standard job description: write it once and any agency or guard company can fill the role.",
      "לבחור gateway זה כמו לבחור איך להפעיל את הקבלה של בניין. gateway מנוהל בענן הוא חברת כוח אדם: משלמים לפי כל מבקר שנרשם, לא מגייסים אף אחד, ומקבלים את החוקים שלהם (שיחה של עד 29 שניות, אף מבקר לא נכנס עם יותר מ-10 MB). פלטפורמת API management היא חברת קונסיירז' מלאה, שגם מדפיסה תגי מבקר, מפרסמת את מדריך הבניין וגובה כסף מהדיירים. proxy שאתה מריץ בעצמך זה לגייס שומרים משלך: זול יותר בתנועה גבוהה, בדיוק החוקים שלך, אבל ימי מחלה ב-3 בלילה הם הבעיה שלך. Gateway API הוא תיאור התפקיד הסטנדרטי: כותבים אותו פעם אחת, וכל חברה יכולה למלא את התפקיד."
    ),
    sections: [
      {
        h: T("Four families, and one language for routes", "ארבע משפחות, ושפה אחת ל-routes"),
        body: T(
          `<p>What a gateway does, and how to run one, is covered in <a href="#/lesson/arch-api-gateway">API Gateway, BFF & Service Mesh</a> and <a href="#/lesson/api-gateway-production">API Gateways in Production</a>. Here the question is only <strong>which product</strong>. There are dozens, but almost all of them belong to one of four families. In the table, compare the last two columns, because what you pay and what you operate usually move in opposite directions:</p>
<table>
<tr><th>Family</th><th>Products</th><th>You pay for</th><th>You operate</th></tr>
<tr><td>Managed cloud gateway</td><td>AWS API Gateway (REST, HTTP, WebSocket), Google Cloud API Gateway</td><td>Every request (and data out)</td><td>Nothing but config</td></tr>
<tr><td>API management platform</td><td>Azure API Management, Apigee X / hybrid, Kong Konnect, Tyk Cloud / Self-Managed</td><td>Tier or units per hour, sometimes per call, plus enterprise license</td><td>Little (SaaS) to a lot (hybrid data planes)</td></tr>
<tr><td>Self-hosted proxy</td><td>Kong Gateway, Tyk OSS, KrakenD, Envoy Gateway, kgateway (ex-Gloo), Emissary-ingress, Traefik, NGINX / NGINX Gateway Fabric</td><td>Compute (plus optional license)</td><td>Everything: scaling, upgrades, HA, on-call</td></tr>
<tr><td>Edge API security</td><td>Cloudflare API Shield (plus WAF / rate limiting)</td><td>Plan + add-on</td><td>Nothing, but it does not route to services</td></tr>
</table>
<p>The managed gateways ask for money per request and no work. The self-hosted ones ask for little money and a team. The API management platforms add what external customers need, such as a portal and plans. The last family protects an API at the edge, but doesn't route to your services.</p>
<p>On Kubernetes there's one more name in every discussion, the <strong>Gateway API</strong>, and it isn't a product. It's a standard way to write the configuration. <code>GatewayClass</code> says which implementation to use. <code>Gateway</code> describes listeners, ports and TLS, and belongs to the platform team. The routes (<code>HTTPRoute</code>, <code>GRPCRoute</code>, <code>TLSRoute</code>) belong to the application teams. Envoy Gateway, Istio, Cilium, NGINX Gateway Fabric, Traefik, Kong, kgateway and the GKE, AWS and Azure controllers all implement it.</p>
<p>It's stable enough to build on. The core went GA in v1.0 (October 2023). v1.5 (2026) moved TLSRoute, ListenerSet, CORS and ReferenceGrant to the Standard channel, and v1.6 (mid-2026) promoted TCPRoute and UDPRoute.</p>
<blockquote>💡 Real world: the most expensive gateway decision is not the product, it is where the routing config lives. Teams that wrote hundreds of vendor annotations on Ingress objects (or Kong CRDs, or VTL templates) spent quarters migrating when ingress-nginx was retired in 2026. Routes written as plain <code>HTTPRoute</code> objects move between implementations with a one-line <code>gatewayClassName</code> change, as long as you avoid implementation-specific extension policies.</blockquote>
<p>So where does our meeting begin? With the option that somebody already has open in a browser tab, AWS.</p>`,
          `<p>מה gateway עושה, ואיך מריצים אותו, מוסבר בשיעורים <a href="#/lesson/arch-api-gateway">API Gateway, BFF ו-Service Mesh</a> ו-<a href="#/lesson/api-gateway-production">API Gateways בפרודקשן</a>. כאן השאלה היא רק <strong>איזה מוצר</strong>. יש עשרות, אבל כמעט כולם שייכים לאחת מארבע משפחות. בטבלה, השווה בין שתי העמודות האחרונות, כי מה שמשלמים ומה שמתפעלים זזים בדרך כלל בכיוונים הפוכים:</p>
<table>
<tr><th>משפחה</th><th>מוצרים</th><th>על מה משלמים</th><th>מה אתה מתפעל</th></tr>
<tr><td>gateway מנוהל בענן</td><td>AWS API Gateway (REST, HTTP, WebSocket), Google Cloud API Gateway</td><td>כל בקשה (ותעבורה יוצאת)</td><td>רק קונפיגורציה</td></tr>
<tr><td>פלטפורמת API management</td><td>Azure API Management, Apigee X או hybrid, Kong Konnect, Tyk Cloud או Self-Managed</td><td>tier או יחידות לשעה, לפעמים לפי קריאה, ועוד רישיון enterprise</td><td>מעט (SaaS) עד הרבה (data planes ב-hybrid)</td></tr>
<tr><td>proxy שמריצים בעצמך</td><td>Kong Gateway, Tyk OSS, KrakenD, Envoy Gateway, kgateway (לשעבר Gloo), Emissary-ingress, Traefik, NGINX ו-NGINX Gateway Fabric</td><td>compute (ורישיון אם רוצים)</td><td>הכול: scaling, שדרוגים, HA, on-call</td></tr>
<tr><td>אבטחת API ב-edge</td><td>Cloudflare API Shield (יחד עם WAF ו-rate limiting)</td><td>מנוי ותוספת</td><td>כלום, אבל הוא לא מנתב לשירותים</td></tr>
</table>
<p>ה-gateways המנוהלים דורשים כסף על כל בקשה ואפס עבודה. אלה שמריצים בעצמך דורשים מעט כסף וצוות. פלטפורמות ה-API management מוסיפות את מה שלקוחות חיצוניים צריכים, כמו portal ותוכניות שימוש. המשפחה האחרונה מגינה על API ב-edge, אבל לא מנתבת לשירותים שלך.</p>
<p>ב-Kubernetes יש עוד שם שעולה בכל דיון, <strong>Gateway API</strong>, וזה לא מוצר. זאת דרך סטנדרטית לכתוב את הקונפיגורציה. <code>GatewayClass</code> אומר באיזה מימוש להשתמש. <code>Gateway</code> מתאר listeners, פורטים ו-TLS, ושייך לצוות הפלטפורמה. ה-routes (<code>HTTPRoute</code>, <code>GRPCRoute</code>, <code>TLSRoute</code>) שייכים לצוותי האפליקציה. מממשים אותו Envoy Gateway, Istio, Cilium, NGINX Gateway Fabric, Traefik, Kong, kgateway וגם ה-controllers של GKE, AWS ו-Azure.</p>
<p>הוא יציב מספיק כדי לבנות עליו. הליבה הגיעה ל-GA בגרסה v1.0 (אוקטובר 2023). גרסה v1.5 (2026) העבירה את TLSRoute, ListenerSet, CORS ו-ReferenceGrant ל-Standard channel, וגרסה v1.6 (אמצע 2026) קידמה את TCPRoute ואת UDPRoute.</p>
<blockquote>💡 מהשטח: ההחלטה הכי יקרה סביב gateway היא לא המוצר, אלא איפה קונפיגורציית ה-routing יושבת. צוותים שכתבו מאות annotations של vendor על אובייקטי Ingress (או CRDs של Kong, או VTL templates) בילו רבעונים בהגירה כש-ingress-nginx פרש ב-2026. routes שכתובים כאובייקטי <code>HTTPRoute</code> פשוטים עוברים בין מימושים עם שינוי של שורה אחת ב-<code>gatewayClassName</code>, כל עוד לא נשענים על extension policies שייחודיות למימוש.</blockquote>
<p>אז איפה הישיבה שלנו מתחילה? באפשרות שכבר פתוחה למישהו בדפדפן, AWS.</p>`
        )
      },
      {
        h: T("One AWS name, three products", "שם אחד ב-AWS, שלושה מוצרים"),
        body: T(
          `<p>"AWS API Gateway" is three different products, and choosing the wrong one is the most common AWS gateway mistake. Look at the price row first, and then at what the cheaper one doesn't have:</p>
<table>
<tr><th></th><th>REST API</th><th>HTTP API</th><th>WebSocket API</th></tr>
<tr><td>Price (us-east-1 list, first tier)</td><td>$3.50 per million requests (falls to $2.80, $2.38, $1.51 at higher volume)</td><td>$1.00 per million (first 300M), then $0.90</td><td>$1.00 per million messages + $0.25 per million connection-minutes</td></tr>
<tr><td>Integration timeout</td><td>50 ms to 29 s; can be raised above 29 s for Regional and private APIs by a quota request (it may lower your account throttle). Not for edge-optimized</td><td>Up to 30 s, hard</td><td>29 s per message integration</td></tr>
<tr><td>Payload</td><td>10 MB</td><td>10 MB</td><td>128 KB per message (32 KB frames)</td></tr>
<tr><td>Auth</td><td>IAM, Cognito, Lambda authorizers, API keys + usage plans, mTLS, resource policies</td><td>JWT authorizer (native), Lambda, IAM, mTLS</td><td>IAM, Lambda authorizer on <code>$connect</code></td></tr>
<tr><td>Rate limits</td><td>Account, stage, method throttles; per-key quotas via usage plans</td><td>Route and stage throttles only (no API keys)</td><td>Account and route throttles</td></tr>
<tr><td>Extras</td><td>WAF, caching (0.5 to 237 GB), request validation, VTL mapping templates, private APIs, canary stages, response streaming (up to 15 min)</td><td>Auto-deploy, CORS built in, simpler and lower latency</td><td>Connection lasts at most 2 h, idle timeout 10 min</td></tr>
</table>
<p>The REST API costs 3.5 times as much as the HTTP API, and it earns that only if you use something that it alone has: API keys with usage plans for partners, WAF attached directly, caching, private APIs inside a VPC, or validation and transformation of requests. If you don't, take the <strong>HTTP API by default</strong>. It's cheaper and faster, and checks JWTs by itself. The <strong>WebSocket API</strong> is for pushing messages to browsers without running your own socket servers. Remember that you pay for every minute that somebody is connected.</p>
<p>Already have REST APIs? These two commands show whether you use the features you pay for. The first lists usage plans, and the second shows the timeout limit of your account:</p>
<pre>$ aws apigateway get-usage-plans --query 'items[].{name:name,rate:throttle.rateLimit,burst:throttle.burstLimit,quota:quota.limit}'
[ { "name": "partner-gold", "rate": 500.0, "burst": 1000, "quota": 5000000 } ]

$ aws service-quotas get-service-quota --service-code apigateway --quota-code L-E5AE38E3
# "Maximum integration timeout in milliseconds" (REST, Regional/private): default 29000</pre>
<p>Here a <code>partner-gold</code> plan exists, with 500 requests per second and a quota of 5 million, so this account has a reason to keep REST. If the list is empty, and you don't use WAF or caching either, the HTTP API is worth checking. The 29,000 ms in the second answer will come back at the end of the lesson.</p>
<blockquote>⚠️ Production tip: behind a Lambda proxy integration, the real payload limit is Lambda's 6 MB for synchronous invocations, not API Gateway's 10 MB. For uploads, hand out an S3 presigned URL and keep large bodies off the gateway entirely.</blockquote>
<p>AWS is one column in a larger picture. What do the others offer?</p>`,
          `<p>"AWS API Gateway" הוא שלושה מוצרים שונים, ולבחור את הלא נכון זאת הטעות הכי נפוצה עם gateways ב-AWS. הסתכל קודם על שורת המחיר, ואז על מה שאין בזול יותר:</p>
<table>
<tr><th></th><th>REST API</th><th>HTTP API</th><th>WebSocket API</th></tr>
<tr><td>מחיר (מחירון us-east-1, מדרגה ראשונה)</td><td>$3.50 למיליון בקשות. בנפחים גבוהים המחיר יורד: $2.80, אחר כך $2.38, ובסוף $1.51</td><td>$1.00 למיליון (300 המיליון הראשונים), ואחר כך $0.90</td><td>$1.00 למיליון הודעות, ועוד $0.25 למיליון דקות חיבור</td></tr>
<tr><td>Integration timeout</td><td>בין 50 ms ל-29 שניות. אפשר להעלות מעל 29 שניות ל-APIs מסוג Regional ו-private בבקשת quota (זה עלול להוריד את ה-throttle של ה-account). לא ל-edge-optimized</td><td>עד 30 שניות, קשיח</td><td>29 שניות לכל integration של הודעה</td></tr>
<tr><td>Payload</td><td>10 MB</td><td>10 MB</td><td>128 KB להודעה (frames של 32 KB)</td></tr>
<tr><td>Auth</td><td>IAM, Cognito, Lambda authorizers, API keys עם usage plans, mTLS, resource policies</td><td>JWT authorizer מובנה, Lambda, IAM, mTLS</td><td>IAM, Lambda authorizer על <code>$connect</code></td></tr>
<tr><td>Rate limits</td><td>throttles ברמת account, stage ו-method; quotas לכל מפתח דרך usage plans</td><td>throttles של route ו-stage בלבד (בלי API keys)</td><td>throttles של account ו-route</td></tr>
<tr><td>תוספות</td><td>WAF, caching (בין 0.5 ל-237 GB), request validation, VTL mapping templates, private APIs, canary stages, response streaming (עד 15 דקות)</td><td>auto-deploy, CORS מובנה, פשוט יותר ו-latency נמוך יותר</td><td>חיבור מחזיק לכל היותר שעתיים, idle timeout של 10 דקות</td></tr>
</table>
<p>REST API עולה פי 3.5 מ-HTTP API, והוא מצדיק את זה רק אם אתה משתמש במשהו שיש רק לו: API keys עם usage plans לשותפים, WAF שמחובר ישירות, caching, private APIs בתוך VPC, או validation וטרנספורמציה של בקשות. אם לא, קח <strong>HTTP API כברירת מחדל</strong>. הוא זול יותר ומהיר יותר, ובודק JWT בעצמו. <strong>WebSocket API</strong> מיועד לדחיפת הודעות לדפדפנים בלי להריץ שרתי socket משלך. זכור שמשלמים על כל דקה שבה מישהו מחובר.</p>
<p>כבר יש לך REST APIs? שתי הפקודות האלה מראות אם אתה משתמש ביכולות שאתה משלם עליהן. הראשונה מציגה usage plans, והשנייה את מגבלת ה-timeout של החשבון שלך:</p>
<pre>$ aws apigateway get-usage-plans --query 'items[].{name:name,rate:throttle.rateLimit,burst:throttle.burstLimit,quota:quota.limit}'
[ { "name": "partner-gold", "rate": 500.0, "burst": 1000, "quota": 5000000 } ]

$ aws service-quotas get-service-quota --service-code apigateway --quota-code L-E5AE38E3
# "Maximum integration timeout in milliseconds" (REST, Regional/private): default 29000</pre>
<p>כאן קיימת תוכנית בשם <code>partner-gold</code>, עם 500 בקשות בשנייה ו-quota של 5 מיליון, ולכן לחשבון הזה יש סיבה להישאר עם REST. אם הרשימה ריקה, ואתה גם לא משתמש ב-WAF או ב-caching, שווה לבדוק את HTTP API. המספר 29,000 ms בתשובה השנייה עוד יחזור בסוף השיעור.</p>
<blockquote>⚠️ טיפ לפרודקשן: מאחורי Lambda proxy integration, מגבלת ה-payload האמיתית היא 6 MB של Lambda בהפעלה סינכרונית, לא 10 MB של API Gateway. להעלאת קבצים תן ללקוח S3 presigned URL, ותשאיר גופים גדולים מחוץ ל-gateway לגמרי.</blockquote>
<p>AWS הוא רק חלק מתמונה גדולה יותר. מה מציעים האחרים?</p>`
        )
      },
      {
        h: T("The products side by side", "המוצרים זה ליד זה"),
        body: T(
          `<p>Two tables follow, and nobody remembers them. Use them like a map: decide what you must have, and go down that one column. The first is about where each product runs, which protocols it speaks and how it checks identity. If your services use gRPC, start from the third column:</p>
<table>
<tr><th>Product</th><th>Deployment</th><th>Protocols</th><th>Auth</th></tr>
<tr><td>AWS API Gateway</td><td>Managed, regional</td><td>gRPC: no. WebSocket: separate WebSocket API. GraphQL: pass-through only</td><td>IAM, Cognito, JWT, Lambda authorizer</td></tr>
<tr><td>Azure API Management</td><td>Managed; tiers Consumption, Developer, Basic, Standard, Premium and the v2 tiers; self-hosted gateway on Developer and Premium</td><td>gRPC: on the self-hosted gateway. WebSocket: yes. GraphQL: synthetic or pass-through</td><td>Entra ID, JWT via <code>validate-jwt</code>, client certificates, subscription keys</td></tr>
<tr><td>Google Cloud API Gateway</td><td>Managed, Envoy-based (ESPv2), OpenAPI 2.0 or 3.x spec</td><td>gRPC: yes. WebSocket: no. GraphQL: no</td><td>API keys, Google ID tokens, JWT</td></tr>
<tr><td>Apigee X / hybrid</td><td>Google-managed (X), or runtime on your Kubernetes (hybrid)</td><td>gRPC: pass-through. WebSocket: yes. GraphQL: policy</td><td>OAuth 2.0 server, API keys, JWT, SAML</td></tr>
<tr><td>Kong (OSS, Enterprise, Konnect)</td><td>Self-hosted, or Konnect SaaS control plane with your data planes</td><td>gRPC: yes. WebSocket: yes. GraphQL: plugins</td><td>JWT, OIDC (Enterprise), key-auth, mTLS, OPA</td></tr>
<tr><td>Tyk</td><td>OSS gateway, Self-Managed, Cloud</td><td>gRPC: yes. WebSocket: yes. GraphQL: native, with federation</td><td>JWT, OIDC, HMAC, mTLS, keys</td></tr>
<tr><td>KrakenD</td><td>Self-hosted, stateless, one JSON file</td><td>gRPC: Enterprise. WebSocket: yes. GraphQL: to REST</td><td>JWT validation, API keys</td></tr>
<tr><td>Envoy Gateway, kgateway, Emissary</td><td>Self-hosted on Kubernetes, Gateway API native</td><td>gRPC: yes. WebSocket: yes. GraphQL: pass-through</td><td>JWT, OIDC, ext_authz, mTLS, API keys</td></tr>
<tr><td>Traefik (Proxy, Hub)</td><td>Self-hosted; Hub adds API management</td><td>gRPC: yes. WebSocket: yes. GraphQL: pass-through</td><td>ForwardAuth; JWT and OIDC in Hub</td></tr>
<tr><td>NGINX, F5</td><td>Self-hosted: NGINX OSS, NGINX Plus, NGINX Gateway Fabric</td><td>gRPC: yes. WebSocket: yes. GraphQL: pass-through</td><td>JWT and OIDC in Plus; <code>auth_request</code> in OSS</td></tr>
<tr><td>Cloudflare API Shield</td><td>SaaS at Cloudflare's edge, in front of any origin</td><td>gRPC and WebSocket proxied; GraphQL query protection</td><td>mTLS, JWT validation</td></tr>
</table>
<p>The second is about limits, the developer portal, money and lock-in, which means how hard it is to leave. Here most teams should start from the portal column:</p>
<table>
<tr><th>Product</th><th>Rate limiting</th><th>Dev portal</th><th>Pricing shape</th><th>Lock-in</th></tr>
<tr><td>AWS API Gateway</td><td>Throttles; usage plans (REST)</td><td>Documentation portals (REST)</td><td>Per request</td><td>High (VTL, authorizers, IAM)</td></tr>
<tr><td>Azure API Management</td><td>Policies per key, subscription or anything</td><td>Yes, built in</td><td>Per unit-hour (Consumption: per call)</td><td>High (policy XML)</td></tr>
<tr><td>Google Cloud API Gateway</td><td>Quotas per key</td><td>No</td><td>Per million calls, free allowance</td><td>Medium</td></tr>
<tr><td>Apigee X / hybrid</td><td>Spike arrest and quotas</td><td>Yes (integrated or Drupal)</td><td>Subscription, or pay-as-you-go per environment and call</td><td>High</td></tr>
<tr><td>Kong</td><td>Local, cluster, Redis</td><td>Konnect, Enterprise</td><td>Free core; license per service or data plane</td><td>Medium (plugins, CRDs)</td></tr>
<tr><td>Tyk</td><td>Per key, distributed</td><td>Paid editions</td><td>Free gateway; license for dashboard and portal</td><td>Medium</td></tr>
<tr><td>KrakenD</td><td>Per endpoint and per client</td><td>No</td><td>Free CE; Enterprise license</td><td>Low</td></tr>
<tr><td>Envoy Gateway, kgateway, Emissary</td><td>Local and global (rate limit service)</td><td>No</td><td>Free; vendor support optional</td><td>Low (Gateway API)</td></tr>
<tr><td>Traefik</td><td>Middleware; distributed in Hub</td><td>Hub</td><td>Free proxy; Hub license</td><td>Low to medium</td></tr>
<tr><td>NGINX, F5</td><td><code>limit_req</code> per instance; cluster sync in Plus</td><td>No</td><td>Free OSS; Plus per instance</td><td>Low to medium</td></tr>
<tr><td>Cloudflare API Shield</td><td>Rate limiting rules, sequence mitigation</td><td>No</td><td>Plan plus add-on</td><td>Medium</td></tr>
</table>
<p>Now go down the columns. If you need a full <strong>developer portal</strong>, where outsiders sign up, get keys and read docs, the list shrinks to APIM, Apigee, Kong Konnect/Enterprise, Tyk and Traefik Hub. AWS now offers documentation portals for REST APIs, so check whether they cover your signup process. If you need <strong>gRPC from end to end</strong>, AWS API Gateway is out, and on AWS you'd use an ALB with a gRPC target group behind CloudFront, or a proxy. If <strong>lock-in</strong> worries you, the Gateway API implementations score best, because the configuration is a Kubernetes standard.</p>
<blockquote>⚠️ Production tip: licensing and packaging change often. Kong stopped publishing prebuilt open-source images after 3.9 (newer versions ship as the Enterprise build or through Konnect), Solo.io donated the open-source Gloo Gateway to the CNCF as kgateway, and the community ingress-nginx project was retired in 2026. Check the current edition matrix before you standardize on any "free" tier.</blockquote>
<p>A table compares products, but it doesn't know your situation. That takes questions.</p>`,
          `<p>לפניך שתי טבלאות, ואף אחד לא זוכר אותן בעל פה. השתמש בהן כמו במפה: החלט מה אתה חייב, ורד לאורך העמודה הזאת. הראשונה עוסקת באיפה כל מוצר רץ, באילו פרוטוקולים הוא מדבר ואיך הוא בודק זהות. אם השירותים שלך עובדים עם gRPC, התחל מהעמודה השלישית:</p>
<table>
<tr><th>מוצר</th><th>פריסה</th><th>פרוטוקולים</th><th>Auth</th></tr>
<tr><td>AWS API Gateway</td><td>מנוהל, אזורי</td><td>בלי gRPC. ל-WebSocket יש API נפרד. ל-GraphQL רק pass-through</td><td>IAM, Cognito, JWT, Lambda authorizer</td></tr>
<tr><td>Azure API Management</td><td>מנוהל. יש tiers של Consumption, Developer, Basic, Standard, Premium וגרסאות v2. ה-self-hosted gateway זמין ב-Developer וב-Premium</td><td>gRPC רק ב-self-hosted gateway. יש תמיכה ב-WebSocket. ל-GraphQL יש מצב סינתטי או pass-through</td><td>Entra ID, אימות JWT עם <code>validate-jwt</code>, client certificates, subscription keys</td></tr>
<tr><td>Google Cloud API Gateway</td><td>מנוהל, מבוסס Envoy (ESPv2), עם spec של OpenAPI 2.0 או 3.x</td><td>יש gRPC, אבל אין WebSocket ואין GraphQL</td><td>API keys, Google ID tokens, JWT</td></tr>
<tr><td>Apigee X או hybrid</td><td>מנוהל על ידי Google (X), או runtime על ה-Kubernetes שלך (hybrid)</td><td>gRPC רק ב-pass-through, יש WebSocket, ול-GraphQL יש policy</td><td>OAuth 2.0 server, API keys, JWT, SAML</td></tr>
<tr><td>Kong (OSS, Enterprise, Konnect)</td><td>self-hosted, או control plane של Konnect כ-SaaS עם data planes שלך</td><td>יש gRPC ו-WebSocket, ו-GraphQL דרך plugins</td><td>JWT, OIDC (ב-Enterprise), key-auth, mTLS, OPA</td></tr>
<tr><td>Tyk</td><td>gateway בקוד פתוח, Self-Managed, Cloud</td><td>יש gRPC ו-WebSocket, ו-GraphQL מובנה כולל federation</td><td>JWT, OIDC, HMAC, mTLS, מפתחות</td></tr>
<tr><td>KrakenD</td><td>self-hosted, בלי state, קובץ JSON אחד</td><td>gRPC ב-Enterprise, יש WebSocket, ו-GraphQL מומר ל-REST</td><td>אימות JWT, API keys</td></tr>
<tr><td>Envoy Gateway, kgateway, Emissary</td><td>self-hosted על Kubernetes, בנוי על Gateway API</td><td>יש gRPC ו-WebSocket. ל-GraphQL רק pass-through</td><td>JWT, OIDC, ext_authz, mTLS, API keys</td></tr>
<tr><td>Traefik (Proxy ו-Hub)</td><td>self-hosted. Hub מוסיף API management</td><td>יש gRPC ו-WebSocket. ל-GraphQL רק pass-through</td><td>ForwardAuth. JWT ו-OIDC ב-Hub</td></tr>
<tr><td>NGINX ו-F5</td><td>self-hosted: NGINX OSS, NGINX Plus, NGINX Gateway Fabric</td><td>יש gRPC ו-WebSocket. ל-GraphQL רק pass-through</td><td>JWT ו-OIDC ב-Plus. ב-OSS יש <code>auth_request</code></td></tr>
<tr><td>Cloudflare API Shield</td><td>SaaS ב-edge של Cloudflare, מול כל origin</td><td>gRPC ו-WebSocket עוברים דרכו, ושאילתות GraphQL מקבלות הגנה</td><td>mTLS, אימות JWT</td></tr>
</table>
<p>השנייה עוסקת במגבלות, ב-developer portal, בכסף וב-lock-in, כלומר כמה קשה לעזוב. כאן רוב הצוותים צריכים להתחיל מהעמודה של ה-portal:</p>
<table>
<tr><th>מוצר</th><th>Rate limiting</th><th>Dev portal</th><th>צורת תמחור</th><th>Lock-in</th></tr>
<tr><td>AWS API Gateway</td><td>throttles, ו-usage plans ב-REST</td><td>portals של תיעוד (ל-REST)</td><td>לפי בקשה</td><td>גבוה (VTL, authorizers, IAM)</td></tr>
<tr><td>Azure API Management</td><td>policies לפי מפתח, לפי subscription או לפי כל דבר</td><td>כן, מובנה</td><td>לפי יחידה לשעה. ב-Consumption לפי קריאה</td><td>גבוה (policy XML)</td></tr>
<tr><td>Google Cloud API Gateway</td><td>quotas לכל מפתח</td><td>אין</td><td>למיליון קריאות, עם מכסה חינמית</td><td>בינוני</td></tr>
<tr><td>Apigee X או hybrid</td><td>spike arrest ו-quotas</td><td>כן (משולב או Drupal)</td><td>מנוי, או pay-as-you-go לפי environment וקריאות</td><td>גבוה</td></tr>
<tr><td>Kong</td><td>מקומי, cluster או Redis</td><td>ב-Konnect וב-Enterprise</td><td>ליבה חינמית, רישיון לפי service או data plane</td><td>בינוני (plugins, CRDs)</td></tr>
<tr><td>Tyk</td><td>לכל מפתח, מבוזר</td><td>במהדורות בתשלום</td><td>ה-gateway חינמי, רישיון ל-dashboard ול-portal</td><td>בינוני</td></tr>
<tr><td>KrakenD</td><td>לכל endpoint ולכל client</td><td>אין</td><td>CE חינמי, רישיון ל-Enterprise</td><td>נמוך</td></tr>
<tr><td>Envoy Gateway, kgateway, Emissary</td><td>מקומי וגלובלי (rate limit service)</td><td>אין</td><td>חינם, תמיכת vendor אופציונלית</td><td>נמוך (Gateway API)</td></tr>
<tr><td>Traefik</td><td>middleware, ומבוזר ב-Hub</td><td>ב-Hub</td><td>ה-proxy חינמי, רישיון ל-Hub</td><td>נמוך עד בינוני</td></tr>
<tr><td>NGINX ו-F5</td><td><code>limit_req</code> לכל instance, וסנכרון cluster ב-Plus</td><td>אין</td><td>OSS חינמי, Plus לפי instance</td><td>נמוך עד בינוני</td></tr>
<tr><td>Cloudflare API Shield</td><td>חוקי rate limiting, sequence mitigation</td><td>אין</td><td>מנוי ותוספת</td><td>בינוני</td></tr>
</table>
<p>עכשיו רד לאורך העמודות. אם אתה צריך <strong>developer portal</strong> מלא, שבו אנשים מבחוץ נרשמים, מקבלים מפתחות וקוראים תיעוד, הרשימה מצטמצמת ל-APIM, Apigee, Kong Konnect או Enterprise, Tyk ו-Traefik Hub. AWS מציעים היום portals של תיעוד ל-REST APIs, אז בדוק אם הם מכסים את תהליך ההרשמה שלך. אם אתה צריך <strong>gRPC מקצה לקצה</strong>, AWS API Gateway יורד מהרשימה, וב-AWS תשתמש ב-ALB עם gRPC target group מאחורי CloudFront, או ב-proxy. אם <strong>lock-in</strong> מטריד אותך, המימושים של Gateway API מקבלים את הציון הכי טוב, כי הקונפיגורציה היא סטנדרט של Kubernetes.</p>
<blockquote>⚠️ טיפ לפרודקשן: רישוי ואריזה משתנים הרבה. Kong הפסיקו לפרסם images מוכנים של הקוד הפתוח אחרי 3.9 (גרסאות חדשות יוצאות כ-build של Enterprise או דרך Konnect), Solo.io תרמו את Gloo Gateway הפתוח ל-CNCF תחת השם kgateway, והפרויקט הקהילתי ingress-nginx פרש ב-2026. תבדוק את טבלת המהדורות העדכנית לפני שאתה מתקנן על tier "חינמי".</blockquote>
<p>טבלה משווה מוצרים, אבל היא לא מכירה את המצב שלך. בשביל זה צריך שאלות.</p>`
        )
      },
      {
        h: T("Six questions that make the choice", "שש שאלות שעושות את הבחירה"),
        body: T(
          `<p>Ask them in this order. The first two usually remove most of the list:</p>
<ol>
<li><strong>Where do the backends live?</strong> If it's mostly Lambda and AWS services, take AWS API Gateway, and try the HTTP API first. If it's mostly Kubernetes, take a Gateway API implementation: Envoy Gateway, Istio if you already run it, Cilium if it's your CNI, or your cloud's own controller. With many clouds and on-prem, take Kong, Tyk or Apigee hybrid, with a data plane next to each backend.</li>
<li><strong>Who uses the API?</strong> For internal applications and your own frontends, a proxy is enough. External developers and partners sign up, get keys and read docs, so they need API management (APIM, Apigee, Konnect, Tyk). Otherwise you'll build a portal yourself.</li>
<li><strong>How much traffic, and how steady?</strong> Below roughly 100 million requests a month, paying per request is cheap, and having nothing to operate wins. With billions a month and steady traffic, your own proxies are usually cheaper by an order of magnitude.</li>
<li><strong>Which protocols?</strong> gRPC, long WebSocket connections, LLM tokens streamed with SSE, or requests longer than 30 s rule out some managed options. Check the timeouts and the streaming support before anything else.</li>
<li><strong>Which policies?</strong> Every product validates a JWT and applies simple rate limits. Quotas per tenant with billing, issuing OAuth tokens, transforming requests and cost limits for GraphQL make the list shorter.</li>
<li><strong>Who will be on call for it?</strong> When you host it yourself, the gateway becomes your most critical service. If no team can own it 24/7, buy a managed one.</li>
</ol>
<p>The same questions as a drawing. Follow the first "yes" that fits you:</p>
<pre>                       Lambda / AWS-only? ──yes──▶ HTTP API (REST if usage plans, WAF, cache, private)
                              │ no
     external dev portal, monetization? ──yes──▶ Azure APIM / Apigee / Kong Konnect / Tyk
                              │ no
                   runs on Kubernetes? ──yes──▶ Gateway API + Envoy Gateway / Istio / Cilium / cloud controller
                              │ no
          VMs, many clouds, simple config? ──▶ Kong / KrakenD / Traefik / NGINX (+ Cloudflare API Shield in front)</pre>
<p>Back in our meeting, everybody was right about a different line of this drawing. The Lambda person is on the first, the Kong person on the last, and the Envoy person on the third.</p>
<blockquote>💡 Real world: most mature setups use two layers. A CDN or edge security layer (CloudFront + WAF, Cloudflare with API Shield) absorbs DDoS, bots and schema violations; a gateway close to the services does auth, routing and per-tenant quotas. Do not ask one product to be good at both.</blockquote>
<p>The manager's question is still open. What does it cost when traffic grows?</p>`,
          `<p>שאל אותן בסדר הזה. שתי הראשונות מורידות בדרך כלל את רוב הרשימה:</p>
<ol>
<li><strong>איפה ה-backends יושבים?</strong> אם זה בעיקר Lambda ושירותי AWS, קח AWS API Gateway, ונסה קודם את HTTP API. אם זה בעיקר Kubernetes, קח מימוש של Gateway API: Envoy Gateway, Istio אם הוא כבר רץ אצלך, Cilium אם הוא ה-CNI שלך, או ה-controller של הענן. עם כמה עננים ו-on-prem, קח Kong, Tyk או Apigee hybrid, עם data plane ליד כל backend.</li>
<li><strong>מי משתמש ב-API?</strong> לאפליקציות פנימיות ול-frontends שלך מספיק proxy. מפתחים חיצוניים ושותפים נרשמים, מקבלים מפתחות וקוראים תיעוד, ולכן הם צריכים API management (APIM, Apigee, Konnect, Tyk). אחרת תבנה portal בעצמך.</li>
<li><strong>כמה תעבורה, וכמה היא יציבה?</strong> מתחת לבערך 100 מיליון בקשות בחודש, תשלום לפי בקשה הוא זול, והיתרון הוא שאין מה לתפעל. עם מיליארדים בחודש ותעבורה יציבה, proxies משלך זולים בדרך כלל בסדר גודל.</li>
<li><strong>אילו פרוטוקולים?</strong> gRPC, חיבורי WebSocket ארוכים, tokens של LLM שמוזרמים ב-SSE, או בקשות שנמשכות מעל 30 שניות פוסלים חלק מהאפשרויות המנוהלות. בדוק את ה-timeouts ואת התמיכה ב-streaming לפני כל דבר אחר.</li>
<li><strong>אילו policies?</strong> כל מוצר מאמת JWT ומפעיל rate limits פשוטים. Quotas לכל tenant עם חיוב, הנפקת OAuth tokens, טרנספורמציה של בקשות ומגבלות עלות ל-GraphQL מקצרים את הרשימה.</li>
<li><strong>מי יהיה on-call עליו?</strong> כשמריצים אותו בעצמך, ה-gateway הופך לשירות הכי קריטי שלך. אם אין צוות שיכול להחזיק אותו 24/7, קנה מנוהל.</li>
</ol>
<p>אותן שאלות כציור. עקוב אחרי ה-"yes" הראשון שמתאים לך:</p>
<pre>                       Lambda / AWS-only? ──yes──▶ HTTP API (REST if usage plans, WAF, cache, private)
                              │ no
     external dev portal, monetization? ──yes──▶ Azure APIM / Apigee / Kong Konnect / Tyk
                              │ no
                   runs on Kubernetes? ──yes──▶ Gateway API + Envoy Gateway / Istio / Cilium / cloud controller
                              │ no
          VMs, many clouds, simple config? ──▶ Kong / KrakenD / Traefik / NGINX (+ Cloudflare API Shield in front)</pre>
<p>בחזרה לישיבה שלנו, כל אחד צדק לגבי שורה אחרת בציור. זה עם ה-Lambda נמצא בראשונה, זה עם Kong באחרונה, וזה עם Envoy בשלישית.</p>
<blockquote>💡 מהשטח: רוב המערכות הבוגרות משתמשות בשתי שכבות. CDN או שכבת אבטחה ב-edge (CloudFront עם WAF, או Cloudflare עם API Shield) סופגים DDoS, בוטים והפרות schema, ו-gateway קרוב לשירותים עושה auth, routing ו-quotas לכל tenant. אל תבקש ממוצר אחד להיות טוב בשניהם.</blockquote>
<p>השאלה של המנהל עדיין פתוחה. כמה זה עולה כשהתעבורה גדלה?</p>`
        )
      },
      {
        h: T("The bill at two sizes, and moving without a big bang", "החשבון בשני גדלים, ומעבר בלי מהלך אחד גדול"),
        body: T(
          `<p>Let's take one API at two sizes, with us-east-1 list prices (check the pricing page). Data transfer and Lambda are left out because they're the same in all the designs. Compare how each column changes from the first row to the second:</p>
<table>
<tr><th>Monthly requests</th><th>REST API</th><th>HTTP API</th><th>Self-hosted: 3 x Envoy Gateway Pods + NLB</th></tr>
<tr><td>300 million (about 115 RPS avg)</td><td>300 x $3.50 = <strong>$1,050</strong></td><td>300 x $1.00 = <strong>$300</strong></td><td>3 nodes ~ $160 + NLB ~ $25 = <strong>~$185</strong> + engineer time</td></tr>
<tr><td>3 billion (about 1,150 RPS avg)</td><td>333M x 3.50 + 667M x 2.80 + 2,000M x 2.38 = <strong>~$7,790</strong></td><td>300M x 1.00 + 2,700M x 0.90 = <strong>~$2,730</strong></td><td>same 3 to 4 nodes = <strong>~$250</strong> + engineer time</td></tr>
</table>
<p>The traffic grew by ten. The two per-request columns grew by seven to nine times, and the last one hardly moved. Pricing per request is <strong>linear</strong>. A fleet of proxies grows in <strong>steps</strong>, because one Envoy Pod on 1 vCPU handles thousands of simple requests per second.</p>
<p>But look at the words "engineer time". At 300 million requests, the HTTP API costs less than one day of an engineer per month, so buy it. At 3 billion the gap is $2,500 to $7,500 a month. That pays for part of a platform engineer, and it makes sense only if you already run Kubernetes and have an on-call rotation for it.</p>
<p>So you can start managed and move later. The way to move, between gateways or from a monolith to services, is the <strong>strangler fig</strong>: put the new gateway in front of everything, send 100% to the old path, and then move one route at a time. In this <code>HTTPRoute</code>, look at the two weights:</p>
<pre>apiVersion: gateway.networking.k8s.io/v1
kind: HTTPRoute
metadata: { name: orders, namespace: shop }
spec:
  parentRefs: [{ name: public, namespace: edge }]
  rules:
  - matches: [{ path: { type: PathPrefix, value: /api/orders } }]
    backendRefs:
    - { name: orders-new, port: 8080, weight: 10 }     # new service, 10% canary
    - { name: legacy-proxy, port: 80, weight: 90 }      # ExternalName / Service to the old gateway or monolith
  - backendRefs: [{ name: legacy-proxy, port: 80 }]     # everything else still goes to the old world</pre>
<p>10% of <code>/api/orders</code> goes to the new service, 90% stays with the old one, and the last rule sends everything else to the old world. To move forward you change two numbers, and to go back you change them again.</p>
<p>The whole migration has four steps:</p>
<ol>
<li>Mirror (shadow) traffic to the new path first, if the gateway supports it.</li>
<li>Move routes by weight, and watch the error rate and p99 of each one.</li>
<li>Move authentication last, once both paths accept the same tokens.</li>
<li>Change the DNS to the new gateway only when it already carries all the routes, and keep the old one warm for a week.</li>
</ol>
<blockquote>⚠️ Production tip: keep the same external error shapes (status codes, JSON error body, rate-limit headers such as <code>Retry-After</code>) across the migration. Clients and SDKs parse them, and a silent change from 429 to 503 for throttling breaks retry logic everywhere.</blockquote>
<p>Whatever you choose, the first incident will probably come from a limit that nobody looked up.</p>`,
          `<p>ניקח API אחד בשני גדלים, לפי מחירון us-east-1 (בדוק בדף התמחור). תעבורת data ו-Lambda לא כלולים, כי הם זהים בכל התכנונים. השווה איך כל עמודה משתנה מהשורה הראשונה לשנייה:</p>
<table>
<tr><th>בקשות בחודש</th><th>REST API</th><th>HTTP API</th><th>self-hosted: שלושה Pods של Envoy Gateway ו-NLB</th></tr>
<tr><td>300 מיליון (בערך 115 RPS בממוצע)</td><td><code>300 x $3.50 = $1,050</code></td><td><code>300 x $1.00 = $300</code></td><td><code>3 nodes ~$160 + NLB ~$25 = ~$185</code>, ועוד זמן מהנדס</td></tr>
<tr><td>3 מיליארד (בערך 1,150 RPS בממוצע)</td><td><code>333M x 3.50 + 667M x 2.80 + 2,000M x 2.38 = ~$7,790</code></td><td><code>300M x 1.00 + 2,700M x 0.90 = ~$2,730</code></td><td>אותם 3 עד 4 nodes, בערך <strong>$250</strong>, ועוד זמן מהנדס</td></tr>
</table>
<p>התעבורה גדלה פי עשרה. שתי העמודות של תשלום לפי בקשה גדלו פי שבעה עד תשעה, והאחרונה כמעט לא זזה. תמחור לפי בקשה הוא <strong>ליניארי</strong>. צי של proxies גדל ב<strong>מדרגות</strong>, כי Pod אחד של Envoy על vCPU אחד מטפל באלפי בקשות פשוטות בשנייה.</p>
<p>אבל שים לב למילים "זמן מהנדס". ב-300 מיליון בקשות, HTTP API עולה פחות מיום עבודה אחד של מהנדס בחודש, אז קנה אותו. ב-3 מיליארד הפער הוא בין $2,500 ל-$7,500 בחודש. זה מממן חלק ממהנדס פלטפורמה, וזה הגיוני רק אם כבר יש לך Kubernetes ותורנות on-call עליו.</p>
<p>אז אפשר להתחיל עם מנוהל ולעבור אחר כך. הדרך לעבור, בין gateways או מ-monolith לשירותים, היא <strong>strangler fig</strong>: שמים את ה-gateway החדש לפני הכול, שולחים 100% לנתיב הישן, ואז מעבירים route אחד בכל פעם. ב-<code>HTTPRoute</code> הזה, הסתכל על שני המשקלים:</p>
<pre>apiVersion: gateway.networking.k8s.io/v1
kind: HTTPRoute
metadata: { name: orders, namespace: shop }
spec:
  parentRefs: [{ name: public, namespace: edge }]
  rules:
  - matches: [{ path: { type: PathPrefix, value: /api/orders } }]
    backendRefs:
    - { name: orders-new, port: 8080, weight: 10 }     # new service, 10% canary
    - { name: legacy-proxy, port: 80, weight: 90 }      # ExternalName / Service to the old gateway or monolith
  - backendRefs: [{ name: legacy-proxy, port: 80 }]     # everything else still goes to the old world</pre>
<p>10% מ-<code>/api/orders</code> הולכים לשירות החדש, 90% נשארים עם הישן, והכלל האחרון שולח את כל השאר לעולם הישן. כדי להתקדם משנים שני מספרים, וכדי לחזור משנים אותם שוב.</p>
<p>בכל ההגירה יש ארבעה שלבים:</p>
<ol>
<li>קודם לשכפל תעבורה (mirror או shadow) לנתיב החדש, אם ה-gateway תומך בזה.</li>
<li>להעביר routes לפי משקל, ולעקוב אחרי שיעור השגיאות ואחרי p99 של כל אחד.</li>
<li>להעביר את האימות אחרון, אחרי ששני הנתיבים מקבלים את אותם tokens.</li>
<li>לשנות את ה-DNS ל-gateway החדש רק כשהוא כבר נושא את כל ה-routes, ולהשאיר את הישן חם לעוד שבוע.</li>
</ol>
<blockquote>⚠️ טיפ לפרודקשן: תשמור על אותה צורה של שגיאות כלפי חוץ לאורך כל ההגירה: קודי סטטוס, גוף שגיאה ב-JSON, ו-headers של rate limit כמו <code>Retry-After</code>. לקוחות ו-SDKs מפרסרים אותם, ושינוי שקט מ-429 ל-503 על throttling שובר לוגיקת retry בכל מקום.</blockquote>
<p>במה שלא תבחר, התקלה הראשונה תגיע כנראה ממגבלה שאף אחד לא בדק.</p>`
        )
      },
      {
        h: T("The limits you meet in production", "המגבלות שפוגשים בפרודקשן"),
        body: T(
          `<p>A report takes 35 seconds. It works on your machine, and in production the customer gets a 504. There are several timeouts on the way, and <strong>the shortest one wins</strong>. Try to find it before you look at the second line:</p>
<pre>client 60s  ▶  CloudFront 30s  ▶  API GW 29s  ▶  ALB idle 60s  ▶  app 120s
                                   ▲ the real limit: 504 "Endpoint request timed out"</pre>
<p>API Gateway gives up after 29 seconds, while the application is allowed 120 and keeps working for nobody. The rule is that the timeout of each outer hop must be <em>longer</em> than the one inside it. And when the client gives up, the backend should stop as well, which you do by passing a deadline in a header.</p>
<p>Raising timeouts isn't the best fix here. A long job doesn't belong inside a request. Return <code>202 Accepted</code> with a job ID and let the client ask again, or push the result with a WebSocket or a webhook.</p>
<p><strong>Payload size</strong> is the next one. AWS API Gateway takes 10 MB, or 6 MB in front of a synchronous Lambda. Proxies that you host have their own defaults, and in NGINX <code>client_max_body_size</code> is 1 MB. Know your number before a customer uploads a 12 MB PDF.</p>
<p><strong>Cold starts</strong> appear when Lambda is behind the gateway. The gateway adds 10 to 30 ms, and a cold Java or .NET function can add 1 to 3 s. With a budget of 29 s that's rarely a timeout, but it hurts your p99. Use provisioned concurrency or SnapStart on the routes where latency matters.</p>
<p>The last one grows slowly. After a year you have 300 routes, each with its own copy of auth, CORS, timeout and rate limit, and nobody knows which are different on purpose. This is <strong>config sprawl</strong>. Put the defaults on the <code>Gateway</code> or in attached policies (in Envoy Gateway, a <code>SecurityPolicy</code> and a <code>BackendTrafficPolicy</code> that target the Gateway) and keep the routes small. Check the configuration in CI, with <code>deck gateway validate</code> for Kong, <code>krakend check</code> or <code>egctl</code>.</p>
<p>So what do you say in the meeting? Not a product name. Say where the backends live, who the customers are, how much traffic there is and who's on call, and the short list follows. If you stay on Kubernetes, write the routes in Gateway API, so that a wrong choice today costs one line and not a quarter.</p>
<p>Next, see how <a href="#/lesson/k8s-ingress-certs-dns">Ingress and Gateway API work with certificates and DNS</a>, or what sits in front of the gateway in <a href="#/lesson/cloudflare-front-door">Cloudflare as the front door</a>.</p>`,
          `<p>דוח לוקח 35 שניות. אצלך במחשב הוא עובד, ובפרודקשן הלקוח מקבל 504. בדרך יש כמה timeouts, ו<strong>הקצר מנצח</strong>. נסה למצוא אותו לפני שאתה מסתכל על השורה השנייה:</p>
<pre>client 60s  ▶  CloudFront 30s  ▶  API GW 29s  ▶  ALB idle 60s  ▶  app 120s
                                   ▲ the real limit: 504 "Endpoint request timed out"</pre>
<p>API Gateway מוותר אחרי 29 שניות, ואילו לאפליקציה מותר 120, והיא ממשיכה לעבוד בשביל אף אחד. הכלל הוא שה-timeout של כל hop חיצוני צריך להיות <em>ארוך</em> יותר מזה שבתוכו. וכשהלקוח מוותר, גם ה-backend צריך לעצור, ואת זה עושים ע"י העברת deadline ב-header.</p>
<p>להאריך timeouts זה לא התיקון הטוב כאן. עבודה ארוכה לא שייכת לתוך בקשה. החזר <code>202 Accepted</code> עם מזהה job ותן ללקוח לשאול שוב, או דחוף את התוצאה עם WebSocket או webhook.</p>
<p><strong>גודל הבקשה</strong> הוא הבא בתור. AWS API Gateway מקבל 10 MB, או 6 MB לפני Lambda סינכרוני. ל-proxies שמריצים בעצמך יש ברירות מחדל משלהם, וב-NGINX הערך של <code>client_max_body_size</code> הוא 1 MB. דע מה המספר שלך לפני שלקוח מעלה PDF של 12 MB.</p>
<p><strong>Cold starts</strong> מופיעים כש-Lambda נמצא מאחורי ה-gateway. ה-gateway מוסיף בין 10 ל-30 ms, ופונקציה קרה ב-Java או ב-.NET יכולה להוסיף בין שנייה ל-3 שניות. עם תקציב של 29 שניות זה כמעט אף פעם לא timeout, אבל זה פוגע ב-p99. השתמש ב-provisioned concurrency או ב-SnapStart על ה-routes שבהם ה-latency חשוב.</p>
<p>האחרון גדל לאט. אחרי שנה יש לך 300 routes, לכל אחד עותק משלו של auth, CORS, timeout ו-rate limit, ואף אחד לא יודע מה שונה בכוונה. לזה קוראים <strong>config sprawl</strong>. שים את ברירות המחדל על ה-<code>Gateway</code> או ב-policies מצורפים (ב-Envoy Gateway אלה <code>SecurityPolicy</code> ו-<code>BackendTrafficPolicy</code> שמכוונים ל-Gateway) ושמור על routes קטנים. בדוק את הקונפיגורציה ב-CI, עם <code>deck gateway validate</code> ל-Kong, עם <code>krakend check</code> או עם <code>egctl</code>.</p>
<p>אז מה אתה אומר בישיבה? לא שם של מוצר. אמור איפה ה-backends יושבים, מי הלקוחות, כמה תעבורה יש ומי on-call, והרשימה הקצרה תצא מזה. אם אתה נשאר על Kubernetes, כתוב את ה-routes ב-Gateway API, כדי שבחירה לא נכונה היום תעלה שורה אחת ולא רבעון.</p>
<p>להמשך, ראה איך <a href="#/lesson/k8s-ingress-certs-dns">Ingress ו-Gateway API עובדים עם תעודות ו-DNS</a>, או מה עומד לפני ה-gateway בשיעור <a href="#/lesson/cloudflare-front-door">Cloudflare בתור הדלת הראשית</a>.</p>`
        )
      }
    ],
    diagram: "            ┌──────────── edge security (CDN / WAF / Cloudflare API Shield) ────────────┐\nclients ───▶│  DDoS, bots, schema validation, mTLS for partners                         │\n            └───────────────────────────────┬───────────────────────────────────────────┘\n                                            ▼\n   managed (per request)        API management (portal, keys, billing)      self-hosted (your compute)\n   AWS API Gateway  ─┐          Azure APIM / Apigee / Kong Konnect / Tyk ─┐  Envoy Gateway / Kong / Traefik ─┐\n   Google API GW    ─┤                                                    │  KrakenD / NGINX GW Fabric       │\n                     ▼                                                    ▼                                  ▼\n              Lambda / AWS svc                                 VMs, many clouds, k8s      Kubernetes: GatewayClass ▶ Gateway ▶ HTTPRoute\n                                                                                                     (portable config)",
    handsOn: [
      { cmd: "aws apigatewayv2 get-apis --query 'Items[].{name:Name,proto:ProtocolType,id:ApiId}' && aws apigateway get-rest-apis --query 'items[].{name:name,type:endpointConfiguration.types[0]}'", what: T("List every HTTP, WebSocket and REST API in a region, and which REST APIs are EDGE, REGIONAL or PRIVATE. Many accounts have forgotten REST APIs that could be cheaper HTTP APIs.", "לראות את כל ה-APIs מסוג HTTP, WebSocket ו-REST באזור, ואילו REST APIs הם EDGE, REGIONAL או PRIVATE. בהרבה accounts יש REST APIs נשכחים שיכלו להיות HTTP APIs זולים יותר.") },
      { cmd: "kubectl get gatewayclass,gateway -A && kubectl get crd | grep gateway.networking.k8s.io", what: T("See which Gateway API implementations are installed, which Gateways exist and which CRD versions (Standard or Experimental channel) the cluster has.", "לראות אילו מימושים של Gateway API מותקנים, אילו Gateways קיימים, ואילו גרסאות CRD (Standard או Experimental channel) יש ב-cluster.") },
      { cmd: "curl -s -o /dev/null -w '%{http_code} %{time_total}s\\n' -X POST --data-binary @big-11mb.bin https://api.example.com/upload", what: T("Probe the real payload limit of your chain: expect 413 from the gateway, not a 502 from somewhere deeper.", "לבדוק את מגבלת ה-payload האמיתית של השרשרת: מצפים ל-413 מה-gateway, לא ל-502 ממקום עמוק יותר.") },
      { cmd: "for t in 25 28 31 35; do curl -s -o /dev/null -w \"sleep=$t -> %{http_code} after %{time_total}s\\n\" \"https://api.example.com/debug/sleep?s=$t\"; done", what: T("Find which hop's timeout actually fires (needs a test endpoint that sleeps). The first failing value and its status code tell you which layer cut the request.", "למצוא איזה timeout של איזה hop באמת נורה (צריך endpoint לבדיקה שישן). הערך הראשון שנכשל וקוד הסטטוס שלו אומרים לך איזו שכבה חתכה את הבקשה.") }
    ],
    mnemonic: T(
      "Four families, six questions, one rule: per-request is linear, proxies are steps; and the shortest timeout in the chain is the real one.",
      "ארבע משפחות, שש שאלות, כלל אחד: לפי בקשה זה ליניארי, proxies זה מדרגות; וה-timeout הקצר בשרשרת הוא האמיתי."
    ),
    pitfalls: [
      T("Choosing AWS REST API for everything because the tutorial did: you pay 3.5 times the HTTP API price for features (usage plans, caching, VTL) you never use.", "לבחור AWS REST API לכל דבר כי ככה היה במדריך: משלמים פי 3.5 ממחיר HTTP API על פיצ'רים (usage plans, caching, VTL) שאף פעם לא משתמשים בהם."),
      T("Outer timeouts shorter than inner ones: the client gets a 504 at 29 s while the backend finishes at 35 s, commits the work, and the client retries it, so you get duplicates.", "timeouts חיצוניים קצרים מהפנימיים: הלקוח מקבל 504 אחרי 29 שניות, ה-backend מסיים אחרי 35 שניות ומבצע commit, והלקוח עושה retry, אז מקבלים כפילויות."),
      T("Business logic in gateway policies (APIM XML, VTL templates, Lua plugins): every product change now waits for the gateway team, and the config cannot move to another product.", "לוגיקה עסקית ב-policies של ה-gateway (XML של APIM, VTL templates, plugins ב-Lua): כל שינוי מוצר מחכה עכשיו לצוות ה-gateway, והקונפיגורציה לא יכולה לעבור למוצר אחר."),
      T("Assuming the free edition has the feature you saw in the demo: OIDC, distributed rate limiting, the developer portal and analytics are often paid features.", "להניח שבמהדורה החינמית יש את הפיצ'ר שראית בדמו: OIDC, rate limiting מבוזר, developer portal ו-analytics הם הרבה פעמים פיצ'רים בתשלום.")
    ],
    interview: [
      {
        q: T("Your team runs 4 billion requests a month through AWS API Gateway REST APIs in front of EKS. Finance asks why the bill is so high. What do you propose?", "הצוות שלך מעביר 4 מיליארד בקשות בחודש דרך AWS API Gateway REST APIs מול EKS. הכספים שואלים למה החשבון כל כך גבוה. מה אתה מציע?"),
        a: T("First check which REST-only features are used (usage plans, WAF, caching, VTL). If none, moving to HTTP APIs cuts request cost by about 65% with little change. Since the backends already run on EKS, the bigger saving is a Gateway API implementation (Envoy Gateway or the AWS controller) behind an NLB or ALB, with CloudFront + WAF in front: request fees drop from roughly $10k to a few hundred dollars of compute. Migrate route by route with weighted HTTPRoutes, keep error shapes identical, and make sure a team owns the gateway on call before switching.", "קודם בודקים אילו פיצ'רים שיש רק ב-REST בשימוש (usage plans, WAF, caching, VTL). אם אף אחד, מעבר ל-HTTP APIs מוריד כ-65% מעלות הבקשות עם מעט שינויים. כיוון שה-backends כבר רצים על EKS, החיסכון הגדול הוא מימוש של Gateway API (Envoy Gateway או ה-controller של AWS) מאחורי NLB או ALB, עם CloudFront ו-WAF מלפנים: דמי הבקשות יורדים מבערך $10k לכמה מאות דולרים של compute. מעבירים route אחרי route עם HTTPRoutes משוקללים, שומרים על צורת שגיאות זהה, ומוודאים שיש צוות שמחזיק את ה-gateway ב-on-call לפני המעבר.")
      },
      {
        q: T("What does Kubernetes Gateway API give you that a product choice does not?", "מה Kubernetes Gateway API נותן לך שבחירת מוצר לא נותנת?"),
        a: T("A portable, role-split config contract: platform teams own GatewayClass and Gateway (listeners, TLS, which namespaces may attach), app teams own HTTPRoute/GRPCRoute in their namespace. Core routing (matches, weights, header modifiers, redirects, timeouts) is the same across implementations, so swapping Envoy Gateway for Istio or a cloud controller is mostly a gatewayClassName change. Conformance reports tell you which features each implementation passes. The lock-in comes back only through implementation-specific policies and filters.", "חוזה קונפיגורציה נייד שמחולק לפי תפקידים: צוותי פלטפורמה מחזיקים את GatewayClass ואת Gateway (listeners, TLS, אילו namespaces יכולים להתחבר), וצוותי אפליקציה מחזיקים HTTPRoute או GRPCRoute ב-namespace שלהם. ה-routing הבסיסי (matches, משקלים, שינוי headers, redirects, timeouts) זהה בין מימושים, כך שהחלפה של Envoy Gateway ב-Istio או ב-controller של ענן היא בעיקר שינוי של gatewayClassName. דוחות conformance אומרים לך אילו פיצ'רים כל מימוש עובר. ה-lock-in חוזר רק דרך policies ו-filters שייחודיים למימוש.")
      },
      {
        q: T("A partner needs self-service signup, API keys, quotas per plan and interactive docs. Which products fit, and why not just Envoy?", "שותף צריך הרשמה עצמית, API keys, quotas לפי תוכנית ותיעוד אינטראקטיבי. אילו מוצרים מתאימים, ולמה לא פשוט Envoy?"),
        a: T("That is API management: Azure APIM (portal built in on most tiers), Apigee, Kong Konnect or Enterprise, Tyk, Traefik Hub, or AWS REST API usage plans plus its documentation portals, with any missing signup flow built by you. Envoy is an excellent data plane but has no notion of developers, plans, subscriptions or a portal; you would build a product around it. A common hybrid is an APIM-style control plane for external partners and a Gateway API implementation for internal and first-party traffic.", "זה API management: Azure APIM (portal מובנה ברוב ה-tiers), Apigee, Kong Konnect או Enterprise, Tyk, Traefik Hub, או usage plans של AWS REST API עם portals התיעוד שלו, כשאת מה שחסר בתהליך ההרשמה בונים לבד. Envoy הוא data plane מצוין, אבל אין לו מושג של מפתחים, תוכניות, subscriptions או portal. היית בונה מוצר שלם סביבו. היברידי נפוץ הוא control plane בסגנון APIM לשותפים חיצוניים, ומימוש של Gateway API לתעבורה פנימית ולאפליקציות שלך.")
      }
    ],
    quiz: [
      {
        q: T("You need JWT-protected routes to Lambda, nothing else, at 50 million requests a month. Which AWS option fits best?", "צריך routes מוגנים ב-JWT ל-Lambda, בלי שום דבר נוסף, ב-50 מיליון בקשות בחודש. איזו אפשרות של AWS הכי מתאימה?"),
        options: [T("REST API with a Cognito authorizer", "REST API עם Cognito authorizer"), T("HTTP API with the native JWT authorizer", "HTTP API עם ה-JWT authorizer המובנה"), T("WebSocket API", "WebSocket API"), T("A self-hosted Kong cluster on EC2", "cluster של Kong על EC2 שמריצים לבד")],
        answer: 1,
        explain: T("HTTP API has a built-in JWT authorizer, costs about $1 per million versus $3.50 for REST, and has lower latency. At 50M a month that is $50 a month with zero ops; self-hosting makes no sense at this volume.", "ל-HTTP API יש JWT authorizer מובנה, הוא עולה בערך $1 למיליון לעומת $3.50 ב-REST, וה-latency שלו נמוך יותר. ב-50 מיליון בחודש זה $50 בחודש בלי תפעול; self-hosting לא הגיוני בנפח הזה.")
      },
      {
        q: T("A report endpoint takes 40 s. The chain is CloudFront (30 s) to API Gateway REST (29 s) to ALB (60 s idle) to the app. What does the client see?", "endpoint של דוח לוקח 40 שניות. השרשרת היא CloudFront (30 שניות), אחריו API Gateway REST (29 שניות), אחריו ALB (60 שניות idle) ואז האפליקציה. מה הלקוח רואה?"),
        options: [T("A 200 after 40 s", "200 אחרי 40 שניות"), T("A 504 from the ALB after 60 s", "504 מה-ALB אחרי 60 שניות"), T("A 504 from API Gateway after about 29 s, while the backend keeps running", "504 מ-API Gateway אחרי כ-29 שניות, בזמן שה-backend ממשיך לרוץ"), T("A 413 Payload Too Large", "413 Payload Too Large")],
        answer: 2,
        explain: T("The shortest timeout in the chain fires first: API Gateway's 29 s integration timeout. The backend does not know and finishes anyway. Fix the design (async job + 202), or raise the REST timeout by quota on a Regional API and raise CloudFront's origin timeout above it.", "ה-timeout הקצר בשרשרת נורה ראשון: ה-integration timeout של 29 שניות ב-API Gateway. ה-backend לא יודע ומסיים בכל מקרה. מתקנים את התכנון (job אסינכרוני עם 202), או מעלים את ה-timeout של REST בבקשת quota על API מסוג Regional, ומעלים את ה-origin timeout של CloudFront מעליו.")
      },
      {
        q: T("Which statement about Kubernetes Gateway API is correct?", "איזו טענה על Kubernetes Gateway API נכונה?"),
        options: [T("It is a product made by the Kubernetes project that replaces Envoy", "זה מוצר של פרויקט Kubernetes שמחליף את Envoy"), T("It is still alpha and should not be used in production", "הוא עדיין alpha ואסור להשתמש בו ב-production"), T("It only supports HTTP, not gRPC or TLS passthrough", "הוא תומך רק ב-HTTP, לא ב-gRPC ולא ב-TLS passthrough"), T("It is a standard set of CRDs (GatewayClass, Gateway, routes) that many implementations support, with core resources GA since v1.0", "זה סט סטנדרטי של CRDs (GatewayClass, Gateway, routes) שהרבה מימושים תומכים בו, והמשאבים המרכזיים ב-GA מאז v1.0")],
        answer: 3,
        explain: T("Gateway API is a spec, not a proxy. GatewayClass, Gateway and HTTPRoute have been GA since v1.0 (2023); GRPCRoute followed, and v1.5 and v1.6 moved TLSRoute, TCPRoute and UDPRoute to the Standard channel.", "Gateway API הוא spec, לא proxy. GatewayClass, Gateway ו-HTTPRoute ב-GA מאז v1.0 (2023). GRPCRoute הגיע אחריהם, וגרסאות v1.5 ו-v1.6 העבירו את TLSRoute, TCPRoute ו-UDPRoute ל-Standard channel.")
      },
      {
        q: T("Why does a self-hosted gateway get cheaper than per-request pricing as traffic grows?", "למה gateway שמריצים לבד נהיה זול יותר מתמחור לפי בקשה ככל שהתעבורה גדלה?"),
        options: [T("Per-request cost grows linearly with requests, while a proxy fleet grows in steps of nodes that each handle thousands of RPS", "עלות לפי בקשה גדלה ליניארית עם מספר הבקשות, וצי proxies גדל במדרגות של nodes שכל אחד מטפל באלפי RPS"), T("Self-hosted proxies do not need TLS", "proxies שמריצים לבד לא צריכים TLS"), T("Cloud gateways charge for idle time only", "gateways בענן גובים רק על זמן idle"), T("Data transfer is free when self-hosting", "תעבורת data חינמית כשמריצים לבד")],
        answer: 0,
        explain: T("At 3 billion requests a month an HTTP API costs about $2,700 and a REST API about $7,800, while 3 to 4 nodes of Envoy cost a few hundred dollars. The hidden cost is people: on-call, upgrades and capacity planning.", "ב-3 מיליארד בקשות בחודש HTTP API עולה בערך $2,700 ו-REST API בערך $7,800, ו-3 עד 4 nodes של Envoy עולים כמה מאות דולרים. העלות הנסתרת היא אנשים: on-call, שדרוגים ותכנון קיבולת.")
      }
    ],
    related: ["arch-api-gateway", "api-gateway-production", "ai-gateway-design", "k8s-ingress-certs-dns", "cloudflare-front-door", "cloud-serverless", "pr-cloud-patterns"]
  });

  // ------------------------------------------------------------------ Service discovery deep dive
  INFRA.lessons.push({
    id: "service-discovery-deep",
    track: "networking",
    order: 159,
    icon: "🧭",
    level: 3,
    minutes: 18,
    title: T(
      "Service discovery in depth: DNS, kube-proxy, xDS, Consul, Cloud Map, multi-cluster and stale endpoints",
      "גילוי שירותים (service discovery) לעומק: DNS, kube-proxy, xDS, Consul, Cloud Map, multi-cluster ו-endpoints ישנים"
    ),
    tldr: T(
      "Every discovery system answers one question, who holds the current endpoint list and how fast does a change reach the caller. DNS is universal but cached in many places; a VIP (kube-proxy, cloud LB) hides churn behind one address but only balances new connections; client libraries and meshes (xDS EDS) push changes in about a second but need a smart client. Outages come from the gaps: runtimes caching DNS, connection pools pinned to dead IPs, gRPC never re-resolving, registries flapping, and Pods killed before every load balancer stopped sending to them.",
      "כל מערכת discovery עונה על שאלה אחת: מי מחזיק את רשימת ה-endpoints העדכנית, וכמה מהר שינוי מגיע למי שקורא. DNS אוניברסלי אבל נשמר ב-cache בהרבה מקומות. VIP (kube-proxy, LB של ענן) מסתיר את התחלופה מאחורי כתובת אחת, אבל מאזן רק חיבורים חדשים. ספריות בצד הלקוח ו-mesh (xDS EDS) דוחפים שינויים תוך בערך שנייה, אבל צריכים לקוח חכם. התקלות באות מהפערים: runtimes ששומרים DNS ב-cache, connection pools שנצמדו ל-IPs מתים, gRPC שאף פעם לא עושה resolve מחדש, registries שמהבהבים, ו-Pods שנהרגים לפני שכל load balancer הפסיק לשלוח אליהם."
    ),
  intro: T(
`<p>You scale the <code>orders</code> service from three Pods to six, because the three are overloaded. Kubernetes reports six ready Pods. The graphs show that the old three are still at 90% and the new three do almost nothing. An hour later a node disappears, and some clients recover in seconds while others return errors for fifteen minutes.</p>
<p>In both cases the list of addresses was correct. The callers just didn't look at it. In this lesson we'll follow an address from the moment a Pod starts until a client connects to it, and measure how long each step takes. By the end you'll be able to explain both graphs, choose a discovery model for a new system, and deploy without a wave of 502s.</p>`,
`<p>אתה מגדיל את השירות <code>orders</code> משלושה Pods לשישה, כי השלושה עמוסים מדי. Kubernetes מדווח על שישה Pods מוכנים. בגרפים רואים ששלושת הישנים עדיין על 90%, ושלושת החדשים כמעט לא עושים כלום. שעה אחר כך node נעלם, וחלק מהלקוחות מתאוששים תוך שניות ואחרים מחזירים שגיאות במשך רבע שעה.</p>
<p>בשני המקרים רשימת הכתובות הייתה נכונה. מי שקרא לשירות פשוט לא הסתכל עליה. בשיעור הזה נלווה כתובת מהרגע ש-Pod עולה ועד שלקוח מתחבר אליו, ונמדוד כמה זמן כל צעד לוקח. בסוף תדע להסביר את שני הגרפים, לבחור מודל discovery למערכת חדשה, ולעשות deploy בלי גל של 502.</p>`
  ),
    analogy: T(
      "Think of a taxi company. DNS is the printed phone book: everyone has a copy, but some copies are from last month. A VIP is the central dispatch number: you always call the same number, but once a driver picks you up you stay in that taxi for the whole trip, even if a faster one just became free. A registry plus client library is the dispatcher's live app on every phone. A mesh is that app pushing live updates to the car's GPS without you asking. Most accidents happen not because the dispatcher is wrong, but because a passenger is still reading the old phone book, or is sitting in a taxi whose driver already went home.",
      "תחשוב על חברת מוניות. DNS הוא ספר הטלפונים המודפס: לכולם יש עותק, אבל חלק מהעותקים מהחודש שעבר. VIP הוא מספר ההזמנות המרכזי: תמיד מתקשרים לאותו מספר, אבל ברגע שנהג אסף אותך אתה נשאר באותה מונית כל הנסיעה, גם אם בדיוק התפנתה מונית מהירה יותר. registry עם ספרייה בצד הלקוח הוא אפליקציית הסדרן החיה בכל טלפון. mesh הוא אותה אפליקציה שדוחפת עדכונים חיים ל-GPS של הרכב בלי שתבקש. רוב התאונות לא קורות כי הסדרן טעה, אלא כי נוסע עדיין קורא בספר הטלפונים הישן, או יושב במונית שהנהג שלה כבר הלך הביתה."
    ),
    sections: [
      {
        h: T("How long until everybody knows?", "כמה זמן עד שכולם יודעים?"),
        body: T(
          `<p>Registration, health and lookup are introduced in <a href="#/lesson/arch-service-discovery">Service Discovery</a>. Here we compare the models by the one number that matters in an incident, the <strong>propagation delay</strong>. It's the time between "this instance is gone" and "nobody sends to it any more". Look at that column first:</p>
<table>
<tr><th>Model</th><th>Who picks the endpoint</th><th>Typical propagation</th><th>Balances</th><th>Examples</th></tr>
<tr><td>DNS</td><td>Client, from a cached answer</td><td>TTL + every cache on the path (CoreDNS cache 30 s, OS, runtime): 30 s to forever</td><td>Per new connection, by record order</td><td>Route 53, Consul DNS, CoreDNS, Cloud Map DNS</td></tr>
<tr><td>Server-side VIP</td><td>Proxy or kernel rules behind one IP</td><td>1 to 5 s for kube-proxy on most clusters; LB health checks 10 to 30 s</td><td>Per new connection (L4)</td><td>ClusterIP via kube-proxy or Cilium, NLB, ALB target groups</td></tr>
<tr><td>Client-side registry</td><td>Library in your process</td><td>Poll interval (Eureka 30 s) or watch (Consul blocking query, etcd watch: under 1 s)</td><td>Per request, any algorithm</td><td>Eureka + Spring Cloud LoadBalancer, Consul API, gRPC resolvers</td></tr>
<tr><td>Mesh / xDS push</td><td>Sidecar, node proxy or proxyless gRPC</td><td>Under 1 s to a few s (control plane push)</td><td>Per request, with outlier detection</td><td>Istio, Consul service mesh, Linkerd (own protocol), ECS Service Connect, proxyless gRPC xDS</td></tr>
</table>
<p>The range is wide, from under a second to "forever". There are also two lessons hiding in the column named "Balances".</p>
<p>The first explains our three idle Pods. <strong>Every L4 model balances connections and not requests.</strong> HTTP/2 and gRPC send thousands of requests over one connection, so whoever is connected to an old Pod stays with it, and the new ones wait for a new connection that nobody opens. <a href="#/lesson/net-grpc-production">gRPC in Production</a> shows this in detail.</p>
<p>The second is that <strong>the delay is never zero</strong>. For some seconds, callers will send to an address that's already dead. So they need to retry on a different host, and to use outlier detection, which means that they stop sending to an instance that keeps failing.</p>
<blockquote>💡 Real world: measure your own propagation once. Delete a Pod with <code>--grace-period=0</code> while a load test runs and graph errors per second. The width of the error spike is your real discovery delay, and it is almost always longer than the team believed.</blockquote>
<p>Let's see where those seconds go, inside Kubernetes.</p>`,
          `<p>Registration, health ו-lookup מוצגים בשיעור <a href="#/lesson/arch-service-discovery">Service Discovery</a>. כאן נשווה את המודלים לפי המספר האחד שחשוב בתקלה, <strong>זמן ההתפשטות</strong>. זה הזמן בין "ה-instance הזה נעלם" לבין "אף אחד כבר לא שולח אליו". הסתכל קודם על העמודה הזאת:</p>
<table>
<tr><th>מודל</th><th>מי בוחר את ה-endpoint</th><th>התפשטות טיפוסית</th><th>מה מאוזן</th><th>דוגמאות</th></tr>
<tr><td>DNS</td><td>הלקוח, מתוך תשובה שנשמרה ב-cache</td><td>TTL ועוד כל cache בדרך (cache של 30 שניות ב-CoreDNS, מערכת ההפעלה, ה-runtime): בין 30 שניות לנצח</td><td>כל חיבור חדש, לפי סדר הרשומות</td><td>Route 53, Consul DNS, CoreDNS, Cloud Map DNS</td></tr>
<tr><td>VIP בצד השרת</td><td>proxy או חוקי kernel מאחורי IP אחד</td><td>1 עד 5 שניות ל-kube-proxy ברוב ה-clusters. ב-LB, ה-health checks לוקחים 10 עד 30 שניות</td><td>כל חיבור חדש (L4)</td><td>ClusterIP דרך kube-proxy או Cilium, NLB, target groups של ALB</td></tr>
<tr><td>registry בצד הלקוח</td><td>ספרייה בתוך התהליך שלך</td><td>מחזור polling (ב-Eureka 30 שניות) או watch (blocking query של Consul, watch של etcd: פחות משנייה)</td><td>כל בקשה, בכל אלגוריתם</td><td>Eureka עם Spring Cloud LoadBalancer, Consul API, resolvers של gRPC</td></tr>
<tr><td>mesh ו-push של xDS</td><td>sidecar, proxy ב-node או gRPC בלי proxy</td><td>פחות משנייה עד כמה שניות (push מה-control plane)</td><td>כל בקשה, עם outlier detection</td><td>Istio, Consul service mesh, Linkerd (בפרוטוקול משלו), ECS Service Connect, gRPC proxyless עם xDS</td></tr>
</table>
<p>הטווח רחב, מפחות משנייה ועד "לנצח". ובעמודה "מה מאוזן" מסתתרים עוד שני לקחים.</p>
<p>הראשון מסביר את שלושת ה-Pods הבטלים שלנו. <strong>כל מודל של L4 מאזן חיבורים ולא בקשות.</strong> HTTP/2 ו-gRPC שולחים אלפי בקשות על חיבור אחד, ולכן מי שמחובר ל-Pod ישן נשאר איתו, והחדשים מחכים לחיבור חדש שאף אחד לא פותח. השיעור <a href="#/lesson/net-grpc-production">gRPC בפרודקשן</a> מראה את זה לעומק.</p>
<p>השני הוא ש<strong>ההשהיה אף פעם לא אפס</strong>. במשך כמה שניות יישלחו בקשות לכתובת שכבר מתה. לכן מי שקורא צריך לעשות retry על host אחר, ולהשתמש ב-outlier detection, כלומר להפסיק לשלוח ל-instance שנכשל שוב ושוב.</p>
<blockquote>💡 מהשטח: תמדוד פעם אחת את זמן ההתפשטות שלך. תמחק Pod עם <code>--grace-period=0</code> בזמן ש-load test רץ, ותצייר גרף של שגיאות לשנייה. הרוחב של קפיצת השגיאות הוא זמן ה-discovery האמיתי שלך, וכמעט תמיד הוא ארוך ממה שהצוות חשב.</blockquote>
<p>בוא נראה לאן הולכות השניות האלה בתוך Kubernetes.</p>`
        )
      },
      {
        h: T("Inside Kubernetes: from a ready Pod to a kernel rule", "בתוך Kubernetes: מ-Pod מוכן ועד חוק ב-kernel"),
        body: T(
          `<p>A ClusterIP Service passes the news along a chain. The EndpointSlice controller lists the ready Pods that match the selector, up to 100 in each slice. The kube-proxy on every node (or Cilium's eBPF agent) watches those slices. It writes kernel rules that change the destination from the ClusterIP to the IP of a Pod (DNAT). And from then on <strong>conntrack</strong>, the kernel's table of connections, keeps each existing connection on the Pod it started with. That last step is why old connections don't move.</p>
<p>How kube-proxy writes the rules depends on its mode. Check the middle column against your own cluster:</p>
<table>
<tr><th>kube-proxy mode</th><th>Status (Kubernetes 1.38)</th><th>How it scales</th></tr>
<tr><td><code>iptables</code></td><td>Default on Linux</td><td>Rule chains per Service; large clusters pay for full or partial resyncs on every change</td></tr>
<tr><td><code>ipvs</code></td><td>Deprecated since 1.35; to be disabled by default in 1.40 and removed in 1.43</td><td>Hash tables in the kernel; good lookup, but behaviour gaps versus iptables</td></tr>
<tr><td><code>nftables</code></td><td>GA (since 1.33); needs kernel 5.13+; recommended replacement for ipvs; planned future default</td><td>Verdict maps, incremental updates; faster than both</td></tr>
<tr><td>Cilium kube-proxy replacement</td><td>Separate project</td><td>eBPF maps, socket-level load balancing</td></tr>
</table>
<p>If you run <code>ipvs</code>, plan the move to <code>nftables</code> before an upgrade forces you.</p>
<p>These commands show the chain in a real cluster. In the second output, find the Pod that isn't ready:</p>
<pre>$ kubectl get endpointslices -n prod -l kubernetes.io/service-name=orders -o wide
NAME           ADDRESSTYPE   PORTS   ENDPOINTS                         AGE
orders-k2x9p   IPv4          8080    10.0.1.14,10.0.2.31,10.0.3.9 + 1 more...   12d

$ kubectl get endpointslice orders-k2x9p -n prod -o jsonpath='{range .endpoints[*]}{.addresses[0]} {.zone} ready={.conditions.ready} hints={.hints.forZones[*].name}{"\\n"}{end}'
10.0.1.14 eu-west-1a ready=true hints=eu-west-1a
10.0.3.9  eu-west-1c ready=false hints=eu-west-1c     # terminating, still serving

$ kubectl -n kube-system get cm kube-proxy -o yaml | grep -E '^\\s*mode:'
    mode: "nftables"</pre>
<p><code>10.0.3.9</code> is terminating. It's marked <code>ready=false</code>, so it gets no new connections, but it still serves the ones it has. The third command tells you which mode is running.</p>
<p>The <code>hints</code> in the same output are about <strong>topology</strong>. Traffic between zones costs money, about $0.01 per GB in each direction on AWS, and adds latency. With <code>spec.trafficDistribution</code> you ask the proxies to prefer endpoints that are close. <code>PreferSameZone</code> tries the zone first and falls back to the whole cluster. <code>PreferSameNode</code> tries the node, then the zone, then the cluster. <code>PreferClose</code> is the old, deprecated name of <code>PreferSameZone</code>. A stricter setting is <code>internalTrafficPolicy: Local</code>, which uses only the local node and drops the traffic if nothing is there.</p>
<p>It takes one line in the Service. Note the condition in its comment:</p>
<pre>apiVersion: v1
kind: Service
metadata: { name: orders, namespace: prod }
spec:
  selector: { app: orders }
  ports: [{ port: 8080 }]
  trafficDistribution: PreferSameZone   # needs replicas in every zone, or one zone gets overloaded</pre>
<blockquote>⚠️ Production tip: always set <code>mode</code> explicitly in the kube-proxy config. The docs warn that the default will change to nftables in a future version, and you do not want a proxy backend switch to arrive silently with a cluster upgrade.</blockquote>
<p>The client in this section only knew one address, the ClusterIP. Sometimes it needs to know them all, and then it asks DNS.</p>`,
          `<p>Service מסוג ClusterIP מעביר את החדשות לאורך שרשרת. ה-EndpointSlice controller מונה את ה-Pods המוכנים שמתאימים ל-selector, עד 100 בכל slice. ה-kube-proxy בכל node (או ה-agent של Cilium ב-eBPF) עוקב אחרי ה-slices האלה. הוא כותב חוקי kernel שמחליפים את היעד מה-ClusterIP ל-IP של Pod (פעולת DNAT). ומאותו רגע <strong>conntrack</strong>, טבלת החיבורים של ה-kernel, משאיר כל חיבור קיים על ה-Pod שבו הוא התחיל. בגלל הצעד האחרון הזה חיבורים ישנים לא זזים.</p>
<p>הדרך שבה kube-proxy כותב את החוקים תלויה במצב שלו. בדוק את העמודה האמצעית מול ה-cluster שלך:</p>
<table>
<tr><th>מצב kube-proxy</th><th>סטטוס (Kubernetes 1.38)</th><th>איך זה גדל</th></tr>
<tr><td><code>iptables</code></td><td>ברירת המחדל ב-Linux</td><td>שרשראות חוקים לכל Service; clusters גדולים משלמים על resync מלא או חלקי בכל שינוי</td></tr>
<tr><td><code>ipvs</code></td><td>deprecated מאז 1.35. ייכבה כברירת מחדל ב-1.40 ויוסר ב-1.43</td><td>טבלאות hash ב-kernel; lookup טוב, אבל פערי התנהגות מול iptables</td></tr>
<tr><td><code>nftables</code></td><td>GA (מאז 1.33). דורש kernel בגרסה 5.13 ומעלה. המחליף המומלץ ל-ipvs, וברירת המחדל המתוכננת בעתיד</td><td>verdict maps ועדכונים אינקרמנטליים; מהיר משניהם</td></tr>
<tr><td>Cilium במקום kube-proxy</td><td>פרויקט נפרד</td><td>eBPF maps, איזון עומסים ברמת ה-socket</td></tr>
</table>
<p>אם רץ אצלך <code>ipvs</code>, תכנן את המעבר ל-<code>nftables</code> לפני ששדרוג יכריח אותך.</p>
<p>הפקודות האלה מראות את השרשרת ב-cluster אמיתי. בפלט השני, מצא את ה-Pod שלא מוכן:</p>
<pre>$ kubectl get endpointslices -n prod -l kubernetes.io/service-name=orders -o wide
NAME           ADDRESSTYPE   PORTS   ENDPOINTS                         AGE
orders-k2x9p   IPv4          8080    10.0.1.14,10.0.2.31,10.0.3.9 + 1 more...   12d

$ kubectl get endpointslice orders-k2x9p -n prod -o jsonpath='{range .endpoints[*]}{.addresses[0]} {.zone} ready={.conditions.ready} hints={.hints.forZones[*].name}{"\\n"}{end}'
10.0.1.14 eu-west-1a ready=true hints=eu-west-1a
10.0.3.9  eu-west-1c ready=false hints=eu-west-1c     # terminating, still serving

$ kubectl -n kube-system get cm kube-proxy -o yaml | grep -E '^\\s*mode:'
    mode: "nftables"</pre>
<p><code>10.0.3.9</code> נמצא בסיום. הוא מסומן <code>ready=false</code>, ולכן הוא לא מקבל חיבורים חדשים, אבל הוא עדיין משרת את אלה שיש לו. הפקודה השלישית מגלה איזה מצב רץ.</p>
<p>ה-<code>hints</code> באותו פלט קשורים ל-<strong>topology</strong>. תעבורה בין zones עולה כסף, בערך $0.01 לכל GB בכל כיוון ב-AWS, ומוסיפה latency. עם <code>spec.trafficDistribution</code> מבקשים מה-proxies להעדיף endpoints קרובים. <code>PreferSameZone</code> מנסה קודם את ה-zone ואחר כך את כל ה-cluster. <code>PreferSameNode</code> מנסה את ה-node, אחר כך את ה-zone, ואז את ה-cluster. <code>PreferClose</code> הוא השם הישן של <code>PreferSameZone</code>, והוא deprecated. הגדרה קשוחה יותר היא <code>internalTrafficPolicy: Local</code>, שמשתמשת רק ב-node המקומי וזורקת את התעבורה אם אין שם כלום.</p>
<p>זאת שורה אחת ב-Service. שים לב לתנאי שבהערה שלה:</p>
<pre>apiVersion: v1
kind: Service
metadata: { name: orders, namespace: prod }
spec:
  selector: { app: orders }
  ports: [{ port: 8080 }]
  trafficDistribution: PreferSameZone   # needs replicas in every zone, or one zone gets overloaded</pre>
<blockquote>⚠️ טיפ לפרודקשן: תמיד תגדיר <code>mode</code> במפורש בקונפיגורציה של kube-proxy. התיעוד מזהיר שברירת המחדל תשתנה ל-nftables בגרסה עתידית, ואתה לא רוצה שהחלפה של ה-backend של ה-proxy תגיע בשקט עם שדרוג cluster.</blockquote>
<p>הלקוח בחלק הזה הכיר רק כתובת אחת, ה-ClusterIP. לפעמים הוא צריך להכיר את כולן, ואז הוא שואל את ה-DNS.</p>`
        )
      },
      {
        h: T("What DNS can answer", "מה DNS יכול לענות"),
        body: T(
          `<p>CoreDNS answers in four shapes, and choosing the right one is half of the design. Look at how many addresses each question returns:</p>
<pre># 1. ClusterIP Service: one A record, the VIP
$ dig +short orders.prod.svc.cluster.local
10.96.41.7

# 2. Headless Service (clusterIP: None): one A record per READY Pod
$ dig +short orders-headless.prod.svc.cluster.local
10.0.1.14
10.0.2.31
10.0.3.9

# 3. SRV records for named ports: _&lt;port-name&gt;._&lt;proto&gt;.&lt;svc&gt;
$ dig +short SRV _grpc._tcp.orders.prod.svc.cluster.local
0 100 9090 orders.prod.svc.cluster.local.

# 4. StatefulSet + headless: a stable name per Pod
$ dig +short kafka-0.kafka.prod.svc.cluster.local
10.0.2.44</pre>
<p>The first is one address that never changes. The second is the list of all the ready Pods. The third adds a port, and the fourth names one specific Pod.</p>
<p><strong>ClusterIP</strong> is right for ordinary HTTP/1.1 calls. The address is fixed, so it doesn't matter who caches it. <strong>Headless</strong> is right when the client must see every Pod: gRPC with balancing in the client, a database with a leader, the peers of Kafka and Cassandra. Now caching <em>does</em> matter. The default configuration of CoreDNS (the Corefile) caches for up to 30 s, and your runtime may keep an answer for longer.</p>
<p><strong>StatefulSet names</strong> stay the same when a Pod moves. The IP changes and <code>kafka-0</code> doesn't. If the peers must find each other before they're ready, for example when a cluster starts for the first time, add <code>publishNotReadyAddresses: true</code>.</p>
<p>There's also a trap that has nothing to do with your own services, <strong>ndots:5</strong>, the default in every Pod. A name with fewer than 5 dots is first tried with each search domain, so an external name costs up to 4 failed queries before the real one. Write the full name with a dot at the end, or set <code>dnsConfig.options ndots: 2</code> on Pods that call out a lot. Resolver tuning and NodeLocal DNSCache are in <a href="#/lesson/net-dns-operations">DNS Operations</a>.</p>
<blockquote>💡 Real world: if a team says "DNS is slow in Kubernetes", run <code>kubectl exec</code> into the Pod, then <code>cat /etc/resolv.conf</code>, and count the dots in the hostname they call. Nine times out of ten it is ndots plus a missing trailing dot, not CoreDNS capacity.</blockquote>
<p>All of this comes with Kubernetes. What if your services run elsewhere?</p>`,
          `<p>CoreDNS עונה בארבע צורות, ולבחור את הנכונה זה חצי מהתכנון. הסתכל כמה כתובות כל שאלה מחזירה:</p>
<pre># 1. ClusterIP Service: one A record, the VIP
$ dig +short orders.prod.svc.cluster.local
10.96.41.7

# 2. Headless Service (clusterIP: None): one A record per READY Pod
$ dig +short orders-headless.prod.svc.cluster.local
10.0.1.14
10.0.2.31
10.0.3.9

# 3. SRV records for named ports: _&lt;port-name&gt;._&lt;proto&gt;.&lt;svc&gt;
$ dig +short SRV _grpc._tcp.orders.prod.svc.cluster.local
0 100 9090 orders.prod.svc.cluster.local.

# 4. StatefulSet + headless: a stable name per Pod
$ dig +short kafka-0.kafka.prod.svc.cluster.local
10.0.2.44</pre>
<p>הראשונה היא כתובת אחת שאף פעם לא משתנה. השנייה היא רשימה של כל ה-Pods המוכנים. השלישית מוסיפה port, והרביעית קוראת בשם ל-Pod מסוים אחד.</p>
<p><strong>ClusterIP</strong> מתאים לקריאות HTTP/1.1 רגילות. הכתובת קבועה, ולכן לא משנה מי שומר אותה ב-cache. <strong>Headless</strong> מתאים כשהלקוח חייב לראות כל Pod: gRPC עם איזון בצד הלקוח, database עם leader, וה-peers של Kafka ו-Cassandra. כאן ה-caching <em>כן</em> משנה. קונפיגורציית ברירת המחדל של CoreDNS (ה-Corefile) שומרת ב-cache עד 30 שניות, וה-runtime שלך עלול לשמור תשובה ליותר זמן.</p>
<p><strong>שמות של StatefulSet</strong> נשארים כשה-Pod עובר מקום. ה-IP משתנה ו-<code>kafka-0</code> לא. אם ה-peers חייבים למצוא זה את זה לפני שהם מוכנים, למשל כש-cluster עולה בפעם הראשונה, הוסף <code>publishNotReadyAddresses: true</code>.</p>
<p>יש גם מלכודת שלא קשורה לשירותים שלך, <strong>ndots:5</strong>, ברירת המחדל בכל Pod. שם עם פחות מ-5 נקודות נבדק קודם עם כל search domain, ולכן שם חיצוני עולה עד 4 שאילתות כושלות לפני האמיתית. כתוב את השם המלא עם נקודה בסוף, או הגדר <code>dnsConfig.options ndots: 2</code> ב-Pods שפונים הרבה החוצה. כוונון של ה-resolver ו-NodeLocal DNSCache נמצאים בשיעור <a href="#/lesson/net-dns-operations">תפעול DNS</a>.</p>
<blockquote>💡 מהשטח: אם צוות אומר "DNS איטי ב-Kubernetes", תיכנס ל-Pod עם <code>kubectl exec</code>, תריץ <code>cat /etc/resolv.conf</code>, ותספור את הנקודות ב-hostname שהם קוראים לו. בתשעה מקרים מתוך עשרה זה ndots ונקודה חסרה בסוף, לא הקיבולת של CoreDNS.</blockquote>
<p>כל זה מגיע עם Kubernetes. מה אם השירותים שלך רצים במקום אחר?</p>`
        )
      },
      {
        h: T("Registries outside Kubernetes, and the day they fail", "registries מחוץ ל-Kubernetes, והיום שבו הם נופלים"),
        body: T(
          `<p>Somebody still has to keep the list. On VMs or ECS that's a <strong>registry</strong>, and each of these registers instances, checks them and answers questions in its own way. The last column matters more than the others, so read it even if you skip the rest:</p>
<table>
<tr><th>Registry</th><th>Registration and health</th><th>Lookup</th><th>When the registry is down</th></tr>
<tr><td><strong>Consul</strong></td><td>Agent on each node registers services and runs HTTP, TCP, gRPC, TTL or script checks; 3 or 5 Raft servers hold the catalog</td><td>DNS on 8600 (<code>orders.service.consul</code>), HTTP API with blocking queries, Consul service mesh (Envoy + xDS)</td><td>Without a leader, writes and health updates stop; with <code>allow_stale</code> (default on) followers still answer reads from their copy, and Envoy keeps its last config</td></tr>
<tr><td><strong>AWS Cloud Map</strong></td><td>ECS registers tasks automatically; custom health status or Route 53 health checks</td><td>DNS (public or private hosted zone) or <code>DiscoverInstances</code> API (no DNS cache)</td><td>Regional service; DNS answers keep working from Route 53</td></tr>
<tr><td><strong>ECS Service Connect</strong></td><td>Built on Cloud Map namespaces; ECS injects a managed Envoy proxy into each task</td><td>Short names (<code>http://orders:8080</code>) resolved by the proxy, with retries and outlier detection</td><td>Proxies keep last known endpoints</td></tr>
<tr><td><strong>Eureka</strong> (legacy, Spring Cloud Netflix)</td><td>Clients send heartbeats every 30 s; leases expire after 90 s</td><td>Clients download the full registry and refresh every 30 s</td><td>Clients keep using their cached copy. Self-preservation stops evictions when renewals drop below 85% of expected</td></tr>
<tr><td><strong>etcd / ZooKeeper</strong></td><td>Ephemeral registration: an etcd key bound to a lease with TTL and keepalive, or a ZooKeeper ephemeral znode deleted when the session expires</td><td>Watches on a prefix (etcd) or child watches (ZooKeeper)</td><td>Quorum loss means no changes; clients keep the last list they watched</td></tr>
</table>
<p>Here's what it looks like from the terminal: a list of services in Consul, a DNS question to its port 8600, and the same question to Cloud Map through the API:</p>
<pre>$ consul catalog services -tags
orders     v2,grpc
payments   v1

$ consul catalog nodes -service=orders -detailed | head -3
$ dig @127.0.0.1 -p 8600 orders.service.consul SRV +short
1 1 9090 0a000114.addr.dc1.consul.

$ aws servicediscovery discover-instances --namespace-name prod.local --service-name orders \\
    --health-status HEALTHY --query 'Instances[].Attributes.AWS_INSTANCE_IPV4'
[ "10.0.1.14", "10.0.2.31" ]</pre>
<p>The Cloud Map call asks only for healthy instances and doesn't pass through any DNS cache, which is its advantage over a DNS lookup.</p>
<p>Two notes about age. AWS App Mesh reached end of support on 30 September 2026. For ECS, AWS points to Service Connect, and for EKS to a mesh such as Istio or to VPC Lattice. Eureka still works, but new systems don't start with it. They get discovery from the platform (Kubernetes, Service Connect) or from a mesh, and not from a library inside every service.</p>
<blockquote>💡 Real world: the best registry behaviour during its own outage is <strong>serve last known good</strong>. Envoy, Eureka clients and Consul agents all keep routing with the last list they had. A client that throws away its list when the registry is unreachable turns a registry blip into a full outage.</blockquote>
<p>One cluster or one registry is now clear. Then the company opens a second region.</p>`,
          `<p>מישהו עדיין צריך להחזיק את הרשימה. על VMs או ב-ECS זה <strong>registry</strong>, וכל אחד מאלה רושם instances, בודק אותם ועונה על שאלות בדרך שלו. העמודה האחרונה חשובה מהאחרות, אז קרא אותה גם אם אתה מדלג על השאר:</p>
<table>
<tr><th>Registry</th><th>Registration ו-health</th><th>Lookup</th><th>כשה-registry למטה</th></tr>
<tr><td><strong>Consul</strong></td><td>agent בכל node רושם שירותים ומריץ בדיקות HTTP, TCP, gRPC, TTL או script. 3 או 5 שרתי Raft מחזיקים את ה-catalog</td><td>DNS בפורט 8600 (<code>orders.service.consul</code>), HTTP API עם blocking queries, ו-Consul service mesh (Envoy עם xDS)</td><td>בלי leader, כתיבות ועדכוני health נעצרים. עם <code>allow_stale</code> (פעיל כברירת מחדל) ה-followers עדיין עונים על קריאות מהעותק שלהם, ו-Envoy שומר את הקונפיגורציה האחרונה</td></tr>
<tr><td><strong>AWS Cloud Map</strong></td><td>ECS רושם tasks אוטומטית. health status מותאם או health checks של Route 53</td><td>DNS (hosted zone ציבורי או פרטי) או ה-API <code>DiscoverInstances</code> (בלי DNS cache)</td><td>שירות אזורי. תשובות DNS ממשיכות לעבוד מ-Route 53</td></tr>
<tr><td><strong>ECS Service Connect</strong></td><td>בנוי על namespaces של Cloud Map. ECS מזריק proxy מנוהל של Envoy לכל task</td><td>שמות קצרים (<code>http://orders:8080</code>) שה-proxy פותר, עם retries ו-outlier detection</td><td>ה-proxies שומרים את ה-endpoints האחרונים שהכירו</td></tr>
<tr><td><strong>Eureka</strong> (מערכת legacy)</td><td>הלקוחות שולחים heartbeat כל 30 שניות. lease פג אחרי 90 שניות</td><td>הלקוחות מורידים את כל ה-registry ומרעננים כל 30 שניות</td><td>הלקוחות ממשיכים עם העותק שבידם. self-preservation עוצר הוצאות כשהחידושים יורדים מתחת ל-85% מהצפוי</td></tr>
<tr><td><strong>etcd ו-ZooKeeper</strong></td><td>רישום זמני: מפתח ב-etcd שקשור ל-lease עם TTL ו-keepalive, או znode זמני (ephemeral) ב-ZooKeeper שנמחק כשה-session פג</td><td>watches על prefix (ב-etcd) או child watches (ב-ZooKeeper)</td><td>אובדן quorum אומר שאין שינויים. הלקוחות שומרים את הרשימה האחרונה שראו</td></tr>
</table>
<p>ככה זה נראה מהטרמינל: רשימת שירותים ב-Consul, שאלת DNS ל-port 8600 שלו, ואותה שאלה ל-Cloud Map דרך ה-API:</p>
<pre>$ consul catalog services -tags
orders     v2,grpc
payments   v1

$ consul catalog nodes -service=orders -detailed | head -3
$ dig @127.0.0.1 -p 8600 orders.service.consul SRV +short
1 1 9090 0a000114.addr.dc1.consul.

$ aws servicediscovery discover-instances --namespace-name prod.local --service-name orders \\
    --health-status HEALTHY --query 'Instances[].Attributes.AWS_INSTANCE_IPV4'
[ "10.0.1.14", "10.0.2.31" ]</pre>
<p>הקריאה ל-Cloud Map מבקשת רק instances תקינים ולא עוברת דרך שום DNS cache, וזה היתרון שלה על פני DNS lookup.</p>
<p>שתי הערות על גיל. התמיכה ב-AWS App Mesh הסתיימה ב-30 בספטמבר 2026. ל-ECS, AWS מפנים ל-Service Connect, ול-EKS ל-mesh כמו Istio או ל-VPC Lattice. Eureka עדיין עובד, אבל מערכות חדשות לא מתחילות איתו. הן מקבלות discovery מהפלטפורמה (Kubernetes, Service Connect) או מ-mesh, ולא מספרייה בתוך כל שירות.</p>
<blockquote>💡 מהשטח: ההתנהגות הכי טובה של registry בזמן התקלה של עצמו היא <strong>להמשיך עם המצב התקין האחרון</strong> (last known good). Envoy, לקוחות Eureka ו-agents של Consul כולם ממשיכים לנתב עם הרשימה האחרונה שהייתה להם. לקוח שזורק את הרשימה שלו כשה-registry לא זמין הופך תקלה קטנה ב-registry להשבתה מלאה.</blockquote>
<p>עכשיו ברור איך זה עובד עם cluster אחד או registry אחד. ואז החברה פותחת region שני.</p>`
        )
      },
      {
        h: T("One name across two clusters", "שם אחד לשני clusters"),
        body: T(
          `<p>When <code>orders</code> runs in two clusters, in two regions or as blue/green during an upgrade, callers want one name that covers both. There are three common answers, and <a href="#/lesson/k8s-multi-cluster">Multi-Cluster Kubernetes</a> looks at them from the side of the whole fleet. Compare the second row, the name that your code uses:</p>
<table>
<tr><th></th><th>MCS API</th><th>Istio multi-cluster</th><th>Cilium Cluster Mesh</th></tr>
<tr><td>What you write</td><td><code>ServiceExport</code> in the exporting cluster; a <code>ServiceImport</code> appears in every cluster of the ClusterSet</td><td>Remote secrets so each istiod watches the other API servers; east-west gateway when Pod networks are not flat</td><td>Annotation <code>service.cilium.io/global: "true"</code> on the same Service name in each cluster</td></tr>
<tr><td>Name callers use</td><td><code>orders.prod.svc.clusterset.local</code></td><td>The normal <code>orders.prod.svc.cluster.local</code>; endpoints from all clusters merged by EDS</td><td>The normal Service name; eBPF balances to all clusters</td></tr>
<tr><td>Implementations</td><td>GKE multi-cluster Services, Submariner Lighthouse, AWS Cloud Map MCS controller, Cilium</td><td>Istio (multi-primary or primary-remote)</td><td>Cilium only</td></tr>
<tr><td>Locality</td><td>Implementation-specific</td><td>Locality-aware LB and failover by region and zone</td><td><code>service.cilium.io/affinity: local</code> to prefer the local cluster</td></tr>
</table>
<p>With the MCS API the caller chooses a new name, so it knows that it's leaving the cluster. With Istio and Cilium the name stays the same, and the endpoints of both clusters are merged behind it.</p>
<p>In the MCS API you mark the Service for export with a small object. The comment about the namespace is the important part:</p>
<pre>apiVersion: multicluster.x-k8s.io/v1alpha1
kind: ServiceExport
metadata:
  name: orders        # must match an existing Service
  namespace: prod     # "namespace sameness": prod means the same team in every cluster</pre>
<p>All three rely on <strong>namespace sameness</strong>: <code>prod/orders</code> in cluster A and <code>prod/orders</code> in cluster B are treated as one service. If two teams use the same namespace name for different things, discovery merges them silently, and customers of one reach the other.</p>
<blockquote>⚠️ Production tip: cross-cluster failover is only as good as its health signal. If cluster B's Pods are "ready" but its database is down, a merged endpoint list happily sends half the traffic there. Pair multi-cluster discovery with outlier detection, or with a global LB whose health checks exercise the full path.</blockquote>
<p>That was the list, everywhere it can live. Now back to the clients that didn't look at it.</p>`,
          `<p>כש-<code>orders</code> רץ בשני clusters, בשני regions או כ-blue/green בזמן שדרוג, מי שקורא לו רוצה שם אחד שמכסה את שניהם. יש שלוש תשובות נפוצות, והשיעור <a href="#/lesson/k8s-multi-cluster">Kubernetes עם כמה clusters</a> מסתכל עליהן מהצד של כל ה-fleet. השווה את השורה השנייה, השם שהקוד שלך משתמש בו:</p>
<table>
<tr><th></th><th>MCS API</th><th>Istio multi-cluster</th><th>Cilium Cluster Mesh</th></tr>
<tr><td>מה כותבים</td><td><code>ServiceExport</code> ב-cluster שמייצא; <code>ServiceImport</code> מופיע בכל cluster של ה-ClusterSet</td><td>remote secrets, כדי שכל istiod יעקוב אחרי ה-API servers האחרים. east-west gateway כשרשתות ה-Pods לא שטוחות</td><td>annotation בשם <code>service.cilium.io/global: "true"</code> על אותו שם Service בכל cluster</td></tr>
<tr><td>השם שמשתמשים בו</td><td><code>orders.prod.svc.clusterset.local</code></td><td>השם הרגיל <code>orders.prod.svc.cluster.local</code>, עם endpoints מכל ה-clusters שמאוחדים דרך EDS</td><td>שם ה-Service הרגיל; eBPF מאזן לכל ה-clusters</td></tr>
<tr><td>מימושים</td><td>GKE multi-cluster Services, Submariner Lighthouse, AWS Cloud Map MCS controller, Cilium</td><td>Istio, במצב multi-primary או במצב primary-remote</td><td>רק Cilium</td></tr>
<tr><td>Locality</td><td>תלוי במימוש</td><td>LB מודע locality ו-failover לפי region ו-zone</td><td><code>service.cilium.io/affinity: local</code> כדי להעדיף את ה-cluster המקומי</td></tr>
</table>
<p>עם MCS API מי שקורא בוחר שם חדש, ולכן הוא יודע שהוא יוצא מה-cluster. עם Istio ועם Cilium השם נשאר אותו שם, וה-endpoints של שני ה-clusters מאוחדים מאחוריו.</p>
<p>ב-MCS API מסמנים את ה-Service לייצוא עם אובייקט קטן. ההערה על ה-namespace היא החלק החשוב:</p>
<pre>apiVersion: multicluster.x-k8s.io/v1alpha1
kind: ServiceExport
metadata:
  name: orders        # must match an existing Service
  namespace: prod     # "namespace sameness": prod means the same team in every cluster</pre>
<p>שלושתן נשענות על <strong>namespace sameness</strong>: <code>prod/orders</code> ב-cluster A ו-<code>prod/orders</code> ב-cluster B נחשבים לשירות אחד. אם שני צוותים משתמשים באותו שם של namespace לדברים שונים, ה-discovery ממזג אותם בשקט, ולקוחות של אחד מגיעים לשני.</p>
<blockquote>⚠️ טיפ לפרודקשן: failover בין clusters טוב רק כמו אות ה-health שלו. אם ה-Pods ב-cluster ב' הם "ready" אבל ה-DB שלו למטה, רשימת endpoints ממוזגת תשלח לשם בשמחה חצי מהתעבורה. תחבר discovery בין clusters ל-outlier detection, או ל-LB גלובלי שה-health checks שלו בודקים את כל הנתיב.</blockquote>
<p>זאת הייתה הרשימה, בכל מקום שבו היא יכולה לחיות. עכשיו נחזור ללקוחות שלא הסתכלו עליה.</p>`
        )
      },
      {
        h: T("Why clients keep calling dead Pods", "למה לקוחות ממשיכים לקרוא ל-Pods מתים"),
        body: T(
          `<p><strong>The answer is cached.</strong> Each runtime treats DNS in its own way, and each has something else that ties it to an old address. Find your language, and read the last column:</p>
<table>
<tr><th>Runtime</th><th>DNS caching</th><th>What pins you</th></tr>
<tr><td>JVM</td><td><code>networkaddress.cache.ttl</code> 30 s by default (forever on old setups with a security manager); negative answers 10 s</td><td>HTTP client pools, JDBC pools</td></tr>
<tr><td>Go</td><td>No cache in the pure-Go resolver; every dial resolves</td><td><code>http.Transport</code> keeps busy connections forever; idle ones close after 90 s in <code>DefaultTransport</code></td></tr>
<tr><td>Node.js</td><td>No cache in Node; <code>dns.lookup</code> uses getaddrinfo on the libuv thread pool (4 threads by default)</td><td>The global agent keeps connections alive by default since Node 19</td></tr>
<tr><td>gRPC (all languages)</td><td>The DNS resolver re-resolves when a connection fails or is closed, not on TTL; grpc-go rate-limits re-resolution to once per 30 s</td><td>One HTTP/2 connection per backend, kept for hours</td></tr>
</table>
<p>In all four, the connection outlives the DNS answer. That's the real problem.</p>
<p><strong>The connection is pinned.</strong> A long-lived connection never asks discovery again. That's our first graph: the new Pods get nothing until somebody reconnects. It's also the second one. When a node vanishes without sending FIN or RST, the client's connection stays half-open, and TCP gives up only after about 15 minutes with Linux's default <code>tcp_retries2=15</code>. Clients that happened to reconnect were fine within seconds.</p>
<p>The fix is to make connections end. Set a maximum connection age on the server (gRPC's <code>MaxConnectionAge</code> sends GOAWAY, and clients reconnect and resolve again) and a maximum lifetime in pools. Add keepalive pings in the client, which find a dead peer in seconds. Or balance every request, with a mesh or proxyless xDS.</p>
<p><strong>The health check flaps.</strong> An instance that passes and fails in turns is added and removed every few seconds, and all the proxies and caches follow it. Ask for several results in a row before changing state: <code>failureThreshold</code> and <code>successThreshold</code> in Kubernetes, <code>success_before_passing</code> and <code>failures_before_critical</code> in Consul, and the healthy and unhealthy thresholds of a load balancer. And never check downstream dependencies in a readiness probe. One slow database would make every Pod unready at once, and discovery would remove the whole service.</p>
<p><strong>The Pod leaves too early.</strong> When a Pod is deleted, the kubelet sends SIGTERM <em>at the same time</em> as the endpoint is marked as terminating. The kube-proxy on every node, the ingress controller and any external load balancer need a moment to notice. A Pod that exits at once drops the requests that arrive in that moment, and you see a wave of 502s in every deploy. So make it wait. Look at the <code>preStop</code>, and compare the two times in the sample:</p>
<pre>spec:
  terminationGracePeriodSeconds: 45
  containers:
  - name: orders
    lifecycle:
      preStop:
        sleep: { seconds: 15 }      # native sleep action; older clusters: exec ["sleep","15"]
# AWS LB Controller with IP targets: also enable the pod readiness gate
# (namespace label elbv2.k8s.aws/pod-readiness-gate-inject=enabled) and set
# deregistration_delay.timeout_seconds below the grace period (default is 300 s).</pre>
<p>The Pod keeps serving for 15 seconds while the news spreads, and it has 45 in total to finish.</p>
<blockquote>💡 Real world: the order to remember is <strong>unready ▶ wait for every LB to stop sending ▶ drain in-flight ▶ exit</strong>. Exit before the wait and you get 502s on every rollout; set the LB deregistration delay longer than the grace period and the LB keeps sending to a Pod that is already gone.</blockquote>
<p>So both graphs had the same cause. The list was right, and long-lived connections had stopped reading it. When something looks like a discovery bug, ask three questions in order: is the endpoint list correct, did the news reach this caller, and is the caller still using an old connection?</p>
<p>To go on, read <a href="#/lesson/k8s-probes">Probes & Graceful Shutdown</a> for the end of a Pod's life, and <a href="#/lesson/staff-service-mesh">Service Mesh at Scale</a> to see what balancing every request costs.</p>`,
          `<p><strong>התשובה שמורה ב-cache.</strong> כל runtime מתייחס ל-DNS בדרך שלו, ולכל אחד יש משהו נוסף שקושר אותו לכתובת ישנה. מצא את השפה שלך, וקרא את העמודה האחרונה:</p>
<table>
<tr><th>Runtime</th><th>DNS caching</th><th>מה מצמיד אותך</th></tr>
<tr><td>JVM</td><td><code>networkaddress.cache.ttl</code> הוא 30 שניות כברירת מחדל (לנצח בהתקנות ישנות עם security manager). תשובות שליליות 10 שניות</td><td>connection pools של HTTP clients ו-JDBC</td></tr>
<tr><td>Go</td><td>אין cache ב-resolver הטהור של Go; כל dial עושה resolve</td><td><code>http.Transport</code> מחזיק חיבורים עסוקים לנצח. חיבורים idle נסגרים אחרי 90 שניות ב-<code>DefaultTransport</code></td></tr>
<tr><td>Node.js</td><td>אין cache ב-Node. <code>dns.lookup</code> משתמש ב-getaddrinfo על ה-thread pool של libuv (ארבעה threads כברירת מחדל)</td><td>ה-global agent מחזיק חיבורים פתוחים כברירת מחדל מאז Node 19</td></tr>
<tr><td>gRPC (בכל השפות)</td><td>ה-DNS resolver עושה resolve מחדש כשחיבור נכשל או נסגר, לא לפי TTL. ב-grpc-go יש הגבלה של resolve מחדש אחד לכל 30 שניות</td><td>חיבור HTTP/2 אחד לכל backend, שמוחזק שעות</td></tr>
</table>
<p>בכל הארבע, החיבור חי יותר זמן מתשובת ה-DNS. זאת הבעיה האמיתית.</p>
<p><strong>החיבור צמוד לכתובת.</strong> חיבור ארוך אף פעם לא שואל שוב את ה-discovery. זה הגרף הראשון שלנו: ה-Pods החדשים לא מקבלים כלום עד שמישהו מתחבר מחדש. זה גם הגרף השני. כש-node נעלם בלי לשלוח FIN או RST, החיבור של הלקוח נשאר חצי פתוח, ו-TCP מוותר רק אחרי בערך 15 דקות עם ברירת המחדל של Linux, <code>tcp_retries2=15</code>. לקוחות שבמקרה התחברו מחדש היו בסדר תוך שניות.</p>
<p>התיקון הוא לגרום לחיבורים להסתיים. הגדר גיל מקסימלי לחיבור בצד השרת (<code>MaxConnectionAge</code> של gRPC שולח GOAWAY, והלקוחות מתחברים ועושים resolve מחדש), ואורך חיים מקסימלי ב-pools. הוסף keepalive pings בצד הלקוח, שמגלים peer מת תוך שניות. או אזן כל בקשה בנפרד, עם mesh או עם xDS בלי proxy.</p>
<p><strong>ה-health check מהבהב.</strong> Instance שעובר ונכשל לסירוגין נוסף ומוסר כל כמה שניות, וכל ה-proxies וה-caches רצים אחריו. דרוש כמה תוצאות רצופות לפני שינוי מצב: <code>failureThreshold</code> ו-<code>successThreshold</code> ב-Kubernetes, <code>success_before_passing</code> ו-<code>failures_before_critical</code> ב-Consul, וספי ה-healthy וה-unhealthy ב-load balancer. ואף פעם אל תבדוק תלויות downstream ב-readiness probe. Database אחד איטי יהפוך את כל ה-Pods ל-unready בבת אחת, וה-discovery יוריד את כל השירות.</p>
<p><strong>ה-Pod עוזב מוקדם מדי.</strong> כש-Pod נמחק, ה-kubelet שולח SIGTERM <em>באותו זמן</em> שבו ה-endpoint מסומן כ-terminating. ה-kube-proxy בכל node, ה-ingress controller וכל load balancer חיצוני צריכים רגע כדי לשים לב. Pod שיוצא מיד מפיל את הבקשות שמגיעות ברגע הזה, ואתה רואה גל של 502 בכל deploy. אז גרום לו לחכות. הסתכל על ה-<code>preStop</code>, והשווה בין שני הזמנים בדוגמה:</p>
<pre>spec:
  terminationGracePeriodSeconds: 45
  containers:
  - name: orders
    lifecycle:
      preStop:
        sleep: { seconds: 15 }      # native sleep action; older clusters: exec ["sleep","15"]
# AWS LB Controller with IP targets: also enable the pod readiness gate
# (namespace label elbv2.k8s.aws/pod-readiness-gate-inject=enabled) and set
# deregistration_delay.timeout_seconds below the grace period (default is 300 s).</pre>
<p>ה-Pod ממשיך לשרת 15 שניות בזמן שהחדשות מתפשטות, ובסך הכול יש לו 45 כדי לסיים.</p>
<blockquote>💡 מהשטח: הסדר שצריך לזכור: <strong>unready ← מחכים שכל LB יפסיק לשלוח ← מסיימים בקשות פתוחות ← יוצאים</strong>. יוצאים לפני ההמתנה, ומקבלים 502 בכל rollout. מגדירים deregistration delay ב-LB ארוך יותר מה-grace period, וה-LB ממשיך לשלוח ל-Pod שכבר לא קיים.</blockquote>
<p>אז לשני הגרפים הייתה אותה סיבה. הרשימה הייתה נכונה, וחיבורים ארוכים הפסיקו לקרוא אותה. כשמשהו נראה כמו באג ב-discovery, שאל שלוש שאלות לפי הסדר: האם רשימת ה-endpoints נכונה, האם החדשות הגיעו למי שקורא, והאם הוא עדיין משתמש בחיבור ישן?</p>
<p>להמשך, קרא את השיעור על <a href="#/lesson/k8s-probes">Probes ו-Graceful Shutdown</a> על סוף החיים של Pod, ואת <a href="#/lesson/staff-service-mesh">Service Mesh ב-scale</a> כדי לראות כמה עולה לאזן כל בקשה.</p>`
        )
      }
    ],
    diagram: "  register / health                    propagate                         caller\n ┌──────────────────┐     ┌──────────────────────────────────┐     ┌──────────────────────────────┐\n │ Pod ready        │────▶│ EndpointSlice ──▶ kube-proxy rules│────▶│ ClusterIP (L4, per connection)│\n │ (readiness probe)│     │              ──▶ CoreDNS (cache 30s)│──▶│ headless DNS (client picks)   │\n │ Consul agent chk │     │              ──▶ istiod xDS EDS push│──▶│ sidecar / proxyless gRPC      │\n │ ECS task / Eureka│     │ Cloud Map / Eureka server (poll 30s)│──▶│ Service Connect / Eureka cache│\n └──────────────────┘     └──────────────────────────────────┘     └──────────────────────────────┘\n   gaps where outages live: runtime DNS cache | pooled & HTTP/2 connections | flapping checks | SIGTERM before LB deregisters",
    handsOn: [
      { cmd: "kubectl get endpointslices -n prod -l kubernetes.io/service-name=orders -o yaml | grep -E 'ip:|addresses|ready:|serving:|terminating:|zone:' -A0", what: T("See every endpoint of a Service with its ready/serving/terminating conditions and zone. Run it during a rollout to watch Pods move through terminating.", "לראות כל endpoint של Service עם התנאים ready, serving ו-terminating וה-zone שלו. תריץ את זה בזמן rollout כדי לראות Pods עוברים דרך terminating.") },
      { cmd: "kubectl run dnsprobe -it --rm --image=registry.k8s.io/e2e-test-images/agnhost:2.39 --restart=Never -- dig +search +short SRV _grpc._tcp.orders.prod.svc.cluster.local", what: T("Query SRV records for a named port from inside the cluster (agnhost includes dig). Compare with a plain A lookup of the headless Service.", "לשאול רשומות SRV של port עם שם מתוך ה-cluster (ב-agnhost יש dig). תשווה ל-lookup רגיל של A על ה-headless Service.") },
      { cmd: "kubectl -n kube-system get cm kube-proxy -o yaml | grep -E 'mode:' ; kubectl -n kube-system logs ds/kube-proxy | grep -i 'Using .* Proxier'", what: T("Find out which kube-proxy mode your cluster actually runs (iptables, ipvs or nftables), so a deprecated ipvs setup does not surprise you at upgrade time.", "לגלות באיזה מצב kube-proxy ה-cluster שלך באמת רץ (iptables, ipvs או nftables), כדי ש-ipvs שהוצא משימוש לא יפתיע אותך בשדרוג.") },
      { cmd: "consul agent -dev & sleep 2; consul services register -name=orders -port=9090; consul catalog services; dig @127.0.0.1 -p 8600 orders.service.consul SRV +short", what: T("Run a throwaway Consul dev agent, register a service, list the catalog and resolve it over the DNS interface.", "להריץ Consul agent זמני במצב dev, לרשום שירות, להציג את ה-catalog ולעשות לו resolve דרך ה-DNS interface.") },
      { cmd: "kubectl exec deploy/checkout -- sh -c 'ss -tn state established \"( dport = :9090 )\" | awk \"NR>1{print \\$4}\" | cut -d: -f1 | sort | uniq -c'", what: T("Count a client's open connections per backend IP. If all of them point at old Pods after a scale-out, you have connection pinning, not a discovery bug.", "לספור את החיבורים הפתוחים של לקוח לכל IP של backend. אם כולם מצביעים על Pods ישנים אחרי scale-out, יש לך הצמדת חיבורים, לא באג ב-discovery.") }
    ],
    mnemonic: T(
      "Discovery is a relay race: register, propagate, pick, connect. Every baton handoff has a delay, and long-lived connections skip the race entirely.",
      "Discovery זה מרוץ שליחים: register, propagate, pick, connect. בכל העברת מקל יש עיכוב, וחיבורים ארוכי-חיים מדלגים על המרוץ לגמרי."
    ),
    pitfalls: [
      T("Using a ClusterIP Service for gRPC and expecting it to balance: kube-proxy balances connections, so after a scale-out new Pods sit idle until clients reconnect.", "להשתמש ב-Service מסוג ClusterIP ל-gRPC ולצפות שהוא יאזן: kube-proxy מאזן חיבורים, אז אחרי scale-out ה-Pods החדשים יושבים בטלים עד שהלקוחות מתחברים מחדש."),
      T("Readiness probes that check the database or other services: a dependency blip marks every Pod unready at once, and discovery removes the whole service instead of one bad instance.", "readiness probes שבודקים את ה-DB או שירותים אחרים: הבהוב בתלות מסמן את כל ה-Pods כ-unready בבת אחת, וה-discovery מוריד את כל השירות במקום instance אחד תקול."),
      T("Setting trafficDistribution: PreferSameZone with replicas in only two of three zones, or with clients unevenly spread: one zone's endpoints take far more than their share.", "להגדיר trafficDistribution: PreferSameZone עם replicas רק בשניים משלושה zones, או עם לקוחות שמפוזרים לא שווה: ה-endpoints של zone אחד מקבלים הרבה יותר מהחלק שלהם."),
      T("Clients that drop their endpoint list when the registry is unreachable: a short Consul, Eureka or control-plane outage becomes a full outage. Always serve last known good.", "לקוחות שזורקים את רשימת ה-endpoints כשה-registry לא זמין: השבתה קצרה של Consul, Eureka או control plane הופכת להשבתה מלאה. תמיד להמשיך עם המצב התקין האחרון.")
    ],
    interview: [
      {
        q: T("A Pod's node is terminated by a spot reclaim. Some gRPC clients fail for about 15 minutes, others recover in seconds. Why the difference, and how do you fix it?", "ה-node של Pod נלקח ב-spot reclaim. חלק מלקוחות ה-gRPC נכשלים בערך 15 דקות, ואחרים מתאוששים תוך שניות. למה ההבדל, ואיך מתקנים?"),
        a: T("The node vanished without sending FIN or RST, so clients with an open HTTP/2 connection to that Pod keep a half-open socket. Clients that happened to be idle or reconnecting got a fresh endpoint list. Without keepalive, the stuck clients wait for TCP retransmissions to give up (tcp_retries2=15, about 15 minutes). Fix: client keepalive pings (for example every 30 s with a 10 s timeout) so dead connections are detected in seconds, RPC deadlines on every call, server MaxConnectionAge to rotate connections, and a headless Service with round_robin or a mesh so the client balances across all Pods.", "ה-node נעלם בלי לשלוח FIN או RST, אז לקוחות עם חיבור HTTP/2 פתוח ל-Pod הזה מחזיקים socket חצי-פתוח. לקוחות שבמקרה היו idle או בהתחברות מחדש קיבלו רשימת endpoints חדשה. בלי keepalive, הלקוחות התקועים מחכים ש-TCP יוותר על ה-retransmissions (tcp_retries2=15, בערך 15 דקות). התיקון: keepalive pings בצד הלקוח (למשל כל 30 שניות עם timeout של 10 שניות) כדי לזהות חיבורים מתים תוך שניות, deadlines לכל קריאת RPC, MaxConnectionAge בשרת כדי לסובב חיבורים, ו-headless Service עם round_robin או mesh, כדי שהלקוח יאזן על כל ה-Pods.")
      },
      {
        q: T("Compare DNS-based discovery with xDS push. When is each the right choice?", "תשווה discovery מבוסס DNS ל-push של xDS. מתי כל אחד מהם נכון?"),
        a: T("DNS works with every client and needs no extra component, but propagation depends on TTL and every cache on the path, it carries no health or weights, and long-lived connections ignore it. It is right for ClusterIP-fronted HTTP/1.1, external dependencies and simple systems. xDS pushes endpoint changes (EDS) to proxies or proxyless gRPC clients over a stream in about a second, with weights, locality and outlier detection, and balances per request. It is right when you need per-request balancing for HTTP/2 or gRPC, fast failover or traffic shifting, and you can afford a control plane.", "DNS עובד עם כל לקוח ולא צריך רכיב נוסף, אבל ההתפשטות תלויה ב-TTL ובכל cache בדרך, אין בו health או משקלים, וחיבורים ארוכי-חיים מתעלמים ממנו. הוא נכון ל-HTTP/1.1 מאחורי ClusterIP, לתלויות חיצוניות ולמערכות פשוטות. xDS דוחף שינויי endpoints (EDS) ל-proxies או ללקוחות gRPC בלי proxy על stream, תוך בערך שנייה, עם משקלים, locality ו-outlier detection, ומאזן לכל בקשה. הוא נכון כשצריך איזון לכל בקשה ב-HTTP/2 או gRPC, failover מהיר או הסטת תעבורה, ואפשר להרשות לעצמך control plane.")
      },
      {
        q: T("Every rollout causes a short spike of 502s at the ALB. Walk through the cause and the fix.", "כל rollout גורם לקפיצה קצרה של 502 ב-ALB. תסביר את הסיבה ואת התיקון."),
        a: T("On deletion, SIGTERM and endpoint removal happen in parallel. The app exits in milliseconds, but the AWS LB Controller still has to deregister the target and the ALB keeps sending for a few seconds, so requests hit a closed port. Fix: a preStop sleep (10 to 15 s) so the Pod keeps serving while it is removed, graceful shutdown that drains in-flight requests, terminationGracePeriodSeconds longer than both, the pod readiness gate so new Pods only count as ready once the ALB sees them healthy, and a deregistration delay that fits inside the grace period.", "במחיקה, SIGTERM והוצאת ה-endpoint קורים במקביל. האפליקציה יוצאת תוך מילישניות, אבל ה-AWS LB Controller עוד צריך לעשות deregister ל-target, וה-ALB ממשיך לשלוח עוד כמה שניות, אז בקשות פוגעות בפורט סגור. התיקון: preStop sleep (10 עד 15 שניות) כדי שה-Pod ימשיך לשרת בזמן שהוא מוסר, graceful shutdown שמסיים בקשות פתוחות, terminationGracePeriodSeconds ארוך משניהם, pod readiness gate כדי ש-Pods חדשים ייחשבו ready רק כשה-ALB רואה אותם healthy, ו-deregistration delay שנכנס בתוך ה-grace period.")
      }
    ],
    quiz: [
      {
        q: T("Which kube-proxy mode is deprecated in current Kubernetes, with nftables recommended as its replacement?", "איזה מצב של kube-proxy הוצא משימוש ב-Kubernetes עדכני, כש-nftables מומלץ כמחליף שלו?"),
        options: [T("iptables", "iptables"), T("userspace", "userspace"), T("ipvs", "ipvs"), T("kernelspace", "kernelspace")],
        answer: 2,
        explain: T("ipvs is deprecated since Kubernetes 1.35, to be disabled by default in 1.40 and removed in 1.43. nftables is GA and the recommended replacement; iptables is still the Linux default.", "ipvs הוצא משימוש מאז Kubernetes 1.35, ייכבה כברירת מחדל ב-1.40 ויוסר ב-1.43. nftables ב-GA והוא המחליף המומלץ; iptables עדיין ברירת המחדל ב-Linux.")
      },
      {
        q: T("A gRPC client in Go uses dns:///orders-headless:9090 with round_robin. When does it pick up a newly added Pod?", "לקוח gRPC ב-Go משתמש ב-dns:///orders-headless:9090 עם round_robin. מתי הוא קולט Pod חדש שנוסף?"),
        options: [T("Every time the DNS TTL expires", "בכל פעם שה-TTL של ה-DNS פג"), T("When it re-resolves, which happens after a connection fails or is closed (for example a GOAWAY from MaxConnectionAge), at most every 30 s", "כשהוא עושה resolve מחדש, וזה קורה אחרי שחיבור נכשל או נסגר (למשל GOAWAY מ-MaxConnectionAge), לכל היותר פעם ב-30 שניות"), T("Immediately, because kube-proxy pushes the change to it", "מיד, כי kube-proxy דוחף אליו את השינוי"), T("Never; headless Services do not support new Pods", "אף פעם; headless Services לא תומכים ב-Pods חדשים")],
        answer: 1,
        explain: T("The gRPC DNS resolver does not poll on TTL. It re-resolves when the balancer reports a connection change, so servers set MaxConnectionAge to force periodic reconnects, or you use xDS, which pushes changes.", "ה-DNS resolver של gRPC לא עושה polling לפי TTL. הוא עושה resolve מחדש כשה-balancer מדווח על שינוי בחיבור, ולכן שרתים מגדירים MaxConnectionAge כדי לכפות התחברות מחדש מדי פעם, או שמשתמשים ב-xDS, שדוחף שינויים.")
      },
      {
        q: T("What does a ServiceExport do in the Kubernetes Multi-Cluster Services API?", "מה ServiceExport עושה ב-Multi-Cluster Services API של Kubernetes?"),
        options: [T("Makes a Service reachable from other clusters in the ClusterSet as a ServiceImport, usually under the clusterset.local domain", "הופך Service לזמין מ-clusters אחרים ב-ClusterSet כ-ServiceImport, בדרך כלל תחת ה-domain clusterset.local"), T("Copies Pods into the other clusters", "מעתיק Pods ל-clusters האחרים"), T("Creates a public LoadBalancer", "יוצר LoadBalancer ציבורי"), T("Exports the Service YAML to Git", "מייצא את ה-YAML של ה-Service ל-Git")],
        answer: 0,
        explain: T("You create a ServiceExport next to an existing Service; the MCS implementation creates matching ServiceImports in every cluster, and callers use orders.prod.svc.clusterset.local. It relies on namespace sameness.", "יוצרים ServiceExport ליד Service קיים; מימוש ה-MCS יוצר ServiceImports תואמים בכל cluster, ומי שקורא משתמש ב-orders.prod.svc.clusterset.local. זה נשען על namespace sameness.")
      },
      {
        q: T("Your service registry (Consul servers) loses quorum for 5 minutes. What is the best client and proxy behaviour?", "ה-registry שלך (שרתי Consul) מאבד quorum ל-5 דקות. מה ההתנהגות הכי טובה של הלקוחות וה-proxies?"),
        options: [T("Fail all requests until the registry is back, to avoid stale data", "להכשיל את כל הבקשות עד שה-registry חוזר, כדי להימנע מ-data ישן"), T("Fall back to hard-coded IPs from the config file", "לחזור לכתובות IP קבועות מקובץ ה-config"), T("Restart every client so it re-registers", "לעשות restart לכל הלקוחות כדי שיירשמו מחדש"), T("Keep routing with the last known good endpoint list, and rely on outlier detection and retries for instances that die meanwhile", "להמשיך לנתב עם רשימת ה-endpoints התקינה האחרונה, ולהישען על outlier detection ו-retries ל-instances שמתים בינתיים")],
        answer: 3,
        explain: T("Registration is the control plane; traffic is the data plane. Envoy, Consul agents with allow_stale, and Eureka clients all keep serving the last list. Restarting clients during a registry outage can make them lose that list.", "ה-registration הוא ה-control plane; התעבורה היא ה-data plane. Envoy, agents של Consul עם allow_stale ולקוחות Eureka כולם ממשיכים עם הרשימה האחרונה. restart ללקוחות בזמן השבתה של ה-registry עלול לגרום להם לאבד את הרשימה הזו.")
      }
    ],
    related: ["arch-service-discovery", "net-grpc-production", "k8s-services", "net-dns-operations", "k8s-multi-cluster", "istio-in-production", "k8s-probes", "staff-service-mesh"]
  });

  // ------------------------------------------------------------------ glossary
  INFRA.glossary.push(
    { term: "Azure API Management (APIM)", aliases: ["APIM", "Azure APIM"], track: "networking", def: T("Azure's managed API gateway and management platform: policies in XML, subscription keys, a built-in developer portal, and tiers from Consumption (per call) to Premium and the v2 tiers; a self-hosted gateway runs in your own cluster on Developer and Premium.", "פלטפורמת ה-API gateway וה-API management המנוהלת של Azure: policies ב-XML, subscription keys, developer portal מובנה, ו-tiers מ-Consumption (לפי קריאה) ועד Premium וגרסאות v2. self-hosted gateway רץ ב-cluster שלך ב-Developer וב-Premium."), lesson: "api-gateways-compare" },
    { term: "Apigee", aliases: ["Apigee X", "Apigee hybrid"], track: "networking", def: T("Google Cloud's API management platform: Apigee X is fully managed, Apigee hybrid runs the runtime on your own Kubernetes with a Google-hosted control plane. Strong at OAuth, quotas, analytics and developer portals.", "פלטפורמת ה-API management של Google Cloud: Apigee X מנוהל לגמרי, ו-Apigee hybrid מריץ את ה-runtime על ה-Kubernetes שלך עם control plane ש-Google מארחת. חזק ב-OAuth, quotas, analytics ו-developer portals."), lesson: "api-gateways-compare" },
    { term: "Usage plan", aliases: ["usage plans"], track: "networking", def: T("In AWS API Gateway REST APIs, a set of throttle (rate and burst) and quota (requests per day, week or month) limits attached to API keys, used to give partners different tiers.", "ב-AWS API Gateway מסוג REST, סט של מגבלות throttle (קצב ו-burst) ו-quota (בקשות ליום, לשבוע או לחודש) שמוצמד ל-API keys, ומשמש לתת לשותפים tiers שונים."), lesson: "api-gateways-compare" },
    { term: "kube-proxy", track: "kubernetes", def: T("The node agent that watches Services and EndpointSlices and programs kernel rules (iptables, nftables, or the deprecated ipvs) so traffic to a ClusterIP is DNATed to a ready Pod. It balances per connection, not per request.", "ה-agent ב-node שעוקב אחרי Services ו-EndpointSlices ומתכנת חוקי kernel (iptables, nftables, או ipvs שהוצא משימוש) כך שתעבורה ל-ClusterIP עוברת DNAT ל-Pod שהוא ready. הוא מאזן לכל חיבור, לא לכל בקשה."), lesson: "service-discovery-deep" },
    { term: "trafficDistribution", aliases: ["PreferSameZone", "PreferSameNode"], track: "kubernetes", def: T("A Service field that asks the proxies to prefer nearby endpoints: PreferSameZone (PreferClose is the older alias) or PreferSameNode, falling back to the whole cluster when no close endpoint is available.", "שדה ב-Service שמבקש מה-proxies להעדיף endpoints קרובים: PreferSameZone (PreferClose הוא השם הישן) או PreferSameNode, עם חזרה לכל ה-cluster כשאין endpoint קרוב."), lesson: "service-discovery-deep" },
    { term: "Consul", aliases: ["HashiCorp Consul"], track: "networking", def: T("HashiCorp's service registry and mesh: agents register services and run health checks, Raft servers hold the catalog, lookups via DNS on port 8600 or an HTTP API, and Consul service mesh adds Envoy sidecars with mTLS.", "ה-registry וה-mesh של HashiCorp: agents רושמים שירותים ומריצים health checks, שרתי Raft מחזיקים את ה-catalog, lookups דרך DNS בפורט 8600 או HTTP API, ו-Consul service mesh מוסיף sidecars של Envoy עם mTLS."), lesson: "service-discovery-deep" },
    { term: "AWS Cloud Map", aliases: ["Cloud Map", "ECS Service Connect"], track: "networking", def: T("AWS's service registry: instances registered by ECS or your code, discovered by DNS (Route 53) or the DiscoverInstances API. ECS Service Connect builds on it with a managed Envoy proxy in each task.", "ה-registry של AWS: instances שנרשמים על ידי ECS או הקוד שלך, ונמצאים דרך DNS (Route 53) או ה-API DiscoverInstances. ECS Service Connect בנוי עליו, עם proxy מנוהל של Envoy בכל task."), lesson: "service-discovery-deep" },
    { term: "MaxConnectionAge (gRPC)", aliases: ["MAX_CONNECTION_AGE", "max connection age"], track: "networking", def: T("A gRPC server keepalive setting that closes each connection with GOAWAY after a set age (for example 5 minutes, plus a grace period), forcing clients to reconnect and re-resolve so load spreads to new backends.", "הגדרת keepalive בשרת gRPC שסוגרת כל חיבור עם GOAWAY אחרי גיל מסוים (למשל 5 דקות, ועוד grace period), ומכריחה את הלקוחות להתחבר מחדש ולעשות resolve מחדש, כך שהעומס מתפזר ל-backends חדשים."), lesson: "service-discovery-deep" }
  );

  // ------------------------------------------------------------------ on-call scenario
  INFRA.scenarios.push({
    id: "grpc-sticky-to-dead-pods",
    icon: "📌",
    title: T("gRPC: new Pods idle, old Pods melting, dead Pods still called", "gRPC: Pods חדשים בטלים, ישנים נמסים, ומתים עדיין מקבלים קריאות"),
    start: "s1",
    steps: {
      s1: {
        text: T(
          "20:14, Black Friday warm-up. PagerDuty: pricing-api p99 latency 1.9 s (SLO 300 ms). The HPA scaled pricing-api from 4 to 12 Pods ten minutes ago, but latency got worse, not better. checkout and cart call pricing-api over gRPC.",
          "20:14, חימום לקראת Black Friday. התראה ב-PagerDuty: ה-p99 latency של pricing-api הוא 1.9 שניות (ה-SLO הוא 300 ms). ה-HPA הגדיל את pricing-api מ-4 ל-12 Pods לפני עשר דקות, אבל ה-latency החמיר במקום להשתפר. checkout ו-cart קוראים ל-pricing-api ב-gRPC."
        ),
        data: `ALERT pricing_api_latency_p99{env="prod"} = 1.92s (threshold 0.3s) firing since 20:09
$ kubectl top pods -n prod -l app=pricing-api
NAME                           CPU(cores)   MEMORY(bytes)
pricing-api-7c9f8d6b5-4kq2m    1950m        610Mi     # AGE 3d
pricing-api-7c9f8d6b5-8hn7x    1980m        598Mi     # AGE 3d
pricing-api-7c9f8d6b5-c2vtl    1940m        620Mi     # AGE 3d
pricing-api-7c9f8d6b5-p5wq9    1990m        605Mi     # AGE 3d
pricing-api-7c9f8d6b5-2xr8d      18m        201Mi     # AGE 10m
pricing-api-7c9f8d6b5-9mfkz      21m        198Mi     # AGE 10m
... 6 more new Pods, all under 25m CPU`,
        choices: [
          { label: T("Check how client connections are spread across the pricing-api Pods", "לבדוק איך החיבורים של הלקוחות מתפזרים בין ה-Pods של pricing-api"), next: "s2", score: 10, feedback: T("Right question. Four hot Pods and eight idle ones after a scale-out is the signature of connections that were opened before the new Pods existed.", "השאלה הנכונה. ארבעה Pods חמים ושמונה בטלים אחרי scale-out זו החתימה של חיבורים שנפתחו לפני שה-Pods החדשים היו קיימים.") },
          { label: T("Raise the HPA max to 30 Pods", "להעלות את המקסימום של ה-HPA ל-30 Pods"), next: "s2", score: 0, feedback: T("The 8 new Pods are already idle. Adding 18 more idle Pods costs money and changes nothing; the HPA's average CPU even looks healthy, which hides the problem.", "שמונת ה-Pods החדשים כבר בטלים. להוסיף עוד 18 Pods בטלים עולה כסף ולא משנה כלום; ה-CPU הממוצע של ה-HPA אפילו נראה תקין, וזה מסתיר את הבעיה.") },
          { label: T("Raise the CPU limit of pricing-api to 4 cores", "להעלות את ה-CPU limit של pricing-api ל-4 cores"), next: "s2", score: 3, feedback: T("It may buy a little headroom on the 4 hot Pods after they restart, but the restart moves connections around by luck, not design. You still don't know why the new Pods get nothing.", "זה אולי יקנה קצת מרווח ל-4 ה-Pods החמים אחרי שהם יעלו מחדש, אבל ה-restart מזיז חיבורים במזל, לא בתכנון. אתה עדיין לא יודע למה ה-Pods החדשים לא מקבלים כלום.") }
        ]
      },
      s2: {
        text: T(
          "You look at the Service and at the client side. checkout runs 6 Pods, cart runs 4. Each opens one gRPC channel at startup.",
          "אתה מסתכל על ה-Service ועל צד הלקוח. ל-checkout יש 6 Pods ול-cart יש 4. כל אחד פותח gRPC channel אחד בעלייה."
        ),
        data: `$ kubectl get svc pricing-api -n prod -o jsonpath='{.spec.type} {.spec.clusterIP}{"\\n"}'
ClusterIP 10.96.88.12

$ kubectl exec -n prod deploy/checkout -- ss -tn state established '( dport = :9090 )' | awk 'NR>1{print $4}' | sort | uniq -c
      1 10.0.1.31:9090
      1 10.0.2.17:9090
(checkout Pods: 6, connections total across Pods: 6, all to the 4 old Pod IPs)

# checkout client code (Go)
conn, err := grpc.NewClient("pricing-api.prod.svc.cluster.local:9090",
    grpc.WithTransportCredentials(creds))   // default LB policy: pick_first`,
        choices: [
          { label: T("It's L4 pinning: one long-lived HTTP/2 connection per client through a ClusterIP, pick_first, nothing forces reconnects", "זו הצמדה ב-L4: חיבור HTTP/2 ארוך-חיים אחד לכל לקוח דרך ClusterIP, pick_first, ושום דבר לא מכריח התחברות מחדש"), next: "s3", score: 10, feedback: T("Exactly. kube-proxy balanced 10 connections once, at client startup, across the 4 Pods that existed. Every RPC since then rides those connections. New Pods will only get traffic when clients reconnect.", "בדיוק. kube-proxy איזן 10 חיבורים פעם אחת, בעליית הלקוחות, בין 4 ה-Pods שהיו קיימים. כל RPC מאז נוסע על החיבורים האלה. Pods חדשים יקבלו תעבורה רק כשהלקוחות יתחברו מחדש.") },
          { label: T("kube-proxy must be broken on these nodes; restart the kube-proxy DaemonSet", "ה-kube-proxy כנראה שבור ב-nodes האלה; לעשות restart ל-DaemonSet של kube-proxy"), next: "s3", score: 0, feedback: T("kube-proxy is fine: the EndpointSlice lists all 12 Pods and new connections would reach them. Restarting it doesn't touch established connections (conntrack keeps them), so nothing changes.", "ה-kube-proxy תקין: ה-EndpointSlice מונה את כל 12 ה-Pods וחיבורים חדשים היו מגיעים אליהם. restart לו לא נוגע בחיבורים קיימים (ה-conntrack שומר אותם), אז שום דבר לא משתנה.") },
          { label: T("Set sessionAffinity: None on the Service", "להגדיר sessionAffinity: None על ה-Service"), next: "s3", score: 2, feedback: T("It's already None. Affinity affects how new connections are placed, and there are no new connections. The problem is that existing ones never end.", "הוא כבר None. affinity משפיע על איך חיבורים חדשים ממוקמים, ואין חיבורים חדשים. הבעיה היא שהקיימים אף פעם לא נגמרים.") }
        ]
      },
      s3: {
        text: T(
          "20:21. While you plan the fix, AWS reclaims a spot node. Two of the old, hot pricing-api Pods were on it. Now 4 of 6 checkout Pods return errors, and they keep failing minute after minute, while the other checkout Pods are fine.",
          "20:21. בזמן שאתה מתכנן את התיקון, AWS לוקחים בחזרה spot node. שניים מה-Pods הישנים והחמים של pricing-api היו עליו. עכשיו 4 מתוך 6 ה-Pods של checkout מחזירים שגיאות, והם ממשיכים להיכשל דקה אחרי דקה, בזמן שה-Pods האחרים של checkout תקינים."
        ),
        data: `20:21:07 node ip-10-0-2-17 NotReady (spot interruption, instance terminated)
$ kubectl logs -n prod checkout-5d8f7c9b4-x7k2p --since=5m | tail -3
20:25:41 ERROR pricing call failed: rpc error: code = DeadlineExceeded desc = context deadline exceeded
20:25:42 ERROR pricing call failed: rpc error: code = DeadlineExceeded desc = context deadline exceeded
20:25:43 ERROR pricing call failed: rpc error: code = DeadlineExceeded desc = context deadline exceeded

$ kubectl exec -n prod checkout-5d8f7c9b4-x7k2p -- ss -tno state established '( dport = :9090 )'
Recv-Q Send-Q  Local Address:Port   Peer Address:Port
0      48211   10.0.3.40:51722      10.0.2.17:9090   timer:(on,1min32sec,9)
# unacked bytes growing, retransmission #9, peer IP no longer exists

$ sysctl net.ipv4.tcp_retries2
net.ipv4.tcp_retries2 = 15`,
        choices: [
          { label: T("Mitigate now: rolling-restart checkout and cart so they open fresh connections, then fix properly", "למתן עכשיו: rolling restart ל-checkout ול-cart כדי שיפתחו חיבורים חדשים, ואז לתקן כמו שצריך"), next: "s4", score: 10, feedback: T("Good triage. The stuck sockets will not die on their own for about 15 minutes (tcp_retries2=15, no keepalive). A restart reconnects through the ClusterIP and, as a bonus, spreads the new connections over all 10 surviving Pods.", "טריאז' טוב. ה-sockets התקועים לא ימותו לבד עוד בערך 15 דקות (tcp_retries2=15, בלי keepalive). ה-restart מתחבר מחדש דרך ה-ClusterIP, ובונוס, מפזר את החיבורים החדשים על כל 10 ה-Pods ששרדו.") },
          { label: T("Raise checkout's RPC deadline from 2 s to 60 s so the calls stop timing out", "להעלות את ה-RPC deadline של checkout מ-2 שניות ל-60 שניות, כדי שהקריאות יפסיקו לעשות timeout"), next: "lose", score: 0, feedback: T("The peer is gone; a longer deadline just means each request waits 60 s for nothing. checkout's goroutines and upstream connections pile up, the ALB in front of checkout starts timing out, and the outage spreads to the whole storefront.", "ה-peer כבר לא קיים; deadline ארוך יותר רק אומר שכל בקשה מחכה 60 שניות לשום דבר. ה-goroutines של checkout והחיבורים מלמעלה נערמים, ה-ALB שמול checkout מתחיל לעשות timeout, וההשבתה מתפשטת לכל החנות.") },
          { label: T("Wait: Kubernetes already removed the dead Pods from the EndpointSlice", "לחכות: Kubernetes כבר הוציא את ה-Pods המתים מה-EndpointSlice"), next: "s4", score: 2, feedback: T("The EndpointSlice is correct, but these clients are not asking it. Their sockets stay half-open until TCP gives up, roughly 15 minutes of errors you could have cut to seconds.", "ה-EndpointSlice נכון, אבל הלקוחות האלה לא שואלים אותו. ה-sockets שלהם נשארים חצי-פתוחים עד ש-TCP מוותר, בערך 15 דקות של שגיאות שיכולת לקצר לשניות.") }
        ]
      },
      s4: {
        text: T(
          "20:29. After the restart, errors are back under SLO and load is spread. Now pick the permanent fix, so the next scale-out and the next lost node behave.",
          "20:29. אחרי ה-restart השגיאות חזרו מתחת ל-SLO והעומס מפוזר. עכשיו בוחרים את התיקון הקבוע, כדי שה-scale-out הבא וה-node הבא שייעלם יתנהגו כמו שצריך."
        ),
        data: `# Option A (no mesh): headless Service + client-side LB + keepalive + server max age
apiVersion: v1
kind: Service
metadata: { name: pricing-api-headless, namespace: prod }
spec: { clusterIP: None, selector: { app: pricing-api }, ports: [{ name: grpc, port: 9090 }] }

// client (Go)
grpc.NewClient("dns:///pricing-api-headless.prod.svc.cluster.local:9090",
  grpc.WithDefaultServiceConfig(cfg),            // cfg = {"loadBalancingConfig":[{"round_robin":{}}]}
  grpc.WithKeepaliveParams(keepalive.ClientParameters{Time: 30*time.Second, Timeout: 10*time.Second}))
// server (Go)
grpc.KeepaliveParams(keepalive.ServerParameters{MaxConnectionAge: 5*time.Minute, MaxConnectionAgeGrace: 30*time.Second})
grpc.KeepaliveEnforcementPolicy(keepalive.EnforcementPolicy{MinTime: 20*time.Second, PermitWithoutStream: true})

# Option B: the cluster already runs Istio in other namespaces (sidecars do per-request LB + outlier detection)`,
        choices: [
          { label: T("Option A everywhere: headless Service, round_robin, client keepalive, server MaxConnectionAge and an enforcement policy that allows the pings", "אפשרות A בכל מקום: headless Service, round_robin, keepalive בצד הלקוח, MaxConnectionAge בשרת ו-enforcement policy שמרשה את ה-pings"), next: "s5", score: 10, feedback: T("Complete fix. round_robin connects to every Pod, keepalive detects dead peers in about 40 s instead of 15 minutes, MaxConnectionAge forces re-resolution so new Pods join within minutes, and the enforcement policy stops the server from killing clients for pinging too often.", "תיקון שלם. round_robin מתחבר לכל Pod, keepalive מזהה peers מתים תוך בערך 40 שניות במקום 15 דקות, MaxConnectionAge מכריח resolve מחדש כך ש-Pods חדשים מצטרפים תוך דקות, וה-enforcement policy מונע מהשרת להעיף לקוחות על pings תכופים מדי.") },
          { label: T("Option B: onboard prod to the existing Istio mesh with sidecars", "אפשרות B: להכניס את prod ל-mesh הקיים של Istio עם sidecars"), next: "s5", score: 8, feedback: T("Also a real fix: Envoy balances per request, gets endpoint changes by EDS push, and ejects dead hosts. It is a bigger change (mTLS policy, resource overhead, rollout plan), so schedule it, don't do it during Black Friday.", "גם תיקון אמיתי: Envoy מאזן לכל בקשה, מקבל שינויי endpoints ב-push של EDS, ומוציא hosts מתים. זה שינוי גדול יותר (policy של mTLS, תקורת משאבים, תוכנית rollout), אז תתזמן אותו, אל תעשה את זה ב-Black Friday.") },
          { label: T("Only add MaxConnectionAge: 5m on the server", "להוסיף רק MaxConnectionAge: 5m בשרת"), next: "s5", score: 5, feedback: T("It helps scale-outs (connections rotate every 5 minutes) but clients still pick_first one Pod each, and a vanished node still leaves half-open sockets for minutes because there is no client keepalive.", "זה עוזר ל-scale-outs (החיבורים מתחלפים כל 5 דקות), אבל כל לקוח עדיין עושה pick_first ל-Pod אחד, ו-node שנעלם עדיין משאיר sockets חצי-פתוחים לדקות, כי אין keepalive בצד הלקוח.") }
        ]
      },
      s5: {
        text: T(
          "Next day, after the rollout of the fix, you run a scale test: 4 to 12 Pods, then you cordon and kill one node. Requests per Pod even out within 6 minutes, and the killed node causes 38 seconds of elevated errors. How do you close the incident?",
          "למחרת, אחרי ה-rollout של התיקון, אתה מריץ בדיקת scale: מ-4 ל-12 Pods, ואז עושה cordon והורג node אחד. הבקשות לכל Pod מתאזנות תוך 6 דקות, וה-node שנהרג גורם ל-38 שניות של שגיאות מוגברות. איך סוגרים את התקלה?"
        ),
        data: `pricing-api rps per pod (stddev / mean):  before fix 1.41  ->  after fix 0.07
node kill test: client errors elevated 20:02:10 - 20:02:48 (38 s), then 0
$ kubectl get endpointslices -n prod -l kubernetes.io/service-name=pricing-api-headless -o wide
pricing-api-headless-q8m2v   IPv4   9090   10.0.1.31,10.0.1.44,10.0.2.9 + 9 more...`,
        choices: [
          { label: T("Postmortem, an alert on per-Pod RPS skew, put the client config in the shared gRPC library, and add a lint that flags gRPC clients pointed at ClusterIP names", "postmortem, התראה על חוסר איזון ב-RPS בין Pods, הכנסת קונפיגורציית הלקוח לספריית ה-gRPC המשותפת, ו-lint שמסמן לקוחות gRPC שמכוונים לשמות של ClusterIP"), next: "win", score: 10, feedback: T("This turns one fix into a platform default. The skew alert would have paged you at 20:05 with the right diagnosis, and the shared library means the next service gets it right by default.", "זה הופך תיקון אחד לברירת מחדל של הפלטפורמה. התראת חוסר האיזון הייתה מעירה אותך ב-20:05 עם האבחנה הנכונה, והספרייה המשותפת אומרת שהשירות הבא יקבל את זה נכון כברירת מחדל.") },
          { label: T("Close the incident; the test passed", "לסגור את התקלה; הבדיקה עברה"), next: "win", score: 3, feedback: T("The service is fixed, but cart and the other gRPC clients across the company still use the old pattern. The same incident will happen to another team next quarter.", "השירות תוקן, אבל cart ושאר לקוחות ה-gRPC בחברה עדיין משתמשים בדפוס הישן. אותה תקלה תקרה לצוות אחר ברבעון הבא.") }
        ]
      },
      win: {
        text: T(
          "Resolved. Root cause: gRPC clients held one long-lived HTTP/2 connection each through a ClusterIP Service with pick_first, so scale-outs never received traffic, and with no keepalive a vanished node left half-open sockets for about 15 minutes. Fix: headless Service + round_robin, client keepalive, server MaxConnectionAge, plus a skew alert and a shared client default.",
          "נפתר. שורש הבעיה: כל לקוח gRPC החזיק חיבור HTTP/2 ארוך-חיים אחד דרך Service מסוג ClusterIP עם pick_first, אז Pods מ-scale-out אף פעם לא קיבלו תעבורה, ובלי keepalive, node שנעלם השאיר sockets חצי-פתוחים לבערך 15 דקות. התיקון: headless Service עם round_robin, keepalive בצד הלקוח, MaxConnectionAge בשרת, ועוד התראת חוסר איזון וברירת מחדל משותפת ללקוח."
        ),
        end: "win"
      },
      lose: {
        text: T(
          "20:40. checkout is saturated with requests waiting 60 s on dead connections, the storefront ALB returns 504s, and the incident is now SEV-1. Lesson: when the peer is gone, waiting longer never helps. Detect dead connections (keepalive), reconnect, and keep deadlines short.",
          "20:40. checkout רווי בבקשות שמחכות 60 שניות על חיבורים מתים, ה-ALB של החנות מחזיר 504, והתקלה עכשיו SEV-1. הלקח: כשה-peer נעלם, לחכות יותר זמן אף פעם לא עוזר. מזהים חיבורים מתים (keepalive), מתחברים מחדש, ושומרים על deadlines קצרים."
        ),
        end: "lose"
      }
    },
    lessons: ["service-discovery-deep", "net-grpc-production", "arch-service-discovery"]
  });
})();
