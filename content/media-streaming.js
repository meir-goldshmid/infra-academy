window.INFRA = window.INFRA || { lessons: [], glossary: [], scenarios: [] };
INFRA.paths = INFRA.paths || [];

// ---------------------------------------------------------------------------
// Track "media": Video & Streaming
// ---------------------------------------------------------------------------

INFRA.lessons.push({
  id: "media-upload-vs-download",
  track: "media",
  order: 1,
  icon: "⬆️",
  level: 2,
  minutes: 13,
  title: { en: "Upload vs Download: Asymmetric Links, Resumable Uploads, Fast Downloads", he: "Upload מול download: קווים א-סימטריים, העלאות שאפשר לחדש והורדות מהירות" },
  tldr: {
    en: "Home and mobile links upload 5-20x slower than they download, so a 2 GB upload takes minutes and dies on the first hiccup. Send big files in independent chunks (S3 multipart, tus, GCS resumable) straight to storage with presigned URLs, and speed downloads with a CDN, range requests and parallel chunks. Ingress is free; egress is the bill.",
    he: "קווים ביתיים וסלולריים מעלים פי 5-20 לאט יותר ממה שהם מורידים, אז upload של 2 GB לוקח דקות ונופל בתקלה הראשונה. שולחים קבצים גדולים ב-chunks עצמאיים (S3 multipart, tus, GCS resumable) ישר ל-storage עם presigned URLs, ומאיצים הורדות עם CDN, range requests ו-chunks במקביל. Ingress בחינם; egress הוא החשבון."
  },
  intro: {
    en: `<p>A creator writes to support: "I tried to upload my video three times. Every time it stops at 97% and starts from zero." You try it in the office and it works in half a minute. In the logs you see one request that ran for 13 minutes and then disappeared, with no error on your side.</p>
<p>The same person watches videos on your site all evening with no problem. The two directions of the same internet connection behave very differently, and they need different designs.</p>
<p>In this lesson we'll see why uploading is slow and fragile, and build an upload that continues from where it stopped, without passing through your servers. Then we'll turn around and make downloads faster, and see which of the two directions you pay for.</p>`,
    he: `<p>יוצר תוכן כותב לתמיכה: "ניסיתי להעלות את הווידאו שלי שלוש פעמים. בכל פעם זה נעצר ב-97% ומתחיל מאפס". אתה מנסה במשרד, וזה עובד תוך חצי דקה. בלוגים אתה רואה בקשה אחת שרצה 13 דקות ואז נעלמה, בלי שגיאה בצד שלך.</p>`
  },
  analogy: {
    en: "Your internet line is a highway with eight lanes into the city and one lane out. Downloading is the rush hour going in: wide, fast, and helped by a warehouse (the CDN) on every corner. Uploading a 2 GB video is moving house on the single outbound lane: if a truck breaks down halfway, you don't want to drive everything back and start over - you want numbered boxes, so you only resend box 37.",
    he: "קו האינטרנט שלך הוא כביש עם שמונה נתיבים לתוך העיר ונתיב אחד החוצה. Download זה הפקק של הבוקר פנימה: רחב, מהיר, ועם מחסן (ה-CDN) בכל פינה. Upload של וידאו של 2 GB זה מעבר דירה בנתיב היחיד החוצה: אם משאית מתקלקלת באמצע, אתה לא רוצה להחזיר הכול ולהתחיל מחדש - אתה רוצה ארגזים ממוספרים, כדי לשלוח שוב רק את ארגז 37."
  },
  sections: [
    {
      h: { en: "Why upload is slower: asymmetric links", he: "למה upload איטי יותר: קווים א-סימטריים" },
      body: {
        en: `<p>Networks to homes and phones were built for people who mostly <em>consume</em>. The technology and the provider's plan decide how the capacity is divided, and upload almost always gets the smaller part. Compare the two numbers in the middle column:</p>
<table>
<tr><th>Link</th><th>Typical plan (down / up)</th><th>Why</th></tr>
<tr><td>ADSL / VDSL</td><td>100 / 10-40 Mbps</td><td>The 'A' in ADSL literally means asymmetric: more copper frequencies go to downstream.</td></tr>
<tr><td>Cable (DOCSIS 3.0 / 3.1)</td><td>500-1000 / 20-50 Mbps</td><td>Upstream gets a narrow slice of the shared coax spectrum, shared by the whole neighbourhood.</td></tr>
<tr><td>Fiber (GPON / XGS-PON)</td><td>1000 / 100 Mbps, or symmetric 1000 / 1000</td><td>GPON is 2.5 / 1.25 Gbps per tree; the up cap is often a plan choice, not physics.</td></tr>
<tr><td>4G / 5G mobile</td><td>50-300 / 5-30 Mbps</td><td>The phone's radio has a fraction of the tower's transmit power, and the schedule favours downlink.</td></tr>
</table>
<p>Now do the math for our creator. A 2 GB video is 16,000 megabits, and at 20 Mbps up it takes <strong>800 s, about 13 minutes</strong>. Downloading the same file at 500 Mbps takes 32 s.</p>
<p>A lot can happen to a single HTTP request in 13 minutes. A laptop goes to sleep, a phone moves from Wi-Fi to LTE, a router forgets the NAT mapping. Any of these cuts the connection, and everything that was sent is lost.</p>
<p>The server side has limits too. In Nginx the default <code>client_max_body_size</code> is 1 MB. An AWS ALB closes a connection that was idle for 60 s, API Gateway accepts bodies up to 10 MB, and proxies on the way may buffer the whole body.</p>
<blockquote>💡 Real world: when a video platform says "upload failed at 97%", the cause is almost always one long request with no way to resume. The fix is in the design of the protocol, not in a bigger timeout.</blockquote>
<p>Before we fix it, there's one more thing that makes a transfer slow, and it happens even on a very fast line.</p>`,
        he: `<p>הרשתות לבתים ולטלפונים נבנו לאנשים שבעיקר <em>צורכים</em>. הטכנולוגיה והחבילה של הספק קובעות איך הקיבולת מתחלקת, וה-upload כמעט תמיד מקבל את החלק הקטן. השווה בין שני המספרים בעמודה האמצעית:</p>
<table>
<tr><th>קו</th><th>חבילה טיפוסית (down / up)</th><th>למה</th></tr>
<tr><td>ADSL / VDSL</td><td>100 / 10-40 Mbps</td><td>ה-A ב-ADSL זה ממש asymmetric: יותר תדרים על הנחושת הולכים ל-downstream.</td></tr>
<tr><td>כבלים (DOCSIS 3.0 / 3.1)</td><td>500-1000 / 20-50 Mbps</td><td>ה-upstream מקבל פרוסה צרה מהספקטרום של הכבל, שמשותפת לכל השכונה.</td></tr>
<tr><td>סיבים (GPON / XGS-PON)</td><td>1000 / 100 Mbps, או סימטרי 1000 / 1000</td><td>ב-GPON יש 2.5 / 1.25 Gbps לכל עץ; התקרה של ה-upload היא לרוב החלטה של החבילה, לא פיזיקה.</td></tr>
<tr><td>סלולר 4G / 5G</td><td>50-300 / 5-30 Mbps</td><td>לרדיו של הטלפון יש חלק קטן מעוצמת השידור של האנטנה, והתזמון מעדיף downlink.</td></tr>
</table>
<p>עכשיו עשה את החשבון ליוצר שלנו. וידאו של 2 GB הוא 16,000 מגה-ביט, וב-upload של 20 Mbps זה לוקח <strong>800 שניות, בערך 13 דקות</strong>. להוריד את אותו קובץ ב-500 Mbps לוקח 32 שניות.</p>
<p>הרבה דברים יכולים לקרות לבקשת HTTP אחת במשך 13 דקות. לפטופ נכנס ל-sleep, טלפון עובר מ-Wi-Fi ל-LTE, נתב שוכח את המיפוי של ה-NAT. כל אחד מאלה חותך את החיבור, וכל מה שנשלח הולך לאיבוד.</p>
<p>גם לצד השרת יש מגבלות. ב-Nginx ברירת המחדל של <code>client_max_body_size</code> היא 1 MB. ה-ALB של AWS סוגר חיבור שלא קרה בו כלום 60 שניות, API Gateway מקבל body של עד 10 MB, ו-proxies בדרך עלולים לשמור את כל ה-body ב-buffer.</p>
<blockquote>💡 מהשטח: כשפלטפורמת וידאו אומרת "ההעלאה נכשלה ב-97%", הסיבה כמעט תמיד היא בקשה אחת ארוכה בלי דרך להמשיך. הפתרון הוא בתכנון של הפרוטוקול, לא ב-timeout גדול יותר.</blockquote>
<p>לפני שנתקן את זה, יש עוד דבר שמאט העברה, והוא קורה גם על קו מהיר מאוד.</p>`
      }
    },
    {
      h: { en: "Why one connection doesn't fill the line", he: "למה connection אחד לא ממלא את הקו" },
      body: {
        en: `<p>A TCP connection doesn't start at full speed. It begins with about 14.6 KB in flight (10 segments, RFC 6928), waits for the acknowledgments, and roughly doubles the amount on every round trip until packets get lost. This is called <strong>slow start</strong>.</p>
<p>How much has to be in flight to fill the line? That number is the <strong>bandwidth-delay product</strong> (BDP): <code>BDP = bandwidth x RTT</code>. At 100 Mbps and an RTT of 80 ms it's 100,000,000 / 8 x 0.08 = <strong>1 MB in flight</strong>. Getting there from 14.6 KB takes 6-7 round trips, about half a second. For a 2 GB file that's nothing, but for a short upload or a small piece of video it's most of the time.</p>
<p>Packet loss hurts even more. The Mathis formula estimates the speed of one TCP stream with loss as about <code>MSS / (RTT x sqrt(p))</code>. With segments of 1460 bytes, an RTT of 100 ms and 1% loss, you get <strong>1.2-1.4 Mbps</strong>, no matter how fast the line is. That's a phone with weak reception talking to a server on another continent.</p>
<p>The formula also shows what you can change:</p>
<ul>
<li><strong>A shorter RTT.</strong> With a server near the user (a CDN's edge location, or a bucket in a close region), the window grows and recovers faster.</li>
<li><strong>Several connections in parallel.</strong> Each has its own window, so 4-8 streams can fill a line that one stream can't.</li>
<li><strong>BBR</strong>, a congestion control algorithm that models the bandwidth and the RTT instead of reacting to every loss. In Linux: <code>net.ipv4.tcp_congestion_control=bbr</code>. It helps a lot on long paths with loss. QUIC (HTTP/3) allows similar control in user space.</li>
</ul>
<blockquote>💡 Real world: this is why <code>aws s3 cp</code> sends 10 requests at once by default, and why download managers open 8 connections. It isn't cheating. It's a way around the window of a single connection.</blockquote>
<p>Parallel connections need something to carry. That is another good reason to cut the file into pieces.</p>`,
        he: `<p>connection של TCP לא מתחיל במהירות מלאה. הוא מתחיל עם בערך 14.6 KB באוויר (10 segments, לפי RFC 6928), מחכה לאישורים, ומכפיל בערך את הכמות בכל round trip עד שהולכים packets לאיבוד. זה נקרא <strong>slow start</strong>.</p>
<p>כמה צריך להיות באוויר כדי למלא את הקו? המספר הזה נקרא <strong>bandwidth-delay product</strong> (בקיצור BDP): <code>BDP = bandwidth x RTT</code>. עם 100 Mbps ועם RTT של 80 ms החישוב הוא <code>100,000,000 / 8 x 0.08</code>, כלומר <strong>1 MB באוויר</strong>. להגיע לשם מ-14.6 KB לוקח 6 או 7 round trips, בערך חצי שנייה. לקובץ של 2 GB זה כלום, אבל בהעלאה קצרה או בחתיכה קטנה של וידאו זה רוב הזמן.</p>
<p>packet loss כואב עוד יותר. נוסחת Mathis מעריכה את המהירות של stream אחד של TCP כשיש loss: בערך <code>MSS / (RTT x sqrt(p))</code>. עם segments של 1460 bytes, עם RTT של 100 ms ועם 1% loss, מקבלים <strong>בין 1.2 ל-1.4 Mbps</strong>, לא משנה כמה הקו מהיר. זה טלפון עם קליטה חלשה שמדבר עם שרת ביבשת אחרת.</p>
<p>הנוסחה גם מראה מה אפשר לשנות:</p>
<ul>
<li><strong>RTT קצר יותר.</strong> כשהשרת קרוב למשתמש (נקודת edge של CDN, או bucket ב-region קרוב), ה-window גדל ומתאושש מהר יותר.</li>
<li><strong>כמה connections במקביל.</strong> לכל אחד יש window משלו, ולכן 4 עד 8 streams יכולים למלא קו שאחד לבד לא ממלא.</li>
<li><strong>BBR</strong>, אלגוריתם congestion control שבונה מודל של רוחב הפס ושל ה-RTT במקום להגיב לכל loss. ב-Linux: <code>net.ipv4.tcp_congestion_control=bbr</code>. הוא עוזר מאוד במסלולים ארוכים עם loss. QUIC, הבסיס של HTTP/3, מאפשר שליטה דומה ב-user space.</li>
</ul>
<blockquote>💡 מהשטח: בגלל זה <code>aws s3 cp</code> שולח 10 בקשות במקביל כברירת מחדל, ומנהלי הורדות פותחים 8 connections. זו לא רמאות. זו דרך לעקוף את ה-window של connection בודד.</blockquote>
<p>ל-connections מקבילים צריך לתת משהו לשאת. זו עוד סיבה טובה לחתוך את הקובץ לחתיכות.</p>`
      }
    },
    {
      h: { en: "Uploads that continue from where they stopped", he: "העלאות שממשיכות מהמקום שבו נעצרו" },
      body: {
        en: `<p>The solution is the same everywhere: <strong>split the file into parts, send each part on its own, retry only the parts that failed, and commit at the end</strong>. If part 37 of 200 fails, you send part 37 again. Let's look at three real implementations.</p>
<p>The first is <strong>S3 multipart upload</strong>. In these commands, follow the <code>UploadId</code>, which ties all the parts together:</p>
<pre>aws s3api create-multipart-upload --bucket media-raw --key u/42/talk.mov
# {"UploadId": "VXBsb2FkIElE..."}
aws s3api upload-part --bucket media-raw --key u/42/talk.mov \\
  --part-number 1 --body part-001 --upload-id VXBsb2FkIElE...
# {"ETag": "\\"7778aef83f66abc1fa1e8477f296d394\\""}
aws s3api list-parts --bucket media-raw --key u/42/talk.mov --upload-id VXBsb2FkIElE...</pre>
<p><code>CreateMultipartUpload</code> opens the upload. Then <code>UploadPart</code> sends parts with numbers from 1 to 10,000, in parallel and in any order. Each is between 5 MiB and 5 GiB, and only the last may be smaller. Every part returns an ETag, and <code>CompleteMultipartUpload</code>, with the list of numbers and ETags, joins them into one object. The last command, <code>list-parts</code>, is what makes resuming possible: the server tells you what it already has. AWS recommends multipart from about 100 MB, and the maximum object size is now 48.8 TiB.</p>
<p>The second is <strong>tus</strong>, an open HTTP protocol for uploads that can be resumed, used by Vimeo and Cloudflare Stream. A <code>POST</code> with <code>Upload-Length</code> creates the upload and returns a <code>Location</code>, and the client sends bytes with <code>PATCH</code> and an <code>Upload-Offset</code>. After a disconnect, it asks where to continue:</p>
<pre>HEAD /files/24e533e0 HTTP/1.1
Tus-Resumable: 1.0.0

HTTP/1.1 200 OK
Upload-Offset: 70000000
Upload-Length: 2000000000</pre>
<p>The server has 70 MB out of 2 GB, so the client goes on from byte 70,000,000.</p>
<p>The third is the <strong>GCS resumable upload</strong>. A POST with <code>uploadType=resumable</code> returns a session URI that is valid for a week. You PUT chunks in multiples of 256 KiB with a <code>Content-Range</code> header, and the server answers <code>308</code> with a <code>Range</code> header that says what has arrived.</p>
<blockquote>⚠️ Production tip: when a user gives up in the middle, the parts stay. The console doesn't show them, but you pay for them. Add a lifecycle rule <code>AbortIncompleteMultipartUpload</code> with <code>DaysAfterInitiation: 7</code> to every upload bucket.</blockquote>
<p>Now the upload survives a disconnect. But if the parts go through your API, every one of those gigabytes still passes through your Pods.</p>`,
        he: `<p>הפתרון זהה בכל מקום: <strong>מחלקים את הקובץ לחלקים, שולחים כל חלק בנפרד, מנסים שוב רק את החלקים שנכשלו, ובסוף עושים commit</strong>. אם חלק 37 מתוך 200 נכשל, שולחים שוב את חלק 37. נסתכל על שלושה מימושים אמיתיים.</p>
<p>הראשון הוא <strong>S3 multipart upload</strong>. עקוב בפקודות האלה אחרי ה-<code>UploadId</code>, שקושר את כל החלקים יחד:</p>
<pre>aws s3api create-multipart-upload --bucket media-raw --key u/42/talk.mov
# {"UploadId": "VXBsb2FkIElE..."}
aws s3api upload-part --bucket media-raw --key u/42/talk.mov \\
  --part-number 1 --body part-001 --upload-id VXBsb2FkIElE...
# {"ETag": "\\"7778aef83f66abc1fa1e8477f296d394\\""}
aws s3api list-parts --bucket media-raw --key u/42/talk.mov --upload-id VXBsb2FkIElE...</pre>
<p>הקריאה <code>CreateMultipartUpload</code> פותחת את ההעלאה. אחר כך שולחים עם <code>UploadPart</code> חלקים עם מספרים מ-1 עד 10,000, במקביל ובכל סדר. כל אחד בגודל שבין 5 MiB ל-5 GiB, ורק האחרון יכול להיות קטן יותר. כל חלק מחזיר ETag, והקריאה <code>CompleteMultipartUpload</code>, עם רשימת המספרים וה-ETags, מחברת אותם לאובייקט אחד. הפקודה האחרונה, <code>list-parts</code>, היא מה שמאפשר להמשיך: השרת אומר לך מה כבר יש אצלו. AWS ממליצים על multipart מסביבות 100 MB, והגודל המקסימלי של אובייקט הוא היום 48.8 TiB.</p>
<p>השני הוא <strong>tus</strong>, פרוטוקול HTTP פתוח להעלאות שאפשר לחדש, ומשתמשים בו Vimeo ו-Cloudflare Stream. בקשת <code>POST</code> עם <code>Upload-Length</code> יוצרת את ההעלאה ומחזירה <code>Location</code>, והלקוח שולח bytes עם <code>PATCH</code> ועם <code>Upload-Offset</code>. אחרי ניתוק הוא שואל מאיפה להמשיך:</p>
<pre>HEAD /files/24e533e0 HTTP/1.1
Tus-Resumable: 1.0.0

HTTP/1.1 200 OK
Upload-Offset: 70000000
Upload-Length: 2000000000</pre>
<p>לשרת יש 70 MB מתוך 2 GB, ולכן הלקוח ממשיך מ-byte מספר 70,000,000.</p>
<p>השלישי הוא <strong>GCS resumable upload</strong>. בקשת POST עם <code>uploadType=resumable</code> מחזירה session URI שתקף לשבוע. שולחים ב-PUT חלקים בכפולות של 256 KiB עם header של <code>Content-Range</code>, והשרת עונה <code>308</code> עם header של <code>Range</code> שאומר מה כבר הגיע.</p>
<blockquote>⚠️ טיפ לפרודקשן: כשמשתמש מוותר באמצע, החלקים נשארים. ה-console לא מראה אותם, אבל אתה משלם עליהם. הוסף lifecycle rule של <code>AbortIncompleteMultipartUpload</code> עם <code>DaysAfterInitiation: 7</code> לכל bucket של העלאות.</blockquote>
<p>עכשיו ההעלאה שורדת ניתוק. אבל אם החלקים עוברים דרך ה-API שלך, כל אותם gigabytes עדיין עוברים דרך ה-Pods שלך.</p>`
      }
    },
    {
      h: { en: "Presigned URLs: keep the bytes off your servers", he: "Presigned URLs: להוציא את ה-bytes מהשרתים שלך" },
      body: {
        en: `<p>Your API doesn't need to see the video. It only has to <em>approve</em> the upload. The bytes can go straight from the browser to object storage, in four steps:</p>
<ol>
<li>The client asks for permission: <code>POST /uploads {size, type}</code>.</li>
<li>The API checks the user, the quota and the file type, creates the multipart upload, and returns one <strong>presigned URL per part</strong>. This is a normal URL with a signature (SigV4) that is valid for a limited time, for example 1 hour.</li>
<li>The client PUTs the parts directly to S3, 4-6 in parallel, and retries failed ones with backoff. It saves its progress (part number and ETag) in IndexedDB, so even a page refresh can continue.</li>
<li>The client calls <code>POST /uploads/{id}/complete</code>. The API completes the multipart upload, and an S3 event starts the processing.</li>
</ol>
<p>Creating such a URL takes one call. Notice that it's bound to one key, one upload and one part number:</p>
<pre>import boto3
s3 = boto3.client("s3")
url = s3.generate_presigned_url(
    "upload_part",
    Params={"Bucket": "media-raw", "Key": key,
            "UploadId": upload_id, "PartNumber": n},
    ExpiresIn=3600)</pre>
<p>The API now handles a few KB per upload instead of gigabytes. The proxy's body limit and the timeouts no longer matter, and you don't add Pods because of upload bandwidth. The full journey, including the virus scan, is in <a href="#/lesson/flow-file-upload">the file upload flow</a>, and the S3 side is in <a href="#/lesson/s3-deep">S3 in depth</a>.</p>
<blockquote>⚠️ Production tip: a presigned URL is a bearer token, so anyone who holds it can use it until it expires. Keep the expiry short and bind the key to the user (<code>u/42/...</code>). Also remember that the URL can't outlive the credentials that signed it: with the temporary credentials of an STS role, it dies with the session, even if you asked for 7 days.</blockquote>
<p>That's the narrow direction solved. What about the wide one?</p>`,
        he: `<p>ה-API שלך לא צריך לראות את הווידאו. הוא רק צריך <em>לאשר</em> את ההעלאה. ה-bytes יכולים לעבור ישר מהדפדפן ל-object storage, בארבעה שלבים:</p>
<ol>
<li>הלקוח מבקש אישור: <code>POST /uploads {size, type}</code>.</li>
<li>ה-API בודק את המשתמש, את ה-quota ואת סוג הקובץ, פותח multipart upload, ומחזיר <strong>presigned URL לכל חלק</strong>. זה URL רגיל עם חתימה (SigV4) שתקף לזמן מוגבל, למשל לשעה.</li>
<li>הלקוח עושה PUT לחלקים ישירות ל-S3, בין 4 ל-6 במקביל, ומנסה שוב את אלה שנכשלו עם backoff. הוא שומר את ההתקדמות (מספר חלק ו-ETag) ב-IndexedDB, ולכן אפילו refresh של הדף יכול להמשיך.</li>
<li>הלקוח קורא ל-<code>POST /uploads/{id}/complete</code>. ה-API סוגר את ה-multipart upload, ו-event של S3 מתחיל את העיבוד.</li>
</ol>
<p>ליצור URL כזה זו קריאה אחת. שים לב שהוא קשור ל-key אחד, להעלאה אחת ולמספר חלק אחד:</p>
<pre>import boto3
s3 = boto3.client("s3")
url = s3.generate_presigned_url(
    "upload_part",
    Params={"Bucket": "media-raw", "Key": key,
            "UploadId": upload_id, "PartNumber": n},
    ExpiresIn=3600)</pre>
<p>עכשיו ה-API מטפל בכמה KB לכל העלאה במקום ב-gigabytes. מגבלת ה-body של ה-proxy וה-timeouts כבר לא משנים, ואתה לא מוסיף Pods בגלל רוחב פס של העלאות. המסע המלא, כולל סריקת וירוסים, נמצא בשיעור על <a href="#/lesson/flow-file-upload">המסלול של העלאת קובץ</a>, והצד של S3 בשיעור <a href="#/lesson/s3-deep">S3 לעומק</a>.</p>
<blockquote>⚠️ טיפ לפרודקשן: presigned URL הוא bearer token, ולכן כל מי שמחזיק אותו יכול להשתמש בו עד שהוא פג. קבע תוקף קצר וקשור את ה-key למשתמש (<code>u/42/...</code>). וזכור שה-URL לא יכול לחיות יותר מה-credentials שחתמו עליו: עם credentials זמניים של STS role הוא מת יחד עם ה-session, גם אם ביקשת 7 ימים.</blockquote>
<p>הכיוון הצר פתור. מה עם הרחב?</p>`
      }
    },
    {
      h: { en: "Faster downloads, and who pays for the bytes", he: "הורדות מהירות יותר, ומי משלם על ה-bytes" },
      body: {
        en: `<p>Downloads get the wide lane, and there are three ways to use it better.</p>
<p><strong>Range requests</strong> (RFC 9110) let the client ask for part of a file. A request with <code>Range: bytes=0-1048575</code> gets back <code>206 Partial Content</code> and a <code>Content-Range</code> header. That's how a download continues after a disconnect, and how you jump to the middle of a single MP4. A server that ignores the header answers <code>200</code> with the whole file, so check for <code>Accept-Ranges: bytes</code>.</p>
<p><strong>Parallel chunks</strong> are range requests used together. Split a large object into 8-16 ranges and fetch each on its own connection, with its own window. <code>aria2c -x 8</code> does it, as does S3's <code>GetObject</code> with <code>PartNumber</code> and the AWS CRT client.</p>
<p>A <strong>CDN</strong> shortens the distance. The edge is 5-20 ms from the user instead of 80-150 ms from your region, so slow start climbs faster, and popular files don't reach your origin at all (see <a href="#/lesson/cdn-production">CDN in production</a>). S3 Transfer Acceleration does the same trick for uploads: the client sends to the nearest edge, and the edge forwards over AWS's backbone.</p>
<p><strong>The money is asymmetric too.</strong> Cloud providers charge nothing for data that comes in (ingress), and they do charge for data that goes out to the internet (egress). On AWS it's roughly $0.09/GB for the first 10 TB a month in most regions, and less with volume. CDN egress is usually cheaper per GB, and some providers, such as Cloudflare R2, don't charge for it at all. It depends on the provider and on the contract. A video site that serves 500 TB/month pays tens of thousands of dollars for it, so the CDN's hit ratio and efficient codecs are also a finance topic (see <a href="#/lesson/cloud-data-transfer-costs">data transfer costs</a>).</p>
<p>Back to the creator who was stuck at 97%. With parts, a disconnect costs one part and not 13 minutes, and the bytes never touch your API. What to remember: uploads are cheap but slow and fragile, so design them for <em>resilience</em>. Downloads are fast but every byte costs money, so design them for <em>cache hit ratio</em>. The video is now in the bucket; what's inside it is the subject of <a href="#/lesson/media-video-basics">video 101</a>.</p>`,
        he: `<p>הורדות מקבלות את הנתיב הרחב, ויש שלוש דרכים לנצל אותו טוב יותר.</p>
<p><strong>Range requests</strong> (RFC 9110) מאפשרות ללקוח לבקש חלק מקובץ. בקשה עם <code>Range: bytes=0-1048575</code> מקבלת בחזרה <code>206 Partial Content</code> ו-header של <code>Content-Range</code>. ככה הורדה ממשיכה אחרי ניתוק, וככה קופצים לאמצע של MP4 אחד. שרת שמתעלם מה-header עונה <code>200</code> עם כל הקובץ, ולכן בדוק שיש <code>Accept-Ranges: bytes</code>.</p>
<p><strong>Chunks במקביל</strong> הם range requests שמשתמשים בהן יחד. מחלקים אובייקט גדול ל-8 עד 16 טווחים ומביאים כל אחד על connection משלו, עם window משלו. <code>aria2c -x 8</code> עושה את זה, וגם <code>GetObject</code> של S3 עם <code>PartNumber</code> וה-CRT client של AWS.</p>
<p><strong>CDN</strong> מקצר את המרחק. ה-edge נמצא במרחק של 5 עד 20 ms מהמשתמש, במקום 80 עד 150 ms מה-region שלך, ולכן slow start מטפס מהר יותר, וקבצים פופולריים לא מגיעים ל-origin בכלל (ראה <a href="#/lesson/cdn-production">CDN בפרודקשן</a>). S3 Transfer Acceleration עושה את אותו טריק להעלאות: הלקוח שולח ל-edge הקרוב, וה-edge מעביר על ה-backbone של AWS.</p>
<p><strong>גם הכסף א-סימטרי.</strong> ספקי ענן לא גובים כלום על נתונים שנכנסים (ingress), וכן גובים על נתונים שיוצאים לאינטרנט (egress). ב-AWS זה בערך $0.09 ל-GB עבור 10 ה-TB הראשונים בחודש ברוב ה-regions, ופחות ככל שהנפח גדל. egress של CDN בדרך כלל זול יותר ל-GB, ויש ספקים, כמו Cloudflare R2, שלא גובים עליו בכלל. זה תלוי בספק ובחוזה. אתר וידאו שמגיש 500 TB בחודש משלם על זה עשרות אלפי דולרים, ולכן ה-hit ratio של ה-CDN ו-codecs יעילים הם גם נושא של כספים (ראה <a href="#/lesson/cloud-data-transfer-costs">עלויות של העברת נתונים</a>).</p>
<p>בחזרה ליוצר שנתקע ב-97%. עם חלקים, ניתוק עולה חלק אחד ולא 13 דקות, וה-bytes אף פעם לא נוגעים ב-API שלך. מה לזכור: העלאות זולות אבל איטיות ושבירות, ולכן מתכננים אותן ל<em>עמידות</em>. הורדות מהירות אבל כל byte עולה כסף, ולכן מתכננים אותן ל-<em>cache hit ratio</em>. הווידאו נמצא עכשיו ב-bucket; מה יש בתוכו? על זה השיעור <a href="#/lesson/media-video-basics">וידאו 101</a>.</p>`
      }
    }
  ],
  diagram: `Browser --POST /uploads--> API (auth, quota) --> CreateMultipartUpload
   |  <-- uploadId + presigned URL per part --
   |
   +--PUT part 1..N (4-6 parallel, retry failed parts)--> S3 bucket
   +--POST /uploads/{id}/complete--> API --> CompleteMultipartUpload --> S3 event --> transcode queue

Viewer <--- CDN edge (5-20 ms, cached) <--- origin bucket (egress billed)`,
  handsOn: [
    { cmd: "curl -s -o /dev/null -w '%{http_code} %{size_download}\\n' -H 'Range: bytes=0-1023' https://ftp.debian.org/debian/README", what: { en: "Ask for the first 1 KB only: expect 206 and 1024 bytes. A 200 means the server ignores ranges.", he: "לבקש רק את ה-KB הראשון: אמור לחזור 206 ו-1024 bytes. אם חוזר 200, השרת מתעלם מ-ranges." } },
    { cmd: "aws s3api list-multipart-uploads --bucket my-upload-bucket", what: { en: "Find abandoned multipart uploads that are silently costing storage.", he: "למצוא multipart uploads נטושים שעולים לך storage בשקט." } },
    { cmd: "aws configure set default.s3.max_concurrent_requests 20 && aws configure set default.s3.multipart_chunksize 64MB", what: { en: "Tune the CLI's parallel parts for a fat link; compare upload time before and after.", he: "לכוונן את ה-CLI לחלקים במקביל על קו רחב; תשווה את זמן ההעלאה לפני ואחרי." } },
    { cmd: "sysctl net.ipv4.tcp_congestion_control net.ipv4.tcp_available_congestion_control", what: { en: "See which congestion control your Linux server uses (cubic vs bbr).", he: "לראות באיזה congestion control השרת שלך משתמש (cubic מול bbr)." } }
  ],
  mnemonic: {
    en: "Up is narrow, so chunk it; down is wide, so cache it. Ingress is free, egress is the bill.",
    he: "למעלה צר - חותכים ל-chunks; למטה רחב - שמים ב-cache. Ingress בחינם, egress זה החשבון."
  },
  pitfalls: [
    { en: "Streaming uploads through the API servers: you hit body limits and LB timeouts, and you scale Pods for bandwidth instead of logic. Use presigned URLs straight to storage.", he: "להעביר העלאות דרך שרתי ה-API: נתקלים במגבלות body וב-timeouts של ה-LB, ועושים scale ל-Pods בשביל רוחב פס במקום לוגיקה. משתמשים ב-presigned URLs ישר ל-storage." },
    { en: "No resume state on the client: a page refresh at 90% restarts from zero. Persist the upload id and finished parts (IndexedDB / local file) and ask the server what it already has.", he: "אין state של חידוש בצד הלקוח: refresh ב-90% מתחיל מאפס. תשמור את מזהה ההעלאה והחלקים שהסתיימו (IndexedDB או קובץ מקומי) ותשאל את השרת מה כבר יש אצלו." },
    { en: "Forgetting the AbortIncompleteMultipartUpload lifecycle rule: orphaned parts quietly grow the bill for months.", he: "לשכוח lifecycle rule של AbortIncompleteMultipartUpload: חלקים יתומים מגדילים את החשבון בשקט במשך חודשים." },
    { en: "Assuming a fast speed test means fast uploads: speed tests use many parallel connections to a nearby server; your app uses one connection to a far region.", he: "להניח ש-speed test מהיר אומר העלאות מהירות: speed tests משתמשים בהרבה connections במקביל לשרת קרוב; האפליקציה שלך משתמשת ב-connection אחד ל-region רחוק." }
  ],
  interview: [
    {
      q: { en: "Users on mobile complain that 1 GB video uploads fail around 80%. How do you redesign the upload?", he: "משתמשים בסלולר מתלוננים שהעלאות וידאו של 1 GB נכשלות בסביבות 80%. איך תתכנן מחדש את ההעלאה?" },
      a: { en: "Move to chunked resumable uploads directly to object storage: the API creates an S3 multipart upload (or a tus / GCS resumable session) and returns presigned URLs per 8-16 MB part. The client uploads a few parts in parallel, retries failed parts with backoff, persists finished parts, and on reconnect asks the server which parts it has (ListParts / HEAD offset). Completion is an explicit commit call, followed by an event to processing. Add a lifecycle rule to abort incomplete uploads, and metrics on part retries and completion rate per network type.", he: "לעבור להעלאות ב-chunks שאפשר לחדש, ישירות ל-object storage: ה-API פותח S3 multipart upload (או session של tus או GCS resumable) ומחזיר presigned URLs לכל חלק של 8-16 MB. הלקוח מעלה כמה חלקים במקביל, מנסה שוב חלקים שנכשלו עם backoff, שומר אילו חלקים הסתיימו, ובחיבור מחדש שואל את השרת אילו חלקים יש לו (ListParts או HEAD ל-offset). הסיום הוא קריאת commit מפורשת, ואחריה event לעיבוד. מוסיפים lifecycle rule שמבטל העלאות שלא הושלמו, ומטריקות של retries לחלק ושל אחוז השלמה לפי סוג רשת." }
    },
    {
      q: { en: "Why can a single TCP download be slow on a 1 Gbps line, and what helps?", he: "למה הורדה ב-TCP אחד יכולה להיות איטית על קו של 1 Gbps, ומה עוזר?" },
      a: { en: "Throughput of one stream is capped by window / RTT and by loss (Mathis: about MSS / (RTT x sqrt(loss))). With a 150 ms RTT you need ~19 MB in flight to fill 1 Gbps, and 0.1% loss alone caps a stream at tens of Mbps. Helpers: shorten RTT with a CDN or nearer region, use several parallel range requests, enable BBR, and make sure receive buffers (tcp_rmem) allow a window as big as the BDP.", he: "ה-throughput של stream אחד מוגבל ב-window חלקי RTT וב-loss (לפי Mathis: בערך MSS / (RTT x sqrt(loss))). עם RTT של 150 ms צריך בערך 19 MB באוויר כדי למלא 1 Gbps, ו-0.1% loss לבד מגביל stream לעשרות Mbps. מה עוזר: לקצר RTT עם CDN או region קרוב, להשתמש בכמה range requests במקביל, להפעיל BBR, ולוודא שה-receive buffers (tcp_rmem) מאפשרים window בגודל ה-BDP." }
    }
  ],
  quiz: [
    {
      q: { en: "A creator on a 500/20 Mbps cable plan uploads a 2 GB file. Roughly how long does it take at best?", he: "יוצר על חבילת כבלים של 500/20 Mbps מעלה קובץ של 2 GB. בערך כמה זמן זה ייקח במקרה הטוב?" },
      options: [
        { en: "About 32 seconds", he: "בערך 32 שניות" },
        { en: "About 13 minutes", he: "בערך 13 דקות" },
        { en: "About 2 hours", he: "בערך שעתיים" },
        { en: "About 100 seconds", he: "בערך 100 שניות" }
      ],
      answer: 1,
      explain: { en: "2 GB is about 16,000 megabits; 16,000 / 20 Mbps = 800 s, about 13 minutes. 32 s would be the download time at 500 Mbps.", he: "2 GB זה בערך 16,000 מגה-ביט; 16,000 חלקי 20 Mbps זה 800 שניות, בערך 13 דקות. 32 שניות זה זמן ההורדה ב-500 Mbps." }
    },
    {
      q: { en: "In an S3 multipart upload, part 37 of 200 fails. What should the client do?", he: "ב-S3 multipart upload, חלק 37 מתוך 200 נכשל. מה הלקוח צריך לעשות?" },
      options: [
        { en: "Abort the upload and start again from part 1", he: "לבטל את ההעלאה ולהתחיל מחדש מחלק 1" },
        { en: "Retry only part 37 with the same part number and upload id, then complete with all ETags", he: "לנסות שוב רק את חלק 37 עם אותו מספר חלק ואותו upload id, ואז לסגור עם כל ה-ETags" },
        { en: "Skip it; S3 fills missing parts with zeros", he: "לדלג עליו; S3 ממלא חלקים חסרים באפסים" },
        { en: "Re-upload the whole file as a single PUT", he: "להעלות את כל הקובץ מחדש ב-PUT אחד" }
      ],
      answer: 1,
      explain: { en: "Parts are independent: re-uploading a part number simply overwrites it. CompleteMultipartUpload needs every part number with its latest ETag.", he: "החלקים עצמאיים: העלאה חוזרת של אותו מספר חלק פשוט דורסת אותו. CompleteMultipartUpload צריך כל מספר חלק עם ה-ETag האחרון שלו." }
    },
    {
      q: { en: "A server answers a request with 'Range: bytes=0-1023' with status 200 and the full 4 GB file. What does it mean?", he: "שרת עונה לבקשה עם 'Range: bytes=0-1023' בסטטוס 200 ועם כל הקובץ של 4 GB. מה זה אומר?" },
      options: [
        { en: "The range was invalid", he: "ה-range לא היה תקין" },
        { en: "The server doesn't support range requests, so parallel or resumable downloads won't work", he: "השרת לא תומך ב-range requests, אז הורדות במקביל או המשך הורדה לא יעבדו" },
        { en: "It's normal; 200 and 206 mean the same", he: "זה תקין; 200 ו-206 זה אותו דבר" },
        { en: "The CDN cached the first KB", he: "ה-CDN שמר את ה-KB הראשון ב-cache" }
      ],
      answer: 1,
      explain: { en: "A server that honours Range answers 206 Partial Content with Content-Range. A 200 with the whole body means ranges are ignored (and an invalid range would be 416).", he: "שרת שמכבד Range עונה 206 Partial Content עם Content-Range. 200 עם כל ה-body אומר שהוא מתעלם מ-ranges (ו-range לא תקין היה מחזיר 416)." }
    }
  ],
  related: ["flow-file-upload", "s3-deep", "cdn-production", "net-tcp-deep", "cloud-data-transfer-costs", "net-http-caching"]
});

