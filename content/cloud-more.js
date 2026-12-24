window.INFRA = window.INFRA || { lessons: [], glossary: [], scenarios: [] };

/* =========================================================================
   Cloud & architecture extras: secrets management, landing zones,
   feature flags, service discovery
   ========================================================================= */

window.INFRA.lessons.push({
  id: "cloud-secrets-management",
  track: "cloud",
  order: 20,
  icon: "🗝️",
  level: 2,
  minutes: 18,
  title: { en: "Secrets Management: Vault, Cloud Secret Stores & Rotation", he: "ניהול Secrets: Vault, secret stores בענן ו-rotation" },
  tldr: {
    en: "A secret in git, a Dockerfile or a CI log is already leaked. Keep secrets in one store (Vault / Secrets Manager / Key Vault / Secret Manager), let workloads authenticate with their identity, prefer dynamic short-lived credentials, rotate with two valid credentials overlapping, and scan every push.",
    he: "Secret שנמצא ב-git, ב-Dockerfile או בלוג של CI כבר דלף. שומרים secrets ב-store אחד (Vault / Secrets Manager / Key Vault / Secret Manager), נותנים ל-workloads להזדהות עם ה-identity שלהם, מעדיפים credentials דינמיים קצרי-חיים, עושים rotation עם שני credentials תקפים בחפיפה, וסורקים כל push."
  },
  intro: {
    en: `<p>A colleague asks for the password of the orders database. You find it in seconds: it's in a <code>.env</code> file on your laptop, in a CI variable, in a chat message from last year, and in the Kubernetes manifests of two services. Then somebody asks the harder question: "When did we last change it?" Nobody has, because nobody knows what would break.</p>
<p>A password that everybody can find and nobody dares to change is the normal starting point. In this lesson we'll see how such secrets leak, and then replace them step by step: one store, credentials that live for an hour, and a safe way to get them into Pods.</p>
<p>By the end you'll be able to rotate a database password while the service is running, and you'll know what to do in the first minutes after a key leaks.</p>`,
    he: `<p>קולגה מבקש ממך את הסיסמה לדאטהבייס של orders. אתה מוצא אותה תוך שניות: היא בקובץ <code>.env</code> על הלפטופ, במשתנה של ה-CI, בהודעת צ'אט משנה שעברה וב-manifests של שני services ב-Kubernetes. ואז מישהו שואל את השאלה הקשה יותר: "מתי החלפנו אותה בפעם האחרונה?" אף פעם, כי אף אחד לא יודע מה יישבר.</p>
<p>סיסמה שכולם יכולים למצוא ואף אחד לא מעז להחליף היא נקודת ההתחלה הרגילה. בשיעור הזה נראה איך secrets כאלה דולפים, ואז נחליף אותם צעד אחר צעד: store אחד, credentials שחיים שעה, ודרך בטוחה להעביר אותם ל-Pods.</p>
<p>בסוף תדע לעשות rotation לסיסמה של דאטהבייס בזמן שהשירות רץ, וגם מה עושים בדקות הראשונות אחרי שמפתח דלף.</p>`
  },
  analogy: {
    en: "Static passwords are copies of the office master key handed out on day one — after three years nobody knows how many copies exist. A secrets manager is a key desk with a camera: you show your badge (identity), you get a key that opens one door and self-destructs at 18:00 (dynamic credential with a TTL), and every handout is written in the log book. Rotation is changing the lock while the old key keeps working for one more hour, so nobody gets locked out mid-shift.",
    he: "סיסמאות סטטיות הן עותקים של מפתח המאסטר של המשרד שחילקו ביום הראשון — אחרי שלוש שנים אף אחד לא יודע כמה עותקים יש. Secrets manager הוא דלפק מפתחות עם מצלמה: אתה מראה תג (identity), מקבל מפתח שפותח דלת אחת ומשמיד את עצמו ב-18:00 (credential דינמי עם TTL), וכל חלוקה נרשמת ביומן. Rotation זה להחליף מנעול כשהמפתח הישן עובד עוד שעה, כדי שאף אחד לא יינעל בחוץ באמצע משמרת."
  },
  sections: [
    {
      h: { en: "Where the password leaks from", he: "מאיפה הסיסמה דולפת" },
      body: {
        en: `<p>Environment variables are a reasonable way to <em>deliver</em> a secret to a running process, but a terrible place to <em>store</em> one. The common leaks:</p>
<ul>
<li><strong>Git history</strong>: a <code>.env</code> file that was committed once and "deleted" in the next commit is still in every clone, fork and CI cache, forever.</li>
<li><strong>Docker image layers</strong>: <code>ENV AWS_SECRET_ACCESS_KEY=...</code> or a <code>COPY .env</code> stays in its layer. Anyone who runs <code>docker history</code> or unpacks the tarball can read it, even if a later layer removes the file.</li>
<li><strong>CI logs</strong>: <code>set -x</code>, a debug print, or a tool that echoes its own config. Masking catches only exact matches, so a base64 or URL-encoded copy slips through.</li>
<li><strong>Process inspection</strong>: <code>/proc/&lt;pid&gt;/environ</code>, <code>kubectl describe pod</code> when the env value is written literally, and crash dumps or error trackers (such as Sentry) that capture the whole environment.</li>
</ul>
<p>How fast does it matter? Bots scan public GitHub and find a new key within <strong>seconds to minutes</strong> of the push. If a credential has touched a public place, assume it's already in somebody's database.</p>
<blockquote>💡 Real world: moving the password into a Kubernetes <code>Secret</code> isn't enough by itself. The object is only base64-encoded, not encrypted. Turn on encryption at rest for etcd (with a KMS provider) and restrict <code>get/list secrets</code> in RBAC. Permission to <code>list</code> secrets in a namespace is really permission to read all of them.</blockquote>
<p>So we want one place that keeps the secret, checks who is asking, and writes down every access. Let's look at the best-known one.</p>`,
        he: `<p>משתני סביבה הם דרך סבירה <em>להעביר</em> secret לתהליך שרץ, אבל מקום גרוע <em>לאחסן</em> אותו. הדליפות הנפוצות:</p>
<ul>
<li><strong>היסטוריית Git</strong>: קובץ <code>.env</code> שנכנס פעם אחת ב-commit ו"נמחק" ב-commit הבא עדיין נמצא בכל clone, בכל fork ובכל cache של CI, לנצח.</li>
<li><strong>Layers של Docker image</strong>: <code>ENV AWS_SECRET_ACCESS_KEY=...</code> או <code>COPY .env</code> נשארים ב-layer שלהם. כל מי שמריץ <code>docker history</code> או פותח את ה-tarball יכול לקרוא אותם, גם אם layer מאוחר יותר מוחק את הקובץ.</li>
<li><strong>לוגים של CI</strong>: <code>set -x</code>, הדפסת debug, או כלי שמדפיס את ה-config של עצמו. Masking תופס רק התאמה מדויקת, ולכן עותק ב-base64 או ב-URL encoding עובר.</li>
<li><strong>הצצה לתהליך</strong>: <code>/proc/&lt;pid&gt;/environ</code>, <code>kubectl describe pod</code> כשערך ה-env כתוב במפורש, ו-crash dumps או error trackers (כמו Sentry) ששומרים את כל הסביבה.</li>
</ul>
<p>כמה מהר זה קורה? בוטים סורקים את GitHub הציבורי ומוצאים מפתח חדש תוך <strong>שניות עד דקות</strong> מה-push. אם credential נגע במקום ציבורי, תניח שהוא כבר בדאטהבייס של מישהו.</p>
<blockquote>💡 מהשטח: להעביר את הסיסמה ל-<code>Secret</code> של Kubernetes זה לא מספיק בפני עצמו. האובייקט רק מקודד ב-base64, לא מוצפן. הפעל encryption at rest ל-etcd (עם KMS provider) והגבל <code>get/list secrets</code> ב-RBAC. הרשאת <code>list</code> על secrets ב-namespace היא בעצם הרשאה לקרוא את כולם.</blockquote>
<p>אז אנחנו רוצים מקום אחד ששומר את ה-secret, בודק מי מבקש ורושם כל גישה. נסתכל על המוכר ביותר.</p>`
      }
    },
    {
      h: { en: "Vault: a password that lives for one hour", he: "Vault: סיסמה שחיה שעה אחת" },
      body: {
        en: `<p>HashiCorp Vault can simply store the password you already have. That's the <strong>KV v2</strong> engine, which keeps versions of every value. Compare the path in the commands with the path in the policy:</p>
<pre>vault kv put secret/orders/stripe api_key=sk_live_...
vault kv get -version=3 secret/orders/stripe
vault kv rollback -version=2 secret/orders/stripe

# policy: orders.hcl
path "secret/data/orders/*" { capabilities = ["read"] }
path "database/creds/orders-app" { capabilities = ["read"] }</pre>
<p>The policy says <code>secret/data/orders/*</code>, with a <code>data/</code> segment that you never type in the CLI. Forgetting it is a classic reason for "permission denied" on a policy that looks right.</p>
<p>But a stored password is still shared by everybody. The real power of Vault is <strong>dynamic secrets</strong>: it creates a unique DB user when somebody asks, and drops the user when its time is up. We tell Vault how to connect to Postgres and which SQL creates a user, and then ask for credentials:</p>
<pre>vault secrets enable database
vault write database/config/orders \\
  plugin_name=postgresql-database-plugin \\
  connection_url="postgresql://{{username}}:{{password}}@orders-db:5432/orders" \\
  allowed_roles=orders-app username=vault password=...
vault write database/roles/orders-app db_name=orders \\
  creation_statements="CREATE ROLE \\"{{name}}\\" LOGIN PASSWORD '{{password}}' VALID UNTIL '{{expiration}}'; GRANT SELECT, INSERT, UPDATE ON ALL TABLES IN SCHEMA public TO \\"{{name}}\\";" \\
  default_ttl=1h max_ttl=24h

$ vault read database/creds/orders-app
Key                Value
lease_id           database/creds/orders-app/2fQx9...
lease_duration     1h
lease_renewable    true
password           A1a-8nWq...
username           v-kubernet-orders-a-x7Tq2</pre>
<p>The username in the output was invented for this request, and it's valid for one hour. Every dynamic secret comes with such a <strong>lease</strong>. The app (or Vault Agent) renews it, but only up to <code>max_ttl</code>, and then it must fetch a new one. During an incident, <code>vault lease revoke -prefix database/creds/orders-app</code> kills every credential issued for that role in one command.</p>
<p>But how does Vault know who is asking? If the app needs a password to get a password, we've gained nothing. <strong>Auth methods</strong> solve this by turning an identity the workload already has into a Vault token: <code>kubernetes</code> (a ServiceAccount JWT), <code>aws</code> (a signed IAM request), <code>jwt/oidc</code> (CI runners, and SSO for humans) and <code>approle</code> (legacy machines). Kubernetes auth looks like this:</p>
<pre>vault auth enable kubernetes
vault write auth/kubernetes/config kubernetes_host=https://kubernetes.default.svc:443
vault write auth/kubernetes/role/orders \\
  bound_service_account_names=orders \\
  bound_service_account_namespaces=prod \\
  token_policies=orders token_ttl=1h</pre>
<p>Now only Pods that run as the ServiceAccount <code>orders</code> in the namespace <code>prod</code> can log in, and they get exactly the <code>orders</code> policy.</p>
<p>One operational detail: Vault starts <strong>sealed</strong>. Its storage is encrypted with a root key that it doesn't keep in plain text. By default <code>vault operator init</code> splits the unseal key into <strong>5 Shamir shares with a threshold of 3</strong>, so every restart needs 3 humans. In production, use <strong>auto-unseal</strong> (<code>seal "awskms"</code>, Azure Key Vault, GCP Cloud KMS or an HSM), so that Pods can restart at 3 AM without gathering people. You then get recovery keys instead of unseal keys.</p>
<p>Vault is powerful, and it's also one more system to run. If you live in one cloud, there's a simpler option.</p>`,
        he: `<p>HashiCorp Vault יכול פשוט לשמור את הסיסמה שכבר יש לך. זה ה-engine שנקרא <strong>KV v2</strong>, והוא שומר גרסאות של כל ערך. השווה בין הנתיב שבפקודות לנתיב שב-policy:</p>
<pre>vault kv put secret/orders/stripe api_key=sk_live_...
vault kv get -version=3 secret/orders/stripe
vault kv rollback -version=2 secret/orders/stripe

# policy: orders.hcl
path "secret/data/orders/*" { capabilities = ["read"] }
path "database/creds/orders-app" { capabilities = ["read"] }</pre>
<p>ב-policy כתוב <code>secret/data/orders/*</code>, עם סגמנט <code>data/</code> שלא מקלידים אף פעם ב-CLI. לשכוח אותו זאת סיבה קלאסית ל-"permission denied" על policy שנראה תקין.</p>
<p>אבל סיסמה ששמורה ב-store היא עדיין משותפת לכולם. הכוח האמיתי של Vault הוא <strong>dynamic secrets</strong>: הוא יוצר DB user ייחודי כשמישהו מבקש, ומוחק אותו כשהזמן שלו נגמר. אומרים ל-Vault איך להתחבר ל-Postgres ואיזה SQL יוצר user, ואז מבקשים credentials:</p>
<pre>vault secrets enable database
vault write database/config/orders \\
  plugin_name=postgresql-database-plugin \\
  connection_url="postgresql://{{username}}:{{password}}@orders-db:5432/orders" \\
  allowed_roles=orders-app username=vault password=...
vault write database/roles/orders-app db_name=orders \\
  creation_statements="CREATE ROLE \\"{{name}}\\" LOGIN PASSWORD '{{password}}' VALID UNTIL '{{expiration}}'; GRANT SELECT, INSERT, UPDATE ON ALL TABLES IN SCHEMA public TO \\"{{name}}\\";" \\
  default_ttl=1h max_ttl=24h

$ vault read database/creds/orders-app
Key                Value
lease_id           database/creds/orders-app/2fQx9...
lease_duration     1h
lease_renewable    true
password           A1a-8nWq...
username           v-kubernet-orders-a-x7Tq2</pre>
<p>שם המשתמש שבפלט הומצא בשביל הבקשה הזאת, והוא תקף לשעה. כל dynamic secret מגיע עם <strong>lease</strong> כזה. האפליקציה (או Vault Agent) מחדשת אותו, אבל רק עד <code>max_ttl</code>, ואחר כך היא חייבת להביא חדש. בזמן incident, הפקודה <code>vault lease revoke -prefix database/creds/orders-app</code> מבטלת בבת אחת כל credential שהונפק ל-role הזה.</p>
<p>אבל איך Vault יודע מי מבקש? אם האפליקציה צריכה סיסמה כדי לקבל סיסמה, לא הרווחנו כלום. את זה פותרות ה-<strong>auth methods</strong>, שהופכות identity שכבר יש ל-workload ל-token של Vault: <code>kubernetes</code> (JWT של ServiceAccount), <code>aws</code> (בקשה חתומה של IAM), <code>jwt/oidc</code> (CI runners, ו-SSO לבני אדם) ו-<code>approle</code> (מכונות legacy). כך נראית השיטה של Kubernetes:</p>
<pre>vault auth enable kubernetes
vault write auth/kubernetes/config kubernetes_host=https://kubernetes.default.svc:443
vault write auth/kubernetes/role/orders \\
  bound_service_account_names=orders \\
  bound_service_account_namespaces=prod \\
  token_policies=orders token_ttl=1h</pre>
<p>עכשיו רק Pods שרצים עם ה-ServiceAccount בשם <code>orders</code> ב-namespace <code>prod</code> יכולים להתחבר, והם מקבלים בדיוק את ה-policy <code>orders</code>.</p>
<p>פרט תפעולי אחד: Vault עולה במצב <strong>sealed</strong>. ה-storage שלו מוצפן עם root key שהוא לא מחזיק בטקסט גלוי. כברירת מחדל, <code>vault operator init</code> מפצל את ה-unseal key ל-<strong>5 חלקי Shamir עם סף של 3</strong>, ולכן כל restart דורש 3 בני אדם. בפרודקשן השתמש ב-<strong>auto-unseal</strong> (<code>seal "awskms"</code>, Azure Key Vault, GCP Cloud KMS או HSM), כדי ש-Pods יוכלו לעלות מחדש ב-3 בלילה בלי לאסוף אנשים. אז מקבלים recovery keys במקום unseal keys.</p>
<p>Vault חזק מאוד, והוא גם עוד מערכת שצריך לתפעל. אם אתה חי בענן אחד, יש אפשרות פשוטה יותר.</p>`
      }
    },
    {
      h: { en: "The store your cloud already has", he: "ה-store שכבר יש בענן שלך" },
      body: {
        en: `<p>Every cloud has a managed store. You don't run it or unseal it, and access goes through the IAM you already have. They differ mainly in the rotation row:</p>
<table>
<tr><th></th><th>AWS Secrets Manager</th><th>AWS SSM Parameter Store</th><th>Azure Key Vault</th><th>GCP Secret Manager</th></tr>
<tr><td>Price</td><td>$0.40/secret/month + $0.05 per 10K calls</td><td>Standard: free (10K params, 4 KB). Advanced: $0.05/param/month, 8 KB</td><td>Per 10K operations; Premium tier for HSM-backed keys</td><td>~$0.06 per active version/month + $0.03 per 10K accesses</td></tr>
<tr><td>Rotation</td><td>Built-in, Lambda-based, managed for RDS/Aurora/Redshift</td><td>None built-in</td><td>Rotation policies for keys; secrets via Event Grid "near expiry" events</td><td>Rotation <em>schedule</em> sends Pub/Sub notifications; you write the rotator</td></tr>
<tr><td>Notable</td><td>Cross-account resource policies, multi-region replicas, staging labels</td><td>Hierarchical paths, SecureString via KMS, great for non-secret config</td><td>Secrets + keys + certificates; soft-delete (7-90 days) and purge protection</td><td>Versions, IAM per secret, automatic or user-managed replication</td></tr>
</table>
<p>On AWS you have to choose between two. Take <strong>Secrets Manager</strong> for anything that needs rotation or sharing between accounts, such as DB passwords and third-party API keys. Take <strong>Parameter Store</strong> for config and low-value secrets, because $0.40 × 3,000 parameters adds up.</p>
<p>Reading the same password looks almost identical in AWS, Azure and GCP:</p>
<pre>aws secretsmanager get-secret-value --secret-id prod/orders/db \\
  --query SecretString --output text
az keyvault secret show --vault-name kv-prod-weu --name orders-db --query value -o tsv
gcloud secrets versions access latest --secret=orders-db</pre>
<p>None of these commands contains a password. The caller is identified by its cloud identity, and each read can be found later in the audit log.</p>
<blockquote>⚠️ Production tip: once you enable purge protection in Azure Key Vault, you can't turn it off, and that's good. Without it, a compromised admin can delete <em>and purge</em> your vault, and every app that depends on it goes down with it.</blockquote>
<p>Our orders service, though, runs as a Pod, and it expects a Kubernetes Secret or a file.</p>`,
        he: `<p>לכל ענן יש store מנוהל. אתה לא מתפעל אותו ולא עושה לו unseal, והגישה עוברת דרך ה-IAM שכבר יש לך. ההבדל העיקרי ביניהם הוא בשורה של ה-rotation:</p>
<table>
<tr><th></th><th>AWS Secrets Manager</th><th>AWS SSM Parameter Store</th><th>Azure Key Vault</th><th>GCP Secret Manager</th></tr>
<tr><td>מחיר</td><td>$0.40 ל-secret לחודש + $0.05 ל-10K קריאות</td><td>Standard: חינם (10K פרמטרים, 4 KB). Advanced: $0.05 לפרמטר לחודש, 8 KB</td><td>לפי 10K פעולות; Premium למפתחות מגובי HSM</td><td>בערך $0.06 לגרסה פעילה לחודש + $0.03 ל-10K גישות</td></tr>
<tr><td>Rotation</td><td>מובנה, מבוסס Lambda, מנוהל ל-RDS/Aurora/Redshift</td><td>אין מובנה</td><td>Rotation policies למפתחות; ל-secrets דרך אירועי Event Grid של "near expiry"</td><td><em>Schedule</em> של rotation שולח הודעות Pub/Sub; את ה-rotator אתה כותב</td></tr>
<tr><td>בולט</td><td>Resource policies בין accounts, replicas במספר regions, staging labels</td><td>נתיבים היררכיים, SecureString דרך KMS, מעולה ל-config שאינו סודי</td><td>Secrets + keys + certificates; soft-delete (7-90 יום) ו-purge protection</td><td>גרסאות, IAM לכל secret, replication אוטומטי או ידני</td></tr>
</table>
<p>ב-AWS צריך לבחור בין שניים. קח את <strong>Secrets Manager</strong> לכל מה שצריך rotation או שיתוף בין accounts, כמו סיסמאות DB ו-API keys של צד שלישי. קח את <strong>Parameter Store</strong> ל-config ולסודות פחות קריטיים, כי $0.40 כפול 3,000 פרמטרים מצטבר.</p>
<p>הקריאה של אותה סיסמה נראית כמעט זהה ב-AWS, ב-Azure וב-GCP:</p>
<pre>aws secretsmanager get-secret-value --secret-id prod/orders/db \\
  --query SecretString --output text
az keyvault secret show --vault-name kv-prod-weu --name orders-db --query value -o tsv
gcloud secrets versions access latest --secret=orders-db</pre>
<p>באף אחת מהפקודות אין סיסמה. מי שקורא מזוהה לפי ה-identity שלו בענן, ואפשר למצוא כל קריאה אחר כך ב-audit log.</p>
<blockquote>⚠️ טיפ לפרודקשן: אחרי שהפעלת purge protection ב-Azure Key Vault אי אפשר לכבות אותו, וזה טוב. בלעדיו, admin שנפרץ יכול למחוק את ה-vault שלך <em>וגם לעשות לו purge</em>, וכל אפליקציה שתלויה בו נופלת איתו.</blockquote>
<p>אבל שירות ה-orders שלנו רץ כ-Pod, והוא מצפה ל-Secret של Kubernetes או לקובץ.</p>`
      }
    },
    {
      h: { en: "Getting the secret into a Pod", he: "להביא את ה-secret לתוך Pod" },
      body: {
        en: `<p>There are two common ways. The first is the <strong>External Secrets Operator (ESO)</strong>. It reads from the external store and writes a normal Kubernetes <code>Secret</code>, and it refreshes that Secret on an interval. The app needs no code change. One object says where the store is, and the other which secret to copy:</p>
<pre>apiVersion: external-secrets.io/v1
kind: ClusterSecretStore
metadata:
  name: aws-sm
spec:
  provider:
    aws:
      service: SecretsManager
      region: eu-central-1
      auth:
        jwt:
          serviceAccountRef: { name: external-secrets, namespace: external-secrets }
---
apiVersion: external-secrets.io/v1
kind: ExternalSecret
metadata:
  name: orders-db
  namespace: prod
spec:
  refreshInterval: 1h
  secretStoreRef: { kind: ClusterSecretStore, name: aws-sm }
  target:
    name: orders-db          # the k8s Secret ESO creates
  data:
    - secretKey: password
      remoteRef: { key: prod/orders/db, property: password }</pre>
<p>ESO now keeps a Secret called <code>orders-db</code> up to date every hour. The YAML holds no secret value, so it can safely live in git.</p>
<p>The second way is the <strong>Secrets Store CSI driver</strong>. It mounts the secrets as files directly from the store when the Pod starts, using provider plugins for AWS, Azure, GCP and Vault:</p>
<pre>apiVersion: secrets-store.csi.x-k8s.io/v1
kind: SecretProviderClass
metadata:
  name: orders-db
spec:
  provider: aws
  parameters:
    objects: |
      - objectName: "prod/orders/db"
        objectType: "secretsmanager"</pre>
<p>By default nothing is copied to etcd. You can ask the driver to sync the value into a Kubernetes Secret as well, if the app must have env vars.</p>
<p>So which one? ESO is simpler and works well with GitOps, but the value ends up in etcd. CSI keeps it out of etcd, but the Pod doesn't start if the store is unreachable, and after a rotation the app has to read the file again. There is also a third option, the <strong>Vault Agent injector</strong>: a sidecar that renders templates and renews leases.</p>
<blockquote>⚠️ Production tip: a process reads its env vars once, when it starts. If you rotate a secret that is consumed as an env var, nothing changes until the Pod restarts. Use a mounted file and reload it when it changes, or pair ESO with Reloader (by stakater), which rolls the Deployment for you.</blockquote>
<p>So how do we change the password without breaking the service?</p>`,
        he: `<p>יש שתי דרכים נפוצות. הראשונה היא <strong>External Secrets Operator (ESO)</strong>. הוא קורא מה-store החיצוני, כותב <code>Secret</code> רגיל של Kubernetes ומרענן אותו כל פרק זמן קבוע. האפליקציה משתמשת בו כ-env var או כ-volume, בלי שינוי בקוד. אובייקט אחד אומר איפה ה-store, והשני איזה secret להעתיק:</p>
<pre>apiVersion: external-secrets.io/v1
kind: ClusterSecretStore
metadata:
  name: aws-sm
spec:
  provider:
    aws:
      service: SecretsManager
      region: eu-central-1
      auth:
        jwt:
          serviceAccountRef: { name: external-secrets, namespace: external-secrets }
---
apiVersion: external-secrets.io/v1
kind: ExternalSecret
metadata:
  name: orders-db
  namespace: prod
spec:
  refreshInterval: 1h
  secretStoreRef: { kind: ClusterSecretStore, name: aws-sm }
  target:
    name: orders-db          # the k8s Secret ESO creates
  data:
    - secretKey: password
      remoteRef: { key: prod/orders/db, property: password }</pre>
<p>מכאן והלאה ESO מעדכן כל שעה Secret בשם <code>orders-db</code>. ב-YAML אין שום ערך סודי, ולכן אפשר לשמור אותו ב-git בלי חשש.</p>
<p>הדרך השנייה היא <strong>Secrets Store CSI driver</strong>. הוא מעלה את ה-secrets כקבצים ישירות מה-store כשה-Pod עולה, בעזרת provider plugins ל-AWS, Azure, GCP ו-Vault:</p>
<pre>apiVersion: secrets-store.csi.x-k8s.io/v1
kind: SecretProviderClass
metadata:
  name: orders-db
spec:
  provider: aws
  parameters:
    objects: |
      - objectName: "prod/orders/db"
        objectType: "secretsmanager"</pre>
<p>כברירת מחדל שום דבר לא מועתק ל-etcd. אם האפליקציה חייבת env vars, אפשר לבקש מה-driver לסנכרן את הערך גם ל-Secret של Kubernetes.</p>
<p>אז במה לבחור? ESO פשוט יותר ומשתלב היטב ב-GitOps, אבל הערך נוחת ב-etcd. CSI משאיר אותו מחוץ ל-etcd, אבל ה-Pod לא עולה כשה-store לא זמין, ואחרי rotation האפליקציה צריכה לקרוא את הקובץ מחדש. יש גם אפשרות שלישית, <strong>Vault Agent injector</strong>: sidecar שמרנדר templates ומחדש leases.</p>
<blockquote>⚠️ טיפ לפרודקשן: תהליך קורא את ה-env vars שלו פעם אחת, כשהוא עולה. אם עשית rotation ל-secret שנצרך כ-env var, שום דבר לא משתנה עד שה-Pod עולה מחדש. השתמש בקובץ mounted וטען אותו מחדש כשהוא משתנה, או חבר ל-ESO את Reloader (של stakater), שעושה rollout ל-Deployment בשבילך.</blockquote>
<p>אז איך מחליפים את הסיסמה בלי לשבור את השירות?</p>`
      }
    },
    {
      h: { en: "Changing it safely, and what to do when it leaks anyway", he: "להחליף אותה בבטחה, ומה עושים כשהיא דולפת בכל זאת" },
      body: {
        en: `<p>The trick is called the <strong>dual-credential pattern</strong>. There must never be a moment when only one credential exists and somebody holds the wrong one. So the old and the new overlap for a while:</p>
<ol>
<li>Create credential B while A is still valid. In a DB that's a second user, or <code>ALTER ROLE ... PASSWORD</code> on an alternate user; for an API it's a second key.</li>
<li>Publish B to the store. Consumers pick it up during the next refresh interval.</li>
<li>Verify that B is really in use: look at DB connections by user, or at the last-used time of the API key.</li>
<li>Revoke A. In the next rotation they swap roles.</li>
</ol>
<p>AWS Secrets Manager has this pattern built in. The staging labels move <code>AWSPENDING</code> → <code>AWSCURRENT</code> → <code>AWSPREVIOUS</code>, and for databases there is an "alternating users" rotation strategy.</p>
<p>It's even better to catch a leak before it happens. Run <strong>secret scanning</strong> in pre-commit and CI, and let GitHub block the push. The last lines are what a developer sees when the push is blocked:</p>
<pre># pre-commit / CI: scan the working tree and full history
gitleaks git -v --redact .
gitleaks dir ./build-output

# GitHub: secret scanning + push protection blocks the push
remote: error: GH013: Repository rule violations found
remote: - Push cannot contain secrets
remote:   —— Amazon AWS Access Key ID ——</pre>
<p>There is a third layer on the provider's side. Through GitHub's partner program, companies such as AWS, Slack and Stripe are told about leaked keys. AWS then attaches a policy called <code>AWSCompromisedKeyQuarantine</code> to the key and opens a support case.</p>
<p>And if a key leaks anyway? <strong>Work in this order:</strong></p>
<ol>
<li><strong>Revoke or rotate</strong> the credential first (deactivate the AWS key, regenerate the token). Minutes matter.</li>
<li><strong>Investigate</strong> what it was used for: CloudTrail by <code>AccessKeyId</code>, DB audit logs, the provider's dashboards. Look for persistence, meaning new users, keys, roles or Lambdas.</li>
<li><strong>Fix the source</strong>: move to workload identity or to the store, and repair the pipeline that leaked it.</li>
<li><strong>Clean the history</strong> (<code>git filter-repo</code>, rebuild the images). This is only hygiene; it never un-leaks anything.</li>
</ol>
<blockquote>💡 Real world: in 2022 attackers got into Uber's internal systems through a contractor's account, and then found hard-coded admin credentials in a PowerShell script on a network share. One store plus scanning would have broken that chain at two points.</blockquote>
<p>Now go back to the password that nobody dared to change. It moves into one store, the Pod gets it through its own identity, and changing it means adding B before removing A. Better still, a dynamic credential replaces it, and there is nothing left to remember. To see the same idea without any secrets at all, continue to <a href="#/lesson/staff-zero-trust-secrets">workload identity and zero trust</a>, or read <a href="#/lesson/cloud-iam-security">Cloud IAM and security</a> for the permissions behind it.</p>`,
        he: `<p>לטריק קוראים <strong>dual-credential</strong>. אסור שיהיה רגע שבו קיים רק credential אחד ומישהו מחזיק בלא נכון. לכן הישן והחדש חיים במקביל לזמן מה:</p>
<ol>
<li>יוצרים credential B כש-A עדיין תקף. בדאטהבייס זה user שני, או <code>ALTER ROLE ... PASSWORD</code> על user חלופי; ב-API זה מפתח שני.</li>
<li>מפרסמים את B ב-store. הצרכנים מקבלים אותו במהלך ה-refresh interval הבא.</li>
<li>מוודאים ש-B באמת בשימוש: מסתכלים על החיבורים ל-DB לפי user, או על זמן השימוש האחרון ב-API key.</li>
<li>מבטלים את A. ב-rotation הבא הם מחליפים תפקידים.</li>
</ol>
<p>ב-AWS Secrets Manager התבנית הזאת מובנית. ה-staging labels עוברים <code>AWSPENDING</code> ← <code>AWSCURRENT</code> ← <code>AWSPREVIOUS</code>, ולדאטהבייסים יש אסטרטגיית rotation בשם "alternating users".</p>
<p>עדיף עוד יותר לתפוס דליפה לפני שהיא קורית. הרץ <strong>secret scanning</strong> ב-pre-commit וב-CI, ותן ל-GitHub לחסום את ה-push. השורות האחרונות הן מה שמפתח רואה כשה-push נחסם:</p>
<pre># pre-commit / CI: scan the working tree and full history
gitleaks git -v --redact .
gitleaks dir ./build-output

# GitHub: secret scanning + push protection blocks the push
remote: error: GH013: Repository rule violations found
remote: - Push cannot contain secrets
remote:   —— Amazon AWS Access Key ID ——</pre>
<p>שכבה שלישית נמצאת בצד הספק. דרך תוכנית השותפים של GitHub, חברות כמו AWS, Slack ו-Stripe מקבלות הודעה על מפתחות שדלפו. AWS מצמיד אז למפתח policy בשם <code>AWSCompromisedKeyQuarantine</code> ופותח support case.</p>
<p>ואם מפתח דלף בכל זאת? <strong>עובדים בסדר הזה:</strong></p>
<ol>
<li>קודם כל <strong>Revoke או rotate</strong> ל-credential (deactivate ל-AWS key, יצירת token חדש). כל דקה חשובה.</li>
<li><strong>חוקרים</strong> במה השתמשו בו: CloudTrail לפי <code>AccessKeyId</code>, audit logs של ה-DB, הדשבורדים של הספק. מחפשים persistence, כלומר users, keys, roles או Lambdas חדשים.</li>
<li><strong>מתקנים את המקור</strong>: עוברים ל-workload identity או ל-store, ומתקנים את ה-pipeline שהדליף.</li>
<li><strong>מנקים את ההיסטוריה</strong> (<code>git filter-repo</code>, בנייה מחדש של images). זאת היגיינה בלבד; היא אף פעם לא מבטלת דליפה.</li>
</ol>
<blockquote>💡 מהשטח: ב-2022 תוקפים נכנסו למערכות הפנימיות של Uber דרך חשבון של קבלן, ואז מצאו credentials של admin כתובים בתוך סקריפט PowerShell על network share. store אחד וסריקה היו שוברים את השרשרת הזאת בשתי נקודות.</blockquote>
<p>עכשיו חזור לסיסמה שאף אחד לא העז להחליף. היא עוברת ל-store אחד, ה-Pod מקבל אותה לפי ה-identity שלו, ולהחליף אותה פירושו להוסיף את B לפני שמסירים את A. עדיף עוד יותר שיחליף אותה credential דינמי, ואז לא נשאר מה לזכור. כדי לראות את אותו רעיון בלי secrets בכלל, המשך אל <a href="#/lesson/staff-zero-trust-secrets">workload identity ו-zero trust</a>, או קרא על ההרשאות שמאחוריו בשיעור <a href="#/lesson/cloud-iam-security">אבטחה ו-IAM בענן</a>.</p>`
      }
    }
  ],
  diagram: "Pod (ServiceAccount JWT)\n   |  login: auth/kubernetes/role/orders\n   v\nVault ---- verifies JWT via TokenReview ----> kube-apiserver\n   |  token (policy: orders, ttl 1h)\n   v\nread database/creds/orders-app\n   |  CREATE ROLE v-...-x7Tq2 VALID UNTIL +1h\n   v\nPostgres  <---- app connects with dynamic user\n   (lease expires -> Vault DROPs the role)",
  handsOn: [
    { cmd: "vault server -dev & export VAULT_ADDR=http://127.0.0.1:8200; vault kv put secret/demo pw=s3cr3t; vault kv get -format=json secret/demo", what: { en: "Run a throwaway dev Vault (in-memory, auto-unsealed) and write/read a KV v2 secret with versions.", he: "להריץ Vault זמני במצב dev (בזיכרון, unsealed אוטומטית) ולכתוב/לקרוא secret ב-KV v2 עם גרסאות." } },
    { cmd: "docker history --no-trunc myorg/api:1.4 | grep -iE 'key|secret|token|password'", what: { en: "Check whether a secret was baked into any image layer via ENV or ARG.", he: "לבדוק אם secret נאפה לתוך layer כלשהו של ה-image דרך ENV או ARG." } },
    { cmd: "gitleaks git -v --redact .", what: { en: "Scan the full git history of the current repo for secrets (values redacted in output).", he: "לסרוק את כל היסטוריית ה-git של הריפו הנוכחי ל-secrets (הערכים מוסתרים בפלט)." } },
    { cmd: "aws secretsmanager describe-secret --secret-id prod/orders/db --query '{Rotation:RotationEnabled,Last:LastRotatedDate,Versions:VersionIdsToStages}'", what: { en: "See whether rotation is on and which version carries AWSCURRENT / AWSPREVIOUS.", he: "לראות אם rotation פעיל ואיזו גרסה מחזיקה AWSCURRENT / AWSPREVIOUS." } },
    { cmd: "kubectl get externalsecrets -A -o wide", what: { en: "List ESO ExternalSecrets with their sync status (SecretSynced / SecretSyncedError).", he: "להציג את ה-ExternalSecrets של ESO עם סטטוס הסנכרון (SecretSynced / SecretSyncedError)." } }
  ],
  mnemonic: {
    en: "STORE, SHORT, SWAP, SCAN: one Store, Short-lived creds, Swap with overlap, Scan every push. Leaked? Revoke first, git-clean last.",
    he: "STORE, SHORT, SWAP, SCAN: store אחד, credentials קצרי-חיים, החלפה עם חפיפה, סריקה בכל push. דלף? קודם revoke, ניקוי git בסוף."
  },
  pitfalls: [
    { en: "Rewriting git history and calling the incident closed. The key was scraped in seconds; only revocation helps.", he: "לשכתב את היסטוריית ה-git ולסגור את האירוע. המפתח נאסף תוך שניות; רק revoke עוזר." },
    { en: "Single-credential rotation: changing the DB password in place breaks every pod still holding the old one until they restart.", he: "Rotation עם credential יחיד: שינוי סיסמת ה-DB במקום שובר כל pod שעדיין מחזיק את הישנה עד שהוא עולה מחדש." },
    { en: "Running Vault with manual Shamir unseal in Kubernetes: a node drain at night leaves Vault sealed and every dependent app failing to authenticate.", he: "להריץ Vault עם unseal ידני של Shamir ב-Kubernetes: drain של node בלילה משאיר את Vault ב-sealed וכל אפליקציה שתלויה בו נכשלת ב-authentication." },
    { en: "The 'secret zero' problem solved with another static secret (a Vault token in an env var). Use platform identity (k8s SA, IAM role, OIDC) to authenticate to the store.", he: "לפתור את בעיית ה-'secret zero' עם עוד secret סטטי (Vault token ב-env var). משתמשים ב-identity של הפלטפורמה (k8s SA, IAM role, OIDC) כדי להזדהות מול ה-store." }
  ],
  interview: [
    {
      q: { en: "Why are dynamic database credentials better than a rotated static password?", he: "למה credentials דינמיים לדאטהבייס עדיפים על סיסמה סטטית עם rotation?" },
      a: { en: "Each instance gets a unique user with a TTL, so a leak is time-boxed and attributable (DB logs show which pod), revocation is per-lease or per-role in one command, and there's no shared password that every replica and engineer knows. Cost: the DB must handle user churn, and the app must renew leases or reconnect.", he: "כל instance מקבל user ייחודי עם TTL, כך שדליפה מוגבלת בזמן וניתנת לייחוס (הלוגים של ה-DB מראים איזה pod), ה-revoke הוא לפי lease או לפי role בפקודה אחת, ואין סיסמה משותפת שכל replica וכל מהנדס מכירים. המחיר: ה-DB צריך לעמוד בתחלופת users, והאפליקציה צריכה לחדש leases או להתחבר מחדש." }
    },
    {
      q: { en: "ESO or Secrets Store CSI driver — how do you choose?", he: "ESO או Secrets Store CSI driver — איך בוחרים?" },
      a: { en: "ESO when apps expect env vars or k8s Secrets and you want GitOps-friendly manifests; accept the value in etcd (encrypted at rest). CSI when policy says secrets must not land in etcd, or you want the pod start to depend on fresh values; accept that pods won't start if the store is down and that apps must re-read files.", he: "ESO כשהאפליקציות מצפות ל-env vars או ל-Secrets של k8s ורוצים manifests ידידותיים ל-GitOps; מקבלים שהערך יושב ב-etcd (מוצפן at rest). CSI כשה-policy אומר ש-secrets אסור שינחתו ב-etcd, או כשרוצים שעליית ה-pod תלויה בערכים טריים; מקבלים ש-pods לא יעלו אם ה-store נפל ושהאפליקציות צריכות לקרוא קבצים מחדש." }
    }
  ],
  quiz: [
    {
      q: { en: "A developer committed an AWS key to a public repo 10 minutes ago and removed it in the next commit. What's the FIRST action?", he: "מפתח עשה commit ל-AWS key בריפו ציבורי לפני 10 דקות והסיר אותו ב-commit הבא. מה הפעולה הראשונה?" },
      options: [
        { en: "Rewrite history with git filter-repo and force-push", he: "לשכתב היסטוריה עם git filter-repo ולעשות force-push" },
        { en: "Deactivate the access key, then investigate CloudTrail for its usage", he: "לבטל (deactivate) את ה-access key, ואז לחקור ב-CloudTrail במה השתמשו בו" },
        { en: "Make the repository private", he: "להפוך את הריפו לפרטי" },
        { en: "Nothing — it was removed in the next commit", he: "כלום — הוא הוסר ב-commit הבא" }
      ],
      answer: 1,
      explain: { en: "Bots scrape public pushes within seconds. Only revoking the credential stops abuse; history cleanup is hygiene that comes last.", he: "בוטים סורקים pushes ציבוריים תוך שניות. רק ביטול ה-credential עוצר שימוש לרעה; ניקוי ההיסטוריה הוא היגיינה שבאה בסוף." }
    },
    {
      q: { en: "Why do production Vault clusters use auto-unseal?", he: "למה clusters של Vault בפרודקשן משתמשים ב-auto-unseal?" },
      options: [
        { en: "It encrypts secrets twice for extra safety", he: "הוא מצפין את הסודות פעמיים לביטחון נוסף" },
        { en: "It removes the need for policies", he: "הוא מבטל את הצורך ב-policies" },
        { en: "Restarts would otherwise need a quorum of humans entering Shamir key shares", he: "אחרת כל restart ידרוש quorum של בני אדם שמזינים חלקי מפתח של Shamir" },
        { en: "It makes Vault stateless", he: "הוא הופך את Vault ל-stateless" }
      ],
      answer: 2,
      explain: { en: "By default the unseal key is split into 5 shares, threshold 3. Auto-unseal delegates decrypting the root key to a cloud KMS/HSM so pods can restart unattended.", he: "כברירת מחדל ה-unseal key מפוצל ל-5 חלקים עם סף 3. Auto-unseal מעביר את פענוח ה-root key ל-KMS/HSM בענן כך ש-pods יכולים לעלות מחדש בלי התערבות." }
    },
    {
      q: { en: "You rotate a DB password that pods consume as an env var via ESO. What happens to running pods?", he: "עשית rotation לסיסמת DB ש-pods צורכים כ-env var דרך ESO. מה קורה ל-pods שרצים?" },
      options: [
        { en: "They get the new value immediately", he: "הם מקבלים את הערך החדש מיד" },
        { en: "They keep the old value until restarted — and break if the old password is revoked", he: "הם ממשיכים עם הערך הישן עד restart — ונשברים אם הסיסמה הישנה בוטלה" },
        { en: "Kubernetes restarts them automatically", he: "Kubernetes מפעיל אותם מחדש אוטומטית" },
        { en: "ESO patches the process memory", he: "ESO מעדכן את הזיכרון של התהליך" }
      ],
      answer: 1,
      explain: { en: "Env vars are fixed at process start. ESO updates the Secret object, but pods need a restart (e.g. Reloader) or file-based consumption — and dual credentials keep the old one valid meanwhile.", he: "Env vars נקבעים בעליית התהליך. ESO מעדכן את אובייקט ה-Secret, אבל ה-pods צריכים restart (למשל Reloader) או צריכה מקובץ — ו-dual credentials משאירים את הישן תקף בינתיים." }
    },
    {
      q: { en: "Which AWS option fits 3,000 non-sensitive config values with no rotation needs, at the lowest cost?", he: "איזו אופציה ב-AWS מתאימה ל-3,000 ערכי config לא רגישים בלי צורך ב-rotation, בעלות הכי נמוכה?" },
      options: [
        { en: "Secrets Manager", he: "Secrets Manager" },
        { en: "SSM Parameter Store, Standard tier", he: "SSM Parameter Store, שכבת Standard" },
        { en: "KMS custom key store", he: "KMS custom key store" },
        { en: "S3 bucket with public read", he: "S3 bucket עם קריאה ציבורית" }
      ],
      answer: 1,
      explain: { en: "Standard parameters are free (up to 10,000, 4 KB each). Secrets Manager would cost $0.40 × 3,000 = $1,200/month for features you don't need.", he: "פרמטרים ב-Standard הם חינם (עד 10,000, 4 KB כל אחד). Secrets Manager היה עולה $0.40 כפול 3,000 = $1,200 לחודש על פיצ'רים שלא צריך." }
    }
  ],
  related: ["staff-zero-trust-secrets", "cloud-iam-security", "k8s-config", "cloud-cicd", "staff-supply-chain"]
});

