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
  analogy: {
    en: "Your internet line is a highway with eight lanes into the city and one lane out. Downloading is the rush hour going in: wide, fast, and helped by a warehouse (the CDN) on every corner. Uploading a 2 GB video is moving house on the single outbound lane: if a truck breaks down halfway, you don't want to drive everything back and start over - you want numbered boxes, so you only resend box 37.",
    he: "קו האינטרנט שלך הוא כביש עם שמונה נתיבים לתוך העיר ונתיב אחד החוצה. Download זה הפקק של הבוקר פנימה: רחב, מהיר, ועם מחסן (ה-CDN) בכל פינה. Upload של וידאו של 2 GB זה מעבר דירה בנתיב היחיד החוצה: אם משאית מתקלקלת באמצע, אתה לא רוצה להחזיר הכול ולהתחיל מחדש - אתה רוצה ארגזים ממוספרים, כדי לשלוח שוב רק את ארגז 37."
  },
  sections: [
    {
      h: { en: "Why upload is slower: asymmetric links", he: "למה upload איטי יותר: קווים א-סימטריים" },
      body: {
        en: `<p>Consumer access networks are built for people who mostly <em>consume</em>. The capacity split is decided by the technology and by the ISP's plan:</p>
<table>
<tr><th>Link</th><th>Typical plan (down / up)</th><th>Why</th></tr>
<tr><td>ADSL / VDSL</td><td>100 / 10-40 Mbps</td><td>The 'A' in ADSL literally means asymmetric: more copper frequencies go to downstream.</td></tr>
<tr><td>Cable (DOCSIS 3.0 / 3.1)</td><td>500-1000 / 20-50 Mbps</td><td>Upstream gets a narrow slice of the shared coax spectrum, shared by the whole neighbourhood.</td></tr>
<tr><td>Fiber (GPON / XGS-PON)</td><td>1000 / 100 Mbps, or symmetric 1000 / 1000</td><td>GPON is 2.5 / 1.25 Gbps per tree; the up cap is often a plan choice, not physics.</td></tr>
<tr><td>4G / 5G mobile</td><td>50-300 / 5-30 Mbps</td><td>The phone's radio has a fraction of the tower's transmit power, and the schedule favours downlink.</td></tr>
</table>
<p>Do the math for a creator uploading a 2 GB video (16,000 megabits): at 20 Mbps up that's <strong>800 s, about 13 minutes</strong>. Downloading the same file at 500 Mbps takes 32 s. A 13-minute single HTTP request will meet a laptop going to sleep, a Wi-Fi roam, a NAT mapping timeout or a phone switching from Wi-Fi to LTE.</p>
<p>Uploads also hit more server-side limits: Nginx's default <code>client_max_body_size</code> is 1 MB, load balancers have idle and request timeouts (AWS ALB idle timeout defaults to 60 s), API gateways cap bodies (API Gateway: 10 MB), and every proxy in the path buffers the body.</p>
<blockquote>💡 Real world: when a video platform says "upload failed at 97%", the root cause is almost always a single long-lived request with no way to resume. The fix is protocol design, not a bigger timeout.</blockquote>`,
        he: `<p>רשתות גישה ביתיות נבנו לאנשים שבעיקר <em>צורכים</em>. החלוקה בין download ל-upload נקבעת לפי הטכנולוגיה ולפי החבילה של ספק האינטרנט:</p>
<table>
<tr><th>קו</th><th>חבילה טיפוסית (down / up)</th><th>למה</th></tr>
<tr><td>ADSL / VDSL</td><td>100 / 10-40 Mbps</td><td>ה-A ב-ADSL זה ממש asymmetric: יותר תדרים על הנחושת הולכים ל-downstream.</td></tr>
<tr><td>כבלים (DOCSIS 3.0 / 3.1)</td><td>500-1000 / 20-50 Mbps</td><td>ה-upstream מקבל פרוסה צרה מהספקטרום של הכבל, שמשותפת לכל השכונה.</td></tr>
<tr><td>סיבים (GPON / XGS-PON)</td><td>1000 / 100 Mbps, או סימטרי 1000 / 1000</td><td>ב-GPON יש 2.5 / 1.25 Gbps לכל עץ; התקרה של ה-upload היא לרוב החלטה של החבילה, לא פיזיקה.</td></tr>
<tr><td>סלולר 4G / 5G</td><td>50-300 / 5-30 Mbps</td><td>לרדיו של הטלפון יש חלק קטן מעוצמת השידור של האנטנה, והתזמון מעדיף downlink.</td></tr>
</table>
<p>תעשה את החשבון ליוצר שמעלה וידאו של 2 GB (16,000 מגה-ביט): ב-20 Mbps זה <strong>800 שניות, בערך 13 דקות</strong>. להוריד את אותו קובץ ב-500 Mbps לוקח 32 שניות. בקשת HTTP אחת של 13 דקות תפגוש לפטופ שנכנס ל-sleep, מעבר בין נקודות Wi-Fi, timeout של NAT או טלפון שעובר מ-Wi-Fi ל-LTE.</p>
<p>העלאות גם נתקלות ביותר מגבלות בצד השרת: ב-Nginx ברירת המחדל של <code>client_max_body_size</code> היא 1 MB, ל-load balancers יש timeouts (ה-idle timeout של AWS ALB הוא 60 שניות כברירת מחדל), API gateways מגבילים גודל body (ב-API Gateway זה 10 MB), וכל proxy בדרך עושה buffer ל-body.</p>
<blockquote>💡 מהשטח: כשפלטפורמת וידאו אומרת "ההעלאה נכשלה ב-97%", הסיבה כמעט תמיד היא בקשה אחת ארוכה בלי דרך להמשיך מאיפה שנעצרה. הפתרון הוא תכנון פרוטוקול, לא timeout גדול יותר.</blockquote>`
      }
    },
    {
      h: { en: "TCP slow start and the bandwidth-delay product", he: "TCP slow start וה-bandwidth-delay product" },
      body: {
        en: `<p>Even on a fat link, one TCP connection doesn't start at full speed. <strong>Slow start</strong> begins with an initial congestion window of 10 segments (about 14.6 KB, RFC 6928) and roughly doubles it every round trip until it sees loss.</p>
<p>To fill a pipe you need a full <strong>bandwidth-delay product (BDP)</strong> of data in flight: <code>BDP = bandwidth x RTT</code>. At 100 Mbps and 80 ms RTT that's 100,000,000 / 8 x 0.08 = <strong>1 MB in flight</strong>. Reaching it from 14.6 KB takes about 6-7 round trips (~0.5 s) - fine for a 2 GB file, but it dominates small segment downloads and short uploads.</p>
<p>Loss hurts even more. The Mathis formula estimates a loss-limited TCP stream at roughly <code>MSS / (RTT x sqrt(p))</code>: with 1460-byte segments, 100 ms RTT and 1% loss, that's about <strong>1.2-1.4 Mbps</strong>, no matter how fast the line is. A lossy mobile uplink + a far-away server = a crawl.</p>
<ul>
<li><strong>Shorter RTT</strong> (an edge POP or a regional bucket near the user) makes the window grow faster and recover faster.</li>
<li><strong>Several parallel connections</strong> each run their own window, so 4-8 streams fill a long fat pipe that one stream can't.</li>
<li><strong>BBR</strong> congestion control (Linux <code>net.ipv4.tcp_congestion_control=bbr</code>) models bandwidth and RTT instead of reacting to every loss, and helps a lot on lossy long-distance paths. QUIC/HTTP/3 gives you similar per-connection control in user space.</li>
</ul>
<blockquote>💡 Real world: this is why <code>aws s3 cp</code> uploads with 10 concurrent requests by default and why download managers open 8 connections. It's not cheating; it's working around one TCP window.</blockquote>`,
        he: `<p>גם על קו רחב, connection אחד של TCP לא מתחיל במהירות מלאה. <strong>Slow start</strong> מתחיל עם congestion window התחלתי של 10 segments (בערך 14.6 KB, לפי RFC 6928), ומכפיל אותו בערך בכל round trip עד שהוא רואה loss.</p>
<p>כדי למלא את הצינור צריך שיהיה באוויר <strong>bandwidth-delay product (BDP)</strong> שלם של דאטה: <code>BDP = bandwidth x RTT</code>. ב-100 Mbps ו-RTT של 80 ms זה 100,000,000 / 8 x 0.08, כלומר <strong>1 MB באוויר</strong>. להגיע לזה מ-14.6 KB לוקח 6-7 round trips (בערך חצי שנייה) - זניח לקובץ של 2 GB, אבל זה שולט בהורדה של segments קטנים ובהעלאות קצרות.</p>
<p>Loss כואב עוד יותר. נוסחת Mathis מעריכה stream של TCP שמוגבל ב-loss בערך כ-<code>MSS / (RTT x sqrt(p))</code>: עם segments של 1460 bytes, RTT של 100 ms ו-1% loss, יוצא בערך <strong>1.2-1.4 Mbps</strong>, לא משנה כמה הקו מהיר. Uplink סלולרי עם loss ושרת רחוק זה זחילה.</p>
<ul>
<li><strong>RTT קצר יותר</strong> (POP של edge או bucket באזור קרוב למשתמש) גורם ל-window לגדול ולהתאושש מהר יותר.</li>
<li><strong>כמה connections במקביל</strong>: לכל אחד יש window משלו, אז 4-8 streams ממלאים צינור ארוך ורחב שאחד לבד לא ממלא.</li>
<li><strong>BBR</strong> בתור congestion control (ב-Linux: <code>net.ipv4.tcp_congestion_control=bbr</code>) ממדל bandwidth ו-RTT במקום להגיב לכל loss, ועוזר מאוד במסלולים ארוכים עם loss. QUIC ו-HTTP/3 נותנים שליטה דומה לכל connection ב-user space.</li>
</ul>
<blockquote>💡 מהשטח: בגלל זה <code>aws s3 cp</code> מעלה עם 10 בקשות במקביל כברירת מחדל, ומנהלי הורדות פותחים 8 connections. זה לא רמאות; זה עקיפה של ה-window של TCP אחד.</blockquote>`
      }
    },
    {
      h: { en: "Chunked, multipart and resumable uploads", he: "העלאות ב-chunks, multipart והעלאות שאפשר לחדש" },
      body: {
        en: `<p>The fix for long, fragile uploads is the same everywhere: <strong>split the file into parts, upload each part independently, retry only failed parts, then commit</strong>. Three real implementations:</p>
<p><strong>S3 multipart upload.</strong> <code>CreateMultipartUpload</code> returns an <code>UploadId</code>; you <code>UploadPart</code> parts numbered 1-10,000 (5 MiB to 5 GiB each, the last part can be smaller), in parallel and in any order; each returns an ETag; <code>CompleteMultipartUpload</code> with the list of part numbers + ETags assembles the object. AWS recommends it from about 100 MB. Max object size is now 48.8 TiB.</p>
<pre>aws s3api create-multipart-upload --bucket media-raw --key u/42/talk.mov
# {"UploadId": "VXBsb2FkIElE..."}
aws s3api upload-part --bucket media-raw --key u/42/talk.mov \\
  --part-number 1 --body part-001 --upload-id VXBsb2FkIElE...
# {"ETag": "\\"7778aef83f66abc1fa1e8477f296d394\\""}
aws s3api list-parts --bucket media-raw --key u/42/talk.mov --upload-id VXBsb2FkIElE...</pre>
<p><strong>tus</strong> is an open HTTP protocol for resumable uploads (used by Vimeo and Cloudflare Stream). <code>POST</code> with <code>Upload-Length</code> creates the upload and returns a <code>Location</code>; the client sends bytes with <code>PATCH</code> + <code>Upload-Offset</code>; after a disconnect, a <code>HEAD</code> returns the offset the server has, and the client continues from there.</p>
<pre>HEAD /files/24e533e0 HTTP/1.1
Tus-Resumable: 1.0.0

HTTP/1.1 200 OK
Upload-Offset: 70000000
Upload-Length: 2000000000</pre>
<p><strong>GCS resumable uploads</strong>: a POST with <code>uploadType=resumable</code> returns a session URI (valid for a week); you PUT chunks that are multiples of 256 KiB with <code>Content-Range</code>, and the server answers <code>308</code> with a <code>Range</code> header telling you what it has.</p>
<blockquote>⚠️ Production tip: abandoned multipart uploads keep their parts - invisible in the console, but billed. Add a lifecycle rule <code>AbortIncompleteMultipartUpload</code> with <code>DaysAfterInitiation: 7</code> on every upload bucket.</blockquote>`,
        he: `<p>הפתרון להעלאות ארוכות ושבירות זהה בכל מקום: <strong>לחלק את הקובץ לחלקים, להעלות כל חלק בנפרד, לנסות שוב רק חלקים שנכשלו, ובסוף לעשות commit</strong>. שלושה מימושים אמיתיים:</p>
<p><strong>S3 multipart upload.</strong> הקריאה <code>CreateMultipartUpload</code> מחזירה <code>UploadId</code>; אחר כך <code>UploadPart</code> לחלקים ממוספרים 1-10,000 (כל אחד בין 5 MiB ל-5 GiB, האחרון יכול להיות קטן יותר), במקביל ובכל סדר; כל חלק מחזיר ETag; ובסוף <code>CompleteMultipartUpload</code> עם רשימת המספרים וה-ETags מרכיב את האובייקט. AWS ממליצים על זה מסביבות 100 MB. הגודל המקסימלי של אובייקט היום הוא 48.8 TiB.</p>
<pre>aws s3api create-multipart-upload --bucket media-raw --key u/42/talk.mov
# {"UploadId": "VXBsb2FkIElE..."}
aws s3api upload-part --bucket media-raw --key u/42/talk.mov \\
  --part-number 1 --body part-001 --upload-id VXBsb2FkIElE...
# {"ETag": "\\"7778aef83f66abc1fa1e8477f296d394\\""}
aws s3api list-parts --bucket media-raw --key u/42/talk.mov --upload-id VXBsb2FkIElE...</pre>
<p><strong>tus</strong> הוא פרוטוקול HTTP פתוח להעלאות שאפשר לחדש (Vimeo ו-Cloudflare Stream משתמשים בו). <code>POST</code> עם <code>Upload-Length</code> יוצר את ההעלאה ומחזיר <code>Location</code>; הלקוח שולח bytes עם <code>PATCH</code> ו-<code>Upload-Offset</code>; אחרי ניתוק, <code>HEAD</code> מחזיר את ה-offset שכבר אצל השרת, והלקוח ממשיך משם.</p>
<pre>HEAD /files/24e533e0 HTTP/1.1
Tus-Resumable: 1.0.0

HTTP/1.1 200 OK
Upload-Offset: 70000000
Upload-Length: 2000000000</pre>
<p><strong>GCS resumable uploads</strong>: בקשת POST עם <code>uploadType=resumable</code> מחזירה session URI (תקף לשבוע); שולחים ב-PUT חלקים בכפולות של 256 KiB עם <code>Content-Range</code>, והשרת עונה <code>308</code> עם header של <code>Range</code> שאומר מה כבר הגיע.</p>
<blockquote>⚠️ טיפ לפרודקשן: multipart uploads נטושים משאירים את החלקים שלהם - לא רואים אותם ב-console, אבל משלמים עליהם. תוסיף lifecycle rule של <code>AbortIncompleteMultipartUpload</code> עם <code>DaysAfterInitiation: 7</code> לכל bucket של העלאות.</blockquote>`
      }
    },
    {
      h: { en: "Presigned URLs: keep the bytes off your servers", he: "Presigned URLs: להוציא את ה-bytes מהשרתים שלך" },
      body: {
        en: `<p>Never stream a 2 GB upload through your API Pods. The API should only <em>authorize</em>; the bytes go straight from the browser to object storage:</p>
<ol>
<li>Client: <code>POST /uploads {size, type}</code>.</li>
<li>API checks quota, file type and the user, creates the multipart upload, and returns one <strong>presigned URL per part</strong> (signed with SigV4, expiring in e.g. 1 hour).</li>
<li>Client PUTs parts directly to S3, 4-6 in parallel, retrying failed parts with backoff, and keeps progress (part number + ETag) in IndexedDB so a page refresh can resume.</li>
<li>Client calls <code>POST /uploads/{id}/complete</code>; the API completes the multipart upload and an S3 event starts processing.</li>
</ol>
<pre>import boto3
s3 = boto3.client("s3")
url = s3.generate_presigned_url(
    "upload_part",
    Params={"Bucket": "media-raw", "Key": key,
            "UploadId": upload_id, "PartNumber": n},
    ExpiresIn=3600)</pre>
<p>Your API now handles a few KB per upload instead of gigabytes; no timeouts, no proxy body limits, no autoscaling for upload bandwidth. The full journey (virus scan, processing, delivery) is in the <strong>flow-file-upload</strong> lesson, and the S3 mechanics in <strong>s3-deep</strong>.</p>
<blockquote>⚠️ Production tip: a presigned URL is a bearer token - anyone holding it can use it until it expires. Keep expiry short, bind the key to the user (<code>u/42/...</code>), and remember the URL can't outlive the credentials that signed it (with STS role credentials, a URL dies when the session does, even if you asked for 7 days).</blockquote>`,
        he: `<p>אף פעם לא להזרים upload של 2 GB דרך ה-Pods של ה-API. ה-API רק <em>מאשר</em>; ה-bytes עוברים ישר מהדפדפן ל-object storage:</p>
<ol>
<li>הלקוח שולח <code>POST /uploads {size, type}</code>.</li>
<li>ה-API בודק quota, סוג קובץ ומשתמש, פותח multipart upload, ומחזיר <strong>presigned URL לכל חלק</strong> (חתום ב-SigV4, תקף למשל לשעה).</li>
<li>הלקוח עושה PUT לחלקים ישירות ל-S3, 4-6 במקביל, מנסה שוב חלקים שנכשלו עם backoff, ושומר התקדמות (מספר חלק ו-ETag) ב-IndexedDB כדי ש-refresh של הדף יוכל להמשיך.</li>
<li>הלקוח קורא ל-<code>POST /uploads/{id}/complete</code>; ה-API סוגר את ה-multipart upload, ו-event של S3 מתחיל את העיבוד.</li>
</ol>
<pre>import boto3
s3 = boto3.client("s3")
url = s3.generate_presigned_url(
    "upload_part",
    Params={"Bucket": "media-raw", "Key": key,
            "UploadId": upload_id, "PartNumber": n},
    ExpiresIn=3600)</pre>
<p>עכשיו ה-API מטפל בכמה KB לכל העלאה במקום ב-gigabytes: אין timeouts, אין מגבלות body של proxy, ואין autoscaling בשביל רוחב פס של העלאות. המסע המלא (סריקת וירוסים, עיבוד, מסירה) נמצא בשיעור <strong>flow-file-upload</strong>, והמכניקה של S3 בשיעור <strong>s3-deep</strong>.</p>
<blockquote>⚠️ טיפ לפרודקשן: presigned URL הוא bearer token - מי שמחזיק אותו יכול להשתמש בו עד שהוא פג. תשאיר תוקף קצר, תקשור את ה-key למשתמש (<code>u/42/...</code>), ותזכור שה-URL לא יכול לחיות יותר מה-credentials שחתמו עליו (עם credentials של STS role, ה-URL מת כשה-session מת, גם אם ביקשת 7 ימים).</blockquote>`
      }
    },
    {
      h: { en: "Faster downloads, and who pays for the bytes", he: "הורדות מהירות יותר, ומי משלם על ה-bytes" },
      body: {
        en: `<p>Downloads have the wide lane, but you still have three levers:</p>
<ul>
<li><strong>Range requests</strong> (RFC 9110): <code>Range: bytes=0-1048575</code> returns <code>206 Partial Content</code> with a <code>Content-Range</code> header. This powers resume-after-disconnect, video seeking in a single MP4, and parallel downloads. A server that ignores Range answers <code>200</code> with the whole file - check for <code>Accept-Ranges: bytes</code>.</li>
<li><strong>Parallel chunks</strong>: split a large object into 8-16 ranges and fetch them on separate connections (<code>aria2c -x 8</code>, S3's <code>GetObject</code> with <code>PartNumber</code>, the AWS CRT client). Each connection has its own window, so you beat the single-stream limit.</li>
<li><strong>CDN</strong>: the edge POP is 5-20 ms from the user instead of 80-150 ms from your region, so slow start ramps up faster and losses recover faster - and popular files never touch your origin (see <strong>cdn-production</strong>). For uploads, S3 Transfer Acceleration plays the same trick in reverse: the client uploads to the nearest edge, which forwards over AWS's backbone.</li>
</ul>
<p><strong>The money is asymmetric too.</strong> Cloud providers charge nothing for data coming in (ingress) and charge for data going out to the internet (egress): on AWS, roughly $0.09/GB for the first 10 TB a month in most regions, falling with volume; CDN egress is usually cheaper per GB, and some providers (Cloudflare R2) charge no egress at all. Depends on provider and contract. A video site serving 500 TB/month pays tens of thousands of dollars in egress - which is why CDN hit ratio and efficient codecs are a finance topic (<strong>cloud-data-transfer-costs</strong>).</p>
<blockquote>💡 Real world: uploads are cheap but slow and fragile; downloads are fast but cost money per byte. Design uploads for <em>resilience</em> and downloads for <em>cache hit ratio</em>.</blockquote>`,
        he: `<p>להורדות יש את הנתיב הרחב, אבל עדיין יש לך שלושה מנופים:</p>
<ul>
<li><strong>Range requests</strong> (RFC 9110): <code>Range: bytes=0-1048575</code> מחזיר <code>206 Partial Content</code> עם header של <code>Content-Range</code>. זה מה שמאפשר להמשיך הורדה אחרי ניתוק, לקפוץ בווידאו בתוך MP4 אחד, ולהוריד במקביל. שרת שמתעלם מ-Range עונה <code>200</code> עם כל הקובץ - תבדוק שיש <code>Accept-Ranges: bytes</code>.</li>
<li><strong>Chunks במקביל</strong>: לחלק אובייקט גדול ל-8-16 טווחים ולהביא כל אחד על connection נפרד (<code>aria2c -x 8</code>, <code>GetObject</code> של S3 עם <code>PartNumber</code>, ה-CRT client של AWS). לכל connection יש window משלו, אז עוקפים את המגבלה של stream יחיד.</li>
<li><strong>CDN</strong>: ה-POP של ה-edge נמצא 5-20 ms מהמשתמש במקום 80-150 ms מה-region שלך, אז slow start עולה מהר יותר ו-loss מתאושש מהר יותר - וקבצים פופולריים לא נוגעים ב-origin בכלל (ראה <strong>cdn-production</strong>). בהעלאות, S3 Transfer Acceleration עושה את אותו טריק הפוך: הלקוח מעלה ל-edge הקרוב, וה-edge מעביר על ה-backbone של AWS.</li>
</ul>
<p><strong>גם הכסף א-סימטרי.</strong> ספקי ענן לא גובים כלום על דאטה שנכנס (ingress) וגובים על דאטה שיוצא לאינטרנט (egress): ב-AWS בערך $0.09 ל-GB עבור 10 ה-TB הראשונים בחודש ברוב ה-regions, ויורד עם הנפח; egress של CDN בדרך כלל זול יותר ל-GB, ויש ספקים (Cloudflare R2) שלא גובים egress בכלל. תלוי בספק ובחוזה. אתר וידאו שמגיש 500 TB בחודש משלם עשרות אלפי דולרים על egress - ולכן hit ratio של ה-CDN ו-codecs יעילים הם נושא של כספים (<strong>cloud-data-transfer-costs</strong>).</p>
<blockquote>💡 מהשטח: העלאות זולות אבל איטיות ושבירות; הורדות מהירות אבל עולות כסף על כל byte. מתכננים העלאות ל-<em>עמידות</em>, והורדות ל-<em>cache hit ratio</em>.</blockquote>`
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
  analogy: {
    en: "A codec is a language and a container is an envelope. You can write the same letter in English or Hebrew (H.264 or AV1) and mail it in a big envelope or a padded one (MP4 or TS). Compression is like a flipbook where only page 1 is fully drawn, and every other page says 'same as before, but the ball moved 2 cm left' - until the next fully drawn page, the keyframe.",
    he: "Codec הוא שפה ו-container הוא מעטפה. אפשר לכתוב אותו מכתב באנגלית או בעברית (H.264 או AV1) ולשלוח אותו במעטפה רגילה או מרופדת (MP4 או TS). הדחיסה היא כמו ספר דפדוף שרק העמוד הראשון בו מצויר במלואו, וכל עמוד אחר אומר 'כמו קודם, רק שהכדור זז 2 ס״מ שמאלה' - עד העמוד המצויר הבא, ה-keyframe."
  },
  sections: [
    {
      h: { en: "Why compression: the raw numbers", he: "למה דחיסה: המספרים הגולמיים" },
      body: {
        en: `<p>Raw 1080p at 30 frames per second, 8-bit, 4:2:0 chroma subsampling, is 1920 x 1080 x 1.5 bytes = <strong>3.1 MB per frame</strong>, 93 MB/s, about <strong>750 Mbps</strong>. An hour is 335 GB. A good H.264 encode of the same hour looks nearly identical at <strong>5 Mbps</strong> (2.25 GB) - about 150x smaller.</p>
<p>The vocabulary you need:</p>
<ul>
<li><strong>Resolution</strong>: pixels per frame (1920x1080, 1280x720, 3840x2160 for 4K).</li>
<li><strong>Frame rate</strong>: 24 (film), 25/50 (Europe, Israel broadcast), 29.97/30/60 (US, gaming). <code>30000/1001</code> in ffprobe is 29.97.</li>
<li><strong>Bitrate</strong>: bits per second of the compressed stream. File size = bitrate x duration. This is what your users' bandwidth and your CDN bill see.</li>
<li><strong>Rate control</strong>: CBR (constant, for live and broadcast), VBR (varies with complexity), CRF (constant <em>quality</em>, x264 default 23; lower = better and bigger). For streaming you usually use capped CRF or VBR with <code>-maxrate</code>/<code>-bufsize</code> so a fast action scene can't blow past the viewer's bandwidth.</li>
</ul>
<blockquote>💡 Real world: a talking-head lecture at 720p looks great at 1.5 Mbps; a football match at the same resolution needs 3-4 Mbps. Content complexity, not resolution, drives the bitrate you need - which is why large platforms do per-title (and per-scene) encoding.</blockquote>`,
        he: `<p>1080p גולמי ב-30 פריימים לשנייה, 8-bit עם chroma subsampling של 4:2:0, זה 1920 x 1080 x 1.5 bytes, כלומר <strong>3.1 MB לפריים</strong>, 93 MB לשנייה, בערך <strong>750 Mbps</strong>. שעה זה 335 GB. קידוד H.264 טוב של אותה שעה נראה כמעט זהה ב-<strong>5 Mbps</strong> (2.25 GB) - בערך פי 150 פחות.</p>
<p>אוצר המילים שצריך:</p>
<ul>
<li><strong>Resolution</strong>: פיקסלים בפריים (1920x1080, 1280x720, 3840x2160 ל-4K).</li>
<li><strong>Frame rate</strong>: 24 (קולנוע), 25/50 (אירופה, שידורים בישראל), 29.97/30/60 (ארה״ב, גיימינג). כש-ffprobe מראה <code>30000/1001</code>, זה 29.97.</li>
<li><strong>Bitrate</strong>: ביטים לשנייה של ה-stream הדחוס. גודל קובץ = bitrate כפול משך. זה מה שרוחב הפס של המשתמשים וחשבון ה-CDN שלך רואים.</li>
<li><strong>Rate control</strong>: CBR (קבוע, ל-live ולשידור), VBR (משתנה לפי מורכבות), CRF (<em>איכות</em> קבועה, ב-x264 ברירת המחדל היא 23; נמוך יותר = טוב וגדול יותר). ל-streaming משתמשים בדרך כלל ב-CRF עם תקרה או ב-VBR עם <code>-maxrate</code> ו-<code>-bufsize</code>, כדי שסצנת אקשן לא תעבור את רוחב הפס של הצופה.</li>
</ul>
<blockquote>💡 מהשטח: הרצאה של ראש מדבר ב-720p נראית מצוין ב-1.5 Mbps; משחק כדורגל באותה רזולוציה צריך 3-4 Mbps. מה שקובע את ה-bitrate הוא מורכבות התוכן, לא הרזולוציה - ולכן פלטפורמות גדולות עושות encoding לכל כותר (ואפילו לכל סצנה).</blockquote>`
      }
    },
    {
      h: { en: "Codecs and containers: what plays where", he: "Codecs ו-containers: מה מתנגן איפה" },
      body: {
        en: `<table>
<tr><th>Video codec</th><th>Efficiency vs H.264</th><th>Where it plays</th><th>Catch</th></tr>
<tr><td>H.264 / AVC</td><td>baseline</td><td>Everywhere, hardware decode on every device since ~2010</td><td>The safe default; always keep an H.264 rendition</td></tr>
<tr><td>H.265 / HEVC</td><td>~30-50% smaller</td><td>Apple devices, smart TVs, Chrome/Edge where the hardware decodes it</td><td>Messy patent pools and royalties</td></tr>
<tr><td>VP9</td><td>~30-40% smaller</td><td>Chrome, Firefox, Android; YouTube's workhorse</td><td>Weaker on older Apple hardware</td></tr>
<tr><td>AV1</td><td>~30% smaller than HEVC/VP9</td><td>Modern browsers; hardware decode on recent phones, GPUs and TVs</td><td>Royalty-free, but encoding is CPU-expensive (use SVT-AV1)</td></tr>
</table>
<p><strong>Audio codecs</strong>: AAC-LC (the default in MP4/HLS, 128 kbps stereo is plenty), Opus (WebRTC and WebM, excellent at low bitrates like 32-64 kbps for speech), MP3 (legacy radio streams), AC-3/E-AC-3 (Dolby surround for TVs).</p>
<p><strong>Containers</strong> hold the tracks plus timing (timestamps) and metadata:</p>
<ul>
<li><strong>MP4</strong> (ISO BMFF): the index (<code>moov</code> box) is at the end by default; for web playback move it to the front with <code>-movflags +faststart</code> or the player must fetch the end of the file first.</li>
<li><strong>Fragmented MP4 (fMP4)</strong>: an init segment, then repeating <code>moof</code>+<code>mdat</code> fragments. This is what CMAF, modern HLS and DASH use.</li>
<li><strong>MPEG-TS</strong>: 188-byte packets from the broadcast world, robust to loss; classic HLS used <code>.ts</code> segments.</li>
<li><strong>WebM / MKV</strong>: VP9/AV1 + Opus, common for browser and archive use.</li>
</ul>
<p>Codec strings tell the player exactly what to expect: <code>avc1.640028</code> = H.264 High profile level 4.0, <code>mp4a.40.2</code> = AAC-LC, <code>av01.0.08M.08</code> = AV1 Main 8-bit.</p>
<blockquote>⚠️ Production tip: "the video plays on my Mac but is black on Windows Firefox" is nearly always a codec/profile mismatch, not a bug in your player. Test with <code>MediaSource.isTypeSupported('video/mp4; codecs="hvc1.1.6.L120.90"')</code> and ship a fallback rendition.</blockquote>`,
        he: `<table>
<tr><th>Video codec</th><th>יעילות מול H.264</th><th>איפה מתנגן</th><th>הקאץ'</th></tr>
<tr><td>H.264 / AVC</td><td>נקודת הבסיס</td><td>בכל מקום, hardware decode בכל מכשיר מאז 2010 בערך</td><td>ברירת המחדל הבטוחה; תמיד להשאיר rendition של H.264</td></tr>
<tr><td>H.265 / HEVC</td><td>קטן בערך ב-30-50%</td><td>מכשירי Apple, טלוויזיות חכמות, Chrome ו-Edge כשהחומרה מפענחת</td><td>מאגרי פטנטים ותמלוגים מסובכים</td></tr>
<tr><td>VP9</td><td>קטן בערך ב-30-40%</td><td>Chrome, Firefox, Android; סוס העבודה של YouTube</td><td>חלש יותר על חומרה ישנה של Apple</td></tr>
<tr><td>AV1</td><td>קטן בערך ב-30% מ-HEVC ו-VP9</td><td>דפדפנים מודרניים; hardware decode בטלפונים, GPUs וטלוויזיות חדשים</td><td>בלי תמלוגים, אבל ה-encoding יקר ב-CPU (משתמשים ב-SVT-AV1)</td></tr>
</table>
<p><strong>Codecs של אודיו</strong>: AAC-LC (ברירת המחדל ב-MP4 וב-HLS, 128 kbps סטריאו זה מספיק), Opus (ב-WebRTC וב-WebM, מצוין ב-bitrates נמוכים כמו 32-64 kbps לדיבור), MP3 (streams ישנים של רדיו), AC-3 ו-E-AC-3 (סראונד של Dolby לטלוויזיות).</p>
<p><strong>Containers</strong> מחזיקים את ה-tracks ועוד תזמון (timestamps) ו-metadata:</p>
<ul>
<li><strong>MP4</strong> (ISO BMFF): האינדקס (ה-box של <code>moov</code>) נמצא בסוף כברירת מחדל; לניגון ב-web מעבירים אותו להתחלה עם <code>-movflags +faststart</code>, אחרת הנגן צריך להביא קודם את סוף הקובץ.</li>
<li><strong>Fragmented MP4 (fMP4)</strong>: init segment, ואחריו fragments של <code>moof</code> ו-<code>mdat</code> שחוזרים על עצמם. זה מה ש-CMAF, HLS מודרני ו-DASH משתמשים בו.</li>
<li><strong>MPEG-TS</strong>: packets של 188 bytes מעולם השידורים, עמיד ל-loss; HLS הקלאסי השתמש ב-segments של <code>.ts</code>.</li>
<li><strong>WebM / MKV</strong>: VP9 או AV1 עם Opus, נפוץ בדפדפנים ובארכיונים.</li>
</ul>
<p>Codec strings אומרים לנגן בדיוק למה לצפות: <code>avc1.640028</code> זה H.264 בפרופיל High רמה 4.0, <code>mp4a.40.2</code> זה AAC-LC, ו-<code>av01.0.08M.08</code> זה AV1 Main ב-8-bit.</p>
<blockquote>⚠️ טיפ לפרודקשן: "הווידאו מתנגן אצלי על Mac אבל שחור ב-Firefox על Windows" זה כמעט תמיד חוסר התאמה של codec או profile, לא באג בנגן. תבדוק עם <code>MediaSource.isTypeSupported('video/mp4; codecs="hvc1.1.6.L120.90"')</code> ותספק rendition חלופי.</blockquote>`
      }
    },
    {
      h: { en: "Frames, GOPs and keyframes", he: "Frames, GOPs ו-keyframes" },
      body: {
        en: `<p>Encoders produce three kinds of frames:</p>
<ul>
<li><strong>I-frame (keyframe)</strong>: a complete picture, decodable alone. Biggest.</li>
<li><strong>P-frame</strong>: differences from previous frames (motion vectors + residuals).</li>
<li><strong>B-frame</strong>: differences from previous <em>and</em> future frames. Smallest, but adds encoding delay - live low-latency encoders often disable them.</li>
</ul>
<p>A <strong>GOP</strong> (group of pictures) runs from one keyframe to the next. The GOP length is the most important setting for streaming because <strong>you can only start decoding, seek precisely, cut a segment or switch bitrate at a keyframe</strong>:</p>
<ul>
<li>Streaming standard: a keyframe every <strong>2 seconds</strong> (<code>-g 60</code> at 30 fps), and segments that are a whole multiple of the GOP (2, 4 or 6 s).</li>
<li><strong>Closed GOP</strong> + fixed interval + <code>-sc_threshold 0</code> (no extra keyframes on scene cuts) on <em>every</em> rendition, so keyframes line up at the same timestamps across 1080p, 720p and 480p. Otherwise the player can't switch quality cleanly.</li>
<li>Longer GOPs compress better (fewer big I-frames) but make seeking and joining slower. Live streams with a 10 s GOP make every new viewer wait up to 10 s for a picture.</li>
</ul>
<pre>$ ffprobe -v error -select_streams v:0 -show_frames \\
    -show_entries frame=pict_type,pts_time -of csv in.mp4 | head
frame,0.000000,I
frame,0.033367,B
frame,0.066733,B
frame,0.100100,P
...</pre>
<blockquote>💡 Real world: a "the stream freezes for a second every time quality changes" bug is almost always misaligned keyframes between renditions, not network trouble.</blockquote>`,
        he: `<p>Encoders מייצרים שלושה סוגי פריימים:</p>
<ul>
<li><strong>I-frame (keyframe)</strong>: תמונה שלמה, אפשר לפענח אותה לבד. הכי גדול.</li>
<li><strong>P-frame</strong>: הבדלים מפריימים קודמים (motion vectors ושאריות).</li>
<li><strong>B-frame</strong>: הבדלים מפריימים קודמים <em>וגם</em> עתידיים. הכי קטן, אבל מוסיף השהיה ב-encoding - encoders של live עם latency נמוך מבטלים אותם הרבה פעמים.</li>
</ul>
<p><strong>GOP</strong> (group of pictures) נמשך מ-keyframe אחד לבא אחריו. אורך ה-GOP הוא ההגדרה הכי חשובה ל-streaming, כי <strong>אפשר להתחיל לפענח, לקפוץ במדויק, לחתוך segment או להחליף bitrate רק על keyframe</strong>:</p>
<ul>
<li>הסטנדרט ב-streaming: keyframe כל <strong>2 שניות</strong> (<code>-g 60</code> ב-30 fps), ו-segments שהם כפולה שלמה של ה-GOP (2, 4 או 6 שניות).</li>
<li><strong>Closed GOP</strong>, אינטרוול קבוע ו-<code>-sc_threshold 0</code> (בלי keyframes נוספים בחילופי סצנה) ב-<em>כל</em> rendition, כדי שה-keyframes יפלו על אותם timestamps ב-1080p, 720p ו-480p. אחרת הנגן לא יכול להחליף איכות בצורה נקייה.</li>
<li>GOPs ארוכים דוחסים טוב יותר (פחות I-frames גדולים), אבל מאטים קפיצות והצטרפות. ב-live stream עם GOP של 10 שניות, כל צופה חדש מחכה עד 10 שניות לתמונה.</li>
</ul>
<pre>$ ffprobe -v error -select_streams v:0 -show_frames \\
    -show_entries frame=pict_type,pts_time -of csv in.mp4 | head
frame,0.000000,I
frame,0.033367,B
frame,0.066733,B
frame,0.100100,P
...</pre>
<blockquote>💡 מהשטח: באג של "ה-stream קופא לשנייה בכל פעם שהאיכות מתחלפת" הוא כמעט תמיד keyframes לא מיושרים בין ה-renditions, לא בעיית רשת.</blockquote>`
      }
    },
    {
      h: { en: "The transcoding pipeline with real ffmpeg", he: "ה-pipeline של transcoding עם ffmpeg אמיתי" },
      body: {
        en: `<p>Users upload anything: a 4K HEVC iPhone clip, a 30 GB ProRes file, a screen recording at a weird frame rate. The pipeline normalizes it into a known <strong>ladder</strong>:</p>
<pre>upload -> raw bucket -> S3 event -> queue -> transcode workers -> packager -> output bucket -> CDN
                                    (one job per rendition, or per 10-30 s chunk in parallel)</pre>
<p>1. Inspect the input:</p>
<pre>$ ffprobe -v error -show_entries stream=codec_name,width,height,r_frame_rate,bit_rate \\
    -of default=nw=1 upload.mov
codec_name=hevc
width=3840
height=2160
r_frame_rate=30000/1001
bit_rate=48213874
codec_name=aac</pre>
<p>2. Encode one rendition with streaming-friendly settings (fixed 2 s GOP, capped bitrate):</p>
<pre>ffmpeg -i upload.mov -vf scale=-2:720 -r 30 \\
  -c:v libx264 -preset medium -profile:v high -crf 21 \\
  -maxrate 3000k -bufsize 6000k \\
  -g 60 -keyint_min 60 -sc_threshold 0 \\
  -c:a aac -b:a 128k -ac 2 \\
  -movflags +faststart 720p.mp4</pre>
<p>3. AV1 for the bandwidth-hungry top of the ladder (slow, so run it async): <code>ffmpeg -i upload.mov -c:v libsvtav1 -preset 6 -crf 32 -g 60 -c:a libopus -b:a 96k 1080p.webm</code></p>
<p>4. Package into HLS with fMP4 segments: <code>ffmpeg -i 720p.mp4 -c copy -f hls -hls_time 6 -hls_playlist_type vod -hls_segment_type fmp4 -hls_segment_filename '720p_%03d.m4s' 720p.m3u8</code></p>
<p>Scaling the work: transcoding is CPU-bound and embarrassingly parallel. Large platforms split a video into chunks at keyframes, encode chunks on many workers (Spot/preemptible instances are ideal - a lost chunk is just retried), and stitch. Managed options: AWS Elemental MediaConvert, Google Transcoder API, Mux, Cloudflare Stream. GPUs (NVENC) are much faster for live and high volume, at some quality cost per bit.</p>
<blockquote>⚠️ Production tip: treat every upload as hostile. Run ffmpeg/ffprobe in a sandbox with CPU, memory and time limits, never with network access; malformed files have triggered decoder CVEs, and a "10 MB" file can declare a 100,000-frame 16K stream.</blockquote>`,
        he: `<p>משתמשים מעלים הכול: קליפ 4K ב-HEVC מאייפון, קובץ ProRes של 30 GB, הקלטת מסך ב-frame rate מוזר. ה-pipeline מנרמל את זה ל<strong>סולם</strong> (ladder) ידוע:</p>
<pre>upload -> raw bucket -> S3 event -> queue -> transcode workers -> packager -> output bucket -> CDN
                                    (one job per rendition, or per 10-30 s chunk in parallel)</pre>
<p>1. לבדוק את הקלט:</p>
<pre>$ ffprobe -v error -show_entries stream=codec_name,width,height,r_frame_rate,bit_rate \\
    -of default=nw=1 upload.mov
codec_name=hevc
width=3840
height=2160
r_frame_rate=30000/1001
bit_rate=48213874
codec_name=aac</pre>
<p>2. לקודד rendition אחד עם הגדרות שמתאימות ל-streaming (GOP קבוע של 2 שניות, bitrate עם תקרה):</p>
<pre>ffmpeg -i upload.mov -vf scale=-2:720 -r 30 \\
  -c:v libx264 -preset medium -profile:v high -crf 21 \\
  -maxrate 3000k -bufsize 6000k \\
  -g 60 -keyint_min 60 -sc_threshold 0 \\
  -c:a aac -b:a 128k -ac 2 \\
  -movflags +faststart 720p.mp4</pre>
<p>3. AV1 לראש הסולם, שם רוחב הפס הכי יקר (איטי, אז מריצים אסינכרונית):</p>
<pre>ffmpeg -i upload.mov -c:v libsvtav1 -preset 6 -crf 32 -g 60 -c:a libopus -b:a 96k 1080p.webm</pre>
<p>4. לארוז ל-HLS עם segments של fMP4:</p>
<pre>ffmpeg -i 720p.mp4 -c copy -f hls -hls_time 6 -hls_playlist_type vod -hls_segment_type fmp4 -hls_segment_filename '720p_%03d.m4s' 720p.m3u8</pre>
<p>איך עושים לזה scale: transcoding חסום ב-CPU ומקבילי לגמרי. פלטפורמות גדולות חותכות וידאו ל-chunks על keyframes, מקודדות chunks על הרבה workers (מכונות Spot או preemptible מתאימות בדיוק - chunk שאבד פשוט רץ שוב), ומחברות בחזרה. אפשרויות מנוהלות: AWS Elemental MediaConvert, Google Transcoder API, Mux, Cloudflare Stream. GPUs (NVENC) מהירים בהרבה ל-live ולנפחים גדולים, במחיר של קצת איכות לכל ביט.</p>
<blockquote>⚠️ טיפ לפרודקשן: תתייחס לכל העלאה כעוינת. תריץ ffmpeg ו-ffprobe ב-sandbox עם מגבלות CPU, זיכרון וזמן, ובלי גישה לרשת; קבצים פגומים כבר הפעילו CVEs ב-decoders, וקובץ "של 10 MB" יכול להצהיר על stream של 16K עם 100,000 פריימים.</blockquote>`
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
  analogy: {
    en: "VOD is a library of comic books printed in several paper qualities. Each reader takes the book from the shelf and reads at their own pace: one is on page 3, another on page 40. If a reader's table is small (bad network), the librarian hands over the next page on cheaper paper - same story, lower quality - so the reading never stops.",
    he: "VOD זו ספרייה של חוברות קומיקס שהודפסו בכמה איכויות נייר. כל קורא לוקח את החוברת מהמדף וקורא בקצב שלו: אחד בעמוד 3, אחר בעמוד 40. אם השולחן של קורא קטן (רשת גרועה), הספרן נותן לו את העמוד הבא על נייר זול יותר - אותו סיפור, איכות נמוכה יותר - כדי שהקריאה לא תיעצר."
  },
  sections: [
    {
      h: { en: "Segments + manifest: streaming over plain HTTP", he: "Segments ו-manifest: streaming על HTTP רגיל" },
      body: {
        en: `<p>Old streaming (RTMP, RTSP) kept a stateful connection per viewer to a special media server. <strong>HTTP adaptive streaming</strong> replaced that with ordinary files, so any web server and any CDN can deliver video:</p>
<ul>
<li><strong>HLS</strong> (HTTP Live Streaming, Apple, RFC 8216): text playlists (<code>.m3u8</code>), segments in fMP4 (<code>.m4s</code>) or MPEG-TS. Native in Safari and on every Apple device; elsewhere via hls.js.</li>
<li><strong>MPEG-DASH</strong> (ISO/IEC 23009-1): an XML manifest (<code>.mpd</code>), segments in fMP4. Used by YouTube, Netflix and most smart TVs; in browsers via dash.js or Shaka Player.</li>
<li><strong>CMAF</strong>: a common fMP4 segment format, so you encode and store segments <em>once</em> and publish both an HLS and a DASH manifest pointing at them. That halves storage and doubles CDN hit ratio compared with separate TS + MP4 copies.</li>
</ul>
<p>A <strong>multivariant (master) playlist</strong> lists the renditions:</p>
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
<p>Each <strong>media playlist</strong> lists the segments of one rendition:</p>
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
<p><code>#EXT-X-ENDLIST</code> says "this is complete, nothing more will be added" - that's what makes it VOD. <code>EXT-X-MAP</code> points to the fMP4 init segment (codec config) that the player fetches once.</p>`,
        he: `<p>Streaming ישן (RTMP, RTSP) החזיק connection עם state לכל צופה מול שרת מדיה מיוחד. <strong>HTTP adaptive streaming</strong> החליף את זה בקבצים רגילים, כך שכל web server וכל CDN יכולים להגיש וידאו:</p>
<ul>
<li><strong>HLS</strong> (HTTP Live Streaming של Apple, RFC 8216): playlists טקסטואליים (<code>.m3u8</code>), ו-segments ב-fMP4 (<code>.m4s</code>) או ב-MPEG-TS. נתמך מובנה ב-Safari ובכל מכשיר של Apple; בשאר המקומות דרך hls.js.</li>
<li><strong>MPEG-DASH</strong> (ISO/IEC 23009-1): manifest ב-XML (<code>.mpd</code>), ו-segments ב-fMP4. YouTube, Netflix ורוב הטלוויזיות החכמות משתמשים בו; בדפדפנים דרך dash.js או Shaka Player.</li>
<li><strong>CMAF</strong>: פורמט segment משותף של fMP4, כך שמקודדים ושומרים segments <em>פעם אחת</em> ומפרסמים גם manifest של HLS וגם של DASH שמצביעים עליהם. זה חוסך חצי מה-storage ומכפיל את ה-hit ratio ב-CDN לעומת עותקים נפרדים של TS ו-MP4.</li>
</ul>
<p><strong>Multivariant playlist</strong> (ה-master) מפרט את ה-renditions:</p>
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
<p>כל <strong>media playlist</strong> מפרט את ה-segments של rendition אחד:</p>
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
<p>התגית <code>#EXT-X-ENDLIST</code> אומרת "זה שלם, לא יתווסף כלום" - זה מה שהופך את זה ל-VOD. <code>EXT-X-MAP</code> מצביע על ה-init segment של fMP4 (הגדרות ה-codec), שהנגן מביא פעם אחת.</p>`
      }
    },
    {
      h: { en: "ABR: the ladder and how the player climbs it", he: "ABR: הסולם ואיך הנגן מטפס עליו" },
      body: {
        en: `<p><strong>Adaptive bitrate (ABR)</strong> means the player, not the server, picks a rendition for every segment. A typical H.264 ladder:</p>
<table>
<tr><th>Rendition</th><th>Video bitrate</th><th>Who gets it</th></tr>
<tr><td>1080p30</td><td>4.5-6 Mbps</td><td>Fiber, good Wi-Fi, TV</td></tr>
<tr><td>720p30</td><td>2.5-3 Mbps</td><td>Most laptops and phones</td></tr>
<tr><td>480p</td><td>1-1.2 Mbps</td><td>Weak 4G, busy Wi-Fi</td></tr>
<tr><td>360p</td><td>0.6-0.8 Mbps</td><td>Startup and bad networks</td></tr>
<tr><td>240p / audio-only</td><td>0.3 Mbps / 64-128 kbps</td><td>Last resort; never stall</td></tr>
</table>
<p>How the player decides:</p>
<ul>
<li><strong>Throughput-based</strong>: measure how fast recent segments downloaded (bytes / time, smoothed with an EWMA), pick the highest rendition whose BANDWIDTH is below ~70-80% of it.</li>
<li><strong>Buffer-based</strong> (BOLA in dash.js): with a full buffer (say 30 s ahead) be greedy; as the buffer drains toward a few seconds, step down fast. Production players combine both.</li>
<li><strong>Startup</strong>: begin low (or at a remembered estimate) so the first frame shows in under 1-2 s, then climb.</li>
</ul>
<p>The quality-of-experience metrics everyone tracks: <strong>startup time</strong>, <strong>rebuffering ratio</strong> (stall time / watch time; target well under 1%), <strong>average bitrate</strong>, and <strong>exits before video start</strong>.</p>
<blockquote>💡 Real world: switching down costs nothing visible but a slightly softer picture; a stall makes people leave. Every ABR algorithm is tuned to prefer a lower quality over a spinner.</blockquote>`,
        he: `<p><strong>Adaptive bitrate (ABR)</strong> אומר שהנגן, לא השרת, בוחר rendition לכל segment. סולם H.264 טיפוסי:</p>
<table>
<tr><th>Rendition</th><th>Bitrate של וידאו</th><th>מי מקבל אותו</th></tr>
<tr><td>1080p30</td><td>4.5-6 Mbps</td><td>סיבים, Wi-Fi טוב, טלוויזיה</td></tr>
<tr><td>720p30</td><td>2.5-3 Mbps</td><td>רוב הלפטופים והטלפונים</td></tr>
<tr><td>480p</td><td>1-1.2 Mbps</td><td>4G חלש, Wi-Fi עמוס</td></tr>
<tr><td>360p</td><td>0.6-0.8 Mbps</td><td>התחלת ניגון ורשתות גרועות</td></tr>
<tr><td>240p או אודיו בלבד</td><td>0.3 Mbps או 64-128 kbps</td><td>מוצא אחרון; רק לא לעצור</td></tr>
</table>
<p>איך הנגן מחליט:</p>
<ul>
<li><strong>לפי throughput</strong>: מודד כמה מהר ה-segments האחרונים ירדו (bytes חלקי זמן, מוחלק עם EWMA), ובוחר את ה-rendition הכי גבוה שה-BANDWIDTH שלו מתחת ל-70-80% מזה.</li>
<li><strong>לפי buffer</strong> (BOLA ב-dash.js): כשה-buffer מלא (נגיד 30 שניות קדימה) אפשר להיות חמדן; כשהוא מתרוקן לכמה שניות, יורדים מהר. נגנים בפרודקשן משלבים את שתי השיטות.</li>
<li><strong>התחלה</strong>: מתחילים נמוך (או מהערכה ששמורה מהפעם הקודמת) כדי שהפריים הראשון יופיע תוך פחות מ-1-2 שניות, ואז מטפסים.</li>
</ul>
<p>מטריקות ה-QoE שכולם עוקבים אחריהן: <strong>startup time</strong>, <strong>rebuffering ratio</strong> (זמן תקיעה חלקי זמן צפייה; היעד הרבה מתחת ל-1%), <strong>bitrate ממוצע</strong>, ו-<strong>exits before video start</strong>.</p>
<blockquote>💡 מהשטח: ירידה באיכות לא עולה כלום חוץ מתמונה קצת פחות חדה; תקיעה גורמת לאנשים לעזוב. כל אלגוריתם ABR מכוון להעדיף איכות נמוכה יותר על פני ספינר.</blockquote>`
      }
    },
    {
      h: { en: "Players: Safari native, hls.js and MSE", he: "נגנים: Safari מובנה, hls.js ו-MSE" },
      body: {
        en: `<p>Safari (and iOS) play HLS natively: set <code>video.src</code> to the <code>.m3u8</code>. Chrome, Firefox and Edge don't; a JavaScript player downloads the playlists and segments itself and feeds the bytes to the <code>&lt;video&gt;</code> element through <strong>Media Source Extensions (MSE)</strong>.</p>
<pre>&lt;video id="v" controls playsinline&gt;&lt;/video&gt;
&lt;script src="https://cdn.jsdelivr.net/npm/hls.js@1"&gt;&lt;/script&gt;
&lt;script&gt;
  const video = document.getElementById('v');
  const src = 'https://cdn.example.com/v/42/master.m3u8';
  if (video.canPlayType('application/vnd.apple.mpegurl')) {
    video.src = src;                       // Safari / iOS: native HLS
  } else if (Hls.isSupported()) {
    const hls = new Hls({ maxBufferLength: 30 });
    hls.loadSource(src);
    hls.attachMedia(video);
    hls.on(Hls.Events.LEVEL_SWITCHED, (e, d) =&gt; console.log('rendition', d.level));
  }
&lt;/script&gt;</pre>
<p>With a JS player you own the knobs: buffer length, ABR rules, retry policy for failed segments, and the events you'll use for analytics (see <strong>media-playback-tracking</strong>). For DASH the equivalents are dash.js and Google's Shaka Player (which plays both).</p>
<p><strong>Seeking in VOD</strong> is just arithmetic: to jump to 10:00 with 6 s segments, fetch segment <code>floor(600 / 6) = 100</code>, decode from its first keyframe, done. That's why each viewer's position is entirely client-side: the server neither knows nor cares where you are - it just serves files.</p>
<p><strong>Byte-range alternative</strong>: instead of thousands of segment files, keep one fMP4 per rendition and use <code>#EXT-X-BYTERANGE:1048576@0</code> entries. Fewer objects in storage, but your CDN must cache ranges well (CloudFront and most major CDNs do).</p>`,
        he: `<p>Safari (וגם iOS) מנגנים HLS באופן מובנה: מציבים ב-<code>video.src</code> את ה-<code>.m3u8</code>. Chrome, Firefox ו-Edge לא; נגן JavaScript מוריד בעצמו את ה-playlists וה-segments ומזין את ה-bytes לאלמנט <code>&lt;video&gt;</code> דרך <strong>Media Source Extensions (MSE)</strong>.</p>
<pre>&lt;video id="v" controls playsinline&gt;&lt;/video&gt;
&lt;script src="https://cdn.jsdelivr.net/npm/hls.js@1"&gt;&lt;/script&gt;
&lt;script&gt;
  const video = document.getElementById('v');
  const src = 'https://cdn.example.com/v/42/master.m3u8';
  if (video.canPlayType('application/vnd.apple.mpegurl')) {
    video.src = src;                       // Safari / iOS: native HLS
  } else if (Hls.isSupported()) {
    const hls = new Hls({ maxBufferLength: 30 });
    hls.loadSource(src);
    hls.attachMedia(video);
    hls.on(Hls.Events.LEVEL_SWITCHED, (e, d) =&gt; console.log('rendition', d.level));
  }
&lt;/script&gt;</pre>
<p>עם נגן JS אתה שולט בכפתורים: אורך ה-buffer, חוקי ה-ABR, מדיניות retry ל-segments שנכשלו, וה-events שתשתמש בהם ל-analytics (ראה <strong>media-playback-tracking</strong>). ב-DASH המקבילים הם dash.js ו-Shaka Player של Google (שמנגן את שניהם).</p>
<p><strong>קפיצה ב-VOD</strong> היא סתם חשבון: כדי לקפוץ ל-10:00 עם segments של 6 שניות, מביאים את segment מספר <code>floor(600 / 6) = 100</code>, מפענחים מה-keyframe הראשון שלו, וזהו. לכן המיקום של כל צופה נמצא כולו בצד הלקוח: השרת לא יודע ולא אכפת לו איפה אתה - הוא רק מגיש קבצים.</p>
<p><strong>חלופה עם byte-range</strong>: במקום אלפי קבצי segment, שומרים fMP4 אחד לכל rendition ומשתמשים ברשומות של <code>#EXT-X-BYTERANGE:1048576@0</code>. פחות אובייקטים ב-storage, אבל ה-CDN שלך חייב לעשות cache ל-ranges בצורה טובה (CloudFront ורוב ה-CDNs הגדולים עושים את זה).</p>`
      }
    },
    {
      h: { en: "CDN caching for video, and DRM in one paragraph", he: "Caching ב-CDN לווידאו, ו-DRM בפסקה אחת" },
      body: {
        en: `<p>Video is the best-case workload for a CDN: big, immutable, popular files. 10,000 concurrent viewers at 5 Mbps is <strong>50 Gbps</strong> - no origin should see that. Rules that get you to a 95-99% hit ratio:</p>
<ul>
<li><strong>Segments and init files</strong>: <code>Cache-Control: public, max-age=31536000, immutable</code>. A segment URL never changes content; if you re-encode, publish new URLs (version in the path).</li>
<li><strong>VOD playlists</strong>: also long-lived once published (they end with ENDLIST). Live playlists are the opposite - see <strong>media-live-sync</strong>.</li>
<li><strong>Cache key</strong>: path only. Per-user tokens in the query string (<code>?token=abc</code>) split the cache into one copy per viewer; validate tokens at the edge and strip them from the key, or use signed cookies (CloudFront signed cookies, Akamai/Fastly token auth).</li>
<li><strong>Origin shield</strong>: one mid-tier cache in front of the bucket, so a new episode release doesn't send 300 POPs to the origin at the same second (<strong>cdn-production</strong>, <strong>net-http-caching</strong>).</li>
</ul>
<p><strong>DRM</strong>: segments are encrypted (CENC, usually <code>cbcs</code> mode, so one encrypted CMAF file works everywhere) and the player asks a license server for keys through the browser's <strong>EME</strong> API. Three systems cover the market: <strong>Widevine</strong> (Chrome, Android, many TVs), <strong>FairPlay</strong> (Apple), <strong>PlayReady</strong> (Windows/Edge, Xbox, TVs). Plain HLS AES-128 encryption is <em>not</em> DRM: the key is fetched from a URL any client can call, so it only stops casual hotlinking.</p>
<blockquote>⚠️ Production tip: when the CDN hit ratio on segments drops below ~90%, check the cache key first. A new analytics query parameter added by the player team is the usual culprit.</blockquote>`,
        he: `<p>וידאו הוא ה-workload האידיאלי ל-CDN: קבצים גדולים, שלא משתנים ופופולריים. 10,000 צופים בו-זמנית ב-5 Mbps זה <strong>50 Gbps</strong> - שום origin לא צריך לראות את זה. החוקים שמביאים ל-hit ratio של 95-99%:</p>
<ul>
<li><strong>Segments וקבצי init</strong>: <code>Cache-Control: public, max-age=31536000, immutable</code>. ה-URL של segment אף פעם לא משנה תוכן; אם מקודדים מחדש, מפרסמים URLs חדשים (גרסה ב-path).</li>
<li><strong>Playlists של VOD</strong>: גם הם נשמרים הרבה זמן אחרי שפורסמו (הם נגמרים ב-ENDLIST). Playlists של live הם בדיוק ההפך - ראה <strong>media-live-sync</strong>.</li>
<li><strong>Cache key</strong>: רק ה-path. Tokens אישיים ב-query string (<code>?token=abc</code>) מפצלים את ה-cache לעותק לכל צופה; מאמתים tokens ב-edge ומוציאים אותם מה-key, או משתמשים ב-signed cookies (signed cookies של CloudFront, token auth של Akamai או Fastly).</li>
<li><strong>Origin shield</strong>: שכבת cache אחת באמצע לפני ה-bucket, כך שיציאה של פרק חדש לא שולחת 300 POPs ל-origin באותה שנייה (<strong>cdn-production</strong>, <strong>net-http-caching</strong>).</li>
</ul>
<p><strong>DRM</strong>: ה-segments מוצפנים (CENC, בדרך כלל במצב <code>cbcs</code>, כך שקובץ CMAF מוצפן אחד עובד בכל מקום), והנגן מבקש מפתחות מ-license server דרך ה-API של הדפדפן, <strong>EME</strong>. שלוש מערכות מכסות את השוק: <strong>Widevine</strong> (Chrome, Android, הרבה טלוויזיות), <strong>FairPlay</strong> (Apple), ו-<strong>PlayReady</strong> (Windows ו-Edge, Xbox, טלוויזיות). הצפנת AES-128 רגילה של HLS היא <em>לא</em> DRM: המפתח מגיע מ-URL שכל לקוח יכול לקרוא לו, אז היא עוצרת רק hotlinking פשוט.</p>
<blockquote>⚠️ טיפ לפרודקשן: כשה-hit ratio של ה-CDN על segments יורד מתחת ל-90% בערך, תבדוק קודם את ה-cache key. פרמטר query חדש של analytics שצוות הנגן הוסיף הוא האשם הרגיל.</blockquote>`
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
    { cmd: "ffmpeg -i in.mp4 -map 0:v -map 0:v -map 0:a -c:v libx264 -g 60 -sc_threshold 0 -s:v:0 1280x720 -b:v:0 3000k -s:v:1 854x480 -b:v:1 1200k -c:a aac -f hls -hls_time 6 -hls_playlist_type vod -master_pl_name master.m3u8 -var_stream_map 'v:0,a:0 v:1,a:0' out_%v.m3u8", what: { en: "Build a 2-rung ABR ladder with a master playlist locally, then open it with hls.js.", he: "לבנות מקומית סולם ABR של שני שלבים עם master playlist, ואז לפתוח אותו עם hls.js." } }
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
  analogy: {
    en: "A radio station is a conveyor belt that never stops. You can't ask it to start from the beginning: when you walk up at 10:01, you grab whatever is passing in front of you right now - the same box the person who's been standing there since 10:00 is grabbing. VOD is a shelf of boxes: everyone picks up box 1 and moves at their own pace. Live streaming systems are machines that build that conveyor belt out of HTTP files.",
    he: "תחנת רדיו היא מסוע שאף פעם לא עוצר. אי אפשר לבקש ממנו להתחיל מההתחלה: כשאתה מגיע ב-10:01, אתה לוקח מה שעובר מולך עכשיו - אותה קופסה שמי שעומד שם מ-10:00 לוקח. VOD זה מדף של קופסאות: כל אחד מרים את קופסה 1 וממשיך בקצב שלו. מערכות live streaming הן מכונות שבונות את המסוע הזה מקבצי HTTP."
  },
  sections: [
    {
      h: { en: "Live vs VOD: one shared timeline vs one position per viewer", he: "Live מול VOD: ציר זמן משותף אחד מול מיקום לכל צופה" },
      body: {
        en: `<p>The radio example makes the difference concrete. Dana opens the station's stream at <strong>10:00:00</strong>. Yossi opens it at <strong>10:01:00</strong>. At 10:01:05 both hear the same second of the same song (give or take a second or two of buffer). Yossi does <em>not</em> hear what Dana heard at 10:00:00 - that moment is gone.</p>
<table>
<tr><th></th><th>VOD (on demand)</th><th>Live</th></tr>
<tr><td>Timeline</td><td>Fixed file, known length</td><td>Growing; produced in real time by one source</td></tr>
<tr><td>Where a new viewer starts</td><td>At 0 (or their saved position)</td><td>At the <strong>live edge</strong> minus a small safety delay</td></tr>
<tr><td>Position</td><td>Per viewer, independent</td><td>Shared: everyone at about the same wall-clock moment</td></tr>
<tr><td>Server state</td><td>None; files</td><td>A <strong>sliding window</strong> of the most recent media</td></tr>
<tr><td>Pause</td><td>Resume where you left off</td><td>You fall behind the edge, then catch up or jump</td></tr>
</table>
<p>The core idea: the <strong>source</strong> (a studio encoder, a camera, an OBS instance) produces <strong>one</strong> stream. The server doesn't make a copy per listener; it keeps only the last N seconds (the window) and hands each newcomer the newest part. Every listener's playhead = <code>now - latency</code>. If all players use the same target latency, they're all at the same point.</p>
<p>The <strong>live edge</strong> is the newest media the server has. Players never sit exactly on it: they keep a <strong>hold-back</strong> (a few seconds to a few segments) so a late segment doesn't immediately cause a stall. Latency = encode + packaging + delivery + that hold-back.</p>
<blockquote>💡 Real world: "why do my neighbours cheer for the goal 20 seconds before me?" is this lesson. They watch broadcast TV (~5-8 s behind reality), you watch classic HLS (~25 s). Same timeline, different distance from the edge.</blockquote>`,
        he: `<p>הדוגמה של הרדיו עושה את ההבדל מוחשי. דנה פותחת את ה-stream של התחנה ב-<strong>10:00:00</strong>. יוסי פותח אותו ב-<strong>10:01:00</strong>. ב-10:01:05 שניהם שומעים את אותה שנייה של אותו שיר (פלוס-מינוס שנייה-שתיים של buffer). יוסי <em>לא</em> שומע את מה שדנה שמעה ב-10:00:00 - הרגע הזה עבר.</p>
<table>
<tr><th></th><th>VOD (לפי דרישה)</th><th>Live</th></tr>
<tr><td>ציר זמן</td><td>קובץ קבוע באורך ידוע</td><td>גדל; מיוצר בזמן אמת ממקור אחד</td></tr>
<tr><td>איפה צופה חדש מתחיל</td><td>ב-0 (או במיקום ששמר)</td><td>ב-<strong>live edge</strong> פחות השהיית ביטחון קטנה</td></tr>
<tr><td>מיקום</td><td>לכל צופה, בלתי תלוי</td><td>משותף: כולם בערך באותו רגע של שעון הקיר</td></tr>
<tr><td>State בשרת</td><td>אין; קבצים</td><td><strong>חלון נע</strong> של המדיה האחרונה</td></tr>
<tr><td>Pause</td><td>ממשיכים מאיפה שעצרת</td><td>נופלים אחורה מה-edge, ואז משלימים או קופצים</td></tr>
</table>
<p>הרעיון המרכזי: ה-<strong>מקור</strong> (encoder באולפן, מצלמה, OBS) מייצר stream <strong>אחד</strong>. השרת לא עושה עותק לכל מאזין; הוא שומר רק את N השניות האחרונות (החלון) ונותן לכל מי שמצטרף את החלק החדש ביותר. ה-playhead של כל מאזין הוא <code>now - latency</code>. אם כל הנגנים משתמשים באותו target latency, כולם באותה נקודה.</p>
<p>ה-<strong>live edge</strong> הוא המדיה החדשה ביותר שיש לשרת. נגנים אף פעם לא יושבים בדיוק עליו: הם שומרים <strong>hold-back</strong> (כמה שניות עד כמה segments), כדי ש-segment שמאחר לא יגרום מיד לתקיעה. ה-latency מורכב מ-encoding, packaging, מסירה וה-hold-back הזה.</p>
<blockquote>💡 מהשטח: "למה השכנים צועקים גול 20 שניות לפניי?" - זה השיעור הזה. הם רואים שידור טלוויזיה (5-8 שניות אחרי המציאות), ואתה רואה HLS קלאסי (בערך 25 שניות). אותו ציר זמן, מרחק שונה מה-edge.</blockquote>`
      }
    },
    {
      h: { en: "Internet radio: Icecast and the shared buffer", he: "רדיו באינטרנט: Icecast וה-buffer המשותף" },
      body: {
        en: `<p>Internet radio is the simplest live system and shows the mechanics clearly. <strong>Icecast</strong> (and the older SHOUTcast) is an HTTP server with one special trick:</p>
<ol>
<li>A <strong>source client</strong> (Liquidsoap, BUTT, ffmpeg) connects to a <strong>mount point</strong> such as <code>/live</code> and pushes encoded audio (MP3, AAC or Opus in Ogg) continuously over HTTP.</li>
<li>Icecast keeps a ring buffer of the most recent bytes (<code>queue-size</code>).</li>
<li>A listener does <code>GET /live</code>. Icecast sends a small <strong>burst</strong> from the recent buffer (<code>burst-size</code>, so playback starts instantly) and then streams new bytes as they arrive, forever. The response never ends.</li>
</ol>
<pre>&lt;limits&gt;
  &lt;clients&gt;5000&lt;/clients&gt;
  &lt;sources&gt;2&lt;/sources&gt;
  &lt;queue-size&gt;524288&lt;/queue-size&gt;   &lt;!-- 512 KB ring buffer per mount --&gt;
  &lt;burst-size&gt;65535&lt;/burst-size&gt;    &lt;!-- ~4 s of 128 kbps audio on connect --&gt;
&lt;/limits&gt;

$ ffmpeg -re -i playlist.mp3 -c:a libmp3lame -b:a 128k -content_type audio/mpeg \\
    -f mp3 icecast://source:hackme@radio.local:8000/live</pre>
<p>Why everyone hears the same thing: there is a <strong>single write position</strong> in the buffer, and every listener reads just behind it. Yossi at 10:01 gets the burst (the last ~4 s) and then the same bytes Dana is getting. Their offsets differ only by burst size and their own player buffer - a few seconds at most.</p>
<p>The math: 128 kbps = 16 KB/s per listener. 5,000 listeners = 640 Mbps out of one box. Beyond that you add relays (Icecast supports master/relay) or put the stream behind a CDN that supports long-lived HTTP responses - or switch to HLS audio, which CDNs cache natively.</p>
<blockquote>⚠️ Production tip: if a listener's connection is slower than the bitrate, it falls further and further behind until it drops off the end of <code>queue-size</code> and Icecast disconnects it. That's by design: a live stream can't wait for one slow listener.</blockquote>`,
        he: `<p>רדיו באינטרנט הוא מערכת ה-live הכי פשוטה, ורואים בו את המכניקה בבירור. <strong>Icecast</strong> (וגם SHOUTcast הוותיק) הוא שרת HTTP עם טריק מיוחד אחד:</p>
<ol>
<li><strong>Source client</strong> (Liquidsoap, BUTT, ffmpeg) מתחבר ל-<strong>mount point</strong>, למשל <code>/live</code>, ודוחף אודיו מקודד (MP3, AAC או Opus בתוך Ogg) ברציפות על HTTP.</li>
<li>השרת מחזיק ring buffer של ה-bytes האחרונים (<code>queue-size</code>).</li>
<li>מאזין עושה <code>GET /live</code>. השרת שולח <strong>burst</strong> קטן מה-buffer האחרון (<code>burst-size</code>, כדי שהניגון יתחיל מיד), ואז ממשיך להזרים bytes חדשים כשהם מגיעים, לנצח. התשובה אף פעם לא נגמרת.</li>
</ol>
<pre>&lt;limits&gt;
  &lt;clients&gt;5000&lt;/clients&gt;
  &lt;sources&gt;2&lt;/sources&gt;
  &lt;queue-size&gt;524288&lt;/queue-size&gt;   &lt;!-- 512 KB ring buffer per mount --&gt;
  &lt;burst-size&gt;65535&lt;/burst-size&gt;    &lt;!-- ~4 s of 128 kbps audio on connect --&gt;
&lt;/limits&gt;

$ ffmpeg -re -i playlist.mp3 -c:a libmp3lame -b:a 128k -content_type audio/mpeg \\
    -f mp3 icecast://source:hackme@radio.local:8000/live</pre>
<p>למה כולם שומעים אותו דבר: יש <strong>מקום כתיבה אחד</strong> ב-buffer, וכל מאזין קורא קצת מאחוריו. יוסי ב-10:01 מקבל את ה-burst (בערך 4 השניות האחרונות) ואז את אותם bytes שדנה מקבלת. ההפרש ביניהם הוא רק גודל ה-burst וה-buffer של הנגן של כל אחד - כמה שניות לכל היותר.</p>
<p>החשבון: 128 kbps זה 16 KB בשנייה לכל מאזין. 5,000 מאזינים זה 640 Mbps שיוצאים מקופסה אחת. מעבר לזה מוסיפים relays (יש ב-Icecast תמיכה ב-master ו-relay), או שמים את ה-stream מאחורי CDN שתומך בתשובות HTTP ארוכות - או עוברים לאודיו ב-HLS, ש-CDNs יודעים לשמור ב-cache באופן טבעי.</p>
<blockquote>⚠️ טיפ לפרודקשן: אם ה-connection של מאזין איטי מה-bitrate, הוא נופל עוד ועוד אחורה עד שהוא יוצא מקצה ה-<code>queue-size</code>, ואז השרת מנתק אותו. זה בכוונה: שידור חי לא יכול לחכות למאזין איטי אחד.</blockquote>`
      }
    },
    {
      h: { en: "HLS live: sliding window, live edge and PROGRAM-DATE-TIME", he: "HLS live: חלון נע, live edge ו-PROGRAM-DATE-TIME" },
      body: {
        en: `<p>Live HLS uses the same files as VOD, with three differences: the media playlist has <strong>no ENDLIST</strong>, it's <strong>rewritten every segment</strong>, and old segments <strong>slide out</strong> of the window. A packager (ffmpeg, AWS Elemental MediaPackage, Wowza, nginx-rtmp) receives the source over RTMP, SRT or WHIP and writes:</p>
<pre>#EXTM3U
#EXT-X-VERSION:6
#EXT-X-TARGETDURATION:6
#EXT-X-MEDIA-SEQUENCE:18231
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
<p>Six seconds later <code>seg18236</code> is appended, <code>seg18231</code> drops out and <code>MEDIA-SEQUENCE</code> becomes 18232. The player reloads the playlist about once per target duration.</p>
<ul>
<li><strong>Where a joiner starts</strong>: not at the first segment in the window but <strong>3 target durations from the end</strong> (the HLS spec's recommendation; hls.js <code>liveSyncDurationCount: 3</code>). Dana and Yossi both start at "edge minus 18 s", which is why they're in sync.</li>
<li><strong>Latency budget for 6 s segments</strong>: encode ~1 s + wait for a full segment 6 s + playlist/CDN propagation 1-2 s + hold-back 18 s = <strong>~25 s</strong> behind real life. Shorter segments (2 s) bring it to ~8-10 s at the cost of more requests and less compression.</li>
<li><strong>EXT-X-PROGRAM-DATE-TIME</strong> maps media time to wall-clock UTC. It lets every player compute "I'm showing 10:01:07 and it's now 10:01:32, so my latency is 25 s" - and compare with the target. It's also how you align ads, captions, sports data and "watch together" features with the picture.</li>
</ul>
<p><strong>Keeping viewers together over time</strong>: players drift (a stall adds a second, a slow device decodes slower). Correction strategies:</p>
<ul>
<li><strong>Playback-rate catch-up</strong>: play at 1.05-1.1x until back at target latency; inaudible for most content. hls.js: <code>maxLiveSyncPlaybackRate: 1.1</code>; dash.js has live catch-up settings for the same thing.</li>
<li><strong>Jump</strong>: if latency exceeds a maximum (hls.js <code>liveMaxLatencyDuration</code>), seek straight to <code>hls.liveSyncPosition</code>.</li>
</ul>
<pre>const hls = new Hls({
  liveSyncDuration: 12,          // target: 12 s behind the live edge
  liveMaxLatencyDuration: 30,    // more than 30 s behind? jump to liveSyncPosition
  maxLiveSyncPlaybackRate: 1.1   // otherwise speed up to 1.1x to catch up
});
setInterval(() =&gt; console.log('latency', hls.latency.toFixed(1), 'target', hls.targetLatency), 5000);</pre>
<blockquote>⚠️ Production tip: the live playlist must almost never be cached. Set <code>Cache-Control: max-age=1</code> (at most half a target duration) on <code>.m3u8</code> and a year on segments. A CDN rule that caches playlists for 60 s puts every viewer 60 s behind and makes them stall when the window slides.</blockquote>`,
        he: `<p>HLS של live משתמש באותם קבצים כמו VOD, עם שלושה הבדלים: ב-media playlist <strong>אין ENDLIST</strong>, הוא <strong>נכתב מחדש בכל segment</strong>, ו-segments ישנים <strong>יוצאים</strong> מהחלון. רכיב packager (למשל ffmpeg, AWS Elemental MediaPackage, Wowza או nginx-rtmp) מקבל את המקור ב-RTMP, SRT או WHIP וכותב:</p>
<pre>#EXTM3U
#EXT-X-VERSION:6
#EXT-X-TARGETDURATION:6
#EXT-X-MEDIA-SEQUENCE:18231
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
<p>שש שניות אחר כך מתווסף <code>seg18236</code>, הקובץ <code>seg18231</code> יוצא, ו-<code>MEDIA-SEQUENCE</code> הופך ל-18232. הנגן טוען את ה-playlist מחדש בערך פעם ב-target duration.</p>
<ul>
<li><strong>איפה מצטרף מתחיל</strong>: לא ב-segment הראשון בחלון, אלא <strong>3 target durations מהסוף</strong> (ההמלצה של ה-spec של HLS; ב-hls.js זה <code>liveSyncDurationCount: 3</code>). דנה ויוסי מתחילים שניהם ב-edge פחות 18 שניות, ולכן הם מסונכרנים.</li>
<li><strong>תקציב latency ל-segments של 6 שניות</strong>: encoding בערך שנייה, המתנה ל-segment מלא 6 שניות, הפצה של playlist ו-CDN עוד 1-2 שניות, ו-hold-back של 18 שניות - יוצא <strong>בערך 25 שניות</strong> אחרי המציאות. segments קצרים יותר (2 שניות) מורידים את זה ל-8-10 שניות, במחיר של יותר בקשות ופחות דחיסה.</li>
<li>התגית <strong>EXT-X-PROGRAM-DATE-TIME</strong> ממפה זמן מדיה לשעון קיר ב-UTC. ככה כל נגן יכול לחשב "אני מציג עכשיו 10:01:07 והשעה 10:01:32, אז ה-latency שלי 25 שניות" - ולהשוות ליעד. זה גם הבסיס ליישור פרסומות, כתוביות, נתוני ספורט ופיצ'רים של צפייה משותפת עם התמונה.</li>
</ul>
<p><strong>להחזיק צופים ביחד לאורך זמן</strong>: נגנים זזים (תקיעה מוסיפה שנייה, מכשיר איטי מפענח לאט יותר). דרכי תיקון:</p>
<ul>
<li><strong>השלמה דרך playback rate</strong>: לנגן במהירות 1.05-1.1x עד שחוזרים ל-target latency; ברוב התוכן לא שומעים את זה. ב-hls.js זה <code>maxLiveSyncPlaybackRate: 1.1</code>; ול-dash.js יש הגדרות live catch-up לאותו דבר.</li>
<li><strong>קפיצה</strong>: אם ה-latency עובר מקסימום (ב-hls.js זה <code>liveMaxLatencyDuration</code>), קופצים ישר ל-<code>hls.liveSyncPosition</code>.</li>
</ul>
<pre>const hls = new Hls({
  liveSyncDuration: 12,          // target: 12 s behind the live edge
  liveMaxLatencyDuration: 30,    // more than 30 s behind? jump to liveSyncPosition
  maxLiveSyncPlaybackRate: 1.1   // otherwise speed up to 1.1x to catch up
});
setInterval(() =&gt; console.log('latency', hls.latency.toFixed(1), 'target', hls.targetLatency), 5000);</pre>
<blockquote>⚠️ טיפ לפרודקשן: את ה-playlist של live כמעט אסור לשמור ב-cache. תגדיר <code>Cache-Control: max-age=1</code> (לכל היותר חצי target duration) על <code>.m3u8</code>, ושנה שלמה על segments. חוק ב-CDN ששומר playlists ל-60 שניות שם כל צופה 60 שניות מאחור וגורם לו להיתקע כשהחלון זז.</blockquote>`
      }
    },
    {
      h: { en: "Lower latency: LL-HLS, LL-DASH with CMAF chunks, WebRTC with WHIP/WHEP", he: "Latency נמוך יותר: LL-HLS, LL-DASH עם chunks של CMAF, ו-WebRTC עם WHIP ו-WHEP" },
      body: {
        en: `<p>The classic HLS delay comes from waiting for whole segments. Low-latency variants publish media <strong>while the segment is still being produced</strong>:</p>
<ul>
<li><strong>LL-HLS</strong> (part of the HLS spec, Apple): segments are split into <strong>partial segments</strong> (<code>#EXT-X-PART</code>, ~0.2-1 s each). The player asks for the next playlist version with <code>?_HLS_msn=18236&amp;_HLS_part=2</code> and the server <strong>holds the request</strong> until that part exists (blocking playlist reload); <code>#EXT-X-PRELOAD-HINT</code> lets it request the next part before it's ready. <code>#EXT-X-SERVER-CONTROL:CAN-BLOCK-RELOAD=YES,PART-HOLD-BACK=1.0</code> sets the hold-back to ~3 parts. Result: <strong>2-5 s</strong>, still cacheable on a CDN that supports blocking requests.</li>
<li><strong>LL-DASH</strong>: the encoder emits <strong>CMAF chunks</strong> (a few frames each) and the origin and CDN forward them with HTTP chunked transfer as they're produced; the player starts decoding a segment before it's complete. The MPD's <code>ServiceDescription</code> sets the target latency and <code>UTCTiming</code> syncs the player's clock. Similar 2-5 s.</li>
<li><strong>WebRTC</strong>: no segments at all; RTP over UDP (SRTP), a jitter buffer of 50-200 ms, built-in congestion control. <strong>Under 500 ms</strong> glass-to-glass. <strong>WHIP</strong> (RFC 9725) standardizes ingest - one HTTP POST of an SDP offer returns <code>201 Created</code> with the answer - and <strong>WHEP</strong> does the same for playback. The cost: no HTTP CDN caching; you need fleets of SFUs (media servers) that hold a connection per viewer.</li>
</ul>
<table>
<tr><th>Technology</th><th>Typical latency</th><th>Scale model</th><th>Use it for</th></tr>
<tr><td>Classic HLS / DASH (6 s segments)</td><td>20-30 s</td><td>Any CDN, millions</td><td>Linear TV, big events where sync between viewers matters less</td></tr>
<tr><td>Tuned HLS (2 s segments)</td><td>6-10 s</td><td>Any CDN</td><td>Sports at broadcast-like delay</td></tr>
<tr><td>LL-HLS / LL-DASH (CMAF)</td><td>2-5 s</td><td>CDNs with LL support</td><td>Live sports, betting, live shopping</td></tr>
<tr><td>Icecast radio</td><td>2-10 s</td><td>Relays / long HTTP</td><td>Audio streams</td></tr>
<tr><td>WebRTC (WHIP/WHEP)</td><td>&lt; 0.5 s</td><td>SFU fleet, costly per viewer</td><td>Auctions, live quizzes, calls, watch-together with chat</td></tr>
</table>
<blockquote>💡 Real world: pick the latency the product needs, not the lowest possible. A live quiz where viewers answer within 10 s needs everyone within ~1-2 s of each other - LL-HLS with tight playback-rate sync or WebRTC. A concert stream at 25 s is fine, and it's 10x cheaper to run.</blockquote>`,
        he: `<p>ההשהיה של HLS קלאסי באה מהמתנה ל-segments שלמים. גרסאות low-latency מפרסמות מדיה <strong>בזמן שה-segment עוד נוצר</strong>:</p>
<ul>
<li><strong>LL-HLS</strong> (חלק מה-spec של HLS של Apple): ה-segments מחולקים ל-<strong>partial segments</strong> (<code>#EXT-X-PART</code>, בערך 0.2-1 שניות כל אחד). הנגן מבקש את הגרסה הבאה של ה-playlist עם <code>?_HLS_msn=18236&amp;_HLS_part=2</code>, והשרת <strong>מחזיק את הבקשה</strong> עד שהחלק הזה קיים (blocking playlist reload); התגית <code>#EXT-X-PRELOAD-HINT</code> מאפשרת לבקש את החלק הבא עוד לפני שהוא מוכן, והשורה <code>#EXT-X-SERVER-CONTROL:CAN-BLOCK-RELOAD=YES,PART-HOLD-BACK=1.0</code> קובעת hold-back של בערך 3 parts. התוצאה: <strong>2-5 שניות</strong>, ועדיין אפשר לעשות cache ב-CDN שתומך בבקשות חוסמות.</li>
<li><strong>LL-DASH</strong>: ה-encoder מוציא <strong>chunks של CMAF</strong> (כמה פריימים כל אחד), וה-origin וה-CDN מעבירים אותם עם HTTP chunked transfer ברגע שהם נוצרים; הנגן מתחיל לפענח segment לפני שהוא שלם. ה-<code>ServiceDescription</code> ב-MPD קובע את ה-target latency, ו-<code>UTCTiming</code> מסנכרן את השעון של הנגן. גם כאן 2-5 שניות.</li>
<li><strong>WebRTC</strong>: בלי segments בכלל; RTP על גבי UDP (בגרסת SRTP), jitter buffer של 50-200 ms, ו-congestion control מובנה. <strong>פחות מ-500 ms</strong> מהמצלמה למסך. הפרוטוקול <strong>WHIP</strong> (RFC 9725) מתקנן את ה-ingest - בקשת HTTP POST אחת עם SDP offer מחזירה <code>201 Created</code> עם ה-answer - ו-<strong>WHEP</strong> עושה אותו דבר לצפייה. המחיר: אין caching של CDN רגיל; צריך צי של SFUs (שרתי מדיה) שמחזיקים connection לכל צופה.</li>
</ul>
<table>
<tr><th>טכנולוגיה</th><th>Latency טיפוסי</th><th>מודל scale</th><th>מתי להשתמש</th></tr>
<tr><td>HLS או DASH קלאסי (segments של 6 שניות)</td><td>20-30 שניות</td><td>כל CDN, מיליונים</td><td>טלוויזיה ליניארית, אירועים גדולים שבהם סנכרון בין צופים פחות קריטי</td></tr>
<tr><td>HLS מכוונן (segments של 2 שניות)</td><td>6-10 שניות</td><td>כל CDN</td><td>ספורט בהשהיה דומה לשידור</td></tr>
<tr><td>LL-HLS או LL-DASH עם CMAF</td><td>2-5 שניות</td><td>CDNs עם תמיכה ב-LL</td><td>ספורט חי, הימורים, live shopping</td></tr>
<tr><td>רדיו ב-Icecast</td><td>2-10 שניות</td><td>Relays או HTTP ארוך</td><td>שידורי אודיו</td></tr>
<tr><td>WebRTC עם WHIP ו-WHEP</td><td>פחות מחצי שנייה</td><td>צי SFUs, יקר לכל צופה</td><td>מכירות פומביות, חידונים חיים, שיחות, צפייה משותפת עם צ'אט</td></tr>
</table>
<blockquote>💡 מהשטח: תבחר את ה-latency שהמוצר צריך, לא את הנמוך ביותר האפשרי. חידון חי שבו צופים עונים תוך 10 שניות צריך שכולם יהיו בטווח של 1-2 שניות זה מזה - LL-HLS עם סנכרון הדוק דרך playback rate, או WebRTC. שידור של הופעה עם 25 שניות השהיה זה בסדר גמור, ועולה פי 10 פחות להריץ.</blockquote>`
      }
    },
    {
      h: { en: "DVR window and live-to-VOD: where live turns back into per-viewer", he: "חלון DVR ו-live-to-VOD: איפה live חוזר להיות לכל צופה" },
      body: {
        en: `<p>The sliding window size is a product decision:</p>
<ul>
<li><strong>Short window</strong> (e.g. 5 segments, 30 s): pure live. You can't rewind; joiners always start at the edge.</li>
<li><strong>DVR window</strong> (e.g. 2 hours of segments kept in the playlist): viewers can pause or rewind up to 2 hours. The moment someone rewinds, they leave the shared timeline and have their own position, like VOD - with a "Go live" button that seeks back to <code>liveSyncPosition</code>. The playlist gets long (1,200 entries for 2 h of 6 s segments), so keep it gzip'd and consider delta updates (<code>#EXT-X-SKIP</code> in LL-HLS).</li>
<li><strong>EVENT playlist</strong> (<code>#EXT-X-PLAYLIST-TYPE:EVENT</code>): segments are only appended, never removed - the whole event stays seekable while live.</li>
<li><strong>Live-to-VOD</strong>: when the stream ends, append <code>#EXT-X-ENDLIST</code> (EVENT playlists become VOD in place), or copy the segments into a VOD asset and re-encode a better ladder offline. Segments already sitting in the CDN keep serving the replay.</li>
</ul>
<p>Operational checklist for a live channel: redundant ingest (primary and backup encoders, two ingest regions), keyframe interval = segment length, NTP-synced clocks on encoders and packagers (PROGRAM-DATE-TIME is only as good as the clock), short playlist TTL, origin shield, and alerting on <strong>playlist age</strong> (time since the last new segment) - the first signal of a dead encoder.</p>
<blockquote>💡 Real world: try the interactive simulator below - start a live stream, add listeners at different times, and compare with VOD where each listener starts at 0:00.</blockquote>`,
        he: `<p>הגודל של החלון הנע הוא החלטת מוצר:</p>
<ul>
<li><strong>חלון קצר</strong> (למשל 5 segments, 30 שניות): live טהור. אי אפשר להחזיר אחורה; מצטרפים תמיד מתחילים ב-edge.</li>
<li><strong>חלון DVR</strong> (למשל שעתיים של segments ב-playlist): צופים יכולים לעשות pause או להחזיר עד שעתיים אחורה. ברגע שמישהו מחזיר אחורה, הוא עוזב את ציר הזמן המשותף ויש לו מיקום משלו, כמו ב-VOD - עם כפתור "חזרה לשידור החי" שקופץ בחזרה ל-<code>liveSyncPosition</code>. ה-playlist נהיה ארוך (1,200 רשומות לשעתיים של segments של 6 שניות), אז תגיש אותו ב-gzip ותשקול עדכוני delta (התגית <code>#EXT-X-SKIP</code> ב-LL-HLS).</li>
<li><strong>EVENT playlist</strong> (<code>#EXT-X-PLAYLIST-TYPE:EVENT</code>): segments רק מתווספים ואף פעם לא נמחקים - כל האירוע נשאר זמין לקפיצה בזמן שהוא חי.</li>
<li><strong>Live-to-VOD</strong>: כשהשידור נגמר, מוסיפים <code>#EXT-X-ENDLIST</code> (playlist מסוג EVENT הופך ל-VOD במקום), או מעתיקים את ה-segments לנכס VOD ומקודדים offline סולם טוב יותר. segments שכבר יושבים ב-CDN ממשיכים להגיש את השידור החוזר.</li>
</ul>
<p>Checklist תפעולי לערוץ live: ingest כפול (encoder ראשי וגיבוי, שני regions ל-ingest), אינטרוול keyframe שווה לאורך segment, שעונים מסונכרנים ב-NTP על ה-encoders וה-packagers (התגית PROGRAM-DATE-TIME טובה רק כמו השעון), TTL קצר ל-playlist, origin shield, ו-alert על <strong>הגיל של ה-playlist</strong> (הזמן מאז ה-segment החדש האחרון) - הסימן הראשון ל-encoder מת.</p>
<blockquote>💡 מהשטח: נסה את הסימולטור האינטראקטיבי למטה - תפעיל שידור חי, תוסיף מאזינים בזמנים שונים, ותשווה ל-VOD שבו כל מאזין מתחיל מ-0:00.</blockquote>`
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
  analogy: {
    en: "Think of a gym. The receptionist keeps one card per member with the last machine they used, so they can pick up where they stopped - that's the resume store: tiny, always overwritten. Separately, every machine sends a 'still in use' ping every 15 seconds to the head office, which adds them up into 'how many people are training right now' and 'average workout length' - that's the analytics pipeline: huge, append-only, counted later.",
    he: "תחשוב על חדר כושר. בקבלה מחזיקים כרטיס אחד לכל מנוי עם המכשיר האחרון שהוא השתמש בו, כדי שיוכל להמשיך משם - זה ה-store של המשך הצפייה: קטן, תמיד נדרס. בנפרד, כל מכשיר שולח למשרד הראשי 'עדיין בשימוש' כל 15 שניות, ושם סופרים כמה אנשים מתאמנים עכשיו ומה האורך הממוצע של אימון - זה ה-pipeline של ה-analytics: ענק, רק מוסיפים אליו, וסופרים אחר כך."
  },
  sections: [
    {
      h: { en: "Player events and the heartbeat", he: "Events של הנגן וה-heartbeat" },
      body: {
        en: `<p>The <code>&lt;video&gt;</code>/<code>&lt;audio&gt;</code> element (and hls.js/dash.js on top) already fires what you need: <code>play</code>, <code>pause</code>, <code>seeking</code>/<code>seeked</code>, <code>waiting</code> (rebuffer starts), <code>playing</code>, <code>ended</code>, <code>error</code>, plus player-level events such as a rendition switch. Don't send <code>timeupdate</code> itself - it fires 4-66 times a second.</p>
<p>Instead send <strong>state-change events</strong> immediately and a <strong>heartbeat</strong> every 10-30 s while playing. A heartbeat carries enough to rebuild the session without the other events:</p>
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
<p>Why <code>played_ms</code> and not "time between heartbeats": a viewer who paused for 10 minutes or seeked forward 20 minutes did not watch 10 or 20 minutes. Summing <code>played_ms</code> gives true watch time regardless of pauses, seeks and 2x speed (decide whether 2x counts as media time or wall time - and document it).</p>
<p>Interval trade-off: every 10 s = more precise concurrency and less lost watch time on a crash, but 50% more events than 15 s. Many platforms use 10-15 s for live (concurrency matters) and 30-60 s for VOD.</p>`,
        he: `<p>האלמנט <code>&lt;video&gt;</code> או <code>&lt;audio&gt;</code> (ו-hls.js או dash.js מעליו) כבר יורה את מה שצריך: <code>play</code>, <code>pause</code>, <code>seeking</code> ו-<code>seeked</code>, <code>waiting</code> (תחילת rebuffer), <code>playing</code>, <code>ended</code>, <code>error</code>, ועוד events ברמת הנגן כמו החלפת rendition. לא שולחים את <code>timeupdate</code> עצמו - הוא יורה 4-66 פעמים בשנייה.</p>
<p>במקום זה שולחים <strong>events של שינוי מצב</strong> מיד, ו-<strong>heartbeat</strong> כל 10-30 שניות בזמן ניגון. heartbeat מכיל מספיק מידע כדי לשחזר את ה-session גם בלי שאר ה-events:</p>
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
<p>למה <code>played_ms</code> ולא "הזמן בין heartbeats": צופה שעשה pause ל-10 דקות או קפץ 20 דקות קדימה לא צפה 10 או 20 דקות. סכום של <code>played_ms</code> נותן זמן צפייה אמיתי, בלי קשר ל-pauses, קפיצות ומהירות כפולה (תחליט אם 2x נספר כזמן מדיה או כזמן שעון - ותתעד את זה).</p>
<p>הפשרה באינטרוול: כל 10 שניות זה דיוק טוב יותר בספירת צופים בו-זמנית ופחות זמן צפייה שאובד כשהאפליקציה קורסת, אבל 50% יותר events מאשר כל 15 שניות. הרבה פלטפורמות משתמשות ב-10-15 שניות ל-live (שם הספירה בזמן אמת חשובה) וב-30-60 שניות ל-VOD.</p>`
      }
    },
    {
      h: { en: "Resume where you left off: the position store", he: "להמשיך מאיפה שעצרת: ה-store של המיקום" },
      body: {
        en: `<p>"Continue watching" is a key-value problem with one row per (user, title):</p>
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
<ul>
<li><strong>Write</strong> on pause, on <code>visibilitychange</code> to hidden, on <code>ended</code>, and throttled on heartbeats (every 15-30 s). Write-behind from Redis to the durable table in batches, or write both.</li>
<li><strong>Conflicts</strong> (phone and TV both playing): last-write-wins by timestamp. Prefer a server-assigned time or a per-session sequence over the client clock, which can be hours off. Accept an update only if <code>updated_at</code> is newer: <code>UPDATE ... WHERE updated_at &lt; $new</code>.</li>
<li><strong>Product rules</strong>: if position is within the last ~5% or after the credits start, mark the title <em>watched</em> and suggest the next episode instead of resuming at 0:42:50 of 0:43:10. Ignore the first ~10-30 s so a preview doesn't create a "continue watching" entry.</li>
<li><strong>Live</strong>: there's nothing to resume on a pure live stream - you rejoin at the live edge (<strong>media-live-sync</strong>). With a DVR window you may resume within the window.</li>
</ul>
<blockquote>💡 Real world: reads are much more frequent than writes (every home page load reads the row list), so keep the "continue watching" list per user denormalized and cached; it's a few hundred bytes.</blockquote>`,
        he: `<p>"המשך צפייה" היא בעיית key-value עם שורה אחת לכל זוג של משתמש וכותר:</p>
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
<ul>
<li><strong>כתיבה</strong> ב-pause, ב-<code>visibilitychange</code> למצב hidden, ב-<code>ended</code>, ובקצב מוגבל על heartbeats (כל 15-30 שניות). כותבים מ-Redis לטבלה העמידה ב-batches ברקע (write-behind), או כותבים לשניהם.</li>
<li><strong>התנגשויות</strong> (גם הטלפון וגם הטלוויזיה מנגנים): הכתיבה האחרונה מנצחת לפי timestamp. עדיף זמן שהשרת קבע או sequence לכל session על פני השעון של הלקוח, שיכול לטעות בשעות. מקבלים עדכון רק אם ה-<code>updated_at</code> חדש יותר: <code>UPDATE ... WHERE updated_at &lt; $new</code>.</li>
<li><strong>חוקי מוצר</strong>: אם המיקום ב-5% האחרונים בערך או אחרי תחילת הקרדיטים, מסמנים את הכותר <em>נצפה</em> ומציעים את הפרק הבא, במקום להמשיך מ-0:42:50 מתוך 0:43:10. מתעלמים מ-10-30 השניות הראשונות, כדי שהצצה לא תיצור רשומה ב"המשך צפייה".</li>
<li><strong>Live</strong>: בשידור חי טהור אין מה להמשיך - מצטרפים מחדש ב-live edge (<strong>media-live-sync</strong>). עם חלון DVR אפשר להמשיך בתוך החלון.</li>
</ul>
<blockquote>💡 מהשטח: קריאות הרבה יותר תכופות מכתיבות (כל טעינה של דף הבית קוראת את רשימת השורות), אז מחזיקים את רשימת "המשך צפייה" של כל משתמש בצורה denormalized וב-cache; זה כמה מאות bytes.</blockquote>`
      }
    },
    {
      h: { en: "The analytics pipeline and the numbers", he: "ה-pipeline של ה-analytics והמספרים" },
      body: {
        en: `<pre>player --sendBeacon/fetch--> collector (stateless, returns 204 fast)
        --> Kafka topic playback-events (key = session_id)
        --> stream processing (Flink / Kafka Streams): dedupe, sessionize, aggregate
        --> real-time store (concurrent viewers per title, QoE alerts)
        --> warehouse (ClickHouse / BigQuery / Snowflake) for watch time, completion, cohorts</pre>
<p><strong>Size it.</strong> 1,000,000 concurrent viewers x 1 heartbeat / 15 s = <strong>~66,700 events/s</strong>, plus ~10-20% state-change events. At ~500 bytes each that's ~35 MB/s into Kafka, ~3 TB/day raw before compression (columnar storage compresses this 10x+). Kafka keyed by <code>session_id</code> keeps one session's events in order on one partition; 64-128 partitions give room for consumers to scale. The collector is a thin HTTP service (Go/Nginx+Lua/Envoy) that validates, stamps <code>server_ts</code> and produces - it must never call a database inline.</p>
<p><strong>Metrics and how to compute them:</strong></p>
<ul>
<li><strong>Concurrent viewers</strong>: count distinct <code>session_id</code> with a heartbeat in the last 1-2 intervals, per title, in a sliding window. This is the "142,318 watching now" number on a live event.</li>
<li><strong>Watch time</strong>: <code>SUM(played_ms)</code> per user/title/day.</li>
<li><strong>Completion rate</strong>: sessions whose max <code>position_ms</code> reached &gt;= 90-95% of duration / sessions started.</li>
<li><strong>Unique viewers</strong>: exact <code>COUNT(DISTINCT user_id)</code> is expensive at scale; HyperLogLog (Redis <code>PFADD</code>/<code>PFCOUNT</code>, ClickHouse <code>uniq</code>) gives ~1% error with kilobytes of memory.</li>
<li><strong>Sessionization</strong>: a session window with a 30-minute inactivity gap groups a viewer's events (see <strong>data-stream-processing</strong> for event-time windows and watermarks; late beacons from offline phones need allowed lateness).</li>
<li><strong>QoE</strong>: startup time, rebuffer ratio, average bitrate, error rate - per CDN, ISP, device and region, alerting in real time.</li>
</ul>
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
GROUP BY content_id ORDER BY watch_hours DESC LIMIT 20;</pre>`,
        he: `<pre>player --sendBeacon/fetch--> collector (stateless, returns 204 fast)
        --> Kafka topic playback-events (key = session_id)
        --> stream processing (Flink / Kafka Streams): dedupe, sessionize, aggregate
        --> real-time store (concurrent viewers per title, QoE alerts)
        --> warehouse (ClickHouse / BigQuery / Snowflake) for watch time, completion, cohorts</pre>
<p><strong>תעשה sizing.</strong> מיליון צופים בו-זמנית כפול heartbeat אחד כל 15 שניות זה <strong>בערך 66,700 events בשנייה</strong>, ועוד 10-20% של events של שינוי מצב. בגודל של בערך 500 bytes כל אחד זה בערך 35 MB בשנייה לתוך Kafka, ובערך 3 TB ביום של דאטה גולמי לפני דחיסה (אחסון עמודתי דוחס את זה פי 10 ויותר). ב-Kafka עם key של <code>session_id</code>, כל ה-events של session אחד נשארים בסדר על partition אחד; 64-128 partitions נותנים מקום ל-consumers לגדול. ה-collector הוא שירות HTTP דק (Go, Nginx עם Lua, או Envoy) שמאמת, מוסיף <code>server_ts</code> ושולח ל-Kafka - הוא אף פעם לא קורא ל-database באמצע הבקשה.</p>
<p><strong>המטריקות ואיך מחשבים אותן:</strong></p>
<ul>
<li><strong>צופים בו-זמנית</strong>: סופרים <code>session_id</code> ייחודיים עם heartbeat ב-1-2 האינטרוולים האחרונים, לכל כותר, בחלון נע. זה המספר "142,318 צופים עכשיו" באירוע חי.</li>
<li><strong>זמן צפייה</strong>: <code>SUM(played_ms)</code> לכל משתמש, כותר ויום.</li>
<li><strong>אחוז השלמה</strong>: sessions שה-<code>position_ms</code> המקסימלי שלהם הגיע ל-90-95% מהמשך, חלקי sessions שהתחילו.</li>
<li><strong>צופים ייחודיים</strong>: ספירה מדויקת עם <code>COUNT(DISTINCT user_id)</code> יקרה ב-scale; HyperLogLog (ב-Redis עם <code>PFADD</code> ו-<code>PFCOUNT</code>, ב-ClickHouse עם <code>uniq</code>) נותן טעות של בערך 1% עם קילובייטים של זיכרון.</li>
<li><strong>Sessionization</strong>: session window עם פער חוסר פעילות של 30 דקות מקבץ את ה-events של צופה (ראה <strong>data-stream-processing</strong> על חלונות event-time ו-watermarks; beacons מאחרים מטלפונים שהיו offline צריכים allowed lateness).</li>
<li><strong>QoE</strong>: זמן התחלה, rebuffer ratio, bitrate ממוצע, שיעור שגיאות - לפי CDN, ספק אינטרנט, מכשיר ואזור, עם alerts בזמן אמת.</li>
</ul>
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
GROUP BY content_id ORDER BY watch_hours DESC LIMIT 20;</pre>`
      }
    },
    {
      h: { en: "Delivery you can trust: sendBeacon, offline queues, dedupe", he: "מסירה שאפשר לסמוך עליה: sendBeacon, תורים offline ו-dedupe" },
      body: {
        en: `<p>The last event of a session is the one most likely to be lost: the user closes the tab or locks the phone. Tools:</p>
<ul>
<li><strong><code>navigator.sendBeacon(url, data)</code></strong>: queues a small POST that the browser delivers even after the page is gone; returns <code>false</code> if it couldn't queue (payload too large - browsers cap in-flight beacon data around 64 KB). Fire it on <code>visibilitychange</code> when <code>document.visibilityState === 'hidden'</code> (or <code>pagehide</code>), <em>not</em> on <code>unload</code>, which mobile browsers often never fire.</li>
<li><strong><code>fetch(url, { method: 'POST', keepalive: true, body })</code></strong>: same idea with headers you control; same ~64 KB budget.</li>
<li><strong>Mobile / TV apps</strong>: write events to a local queue (SQLite/file), flush in batches when online, keep the original <code>client_ts</code>. Offline downloads can report hours of viewing days later.</li>
</ul>
<pre>document.addEventListener('visibilitychange', () =&gt; {
  if (document.visibilityState === 'hidden') {
    const ok = navigator.sendBeacon('/v1/events', JSON.stringify(buffer.drain()));
    if (!ok) persistForLater(buffer);   // retry on next page load
  }
});</pre>
<p><strong>Retries mean duplicates.</strong> Make every event idempotent: a client-generated <code>event_id</code> (UUID) plus <code>(session_id, seq)</code>. Dedupe in the stream processor (keyed state with a TTL of a few hours) and again in the warehouse (ClickHouse <code>ReplacingMergeTree</code> by <code>event_id</code>, or <code>MERGE</code> on a key). A missing <code>seq</code> tells you events were lost, which is itself a useful metric. See <strong>pr-idempotency</strong>.</p>
<p><strong>Privacy.</strong> Viewing history is personal data under GDPR, and in the US the Video Privacy Protection Act restricts sharing which videos a person watched. Collect analytics under consent where required, pseudonymize user ids in the analytics stream, truncate IPs, set retention (e.g. raw events 13 months, aggregates longer), and keep the resume store separate from analytics so a deletion request can be honoured in both (<strong>pr-privacy</strong>).</p>
<blockquote>⚠️ Production tip: never let the player's analytics block playback. Batch events, send asynchronously, drop on overload, and put the collector on a separate domain/CDN path from the video so an analytics outage can't take down streaming.</blockquote>`,
        he: `<p>ה-event האחרון של session הוא זה שהכי סביר שיאבד: המשתמש סוגר את הטאב או נועל את הטלפון. הכלים:</p>
<ul>
<li><strong><code>navigator.sendBeacon(url, data)</code></strong>: מכניס לתור POST קטן שהדפדפן מוסר גם אחרי שהדף נסגר; מחזיר <code>false</code> אם לא הצליח להכניס לתור (payload גדול מדי - דפדפנים מגבילים דאטה של beacons שבדרך לבערך 64 KB). מפעילים אותו ב-<code>visibilitychange</code> כש-<code>document.visibilityState === 'hidden'</code> (או ב-<code>pagehide</code>), <em>לא</em> ב-<code>unload</code>, שדפדפנים בסלולר הרבה פעמים לא יורים בכלל.</li>
<li><strong><code>fetch(url, { method: 'POST', keepalive: true, body })</code></strong>: אותו רעיון עם headers בשליטתך; אותו תקציב של בערך 64 KB.</li>
<li><strong>אפליקציות מובייל וטלוויזיה</strong>: כותבים events לתור מקומי (SQLite או קובץ), שולחים ב-batches כשיש רשת, ושומרים את ה-<code>client_ts</code> המקורי. הורדות offline יכולות לדווח על שעות צפייה כמה ימים אחר כך.</li>
</ul>
<pre>document.addEventListener('visibilitychange', () =&gt; {
  if (document.visibilityState === 'hidden') {
    const ok = navigator.sendBeacon('/v1/events', JSON.stringify(buffer.drain()));
    if (!ok) persistForLater(buffer);   // retry on next page load
  }
});</pre>
<p><strong>Retries אומרים כפילויות.</strong> תהפוך כל event לאידמפוטנטי: <code>event_id</code> שהלקוח מייצר (UUID) ועוד <code>(session_id, seq)</code>. עושים dedupe ב-stream processor (keyed state עם TTL של כמה שעות) ושוב ב-warehouse (ב-ClickHouse עם <code>ReplacingMergeTree</code> לפי <code>event_id</code>, או <code>MERGE</code> על key). <code>seq</code> חסר אומר ש-events אבדו, וזו מטריקה שימושית בפני עצמה. ראה <strong>pr-idempotency</strong>.</p>
<p><strong>פרטיות.</strong> היסטוריית צפייה היא מידע אישי לפי GDPR, ובארה״ב חוק ה-Video Privacy Protection Act מגביל שיתוף של אילו סרטונים אדם ראה. אוספים analytics בהסכמה איפה שצריך, עושים pseudonymization למזהי משתמשים ב-stream של ה-analytics, מקצרים כתובות IP, קובעים retention (למשל events גולמיים ל-13 חודשים, אגרגציות ליותר), ומחזיקים את ה-store של המשך הצפייה בנפרד מה-analytics, כדי שאפשר יהיה לכבד בקשת מחיקה בשניהם (<strong>pr-privacy</strong>).</p>
<blockquote>⚠️ טיפ לפרודקשן: אף פעם לא לתת ל-analytics של הנגן לחסום ניגון. אוספים events ל-batches, שולחים אסינכרונית, זורקים בעומס, ושמים את ה-collector על domain או נתיב CDN נפרד מהווידאו, כדי שתקלה ב-analytics לא תפיל את ה-streaming.</blockquote>`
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
  id: "media-streaming-steps", icon: "🎬", color: "#d6336c",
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