INFRA.lessons.push({
  id: "media-video-basics",
  track: "media",
  order: 2,
  icon: "🎞️",
  level: 2,
  minutes: 13,
  title: { en: "Video 101 for Engineers: Codecs, Containers, Bitrate, GOPs and ffmpeg", he: "וידאו 101 למהנדסים: codecs, containers, bitrate, GOPs ו-ffmpeg" },
  tldr: {
    en: "A video file is a container (MP4, fMP4, TS) holding compressed tracks: a video codec (H.264, HEVC, VP9, AV1) and an audio codec (AAC, Opus). Compression works by storing a full keyframe every couple of seconds and only differences in between, so the GOP length decides where you can cut, seek and switch quality. Transcoding turns one upload into a ladder of renditions.",
    he: "קובץ וידאו הוא container (MP4, fMP4, TS) שמחזיק tracks דחוסים: codec של וידאו (H.264, HEVC, VP9, AV1) ו-codec של אודיו (AAC, Opus). הדחיסה עובדת ככה ששומרים keyframe מלא כל שנייה-שתיים ובין לבין רק הבדלים, אז אורך ה-GOP קובע איפה אפשר לחתוך, לקפוץ ולהחליף איכות. Transcoding הופך העלאה אחת לסולם של renditions."
  },
  intro: {
    en: `<p>Your first task on the video team: "The clip a user uploaded plays on my Mac, but on another laptop there's sound and a black picture." You open the file properties and see <code>.mp4</code> on both. The same file, the same extension, and one machine can't show it.</p>
<p>In this lesson we'll build the vocabulary you need to answer: why video must be compressed, what a codec is and what a container is, and why everything in streaming depends on one kind of frame. At the end you'll read an <code>ffmpeg</code> command and know what each important flag does.</p>`,
    he: `<p>המשימה הראשונה שלך בצוות הווידאו: "הקליפ שמשתמש העלה מתנגן אצלי על Mac, אבל בלפטופ אחר יש קול ותמונה שחורה". אתה פותח את מאפייני הקובץ ורואה <code>.mp4</code> בשני המקרים. אותו קובץ, אותה סיומת, ומכונה אחת לא מצליחה להציג אותו.</p>`
  },
  analogy: {
    en: "A codec is a language and a container is an envelope. You can write the same letter in English or Hebrew (H.264 or AV1) and mail it in a big envelope or a padded one (MP4 or TS). Compression is like a flipbook where only page 1 is fully drawn, and every other page says 'same as before, but the ball moved 2 cm left' - until the next fully drawn page, the keyframe.",
    he: "Codec הוא שפה ו-container הוא מעטפה. אפשר לכתוב אותו מכתב באנגלית או בעברית (H.264 או AV1) ולשלוח אותו במעטפה רגילה או מרופדת (MP4 או TS). הדחיסה היא כמו ספר דפדוף שרק העמוד הראשון בו מצויר במלואו, וכל עמוד אחר אומר 'כמו קודם, רק שהכדור זז 2 ס״מ שמאלה' - עד העמוד המצויר הבא, ה-keyframe."
  },
  sections: [
    {
      h: { en: "Why compression: the raw numbers", he: "למה דחיסה: המספרים הגולמיים" },
      body: {
        en: `<p>Without compression, a 1080p picture is 1920 x 1080 pixels. At 8 bits, with the usual way of storing color at a lower resolution (4:2:0), each pixel takes 1.5 bytes, so one frame is <strong>3.1 MB</strong>. At 30 frames per second that's 93 MB/s, or about <strong>750 Mbps</strong>, and an hour is 335 GB. Almost nobody has such a connection.</p>
<p>A good H.264 encode of the same hour looks nearly the same at <strong>5 Mbps</strong>, which is 2.25 GB. That's about 150 times smaller.</p>
<p>Four words describe a compressed video:</p>
<ul>
<li><strong>Resolution</strong> is the number of pixels in a frame: 1280x720, 1920x1080, or 3840x2160 for 4K.</li>
<li><strong>Frame rate</strong> is frames per second: 24 in film, 25 or 50 in Europe and in Israeli broadcasts, 29.97, 30 or 60 in the US and in gaming. When <code>ffprobe</code> shows <code>30000/1001</code>, that's 29.97.</li>
<li><strong>Bitrate</strong> is the number of bits per second after compression. File size is bitrate times duration. This is the number that your users' bandwidth and your CDN bill feel.</li>
<li><strong>Rate control</strong> is how the encoder spends those bits. CBR is constant, for live and broadcast. VBR changes with the content. CRF keeps a constant <em>quality</em> (the default in x264 is 23, and lower means better and bigger).</li>
</ul>
<p>For streaming you usually take CRF or VBR with a ceiling, set by <code>-maxrate</code> and <code>-bufsize</code>, so that a fast action scene doesn't need more bandwidth than the viewer has.</p>
<blockquote>💡 Real world: a lecture with one person talking looks great in 720p at 1.5 Mbps. A football match at the same resolution needs 3-4 Mbps. The content decides the bitrate, not the resolution, so large platforms choose settings per title, and even per scene.</blockquote>
<p>H.264 has already come up twice. Who are the others, and which of them will play on that second laptop?</p>`,
        he: `<p>בלי דחיסה, תמונה של 1080p היא 1920 x 1080 פיקסלים. ב-8 ביט, ובשיטה הרגילה ששומרת את הצבע ברזולוציה נמוכה יותר (4:2:0), כל פיקסל תופס 1.5 bytes, ולכן פריים אחד הוא <strong>3.1 MB</strong>. ב-30 פריימים בשנייה אלה 93 MB בשנייה, בערך <strong>750 Mbps</strong>, ושעה היא 335 GB. כמעט לאף אחד אין חיבור כזה.</p>
<p>קידוד H.264 טוב של אותה שעה נראה כמעט אותו דבר ב-<strong>5 Mbps</strong>, כלומר 2.25 GB. זה קטן פי 150 בערך.</p>
<p>ארבע מילים מתארות וידאו דחוס:</p>
<ul>
<li><strong>Resolution</strong> היא מספר הפיקסלים בפריים: 1280x720, או 1920x1080, או 3840x2160 ל-4K.</li>
<li><strong>Frame rate</strong> הוא מספר הפריימים בשנייה: 24 בקולנוע, 25 או 50 באירופה ובשידורים בישראל, ו-29.97, 30 או 60 בארה״ב ובגיימינג. כש-<code>ffprobe</code> מראה <code>30000/1001</code>, זה 29.97.</li>
<li><strong>Bitrate</strong> הוא מספר הביטים לשנייה אחרי הדחיסה. גודל הקובץ הוא bitrate כפול משך. זה המספר שמרגישים רוחב הפס של המשתמשים וחשבון ה-CDN שלך.</li>
<li><strong>Rate control</strong> הוא הדרך שבה ה-encoder מחלק את הביטים. CBR הוא קבוע, ל-live ולשידור. VBR משתנה לפי התוכן. CRF שומר על <em>איכות</em> קבועה (ברירת המחדל ב-x264 היא 23, ונמוך יותר אומר טוב יותר וגדול יותר).</li>
</ul>
<p>ל-streaming לוקחים בדרך כלל CRF או VBR עם תקרה, שנקבעת ב-<code>-maxrate</code> וב-<code>-bufsize</code>, כדי שסצנת אקשן מהירה לא תצטרך יותר רוחב פס ממה שיש לצופה.</p>
<blockquote>💡 מהשטח: הרצאה עם אדם אחד שמדבר נראית מצוין ב-720p עם 1.5 Mbps. משחק כדורגל באותה רזולוציה צריך 3 עד 4 Mbps. התוכן קובע את ה-bitrate, לא הרזולוציה, ולכן פלטפורמות גדולות בוחרות הגדרות לכל כותר, ואפילו לכל סצנה.</blockquote>
<p>H.264 כבר הופיע פעמיים. מי האחרים, ומי מהם יתנגן על הלפטופ השני?</p>`
      }
    },
    {
      h: { en: "Codecs and containers: what plays where", he: "Codecs ו-containers: מה מתנגן איפה" },
      body: {
        en: `<p>A <strong>codec</strong> is the method of compression, and the player must have the matching decoder. Newer codecs make smaller files and play in fewer places. In the table, compare the second column with the third:</p>
<table>
<tr><th>Video codec</th><th>Efficiency vs H.264</th><th>Where it plays</th><th>Catch</th></tr>
<tr><td>H.264 / AVC</td><td>baseline</td><td>Everywhere, hardware decode on every device since ~2010</td><td>The safe default; always keep an H.264 rendition</td></tr>
<tr><td>H.265 / HEVC</td><td>~30-50% smaller</td><td>Apple devices, smart TVs; Chrome, Edge and Firefox, mostly where the hardware decodes it</td><td>Messy patent pools and royalties</td></tr>
<tr><td>VP9</td><td>~30-40% smaller</td><td>Chrome, Firefox, Android; YouTube's workhorse</td><td>Weaker on older Apple hardware</td></tr>
<tr><td>AV1</td><td>~30% smaller than HEVC/VP9</td><td>Modern browsers; hardware decode on recent phones, GPUs and TVs</td><td>Royalty-free, but encoding is CPU-expensive (use SVT-AV1)</td></tr>
</table>
<p>Only the first row plays everywhere, so an H.264 version always stays. <strong>Audio</strong> has codecs as well. AAC-LC is the default in MP4 and HLS, and 128 kbps stereo is plenty. Opus, in WebRTC and WebM, is excellent at low bitrates such as 32-64 kbps for speech. MP3 is still common in old radio streams, and AC-3 and E-AC-3 are Dolby surround for TVs.</p>
<p>A <strong>container</strong> is the file around them. It holds the video and audio tracks, their timing and the metadata. The four you'll meet:</p>
<ul>
<li><strong>MP4</strong>. Its index, the <code>moov</code> box, is at the end by default, so the player must fetch the end of the file before the first picture. For the web, move it to the front with <code>-movflags +faststart</code>.</li>
<li><strong>Fragmented MP4 (fMP4)</strong>: a short init segment, and then many small fragments (<code>moof</code>+<code>mdat</code>). CMAF, modern HLS and DASH use this.</li>
<li><strong>MPEG-TS</strong>: 188-byte packets from the broadcast world, which survive loss well. Classic HLS used <code>.ts</code> segments.</li>
<li><strong>WebM / MKV</strong>: usually VP9 or AV1 with Opus, for browsers and archives.</li>
</ul>
<p>This explains the black picture. <code>.mp4</code> is only the container, and the video inside may be HEVC, which that laptop can't decode. The exact content is written as a codec string: <code>avc1.640028</code> is H.264 High profile level 4.0, <code>mp4a.40.2</code> is AAC-LC, and <code>av01.0.08M.08</code> is AV1 Main 8-bit.</p>
<blockquote>⚠️ Production tip: "it plays on my Mac but the picture is black on another machine" is nearly always a codec or profile mismatch, not a bug in your player. Check with <code>MediaSource.isTypeSupported('video/mp4; codecs="hvc1.1.6.L120.90"')</code>, and ship a fallback rendition.</blockquote>
<p>So a codec is what makes the file 150 times smaller. How it does that decides where you can cut a video.</p>`,
        he: `<p><strong>Codec</strong> הוא שיטת הדחיסה, ולנגן חייב להיות decoder מתאים. codecs חדשים יותר יוצרים קבצים קטנים יותר, ומתנגנים בפחות מקומות. השווה בטבלה בין העמודה השנייה לשלישית:</p>
<table>
<tr><th>Video codec</th><th>יעילות מול H.264</th><th>איפה מתנגן</th><th>הקאץ'</th></tr>
<tr><td>H.264 / AVC</td><td>נקודת הבסיס</td><td>בכל מקום, hardware decode בכל מכשיר מאז 2010 בערך</td><td>ברירת המחדל הבטוחה; תמיד להשאיר rendition של H.264</td></tr>
<tr><td>H.265 / HEVC</td><td>קטן בערך ב-30-50%</td><td>מכשירי Apple וטלוויזיות חכמות; גם Chrome, Edge ו-Firefox, בעיקר כשהחומרה מפענחת</td><td>מאגרי פטנטים ותמלוגים מסובכים</td></tr>
<tr><td>VP9</td><td>קטן בערך ב-30-40%</td><td>Chrome, Firefox, Android; סוס העבודה של YouTube</td><td>חלש יותר על חומרה ישנה של Apple</td></tr>
<tr><td>AV1</td><td>קטן בערך ב-30% מ-HEVC ו-VP9</td><td>דפדפנים מודרניים; hardware decode בטלפונים, GPUs וטלוויזיות חדשים</td><td>בלי תמלוגים, אבל ה-encoding יקר ב-CPU (משתמשים ב-SVT-AV1)</td></tr>
</table>
<p>רק השורה הראשונה מתנגנת בכל מקום, ולכן גרסת H.264 נשארת תמיד. גם ל<strong>אודיו</strong> יש codecs. AAC-LC הוא ברירת המחדל ב-MP4 וב-HLS, ו-128 kbps סטריאו מספיקים בהחלט. Opus, שנמצא ב-WebRTC וב-WebM, מצוין ב-bitrates נמוכים, כמו 32 עד 64 kbps לדיבור. MP3 עדיין נפוץ בשידורי רדיו ישנים, ו-AC-3 עם E-AC-3 הם הסראונד של Dolby לטלוויזיות.</p>
<p><strong>Container</strong> הוא הקובץ שמסביב. הוא מחזיק את ה-tracks של הווידאו והאודיו, את התזמון שלהם ואת ה-metadata. ארבעת אלה שתפגוש:</p>
<ul>
<li><strong>MP4</strong>. האינדקס שלו, ה-box שנקרא <code>moov</code>, נמצא כברירת מחדל בסוף, ולכן הנגן צריך להביא את סוף הקובץ לפני התמונה הראשונה. ל-web מעבירים אותו להתחלה עם <code>-movflags +faststart</code>.</li>
<li><strong>Fragmented MP4 (fMP4)</strong>: קטע פתיחה קצר (init segment), ואחריו הרבה fragments קטנים (<code>moof</code> ו-<code>mdat</code>). בזה משתמשים CMAF, HLS מודרני ו-DASH.</li>
<li><strong>MPEG-TS</strong>: packets של 188 bytes מעולם השידורים, ששורדים היטב loss. HLS הקלאסי השתמש ב-segments של <code>.ts</code>.</li>
<li><strong>WebM / MKV</strong>: בדרך כלל VP9 או AV1 עם Opus, לדפדפנים ולארכיונים.</li>
</ul>
<p>זה מסביר את התמונה השחורה. <code>.mp4</code> הוא רק ה-container, והווידאו שבפנים יכול להיות HEVC, שאותו לפטופ לא יודע לפענח. התוכן המדויק נכתב כ-codec string: <code>avc1.640028</code> הוא H.264 בפרופיל High רמה 4.0, <code>mp4a.40.2</code> הוא AAC-LC, ו-<code>av01.0.08M.08</code> הוא AV1 Main ב-8 ביט.</p>
<blockquote>⚠️ טיפ לפרודקשן: "זה מתנגן אצלי על Mac אבל התמונה שחורה במכונה אחרת" הוא כמעט תמיד חוסר התאמה של codec או profile, לא באג בנגן שלך. בדוק עם <code>MediaSource.isTypeSupported('video/mp4; codecs="hvc1.1.6.L120.90"')</code>, וספק rendition חלופי.</blockquote>
<p>אם כן, ה-codec הוא מה שמקטין את הקובץ פי 150. הדרך שבה הוא עושה את זה קובעת איפה אפשר לחתוך וידאו.</p>`
      }
    },
    {
      h: { en: "Frames, GOPs and keyframes", he: "Frames, GOPs ו-keyframes" },
      body: {
        en: `<p>Two frames that follow each other are almost the same picture, so the encoder stores one in full and, for the rest, only what changed. It produces three kinds of frames:</p>
<ul>
<li><strong>I-frame</strong>, also called a keyframe: a complete picture that can be decoded alone. It's the biggest.</li>
<li><strong>P-frame</strong>: the differences from previous frames.</li>
<li><strong>B-frame</strong>: the differences from previous <em>and</em> future frames. It's the smallest, but the encoder has to wait for the future, so live encoders with low latency often turn it off.</li>
</ul>
<p>Look at the first frames of a real file. The last column is the type:</p>
<pre>$ ffprobe -v error -select_streams v:0 -show_frames \\
    -show_entries frame=pict_type,pts_time -of csv in.mp4 | head
frame,0.000000,I
frame,0.033367,B
frame,0.066733,B
frame,0.100100,P
...</pre>
<p>The first is an I, and none of the B and P frames after it can be shown without it. The section from one keyframe to the next is a <strong>GOP</strong>, a group of pictures. This leads to the rule behind everything in streaming: <strong>you can start decoding, seek precisely, cut a segment or switch quality only at a keyframe</strong>.</p>
<p>How long should a GOP be? A longer one compresses better, because it has fewer big frames, but it makes seeking and joining slower. In a live stream with a GOP of 10 s, a new viewer may wait up to 10 s for a picture. The usual choice in streaming is a keyframe every <strong>2 seconds</strong>, which is <code>-g 60</code> at 30 fps, with segments that are a whole multiple of it: 2, 4 or 6 s.</p>
<p>The keyframes also have to be <strong>at the same timestamps in every quality</strong>, or the player can't move cleanly from 1080p to 480p. So every rendition gets the same fixed interval, closed GOPs (no frame depends on another GOP), and <code>-sc_threshold 0</code>, which stops the encoder from adding keyframes when the scene changes.</p>
<blockquote>💡 Real world: "the stream freezes for a second every time the quality changes" is almost always keyframes that aren't aligned between renditions, not a network problem.</blockquote>
<p>Now let's take one uploaded file and make it ready for streaming.</p>`,
        he: `<p>שני פריימים עוקבים הם כמעט אותה תמונה, ולכן ה-encoder שומר אחד במלואו, ומהשאר רק את מה שהשתנה. הוא מייצר שלושה סוגי פריימים:</p>
<ul>
<li><strong>I-frame</strong>, שנקרא גם keyframe: תמונה שלמה שאפשר לפענח לבד. הוא הגדול ביותר.</li>
<li><strong>P-frame</strong>: ההבדלים מפריימים קודמים.</li>
<li><strong>B-frame</strong>: ההבדלים מפריימים קודמים <em>וגם</em> עתידיים. הוא הקטן ביותר, אבל ה-encoder צריך לחכות לעתיד, ולכן encoders של live עם latency נמוך מכבים אותו הרבה פעמים.</li>
</ul>
<p>הסתכל על הפריימים הראשונים של קובץ אמיתי. העמודה האחרונה היא הסוג:</p>
<pre>$ ffprobe -v error -select_streams v:0 -show_frames \\
    -show_entries frame=pict_type,pts_time -of csv in.mp4 | head
frame,0.000000,I
frame,0.033367,B
frame,0.066733,B
frame,0.100100,P
...</pre>
<p>הראשון הוא I, ובלעדיו אי אפשר להציג אף אחד מה-B וה-P שאחריו. הקטע מ-keyframe אחד עד הבא נקרא <strong>GOP</strong>, קיצור של group of pictures. מכאן מגיע הכלל שמאחורי הכול ב-streaming: <strong>אפשר להתחיל לפענח, לקפוץ במדויק, לחתוך segment או להחליף איכות רק על keyframe</strong>.</p>
<p>כמה ארוך צריך להיות GOP? ארוך יותר דוחס טוב יותר, כי יש בו פחות פריימים גדולים, אבל הוא מאט קפיצות והצטרפות. ב-live stream עם GOP של 10 שניות, צופה חדש עלול לחכות עד 10 שניות לתמונה. הבחירה הרגילה ב-streaming היא keyframe כל <strong>2 שניות</strong>, כלומר <code>-g 60</code> ב-30 fps, עם segments שהם כפולה שלמה שלו: 2, 4 או 6 שניות.</p>
<p>ה-keyframes צריכים גם להיות <strong>באותם timestamps בכל איכות</strong>, אחרת הנגן לא יכול לעבור בצורה נקייה מ-1080p ל-480p. לכן כל rendition מקבל אותו אינטרוול קבוע, closed GOPs (אף פריים לא תלוי ב-GOP אחר), ו-<code>-sc_threshold 0</code>, שמונע מה-encoder להוסיף keyframes כשהסצנה מתחלפת.</p>
<blockquote>💡 מהשטח: "ה-stream קופא לשנייה בכל פעם שהאיכות מתחלפת" הוא כמעט תמיד keyframes שלא מיושרים בין ה-renditions, לא בעיית רשת.</blockquote>
<p>יש לנו את כל המושגים. ניקח קובץ אחד שהועלה ונכין אותו ל-streaming.</p>`
      }
    },
    {
      h: { en: "From one upload to a ladder, with real ffmpeg", he: "מהעלאה אחת לסולם, עם ffmpeg אמיתי" },
      body: {
        en: `<p>Users upload anything: a 4K HEVC clip from an iPhone, a 30 GB ProRes file, a screen recording with a strange frame rate. The pipeline decodes it and encodes it again (this is <strong>transcoding</strong>) into a known set of qualities, called a <strong>ladder</strong>. Each quality is a rendition:</p>
<pre>upload -> raw bucket -> S3 event -> queue -> transcode workers -> packager -> output bucket -> CDN
                                    (one job per rendition, or per 10-30 s chunk in parallel)</pre>
<p>The queue is there because this work is slow and must not block the upload. Now the four steps that a worker does. <strong>First, inspect the input.</strong> Look at the codec and the frame rate:</p>
<pre>$ ffprobe -v error -show_entries stream=codec_name,width,height,r_frame_rate,bit_rate \\
    -of default=nw=1 upload.mov
codec_name=hevc
width=3840
height=2160
r_frame_rate=30000/1001
bit_rate=48213874
codec_name=aac</pre>
<p>It's HEVC in 4K at 48 Mbps: our black picture, and far too heavy to stream. <strong>Second, encode one rendition.</strong> You already know the flags in the third and fourth lines:</p>
<pre>ffmpeg -i upload.mov -vf scale=-2:720 -r 30 \\
  -c:v libx264 -preset medium -profile:v high -crf 21 \\
  -maxrate 3000k -bufsize 6000k \\
  -g 60 -keyint_min 60 -sc_threshold 0 \\
  -c:a aac -b:a 128k -ac 2 \\
  -movflags +faststart 720p.mp4</pre>
<p>The result is 720p in H.264, with a quality target (<code>-crf 21</code>), a ceiling of 3000k, a fixed GOP of 2 s and the index at the front of the file.</p>
<p><strong>Third, AV1</strong> for the top of the ladder, where the bandwidth is most expensive. It encodes slowly, so run it asynchronously:</p>
<pre>ffmpeg -i upload.mov -vf scale=-2:1080 -c:v libsvtav1 -preset 6 -crf 32 -g 60 -c:a libopus -b:a 96k 1080p.webm</pre>
<p><strong>Fourth, package</strong> the file for HLS. Notice <code>-c copy</code>: nothing is encoded again, so this step is fast.</p>
<pre>ffmpeg -i 720p.mp4 -c copy -f hls -hls_time 6 -hls_playlist_type vod -hls_segment_type fmp4 -hls_segment_filename '720p_%03d.m4s' 720p.m3u8</pre>
<p>You now have 6-second segments and a playlist that lists them. To do this for many videos, use the fact that transcoding needs only CPU and splits well. Large platforms cut the video at keyframes, encode the chunks on many workers and join them. Spot or preemptible machines fit perfectly, because a lost chunk is simply encoded again. GPUs (NVENC) are much faster, for live and for high volume, at the cost of some quality per bit. Managed services: AWS Elemental MediaConvert, Google Transcoder API, Mux, Cloudflare Stream.</p>
<blockquote>⚠️ Production tip: treat every upload as hostile. Run ffmpeg and ffprobe in a sandbox with limits on CPU, memory and time, and with no network access. Malformed files have triggered CVEs in decoders, and a "10 MB" file can declare a 16K stream with 100,000 frames.</blockquote>
<p>So the answer to your first task is an H.264 rendition next to the original HEVC. What to remember: the codec compresses, the container wraps, and you cut, seek and switch only at a keyframe, every 2 seconds in every rendition. What the player does with those segments is the subject of <a href="#/lesson/media-vod-streaming">video on demand</a>.</p>`,
        he: `<p>משתמשים מעלים הכול: קליפ 4K ב-HEVC מאייפון, קובץ ProRes של 30 GB, הקלטת מסך עם frame rate מוזר. ה-pipeline מפענח את זה ומקודד מחדש (זה <strong>transcoding</strong>) לקבוצה ידועה של איכויות, שנקראת <strong>סולם</strong> (ladder). כל איכות היא rendition:</p>
<pre>upload -> raw bucket -> S3 event -> queue -> transcode workers -> packager -> output bucket -> CDN
                                    (one job per rendition, or per 10-30 s chunk in parallel)</pre>
<p>התור נמצא שם כי העבודה הזאת איטית ואסור לה לעכב את ההעלאה. ועכשיו ארבעת הצעדים שעושה worker. <strong>ראשון, בודקים את הקלט.</strong> הסתכל על ה-codec ועל ה-frame rate:</p>
<pre>$ ffprobe -v error -show_entries stream=codec_name,width,height,r_frame_rate,bit_rate \\
    -of default=nw=1 upload.mov
codec_name=hevc
width=3840
height=2160
r_frame_rate=30000/1001
bit_rate=48213874
codec_name=aac</pre>
<p>זה HEVC ב-4K עם 48 Mbps. זו התמונה השחורה שלנו, וזה כבד מדי ל-streaming. <strong>שני, מקודדים rendition אחד.</strong> את ה-flags בשורות השלישית והרביעית אתה כבר מכיר:</p>
<pre>ffmpeg -i upload.mov -vf scale=-2:720 -r 30 \\
  -c:v libx264 -preset medium -profile:v high -crf 21 \\
  -maxrate 3000k -bufsize 6000k \\
  -g 60 -keyint_min 60 -sc_threshold 0 \\
  -c:a aac -b:a 128k -ac 2 \\
  -movflags +faststart 720p.mp4</pre>
<p>התוצאה היא 720p ב-H.264, עם יעד איכות (<code>-crf 21</code>), תקרה של 3000k, עם GOP קבוע של 2 שניות, והאינדקס בתחילת הקובץ.</p>
<p><strong>שלישי, AV1</strong> לראש הסולם, שם רוחב הפס הכי יקר. הוא מקודד לאט, ולכן מריצים אותו באופן אסינכרוני:</p>
<pre>ffmpeg -i upload.mov -vf scale=-2:1080 -c:v libsvtav1 -preset 6 -crf 32 -g 60 -c:a libopus -b:a 96k 1080p.webm</pre>
<p><strong>רביעי, אורזים</strong> את הקובץ ל-HLS. שים לב ל-<code>-c copy</code>: שום דבר לא מקודד מחדש, ולכן הצעד הזה מהיר.</p>
<pre>ffmpeg -i 720p.mp4 -c copy -f hls -hls_time 6 -hls_playlist_type vod -hls_segment_type fmp4 -hls_segment_filename '720p_%03d.m4s' 720p.m3u8</pre>
<p>עכשיו יש לך segments של 6 שניות ו-playlist שמפרט אותם. כדי לעשות את זה להרבה סרטונים, מנצלים את זה ש-transcoding צריך רק CPU ומתחלק היטב. פלטפורמות גדולות חותכות את הווידאו על keyframes, מקודדות את ה-chunks על הרבה workers ומחברות אותם. מכונות Spot או preemptible מתאימות בדיוק, כי chunk שאבד פשוט מקודד שוב. GPUs (עם NVENC) מהירים בהרבה, ל-live ולנפח גדול, במחיר של קצת איכות לכל ביט. יש גם שירותים מנוהלים: AWS Elemental MediaConvert, וגם Google Transcoder API, Mux ו-Cloudflare Stream.</p>
<blockquote>⚠️ טיפ לפרודקשן: התייחס לכל העלאה כעוינת. הרץ את ffmpeg ואת ffprobe ב-sandbox עם מגבלות על CPU, זיכרון וזמן, ובלי גישה לרשת. קבצים פגומים כבר הפעילו CVEs ב-decoders, וקובץ "של 10 MB" יכול להצהיר על stream של 16K עם 100,000 פריימים.</blockquote>
<p>התשובה למשימה הראשונה שלך היא אם כן rendition של H.264 ליד ה-HEVC המקורי. מה לזכור: ה-codec דוחס, ה-container עוטף, וחותכים, קופצים ומחליפים איכות רק על keyframe, כל 2 שניות בכל rendition. מה הנגן עושה עם ה-segments האלה? על זה השיעור <a href="#/lesson/media-vod-streaming">וידאו לפי דרישה</a>.</p>`
      }
    }
  ],
  diagram: `GOP = 2 s @ 30 fps (-g 60)
I B B P B B P ... P | I B B P ... | I ...
^ keyframe          ^ keyframe    ^ keyframe   <- cut segments / switch quality / seek here

ladder:  1080p 5.0 Mbps | 720p 3.0 | 480p 1.2 | 360p 0.7 | audio AAC 128k
         (same keyframe timestamps in every rendition)`,
  handsOn: [
    { cmd: "ffprobe -v error -show_format -show_streams input.mp4", what: { en: "See codec, profile, resolution, frame rate, bitrate and container of any file.", he: "לראות codec, profile, רזולוציה, frame rate, bitrate ו-container של כל קובץ." } },
    { cmd: "ffmpeg -i input.mp4 -vf scale=-2:720 -c:v libx264 -crf 23 -g 60 -keyint_min 60 -sc_threshold 0 -c:a aac -b:a 128k -movflags +faststart out720.mp4", what: { en: "Make a streaming-friendly 720p rendition with a fixed 2 s GOP.", he: "ליצור rendition של 720p שמתאים ל-streaming, עם GOP קבוע של 2 שניות." } },
    { cmd: "ffprobe -v error -select_streams v:0 -skip_frame nokey -show_entries frame=pts_time -of csv out720.mp4 | head", what: { en: "List only keyframe timestamps: they should be exactly 2 s apart.", he: "להציג רק timestamps של keyframes: הם אמורים להיות בדיוק 2 שניות זה מזה." } },
    { cmd: "ffmpeg -i out720.mp4 -c copy -f hls -hls_time 6 -hls_playlist_type vod -hls_segment_type fmp4 index.m3u8 && cat index.m3u8", what: { en: "Package into HLS without re-encoding and read the playlist you produced.", he: "לארוז ל-HLS בלי encoding מחדש ולקרוא את ה-playlist שנוצר." } }
  ],
  mnemonic: {
    en: "Codec = language, container = envelope, keyframe = full page. Cut, seek and switch only on a keyframe - every 2 seconds, in every rendition.",
    he: "Codec זה השפה, container זה המעטפה, keyframe זה עמוד מלא. חותכים, קופצים ומחליפים איכות רק על keyframe - כל 2 שניות, בכל rendition."
  },
  pitfalls: [
    { en: "Letting the encoder insert keyframes on scene cuts in only some renditions: keyframes drift apart and quality switches stall. Use a fixed GOP and -sc_threshold 0 everywhere.", he: "לתת ל-encoder להכניס keyframes בחילופי סצנה רק בחלק מה-renditions: ה-keyframes מתרחקים זה מזה, והחלפות איכות נתקעות. משתמשים ב-GOP קבוע וב-sc_threshold 0 בכל מקום." },
    { en: "Shipping MP4 without faststart: the moov index sits at the end, so the browser must download (or range-request) the tail before the first frame.", he: "להעלות MP4 בלי faststart: האינדקס של moov יושב בסוף, אז הדפדפן חייב להוריד את הזנב (או לבקש אותו ב-range) לפני הפריים הראשון." },
    { en: "Going AV1-only to save bandwidth: older devices fall back to software decode, burn battery or don't play at all. Keep H.264 as the universal fallback.", he: "לעבור רק ל-AV1 כדי לחסוך רוחב פס: מכשירים ישנים עוברים ל-software decode, שורפים סוללה או לא מנגנים בכלל. משאירים H.264 בתור fallback אוניברסלי." }
  ],
  interview: [
    {
      q: { en: "Why do streaming encoders use a fixed 2-second GOP, and what breaks if you don't?", he: "למה encoders של streaming משתמשים ב-GOP קבוע של 2 שניות, ומה נשבר אם לא?" },
      a: { en: "Decoding, seeking, segment cuts and bitrate switches can only happen at keyframes. A fixed interval aligned across renditions lets the packager cut identical segment boundaries (2/4/6 s) in every quality, so the player can swap renditions at any segment. Variable or misaligned keyframes give uneven segments, stalls on quality switch, slower joins for live viewers and broken seeking. 2 s is the trade-off between compression efficiency (longer GOP) and responsiveness (shorter GOP).", he: "פענוח, קפיצה, חיתוך segments והחלפת bitrate יכולים לקרות רק על keyframes. אינטרוול קבוע שמיושר בין ה-renditions מאפשר ל-packager לחתוך גבולות segment זהים (2, 4 או 6 שניות) בכל איכות, כך שהנגן יכול להחליף rendition בכל segment. Keyframes משתנים או לא מיושרים יוצרים segments לא אחידים, תקיעות בהחלפת איכות, הצטרפות איטית לצופי live וקפיצות שבורות. 2 שניות זה האיזון בין יעילות דחיסה (GOP ארוך) לתגובתיות (GOP קצר)." }
    },
    {
      q: { en: "Your transcoding bill doubled after adding AV1. How do you decide where AV1 is worth it?", he: "חשבון ה-transcoding שלך הוכפל אחרי שהוספת AV1. איך תחליט איפה AV1 שווה את זה?" },
      a: { en: "AV1 trades a one-time encode cost (CPU-heavy) for a recurring egress saving of ~30% per view. Encode AV1 only for titles whose expected views make the egress saving exceed the extra encode cost - e.g. the popular head of the catalog, or after a title crosses N views - and only the top rungs of the ladder. Keep H.264 for everything. Measure share of AV1-capable devices from playback analytics, and use Spot instances for the async AV1 jobs.", he: "AV1 מחליף עלות encoding חד-פעמית (כבדה ב-CPU) בחיסכון חוזר של בערך 30% ב-egress לכל צפייה. מקודדים AV1 רק לכותרים שכמות הצפיות הצפויה שלהם הופכת את החיסכון ב-egress לגדול מעלות ה-encoding הנוספת - למשל הראש הפופולרי של הקטלוג, או אחרי שכותר עובר N צפיות - ורק לשלבים העליונים של הסולם. H.264 נשאר לכולם. מודדים מה-analytics של הניגון איזה אחוז מהמכשירים תומך ב-AV1, ומריצים את משימות ה-AV1 האסינכרוניות על Spot." }
    }
  ],
  quiz: [
    {
      q: { en: "At 30 fps you want a keyframe every 2 seconds. Which ffmpeg flags?", he: "ב-30 fps אתה רוצה keyframe כל 2 שניות. אילו flags של ffmpeg?" },
      options: [
        { en: "-g 2", he: "-g 2" },
        { en: "-g 60 -keyint_min 60 -sc_threshold 0", he: "-g 60 -keyint_min 60 -sc_threshold 0" },
        { en: "-r 2", he: "-r 2" },
        { en: "-crf 60", he: "-crf 60" }
      ],
      answer: 1,
      explain: { en: "-g is the GOP length in frames: 2 s x 30 fps = 60. keyint_min and sc_threshold 0 keep it fixed. -r changes frame rate; -crf is quality.", he: "-g הוא אורך ה-GOP בפריימים: 2 שניות כפול 30 fps זה 60. keyint_min ו-sc_threshold 0 שומרים אותו קבוע. -r משנה frame rate; -crf זה איכות." }
    },
    {
      q: { en: "Which statement about codecs vs containers is correct?", he: "איזו טענה על codecs מול containers נכונה?" },
      options: [
        { en: "MP4 is a codec that competes with H.264", he: "MP4 הוא codec שמתחרה ב-H.264" },
        { en: "An MP4 file can hold H.264 video and AAC audio; the container stores tracks and timing, the codec compresses", he: "קובץ MP4 יכול להחזיק וידאו ב-H.264 ואודיו ב-AAC; ה-container שומר tracks ותזמון, וה-codec דוחס" },
        { en: "AV1 only works inside MPEG-TS", he: "AV1 עובד רק בתוך MPEG-TS" },
        { en: "Changing the container always requires re-encoding", he: "החלפת container תמיד דורשת encoding מחדש" }
      ],
      answer: 1,
      explain: { en: "Containers wrap encoded tracks. Remuxing (-c copy) changes the container without re-encoding, which is how packaging into HLS is cheap.", he: "Containers עוטפים tracks מקודדים. Remux (עם -c copy) מחליף container בלי encoding מחדש, ולכן אריזה ל-HLS זולה." }
    },
    {
      q: { en: "Raw 1080p30 video is about 750 Mbps. A typical H.264 stream for it is about:", he: "וידאו גולמי של 1080p30 הוא בערך 750 Mbps. stream טיפוסי של H.264 בשבילו הוא בערך:" },
      options: [
        { en: "500 Mbps", he: "500 Mbps" },
        { en: "4-6 Mbps", he: "4-6 Mbps" },
        { en: "50 kbps", he: "50 kbps" },
        { en: "100 Mbps", he: "100 Mbps" }
      ],
      answer: 1,
      explain: { en: "Inter-frame compression gets ~150x: 1080p H.264 for streaming is typically 4.5-6 Mbps (less with HEVC/AV1).", he: "דחיסה בין פריימים נותנת בערך פי 150: 1080p ב-H.264 ל-streaming הוא בדרך כלל 4.5-6 Mbps (פחות עם HEVC או AV1)." }
    }
  ],
  related: ["media-upload-vs-download", "media-vod-streaming", "flow-file-upload", "s3-deep", "arch-queues"]
});

