/* Principal Engineer Playbook — v3: applied crypto & PKI, network isolation, tenant isolation, data security. */
window.INFRA = window.INFRA || { lessons: [], glossary: [], scenarios: [] };

/* ------------------------------------------------------------------ */
INFRA.lessons.push({
  id: "pr-applied-crypto-pki",
  track: "principal",
  order: 90,
  icon: "🔐",
  level: 3,
  minutes: 18,
  title: { en: "Applied Cryptography & PKI for Engineers", he: "קריפטוגרפיה שימושית ו-PKI למהנדסים" },
  tldr: {
    en: "Use AEAD (AES-GCM / ChaCha20-Poly1305) for data, ECDHE for forward secrecy, envelope encryption with a KMS for keys, short-lived certificates issued by automation, and signatures for integrity — and never invent any of it yourself.",
    he: "משתמשים ב-AEAD (AES-GCM / ChaCha20-Poly1305) לנתונים, ב-ECDHE בשביל forward secrecy, ב-envelope encryption עם KMS למפתחות, בתעודות קצרות-חיים שמונפקות באוטומציה, ובחתימות לשלמות — ואף פעם לא ממציאים שום חלק מזה לבד."
  },
  intro: {
    en: `<p>A customer's security questionnaire lands on your desk: "Is our data encrypted? Who can read it? What happens if your server's key is stolen?" You know the disks are encrypted and the site has a padlock. You also have a feeling that this isn't what they asked.</p>
<p>You don't need the mathematics to answer well. You need to know which tool does which job, and what each one doesn't protect. We'll encrypt one value, agree on a key over an open network, keep keys in a KMS, and prove identity with certificates and signatures. By the end you'll be able to answer all three questions.</p>`,
    he: `<p>שאלון אבטחה של לקוח נוחת אצלך: "המידע שלנו מוצפן? מי יכול לקרוא אותו? מה קורה אם גונבים את המפתח של השרת?" אתה יודע שהדיסקים מוצפנים ושיש לאתר מנעול בדפדפן. יש לך גם הרגשה שלא על זה הם שאלו.</p>
<p>לא צריך את המתמטיקה כדי לענות טוב. צריך לדעת איזה כלי עושה איזו עבודה, ועל מה כל אחד לא מגן. נצפין ערך אחד, נסכים על מפתח מעל רשת פתוחה, נשמור מפתחות ב-KMS, ונוכיח זהות עם תעודות וחתימות. בסוף תוכל לענות על שלוש השאלות.</p>`
  },
  analogy: {
    en: "Symmetric encryption is a safe with one key — fast, but you must somehow hand the key to the other person. Asymmetric is a mailbox: anyone can drop a letter through the slot (public key), only you open it (private key). ECDHE is two people mixing paint colors in public and both ending with the same secret color that nobody watching can reproduce — and they throw the brushes away after the call (forward secrecy). Envelope encryption is a hotel: each room has its own key (data key), and all room keys sit in the manager's safe (KMS) that never leaves the building. A certificate is a passport: a trusted government (CA) vouches that this face (public key) belongs to this name (domain), with an expiry date.",
    he: "הצפנה סימטרית היא כספת עם מפתח אחד — מהירה, אבל צריך איכשהו להעביר את המפתח לצד השני. א-סימטרית היא תיבת דואר: כל אחד יכול להכניס מכתב דרך החריץ (public key), ורק אתה פותח (private key). ECDHE זה שני אנשים שמערבבים צבעים בפומבי ושניהם מקבלים אותו צבע סודי שאף צופה לא יכול לשחזר — ובסוף השיחה זורקים את המכחולים (forward secrecy). Envelope encryption זה מלון: לכל חדר מפתח משלו (data key), וכל מפתחות החדרים יושבים בכספת של המנהל (KMS) שלא יוצאת מהבניין. תעודה היא דרכון: ממשלה מהימנה (CA) מאשרת שהפנים האלה (public key) שייכים לשם הזה (domain), עם תאריך תפוגה."
  },
  sections: [
    {
      h: { en: "Encrypting one value, and noticing if it was changed", he: "מצפינים ערך אחד, ושמים לב אם שינו אותו" },
      body: {
        en: `<p>There are four families of tools. <strong>Symmetric</strong> encryption uses one key for both directions, and <strong>asymmetric</strong> uses a pair, public and private. In the table, compare the speed column with the last one:</p>
<table>
<tr><th>Family</th><th>Algorithms</th><th>Speed</th><th>Used for</th></tr>
<tr><td>Symmetric AEAD</td><td>AES-256-GCM, ChaCha20-Poly1305</td><td>GB/s (AES-NI)</td><td>Bulk data, disks, TLS records, DB fields</td></tr>
<tr><td>Asymmetric encryption / KEM</td><td>RSA-OAEP, ECDH (X25519), ML-KEM</td><td>~1000x slower</td><td>Agreeing on / wrapping a symmetric key</td></tr>
<tr><td>Signatures</td><td>Ed25519, ECDSA P-256, RSA-PSS</td><td>fast verify</td><td>Certificates, JWTs, artifacts, git commits</td></tr>
<tr><td>Hash / MAC</td><td>SHA-256, HMAC-SHA256</td><td>very fast</td><td>Integrity, webhooks (see <a href="#/lesson/pr-checksums-hashing">checksums and hashing</a>)</td></tr>
</table>
<p>Asymmetric operations are roughly a thousand times slower, so they only agree on a key or wrap it. The data itself always goes through the first row.</p>
<p>That row says <strong>AEAD</strong> (Authenticated Encryption with Associated Data), which encrypts <em>and</em> authenticates: flip one bit of the ciphertext and decryption fails instead of returning garbage. The associated data isn't secret, but it's authenticated too. Use it to tie a ciphertext to its place, as <code>aad</code> does here:</p>
<pre># pip install cryptography
import os
from cryptography.hazmat.primitives.ciphers.aead import AESGCM

key = AESGCM.generate_key(bit_length=256)   # 32 bytes
aes = AESGCM(key)
nonce = os.urandom(12)                      # 96-bit, NEVER reuse
aad = b"tenant=t-42;col=ssn"                # context binding
ct = aes.encrypt(nonce, b"123-45-6789", aad)
stored = nonce + ct                         # nonce is not secret
pt = aes.decrypt(stored[:12], stored[12:], aad)</pre>
<p>The result belongs to tenant <code>t-42</code> and to the column <code>ssn</code>. Copy it into another tenant's row, and decryption there fails.</p>
<blockquote>⚠️ Production tip: the nonce is a number used once, and with GCM that's literal. Reusing one with the same key leaks the XOR of the plaintexts and lets an attacker forge messages. With random 96-bit nonces, rotate the key well before ~2^32 encryptions. If you can't guarantee unique nonces, use AES-GCM-SIV or XChaCha20-Poly1305 (192-bit nonce).</blockquote>
<p>Both sides need the same key. How do they get it when everyone can listen?</p>`,
        he: `<p>יש ארבע משפחות של כלים. הצפנה <strong>סימטרית</strong> משתמשת במפתח אחד לשני הכיוונים, ו<strong>א-סימטרית</strong> משתמשת בזוג, ציבורי ופרטי. בטבלה, השווה בין עמודת המהירות לעמודה האחרונה:</p>
<table>
<tr><th>משפחה</th><th>אלגוריתמים</th><th>מהירות</th><th>משמש ל-</th></tr>
<tr><td>Symmetric AEAD</td><td>AES-256-GCM, ChaCha20-Poly1305</td><td>GB/s (AES-NI)</td><td>נתונים בכמות, דיסקים, רשומות TLS, שדות DB</td></tr>
<tr><td>Asymmetric encryption / KEM</td><td>RSA-OAEP, ECDH (X25519), ML-KEM</td><td>פי ~1000 יותר איטי</td><td>הסכמה על / עטיפה של מפתח סימטרי</td></tr>
<tr><td>חתימות</td><td>Ed25519, ECDSA P-256, RSA-PSS</td><td>אימות מהיר</td><td>תעודות, JWTs, artifacts, git commits</td></tr>
<tr><td>Hash / MAC</td><td>SHA-256, HMAC-SHA256</td><td>מהיר מאוד</td><td>שלמות, webhooks (ראה <a href="#/lesson/pr-checksums-hashing">checksums ו-hashing</a>)</td></tr>
</table>
<p>פעולות א-סימטריות איטיות בערך פי אלף, ולכן הן רק מסכימות על מפתח או עוטפות אותו. הנתונים עצמם תמיד עוברים דרך השורה הראשונה.</p>
<p>בשורה הזאת כתוב <strong>AEAD</strong> (Authenticated Encryption with Associated Data), הצפנה שגם מצפינה <em>וגם</em> מאמתת: אם הופכים ביט אחד ב-ciphertext, הפענוח נכשל במקום להחזיר זבל. ה-associated data לא סודי, אבל גם הוא מאומת. משתמשים בו כדי לקשור ciphertext למקום שלו, כמו ש-<code>aad</code> עושה כאן:</p>
<pre># pip install cryptography
import os
from cryptography.hazmat.primitives.ciphers.aead import AESGCM

key = AESGCM.generate_key(bit_length=256)   # 32 bytes
aes = AESGCM(key)
nonce = os.urandom(12)                      # 96-bit, NEVER reuse
aad = b"tenant=t-42;col=ssn"                # context binding
ct = aes.encrypt(nonce, b"123-45-6789", aad)
stored = nonce + ct                         # nonce is not secret
pt = aes.decrypt(stored[:12], stored[12:], aad)</pre>
<p>התוצאה שייכת ל-tenant בשם <code>t-42</code> ולעמודה <code>ssn</code>. אם מעתיקים אותה לשורה של tenant אחר, הפענוח שם נכשל.</p>
<blockquote>⚠️ טיפ לפרודקשן: nonce הוא מספר לשימוש אחד, וב-GCM זה מילולי. שימוש חוזר עם אותו מפתח מדליף את ה-XOR של ה-plaintexts ומאפשר לתוקף לזייף הודעות. עם nonces אקראיים של 96 ביט, מחליפים מפתח הרבה לפני ~2^32 הצפנות. אם אי אפשר להבטיח nonces ייחודיים, משתמשים ב-AES-GCM-SIV או ב-XChaCha20-Poly1305 (nonce של 192 ביט).</blockquote>
<p>שני הצדדים צריכים את אותו מפתח. איך הם מקבלים אותו כשכולם יכולים להאזין?</p>`
      }
    },
    {
      h: { en: "Agreeing on a key, and forward secrecy", he: "מסכימים על מפתח, ו-forward secrecy" },
      body: {
        en: `<p>Old TLS had a simple answer, called RSA key transport: encrypt the session key with the server's long-term RSA key. Anyone who recorded the traffic and <em>later</em> stole that key could decrypt years of sessions.</p>
<p><strong>ECDHE</strong> (Ephemeral Elliptic-Curve Diffie-Hellman) fixes that. Each side makes a fresh key pair for the connection and sends the public half, and both compute the same secret. Follow where the private keys go in the last line:</p>
<pre>TLS 1.3 handshake (1 RTT)
client -&gt; ClientHello  + key_share(X25519 pub_c)
server -&gt; ServerHello  + key_share(X25519 pub_s)
          {Certificate, CertificateVerify(sig), Finished}
both:     shared = ECDH(priv_mine, pub_theirs)
          keys   = HKDF(shared, transcript hash)
          -- ephemeral privs deleted after handshake --</pre>
<p>The private halves are deleted, so there's nothing left to steal. This is <strong>forward secrecy</strong>: taking the server's certificate key later reveals nothing about past sessions. TLS 1.3 dropped RSA key transport, and its certificate handshake always looks like this.</p>
<p>So what is the certificate's key for? Only to <em>sign</em> the handshake, which proves identity. That's why, in TLS 1.3, the type of certificate (Ed25519, ECDSA) and the cipher suite are chosen separately.</p>
<blockquote>💡 Real world: a recording made today could still be opened by a future quantum computer that breaks ECDH ("harvest now, decrypt later"). So key exchange moved first. Chrome, Firefox and Cloudflare already negotiate the hybrid <code>X25519MLKEM768</code> by default: classical X25519 plus NIST's ML-KEM (FIPS 203), safe if <em>either</em> holds. Signatures (ML-DSA) come later, because forging one needs a quantum computer at handshake time, not decades after.</blockquote>
<p>Session keys live for minutes. The keys for stored data live for years, so where do you keep them?</p>`,
        he: `<p>ל-TLS הישן הייתה תשובה פשוטה, שנקראת RSA key transport: מצפינים את מפתח הסשן עם מפתח ה-RSA ארוך הטווח של השרת. מי שהקליט את התעבורה ו<em>אחר כך</em> גנב את המפתח הזה, יכול היה לפענח שנים של סשנים.</p>
<p><strong>ECDHE</strong> (Ephemeral Elliptic-Curve Diffie-Hellman) פותר את זה. כל צד מייצר זוג מפתחות טרי לחיבור ושולח את החצי הציבורי, ושניהם מחשבים את אותו סוד. עקוב לאן הולכים המפתחות הפרטיים בשורה האחרונה:</p>
<pre>TLS 1.3 handshake (1 RTT)
client -&gt; ClientHello  + key_share(X25519 pub_c)
server -&gt; ServerHello  + key_share(X25519 pub_s)
          {Certificate, CertificateVerify(sig), Finished}
both:     shared = ECDH(priv_mine, pub_theirs)
          keys   = HKDF(shared, transcript hash)
          -- ephemeral privs deleted after handshake --</pre>
<p>החצאים הפרטיים נמחקים, ולכן לא נשאר מה לגנוב. זה <strong>forward secrecy</strong>: מי שלוקח אחר כך את המפתח של תעודת השרת לא לומד כלום על סשנים קודמים. TLS 1.3 הוריד את RSA key transport, וה-handshake שלו עם תעודה תמיד נראה ככה.</p>
<p>אז בשביל מה המפתח של התעודה? רק כדי <em>לחתום</em> על ה-handshake, וכך להוכיח זהות. לכן ב-TLS 1.3 בוחרים את סוג התעודה (Ed25519 או ECDSA) ואת ה-cipher suite בנפרד.</p>
<blockquote>💡 מהשטח: הקלטה מהיום עוד יכולה להיפתח בעתיד על ידי מחשב קוונטי ששובר את ECDH ("harvest now, decrypt later"). לכן החלפת המפתחות זזה ראשונה. Chrome, Firefox ו-Cloudflare כבר בוחרים כברירת מחדל ב-<code>X25519MLKEM768</code> ההיברידי: X25519 קלאסי ועוד ML-KEM של NIST (FIPS 203), בטוח אם <em>אחד מהם</em> מחזיק. חתימות (ML-DSA) יגיעו אחר כך, כי כדי לזייף חתימה צריך מחשב קוונטי בזמן ה-handshake, לא עשורים אחריו.</blockquote>
<p>מפתחות של סשן חיים דקות. המפתחות של מידע שמור חיים שנים, אז איפה שומרים אותם?</p>`
      }
    },
    {
      h: { en: "Where the keys live: KMS and envelope encryption", he: "איפה המפתחות גרים: KMS ו-envelope encryption" },
      body: {
        en: `<p>In a KMS, a service that holds keys and never gives them out. But you can't send it gigabytes. So you ask it for a fresh <strong>data key (DEK)</strong> and get it twice: in plaintext, and encrypted ("wrapped") under a <strong>key-encryption key (KEK)</strong> that never leaves the KMS. You encrypt locally, store the wrapped DEK next to the ciphertext and forget the plain one. This is <strong>envelope encryption</strong>:</p>
<pre>import boto3, os
from cryptography.hazmat.primitives.ciphers.aead import AESGCM
kms = boto3.client("kms")

def encrypt(blob: bytes, tenant: str) -&gt; dict:
    ctx = {"tenant": tenant}            # becomes AAD + audit
    dk = kms.generate_data_key(KeyId="alias/app-data",
            KeySpec="AES_256", EncryptionContext=ctx)
    n = os.urandom(12)
    ct = AESGCM(dk["Plaintext"]).encrypt(n, blob, None)
    return {"wrapped_key": dk["CiphertextBlob"],
            "nonce": n, "ct": ct}       # plaintext DEK dropped

def decrypt(rec: dict, tenant: str) -&gt; bytes:
    dk = kms.decrypt(CiphertextBlob=rec["wrapped_key"],
            EncryptionContext={"tenant": tenant})
    return AESGCM(dk["Plaintext"]).decrypt(
            rec["nonce"], rec["ct"], None)</pre>
<p>To read the data, someone must ask the KMS to unwrap the key. That call is checked by IAM and written to the audit log, and with the wrong tenant in <code>EncryptionContext</code> it fails. A stolen database dump contains only wrapped keys.</p>
<p>Four things to know when you run this:</p>
<ul>
<li><strong>Rotation</strong>: automatic rotation creates new KEK material yearly (90 days to 7 years on AWS). Old material stays to open old wraps, and the data isn't re-encrypted. Re-wrap DEKs only if you must retire an old version.</li>
<li><strong>Key hierarchy</strong>: root (HSM) → KEK per environment or tenant → DEK per object or batch of rows. With a KEK per tenant you get crypto-shredding: delete it, and all of that tenant's data is unreadable, backups included.</li>
<li><strong>HSM</strong>: tamper-resistant hardware that uses keys but can't export them (FIPS 140-3 Level 3). Cloud KMS is backed by HSMs. AWS CloudHSM or Azure Cloud HSM is for single-tenant hardware or your own key ceremony.</li>
<li><strong>Caching</strong>: cache DEKs with limits (e.g. 5 minutes or 10k messages; the AWS Encryption SDK has a caching CMM). Otherwise you meet the KMS request quota (10,000–100,000 req/s on AWS, by Region) and pay ~5-10 ms per call.</li>
</ul>
<p>That covers data at rest. When your service opens a connection, how does it know who's on the other side?</p>`,
        he: `<p>ב-KMS, שירות שמחזיק מפתחות ואף פעם לא מוציא אותם. אבל אי אפשר לשלוח אליו גיגה-בייטים. לכן מבקשים ממנו <strong>data key (DEK)</strong> טרי, ומקבלים אותו פעמיים: ב-plaintext, ומוצפן ("עטוף") תחת <strong>key-encryption key (KEK)</strong> שאף פעם לא יוצא מה-KMS. מצפינים מקומית, שומרים את ה-DEK העטוף ליד ה-ciphertext, ושוכחים את הגלוי. לזה קוראים <strong>envelope encryption</strong>:</p>
<pre>import boto3, os
from cryptography.hazmat.primitives.ciphers.aead import AESGCM
kms = boto3.client("kms")

def encrypt(blob: bytes, tenant: str) -&gt; dict:
    ctx = {"tenant": tenant}            # becomes AAD + audit
    dk = kms.generate_data_key(KeyId="alias/app-data",
            KeySpec="AES_256", EncryptionContext=ctx)
    n = os.urandom(12)
    ct = AESGCM(dk["Plaintext"]).encrypt(n, blob, None)
    return {"wrapped_key": dk["CiphertextBlob"],
            "nonce": n, "ct": ct}       # plaintext DEK dropped

def decrypt(rec: dict, tenant: str) -&gt; bytes:
    dk = kms.decrypt(CiphertextBlob=rec["wrapped_key"],
            EncryptionContext={"tenant": tenant})
    return AESGCM(dk["Plaintext"]).decrypt(
            rec["nonce"], rec["ct"], None)</pre>
<p>כדי לקרוא את הנתונים, מישהו חייב לבקש מה-KMS לפתוח את המפתח. הקריאה הזאת נבדקת ב-IAM ונרשמת ב-audit log, ועם tenant לא נכון ב-<code>EncryptionContext</code> היא נכשלת. ב-dump גנוב של ה-database יש רק מפתחות עטופים.</p>
<p>ארבעה דברים שכדאי לדעת כשמפעילים את זה:</p>
<ul>
<li><strong>Rotation</strong>: רוטציה אוטומטית יוצרת חומר חדש ל-KEK כל שנה (ב-AWS אפשר בין 90 יום ל-7 שנים). החומר הישן נשאר כדי לפתוח עטיפות ישנות, והנתונים לא מוצפנים מחדש. עוטפים DEKs מחדש רק אם חייבים להוציא גרסה ישנה משימוש.</li>
<li><strong>היררכיית מפתחות</strong>: root (HSM) ← KEK לכל סביבה או tenant ← DEK לכל אובייקט או אצוות שורות. עם KEK לכל tenant מקבלים crypto-shredding: מוחקים אותו, וכל הנתונים של ה-tenant לא קריאים, כולל גיבויים.</li>
<li><strong>HSM</strong>: חומרה עמידה לחבלה שמשתמשת במפתחות אבל לא יכולה לייצא אותם (FIPS 140-3 Level 3). מאחורי KMS בענן עומדים HSMs. ב-AWS CloudHSM או ב-Azure Cloud HSM משתמשים כשצריך חומרה ייעודית או טקס מפתחות משלך.</li>
<li><strong>Caching</strong>: שומרים DEKs ב-cache עם מגבלות (למשל 5 דקות או 10k הודעות; ל-AWS Encryption SDK יש caching CMM). אחרת נתקלים ב-quota של ה-KMS (ב-AWS בין 10,000 ל-100,000 בקשות לשנייה, לפי Region) ומשלמים ~5-10 ms על כל קריאה.</li>
</ul>
<p>זה מכסה מידע שמור. כשהשירות שלך פותח חיבור, איך הוא יודע מי בצד השני?</p>`
      }
    },
    {
      h: { en: "Certificates: who is on the other side?", he: "תעודות: מי נמצא בצד השני?" },
      body: {
        en: `<p>A <strong>certificate</strong> ties a public key to a name, and an issuer signs it. Browsers trust about 150 <strong>root CAs</strong>, which are kept offline. Roots sign <strong>intermediates</strong>, and intermediates sign your certificate, the <strong>leaf</strong>. In this output <code>s:</code> is the subject and <code>i:</code> its issuer, so each line's issuer should be the next line's subject:</p>
<pre>$ openssl s_client -connect example.com:443 \\
    -servername example.com -showcerts &lt;/dev/null
 0 s:CN=example.com            i:CN=YR1 (Let's Encrypt)
 1 s:CN=YR1                    i:CN=Root YR
 2 s:CN=Root YR                i:CN=ISRG Root X1
$ openssl x509 -in leaf.pem -noout -dates -ext subjectAltName
notBefore=Oct  1 00:00:00 2026 GMT
notAfter=Dec 30 23:59:59 2026 GMT
X509v3 Subject Alternative Name: DNS:example.com, DNS:www.example.com</pre>
<p>The chain climbs until a root the client already has. Your server must send the leaf and the intermediates. A missing intermediate is the classic "works in Chrome, fails in curl and Java" bug.</p>
<p>Those dates are about to get closer. The CA/Browser Forum approved a schedule that takes the maximum lifetime from 398 days to 200 (March 2026), 100 (March 2027) and <strong>47 days by March 2029</strong>. Nobody renews by hand at that rate, so automate with <strong>ACME</strong>, the protocol of Let's Encrypt, ZeroSSL and Google Trust Services, or with your cloud's certificate manager. In Kubernetes, cert-manager needs only this:</p>
<pre>apiVersion: cert-manager.io/v1
kind: Certificate
metadata: { name: api-tls, namespace: prod }
spec:
  secretName: api-tls
  dnsNames: [api.example.com]
  duration: 2160h      # 90d
  renewBefore: 720h    # renew 30d early
  issuerRef: { name: letsencrypt-prod, kind: ClusterIssuer }</pre>
<p>It renews 30 days early, which leaves you a month to notice a failure.</p>
<p>Between services, <strong>mTLS</strong> has both sides present certificates, so service B knows <em>which workload</em> is calling. At scale you run an internal CA with very short certificates (1–24 h). <strong>SPIFFE</strong> standardizes the name (<code>spiffe://prod.acme.io/ns/payments/sa/api</code>). <strong>SPIRE</strong>, or the CA of Istio or Linkerd, checks the workload (k8s service account, AWS instance identity) and issues and rotates its certificate, called an SVID.</p>
<blockquote>💡 Real world: expired certificates still cause big outages (Microsoft Teams 2020, Spotify 2020, many breaks in Let's Encrypt's root transition in 2021). Monitor <code>notAfter</code> on every endpoint (blackbox exporter: <code>probe_ssl_earliest_cert_expiry</code>) and alert at 14 days, not 1.</blockquote>
<p>A certificate is really a signature on a name. What else is worth signing?</p>`,
        he: `<p><strong>תעודה</strong> קושרת public key לשם, ומנפיק חותם עליה. דפדפנים סומכים על כ-150 <strong>root CAs</strong>, שמוחזקים offline. ה-roots חותמים על <strong>intermediates</strong>, וה-intermediates חותמים על התעודה שלך, ה-<strong>leaf</strong>. בפלט הזה <code>s:</code> הוא בעל התעודה ו-<code>i:</code> הוא המנפיק, ולכן המנפיק בכל שורה אמור להיות בעל התעודה בשורה הבאה:</p>
<pre>$ openssl s_client -connect example.com:443 \\
    -servername example.com -showcerts &lt;/dev/null
 0 s:CN=example.com            i:CN=YR1 (Let's Encrypt)
 1 s:CN=YR1                    i:CN=Root YR
 2 s:CN=Root YR                i:CN=ISRG Root X1
$ openssl x509 -in leaf.pem -noout -dates -ext subjectAltName
notBefore=Oct  1 00:00:00 2026 GMT
notAfter=Dec 30 23:59:59 2026 GMT
X509v3 Subject Alternative Name: DNS:example.com, DNS:www.example.com</pre>
<p>השרשרת מטפסת עד root שכבר נמצא אצל הלקוח. השרת שלך חייב לשלוח את ה-leaf ואת ה-intermediates. כש-intermediate חסר מקבלים את הבאג הקלאסי: ב-Chrome זה עובד, וב-curl או ב-Java זה נכשל.</p>
<p>התאריכים האלה עומדים להתקרב. ה-CA/Browser Forum אישר לוח זמנים שמוריד את אורך החיים המקסימלי מ-398 יום ל-200 (מרץ 2026), ל-100 (מרץ 2027), ול-<strong>47 יום עד מרץ 2029</strong>. אף אחד לא מחדש ידנית בקצב כזה, אז מאטמטים עם <strong>ACME</strong>, הפרוטוקול של Let's Encrypt, ZeroSSL ו-Google Trust Services, או עם מנהל התעודות של הענן. ב-Kubernetes, ל-cert-manager מספיק זה:</p>
<pre>apiVersion: cert-manager.io/v1
kind: Certificate
metadata: { name: api-tls, namespace: prod }
spec:
  secretName: api-tls
  dnsNames: [api.example.com]
  duration: 2160h      # 90d
  renewBefore: 720h    # renew 30d early
  issuerRef: { name: letsencrypt-prod, kind: ClusterIssuer }</pre>
<p>הוא מחדש 30 יום מראש, וזה משאיר לך חודש לשים לב לכשל.</p>
<p>בין שירותים, ב-<strong>mTLS</strong> שני הצדדים מציגים תעודות, ולכן שירות B יודע <em>איזה workload</em> קורא לו. בסקייל מריצים CA פנימי עם תעודות קצרות מאוד (1–24 שעות). <strong>SPIFFE</strong> קובע תקן לשם (<code>spiffe://prod.acme.io/ns/payments/sa/api</code>). <strong>SPIRE</strong>, או ה-CA של Istio או Linkerd, בודק את ה-workload (service account ב-k8s, instance identity ב-AWS), ומנפיק ומחליף את התעודה שלו, שנקראת SVID.</p>
<blockquote>💡 מהשטח: תעודות שפג תוקפן עדיין גורמות לתקלות גדולות (Microsoft Teams ב-2020, Spotify ב-2020, והרבה שבירות במעבר ה-root של Let's Encrypt ב-2021). מנטרים את <code>notAfter</code> בכל endpoint (ב-blackbox exporter: <code>probe_ssl_earliest_cert_expiry</code>) ומתריעים 14 יום מראש, לא יום אחד.</blockquote>
<p>תעודה היא בעצם חתימה על שם. על מה עוד כדאי לחתום?</p>`
      }
    },
    {
      h: { en: "Signatures, and the mistakes to look for in review", he: "חתימות, והטעויות שמחפשים ב-review" },
      body: {
        en: `<p>A signature proves <em>who</em> produced something and that it wasn't changed. You already meet them in JWTs (JWS), git commits, SBOMs and release artifacts. For container images there is <strong>cosign</strong>, part of Sigstore. It can sign without a key you must guard: your CI proves itself with an OIDC identity, and the signature is recorded in a public log called Rekor. Notice that the verify command asks for an identity, not a key:</p>
<pre>cosign sign --yes ghcr.io/acme/api@sha256:4f1c...
cosign verify ghcr.io/acme/api@sha256:4f1c... \\
  --certificate-identity-regexp 'github.com/acme/.*' \\
  --certificate-oidc-issuer \\
     https://token.actions.githubusercontent.com</pre>
<p>An image signed by anyone outside <code>github.com/acme</code> is refused, even if the signature itself is valid.</p>
<p>Most crypto failures aren't broken algorithms. They're good algorithms used wrongly, and these keep showing up in real incidents and pen tests:</p>
<table>
<tr><th>Mistake</th><th>Why it breaks</th><th>Do instead</th></tr>
<tr><td>AES-ECB, or CBC without a MAC</td><td>ECB leaks patterns; CBC is malleable (padding oracles)</td><td>AES-GCM / ChaCha20-Poly1305</td></tr>
<tr><td>Reused or counter-reset nonces</td><td>Breaks GCM confidentiality + integrity</td><td>Random 96-bit nonce + key rotation, or GCM-SIV</td></tr>
<tr><td>JWT <code>alg: none</code> / HS256-RS256 confusion</td><td>Attacker signs with the public key as HMAC secret</td><td>Pin the expected algorithm and key per issuer</td></tr>
<tr><td><code>==</code> to compare MACs/tokens</td><td>Timing side channel</td><td><code>hmac.compare_digest</code> / constant-time compare</td></tr>
<tr><td><code>Math.random()</code> / <code>random</code> for tokens</td><td>Predictable PRNG</td><td><code>crypto.randomBytes</code>, <code>secrets.token_urlsafe(32)</code></td></tr>
<tr><td>SHA-256 for passwords</td><td>GPUs try billions/s</td><td>argon2id / bcrypt / scrypt</td></tr>
<tr><td>Keys in git / env dumps / logs</td><td>Leak is forever</td><td>KMS + secret manager, scanners in CI</td></tr>
<tr><td><code>verify=False</code> / InsecureSkipVerify</td><td>Silently disables TLS authentication (MITM)</td><td>Fix the trust store; pin the internal CA bundle</td></tr>
</table>
<blockquote>⚠️ Production tip: use high-level, misuse-resistant libraries (libsodium/NaCl, Google Tink, AWS Encryption SDK, the language's TLS stack). If a code review shows someone choosing a block-cipher mode by hand, that's the finding.</blockquote>
<p>Now the questionnaire. Is the data encrypted? Yes, sensitive fields with AES-GCM and not only the disk. Who can read it? Only a role that IAM allows to unwrap the key, and every unwrap is logged. What if the server's key is stolen? Past sessions stay closed thanks to ECDHE, and we replace the certificate automatically.</p>
<p>Next, <a href="#/lesson/pr-data-security">data security</a> shows which data deserves which layer, and <a href="#/lesson/rel-cert-operations">certificate operations</a> covers renewal in practice.</p>`,
        he: `<p>חתימה מוכיחה <em>מי</em> ייצר משהו ושלא שינו אותו. אתה כבר פוגש אותן ב-JWTs (JWS), ב-git commits, ב-SBOMs וב-release artifacts. ל-container images יש <strong>cosign</strong>, חלק מ-Sigstore. הוא יכול לחתום בלי מפתח שצריך לשמור עליו: ה-CI שלך מזדהה עם זהות OIDC, והחתימה נרשמת בלוג ציבורי בשם Rekor. שים לב שפקודת האימות מבקשת זהות, לא מפתח:</p>
<pre>cosign sign --yes ghcr.io/acme/api@sha256:4f1c...
cosign verify ghcr.io/acme/api@sha256:4f1c... \\
  --certificate-identity-regexp 'github.com/acme/.*' \\
  --certificate-oidc-issuer \\
     https://token.actions.githubusercontent.com</pre>
<p>אם מישהו מחוץ ל-<code>github.com/acme</code> חתם על image, הוא נדחה, גם כשהחתימה עצמה תקינה.</p>
<p>רוב הכשלים בקריפטו הם לא אלגוריתמים שבורים. הם אלגוריתמים טובים בשימוש לא נכון, ואלה חוזרים שוב ושוב באירועים אמיתיים ובמבדקי חדירה:</p>
<table>
<tr><th>טעות</th><th>למה זה נשבר</th><th>מה עושים במקום</th></tr>
<tr><td>AES-ECB, או CBC בלי MAC</td><td>ECB מדליף דפוסים; CBC ניתן לשינוי (padding oracles)</td><td>AES-GCM / ChaCha20-Poly1305</td></tr>
<tr><td>nonces שחוזרים או counter שמתאפס</td><td>שובר ב-GCM גם סודיות וגם שלמות</td><td>nonce אקראי של 96 ביט + rotation למפתח, או GCM-SIV</td></tr>
<tr><td>JWT עם <code>alg: none</code> / בלבול HS256-RS256</td><td>התוקף חותם עם ה-public key בתור סוד HMAC</td><td>לנעול את האלגוריתם והמפתח הצפויים לכל issuer</td></tr>
<tr><td><code>==</code> להשוואת MACs/tokens</td><td>timing side channel</td><td><code>hmac.compare_digest</code> / השוואה ב-constant time</td></tr>
<tr><td><code>Math.random()</code> / <code>random</code> ל-tokens</td><td>PRNG צפוי</td><td><code>crypto.randomBytes</code>, <code>secrets.token_urlsafe(32)</code></td></tr>
<tr><td>SHA-256 לסיסמאות</td><td>GPUs מנסים מיליארדים בשנייה</td><td>argon2id / bcrypt / scrypt</td></tr>
<tr><td>מפתחות ב-git / ב-dumps של env / בלוגים</td><td>דליפה היא לנצח</td><td>KMS + secret manager, סורקים ב-CI</td></tr>
<tr><td><code>verify=False</code> / InsecureSkipVerify</td><td>מבטל בשקט את אימות ה-TLS (MITM)</td><td>לתקן את ה-trust store; לנעול את ה-CA bundle הפנימי</td></tr>
</table>
<blockquote>⚠️ טיפ לפרודקשן: משתמשים בספריות high-level שקשה להשתמש בהן לא נכון (libsodium/NaCl, Google Tink, AWS Encryption SDK, מחסנית ה-TLS של השפה). אם ב-code review רואים מישהו שבוחר block-cipher mode ביד, זה הממצא.</blockquote>
<p>ועכשיו השאלון. המידע מוצפן? כן, שדות רגישים עם AES-GCM, ולא רק הדיסק. מי יכול לקרוא אותו? רק role ש-IAM מרשה לו לפתוח את המפתח, וכל פתיחה נרשמת. ואם גונבים את המפתח של השרת? סשנים קודמים נשארים סגורים בזכות ECDHE, ואת התעודה אנחנו מחליפים אוטומטית.</p>
<p>בהמשך, השיעור על <a href="#/lesson/pr-data-security">אבטחת מידע</a> מראה איזה מידע צריך איזו שכבה, והשיעור על <a href="#/lesson/rel-cert-operations">תפעול תעודות</a> עוסק בחידוש בפועל.</p>`
      }
    }
  ],
  diagram: `Envelope encryption + PKI at a glance

  app ---GenerateDataKey(ctx)---> KMS [KEK in HSM, never leaves]
   |  <-- DEK (plain) + DEK (wrapped by KEK) --
   |-- AES-GCM(DEK, nonce, data) --> ciphertext
   '-- store: {wrapped DEK, nonce, ciphertext}; wipe plain DEK

  Root CA (offline) --signs--> Intermediate --signs--> Leaf (47-90 d)
  server sends: leaf + intermediate     client trusts: root

  TLS 1.3: ECDHE (X25519 / X25519MLKEM768) -> session keys
           cert key only SIGNS the handshake -> forward secrecy`,
  handsOn: [
    { cmd: "openssl s_client -connect github.com:443 -servername github.com -showcerts </dev/null | grep -E ' s:| i:'", what: { en: "See the real chain: leaf → intermediate → root issuer. Count how many certs the server sends.", he: "רואים את השרשרת האמיתית: leaf ← intermediate ← root. סופרים כמה תעודות השרת שולח." } },
    { cmd: "echo | openssl s_client -connect example.com:443 2>/dev/null | openssl x509 -noout -dates -issuer -ext subjectAltName", what: { en: "Read expiry dates, issuer and SANs of a live certificate — the three things that break in outages.", he: "קוראים תאריכי תפוגה, מנפיק ו-SANs של תעודה חיה — שלושת הדברים שנשברים בתקלות." } },
    { cmd: "curl -sv https://www.cloudflare.com -o /dev/null 2>&1 | grep -iE 'SSL connection|ALPN|subject:|expire'", what: { en: "See the negotiated TLS version and cipher. Then check pq.cloudflareresearch.com in a browser to see if your client used X25519MLKEM768.", he: "רואים את גרסת ה-TLS וה-cipher שנבחרו. אחר כך בודקים ב-pq.cloudflareresearch.com בדפדפן אם הלקוח השתמש ב-X25519MLKEM768." } },
    { cmd: "python3 -c \"import os;from cryptography.hazmat.primitives.ciphers.aead import AESGCM as A;k=A.generate_key(256);n=os.urandom(12);c=A(k).encrypt(n,b'hi',b'ctx');print(A(k).decrypt(n,c,b'ctx'));A(k).decrypt(n,c,b'other')\"", what: { en: "AEAD in action: decrypting with the wrong associated data raises InvalidTag — integrity, not just secrecy.", he: "AEAD בפעולה: פענוח עם associated data שגוי זורק InvalidTag — שלמות, לא רק סודיות." } },
    { cmd: "aws kms generate-data-key --key-id alias/app-data --key-spec AES_256 --encryption-context tenant=t-42 --query CiphertextBlob --output text | head -c 60", what: { en: "Get a wrapped data key from KMS (needs an AWS account and a key). Note the encryption context — it shows up in CloudTrail.", he: "מקבלים data key עטוף מ-KMS (צריך חשבון AWS ומפתח). שים לב ל-encryption context — הוא מופיע ב-CloudTrail." } }
  ],
  mnemonic: {
    en: "\"AEAD for data, ECDHE for sessions, KMS for keys, ACME for certs, cosign for artifacts — and nonce means NOT-ONCE-again.\"",
    he: "\"AEAD לנתונים, ECDHE לסשנים, KMS למפתחות, ACME לתעודות, cosign ל-artifacts — ו-nonce זה פעם אחת בלבד.\""
  },
  pitfalls: [
    { en: "Encrypting at the disk/TDE layer and calling the data 'encrypted'. Disk encryption only protects a stolen disk; anyone with DB credentials (or SQL injection) reads plaintext. Sensitive fields need application-level or field-level encryption with separate key access.", he: "להצפין בשכבת הדיסק/TDE ולקרוא לנתונים 'מוצפנים'. הצפנת דיסק מגנה רק על דיסק שנגנב; כל מי שיש לו credentials ל-DB (או SQL injection) קורא plaintext. שדות רגישים צריכים הצפנה ברמת האפליקציה/השדה עם גישה נפרדת למפתחות." },
    { en: "Serving only the leaf certificate. Browsers often fill in the missing intermediate from cache (AIA fetching), so it 'works' in Chrome, but Java, Go, curl and mobile apps fail with 'unable to get local issuer certificate'.", he: "להגיש רק את תעודת ה-leaf. דפדפנים משלימים לא פעם את ה-intermediate החסר מה-cache (AIA fetching), אז זה 'עובד' ב-Chrome, אבל Java, Go, curl ואפליקציות מובייל נכשלים עם 'unable to get local issuer certificate'." },
    { en: "Moving to a new KMS key and then deleting the old one 'to clean up'. Every object still wrapped with it becomes unrecoverable, including backups. In AWS, scheduled deletion has a 7–30 day waiting period for exactly this reason; alarm on ScheduleKeyDeletion.", he: "לעבור למפתח KMS חדש ואז למחוק את הישן 'בשביל הסדר'. כל אובייקט שעדיין עטוף בו הופך לבלתי ניתן לשחזור, כולל גיבויים. ב-AWS יש ל-scheduled deletion תקופת המתנה של 7–30 יום בדיוק בגלל זה; שים alarm על ScheduleKeyDeletion." },
    { en: "Pinning a leaf certificate or public key in a mobile app. When the cert rotates (now every 47–90 days) old app versions break until users update. Pin the CA/intermediate set, or don't pin at all and rely on CT monitoring.", he: "לעשות pinning לתעודת leaf או ל-public key באפליקציית מובייל. כשהתעודה מתחלפת (היום כל 47–90 יום) גרסאות ישנות של האפליקציה נשברות עד שהמשתמשים מעדכנים. נועלים על סט ה-CA/intermediates, או לא עושים pinning בכלל ומסתמכים על ניטור CT." }
  ],
  interview: [
    { q: { en: "How would you encrypt a PII column so a DB dump alone is useless, and still support per-tenant deletion?", he: "איך תצפין עמודת PII כך ש-dump של ה-DB לבדו יהיה חסר ערך, ועדיין לתמוך במחיקה פר-tenant?" },
      a: { en: "Application-level envelope encryption: a KEK per tenant in KMS, DEKs cached briefly per tenant, AES-GCM per value with the tenant id and column name as associated data (so values can't be swapped between rows/tenants). Store wrapped DEK + nonce + ciphertext. Access to kms:Decrypt is limited to the service role and audited. Deleting a tenant = schedule deletion of its KEK (crypto-shredding), which also covers backups. If you need equality lookups, add a separate keyed HMAC 'blind index' column rather than deterministic encryption.", he: "Envelope encryption ברמת האפליקציה: KEK לכל tenant ב-KMS, DEKs עם cache קצר פר-tenant, AES-GCM לכל ערך עם ה-tenant id ושם העמודה כ-associated data (כך שאי אפשר להחליף ערכים בין שורות/tenants). שומרים DEK עטוף + nonce + ciphertext. הגישה ל-kms:Decrypt מוגבלת ל-role של השירות ונרשמת ב-audit. מחיקת tenant = scheduled deletion של ה-KEK שלו (crypto-shredding), וזה מכסה גם גיבויים. אם צריך חיפוש לפי שוויון — מוסיפים עמודת 'blind index' עם HMAC ממפתח נפרד, במקום הצפנה דטרמיניסטית." } },
    { q: { en: "What does forward secrecy protect against, and what doesn't it protect against?", he: "מפני מה forward secrecy מגן, ומפני מה הוא לא מגן?" },
      a: { en: "It protects recorded past traffic if the server's long-term private key is stolen later — session keys came from ephemeral ECDHE keys that no longer exist. It does not protect against a compromised endpoint during the session (malware, memory dump), a stolen key used for active MITM in the future, or 'harvest now, decrypt later' by a quantum computer breaking the ECDH itself — that's what hybrid ML-KEM key exchange addresses.", he: "הוא מגן על תעבורה שהוקלטה בעבר אם המפתח הפרטי ארוך-הטווח של השרת נגנב מאוחר יותר — מפתחות הסשן נגזרו ממפתחות ECDHE זמניים שכבר לא קיימים. הוא לא מגן מפני endpoint פרוץ בזמן הסשן (malware, memory dump), מפני מפתח גנוב שמשמש ל-MITM אקטיבי בעתיד, או מפני 'harvest now, decrypt later' של מחשב קוונטי ששובר את ה-ECDH עצמו — בזה מטפל key exchange היברידי עם ML-KEM." } },
    { q: { en: "Certificates will soon live 47 days. What has to change in a company with 3,000 endpoints?", he: "תעודות יחיו בקרוב 47 יום. מה צריך להשתנות בחברה עם 3,000 endpoints?" },
      a: { en: "Everything manual has to go: inventory every cert (CT logs + scanning), move issuance to ACME/cloud cert managers/cert-manager with renewal at ~2/3 of lifetime, remove certs baked into images and appliances, make reloads hot (no restarts), stop pinning leaves, alert on expiry at 14 and 7 days plus renewal failures, and run a game day where the CA is unavailable for 48 hours to prove the buffer is enough.", he: "כל מה שידני צריך לצאת: מלאי של כל התעודות (CT logs + סריקה), מעבר להנפקה ב-ACME / cert managers של הענן / cert-manager עם חידוש בערך ב-2/3 מאורך החיים, הוצאת תעודות שאפויות בתוך images ו-appliances, טעינה מחדש חמה (בלי restarts), הפסקת pinning ל-leaves, התראות על תפוגה ב-14 וב-7 ימים ועל כשלי חידוש, ו-game day שבו ה-CA לא זמין 48 שעות כדי להוכיח שהמרווח מספיק." } }
  ],
  quiz: [
    { q: { en: "Why do you send the wrapped DEK to KMS instead of the data itself?", he: "למה שולחים ל-KMS את ה-DEK העטוף ולא את הנתונים עצמם?" },
      options: [
        { en: "KMS can't encrypt data", he: "KMS לא יודע להצפין נתונים" },
        { en: "KMS calls are size-limited (~4 KB), slow and rate-limited; bulk crypto is done locally with the DEK", he: "קריאות ל-KMS מוגבלות בגודל (~4 KB), איטיות ומוגבלות בקצב; הקריפטו של הנתונים נעשה מקומית עם ה-DEK" },
        { en: "To make the data public", he: "כדי להפוך את הנתונים לציבוריים" },
        { en: "Because AES-GCM requires it", he: "כי AES-GCM דורש את זה" }
      ], answer: 1,
      explain: { en: "Envelope encryption keeps the KEK in the HSM while the heavy lifting happens locally; KMS only wraps/unwraps 32-byte keys.", he: "Envelope encryption משאיר את ה-KEK ב-HSM בזמן שהעבודה הכבדה נעשית מקומית; KMS רק עוטף ופותח מפתחות של 32 בייט." } },
    { q: { en: "What happens if you reuse a nonce with the same AES-GCM key?", he: "מה קורה אם משתמשים שוב ב-nonce עם אותו מפתח AES-GCM?" },
      options: [
        { en: "Nothing, nonces are public", he: "כלום, nonces הם ציבוריים" },
        { en: "Decryption gets slower", he: "הפענוח נהיה איטי יותר" },
        { en: "Confidentiality and integrity break: XOR of plaintexts leaks and forgeries become possible", he: "הסודיות והשלמות נשברות: XOR של ה-plaintexts דולף ואפשר לזייף" },
        { en: "The key is automatically rotated", he: "המפתח מתחלף אוטומטית" }
      ], answer: 2,
      explain: { en: "Nonces are public but must be unique per key. Reuse is one of the most damaging real-world crypto bugs.", he: "nonces הם ציבוריים אבל חייבים להיות ייחודיים לכל מפתח. שימוש חוזר הוא אחד מבאגי הקריפטו הכי הרסניים בעולם האמיתי." } },
    { q: { en: "A Java client fails with 'unable to find valid certification path' but Chrome works. Most likely cause?", he: "לקוח Java נכשל עם 'unable to find valid certification path' אבל Chrome עובד. הסיבה הסבירה ביותר?" },
      options: [
        { en: "The server isn't sending the intermediate certificate", he: "השרת לא שולח את תעודת ה-intermediate" },
        { en: "Java doesn't support TLS 1.3", he: "Java לא תומך ב-TLS 1.3" },
        { en: "The certificate uses ECDSA", he: "התעודה משתמשת ב-ECDSA" },
        { en: "DNS is down", he: "ה-DNS נפל" }
      ], answer: 0,
      explain: { en: "Browsers often patch a broken chain (cached intermediates / AIA); most non-browser clients don't. Always serve the full chain.", he: "דפדפנים לא פעם 'מתקנים' שרשרת שבורה (intermediates מה-cache / AIA); רוב הלקוחות שאינם דפדפנים לא. תמיד מגישים את השרשרת המלאה." } },
    { q: { en: "Which statement about post-quantum TLS today is correct?", he: "איזו טענה על TLS פוסט-קוונטי היום נכונה?" },
      options: [
        { en: "All certificates are already ML-DSA", he: "כל התעודות כבר ML-DSA" },
        { en: "Hybrid key exchange (X25519 + ML-KEM) is already widely negotiated to defeat harvest-now-decrypt-later", he: "key exchange היברידי (X25519 + ML-KEM) כבר נפוץ כדי להתגונן מפני harvest-now-decrypt-later" },
        { en: "Post-quantum means you must disable TLS 1.3", he: "פוסט-קוונטי אומר שצריך לכבות TLS 1.3" },
        { en: "AES-256 is broken by quantum computers", he: "AES-256 נשבר על ידי מחשבים קוונטיים" }
      ], answer: 1,
      explain: { en: "Key exchange moved first because recorded traffic can be decrypted later; symmetric AES-256 remains fine (Grover only halves effective strength).", he: "ה-key exchange זז ראשון כי תעבורה מוקלטת אפשר לפענח בעתיד; AES-256 סימטרי נשאר בסדר (Grover רק מחצית את החוזק האפקטיבי)." } }
  ],
  related: ["net-http-tls", "pr-checksums-hashing", "staff-zero-trust-secrets", "staff-supply-chain", "pr-data-security", "pr-auth", "k8s-ingress-certs-dns"]
});

