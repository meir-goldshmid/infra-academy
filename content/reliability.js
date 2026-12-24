window.INFRA = window.INFRA || { lessons: [], glossary: [], scenarios: [] };

/* =========================================================
   Track: reliability
   ========================================================= */

INFRA.lessons.push({
  id: "rel-sli-slo-sla",
  track: "reliability",
  order: 1,
  icon: "🎯",
  level: 1,
  minutes: 13,
  title: { en: "SLI vs SLO vs SLA", he: "SLI מול SLO מול SLA" },
  tldr: {
    en: "SLI is what you measure, SLO is the target you promise yourself, SLA is the contract you promise customers (with money attached) — and none of them should ever be 100%.",
    he: "SLI זה מה שמודדים, SLO זה היעד שאתה מבטיח לעצמך, SLA זה החוזה מול הלקוח (עם כסף על השולחן) — ואף אחד מהם לא אמור להיות 100%."
  },
  intro: {
    en: `<p>A salesperson comes back from a meeting with good news: "I promised them 100% uptime. That's what we have anyway, right?" You look at last month's numbers. The service failed about 0.07% of its requests, and nobody complained. So what do you say?</p>
<p>"No" is the correct answer, but it isn't enough. You need to say how reliable the service is today, how reliable you want it to be, and what you're ready to pay for when you miss.</p>
<p>Those are three different numbers, and they have three names that people constantly mix up. After this lesson you'll be able to tell them apart, choose a measurement that reflects what users feel, translate "nines" into minutes, and explain in one minute why nobody should promise 100%.</p>`,
    he: `<p>איש מכירות חוזר מפגישה עם חדשות טובות: "הבטחתי להם 100% uptime. ממילא זה מה שיש לנו, לא?" אתה מסתכל על המספרים של החודש שעבר. השירות הכשיל בערך 0.07% מהבקשות, ואף אחד לא התלונן. אז מה עונים לו?</p>
<p>"לא" זו התשובה הנכונה, אבל היא לא מספיקה. צריך להגיד כמה השירות אמין היום, כמה אמין אתה רוצה שהוא יהיה, ועל מה אתה מוכן לשלם כשמפספסים.</p>
<p>אלה שלושה מספרים שונים, ויש להם שלושה שמות שאנשים מבלבלים ביניהם כל הזמן. אחרי השיעור הזה תדע להבדיל ביניהם, לבחור מדידה שמשקפת את מה שהמשתמשים מרגישים, לתרגם nines לדקות, ולהסביר בדקה אחת למה אף אחד לא צריך להבטיח 100%.</p>`
  },
  analogy: {
    en: "A pizza place. The SLI is the stopwatch: 'what % of pizzas arrived within 30 minutes?'. The SLO is the kitchen's internal goal: '95% within 30 minutes'. The SLA is the flyer on your fridge: 'late by more than 45 minutes — the pizza is free'. Notice the kitchen aims stricter than the flyer, so they never actually hand out free pizza.",
    he: "פיצרייה. ה-SLI הוא הסטופר: 'כמה אחוז מהפיצות הגיעו תוך 30 דקות?'. ה-SLO הוא היעד הפנימי של המטבח: '95% תוך 30 דקות'. ה-SLA הוא המגנט על המקרר: 'איחור של יותר מ-45 דקות — הפיצה עלינו'. שים לב שהמטבח מכוון יותר גבוה מהמגנט, כדי שבפועל אף פעם לא יצטרכו לחלק פיצות בחינם."
  },
  sections: [
    {
      h: { en: "Three abbreviations, three different questions", he: "שלושה קיצורים, שלוש שאלות שונות" },
      body: {
        en: `<p>Each of the three answers a different question, so let's take them in order: what is, what we aim for, and what we owe.</p>
<p><strong>SLI (Service Level Indicator)</strong> is a measurement. It's a number from your monitoring, such as "99.93% of HTTP requests in the last 30 days returned non-5xx". It is neither good nor bad. It's a fact.</p>
<p><strong>SLO (Service Level Objective)</strong> is a target for an SLI over a window of time: "99.9% of requests succeed, measured over a rolling 28 days". It's internal, and engineering owns it together with product. Breaking it means "stop and fix reliability", not "pay money".</p>
<p><strong>SLA (Service Level Agreement)</strong> is a legal contract with customers, and breaking it has consequences, usually service credits. Lawyers and sales write it, and ideally it's looser than your SLO.</p>
<p>Side by side, the last column shows the difference best:</p>
<table><tr><th></th><th>Who cares</th><th>Example</th><th>If missed</th></tr>
<tr><td>SLI</td><td>Dashboards</td><td>99.93% success</td><td>Nothing — it's just a fact</td></tr>
<tr><td>SLO</td><td>Eng + product</td><td>≥ 99.9% / 28d</td><td>Freeze features, fix reliability</td></tr>
<tr><td>SLA</td><td>Customers + legal</td><td>≥ 99.5% / month</td><td>Refund / credits</td></tr></table>
<p>Look at the numbers in the example column: 99.93 is above 99.9, and 99.9 is above 99.5. That order is on purpose. When reality slips, you first break your own target and get time to react, long before you owe anyone money.</p>
<p>Everything rests on the first number, though. If the SLI measures the wrong thing, the other two are decoration.</p>`,
        he: `<p>כל אחד מהשלושה עונה על שאלה אחרת, אז ניקח אותם לפי הסדר: מה יש, למה שואפים, ומה חייבים.</p>
<p><strong>SLI (Service Level Indicator)</strong> הוא מדידה. מספר שיוצא מהמוניטורינג, למשל "99.93% מבקשות ה-HTTP ב-30 הימים האחרונים לא החזירו 5xx". הוא לא טוב ולא רע. הוא עובדה.</p>
<p><strong>SLO (Service Level Objective)</strong> הוא יעד ל-SLI על פני חלון זמן: "99.9% מהבקשות מצליחות, על rolling window של 28 יום". הוא פנימי, ובבעלות ההנדסה והמוצר ביחד. אם שוברים אותו, המשמעות היא "עוצרים ומתקנים אמינות", לא "משלמים כסף".</p>
<p><strong>SLA (Service Level Agreement)</strong> הוא חוזה משפטי מול לקוחות, ולהפרה שלו יש השלכות, בדרך כלל service credits. כותבים אותו משפטנים ואנשי sales, ועדיף שיהיה רך יותר מה-SLO.</p>
<p>זה לצד זה, העמודה האחרונה מראה את ההבדל הכי טוב:</p>
<table><tr><th></th><th>למי אכפת</th><th>דוגמה</th><th>אם מפספסים</th></tr>
<tr><td>SLI</td><td>דשבורדים</td><td>99.93% הצלחה</td><td>כלום — זו סתם עובדה</td></tr>
<tr><td>SLO</td><td>הנדסה + מוצר</td><td>≥ 99.9% / 28 יום</td><td>מקפיאים פיצ'רים, מתקנים אמינות</td></tr>
<tr><td>SLA</td><td>לקוחות + legal</td><td>≥ 99.5% / חודש</td><td>החזר כספי / קרדיטים</td></tr></table>
<p>הסתכל על המספרים בעמודת הדוגמה: 99.93 גבוה מ-99.9, ו-99.9 גבוה מ-99.5. הסדר הזה מכוון. כשהמציאות מידרדרת, קודם נשבר היעד הפנימי ויש לך זמן להגיב, הרבה לפני שאתה חייב למישהו כסף.</p>
<p>אבל הכל נשען על המספר הראשון. אם ה-SLI מודד את הדבר הלא נכון, שני האחרים הם קישוט.</p>`
      }
    },
    {
      h: { en: "What should you measure?", he: "מה כדאי למדוד?" },
      body: {
        en: `<p>The best SLIs share one shape: <code>good events / valid events</code>. The result is a number between 0 and 100%. That makes SLIs easy to compare and to aggregate, and you can turn them directly into an error budget.</p>
<p>The same shape fits very different questions. Decide what "good" means for your users:</p>
<ul>
<li><strong>Availability:</strong> requests that didn't return 5xx / all requests.</li>
<li><strong>Latency:</strong> requests served in &lt; 300 ms / all requests. Note that it's a threshold, not an average.</li>
<li><strong>Freshness:</strong> reads that returned data updated in the last 1 minute / all reads.</li>
<li><strong>Correctness / durability:</strong> pipeline records processed correctly / all records.</li>
</ul>
<p><em>Where</em> you measure matters just as much. Get as close to the user as you can. The logs of the load balancer are better than the app's own metrics, because an app that crashed reports zero errors. Synthetic probes and real-user monitoring are closer still. And take out what isn't your fault, such as 4xx caused by bad input from the client.</p>
<blockquote>💡 Real world: "CPU &lt; 80%" is not an SLI. Users don't care about your CPU. They care whether the checkout page loaded. Pick SLIs that a user would complain about.</blockquote>
<p>Now you have a percentage. The next problem is that percentages near 100 all look the same.</p>`,
        he: `<p>ל-SLIs הכי טובים יש צורה אחת משותפת: <code>good events / valid events</code>. התוצאה היא מספר בין 0 ל-100%. ככה קל להשוות בין SLIs ולאגרגט אותם, ואפשר להמיר אותם ישר ל-error budget.</p>
<p>אותה צורה מתאימה לשאלות שונות מאוד. החלט מה זה "טוב" בשביל המשתמשים שלך:</p>
<ul>
<li><strong>Availability:</strong> בקשות שלא החזירו 5xx / כל הבקשות.</li>
<li><strong>Latency:</strong> בקשות שהוגשו תוך פחות מ-300ms / כל הבקשות. שים לב שזה סף, לא ממוצע.</li>
<li><strong>Freshness:</strong> קריאות שהחזירו דאטה שהתעדכן בדקה האחרונה / כל הקריאות.</li>
<li><strong>Correctness / durability:</strong> רשומות שעובדו נכון ב-pipeline / כל הרשומות.</li>
</ul>
<p>חשוב לא פחות <em>איפה</em> מודדים. תתקרב למשתמש ככל האפשר. הלוגים של ה-Load Balancer עדיפים על מטריקות של האפליקציה עצמה, כי אפליקציה שקרסה מדווחת על אפס שגיאות. Synthetic probes ו-real-user monitoring קרובים עוד יותר. ותוציא מהחישוב מה שלא באשמתך, כמו 4xx בגלל input גרוע של הלקוח.</p>
<blockquote>💡 מהשטח: "CPU מתחת ל-80%" זה לא SLI. למשתמשים לא אכפת מה-CPU שלך. אכפת להם אם עמוד ה-checkout נטען. תבחר SLIs שמשתמש היה מתלונן עליהם.</blockquote>
<p>עכשיו יש לך אחוז. הבעיה הבאה היא שכל האחוזים שקרובים ל-100 נראים אותו דבר.</p>`
      }
    },
    {
      h: { en: "What a \"nine\" costs in minutes", he: "כמה דקות עולה nine" },
      body: {
        en: `<p>99.9% and 99.99% sound almost equal. Translate them to time and the difference is hard to miss. Every extra nine cuts the allowed downtime by 10×, and it typically multiplies the cost and the engineering effort.</p>
<table><tr><th>Availability</th><th>Per year</th><th>Per month</th><th>Per week</th><th>Per day</th></tr>
<tr><td>99% ("two nines")</td><td>3.65 days</td><td>7.3 h</td><td>1.68 h</td><td>14.4 min</td></tr>
<tr><td>99.9%</td><td>8.77 h</td><td>43.8 min</td><td>10.1 min</td><td>1.44 min</td></tr>
<tr><td>99.95%</td><td>4.38 h</td><td>21.9 min</td><td>5.04 min</td><td>43.2 s</td></tr>
<tr><td>99.99%</td><td>52.6 min</td><td>4.38 min</td><td>1.01 min</td><td>8.64 s</td></tr>
<tr><td>99.999%</td><td>5.26 min</td><td>26.3 s</td><td>6.05 s</td><td>0.86 s</td></tr></table>
<p>Find your own service in the table, and then do a gut check. At 99.99% you have ~4 minutes a month. If your on-call takes 5 minutes to acknowledge a page and open a laptop, a single incident handled by a human has already used up the month.</p>
<p>So four and five nines are not "the same thing, only more careful". They require <em>automated</em> detection and failover, because humans are too slow.</p>
<p>That's the promise you make to yourself. What happens when a cloud provider breaks a promise to you?</p>`,
        he: `<p>99.9% ו-99.99% נשמעים כמעט אותו דבר. תתרגם אותם לזמן, וקשה לפספס את ההבדל. כל nine נוסף מקטין את ה-downtime המותר פי 10, ובדרך כלל מכפיל את העלות ואת המאמץ ההנדסי.</p>
<table><tr><th>Availability</th><th>בשנה</th><th>בחודש</th><th>בשבוע</th><th>ביום</th></tr>
<tr><td>99% ("two nines")</td><td>3.65 ימים</td><td>7.3 שעות</td><td>1.68 שעות</td><td>14.4 דקות</td></tr>
<tr><td>99.9%</td><td>8.77 שעות</td><td>43.8 דקות</td><td>10.1 דקות</td><td>1.44 דקות</td></tr>
<tr><td>99.95%</td><td>4.38 שעות</td><td>21.9 דקות</td><td>5.04 דקות</td><td>43.2 שניות</td></tr>
<tr><td>99.99%</td><td>52.6 דקות</td><td>4.38 דקות</td><td>1.01 דקות</td><td>8.64 שניות</td></tr>
<tr><td>99.999%</td><td>5.26 דקות</td><td>26.3 שניות</td><td>6.05 שניות</td><td>0.86 שניות</td></tr></table>
<p>מצא בטבלה את השירות שלך, ואז עשה בדיקת שפיות. ב-99.99% יש לך בערך 4 דקות בחודש. אם לתורן לוקח 5 דקות לעשות ack ל-page ולפתוח לפטופ, אירוע אחד שמטופל ידנית כבר שרף את כל החודש.</p>
<p>כלומר ארבע וחמש nines הן לא "אותו דבר, רק בזהירות". הן דורשות זיהוי ו-failover <em>אוטומטיים</em>, כי בני אדם פשוט איטיים מדי.</p>
<p>זו ההבטחה שלך לעצמך. ומה קורה כשספק ענן מפר הבטחה שנתן לך?</p>`
      }
    },
    {
      h: { en: "What an SLA really pays you", he: "מה SLA באמת משלם לך" },
      body: {
        en: `<p>Less than people expect. A cloud SLA almost never pays for the revenue you lost. It gives <strong>service credits</strong>, a percentage of the monthly bill of that one service, and only if you file a claim. A typical tiered table, similar to many cloud compute SLAs, looks like this:</p>
<table><tr><th>Monthly uptime</th><th>Credit</th></tr>
<tr><td>&lt; 99.99% but ≥ 99.0%</td><td>10%</td></tr>
<tr><td>&lt; 99.0% but ≥ 95.0%</td><td>30%</td></tr>
<tr><td>&lt; 95.0%</td><td>100%</td></tr></table>
<p>Put a real case into it. Your database costs $500 a month and is down for 3 hours. You might get $50 back, while the business lost $200k. So read an SLA as a <em>signal</em> of how much the vendor trusts its own system. It isn't insurance.</p>
<blockquote>⚠️ Production tip: read the exclusions. Many SLAs apply only if you run in multiple AZs, exclude "scheduled maintenance", and require you to claim within 30 days with request logs as evidence.</blockquote>`,
        he: `<p>פחות ממה שמצפים. SLA של ענן כמעט אף פעם לא מכסה את ההכנסות שהפסדת. הוא נותן <strong>service credits</strong>, אחוז מהחשבון החודשי של אותו שירות בלבד, ורק אם הגשת claim. טבלה מדורגת טיפוסית, דומה להרבה SLAs של compute בענן, נראית ככה:</p>
<table><tr><th>Uptime חודשי</th><th>קרדיט</th></tr>
<tr><td>מתחת ל-99.99% אבל ≥ 99.0%</td><td>10%</td></tr>
<tr><td>מתחת ל-99.0% אבל ≥ 95.0%</td><td>30%</td></tr>
<tr><td>מתחת ל-95.0%</td><td>100%</td></tr></table>
<p>בוא נציב מקרה אמיתי. ה-DB עולה לך $500 בחודש ונפל ל-3 שעות. אולי תקבל $50 בחזרה, בזמן שהביזנס הפסיד $200k. אז קרא SLA בתור <em>סיגנל</em> לכמה הספק סומך על המערכת שלו. זה לא ביטוח.</p>
<blockquote>⚠️ טיפ לפרודקשן: תקרא את ה-exclusions. הרבה SLAs חלים רק אם אתה רץ על כמה AZs, לא כוללים "תחזוקה מתוכננת", ודורשים להגיש claim תוך 30 יום עם לוגים כהוכחה.</blockquote>`
      }
    },
    {
      h: { en: "Why you never promise 100%", he: "למה אף פעם לא מבטיחים 100%" },
      body: {
        en: `<p>Now you can answer the salesperson properly. There are three reasons, and none of them is laziness.</p>
<p><strong>It's impossible.</strong> The user's Wi-Fi, their internet provider, their phone's battery and the DNS resolvers are all less reliable than 99.999%. Beyond some point your extra nines are invisible to users.</p>
<p><strong>It's infinitely expensive.</strong> Each nine needs roughly another layer of redundancy, automation and process.</p>
<p><strong>It freezes you.</strong> With a target of 100%, every deploy is a risk you can't afford, so you stop shipping. The gap between 100% and your SLO is called the <em>error budget</em>, and it's the room you have to take risks, deploy and experiment.</p>
<p>So how do you pick a number? Look at what users actually notice and at what the business needs. An internal batch reporting tool might be fine at 99%, and a payments API needs something like 99.95%. Start with what you achieve today, and tighten later.</p>
<blockquote>💡 Real world: Google's SRE book calls 100% "the wrong reliability target for basically everything". Even pacemakers aren't 100%.</blockquote>
<p>The reply to the salesperson then sounds like this: "Last month we measured 99.93%. Our own target is 99.9%. In the contract we can sign 99.5%." One sentence for each abbreviation, and the numbers go down from what is, to what we aim for, to what we owe.</p>
<p>The gap you just left on purpose is a resource, and it can be spent well or badly. That's the next lesson: <a href="#/lesson/rel-error-budgets">Error Budgets and Burn Rate</a>. To turn a target into an alert, see <a href="#/lesson/obs-alerting">Alerting Without Burning Out</a>.</p>`,
        he: `<p>עכשיו אפשר לענות לאיש המכירות כמו שצריך. יש שלוש סיבות, ואף אחת מהן היא לא עצלנות.</p>
<p><strong>זה בלתי אפשרי.</strong> ה-Wi-Fi של המשתמש, ספק האינטרנט שלו, הסוללה בטלפון וה-DNS resolvers כולם פחות אמינים מ-99.999%. מעבר לנקודה מסוימת, ה-nines הנוספים שלך פשוט לא נראים למשתמש.</p>
<p><strong>זה יקר עד אינסוף.</strong> כל nine דורש בערך עוד שכבה של redundancy, אוטומציה ותהליכים.</p>
<p><strong>זה מקפיא אותך.</strong> עם יעד של 100% כל deploy הוא סיכון שאי אפשר להרשות לעצמך, אז מפסיקים לשחרר. הפער בין 100% ל-SLO שלך נקרא <em>error budget</em>, והוא המרווח שיש לך לקחת סיכונים, לעשות deploy ולנסות דברים.</p>
<p>אז איך בוחרים מספר? מסתכלים על מה שמשתמשים באמת מרגישים ועל מה שהביזנס צריך. כלי דוחות batch פנימי יכול לחיות עם 99%, ו-payments API צריך משהו כמו 99.95%. תתחיל ממה שאתה משיג היום, ותהדק בהמשך.</p>
<blockquote>💡 מהשטח: בספר ה-SRE של גוגל קוראים ל-100% "יעד האמינות הלא נכון כמעט לכל דבר". אפילו קוצבי לב הם לא 100%.</blockquote>
<p>התשובה לאיש המכירות נשמעת אז ככה: "בחודש שעבר מדדנו 99.93%. היעד שלנו לעצמנו הוא 99.9%. בחוזה אפשר לחתום על 99.5%." משפט אחד לכל קיצור, והמספרים יורדים ממה שיש, למה ששואפים אליו, ועד מה שחייבים.</p>
<p>המרווח שהשארת עכשיו בכוונה הוא משאב, ואפשר לבזבז אותו טוב או רע. על זה השיעור הבא: <a href="#/lesson/rel-error-budgets">error budgets ו-burn rate</a>. כדי להפוך יעד ל-alert, עבור אל <a href="#/lesson/obs-alerting">alerting בלי לשרוף את הצוות</a>.</p>`
      }
    }
  ],
  diagram: `  SLI (measured)        SLO (internal target)     SLA (contract)
  99.93% success   -->   >= 99.9% / 28d      -->   >= 99.5% / month
  "what is"              "what we aim for"         "what we pay for"
                         |<-- safety margin -->|`,
  handsOn: [
    {
      cmd: `sum(rate(http_requests_total{code!~"5.."}[30d])) / sum(rate(http_requests_total[30d]))`,
      what: { en: "PromQL availability SLI: ratio of non-5xx requests over 30 days.", he: "SLI של availability ב-PromQL: יחס הבקשות שלא החזירו 5xx על פני 30 יום." }
    },
    {
      cmd: `sum(rate(http_request_duration_seconds_bucket{le="0.3"}[5m])) / sum(rate(http_request_duration_seconds_count[5m]))`,
      what: { en: "Latency SLI: fraction of requests served in under 300 ms (uses histogram buckets).", he: "SLI של latency: איזה חלק מהבקשות הוגש תוך פחות מ-300ms (מבוסס histogram buckets)." }
    },
    {
      cmd: `node -e "for (const a of [99,99.9,99.95,99.99,99.999]) console.log(a+'%', ((1-a/100)*30*24*60).toFixed(1)+' min/month')"`,
      what: { en: "Compute allowed downtime per 30-day month for each number of nines.", he: "חשב כמה downtime מותר בחודש של 30 יום לכל כמות nines." }
    }
  ],
  mnemonic: {
    en: "I-O-A: Indicator = what Is, Objective = what we Aim, Agreement = what we Answer for (in money). And the SLA is always the loosest: 'Lawyers Are Lenient'.",
    he: "I-O-A: Indicator = מה שיש (Is), Objective = למה שואפים (Aim), Agreement = על מה עונים בכסף (Answer). וה-SLA תמיד הכי רך — כי עורכי דין לא רוצים לשלם."
  },
  pitfalls: [
    { en: "Setting SLA = SLO. Then the first time you miss your internal goal, you're also paying customers. Keep a margin (e.g., SLO 99.9%, SLA 99.5%).", he: "לקבוע SLA = SLO. ככה בפעם הראשונה שמפספסים את היעד הפנימי, גם משלמים ללקוחות. תשאיר מרווח (למשל SLO 99.9%, SLA 99.5%)." },
    { en: "Using average latency as an SLI. An average of 200 ms can hide 5% of users waiting 4 seconds. Use 'requests under threshold' or percentiles (p95/p99).", he: "להשתמש ב-latency ממוצע כ-SLI. ממוצע של 200ms יכול להסתיר 5% משתמשים שמחכים 4 שניות. תשתמש ב-'בקשות מתחת לסף' או ב-percentiles (p95/p99)." },
    { en: "Measuring only from inside the app. If the process is dead, it reports 0 errors and 100% success. Measure at the LB or with synthetic probes.", he: "למדוד רק מתוך האפליקציה. אם התהליך מת, הוא מדווח 0 שגיאות ו-100% הצלחה. תמדוד ב-LB או עם synthetic probes." },
    { en: "Too many SLOs. 20 SLOs per service means nobody watches any. Start with 1-3 per user journey (availability + latency).", he: "יותר מדי SLOs. 20 SLOs לשירות זה אומר שאף אחד לא מסתכל על אף אחד. תתחיל עם 1-3 לכל user journey (availability + latency)." }
  ],
  interview: [
    {
      q: { en: "Explain the difference between SLI, SLO and SLA, and why the SLA should be looser than the SLO.", he: "תסביר את ההבדל בין SLI, SLO ו-SLA, ולמה ה-SLA צריך להיות רך יותר מה-SLO." },
      a: { en: "SLI is the measured metric (e.g., % successful requests). SLO is the internal target for it over a window (99.9%/28d). SLA is the external contract with financial penalties. The SLA is looser so the SLO acts as an early warning: you react to SLO breaches internally long before you owe customers anything.", he: "SLI הוא המטריקה הנמדדת (למשל % בקשות מוצלחות). SLO הוא היעד הפנימי עליה בחלון זמן (99.9%/28 יום). SLA הוא החוזה החיצוני עם קנסות כספיים. ה-SLA רך יותר כדי שה-SLO ישמש התרעה מוקדמת: מגיבים לשבירת SLO פנימית הרבה לפני שחייבים משהו ללקוחות." }
    },
    {
      q: { en: "How would you define an SLI for a checkout API?", he: "איך היית מגדיר SLI ל-checkout API?" },
      a: { en: "Two ratio SLIs measured at the load balancer: availability = non-5xx responses / valid requests (excluding 4xx from bad input), and latency = requests completed under, say, 500 ms / valid requests. Then set SLOs like 99.95% and 99% respectively over 28 days, and possibly add a synthetic end-to-end probe that places a test order.", he: "שני SLIs מבוססי יחס שנמדדים ב-Load Balancer: availability = תגובות שאינן 5xx / בקשות תקינות (בלי 4xx של input גרוע), ו-latency = בקשות שהסתיימו תוך, נגיד, 500ms / בקשות תקינות. ואז SLOs כמו 99.95% ו-99% בהתאמה על 28 יום, ואולי גם synthetic probe מקצה לקצה שמבצע הזמנת טסט." }
    }
  ],
  quiz: [
    {
      q: { en: "Approximately how much downtime per month does a 99.9% availability SLO allow?", he: "בערך כמה downtime בחודש מאפשר SLO של 99.9% availability?" },
      options: [
        { en: "4.4 minutes", he: "4.4 דקות" },
        { en: "43.8 minutes", he: "43.8 דקות" },
        { en: "7.3 hours", he: "7.3 שעות" },
        { en: "8.8 hours", he: "8.8 שעות" }
      ],
      answer: 1,
      explain: { en: "0.1% of ~730 hours ≈ 43.8 minutes. 4.4 min is 99.99%/month, 7.3 h is 99%/month, and 8.8 h is 99.9% per YEAR.", he: "0.1% מתוך ~730 שעות ≈ 43.8 דקות. 4.4 דקות זה 99.99% לחודש, 7.3 שעות זה 99% לחודש, ו-8.8 שעות זה 99.9% לשנה." }
    },
    {
      q: { en: "Which of these is the best SLI?", he: "איזה מהבאים הוא ה-SLI הכי טוב?" },
      options: [
        { en: "Average CPU utilization of the web servers", he: "ניצול CPU ממוצע של שרתי ה-web" },
        { en: "Average response time across all requests", he: "זמן תגובה ממוצע על כל הבקשות" },
        { en: "Fraction of valid requests served successfully in under 300 ms, measured at the load balancer", he: "החלק מהבקשות התקינות שהוגשו בהצלחה תוך פחות מ-300ms, נמדד ב-Load Balancer" },
        { en: "Number of pods in Running state", he: "מספר ה-pods במצב Running" }
      ],
      answer: 2,
      explain: { en: "A good SLI is a user-facing ratio of good/valid events measured close to the user. CPU and pod count are causes, not user experience; averages hide tail latency.", he: "SLI טוב הוא יחס good/valid שהמשתמש מרגיש, שנמדד קרוב למשתמש. CPU ומספר pods הם סיבות, לא חוויית משתמש; ממוצעים מסתירים את ה-tail latency." }
    },
    {
      q: { en: "Your cloud DB violated its 99.99% SLA for a month. What do you typically get?", he: "ה-DB שלך בענן הפר את ה-SLA של 99.99% בחודש מסוים. מה בדרך כלל מקבלים?" },
      options: [
        { en: "Compensation for the revenue you lost", he: "פיצוי על ההכנסות שהפסדת" },
        { en: "A service credit worth a percentage of that service's bill, if you claim it", he: "Service credit בשווי אחוז מהחשבון של אותו שירות, אם הגשת claim" },
        { en: "Automatic migration to a more reliable region", he: "מיגרציה אוטומטית ל-region אמין יותר" },
        { en: "Nothing — SLAs are not enforceable", he: "כלום — SLAs לא אכיפים" }
      ],
      answer: 1,
      explain: { en: "Cloud SLAs give tiered service credits (e.g., 10%/30%/100% of the monthly bill for that service), usually only on request. They never cover your business losses.", he: "SLAs של ענן נותנים service credits מדורגים (למשל 10%/30%/100% מהחשבון החודשי של השירות), בדרך כלל רק לפי בקשה. הם אף פעם לא מכסים את ההפסדים העסקיים שלך." }
    },
    {
      q: { en: "Why is 100% a bad SLO?", he: "למה 100% הוא SLO גרוע?" },
      options: [
        { en: "Because monitoring tools can't display 100%", he: "כי כלי מוניטורינג לא יודעים להציג 100%" },
        { en: "Because it leaves zero error budget, making every change unaffordable, and users can't perceive it anyway", he: "כי הוא משאיר אפס error budget, כך שכל שינוי הופך לסיכון שאי אפשר לספוג, וממילא המשתמשים לא מרגישים את זה" },
        { en: "Because SLAs legally forbid it", he: "כי SLAs אוסרים את זה מבחינה חוקית" },
        { en: "It's fine for critical systems like payments", he: "זה בסדר למערכות קריטיות כמו תשלומים" }
      ],
      answer: 1,
      explain: { en: "100% means no room for deploys or failures, infinite cost, and the user's own network is less reliable than your extra nines. Even payments use 99.95-99.99%.", he: "100% אומר שאין מקום ל-deploys או לכשלים, עלות אינסופית, והרשת של המשתמש עצמה פחות אמינה מה-nines הנוספים שלך. גם מערכות תשלומים עובדות עם 99.95-99.99%." }
    }
  ],
  playground: "slo",
  related: ["rel-error-budgets", "obs-golden-signals", "obs-alerting"]
});

