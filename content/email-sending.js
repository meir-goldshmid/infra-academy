window.INFRA = window.INFRA || { lessons: [], glossary: [], scenarios: [] };

/* Sending email from an application in production: providers, streams, reputation,
   bounces/complaints, webhooks, Amazon SES specifics, architecture and monitoring.
   Builds on email-dns-spf-dkim-dmarc (DNS records) and pr-email-sms (SMTP basics). */
(function () {
  const T = (en, he) => ({ en, he });

  INFRA.lessons.push({
    id: "email-sending-infra",
    track: "networking",
    order: 160,
    icon: "📮",
    level: 2,
    minutes: 20,
    title: T("Sending email in production: providers, streams, bounces, webhooks and Amazon SES",
             "שליחת מייל בפרודקשן: ספקים, streams, bounces, webhooks ו-Amazon SES"),
    tldr: T(
      "Send through an email provider (SES, SendGrid, Postmark, Mailgun, Resend, Azure Communication Services, Brevo), not your own MTA. Split transactional and marketing mail into separate streams and subdomains so a campaign can't sink password resets, warm up new IPs and domains slowly, suppress hard bounces and complaints forever, keep the complaint rate well under 0.3%, verify and de-duplicate webhooks, and alert on bounce rate, complaint rate and time-to-inbox for OTP mail.",
      "שולחים דרך ספק מייל (SES, SendGrid, Postmark, Mailgun, Resend, Azure Communication Services, Brevo), לא דרך MTA משלך. מפרידים מייל טרנזקציוני ומייל שיווקי ל-streams ול-subdomains נפרדים, כדי שקמפיין לא יפיל את מיילי איפוס הסיסמה. עושים warm-up איטי ל-IP ולדומיין חדשים, מכניסים hard bounces ותלונות ל-suppression לתמיד, ושומרים את שיעור התלונות הרבה מתחת ל-0.3%. מאמתים webhooks ומסננים כפילויות, ומגדירים התראות על bounce rate, על complaint rate ועל הזמן עד ה-inbox של מיילי OTP."
    ),
    analogy: T(
      "Think of a courier company that delivers for you. The building's mailroom (the mailbox provider: Gmail, Outlook) remembers every courier by face and by the company logo on the van. If your marketing team sends one van full of flyers nobody wanted, the mailroom starts making your whole company wait in the lobby, including the courier carrying an urgent key (the password reset). So you send keys in a different van with a different logo, you start new vans with a few deliveries a day, and you stop knocking on doors where nobody lives.",
      "תחשוב על חברת שליחויות שמוסרת בשבילך. חדר הדואר של הבניין (ספק תיבות הדואר: Gmail, Outlook) זוכר כל שליח לפי הפנים ולפי הלוגו על הרכב. אם צוות השיווק שולח רכב אחד מלא פליירים שאף אחד לא ביקש, חדר הדואר מתחיל להשאיר את כל החברה שלך לחכות בלובי, כולל השליח שמביא מפתח דחוף (איפוס הסיסמה). לכן שולחים מפתחות ברכב אחר עם לוגו אחר, מתחילים רכב חדש עם מעט משלוחים ביום, ומפסיקים לדפוק על דלתות שאף אחד לא גר מאחוריהן."
    ),
    sections: [
      {
        h: T("Buy, don't build: email providers vs running your own MTA", "קונים, לא בונים: ספקי מייל מול MTA משלך"),
        body: T(
`<p>Lesson <code>email-dns-spf-dkim-dmarc</code> covers the DNS records and lesson <code>pr-email-sms</code> covers SMTP itself. This lesson is the sending side in production. The first decision is easy: <strong>use a provider</strong>. Running Postfix, Haraka or KumoMTA on your own IPs means port 25 unblocked by your cloud, PTR records, blocklist monitoring, feedback-loop sign-ups with every mailbox provider, bounce parsing and months of IP warm-up. That makes sense at hundreds of millions of messages a month with a deliverability team, not before.</p>
<table>
<tr><th>Provider</th><th>Interfaces</th><th>Pricing shape</th><th>Streams / separation</th><th>Dedicated IPs</th><th>Events</th></tr>
<tr><td>Amazon SES</td><td>API (sesv2) + SMTP relay</td><td>Pay per message (about $0.10 per 1,000) + extras</td><td>Configuration sets, tenants</td><td>Standard (you warm) or managed</td><td>SNS, EventBridge, Firehose, CloudWatch</td></tr>
<tr><td>SendGrid (Twilio)</td><td>API + SMTP</td><td>Monthly plan by volume</td><td>Subusers, IP pools</td><td>Higher plans</td><td>Signed event webhook</td></tr>
<tr><td>Postmark</td><td>API + SMTP</td><td>Monthly plan by volume</td><td>Message Streams (transactional / broadcast)</td><td>Add-on at high volume</td><td>Webhooks per stream</td></tr>
<tr><td>Mailgun (Sinch)</td><td>API + SMTP</td><td>Monthly plan by volume</td><td>Domains, IP pools; US and EU regions</td><td>Higher plans</td><td>Signed webhooks</td></tr>
<tr><td>Resend</td><td>API + SMTP</td><td>Monthly plan by volume</td><td>Domains, per-domain region</td><td>Add-on</td><td>Signed webhooks (Svix)</td></tr>
<tr><td>Azure Communication Services Email</td><td>API (SDKs) + SMTP</td><td>Pay per message + per MB</td><td>Custom or Azure-managed domains</td><td>Not offered as a product (verify)</td><td>Event Grid</td></tr>
<tr><td>Brevo</td><td>API + SMTP</td><td>Plans, marketing-first</td><td>Separate transactional and marketing platforms</td><td>Add-on</td><td>Webhooks</td></tr>
</table>
<p><strong>API or SMTP relay?</strong> Prefer the HTTP API: you get a message id back synchronously, clear error codes (throttled vs rejected), templates and tags. Use SMTP relay for software that only speaks SMTP (an old CRM, a monitoring box), usually through a local Postfix that queues and relays on port 587:</p>
<pre># /etc/postfix/main.cf - relay everything through the provider (SES shown)
relayhost = [email-smtp.eu-west-1.amazonaws.com]:587
smtp_sasl_auth_enable = yes
smtp_sasl_security_options = noanonymous
smtp_sasl_password_maps = hash:/etc/postfix/sasl_passwd
smtp_tls_security_level = encrypt
smtp_tls_note_starttls_offer = yes

# /etc/postfix/sasl_passwd  (chmod 600; SES SMTP credentials, NOT your IAM access key)
[email-smtp.eu-west-1.amazonaws.com]:587 AKIAEXAMPLESMTPUSER:BExampleSmtpPassword

$ sudo postmap /etc/postfix/sasl_passwd &amp;&amp; sudo systemctl reload postfix</pre>
<blockquote>💡 Real world: pick the provider by the boring things: region and data residency, whether it separates streams, how events are delivered, the account review policy, and support response when you are blocked. Price per 1,000 messages is rarely the deciding factor.</blockquote>`,
`<p>השיעור <code>email-dns-spf-dkim-dmarc</code> מכסה את רשומות ה-DNS, והשיעור <code>pr-email-sms</code> מכסה את SMTP עצמו. השיעור הזה הוא צד השליחה בפרודקשן. ההחלטה הראשונה קלה: <strong>משתמשים בספק</strong>. להריץ Postfix, Haraka או KumoMTA על כתובות IP משלך אומר לבקש מהענן לפתוח את פורט 25, לנהל רשומות PTR, לנטר blocklists, להירשם ל-feedback loops אצל כל ספק תיבות דואר, לפענח bounces ולעשות warm-up לכתובות במשך חודשים. זה הגיוני במאות מיליוני הודעות בחודש עם צוות deliverability ייעודי, לא לפני.</p>
<table>
<tr><th>ספק</th><th>ממשקים</th><th>מבנה תמחור</th><th>הפרדת streams</th><th>IP ייעודי</th><th>אירועים</th></tr>
<tr><td>Amazon SES</td><td>API (sesv2) ו-SMTP relay</td><td>לפי הודעה (בערך $0.10 לכל 1,000) ותוספות</td><td>Configuration sets, tenants</td><td>standard שאתה מחמם בעצמך, או managed</td><td>SNS, EventBridge, Firehose, CloudWatch</td></tr>
<tr><td>SendGrid (Twilio)</td><td>API ו-SMTP</td><td>תוכנית חודשית לפי נפח</td><td>Subusers, IP pools</td><td>בתוכניות הגבוהות</td><td>event webhook חתום</td></tr>
<tr><td>Postmark</td><td>API ו-SMTP</td><td>תוכנית חודשית לפי נפח</td><td>Message Streams נפרדים לטרנזקציוני ולשיווקי</td><td>תוספת בנפח גבוה</td><td>webhooks לכל stream</td></tr>
<tr><td>Mailgun (Sinch)</td><td>API ו-SMTP</td><td>תוכנית חודשית לפי נפח</td><td>דומיינים, IP pools; regions ב-US וב-EU</td><td>בתוכניות הגבוהות</td><td>webhooks חתומים</td></tr>
<tr><td>Resend</td><td>API ו-SMTP</td><td>תוכנית חודשית לפי נפח</td><td>דומיינים, region לכל דומיין</td><td>תוספת</td><td>webhooks חתומים (Svix)</td></tr>
<tr><td>Azure Communication Services Email</td><td>API (SDKs) ו-SMTP</td><td>לפי הודעה ולפי MB</td><td>דומיין משלך או דומיין מנוהל של Azure</td><td>לא מוצע כמוצר (כדאי לוודא)</td><td>Event Grid</td></tr>
<tr><td>Brevo</td><td>API ו-SMTP</td><td>תוכניות, מוכוון marketing</td><td>פלטפורמות נפרדות לטרנזקציוני ולשיווקי</td><td>תוספת</td><td>webhooks</td></tr>
</table>
<p><strong>API או SMTP relay?</strong> עדיף את ה-HTTP API: מקבלים message id מיד בתשובה, קודי שגיאה ברורים (throttled מול rejected), templates ו-tags. משתמשים ב-SMTP relay לתוכנה שמדברת רק SMTP (CRM ישן, שרת ניטור), בדרך כלל דרך Postfix מקומי שמחזיק תור ומעביר הלאה בפורט 587:</p>
<pre># /etc/postfix/main.cf - relay everything through the provider (SES shown)
relayhost = [email-smtp.eu-west-1.amazonaws.com]:587
smtp_sasl_auth_enable = yes
smtp_sasl_security_options = noanonymous
smtp_sasl_password_maps = hash:/etc/postfix/sasl_passwd
smtp_tls_security_level = encrypt
smtp_tls_note_starttls_offer = yes

# /etc/postfix/sasl_passwd  (chmod 600; SES SMTP credentials, NOT your IAM access key)
[email-smtp.eu-west-1.amazonaws.com]:587 AKIAEXAMPLESMTPUSER:BExampleSmtpPassword

$ sudo postmap /etc/postfix/sasl_passwd &amp;&amp; sudo systemctl reload postfix</pre>
<blockquote>💡 מהשטח: בוחרים ספק לפי הדברים המשעממים: region ומיקום הנתונים, האם הוא מפריד streams, איך מגיעים האירועים, מדיניות ה-review של החשבון, וכמה מהר התמיכה עונה כשאתה חסום. המחיר לכל 1,000 הודעות כמעט אף פעם לא מכריע.</blockquote>`
        )
      },
      {
        h: T("Separate streams, shared vs dedicated IPs, and warm-up", "streams נפרדים, IP משותף מול ייעודי, ו-warm-up"),
        body: T(
`<p>Mailbox providers score <strong>who</strong> is sending: mostly the authenticated domain (DKIM <code>d=</code>, the From: domain), and also the sending IP. If marketing and password resets share both, a bad campaign drags the resets into spam. So split them:</p>
<table>
<tr><th></th><th>Transactional</th><th>Marketing</th></tr>
<tr><td>Examples</td><td>password reset, OTP, receipt, invite</td><td>newsletter, promotion, re-engagement</td></tr>
<tr><td>From / DKIM domain</td><td><code>mail.example.com</code></td><td><code>news.example.com</code></td></tr>
<tr><td>Return-Path</td><td><code>bounce.mail.example.com</code></td><td><code>bounce.news.example.com</code></td></tr>
<tr><td>Provider separation</td><td>own stream / configuration set / subuser</td><td>own stream / configuration set / subuser</td></tr>
<tr><td>IPs</td><td>own pool (or shared, if low volume)</td><td>own pool</td></tr>
<tr><td>Unsubscribe header</td><td>not required</td><td>one-click required for bulk senders</td></tr>
</table>
<p><strong>Shared or dedicated IPs?</strong> On a shared pool you inherit the provider's (usually good) reputation and need no warm-up, but neighbours can hurt you a little. A dedicated IP is yours alone: good for steady volume (as a rule of thumb, tens of thousands of messages per day or more), bad for small or bursty volume, because receivers can't build a reputation for an IP that sends 200 messages a week.</p>
<p><strong>Warm-up</strong> means ramping volume slowly on a new IP <em>or</em> a new domain so receivers can watch engagement before you send at full rate. An illustrative ramp for one new dedicated IP (providers publish their own schedules):</p>
<pre>day   1:      200   (most engaged recipients first: opened in the last 30 days)
day   3:    1,000
day   7:    5,000
day  14:   40,000
day  21:  150,000
day  30:  full volume  - hold or step back if deferrals (4xx) or spam rate rise</pre>
<p>SES can do this for you: standard dedicated IPs have an auto warm-up option, and <strong>managed dedicated IPs</strong> size the pool and warm it per mailbox provider automatically.</p>
<blockquote>⚠️ Production tip: today reputation is mostly <strong>domain-based</strong>. A new IP warms in weeks; a domain that earned a bad name takes much longer to recover. Moving a bad campaign to a fresh IP does not hide it, because the DKIM domain follows it. Separate domains are what protect the transactional stream.</blockquote>`,
`<p>ספקי תיבות הדואר נותנים ציון ל<strong>מי</strong> ששולח: בעיקר לדומיין המאומת (ה-<code>d=</code> של DKIM, הדומיין שב-From:), וגם ל-IP השולח. אם השיווק ואיפוסי הסיסמה חולקים את שניהם, קמפיין גרוע גורר גם את האיפוסים ל-spam. לכן מפרידים:</p>
<table>
<tr><th></th><th>טרנזקציוני</th><th>שיווקי</th></tr>
<tr><td>דוגמאות</td><td>איפוס סיסמה, OTP, קבלה, הזמנה למערכת</td><td>ניוזלטר, מבצע, קמפיין החזרה</td></tr>
<tr><td>דומיין From ו-DKIM</td><td><code>mail.example.com</code></td><td><code>news.example.com</code></td></tr>
<tr><td>Return-Path</td><td><code>bounce.mail.example.com</code></td><td><code>bounce.news.example.com</code></td></tr>
<tr><td>הפרדה אצל הספק</td><td>stream, configuration set או subuser משלו</td><td>stream, configuration set או subuser משלו</td></tr>
<tr><td>כתובות IP</td><td>pool משלו (או משותף, בנפח נמוך)</td><td>pool משלו</td></tr>
<tr><td>header של הסרה מרשימה</td><td>לא חובה</td><td>one-click חובה לשולחי bulk</td></tr>
</table>
<p><strong>IP משותף או ייעודי?</strong> ב-pool משותף אתה יורש את המוניטין של הספק (בדרך כלל טוב) ולא צריך warm-up, אבל שכנים יכולים להזיק לך קצת. IP ייעודי הוא רק שלך: טוב לנפח יציב (כלל אצבע: עשרות אלפי הודעות ביום ומעלה), ורע לנפח קטן או קופצני, כי הצד המקבל לא יכול לבנות מוניטין ל-IP ששולח 200 הודעות בשבוע.</p>
<p><strong>Warm-up</strong> זה להעלות נפח לאט על IP חדש <em>או</em> על דומיין חדש, כדי שהצד המקבל יוכל לראות את ה-engagement לפני שאתה שולח בקצב מלא. דוגמה להמחשה ל-IP ייעודי חדש אחד (לספקים יש לוחות זמנים משלהם):</p>
<pre>day   1:      200   (most engaged recipients first: opened in the last 30 days)
day   3:    1,000
day   7:    5,000
day  14:   40,000
day  21:  150,000
day  30:  full volume  - hold or step back if deferrals (4xx) or spam rate rise</pre>
<p>ב-SES אפשר לתת לספק לעשות את זה: ל-IP ייעודי מסוג standard יש אפשרות של auto warm-up, ו-<strong>managed dedicated IPs</strong> קובעים את גודל ה-pool ועושים לו warm-up לכל ספק תיבות דואר באופן אוטומטי.</p>
<blockquote>⚠️ טיפ לפרודקשן: היום המוניטין מבוסס בעיקר על <strong>הדומיין</strong>. IP חדש מתחמם תוך שבועות; דומיין שצבר שם רע לוקח הרבה יותר זמן להתאושש. העברה של קמפיין גרוע ל-IP חדש לא מסתירה אותו, כי דומיין ה-DKIM עובר איתו. מה שמגן על ה-stream הטרנזקציוני זה דומיינים נפרדים.</blockquote>`
        )
      },
      {
        h: T("Bounces, complaints, suppression and one-click unsubscribe", "Bounces, תלונות, suppression והסרה ב-one-click"),
        body: T(
`<p>Lesson <code>grpc-http2-websocket-codes</code> lists the SMTP reply codes. What you do with them:</p>
<ul>
<li><strong>Hard bounce</strong> (5xx, e.g. <code>550 5.1.1</code> user unknown, <code>5.1.2</code> bad domain): suppress the address at once and forever. Never "retry next week".</li>
<li><strong>Soft bounce / deferral</strong> (4xx, e.g. <code>421 4.7.0</code> rate limited, <code>452 4.2.2</code> mailbox full): the provider retries on its own with backoff for hours. If an address soft-bounces on every send for a few weeks, treat it as dead.</li>
<li><strong>Block bounce</strong> (<code>5.7.x</code> policy, spam, blocklist): a problem with <em>you</em>, not the address. Don't suppress the recipient; look at reputation.</li>
<li><strong>Complaint</strong>: the user clicked "Report spam". Providers learn it through <strong>feedback loops (FBL)</strong> (Yahoo, Outlook.com and others send an ARF report per complaint). Gmail sends no per-message complaints; it shows an aggregate <strong>spam rate</strong> in Postmaster Tools. Suppress complainers from marketing at once.</li>
</ul>
<p>Keep the Gmail spam rate under <strong>0.3%</strong> (the bulk-sender line; aim under 0.1%). Postmaster Tools v2 adds a <em>Compliance status</em> page that shows whether a domain meets each sender requirement.</p>
<p><strong>Two suppression lists:</strong> the provider's (SES account-level list, SendGrid suppressions) protects the provider; <strong>your own</strong> table protects you when you switch provider, use two providers, or need per-category opt-outs (user unsubscribed from news but must still get password resets). Check it before every enqueue.</p>
<p><strong>One-click unsubscribe (RFC 8058)</strong> for marketing mail, both headers, and the URL must accept a POST without login or confirmation page:</p>
<pre>List-Unsubscribe: &lt;https://news.example.com/u/7f3a9c2e1b?l=weekly&gt;, &lt;mailto:unsub+7f3a9c2e1b@news.example.com&gt;
List-Unsubscribe-Post: List-Unsubscribe=One-Click

# what Gmail / Yahoo send when the user clicks "Unsubscribe"
POST /u/7f3a9c2e1b?l=weekly HTTP/1.1
Content-Type: application/x-www-form-urlencoded

List-Unsubscribe=One-Click</pre>
<blockquote>⚠️ Production tip: the token in the URL must identify the recipient and the list, be unguessable, and be covered by the DKIM signature (sign the <code>List-Unsubscribe</code> headers). Honour it within 2 days.</blockquote>`,
`<p>השיעור <code>grpc-http2-websocket-codes</code> מפרט את קודי התשובה של SMTP. מה עושים איתם:</p>
<ul>
<li><strong>Hard bounce</strong> (5xx, למשל <code>550 5.1.1</code> משתמש לא קיים, <code>5.1.2</code> דומיין שגוי): מכניסים את הכתובת ל-suppression מיד ולתמיד. אף פעם לא "ננסה שוב בשבוע הבא".</li>
<li><strong>Soft bounce או deferral</strong> (4xx, למשל <code>421 4.7.0</code> חסימת קצב, <code>452 4.2.2</code> תיבה מלאה): הספק עושה retry לבד עם backoff במשך שעות. אם כתובת חוזרת עם soft bounce בכל שליחה במשך כמה שבועות, מתייחסים אליה כמתה.</li>
<li><strong>Block bounce</strong> (<code>5.7.x</code>: מדיניות, spam, blocklist): הבעיה היא <em>אצלך</em>, לא בכתובת. לא מכניסים את הנמען ל-suppression; בודקים את המוניטין.</li>
<li><strong>תלונה</strong>: המשתמש לחץ על "דווח כ-spam". הספקים יודעים על זה דרך <strong>feedback loops (FBL)</strong>: Yahoo, Outlook.com ואחרים שולחים דוח ARF על כל תלונה. Gmail לא שולח תלונות פר הודעה; הוא מציג <strong>spam rate</strong> מצטבר ב-Postmaster Tools. מוציאים מתלוננים מרשימות השיווק מיד.</li>
</ul>
<p>שומרים את ה-spam rate ב-Gmail מתחת ל-<strong>0.3%</strong> (הקו של שולחי bulk; היעד מתחת ל-0.1%). ב-Postmaster Tools v2 יש עמוד <em>Compliance status</em> שמראה אם הדומיין עומד בכל אחת מדרישות השולחים.</p>
<p><strong>שתי רשימות suppression:</strong> הרשימה של הספק (הרשימה ברמת החשבון ב-SES, ה-suppressions של SendGrid) מגינה על הספק. <strong>הטבלה שלך</strong> מגינה עליך כשאתה מחליף ספק, עובד עם שני ספקים, או צריך opt-out לפי קטגוריה (משתמש שהסיר את עצמו מהניוזלטר עדיין חייב לקבל איפוס סיסמה). בודקים אותה לפני כל הכנסה לתור.</p>
<p><strong>הסרה ב-one-click לפי RFC 8058</strong> במייל שיווקי: שני ה-headers, וה-URL חייב לקבל POST בלי login ובלי עמוד אישור:</p>
<pre>List-Unsubscribe: &lt;https://news.example.com/u/7f3a9c2e1b?l=weekly&gt;, &lt;mailto:unsub+7f3a9c2e1b@news.example.com&gt;
List-Unsubscribe-Post: List-Unsubscribe=One-Click

# what Gmail / Yahoo send when the user clicks "Unsubscribe"
POST /u/7f3a9c2e1b?l=weekly HTTP/1.1
Content-Type: application/x-www-form-urlencoded

List-Unsubscribe=One-Click</pre>
<blockquote>⚠️ טיפ לפרודקשן: ה-token ב-URL חייב לזהות את הנמען ואת הרשימה, להיות בלתי ניתן לניחוש, ולהיות מכוסה בחתימת ה-DKIM (חותמים גם על ה-headers של <code>List-Unsubscribe</code>). מכבדים את הבקשה תוך יומיים.</blockquote>`
        )
      },
      {
        h: T("Event webhooks: verify, de-duplicate, store the message id", "Event webhooks: לאמת, לסנן כפילויות, לשמור את ה-message id"),
        body: T(
`<p>The provider tells you what happened through events: <code>delivered</code> (the receiving server said 250, not "in the inbox"), <code>bounced</code>, <code>complained</code>, <code>deferred</code>/<code>delivery_delay</code>, <code>opened</code>, <code>clicked</code>, <code>unsubscribed</code>. Store the provider's <strong>message id</strong> next to your own record (user, template, purpose) when you send; every event carries it back, and complaints sometimes arrive with the recipient redacted, so the id is the only link.</p>
<p><strong>Opens are unreliable.</strong> Since Apple Mail Privacy Protection (iOS 15, 2021), Apple Mail pre-fetches images through a proxy for many users, so the tracking pixel fires for messages nobody read, while clients that block images never fire it. Use clicks, replies and conversions for engagement, not opens.</p>
<p>A webhook handler must: (1) verify the signature on the <strong>raw body</strong>, (2) reject old timestamps (replay), (3) be idempotent, because providers deliver at least once, (4) answer 2xx fast and process async.</p>
<pre># Python, Mailgun-style HMAC (signature fields inside the JSON body)
import hmac, hashlib, time, json

def handle(raw_body: bytes):
    evt = json.loads(raw_body)
    s = evt["signature"]                       # {timestamp, token, signature}
    mac = hmac.new(SIGNING_KEY, (s["timestamp"] + s["token"]).encode(), hashlib.sha256).hexdigest()
    if not hmac.compare_digest(mac, s["signature"]) or abs(time.time() - int(s["timestamp"])) &gt; 300:
        return 401
    data = evt["event-data"]
    # idempotent insert: the same event delivered twice is a no-op
    db.execute("""INSERT INTO email_events(provider, event_id, message_id, type, recipient, at)
                  VALUES ('mailgun', %s, %s, %s, %s, to_timestamp(%s))
                  ON CONFLICT (provider, event_id) DO NOTHING""",
               (data["id"], data["message"]["headers"]["message-id"], data["event"],
                data["recipient"], data["timestamp"]))
    queue.publish("email-events", data["id"])  # suppression, metrics, user status - async
    return 200</pre>
<table>
<tr><th>Provider</th><th>How the webhook is authenticated (verify on the provider's docs)</th></tr>
<tr><td>SendGrid</td><td>ECDSA: headers <code>X-Twilio-Email-Event-Webhook-Signature</code> + <code>X-Twilio-Email-Event-Webhook-Timestamp</code>, signed over timestamp + raw body</td></tr>
<tr><td>Mailgun</td><td>HMAC-SHA256 of timestamp + token, fields in the body</td></tr>
<tr><td>Resend</td><td>Svix: <code>svix-id</code>, <code>svix-timestamp</code>, <code>svix-signature</code></td></tr>
<tr><td>Amazon SES</td><td>Through SNS (verify the SNS message signature) or EventBridge (no public endpoint at all)</td></tr>
<tr><td>Postmark</td><td>Basic auth in the webhook URL + IP allow-list</td></tr>
</table>`,
`<p>הספק מספר לך מה קרה דרך אירועים: <code>delivered</code> (השרת המקבל ענה 250, לא "נחת ב-inbox"), <code>bounced</code>, <code>complained</code>, <code>deferred</code> או <code>delivery_delay</code>, <code>opened</code>, <code>clicked</code>, <code>unsubscribed</code>. בזמן השליחה שומרים את ה-<strong>message id</strong> של הספק ליד הרשומה שלך (משתמש, template, מטרה); כל אירוע מחזיר אותו, ותלונות מגיעות לפעמים עם כתובת הנמען מושחרת, כך שה-id הוא הקישור היחיד.</p>
<p><strong>פתיחות (opens) לא אמינות.</strong> מאז Apple Mail Privacy Protection (iOS 15, 2021), Apple Mail טוען מראש תמונות דרך proxy אצל הרבה משתמשים, כך שה-tracking pixel נורה גם על הודעות שאף אחד לא קרא, ו-clients שחוסמים תמונות לא יורים אותו אף פעם. למדידת engagement משתמשים בקליקים, בתשובות ובהמרות, לא בפתיחות.</p>
<p>handler של webhook חייב: (1) לאמת את החתימה על ה-<strong>body הגולמי</strong>, (2) לדחות timestamps ישנים (replay), (3) להיות אידמפוטנטי, כי ספקים שולחים at least once, (4) לענות 2xx מהר ולעבד אסינכרונית.</p>
<pre># Python, Mailgun-style HMAC (signature fields inside the JSON body)
import hmac, hashlib, time, json

def handle(raw_body: bytes):
    evt = json.loads(raw_body)
    s = evt["signature"]                       # {timestamp, token, signature}
    mac = hmac.new(SIGNING_KEY, (s["timestamp"] + s["token"]).encode(), hashlib.sha256).hexdigest()
    if not hmac.compare_digest(mac, s["signature"]) or abs(time.time() - int(s["timestamp"])) &gt; 300:
        return 401
    data = evt["event-data"]
    # idempotent insert: the same event delivered twice is a no-op
    db.execute("""INSERT INTO email_events(provider, event_id, message_id, type, recipient, at)
                  VALUES ('mailgun', %s, %s, %s, %s, to_timestamp(%s))
                  ON CONFLICT (provider, event_id) DO NOTHING""",
               (data["id"], data["message"]["headers"]["message-id"], data["event"],
                data["recipient"], data["timestamp"]))
    queue.publish("email-events", data["id"])  # suppression, metrics, user status - async
    return 200</pre>
<table>
<tr><th>ספק</th><th>איך ה-webhook מאומת (כדאי לוודא בתיעוד של הספק)</th></tr>
<tr><td>SendGrid</td><td>חתימת ECDSA על ה-timestamp ועל ה-body הגולמי. שני ה-headers:<br><code>X-Twilio-Email-Event-Webhook-Signature</code><br><code>X-Twilio-Email-Event-Webhook-Timestamp</code></td></tr>
<tr><td>Mailgun</td><td>HMAC-SHA256 על ה-timestamp וה-token, השדות בתוך ה-body</td></tr>
<tr><td>Resend</td><td>Svix: <code>svix-id</code>, <code>svix-timestamp</code>, <code>svix-signature</code></td></tr>
<tr><td>Amazon SES</td><td>דרך SNS (מאמתים את החתימה של הודעת ה-SNS) או EventBridge (בלי endpoint ציבורי בכלל)</td></tr>
<tr><td>Postmark</td><td>Basic auth ב-URL של ה-webhook ורשימת IP מורשים</td></tr>
</table>`
        )
      },
      {
        h: T("Amazon SES in production: sandbox, quotas, configuration sets, suppression", "Amazon SES בפרודקשן: sandbox, מכסות, configuration sets, suppression"),
        body: T(
`<p>Every new SES account starts in the <strong>sandbox</strong>, separately in each region: only verified recipients (or the mailbox simulator), <strong>200 messages per 24 hours</strong>, <strong>1 message per second</strong>. You request production access per region (<code>aws sesv2 put-account-details --production-access-enabled ...</code>); AWS answers within about 96 hours. After that you get a <strong>sending quota</strong> (rolling 24 hours, counted per recipient) and a <strong>maximum send rate</strong> per second; ask Support for more as you grow.</p>
<pre>$ aws sesv2 get-account --region eu-west-1
{
  "ProductionAccessEnabled": true,
  "EnforcementStatus": "HEALTHY",
  "SendingEnabled": true,
  "SendQuota": { "Max24HourSend": 50000.0, "MaxSendRate": 14.0, "SentLast24Hours": 8412.0 },
  "SuppressionAttributes": { "SuppressedReasons": [ "BOUNCE", "COMPLAINT" ] },
  "DedicatedIpAutoWarmupEnabled": true
}

$ aws sesv2 send-email --region eu-west-1 \\
    --from-email-address "Example &lt;no-reply@mail.example.com&gt;" \\
    --destination ToAddresses=dana@example.org \\
    --configuration-set-name transactional \\
    --email-tags Name=purpose,Value=password-reset \\
    --content '{"Simple":{"Subject":{"Data":"Reset your password","Charset":"UTF-8"},
                "Body":{"Text":{"Data":"Your link: https://example.com/r/abc","Charset":"UTF-8"}}}}'
{ "MessageId": "0102019390c1d2e3-5f2c...-000000" }</pre>
<ul>
<li><strong>Configuration sets</strong> are SES's streams: one per mail type. Each has event destinations (SNS, EventBridge, Firehose, CloudWatch), its own dedicated IP pool, reputation metrics and suppression overrides.</li>
<li><strong>Account-level suppression list</strong>: with <code>BOUNCE</code> and <code>COMPLAINT</code> enabled, SES drops later sends to those addresses itself (you still pay for the attempt). Manage it with <code>aws sesv2 list-suppressed-destinations</code> / <code>put-suppressed-destination</code>.</li>
<li><strong>Virtual Deliverability Manager (VDM)</strong>: an optional paid dashboard with delivery and engagement by mailbox provider, plus configuration advice.</li>
<li><strong>The review thresholds</strong> (AWS docs): bounce rate <strong>5%</strong> puts the account under review, <strong>10%</strong> may pause sending; complaint rate <strong>0.1%</strong> means review, <strong>0.5%</strong> may pause. Keep bounces under 2%. SES computes these over a "representative volume", not a fixed window, and counts only hard bounces to unverified domains.</li>
</ul>
<blockquote>⚠️ Production tip: a pause stops <em>all</em> mail in that region's account, password resets included. Alarm on the CloudWatch metrics <code>Reputation.BounceRate</code> and <code>Reputation.ComplaintRate</code> far below the thresholds, and poll <code>EnforcementStatus</code> (not <code>SendingEnabled</code>, which only reflects your own switch). Many teams keep marketing in a separate AWS account so it cannot pause the transactional one.</blockquote>`,
`<p>כל חשבון SES חדש מתחיל ב-<strong>sandbox</strong>, בנפרד בכל region: רק נמענים מאומתים (או ה-mailbox simulator), <strong>200 הודעות ב-24 שעות</strong>, <strong>הודעה אחת בשנייה</strong>. מבקשים production access לכל region בנפרד, בקונסולה או עם הפקודה <code>aws sesv2 put-account-details --production-access-enabled</code>. התשובה מ-AWS מגיעה תוך כ-96 שעות. אחרי זה מקבלים <strong>sending quota</strong> (24 שעות מתגלגלות, נספר לפי נמען) ו-<strong>maximum send rate</strong> לשנייה; כשגדלים מבקשים עוד מה-Support.</p>
<pre>$ aws sesv2 get-account --region eu-west-1
{
  "ProductionAccessEnabled": true,
  "EnforcementStatus": "HEALTHY",
  "SendingEnabled": true,
  "SendQuota": { "Max24HourSend": 50000.0, "MaxSendRate": 14.0, "SentLast24Hours": 8412.0 },
  "SuppressionAttributes": { "SuppressedReasons": [ "BOUNCE", "COMPLAINT" ] },
  "DedicatedIpAutoWarmupEnabled": true
}

$ aws sesv2 send-email --region eu-west-1 \\
    --from-email-address "Example &lt;no-reply@mail.example.com&gt;" \\
    --destination ToAddresses=dana@example.org \\
    --configuration-set-name transactional \\
    --email-tags Name=purpose,Value=password-reset \\
    --content '{"Simple":{"Subject":{"Data":"Reset your password","Charset":"UTF-8"},
                "Body":{"Text":{"Data":"Your link: https://example.com/r/abc","Charset":"UTF-8"}}}}'
{ "MessageId": "0102019390c1d2e3-5f2c...-000000" }</pre>
<ul>
<li><strong>Configuration sets</strong> הם ה-streams של SES: אחד לכל סוג מייל. לכל אחד יש event destinations (SNS, EventBridge, Firehose, CloudWatch), IP pool ייעודי משלו, reputation metrics ו-overrides ל-suppression.</li>
<li><strong>רשימת ה-suppression ברמת החשבון</strong>: כש-<code>BOUNCE</code> ו-<code>COMPLAINT</code> מופעלים, SES עצמו זורק שליחות עתידיות לכתובות האלה (ועדיין משלמים על הניסיון). מנהלים אותה עם <code>aws sesv2 list-suppressed-destinations</code> ועם <code>put-suppressed-destination</code>.</li>
<li><strong>Virtual Deliverability Manager (VDM)</strong>: dashboard אופציונלי בתשלום עם נתוני מסירה ו-engagement לפי ספק תיבות דואר, והמלצות על ההגדרות.</li>
<li><strong>ספי ה-review</strong> (לפי התיעוד של AWS): bounce rate של <strong>5%</strong> מכניס את החשבון ל-review, ו-<strong>10%</strong> עלול לעצור את השליחה; complaint rate של <strong>0.1%</strong> זה review, ו-<strong>0.5%</strong> עלול לעצור. שומרים bounces מתחת ל-2%. SES מחשב את השיעורים על "representative volume" ולא על חלון זמן קבוע, וסופר רק hard bounces לדומיינים לא מאומתים.</li>
</ul>
<blockquote>⚠️ טיפ לפרודקשן: עצירה (pause) עוצרת את <em>כל</em> המייל בחשבון באותו region, כולל איפוסי סיסמה. מגדירים alarm על המטריקות <code>Reputation.BounceRate</code> ו-<code>Reputation.ComplaintRate</code> ב-CloudWatch הרבה מתחת לספים, ובודקים את <code>EnforcementStatus</code> (לא את <code>SendingEnabled</code>, שמשקף רק את המתג שלך). הרבה צוותים מחזיקים את השיווק בחשבון AWS נפרד, כדי שלא יוכל לעצור את הטרנזקציוני.</blockquote>`
        )
      },
      {
        h: T("Sending architecture, testing and monitoring", "ארכיטקטורת שליחה, בדיקות וניטור"),
        body: T(
`<p>Never call the provider inside the user's request. The request writes an outbox row and enqueues; a worker sends:</p>
<ul>
<li><strong>Queue per priority</strong>: OTP and password reset on their own queue, so a 2-million-message newsletter never sits in front of them.</li>
<li><strong>Rate limit</strong> the workers below the provider's max send rate (a token bucket shared by all workers), and per receiving domain for large lists.</li>
<li><strong>Retry</strong> throttling and 5xx API errors with exponential backoff and jitter; <strong>don't</strong> retry "message rejected" or "address suppressed". After N attempts, move to a <strong>dead-letter queue</strong> and alert. A timeout after the provider accepted the call can send twice: SES has no idempotency key, so for OTP mail a rare duplicate is acceptable, and for invoices you record the outbox state before you send.</li>
<li><strong>Templates and localization</strong>: one template per message type and language, rendered by the worker, versioned in git. Hebrew mail needs <code>&lt;html lang="he" dir="rtl"&gt;</code> plus <code>dir="rtl"</code> and <code>text-align:right</code> on the content table cells (many clients drop the <code>html</code> attributes), UTF-8 everywhere, the subject sent as UTF-8 (the API encodes it), and a plain-text part.</li>
<li><strong>Testing</strong>: locally, point SMTP at <strong>Mailpit</strong> (MailHog is unmaintained) and look at the rendered mail; in staging use the provider's sandbox or simulator addresses and an allow-list of internal recipients, never a copy of production users; before a big change, send to seed inboxes at Gmail, Outlook and Yahoo and check placement and headers.</li>
</ul>
<pre>app request --> outbox row + enqueue --> [queue: otp] [queue: transactional] [queue: marketing]
                                                 \\            |             /
                                     workers: suppression check -> render template -> token bucket
                                                              |
                                              provider API (message id stored) --x--> DLQ + alert
                                                              |
                         provider events --> webhook (verify, dedupe) --> suppression / status / metrics</pre>
<table>
<tr><th>Metric</th><th>Healthy</th><th>Alert</th></tr>
<tr><td>Delivery rate (delivered / sent)</td><td>98%+</td><td>below 95% for 15 min</td></tr>
<tr><td>Hard bounce rate</td><td>under 1%</td><td>over 2% (SES review at 5%)</td></tr>
<tr><td>Complaint rate (FBL)</td><td>under 0.05%</td><td>over 0.08% (SES review at 0.1%)</td></tr>
<tr><td>Gmail spam rate (Postmaster)</td><td>under 0.1%</td><td>over 0.2% (line at 0.3%)</td></tr>
<tr><td>OTP time to inbox (seed probe)</td><td>p95 under 30 s</td><td>p95 over 2 min, or probe lands in spam</td></tr>
<tr><td>Queue age, DLQ depth</td><td>seconds, 0</td><td>OTP queue older than 60 s, any DLQ growth</td></tr>
</table>
<blockquote>💡 Real world: the most useful email alert is a synthetic one. Every 5 minutes, trigger a real password reset for a seed account at Gmail and Outlook, read it over IMAP, and record the delay and the folder. It catches provider outages, DNS mistakes and spam placement before users do.</blockquote>`,
`<p>אף פעם לא קוראים לספק בתוך ה-request של המשתמש. ה-request כותב שורת outbox ומכניס לתור; worker שולח:</p>
<ul>
<li><strong>תור לכל עדיפות</strong>: OTP ואיפוס סיסמה בתור משלהם, כך שניוזלטר של 2 מיליון הודעות אף פעם לא עומד לפניהם.</li>
<li><strong>Rate limit</strong> ל-workers מתחת ל-max send rate של הספק (token bucket אחד שמשותף לכל ה-workers), וגם לכל דומיין מקבל ברשימות גדולות.</li>
<li><strong>Retry</strong> על throttling ועל שגיאות 5xx של ה-API, עם exponential backoff ו-jitter; <strong>לא</strong> עושים retry על "message rejected" או על "address suppressed". אחרי N ניסיונות מעבירים ל-<strong>dead-letter queue</strong> ומתריעים. timeout אחרי שהספק כבר קיבל את הקריאה יכול לשלוח פעמיים: ל-SES אין idempotency key, אז במייל OTP כפילות נדירה מקובלת, ובחשבוניות רושמים את מצב ה-outbox לפני השליחה.</li>
<li><strong>Templates ולוקליזציה</strong>: template אחד לכל סוג הודעה ושפה, שה-worker מרנדר ושמנוהל בגרסאות ב-git. מייל בעברית צריך <code>&lt;html lang="he" dir="rtl"&gt;</code>, ובנוסף <code>dir="rtl"</code> ו-<code>text-align:right</code> על תאי הטבלה של התוכן (הרבה clients זורקים את המאפיינים של <code>html</code>), UTF-8 בכל מקום, נושא שנשלח כ-UTF-8 (ה-API מקודד אותו), וגם חלק של טקסט פשוט.</li>
<li><strong>בדיקות</strong>: מקומית מכוונים את ה-SMTP ל-<strong>Mailpit</strong> (MailHog כבר לא מתוחזק) ומסתכלים על המייל המרונדר; ב-staging משתמשים ב-sandbox או בכתובות ה-simulator של הספק וברשימת נמענים פנימיים מורשים, אף פעם לא בעותק של משתמשי פרודקשן; לפני שינוי גדול שולחים ל-seed inboxes ב-Gmail, ב-Outlook וב-Yahoo ובודקים לאן הגיע המייל ומה ב-headers.</li>
</ul>
<pre>app request --> outbox row + enqueue --> [queue: otp] [queue: transactional] [queue: marketing]
                                                 \\            |             /
                                     workers: suppression check -> render template -> token bucket
                                                              |
                                              provider API (message id stored) --x--> DLQ + alert
                                                              |
                         provider events --> webhook (verify, dedupe) --> suppression / status / metrics</pre>
<table>
<tr><th>מטריקה</th><th>תקין</th><th>התראה</th></tr>
<tr><td>Delivery rate: אחוז ההודעות שהגיעו ל-delivered</td><td>98% ומעלה</td><td>מתחת ל-95% במשך 15 דקות</td></tr>
<tr><td>Hard bounce rate</td><td>מתחת ל-1%</td><td>מעל 2%; ה-review של SES מתחיל ב-5%</td></tr>
<tr><td>Complaint rate (FBL)</td><td>מתחת ל-0.05%</td><td>מעל 0.08%; ה-review של SES מתחיל ב-0.1%</td></tr>
<tr><td>Spam rate של Gmail (Postmaster)</td><td>מתחת ל-0.1%</td><td>מעל 0.2%; הקו של Gmail הוא 0.3%</td></tr>
<tr><td>זמן עד ה-inbox של OTP (seed probe)</td><td>p95 מתחת ל-30 שניות</td><td>p95 מעל 2 דקות, או שה-probe נוחת ב-spam</td></tr>
<tr><td>גיל התור, עומק ה-DLQ</td><td>שניות, 0</td><td>תור ה-OTP ותיק מ-60 שניות, כל גידול ב-DLQ</td></tr>
</table>
<blockquote>💡 מהשטח: ההתראה הכי שימושית במייל היא סינתטית. כל 5 דקות מפעילים איפוס סיסמה אמיתי לחשבון seed ב-Gmail וב-Outlook, קוראים אותו ב-IMAP, ורושמים את העיכוב ואת התיקייה. זה תופס תקלות אצל הספק, טעויות DNS ונחיתה ב-spam לפני שהמשתמשים מגלים.</blockquote>`
        )
      }
    ],
    diagram:
`             +-------------------- your app --------------------+
 request --> | outbox + enqueue -> [otp] [transactional] [news] |
             |   workers: suppression -> template -> rate limit |
             +------------------------+-------------------------+
                                      | API (message id) / SMTP 587
                         +------------v-------------+
                         | provider: stream / config |
                         | set, IP pool, DKIM d=     |
                         +-----+--------------+------+
               mail.example.com|              |news.example.com
                               v              v
                     Gmail / Outlook / Yahoo MX (reputation per domain + IP)
                               |
          events: delivered / bounce / complaint / delay
                               v
             webhook (verify sig, dedupe) -> suppression, metrics, alerts`,
    handsOn: [
      { cmd: "aws sesv2 get-account --region eu-west-1 --query '{prod:ProductionAccessEnabled,status:EnforcementStatus,quota:SendQuota}'",
        what: T("Check whether the SES account is out of the sandbox in this region, its enforcement status and its quota/rate.", "בודק אם חשבון ה-SES יצא מה-sandbox ב-region הזה, מה ה-enforcement status שלו, ומה המכסה והקצב.") },
      { cmd: "aws sesv2 send-email --from-email-address no-reply@mail.example.com --destination ToAddresses=bounce@simulator.amazonses.com --content '{\"Simple\":{\"Subject\":{\"Data\":\"test\"},\"Body\":{\"Text\":{\"Data\":\"hi\"}}}}' --configuration-set-name transactional",
        what: T("Send to the SES mailbox simulator to trigger a hard bounce without hurting your reputation, then watch the bounce event arrive at your webhook or EventBridge rule.", "שולח ל-mailbox simulator של SES כדי לייצר hard bounce בלי לפגוע במוניטין, ואז רואים את אירוע ה-bounce מגיע ל-webhook או ל-rule ב-EventBridge.") },
      { cmd: "aws sesv2 list-suppressed-destinations --reasons BOUNCE COMPLAINT --max-items 20",
        what: T("List addresses on the SES account-level suppression list and why they are there.", "מציג את הכתובות ברשימת ה-suppression ברמת החשבון של SES ולמה הן שם.") },
      { cmd: "docker run -d --name mailpit -p 8025:8025 -p 1025:1025 axllent/mailpit && swaks --to dana@example.test --server localhost:1025 --header 'Subject: שלום'",
        what: T("Run Mailpit locally, send a test mail into it with swaks, and open http://localhost:8025 to inspect HTML, headers and the Hebrew subject.", "מריץ Mailpit מקומית, שולח אליו מייל בדיקה עם swaks, ופותחים את http://localhost:8025 כדי לבדוק את ה-HTML, את ה-headers ואת הנושא בעברית.") },
      { cmd: "grep -iE '^(authentication-results|list-unsubscribe|feedback-id|return-path|dkim-signature):' message.eml",
        what: T("On a message saved with 'Show original' / 'Download message', check which domain signed it, which stream it came from and whether the unsubscribe headers are there.", "על הודעה ששמרת עם 'Show original' או 'Download message': בודקים איזה דומיין חתם, מאיזה stream היא הגיעה, והאם ה-headers של ההסרה מרשימה קיימים.") }
    ],
    mnemonic: T(
      "\"Buy the truck, split the vans, start slow, never knock twice on an empty door, and trust clicks, not opens.\"",
      "\"קונים משאית, מפרידים רכבים, מתחילים לאט, לא דופקים פעמיים על דלת ריקה, וסומכים על קליקים, לא על פתיחות.\""
    ),
    pitfalls: [
      T("Sending marketing and password resets from the same domain, IP and provider stream. One bad campaign moves both to spam, or gets the whole SES account paused.",
        "לשלוח שיווק ואיפוסי סיסמה מאותו דומיין, אותו IP ואותו stream אצל הספק. קמפיין גרוע אחד מעביר את שניהם ל-spam, או גורם לעצירה של כל חשבון ה-SES."),
      T("Buying a dedicated IP for 5,000 messages a month, or blasting a cold list from a new IP on day one. Low or sudden volume gives receivers nothing to trust; stay on the shared pool or ramp up.",
        "לקנות IP ייעודי בשביל 5,000 הודעות בחודש, או לשלוח לרשימה קרה מ-IP חדש כבר ביום הראשון. נפח נמוך או פתאומי לא נותן לצד המקבל על מה לסמוך; נשארים ב-pool המשותף או מעלים נפח בהדרגה."),
      T("Webhook handlers that parse JSON before verifying the signature, don't de-duplicate, or do the heavy work inline. Providers retry, so you get double suppressions, double counts and timeouts that trigger even more retries.",
        "handlers של webhooks שמפענחים JSON לפני אימות החתימה, לא מסננים כפילויות, או עושים את העבודה הכבדה בתוך הבקשה. ספקים עושים retry, ולכן מקבלים suppressions כפולים, ספירות כפולות ו-timeouts שגורמים לעוד retries."),
      T("Treating open rate as engagement after Apple Mail Privacy Protection, and using staging with a copy of production users. The first gives fake numbers; the second emails real customers from a test system.",
        "להתייחס ל-open rate כ-engagement אחרי Apple Mail Privacy Protection, ולהריץ staging עם עותק של משתמשי פרודקשן. הראשון נותן מספרים מזויפים; השני שולח מיילים ללקוחות אמיתיים ממערכת בדיקות.")
    ],
    interview: [
      {
        q: T("Password-reset emails are landing in spam the day after a big marketing campaign. Walk me through the diagnosis and the long-term fix.",
             "מיילים של איפוס סיסמה נוחתים ב-spam יום אחרי קמפיין שיווקי גדול. תעביר אותי באבחון ובתיקון לטווח ארוך."),
        a: T("Look at a delivered reset in Gmail 'Show original': Authentication-Results (SPF/DKIM/DMARC pass and which d= domain), Return-Path and sending IP; it will show the same domain and IP as the campaign. Check Postmaster Tools spam rate and the provider's complaint and bounce rates for the campaign. Short term: pause the campaign, suppress complainers and bounces, move resets to a separate config set or stream. Long term: separate subdomains (mail. vs news.) with their own DKIM and Return-Path, separate IP pools or keep transactional on the shared pool, warm the new domain, one-click unsubscribe, list hygiene, alerts on complaint rate and an OTP time-to-inbox probe.",
           "מסתכלים על איפוס שנמסר ב-Gmail דרך 'Show original': Authentication-Results (האם SPF, DKIM ו-DMARC עברו, ואיזה דומיין d=), ה-Return-Path וה-IP השולח; יתגלה שזה אותו דומיין ואותו IP של הקמפיין. בודקים את ה-spam rate ב-Postmaster Tools ואת שיעורי התלונות וה-bounces של הקמפיין אצל הספק. לטווח קצר: עוצרים את הקמפיין, מכניסים מתלוננים ו-bounces ל-suppression, ומעבירים את האיפוסים ל-configuration set או ל-stream נפרד. לטווח ארוך: subdomains נפרדים (mail. מול news.) עם DKIM ו-Return-Path משלהם, IP pools נפרדים או השארת הטרנזקציוני ב-pool המשותף, warm-up לדומיין החדש, one-click unsubscribe, ניקיון רשימות, התראות על complaint rate ו-probe שמודד זמן עד ה-inbox של OTP.")
      },
      {
        q: T("Why keep your own suppression list if the provider already has one?",
             "למה להחזיק suppression list משלך אם לספק כבר יש אחת?"),
        a: T("The provider list is scoped to that provider and account: it disappears when you migrate or add a second provider, it can't express per-category opt-outs (unsubscribed from news, but still needs receipts), and with SES you still pay for suppressed attempts. Your own table, fed by verified webhooks, is checked before enqueue and is the source of truth; the provider list is a safety net.",
           "הרשימה של הספק מוגבלת לספק ולחשבון: היא נעלמת כשעוברים ספק או מוסיפים ספק שני, היא לא יודעת לייצג opt-out לפי קטגוריה (הסיר את עצמו מהניוזלטר, אבל עדיין צריך קבלות), וב-SES משלמים גם על ניסיונות שנחסמו. הטבלה שלך, שמוזנת מ-webhooks מאומתים, נבדקת לפני ההכנסה לתור והיא מקור האמת; הרשימה של הספק היא רשת ביטחון.")
      },
      {
        q: T("What are the SES sandbox limits and what puts an SES account under review?",
             "מה המגבלות של ה-sandbox ב-SES ומה מכניס חשבון SES ל-review?"),
        a: T("Sandbox, per region: only verified recipients or the simulator, 200 messages per 24 hours, 1 per second. Review: bounce rate 5% (pause possible at 10%) or complaint rate 0.1% (pause possible at 0.5%), measured over a representative volume; also spam-trap hits or manual investigation. Alarm on Reputation.BounceRate and Reputation.ComplaintRate well below those.",
           "Sandbox, לכל region: רק נמענים מאומתים או ה-simulator, 200 הודעות ב-24 שעות, הודעה אחת בשנייה. Review: bounce rate של 5% (עצירה אפשרית ב-10%) או complaint rate של 0.1% (עצירה אפשרית ב-0.5%), שנמדדים על representative volume; וגם פגיעות ב-spam traps או חקירה ידנית. מגדירים alarm על Reputation.BounceRate ועל Reputation.ComplaintRate הרבה מתחת לזה.")
      }
    ],
    quiz: [
      {
        q: T("A send returns 452 4.2.2 'mailbox full'. What should your system do?", "שליחה חוזרת עם 452 4.2.2 'mailbox full'. מה המערכת שלך צריכה לעשות?"),
        options: [
          T("Suppress the address forever", "להכניס את הכתובת ל-suppression לתמיד"),
          T("Treat it as a soft bounce: let retries run, and suppress only if it keeps failing for weeks", "להתייחס לזה כ-soft bounce: לתת ל-retries לרוץ, ולהכניס ל-suppression רק אם זה ממשיך להיכשל במשך שבועות"),
          T("Report it as a spam complaint", "לדווח על זה כתלונת spam"),
          T("Switch to a dedicated IP", "לעבור ל-IP ייעודי")
        ],
        answer: 1,
        explain: T("4xx is temporary. Only 5xx hard bounces (user unknown, bad domain) are suppressed at once.", "4xx הוא זמני. רק hard bounces של 5xx (משתמש לא קיים, דומיין שגוי) נכנסים ל-suppression מיד.")
      },
      {
        q: T("Why is the email open rate an unreliable engagement signal today?", "למה open rate של מייל הוא סימן engagement לא אמין היום?"),
        options: [
          T("Gmail removed tracking pixels in 2024", "Gmail הסיר את ה-tracking pixels ב-2024"),
          T("DMARC blocks images", "DMARC חוסם תמונות"),
          T("Providers stopped sending open events", "הספקים הפסיקו לשלוח אירועי open"),
          T("Apple Mail Privacy Protection pre-fetches images, so many unread messages count as opened", "Apple Mail Privacy Protection טוען תמונות מראש, כך שהרבה הודעות שלא נקראו נספרות כנפתחו")
        ],
        answer: 3,
        explain: T("Since iOS 15, Apple Mail's proxy loads the pixel for many users regardless of reading. Use clicks and conversions.", "מאז iOS 15, ה-proxy של Apple Mail טוען את ה-pixel אצל הרבה משתמשים גם בלי קריאה. משתמשים בקליקים ובהמרות.")
      },
      {
        q: T("Which SES complaint rate puts the account under review, according to AWS?", "איזה complaint rate מכניס חשבון SES ל-review, לפי AWS?"),
        options: [
          T("0.1%", "0.1%"),
          T("0.3%", "0.3%"),
          T("1%", "1%"),
          T("5%", "5%")
        ],
        answer: 0,
        explain: T("0.1% means review and 0.5% may pause sending. 0.3% is Gmail's spam-rate line for bulk senders, and 5% is the SES bounce-rate review threshold.", "0.1% זה review, ו-0.5% עלול לעצור את השליחה. 0.3% זה הקו של Gmail ל-spam rate של שולחי bulk, ו-5% זה סף ה-review של bounce rate ב-SES.")
      },
      {
        q: T("What makes one-click unsubscribe compliant with RFC 8058?", "לפי RFC 8058, מה הופך הסרה ב-one-click לתקינה?"),
        options: [
          T("A link in the footer to a preferences page that requires login", "קישור בתחתית המייל לעמוד העדפות שדורש login"),
          T("Only a mailto: List-Unsubscribe header", "רק header של List-Unsubscribe עם כתובת mailto"),
          T("An HTTPS List-Unsubscribe URL plus List-Unsubscribe-Post: List-Unsubscribe=One-Click, and the URL accepts a POST with no login or confirmation", "URL של HTTPS ב-List-Unsubscribe, header בשם List-Unsubscribe-Post עם הערך One-Click, ו-URL שמקבל POST בלי login ובלי אישור"),
          T("A DMARC record with p=reject", "רשומת DMARC עם p=reject")
        ],
        answer: 2,
        explain: T("The mailbox provider POSTs to the URL on the user's behalf; anything that needs a login or a second click is not one-click.", "ספק תיבות הדואר שולח POST ל-URL בשם המשתמש; כל דבר שדורש login או קליק שני הוא לא one-click.")
      }
    ],
    related: ["email-dns-spf-dkim-dmarc", "pr-email-sms", "grpc-http2-websocket-codes", "pr-idempotency", "arch-queues", "pr-rate-limiters"]
  });

  /* ---------------------------------------------------------------- glossary */
  INFRA.glossary.push(
    { term: "Suppression list", track: "networking", aliases: ["suppression"],
      def: T("A list of addresses a sender must not mail again: hard bounces, spam complaints, unsubscribes. Providers keep one; you should keep your own too.", "רשימת כתובות ששולח לא אמור לשלוח אליהן שוב: hard bounces, תלונות spam, הסרות מרשימה. לספקים יש אחת, וכדאי שתהיה גם לך."),
      lesson: "email-sending-infra" },
    { term: "Hard bounce", track: "networking", aliases: ["soft bounce", "hard bounces", "soft bounces"],
      def: T("A permanent delivery failure (5xx, e.g. 550 5.1.1 user unknown): suppress at once. A soft bounce is temporary (4xx, mailbox full, rate limited) and is retried.", "כשל מסירה קבוע (5xx, למשל 550 5.1.1 משתמש לא קיים): מכניסים ל-suppression מיד. Soft bounce הוא זמני (4xx, תיבה מלאה, חסימת קצב) ועושים לו retry."),
      lesson: "email-sending-infra" },
    { term: "IP warm-up", track: "networking", aliases: ["warm-up", "IP warmup", "domain warm-up"],
      def: T("Ramping send volume slowly over weeks on a new IP or domain, engaged recipients first, so mailbox providers build reputation before full volume.", "העלאה איטית של נפח השליחה במשך שבועות על IP או דומיין חדש, קודם לנמענים פעילים, כדי שספקי תיבות הדואר יבנו מוניטין לפני נפח מלא."),
      lesson: "email-sending-infra" },
    { term: "Feedback loop (FBL)", track: "networking", aliases: ["FBL", "feedback loop"],
      def: T("A mailbox provider's report back to the sender (usually an ARF message) each time a user marks its mail as spam. Gmail gives only an aggregate spam rate in Postmaster Tools.", "דוח שספק תיבות דואר שולח לשולח (בדרך כלל הודעת ARF) בכל פעם שמשתמש מסמן את המייל שלו כ-spam. Gmail נותן רק spam rate מצטבר ב-Postmaster Tools."),
      lesson: "email-sending-infra" },
    { term: "One-click unsubscribe", track: "networking", aliases: ["List-Unsubscribe-Post", "RFC 8058", "List-Unsubscribe"],
      def: T("RFC 8058: a List-Unsubscribe HTTPS URL plus List-Unsubscribe-Post: List-Unsubscribe=One-Click, so the mailbox provider can unsubscribe the user with one POST. Required by Gmail and Yahoo for bulk marketing mail.", "התקן ב-RFC 8058: URL של HTTPS ב-header בשם List-Unsubscribe, ועוד header בשם List-Unsubscribe-Post עם הערך One-Click, כדי שספק תיבות הדואר יוכל להסיר את המשתמש ב-POST אחד. Gmail ו-Yahoo דורשים את זה במייל שיווקי בנפח גבוה."),
      lesson: "email-sending-infra" },
    { term: "Configuration set (SES)", track: "networking", aliases: ["configuration set", "configuration sets"],
      def: T("An Amazon SES grouping applied per message: event destinations, dedicated IP pool, reputation metrics and suppression settings. Use one per mail stream.", "קיבוץ של Amazon SES שמוחל על כל הודעה: event destinations, IP pool ייעודי, reputation metrics והגדרות suppression. משתמשים באחד לכל stream של מייל."),
      lesson: "email-sending-infra" },
    { term: "Mail Privacy Protection", track: "networking", aliases: ["MPP", "Apple MPP"],
      def: T("Apple Mail feature (since iOS 15, 2021) that pre-fetches remote images through a proxy, so tracking pixels fire for unread mail and open rates are inflated.", "פיצ'ר של Apple Mail (מאז iOS 15, 2021) שטוען מראש תמונות מרוחקות דרך proxy, כך ש-tracking pixels נורים גם על מייל שלא נקרא וה-open rate מנופח."),
      lesson: "email-sending-infra" }
  );

  /* ---------------------------------------------------------------- scenario */
  INFRA.scenarios.push({
    id: "password-reset-emails-to-spam",
    icon: "📨",
    title: T("Password resets land in spam after the big campaign", "איפוסי סיסמה נוחתים ב-spam אחרי הקמפיין הגדול"),
    start: "s1",
    steps: {
      s1: {
        text: T("Tuesday 10:05. Yesterday at 18:00 marketing sent a 'winter sale' to 1.8M addresses, including a list imported from an old CRM. This morning support has 230 tickets: 'I never got the reset email' or 'it was in spam'. Login success rate is down 6%. Marketing and resets both go out through the same SES account and the same sender, no-reply@example.com, with no separation.",
                "יום שלישי, 10:05. אתמול ב-18:00 השיווק שלח מבצע 'winter sale' ל-1.8M כתובות, כולל רשימה שיובאה מ-CRM ישן. הבוקר יש בתמיכה 230 tickets של 'לא קיבלתי את מייל האיפוס' או 'הוא היה ב-spam'. אחוז ההתחברויות המוצלחות ירד ב-6%. גם השיווק וגם האיפוסים יוצאים דרך אותו חשבון SES ומאותה כתובת שולח, no-reply@example.com, בלי הפרדה."),
        data: `CloudWatch (SES, eu-west-1)            last 24h
Send                         1,912,440
Delivery                     1,741,003   (91.0%)
Bounce                         148,227
Complaint                        2,904
Reputation.BounceRate           0.061   (6.1%)
Reputation.ComplaintRate        0.0014  (0.14%)
aws sesv2 get-account -> "EnforcementStatus": "PROBATION"   (email from AWS: "account under review")`,
        choices: [
          { label: T("Look at the headers of a reset that landed in spam and at Gmail Postmaster Tools", "להסתכל על ה-headers של איפוס שנחת ב-spam ועל Gmail Postmaster Tools"), next: "s2", score: 10,
            feedback: T("Right: first find out where it lands and why. The account is already under review (bounce 6.1% > 5%, complaints 0.14% > 0.1%).", "נכון: קודם מבינים לאן זה נוחת ולמה. החשבון כבר ב-review (bounce של 6.1% מעל 5%, תלונות של 0.14% מעל 0.1%).") },
          { label: T("Change the DKIM key; it must be broken", "להחליף את מפתח ה-DKIM; כנראה הוא שבור"), next: "s1", score: 0,
            feedback: T("Nothing says authentication failed. Rotating keys under pressure adds a new way to break mail.", "שום דבר לא מראה שהאימות נכשל. רוטציה של מפתחות תחת לחץ מוסיפה עוד דרך לשבור את המייל.") },
          { label: T("Ask AWS to raise the sending quota", "לבקש מ-AWS להגדיל את ה-sending quota"), next: "s1", score: 0,
            feedback: T("Mail is accepted; the problem is placement and reputation, not quota. And an account under review won't get an increase.", "המייל מתקבל; הבעיה היא לאן הוא נוחת והמוניטין, לא המכסה. וחשבון ב-review לא יקבל הגדלה.") }
        ]
      },
      s2: {
        text: T("A user forwarded the original of a reset from their Gmail spam folder. Postmaster Tools for example.com shows yesterday's spam rate.",
                "משתמש העביר את המקור של איפוס מתיקיית ה-spam שלו ב-Gmail. ב-Postmaster Tools של example.com רואים את ה-spam rate של אתמול."),
        data: `Authentication-Results: mx.google.com;
   dkim=pass header.i=@example.com header.s=ses1 header.b=Kd8...;
   spf=pass (google.com: domain of 0102019391...@eu-west-1.amazonses.com designates 54.240.x.x as permitted sender) smtp.mailfrom=0102019391...@eu-west-1.amazonses.com;
   dmarc=pass (p=QUARANTINE) header.from=example.com
Return-Path: <0102019391...@eu-west-1.amazonses.com>
From: Example <no-reply@example.com>
Feedback-ID: ::1.eu-west-1.xyz:AmazonSES
X-SES-CONFIGURATION-SET: default

Postmaster Tools  example.com   spam rate:  Dec 10: 0.04%   Dec 11: 0.08%   Dec 12: 0.71%`,
        choices: [
          { label: T("Authentication passes; the domain's reputation is the problem. The reset shares example.com and the config set with the campaign", "האימות עובר; הבעיה היא המוניטין של הדומיין. האיפוס חולק את example.com ואת ה-config set עם הקמפיין"), next: "s3", score: 10,
            feedback: T("Exactly. dmarc=pass, but the spam rate jumped to 0.71%, more than twice the 0.3% line, on the same From: domain the resets use.", "בדיוק. dmarc=pass, אבל ה-spam rate קפץ ל-0.71%, יותר מכפול מהקו של 0.3%, על אותו דומיין From: שהאיפוסים משתמשים בו.") },
          { label: T("DMARC is at quarantine; switch it to p=none", "ה-DMARC במצב quarantine; להעביר אותו ל-p=none"), next: "s2", score: 0,
            feedback: T("DMARC passed. Weakening it changes nothing for this mail and opens the domain to spoofing.", "DMARC עבר. להחליש אותו לא משנה כלום למייל הזה, ופותח את הדומיין ל-spoofing.") },
          { label: T("Move resets to a new dedicated IP right now", "להעביר את האיפוסים ל-IP ייעודי חדש עכשיו"), next: "s3", score: 3,
            feedback: T("A cold IP with no history plus the same damaged domain: placement may get worse, not better. The reputation that hurts is the domain's.", "IP קר בלי היסטוריה, ועדיין אותו דומיין פגוע: הנחיתה עלולה להחמיר, לא להשתפר. המוניטין שכואב הוא של הדומיין.") }
        ]
      },
      s3: {
        text: T("10:40. The campaign has a second wave scheduled for 12:00 to another 900k addresses from the same imported list. The bounce webhook shows what is bouncing.",
                "10:40. לקמפיין מתוכנן גל שני ב-12:00 לעוד 900k כתובות מאותה רשימה מיובאת. ה-webhook של ה-bounces מראה מה חוזר."),
        data: `SELECT bounce_type, status, count(*) FROM email_events
 WHERE type='bounce' AND at > now() - interval '18 hours' GROUP BY 1,2 ORDER BY 3 DESC;
 Permanent | 5.1.1 | 131,904      <- user unknown: old CRM list
 Permanent | 5.1.2 |   9,810
 Transient | 4.2.2 |   4,012
 Permanent | 5.7.1 |   2,501      <- policy / spam block
SELECT count(*) FROM email_events WHERE type='complaint' AND at > now() - interval '18 hours';  -> 2,904`,
        choices: [
          { label: T("Cancel the second wave, suppress all hard bounces and complainers, and stop mailing the imported list", "לבטל את הגל השני, להכניס את כל ה-hard bounces והמתלוננים ל-suppression, ולהפסיק לשלוח לרשימה המיובאת"), next: "s4", score: 10,
            feedback: T("This stops the damage. Another 900k to that list would push the SES bounce rate toward the 10% pause line and take resets down with it.", "זה עוצר את הנזק. עוד 900k לאותה רשימה היו דוחפים את ה-bounce rate ב-SES לכיוון קו העצירה של 10%, ומפילים איתו גם את האיפוסים.") },
          { label: T("Let the wave go but at half speed", "לתת לגל לצאת אבל בחצי מהירות"), next: "lose", score: 0,
            feedback: T("Speed doesn't change the bounce and complaint ratio; the list is the problem.", "המהירות לא משנה את היחס של bounces ותלונות; הרשימה היא הבעיה.") },
          { label: T("Suppress the 4.2.2 addresses too, to be safe", "להכניס ל-suppression גם את כתובות ה-4.2.2, ליתר ביטחון"), next: "s3", score: 2,
            feedback: T("4.2.2 (mailbox full) is temporary; suppressing it loses real users. Suppress 5.1.x and complaints, not 4xx.", "4.2.2 (תיבה מלאה) הוא זמני; להכניס אותו ל-suppression זה לאבד משתמשים אמיתיים. מכניסים 5.1.x ותלונות, לא 4xx.") }
        ]
      },
      s4: {
        text: T("11:30. The bleeding has stopped. Resets still land in spam for part of Gmail users. How do you make this never happen again?",
                "11:30. הדימום נעצר. אצל חלק ממשתמשי Gmail האיפוסים עדיין נוחתים ב-spam. איך דואגים שזה לא יקרה שוב?"),
        choices: [
          { label: T("Separate streams: resets from mail.example.com with their own DKIM, Return-Path and config set; marketing from news.example.com, ideally in its own SES account; warm the new subdomains; one-click unsubscribe; alerts on complaint rate and an OTP time-to-inbox probe", "להפריד את ה-streams: איפוסים מ-mail.example.com עם DKIM, Return-Path ו-config set משלהם; שיווק מ-news.example.com, רצוי בחשבון SES נפרד; warm-up ל-subdomains החדשים; one-click unsubscribe; התראות על complaint rate ו-probe לזמן עד ה-inbox של OTP"), next: "win", score: 10,
            feedback: T("This removes the shared fate between the two streams and gives you an early warning next time.", "זה מבטל את הגורל המשותף של שני ה-streams ונותן לך אזהרה מוקדמת בפעם הבאה.") },
          { label: T("Move everything to a different provider", "להעביר הכול לספק אחר"), next: "lose", score: 1,
            feedback: T("The domain's reputation follows you to any provider, and the same shared stream would fail the same way.", "המוניטין של הדומיין עובר איתך לכל ספק, ו-stream משותף ייכשל באותה צורה.") },
          { label: T("Add 'please check your spam folder' to the reset page", "להוסיף לעמוד האיפוס 'בדוק את תיקיית ה-spam'"), next: "lose", score: 2,
            feedback: T("Useful as a hint, but it fixes nothing: the next campaign repeats the incident.", "שימושי כרמז, אבל לא מתקן כלום: הקמפיין הבא יחזור על התקלה.") }
        ]
      },
      win: {
        text: T("Two weeks later resets go out from mail.example.com on their own config set, marketing sends from news.example.com in a separate account with list hygiene and one-click unsubscribe, the SES review is closed, and the OTP probe shows p95 time-to-inbox of 9 seconds, all in the inbox.",
                "שבועיים אחר כך האיפוסים יוצאים מ-mail.example.com על config set משלהם, השיווק שולח מ-news.example.com בחשבון נפרד עם ניקיון רשימות ו-one-click unsubscribe, ה-review ב-SES נסגר, וה-probe של ה-OTP מראה p95 של 9 שניות עד ה-inbox, והכול נוחת ב-inbox."),
        end: "win"
      },
      lose: {
        text: T("A few days later the bounce rate crosses 10% and SES pauses the account. Password resets, receipts and invites all stop until AWS accepts your remediation plan.",
                "כמה ימים אחר כך ה-bounce rate עובר 10% ו-SES עוצר את החשבון. איפוסי סיסמה, קבלות והזמנות נעצרים כולם עד ש-AWS מאשרים את תוכנית התיקון שלך."),
        end: "lose"
      }
    },
    lessons: ["email-sending-infra", "email-dns-spf-dkim-dmarc"]
  });
})();