/* ------------------------------------------------------------------ */
INFRA.lessons.push({
  id: "pr-network-isolation-deep",
  track: "principal",
  order: 91,
  icon: "🧱",
  level: 3,
  minutes: 18,
  title: { en: "Network Isolation in Depth: Layer by Layer, and How to Prove It", he: "בידוד רשת לעומק: שכבה אחרי שכבה, ואיך מוכיחים שזה עובד" },
  tldr: {
    en: "Isolation is a stack of independent walls — account, VPC, subnet, security group, egress filter, Kubernetes NetworkPolicy, mesh identity policy — so one misconfiguration never opens everything; and you only trust walls you test continuously.",
    he: "בידוד הוא ערימה של קירות בלתי תלויים — account, VPC, subnet, security group, סינון egress, NetworkPolicy ב-Kubernetes, מדיניות זהות ב-mesh — כך ששום טעות קונפיגורציה אחת לא פותחת הכול; וסומכים רק על קירות שבודקים כל הזמן."
  },
  intro: {
    en: `<p>A pen tester takes over one container, an internet-facing service with an old library. That was expected. The surprise is the next page of the report: from that container they reached the payments database, the cloud credentials of the node and any site on the internet. One hole, and the whole house was open.</p>
<p>You can't promise that no container will ever be broken into. You can decide how far the intruder gets. We'll build the walls from the outside in, account, network, exits, cluster, and then do the part most teams skip: prove that they hold. By the end you'll be able to trace that attacker's path and say where each step should have stopped.</p>`,
    he: `<p>בודק חדירה משתלט על קונטיינר אחד, שירות שפונה לאינטרנט עם ספרייה ישנה. לזה ציפו. ההפתעה בעמוד הבא של הדוח: מאותו קונטיינר הוא הגיע ל-database של התשלומים, ל-credentials של ה-node בענן ולכל אתר באינטרנט. חור אחד, וכל הבית היה פתוח.</p>
<p>אי אפשר להבטיח שאף קונטיינר לא ייפרץ. אפשר להחליט כמה רחוק הפורץ יגיע. נבנה את הקירות מבחוץ פנימה, account, רשת, יציאות ו-cluster, ואז נעשה את החלק שרוב הצוותים מדלגים עליו: נוכיח שהם מחזיקים. בסוף תוכל לעקוב אחרי המסלול של התוקף הזה, ולהגיד איפה כל צעד היה אמור להיעצר.</p>`
  },
  analogy: {
    en: "A modern bank building: a fence around the campus (account/org boundary), a separate building per department (VPC per environment), floors you can only reach with the right badge (subnets + security groups), a guard checking what leaves the building, not only what enters (egress control), and inside the vault room, every drawer has its own lock that checks who you are, not which corridor you came from (identity-based mesh policy). A flat network is an office where one stolen visitor badge opens every door — that's how attackers move from a printer to the payment database.",
    he: "בניין בנק מודרני: גדר סביב הקמפוס (גבול account/org), בניין נפרד לכל מחלקה (VPC לכל סביבה), קומות שמגיעים אליהן רק עם התג הנכון (subnets + security groups), שומר שבודק מה יוצא מהבניין ולא רק מה נכנס (בקרת egress), ובתוך חדר הכספות לכל מגירה מנעול משלה שבודק מי אתה ולא מאיזה מסדרון הגעת (מדיניות mesh מבוססת זהות). רשת שטוחה היא משרד שבו תג אורח אחד שנגנב פותח כל דלת — ככה תוקפים עוברים ממדפסת ל-DB של התשלומים."
  },
  sections: [
    {
      h: { en: "Many walls, starting with the account", he: "הרבה קירות, ומתחילים ב-account" },
      body: {
        en: `<p>Isolation is a stack of independent walls, so that one mistake doesn't open everything. This table lists them from the outside in. In the last column, ask what would still protect you if that row were missing:</p>
<table>
<tr><th>Layer</th><th>Control</th><th>Blast radius it limits</th></tr>
<tr><td>Org / account / subscription</td><td>Separate accounts per env + SCPs / Azure Policy</td><td>A leaked dev key can't touch prod at all</td></tr>
<tr><td>VPC / VNet</td><td>VPC per env (or per domain), no default peering</td><td>No route = no packet</td></tr>
<tr><td>Subnet tiers</td><td>public (LB only) / private app / data (no NAT)</td><td>DBs unreachable from the internet by design</td></tr>
<tr><td>Security group / NSG</td><td>Stateful allowlist by SG reference</td><td>Only the app tier talks to the DB port</td></tr>
<tr><td>NACL</td><td>Stateless subnet guardrail (deny lists)</td><td>Coarse backstop if an SG is wrong</td></tr>
<tr><td>Egress</td><td>NAT + FQDN allowlist proxy/firewall, VPC endpoints</td><td>Exfiltration and C2 callbacks</td></tr>
<tr><td>Kubernetes</td><td>Default-deny NetworkPolicy, L7 policy (Cilium)</td><td>Pod-to-pod lateral movement</td></tr>
<tr><td>Mesh / identity</td><td>mTLS + AuthorizationPolicy on SPIFFE identity</td><td>"Inside the network" no longer means trusted</td></tr>
</table>
<p>The strongest wall is the first. In a separate account, IAM, quotas, networking and billing are all separate, so a leaked dev key has nothing to touch in prod. On top of it you can set a guardrail that nobody inside the account can override, a Service Control Policy (SCP). This one keeps private accounts private:</p>
<pre>{ "Effect": "Deny",
  "Action": ["ec2:CreateInternetGateway",
             "ec2:AttachInternetGateway"],
  "Resource": "*",
  "Condition": { "ArnNotLike": {
     "aws:PrincipalArn":
       "arn:aws:iam::*:role/network-admin" } } }</pre>
<p>Only the network team's role may create or attach an internet gateway. An admin of the account who tries it gets a denial.</p>
<blockquote>💡 Real world: landing zones (AWS Control Tower, Azure Landing Zones, GCP Cloud Foundation) often grow to dozens of accounts, such as prod, staging, dev, shared-network, logging and security tooling, because an account is the cheapest hard boundary there is.</blockquote>
<p>Our attacker is already inside the prod account, though. What stands between the container and the database?</p>`,
        he: `<p>בידוד הוא ערימה של קירות בלתי תלויים, כדי שטעות אחת לא תפתח הכול. הטבלה מסדרת אותם מבחוץ פנימה. בעמודה האחרונה, שאל מה עדיין היה מגן עליך אילו השורה הזאת הייתה חסרה:</p>
<table>
<tr><th>שכבה</th><th>בקרה</th><th>איזה blast radius היא מגבילה</th></tr>
<tr><td>Org / account / subscription</td><td>accounts נפרדים לכל סביבה + SCPs / Azure Policy</td><td>מפתח dev שדלף לא יכול לגעת ב-prod בכלל</td></tr>
<tr><td>VPC / VNet</td><td>VPC לכל סביבה (או לכל domain), בלי peering ברירת מחדל</td><td>אין route = אין packet</td></tr>
<tr><td>שכבות subnets</td><td>public (רק LB) / private לאפליקציה / data (בלי NAT)</td><td>ה-DBs לא נגישים מהאינטרנט by design</td></tr>
<tr><td>Security group / NSG</td><td>allowlist stateful לפי הפניה ל-SG</td><td>רק שכבת האפליקציה מדברת עם פורט ה-DB</td></tr>
<tr><td>NACL</td><td>מעקה stateless ברמת ה-subnet (deny lists)</td><td>גיבוי גס אם SG שגוי</td></tr>
<tr><td>Egress</td><td>NAT + proxy/firewall עם allowlist של FQDNs, VPC endpoints</td><td>הוצאת מידע (exfiltration) ו-C2 callbacks</td></tr>
<tr><td>Kubernetes</td><td>NetworkPolicy של default-deny, מדיניות L7 (Cilium)</td><td>תנועה רוחבית pod-to-pod</td></tr>
<tr><td>Mesh / זהות</td><td>mTLS + AuthorizationPolicy על זהות SPIFFE</td><td>"בתוך הרשת" כבר לא אומר מהימן</td></tr>
</table>
<p>הקיר החזק ביותר הוא הראשון. ב-account נפרד גם IAM, גם quotas, גם הרשת וגם החיוב נפרדים, ולכן למפתח dev שדלף אין במה לגעת ב-prod. מעליו אפשר לשים מעקה שאף אחד בתוך ה-account לא יכול לעקוף, Service Control Policy (SCP). המעקה הזה שומר על accounts פרטיים פרטיים:</p>
<pre>{ "Effect": "Deny",
  "Action": ["ec2:CreateInternetGateway",
             "ec2:AttachInternetGateway"],
  "Resource": "*",
  "Condition": { "ArnNotLike": {
     "aws:PrincipalArn":
       "arn:aws:iam::*:role/network-admin" } } }</pre>
<p>רק ה-role של צוות הרשת יכול ליצור או לחבר internet gateway. אדמין של ה-account שמנסה מקבל סירוב.</p>
<blockquote>💡 מהשטח: Landing zones (AWS Control Tower, Azure Landing Zones, GCP Cloud Foundation) גדלים לא פעם לעשרות accounts, כמו prod, staging, dev, shared-network, logging וכלי אבטחה, כי account הוא הגבול הקשיח הכי זול שיש.</blockquote>
<p>אבל התוקף שלנו כבר בתוך ה-account של prod. מה עומד בין הקונטיינר ל-database?</p>`
      }
    },
    {
      h: { en: "Between the app and the database: subnets, SGs and NACLs", he: "בין האפליקציה ל-database: subnets, SGs ו-NACLs" },
      body: {
        en: `<p>Two kinds of rules, and they're easy to confuse. A <strong>security group</strong> (SG) is <em>stateful</em>: allow inbound 5432, and the reply is allowed automatically. A <strong>NACL</strong> works on the whole subnet and is <em>stateless</em>: rules are evaluated in number order, and you must explicitly allow the return traffic on ephemeral ports (1024–65535). So SGs carry the real policy, and NACLs are a coarse backstop, for example to keep internet traffic out of the data subnet.</p>
<p>An SG can name another SG instead of an address range. Look at the last line of the resource:</p>
<pre>resource "aws_security_group_rule" "db_from_app" {
  type                     = "ingress"
  from_port                = 5432
  to_port                  = 5432
  protocol                 = "tcp"
  security_group_id        = aws_security_group.db.id
  source_security_group_id = aws_security_group.app.id
}
# no rule from 0.0.0.0/0, no rule from the VPC CIDR</pre>
<p>The rule means "whoever belongs to the app group", so it follows the instances as they scale. Below it is the matching subnet plan. See what each tier may talk to:</p>
<pre>10.20.0.0/16  prod VPC
 10.20.0.0/22   public  a/b/c  -&gt; ALB, NAT GW only
 10.20.16.0/20  app     a/b/c  -&gt; EKS nodes / pods
 10.20.64.0/22  data    a/b/c  -&gt; RDS, Redis (no NAT route)</pre>
<p>The data tier has no route to the internet at all. Even a wrong security group can't expose it there.</p>
<blockquote>⚠️ Production tip: "allow from the VPC CIDR" is the most common lazy rule, and it turns the whole VPC into one flat zone. In audits, grep Terraform for <code>cidr_blocks = [var.vpc_cidr]</code>, and for <code>0.0.0.0/0</code> on SGs that don't belong to a load balancer.</blockquote>
<p>These rules decide who comes in. The attacker is inside and wants to get something <em>out</em>.</p>`,
        he: `<p>יש שני סוגי חוקים, וקל לבלבל ביניהם. <strong>Security group</strong> (SG) הוא <em>stateful</em>: מאפשרים inbound ל-5432, והתשובה מותרת אוטומטית. <strong>NACL</strong> עובד על כל ה-subnet והוא <em>stateless</em>: החוקים נבדקים לפי סדר המספרים, וצריך לאפשר במפורש את תעבורת החזרה על ה-ephemeral ports (1024–65535). לכן המדיניות האמיתית יושבת ב-SGs, וה-NACLs הם גיבוי גס, למשל כדי להשאיר תעבורת אינטרנט מחוץ ל-subnet של ה-data.</p>
<p>SG יכול להפנות ל-SG אחר במקום לטווח כתובות. הסתכל על השורה האחרונה של ה-resource:</p>
<pre>resource "aws_security_group_rule" "db_from_app" {
  type                     = "ingress"
  from_port                = 5432
  to_port                  = 5432
  protocol                 = "tcp"
  security_group_id        = aws_security_group.db.id
  source_security_group_id = aws_security_group.app.id
}
# no rule from 0.0.0.0/0, no rule from the VPC CIDR</pre>
<p>משמעות החוק היא "מי ששייך לקבוצה של האפליקציה", ולכן הוא עוקב אחרי ה-instances כשהם עושים scale. מתחתיו תוכנית ה-subnets המתאימה. ראה עם מי כל שכבה יכולה לדבר:</p>
<pre>10.20.0.0/16  prod VPC
 10.20.0.0/22   public  a/b/c  -&gt; ALB, NAT GW only
 10.20.16.0/20  app     a/b/c  -&gt; EKS nodes / pods
 10.20.64.0/22  data    a/b/c  -&gt; RDS, Redis (no NAT route)</pre>
<p>לשכבת ה-data אין בכלל route לאינטרנט. גם security group שגוי לא יכול לחשוף אותה שם.</p>
<blockquote>⚠️ טיפ לפרודקשן: "לאפשר מה-CIDR של ה-VPC" הוא החוק העצלן הכי נפוץ, והוא הופך את כל ה-VPC לאזור שטוח אחד. ב-audits עושים grep ב-Terraform על <code>cidr_blocks = [var.vpc_cidr]</code>, וגם על <code>0.0.0.0/0</code> ב-SGs שלא שייכים ל-load balancer.</blockquote>
<p>החוקים האלה קובעים מי נכנס. התוקף כבר בפנים, ורוצה להוציא משהו <em>החוצה</em>.</p>`
      }
    },
    {
      h: { en: "The way out: egress, private endpoints and metadata", he: "הדרך החוצה: egress, private endpoints ו-metadata" },
      body: {
        en: `<p>Most teams filter inbound traffic and leave outbound wide open. But an attacker needs the way out: to download tools, to call home (C2, command and control) and to send your data away. Three controls close most of it.</p>
<p><strong>Private endpoints</strong> (AWS PrivateLink and VPC endpoints, Azure Private Link, GCP PSC) reach S3, KMS, ECR and SaaS vendors without the internet. Add an <strong>endpoint policy</strong> that allows only <em>your</em> buckets. Without it, stolen credentials can copy data to the attacker's bucket through your own private path.</p>
<p>An <strong>FQDN allowlist</strong> decides which names the rest may reach. Send NAT traffic through AWS Network Firewall, Azure Firewall or a Squid or Envoy proxy that permits only <code>api.stripe.com</code>, <code>*.github.com</code> and so on. Log every denied domain, because it's a great detection signal.</p>
<p><strong>Cloud metadata</strong> (169.254.169.254) hands the node's credentials to whoever asks. IMDSv2 requires a session token obtained with PUT, which a simple SSRF can't send, and hop limit 1 keeps the answer from reaching a container. Here are the first and the third:</p>
<pre>{ "Statement": [{ "Effect": "Allow", "Principal": "*",
    "Action": ["s3:GetObject", "s3:PutObject"],
    "Resource": "arn:aws:s3:::acme-prod-*/*" }] }
# ^ S3 gateway endpoint policy: only our buckets

aws ec2 modify-instance-metadata-options \\
  --instance-id i-0abc --http-tokens required \\
  --http-put-response-hop-limit 1</pre>
<blockquote>💡 Real world: in the 2019 Capital One breach, an SSRF in a misconfigured WAF reached the IMDSv1 endpoint, stole the instance role's credentials, and listed and synced 700+ S3 buckets over the open internet. IMDSv2, a tight role and restricting S3 to your own network paths would each have made that chain much harder.</blockquote>
<p>The cloud's walls end at the node. Inside the cluster, pods are neighbours.</p>`,
        he: `<p>רוב הצוותים מסננים תעבורה נכנסת ומשאירים את היוצאת פתוחה לגמרי. אבל תוקף צריך את הדרך החוצה: להוריד כלים, להתקשר הביתה (C2, command and control) ולשלוח את המידע שלך. שלוש בקרות סוגרות את רוב הדרך.</p>
<p><strong>Private endpoints</strong> (AWS PrivateLink ו-VPC endpoints, Azure Private Link, GCP PSC) מגיעים ל-S3, ל-KMS, ל-ECR ולספקי SaaS בלי אינטרנט. מוסיפים <strong>endpoint policy</strong> שמרשה רק את ה-buckets <em>שלך</em>. בלעדיה, credentials גנובים יכולים להעתיק נתונים ל-bucket של התוקף דרך הנתיב הפרטי שלך.</p>
<p><strong>Allowlist של FQDNs</strong> קובע לאילו שמות כל השאר יכול להגיע. מנתבים את תעבורת ה-NAT דרך AWS Network Firewall, Azure Firewall או proxy של Squid או Envoy, שמרשה רק את <code>api.stripe.com</code>, את <code>*.github.com</code> וכדומה. רושמים בלוג כל domain שנחסם, כי זה סיגנל זיהוי מצוין.</p>
<p><strong>Cloud metadata</strong> (הכתובת 169.254.169.254) נותן את ה-credentials של ה-node לכל מי ששואל. IMDSv2 דורש session token שמקבלים ב-PUT, בקשה ש-SSRF רגיל לא מסוגל לשלוח. בנוסף, hop limit 1 לא נותן לתשובה להגיע לקונטיינר. הנה הבקרה הראשונה והשלישית:</p>
<pre>{ "Statement": [{ "Effect": "Allow", "Principal": "*",
    "Action": ["s3:GetObject", "s3:PutObject"],
    "Resource": "arn:aws:s3:::acme-prod-*/*" }] }
# ^ S3 gateway endpoint policy: only our buckets

aws ec2 modify-instance-metadata-options \\
  --instance-id i-0abc --http-tokens required \\
  --http-put-response-hop-limit 1</pre>
<blockquote>💡 מהשטח: בפריצה ל-Capital One ב-2019, SSRF ב-WAF שהוגדר לא נכון הגיע ל-endpoint של IMDSv1, גנב את ה-credentials של ה-role של ה-instance, ועשה list ו-sync ל-700+ buckets של S3 דרך האינטרנט הפתוח. IMDSv2, role הדוק והגבלה של S3 לנתיבי הרשת שלך היו מקשים מאוד על השרשרת הזאת, כל אחד בנפרד.</blockquote>
<p>הקירות של הענן נגמרים ב-node. בתוך ה-cluster, ה-pods הם שכנים.</p>`
      }
    },
    {
      h: { en: "Inside the cluster: from \"which IP\" to \"which service\"", he: "בתוך ה-cluster: מ\"איזה IP\" ל\"איזה שירות\"" },
      body: {
        en: `<p>By default every pod can reach every pod in every namespace. A <strong>NetworkPolicy</strong> changes that. Start each namespace with default-deny in both directions, and allow DNS in the same change, because without it no name resolves and everything seems broken:</p>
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
    - namespaceSelector:
        matchLabels:
          kubernetes.io/metadata.name: kube-system
      podSelector: { matchLabels: { k8s-app: kube-dns } }
    ports: [{ port: 53, protocol: UDP },
            { port: 53, protocol: TCP }]</pre>
<p>From here you add only the flows you need. NetworkPolicy knows IPs and ports (L3/L4), so it can't tell a read from a write. <strong>Cilium</strong> adds L7, meaning HTTP methods, paths and DNS names. Here <code>reports</code> may read balances from <code>ledger</code>, and nothing else:</p>
<pre>apiVersion: cilium.io/v2
kind: CiliumNetworkPolicy
metadata: { name: api-read-only, namespace: payments }
spec:
  endpointSelector: { matchLabels: { app: ledger } }
  ingress:
  - fromEndpoints: [{ matchLabels: { app: reports } }]
    toPorts:
    - ports: [{ port: "8080", protocol: TCP }]
      rules:
        http: [{ method: GET, path: "/v1/balances/.*" }]</pre>
<p>A service <strong>mesh</strong> (Istio, Linkerd) asks a different question: not where the call came from, but who made it. Each workload has an identity proven with mTLS. In this separate example, look at the <code>principals</code> line:</p>
<pre>apiVersion: security.istio.io/v1
kind: AuthorizationPolicy
metadata: { name: ledger-allow, namespace: payments }
spec:
  selector: { matchLabels: { app: ledger } }
  action: ALLOW
  rules:
  - from:
    - source:
        principals: ["cluster.local/ns/checkout/sa/api"]
    to:
    - operation: { methods: ["POST"], paths: ["/v1/entries"] }</pre>
<p>Only the <code>api</code> service account from <code>checkout</code> may post entries. A stolen IP address doesn't help an attacker here.</p>
<blockquote>⚠️ Production tip: a NetworkPolicy works only if the CNI (the cluster's network plugin) enforces it. Plain Flannel ignores it silently. Verify with a test pod after every CNI change.</blockquote>
<p>"Ignores it silently" should worry you. How do you know that any of these walls is really there?</p>`,
        he: `<p>כברירת מחדל כל pod יכול להגיע לכל pod בכל namespace. <strong>NetworkPolicy</strong> משנה את זה. מתחילים כל namespace עם default-deny בשני הכיוונים, ומאפשרים DNS באותו שינוי, כי בלעדיו אף שם לא נפתר והכול נראה שבור:</p>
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
    - namespaceSelector:
        matchLabels:
          kubernetes.io/metadata.name: kube-system
      podSelector: { matchLabels: { k8s-app: kube-dns } }
    ports: [{ port: 53, protocol: UDP },
            { port: 53, protocol: TCP }]</pre>
<p>מכאן מוסיפים רק את הזרימות שצריך. NetworkPolicy מכירה IPs ופורטים (L3/L4), ולכן היא לא מבדילה בין קריאה לכתיבה. <strong>Cilium</strong> מוסיף L7, כלומר methods ו-paths של HTTP ושמות DNS. כאן <code>reports</code> יכול לקרוא יתרות מ-<code>ledger</code>, ולא יותר מזה:</p>
<pre>apiVersion: cilium.io/v2
kind: CiliumNetworkPolicy
metadata: { name: api-read-only, namespace: payments }
spec:
  endpointSelector: { matchLabels: { app: ledger } }
  ingress:
  - fromEndpoints: [{ matchLabels: { app: reports } }]
    toPorts:
    - ports: [{ port: "8080", protocol: TCP }]
      rules:
        http: [{ method: GET, path: "/v1/balances/.*" }]</pre>
<p><strong>Service mesh</strong> (Istio, Linkerd) שואל שאלה אחרת: לא מאיפה הגיעה הקריאה, אלא מי קרא. לכל workload יש זהות שמוכחת ב-mTLS. בדוגמה הנפרדת הזאת, הסתכל על השורה של <code>principals</code>:</p>
<pre>apiVersion: security.istio.io/v1
kind: AuthorizationPolicy
metadata: { name: ledger-allow, namespace: payments }
spec:
  selector: { matchLabels: { app: ledger } }
  action: ALLOW
  rules:
  - from:
    - source:
        principals: ["cluster.local/ns/checkout/sa/api"]
    to:
    - operation: { methods: ["POST"], paths: ["/v1/entries"] }</pre>
<p>רק ה-service account בשם <code>api</code> מתוך <code>checkout</code> יכול לשלוח רשומות. כתובת IP גנובה לא עוזרת כאן לתוקף.</p>
<blockquote>⚠️ טיפ לפרודקשן: NetworkPolicy עובדת רק אם ה-CNI (תוסף הרשת של ה-cluster) אוכף אותה. Flannel רגיל מתעלם ממנה בשקט. מאמתים עם pod בדיקה אחרי כל שינוי CNI.</blockquote>
<p>"מתעלם בשקט" אמור להדאיג אותך. איך יודעים שהקירות האלה באמת קיימים?</p>`
      }
    },
    {
      h: { en: "Zero trust, and proving that the walls hold", he: "Zero trust, ואיך מוכיחים שהקירות מחזיקים" },
      body: {
        en: `<p>The idea behind the last section has a name. <strong>Zero trust</strong> (Google BeyondCorp, NIST SP 800-207) means that being inside the network gives you nothing: every request is authenticated, authorized per resource and encrypted. Employees reach internal apps through an identity-aware proxy (Google IAP, Cloudflare Access, Zscaler ZPA) that checks the user and the device, not through a VPN into a flat network. Between workloads the same idea is called <strong>microsegmentation</strong>.</p>
<p>What it prevents is <strong>lateral movement</strong>, going from the first broken host to the next. At Target (2013), attackers entered with an HVAC vendor's credentials, moved to the point-of-sale systems and stole 40 M cards. NotPetya (2017) spread across Maersk's flat Windows network in minutes. So assume that one host <em>will</em> be compromised, and size the walls so that it stays one host.</p>
<p><strong>Isolation you don't test is a rumor.</strong> Write down who may talk to whom, and try every row, especially those that should fail:</p>
<table>
<tr><th>From → To</th><th>Expected</th><th>Test</th></tr>
<tr><td>checkout pod → ledger:8080 POST</td><td>allow</td><td><code>curl -X POST ledger.payments:8080/v1/entries</code></td></tr>
<tr><td>reports pod → ledger:8080 POST</td><td>deny (403/drop)</td><td>same curl from reports</td></tr>
<tr><td>any pod → postgres:5432</td><td>deny except ledger</td><td><code>nc -zv -w2 pg.data 5432</code></td></tr>
<tr><td>any pod → 169.254.169.254</td><td>deny / timeout</td><td><code>curl -m2 169.254.169.254</code></td></tr>
<tr><td>any pod → example.org:443</td><td>deny (not on allowlist)</td><td><code>curl -m3 https://example.org</code></td></tr>
</table>
<p>Run this <strong>connectivity matrix</strong> as a job after every network change and every night, and fail it on any unexpected success. A simple Kubernetes Job is enough. AWS Reachability Analyzer and Network Access Analyzer, Azure Network Watcher and <code>cilium connectivity test</code> can help.</p>
<p>Now replay the pen test. The library is still old and the container still falls. The database refuses it, the metadata service times out, the unknown site is blocked, and each refusal is a log line that can page you. Continue with <a href="#/lesson/net-policy-vs-firewalls">NetworkPolicy versus firewalls</a>, or with <a href="#/lesson/pr-tenant-isolation-deep">tenant isolation</a>, the same question inside your data.</p>`,
        he: `<p>לרעיון שמאחורי החלק הקודם יש שם. <strong>Zero trust</strong> (BeyondCorp של Google, NIST SP 800-207) אומר שלהיות בתוך הרשת לא נותן לך כלום: כל בקשה עוברת אימות, הרשאה לכל משאב בנפרד והצפנה. עובדים מגיעים לאפליקציות פנימיות דרך identity-aware proxy (Google IAP, Cloudflare Access, Zscaler ZPA) שבודק את המשתמש ואת המכשיר, ולא דרך VPN לתוך רשת שטוחה. בין workloads אותו רעיון נקרא <strong>microsegmentation</strong>.</p>
<p>מה שזה מונע הוא <strong>תנועה רוחבית</strong> (lateral movement), מעבר מהמכונה הראשונה שנפרצה לבאה אחריה. ב-Target (2013) התוקפים נכנסו עם ה-credentials של ספק מיזוג אוויר, עברו למערכות הקופות וגנבו 40 מיליון כרטיסים. NotPetya (2017) התפשט ברשת ה-Windows השטוחה של Maersk תוך דקות. לכן מניחים שמכונה אחת <em>תיפרץ</em>, ובונים את הקירות כך שזה יישאר מכונה אחת.</p>
<p><strong>בידוד שלא בודקים הוא שמועה.</strong> רושמים מי יכול לדבר עם מי, ומנסים כל שורה, בעיקר את אלה שאמורות להיכשל:</p>
<table>
<tr><th>מ ← אל</th><th>צפוי</th><th>בדיקה</th></tr>
<tr><td>pod של checkout ← ledger:8080 POST</td><td>מותר</td><td><code>curl -X POST ledger.payments:8080/v1/entries</code></td></tr>
<tr><td>pod של reports ← ledger:8080 POST</td><td>חסום (403/drop)</td><td>אותו curl מ-reports</td></tr>
<tr><td>כל pod ← postgres:5432</td><td>חסום חוץ מ-ledger</td><td><code>nc -zv -w2 pg.data 5432</code></td></tr>
<tr><td>כל pod ← 169.254.169.254</td><td>חסום / timeout</td><td><code>curl -m2 169.254.169.254</code></td></tr>
<tr><td>כל pod ← example.org:443</td><td>חסום (לא ב-allowlist)</td><td><code>curl -m3 https://example.org</code></td></tr>
</table>
<p>מריצים את <strong>מטריצת הקישוריות</strong> הזאת כ-job אחרי כל שינוי רשת וגם כל לילה, ומכשילים אותה על כל הצלחה לא צפויה. Job פשוט ב-Kubernetes מספיק. יכולים לעזור גם AWS Reachability Analyzer ו-Network Access Analyzer, Azure Network Watcher והפקודה <code>cilium connectivity test</code>.</p>
<p>עכשיו נריץ שוב את מבדק החדירה. הספרייה עדיין ישנה והקונטיינר עדיין נופל. ה-database מסרב לו, שירות ה-metadata לא עונה, האתר הלא מוכר חסום, וכל סירוב הוא שורת לוג שיכולה להעיר אותך. המשך אל <a href="#/lesson/net-policy-vs-firewalls">NetworkPolicy מול firewalls</a>, או אל <a href="#/lesson/pr-tenant-isolation-deep">בידוד tenants</a>, אותה שאלה בתוך הנתונים שלך.</p>`
      }
    }
  ],
  diagram: `Defense in depth (prod account)

 Internet
   |  WAF + ALB (public subnet)            <- only LB is public
   v
 [app subnet]  pods --NetworkPolicy/mesh--> pods
   |   default-deny, allow by identity (SPIFFE)
   |--> VPC endpoints (S3/KMS/ECR, endpoint policy)
   |--> NAT -> egress firewall (FQDN allowlist) -> SaaS
   v
 [data subnet]  RDS/Redis  SG: only from app SG, no NAT route

 Separate accounts: prod | staging | dev | security | logging
 SCPs: no IGW outside network account, IMDSv2 required
 CI job: connectivity matrix must match expected allow/deny`,
  handsOn: [
    { cmd: "kubectl run probe --rm -it --image=nicolaka/netshoot -n payments -- sh -c 'nc -zv -w2 postgres.data 5432; curl -m2 169.254.169.254; curl -m3 https://example.org'", what: { en: "Become the attacker inside a namespace: try the DB, the cloud metadata endpoint and a random internet site. All three should fail under a correct policy.", he: "להיות התוקף בתוך namespace: לנסות את ה-DB, את ה-metadata endpoint של הענן ואתר אינטרנט אקראי. עם מדיניות נכונה שלושתם צריכים להיכשל." } },
    { cmd: "kubectl get networkpolicy -A -o custom-columns=NS:.metadata.namespace,NAME:.metadata.name,TYPES:.spec.policyTypes", what: { en: "Find namespaces without a default-deny policy (no policy at all = everything open).", he: "מוצאים namespaces בלי מדיניות default-deny (אין מדיניות בכלל = הכול פתוח)." } },
    { cmd: "aws ec2 describe-security-groups --query \"SecurityGroups[?IpPermissions[?IpRanges[?CidrIp=='0.0.0.0/0']]].[GroupId,GroupName]\" --output table", what: { en: "List security groups open to the world — every hit that isn't a load balancer is a finding.", he: "רשימת security groups שפתוחים לכל העולם — כל תוצאה שאינה load balancer היא ממצא." } },
    { cmd: "cilium connectivity test", what: { en: "Cilium's built-in suite: deploys test pods and verifies pod-to-pod, egress, DNS and policy enforcement end to end.", he: "חבילת הבדיקות המובנית של Cilium: פורסת pods לבדיקה ומאמתת pod-to-pod, egress, DNS ואכיפת מדיניות מקצה לקצה." } },
    { cmd: "aws ec2 describe-instances --query 'Reservations[].Instances[].[InstanceId,MetadataOptions.HttpTokens,MetadataOptions.HttpPutResponseHopLimit]' --output table", what: { en: "Audit IMDS: anything with HttpTokens=optional (IMDSv1 allowed) or hop limit > 1 on container hosts is exposed to SSRF credential theft.", he: "ביקורת IMDS: כל מה שיש לו HttpTokens=optional (IMDSv1 מותר) או hop limit גדול מ-1 ב-hosts של קונטיינרים חשוף לגניבת credentials דרך SSRF." } }
  ],
  mnemonic: {
    en: "\"Accounts, VPCs, Subnets, Groups, Egress, Pods, Identity — A-V-S-G-E-P-I: 'A Very Strong Gate Every Packet Inspects'. And: untested isolation is a rumor.\"",
    he: "\"Accounts, VPCs, Subnets, Groups, Egress, Pods, Identity — שבע שכבות, וכל אחת עומדת לבד. ובידוד שלא נבדק הוא שמועה.\""
  },
  pitfalls: [
    { en: "Default-deny ingress but no egress policy. The compromised pod can't be reached, but it can reach everything else — including the DB and the internet. Always set both policyTypes.", he: "default-deny ל-ingress בלי מדיניות egress. אי אפשר להגיע ל-pod הפרוץ, אבל הוא יכול להגיע לכל השאר — כולל ה-DB והאינטרנט. תמיד מגדירים את שני ה-policyTypes." },
    { en: "Forgetting DNS when adding default-deny egress — every service breaks with confusing timeouts. Add the allow-dns policy in the same change.", he: "לשכוח DNS כשמוסיפים default-deny ל-egress — כל השירותים נשברים עם timeouts מבלבלים. מוסיפים את מדיניות allow-dns באותו שינוי." },
    { en: "Peering everything with everything (or one Transit Gateway route table for all VPCs) 'for convenience'. You rebuilt the flat network one level up. Use separate TGW route tables per environment and explicit allowed paths.", he: "לעשות peering לכולם עם כולם (או route table אחת ב-Transit Gateway לכל ה-VPCs) 'בשביל הנוחות'. בנית מחדש את הרשת השטוחה רמה אחת למעלה. משתמשים ב-route tables נפרדות ב-TGW לכל סביבה ובמסלולים מותרים מפורשים." },
    { en: "Treating mesh mTLS as authorization. PeerAuthentication STRICT only proves who is calling; without AuthorizationPolicy every authenticated workload can still call every service.", he: "להתייחס ל-mTLS של ה-mesh כאל הרשאה. PeerAuthentication במצב STRICT רק מוכיח מי קורא; בלי AuthorizationPolicy כל workload מאומת עדיין יכול לקרוא לכל שירות." }
  ],
  interview: [
    { q: { en: "An attacker gets RCE in one public-facing pod. Walk me through what limits the damage in a well-designed platform.", he: "תוקף משיג RCE ב-pod אחד שפונה לציבור. תעביר אותי במה מגביל את הנזק בפלטפורמה מתוכננת היטב." },
      a: { en: "Pod runs as non-root with read-only FS and no service-account token unless needed (limits local escalation). Default-deny egress means it can't call arbitrary internet hosts or the metadata endpoint (IMDSv2, hop limit 1). NetworkPolicy/mesh policy lets it reach only its declared dependencies, and only with its own SPIFFE identity, so it can't call the ledger or the DB. Its IAM role (IRSA/Workload Identity) is scoped to its own resources. The account boundary keeps it out of other environments. Egress denials, unusual DNS and policy drops alert the SOC. Blast radius: one service's data, ideally one tenant's.", he: "ה-pod רץ כ-non-root עם FS לקריאה בלבד ובלי service-account token אם לא צריך (מגביל הסלמה מקומית). default-deny ל-egress אומר שהוא לא יכול לקרוא ל-hosts אקראיים באינטרנט או ל-metadata endpoint (IMDSv2, hop limit 1). NetworkPolicy/מדיניות mesh מרשים לו להגיע רק לתלויות המוצהרות שלו, ורק עם זהות ה-SPIFFE שלו, כך שהוא לא יכול לקרוא ל-ledger או ל-DB. ה-IAM role שלו (IRSA/Workload Identity) מוגבל למשאבים שלו. גבול ה-account משאיר אותו מחוץ לסביבות אחרות. חסימות egress, DNS חריג ו-drops של מדיניות מתריעים ל-SOC. ה-blast radius: הנתונים של שירות אחד, ובאידיאל של tenant אחד." } },
    { q: { en: "Security groups or NetworkPolicy or service mesh — which one do you need?", he: "Security groups או NetworkPolicy או service mesh — מה מהם צריך?" },
      a: { en: "They answer different questions at different layers, so for sensitive systems all three. SGs control which VMs/nodes and managed services (RDS, ElastiCache) can talk — pods on the same node share the node SG unless you use per-pod SGs. NetworkPolicy controls pod-to-pod by labels at L3/L4. A mesh adds cryptographic workload identity and L7 rules. For a small, low-risk system, SGs + default-deny NetworkPolicy is a solid baseline; add the mesh when you need identity-based authz, mTLS everywhere or L7 rules.", he: "הם עונים על שאלות שונות בשכבות שונות, אז במערכות רגישות — את שלושתם. SGs שולטים על אילו VMs/nodes ושירותים מנוהלים (RDS, ElastiCache) מדברים — pods על אותו node חולקים את ה-SG של ה-node אלא אם משתמשים ב-SGs פר-pod. NetworkPolicy שולטת על pod-to-pod לפי labels ב-L3/L4. Mesh מוסיף זהות workload קריפטוגרפית וחוקי L7. למערכת קטנה ובסיכון נמוך, SGs + NetworkPolicy של default-deny הם baseline טוב; מוסיפים mesh כשצריך authz מבוסס זהות, mTLS בכל מקום או חוקי L7." } }
  ],
  quiz: [
    { q: { en: "What is the key difference between a security group and a NACL?", he: "מה ההבדל המרכזי בין security group ל-NACL?" },
      options: [
        { en: "SGs are stateful and allow-only; NACLs are stateless, ordered, and need return-traffic rules", he: "SGs הם stateful ורק allow; NACLs הם stateless, מסודרים לפי סדר, וצריכים חוקים לתעבורת החזרה" },
        { en: "NACLs are attached to pods", he: "NACLs מוצמדים ל-pods" },
        { en: "SGs only work over IPv6", he: "SGs עובדים רק ב-IPv6" },
        { en: "There is no difference", he: "אין הבדל" }
      ], answer: 0,
      explain: { en: "Because NACLs are stateless you must allow ephemeral return ports explicitly; that's why they're used as coarse guardrails.", he: "בגלל ש-NACLs הם stateless צריך לאפשר במפורש את ה-ephemeral ports של החזרה; לכן משתמשים בהם כמעקות גסים." } },
    { q: { en: "You add a default-deny NetworkPolicy (Ingress+Egress) and every service starts timing out. The most likely missing rule?", he: "הוספת NetworkPolicy של default-deny (Ingress+Egress) וכל השירותים התחילו לעשות timeout. איזה חוק כנראה חסר?" },
      options: [
        { en: "An ingress rule for the API server", he: "חוק ingress ל-API server" },
        { en: "Egress to kube-dns on port 53", he: "Egress ל-kube-dns בפורט 53" },
        { en: "A rule for ICMP", he: "חוק ל-ICMP" },
        { en: "Nothing, the CNI is broken", he: "כלום, ה-CNI שבור" }
      ], answer: 1,
      explain: { en: "Name resolution is the first thing every client does; without DNS egress nothing resolves.", he: "רזולוציית שמות היא הדבר הראשון שכל לקוח עושה; בלי egress ל-DNS שום דבר לא נפתר." } },
    { q: { en: "Why add an endpoint policy to an S3 VPC endpoint?", he: "למה להוסיף endpoint policy ל-VPC endpoint של S3?" },
      options: [
        { en: "To make S3 faster", he: "כדי ש-S3 יהיה מהיר יותר" },
        { en: "Without it, stolen credentials can copy data to any bucket — including the attacker's — through your private path", he: "בלעדיה, credentials גנובים יכולים להעתיק נתונים לכל bucket — כולל של התוקף — דרך הנתיב הפרטי שלך" },
        { en: "It is required for HTTPS", he: "זה נדרש ל-HTTPS" },
        { en: "To enable versioning", he: "כדי להפעיל versioning" }
      ], answer: 1,
      explain: { en: "Private endpoints remove the internet path; the endpoint policy restricts which buckets that path can reach.", he: "Private endpoints מורידים את הנתיב דרך האינטרנט; ה-endpoint policy מגביל לאילו buckets הנתיב הזה יכול להגיע." } },
    { q: { en: "Which control turns 'is the caller on the right network?' into 'is the caller the right workload?'", he: "איזו בקרה הופכת את 'האם הקורא ברשת הנכונה?' ל-'האם הקורא הוא ה-workload הנכון?'" },
      options: [
        { en: "NACL", he: "NACL" },
        { en: "Route table", he: "Route table" },
        { en: "Mesh mTLS + AuthorizationPolicy on SPIFFE identities", he: "mTLS של mesh + AuthorizationPolicy על זהויות SPIFFE" },
        { en: "NAT gateway", he: "NAT gateway" }
      ], answer: 2,
      explain: { en: "Identity-based authorization is the core of zero trust between services; IPs are just a hint.", he: "הרשאה מבוססת זהות היא הליבה של zero trust בין שירותים; IPs הם רק רמז." } }
  ],
  related: ["net-isolation", "net-firewalls", "net-vpc", "k8s-security-policy", "staff-service-mesh", "staff-zero-trust-secrets", "staff-ebpf-cilium", "pr-network-plan", "pr-tenant-isolation-deep"]
});