INFRA.lessons.push({
  id: "rel-error-budgets",
  track: "reliability",
  order: 2,
  icon: "💸",
  level: 2,
  minutes: 13,
  title: { en: "Error Budgets & Burn Rate", he: "Error Budgets ו-Burn Rate" },
  tldr: {
    en: "Error budget = 1 − SLO: the amount of unreliability you're allowed to 'spend' on deploys and experiments; when it's gone, you stop shipping features and fix reliability.",
    he: "Error budget = 1 − SLO: כמות חוסר האמינות שמותר לך 'לבזבז' על deploys וניסויים; כשהוא נגמר, מפסיקים לשחרר פיצ'רים ומתקנים אמינות."
  },
  intro: {
    en: `<p>The same argument happens every sprint. The product manager wants the new feature out this week. The person responsible for production wants to wait, because "last time it broke". Both are sure they're protecting the company, and the decision goes to whoever speaks louder.</p>
<p>Imagine instead that one of them opens a page and says: "We have 31 minutes left this month." Now it's a discussion about spending, and people know how to have that one.</p>
<p>That number is the error budget. In this lesson you'll calculate it, agree in advance on what happens when it runs out, measure how fast it's disappearing, and find out how much of it your dependencies have already spent.</p>`,
    he: `<p>אותו ויכוח חוזר בכל ספרינט. מי שאחראי על המוצר רוצה את הפיצ'ר החדש באוויר השבוע. מי שאחראי על הפרודקשן רוצה לחכות, כי "בפעם הקודמת זה נשבר". שניהם בטוחים שהם שומרים על החברה, וההחלטה הולכת למי שמדבר חזק יותר.</p>
<p>עכשיו דמיין שאחד מהם פותח מסך ואומר: "נשארו לנו 31 דקות החודש". מכאן זה דיון על הוצאות, ודיון כזה אנשים יודעים לנהל.</p>
<p>המספר הזה הוא ה-error budget. בשיעור הזה תחשב אותו, תסכם מראש מה קורה כשהוא נגמר, תמדוד כמה מהר הוא נעלם, ותגלה כמה ממנו התלויות שלך כבר בזבזו.</p>`
  },
  analogy: {
    en: "It's a monthly data plan for failure. With a 99.9% SLO you get 43 minutes of 'bad minutes' per month. Spend them on bold launches if you like — but if you burn the whole plan by the 10th, no more streaming (feature releases) until next cycle. Burn rate is how fast your phone is eating the plan.",
    he: "זה כמו חבילת גלישה חודשית של כישלונות. עם SLO של 99.9% יש לך 43 'דקות רעות' בחודש. אפשר לבזבז אותן על השקות נועזות — אבל אם גמרת את כל החבילה עד ה-10 בחודש, אין יותר סטרימינג (שחרורי פיצ'רים) עד המחזור הבא. Burn rate זה כמה מהר הטלפון אוכל לך את החבילה."
  },
  sections: [
    {
      h: { en: "How much are you allowed to fail?", he: "כמה מותר לך להיכשל?" },
      body: {
        en: `<p>The formula has one operation: budget = 1 − SLO. If your SLO says that 99.9% of requests succeed over 30 days, you may fail 0.1% of them. Translate that into whatever unit is convenient for the conversation, minutes or requests:</p>
<table><tr><th>SLO</th><th>Budget</th><th>Time (30d)</th><th>Failed requests if 100M req/month</th></tr>
<tr><td>99%</td><td>1%</td><td>7.2 h</td><td>1,000,000</td></tr>
<tr><td>99.9%</td><td>0.1%</td><td>43.2 min</td><td>100,000</td></tr>
<tr><td>99.95%</td><td>0.05%</td><td>21.6 min</td><td>50,000</td></tr>
<tr><td>99.99%</td><td>0.01%</td><td>4.3 min</td><td>10,000</td></tr></table>
<p>Whenever you can, count requests and not minutes, because it's fairer. A 10-minute outage at 3 AM with little traffic burns far less than 10 minutes at the peak of Black Friday, and a budget in minutes would treat them as equal.</p>
<p>Two examples show the scale. A bad deploy that fails 2% of requests for 30 minutes burns 0.02 × 30 = 0.6 "full-outage minutes", which is tiny. A total outage of the same 30 minutes burns 70% of a 99.9% budget.</p>
<p>A number like this is easy to calculate, and just as easy to ignore. What makes people respect it?</p>`,
        he: `<p>בנוסחה יש פעולה אחת: Budget = 1 − SLO. אם ה-SLO שלך אומר ש-99.9% מהבקשות מצליחות על פני 30 יום, מותר לך להכשיל 0.1% מהן. תתרגם את זה ליחידה שנוחה לשיחה, דקות או בקשות:</p>
<table><tr><th>SLO</th><th>Budget</th><th>זמן (30 יום)</th><th>בקשות שנכשלו ב-100M בקשות לחודש</th></tr>
<tr><td>99%</td><td>1%</td><td>7.2 שעות</td><td>1,000,000</td></tr>
<tr><td>99.9%</td><td>0.1%</td><td>43.2 דקות</td><td>100,000</td></tr>
<tr><td>99.95%</td><td>0.05%</td><td>21.6 דקות</td><td>50,000</td></tr>
<tr><td>99.99%</td><td>0.01%</td><td>4.3 דקות</td><td>10,000</td></tr></table>
<p>כשאפשר, תספור בקשות ולא דקות, כי זה הוגן יותר. השבתה של 10 דקות ב-3 בלילה עם מעט טראפיק שורפת הרבה פחות מ-10 דקות בשיא של Black Friday, ו-budget בדקות היה מתייחס לשתיהן אותו דבר.</p>
<p>שתי דוגמאות נותנות תחושה של הגודל. Deploy גרוע שמכשיל 2% מהבקשות למשך 30 דקות שורף 0.02 × 30 = 0.6 "דקות השבתה מלאה", כמעט כלום. השבתה מלאה של אותן 30 דקות שורפת 70% מ-budget של 99.9%.</p>
<p>קל לחשב מספר כזה, וקל באותה מידה להתעלם ממנו. מה גורם לאנשים לכבד אותו?</p>`
      }
    },
    {
      h: { en: "Decide the rules on a calm day", he: "מחליטים על הכללים ביום רגוע" },
      body: {
        en: `<p>A budget without consequences is just a chart. The missing part is an <strong>error budget policy</strong>: a short document that engineering <em>and</em> product leadership agree on in advance, and that says what happens at each level.</p>
<ul>
<li><strong>The budget is healthy (> 50% left):</strong> ship freely, run experiments, do the risky migrations.</li>
<li><strong>The budget is low (&lt; 25%):</strong> extra review for risky changes, prefer canaries, no Friday deploys.</li>
<li><strong>The budget is exhausted:</strong> feature freeze. Only bug fixes, security patches and reliability work ship until the rolling window recovers.</li>
<li><strong>A single incident ate > 20% of the budget:</strong> a mandatory postmortem with a P0 action item.</li>
</ul>
<p>The two words that matter most are "in advance". In the middle of a bad month nobody will agree to a freeze. On a quiet day the same people sign it in ten minutes.</p>
<blockquote>💡 Real world: the policy turns an emotional argument ("devs move too fast!" vs "ops is blocking us!") into arithmetic that both sides agreed to on a calm day. Nobody has to be the bad guy.</blockquote>`,
        he: `<p>Budget בלי השלכות הוא סתם גרף. מה שחסר הוא <strong>error budget policy</strong>: מסמך קצר, שהנהלת ההנדסה <em>וגם</em> המוצר מסכימות עליו מראש, ואומר מה קורה בכל רמה.</p>
<ul>
<li><strong>ה-budget בריא (נשאר מעל 50%):</strong> משחררים בחופשיות, מריצים ניסויים, עושים את המיגרציות המסוכנות.</li>
<li><strong>ה-budget נמוך (מתחת ל-25%):</strong> review נוסף לשינויים מסוכנים, מעדיפים canary, אין deploys ביום שישי.</li>
<li><strong>ה-budget נגמר:</strong> feature freeze. רק תיקוני באגים, security patches ועבודת אמינות עולים לפרודקשן, עד שה-rolling window מתאושש.</li>
<li><strong>אירוע בודד אכל מעל 20% מה-budget:</strong> postmortem חובה, עם action item ב-P0.</li>
</ul>
<p>המילה הכי חשובה כאן היא "מראש". באמצע חודש רע אף אחד לא יסכים ל-freeze. ביום שקט אותם אנשים חותמים עליו בעשר דקות.</p>
<blockquote>💡 מהשטח: ה-policy הופך ויכוח רגשי ("המפתחים רצים מהר מדי!" מול "ה-ops חוסמים אותנו!") לחשבון ששני הצדדים הסכימו עליו ביום רגוע. אף אחד לא צריך להיות האיש הרע.</blockquote>`
      }
    },
    {
      h: { en: "How fast is it disappearing?", he: "כמה מהר הוא נעלם?" },
      body: {
        en: `<p>The policy tells you what to do when the budget is low. You'd prefer to know much earlier, while it's still falling. For that you need its speed.</p>
<p><strong>Burn rate</strong> is how fast you consume the budget compared to "exactly on pace". A burn rate of 1 uses exactly 100% of the budget by the end of the window. A burn rate of 10 finishes a 30-day budget in 3 days.</p>
<p>The formula is <code>burn rate = observed error rate / (1 − SLO)</code>. With an SLO of 99.9% and 1.44% errors, the burn rate = 0.0144 / 0.001 = 14.4. Now you can match the reaction to the speed:</p>
<table><tr><th>Burn rate</th><th>Long window</th><th>Short window</th><th>Budget used</th><th>Action</th></tr>
<tr><td>14.4</td><td>1 h</td><td>5 min</td><td>2%</td><td>Page</td></tr>
<tr><td>6</td><td>6 h</td><td>30 min</td><td>5%</td><td>Page</td></tr>
<tr><td>1</td><td>3 days</td><td>6 h</td><td>10%</td><td>Ticket</td></tr></table>
<p>Read the first row like this: if we burned at 14.4 over the last hour, 2% of the month is already gone, so wake someone. The last row is a slow leak. It deserves a ticket, but nobody has to get out of bed for it.</p>
<p>The short window is there to make the alert stop quickly once the problem is fixed. This method comes from the Google SRE Workbook, and it replaces noisy alerts such as "error rate > 1% for 5 min" with ones that fire only when the budget is really in danger.</p>`,
        he: `<p>ה-policy אומר מה לעשות כשה-budget נמוך. עדיף לדעת הרבה קודם, כשהוא עדיין יורד. בשביל זה צריך את המהירות שלו.</p>
<p><strong>Burn rate</strong> הוא כמה מהר אתה צורך את ה-budget ביחס לקצב "בדיוק בזמן". Burn rate של 1 גומר בדיוק 100% מה-budget בסוף החלון. Burn rate של 10 גומר budget של 30 יום תוך 3 ימים.</p>
<p>הנוסחה היא <code>burn rate = observed error rate / (1 − SLO)</code>. עם SLO של 99.9% ו-1.44% שגיאות, burn rate = 0.0144 / 0.001 = 14.4. עכשיו אפשר להתאים את התגובה למהירות:</p>
<table><tr><th>Burn rate</th><th>חלון ארוך</th><th>חלון קצר</th><th>Budget שנצרך</th><th>פעולה</th></tr>
<tr><td>14.4</td><td>שעה</td><td>5 דקות</td><td>2%</td><td>Page</td></tr>
<tr><td>6</td><td>6 שעות</td><td>30 דקות</td><td>5%</td><td>Page</td></tr>
<tr><td>1</td><td>3 ימים</td><td>6 שעות</td><td>10%</td><td>Ticket</td></tr></table>
<p>קרא את השורה הראשונה ככה: אם שרפנו בקצב של 14.4 בשעה האחרונה, 2% מהחודש כבר הלכו, אז מעירים מישהו. השורה האחרונה היא דליפה איטית. מגיע לה ticket, ואף אחד לא צריך לקום בגללה מהמיטה.</p>
<p>החלון הקצר נמצא שם כדי שההתראה תיסגר מהר ברגע שהבעיה תוקנה. השיטה הזאת מגיעה מה-SRE Workbook של גוגל, והיא מחליפה התראות רועשות כמו "error rate מעל 1% ל-5 דקות" בהתראות שקופצות רק כשה-budget באמת בסכנה.</p>`
      }
    },
    {
      h: { en: "A full wallet is also a signal", he: "גם ארנק מלא הוא סיגנל" },
      body: {
        en: `<p>Most teams worry about running out. The opposite deserves attention too. If you finish every month with 95% of the budget left, you're probably <em>too</em> careful. You could deploy more often, drop some manual approvals, or finally run that chaos experiment. The budget is meant to be spent.</p>
<p>If you're out of budget every month, there are two explanations. Either the system needs a real investment in reliability, or the SLO is stricter than users need. In the second case renegotiate it, and bring data.</p>
<blockquote>⚠️ Production tip: planned maintenance counts against the budget too. If you need 30 minutes of DB downtime every month and your SLO is 99.95% (a 21.6 min budget), you can't afford it. You need online migrations, not a bigger maintenance window.</blockquote>
<p>There is one more reason a team can be always out of budget, and it has nothing to do with its own code.</p>`,
        he: `<p>רוב הצוותים דואגים שה-budget ייגמר. גם ההפך שווה תשומת לב. אם אתה מסיים כל חודש עם 95% מה-budget, כנראה שאתה זהיר <em>מדי</em>. אפשר לעשות deploy לעיתים קרובות יותר, לוותר על חלק מה-approvals הידניים, או סוף סוף להריץ את ניסוי ה-chaos ההוא. ה-budget נועד כדי לבזבז אותו.</p>
<p>אם אתה בלי budget בכל חודש, יש שני הסברים. או שהמערכת צריכה השקעה אמיתית באמינות, או שה-SLO מחמיר יותר ממה שהמשתמשים צריכים. במקרה השני תפתח אותו מחדש למשא ומתן, ותביא דאטה.</p>
<blockquote>⚠️ טיפ לפרודקשן: גם תחזוקה מתוכננת נספרת ב-budget. אם אתה צריך 30 דקות downtime ל-DB כל חודש וה-SLO הוא 99.95% (budget של 21.6 דקות), אין לך את זה. אתה צריך online migrations, לא חלון תחזוקה גדול יותר.</blockquote>
<p>יש עוד סיבה אחת לכך שצוות נמצא תמיד בלי budget, והיא לא קשורה לקוד שלו.</p>`
      }
    },
    {
      h: { en: "Your dependencies spend it too", he: "גם התלויות שלך מבזבזות אותו" },
      body: {
        en: `<p>Suppose your own code never fails. A request still passes through a load balancer, a database and an auth service, and all of them have to work at the same moment. For components <strong>in series</strong>, availabilities multiply:</p>
<pre>LB (99.99%) × app (99.9%) × DB (99.9%) × auth API (99.9%)
= 0.9999 × 0.999 × 0.999 × 0.999 ≈ 0.9969  → 99.69%</pre>
<p>Three dependencies with "three nines" each leave you with barely more than two and a half nines. You <em>cannot</em> promise 99.9% on top of them without help.</p>
<p>The help is <strong>parallel redundancy</strong>. When either of two replicas is enough, both have to fail before the user notices. Two replicas at 99% each give <code>1 − (0.01 × 0.01) = 99.99%</code>. The condition is that the failures are truly independent: different AZs, and no shared config push.</p>
<table><tr><th>Setup</th><th>Formula</th><th>Result</th></tr>
<tr><td>2 × 99.9% in series</td><td>0.999²</td><td>99.80%</td></tr>
<tr><td>5 × 99.9% in series</td><td>0.999⁵</td><td>99.50%</td></tr>
<tr><td>2 × 99% in parallel</td><td>1 − 0.01²</td><td>99.99%</td></tr>
<tr><td>3 × 99% in parallel</td><td>1 − 0.01³</td><td>99.9999%</td></tr></table>
<p>The top half of the table shows how a chain gets weaker with every link, and the bottom half shows how copies make it stronger.</p>
<p>You can also make a dependency matter less: turn it into a soft one (cache, fallback, graceful degradation), call it asynchronously, or take it off the critical path.</p>
<p>So the next time the sprint argument starts, open the budget. If there are 31 minutes left, ship the feature behind a canary. If there are none, the policy you all signed already answered. And if the budget is gone every month before you've changed anything, count your serial dependencies.</p>
<p>To spend the budget carefully, continue to <a href="#/lesson/rel-deployments">Safe Deployment Strategies</a>. To stop losing it to a single failed component, continue to <a href="#/lesson/rel-ha">High Availability</a>.</p>`,
        he: `<p>נניח שהקוד שלך אף פעם לא נכשל. בקשה עדיין עוברת דרך Load Balancer, דרך DB ודרך שירות auth, וכולם צריכים לעבוד באותו רגע. כשרכיבים נמצאים <strong>בטור</strong>, מכפילים את ה-availability שלהם:</p>
<pre>LB (99.99%) × app (99.9%) × DB (99.9%) × auth API (99.9%)
= 0.9999 × 0.999 × 0.999 × 0.999 ≈ 0.9969  → 99.69%</pre>
<p>שלוש תלויות של "three nines" משאירות לך בקושי שתיים וחצי nines. אתה <em>לא יכול</em> להבטיח 99.9% מעליהן בלי עזרה.</p>
<p>העזרה היא <strong>redundancy במקביל</strong>. כשמספיק אחד משני replicas, שניהם צריכים ליפול כדי שהמשתמש ירגיש. שני replicas של 99% כל אחד נותנים <code>1 − (0.01 × 0.01) = 99.99%</code>. התנאי הוא שהכשלים באמת בלתי תלויים: AZs שונים, ובלי config push משותף.</p>
<table><tr><th>מבנה</th><th>נוסחה</th><th>תוצאה</th></tr>
<tr><td>2 × 99.9% בטור</td><td>0.999²</td><td>99.80%</td></tr>
<tr><td>5 × 99.9% בטור</td><td>0.999⁵</td><td>99.50%</td></tr>
<tr><td>2 × 99% במקביל</td><td>1 − 0.01²</td><td>99.99%</td></tr>
<tr><td>3 × 99% במקביל</td><td>1 − 0.01³</td><td>99.9999%</td></tr></table>
<p>החצי העליון של הטבלה מראה איך שרשרת נחלשת עם כל חוליה, והחצי התחתון מראה איך עותקים מחזקים אותה.</p>
<p>אפשר גם להקטין את החשיבות של תלות: להפוך אותה ל-soft (cache, fallback, graceful degradation), לקרוא לה אסינכרונית, או להוציא אותה מה-critical path.</p>
<p>אז בפעם הבאה שהוויכוח של הספרינט מתחיל, פתח את ה-budget. אם נשארו 31 דקות, שחרר את הפיצ'ר מאחורי canary. אם לא נשאר כלום, ה-policy שכולם חתמו עליו כבר ענה. ואם ה-budget נגמר בכל חודש עוד לפני ששינית משהו, ספור את התלויות שלך בטור.</p>
<p>כדי לבזבז את ה-budget בזהירות, המשך אל <a href="#/lesson/rel-deployments">אסטרטגיות deployment בטוחות</a>. כדי להפסיק לאבד אותו בגלל רכיב אחד שנפל, המשך אל <a href="#/lesson/rel-ha">high availability</a>.</p>`
      }
    }
  ],
  diagram: `Error budget (99.9% SLO, 30 days = 43.2 min)
day 1  [##########################################] 100%
day 10 [#############################-------------]  70%  normal burn
day 12 [######------------------------------------]  14%  bad deploy! burn rate 8x
       -> policy: FEATURE FREEZE until budget recovers`,
  handsOn: [
    {
      cmd: `node -e "const slo=0.999, err=0.0144; console.log('burn rate', err/(1-slo), '-> budget gone in', (30/(err/(1-slo))).toFixed(1), 'days')"`,
      what: { en: "Compute burn rate and time-to-exhaustion for a given error rate.", he: "חשב burn rate וכמה זמן נשאר עד שה-budget נגמר, עבור error rate נתון." }
    },
    {
      cmd: `node -e "console.log((0.9999*0.999*0.999*0.999*100).toFixed(3)+'%', (100*(1-0.01**2)).toFixed(3)+'%')"`,
      what: { en: "Compare a serial dependency chain vs two redundant replicas in parallel.", he: "השווה שרשרת תלויות בטור מול שני replicas במקביל." }
    },
    {
      cmd: `(sum(rate(http_requests_total{code=~"5.."}[1h])) / sum(rate(http_requests_total[1h]))) / 0.001 > 14.4`,
      what: { en: "PromQL fast-burn alert condition for a 99.9% SLO (pair it with the same check over 5m).", he: "תנאי התראת fast-burn ב-PromQL עבור SLO של 99.9% (לשלב עם אותה בדיקה על 5m)." }
    }
  ],
  mnemonic: {
    en: "\"Budget is for Burning\" — 1 minus SLO is your allowance; burn rate 1 = on pace, 14.4 = page now; empty wallet = feature freeze.",
    he: "\"Budget נועד לשריפה\" — 1 פחות SLO זה דמי הכיס; burn rate 1 = בקצב, 14.4 = להעיר את התורן; ארנק ריק = feature freeze."
  },
  pitfalls: [
    { en: "No agreed policy. Without product leadership signing off in advance, the freeze never happens when the budget runs out.", he: "אין policy מוסכם. בלי שהנהלת המוצר חתמה מראש, ה-freeze אף פעם לא קורה כשה-budget נגמר." },
    { en: "Alerting on raw error rate thresholds instead of burn rate: noisy pages for blips, and silence for slow leaks that quietly eat the whole budget.", he: "התראות על סף error rate גולמי במקום על burn rate: פייג'ים רועשים על קפיצות קטנות, ושקט מוחלט על דליפה איטית שאוכלת את כל ה-budget." },
    { en: "Forgetting composite availability: promising 99.99% while depending synchronously on three 99.9% services.", he: "לשכוח את ה-composite availability: להבטיח 99.99% כשאתה תלוי סינכרונית בשלושה שירותים של 99.9%." },
    { en: "Assuming redundant replicas are independent when they share a region, a config system or a deploy pipeline — correlated failures break the parallel formula.", he: "להניח ש-replicas הם בלתי תלויים כשהם חולקים region, מערכת config או deploy pipeline — כשלים מתואמים שוברים את נוסחת המקביל." }
  ],
  interview: [
    {
      q: { en: "What is burn rate and why is it better for alerting than a static error threshold?", he: "מה זה burn rate ולמה הוא עדיף להתראות על פני סף שגיאות סטטי?" },
      a: { en: "Burn rate is the observed error rate divided by the allowed error rate (1 − SLO). It ties alerts directly to SLO impact: a 14.4x burn over 1 hour consumes 2% of a 30-day budget and deserves a page, while a short 0.5% blip doesn't. Using multiple windows (long + short) gives both good precision and fast reset.", he: "Burn rate הוא ה-error rate שנמדד חלקי ה-error rate המותר (1 − SLO). הוא קושר את ההתראות ישירות להשפעה על ה-SLO: burn של פי 14.4 לשעה צורך 2% מ-budget של 30 יום ומצדיק פייג', בעוד קפיצה קצרה של 0.5% לא. שימוש בכמה חלונות (ארוך + קצר) נותן גם דיוק טוב וגם איפוס מהיר." }
    },
    {
      q: { en: "Your service depends on 4 services, each 99.9%. What's your max availability and how do you improve it?", he: "השירות שלך תלוי ב-4 שירותים, כל אחד 99.9%. מה ה-availability המקסימלי ואיך משפרים אותו?" },
      a: { en: "In series: 0.999⁴ ≈ 99.6%, before your own failures. Improve by removing dependencies from the critical path (async, queues), caching and graceful fallbacks, adding independent redundancy, and setting timeouts/circuit breakers so a slow dependency doesn't take you down.", he: "בטור: 0.999⁴ ≈ 99.6%, עוד לפני הכשלים שלך. משפרים על ידי הוצאת תלויות מה-critical path (async, queues), caching ו-fallbacks, הוספת redundancy בלתי תלוי, ו-timeouts/circuit breakers כדי שתלות איטית לא תפיל אותך." }
    }
  ],
  quiz: [
    {
      q: { en: "SLO is 99.9% over 30 days. Current error rate is 0.6%. What is the burn rate?", he: "ה-SLO הוא 99.9% על 30 יום. ה-error rate הנוכחי הוא 0.6%. מה ה-burn rate?" },
      options: [
        { en: "0.6", he: "0.6" },
        { en: "6", he: "6" },
        { en: "60", he: "60" },
        { en: "0.06", he: "0.06" }
      ],
      answer: 1,
      explain: { en: "Burn rate = 0.006 / 0.001 = 6. At that pace the 30-day budget is gone in 5 days.", he: "Burn rate = 0.006 / 0.001 = 6. בקצב הזה ה-budget של 30 יום נגמר תוך 5 ימים." }
    },
    {
      q: { en: "A request passes through 3 components in series, each 99.9% available. Overall availability is about:", he: "בקשה עוברת דרך 3 רכיבים בטור, כל אחד 99.9% available. ה-availability הכולל הוא בערך:" },
      options: [
        { en: "99.9%", he: "99.9%" },
        { en: "99.97%", he: "99.97%" },
        { en: "99.7%", he: "99.7%" },
        { en: "97%", he: "97%" }
      ],
      answer: 2,
      explain: { en: "0.999³ ≈ 0.997. Serial availabilities multiply, so the chain is always worse than its weakest link.", he: "0.999³ ≈ 0.997. ב-availability בטור מכפילים, אז השרשרת תמיד גרועה מהחוליה החלשה שלה." }
    },
    {
      q: { en: "According to a typical error budget policy, what happens when the budget is exhausted?", he: "לפי error budget policy טיפוסי, מה קורה כשה-budget נגמר?" },
      options: [
        { en: "The SLO is lowered automatically", he: "ה-SLO יורד אוטומטית" },
        { en: "Customers receive service credits", he: "הלקוחות מקבלים service credits" },
        { en: "Feature releases freeze; only reliability fixes and security patches ship", he: "שחרורי פיצ'רים מוקפאים; עולים רק תיקוני אמינות ו-security patches" },
        { en: "The on-call engineer is replaced", he: "מחליפים את התורן" }
      ],
      answer: 2,
      explain: { en: "The point of the policy is a pre-agreed feature freeze to redirect effort into reliability. Credits are an SLA matter, and lowering the SLO isn't automatic.", he: "המטרה של ה-policy היא feature freeze מוסכם מראש שמסיט את המאמץ לאמינות. קרדיטים זה עניין של SLA, והורדת SLO היא לא אוטומטית." }
    },
    {
      q: { en: "You end every month with 97% of your error budget unused. What's the most reasonable conclusion?", he: "אתה מסיים כל חודש עם 97% מה-error budget לא מנוצל. מה המסקנה הכי סבירה?" },
      options: [
        { en: "Perfect — that's the goal", he: "מושלם — זו המטרה" },
        { en: "You may be over-cautious: ship faster, reduce manual gates, or run riskier experiments", he: "אולי אתה זהיר מדי: אפשר לשחרר מהר יותר, להוריד gates ידניים, או להריץ ניסויים נועזים יותר" },
        { en: "Raise the SLO to 100%", he: "להעלות את ה-SLO ל-100%" },
        { en: "Your SLI is broken", he: "ה-SLI שלך שבור" }
      ],
      answer: 1,
      explain: { en: "Unspent budget is wasted opportunity. It can also hint the SLI is miscalibrated, but the default reading is: you have room to move faster.", he: "Budget שלא נוצל הוא הזדמנות מבוזבזת. זה יכול גם לרמז שה-SLI לא מכויל, אבל הקריאה הדיפולטית היא: יש לך מקום לזוז מהר יותר." }
    }
  ],
  playground: "slo",
  related: ["rel-sli-slo-sla", "obs-alerting", "rel-deployments"]
});

