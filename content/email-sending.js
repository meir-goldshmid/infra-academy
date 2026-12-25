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
    intro: T(
`<p>The day after a big marketing campaign, support is full of the same ticket: "I never got the password reset email". Your code didn't change, the provider reports that everything was sent, and the emails are sitting in spam. Nobody told you that the newsletter and the password reset were sharing a reputation.</p>
<p>Calling an API that sends an email takes ten minutes. Making sure that the email arrives, today and after the next campaign, is infrastructure work: who sends it, under which name, what happens to the addresses that fail, and how you find out about a problem before your users do.</p>
<p>By the end you'll be able to choose a provider, separate the streams, handle bounces and complaints, run Amazon SES in production, and build a sending pipeline with alerts that warn you in time.</p>`,
`<p>יום אחרי קמפיין שיווקי גדול, התמיכה מוצפת באותה פנייה: "לא קיבלתי את המייל של איפוס הסיסמה". הקוד שלך לא השתנה, הספק מדווח שהכל נשלח, והמיילים יושבים ב-spam. אף אחד לא סיפר לך שהניוזלטר ואיפוס הסיסמה חולקים מוניטין.</p>
<p>לקרוא ל-API ששולח מייל לוקח עשר דקות. לדאוג שהמייל יגיע, היום וגם אחרי הקמפיין הבא, זו עבודת תשתית: מי שולח אותו, תחת איזה שם, מה קורה לכתובות שנכשלות, ואיך אתה מגלה על בעיה לפני המשתמשים.</p>
<p>בסוף השיעור תדע לבחור ספק, להפריד streams, לטפל ב-bounces ובתלונות, להריץ את Amazon SES בפרודקשן, ולבנות pipeline של שליחה עם התראות שמזהירות בזמן.</p>`
    ),
    analogy: T(
      "Think of a courier company that delivers for you. The building's mailroom (the mailbox provider: Gmail, Outlook) remembers every courier by face and by the company logo on the van. If your marketing team sends one van full of flyers nobody wanted, the mailroom starts making your whole company wait in the lobby, including the courier carrying an urgent key (the password reset). So you send keys in a different van with a different logo, you start new vans with a few deliveries a day, and you stop knocking on doors where nobody lives.",
      "תחשוב על חברת שליחויות שמוסרת בשבילך. חדר הדואר של הבניין (ספק תיבות הדואר: Gmail, Outlook) זוכר כל שליח לפי הפנים ולפי הלוגו על הרכב. אם צוות השיווק שולח רכב אחד מלא פליירים שאף אחד לא ביקש, חדר הדואר מתחיל להשאיר את כל החברה שלך לחכות בלובי, כולל השליח שמביא מפתח דחוף (איפוס הסיסמה). לכן שולחים מפתחות ברכב אחר עם לוגו אחר, מתחילים רכב חדש עם מעט משלוחים ביום, ומפסיקים לדפוק על דלתות שאף אחד לא גר מאחוריהן."
    ),
    sections: [
      {
        h: T("Buy, don't build: email providers vs running your own MTA", "קונים, לא בונים: ספקי מייל מול MTA משלך"),
        body: T(
`<p>Two neighbours of this lesson cover the basics: the DNS records are in <a href="#/lesson/email-dns-spf-dkim-dmarc">SPF, DKIM and DMARC</a>, and SMTP itself is in <a href="#/lesson/pr-email-sms">email and SMS</a>. Here we deal with sending in production, and the first decision is easy: <strong>use a provider</strong>.</p>
<p>The alternative is to run your own mail server, an MTA (Postfix, Haraka or KumoMTA), on your own IPs. Then you have to get port 25 unblocked by your cloud, set PTR records, monitor blocklists, sign up for the feedback loops of every mailbox provider, parse bounces, and warm up the IPs for months. That makes sense at hundreds of millions of messages a month with a deliverability team, not before.</p>
<p>These are the common providers. They all have an API and SMTP, so look at the last three columns, where they really differ:</p>
<table>
<tr><th>Provider</th><th>Interfaces</th><th>Pricing shape</th><th>Streams / separation</th><th>Dedicated IPs</th><th>Events</th></tr>
<tr><td>Amazon SES</td><td>API (sesv2) + SMTP relay</td><td>Pay per message + extras ($0.16 per 1,000 on the Essentials plan, $0.10 à la carte)</td><td>Configuration sets, tenants</td><td>Standard (automatic warm-up by default) or managed</td><td>SNS, EventBridge, Firehose, CloudWatch</td></tr>
<tr><td>SendGrid (Twilio)</td><td>API + SMTP</td><td>Monthly plan by volume</td><td>Subusers, IP pools</td><td>Higher plans</td><td>Signed event webhook</td></tr>
<tr><td>Postmark</td><td>API + SMTP</td><td>Monthly plan by volume</td><td>Message Streams (transactional / broadcast)</td><td>Add-on at high volume</td><td>Webhooks per stream</td></tr>
<tr><td>Mailgun (Sinch)</td><td>API + SMTP</td><td>Monthly plan by volume</td><td>Domains, IP pools; US and EU regions</td><td>Higher plans</td><td>Signed webhooks</td></tr>
<tr><td>Resend</td><td>API + SMTP</td><td>Monthly plan by volume</td><td>Domains, per-domain region</td><td>Add-on</td><td>Signed webhooks (Svix)</td></tr>
<tr><td>Azure Communication Services Email</td><td>API (SDKs) + SMTP</td><td>Pay per message + per MB</td><td>Custom or Azure-managed domains</td><td>Not offered as a product (verify)</td><td>Event Grid</td></tr>
<tr><td>Brevo</td><td>API + SMTP</td><td>Plans, marketing-first</td><td>Separate transactional and marketing platforms</td><td>Add-on</td><td>Webhooks</td></tr>
</table>
<p><strong>API or SMTP relay?</strong> Prefer the HTTP API. You get a message id back in the response, clear error codes (throttled vs rejected), templates and tags. Use the SMTP relay for software that only speaks SMTP, such as an old CRM or a monitoring box. The usual way is a local Postfix that queues the mail and relays it on port 587. In this configuration, notice that the password is a special SMTP credential:</p>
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
<p>From now on the old CRM sends to its local Postfix, and Postfix sends everything through the provider, encrypted.</p>
<blockquote>💡 Real world: pick the provider by the boring things: region and data residency, whether it separates streams, how events are delivered, the account review policy, and support response when you are blocked. Price per 1,000 messages is rarely the deciding factor.</blockquote>
<p>"Whether it separates streams" was on that list for a reason. It's the reason the resets landed in spam.</p>`,
`<p>שני שיעורים שכנים מכסים את הבסיס: רשומות ה-DNS נמצאות בשיעור על <a href="#/lesson/email-dns-spf-dkim-dmarc">SPF, DKIM ו-DMARC</a>, ו-SMTP עצמו בשיעור על <a href="#/lesson/pr-email-sms">מייל ו-SMS</a>. כאן נעסוק בשליחה בפרודקשן, וההחלטה הראשונה קלה: <strong>משתמשים בספק</strong>.</p>
<p>האפשרות השנייה היא להריץ שרת מייל משלך, כלומר MTA (למשל Postfix, Haraka או KumoMTA), על כתובות IP שלך. אז צריך לבקש מהענן לפתוח את פורט 25, להגדיר רשומות PTR, לנטר blocklists, להירשם ל-feedback loops אצל כל ספק תיבות דואר, לפענח bounces, ולחמם את הכתובות במשך חודשים. זה הגיוני במאות מיליוני הודעות בחודש עם צוות deliverability ייעודי, לא לפני.</p>
<p>אלה הספקים הנפוצים. לכולם יש API וגם SMTP, אז הסתכל על שלוש העמודות האחרונות, שבהן הם באמת שונים:</p>
<table>
<tr><th>ספק</th><th>ממשקים</th><th>מבנה תמחור</th><th>הפרדת streams</th><th>IP ייעודי</th><th>אירועים</th></tr>
<tr><td>Amazon SES</td><td>API (sesv2) ו-SMTP relay</td><td>לפי הודעה ותוספות: $0.16 לכל 1,000 בתוכנית Essentials, או $0.10 בתמחור à la carte</td><td>Configuration sets, tenants</td><td>standard עם warm-up אוטומטי כברירת מחדל, או managed</td><td>SNS, EventBridge, Firehose, CloudWatch</td></tr>
<tr><td>SendGrid (Twilio)</td><td>API ו-SMTP</td><td>תוכנית חודשית לפי נפח</td><td>Subusers, IP pools</td><td>בתוכניות הגבוהות</td><td>event webhook חתום</td></tr>
<tr><td>Postmark</td><td>API ו-SMTP</td><td>תוכנית חודשית לפי נפח</td><td>Message Streams נפרדים לטרנזקציוני ולשיווקי</td><td>תוספת בנפח גבוה</td><td>webhooks לכל stream</td></tr>
<tr><td>Mailgun (Sinch)</td><td>API ו-SMTP</td><td>תוכנית חודשית לפי נפח</td><td>דומיינים, IP pools; regions ב-US וב-EU</td><td>בתוכניות הגבוהות</td><td>webhooks חתומים</td></tr>
<tr><td>Resend</td><td>API ו-SMTP</td><td>תוכנית חודשית לפי נפח</td><td>דומיינים, region לכל דומיין</td><td>תוספת</td><td>webhooks חתומים (Svix)</td></tr>
<tr><td>Azure Communication Services Email</td><td>API (SDKs) ו-SMTP</td><td>לפי הודעה ולפי MB</td><td>דומיין משלך או דומיין מנוהל של Azure</td><td>לא מוצע כמוצר (כדאי לוודא)</td><td>Event Grid</td></tr>
<tr><td>Brevo</td><td>API ו-SMTP</td><td>תוכניות, מוכוון marketing</td><td>פלטפורמות נפרדות לטרנזקציוני ולשיווקי</td><td>תוספת</td><td>webhooks</td></tr>
</table>
<p><strong>API או SMTP relay?</strong> עדיף ה-HTTP API. מקבלים message id כבר בתשובה, קודי שגיאה ברורים (throttled מול rejected), templates ו-tags. ב-SMTP relay משתמשים בשביל תוכנה שמדברת רק SMTP, כמו CRM ישן או שרת ניטור. הדרך הרגילה היא Postfix מקומי שמחזיק תור ומעביר את המיילים הלאה בפורט 587. בהגדרה הזאת, שים לב שהסיסמה היא credential מיוחד ל-SMTP:</p>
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
<p>מעכשיו ה-CRM הישן שולח ל-Postfix המקומי, ו-Postfix מעביר הכל דרך הספק, מוצפן.</p>
<blockquote>💡 מהשטח: בוחרים ספק לפי הדברים המשעממים: region ומיקום הנתונים, האם הוא מפריד streams, איך מגיעים האירועים, מדיניות ה-review של החשבון, וכמה מהר התמיכה עונה כשאתה חסום. המחיר לכל 1,000 הודעות כמעט אף פעם לא מכריע.</blockquote>
<p>"האם הוא מפריד streams" נמצא ברשימה הזאת מסיבה טובה. בגלל זה האיפוסים נחתו ב-spam.</p>`
        )
      },
      {
        h: T("Separate streams, shared vs dedicated IPs, and warm-up", "streams נפרדים, IP משותף מול ייעודי, ו-warm-up"),
        body: T(
`<p>Mailbox providers such as Gmail and Outlook score <strong>who</strong> is sending. Mostly they score the authenticated domain (the DKIM <code>d=</code>, the From: domain), and also the sending IP. If marketing and password resets share both, a bad campaign drags the resets into spam. So split them into two streams, each with its own identity:</p>
<table>
<tr><th></th><th>Transactional</th><th>Marketing</th></tr>
<tr><td>Examples</td><td>password reset, OTP, receipt, invite</td><td>newsletter, promotion, re-engagement</td></tr>
<tr><td>From / DKIM domain</td><td><code>mail.example.com</code></td><td><code>news.example.com</code></td></tr>
<tr><td>Return-Path</td><td><code>bounce.mail.example.com</code></td><td><code>bounce.news.example.com</code></td></tr>
<tr><td>Provider separation</td><td>own stream / configuration set / subuser</td><td>own stream / configuration set / subuser</td></tr>
<tr><td>IPs</td><td>own pool (or shared, if low volume)</td><td>own pool</td></tr>
<tr><td>Unsubscribe header</td><td>not required</td><td>one-click required for bulk senders</td></tr>
</table>
<p>Now a complaint about the newsletter is charged to <code>news.example.com</code>, and the resets keep the good name of <code>mail.example.com</code>.</p>
<p><strong>Shared or dedicated IPs?</strong> On a shared pool you inherit the provider's reputation, which is usually good, and you need no warm-up. The neighbours can hurt you a little. A dedicated IP is yours alone. It's good for steady volume (as a rule of thumb, tens of thousands of messages per day or more), and bad for small or bursty volume, because receivers can't build a reputation for an IP that sends 200 messages a week.</p>
<p>A new IP <em>or</em> a new domain has no reputation at all, so you can't start at full speed. <strong>Warm-up</strong> means that you raise the volume slowly, and let receivers see how people react before you send at the full rate. Here is an illustrative ramp for one new dedicated IP (providers publish their own schedules):</p>
<pre>day   1:      200   (most engaged recipients first: opened in the last 30 days)
day   3:    1,000
day   7:    5,000
day  14:   40,000
day  21:  150,000
day  30:  full volume  - hold or step back if deferrals (4xx) or spam rate rise</pre>
<p>Notice who comes first: the people who open your mail, because their reaction builds the reputation. And notice the last line: the schedule depends on the results, not only on the calendar. SES can do this for you. Standard dedicated IPs have automatic warm-up, and <strong>managed dedicated IPs</strong> size the pool and warm it per mailbox provider.</p>
<blockquote>⚠️ Production tip: today reputation is mostly <strong>domain-based</strong>. A new IP warms in weeks; a domain that earned a bad name takes much longer to recover. Moving a bad campaign to a fresh IP does not hide it, because the DKIM domain follows it. Separate domains are what protect the transactional stream.</blockquote>
<p>Separate streams limit the damage. But what causes it in the first place? Mostly, sending to people who don't exist or don't want your mail.</p>`,
`<p>ספקי תיבות הדואר, כמו Gmail ו-Outlook, נותנים ציון ל<strong>מי</strong> ששולח. בעיקר לדומיין המאומת (ה-<code>d=</code> של DKIM, והדומיין שבשדה From), וגם ל-IP השולח. אם השיווק ואיפוסי הסיסמה חולקים את שניהם, קמפיין גרוע גורר גם את האיפוסים ל-spam. לכן מפרידים אותם לשני streams, ולכל אחד זהות משלו:</p>
<table>
<tr><th></th><th>טרנזקציוני</th><th>שיווקי</th></tr>
<tr><td>דוגמאות</td><td>איפוס סיסמה, OTP, קבלה, הזמנה למערכת</td><td>ניוזלטר, מבצע, קמפיין החזרה</td></tr>
<tr><td>דומיין From ו-DKIM</td><td><code>mail.example.com</code></td><td><code>news.example.com</code></td></tr>
<tr><td>Return-Path</td><td><code>bounce.mail.example.com</code></td><td><code>bounce.news.example.com</code></td></tr>
<tr><td>הפרדה אצל הספק</td><td>stream, configuration set או subuser משלו</td><td>stream, configuration set או subuser משלו</td></tr>
<tr><td>כתובות IP</td><td>pool משלו (או משותף, בנפח נמוך)</td><td>pool משלו</td></tr>
<tr><td>header של הסרה מרשימה</td><td>לא חובה</td><td>one-click חובה לשולחי bulk</td></tr>
</table>
<p>עכשיו תלונה על הניוזלטר נרשמת על <code>news.example.com</code>, והאיפוסים שומרים על השם הטוב של <code>mail.example.com</code>.</p>
<p><strong>IP משותף או ייעודי?</strong> ב-pool משותף אתה יורש את המוניטין של הספק, שהוא בדרך כלל טוב, ולא צריך warm-up. השכנים יכולים להזיק לך קצת. IP ייעודי הוא רק שלך. הוא טוב לנפח יציב (כלל אצבע: עשרות אלפי הודעות ביום ומעלה), ורע לנפח קטן או קופצני, כי הצד המקבל לא יכול לבנות מוניטין ל-IP ששולח 200 הודעות בשבוע.</p>
<p>ל-IP חדש <em>או</em> לדומיין חדש אין מוניטין בכלל, ולכן אי אפשר להתחיל במלוא המהירות. <strong>Warm-up</strong> אומר שמעלים את הנפח לאט, ונותנים לצד המקבל לראות איך אנשים מגיבים לפני ששולחים בקצב מלא. הנה דוגמה להמחשה ל-IP ייעודי חדש אחד (לספקים יש לוחות זמנים משלהם):</p>
<pre>day   1:      200   (most engaged recipients first: opened in the last 30 days)
day   3:    1,000
day   7:    5,000
day  14:   40,000
day  21:  150,000
day  30:  full volume  - hold or step back if deferrals (4xx) or spam rate rise</pre>
<p>שים לב מי הראשונים: אנשים שפותחים את המיילים שלך, כי התגובה שלהם היא שבונה את המוניטין. ושים לב לשורה האחרונה: לוח הזמנים תלוי בתוצאות, ולא רק בתאריך. SES יכול לעשות את זה בשבילך. ל-IP ייעודי מסוג standard יש warm-up אוטומטי, ו-<strong>managed dedicated IPs</strong> קובעים את גודל ה-pool ומחממים אותו בנפרד מול כל ספק תיבות דואר.</p>
<blockquote>⚠️ טיפ לפרודקשן: היום המוניטין מבוסס בעיקר על <strong>הדומיין</strong>. IP חדש מתחמם תוך שבועות; דומיין שצבר שם רע צריך הרבה יותר זמן להתאושש. העברה של קמפיין גרוע ל-IP חדש לא מסתירה אותו, כי דומיין ה-DKIM עובר איתו. מה שמגן על ה-stream הטרנזקציוני הוא דומיינים נפרדים.</blockquote>
<p>streams נפרדים מגבילים את הנזק. אבל מה גורם לו מלכתחילה? בעיקר שליחה לאנשים שלא קיימים, או שלא רוצים את המייל שלך.</p>`
        )
      },
      {
        h: T("Bounces, complaints, suppression and one-click unsubscribe", "Bounces, תלונות, suppression והסרה ב-one-click"),
        body: T(
`<p>When a message isn't delivered, or the reader doesn't want it, you get a signal back. The SMTP reply codes themselves are listed in <a href="#/lesson/grpc-http2-websocket-codes">status codes</a>. What matters here is that each kind of signal needs a different reaction, and suppressing the wrong one loses real users:</p>
<ul>
<li><strong>Hard bounce</strong> (5xx, e.g. <code>550 5.1.1</code> user unknown, <code>5.1.2</code> bad domain): suppress the address, meaning never send to it again, at once and forever. Never "retry next week".</li>
<li><strong>Soft bounce / deferral</strong> (4xx, e.g. <code>421 4.7.0</code> rate limited, <code>452 4.2.2</code> mailbox full): the provider retries on its own, with backoff, for hours. If an address soft-bounces on every send for a few weeks, treat it as dead.</li>
<li><strong>Block bounce</strong> (<code>5.7.x</code> policy, spam, blocklist): the problem is <em>you</em>, not the address. Don't suppress the recipient; look at your reputation.</li>
<li><strong>Complaint</strong>: the user clicked "Report spam". Suppress complainers from marketing at once.</li>
</ul>
<p>How do you learn about complaints? Yahoo, Outlook.com and others have <strong>feedback loops (FBL)</strong>, and send a report in ARF format for each complaint. Gmail sends no per-message complaints. It shows an aggregate <strong>spam rate</strong> in Postmaster Tools, and that is the number to watch. Keep it under <strong>0.3%</strong>, the line for bulk senders, and aim for under 0.1%. Postmaster Tools v2 also has a <em>Compliance status</em> page that shows whether a domain meets each sender requirement.</p>
<p><strong>Keep two suppression lists.</strong> The provider has one (the SES account-level list, SendGrid suppressions), and it protects the provider. <strong>Your own</strong> table protects you when you switch provider, use two providers, or need opt-outs per category: a user who unsubscribed from the news must still get password resets. Check your table before every enqueue.</p>
<p>The best complaint is the one that doesn't happen, because leaving was easy. For marketing mail that means <strong>one-click unsubscribe (RFC 8058)</strong>. You send both headers, and the URL must accept a POST without a login or a confirmation page:</p>
<pre>List-Unsubscribe: &lt;https://news.example.com/u/7f3a9c2e1b?l=weekly&gt;, &lt;mailto:unsub+7f3a9c2e1b@news.example.com&gt;
List-Unsubscribe-Post: List-Unsubscribe=One-Click

# what Gmail / Yahoo send when the user clicks "Unsubscribe"
POST /u/7f3a9c2e1b?l=weekly HTTP/1.1
Content-Type: application/x-www-form-urlencoded

List-Unsubscribe=One-Click</pre>
<p>The user clicks a button in Gmail's own interface, Gmail sends the POST, and your server removes the address without anyone seeing your site.</p>
<blockquote>⚠️ Production tip: the token in the URL must identify the recipient and the list, be unguessable, and be covered by the DKIM signature (sign the <code>List-Unsubscribe</code> headers). Honour it within 2 days.</blockquote>
<p>All these signals happen on somebody else's servers. How do they get into your database?</p>`,
`<p>כשהודעה לא נמסרת, או כשהקורא לא רוצה אותה, מגיע אליך סימן. קודי התשובה של SMTP עצמם מפורטים בשיעור על <a href="#/lesson/grpc-http2-websocket-codes">קודי סטטוס</a>. מה שחשוב כאן הוא שכל סוג של סימן דורש תגובה אחרת, ומי שמכניס ל-suppression את הסוג הלא נכון מאבד משתמשים אמיתיים:</p>
<ul>
<li><strong>Hard bounce</strong> (5xx, למשל <code>550 5.1.1</code> שאומר שהמשתמש לא קיים, או <code>5.1.2</code> על דומיין שגוי): מכניסים את הכתובת ל-suppression, כלומר לא שולחים אליה שוב, מיד ולתמיד. אף פעם לא "ננסה שוב בשבוע הבא".</li>
<li><strong>Soft bounce או deferral</strong> (4xx, למשל <code>421 4.7.0</code> על חסימת קצב, או <code>452 4.2.2</code> על תיבה מלאה): הספק עושה retry לבד, עם backoff, במשך שעות. אם כתובת חוזרת עם soft bounce בכל שליחה במשך כמה שבועות, מתייחסים אליה כמתה.</li>
<li><strong>Block bounce</strong> (<code>5.7.x</code>: מדיניות, spam או blocklist): הבעיה היא <em>אצלך</em>, לא בכתובת. לא מכניסים את הנמען ל-suppression, אלא בודקים את המוניטין.</li>
<li><strong>תלונה</strong>: המשתמש לחץ על "דווח כ-spam". מוציאים מתלוננים מרשימות השיווק מיד.</li>
</ul>
<p>איך יודעים על תלונות? ל-Yahoo, ל-Outlook.com ולאחרים יש <strong>feedback loops (FBL)</strong>, והם שולחים דוח בפורמט ARF על כל תלונה. Gmail לא מדווח על כל הודעה. הוא מציג <strong>spam rate</strong> מצטבר ב-Postmaster Tools, וזה המספר שצריך לעקוב אחריו. שמור אותו מתחת ל-<strong>0.3%</strong>, הקו של שולחי bulk, וכוון לפחות מ-0.1%. ב-Postmaster Tools v2 יש גם עמוד <em>Compliance status</em>, שמראה אם הדומיין עומד בכל אחת מדרישות השולחים.</p>
<p><strong>החזק שתי רשימות suppression.</strong> לספק יש אחת (הרשימה ברמת החשבון ב-SES, או ה-suppressions של SendGrid), והיא מגינה על הספק. <strong>הטבלה שלך</strong> מגינה עליך כשאתה מחליף ספק, עובד עם שניים, או צריך opt-out לפי קטגוריה: משתמש שהסיר את עצמו מהניוזלטר עדיין חייב לקבל איפוס סיסמה. בדוק את הטבלה שלך לפני כל הכנסה לתור.</p>
<p>התלונה הכי טובה היא זו שלא קרתה, כי היה קל לצאת. במייל שיווקי זה אומר <strong>הסרה ב-one-click לפי RFC 8058</strong>. שולחים את שני ה-headers, וה-URL חייב לקבל POST בלי login ובלי עמוד אישור:</p>
<pre>List-Unsubscribe: &lt;https://news.example.com/u/7f3a9c2e1b?l=weekly&gt;, &lt;mailto:unsub+7f3a9c2e1b@news.example.com&gt;
List-Unsubscribe-Post: List-Unsubscribe=One-Click

# what Gmail / Yahoo send when the user clicks "Unsubscribe"
POST /u/7f3a9c2e1b?l=weekly HTTP/1.1
Content-Type: application/x-www-form-urlencoded

List-Unsubscribe=One-Click</pre>
<p>המשתמש לוחץ על כפתור בממשק של Gmail עצמו, Gmail שולח את ה-POST, והשרת שלך מסיר את הכתובת בלי שמישהו ראה את האתר שלך.</p>
<blockquote>⚠️ טיפ לפרודקשן: ה-token ב-URL חייב לזהות את הנמען ואת הרשימה, להיות בלתי ניתן לניחוש, ולהיות מכוסה בחתימת ה-DKIM (חותמים גם על ה-headers של <code>List-Unsubscribe</code>). כבד את הבקשה תוך יומיים.</blockquote>
<p>כל הסימנים האלה נוצרים על שרתים של מישהו אחר. איך הם מגיעים ל-DB שלך?</p>`
        )
      },
      {
        h: T("Event webhooks: verify, de-duplicate, store the message id", "Event webhooks: לאמת, לסנן כפילויות, לשמור את ה-message id"),
        body: T(
`<p>Through webhooks: the provider calls an endpoint of yours for each event. The common events are <code>delivered</code>, <code>bounced</code>, <code>complained</code>, <code>deferred</code>/<code>delivery_delay</code>, <code>opened</code>, <code>clicked</code> and <code>unsubscribed</code>. Be careful with the first: <code>delivered</code> means that the receiving server said 250, not that the mail is in the inbox.</p>
<p>To connect an event to a user, store the provider's <strong>message id</strong> next to your own record (user, template, purpose) when you send. Every event carries it back. Complaints sometimes arrive with the recipient redacted, and then the id is the only link.</p>
<p><strong>Opens are unreliable.</strong> Since Apple Mail Privacy Protection (iOS 15, 2021), Apple Mail pre-fetches images through a proxy for many users, so the tracking pixel fires for messages that nobody read. Clients that block images never fire it. For engagement, use clicks, replies and conversions, not opens.</p>
<p>The endpoint is public, so anyone can send to it, and the provider itself may send the same event twice. A handler must therefore do four things: (1) verify the signature on the <strong>raw body</strong>, (2) reject old timestamps, which stops a replay, (3) be idempotent, because providers deliver at least once, and (4) answer 2xx fast and process async. Find the four in this code:</p>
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
<p>Mailgun is a little special: its signature fields are inside the JSON, so the handler has to parse before it can verify. But it doesn't use the event until the check has passed. The <code>ON CONFLICT ... DO NOTHING</code> line makes the second delivery harmless, and the real work goes to a queue. Other providers prove themselves in other ways:</p>
<table>
<tr><th>Provider</th><th>How the webhook is authenticated (verify on the provider's docs)</th></tr>
<tr><td>SendGrid</td><td>ECDSA: headers <code>X-Twilio-Email-Event-Webhook-Signature</code> + <code>X-Twilio-Email-Event-Webhook-Timestamp</code>, signed over timestamp + raw body</td></tr>
<tr><td>Mailgun</td><td>HMAC-SHA256 of timestamp + token, fields in the body</td></tr>
<tr><td>Resend</td><td>Svix: <code>svix-id</code>, <code>svix-timestamp</code>, <code>svix-signature</code></td></tr>
<tr><td>Amazon SES</td><td>Through SNS (verify the SNS message signature) or EventBridge (no public endpoint at all)</td></tr>
<tr><td>Postmark</td><td>Basic auth in the webhook URL + IP allow-list</td></tr>
</table>
<p>With the events in your database, you know what happens to each message. Let's put this together on one real provider.</p>`,
`<p>דרך webhooks: הספק קורא ל-endpoint שלך על כל אירוע. האירועים הנפוצים הם <code>delivered</code>, <code>bounced</code>, <code>complained</code>, <code>deferred</code> או <code>delivery_delay</code>, <code>opened</code>, <code>clicked</code> וגם <code>unsubscribed</code>. היזהר עם הראשון: <code>delivered</code> אומר שהשרת המקבל ענה 250, לא שהמייל נחת ב-inbox.</p>
<p>כדי לחבר אירוע למשתמש, שמור בזמן השליחה את ה-<strong>message id</strong> של הספק ליד הרשומה שלך (משתמש, template, מטרה). כל אירוע מחזיר אותו. תלונות מגיעות לפעמים כשכתובת הנמען מוסתרת, ואז ה-id הוא הקישור היחיד.</p>
<p><strong>פתיחות (opens) לא אמינות.</strong> מאז Apple Mail Privacy Protection (הגיע עם iOS 15 בשנת 2021), Apple Mail טוען תמונות מראש דרך proxy אצל הרבה משתמשים, ולכן ה-tracking pixel נורה גם על הודעות שאף אחד לא קרא. clients שחוסמים תמונות לא יורים אותו אף פעם. למדידת engagement השתמש בקליקים, בתשובות ובהמרות, לא בפתיחות.</p>
<p>ה-endpoint ציבורי, אז כל אחד יכול לשלוח אליו, וגם הספק עצמו עלול לשלוח את אותו אירוע פעמיים. לכן handler חייב לעשות ארבעה דברים: (1) לאמת את החתימה על ה-<strong>body הגולמי</strong>, (2) לדחות timestamps ישנים, כדי לעצור replay של הודעה ישנה, (3) להיות אידמפוטנטי, כי ספקים שולחים כל אירוע at least once ולפעמים יותר, (4) לענות 2xx מהר ולעבד אסינכרונית. מצא את ארבעתם בקוד:</p>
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
<p>Mailgun קצת מיוחד: שדות החתימה שלו נמצאים בתוך ה-JSON, אז ה-handler חייב לפענח לפני שהוא יכול לאמת. אבל הוא לא משתמש באירוע עד שהבדיקה עברה. השורה <code>ON CONFLICT ... DO NOTHING</code> הופכת את המסירה השנייה ללא מזיקה, והעבודה האמיתית עוברת לתור. ספקים אחרים מוכיחים את עצמם בדרכים אחרות:</p>
<table>
<tr><th>ספק</th><th>איך ה-webhook מאומת (כדאי לוודא בתיעוד של הספק)</th></tr>
<tr><td>SendGrid</td><td>חתימת ECDSA על ה-timestamp ועל ה-body הגולמי. שני ה-headers:<br><code>X-Twilio-Email-Event-Webhook-Signature</code><br><code>X-Twilio-Email-Event-Webhook-Timestamp</code></td></tr>
<tr><td>Mailgun</td><td>HMAC-SHA256 על ה-timestamp וה-token, השדות בתוך ה-body</td></tr>
<tr><td>Resend</td><td>Svix: <code>svix-id</code>, <code>svix-timestamp</code>, <code>svix-signature</code></td></tr>
<tr><td>Amazon SES</td><td>דרך SNS (מאמתים את החתימה של הודעת ה-SNS) או EventBridge (בלי endpoint ציבורי בכלל)</td></tr>
<tr><td>Postmark</td><td>Basic auth ב-URL של ה-webhook ורשימת IP מורשים</td></tr>
</table>
<p>כשהאירועים אצלך ב-DB, אתה יודע מה קורה לכל הודעה. עכשיו נחבר את הכל על ספק אמיתי אחד.</p>`
        )
      },
      {
        h: T("Amazon SES in production: sandbox, quotas, configuration sets, suppression", "Amazon SES בפרודקשן: sandbox, מכסות, configuration sets, suppression"),
        body: T(
`<p>Amazon SES is a good example, because it's cheap and it hides very little from you. Every new account starts in the <strong>sandbox</strong>, separately in each region. There you can send only to verified recipients (or to the mailbox simulator), up to <strong>200 messages per 24 hours</strong> and <strong>1 message per second</strong>.</p>
<p>To leave it, you request production access per region (<code>aws sesv2 put-account-details --production-access-enabled ...</code>), and AWS gives a first answer within 96 hours. So do it well before the launch. After that you get a <strong>sending quota</strong> (rolling 24 hours, counted per recipient) and a <strong>maximum send rate</strong> per second, and you ask Support for more as you grow.</p>
<p>The first command below shows where an account stands. The second sends a message; look for the configuration set and the tag:</p>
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
<p>The account is healthy and out of the sandbox, and the send returned the <code>MessageId</code> that you store. Four SES features do the work of the previous sections:</p>
<ul>
<li><strong>Configuration sets</strong> are SES's streams: one per mail type. Each has event destinations (SNS, EventBridge, Firehose, CloudWatch), its own dedicated IP pool, reputation metrics and suppression overrides.</li>
<li><strong>The account-level suppression list</strong>: with <code>BOUNCE</code> and <code>COMPLAINT</code> enabled, SES itself drops later sends to those addresses (they still count toward your daily quota). Manage it with <code>aws sesv2 list-suppressed-destinations</code> / <code>put-suppressed-destination</code>.</li>
<li><strong>Virtual Deliverability Manager (VDM)</strong>: a dashboard with delivery and engagement by mailbox provider, plus configuration advice. It's included in the SES pricing plans, and costs extra with à la carte pricing.</li>
<li><strong>Account review</strong>: AWS asks you to keep the bounce rate <strong>below 2%</strong> and the complaint rate <strong>below 0.1%</strong>. Well above that, the account goes under review, and if the rate stays high, AWS may pause sending. SES computes the rates over a "representative volume", not a fixed window, and counts only hard bounces to domains you haven't verified.</li>
</ul>
<blockquote>⚠️ Production tip: a pause stops <em>all</em> mail in that region's account, password resets included. Alarm on the CloudWatch metrics <code>Reputation.BounceRate</code> and <code>Reputation.ComplaintRate</code> below those levels, and poll <code>EnforcementStatus</code> (not <code>SendingEnabled</code>, which only reflects your own switch). Many teams keep marketing in a separate AWS account so it cannot pause the transactional one.</blockquote>
<p>The provider is ready. The last piece is your side: the code between "the user clicked" and "the provider accepted".</p>`,
`<p>Amazon SES הוא דוגמה טובה, כי הוא זול ומסתיר ממך מעט מאוד. כל חשבון חדש מתחיל ב-<strong>sandbox</strong>, בנפרד בכל region. שם אפשר לשלוח רק לנמענים מאומתים (או ל-mailbox simulator), עד <strong>200 הודעות ב-24 שעות</strong> ועד <strong>הודעה אחת בשנייה</strong>.</p>
<p>כדי לצאת ממנו מבקשים production access לכל region בנפרד, בקונסולה או עם הפקודה <code>aws sesv2 put-account-details --production-access-enabled</code>, ו-AWS נותנת תשובה ראשונה תוך 96 שעות. לכן עשה את זה הרבה לפני ההשקה. אחר כך מקבלים <strong>sending quota</strong> (על 24 שעות מתגלגלות, נספר לפי נמען) ו-<strong>maximum send rate</strong> לשנייה, וכשגדלים מבקשים עוד מה-Support.</p>
<p>הפקודה הראשונה מראה מה מצב החשבון. השנייה שולחת הודעה, וכדאי לחפש בה את ה-configuration set ואת ה-tag:</p>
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
<p>החשבון תקין ומחוץ ל-sandbox, והשליחה החזירה את ה-<code>MessageId</code> שאתה שומר. ארבע יכולות של SES עושות את העבודה של הסעיפים הקודמים:</p>
<ul>
<li><strong>Configuration sets</strong> הם ה-streams של SES: אחד לכל סוג מייל. לכל אחד יש event destinations (SNS, EventBridge, Firehose, CloudWatch), מאגר IP ייעודי משלו, reputation metrics ו-overrides ל-suppression.</li>
<li><strong>רשימת ה-suppression ברמת החשבון</strong>: כש-<code>BOUNCE</code> ו-<code>COMPLAINT</code> מופעלים, SES עצמו זורק שליחות עתידיות לכתובות האלה (והן עדיין נספרות במכסה היומית שלך). מנהלים אותה עם <code>aws sesv2 list-suppressed-destinations</code> ועם <code>put-suppressed-destination</code>.</li>
<li><strong>Virtual Deliverability Manager (VDM)</strong>: dashboard עם נתוני מסירה ו-engagement לפי ספק תיבות דואר, והמלצות על ההגדרות. הוא כלול בתוכניות התמחור של SES, ועולה תוספת בתמחור à la carte.</li>
<li><strong>Review של החשבון</strong>: AWS מבקשת לשמור על bounce rate <strong>מתחת ל-2%</strong> ועל complaint rate <strong>מתחת ל-0.1%</strong>. הרבה מעל זה החשבון נכנס ל-review, ואם השיעור נשאר גבוה, AWS עלולה לעצור את השליחה. SES מחשב את השיעורים על "representative volume" ולא על חלון זמן קבוע, וסופר רק hard bounces לדומיינים שלא אימתת.</li>
</ul>
<blockquote>⚠️ טיפ לפרודקשן: עצירה (pause) עוצרת את <em>כל</em> המייל בחשבון באותו region, כולל איפוסי סיסמה. הגדר alarm על המטריקות <code>Reputation.BounceRate</code> ו-<code>Reputation.ComplaintRate</code> ב-CloudWatch מתחת לרמות האלה, ובדוק את <code>EnforcementStatus</code> (לא את <code>SendingEnabled</code>, שמשקף רק את המתג שלך). הרבה צוותים מחזיקים את השיווק בחשבון AWS נפרד, כדי שלא יוכל לעצור את הטרנזקציוני.</blockquote>
<p>הספק מוכן. החלק האחרון הוא הצד שלך: הקוד שבין "המשתמש לחץ" לבין "הספק קיבל".</p>`
        )
      },
      {
        h: T("Sending architecture, testing and monitoring", "ארכיטקטורת שליחה, בדיקות וניטור"),
        body: T(
`<p>Start with one rule: never call the provider inside the user's request. If the provider is slow, your page is slow, and if it's down, the email is lost. Instead, the request writes an outbox row and enqueues, and a worker sends. The whole path looks like this:</p>
<pre>app request --> outbox row + enqueue --> [queue: otp] [queue: transactional] [queue: marketing]
                                                 \\            |             /
                                     workers: suppression check -> render template -> token bucket
                                                              |
                                              provider API (message id stored) --x--> DLQ + alert
                                                              |
                         provider events --> webhook (verify, dedupe) --> suppression / status / metrics</pre>
<p>Follow it from the top. Each part has a reason:</p>
<ul>
<li><strong>A queue per priority</strong>: OTP and password reset have their own queue, so a 2-million-message newsletter never sits in front of them.</li>
<li><strong>A rate limit</strong> keeps the workers below the provider's max send rate (one token bucket shared by all the workers), and also limits each receiving domain for large lists.</li>
<li><strong>Retries</strong> are for throttling and 5xx API errors, with exponential backoff and jitter. <strong>Don't</strong> retry "message rejected" or "address suppressed". After N attempts, move the message to a <strong>dead-letter queue</strong> and alert.</li>
<li><strong>Templates and localization</strong>: one template per message type and language, rendered by the worker and versioned in git.</li>
</ul>
<p>There is one hole that retries can't close. A timeout after the provider accepted the call can send the same mail twice, and SES has no idempotency key. For OTP mail a rare duplicate is acceptable. For invoices, record the outbox state before you send.</p>
<p>Hebrew mail needs extra care: <code>&lt;html lang="he" dir="rtl"&gt;</code>, plus <code>dir="rtl"</code> and <code>text-align:right</code> on the content table cells, because many clients drop the <code>html</code> attributes. Use UTF-8 everywhere, send the subject as UTF-8 (the API encodes it), and add a plain-text part.</p>
<p><strong>Test it in three places.</strong> Locally, point SMTP at <strong>Mailpit</strong> (MailHog is unmaintained) and look at the rendered mail. In staging, use the provider's sandbox or simulator addresses and an allow-list of internal recipients, never a copy of production users. Before a big change, send to seed inboxes, test accounts of your own at Gmail, Outlook and Yahoo, and check the placement and the headers.</p>
<p>Then watch it. These are the metrics that would have warned us before the support tickets did:</p>
<table>
<tr><th>Metric</th><th>Healthy</th><th>Alert</th></tr>
<tr><td>Delivery rate (delivered / sent)</td><td>98%+</td><td>below 95% for 15 min</td></tr>
<tr><td>Hard bounce rate</td><td>under 1%</td><td>over 1.5% (SES asks for under 2%)</td></tr>
<tr><td>Complaint rate (FBL)</td><td>under 0.05%</td><td>over 0.08% (SES asks for under 0.1%)</td></tr>
<tr><td>Gmail spam rate (Postmaster)</td><td>under 0.1%</td><td>over 0.2% (line at 0.3%)</td></tr>
<tr><td>OTP time to inbox (seed probe)</td><td>p95 under 30 s</td><td>p95 over 2 min, or probe lands in spam</td></tr>
<tr><td>Queue age, DLQ depth</td><td>seconds, 0</td><td>OTP queue older than 60 s, any DLQ growth</td></tr>
</table>
<p>The alerts are deliberately stricter than the lines of Gmail and AWS, so that you hear about a problem while there is still time to stop the campaign.</p>
<blockquote>💡 Real world: the most useful email alert is a synthetic one. Every 5 minutes, trigger a real password reset for a seed account at Gmail and Outlook, read it over IMAP, and record the delay and the folder. It catches provider outages, DNS mistakes and spam placement before users do.</blockquote>
<p>Back to the morning after the campaign. The first aid is to stop the campaign, suppress the bounces and the complainers, and move the resets to a stream of their own. The cure is what you've just built: separate domains, a clean list, an easy way out, and an alarm on the complaint rate. If you remember one thing, let it be that a reset and a newsletter should never share a name.</p>
<p>To check the DNS side of the new subdomains, continue to <a href="#/lesson/email-dns-spf-dkim-dmarc">SPF, DKIM and DMARC</a>. For the duplicate problem in general, read <a href="#/lesson/pr-idempotency">idempotency</a>.</p>`,
`<p>נתחיל מכלל אחד: אף פעם לא קוראים לספק בתוך ה-request של המשתמש. אם הספק איטי, הדף שלך איטי, ואם הוא למטה, המייל אבד. במקום זה ה-request כותב שורת outbox ומכניס לתור, ו-worker שולח. כך נראה המסלול כולו:</p>
<pre>app request --> outbox row + enqueue --> [queue: otp] [queue: transactional] [queue: marketing]
                                                 \\            |             /
                                     workers: suppression check -> render template -> token bucket
                                                              |
                                              provider API (message id stored) --x--> DLQ + alert
                                                              |
                         provider events --> webhook (verify, dedupe) --> suppression / status / metrics</pre>
<p>עקוב אחריו מלמעלה. לכל חלק יש סיבה:</p>
<ul>
<li><strong>תור לכל עדיפות</strong>: ל-OTP ולאיפוס סיסמה יש תור משלהם, כך שניוזלטר של 2 מיליון הודעות אף פעם לא עומד לפניהם.</li>
<li><strong>Rate limit</strong> שומר את ה-workers מתחת ל-max send rate של הספק (token bucket אחד שמשותף לכולם), ומגביל גם כל דומיין מקבל ברשימות גדולות.</li>
<li><strong>Retries</strong> עושים על throttling ועל שגיאות 5xx של ה-API, עם exponential backoff ו-jitter. <strong>לא</strong> עושים retry על "message rejected" או על "address suppressed". אחרי N ניסיונות מעבירים את ההודעה ל-<strong>dead-letter queue</strong> ומתריעים.</li>
<li><strong>Templates ולוקליזציה</strong>: template אחד לכל סוג הודעה ושפה, שה-worker מרנדר ושמנוהל בגרסאות ב-git.</li>
</ul>
<p>יש חור אחד ש-retries לא סוגרים. timeout אחרי שהספק כבר קיבל את הקריאה יכול לשלוח את אותו מייל פעמיים, ול-SES אין idempotency key. במייל OTP כפילות נדירה מקובלת. בחשבוניות, רשום את מצב ה-outbox לפני השליחה.</p>
<p>מייל בעברית צריך תשומת לב נוספת: <code>&lt;html lang="he" dir="rtl"&gt;</code>, ובנוסף <code>dir="rtl"</code> ו-<code>text-align:right</code> על תאי הטבלה של התוכן, כי הרבה clients זורקים את המאפיינים של <code>html</code>. השתמש ב-UTF-8 בכל מקום, שלח את הנושא כ-UTF-8 (ה-API מקודד אותו), והוסף חלק של טקסט פשוט.</p>
<p><strong>בדוק את זה בשלושה מקומות.</strong> מקומית, כוון את ה-SMTP ל-<strong>Mailpit</strong> (MailHog כבר לא מתוחזק) והסתכל על המייל המרונדר. ב-staging, השתמש ב-sandbox או בכתובות ה-simulator של הספק וברשימה של נמענים פנימיים מורשים, אף פעם לא בעותק של משתמשי פרודקשן. לפני שינוי גדול, שלח ל-seed inboxes, חשבונות בדיקה שלך ב-Gmail, ב-Outlook וב-Yahoo, ובדוק לאן הגיע המייל ומה ב-headers.</p>
<p>ואז עקוב אחריו. אלה המטריקות שהיו מזהירות אותנו לפני הפניות לתמיכה:</p>
<table>
<tr><th>מטריקה</th><th>תקין</th><th>התראה</th></tr>
<tr><td>Delivery rate: אחוז ההודעות שהגיעו ל-delivered</td><td>98% ומעלה</td><td>מתחת ל-95% במשך 15 דקות</td></tr>
<tr><td>Hard bounce rate</td><td>מתחת ל-1%</td><td>מעל 1.5%; ב-SES מבקשים פחות מ-2%</td></tr>
<tr><td>Complaint rate (FBL)</td><td>מתחת ל-0.05%</td><td>מעל 0.08%; ב-SES מבקשים פחות מ-0.1%</td></tr>
<tr><td>Spam rate של Gmail (Postmaster)</td><td>מתחת ל-0.1%</td><td>מעל 0.2%; הקו של Gmail הוא 0.3%</td></tr>
<tr><td>זמן עד ה-inbox של OTP (seed probe)</td><td>p95 מתחת ל-30 שניות</td><td>p95 מעל 2 דקות, או שה-probe נוחת ב-spam</td></tr>
<tr><td>גיל התור, עומק ה-DLQ</td><td>שניות, 0</td><td>תור ה-OTP ותיק מ-60 שניות, כל גידול ב-DLQ</td></tr>
</table>
<p>ההתראות מחמירות בכוונה יותר מהקווים של Gmail ושל AWS, כדי שתשמע על בעיה כשעוד יש זמן לעצור את הקמפיין.</p>
<blockquote>💡 מהשטח: ההתראה הכי שימושית במייל היא סינתטית. כל 5 דקות מפעילים איפוס סיסמה אמיתי לחשבון seed ב-Gmail וב-Outlook, קוראים אותו ב-IMAP, ורושמים את העיכוב ואת התיקייה. זה תופס תקלות אצל הספק, טעויות DNS ונחיתה ב-spam לפני שהמשתמשים מגלים.</blockquote>
<p>נחזור לבוקר שאחרי הקמפיין. העזרה הראשונה היא לעצור את הקמפיין, להכניס את ה-bounces ואת המתלוננים ל-suppression, ולהעביר את האיפוסים ל-stream משלהם. הריפוי הוא מה שבנית עכשיו: דומיינים נפרדים, רשימה נקייה, דרך יציאה קלה, ו-alarm על ה-complaint rate. אם תזכור דבר אחד, שזה יהיה שאיפוס סיסמה וניוזלטר לא חולקים שם.</p>
<p>כדי לבדוק את צד ה-DNS של ה-subdomains החדשים, המשך לשיעור על <a href="#/lesson/email-dns-spf-dkim-dmarc">SPF, DKIM ו-DMARC</a>. לבעיית הכפילות באופן כללי, קרא על <a href="#/lesson/pr-idempotency">אידמפוטנטיות</a>.</p>`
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
      T("Webhook handlers that act on the event before verifying the signature, don't de-duplicate, or do the heavy work inline. Providers retry, so you get double suppressions, double counts and timeouts that trigger even more retries.",
        "handlers של webhooks שפועלים לפי האירוע לפני אימות החתימה, לא מסננים כפילויות, או עושים את העבודה הכבדה בתוך הבקשה. ספקים עושים retry, ולכן מקבלים suppressions כפולים, ספירות כפולות ו-timeouts שגורמים לעוד retries."),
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
        a: T("The provider list is scoped to that provider and account: it disappears when you migrate or add a second provider, it can't express per-category opt-outs (unsubscribed from news, but still needs receipts), and with SES suppressed attempts still count toward your sending quota. Your own table, fed by verified webhooks, is checked before enqueue and is the source of truth; the provider list is a safety net.",
           "הרשימה של הספק מוגבלת לספק ולחשבון: היא נעלמת כשעוברים ספק או מוסיפים ספק שני, היא לא יודעת לייצג opt-out לפי קטגוריה (הסיר את עצמו מהניוזלטר, אבל עדיין צריך קבלות), וב-SES גם ניסיונות שנחסמו נספרים במכסת השליחה. הטבלה שלך, שמוזנת מ-webhooks מאומתים, נבדקת לפני ההכנסה לתור והיא מקור האמת; הרשימה של הספק היא רשת ביטחון.")
      },
      {
        q: T("What are the SES sandbox limits and what puts an SES account under review?",
             "מה המגבלות של ה-sandbox ב-SES ומה מכניס חשבון SES ל-review?"),
        a: T("Sandbox, per region: only verified recipients or the simulator, 200 messages per 24 hours, 1 per second. Review: AWS asks for a bounce rate below 2% and a complaint rate below 0.1%, measured over a representative volume. Well above that the account goes under review, and if the rate stays high, sending may be paused. Spam-trap hits or a manual investigation can also trigger a review. Alarm on Reputation.BounceRate and Reputation.ComplaintRate below those levels.",
           "Sandbox, לכל region: רק נמענים מאומתים או ה-simulator, 200 הודעות ב-24 שעות, הודעה אחת בשנייה. Review: ב-AWS מבקשים bounce rate מתחת ל-2% ו-complaint rate מתחת ל-0.1%, שנמדדים על representative volume. הרבה מעל זה החשבון נכנס ל-review, ואם השיעור נשאר גבוה השליחה עלולה להיעצר. גם פגיעות ב-spam traps או חקירה ידנית יכולות לגרום ל-review. מגדירים alarm על Reputation.BounceRate ועל Reputation.ComplaintRate מתחת לרמות האלה.")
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
        q: T("Which complaint rate does AWS ask you to stay below in SES, to avoid an account review?", "מתחת לאיזה complaint rate מבקשת AWS להישאר ב-SES, כדי להימנע מ-review של החשבון?"),
        options: [
          T("0.1%", "0.1%"),
          T("0.3%", "0.3%"),
          T("1%", "1%"),
          T("5%", "5%")
        ],
        answer: 0,
        explain: T("AWS asks for a complaint rate below 0.1%; well above it the account goes under review, and sending may be paused if it stays high. 0.3% is Gmail's spam-rate line for bulk senders. For bounces, AWS asks for a rate below 2%.", "ב-AWS מבקשים complaint rate מתחת ל-0.1%. הרבה מעל זה החשבון נכנס ל-review, והשליחה עלולה להיעצר אם השיעור נשאר גבוה. 0.3% זה הקו של Gmail ל-spam rate של שולחי bulk. ל-bounces, הבקשה היא פחות מ-2%.")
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
            feedback: T("Right: first find out where it lands and why. The account is already under review (bounces are 6.1% and AWS asks for under 2%; complaints are 0.14% and AWS asks for under 0.1%).", "נכון: קודם מבינים לאן זה נוחת ולמה. החשבון כבר ב-review (ה-bounces הם 6.1% ומבקשים פחות מ-2%; התלונות הן 0.14% ומבקשים פחות מ-0.1%).") },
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
            feedback: T("This stops the damage. Another 900k to that list would push the SES bounce rate even higher, to the point where AWS pauses sending and takes the resets down with it.", "זה עוצר את הנזק. עוד 900k לאותה רשימה היו מעלים את ה-bounce rate ב-SES עוד יותר, עד ש-AWS עוצרת את השליחה, ומפילים איתו גם את האיפוסים.") },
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
        text: T("A few days later the bounce rate is still climbing, and SES pauses the account. Password resets, receipts and invites all stop until AWS accepts your remediation plan.",
                "כמה ימים אחר כך ה-bounce rate ממשיך לטפס, ו-SES עוצר את החשבון. איפוסי סיסמה, קבלות והזמנות נעצרים כולם עד ש-AWS מאשרים את תוכנית התיקון שלך."),
        end: "lose"
      }
    },
    lessons: ["email-sending-infra", "email-dns-spf-dkim-dmarc"]
  });
})();
