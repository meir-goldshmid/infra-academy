window.INFRA = window.INFRA || { lessons: [], glossary: [], scenarios: [] };
INFRA.visuals = INFRA.visuals || {};

/* Subdomains, deep names, delegation, wildcard vs per-name certificates:
   lesson subdomains-wildcard-certs, two visuals, glossary terms, scenario deep-name-tls-mismatch. */
(function () {
  const t = (en, he) => ({ en, he });
  const same = (s) => ({ en: s, he: s });
  const ID = "subdomains-wildcard-certs";

  /* Code blocks are shared by both languages */
  const PRE_DELEGATE = `<pre># 1. in the prod account: create the child zone and read its nameservers
$ aws route53 create-hosted-zone --name prod.example.com --caller-reference "$(date +%s)" \\
    --query DelegationSet.NameServers
[ "ns-101.awsdns-12.com", "ns-902.awsdns-48.net", "ns-1411.awsdns-48.org", "ns-1799.awsdns-32.co.uk" ]

# 2. in the parent zone (example.com): one NS record set, with those four names
prod.example.com.  3600  IN  NS  ns-101.awsdns-12.com.
prod.example.com.  3600  IN  NS  ns-902.awsdns-48.net.
prod.example.com.  3600  IN  NS  ns-1411.awsdns-48.org.
prod.example.com.  3600  IN  NS  ns-1799.awsdns-32.co.uk.

# 3. check from the outside: who answers for this name?
$ dig +trace api.prod.example.com</pre>`;
  const PRE_CHECK = `<pre>$ openssl x509 -in cert.pem -noout -ext subjectAltName
X509v3 Subject Alternative Name:
    DNS:example.com, DNS:*.example.com
$ openssl x509 -in cert.pem -noout -checkhost api.example.com
Hostname api.example.com does match certificate
$ openssl x509 -in cert.pem -noout -checkhost api.prod.example.com
Hostname api.prod.example.com does NOT match certificate

# what the user sees
curl: (60) SSL: no alternative certificate subject name matches target host name 'api.prod.example.com'
Chrome: NET::ERR_CERT_COMMON_NAME_INVALID</pre>`;
  const PRE_CM = `<pre># cert-manager: one issuer, a different zone for each level
apiVersion: cert-manager.io/v1
kind: ClusterIssuer
metadata: { name: letsencrypt-dns }
spec:
  acme:
    server: https://acme-v02.api.letsencrypt.org/directory
    privateKeySecretRef: { name: letsencrypt-dns-key }
    solvers:
    - selector: { dnsZones: [example.com] }
      dns01: { route53: { region: eu-west-1, hostedZoneID: ZPARENT } }
    - selector: { dnsZones: [prod.example.com] }      # the most specific zone wins
      dns01:
        route53:
          region: eu-west-1
          hostedZoneID: ZCHILD
          role: arn:aws:iam::222222222222:role/acme-dns-prod
---
apiVersion: cert-manager.io/v1
kind: Certificate
metadata: { name: prod-wildcard, namespace: gateway }
spec:
  secretName: prod-wildcard-tls
  dnsNames: ["prod.example.com", "*.prod.example.com"]
  issuerRef: { kind: ClusterIssuer, name: letsencrypt-dns }</pre>`;
  const PRE_COOKIE = `<pre># sent to example.com and to EVERY name below it, at any depth
Set-Cookie: sid=7c1e; Domain=example.com; Secure; HttpOnly

# sent only to the exact host that set it
Set-Cookie: __Host-sid=7c1e; Path=/; Secure; HttpOnly; SameSite=Lax</pre>`;

  INFRA.lessons.push({
    id: "subdomains-wildcard-certs",
    track: "networking",
    order: 153.5,
    icon: "🌿",
    level: 2,
    minutes: 15,
    title: t("Subdomains, deep names and wildcard certificates",
             "תתי-דומיינים, שמות עמוקים ותעודות wildcard"),
    tldr: t(
      "Every dot adds a level, and each tool treats levels differently. A wildcard certificate covers exactly one level: *.example.com covers api.example.com, but not example.com and not api.prod.example.com. A wildcard DNS record can reach deeper, so a deep name may resolve and still fail TLS. Choose the name shape first, delegate a subdomain when another team or account owns it, and use per-name certificates unless you have a real reason for a wildcard.",
      "כל נקודה מוסיפה רמה, וכל כלי מתייחס לרמות אחרת. תעודת wildcard מכסה בדיוק רמה אחת: התעודה של *.example.com מכסה את api.example.com, אבל לא את example.com ולא את api.prod.example.com. רשומת wildcard ב-DNS יכולה להגיע עמוק יותר, ולכן שם עמוק יכול להיפתר ועדיין להיכשל ב-TLS. קודם בוחרים את מבנה השמות, עושים delegation לתת-דומיין כשצוות או account אחר אחראי עליו, ומשתמשים בתעודה לכל שם אלא אם יש סיבה אמיתית ל-wildcard."
    ),
    intro: t(`<p>A new environment goes live today at <code>api.prod.example.com</code>. The DNS record works: <code>dig</code> returns the right address. The company has a wildcard certificate for <code>*.example.com</code>, valid for months. And still, every browser shows a certificate error.</p>
<p>Nothing here is broken. Two systems read the same name and count its levels differently. By the end of this lesson you'll be able to say in advance which names a certificate or a DNS record covers, hand a branch of names to another team, and choose between a wildcard and a certificate per name.</p>`,
      `<p>היום עולה סביבה חדשה בכתובת <code>api.prod.example.com</code>. רשומת ה-DNS עובדת: <code>dig</code> מחזיר את הכתובת הנכונה. לחברה יש תעודת wildcard של <code>*.example.com</code>, תקפה לעוד חודשים. ובכל זאת, כל דפדפן מראה שגיאת תעודה.</p>
<p>שום דבר כאן לא התקלקל. שתי מערכות קוראות את אותו שם וסופרות את הרמות שלו אחרת. בסוף השיעור תדע להגיד מראש אילו שמות מכוסים בתעודה או ברשומת DNS, למסור ענף של שמות לצוות אחר, ולבחור בין wildcard לתעודה לכל שם.</p>`),
    analogy: t(
      "Think of an office building. The domain is the building, each subdomain is a floor, and a deeper name is a room on that floor. A wildcard certificate is a master key for the doors along one corridor: it opens every door on that corridor, but not the building's front entrance and not the rooms inside the offices. Delegation is renting a floor to another company: the lobby sign only says 'floor 3: ask their reception', and from then on they decide what is on every door there.",
      "תחשוב על בניין משרדים. הדומיין הוא הבניין, כל תת-דומיין הוא קומה, ושם עמוק יותר הוא חדר בתוך הקומה. תעודת wildcard היא מפתח מאסטר לדלתות של מסדרון אחד: היא פותחת כל דלת במסדרון, אבל לא את הכניסה הראשית לבניין ולא את החדרים שבתוך המשרדים. delegation זה להשכיר קומה לחברה אחרת: בשלט בלובי כתוב רק 'קומה 3: לשאול בקבלה שלהם', ומאותו רגע הם מחליטים מה כתוב על כל דלת שם."
    ),
    sections: [
      {
        h: t("Count the levels, then choose a name shape", "סופרים רמות, ואז בוחרים מבנה לשמות"),
        body: t(
`<p>Everything in this lesson starts with counting. Read a name from the <strong>right</strong>. Each part between dots is a <strong>label</strong>: up to 63 characters, and about 253 for the whole name.</p>
<table><tr><th>Level</th><th>Name</th><th>Who controls it</th></tr>
<tr><td>1</td><td><code>com</code></td><td>The registry</td></tr>
<tr><td>2</td><td><code>example.com</code></td><td>You: the name you registered (the apex)</td></tr>
<tr><td>3</td><td><code>api.example.com</code></td><td>You, for free</td></tr>
<tr><td>4</td><td><code>api.prod.example.com</code></td><td>You, or a team you delegated <code>prod</code> to</td></tr>
<tr><td>5</td><td><code>api.eu.prod.example.com</code></td><td>Same, one step deeper</td></tr></table>
<p>You never buy a subdomain, you just create a record. One exception in the counting: under <code>.co.il</code> or <code>.co.uk</code> the name you register, <code>example.co.il</code>, is already level 3.</p>
<p>So levels are free, and the real decision is how many to use. You can write the environment into the label (<strong>flat</strong>) or give it a level of its own (<strong>deep</strong>):</p>
<table><tr><th></th><th>Flat: <code>api-prod.example.com</code></th><th>Deep: <code>api.prod.example.com</code></th></tr>
<tr><td>Certificates</td><td>One <code>*.example.com</code> can cover everything</td><td>One certificate per branch: <code>*.prod.example.com</code></td></tr>
<tr><td>Ownership</td><td>Everyone edits the same zone</td><td><code>prod</code> can be its own zone, account and permissions</td></tr>
<tr><td>Isolation</td><td>One leaked wildcard key covers dev and prod</td><td>Dev and prod keys are separate</td></tr>
<tr><td>Good for</td><td>Small teams, a CDN plan that covers one level</td><td>Several teams, accounts or regions</td></tr></table>
<p>In short, flat is simpler and deep separates better. The team in our story chose deep without noticing that the certificate row changes too.</p>
<blockquote>💡 Real world: some platforms charge for depth. Cloudflare's free Universal SSL covers the apex and first-level names only, so <code>dev.www.example.com</code> behind its proxy needs a paid advanced certificate or your own. Check this before you design a 4-level scheme.</blockquote>
<p>The ownership row says that <code>prod</code> "can be its own zone". What does that mean in practice?</p>`,
`<p>הכול בשיעור הזה מתחיל בספירה. קוראים שם <strong>מהסוף להתחלה</strong>. כל חלק בין נקודות נקרא <strong>label</strong>: עד 63 תווים, ובערך 253 לשם כולו.</p>
<table><tr><th>רמה</th><th>שם</th><th>מי שולט בו</th></tr>
<tr><td>1</td><td><code>com</code></td><td>ה-registry</td></tr>
<tr><td>2</td><td><code>example.com</code></td><td>אתה: השם שרשמת (ה-apex)</td></tr>
<tr><td>3</td><td><code>api.example.com</code></td><td>אתה, בחינם</td></tr>
<tr><td>4</td><td><code>api.prod.example.com</code></td><td>אתה, או צוות שקיבל ממך delegation על <code>prod</code></td></tr>
<tr><td>5</td><td><code>api.eu.prod.example.com</code></td><td>אותו דבר, רמה אחת עמוק יותר</td></tr></table>
<p>תת-דומיין לא קונים, פשוט יוצרים רשומה. יש יוצא דופן אחד בספירה: תחת <code>.co.il</code> או <code>.co.uk</code>, השם שאתה רושם, <code>example.co.il</code>, הוא כבר רמה 3.</p>
<p>כלומר רמות הן בחינם, וההחלטה האמיתית היא בכמה להשתמש. אפשר לכתוב את הסביבה בתוך ה-label (מבנה <strong>שטוח</strong>), או לתת לה רמה משלה (מבנה <strong>עמוק</strong>):</p>
<table><tr><th></th><th>שטוח: <code>api-prod.example.com</code></th><th>עמוק: <code>api.prod.example.com</code></th></tr>
<tr><td>תעודות</td><td>תעודה אחת של <code>*.example.com</code> יכולה לכסות הכול</td><td>תעודה לכל ענף: <code>*.prod.example.com</code></td></tr>
<tr><td>בעלות</td><td>כולם עורכים את אותו zone</td><td>הענף <code>prod</code> יכול להיות zone נפרד, עם account והרשאות משלו</td></tr>
<tr><td>בידוד</td><td>מפתח wildcard אחד שדלף מכסה גם dev וגם prod</td><td>המפתחות של dev ושל prod נפרדים</td></tr>
<tr><td>למי זה מתאים</td><td>צוותים קטנים, או תוכנית CDN שמכסה רמה אחת</td><td>כמה צוותים, accounts או regions</td></tr></table>
<p>בקיצור, שטוח פשוט יותר, ועמוק מפריד טוב יותר. הצוות בסיפור שלנו בחר בעמוק, ולא שם לב שגם השורה של התעודות משתנה.</p>
<blockquote>💡 מהשטח: יש פלטפורמות שגובות כסף על עומק. ה-Universal SSL החינמי של Cloudflare מכסה רק את ה-apex ואת הרמה הראשונה שמתחתיו, ולכן <code>dev.www.example.com</code> מאחורי ה-proxy שלהם צריך תעודה מתקדמת בתשלום או תעודה משלך. כדאי לבדוק את זה לפני שמתכננים שמות של 4 רמות.</blockquote>
<p>בשורת הבעלות כתוב ש-<code>prod</code> יכול להיות zone נפרד. מה זה אומר בפועל?</p>`)
      },
      {
        h: t("Delegation: give a subdomain to another team", "Delegation: מוסרים תת-דומיין לצוות אחר"),
        body: t(
`<p>A zone is the set of records that one owner manages together. By default all your names, at any depth, live in one zone, and <code>api.eu.prod.example.com</code> can be a single A record in the <code>example.com</code> zone. <strong>More levels don't require more zones.</strong></p>
<p>You split off a child zone when someone else should control that branch: a prod account, a region, a team. The parent keeps only an <strong>NS record</strong> that says "for anything under <code>prod</code>, ask these servers". On Route 53 it takes three steps:</p>
${PRE_DELEGATE}
<p>The four names in step 2 are exactly the ones that step 1 returned. That copy is the whole delegation. From that moment four things change:</p>
<ul>
<li><strong>The parent stops answering</strong> for everything under <code>prod.example.com</code>. Records left there are ignored, including a parent wildcard.</li>
<li><strong>Permissions become simple.</strong> The prod pipeline can write to its own zone and can't touch the company's MX or login page.</li>
<li><strong>CAA is still inherited.</strong> CAA records say which CA may issue for a name. A CA climbs from the name upward and uses the first CAA set it finds. A child zone with its own CAA replaces the parent's set, it doesn't add to it.</li>
<li><strong>DNSSEC needs a link.</strong> If both zones are signed, the parent also holds a DS record for the child.</li>
</ul>
<blockquote>⚠️ Production tip: when you retire a child zone, delete the NS record in the parent <strong>first</strong>. An NS record that points at a deleted zone is worse than a dangling CNAME: whoever gets that zone controls every name under it, and can get valid certificates for them.</blockquote>
<p>Now you know who answers for a name. Next comes the star, and with it the error from the beginning.</p>`,
`<p>zone הוא אוסף הרשומות שבעלים אחד מנהל יחד. כברירת מחדל כל השמות שלך, בכל עומק, יושבים ב-zone אחד, והשם <code>api.eu.prod.example.com</code> יכול להיות רשומת A אחת בתוך ה-zone של <code>example.com</code>. <strong>יותר רמות לא מחייבות יותר zones.</strong></p>
<p>מפצלים zone בן כשמישהו אחר צריך לשלוט בענף הזה: account של prod, region או צוות. ה-zone ההורה שומר רק <strong>רשומת NS</strong> שאומרת "על כל מה שתחת <code>prod</code>, תשאלו את השרתים האלה". ב-Route 53 זה לוקח שלושה צעדים:</p>
${PRE_DELEGATE}
<p>ארבעת השמות בצעד 2 הם בדיוק אלה שצעד 1 החזיר. ההעתקה הזאת היא כל ה-delegation. מאותו רגע משתנים ארבעה דברים:</p>
<ul>
<li><strong>ההורה מפסיק לענות</strong> על כל מה שתחת <code>prod.example.com</code>. רשומות שנשארו שם לא נחשבות, כולל wildcard של ההורה.</li>
<li><strong>ההרשאות נהיות פשוטות.</strong> ה-pipeline של prod כותב רק ל-zone שלו, ולא יכול לגעת ב-MX של החברה או בדף ה-login.</li>
<li><strong>CAA עדיין עובר בירושה.</strong> רשומות CAA אומרות איזה CA רשאי להנפיק תעודה לשם. ה-CA מטפס מהשם כלפי מעלה ומשתמש בסט ה-CAA הראשון שהוא מוצא. סט CAA ב-zone הבן מחליף את הסט של ההורה, ולא מתווסף אליו.</li>
<li><strong>DNSSEC צריך חיבור.</strong> אם שני ה-zones חתומים, ההורה מחזיק גם רשומת DS של הבן.</li>
</ul>
<blockquote>⚠️ טיפ לפרודקשן: כשמורידים zone בן, מוחקים <strong>קודם</strong> את רשומת ה-NS אצל ההורה. רשומת NS שמצביעה על zone שנמחק גרועה יותר מ-CNAME יתום: מי שמקבל את ה-zone הזה שולט בכל השמות שתחתיו, ויכול להוציא להם תעודות תקפות.</blockquote>
<p>עכשיו ברור מי עונה על כל שם. הבאה בתור היא הכוכבית, ואיתה השגיאה מההתחלה.</p>`)
      },
      {
        h: t("The star means two different things", "לכוכבית יש שתי משמעויות שונות"),
        body: t(
`<p>The same text, <code>*.example.com</code>, follows one rule in a certificate and another in DNS. The last row of this table is our error:</p>
<table><tr><th>Name</th><th>Certificate for <code>*.example.com</code></th><th>DNS record <code>*.example.com</code></th></tr>
<tr><td><code>example.com</code></td><td>❌ Add it as a second name</td><td>❌ Needs its own record</td></tr>
<tr><td><code>api.example.com</code></td><td>✅</td><td>✅ If <code>api</code> has no record of its own</td></tr>
<tr><td><code>api.prod.example.com</code></td><td>❌ Two levels down</td><td>✅ Only if <code>prod.example.com</code> doesn't exist</td></tr></table>
<p><strong>In a certificate</strong> the star replaces exactly one label, the leftmost one. <code>*.*.example.com</code> and <code>api.*.example.com</code> are not valid public certificates. For the fourth level you need <code>*.prod.example.com</code> or the exact name. You don't need a browser to check, because <code>openssl</code> can compare a certificate with any name:</p>
${PRE_CHECK}
<p>The first command lists the names on the certificate, and the next two test one level and two levels. The last lines show how the same mismatch looks to a user.</p>
<p><strong>In DNS</strong> (RFC 4592) the star answers for names that <em>don't exist</em>, at any depth. That's why <code>dig</code> was happy. But any existing name blocks the star for everything below. Add a record for <code>db.prod.example.com</code>, and <code>prod.example.com</code> now "exists" even though it has no record. From then on <code>api.prod.example.com</code> returns NXDOMAIN instead of the wildcard's answer.</p>
<blockquote>⚠️ Production tip: "it resolves, so the name is set up" is the trap. DNS, the certificate and the proxy's host routing are three separate checks. Test a new name with <code>curl -v https://name</code>, not with <code>dig</code> alone.</blockquote>
<p>So the new environment needs another certificate. Should it be a second wildcard, or one for the exact name?</p>`,
`<p>אותו טקסט, <code>*.example.com</code>, עובד לפי כלל אחד בתעודה ולפי כלל אחר ב-DNS. השורה האחרונה בטבלה היא השגיאה שלנו:</p>
<table><tr><th>שם</th><th>תעודה של <code>*.example.com</code></th><th>רשומת DNS של <code>*.example.com</code></th></tr>
<tr><td><code>example.com</code></td><td>❌ מוסיפים אותו כשם נוסף</td><td>❌ צריך רשומה משלו</td></tr>
<tr><td><code>api.example.com</code></td><td>✅</td><td>✅ אם אין לשם <code>api</code> רשומה משלו</td></tr>
<tr><td><code>api.prod.example.com</code></td><td>❌ שתי רמות למטה</td><td>✅ רק אם <code>prod.example.com</code> לא קיים</td></tr></table>
<p><strong>בתעודה</strong> הכוכבית מחליפה בדיוק label אחד, השמאלי ביותר. השמות <code>*.*.example.com</code> ו-<code>api.*.example.com</code> לא תקפים בתעודה ציבורית. לרמה הרביעית צריך <code>*.prod.example.com</code> או את השם המדויק. לא צריך דפדפן כדי לבדוק, כי <code>openssl</code> יודע להשוות תעודה לכל שם:</p>
${PRE_CHECK}
<p>הפקודה הראשונה מציגה את השמות שבתעודה, ושתי הבאות בודקות רמה אחת ושתי רמות. השורות האחרונות מראות איך אותה אי-התאמה נראית למשתמש.</p>
<p><strong>ב-DNS</strong> (לפי RFC 4592) הכוכבית עונה על שמות <em>שלא קיימים</em>, בכל עומק. לכן <code>dig</code> היה מרוצה. אבל כל שם קיים חוסם את הכוכבית עבור כל מה שמתחתיו. הוסף רשומה של <code>db.prod.example.com</code>, ועכשיו גם <code>prod.example.com</code> "קיים", למרות שאין לו רשומה. מאותו רגע <code>api.prod.example.com</code> מחזיר NXDOMAIN במקום התשובה של ה-wildcard.</p>
<blockquote>⚠️ טיפ לפרודקשן: המלכודת היא "השם נפתר, אז הוא מוגדר". ה-DNS, התעודה והניתוב לפי host ב-proxy הם שלוש בדיקות נפרדות. בדוק שם חדש עם <code>curl -v https://name</code>, ולא רק עם <code>dig</code>.</blockquote>
<p>אז הסביבה החדשה צריכה עוד תעודה. עוד wildcard, או תעודה לשם המדויק?</p>`)
      },
      {
        h: t("With a wildcard or without", "עם wildcard או בלי"),
        body: t(
`<p>Both kinds encrypt equally well. The difference is how much one private key is worth and how many places hold it. As you read the table, notice that the wildcard saves work on normal days and costs more on bad ones:</p>
<table><tr><th></th><th>Per-name certificate</th><th>Wildcard certificate</th></tr>
<tr><td>Leaked key</td><td>Attacker can impersonate the names listed on it</td><td>Attacker can impersonate every name at that level, including ones you add later</td></tr>
<tr><td>Failed renewal</td><td>One service down</td><td>Everything behind it down at the same minute</td></tr>
<tr><td>New service</td><td>New certificate, usually ready in a minute or two</td><td>Works at once</td></tr>
<tr><td>Privacy</td><td>The hostname is public in CT logs</td><td>Only <code>*.example.com</code> is public</td></tr>
<tr><td>Validation</td><td>HTTP-01, DNS-01 or TLS-ALPN-01</td><td>With ACME, DNS-01 only</td></tr>
<tr><td>Rate limits</td><td>Let's Encrypt: 50 new certificates per registered domain per 7 days</td><td>One certificate for any number of names</td></tr></table>
<p>For most teams this leads to a simple rule:</p>
<ol>
<li><strong>Default: a certificate per service</strong>, issued automatically (cert-manager, ACM, Caddy, your CDN).</li>
<li><strong>Use a wildcard</strong> when names appear dynamically (<code>customer42.app.example.com</code>, preview environments), or when hostnames shouldn't be public.</li>
<li><strong>If you do, keep it narrow.</strong> Issue <code>*.app.example.com</code>, not <code>*.example.com</code>, and terminate it in one place: one gateway or load balancer. Don't copy the key to 40 servers.</li>
<li><strong>Never share a wildcard between prod and dev.</strong> The weakest dev machine then holds prod's identity.</li>
</ol>
<p>A third option is one certificate with several exact names (a <strong>SAN</strong> list), up to 100 at Let's Encrypt. It's fine for <code>example.com</code> + <code>www</code>. For unrelated services it ties them together: one name that fails validation blocks the renewal for all of them.</p>
<blockquote>💡 Real world: a browser may reuse one HTTP/2 connection for two hostnames that share a certificate and an IP. If they're served by different gateway configurations, requests reach the wrong one and you see odd 404s or <code>421 Misdirected Request</code>. Separate certificates avoid this.</blockquote>
<p>Whichever you choose, the CA first wants proof that the name is yours, and for a deep name it's easy to put that proof in the wrong place.</p>`,
`<p>שני הסוגים מצפינים באותה רמה. ההבדל הוא כמה שווה מפתח פרטי אחד, ובכמה מקומות הוא נמצא. בזמן הקריאה, שים לב שה-wildcard חוסך עבודה ביום רגיל, ועולה יותר ביום רע:</p>
<table><tr><th></th><th>תעודה לכל שם</th><th>תעודת wildcard</th></tr>
<tr><td>מפתח שדלף</td><td>התוקף יכול להתחזות לשמות שרשומים בתעודה</td><td>התוקף יכול להתחזות לכל שם באותה רמה, כולל שמות שתוסיף בעתיד</td></tr>
<tr><td>חידוש שנכשל</td><td>שירות אחד נופל</td><td>כל מה שמאחוריה נופל באותה דקה</td></tr>
<tr><td>שירות חדש</td><td>תעודה חדשה, בדרך כלל מוכנה תוך דקה או שתיים</td><td>עובד מיד</td></tr>
<tr><td>פרטיות</td><td>ה-hostname גלוי לכולם ב-CT logs</td><td>רק <code>*.example.com</code> גלוי</td></tr>
<tr><td>אימות</td><td>HTTP-01, DNS-01 או TLS-ALPN-01</td><td>ב-ACME, רק DNS-01</td></tr>
<tr><td>מגבלות קצב</td><td>ב-Let's Encrypt: עד 50 תעודות חדשות לדומיין רשום ב-7 ימים</td><td>תעודה אחת לכל מספר של שמות</td></tr></table>
<p>לרוב הצוותים זה מוביל לכלל פשוט:</p>
<ol>
<li><strong>ברירת מחדל: תעודה לכל שירות</strong>, בהנפקה אוטומטית (cert-manager, ACM, Caddy או ה-CDN שלך).</li>
<li><strong>תעודת wildcard מתאימה</strong> כששמות נוצרים דינמית (<code>customer42.app.example.com</code>, סביבות preview), או כשאסור שה-hostnames יהיו פומביים.</li>
<li><strong>אם בחרת בה, שמור אותה צרה.</strong> הנפק <code>*.app.example.com</code> ולא <code>*.example.com</code>, וסיים את ה-TLS במקום אחד: gateway אחד או load balancer אחד. אל תעתיק את המפתח ל-40 שרתים.</li>
<li><strong>לעולם לא wildcard משותף ל-prod ול-dev.</strong> אחרת מכונת ה-dev הכי חלשה מחזיקה את הזהות של prod.</li>
</ol>
<p>אפשרות שלישית היא תעודה אחת עם כמה שמות מדויקים (רשימת <strong>SAN</strong>), עד 100 ב-Let's Encrypt. זה מצוין ל-<code>example.com</code> ביחד עם <code>www</code>. בשירותים שלא קשורים זה לזה, זה כובל אותם יחד: שם אחד שנכשל באימות חוסם את החידוש של כולם.</p>
<blockquote>💡 מהשטח: דפדפן יכול להשתמש באותו חיבור HTTP/2 לשני hostnames שחולקים תעודה ו-IP. אם הם מוגדרים ב-gateways שונים, בקשות מגיעות למקום הלא נכון, ורואים 404 מוזרים או <code>421 Misdirected Request</code>. תעודות נפרדות מונעות את זה.</blockquote>
<p>לא משנה במה תבחר, ה-CA רוצה קודם הוכחה שהשם שלך, ובשם עמוק קל לשים את ההוכחה במקום הלא נכון.</p>`)
      },
      {
        h: t("Issue and renew at every level", "מנפיקים ומחדשים בכל רמה"),
        body: t(
`<p>With DNS-01, the proof is a TXT record that you create and the CA looks up. Renewal is the same process as the first issue: prove control, get a certificate, deploy it, reload. What changes with depth is <strong>where the proof goes</strong>:</p>
<table><tr><th>Certificate name</th><th>TXT record the CA looks up</th></tr>
<tr><td><code>example.com</code></td><td><code>_acme-challenge.example.com</code></td></tr>
<tr><td><code>*.example.com</code></td><td><code>_acme-challenge.example.com</code> (same name, second value)</td></tr>
<tr><td><code>*.prod.example.com</code></td><td><code>_acme-challenge.prod.example.com</code></td></tr>
<tr><td><code>api.prod.example.com</code></td><td><code>_acme-challenge.api.prod.example.com</code></td></tr></table>
<p>If <code>prod</code> is delegated, the last two must be written to the <strong>child</strong> zone. A client that writes them to the parent reports success, and the CA still finds nothing. Check this first when a deep name gets stuck.</p>
<p>In cert-manager you solve this with one solver per zone. Compare the two <code>hostedZoneID</code> values:</p>
${PRE_CM}
<p>For <code>*.prod.example.com</code> cert-manager picks the second solver, whose zone is the closer match, and uses the <code>role</code> to write in the prod account. The certificate lists <code>prod.example.com</code> as well, because the star doesn't cover it.</p>
<p>The first certificate is usually issued with somebody watching. Renewals run alone, so know what each setup depends on:</p>
<ul>
<li><strong>Per name with HTTP-01:</strong> port 80 must stay reachable on <em>that</em> hostname. A new redirect or WAF rule breaks it quietly.</li>
<li><strong>Wildcard with DNS-01:</strong> the DNS credentials must still work. Give them one zone only.</li>
<li><strong>AWS ACM:</strong> renews by itself as long as the validation CNAME stays in DNS and the certificate is in use.</li>
<li><strong>Uploaded by hand:</strong> nobody renews it. Since March 2026 new public certificates last at most 200 days, 100 from March 2027 and 47 from March 2029.</li>
</ul>
<blockquote>⚠️ Production tip: renewing isn't deploying. A wildcard used in five places needs five successful deployments. Probe <strong>every hostname</strong> from outside and alert on the days left in the certificate it actually serves. Monitoring only the apex misses the rest.</blockquote>
<p>Names and certificates are now in order. One more thing travels down the levels, and it has nothing to do with TLS.</p>`,
`<p>ב-DNS-01, ההוכחה היא רשומת TXT שאתה יוצר וה-CA מחפש. חידוש הוא אותו תהליך כמו ההנפקה הראשונה: מוכיחים שליטה, מקבלים תעודה, פורסים אותה ועושים reload. מה שמשתנה עם העומק הוא <strong>איפה שמים את ההוכחה</strong>:</p>
<table><tr><th>השם בתעודה</th><th>רשומת ה-TXT שה-CA מחפש</th></tr>
<tr><td><code>example.com</code></td><td><code>_acme-challenge.example.com</code></td></tr>
<tr><td><code>*.example.com</code></td><td><code>_acme-challenge.example.com</code> (אותו שם, ערך שני)</td></tr>
<tr><td><code>*.prod.example.com</code></td><td><code>_acme-challenge.prod.example.com</code></td></tr>
<tr><td><code>api.prod.example.com</code></td><td><code>_acme-challenge.api.prod.example.com</code></td></tr></table>
<p>אם יש delegation על <code>prod</code>, את שתי האחרונות חייבים לכתוב ב-zone <strong>הבן</strong>. אם ה-client כותב אותן אצל ההורה, הוא מדווח על הצלחה, וה-CA עדיין לא מוצא כלום. זה הדבר הראשון לבדוק כששם עמוק נתקע.</p>
<p>ב-cert-manager פותרים את זה עם solver לכל zone. השווה את שני הערכים של <code>hostedZoneID</code>:</p>
${PRE_CM}
<p>בשביל <code>*.prod.example.com</code> הכלי cert-manager בוחר ב-solver השני, כי ה-zone שלו הוא ההתאמה הקרובה יותר, ומשתמש ב-<code>role</code> כדי לכתוב ב-account של prod. בתעודה רשום גם <code>prod.example.com</code>, כי הכוכבית לא מכסה אותו.</p>
<p>את התעודה הראשונה מנפיקים בדרך כלל כשמישהו מסתכל. החידושים רצים לבד, אז כדאי לדעת במה כל תצורה תלויה:</p>
<ul>
<li><strong>תעודה לכל שם עם HTTP-01:</strong> פורט 80 חייב להישאר נגיש ב-hostname <em>הזה</em>. כלל redirect או WAF חדש שובר את זה בשקט.</li>
<li><strong>תעודת wildcard עם DNS-01:</strong> ה-credentials של ה-DNS חייבים להמשיך לעבוד. תן להם גישה ל-zone אחד בלבד.</li>
<li><strong>ACM של AWS:</strong> מתחדש לבד כל עוד ה-CNAME של האימות נשאר ב-DNS והתעודה בשימוש.</li>
<li><strong>תעודה שהועלתה ידנית:</strong> אף אחד לא מחדש אותה. ממרץ 2026 תעודה ציבורית חדשה תקפה לכל היותר 200 יום, ממרץ 2027 עד 100 יום, וממרץ 2029 עד 47 יום.</li>
</ul>
<blockquote>⚠️ טיפ לפרודקשן: חידוש הוא לא פריסה. תעודת wildcard שנמצאת בחמישה מקומות צריכה חמש פריסות מוצלחות. בדוק <strong>כל hostname</strong> מבחוץ, והגדר התראה לפי הימים שנשארו בתעודה שהוא מגיש בפועל. ניטור של ה-apex בלבד מפספס את כל השאר.</blockquote>
<p>השמות והתעודות מסודרים. יש עוד דבר אחד שיורד ברמות, והוא לא קשור ל-TLS.</p>`)
      },
      {
        h: t("Subdomains trust each other more than you think", "תתי-דומיינים סומכים זה על זה יותר ממה שנראה"),
        body: t(
`<p>For a browser, <code>blog.example.com</code> and <code>app.example.com</code> are different origins, but the same <strong>site</strong>. That gives them some shared powers, at any depth:</p>
<table><tr><th>Mechanism</th><th>How deep it reaches</th></tr>
<tr><td>Cookie with <code>Domain=example.com</code></td><td>Every subdomain, all levels</td></tr>
<tr><td>Cookie without <code>Domain</code></td><td>The exact host only</td></tr>
<tr><td>HSTS with <code>includeSubDomains</code></td><td>Every subdomain, all levels</td></tr>
<tr><td><code>SameSite</code> cookies</td><td>Don't block requests between subdomains of one site</td></tr>
<tr><td>Wildcard certificate</td><td>One level only</td></tr></table>
<p>The first two rows are one line of configuration apart. Compare these two headers:</p>
${PRE_COOKIE}
<p>With the first header, a hacked marketing blog on <code>blog.example.com</code> receives every cookie scoped to <code>example.com</code>, and can also set cookies that <code>app.example.com</code> will read. The <code>__Host-</code> prefix blocks both.</p>
<p>The same thinking leads to three habits:</p>
<ul>
<li>Put user-uploaded content and customer sites on a <strong>separate domain</strong>, not on a subdomain. That's why GitHub uses <code>github.io</code> and <code>githubusercontent.com</code>.</li>
<li>If you host customers under <code>name.yourapp.com</code>, consider adding that domain to the <strong>Public Suffix List</strong>. Browsers then treat every customer as a separate site.</li>
<li>Before you turn on <code>includeSubDomains</code>, list every subdomain. One internal tool on plain HTTP stops working, and browsers remember the setting for months.</li>
</ul>
<blockquote>⚠️ Production tip: a forgotten subdomain is an attack path into the main app, not a small separate risk. Review the list of names every quarter. Your DNS zones show what you created, and CT logs show names that got a certificate without you knowing.</blockquote>
<p>Back to <code>api.prod.example.com</code>. The fix is a certificate for that name, or for <code>*.prod.example.com</code> if more names are coming, with its proof in the zone that answers for <code>prod</code>. Remember it as one star, one level, while cookies and HSTS go all the way down. To see how the CA checks your proof, continue to <a href="#/lesson/tls-certs-acme-caa">public TLS certificates today</a>. To make sure that renewals never surprise you, read <a href="#/lesson/rel-cert-operations">certificate operations</a>.</p>`,
`<p>מבחינת הדפדפן, <code>blog.example.com</code> ו-<code>app.example.com</code> הם origins שונים, אבל אותו <strong>site</strong>. זה נותן להם כמה כוחות משותפים, בכל עומק:</p>
<table><tr><th>מנגנון</th><th>לאיזה עומק הוא מגיע</th></tr>
<tr><td>Cookie עם <code>Domain=example.com</code></td><td>כל תת-דומיין, בכל הרמות</td></tr>
<tr><td>Cookie בלי <code>Domain</code></td><td>רק ה-host המדויק</td></tr>
<tr><td>HSTS עם <code>includeSubDomains</code></td><td>כל תת-דומיין, בכל הרמות</td></tr>
<tr><td>Cookies עם <code>SameSite</code></td><td>לא חוסמים בקשות בין תתי-דומיינים של אותו site</td></tr>
<tr><td>תעודת wildcard</td><td>רמה אחת בלבד</td></tr></table>
<p>בין שתי השורות הראשונות מפרידה הגדרה אחת. השווה את שני ה-headers האלה:</p>
${PRE_COOKIE}
<p>עם ה-header הראשון, בלוג שיווקי שנפרץ ב-<code>blog.example.com</code> מקבל כל cookie שהוגדר על <code>example.com</code>, ויכול גם לשתול cookies שהשרת של <code>app.example.com</code> יקרא. הקידומת <code>__Host-</code> חוסמת את שני הדברים.</p>
<p>מאותו היגיון יוצאים שלושה הרגלים:</p>
<ul>
<li>שים תוכן שמשתמשים מעלים ואתרים של לקוחות על <strong>דומיין נפרד</strong>, ולא על תת-דומיין. בגלל זה GitHub משתמשים ב-<code>github.io</code> וב-<code>githubusercontent.com</code>.</li>
<li>אם אתה מארח לקוחות תחת <code>name.yourapp.com</code>, שקול להוסיף את הדומיין ל-<strong>Public Suffix List</strong>. אז הדפדפנים מתייחסים לכל לקוח כאל site נפרד.</li>
<li>לפני שמפעילים <code>includeSubDomains</code>, עושים רשימה של כל תתי-הדומיינים. כלי פנימי אחד שעובד ב-HTTP רגיל יפסיק לעבוד, והדפדפנים זוכרים את ההגדרה חודשים.</li>
</ul>
<blockquote>⚠️ טיפ לפרודקשן: תת-דומיין שנשכח הוא דרך כניסה לאפליקציה הראשית, לא סיכון קטן בצד. עבור על רשימת השמות פעם ברבעון. ה-zones שלך מראים מה יצרת, וה-CT logs מראים שמות שקיבלו תעודה בלי שידעת.</blockquote>
<p>ונחזור ל-<code>api.prod.example.com</code>. התיקון הוא תעודה לשם הזה, או ל-<code>*.prod.example.com</code> אם יגיעו עוד שמות, כשההוכחה נכתבת ב-zone שעונה על <code>prod</code>. לזכור: כוכבית אחת היא רמה אחת, ו-cookies ו-HSTS יורדים עד הסוף. כדי לראות איך ה-CA בודק את ההוכחה, המשך לשיעור על <a href="#/lesson/tls-certs-acme-caa">תעודות TLS ציבוריות היום</a>. כדי שחידושים לא יפתיעו אותך, קרא את השיעור על <a href="#/lesson/rel-cert-operations">תפעול תעודות</a>.</p>`)
      }
    ],
    diagram: "level 1                         com\n                                 |\nlevel 2                     example.com ............ cert: example.com\n                            /    |    \\\nlevel 3                  www    api    prod ........ cert: *.example.com\n                                      /    \\\nlevel 4                            api      eu ..... cert: *.prod.example.com\n                                            |\nlevel 5                                    api ..... cert: *.eu.prod.example.com\n\none star = one row.  A cookie or HSTS on example.com = every row below it.",
    handsOn: [
      { cmd: "curl -sS -o /dev/null https://wrong.host.badssl.com",
        what: t("A live 4-level name behind a *.badssl.com certificate. DNS works, TLS fails with curl error 60.", "שם אמיתי של 4 רמות מאחורי תעודה של *.badssl.com. ה-DNS עובד, וה-TLS נכשל עם שגיאה 60 של curl.") },
      { cmd: "echo | openssl s_client -connect wrong.host.badssl.com:443 -servername wrong.host.badssl.com 2>/dev/null | openssl x509 -noout -ext subjectAltName",
        what: t("See why it failed: the names on the certificate stop one level too early.", "תראה למה זה נכשל: השמות בתעודה נעצרים רמה אחת מוקדם מדי.") },
      { cmd: "openssl req -x509 -newkey ec -pkeyopt ec_paramgen_curve:prime256v1 -nodes -keyout k.pem -out c.pem -days 1 -subj /CN=demo -addext 'subjectAltName=DNS:example.com,DNS:*.example.com'\nfor h in example.com api.example.com api.prod.example.com; do openssl x509 -in c.pem -noout -checkhost $h; done",
        what: t("Make your own wildcard certificate and test three depths offline. Only the last one doesn't match.", "צור תעודת wildcard משלך ובדוק שלושה עומקים בלי אינטרנט. רק האחרון לא מתאים.") },
      { cmd: "dig +short NS eu-west-1.amazonaws.com; dig +short NS amazonaws.com",
        what: t("A real delegation: a region's subdomain has its own NS records, separate from its parent's.", "דוגמה אמיתית ל-delegation: לתת-דומיין של region יש רשומות NS משלו, נפרדות מאלה של ההורה.") }
    ],
    mnemonic: t(
      "\"One star, one level. Cookies and HSTS go all the way down.\"",
      "\"כוכבית אחת, רמה אחת. Cookies ו-HSTS יורדים עד הסוף.\""
    ),
    pitfalls: [
      t("Expecting *.example.com to cover example.com or api.prod.example.com. It covers neither: add the apex as a second name, and issue *.prod.example.com for the next level.",
        "לצפות שהתעודה של *.example.com תכסה את example.com או את api.prod.example.com. היא לא מכסה אף אחד מהם: מוסיפים את ה-apex כשם נוסף, ומנפיקים *.prod.example.com לרמה הבאה."),
      t("Adding one record under prod.example.com and breaking its siblings: the new name makes prod.example.com exist, so the parent's wildcard record stops answering below it.",
        "להוסיף רשומה אחת תחת prod.example.com ולשבור את השכנות שלה: השם החדש גורם ל-prod.example.com להתקיים, ורשומת ה-wildcard שמעליו מפסיקה לענות מתחתיו."),
      t("Writing the ACME TXT record to the parent zone when the subdomain is delegated. The client says it's done, the CA asks the child zone and finds nothing.",
        "לכתוב את רשומת ה-TXT של ACME ב-zone ההורה כשיש delegation על תת-הדומיין. ה-client אומר שסיים, אבל ה-CA שואל את ה-zone הבן ולא מוצא כלום."),
      t("Copying one wildcard key to every server because it's convenient. One weak machine then exposes every service at that level, and one missed copy expires on its own.",
        "להעתיק מפתח wildcard אחד לכל השרתים כי זה נוח. מכונה חלשה אחת חושפת כל שירות באותה רמה, ועותק אחד שנשכח פג לבד.")
    ],
    interview: [
      { q: t("api.prod.example.com resolves correctly, but browsers show a certificate error. The load balancer has a valid certificate for *.example.com. Why, and how do you fix it?",
             "השם api.prod.example.com נפתר נכון, אבל דפדפנים מראים שגיאת תעודה. ל-load balancer יש תעודה תקפה של *.example.com. למה זה קורה, ואיך מתקנים?"),
        a: t("The star in a certificate matches exactly one label, so it covers prod.example.com but not api.prod.example.com. DNS is a separate system, and its answer says nothing about the certificate. I'd confirm with openssl s_client and the SAN list, then issue a certificate for api.prod.example.com, or for *.prod.example.com if that branch has many names. If it must work right now, a flat name such as api-prod.example.com is already covered. Afterwards I'd add an HTTPS probe for each hostname.",
             "הכוכבית בתעודה מתאימה בדיוק ל-label אחד, אז היא מכסה את prod.example.com אבל לא את api.prod.example.com. ה-DNS הוא מערכת נפרדת, והתשובה שלו לא אומרת כלום על התעודה. הייתי מאמת עם openssl s_client ורשימת ה-SAN, ואז מנפיק תעודה ל-api.prod.example.com, או ל-*.prod.example.com אם יש הרבה שמות בענף הזה. אם צריך פתרון מיידי, שם שטוח כמו api-prod.example.com כבר מכוסה. אחר כך הייתי מוסיף בדיקת HTTPS לכל hostname.") },
      { q: t("Your SaaS gives each customer customer.app.example.com. Wildcard or a certificate per customer?",
             "ב-SaaS שלך כל לקוח מקבל customer.app.example.com. תבחר wildcard או תעודה לכל לקוח?"),
        a: t("A wildcard for *.app.example.com. Customers appear dynamically, per-customer certificates could hit the CA's weekly limit, and CT logs would publish the customer list. I'd keep it narrow, terminate it only at the edge, and renew it with DNS-01 credentials limited to that zone. If a customer brings their own domain, that name gets its own certificate, because our wildcard can't cover it. I'd also use __Host- cookies, or put the domain on the Public Suffix List, so customers can't affect each other's sessions.",
             "תעודת wildcard של *.app.example.com. לקוחות נוצרים דינמית, תעודה לכל לקוח עלולה להגיע למגבלה השבועית של ה-CA, ו-CT logs היו מפרסמים את רשימת הלקוחות. הייתי שומר אותה צרה, מסיים את ה-TLS רק ב-edge, ומחדש עם credentials של DNS-01 שמוגבלים ל-zone הזה. לקוח שמביא דומיין משלו מקבל תעודה משלו, כי ה-wildcard שלנו לא יכול לכסות אותו. הייתי גם משתמש ב-cookies עם הקידומת __Host, או מוסיף את הדומיין ל-Public Suffix List, כדי שלקוחות לא ישפיעו על sessions של אחרים.") }
    ],
    quiz: [
      { q: t("A certificate lists only *.example.com. Which name does it cover?", "בתעודה רשום רק *.example.com. איזה שם היא מכסה?"),
        options: [ same("example.com"), same("api.prod.example.com"), same("shop.example.com"), t("All of them", "את כולם") ],
        answer: 2,
        explain: t("The star stands for exactly one label. The apex has none in that place, and api.prod has two.", "הכוכבית מחליפה בדיוק label אחד. ל-apex אין label במקום הזה, ול-api.prod יש שניים.") },
      { q: t("The zone has only the record *.example.com. You add db.prod.example.com. What happens to api.prod.example.com, which worked until now?",
             "ב-zone יש רק את הרשומה *.example.com. הוספת את db.prod.example.com. מה קורה ל-api.prod.example.com, שעבד עד עכשיו?"),
        options: [ t("It stops resolving, because prod.example.com now exists", "הוא מפסיק להיפתר, כי prod.example.com קיים עכשיו"), t("Nothing, wildcards cover every depth", "כלום, wildcard מכסה כל עומק"), t("It now points to db's address", "הוא מצביע עכשיו על הכתובת של db"), t("It works only over HTTPS", "הוא עובד רק ב-HTTPS") ],
        answer: 0,
        explain: t("A DNS wildcard answers only under the closest name that exists. After the change that's prod.example.com, and it has no wildcard below it.", "ה-wildcard ב-DNS עונה רק מתחת לשם הקיים הקרוב ביותר. אחרי השינוי זה prod.example.com, ואין מתחתיו wildcard.") },
      { q: t("prod.example.com is delegated to another account. Where must the ACME TXT record for *.prod.example.com be created?",
             "על prod.example.com יש delegation ל-account אחר. איפה חייבים ליצור את רשומת ה-TXT של ACME עבור *.prod.example.com?"),
        options: [ t("In the example.com zone, at _acme-challenge.example.com", "ב-zone של example.com, בשם _acme-challenge.example.com"), t("In both zones", "בשני ה-zones"), t("At the registrar", "אצל ה-registrar"), t("In the prod.example.com zone, at _acme-challenge.prod.example.com", "ב-zone של prod.example.com, בשם _acme-challenge.prod.example.com") ],
        answer: 3,
        explain: t("After delegation only the child zone answers for names under prod. A record in the parent is never seen.", "אחרי delegation רק ה-zone הבן עונה על שמות תחת prod. רשומה אצל ההורה לא נראית לאף אחד.") },
      { q: t("Which one reaches every subdomain, at all levels?", "מה מהבאים מגיע לכל תת-דומיין, בכל הרמות?"),
        options: [ t("A certificate for *.example.com", "תעודה של *.example.com"), t("A cookie with Domain=example.com", "cookie עם Domain=example.com"), t("A __Host- cookie on example.com", "cookie עם הקידומת __Host על example.com"), t("A cookie with no Domain attribute", "cookie בלי Domain") ],
        answer: 1,
        explain: t("The Domain attribute includes all subdomains. The other three are limited to one level or to one exact host.", "המאפיין Domain כולל את כל תתי-הדומיינים. שלושת האחרים מוגבלים לרמה אחת או ל-host מדויק אחד.") }
    ],
    related: ["tls-certs-acme-caa", "domains-registrar-dns-hosting", "rel-cert-operations", "k8s-ingress-certs-dns", "net-https-errors", "net-dns-operations"]
  });

  /* ------------------------------------------------ visuals */
  INFRA.visuals[ID] = (INFRA.visuals[ID] || []).concat([
    {
      kind: "scene", h: 300, after: 2,
      t: t("Who answers for a delegated name", "מי עונה על שם שנמסר ב-delegation"),
      nodes: {
        r: [100, 150, "Resolver", "-", { w: 150 }],
        c: [380, 45, t("TLD servers", "שרתי TLD"), "com", { w: 170 }],
        p: [380, 150, t("Parent zone", "zone הורה"), "example.com", { w: 170 }],
        k: [380, 255, t("Child zone", "zone בן"), "prod.example.com", { w: 190 }],
        a: [620, 255, t("Prod account", "account של prod"), t("edits this zone", "עורך את ה-zone"), { w: 170 }]
      },
      links: [["r", "c"], ["r", "p"], ["r", "k"], ["a", "k"]],
      steps: [
        { go: "r>c>r", say: t("The resolver needs <code>api.prod.example.com</code>. The .com servers know only who runs <code>example.com</code>.", "ה-resolver מחפש את <code>api.prod.example.com</code>. שרתי .com יודעים רק מי מנהל את <code>example.com</code>."), pkt: "example.com. NS ns1.parent.example." },
        { go: "r>p>r", say: t("The parent zone doesn't have the address either. It has an NS record for <code>prod</code>: go and ask them.", "גם ל-zone ההורה אין את הכתובת. יש לו רשומת NS עבור <code>prod</code>: תשאל אותם."), pkt: "prod.example.com. NS ns1.child.example." },
        { go: "r>k>r", say: t("The child zone gives the final answer.", "ה-zone הבן נותן את התשובה הסופית."), pkt: "api.prod.example.com. A 203.0.113.40", set: { r: "203.0.113.40" } },
        { go: "a>k", say: t("The prod team adds names on its own. It has no access to the parent zone, so it can't break the company's email or main site.", "הצוות של prod מוסיף שמות בעצמו. אין לו גישה ל-zone ההורה, אז הוא לא יכול לשבור את המייל או את האתר הראשי של החברה."), pkt: "+ web.prod.example.com. A 203.0.113.41" },
        { go: "r>p", drop: true, say: t("Someone adds a record for <code>db.prod</code> in the <em>parent</em> by mistake. Nobody will ever see it: the parent only answers \"ask the child\".", "מישהו מוסיף בטעות רשומה של <code>db.prod</code> אצל <em>ההורה</em>. אף אחד לא יראה אותה: ההורה עונה רק \"תשאל את הבן\"."), pkt: "db.prod.example.com. A 203.0.113.50   # ignored" }
      ]
    },
    {
      kind: "scene", h: 270, after: 3,
      t: t("It resolves, and TLS still fails", "השם נפתר, וה-TLS עדיין נכשל"),
      intro: t("One DNS record and one certificate, both for <code>*.example.com</code>. Two names try to get in.", "רשומת DNS אחת ותעודה אחת, שתיהן עבור <code>*.example.com</code>. שני שמות מנסים להיכנס."),
      nodes: {
        b: [110, 60, t("Browser", "דפדפן"), "-", { w: 190 }],
        d: [540, 60, "DNS", "*.example.com A", { w: 190 }],
        l: [540, 205, "Load balancer", "cert: *.example.com", { w: 210 }],
        s: [110, 205, t("Result", "תוצאה"), "-", { w: 190 }]
      },
      links: [["b", "d"], ["b", "l"], ["l", "s"]],
      steps: [
        { go: "b>d>b", say: t("One level down: the DNS wildcard answers.", "רמה אחת למטה: ה-wildcard ב-DNS עונה."), pkt: "api.example.com -> 203.0.113.40", set: { b: "api.example.com" } },
        { go: "b>l>s", hot: ["s"], say: t("The star takes the place of <code>api</code>. The certificate matches.", "הכוכבית מחליפה את <code>api</code>. התעודה מתאימה."), pkt: "SNI api.example.com  ~  *.example.com", set: { s: "TLS OK" } },
        { go: "b>d>b", say: t("Two levels down: <code>prod.example.com</code> doesn't exist in the zone, so the same wildcard answers again. It looks fine so far.", "שתי רמות למטה: <code>prod.example.com</code> לא קיים ב-zone, אז אותו wildcard עונה שוב. עד כאן הכול נראה תקין."), pkt: "api.prod.example.com -> 203.0.113.40", set: { b: "api.prod.example.com", s: "-" } },
        { go: "b>l", drop: true, say: t("One star can't stand for <code>api.prod</code>. The connection stops before any HTTP request is sent, so your application logs show nothing.", "כוכבית אחת לא יכולה להחליף את <code>api.prod</code>. החיבור נעצר לפני שנשלחה בקשת HTTP, ולכן אין שום דבר בלוגים של האפליקציה."), pkt: "ERR_CERT_COMMON_NAME_INVALID", set: { s: t("name mismatch", "השם לא תואם") } },
        { go: "b>l>s", hot: ["l"], say: t("Add a second certificate for the next level. The load balancer picks the right one by the name the browser sends at the start of TLS (SNI).", "מוסיפים תעודה שנייה לרמה הבאה. ה-load balancer בוחר את הנכונה לפי השם שהדפדפן שולח בתחילת ה-TLS (זה ה-SNI)."), pkt: "SNI api.prod.example.com  ~  *.prod.example.com", set: { l: "+ *.prod.example.com", s: "TLS OK" } }
      ]
    }
  ]);

  /* ------------------------------------------------ glossary */
  const G = (term, aliases, en, he) => INFRA.glossary.push({ term, track: "networking", lesson: ID, aliases, def: t(en, he) });
  G("Wildcard certificate", ["wildcard cert", "תעודת wildcard"],
    "A TLS certificate for *.example.com. The star replaces exactly one label, so it covers api.example.com but not example.com or api.prod.example.com.",
    "תעודת TLS עבור *.example.com. הכוכבית מחליפה בדיוק label אחד, ולכן היא מכסה את api.example.com אבל לא את example.com או את api.prod.example.com.");
  G("Wildcard DNS record", ["DNS wildcard"],
    "A record such as *.example.com that answers for names that don't exist in the zone, at any depth. An existing name blocks it for everything below that name.",
    "רשומה כמו *.example.com שעונה על שמות שלא קיימים ב-zone, בכל עומק. שם קיים חוסם אותה עבור כל מה שמתחתיו.");
  G("Subdomain delegation", ["zone delegation", "delegated zone", "child zone"],
    "An NS record in the parent zone that hands a subdomain to other nameservers. From then on only the child zone answers for names under it.",
    "רשומת NS ב-zone ההורה שמוסרת תת-דומיין ל-nameservers אחרים. מאותו רגע רק ה-zone הבן עונה על השמות שתחתיו.");
  G("Public Suffix List", ["public suffix"],
    "A shared list of suffixes under which different people register names (com, co.il, github.io). Browsers use it to stop cookies from being shared across those owners.",
    "רשימה משותפת של סיומות שאנשים שונים רושמים תחתיהן שמות (com, co.il, github.io). דפדפנים משתמשים בה כדי למנוע שיתוף cookies בין הבעלים השונים.");

  /* ------------------------------------------------ scenario */
  INFRA.scenarios.push({
    id: "deep-name-tls-mismatch",
    icon: "🌿",
    title: t("The new EU hostname resolves, and nobody can connect", "ה-hostname החדש של אירופה נפתר, ואף אחד לא מצליח להתחבר"),
    start: "s1",
    steps: {
      s1: {
        text: t("Tuesday 10:05. The EU launch went live five minutes ago on api.eu.shop.example. Partners report that every call fails. The US address, api.shop.example, is fine. The app dashboards show no errors at all for EU, just zero requests.",
                "יום שלישי, 10:05. ההשקה באירופה עלתה לפני חמש דקות עם הכתובת api.eu.shop.example. שותפים מדווחים שכל קריאה נכשלת. הכתובת האמריקאית, api.shop.example, עובדת. ב-dashboards של האפליקציה אין שגיאות לאירופה בכלל, רק אפס בקשות."),
        data: `$ dig +short api.eu.shop.example
203.0.113.77
$ curl -sS https://api.eu.shop.example/health
curl: (60) SSL: no alternative certificate subject name matches
target host name 'api.eu.shop.example'`,
        choices: [
          { label: t("Look at the names on the certificate this hostname serves", "לבדוק אילו שמות רשומים בתעודה שה-hostname הזה מגיש"), next: "s2", score: 10,
            feedback: t("Right. Curl says the name doesn't match, so compare the name with the SAN list. Zero requests in the app fits too: TLS fails before HTTP starts.", "נכון. התוכנה curl אומרת שהשם לא תואם, אז משווים אותו לרשימת ה-SAN. גם אפס הבקשות מסתדר: ה-TLS נכשל לפני שה-HTTP מתחיל.") },
          { label: t("Restart the EU API Pods", "לעשות restart ל-Pods של ה-API באירופה"), next: "s1", score: 0,
            feedback: t("No request has reached them. The failure is at the load balancer, during the TLS handshake.", "אף בקשה לא הגיעה אליהם. הכשל הוא ב-load balancer, בזמן ה-TLS handshake.") },
          { label: t("Tell partners to turn off certificate checks until it's fixed", "להגיד לשותפים לכבות את בדיקת התעודה עד שיתוקן"), next: "s1", score: -10,
            feedback: t("Then anyone on the path can read and change their traffic, and some partners will never turn the check back on.", "אז כל מי שנמצא בדרך יכול לקרוא ולשנות את התעבורה שלהם, וחלק מהשותפים אף פעם לא יפעילו את הבדיקה מחדש.") }
        ]
      },
      s2: {
        text: t("10:09. The load balancer serves the company wildcard certificate. It's valid for another 61 days.",
                "10:09. ה-load balancer מגיש את תעודת ה-wildcard של החברה. היא תקפה לעוד 61 יום."),
        data: `$ echo | openssl s_client -connect api.eu.shop.example:443 \\
    -servername api.eu.shop.example 2>/dev/null \\
    | openssl x509 -noout -ext subjectAltName
X509v3 Subject Alternative Name:
    DNS:shop.example, DNS:*.shop.example`,
        choices: [
          { label: t("Issue a certificate for eu.shop.example and *.eu.shop.example", "להנפיק תעודה ל-eu.shop.example ול-*.eu.shop.example"), next: "s3", score: 10,
            feedback: t("Yes. The star covers one level, and this name is two levels below shop.example. More EU names are coming, so a wildcard on that branch is reasonable.", "כן. הכוכבית מכסה רמה אחת, והשם הזה נמצא שתי רמות מתחת ל-shop.example. יגיעו עוד שמות באירופה, אז wildcard על הענף הזה הוא סביר.") },
          { label: t("Also publish api-eu.shop.example now, which the current certificate covers, and then issue the new one", "לפרסם עכשיו גם את api-eu.shop.example, שהתעודה הנוכחית מכסה, ואז להנפיק את החדשה"), next: "s3", score: 10,
            feedback: t("A good stopgap: a flat name works with the existing certificate once DNS and host routing are in place. You still need the new certificate for the published name.", "פתרון ביניים טוב: שם שטוח עובד עם התעודה הקיימת ברגע שה-DNS והניתוב לפי host מוגדרים. עדיין צריך תעודה חדשה לשם שכבר פורסם.") },
          { label: t("Request *.*.shop.example so this never happens again", "לבקש *.*.shop.example כדי שזה לא יקרה שוב"), next: "s2", score: 0,
            feedback: t("The CA refuses. A public certificate allows one star, and only as the leftmost label.", "ה-CA מסרב. בתעודה ציבורית מותרת כוכבית אחת, ורק ב-label השמאלי ביותר.") },
          { label: t("Renew the existing wildcard", "לחדש את ה-wildcard הקיים"), next: "s2", score: 0,
            feedback: t("It hasn't expired. A renewed copy has the same two names and fails the same way.", "היא לא פגה. עותק מחודש יכלול את אותם שני שמות וייכשל באותה צורה.") }
        ]
      },
      s3: {
        text: t("10:20. You created the Certificate in cert-manager, but it stays not ready. The log says the TXT record was created successfully.",
                "10:20. יצרת את ה-Certificate ב-cert-manager, אבל הוא נשאר לא מוכן. בלוג כתוב שרשומת ה-TXT נוצרה בהצלחה."),
        data: `$ kubectl get challenge -n gateway
NAME                STATE     DOMAIN            AGE
eu-wildcard-1-...   pending   eu.shop.example   9m
  Reason: Waiting for DNS-01 challenge propagation:
          DNS record for "eu.shop.example" not yet propagated
$ dig +short NS eu.shop.example
ns-311.awsdns-38.com.        # hosted zone in the EU account
$ dig +short TXT _acme-challenge.eu.shop.example
(empty)
# Route 53, zone shop.example (main account):
_acme-challenge.eu.shop.example  TXT  "q8Jx3mKz..."`,
        choices: [
          { label: t("Add a solver for eu.shop.example that writes to the EU account's zone", "להוסיף solver עבור eu.shop.example שכותב ל-zone של ה-account האירופי"), next: "s4", score: 10,
            feedback: t("Exactly. eu.shop.example is delegated, so only the child zone answers. The record in the parent is invisible to the CA.", "בדיוק. יש delegation על eu.shop.example, אז רק ה-zone הבן עונה. ה-CA לא רואה את הרשומה שאצל ההורה.") },
          { label: t("Wait longer for DNS to propagate", "לחכות עוד שה-DNS יתעדכן"), next: "s3", score: 0,
            feedback: t("It will never arrive. The record is in a zone that nobody asks for this name.", "זה לא יקרה אף פעם. הרשומה נמצאת ב-zone שאף אחד לא שואל על השם הזה.") },
          { label: t("Delete the NS delegation so the parent zone answers", "למחוק את רשומת ה-NS כדי שה-zone ההורה יענה"), next: "s3", score: -10,
            feedback: t("That removes every EU name from the internet, because their records are in the child zone.", "זה מעלים מהאינטרנט את כל השמות של אירופה, כי הרשומות שלהם נמצאות ב-zone הבן.") }
        ]
      },
      s4: {
        text: t("10:31. The certificate is Ready. But curl still shows the old names on api.eu.shop.example.",
                "10:31. התעודה במצב Ready. אבל בבדיקה עם curl עדיין מופיעים השמות הישנים ב-api.eu.shop.example."),
        data: `$ kubectl get certificate -n gateway
NAME          READY   SECRET            AGE
main          True    wildcard-tls      212d
eu-wildcard   True    eu-wildcard-tls   12m

# Gateway listeners
- name: https
  hostname: "*.shop.example"
  tls: { certificateRefs: [{ name: wildcard-tls }] }`,
        choices: [
          { label: t("Add a listener for *.eu.shop.example that uses eu-wildcard-tls", "להוסיף listener עבור *.eu.shop.example שמשתמש ב-eu-wildcard-tls"), next: "s5", score: 10,
            feedback: t("Right. Issued isn't deployed. And notice a third meaning of the star: a Gateway listener hostname matches several levels, so the old listener accepted the EU name and served the wrong certificate.", "נכון. תעודה שהונפקה היא עוד לא תעודה שנפרסה. ושים לב למשמעות שלישית של הכוכבית: ה-hostname ב-listener של Gateway מתאים לכמה רמות, ולכן ה-listener הישן קיבל את השם האירופי והגיש תעודה לא נכונה.") },
          { label: t("Replace wildcard-tls with eu-wildcard-tls in the existing listener", "להחליף את wildcard-tls ב-eu-wildcard-tls ב-listener הקיים"), next: "s4", score: -10,
            feedback: t("EU starts working and everything else, including the US API, breaks. You need both, chosen by SNI.", "אירופה תתחיל לעבוד, וכל השאר יישבר, כולל ה-API האמריקאי. צריך את שתיהן, עם בחירה לפי SNI.") },
          { label: t("Delete the certificate and issue it again", "למחוק את התעודה ולהנפיק מחדש"), next: "s4", score: 0,
            feedback: t("The certificate is fine. Nothing uses it yet, and repeated requests for the same names hit a limit of 5 per week.", "התעודה תקינה. פשוט אף אחד לא משתמש בה עדיין, ובקשות חוזרות לאותם שמות מגיעות למגבלה של 5 בשבוע.") }
        ]
      },
      s5: {
        text: t("10:38. EU traffic flows. Asia launches next month as api.ap.shop.example. How do you keep this from happening again?",
                "10:38. התעבורה מאירופה זורמת. בחודש הבא אסיה עולה עם api.ap.shop.example. איך מונעים שזה יקרה שוב?"),
        data: `# launch checklist today
[x] DNS record resolves
[x] Pods healthy
[ ] ???`,
        choices: [
          { label: t("Create the zone, delegation, certificate and listener for a region in one Terraform module, and probe every public hostname over HTTPS before launch and afterwards", "ליצור את ה-zone, ה-delegation, התעודה וה-listener של region במודול Terraform אחד, ולבדוק כל hostname ציבורי ב-HTTPS לפני ההשקה ואחריה"), next: "win", score: 10,
            feedback: t("The pieces that must match are created together, and the probe tests what a partner really does.", "החלקים שחייבים להתאים נוצרים יחד, והבדיקה עושה את מה ששותף עושה באמת.") },
          { label: t("Write in the wiki that deep names need care", "לכתוב ב-wiki שצריך להיזהר עם שמות עמוקים"), next: "lose", score: 0,
            feedback: t("Nobody reads the wiki on launch morning.", "אף אחד לא קורא wiki בבוקר של השקה.") },
          { label: t("Move TLS into each Pod with a copy of the main wildcard key", "להעביר את ה-TLS לתוך כל Pod עם עותק של מפתח ה-wildcard הראשי"), next: "lose", score: -10,
            feedback: t("The key is now in dozens of places, and it still doesn't cover the fourth level.", "עכשיו המפתח נמצא בעשרות מקומות, והוא עדיין לא מכסה את הרמה הרביעית.") }
        ]
      },
      win: { text: t("A month later api.ap.shop.example works on the first call: the module made all four pieces, and the probe passed a day before launch. Remember: resolving is not enough, one star covers one level, and the proof goes in the zone that answers.",
                     "חודש אחר כך api.ap.shop.example עובד מהקריאה הראשונה: המודול יצר את כל ארבעת החלקים, והבדיקה עברה יום לפני ההשקה. זכור: זה שהשם נפתר לא מספיק, כוכבית אחת מכסה רמה אחת, ואת ההוכחה שמים ב-zone שעונה."), end: "win" },
      lose: { text: t("The Asia launch fails with the same certificate error, this time at 03:00 your time. The fix from the EU launch was manual, so nobody repeated all four steps. Automate the set, and test the real HTTPS call.",
                      "ההשקה באסיה נכשלת עם אותה שגיאת תעודה, והפעם ב-03:00 בלילה שלך. התיקון באירופה היה ידני, ולכן אף אחד לא חזר על כל ארבעת השלבים. הפוך את הסט לאוטומטי, ובדוק את קריאת ה-HTTPS האמיתית."), end: "lose" }
    },
    lessons: [ID, "tls-certs-acme-caa", "k8s-ingress-certs-dns"]
  });
})();