INFRA.lessons.push({
  id: "rel-ha",
  track: "reliability",
  order: 3,
  icon: "🛡️",
  level: 2,
  minutes: 14,
  title: { en: "High Availability", he: "High Availability – זמינות גבוהה" },
  tldr: {
    en: "HA = no single point of failure: redundant copies of everything, spread across failure domains (AZs), with health checks that automatically route around the dead parts.",
    he: "HA = אין single point of failure: עותק נוסף של כל דבר, מפוזרים על פני failure domains (AZs), עם health checks שמנתבים אוטומטית מסביב לחלקים המתים."
  },
  intro: {
    en: `<p>"We're highly available, we have two servers." You hear that sentence and you want to believe it. Then a data center loses power on a Sunday morning, and both servers go dark together, because they were standing in the same rack.</p>
<p>Nothing in the plan was wrong on paper. There were two copies, there was a load balancer, there was even a diagram. The diagram just didn't show what the two copies had in common.</p>
<p>This lesson is about finding what copies have in common. You'll learn to hunt single points of failure, calculate how many instances you need when a whole zone is gone, choose between active-active and active-passive, and set up health checks that don't make a small problem bigger.</p>`,
    he: `<p>"יש לנו high availability, יש לנו שני שרתים." אתה שומע את המשפט הזה ורוצה להאמין. ואז data center מאבד חשמל ביום ראשון בבוקר, ושני השרתים נכבים ביחד, כי הם עמדו באותו rack.</p>
<p>על הנייר שום דבר בתוכנית לא היה שגוי. היו שני עותקים, היה Load Balancer, היה אפילו תרשים. התרשים פשוט לא הראה מה משותף לשני העותקים.</p>
<p>השיעור הזה עוסק במציאת מה שמשותף לעותקים. תלמד לצוד single points of failure, לחשב כמה instances צריך כש-zone שלם נעלם, לבחור בין active-active ל-active-passive, ולהגדיר health checks שלא הופכים בעיה קטנה לגדולה.</p>`
  },
  analogy: {
    en: "A commercial airplane has two engines, two pilots, multiple hydraulic systems, and can land with one engine out. Nobody designs a plane assuming the engine won't fail — they design it so that when it fails, passengers barely notice. Also: the two pilots don't eat the same meal, so one bad fish doesn't take both out. That's 'independent failure domains'.",
    he: "למטוס נוסעים יש שני מנועים, שני טייסים, כמה מערכות הידראוליות, והוא יכול לנחות עם מנוע אחד. אף אחד לא מתכנן מטוס בהנחה שהמנוע לא יתקלקל — מתכננים כך שכשהוא מתקלקל, הנוסעים בקושי מרגישים. ועוד דבר: שני הטייסים לא אוכלים את אותה ארוחה, כדי שדג מקולקל אחד לא יוציא את שניהם מהמשחק. זה 'failure domains בלתי תלויים'."
  },
  sections: [
    {
      h: { en: "Hunting for the one thing that kills everything", he: "לצוד את הדבר האחד שמפיל הכל" },
      body: {
        en: `<p>A <strong>Single Point Of Failure (SPOF)</strong> is any component whose death takes the whole service down. Most of the work on high availability is a hunt for SPOFs, and the method is simple. Draw the path of a request from end to end, and for every box ask: "if this dies right now, what happens?"</p>
<p>Do it for your own system, and then compare with the usual suspects:</p>
<ul>
<li>The single primary database, with no replica, or with a replica that nobody ever promoted.</li>
<li>One NAT gateway in one AZ that all the private subnets route through.</li>
<li>One Redis node that holds the sessions.</li>
<li>DNS hosted at a single provider, or one TLS cert that expires on a Saturday.</li>
<li>A cron job that runs on "that one VM".</li>
<li>Humans: the only engineer who knows how billing is deployed.</li>
</ul>
<p>Few people draw the last two, and that's exactly why they are found during an outage.</p>
<blockquote>💡 Real world: in many big outages no server died. What failed was a shared dependency (a config service, an IAM/auth system, a DNS change) that every "redundant" copy relied on. Redundancy helps only if the copies fail independently.</blockquote>
<p>Once you've found a SPOF, the answer is usually "add another one". But how many?</p>`,
        he: `<p><strong>Single Point Of Failure (SPOF)</strong> הוא כל רכיב שהמוות שלו מפיל את כל השירות. רוב העבודה על high availability היא ציד של SPOFs, והשיטה פשוטה. מציירים את מסלול הבקשה מקצה לקצה, ועל כל קופסה שואלים: "אם זה מת עכשיו, מה קורה?"</p>
<p>עשה את זה למערכת שלך, ואז השווה לחשודים הרגילים:</p>
<ul>
<li>DB primary יחיד, בלי replica, או עם replica שאף פעם לא עשו לו promote.</li>
<li>NAT gateway אחד ב-AZ אחד, שכל ה-private subnets עוברים דרכו.</li>
<li>Node אחד של Redis שמחזיק את ה-sessions.</li>
<li>DNS אצל ספק יחיד, או תעודת TLS אחת שפגה ביום שבת.</li>
<li>Cron job שרץ על "ה-VM ההוא".</li>
<li>בני אדם: המהנדס היחיד שיודע איך עושים deploy ל-billing.</li>
</ul>
<p>את השניים האחרונים כמעט אף אחד לא מצייר, ולכן מגלים אותם באמצע השבתה.</p>
<blockquote>💡 מהשטח: בהרבה השבתות גדולות אף שרת לא מת. מה שנפל היה תלות משותפת (שירות config, מערכת IAM/auth, שינוי DNS) שכל העותקים נשענו עליה. Redundancy עוזר רק אם העותקים נופלים באופן בלתי תלוי.</blockquote>
<p>אחרי שמצאת SPOF, התשובה היא בדרך כלל "להוסיף עוד אחד". אבל כמה?</p>`
      }
    },
    {
      h: { en: "How many do you need when one is gone?", he: "כמה צריך כשאחד נעלם?" },
      body: {
        en: `<p>Say you need <strong>N</strong> instances to handle the peak load. Run <strong>N+1</strong>, and one of them can die, or be in the middle of a deploy, without overloading the others. Critical systems run N+2: one down for maintenance <em>and</em> one unexpected failure.</p>
<p>That covers the loss of an instance. Zones are lost whole, and there the arithmetic changes. Follow this example: at peak you need 6 pods, and you run 6 pods across 3 AZs, 2 in each. One AZ dies → 4 pods are left → the survivors carry 150% of their load → they slow down, time out, and start to cascade.</p>
<p>To survive the loss of an AZ you need 9 pods, 3 per AZ, so that any two zones can carry the peak alone. The general formula is <code>needed / (AZs − 1) × AZs</code>. The more zones you have, the smaller the extra:</p>
<table><tr><th>AZs</th><th>Overprovision to survive 1 AZ loss</th></tr>
<tr><td>2</td><td>+100% (each AZ carries everything)</td></tr>
<tr><td>3</td><td>+50%</td></tr>
<tr><td>4</td><td>+33%</td></tr></table>
<p>That's why 3 AZs is the sweet spot for most production workloads. With 2 you pay for everything twice, and the step from 3 to 4 saves you little.</p>`,
        he: `<p>נניח שאתה צריך <strong>N</strong> instances כדי לעמוד בעומס השיא. תריץ <strong>N+1</strong>, ואחד מהם יכול למות, או להיות באמצע deploy, בלי להעמיס על האחרים. מערכות קריטיות רצות עם N+2: אחד בתחזוקה <em>וגם</em> כשל אחד לא צפוי.</p>
<p>זה מכסה איבוד של instance. Zone הולך לאיבוד בשלמותו, ושם החשבון משתנה. עקוב אחרי הדוגמה: בשיא צריך 6 Pod-ים, ואתה מריץ 6 Pod-ים על 3 AZs, 2 בכל אחד. AZ אחד נופל ← נשארו 4 Pod-ים ← השורדים נושאים 150% מהעומס שלהם ← הם מאטים, נכנסים ל-timeouts, ומתחיל cascade.</p>
<p>כדי לשרוד נפילה של AZ צריך 9 Pod-ים, 3 בכל AZ, כך שכל שני zones יכולים לשאת לבד את השיא. הנוסחה הכללית היא <code>needed / (AZs − 1) × AZs</code>. ככל שיש יותר zones, התוספת קטנה יותר:</p>
<table><tr><th>AZs</th><th>כמה over-provisioning כדי לשרוד נפילת AZ</th></tr>
<tr><td>2</td><td>+100% (כל AZ נושא הכול)</td></tr>
<tr><td>3</td><td>+50%</td></tr>
<tr><td>4</td><td>+33%</td></tr></table>
<p>בגלל זה 3 AZs הם ה-sweet spot לרוב ה-workloads בפרודקשן. עם 2 משלמים על הכל פעמיים, והמעבר מ-3 ל-4 חוסך מעט.</p>`
      }
    },
    {
      h: { en: "Should the second copy work or wait?", he: "העותק השני עובד או מחכה?" },
      body: {
        en: `<p>You have a second copy. Does it serve traffic all the time, or does it stand by until it's needed? Both designs are common, and each hides a different risk:</p>
<table><tr><th></th><th>Active-active</th><th>Active-passive</th></tr>
<tr><td>Traffic</td><td>All nodes serve</td><td>Only primary serves; standby waits</td></tr>
<tr><td>Failover time</td><td>~0 (LB just stops sending)</td><td>Seconds to minutes (detect + promote)</td></tr>
<tr><td>Cost efficiency</td><td>High — nothing idle</td><td>Standby is paid-for idle capacity</td></tr>
<tr><td>Complexity</td><td>Needs stateless or multi-writer data</td><td>Simpler for stateful systems (DBs)</td></tr>
<tr><td>Hidden risk</td><td>Capacity: survivors must absorb load</td><td>Standby rots: never tested, fails on promote</td></tr></table>
<p>Look at the last row before you decide. In active-active the danger is capacity, the calculation from the previous section. In active-passive the danger is a standby that nobody has touched for a year.</p>
<p>In practice most systems use both. The stateless web and app tier runs active-active behind a load balancer. The database runs active-passive, with a primary and a synchronous standby in another AZ. RDS Multi-AZ, for example, fails over in ~60-120 seconds.</p>
<blockquote>⚠️ Production tip: an active-passive standby that has never taken real traffic is a hope, not a plan. Fail over on purpose at regular intervals (e.g., quarterly), so that the switch is a boring, practiced move.</blockquote>`,
        he: `<p>יש לך עותק שני. הוא מגיש טראפיק כל הזמן, או עומד בצד עד שצריך אותו? שני המבנים נפוצים, וכל אחד מסתיר סיכון אחר:</p>
<table><tr><th></th><th>Active-active</th><th>Active-passive</th></tr>
<tr><td>טראפיק</td><td>כל ה-nodes מגישים</td><td>רק ה-primary מגיש; ה-standby מחכה</td></tr>
<tr><td>זמן failover</td><td>~0 (ה-LB פשוט מפסיק לשלוח)</td><td>שניות עד דקות (זיהוי + promote)</td></tr>
<tr><td>יעילות עלות</td><td>גבוהה — שום דבר לא מובטל</td><td>ה-standby זו קיבולת שמשלמים עליה ויושבת</td></tr>
<tr><td>מורכבות</td><td>דורש stateless או data עם multi-writer</td><td>פשוט יותר למערכות stateful (DBs)</td></tr>
<tr><td>סיכון חבוי</td><td>קיבולת: השורדים חייבים לספוג את העומס</td><td>ה-standby מרקיב: לא נבדק אף פעם, נופל ב-promote</td></tr></table>
<p>הסתכל על השורה האחרונה לפני שאתה מחליט. ב-active-active הסכנה היא קיבולת, החשבון מהסעיף הקודם. ב-active-passive הסכנה היא standby שאף אחד לא נגע בו שנה.</p>
<p>בפועל רוב המערכות משתמשות בשניהם. שכבת ה-web וה-app, שהיא stateless, רצה active-active מאחורי Load Balancer. ה-DB רץ active-passive, עם primary ו-standby סינכרוני ב-AZ אחר. למשל RDS Multi-AZ עושה failover תוך ~60-120 שניות.</p>
<blockquote>⚠️ טיפ לפרודקשן: standby ב-active-passive שאף פעם לא קיבל טראפיק אמיתי הוא תקווה, לא תוכנית. תעשה failover בכוונה באופן קבוע (נגיד כל רבעון), כדי שהמעבר יהיה מהלך משעמם ומתורגל.</blockquote>`
      }
    },
    {
      h: { en: "How far apart should the copies be?", he: "כמה רחוק העותקים צריכים להיות?" },
      body: {
        en: `<p>The two servers from the beginning were in the same rack. Independence is a question of distance, and in the cloud there are two distances to choose from.</p>
<p>An <strong>Availability Zone</strong> is one or more data centers with their own power, cooling and network. It's a few km to tens of km from the other zones, with a latency of &lt; 2 ms between them. A <strong>region</strong> is a group of AZs in one metro area, hundreds of km away from other regions.</p>
<p><strong>Multi-AZ</strong> protects you from a power or cooling failure, a fire, a fiber cut or a bad rack. The low latency allows synchronous replication, so it's cheap, and it should be your default in production.</p>
<p><strong>Multi-region</strong> protects you from an outage of the regional control plane, a natural disaster, or a bad regional deploy by the cloud provider. It's expensive. A cross-region latency of 50-100 ms forces you into async replication (a non-zero RPO), you pay for duplicate infrastructure, and you have to answer questions about data residency.</p>
<p>As a rule of thumb, multi-AZ gets you to ~99.95-99.99% for the infrastructure layer. Going multi-region is a business decision, usually justified only by targets of 99.99%+ or by regulation that requires DR.</p>
<p>Now the copies are far enough from each other. Something still has to notice that one of them is dead.</p>`,
        he: `<p>שני השרתים מההתחלה היו באותו rack. אי-תלות היא עניין של מרחק, ובענן יש שני מרחקים לבחור מהם.</p>
<p><strong>Availability Zone</strong> הוא data center אחד או יותר עם חשמל, קירור ורשת משלו. הוא נמצא במרחק של כמה עד עשרות ק"מ מה-zones האחרים, עם latency מתחת ל-2ms ביניהם. <strong>Region</strong> הוא קבוצה של AZs באזור מטרופוליני אחד, מאות ק"מ מ-regions אחרים.</p>
<p><strong>Multi-AZ</strong> מגן עליך מכשל חשמל או קירור, משריפה, מחיתוך סיב או מ-rack דפוק. ה-latency הנמוך מאפשר replication סינכרוני, אז זה זול, וזה צריך להיות הדיפולט שלך בפרודקשן.</p>
<p><strong>Multi-region</strong> מגן עליך מהשבתה של ה-control plane האזורי, מאסון טבע, או מ-deploy גרוע של ספק הענן ב-region. זה יקר. Latency של 50-100ms בין regions מכריח אותך לעבור ל-replication אסינכרוני (RPO שאינו אפס), אתה משלם על תשתית כפולה, וצריך לענות על שאלות של data residency.</p>
<p>ככלל אצבע, multi-AZ מביא אותך ל-~99.95-99.99% בשכבת התשתית. מעבר ל-multi-region הוא החלטה עסקית, שבדרך כלל מוצדקת רק ביעדים של 99.99%+ או בגלל רגולציה שדורשת DR.</p>
<p>עכשיו העותקים רחוקים מספיק זה מזה. עדיין משהו צריך לשים לב שאחד מהם מת.</p>`
      }
    },
    {
      h: { en: "Noticing the dead copy, without killing the living ones", he: "לזהות את העותק המת, בלי להרוג את החיים" },
      body: {
        en: `<p>Redundancy is useless if traffic keeps going to the copy that died. <strong>Health checks</strong> make the switch automatic, and there are two kinds that are easy to confuse:</p>
<ul>
<li><strong>Liveness</strong> asks "is the process alive?" If not, restart it.</li>
<li><strong>Readiness</strong> asks "can it serve traffic now?" (DB connected, cache warm). If not, take it out of the load balancer.</li>
</ul>
<p>A typical load balancer checks every 10 s, marks a target unhealthy after 2-3 failures and healthy after 2-5 successes. Detection takes roughly interval × threshold, so ~20-30 s. During that time some users still hit the dead copy.</p>
<p>What happens after detection depends on whether the service holds state. <strong>Stateless</strong> services are the easy case. Any replica can serve any request, so HA means more replicas and a load balancer. That's a good reason to push state out to a DB, a cache or an object store.</p>
<p><strong>Stateful</strong> systems (databases, queues, ZooKeeper/etcd) need replication, leader election and a quorum, meaning that a majority must survive. With 3 nodes you tolerate 1 failure, with 5 you tolerate 2. The majority rule also protects you from <em>split brain</em>, where two nodes both think they're the primary and accept conflicting writes.</p>
<blockquote>⚠️ Production tip: don't let readiness checks go deep into downstream dependencies. If the DB blips, every replica fails readiness at once and the load balancer has zero backends. You turned a partial outage into a total one.</blockquote>
<p>Go back to "we have two servers" and ask the questions from this lesson. What do they share? Can one of them carry the whole load? When did we last fail over on purpose? Who notices when one dies, and after how long? If you have answers to all four, you're highly available, with two servers or with two hundred.</p>
<p>Copies don't help when the data itself is damaged, or when the whole region is gone. That's the next lesson, <a href="#/lesson/rel-bcdr">BCDR: RPO, RTO and DR Strategies</a>. To check that your answers are true, there's <a href="#/lesson/rel-chaos-engineering">Chaos Engineering</a>.</p>`,
        he: `<p>Redundancy לא שווה כלום אם הטראפיק ממשיך ללכת לעותק שמת. <strong>Health checks</strong> הופכים את המעבר לאוטומטי, ויש שני סוגים שקל לבלבל ביניהם:</p>
<ul>
<li><strong>Liveness</strong> שואל "התהליך חי?" אם לא, עושים לו restart.</li>
<li><strong>Readiness</strong> שואל "הוא יכול להגיש טראפיק עכשיו?" (מחובר ל-DB, cache חם). אם לא, מוציאים אותו מה-LB.</li>
</ul>
<p>Load Balancer טיפוסי בודק כל 10 שניות, מסמן unhealthy אחרי 2-3 כשלונות ו-healthy אחרי 2-5 הצלחות. זמן הזיהוי הוא בערך interval × threshold, כלומר ~20-30 שניות. בזמן הזה חלק מהמשתמשים עדיין פוגעים בעותק המת.</p>
<p>מה שקורה אחרי הזיהוי תלוי בשאלה אם השירות מחזיק state. שירותי <strong>stateless</strong> הם המקרה הקל. כל replica יכול להגיש כל בקשה, אז HA אומר עוד replicas ו-LB. זו סיבה טובה להוציא את ה-state החוצה, ל-DB, ל-cache או ל-object store.</p>
<p>מערכות <strong>stateful</strong> (DBs, queues, ZooKeeper/etcd) צריכות replication, leader election ו-quorum, כלומר שרוב ה-nodes ישרדו. עם 3 nodes אתה שורד כשל אחד, עם 5 אתה שורד שניים. כלל הרוב גם מגן עליך מ-<em>split brain</em>, מצב שבו שני nodes חושבים שהם ה-primary ומקבלים כתיבות סותרות.</p>
<blockquote>⚠️ טיפ לפרודקשן: אל תיתן ל-readiness checks להיכנס לעומק התלויות ב-downstream. אם ה-DB מגמגם, כל ה-replicas נכשלים ב-readiness בבת אחת וה-LB נשאר עם אפס backends. הפכת השבתה חלקית להשבתה מלאה.</blockquote>
<p>חזור אל "יש לנו שני שרתים" ושאל את השאלות מהשיעור הזה. מה משותף להם? אחד מהם מסוגל לשאת לבד את כל העומס? מתי עשינו בפעם האחרונה failover בכוונה? מי שם לב כשאחד מת, ואחרי כמה זמן? אם יש לך תשובות לכל הארבע, יש לך high availability, עם שני שרתים או עם מאתיים.</p>
<p>עותקים לא עוזרים כשהדאטה עצמו נפגם, או כשכל ה-region נעלם. על זה השיעור הבא, <a href="#/lesson/rel-bcdr">BCDR: מדדי RPO ו-RTO ואסטרטגיות DR</a>. וכדי לבדוק שהתשובות שלך נכונות, יש את השיעור על <a href="#/lesson/rel-chaos-engineering">chaos engineering</a>.</p>`
      }
    }
  ],
  diagram: `             Route53 / DNS (health-checked)
                        |
                 Load Balancer (multi-AZ)
          /             |              \\
     AZ-a             AZ-b             AZ-c
   [app][app]       [app][app]       [app][app]     <- stateless, active-active
        \\              |               /
     [DB primary] ==sync==> [DB standby]           <- stateful, active-passive
        AZ-a                    AZ-b`,
  handsOn: [
    {
      cmd: "kubectl get pods -o wide -l app=web",
      what: { en: "Check which nodes (and therefore AZs) your replicas landed on — all on one node is a hidden SPOF.", he: "תבדוק על אילו nodes (ולכן AZs) נחתו ה-replicas שלך — כולם על node אחד זה SPOF חבוי." }
    },
    {
      cmd: "kubectl get nodes -L topology.kubernetes.io/zone",
      what: { en: "Show the zone label of each node; use it with topologySpreadConstraints to spread pods across AZs.", he: "הצג את ה-zone label של כל node; משתמשים בו עם topologySpreadConstraints כדי לפזר pods על פני AZs." }
    },
    {
      cmd: "aws rds reboot-db-instance --db-instance-identifier mydb --force-failover",
      what: { en: "Force a Multi-AZ RDS failover in staging to measure real failover time and see if your app reconnects.", he: "תכריח failover של RDS Multi-AZ ב-staging כדי למדוד זמן failover אמיתי ולראות אם האפליקציה מתחברת מחדש." }
    },
    {
      cmd: "curl -s -o /dev/null -w '%{http_code} %{time_total}\\n' http://localhost:8080/healthz",
      what: { en: "Hit a health endpoint and check status code and latency — it should be fast and cheap.", he: "תפנה ל-health endpoint ותבדוק status code ו-latency — הוא צריך להיות מהיר וזול." }
    }
  ],
  mnemonic: {
    en: "\"Two is one, one is none\" — and two in the same AZ is still one.",
    he: "\"שניים זה אחד, אחד זה אף אחד\" — ושניים באותו AZ זה עדיין אחד."
  },
  pitfalls: [
    { en: "Redundant copies sharing a failure domain (same node, same AZ, same config push). They die together.", he: "עותקים שחולקים failure domain (אותו node, אותו AZ, אותו config push). הם מתים ביחד." },
    { en: "Not provisioning for failure: 3 AZs at 90% utilization each can't absorb the loss of one AZ.", he: "לא לתכנן קיבולת לכשל: 3 AZs ב-90% ניצול כל אחד לא יכולים לספוג נפילה של AZ אחד." },
    { en: "Deep health checks that check dependencies, causing all replicas to go unready at once.", he: "Health checks עמוקים שבודקים תלויות, וגורמים לכל ה-replicas להפוך ל-unready בבת אחת." },
    { en: "An untested passive standby: replication broken for weeks, discovered only during the real failover.", he: "Standby פסיבי שלא נבדק: ה-replication שבור כבר שבועות, ומגלים את זה רק ב-failover האמיתי." }
  ],
  interview: [
    {
      q: { en: "How would you make a typical web app + Postgres highly available on a cloud provider?", he: "איך היית הופך אפליקציית web + Postgres טיפוסית ל-highly available בענן?" },
      a: { en: "Stateless app replicas across 3 AZs behind a multi-AZ load balancer with readiness checks, sized to survive an AZ loss. Sessions in Redis with replication (or signed tokens). Postgres as managed Multi-AZ with a synchronous standby and automatic failover; app uses the DNS endpoint and retries on reconnect. Remove SPOFs like single NAT gateways, and regularly test failover.", he: "Replicas stateless של האפליקציה על 3 AZs מאחורי Load Balancer multi-AZ עם readiness checks, עם קיבולת שתשרוד נפילת AZ. Sessions ב-Redis עם replication (או signed tokens). Postgres מנוהל ב-Multi-AZ עם standby סינכרוני ו-failover אוטומטי; האפליקציה משתמשת ב-DNS endpoint ועושה retry ב-reconnect. מסירים SPOFs כמו NAT gateway יחיד, ובודקים failover באופן קבוע." }
    },
    {
      q: { en: "Why do consensus clusters use 3 or 5 nodes rather than 2 or 4?", he: "למה clusters של consensus משתמשים ב-3 או 5 nodes ולא ב-2 או 4?" },
      a: { en: "They need a majority (quorum) to make progress and avoid split brain. 3 nodes tolerate 1 failure, 4 nodes still tolerate only 1 (majority of 4 is 3), and 5 tolerate 2. Even numbers add cost without adding fault tolerance.", he: "הם צריכים רוב (quorum) כדי להתקדם ולהימנע מ-split brain. 3 nodes שורדים כשל אחד, 4 nodes עדיין שורדים רק אחד (רוב של 4 זה 3), ו-5 שורדים שניים. מספר זוגי מוסיף עלות בלי להוסיף עמידות." }
    }
  ],
  quiz: [
    {
      q: { en: "Peak load needs 6 instances. You run in 3 AZs. How many instances do you need to survive losing a whole AZ at peak?", he: "בעומס שיא צריך 6 instances. אתה רץ על 3 AZs. כמה instances צריך כדי לשרוד נפילה של AZ שלם בזמן שיא?" },
      options: [
        { en: "6", he: "6" },
        { en: "7", he: "7" },
        { en: "9", he: "9" },
        { en: "12", he: "12" }
      ],
      answer: 2,
      explain: { en: "After losing 1 of 3 AZs, the remaining 2 must carry 6 → 3 per AZ → 9 total. 7 (N+1) survives one instance, not one AZ.", he: "אחרי נפילה של 1 מתוך 3 AZs, ה-2 שנשארו צריכים לשאת 6 ← 3 בכל AZ ← 9 בסך הכול. 7 (N+1) שורד instance אחד, לא AZ." }
    },
    {
      q: { en: "What is the main hidden risk of active-passive setups?", he: "מה הסיכון החבוי העיקרי ב-active-passive?" },
      options: [
        { en: "Higher latency for every request", he: "Latency גבוה יותר לכל בקשה" },
        { en: "The passive node is rarely exercised, so it may fail exactly when you promote it", he: "ה-node הפסיבי כמעט לא מופעל, אז הוא עלול להיכשל בדיוק כשעושים לו promote" },
        { en: "Split brain is impossible to prevent", he: "אי אפשר למנוע split brain" },
        { en: "It can't work across AZs", he: "זה לא עובד על פני AZs" }
      ],
      answer: 1,
      explain: { en: "Untested standbys rot: broken replication, missing config, stale certs. Regular planned failovers are the cure.", he: "Standbys שלא נבדקים מרקיבים: replication שבור, config חסר, תעודות ישנות. התרופה היא failovers מתוכננים באופן קבוע." }
    },
    {
      q: { en: "Your readiness probe queries the database. The DB has a 20-second blip. What happens?", he: "ה-readiness probe שלך מתשאל את ה-DB. ל-DB יש גמגום של 20 שניות. מה קורה?" },
      options: [
        { en: "Nothing, readiness only affects startup", he: "כלום, readiness משפיע רק על עלייה" },
        { en: "Pods get restarted", he: "ה-pods עוברים restart" },
        { en: "All pods become unready simultaneously and the service has zero endpoints", he: "כל ה-pods הופכים ל-unready בו זמנית ולשירות יש אפס endpoints" },
        { en: "Traffic shifts to another region automatically", he: "הטראפיק עובר אוטומטית ל-region אחר" }
      ],
      answer: 2,
      explain: { en: "Readiness failure removes pods from the endpoints (it doesn't restart them — that's liveness). A shared dependency failing makes every replica unready at once, turning a partial outage into a total one.", he: "כשל ב-readiness מוציא pods מה-endpoints (לא עושה להם restart — זה liveness). תלות משותפת שנופלת הופכת את כל ה-replicas ל-unready בבת אחת, והשבתה חלקית הופכת למלאה." }
    },
    {
      q: { en: "Why is synchronous DB replication common across AZs but rare across regions?", he: "למה replication סינכרוני של DB נפוץ בין AZs אבל נדיר בין regions?" },
      options: [
        { en: "Cloud providers forbid cross-region sync replication", he: "ספקי ענן אוסרים replication סינכרוני בין regions" },
        { en: "Cross-region latency (50-100 ms) would be added to every write", he: "ה-latency בין regions (50-100ms) היה מתווסף לכל כתיבה" },
        { en: "Regions don't have databases", he: "ל-regions אין databases" },
        { en: "AZs share the same disk", he: "AZs חולקים את אותו דיסק" }
      ],
      answer: 1,
      explain: { en: "Sync replication waits for the remote ack on each commit. ~1-2 ms between AZs is fine; 50-100 ms between regions kills write latency, so cross-region is usually async.", he: "Replication סינכרוני מחכה ל-ack מהצד השני בכל commit. ~1-2ms בין AZs זה בסדר; 50-100ms בין regions הורג את ה-latency של הכתיבה, אז בין regions זה בדרך כלל אסינכרוני." }
    }
  ],
  related: ["cloud-regions-azs", "net-load-balancing", "db-replication", "rel-bcdr"]
});