/* ------------------------------------------------------------------ */
INFRA.lessons.push({
  id: "pr-tenant-isolation-deep",
  track: "principal",
  order: 92,
  icon: "🏢",
  level: 3,
  minutes: 18,
  title: { en: "Tenant Isolation in Depth: Enforce It Everywhere, Then Try to Break It", he: "בידוד tenants לעומק: לאכוף בכל מקום, ואז לנסות לשבור" },
  tldr: {
    en: "Carry a verified tenant id from the token to every store (DB via RLS, cache keys, object prefixes, indexes, topics, keys), pick a compute isolation level per tier, and keep an automated test that tries tenant A's token on tenant B's data — forever.",
    he: "מעבירים tenant id מאומת מה-token לכל store (DB דרך RLS, מפתחות cache, prefixes של אובייקטים, אינדקסים, topics, מפתחות הצפנה), בוחרים רמת בידוד compute לכל tier, ומחזיקים בדיקה אוטומטית שמנסה את ה-token של tenant A על הנתונים של tenant B — לתמיד."
  },
  intro: {
    en: `<p>An admin at one customer opens the billing page and sees another company's invoice. The query was right and the login worked. Two days earlier somebody added a cache, and its key didn't include the customer. The code review missed it, because nothing in the diff looked wrong.</p>
<p>In a multi-tenant system all customers (tenants) share the same code, and often the same tables. One forgotten detail anywhere shows one customer's data to another. In this lesson we follow a tenant id from the login token to every place that stores data, choose how much hardware tenants share, and end with a test that attacks our own system. By the end you'll know how to make that bug hard to write.</p>`,
    he: `<p>אדמין אצל לקוח אחד פותח את דף החיוב ורואה חשבונית של חברה אחרת. השאילתה הייתה נכונה וה-login עבד. יומיים קודם מישהו הוסיף cache, והמפתח שלו לא כלל את הלקוח. ה-code review פספס את זה, כי שום דבר ב-diff לא נראה שגוי.</p>
<p>במערכת multi-tenant כל הלקוחות (tenants) חולקים את אותו קוד, ולא פעם את אותן טבלאות. פרט אחד שנשכח במקום כלשהו מראה ללקוח אחד מידע של אחר. בשיעור הזה נעקוב אחרי tenant id מה-token של ה-login ועד כל מקום ששומר מידע, נבחר כמה חומרה tenants חולקים, ונסיים בבדיקה שתוקפת את המערכת שלנו. בסוף תדע איך לגרום לכך שיהיה קשה לכתוב את הבאג הזה.</p>`
  },
  analogy: {
    en: "A storage-unit company. The pool model is one big warehouse with numbered cages — cheap, but every cage lock must be perfect, and one forklift operator who grabs the wrong cage leaks a customer's belongings. Silo is a separate building per customer — expensive, but a mistake in one building can't touch another. Row-level security is a lock on every cage that checks your badge, so even an employee who walks into the wrong aisle can't open it. The cross-tenant test is the mystery shopper who rents cage 17 and every night tries to open cage 18.",
    he: "חברת מחסני אחסון. מודל ה-pool הוא מחסן ענק אחד עם כלובים ממוספרים — זול, אבל כל מנעול כלוב חייב להיות מושלם, ומפעיל מלגזה אחד שלוקח את הכלוב הלא נכון מדליף חפצים של לקוח. Silo הוא בניין נפרד לכל לקוח — יקר, אבל טעות בבניין אחד לא נוגעת באחר. Row-level security הוא מנעול על כל כלוב שבודק את התג שלך, כך שגם עובד שנכנס למעבר הלא נכון לא יכול לפתוח. הבדיקה בין tenants היא הלקוח הסמוי ששוכר את כלוב 17 ובכל לילה מנסה לפתוח את כלוב 18."
  },
  sections: [
    {
      h: { en: "Where does the tenant id come from?", he: "מאיפה מגיע ה-tenant id?" },
      body: {
        en: `<p>The number one cross-tenant bug is taking the tenant id from the wrong place: a URL parameter, a header or a body that the client controls. Whoever can write the value can become any customer. So it must come from the <strong>verified token</strong> (or the authenticated session), be set once at the edge, and travel with the request:</p>
<pre>// Express + AsyncLocalStorage (Node)
import { AsyncLocalStorage } from "node:async_hooks";
export const ctx = new AsyncLocalStorage();

app.use(async (req, res, next) =&gt; {
  const claims = await verifyJwt(req.headers.authorization);
  const tenantId = claims["tenant_id"];   // NOT req.query
  if (!tenantId) return res.status(401).end();
  ctx.run({ tenantId, userId: claims.sub }, next);
});

export const tenant = () =&gt; ctx.getStore().tenantId;</pre>
<p><code>AsyncLocalStorage</code> keeps a value for the duration of one request, so any function can call <code>tenant()</code> without receiving it as a parameter. A developer who writes a new endpoint gets the right tenant by default.</p>
<p>Three places need extra care. If the URL also contains a tenant (<code>/t/acme/invoices</code>), <strong>compare</strong> it with the token's and return 404 on a mismatch, but never use it. When work moves to a queue or a job, the request ends and the context with it. Put <code>tenant_id</code> in the message envelope, the trace baggage and the job payload, and let the consumer verify it and rebuild the context from the message. And support tools that act "as" a tenant need an explicit, audited impersonation flow, never a magic header.</p>
<blockquote>💡 Real world: most publicly reported SaaS leaks between tenants come from IDOR-style bugs (an object fetched by id without checking its tenant) and from cached responses keyed without the tenant. Defaults prevent both. Code review doesn't.</blockquote>
<p>The context knows the tenant. A developer can still forget to use it in a query.</p>`,
        he: `<p>באג ה-cross-tenant מספר אחת הוא לקחת את ה-tenant id מהמקום הלא נכון: פרמטר ב-URL, header או body שהלקוח שולט בהם. מי שיכול לכתוב את הערך יכול להפוך לכל לקוח. לכן הוא חייב להגיע מה-<strong>token המאומת</strong> (או מה-session המאומת), להיקבע פעם אחת ב-edge, ולנסוע עם הבקשה:</p>
<pre>// Express + AsyncLocalStorage (Node)
import { AsyncLocalStorage } from "node:async_hooks";
export const ctx = new AsyncLocalStorage();

app.use(async (req, res, next) =&gt; {
  const claims = await verifyJwt(req.headers.authorization);
  const tenantId = claims["tenant_id"];   // NOT req.query
  if (!tenantId) return res.status(401).end();
  ctx.run({ tenantId, userId: claims.sub }, next);
});

export const tenant = () =&gt; ctx.getStore().tenantId;</pre>
<p><code>AsyncLocalStorage</code> שומר ערך למשך בקשה אחת, ולכן כל פונקציה יכולה לקרוא ל-<code>tenant()</code> בלי לקבל אותו כפרמטר. מפתח שכותב endpoint חדש מקבל את ה-tenant הנכון כברירת מחדל.</p>
<p>שלושה מקומות דורשים תשומת לב. אם גם ב-URL יש tenant (<code>/t/acme/invoices</code>), <strong>משווים</strong> אותו לזה שב-token ומחזירים 404 כשאין התאמה, אבל אף פעם לא משתמשים בו. כשהעבודה עוברת לתור או ל-job, הבקשה נגמרת וההקשר נגמר איתה. לכן שמים <code>tenant_id</code> במעטפת ההודעה, ב-baggage של ה-trace וב-payload של ה-job, וה-consumer מאמת אותו ובונה את ההקשר מחדש מההודעה. וכלי תמיכה שפועלים "בתור" tenant צריכים תהליך impersonation מפורש שנרשם ב-audit, אף פעם לא header קסם.</p>
<blockquote>💡 מהשטח: רוב הדליפות בין tenants ב-SaaS שדווחו בפומבי מגיעות מבאגים בסגנון IDOR (אובייקט שנשלף לפי id בלי לבדוק למי הוא שייך) ומתשובות שנשמרו ב-cache בלי ה-tenant במפתח. ברירות מחדל מונעות את שניהם. Code review לא.</blockquote>
<p>ההקשר יודע מי ה-tenant. מפתח עדיין יכול לשכוח להשתמש בו בשאילתה.</p>`
      }
    },
    {
      h: { en: "Let Postgres check too: Row-Level Security", he: "שגם Postgres יבדוק: Row-Level Security" },
      body: {
        en: `<p>Row-Level Security (RLS) makes the database itself add <code>tenant_id = current tenant</code> to every query. A forgotten <code>WHERE</code> then returns only the current tenant's rows instead of everyone's. The setup has three parts: a role, a policy, and a value set per request:</p>
<pre>CREATE ROLE app_rw LOGIN NOBYPASSRLS;   -- app never owns tables
ALTER TABLE invoices ENABLE ROW LEVEL SECURITY;
ALTER TABLE invoices FORCE ROW LEVEL SECURITY;  -- owner too

CREATE POLICY tenant_isolation ON invoices
  USING (tenant_id =
         current_setting('app.tenant_id', true)::uuid)
  WITH CHECK (tenant_id =
         current_setting('app.tenant_id', true)::uuid);

-- per request, inside the transaction:
BEGIN;
SET LOCAL app.tenant_id = '6f1c2a9e-...';
SELECT * FROM invoices WHERE id = 42;  -- only this tenant
COMMIT;</pre>
<p>The <code>SELECT</code> at the end asks only for invoice 42. If it belongs to someone else, the answer is empty. <code>WITH CHECK</code> guards the other direction, so a row can't be written into another tenant either.</p>
<p>RLS has a reputation for failing quietly, and it's almost always one of these:</p>
<table>
<tr><th>Pitfall</th><th>What happens</th><th>Fix</th></tr>
<tr><td>App connects as superuser / table owner</td><td>Superusers and BYPASSRLS roles skip policies; owners skip unless FORCE</td><td>Dedicated NOBYPASSRLS role + FORCE RLS</td></tr>
<tr><td><code>SET</code> instead of <code>SET LOCAL</code> with a pool</td><td>The setting survives on the pooled connection → next request runs as the previous tenant</td><td><code>SET LOCAL</code> inside a transaction (or <code>set_config(..., true)</code>); reset on checkout</td></tr>
<tr><td>Missing setting</td><td><code>current_setting(..., true)</code> returns NULL → policy matches nothing (safe) — but errors if you omit <code>true</code>. On a pooled connection where it was set before, it returns <code>''</code> and the <code>::uuid</code> cast errors (still fails closed)</td><td>Keep the safe default; alert on queries with no tenant</td></tr>
<tr><td>Views / SECURITY DEFINER functions</td><td>Run with the owner's rights → can bypass RLS</td><td><code>security_invoker = true</code> on views (PG15+)</td></tr>
<tr><td>Migrations, analytics, backfills</td><td>Run as a privileged role and see everything</td><td>Separate audited role, never reachable from the app</td></tr>
</table>
<p>The second row is the dangerous one, because it works perfectly on a laptop with one user. A connection pool hands the same connection to the next request, and a plain <code>SET</code> is still there.</p>
<blockquote>⚠️ Production tip: PgBouncer in transaction mode with <code>SET LOCAL</code> is safe. Session-level <code>SET</code> with transaction pooling is a cross-tenant leak waiting to happen. Add a CI test that runs two tenants concurrently through the real pool.</blockquote>
<p>But our opening bug wasn't in the database at all.</p>`,
        he: `<p>Row-Level Security (RLS) גורם ל-database עצמו להוסיף <code>tenant_id = current tenant</code> לכל שאילתה. כש-<code>WHERE</code> נשכח, חוזרות רק השורות של ה-tenant הנוכחי במקום הנתונים של כולם. ב-setup יש שלושה חלקים: role, policy, וערך שנקבע בכל בקשה:</p>
<pre>CREATE ROLE app_rw LOGIN NOBYPASSRLS;   -- app never owns tables
ALTER TABLE invoices ENABLE ROW LEVEL SECURITY;
ALTER TABLE invoices FORCE ROW LEVEL SECURITY;  -- owner too

CREATE POLICY tenant_isolation ON invoices
  USING (tenant_id =
         current_setting('app.tenant_id', true)::uuid)
  WITH CHECK (tenant_id =
         current_setting('app.tenant_id', true)::uuid);

-- per request, inside the transaction:
BEGIN;
SET LOCAL app.tenant_id = '6f1c2a9e-...';
SELECT * FROM invoices WHERE id = 42;  -- only this tenant
COMMIT;</pre>
<p>ה-<code>SELECT</code> שבסוף מבקש רק את חשבונית 42. אם היא שייכת למישהו אחר, התשובה ריקה. <code>WITH CHECK</code> שומר על הכיוון השני, כך שגם אי אפשר לכתוב שורה לתוך tenant אחר.</p>
<p>ל-RLS יש שם של משהו שנכשל בשקט, וכמעט תמיד זה אחד מאלה:</p>
<table>
<tr><th>מלכודת</th><th>מה קורה</th><th>תיקון</th></tr>
<tr><td>האפליקציה מתחברת כ-superuser / בעלים של הטבלה</td><td>Superusers ו-roles עם BYPASSRLS מדלגים על policies; בעלים מדלגים אלא אם יש FORCE</td><td>role ייעודי עם NOBYPASSRLS + FORCE RLS</td></tr>
<tr><td><code>SET</code> במקום <code>SET LOCAL</code> עם pool</td><td>ההגדרה שורדת על ה-connection ב-pool ← הבקשה הבאה רצה בתור ה-tenant הקודם</td><td><code>SET LOCAL</code> בתוך טרנזקציה (או <code>set_config(..., true)</code>); איפוס ב-checkout</td></tr>
<tr><td>ההגדרה חסרה</td><td><code>current_setting(..., true)</code> מחזיר NULL ← ה-policy לא מתאים לכלום (בטוח) — אבל זורק שגיאה אם משמיטים את ה-<code>true</code>. על connection מה-pool שההגדרה כבר נקבעה בו בעבר, הוא מחזיר <code>''</code> וה-cast ל-<code>::uuid</code> נכשל (כלומר עדיין fail closed)</td><td>שומרים על ברירת המחדל הבטוחה; מתריעים על queries בלי tenant</td></tr>
<tr><td>Views / פונקציות SECURITY DEFINER</td><td>רצות עם ההרשאות של הבעלים ← יכולות לעקוף RLS</td><td><code>security_invoker = true</code> על views (PG15+)</td></tr>
<tr><td>Migrations, אנליטיקה, backfills</td><td>רצים כ-role עם הרשאות ורואים הכול</td><td>role נפרד עם audit, שאף פעם לא נגיש מהאפליקציה</td></tr>
</table>
<p>השורה השנייה היא המסוכנת, כי היא עובדת מצוין על לפטופ עם משתמש אחד. Connection pool נותן את אותו connection לבקשה הבאה, ו-<code>SET</code> רגיל עדיין שם.</p>
<blockquote>⚠️ טיפ לפרודקשן: PgBouncer במצב transaction עם <code>SET LOCAL</code> הוא בטוח. <code>SET</code> ברמת session עם transaction pooling הוא דליפה בין tenants שמחכה לקרות. הוסף ל-CI בדיקה שמריצה שני tenants במקביל דרך ה-pool האמיתי.</blockquote>
<p>אבל הבאג שפתח את השיעור בכלל לא היה ב-database.</p>`
      }
    },
    {
      h: { en: "Every other place that stores data", he: "כל שאר המקומות ששומרים מידע" },
      body: {
        en: `<p>It was in the first row of this table. Each store needs its own version of "the tenant is part of the address". As you read, count how many of them your system has:</p>
<table>
<tr><th>Store</th><th>Isolation technique</th><th>Example</th></tr>
<tr><td>Cache (Redis)</td><td>Tenant in every key (via a wrapper, not by hand); per-tenant memory limits for big tenants</td><td><code>t:6f1c:invoice:42</code></td></tr>
<tr><td>CDN / HTTP cache</td><td>Never cache authenticated responses publicly; <code>Cache-Control: private</code>, or tenant in the cache key</td><td><code>Vary: Authorization</code></td></tr>
<tr><td>Object storage</td><td>Prefix per tenant + IAM condition on session tag; or bucket per tenant for silo tier</td><td><code>s3://docs/tenant=6f1c/...</code></td></tr>
<tr><td>Search</td><td>Index per tenant (big) or shared index + mandatory filter via filtered alias</td><td>alias <code>t-6f1c</code> with <code>term: {tenant_id}</code></td></tr>
<tr><td>Queues / topics</td><td>tenant_id in envelope; topic per tier; ACLs; per-tenant consumer quotas</td><td>Kafka key = tenant_id for ordering</td></tr>
<tr><td>Encryption keys</td><td>KEK per tenant (or per tier) in KMS → crypto-shredding, BYOK for enterprise</td><td><code>alias/tenant-6f1c</code></td></tr>
</table>
<p>In Redis the wrapper matters more than the format. If developers call a helper that adds the prefix, nobody can forget it.</p>
<p>Object storage can go further and make the cloud refuse. The service assumes a role with a session tag, a label attached to its temporary credentials, and the policy puts that label into the path:</p>
<pre>{ "Effect": "Allow",
  "Action": ["s3:GetObject", "s3:PutObject"],
  "Resource":
   "arn:aws:s3:::docs/tenant=\${aws:PrincipalTag/tenant}/*" }
# sts:AssumeRole ... --tags Key=tenant,Value=6f1c
# a bug that builds the wrong prefix gets AccessDenied</pre>
<p>A bug that builds the wrong prefix now ends with AccessDenied and not with a leak. It's the storage version of RLS.</p>
<blockquote>💡 Real world: AWS's guidance for SaaS tenant isolation works this way, with credentials scoped to one tenant, issued by a "token vending machine" or through ABAC session tags. Even when the application code is wrong, the credential it holds can't read another tenant's objects.</blockquote>
<p>Data is covered. The tenants still share something else: the machines.</p>`,
        he: `<p>הוא היה בשורה הראשונה של הטבלה הזאת. כל store צריך גרסה משלו ל"ה-tenant הוא חלק מהכתובת". תוך כדי קריאה, ספור כמה מהם יש במערכת שלך:</p>
<table>
<tr><th>Store</th><th>טכניקת בידוד</th><th>דוגמה</th></tr>
<tr><td>Cache (Redis)</td><td>tenant בכל מפתח (דרך wrapper, לא ביד); מגבלות זיכרון פר-tenant ל-tenants גדולים</td><td><code>t:6f1c:invoice:42</code></td></tr>
<tr><td>CDN / HTTP cache</td><td>אף פעם לא שומרים תשובות מאומתות ב-cache ציבורי; <code>Cache-Control: private</code>, או tenant במפתח ה-cache</td><td><code>Vary: Authorization</code></td></tr>
<tr><td>Object storage</td><td>prefix לכל tenant + תנאי IAM על session tag; או bucket לכל tenant ב-tier של silo</td><td><code>s3://docs/tenant=6f1c/...</code></td></tr>
<tr><td>חיפוש</td><td>index לכל tenant (גדולים) או index משותף + פילטר חובה דרך filtered alias</td><td>alias <code>t-6f1c</code> עם <code>term: {tenant_id}</code></td></tr>
<tr><td>תורים / topics</td><td>tenant_id במעטפה; topic לכל tier; ACLs; quotas פר-tenant ל-consumers</td><td>ב-Kafka: key = tenant_id בשביל סדר</td></tr>
<tr><td>מפתחות הצפנה</td><td>KEK לכל tenant (או tier) ב-KMS ← crypto-shredding, BYOK ל-enterprise</td><td><code>alias/tenant-6f1c</code></td></tr>
</table>
<p>ב-Redis ה-wrapper חשוב יותר מהפורמט. אם מפתחים קוראים ל-helper שמוסיף את ה-prefix, אף אחד לא יכול לשכוח אותו.</p>
<p>ב-object storage אפשר ללכת רחוק יותר ולגרום לענן עצמו לסרב. השירות עושה assume ל-role עם session tag, תווית שמוצמדת ל-credentials הזמניים שלו, וה-policy מכניסה את התווית לתוך הנתיב:</p>
<pre>{ "Effect": "Allow",
  "Action": ["s3:GetObject", "s3:PutObject"],
  "Resource":
   "arn:aws:s3:::docs/tenant=\${aws:PrincipalTag/tenant}/*" }
# sts:AssumeRole ... --tags Key=tenant,Value=6f1c
# a bug that builds the wrong prefix gets AccessDenied</pre>
<p>באג שבונה prefix לא נכון נגמר עכשיו ב-AccessDenied ולא בדליפה. זו הגרסה של RLS לעולם האחסון.</p>
<blockquote>💡 מהשטח: ההנחיות של AWS לבידוד tenants ב-SaaS עובדות ככה, עם credentials שמוגבלים ל-tenant אחד, שמגיעים מ-"token vending machine" או דרך session tags של ABAC. גם כשקוד האפליקציה שגוי, ה-credential שהוא מחזיק לא יכול לקרוא אובייקטים של tenant אחר.</blockquote>
<p>המידע מכוסה. ה-tenants עדיין חולקים משהו אחר: את המכונות.</p>`
      }
    },
    {
      h: { en: "How much hardware do they share?", he: "כמה חומרה הם חולקים?" },
      body: {
        en: `<p>It's a scale, from "everything" to "nothing", and the price climbs with it. Read the "what's shared" column as "what an attacker has to break":</p>
<table>
<tr><th>Level</th><th>What's shared</th><th>Cost</th><th>Typical tier</th></tr>
<tr><td>Shared pods (pool)</td><td>Process, memory, node</td><td>$</td><td>Free / SMB</td></tr>
<tr><td>Namespace + ResourceQuota + NetworkPolicy</td><td>Nodes, kernel, control plane</td><td>$$</td><td>Pro</td></tr>
<tr><td>Dedicated node pool (taints/tolerations)</td><td>Kernel per node is theirs; control plane shared</td><td>$$$</td><td>Enterprise</td></tr>
<tr><td>Sandboxed runtime (gVisor, Kata, Firecracker)</td><td>Kata, Firecracker: hardware only, each has its own guest kernel. gVisor: the host kernel, behind a user-space kernel</td><td>$$ + overhead</td><td>Untrusted code (CI runners, notebooks, plugins)</td></tr>
<tr><td>vCluster (virtual control plane)</td><td>Host nodes; own API server</td><td>$$$</td><td>Tenants that need their own CRDs/admin</td></tr>
<tr><td>Dedicated cluster / account (silo)</td><td>Nothing but the vendor</td><td>$$$$</td><td>Regulated / largest customers</td></tr>
</table>
<p>For your own code, the first rows are usually fine. The risky case is code that customers supply: CI jobs, functions, AI agents that execute tools. With a shared kernel, a container escape becomes a breach between tenants. AWS Lambda and Fargate use Firecracker microVMs for this reason (~125 ms boot, ~5 MB overhead).</p>
<p>Two of the middle rows are only a few lines of YAML:</p>
<pre>apiVersion: v1
kind: ResourceQuota
metadata: { name: tenant-quota, namespace: t-6f1c }
spec:
  hard:
    requests.cpu: "20"
    requests.memory: 64Gi
    pods: "200"
---
apiVersion: node.k8s.io/v1
kind: RuntimeClass
metadata: { name: gvisor }
handler: runsc     # pods set runtimeClassName: gvisor</pre>
<p>The quota caps what one namespace can take. The RuntimeClass lets a pod ask for gVisor by name.</p>
<p>The quota also hints at a second kind of failure. <strong>Noisy neighbors</strong> leak no data, but they take performance. Limit rate and concurrency per tenant at the gateway, and use weighted fair queuing in workers, so one tenant's import of 1 M jobs can't starve everyone. Add DB statement timeouts per tenant, move the biggest tenants to shards or cells of their own, and keep SLO dashboards per tenant, so you see it before they call.</p>
<p>All these walls were right on the day you built them. What about after the next deploy?</p>`,
        he: `<p>זה סולם, מ"הכול" ועד "כלום", והמחיר עולה איתו. קרא את העמודה "מה משותף" כאילו כתוב בה "מה תוקף צריך לשבור":</p>
<table>
<tr><th>רמה</th><th>מה משותף</th><th>עלות</th><th>tier טיפוסי</th></tr>
<tr><td>pods משותפים (pool)</td><td>Process, זיכרון, node</td><td>$</td><td>Free / SMB</td></tr>
<tr><td>Namespace + ResourceQuota + NetworkPolicy</td><td>Nodes, kernel, control plane</td><td>$$</td><td>Pro</td></tr>
<tr><td>Node pool ייעודי (taints/tolerations)</td><td>ה-kernel בכל node שלהם; ה-control plane משותף</td><td>$$$</td><td>Enterprise</td></tr>
<tr><td>Runtime מבודד (gVisor, Kata, Firecracker)</td><td>ב-Kata וב-Firecracker רק החומרה, לכל אחד guest kernel משלו. ב-gVisor ה-kernel של ה-host, מאחורי kernel ב-user-space</td><td>$$ + overhead</td><td>קוד לא מהימן (CI runners, notebooks, plugins)</td></tr>
<tr><td>vCluster (control plane וירטואלי)</td><td>ה-nodes של ה-host; API server משלהם</td><td>$$$</td><td>tenants שצריכים CRDs/admin משלהם</td></tr>
<tr><td>Cluster / account ייעודי (silo)</td><td>שום דבר חוץ מהספק</td><td>$$$$</td><td>לקוחות רגולטוריים / הכי גדולים</td></tr>
</table>
<p>לקוד שלך, השורות הראשונות בדרך כלל מספיקות. המקרה המסוכן הוא קוד שלקוחות מספקים: CI jobs, functions, AI agents שמריצים כלים. עם kernel משותף, container escape הופך לפריצה בין tenants. מהסיבה הזאת AWS Lambda ו-Fargate משתמשים ב-microVMs של Firecracker (~125 ms לאתחול, ~5 MB overhead).</p>
<p>שתיים מהשורות האמצעיות הן רק כמה שורות YAML:</p>
<pre>apiVersion: v1
kind: ResourceQuota
metadata: { name: tenant-quota, namespace: t-6f1c }
spec:
  hard:
    requests.cpu: "20"
    requests.memory: 64Gi
    pods: "200"
---
apiVersion: node.k8s.io/v1
kind: RuntimeClass
metadata: { name: gvisor }
handler: runsc     # pods set runtimeClassName: gvisor</pre>
<p>ה-quota מגביל כמה namespace אחד יכול לקחת. ה-RuntimeClass מאפשר ל-pod לבקש gVisor לפי שם.</p>
<p>ה-quota גם רומז על כשל מסוג שני. <strong>שכנים רועשים</strong> לא מדליפים מידע, אבל לוקחים ביצועים. מגבילים קצב ו-concurrency לכל tenant ב-gateway, ומשתמשים ב-weighted fair queuing ב-workers, כדי ש-import של מיליון jobs אצל tenant אחד לא ירעיב את כולם. מוסיפים statement timeouts לכל tenant ב-DB, מעבירים את הגדולים ביותר ל-shards או cells משלהם, ומחזיקים דשבורד SLO לכל tenant, כדי לראות את זה לפני שהם מתקשרים.</p>
<p>כל הקירות האלה היו נכונים ביום שבו בנית אותם. ומה אחרי ה-deploy הבא?</p>`
      }
    },
    {
      h: { en: "Attack yourself every night", he: "לתקוף את עצמך בכל לילה" },
      body: {
        en: `<p>Isolation breaks silently: a new endpoint, a new cache, a new background job. So make the attack part of the test suite. The first test creates an object for tenant B and asks for it with tenant A's token, on <em>every</em> route:</p>
<pre># pytest — runs for EVERY route in the OpenAPI spec
@pytest.mark.parametrize("route", openapi_routes_with_ids())
def test_cross_tenant_denied(route, tenant_a, tenant_b):
    obj = create_resource(tenant_b, route.resource)
    url = route.path.format(id=obj.id)
    r = client.request(route.method, url,
                       headers=auth(tenant_a))
    # 404, not 403: don't confirm the id exists
    assert r.status_code == 404, f"{route} leaked B to A"

def test_list_never_mixes(tenant_a, tenant_b):
    seed(tenant_a, 3); seed(tenant_b, 5)
    items = client.get("/v1/invoices",
                       headers=auth(tenant_a)).json()
    assert {i["tenant_id"] for i in items} == {tenant_a.id}</pre>
<p>The routes come from the OpenAPI spec, so a new endpoint is tested without anyone remembering, and CI should fail if a route has no isolation test. The expected answer is 404 and not 403, because 403 confirms that the id exists and helps an attacker enumerate.</p>
<p>Test the layers below too. Connect to the database as the app's role without setting <code>app.tenant_id</code>, and check that every tenant table returns 0 rows. Then list the tables without RLS (<code>relrowsecurity = false</code>) and fail on any of them.</p>
<p>In production, keep <strong>canary tenants</strong>: synthetic customers whose data contains unique marker strings. A nightly job looks for the markers in other tenants' exports, search results and caches. And put <code>tenant_id</code> and <code>actor</code> on every log line and audit event, so you can alert when one request touches more than one tenant, and on every impersonation session.</p>
<p>Back to the billing page. With a cache wrapper the bug can't be written, with the generated test it's caught in CI, and with canaries it's found that night and not by a customer. The one line to keep: the tenant comes from the token, reaches every store, and somebody tries to break it every night. Continue with <a href="#/lesson/pr-multi-tenancy">multi-tenancy models</a> or with <a href="#/lesson/staff-cells-blast-radius">cells and blast radius</a>.</p>`,
        he: `<p>בידוד נשבר בשקט: endpoint חדש, cache חדש, background job חדש. לכן הופכים את ההתקפה לחלק מהבדיקות. הבדיקה הראשונה יוצרת אובייקט ל-tenant B ומבקשת אותו עם ה-token של tenant A, על <em>כל</em> route:</p>
<pre># pytest — runs for EVERY route in the OpenAPI spec
@pytest.mark.parametrize("route", openapi_routes_with_ids())
def test_cross_tenant_denied(route, tenant_a, tenant_b):
    obj = create_resource(tenant_b, route.resource)
    url = route.path.format(id=obj.id)
    r = client.request(route.method, url,
                       headers=auth(tenant_a))
    # 404, not 403: don't confirm the id exists
    assert r.status_code == 404, f"{route} leaked B to A"

def test_list_never_mixes(tenant_a, tenant_b):
    seed(tenant_a, 3); seed(tenant_b, 5)
    items = client.get("/v1/invoices",
                       headers=auth(tenant_a)).json()
    assert {i["tenant_id"] for i in items} == {tenant_a.id}</pre>
<p>ה-routes מגיעים מה-OpenAPI spec, ולכן endpoint חדש נבדק בלי שמישהו יזכור, וה-CI צריך להיכשל אם ל-route אין בדיקת בידוד. התשובה הצפויה היא 404 ולא 403, כי 403 מאשר שה-id קיים ועוזר לתוקף לעשות enumeration.</p>
<p>בודקים גם את השכבות שמתחת. מתחברים ל-database עם ה-role של האפליקציה בלי להגדיר <code>app.tenant_id</code>, ומוודאים שכל טבלת tenant מחזירה 0 שורות. אחר כך מוציאים רשימה של טבלאות בלי RLS (<code>relrowsecurity = false</code>), ונכשלים על כל אחת.</p>
<p>בפרודקשן מחזיקים <strong>canary tenants</strong>: לקוחות סינתטיים שבמידע שלהם יש מחרוזות סימון ייחודיות. Job לילי מחפש את הסימונים ב-exports, בתוצאות חיפוש וב-caches של tenants אחרים. ושמים <code>tenant_id</code> ו-<code>actor</code> בכל שורת לוג ובכל audit event, כדי להתריע כשבקשה אחת נוגעת ביותר מ-tenant אחד, ועל כל session של impersonation.</p>
<p>בחזרה לדף החיוב. עם wrapper ל-cache אי אפשר לכתוב את הבאג, עם הבדיקה האוטומטית תופסים אותו ב-CI, ועם canaries מוצאים אותו באותו לילה, ולא דרך לקוח. מה לזכור: ה-tenant מגיע מה-token, מגיע לכל store, ובכל לילה מישהו מנסה לשבור את זה. המשך אל <a href="#/lesson/pr-multi-tenancy">מודלים של multi-tenancy</a> או אל <a href="#/lesson/staff-cells-blast-radius">cells ו-blast radius</a>.</p>`
      }
    }
  ],
  diagram: `Tenant context, end to end

 JWT {sub, tenant_id}  --verify-->  edge middleware
        |  ctx.run({tenantId})   (never from URL/body)
        v
  service code ---------------------------------------
   | DB:     BEGIN; SET LOCAL app.tenant_id=...; (RLS)
   | Cache:  key "t:<tenant>:..."
   | S3:     role w/ session tag -> tenant=<id>/ prefix
   | Search: filtered alias per tenant
   | Queue:  envelope.tenant_id -> consumer re-sets ctx
   | KMS:    KEK alias/tenant-<id>
   ------------------------------------------------------
 CI: for each route: tenant A token on B's object -> 404
 Prod: canary tenants + alert if 1 request touches 2 tenants`,
  handsOn: [
    { cmd: "psql -c \"SELECT relname FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname='public' AND c.relkind='r' AND NOT c.relrowsecurity;\"", what: { en: "List tables without RLS enabled — every tenant-scoped table in this list is a gap.", he: "רשימת טבלאות בלי RLS — כל טבלה פר-tenant שמופיעה כאן היא חור." } },
    { cmd: "psql -c \"SELECT rolname, rolsuper, rolbypassrls FROM pg_roles WHERE rolcanlogin;\"", what: { en: "Check that the role your app logs in with is neither superuser nor BYPASSRLS.", he: "בודקים שה-role שהאפליקציה מתחברת איתו הוא לא superuser ולא BYPASSRLS." } },
    { cmd: "curl -s -o /dev/null -w '%{http_code}\\n' -H \"Authorization: Bearer $TOKEN_TENANT_A\" https://api.example.com/v1/invoices/$INVOICE_ID_OF_TENANT_B", what: { en: "The manual cross-tenant probe: tenant A's token on tenant B's invoice must return 404.", he: "הבדיקה הידנית בין tenants: ה-token של tenant A על חשבונית של tenant B חייב להחזיר 404." } },
    { cmd: "redis-cli --scan --pattern '*' | grep -v '^t:' | head", what: { en: "Find cache keys that don't start with the tenant prefix — each is a potential cross-tenant cache hit.", he: "מוצאים מפתחות cache שלא מתחילים ב-prefix של tenant — כל אחד מהם הוא פוטנציאל ל-cache hit בין tenants." } }
  ],
  mnemonic: {
    en: "\"Token → Context → Every store → Test the attack.\" The tenant comes from the token, never from the URL; and every night, tenant A tries to open tenant B's door.",
    he: "\"Token ← Context ← כל store ← לבדוק את המתקפה.\" ה-tenant מגיע מה-token, אף פעם לא מה-URL; ובכל לילה tenant A מנסה לפתוח את הדלת של tenant B."
  },
  pitfalls: [
    { en: "Using session-level SET app.tenant_id with a connection pool. The value sticks to the connection and the next request — from another tenant — inherits it. Use SET LOCAL inside the transaction.", he: "להשתמש ב-SET app.tenant_id ברמת session עם connection pool. הערך נדבק ל-connection והבקשה הבאה — מ-tenant אחר — יורשת אותו. משתמשים ב-SET LOCAL בתוך הטרנזקציה." },
    { en: "Background jobs and consumers that run 'as the system' without tenant context, then write results to the wrong tenant. Every job payload carries tenant_id and the worker re-establishes context before touching data.", he: "Background jobs ו-consumers שרצים 'בתור המערכת' בלי tenant context, ואז כותבים תוצאות ל-tenant הלא נכון. כל payload של job נושא tenant_id וה-worker בונה מחדש את ההקשר לפני שהוא נוגע בנתונים." },
    { en: "Caching an authenticated API response at the CDN or in a shared in-memory cache keyed only by URL. The next tenant hitting the same URL gets the previous tenant's data.", he: "לשמור תשובת API מאומתת ב-cache של ה-CDN או ב-cache משותף בזיכרון עם מפתח רק לפי URL. ה-tenant הבא שמגיע לאותו URL מקבל את הנתונים של ה-tenant הקודם." },
    { en: "Analytics and ML pipelines that copy all tenants' data into one warehouse with broad access. Isolation in the product means little if a data scientist's notebook can join every customer.", he: "Pipelines של אנליטיקה ו-ML שמעתיקים את הנתונים של כל ה-tenants ל-warehouse אחד עם גישה רחבה. בידוד במוצר לא שווה הרבה אם notebook של data scientist יכול לעשות join על כל הלקוחות." }
  ],
  interview: [
    { q: { en: "You're moving a single-tenant app to a pooled multi-tenant SaaS. What are your isolation guardrails?", he: "אתה מעביר אפליקציה single-tenant ל-SaaS מרובה tenants במודל pool. מה מעקות הבידוד שלך?" },
      a: { en: "Tenant from the verified token only, set once in middleware and propagated via context (including queue envelopes). tenant_id column on every tenant table with Postgres RLS (FORCE, NOBYPASSRLS app role, SET LOCAL per transaction). Tenant prefix enforced by wrappers for cache keys, object paths with ABAC session-tagged roles, filtered search aliases. Per-tenant KEKs for crypto-shredding. Gateway rate limits per tenant and fair queuing in workers. A generated cross-tenant test per route, a DB test that fails on tables without RLS, canary tenants in prod, and tenant_id on every log/audit line. Offer silo (own DB/cluster) as a paid tier for regulated customers.", he: "Tenant רק מה-token המאומת, נקבע פעם אחת ב-middleware ומועבר דרך context (כולל מעטפות של תורים). עמודת tenant_id בכל טבלת tenant עם RLS ב-Postgres (FORCE, role של האפליקציה עם NOBYPASSRLS, SET LOCAL בכל טרנזקציה). prefix של tenant נאכף ע\"י wrappers למפתחות cache, נתיבי אובייקטים עם roles מתויגים ב-ABAC, ו-filtered aliases בחיפוש. KEKs פר-tenant בשביל crypto-shredding. rate limits פר-tenant ב-gateway ו-fair queuing ב-workers. בדיקת cross-tenant שנוצרת לכל route, בדיקת DB שנכשלת על טבלאות בלי RLS, canary tenants בפרודקשן, ו-tenant_id על כל שורת לוג/audit. מציעים silo (DB/cluster משלהם) כ-tier בתשלום ללקוחות רגולטוריים." } },
    { q: { en: "When would you choose gVisor or Firecracker over plain containers?", he: "מתי תבחר ב-gVisor או Firecracker על פני קונטיינרים רגילים?" },
      a: { en: "When the code running is not yours: customer-supplied functions, CI jobs, notebooks, plugins, LLM agents executing tools. Plain containers share the host kernel, so one kernel exploit is a cross-tenant breach. gVisor intercepts syscalls in a user-space kernel (some I/O overhead, easy RuntimeClass switch); Firecracker/Kata give each workload its own lightweight VM with a hardware boundary. For first-party, trusted services the overhead usually isn't worth it.", he: "כשהקוד שרץ הוא לא שלך: functions שהלקוח מספק, CI jobs, notebooks, plugins, LLM agents שמריצים tools. קונטיינרים רגילים חולקים את ה-kernel של ה-host, אז exploit אחד ב-kernel הוא פריצה בין tenants. gVisor מיירט syscalls ב-kernel שרץ ב-user-space (קצת overhead ב-I/O, החלפה קלה דרך RuntimeClass); Firecracker/Kata נותנים לכל workload VM קל משלו עם גבול חומרה. לשירותים פנימיים ומהימנים בדרך כלל ה-overhead לא שווה את זה." } }
  ],
  quiz: [
    { q: { en: "Where must the tenant id come from?", he: "מאיפה חייב להגיע ה-tenant id?" },
      options: [
        { en: "A query parameter, for flexibility", he: "מ-query parameter, בשביל גמישות" },
        { en: "The verified token or authenticated session", he: "מה-token המאומת או מה-session המאומת" },
        { en: "The X-Tenant header the client sends", he: "מה-header X-Tenant שהלקוח שולח" },
        { en: "The request body", he: "מה-body של הבקשה" }
      ], answer: 1,
      explain: { en: "Anything the client controls can be changed by the client. The tenant is an authorization fact, so it comes from the credential.", he: "כל מה שהלקוח שולט בו הלקוח יכול לשנות. ה-tenant הוא עובדת הרשאה, אז הוא מגיע מה-credential." } },
    { q: { en: "Your app uses RLS, but a query returned another tenant's rows. Which is a likely cause?", he: "האפליקציה משתמשת ב-RLS, אבל query החזיר שורות של tenant אחר. מה סיבה סבירה?" },
      options: [
        { en: "The app connects as the table owner without FORCE ROW LEVEL SECURITY, or with a BYPASSRLS role", he: "האפליקציה מתחברת כבעלים של הטבלה בלי FORCE ROW LEVEL SECURITY, או עם role של BYPASSRLS" },
        { en: "RLS doesn't work with UUIDs", he: "RLS לא עובד עם UUIDs" },
        { en: "The table has an index", he: "לטבלה יש אינדקס" },
        { en: "The query used LIMIT", he: "ה-query השתמש ב-LIMIT" }
      ], answer: 0,
      explain: { en: "Owners skip policies unless FORCE is set, and superusers/BYPASSRLS always skip them. (A pooled session-level SET is the other classic.)", he: "בעלים מדלגים על policies אלא אם יש FORCE, ו-superusers/BYPASSRLS תמיד מדלגים. (SET ברמת session עם pool הוא הקלאסיקה השנייה.)" } },
    { q: { en: "What should the API return when tenant A requests tenant B's object by id?", he: "מה ה-API צריך להחזיר כש-tenant A מבקש אובייקט של tenant B לפי id?" },
      options: [
        { en: "200 with the object", he: "200 עם האובייקט" },
        { en: "403 Forbidden", he: "403 Forbidden" },
        { en: "404 Not Found", he: "404 Not Found" },
        { en: "500", he: "500" }
      ], answer: 2,
      explain: { en: "From tenant A's point of view the object doesn't exist; 403 would confirm it does.", he: "מנקודת המבט של tenant A האובייקט לא קיים; 403 היה מאשר שהוא קיים." } },
    { q: { en: "Which workload most needs a sandboxed runtime (gVisor/Firecracker)?", he: "לאיזה workload הכי צריך runtime מבודד (gVisor/Firecracker)?" },
      options: [
        { en: "Your own internal billing service", he: "שירות ה-billing הפנימי שלך" },
        { en: "Customer-submitted code in a shared CI runner fleet", he: "קוד שלקוחות שולחים ב-fleet משותף של CI runners" },
        { en: "A static website", he: "אתר סטטי" },
        { en: "A Redis cache", he: "cache של Redis" }
      ], answer: 1,
      explain: { en: "Untrusted code + shared kernel = one exploit away from a cross-tenant breach.", he: "קוד לא מהימן + kernel משותף = exploit אחד מפריצה בין tenants." } }
  ],
  related: ["pr-multi-tenancy", "pr-auth", "pr-network-isolation-deep", "pr-data-security", "pr-applied-crypto-pki", "staff-cells-blast-radius", "pr-rate-limiters", "flow-tenant-onboarding"]
});