window.INFRA.lessons.push({
  id: "cloud-landing-zones",
  track: "cloud",
  order: 21,
  icon: "🏙️",
  level: 3,
  minutes: 18,
  title: { en: "Multi-Account Landing Zones", he: "Landing Zones עם הרבה accounts" },
  tldr: {
    en: "An account (subscription, project) is the strongest isolation boundary the cloud gives you. A landing zone is the pre-built city plan: an org hierarchy with guardrail policies, account vending, central logging and security accounts, a shared network hub, SSO and break-glass — so every new team starts safe by default.",
    he: "Account (subscription, project) הוא גבול הבידוד הכי חזק שהענן נותן. Landing zone הוא תוכנית העיר המוכנה מראש: היררכיית org עם guardrail policies, account vending, accounts מרכזיים ל-logging ואבטחה, network hub משותף, SSO ו-break-glass — כך שכל צוות חדש מתחיל בטוח כברירת מחדל."
  },
  intro: {
    en: `<p>A developer runs a load test in "dev". Ten minutes later production stops scaling, and nobody understands the connection. There is one: both environments live in the same AWS account, and the test used up the account's vCPU quota.</p>
<p>The obvious fix is to split the account. Then the next questions arrive. Who creates the new accounts? How do we make sure nobody turns off the audit logs in one of them? How do people log in to thirty accounts, and what happens on the day the login system itself is down?</p>
<p>A landing zone is the prepared answer to all of these. In this lesson we'll build one piece by piece, mostly on AWS, with the Azure and GCP equivalents next to it. By the end you'll be able to sketch an account structure for your own company and explain what each part protects.</p>`,
    he: `<p>מפתח מריץ load test ב-"dev". עשר דקות אחר כך הפרודקשן מפסיק לעשות scale, ואף אחד לא מבין מה הקשר. יש קשר: שתי הסביבות יושבות באותו AWS account, והבדיקה גמרה את quota ה-vCPU של ה-account.</p>
<p>הפתרון המתבקש הוא לפצל את ה-account. ואז מגיעות השאלות הבאות. מי יוצר את ה-accounts החדשים? איך מוודאים שאף אחד לא מכבה את ה-audit logs באחד מהם? איך אנשים מתחברים לשלושים accounts, ומה קורה ביום שבו מערכת ההתחברות עצמה נופלת?</p>
<p>Landing zone היא התשובה המוכנה מראש לכל אלה. בשיעור הזה נבנה אחת חלק אחרי חלק, בעיקר ב-AWS, עם המקבילות ב-Azure וב-GCP לצידה. בסוף תוכל לשרטט מבנה accounts לחברה שלך ולהסביר על מה כל חלק מגן.</p>`
  },
  analogy: {
    en: "One cloud account for everything is a shared apartment with one key and one electricity bill: someone's experiment floods the kitchen and you can't tell who ran up the bill. A landing zone is a planned neighborhood: every family gets its own house (account), the city sets building codes nobody can override (SCPs/policies), water and roads come from shared infrastructure (network hub), there's a central police station with cameras on every street (log archive + security account), and the fire department holds a master key in a sealed box (break-glass).",
    he: "Account אחד בענן לכל דבר זה דירת שותפים עם מפתח אחד וחשבון חשמל אחד: הניסוי של מישהו מציף את המטבח ואי אפשר לדעת מי העלה את החשבון. Landing zone הוא שכונה מתוכננת: לכל משפחה בית משלה (account), העירייה קובעת תקנות בנייה שאף אחד לא יכול לעקוף (SCPs/policies), מים וכבישים מגיעים מתשתית משותפת (network hub), יש תחנת משטרה מרכזית עם מצלמות בכל רחוב (log archive + security account), ולכבאים יש מפתח מאסטר בקופסה חתומה (break-glass)."
  },
  sections: [
    {
      h: { en: "Why one account is a trap", he: "למה account אחד הוא מלכודת" },
      body: {
        en: `<p>A quota is only one of the things that everyone in an account shares:</p>
<ul>
<li><strong>Blast radius</strong>: IAM is scoped to the account. One CI role with too many permissions, or one leaked admin key, reaches prod, dev and the data lake at once. A separate account is a hard wall, because access between accounts must be granted explicitly on both sides.</li>
<li><strong>Quotas are per account per region</strong>: this is our load test. It can exhaust the vCPU quota, Lambda concurrency (1,000 by default) or an API rate limit, and then prod can't scale.</li>
<li><strong>IAM sprawl and limits</strong>: an account gets 1,000 roles by default (you can raise it to 10,000), 20 managed policies per role, and 6,144 characters per managed policy. With hundreds of teams in one account, the policies fill up with <code>Condition</code> rules on tags that nobody can audit.</li>
<li><strong>Billing</strong>: the account is the cleanest cost boundary. Tags are always incomplete, while the cost of an account is 100% accurate.</li>
<li><strong>Compliance scope</strong>: put the PCI workloads in their own accounts, and only those accounts are in the scope of the audit.</li>
</ul>
<p>The common layout is one account per <strong>workload × environment</strong>, for example <code>payments-prod</code> and <code>payments-staging</code>, plus a few shared platform accounts. Companies with 50 engineers often run 20-40 accounts, and large enterprises run thousands.</p>
<blockquote>💡 Real world: AWS Organizations starts with a default quota of 10 accounts per org. Request an increase on the first day, because you'll reach it quickly.</blockquote>
<p>Forty accounts without rules are forty places to make the same mistake. So before we create more, we need rules that apply to all of them.</p>`,
        he: `<p>Quota היא רק אחד מהדברים שכל מי שבתוך account חולק:</p>
<ul>
<li><strong>Blast radius</strong>: ה-IAM תחום ל-account. CI role אחד עם יותר מדי הרשאות, או admin key אחד שדלף, מגיע ל-prod, ל-dev ול-data lake בבת אחת. Account נפרד הוא קיר אמיתי, כי גישה בין accounts חייבת להינתן במפורש בשני הצדדים.</li>
<li><strong>Quotas הן per account per region</strong>: זה ה-load test שלנו. הוא יכול לגמור את quota ה-vCPU, את ה-concurrency של Lambda (1,000 כברירת מחדל) או rate limit של API, ואז prod לא יכול לעשות scale.</li>
<li><strong>IAM sprawl ומגבלות</strong>: account מקבל 1,000 roles כברירת מחדל (אפשר להעלות ל-10,000), 20 managed policies ל-role ו-6,144 תווים ל-managed policy. כשיש מאות צוותים ב-account אחד, ה-policies מתמלאים בתנאי <code>Condition</code> על tags שאף אחד לא מסוגל לעשות להם audit.</li>
<li><strong>Billing</strong>: account הוא גבול העלות הנקי ביותר. Tags תמיד חסרים, ואילו העלות של account מדויקת ב-100%.</li>
<li><strong>Compliance scope</strong>: שמים את ה-workloads של PCI ב-accounts משלהם, ורק ה-accounts האלה נכנסים ל-scope של ה-audit.</li>
</ul>
<p>המבנה הנפוץ הוא account לכל <strong>workload × environment</strong>, למשל <code>payments-prod</code> ו-<code>payments-staging</code>, ועוד כמה accounts משותפים של הפלטפורמה. חברות עם 50 מהנדסים מריצות לרוב 20-40 accounts, וארגונים גדולים מריצים אלפים.</p>
<blockquote>💡 מהשטח: AWS Organizations מתחיל עם quota ברירת מחדל של 10 accounts ל-org. בקש הגדלה כבר ביום הראשון, כי תגיע אליה מהר.</blockquote>
<p>ארבעים accounts בלי כללים הם ארבעים מקומות לעשות את אותה טעות. לכן, לפני שיוצרים עוד, צריך כללים שחלים על כולם.</p>`
      }
    },
    {
      h: { en: "Rules that nobody can switch off: SCPs on AWS", he: "כללים שאף אחד לא יכול לכבות: SCPs ב-AWS" },
      body: {
        en: `<p>In AWS the accounts are joined in an Organization. The <strong>management account</strong> owns the org and pays the bill, so don't run workloads in it. The other accounts are grouped into <strong>OUs</strong> (organizational units), which can be nested up to 5 levels. Typical ones are <code>Security</code>, <code>Infrastructure</code>, <code>Workloads/Prod</code>, <code>Workloads/NonProd</code>, <code>Sandbox</code> and <code>Suspended</code>.</p>
<p>On an OU you can attach a <strong>Service Control Policy (SCP)</strong>. It's a ceiling on the permissions of every principal in the member accounts, including the root user of the account. An SCP grants nothing, it only caps. It does <em>not</em> apply to the management account or to service-linked roles. Each SCP can have up to 10,240 characters, and up to 10 can be attached to an OU or an account.</p>
<p>Here are two rules that almost every org starts with. The first blocks all regions except two, and the second protects the logs. Try to guess why the first one uses <code>NotAction</code>:</p>
<pre>{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Sid": "DenyOutsideApprovedRegions",
      "Effect": "Deny",
      "NotAction": ["iam:*", "organizations:*", "sts:*", "route53:*",
                    "cloudfront:*", "support:*", "budgets:*", "ce:*"],
      "Resource": "*",
      "Condition": {
        "StringNotEquals": { "aws:RequestedRegion": ["eu-central-1", "il-central-1"] },
        "ArnNotLike": { "aws:PrincipalARN": "arn:aws:iam::*:role/OrgBreakGlass" }
      }
    },
    {
      "Sid": "DenyLeaveOrgAndTamperLogs",
      "Effect": "Deny",
      "Action": ["organizations:LeaveOrganization",
                 "cloudtrail:StopLogging", "cloudtrail:DeleteTrail",
                 "guardduty:DeleteDetector", "config:StopConfigurationRecorder"],
      "Resource": "*"
    }
  ]
}</pre>
<p>The reason is that global services (IAM, STS, Route 53, CloudFront...) are served from endpoints in us-east-1. If you forget the <code>NotAction</code>, the region deny breaks IAM itself. Notice also the role <code>OrgBreakGlass</code>, which is exempt from the rule. We'll need it at the end.</p>
<p>SCPs limit what your <em>principals</em> can do. A newer type, <strong>RCPs</strong> (resource control policies), limits what your <em>resources</em> allow, for example "no S3 bucket in the org can be read by principals outside the org".</p>
<p><strong>Control Tower</strong> packages all of this: it creates the org with a Security OU that holds the <strong>Log Archive</strong> and <strong>Audit</strong> accounts, an org CloudTrail, AWS Config and IAM Identity Center. It also adds <em>controls</em> of three kinds: preventive (SCPs), detective (Config rules) and proactive (CloudFormation hooks). Its <strong>Account Factory</strong>, or <strong>AFT</strong> (Account Factory for Terraform), creates new accounts from a request.</p>
<p>If your company is on Azure or GCP, the names change but the idea doesn't.</p>`,
        he: `<p>ב-AWS ה-accounts מחוברים ל-Organization. ה-<strong>management account</strong> הוא הבעלים של ה-org ומשלם את החשבון, ולכן לא מריצים בו workloads. שאר ה-accounts מקובצים ל-<strong>OUs</strong> (organizational units), עם קינון של עד 5 רמות. נפוצים: <code>Security</code>, <code>Infrastructure</code>, <code>Workloads/Prod</code>, <code>Workloads/NonProd</code>, <code>Sandbox</code> ו-<code>Suspended</code>.</p>
<p>על OU אפשר לחבר <strong>Service Control Policy (SCP)</strong>. זאת תקרת הרשאות על כל principal ב-member accounts, כולל ה-root user של ה-account. SCP לא נותן שום הרשאה, הוא רק מגביל. הוא <em>לא</em> חל על ה-management account ולא על service-linked roles. כל SCP יכול להכיל עד 10,240 תווים, ואפשר לחבר עד 10 כאלה ל-OU או ל-account.</p>
<p>הנה שני כללים שכמעט כל org מתחיל איתם. הראשון חוסם את כל ה-regions חוץ משניים, והשני מגן על הלוגים. נסה לנחש למה הראשון משתמש ב-<code>NotAction</code>:</p>
<pre>{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Sid": "DenyOutsideApprovedRegions",
      "Effect": "Deny",
      "NotAction": ["iam:*", "organizations:*", "sts:*", "route53:*",
                    "cloudfront:*", "support:*", "budgets:*", "ce:*"],
      "Resource": "*",
      "Condition": {
        "StringNotEquals": { "aws:RequestedRegion": ["eu-central-1", "il-central-1"] },
        "ArnNotLike": { "aws:PrincipalARN": "arn:aws:iam::*:role/OrgBreakGlass" }
      }
    },
    {
      "Sid": "DenyLeaveOrgAndTamperLogs",
      "Effect": "Deny",
      "Action": ["organizations:LeaveOrganization",
                 "cloudtrail:StopLogging", "cloudtrail:DeleteTrail",
                 "guardduty:DeleteDetector", "config:StopConfigurationRecorder"],
      "Resource": "*"
    }
  ]
}</pre>
<p>הסיבה היא ששירותים גלובליים (IAM, STS, Route 53, CloudFront...) יושבים על endpoints ב-us-east-1. אם תשכח את ה-<code>NotAction</code>, ה-deny על regions ישבור את IAM עצמו. שים לב גם ל-role בשם <code>OrgBreakGlass</code>, שמוחרג מהכלל. נצטרך אותו בסוף.</p>
<p>SCPs מגבילים מה ה-<em>principals</em> שלך יכולים לעשות. סוג חדש יותר, <strong>RCPs</strong> (resource control policies), מגביל מה ה-<em>resources</em> שלך מאפשרים, למשל "אף S3 bucket ב-org לא ניתן לקריאה ע"י principals מחוץ ל-org".</p>
<p>את כל זה אורז <strong>Control Tower</strong>: הוא יוצר את ה-org עם Security OU שמכיל את ה-accounts <strong>Log Archive</strong> ו-<strong>Audit</strong>, CloudTrail ברמת ה-org, AWS Config ו-IAM Identity Center. הוא גם מוסיף <em>controls</em> משלושה סוגים: preventive (SCPs), detective (Config rules) ו-proactive (CloudFormation hooks). ה-<strong>Account Factory</strong> שלו, או <strong>AFT</strong> (Account Factory for Terraform), יוצר accounts חדשים מתוך בקשה.</p>
<p>אם החברה שלך ב-Azure או ב-GCP, השמות משתנים אבל הרעיון לא.</p>`
      }
    },
    {
      h: { en: "The same idea on Azure and GCP", he: "אותו רעיון ב-Azure וב-GCP" },
      body: {
        en: `<p>Each row is one concept, with its name in each cloud:</p>
<table>
<tr><th>Concept</th><th>AWS</th><th>Azure</th><th>GCP</th></tr>
<tr><td>Top</td><td>Organization (management account)</td><td>Entra tenant, Tenant Root Group</td><td>Organization (tied to a domain)</td></tr>
<tr><td>Grouping</td><td>OUs (5 levels)</td><td>Management groups (6 levels below root)</td><td>Folders (up to 10 levels)</td></tr>
<tr><td>Isolation unit</td><td>Account</td><td>Subscription (then resource groups)</td><td>Project</td></tr>
<tr><td>Guardrails</td><td>SCPs, RCPs</td><td>Azure Policy (deny, audit, modify, deployIfNotExists)</td><td>Organization Policy constraints</td></tr>
<tr><td>Blueprint</td><td>Control Tower / LZA</td><td>Azure Landing Zones (CAF accelerator)</td><td>Cloud Foundation / Terraform example foundation</td></tr>
</table>
<p>In the <strong>Azure Landing Zones</strong> hierarchy, <code>Platform</code> holds the Identity, Management and Connectivity subscriptions. <code>Landing Zones</code> holds the workloads, divided into Corp (private) and Online (internet-facing). Next to them are <code>Sandbox</code> and <code>Decommissioned</code>.</p>
<p>Azure Policy can do more than deny: with <code>deployIfNotExists</code> it repairs things automatically, for example "every VNet must send diagnostics to the central Log Analytics workspace".</p>
<p>This is how the region rule from the previous section looks in Azure, followed by two org policies in GCP:</p>
<pre># Azure: only allow two regions under the Landing Zones MG
az policy assignment create --name allowed-locations \\
  --scope /providers/Microsoft.Management/managementGroups/landingzones \\
  --policy e56962a6-4747-49cd-b67b-bf8b01975c4c \\
  --params '{"listOfAllowedLocations":{"value":["westeurope","israelcentral"]}}'

# GCP: org policies on a folder
gcloud resource-manager org-policies enable-enforce \\
  iam.disableServiceAccountKeyCreation --folder=123456789
gcloud org-policies set-policy restrict-locations.yaml   # constraints/gcp.resourceLocations</pre>
<p>In all three clouds the rule is attached to a group, and every subscription or project below inherits it.</p>
<blockquote>⚠️ Production tip: in GCP, <code>iam.disableServiceAccountKeyCreation</code> at the org level is one of the most valuable single settings you can turn on. JSON keys of service accounts that anyone can download are the GCP version of leaked AWS access keys.</blockquote>
<p>The rules are ready. Now a team asks for a new account. What happens next?</p>`,
        he: `<p>כל שורה היא מושג אחד, והשם שלו בכל ענן:</p>
<table>
<tr><th>מושג</th><th>AWS</th><th>Azure</th><th>GCP</th></tr>
<tr><td>הקודקוד</td><td>Organization (management account)</td><td>Entra tenant, Tenant Root Group</td><td>Organization (קשור ל-domain)</td></tr>
<tr><td>קיבוץ</td><td>OUs (5 רמות)</td><td>Management groups (6 רמות מתחת ל-root)</td><td>Folders (עד 10 רמות)</td></tr>
<tr><td>יחידת בידוד</td><td>Account</td><td>Subscription (ואז resource groups)</td><td>Project</td></tr>
<tr><td>Guardrails</td><td>SCPs, RCPs</td><td>Azure Policy (deny, audit, modify, deployIfNotExists)</td><td>Organization Policy constraints</td></tr>
<tr><td>Blueprint</td><td>Control Tower / LZA</td><td>Azure Landing Zones (CAF accelerator)</td><td>Cloud Foundation / Terraform example foundation</td></tr>
</table>
<p>בהיררכיה של <strong>Azure Landing Zones</strong>, תחת <code>Platform</code> נמצאים ה-subscriptions של Identity, Management ו-Connectivity. תחת <code>Landing Zones</code> נמצאים ה-workloads, מחולקים ל-Corp (פרטי) ול-Online (פונה לאינטרנט). לידם נמצאים <code>Sandbox</code> ו-<code>Decommissioned</code>.</p>
<p>Azure Policy יודע יותר מ-deny: עם <code>deployIfNotExists</code> הוא מתקן דברים אוטומטית, למשל "כל VNet חייב לשלוח diagnostics ל-Log Analytics workspace המרכזי".</p>
<p>כך נראה כלל ה-regions מהחלק הקודם ב-Azure, ואחריו שתי org policies ב-GCP:</p>
<pre># Azure: only allow two regions under the Landing Zones MG
az policy assignment create --name allowed-locations \\
  --scope /providers/Microsoft.Management/managementGroups/landingzones \\
  --policy e56962a6-4747-49cd-b67b-bf8b01975c4c \\
  --params '{"listOfAllowedLocations":{"value":["westeurope","israelcentral"]}}'

# GCP: org policies on a folder
gcloud resource-manager org-policies enable-enforce \\
  iam.disableServiceAccountKeyCreation --folder=123456789
gcloud org-policies set-policy restrict-locations.yaml   # constraints/gcp.resourceLocations</pre>
<p>בשלושת העננים מחברים את הכלל לקבוצה, וכל subscription או project שמתחתיה מקבל אותו בירושה.</p>
<blockquote>⚠️ טיפ לפרודקשן: ב-GCP, ההגדרה <code>iam.disableServiceAccountKeyCreation</code> ברמת ה-org היא אחת ההגדרות הבודדות הכי משתלמות. מפתחות JSON של service accounts שאפשר להוריד הם הגרסה של GCP ל-AWS access keys שדלפו.</blockquote>
<p>הכללים מוכנים. עכשיו צוות מבקש account חדש. מה קורה?</p>`
      }
    },
    {
      h: { en: "A new account in under an hour", he: "account חדש בפחות משעה" },
      body: {
        en: `<p>If creating an account takes three weeks of tickets, teams will share accounts again. So the creation is automated, and this is called <strong>account vending</strong>. A team opens a PR or fills in a form in a portal, and a pipeline creates the account in the right OU and sets its alternate contacts.</p>
<p>The pipeline then applies a baseline with Terraform: a budget alarm, deletion of the default VPC, the permission sets of IAM Identity Center, enrollment in GuardDuty and Security Hub, a VPC attached to the hub, and DNS delegation. The target is a <strong>new account in under an hour, with zero tickets</strong>. The request itself is short:</p>
<pre># AFT-style request (terraform)
module "payments_prod" {
  source = "./modules/aft-account-request"
  control_tower_parameters = {
    AccountEmail              = "aws+payments-prod@acme.io"
    AccountName               = "payments-prod"
    ManagedOrganizationalUnit = "Workloads/Prod"
    SSOUserEmail              = "platform@acme.io"
  }
  account_tags = { team = "payments", env = "prod", cost-center = "cc-4410" }
}</pre>
<p>The team decides only the name, the OU and the tags. Everything else comes from the baseline, so account number 40 is as safe as account number 1.</p>
<p>The baseline connects the account to a few <strong>shared platform accounts</strong>, each with one job:</p>
<ul>
<li><strong>Log Archive</strong> receives the org CloudTrail, Config and VPC Flow Logs into S3 with Object Lock. Almost nobody can log in to it.</li>
<li><strong>Security / Audit</strong> is the delegated admin for GuardDuty, Security Hub, IAM Access Analyzer and Inspector. The security team sees every account without being an admin of the org.</li>
<li><strong>Network</strong> is the hub: Transit Gateway (shared through RAM) or Cloud WAN, central egress with NAT and a firewall, an inspection VPC, Route 53 Resolver rules for hybrid DNS, and Direct Connect or VPN to on-prem. In Azure it's hub-spoke or Virtual WAN in the Connectivity subscription. In GCP it's a Shared VPC host project that service projects attach to.</li>
<li><strong>Shared services</strong> holds the CI runners, the artifact registry and central observability.</li>
</ul>
<blockquote>💡 Real world: plan an IP space without overlaps (IPAM) <em>before</em> you create account number 5. Two VPCs that both use 10.0.0.0/16 can never be peered, or attached to the same TGW route table, without NAT gymnastics.</blockquote>
<p>The last piece is people.</p>`,
        he: `<p>אם לוקח שלושה שבועות של tickets ליצור account, הצוותים יחזרו לחלוק accounts. לכן היצירה אוטומטית, ולזה קוראים <strong>account vending</strong>. צוות פותח PR או ממלא טופס בפורטל, ו-pipeline יוצר את ה-account ב-OU הנכון ומגדיר לו alternate contacts.</p>
<p>אחר כך ה-pipeline מחיל baseline עם Terraform: budget alarm, מחיקה של ה-default VPC, ה-permission sets של IAM Identity Center, רישום ל-GuardDuty ול-Security Hub, VPC שמחובר ל-hub, ו-DNS delegation. היעד הוא <strong>account חדש בפחות משעה, עם אפס tickets</strong>. הבקשה עצמה קצרה:</p>
<pre># AFT-style request (terraform)
module "payments_prod" {
  source = "./modules/aft-account-request"
  control_tower_parameters = {
    AccountEmail              = "aws+payments-prod@acme.io"
    AccountName               = "payments-prod"
    ManagedOrganizationalUnit = "Workloads/Prod"
    SSOUserEmail              = "platform@acme.io"
  }
  account_tags = { team = "payments", env = "prod", cost-center = "cc-4410" }
}</pre>
<p>הצוות מחליט רק על השם, על ה-OU ועל ה-tags. כל השאר מגיע מה-baseline, ולכן account מספר 40 בטוח בדיוק כמו account מספר 1.</p>
<p>ה-baseline מחבר את ה-account לכמה <strong>accounts משותפים של הפלטפורמה</strong>, שלכל אחד מהם תפקיד אחד:</p>
<ul>
<li><strong>Log Archive</strong> מקבל את ה-CloudTrail של ה-org, את Config ואת VPC Flow Logs לתוך S3 עם Object Lock. כמעט אף אחד לא יכול להתחבר אליו.</li>
<li><strong>Security / Audit</strong> הוא ה-delegated admin של GuardDuty, Security Hub, IAM Access Analyzer ו-Inspector. צוות האבטחה רואה כל account בלי להיות admin של ה-org.</li>
<li><strong>Network</strong> הוא ה-hub: Transit Gateway (משותף דרך RAM) או Cloud WAN, egress מרכזי עם NAT ו-firewall, inspection VPC, Route 53 Resolver rules ל-DNS היברידי, ו-Direct Connect או VPN ל-on-prem. ב-Azure זה hub-spoke או Virtual WAN ב-subscription של Connectivity. ב-GCP זה host project של Shared VPC, ש-service projects מתחברים אליו.</li>
<li><strong>Shared services</strong> מחזיק את ה-CI runners, את ה-artifact registry ואת ה-observability המרכזי.</li>
</ul>
<blockquote>💡 מהשטח: תכנן מרחב IP בלי חפיפות (IPAM) <em>לפני</em> שאתה יוצר את account מספר 5. שני VPCs שמשתמשים ב-10.0.0.0/16 לא יוכלו אף פעם לעשות peering, או להתחבר לאותה TGW route table, בלי אקרובטיקה של NAT.</blockquote>
<p>החלק האחרון הוא האנשים.</p>`
      }
    },
    {
      h: { en: "How people get in, also when the login is down", he: "איך אנשים נכנסים, גם כשההתחברות נופלת" },
      body: {
        en: `<p>Nobody should have thirty passwords. <strong>IAM Identity Center</strong> (formerly AWS SSO) connects to the identity provider you already have (Entra ID, Okta, Google) through SAML and SCIM. You define <strong>permission sets</strong>, such as <code>ReadOnly</code>, <code>PowerUser</code> and <code>PaymentsAdmin</code>, and assign <em>group × permission set × account</em>. Each login gives credentials of a role for 1-12 hours, so there are no IAM users and no long-lived keys.</p>
<p>In the terminal, look at the ARN that comes back:</p>
<pre>$ aws configure sso   # once
$ aws sso login --profile payments-prod-ro
$ aws sts get-caller-identity --profile payments-prod-ro
{
  "Account": "210987654321",
  "Arn": "arn:aws:sts::210987654321:assumed-role/AWSReservedSSO_ReadOnly_3f2a.../dana@acme.io"
}</pre>
<p>The ARN shows a temporary role and also the person behind it, so CloudTrail always knows who did what.</p>
<p>There's one weakness. If the identity provider is down or misconfigured, SSO is down too, and usually on the worst day. That's what <strong>break-glass</strong> is for. Keep 2 emergency principals in the management account (IAM users with hardware MFA, or a dedicated role), with their credentials split and sealed. They are excluded from the region-deny SCP through the <code>ArnNotLike</code> condition we saw earlier. Send an alert on <em>every</em> use (an EventBridge rule on <code>ConsoleLogin</code> for these identities that pages the security team), and test them twice a year.</p>
<blockquote>⚠️ Production tip: secure the root user of every member account too. Organizations now supports central management of root access: you remove the root credentials from the member accounts and perform privileged root tasks from the management account. An unmonitored root password reset on a forgotten account is a classic way to take it over.</blockquote>
<p>Let's return to the load test. With this structure it runs in <code>payments-staging</code>, hits the quota of that account alone, and production never notices. What to remember: the account is the strongest wall you have, SCPs are rules that hold even against an admin, and vending makes the safe way the quick way. To see how teams limit the damage inside one account as well, continue to <a href="#/lesson/staff-cells-blast-radius">cells and blast radius</a>. To manage dozens of accounts as code, read <a href="#/lesson/staff-terraform-at-scale">Terraform at scale</a>.</p>`,
        he: `<p>אף אחד לא צריך שלושים סיסמאות. <strong>IAM Identity Center</strong> (לשעבר AWS SSO) מתחבר ל-identity provider שכבר יש לך (Entra ID, Okta, Google) דרך SAML ו-SCIM. מגדירים <strong>permission sets</strong>, כמו <code>ReadOnly</code>, <code>PowerUser</code> ו-<code>PaymentsAdmin</code>, ומשייכים <em>group × permission set × account</em>. כל login נותן credentials של role ל-1 עד 12 שעות, ולכן אין IAM users ואין מפתחות ארוכי-חיים.</p>
<p>בטרמינל, הסתכל על ה-ARN שחוזר:</p>
<pre>$ aws configure sso   # once
$ aws sso login --profile payments-prod-ro
$ aws sts get-caller-identity --profile payments-prod-ro
{
  "Account": "210987654321",
  "Arn": "arn:aws:sts::210987654321:assumed-role/AWSReservedSSO_ReadOnly_3f2a.../dana@acme.io"
}</pre>
<p>ה-ARN מראה role זמני וגם את האדם שמאחוריו, ולכן CloudTrail תמיד יודע מי עשה מה.</p>
<p>יש חולשה אחת. אם ה-identity provider נפל או הוגדר לא נכון, גם ה-SSO נופל, ובדרך כלל ביום הכי גרוע. בשביל זה קיים <strong>break-glass</strong>. מחזיקים 2 principals לחירום ב-management account (IAM users עם MFA חומרתי, או role ייעודי), עם credentials מפוצלים וחתומים. הם מוחרגים מה-SCP שחוסם regions דרך התנאי <code>ArnNotLike</code> שראינו קודם. שולחים התראה על <em>כל</em> שימוש (EventBridge rule על <code>ConsoleLogin</code> לזהויות האלה, ששולח page לצוות האבטחה), ובודקים אותם פעמיים בשנה.</p>
<blockquote>⚠️ טיפ לפרודקשן: אבטח גם את ה-root user של כל member account. Organizations תומך היום בניהול מרכזי של root access: מסירים את ה-root credentials מה-member accounts ומבצעים פעולות root מוגנות מה-management account. איפוס סיסמת root בלי ניטור על account נשכח הוא דרך קלאסית להשתלט עליו.</blockquote>
<p>נחזור ל-load test. במבנה הזה הוא רץ ב-<code>payments-staging</code>, נתקע ב-quota של ה-account הזה בלבד, והפרודקשן לא מרגיש כלום. מה לזכור: account הוא הקיר החזק ביותר שיש לך, SCPs הם כללים שתקפים גם מול admin, ו-vending הופך את הדרך הבטוחה גם לדרך המהירה. כדי לראות איך מצמצמים נזק גם בתוך account אחד, המשך אל <a href="#/lesson/staff-cells-blast-radius">cells ו-blast radius</a>. כדי לנהל עשרות accounts כקוד, קרא על <a href="#/lesson/staff-terraform-at-scale">Terraform ב-scale</a>.</p>`
      }
    }
  ],
  diagram: "Organization (management account: billing, org, SSO — no workloads)\n├── OU Security ........ Log Archive | Audit/Security tooling\n├── OU Infrastructure .. Network (TGW, egress, DNS) | Shared services (CI, registry)\n├── OU Workloads\n│   ├── OU Prod ........ payments-prod | search-prod   <- strict SCPs\n│   └── OU NonProd ..... payments-stg  | search-dev\n├── OU Sandbox ......... dev-dana | dev-omer          <- budget caps, auto-nuke\n└── OU Suspended ....... closed accounts (deny-all SCP)",
  handsOn: [
    { cmd: "aws organizations list-roots && aws organizations list-organizational-units-for-parent --parent-id r-ab12", what: { en: "Explore your org structure: the root and the OUs under it.", he: "לחקור את מבנה ה-org: ה-root וה-OUs שמתחתיו." } },
    { cmd: "aws organizations list-policies-for-target --target-id 210987654321 --filter SERVICE_CONTROL_POLICY", what: { en: "See which SCPs directly apply to an account (remember OU-inherited ones too).", he: "לראות אילו SCPs חלים ישירות על account (ולזכור גם את אלה שעוברים בירושה מה-OU)." } },
    { cmd: "aws ec2 run-instances --region us-west-2 --image-id ami-0abc --instance-type t3.micro --dry-run", what: { en: "Verify the region-deny SCP: expect an explicit deny in a service control policy error.", he: "לאמת את ה-SCP של deny על regions: מצפים לשגיאה של explicit deny in a service control policy." } },
    { cmd: "az account management-group list -o table && gcloud resource-manager folders list --organization=ORG_ID", what: { en: "Same idea on Azure (management groups) and GCP (folders).", he: "אותו רעיון ב-Azure (management groups) וב-GCP (folders)." } }
  ],
  mnemonic: {
    en: "ORG-LOG-NET-SSO-GLASS: Org with guardrails, Log archive, Network hub, SSO for humans, Glass to break in emergencies.",
    he: "ORG-LOG-NET-SSO-GLASS: org עם guardrails, log archive, network hub, SSO לבני אדם, וזכוכית לשבור בחירום."
  },
  pitfalls: [
    { en: "Running workloads in the management account. SCPs don't apply there, so it's the one account your guardrails can't protect.", he: "להריץ workloads ב-management account. SCPs לא חלים עליו, אז זה בדיוק ה-account היחיד שה-guardrails לא מגנים עליו." },
    { en: "A region-deny SCP without NotAction for global services — IAM, STS and Route 53 calls start failing everywhere.", he: "SCP של deny על regions בלי NotAction לשירותים גלובליים — קריאות IAM, STS ו-Route 53 מתחילות להיכשל בכל מקום." },
    { en: "Attaching a brand-new SCP to the Prod OU first. Roll it out like code: Sandbox → NonProd → Prod, and check CloudTrail for denies in between.", he: "לחבר SCP חדש לגמרי קודם ל-OU של Prod. מגלגלים אותו כמו קוד: Sandbox ← NonProd ← Prod, ובודקים ב-CloudTrail שגיאות deny בין לבין." },
    { en: "Overlapping CIDRs across vended accounts. Fixing IP plans after 40 VPCs exist is a multi-quarter migration.", he: "CIDRs חופפים בין accounts שהונפקו. תיקון תוכנית IP אחרי ש-40 VPCs כבר קיימים זו מיגרציה של כמה רבעונים." }
  ],
  interview: [
    {
      q: { en: "An SCP allows s3:*, but the user's IAM policy has no S3 permissions. Can the user read S3?", he: "SCP מאפשר s3:*, אבל ל-IAM policy של המשתמש אין הרשאות S3. האם המשתמש יכול לקרוא מ-S3?" },
      a: { en: "No. SCPs never grant; they define the maximum. Effective permission is the intersection of SCP (and boundaries) with an explicit Allow in an identity or resource policy. An explicit Deny anywhere wins.", he: "לא. SCPs אף פעם לא נותנים הרשאה; הם מגדירים את המקסימום. ההרשאה בפועל היא החיתוך בין ה-SCP (וה-boundaries) לבין Allow מפורש ב-identity policy או resource policy. Deny מפורש בכל מקום מנצח." }
    },
    {
      q: { en: "Design the account structure for a 60-engineer startup moving to a landing zone.", he: "תתכנן את מבנה ה-accounts לסטארטאפ של 60 מהנדסים שעובר ל-landing zone." },
      a: { en: "Management (billing/SSO only), Security OU with Log Archive + Security tooling, Infrastructure OU with Network (TGW, egress) + Shared Services (CI, ECR), Workloads OU split Prod/NonProd with one account per product per env, Sandbox OU with budgets. IAM Identity Center with 3-4 permission sets mapped to IdP groups, SCPs for region lock and log protection, vending via Terraform/AFT, IPAM-planned CIDRs, break-glass in management.", he: "Management (רק billing/SSO), Security OU עם Log Archive + כלי אבטחה, Infrastructure OU עם Network (TGW, egress) + Shared Services (CI, ECR), Workloads OU מפוצל ל-Prod/NonProd עם account לכל מוצר לכל סביבה, Sandbox OU עם budgets. IAM Identity Center עם 3-4 permission sets ממופים לקבוצות ב-IdP, SCPs לנעילת regions והגנה על לוגים, vending דרך Terraform/AFT, CIDRs מתוכננים עם IPAM, ו-break-glass ב-management." }
    }
  ],
  quiz: [
    {
      q: { en: "Which statement about AWS SCPs is correct?", he: "איזו טענה על SCPs ב-AWS נכונה?" },
      options: [
        { en: "They grant permissions to all users in an OU", he: "הם נותנים הרשאות לכל המשתמשים ב-OU" },
        { en: "They cap permissions in member accounts, including the root user, but don't apply to the management account", he: "הם מגבילים הרשאות ב-member accounts, כולל ה-root user, אבל לא חלים על ה-management account" },
        { en: "They only apply to IAM users, not roles", he: "הם חלים רק על IAM users, לא על roles" },
        { en: "They can be overridden by an AdministratorAccess policy", he: "AdministratorAccess policy יכול לעקוף אותם" }
      ],
      answer: 1,
      explain: { en: "SCPs are ceilings: they never grant, they apply to every principal in member accounts (root included), and an admin policy can't exceed them. The management account is exempt — keep workloads out of it.", he: "SCPs הם תקרה: הם אף פעם לא נותנים הרשאה, חלים על כל principal ב-member accounts (כולל root), ו-policy של admin לא יכול לחרוג מהם. ה-management account פטור — אל תשים בו workloads." }
    },
    {
      q: { en: "Why does a region-deny SCP usually use NotAction for iam:*, sts:*, route53:*, cloudfront:*?", he: "למה SCP של deny על regions בדרך כלל משתמש ב-NotAction ל-iam:*, sts:*, route53:*, cloudfront:*?" },
      options: [
        { en: "Those services are free", he: "השירותים האלה בחינם" },
        { en: "They are global services whose calls resolve to us-east-1, so the deny would break them", he: "אלה שירותים גלובליים שהקריאות שלהם מגיעות ל-us-east-1, כך שה-deny היה שובר אותם" },
        { en: "SCPs can't reference them", he: "SCPs לא יכולים להתייחס אליהם" },
        { en: "To allow developers to create IAM users freely", he: "כדי לאפשר למפתחים ליצור IAM users בחופשיות" }
      ],
      answer: 1,
      explain: { en: "Global services are served from us-east-1 endpoints. Without the exemption, aws:RequestedRegion won't match your allowed list and IAM/STS calls get denied.", he: "שירותים גלובליים מוגשים מ-endpoints ב-us-east-1. בלי ההחרגה, aws:RequestedRegion לא יתאים לרשימה המותרת וקריאות IAM/STS ייחסמו." }
    },
    {
      q: { en: "What is the Azure equivalent of AWS OUs + SCPs?", he: "מה המקבילה ב-Azure ל-OUs + SCPs של AWS?" },
      options: [
        { en: "Resource groups + NSGs", he: "Resource groups + NSGs" },
        { en: "Management groups + Azure Policy", he: "Management groups + Azure Policy" },
        { en: "Subscriptions + Key Vault", he: "Subscriptions + Key Vault" },
        { en: "Entra ID groups + Conditional Access", he: "קבוצות Entra ID + Conditional Access" }
      ],
      answer: 1,
      explain: { en: "Management groups organize subscriptions hierarchically; Azure Policy assigned at a management group is inherited and can deny, audit or auto-remediate (deployIfNotExists).", he: "Management groups מארגנים subscriptions בהיררכיה; Azure Policy שמשויך ל-management group עובר בירושה ויכול לעשות deny, audit או תיקון אוטומטי (deployIfNotExists)." }
    },
    {
      q: { en: "Your IdP (Okta) is down and production is burning. How do engineers get into AWS?", he: "ה-IdP (Okta) נפל והפרודקשן בוער. איך המהנדסים נכנסים ל-AWS?" },
      options: [
        { en: "They can't until Okta recovers", he: "הם לא יכולים עד ש-Okta יחזור" },
        { en: "Through pre-provisioned, alarmed break-glass identities with hardware MFA", he: "דרך זהויות break-glass שהוכנו מראש, עם התראות ו-MFA חומרתי" },
        { en: "Using the root user of each workload account", he: "עם ה-root user של כל account של workload" },
        { en: "Create new IAM users from the CLI", he: "ליצור IAM users חדשים מה-CLI" }
      ],
      answer: 1,
      explain: { en: "Break-glass exists exactly for IdP failure. It's sealed, MFA-protected, alerted on every use, and tested regularly — not a daily login.", he: "Break-glass קיים בדיוק בשביל נפילה של ה-IdP. הוא חתום, מוגן ב-MFA, מתריע על כל שימוש ונבדק באופן קבוע — לא login יומיומי." }
    }
  ],
  related: ["cloud-iam-security", "cloud-finops", "net-vpc", "cloud-iac", "staff-cells-blast-radius", "staff-terraform-at-scale"]
});