INFRA.lessons.push({
  id: "media-vod-streaming",
  track: "media",
  order: 3,
  icon: "📺",
  level: 2,
  minutes: 14,
  title: { en: "Video on Demand: HLS, DASH, ABR Ladders, Players and CDN Caching", he: "וידאו לפי דרישה (VOD): HLS, DASH, סולמות ABR, נגנים ו-caching ב-CDN" },
  tldr: {
    en: "Modern streaming is just HTTP: the video is cut into 2-6 s segments in several qualities, a manifest (HLS .m3u8 or DASH .mpd) lists them, and the player downloads segment after segment, picking the quality that fits its measured bandwidth and buffer (ABR). Segments are immutable files, so a CDN serves 95%+ of the bytes. In VOD, every viewer has their own position.",
    he: "Streaming מודרני הוא פשוט HTTP: הווידאו נחתך ל-segments של 2-6 שניות בכמה איכויות, manifest (.m3u8 של HLS או .mpd של DASH) מפרט אותם, והנגן מוריד segment אחרי segment ובוחר את האיכות שמתאימה לרוחב הפס ול-buffer שהוא מודד (ABR). ה-segments הם קבצים שלא משתנים, אז CDN מגיש יותר מ-95% מה-bytes. ב-VOD לכל צופה יש מיקום משלו."
  },
  intro: {
    en: `<p>You put a one-hour MP4 in a bucket, add a <code>&lt;video&gt;</code> tag, and the page works. Then the link gets popular. People on the train see a spinner, somebody jumps to minute 40 and waits, and at the end of the month there is a surprise on the bill.</p>
<p>The strange thing is that big sites solve this without any special video server. A player asks for small files over ordinary HTTP, one after another, and a CDN returns most of them. All the intelligence is in a text file and in the player.</p>
<p>In this lesson we'll open those text files, follow the player while it chooses a quality, and set up the CDN so that your origin almost never works. By the end you'll be able to explain what happens between pressing play and the first picture.</p>`,
    he: `<p>אתה שם MP4 של שעה ב-bucket, מוסיף תג <code>&lt;video&gt;</code>, והדף עובד. ואז הלינק הופך לפופולרי. אנשים ברכבת רואים ספינר, מישהו קופץ לדקה 40 ומחכה, ובסוף החודש מחכה הפתעה בחשבון.</p>`
  },
  analogy: {
    en: "VOD is a library of comic books printed in several paper qualities. Each reader takes the book from the shelf and reads at their own pace: one is on page 3, another on page 40. If a reader's table is small (bad network), the librarian hands over the next page on cheaper paper - same story, lower quality - so the reading never stops.",
    he: "VOD זו ספרייה של חוברות קומיקס שהודפסו בכמה איכויות נייר. כל קורא לוקח את החוברת מהמדף וקורא בקצב שלו: אחד בעמוד 3, אחר בעמוד 40. אם השולחן של קורא קטן (רשת גרועה), הספרן נותן לו את העמוד הבא על נייר זול יותר - אותו סיפור, איכות נמוכה יותר - כדי שהקריאה לא תיעצר."
  },
  sections: [
    {
      h: { en: "Small files and a list: streaming over plain HTTP", he: "קבצים קטנים ורשימה: streaming על HTTP רגיל" },
      body: {
        en: `<p>Older protocols, such as RTMP and RTSP, kept an open connection with state between each viewer and a special media server. <strong>HTTP adaptive streaming</strong> replaced this with ordinary files. The video is cut into <strong>segments</strong> of a few seconds, and a text file called a <strong>manifest</strong> lists them. Any web server and any CDN can deliver that.</p>
<p>There are two formats for the list, and one for the segments:</p>
<ul>
<li><strong>HLS</strong> (Apple, RFC 8216): text playlists (<code>.m3u8</code>), with segments in fMP4 (<code>.m4s</code>) or MPEG-TS. It's built into every Apple device, and in other browsers it usually plays through hls.js.</li>
<li><strong>MPEG-DASH</strong> (ISO/IEC 23009-1): an XML manifest (<code>.mpd</code>) with fMP4 segments. YouTube, Netflix and most smart TVs use it. In browsers it plays through dash.js or Shaka Player.</li>
<li><strong>CMAF</strong>: one fMP4 segment format that both can use. You encode and store the segments <em>once</em> and publish an HLS and a DASH manifest that point to them. Compared with separate TS and MP4 copies, this halves the storage and doubles the CDN hit ratio.</li>
</ul>
<p>In HLS the player starts from the <strong>multivariant playlist</strong>, also called the master. It has one entry per quality. Look at <code>BANDWIDTH</code> and at the line after it:</p>
<pre>#EXTM3U
#EXT-X-VERSION:7
#EXT-X-INDEPENDENT-SEGMENTS
#EXT-X-MEDIA:TYPE=AUDIO,GROUP-ID="aud",NAME="English",LANGUAGE="en",DEFAULT=YES,URI="audio/en.m3u8"
#EXT-X-STREAM-INF:BANDWIDTH=5800000,AVERAGE-BANDWIDTH=5000000,RESOLUTION=1920x1080,FRAME-RATE=30.000,CODECS="avc1.640028,mp4a.40.2",AUDIO="aud"
1080p/index.m3u8
#EXT-X-STREAM-INF:BANDWIDTH=3300000,AVERAGE-BANDWIDTH=2800000,RESOLUTION=1280x720,FRAME-RATE=30.000,CODECS="avc1.64001f,mp4a.40.2",AUDIO="aud"
720p/index.m3u8
#EXT-X-STREAM-INF:BANDWIDTH=1300000,AVERAGE-BANDWIDTH=1100000,RESOLUTION=854x480,FRAME-RATE=30.000,CODECS="avc1.64001e,mp4a.40.2",AUDIO="aud"
480p/index.m3u8</pre>
<p>Each entry says how much bandwidth a rendition needs, what its resolution and codecs are, and where its own playlist is. That second file, the <strong>media playlist</strong>, lists the segments of one rendition:</p>
<pre>#EXTM3U
#EXT-X-VERSION:7
#EXT-X-TARGETDURATION:6
#EXT-X-PLAYLIST-TYPE:VOD
#EXT-X-MEDIA-SEQUENCE:0
#EXT-X-MAP:URI="init.mp4"
#EXTINF:6.000,
seg_000.m4s
#EXTINF:6.000,
seg_001.m4s
...
#EXTINF:3.240,
seg_599.m4s
#EXT-X-ENDLIST</pre>
<p>Here are 600 segments of about 6 seconds, one hour in total. <code>EXT-X-MAP</code> points to the init segment with the codec configuration, which the player fetches once. The last line, <code>#EXT-X-ENDLIST</code>, says that the list is complete and nothing will be added. This is what makes it video on demand (VOD) and not live.</p>
<p>The player now knows about three qualities. Who decides which one to download?</p>`,
        he: `<p>פרוטוקולים ישנים יותר, כמו RTMP ו-RTSP, החזיקו חיבור פתוח עם state בין כל צופה לשרת מדיה מיוחד. <strong>HTTP adaptive streaming</strong> החליף את זה בקבצים רגילים. הווידאו נחתך ל-<strong>segments</strong> של כמה שניות, וקובץ טקסט שנקרא <strong>manifest</strong> מפרט אותם. כל web server וכל CDN יודעים להגיש את זה.</p>
<p>יש שני פורמטים לרשימה, ואחד ל-segments:</p>
<ul>
<li><strong>HLS</strong> (של Apple, לפי RFC 8216): playlists של טקסט (<code>.m3u8</code>), עם segments ב-fMP4 (<code>.m4s</code>) או ב-MPEG-TS. הוא מובנה בכל מכשיר של Apple, ובדפדפנים אחרים הוא מתנגן בדרך כלל דרך hls.js.</li>
<li><strong>MPEG-DASH</strong> (התקן ISO/IEC 23009-1): manifest ב-XML (<code>.mpd</code>) עם segments של fMP4. משתמשים בו YouTube, Netflix ורוב הטלוויזיות החכמות. בדפדפנים הוא מתנגן דרך dash.js או Shaka Player.</li>
<li><strong>CMAF</strong>: פורמט segment אחד של fMP4 ששניהם יכולים להשתמש בו. מקודדים ושומרים את ה-segments <em>פעם אחת</em>, ומפרסמים manifest של HLS ו-manifest של DASH שמצביעים עליהם. לעומת עותקים נפרדים של TS ושל MP4, זה חוסך חצי מה-storage ומכפיל את ה-hit ratio ב-CDN.</li>
</ul>
<p>ב-HLS הנגן מתחיל מה-<strong>multivariant playlist</strong>, שנקרא גם master. יש בו רשומה אחת לכל איכות. הסתכל על <code>BANDWIDTH</code> ועל השורה שאחריו:</p>
<pre>#EXTM3U
#EXT-X-VERSION:7
#EXT-X-INDEPENDENT-SEGMENTS
#EXT-X-MEDIA:TYPE=AUDIO,GROUP-ID="aud",NAME="English",LANGUAGE="en",DEFAULT=YES,URI="audio/en.m3u8"
#EXT-X-STREAM-INF:BANDWIDTH=5800000,AVERAGE-BANDWIDTH=5000000,RESOLUTION=1920x1080,FRAME-RATE=30.000,CODECS="avc1.640028,mp4a.40.2",AUDIO="aud"
1080p/index.m3u8
#EXT-X-STREAM-INF:BANDWIDTH=3300000,AVERAGE-BANDWIDTH=2800000,RESOLUTION=1280x720,FRAME-RATE=30.000,CODECS="avc1.64001f,mp4a.40.2",AUDIO="aud"
720p/index.m3u8
#EXT-X-STREAM-INF:BANDWIDTH=1300000,AVERAGE-BANDWIDTH=1100000,RESOLUTION=854x480,FRAME-RATE=30.000,CODECS="avc1.64001e,mp4a.40.2",AUDIO="aud"
480p/index.m3u8</pre>
<p>כל רשומה אומרת כמה רוחב פס rendition צריך, מה הרזולוציה וה-codecs שלו, ואיפה ה-playlist שלו עצמו. הקובץ השני הזה, ה-<strong>media playlist</strong>, מפרט את ה-segments של rendition אחד:</p>
<pre>#EXTM3U
#EXT-X-VERSION:7
#EXT-X-TARGETDURATION:6
#EXT-X-PLAYLIST-TYPE:VOD
#EXT-X-MEDIA-SEQUENCE:0
#EXT-X-MAP:URI="init.mp4"
#EXTINF:6.000,
seg_000.m4s
#EXTINF:6.000,
seg_001.m4s
...
#EXTINF:3.240,
seg_599.m4s
#EXT-X-ENDLIST</pre>
<p>יש כאן 600 segments של בערך 6 שניות, שעה אחת בסך הכול. <code>EXT-X-MAP</code> מצביע על ה-init segment עם הגדרות ה-codec, שהנגן מביא פעם אחת. השורה האחרונה, <code>#EXT-X-ENDLIST</code>, אומרת שהרשימה שלמה ולא יתווסף אליה כלום. זה מה שהופך אותה לווידאו לפי דרישה (VOD) ולא ל-live.</p>
<p>הנגן יודע עכשיו על שלוש איכויות. מי מחליט איזו מהן להוריד?</p>`
      }
    },
    {
      h: { en: "The ladder, and how the player climbs it", he: "הסולם, ואיך הנגן מטפס עליו" },
      body: {
        en: `<p>The player does, again for every segment. This is <strong>adaptive bitrate</strong> (ABR), and the server isn't involved at all. The set of qualities it can choose from is called a ladder. Here is a typical one for H.264:</p>
<table>
<tr><th>Rendition</th><th>Video bitrate</th><th>Who gets it</th></tr>
<tr><td>1080p30</td><td>4.5-6 Mbps</td><td>Fiber, good Wi-Fi, TV</td></tr>
<tr><td>720p30</td><td>2.5-3 Mbps</td><td>Most laptops and phones</td></tr>
<tr><td>480p</td><td>1-1.2 Mbps</td><td>Weak 4G, busy Wi-Fi</td></tr>
<tr><td>360p</td><td>0.6-0.8 Mbps</td><td>Startup and bad networks</td></tr>
<tr><td>240p / audio-only</td><td>0.3 Mbps / 64-128 kbps</td><td>Last resort; never stall</td></tr>
</table>
<p>The lowest rows are the ones people forget. They exist so that the video never has to stop.</p>
<p>How does the player choose? One way is by <strong>throughput</strong>. It measures how fast the last segments arrived, smooths the number (with a weighted average, EWMA), and takes the highest rendition whose BANDWIDTH is below ~70-80% of it. The other way is by <strong>buffer</strong>, as in BOLA from dash.js. With 30 seconds of video ready it can be greedy, and when only a few seconds are left it steps down fast. Production players combine the two.</p>
<p>The <strong>start</strong> is special, because there's nothing to measure yet. The player begins low, or with an estimate it remembers from last time, so that the first picture appears in less than 1-2 s. Then it climbs.</p>
<p>To know whether viewers are happy, four numbers are usually tracked: <strong>startup time</strong>, <strong>rebuffering ratio</strong> (stalled time divided by watch time, with a target well under 1%), <strong>average bitrate</strong>, and <strong>exits before video start</strong>.</p>
<blockquote>💡 Real world: a lower quality costs the viewer a slightly softer picture, and a stall makes people leave. Every ABR algorithm is tuned to prefer the softer picture.</blockquote>
<p>All of this logic has to run somewhere. In which browsers do you get it for free?</p>`,
        he: `<p>הנגן, ומחדש לכל segment. זה <strong>adaptive bitrate</strong> (בקיצור ABR), והשרת לא מעורב בזה בכלל. קבוצת האיכויות שהוא יכול לבחור ממנה נקראת סולם. הנה אחד טיפוסי ל-H.264:</p>
<table>
<tr><th>Rendition</th><th>Bitrate של וידאו</th><th>מי מקבל אותו</th></tr>
<tr><td>1080p30</td><td>4.5-6 Mbps</td><td>סיבים, Wi-Fi טוב, טלוויזיה</td></tr>
<tr><td>720p30</td><td>2.5-3 Mbps</td><td>רוב הלפטופים והטלפונים</td></tr>
<tr><td>480p</td><td>1-1.2 Mbps</td><td>4G חלש, Wi-Fi עמוס</td></tr>
<tr><td>360p</td><td>0.6-0.8 Mbps</td><td>התחלת ניגון ורשתות גרועות</td></tr>
<tr><td>240p או אודיו בלבד</td><td>0.3 Mbps או 64-128 kbps</td><td>מוצא אחרון; רק לא לעצור</td></tr>
</table>
<p>את השורות התחתונות שוכחים. הן קיימות כדי שהווידאו אף פעם לא יצטרך לעצור.</p>
<p>איך הנגן בוחר? דרך אחת היא לפי <strong>throughput</strong>. הוא מודד כמה מהר הגיעו ה-segments האחרונים, מחליק את המספר (עם ממוצע משוקלל, EWMA), ולוקח את ה-rendition הגבוה ביותר שה-BANDWIDTH שלו מתחת ל-70 עד 80 אחוז ממנו. הדרך השנייה היא לפי ה-<strong>buffer</strong>, כמו ב-BOLA של dash.js. כשיש 30 שניות של וידאו מוכנות אפשר להיות חמדן, וכשנשארות רק כמה שניות יורדים מהר. נגנים בפרודקשן משלבים את השתיים.</p>
<p><strong>ההתחלה</strong> מיוחדת, כי עוד אין מה למדוד. הנגן מתחיל נמוך, או מהערכה שהוא זוכר מהפעם הקודמת, כדי שהתמונה הראשונה תופיע תוך פחות משנייה או שתיים. אחר כך הוא מטפס.</p>
<p>כדי לדעת אם הצופים מרוצים, עוקבים בדרך כלל אחרי ארבעה מספרים: <strong>startup time</strong>, <strong>rebuffering ratio</strong> (זמן תקיעה חלקי זמן צפייה, עם יעד הרבה מתחת ל-1%), <strong>bitrate ממוצע</strong>, ו-<strong>exits before video start</strong>.</p>
<blockquote>💡 מהשטח: איכות נמוכה יותר עולה לצופה בתמונה קצת פחות חדה, ותקיעה גורמת לאנשים לעזוב. כל אלגוריתם ABR מכוון להעדיף את התמונה הפחות חדה.</blockquote>
<p>כל ההיגיון הזה צריך לרוץ איפשהו. באילו דפדפנים מקבלים אותו בחינם?</p>`
      }
    },
    {
      h: { en: "Players: native HLS, hls.js and MSE", he: "נגנים: HLS מובנה, hls.js ו-MSE" },
      body: {
        en: `<p>In Safari and on iOS, HLS is part of the browser: put the <code>.m3u8</code> in <code>video.src</code> and it plays. Firefox and Edge don't have that. Recent Chrome versions do, but they may fail on some streams, and hls.js recommends not relying on it.</p>
<p>So in most browsers a JavaScript player does the work. It downloads the playlists and the segments by itself, and feeds the bytes to the <code>&lt;video&gt;</code> element through an API called <strong>Media Source Extensions</strong> (MSE). In this sample, notice the order: hls.js is checked first, and native playback is the fallback:</p>
<pre>&lt;video id="v" controls playsinline&gt;&lt;/video&gt;
&lt;script src="https://cdn.jsdelivr.net/npm/hls.js@1"&gt;&lt;/script&gt;
&lt;script&gt;
  const video = document.getElementById('v');
  const src = 'https://cdn.example.com/v/42/master.m3u8';
  if (Hls.isSupported()) {                 // most browsers: hls.js over MSE
    const hls = new Hls({ maxBufferLength: 30 });
    hls.loadSource(src);
    hls.attachMedia(video);
    hls.on(Hls.Events.LEVEL_SWITCHED, (e, d) =&gt; console.log('rendition', d.level));
  } else if (video.canPlayType('application/vnd.apple.mpegurl')) {
    video.src = src;                       // older iOS and others without MSE: native HLS
  }
&lt;/script&gt;</pre>
<p>Open the console while it plays, and you'll see a line every time the quality changes. With a JavaScript player you control the length of the buffer, the ABR rules and the retries of failed segments, and you get events for analytics (see <a href="#/lesson/media-playback-tracking">tracking playback</a>). For DASH, the same role is played by dash.js, or by Google's Shaka Player, which plays both formats.</p>
<p>Now the viewer who jumped to minute 40. <strong>Seeking</strong> is just arithmetic. To get to 10:00 with 6 s segments, the player fetches segment <code>floor(600 / 6) = 100</code> and decodes from its first keyframe. The server doesn't know where each viewer is, and doesn't need to. It only serves files.</p>
<p>If thousands of small files bother you, there's a <strong>byte-range</strong> version: keep one fMP4 per rendition, and let the playlist point into it with entries such as <code>#EXT-X-BYTERANGE:1048576@0</code>. You store fewer objects, but the CDN must cache ranges well (CloudFront and most large CDNs do).</p>
<p>The player is ready. What remains is to make sure that a million of them don't reach your bucket.</p>`,
        he: `<p>ב-Safari וב-iOS, ה-HLS הוא חלק מהדפדפן: שמים את ה-<code>.m3u8</code> ב-<code>video.src</code> והוא מתנגן. ב-Firefox וב-Edge אין את זה. בגרסאות האחרונות של Chrome יש, אבל הוא עלול להיכשל ב-streams מסוימים, וב-hls.js ממליצים לא להסתמך עליו.</p>
<p>לכן ברוב הדפדפנים נגן JavaScript עושה את העבודה. הוא מוריד בעצמו את ה-playlists ואת ה-segments, ומזין את ה-bytes לאלמנט <code>&lt;video&gt;</code> דרך API שנקרא <strong>Media Source Extensions</strong> (בקיצור MSE). שים לב בדוגמה לסדר: קודם בודקים את hls.js, והניגון המובנה הוא ה-fallback:</p>
<pre>&lt;video id="v" controls playsinline&gt;&lt;/video&gt;
&lt;script src="https://cdn.jsdelivr.net/npm/hls.js@1"&gt;&lt;/script&gt;
&lt;script&gt;
  const video = document.getElementById('v');
  const src = 'https://cdn.example.com/v/42/master.m3u8';
  if (Hls.isSupported()) {                 // most browsers: hls.js over MSE
    const hls = new Hls({ maxBufferLength: 30 });
    hls.loadSource(src);
    hls.attachMedia(video);
    hls.on(Hls.Events.LEVEL_SWITCHED, (e, d) =&gt; console.log('rendition', d.level));
  } else if (video.canPlayType('application/vnd.apple.mpegurl')) {
    video.src = src;                       // older iOS and others without MSE: native HLS
  }
&lt;/script&gt;</pre>
<p>פתח את ה-console בזמן הניגון, ותראה שורה בכל פעם שהאיכות מתחלפת. עם נגן JavaScript אתה שולט באורך ה-buffer, בחוקי ה-ABR וב-retries של segments שנכשלו, ומקבל events בשביל analytics (ראה <a href="#/lesson/media-playback-tracking">מעקב אחרי צפייה</a>). ב-DASH ממלאים את אותו תפקיד dash.js, או Shaka Player של Google, שמנגן את שני הפורמטים.</p>
<p>ועכשיו הצופה שקפץ לדקה 40. <strong>קפיצה</strong> היא סתם חשבון. כדי להגיע ל-10:00 עם segments של 6 שניות, הנגן מביא את segment מספר <code>floor(600 / 6) = 100</code> ומפענח מה-keyframe הראשון שלו. השרת לא יודע איפה כל צופה נמצא, וגם לא צריך לדעת. הוא רק מגיש קבצים.</p>
<p>אם אלפי קבצים קטנים מפריעים לך, יש גרסה עם <strong>byte-range</strong>: שומרים fMP4 אחד לכל rendition, וה-playlist מצביע לתוכו עם רשומות כמו <code>#EXT-X-BYTERANGE:1048576@0</code>. שומרים פחות אובייקטים, אבל ה-CDN חייב לעשות cache ל-ranges כמו שצריך (CloudFront ורוב ה-CDNs הגדולים עושים את זה).</p>
<p>הנגן מוכן. נשאר לדאוג שמיליון כאלה לא יגיעו ל-bucket שלך.</p>`
      }
    },
    {
      h: { en: "Let the CDN do the work, and a word about DRM", he: "לתת ל-CDN לעבוד, ומילה על DRM" },
      body: {
        en: `<p>10,000 viewers at 5 Mbps are <strong>50 Gbps</strong>. No origin should see that, and with video it doesn't have to, because segments are big, popular and never change. That's the best case for a cache. Four rules get you to a hit ratio of 95-99%:</p>
<ul>
<li><strong>Cache segments and init files for a year</strong>: <code>Cache-Control: public, max-age=31536000, immutable</code>. The content behind a segment URL never changes. If you encode again, publish new URLs, with a version in the path.</li>
<li><strong>Cache VOD playlists for long too.</strong> They end with ENDLIST, so they're final. Live playlists are the opposite, as you'll see in <a href="#/lesson/media-live-sync">live streaming in sync</a>.</li>
<li><strong>Use only the path as the cache key.</strong> A personal token in the query string (<code>?token=abc</code>) creates one copy per viewer. Validate the token at the edge and remove it from the key, or use signed cookies (CloudFront) or token auth (Akamai, Fastly).</li>
<li><strong>Put an origin shield in the middle</strong>, one more cache in front of the bucket. Without it, a new episode makes 300 edge locations ask the origin in the same second. More in <a href="#/lesson/cdn-production">CDN in production</a> and <a href="#/lesson/net-http-caching">HTTP caching</a>.</li>
</ul>
<blockquote>⚠️ Production tip: when the hit ratio on segments drops below ~90%, check the cache key first. The usual cause is a new analytics parameter that the player team added to the URL.</blockquote>
<p>What if the content must not be copied? With <strong>DRM</strong> the segments are encrypted (the CENC standard, usually in <code>cbcs</code> mode, so that one encrypted CMAF file works everywhere). The player gets the keys from a license server, through a browser API called <strong>EME</strong>. Three systems cover the market: <strong>Widevine</strong> (Chrome, Android, many TVs), <strong>FairPlay</strong> (Apple) and <strong>PlayReady</strong> (Windows and Edge, Xbox, TVs). The simple AES-128 encryption of HLS is <em>not</em> DRM. Its key is at a URL that any client can call, so it only stops casual copying of links.</p>
<p>Back to the MP4 from the beginning. Cut into segments with a ladder, it no longer stops on the train, because the player steps down. Minute 40 is one small request, and the CDN returns almost all the bytes. What to remember: VOD is files, a list and a smart player, and each viewer has their own position. The next question is what happens when all the viewers must be at the same moment, and that is <a href="#/lesson/media-live-sync">live streaming</a>.</p>`,
        he: `<p>10,000 צופים ב-5 Mbps הם <strong>50 Gbps</strong>. שום origin לא צריך לראות את זה, ובווידאו גם אין צורך, כי segments הם גדולים, פופולריים ואף פעם לא משתנים. זה המקרה הטוב ביותר ל-cache. ארבעה כללים מביאים ל-hit ratio של 95 עד 99 אחוז:</p>
<ul>
<li><strong>שומרים segments וקובצי init ב-cache לשנה</strong>: <code>Cache-Control: public, max-age=31536000, immutable</code>. התוכן שמאחורי URL של segment אף פעם לא משתנה. אם מקודדים מחדש, מפרסמים URLs חדשים, עם גרסה ב-path.</li>
<li><strong>גם playlists של VOD נשמרים להרבה זמן.</strong> הם נגמרים ב-ENDLIST, כלומר הם סופיים. ב-live זה הפוך, כמו שתראה בשיעור על <a href="#/lesson/media-live-sync">שידור חי מסונכרן</a>.</li>
<li><strong>ה-cache key הוא רק ה-path.</strong> token אישי ב-query string (<code>?token=abc</code>) יוצר עותק לכל צופה. מאמתים את ה-token ב-edge ומוציאים אותו מה-key, או משתמשים ב-signed cookies (ב-CloudFront) או ב-token auth (ב-Akamai וב-Fastly).</li>
<li><strong>שמים origin shield באמצע</strong>, עוד שכבת cache לפני ה-bucket. בלעדיה, פרק חדש גורם ל-300 נקודות edge לפנות ל-origin באותה שנייה. עוד על זה בשיעורים <a href="#/lesson/cdn-production">CDN בפרודקשן</a> ו-<a href="#/lesson/net-http-caching">HTTP caching</a>.</li>
</ul>
<blockquote>⚠️ טיפ לפרודקשן: כשה-hit ratio על segments יורד מתחת ל-90% בערך, בדוק קודם את ה-cache key. הסיבה הרגילה היא פרמטר חדש של analytics שצוות הנגן הוסיף ל-URL.</blockquote>
<p>ומה אם אסור שיעתיקו את התוכן? עם <strong>DRM</strong> ה-segments מוצפנים (לפי תקן CENC, בדרך כלל במצב <code>cbcs</code>, כך שקובץ CMAF מוצפן אחד עובד בכל מקום). הנגן מקבל את המפתחות מ-license server, דרך API של הדפדפן שנקרא <strong>EME</strong>. שלוש מערכות מכסות את השוק: <strong>Widevine</strong> (ל-Chrome, Android והרבה טלוויזיות), <strong>FairPlay</strong> (ל-Apple) ו-<strong>PlayReady</strong> (ל-Windows ול-Edge, ל-Xbox ולטלוויזיות). הצפנת AES-128 הפשוטה של HLS היא <em>לא</em> DRM. המפתח שלה נמצא ב-URL שכל לקוח יכול לקרוא לו, ולכן היא עוצרת רק העתקה פשוטה של קישורים.</p>
<p>בחזרה ל-MP4 מההתחלה. כשהוא חתוך ל-segments עם סולם, הוא כבר לא נעצר ברכבת, כי הנגן יורד באיכות. דקה 40 היא בקשה קטנה אחת, וה-CDN מחזיר כמעט את כל ה-bytes. מה לזכור: VOD הוא קבצים, רשימה ונגן חכם, ולכל צופה יש מיקום משלו. השאלה הבאה היא מה קורה כשכל הצופים צריכים להיות באותו רגע, וזה כבר <a href="#/lesson/media-live-sync">שידור חי</a>.</p>`
      }
    }
  ],
  diagram: `player --GET master.m3u8--> CDN --(miss)--> shield --> origin bucket
player --GET 720p/index.m3u8-->
player --GET 720p/seg_100.m4s--> CDN HIT (immutable, max-age=1y)
          measure 2.9 MB in 1.1 s = 21 Mbps -> next segment from 1080p

viewer A: at 00:03 -> seg_000   viewer B: at 41:20 -> seg_413   (each has own position)`,
  handsOn: [
    { cmd: "curl -s https://test-streams.mux.dev/x36xhzz/x36xhzz.m3u8", what: { en: "Read a real public multivariant playlist: renditions, BANDWIDTH, RESOLUTION, CODECS.", he: "לקרוא multivariant playlist ציבורי אמיתי: renditions, BANDWIDTH, RESOLUTION, CODECS." } },
    { cmd: "curl -sI https://test-streams.mux.dev/x36xhzz/url_0/url_462/193039199_mp4_h264_aac_hd_7.ts | grep -iE 'cache-control|age|x-cache|content-length'", what: { en: "Inspect how a segment is cached: Cache-Control, Age and CDN hit headers.", he: "לבדוק איך segment נשמר ב-cache: Cache-Control, Age ו-headers של hit ב-CDN." } },
    { cmd: "ffmpeg -i in.mp4 -map 0:v -map 0:a -map 0:v -map 0:a -c:v libx264 -g 60 -sc_threshold 0 -s:v:0 1280x720 -b:v:0 3000k -s:v:1 854x480 -b:v:1 1200k -c:a aac -f hls -hls_time 6 -hls_playlist_type vod -master_pl_name master.m3u8 -var_stream_map 'v:0,a:0 v:1,a:1' out_%v.m3u8", what: { en: "Build a 2-rung ABR ladder with a master playlist locally, then open it with hls.js.", he: "לבנות מקומית סולם ABR של שני שלבים עם master playlist, ואז לפתוח אותו עם hls.js." } }
  ],
  mnemonic: {
    en: "VOD = files + a list + a smart player. Segments forever-cached, playlist ends with ENDLIST, each viewer holds their own bookmark.",
    he: "VOD = קבצים + רשימה + נגן חכם. Segments ב-cache לנצח, ה-playlist נגמר ב-ENDLIST, וכל צופה מחזיק סימנייה משלו."
  },
  pitfalls: [
    { en: "Putting per-user auth tokens in segment query strings without stripping them from the cache key: hit ratio collapses and the origin melts.", he: "לשים tokens אישיים ב-query string של segments בלי להוציא אותם מה-cache key: ה-hit ratio קורס וה-origin נמס." },
    { en: "A ladder without a low rung (360p / audio-only): users on weak networks get stalls instead of a softer picture.", he: "סולם בלי שלב נמוך (360p או אודיו בלבד): משתמשים ברשתות חלשות מקבלים תקיעות במקום תמונה פחות חדה." },
    { en: "Re-encoding a title and overwriting segments at the same URLs: CDNs and players keep old immutable copies, mixing two encodes in one playback.", he: "לקודד כותר מחדש ולדרוס segments באותם URLs: ה-CDNs והנגנים מחזיקים עותקים ישנים שמסומנים immutable, ומערבבים שני קידודים בניגון אחד." },
    { en: "Calling HLS AES-128 'DRM': the key URL is open to any client. Premium content needs Widevine/FairPlay/PlayReady via EME.", he: "לקרוא להצפנת AES-128 של HLS בשם 'DRM': ה-URL של המפתח פתוח לכל לקוח. תוכן פרימיום צריך Widevine, FairPlay או PlayReady דרך EME." }
  ],
  interview: [
    {
      q: { en: "Walk me through what happens between pressing play and the first frame in an HLS player.", he: "תסביר מה קורה בין הלחיצה על play לבין הפריים הראשון בנגן HLS." },
      a: { en: "DNS + TLS to the CDN; GET master.m3u8 (renditions); pick a starting rendition (low, or a remembered bandwidth estimate); GET that media playlist; GET the init segment (EXT-X-MAP) and the first media segment; append them through MSE (or native); decode from the first keyframe and render. Then it keeps the buffer at its target, measuring each download to choose the next segment's rendition. Startup time is roughly 4-5 sequential round trips plus one segment download, which is why short first segments, a nearby CDN POP and HTTP/2 or HTTP/3 connection reuse matter.", he: "DNS ו-TLS מול ה-CDN; GET ל-master.m3u8 (ה-renditions); בחירת rendition להתחלה (נמוך, או הערכת רוחב פס שנשמרה); GET ל-media playlist שלו; GET ל-init segment (EXT-X-MAP) ול-segment הראשון; הוספה שלהם דרך MSE (או native); פענוח מה-keyframe הראשון והצגה. אחר כך הנגן שומר את ה-buffer ביעד שלו ומודד כל הורדה כדי לבחור את ה-rendition של ה-segment הבא. זמן ההתחלה הוא בערך 4-5 round trips ברצף ועוד הורדה של segment אחד, ולכן segment ראשון קצר, POP קרוב של CDN ושימוש חוזר ב-connection של HTTP/2 או HTTP/3 חשובים." }
    },
    {
      q: { en: "Why are segments cached for a year but live playlists for a second?", he: "למה segments נשמרים ב-cache לשנה, ו-playlists של live לשנייה?" },
      a: { en: "A segment URL's content never changes - it's immutable, so caching it forever is safe and gives near-100% hit ratio. A live playlist is rewritten every target duration as new segments appear; caching it longer than about half a segment duration makes viewers fall behind the live edge or stall waiting for segments they can't see. VOD playlists with ENDLIST are immutable too and can be cached long.", he: "התוכן של URL של segment אף פעם לא משתנה - הוא immutable, אז בטוח לשמור אותו לנצח וזה נותן hit ratio של כמעט 100%. Playlist של live נכתב מחדש בכל target duration כשמופיעים segments חדשים; לשמור אותו ב-cache יותר מבערך חצי משך segment גורם לצופים ליפול אחורה מה-live edge או להיתקע בהמתנה ל-segments שהם לא רואים. Playlists של VOD עם ENDLIST גם הם immutable ואפשר לשמור אותם הרבה זמן." }
    }
  ],
  quiz: [
    {
      q: { en: "Which HLS tag tells the player the playlist is complete and will not grow (VOD)?", he: "איזו תגית HLS אומרת לנגן שה-playlist שלם ולא יגדל (VOD)?" },
      options: [
        { en: "#EXT-X-TARGETDURATION", he: "#EXT-X-TARGETDURATION" },
        { en: "#EXT-X-ENDLIST", he: "#EXT-X-ENDLIST" },
        { en: "#EXT-X-MEDIA-SEQUENCE", he: "#EXT-X-MEDIA-SEQUENCE" },
        { en: "#EXT-X-MAP", he: "#EXT-X-MAP" }
      ],
      answer: 1,
      explain: { en: "ENDLIST marks the end. TARGETDURATION is the max segment length, MEDIA-SEQUENCE the first segment's number, MAP the init segment.", he: "ENDLIST מסמן את הסוף. TARGETDURATION הוא אורך ה-segment המקסימלי, MEDIA-SEQUENCE הוא המספר של ה-segment הראשון, ו-MAP הוא ה-init segment." }
    },
    {
      q: { en: "Who decides which rendition is downloaded next in HLS/DASH ABR?", he: "מי מחליט איזה rendition יורד הבא ב-ABR של HLS או DASH?" },
      options: [
        { en: "The origin server, based on the client's IP", he: "שרת ה-origin, לפי ה-IP של הלקוח" },
        { en: "The player, based on measured throughput and buffer level", he: "הנגן, לפי ה-throughput שהוא מדד ורמת ה-buffer" },
        { en: "The CDN, based on cache hit ratio", he: "ה-CDN, לפי ה-hit ratio" },
        { en: "The encoder, once per video", he: "ה-encoder, פעם אחת לכל וידאו" }
      ],
      answer: 1,
      explain: { en: "HTTP adaptive streaming is client-driven: servers just serve files; the player chooses a rendition per segment.", he: "HTTP adaptive streaming מונע מהלקוח: השרתים רק מגישים קבצים; הנגן בוחר rendition לכל segment." }
    },
    {
      q: { en: "Segment hit ratio on the CDN fell from 98% to 40% after a player release. Most likely cause?", he: "ה-hit ratio של segments ב-CDN ירד מ-98% ל-40% אחרי גרסה חדשה של הנגן. מה הסיבה הסבירה?" },
      options: [
        { en: "Viewers watch more different videos now", he: "צופים רואים עכשיו יותר סרטונים שונים" },
        { en: "The player now appends a per-session query parameter that is part of the cache key", he: "הנגן מוסיף עכשיו פרמטר query לכל session, והוא חלק מה-cache key" },
        { en: "Segments are too long", he: "ה-segments ארוכים מדי" },
        { en: "TLS 1.3 disables caching", he: "TLS 1.3 מבטל caching" }
      ],
      answer: 1,
      explain: { en: "A per-session or per-user query string makes every request a unique cache key. Strip or ignore it in the CDN cache policy.", he: "Query string לכל session או משתמש הופך כל בקשה ל-cache key ייחודי. מוציאים אותו או מתעלמים ממנו ב-cache policy של ה-CDN." }
    }
  ],
  related: ["media-video-basics", "media-live-sync", "cdn-production", "net-http-caching", "media-playback-tracking", "pr-http-versions"]
});

