/* "I'm not a robot", and bot management including AI crawlers. Checked against provider docs, December 2026. */
window.INFRA = window.INFRA || { lessons: [], glossary: [], scenarios: [] };
INFRA.visuals = INFRA.visuals || {};
(function () {
const b = (en, he) => ({ en, he });
const pre = (s) => "<pre>" + s.trim().replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;") + "</pre>";
const sec = (hEn, hHe, en, he) => ({ h: b(hEn, hHe), body: b(en, he) });
const V = (id, ...list) => { INFRA.visuals[id] = (INFRA.visuals[id] || []).concat(list); };
const G = (term, lesson, en, he, aliases) => INFRA.glossary.push({ term, track: "security", lesson, def: b(en, he), ...(aliases ? { aliases } : {}) });

const CB_HTML = pre(`
<script src="https://challenges.cloudflare.com/turnstile/v0/api.js" async defer></script>
<form method="post" action="/signup">
  <input name="email" type="email" required>
  <div class="cf-turnstile" data-sitekey="YOUR_SITE_KEY" data-action="signup"></div>
  <button>Create account</button>
</form>
`);
const CB_SRV = pre(`
// Node.js: the only check that counts
async function isHuman(token, ip) {
  if (!token) return false;
  const r = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ secret: process.env.TURNSTILE_SECRET, response: token, remoteip: ip }),
    signal: AbortSignal.timeout(3000),
  });
  const v = await r.json();
  return v.success && v.hostname === "shop.example.com" && v.action === "signup";
}

app.post("/signup", async (req, res) => {
  if (!await isHuman(req.body["cf-turnstile-response"], req.ip)) return res.status(403).send("Please try again");
  // ...create the account
});
`);
INFRA.lessons.push({
  id: "sec-captcha-not-a-robot", track: "security", order: 17, icon: "☑️", level: 1, minutes: 13,
  title: b("\"I'm Not a Robot\": How CAPTCHAs Work and How to Add One Properly", "\"אני לא רובוט\": איך CAPTCHA עובד ואיך מוסיפים אותו נכון"),
  tldr: b("The checkbox isn't the test. While you move to it, a script looks at your browser, network and behaviour, and gives a risk estimate. Low risk passes, high risk gets a puzzle. The page receives a short-lived token, and your server must verify it. A CAPTCHA raises the cost of abuse. It doesn't prove a human, so use it together with rate limits.",
          "ה-checkbox הוא לא המבחן. בזמן שאתה מגיע אליו, script בודק את הדפדפן, הרשת וההתנהגות שלך ומעריך סיכון. סיכון נמוך עובר, סיכון גבוה מקבל חידה. הדף מקבל token קצר מועד, והשרת שלך חייב לאמת אותו. CAPTCHA מייקר את הניצול לרעה. הוא לא מוכיח שיש אדם, ולכן משתמשים בו יחד עם rate limits."),
  intro: b(`<p>Overnight, 5,000 accounts were created on your site, all with addresses that nobody reads. Someone suggests adding an "I'm not a robot" checkbox. A colleague laughs: "And a robot can't click a checkbox?"</p>
<p>It can, and the checkbox was never the test. By the end of this lesson you'll know what really is, how to add a CAPTCHA so that a bot can't walk around it, and when to choose something else.</p>`,
           `<p>במהלך הלילה נוצרו באתר שלך 5,000 חשבונות, כולם עם כתובות מייל שאף אחד לא קורא. מישהו מציע להוסיף תיבה של "אני לא רובוט". עמית צוחק: "ורובוט לא יודע ללחוץ על תיבה?"</p>
<p>הוא יודע, והתיבה אף פעם לא הייתה המבחן. בסוף השיעור תדע מהו המבחן האמיתי, איך מוסיפים CAPTCHA כך ש-bot לא יעקוף אותו, ומתי עדיף לבחור במשהו אחר.</p>`),
  analogy: b("A doorman asks \"are you a guest?\" Everyone says yes, so the answer is worth nothing. The doorman watches how you walked in, whether your coat fits the weather, and whether you were here five minutes ago with another name. Most people get a stamp and go in. A strange one gets a few more questions. And the bartender still has to look at the stamp: without that, the doorman is decoration.",
             "שומר בכניסה שואל \"אתה אורח?\". כולם עונים שכן, אז התשובה לא שווה כלום. השומר מסתכל איך נכנסת, אם המעיל מתאים למזג האוויר, ואם היית כאן לפני חמש דקות בשם אחר. רוב האנשים מקבלים חותמת ונכנסים. מי שנראה מוזר מקבל עוד כמה שאלות. והברמן עדיין חייב להסתכל על החותמת: בלי זה, השומר הוא קישוט."),
  sections: [
    sec("What happens when you click the box", "מה קורה כשלוחצים על התיבה",
      `<p>CAPTCHA stands for "Completely Automated Public Turing test to tell Computers and Humans Apart". The first ones showed bent letters. Today software reads those better than people, so the test moved behind the scenes.</p>
<p>By the time your mouse reaches the box, a script on the page has already checked these:</p>
<table><tr><th>Signal</th><th>What looks wrong</th></tr><tr><td>Network</td><td>A data centre address, or one that sent 5,000 signups today</td></tr><tr><td>Browser</td><td>Claims to be Chrome on Windows, but its APIs or TLS handshake say something else</td></tr><tr><td>Automation</td><td>Signs of a browser controlled by a script</td></tr><tr><td>Behaviour</td><td>No mouse or touch events, the form filled in 80 ms</td></tr><tr><td>History</td><td>No cookies, never seen before. Weak alone: private mode looks the same</td></tr><tr><td>Work</td><td>The browser must solve a small calculation. Cheap once, expensive a million times</td></tr></table>
<p>No single row decides. A new visitor in a private window looks a little strange, and still passes when everything else fits. The click is only one more event, and a puzzle appears when the sum of the signals leaves a doubt.</p>
<p>Vendors don't publish the exact list or the weights. Treat any article with "the secret formula", including the famous mouse curve, as a guess.</p>
<p>What you get at the end of this check depends on the product.</p>`,
      `<p>CAPTCHA הם ראשי תיבות של "מבחן טיורינג אוטומטי להבחנה בין מחשבים לבני אדם". הראשונים הציגו אותיות עקומות. היום תוכנה קוראת אותן טוב יותר מאנשים, אז המבחן עבר אל מאחורי הקלעים.</p>
<p>עד שהעכבר שלך מגיע לתיבה, script בדף כבר הסתכל עליך. אלה סוגי הדברים שהוא בודק:</p>
<table><tr><th>סימן</th><th>מה נראה לא תקין</th></tr><tr><td>רשת</td><td>כתובת של data center, או כתובת ששלחה היום 5,000 הרשמות</td></tr><tr><td>דפדפן</td><td>טוען שהוא Chrome על Windows, אבל ה-APIs שלו או ה-TLS handshake אומרים משהו אחר</td></tr><tr><td>אוטומציה</td><td>סימנים לדפדפן שנשלט על ידי script</td></tr><tr><td>התנהגות</td><td>אין אירועי עכבר או מגע, והטופס מולא תוך 80 ms</td></tr><tr><td>היסטוריה</td><td>אין cookies, אף פעם לא נראה קודם. סימן חלש לבדו: ככה נראה גם חלון פרטי</td></tr><tr><td>עבודה</td><td>הדפדפן חייב לפתור חישוב קטן. זול בפעם אחת, יקר במיליון פעמים</td></tr></table>
<p>אף שורה לא מכריעה לבדה. מבקר חדש בחלון פרטי נראה קצת מוזר, ועדיין עובר אם כל השאר מתאים. הלחיצה היא רק עוד אירוע, וחידה מופיעה כשסכום הסימנים משאיר ספק.</p>
<p>הספקים לא מפרסמים את הרשימה המדויקת או את המשקלים. כל מאמר עם "הנוסחה הסודית", כולל עקומת העכבר המפורסמת, הוא ניחוש.</p>
<p>מה מקבלים בסוף הבדיקה הזאת? זה תלוי במוצר.</p>`),
    sec("The kinds you'll meet", "הסוגים שתפגוש",
      `<p>The products differ in two ways: what the visitor has to do, and what your code receives. The second matters more to you, so look at the last column:</p>
<table><tr><th>Kind</th><th>The visitor sees</th><th>You get</th></tr><tr><td>reCAPTCHA v2 checkbox</td><td>A box, sometimes pictures</td><td>Pass or fail</td></tr><tr><td>reCAPTCHA v3</td><td>Nothing</td><td>A score from 0.0 (bot) to 1.0 (human). <em>You</em> decide what to do. Google suggests starting at 0.5 and watching your own traffic before acting</td></tr><tr><td>Cloudflare Turnstile</td><td>Managed: sometimes a checkbox. Also non-interactive and invisible modes</td><td>Pass or fail, no picture puzzles</td></tr><tr><td>hCaptcha</td><td>A box, sometimes pictures</td><td>Pass or fail. Similar API to reCAPTCHA</td></tr><tr><td>WAF challenge (Cloudflare, AWS)</td><td>A short waiting page, or a puzzle</td><td>A cookie. No change to your code</td></tr></table>
<p>Most of them answer yes or no. A score leaves the decision to you, and then it's better not to build a wall. Above 0.7: continue. In the middle: ask for an email code. Very low: put it in manual review. A wrong block on a real customer costs more than a spam signup.</p>
<p>For our signup form a pass or fail is enough. Let's add one.</p>`,
      `<p>המוצרים שונים בשני דברים: מה המבקר צריך לעשות, ומה הקוד שלך מקבל. השני חשוב לך יותר, אז הסתכל על העמודה האחרונה:</p>
<table><tr><th>סוג</th><th>מה המבקר רואה</th><th>מה אתה מקבל</th></tr><tr><td>reCAPTCHA v2 checkbox</td><td>תיבה, ולפעמים תמונות</td><td>עבר או נכשל</td></tr><tr><td>reCAPTCHA v3</td><td>כלום</td><td>ציון מ-0.0 (bot) עד 1.0 (אדם). <em>אתה</em> מחליט מה לעשות. Google מציעה להתחיל מ-0.5 ולבחון את ה-traffic שלך לפני שפועלים</td></tr><tr><td>Cloudflare Turnstile</td><td>מצב Managed: לפעמים checkbox. יש גם מצב לא אינטראקטיבי ומצב בלתי נראה</td><td>עבר או נכשל, בלי חידות תמונה</td></tr><tr><td>hCaptcha</td><td>תיבה, ולפעמים תמונות</td><td>עבר או נכשל. API דומה ל-reCAPTCHA</td></tr><tr><td>challenge של WAF (ב-Cloudflare וב-AWS)</td><td>דף המתנה קצר, או חידה</td><td>cookie. בלי שינוי בקוד שלך</td></tr></table>
<p>רובם עונים כן או לא. ציון משאיר את ההחלטה לך, ואז עדיף לא לבנות קיר. מעל 0.7: ממשיכים. באמצע: מבקשים קוד במייל. נמוך מאוד: מעבירים לבדיקה ידנית. חסימה שגויה של לקוח אמיתי עולה יותר מהרשמת ספאם.</p>
<p>לטופס ההרשמה שלנו מספיק "עבר או נכשל". נוסיף אחד.</p>`),
    sec("Adding one: the server check is the product", "להוסיף אחד: הבדיקה בשרת היא העיקר",
      `<p>The page needs very little. A script and one <code>div</code> draw the widget, and it adds a hidden field with a token to the form:</p>
${CB_HTML}
<p>The token is only a claim. The server has to ask the provider whether it's real, and this is the part that protects you:</p>
${CB_SRV}
<p><strong>Why always on the server?</strong> A bot doesn't run your page, it calls <code>/signup</code> directly. The widget alone protects nothing. The last line of <code>isHuman</code> also checks the hostname and the action, so that a token from another page can't be used here.</p>
<p><strong>Tokens are single-use and short-lived:</strong> 2 minutes for reCAPTCHA and hCaptcha, 5 for Turnstile. Ask for a fresh one after a validation error, or the user's second attempt fails.</p>
<p><strong>Decide what happens when the provider is down.</strong> In this code the request to the provider stops after 3 seconds with an error, and somebody has to choose what follows. Newsletter: let it through and rate limit harder. Password reset: fail closed, with a clear message.</p>
<p><strong>In CI use the official test keys.</strong> Turnstile has keys that always pass, always fail, and return an expired token.</p>
<p>Now a bot without a token is refused. A bot whose owner is ready to pay is another matter.</p>`,
      `<p>הדף עצמו צריך מעט מאוד. script ו-<code>div</code> אחד מציירים את ה-widget, והוא מוסיף לטופס שדה נסתר עם token:</p>
${CB_HTML}
<p>ה-token הוא רק טענה. השרת צריך לשאול את הספק אם הוא אמיתי, וזה החלק שמגן עליך:</p>
${CB_SRV}
<p><strong>למה תמיד בשרת?</strong> bot לא מריץ את הדף שלך, הוא קורא ישירות ל-<code>/signup</code>. ה-widget לבדו לא מגן על כלום. השורה האחרונה של <code>isHuman</code> בודקת גם את ה-hostname ואת ה-action, כדי שלא יוכלו להשתמש כאן ב-token מדף אחר.</p>
<p><strong>ה-tokens חד-פעמיים וקצרי מועד:</strong> 2 דקות ב-reCAPTCHA וב-hCaptcha, ו-5 ב-Turnstile. בקש token חדש אחרי שגיאת אימות בטופס, אחרת הניסיון השני של המשתמש נכשל.</p>
<p><strong>החלט מה קורה כשהספק למטה.</strong> בקוד הזה הבקשה לספק נעצרת אחרי 3 שניות עם שגיאה, ומישהו צריך לבחור מה קורה אז. ניוזלטר: תן לעבור והקשח את ה-rate limit. איפוס סיסמה: חסום, עם הודעה ברורה.</p>
<p><strong>ב-CI השתמש במפתחות הבדיקה הרשמיים.</strong> ל-Turnstile יש מפתחות שתמיד עוברים, תמיד נכשלים, או מחזירים token שפג תוקפו.</p>
<p>עכשיו bot בלי token נדחה. אבל bot שהבעלים שלו מוכן לשלם הוא כבר סיפור אחר.</p>`),
    sec("What it can't do, and who it hurts", "מה הוא לא יכול, ובמי הוא פוגע",
      `<p>There are services where people, or AI models, solve challenges for money. So the honest question is: <em>does my CAPTCHA cost the attacker more than the account is worth?</em> For comment spam, yes. For tickets that resell at a high profit, no.</p>
<p>Your own visitors pay a price too. The W3C calls the classic text version "largely inaccessible and insecure". Picture puzzles exclude blind people, audio ones are hard for others, and puzzles in general are a barrier for people with cognitive disabilities. Prefer checks without a puzzle, and always offer another way, such as a code by email.</p>
<p>There's also <strong>privacy</strong>: the script sends visitor data to a third party. Mention it in your privacy policy, and load it only on pages that need it.</p>
<p>For these reasons, try the quieter tools first:</p>
<ol><li>Rate limits per account, per IP and per target (<a href="#/lesson/pr-rate-limiters">rate limiters</a>).</li><li>A hidden field that people don't see and simple bots fill in (a honeypot).</li><li>Confirming the email address or phone before the account can do anything.</li><li>For logins: passkeys and MFA. They stop password guessing. A CAPTCHA only slows it down.</li></ol>
<p>For the 5,000 accounts from last night, the third item already makes most of them worthless, and a CAPTCHA with a server check makes the next ones cost money. Your colleague was right about the box: what counts is the signals behind it and the server that checks the token. To deal with bots on the whole site, continue to <a href="#/lesson/sec-bot-management">bot management</a>.</p>`,
      `<p>קיימים שירותים שבהם אנשים, או מודלים של AI, פותרים את האתגרים בתשלום. לכן השאלה הכנה היא: <em>האם ה-CAPTCHA שלי עולה לתוקף יותר ממה שהחשבון שווה?</em> בתגובות ספאם, כן. בכרטיסים להופעה שנמכרים שוב ברווח גדול, לא.</p>
<p>גם המבקרים שלך משלמים מחיר. ה-W3C כותב שהגרסה הקלאסית עם הטקסט "ברובה לא נגישה ולא מאובטחת". חידות תמונה חוסמות עיוורים, חידות שמע קשות לאחרים, וחידות בכלל הן מחסום לאנשים עם מוגבלות קוגניטיבית. העדף בדיקות בלי חידה, ותמיד הצע דרך נוספת, למשל קוד במייל.</p>
<p>יש גם עניין של <strong>פרטיות</strong>: ה-script שולח נתונים על המבקר לצד שלישי. ציין את זה במדיניות הפרטיות, וטען אותו רק בדפים שצריכים.</p>
<p>בגלל כל אלה, נסה קודם את הכלים השקטים יותר:</p>
<ol><li>הגבלת קצב לפי חשבון, לפי IP ולפי יעד (<a href="#/lesson/pr-rate-limiters">rate limiters</a>).</li><li>שדה מוסתר שאנשים לא רואים ו-bots פשוטים ממלאים (honeypot).</li><li>אימות של כתובת המייל או הטלפון לפני שהחשבון יכול לעשות משהו.</li><li>בכניסה למערכת: passkeys ו-MFA. הם עוצרים ניחוש סיסמאות. CAPTCHA רק מאט אותו.</li></ol>
<p>ומה עם 5,000 החשבונות מהלילה? הסעיף השלישי כבר הופך את רובם לחסרי ערך, ו-CAPTCHA עם בדיקה בשרת מייקר את הבאים. העמית צדק לגבי התיבה: מה שקובע הוא הסימנים שמאחוריה, והשרת שבודק את ה-token. כדי לטפל ב-bots בכל האתר, המשך לשיעור על <a href="#/lesson/sec-bot-management">ניהול bots</a>.</p>`)
  ],
  handsOn: [
    { cmd: "curl -s -X POST https://challenges.cloudflare.com/turnstile/v0/siteverify -d 'secret=1x0000000000000000000000000000000AA' -d 'response=XXXX.DUMMY.TOKEN.XXXX'", what: b("The official test key that always passes. Look at success, hostname and challenge_ts.", "מפתח הבדיקה הרשמי שתמיד עובר. הסתכל על success, hostname ו-challenge_ts.") },
    { cmd: "curl -s -X POST https://challenges.cloudflare.com/turnstile/v0/siteverify -d 'secret=3x0000000000000000000000000000000AA' -d 'response=XXXX.DUMMY.TOKEN.XXXX'", what: b("Returns timeout-or-duplicate: test how your form handles it.", "מחזיר timeout-or-duplicate: בדוק איך הטופס שלך מתמודד.") },
    { cmd: "curl -i -X POST https://staging.example.com/signup -d 'email=a@example.com'", what: b("Against your own staging, without a token. If it creates an account, the CAPTCHA is decoration.", "מול ה-staging שלך, בלי token. אם נוצר חשבון, ה-CAPTCHA הוא קישוט.") }
  ],
  mnemonic: b("The box is theatre, the signals are the test, the server is the judge.", "התיבה היא הצגה, הסימנים הם המבחן, והשרת הוא השופט."),
  pitfalls: [
    b("<strong>Checking only in the browser.</strong> Disabling the button until the box is green stops people, not bots.", "<strong>בדיקה רק בדפדפן.</strong> כפתור שנפתח רק כשהתיבה ירוקה עוצר אנשים, לא bots."),
    b("<strong>Secret key in the frontend.</strong> The site key is public. The secret belongs only on the server.", "<strong>secret key ב-frontend.</strong> ה-site key ציבורי. ה-secret שייך רק לשרת."),
    b("<strong>Protecting the web form and forgetting the mobile API.</strong> Attackers use the door without the lock.", "<strong>להגן על הטופס באתר ולשכוח את ה-API של המובייל.</strong> תוקפים נכנסים בדלת שאין עליה מנעול."),
    b("<strong>Content Security Policy blocks the widget.</strong> Allow the provider's script and frame addresses, and test it before release.", "<strong>ה-Content Security Policy חוסם את ה-widget.</strong> אשר את הכתובות של ה-script וה-frame של הספק, ובדוק לפני השחרור.")
  ],
  interview: [
    { q: b("How does clicking one checkbox prove that you're human?", "איך לחיצה על תיבה אחת מוכיחה שאתה אדם?"), a: b("It doesn't prove it. The click is one event among many signals: network reputation, whether the browser is what it says, signs of automation, timing, and sometimes a small computation. The provider estimates risk, and shows a puzzle only when it's unsure. The result is a signed token that my server exchanges for a verdict. It's a probability and a cost for the attacker, not an identity.", "היא לא מוכיחה. הלחיצה היא אירוע אחד מתוך הרבה סימנים: מוניטין של הרשת, האם הדפדפן הוא מה שהוא טוען, סימני אוטומציה, תזמון, ולפעמים חישוב קטן. הספק מעריך סיכון ומציג חידה רק כשהוא לא בטוח. התוצאה היא token חתום שהשרת שלי מחליף בפסק דין. זו הסתברות ומחיר לתוקף, לא זהות.") },
    { q: b("Signups by bots continue after you added a CAPTCHA. What do you check?", "הרשמות של bots ממשיכות אחרי שהוספת CAPTCHA. מה בודקים?"), a: b("First whether the server really rejects a request without a token, with a used one, and with one from another action. Then whether there's another entrance, such as an old API version or the mobile endpoint. If all of that is right, they're paying to solve it. Then I make the account less valuable: verified email before any benefit, limits per device and network, and a delay on the thing they're after.", "קודם אם השרת באמת דוחה בקשה בלי token, עם token משומש ועם token של action אחר. אחר כך אם יש כניסה נוספת, כמו גרסת API ישנה או endpoint של המובייל. אם הכול תקין, הם משלמים על פתרון. אז מורידים את הערך של החשבון: מייל מאומת לפני כל הטבה, הגבלות לפי מכשיר ורשת, ועיכוב על הדבר שהם רוצים.") }
  ],
  quiz: [
    { q: b("Where must the CAPTCHA token be verified?", "איפה חייבים לאמת את ה-token של ה-CAPTCHA?"), options: [b("In the browser, before enabling the button", "בדפדפן, לפני שפותחים את הכפתור"), b("On your server, with the secret key", "בשרת שלך, עם ה-secret key"), b("In the DNS", "ב-DNS"), b("Nowhere, the widget blocks bots", "בשום מקום, ה-widget חוסם bots")], answer: 1, explain: b("A bot can skip the page and call your endpoint directly.", "bot יכול לדלג על הדף ולקרוא ישירות ל-endpoint.") },
    { q: b("reCAPTCHA v3 returns 0.3 for a login. What's the best reaction?", "reCAPTCHA v3 מחזיר 0.3 בכניסה למערכת. מה התגובה הטובה ביותר?"), options: [b("Ban the IP forever", "חסימת ה-IP לתמיד"), b("Ask for a second factor", "לבקש גורם אימות נוסף"), b("Ignore it", "להתעלם"), b("Delete the account", "למחוק את החשבון")], answer: 1, explain: b("A score is a hint. An extra step lets a real user continue.", "ציון הוא רמז. צעד נוסף מאפשר למשתמש אמיתי להמשיך.") },
    { q: b("A user fixes a typo in the form, sends again and gets a CAPTCHA error. Why?", "משתמש מתקן טעות בטופס, שולח שוב ומקבל שגיאת CAPTCHA. למה?"), options: [b("The token was already used", "ה-token כבר נוצל"), b("The user became a bot", "המשתמש הפך ל-bot"), b("The secret changed", "ה-secret השתנה"), b("The cookie is too large", "ה-cookie גדול מדי")], answer: 0, explain: b("Tokens are single-use. Reset the widget after every failed submit.", "כל token הוא חד-פעמי. אפס את ה-widget אחרי כל שליחה שנכשלה.") }
  ],
  related: ["sec-bot-management", "pr-rate-limiters", "net-ddos-edge", "sec-identity-attacks"]
});
V("sec-captcha-not-a-robot", {
  kind: "scene", h: 320,
  t: b("From the checkbox to the decision", "מהתיבה ועד ההחלטה"),
  nodes: { u: [95, 70, b("Visitor", "מבקר")], w: [330, 70, "Widget", b("in the page", "בתוך הדף"), { w: 140 }], p: [600, 70, b("Provider", "הספק"), b("risk: ?", "סיכון: ?"), { w: 150 }], s: [330, 250, b("Your server", "השרת שלך"), "/signup", { w: 150 }], x: [95, 250, "Bot", b("no browser", "בלי דפדפן")] },
  links: [["u", "w"], ["w", "p"], ["w", "s"], ["s", "p"], ["x", "s"]],
  steps: [
    { go: "u>w", say: b("The page loads the widget. It starts looking at the browser before anyone clicks.", "הדף טוען את ה-widget. הוא מתחיל לבדוק את הדפדפן עוד לפני שמישהו לוחץ.") },
    { go: "w>p", say: b("The signals go to the provider, which estimates the risk. Only a doubtful visitor gets a puzzle.", "הסימנים נשלחים לספק, והוא מעריך את הסיכון. רק מבקר מפוקפק מקבל חידה."), set: { p: b("risk: low", "סיכון: נמוך") } },
    { go: "p>w", say: b("The page gets a token. It's a claim ticket, not a decision.", "הדף מקבל token. זו קבלה, לא החלטה."), pkt: "cf-turnstile-response=0.Ab3x..." },
    { go: ["w>s", "s>p"], say: b("The form arrives with the token, and your server asks the provider if it's real.", "הטופס מגיע עם ה-token, והשרת שלך שואל את הספק אם הוא אמיתי."), pkt: "POST /siteverify  secret + token" },
    { go: "p>s", say: b("Valid, for this site and this action. Now the account is created, and the token can't be used again.", "תקף, לאתר הזה ולפעולה הזאת. עכשיו החשבון נוצר, ואי אפשר להשתמש ב-token שוב."), pkt: "{ \"success\": true, \"action\": \"signup\" }" },
    { go: "x>s", drop: true, say: b("A bot skips the page and calls the endpoint. There's no token, so it's refused. Without the server check it would get in.", "bot מדלג על הדף וקורא ישירות ל-endpoint. אין token, אז הוא נדחה. בלי הבדיקה בשרת הוא היה נכנס."), pkt: "403" }
  ]
});

// ------------------------------------------------------------------ 2. bot management
const BM_ROBOTS = pre(`
# robots.txt: search may read everything, training crawlers may not
User-agent: GPTBot
User-agent: ClaudeBot
Disallow: /

User-agent: *
Disallow: /cart
Disallow: /search
Sitemap: https://shop.example.com/sitemap.xml
`);
const BM_DNS = pre(`
$ host 66.249.66.1
1.66.249.66.in-addr.arpa domain name pointer crawl-66-249-66-1.googlebot.com.
$ host crawl-66-249-66-1.googlebot.com
crawl-66-249-66-1.googlebot.com has address 66.249.66.1      # same address: genuine
`);
const BM_SIG = pre(`
GET /products HTTP/1.1
Host: shop.example.com
Signature-Agent: "https://agent.example"
Signature-Input: sig1=("@authority" "signature-agent");created=...;expires=...;keyid="...";tag="web-bot-auth"
Signature: sig1=:jdq0SqOwHdyHr9+r5jw3iYZH6aNGKijYp/EstF4RQTQ...:
`);
INFRA.lessons.push({
  id: "sec-bot-management", track: "security", order: 18, icon: "🕷️", level: 2, minutes: 15,
  title: b("Bot Management: Scrapers, Credential Stuffing, AI Crawlers and Agents", "ניהול bots: scrapers, credential stuffing, crawlers של AI וסוכנים"),
  tldr: b("The question is no longer \"human or bot\" but \"wanted or unwanted\". Let verified crawlers in, give AI crawlers a clear policy, and slow down abuse in layers: cheap checks at the edge first, identity and limits in the app last. robots.txt is a request, not a lock. Signatures are becoming the way for good bots to prove who they are.",
          "השאלה היא כבר לא \"אדם או bot\" אלא \"רצוי או לא רצוי\". תן לסורקים מאומתים להיכנס, קבע מדיניות ברורה ל-crawlers של AI, והאט ניצול לרעה בשכבות: קודם בדיקות זולות ב-edge, ובסוף זהות והגבלות באפליקציה. robots.txt הוא בקשה, לא מנעול. חתימות הופכות לדרך שבה bots טובים מוכיחים מי הם."),
  intro: b(`<p>Monday morning, two complaints about your shop. Marketing says that you disappeared from Google. Support says that customers' accounts are being stolen. On Friday somebody had turned on a rule called "block all bots".</p>
<p>It stopped the bots you wanted, and the attackers simply came as ordinary browsers. By the end of this lesson you'll know how to tell wanted from unwanted visitors, how to check that a bot is who it says it is, and in which layer to stop the rest.</p>`,
           `<p>יום שני בבוקר, ושתי תלונות על החנות שלך. השיווק אומר שנעלמתם מ-Google. התמיכה אומרת שחשבונות של לקוחות נגנבים. ביום שישי מישהו הפעיל חוק בשם "לחסום את כל ה-bots".</p>
<p>החוק עצר את ה-bots שרצית, והתוקפים פשוט הגיעו בתור דפדפנים רגילים. בסוף השיעור תדע להבדיל בין מבקר רצוי למבקר לא רצוי, לבדוק ש-bot הוא באמת מי שהוא אומר, ולהחליט באיזו שכבה עוצרים את השאר.</p>`),
  analogy: b("A shop's back door. The baker, the cleaner and the mail carrier come every day without being customers, and you want them. Someone in a courier's jacket isn't automatically a courier: call the company and ask. A sign saying \"staff only\" works on polite people. And one guest who tries 4,000 keys in the lock isn't a guest, even if each try is quiet.",
             "הדלת האחורית של חנות. האופה, איש הניקיון והדוור באים כל יום בלי להיות לקוחות, ואתה רוצה אותם. מי שלובש מעיל של שליח הוא לא בהכרח שליח: מתקשרים לחברה ושואלים. שלט \"לעובדים בלבד\" עובד על אנשים מנומסים. ואורח שמנסה 4,000 מפתחות במנעול הוא לא אורח, גם אם כל ניסיון שקט."),
  sections: [
    sec("Who's knocking", "מי דופק בדלת",
      `<p>"Human or bot" is the wrong question, because many bots are good for you. Ask what each visitor wants. Here are the common ones, starting with the most welcome:</p>
<table><tr><th>Visitor</th><th>Example</th><th>Policy</th></tr><tr><td>Search crawler</td><td>Googlebot, Bingbot</td><td>Allow after checking it's genuine</td></tr><tr><td>AI training crawler</td><td>GPTBot, ClaudeBot</td><td>A business decision</td></tr><tr><td>AI search crawler</td><td>OAI-SearchBot, Claude-SearchBot</td><td>Usually allow: it's how people find you</td></tr><tr><td>Agent or fetch for one user</td><td>ChatGPT-User, Claude-User</td><td>Like a browser with a person behind it, with limits</td></tr><tr><td>Your own and partners</td><td>Uptime checks, integrations</td><td>Give them a key or a signature, not an IP exception</td></tr><tr><td>Scraper</td><td>Copies prices every minute</td><td>Slow down, or offer an API</td></tr><tr><td>Attack</td><td>Credential stuffing, card testing, ticket hoarding</td><td>Stop</td></tr></table>
<p>AI has three rows on purpose: training, search and acting for one customer are different visits, even when one company sends them all.</p>
<p>The last row is where the accounts were stolen. <strong>Credential stuffing</strong> is trying email and password pairs leaked from other sites. It works because people reuse passwords, and it comes from thousands of addresses, with a few tries from each. That's why limiting by IP alone doesn't see it.</p>
<p>So you need several checks.</p>`,
      `<p>"אדם או bot" היא השאלה הלא נכונה, כי הרבה bots מועילים לך. שאל מה כל מבקר רוצה. אלה הנפוצים, מהרצוי ביותר עד הפחות רצוי:</p>
<table><tr><th>מבקר</th><th>דוגמה</th><th>מדיניות</th></tr><tr><td>crawler של מנוע חיפוש</td><td>Googlebot, Bingbot</td><td>לאשר אחרי בדיקה שהוא אמיתי</td></tr><tr><td>crawler לאימון AI</td><td>GPTBot, ClaudeBot</td><td>החלטה עסקית</td></tr><tr><td>crawler לחיפוש AI</td><td>OAI-SearchBot, Claude-SearchBot</td><td>בדרך כלל לאשר: ככה מוצאים אותך</td></tr><tr><td>סוכן או קריאה בשביל משתמש אחד</td><td>ChatGPT-User, Claude-User</td><td>כמו דפדפן שיש מאחוריו אדם, עם הגבלות</td></tr><tr><td>שלך ושל שותפים</td><td>בדיקות זמינות, אינטגרציות</td><td>לתת מפתח או חתימה, לא חריג לפי IP</td></tr><tr><td>scraper</td><td>מעתיק מחירים כל דקה</td><td>להאט, או להציע API</td></tr><tr><td>תקיפה</td><td>credential stuffing, בדיקת כרטיסי אשראי גנובים, חטיפת כרטיסים להופעות</td><td>לעצור</td></tr></table>
<p>השורות של ה-AI נפרדות בכוונה. אימון, חיפוש וסוכן שפועל בשביל לקוח אחד הם שלושה מבקרים שונים, גם כשאותה חברה שולחת את כולם.</p>
<p>בשורה האחרונה נגנבו החשבונות. <strong>credential stuffing</strong> הוא ניסיון של זוגות מייל וסיסמה שדלפו מאתרים אחרים. זה עובד כי אנשים חוזרים על סיסמאות, וזה מגיע מאלפי כתובות, עם כמה ניסיונות מכל אחת. לכן הגבלה לפי IP בלבד לא רואה את זה.</p>
<p>אם בדיקה אחת לא רואה את זה, צריך כמה.</p>`),
    sec("Layers, from cheap to expensive", "שכבות, מהזול ליקר",
      `<p>Put the cheap checks first, so that the expensive ones see little traffic:</p>
<ol><li><strong>Edge reputation and rules.</strong> Known bad addresses, impossible headers, methods you don't use.</li><li><strong>Fingerprints.</strong> The TLS handshake has a shape (JA3, JA4). A client that says "Chrome" with the handshake of a script library is lying.</li><li><strong>Score.</strong> Cloudflare gives 1 (automated) to 99 (human), and groups 2-29 as likely automated. AWS WAF Bot Control has a common level for bots that identify themselves and a targeted level for those that hide.</li><li><strong>Challenge.</strong> Silent JavaScript check first, a puzzle last (<a href="#/lesson/sec-captcha-not-a-robot">how CAPTCHAs work</a>).</li><li><strong>Application.</strong> Only here do you know the account, the order and the history. Limit failed logins per <em>account</em> as well as per network, check new passwords against leaked ones, and require MFA for a new device.</li></ol>
<p>The rule from Friday went live without a trial. Start every rule in count mode. Look at who it would have blocked for a week, then enforce it.</p>
<blockquote>⚠️ Production tip: never challenge paths called by machines: webhooks, <code>/healthz</code>, mobile APIs, RSS. A payment provider can't solve a puzzle, and you'll learn about it from missing orders.</blockquote>
<p>That stops the unwanted. How do you let the wanted through, and not everyone who uses their name?</p>`,
      `<p>שמים את הבדיקות הזולות קודם, כדי שהיקרות יראו מעט תעבורה. כל שכבה תופסת את מה שהקודמת לא יכלה:</p>
<ol><li><strong>מוניטין וחוקים ב-edge.</strong> כתובות רעות מוכרות, headers בלתי אפשריים, methods שאתה לא משתמש בהם.</li><li><strong>טביעות אצבע.</strong> ל-TLS handshake יש צורה (JA3, JA4). client שאומר "Chrome" עם handshake של ספריית scripts משקר.</li><li><strong>ציון.</strong> Cloudflare נותן מ-1 (אוטומטי) עד 99 (אדם), ומסווג ציון של 2 עד 29 בתור "כנראה אוטומטי". ל-AWS WAF Bot Control יש רמה בשם common ל-bots שמזדהים ורמה בשם targeted לאלה שמסתתרים.</li><li><strong>אתגר.</strong> קודם בדיקת JavaScript שקטה, וחידה רק בסוף (<a href="#/lesson/sec-captcha-not-a-robot">איך CAPTCHA עובד</a>).</li><li><strong>אפליקציה.</strong> רק כאן יודעים מה החשבון, ההזמנה וההיסטוריה. הגבל כניסות כושלות גם לפי <em>חשבון</em> וגם לפי רשת, השווה סיסמאות חדשות לרשימות שדלפו, ודרוש MFA ממכשיר חדש.</li></ol>
<p>החוק של יום שישי עלה בלי תקופת ניסיון. התחל כל חוק במצב ספירה. בדוק במשך שבוע את מי הוא היה חוסם, ורק אז הפעל אותו.</p>
<blockquote>⚠️ טיפ לפרודקשן: אף פעם אל תשים אתגר על נתיבים שמכונות קוראות להם: webhooks, <code>/healthz</code>, APIs של מובייל, RSS. ספק תשלומים לא יכול לפתור חידה, ואתה תגלה את זה מהזמנות שחסרות.</blockquote>
<p>השכבות האלה עוצרות את הלא רצויים. איך נותנים לרצויים לעבור, בלי לפתוח את הדלת לכל מי שמשתמש בשם שלהם?</p>`),
    sec("Is it really Googlebot?", "האם זה באמת Googlebot?",
      `<p>A User-Agent is just text that anyone can send. Check the address, in both directions: from the address to a name, and from the name back to an address.</p>
${BM_DNS}
<p>Both steps matter. Whoever owns an address range controls its reverse name, so only the forward lookup proves it. Google also publishes JSON lists of its ranges, which is easier to automate.</p>
<p><strong>The newer way: signatures.</strong> Addresses change and agents run in shared clouds, so the bot signs each request with a private key (HTTP Message Signatures, RFC 9421). A signed request carries three more headers:</p>
${BM_SIG}
<p><code>Signature-Agent</code> says whose bot it is, <code>Signature-Input</code> lists what was signed and until when, and <code>Signature</code> is the signature. The site fetches the public key from <code>/.well-known/http-message-signatures-directory</code> at the address in <code>Signature-Agent</code>, and checks the signature with it.</p>
<p>This is called <strong>Web Bot Auth</strong>. An IETF working group is standardising it, and some providers already support it based on drafts, so small details of the format still change. A valid signature tells you <em>who</em>, not whether they're nice.</p>
<p><strong>For people</strong> there's a matching idea: Privacy Pass, known on Apple devices as Private Access Tokens. One party confirms that the device is genuine, another issues an anonymous token, and the site accepts it instead of a puzzle, without learning who you are.</p>
<p>Now you know who is asking. For AI crawlers, also decide what you want.</p>`,
      `<p>User-Agent הוא רק טקסט שכל אחד יכול לשלוח. בדוק את הכתובת, בשני הכיוונים: מהכתובת אל שם, ומהשם בחזרה אל כתובת.</p>
${BM_DNS}
<p>שני הצעדים חשובים. מי שמחזיק טווח כתובות שולט ב-reverse name שלו, ולכן רק החיפוש הישיר מוכיח. Google גם מפרסמת רשימות JSON של הטווחים שלה, וזה קל יותר לאוטומציה.</p>
<p><strong>הדרך החדשה יותר: חתימות.</strong> כתובות משתנות וסוכנים רצים בעננים משותפים, אז ה-bot חותם על כל בקשה עם מפתח פרטי (HTTP Message Signatures, RFC 9421). לבקשה חתומה יש עוד שלושה headers:</p>
${BM_SIG}
<p>ה-header בשם <code>Signature-Agent</code> אומר של מי ה-bot, <code>Signature-Input</code> מפרט על מה חתמו ועד מתי, ו-<code>Signature</code> הוא החתימה עצמה. האתר מביא את המפתח הציבורי מ-<code>/.well-known/http-message-signatures-directory</code> בכתובת שב-<code>Signature-Agent</code>, ובודק איתו את החתימה.</p>
<p>קוראים לזה <strong>Web Bot Auth</strong>. קבוצת עבודה של ה-IETF עובדת על התקן, וחלק מהספקים כבר תומכים לפי טיוטות, ולכן פרטים קטנים בפורמט עוד משתנים. חתימה תקפה אומרת לך <em>מי</em>, לא אם הוא נחמד.</p>
<p><strong>לאנשים</strong> יש רעיון מקביל: Privacy Pass, שבמכשירי Apple נקרא Private Access Tokens. גורם אחד מאשר שהמכשיר אמיתי, גורם אחר מנפיק token אנונימי, והאתר מקבל אותו במקום חידה, בלי לדעת מי אתה.</p>
<p>עכשיו אתה יודע מי מבקש. עם crawlers של AI צריך גם להחליט מה אתה רוצה.</p>`),
    sec("AI crawlers: policy, then enforcement", "crawlers של AI: קודם מדיניות, אחר כך אכיפה",
      `<p>The policy goes in <code>robots.txt</code>. This one lets search engines read almost everything and asks two training crawlers to stay out:</p>
${BM_ROBOTS}
<p>Note the word "asks". The standard itself (RFC 9309) says these rules "are not a form of access authorization". Good crawlers respect them. Others don't, and even a good company may treat a fetch that a user asked for differently: OpenAI writes that robots.txt may not apply to <code>ChatGPT-User</code>. So match the tool to what you want:</p>
<table><tr><th>You want</th><th>Do</th></tr><tr><td>Be found in AI answers, but not used for training</td><td>Block the training crawlers by name, allow the search ones</td></tr><tr><td>Enforce it</td><td>WAF rule on verified bot identity, not on User-Agent alone</td></tr><tr><td>Lower the load</td><td>Cache for crawlers, a sitemap with dates, 429 with <code>Retry-After</code></td></tr><tr><td>Keep it private</td><td>Login. Nothing else is privacy</td></tr></table>
<p>Names change often, so check the operators' pages a few times a year. Measure first: in many sites a few crawlers on uncached search and filter pages create most of the database load.</p>
<p>Back to Monday morning. Turn off "block all bots", let verified crawlers in, and move the fight for the accounts to the login page, with limits per account and MFA. The rule to remember: decide who's wanted, verify the name, limit the rest. The next step is to choose how to count, in the lesson on <a href="#/lesson/pr-rate-limiters">rate limiters</a>.</p>`,
      `<p>את המדיניות כותבים ב-<code>robots.txt</code>. הקובץ הזה נותן למנועי חיפוש לקרוא כמעט הכול, ומבקש משני crawlers של אימון להישאר בחוץ:</p>
${BM_ROBOTS}
<p>שים לב למילה "מבקש". התקן עצמו (RFC 9309) אומר שהכללים האלה "אינם צורה של הרשאת גישה". crawlers טובים מכבדים אותם. אחרים לא, וגם חברה טובה יכולה להתייחס אחרת לקריאה שמשתמש ביקש: OpenAI כותבת ש-robots.txt אולי לא יחול על <code>ChatGPT-User</code>. לכן התאם את הכלי למה שאתה רוצה:</p>
<table><tr><th>מה אתה רוצה</th><th>מה עושים</th></tr><tr><td>להופיע בתשובות של AI, אבל לא לשמש לאימון</td><td>לחסום בשם את ה-crawlers של האימון, ולאשר את אלה של החיפוש</td></tr><tr><td>לאכוף את זה</td><td>חוק WAF לפי זהות מאומתת של ה-bot, לא רק לפי User-Agent</td></tr><tr><td>להוריד עומס</td><td>cache ל-crawlers, sitemap עם תאריכים, ו-429 עם <code>Retry-After</code></td></tr><tr><td>לשמור על פרטיות</td><td>login. שום דבר אחר הוא לא פרטיות</td></tr></table>
<p>השמות משתנים לעיתים קרובות, אז בדוק את הדפים של המפעילים כמה פעמים בשנה. קודם מדוד: בהרבה אתרים כמה crawlers על דפי חיפוש וסינון בלי cache יוצרים את רוב העומס על ה-database.</p>
<p>ונחזור ליום שני בבוקר. מכבים את "לחסום את כל ה-bots", נותנים ל-crawlers מאומתים להיכנס, ומעבירים את המאבק על החשבונות לדף הכניסה, עם הגבלות לפי חשבון ו-MFA. הכלל לזכור: החלט מי רצוי, אמת את השם, והגבל את השאר. הצעד הבא הוא לבחור איך סופרים, בשיעור על <a href="#/lesson/pr-rate-limiters">rate limiters</a>.</p>`)
  ],
  handsOn: [
    { cmd: "awk -F'\"' '{print $6}' access.log | sort | uniq -c | sort -rn | head -20", what: b("Top user agents in a standard nginx or Apache log. Often a surprise.", "ה-user agents המובילים בלוג רגיל של nginx או Apache. הרבה פעמים מפתיע.") },
    { cmd: "awk '$9==401 {print $1}' access.log | sort | uniq -c | sort -rn | awk '{print $1}' | sort -n | uniq -c", what: b("How many addresses failed login how many times. Many addresses with 1-3 failures each is the shape of credential stuffing.", "כמה כתובות נכשלו בכניסה וכמה פעמים. הרבה כתובות עם 1-3 כישלונות כל אחת היא הצורה של credential stuffing.") },
    { cmd: "curl -s https://shop.example.com/robots.txt", what: b("What you're asking crawlers to do today.", "מה אתה מבקש היום מה-crawlers.") }
  ],
  mnemonic: b("Wanted or not, verify the name, limit the rest.", "רצוי או לא, אמת את השם, הגבל את השאר."),
  pitfalls: [
    b("<strong>Blocking \"all bots\".</strong> You disappear from search, link previews and uptime checks on the same day.", "<strong>לחסום \"את כל ה-bots\".</strong> אתה נעלם מהחיפוש, מתצוגות מקדימות של קישורים ומבדיקות זמינות באותו יום."),
    b("<strong>Allowing by User-Agent.</strong> The first thing every scraper does is to call itself Googlebot.", "<strong>לאשר לפי User-Agent.</strong> הדבר הראשון שכל scraper עושה הוא לקרוא לעצמו Googlebot."),
    b("<strong>Listing secret paths in robots.txt.</strong> It's a public file. You've just published the map.", "<strong>לרשום נתיבים סודיים ב-robots.txt.</strong> זה קובץ ציבורי. הרגע פרסמת את המפה."),
    b("<strong>Limiting by IP only.</strong> One mobile carrier address can hide thousands of customers, and one attacker can have thousands of addresses.", "<strong>הגבלה רק לפי IP.</strong> כתובת אחת של חברת סלולר יכולה להסתיר אלפי לקוחות, ולתוקף אחד יכולות להיות אלפי כתובות.")
  ],
  interview: [
    { q: b("Login failures went up 20 times, from 8,000 addresses. What do you do?", "כישלונות הכניסה עלו פי 20, מ-8,000 כתובות. מה עושים?"), a: b("This is credential stuffing until proven otherwise. First protect accounts: find successful logins from the same pattern, end their sessions and force a reset. Then slow the attack: challenge on the login path for suspicious scores, limits per account and per network group, and block the shared fingerprint if there is one. I watch the success rate of real users, so the cure isn't worse. Long term: passkeys or MFA, and checking passwords against leaks.", "זה credential stuffing עד שיוכח אחרת. קודם מגנים על חשבונות: מוצאים כניסות מוצלחות מאותו דפוס, סוגרים את ה-sessions שלהן ומחייבים איפוס. אחר כך מאטים: אתגר בנתיב הכניסה לציונים חשודים, הגבלות לפי חשבון ולפי קבוצת רשתות, וחסימת טביעת האצבע המשותפת אם יש. עוקבים אחרי אחוז ההצלחה של משתמשים אמיתיים, כדי שהתרופה לא תהיה גרועה יותר. לטווח ארוך: passkeys או MFA, ובדיקת סיסמאות מול דליפות.") },
    { q: b("Product asks to \"block AI\". What do you answer?", "המוצר מבקש \"לחסום AI\". מה עונים?"), a: b("I split it into three: training crawlers, AI search crawlers, and agents that act for a customer. Blocking the third may block a purchase. Then I show the numbers, traffic and referrals for each, and propose a policy per group: robots.txt for the polite, WAF rules on verified identity for enforcement, and login for anything that's really private.", "מחלקים לשלושה: crawlers לאימון, crawlers של חיפוש AI, וסוכנים שפועלים בשביל לקוח. חסימה של השלישי יכולה לחסום רכישה. אחר כך מציגים מספרים, traffic והפניות לכל קבוצה, ומציעים מדיניות לכל אחת: robots.txt למנומסים, חוקי WAF לפי זהות מאומתת לאכיפה, ו-login לכל מה שבאמת פרטי.") }
  ],
  quiz: [
    { q: b("What does robots.txt enforce?", "מה robots.txt אוכף?"), options: [b("It blocks listed bots at the firewall", "חוסם ב-firewall את ה-bots הרשומים"), b("Nothing, it's a request", "כלום, זו בקשה"), b("It requires a login", "דורש login"), b("It hides the paths", "מסתיר את הנתיבים")], answer: 1, explain: b("RFC 9309: the rules aren't access authorization.", "לפי RFC 9309 הכללים אינם הרשאת גישה.") },
    { q: b("Why is reverse DNS alone not enough to verify Googlebot?", "למה reverse DNS לבדו לא מספיק כדי לאמת את Googlebot?"), options: [b("It's slow", "הוא איטי"), b("The owner of an address can set any reverse name", "בעל הכתובת יכול להגדיר כל reverse name"), b("Google doesn't have one", "ל-Google אין"), b("It works only for IPv6", "הוא עובד רק ב-IPv6")], answer: 1, explain: b("The forward lookup is controlled by the owner of googlebot.com.", "את החיפוש הישיר שולט מי שמחזיק ב-googlebot.com.") },
    { q: b("A new WAF bot rule is ready. What's the first step in production?", "חוק WAF חדש נגד bots מוכן. מה הצעד הראשון בייצור?"), options: [b("Block", "חסימה"), b("Count, and review who matched", "ספירה, ובדיקה של מי שהתאים"), b("CAPTCHA for everybody", "CAPTCHA לכולם"), b("Delete the old rules", "מחיקת החוקים הישנים")], answer: 1, explain: b("Count mode shows false positives before customers do.", "מצב ספירה מראה טעויות לפני שהלקוחות מראים אותן.") }
  ],
  related: ["sec-captcha-not-a-robot", "net-ddos-edge", "pr-rate-limiters", "cloudflare-front-door", "sec-identity-attacks"]
});
V("sec-bot-management", {
  kind: "scene", h: 330,
  t: b("Four visitors, one set of layers", "ארבעה מבקרים, אותן שכבות"),
  nodes: { h: [85, 45, b("Customer", "לקוח")], g: [85, 125, "Googlebot", b("verified", "מאומת")], s: [85, 205, "Scraper", "\"Googlebot\""], c: [85, 285, "Stuffing", b("8,000 IPs", "8,000 IPs")], e: [290, 165, "Edge", b("IP, TLS", "IP, TLS")], k: [465, 165, "Challenge", b("only if unsure", "רק בספק")], a: [635, 165, "App", b("limits, MFA", "הגבלות, MFA"), { w: 130 }] },
  links: [["h", "e"], ["g", "e"], ["s", "e"], ["c", "e"], ["e", "k"], ["k", "a"]],
  steps: [
    { go: "g>e>k>a", say: b("Googlebot's address resolves to googlebot.com and back, so it passes with no challenge.", "הכתובת של Googlebot מתורגמת ל-googlebot.com ובחזרה, אז הוא עובר בלי אתגר.") },
    { go: "s>e", drop: true, say: b("The scraper sends the same name, but its address isn't Google's. Stopped at the cheapest layer.", "ה-scraper שולח את אותו שם, אבל הכתובת שלו לא של Google. הוא נעצר בשכבה הזולה ביותר."), pkt: "User-Agent: Googlebot/2.1" },
    { go: "h>e>k>a", say: b("A customer with an ordinary browser passes everything and notices nothing.", "לקוח עם דפדפן רגיל עובר הכול ולא מרגיש כלום.") },
    { go: "c>e>k", drop: true, say: b("Credential stuffing looks normal per address. A real browser check stops most of it.", "credential stuffing נראה רגיל בכל כתובת בנפרד. בדיקת דפדפן אמיתית עוצרת את רובו.") },
    { go: "c>e>k>a", hot: ["a"], say: b("Some get through, because they pay to solve challenges. The app sees what the edge can't: many failures on many accounts, and a login from a new device. MFA stops it there.", "חלק עוברים, כי הם משלמים על פתרון אתגרים. האפליקציה רואה מה שה-edge לא יכול: הרבה כישלונות בהרבה חשבונות, וכניסה ממכשיר חדש. שם ה-MFA עוצר.") }
  ]
});
G("CAPTCHA", "sec-captcha-not-a-robot", "A test meant to tell people from automated software. Modern ones mostly score signals in the background and show a puzzle only when unsure.", "מבחן שנועד להבחין בין אנשים לתוכנה אוטומטית. המודרניים בעיקר נותנים ציון לסימנים ברקע, ומציגים חידה רק כשיש ספק.", ["reCAPTCHA", "hCaptcha", "Turnstile"]);
G("Credential stuffing", "sec-bot-management", "Trying email and password pairs leaked from other sites, usually from thousands of addresses.", "ניסיון של זוגות מייל וסיסמה שדלפו מאתרים אחרים, בדרך כלל מאלפי כתובות.");
G("Web Bot Auth", "sec-bot-management", "A bot signs its HTTP requests with a private key, so sites can verify who it is. Being standardised at the IETF.", "bot חותם על בקשות ה-HTTP שלו עם מפתח פרטי, כך שאתרים יכולים לאמת מי הוא. בתהליך תקינה ב-IETF.");
G("Private Access Token", "sec-bot-management", "An anonymous token that shows a request comes from a genuine device, so that a site can skip the CAPTCHA. Based on Privacy Pass.", "token אנונימי שמראה שהבקשה הגיעה ממכשיר אמיתי, כך שאתר יכול לוותר על CAPTCHA. מבוסס על Privacy Pass.", ["Privacy Pass"]);
G("robots.txt", "sec-bot-management", "A public file that asks crawlers to avoid some paths. It isn't access control.", "קובץ ציבורי שמבקש מ-crawlers להימנע מנתיבים מסוימים. הוא לא בקרת גישה.");
})();