window.INFRA.lessons.push({
  id: "arch-feature-flags",
  track: "architecture",
  order: 51,
  icon: "🚩",
  level: 2,
  minutes: 15,
  title: { en: "Feature Flags & Progressive Delivery", he: "Feature Flags ו-Progressive Delivery" },
  tldr: {
    en: "Deploy puts code on servers; release turns behavior on for users. Feature flags split the two, so you can ship dark, roll out 1% → 100% with consistent bucketing, kill a broken feature in seconds without a rollback — as long as you evaluate locally, default safely, and delete flags when they're done.",
    he: "Deploy שם קוד על השרתים; release מדליק התנהגות למשתמשים. Feature flags מפרידים בין השניים, כך שאפשר לשחרר קוד כבוי, לעשות rollout מ-1% ל-100% עם bucketing עקבי, ולכבות פיצ'ר שבור תוך שניות בלי rollback — כל עוד עושים evaluation מקומי, בוחרים default בטוח, ומוחקים flags כשסיימו איתם."
  },
  intro: {
    en: `<p>The new checkout is ready, and the release is planned for Thursday morning. Somebody asks what happens if it breaks. The honest answer is a rollback: another deploy, perhaps twenty minutes, while customers can't pay.</p>
<p>What if the code were already in production since Tuesday, switched off, and Thursday were only a matter of turning it on for 1% of the users? That's what a feature flag does. In this lesson we'll see how a flag is evaluated without slowing the request, how to pick that 1% correctly, and why old flags are dangerous. By the end you'll be able to plan a gradual rollout and to turn a broken feature off in seconds.</p>`,
    he: `<p>ה-checkout החדש מוכן, וה-release מתוכנן ליום חמישי בבוקר. מישהו שואל מה קורה אם הוא נשבר. התשובה הכנה היא rollback: עוד deploy, אולי עשרים דקות, ובינתיים לקוחות לא יכולים לשלם.</p>
<p>ומה אם הקוד כבר היה בפרודקשן מיום שלישי, כבוי, וביום חמישי רק היה צריך להדליק אותו ל-1% מהמשתמשים? זה מה ש-feature flag עושה. בשיעור הזה נראה איך מחשבים flag בלי להאט את הבקשה, איך בוחרים נכון את אותו 1%, ולמה flags ישנים מסוכנים. בסוף תדע לתכנן rollout הדרגתי ולכבות פיצ'ר שבור תוך שניות.</p>`
  },
  analogy: {
    en: "Deploying is wiring a new room into the house; the flag is the light switch on the wall. The electrician (deploy) can finish on Tuesday, and you flip the switch (release) on Thursday for one room, then the whole floor. If it sparks, you flip it off — no need to rip out the wiring. But a house with 400 unlabeled switches, half of them connected to nothing, is how someone flips the wrong one.",
    he: "Deploy זה לחווט חדר חדש בבית; ה-flag הוא מתג האור על הקיר. החשמלאי (deploy) יכול לסיים ביום שלישי, ואתה מדליק את המתג (release) ביום חמישי לחדר אחד, ואחר כך לכל הקומה. אם יש ניצוצות, מכבים — לא צריך לעקור את החיווט. אבל בית עם 400 מתגים בלי תווית, שחצי מהם לא מחוברים לכלום, זה בדיוק איך מישהו מדליק את הלא נכון."
  },
  sections: [
    {
      h: { en: "Deploy is not release", he: "Deploy הוא לא release" },
      body: {
        en: `<p>Without flags, every deploy is also a release. The riskiest moment, when new code meets real traffic, is also the hardest one to undo, because a rollback is another deploy (5-30 minutes). With flags, the code ships <strong>dark</strong>: it's on the servers, but nobody sees it. Exposing it becomes a config change at runtime, measured in seconds.</p>
<p>Not every flag has the same job, and the job decides how long the flag should live. There are four types:</p>
<table>
<tr><th>Type</th><th>Purpose</th><th>Lifetime</th><th>Example</th></tr>
<tr><td><strong>Release</strong></td><td>Hide unfinished work, progressive rollout</td><td>Days-weeks, then delete</td><td><code>new-checkout-flow</code></td></tr>
<tr><td><strong>Ops / kill switch</strong></td><td>Turn off expensive or risky paths under load or during incidents</td><td>Long-lived, intentionally</td><td><code>disable-recommendations</code></td></tr>
<tr><td><strong>Experiment</strong></td><td>A/B test with metrics per variant</td><td>Until statistical significance</td><td><code>pricing-page-v3</code> (A/B/C)</td></tr>
<tr><td><strong>Permission / entitlement</strong></td><td>Plan tiers, beta programs, per-tenant features</td><td>Long-lived (arguably product config)</td><td><code>sso-enabled</code> for Enterprise</td></tr>
</table>
<p>Write the type in the flag's metadata, because the same age means different things. A release flag that has lived for a year is debt. A kill switch that disappeared is a missing safety net.</p>
<p>A flag is checked on every request, though. Doesn't that make every request slower?</p>`,
        he: `<p>בלי flags, כל deploy הוא גם release. הרגע הכי מסוכן, שבו קוד חדש פוגש traffic אמיתי, הוא גם הכי קשה לביטול, כי rollback הוא עוד deploy (5-30 דקות). עם flags הקוד יוצא <strong>כבוי</strong> (dark): הוא על השרתים, אבל אף אחד לא רואה אותו. החשיפה הופכת לשינוי config בזמן ריצה, שנמדד בשניות.</p>
<p>לא לכל flag יש אותו תפקיד, והתפקיד קובע כמה זמן הוא צריך לחיות. יש ארבעה סוגים:</p>
<table>
<tr><th>סוג</th><th>מטרה</th><th>אורך חיים</th><th>דוגמה</th></tr>
<tr><td><strong>Release</strong></td><td>להסתיר עבודה לא גמורה, rollout הדרגתי</td><td>ימים-שבועות, ואז מוחקים</td><td><code>new-checkout-flow</code></td></tr>
<tr><td><strong>Ops / kill switch</strong></td><td>לכבות מסלולים יקרים או מסוכנים תחת עומס או בזמן incident</td><td>ארוך, בכוונה</td><td><code>disable-recommendations</code></td></tr>
<tr><td><strong>Experiment</strong></td><td>A/B test עם מטריקות לכל variant</td><td>עד מובהקות סטטיסטית</td><td><code>pricing-page-v3</code> (A/B/C)</td></tr>
<tr><td><strong>Permission / entitlement</strong></td><td>שכבות תמחור, תוכניות beta, פיצ'רים לפי tenant</td><td>ארוך (בעצם product config)</td><td><code>sso-enabled</code> ל-Enterprise</td></tr>
</table>
<p>כתוב את הסוג ב-metadata של ה-flag, כי אותו גיל אומר דברים שונים. Release flag שחי כבר שנה הוא חוב. Kill switch שנעלם הוא רשת ביטחון חסרה.</p>
<p>אבל את ה-flag בודקים בכל בקשה. זה לא מאט כל בקשה?</p>`
      }
    },
    {
      h: { en: "Who decides whether the flag is on?", he: "מי מחליט אם ה-flag דלוק?" },
      body: {
        en: `<p>It doesn't, because the check is local. A <strong>server-side SDK</strong> (in your backend services) downloads the full ruleset at startup and keeps it in memory. A <strong>streaming</strong> connection (SSE or gRPC) pushes changes within ~100-500 ms. So every <code>isEnabled()</code> call is a lookup in memory that takes microseconds, with no network hop. If the flag service goes down, the SDK continues with the last rules it knows.</p>
<p>A <strong>client-side SDK</strong> (browser, mobile) is different. It must <em>not</em> receive the full ruleset, because that would expose your targeting rules ("users in segment acquisition-target-acme") to anyone who opens the developer tools. It sends the user's context to an edge or relay, and gets back only the values for that user.</p>
<p>In code, a flag is an <code>if</code>. This example uses OpenFeature, an API that doesn't depend on a vendor. Pay attention to the <code>False</code> in the call:</p>
<pre># OpenFeature (vendor-neutral API), Python, provider = flagd / LaunchDarkly / Unleash...
from openfeature import api
from openfeature.evaluation_context import EvaluationContext

client = api.get_client("checkout")
ctx = EvaluationContext(targeting_key=user.id,
                        attributes={"country": "IL", "plan": "pro"})
if client.get_boolean_value("new-checkout-flow", False, ctx):   # False = safe default
    return new_checkout(cart)
return legacy_checkout(cart)</pre>
<p>That <code>False</code> is the default, and we'll come back to it in a moment. The rules live outside the code. This is a config for flagd, a small open-source evaluator, and it can sit in git or in a ConfigMap:</p>
<pre>{
  "flags": {
    "new-checkout-flow": {
      "state": "ENABLED",
      "variants": { "on": true, "off": false },
      "defaultVariant": "off",
      "targeting": { "fractional": [ ["on", 10], ["off", 90] ] }
    }
  }
}</pre>
<p>It says that the flag is active, that its default variant is <code>off</code>, and that 10% of the users get <code>on</code>.</p>
<blockquote>⚠️ Production tip: the default value in the code is what users get when the SDK can't initialize. For a release flag, the default should be the <em>old</em> behaviour. For a kill switch named <code>disable-x</code>, it should be "not disabled". Decide it deliberately.</blockquote>
<p>"10% of the users" sounds simple. Which 10%?</p>`,
        he: `<p>לא, כי הבדיקה מקומית. <strong>SDK בצד השרת</strong> (בשירותי ה-backend) מוריד את כל ה-ruleset בעלייה ומחזיק אותו בזיכרון. חיבור <strong>streaming</strong> (SSE או gRPC) דוחף שינויים תוך בערך 100-500 ms. לכן כל קריאה ל-<code>isEnabled()</code> היא lookup בזיכרון שלוקח מיקרו-שניות, בלי hop ברשת. אם שירות ה-flags נופל, ה-SDK ממשיך עם החוקים האחרונים שהוא מכיר.</p>
<p><strong>SDK בצד הלקוח</strong> (דפדפן, מובייל) הוא סיפור אחר. אסור שהוא <em>יקבל</em> את כל ה-ruleset, כי זה היה חושף את חוקי ה-targeting שלך ("משתמשים ב-segment acquisition-target-acme") לכל מי שפותח את כלי המפתחים. הוא שולח את ה-context של המשתמש ל-edge או ל-relay, ומקבל בחזרה רק את הערכים של אותו משתמש.</p>
<p>בקוד, flag הוא <code>if</code>. הדוגמה משתמשת ב-OpenFeature, שהוא API שלא תלוי בספק. שים לב ל-<code>False</code> שבקריאה:</p>
<pre># OpenFeature (vendor-neutral API), Python, provider = flagd / LaunchDarkly / Unleash...
from openfeature import api
from openfeature.evaluation_context import EvaluationContext

client = api.get_client("checkout")
ctx = EvaluationContext(targeting_key=user.id,
                        attributes={"country": "IL", "plan": "pro"})
if client.get_boolean_value("new-checkout-flow", False, ctx):   # False = safe default
    return new_checkout(cart)
return legacy_checkout(cart)</pre>
<p>ה-<code>False</code> הזה הוא ה-default, ועוד רגע נחזור אליו. החוקים עצמם נמצאים מחוץ לקוד. זה config של flagd, evaluator קטן בקוד פתוח, והוא יכול לשבת ב-git או ב-ConfigMap:</p>
<pre>{
  "flags": {
    "new-checkout-flow": {
      "state": "ENABLED",
      "variants": { "on": true, "off": false },
      "defaultVariant": "off",
      "targeting": { "fractional": [ ["on", 10], ["off", 90] ] }
    }
  }
}</pre>
<p>כתוב כאן שה-flag פעיל, שה-variant כברירת מחדל הוא <code>off</code>, ושעשרה אחוזים מהמשתמשים (10%) מקבלים <code>on</code>.</p>
<blockquote>⚠️ טיפ לפרודקשן: ערך ה-default בקוד הוא מה שמשתמשים מקבלים כשה-SDK לא מצליח לעלות. ב-release flag, ה-default צריך להיות ההתנהגות <em>הישנה</em>. ב-kill switch בשם <code>disable-x</code>, הוא צריך להיות "לא מכובה". החלט על זה במודע.</blockquote>
<p>"10% מהמשתמשים" נשמע פשוט. אילו 10%?</p>`
      }
    },
    {
      h: { en: "Choosing the 10%: hash, don't roll dice", he: "לבחור את ה-10%: hash, לא קובייה" },
      body: {
        en: `<p>The first idea is usually <code>random() &lt; 0.10</code>, and it's wrong. The same user would jump between old and new on every request: the cart disappears, the UI flickers, and you can't attribute metrics to a variant. Instead, compute a hash of something stable:</p>
<pre>import hashlib

def bucket(flag_key: str, user_id: str) -&gt; int:
    h = hashlib.sha256(f"{flag_key}:{user_id}".encode()).hexdigest()
    return int(h[:8], 16) % 100          # 0..99, uniform, deterministic

def is_on(flag_key, user_id, percent):
    return bucket(flag_key, user_id) &lt; percent</pre>
<p>The function turns the flag name and the user ID into a number between 0 and 99, and the flag is on when the number is below the percentage. Four useful properties follow:</p>
<ul>
<li><strong>It's deterministic.</strong> User 42 always lands in the same bucket. Nothing flickers, and all the servers agree without any shared state.</li>
<li><strong>It grows in one direction.</strong> Going from 10% to 25% keeps the first 10% in and adds buckets 10-24. Nobody who had the feature loses it.</li>
<li><strong>The flag key is the salt.</strong> Without it, the same 1% of users would be the guinea pigs of every flag.</li>
<li><strong>You choose the unit.</strong> Use <code>user_id</code> for UX, <code>tenant_id</code> for B2B (so that a whole company sees the same thing), and <code>request_id</code> only for stateless backend changes.</li>
</ul>
<p>Now Thursday's plan can be written down. A typical schedule is internal staff → 1% → 5% → 25% → 50% → 100%. Hold each step long enough to see p99 latency, error rate and business KPIs for each variant. Tools can automate these gates: guarded releases in LaunchDarkly, gradual rollout in Unleash, and Argo Rollouts or Flagger for canaries at the traffic level.</p>
<p>Which tool should you take, and what happens to all these flags a year later?</p>`,
        he: `<p>הרעיון הראשון הוא בדרך כלל <code>random() &lt; 0.10</code>, והוא לא נכון. אותו משתמש יקפוץ בין ישן לחדש בכל בקשה: העגלה נעלמת, ה-UI מהבהב, ואי אפשר לשייך מטריקות ל-variant. במקום זה, מחשבים hash של משהו יציב:</p>
<pre>import hashlib

def bucket(flag_key: str, user_id: str) -&gt; int:
    h = hashlib.sha256(f"{flag_key}:{user_id}".encode()).hexdigest()
    return int(h[:8], 16) % 100          # 0..99, uniform, deterministic

def is_on(flag_key, user_id, percent):
    return bucket(flag_key, user_id) &lt; percent</pre>
<p>הפונקציה הופכת את שם ה-flag ואת ה-user ID למספר בין 0 ל-99, וה-flag דלוק כשהמספר קטן מהאחוז. מזה נובעות ארבע תכונות שימושיות:</p>
<ul>
<li><strong>זה דטרמיניסטי.</strong> משתמש 42 תמיד נוחת באותו bucket. שום דבר לא מהבהב, וכל השרתים מסכימים בלי state משותף.</li>
<li><strong>זה גדל בכיוון אחד.</strong> מעבר מ-10% ל-25% משאיר את ה-10% הראשונים בפנים ומוסיף את buckets 10-24. אף אחד שקיבל את הפיצ'ר לא מאבד אותו.</li>
<li><strong>מפתח ה-flag הוא ה-salt.</strong> בלעדיו, אותו 1% של משתמשים היו שפני הניסיון של כל flag.</li>
<li><strong>אתה בוחר את היחידה.</strong> <code>user_id</code> ל-UX, <code>tenant_id</code> ל-B2B (כדי שכל החברה תראה אותו דבר), ו-<code>request_id</code> רק לשינויי backend שהם stateless.</li>
</ul>
<p>עכשיו אפשר לכתוב את התוכנית ליום חמישי. לוח זמנים טיפוסי: עובדים פנימיים ← 1% ← 5% ← 25% ← 50% ← 100%. מחזיקים כל שלב מספיק זמן כדי לראות p99 latency, error rate ו-KPIs עסקיים לכל variant. יש כלים שממכנים את השערים האלה: guarded releases ב-LaunchDarkly, gradual rollout ב-Unleash, ו-Argo Rollouts או Flagger ל-canaries ברמת ה-traffic.</p>
<p>איזה כלי לקחת, ומה קורה לכל ה-flags האלה אחרי שנה?</p>`
      }
    },
    {
      h: { en: "The switch that saves you, and the one that doesn't", he: "המתג שמציל אותך, והמתג שלא" },
      body: {
        en: `<p>Most teams choose one of these:</p>
<ul>
<li><strong>LaunchDarkly</strong> is SaaS, with streaming SDKs in ~30 languages, a relay proxy for air-gapped and edge setups, experimentation, an audit log and code references.</li>
<li><strong>Unleash</strong> is open source (self-hosted or cloud), with strategies such as gradual rollout, user IDs and IPs, and Unleash Edge for scale.</li>
<li><strong>flagd + OpenFeature</strong> come from the CNCF. OpenFeature is the vendor-neutral SDK API, and flagd is a lightweight evaluator that reads JSON from files, ConfigMaps or HTTP. You can swap providers without touching the code that checks the flags.</li>
<li>The clouds have their own: AWS AppConfig feature flags, Azure App Configuration and Firebase Remote Config.</li>
</ul>
<p>Whatever you choose, flags pay off most <strong>during an incident</strong>. In many runbooks the fastest mitigation is "turn off the flag". It takes seconds, with no build, no pipeline and no image pull. Put a kill switch on every heavy dependency (recommendations, search suggestions, third-party fraud scoring), so that you can <em>degrade gracefully</em> under load, and link the flag in the alert's runbook.</p>
<p>The price is <strong>flag debt</strong>. Every flag doubles the number of code paths, so 10 independent booleans make 1,024 combinations, and you'll never test them all. These habits keep it under control:</p>
<ul>
<li>Each release flag gets an owner and an expiry date when it's created. After that date CI fails, or a bot opens a cleanup PR.</li>
<li>Track "flags at 100% for > 30 days" and "flags not evaluated in 7 days". Most tools can show both.</li>
<li>Test the two states that matter: all flags at their current prod values, and each new flag flipped. Avoid flags that depend on other flags.</li>
<li>Removing a flag is a deploy. Delete the old branch of the code, not only the flag in the UI.</li>
</ul>
<p>How bad can it get when nobody does this?</p>
<blockquote>💡 Real world: Knight Capital, 1 August 2012. A new order router reused an old flag. The flag had once enabled "Power Peg", an order-routing function that had not been used since 2003. The deploy reached 7 of 8 servers. On the 8th, the flag switched on the dead code, which bought high and sold low in a loop. The company <strong>lost over $460 million in about 45 minutes</strong> (figures from the SEC order), and it was sold within months. The lessons: never reuse a flag, delete dead code behind old flags, verify the deploy on all hosts, and have a kill switch that really stops trading.</blockquote>
<p>So on Thursday the new checkout opens for the staff, then for 1%. If the error rate rises, you turn the flag off, and nobody waits for a deploy. When it reaches 100%, open the PR that deletes the flag. The next lesson to read is <a href="#/lesson/feature-flags-operations">operating feature flags</a>, and for the traffic-level version of the same idea, see <a href="#/lesson/k8s-argo-rollouts">Argo Rollouts</a>.</p>`,
        he: `<p>רוב הצוותים בוחרים אחד מאלה:</p>
<ul>
<li><strong>LaunchDarkly</strong> הוא SaaS, עם SDKs עם streaming בכ-30 שפות, relay proxy לסביבות air-gapped ו-edge, experimentation, audit log ו-code references.</li>
<li><strong>Unleash</strong> הוא קוד פתוח (self-hosted או cloud), עם אסטרטגיות כמו gradual rollout, user IDs ו-IPs, ו-Unleash Edge ל-scale.</li>
<li><strong>flagd + OpenFeature</strong> מגיעים מה-CNCF. OpenFeature הוא API של SDK שלא תלוי בספק, ו-flagd הוא evaluator קליל שקורא JSON מקבצים, מ-ConfigMaps או מ-HTTP. אפשר להחליף provider בלי לגעת בקוד שבודק את ה-flags.</li>
<li>לעננים יש כלים משלהם: AWS AppConfig feature flags, Azure App Configuration ו-Firebase Remote Config.</li>
</ul>
<p>בכל בחירה, flags משתלמים הכי הרבה <strong>בזמן incident</strong>. בהרבה runbooks ה-mitigation המהיר ביותר הוא "לכבות את ה-flag". זה לוקח שניות, בלי build, בלי pipeline ובלי image pull. שים kill switch על כל תלות כבדה (recommendations, search suggestions, fraud scoring של צד שלישי), כדי שתוכל לעשות <em>graceful degradation</em> תחת עומס, וקשר את ה-flag ב-runbook של ההתראה.</p>
<p>המחיר הוא <strong>חוב של flags</strong>. כל flag מכפיל את מספר מסלולי הקוד, ולכן 10 booleans בלתי תלויים הם 1,024 צירופים, ואת כולם לא תבדוק אף פעם. ההרגלים האלה שומרים על זה בשליטה:</p>
<ul>
<li>לכל release flag יש owner ותאריך תפוגה כבר ביצירה. אחרי התאריך ה-CI נכשל, או שבוט פותח PR לניקוי.</li>
<li>עוקבים אחרי "flags על 100% יותר מ-30 יום" ואחרי "flags שלא נקראו 7 ימים". רוב הכלים יודעים להראות את שניהם.</li>
<li>בודקים את שני המצבים שחשובים: כל ה-flags בערכי ה-prod הנוכחיים, וכל flag חדש הפוך. נמנעים מ-flags שתלויים ב-flags אחרים.</li>
<li>הסרה של flag היא deploy. מוחקים את הענף הישן בקוד, ולא רק את ה-flag ב-UI.</li>
</ul>
<p>כמה גרוע זה יכול להיות כשאף אחד לא עושה את זה?</p>
<blockquote>💡 מהשטח: Knight Capital, 1 באוגוסט 2012. order router חדש עשה שימוש חוזר ב-flag ישן. פעם ה-flag הזה הדליק את "Power Peg", פונקציית ניתוב הוראות שלא היה בה שימוש מאז 2003. ה-deploy הגיע ל-7 מתוך 8 שרתים. בשמיני, ה-flag הדליק את הקוד המת, שקנה ביוקר ומכר בזול בלולאה. החברה <strong>הפסידה יותר מ-460 מיליון דולר בכ-45 דקות</strong> (לפי צו ה-SEC), ונמכרה תוך חודשים. הלקחים: לעולם לא למחזר flag, למחוק קוד מת מאחורי flags ישנים, לוודא את ה-deploy על כל השרתים, ולהחזיק kill switch שבאמת עוצר את המסחר.</blockquote>
<p>אז ביום חמישי ה-checkout החדש נפתח לעובדים, ואחר כך ל-1%. אם ה-error rate עולה, אתה מכבה את ה-flag, ואף אחד לא מחכה ל-deploy. כשהוא מגיע ל-100%, פתח את ה-PR שמוחק את ה-flag. השיעור הבא לקריאה הוא <a href="#/lesson/feature-flags-operations">תפעול של feature flags</a>, ולגרסה של אותו רעיון ברמת ה-traffic יש את <a href="#/lesson/k8s-argo-rollouts">השיעור על Argo Rollouts</a>.</p>`
      }
    }
  ],
  diagram: "Flag service (UI/API, audit log)\n      |  streaming (SSE) ruleset updates, ~200 ms\n      v\n[svc A: SDK in-memory rules] [svc B: SDK in-memory rules]   <- evaluate locally, µs\n      ^\n      |  user context -> evaluated values only\n[Relay / Edge] <--- browser & mobile client SDKs\n\nbucket = hash(flag_key + ':' + user_id) mod 100 ; on if bucket < rollout%",
  handsOn: [
    { cmd: "docker run --rm -p 8013:8013 -v $PWD/flags.json:/flags.json ghcr.io/open-feature/flagd:latest start --uri file:/flags.json", what: { en: "Run flagd locally against a JSON flag file (edit the file, flagd hot-reloads it).", he: "להריץ flagd מקומית מול קובץ JSON של flags (עורכים את הקובץ, flagd טוען מחדש)." } },
    { cmd: "curl -s -X POST localhost:8013/flagd.evaluation.v1.Service/ResolveBoolean -H 'Content-Type: application/json' -d '{\"flagKey\":\"new-checkout-flow\",\"context\":{\"targetingKey\":\"user-42\"}}'", what: { en: "Evaluate a flag for a specific user and see the variant and reason (e.g. TARGETING_MATCH).", he: "לחשב flag למשתמש מסוים ולראות את ה-variant ואת ה-reason (למשל TARGETING_MATCH)." } },
    { cmd: "python3 -c \"import hashlib;print(sorted(int(hashlib.sha256(f'f:{u}'.encode()).hexdigest()[:8],16)%100<10 for u in range(10000)).count(True))\"", what: { en: "Check that hash bucketing gives ~10% of 10,000 users for a 10% rollout.", he: "לבדוק ש-bucketing עם hash נותן בערך 10% מתוך 10,000 משתמשים ב-rollout של 10%." } },
    { cmd: "git grep -nE \"isEnabled|get_boolean_value|variation\\(\" | wc -l", what: { en: "Roughly count flag call sites in your codebase — a quick flag-debt indicator.", he: "לספור בערך את נקודות הקריאה ל-flags בקוד — אינדיקטור מהיר לחוב של flags." } }
  ],
  mnemonic: {
    en: "Deploy = install, Release = switch on. Hash, don't random. Default to old. Every flag has an owner and a funeral date.",
    he: "Deploy = התקנה, Release = הדלקה. Hash, לא random. Default לישן. לכל flag יש owner ותאריך הלוויה."
  },
  pitfalls: [
    { en: "Random per-request rollout: users flip between variants, sessions break, and A/B metrics are meaningless.", he: "Rollout רנדומלי לכל בקשה: משתמשים קופצים בין variants, sessions נשברים, ומטריקות A/B חסרות משמעות." },
    { en: "Calling the flag service over the network on every request — adds latency and makes it a hard dependency. Use SDKs with local evaluation.", he: "לקרוא לשירות ה-flags ברשת בכל בקשה — מוסיף latency והופך אותו לתלות קשיחה. משתמשים ב-SDKs עם evaluation מקומי." },
    { en: "Reusing an old flag name for new behavior (Knight Capital). Flags are cheap; create a new one.", he: "למחזר שם של flag ישן להתנהגות חדשה (Knight Capital). Flags זולים; תיצור חדש." },
    { en: "Shipping the whole ruleset to browsers, leaking customer segments and unreleased feature names.", he: "לשלוח את כל ה-ruleset לדפדפנים, ולהדליף segments של לקוחות ושמות של פיצ'רים שעוד לא יצאו." }
  ],
  interview: [
    {
      q: { en: "How do you make a 10% rollout sticky per user across 50 stateless servers?", he: "איך הופכים rollout של 10% לקבוע לכל משתמש על פני 50 שרתים stateless?" },
      a: { en: "Deterministic hashing: bucket = hash(flag_key + user_id) mod 100, on if bucket < 10. Every server computes the same answer with no shared state; increasing the percentage only adds buckets, and salting with the flag key decorrelates flags.", he: "Hashing דטרמיניסטי: bucket = hash(flag_key + user_id) mod 100, דלוק אם bucket < 10. כל שרת מחשב אותה תשובה בלי state משותף; העלאת האחוז רק מוסיפה buckets, וה-salt עם מפתח ה-flag מנתק בין flags." }
    },
    {
      q: { en: "Feature flags vs canary deployments — what's the difference?", he: "Feature flags מול canary deployments — מה ההבדל?" },
      a: { en: "A canary routes a share of traffic to a new binary version (infra level, all changes in that version together). A flag toggles one behavior inside the same binary, targetable by user/tenant, and flips back in seconds without redeploying. They complement each other: canary the binary, then flag-roll each feature.", he: "Canary מנתב חלק מה-traffic לגרסת binary חדשה (ברמת התשתית, כל השינויים בגרסה ביחד). Flag מדליק/מכבה התנהגות אחת בתוך אותו binary, עם targeting לפי משתמש/tenant, וחוזר אחורה בשניות בלי deploy. הם משלימים: canary ל-binary, ואז rollout עם flag לכל פיצ'ר." }
    }
  ],
  quiz: [
    {
      q: { en: "Why is hash(flag_key + user_id) mod 100 preferred over random() for percentage rollouts?", he: "למה hash(flag_key + user_id) mod 100 עדיף על random() ב-rollout באחוזים?" },
      options: [
        { en: "It's faster to compute", he: "הוא מהיר יותר לחישוב" },
        { en: "Each user consistently gets the same variant on every server, and ramping up never removes users", he: "כל משתמש מקבל באופן עקבי את אותו variant בכל שרת, והגדלת האחוז אף פעם לא מוציאה משתמשים" },
        { en: "It encrypts the user ID", he: "הוא מצפין את ה-user ID" },
        { en: "It guarantees exactly 10% of requests", he: "הוא מבטיח בדיוק 10% מהבקשות" }
      ],
      answer: 1,
      explain: { en: "Determinism gives stickiness without shared state; monotonic buckets mean 10% → 25% only adds users. Salting with the flag key keeps flags independent.", he: "דטרמיניזם נותן קביעות בלי state משותף; buckets מונוטוניים אומרים ש-10% ← 25% רק מוסיף משתמשים. ה-salt עם מפתח ה-flag שומר על flags בלתי תלויים." }
    },
    {
      q: { en: "The flag service has a full outage. What happens to backend services using server SDKs with local evaluation?", he: "לשירות ה-flags יש השבתה מלאה. מה קורה לשירותי backend שמשתמשים ב-server SDKs עם evaluation מקומי?" },
      options: [
        { en: "They all fail requests", he: "כולם מכשילים בקשות" },
        { en: "They keep evaluating with the last-known rules; new pods without a cache fall back to code defaults", he: "הם ממשיכים לחשב עם החוקים האחרונים הידועים; pods חדשים בלי cache נופלים ל-defaults בקוד" },
        { en: "Every flag turns on", he: "כל ה-flags נדלקים" },
        { en: "They switch to random rollout", he: "הם עוברים ל-rollout רנדומלי" }
      ],
      answer: 1,
      explain: { en: "Rules live in memory; only updates stop. That's why code defaults must be safe — a freshly started pod during the outage sees only them.", he: "החוקים בזיכרון; רק העדכונים נעצרים. בגלל זה ה-defaults בקוד חייבים להיות בטוחים — pod שעלה בזמן ההשבתה רואה רק אותם." }
    },
    {
      q: { en: "What was the core flag-related failure at Knight Capital in 2012?", he: "מה היה הכשל המרכזי שקשור ל-flags ב-Knight Capital ב-2012?" },
      options: [
        { en: "The flag service was down", he: "שירות ה-flags היה למטה" },
        { en: "An old flag was repurposed, and one server missed the deploy, so the flag activated dead code", he: "flag ישן מוחזר לשימוש, ושרת אחד פספס את ה-deploy, כך שה-flag הפעיל קוד מת" },
        { en: "A/B test bucketing was random", he: "ה-bucketing של A/B היה רנדומלי" },
        { en: "Too many kill switches", he: "יותר מדי kill switches" }
      ],
      answer: 1,
      explain: { en: "Reused flag + incomplete deploy (7 of 8 servers) + dead code left behind = over $460M lost in about 45 minutes.", he: "Flag ממוחזר + deploy חלקי (7 מתוך 8 שרתים) + קוד מת שנשאר = יותר מ-460 מיליון דולר בכ-45 דקות." }
    },
    {
      q: { en: "Which flag type is SUPPOSED to be long-lived?", he: "איזה סוג flag אמור לחיות לאורך זמן?" },
      options: [
        { en: "Release flag for a new checkout", he: "Release flag ל-checkout חדש" },
        { en: "Ops kill switch that disables recommendations under load", he: "Ops kill switch שמכבה recommendations תחת עומס" },
        { en: "Experiment flag after the A/B test concluded", he: "Experiment flag אחרי שה-A/B test הסתיים" },
        { en: "A flag at 100% for six months", he: "Flag על 100% כבר חצי שנה" }
      ],
      answer: 1,
      explain: { en: "Kill switches are permanent safety valves for graceful degradation. Release and experiment flags should be deleted once rolled out or decided.", he: "Kill switches הם שסתומי ביטחון קבועים להתדרדרות מבוקרת. Release ו-experiment flags צריכים להימחק אחרי שה-rollout הסתיים או שהתקבלה החלטה." }
    }
  ],
  related: ["rel-deployments", "k8s-argo-rollouts", "cloud-cicd", "rel-incident-management", "arch-resilience", "feature-flags-operations"]
});