INFRA.lessons.push({
  id: "rel-bcdr",
  track: "reliability",
  order: 4,
  icon: "🌪️",
  level: 2,
  minutes: 15,
  title: { en: "BCDR: RPO, RTO & DR Strategies", he: "BCDR: RPO, RTO ואסטרטגיות DR" },
  tldr: {
    en: "RPO = how much data you can afford to lose, RTO = how long you can afford to be down; pick a DR strategy (backup → pilot light → warm standby → active-active) whose cost matches those numbers, and prove it with drills.",
    he: "RPO = כמה דאטה מותר לך לאבד, RTO = כמה זמן מותר לך להיות למטה; בוחרים אסטרטגיית DR (backup ← pilot light ← warm standby ← active-active) שהעלות שלה מתאימה למספרים האלה, ומוכיחים אותה בתרגילים."
  },
  intro: {
    en: `<p>At 16:50 someone runs a cleanup script against the wrong database. It works perfectly. Within a second the replica has deleted the same rows, because that is a replica's job. In the call that follows, the CEO asks two questions: "How much did we lose?" and "When are we back?"</p>
<p>If you can answer them only by guessing, the disaster started long before 16:50.</p>
<p>The answers have names, RPO and RTO, and you can choose them in advance. In this lesson you'll set them per system, pick a recovery strategy that you can pay for, go over the small things that ruin a recovery, and prepare for the attacker who starts with your backups.</p>`,
    he: `<p>בשעה 16:50 מישהו מריץ סקריפט ניקוי על ה-DB הלא נכון. הסקריפט עובד מצוין. תוך שנייה גם ה-replica מחק את אותן שורות, כי זה בדיוק התפקיד של replica. בשיחה שאחרי זה המנכ"ל שואל שתי שאלות: "כמה איבדנו?" ו"מתי אנחנו חוזרים?"</p>
<p>אם אתה יכול לענות עליהן רק בניחוש, האסון התחיל הרבה לפני 16:50.</p>
<p>לתשובות יש שמות, RPO ו-RTO, ואפשר לבחור אותן מראש. בשיעור הזה תקבע אותן לכל מערכת, תבחר אסטרטגיית התאוששות שאפשר לשלם עליה, תעבור על הדברים הקטנים שהורסים שחזור, ותתכונן לתוקף שמתחיל דווקא מהגיבויים שלך.</p>`
  },
  analogy: {
    en: "Writing a thesis. RPO is 'when did I last hit save?' — if your laptop dies, everything after that save is gone. RTO is 'how long until I'm typing again?' — borrow a laptop, download from Dropbox, reinstall Word. A USB stick in a drawer is backup & restore; a second laptop already synced and open on the desk is warm standby; two people co-editing in Google Docs is active-active.",
    he: "כתיבת תזה. RPO זה 'מתי בפעם האחרונה לחצתי save?' — אם הלפטופ מת, כל מה שאחרי ה-save הלך. RTO זה 'תוך כמה זמן אני חוזר להקליד?' — לשאול לפטופ, להוריד מ-Dropbox, להתקין Word מחדש. דיסק-און-קי במגירה זה backup & restore; לפטופ שני כבר מסונכרן ופתוח על השולחן זה warm standby; שני אנשים שעורכים ביחד ב-Google Docs זה active-active."
  },
  sections: [
    {
      h: { en: "The business has to survive, not only the servers", he: "הביזנס צריך לשרוד, לא רק השרתים" },
      body: {
        en: `<p>Two plans hide behind the abbreviation BCDR, and it's worth separating them. <strong>Business Continuity (BC)</strong> is the broad one, about keeping the <em>business</em> running during a disruption: who decides, how customers are told, manual workarounds, alternate offices, contracts with suppliers.</p>
<p><strong>Disaster Recovery (DR)</strong> is the IT part of it: how you restore systems and data after a disaster. A disaster can be the loss of a region, corrupted data, ransomware, or simply "someone ran <code>DROP TABLE</code> in prod".</p>
<p>You can't protect everything equally, so the process starts with a <strong>Business Impact Analysis (BIA)</strong>. For each system ask two things: what does an hour of downtime cost, and what does losing an hour of data cost? The answers sort the systems into tiers:</p>
<table><tr><th>Tier</th><th>Example</th><th>RTO</th><th>RPO</th></tr>
<tr><td>0 – mission critical</td><td>Payments, login</td><td>&lt; 15 min</td><td>~0-1 min</td></tr>
<tr><td>1 – business critical</td><td>Order management</td><td>&lt; 1-4 h</td><td>&lt; 15 min</td></tr>
<tr><td>2 – important</td><td>Internal reporting</td><td>&lt; 24 h</td><td>&lt; 24 h</td></tr>
<tr><td>3 – deferrable</td><td>Archive, wiki</td><td>days</td><td>24 h+</td></tr></table>
<p>A useful side effect: this table is a conversation with the business. Everyone wants tier 0 until they see what it costs. The two columns on the right are the CEO's two questions, so let's look at them closely.</p>`,
        he: `<p>מאחורי הקיצור BCDR מסתתרות שתי תוכניות, וכדאי להפריד ביניהן. <strong>Business Continuity (BC)</strong> היא הרחבה מבין השתיים, איך ממשיכים להפעיל את ה<em>ביזנס</em> בזמן שיבוש: מי מחליט, איך מעדכנים לקוחות, פתרונות ידניים זמניים, משרדים חלופיים, חוזים עם ספקים.</p>
<p><strong>Disaster Recovery (DR)</strong> היא החלק של ה-IT: איך משחזרים מערכות ודאטה אחרי אסון. אסון יכול להיות נפילה של region, השחתת דאטה, ransomware, או פשוט "מישהו הריץ <code>DROP TABLE</code> בפרודקשן".</p>
<p>אי אפשר להגן על הכל באותה מידה, אז התהליך מתחיל ב-<strong>Business Impact Analysis (BIA)</strong>. על כל מערכת שואלים שני דברים: כמה עולה שעת השבתה, וכמה עולה לאבד שעה של דאטה? התשובות מסדרות את המערכות ב-tiers:</p>
<table><tr><th>Tier</th><th>דוגמה</th><th>RTO</th><th>RPO</th></tr>
<tr><td>0 – mission critical</td><td>תשלומים, login</td><td>&lt; 15 דקות</td><td>~0-1 דקה</td></tr>
<tr><td>1 – business critical</td><td>ניהול הזמנות</td><td>&lt; 1-4 שעות</td><td>&lt; 15 דקות</td></tr>
<tr><td>2 – חשוב</td><td>דוחות פנימיים</td><td>&lt; 24 שעות</td><td>&lt; 24 שעות</td></tr>
<tr><td>3 – יכול לחכות</td><td>ארכיון, wiki</td><td>ימים</td><td>24 שעות+</td></tr></table>
<p>תופעת לוואי שימושית: הטבלה הזאת היא שיחה עם הביזנס. כולם רוצים tier 0 עד שהם רואים כמה זה עולה. שתי העמודות האחרונות הן שתי השאלות של המנכ"ל, אז בוא נסתכל עליהן מקרוב.</p>`
      }
    },
    {
      h: { en: "One disaster, two directions in time", he: "אסון אחד, שני כיוונים בזמן" },
      body: {
        en: `<p>The easiest way to keep RPO and RTO apart is to put the disaster in the middle of a timeline. One of them looks back and the other looks forward:</p>
<pre>  last good backup        DISASTER                     service restored
        |                     |                                |
  ------o=====================X================================o------&gt; time
        |&lt;------- RPO -------&gt;|&lt;------------- RTO -------------&gt;|
          data lost (looks back)    downtime (looks forward)</pre>
<p><strong>RPO (Recovery Point Objective)</strong> looks <em>backwards</em>: how old may the data be that you come back with? Nightly backups give an RPO of up to 24 h. Async replication with a 5 s lag gives ~5 s. Synchronous replication gives ~0.</p>
<p><strong>RTO (Recovery Time Objective)</strong> looks <em>forwards</em>: how long may it take from the disaster until the service is back? People tend to count only the restore itself. The real list also has detection, the decision to fail over, provisioning, DNS propagation and verification. The decision is often the slowest part, because someone has to dare to press the button.</p>
<blockquote>💡 Real world: restoring a 2 TB database from a snapshot isn't instant. Cloud snapshot restores lazy-load blocks from object storage, so the DB may be "up" in 15 minutes but painfully slow for hours. Measure your real restore time, and don't guess.</blockquote>
<p>With two numbers per system in hand, you can look for a strategy that delivers them.</p>`,
        he: `<p>הדרך הקלה ביותר לא לבלבל בין RPO ל-RTO היא לשים את האסון באמצע ציר הזמן. אחד מהם מסתכל אחורה והשני קדימה:</p>
<pre>  last good backup        DISASTER                     service restored
        |                     |                                |
  ------o=====================X================================o------&gt; time
        |&lt;------- RPO -------&gt;|&lt;------------- RTO -------------&gt;|
          data lost (looks back)    downtime (looks forward)</pre>
<p><strong>RPO (Recovery Point Objective)</strong> מסתכל <em>אחורה</em>: כמה ישן מותר לדאטה שחוזרים איתו להיות? גיבוי לילי נותן RPO של עד 24 שעות. Replication אסינכרוני עם lag של 5 שניות נותן ~5 שניות. Replication סינכרוני נותן ~0.</p>
<p><strong>RTO (Recovery Time Objective)</strong> מסתכל <em>קדימה</em>: כמה זמן מותר שיעבור מהאסון ועד שהשירות חזר? נוטים לספור רק את השחזור עצמו. ברשימה האמיתית יש גם זיהוי, ההחלטה לעשות failover, provisioning, התפשטות DNS ווידוא. ההחלטה היא לרוב החלק הכי איטי, כי מישהו צריך להעז ללחוץ על הכפתור.</p>
<blockquote>💡 מהשטח: לשחזר DB של 2TB מ-snapshot זה לא מיידי. שחזור snapshot בענן טוען blocks בעצלות מה-object storage, אז ה-DB יכול להיות "למעלה" אחרי 15 דקות אבל איטי בטירוף במשך שעות. תמדוד את זמן השחזור האמיתי שלך, ואל תנחש.</blockquote>
<p>כשיש לך שני מספרים לכל מערכת, אפשר לחפש אסטרטגיה שמספקת אותם.</p>`
      }
    },
    {
      h: { en: "Four strategies, from cheap to instant", he: "ארבע אסטרטגיות, מהזולה למיידית" },
      body: {
        en: `<p>The strategies form a ladder. On each step more of your system is already running in the DR region before anything happens, so recovery is faster and the bill is higher:</p>
<table><tr><th>Strategy</th><th>What runs in the DR region</th><th>RPO</th><th>RTO</th><th>Cost</th></tr>
<tr><td>Backup &amp; restore</td><td>Nothing; just backups copied there</td><td>Hours (last backup)</td><td>Hours to a day+</td><td>$</td></tr>
<tr><td>Pilot light</td><td>Data replicated live; core infra defined but scaled to zero/off</td><td>Seconds-minutes</td><td>Tens of minutes</td><td>$$</td></tr>
<tr><td>Warm standby</td><td>Full stack running at reduced size</td><td>Seconds</td><td>Minutes (scale up + switch)</td><td>$$$</td></tr>
<tr><td>Multi-site active-active</td><td>Full stack serving live traffic</td><td>~0 (or seconds)</td><td>~0 to seconds</td><td>$$$$</td></tr></table>
<p>The two in the middle are the ones people mix up. <strong>Pilot light</strong> is named after the small flame in a gas heater. The database replica is running and in sync, and everything else (app servers, load balancers) exists as Terraform and AMIs, ready to launch. In a <strong>warm standby</strong> everything already runs, at say 10-20% of the capacity. On failover you scale up and shift DNS.</p>
<p>In <strong>active-active</strong> both regions take traffic all the time. The hardest part there is the data, because writes in several regions need conflict handling, or users have to be divided between the regions.</p>
<p>As a rough rule, each step up the ladder halves your RTO and doubles your bill. So match the strategy to the tier. Not everything deserves active-active, and an internal wiki certainly doesn't.</p>
<p>On paper you're done. In a drill, this is where the surprises begin.</p>`,
        he: `<p>האסטרטגיות בנויות כמו סולם. בכל שלב חלק גדול יותר מהמערכת כבר רץ ב-region של ה-DR לפני שמשהו קרה, אז ההתאוששות מהירה יותר והחשבון גבוה יותר:</p>
<table><tr><th>אסטרטגיה</th><th>מה רץ ב-region של ה-DR</th><th>RPO</th><th>RTO</th><th>עלות</th></tr>
<tr><td>Backup &amp; restore</td><td>כלום; רק גיבויים שהועתקו לשם</td><td>שעות (הגיבוי האחרון)</td><td>שעות עד יום+</td><td>$</td></tr>
<tr><td>Pilot light</td><td>הדאטה משוכפל live; תשתית הליבה מוגדרת אבל ב-scale אפס/כבויה</td><td>שניות-דקות</td><td>עשרות דקות</td><td>$$</td></tr>
<tr><td>Warm standby</td><td>כל ה-stack רץ בגודל מוקטן</td><td>שניות</td><td>דקות (scale up + מעבר)</td><td>$$$</td></tr>
<tr><td>Multi-site active-active</td><td>כל ה-stack מגיש טראפיק חי</td><td>~0 (או שניות)</td><td>~0 עד שניות</td><td>$$$$</td></tr></table>
<p>השתיים האמצעיות הן אלה שמתבלבלים ביניהן. <strong>Pilot light</strong> נקראת על שם הלהבה הקטנה בדוד גז. ה-replica של ה-DB רץ ומסונכרן, וכל השאר (שרתי אפליקציה, LBs) קיים כ-Terraform ו-AMIs, מוכן לעלייה. ב-<strong>warm standby</strong> הכל כבר רץ, בנגיד 10-20% מהקיבולת. ב-failover עושים scale up ומעבירים DNS.</p>
<p>ב-<strong>active-active</strong> שני ה-regions מקבלים טראפיק כל הזמן. החלק הכי קשה שם הוא הדאטה, כי כתיבות בכמה regions (multi-region) צריכות טיפול בקונפליקטים, או חלוקה של המשתמשים בין ה-regions.</p>
<p>ככלל אצבע גס, כל שלב בסולם מוריד את ה-RTO בחצי ומכפיל את החשבון. אז תתאים את האסטרטגיה ל-tier. לא לכל דבר מגיע active-active, ובטח לא ל-wiki פנימי.</p>
<p>על הנייר סיימת. בתרגיל, כאן מתחילות ההפתעות.</p>`
      }
    },
    {
      h: { en: "The small things that stop a recovery", he: "הדברים הקטנים שעוצרים שחזור" },
      body: {
        en: `<p>Teams replicate the database perfectly, and then discover during the drill that the DR region can't start. Something small was missing. Go over this list with your own system in mind:</p>
<ul>
<li><strong>DNS</strong>: is the TTL low enough (e.g., 60 s, not 86400)? Who has access to change it? Is the DNS provider itself in the failed region?</li>
<li><strong>IAM / identity</strong>: roles, SSO, and break-glass accounts that work when your IdP is down.</li>
<li><strong>Secrets & keys</strong>: is Vault or Secrets Manager replicated? KMS keys are regional, so backups encrypted with a key that exists only in the dead region can't be read.</li>
<li><strong>Container images & artifacts</strong>: is your registry replicated, or does it live only in us-east-1?</li>
<li><strong>Quotas</strong>: the default vCPU limits of the DR region may be too low to launch your fleet.</li>
<li><strong>Third parties</strong>: IP allow-lists at the payment provider, partner VPNs, certificates pinned to the IPs of the old region.</li>
<li><strong>CI/CD and monitoring</strong>: if the deploy pipeline and the dashboards lived in the failed region, you're flying blind.</li>
</ul>
<p>Each of these is easy to fix on a normal day and nearly impossible to fix during the disaster.</p>
<blockquote>⚠️ Production tip: keep the runbook somewhere that survives the disaster, and not only in the wiki hosted in the region that just burned down. A printed or PDF copy is not paranoid.</blockquote>`,
        he: `<p>צוותים משכפלים את ה-DB בצורה מושלמת, ואז מגלים בתרגיל שה-region של ה-DR לא מצליח לעלות. משהו קטן היה חסר. עבור על הרשימה הזאת עם המערכת שלך בראש:</p>
<ul>
<li><strong>DNS</strong>: ה-TTL מספיק נמוך (נגיד 60 שניות, לא 86400)? למי יש גישה לשנות אותו? אולי ספק ה-DNS עצמו נמצא ב-region שנפל?</li>
<li><strong>IAM / identity</strong>: roles, SSO, וחשבונות break-glass שעובדים כשה-IdP שלך למטה.</li>
<li><strong>Secrets ומפתחות</strong>: ה-Vault או ה-Secrets Manager משוכפל? מפתחות KMS הם אזוריים, אז אי אפשר לקרוא גיבויים שהוצפנו עם מפתח שקיים רק ב-region המת.</li>
<li><strong>Container images וארטיפקטים</strong>: ה-registry משוכפל, או שהוא חי רק ב-us-east-1?</li>
<li><strong>Quotas</strong>: מגבלות ה-vCPU הדיפולטיות ב-region של ה-DR עלולות להיות נמוכות מדי בשביל להרים את הצי שלך.</li>
<li><strong>צד שלישי</strong>: IP allow-lists אצל ספק התשלומים, VPNs לשותפים, תעודות שקשורות ל-IPs של ה-region הישן.</li>
<li><strong>CI/CD ומוניטורינג</strong>: אם ה-deploy pipeline והדשבורדים חיו ב-region שנפל, אתה טס עיוור.</li>
</ul>
<p>כל אחד מאלה קל לתיקון ביום רגיל, וכמעט בלתי אפשרי לתיקון באמצע האסון.</p>
<blockquote>⚠️ טיפ לפרודקשן: תשמור את ה-runbook במקום ששורד את האסון, ולא רק ב-wiki שמתארח ב-region שהרגע נשרף. עותק PDF או מודפס זו לא פרנויה.</blockquote>`
      }
    },
    {
      h: { en: "Prove it, and assume someone wants to stop you", he: "להוכיח את זה, ולהניח שמישהו רוצה לעצור אותך" },
      body: {
        en: `<p><strong>A backup you haven't restored is a rumor.</strong> So run DR drills, also called game days: a full region failover at least yearly, and a restore of a DB from backup into a fresh environment quarterly. Time each step. The numbers you measure are your <em>real</em> RTO and RPO, whatever the document says.</p>
<p>Write down what you did as a <strong>runbook</strong>: who declares the disaster, the exact commands, how to verify, and how to fail <em>back</em> afterwards. The way back is often forgotten, and it's harder.</p>
<p><strong>Ransomware</strong> changes the picture, because now somebody is working against you. Assume that the attacker has your admin credentials and will delete or encrypt the backups first. Replication doesn't help. It copies the encrypted data faithfully, just as it copied the deletion at 16:50. What helps is this:</p>
<ul>
<li><strong>Immutable backups</strong>: S3 Object Lock (compliance mode), Azure immutable blob storage, WORM tape. Even root can't delete them before the retention ends.</li>
<li>A <strong>logically air-gapped</strong> copy, in a separate account with separate credentials.</li>
<li>The <strong>3-2-1 rule</strong> (3 copies, 2 media, 1 off-site), extended to 3-2-1-1-0: +1 immutable or offline, and 0 errors when you verify the restore.</li>
<li>Retention that is long enough. Attackers often sit quietly for weeks, so a 7-day retention may hold only backups that are already compromised.</li>
</ul>
<p>Now replay 16:50 with a plan. "How much did we lose?" Up to the last point you can restore to, a number you chose. "When are we back?" In the time the last drill took. Neither answer is pleasant, but both are true, and the CEO can work with them.</p>
<p>Read next how the backups themselves are built, in <a href="#/lesson/db-backups">Backups, PITR and Restores</a>, and how to plan a drill people learn from, in <a href="#/lesson/rel-dr-drills">DR Drills and Game Days</a>.</p>`,
        he: `<p><strong>גיבוי שלא שחזרת ממנו הוא שמועה.</strong> אז תריץ תרגילי DR, שנקראים גם game days: לפחות פעם בשנה failover מלא של region, וכל רבעון שחזור DB מגיבוי לסביבה חדשה. תמדוד זמן לכל שלב. המספרים שמדדת הם ה-RTO וה-RPO <em>האמיתיים</em> שלך, לא משנה מה כתוב במסמך.</p>
<p>את מה שעשית תכתוב בתור <strong>runbook</strong>: מי מכריז על אסון, הפקודות המדויקות, איך מוודאים, ואיך עושים fail <em>back</em> אחר כך. את הדרך חזרה בדרך כלל שוכחים, והיא קשה יותר.</p>
<p><strong>Ransomware</strong> משנה את התמונה, כי עכשיו מישהו עובד נגדך. תניח שלתוקף יש את ה-credentials של האדמין, ושהוא ימחק או יצפין קודם כל את הגיבויים. Replication לא עוזר. הוא מעתיק בנאמנות את הדאטה המוצפן, בדיוק כמו שהעתיק את המחיקה ב-16:50. מה שעוזר הוא זה:</p>
<ul>
<li><strong>גיבויים immutable</strong>: S3 Object Lock (compliance mode), Azure immutable blob storage, קלטות WORM. אפילו root לא יכול למחוק אותם לפני שה-retention נגמר.</li>
<li>עותק <strong>מבודד לוגית (air-gapped)</strong>, בחשבון נפרד עם credentials נפרדים.</li>
<li>חוק ה-<strong>3-2-1</strong> (3 עותקים, 2 סוגי מדיה, 1 off-site), ובגרסה המורחבת 3-2-1-1-0: +1 immutable או offline, ו-0 שגיאות בבדיקת השחזור.</li>
<li>Retention ארוך מספיק. תוקפים יושבים לפעמים בשקט שבועות, אז retention של 7 ימים עלול להכיל רק גיבויים שכבר נפרצו.</li>
</ul>
<p>עכשיו נריץ מחדש את 16:50, הפעם עם תוכנית. "כמה איבדנו?" עד הנקודה האחרונה שאפשר לשחזר אליה, מספר שאתה בחרת. "מתי אנחנו חוזרים?" תוך הזמן שלקח התרגיל האחרון. אף אחת מהתשובות לא נעימה, אבל שתיהן נכונות, והמנכ"ל יכול לעבוד איתן.</p>
<p>בהמשך אפשר לקרוא איך בונים את הגיבויים עצמם, בשיעור על <a href="#/lesson/db-backups">גיבויים, PITR ושחזורים</a>, ואיך מתכננים תרגיל שלומדים ממנו, בשיעור על <a href="#/lesson/rel-dr-drills">תרגילי DR ו-game days</a>.</p>`
      }
    }
  ],
  diagram: `  last backup         DISASTER                 back online
      |                    |                         |
 -----o====================X=========================o----> t
      |<------ RPO ------->|<--------- RTO --------->|
        (data you lose)        (time you're down)

 Ladder:  Backup&Restore -> Pilot Light -> Warm Standby -> Active-Active
 RTO:       hours+            10s of min      minutes        ~0
 Cost:        $                 $$              $$$          $$$$`,
  handsOn: [
    {
      cmd: "aws s3api put-object-lock-configuration --bucket my-backups --object-lock-configuration 'ObjectLockEnabled=Enabled,Rule={DefaultRetention={Mode=COMPLIANCE,Days=30}}'",
      what: { en: "Make backups immutable for 30 days with S3 Object Lock in compliance mode (enable Object Lock on the bucket first, when you create it or later; it needs versioning).", he: "הופך גיבויים ל-immutable ל-30 יום עם S3 Object Lock ב-compliance mode (קודם מפעילים Object Lock על ה-bucket, ביצירה או אחר כך; צריך גם versioning)." }
    },
    {
      cmd: "pg_dump -Fc mydb > mydb.dump && createdb restore_test && time pg_restore -d restore_test mydb.dump",
      what: { en: "Back up and actually restore a Postgres DB, timing the restore — that's a mini DR drill.", he: "גבה ושחזר בפועל DB של Postgres, עם מדידת זמן השחזור — זה מיני תרגיל DR." }
    },
    {
      cmd: "dig +noall +answer api.example.com",
      what: { en: "Check the TTL on your DNS record — a 1-day TTL means failover via DNS takes up to a day for some clients.", he: "תבדוק את ה-TTL של רשומת ה-DNS — TTL של יום אומר ש-failover דרך DNS ייקח עד יום אצל חלק מהלקוחות." }
    }
  ],
  mnemonic: {
    en: "RPO = Point = how far back (data). RTO = Time = how long forward (downtime). Ladder: \"Backups Prefer Warm Activities\" — Backup, Pilot light, Warm standby, Active-active.",
    he: "RPO = Point = כמה אחורה (דאטה). RTO = Time = כמה זמן קדימה (השבתה). הסולם: \"Backups Prefer Warm Activities\" — Backup, Pilot light, Warm standby, Active-active."
  },
  pitfalls: [
    { en: "Never testing restores. Backups silently failing for months (expired credentials, full disk) is extremely common.", he: "לא לבדוק שחזורים אף פעם. גיבויים שנכשלים בשקט במשך חודשים (credentials שפגו, דיסק מלא) זה דבר נפוץ מאוד." },
    { en: "Treating replication as backup. A DROP TABLE or ransomware encryption replicates to the replica in milliseconds.", he: "להתייחס ל-replication כאל גיבוי. DROP TABLE או הצפנה של ransomware משתכפלים ל-replica תוך מילישניות." },
    { en: "Forgetting regional dependencies: KMS keys, container registry, secrets, IAM, DNS, service quotas in the DR region.", he: "לשכוח תלויות אזוריות: מפתחות KMS, container registry, secrets, IAM, DNS, quotas ב-region של ה-DR." },
    { en: "No fail-back plan. After a failover you're running single-region in the DR site, often with reduced capacity — returning is a second migration.", he: "אין תוכנית fail-back. אחרי failover אתה רץ על region יחיד באתר ה-DR, לרוב עם קיבולת מוקטנת — החזרה היא מיגרציה שנייה." }
  ],
  interview: [
    {
      q: { en: "Explain RPO and RTO with an example, and how each one is reduced.", he: "תסביר RPO ו-RTO עם דוגמה, ואיך מקטינים כל אחד." },
      a: { en: "If backups run nightly at 02:00 and the DB is destroyed at 17:00, you lose 15 hours of data (RPO) and, if restore + verification takes 4 hours, RTO is 4 hours. RPO is reduced with more frequent backups, continuous WAL/binlog archiving (point-in-time recovery) or replication. RTO is reduced with pre-provisioned infra (pilot light, warm standby), automation, rehearsed runbooks and low DNS TTLs.", he: "אם גיבויים רצים כל לילה ב-02:00 וה-DB נהרס ב-17:00, מאבדים 15 שעות דאטה (RPO), ואם שחזור + וידוא לוקחים 4 שעות, ה-RTO הוא 4 שעות. RPO מקטינים עם גיבויים תכופים יותר, ארכוב רציף של WAL/binlog (point-in-time recovery) או replication. RTO מקטינים עם תשתית מוכנה מראש (pilot light, warm standby), אוטומציה, runbooks מתורגלים ו-TTL נמוך ב-DNS." }
    },
    {
      q: { en: "How do you protect backups against ransomware?", he: "איך מגינים על גיבויים מפני ransomware?" },
      a: { en: "Assume the attacker has admin access. Use immutable storage (S3 Object Lock compliance mode / WORM), store a copy in a separate account with separate credentials and MFA (logical air gap), keep retention long enough to predate a dormant intrusion, and regularly test restores. Replication alone is not protection.", he: "להניח שלתוקף יש גישת אדמין. להשתמש באחסון immutable (S3 Object Lock ב-compliance mode / WORM), לשמור עותק בחשבון נפרד עם credentials ו-MFA נפרדים (air gap לוגי), להחזיק retention מספיק ארוך כדי שיקדים חדירה רדומה, ולבדוק שחזורים באופן קבוע. Replication לבד הוא לא הגנה." }
    },
    {
      q: { en: "When would you choose pilot light over warm standby?", he: "מתי היית בוחר pilot light על פני warm standby?" },
      a: { en: "When the business accepts an RTO of tens of minutes to an hour but needs low RPO: keep data continuously replicated (cheap) while compute is off and defined in IaC. Warm standby costs more because compute runs 24/7, and is justified when RTO must be a few minutes.", he: "כשהביזנס מקבל RTO של עשרות דקות עד שעה אבל צריך RPO נמוך: הדאטה משוכפל ברציפות (זול) וה-compute כבוי ומוגדר ב-IaC. Warm standby עולה יותר כי ה-compute רץ 24/7, והוא מוצדק כשה-RTO חייב להיות כמה דקות." }
    }
  ],
  quiz: [
    {
      q: { en: "Backups run every 6 hours. Async replication to another region lags by ~10 seconds. A region is destroyed. What's your effective RPO (using the replica)?", he: "גיבויים רצים כל 6 שעות. Replication אסינכרוני ל-region אחר עם lag של ~10 שניות. ה-region נהרס. מה ה-RPO בפועל (עם ה-replica)?" },
      options: [
        { en: "~10 seconds", he: "~10 שניות" },
        { en: "6 hours", he: "6 שעות" },
        { en: "0", he: "0" },
        { en: "Equal to the RTO", he: "שווה ל-RTO" }
      ],
      answer: 0,
      explain: { en: "RPO is the data you lose: whatever hadn't replicated yet, ~10 s. Backups would matter for logical corruption, where the replica is also corrupted.", he: "RPO זה הדאטה שאתה מאבד: מה שעוד לא שוכפל, ~10 שניות. הגיבויים היו רלוונטיים להשחתה לוגית, שבה גם ה-replica מושחתת." }
    },
    {
      q: { en: "Which DR strategy keeps data replicated live but leaves application servers turned off until a disaster?", he: "איזו אסטרטגיית DR שומרת את הדאטה משוכפל live אבל משאירה את שרתי האפליקציה כבויים עד לאסון?" },
      options: [
        { en: "Backup & restore", he: "Backup & restore" },
        { en: "Pilot light", he: "Pilot light" },
        { en: "Warm standby", he: "Warm standby" },
        { en: "Active-active", he: "Active-active" }
      ],
      answer: 1,
      explain: { en: "Pilot light = the core (data) is 'lit', the rest is ready to ignite. Warm standby already runs a scaled-down full stack.", he: "Pilot light = הליבה (דאטה) 'דולקת', השאר מוכן להצתה. Warm standby כבר מריץ stack מלא בגודל מוקטן." }
    },
    {
      q: { en: "Why doesn't database replication protect against ransomware?", he: "למה replication של DB לא מגן מפני ransomware?" },
      options: [
        { en: "Replicas are always in the same AZ", he: "Replicas תמיד באותו AZ" },
        { en: "Ransomware can't reach replicas", he: "Ransomware לא מגיע ל-replicas" },
        { en: "Encrypted/deleted data is replicated faithfully to the replica", he: "דאטה מוצפן/נמחק משוכפל בנאמנות ל-replica" },
        { en: "Replication is too slow", he: "Replication איטי מדי" }
      ],
      answer: 2,
      explain: { en: "Replication copies every change, good or evil. You need point-in-time, immutable, isolated backups.", he: "Replication מעתיק כל שינוי, טוב או רע. צריך גיבויים point-in-time, immutable ומבודדים." }
    },
    {
      q: { en: "During a DR drill, the app in the DR region can't decrypt the restored database. Most likely cause?", he: "בתרגיל DR, האפליקציה ב-region של ה-DR לא מצליחה לפענח את ה-DB המשוחזר. הסיבה הכי סבירה?" },
      options: [
        { en: "DNS TTL too high", he: "TTL של DNS גבוה מדי" },
        { en: "The KMS key used for encryption exists only in the primary region", he: "מפתח ה-KMS ששימש להצפנה קיים רק ב-region הראשי" },
        { en: "The RTO was exceeded", he: "חרגו מה-RTO" },
        { en: "The load balancer health check failed", he: "ה-health check של ה-Load Balancer נכשל" }
      ],
      answer: 1,
      explain: { en: "KMS keys are regional. Use multi-region keys or re-encrypt copies with a key in the DR region — a classic forgotten dependency.", he: "מפתחות KMS הם אזוריים. צריך multi-region keys או להצפין מחדש את העותקים עם מפתח ב-region של ה-DR — תלות קלאסית ששוכחים." }
    }
  ],
  playground: "dr",
  related: ["db-backups", "db-replication", "cloud-regions-azs", "rel-ha"]
});

