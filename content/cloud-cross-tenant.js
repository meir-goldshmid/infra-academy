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
  analogy: {
    en: "Think of two office buildings owned by different companies. A visitor badge (B2B guest) gets you into the other building, issued by their front desk. A cleaning contractor (Lighthouse, a cross-account role) gets a master key to certain floors, but the safe in the CFO's office (the data plane, the KMS key) needs a separate combination. And the courier who says \"I'm here for company X\" must show a delivery code only company X gave him (ExternalId); otherwise anyone can send him to open the wrong door.",
    he: "תחשוב על שני בניינים של שתי חברות שונות. תג מבקר (B2B guest) מכניס אותך לבניין השני, והקבלה שלהם היא שמנפיקה אותו. קבלן הניקיון (Lighthouse, או cross-account role) מקבל מפתח מאסטר לקומות מסוימות, אבל הכספת בחדר של סמנכ\"ל הכספים (ה-data plane, מפתח ה-KMS) דורשת צירוף נפרד. והשליח שאומר \"באתי בשביל חברה X\" צריך להציג קוד משלוח שרק חברה X נתנה לו (ExternalId); אחרת כל אחד יכול לשלוח אותו לפתוח את הדלת הלא נכונה."
  },
  sections: [
    {
      h: { en: "The boundaries you are crossing", he: "הגבולות שאתה חוצה" },
      body: {
        en: `<p>This lesson is about crossing a cloud <em>identity or account</em> boundary: an MSP operating customer clouds, two companies after a merger, a SaaS reading a customer's bucket. (Isolating your own SaaS customers from each other is a different topic, see <a href="#/lesson/pr-multi-tenancy">Multi-Tenancy</a>.)</p>
<table>
<tr><th>Cloud</th><th>Identity boundary</th><th>Resource/billing boundary</th><th>Grouping</th></tr>
<tr><td>Azure</td><td>Entra ID <strong>tenant</strong> (users, groups, apps, service principals)</td><td><strong>Subscription</strong> (trusts exactly one tenant)</td><td>Management groups (inside one tenant)</td></tr>
<tr><td>AWS</td><td>The <strong>account</strong> itself (IAM is per account)</td><td>Account</td><td>Organization, OUs</td></tr>
<tr><td>GCP</td><td>Cloud Identity / Workspace <strong>customer</strong> (domain)</td><td><strong>Project</strong></td><td>Organization, folders</td></tr>
</table>
<p>The key Azure fact: a subscription trusts <strong>one</strong> tenant. Moving it to another tenant deletes every Azure RBAC assignment on it. Management groups never span tenants, so "200 customer tenants" can't be one hierarchy; you need a cross-tenant mechanism.</p>
<p>Every cross-boundary grant has the same shape: <strong>(1)</strong> an identity the home side can authenticate, <strong>(2)</strong> a representation or trust of that identity on the resource side, <strong>(3)</strong> a permission there. Miss any one and you get 403, or worse, too much access. Account structure basics are in <a href="#/lesson/cloud-landing-zones">Landing Zones</a>; AWS evaluation logic in <a href="#/lesson/cloud-aws-iam-deep">IAM Policy Evaluation</a>.</p>`,
        he: `<p>השיעור הזה עוסק בחציית גבול של <em>זהות או account</em> בענן: MSP שמתפעל עננים של לקוחות, שתי חברות אחרי מיזוג, SaaS שקורא bucket של לקוח. (בידוד בין הלקוחות של ה-SaaS שלך זה נושא אחר, ראה <a href="#/lesson/pr-multi-tenancy">Multi-Tenancy</a>.)</p>
<table>
<tr><th>ענן</th><th>גבול זהות</th><th>גבול resources ו-billing</th><th>קיבוץ</th></tr>
<tr><td>Azure</td><td><strong>Tenant</strong> של Entra ID (users, groups, apps, service principals)</td><td><strong>Subscription</strong> (סומך על tenant אחד בדיוק)</td><td>Management groups (בתוך tenant אחד)</td></tr>
<tr><td>AWS</td><td>ה-<strong>account</strong> עצמו (IAM הוא per account)</td><td>Account</td><td>Organization, OUs</td></tr>
<tr><td>GCP</td><td><strong>Customer</strong> של Cloud Identity או Workspace (domain)</td><td><strong>Project</strong></td><td>Organization, folders</td></tr>
</table>
<p>העובדה החשובה ב-Azure: subscription סומך על tenant <strong>אחד</strong>. העברה שלו ל-tenant אחר מוחקת את כל ה-role assignments של Azure RBAC עליו. Management groups אף פעם לא חוצים tenants, כך ש-200 tenants של לקוחות לא יכולים להיות היררכיה אחת; צריך מנגנון שחוצה tenants.</p>
<p>לכל הרשאה שחוצה גבול יש אותו מבנה: <strong>(1)</strong> זהות שהצד של הבית יודע לאמת, <strong>(2)</strong> ייצוג של הזהות הזאת או אמון בה בצד של ה-resource, <strong>(3)</strong> הרשאה שם. חסר אחד מהם ותקבל 403, או גרוע מזה, יותר מדי גישה. יסודות מבנה ה-accounts נמצאים ב-<a href="#/lesson/cloud-landing-zones">Landing Zones</a>, ולוגיקת ה-evaluation של AWS ב-<a href="#/lesson/cloud-aws-iam-deep">IAM Policy Evaluation</a>.</p>`
      }
    },
    {
      h: { en: "Entra: multitenant apps, consent and secretless federation", he: "Entra: multitenant apps, consent ו-federation בלי סודות" },
      body: {
        en: `<p>An <strong>app registration</strong> (application object) lives only in the vendor's home tenant. When a customer admin consents, Entra creates a <strong>service principal</strong> (enterprise app) <em>in the customer's tenant</em>: that local copy is what receives roles, Conditional Access and sign-in logs there. One app, 200 customers, 200 service principals.</p>
<ul>
<li><strong>Delegated</strong> permissions: the app acts as a signed-in user, limited to what the user can do (<code>User.Read</code>, <code>Files.Read</code>).</li>
<li><strong>Application (app-only)</strong> permissions: the app acts as itself with no user (<code>User.Read.All</code>, <code>Mail.Read</code> on every mailbox). Always need admin consent. This is what daemons and SaaS back-ends use.</li>
</ul>
<pre># Send the customer's Global/Privileged Role Admin to the v2.0 admin consent endpoint
https://login.microsoftonline.com/{customer-tenant-id}/v2.0/adminconsent
  ?client_id=11112222-aaaa-bbbb-cccc-333344445555
  &amp;scope=https://graph.microsoft.com/.default
  &amp;redirect_uri=https://app.vendor.com/consent/callback
  &amp;state=8f3c...   # your CSRF token

# Success redirect:
https://app.vendor.com/consent/callback?admin_consent=True&amp;tenant=&lt;guid&gt;&amp;scope=...&amp;state=8f3c...</pre>
<p>App permissions require <code>/.default</code>. Microsoft warns not to trust the returned <code>tenant</code> value for authorization: validate the <code>tid</code> claim in a real token instead.</p>
<p><strong>No client secrets.</strong> Instead of storing a secret per app, add a <strong>federated identity credential (FIC)</strong>. For workloads running in Azure, a <em>user-assigned managed identity</em> can be the FIC on the multitenant app: the workload gets an MI token (audience <code>api://AzureADTokenExchange</code>), exchanges it as a client assertion, and receives a token <em>for the customer tenant</em>. Same pattern for GitHub Actions, AKS workload identity or AWS/GCP tokens.</p>
<pre>$ cat fic.json
{
  "name": "prod-uami",
  "issuer": "https://login.microsoftonline.com/&lt;vendor-tenant-id&gt;/v2.0",
  "subject": "&lt;principal-id-of-the-user-assigned-MI&gt;",
  "audiences": ["api://AzureADTokenExchange"]
}
$ az ad app federated-credential create --id &lt;app-object-id&gt; --parameters fic.json</pre>
<p>Limits: the app and the MI must be in the <em>same</em> (vendor) tenant; cross-tenant works, cross-cloud (public to US Gov) doesn't; max <strong>20 FICs</strong> per app or user-assigned MI; no wildcards; a typo in issuer/subject saves fine and fails only at token exchange.</p>`,
        he: `<p><strong>App registration</strong> (ה-application object) חי רק ב-tenant הבית של הספק. כשאדמין של לקוח נותן consent, Entra יוצר <strong>service principal</strong> (enterprise app) <em>ב-tenant של הלקוח</em>: העותק המקומי הזה הוא מה שמקבל שם roles, Conditional Access ו-sign-in logs. App אחד, 200 לקוחות, 200 service principals.</p>
<ul>
<li>הרשאות <strong>Delegated</strong>: ה-app פועל בשם user מחובר, ומוגבל למה שה-user יכול לעשות (<code>User.Read</code>, <code>Files.Read</code>).</li>
<li>הרשאות <strong>Application</strong> (app-only): ה-app פועל בשם עצמו בלי user (<code>User.Read.All</code>, <code>Mail.Read</code> על כל תיבת דואר). תמיד צריך להן admin consent. בזה משתמשים daemons ו-back-ends של SaaS.</li>
</ul>
<pre># Send the customer's Global/Privileged Role Admin to the v2.0 admin consent endpoint
https://login.microsoftonline.com/{customer-tenant-id}/v2.0/adminconsent
  ?client_id=11112222-aaaa-bbbb-cccc-333344445555
  &amp;scope=https://graph.microsoft.com/.default
  &amp;redirect_uri=https://app.vendor.com/consent/callback
  &amp;state=8f3c...   # your CSRF token

# Success redirect:
https://app.vendor.com/consent/callback?admin_consent=True&amp;tenant=&lt;guid&gt;&amp;scope=...&amp;state=8f3c...</pre>
<p>הרשאות application מחייבות <code>/.default</code>. מיקרוסופט מזהירה לא לסמוך על ערך ה-<code>tenant</code> שחוזר בשביל authorization: תבדוק את ה-claim <code>tid</code> בתוך token אמיתי.</p>
<p><strong>בלי client secrets.</strong> במקום לשמור secret לכל app, מוסיפים <strong>federated identity credential (FIC)</strong>. ל-workloads שרצים ב-Azure, <em>user-assigned managed identity</em> יכול להיות ה-FIC על ה-multitenant app: ה-workload מקבל token של ה-MI (audience <code>api://AzureADTokenExchange</code>), מחליף אותו כ-client assertion, ומקבל token <em>עבור ה-tenant של הלקוח</em>. אותו דפוס עובד ל-GitHub Actions, ל-workload identity של AKS או ל-tokens של AWS ו-GCP.</p>
<pre>$ cat fic.json
{
  "name": "prod-uami",
  "issuer": "https://login.microsoftonline.com/&lt;vendor-tenant-id&gt;/v2.0",
  "subject": "&lt;principal-id-of-the-user-assigned-MI&gt;",
  "audiences": ["api://AzureADTokenExchange"]
}
$ az ad app federated-credential create --id &lt;app-object-id&gt; --parameters fic.json</pre>
<p>מגבלות: ה-app וה-MI חייבים להיות באותו tenant (של הספק); מעבר בין tenants עובד, מעבר בין clouds (מ-public ל-US Gov) לא; עד <strong>20 FICs</strong> ל-app או ל-user-assigned MI; אין wildcards; טעות ב-issuer או ב-subject נשמרת בלי שגיאה ונכשלת רק בזמן ה-token exchange.</p>`
      }
    },
    {
      h: { en: "Entra for people: B2B, cross-tenant access settings, sync, MTO", he: "Entra לאנשים: B2B, cross-tenant access settings, sync ו-MTO" },
      body: {
        en: `<table>
<tr><th>Feature</th><th>What it does</th><th>Object in resource tenant?</th><th>Use for</th></tr>
<tr><td><strong>B2B collaboration</strong></td><td>Invite an external user; they sign in with home credentials</td><td>Yes, a guest (or external member) user</td><td>Partners, vendors, apps and Azure RBAC</td></tr>
<tr><td><strong>B2B direct connect</strong></td><td>Mutual two-way trust, no user object</td><td>No</td><td>Teams shared channels only</td></tr>
<tr><td><strong>Cross-tenant synchronization</strong></td><td>One-way provisioning engine that creates, updates and deletes B2B users</td><td>Yes, external <em>member</em> by default</td><td>Your own tenants (M&amp;A, subsidiaries)</td></tr>
<tr><td><strong>Multitenant organization (MTO)</strong></td><td>A tenant group marking "these tenants are all us"</td><td>Uses B2B members</td><td>Better Teams / Viva Engage across your tenants</td></tr>
</table>
<p><strong>Cross-tenant access settings</strong> govern all of the above, per partner tenant ID, with defaults for everyone else:</p>
<ul>
<li><strong>Outbound</strong>: may <em>my</em> users go to tenant X, and to which apps.</li>
<li><strong>Inbound</strong>: may users <em>from</em> tenant X come in, for which apps.</li>
<li><strong>Trust settings</strong> (inbound): accept the partner's <strong>MFA</strong>, <strong>compliant device</strong> and <strong>hybrid-joined device</strong> claims, so your Conditional Access doesn't force a second MFA registration in your tenant.</li>
<li><strong>Automatic redemption</strong> (both sides) and <strong>"allow users sync into this tenant"</strong> (target side) are what cross-tenant sync needs.</li>
</ul>
<p>Default: B2B collaboration is allowed both ways for all tenants; B2B direct connect is blocked. A hardened tenant flips the default to block and allow-lists partners.</p>
<blockquote>💡 Real world: after an acquisition, run cross-tenant sync from the acquired tenant (source) into the parent (target) scoped to a group, as members, with MFA trust on. Engineers get SSO into the parent's apps on day 1, and offboarding in the source tenant removes them everywhere.</blockquote>`,
        he: `<table>
<tr><th>פיצ'ר</th><th>מה הוא עושה</th><th>נוצר אובייקט ב-tenant של ה-resource?</th><th>מתי משתמשים</th></tr>
<tr><td><strong>B2B collaboration</strong></td><td>מזמינים user חיצוני; הוא מתחבר עם ה-credentials של הבית</td><td>כן, user מסוג guest (או external member)</td><td>שותפים, ספקים, apps ו-Azure RBAC</td></tr>
<tr><td><strong>B2B direct connect</strong></td><td>אמון הדדי דו-כיווני, בלי אובייקט user</td><td>לא</td><td>רק Teams shared channels</td></tr>
<tr><td><strong>Cross-tenant synchronization</strong></td><td>מנוע provisioning חד-כיווני שיוצר, מעדכן ומוחק B2B users</td><td>כן, כברירת מחדל external <em>member</em></td><td>ה-tenants שלך עצמך (מיזוגים, חברות בנות)</td></tr>
<tr><td><strong>Multitenant organization (MTO)</strong></td><td>קבוצת tenants שמסמנת "כל אלה זה אנחנו"</td><td>משתמש ב-B2B members</td><td>חוויה טובה יותר ב-Teams וב-Viva Engage בין ה-tenants שלך</td></tr>
</table>
<p><strong>Cross-tenant access settings</strong> שולטים בכל מה שלמעלה, לפי tenant ID של כל שותף, עם ברירות מחדל לכל השאר:</p>
<ul>
<li><strong>Outbound</strong>: האם ה-users <em>שלי</em> יכולים ללכת ל-tenant X, ולאילו apps.</li>
<li><strong>Inbound</strong>: האם users <em>מ-</em>tenant X יכולים להיכנס, ולאילו apps.</li>
<li><strong>Trust settings</strong> (ב-inbound): לקבל את ה-claims של השותף על <strong>MFA</strong>, על <strong>compliant device</strong> ועל <strong>hybrid-joined device</strong>, כדי שה-Conditional Access שלך לא יכריח רישום MFA נוסף אצלך.</li>
<li><strong>Automatic redemption</strong> (בשני הצדדים) והגדרת <strong>"allow users sync into this tenant"</strong> (בצד היעד) הן מה ש-cross-tenant sync צריך.</li>
</ul>
<p>ברירת המחדל: B2B collaboration מותר בשני הכיוונים לכל ה-tenants; B2B direct connect חסום. ב-tenant מוקשח הופכים את ברירת המחדל לחסימה ומאשרים שותפים ברשימה.</p>
<blockquote>💡 Real world: אחרי רכישה, מריצים cross-tenant sync מה-tenant הנרכש (source) לתוך ה-tenant של חברת האם (target), עם scope של group, כ-members, ועם MFA trust דלוק. המהנדסים מקבלים SSO ל-apps של חברת האם כבר ביום הראשון, ו-offboarding ב-tenant המקור מוריד אותם מכל מקום.</blockquote>`
      }
    },
    {
      h: { en: "Azure resources across tenants: Lighthouse, Private Endpoint, CMK", he: "Resources של Azure בין tenants: Lighthouse, Private Endpoint, CMK" },
      body: {
        en: `<p><strong>Azure Lighthouse</strong> (delegated resource management) projects a customer's subscription or resource group into the managing tenant. The customer deploys a <code>registrationDefinition</code> + <code>registrationAssignment</code> (ARM template or Marketplace offer) listing <em>your</em> groups/SPs and built-in roles. Your engineers sign in to <em>your</em> tenant, with your MFA, and see every customer under "My customers"; no guest accounts in 200 tenants. Eligible (just-in-time) authorizations work with PIM.</p>
<pre>"authorizations": [
  { "principalId": "&lt;vendor-ops-group-id&gt;", "principalIdDisplayName": "NOC L2",
    "roleDefinitionId": "b24988ac-6180-42a0-ab88-20f7382dd24c" },   // Contributor
  { "principalId": "&lt;vendor-admins-group-id&gt;", "principalIdDisplayName": "Offboarding",
    "roleDefinitionId": "91c1777a-f3dc-4fae-b103-61d183457e46" }    // Registration Assignment Delete
]
$ az deployment sub create -l westeurope --template-file lighthouse.json --parameters @params.json</pre>
<p>What Lighthouse <strong>can't</strong> do:</p>
<ul>
<li><strong>Control plane only</strong>: requests to <code>management.azure.com</code>. Data-plane calls (<code>*.blob.core.windows.net</code>, <code>*.vault.azure.net</code>) are not covered.</li>
<li><strong>Built-in roles only</strong>: no custom roles, no <strong>Owner</strong>, no role with <code>DataActions</code>, nothing that writes role assignments, locks or deny assignments. User Access Administrator only to assign roles to managed identities (for policy remediation).</li>
<li><strong>No Entra ID</strong>: it doesn't give you users, groups, Conditional Access or Graph in the customer tenant, and no Entra login to VMs.</li>
<li>Customer's role assignments made via Lighthouse don't show in their <code>az role assignment list</code>; resource locks don't stop you; Defender for Cloud needs the whole subscription delegated; no delegation between public and national clouds.</li>
</ul>
<p><strong>Cross-tenant Private Endpoint</strong>: you can't browse the other tenant's resource, so you create the PE <em>by resource ID</em> as a manual request, and the resource owner approves it.</p>
<pre># In tenant A (consumer)
az network private-endpoint create -g rg-net -n pe-partner-blob \\
  --vnet-name hub --subnet pe --manual-request true \\
  --private-connection-resource-id /subscriptions/&lt;B-sub&gt;/resourceGroups/rg/providers/Microsoft.Storage/storageAccounts/partnerdata \\
  --group-id blob --connection-name to-partner --request-message "Acme ticket 4411"
# In tenant B (provider)
az network private-endpoint-connection approve --id &lt;connection-id&gt; --description "approved"</pre>
<p><strong>Cross-tenant CMK</strong>: the ISV's storage account (tenant A) encrypts with a key in the <em>customer's</em> Key Vault (tenant B). ISV: multitenant app + user-assigned MI as its FIC. Customer: admin-consents the app, grants its service principal <strong>Key Vault Crypto Service Encryption User</strong> on the key. ISV: <code>az storage account create ... --encryption-key-vault &lt;B-vault-uri&gt; --key-vault-user-identity-id &lt;uami&gt; --key-vault-federated-client-id &lt;app-id&gt;</code>. The customer can revoke the key and the data becomes unreadable. The private-access side of this is in <a href="#/lesson/iso-5-private-access">private access</a>.</p>`,
        he: `<p><strong>Azure Lighthouse</strong> (delegated resource management) מקרין subscription או resource group של לקוח לתוך ה-tenant המנהל. הלקוח עושה deploy ל-<code>registrationDefinition</code> ול-<code>registrationAssignment</code> (ARM template או הצעה ב-Marketplace) שמפרטים את ה-groups וה-SPs <em>שלך</em> ו-built-in roles. המהנדסים שלך מתחברים ל-tenant <em>שלך</em>, עם ה-MFA שלך, ורואים כל לקוח תחת "My customers"; בלי guest accounts ב-200 tenants. Eligible authorizations (just-in-time) עובדות עם PIM.</p>
<pre>"authorizations": [
  { "principalId": "&lt;vendor-ops-group-id&gt;", "principalIdDisplayName": "NOC L2",
    "roleDefinitionId": "b24988ac-6180-42a0-ab88-20f7382dd24c" },   // Contributor
  { "principalId": "&lt;vendor-admins-group-id&gt;", "principalIdDisplayName": "Offboarding",
    "roleDefinitionId": "91c1777a-f3dc-4fae-b103-61d183457e46" }    // Registration Assignment Delete
]
$ az deployment sub create -l westeurope --template-file lighthouse.json --parameters @params.json</pre>
<p>מה Lighthouse <strong>לא</strong> יודע לעשות:</p>
<ul>
<li><strong>רק control plane</strong>: בקשות ל-<code>management.azure.com</code>. קריאות data plane (<code>*.blob.core.windows.net</code>, <code>*.vault.azure.net</code>) לא מכוסות.</li>
<li><strong>רק built-in roles</strong>: בלי custom roles, בלי <strong>Owner</strong>, בלי role עם <code>DataActions</code>, ובלי שום דבר שכותב role assignments, locks או deny assignments. User Access Administrator מותר רק כדי לשייך roles ל-managed identities (בשביל policy remediation).</li>
<li><strong>בלי Entra ID</strong>: הוא לא נותן לך users, groups, Conditional Access או Graph ב-tenant של הלקוח, וגם לא login של Entra ל-VMs.</li>
<li>הלקוח לא רואה את ההרשאות שניתנו דרך Lighthouse ב-<code>az role assignment list</code> שלו; resource locks לא עוצרים אותך; Defender for Cloud דורש delegation של כל ה-subscription; אין delegation בין ה-public cloud ל-national clouds.</li>
</ul>
<p><strong>Private Endpoint בין tenants</strong>: אי אפשר לדפדף ב-resource של ה-tenant השני, אז יוצרים את ה-PE <em>לפי resource ID</em> כבקשה ידנית, והבעלים של ה-resource מאשר.</p>
<pre># In tenant A (consumer)
az network private-endpoint create -g rg-net -n pe-partner-blob \\
  --vnet-name hub --subnet pe --manual-request true \\
  --private-connection-resource-id /subscriptions/&lt;B-sub&gt;/resourceGroups/rg/providers/Microsoft.Storage/storageAccounts/partnerdata \\
  --group-id blob --connection-name to-partner --request-message "Acme ticket 4411"
# In tenant B (provider)
az network private-endpoint-connection approve --id &lt;connection-id&gt; --description "approved"</pre>
<p><strong>CMK בין tenants</strong>: ה-storage account של ה-ISV (tenant A) מוצפן עם מפתח ב-Key Vault <em>של הלקוח</em> (tenant B). בצד ה-ISV: multitenant app ו-user-assigned MI בתור ה-FIC שלו. בצד הלקוח: admin consent ל-app, ומתן ה-role <strong>Key Vault Crypto Service Encryption User</strong> ל-service principal שלו על המפתח. ואז ה-ISV מריץ:</p>
<pre>az storage account create ... --encryption-key-source Microsoft.Keyvault \\
  --encryption-key-vault &lt;B-vault-uri&gt; --encryption-key-name &lt;key&gt; \\
  --key-vault-user-identity-id &lt;uami-resource-id&gt; --key-vault-federated-client-id &lt;app-id&gt;</pre>
<p>הלקוח יכול לבטל את המפתח והדאטה הופך לבלתי קריא. הצד של הגישה הפרטית מוסבר ב-<a href="#/lesson/iso-5-private-access">private access</a>.</p>`
      }
    },
    {
      h: { en: "AWS: roles, ExternalId, resource policies, org conditions, RAM", he: "AWS: roles, ExternalId, resource policies, תנאי org ו-RAM" },
      body: {
        en: `<p><strong>Cross-account role</strong>: the customer creates a role whose <em>trust policy</em> names the vendor's account (or a specific role ARN); the vendor's principal calls <code>sts:AssumeRole</code> and gets 15-min to 12-h credentials (chained role sessions max 1 h). The vendor's own identity policy must also allow <code>sts:AssumeRole</code> on that ARN.</p>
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
<p><strong>Confused deputy</strong>: role ARNs aren't secret. If the vendor assumes whatever ARN a customer types into its UI, customer B can enter customer A's ARN and the vendor reads A's account for B. The <strong>ExternalId</strong> is generated <em>by the vendor</em>, unique per customer, stored with the tenant record and always sent by the vendor; customers can't choose it. It is not a password; it's a binding between "which customer asked" and "which account is touched".</p>
<p><strong>Resource-based policies</strong> grant access without a role: S3 bucket policy, KMS key policy, SQS, SNS, Lambda, ECR, Secrets Manager. For a cross-account read of an <strong>SSE-KMS</strong> object you need <em>four</em> allows: bucket policy (owner) + reader's identity policy for <code>s3:GetObject</code>, and KMS <strong>key policy</strong> (owner) + reader's identity policy for <code>kms:Decrypt</code>. Objects encrypted with the AWS-managed <code>aws/s3</code> key can't be shared cross-account at all; use a customer managed key.</p>
<pre>// Bucket policy: any principal in MY org, nobody else
{ "Effect": "Allow", "Principal": "*", "Action": "s3:GetObject",
  "Resource": "arn:aws:s3:::acme-shared/*",
  "Condition": { "StringEquals": { "aws:PrincipalOrgID": "o-a1b2c3d4e5" } } }</pre>
<p><code>aws:PrincipalOrgID</code> in resource policies = "callers from my org". <code>aws:ResourceOrgID</code> in identity policies or SCPs = "my principals may only touch resources in my org" (blocks exfiltration to an attacker's bucket). Together they form a data perimeter; RCPs enforce it org-wide.</p>
<p><strong>AWS RAM</strong> shares the resource itself: subnets (only inside your org; this is shared VPC), Transit Gateways, Route 53 Resolver rules, prefix lists, IPAM pools, License Manager configurations, and more. <strong>IAM Identity Center</strong> is for humans: one login, permission sets mapped to accounts in your org. For an external vendor's humans, prefer a role in your account that their SSO role assumes.</p>`,
        he: `<p><strong>Cross-account role</strong>: הלקוח יוצר role שה-<em>trust policy</em> שלו מציין את ה-account של הספק (או ARN של role מסוים); ה-principal של הספק קורא ל-<code>sts:AssumeRole</code> ומקבל credentials ל-15 דקות עד 12 שעות (ב-role chaining מקסימום שעה). גם ה-identity policy של הספק עצמו חייב לאפשר <code>sts:AssumeRole</code> על ה-ARN הזה.</p>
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
<p><strong>Confused deputy</strong>: ARNs של roles הם לא סוד. אם הספק עושה assume לכל ARN שלקוח מקליד ב-UI שלו, לקוח B יכול להזין את ה-ARN של לקוח A, והספק יקרא את ה-account של A בשביל B. את ה-<strong>ExternalId</strong> מייצר <em>הספק</em>, ייחודי לכל לקוח, שמור ברשומת הלקוח ונשלח תמיד על ידי הספק; הלקוח לא בוחר אותו. זה לא סיסמה; זה קישור בין "איזה לקוח ביקש" לבין "איזה account נוגעים בו".</p>
<p><strong>Resource-based policies</strong> נותנים גישה בלי role: S3 bucket policy, KMS key policy, SQS, SNS, Lambda, ECR, Secrets Manager. לקריאה בין accounts של אובייקט עם <strong>SSE-KMS</strong> צריך <em>ארבעה</em> allows: bucket policy (אצל הבעלים) ו-identity policy אצל הקורא ל-<code>s3:GetObject</code>, וגם <strong>key policy</strong> של KMS (אצל הבעלים) ו-identity policy אצל הקורא ל-<code>kms:Decrypt</code>. אובייקטים שמוצפנים עם המפתח המנוהל <code>aws/s3</code> לא ניתנים לשיתוף בין accounts בכלל; צריך customer managed key.</p>
<pre>// Bucket policy: any principal in MY org, nobody else
{ "Effect": "Allow", "Principal": "*", "Action": "s3:GetObject",
  "Resource": "arn:aws:s3:::acme-shared/*",
  "Condition": { "StringEquals": { "aws:PrincipalOrgID": "o-a1b2c3d4e5" } } }</pre>
<p><code>aws:PrincipalOrgID</code> ב-resource policies אומר "רק מי שקורא מה-org שלי". <code>aws:ResourceOrgID</code> ב-identity policies או ב-SCPs אומר "ה-principals שלי נוגעים רק ב-resources של ה-org שלי" (חוסם הוצאת דאטה ל-bucket של תוקף). יחד הם יוצרים data perimeter, ו-RCPs אוכפים אותו על כל ה-org.</p>
<p><strong>AWS RAM</strong> משתף את ה-resource עצמו: subnets (רק בתוך ה-org; זה ה-shared VPC), Transit Gateways, Route 53 Resolver rules, prefix lists, IPAM pools, הגדרות של License Manager ועוד. <strong>IAM Identity Center</strong> מיועד לבני אדם: login אחד, ו-permission sets שממופים ל-accounts ב-org שלך. לאנשים של ספק חיצוני עדיף role ב-account שלך שה-role של ה-SSO שלהם עושה לו assume.</p>`
      }
    },
    {
      h: { en: "GCP, the decision table, and an MSP with 200 tenants", he: "GCP, טבלת ההחלטה ו-MSP עם 200 tenants" },
      body: {
        en: `<p><strong>GCP</strong> is the simplest: IAM bindings take any principal, so you just grant <code>roles/storage.objectViewer</code> to <code>serviceAccount:collector@vendor-prj.iam.gserviceaccount.com</code> from another org. The guard is <strong>domain-restricted sharing</strong>: the org policy <code>iam.allowedPolicyMemberDomains</code> (by Workspace/Cloud Identity <em>customer ID</em>, e.g. <code>C03ab12cd</code>) or the newer managed <code>iam.managed.allowedPolicyMembers</code> (explicit principals and principal sets, supports dry run). It blocks new grants only; existing foreign bindings stay. Newer orgs get it enforced by default, so cross-org grants need an explicit exception on that project. For non-Google workloads, <strong>Workload Identity Federation</strong> (pools + providers for AWS, Azure, OIDC, SAML) replaces SA keys.</p>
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
<blockquote>💡 Real world: an MSP running 200 customer Azure tenants. Onboarding = one Marketplace offer; each customer accepts Lighthouse delegation to 3 MSP groups (Reader always, Contributor eligible via PIM for 8 h with approval, Registration Assignment Delete). For data-plane work (Key Vault, Log Analytics queries through the customer's own workspace), a single multitenant "msp-automation" app, consented per tenant, authenticated by a user-assigned MI as FIC: zero secrets to rotate across 200 tenants. Weekly job: list <code>managedByTenants</code> on every subscription and the enterprise apps per tenant, and diff against the CRM to catch orphaned access after churn.</blockquote>`,
        he: `<p><strong>GCP</strong> הכי פשוט: IAM bindings מקבלים כל principal, אז פשוט נותנים <code>roles/storage.objectViewer</code> ל-<code>serviceAccount:collector@vendor-prj.iam.gserviceaccount.com</code> מ-org אחר. מה שמגן הוא <strong>domain-restricted sharing</strong>: ה-org policy <code>iam.allowedPolicyMemberDomains</code> (לפי <em>customer ID</em> של Workspace או Cloud Identity, למשל <code>C03ab12cd</code>) או ה-managed constraint החדש <code>iam.managed.allowedPolicyMembers</code> (principals ו-principal sets מפורשים, עם תמיכה ב-dry run). הוא חוסם רק הרשאות חדשות; bindings זרים קיימים נשארים. ב-orgs חדשים יותר הוא נאכף כברירת מחדל, אז הרשאה בין orgs דורשת החרגה מפורשת על ה-project הזה. ל-workloads שלא רצים ב-Google, <strong>Workload Identity Federation</strong> (pools ו-providers ל-AWS, Azure, OIDC, SAML) מחליף מפתחות של SA.</p>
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
<blockquote>💡 Real world: MSP שמנהל 200 tenants של לקוחות ב-Azure. ה-onboarding הוא הצעה אחת ב-Marketplace; כל לקוח מאשר delegation של Lighthouse ל-3 groups של ה-MSP (Reader תמיד, Contributor כ-eligible דרך PIM ל-8 שעות עם אישור, ו-Registration Assignment Delete). לעבודת data plane (Key Vault, שאילתות Log Analytics ב-workspace של הלקוח) יש multitenant app אחד בשם msp-automation, עם consent בכל tenant, שמאומת דרך user-assigned MI בתור FIC: אפס סודות לסובב ב-200 tenants. Job שבועי מושך את <code>managedByTenants</code> מכל subscription ואת ה-enterprise apps בכל tenant, ומשווה מול ה-CRM כדי לתפוס גישה יתומה אחרי שלקוח עזב.</blockquote>`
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