window.INFRA.lessons.push({
  id: "arch-service-discovery",
  track: "architecture",
  order: 52,
  icon: "🧭",
  level: 2,
  minutes: 15,
  title: { en: "Service Discovery", he: "Service Discovery" },
  tldr: {
    en: "Instances come and go and IPs change, so callers need a live, health-aware registry: DNS (watch the TTL and client caches), Consul, Kubernetes Services/EndpointSlices, Eureka, or a mesh control plane pushing endpoints over xDS. Most outages here come from stale endpoints, not from the registry itself.",
    he: "Instances עולים ויורדים וכתובות IP משתנות, אז מי שקורא צריך registry חי שמודע ל-health: DNS (שים לב ל-TTL ול-caches בצד הלקוח), Consul, Services/EndpointSlices של Kubernetes, Eureka, או control plane של mesh שדוחף endpoints ב-xDS. רוב התקלות כאן באות מ-endpoints ישנים, לא מה-registry עצמו."
  },
  intro: {
    en: `<p>You moved the <code>orders</code> service to new machines and updated its DNS record. The TTL is 30 seconds, so after a minute everything should be done. Three hours later the old machines still get requests, and all of them come from one Java service.</p>
<p>Nothing here is broken. The Java service asked for the address once and kept the answer. In a system where instances come and go all day, that's enough to cause an outage. In this lesson we'll look at the ways a service can find another one: DNS, Consul and Eureka, Kubernetes, and a mesh. For each one we'll ask how it learns that an address is no longer good. By the end you'll be able to choose one, and to explain errors that appear only during a deploy.</p>`,
    he: `<p>העברת את השירות <code>orders</code> למכונות חדשות ועדכנת את רשומת ה-DNS שלו. ה-TTL הוא 30 שניות, אז אחרי דקה הכול אמור להיגמר. שלוש שעות אחר כך המכונות הישנות עדיין מקבלות בקשות, וכולן מגיעות משירות Java אחד.</p>
<p>שום דבר כאן לא מקולקל. שירות ה-Java שאל על הכתובת פעם אחת ושמר את התשובה. במערכת שבה instances עולים ויורדים כל היום, זה מספיק כדי לגרום לתקלה. בשיעור הזה נעבור על הדרכים שבהן שירות יכול למצוא שירות אחר: DNS, Consul ו-Eureka, Kubernetes, ו-mesh. על כל אחת נשאל איך היא מגלה שכתובת כבר לא טובה. בסוף תדע לבחור ביניהן, וגם להסביר שגיאות שמופיעות רק בזמן deploy.</p>`
  },
  analogy: {
    en: "Service discovery is the hospital switchboard. You don't memorize which doctor sits in which room today — you call 'cardiology' and the operator connects you to whoever is on shift and not in surgery (healthy). The danger isn't the switchboard; it's the nurse who wrote yesterday's room number on her hand and keeps walking into an empty room (stale cache).",
    he: "Service discovery זה המרכזייה של בית החולים. אתה לא זוכר באיזה חדר יושב כל רופא היום — אתה מבקש 'קרדיולוגיה' והמרכזנית מחברת אותך למי שבמשמרת ולא בניתוח (healthy). הסכנה היא לא המרכזייה; היא האחות שרשמה על היד את מספר החדר של אתמול וממשיכה להיכנס לחדר ריק (cache ישן)."
  },
  sections: [
    {
      h: { en: "Who keeps the address list?", he: "מי מחזיק את רשימת הכתובות?" },
      body: {
        en: `<p>In a static world you write <code>10.0.3.17:8080</code> in a config file and forget about it. With autoscaling groups, Kubernetes, spot instances and rolling deploys, an instance lives for minutes to days, and then its IP is given to somebody else. So discovery needs three parts: <strong>registration</strong> (who exists), <strong>health</strong> (who can take traffic) and <strong>lookup</strong> (how callers find them).</p>
<p>The first design question is who picks the instance, the caller or something in the middle:</p>
<table>
<tr><th></th><th>Client-side discovery</th><th>Server-side discovery</th></tr>
<tr><td>How</td><td>Client queries the registry, picks an instance, connects directly</td><td>Client calls a stable address (LB / VIP / proxy); it picks the instance</td></tr>
<tr><td>Examples</td><td>Eureka + Spring Cloud LoadBalancer, gRPC xDS (proxyless), Consul API in the client</td><td>AWS ALB/NLB target groups, Kubernetes ClusterIP via kube-proxy, sidecar proxy (Envoy)</td></tr>
<tr><td>Pros</td><td>No extra hop, smart LB (least-request, zone-aware)</td><td>Language-agnostic, clients stay dumb</td></tr>
<tr><td>Cons</td><td>A library per language, logic drifts between versions</td><td>Extra hop / component to scale and monitor</td></tr>
</table>
<p>A service mesh is a hybrid. The choice is made next to the client, but in a sidecar (or a proxy on the node) and not in your code.</p>
<p>The simplest lookup is one that every language already has, so let's start there.</p>`,
        he: `<p>בעולם סטטי כותבים <code>10.0.3.17:8080</code> בקובץ config ושוכחים מזה. עם autoscaling groups, Kubernetes, spot instances ו-rolling deploys, instance חי מדקות עד ימים, ואז ה-IP שלו עובר למישהו אחר. לכן discovery צריך שלושה חלקים: <strong>registration</strong> (מי קיים), <strong>health</strong> (מי יכול לקבל traffic) ו-<strong>lookup</strong> (איך מי שקורא מוצא אותם).</p>
<p>שאלת התכנון הראשונה היא מי בוחר את ה-instance, מי שקורא או משהו באמצע:</p>
<table>
<tr><th></th><th>Discovery בצד הלקוח</th><th>Discovery בצד השרת</th></tr>
<tr><td>איך</td><td>הלקוח שואל את ה-registry, בוחר instance, ומתחבר ישירות</td><td>הלקוח קורא לכתובת יציבה (LB / VIP / proxy); היא בוחרת את ה-instance</td></tr>
<tr><td>דוגמאות</td><td>Eureka + Spring Cloud LoadBalancer, gRPC xDS (proxyless), Consul API בתוך הלקוח</td><td>target groups של AWS ALB/NLB, ClusterIP של Kubernetes דרך kube-proxy, sidecar proxy (Envoy)</td></tr>
<tr><td>יתרונות</td><td>בלי hop נוסף, LB חכם (least-request, מודע ל-zone)</td><td>לא תלוי שפה, הלקוחות נשארים "טיפשים"</td></tr>
<tr><td>חסרונות</td><td>ספרייה לכל שפה, הלוגיקה מתפצלת בין גרסאות</td><td>hop / רכיב נוסף שצריך לעשות לו scale ומוניטורינג</td></tr>
</table>
<p>Service mesh הוא היברידי. הבחירה נעשית ליד הלקוח, אבל ב-sidecar (או ב-proxy על ה-node) ולא בקוד שלך.</p>
<p>ה-lookup הפשוט ביותר הוא זה שכבר קיים בכל שפה, אז נתחיל ממנו.</p>`
      }
    },
    {
      h: { en: "DNS, and why the old address lives on", he: "DNS, ולמה הכתובת הישנה ממשיכה לחיות" },
      body: {
        en: `<p>Every language can resolve a name, so DNS works everywhere. But it was designed for records that change once a day, not every 30 seconds. That leads to five traps, and our Java service fell into at least one of them:</p>
<ul>
<li><strong>The TTL is a request, not a guarantee.</strong> Resolvers, OS caches (nscd, systemd-resolved) and language runtimes may keep a record longer.</li>
<li><strong>The JVM has its own cache.</strong> <code>networkaddress.cache.ttl</code> is 30 s by default in modern JDKs, but <em>forever</em> when a security manager is installed (older app servers). Negative answers are cached for 10 s (<code>networkaddress.cache.negative.ttl</code>). AWS recommends 60 s or less.</li>
<li><strong>Connection pools ignore DNS.</strong> Once a keep-alive or gRPC (HTTP/2) connection is open, the client never resolves the name again. New instances get no traffic, and removed ones keep getting it until the TCP connection breaks. The fix is a maximum age for connections (<code>MAX_CONNECTION_AGE</code> on gRPC servers, max-lifetime in the pool).</li>
<li><strong>Plain DNS knows nothing about health.</strong> A record stays until someone removes it. Route 53 health checks and Consul DNS fill this gap.</li>
<li><strong>The answer has a size limit.</strong> Classic DNS over UDP is limited to 512 bytes without EDNS0. A large set of A records is truncated, and clients see only part of it.</li>
</ul>
<p>You can fix the JVM cache with one line at startup. After it, <code>dig</code> shows what DNS itself answers, and the number 30 is the remaining TTL:</p>
<pre># JVM: set once at startup (or in $JAVA_HOME/conf/security/java.security)
java.security.Security.setProperty("networkaddress.cache.ttl", "30");

$ dig +noall +answer orders.internal.acme.io
orders.internal.acme.io. 30 IN A 10.0.1.14
orders.internal.acme.io. 30 IN A 10.0.2.31</pre>
<p>If <code>dig</code> shows the new addresses and the service still calls the old ones, the problem is in the client, in its cache or its open connections.</p>
<blockquote>⚠️ Production tip: in Kubernetes, the default <code>ndots:5</code> means that <code>api.stripe.com</code> is first tried as <code>api.stripe.com.prod.svc.cluster.local</code>, <code>...svc.cluster.local</code> and <code>...cluster.local</code>. That's 3 or more wasted queries for each lookup. Use an FQDN with a trailing dot, or lower ndots, in services that call the outside world a lot.</blockquote>
<p>What DNS is missing most is health. The next tools were built around it.</p>`,
        he: `<p>כל שפה יודעת לעשות resolve לשם, ולכן DNS עובד בכל מקום. אבל הוא תוכנן לרשומות שמשתנות פעם ביום, לא כל 30 שניות. מזה נובעות חמש מלכודות, ושירות ה-Java שלנו נפל לפחות באחת מהן:</p>
<ul>
<li><strong>ה-TTL הוא בקשה, לא הבטחה.</strong> Resolvers, caches של מערכת ההפעלה (nscd, systemd-resolved) ו-runtimes של שפות עלולים להחזיק רשומה יותר זמן.</li>
<li><strong>ל-JVM יש cache משלו.</strong> <code>networkaddress.cache.ttl</code> הוא 30 שניות כברירת מחדל ב-JDKs מודרניים, אבל <em>לנצח</em> כשמותקן security manager (app servers ישנים). תשובות שליליות נשמרות 10 שניות (<code>networkaddress.cache.negative.ttl</code>). AWS ממליצים על 60 שניות או פחות.</li>
<li><strong>Connection pools מתעלמים מ-DNS.</strong> ברגע שחיבור keep-alive או gRPC (HTTP/2) פתוח, הלקוח לא עושה שוב resolve לשם. Instances חדשים לא מקבלים traffic, ואלה שהוסרו ממשיכים לקבל עד שחיבור ה-TCP נשבר. התיקון הוא גיל מקסימלי לחיבור (<code>MAX_CONNECTION_AGE</code> בשרתי gRPC, או max-lifetime ב-pool).</li>
<li><strong>DNS רגיל לא יודע כלום על health.</strong> רשומה נשארת עד שמישהו מוחק אותה. Health checks של Route 53 ו-Consul DNS ממלאים את הפער.</li>
<li><strong>לתשובה יש מגבלת גודל.</strong> DNS קלאסי מעל UDP מוגבל ל-512 בתים בלי EDNS0. סט גדול של A records נחתך, והלקוחות רואים רק חלק ממנו.</li>
</ul>
<p>את ה-cache של ה-JVM מתקנים בשורה אחת בעלייה. אחריה, <code>dig</code> מראה מה ה-DNS עצמו עונה, והמספר 30 הוא ה-TTL שנשאר:</p>
<pre># JVM: set once at startup (or in $JAVA_HOME/conf/security/java.security)
java.security.Security.setProperty("networkaddress.cache.ttl", "30");

$ dig +noall +answer orders.internal.acme.io
orders.internal.acme.io. 30 IN A 10.0.1.14
orders.internal.acme.io. 30 IN A 10.0.2.31</pre>
<p>אם <code>dig</code> מראה את הכתובות החדשות והשירות עדיין פונה לישנות, הבעיה היא בלקוח: ב-cache שלו או בחיבורים הפתוחים שלו.</p>
<blockquote>⚠️ טיפ לפרודקשן: ב-Kubernetes, ברירת המחדל <code>ndots:5</code> אומרת ש-<code>api.stripe.com</code> נבדק קודם כ-<code>api.stripe.com.prod.svc.cluster.local</code>, כ-<code>...svc.cluster.local</code> וכ-<code>...cluster.local</code>. אלה 3 שאילתות מבוזבזות ויותר לכל lookup. בשירותים שקוראים הרבה החוצה, השתמש ב-FQDN עם נקודה בסוף או הורד את ה-ndots.</blockquote>
<p>מה שהכי חסר ל-DNS הוא health. הכלים הבאים נבנו סביבו.</p>`
      }
    },
    {
      h: { en: "A registry that checks health: Consul and Eureka", he: "Registry שבודק health: Consul ו-Eureka" },
      body: {
        en: `<p>In <strong>Consul</strong>, a Raft cluster of 3 or 5 servers holds the <strong>catalog</strong>. An agent on every node registers the local services and runs their <strong>health checks</strong> (HTTP, TCP, gRPC, TTL or a script). Queries return only the instances that pass. You ask through an HTTP API, or through a built-in <strong>DNS interface</strong> on port 8600.</p>
<p>This is a service definition with a check, followed by the two ways to ask who is healthy:</p>
<pre>service {
  name = "orders"
  port = 8080
  tags = ["v2"]
  check {
    http     = "http://localhost:8080/healthz"
    interval = "10s"
    timeout  = "2s"
    deregister_critical_service_after = "1m"
  }
}

$ dig @127.0.0.1 -p 8600 orders.service.consul SRV +short
1 1 8080 0a000114.addr.dc1.consul.
1 1 8080 0a00021f.addr.dc1.consul.

$ curl -s 'localhost:8500/v1/health/service/orders?passing' | jq '.[].Service.Address'</pre>
<p>The SRV answer includes the port as well as the address, and an instance that has failed its check simply isn't there. After a minute in a critical state, it's removed from the catalog altogether.</p>
<p>Consul's DNS answers for services have a TTL of 0 by default, so nobody caches them. That's accurate, but it puts every lookup on the agent. For hot paths, tune <code>dns_config.service_ttl</code>.</p>
<p><strong>Eureka</strong> (from Netflix, used in Spring Cloud) works differently: the instances report by themselves. Each one registers and sends a heartbeat every <strong>30 s</strong>, and its lease expires after <strong>90 s</strong> without one. The clients keep a copy of the registry and refresh it every 30 s. Add these up, and in the worst case a dead instance is still handed out for ~2-3 minutes, so the client must retry on another instance.</p>
<p>What if a network problem hides many instances at once? Eureka then enters <strong>self-preservation mode</strong>. When heartbeats drop sharply (more than ~15% missing, typical of a network partition), it stops expiring instances and keeps the registry. It prefers availability (AP) over accuracy.</p>
<p>In Kubernetes you usually install neither of these, because the platform does the same job.</p>`,
        he: `<p>ב-<strong>Consul</strong>, cluster של Raft עם 3 או 5 שרתים מחזיק את ה-<strong>catalog</strong>. Agent על כל node רושם את השירותים המקומיים ומריץ את ה-<strong>health checks</strong> שלהם (HTTP, TCP, gRPC, TTL או script). שאילתות מחזירות רק instances שעוברים את הבדיקה. שואלים דרך HTTP API, או דרך <strong>DNS interface</strong> מובנה בפורט 8600.</p>
<p>זאת הגדרה של שירות עם בדיקה, ואחריה שתי הדרכים לשאול מי בריא:</p>
<pre>service {
  name = "orders"
  port = 8080
  tags = ["v2"]
  check {
    http     = "http://localhost:8080/healthz"
    interval = "10s"
    timeout  = "2s"
    deregister_critical_service_after = "1m"
  }
}

$ dig @127.0.0.1 -p 8600 orders.service.consul SRV +short
1 1 8080 0a000114.addr.dc1.consul.
1 1 8080 0a00021f.addr.dc1.consul.

$ curl -s 'localhost:8500/v1/health/service/orders?passing' | jq '.[].Service.Address'</pre>
<p>תשובת ה-SRV כוללת גם את הפורט וגם את הכתובת, ו-instance שנכשל בבדיקה פשוט לא מופיע בה. אחרי דקה במצב critical הוא גם נמחק מה-catalog.</p>
<p>תשובות ה-DNS של Consul לשירותים מגיעות כברירת מחדל עם TTL 0, ולכן אף אחד לא שומר אותן ב-cache. זה מדויק, אבל שם כל lookup על ה-agent. למסלולים חמים, כוונן את <code>dns_config.service_ttl</code>.</p>
<p><strong>Eureka</strong> (מבית Netflix, נפוץ ב-Spring Cloud) עובד אחרת: ה-instances מדווחים בעצמם. כל אחד נרשם ושולח heartbeat כל <strong>30 שניות</strong>, וה-lease שלו פג אחרי <strong>90 שניות</strong> בלי heartbeat. הלקוחות מחזיקים עותק של ה-registry ומרעננים אותו כל 30 שניות. ביחד, במקרה הגרוע instance מת עדיין מחולק בערך 2-3 דקות, ולכן הלקוח חייב לעשות retry ל-instance אחר.</p>
<p>ומה אם בעיית רשת מסתירה הרבה instances בבת אחת? אז Eureka נכנס ל-<strong>self-preservation mode</strong>. כשה-heartbeats צונחים בחדות (יותר מ-15% חסרים בערך, טיפוסי ל-network partition), הוא מפסיק להפקיע instances ושומר על ה-registry. הוא מעדיף זמינות (AP) על פני דיוק.</p>
<p>ב-Kubernetes בדרך כלל לא מתקינים אף אחד מהם, כי הפלטפורמה עושה את אותה עבודה.</p>`
      }
    },
    {
      h: { en: "Kubernetes does it for you", he: "Kubernetes עושה את זה בשבילך" },
      body: {
        en: `<p>Here registration is automatic. The EndpointSlice controller watches the Pods that match a Service's selector, and lists those whose <strong>readiness probe</strong> passes. On every node, kube-proxy (iptables / IPVS / nftables) or the eBPF programs of Cilium map the ClusterIP to Pod IPs. CoreDNS answers <code>orders.prod.svc.cluster.local</code> with that ClusterIP, so the caller never sees the addresses change.</p>
<p>You can look at the registry directly. The first command shows the addresses, and the second shows a Pod that is on its way out:</p>
<pre>$ kubectl get endpointslices -n prod -l kubernetes.io/service-name=orders
NAME           ADDRESSTYPE   PORTS   ENDPOINTS                      AGE
orders-7xk2p   IPv4          8080    10.0.1.14,10.0.2.31,10.0.3.9   12d

$ kubectl get endpointslice orders-7xk2p -n prod -o yaml | grep -A3 conditions
  conditions:
    ready: false
    serving: true
    terminating: true      # pod is shutting down, draining</pre>
<p>The Pod in the second output isn't <code>ready</code>, so it gets no new traffic, but it's still <code>serving</code> the requests it has while it's <code>terminating</code>. An EndpointSlice holds up to 100 endpoints by default. A Service with 5,000 Pods therefore updates small slices, and doesn't push one giant Endpoints object to every node.</p>
<p>Sometimes the caller does need the real addresses. A <strong>headless Service</strong> (<code>clusterIP: None</code>) has no VIP, and DNS returns the Pod IPs, one A record per ready Pod. With a StatefulSet each Pod also gets a stable name, such as <code>kafka-0.kafka.prod.svc.cluster.local</code>. This is used for databases, Kafka and Cassandra, and for client-side balancing of gRPC, which otherwise sticks to one Pod behind a ClusterIP. This is one for Kafka:</p>
<pre>apiVersion: v1
kind: Service
metadata: { name: kafka, namespace: prod }
spec:
  clusterIP: None
  selector: { app: kafka }
  ports: [{ name: broker, port: 9092 }]
  publishNotReadyAddresses: true   # peers must find each other before ready</pre>
<p>The last line is there because the brokers have to find each other before any of them is ready.</p>
<p>Even here there's a delay between "the Pod is gone" and "everybody knows". The last section is about that delay.</p>`,
        he: `<p>כאן ה-registration אוטומטי. ה-EndpointSlice controller עוקב אחרי ה-Pods שמתאימים ל-selector של ה-Service, ורושם את אלה שה-<strong>readiness probe</strong> שלהם עובר. על כל node, ה-kube-proxy (iptables / IPVS / nftables) או תוכניות ה-eBPF של Cilium ממפים את ה-ClusterIP לכתובות של ה-Pods. CoreDNS עונה על <code>orders.prod.svc.cluster.local</code> עם ה-ClusterIP הזה, ולכן מי שקורא לא רואה שהכתובות מתחלפות.</p>
<p>אפשר להסתכל על ה-registry ישירות. הפקודה הראשונה מראה את הכתובות, והשנייה מראה Pod שנמצא בדרך החוצה:</p>
<pre>$ kubectl get endpointslices -n prod -l kubernetes.io/service-name=orders
NAME           ADDRESSTYPE   PORTS   ENDPOINTS                      AGE
orders-7xk2p   IPv4          8080    10.0.1.14,10.0.2.31,10.0.3.9   12d

$ kubectl get endpointslice orders-7xk2p -n prod -o yaml | grep -A3 conditions
  conditions:
    ready: false
    serving: true
    terminating: true      # pod is shutting down, draining</pre>
<p>ה-Pod בפלט השני לא <code>ready</code>, ולכן הוא לא מקבל traffic חדש, אבל הוא עדיין <code>serving</code> את הבקשות שכבר יש לו בזמן שהוא <code>terminating</code>. כל EndpointSlice מחזיק עד 100 endpoints כברירת מחדל. לכן Service עם 5,000 Pods מעדכן slices קטנים, ולא דוחף אובייקט Endpoints ענק לכל node.</p>
<p>לפעמים מי שקורא כן צריך את הכתובות האמיתיות. ל-<strong>headless Service</strong> (<code>clusterIP: None</code>) אין VIP, וה-DNS מחזיר את כתובות ה-Pods, A record אחד לכל Pod שהוא ready. עם StatefulSet כל Pod מקבל גם שם יציב, כמו <code>kafka-0.kafka.prod.svc.cluster.local</code>. משתמשים בזה לדאטהבייסים, ל-Kafka ול-Cassandra, וגם ל-load balancing של gRPC בצד הלקוח, שאחרת נצמד ל-Pod אחד מאחורי ClusterIP. כך זה נראה ל-Kafka:</p>
<pre>apiVersion: v1
kind: Service
metadata: { name: kafka, namespace: prod }
spec:
  clusterIP: None
  selector: { app: kafka }
  ports: [{ name: broker, port: 9092 }]
  publishNotReadyAddresses: true   # peers must find each other before ready</pre>
<p>השורה האחרונה נמצאת שם כי ה-brokers צריכים למצוא זה את זה לפני שמישהו מהם ready.</p>
<p>גם כאן יש עיכוב בין "ה-Pod איננו" לבין "כולם יודעים". החלק האחרון עוסק בעיכוב הזה.</p>`
      }
    },
    {
      h: { en: "Pushing updates, and the outages that remain", he: "לדחוף עדכונים, והתקלות שעדיין נשארות" },
      body: {
        en: `<p>All the lookups so far ask a question and keep the answer. A mesh turns this around and pushes. <strong>xDS</strong> is Envoy's family of discovery APIs: LDS (listeners), RDS (routes), CDS (clusters) and <strong>EDS</strong> (endpoints). Istiod (or Consul; Linkerd's destination service does it in its own protocol) watches Kubernetes or another registry, and <em>pushes</em> each change to every proxy over a long-lived gRPC stream. There's no polling and no DNS TTL. gRPC clients can also speak xDS directly ("proxyless").</p>
<p>You can ask one proxy which endpoints it knows. Look at the OUTLIER CHECK column:</p>
<pre>$ istioctl proxy-config endpoints deploy/checkout -n prod --cluster "outbound|8080||orders.prod.svc.cluster.local"
ENDPOINT          STATUS      OUTLIER CHECK   CLUSTER
10.0.1.14:8080    HEALTHY     OK              outbound|8080||orders.prod...
10.0.2.31:8080    HEALTHY     EJECTED         outbound|8080||orders.prod...</pre>
<p>The second endpoint is registered and healthy, but this proxy has <code>EJECTED</code> it because calls to it kept failing.</p>
<p><strong>AWS Cloud Map</strong> is a registry for resources of ECS, EKS, EC2 and Lambda. Its namespaces are public DNS, private DNS (Route 53 records) or HTTP only, where you query the <code>DiscoverInstances</code> API and avoid DNS caching. ECS Service Connect is built on it. Health comes from Route 53 health checks (public) or from a custom status that your code reports.</p>
<p>In all of these systems, the real outages come from <strong>stale endpoints</strong>:</p>
<ul>
<li><strong>A race at termination</strong>: a Pod gets SIGTERM and exits while kube-proxy on other nodes still routes to it, so every deploy produces 502s. Add <code>preStop: sleep 5-10</code>, keep serving during the drain, and respect <code>terminationGracePeriodSeconds</code>.</li>
<li><strong>A zombie registration</strong>: the process is deadlocked, but the agent's TCP check passes. A health check must exercise the app (HTTP <code>/healthz</code> through the request path), not only the port.</li>
<li><strong>A deregistration that never happens</strong>: a VM is killed without cleanup, and its entry stays until the TTL or lease expires (90 s in Eureka, <code>deregister_critical_service_after</code> in Consul).</li>
<li><strong>A reused IP</strong>: a stale cache points to an IP that now belongs to a <em>different</em> service. With mTLS and identity checks the call fails safely. Without them, you may write to the wrong system.</li>
<li><strong>The registry itself is down</strong>: clients must keep the last list they know (as the Eureka client cache and Envoy do) and not empty it. Fail static, not fail closed.</li>
</ul>
<blockquote>💡 Real world: between "the instance died" and "the registry noticed" there's always a window. Outlier detection (Envoy ejects an endpoint after N consecutive 5xx) together with retries to a different host covers it. Discovery is eventually consistent, so your clients must be resilient.</blockquote>
<p>Back to the Java service that called the old machines for three hours. DNS did its job. The client held on to an old answer, in its cache or in its connections, and nobody told it to let go. When you choose a discovery mechanism, ask how a caller finds out that an address is dead, and how long that takes. To continue, read <a href="#/lesson/service-discovery-deep">service discovery in depth</a>, and <a href="#/lesson/arch-resilience">resilience patterns</a> for the retries that cover the window.</p>`,
        he: `<p>כל שיטות ה-lookup עד עכשיו שואלות שאלה ושומרות את התשובה. Mesh הופך את זה ודוחף. <strong>xDS</strong> היא משפחת ה-APIs של Envoy ל-discovery: LDS (listeners), RDS (routes), CDS (clusters) ו-<strong>EDS</strong> (endpoints). Istiod (או Consul; ה-destination service של Linkerd עושה את זה בפרוטוקול משלו) עוקב אחרי Kubernetes או registry אחר, ו<em>דוחף</em> כל שינוי לכל proxy על stream של gRPC שנשאר פתוח. אין polling ואין DNS TTL. גם לקוחות gRPC יכולים לדבר xDS ישירות ("proxyless").</p>
<p>אפשר לשאול proxy אחד אילו endpoints הוא מכיר. הסתכל על העמודה OUTLIER CHECK:</p>
<pre>$ istioctl proxy-config endpoints deploy/checkout -n prod --cluster "outbound|8080||orders.prod.svc.cluster.local"
ENDPOINT          STATUS      OUTLIER CHECK   CLUSTER
10.0.1.14:8080    HEALTHY     OK              outbound|8080||orders.prod...
10.0.2.31:8080    HEALTHY     EJECTED         outbound|8080||orders.prod...</pre>
<p>ה-endpoint השני רשום ובריא, אבל ה-proxy הזה סימן אותו <code>EJECTED</code>, כי הקריאות אליו נכשלו שוב ושוב.</p>
<p><strong>AWS Cloud Map</strong> הוא registry ל-resources של ECS, EKS, EC2 ו-Lambda. ה-namespaces שלו הם DNS ציבורי, DNS פרטי (רשומות Route 53) או HTTP בלבד, ואז שואלים את ה-API <code>DiscoverInstances</code> ונמנעים מ-DNS caching. ECS Service Connect בנוי עליו. ה-health מגיע מ-health checks של Route 53 (ציבורי) או מסטטוס מותאם שהקוד שלך מדווח.</p>
<p>בכל המערכות האלה, התקלות האמיתיות באות מ-<strong>endpoints ישנים</strong>:</p>
<ul>
<li><strong>מרוץ בסיום</strong>: Pod מקבל SIGTERM ויוצא בזמן ש-kube-proxy על nodes אחרים עדיין מנתב אליו, ולכן כל deploy מייצר 502. הוסף <code>preStop: sleep 5-10</code>, המשך לשרת בזמן ה-drain, וכבד את <code>terminationGracePeriodSeconds</code>.</li>
<li><strong>רישום זומבי</strong>: התהליך ב-deadlock, אבל ה-TCP check של ה-agent עובר. Health check צריך להפעיל את האפליקציה (HTTP <code>/healthz</code> שעובר במסלול הבקשה), ולא רק את הפורט.</li>
<li><strong>Deregistration שלא קורה</strong>: VM נהרג בלי ניקוי, והרשומה שלו נשארת עד שה-TTL או ה-lease פג (90 שניות ב-Eureka, <code>deregister_critical_service_after</code> ב-Consul).</li>
<li><strong>IP ממוחזר</strong>: cache ישן מצביע על IP ששייך עכשיו לשירות <em>אחר</em>. עם mTLS ובדיקת identity הקריאה נכשלת בבטחה. בלעדיהם, אתה עלול לכתוב למערכת הלא נכונה.</li>
<li><strong>ה-registry עצמו נפל</strong>: הלקוחות צריכים לשמור את הרשימה האחרונה שהם מכירים (כמו ה-cache של לקוח Eureka וכמו Envoy) ולא לרוקן אותה. כלומר fail static, לא fail closed.</li>
</ul>
<blockquote>💡 מהשטח: בין "ה-instance מת" לבין "ה-registry שם לב" תמיד יש חלון. Outlier detection (Envoy מוציא endpoint אחרי N שגיאות 5xx ברצף) יחד עם retries ל-host אחר מכסים אותו. Discovery הוא eventually consistent, ולכן הלקוחות שלך חייבים להיות עמידים.</blockquote>
<p>נחזור לשירות ה-Java שפנה למכונות הישנות שלוש שעות. ה-DNS עשה את שלו. הלקוח נצמד לתשובה ישנה, ב-cache או בחיבורים שלו, ואף אחד לא אמר לו לשחרר. כשאתה בוחר מנגנון discovery, שאל איך מי שקורא מגלה שכתובת מתה, וכמה זמן זה לוקח. משם המשך אל <a href="#/lesson/service-discovery-deep">service discovery לעומק</a>, ואל <a href="#/lesson/arch-resilience">תבניות resilience</a> בשביל ה-retries שמכסים את החלון.</p>`
      }
    }
  ],
  diagram: "        register + health checks\n[orders pod/VM] ---------------------> [Registry: Consul / k8s API+EndpointSlices / Eureka / Cloud Map]\n                                               |                     |\n                              DNS (TTL!)  -----+                     +----- push (xDS EDS)\n                                  |                                         |\n[client A: resolves name, caches IPs]                    [Envoy sidecar: live endpoint list]\n                                                                            |\n                                                         [client B -> localhost -> healthy pod]",
  handsOn: [
    { cmd: "kubectl get endpointslices -A -l kubernetes.io/service-name=kube-dns -o wide", what: { en: "See the real pod IPs behind a Service and their readiness.", he: "לראות את כתובות ה-pods האמיתיות מאחורי Service ואת ה-readiness שלהן." } },
    { cmd: "kubectl run -it --rm dns --image=busybox:1.36 --restart=Never -- nslookup kafka.prod.svc.cluster.local", what: { en: "Compare a normal Service (one ClusterIP) with a headless one (one A record per pod).", he: "להשוות Service רגיל (ClusterIP אחד) ל-headless (A record לכל pod)." } },
    { cmd: "consul agent -dev & consul services register -name=web -port=8080 && dig @127.0.0.1 -p 8600 web.service.consul SRV", what: { en: "Run a dev Consul agent, register a service and query it via the DNS interface.", he: "להריץ Consul agent במצב dev, לרשום שירות ולשאול עליו דרך ה-DNS interface." } },
    { cmd: "java -XshowSettings:properties -version 2>&1 | grep -i security; grep -n networkaddress $JAVA_HOME/conf/security/java.security", what: { en: "Find your JVM's DNS cache TTL settings.", he: "למצוא את הגדרות ה-TTL של DNS cache ב-JVM שלך." } }
  ],
  mnemonic: {
    en: "Register, Check, Find — and never trust a cached IP: TTL lies, pools don't re-resolve, and dead pods still get traffic until someone drains them.",
    he: "Register, Check, Find — ואף פעם לא לסמוך על IP מה-cache: ה-TTL משקר, pools לא עושים resolve מחדש, ו-pods מתים עדיין מקבלים traffic עד שמישהו עושה להם drain."
  },
  pitfalls: [
    { en: "Health checks that only test the TCP port: deadlocked or dependency-broken instances stay registered and receive traffic.", he: "Health checks שבודקים רק את פורט ה-TCP: instances ב-deadlock או עם תלות שבורה נשארים רשומים ומקבלים traffic." },
    { en: "No preStop delay in Kubernetes: pods exit before every node's kube-proxy removes them, causing 502 spikes on each rollout.", he: "בלי השהיית preStop ב-Kubernetes: pods יוצאים לפני ש-kube-proxy בכל node מסיר אותם, וזה יוצר קפיצות של 502 בכל rollout." },
    { en: "gRPC through a ClusterIP: HTTP/2 multiplexes on one connection, so all requests go to one pod. Use a headless Service + client-side LB, or a mesh.", he: "gRPC דרך ClusterIP: HTTP/2 מרבב על חיבור אחד, אז כל הבקשות הולכות ל-pod אחד. משתמשים ב-headless Service + LB בצד הלקוח, או ב-mesh." },
    { en: "Assuming DNS TTL 30 means clients switch in 30 s — JVM caches, OS caches and long-lived connections can stretch it to hours.", he: "להניח ש-DNS TTL של 30 אומר שהלקוחות מתחלפים תוך 30 שניות — caches של JVM, של מערכת ההפעלה וחיבורים ארוכים יכולים למתוח את זה לשעות." }
  ],
  interview: [
    {
      q: { en: "Client-side vs server-side discovery — when would you choose each?", he: "Discovery בצד הלקוח מול בצד השרת — מתי תבחר בכל אחד?" },
      a: { en: "Server-side (LB, ClusterIP) for polyglot fleets and simple clients — the cost is an extra hop and an LB to scale. Client-side (or a mesh sidecar) when you need smarter balancing (least-request, zone-aware), long-lived gRPC connections spread across pods, or the lowest latency. A mesh gives client-side behavior without per-language libraries.", he: "בצד השרת (LB, ClusterIP) לצי רב-שפתי וללקוחות פשוטים — המחיר הוא hop נוסף ו-LB שצריך לעשות לו scale. בצד הלקוח (או sidecar של mesh) כשצריך איזון חכם יותר (least-request, מודע ל-zone), פיזור חיבורי gRPC ארוכים בין pods, או latency מינימלי. Mesh נותן התנהגות של צד לקוח בלי ספרייה לכל שפה." }
    },
    {
      q: { en: "Every deploy causes a short burst of 502s from the ingress. What's happening?", he: "כל deploy גורם לפרץ קצר של 502 מה-ingress. מה קורה?" },
      a: { en: "A termination race: on SIGTERM the pod exits immediately, but endpoint removal propagates asynchronously to ingress controllers and kube-proxy on every node. Requests still routed to the old IP fail. Add a preStop sleep (5-10 s), keep serving in-flight and new requests while draining, and make sure the readiness probe fails fast on shutdown.", he: "מרוץ בסיום: ב-SIGTERM ה-pod יוצא מיד, אבל ההסרה מה-endpoints מתפשטת אסינכרונית ל-ingress controllers ול-kube-proxy בכל node. בקשות שעדיין מנותבות ל-IP הישן נכשלות. מוסיפים preStop sleep (5-10 שניות), ממשיכים לשרת בקשות קיימות וחדשות בזמן ה-drain, ומוודאים שה-readiness probe נכשל מהר בכיבוי." }
    }
  ],
  quiz: [
    {
      q: { en: "What does a headless Kubernetes Service (clusterIP: None) return from DNS?", he: "מה Kubernetes Service מסוג headless (clusterIP: None) מחזיר ב-DNS?" },
      options: [
        { en: "A single virtual IP handled by kube-proxy", he: "IP וירטואלי אחד שמטופל ע\"י kube-proxy" },
        { en: "The IPs of the ready pods directly", he: "את כתובות ה-pods שהם ready ישירות" },
        { en: "The node IPs", he: "את כתובות ה-nodes" },
        { en: "An external load balancer hostname", he: "hostname של load balancer חיצוני" }
      ],
      answer: 1,
      explain: { en: "No VIP: DNS returns A records per ready pod (and stable per-pod names with StatefulSets) — useful for stateful peers and client-side gRPC balancing.", he: "בלי VIP: ה-DNS מחזיר A record לכל pod שהוא ready (ושמות יציבים לכל pod עם StatefulSets) — שימושי ל-peers עם state ול-balancing של gRPC בצד הלקוח." }
    },
    {
      q: { en: "You changed a DNS record with TTL 60, but a Java service keeps hitting the old IP for hours. Most likely reason?", he: "שינית רשומת DNS עם TTL 60, אבל שירות Java ממשיך לפנות ל-IP הישן שעות. מה הסיבה הסבירה?" },
      options: [
        { en: "DNS propagation always takes hours", he: "התפשטות DNS תמיד לוקחת שעות" },
        { en: "JVM DNS caching (forever with a security manager) and/or pooled keep-alive connections that never re-resolve", he: "DNS caching של ה-JVM (לנצח עם security manager) ו/או חיבורי keep-alive ב-pool שאף פעם לא עושים resolve מחדש" },
        { en: "The TTL is in minutes, not seconds", he: "ה-TTL הוא בדקות, לא בשניות" },
        { en: "CoreDNS is down", he: "CoreDNS למטה" }
      ],
      answer: 1,
      explain: { en: "Runtimes and connection pools can ignore TTL. Set networkaddress.cache.ttl and cap connection lifetime so clients re-resolve.", he: "Runtimes ו-connection pools יכולים להתעלם מה-TTL. מגדירים networkaddress.cache.ttl ומגבילים את חיי החיבור כדי שהלקוחות יעשו resolve מחדש." }
    },
    {
      q: { en: "Eureka suddenly sees 40% of heartbeats missing. What does self-preservation mode do?", he: "Eureka פתאום רואה ש-40% מה-heartbeats חסרים. מה עושה self-preservation mode?" },
      options: [
        { en: "Deregisters all missing instances immediately", he: "מוחק מיד את כל ה-instances החסרים" },
        { en: "Stops expiring instances, assuming a network problem rather than mass death", he: "מפסיק להפקיע instances, בהנחה שזו בעיית רשת ולא מוות המוני" },
        { en: "Shuts down the registry", he: "מכבה את ה-registry" },
        { en: "Switches clients to DNS", he: "מעביר את הלקוחות ל-DNS" }
      ],
      answer: 1,
      explain: { en: "Eureka is AP: wiping the registry during a partition would be worse than serving a few stale entries. Clients compensate with retries.", he: "Eureka הוא AP: למחוק את ה-registry בזמן partition היה גרוע יותר מלהגיש כמה רשומות ישנות. הלקוחות מפצים עם retries." }
    },
    {
      q: { en: "How do service mesh proxies learn about endpoint changes?", he: "איך ה-proxies של service mesh לומדים על שינויים ב-endpoints?" },
      options: [
        { en: "They poll DNS every TTL", he: "הם עושים polling ל-DNS כל TTL" },
        { en: "The control plane pushes updates over xDS (EDS) on a streaming gRPC connection", he: "ה-control plane דוחף עדכונים ב-xDS (EDS) על חיבור gRPC עם streaming" },
        { en: "They read /etc/hosts", he: "הם קוראים את /etc/hosts" },
        { en: "Each proxy scans the pod network", he: "כל proxy סורק את רשת ה-pods" }
      ],
      answer: 1,
      explain: { en: "Istiod/Consul watch the registry and push EDS updates to every Envoy, avoiding DNS TTL entirely; outlier detection covers the remaining gap.", he: "Istiod/Consul עוקבים אחרי ה-registry ודוחפים עדכוני EDS לכל Envoy, ועוקפים את ה-DNS TTL לגמרי; outlier detection מכסה את הפער שנשאר." }
    }
  ],
  playground: "lb",
  related: ["k8s-services", "net-dns", "net-load-balancing", "staff-service-mesh", "k8s-probes", "arch-resilience", "service-discovery-deep"]
});