INFRA.lessons.push({
  id: "rel-incident-management",
  track: "reliability",
  order: 5,
  icon: "🚨",
  level: 2,
  minutes: 14,
  title: { en: "Incident Management & Postmortems", he: "ניהול אירועים ו-Postmortems" },
  tldr: {
    en: "When things break: declare early, assign an Incident Commander, mitigate first (rollback, failover) and find the root cause later, communicate on a clock, then write a blameless postmortem with real action items.",
    he: "כשמשהו נשבר: מכריזים מוקדם, ממנים Incident Commander, קודם mitigate (rollback, failover) ורק אחר כך מחפשים root cause, מתקשרים לפי שעון, ואז כותבים postmortem בלי האשמות עם action items אמיתיים."
  },
  intro: {
    en: `<p>Eleven people are on the call. Three are restarting different services. Two are discussing a theory about DNS. Someone from sales asks, for the fourth time, whether there's an update. After forty minutes the errors stop, and nobody knows which of the restarts did it.</p>
<p>All of them are good engineers. What was missing is not knowledge but order: who decides, what we do first, and who talks to the outside world.</p>
<p>In this lesson you'll learn that order. You'll know how to rate an incident, split the roles, stop the damage before you understand it, write a postmortem that changes something, and measure whether you're getting better.</p>`,
    he: `<p>אחד עשר אנשים בשיחה. שלושה עושים restart לשירותים שונים. שניים מתווכחים על תיאוריה לגבי DNS. מישהו מהמכירות שואל בפעם הרביעית אם יש עדכון. אחרי ארבעים דקות השגיאות נפסקות, ואף אחד לא יודע איזה מה-restarts פתר את זה.</p>
<p>כולם מהנדסים טובים. מה שהיה חסר הוא לא ידע אלא סדר: מי מחליט, מה עושים קודם, ומי מדבר עם העולם בחוץ.</p>
<p>בשיעור הזה תלמד את הסדר הזה. תדע לדרג אירוע, לחלק תפקידים, לעצור את הנזק לפני שהבנת אותו, לכתוב postmortem שמשנה משהו, ולמדוד אם אתם משתפרים.</p>`
  },
  analogy: {
    en: "A fire brigade. The commander on site doesn't hold a hose — they coordinate. Firefighters first put out the fire (mitigate) and only afterwards does the investigator figure out it was the toaster (root cause). Nobody fires the toaster's owner; they change building codes so toasters can't burn houses down again (blameless, systemic fixes).",
    he: "מכבי אש. המפקד בשטח לא מחזיק זרנוק — הוא מתאם. הכבאים קודם מכבים את השריפה (mitigate), ורק אחר כך החוקר מגלה שזה היה הטוסטר (root cause). אף אחד לא מפטר את בעל הטוסטר; משנים את תקנות הבנייה כדי שטוסטרים לא יוכלו לשרוף בתים שוב (blameless, תיקונים מערכתיים)."
  },
  sections: [
    {
      h: { en: "How bad is it? One word that everybody understands", he: "כמה זה חמור? מילה אחת שכולם מבינים" },
      body: {
        en: `<p>The first decision in an incident is its severity, because it determines who gets woken up and how loudly you communicate. Define it by <em>customer impact</em>, not by how scary the graph looks:</p>
<table><tr><th>Sev</th><th>Meaning</th><th>Example</th><th>Response</th></tr>
<tr><td>SEV1</td><td>Critical, broad customer impact</td><td>Checkout down for everyone; data loss; security breach</td><td>Page now, IC + war room, exec + status page updates every 30 min</td></tr>
<tr><td>SEV2</td><td>Major degradation or subset of users</td><td>EU users get 30% errors; search very slow</td><td>Page now, IC, status page</td></tr>
<tr><td>SEV3</td><td>Minor, workaround exists</td><td>Export to CSV broken</td><td>Business hours ticket</td></tr>
<tr><td>SEV4</td><td>Cosmetic / no customer impact</td><td>Internal dashboard typo</td><td>Backlog</td></tr></table>
<p>The table works because it's written before the incident. At 3 AM nobody should have to argue about whether "search is very slow" is serious. It says SEV2, so page now.</p>
<blockquote>💡 Real world: declare early, downgrade later. A SEV2 that turns out to be a SEV4 costs a few people 15 minutes. Under-declaring a real SEV1 costs hours of disorganized firefighting, and customer trust.</blockquote>
<p>You've declared, and people are joining the call. Now each of them needs a job.</p>`,
        he: `<p>ההחלטה הראשונה באירוע היא ה-severity, כי היא קובעת את מי מעירים ובאיזו עוצמה מתקשרים. תגדיר אותה לפי <em>השפעה על לקוחות</em>, לא לפי כמה מפחיד הגרף נראה:</p>
<table><tr><th>Sev</th><th>משמעות</th><th>דוגמה</th><th>תגובה</th></tr>
<tr><td>SEV1</td><td>קריטי, השפעה רחבה על לקוחות</td><td>Checkout למטה לכולם; אובדן דאטה; פריצת אבטחה</td><td>Page מיידי, IC + war room, עדכוני הנהלה ו-status page כל 30 דקות</td></tr>
<tr><td>SEV2</td><td>פגיעה משמעותית או חלק מהמשתמשים</td><td>למשתמשים באירופה 30% שגיאות; החיפוש איטי מאוד</td><td>Page מיידי, IC, status page</td></tr>
<tr><td>SEV3</td><td>קטן, יש workaround</td><td>ייצוא ל-CSV שבור</td><td>טיקט בשעות העבודה</td></tr>
<tr><td>SEV4</td><td>קוסמטי / בלי השפעה על לקוחות</td><td>טעות כתיב בדשבורד פנימי</td><td>Backlog</td></tr></table>
<p>הטבלה עובדת כי כתבו אותה לפני האירוע. ב-3 בלילה אף אחד לא צריך להתווכח אם "החיפוש איטי מאוד" זה רציני. כתוב SEV2, אז שולחים page עכשיו.</p>
<blockquote>💡 מהשטח: תכריז מוקדם, תוריד דרגה אחר כך. SEV2 שמתברר כ-SEV4 עולה רבע שעה של כמה אנשים. להכריז נמוך על SEV1 אמיתי עולה שעות של כיבוי שריפות לא מאורגן, ואמון של לקוחות.</blockquote>
<p>הכרזת, ואנשים מצטרפים לשיחה. עכשיו כל אחד מהם צריך תפקיד.</p>`
      }
    },
    {
      h: { en: "Who does what on the call", he: "מי עושה מה בשיחה" },
      body: {
        en: `<p>Remember the eleven people. Four roles would have been enough to turn them into a team.</p>
<ul>
<li>The <strong>Incident Commander (IC)</strong> runs the incident: makes decisions, assigns tasks, keeps time. The IC does <em>not</em> debug. It can be anyone who was trained, not necessarily the most senior person.</li>
<li>The <strong>Ops / subject-matter leads</strong> have their hands on the keyboard. They investigate, and carry out the mitigations that the IC approves.</li>
<li>The <strong>Communications lead</strong> handles the status page, customer support and the execs, and shields the responders from "any update??" pings.</li>
<li>The <strong>Scribe</strong> writes every finding and action with a timestamp in the incident channel. It's gold for the postmortem, and it's how you'd know which restart helped.</li>
</ul>
<p>The incident itself moves through fixed stages: <strong>detect</strong> (an alert or a customer) → <strong>declare</strong> (a severity, a channel such as #inc-1234, a bridge) → <strong>assess</strong> (what's the impact? what changed recently?) → <strong>mitigate</strong> → <strong>monitor</strong> (did it really recover?) → <strong>resolve</strong> → <strong>postmortem</strong>.</p>
<p>Inside those stages the IC runs short loops: "What do we know? What are we trying? Who's doing it? Next update in 15 minutes." If you ever have to run a call and don't know what to say, say these four sentences.</p>
<blockquote>⚠️ Production tip: the first question in every incident is "What changed?" Deploys, config pushes, feature flag flips, cert expiries, traffic spikes. Most incidents are caused by changes.</blockquote>`,
        he: `<p>זכור את אחד עשר האנשים. ארבעה תפקידים היו מספיקים כדי להפוך אותם לצוות.</p>
<ul>
<li>ה-<strong>Incident Commander (IC)</strong> מנהל את האירוע: מקבל החלטות, מחלק משימות, שומר על הזמן. הוא <em>לא</em> מדבג. זה יכול להיות כל מי שעבר הכשרה, לא בהכרח הכי בכיר.</li>
<li>ה-<strong>Ops / מובילים מקצועיים</strong> הם הידיים על המקלדת. הם חוקרים, ומבצעים את ה-mitigations שה-IC מאשר.</li>
<li>ה-<strong>Communications lead</strong> מטפל ב-status page, בתמיכה ובהנהלה, ומגן על הצוות מפינגים של "יש עדכון??".</li>
<li>ה-<strong>Scribe</strong> כותב כל ממצא וכל פעולה עם timestamp בערוץ האירוע. זה זהב בשביל ה-postmortem, וככה היית יודע איזה restart עזר.</li>
</ul>
<p>האירוע עצמו עובר בשלבים קבועים: detect (התראה או לקוח) ← declare (קובעים sev, פותחים ערוץ כמו #inc-1234 ו-bridge) ← assess (מה ההשפעה? מה השתנה לאחרונה?) ← mitigate ← monitor (באמת התאושש?) ← resolve ← postmortem.</p>
<p>בתוך השלבים האלה ה-IC מריץ לולאות קצרות: "מה אנחנו יודעים? מה מנסים? מי עושה? עדכון הבא בעוד 15 דקות." אם תצטרך פעם לנהל שיחה כזאת ולא תדע מה להגיד, תגיד את ארבעת המשפטים האלה.</p>
<blockquote>⚠️ טיפ לפרודקשן: השאלה הראשונה בכל אירוע היא "מה השתנה?" deploys, config pushes, הדלקה של feature flag, תעודה שפגה, קפיצת טראפיק. רוב האירועים נגרמים משינויים.</blockquote>`
      }
    },
    {
      h: { en: "Stop the bleeding, then look for the cause", he: "קודם עוצרים את הדימום, אחר כך מחפשים סיבה" },
      body: {
        en: `<p>Engineers want to understand. During an incident that instinct works against you. Your job is to <strong>stop the bleeding</strong>, and root cause analysis while customers are down is a luxury. These are the standard mitigations, roughly in order of preference:</p>
<ol>
<li><strong>Roll back</strong> the last deploy or config change, even if you're "pretty sure it's not that".</li>
<li><strong>Turn off the feature flag</strong>.</li>
<li><strong>Fail over</strong> to another AZ, region or replica.</li>
<li><strong>Scale up / out</strong> to buy headroom.</li>
<li><strong>Shed load</strong>: rate-limit, disable non-critical features, serve stale cache.</li>
<li><strong>Restart</strong>. It's not elegant, but it works surprisingly often.</li>
</ol>
<p>The order isn't random. At the top are the steps that undo a change and are easy to reverse, and at the bottom the ones that may destroy evidence. So before a restart, grab a heap dump, logs, or the output of <code>kubectl describe</code>, so that the postmortem has data.</p>
<p>Meanwhile, the outside world is waiting. Post on the <strong>status page</strong> within ~10-15 minutes of declaring, even if you know little: "We're investigating elevated errors on checkout. Next update in 30 minutes." Acknowledge the problem, give a time for the next update, and keep that promise. Silence is what makes customers angry.</p>
<p>The errors have stopped. For many teams the story ends here, and so it happens again.</p>`,
        he: `<p>מהנדסים רוצים להבין. באמצע אירוע האינסטינקט הזה עובד נגדך. התפקיד שלך הוא <strong>לעצור את הדימום</strong>, וניתוח root cause כשהלקוחות למטה הוא מותרות. אלה ה-mitigations הסטנדרטיים, בערך לפי סדר עדיפות:</p>
<ol>
<li><strong>Rollback</strong> ל-deploy או לשינוי ה-config האחרון, גם אם אתה "די בטוח שזה לא זה".</li>
<li><strong>לכבות את ה-feature flag</strong>.</li>
<li><strong>Failover</strong> ל-AZ, ל-region או ל-replica אחר.</li>
<li><strong>Scale up / out</strong> כדי לקנות headroom.</li>
<li><strong>Load shedding</strong>: rate-limit, לכבות פיצ'רים לא קריטיים, להגיש cache ישן.</li>
<li><strong>Restart</strong>. זה לא אלגנטי, אבל עובד בתדירות מפתיעה.</li>
</ol>
<p>הסדר לא אקראי. למעלה נמצאים הצעדים שמבטלים שינוי וקל לחזור מהם, ולמטה אלה שעלולים להשמיד ראיות. לכן לפני restart תשלוף heap dump, לוגים או את הפלט של <code>kubectl describe</code>, כדי של-postmortem יהיה דאטה.</p>
<p>בינתיים העולם בחוץ מחכה. תפרסם ב-<strong>status page</strong> תוך ~10-15 דקות מההכרזה, גם אם אתה יודע מעט: "We're investigating elevated errors on checkout. Next update in 30 minutes." תכיר בבעיה, תן זמן לעדכון הבא, ותעמוד בהבטחה. השתיקה היא מה שמעצבן לקוחות.</p>
<p>השגיאות נפסקו. אצל הרבה צוותים הסיפור נגמר כאן, ולכן הוא קורה שוב.</p>`
      }
    },
    {
      h: { en: "A postmortem that changes something", he: "לכתוב postmortem שמשנה משהו" },
      body: {
        en: `<p>A postmortem is worth writing only if people tell the truth in it. That's why it's <strong>blameless</strong>. The word doesn't mean "no accountability". It means you assume that people acted reasonably with the information and tools they had. If one engineer could delete prod with a typo, the bug is the system that allowed it. Blame makes people hide information, and hidden information repeats incidents.</p>
<p>A good template has these parts:</p>
<ul>
<li><strong>Summary</strong>: 2-3 sentences.</li>
<li><strong>Impact</strong>: duration, % of users affected, failed requests, revenue, error budget consumed.</li>
<li><strong>Timeline</strong> (UTC): first trigger, detection, declaration, mitigation, resolution.</li>
<li><strong>Root cause & contributing factors</strong>: usually several. The bug, the missing test, the alert that didn't fire, the runbook that was outdated.</li>
<li><strong>5 whys</strong>: keep asking "why" until you get from the trigger to the systemic causes.</li>
<li><strong>What went well / what went poorly / where we got lucky</strong>.</li>
<li><strong>Action items</strong>: each with an owner, a priority and a due date, tracked in the real backlog. Prefer "prevent or detect automatically" over "be more careful".</li>
</ul>
<p>The 5 whys are easier to understand from an example. Notice how far the last answer is from the first one:</p>
<blockquote>💡 Real world: checkout is down. Why? DB connections were exhausted. Why? New code opened a connection per request. Why? The pool config wasn't applied in the new service. Why? The service template has no default pool. Why? There's no standard library for DB access. → Action: a shared DB client with pooling, and a load test in CI.</blockquote>
<p>A fix at the first "why" would have been "restart the DB". A fix at the last one protects every service you'll ever create.</p>`,
        he: `<p>שווה לכתוב postmortem רק אם אנשים מספרים בו את האמת. לכן הוא <strong>blameless</strong>, בלי האשמות. המילה לא אומרת "בלי אחריות". היא אומרת שמניחים שאנשים פעלו באופן סביר לפי המידע והכלים שהיו להם. אם מהנדס אחד יכול למחוק את הפרודקשן עם טעות הקלדה, הבאג הוא במערכת שאפשרה את זה. האשמות גורמות לאנשים להסתיר מידע, ומידע מוסתר גורם לאירועים לחזור.</p>
<p>בתבנית טובה יש את החלקים האלה:</p>
<ul>
<li><strong>Summary</strong>: 2-3 משפטים.</li>
<li><strong>Impact</strong>: משך, % המשתמשים שהושפעו, בקשות שנכשלו, הכנסות, כמה error budget נצרך.</li>
<li><strong>Timeline</strong> (UTC): הטריגר הראשון, זיהוי, הכרזה, mitigation, פתרון.</li>
<li><strong>Root cause ו-contributing factors</strong>: לרוב יש כמה. הבאג, הטסט שחסר, ההתראה שלא קפצה, ה-runbook שלא היה מעודכן.</li>
<li><strong>5 whys</strong>: ממשיכים לשאול "למה" עד שמגיעים מהטריגר לסיבות המערכתיות.</li>
<li><strong>מה עבד טוב / מה עבד רע / איפה היה לנו מזל</strong>.</li>
<li><strong>Action items</strong>: לכל אחד owner, עדיפות ותאריך יעד, במעקב ב-backlog האמיתי. עדיף "למנוע או לזהות אוטומטית" על פני "להיות יותר זהירים".</li>
</ul>
<p>את ה-5 whys קל יותר להבין מדוגמה. שים לב כמה התשובה האחרונה רחוקה מהראשונה:</p>
<blockquote>💡 מהשטח: ה-checkout למטה. למה? נגמרו ה-connections ל-DB. למה? הקוד החדש פתח connection לכל בקשה. למה? הגדרות ה-pool לא הוחלו בשירות החדש. למה? לתבנית השירות אין pool דיפולטי. למה? אין ספרייה סטנדרטית לגישה ל-DB. ← Action: DB client משותף עם pooling, ו-load test ב-CI.</blockquote>
<p>תיקון ב"למה" הראשון היה "לעשות restart ל-DB". תיקון באחרון מגן על כל שירות שתיצור אי פעם.</p>`
      }
    },
    {
      h: { en: "Are we getting better?", he: "אנחנו משתפרים?" },
      body: {
        en: `<p>After a few incidents you'll want to know whether all this helps. Four metrics split the life of an incident into parts, and each part has its own cure:</p>
<table><tr><th>Metric</th><th>Measures</th><th>From → to</th><th>Improve with</th></tr>
<tr><td>MTTD – Mean Time To Detect</td><td>How fast you notice</td><td>Failure starts → alert fires</td><td>SLO/burn-rate alerts, synthetic probes</td></tr>
<tr><td>MTTA – Mean Time To Acknowledge</td><td>How fast a human engages</td><td>Alert → on-call acks</td><td>Sane paging, escalation policies, less alert noise</td></tr>
<tr><td>MTTR – Mean Time To Recover/Restore</td><td>How fast service is back</td><td>Failure starts → recovered</td><td>Fast rollback, runbooks, feature flags, automation</td></tr>
<tr><td>MTBF – Mean Time Between Failures</td><td>How often you break</td><td>Recovery → next failure</td><td>Testing, canaries, removing root causes</td></tr></table>
<p>Now see which part is worth your effort. Availability ≈ MTBF / (MTBF + MTTR). Something that fails every 30 days (720 h) and takes 1 h to recover gives ≈ 99.86%. Cut the MTTR to 6 minutes and you're at ~99.99%, <em>without</em> failing any less often. That's why modern reliability work cares so much about fast recovery, and less about perfect prevention.</p>
<p>One caveat: the "R" is ambiguous (repair / recover / resolve / respond). Define it in your organization, and treat these numbers as a sign of the trend, not as targets that people learn to game.</p>
<p>Let's give the eleven people another chance. One of them says "SEV1, I'm the IC". One rolls back the last deploy, one updates the status page, one writes down the times, and the other seven go back to work. The errors stop after eight minutes, and everyone knows why. You don't need better engineers for that. You need an agreement made in advance.</p>
<p>To make the rollback itself quick and boring, continue to <a href="#/lesson/rel-deployments">Safe Deployment Strategies</a>. For the messages to customers and managers, see <a href="#/lesson/rel-incident-comms">Incident Communication</a>.</p>`,
        he: `<p>אחרי כמה אירועים תרצה לדעת אם כל זה עוזר. ארבע מטריקות מחלקות את חיי האירוע לחלקים, ולכל חלק יש תרופה משלו:</p>
<table><tr><th>מטריקה</th><th>מה מודדת</th><th>מ ← עד</th><th>משפרים עם</th></tr>
<tr><td>MTTD – Mean Time To Detect</td><td>כמה מהר שמים לב</td><td>תחילת הכשל ← ההתראה קופצת</td><td>התראות SLO/burn-rate, synthetic probes</td></tr>
<tr><td>MTTA – Mean Time To Acknowledge</td><td>כמה מהר בן אדם נכנס לתמונה</td><td>התראה ← התורן עושה ack</td><td>Paging שפוי, escalation policies, פחות רעש</td></tr>
<tr><td>MTTR – Mean Time To Recover/Restore</td><td>כמה מהר השירות חוזר</td><td>תחילת הכשל ← התאוששות</td><td>Rollback מהיר, runbooks, feature flags, אוטומציה</td></tr>
<tr><td>MTBF – Mean Time Between Failures</td><td>כמה פעמים נשברים</td><td>התאוששות ← הכשל הבא</td><td>טסטים, canaries, הסרת root causes</td></tr></table>
<p>עכשיו נראה איזה חלק שווה את המאמץ. Availability ≈ MTBF / (MTBF + MTTR). משהו שנופל כל 30 יום (720 שעות) ולוקח לו שעה להתאושש נותן ≈ 99.86%. תוריד את ה-MTTR ל-6 דקות ואתה ב-~99.99%, <em>בלי</em> ליפול פחות. לכן עבודת אמינות מודרנית מתעסקת כל כך בהתאוששות מהירה, ופחות במניעה מושלמת.</p>
<p>הסתייגות אחת: האות "R" דו-משמעית (repair / recover / resolve / respond). תגדיר אותה בארגון שלך, ותתייחס למספרים האלה כסימן למגמה, לא כיעדים שאנשים לומדים "לשחק" איתם.</p>
<p>בוא ניתן לאחד עשר האנשים עוד הזדמנות. אחד מהם אומר "SEV1, אני ה-IC". אחד עושה rollback ל-deploy האחרון, אחד מעדכן את ה-status page, אחד רושם זמנים, ושבעת האחרים חוזרים לעבודה. השגיאות נפסקות אחרי שמונה דקות, וכולם יודעים למה. בשביל זה לא צריך מהנדסים טובים יותר. צריך הסכמה מראש.</p>
<p>כדי שה-rollback עצמו יהיה מהיר ומשעמם, המשך אל <a href="#/lesson/rel-deployments">אסטרטגיות deployment בטוחות</a>. על ההודעות ללקוחות ולמנהלים יש שיעור נפרד, <a href="#/lesson/rel-incident-comms">תקשורת בזמן אירוע</a>.</p>`
      }
    }
  ],
  diagram: `failure   alert     ack       mitigated          resolved      postmortem
   |---------|---------|-------------|------------------|--------------|
   |<-MTTD-->|<-MTTA-->|
   |<---------- MTTR (customer-facing) ------>|
 IC: "What changed? -> rollback -> next update in 15 min"`,
  handsOn: [
    {
      cmd: "kubectl rollout undo deployment/checkout && kubectl rollout status deployment/checkout",
      what: { en: "The #1 mitigation: roll back the last deploy and wait until it's complete.", he: "ה-mitigation מספר 1: rollback ל-deploy האחרון ולחכות שיסתיים." }
    },
    {
      cmd: "kubectl rollout history deployment/checkout",
      what: { en: "Answer 'what changed?' — see recent revisions of a Deployment.", he: "לענות על 'מה השתנה?' — לראות את הגרסאות האחרונות של Deployment." }
    },
    {
      cmd: "git log --since='3 hours ago' --oneline --all",
      what: { en: "List recent changes across branches when hunting for the trigger.", he: "לרשום את השינויים האחרונים בכל ה-branches כשמחפשים את הטריגר." }
    },
    {
      cmd: "node -e \"const mtbf=720, mttr=1; console.log((100*mtbf/(mtbf+mttr)).toFixed(3)+'%')\"",
      what: { en: "Compute availability from MTBF and MTTR (hours); try mttr=0.1.", he: "לחשב availability מ-MTBF ו-MTTR (בשעות); נסה mttr=0.1." }
    }
  ],
  mnemonic: {
    en: "\"Declare, Command, Mitigate, Communicate, Learn\" — DCMCL: \"Don't Cry, Mitigate, Communicate, Learn.\"",
    he: "\"מכריזים, מפקדים, עוצרים דימום, מעדכנים, לומדים\" — או באנגלית: \"Don't Cry, Mitigate, Communicate, Learn.\""
  },
  pitfalls: [
    { en: "Everyone debugging, no one coordinating. Without an IC, three people restart three different things and nobody updates customers.", he: "כולם מדבגים, אף אחד לא מתאם. בלי IC, שלושה אנשים עושים restart לשלושה דברים שונים ואף אחד לא מעדכן לקוחות." },
    { en: "Hunting root cause before mitigating. Rollback first — you can investigate the bad version in staging afterwards.", he: "לחפש root cause לפני mitigation. קודם rollback — אפשר לחקור את הגרסה הרעה ב-staging אחר כך." },
    { en: "Postmortem action items like 'be more careful' or items with no owner/due date. They never get done and the incident repeats.", he: "Action items בפוסטמורטם כמו 'להיות יותר זהירים' או בלי owner/תאריך. הם אף פעם לא מתבצעים והאירוע חוזר." },
    { en: "Blame culture: naming and shaming makes engineers hide mistakes, so you lose the information needed to fix the system.", he: "תרבות של האשמה: להצביע על אשמים גורם למהנדסים להסתיר טעויות, ואז מאבדים את המידע שצריך כדי לתקן את המערכת." }
  ],
  interview: [
    {
      q: { en: "You're on call and checkout error rate jumps to 20% right after a deploy. Walk me through what you do.", he: "אתה תורן וה-error rate של ה-checkout קופץ ל-20% מיד אחרי deploy. תעביר אותי במה שאתה עושה." },
      a: { en: "Ack the page, declare a SEV1/2 and open an incident channel, take or assign IC. Immediately roll back the deploy since it's the most likely trigger — mitigation before diagnosis. Have someone post a status page update. Watch error rates recover, keep evidence (logs, the diff), then resolve and schedule a blameless postmortem with timeline, impact, contributing factors (e.g., why canary didn't catch it), and owned action items.", he: "Ack לפייג', להכריז SEV1/2 ולפתוח ערוץ אירוע, לקחת או למנות IC. מיד rollback ל-deploy כי הוא הטריגר הכי סביר — mitigation לפני אבחון. שמישהו יעדכן את ה-status page. לראות שה-error rate מתאושש, לשמור ראיות (לוגים, ה-diff), ואז לסגור ולקבוע postmortem blameless עם timeline, impact, contributing factors (למשל למה ה-canary לא תפס) ו-action items עם owners." }
    },
    {
      q: { en: "What does 'blameless' mean in a postmortem and why does it matter?", he: "מה המשמעות של 'blameless' בפוסטמורטם ולמה זה חשוב?" },
      a: { en: "It means focusing on systemic causes and assuming good intent: people made reasonable decisions with what they knew. It matters because blame causes people to hide details, and without honest details you can't find the real contributing factors (missing guardrails, bad tooling, unclear runbooks).", he: "זה אומר להתמקד בסיבות מערכתיות ולהניח כוונה טובה: אנשים קיבלו החלטות סבירות לפי מה שידעו. זה חשוב כי האשמה גורמת לאנשים להסתיר פרטים, ובלי פרטים כנים אי אפשר למצוא את ה-contributing factors האמיתיים (חוסר guardrails, כלים גרועים, runbooks לא ברורים)." }
    }
  ],
  quiz: [
    {
      q: { en: "What is the Incident Commander's main job?", he: "מה התפקיד העיקרי של ה-Incident Commander?" },
      options: [
        { en: "Debug the issue personally because they're the most senior", he: "לדבג בעצמו כי הוא הכי בכיר" },
        { en: "Coordinate: make decisions, assign tasks, track time and ensure communication", he: "לתאם: לקבל החלטות, לחלק משימות, לעקוב אחרי הזמן ולוודא תקשורת" },
        { en: "Write the postmortem during the incident", he: "לכתוב את הפוסטמורטם תוך כדי האירוע" },
        { en: "Talk to customers directly on the phone", he: "לדבר עם לקוחות ישירות בטלפון" }
      ],
      answer: 1,
      explain: { en: "The IC coordinates and decides; they deliberately don't debug so someone keeps the big picture. Comms lead handles customers, the postmortem comes after.", he: "ה-IC מתאם ומחליט; הוא בכוונה לא מדבג כדי שמישהו ישמור על התמונה הגדולה. ה-comms lead מטפל בלקוחות, והפוסטמורטם בא אחרי." }
    },
    {
      q: { en: "A service fails every 30 days and takes 1 hour to recover. Which change improves availability the most?", he: "שירות נופל כל 30 יום ולוקח שעה להתאושש. איזה שינוי ישפר את ה-availability הכי הרבה?" },
      options: [
        { en: "Reduce MTTR to 6 minutes", he: "להוריד את ה-MTTR ל-6 דקות" },
        { en: "Increase MTBF to 45 days", he: "להעלות את ה-MTBF ל-45 יום" },
        { en: "Reduce MTTA from 5 to 3 minutes", he: "להוריד את ה-MTTA מ-5 ל-3 דקות" },
        { en: "Write longer postmortems", he: "לכתוב פוסטמורטמים ארוכים יותר" }
      ],
      answer: 0,
      explain: { en: "MTTR 6 min → ~99.99%. MTBF 45 days → ~99.91%. Cutting downtime 10× beats failing 1.5× less often.", he: "MTTR של 6 דקות ← ~99.99%. MTBF של 45 יום ← ~99.91%. לקצר השבתה פי 10 מנצח ליפול פי 1.5 פחות." }
    },
    {
      q: { en: "Which postmortem action item is best?", he: "איזה action item בפוסטמורטם הכי טוב?" },
      options: [
        { en: "Engineers should be more careful when editing configs", he: "מהנדסים צריכים להיות יותר זהירים כשהם עורכים configs" },
        { en: "Dana must review all future config changes", he: "דנה צריכה לעבור על כל שינויי ה-config בעתיד" },
        { en: "Add config schema validation in CI that blocks invalid values (owner: platform team, due: 2 weeks)", he: "להוסיף ולידציית schema ל-config ב-CI שחוסמת ערכים לא תקינים (owner: צוות platform, תוך שבועיים)" },
        { en: "Investigate further", he: "לחקור עוד" }
      ],
      answer: 2,
      explain: { en: "Good action items are systemic, automatic, specific, owned and dated. 'Be careful' and single-human gates don't scale.", he: "Action items טובים הם מערכתיים, אוטומטיים, ספציפיים, עם owner ותאריך. 'להיות זהירים' ו-gate של בן אדם יחיד לא מחזיקים." }
    },
    {
      q: { en: "Errors spike 5 minutes after a config change. You're 'pretty sure' the config isn't the cause. What should you do first?", he: "השגיאות קופצות 5 דקות אחרי שינוי config. אתה 'די בטוח' שה-config לא הסיבה. מה עושים קודם?" },
      options: [
        { en: "Dig into logs until you find the real root cause", he: "לחפור בלוגים עד שמוצאים את ה-root cause האמיתי" },
        { en: "Revert the config change anyway — it's cheap and fast mitigation", he: "להחזיר את שינוי ה-config בכל מקרה — זה mitigation זול ומהיר" },
        { en: "Wait 15 minutes to see if it self-heals", he: "לחכות רבע שעה ולראות אם זה מתרפא לבד" },
        { en: "Scale the database", he: "לעשות scale ל-DB" }
      ],
      answer: 1,
      explain: { en: "Recent changes are the most likely trigger, and reverting is low risk. If errors persist, you've eliminated a suspect in minutes.", he: "שינויים אחרונים הם הטריגר הכי סביר, ו-revert הוא סיכון נמוך. אם השגיאות נמשכות, פסלת חשוד תוך דקות." }
    }
  ],
  related: ["obs-alerting", "rel-error-budgets", "rel-deployments"]
});