INFRA.lessons.push({
  id: "media-live-sync",
  track: "media",
  order: 4,
  icon: "📻",
  level: 3,
  minutes: 16,
  title: { en: "Live Streaming in Sync: Everyone at the Same Moment (Radio, HLS Live, LL-HLS, WebRTC)", he: "שידור חי מסונכרן: כולם באותו רגע (רדיו, HLS live, LL-HLS, WebRTC)" },
  tldr: {
    en: "In live streaming there is one timeline, produced once, and a moving 'live edge'. Someone who tunes in at 10:01 hears exactly what someone who tuned in at 10:00 hears at that moment, because new joiners start at the live edge, not at the beginning, and every player aims for the same distance behind it. VOD is the opposite: each viewer has their own position. Latency is a choice: classic HLS 20-30 s, LL-HLS 2-5 s, WebRTC under 0.5 s.",
    he: "ב-live streaming יש ציר זמן אחד, שמיוצר פעם אחת, ו-live edge שזז קדימה. מי שמתחבר ב-10:01 שומע בדיוק מה שמי שהתחבר ב-10:00 שומע באותו רגע, כי מי שמצטרף מתחיל ב-live edge ולא מההתחלה, וכל נגן מכוון לאותו מרחק מאחוריו. ב-VOD זה הפוך: לכל צופה יש מיקום משלו. ה-latency הוא בחירה: HLS קלאסי 20-30 שניות, LL-HLS בין 2 ל-5 שניות, WebRTC פחות מחצי שנייה."
  },
  intro: {
    en: `<p>Dana opens the stream of a radio station at 10:00. A minute later she tells her friend Yossi about it, and he opens the same page at 10:01. Should he hear the beginning of the show, or the song she's hearing now?</p>
<p>With a recorded podcast the answer is the beginning. With live radio he has to hear the same second she does. But both of them receive audio over HTTP, often from the same CDN, and often as the same kind of files you saw in video on demand. So where does the difference come from?</p>
<p>In this lesson we'll follow Dana and Yossi through internet radio and live HLS. You'll see how viewers who joined at different times stay together, what adds up to a delay of 25 seconds, and which technology to choose when 25 seconds is too much.</p>`,
    he: `<p>דנה פותחת את ה-stream של תחנת רדיו ב-10:00. דקה אחר כך היא מספרת על זה לחבר שלה יוסי, והוא פותח את אותו דף ב-10:01. מה הוא אמור לשמוע: את תחילת התוכנית, או את השיר שהיא שומעת עכשיו?</p>`
  },
  analogy: {
    en: "A radio station is a conveyor belt that never stops. You can't ask it to start from the beginning: when you walk up at 10:01, you grab whatever is passing in front of you right now - the same box the person who's been standing there since 10:00 is grabbing. VOD is a shelf of boxes: everyone picks up box 1 and moves at their own pace. Live streaming systems are machines that build that conveyor belt out of HTTP files.",
    he: "תחנת רדיו היא מסוע שאף פעם לא עוצר. אי אפשר לבקש ממנו להתחיל מההתחלה: כשאתה מגיע ב-10:01, אתה לוקח מה שעובר מולך עכשיו - אותה קופסה שמי שעומד שם מ-10:00 לוקח. VOD זה מדף של קופסאות: כל אחד מרים את קופסה 1 וממשיך בקצב שלו. מערכות live streaming הן מכונות שבונות את המסוע הזה מקבצי HTTP."
  },
  sections: [
    {
      h: { en: "One shared timeline, or one position per viewer", he: "ציר זמן אחד משותף, או מיקום לכל צופה" },
      body: {
        en: `<p>Dana joined at <strong>10:00:00</strong> and Yossi at <strong>10:01:00</strong>. At 10:01:05 both hear the same second of the same song, give or take a second or two of buffer. Yossi does <em>not</em> hear what Dana heard at 10:00:00. That moment is gone. The table puts this next to video on demand; the row about where a new viewer starts is the important one:</p>
<table>
<tr><th></th><th>VOD (on demand)</th><th>Live</th></tr>
<tr><td>Timeline</td><td>Fixed file, known length</td><td>Growing; produced in real time by one source</td></tr>
<tr><td>Where a new viewer starts</td><td>At 0 (or their saved position)</td><td>At the <strong>live edge</strong> minus a small safety delay</td></tr>
<tr><td>Position</td><td>Per viewer, independent</td><td>Shared: everyone at about the same wall-clock moment</td></tr>
<tr><td>Server state</td><td>None; files</td><td>A <strong>sliding window</strong> of the most recent media</td></tr>
<tr><td>Pause</td><td>Resume where you left off</td><td>You fall behind the edge, then catch up or jump</td></tr>
</table>
<p>The reason is on the producing side. The <strong>source</strong> (a studio encoder, a camera, or a program like OBS) produces <strong>one</strong> stream. The server doesn't make a copy for each listener. It keeps only the last N seconds, called the window, and gives each newcomer the newest part. So the place where a listener is playing, the playhead, is <code>now - latency</code>. If all the players aim for the same latency, they're all at the same point.</p>
<p>The newest media that the server has is the <strong>live edge</strong>. A player never sits exactly on it. It keeps a distance, the <strong>hold-back</strong>, from a few seconds to a few segments, so that one late segment doesn't stop the playback. The total latency is encoding, packaging, delivery and this hold-back.</p>
<blockquote>💡 Real world: "why do my neighbours cheer for the goal 20 seconds before me?" They watch broadcast TV, about 5-8 s behind reality, and you watch classic HLS, about 25 s behind. It's the same timeline at a different distance from the edge.</blockquote>
<p>How does a server give everybody the newest part? The simplest one that does it is a radio server.</p>`,
        he: `<p>דנה הצטרפה ב-<strong>10:00:00</strong> ויוסי ב-<strong>10:01:00</strong>. ב-10:01:05 שניהם שומעים את אותה שנייה של אותו שיר, פחות או יותר שנייה או שתיים של buffer. יוסי <em>לא</em> שומע את מה שדנה שמעה ב-10:00:00. הרגע הזה עבר. הטבלה שמה את זה ליד וידאו לפי דרישה, והשורה החשובה היא זו שאומרת איפה צופה חדש מתחיל:</p>
<table>
<tr><th></th><th>VOD (לפי דרישה)</th><th>Live</th></tr>
<tr><td>ציר זמן</td><td>קובץ קבוע באורך ידוע</td><td>גדל; מיוצר בזמן אמת ממקור אחד</td></tr>
<tr><td>איפה צופה חדש מתחיל</td><td>ב-0 (או במיקום ששמר)</td><td>ב-<strong>live edge</strong> פחות השהיית ביטחון קטנה</td></tr>
<tr><td>מיקום</td><td>לכל צופה, בלתי תלוי</td><td>משותף: כולם בערך באותו רגע של שעון הקיר</td></tr>
<tr><td>State בשרת</td><td>אין; קבצים</td><td><strong>חלון נע</strong> של המדיה האחרונה</td></tr>
<tr><td>Pause</td><td>ממשיכים מאיפה שעצרת</td><td>נופלים אחורה מה-edge, ואז משלימים או קופצים</td></tr>
</table>
<p>הסיבה נמצאת בצד שמייצר. ה<strong>מקור</strong> (encoder באולפן, מצלמה, או תוכנה כמו OBS) מייצר stream <strong>אחד</strong>. השרת לא עושה עותק לכל מאזין. הוא שומר רק את N השניות האחרונות, שנקראות החלון, ונותן לכל מי שמצטרף את החלק החדש ביותר. לכן המקום שבו מאזין מנגן, ה-playhead, הוא <code>now - latency</code>. אם כל הנגנים מכוונים לאותו latency, כולם נמצאים באותה נקודה.</p>
<p>המדיה החדשה ביותר שיש לשרת היא ה-<strong>live edge</strong>. נגן אף פעם לא יושב בדיוק עליה. הוא שומר מרחק, שנקרא <strong>hold-back</strong>, מכמה שניות ועד כמה segments, כדי ש-segment אחד שמאחר לא יעצור את הניגון. ה-latency הכולל הוא encoding, packaging, מסירה וה-hold-back הזה.</p>
<blockquote>💡 מהשטח: "למה השכנים צועקים גול 20 שניות לפניי?" הם רואים שידור טלוויזיה, בין 5 ל-8 שניות אחרי המציאות, ואתה רואה HLS קלאסי, בערך 25 שניות אחריה. זה אותו ציר זמן במרחק שונה מה-edge.</blockquote>
<p>איך שרת נותן לכולם את החלק החדש ביותר? הפשוט ביותר שעושה את זה הוא שרת רדיו.</p>`
      }
    },
    {
      h: { en: "Internet radio: Icecast and the shared buffer", he: "רדיו באינטרנט: Icecast וה-buffer המשותף" },
      body: {
        en: `<p><strong>Icecast</strong>, like the older SHOUTcast, is an HTTP server with one special trick: a response that never ends. It works in three steps:</p>
<ol>
<li>A <strong>source client</strong> (Liquidsoap, BUTT, ffmpeg) connects to a <strong>mount point</strong>, for example <code>/live</code>, and pushes encoded audio (MP3, AAC, or Opus in Ogg) continuously over HTTP.</li>
<li>Icecast keeps the most recent bytes in a ring buffer. Its size is <code>queue-size</code>.</li>
<li>A listener sends <code>GET /live</code>. Icecast sends a small <strong>burst</strong> from the buffer (<code>burst-size</code>), so that playback starts at once, and then every new byte as it arrives.</li>
</ol>
<p>Here are these two sizes in the configuration, and after them a source that pushes a file as if it were live (<code>-re</code> reads it at the speed of playback):</p>
<pre>&lt;limits&gt;
  &lt;clients&gt;5000&lt;/clients&gt;
  &lt;sources&gt;2&lt;/sources&gt;
  &lt;queue-size&gt;524288&lt;/queue-size&gt;   &lt;!-- 512 KB ring buffer per mount --&gt;
  &lt;burst-size&gt;65535&lt;/burst-size&gt;    &lt;!-- ~4 s of 128 kbps audio on connect --&gt;
&lt;/limits&gt;

$ ffmpeg -re -i playlist.mp3 -c:a libmp3lame -b:a 128k -content_type audio/mpeg \\
    -f mp3 icecast://source:hackme@radio.local:8000/live</pre>
<p>Why does everyone hear the same thing? The buffer has a <strong>single write position</strong>, and every listener reads just behind it. Yossi gets the burst at 10:01, the last ~4 s, and then the same bytes that Dana gets. They differ only by the burst and by the buffer of each player, a few seconds at most.</p>
<p>How far does one server go? 128 kbps is 16 KB/s per listener, so 5,000 listeners take 640 Mbps out of one machine. Beyond that you add relays (Icecast supports master and relay), or put the stream behind a CDN that supports long HTTP responses. Or you move to audio over HLS, which CDNs cache naturally.</p>
<blockquote>⚠️ Production tip: a listener whose connection is slower than the bitrate falls further and further behind, until they drop off the end of <code>queue-size</code> and Icecast disconnects them. That's intentional. A live stream can't wait for one slow listener.</blockquote>
<p>A response that never ends is hard to cache. How do you get the same behavior from ordinary files?</p>`,
        he: `<p><strong>Icecast</strong>, כמו SHOUTcast הוותיק, הוא שרת HTTP עם טריק מיוחד אחד: תשובה שאף פעם לא נגמרת. זה עובד בשלושה שלבים:</p>
<ol>
<li><strong>Source client</strong> (Liquidsoap, BUTT, ffmpeg) מתחבר ל-<strong>mount point</strong>, למשל <code>/live</code>, ודוחף אודיו מקודד (MP3, AAC, או Opus בתוך Ogg) ברציפות על HTTP.</li>
<li>השרת שומר את ה-bytes האחרונים ב-ring buffer. הגודל שלו הוא <code>queue-size</code>.</li>
<li>מאזין שולח <code>GET /live</code>. השרת שולח <strong>burst</strong> קטן מה-buffer (<code>burst-size</code>), כדי שהניגון יתחיל מיד, ואז כל byte חדש כשהוא מגיע.</li>
</ol>
<p>הנה שני הגדלים האלה בקונפיגורציה, ואחריהם מקור שדוחף קובץ כאילו הוא שידור חי (<code>-re</code> קורא אותו במהירות הניגון):</p>
<pre>&lt;limits&gt;
  &lt;clients&gt;5000&lt;/clients&gt;
  &lt;sources&gt;2&lt;/sources&gt;
  &lt;queue-size&gt;524288&lt;/queue-size&gt;   &lt;!-- 512 KB ring buffer per mount --&gt;
  &lt;burst-size&gt;65535&lt;/burst-size&gt;    &lt;!-- ~4 s of 128 kbps audio on connect --&gt;
&lt;/limits&gt;

$ ffmpeg -re -i playlist.mp3 -c:a libmp3lame -b:a 128k -content_type audio/mpeg \\
    -f mp3 icecast://source:hackme@radio.local:8000/live</pre>
<p>למה כולם שומעים אותו דבר? ב-buffer יש <strong>מקום כתיבה אחד</strong>, וכל מאזין קורא קצת מאחוריו. יוסי מקבל ב-10:01 את ה-burst, בערך 4 השניות האחרונות, ואז את אותם bytes שדנה מקבלת. ההבדל ביניהם הוא רק ה-burst וה-buffer של כל נגן, כמה שניות לכל היותר.</p>
<p>כמה רחוק שרת אחד מגיע? 128 kbps הם 16 KB בשנייה לכל מאזין, ולכן 5,000 מאזינים מוציאים 640 Mbps ממכונה אחת. מעבר לזה מוסיפים relays (יש ב-Icecast תמיכה ב-master וב-relay), או שמים את ה-stream מאחורי CDN שתומך בתשובות HTTP ארוכות. אפשרות אחרת היא לעבור לאודיו על HLS, ש-CDNs שומרים ב-cache באופן טבעי.</p>
<blockquote>⚠️ טיפ לפרודקשן: מאזין שה-connection שלו איטי מה-bitrate נופל עוד ועוד אחורה, עד שהוא יוצא מהקצה של <code>queue-size</code> והשרת מנתק אותו. זה בכוונה. שידור חי לא יכול לחכות למאזין איטי אחד.</blockquote>
<p>תשובה שאף פעם לא נגמרת קשה לשמור ב-cache. איך מקבלים את אותה התנהגות מקבצים רגילים?</p>`
      }
    },
    {
      h: { en: "Live HLS: a playlist that keeps moving", he: "HLS live: playlist שכל הזמן זז" },
      body: {
        en: `<p>Live HLS uses the same files as VOD, with three differences. The media playlist has <strong>no ENDLIST</strong>, it's <strong>written again for every segment</strong>, and old segments <strong>slide out</strong> of it. The program that writes it is a packager (ffmpeg, AWS Elemental MediaPackage, Wowza, nginx-rtmp), which receives the source over RTMP, SRT or WHIP. Look at the sequence number at the top and at the last segment:</p>
<pre>#EXTM3U
#EXT-X-VERSION:6
#EXT-X-TARGETDURATION:6
#EXT-X-MEDIA-SEQUENCE:18231
#EXT-X-MAP:URI="init.mp4"
#EXT-X-PROGRAM-DATE-TIME:2026-12-10T10:01:00.000Z
#EXTINF:6.000,
seg18231.m4s
#EXTINF:6.000,
seg18232.m4s
#EXTINF:6.000,
seg18233.m4s
#EXTINF:6.000,
seg18234.m4s
#EXTINF:6.000,
seg18235.m4s        &lt;- live edge (newest, ends 10:01:30)</pre>
<p>Six seconds later <code>seg18236</code> is added, <code>seg18231</code> drops out, and <code>MEDIA-SEQUENCE</code> becomes 18232. The player loads the playlist again about once per target duration.</p>
<p><strong>Where does Yossi start?</strong> Not at the first segment in the list, but <strong>3 target durations from its end</strong>. That's what the HLS spec recommends, and in hls.js it's <code>liveSyncDurationCount: 3</code>. He and Dana both play at "edge minus 18 s", and this is why they're in sync.</p>
<p><strong>Where do the 25 seconds come from?</strong> With 6 s segments: encoding ~1 s, waiting for a full segment 6 s, the playlist and the CDN 1-2 s, and a hold-back of 18 s. Together that's <strong>~25 s</strong> behind real life. Segments of 2 s bring it to ~8-10 s, for more requests and less compression.</p>
<p>The tag <strong>EXT-X-PROGRAM-DATE-TIME</strong> connects media time to the clock on the wall, in UTC. With it a player can say "I'm showing 10:01:07, it's now 10:01:32, so my latency is 25 s", and compare with its target. Ads, captions, sports data and "watch together" features are aligned to the picture the same way.</p>
<p><strong>Staying together</strong> takes work, because players drift: a stall adds a second, and a slow device decodes more slowly. There are two corrections. The gentle one is to play at 1.05-1.1x until the player is back at its target, which most people don't hear. The other is to jump to <code>hls.liveSyncPosition</code>, when the latency passes a maximum. Both are in this hls.js configuration:</p>
<pre>const hls = new Hls({
  liveSyncDuration: 12,          // target: 12 s behind the live edge
  liveMaxLatencyDuration: 30,    // more than 30 s behind? jump to liveSyncPosition
  maxLiveSyncPlaybackRate: 1.1   // otherwise speed up to 1.1x to catch up
});
setInterval(() =&gt; console.log('latency', hls.latency.toFixed(1), 'target', hls.targetLatency), 5000);</pre>
<p>hls.js advises a target of at least about 3 segments, so 12 s here suits 4 s segments; with 6 s segments use 18. In dash.js the same feature is called live catch-up. The last line prints the latency every 5 seconds, so you can watch it return to the target.</p>
<blockquote>⚠️ Production tip: a live playlist must almost never be cached. Set <code>Cache-Control: max-age=1</code> (at most half a target duration) on the <code>.m3u8</code>, and a year on segments. A CDN rule that keeps playlists for 60 s puts every viewer 60 s behind, and they stall when the window slides.</blockquote>
<p>For a concert, 25 seconds is fine. For an auction it isn't. Where can we save time?</p>`,
        he: `<p>ב-HLS live משתמשים באותם קבצים כמו ב-VOD, עם שלושה הבדלים. ב-media playlist <strong>אין ENDLIST</strong>, הוא <strong>נכתב מחדש בכל segment</strong>, ו-segments ישנים <strong>יוצאים</strong> ממנו. התוכנה שכותבת אותו היא packager (למשל ffmpeg, AWS Elemental MediaPackage, Wowza או nginx-rtmp), שמקבל את המקור ב-RTMP, ב-SRT או ב-WHIP. הסתכל על המספר הסידורי למעלה ועל ה-segment האחרון:</p>
<pre>#EXTM3U
#EXT-X-VERSION:6
#EXT-X-TARGETDURATION:6
#EXT-X-MEDIA-SEQUENCE:18231
#EXT-X-MAP:URI="init.mp4"
#EXT-X-PROGRAM-DATE-TIME:2026-12-10T10:01:00.000Z
#EXTINF:6.000,
seg18231.m4s
#EXTINF:6.000,
seg18232.m4s
#EXTINF:6.000,
seg18233.m4s
#EXTINF:6.000,
seg18234.m4s
#EXTINF:6.000,
seg18235.m4s        &lt;- live edge (newest, ends 10:01:30)</pre>
<p>שש שניות אחר כך נוסף <code>seg18236</code>, הקובץ <code>seg18231</code> יוצא, ו-<code>MEDIA-SEQUENCE</code> הופך ל-18232. הנגן טוען את ה-playlist מחדש בערך פעם ב-target duration.</p>
<p><strong>איפה יוסי מתחיל?</strong> לא ב-segment הראשון ברשימה, אלא <strong>3 target durations לפני הסוף שלה</strong>. זו ההמלצה של ה-spec של HLS, וב-hls.js זה <code>liveSyncDurationCount: 3</code>. הוא ודנה מנגנים שניהם ב-edge פחות 18 שניות, ולכן הם מסונכרנים.</p>
<p><strong>מאיפה מגיעות 25 השניות?</strong> עם segments של 6 שניות: encoding בערך שנייה, המתנה ל-segment מלא 6 שניות, ה-playlist וה-CDN עוד שנייה או שתיים, ו-hold-back של 18 שניות. ביחד זה <strong>בערך 25 שניות</strong> אחרי המציאות. segments של 2 שניות מורידים את זה לסביבות 8 עד 10 שניות, במחיר של יותר בקשות ופחות דחיסה.</p>
<p>התגית <strong>EXT-X-PROGRAM-DATE-TIME</strong> מחברת את זמן המדיה לשעון הקיר, ב-UTC. איתה נגן יכול לומר "אני מציג את 10:01:07, עכשיו 10:01:32, ולכן ה-latency שלי הוא 25 שניות", ולהשוות ליעד. באותה דרך מיישרים לתמונה פרסומות, כתוביות, נתוני ספורט ופיצ'רים של צפייה משותפת.</p>
<p><strong>להישאר ביחד</strong> דורש עבודה, כי נגנים סוחפים: תקיעה מוסיפה שנייה, ומכשיר איטי מפענח לאט יותר. יש שני תיקונים. העדין הוא לנגן במהירות שבין 1.05x ל-1.1x עד שהנגן חוזר ליעד, ורוב האנשים לא שומעים את זה. השני הוא לקפוץ אל <code>hls.liveSyncPosition</code>, כשה-latency עובר מקסימום. שניהם נמצאים בקונפיגורציה הזאת של hls.js:</p>
<pre>const hls = new Hls({
  liveSyncDuration: 12,          // target: 12 s behind the live edge
  liveMaxLatencyDuration: 30,    // more than 30 s behind? jump to liveSyncPosition
  maxLiveSyncPlaybackRate: 1.1   // otherwise speed up to 1.1x to catch up
});
setInterval(() =&gt; console.log('latency', hls.latency.toFixed(1), 'target', hls.targetLatency), 5000);</pre>
<p>ב-hls.js ממליצים על יעד של לפחות 3 segments בערך, ולכן 12 שניות כאן מתאימות ל-segments של 4 שניות; עם segments של 6 שניות השתמש ב-18. ב-dash.js אותו פיצ'ר נקרא live catch-up. השורה האחרונה מדפיסה את ה-latency כל 5 שניות, וכך אפשר לראות אותו חוזר ליעד.</p>
<blockquote>⚠️ טיפ לפרודקשן: את ה-playlist של live כמעט אסור לשמור ב-cache. הגדר <code>Cache-Control: max-age=1</code> (לכל היותר חצי target duration) על ה-<code>.m3u8</code>, ושנה שלמה על segments. חוק ב-CDN ששומר playlists ל-60 שניות שם כל צופה 60 שניות מאחור, והוא נתקע כשהחלון זז.</blockquote>
<p>להופעה, 25 שניות זה בסדר. למכירה פומבית לא. איפה אפשר לחסוך זמן?</p>`
      }
    },
    {
      h: { en: "Lower latency: LL-HLS, CMAF chunks and WebRTC", he: "Latency נמוך יותר: LL-HLS, chunks של CMAF ו-WebRTC" },
      body: {
        en: `<p>Most of the delay comes from waiting for whole segments. The low-latency versions publish the media <strong>while the segment is still being made</strong>. There are three ways.</p>
<p><strong>LL-HLS</strong>, part of Apple's HLS spec, splits a segment into <strong>partial segments</strong> (<code>#EXT-X-PART</code>) of ~0.2-1 s. The player asks for a playlist that doesn't exist yet, with <code>?_HLS_msn=18236&amp;_HLS_part=2</code>, and the server <strong>holds the request</strong> until that part is ready. This is called blocking playlist reload. <code>#EXT-X-PRELOAD-HINT</code> lets the player request the next part in advance, and <code>#EXT-X-SERVER-CONTROL:CAN-BLOCK-RELOAD=YES,PART-HOLD-BACK=1.0</code> sets a hold-back of ~3 parts. The result is <strong>2-5 s</strong>, and a CDN that supports blocking requests can still cache it.</p>
<p><strong>LL-DASH</strong> gets a similar 2-5 s in another way. The encoder emits <strong>CMAF chunks</strong> of a few frames each, and the origin and the CDN pass them on immediately, with HTTP chunked transfer. The player decodes the beginning of a segment before its end exists. In the MPD, <code>ServiceDescription</code> sets the target latency, and <code>UTCTiming</code> syncs the player's clock.</p>
<p><strong>WebRTC</strong> has no segments at all. It sends RTP over UDP (encrypted, as SRTP), with a jitter buffer of 50-200 ms and built-in congestion control, and gets <strong>under 500 ms</strong> from camera to screen. <strong>WHIP</strong> (RFC 9725) is the standard for sending a stream in: one HTTP POST with an SDP offer, which describes the media, returns <code>201 Created</code> with the answer. <strong>WHEP</strong> does the same for watching. The price is that an HTTP CDN can't cache it. You need a fleet of media servers, called SFUs, that hold a connection for each viewer.</p>
<p>Compare the second and third columns, because you always trade one for the other:</p>
<table>
<tr><th>Technology</th><th>Typical latency</th><th>Scale model</th><th>Use it for</th></tr>
<tr><td>Classic HLS / DASH (6 s segments)</td><td>20-30 s</td><td>Any CDN, millions</td><td>Linear TV, big events where sync between viewers matters less</td></tr>
<tr><td>Tuned HLS (2 s segments)</td><td>6-10 s</td><td>Any CDN</td><td>Sports at broadcast-like delay</td></tr>
<tr><td>LL-HLS / LL-DASH (CMAF)</td><td>2-5 s</td><td>CDNs with LL support</td><td>Live sports, betting, live shopping</td></tr>
<tr><td>Icecast radio</td><td>2-10 s</td><td>Relays / long HTTP</td><td>Audio streams</td></tr>
<tr><td>WebRTC (WHIP/WHEP)</td><td>&lt; 0.5 s</td><td>SFU fleet, costly per viewer</td><td>Auctions, live quizzes, calls, watch-together with chat</td></tr>
</table>
<blockquote>💡 Real world: choose the latency the product needs, not the lowest possible. In a live quiz where people answer within 10 s, everyone must be within ~1-2 s of each other, so LL-HLS with tight playback-rate sync, or WebRTC. A concert with a delay of 25 s is fine, and it's about 10x cheaper to run.</blockquote>
<p>So far nobody could go back. What if Yossi wants to rewind and hear the beginning after all?</p>`,
        he: `<p>רוב העיכוב מגיע מהמתנה ל-segments שלמים. גרסאות ה-low-latency מפרסמות את המדיה <strong>בזמן שה-segment עוד נוצר</strong>. יש שלוש דרכים.</p>
<p><strong>LL-HLS</strong>, חלק מה-spec של HLS של Apple, מחלק segment ל-<strong>partial segments</strong> (<code>#EXT-X-PART</code>) של 0.2 עד 1 שניות בערך. הנגן מבקש playlist שעוד לא קיים, עם <code>?_HLS_msn=18236&amp;_HLS_part=2</code>, והשרת <strong>מחזיק את הבקשה</strong> עד שהחלק הזה מוכן. זה נקרא blocking playlist reload. התגית <code>#EXT-X-PRELOAD-HINT</code> מאפשרת לנגן לבקש את החלק הבא מראש, והשורה <code>#EXT-X-SERVER-CONTROL:CAN-BLOCK-RELOAD=YES,PART-HOLD-BACK=1.0</code> קובעת hold-back של 3 parts בערך. התוצאה היא <strong>בין 2 ל-5 שניות</strong>, ו-CDN שתומך בבקשות חוסמות עדיין יכול לשמור את זה ב-cache.</p>
<p><strong>LL-DASH</strong> מגיע ל-2 עד 5 שניות דומות בדרך אחרת. ה-encoder מוציא <strong>chunks של CMAF</strong>, כמה פריימים כל אחד, וה-origin וה-CDN מעבירים אותם הלאה מיד, עם HTTP chunked transfer. הנגן מפענח את תחילת ה-segment לפני שהסוף שלו קיים. ב-MPD, השדה <code>ServiceDescription</code> קובע את ה-target latency, ו-<code>UTCTiming</code> מסנכרן את השעון של הנגן.</p>
<p>ב-<strong>WebRTC</strong> אין segments בכלל. הוא שולח RTP על UDP (מוצפן, כ-SRTP), עם jitter buffer של 50 עד 200 ms ועם congestion control מובנה, ומגיע ל-<strong>פחות מ-500 ms</strong> מהמצלמה למסך. <strong>WHIP</strong> (RFC 9725) הוא התקן לשליחת stream פנימה: בקשת HTTP POST אחת עם SDP offer, שמתאר את המדיה, מחזירה <code>201 Created</code> עם ה-answer. <strong>WHEP</strong> עושה אותו דבר לצפייה. המחיר הוא ש-CDN של HTTP לא יכול לשמור את זה ב-cache. צריך צי של שרתי מדיה, שנקראים SFUs, שמחזיקים connection לכל צופה.</p>
<p>השווה בין העמודה השנייה לשלישית, כי תמיד מחליפים אחת בשנייה:</p>
<table>
<tr><th>טכנולוגיה</th><th>Latency טיפוסי</th><th>מודל scale</th><th>מתי להשתמש</th></tr>
<tr><td>HLS או DASH קלאסי (segments של 6 שניות)</td><td>20-30 שניות</td><td>כל CDN, מיליונים</td><td>טלוויזיה ליניארית, אירועים גדולים שבהם סנכרון בין צופים פחות קריטי</td></tr>
<tr><td>HLS מכוונן (segments של 2 שניות)</td><td>6-10 שניות</td><td>כל CDN</td><td>ספורט בהשהיה דומה לשידור</td></tr>
<tr><td>LL-HLS או LL-DASH עם CMAF</td><td>2-5 שניות</td><td>CDNs עם תמיכה ב-LL</td><td>ספורט חי, הימורים, live shopping</td></tr>
<tr><td>רדיו ב-Icecast</td><td>2-10 שניות</td><td>Relays או HTTP ארוך</td><td>שידורי אודיו</td></tr>
<tr><td>WebRTC עם WHIP ו-WHEP</td><td>פחות מחצי שנייה</td><td>צי SFUs, יקר לכל צופה</td><td>מכירות פומביות, חידונים חיים, שיחות, צפייה משותפת עם צ'אט</td></tr>
</table>
<blockquote>💡 מהשטח: בחר את ה-latency שהמוצר צריך, לא את הנמוך ביותר האפשרי. בחידון חי שבו עונים תוך 10 שניות, כולם חייבים להיות בטווח של שנייה או שתיים זה מזה, ולכן LL-HLS עם סנכרון הדוק דרך playback rate, או WebRTC. הופעה עם עיכוב של 25 שניות זה בסדר גמור, וזה זול בערך פי 10 להריץ.</blockquote>
<p>עד עכשיו אף אחד לא יכול היה לחזור אחורה. ומה אם יוסי רוצה בכל זאת לחזור ולשמוע את ההתחלה?</p>`
      }
    },
    {
      h: { en: "DVR windows and live-to-VOD", he: "חלון DVR והמעבר מ-live ל-VOD" },
      body: {
        en: `<p>Whether he can depends only on how many segments you keep in the playlist, and that's a product decision:</p>
<ul>
<li><strong>A short window</strong>, for example 5 segments or 30 s: purely live. Nobody can rewind, and everyone joins at the edge.</li>
<li><strong>A DVR window</strong>, for example 2 hours of segments: viewers can pause, or rewind up to 2 hours. The moment they do, they leave the shared timeline and have their own position, as in VOD. A "Go live" button seeks back to <code>liveSyncPosition</code>. Such a playlist is long (1,200 entries for 2 h of 6 s segments), so serve it with gzip, and consider delta updates (<code>#EXT-X-SKIP</code> in LL-HLS).</li>
<li><strong>An EVENT playlist</strong> (<code>#EXT-X-PLAYLIST-TYPE:EVENT</code>): segments are only added and never removed, so the whole event can be rewound while it's still live.</li>
<li><strong>Live-to-VOD</strong>: when the broadcast ends, append <code>#EXT-X-ENDLIST</code>, and an EVENT playlist becomes VOD where it is. You can also copy the segments to a VOD asset and encode a better ladder offline. The segments that are already in the CDN keep serving the replay.</li>
</ul>
<p>Before a channel goes live, go over this list:</p>
<ul>
<li>Redundant ingest: a primary and a backup encoder, and two ingest regions.</li>
<li>A keyframe interval equal to the segment length.</li>
<li>Clocks synced with NTP on encoders and packagers, because PROGRAM-DATE-TIME is only as good as the clock.</li>
<li>A short TTL on the playlist, and an origin shield.</li>
<li>An alert on <strong>playlist age</strong>, the time since the last new segment. It's the first sign that an encoder is dead.</li>
</ul>
<blockquote>💡 Real world: try the interactive simulator below. Start a live stream, add listeners at different times, and compare with VOD, where each one starts at 0:00.</blockquote>
<p>So what does Yossi hear at 10:01? The same second as Dana, because both players keep the same distance from the same live edge. What to remember: live is one timeline with a moving edge, latency is mostly segment length times the hold-back, and the playlist gets a short TTL while the segments get a year. Now that people are listening, how do you know how many? See <a href="#/lesson/media-playback-tracking">tracking playback</a>.</p>`,
        he: `<p>אם הוא יכול או לא תלוי רק בכמה segments אתה משאיר ב-playlist, וזו החלטת מוצר:</p>
<ul>
<li><strong>חלון קצר</strong>, למשל 5 segments או 30 שניות: live טהור. אף אחד לא יכול לחזור אחורה, וכולם מצטרפים ב-edge.</li>
<li><strong>חלון DVR</strong>, למשל שעתיים של segments: צופים יכולים לעשות pause, או לחזור עד שעתיים אחורה. ברגע שהם עושים את זה, הם עוזבים את ציר הזמן המשותף ויש להם מיקום משלהם, כמו ב-VOD. כפתור "חזרה לשידור החי" קופץ בחזרה ל-<code>liveSyncPosition</code>. playlist כזה הוא ארוך (1,200 רשומות לשעתיים של segments של 6 שניות), ולכן הגש אותו ב-gzip ושקול עדכוני delta (התגית <code>#EXT-X-SKIP</code> ב-LL-HLS).</li>
<li><strong>EVENT playlist</strong> (<code>#EXT-X-PLAYLIST-TYPE:EVENT</code>): segments רק נוספים ואף פעם לא נמחקים, ולכן אפשר לחזור לכל נקודה באירוע בזמן שהוא עוד חי.</li>
<li><strong>Live-to-VOD</strong>: כשהשידור נגמר מוסיפים <code>#EXT-X-ENDLIST</code>, ו-EVENT playlist הופך ל-VOD במקום. אפשר גם להעתיק את ה-segments לנכס VOD ולקודד offline סולם טוב יותר. ה-segments שכבר נמצאים ב-CDN ממשיכים להגיש את השידור החוזר.</li>
</ul>
<p>לפני שערוץ עולה לאוויר, עבור על הרשימה הזאת:</p>
<ul>
<li>ingest כפול: encoder ראשי וגיבוי, ושני regions ל-ingest.</li>
<li>אינטרוול keyframe ששווה לאורך ה-segment.</li>
<li>שעונים מסונכרנים ב-NTP על ה-encoders וה-packagers, כי PROGRAM-DATE-TIME טוב רק כמו השעון.</li>
<li>TTL קצר ל-playlist, ו-origin shield.</li>
<li>alert על <strong>הגיל של ה-playlist</strong>, כלומר הזמן מאז ה-segment החדש האחרון. זה הסימן הראשון לכך ש-encoder מת.</li>
</ul>
<blockquote>💡 מהשטח: נסה את הסימולטור האינטראקטיבי למטה. הפעל שידור חי, הוסף מאזינים בזמנים שונים, והשווה ל-VOD, שבו כל אחד מתחיל מ-0:00.</blockquote>
<p>אז מה יוסי שומע ב-10:01? את אותה שנייה כמו דנה, כי שני הנגנים שומרים אותו מרחק מאותו live edge. מה לזכור: live הוא ציר זמן אחד עם edge שזז, ה-latency הוא בעיקר אורך ה-segment כפול ה-hold-back, וה-playlist מקבל TTL קצר בזמן שה-segments מקבלים שנה. עכשיו, כשאנשים מאזינים, איך יודעים כמה הם? על זה השיעור <a href="#/lesson/media-playback-tracking">מעקב אחרי צפייה</a>.</p>`
      }
    }
  ],
  diagram: `source encoder --RTMP/SRT/WHIP--> packager --> origin --> CDN --> players
                                     |
   sliding window:  [18231][18232][18233][18234][18235]  <- live edge (10:01:30)
                                    ^
   Dana  (joined 10:00:00)  plays here: edge - 18 s
   Yossi (joined 10:01:00)  plays here: edge - 18 s   => same moment

VOD:  Dana at 01:00:00 of the file,  Yossi at 00:01:00  => independent`,
  handsOn: [
    { cmd: "ffmpeg -re -f lavfi -i testsrc=size=1280x720:rate=30 -f lavfi -i sine=frequency=440 -c:v libx264 -g 60 -sc_threshold 0 -c:a aac -f hls -hls_time 2 -hls_list_size 5 -hls_flags delete_segments+program_date_time live.m3u8", what: { en: "Run a local live HLS channel with 2 s segments and a 5-segment sliding window; watch live.m3u8 change with 'watch -n1 cat live.m3u8'.", he: "להריץ ערוץ HLS live מקומי עם segments של 2 שניות וחלון נע של 5 segments, ולראות את live.m3u8 משתנה עם הפקודה 'watch -n1 cat live.m3u8'." } },
    { cmd: "python -m http.server 8080", what: { en: "Serve the folder, then open the playlist in two browser tabs a minute apart (hls.js demo page or Safari): both show the same frame.", he: "להגיש את התיקייה, ואז לפתוח את ה-playlist בשני טאבים בהפרש של דקה (דף ה-demo של hls.js או Safari): שניהם מציגים את אותו פריים." } },
    { cmd: "curl -sI https://your-cdn.example/live/720p.m3u8 | grep -iE 'cache-control|age|x-cache'", what: { en: "Check your live playlist's caching: Age should never exceed ~1-2 s.", he: "לבדוק את ה-caching של ה-playlist של השידור החי: ה-Age לא אמור לעבור 1-2 שניות." } },
    { cmd: "curl -s http://radio.local:8000/status-json.xsl", what: { en: "Icecast status: listeners per mount, source bitrate, stream start time.", he: "סטטוס של Icecast: מאזינים לכל mount, ה-bitrate של המקור, ומתי השידור התחיל." } }
  ],
  mnemonic: {
    en: "Live is a conveyor belt, VOD is a shelf. Join live at the edge, not the beginning; same target latency = same moment for everyone.",
    he: "Live זה מסוע, VOD זה מדף. מצטרפים לשידור חי ב-edge, לא בהתחלה; אותו target latency = אותו רגע לכולם."
  },
  pitfalls: [
    { en: "Caching live playlists like VOD playlists: viewers fall behind by the TTL and stall when old segments slide out. Live .m3u8 TTL is ~1 s.", he: "לשמור playlists של live ב-cache כמו של VOD: הצופים נופלים אחורה בגודל ה-TTL ונתקעים כשה-segments הישנים יוצאים מהחלון. ה-TTL של m3u8 של live הוא בערך שנייה." },
    { en: "Keyframe interval longer than the segment length: the packager can't cut on time, segments become uneven and joiners wait for a picture.", he: "אינטרוול keyframe ארוך מאורך ה-segment: ה-packager לא יכול לחתוך בזמן, ה-segments יוצאים לא אחידים, ומצטרפים מחכים לתמונה." },
    { en: "Expecting viewers to stay in sync without drift correction: after an hour of small stalls, two viewers can be 20 s apart. Enable playback-rate catch-up and a max-latency jump.", he: "לצפות שצופים יישארו מסונכרנים בלי תיקון סחיפה: אחרי שעה של תקיעות קטנות, שני צופים יכולים להיות 20 שניות זה מזה. תפעיל catch-up דרך playback rate וקפיצה כשה-latency עובר מקסימום." },
    { en: "Choosing WebRTC for a million-viewer broadcast that doesn't need sub-second latency: you trade cheap CDN caching for an expensive SFU fleet.", he: "לבחור WebRTC לשידור של מיליון צופים שלא צריך latency של פחות משנייה: מחליפים caching זול של CDN בצי SFUs יקר." }
  ],
  interview: [
    {
      q: { en: "Design an online radio where everyone hears the same thing at the same time, for 200k concurrent listeners.", he: "תתכנן רדיו אונליין שבו כולם שומעים את אותו דבר באותו זמן, ל-200 אלף מאזינים בו-זמנית." },
      a: { en: "One source (playout server like Liquidsoap) encodes AAC/Opus at 64-128 kbps and pushes to two redundant packagers, which produce live HLS audio with 2-4 s segments, a short sliding window and PROGRAM-DATE-TIME, from NTP-synced clocks. Origin + shield + CDN: playlist TTL ~1 s, segments a year. 200k x 128 kbps = 25.6 Gbps, all from CDN. Players join at edge minus a fixed hold-back (e.g. 3 segments) and use playback-rate catch-up, so listeners are within ~1-2 s of each other. A small Icecast relay tier can serve legacy players. Monitor playlist age, segment availability per POP, and listener latency reported by the player.", he: "מקור אחד (שרת playout כמו Liquidsoap) מקודד AAC או Opus ב-64-128 kbps ודוחף לשני packagers כפולים, שמייצרים אודיו HLS live עם segments של 2-4 שניות, חלון נע קצר ו-PROGRAM-DATE-TIME, משעונים מסונכרנים ב-NTP. מאחורה origin עם shield ו-CDN: TTL של playlist בערך שנייה, segments לשנה. 200 אלף כפול 128 kbps זה 25.6 Gbps, הכול מה-CDN. נגנים מצטרפים ב-edge פחות hold-back קבוע (למשל 3 segments) ומשתמשים ב-catch-up דרך playback rate, כך שהמאזינים בטווח של 1-2 שניות זה מזה. שכבת relay קטנה של Icecast יכולה לשרת נגנים ישנים. מנטרים את הגיל של ה-playlist, זמינות segments בכל POP, ואת ה-latency שהנגן מדווח." }
    },
    {
      q: { en: "What determines live HLS latency, and how do you cut it from 25 s to 3 s?", he: "מה קובע את ה-latency של HLS live, ואיך מורידים אותו מ-25 שניות ל-3?" },
      a: { en: "Latency = encode + segment duration (waiting for a full segment) + packaging/CDN propagation + player hold-back (by default 3 target durations). With 6 s segments that's ~25 s. Shorten segments to 2 s (~8-10 s), then move to LL-HLS: partial segments of ~0.33-1 s, blocking playlist reload, preload hints and PART-HOLD-BACK of ~3 parts, CMAF fMP4, on a CDN that supports LL-HLS, with players tuned for low-latency mode and playback-rate catch-up. Sub-second needs WebRTC instead.", he: "ה-latency מורכב מ-encoding, משך segment (המתנה ל-segment מלא), packaging והפצה ב-CDN, וה-hold-back של הנגן (כברירת מחדל 3 target durations). עם segments של 6 שניות זה בערך 25 שניות. קודם מקצרים segments ל-2 שניות (8-10 שניות), ואז עוברים ל-LL-HLS: partial segments של 0.33-1 שניות, blocking playlist reload, preload hints ו-PART-HOLD-BACK של בערך 3 parts, עם CMAF fMP4, על CDN שתומך ב-LL-HLS, ונגנים במצב low-latency עם catch-up דרך playback rate. מתחת לשנייה צריך WebRTC במקום." }
    }
  ],
  quiz: [
    {
      q: { en: "Dana joins a live radio stream at 10:00, Yossi at 10:01. What does Yossi hear at 10:01:05?", he: "דנה מצטרפת לרדיו חי ב-10:00, ויוסי ב-10:01. מה יוסי שומע ב-10:01:05?" },
      options: [
        { en: "What Dana heard at 10:00:05 - every listener starts from the beginning", he: "את מה שדנה שמעה ב-10:00:05 - כל מאזין מתחיל מההתחלה" },
        { en: "The same moment Dana hears at 10:01:05, within a second or two", he: "את אותו רגע שדנה שומעת ב-10:01:05, בטווח של שנייה-שתיים" },
        { en: "Silence until the next song starts", he: "שקט עד שהשיר הבא מתחיל" },
        { en: "A random point in the sliding window", he: "נקודה אקראית בחלון הנע" }
      ],
      answer: 1,
      explain: { en: "Live has one shared timeline; joiners start at the live edge minus the same hold-back, so they're at the same wall-clock moment.", he: "ב-live יש ציר זמן משותף אחד; מצטרפים מתחילים ב-live edge פחות אותו hold-back, אז הם באותו רגע של שעון הקיר." }
    },
    {
      q: { en: "What makes an HLS media playlist 'live' rather than VOD?", he: "מה הופך media playlist של HLS ל-live ולא ל-VOD?" },
      options: [
        { en: "It uses .ts segments instead of .m4s", he: "הוא משתמש ב-segments של ts במקום m4s" },
        { en: "It has no #EXT-X-ENDLIST and is rewritten as new segments are added (sliding MEDIA-SEQUENCE)", he: "אין בו ENDLIST, והוא נכתב מחדש כשנוספים segments (עם MEDIA-SEQUENCE שזז)" },
        { en: "It is served over WebSockets", he: "הוא מוגש דרך WebSockets" },
        { en: "It contains only one rendition", he: "יש בו רק rendition אחד" }
      ],
      answer: 1,
      explain: { en: "A live playlist grows and slides; the player keeps reloading it. ENDLIST marks a finished (VOD) playlist.", he: "playlist של live גדל וזז; הנגן ממשיך לטעון אותו מחדש. התגית ENDLIST מסמנת playlist גמור (VOD)." }
    },
    {
      q: { en: "Your product is a live auction where bids must react to what everyone sees within half a second. Which delivery?", he: "המוצר שלך הוא מכירה פומבית חיה שבה הצעות צריכות להגיב למה שכולם רואים תוך חצי שנייה. איזו שיטת מסירה?" },
      options: [
        { en: "Classic HLS with 6 s segments", he: "HLS קלאסי עם segments של 6 שניות" },
        { en: "LL-HLS with 1 s parts", he: "LL-HLS עם parts של שנייה" },
        { en: "WebRTC (WHIP ingest, WHEP or SFU playback)", he: "WebRTC (ingest ב-WHIP, וצפייה ב-WHEP או דרך SFU)" },
        { en: "Progressive MP4 download", he: "הורדה הדרגתית של MP4" }
      ],
      answer: 2,
      explain: { en: "Only WebRTC reliably delivers under 500 ms. LL-HLS is 2-5 s; classic HLS 20-30 s.", he: "רק WebRTC מספק באופן אמין פחות מ-500 ms. עם LL-HLS זה 2-5 שניות, ועם HLS קלאסי 20-30 שניות." }
    },
    {
      q: { en: "Viewers report the live stream is 60 s behind and stalls every minute. The CDN shows Age: 55 on the .m3u8. Fix?", he: "צופים מדווחים שהשידור החי מאחר ב-60 שניות ונתקע כל דקה. ה-CDN מראה Age: 55 על ה-m3u8. מה התיקון?" },
      options: [
        { en: "Increase segment duration to 10 s", he: "להגדיל את משך ה-segment ל-10 שניות" },
        { en: "Set the live playlist TTL to ~1 s (keep segments long-cached) and purge", he: "לקבוע TTL של בערך שנייה ל-playlist של השידור (וה-segments נשארים ב-cache ארוך) ולעשות purge" },
        { en: "Disable the CDN for segments", he: "לבטל את ה-CDN ל-segments" },
        { en: "Restart the encoder", he: "לעשות restart ל-encoder" }
      ],
      answer: 1,
      explain: { en: "A stale playlist hides new segments: players sit up to a TTL behind and stall when the window slides. Short TTL on playlists, long on segments.", he: "playlist ישן מסתיר segments חדשים: נגנים יושבים עד TTL שלם מאחור ונתקעים כשהחלון זז. TTL קצר ל-playlists, ארוך ל-segments." }
    }
  ],
  playground: "livesync",
  related: ["media-vod-streaming", "media-video-basics", "pr-realtime-protocols", "cdn-production", "net-http-caching", "media-playback-tracking"]
});