/* ---------------- Glossary ---------------- */
[
  ["Auto-unseal", "cloud",
   "Vault mode where a cloud KMS or HSM decrypts the root key at startup, so Vault restarts without humans entering Shamir unseal key shares.",
   "מצב של Vault שבו KMS בענן או HSM מפענח את ה-root key בעלייה, כך ש-Vault עולה מחדש בלי שבני אדם יזינו חלקי unseal key של Shamir.",
   "cloud-secrets-management"],
  ["Secret zero", "cloud",
   "The bootstrap problem: the first credential a workload needs to fetch all other secrets. Solved with platform identity (k8s ServiceAccount, IAM role, OIDC), not another static secret.",
   "בעיית ה-bootstrap: ה-credential הראשון ש-workload צריך כדי להביא את כל שאר הסודות. פותרים אותה עם identity של הפלטפורמה (k8s ServiceAccount, IAM role, OIDC), לא עם עוד secret סטטי.",
   "cloud-secrets-management"],
  ["Secret scanning", "cloud",
   "Automated detection of credentials in code, history and artifacts (gitleaks, GitHub secret scanning); push protection blocks the push before it lands.",
   "זיהוי אוטומטי של credentials בקוד, בהיסטוריה וב-artifacts (gitleaks, GitHub secret scanning); push protection חוסם את ה-push לפני שהוא נכנס.",
   "cloud-secrets-management"],
  ["Landing zone", "cloud",
   "A pre-configured multi-account cloud foundation: org hierarchy, guardrail policies, central logging/security accounts, networking hub, SSO and account vending.",
   "תשתית ענן מוגדרת מראש עם הרבה accounts: היררכיית org, guardrail policies, accounts מרכזיים ל-logging ואבטחה, network hub, SSO ו-account vending.",
   "cloud-landing-zones"],
  ["SCP (Service Control Policy)", "cloud",
   "AWS Organizations policy that sets the maximum permissions for every principal in member accounts (root included). Never grants; only caps.",
   "Policy של AWS Organizations שקובע את ההרשאות המקסימליות לכל principal ב-member accounts (כולל root). אף פעם לא נותן הרשאה; רק מגביל.",
   "cloud-landing-zones"],
  ["Account vending", "cloud",
   "Automated creation of a new cloud account/subscription/project with the org baseline (guardrails, SSO, logging, network) applied, from a request or PR.",
   "יצירה אוטומטית של cloud account/subscription/project חדש עם ה-baseline של ה-org (guardrails, SSO, logging, רשת), מתוך בקשה או PR.",
   "cloud-landing-zones"],
  ["Kill switch", "architecture",
   "A long-lived ops flag that disables a risky or expensive feature instantly during incidents or overload, for graceful degradation.",
   "Ops flag ארוך-חיים שמכבה מיד פיצ'ר מסוכן או יקר בזמן incident או עומס, להתדרדרות מבוקרת.",
   "arch-feature-flags"],
  ["Consistent bucketing", "architecture",
   "Assigning users to rollout buckets with hash(flag_key + user_id) mod 100, so each user always gets the same variant and ramps only add users.",
   "שיוך משתמשים ל-buckets של rollout עם hash(flag_key + user_id) mod 100, כך שכל משתמש מקבל תמיד את אותו variant והגדלה רק מוסיפה משתמשים.",
   "arch-feature-flags"],
  ["xDS", "architecture",
   "Envoy's family of discovery APIs (LDS, RDS, CDS, EDS) through which a mesh control plane pushes listeners, routes, clusters and endpoints to proxies over gRPC streams.",
   "משפחת ה-APIs של Envoy ל-discovery (LDS, RDS, CDS, EDS) שדרכה ה-control plane של mesh דוחף listeners, routes, clusters ו-endpoints ל-proxies על streams של gRPC.",
   "arch-service-discovery"],
  ["Self-preservation mode", "architecture",
   "Eureka behavior: when heartbeats drop sharply (likely a network partition), it stops expiring instances instead of wiping the registry — availability over accuracy.",
   "התנהגות של Eureka: כשה-heartbeats צונחים בחדות (כנראה network partition), הוא מפסיק להפקיע instances במקום למחוק את ה-registry — זמינות על פני דיוק.",
   "arch-service-discovery"],
  ["Headless Service", "kubernetes",
   "A Kubernetes Service with clusterIP: None; DNS returns the ready pod IPs directly (stable per-pod names with StatefulSets) instead of a virtual IP.",
   "Service של Kubernetes עם clusterIP: None; ה-DNS מחזיר ישירות את כתובות ה-pods שהם ready (שמות יציבים לכל pod עם StatefulSets) במקום IP וירטואלי.",
   "arch-service-discovery"]
].forEach(([term, track, en, he, lesson]) => window.INFRA.glossary.push({ term, track, def: { en, he }, lesson }));