INFRA.lessons.push({
  id: "rel-deployments",
  track: "reliability",
  order: 6,
  icon: "🚀",
  level: 2,
  minutes: 14,
  title: { en: "Safe Deployment Strategies", he: "אסטרטגיות Deployment בטוחות" },
  tldr: {
    en: "Most outages are caused by changes, so ship changes in a way that limits blast radius and makes undo instant: rolling, blue/green, canary with metric gates, and feature flags that decouple deploy from release.",
    he: "רוב ההשבתות נגרמות משינויים, אז משחררים שינויים בצורה שמגבילה את ה-blast radius והופכת undo למיידי: rolling, blue/green, canary עם metric gates, ו-feature flags שמפרידים בין deploy ל-release."
  },
  intro: {
    en: `<p>It's Thursday afternoon. The change is one line, the tests are green, and somebody asks, "Should we ship it now, or wait until Sunday?" The room goes quiet. Nobody doubts the code. They remember the last time, when the whole site got the new version at once and going back took forty minutes.</p>
<p>That fear isn't about the code. It's about the way it reaches users: everyone at the same moment, with no quick way back.</p>
<p>Change the way, and the question becomes boring. In this lesson we'll go through the ways to release a version, from the simplest to the most careful. You'll know what each one costs, how fast you can undo it, and why the database is the part that spoils the plan.</p>`,
    he: `<p>יום חמישי אחר הצהריים. השינוי הוא שורה אחת, הטסטים ירוקים, ומישהו שואל: "מעלים עכשיו, או מחכים ליום ראשון?" החדר משתתק. אף אחד לא מפקפק בקוד. כולם זוכרים את הפעם הקודמת, שבה כל האתר קיבל את הגרסה החדשה בבת אחת, והחזרה אחורה לקחה ארבעים דקות.</p>
<p>הפחד הזה לא קשור לקוד. הוא קשור לדרך שבה הקוד מגיע למשתמשים: כולם באותו רגע, ובלי דרך מהירה חזרה.</p>
<p>אם משנים את הדרך, השאלה נהיית משעממת. בשיעור הזה נעבור על הדרכים לשחרר גרסה, מהפשוטה ועד הזהירה ביותר. תדע כמה כל אחת עולה, כמה מהר אפשר לבטל אותה, ולמה ה-DB הוא החלק שמקלקל את התוכנית.</p>`
  },
  analogy: {
    en: "A restaurant changing its menu. Recreate = close the restaurant, swap the kitchen, reopen. Rolling = change one table's menu at a time. Blue/green = build a second identical restaurant next door and move the sign. Canary = give the new dish to 5% of diners and watch who reaches for water. Feature flag = the dish is already in the kitchen; the waiter decides who gets offered it.",
    he: "מסעדה שמחליפה תפריט. Recreate = סוגרים את המסעדה, מחליפים מטבח, פותחים מחדש. Rolling = מחליפים תפריט לשולחן אחד בכל פעם. Blue/green = בונים מסעדה זהה שנייה ליד ומזיזים את השלט. Canary = מגישים את המנה החדשה ל-5% מהסועדים ובודקים מי מחפש כוס מים. Feature flag = המנה כבר במטבח; המלצר מחליט למי להציע אותה."
  },
  sections: [
    {
      h: { en: "Stop everything, or replace it piece by piece", he: "לעצור הכל, או להחליף חתיכה אחרי חתיכה" },
      body: {
        en: `<p>The simplest way is <strong>recreate</strong>: stop all the old instances and start new ones. Downtime is guaranteed. Still, it's the only option when two versions <em>cannot</em> run at the same time, for example because of an exclusive lock on a resource or an incompatible schema. It's fine for dev, for batch workers, or in a scheduled maintenance window.</p>
<p>A <strong>rolling update</strong> replaces the instances a few at a time. It's the default in Kubernetes, with <code>maxSurge: 25%</code> (how many extra pods are allowed above the desired number) and <code>maxUnavailable: 25%</code> (how many may be missing). There is no downtime and no extra infrastructure, and there are three things to know:</p>
<ul>
<li>The old and the new version serve traffic <em>simultaneously</em> for some minutes, so the APIs and the DB schema must be backward compatible.</li>
<li>A rollback is another rolling update, so it isn't instant.</li>
<li>Without good readiness probes, broken pods receive traffic.</li>
</ul>
<p>If you can't afford to lose capacity during the update, change the defaults:</p>
<pre>strategy:
  type: RollingUpdate
  rollingUpdate:
    maxSurge: 1
    maxUnavailable: 0   # never go below desired capacity</pre>
<p>Now Kubernetes adds one new pod, waits until it's ready, and only then removes an old one. It's slower, and you never drop below the number of pods you asked for.</p>
<p>A rolling update still can't answer "take me back now". For that you need the old version to stay alive.</p>`,
        he: `<p>הדרך הפשוטה ביותר היא <strong>recreate</strong>: עוצרים את כל ה-instances הישנים ומרימים חדשים. ה-downtime מובטח. ובכל זאת זו האפשרות היחידה כששתי גרסאות <em>לא יכולות</em> לרוץ ביחד, למשל בגלל lock בלעדי על משאב או schema לא תואם. זה בסדר ל-dev, ל-batch workers או בחלון תחזוקה מתוכנן.</p>
<p><strong>Rolling update</strong> מחליף את ה-instances כמה בכל פעם. זה הדיפולט של Kubernetes, עם <code>maxSurge: 25%</code> (כמה Pod-ים נוספים מותר להרים מעבר לרצוי) ו-<code>maxUnavailable: 25%</code> (כמה מותר שיחסרו). אין downtime ואין תשתית נוספת, ויש שלושה דברים שצריך לדעת:</p>
<ul>
<li>הגרסה הישנה והחדשה מגישות טראפיק <em>במקביל</em> במשך כמה דקות, אז ה-APIs וה-schema של ה-DB חייבים להיות backward compatible.</li>
<li>Rollback הוא עוד rolling update, אז הוא לא מיידי.</li>
<li>בלי readiness probes טובים, Pod-ים שבורים מקבלים טראפיק.</li>
</ul>
<p>אם אתה לא יכול להרשות לעצמך לאבד קיבולת בזמן העדכון, שנה את הדיפולטים:</p>
<pre>strategy:
  type: RollingUpdate
  rollingUpdate:
    maxSurge: 1
    maxUnavailable: 0   # never go below desired capacity</pre>
<p>עכשיו Kubernetes מוסיף Pod חדש אחד, מחכה שיהיה ready, ורק אז מסיר ישן. זה איטי יותר, ואף פעם לא יורדים מתחת למספר ה-Pod-ים שביקשת.</p>
<p>Rolling update עדיין לא יודע לענות על "תחזיר אותי אחורה עכשיו". בשביל זה הגרסה הישנה צריכה להישאר בחיים.</p>`
      }
    },
    {
      h: { en: "Two environments and one switch", he: "שתי סביבות ומתג אחד" },
      body: {
        en: `<p><strong>Blue/green</strong> keeps it alive. You run two full environments. <strong>Blue</strong> serves production. You deploy the new version to <strong>green</strong>, test it on real infrastructure (smoke tests, internal traffic), and then flip the router, the load balancer or the DNS to green. To roll back you flip it again, and it takes seconds.</p>
<p>You gain an instant cutover and rollback, complete testing on production infrastructure before any user arrives, and no mix of versions in front of users.</p>
<p>You pay in three ways. During the deploy you need 2× the capacity. All users switch at once, so if the tests missed something, the blast radius is big. And the database is shared, so both colors must work with the same schema. We'll return to that one at the end.</p>
<blockquote>⚠️ Production tip: if you flip via DNS, clients and resolvers cache the records for the TTL (and some ignore it). Prefer to flip at the load balancer, for example by swapping target groups or the selector of a Kubernetes Service, which is immediate.</blockquote>
<p>Going back is now quick. But a mistake still reaches everybody before you notice it. Could we show the new version to just a few people first?</p>`,
        he: `<p><strong>Blue/green</strong> משאיר אותה בחיים. מריצים שתי סביבות מלאות. <strong>Blue</strong> מגישה את הפרודקשן. עושים deploy לגרסה החדשה ב-<strong>green</strong>, בודקים אותה על תשתית אמיתית (smoke tests, טראפיק פנימי), ואז מעבירים את ה-router, את ה-Load Balancer או את ה-DNS ל-green. כדי לעשות rollback מעבירים חזרה, וזה לוקח שניות.</p>
<p>מה מרוויחים? מעבר ו-rollback מיידיים, בדיקה מלאה על תשתית הפרודקשן לפני שמשתמש אחד הגיע, ואין ערבוב של גרסאות מול המשתמשים.</p>
<p>משלמים בשלוש דרכים. בזמן ה-deploy צריך פי 2 קיבולת. כל המשתמשים עוברים בבת אחת, אז אם הטסטים פספסו משהו, ה-blast radius גדול. וה-DB משותף, אז שני הצבעים חייבים לעבוד עם אותו schema. לזה נחזור בסוף.</p>
<blockquote>⚠️ טיפ לפרודקשן: אם עושים את המעבר דרך DNS, לקוחות ו-resolvers שומרים את הרשומות ב-cache לפי ה-TTL (וחלקם מתעלמים ממנו). עדיף להעביר ברמת ה-Load Balancer, למשל בהחלפת target groups או ה-selector של Service ב-Kubernetes, וזה מיידי.</blockquote>
<p>עכשיו קל לחזור אחורה. אבל טעות עדיין מגיעה לכולם לפני ששמת לב אליה. אפשר להראות את הגרסה החדשה קודם רק לכמה אנשים?</p>`
      }
    },
    {
      h: { en: "Let one percent go first", he: "לתת לאחוז אחד ללכת קודם" },
      body: {
        en: `<p>That is a <strong>canary</strong>. You send a small slice of real traffic to the new version, compare it with the old one, and expand only if it's healthy. A typical progression is <strong>1% → 5% → 25% → 50% → 100%</strong>, with 5-15 minutes of bake time at each step.</p>
<p>The heart of it is the comparison. <strong>Gates</strong> are automated checks of the canary against the stable version, and you decide on them before the deploy:</p>
<table><tr><th>Metric</th><th>Example gate</th></tr>
<tr><td>Error rate</td><td>canary 5xx ≤ stable 5xx + 0.5%</td></tr>
<tr><td>Latency</td><td>canary p99 ≤ 1.2 × stable p99</td></tr>
<tr><td>Saturation</td><td>CPU / memory not trending to limits</td></tr>
<tr><td>Business</td><td>checkout conversion not down &gt; 2%</td></tr></table>
<p>Notice that the gates compare to stable and not to a fixed number. If the whole site is slow today, both versions are slow, and the canary isn't to blame.</p>
<p>When any gate fails, the rollback is automatic. Tools that do this include Argo Rollouts, Flagger, Spinnaker (Kayenta) and AWS CodeDeploy, with service meshes such as Istio for weighted routing.</p>
<blockquote>💡 Real world: with 1% of 1,000 req/s, the canary sees only 10 req/s. A 0.5% error difference is 1 failure every 20 seconds, so you need enough bake time for statistical confidence. Low-traffic services need longer steps or a larger first slice.</blockquote>
<p>A canary controls which <em>servers</em> a user reaches. Sometimes you want finer control, over a single feature.</p>`,
        he: `<p>זה <strong>canary</strong>. שולחים פרוסה קטנה של טראפיק אמיתי לגרסה החדשה, משווים אותה לישנה, ומרחיבים רק אם היא בריאה. התקדמות טיפוסית היא <strong>1% → 5% → 25% → 50% → 100%</strong>, עם bake time של 5-15 דקות בכל שלב.</p>
<p>הלב של זה הוא ההשוואה. <strong>Gates</strong> הם בדיקות אוטומטיות של ה-canary מול הגרסה ה-stable, ומחליטים עליהן לפני ה-deploy:</p>
<table><tr><th>מטריקה</th><th>דוגמה ל-gate</th></tr>
<tr><td>Error rate</td><td>5xx ב-canary ≤ 5xx ב-stable + 0.5%</td></tr>
<tr><td>Latency</td><td>p99 ב-canary ≤ 1.2 × p99 ב-stable</td></tr>
<tr><td>Saturation</td><td>CPU / memory לא מטפסים לכיוון ה-limits</td></tr>
<tr><td>Business</td><td>ה-conversion ב-checkout לא יורד ביותר מ-2%</td></tr></table>
<p>שים לב שה-gates משווים ל-stable ולא למספר קבוע. אם כל האתר איטי היום, שתי הגרסאות איטיות, וה-canary לא אשם.</p>
<p>כש-gate כלשהו נכשל, ה-rollback אוטומטי. בין הכלים שעושים את זה: Argo Rollouts, Flagger, Spinnaker (Kayenta) ו-AWS CodeDeploy, יחד עם service mesh כמו Istio ל-weighted routing.</p>
<blockquote>💡 מהשטח: עם 1% מ-1,000 req/s, ה-canary רואה רק 10 req/s. הבדל של 0.5% בשגיאות הוא כשל אחד כל 20 שניות, אז צריך מספיק bake time בשביל ביטחון סטטיסטי. שירותים עם מעט טראפיק צריכים שלבים ארוכים יותר או פרוסה ראשונה גדולה יותר.</blockquote>
<p>Canary שולט על השאלה לאילו <em>שרתים</em> המשתמש מגיע. לפעמים רוצים שליטה עדינה יותר, על פיצ'ר בודד.</p>`
      }
    },
    {
      h: { en: "Deployed, but not released", he: "עשינו deploy, עוד לא שחררנו" },
      body: {
        en: `<p>So far, putting code on the servers and showing it to users were the same event. <strong>Feature flags</strong> separate them: <em>deploy</em> means the code is on the servers, <em>release</em> means that users see it.</p>
<p>The code ships dark, behind a condition such as <code>if (flags.isOn("new-checkout", user))</code>. You turn it on for employees, then for 1% of the users, then for one country, then for everyone. If the feature misbehaves, you flip the flag off in seconds, with no redeploy. Common tools are LaunchDarkly, Unleash and Flagsmith, with OpenFeature as a standard API. A simple config table works too.</p>
<p>A <strong>dark launch</strong> takes the idea one step further. The new code path runs on real production traffic, but nobody sees its results. For example, you call the new search service in parallel, throw its answer away, and compare its output and latency with the old one ("shadow traffic"). It's a great way to load-test a rewrite with real patterns.</p>
<blockquote>⚠️ Production tip: flags are tech debt with a timer. Give each one an owner and an expiry date, and delete it after the full rollout. Hundreds of stale flags create combinations nobody has tested, and reusing an old, misconfigured flag is a classic cause of very expensive incidents.</blockquote>`,
        he: `<p>עד עכשיו, לשים קוד על השרתים ולהראות אותו למשתמשים היו אותו אירוע. <strong>Feature flags</strong> מפרידים ביניהם: <em>deploy</em> אומר שהקוד נמצא על השרתים, ו-<em>release</em> אומר שהמשתמשים רואים אותו.</p>
<p>הקוד עולה "בחושך", מאחורי תנאי כמו <code>if (flags.isOn("new-checkout", user))</code>. מדליקים אותו לעובדים, אחר כך ל-1% מהמשתמשים, אחר כך למדינה אחת, ואז לכולם. אם הפיצ'ר מתנהג לא יפה, מכבים את ה-flag תוך שניות, בלי redeploy. כלים נפוצים הם LaunchDarkly, Unleash ו-Flagsmith, עם OpenFeature בתור API סטנדרטי. גם טבלת config פשוטה עובדת.</p>
<p><strong>Dark launch</strong> לוקח את הרעיון צעד אחד קדימה. מסלול הקוד החדש רץ על טראפיק פרודקשן אמיתי, אבל אף אחד לא רואה את התוצאות שלו. למשל קוראים לשירות החיפוש החדש במקביל, זורקים את התשובה שלו, ומשווים את הפלט ואת ה-latency מול הישן ("shadow traffic"). זו דרך מעולה לעשות load test לשכתוב עם דפוסים אמיתיים.</p>
<blockquote>⚠️ טיפ לפרודקשן: Flags הם חוב טכני עם טיימר. תן לכל אחד owner ותאריך תפוגה, ותמחק אותו אחרי rollout מלא. מאות flags ישנים יוצרים קומבינציות שאף אחד לא בדק, ושימוש חוזר ב-flag ישן עם הגדרה שגויה הוא סיבה קלאסית לאירועים יקרים מאוד.</blockquote>`
      }
    },
    {
      h: { en: "Going back, and the database that won't let you", he: "לחזור אחורה, וה-DB שלא נותן" },
      body: {
        en: `<p>Something went wrong after all. You have two directions. A <strong>rollback</strong> returns to the previous version, and it should be your default: that version is known to work, and it's fast. A <strong>roll-forward</strong> ships a fix. It's OK only when the fix is tiny and well understood and your pipeline is fast, or when a rollback is impossible.</p>
<p>When is it impossible? When the code and the schema change together. Suppose v2 renames the column <code>name</code> → <code>full_name</code> in the same deploy. The old v1 looks for <code>name</code>, doesn't find it, and can't run anymore. None of the strategies above can save you now, because they all assume that the old version still works.</p>
<p>The way out is called <strong>expand / contract</strong> (parallel change). You split one dangerous step into four safe ones:</p>
<ol>
<li><strong>Expand</strong>: add <code>full_name</code> (nullable). Deploy code that writes to both columns and reads from the old one.</li>
<li><strong>Migrate</strong>: backfill <code>full_name</code> in batches.</li>
<li>Deploy code that reads from <code>full_name</code> and still writes to both. Up to here, any step can roll back safely.</li>
<li><strong>Contract</strong>: once nothing reads <code>name</code>, stop writing to it, and then drop the column, weeks later.</li>
</ol>
<p>The rule behind it: <strong>schema migrations ship separately from the code that needs them, and must be compatible with both the N and the N−1 version of the app.</strong></p>
<p>Back to Thursday afternoon. If the one-line change goes to 1% first, with gates that compare it to stable and a rollback that nobody has to approve, you can ship it now. A useful question for your team isn't "is it Thursday?" but "how long does it take us to undo this?"</p>
<p>To see how the Kubernetes side works in detail, read <a href="#/lesson/k8s-deployments">Deployments, ReplicaSets and Rolling Updates</a>. To live with flags for years without drowning in them, continue to <a href="#/lesson/feature-flags-operations">Running Feature Flags in Production</a>.</p>`,
        he: `<p>בסוף משהו השתבש. יש שני כיוונים. <strong>Rollback</strong> חוזר לגרסה הקודמת, והוא צריך להיות הדיפולט שלך: ידוע שהגרסה הזאת עובדת, וזה מהיר. <strong>Roll-forward</strong> משחרר תיקון. זה בסדר רק כשהתיקון קטנטן ומובן היטב וה-pipeline מהיר, או כש-rollback בלתי אפשרי.</p>
<p>מתי הוא בלתי אפשרי? כשהקוד וה-schema משתנים ביחד. נניח ש-v2 משנה את שם העמודה <code>name</code> ל-<code>full_name</code> באותו deploy. הגרסה הישנה, v1, מחפשת את <code>name</code>, לא מוצאת, וכבר לא יכולה לרוץ. אף אחת מהאסטרטגיות שלמעלה לא תציל אותך עכשיו, כי כולן מניחות שהגרסה הישנה עדיין עובדת.</p>
<p>הדרך החוצה נקראת <strong>expand / contract</strong> (או parallel change). מפצלים צעד מסוכן אחד לארבעה בטוחים:</p>
<ol>
<li><strong>Expand</strong>: מוסיפים את <code>full_name</code> (nullable). עושים deploy לקוד שכותב לשתי העמודות וקורא מהישנה.</li>
<li><strong>Migrate</strong>: עושים backfill ל-<code>full_name</code> ב-batches.</li>
<li>עושים deploy לקוד שקורא מ-<code>full_name</code> ועדיין כותב לשתיהן. עד כאן אפשר לעשות rollback בבטחה מכל שלב.</li>
<li><strong>Contract</strong>: כשאף אחד כבר לא קורא מ-<code>name</code>, מפסיקים לכתוב אליה, ואז מוחקים את העמודה, שבועות אחר כך.</li>
</ol>
<p>הכלל שמאחורי זה: <strong>migrations של schema יוצאים בנפרד מהקוד שצריך אותם, וחייבים להיות תואמים גם לגרסה N וגם ל-N−1 של האפליקציה.</strong></p>
<p>ובחזרה ליום חמישי אחר הצהריים. אם השינוי של שורה אחת הולך קודם ל-1%, עם gates שמשווים אותו ל-stable ועם rollback שאף אחד לא צריך לאשר, אפשר להעלות עכשיו. השאלה השימושית לצוות שלך היא לא "היום יום חמישי?" אלא "כמה זמן לוקח לנו לבטל את זה?"</p>
<p>כדי לראות לעומק איך זה עובד בצד של Kubernetes, קרא את השיעור על <a href="#/lesson/k8s-deployments">Deployments, ReplicaSets ו-rolling updates</a>. וכדי לחיות עם flags שנים בלי לטבוע בהם, המשך אל <a href="#/lesson/feature-flags-operations">תפעול feature flags בפרודקשן</a>.</p>`
      }
    }
  ],
  diagram: `Rolling:    [v1][v1][v1][v1] -> [v2][v1][v1][v1] -> ... -> [v2][v2][v2][v2]
Blue/green: LB --> BLUE(v1)        flip!   LB --> GREEN(v2)   (blue kept for rollback)
Canary:     LB --99%--> stable(v1)
               \\--1%--> canary(v2)  -- gates OK? --> 5% -> 25% -> 100%
                                     -- gate FAIL --> auto rollback`,
  handsOn: [
    {
      cmd: "kubectl set image deployment/web web=myrepo/web:v2 && kubectl rollout status deployment/web",
      what: { en: "Trigger a rolling update and watch it progress.", he: "להפעיל rolling update ולצפות בהתקדמות." }
    },
    {
      cmd: "kubectl rollout pause deployment/web",
      what: { en: "Pause a rollout midway — a poor man's canary while you check metrics.", he: "לעצור rollout באמצע — canary של עניים בזמן שבודקים מטריקות." }
    },
    {
      cmd: "kubectl patch service web -p '{\"spec\":{\"selector\":{\"app\":\"web\",\"color\":\"green\"}}}'",
      what: { en: "Blue/green cutover by switching the Service selector from blue pods to green pods.", he: "מעבר blue/green על ידי החלפת ה-selector של ה-Service מ-pods כחולים לירוקים." }
    },
    {
      cmd: "kubectl argo rollouts get rollout web --watch",
      what: { en: "With Argo Rollouts installed, watch a canary progress through its weight steps and analysis gates.", he: "עם Argo Rollouts מותקן, לצפות ב-canary מתקדם בשלבי המשקל וב-analysis gates." }
    }
  ],
  mnemonic: {
    en: "\"Rolling waves, Blue-green switch, Canary sings, Flags hide\" — and for DBs: \"Expand before you Contract.\"",
    he: "\"Rolling = גלים, Blue-green = מתג, Canary = הכנרית שרה, Flags = מחביאים\" — ול-DB: \"קודם מרחיבים, אחר כך מכווצים\" (Expand ← Contract)."
  },
  pitfalls: [
    { en: "Coupling a breaking schema migration with the code deploy — the old version can't run, so rollback is impossible.", he: "לצמד migration שובר של schema ל-deploy של הקוד — הגרסה הישנה לא יכולה לרוץ, אז אי אפשר לעשות rollback." },
    { en: "Canary without automated gates, where 'someone will look at the dashboard' — nobody does at 2 AM.", he: "Canary בלי gates אוטומטיים, כש'מישהו יסתכל על הדשבורד' — אף אחד לא מסתכל ב-2 בלילה." },
    { en: "Blue/green via DNS with a long TTL: clients keep hitting the old environment for hours, and 'instant rollback' isn't.", he: "Blue/green דרך DNS עם TTL ארוך: לקוחות ממשיכים לפגוע בסביבה הישנה שעות, וה-'rollback המיידי' לא באמת מיידי." },
    { en: "Never cleaning up feature flags, leading to a combinatorial explosion of untested code paths.", he: "לא לנקות feature flags אף פעם, מה שמוביל לפיצוץ קומבינטורי של מסלולי קוד שלא נבדקו." }
  ],
  interview: [
    {
      q: { en: "Compare blue/green and canary deployments. When would you pick each?", he: "תשווה בין blue/green ל-canary. מתי היית בוחר בכל אחד?" },
      a: { en: "Blue/green switches all traffic at once between two full environments: instant rollback, needs 2× capacity, big blast radius if something slips through. Canary shifts traffic gradually with metric comparison: small blast radius, catches issues that only real traffic reveals, but needs good observability and enough traffic. Use blue/green when you need a clean atomic switch (or can't run mixed versions behind one LB); canary for high-traffic services where you want risk limited to a small slice.", he: "Blue/green מעביר את כל הטראפיק בבת אחת בין שתי סביבות מלאות: rollback מיידי, דורש פי 2 קיבולת, blast radius גדול אם משהו מתפספס. Canary מעביר טראפיק בהדרגה עם השוואת מטריקות: blast radius קטן, תופס בעיות שרק טראפיק אמיתי חושף, אבל דורש observability טובה ומספיק טראפיק. Blue/green כשצריך מעבר אטומי נקי; canary לשירותים עם הרבה טראפיק כשרוצים להגביל את הסיכון לפרוסה קטנה." }
    },
    {
      q: { en: "How do you rename a database column with zero downtime?", he: "איך משנים שם של עמודה ב-DB בלי downtime?" },
      a: { en: "Expand/contract: add the new column, deploy code that dual-writes, backfill, switch reads to the new column, stop writing the old one, and finally drop it. Each step is backward compatible with the previous app version so rollback stays possible.", he: "Expand/contract: מוסיפים את העמודה החדשה, deploy לקוד שכותב לשתיהן, backfill, מעבירים את הקריאות לעמודה החדשה, מפסיקים לכתוב לישנה, ולבסוף מוחקים אותה. כל שלב backward compatible מול הגרסה הקודמת, אז rollback נשאר אפשרי." }
    }
  ],
  quiz: [
    {
      q: { en: "Which strategy necessarily causes downtime?", he: "איזו אסטרטגיה בהכרח גורמת ל-downtime?" },
      options: [
        { en: "Rolling update", he: "Rolling update" },
        { en: "Recreate", he: "Recreate" },
        { en: "Blue/green", he: "Blue/green" },
        { en: "Canary", he: "Canary" }
      ],
      answer: 1,
      explain: { en: "Recreate stops all old instances before starting new ones, so there's a gap. The others keep serving throughout.", he: "Recreate עוצר את כל ה-instances הישנים לפני שמרים חדשים, אז יש פער. האחרות ממשיכות להגיש לאורך כל הדרך." }
    },
    {
      q: { en: "What's the main benefit of feature flags over deployment strategies?", he: "מה היתרון העיקרי של feature flags על פני אסטרטגיות deployment?" },
      options: [
        { en: "They make the code faster", he: "הם הופכים את הקוד למהיר יותר" },
        { en: "They decouple deploy from release, so a feature can be disabled in seconds without a redeploy", he: "הם מפרידים בין deploy ל-release, כך שאפשר לכבות פיצ'ר תוך שניות בלי redeploy" },
        { en: "They remove the need for testing", he: "הם מבטלים את הצורך בטסטים" },
        { en: "They replace database migrations", he: "הם מחליפים migrations של DB" }
      ],
      answer: 1,
      explain: { en: "Flags let code sit in production dark and be released/killed per user segment instantly. They add complexity and don't replace testing.", he: "Flags מאפשרים לקוד לשבת בפרודקשן 'בחושך' ולהשתחרר/להיכבות לפי סגמנט משתמשים מיידית. הם מוסיפים מורכבות ולא מחליפים טסטים." }
    },
    {
      q: { en: "A canary at 5% shows p99 latency 40% higher than stable, error rate equal. Gate is p99 ≤ 1.2× stable. What should happen?", he: "Canary ב-5% מראה p99 latency גבוה ב-40% מה-stable, error rate זהה. ה-gate הוא p99 ≤ 1.2× stable. מה צריך לקרות?" },
      options: [
        { en: "Promote — errors are equal", he: "לקדם — השגיאות זהות" },
        { en: "Automatically roll back the canary", he: "לעשות rollback אוטומטי ל-canary" },
        { en: "Jump to 100% to get more data", he: "לקפוץ ל-100% כדי לקבל יותר דאטה" },
        { en: "Restart the stable pods", he: "לעשות restart ל-pods של ה-stable" }
      ],
      answer: 1,
      explain: { en: "1.4× > 1.2× fails the latency gate. Any failed gate should trigger rollback; latency regressions are real user pain even without errors.", he: "1.4× > 1.2× נכשל ב-gate של ה-latency. כל gate שנכשל צריך להפעיל rollback; רגרסיות latency הן כאב אמיתי למשתמש גם בלי שגיאות." }
    },
    {
      q: { en: "Why must a schema migration be compatible with both the new and the previous app version?", he: "למה migration של schema חייב להיות תואם גם לגרסה החדשה וגם לקודמת של האפליקציה?" },
      options: [
        { en: "Because ORMs require it", he: "כי ה-ORMs דורשים את זה" },
        { en: "During rolling deploys both versions run at once, and you need to be able to roll back", he: "בזמן rolling deploy שתי הגרסאות רצות ביחד, וצריך להיות אפשר לעשות rollback" },
        { en: "To make migrations faster", he: "כדי שה-migrations יהיו מהירים יותר" },
        { en: "It doesn't matter with blue/green", he: "זה לא משנה ב-blue/green" }
      ],
      answer: 1,
      explain: { en: "Mixed versions coexist during rollout, and rollback means the old version runs against the new schema. Blue/green shares the DB too, so it matters there as well.", he: "גרסאות מעורבבות חיות ביחד בזמן ה-rollout, ו-rollback אומר שהגרסה הישנה רצה מול ה-schema החדש. גם ב-blue/green ה-DB משותף, אז זה רלוונטי גם שם." }
    }
  ],
  related: ["k8s-deployments", "rel-error-budgets", "rel-incident-management", "net-load-balancing"]
});