INFRA.lessons.push({
  id: "media-playback-tracking",
  track: "media",
  order: 5,
  icon: "📊",
  level: 3,
  minutes: 15,
  title: { en: "Tracking Playback: Heartbeats, Resume Position, Watch Time and Concurrent Viewers", he: "מעקב אחרי צפייה והאזנה: heartbeats, המשך מאיפה שעצרת, זמן צפייה וצופים בו-זמנית" },
  tldr: {
    en: "The player emits events (play, pause, seek, ended) plus a heartbeat every 10-30 s. Two consumers use them: a small, hot 'resume position' store (Redis/DB, last-write-wins per user+title) and a big analytics pipeline (beacons -> collector -> Kafka -> stream processing -> warehouse) that computes watch time, completion, unique and concurrent viewers. 1M viewers x one heartbeat per 15 s = ~67k events/s, so dedupe, idempotency and batching matter.",
    he: "הנגן שולח events (play, pause, seek, ended) ועוד heartbeat כל 10-30 שניות. שני צרכנים משתמשים בהם: store קטן וחם של מיקום להמשך צפייה (Redis או DB, הכתיבה האחרונה מנצחת לכל משתמש וכותר) ו-pipeline גדול של analytics (מ-beacons ל-collector, ל-Kafka, ל-stream processing ול-warehouse) שמחשב זמן צפייה, אחוז השלמה, צופים ייחודיים וצופים בו-זמנית. מיליון צופים כפול heartbeat כל 15 שניות זה בערך 67 אלף events בשנייה, אז dedupe, אידמפוטנטיות ו-batching חשובים."
  },
  intro: {
    en: `<p>You stop an episode in the living room and continue it on the train from the same second. At the same time, on the page of a live match, a small number says "142,318 watching now". And on Sunday morning somebody from the content team asks which episodes people don't finish.</p>
<p>All three come from the same place. While it plays, the player sends small messages about what it's doing. But they need very different systems behind them: one keeps a single small row for each viewer and title, and the other counts tens of thousands of messages every second.</p>
<p>In this lesson we'll design the message, build both systems, and calculate how big they have to be. In the end we'll handle the message that is lost most often, the last one before the user closes the tab.</p>`,
    he: `<p>אתה עוצר פרק בסלון, וממשיך אותו ברכבת מאותה שנייה. באותו זמן, בדף של משחק חי, מספר קטן אומר "142,318 צופים עכשיו". וביום ראשון בבוקר מישהו מצוות התוכן שואל אילו פרקים אנשים לא מסיימים.</p>`
  },
  analogy: {
    en: "Think of a gym. The receptionist keeps one card per member with the last machine they used, so they can pick up where they stopped - that's the resume store: tiny, always overwritten. Separately, every machine sends a 'still in use' ping every 15 seconds to the head office, which adds them up into 'how many people are training right now' and 'average workout length' - that's the analytics pipeline: huge, append-only, counted later.",
    he: "תחשוב על חדר כושר. בקבלה מחזיקים כרטיס אחד לכל מנוי עם המכשיר האחרון שהוא השתמש בו, כדי שיוכל להמשיך משם - זה ה-store של המשך הצפייה: קטן, תמיד נדרס. בנפרד, כל מכשיר שולח למשרד הראשי 'עדיין בשימוש' כל 15 שניות, ושם סופרים כמה אנשים מתאמנים עכשיו ומה האורך הממוצע של אימון - זה ה-pipeline של ה-analytics: ענק, רק מוסיפים אליו, וסופרים אחר כך."
  },
  sections: [
    {
      h: { en: "What the player sends: events and a heartbeat", he: "מה הנגן שולח: events ו-heartbeat" },
      body: {
        en: `<p>The <code>&lt;video&gt;</code> and <code>&lt;audio&gt;</code> elements already report almost everything: <code>play</code>, <code>pause</code>, <code>seeking</code> and <code>seeked</code>, <code>waiting</code> (the video stopped to load), <code>playing</code>, <code>ended</code> and <code>error</code>. Players such as hls.js and dash.js add their own, for example when the quality changes. One event you should <em>not</em> send is <code>timeupdate</code>, because it fires 4-66 times a second.</p>
<p>So send two things: every <strong>change of state</strong>, immediately, and a <strong>heartbeat</strong> every 10-30 s while the media is playing. The heartbeat has to carry enough to rebuild the session even if all the other events are lost. Look at the difference between <code>position_ms</code> and <code>played_ms</code>:</p>
<pre>{
  "event_id": "0f8c6a2e-...-uuid",      // idempotency key
  "session_id": "s_7f3a", "seq": 42,     // per-session counter
  "type": "heartbeat",
  "user_id": "u_123", "content_id": "ep_s02e05", "live": false,
  "position_ms": 1260500,                // where the playhead is
  "played_ms": 15000,                    // media actually played since last beat
  "rendition": "720p", "bitrate_kbps": 2800,
  "buffer_ms": 18000, "rebuffer_ms": 0,
  "client_ts": "2026-12-10T10:01:15.120Z"
}</pre>
<p><code>position_ms</code> is where the viewer is. <code>played_ms</code> is how much media was really played since the last heartbeat. Why not simply use the time between heartbeats? Because a viewer who paused for 10 minutes, or jumped 20 minutes forward, didn't watch 10 or 20 minutes. The sum of <code>played_ms</code> is the true watch time in both cases. At 2x speed you have to decide whether to count media time or clock time, and write the decision down.</p>
<p>How often should it be sent? A heartbeat every 10 s counts current viewers more precisely and loses less when the app crashes, but makes 50% more events than one every 15 s. Many platforms use 10-15 s for live, where the current count matters, and 30-60 s for VOD.</p>
<p>The messages are on their way. Let's start with the smaller of the two systems, the one that remembers where you stopped.</p>`,
        he: `<p>האלמנטים <code>&lt;video&gt;</code> ו-<code>&lt;audio&gt;</code> כבר מדווחים כמעט על הכול: <code>play</code>, <code>pause</code>, <code>seeking</code> ו-<code>seeked</code>, <code>waiting</code> (הווידאו עצר כדי לטעון), <code>playing</code>, <code>ended</code> ו-<code>error</code>. נגנים כמו hls.js ו-dash.js מוסיפים events משלהם, למשל כשהאיכות מתחלפת. event אחד שאותו <em>לא</em> שולחים הוא <code>timeupdate</code>, כי הוא יורה בין 4 ל-66 פעמים בשנייה.</p>
<p>לכן שולחים שני דברים: כל <strong>שינוי מצב</strong>, מיד, ו-<strong>heartbeat</strong> כל 10 עד 30 שניות בזמן שהמדיה מתנגנת. ה-heartbeat צריך להכיל מספיק כדי לשחזר את ה-session גם אם כל שאר ה-events אבדו. הסתכל על ההבדל בין <code>position_ms</code> ל-<code>played_ms</code>:</p>
<pre>{
  "event_id": "0f8c6a2e-...-uuid",      // idempotency key
  "session_id": "s_7f3a", "seq": 42,     // per-session counter
  "type": "heartbeat",
  "user_id": "u_123", "content_id": "ep_s02e05", "live": false,
  "position_ms": 1260500,                // where the playhead is
  "played_ms": 15000,                    // media actually played since last beat
  "rendition": "720p", "bitrate_kbps": 2800,
  "buffer_ms": 18000, "rebuffer_ms": 0,
  "client_ts": "2026-12-10T10:01:15.120Z"
}</pre>
<p><code>position_ms</code> הוא המקום שבו הצופה נמצא. <code>played_ms</code> הוא כמה מדיה באמת נוגנה מאז ה-heartbeat הקודם. למה לא להשתמש פשוט בזמן שבין heartbeats? כי צופה שעשה pause ל-10 דקות, או קפץ 20 דקות קדימה, לא צפה 10 או 20 דקות. הסכום של <code>played_ms</code> הוא זמן הצפייה האמיתי בשני המקרים. במהירות כפולה צריך להחליט אם סופרים זמן מדיה או זמן שעון, ולתעד את ההחלטה.</p>
<p>כל כמה זמן לשלוח? heartbeat כל 10 שניות סופר צופים נוכחיים במדויק יותר ומאבד פחות כשהאפליקציה קורסת, אבל יוצר 50% יותר events מאשר כל 15 שניות. הרבה פלטפורמות משתמשות ב-10 עד 15 שניות ל-live, שם המספר הנוכחי חשוב, וב-30 עד 60 שניות ל-VOD.</p>
<p>ההודעות בדרך. נתחיל מהמערכת הקטנה מבין השתיים, זו שזוכרת איפה עצרת.</p>`
      }
    },
    {
      h: { en: "Continue where you stopped: the position store", he: "להמשיך מאיפה שעצרת: ה-store של המיקום" },
      body: {
        en: `<p>"Continue watching" is a key-value problem: one row for each pair of user and title, always overwritten. Below is the durable table, and after it the same data in Redis for fast access. Notice the comment next to <code>updated_at</code>:</p>
<pre>-- durable table (Postgres / DynamoDB / Cassandra)
CREATE TABLE resume_positions (
  user_id     text,
  content_id  text,
  position_ms bigint NOT NULL,
  duration_ms bigint NOT NULL,
  device_id   text,
  updated_at  timestamptz NOT NULL,   -- server receive time
  PRIMARY KEY (user_id, content_id)
);

-- hot path in Redis
HSET resume:u_123 ep_s02e05 "1260500|1734000000000|tv-livingroom"
EXPIRE resume:u_123 7776000      -- 90 days</pre>
<p>In Redis each user has one hash, with a field per title, and the whole hash expires after 90 days without activity. The rest is a few decisions:</p>
<ul>
<li><strong>When to write.</strong> On pause, on <code>ended</code>, when the page is hidden (<code>visibilitychange</code>), and once every 15-30 s of heartbeats. Write to Redis and copy to the table in batches in the background (this is called write-behind), or write to both.</li>
<li><strong>Who wins</strong> when the phone and the TV are both playing? The last write. But decide what "last" means by the server's time or by a counter per session. A client's clock can be wrong by hours. The condition is part of the update: <code>UPDATE ... WHERE updated_at &lt; $new</code>.</li>
<li><strong>What the product wants.</strong> In the last ~5%, or after the credits start, mark the title <em>watched</em> and offer the next episode. Nobody wants to resume at 0:42:50 of 0:43:10. Ignore the first ~10-30 s too, so that a quick look doesn't create an entry.</li>
<li><strong>Live.</strong> On a pure live stream there's nothing to resume. You join again at the live edge, as in <a href="#/lesson/media-live-sync">live streaming in sync</a>. With a DVR window you can resume inside the window.</li>
</ul>
<blockquote>💡 Real world: this data is read much more often than it's written, because every load of the home page shows the list. Keep the "continue watching" list of each user ready and cached. It's a few hundred bytes.</blockquote>
<p>That was the easy system, because it forgets. The other one must keep everything.</p>`,
        he: `<p>"המשך צפייה" היא בעיית key-value: שורה אחת לכל זוג של משתמש וכותר, שתמיד נדרסת. למטה נמצאת הטבלה העמידה, ואחריה אותם נתונים ב-Redis לגישה מהירה. שים לב להערה ליד <code>updated_at</code>:</p>
<pre>-- durable table (Postgres / DynamoDB / Cassandra)
CREATE TABLE resume_positions (
  user_id     text,
  content_id  text,
  position_ms bigint NOT NULL,
  duration_ms bigint NOT NULL,
  device_id   text,
  updated_at  timestamptz NOT NULL,   -- server receive time
  PRIMARY KEY (user_id, content_id)
);

-- hot path in Redis
HSET resume:u_123 ep_s02e05 "1260500|1734000000000|tv-livingroom"
EXPIRE resume:u_123 7776000      -- 90 days</pre>
<p>ב-Redis יש לכל משתמש hash אחד, עם שדה לכל כותר, וכל ה-hash נמחק אחרי 90 ימים בלי פעילות. השאר הוא כמה החלטות:</p>
<ul>
<li><strong>מתי לכתוב.</strong> ב-pause, ב-<code>ended</code>, כשהדף מוסתר (<code>visibilitychange</code>), ופעם ב-15 עד 30 שניות של heartbeats. כותבים ל-Redis ומעתיקים לטבלה ב-batches ברקע (זה נקרא write-behind), או כותבים לשניהם.</li>
<li><strong>מי מנצח</strong> כשהטלפון והטלוויזיה מנגנים ביחד? הכתיבה האחרונה. אבל את המילה "אחרונה" קובעים לפי הזמן של השרת או לפי מונה לכל session. השעון של לקוח יכול לטעות בשעות. התנאי הוא חלק מהעדכון: <code>UPDATE ... WHERE updated_at &lt; $new</code>.</li>
<li><strong>מה המוצר רוצה.</strong> ב-5% האחרונים בערך, או אחרי תחילת הקרדיטים, מסמנים את הכותר <em>נצפה</em> ומציעים את הפרק הבא. אף אחד לא רוצה להמשיך מ-0:42:50 מתוך 0:43:10. מתעלמים גם מ-10 עד 30 השניות הראשונות, כדי שהצצה מהירה לא תיצור רשומה.</li>
<li><strong>Live.</strong> בשידור חי טהור אין מה להמשיך. מצטרפים מחדש ב-live edge, כמו בשיעור על <a href="#/lesson/media-live-sync">שידור חי מסונכרן</a>. עם חלון DVR אפשר להמשיך בתוך החלון.</li>
</ul>
<blockquote>💡 מהשטח: את הנתונים האלה קוראים הרבה יותר ממה שכותבים, כי כל טעינה של דף הבית מציגה את הרשימה. החזק את רשימת "המשך צפייה" של כל משתמש מוכנה וב-cache. זה כמה מאות bytes.</blockquote>
<p>זו הייתה המערכת הקלה, כי היא שוכחת. השנייה חייבת לשמור הכול.</p>`
      }
    },
    {
      h: { en: "The analytics pipeline and its numbers", he: "ה-pipeline של ה-analytics והמספרים שלו" },
      body: {
        en: `<p>To count viewers and watch time, every event goes through a pipeline and is only added, never overwritten. Follow one event from the player down to the warehouse:</p>
<pre>player --sendBeacon/fetch--> collector (stateless, returns 204 fast)
        --> Kafka topic playback-events (key = session_id)
        --> stream processing (Flink / Kafka Streams): dedupe, sessionize, aggregate
        --> real-time store (concurrent viewers per title, QoE alerts)
        --> warehouse (ClickHouse / BigQuery / Snowflake) for watch time, completion, cohorts</pre>
<p>The collector is a thin HTTP service (Go, Nginx with Lua, or Envoy). It validates the event, adds <code>server_ts</code>, sends it to Kafka and answers. It must never call a database during the request. Because the Kafka key is <code>session_id</code>, all the events of one session stay in order on one partition.</p>
<p><strong>How big is it?</strong> 1,000,000 concurrent viewers with a heartbeat every 15 s are <strong>~66,700 events/s</strong>, plus ~10-20% for changes of state. At ~500 bytes each that's ~35 MB/s into Kafka, or ~3 TB a day before compression (columnar storage makes it 10x smaller or more). 64-128 partitions leave room for the consumers to grow.</p>
<p>From these events we calculate:</p>
<ul>
<li><strong>Concurrent viewers</strong>: the number of different <code>session_id</code> values with a heartbeat in the last 1-2 intervals, per title, in a sliding window. This is our "142,318 watching now".</li>
<li><strong>Watch time</strong>: <code>SUM(played_ms)</code> per user, title and day.</li>
<li><strong>Completion rate</strong>: the sessions whose highest <code>position_ms</code> reached 90-95% of the duration, divided by all the sessions that started.</li>
<li><strong>Unique viewers</strong>: an exact <code>COUNT(DISTINCT user_id)</code> is expensive at this size. An approximate count is off by about 1% and needs only kilobytes. Redis does it with HyperLogLog (<code>PFADD</code> and <code>PFCOUNT</code>), and ClickHouse with <code>uniq</code>, which uses adaptive sampling, or <code>uniqCombined</code>, which uses HyperLogLog.</li>
<li><strong>Sessions</strong>: a session window closes after 30 minutes without activity and groups the events of one viewer. A phone that was offline sends its events late, so the window must accept late data. Event time and watermarks are explained in <a href="#/lesson/data-stream-processing">stream processing</a>.</li>
<li><strong>Quality of experience</strong> (QoE): startup time, rebuffer ratio, average bitrate and error rate, by CDN, internet provider, device and region, with alerts in real time.</li>
</ul>
<p>And the question from Sunday morning becomes one query. The inner part makes one row per session, and the outer part summarizes them per title:</p>
<pre>-- ClickHouse: watch time and completion per title yesterday
SELECT content_id,
       sum(played_ms) / 3600000                        AS watch_hours,
       uniq(session_id)                                AS sessions,
       countIf(max_pos &gt;= 0.95 * duration_ms) / count() AS completion_rate
FROM (
  SELECT content_id, session_id, any(duration_ms) AS duration_ms,
         max(position_ms) AS max_pos, sum(played_ms) AS played_ms
  FROM playback_events
  WHERE event_date = yesterday()
  GROUP BY content_id, session_id
)
GROUP BY content_id ORDER BY watch_hours DESC LIMIT 20;</pre>
<p>A title with many watch hours and a low <code>completion_rate</code> is one that people start and don't finish. But all these numbers are only as good as the events that arrive, and some don't.</p>`,
        he: `<p>כדי לספור צופים וזמן צפייה, כל event עובר ב-pipeline ורק נוסף, אף פעם לא נדרס. עקוב אחרי event אחד מהנגן ועד ה-warehouse:</p>
<pre>player --sendBeacon/fetch--> collector (stateless, returns 204 fast)
        --> Kafka topic playback-events (key = session_id)
        --> stream processing (Flink / Kafka Streams): dedupe, sessionize, aggregate
        --> real-time store (concurrent viewers per title, QoE alerts)
        --> warehouse (ClickHouse / BigQuery / Snowflake) for watch time, completion, cohorts</pre>
<p>ה-collector הוא שירות HTTP דק (Go, או Nginx עם Lua, או Envoy). הוא מאמת את ה-event, מוסיף <code>server_ts</code>, שולח ל-Kafka ועונה. אסור לו לקרוא ל-database באמצע הבקשה. מכיוון שה-key ב-Kafka הוא <code>session_id</code>, כל ה-events של session אחד נשארים בסדר על partition אחד.</p>
<p><strong>כמה זה גדול?</strong> מיליון צופים בו-זמנית עם heartbeat כל 15 שניות הם <strong>בערך 66,700 events בשנייה</strong>, ועוד 10 עד 20 אחוז של שינויי מצב. בגודל של 500 bytes בערך כל אחד, אלה 35 MB בשנייה לתוך Kafka, או בערך 3 TB ביום לפני דחיסה (אחסון עמודתי מקטין את זה פי 10 ויותר). בין 64 ל-128 partitions משאירים ל-consumers מקום לגדול.</p>
<p>מה-events האלה מחשבים:</p>
<ul>
<li><strong>צופים בו-זמנית</strong>: מספר ערכי <code>session_id</code> השונים עם heartbeat באינטרוול האחרון או בשניים האחרונים, לכל כותר, בחלון נע. זה ה"142,318 צופים עכשיו" שלנו.</li>
<li><strong>זמן צפייה</strong>: <code>SUM(played_ms)</code> לכל משתמש, כותר ויום.</li>
<li><strong>אחוז השלמה</strong>: ה-sessions שה-<code>position_ms</code> הגבוה ביותר שלהם הגיע ל-90 עד 95 אחוז מהמשך, חלקי כל ה-sessions שהתחילו.</li>
<li><strong>צופים ייחודיים</strong>: ספירה מדויקת עם <code>COUNT(DISTINCT user_id)</code> יקרה בגודל הזה. ספירה מקורבת טועה ב-1% בערך וצריכה רק קילובייטים. Redis עושה את זה עם HyperLogLog (<code>PFADD</code> ו-<code>PFCOUNT</code>), ו-ClickHouse עם <code>uniq</code>, שמשתמש ב-adaptive sampling, או עם <code>uniqCombined</code>, שמשתמש ב-HyperLogLog.</li>
<li><strong>Sessions</strong>: חלון של session נסגר אחרי 30 דקות בלי פעילות ומקבץ את ה-events של צופה אחד. טלפון שהיה offline שולח את ה-events שלו באיחור, ולכן החלון חייב לקבל נתונים מאחרים. event time ו-watermarks מוסברים בשיעור על <a href="#/lesson/data-stream-processing">stream processing</a>.</li>
<li><strong>איכות החוויה</strong> (QoE): זמן התחלה, rebuffer ratio, bitrate ממוצע ושיעור שגיאות, לפי CDN, ספק אינטרנט, מכשיר ואזור, עם alerts בזמן אמת.</li>
</ul>
<p>והשאלה מיום ראשון בבוקר הופכת לשאילתה אחת. החלק הפנימי יוצר שורה אחת לכל session, והחלק החיצוני מסכם אותן לכל כותר:</p>
<pre>-- ClickHouse: watch time and completion per title yesterday
SELECT content_id,
       sum(played_ms) / 3600000                        AS watch_hours,
       uniq(session_id)                                AS sessions,
       countIf(max_pos &gt;= 0.95 * duration_ms) / count() AS completion_rate
FROM (
  SELECT content_id, session_id, any(duration_ms) AS duration_ms,
         max(position_ms) AS max_pos, sum(played_ms) AS played_ms
  FROM playback_events
  WHERE event_date = yesterday()
  GROUP BY content_id, session_id
)
GROUP BY content_id ORDER BY watch_hours DESC LIMIT 20;</pre>
<p>כותר עם הרבה שעות צפייה ועם <code>completion_rate</code> נמוך הוא כותר שאנשים מתחילים ולא מסיימים. אבל כל המספרים האלה טובים רק כמו ה-events שמגיעים, וחלקם לא מגיעים.</p>`
      }
    },
    {
      h: { en: "Events that arrive once: sendBeacon, dedupe and privacy", he: "Events שמגיעים פעם אחת: sendBeacon, dedupe ופרטיות" },
      body: {
        en: `<p>The last event of a session is the one most likely to be lost, because the user closes the tab or locks the phone while it's being sent. Three tools help:</p>
<ul>
<li><strong><code>navigator.sendBeacon(url, data)</code></strong> puts a small POST in a queue, and the browser sends it even after the page is gone. It returns <code>false</code> when it can't, usually because browsers allow only about 64 KB of such data at a time. Call it on <code>visibilitychange</code> when <code>document.visibilityState === 'hidden'</code>, or on <code>pagehide</code>. Don't use <code>unload</code>, which mobile browsers often never fire.</li>
<li><strong><code>fetch(url, { method: 'POST', keepalive: true, body })</code></strong> is the same idea when you need your own headers. The limit of ~64 KB is the same.</li>
<li><strong>Apps on phones and TVs</strong> write events to a local queue (SQLite or a file), send them in batches when there's a network, and keep the original <code>client_ts</code>. Someone who downloaded episodes for a flight may report hours of viewing days later.</li>
</ul>
<p>In the browser it looks like this. Notice that the batch is kept in a variable, so it can be saved if the beacon is refused:</p>
<pre>document.addEventListener('visibilitychange', () =&gt; {
  if (document.visibilityState === 'hidden') {
    const batch = JSON.stringify(buffer.drain());   // take the events out of the buffer
    const ok = navigator.sendBeacon('/v1/events', batch);
    if (!ok) persistForLater(batch);   // retry on next page load
  }
});</pre>
<p><strong>Retries mean duplicates.</strong> If a batch arrived but the answer was lost, the client sends it again. So give each event an <code>event_id</code> (a UUID made by the client) and a pair <code>(session_id, seq)</code>. Remove duplicates in the stream processor, which remembers the ids for a few hours, and again in the warehouse: in ClickHouse with <code>ReplacingMergeTree</code> by <code>event_id</code>, elsewhere with <code>MERGE</code> on a key. The counter has another use. A missing <code>seq</code> means that an event was lost, and that's a metric worth having. More in <a href="#/lesson/pr-idempotency">idempotency</a>.</p>
<p><strong>Privacy is part of the design.</strong> What a person watched is personal data under GDPR, and in the US the Video Privacy Protection Act limits sharing it. Collect with consent where that's required, replace user ids with pseudonyms in the analytics stream, shorten IP addresses, and decide how long you keep things, for example 13 months for raw events and longer for aggregates. Keep the resume store separate from analytics, so that a deletion request can be carried out in both (see <a href="#/lesson/pr-privacy">privacy</a>).</p>
<blockquote>⚠️ Production tip: analytics must never block playback. Collect events in batches, send them asynchronously, and drop them under load. Put the collector on a different domain or CDN path from the video, so an analytics outage can't take the streaming down.</blockquote>
<p>Back to the episode that continued on the train. One small row that is always overwritten did that, and a huge stream that is only appended to produced the "watching now" number and the answer for the content team. What to remember: sum <code>played_ms</code> and not clock time, trust the server's clock, and dedupe by <code>event_id</code>. If you want to see what those viewers were downloading all this time, go back to <a href="#/lesson/media-vod-streaming">video on demand</a>.</p>`,
        he: `<p>ה-event האחרון של session הוא זה שהכי סביר שיאבד, כי המשתמש סוגר את הטאב או נועל את הטלפון בזמן שהוא נשלח. שלושה כלים עוזרים:</p>
<ul>
<li><strong><code>navigator.sendBeacon(url, data)</code></strong> מכניס POST קטן לתור, והדפדפן שולח אותו גם אחרי שהדף נסגר. הוא מחזיר <code>false</code> כשהוא לא יכול, בדרך כלל כי דפדפנים מרשים רק 64 KB בערך של נתונים כאלה בו-זמנית. קרא לו ב-<code>visibilitychange</code> כש-<code>document.visibilityState === 'hidden'</code>, או ב-<code>pagehide</code>. אל תשתמש ב-<code>unload</code>, שדפדפנים בסלולר הרבה פעמים לא יורים בכלל.</li>
<li><strong><code>fetch(url, { method: 'POST', keepalive: true, body })</code></strong> הוא אותו רעיון כשאתה צריך headers משלך. המגבלה של 64 KB בערך זהה.</li>
<li><strong>אפליקציות בטלפון ובטלוויזיה</strong> כותבות events לתור מקומי (SQLite או קובץ), שולחות אותם ב-batches כשיש רשת, ושומרות את ה-<code>client_ts</code> המקורי. מי שהוריד פרקים לטיסה יכול לדווח על שעות צפייה כמה ימים אחר כך.</li>
</ul>
<p>בדפדפן זה נראה כך. שים לב שה-batch נשמר במשתנה, כדי שאפשר יהיה לשמור אותו אם ה-beacon נדחה:</p>
<pre>document.addEventListener('visibilitychange', () =&gt; {
  if (document.visibilityState === 'hidden') {
    const batch = JSON.stringify(buffer.drain());   // take the events out of the buffer
    const ok = navigator.sendBeacon('/v1/events', batch);
    if (!ok) persistForLater(batch);   // retry on next page load
  }
});</pre>
<p><strong>כל retry יכול ליצור כפילות.</strong> אם batch הגיע אבל התשובה אבדה, הלקוח שולח אותו שוב. לכן תן לכל event מזהה <code>event_id</code> (UUID שהלקוח מייצר) וזוג <code>(session_id, seq)</code>. מסירים כפילויות ב-stream processor, שזוכר את המזהים לכמה שעות, ושוב ב-warehouse: ב-ClickHouse עם <code>ReplacingMergeTree</code> לפי <code>event_id</code>, ובמקומות אחרים עם <code>MERGE</code> על key. למונה יש עוד שימוש. <code>seq</code> חסר אומר ש-event אבד, וזו מטריקה ששווה להחזיק. עוד על זה בשיעור על <a href="#/lesson/pr-idempotency">אידמפוטנטיות</a>.</p>
<p><strong>פרטיות היא חלק מהתכנון.</strong> מה שאדם צפה בו הוא מידע אישי לפי GDPR, ובארה״ב חוק ה-Video Privacy Protection Act מגביל את השיתוף שלו. אסוף בהסכמה איפה שזה נדרש, החלף מזהי משתמשים בכינויים ב-stream של ה-analytics, קצר כתובות IP, והחלט כמה זמן שומרים כל דבר, למשל 13 חודשים ל-events גולמיים ויותר לאגרגציות. החזק את ה-store של המשך הצפייה בנפרד מה-analytics, כדי שאפשר יהיה לבצע בקשת מחיקה בשניהם (ראה <a href="#/lesson/pr-privacy">פרטיות</a>).</p>
<blockquote>⚠️ טיפ לפרודקשן: אסור ל-analytics לחסום ניגון. אסוף events ב-batches, שלח אותם באופן אסינכרוני, וזרוק אותם בעומס. שים את ה-collector על domain או על נתיב CDN נפרד מהווידאו, כדי שתקלה ב-analytics לא תפיל את ה-streaming.</blockquote>
<p>בחזרה לפרק שהמשיך ברכבת. שורה קטנה אחת שתמיד נדרסת עשתה את זה, ו-stream ענק שרק מוסיפים אליו יצר את המספר "צופים עכשיו" ואת התשובה לצוות התוכן. מה לזכור: סוכמים <code>played_ms</code> ולא זמן שעון, סומכים על השעון של השרת, ועושים dedupe לפי <code>event_id</code>. אם אתה רוצה לראות מה הצופים האלה הורידו כל הזמן הזה, חזור לשיעור על <a href="#/lesson/media-vod-streaming">וידאו לפי דרישה</a>.</p>`
      }
    }
  ],
  diagram: `player: play ... hb(15s) hb hb pause ... play hb hb ended
   |  sendBeacon / batched POST  (event_id, session_id, seq, position_ms, played_ms)
   v
collector (204) --> Kafka [playback-events, key=session_id, 64-128 partitions]
   |                          |
   |                          +--> Flink: dedupe(event_id) -> sessionize(30 min gap)
   |                                 -> concurrent viewers (sliding 30 s) -> dashboards/alerts
   |                                 -> ClickHouse/BigQuery: watch time, completion, uniq viewers
   +--> resume store: Redis HSET resume:{user} {title} -> Postgres/DynamoDB (LWW by updated_at)

1,000,000 viewers / 15 s = ~66,700 events/s  (~35 MB/s at 500 B)`,
  handsOn: [
    { cmd: "python -c \"print(1_000_000/15, 'events/s;', 1_000_000/15*500/1e6, 'MB/s;', 1_000_000/15*500*86400/1e12, 'TB/day')\"", what: { en: "Back-of-envelope the event rate, bandwidth and daily volume; change the interval to 10 s and 30 s.", he: "חישוב גס של קצב ה-events, רוחב הפס והנפח היומי; תשנה את האינטרוול ל-10 ול-30 שניות." } },
    { cmd: "redis-cli PFADD viewers:ep_s02e05:2026-12-10 u_1 u_2 u_3 u_2 && redis-cli PFCOUNT viewers:ep_s02e05:2026-12-10", what: { en: "Count unique viewers with HyperLogLog: duplicates don't increase the count (prints 3).", he: "לספור צופים ייחודיים עם HyperLogLog: כפילויות לא מגדילות את הספירה (מדפיס 3)." } },
    { cmd: "kafka-topics.sh --bootstrap-server localhost:9092 --create --topic playback-events --partitions 64 --replication-factor 3 --config retention.ms=604800000", what: { en: "Create the events topic with enough partitions for ~70k events/s and 7 days of replay.", he: "ליצור את ה-topic של ה-events עם מספיק partitions לבערך 70 אלף events בשנייה ו-7 ימים של replay." } }
  ],
  mnemonic: {
    en: "Two stores, two jobs: a tiny overwrite-me row to resume, a huge append-only stream to count. Sum played_ms, not wall time; dedupe by event_id.",
    he: "שני stores, שני תפקידים: שורה קטנה שנדרסת בשביל להמשיך, ו-stream ענק שרק מוסיפים אליו בשביל לספור. סוכמים played_ms, לא זמן שעון; עושים dedupe לפי event_id."
  },
  pitfalls: [
    { en: "Computing watch time as last_heartbeat - first_heartbeat: pauses and seeks inflate it. Sum played_ms reported by the player.", he: "לחשב זמן צפייה כ-heartbeat אחרון פחות heartbeat ראשון: pauses וקפיצות מנפחים אותו. סוכמים את ה-played_ms שהנגן מדווח." },
    { en: "Sending analytics on 'unload': mobile browsers often don't fire it, so you lose the end of most sessions. Use visibilitychange/pagehide with sendBeacon.", he: "לשלוח analytics ב-unload: דפדפנים בסלולר הרבה פעמים לא יורים אותו, ואז מאבדים את הסוף של רוב ה-sessions. משתמשים ב-visibilitychange או pagehide עם sendBeacon." },
    { en: "Trusting the client clock for last-write-wins: a phone set to tomorrow wins every conflict forever. Use server receive time or per-session sequence numbers.", he: "לסמוך על השעון של הלקוח ב-last-write-wins: טלפון שמכוון למחר ינצח בכל התנגשות לנצח. משתמשים בזמן הקבלה בשרת או ב-sequence לכל session." },
    { en: "Writing every heartbeat synchronously to the primary database: 67k writes/s melts it. Buffer in Redis/Kafka and write-behind in batches.", he: "לכתוב כל heartbeat באופן סינכרוני ל-database הראשי: 67 אלף כתיבות בשנייה ממיסות אותו. עושים buffer ב-Redis או ב-Kafka וכותבים ברקע ב-batches." }
  ],
  interview: [
    {
      q: { en: "Design 'continue watching' across devices for 50M users.", he: "תתכנן 'המשך צפייה' בין מכשירים ל-50 מיליון משתמשים." },
      a: { en: "Player sends position on pause, on hide, on ended and every 15-30 s while playing. A positions service writes to Redis (hash per user: title -> position|updated_at|device) and write-behind to a durable KV keyed by (user_id, content_id) - DynamoDB or Cassandra. Conflicts: last-write-wins on server-assigned time with conditional update. Read path: the home page reads the per-user list (cached, small). Rules: near the end -> watched + next episode; first seconds ignored. Scale: 5M concurrent x 1/30 s = ~170k writes/s at peak to Redis, batched to the DB. Deletion and retention policies apply.", he: "הנגן שולח מיקום ב-pause, כשהדף מוסתר, ב-ended וכל 15-30 שניות בזמן ניגון. שירות מיקומים כותב ל-Redis (hash לכל משתמש: כותר ← מיקום, updated_at ומכשיר) וברקע ל-KV עמיד עם key של (user_id, content_id) - DynamoDB או Cassandra. התנגשויות: הכתיבה האחרונה מנצחת לפי זמן שהשרת קבע, עם עדכון מותנה. מסלול הקריאה: דף הבית קורא את הרשימה של המשתמש (קטנה, ב-cache). חוקים: קרוב לסוף ← נצפה ופרק הבא; מתעלמים מהשניות הראשונות. scale: חמישה מיליון בו-זמנית כפול פעם ב-30 שניות זה בערך 170 אלף כתיבות בשנייה בשיא ל-Redis, ב-batches ל-DB. חלים כללי מחיקה ו-retention." }
    },
    {
      q: { en: "How do you show an accurate 'watching now' count for a live event with 2M viewers?", he: "איך מציגים מספר מדויק של 'צופים עכשיו' לאירוע חי עם 2 מיליון צופים?" },
      a: { en: "Players send a heartbeat every 10-15 s with session_id and content_id. Collector -> Kafka keyed by session. A Flink job keeps, per content, the set of sessions seen in the last ~30 s (keyed state with timers, or a sliding window of HyperLogLog sketches if approximate is fine) and emits the count every few seconds to Redis; the UI polls or subscribes. Dedupe by event_id, drop sessions with no heartbeat for 2 intervals, and expect ~1-2 intervals of lag. At 2M / 10 s = 200k events/s you need enough partitions and parallelism, and you should sample or batch on the client if cost matters.", he: "הנגנים שולחים heartbeat כל 10-15 שניות עם session_id ו-content_id. מה-collector ל-Kafka עם key של session. משימת Flink מחזיקה, לכל תוכן, את קבוצת ה-sessions שנראו ב-30 השניות האחרונות בערך (keyed state עם timers, או חלון נע של HyperLogLog אם הערכה מספיקה), ופולטת את הספירה כל כמה שניות ל-Redis; ה-UI עושה polling או subscribe. עושים dedupe לפי event_id, מוציאים sessions בלי heartbeat במשך 2 אינטרוולים, ומצפים לפיגור של 1-2 אינטרוולים. ב-2 מיליון חלקי 10 שניות, כלומר 200 אלף events בשנייה, צריך מספיק partitions ומקביליות, ואם העלות חשובה כדאי לעשות sampling או batching בצד הלקוח." }
    }
  ],
  quiz: [
    {
      q: { en: "1M concurrent viewers send a heartbeat every 15 s. Roughly how many heartbeat events per second?", he: "מיליון צופים בו-זמנית שולחים heartbeat כל 15 שניות. בערך כמה events של heartbeat בשנייה?" },
      options: [
        { en: "~15,000", he: "בערך 15,000" },
        { en: "~67,000", he: "בערך 67,000" },
        { en: "~1,000,000", he: "בערך 1,000,000" },
        { en: "~15,000,000", he: "בערך 15,000,000" }
      ],
      answer: 1,
      explain: { en: "1,000,000 / 15 = 66,667 events/s, before state-change events and retries.", he: "1,000,000 חלקי 15 זה 66,667 events בשנייה, לפני events של שינוי מצב ו-retries." }
    },
    {
      q: { en: "A viewer plays 5 min, pauses for 20 min, plays 5 more. Heartbeats carry played_ms. Watch time?", he: "צופה מנגן 5 דקות, עושה pause ל-20 דקות, ומנגן עוד 5. ה-heartbeats כוללים played_ms. מה זמן הצפייה?" },
      options: [
        { en: "30 minutes (first to last heartbeat)", he: "30 דקות (מה-heartbeat הראשון לאחרון)" },
        { en: "10 minutes (sum of played_ms)", he: "10 דקות (סכום ה-played_ms)" },
        { en: "20 minutes", he: "20 דקות" },
        { en: "Unknown without the pause event", he: "לא ידוע בלי ה-event של ה-pause" }
      ],
      answer: 1,
      explain: { en: "played_ms counts media actually played, so pauses and seeks don't inflate watch time, even if some events are lost.", he: "played_ms סופר מדיה שבאמת נוגנה, אז pauses וקפיצות לא מנפחים את זמן הצפייה, גם אם חלק מה-events אבדו." }
    },
    {
      q: { en: "Where should a web player send its final event when the user leaves?", he: "איפה נגן web צריך לשלוח את ה-event האחרון כשהמשתמש עוזב?" },
      options: [
        { en: "In an 'unload' handler with a synchronous XHR", he: "ב-handler של unload עם XHR סינכרוני" },
        { en: "On visibilitychange to hidden (or pagehide), with navigator.sendBeacon or fetch keepalive", he: "ב-visibilitychange למצב hidden (או pagehide), עם navigator.sendBeacon או fetch עם keepalive" },
        { en: "In a setTimeout of 30 s", he: "בתוך setTimeout של 30 שניות" },
        { en: "Nowhere; the server infers it from the last segment request", he: "בשום מקום; השרת מסיק את זה מבקשת ה-segment האחרונה" }
      ],
      answer: 1,
      explain: { en: "unload is unreliable on mobile and sync XHR is blocked; sendBeacon/keepalive are designed to outlive the page.", he: "unload לא אמין בסלולר ו-XHR סינכרוני חסום; sendBeacon ו-keepalive נבנו כדי לשרוד את סגירת הדף." }
    },
    {
      q: { en: "The phone (clock set 3 hours ahead) and the TV both update the resume position. What breaks with client-timestamp last-write-wins?", he: "הטלפון (שהשעון שלו מקדים ב-3 שעות) והטלוויזיה מעדכנים שניהם את מיקום ההמשך. מה נשבר עם last-write-wins לפי timestamp של הלקוח?" },
      options: [
        { en: "Nothing; timestamps are always correct", he: "כלום; timestamps תמיד נכונים" },
        { en: "The phone's writes win for 3 hours even when the TV's update is newer", he: "הכתיבות של הטלפון מנצחות במשך 3 שעות, גם כשהעדכון של הטלוויזיה חדש יותר" },
        { en: "Redis rejects future timestamps", he: "Redis דוחה timestamps מהעתיד" },
        { en: "The TV's writes are deduplicated", he: "הכתיבות של הטלוויזיה עוברות dedupe" }
      ],
      answer: 1,
      explain: { en: "Client clocks lie. Use server receive time or per-session sequence numbers for ordering.", he: "שעונים של לקוחות משקרים. משתמשים בזמן הקבלה בשרת או ב-sequence לכל session כדי לקבוע סדר." }
    }
  ],
  related: ["media-live-sync", "media-vod-streaming", "data-stream-processing", "pr-idempotency", "pr-privacy", "staff-kafka-deep", "redis-deep", "db-olap-columnar"]
});

