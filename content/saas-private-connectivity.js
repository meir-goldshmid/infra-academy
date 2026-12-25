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
    intro: T(
      `<p>Your SaaS is about to sign its biggest customer, a bank. The contract is almost ready when the bank's security review comes back with one red line: "No traffic to your service over the public internet." Your API has a public address and has worked that way for years. The sales team asks if it can be ready in two weeks.</p>
<p>It can. All three big clouds let you publish a service privately, so that a customer reaches it from inside their own network. But the usual explanations are written for the customer. This lesson is about your side, the <strong>provider's</strong>: what to build, how to approve a customer, how to know who's calling when every request arrives from the same address, and what to do when <em>you</em> need to reach something inside the customer's network.</p>
<p>By the end you'll be able to answer the bank, publish the service on AWS, Azure or GCP, and turn the second customer's onboarding into code.</p>`,
      `<p>ה-SaaS שלך עומד לחתום עם הלקוח הכי גדול שלו, בנק. החוזה כמעט מוכן, ואז ה-security review של הבנק חוזר עם שורה אדומה אחת: "אין תעבורה לשירות שלכם דרך האינטרנט הציבורי." ל-API שלך יש כתובת ציבורית, והוא עובד ככה כבר שנים. צוות המכירות שואל אם זה יכול להיות מוכן תוך שבועיים.</p>
<p>אפשר. כל שלושת העננים הגדולים נותנים לפרסם שירות באופן פרטי, כך שהלקוח מגיע אליו מתוך הרשת שלו. אבל ההסברים הרגילים כתובים בשביל הלקוח. השיעור הזה עוסק בצד שלך, הצד של ה-<strong>provider</strong>: מה בונים, איך מאשרים לקוח, איך יודעים מי קורא כשכל הבקשות מגיעות מאותה כתובת, ומה עושים כש<em>אתה</em> צריך להגיע למשהו בתוך הרשת של הלקוח.</p>
<p>בסוף תדע לענות לבנק, לפרסם את השירות ב-AWS, ב-Azure או ב-GCP, ולהפוך את ה-onboarding של הלקוח השני לקוד.</p>`
    ),
    analogy: T(
      "You run a bank's vault service. Instead of making every corporate client drive to your public front door, you install a private pneumatic tube from each client's office straight into your mailroom. Each tube is stamped with its own serial number, so the mailroom knows which client sent a capsule, even though every capsule arrives through the same wall. You still open each capsule and check the signature inside: the tube proves where it came from, not who wrote it. And the tubes only blow one way; if you need to send something back into the client's building, you need a different tube that the client installs for you.",
      "אתה מפעיל שירות כספות. במקום שכל לקוח עסקי יגיע לדלת הראשית הציבורית שלך, אתה מתקין צינור שואב פרטי מהמשרד של כל לקוח ישר לחדר הדואר שלך. כל צינור מוטבע במספר סידורי משלו, כך שחדר הדואר יודע איזה לקוח שלח את הקפסולה, למרות שכל הקפסולות נכנסות דרך אותו קיר. ועדיין פותחים כל קפסולה ובודקים את החתימה בפנים: הצינור מוכיח מאיפה היא באה, לא מי כתב אותה. והצינורות נושבים רק בכיוון אחד; אם אתה צריך לשלוח משהו חזרה לבניין של הלקוח, צריך צינור אחר שהלקוח מתקין בשבילך."
    ),
    sections: [
      {
        h: T("What the bank is asking for, and why it works in one direction", "מה הבנק מבקש, ולמה זה עובד בכיוון אחד"),
        body: T(
          `<p>The bank wants a <strong>private endpoint</strong>: a network interface with a private IP inside <em>their</em> VPC, that leads to your service and to nothing else. (How it looks from their side is covered in <a href="#/lesson/iso-5-private-access">isolation step 5</a> and in <a href="#/lesson/net-hybrid-connectivity">connecting networks</a>.) It isn't stubbornness. It solves four real problems for them:</p>
<ul>
<li><strong>There's no path to the internet at all.</strong> Their workloads run in subnets with no NAT and no IGW, so an endpoint in their own VPC is the only way out to you.</li>
<li><strong>No IP allowlists.</strong> Your public IPs change, theirs are shared NAT addresses, and such lists go stale. An endpoint is a resource that they own, governed by their own security groups and policies.</li>
<li><strong>Overlapping addresses don't matter.</strong> Both networks can be <code>10.0.0.0/16</code>. Nothing is routed between them, because the cloud translates addresses (NAT) at the border.</li>
<li><strong>Compliance.</strong> PCI, HIPAA and many regulators accept "traffic stays on the cloud's backbone" as a control, and auditors ask for it by name.</li>
</ul>
<p>An endpoint works <strong>in one direction, by design</strong>. The customer opens a TCP connection and your service answers on it. You <em>can't</em> open one back: there's no route, and none of their addresses is reachable for you. That's exactly why security teams approve it. It exposes one service and not a network. Keep it in mind, because in section 5 it becomes our problem.</p>
<p>The bank also has offices and a datacenter. To them the endpoint is just another IP in the VPC, so they reach it over their own Direct Connect, ExpressRoute or VPN. What they have to get right is <strong>DNS</strong>: the on-prem resolvers must forward your hostname to a resolver that sees the private zone, meaning a Route 53 Resolver inbound endpoint or an Azure DNS Private Resolver. Write this in your onboarding guide, since "works from the VPC, times out from the office" will be your most common support ticket.</p>
<p>Now let's build your side, starting with AWS.</p>`,
          `<p>הבנק רוצה <strong>private endpoint</strong>: ממשק רשת עם IP פרטי בתוך ה-VPC <em>שלו</em>, שמוביל לשירות שלך ולשום דבר אחר. (איך זה נראה מהצד שלו מוסבר ב-<a href="#/lesson/iso-5-private-access">שלב 5 בבידוד</a> וב-<a href="#/lesson/net-hybrid-connectivity">חיבור רשתות</a>.) זו לא עקשנות. זה פותר לו ארבע בעיות אמיתיות:</p>
<ul>
<li><strong>אין לו בכלל נתיב לאינטרנט.</strong> ה-workloads שלו רצים ב-subnets בלי NAT ובלי IGW, ולכן endpoint ב-VPC שלו הוא הדרך היחידה להגיע אליך.</li>
<li><strong>בלי IP allowlists.</strong> כתובות ה-IP הציבוריות שלך משתנות, שלו הן כתובות NAT משותפות, ורשימות כאלה מתיישנות. endpoint הוא משאב בבעלותו, שנשלט על ידי ה-security groups וה-policies שלו.</li>
<li><strong>כתובות חופפות לא מפריעות.</strong> שתי הרשתות יכולות להיות <code>10.0.0.0/16</code>. שום דבר לא מנותב ביניהן, כי הענן מתרגם כתובות (NAT) בגבול.</li>
<li><strong>Compliance.</strong> PCI, HIPAA ורגולטורים רבים מקבלים "התעבורה נשארת על ה-backbone של הענן" בתור control, ומבקרים שואלים על זה בשם.</li>
</ul>
<p>endpoint עובד <strong>בכיוון אחד, וזה בכוונה</strong>. הלקוח פותח חיבור TCP, והשירות שלך עונה עליו. אתה <em>לא יכול</em> לפתוח חיבור חזרה: אין route, ואף כתובת של הלקוח לא נגישה לך. בדיוק בגלל זה צוותי security מאשרים את זה. זה חושף שירות אחד ולא רשת. זכור את זה, כי בחלק 5 זה יהפוך לבעיה שלנו.</p>
<p>לבנק יש גם משרדים ו-datacenter. מבחינתם ה-endpoint הוא עוד IP ב-VPC, ולכן הם מגיעים אליו דרך ה-Direct Connect, ה-ExpressRoute או ה-VPN שלהם. מה שהם חייבים לעשות נכון הוא <strong>DNS</strong>: ה-resolvers ב-on-prem צריכים להעביר את ה-hostname שלך ל-resolver שרואה את ה-private zone, כלומר inbound endpoint של Route 53 Resolver או Azure DNS Private Resolver. כתוב את זה במדריך ה-onboarding שלך, כי "עובד מה-VPC, נותן timeout מהמשרד" יהיה ה-ticket הכי נפוץ שתקבל.</p>
<p>עכשיו נבנה את הצד שלך, ונתחיל ב-AWS.</p>`
        )
      },
      {
        h: T("AWS: an endpoint service behind an NLB", "AWS: endpoint service מאחורי NLB"),
        body: T(
          `<p>On AWS you put the service behind an <strong>internal Network Load Balancer</strong> and create a <strong>VPC endpoint service</strong> on top of it. (A Gateway Load Balancer is possible too, but it's meant for inline appliances and not for APIs.) The endpoint service gets a name such as <code>com.amazonaws.vpce.us-east-1.vpce-svc-0abc...</code>, and each customer creates an <em>interface endpoint</em> to that name.</p>
<p>The commands below go through the whole life of the first customer: publish, allow, prove the domain, accept. Notice that the customer has to pass two separate gates:</p>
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
<p>The two gates are different. <strong>Allowed principals</strong> decide who may <em>see the service and ask</em>. <strong>Acceptance</strong> decides who is really <em>connected</em>. Use both.</p>
<p>The step in the middle, the TXT record, proves that you own <code>api.acme-saas.com</code>. Until it's verified, customers can't turn on <strong>private DNS</strong>. They have to use the long <code>vpce-...vpce.amazonaws.com</code> names, and those don't match your TLS certificate.</p>
<p>Then there are <strong>Availability Zones</strong>. A customer can put an endpoint only in zones where your NLB has a subnet. This is confusing in practice, because zone <em>names</em> are shuffled between accounts: your <code>us-east-1a</code> may not be theirs (see <a href="#/lesson/aws-networking-edge">AWS networking at scale</a>). Talk in AZ IDs. If your NLB is in <code>use1-az1</code>, <code>use1-az2</code> and <code>use1-az4</code>, and the customer's subnet is in <code>use1-az6</code>, that subnet can't host an endpoint. Cover every AZ ID that you can.</p>
<p>What about a customer in another Region? Since November 2024 there's <strong>cross-Region</strong> access: with <code>--supported-regions</code>, a customer in <code>us-east-2</code> can create an endpoint to your service in <code>us-east-1</code>. It needs the <code>vpce:AllowMultiRegion</code> permission, works only for services shared through PrivateLink, and isn't supported on an NLB with a custom TCP idle timeout or in a few zones (such as <code>use1-az3</code>). AWS also does <em>not</em> fail over between Regions for you. So treat it as a longer reach and not as DR, and run a service in each Region where you have real customers.</p>
<p>The bank is connected on AWS. The next customer is on Azure, and the one after that is on GCP.</p>`,
          `<p>ב-AWS שמים את השירות מאחורי <strong>Network Load Balancer פנימי</strong>, ויוצרים מעליו <strong>VPC endpoint service</strong>. (אפשר גם Gateway Load Balancer, אבל הוא מיועד ל-appliances שיושבים בנתיב ולא ל-APIs.) ה-endpoint service מקבל שם כמו <code>com.amazonaws.vpce.us-east-1.vpce-svc-0abc...</code>, וכל לקוח יוצר <em>interface endpoint</em> לשם הזה.</p>
<p>הפקודות הבאות עוברות על כל החיים של הלקוח הראשון: פרסום, הרשאה, הוכחת ה-domain, אישור. שים לב שהלקוח צריך לעבור שני שערים נפרדים:</p>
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
<p>שני השערים שונים. <strong>Allowed principals</strong> קובעים מי יכול <em>לראות את השירות ולבקש</em>. <strong>Acceptance</strong> קובע מי באמת <em>מחובר</em>. השתמש בשניהם.</p>
<p>הצעד שבאמצע, רשומת ה-TXT, מוכיח שה-domain <code>api.acme-saas.com</code> שלך. עד שהוא מאומת, הלקוחות לא יכולים להפעיל <strong>private DNS</strong>. הם נאלצים להשתמש בשמות הארוכים של <code>vpce-...vpce.amazonaws.com</code>, והשמות האלה לא תואמים לתעודת ה-TLS שלך.</p>
<p>ואז יש את ה-<strong>Availability Zones</strong>. לקוח יכול לשים endpoint רק ב-zones שבהם ל-NLB שלך יש subnet. בפועל זה מבלבל, כי <em>שמות</em> ה-zones מעורבבים בין accounts: ה-<code>us-east-1a</code> שלך הוא אולי לא שלו (ראה <a href="#/lesson/aws-networking-edge">רשת ב-AWS ב-scale</a>). לכן מדברים ב-AZ IDs. אם ה-NLB שלך נמצא ב-<code>use1-az1</code>, ב-<code>use1-az2</code> וב-<code>use1-az4</code>, וה-subnet של הלקוח ב-<code>use1-az6</code>, אי אפשר לשים בו endpoint. כסה כמה שיותר AZ IDs.</p>
<p>ומה עם לקוח ב-Region אחר? מאז נובמבר 2024 יש גישת <strong>cross-Region</strong>: עם <code>--supported-regions</code>, לקוח ב-<code>us-east-2</code> יכול ליצור endpoint לשירות שלך ב-<code>us-east-1</code>. צריך את ההרשאה <code>vpce:AllowMultiRegion</code>, זה עובד רק לשירותים שמשותפים דרך PrivateLink, ואין תמיכה ב-NLB עם TCP idle timeout מותאם או בכמה zones (למשל <code>use1-az3</code>). בנוסף, AWS <em>לא</em> עושה בשבילך failover בין Regions. לכן התייחס לזה כהארכת טווח ולא כ-DR, והרץ שירות בכל Region שיש לך בו לקוחות אמיתיים.</p>
<p>הבנק מחובר ב-AWS. הלקוח הבא נמצא ב-Azure, וזה שאחריו ב-GCP.</p>`
        )
      },
      {
        h: T("The same idea on Azure and GCP", "אותו רעיון ב-Azure וב-GCP"),
        body: T(
          `<p>On <strong>Azure</strong> the object is called a <strong>Private Link Service</strong> (PLS). It sits on a frontend IP of an internal Load Balancer, which must be <strong>Standard</strong> with a NIC-based backend pool. The customer, in <em>their own Entra tenant</em>, creates a Private Endpoint that points at your PLS by its alias or resource ID, and the request waits on your side as <code>Pending</code> until you approve it.</p>
<p>The two gates from AWS are here too, in one command. Look for <code>--visibility</code> and <code>--auto-approval</code>:</p>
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
<p><strong>Visibility</strong> says which subscriptions can find the service and ask: only those with RBAC access, a list, or anyone who has the alias. <strong>Auto-approval</strong> is the part of that list that skips your manual approval. Customers send you their subscription IDs in advance, outside the system.</p>
<p>The first command prepared a subnet for <strong>NAT IPs</strong>, and that's where Azure needs planning. Each customer connection is translated to an address from that subnet (up to 8 per PLS), so your backends see only those. Each address has about 64K source ports for each backend IP and port. A customer that opens many short connections can use them all up. Add NAT IPs before that happens, keep connections in a pool, and send TCP keepalives more often than the PLS idle timeout of about 300 seconds.</p>
<p>The limits to plan around are 1,000 private endpoints per PLS, 8 PLS per Standard Load Balancer, and 800 PLS per subscription.</p>
<p>On <strong>GCP</strong> the feature is Private Service Connect (PSC), and your object is a <strong>service attachment</strong>. It publishes the forwarding rule of an internal load balancer, and customers create a PSC endpoint, or a backend, that targets it. Here the accept list has numbers in it:</p>
<pre>gcloud compute networks subnets create psc-nat-use1 --network=saas-vpc \\
  --region=us-east1 --range=10.250.0.0/24 --purpose=PRIVATE_SERVICE_CONNECT

gcloud compute service-attachments create api-sa --region=us-east1 \\
  --producer-forwarding-rule=api-ilb-fr \\
  --connection-preference=ACCEPT_MANUAL \\
  --consumer-accept-list=cust-a-prod=10,cust-b-prod=5 \\
  --nat-subnets=psc-nat-use1 --enable-proxy-protocol</pre>
<p>Those numbers are <strong>connection limits</strong> per customer project (or network), so one tenant can't use up your NAT subnet. Size that subnet for growth: each accepted endpoint takes one NAT IP by default, the subnet can serve only one service attachment, and each NAT IP gives 64,512 source ports.</p>
<p>The three clouds have something in common that's easy to miss. All of them replace the customer's address with one of yours. So when a request reaches your API, whose is it?</p>`,
          `<p>ב-<strong>Azure</strong> האובייקט נקרא <strong>Private Link Service</strong>, בקיצור PLS. הוא יושב על frontend IP של Load Balancer פנימי, שחייב להיות <strong>Standard</strong> עם backend pool מבוסס NIC. הלקוח, ב-<em>Entra tenant שלו</em>, יוצר Private Endpoint שמצביע על ה-PLS שלך לפי alias או resource ID, והבקשה מחכה אצלך במצב <code>Pending</code> עד שאתה מאשר.</p>
<p>שני השערים מ-AWS נמצאים גם כאן, בפקודה אחת. חפש את <code>--visibility</code> ואת <code>--auto-approval</code>:</p>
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
<p><strong>Visibility</strong> קובע אילו subscriptions יכולים למצוא את השירות ולבקש: רק מי שיש לו גישת RBAC, רשימה, או כל מי שיש לו את ה-alias. <strong>Auto-approval</strong> הוא החלק מהרשימה שמדלג על האישור הידני שלך. הלקוחות שולחים לך את ה-subscription IDs שלהם מראש, מחוץ למערכת.</p>
<p>הפקודה הראשונה הכינה subnet ל-<strong>NAT IPs</strong>, וכאן Azure דורש תכנון. כל חיבור של לקוח מתורגם לכתובת מה-subnet הזה (עד 8 לכל PLS), וה-backends שלך רואים רק אותן. לכל כתובת יש בערך 64K פורטי מקור לכל צירוף של IP ו-port ב-backend. לקוח שפותח הרבה חיבורים קצרים יכול לגמור את כולם. הוסף NAT IPs לפני שזה קורה, החזק חיבורים ב-pool, ושלח TCP keepalives בתדירות גבוהה יותר מה-idle timeout של ה-PLS, שהוא כ-300 שניות.</p>
<p>המגבלות לתכנן סביבן הן 1,000 private endpoints לכל PLS, עד 8 PLS לכל Standard Load Balancer, ו-800 PLS לכל subscription.</p>
<p>ב-<strong>GCP</strong> היכולת נקראת Private Service Connect, בקיצור PSC, והאובייקט שלך הוא <strong>service attachment</strong>. הוא מפרסם את ה-forwarding rule של load balancer פנימי, והלקוחות יוצרים PSC endpoint, או backend, שמכוון אליו. כאן יש מספרים בתוך ה-accept list:</p>
<pre>gcloud compute networks subnets create psc-nat-use1 --network=saas-vpc \\
  --region=us-east1 --range=10.250.0.0/24 --purpose=PRIVATE_SERVICE_CONNECT

gcloud compute service-attachments create api-sa --region=us-east1 \\
  --producer-forwarding-rule=api-ilb-fr \\
  --connection-preference=ACCEPT_MANUAL \\
  --consumer-accept-list=cust-a-prod=10,cust-b-prod=5 \\
  --nat-subnets=psc-nat-use1 --enable-proxy-protocol</pre>
<p>המספרים האלה הם <strong>connection limits</strong> לכל project (או network) של לקוח, כך ש-tenant אחד לא יכול לגמור לך את ה-NAT subnet. תכנן את גודל ה-subnet הזה לצמיחה: כל endpoint מאושר תופס כברירת מחדל כתובת NAT אחת, ה-subnet יכול לשרת רק service attachment אחד, וכל כתובת NAT נותנת 64,512 פורטי מקור.</p>
<p>לשלושת העננים יש משהו משותף שקל לפספס. כולם מחליפים את הכתובת של הלקוח באחת משלך. אז כשבקשה מגיעה ל-API שלך, של מי היא?</p>`
        )
      },
      {
        h: T("Who is calling? Find the tenant, then authenticate anyway", "מי קורא? מוצאים את ה-tenant, ובכל זאת מאמתים"),
        body: T(
          `<p>You can't tell from the source IP. On AWS it's always the private IP of your own NLB node (client IP preservation has no effect on PrivateLink traffic), on Azure it's a NAT IP of your PLS, and on GCP a NAT IP of your PSC subnet. And even the original address wouldn't help, because the networks of customers overlap.</p>
<p>What the cloud can tell you is <em>which endpoint</em> the connection came through. It writes that in a <strong>Proxy Protocol v2</strong> header, a small binary block placed before the first byte of the TCP stream. Inside it there are fields called TLVs (type, length, value), and each cloud has its own type. The last column says what to compare the value with:</p>
<table>
<tr><th>Cloud</th><th>Enable</th><th>TLV type</th><th>Value</th><th>Map it to</th></tr>
<tr><td>AWS</td><td>target group attribute <code>proxy_protocol_v2.enabled=true</code></td><td><code>0xEA</code> (PP2_TYPE_AWS)</td><td>subtype <code>0x01</code> + the VPC endpoint ID as text, e.g. <code>vpce-0cust123...</code></td><td><code>VpcEndpointId</code> from <code>describe-vpc-endpoint-connections</code></td></tr>
<tr><td>Azure</td><td>PLS <code>--enable-proxy-protocol true</code></td><td><code>0xEE</code> (PP2_TYPE_AZURE)</td><td>subtype <code>0x01</code> + a 4-byte little-endian LinkID</td><td><code>linkIdentifier</code> of the private endpoint connection</td></tr>
<tr><td>GCP</td><td>service attachment <code>--enable-proxy-protocol</code></td><td><code>0xE0</code></td><td>8-byte <code>pscConnectionId</code></td><td>the connection's <code>pscConnectionId</code> on the attachment</td></tr>
</table>
<p>Your proxy has to read this header. Here are two ways, nginx and Envoy. In the nginx one, look at <code>set_real_ip_from</code>: only your own load balancer may send this header, because anybody else could write a false one.</p>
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
<p>From here it's a lookup. Remove the subtype byte, find the endpoint ID in your <code>endpoint_id ⇒ tenant_id</code> table, and attach the tenant to the request.</p>
<p>It's tempting to stop here, since the bank's endpoint can only be the bank. Don't. <strong>Authenticate at L7 as well</strong>, with mTLS or an OAuth or API token, and reject the request if the token's tenant isn't the endpoint's tenant. The network path proves which pipe the request came through, not who sent it. If an endpoint is approved by mistake, a customer shares a VPC, or your mapping has a bug, this check is what stands between a small error and one tenant reading another's data. Isolation inside the application is covered in the <a href="#/lesson/pr-tenant-isolation-deep">tenant isolation deep dive</a>.</p>
<blockquote>⚠️ Proxy Protocol v2 is all or nothing per listener. If you turn it on in the cloud before the proxy can parse it, every request fails, and if you turn it on in the proxy first, requests and health checks fail in the other direction. Health checks carry the header too (without client details), so a backend that can't parse it is marked "unhealthy" with HTTP 400. On Azure, enabling it on one PLS turns it on for the load balancer's whole backend pool, so every PLS that shares the load balancer needs it.</blockquote>
<p>Requests from customers now arrive privately, and with a name. Then the product team brings a new feature: a sync that reads from the customer's database.</p>`,
          `<p>לפי כתובת המקור אי אפשר לדעת. ב-AWS זו תמיד הכתובת הפרטית של node של ה-NLB שלך (ל-client IP preservation אין השפעה על תעבורת PrivateLink), ב-Azure זו כתובת NAT של ה-PLS שלך, וב-GCP כתובת NAT מה-subnet של PSC. וגם הכתובת המקורית לא הייתה עוזרת, כי הרשתות של הלקוחות חופפות.</p>
<p>מה שהענן כן יכול לומר לך הוא <em>דרך איזה endpoint</em> הגיע החיבור. הוא כותב את זה ב-header של <strong>Proxy Protocol v2</strong>, בלוק בינארי קטן שנמצא לפני הבית הראשון של זרם ה-TCP. יש בו שדות שנקראים TLVs (type, length, value), ולכל ענן יש type משלו. העמודה האחרונה אומרת למה להשוות את הערך:</p>
<table>
<tr><th>ענן</th><th>הפעלה</th><th>סוג TLV</th><th>ערך</th><th>ממפים אל</th></tr>
<tr><td>AWS</td><td>ה-attribute של ה-target group, <code>proxy_protocol_v2.enabled=true</code></td><td><code>0xEA</code> (PP2_TYPE_AWS)</td><td>subtype <code>0x01</code> ואחריו ה-ID של ה-VPC endpoint כטקסט, למשל <code>vpce-0cust123...</code></td><td>ה-<code>VpcEndpointId</code> מ-<code>describe-vpc-endpoint-connections</code></td></tr>
<tr><td>Azure</td><td>ב-PLS, <code>--enable-proxy-protocol true</code></td><td><code>0xEE</code> (PP2_TYPE_AZURE)</td><td>subtype <code>0x01</code> ואחריו LinkID של 4 בתים ב-little-endian</td><td>ה-<code>linkIdentifier</code> של ה-private endpoint connection</td></tr>
<tr><td>GCP</td><td>ב-service attachment, <code>--enable-proxy-protocol</code></td><td><code>0xE0</code></td><td><code>pscConnectionId</code> של 8 בתים</td><td>ה-<code>pscConnectionId</code> של החיבור ב-attachment</td></tr>
</table>
<p>ה-proxy שלך צריך לקרוא את ה-header הזה. הנה שתי דרכים, nginx ו-Envoy. בזו של nginx, הסתכל על <code>set_real_ip_from</code>: רק ל-load balancer שלך מותר לשלוח את ה-header הזה, כי כל אחד אחר יכול לכתוב אחד מזויף.</p>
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
<p>מכאן זה חיפוש בטבלה. מורידים את בית ה-subtype, מוצאים את ה-ID של ה-endpoint בטבלת <code>endpoint_id ⇒ tenant_id</code> שלך, ומצמידים את ה-tenant לבקשה.</p>
<p>מפתה לעצור כאן, הרי ה-endpoint של הבנק יכול להיות רק הבנק. אל תעצור. <strong>מאמתים גם ב-L7</strong>, עם mTLS או עם token של OAuth או של API, ודוחים את הבקשה אם ה-tenant של ה-token הוא לא ה-tenant של ה-endpoint. הנתיב ברשת מוכיח דרך איזה צינור הבקשה הגיעה, לא מי שלח אותה. אם endpoint אושר בטעות, אם לקוח חולק VPC, או אם יש באג במיפוי שלך, הבדיקה הזאת היא מה שעומד בין טעות קטנה לבין tenant אחד שקורא את הדאטה של אחר. הבידוד בתוך האפליקציה מוסבר ב-<a href="#/lesson/pr-tenant-isolation-deep">צלילה לבידוד tenant-ים</a>.</p>
<blockquote>⚠️ Proxy Protocol v2 הוא הכול או כלום לכל listener. אם מפעילים אותו בענן לפני שה-proxy יודע לפרסר אותו, כל בקשה נכשלת, ואם מפעילים ב-proxy קודם, הבקשות וה-health checks נכשלים בכיוון ההפוך. גם ה-health checks מגיעים עם ה-header (בלי פרטי client), ולכן backend שלא מפרסר אותו מסומן unhealthy עם HTTP 400. ב-Azure, הפעלה על PLS אחד מדליקה את זה לכל ה-backend pool של ה-load balancer, ולכן כל PLS שחולק את אותו load balancer צריך את זה.</blockquote>
<p>הבקשות של הלקוחות מגיעות עכשיו באופן פרטי, ועם שם. ואז צוות המוצר מביא פיצ'ר חדש: סנכרון שקורא מה-database של הלקוח.</p>`
        )
      },
      {
        h: T("The reverse direction: you need the customer's private database", "הכיוון ההפוך: אתה צריך את ה-database הפרטי של הלקוח"),
        body: T(
          `<p>Here the one-way design works against you. Data platforms, CI, observability and ETL tools have to <em>pull</em> from the customer: a private Postgres, an internal API, a Git server. The endpoint that the customer has to your service can't carry a connection that you start. You need a second path, and somebody has to build it.</p>
<p>These are the options, from the cleanest to the last resort. For each, look at how much work it puts on the customer:</p>
<table>
<tr><th>Option</th><th>Who builds what</th><th>Good for</th><th>Catch</th></tr>
<tr><td>Customer publishes an endpoint service / PLS; you are the consumer</td><td>Customer: NLB or SLB + endpoint service in front of their DB. You: an interface endpoint / Private Endpoint per customer in your VPC</td><td>A few big customers, any TCP service</td><td>Each customer runs an NLB; you manage hundreds of endpoints, 50 per VPC by default in AWS</td></tr>
<tr><td>AWS VPC Lattice <strong>resource gateway + resource configuration</strong> (launched December 2024)</td><td>Customer: a resource gateway in their VPC and a resource configuration (IP, domain name or RDS ARN), shared with your account through AWS RAM. You: a resource endpoint (VPC endpoint of type Resource) or a service network</td><td>AWS customers exposing one DB or host without building an NLB</td><td>TCP only; AWS-to-AWS; the customer controls sharing and can revoke it in RAM</td></tr>
<tr><td>Azure <strong>managed private endpoints</strong></td><td>Your Azure service runs in a managed VNet and requests a Private Endpoint to the customer's resource; the customer approves it on their resource</td><td>Data Factory, Synapse, Fabric-style integrations</td><td>Only to Private Link-capable resources (or their PLS)</td></tr>
<tr><td><strong>Agent / connector that dials out</strong></td><td>The customer runs your agent inside their network; it opens an outbound TLS or WebSocket tunnel to your control plane and carries your requests</td><td>Any cloud, on-prem, the long tail of customers</td><td>You ship and patch software inside their network; they must trust and monitor it</td></tr>
<tr><td>Site-to-site VPN</td><td>Both sides build IPsec tunnels and routes</td><td>Legacy integrations</td><td>Routes whole networks, CIDRs must not overlap, security reviews hate it: last resort</td></tr>
</table>
<p>For one large customer on AWS, the resource gateway is usually the lightest: they expose one database, share it with your account, and can take it back at any time. For everybody else there's the fourth row, the agent.</p>
<p>You already know this pattern. Cloudflare Tunnel's <code>cloudflared</code>, self-hosted GitHub and GitLab runners, and the "on-prem gateways" of most BI and ETL tools all work this way. A program inside the customer's network calls out to you, and your requests travel back over that connection. It needs <strong>no inbound firewall rule</strong>, only a way out to your hostname on port 443, and that's why it passes most security reviews.</p>
<p>The price is that your software now runs inside somebody else's network, so treat it as a product. Give each agent its own identity with mTLS, a list of what it may reach on the customer's side, automatic updates, and a health signal that you alert on.</p>
<p>Every piece now works for one customer. What changes when there are 300?</p>`,
          `<p>כאן התכנון החד-כיווני עובד נגדך. פלטפורמות data, כלי CI, כלי observability וכלי ETL צריכים <em>למשוך</em> מהלקוח: Postgres פרטי, API פנימי, שרת Git. ה-endpoint שיש ללקוח אל השירות שלך לא יכול לשאת חיבור שאתה פותח. צריך נתיב שני, ומישהו צריך לבנות אותו.</p>
<p>אלה האפשרויות, מהנקייה ביותר ועד המוצא האחרון. בכל אחת, הסתכל כמה עבודה היא מטילה על הלקוח:</p>
<table>
<tr><th>אפשרות</th><th>מי בונה מה</th><th>מתאים ל</th><th>המלכוד</th></tr>
<tr><td>הלקוח מפרסם endpoint service או PLS, ואתה ה-consumer</td><td>הלקוח: NLB או SLB ו-endpoint service מול ה-DB שלו. אתה: interface endpoint או Private Endpoint לכל לקוח ב-VPC שלך</td><td>מעט לקוחות גדולים, כל שירות TCP</td><td>כל לקוח מריץ NLB; אתה מנהל מאות endpoints, וב-AWS ברירת המחדל היא 50 לכל VPC</td></tr>
<tr><td><strong>resource gateway ו-resource configuration</strong> של AWS VPC Lattice (הושק בדצמבר 2024)</td><td>הלקוח: resource gateway ב-VPC שלו ו-resource configuration (IP, שם domain או ARN של RDS), שמשותף ל-account שלך דרך AWS RAM. אתה: resource endpoint (VPC endpoint מסוג Resource) או service network</td><td>לקוחות AWS שחושפים DB או host אחד בלי לבנות NLB</td><td>רק TCP; רק AWS מול AWS; הלקוח שולט בשיתוף ויכול לבטל אותו ב-RAM</td></tr>
<tr><td><strong>Managed private endpoints</strong> של Azure</td><td>השירות שלך ב-Azure רץ ב-managed VNet ומבקש Private Endpoint למשאב של הלקוח; הלקוח מאשר אותו על המשאב שלו</td><td>אינטגרציות בסגנון Data Factory, Synapse ו-Fabric</td><td>רק למשאבים שתומכים ב-Private Link (או ל-PLS שלהם)</td></tr>
<tr><td><strong>Agent או connector שמתקשר החוצה</strong></td><td>הלקוח מריץ את ה-agent שלך בתוך הרשת שלו; הוא פותח tunnel יוצא של TLS או WebSocket ל-control plane שלך ומעביר דרכו את הבקשות שלך</td><td>כל ענן, on-prem, והזנב הארוך של הלקוחות</td><td>אתה שולח ומעדכן תוכנה בתוך הרשת שלו; הוא צריך לסמוך עליה ולנטר אותה</td></tr>
<tr><td>Site-to-site VPN</td><td>שני הצדדים בונים tunnels של IPsec ו-routes</td><td>אינטגרציות legacy</td><td>מנתב רשתות שלמות, ה-CIDRs אסור שיחפפו, וצוותי security שונאים את זה: מוצא אחרון</td></tr>
</table>
<p>ללקוח גדול אחד ב-AWS, ה-resource gateway הוא בדרך כלל האפשרות הקלה: הלקוח חושף database אחד, משתף אותו עם ה-account שלך, ויכול לקחת אותו בחזרה בכל רגע. לכל השאר יש את השורה הרביעית, ה-agent.</p>
<p>את התבנית הזאת אתה כבר מכיר. ככה עובדים <code>cloudflared</code> של Cloudflare Tunnel, ה-runners של GitHub ושל GitLab ב-self-hosted, וה-"on-prem gateways" של רוב כלי ה-BI וה-ETL. תוכנה בתוך הרשת של הלקוח מתקשרת החוצה אליך, והבקשות שלך נוסעות בחזרה על אותו חיבור. היא <strong>לא דורשת שום חוק inbound ב-firewall</strong>, רק יציאה ל-hostname שלך ב-port 443, ולכן היא עוברת את רוב ה-security reviews.</p>
<p>המחיר הוא שהתוכנה שלך רצה עכשיו בתוך רשת של מישהו אחר, אז התייחס אליה כמו למוצר. תן לכל agent זהות משלו עם mTLS, רשימה של מה שמותר לו להגיע אליו אצל הלקוח, עדכונים אוטומטיים, ו-health signal שיש עליו alert.</p>
<p>כל חלק עובד עכשיו ללקוח אחד. מה משתנה כשיש 300?</p>`
        )
      },
      {
        h: T("Production: 300 customers in three Regions", "פרודקשן: 300 לקוחות בשלושה Regions"),
        body: T(
          `<p>Two years after the bank, the same API has 300 enterprise tenants, most of them on AWS and about 40 on Azure. The infrastructure is still simple. There's <strong>one endpoint service per Region</strong> (<code>us-east-1</code>, <code>eu-west-1</code>, <code>ap-southeast-2</code>), each on its own NLB that covers every AZ ID. They all use the private DNS name <code>api.acme-saas.com</code>, verified once per service. Customers in other Regions use cross-Region endpoints only until there's a local service. On Azure there's one PLS per region, on a Standard Load Balancer of its own.</p>
<p>What had to change is the process. <strong>Onboarding is code, not a ticket:</strong></p>
<ol>
<li>The customer submits an account ID, and automation adds it to the allowed principals.</li>
<li>The customer creates the endpoint. The endpoint service sends a connection notification to an SNS topic, and that triggers a Lambda.</li>
<li>The Lambda compares <code>VpcEndpointOwner</code> with the tenant's record, accepts the connection, and writes <code>vpce-… ⇒ tenant_id</code> to the mapping table.</li>
<li>The proxy reloads the map, and the customer is live.</li>
</ol>
<p>On Azure the flow is the same, with the PLS connection and its <code>linkIdentifier</code>. <strong>Offboarding</strong> is the same list in reverse: reject the connection, remove the principal, delete the mapping. If a customer has left and their endpoint still says <code>available</code>, that's an open door.</p>
<p>With this many customers you also start to meet the <strong>limits</strong>. Put them on a dashboard, with an alert at 70%:</p>
<ul>
<li><strong>NLB connections</strong>: without client IP preservation, which is always the case with PrivateLink, there are about <strong>55,000 simultaneous connections per target IP and port</strong>. Above that you get port allocation errors, counted in <code>PortAllocationErrorCount</code>. Add targets, because a bigger instance doesn't help.</li>
<li><strong>Endpoint bandwidth</strong>: 10 Gbps per AZ for each endpoint, scaling automatically up to 100 Gbps.</li>
<li><strong>Azure</strong>: 1,000 private endpoints per PLS (a customer with 20 VNets uses 20), 8 NAT IPs per PLS, and the source ports of each NAT IP.</li>
<li><strong>GCP</strong>: the connection limit of each project in the accept list, and the free addresses in the PSC NAT subnet.</li>
<li><strong>Your own VPC</strong>, for the reverse direction: when you consume services of customers, AWS allows 50 interface endpoints per VPC by default.</li>
</ul>
<blockquote>💡 Real world: give customers a page where they can check themselves. It shows the endpoint's state as you see it (<code>pendingAcceptance</code>, <code>available</code>), the tenant it's mapped to, the last request that came through it, and a <code>dig</code> and <code>curl</code> snippet to run on their side. It answers most connectivity questions before they become tickets.</blockquote>
<p>So, can it be ready in two weeks? For the bank, yes: an NLB, an endpoint service, a TXT record and one approval. What makes it last are the parts nobody asked for in the contract: a map from endpoint to tenant, and a token that's checked anyway. Remember it as one sentence: the pipe tells you where a request came from, never who sent it. To see the customer's side of the same connection read <a href="#/lesson/iso-5-private-access">isolation step 5</a>, and for identities across accounts continue with <a href="#/lesson/cloud-cross-tenant">crossing tenants and accounts</a>.</p>`,
          `<p>שנתיים אחרי הבנק, לאותו API יש 300 tenant-ים של enterprise, רובם על AWS וכ-40 על Azure. התשתית עדיין פשוטה. יש <strong>endpoint service אחד לכל Region</strong> (<code>us-east-1</code>, <code>eu-west-1</code>, <code>ap-southeast-2</code>), כל אחד על NLB משלו שמכסה את כל ה-AZ IDs. כולם משתמשים ב-private DNS name <code>api.acme-saas.com</code>, שמאומת פעם אחת לכל שירות. לקוחות ב-Regions אחרים משתמשים ב-endpoints מסוג cross-Region רק עד שיש שירות מקומי. ב-Azure יש PLS אחד לכל region, על Standard Load Balancer משלו.</p>
<p>מה שהיה חייב להשתנות הוא התהליך. <strong>Onboarding הוא קוד, לא ticket:</strong></p>
<ol>
<li>הלקוח שולח account ID, והאוטומציה מוסיפה אותו ל-allowed principals.</li>
<li>הלקוח יוצר את ה-endpoint. ה-endpoint service שולח connection notification ל-SNS topic, וזה מפעיל Lambda.</li>
<li>ה-Lambda משווה את <code>VpcEndpointOwner</code> לרשומת ה-tenant, מאשרת את החיבור, וכותבת <code>vpce-… ⇒ tenant_id</code> לטבלת המיפוי.</li>
<li>ה-proxy טוען מחדש את המפה, והלקוח באוויר.</li>
</ol>
<p>ב-Azure הזרימה זהה, עם ה-PLS connection וה-<code>linkIdentifier</code> שלו. <strong>Offboarding</strong> הוא אותה רשימה בסדר הפוך: דוחים את החיבור, מסירים את ה-principal, מוחקים את המיפוי. אם לקוח עזב וה-endpoint שלו עדיין במצב <code>available</code>, זו דלת פתוחה.</p>
<p>עם כל כך הרבה לקוחות מתחילים לפגוש גם את ה<strong>מגבלות</strong>. שים אותן ב-dashboard, עם alert ב-70%:</p>
<ul>
<li><strong>חיבורים ב-NLB</strong>: בלי client IP preservation, וזה תמיד המצב ב-PrivateLink, יש בערך <strong>55,000 חיבורים בו-זמניים לכל צירוף של IP ו-port ב-target</strong>. מעל זה מקבלים port allocation errors, שנספרים ב-<code>PortAllocationErrorCount</code>. הוסף targets, כי instance גדול יותר לא עוזר.</li>
<li><strong>רוחב פס של endpoint</strong>: לכל endpoint יש 10 Gbps לכל AZ, עם גדילה אוטומטית עד 100 Gbps.</li>
<li><strong>Azure</strong>: עד 1,000 private endpoints לכל PLS (לקוח עם 20 VNets תופס 20), 8 כתובות NAT לכל PLS, ופורטי המקור של כל כתובת NAT.</li>
<li><strong>GCP</strong>: ה-connection limit של כל project ב-accept list, והכתובות הפנויות ב-NAT subnet של PSC.</li>
<li><strong>ה-VPC שלך</strong>, בכיוון ההפוך: כשאתה צורך שירותים של לקוחות, AWS מאפשר כברירת מחדל 50 interface endpoints לכל VPC.</li>
</ul>
<blockquote>💡 מהשטח: תן ללקוחות דף שבו הם יכולים לבדוק את עצמם. הוא מראה את מצב ה-endpoint כפי שאתה רואה אותו (<code>pendingAcceptance</code>, <code>available</code>), את ה-tenant שהוא ממופה אליו, את הבקשה האחרונה שעברה דרכו, וקטע <code>dig</code> ו-<code>curl</code> להרצה בצד שלהם. הוא עונה על רוב שאלות החיבור לפני שהן הופכות ל-tickets.</blockquote>
<p>אז אפשר להיות מוכנים תוך שבועיים? בשביל הבנק כן: NLB, endpoint service, רשומת TXT ואישור אחד. מה שגורם לזה להחזיק לאורך זמן הם החלקים שאף אחד לא ביקש בחוזה: מפה מ-endpoint ל-tenant, ו-token שנבדק בכל מקרה. זכור את זה כמשפט אחד: הצינור אומר לך מאיפה הבקשה הגיעה, אף פעם לא מי שלח אותה. כדי לראות את הצד של הלקוח באותו חיבור קרא את <a href="#/lesson/iso-5-private-access">שלב 5 בבידוד</a>, ועל זהויות בין accounts המשך ל-<a href="#/lesson/cloud-cross-tenant">מעבר בין tenants ו-accounts</a>.</p>`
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