/* ------------------------------------------------------------------ */
INFRA.lessons.push({
  id: "pr-data-security",
  track: "principal",
  order: 93,
  icon: "🗝️",
  level: 3,
  minutes: 16,
  title: { en: "Data Security: Classify, Encrypt, Tokenize, Govern, Delete", he: "אבטחת מידע: לסווג, להצפין, לעשות טוקניזציה, לנהל גישה, למחוק" },
  tldr: {
    en: "Classify data first, because the class decides everything else: which encryption layer (disk is not enough), whether to tokenize it out of your systems, who may access it and for how long, how it's masked outside prod, and when it must be deleted — everywhere, including backups.",
    he: "קודם מסווגים את המידע, כי הסיווג קובע את כל השאר: איזו שכבת הצפנה (דיסק זה לא מספיק), האם להוציא אותו מהמערכות בעזרת טוקניזציה, מי מורשה לגשת ולכמה זמן, איך מסווים אותו מחוץ לפרודקשן, ומתי הוא חייב להימחק — בכל מקום, כולל גיבויים."
  },
  intro: {
    en: `<p>A developer needs realistic data for a test, so they copy the production database to staging. Six weeks later the staging password turns up in a public chat export. The production disks were encrypted, access to production was tight, and none of it mattered: the data had already left.</p>
<p>Data security is about the data and not about the place where it happens to sit. We'll sort it by sensitivity, choose the encryption that fits, remove what we don't need, control who looks at it, and finally delete it everywhere. By the end you'll be able to say for any column which protections it needs, and why staging should never have had it.</p>`,
    he: `<p>מפתח צריך נתונים מציאותיים לבדיקה, אז הוא מעתיק את ה-database של prod ל-staging. שישה שבועות אחר כך הסיסמה של staging מופיעה ב-export ציבורי של צ'אט. הדיסקים ב-prod היו מוצפנים, הגישה ל-prod הייתה הדוקה, ושום דבר מזה לא עזר, כי המידע כבר יצא.</p>
<p>אבטחת מידע עוסקת במידע עצמו, ולא במקום שבו הוא יושב במקרה. נמיין אותו לפי רגישות, נבחר הצפנה שמתאימה, נוציא מה שלא צריך, נשלוט במי שמסתכל, ולבסוף נמחק אותו מכל מקום. בסוף תוכל להגיד על כל עמודה אילו הגנות היא צריכה, ולמה היא לא הייתה צריכה להגיע ל-staging.</p>`
  },
  analogy: {
    en: "A hospital. Brochures in the lobby are public; staff schedules are internal; patient files are confidential; the narcotics cabinet is restricted. Each gets a different lock, a different list of who can open it, and a log. Tokenization is giving the pharmacy a numbered claim ticket instead of the patient's full file. JIT access is the nurse who gets the cabinet key for one shift and returns it, and break-glass is the red emergency box: anyone can open it in a crisis, but an alarm rings and someone reviews it in the morning.",
    he: "בית חולים. העלונים בלובי ציבוריים; לוחות המשמרות פנימיים; תיקי המטופלים חסויים; ארון הסמים מוגבל. לכל אחד מנעול אחר, רשימה אחרת של מי מורשה לפתוח, ולוג. טוקניזציה היא לתת לבית המרקחת כרטיס עם מספר במקום התיק המלא של המטופל. JIT access היא האחות שמקבלת את מפתח הארון למשמרת אחת ומחזירה אותו, ו-break-glass היא הקופסה האדומה לחירום: כל אחד יכול לפתוח במשבר, אבל אזעקה מצלצלת ומישהו בודק את זה בבוקר."
  },
  sections: [
    {
      h: { en: "Classify first, because the class decides the rest", he: "קודם מסווגים, כי הסיווג קובע את השאר" },
      body: {
        en: `<p>You can't protect everything equally. Four classes are enough for most companies. Pick a column you know and read across its row:</p>
<table>
<tr><th>Class</th><th>Examples</th><th>Encryption</th><th>Access</th><th>Non-prod</th><th>Logs</th></tr>
<tr><td>Public</td><td>Docs, pricing</td><td>In transit</td><td>Anyone</td><td>OK</td><td>OK</td></tr>
<tr><td>Internal</td><td>Runbooks, metrics</td><td>At rest + transit</td><td>Employees (SSO)</td><td>OK</td><td>OK</td></tr>
<tr><td>Confidential</td><td>Customer data, emails, contracts</td><td>+ per-tenant keys</td><td>Role-based, need-to-know</td><td>Masked / synthetic</td><td>IDs only</td></tr>
<tr><td>Restricted</td><td>Card numbers, health, gov IDs, secrets</td><td>Field-level / tokenized</td><td>JIT, approved, recorded</td><td>Never</td><td>Never</td></tr>
</table>
<p>In our story the copied columns were Confidential or Restricted, and the "Non-prod" column already says no.</p>
<p>Make the class machine-readable. Tag columns in the schema (<code>COMMENT ON COLUMN users.ssn IS 'class=restricted'</code>, dbt meta, Atlan or DataHub tags), and tag buckets and topics too. Then scanners such as Amazon Macie, Google Sensitive Data Protection and Microsoft Purview can find restricted data where it shouldn't be.</p>
<blockquote>💡 Real world: the cheapest restricted data is the data you don't store. Card numbers handed to Stripe or Adyen through hosted fields never touch your servers, and your PCI scope shrinks from hundreds of controls (SAQ D) to a short questionnaire (SAQ A).</blockquote>
<p>For what you do keep, the table says "encryption", a word that covers several very different things.</p>`,
        he: `<p>אי אפשר להגן על הכול באותה מידה, וגם לא כדאי לנסות. ארבע רמות מספיקות לרוב החברות. בחר עמודה שאתה מכיר, מצא את השורה שלה, וקרא לרוחב:</p>
<table>
<tr><th>סיווג</th><th>דוגמאות</th><th>הצפנה</th><th>גישה</th><th>מחוץ ל-prod</th><th>לוגים</th></tr>
<tr><td>Public</td><td>תיעוד, מחירון</td><td>In transit</td><td>כולם</td><td>בסדר</td><td>בסדר</td></tr>
<tr><td>Internal</td><td>Runbooks, metrics</td><td>At rest + transit</td><td>עובדים (SSO)</td><td>בסדר</td><td>בסדר</td></tr>
<tr><td>Confidential</td><td>נתוני לקוחות, מיילים, חוזים</td><td>+ מפתחות פר-tenant</td><td>לפי role, need-to-know</td><td>ממוסך / סינתטי</td><td>רק IDs</td></tr>
<tr><td>Restricted</td><td>מספרי כרטיס, מידע רפואי, ת"ז, סודות</td><td>ברמת שדה / טוקניזציה</td><td>JIT, באישור, מוקלט</td><td>אף פעם</td><td>אף פעם</td></tr>
</table>
<p>החלטה אחת, הסיווג, ענתה על חמש שאלות. בסיפור שלנו העמודות שהועתקו היו Confidential או Restricted, והעמודה "מחוץ ל-prod" כבר אומרת לא.</p>
<p>מסמך לא יאכוף את זה, ולכן הופכים את הסיווג לקריא למכונה. מתייגים עמודות בסכמה (<code>COMMENT ON COLUMN users.ssn IS 'class=restricted'</code>, dbt meta, תגיות ב-Atlan או ב-DataHub), וגם buckets ו-topics. אז סורקים כמו Amazon Macie, Google Sensitive Data Protection ו-Microsoft Purview יכולים למצוא מידע restricted במקום שהוא לא אמור להיות בו.</p>
<blockquote>💡 מהשטח: המידע ה-restricted הכי זול הוא מידע שלא שומרים. מספרי כרטיסים שעוברים ל-Stripe או ל-Adyen דרך hosted fields לא נוגעים בשרתים שלך, וה-PCI scope מתכווץ ממאות בקרות (SAQ D) לשאלון קצר (SAQ A).</blockquote>
<p>על מה שכן שומרים, כתוב בטבלה "הצפנה". המילה הזאת מכסה כמה דברים שונים מאוד.</p>`
      }
    },
    {
      h: { en: "\"It's encrypted\": against whom?", he: "\"זה מוצפן\": מפני מי?" },
      body: {
        en: `<p>Every layer of encryption stops somebody and lets somebody else through. The right-hand column is the one people forget:</p>
<table>
<tr><th>Layer</th><th>Protects against</th><th>Does NOT protect against</th></tr>
<tr><td>Disk / volume / TDE</td><td>Stolen disk, decommissioned hardware</td><td>Anyone with DB credentials, SQL injection, backups read by the DB</td></tr>
<tr><td>TLS in transit (mTLS inside)</td><td>Sniffing, MITM on the network</td><td>Compromised endpoint</td></tr>
<tr><td>Application / field-level</td><td>DBAs, DB dumps, SQLi on other columns, analytics copies</td><td>Compromised app process holding the key</td></tr>
<tr><td>Client-side / end-to-end</td><td>The service provider itself</td><td>Server-side search/processing (you can't query it)</td></tr>
<tr><td>Confidential computing (Nitro Enclaves, AMD SEV-SNP, Intel TDX)</td><td>Host operator, hypervisor, memory dumps</td><td>Bugs in the code inside the enclave</td></tr>
</table>
<p>With disk encryption alone, whoever logs in to the database reads plaintext. Against a leaked DB password you need the third row: the application encrypts the field, and the database never holds the key.</p>
<p>That raises a problem: how do you search a column you can't read? <strong>Randomized</strong> encryption (AES-GCM) gives a different ciphertext each time, so you can't query it. <strong>Deterministic</strong> encryption (AES-SIV) gives the same output for the same input. It allows equality lookups but reveals which values repeat. The common middle path keeps the randomized ciphertext and adds a separate <strong>blind index</strong>, an HMAC of the normalized value with its own key:</p>
<pre>email_ct    = aes_gcm(dek, nonce, "dana@acme.io")  # randomized
email_bidx  = hmac_sha256(bidx_key, "dana@acme.io")[:16]
-- lookup:  WHERE email_bidx = :hmac_of_input
-- MongoDB Queryable Encryption / AWS DB Encryption SDK
-- implement this pattern for you</pre>
<p>To find a user, compute the HMAC of the address they typed and compare. The database matches values without knowing them.</p>
<p>Whoever has the key can reverse encryption. Sometimes it's better to have nothing to reverse.</p>`,
        he: `<p>כל שכבת הצפנה עוצרת מישהו ונותנת למישהו אחר לעבור. העמודה האחרונה היא זו ששוכחים לשאול עליה:</p>
<table>
<tr><th>שכבה</th><th>מגינה מפני</th><th>לא מגינה מפני</th></tr>
<tr><td>Disk / volume / TDE</td><td>דיסק גנוב, חומרה שהוצאה משימוש</td><td>כל מי שיש לו credentials ל-DB, SQL injection, גיבויים שה-DB קורא</td></tr>
<tr><td>TLS in transit (בפנים mTLS)</td><td>האזנה, MITM ברשת</td><td>endpoint פרוץ</td></tr>
<tr><td>Application / field-level</td><td>DBAs, dumps של DB, SQLi על עמודות אחרות, עותקים לאנליטיקה</td><td>process של אפליקציה פרוצה שמחזיק את המפתח</td></tr>
<tr><td>Client-side / end-to-end</td><td>ספק השירות עצמו</td><td>חיפוש/עיבוד בצד השרת (אי אפשר לעשות עליו query)</td></tr>
<tr><td>Confidential computing (Nitro Enclaves, AMD SEV-SNP, Intel TDX)</td><td>מפעיל ה-host, ה-hypervisor, memory dumps</td><td>באגים בקוד שבתוך ה-enclave</td></tr>
</table>
<p>הצפנת דיסק שווה, אבל מי שמתחבר ל-database קורא plaintext. הדליפה מ-staging הייתה עוברת דרכה בלי להרגיש. מול סיסמת DB שדלפה צריך את השורה השלישית: האפליקציה מצפינה את השדה, וה-database אף פעם לא מחזיק את המפתח.</p>
<p>וזה יוצר בעיה: איך מחפשים בעמודה שאי אפשר לקרוא? הצפנה <strong>randomized</strong> (AES-GCM) נותנת ciphertext שונה בכל פעם, ולכן אי אפשר לעשות עליה query. הצפנה <strong>deterministic</strong> (AES-SIV) נותנת אותו פלט לאותו קלט. היא מאפשרת חיפוש לפי שוויון, אבל מגלה אילו ערכים חוזרים. הדרך האמצעית הנפוצה שומרת את ה-ciphertext האקראי ומוסיפה <strong>blind index</strong> נפרד, HMAC של הערך המנורמל עם מפתח משלו:</p>
<pre>email_ct    = aes_gcm(dek, nonce, "dana@acme.io")  # randomized
email_bidx  = hmac_sha256(bidx_key, "dana@acme.io")[:16]
-- lookup:  WHERE email_bidx = :hmac_of_input
-- MongoDB Queryable Encryption / AWS DB Encryption SDK
-- implement this pattern for you</pre>
<p>כדי למצוא משתמש, מחשבים את ה-HMAC של הכתובת שהוא הקליד ומשווים. ה-database מתאים בין ערכים בלי להכיר אותם.</p>
<p>הצפנה אפשר להפוך חזרה למי שיש מפתח. לפעמים עדיף שלא יהיה מה להפוך.</p>`
      }
    },
    {
      h: { en: "Tokens instead of values, fakes instead of copies", he: "מחליפים ערכים ב-tokens, ועותקים בנתונים מזויפים" },
      body: {
        en: `<p><strong>Tokenization</strong> replaces a sensitive value with a random stand-in. The real value lives only in a hardened <strong>vault</strong> (VGS, Skyflow, Basis Theory, your payment provider or an internal service). Follow the card number here and see where it stops:</p>
<pre>POST /vault/tokenize  {"value":"4111111111111111","type":"pan"}
-&gt; {"token":"tok_9fK2...","last4":"1111","brand":"visa"}

orders(id, card_token, card_last4)   -- no PAN anywhere
-- only the payment service may call /vault/detokenize</pre>
<p>The orders table has a token and four digits. Unlike a ciphertext, the token has no mathematical relation to the card, so no key turns it back, and systems that hold only tokens are out of compliance scope.</p>
<p><strong>Masking</strong> answers our opening story. Copying prod to staging is a common cause of real breaches: staging has weaker access, more people and test keys in Slack. Better ways, from best to worst:</p>
<ol>
<li><strong>Synthetic data</strong>, generated from the schema and realistic distributions (Faker, Tonic).</li>
<li><strong>A masked subset</strong> of prod: names → fake names, emails → <code>user123@example.test</code>, cards → tokens. The replacement can't be reversed, references between tables still match, and the job runs inside prod, so raw data never leaves.</li>
<li><strong>Dynamic masking</strong> at query time, for support and analyst roles that must work on live data.</li>
</ol>
<p>The third one can be a simple view. Look at what support sees, and at the last two lines:</p>
<pre>CREATE VIEW support_users AS   -- runs with the owner's rights
SELECT id,
       left(email, 2) || '***@' || split_part(email,'@',2)
         AS email_masked,
       '***-**-' || right(ssn, 4) AS ssn_masked
FROM users;
GRANT SELECT ON support_users TO support_role;
REVOKE ALL ON users FROM support_role;</pre>
<p>Support can read the view but not the table. That works because a regular Postgres view reaches the table with its owner's permissions. For the same reason it can bypass RLS, so grant it only to roles that may see every tenant.</p>
<p>Some people do need the real values sometimes. How do you let them in safely?</p>`,
        he: `<p><strong>טוקניזציה</strong> מחליפה ערך רגיש בתחליף אקראי. הערך האמיתי חי רק ב-<strong>vault</strong> מוקשח (VGS, Skyflow, Basis Theory, ספק התשלומים או שירות פנימי). עקוב כאן אחרי מספר הכרטיס, וראה איפה הוא נעצר:</p>
<pre>POST /vault/tokenize  {"value":"4111111111111111","type":"pan"}
-&gt; {"token":"tok_9fK2...","last4":"1111","brand":"visa"}

orders(id, card_token, card_last4)   -- no PAN anywhere
-- only the payment service may call /vault/detokenize</pre>
<p>בטבלת ההזמנות יש token וארבע ספרות. בניגוד ל-ciphertext, ל-token אין קשר מתמטי לכרטיס, ולכן אין מפתח שמחזיר אותו לאחור, ומערכות שמחזיקות רק tokens יוצאות מה-scope של ה-compliance.</p>
<p><strong>מיסוך</strong> עונה על הסיפור שפתח את השיעור. העתקה של prod ל-staging היא אחת הסיבות הנפוצות לפריצות אמיתיות: ב-staging הגישה חלשה יותר, יש יותר אנשים, ומפתחות בדיקה מסתובבים ב-Slack. יש דרכים טובות יותר לקבל נתונים מציאותיים, מהטובה לגרועה:</p>
<ol>
<li><strong>נתונים סינתטיים</strong>, שנוצרים מהסכמה ומהתפלגויות מציאותיות (Faker, Tonic).</li>
<li><strong>תת-קבוצה ממוסכת</strong> של prod: שמות ← שמות מזויפים, מיילים ← <code>user123@example.test</code>, כרטיסים ← tokens. אי אפשר להפוך את ההחלפה, ההפניות בין הטבלאות עדיין מתאימות, וה-job רץ בתוך prod, כך שהנתונים הגולמיים אף פעם לא יוצאים.</li>
<li><strong>מיסוך דינמי</strong> בזמן השאילתה, ל-roles של תמיכה ואנליסטים שחייבים לעבוד על נתונים חיים.</li>
</ol>
<p>השלישי יכול להיות view פשוט. הסתכל מה התמיכה רואה ממייל וממספר מזהה, ועל שתי השורות האחרונות:</p>
<pre>CREATE VIEW support_users AS   -- runs with the owner's rights
SELECT id,
       left(email, 2) || '***@' || split_part(email,'@',2)
         AS email_masked,
       '***-**-' || right(ssn, 4) AS ssn_masked
FROM users;
GRANT SELECT ON support_users TO support_role;
REVOKE ALL ON users FROM support_role;</pre>
<p>התמיכה יכולה לקרוא את ה-view אבל לא את הטבלה. זה עובד כי view רגיל ב-Postgres ניגש לטבלה בהרשאות של הבעלים שלו. מאותה סיבה הוא יכול לעקוף RLS, אז תן אותו רק ל-roles שמותר להם לראות את כל ה-tenants.</p>
<p>יש אנשים שלפעמים באמת צריכים את הערכים האמיתיים. איך נותנים להם להיכנס בלי להשאיר את הדלת פתוחה?</p>`
      }
    },
    {
      h: { en: "Who may look, and for how long", he: "מי מורשה להסתכל, ולכמה זמן" },
      body: {
        en: `<p>The rule is <strong>no standing access to restricted data.</strong> An engineer who needs prod data asks for it <strong>just in time</strong> (JIT): ticket and reason → approval by a peer or owner → a grant for 1–8 h → automatic revoke, with the session recorded. AWS IAM Identity Center with TEAM, Azure PIM, GCP PAM, Teleport and StrongDM do this.</p>
<p>At 3 am there may be nobody to approve. For that there is <strong>break-glass</strong>: a sealed emergency role that works without approval during a SEV1, pages security the moment it's used, records everything and requires a review within 24 h.</p>
<p>To know who read what in Postgres, use the pgaudit extension. The comments say which reads deserve an alert:</p>
<pre># postgresql.conf
shared_preload_libraries = 'pgaudit'
pgaudit.log = 'read, write, ddl, role'
pgaudit.log_relation = on
pgaudit.role = 'auditor'   # object-level audit via grants
-- ship to SIEM; alert on: SELECT * FROM users by a human,
-- &gt;10k rows exported, access outside business hours</pre>
<p>Services too: each gets its own DB role with minimal grants, only the payment service can detokenize, and analytics reads a de-identified replica. At the exits, <strong>DLP</strong> (data loss prevention) scans email, Slack, uploads to unknown domains and buckets that became public for card numbers, IDs and secrets, and blocks or alerts.</p>
<blockquote>⚠️ Production tip: review access every quarter with the owners (SOC 2 and ISO 27001 will ask). Every grant needs an owner, a reason and an expiry. "Temporary" admin rights from an incident two years ago are how many breaches escalate.</blockquote>
<p>There's one thing nobody can steal: data that no longer exists.</p>`,
        he: `<p>מתחילים מכלל אחד: <strong>אין גישה קבועה למידע restricted.</strong> מהנדס שצריך נתוני prod מבקש אותם <strong>just in time</strong> (JIT): טיקט וסיבה ← אישור של עמית או בעלים ← הרשאה ל-1–8 שעות ← שלילה אוטומטית, וה-session מוקלט. את זה עושים AWS IAM Identity Center עם TEAM, Azure PIM, GCP PAM, Teleport ו-StrongDM.</p>
<p>ב-3 בלילה אולי אין מי שיאשר. בשביל זה יש <strong>break-glass</strong>: role חירום חתום שעובד בלי אישור בזמן SEV1, מקפיץ את צוות האבטחה ברגע שמשתמשים בו, מקליט הכול ודורש review תוך 24 שעות.</p>
<p>צריך גם לדעת מי קרא מה. ב-Postgres התוסף pgaudit רושם את זה, וההערות אומרות אילו קריאות ראויות להתראה:</p>
<pre># postgresql.conf
shared_preload_libraries = 'pgaudit'
pgaudit.log = 'read, write, ddl, role'
pgaudit.log_relation = on
pgaudit.role = 'auditor'   # object-level audit via grants
-- ship to SIEM; alert on: SELECT * FROM users by a human,
-- &gt;10k rows exported, access outside business hours</pre>
<p>אותו רעיון חל גם על תוכנות. כל שירות מקבל role משלו ב-DB עם הרשאות מינימליות, רק שירות התשלומים יכול לעשות detokenize, והאנליטיקה קוראת מ-replica בלי מידע מזהה. ביציאות, <strong>DLP</strong> (data loss prevention) סורק מיילים, Slack, העלאות ל-domains לא מוכרים ו-buckets שהפכו לציבוריים, מחפש מספרי כרטיס, תעודות זהות וסודות, וחוסם או מתריע.</p>
<blockquote>⚠️ טיפ לפרודקשן: עוברים על ההרשאות בכל רבעון עם הבעלים (SOC 2 ו-ISO 27001 ישאלו). לכל הרשאה צריכים להיות בעלים, סיבה ותאריך תפוגה. הרשאות admin "זמניות" מתקלה לפני שנתיים הן הדרך שבה הרבה פריצות מסלימות.</blockquote>
<p>יש דבר אחד שאף אחד לא יכול לגנוב: מידע שכבר לא קיים.</p>`
      }
    },
    {
      h: { en: "Deleting it, everywhere", he: "למחוק אותו, מכל מקום" },
      body: {
        en: `<p>Data you keep forever is a liability you keep forever. Write a retention period for each type and, more important, name the mechanism that <em>enforces</em> it. These are example values:</p>
<table>
<tr><th>Data</th><th>Retention</th><th>Mechanism</th></tr>
<tr><td>Raw access logs with IPs</td><td>30 days</td><td>Log index ILM / bucket lifecycle rule</td></tr>
<tr><td>Support tickets</td><td>2 years after close</td><td>Nightly job, deletes + audit record</td></tr>
<tr><td>Invoices</td><td>7 years (tax law)</td><td>WORM storage (Object Lock compliance mode)</td></tr>
<tr><td>Closed account PII</td><td>30 days, then erase</td><td>Erasure workflow + per-user/tenant key shredding</td></tr>
<tr><td>Backups</td><td>35 days PITR + 12 monthly</td><td>Encrypted, separate account, expire automatically</td></tr>
</table>
<p>For logs in S3 the mechanism is a few lines:</p>
<pre>-- S3 lifecycle: raw logs expire after 30 days
{ "Rules": [{ "ID": "raw-logs-30d", "Status": "Enabled",
  "Filter": { "Prefix": "raw/" },
  "Expiration": { "Days": 30 },
  "NoncurrentVersionExpiration": { "NoncurrentDays": 7 } }] }</pre>
<p><code>NoncurrentVersionExpiration</code> is easy to miss: in a versioned bucket, "deleted" objects stay as old versions until it removes them.</p>
<p>Deletion must reach <strong>every copy</strong>: the primary DB, replicas, caches, search indexes, the warehouse, event streams (compacted tombstones), logs, ML features, vendors (send erasure requests to subprocessors) and backups. You can't edit an old backup. Let it expire within a documented window, or destroy the per-user or per-tenant key so its copy becomes unreadable (crypto-shredding).</p>
<blockquote>💡 Real world: regulators fine for keeping data too long, not only for leaking it. GDPR's storage-limitation principle and Israel's privacy rules both expect you to justify retention per purpose, and "we might need it someday" isn't a purpose.</blockquote>
<p>Back to the developer who needed test data. With classified columns, a masked dataset built inside prod and no standing access, that request has a safe answer. Remember that disk encryption protects the disk, not the data. Continue with <a href="#/lesson/pr-applied-crypto-pki">applied cryptography</a> for how the keys work, or with <a href="#/lesson/pr-privacy">privacy</a> for what the law asks.</p>`,
        he: `<p>מידע ששומרים לנצח הוא סיכון ששומרים לנצח. כותבים תקופת שמירה לכל סוג מידע, וחשוב מזה, מציינים מה המנגנון ש<em>אוכף</em> אותה. אלה ערכים לדוגמה:</p>
<table>
<tr><th>מידע</th><th>שמירה</th><th>מנגנון</th></tr>
<tr><td>Access logs גולמיים עם IPs</td><td>30 יום</td><td>ILM באינדקס הלוגים / lifecycle rule ב-bucket</td></tr>
<tr><td>טיקטים של support</td><td>שנתיים אחרי סגירה</td><td>job לילי, מוחק + רשומת audit</td></tr>
<tr><td>חשבוניות</td><td>7 שנים (חוק המס)</td><td>אחסון WORM (Object Lock במצב compliance)</td></tr>
<tr><td>PII של חשבון סגור</td><td>30 יום, ואז מחיקה</td><td>workflow של מחיקה + shredding למפתח פר-משתמש/tenant</td></tr>
<tr><td>גיבויים</td><td>35 יום PITR + 12 חודשיים</td><td>מוצפנים, account נפרד, פג תוקף אוטומטית</td></tr>
</table>
<p>בלי העמודה האחרונה, מדיניות היא רק משאלה. ללוגים ב-S3 המנגנון הוא כמה שורות:</p>
<pre>-- S3 lifecycle: raw logs expire after 30 days
{ "Rules": [{ "ID": "raw-logs-30d", "Status": "Enabled",
  "Filter": { "Prefix": "raw/" },
  "Expiration": { "Days": 30 },
  "NoncurrentVersionExpiration": { "NoncurrentDays": 7 } }] }</pre>
<p>את <code>NoncurrentVersionExpiration</code> קל לפספס: ב-bucket עם versioning, אובייקטים "מחוקים" נשארים כגרסאות ישנות עד שהוא מסיר אותם.</p>
<p>אותה מלכודת קיימת גם בגדול. מחיקה חייבת להגיע ל<strong>כל עותק</strong>: ה-DB הראשי, replicas, caches, אינדקסי חיפוש, ה-warehouse, event streams (tombstones עם compaction), לוגים, ML features, ספקים (שולחים בקשות מחיקה ל-subprocessors) וגיבויים. גיבוי ישן אי אפשר לערוך. נותנים לו לפוג בתוך חלון זמן מתועד, או משמידים את המפתח של המשתמש או ה-tenant כדי שהעותק לא יהיה קריא (crypto-shredding).</p>
<blockquote>💡 מהשטח: רגולטורים קונסים גם על שמירת מידע זמן רב מדי, לא רק על דליפה. עקרון הגבלת השמירה של GDPR וגם כללי הפרטיות בישראל מצפים שתצדיק את משך השמירה לכל מטרה, ו"אולי נצטרך את זה פעם" זו לא מטרה.</blockquote>
<p>בחזרה למפתח שהיה צריך נתוני בדיקה. עם סיווג לכל עמודה, dataset ממוסך שנבנה בתוך prod, בלי גישה קבועה ועם רשימה של כל העותקים, יש לבקשה הזאת תשובה בטוחה. זכור שהצפנת דיסק מגינה על הדיסק, לא על המידע. המשך אל <a href="#/lesson/pr-applied-crypto-pki">קריפטוגרפיה שימושית</a> כדי להבין איך המפתחות עובדים, או אל <a href="#/lesson/pr-privacy">פרטיות</a> כדי לדעת מה החוק דורש.</p>`
      }
    }
  ],
  diagram: `Data security controls by class

  classify (schema tags, scanners)
        |
  Public   -> TLS
  Internal -> + at-rest encryption, SSO access
  Confid.  -> + per-tenant KEK, RBAC, masked in non-prod
  Restrict -> + field-level enc / tokenization (vault)
              + JIT access (approve -> 4h -> revoke)
              + pgaudit -> SIEM alerts, DLP on egress
        |
  lifecycle: retention rules -> delete everywhere
             (DB, cache, search, DWH, logs, vendors)
             backups: expire window or crypto-shred key`,
  handsOn: [
    { cmd: "psql -c \"SELECT table_name, column_name FROM information_schema.columns WHERE column_name ~* '(ssn|passport|card|iban|dob|phone|email)';\"", what: { en: "First pass at discovery: find columns whose names suggest personal or restricted data, then classify and tag them.", he: "מעבר ראשון של גילוי: מוצאים עמודות שהשמות שלהן מרמזים על מידע אישי או restricted, ואז מסווגים ומתייגים." } },
    { cmd: "aws s3api get-bucket-encryption --bucket my-bucket && aws s3api get-public-access-block --bucket my-bucket", what: { en: "Check default encryption (and whether it's SSE-KMS with your key) and that public access is blocked.", he: "בודקים הצפנת ברירת מחדל (והאם זה SSE-KMS עם המפתח שלך) ושגישה ציבורית חסומה." } },
    { cmd: "aws macie2 create-classification-job --job-type ONE_TIME --name pii-scan --s3-job-definition '{\"bucketDefinitions\":[{\"accountId\":\"111122223333\",\"buckets\":[\"my-bucket\"]}]}'", what: { en: "Run an automated PII scan over a bucket (Amazon Macie) — the fastest way to learn where restricted data actually lives.", he: "מריצים סריקת PII אוטומטית על bucket (Amazon Macie) — הדרך המהירה ביותר ללמוד איפה מידע restricted באמת יושב." } },
    { cmd: "aws s3api get-bucket-lifecycle-configuration --bucket my-logs", what: { en: "Verify that the retention you wrote in the policy is actually enforced on the bucket.", he: "מוודאים שמדיניות השמירה שכתבת באמת נאכפת על ה-bucket." } }
  ],
  mnemonic: {
    en: "\"Classify → Minimize → Encrypt → Tokenize → Govern → Delete.\" C-M-E-T-G-D: 'Careful Minds Encrypt, Tokenize, Govern, Delete'. Disk encryption protects the disk, not the data.",
    he: "\"לסווג ← לצמצם ← להצפין ← לעשות טוקניזציה ← לנהל גישה ← למחוק.\" והצפנת דיסק מגינה על הדיסק, לא על המידע."
  },
  pitfalls: [
    { en: "Copying production into staging 'just for testing'. Staging has weaker controls and more access; it becomes the easiest place to steal prod data. Use synthetic or masked data produced inside prod.", he: "להעתיק את פרודקשן ל-staging 'רק לבדיקות'. ב-staging הבקרות חלשות יותר ויש יותר גישה; זה הופך למקום הכי קל לגנוב ממנו נתוני prod. משתמשים בנתונים סינתטיים או ממוסכים שמיוצרים בתוך prod." },
    { en: "Encrypting a field but logging it in plaintext on the way in (request logs, error messages, analytics events). Redact by class at the logger, and test it.", he: "להצפין שדה אבל לרשום אותו ב-plaintext בדרך פנימה (request logs, הודעות שגיאה, events של אנליטיקה). מסננים לפי סיווג ברמת ה-logger, ובודקים את זה." },
    { en: "A deletion job that cleans the primary DB but forgets the search index, warehouse and event topics. 'Deleted' users keep appearing in search and reports. Maintain a registry of every store holding each data class.", he: "job מחיקה שמנקה את ה-DB הראשי אבל שוכח את אינדקס החיפוש, ה-warehouse וה-topics. משתמשים 'מחוקים' ממשיכים להופיע בחיפוש ובדוחות. מחזיקים רשימה של כל store שמחזיק כל סוג מידע." },
    { en: "Standing admin access 'because on-call might need it'. Use JIT with fast approval and a break-glass path instead; standing access is what an attacker inherits when they phish an engineer.", he: "גישת admin קבועה 'כי ה-on-call אולי יצטרך'. משתמשים ב-JIT עם אישור מהיר ובנתיב break-glass במקום; גישה קבועה היא מה שהתוקף יורש כשהוא עושה phishing למהנדס." }
  ],
  interview: [
    { q: { en: "We store national ID numbers and need to search by them. How do you protect them?", he: "אנחנו שומרים מספרי תעודת זהות וצריכים לחפש לפיהם. איך אתה מגן עליהם?" },
      a: { en: "First question whether we need the full number at all (maybe last 4 + a verification step). If yes: classify as restricted, encrypt at the application layer with envelope encryption and AAD bound to the record, add a blind index (HMAC with a separate key, normalized input) for exact-match search, restrict detokenize/decrypt to one service role, keep it out of logs and non-prod, pgaudit + alerts on bulk reads, JIT for humans, and a per-user/tenant key so erasure can crypto-shred. Document retention.", he: "קודם שואלים אם בכלל צריך את המספר המלא (אולי 4 ספרות אחרונות + שלב אימות). אם כן: מסווגים כ-restricted, מצפינים ברמת האפליקציה עם envelope encryption ו-AAD שקשור לרשומה, מוסיפים blind index (HMAC עם מפתח נפרד, קלט מנורמל) לחיפוש התאמה מדויקת, מגבילים פענוח ל-role של שירות אחד, מוציאים מלוגים ומסביבות שאינן prod, pgaudit + התראות על קריאות בכמות, JIT לבני אדם, ומפתח פר-משתמש/tenant כך שמחיקה יכולה לעשות crypto-shredding. מתעדים את משך השמירה." } },
    { q: { en: "Tokenization vs encryption — when do you choose which?", he: "טוקניזציה מול הצפנה — מתי בוחרים מה?" },
      a: { en: "Tokenize when most systems only need a reference to the value (orders, refunds, analytics on last4) and you want those systems out of compliance scope — PCI is the classic case. Encrypt when the owning service must use the value itself frequently, or when the vault would become a latency/availability bottleneck. Often both: the vault encrypts internally, and everything else holds tokens.", he: "עושים טוקניזציה כשרוב המערכות צריכות רק הפניה לערך (הזמנות, החזרים, אנליטיקה על 4 ספרות אחרונות) ורוצים להוציא אותן מה-scope של ה-compliance — PCI הוא המקרה הקלאסי. מצפינים כשהשירות שמחזיק את המידע חייב להשתמש בערך עצמו לעתים קרובות, או כשה-vault היה הופך לצוואר בקבוק של latency/זמינות. לעתים קרובות גם וגם: ה-vault מצפין בפנים, וכל השאר מחזיקים tokens." } }
  ],
  quiz: [
    { q: { en: "Your RDS instance uses storage encryption. An attacker gets the app's DB password. What protects the SSN column?", he: "ל-RDS שלך יש הצפנת אחסון. תוקף משיג את סיסמת ה-DB של האפליקציה. מה מגן על עמודת ה-SSN?" },
      options: [
        { en: "Storage encryption", he: "הצפנת האחסון" },
        { en: "Nothing, unless the column is encrypted at the application/field level with a key the DB doesn't hold", he: "כלום, אלא אם העמודה מוצפנת ברמת האפליקציה/השדה עם מפתח שה-DB לא מחזיק" },
        { en: "TLS", he: "TLS" },
        { en: "The VPC", he: "ה-VPC" }
      ], answer: 1,
      explain: { en: "Storage encryption is transparent to anyone who can log in; it only protects the physical media.", he: "הצפנת אחסון שקופה לכל מי שיכול להתחבר; היא מגינה רק על המדיה הפיזית." } },
    { q: { en: "What makes tokenization reduce PCI scope?", he: "מה גורם לטוקניזציה להקטין את ה-PCI scope?" },
      options: [
        { en: "Tokens are encrypted with AES-256", he: "ה-tokens מוצפנים ב-AES-256" },
        { en: "Tokens have no mathematical relation to the card number, so systems holding only tokens don't store cardholder data", he: "ל-tokens אין קשר מתמטי למספר הכרטיס, אז מערכות שמחזיקות רק tokens לא שומרות נתוני כרטיס" },
        { en: "Tokens expire after one use", he: "tokens פגים אחרי שימוש אחד" },
        { en: "PCI doesn't apply to databases", he: "PCI לא חל על databases" }
      ], answer: 1,
      explain: { en: "Only the vault (or the PSP) holds real PANs; everything else is out of the cardholder data environment.", he: "רק ה-vault (או ספק התשלומים) מחזיקים מספרי כרטיס אמיתיים; כל השאר מחוץ לסביבת נתוני הכרטיס." } },
    { q: { en: "A DBA needs prod data for 2 hours to debug an incident. Best practice?", he: "DBA צריך נתוני prod לשעתיים כדי לדבג תקלה. מה ה-best practice?" },
      options: [
        { en: "Give them permanent read access", he: "לתת לו גישת קריאה קבועה" },
        { en: "Share the app's DB password in Slack", he: "לשתף את סיסמת ה-DB של האפליקציה ב-Slack" },
        { en: "Just-in-time access: approved, time-boxed, recorded, auto-revoked", he: "גישת just-in-time: באישור, מוגבלת בזמן, מוקלטת, נשללת אוטומטית" },
        { en: "Copy the DB to their laptop", he: "להעתיק את ה-DB ללפטופ שלו" }
      ], answer: 2,
      explain: { en: "JIT gives access when needed without leaving standing privileges for attackers to inherit.", he: "JIT נותן גישה כשצריך בלי להשאיר הרשאות קבועות שתוקפים יירשו." } },
    { q: { en: "A user requests erasure. Which store is most often forgotten?", he: "משתמש מבקש מחיקה. איזה store הכי הרבה פעמים נשכח?" },
      options: [
        { en: "The primary OLTP database", he: "ה-database הראשי של ה-OLTP" },
        { en: "Secondary copies: search index, warehouse, event topics, logs, vendors and backups", he: "עותקים משניים: אינדקס חיפוש, warehouse, event topics, לוגים, ספקים וגיבויים" },
        { en: "The user's browser", he: "הדפדפן של המשתמש" },
        { en: "DNS", he: "DNS" }
      ], answer: 1,
      explain: { en: "Erasure is a data-lineage problem: you need a registry of every place each data class flows to.", he: "מחיקה היא בעיית data lineage: צריך רשימה של כל מקום שכל סוג מידע זורם אליו." } }
  ],
  related: ["pr-privacy", "pr-applied-crypto-pki", "pr-backups-strategy", "pr-tenant-isolation-deep", "staff-zero-trust-secrets", "cloud-iam-security", "pr-security-owasp"]
});