INFRA.lessons.push({
  id: "rel-chaos-engineering",
  track: "reliability",
  order: 7,
  icon: "🐒",
  level: 3,
  minutes: 12,
  title: { en: "Chaos Engineering", he: "Chaos Engineering" },
  tldr: {
    en: "Break things on purpose, in a controlled way, with a hypothesis — so you find weaknesses on a Tuesday at 11:00 instead of on Saturday at 03:00.",
    he: "שוברים דברים בכוונה, בצורה מבוקרת ועם השערה — כדי למצוא חולשות ביום שלישי ב-11:00 במקום בשבת ב-03:00."
  },
  intro: {
    en: `<p>The architecture document says: "If a Redis replica fails, the application continues normally." It was written two years ago. Since then the client library has been replaced, a timeout was changed, and three engineers who knew the details have left. Is the sentence still true?</p>
<p>You could read the code for a week. Or you could turn off one replica tomorrow at 11:00, with the whole team watching and a finger on the undo button.</p>
<p>The second way is chaos engineering. By the end of this lesson you'll be able to design such an experiment so that it's safe, choose a tool or do without one, and run a session where the whole team learns from it.</p>`,
    he: `<p>במסמך הארכיטקטורה כתוב: "אם replica של Redis נופל, האפליקציה ממשיכה כרגיל". זה נכתב לפני שנתיים. מאז החליפו את ספריית הלקוח, שינו timeout, ושלושה מהנדסים שהכירו את הפרטים עזבו. המשפט עדיין נכון?</p>
<p>אפשר לקרוא את הקוד במשך שבוע. ואפשר לכבות replica אחד מחר ב-11:00, כשכל הצוות צופה ויש אצבע על כפתור הביטול.</p>
<p>הדרך השנייה נקראת chaos engineering. בסוף השיעור תדע לתכנן ניסוי כזה כך שיהיה בטוח, לבחור כלי או להסתדר בלעדיו, ולהעביר סשן שכל הצוות לומד ממנו.</p>`
  },
  analogy: {
    en: "A vaccine. You expose the body to a small, controlled dose of the threat so it builds immunity before the real disease arrives. A fire drill is the same idea: nobody burns the building down, but you discover that the emergency exit is blocked by a pallet of printer paper.",
    he: "חיסון. חושפים את הגוף למנה קטנה ומבוקרת של האיום כדי שיפתח חסינות לפני שהמחלה האמיתית מגיעה. תרגיל אש זה אותו רעיון: אף אחד לא שורף את הבניין, אבל מגלים שיציאת החירום חסומה במשטח של נייר למדפסת."
  },
  sections: [
    {
      h: { en: "An experiment, not vandalism", he: "ניסוי, לא ונדליזם" },
      body: {
        en: `<p>The name is misleading, because the method (from the Principles of Chaos, born at Netflix) is very orderly. It's the scientific experiment from school, applied to a production system. Let's use the sentence about Redis as our example.</p>
<ol>
<li><strong>Define the steady state</strong> with a number that users would feel: "orders per minute ≈ 1,200, p99 &lt; 400 ms, error rate &lt; 0.1%".</li>
<li><strong>Write a hypothesis</strong> that the steady state continues during the fault: "if one of three Redis replicas dies, p99 stays &lt; 400 ms and no errors appear".</li>
<li><strong>Inject a fault from the real world</strong>: kill instances, add 300 ms of latency, drop 5% of the packets, fill a disk, expire a cert, throttle the CPU, make DNS fail.</li>
<li><strong>Observe and compare</strong> with the control group or the baseline.</li>
<li><strong>Learn and fix.</strong> If the hypothesis was wrong, you found a weakness cheaply. If it held, your confidence now rests on evidence.</li>
</ol>
<p>The second step is the one people skip, and without it you're only breaking things. A hypothesis is what turns "Redis went down and something happened" into an answer.</p>
<blockquote>💡 Real world: the most common finding of first chaos experiments isn't exotic. It's missing timeouts, retries without backoff, and alerts that didn't fire. The experiment often tests your observability as much as your system.</blockquote>
<p>You may still feel uneasy about doing this to production. Good. That feeling is what the next section is for.</p>`,
        he: `<p>השם מטעה, כי השיטה (מתוך ה-Principles of Chaos, שנולדו בנטפליקס) מסודרת מאוד. זה הניסוי המדעי מבית הספר, רק על מערכת פרודקשן. ניקח כדוגמה את המשפט על Redis.</p>
<ol>
<li><strong>מגדירים steady state</strong> עם מספר שמשתמשים היו מרגישים: "הזמנות לדקה ≈ 1,200, p99 מתחת ל-400ms, error rate מתחת ל-0.1%".</li>
<li><strong>כותבים השערה</strong> שה-steady state נשמר בזמן התקלה: "אם אחד משלושת ה-replicas של Redis מת, ה-p99 נשאר מתחת ל-400ms ואין שגיאות".</li>
<li><strong>מזריקים תקלה מהעולם האמיתי</strong>: להרוג instances, להוסיף 300ms של latency, להפיל 5% מהפקטות, למלא דיסק, לגרום לתעודה לפוג, לחנוק CPU, להפיל DNS.</li>
<li><strong>צופים ומשווים</strong> מול קבוצת ביקורת או baseline.</li>
<li><strong>לומדים ומתקנים.</strong> אם ההשערה הייתה שגויה, מצאת חולשה בזול. אם היא החזיקה, הביטחון שלך נשען עכשיו על ראיות.</li>
</ol>
<p>על השלב השני מדלגים הכי הרבה, ובלעדיו אתה רק שובר דברים. ההשערה היא מה שהופך את "Redis נפל וקרה משהו" לתשובה.</p>
<blockquote>💡 מהשטח: הממצא הכי נפוץ בניסויי chaos ראשונים הוא לא אקזוטי. אלה timeouts חסרים, retries בלי backoff, והתראות שלא קפצו. הניסוי בודק את ה-observability שלך לא פחות מאשר את המערכת.</blockquote>
<p>אולי עדיין לא נוח לך לעשות את זה לפרודקשן. מצוין. בשביל התחושה הזאת יש את הסעיף הבא.</p>`
      }
    },
    {
      h: { en: "Keep the damage small, and keep a hand on the switch", he: "נזק קטן, ויד על המתג" },
      body: {
        en: `<p><strong>Blast radius</strong> is how much can be affected if the experiment goes wrong. You don't hope that it's small. You decide on it, in five ways:</p>
<ul>
<li>Start in <strong>staging</strong>, then a <strong>single instance</strong> in prod, then one AZ, and then (maybe, years later) a region.</li>
<li>Limit the experiment to a % of the traffic, or to internal and test users.</li>
<li>Run it during business hours, with the owning team watching. Never at 3 AM, and never during a launch or a peak event.</li>
<li>Define <strong>stop conditions</strong> up front, such as "abort if error rate > 1% or p99 > 1 s", and automate them. AWS FIS, for example, supports stop conditions based on CloudWatch alarms.</li>
<li>Have a rollback of the fault itself, in one command.</li>
</ul>
<p>There is also a rule about what <em>not</em> to test. If you already <em>know</em> that a fault will break things, don't inject it. Fix it first. Chaos is for checking the resilience you <em>think</em> you have.</p>
<blockquote>⚠️ Production tip: tell people. Announce experiments in the on-call channel and on the calendar. A surprise chaos experiment that pages an unaware on-call engineer is just an incident with extra steps.</blockquote>
<p>With the safety rules in place, you need a way to cause the fault.</p>`,
        he: `<p><strong>Blast radius</strong> הוא כמה דברים יכולים להיפגע אם הניסוי משתבש. לא מקווים שהוא קטן. מחליטים עליו, בחמש דרכים:</p>
<ul>
<li>מתחילים ב-<strong>staging</strong>, אחר כך <strong>instance יחיד</strong> בפרודקשן, אחר כך AZ אחד, ואז (אולי, שנים אחר כך) region.</li>
<li>מגבילים את הניסוי לאחוז מהטראפיק, או למשתמשים פנימיים ומשתמשי טסט.</li>
<li>מריצים בשעות העבודה, כשהצוות האחראי צופה. אף פעם לא ב-3 לפנות בוקר, ואף פעם לא בזמן השקה או שיא.</li>
<li>מגדירים <strong>stop conditions</strong> מראש, למשל "לעצור אם error rate מעל 1% או p99 מעל שנייה", ועושים להם אוטומציה. ב-AWS FIS למשל יש stop conditions שמבוססים על CloudWatch alarms.</li>
<li>מכינים rollback לתקלה עצמה, בפקודה אחת.</li>
</ul>
<p>יש גם כלל לגבי מה <em>לא</em> בודקים. אם אתה כבר <em>יודע</em> שתקלה מסוימת תשבור דברים, אל תזריק אותה. תתקן קודם. Chaos נועד לבדוק עמידות שאתה <em>חושב</em> שיש לך.</p>
<blockquote>⚠️ טיפ לפרודקשן: תגיד לאנשים. תכריז על ניסויים בערוץ ה-on-call וביומן. ניסוי chaos מפתיע שמעיר תורן שלא ידע עליו הוא סתם אירוע עם צעדים נוספים.</blockquote>
<p>כשכללי הבטיחות במקום, צריך דרך לגרום לתקלה.</p>`
      }
    },
    {
      h: { en: "Choosing a tool, or starting without one", he: "לבחור כלי, או להתחיל בלי" },
      body: {
        en: `<p>Which tool fits you depends mostly on where your system runs, so read the second column first:</p>
<table><tr><th>Tool</th><th>Where</th><th>What it's good at</th></tr>
<tr><td>Chaos Monkey (Netflix)</td><td>VMs / Spinnaker</td><td>Randomly terminates instances during business hours; the original. Part of the "Simian Army" (Latency Monkey, Chaos Gorilla for whole AZs, Chaos Kong for regions).</td></tr>
<tr><td>LitmusChaos</td><td>Kubernetes (CNCF)</td><td>ChaosExperiment CRDs: pod-delete, node-drain, network latency/loss, CPU/memory hog; ChaosHub library.</td></tr>
<tr><td>Chaos Mesh</td><td>Kubernetes (CNCF)</td><td>Pod/network/IO/time/kernel faults with a dashboard and schedules.</td></tr>
<tr><td>AWS FIS</td><td>AWS managed</td><td>Stop EC2, fail over RDS, throttle APIs, disrupt AZ connectivity, inject EKS pod faults; stop conditions via CloudWatch alarms.</td></tr>
<tr><td>Azure Chaos Studio</td><td>Azure managed</td><td>Similar faults for Azure resources and AKS.</td></tr>
<tr><td>Gremlin</td><td>Commercial SaaS</td><td>Agent-based attacks (CPU, blackhole, latency, shutdown) with a polished UI, safety controls and reliability scoring.</td></tr>
<tr><td>Toxiproxy</td><td>Dev / CI</td><td>TCP proxy that adds latency, timeouts, bandwidth limits — great for testing a single service's resilience in CI.</td></tr></table>
<p>On Kubernetes, LitmusChaos and Chaos Mesh are the natural candidates. If you're on one cloud, its managed service saves you an installation and knows how to break things that you can't reach yourself, such as the connectivity of a whole AZ. Toxiproxy is the odd one out. It isn't for production but for your CI, where it lets you check how a single service behaves with a slow dependency.</p>
<p>You also don't need any tool to start. <code>kubectl delete pod</code>, <code>tc qdisc add ... netem delay 300ms</code> and <code>stress-ng</code> already cover a lot: a dead instance, a slow network, a busy CPU. For the Redis question from the beginning, one <code>kubectl delete pod</code> is enough.</p>
<p>What you can't get from a tool is people who know how to respond.</p>`,
        he: `<p>הכלי שמתאים לך תלוי בעיקר בשאלה איפה המערכת שלך רצה, אז קרא קודם את העמודה השנייה:</p>
<table><tr><th>כלי</th><th>איפה</th><th>במה הוא טוב</th></tr>
<tr><td>Chaos Monkey (Netflix)</td><td>VMs / Spinnaker</td><td>הורג instances באקראי בשעות העבודה; המקורי. חלק מה-"Simian Army" (Latency Monkey, Chaos Gorilla ל-AZs שלמים, Chaos Kong ל-regions).</td></tr>
<tr><td>LitmusChaos</td><td>Kubernetes (CNCF)</td><td>CRDs של ChaosExperiment: pod-delete, node-drain, network latency/loss, CPU/memory hog; ספריית ChaosHub.</td></tr>
<tr><td>Chaos Mesh</td><td>Kubernetes (CNCF)</td><td>תקלות pod/network/IO/time/kernel עם דשבורד ותזמונים.</td></tr>
<tr><td>AWS FIS</td><td>מנוהל ב-AWS</td><td>לעצור EC2, failover ל-RDS, throttle ל-APIs, לשבש קישוריות AZ, להזריק תקלות ל-pods ב-EKS; stop conditions דרך CloudWatch alarms.</td></tr>
<tr><td>Azure Chaos Studio</td><td>מנוהל ב-Azure</td><td>תקלות דומות למשאבי Azure ול-AKS.</td></tr>
<tr><td>Gremlin</td><td>SaaS מסחרי</td><td>התקפות מבוססות agent (CPU, blackhole, latency, shutdown) עם UI מלוטש, בקרות בטיחות ו-reliability scoring.</td></tr>
<tr><td>Toxiproxy</td><td>Dev / CI</td><td>TCP proxy שמוסיף latency, timeouts, הגבלת bandwidth — מעולה לבדיקת עמידות של שירות בודד ב-CI.</td></tr></table>
<p>על Kubernetes המועמדים הטבעיים הם LitmusChaos ו-Chaos Mesh. אם אתה על ענן אחד, השירות המנוהל שלו חוסך לך התקנה, ויודע לשבור דברים שאתה לא מגיע אליהם לבד, כמו הקישוריות של AZ שלם. Toxiproxy הוא היוצא דופן. הוא לא מיועד לפרודקשן אלא ל-CI, ושם הוא מאפשר לבדוק איך שירות בודד מתנהג עם תלות איטית.</p>
<p>אפשר גם להתחיל בלי שום כלי. <code>kubectl delete pod</code>, <code>tc qdisc add ... netem delay 300ms</code> ו-<code>stress-ng</code> כבר מכסים הרבה: instance שמת, רשת איטית, CPU עמוס. בשביל השאלה על Redis מההתחלה מספיק <code>kubectl delete pod</code> אחד.</p>
<p>מה שאי אפשר לקבל מכלי הוא אנשים שיודעים איך להגיב.</p>`
      }
    },
    {
      h: { en: "Game day: the team practices together", he: "Game day: הצוות מתאמן ביחד" },
      body: {
        en: `<p>A <strong>game day</strong> is a scheduled chaos session for the whole team. Half of it is an experiment, and half is a rehearsal of incident response. A typical agenda takes 2-3 hours:</p>
<ol>
<li>Pick a scenario: "the primary DB fails over", "the payment provider returns 503 for 10 minutes", "us-east-1a disappears".</li>
<li>Write the hypothesis and the stop conditions. Choose a facilitator (the "game master") and an observer who also takes notes.</li>
<li>Inject the fault. The on-call team responds as if it were real. Do the alerts fire? Do the runbooks work? Does the dashboard show the problem?</li>
<li>Roll back, and then debrief: what surprised us, and which action items do we take?</li>
</ol>
<p>Leave enough time for the last step. The surprises are what you came for, and an unwritten surprise is forgotten by the next morning.</p>
<p>There are two lighter variants. In a <strong>tabletop exercise</strong> you only talk through a scenario, with no real fault, which is great for DR and security incidents. In a <strong>"wheel of misfortune"</strong> you replay an old incident and let a new on-call engineer drive it.</p>
<blockquote>💡 Real world: game days are the best on-call training there is. Engineers who handled a simulated DB failover at noon are dramatically calmer handling the real one at midnight.</blockquote>
<p>So is the sentence about Redis still true? After one experiment, at 11:00, with a hypothesis and a stop condition, you know. Maybe a missing timeout made the whole site hang for half a minute, and now it's a ticket and not a Saturday night. Either way the document can say something better than "continues normally": the date on which you last checked.</p>
<p>Pick one such sentence from your own documents, the one you trust least, and make it your first hypothesis in staging. To understand the redundancy you'll be testing, read <a href="#/lesson/rel-ha">High Availability</a>. For larger exercises that include a lost region, continue to <a href="#/lesson/rel-dr-drills">DR Drills and Game Days</a>.</p>`,
        he: `<p><strong>Game day</strong> הוא סשן chaos מתוזמן לכל הצוות. חצי ממנו ניסוי, וחצי חזרה גנרלית לטיפול באירוע. אג'נדה טיפוסית לוקחת 2-3 שעות:</p>
<ol>
<li>בוחרים תרחיש: "ה-DB הראשי עושה failover", "ספק התשלומים מחזיר 503 ל-10 דקות", "us-east-1a נעלם".</li>
<li>כותבים את ההשערה ואת ה-stop conditions. בוחרים מנחה ("game master") וצופה שגם מתעד.</li>
<li>מזריקים את התקלה. צוות ה-on-call מגיב כאילו זה אמיתי. ההתראות קופצות? ה-runbooks עובדים? הדשבורד מראה את הבעיה?</li>
<li>עושים rollback, ואז debrief: מה הפתיע אותנו, ואילו action items לוקחים?</li>
</ol>
<p>תשאיר מספיק זמן לשלב האחרון. ההפתעות הן מה שבאת בשבילו, והפתעה שלא נכתבה נשכחת עד הבוקר.</p>
<p>יש שתי וריאציות קלות יותר. ב-<strong>tabletop exercise</strong> רק עוברים על תרחיש בדיבור, בלי תקלה אמיתית, וזה מעולה ל-DR ולאירועי אבטחה. ב-<strong>"wheel of misfortune"</strong> משחזרים אירוע ישן ונותנים לתורן חדש להוביל אותו.</p>
<blockquote>💡 מהשטח: Game days הם האימון הכי טוב ל-on-call שיש. מהנדסים שטיפלו ב-failover מדומה של DB בצהריים רגועים בהרבה כשהם מטפלים באמיתי בחצות.</blockquote>
<p>אז המשפט על Redis עדיין נכון? אחרי ניסוי אחד, ב-11:00, עם השערה ו-stop condition, אתה יודע. אולי timeout חסר תקע את כל האתר לחצי דקה, ועכשיו זה טיקט ולא מוצאי שבת. כך או כך, במסמך אפשר לכתוב משהו טוב יותר מ"ממשיכה כרגיל": את התאריך שבו בדקת בפעם האחרונה.</p>
<p>בחר משפט אחד כזה מהמסמכים שלך, זה שאתה הכי פחות סומך עליו, ותהפוך אותו להשערה הראשונה שלך ב-staging. כדי להבין את ה-redundancy שאתה עומד לבדוק, קרא את השיעור על <a href="#/lesson/rel-ha">high availability</a>. לתרגילים גדולים יותר, כולל region שנפל, המשך אל <a href="#/lesson/rel-dr-drills">תרגילי DR ו-game days</a>.</p>`
      }
    }
  ],
  diagram: `steady state ──> hypothesis ──> inject fault (small blast radius)
      ^                                   |
      |                          observe vs baseline
      |                            /            \\
   fix & repeat  <── weakness found      hypothesis held -> expand radius
                     (cheap lesson!)       (confidence++)
   STOP CONDITION hit? -> abort & roll back immediately`,
  handsOn: [
    {
      cmd: "kubectl delete pod $(kubectl get pods -l app=web -o name | head -1 | cut -d/ -f2)",
      what: { en: "The simplest chaos experiment: kill one pod and watch whether users notice (error rate, latency).", he: "ניסוי ה-chaos הכי פשוט: להרוג pod אחד ולראות אם המשתמשים מרגישים (error rate, latency)." }
    },
    {
      cmd: "sudo tc qdisc add dev eth0 root netem delay 300ms 50ms loss 2%",
      what: { en: "On a test Linux box: add 300±50 ms latency and 2% packet loss. Remove with 'sudo tc qdisc del dev eth0 root'.", he: "על מכונת Linux לטסטים: להוסיף 300±50ms latency ו-2% packet loss. להסיר עם 'sudo tc qdisc del dev eth0 root'." }
    },
    {
      cmd: "stress-ng --cpu 4 --vm 2 --vm-bytes 1G --timeout 60s",
      what: { en: "Hog CPU and memory for 60 seconds to test autoscaling, throttling and alerts.", he: "לחנוק CPU וזיכרון ל-60 שניות כדי לבדוק autoscaling, throttling והתראות." }
    },
    {
      cmd: "aws fis start-experiment --experiment-template-id EXT123abc",
      what: { en: "Run a predefined AWS FIS experiment template (with CloudWatch stop conditions configured).", he: "להריץ תבנית ניסוי מוגדרת מראש ב-AWS FIS (עם stop conditions של CloudWatch)." }
    }
  ],
  mnemonic: {
    en: "\"SHIELD\": Steady state, Hypothesis, Inject, Evaluate, Learn, Do it again (bigger). And: \"Small blast, big lesson.\"",
    he: "\"SHIELD\": Steady state, Hypothesis, Inject, Evaluate, Learn, Do it again (בגדול יותר). וגם: \"פיצוץ קטן, שיעור גדול.\""
  },
  pitfalls: [
    { en: "Starting in production with a big blast radius and no stop conditions — that's not chaos engineering, it's an outage.", he: "להתחיל בפרודקשן עם blast radius גדול ובלי stop conditions — זה לא chaos engineering, זו השבתה." },
    { en: "Running experiments without a hypothesis or steady-state metric, so you can't tell if anything was learned.", he: "להריץ ניסויים בלי השערה או מטריקת steady state, ואז אי אפשר לדעת אם למדת משהו." },
    { en: "Not fixing the findings. Chaos experiments that produce a backlog nobody works on just prove you're fragile.", he: "לא לתקן את הממצאים. ניסויי chaos שמייצרים backlog שאף אחד לא עובד עליו רק מוכיחים שאתה שביר." },
    { en: "Surprising the on-call team or running during peak/launch events.", he: "להפתיע את צוות ה-on-call או להריץ בזמן שיא/השקה." }
  ],
  interview: [
    {
      q: { en: "How would you introduce chaos engineering to a team that has never done it?", he: "איך היית מכניס chaos engineering לצוות שאף פעם לא עשה את זה?" },
      a: { en: "Start with observability and a steady-state SLI. Pick a fault we believe we handle (e.g., killing one pod), write a hypothesis and stop conditions, run it in staging during business hours with the team watching. Fix findings, then run the same experiment on one prod instance. Grow through regular game days, then automate recurring experiments in CI/CD. Build trust by being transparent and starting small.", he: "מתחילים עם observability ו-SLI של steady state. בוחרים תקלה שאנחנו מאמינים שאנחנו מטפלים בה (למשל להרוג pod אחד), כותבים השערה ו-stop conditions, מריצים ב-staging בשעות העבודה כשהצוות צופה. מתקנים ממצאים, ואז מריצים את אותו ניסוי על instance אחד בפרודקשן. מתרחבים דרך game days קבועים, ואז מאטמטים ניסויים חוזרים ב-CI/CD. בונים אמון דרך שקיפות והתחלה קטנה." }
    },
    {
      q: { en: "What is a 'steady state hypothesis' and why base it on business metrics?", he: "מה זה 'steady state hypothesis' ולמה לבסס אותה על מטריקות עסקיות?" },
      a: { en: "It's a measurable statement of normal behavior that should hold during the fault, e.g. 'orders/min within 5% of baseline and p99 < 400 ms'. Business/user metrics capture what actually matters; CPU might spike during a failover and that's fine as long as users are unaffected.", he: "זו טענה מדידה על התנהגות נורמלית שאמורה להחזיק בזמן התקלה, למשל 'הזמנות לדקה בטווח 5% מה-baseline ו-p99 מתחת ל-400ms'. מטריקות עסקיות/משתמש תופסות את מה שבאמת חשוב; ה-CPU יכול לקפוץ בזמן failover וזה בסדר כל עוד המשתמשים לא נפגעים." }
    }
  ],
  quiz: [
    {
      q: { en: "What's the right first chaos experiment for a team new to it?", he: "מה ניסוי ה-chaos הראשון הנכון לצוות חדש בתחום?" },
      options: [
        { en: "Take down a full production region during peak traffic", he: "להפיל region שלם בפרודקשן בזמן שיא" },
        { en: "Kill a single pod/instance in staging with a hypothesis and stop conditions", he: "להרוג pod/instance בודד ב-staging עם השערה ו-stop conditions" },
        { en: "Randomly delete database tables to test backups", he: "למחוק טבלאות DB באקראי כדי לבדוק גיבויים" },
        { en: "Run Chaos Monkey in prod without telling anyone, for realism", he: "להריץ Chaos Monkey בפרודקשן בלי לספר לאף אחד, בשביל הריאליזם" }
      ],
      answer: 1,
      explain: { en: "Start small (low blast radius), in a safe environment, scientifically. Scale up only after you trust the basics.", he: "מתחילים קטן (blast radius נמוך), בסביבה בטוחה, בצורה מדעית. מגדילים רק אחרי שסומכים על הבסיס." }
    },
    {
      q: { en: "Which tool is a CNCF project for chaos experiments on Kubernetes using CRDs?", he: "איזה כלי הוא פרויקט CNCF לניסויי chaos על Kubernetes שמבוסס על CRDs?" },
      options: [
        { en: "Gremlin", he: "Gremlin" },
        { en: "AWS FIS", he: "AWS FIS" },
        { en: "LitmusChaos", he: "LitmusChaos" },
        { en: "JMeter", he: "JMeter" }
      ],
      answer: 2,
      explain: { en: "LitmusChaos (and Chaos Mesh) are CNCF Kubernetes-native tools. Gremlin is commercial SaaS, FIS is AWS-managed, JMeter is a load tester.", he: "LitmusChaos (וגם Chaos Mesh) הם כלי CNCF מותאמים ל-Kubernetes. Gremlin הוא SaaS מסחרי, FIS מנוהל ב-AWS, ו-JMeter הוא כלי load testing." }
    },
    {
      q: { en: "During an experiment the error rate crosses the predefined stop condition. What happens?", he: "באמצע ניסוי ה-error rate חוצה את ה-stop condition שהוגדר מראש. מה קורה?" },
      options: [
        { en: "Continue to see how bad it gets — more data", he: "ממשיכים לראות כמה גרוע זה נהיה — יותר דאטה" },
        { en: "Abort and roll back the fault immediately, then analyze", he: "עוצרים ומחזירים את התקלה מיד, ואז מנתחים" },
        { en: "Increase the blast radius", he: "מגדילים את ה-blast radius" },
        { en: "Page the CEO", he: "מעירים את המנכ\"ל" }
      ],
      answer: 1,
      explain: { en: "Stop conditions exist to protect users. Hitting one means the hypothesis is disproved — you already learned the lesson.", he: "Stop conditions קיימים כדי להגן על המשתמשים. אם הגעת לאחד, ההשערה הופרכה — כבר למדת את השיעור." }
    }
  ],
  related: ["rel-ha", "rel-incident-management", "rel-bcdr"]
});