/* ---------------- Scenario ---------------- */
(function () {
  function t(en, he) { return { en: en, he: he }; }
  function c(enLabel, heLabel, next, score, enFb, heFb) {
    return { label: t(enLabel, heLabel), next: next, score: score, feedback: t(enFb, heFb) };
  }

  window.INFRA.scenarios.push({
    id: "leaked-aws-key",
    icon: "🕵️",
    title: t("A key baked into a public Docker image — and a quiet S3 download", "מפתח שנאפה לתוך Docker image ציבורי — והורדה שקטה מ-S3"),
    start: "s1",
    steps: {
      s1: {
        text: t("Tuesday 14:05. No cost spike, no outage. GuardDuty raises a finding on the analytics account, and almost at the same time a security researcher emails that your public Docker Hub image acme/report-worker contains AWS credentials.",
                "יום שלישי 14:05. אין קפיצה בעלויות, אין תקלה. GuardDuty מעלה finding על ה-account של analytics, וכמעט באותו זמן חוקר אבטחה שולח מייל שה-image הציבורי שלך ב-Docker Hub, acme/report-worker, מכיל AWS credentials."),
        data: `GuardDuty finding  severity: HIGH
  type: Exfiltration:S3/AnomalousBehavior
  principal: IAMUser/report-worker   accessKeyId: AKIAEXAMPLEREPORT01
  api: GetObject x 1,240   bucket: acme-customer-exports
  remoteIp: 45.83.x.x (AS: hosting provider, NL)   first seen 13:31 UTC`,
        choices: [
          c("Deactivate access key AKIAEXAMPLEREPORT01 right now (don't delete it yet)", "לבטל (deactivate) את ה-access key AKIAEXAMPLEREPORT01 עכשיו (לא למחוק עדיין)", "s2", 15,
            "Right: stop the bleeding first and keep the key ID so you can query logs by it.",
            "נכון: קודם עוצרים את הדימום ושומרים את מזהה המפתח כדי לחפש לפיו בלוגים."),
          c("Delete the image from Docker Hub first so nobody else can pull it", "קודם למחוק את ה-image מ-Docker Hub כדי שאף אחד אחר לא יוכל למשוך אותו", "s1b", -5,
            "The attacker already has the key — they're using it right now. Removing the image revokes nothing.",
            "לתוקף כבר יש את המפתח — הוא משתמש בו ממש עכשיו. מחיקת ה-image לא מבטלת כלום."),
          c("Watch for an hour to learn what the attacker is after", "לצפות שעה כדי להבין מה התוקף מחפש", "lose", -20,
            "Every minute is more customer data leaving. 'Observe the attacker' is for a mature SOC with containment ready, not for an open admin-ish key.",
            "כל דקה זה עוד מידע של לקוחות שיוצא. 'לצפות בתוקף' מתאים ל-SOC בוגר עם containment מוכן, לא למפתח פתוח עם הרשאות רחבות.")
        ]
      },
      s1b: {
        text: t("The image is gone, but GuardDuty keeps updating: GetObject count is now 2,010. The key is still active.",
                "ה-image נמחק, אבל GuardDuty ממשיך להתעדכן: מספר ה-GetObject עלה ל-2,010. המפתח עדיין פעיל."),
        choices: [
          c("Deactivate the key now", "לבטל את המפתח עכשיו", "s2", 5,
            "Late, but correct. Revocation is always step one.",
            "מאוחר, אבל נכון. Revoke הוא תמיד הצעד הראשון.")
        ]
      },
      s2: {
        text: t("Key is inactive and the GetObject calls stop. You pull CloudTrail for the key. Before the S3 reads, the attacker did a few things. What do you do?",
                "המפתח מבוטל וקריאות ה-GetObject נעצרות. אתה מושך את CloudTrail לפי המפתח. לפני הקריאות מ-S3, התוקף עשה כמה דברים. מה אתה עושה?"),
        data: `$ aws cloudtrail lookup-events --lookup-attributes \\
    AttributeKey=AccessKeyId,AttributeValue=AKIAEXAMPLEREPORT01 \\
    --query 'Events[].[EventTime,EventName]' --output text
13:29:12  GetCallerIdentity
13:29:40  ListBuckets
13:30:05  ListAttachedUserPolicies   (report-worker: AmazonS3FullAccess, IAMFullAccess)
13:30:51  CreateRole  name=lambda-metrics-sync  trust: arn:aws:iam::999988887777:root
13:30:58  AttachRolePolicy  AdministratorAccess
13:31:20  GetObject ... (x 2,010)`,
        choices: [
          c("Delete the backdoor role lambda-metrics-sync, then sweep the whole account/org for other new users, keys, roles and trust policies created by this key", "למחוק את ה-role הדלת האחורית lambda-metrics-sync, ואז לסרוק את כל ה-account/org ל-users, keys, roles ו-trust policies חדשים שהמפתח הזה יצר", "s3", 15,
            "Yes. A cross-account trust to an unknown account (999988887777) is persistence that survives revoking the original key.",
            "כן. Trust לחשבון לא מוכר (999988887777) הוא persistence ששורד את ביטול המפתח המקורי."),
          c("The key is revoked, so the incident is contained — move to the root cause", "המפתח בוטל, אז האירוע בשליטה — עוברים ל-root cause", "lose", -20,
            "The attacker can now assume lambda-metrics-sync with AdministratorAccess from their own account. You closed the front door and left the back door open.",
            "התוקף יכול עכשיו לעשות assume ל-lambda-metrics-sync עם AdministratorAccess מה-account שלו. סגרת את הדלת הראשית והשארת את האחורית פתוחה.")
        ]
      },
      s3: {
        text: t("Backdoor role removed; an org-wide Access Analyzer sweep finds nothing else external. How did the key end up in a public image?",
                "ה-role הדלת האחורית הוסר; סריקה של Access Analyzer בכל ה-org לא מוצאת עוד גישה חיצונית. איך המפתח הגיע ל-image ציבורי?"),
        data: `$ docker history --no-trunc acme/report-worker:2.3 | grep -i aws
<missing>  ENV AWS_ACCESS_KEY_ID=AKIAEXAMPLEREPORT01
<missing>  ENV AWS_SECRET_ACCESS_KEY=wJalr...REDACTED
# Dockerfile line 7, added 2023 "temporary, for local testing"
# image pushed by CI to docker.io/acme (repo visibility: public)`,
        choices: [
          c("Kill the IAM user model: run report-worker with an IAM role (IRSA / task role), add gitleaks + image secret scanning to CI, make the registry private", "לבטל את מודל ה-IAM user: להריץ את report-worker עם IAM role (IRSA / task role), להוסיף gitleaks וסריקת secrets ל-images ב-CI, ולהפוך את ה-registry לפרטי", "s4", 15,
            "You removed the class of bug, not just this instance: there's no long-lived key left to bake into anything.",
            "הסרת את סוג הבאג, לא רק את המקרה הזה: לא נשאר מפתח ארוך-חיים לאפות לתוך שום דבר."),
          c("Create a new access key for report-worker and pass it as a build arg instead", "ליצור access key חדש ל-report-worker ולהעביר אותו כ-build arg במקום", "s3b", -10,
            "Build args are recorded in image history too. Same leak, next quarter.",
            "Build args נרשמים גם הם בהיסטוריה של ה-image. אותה דליפה, ברבעון הבא.")
        ]
      },
      s3b: {
        text: t("A reviewer runs docker history on the new image and finds the key again, this time in a build arg. Back to the drawing board.",
                "reviewer מריץ docker history על ה-image החדש ומוצא את המפתח שוב, הפעם ב-build arg. חוזרים לשולחן השרטוטים."),
        choices: [
          c("Switch to an IAM role for the workload and add secret scanning in CI", "לעבור ל-IAM role ל-workload ולהוסיף סריקת secrets ב-CI", "s4", 5,
            "Good — workload identity means there's nothing to leak.",
            "טוב — workload identity אומר שאין מה שידלוף.")
        ]
      },
      s4: {
        text: t("Now the hard question. acme-customer-exports holds CSV exports with customer names, emails and invoice totals for ~180 EU customers' end users. S3 data events were enabled, so you know exactly which 2,010 objects were read.",
                "עכשיו השאלה הקשה. acme-customer-exports מכיל קבצי CSV עם שמות, מיילים וסכומי חשבוניות של משתמשי הקצה של כ-180 לקוחות באירופה. S3 data events היו מופעלים, אז אתה יודע בדיוק אילו 2,010 אובייקטים נקראו."),
        data: `$ athena> SELECT count(DISTINCT requestparameters) FROM cloudtrail_logs
          WHERE useridentity.accesskeyid='AKIAEXAMPLEREPORT01' AND eventname='GetObject';
2010
-- objects map to 63 customer tenants, ~410,000 personal records`,
        choices: [
          c("Escalate to security leadership, legal and the DPO now: this is a personal-data breach with a GDPR 72-hour notification clock", "להסלים עכשיו להנהלת האבטחה, ל-legal ול-DPO: זו פריצה של מידע אישי עם שעון של 72 שעות להודעה לפי GDPR", "s5", 15,
            "Correct. Engineers scope the facts; legal decides notification. The 72-hour clock started when you became aware.",
            "נכון. המהנדסים ממפים את העובדות; legal מחליט על ההודעה. שעון ה-72 שעות התחיל ברגע שנודע לך."),
          c("The files were only read, not deleted — no need to tell anyone outside engineering", "הקבצים רק נקראו, לא נמחקו — אין צורך לספר לאף אחד מחוץ להנדסה", "lose", -25,
            "Unauthorized access to personal data is a breach regardless of deletion. Hiding it turns an incident into a legal and trust catastrophe.",
            "גישה לא מורשית למידע אישי היא פריצה בלי קשר למחיקה. הסתרה הופכת incident לאסון משפטי ואסון אמון.")
        ]
      },
      s5: {
        text: t("Customers are notified with precise scope thanks to your data events. In the postmortem, which guardrail do you push org-wide first?",
                "הלקוחות מקבלים הודעה עם scope מדויק בזכות ה-data events. ב-postmortem, איזה guardrail אתה דוחף ראשון לכל ה-org?"),
        choices: [
          c("Eliminate IAM users with access keys (SCP denying iam:CreateAccessKey outside break-glass, SSO for humans, roles for workloads) plus push protection and registry scanning", "לחסל IAM users עם access keys (SCP שחוסם iam:CreateAccessKey מחוץ ל-break-glass, SSO לבני אדם, roles ל-workloads) ובנוסף push protection וסריקת registry", "win", 15,
            "This removes the whole category: no long-lived keys means nothing to bake into images, repos or logs.",
            "זה מעלים את כל הקטגוריה: בלי מפתחות ארוכי-חיים אין מה לאפות לתוך images, ריפואים או לוגים."),
          c("A wiki page reminding developers not to put keys in Dockerfiles", "דף wiki שמזכיר למפתחים לא לשים מפתחות ב-Dockerfiles", "win", 0,
            "Better than nothing, but policies enforced by machines beat reminders read by humans. The next leak is a matter of time.",
            "עדיף מכלום, אבל policies שנאכפות ע\"י מכונות מנצחות תזכורות שבני אדם קוראים. הדליפה הבאה היא רק עניין של זמן.")
        ]
      },
      win: {
        text: t("Contained in 22 minutes, persistence removed, root cause eliminated, breach handled transparently. The key that leaked no longer exists — and neither does the pattern that created it.",
                "בשליטה תוך 22 דקות, ה-persistence הוסר, ה-root cause חוסל, והפריצה טופלה בשקיפות. המפתח שדלף כבר לא קיים — וגם לא הדפוס שיצר אותו."),
        end: "win"
      },
      lose: {
        text: t("Weeks later, the attacker returns through the access you left open — or a regulator learns about the breach from someone else. Revoke first, hunt persistence, scope the data, escalate early.",
                "כמה שבועות אחר כך התוקף חוזר דרך הגישה שהשארת פתוחה — או ש-regulator שומע על הפריצה ממישהו אחר. קודם revoke, לצוד persistence, למפות את המידע, ולהסלים מוקדם."),
        end: "lose"
      }
    },
    lessons: ["cloud-secrets-management", "cloud-iam-security", "cloud-landing-zones", "staff-zero-trust-secrets"]
  });
})();
