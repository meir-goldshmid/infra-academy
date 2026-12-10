window.INFRA = window.INFRA || { lessons: [], glossary: [], scenarios: [] };

/* The PROVIDER side of private connectivity: offering your SaaS over AWS PrivateLink endpoint services,
   Azure Private Link Service and GCP Private Service Connect, identifying the tenant behind NAT
   (Proxy Protocol v2 TLVs), and the reverse direction (SaaS reaching into customer networks).
   The consumer side lives in iso-5-private-access, aws-networking-edge and net-hybrid-connectivity. */
(function () {
  const T = (en, he) => ({ en, he });

  INFRA.lessons.push({
    id: "saas-private-connectivity",
    track: "networking",
    order: 24,
    icon: "🔌",
    level: 3,
    minutes: 20,
    title: T(
      "Offering Your SaaS over Private Link: the Provider Side (and Reaching Into Customer Networks)",
      "להציע את ה-SaaS שלך דרך Private Link: הצד של ה-provider (ואיך מגיעים לרשת של הלקוח)"
    ),
    tldr: T(
      "As a SaaS provider you publish one private 'socket' per region (AWS endpoint service on an NLB, Azure Private Link Service on a Standard LB, GCP PSC service attachment), approve each customer's endpoint, map that endpoint's ID (read from the Proxy Protocol v2 header, because source IPs are NATed) to a tenant, and still authenticate every request at L7. Traffic only flows consumer to provider; reaching back into the customer's network needs a separate mechanism.",
      "בתור provider של SaaS אתה מפרסם 'שקע' פרטי אחד לכל region (ב-AWS זה endpoint service על NLB, ב-Azure זה Private Link Service על Standard LB, ב-GCP זה service attachment של PSC), מאשר את ה-endpoint של כל לקוח, ממפה את ה-ID של ה-endpoint ל-tenant (קוראים אותו מה-header של Proxy Protocol v2, כי כתובות המקור עוברות NAT), ועדיין מאמת כל בקשה ב-L7. התעבורה זורמת רק מה-consumer אל ה-provider; כדי להגיע חזרה לרשת של הלקוח צריך מנגנון נפרד."
    ),
    analogy: T(
      "You run a bank's vault service. Instead of making every corporate client drive to your public front door, you install a private pneumatic tube from each client's office straight into your mailroom. Each tube is stamped with its own serial number, so the mailroom knows which client sent a capsule, even though every capsule arrives through the same wall. You still open each capsule and check the signature inside: the tube proves where it came from, not who wrote it. And the tubes only blow one way; if you need to send something back into the client's building, you need a different tube that the client installs for you.",
      "אתה מפעיל שירות כספות. במקום שכל לקוח עסקי יגיע לדלת הראשית הציבורית שלך, אתה מתקין צינור שואב פרטי מהמשרד של כל לקוח ישר לחדר הדואר שלך. כל צינור מוטבע במספר סידורי משלו, כך שחדר הדואר יודע איזה לקוח שלח את הקפסולה, למרות שכל הקפסולות נכנסות דרך אותו קיר. ועדיין פותחים כל קפסולה ובודקים את החתימה בפנים: הצינור מוכיח מאיפה היא באה, לא מי כתב אותה. והצינורות נושבים רק בכיוון אחד; אם אתה צריך לשלוח משהו חזרה לבניין של הלקוח, צריך צינור אחר שהלקוח מתקין בשבילך."
    ),
    sections: [
      {
        h: T("Why enterprises demand it, and why it's one-way", "למה לקוחות enterprise דורשים את זה, ולמה זה חד-כיווני"),
        body: T(
          `<p>The consumer side is covered in <a href="#/lesson/iso-5-private-access">isolation step 5</a> and <a href="#/lesson/net-hybrid-connectivity">connecting networks</a>. This lesson is the other chair: <strong>you are the provider</strong>, and a bank's security review says "no traffic to your SaaS over the public internet." Why they insist:</p>
<ul>
<li><strong>No internet path at all.</strong> Their workloads run in subnets with no NAT and no IGW. A private endpoint in <em>their</em> VPC is the only way out to you.</li>
<li><strong>No IP allowlists.</strong> Your public IPs change and theirs are shared NAT IPs; allowlists rot. A private endpoint is a resource they own, governed by their own SGs and policies.</li>
<li><strong>Overlapping CIDRs don't matter.</strong> Both sides can be <code>10.0.0.0/16</code>. Nothing is routed between the networks; the cloud NATs at the boundary.</li>
<li><strong>Compliance.</strong> PCI, HIPAA, and many regulators accept "traffic stays on the provider backbone and never crosses the internet" as a control, and auditors ask for it by name.</li>
</ul>
<p><strong>One-directional by design.</strong> The consumer opens TCP connections to the endpoint; your NLB answers on the same connection. You <em>cannot</em> initiate a connection back through it, because there's no route, no IP of theirs you can reach, and the endpoint is only a front door to your service. That's exactly why security teams approve it: it exposes one service, not a network.</p>
<p><strong>The customer's on-prem.</strong> Their private endpoint is just an IP in their VPC/VNet, so their data center reaches it over their own Direct Connect, ExpressRoute or VPN. The part they must get right is <strong>their DNS</strong>: on-prem resolvers forward your hostname to a Route 53 Resolver inbound endpoint or an Azure DNS Private Resolver that sees the private zone. Your onboarding doc should spell this out, because "works from the VPC, times out from the office" is your most common support ticket.</p>`,
          `<p>הצד של ה-consumer מכוסה ב-<a href="#/lesson/iso-5-private-access">שלב 5 בבידוד</a> וב-<a href="#/lesson/net-hybrid-connectivity">חיבור רשתות</a>. השיעור הזה יושב על הכיסא השני: <strong>אתה ה-provider</strong>, וה-security review של בנק כותב "אין תעבורה ל-SaaS שלכם דרך האינטרנט הציבורי". למה הם מתעקשים:</p>
<ul>
<li><strong>אין להם בכלל מסלול לאינטרנט.</strong> ה-workloads שלהם רצים ב-subnets בלי NAT ובלי IGW. Private endpoint ב-VPC <em>שלהם</em> הוא הדרך היחידה להגיע אליך.</li>
<li><strong>בלי IP allowlists.</strong> כתובות ה-IP הציבוריות שלך משתנות, ושלהם הן כתובות NAT משותפות; allowlists נרקבות עם הזמן. Private endpoint הוא משאב בבעלות הלקוח, שנשלט על ידי ה-SGs וה-policies שלו.</li>
<li><strong>CIDRs חופפים לא משנים.</strong> שני הצדדים יכולים להיות <code>10.0.0.0/16</code>. שום דבר לא מנותב בין הרשתות; הענן עושה NAT בגבול.</li>
<li><strong>Compliance.</strong> PCI, HIPAA ורגולטורים רבים מקבלים "התעבורה נשארת על ה-backbone של ספק הענן ולא עוברת באינטרנט" בתור control, ומבקרים שואלים על זה בשם.</li>
</ul>
<p><strong>חד-כיווני מעצם התכנון.</strong> ה-consumer פותח חיבורי TCP אל ה-endpoint; ה-NLB שלך עונה על אותו חיבור. אתה <em>לא יכול</em> ליזום חיבור חזרה דרכו, כי אין route, אין IP של הלקוח שאתה יכול להגיע אליו, וה-endpoint הוא רק דלת כניסה לשירות שלך. בדיוק בגלל זה צוותי security מאשרים את זה: הוא חושף שירות אחד, לא רשת.</p>
<p><strong>ה-on-prem של הלקוח.</strong> ה-private endpoint שלו הוא פשוט IP ב-VPC או ב-VNet שלו, אז ה-data center שלו מגיע אליו דרך ה-Direct Connect, ה-ExpressRoute או ה-VPN שלו. מה שהוא חייב לעשות נכון זה <strong>ה-DNS שלו</strong>: ה-resolvers ב-on-prem מעבירים את ה-hostname שלך ל-inbound endpoint של Route 53 Resolver או ל-Azure DNS Private Resolver שרואה את ה-private zone. מסמך ה-onboarding שלך צריך לפרט את זה, כי "עובד מה-VPC, נותן timeout מהמשרד" הוא ה-ticket הכי נפוץ שתקבל.</p>`
        )
      },
      {
        h: T("AWS: an endpoint service behind an NLB", "AWS: endpoint service מאחורי NLB"),
        body: T(
          `<p>You put the service behind an <strong>internal Network Load Balancer</strong> (or a Gateway Load Balancer, but that's for inline appliances, not APIs) and create a <strong>VPC endpoint service</strong> on it. Each customer creates an <em>interface endpoint</em> to your service name <code>com.amazonaws.vpce.us-east-1.vpce-svc-0abc...</code>.</p>
<pre># provider: publish the NLB, require approval, offer a private DNS name and cross-Region access
aws ec2 create-vpc-endpoint-service-configuration \\
  --network-load-balancer-arns arn:aws:elasticloadbalancing:us-east-1:111111111111:loadbalancer/net/api-pl/abc \\
  --acceptance-required \\
  --private-dns-name api.acme-saas.com \\
  --supported-regions us-east-1 us-east-2 \\
  --supported-ip-address-types ipv4

# allow ONE customer account (never "*")
aws ec2 modify-vpc-endpoint-service-permissions --service-id vpce-svc-0abc \\
  --add-allowed-principals arn:aws:iam::222222222222:root

# prove you own api.acme-saas.com: create the TXT record AWS gives you, then verify
aws ec2 describe-vpc-endpoint-service-configurations --service-ids vpce-svc-0abc \\
  --query 'ServiceConfigurations[0].PrivateDnsNameConfiguration'
#  { "State": "pendingVerification", "Type": "TXT",
#    "Name": "_8x2kq1...", "Value": "vpce:Hq7z..." }
aws ec2 start-vpc-endpoint-service-private-dns-verification --service-id vpce-svc-0abc

# the customer's endpoint shows up as pendingAcceptance; accept it
aws ec2 describe-vpc-endpoint-connections --filters Name=service-id,Values=vpce-svc-0abc \\
  --query 'VpcEndpointConnections[].[VpcEndpointId,VpcEndpointOwner,VpcEndpointState]'
aws ec2 accept-vpc-endpoint-connections --service-id vpce-svc-0abc --vpc-endpoint-ids vpce-0cust123</pre>
<ul>
<li><strong>Allowed principals</strong> decide who may <em>see and request</em>; <strong>acceptance</strong> decides who gets <em>connected</em>. Use both.</li>
<li><strong>Private DNS name</strong>: until the TXT record verifies, customers can't enable private DNS and must use the ugly <code>vpce-...vpce.amazonaws.com</code> names, which won't match your TLS certificate.</li>
<li><strong>AZs</strong>: the service is available only in the AZs where your NLB has subnets, and customers can only place endpoint ENIs in those AZs. AZ <em>names</em> are shuffled per account (see <a href="#/lesson/aws-networking-edge">AWS networking at scale</a>), so talk in AZ IDs: if your NLB is in <code>use1-az1</code>, <code>use1-az2</code>, <code>use1-az4</code> and the customer's subnets are in <code>use1-az6</code>, that subnet can't host an endpoint. Cover every AZ ID of the Region you can.</li>
<li><strong>Cross-Region</strong> (launched November 2024): with <code>--supported-regions</code> a consumer in <code>us-east-2</code> can create an endpoint to your <code>us-east-1</code> service. Needs the <code>vpce:AllowMultiRegion</code> IAM permission, works only for services shared through PrivateLink, isn't supported on NLBs with a custom TCP idle timeout or in a few AZs (e.g. <code>use1-az3</code>), and AWS does <em>not</em> fail over between Regions for you. It's a reach extender, not DR: run a service per Region for real customers.</li>
</ul>`,
          `<p>שמים את השירות מאחורי <strong>Network Load Balancer פנימי</strong> (או Gateway Load Balancer, אבל הוא מיועד ל-appliances שיושבים בנתיב, לא ל-APIs) ויוצרים עליו <strong>VPC endpoint service</strong>. כל לקוח יוצר <em>interface endpoint</em> לשם השירות שלך, <code>com.amazonaws.vpce.us-east-1.vpce-svc-0abc...</code>.</p>
<pre># provider: publish the NLB, require approval, offer a private DNS name and cross-Region access
aws ec2 create-vpc-endpoint-service-configuration \\
  --network-load-balancer-arns arn:aws:elasticloadbalancing:us-east-1:111111111111:loadbalancer/net/api-pl/abc \\
  --acceptance-required \\
  --private-dns-name api.acme-saas.com \\
  --supported-regions us-east-1 us-east-2 \\
  --supported-ip-address-types ipv4

# allow ONE customer account (never "*")
aws ec2 modify-vpc-endpoint-service-permissions --service-id vpce-svc-0abc \\
  --add-allowed-principals arn:aws:iam::222222222222:root

# prove you own api.acme-saas.com: create the TXT record AWS gives you, then verify
aws ec2 describe-vpc-endpoint-service-configurations --service-ids vpce-svc-0abc \\
  --query 'ServiceConfigurations[0].PrivateDnsNameConfiguration'
#  { "State": "pendingVerification", "Type": "TXT",
#    "Name": "_8x2kq1...", "Value": "vpce:Hq7z..." }
aws ec2 start-vpc-endpoint-service-private-dns-verification --service-id vpce-svc-0abc

# the customer's endpoint shows up as pendingAcceptance; accept it
aws ec2 describe-vpc-endpoint-connections --filters Name=service-id,Values=vpce-svc-0abc \\
  --query 'VpcEndpointConnections[].[VpcEndpointId,VpcEndpointOwner,VpcEndpointState]'
aws ec2 accept-vpc-endpoint-connections --service-id vpce-svc-0abc --vpc-endpoint-ids vpce-0cust123</pre>
<ul>
<li><strong>Allowed principals</strong> קובעים מי יכול <em>לראות ולבקש</em>; <strong>acceptance</strong> קובע מי <em>מתחבר</em> בפועל. משתמשים בשניהם.</li>
<li><strong>Private DNS name</strong>: עד שרשומת ה-TXT מאומתת, הלקוחות לא יכולים להפעיל private DNS ונאלצים להשתמש בשמות המכוערים של <code>vpce-...vpce.amazonaws.com</code>, שלא תואמים לתעודת ה-TLS שלך.</li>
<li><strong>AZs</strong>: השירות זמין רק ב-AZs שבהם יש ל-NLB שלך subnets, והלקוחות יכולים לשים ENIs של endpoint רק ב-AZs האלה. <em>שמות</em> ה-AZs מעורבבים לכל account (ראה <a href="#/lesson/aws-networking-edge">רשת ב-AWS ב-scale</a>), אז מדברים ב-AZ IDs: אם ה-NLB שלך ב-<code>use1-az1</code>, <code>use1-az2</code> ו-<code>use1-az4</code>, וה-subnet של הלקוח ב-<code>use1-az6</code>, אי אפשר לשים בו endpoint. תכסה כמה שיותר AZ IDs ב-Region.</li>
<li><strong>Cross-Region</strong> (הושק בנובמבר 2024): עם <code>--supported-regions</code>, לקוח ב-<code>us-east-2</code> יכול ליצור endpoint לשירות שלך ב-<code>us-east-1</code>. צריך את הרשאת ה-IAM <code>vpce:AllowMultiRegion</code>, זה עובד רק לשירותים שמשותפים דרך PrivateLink, לא נתמך על NLB עם TCP idle timeout מותאם או בכמה AZs (למשל <code>use1-az3</code>), ו-AWS <em>לא</em> עושה בשבילך failover בין Regions. זה מאריך את הטווח, לא DR: ללקוחות אמיתיים מריצים שירות בכל Region.</li>
</ul>`
        )
      },
      {
        h: T("Azure Private Link Service and GCP Private Service Connect", "Azure Private Link Service ו-GCP Private Service Connect"),
        body: T(
          `<p><strong>Azure</strong>: a <em>Private Link Service</em> (PLS) sits on a frontend IP of a <strong>Standard</strong> internal Load Balancer (NIC-based backend pool; Basic isn't supported). The customer, in <em>their own Entra tenant</em>, creates a Private Endpoint pointing at your PLS alias or resource ID; it lands as <code>Pending</code> on your PLS until you approve it.</p>
<pre># the NAT subnet must have PLS network policies disabled
az network vnet subnet update -g rg-saas --vnet-name vnet-saas -n snet-pls-nat \\
  --private-link-service-network-policies Disabled

az network private-link-service create -g rg-saas -n pls-api \\
  --vnet-name vnet-saas --subnet snet-pls-nat \\
  --lb-name lb-api --lb-frontend-ip-configs fe-api \\
  --visibility 3f1c...-cust-a 9e2d...-cust-b \\
  --auto-approval 3f1c...-cust-a \\
  --enable-proxy-protocol true
az network private-link-service show -g rg-saas -n pls-api --query alias -o tsv
# pls-api.6c1d4e5f-....eastus.azure.privatelinkservice

# approve a pending connection from a customer not on the auto-approval list
az network private-link-service connection update -g rg-saas --service-name pls-api \\
  -n cust-b-pe.1a2b3c --connection-status Approved --description "tenant t-0042"</pre>
<ul>
<li><strong>Visibility</strong> = which subscriptions can find and request (RBAC-only, a list of subscriptions, or "anyone with the alias"). <strong>Auto-approval</strong> = the subset that skips your manual approval. Customers send you their subscription IDs offline.</li>
<li><strong>NAT IPs</strong>: Azure NATs every consumer connection to an IP from your NAT subnet (up to 8 NAT IPs per PLS). Your backends see only those IPs. Each NAT IP has roughly 64K source ports per backend IP:port, so a chatty customer with many short connections can exhaust ports: add NAT IPs before that happens, keep connections pooled, and use TCP keepalives below the ~300 s PLS idle timeout.</li>
<li>Limits to plan around: 1,000 private endpoints per PLS, 8 PLS per Standard LB, 800 PLS per subscription.</li>
</ul>
<p><strong>GCP</strong>: a <em>service attachment</em> publishes an internal load balancer's forwarding rule. Consumers create a PSC endpoint (or backend) that targets it.</p>
<pre>gcloud compute networks subnets create psc-nat-use1 --network=saas-vpc \\
  --region=us-east1 --range=10.250.0.0/24 --purpose=PRIVATE_SERVICE_CONNECT

gcloud compute service-attachments create api-sa --region=us-east1 \\
  --producer-forwarding-rule=api-ilb-fr \\
  --connection-preference=ACCEPT_MANUAL \\
  --consumer-accept-list=cust-a-prod=10,cust-b-prod=5 \\
  --nat-subnets=psc-nat-use1 --enable-proxy-protocol</pre>
<p>The accept list is per consumer project (or network) with a <strong>connection limit</strong>, so one tenant can't burn your NAT subnet. Size the PSC NAT subnet for growth: each accepted endpoint uses one NAT IP by default, a NAT subnet serves only one service attachment, and every NAT IP gives 64,512 source ports.</p>`,
          `<p><strong>Azure</strong>: <em>Private Link Service</em> (PLS) יושב על frontend IP של Load Balancer פנימי מסוג <strong>Standard</strong> (עם backend pool מבוסס NIC; Basic לא נתמך). הלקוח, ב-<em>Entra tenant שלו</em>, יוצר Private Endpoint שמצביע על ה-alias או על ה-resource ID של ה-PLS שלך; הוא נוחת אצלך במצב <code>Pending</code> עד שאתה מאשר.</p>
<pre># the NAT subnet must have PLS network policies disabled
az network vnet subnet update -g rg-saas --vnet-name vnet-saas -n snet-pls-nat \\
  --private-link-service-network-policies Disabled

az network private-link-service create -g rg-saas -n pls-api \\
  --vnet-name vnet-saas --subnet snet-pls-nat \\
  --lb-name lb-api --lb-frontend-ip-configs fe-api \\
  --visibility 3f1c...-cust-a 9e2d...-cust-b \\
  --auto-approval 3f1c...-cust-a \\
  --enable-proxy-protocol true
az network private-link-service show -g rg-saas -n pls-api --query alias -o tsv
# pls-api.6c1d4e5f-....eastus.azure.privatelinkservice

# approve a pending connection from a customer not on the auto-approval list
az network private-link-service connection update -g rg-saas --service-name pls-api \\
  -n cust-b-pe.1a2b3c --connection-status Approved --description "tenant t-0042"</pre>
<ul>
<li><strong>Visibility</strong> קובע אילו subscriptions יכולים למצוא ולבקש (רק RBAC, רשימת subscriptions, או כל מי שיש לו את ה-alias). <strong>Auto-approval</strong> הוא תת-הקבוצה שמדלגת על האישור הידני שלך. הלקוחות שולחים לך את ה-subscription IDs שלהם מחוץ למערכת.</li>
<li><strong>NAT IPs</strong>: ב-Azure כל חיבור של consumer עובר NAT לכתובת מה-NAT subnet שלך (עד 8 כתובות NAT לכל PLS). ה-backends שלך רואים רק את הכתובות האלה. לכל כתובת NAT יש בערך 64K פורטי מקור לכל IP:port של backend, אז לקוח פטפטן עם הרבה חיבורים קצרים יכול לגמור את הפורטים: מוסיפים NAT IPs לפני שזה קורה, מחזיקים connection pool, ומשתמשים ב-TCP keepalives מתחת ל-idle timeout של ה-PLS, שהוא כ-300 שניות.</li>
<li>מגבלות לתכנן סביבן: 1,000 private endpoints לכל PLS, עד 8 PLS לכל Standard LB, ו-800 PLS לכל subscription.</li>
</ul>
<p><strong>GCP</strong>: <em>service attachment</em> מפרסם את ה-forwarding rule של load balancer פנימי. הלקוחות יוצרים PSC endpoint (או backend) שמכוון אליו.</p>
<pre>gcloud compute networks subnets create psc-nat-use1 --network=saas-vpc \\
  --region=us-east1 --range=10.250.0.0/24 --purpose=PRIVATE_SERVICE_CONNECT

gcloud compute service-attachments create api-sa --region=us-east1 \\
  --producer-forwarding-rule=api-ilb-fr \\
  --connection-preference=ACCEPT_MANUAL \\
  --consumer-accept-list=cust-a-prod=10,cust-b-prod=5 \\
  --nat-subnets=psc-nat-use1 --enable-proxy-protocol</pre>
<p>ה-accept list מוגדר לכל project (או network) של לקוח, עם <strong>connection limit</strong>, כך ש-tenant אחד לא יכול לשרוף לך את ה-NAT subnet. תתכנן את גודל ה-NAT subnet של PSC לצמיחה: כל endpoint מאושר תופס כתובת NAT אחת כברירת מחדל, NAT subnet משרת רק service attachment אחד, וכל כתובת NAT נותנת 64,512 פורטי מקור.</p>`
        )
      },
      {
        h: T("Who is calling? Identify the tenant, then authenticate anyway", "מי מתקשר? מזהים את ה-tenant, ובכל זאת מאמתים"),
        body: T(
          `<p>On the provider side, the source IP is <strong>meaningless</strong>: in AWS it's always the private IP of your NLB node (client IP preservation has no effect on PrivateLink traffic), in Azure it's one of your PLS NAT IPs, in GCP one of your PSC NAT IPs. And customer CIDRs overlap anyway. The cloud tells you <em>which endpoint</em> the connection came through in a <strong>Proxy Protocol v2</strong> header, prepended to the TCP stream:</p>
<table>
<tr><th>Cloud</th><th>Enable</th><th>TLV type</th><th>Value</th><th>Map it to</th></tr>
<tr><td>AWS</td><td>target group attribute <code>proxy_protocol_v2.enabled=true</code></td><td><code>0xEA</code> (PP2_TYPE_AWS)</td><td>subtype <code>0x01</code> + the VPC endpoint ID as text, e.g. <code>vpce-0cust123...</code></td><td><code>VpcEndpointId</code> from <code>describe-vpc-endpoint-connections</code></td></tr>
<tr><td>Azure</td><td>PLS <code>--enable-proxy-protocol true</code></td><td><code>0xEE</code> (PP2_TYPE_AZURE)</td><td>subtype <code>0x01</code> + a 4-byte little-endian LinkID</td><td><code>linkIdentifier</code> of the private endpoint connection</td></tr>
<tr><td>GCP</td><td>service attachment <code>--enable-proxy-protocol</code></td><td><code>0xE0</code></td><td>8-byte <code>pscConnectionId</code></td><td>the connection's <code>pscConnectionId</code> on the attachment</td></tr>
</table>
<pre># nginx (1.23.2+): accept PPv2 from the NLB/PLS only, expose the AWS TLV to the app
server {
  listen 8443 ssl proxy_protocol;
  set_real_ip_from 10.20.0.0/16;          # NLB / NAT subnet, never 0.0.0.0/0
  real_ip_header   proxy_protocol;
  location / {
    proxy_set_header X-PL-Endpoint $proxy_protocol_tlv_0xea;   # raw value: 0x01 subtype byte + "vpce-..."
    proxy_pass http://app;
  }
}

# Envoy: proxy_protocol listener filter writes the TLV into dynamic metadata
listener_filters:
- name: envoy.filters.listener.proxy_protocol
  typed_config:
    "@type": type.googleapis.com/envoy.extensions.filters.listener.proxy_protocol.v3.ProxyProtocol
    rules:
    - tlv_type: 0xEA
      on_tlv_present: { key: vpce_id, metadata_namespace: saas.privatelink }</pre>
<p>Strip the subtype byte, look the endpoint ID up in your <code>endpoint_id ⇒ tenant_id</code> table, and attach it to the request. Then <strong>still authenticate at L7</strong> with mTLS or an OAuth/API token, and reject if the token's tenant ≠ the endpoint's tenant. The network path proves which pipe; it doesn't prove which user, and a misapproved endpoint, a shared customer VPC or a bug in your mapping would otherwise become a cross-tenant breach. Tenant isolation inside the app is covered in <a href="#/lesson/pr-tenant-isolation-deep">tenant isolation deep dive</a>.</p>
<blockquote>⚠️ PPv2 is all-or-nothing per listener. Turn it on in the cloud before the proxy parses it and every request fails; turn it on in the proxy first and health checks and requests fail the other way. Health checks also carry a PPv2 header (without client info), so a backend that can't parse it shows "unhealthy" with HTTP 400. On Azure, enabling it on one PLS turns it on for the whole LB backend pool, so every PLS sharing that LB needs it too.</blockquote>`,
          `<p>בצד של ה-provider, כתובת המקור <strong>חסרת משמעות</strong>: ב-AWS זו תמיד הכתובת הפרטית של ה-node של ה-NLB שלך (ל-client IP preservation אין השפעה על תעבורת PrivateLink), ב-Azure זו אחת מכתובות ה-NAT של ה-PLS, וב-GCP אחת מכתובות ה-NAT של PSC. וממילא ה-CIDRs של הלקוחות חופפים. הענן אומר לך <em>דרך איזה endpoint</em> הגיע החיבור ב-header של <strong>Proxy Protocol v2</strong>, שמוצמד לתחילת זרם ה-TCP:</p>
<table>
<tr><th>ענן</th><th>הפעלה</th><th>סוג TLV</th><th>ערך</th><th>ממפים אל</th></tr>
<tr><td>AWS</td><td>ה-attribute של ה-target group, <code>proxy_protocol_v2.enabled=true</code></td><td><code>0xEA</code> (PP2_TYPE_AWS)</td><td>subtype <code>0x01</code> ואחריו ה-ID של ה-VPC endpoint כטקסט, למשל <code>vpce-0cust123...</code></td><td>ה-<code>VpcEndpointId</code> מ-<code>describe-vpc-endpoint-connections</code></td></tr>
<tr><td>Azure</td><td>ב-PLS, <code>--enable-proxy-protocol true</code></td><td><code>0xEE</code> (PP2_TYPE_AZURE)</td><td>subtype <code>0x01</code> ואחריו LinkID של 4 בתים ב-little-endian</td><td>ה-<code>linkIdentifier</code> של ה-private endpoint connection</td></tr>
<tr><td>GCP</td><td>ב-service attachment, <code>--enable-proxy-protocol</code></td><td><code>0xE0</code></td><td><code>pscConnectionId</code> של 8 בתים</td><td>ה-<code>pscConnectionId</code> של החיבור ב-attachment</td></tr>
</table>
<pre># nginx (1.23.2+): accept PPv2 from the NLB/PLS only, expose the AWS TLV to the app
server {
  listen 8443 ssl proxy_protocol;
  set_real_ip_from 10.20.0.0/16;          # NLB / NAT subnet, never 0.0.0.0/0
  real_ip_header   proxy_protocol;
  location / {
    proxy_set_header X-PL-Endpoint $proxy_protocol_tlv_0xea;   # raw value: 0x01 subtype byte + "vpce-..."
    proxy_pass http://app;
  }
}

# Envoy: proxy_protocol listener filter writes the TLV into dynamic metadata
listener_filters:
- name: envoy.filters.listener.proxy_protocol
  typed_config:
    "@type": type.googleapis.com/envoy.extensions.filters.listener.proxy_protocol.v3.ProxyProtocol
    rules:
    - tlv_type: 0xEA
      on_tlv_present: { key: vpce_id, metadata_namespace: saas.privatelink }</pre>
<p>מורידים את בית ה-subtype, מחפשים את ה-ID של ה-endpoint בטבלת <code>endpoint_id ⇒ tenant_id</code> שלך, ומצמידים אותו לבקשה. ואז <strong>עדיין מאמתים ב-L7</strong> עם mTLS או עם token של OAuth או API, ודוחים אם ה-tenant של ה-token שונה מה-tenant של ה-endpoint. המסלול ברשת מוכיח דרך איזה צינור הגיעה הבקשה; הוא לא מוכיח איזה משתמש שלח אותה, ו-endpoint שאושר בטעות, VPC משותף אצל הלקוח או באג במיפוי היו הופכים לדליפה בין tenant-ים. בידוד tenant-ים בתוך האפליקציה מכוסה ב-<a href="#/lesson/pr-tenant-isolation-deep">צלילה לבידוד tenant-ים</a>.</p>
<blockquote>⚠️ PPv2 הוא הכל או כלום לכל listener. מפעילים אותו בענן לפני שה-proxy יודע לפרסר אותו, וכל בקשה נכשלת; מפעילים ב-proxy קודם, וה-health checks והבקשות נכשלים מהכיוון השני. גם ה-health checks מגיעים עם header של PPv2 (בלי פרטי client), אז backend שלא מפרסר אותו נראה unhealthy עם HTTP 400. ב-Azure, הפעלה על PLS אחד מדליקה את זה לכל ה-backend pool של ה-LB, אז כל PLS שחולק את אותו LB צריך את זה גם.</blockquote>`
        )
      },
      {
        h: T("The reverse direction: your SaaS needs the customer's private DB", "הכיוון ההפוך: ה-SaaS שלך צריך את ה-DB הפרטי של הלקוח"),
        body: T(
          `<p>Data platforms, CI, observability and ETL tools must <em>pull</em> from the customer: their private Postgres, an internal API, a Git server. The private link you offer them doesn't help, because it's one-way. Options, from cleanest to last resort:</p>
<table>
<tr><th>Option</th><th>Who builds what</th><th>Good for</th><th>Catch</th></tr>
<tr><td>Customer publishes an endpoint service / PLS; you are the consumer</td><td>Customer: NLB or SLB + endpoint service in front of their DB. You: an interface endpoint / Private Endpoint per customer in your VPC</td><td>A few big customers, any TCP service</td><td>Each customer runs an NLB; you manage hundreds of endpoints, 50 per VPC by default in AWS</td></tr>
<tr><td>AWS VPC Lattice <strong>resource gateway + resource configuration</strong> (launched December 2024)</td><td>Customer: a resource gateway in their VPC and a resource configuration (IP, domain name or RDS ARN), shared with your account through AWS RAM. You: a resource endpoint (VPC endpoint of type Resource) or a service network</td><td>AWS customers exposing one DB or host without building an NLB</td><td>TCP only; AWS-to-AWS; the customer controls sharing and can revoke it in RAM</td></tr>
<tr><td>Azure <strong>managed private endpoints</strong></td><td>Your Azure service runs in a managed VNet and requests a Private Endpoint to the customer's resource; the customer approves it on their resource</td><td>Data Factory, Synapse, Fabric-style integrations</td><td>Only to Private Link-capable resources (or their PLS)</td></tr>
<tr><td><strong>Agent / connector that dials out</strong></td><td>The customer runs your agent inside their network; it opens an outbound TLS or WebSocket tunnel to your control plane and carries your requests</td><td>Any cloud, on-prem, the long tail of customers</td><td>You ship and patch software inside their network; they must trust and monitor it</td></tr>
<tr><td>Site-to-site VPN</td><td>Both sides build IPsec tunnels and routes</td><td>Legacy integrations</td><td>Routes whole networks, CIDRs must not overlap, security reviews hate it: last resort</td></tr>
</table>
<p>The outbound agent pattern is everywhere: Cloudflare Tunnel's <code>cloudflared</code>, self-hosted GitHub/GitLab runners, and most BI/ETL "on-prem gateways". It needs <strong>no inbound firewall rule</strong> at the customer, only egress to your hostname on 443, which is why it wins most security reviews. Design it like a product: mTLS with a per-agent identity, an allowlist of what the agent may reach on the customer side, auto-update, and a health signal you alert on.</p>`,
          `<p>פלטפורמות data, CI, observability וכלי ETL חייבים <em>למשוך</em> מהלקוח: ה-Postgres הפרטי שלו, API פנימי, שרת Git. ה-private link שאתה מציע לו לא עוזר כאן, כי הוא חד-כיווני. האפשרויות, מהנקייה ביותר ועד המוצא האחרון:</p>
<table>
<tr><th>אפשרות</th><th>מי בונה מה</th><th>מתאים ל</th><th>המלכוד</th></tr>
<tr><td>הלקוח מפרסם endpoint service או PLS, ואתה ה-consumer</td><td>הלקוח: NLB או SLB ו-endpoint service מול ה-DB שלו. אתה: interface endpoint או Private Endpoint לכל לקוח ב-VPC שלך</td><td>מעט לקוחות גדולים, כל שירות TCP</td><td>כל לקוח מריץ NLB; אתה מנהל מאות endpoints, וב-AWS ברירת המחדל היא 50 לכל VPC</td></tr>
<tr><td><strong>resource gateway ו-resource configuration</strong> של AWS VPC Lattice (הושק בדצמבר 2024)</td><td>הלקוח: resource gateway ב-VPC שלו ו-resource configuration (IP, שם domain או ARN של RDS), שמשותף ל-account שלך דרך AWS RAM. אתה: resource endpoint (VPC endpoint מסוג Resource) או service network</td><td>לקוחות AWS שחושפים DB או host אחד בלי לבנות NLB</td><td>רק TCP; רק AWS מול AWS; הלקוח שולט בשיתוף ויכול לבטל אותו ב-RAM</td></tr>
<tr><td><strong>Managed private endpoints</strong> של Azure</td><td>השירות שלך ב-Azure רץ ב-managed VNet ומבקש Private Endpoint למשאב של הלקוח; הלקוח מאשר אותו על המשאב שלו</td><td>אינטגרציות בסגנון Data Factory, Synapse ו-Fabric</td><td>רק למשאבים שתומכים ב-Private Link (או ל-PLS שלהם)</td></tr>
<tr><td><strong>Agent או connector שמתקשר החוצה</strong></td><td>הלקוח מריץ את ה-agent שלך בתוך הרשת שלו; הוא פותח tunnel יוצא של TLS או WebSocket ל-control plane שלך ומעביר דרכו את הבקשות שלך</td><td>כל ענן, on-prem, והזנב הארוך של הלקוחות</td><td>אתה שולח ומעדכן תוכנה בתוך הרשת שלו; הוא צריך לסמוך עליה ולנטר אותה</td></tr>
<tr><td>Site-to-site VPN</td><td>שני הצדדים בונים tunnels של IPsec ו-routes</td><td>אינטגרציות legacy</td><td>מנתב רשתות שלמות, ה-CIDRs אסור שיחפפו, וצוותי security שונאים את זה: מוצא אחרון</td></tr>
</table>
<p>תבנית ה-agent היוצא נמצאת בכל מקום: <code>cloudflared</code> של Cloudflare Tunnel, runners של GitHub או GitLab ב-self-hosted, ורוב ה-"on-prem gateways" של כלי BI ו-ETL. היא <strong>לא דורשת שום חוק inbound ב-firewall</strong> של הלקוח, רק יציאה ל-hostname שלך ב-443, ולכן היא עוברת את רוב ה-security reviews. תתכנן אותה כמו מוצר: mTLS עם זהות לכל agent, רשימה מותרת של מה שה-agent יכול להגיע אליו אצל הלקוח, עדכון אוטומטי, ו-health signal שיש עליו alert.</p>`
        )
      },
      {
        h: T("Production: 300 enterprise customers, three Regions", "פרודקשן: 300 לקוחות enterprise בשלושה Regions"),
        body: T(
          `<p>A B2B API with 300 enterprise tenants, most on AWS, about 40 on Azure. Layout:</p>
<ul>
<li><strong>One endpoint service per Region</strong> (<code>us-east-1</code>, <code>eu-west-1</code>, <code>ap-southeast-2</code>), each on its own NLB spanning every AZ ID, all with the same private DNS name <code>api.acme-saas.com</code> verified once per service. Customers in other Regions use cross-Region endpoints only until a local service exists. One PLS per Azure region on a dedicated Standard LB.</li>
<li><strong>Onboarding is code, not a ticket.</strong> Customer submits account ID ⇒ automation adds it to allowed principals ⇒ the customer creates the endpoint ⇒ an EventBridge rule on the endpoint service's connection notification (SNS) triggers a Lambda that checks <code>VpcEndpointOwner</code> against the tenant record, accepts, and writes <code>vpce-… ⇒ tenant_id</code> to the mapping table ⇒ the proxy reloads the map. Same flow on Azure with the PLS connection and its <code>linkIdentifier</code>.</li>
<li><strong>Offboarding</strong>: reject the endpoint connection, remove the principal, delete the mapping. A churned customer's endpoint that still says <code>available</code> is a live door.</li>
</ul>
<p><strong>Quotas and limits to watch</strong> (dashboards plus alerts at 70%):</p>
<ul>
<li>NLB: with client IP preservation off (always the case for PrivateLink), about <strong>55,000 simultaneous connections per target IP:port</strong>; past that you get port allocation errors. Scale out targets, not just instance size. Watch <code>PortAllocationErrorCount</code>.</li>
<li>Endpoint bandwidth: 10 Gbps per AZ per endpoint, auto-scaling to 100 Gbps.</li>
<li>Azure: 1,000 private endpoints per PLS (one customer with 20 VNets uses 20), 8 NAT IPs per PLS, SNAT ports per NAT IP.</li>
<li>GCP: per-project connection limits in the accept list and free IPs in the PSC NAT subnet.</li>
<li>Your own side for the reverse direction: interface endpoints per VPC (50 by default in AWS) when you are the consumer to customer services.</li>
</ul>
<blockquote>💡 Real world: give customers a self-check page. It shows the endpoint state you see (<code>pendingAcceptance</code>, <code>available</code>), the tenant it's mapped to, the last request seen through it, and a <code>dig</code>/<code>curl</code> snippet for them to run. It cuts private-connectivity tickets by more than half.</blockquote>`,
          `<p>API מסוג B2B עם 300 tenant-ים של enterprise, רובם על AWS, וכ-40 על Azure. המבנה:</p>
<ul>
<li><strong>Endpoint service אחד לכל Region</strong> (<code>us-east-1</code>, <code>eu-west-1</code>, <code>ap-southeast-2</code>), כל אחד על NLB משלו שפרוס על כל ה-AZ IDs, כולם עם אותו private DNS name, <code>api.acme-saas.com</code>, שמאומת פעם אחת לכל שירות. לקוחות ב-Regions אחרים משתמשים ב-endpoints מסוג cross-Region רק עד שיש שירות מקומי. ב-Azure יש PLS אחד לכל region, על Standard LB ייעודי.</li>
<li><strong>Onboarding הוא קוד, לא ticket.</strong> הלקוח שולח account ID ← האוטומציה מוסיפה אותו ל-allowed principals ← הלקוח יוצר את ה-endpoint ← חוק ב-EventBridge על ה-connection notification (SNS) של ה-endpoint service מפעיל Lambda שבודקת את <code>VpcEndpointOwner</code> מול רשומת ה-tenant, מאשרת, וכותבת <code>vpce-… ⇒ tenant_id</code> לטבלת המיפוי ← ה-proxy טוען מחדש את המפה. אותה זרימה ב-Azure, עם ה-PLS connection וה-<code>linkIdentifier</code> שלו.</li>
<li><strong>Offboarding</strong>: דוחים את ה-endpoint connection, מסירים את ה-principal, מוחקים את המיפוי. Endpoint של לקוח שעזב ועדיין במצב <code>available</code> הוא דלת פתוחה.</li>
</ul>
<p><strong>Quotas ומגבלות שצריך לעקוב אחריהן</strong> (dashboards ו-alerts ב-70%):</p>
<ul>
<li>NLB: כש-client IP preservation כבוי (וזה תמיד המצב ב-PrivateLink), בערך <strong>55,000 חיבורים בו-זמניים לכל IP:port של target</strong>; מעבר לזה מקבלים port allocation errors. מוסיפים targets, לא רק מגדילים instance. עוקבים אחרי <code>PortAllocationErrorCount</code>.</li>
<li>רוחב פס של endpoint: 10 Gbps לכל AZ לכל endpoint, עם scaling אוטומטי עד 100 Gbps.</li>
<li>Azure: 1,000 private endpoints לכל PLS (לקוח עם 20 VNets תופס 20), 8 כתובות NAT לכל PLS, ופורטי SNAT לכל כתובת NAT.</li>
<li>GCP: מגבלות החיבורים לכל project ב-accept list, וכתובות פנויות ב-NAT subnet של PSC.</li>
<li>הצד שלך בכיוון ההפוך: interface endpoints לכל VPC (ב-AWS ברירת המחדל היא 50) כשאתה ה-consumer של שירותים אצל לקוחות.</li>
</ul>
<blockquote>💡 מהשטח: תן ללקוחות דף בדיקה עצמית. הוא מראה את מצב ה-endpoint כפי שאתה רואה אותו (<code>pendingAcceptance</code>, <code>available</code>), את ה-tenant שהוא ממופה אליו, את הבקשה האחרונה שעברה דרכו, וקטע <code>dig</code> ו-<code>curl</code> שהלקוח מריץ אצלו. זה מוריד את ה-tickets על חיבור פרטי ביותר מחצי.</blockquote>`
        )
      }
    ],
    diagram: `  CUSTOMER VPC 10.0.0.0/16 (overlaps, fine)          PROVIDER VPC 10.0.0.0/16
  [app] --dns api.acme-saas.com--> 10.0.5.12
     |                                                    PPv2 header: TLV 0xEA = vpce-0cust123
     +--443--> [interface endpoint ENI 10.0.5.12] ===PrivateLink===> [NLB] --> [proxy: vpce -> tenant t-0042]
                                                                                   |
                                                                                   +--> [API: verify mTLS/token tenant == t-0042]
  provider -> customer: NOT through this link. Use customer's endpoint service / Lattice resource config /
  Azure managed PE / outbound agent tunnel / VPN (last resort)`,
    handsOn: [
      { cmd: "aws ec2 describe-vpc-endpoint-connections --filters Name=service-id,Values=vpce-svc-0abc --query 'VpcEndpointConnections[].[VpcEndpointId,VpcEndpointOwner,VpcEndpointState]' --output table", what: T("Inventory every customer endpoint on your service. Anything pendingAcceptance is a waiting customer; anything available whose owner isn't in your tenant table is a problem.", "מלאי של כל ה-endpoints של הלקוחות על השירות שלך. כל מה שב-pendingAcceptance זה לקוח שמחכה; כל מה שב-available והבעלים שלו לא בטבלת ה-tenant-ים שלך זו בעיה.") },
      { cmd: "aws ec2 describe-vpc-endpoint-services --service-names com.amazonaws.vpce.us-east-1.vpce-svc-0abc --query 'ServiceDetails[0].[AvailabilityZones,PrivateDnsNameVerificationState]'", what: T("Run it from a customer-side account: it lists the AZ names (in that account's mapping) where an endpoint can be placed, and whether private DNS is verified.", "להריץ מ-account בצד של הלקוח: זה מראה את שמות ה-AZs (במיפוי של ה-account הזה) שבהם אפשר לשים endpoint, והאם ה-private DNS מאומת.") },
      { cmd: "aws elbv2 modify-target-group-attributes --target-group-arn <tg-arn> --attributes Key=proxy_protocol_v2.enabled,Value=true", what: T("Turn on PPv2, but only after the proxy listener accepts it. Then watch target health: 400 on health checks means the target can't parse the header.", "מפעילים PPv2, אבל רק אחרי שה-listener של ה-proxy מקבל אותו. אחר כך עוקבים אחרי ה-target health: 400 ב-health checks אומר שה-target לא מפרסר את ה-header.") },
      { cmd: "az network private-link-service show -g rg-saas -n pls-api --query 'privateEndpointConnections[].{name:name,state:privateLinkServiceConnectionState.status,link:linkIdentifier}' -o table", what: T("Azure: list connections with their approval state and linkIdentifier, the value you'll see in TLV 0xEE.", "Azure: רשימת החיבורים עם מצב האישור וה-linkIdentifier, הערך שתראה ב-TLV מסוג 0xEE.") },
      { cmd: "gcloud compute service-attachments describe api-sa --region=us-east1 --format='table(connectedEndpoints[].endpoint,connectedEndpoints[].pscConnectionId,connectedEndpoints[].status)'", what: T("GCP: see each consumer endpoint, its pscConnectionId and whether it's ACCEPTED or PENDING.", "GCP: רואים כל endpoint של לקוח, את ה-pscConnectionId שלו, והאם הוא ACCEPTED או PENDING.") }
    ],
    mnemonic: T(
      "\"Publish, approve, map, verify\": publish one service per Region, approve each endpoint, map endpoint ID to tenant from PPv2, verify identity at L7. The pipe tells you where, never who.",
      "\"Publish, approve, map, verify\": מפרסמים שירות אחד לכל Region, מאשרים כל endpoint, ממפים את ה-ID של ה-endpoint ל-tenant מתוך PPv2, ומאמתים זהות ב-L7. הצינור אומר מאיפה, אף פעם לא מי."
    ),
    pitfalls: [
      T("Enabling Proxy Protocol v2 on the target group or PLS before the backend parses it (or the other way round): every request and every health check fails, the whole service goes unhealthy at once. Roll out parsing first, with the listener tolerating both only during migration on a separate port.", "להפעיל Proxy Protocol v2 על ה-target group או על ה-PLS לפני שה-backend מפרסר אותו (או להפך): כל בקשה וכל health check נכשלים, וכל השירות הופך ל-unhealthy בבת אחת. קודם מפרסים את הפרסור, עם listener נפרד על פורט אחר שמקבל את שתי הצורות רק בזמן המעבר."),
      T("Deploying the NLB in only two AZs: customers whose subnets map to other AZ IDs can't create endpoints there, and the error they see is about their subnet, not your NLB. Cover every AZ ID in the Region and publish the list in AZ IDs, not names.", "לפרוס את ה-NLB רק בשני AZs: לקוחות שה-subnets שלהם ממופים ל-AZ IDs אחרים לא יכולים ליצור שם endpoints, והשגיאה שהם רואים מדברת על ה-subnet שלהם, לא על ה-NLB שלך. מכסים כל AZ ID ב-Region ומפרסמים את הרשימה ב-AZ IDs, לא בשמות."),
      T("Auto-accepting everything (acceptance off, allowed principal '*', Azure visibility 'anyone with alias' plus auto-approval): any AWS account or Azure subscription can open a private door into your service, and your tenant mapping has no entry for it.", "לאשר הכל אוטומטית (acceptance כבוי, allowed principal מסוג '*', ב-Azure visibility של 'כל מי שיש לו alias' ביחד עם auto-approval): כל AWS account או Azure subscription יכולים לפתוח דלת פרטית לשירות שלך, ולמיפוי ה-tenant-ים שלך אין להם רשומה."),
      T("Skipping private DNS verification: customers can't enable private DNS, connect to vpce-...amazonaws.com names, and hit TLS hostname mismatches or disable certificate checks.", "לדלג על אימות ה-private DNS: הלקוחות לא יכולים להפעיל private DNS, מתחברים לשמות של vpce-...amazonaws.com, ונתקלים ב-hostname mismatch של TLS או מכבים בדיקת תעודות."),
      T("Trusting the private path as authentication. The endpoint ID tells you which pipe; without mTLS or tokens checked against that tenant, one misapproved endpoint is a cross-tenant breach.", "לסמוך על המסלול הפרטי בתור אימות. ה-ID של ה-endpoint אומר לך איזה צינור; בלי mTLS או tokens שנבדקים מול אותו tenant, endpoint אחד שאושר בטעות הוא דליפה בין tenant-ים.")
    ],
    interview: [
      {
        q: T("Your SaaS is exposed via PrivateLink to 300 customers. How does a request reaching your API know which tenant it belongs to?", "ה-SaaS שלך חשוף דרך PrivateLink ל-300 לקוחות. איך בקשה שמגיעה ל-API שלך יודעת לאיזה tenant היא שייכת?"),
        a: T("Not by source IP: PrivateLink traffic arrives from the NLB's private IPs and customer CIDRs overlap. Enable Proxy Protocol v2 on the target group; the proxy reads TLV 0xEA (the VPC endpoint ID), strips the 0x01 subtype byte, and looks it up in an endpoint-to-tenant table written when we accepted the connection. That's a routing hint and a guard, not authentication: the request still carries mTLS or an OAuth token, and we reject when the token's tenant doesn't match the endpoint's tenant. On Azure the same idea uses TLV 0xEE with the LinkID, on GCP the pscConnectionId in 0xE0.", "לא לפי כתובת מקור: תעבורת PrivateLink מגיעה מהכתובות הפרטיות של ה-NLB, וה-CIDRs של הלקוחות חופפים. מפעילים Proxy Protocol v2 על ה-target group; ה-proxy קורא את TLV מסוג 0xEA (ה-ID של ה-VPC endpoint), מוריד את בית ה-subtype 0x01, ומחפש אותו בטבלת endpoint ל-tenant שנכתבה כשאישרנו את החיבור. זה רמז לניתוב ושכבת הגנה, לא אימות: הבקשה עדיין נושאת mTLS או token של OAuth, ודוחים אם ה-tenant של ה-token לא תואם ל-tenant של ה-endpoint. ב-Azure זה אותו רעיון עם TLV מסוג 0xEE וה-LinkID, וב-GCP עם ה-pscConnectionId ב-0xE0.")
      },
      {
        q: T("A customer wants your ETL SaaS to read their private RDS without exposing it to the internet. What do you offer?", "לקוח רוצה שה-SaaS של ה-ETL שלך יקרא מה-RDS הפרטי שלו בלי לחשוף אותו לאינטרנט. מה אתה מציע?"),
        a: T("The PrivateLink they use to reach us doesn't help: it's one-way. On AWS, the lightest option is a VPC Lattice resource gateway plus a resource configuration for the RDS ARN, shared to our account via RAM; we create a resource endpoint and connect privately, and they can revoke it any time. Alternatives: they put an NLB plus endpoint service in front of the DB and we're the consumer, or they run our outbound connector, which needs no inbound rules and works for on-prem too. Site-to-site VPN only as a last resort, since it routes whole networks and needs non-overlapping CIDRs. In all cases we authenticate to the DB with a dedicated least-privilege user.", "ה-PrivateLink שהוא משתמש בו כדי להגיע אלינו לא עוזר: הוא חד-כיווני. ב-AWS, האפשרות הכי קלה היא resource gateway של VPC Lattice עם resource configuration ל-ARN של ה-RDS, שמשותף ל-account שלנו דרך RAM; אנחנו יוצרים resource endpoint ומתחברים בפרטיות, והוא יכול לבטל את זה מתי שהוא רוצה. חלופות: הוא שם NLB ו-endpoint service מול ה-DB ואנחנו ה-consumer, או שהוא מריץ את ה-connector היוצא שלנו, שלא צריך חוקי inbound ועובד גם ל-on-prem. Site-to-site VPN רק כמוצא אחרון, כי הוא מנתב רשתות שלמות ודורש CIDRs שלא חופפים. בכל המקרים מתחברים ל-DB עם user ייעודי עם הרשאות מינימליות.")
      },
      {
        q: T("Why is PrivateLink acceptable to security teams that reject VPC peering with vendors?", "למה צוותי security שפוסלים VPC peering עם ספקים מקבלים PrivateLink?"),
        a: T("Peering connects networks: routes in both directions, CIDRs must not overlap, and the vendor could reach anything the route tables allow. PrivateLink exposes one service as an ENI in the customer's VPC; connections can only be initiated from the consumer side, the customer controls the endpoint's security group and can delete it, and nothing else in either network is reachable.", "Peering מחבר רשתות: routes לשני הכיוונים, ה-CIDRs אסור שיחפפו, והספק יכול להגיע לכל מה שה-route tables מרשים. PrivateLink חושף שירות אחד כ-ENI ב-VPC של הלקוח; חיבורים נפתחים רק מצד ה-consumer, הלקוח שולט ב-security group של ה-endpoint ויכול למחוק אותו, ושום דבר אחר בשתי הרשתות לא נגיש.")
      }
    ],
    quiz: [
      {
        q: T("Behind your AWS endpoint service, the app logs show every request coming from 10.20.x.x. What are those addresses?", "מאחורי ה-endpoint service שלך ב-AWS, הלוגים של האפליקציה מראים שכל הבקשות מגיעות מ-10.20.x.x. מה הכתובות האלה?"),
        options: [T("The customers' real client IPs", "כתובות ה-client האמיתיות של הלקוחות"), T("The private IPs of your NLB nodes; read the Proxy Protocol v2 header for the endpoint ID", "הכתובות הפרטיות של ה-nodes של ה-NLB שלך; קוראים את ה-header של Proxy Protocol v2 כדי לקבל את ה-ID של ה-endpoint"), T("The customers' NAT gateway IPs", "כתובות ה-NAT gateway של הלקוחות"), T("A misconfiguration: enable client IP preservation to fix it", "הגדרה שגויה: מפעילים client IP preservation כדי לתקן")],
        answer: 1,
        explain: T("PrivateLink traffic always arrives from the NLB's private IPs; client IP preservation has no effect on it. Proxy Protocol v2 carries the source and TLV 0xEA with the VPC endpoint ID.", "תעבורת PrivateLink תמיד מגיעה מהכתובות הפרטיות של ה-NLB; ל-client IP preservation אין עליה השפעה. Proxy Protocol v2 נושא את המקור ואת TLV מסוג 0xEA עם ה-ID של ה-VPC endpoint.")
      },
      {
        q: T("Right after enabling proxy_protocol_v2 on the target group, all targets turn unhealthy with HTTP 400. Why?", "מיד אחרי שהפעלת proxy_protocol_v2 על ה-target group, כל ה-targets הופכים ל-unhealthy עם HTTP 400. למה?"),
        options: [T("PrivateLink doesn't support health checks", "PrivateLink לא תומך ב-health checks"), T("Health checks now carry a PPv2 header the backend can't parse", "ה-health checks נושאים עכשיו header של PPv2 שה-backend לא יודע לפרסר"), T("The NLB needs a restart", "צריך לעשות restart ל-NLB"), T("The customer's security group blocks health checks", "ה-security group של הלקוח חוסם health checks")],
        answer: 1,
        explain: T("With PPv2 enabled, health check connections also start with the binary header. Enable proxy_protocol on the listener (nginx/Envoy) first.", "כש-PPv2 דלוק, גם חיבורי ה-health check מתחילים עם ה-header הבינארי. קודם מפעילים proxy_protocol על ה-listener ב-nginx או ב-Envoy.")
      },
      {
        q: T("A customer can't create an interface endpoint to your service in their subnet in 'us-east-1a'. Most likely cause?", "לקוח לא מצליח ליצור interface endpoint לשירות שלך ב-subnet שלו ב-'us-east-1a'. מה הסיבה הסבירה?"),
        options: [T("Cross-Region access is off", "גישת cross-Region כבויה"), T("Their 'us-east-1a' maps to an AZ ID where your NLB has no subnet", "ה-'us-east-1a' שלו ממופה ל-AZ ID שבו אין ל-NLB שלך subnet"), T("Private DNS isn't verified", "ה-private DNS לא מאומת"), T("Their CIDR overlaps yours", "ה-CIDR שלו חופף לשלך")],
        answer: 1,
        explain: T("AZ names are shuffled per account; the service is only offered in the AZ IDs your NLB covers. Overlapping CIDRs are fine with PrivateLink.", "שמות ה-AZs מעורבבים לכל account; השירות מוצע רק ב-AZ IDs שה-NLB שלך מכסה. CIDRs חופפים לא מפריעים ל-PrivateLink.")
      },
      {
        q: T("In Azure Private Link Service, what is the difference between visibility and auto-approval?", "ב-Azure Private Link Service, מה ההבדל בין visibility ל-auto-approval?"),
        options: [T("They're the same list", "זו אותה רשימה"), T("Visibility controls who can find and request a connection; auto-approval is the subset that's connected without manual approval", "Visibility קובע מי יכול למצוא ולבקש חיבור; auto-approval היא תת-הקבוצה שמתחברת בלי אישור ידני"), T("Visibility controls NAT IPs; auto-approval controls DNS", "Visibility קובע את כתובות ה-NAT; auto-approval קובע את ה-DNS"), T("Auto-approval is for the provider's own subscriptions only", "Auto-approval מיועד רק ל-subscriptions של ה-provider עצמו")],
        answer: 1,
        explain: T("Auto-approval is a subset of visibility. Requests from visible but not auto-approved subscriptions land as Pending for you to approve.", "Auto-approval הוא תת-קבוצה של visibility. בקשות מ-subscriptions שרואים את השירות אבל לא ברשימת ה-auto-approval נוחתות במצב Pending ומחכות לאישור שלך.")
      },
      {
        q: T("Your SaaS must query a customer's private Postgres on-prem. Which option needs no inbound firewall change at the customer?", "ה-SaaS שלך צריך לשאול Postgres פרטי של לקוח ב-on-prem. איזו אפשרות לא דורשת שום שינוי inbound ב-firewall של הלקוח?"),
        options: [T("Reuse the customer's private endpoint to your service in reverse", "להשתמש ב-private endpoint של הלקוח לשירות שלך בכיוון ההפוך"), T("An agent in the customer's network that opens an outbound TLS tunnel to you", "Agent ברשת של הלקוח שפותח אליך tunnel יוצא של TLS"), T("Site-to-site VPN", "Site-to-site VPN"), T("An IP allowlist on their firewall", "IP allowlist ב-firewall שלהם")],
        answer: 1,
        explain: T("Private endpoints are one-way, VPN and allowlists need inbound rules. An outbound connector (like cloudflared or self-hosted runners) only needs egress on 443.", "Private endpoints הם חד-כיווניים, ו-VPN ו-allowlists דורשים חוקי inbound. Connector יוצא (כמו cloudflared או runners ב-self-hosted) צריך רק יציאה ב-443.")
      }
    ],
    related: ["iso-5-private-access", "net-hybrid-connectivity", "aws-networking-edge", "pr-multi-tenancy", "pr-tenant-isolation-deep", "iso-6-l7-and-identity", "net-nat-conntrack"]
  });
})();