INFRA.lessons.push({
  id: "rel-capacity-planning",
  track: "reliability",
  order: 8,
  icon: "📈",
  level: 3,
  minutes: 15,
  title: { en: "Capacity Planning & Load Testing", he: "Capacity Planning ו-Load Testing" },
  tldr: {
    en: "Know your limits before users find them: measure capacity with load tests, keep headroom (~30-50%), remember that latency explodes as utilization approaches 100%, and use Little's Law to size concurrency.",
    he: "תכיר את הגבולות שלך לפני שהמשתמשים ימצאו אותם: מודדים קיבולת עם load tests, שומרים headroom (~30-50%), זוכרים ש-latency מתפוצץ כשהניצול מתקרב ל-100%, ומשתמשים ב-Little's Law כדי לחשב concurrency."
  },
  intro: {
    en: `<p>"We're going on TV on the 14th. Will the site hold?" The question comes from marketing, and the email has your manager in copy. You check the dashboards: the database is at 85% CPU at peak, and the app servers are at 50%. Do you answer yes or no?</p>
<p>"There's room, 85 is less than 100" is the tempting answer, and it's wrong. To see why, you need to know how a system behaves as it fills up.</p>
<p>In this lesson you'll learn why the last 15% isn't really there, how to calculate concurrency with one short formula, how to run a load test that doesn't fool you, and how to answer an email like this one with a number and a date.</p>`,
    he: `<p>"אנחנו עולים לטלוויזיה ב-14 לחודש. האתר יחזיק?" השאלה מגיעה מהשיווק, והמנהל שלך מכותב. אתה בודק את הדשבורדים: ה-DB נמצא על 85% CPU בשיא, ושרתי האפליקציה על 50%. מה עונים, כן או לא?</p>
<p>"יש מקום, 85 זה פחות מ-100" היא תשובה מפתה, והיא שגויה. כדי להבין למה, צריך לדעת איך מערכת מתנהגת כשהיא מתמלאת.</p>
<p>בשיעור הזה תבין למה ה-15% האחרונים לא באמת קיימים, איך מחשבים concurrency בנוסחה קצרה אחת, איך עושים load test שלא עובד עליך, ואיך עונים על מייל כזה עם מספר ועם תאריך.</p>`
  },
  analogy: {
    en: "A highway. At 50% capacity, cars cruise. At 85%, one driver taps the brakes and a phantom jam appears. At 95%, you're parked. The road's 'throughput' barely rose from 85% to 95%, but travel time tripled. Servers, databases and queues behave exactly the same — that's the hockey stick.",
    he: "כביש מהיר. ב-50% קיבולת, המכוניות שטות. ב-85%, נהג אחד נוגע בברקס ופקק רפאים מופיע. ב-95%, אתה עומד. ה-'throughput' של הכביש כמעט לא עלה בין 85% ל-95%, אבל זמן הנסיעה שולש. שרתים, DBs ו-queues מתנהגים בדיוק אותו דבר — זה ה-hockey stick."
  },
  sections: [
    {
      h: { en: "The room you keep empty on purpose", he: "המקום שמשאירים ריק בכוונה" },
      body: {
        en: `<p><strong>Headroom</strong> is the spare capacity between your normal peak and the point where things break. On the bill it looks like waste. Here is what it buys you.</p>
<ul>
<li><strong>Failure.</strong> Losing 1 of 3 AZs puts +50% load on the rest (see N+1 in <a href="#/lesson/rel-ha">High Availability</a>).</li>
<li><strong>Spikes.</strong> A push notification or a TV ad can multiply the traffic by 3-10× within a minute. Autoscaling reacts more slowly than that: new nodes take 2-5 minutes, and then the app has to warm up.</li>
<li><strong>Deploys.</strong> A rolling update with maxUnavailable takes capacity away for a while.</li>
<li><strong>Latency.</strong> Waiting time grows non-linearly as you fill up, and that's the subject of the next section.</li>
</ul>
<p>How much to keep depends on how quickly you can add more. These are typical targets at peak:</p>
<table><tr><th>Resource</th><th>Typical target at peak</th></tr>
<tr><td>Stateless app CPU (with autoscaling)</td><td>50-70%</td></tr>
<tr><td>Database CPU</td><td>&lt; 50-60% (hard to scale fast)</td></tr>
<tr><td>Disk space</td><td>&lt; 70-80%, alert on days-until-full</td></tr>
<tr><td>Connection pools / thread pools</td><td>&lt; 70%</td></tr>
<tr><td>Network links</td><td>&lt; 50-60% sustained</td></tr></table>
<p>Compare the first two rows. App servers can run hotter, because autoscaling can add another one in minutes. A database is hard to scale fast, so it needs more empty space. In that light, our 85% on the database already looks worrying.</p>`,
        he: `<p><strong>Headroom</strong> הוא הקיבולת הפנויה בין השיא הרגיל שלך לבין הנקודה שבה דברים נשברים. בחשבון זה נראה כמו בזבוז. זה מה שקונים איתו:</p>
<ul>
<li><strong>כשלים.</strong> נפילה של 1 מתוך 3 AZs מוסיפה +50% עומס על השאר (ראה N+1 בשיעור על <a href="#/lesson/rel-ha">high availability</a>).</li>
<li><strong>קפיצות.</strong> Push notification או פרסומת בטלוויזיה יכולים להכפיל את הטראפיק פי 3-10 תוך דקה. ה-autoscaling מגיב לאט יותר: nodes חדשים לוקחים 2-5 דקות, ואז האפליקציה צריכה warm-up.</li>
<li><strong>Deploys.</strong> Rolling update עם maxUnavailable מוריד קיבולת לזמן מה.</li>
<li><strong>Latency.</strong> זמן ההמתנה (queuing delay) גדל באופן לא לינארי ככל שמתמלאים, ועל זה הסעיף הבא.</li>
</ul>
<p>כמה להשאיר תלוי בכמה מהר אפשר להוסיף עוד. אלה יעדים טיפוסיים בשיא:</p>
<table><tr><th>משאב</th><th>יעד טיפוסי בשיא</th></tr>
<tr><td>CPU של אפליקציה stateless (עם autoscaling)</td><td>50-70%</td></tr>
<tr><td>CPU של DB</td><td>&lt; 50-60% (קשה לעשות לו scale מהר)</td></tr>
<tr><td>מקום בדיסק</td><td>&lt; 70-80%, התראה על ימים-עד-מלא</td></tr>
<tr><td>Connection pools / thread pools</td><td>&lt; 70%</td></tr>
<tr><td>קווי רשת</td><td>&lt; 50-60% לאורך זמן</td></tr></table>
<p>השווה בין שתי השורות הראשונות. שרתי אפליקציה יכולים לרוץ חם יותר, כי autoscaling מוסיף עוד אחד תוך דקות. ל-DB קשה לעשות scale מהר, אז הוא צריך יותר מקום פנוי. באור הזה, ה-85% שלנו ב-DB כבר נראים מדאיגים.</p>`
      }
    },
    {
      h: { en: "Flat, flat, flat, wall", he: "שטוח, שטוח, שטוח, קיר" },
      body: {
        en: `<p>Think of a checkout line in a supermarket. When the cashier is busy half of the time, you hardly wait. When the cashier is busy nearly all the time, every small delay builds a line, and the line has no quiet moment in which to shrink.</p>
<p>Queueing theory puts numbers on it. In the simplest model (M/M/1) the average response time is <code>R = S / (1 − ρ)</code>, where <code>S</code> is the service time and <code>ρ</code> is the utilization. Take S = 10 ms, and before you look at the table, guess the response time at 90%:</p>
<table><tr><th>Utilization ρ</th><th>Multiplier 1/(1−ρ)</th><th>Avg response</th></tr>
<tr><td>50%</td><td>2×</td><td>20 ms</td></tr>
<tr><td>70%</td><td>3.3×</td><td>33 ms</td></tr>
<tr><td>80%</td><td>5×</td><td>50 ms</td></tr>
<tr><td>90%</td><td>10×</td><td>100 ms</td></tr>
<tr><td>95%</td><td>20×</td><td>200 ms</td></tr>
<tr><td>99%</td><td>100×</td><td>1,000 ms</td></tr></table>
<p>Going from 50% to 90% utilization doesn't make you "40% busier". It makes requests 5× slower. The tail latency (p99) is even worse than the average. Real systems with many workers (M/M/c) bend later and more sharply, but the shape is the same: flat, and then a wall. Because of that shape people call it the hockey stick.</p>
<blockquote>💡 Real world: "The DB is only at 85% CPU, we have room" is a famous last sentence. At 85% a small spike pushes it into the wall, queries pile up, connection pools are exhausted, and the app servers start timing out. The result is a cascading failure that started with "just" 15% more traffic.</blockquote>
<p>So utilization tells you how close the wall is. It doesn't tell you how many pods or connections to configure. For that there's another formula.</p>`,
        he: `<p>חשוב על תור לקופה בסופר. כשהקופאי עסוק חצי מהזמן, אתה כמעט לא מחכה. כשהוא עסוק כמעט כל הזמן, כל עיכוב קטן בונה תור, ואין רגע שקט שבו התור יכול להתקצר.</p>
<p>תורת התורים שמה על זה מספרים. במודל הפשוט ביותר (M/M/1) זמן התגובה הממוצע הוא <code>R = S / (1 − ρ)</code>, כש-<code>S</code> הוא זמן השירות ו-<code>ρ</code> הוא הניצול. קח S = 10ms, ולפני שאתה מסתכל בטבלה, נחש את זמן התגובה ב-90%:</p>
<table><tr><th>ניצול ρ</th><th>מכפיל 1/(1−ρ)</th><th>זמן תגובה ממוצע</th></tr>
<tr><td>50%</td><td>2×</td><td>20ms</td></tr>
<tr><td>70%</td><td>3.3×</td><td>33ms</td></tr>
<tr><td>80%</td><td>5×</td><td>50ms</td></tr>
<tr><td>90%</td><td>10×</td><td>100ms</td></tr>
<tr><td>95%</td><td>20×</td><td>200ms</td></tr>
<tr><td>99%</td><td>100×</td><td>1,000ms</td></tr></table>
<p>מעבר מ-50% ל-90% ניצול לא הופך אותך ל"עסוק ב-40% יותר". הוא הופך את הבקשות לאיטיות פי 5. ה-tail latency (p99) גרוע אפילו יותר מהממוצע. מערכות אמיתיות עם הרבה workers (M/M/c) מתעקמות מאוחר יותר ובחדות יותר, אבל הצורה זהה: שטוח, ואז קיר. בגלל הצורה הזאת קוראים לזה hockey stick.</p>
<blockquote>💡 מהשטח: "ה-DB רק על 85% CPU, יש לנו מקום" זה משפט אחרון מפורסם. ב-85% קפיצה קטנה דוחפת אותו לקיר, השאילתות נערמות, ה-connection pools נגמרים, ושרתי האפליקציה מתחילים להיכנס ל-timeouts. התוצאה היא cascading failure שהתחיל מ"רק" 15% יותר טראפיק.</blockquote>
<p>אז הניצול אומר לך כמה הקיר קרוב. הוא לא אומר כמה Pod-ים או connections להגדיר. בשביל זה יש נוסחה אחרת.</p>`
      }
    },
    {
      h: { en: "One formula for pods, pools and queues", he: "נוסחה אחת ל-Pod-ים, ל-pools ולתורים" },
      body: {
        en: `<p><strong>Little's Law</strong> holds for any stable system: <strong>average items in the system (L) = arrival rate (λ) × average time in the system (W)</strong>. It makes no assumptions about distributions, which makes it the most useful formula in capacity planning:</p>
<pre>L = λ × W
300 in-flight = 2000 req/s × 0.150 s</pre>
<p>Read it as: 2,000 requests arrive every second, each one stays for 0.15 s, so at any moment <strong>300 requests are in flight</strong>. Now you can size things. If each pod handles 50 concurrent requests, you need 6 pods, or 9 with headroom for the loss of an AZ.</p>
<p>The same formula sizes a <strong>DB connection pool</strong>. 500 queries/s × 20 ms = 10 busy connections on average. A pool of 100 is massive overkill, and a pool of 5 will queue.</p>
<p>It also explains why latency is so dangerous. Say the DB slows down from 20 ms to 200 ms, while the traffic stays at the same 500 q/s. Suddenly you need 100 connections. A slow dependency → an exhausted pool → an outage, without a single extra user.</p>
<p>And it works for <strong>queues</strong>. When 1,000 msgs/s arrive and each takes 30 s to process, 30,000 messages are in flight, so size the consumers accordingly.</p>
<p>The formula gives you a starting point. The only way to know is to try.</p>`,
        he: `<p><strong>Little's Law</strong> נכון לכל מערכת יציבה: <strong>מספר הפריטים הממוצע במערכת (L) = קצב ההגעה (λ) × הזמן הממוצע במערכת (W)</strong>. אין בו הנחות על התפלגויות, ולכן זו הנוסחה הכי שימושית ב-capacity planning:</p>
<pre>L = λ × W
300 in-flight = 2000 req/s × 0.150 s</pre>
<p>קרא את זה ככה: 2,000 בקשות מגיעות בכל שנייה (req/s), כל אחת נשארת 0.15 שניות, אז בכל רגע יש <strong>300 בקשות in flight</strong>. עכשיו אפשר לחשב גדלים. אם כל Pod מטפל ב-50 בקשות במקביל, צריך 6 Pod-ים, או 9 עם headroom לנפילת AZ.</p>
<p>אותה נוסחה נותנת את הגודל של <strong>connection pool ל-DB</strong>. 500 queries/s × 20ms = בממוצע 10 connections תפוסים. Pool של 100 הוא overkill רציני, ו-pool של 5 ייצור תור.</p>
<p>היא גם מסבירה למה latency כל כך מסוכן. נניח שה-DB מאט מ-20ms ל-200ms, והטראפיק נשאר אותם 500 q/s. פתאום צריך 100 connections. תלות איטית ← pool exhaustion ← השבתה, בלי אף משתמש נוסף.</p>
<p>והיא עובדת גם על <strong>queues</strong>. כשמגיעות 1,000 הודעות לשנייה וכל אחת לוקחת 30 שניות עיבוד, יש 30,000 הודעות in flight, אז מגדירים consumers בהתאם.</p>
<p>הנוסחה נותנת נקודת התחלה. הדרך היחידה לדעת היא לנסות.</p>`
      }
    },
    {
      h: { en: "Finding the wall before the users do", he: "למצוא את הקיר לפני המשתמשים" },
      body: {
        en: `<p>A load test pushes traffic into the system until you learn something. Choose the tool mostly by the language your team is comfortable with, because you'll have to maintain the scripts:</p>
<table><tr><th>Tool</th><th>Scripts in</th><th>Notes</th></tr>
<tr><td>k6 (Grafana)</td><td>JavaScript</td><td>CLI-first, efficient Go engine, thresholds that fail CI (e.g., p95 &lt; 300 ms)</td></tr>
<tr><td>JMeter (Apache)</td><td>GUI / XML</td><td>Veteran, protocols galore (JDBC, JMS, LDAP), heavier on resources</td></tr>
<tr><td>Locust</td><td>Python</td><td>User behavior as Python classes, distributed workers, web UI</td></tr>
<tr><td>Gatling</td><td>Scala/Java/Kotlin</td><td>High-performance, nice HTML reports</td></tr></table>
<p>More important than the tool is the question you're asking. There are four kinds of tests, and each answers a different one. <strong>Load</strong> checks the peak you expect. <strong>Stress</strong> ramps up until something breaks, in order to find the knee of the curve. <strong>Spike</strong> jumps from 0 to 10× in seconds, like our TV ad. <strong>Soak</strong> keeps a normal load for 8-24 h and finds memory leaks and disks that fill up with logs.</p>
<p>Load tests can also lie, and they usually lie in your favor.</p>
<blockquote>⚠️ Production tip: use realistic data and a realistic traffic mix. 10,000 requests for the same cached product page prove that your cache works, and nothing else. Make sure the load generator itself isn't the bottleneck (watch its CPU). And use open-model arrival rates: closed-loop tools, which wait for a response before the next request, hide latency problems ("coordinated omission").</blockquote>
<p>When the test ends you have one valuable number: the RPS at which latency is still acceptable. Now you can put a date next to it.</p>`,
        he: `<p>Load test דוחף טראפיק למערכת עד שלומדים משהו. את הכלי בחר בעיקר לפי השפה שנוחה לצוות, כי תצטרכו לתחזק את הסקריפטים:</p>
<table><tr><th>כלי</th><th>כותבים ב-</th><th>הערות</th></tr>
<tr><td>k6 (Grafana)</td><td>JavaScript</td><td>CLI-first, מנוע Go יעיל, thresholds שמכשילים את ה-CI (למשל p95 מתחת ל-300ms)</td></tr>
<tr><td>JMeter (Apache)</td><td>GUI / XML</td><td>ותיק, המון פרוטוקולים (JDBC, JMS, LDAP), כבד יותר במשאבים</td></tr>
<tr><td>Locust</td><td>Python</td><td>התנהגות משתמש כ-classes בפייתון, workers מבוזרים, web UI</td></tr>
<tr><td>Gatling</td><td>Scala/Java/Kotlin</td><td>ביצועים גבוהים, דוחות HTML יפים</td></tr></table>
<p>חשובה יותר מהכלי היא השאלה שאתה שואל. יש ארבעה סוגי טסטים, וכל אחד עונה על שאלה אחרת. <strong>Load</strong> בודק את השיא הצפוי. <strong>Stress</strong> מעלה את העומס עד שמשהו נשבר, כדי למצוא את ה-knee של העקומה. <strong>Spike</strong> קופץ מ-0 לפי 10 תוך שניות, כמו פרסומת הטלוויזיה שלנו. <strong>Soak</strong> שומר על עומס רגיל במשך 8-24 שעות, ומוצא memory leaks ודיסקים שמתמלאים בלוגים.</p>
<p>Load tests גם יודעים לשקר, ובדרך כלל הם משקרים לטובתך.</p>
<blockquote>⚠️ טיפ לפרודקשן: תשתמש בדאטה ובתמהיל טראפיק ריאליסטיים. 10,000 בקשות לאותו עמוד מוצר שיושב ב-cache מוכיחות שה-cache עובד, ותו לא. תוודא שמחולל העומס עצמו הוא לא צוואר הבקבוק (תסתכל על ה-CPU שלו). ותעבוד עם open-model arrival rates: כלים שמחכים לתשובה לפני הבקשה הבאה מסתירים בעיות latency ("coordinated omission").</blockquote>
<p>כשהטסט נגמר יש לך מספר אחד יקר: ה-RPS שבו ה-latency עדיין סביר. עכשיו אפשר לשים לידו תאריך.</p>`
      }
    },
    {
      h: { en: "Answering \"will it hold?\" with a date", he: "לענות על \"האתר יחזיק?\" עם תאריך" },
      body: {
        en: `<p>There are two kinds of growth, and you plan for them differently.</p>
<p><strong>Organic growth</strong> is slow and predictable. Take 6-12 months of peak metrics (not averages!), fit a trend, and calculate when each resource reaches its target. Example: the peak RPS grows 8% month over month, and today it's 4,000 RPS. You tested 10,000 RPS at acceptable latency, and your target maximum is 60% of that, so 6,000 RPS. Then 4,000 × 1.08ⁿ = 6,000 → n ≈ 5.3 months. Order the hardware, raise the quotas or shard the DB <em>before</em> month 5.</p>
<p><strong>Peak events</strong> don't follow a trend: Black Friday, a product launch, a marketing campaign, the World Cup final, the last day for filing taxes. Treat each one as a project:</p>
<ul>
<li>Get a traffic estimate from the business, and multiply it by 2. Marketing is optimistic, virality is not.</li>
<li>Load test to that number plus headroom, weeks before.</li>
<li><strong>Pre-scale</strong>, because autoscaling is too slow for a cliff. Pre-warm caches and load balancers, and raise the cloud quotas.</li>
<li>Freeze changes around the event, and staff a war room on the day.</li>
<li>Prepare switches for load shedding: disable recommendations, serve static pages, queue checkouts.</li>
</ul>
<p>Now you can write back to marketing: "Not as it is today. The database is at 85% at peak, and a small spike will push it over. Send me your traffic estimate by Sunday. We'll load test to twice that number, scale up before the broadcast, and tell you a week ahead whether we're ready." That's an answer they can plan with, and you didn't have to guess.</p>
<p>To design the test itself, continue to <a href="#/lesson/load-testing-deep">Load Testing in Depth</a>. To practice failing at peak before the peak arrives, there's <a href="#/lesson/rel-chaos-engineering">Chaos Engineering</a>.</p>`,
        he: `<p>יש שני סוגי גידול, ומתכננים אותם אחרת.</p>
<p><strong>גידול אורגני</strong> הוא איטי וצפוי. לוקחים 6-12 חודשים של מטריקות שיא (לא ממוצעים!), מתאימים מגמה, ומחשבים מתי כל משאב יגיע ליעד שלו. דוגמה: ה-RPS בשיא גדל ב-8% מחודש לחודש, והיום הוא 4,000 RPS. בדקת 10,000 RPS ב-latency סביר, והיעד המקסימלי שלך הוא 60% מזה, כלומר 6,000 RPS. אז 4,000 × 1.08ⁿ = 6,000 ← n ≈ 5.3 חודשים. מזמינים חומרה, מעלים quotas או עושים sharding ל-DB <em>לפני</em> חודש 5.</p>
<p><strong>אירועי שיא</strong> לא הולכים לפי מגמה: Black Friday, השקת מוצר, קמפיין שיווקי, גמר המונדיאל, היום האחרון להגשת דוחות למס הכנסה. מתייחסים לכל אחד מהם כפרויקט:</p>
<ul>
<li>מקבלים הערכת טראפיק מהביזנס, וכופלים ב-2. השיווק אופטימי, ויראליות לא.</li>
<li>עושים load test למספר הזה ועוד headroom, שבועות לפני.</li>
<li>עושים <strong>pre-scale</strong>, כי autoscaling איטי מדי בשביל צוק. עושים pre-warm ל-caches ול-Load Balancers, ומעלים quotas בענן.</li>
<li>מקפיאים שינויים (change freeze) סביב האירוע, ומאיישים war room ביום עצמו.</li>
<li>מכינים מתגי load shedding: לכבות המלצות, להגיש עמודים סטטיים, לשים checkouts בתור.</li>
</ul>
<p>עכשיו אפשר לענות לשיווק: "לא במצב של היום. ה-DB על 85% בשיא, וקפיצה קטנה תפיל אותו. שלחו לי הערכת טראפיק עד יום ראשון. נעשה load test לעומס כפול מזה, נגדיל את המערכת לפני השידור, ונגיד לכם שבוע מראש אם אנחנו מוכנים." זו תשובה שאפשר לתכנן איתה, ולא היית צריך לנחש.</p>
<p>כדי לתכנן את הטסט עצמו, המשך אל <a href="#/lesson/load-testing-deep">load testing לעומק</a>. וכדי להתאמן על כשל בשיא לפני שהשיא מגיע, יש את השיעור על <a href="#/lesson/rel-chaos-engineering">chaos engineering</a>.</p>`
      }
    }
  ],
  diagram: `latency
  |                                        *
  |                                       *
  |                                     *
  |                                  *        <- the wall (~85-95%)
  |                            *
  |              *   *   *
  |  *   *   *
  +----+----+----+----+----+----+----+----+--> utilization
      10%  20%  30%  50%  60%  70%  80%  90% 100%

  Little's Law:  L (in flight) = lambda (req/s) x W (seconds)`,
  handsOn: [
    {
      cmd: "k6 run --vus 100 --duration 2m script.js",
      what: { en: "Run a k6 load test with 100 virtual users for 2 minutes; add thresholds like http_req_duration: ['p(95)<300'] in the script to fail CI on regressions.", he: "להריץ load test ב-k6 עם 100 virtual users ל-2 דקות; להוסיף thresholds כמו http_req_duration: ['p(95)<300'] בסקריפט כדי להכשיל את ה-CI ברגרסיות." }
    },
    {
      cmd: "locust -f locustfile.py --headless -u 500 -r 50 -t 10m --host https://staging.example.com",
      what: { en: "Locust headless: ramp to 500 users at 50 users/s for 10 minutes against staging.", he: "Locust בלי UI: עלייה ל-500 משתמשים בקצב 50 לשנייה למשך 10 דקות מול staging." }
    },
    {
      cmd: "node -e \"const lambda=2000, W=0.15; console.log('in flight:', lambda*W)\"",
      what: { en: "Little's Law in one line: change W to 1.5 s and see what a slow dependency does to concurrency.", he: "Little's Law בשורה אחת: תשנה את W ל-1.5 שניות ותראה מה תלות איטית עושה ל-concurrency." }
    },
    {
      cmd: "node -e \"for (const p of [0.5,0.7,0.8,0.9,0.95,0.99]) console.log(p*100+'%', (10/(1-p)).toFixed(0)+' ms')\"",
      what: { en: "Print the M/M/1 hockey stick for a 10 ms service time.", he: "להדפיס את ה-hockey stick של M/M/1 עבור זמן שירות של 10ms." }
    }
  ],
  mnemonic: {
    en: "\"Little's Law: Lines = Lambda × Wait\". And the hockey stick: \"80 is the new 100\" — plan as if 80% utilization is full.",
    he: "\"Little's Law: התור = קצב × המתנה\" (L = λW). וה-hockey stick: \"80 זה ה-100 החדש\" — מתכננים כאילו 80% ניצול זה מלא."
  },
  pitfalls: [
    { en: "Planning from averages. Daily average CPU of 30% can hide a 95% peak at 20:00 — always plan for peak (p95/p99 of load).", he: "לתכנן לפי ממוצעים. ממוצע יומי של 30% CPU יכול להסתיר שיא של 95% ב-20:00 — תמיד מתכננים לשיא (p95/p99 של העומס)." },
    { en: "Relying on autoscaling for sudden spikes. Scaling takes minutes; a flash crowd takes seconds. Pre-scale for known events.", he: "לסמוך על autoscaling בקפיצות פתאומיות. Scaling לוקח דקות; flash crowd לוקח שניות. עושים pre-scale לאירועים ידועים." },
    { en: "Load testing unrealistic traffic (one URL, cached, tiny dataset) or with a saturated load generator, producing beautiful but meaningless numbers.", he: "לעשות load test עם טראפיק לא ריאליסטי (URL אחד, ב-cache, dataset זעיר) או עם מחולל עומס חנוק, מה שמייצר מספרים יפים וחסרי משמעות." },
    { en: "Forgetting non-CPU limits: connection pools, file descriptors, cloud API quotas, NAT gateway ports, DB max_connections, licenses.", he: "לשכוח מגבלות שאינן CPU: connection pools, file descriptors, quotas של APIs בענן, ports ב-NAT gateway, max_connections ב-DB, רישיונות." }
  ],
  interview: [
    {
      q: { en: "Your service handles 3,000 req/s with 200 ms average latency. How many concurrent requests are in flight, and how many instances do you need if each handles 100 concurrently?", he: "השירות שלך מטפל ב-3,000 req/s עם latency ממוצע של 200ms. כמה בקשות in flight במקביל, וכמה instances צריך אם כל אחד מטפל ב-100 במקביל?" },
      a: { en: "Little's Law: L = 3,000 × 0.2 = 600 in flight → 6 instances at 100% of their concurrency. Targeting ~60-70% utilization → 9-10. To also survive losing one of three AZs at that target, go to 12-15 (4-5 per AZ); 9 (3 per AZ) only survives an AZ loss at full concurrency, with no headroom.", he: "Little's Law: L = 3,000 × 0.2 = 600 in flight ← 6 instances ב-100% מה-concurrency שלהם. ביעד של ~60-70% ניצול ← 9-10. כדי לשרוד גם נפילה של AZ אחד מתוך שלושה ביעד הזה, הולכים ל-12-15 (4-5 בכל AZ); 9 (3 בכל AZ) שורדים נפילת AZ רק בניצול מלא, בלי headroom." }
    },
    {
      q: { en: "Why does latency increase sharply as utilization approaches 100%?", he: "למה ה-latency עולה בחדות כשהניצול מתקרב ל-100%?" },
      a: { en: "Because of queueing: arrivals are bursty, so as the server gets busier, new requests increasingly find it occupied and wait. In M/M/1, response time is S/(1−ρ): 2× at 50%, 10× at 90%, 100× at 99%. That's why we keep headroom and alert on saturation well before 100%.", he: "בגלל תורים: הבקשות מגיעות בפרצים, אז ככל שהשרת עסוק יותר, יותר בקשות חדשות מוצאות אותו תפוס ומחכות. ב-M/M/1 זמן התגובה הוא S/(1−ρ): פי 2 ב-50%, פי 10 ב-90%, פי 100 ב-99%. בגלל זה שומרים headroom ומתריעים על saturation הרבה לפני 100%." }
    }
  ],
  quiz: [
    {
      q: { en: "An API receives 1,000 req/s and each request spends 50 ms in the service. On average, how many requests are in flight?", he: "API מקבל 1,000 req/s וכל בקשה מבלה 50ms בשירות. בממוצע, כמה בקשות in flight?" },
      options: [
        { en: "20", he: "20" },
        { en: "50", he: "50" },
        { en: "500", he: "500" },
        { en: "50,000", he: "50,000" }
      ],
      answer: 1,
      explain: { en: "L = λW = 1,000 × 0.05 = 50. (50,000 is the classic mistake of using 50 instead of 0.05 seconds.)", he: "L = λW = 1,000 × 0.05 = 50. (50,000 זו הטעות הקלאסית של להשתמש ב-50 במקום 0.05 שניות.)" }
    },
    {
      q: { en: "In a simple M/M/1 model, moving utilization from 50% to 90% changes average response time by:", he: "במודל M/M/1 פשוט, מעבר מ-50% ל-90% ניצול משנה את זמן התגובה הממוצע פי:" },
      options: [
        { en: "1.8× (proportional to load)", he: "פי 1.8 (פרופורציונלי לעומס)" },
        { en: "No change until 100%", he: "אין שינוי עד 100%" },
        { en: "5× (from 2× to 10× the service time)", he: "פי 5 (מפי 2 לפי 10 מזמן השירות)" },
        { en: "100×", he: "פי 100" }
      ],
      answer: 2,
      explain: { en: "1/(1−0.5) = 2 and 1/(1−0.9) = 10, so 5× slower. Latency is non-linear in utilization.", he: "1/(1−0.5) = 2 ו-1/(1−0.9) = 10, כלומר פי 5 יותר איטי. ה-latency לא לינארי ביחס לניצול." }
    },
    {
      q: { en: "Which test type is best for finding a slow memory leak?", he: "איזה סוג טסט הכי טוב למציאת memory leak איטי?" },
      options: [
        { en: "Spike test", he: "Spike test" },
        { en: "Stress test", he: "Stress test" },
        { en: "Soak test (normal load for many hours)", he: "Soak test (עומס רגיל להרבה שעות)" },
        { en: "Unit test", he: "Unit test" }
      ],
      answer: 2,
      explain: { en: "Leaks, unrotated logs and connection leaks only show up over time. Stress/spike tests are short and focus on limits and bursts.", he: "Leaks, לוגים שלא עוברים rotation ודליפות connections מופיעים רק לאורך זמן. Stress/spike tests קצרים ומתמקדים בגבולות ובפרצים." }
    },
    {
      q: { en: "Marketing announces a TV campaign expected to bring 5× traffic within one minute. Best preparation?", he: "השיווק מודיע על קמפיין טלוויזיה שצפוי להביא פי 5 טראפיק תוך דקה. מה ההכנה הכי טובה?" },
      options: [
        { en: "Rely on the HPA — that's what autoscaling is for", he: "לסמוך על ה-HPA — בשביל זה יש autoscaling" },
        { en: "Load test beforehand, pre-scale before air time, raise quotas, prepare load-shedding switches", he: "Load test מראש, pre-scale לפני השידור, להעלות quotas, להכין מתגי load shedding" },
        { en: "Deploy a big refactor the same morning so it's ready", he: "לעשות deploy לריפקטור גדול באותו בוקר כדי שיהיה מוכן" },
        { en: "Lower the SLO for that day and hope", he: "להוריד את ה-SLO לאותו יום ולקוות" }
      ],
      answer: 1,
      explain: { en: "Autoscaling reacts in minutes, the spike arrives in seconds. Known peaks need pre-scaling, testing, a change freeze and degradation plans.", he: "Autoscaling מגיב תוך דקות, הקפיצה מגיעה תוך שניות. שיאים ידועים דורשים pre-scale, טסטים, change freeze ותוכניות degradation." }
    }
  ],
  playground: "scaling",
  related: ["rel-ha", "obs-golden-signals", "rel-chaos-engineering", "load-testing-deep"]
});

/* ---------------- Glossary ---------------- */
[
  ["SLI", "Service Level Indicator: a measured ratio of good events to valid events, e.g. % of requests under 300 ms.", "Service Level Indicator: יחס נמדד של אירועים טובים לאירועים תקינים, למשל % בקשות מתחת ל-300ms.", "rel-sli-slo-sla"],
  ["SLO", "Service Level Objective: an internal target for an SLI over a time window, e.g. 99.9% over 28 days.", "Service Level Objective: יעד פנימי ל-SLI על פני חלון זמן, למשל 99.9% על 28 יום.", "rel-sli-slo-sla"],
  ["SLA", "Service Level Agreement: a contract with customers that defines penalties (usually service credits) if availability falls below a threshold.", "Service Level Agreement: חוזה מול לקוחות שמגדיר קנסות (בדרך כלל service credits) אם ה-availability יורד מתחת לסף.", "rel-sli-slo-sla"],
  ["Nines", "Shorthand for availability: 'three nines' = 99.9% ≈ 43.8 min downtime per month; each extra nine is 10× less.", "קיצור ל-availability: 'three nines' = 99.9% ≈ 43.8 דקות downtime בחודש; כל nine נוסף זה פי 10 פחות.", "rel-sli-slo-sla"],
  ["Error budget", "1 − SLO: the amount of failure you can afford in a window, spent on deploys and experiments.", "1 − SLO: כמות הכשלים שמותר לך בחלון זמן, שמבזבזים על deploys וניסויים.", "rel-error-budgets"],
  ["Burn rate", "How fast the error budget is consumed relative to the SLO pace: observed error rate / (1 − SLO).", "כמה מהר נצרך ה-error budget ביחס לקצב ה-SLO: error rate נמדד / (1 − SLO).", "rel-error-budgets"],
  ["Error budget policy", "Pre-agreed rules for what happens as budget depletes, typically a feature freeze when it's exhausted.", "חוקים מוסכמים מראש למה שקורה כשה-budget מתרוקן, בדרך כלל feature freeze כשהוא נגמר.", "rel-error-budgets"],
  ["Composite availability", "Availability of a chain of dependencies: serial components multiply (0.999³ ≈ 99.7%).", "ה-availability של שרשרת תלויות: רכיבים בטור מוכפלים (0.999³ ≈ 99.7%).", "rel-error-budgets"],
  ["SPOF", "Single Point Of Failure: a component whose failure takes down the whole service.", "Single Point Of Failure: רכיב שהכשל שלו מפיל את כל השירות.", "rel-ha"],
  ["N+1", "Provisioning one more unit than needed for peak load, so one can fail without overload.", "להקצות יחידה אחת יותר ממה שצריך לשיא, כדי שאחת תוכל ליפול בלי עומס יתר.", "rel-ha"],
  ["Active-active", "All redundant nodes serve traffic simultaneously; failover is just removing the dead one.", "כל ה-nodes מגישים טראפיק במקביל; failover זה פשוט להוציא את המת.", "rel-ha"],
  ["Active-passive", "A primary serves traffic while a standby waits to be promoted on failure.", "Primary מגיש טראפיק בזמן ש-standby מחכה ל-promote במקרה של כשל.", "rel-ha"],
  ["Failover", "Automatically or manually shifting traffic/role from a failed component to a healthy redundant one.", "העברה אוטומטית או ידנית של טראפיק/תפקיד מרכיב שנפל לרכיב גיבוי בריא.", "rel-ha"],
  ["Split brain", "Two nodes both believe they're primary and accept conflicting writes; prevented with quorum.", "שני nodes שכל אחד מהם חושב שהוא ה-primary ומקבל כתיבות סותרות; מונעים עם quorum.", "rel-ha"],
  ["RPO", "Recovery Point Objective: maximum acceptable data loss, measured in time before the disaster.", "Recovery Point Objective: אובדן הדאטה המקסימלי המקובל, נמדד בזמן לפני האסון.", "rel-bcdr"],
  ["RTO", "Recovery Time Objective: maximum acceptable time from disaster until service is restored.", "Recovery Time Objective: הזמן המקסימלי המקובל מהאסון ועד שהשירות חוזר.", "rel-bcdr"],
  ["Pilot light", "DR strategy where data is replicated live but compute is off/minimal until a disaster.", "אסטרטגיית DR שבה הדאטה משוכפל live אבל ה-compute כבוי/מינימלי עד לאסון.", "rel-bcdr"],
  ["Warm standby", "DR strategy with a full but scaled-down copy of production running in another region.", "אסטרטגיית DR עם עותק מלא אבל מוקטן של הפרודקשן שרץ ב-region אחר.", "rel-bcdr"],
  ["Immutable backup", "A backup that cannot be modified or deleted until retention expires (e.g., S3 Object Lock), even by admins.", "גיבוי שאי אפשר לשנות או למחוק עד שה-retention נגמר (למשל S3 Object Lock), אפילו לא אדמין.", "rel-bcdr"],
  ["3-2-1 rule", "Keep 3 copies of data on 2 different media with 1 off-site (extended: +1 immutable, 0 restore errors).", "להחזיק 3 עותקים של הדאטה על 2 סוגי מדיה עם 1 מחוץ לאתר (בגרסה המורחבת: +1 immutable, 0 שגיאות שחזור).", "rel-bcdr"],
  ["Incident Commander", "The person who coordinates an incident: decisions, task assignment, communication — not hands-on debugging.", "האדם שמתאם את האירוע: החלטות, חלוקת משימות, תקשורת — לא מדבג בעצמו.", "rel-incident-management"],
  ["Blameless postmortem", "A post-incident review that focuses on systemic causes and action items, not on blaming individuals.", "תחקיר אחרי אירוע שמתמקד בסיבות מערכתיות וב-action items, לא בהאשמת אנשים.", "rel-incident-management"],
  ["MTTR", "Mean Time To Recover/Restore: average time from failure start until service is restored.", "Mean Time To Recover/Restore: הזמן הממוצע מתחילת הכשל ועד שהשירות חוזר.", "rel-incident-management"],
  ["MTBF", "Mean Time Between Failures: average uptime between incidents; availability ≈ MTBF / (MTBF + MTTR).", "Mean Time Between Failures: זמן תקינות ממוצע בין אירועים; availability ≈ MTBF / (MTBF + MTTR).", "rel-incident-management"],
  ["Canary deployment", "Releasing a new version to a small % of traffic and expanding only if metric gates pass.", "שחרור גרסה חדשה לאחוז קטן מהטראפיק והרחבה רק אם ה-metric gates עוברים.", "rel-deployments"],
  ["Blue/green deployment", "Two full environments; deploy to the idle one, then switch all traffic at once (instant rollback).", "שתי סביבות מלאות; עושים deploy לזו שלא פעילה ומעבירים את כל הטראפיק בבת אחת (rollback מיידי).", "rel-deployments"],
  ["Feature flag", "A runtime toggle that decouples deploying code from releasing a feature to users.", "מתג בזמן ריצה שמפריד בין deploy של קוד לבין שחרור פיצ'ר למשתמשים.", "rel-deployments"],
  ["Blast radius", "How much of the system or user base is affected if a change or experiment goes wrong.", "כמה מהמערכת או מהמשתמשים נפגעים אם שינוי או ניסוי משתבש.", "rel-chaos-engineering"],
  ["Game day", "A planned exercise where a team injects failures and practices response as if it were real.", "תרגיל מתוכנן שבו צוות מזריק כשלים ומתרגל תגובה כאילו זה אמיתי.", "rel-chaos-engineering"],
  ["Little's Law", "L = λW: items in a system = arrival rate × time each spends in it; used to size concurrency and pools.", "L = λW: פריטים במערכת = קצב הגעה × הזמן שכל אחד מבלה בה; משמש לחישוב concurrency ו-pools.", "rel-capacity-planning"]
].forEach(([term, en, he, lesson]) => INFRA.glossary.push({ term, track: "reliability", def: { en, he }, lesson }));