// ---------------------------------------------------------------------------
// Official sources
// ---------------------------------------------------------------------------
// ---------------------------------------------------------------------------
// Glossary
// ---------------------------------------------------------------------------
INFRA.glossary.push(
  { term: "HLS", track: "media", aliases: ["HTTP Live Streaming"], def: { en: "Apple's HTTP adaptive streaming protocol (RFC 8216): .m3u8 playlists listing short media segments in several qualities.", he: "פרוטוקול ה-HTTP adaptive streaming של Apple (RFC 8216): playlists של m3u8 שמפרטים segments קצרים של מדיה בכמה איכויות." }, lesson: "media-vod-streaming" },
  { term: "MPEG-DASH", track: "media", def: { en: "The ISO standard for HTTP adaptive streaming: an XML manifest (.mpd) pointing at fMP4 segments; the main alternative to HLS.", he: "תקן ה-ISO ל-HTTP adaptive streaming: manifest ב-XML (mpd) שמצביע על segments של fMP4; החלופה המרכזית ל-HLS." }, lesson: "media-vod-streaming" },
  { term: "ABR", track: "media", aliases: ["adaptive bitrate"], def: { en: "Adaptive bitrate: the player picks a rendition per segment from measured throughput and buffer, so quality drops instead of stalling.", he: "Adaptive bitrate: הנגן בוחר rendition לכל segment לפי ה-throughput וה-buffer שהוא מודד, כך שהאיכות יורדת במקום שהניגון ייתקע." }, lesson: "media-vod-streaming" },
  { term: "Codec", track: "media", def: { en: "The compression format of an audio or video track (H.264, HEVC, AV1, AAC, Opus), independent of the container that holds it.", he: "פורמט הדחיסה של track אודיו או וידאו (H.264, HEVC, AV1, AAC, Opus), בנפרד מה-container שמחזיק אותו." }, lesson: "media-video-basics" },
  { term: "Keyframe", track: "media", aliases: ["I-frame", "GOP"], def: { en: "A fully self-contained video frame; playback can start, seek, cut a segment or switch quality only at one. The span between keyframes is the GOP.", he: "פריים וידאו שלם שעומד בפני עצמו; אפשר להתחיל לנגן, לקפוץ, לחתוך segment או להחליף איכות רק עליו. הטווח בין keyframes הוא ה-GOP." }, lesson: "media-video-basics" },
  { term: "Transcoding", track: "media", def: { en: "Decoding a video and re-encoding it into other codecs, resolutions or bitrates, e.g. turning one upload into an ABR ladder.", he: "פענוח וידאו וקידוד מחדש ל-codecs, רזולוציות או bitrates אחרים, למשל להפוך העלאה אחת לסולם ABR." }, lesson: "media-video-basics" },
  { term: "Live edge", track: "media", def: { en: "The newest media available in a live stream; joiners start a fixed hold-back behind it, so all viewers share the same moment.", he: "המדיה החדשה ביותר שזמינה בשידור חי; מצטרפים מתחילים hold-back קבוע מאחוריה, כך שכל הצופים חולקים את אותו רגע." }, lesson: "media-live-sync" },
  { term: "LL-HLS", track: "media", aliases: ["Low-Latency HLS"], def: { en: "Low-Latency HLS: partial segments, blocking playlist reloads and preload hints that bring live latency down to about 2-5 s.", he: "Low-Latency HLS: partial segments, blocking playlist reload ו-preload hints שמורידים את ה-latency של שידור חי לבערך 2-5 שניות." }, lesson: "media-live-sync" },
  { term: "CMAF", track: "media", def: { en: "Common Media Application Format: one fMP4 segment format usable by both HLS and DASH, and chunkable for low-latency live.", he: "Common Media Application Format: פורמט segment אחד של fMP4 ש-HLS ו-DASH יכולים שניהם להשתמש בו, ואפשר לחלק אותו ל-chunks בשביל live עם latency נמוך." }, lesson: "media-live-sync" },
  { term: "WHIP", track: "media", aliases: ["WHEP"], def: { en: "WebRTC-HTTP Ingestion Protocol (RFC 9725): publish a WebRTC stream with one HTTP POST of an SDP offer; WHEP is the playback counterpart.", he: "WebRTC-HTTP Ingestion Protocol (RFC 9725): מפרסמים stream של WebRTC עם POST אחד של SDP offer; WHEP הוא המקביל לצפייה." }, lesson: "media-live-sync" },
  { term: "tus", track: "media", def: { en: "An open HTTP protocol for resumable uploads: POST creates, PATCH appends at Upload-Offset, HEAD tells you where to resume.", he: "פרוטוקול HTTP פתוח להעלאות שאפשר לחדש: POST יוצר, PATCH מוסיף ב-Upload-Offset, ו-HEAD אומר מאיפה להמשיך." }, lesson: "media-upload-vs-download" },
  { term: "sendBeacon", track: "media", def: { en: "navigator.sendBeacon(): queues a small POST the browser delivers even after the page closes; the standard way to send final analytics events.", he: "navigator.sendBeacon(): מכניס לתור POST קטן שהדפדפן מוסר גם אחרי שהדף נסגר; הדרך המקובלת לשלוח את ה-events האחרונים של analytics." }, lesson: "media-playback-tracking" }
);