/* ------------------------------------------------------------------ */
INFRA.glossary.push(
  { term: "Envelope encryption", track: "principal", lesson: "pr-applied-crypto-pki", def: { en: "Encrypt data locally with a per-object data key (DEK), and store that DEK wrapped by a key-encryption key (KEK) that never leaves the KMS/HSM.", he: "מצפינים נתונים מקומית עם data key (DEK) לכל אובייקט, ושומרים את ה-DEK עטוף ב-key-encryption key (KEK) שאף פעם לא יוצא מה-KMS/HSM." } },
  { term: "Forward secrecy", track: "principal", lesson: "pr-applied-crypto-pki", def: { en: "Session keys come from ephemeral key exchange (ECDHE), so stealing a server's long-term key later can't decrypt past recorded sessions.", he: "מפתחות הסשן נגזרים מ-key exchange זמני (ECDHE), כך שגניבת המפתח ארוך-הטווח של השרת בעתיד לא מאפשרת לפענח סשנים קודמים שהוקלטו." } },
  { term: "Certificate chain", track: "principal", lesson: "pr-applied-crypto-pki", def: { en: "Leaf certificate → intermediate CA(s) → trusted root. Servers must send the leaf plus intermediates; clients trust only roots.", he: "תעודת leaf ← CA ביניים ← root מהימן. שרתים חייבים לשלוח את ה-leaf ועוד ה-intermediates; לקוחות סומכים רק על roots." } },
  { term: "ACME", track: "principal", lesson: "pr-applied-crypto-pki", def: { en: "Automated Certificate Management Environment (RFC 8555): the protocol Let's Encrypt and cert-manager use to prove domain control and issue/renew certificates automatically.", he: "Automated Certificate Management Environment (RFC 8555): הפרוטוקול ש-Let's Encrypt ו-cert-manager משתמשים בו כדי להוכיח שליטה ב-domain ולהנפיק/לחדש תעודות אוטומטית." } },
  { term: "IMDSv2", track: "principal", lesson: "pr-network-isolation-deep", def: { en: "AWS instance metadata service v2: requires a session token obtained by PUT, and with hop limit 1 blocks containers and SSRF from stealing instance credentials.", he: "גרסה 2 של שירות ה-metadata של AWS: דורשת session token שמתקבל ב-PUT, ועם hop limit 1 חוסמת מקונטיינרים ומ-SSRF לגנוב את ה-credentials של ה-instance." } },
  { term: "Lateral movement", track: "principal", lesson: "pr-network-isolation-deep", def: { en: "An attacker pivoting from the first compromised host to other systems inside the network; flat networks make it easy, segmentation and identity-based policy stop it.", he: "תוקף שקופץ מהמכונה הראשונה שנפרצה למערכות אחרות בתוך הרשת; רשתות שטוחות מקלות על זה, סגמנטציה ומדיניות מבוססת זהות עוצרות את זה." } },
  { term: "Microsegmentation", track: "principal", lesson: "pr-network-isolation-deep", def: { en: "Fine-grained, per-workload network policy (allow only declared flows between specific services) instead of broad trusted zones.", he: "מדיניות רשת מפורטת לכל workload (רק זרימות מוצהרות בין שירותים ספציפיים) במקום אזורים מהימנים רחבים." } },
  { term: "BYPASSRLS", track: "principal", lesson: "pr-tenant-isolation-deep", def: { en: "Postgres role attribute that skips row-level security policies (superusers have it implicitly); the app's login role must be NOBYPASSRLS.", he: "תכונה של role ב-Postgres שמדלגת על מדיניות row-level security (ל-superusers יש אותה במובלע); ה-role שהאפליקציה מתחברת איתו חייב להיות NOBYPASSRLS." } },
  { term: "Tokenization", track: "principal", lesson: "pr-data-security", def: { en: "Replacing a sensitive value with a random surrogate token; the real value lives only in a vault, taking token-holding systems out of compliance scope.", he: "החלפת ערך רגיש ב-token אקראי; הערך האמיתי חי רק ב-vault, וכך מערכות שמחזיקות tokens יוצאות מה-scope של ה-compliance." } },
  { term: "Break-glass access", track: "principal", lesson: "pr-data-security", def: { en: "A pre-approved emergency path to privileged access that works without normal approval but alerts security, records everything and requires review afterwards.", he: "נתיב חירום מאושר מראש לגישה מורשית שעובד בלי האישור הרגיל, אבל מתריע לצוות האבטחה, מקליט הכול ודורש review אחר כך." } }
);
