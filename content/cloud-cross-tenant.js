window.INFRA = window.INFRA || { lessons: [], glossary: [], scenarios: [] };

INFRA.lessons.push({
  id: "cloud-cross-tenant",
  track: "cloud",
  order: 143,
  icon: "🤝",
  level: 3,
  minutes: 17,
  title: {
    en: "Cross-Tenant and Cross-Account Access: Azure, AWS and GCP",
    he: "גישה בין tenants ובין accounts: Azure, AWS ו-GCP"
  },
  tldr: {
    en: "Crossing an identity boundary always needs two signatures: the home side proves who you are, the resource side decides what you may do. In Azure that is a multitenant app plus admin consent (or Lighthouse, or B2B guests); in AWS a role trust policy plus ExternalId, or a resource policy plus the KMS key policy; in GCP an IAM binding to a foreign principal that org policy allows. Use federation, never shared secrets.",
    he: "כל מעבר של גבול זהות דורש שתי חתימות: הצד של הבית מוכיח מי אתה, והצד של ה-resource מחליט מה מותר לך. ב-Azure זה multitenant app ועוד admin consent (או Lighthouse, או B2B guests); ב-AWS זה trust policy של role ועוד ExternalId, או resource policy ועוד ה-key policy של KMS; ב-GCP זה IAM binding ל-principal זר שה-org policy מרשה. תשתמש ב-federation, אף פעם לא בסודות משותפים."
  },
  intro: {
    en: `<p>You work for a company that manages cloud environments for its customers, and three requests arrive in one week. A new customer wants your engineers to operate their Azure subscriptions. Another wants your SaaS to read a bucket in their AWS account. And a company that yours just acquired has 3,000 employees who need your applications on Monday.</p>
<p>The quick answer to all three is the same, and it's a bad one: create a user, make a key, send it over. Two hundred customers later you'd have two hundred secrets, and one leak would open them all. Each cloud has a proper way to let an identity from one organization act in another, and all of them are built on one idea.</p>
<p>We'll start with that idea and then see how it looks in Azure, AWS and GCP. By the end you'll be able to pick a mechanism for each of the three requests, and explain who has to approve what.</p>`,
    he: `<p>אתה עובד בחברה שמנהלת סביבות ענן ללקוחות שלה, ובשבוע אחד מגיעות שלוש בקשות. לקוח חדש רוצה שהמהנדסים שלך יתפעלו את ה-subscriptions שלו ב-Azure. לקוח אחר רוצה שה-SaaS שלך יקרא bucket ב-account שלו ב-AWS. ובחברה שרק עכשיו רכשתם יש 3,000 עובדים שצריכים את האפליקציות שלכם ביום שני.</p>
<p>התשובה המהירה לשלושתן זהה, והיא רעה: ליצור user, לייצר מפתח ולשלוח אותו. אחרי מאתיים לקוחות היו לך מאתיים סודות, ודליפה אחת הייתה פותחת את כולם. בכל ענן יש דרך מסודרת לאפשר לזהות מארגון אחד לפעול בארגון אחר, וכולן בנויות על אותו רעיון.</p>
<p>נתחיל מהרעיון הזה, ואז נראה איך הוא נראה ב-Azure, ב-AWS וב-GCP. בסוף תדע לבחור מנגנון לכל אחת משלוש הבקשות, ולהסביר מי צריך לאשר מה.</p>`
  },
  analogy: {
    en: "Think of two office buildings owned by different companies. A visitor badge (B2B guest) gets you into the other building, issued by their front desk. A cleaning contractor (Lighthouse, a cross-account role) gets a master key to certain floors, but the safe in the CFO's office (the data plane, the KMS key) needs a separate combination. And the courier who says \"I'm here for company X\" must show a delivery code only company X gave him (ExternalId); otherwise anyone can send him to open the wrong door.",
    he: "תחשוב על שני בניינים של שתי חברות שונות. תג מבקר (B2B guest) מכניס אותך לבניין השני, והקבלה שלהם היא שמנפיקה אותו. קבלן הניקיון (Lighthouse, או cross-account role) מקבל מפתח מאסטר לקומות מסוימות, אבל הכספת בחדר של סמנכ\"ל הכספים (ה-data plane, מפתח ה-KMS) דורשת צירוף נפרד. והשליח שאומר \"באתי בשביל חברה X\" צריך להציג קוד משלוח שרק חברה X נתנה לו (ExternalId); אחרת כל אחד יכול לשלוח אותו לפתוח את הדלת הלא נכונה."
  },
  sections: [
    {
      h: { en: "Which boundary are you crossing?", he: "איזה גבול אתה חוצה?" },
      body: {
        en: `<p>All three requests cross the border of an <em>identity</em> system: a place where one organization decides who exists and who can log in. (Isolating the customers of your own SaaS from each other is a different topic, see <a href="#/lesson/pr-multi-tenancy">Multi-Tenancy</a>.) Each cloud draws that border somewhere else, so begin with the names. Compare the identity column with the billing column, because in some clouds the border of identity and the border of billing are the same thing:</p>
<table>
<tr><th>Cloud</th><th>Identity boundary</th><th>Resource/billing boundary</th><th>Grouping</th></tr>
<tr><td>Azure</td><td>Entra ID <strong>tenant</strong> (users, groups, apps, service principals)</td><td><strong>Subscription</strong> (trusts exactly one tenant)</td><td>Management groups (inside one tenant)</td></tr>
<tr><td>AWS</td><td>The <strong>account</strong> itself (IAM is per account)</td><td>Account</td><td>Organization, OUs</td></tr>
<tr><td>GCP</td><td>Cloud Identity / Workspace <strong>customer</strong> (domain)</td><td><strong>Project</strong></td><td>Organization, folders</td></tr>
</table>
<p>In AWS they are: the account is both. In Azure they're separate, and that leads to the most important fact here: a subscription trusts exactly <strong>one</strong> tenant. If you move it to another tenant, every Azure RBAC assignment on it is deleted. Management groups never span tenants either, so 200 customer tenants can't become one hierarchy. You need a mechanism that crosses tenants.</p>
<p>Whatever the cloud, a grant that crosses the border has the same three parts:</p>
<ol>
<li>An identity that its home side can authenticate.</li>
<li>Something on the resource side that represents that identity, or trusts it.</li>
<li>A permission on the resource side.</li>
</ol>
<p>If one of them is missing you get a 403 or, worse, more access than you meant to give. For each mechanism below, ask where these three parts are. If the account structures themselves are new to you, read <a href="#/lesson/cloud-landing-zones">Landing Zones</a> first, and for how AWS combines policies see <a href="#/lesson/cloud-aws-iam-deep">IAM Policy Evaluation</a>.</p>
<p>We'll begin with Azure, and with the case of software: how does your application get an identity in a customer's tenant?</p>`,
        he: `<p>שלוש הבקשות חוצות גבול של מערכת <em>זהויות</em>: מקום שבו ארגון אחד מחליט מי קיים ומי יכול להתחבר. (בידוד בין הלקוחות של ה-SaaS שלך הוא נושא אחר, ראה <a href="#/lesson/pr-multi-tenancy">Multi-Tenancy</a>.) כל ענן מעביר את הגבול הזה במקום אחר, אז מתחילים מהשמות. השווה בין שתי העמודות הראשונות אחרי שם הענן, כי בחלק מהעננים גבול הזהות וגבול ה-billing הם אותו דבר:</p>
<table>
<tr><th>ענן</th><th>גבול זהות</th><th>גבול resources ו-billing</th><th>קיבוץ</th></tr>
<tr><td>Azure</td><td><strong>Tenant</strong> של Entra ID (users, groups, apps, service principals)</td><td><strong>Subscription</strong> (סומך על tenant אחד בדיוק)</td><td>Management groups (בתוך tenant אחד)</td></tr>
<tr><td>AWS</td><td>ה-<strong>account</strong> עצמו (IAM הוא per account)</td><td>Account</td><td>Organization, OUs</td></tr>
<tr><td>GCP</td><td><strong>Customer</strong> של Cloud Identity או Workspace (domain)</td><td><strong>Project</strong></td><td>Organization, folders</td></tr>
</table>
<p>ב-AWS זה המצב: ה-account הוא שניהם. ב-Azure הם נפרדים, ומכאן העובדה הכי חשובה בחלק הזה: subscription סומך על tenant <strong>אחד</strong> בדיוק. אם מעבירים אותו ל-tenant אחר, כל ה-role assignments של Azure RBAC שעליו נמחקים. גם management groups אף פעם לא חוצים tenants, ולכן 200 tenants של לקוחות לא יכולים להפוך להיררכיה אחת. צריך מנגנון שחוצה tenants.</p>
<p>בכל ענן, להרשאה שחוצה את הגבול יש אותם שלושה חלקים:</p>
<ol>
<li>זהות שהצד של הבית יודע לאמת.</li>
<li>משהו בצד של ה-resource שמייצג את הזהות הזאת, או סומך עליה.</li>
<li>הרשאה בצד של ה-resource.</li>
</ol>
<p>אם אחד מהם חסר תקבל 403 או, גרוע מזה, יותר גישה ממה שהתכוונת לתת. בכל מנגנון בהמשך, שאל איפה נמצאים שלושת החלקים האלה. אם מבנה ה-accounts עצמו חדש לך, קרא קודם את <a href="#/lesson/cloud-landing-zones">Landing Zones</a>, ועל הדרך שבה AWS משלב policies קרא ב-<a href="#/lesson/cloud-aws-iam-deep">IAM Policy Evaluation</a>.</p>
<p>נתחיל ב-Azure, ובמקרה של תוכנה: איך האפליקציה שלך מקבלת זהות ב-tenant של לקוח?</p>`
      }
    },
    {
      h: { en: "Entra for software: one app, many tenants, no secrets", he: "Entra לתוכנה: app אחד, הרבה tenants, בלי סודות" },
      body: {
        en: `<p>Your application is registered once, in your own tenant. This record is called an <strong>app registration</strong>. When an administrator of a customer agrees to use it, an act called <strong>consent</strong>, Entra creates a local copy of it <em>in the customer's tenant</em>: a <strong>service principal</strong>, also called an enterprise app. That copy is what receives roles there, what Conditional Access applies to, and what appears in the sign-in logs. One app and 200 customers means 200 service principals in customer tenants, and each customer controls their own.</p>
<p>What does the customer agree to? There are two kinds of permissions, and the difference is large:</p>
<ul>
<li><strong>Delegated</strong>: the app acts for a signed-in user, and can do only what that user can (<code>User.Read</code>, <code>Files.Read</code>).</li>
<li><strong>Application</strong> (app-only): the app acts as itself, with no user (<code>User.Read.All</code>, or <code>Mail.Read</code> on every mailbox). It always needs an administrator's consent. Daemons and SaaS back-ends use this kind.</li>
</ul>
<p>To ask for that consent, you send the administrator a link. It names your app and the permissions, and has a <code>state</code> value so that you can recognize the answer:</p>
<pre># Send the customer's Global/Privileged Role Admin to the v2.0 admin consent endpoint
https://login.microsoftonline.com/{customer-tenant-id}/v2.0/adminconsent
  ?client_id=11112222-aaaa-bbbb-cccc-333344445555
  &amp;scope=https://graph.microsoft.com/.default
  &amp;redirect_uri=https://app.vendor.com/consent/callback
  &amp;state=8f3c...   # your CSRF token

# Success redirect:
https://app.vendor.com/consent/callback?admin_consent=True&amp;tenant=&lt;guid&gt;&amp;scope=...&amp;state=8f3c...</pre>
<p>Application permissions require the scope <code>/.default</code>, which means "everything that's configured on the app". When the answer comes back, don't treat its <code>tenant</code> value as proof of anything, because anyone can type a URL. Microsoft says to validate the <code>tid</code> claim in a real token.</p>
<p>The app now exists in the customer's tenant, but how does it prove who it is? The old way is a client secret, and we wanted to avoid secrets. The better way is a <strong>federated identity credential (FIC)</strong>: you tell the app to trust tokens from another issuer. For a workload that runs in Azure, that can be a <em>user-assigned managed identity</em>. The workload gets a token for the managed identity (audience <code>api://AzureADTokenExchange</code>), exchanges it, and receives a token <em>for the customer's tenant</em>. The same pattern works from GitHub Actions, AKS workload identity, or tokens of AWS and GCP.</p>
<p>The trust itself is a small file. The two values that must be exact are the issuer and the subject:</p>
<pre>$ cat fic.json
{
  "name": "prod-uami",
  "issuer": "https://login.microsoftonline.com/&lt;vendor-tenant-id&gt;/v2.0",
  "subject": "&lt;principal-id-of-the-user-assigned-MI&gt;",
  "audiences": ["api://AzureADTokenExchange"]
}
$ az ad app federated-credential create --id &lt;app-object-id&gt; --parameters fic.json</pre>
<p>Be careful with those two, because a typo is saved without an error and fails only at the token exchange. A few limits to know: wildcards aren't supported, an app or a user-assigned managed identity can have up to <strong>20 FICs</strong>, and the app and the managed identity must be in the <em>same</em> tenant, yours. Reaching other tenants works, and reaching another cloud (from public to US Gov) doesn't.</p>
<p>That's how software crosses. What about the 3,000 employees?</p>`,
        he: `<p>האפליקציה שלך רשומה פעם אחת, ב-tenant שלך. הרשומה הזאת נקראת <strong>app registration</strong>. כשאדמין של לקוח מסכים להשתמש בה, פעולה שנקראת <strong>consent</strong>, נוצר ב-Entra עותק מקומי שלה <em>ב-tenant של הלקוח</em>: <strong>service principal</strong>, שנקרא גם enterprise app. העותק הזה הוא מה שמקבל שם roles, מה ש-Conditional Access חל עליו, ומה שמופיע ב-sign-in logs. app אחד ו-200 לקוחות הם 200 service principals אצל לקוחות, וכל לקוח שולט בשלו.</p>
<p>למה הלקוח מסכים? יש שני סוגי הרשאות, וההבדל ביניהם גדול:</p>
<ul>
<li><strong>Delegated</strong>: ה-app פועל בשביל user מחובר, ויכול לעשות רק מה שה-user הזה יכול (<code>User.Read</code>, <code>Files.Read</code>).</li>
<li><strong>Application</strong> (או app-only): ה-app פועל בשם עצמו, בלי user (<code>User.Read.All</code>, או <code>Mail.Read</code> על כל תיבת דואר). תמיד צריך consent של אדמין. בסוג הזה משתמשים daemons ו-back-ends של SaaS.</li>
</ul>
<p>כדי לבקש את ה-consent שולחים לאדמין לינק. יש בו את ה-app שלך ואת ההרשאות, וגם ערך <code>state</code> שלפיו תזהה את התשובה:</p>
<pre># Send the customer's Global/Privileged Role Admin to the v2.0 admin consent endpoint
https://login.microsoftonline.com/{customer-tenant-id}/v2.0/adminconsent
  ?client_id=11112222-aaaa-bbbb-cccc-333344445555
  &amp;scope=https://graph.microsoft.com/.default
  &amp;redirect_uri=https://app.vendor.com/consent/callback
  &amp;state=8f3c...   # your CSRF token

# Success redirect:
https://app.vendor.com/consent/callback?admin_consent=True&amp;tenant=&lt;guid&gt;&amp;scope=...&amp;state=8f3c...</pre>
<p>הרשאות application מחייבות את ה-scope <code>/.default</code>, שפירושו "כל מה שמוגדר על ה-app". כשהתשובה חוזרת, אל תתייחס לערך <code>tenant</code> שבה כהוכחה למשהו, כי כל אחד יכול להקליד URL. ההנחיה של Microsoft היא לבדוק את ה-claim בשם <code>tid</code> בתוך token אמיתי.</p>
<p>ה-app כבר קיים ב-tenant של הלקוח, אבל איך הוא מוכיח מי הוא? הדרך הישנה היא client secret, ורצינו להימנע מסודות. הדרך הטובה יותר היא <strong>federated identity credential</strong>, בקיצור FIC: אומרים ל-app לסמוך על tokens של מנפיק אחר. ל-workload שרץ ב-Azure זה יכול להיות <em>user-assigned managed identity</em>. ה-workload מקבל token של ה-managed identity (עם audience של <code>api://AzureADTokenExchange</code>), מחליף אותו, ומקבל token <em>עבור ה-tenant של הלקוח</em>. אותו דפוס עובד גם מ-GitHub Actions, מ-workload identity של AKS, או עם tokens של AWS ושל GCP.</p>
<p>האמון עצמו הוא קובץ קטן. שני הערכים שחייבים להיות מדויקים הם ה-issuer וה-subject:</p>
<pre>$ cat fic.json
{
  "name": "prod-uami",
  "issuer": "https://login.microsoftonline.com/&lt;vendor-tenant-id&gt;/v2.0",
  "subject": "&lt;principal-id-of-the-user-assigned-MI&gt;",
  "audiences": ["api://AzureADTokenExchange"]
}
$ az ad app federated-credential create --id &lt;app-object-id&gt; --parameters fic.json</pre>
<p>היזהר עם השניים האלה, כי טעות הקלדה נשמרת בלי שגיאה ונכשלת רק בזמן החלפת ה-token. כמה מגבלות שכדאי להכיר: אין תמיכה ב-wildcards, ל-app או ל-user-assigned managed identity יכולים להיות עד <strong>20 FICs</strong>, וה-app וה-managed identity חייבים להיות <em>באותו</em> tenant, שלך. להגיע ל-tenants אחרים אפשר, ולהגיע לענן אחר (מ-public ל-US Gov) אי אפשר.</p>
<p>ככה תוכנה חוצה את הגבול. ומה עם 3,000 העובדים?</p>`
      }
    },
    {
      h: { en: "Entra for people: guests, sync and who trusts whom", he: "Entra לאנשים: אורחים, סנכרון ומי סומך על מי" },
      body: {
        en: `<p>People already have an account at home, and you don't want to give them a second one with a second password. Entra has four features for this, and their names are easy to confuse. The third column separates them well: does a user object appear in your tenant?</p>
<table>
<tr><th>Feature</th><th>What it does</th><th>Object in resource tenant?</th><th>Use for</th></tr>
<tr><td><strong>B2B collaboration</strong></td><td>Invite an external user; they sign in with home credentials</td><td>Yes, a guest (or external member) user</td><td>Partners, vendors, apps and Azure RBAC</td></tr>
<tr><td><strong>B2B direct connect</strong></td><td>Mutual two-way trust, no user object</td><td>No</td><td>Teams shared channels only</td></tr>
<tr><td><strong>Cross-tenant synchronization</strong></td><td>One-way provisioning engine that creates, updates and deletes B2B users</td><td>Yes, external <em>member</em> by default</td><td>Your own tenants (M&amp;A, subsidiaries)</td></tr>
<tr><td><strong>Multitenant organization (MTO)</strong></td><td>A tenant group marking "these tenants are all us"</td><td>Uses B2B members</td><td>Better Teams / Viva Engage across your tenants</td></tr>
</table>
<p>A partner's engineer who needs one application gets B2B collaboration. For our 3,000 employees nobody wants to send invitations by hand, so there cross-tenant synchronization fits: it creates, updates and deletes the users for you.</p>
<p>All four are governed by one place, the <strong>cross-tenant access settings</strong>. You set them per partner tenant ID, with defaults for everybody else:</p>
<ul>
<li><strong>Outbound</strong>: may <em>my</em> users go to tenant X, and to which apps?</li>
<li><strong>Inbound</strong>: may users who come <em>from</em> tenant X enter, and to which apps?</li>
<li><strong>Trust settings</strong> (inbound): accept the partner's claims about <strong>MFA</strong>, <strong>compliant device</strong> and <strong>hybrid-joined device</strong>, so that your Conditional Access doesn't force people to register for MFA a second time in your tenant.</li>
<li><strong>Automatic redemption</strong> (on both sides) and <strong>"allow users sync into this tenant"</strong> (on the target side): cross-tenant sync needs both.</li>
</ul>
<p>The defaults may surprise you. B2B collaboration is allowed in both directions with every tenant in the world, and B2B direct connect is blocked. A hardened tenant changes the default to block, and allows its partners by name.</p>
<blockquote>💡 Real world: after an acquisition, run cross-tenant sync from the acquired tenant (source) into the parent's (target), scoped to a group, as members, with MFA trust on. Engineers get SSO into the parent's apps on the first day, and when somebody leaves, removing them in the source tenant removes them everywhere.</blockquote>
<p>That answers the third request. But a guest account is a poor fit for the first one: nobody wants to manage 200 guest accounts per engineer.</p>`,
        he: `<p>לאנשים כבר יש חשבון בבית, ולא רוצים לתת להם עוד אחד עם עוד סיסמה. ב-Entra יש לזה ארבעה פיצ'רים, ושמותיהם מבלבלים. העמודה השלישית מפרידה ביניהם היטב: האם נוצר אובייקט user ב-tenant שלך?</p>
<table>
<tr><th>פיצ'ר</th><th>מה הוא עושה</th><th>נוצר אובייקט ב-tenant של ה-resource?</th><th>מתי משתמשים</th></tr>
<tr><td><strong>B2B collaboration</strong></td><td>מזמינים user חיצוני; הוא מתחבר עם ה-credentials של הבית</td><td>כן, user מסוג guest (או external member)</td><td>שותפים, ספקים, apps ו-Azure RBAC</td></tr>
<tr><td><strong>B2B direct connect</strong></td><td>אמון הדדי דו-כיווני, בלי אובייקט user</td><td>לא</td><td>רק Teams shared channels</td></tr>
<tr><td><strong>Cross-tenant synchronization</strong></td><td>מנוע provisioning חד-כיווני שיוצר, מעדכן ומוחק B2B users</td><td>כן, כברירת מחדל external <em>member</em></td><td>ה-tenants שלך עצמך (מיזוגים, חברות בנות)</td></tr>
<tr><td><strong>Multitenant organization (MTO)</strong></td><td>קבוצת tenants שמסמנת "כל אלה זה אנחנו"</td><td>משתמש ב-B2B members</td><td>חוויה טובה יותר ב-Teams וב-Viva Engage בין ה-tenants שלך</td></tr>
</table>
<p>מהנדס של שותף שצריך אפליקציה אחת מקבל B2B collaboration. בשביל 3,000 העובדים שלנו אף אחד לא רוצה לשלוח הזמנות ביד, ולכן שם מתאים cross-tenant synchronization: הוא יוצר, מעדכן ומוחק את ה-users בשבילך.</p>
<p>בכל הארבעה שולטים ממקום אחד, ה-<strong>cross-tenant access settings</strong>. מגדירים אותם לפי ה-tenant ID של כל שותף, עם ברירות מחדל לכל השאר:</p>
<ul>
<li><strong>Outbound</strong>: האם ה-users <em>שלי</em> יכולים ללכת ל-tenant X, ולאילו apps?</li>
<li><strong>Inbound</strong>: האם users שמגיעים מ-tenant X יכולים להיכנס, ולאילו apps?</li>
<li><strong>Trust settings</strong> (ב-inbound): לקבל את ה-claims של השותף על <strong>MFA</strong>, על <strong>compliant device</strong> ועל <strong>hybrid-joined device</strong>, כדי שה-Conditional Access שלך לא יכריח אנשים להירשם ל-MFA פעם שנייה אצלך.</li>
<li><strong>Automatic redemption</strong> (בשני הצדדים) וההגדרה <strong>"allow users sync into this tenant"</strong> (בצד היעד): את שתיהן cross-tenant sync צריך.</li>
</ul>
<p>ברירות המחדל אולי יפתיעו אותך. B2B collaboration מותר בשני הכיוונים מול כל tenant בעולם, ו-B2B direct connect חסום. ב-tenant מוקשח הופכים את ברירת המחדל לחסימה, ומאשרים שותפים לפי שם.</p>
<blockquote>💡 מהשטח: אחרי רכישה מריצים cross-tenant sync מה-tenant הנרכש (source) לתוך ה-tenant של חברת האם (target), עם scope של group, כ-members, ועם MFA trust דלוק. המהנדסים מקבלים SSO ל-apps של חברת האם כבר ביום הראשון, וכשמישהו עוזב, הסרה שלו ב-tenant המקור מסירה אותו מכל מקום.</blockquote>
<p>זו התשובה לבקשה השלישית. אבל guest account לא מתאים לראשונה: אף אחד לא רוצה לנהל 200 guest accounts לכל מהנדס.</p>`
      }
    },
    {
      h: { en: "Azure resources across tenants: Lighthouse, private endpoints and customer keys", he: "resources של Azure בין tenants: Lighthouse, private endpoints ומפתחות של הלקוח" },
      body: {
        en: `<p><strong>Azure Lighthouse</strong> turns the direction around. Your engineers don't go to the customer's tenant. The customer's subscription, or one resource group, is projected into yours. The customer deploys a template (or accepts a Marketplace offer) with a <code>registrationDefinition</code> and a <code>registrationAssignment</code> that list <em>your</em> groups and the built-in role of each. From then on your engineers sign in to <em>your</em> tenant, with your MFA, and see all the customers under "My customers".</p>
<p>The core of that template is the list of authorizations. There are two groups here, and the second has a role that's easy to forget: it lets you remove the delegation yourself when the customer leaves.</p>
<pre>"authorizations": [
  { "principalId": "&lt;vendor-ops-group-id&gt;", "principalIdDisplayName": "NOC L2",
    "roleDefinitionId": "b24988ac-6180-42a0-ab88-20f7382dd24c" },   // Contributor
  { "principalId": "&lt;vendor-admins-group-id&gt;", "principalIdDisplayName": "Offboarding",
    "roleDefinitionId": "91c1777a-f3dc-4fae-b103-61d183457e46" }    // Registration Assignment Delete
]
$ az deployment sub create -l westeurope --template-file lighthouse.json --parameters @params.json</pre>
<p>Authorizations can also be eligible, meaning just-in-time through PIM, so that Contributor is active only when somebody needs it. Lighthouse solves our first request, but you should know where it stops:</p>
<ul>
<li><strong>It covers the control plane only</strong>, which is requests to <code>management.azure.com</code>. Calls to the data itself (<code>*.blob.core.windows.net</code>, <code>*.vault.azure.net</code>) aren't included.</li>
<li><strong>It takes built-in roles only</strong>: no custom roles, no <strong>Owner</strong>, no role with <code>DataActions</code>, and nothing that writes role assignments, locks or deny assignments. User Access Administrator is allowed only for assigning roles to managed identities, which policy remediation needs.</li>
<li><strong>It isn't Entra ID</strong>: no users, groups, Conditional Access or Graph in the customer's tenant, and no Entra login to VMs.</li>
<li><strong>It has some surprises</strong>: the customer doesn't see your access in <code>az role assignment list</code>, their resource locks don't stop you, Defender for Cloud needs the whole subscription delegated, and you can't delegate between the public cloud and national clouds.</li>
</ul>
<p>Two more needs cross tenants without giving anybody a role. The first is a private network path to a partner's resource. You can't browse their tenant, so you create the <strong>private endpoint</strong> <em>by resource ID</em>, as a request, and the owner approves it. Notice that each command runs in a different tenant:</p>
<pre># In tenant A (consumer)
az network private-endpoint create -g rg-net -n pe-partner-blob \\
  --vnet-name hub --subnet pe --manual-request true \\
  --private-connection-resource-id /subscriptions/&lt;B-sub&gt;/resourceGroups/rg/providers/Microsoft.Storage/storageAccounts/partnerdata \\
  --group-id blob --connection-name to-partner --request-message "Acme ticket 4411"
# In tenant B (provider)
az network private-endpoint-connection approve --id &lt;connection-id&gt; --description "approved"</pre>
<p>The second is encryption with the customer's key (<strong>CMK</strong>, customer-managed key): your storage account in tenant A is encrypted with a key in the <em>customer's</em> Key Vault in tenant B. It uses the parts from the previous sections. You have a multitenant app with a managed identity as its FIC. The customer consents to the app and gives its service principal the role <strong>Key Vault Crypto Service Encryption User</strong> on the key. Then you run:</p>
<pre>az storage account create ... --encryption-key-source Microsoft.Keyvault \\
  --encryption-key-vault &lt;B-vault-uri&gt; --encryption-key-name &lt;key&gt; \\
  --key-vault-user-identity-id &lt;uami-resource-id&gt; --key-vault-federated-client-id &lt;app-id&gt;</pre>
<p>The customer can revoke the key at any moment, and then your copy of the data can't be read. That's exactly why they ask for it. The network side of private access is covered in <a href="#/lesson/iso-5-private-access">private access</a>.</p>
<p>Azure has a different tool for each case. In AWS nearly everything goes through one idea, the role.</p>`,
        he: `<p><strong>Azure Lighthouse</strong> הופך את הכיוון. המהנדסים שלך לא נכנסים ל-tenant של הלקוח. ה-subscription של הלקוח, או resource group אחד, מוקרן לתוך שלך. הלקוח עושה deploy ל-template (או מאשר הצעה ב-Marketplace) עם <code>registrationDefinition</code> ו-<code>registrationAssignment</code>, שמפרטים את ה-groups <em>שלך</em> ואת ה-built-in role של כל אחד. מאותו רגע המהנדסים שלך מתחברים ל-tenant <em>שלך</em>, עם ה-MFA שלך, ורואים את כל הלקוחות תחת "My customers".</p>
<p>הלב של ה-template הזה הוא רשימת ה-authorizations. יש כאן שני groups, ולשני יש role שקל לשכוח: הוא מאפשר לך להסיר את ה-delegation בעצמך כשהלקוח עוזב.</p>
<pre>"authorizations": [
  { "principalId": "&lt;vendor-ops-group-id&gt;", "principalIdDisplayName": "NOC L2",
    "roleDefinitionId": "b24988ac-6180-42a0-ab88-20f7382dd24c" },   // Contributor
  { "principalId": "&lt;vendor-admins-group-id&gt;", "principalIdDisplayName": "Offboarding",
    "roleDefinitionId": "91c1777a-f3dc-4fae-b103-61d183457e46" }    // Registration Assignment Delete
]
$ az deployment sub create -l westeurope --template-file lighthouse.json --parameters @params.json</pre>
<p>authorizations יכולות להיות גם eligible, כלומר just-in-time דרך PIM, כך ש-Contributor פעיל רק כשמישהו צריך אותו. Lighthouse פותר את הבקשה הראשונה שלנו, אבל חשוב לדעת איפה הוא נעצר:</p>
<ul>
<li><strong>הוא מכסה רק את ה-control plane</strong>, כלומר בקשות ל-<code>management.azure.com</code>. קריאות לדאטה עצמו (<code>*.blob.core.windows.net</code>, <code>*.vault.azure.net</code>) לא כלולות.</li>
<li><strong>הוא מקבל רק built-in roles</strong>: בלי custom roles, בלי <strong>Owner</strong>, בלי role עם <code>DataActions</code>, ובלי שום דבר שכותב role assignments, locks או deny assignments. User Access Administrator מותר רק כדי לשייך roles ל-managed identities, דבר ש-policy remediation צריך.</li>
<li><strong>הוא לא Entra ID</strong>: אין users, groups, Conditional Access או Graph ב-tenant של הלקוח, ואין login של Entra ל-VMs.</li>
<li><strong>יש בו כמה הפתעות</strong>: הלקוח לא רואה את הגישה שלך ב-<code>az role assignment list</code>, ה-resource locks שלו לא עוצרים אותך, Defender for Cloud דורש delegation של כל ה-subscription, ואין delegation בין ה-public cloud ל-national clouds.</li>
</ul>
<p>עוד שני צרכים חוצים tenants בלי לתת לאף אחד role. הראשון הוא נתיב רשת פרטי ל-resource של שותף. אי אפשר לדפדף ב-tenant שלו, ולכן יוצרים את ה-<strong>private endpoint</strong> <em>לפי resource ID</em>, כבקשה, והבעלים מאשר אותה. שים לב שכל פקודה רצה ב-tenant אחר:</p>
<pre># In tenant A (consumer)
az network private-endpoint create -g rg-net -n pe-partner-blob \\
  --vnet-name hub --subnet pe --manual-request true \\
  --private-connection-resource-id /subscriptions/&lt;B-sub&gt;/resourceGroups/rg/providers/Microsoft.Storage/storageAccounts/partnerdata \\
  --group-id blob --connection-name to-partner --request-message "Acme ticket 4411"
# In tenant B (provider)
az network private-endpoint-connection approve --id &lt;connection-id&gt; --description "approved"</pre>
<p>השני הוא הצפנה עם המפתח של הלקוח (<strong>CMK</strong>, ראשי תיבות של customer-managed key): ה-storage account שלך ב-tenant A מוצפן עם מפתח ב-Key Vault <em>של הלקוח</em>, ב-tenant B. החלקים מוכרים מהחלקים הקודמים. לך יש multitenant app עם managed identity בתור ה-FIC שלו. הלקוח נותן consent ל-app, ונותן ל-service principal שלו את ה-role <strong>Key Vault Crypto Service Encryption User</strong> על המפתח. ואז אתה מריץ:</p>
<pre>az storage account create ... --encryption-key-source Microsoft.Keyvault \\
  --encryption-key-vault &lt;B-vault-uri&gt; --encryption-key-name &lt;key&gt; \\
  --key-vault-user-identity-id &lt;uami-resource-id&gt; --key-vault-federated-client-id &lt;app-id&gt;</pre>
<p>הלקוח יכול לבטל את המפתח בכל רגע, ואז אי אפשר לקרוא את הדאטה ששמור אצלך. בדיוק בגלל זה הוא מבקש את זה. הצד הרשתי של גישה פרטית מוסבר ב-<a href="#/lesson/iso-5-private-access">private access</a>.</p>
<p>ל-Azure יש כלי אחר לכל מקרה. ב-AWS כמעט הכול עובר דרך רעיון אחד, ה-role.</p>`
      }
    },
    {
      h: { en: "AWS: roles, ExternalId and the two-sided policy", he: "AWS: roles, ExternalId ו-policy משני הצדדים" },
      body: {
        en: `<p>The second request was a SaaS that reads a customer's bucket. In AWS the customer creates a <strong>role</strong> in their account, and its <em>trust policy</em> says who may use it: your account or, better, one specific role in it. Your side calls <code>sts:AssumeRole</code> and gets temporary credentials for between 15 minutes and 12 hours (up to 1 hour if you came from another role). Your own identity policy has to allow <code>sts:AssumeRole</code> on that ARN too. Look at the condition in this trust policy:</p>
<pre>{
  "Version": "2012-10-17",
  "Statement": [{
    "Effect": "Allow",
    "Principal": { "AWS": "arn:aws:iam::111122223333:role/vendor-collector" },
    "Action": "sts:AssumeRole",
    "Condition": { "StringEquals": { "sts:ExternalId": "cust-7f3a9c2e-acme" } }
  }]
}
$ aws sts assume-role --role-arn arn:aws:iam::444455556666:role/VendorReadOnly \\
    --role-session-name vendor-acme --external-id cust-7f3a9c2e-acme</pre>
<p>Why is the <strong>ExternalId</strong> there? Role ARNs aren't secret. Suppose customer B types customer A's ARN into your settings page. Your service is trusted by A, so it would happily read A's account and show the result to B. This is called the <strong>confused deputy</strong> problem: a trusted service is tricked into using its power for the wrong person.</p>
<p>The ExternalId closes that gap. <em>You</em> generate it, one per customer, keep it in the customer's record, and always send it. The customer never chooses it. When B gives you A's ARN, your service sends B's ExternalId, and A's role refuses. It isn't a password. It connects "which customer asked" with "which account is touched".</p>
<p>The other way to give access needs no role: a <strong>resource-based policy</strong> on the thing itself. S3 buckets, KMS keys, SQS, SNS, Lambda, ECR and Secrets Manager have them. Across accounts, both sides must agree, and with encryption there are two resources. To read an object encrypted with <strong>SSE-KMS</strong> from another account you need <em>four</em> permissions:</p>
<ul>
<li>For <code>s3:GetObject</code>: the owner's bucket policy, and the reader's identity policy.</li>
<li>For <code>kms:Decrypt</code>: the owner's <strong>key policy</strong>, and the reader's identity policy.</li>
</ul>
<p>The key policy is the one people forget. And an object encrypted with the AWS-managed key <code>aws/s3</code> can't be shared across accounts at all, so use a customer managed key.</p>
<p>Inside your own organization you don't want to list account numbers. This bucket policy allows any principal, and the condition is what makes that safe:</p>
<pre>// Bucket policy: any principal in MY org, nobody else
{ "Effect": "Allow", "Principal": "*", "Action": "s3:GetObject",
  "Resource": "arn:aws:s3:::acme-shared/*",
  "Condition": { "StringEquals": { "aws:PrincipalOrgID": "o-a1b2c3d4e5" } } }</pre>
<p><code>aws:PrincipalOrgID</code> in a resource policy means "only callers from my organization". Its mirror, <code>aws:ResourceOrgID</code> in an identity policy or an SCP, means "my people may touch only resources of my organization", which stops data from being copied to an attacker's bucket. Together they form a data perimeter, and RCPs enforce it across the whole organization.</p>
<p>Two more services complete the picture. <strong>AWS RAM</strong> shares the resource itself: subnets (only inside your organization, which is what a shared VPC is), Transit Gateways, Route 53 Resolver rules, prefix lists, IPAM pools, License Manager configurations and more. <strong>IAM Identity Center</strong> is for people: one login, and permission sets mapped to the accounts of your organization. For people from an outside vendor, prefer a role in your account that their own SSO role assumes.</p>
<p>One cloud is left, and then we can put it all in one table.</p>`,
        he: `<p>הבקשה השנייה הייתה SaaS שקורא bucket של לקוח. ב-AWS הלקוח יוצר <strong>role</strong> ב-account שלו, וה-<em>trust policy</em> של ה-role אומר מי יכול להשתמש בו: ה-account שלך או, עדיף, role אחד מסוים בתוכו. הצד שלך קורא ל-<code>sts:AssumeRole</code> ומקבל credentials זמניים, מ-15 דקות ועד 12 שעות (עד שעה אחת אם הגעת מ-role אחר). גם ה-identity policy שלך חייב לאפשר <code>sts:AssumeRole</code> על ה-ARN הזה. הסתכל על התנאי ב-trust policy:</p>
<pre>{
  "Version": "2012-10-17",
  "Statement": [{
    "Effect": "Allow",
    "Principal": { "AWS": "arn:aws:iam::111122223333:role/vendor-collector" },
    "Action": "sts:AssumeRole",
    "Condition": { "StringEquals": { "sts:ExternalId": "cust-7f3a9c2e-acme" } }
  }]
}
$ aws sts assume-role --role-arn arn:aws:iam::444455556666:role/VendorReadOnly \\
    --role-session-name vendor-acme --external-id cust-7f3a9c2e-acme</pre>
<p>למה ה-<strong>ExternalId</strong> נמצא שם? ה-ARNs של roles הם לא סוד. נניח שלקוח B מקליד בדף ההגדרות שלך את ה-ARN של לקוח A. לקוח A סומך על השירות שלך, ולכן השירות היה קורא בשמחה את ה-account של A ומציג את התוצאה ל-B. לזה קוראים בעיית ה-<strong>confused deputy</strong>: שירות שסומכים עליו מרומה, ומשתמש בכוח שלו בשביל האדם הלא נכון.</p>
<p>ה-ExternalId סוגר את הפער הזה. <em>אתה</em> מייצר אותו, אחד לכל לקוח, שומר אותו ברשומת הלקוח ושולח אותו תמיד. הלקוח אף פעם לא בוחר אותו. כש-B נותן לך את ה-ARN של A, השירות שלך שולח את ה-ExternalId של B, וה-role של A מסרב. זו לא סיסמה. זה הקישור בין "איזה לקוח ביקש" לבין "באיזה account נוגעים".</p>
<p>הדרך השנייה לתת גישה לא צריכה role: <strong>resource-based policy</strong> על הדבר עצמו. יש כאלה ל-S3 buckets, ל-KMS keys, ל-SQS, ל-SNS, ל-Lambda, ל-ECR ול-Secrets Manager. בין accounts שני הצדדים צריכים להסכים, וכשיש הצפנה יש שני resources. כדי לקרוא מ-account אחר אובייקט שמוצפן ב-<strong>SSE-KMS</strong> צריך <em>ארבע</em> הרשאות:</p>
<ul>
<li>בשביל <code>s3:GetObject</code>: ה-bucket policy של הבעלים, וה-identity policy של הקורא.</li>
<li>בשביל <code>kms:Decrypt</code>: ה-<strong>key policy</strong> של הבעלים, וה-identity policy של הקורא.</li>
</ul>
<p>את ה-key policy אנשים שוכחים. ואובייקט שמוצפן עם המפתח המנוהל של AWS, <code>aws/s3</code>, לא ניתן לשיתוף בין accounts בכלל, ולכן צריך customer managed key.</p>
<p>בתוך הארגון שלך לא רוצים לרשום מספרי accounts. ה-bucket policy הזה מתיר לכל principal, והתנאי הוא מה שהופך את זה לבטוח:</p>
<pre>// Bucket policy: any principal in MY org, nobody else
{ "Effect": "Allow", "Principal": "*", "Action": "s3:GetObject",
  "Resource": "arn:aws:s3:::acme-shared/*",
  "Condition": { "StringEquals": { "aws:PrincipalOrgID": "o-a1b2c3d4e5" } } }</pre>
<p><code>aws:PrincipalOrgID</code> בתוך resource policy אומר "רק מי שקורא מהארגון שלי". תמונת הראי שלו, <code>aws:ResourceOrgID</code> בתוך identity policy או SCP, אומרת "האנשים שלי נוגעים רק ב-resources של הארגון שלי", וזה עוצר העתקה של דאטה ל-bucket של תוקף. יחד הם יוצרים data perimeter, ו-RCPs אוכפים אותו על כל הארגון.</p>
<p>עוד שני שירותים משלימים את התמונה. <strong>AWS RAM</strong> משתף את ה-resource עצמו: subnets (רק בתוך הארגון שלך, וזה מה שנקרא shared VPC), Transit Gateways, Route 53 Resolver rules, prefix lists, IPAM pools, הגדרות של License Manager ועוד. <strong>IAM Identity Center</strong> מיועד לאנשים: login אחד, ו-permission sets שממופים ל-accounts בארגון שלך. לאנשים של ספק חיצוני עדיף role ב-account שלך, שה-role של ה-SSO שלהם עושה לו assume.</p>
<p>נשאר ענן אחד, ואז אפשר לרכז הכול בטבלה אחת.</p>`
      }
    },
    {
      h: { en: "GCP, one table for every request, and 200 tenants", he: "GCP, טבלה אחת לכל בקשה, ו-200 tenants" },
      body: {
        en: `<p><strong>GCP</strong> is the simplest of the three. An IAM binding accepts any principal, so you can give <code>roles/storage.objectViewer</code> to <code>serviceAccount:collector@vendor-prj.iam.gserviceaccount.com</code> even though it belongs to another organization. There is no local copy and no role to assume.</p>
<p>Something has to stop people from sharing with the whole world, and that's <strong>domain-restricted sharing</strong>, set as an org policy. The older constraint is <code>iam.allowedPolicyMemberDomains</code>, which works by the <em>customer ID</em> of a Workspace or Cloud Identity (for example <code>C03ab12cd</code>). The newer managed one is <code>iam.managed.allowedPolicyMembers</code>, which takes explicit principals and principal sets and supports a dry run. Both block only new grants, and existing foreign bindings stay. Newer organizations have it enforced by default, so a grant across organizations needs an exception on that project. For workloads outside Google, <strong>Workload Identity Federation</strong> (with providers for AWS, Azure, OIDC and SAML) replaces service account keys.</p>
<p>Now everything we've seen fits into one table. Find our three requests in it before you read on:</p>
<table>
<tr><th>Scenario</th><th>Mechanism</th></tr>
<tr><td>MSP/NOC operates customer Azure subscriptions</td><td>Azure Lighthouse (+ PIM eligible)</td></tr>
<tr><td>SaaS reads customer's M365/Graph or Azure data plane</td><td>Multitenant app + admin consent, app-only, FIC instead of secret</td></tr>
<tr><td>Partner engineers need an app or portal in your tenant</td><td>B2B collaboration + inbound trust for MFA</td></tr>
<tr><td>Merger: two tenants, one workforce</td><td>Cross-tenant sync (members) + MTO; consolidate later</td></tr>
<tr><td>Private network path to another tenant's PaaS</td><td>Private Endpoint by resource ID, manual approval</td></tr>
<tr><td>Customer holds the encryption key for your storage</td><td>Cross-tenant CMK</td></tr>
<tr><td>SaaS reads customer AWS account</td><td>Cross-account role + vendor-generated ExternalId</td></tr>
<tr><td>Share a bucket/queue inside your AWS org</td><td>Resource policy + aws:PrincipalOrgID (+ KMS key policy)</td></tr>
<tr><td>Share subnets / TGW / DNS rules</td><td>AWS RAM</td></tr>
<tr><td>Vendor needs a GCP bucket</td><td>IAM binding to vendor SA + DRS exception</td></tr>
</table>
<p>The first request, operating subscriptions, is Lighthouse. The second is a cross-account role with an ExternalId that you generate. The third is cross-tenant sync. In none of them did anybody send a password.</p>
<blockquote>💡 Real world: this is how it looks for an MSP with 200 customer tenants in Azure. Onboarding is one Marketplace offer, in which each customer accepts a Lighthouse delegation to 3 groups: Reader always, Contributor eligible through PIM for 8 hours with approval, and Registration Assignment Delete. Work on the data plane (Key Vault, Log Analytics queries in the customer's workspace) goes through one multitenant app, "msp-automation", with consent in each tenant and a managed identity as its FIC, so there are no secrets to rotate. A weekly job lists <code>managedByTenants</code> on every subscription and the enterprise apps in every tenant, and compares them with the CRM to find access that stayed after a customer left.</blockquote>
<p>If you remember one thing, make it the two signatures: the home side proves who you are, and the resource side decides what you may do. When something fails across a border, check which signature is missing. From here, <a href="#/lesson/cloud-aws-iam-deep">IAM Policy Evaluation</a> shows how AWS adds up all those policies, and <a href="#/lesson/saas-private-connectivity">private connectivity for a SaaS</a> covers the network side of working with customers.</p>`,
        he: `<p><strong>GCP</strong> הוא הפשוט מהשלושה. IAM binding מקבל כל principal, ולכן אפשר לתת <code>roles/storage.objectViewer</code> ל-<code>serviceAccount:collector@vendor-prj.iam.gserviceaccount.com</code> אף שהוא שייך לארגון אחר. אין עותק מקומי ואין role שצריך לעשות לו assume.</p>
<p>משהו צריך לעצור אנשים מלשתף עם כל העולם, וזה <strong>domain-restricted sharing</strong>, שמוגדר כ-org policy. ה-constraint הישן הוא <code>iam.allowedPolicyMemberDomains</code>, שעובד לפי ה-<em>customer ID</em> של Workspace או Cloud Identity (למשל <code>C03ab12cd</code>). החדש, שהוא managed, הוא <code>iam.managed.allowedPolicyMembers</code>, והוא מקבל principals ו-principal sets מפורשים ותומך ב-dry run. שניהם חוסמים רק הרשאות חדשות, ו-bindings זרים שכבר קיימים נשארים. בארגונים חדשים יותר זה נאכף כברירת מחדל, ולכן הרשאה בין ארגונים דורשת החרגה על אותו project. ל-workloads שרצים מחוץ ל-Google יש <strong>Workload Identity Federation</strong> (עם providers ל-AWS, ל-Azure, ל-OIDC ול-SAML), שמחליף מפתחות של service account.</p>
<p>עכשיו כל מה שראינו נכנס לטבלה אחת. מצא בה את שלוש הבקשות שלנו לפני שאתה ממשיך לקרוא:</p>
<table>
<tr><th>תרחיש</th><th>מנגנון</th></tr>
<tr><td>MSP או NOC שמתפעל subscriptions של לקוחות ב-Azure</td><td>Azure Lighthouse (+ PIM eligible)</td></tr>
<tr><td>SaaS שקורא M365/Graph או data plane של Azure אצל הלקוח</td><td>Multitenant app עם admin consent, app-only, ו-FIC במקום secret</td></tr>
<tr><td>מהנדסים של שותף צריכים app או פורטל ב-tenant שלך</td><td>B2B collaboration עם inbound trust ל-MFA</td></tr>
<tr><td>מיזוג: שני tenants, כוח אדם אחד</td><td>Cross-tenant sync (כ-members) ו-MTO; איחוד אחר כך</td></tr>
<tr><td>נתיב רשת פרטי ל-PaaS של tenant אחר</td><td>Private Endpoint לפי resource ID, עם אישור ידני</td></tr>
<tr><td>הלקוח מחזיק את מפתח ההצפנה של ה-storage שלך</td><td>CMK בין tenants</td></tr>
<tr><td>SaaS שקורא account של לקוח ב-AWS</td><td>Cross-account role עם ExternalId שהספק מייצר</td></tr>
<tr><td>שיתוף bucket או queue בתוך ה-org שלך ב-AWS</td><td>Resource policy עם aws:PrincipalOrgID (ועוד key policy של KMS)</td></tr>
<tr><td>שיתוף subnets, TGW או חוקי DNS</td><td>AWS RAM</td></tr>
<tr><td>ספק צריך bucket ב-GCP</td><td>IAM binding ל-SA של הספק, עם החרגה ב-DRS</td></tr>
</table>
<p>הבקשה הראשונה, לתפעל subscriptions, היא Lighthouse. השנייה היא cross-account role עם ExternalId שאתה מייצר. השלישית היא cross-tenant sync. באף אחת מהן אף אחד לא שלח סיסמה.</p>
<blockquote>💡 מהשטח: ככה זה נראה אצל MSP עם 200 tenants של לקוחות ב-Azure. ה-onboarding הוא הצעה אחת ב-Marketplace, שבה כל לקוח מאשר delegation של Lighthouse ל-3 groups: Reader תמיד, Contributor כ-eligible דרך PIM ל-8 שעות עם אישור, ו-Registration Assignment Delete. עבודה על ה-data plane (Key Vault, שאילתות Log Analytics ב-workspace של הלקוח) עוברת דרך multitenant app אחד, "msp-automation", עם consent בכל tenant ועם managed identity בתור ה-FIC שלו, ולכן אין סודות לסובב. job שבועי מושך את <code>managedByTenants</code> מכל subscription ואת ה-enterprise apps מכל tenant, ומשווה מול ה-CRM כדי למצוא גישה שנשארה אחרי שלקוח עזב.</blockquote>
<p>אם תזכור דבר אחד, שיהיו אלה שתי החתימות: הצד של הבית מוכיח מי אתה, והצד של ה-resource מחליט מה מותר לך. כשמשהו נכשל מעבר לגבול, בדוק איזו חתימה חסרה. מכאן, <a href="#/lesson/cloud-aws-iam-deep">IAM Policy Evaluation</a> מראה איך AWS מחשב את כל ה-policies האלה יחד, ו-<a href="#/lesson/saas-private-connectivity">חיבור פרטי ל-SaaS</a> מכסה את הצד הרשתי של עבודה עם לקוחות.</p>`
      }
    }
  ],
  diagram: "Vendor / MSP tenant or account                 Customer tenant or account\n------------------------------                 ---------------------------------\nEngineers (own SSO + MFA) --- Lighthouse ----> subscription (control plane only)\nWorkload (managed identity)\n   | MI token as client assertion (FIC)\n   v\nMultitenant app (1 registration) -- consent -> service principal (gets roles)\nAWS role vendor-collector ---- AssumeRole ---> role VendorReadOnly\n                              + ExternalId     trust policy: vendor ARN + ExternalId\nApp needs a customer-held key ---------------> Key Vault / KMS key policy\nApp needs a private path ---- PE by ID ------> PaaS resource (owner approves)",
  handsOn: [
    { cmd: "az account list --query \"[].{name:name, home:homeTenantId, managedBy:managedByTenants[].tenantId}\" -o table", what: { en: "See which subscriptions are yours and which are projected in from other tenants via Lighthouse.", he: "לראות אילו subscriptions שלך ואילו מוקרנים מ-tenants אחרים דרך Lighthouse." } },
    { cmd: "az ad sp list --all --query \"[?appOwnerOrganizationId!='<your-tenant-id>'].{name:displayName, owner:appOwnerOrganizationId}\" -o table", what: { en: "List service principals of apps owned by other tenants: every vendor you consented to. Review their permissions.", he: "לרשום service principals של apps שבבעלות tenants אחרים: כל ספק שנתת לו consent. תבדוק את ההרשאות שלהם." } },
    { cmd: "aws sts assume-role --role-arn arn:aws:iam::444455556666:role/VendorReadOnly --role-session-name test --external-id wrong-id", what: { en: "Prove the ExternalId condition works: with a wrong id you must get AccessDenied.", he: "להוכיח שתנאי ה-ExternalId עובד: עם id שגוי חייבים לקבל AccessDenied." } },
    { cmd: "aws accessanalyzer list-findings --analyzer-arn <org-analyzer-arn> --filter '{\"isPublic\":{\"eq\":[false]}}'", what: { en: "IAM Access Analyzer with zone of trust = your org lists every role, bucket and key shared outside it.", he: "IAM Access Analyzer עם zone of trust שהוא ה-org שלך מציג כל role, bucket ומפתח ששותפו מחוצה לו." } },
    { cmd: "gcloud org-policies describe iam.allowedPolicyMemberDomains --project=my-prj --effective", what: { en: "Check whether domain-restricted sharing will block a grant to another org's principal before you try it.", he: "לבדוק אם domain-restricted sharing יחסום הרשאה ל-principal מ-org אחר לפני שאתה מנסה." } }
  ],
  mnemonic: {
    en: "Two keys for every door: home proves WHO, resource decides WHAT. Azure = consent, AWS = trust + ExternalId, data needs the key policy too.",
    he: "שני מפתחות לכל דלת: הבית מוכיח מי, ה-resource מחליט מה. ב-Azure זה consent, ב-AWS זה trust ועוד ExternalId, ולדאטה צריך גם את ה-key policy."
  },
  pitfalls: [
    { en: "Consent sprawl: one 'Grant admin consent' click gives a vendor app-only Mail.Read or Directory.ReadWrite.All on the whole tenant, forever. Restrict user consent, use the admin consent workflow, and review enterprise apps owned by other tenants every quarter.", he: "Consent sprawl: לחיצה אחת על 'Grant admin consent' נותנת לספק Mail.Read או Directory.ReadWrite.All מסוג app-only על כל ה-tenant, לתמיד. תגביל user consent, תשתמש ב-admin consent workflow, ותעבור כל רבעון על enterprise apps שבבעלות tenants אחרים." },
    { en: "Long-lived secrets: a client secret per multitenant app, or IAM user access keys handed to a vendor. One leak opens every customer. Use federated credentials, managed identities and AssumeRole.", he: "סודות ארוכי-חיים: client secret לכל multitenant app, או access keys של IAM user שנמסרו לספק. דליפה אחת פותחת את כל הלקוחות. תשתמש ב-federated credentials, ב-managed identities וב-AssumeRole." },
    { en: "Missing or customer-chosen ExternalId. Without it any customer can point your service at another customer's role ARN; if customers type it themselves it doesn't help. Generate it server-side, unique per tenant.", he: "ExternalId חסר, או כזה שהלקוח בוחר. בלעדיו כל לקוח יכול לכוון את השירות שלך ל-ARN של role של לקוח אחר; ואם הלקוחות מקלידים אותו בעצמם, הוא לא עוזר. תייצר אותו בצד השרת, ייחודי לכל tenant." },
    { en: "Bucket policy right, KMS key policy forgotten: cross-account GetObject on an SSE-KMS object fails with AccessDenied (on kms:Decrypt). Or the object uses aws/s3, which can never be shared cross-account.", he: "ה-bucket policy נכון אבל ה-key policy של KMS נשכח: GetObject בין accounts על אובייקט עם SSE-KMS נכשל עם AccessDenied (על kms:Decrypt). או שהאובייקט מוצפן ב-aws/s3, שאי אפשר לשתף בין accounts בכלל." },
    { en: "Assuming Lighthouse covers everything: it's control plane only, built-in roles without DataActions, no Owner, no Entra. Plan a separate path (multitenant app, B2B) for Key Vault secrets, blob data and directory work.", he: "להניח ש-Lighthouse מכסה הכל: הוא רק control plane, רק built-in roles בלי DataActions, בלי Owner ובלי Entra. תתכנן נתיב נפרד (multitenant app או B2B) ל-secrets ב-Key Vault, לדאטה ב-blob ולעבודה על ה-directory." }
  ],
  interview: [
    {
      q: { en: "You're building a SaaS that reads customers' S3 buckets. Design the access model.", he: "אתה בונה SaaS שקורא S3 buckets של לקוחות. תתכנן את מודל הגישה." },
      a: { en: "Customer deploys a CloudFormation stack that creates a read-only role trusting one dedicated vendor role ARN, with sts:ExternalId = a UUID we generated for that tenant. Our workers run with short-lived credentials (no IAM users), assume the role per job, session name = tenant id for CloudTrail. If buckets are SSE-KMS with a CMK, the stack also adds kms:Decrypt to the role and the customer's key policy must allow it. Least privilege on specific bucket ARNs, an SCP/RCP-friendly design, and a disconnect flow that deletes the stack.", he: "הלקוח מריץ CloudFormation stack שיוצר role לקריאה בלבד, שסומך על ARN של role ייעודי אחד של הספק, עם sts:ExternalId שהוא UUID שאנחנו יצרנו ל-tenant הזה. ה-workers שלנו רצים עם credentials קצרי-חיים (בלי IAM users), עושים assume ל-role לכל job, ו-session name הוא ה-tenant id בשביל CloudTrail. אם ה-buckets מוצפנים ב-SSE-KMS עם CMK, ה-stack מוסיף kms:Decrypt ל-role, וה-key policy של הלקוח חייב לאפשר את זה. Least privilege על ARNs ספציפיים של buckets, תכנון שמסתדר עם SCP ו-RCP, ותהליך ניתוק שמוחק את ה-stack." }
    },
    {
      q: { en: "Lighthouse vs B2B guest accounts for an MSP managing 200 Azure customers?", he: "Lighthouse מול B2B guest accounts ל-MSP שמנהל 200 לקוחות ב-Azure?" },
      a: { en: "Lighthouse for Azure resource management: engineers keep one identity and your MFA/CA, access is granted to your groups so joiners/leavers are handled in your tenant, and you get a single cross-customer view. Guests mean 200 x N accounts to lifecycle, each subject to the customer's CA. But Lighthouse is ARM-only and built-in roles without DataActions; for Entra admin or data-plane access you still need a multitenant app or (scoped, time-boxed) B2B, and for M365 the partner GDAP model.", he: "Lighthouse לניהול resources של Azure: למהנדסים יש זהות אחת וה-MFA וה-CA שלך, הגישה ניתנת ל-groups שלך כך שמצטרפים ועוזבים מטופלים ב-tenant שלך, ויש תצוגה אחת לכל הלקוחות. Guests זה 200 כפול N חשבונות לנהל להם lifecycle, וכל אחד כפוף ל-CA של הלקוח. אבל Lighthouse הוא רק ARM ורק built-in roles בלי DataActions; לניהול Entra או לגישת data plane עדיין צריך multitenant app או B2B (מוגבל ב-scope ובזמן), ול-M365 את מודל ה-GDAP של שותפים." }
    },
    {
      q: { en: "What does ExternalId protect against, and why isn't it a secret?", he: "ממה ExternalId מגן, ולמה הוא לא סוד?" },
      a: { en: "The confused deputy: a multi-customer service being tricked into using its trusted identity on the wrong customer's role. The vendor generates and always sends the per-customer ExternalId, so another customer can't make the vendor present yours. Its strength comes from who controls it, not from secrecy.", he: "מ-confused deputy: שירות שמשרת הרבה לקוחות מרומה להשתמש בזהות המהימנה שלו על role של הלקוח הלא נכון. הספק מייצר ותמיד שולח את ה-ExternalId של כל לקוח, כך שלקוח אחר לא יכול לגרום לספק להציג את שלך. הכוח שלו בא ממי ששולט בו, לא מהסודיות שלו." }
    }
  ],
  quiz: [
    {
      q: { en: "A multitenant app is consented in 50 customer tenants. How many app registrations and service principals exist?", he: "Multitenant app קיבל consent ב-50 tenants של לקוחות. כמה app registrations וכמה service principals קיימים?" },
      options: [
        { en: "50 app registrations, 50 service principals", he: "50 app registrations ו-50 service principals" },
        { en: "1 app registration in the home tenant, 51 service principals (home + one per customer)", he: "App registration אחד ב-tenant הבית, ו-51 service principals (הבית ועוד אחד לכל לקוח)" },
        { en: "1 app registration, 1 service principal shared by all tenants", he: "App registration אחד ו-service principal אחד שמשותף לכל ה-tenants" },
        { en: "No service principals; consent is stored on the app", he: "אין service principals; ה-consent נשמר על ה-app" }
      ],
      answer: 1,
      explain: { en: "The application object lives once in the home tenant; each tenant that uses it (including home) gets its own service principal, which holds that tenant's roles and consent grants.", he: "ה-application object קיים פעם אחת ב-tenant הבית; כל tenant שמשתמש בו (כולל הבית) מקבל service principal משלו, ועליו יושבים ה-roles וה-consent של אותו tenant." }
    },
    {
      q: { en: "Your MSP engineers use Lighthouse with Contributor on a customer subscription. Which action fails?", he: "המהנדסים של ה-MSP עובדים עם Lighthouse ו-Contributor על subscription של לקוח. איזו פעולה תיכשל?" },
      options: [
        { en: "Creating a VM", he: "יצירת VM" },
        { en: "Reading a secret value from the customer's Key Vault with their own identity", he: "קריאת ערך של secret מה-Key Vault של הלקוח עם הזהות שלהם" },
        { en: "Creating a Key Vault in the customer subscription", he: "יצירת Key Vault ב-subscription של הלקוח" },
        { en: "Viewing activity logs", he: "צפייה ב-activity logs" }
      ],
      answer: 1,
      explain: { en: "Lighthouse covers Azure Resource Manager (management.azure.com) only. Secret reads go to *.vault.azure.net (data plane) and need DataActions, which Lighthouse roles can't have.", he: "Lighthouse מכסה רק את Azure Resource Manager (management.azure.com). קריאת secrets הולכת ל-*.vault.azure.net (data plane) ודורשת DataActions, ש-roles של Lighthouse לא יכולים להכיל." }
    },
    {
      q: { en: "Account B's role can s3:GetObject on account A's bucket per the bucket policy, yet gets AccessDenied. Objects use SSE-KMS with a customer managed key in A. Most likely cause?", he: "ל-role ב-account B מותר s3:GetObject על ה-bucket של account A לפי ה-bucket policy, ובכל זאת הוא מקבל AccessDenied. האובייקטים מוצפנים ב-SSE-KMS עם customer managed key ב-A. מה הסיבה הסבירה?" },
      options: [
        { en: "S3 doesn't support cross-account access", he: "S3 לא תומך בגישה בין accounts" },
        { en: "The KMS key policy in A (and B's identity policy) don't allow kms:Decrypt for B's role", he: "ה-key policy של KMS ב-A (וה-identity policy ב-B) לא מאפשרים kms:Decrypt ל-role של B" },
        { en: "B must use an IAM user instead of a role", he: "B חייב להשתמש ב-IAM user במקום role" },
        { en: "The bucket must be public", he: "ה-bucket חייב להיות public" }
      ],
      answer: 1,
      explain: { en: "SSE-KMS adds a second resource: the key. Cross-account needs Allow on both sides for both S3 and kms:Decrypt; the key policy is the one people forget.", he: "SSE-KMS מוסיף resource שני: המפתח. בין accounts צריך Allow בשני הצדדים גם ל-S3 וגם ל-kms:Decrypt; ה-key policy הוא מה ששוכחים." }
    },
    {
      q: { en: "Who should generate the sts:ExternalId in a vendor's cross-account role setup?", he: "מי צריך לייצר את ה-sts:ExternalId בהגדרת cross-account role של ספק?" },
      options: [
        { en: "The customer, as a strong random password", he: "הלקוח, כסיסמה אקראית חזקה" },
        { en: "The vendor, unique per customer, and the vendor always sends it in AssumeRole", he: "הספק, ייחודי לכל לקוח, והספק תמיד שולח אותו ב-AssumeRole" },
        { en: "AWS, automatically", he: "AWS, אוטומטית" },
        { en: "Nobody; the role ARN is enough", he: "אף אחד; ה-ARN של ה-role מספיק" }
      ],
      answer: 1,
      explain: { en: "If customers choose it, a malicious customer could choose yours. The vendor controls the mapping customer to ExternalId, which is what stops the confused deputy.", he: "אם הלקוחות בוחרים אותו, לקוח זדוני יכול לבחור את שלך. הספק שולט במיפוי בין לקוח ל-ExternalId, וזה מה שעוצר את ה-confused deputy." }
    },
    {
      q: { en: "After a merger, 3,000 employees of the acquired company need SSO into the parent's apps, kept in sync with HR. Best fit?", he: "אחרי מיזוג, 3,000 עובדים של החברה הנרכשת צריכים SSO ל-apps של חברת האם, מסונכרן עם HR. מה הכי מתאים?" },
      options: [
        { en: "B2B direct connect", he: "B2B direct connect" },
        { en: "Azure Lighthouse", he: "Azure Lighthouse" },
        { en: "Cross-tenant synchronization into the parent tenant as B2B members, with inbound MFA trust", he: "Cross-tenant synchronization לתוך ה-tenant של חברת האם כ-B2B members, עם inbound MFA trust" },
        { en: "Create new cloud-only accounts for everyone in the parent tenant", he: "ליצור לכולם חשבונות cloud-only חדשים ב-tenant של חברת האם" }
      ],
      answer: 2,
      explain: { en: "Cross-tenant sync automates create/update/delete of B2B users across your own tenants. Direct connect is Teams shared channels only; Lighthouse is Azure resources, not app sign-in.", he: "Cross-tenant sync מבצע אוטומטית יצירה, עדכון ומחיקה של B2B users בין ה-tenants שלך. Direct connect הוא רק ל-Teams shared channels; Lighthouse הוא ל-resources של Azure, לא ל-login ל-apps." }
    }
  ],
  related: ["cloud-landing-zones", "cloud-aws-iam-deep", "cloud-iam-security", "iso-5-private-access", "pr-multi-tenancy", "pr-enterprise-integrations"]
});