// ---------------------------------------------------------------------------
// Learning path
// ---------------------------------------------------------------------------
INFRA.paths.push({
  id: "media-streaming-steps", icon: "🎬", color: "#c2185b",
  title: { en: "Video & Streaming, step by step", he: "וידאו ו-streaming, צעד אחר צעד" },
  blurb: {
    en: "Design an upload pipeline, a VOD service, a synchronized live stream and its viewing analytics, with the numbers to back each choice.",
    he: "לתכנן pipeline של העלאות, שירות VOD, שידור חי מסונכרן וה-analytics של הצפייה, עם המספרים שמצדיקים כל החלטה."
  },
  audience: {
    en: "Backend and platform engineers who know HTTP and basic networking and need to build or run media features.",
    he: "מהנדסי backend ופלטפורמה שמכירים HTTP ורשתות בסיסיות וצריכים לבנות או להפעיל פיצ'רים של מדיה."
  },
  stages: [
    {
      title: { en: "Stage 1 · Moving big bytes", he: "שלב 1 · להזיז הרבה bytes" },
      intro: {
        en: "Video is mostly a bandwidth problem. Start with how TCP and asymmetric links behave, then how to upload and store huge files safely.",
        he: "וידאו הוא בעיקר בעיה של רוחב פס. מתחילים באיך TCP וקווים א-סימטריים מתנהגים, ואז איך מעלים ושומרים קבצים ענקיים בבטחה."
      },
      steps: [
        { lesson: "net-tcp-deep", why: { en: "Slow start, windows and loss explain every throughput number later in the path.", he: "Slow start, חלונות ו-loss מסבירים כל מספר של throughput בהמשך המסלול." } },
        { lesson: "media-upload-vs-download", why: { en: "Now apply it: why uploads are slow and fragile, and how chunked, resumable uploads fix that.", he: "עכשיו מיישמים: למה העלאות איטיות ושבירות, ואיך העלאות ב-chunks שאפשר לחדש פותרות את זה." } },
        { lesson: "s3-deep", why: { en: "Object storage is where every upload lands and every segment is served from.", he: "Object storage הוא המקום שבו כל העלאה נוחתת וממנו כל segment מוגש." } },
        { lesson: "flow-file-upload", why: { en: "See the whole upload journey end to end: presigned URLs, scanning, processing, delivery.", he: "לראות את כל המסע של העלאה מקצה לקצה: presigned URLs, סריקה, עיבוד ומסירה." } }
      ]
    },
    {
      title: { en: "Stage 2 · Video on demand", he: "שלב 2 · וידאו לפי דרישה" },
      intro: {
        en: "With the bytes stored, learn what a video actually is, how it's cut into segments and qualities, and how CDNs deliver it cheaply.",
        he: "כשה-bytes שמורים, לומדים מה זה בעצם וידאו, איך חותכים אותו ל-segments ואיכויות, ואיך CDNs מגישים אותו בזול."
      },
      steps: [
        { lesson: "media-video-basics", why: { en: "Codecs, containers and GOPs are the vocabulary every streaming decision uses.", he: "Codecs, containers ו-GOPs הם אוצר המילים של כל החלטה ב-streaming." } },
        { lesson: "net-http-caching", why: { en: "Cache-Control and cache keys decide whether your CDN or your origin pays for each view.", he: "Cache-Control ו-cache keys קובעים אם ה-CDN או ה-origin שלך משלם על כל צפייה." } },
        { lesson: "cdn-production", why: { en: "Shielding, purging and hit-ratio math at production scale, before you put video behind it.", he: "Shielding, purge וחשבון hit ratio בפרודקשן, לפני ששמים מאחוריו וידאו." } },
        { lesson: "media-vod-streaming", why: { en: "Put it together: HLS/DASH manifests, ABR ladders, players and segment caching.", he: "מחברים הכול: manifests של HLS ו-DASH, סולמות ABR, נגנים ו-caching של segments." } },
        { lesson: "cloud-data-transfer-costs", why: { en: "Egress is the biggest line on a video bill; know how it's priced before you scale.", he: "Egress הוא השורה הכי גדולה בחשבון של וידאו; כדאי לדעת איך מתמחרים אותו לפני שגדלים." } }
      ]
    },
    {
      title: { en: "Stage 3 · Live and in sync", he: "שלב 3 · שידור חי ומסונכרן" },
      intro: {
        en: "Live changes the model from per-viewer position to one shared timeline. Compare the realtime protocols, then build live HLS, LL-HLS and WebRTC.",
        he: "Live משנה את המודל ממיקום לכל צופה לציר זמן משותף אחד. משווים את פרוטוקולי ה-realtime, ואז בונים HLS live, LL-HLS ו-WebRTC."
      },
      steps: [
        { lesson: "pr-realtime-protocols", why: { en: "WebSockets, SSE and WebRTC trade-offs frame which live delivery fits which latency.", he: "הפשרות בין WebSockets, SSE ו-WebRTC מסדרות איזו שיטת מסירה מתאימה לאיזה latency." } },
        { lesson: "media-live-sync", why: { en: "The core of live: live edge, sliding windows, joiners in sync, and the latency ladder from 30 s to under 0.5 s.", he: "הלב של live: live edge, חלונות נעים, מצטרפים מסונכרנים, וסולם ה-latency מ-30 שניות לפחות מחצי שנייה." } }
      ]
    },
    {
      title: { en: "Stage 4 · Measure every second watched", he: "שלב 4 · למדוד כל שנייה של צפייה" },
      intro: {
        en: "Once people watch, you need resume positions, watch time and concurrent viewers at millions of events per minute, correctly and privately.",
        he: "ברגע שאנשים צופים, צריך מיקומי המשך, זמן צפייה וצופים בו-זמנית במיליוני events בדקה, נכון ובשמירה על פרטיות."
      },
      steps: [
        { lesson: "data-stream-processing", why: { en: "Windows, watermarks and state are how heartbeats become concurrency and watch-time numbers.", he: "חלונות, watermarks ו-state הם הדרך שבה heartbeats הופכים למספרי צופים בו-זמנית וזמן צפייה." } },
        { lesson: "pr-idempotency", why: { en: "Beacons retry; idempotency keys keep retried events from being counted twice.", he: "Beacons עושים retry; מפתחות idempotency מונעים מ-events חוזרים להיספר פעמיים." } },
        { lesson: "media-playback-tracking", why: { en: "Design the full tracking system: player events, resume store, analytics pipeline and its numbers.", he: "לתכנן את כל מערכת המעקב: events של הנגן, ה-store של המשך הצפייה, ה-pipeline של ה-analytics והמספרים שלו." } },
        { lesson: "pr-privacy", why: { en: "Viewing history is personal data; finish with consent, retention and deletion.", he: "היסטוריית צפייה היא מידע אישי; מסיימים עם הסכמה, retention ומחיקה." } }
      ]
    }
  ]
});

// ---------------------------------------------------------------------------
// On-call scenario
// ---------------------------------------------------------------------------
INFRA.scenarios.push({
  id: "live-stream-drift",
  icon: "📡",
  title: { en: "Live match: viewers are 40 s behind and stalling", he: "משחק בשידור חי: הצופים 40 שניות מאחור ונתקעים" },
  start: "s1",
  steps: {
    s1: {
      text: {
        en: "Saturday, 21:07, the derby is live to 400k viewers. Support is flooded: 'my friends saw the goal 40 seconds ago', 'the stream freezes every minute'. Player telemetry shows median live latency jumped from 9 s to 41 s at 20:55, and rebuffer ratio from 0.4% to 6%. The encoder dashboard is green. What do you check first?",
        he: "שבת, 21:07, הדרבי משודר חי ל-400 אלף צופים. התמיכה מוצפת: 'החברים שלי ראו את הגול לפני 40 שניות', 'השידור קופא כל דקה'. ה-telemetry של הנגן מראה שה-latency החציוני קפץ מ-9 שניות ל-41 שניות ב-20:55, וה-rebuffer ratio מ-0.4% ל-6%. ה-dashboard של ה-encoder ירוק. מה בודקים קודם?"
      },
      data: "player_live_latency_p50   20:50  9.1s   20:55 23.4s   21:00 38.7s   21:05 41.2s\nplayer_rebuffer_ratio     20:50  0.4%   21:05 6.1%\nencoder_output_fps        30.0 (steady)\norigin_playlist_age_s     0.8   (origin writes a new segment every 2 s)",
      choices: [
        { label: { en: "Restart the encoder to resync everyone", he: "לעשות restart ל-encoder כדי לסנכרן את כולם" }, next: "lose_restart", score: 0, feedback: { en: "The encoder and origin are healthy (fresh playlist every 2 s). A restart cuts the stream for everyone mid-match.", he: "ה-encoder וה-origin תקינים (playlist טרי כל 2 שניות). restart מנתק את השידור לכולם באמצע המשחק." } },
        { label: { en: "Compare the playlist at the origin and at the CDN edge: curl -sI both and look at Age / Cache-Control", he: "להשוות את ה-playlist ב-origin וב-edge של ה-CDN: curl -sI לשניהם ולהסתכל על Age ו-Cache-Control" }, next: "s2", score: 10, feedback: { en: "Right: origin fresh but players behind means something between them is serving old playlists.", he: "נכון: origin טרי אבל נגנים מאחור אומר שמשהו ביניהם מגיש playlists ישנים." } },
        { label: { en: "Tell players to lower quality to 480p", he: "להגיד לנגנים להוריד איכות ל-480p" }, next: "s1b", score: 2, feedback: { en: "Bandwidth isn't the symptom: latency is growing while the encoder is fine. Lower quality won't make new segments visible.", he: "רוחב פס הוא לא הסימפטום: ה-latency גדל בזמן שה-encoder תקין. איכות נמוכה לא תגרום ל-segments חדשים להיות גלויים." } }
      ]
    },
    s1b: {
      text: { en: "You pushed a 480p cap. Rebuffering barely moves and latency keeps climbing. Viewers are angrier about the picture now.", he: "הגבלת ל-480p. ה-rebuffering כמעט לא זז וה-latency ממשיך לטפס. עכשיו הצופים כועסים גם על התמונה." },
      choices: [
        { label: { en: "Revert, and compare origin vs CDN playlists", he: "להחזיר את השינוי ולהשוות playlists בין ה-origin ל-CDN" }, next: "s2", score: 5, feedback: { en: "Back on track.", he: "חזרת למסלול." } }
      ]
    },
    s2: {
      text: { en: "The origin playlist is fresh; the edge copy is almost a minute old and lists segments the origin has already slid out of the window. A CDN config change was deployed at 20:52. What's the fix?", he: "ה-playlist ב-origin טרי; העותק ב-edge בן כמעט דקה ומפרט segments שה-origin כבר הוציא מהחלון. שינוי config של ה-CDN עלה ב-20:52. מה התיקון?" },
      data: "$ curl -sI https://origin.live.example/derby/720p.m3u8 | grep -iE 'cache-control|age'\ncache-control: max-age=1\n\n$ curl -sI https://cdn.live.example/derby/720p.m3u8 | grep -iE 'cache-control|age|x-cache'\ncache-control: max-age=1\nage: 52\nx-cache: Hit from cloudfront\n\n# 20:52 change: cache policy 'video-default' (min TTL 60s) applied to path pattern /derby/*",
      choices: [
        { label: { en: "Roll back: give *.m3u8 its own cache behavior with TTL ~1 s (honour origin headers), keep segments at 1 year, then invalidate /derby/*.m3u8", he: "לעשות rollback: לתת ל-m3u8 התנהגות cache משלו עם TTL של בערך שנייה (לכבד את ה-headers של ה-origin), להשאיר segments על שנה, ואז invalidation ל-m3u8 תחת /derby" }, next: "s3", score: 10, feedback: { en: "Exactly: the new policy's 60 s minimum TTL overrode the origin's max-age=1 on playlists.", he: "בדיוק: ה-TTL המינימלי של 60 שניות במדיניות החדשה דרס את ה-max-age=1 של ה-origin על ה-playlists." } },
        { label: { en: "Disable the CDN and point players at the origin", he: "לבטל את ה-CDN ולהפנות את הנגנים ל-origin" }, next: "lose_origin", score: 0, feedback: { en: "400k viewers x 3 Mbps = 1.2 Tbps on an origin sized for the shield. It falls over in seconds.", he: "400 אלף צופים כפול 3 Mbps זה 1.2 Tbps על origin שגודלו מתאים ל-shield. הוא נופל תוך שניות." } },
        { label: { en: "Invalidate the playlists every 30 s with a cron job", he: "לעשות invalidation ל-playlists כל 30 שניות עם cron job" }, next: "s3", score: 4, feedback: { en: "It helps a little but viewers still lag up to 30 s; fix the policy instead of fighting it.", he: "זה עוזר קצת אבל הצופים עדיין מפגרים עד 30 שניות; צריך לתקן את המדיניות במקום להילחם בה." } }
      ]
    },
    s3: {
      text: { en: "Edge playlists are fresh again. New joiners start at the live edge, but viewers who were already 40 s behind are still 40 s behind. How do you bring them back without cutting the picture?", he: "ה-playlists ב-edge טריים שוב. מצטרפים חדשים מתחילים ב-live edge, אבל צופים שכבר היו 40 שניות מאחור עדיין 40 שניות מאחור. איך מחזירים אותם בלי לחתוך את התמונה?" },
      choices: [
        { label: { en: "Rely on the player's catch-up: playback rate up to 1.1x, and a jump to liveSyncPosition beyond liveMaxLatencyDuration (30 s)", he: "לסמוך על ה-catch-up של הנגן: playback rate עד 1.1x, וקפיצה ל-liveSyncPosition מעבר ל-liveMaxLatencyDuration (30 שניות)" }, next: "win", score: 10, feedback: { en: "Viewers over 30 s jump to the edge; the rest speed up slightly and converge within a few minutes.", he: "צופים שמעל 30 שניות קופצים ל-edge; השאר מאיצים קצת ומתכנסים תוך כמה דקות." } },
        { label: { en: "Ask everyone on social media to refresh", he: "לבקש מכולם ברשתות החברתיות לעשות refresh" }, next: "win", score: 3, feedback: { en: "It works for some, but players should self-correct; enable catch-up settings in the next release.", he: "זה עובד לחלק, אבל נגנים צריכים לתקן את עצמם; תפעיל הגדרות catch-up בגרסה הבאה." } }
      ]
    },
    win: { text: { en: "Latency p50 is back to 9 s and rebuffering under 0.5% by 21:15. Postmortem actions: separate CDN cache behaviors for playlists and segments in IaC with a test, an alert on edge playlist Age > 2x target duration, and a synthetic player in 3 regions measuring live latency.", he: "ה-latency החציוני חזר ל-9 שניות וה-rebuffering מתחת ל-0.5% עד 21:15. פעולות מה-postmortem: התנהגויות cache נפרדות ל-playlists ול-segments ב-IaC עם בדיקה, alert כשה-Age של playlist ב-edge עובר פי 2 מה-target duration, ונגן סינתטי ב-3 regions שמודד live latency." }, end: "win" },
    lose_restart: { text: { en: "The stream drops for 400k viewers for 40 s during the match, and when it returns, the CDN still serves stale playlists. Latency is unchanged.", he: "השידור נופל ל-400 אלף צופים ל-40 שניות באמצע המשחק, וכשהוא חוזר, ה-CDN עדיין מגיש playlists ישנים. ה-latency לא השתנה." }, end: "lose" },
    lose_origin: { text: { en: "The origin saturates its links within seconds; every viewer gets errors. You switch the CDN back, now with a full outage on the incident report.", he: "ה-origin חונק את הקווים שלו תוך שניות; כל הצופים מקבלים שגיאות. אתה מחזיר את ה-CDN, ועכשיו יש השבתה מלאה בדוח האירוע." }, end: "lose" }
  },
  lessons: ["media-live-sync", "cdn-production", "net-http-caching"]
});
