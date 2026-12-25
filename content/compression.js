window.INFRA = window.INFRA || { lessons: [], glossary: [], scenarios: [] };

/* Compression: how it works (foundations), where it lives in production (data), and images (media).
   Plus glossary terms and the on-call scenario "double-compression-cpu-spike". */
(function () {
  const T = (en, he) => ({ en, he });

  // ------------------------------------------------------------------ 1. compression-fundamentals
  INFRA.lessons.push({
    id: "compression-fundamentals",
    track: "foundations",
    order: 64,
    icon: "🗜️",
    level: 2,
    minutes: 16,
    title: T("Compression fundamentals: entropy, Huffman, LZ77, and how gzip, zstd, Brotli and LZ4 differ",
             "דחיסה מהיסוד: entropy, Huffman, LZ77, ומה ההבדל בין gzip, zstd, Brotli ו-LZ4"),
    tldr: T(
      "Compression removes redundancy: LZ-style back-references replace repeated strings, and an entropy coder (Huffman, FSE/ANS) gives common symbols short codes. Random, encrypted or already-compressed data has no redundancy left, so it doesn't shrink. Every codec is a point on the speed/ratio curve: LZ4 for speed, zstd for almost everything, Brotli for static web assets, xz when ratio is all that matters.",
      "דחיסה מסירה כפילויות: back-references בסגנון LZ מחליפים מחרוזות שחוזרות, ו-entropy coder (כמו Huffman או FSE/ANS) נותן לסימנים נפוצים קודים קצרים. ב-data אקראי, מוצפן או כבר דחוס לא נשארו כפילויות, ולכן הוא לא מתכווץ. כל codec הוא נקודה על עקומת מהירות מול יחס דחיסה: LZ4 למהירות, zstd כמעט לכל דבר, Brotli ל-assets סטטיים של web, ו-xz כשרק יחס הדחיסה חשוב."
    ),
    intro: {
      en: `<p>The log volume on your servers fills up every night, and somebody asks in the channel: "Can't we just compress it?" You run <code>gzip</code> on yesterday's log and it shrinks to a tenth of its size. Encouraged, you run it on last night's encrypted backup, and that file comes out slightly <em>bigger</em>. Then the replies start: use zstd, use Brotli, use LZ4, use level 19.</p>
<p>All of these tools are built from the same two ideas, and once you know them the advice stops sounding random. By the end you'll be able to say in advance whether a file will shrink, explain what gzip, zstd, Brotli and LZ4 do differently, and pick a codec and a level by measuring instead of guessing.</p>`,
      he: `<p>ה-volume של הלוגים בשרתים מתמלא כל לילה, ומישהו שואל בערוץ: "אי אפשר פשוט לדחוס את זה?" אתה מריץ <code>gzip</code> על הלוג של אתמול, והוא מתכווץ לעשירית מהגודל. מעודד, אתה מריץ אותו גם על ה-backup המוצפן מאותו לילה, והקובץ יוצא קצת <em>יותר גדול</em>. ואז מתחילות העצות: תשתמש ב-zstd, לא, ב-Brotli, לא, ב-LZ4, ובכלל ברמה 19.</p>
<p>כל הכלים האלה בנויים משני רעיונות משותפים, וכשמכירים אותם העצות מפסיקות להישמע אקראיות. בסוף השיעור תדע להגיד מראש אם קובץ יתכווץ, להסביר מה gzip, zstd, Brotli ו-LZ4 עושים אחרת, ולבחור codec ורמה לפי מדידה ולא לפי ניחוש.</p>`
    },
    analogy: T(
      "Think of taking notes in a fast lecture. Words you write all the time get shorthand (\"w/\" for \"with\", \"b/c\" for \"because\"): that is entropy coding. When the lecturer repeats a sentence from five minutes ago you just write \"(same as line 12)\": that is an LZ back-reference. And if the lecturer reads out a list of random lottery numbers, no trick helps: you have to write every digit. That is random data.",
      "תחשוב שאתה רושם סיכום בהרצאה מהירה. למילים שחוזרות כל הזמן אתה ממציא קיצור (\"ע\"י\", \"וכו'\"): זה entropy coding. כשהמרצה חוזר על משפט שאמר לפני חמש דקות, אתה פשוט כותב \"(כמו בשורה 12)\": זה back-reference של LZ. ואם המרצה מקריא רשימה של מספרי לוטו אקראיים, שום טריק לא יעזור, ואתה חייב לכתוב כל ספרה. זה data אקראי."
    ),
    sections: [
      {
        h: T("Why data shrinks at all: redundancy and entropy", "למה data בכלל מתכווץ: כפילויות ו-entropy"),
        body: T(
          `<p>Start with the two files from the story. A compressor can only remove what is <strong>predictable</strong>. Claude Shannon gave this a number, <strong>entropy</strong>: how unpredictable each symbol is, in bits, <code>H = -Σ p·log2(p)</code>, where p is how often each symbol appears. A file of 1,000,000 identical bytes has entropy close to 0. A file of uniformly random bytes has 8 bits per byte, the maximum, and <em>cannot</em> be made smaller.</p>
<p>No cleverness gets around this, and a simple count shows why. There are 2^n possible inputs of n bits, but only 2^n - 1 outputs that are shorter, so two inputs would have to share an output. This is the pigeonhole principle, and it means that <strong>no lossless compressor can shrink every input</strong>. Each one bets that real data (logs, JSON, HTML, source code) has patterns, and pays a few bytes of overhead when it doesn't.</p>
<p>You can see both ends of the scale in a minute. Compare the sizes before and after, first for random bytes and then for one log line repeated over and over:</p>
<pre>$ head -c 10M /dev/urandom &gt; random.bin
$ gzip -k random.bin; ls -l random.bin*
-rw-r--r-- 1 me me 10485760 random.bin
-rw-r--r-- 1 me me 10487373 random.bin.gz     # BIGGER: header + "stored" blocks

$ yes '{"level":"info","msg":"request ok","status":200}' | head -c 10M &gt; logs.json
$ gzip -k logs.json; ls -l logs.json.gz
-rw-r--r-- 1 me me    30612 logs.json.gz      # ~340x: pure repetition</pre>
<p>The random file grew, because gzip gave up, stored the bytes as they are and added its header. The repeated line shrank about 340 times. Real logs sit in between, typically <strong>5-15x</strong> with zstd or gzip: the keys and messages repeat, while the timestamps, IDs and latencies change.</p>
<p>Everything so far is <strong>lossless</strong>: gzip, zstd, PNG and FLAC return the exact bytes, which is mandatory for text, code, databases and backups. <strong>Lossy</strong> formats (JPEG, AVIF, H.264, MP3) also throw away information that people won't notice, and get 10-100x on photos and video. The price is that you can never turn a lossy file back into the original.</p>
<blockquote>💡 Real world: encrypted data looks random by design, which is what happened to your backup. That is why you <strong>compress first, then encrypt</strong>: the other order spends CPU and saves nothing. The lesson <a href="#/lesson/compression-in-infra">compression in production</a> shows it on backups.</blockquote>
<p>So a compressor hunts for patterns. The simplest pattern is that some symbols appear more often than others.</p>`,
          `<p>נתחיל משני הקבצים שבסיפור. compressor יכול להסיר רק את מה <strong>שאפשר לנבא</strong>. קלוד שאנון (Shannon) נתן לזה מספר, <strong>entropy</strong>: כמה כל סימן לא צפוי, בביטים. הנוסחה היא <code>H = -Σ p·log2(p)</code>, כש-p הוא השכיחות של כל סימן. בקובץ של מיליון bytes זהים ה-entropy קרובה ל-0. בקובץ של bytes אקראיים לגמרי היא 8 ביטים לכל byte, המקסימום, ואותו <em>אי אפשר</em> להקטין.</p>
<p>שום תחכום לא עוקף את זה, וספירה פשוטה מראה למה. יש יותר קלטים אפשריים באורך n ביטים מאשר פלטים קצרים יותר, ולכן שני קלטים היו חייבים לקבל את אותו פלט. זה עקרון שובך היונים, והמשמעות שלו היא ש<strong>אין compressor ללא איבוד שמקטין כל קלט</strong>. כל אחד מהם מהמר על כך שב-data אמיתי (לוגים, JSON, HTML, קוד) יש דפוסים, ומשלם כמה bytes של overhead כשאין.</p>
<p>את שני הקצוות אפשר לראות תוך דקה. השווה את הגדלים לפני ואחרי, קודם על bytes אקראיים ואז על שורת לוג אחת שחוזרת שוב ושוב:</p>
<pre>$ head -c 10M /dev/urandom &gt; random.bin
$ gzip -k random.bin; ls -l random.bin*
-rw-r--r-- 1 me me 10485760 random.bin
-rw-r--r-- 1 me me 10487373 random.bin.gz     # BIGGER: header + "stored" blocks

$ yes '{"level":"info","msg":"request ok","status":200}' | head -c 10M &gt; logs.json
$ gzip -k logs.json; ls -l logs.json.gz
-rw-r--r-- 1 me me    30612 logs.json.gz      # ~340x: pure repetition</pre>
<p>הקובץ האקראי גדל, כי gzip ויתר, שמר את ה-bytes כמו שהם והוסיף header משלו. השורה שחוזרת התכווצה בערך פי 340. לוגים אמיתיים נמצאים באמצע, בדרך כלל פי <strong>5-15</strong> עם zstd או gzip: המפתחות וההודעות חוזרים, וה-timestamps, המזהים וה-latency משתנים.</p>
<p>כל מה שראינו עד עכשיו הוא <strong>lossless</strong>, ללא איבוד: gzip, zstd, PNG ו-FLAC מחזירים בדיוק את אותם bytes, וזה חובה לטקסט, לקוד, למסדי נתונים ול-backups. פורמטים של <strong>lossy</strong> (כמו JPEG, AVIF, H.264 ו-MP3) גם זורקים מידע שאנשים לא ישימו לב אליו, ומגיעים לפי 10-100 בתמונות ובווידאו. המחיר: מקובץ lossy אי אפשר לחזור למקור.</p>
<blockquote>💡 מהשטח: data מוצפן נראה אקראי בכוונה, וזה מה שקרה ל-backup שלך. בגלל זה <strong>קודם דוחסים ורק אז מצפינים</strong>: בסדר ההפוך אתה שורף CPU ולא חוסך כלום. השיעור על <a href="#/lesson/compression-in-infra">דחיסה בפרודקשן</a> מראה את זה על backups.</blockquote>
<p>אם כך, compressor מחפש דפוסים. הדפוס הכי פשוט הוא שיש סימנים שמופיעים יותר מאחרים.</p>`
        )
      },
      {
        h: T("Common symbols get short codes: run-length and a worked Huffman example", "סימנים נפוצים מקבלים קוד קצר: run-length ודוגמה מלאה של Huffman"),
        body: T(
          `<p>Before we get to frequencies, here is the most basic trick of all. <strong>Run-length encoding (RLE)</strong> replaces a run with a count: <code>AAAAAAABBB</code> becomes <code>7A3B</code>. It is great for long runs (fax pages, bitmaps, Parquet columns full of the same value) and useless on ordinary text, where letters rarely repeat side by side.</p>
<p>Text needs something else. <strong>Huffman coding</strong> gives each symbol a bit code of its own length: frequent symbols get short codes, rare ones get long codes. Take the 11 characters of <code>ABRACADABRA</code>. A appears five times, so it should be the cheapest. Follow the "Bits used" column:</p>
<table>
<tr><th>Symbol</th><th>Count</th><th>Huffman code</th><th>Bits used</th></tr>
<tr><td>A</td><td>5</td><td>0</td><td><code>5 × 1 = 5</code></td></tr>
<tr><td>B</td><td>2</td><td>110</td><td><code>2 × 3 = 6</code></td></tr>
<tr><td>R</td><td>2</td><td>111</td><td><code>2 × 3 = 6</code></td></tr>
<tr><td>C</td><td>1</td><td>100</td><td><code>1 × 3 = 3</code></td></tr>
<tr><td>D</td><td>1</td><td>101</td><td><code>1 × 3 = 3</code></td></tr>
<tr><td><strong>Total</strong></td><td>11</td><td></td><td><strong>23 bits</strong></td></tr>
</table>
<p>Where did these codes come from? From a tree that is built by merging the two least frequent nodes again and again. First C(1)+D(1)=2, then B(2)+R(2)=4, then CD(2)+BR(4)=6, and finally A(5)+6=11, the root. A left edge is 0 and a right edge is 1. A joined last, so it sits right under the root and costs one bit.</p>
<p>In this tree no code is the beginning of another code, so the decoder never needs separators. It reads <code>0 110 111 0 100 0 101 0 110 111 0</code> as one stream of bits and always knows where a letter ends.</p>
<p>How good is the result? The string takes 88 bits as ASCII, 33 bits with a fixed 3-bit code, and <strong>23 bits</strong> with Huffman. Its entropy is about 2.04 bits per symbol, times 11 ≈ <strong>22.4 bits</strong>. That is the theoretical floor, so here Huffman is within one bit of it.</p>
<p>Huffman does have a limit: each symbol costs a <em>whole</em> number of bits. A symbol with 95% probability carries only 0.07 bits of information and still costs 1. <strong>Arithmetic coding</strong> and <strong>ANS</strong> (Asymmetric Numeral Systems) remove that waste. zstd uses <strong>FSE</strong>, an implementation of tANS, together with Huffman for the literals, and that is a big part of why it beats DEFLATE at the same speed.</p>
<p>This whole family is called entropy coding, and it looks at one symbol at a time. In a log file the big repetitions are much longer than one symbol.</p>`,
          `<p>לפני השכיחויות, הנה הטריק הכי בסיסי שיש. <strong>RLE</strong> (קיצור של Run-length encoding) מחליף רצף בספירה: <code>AAAAAAABBB</code> הופך ל-<code>7A3B</code>. זה מעולה לרצפים ארוכים (דפי פקס, bitmaps, עמודות Parquet מלאות באותו ערך) וחסר תועלת על טקסט רגיל, שבו אותיות כמעט לא חוזרות זו אחרי זו.</p>
<p>לטקסט צריך משהו אחר. <strong>Huffman coding</strong> נותן לכל סימן קוד ביטים באורך משלו: סימנים נפוצים מקבלים קוד קצר, ונדירים מקבלים קוד ארוך. ניקח את אחד עשר התווים של <code>ABRACADABRA</code>. האות A מופיעה חמש פעמים, ולכן היא צריכה להיות הכי זולה. עקוב אחרי עמודת הביטים:</p>
<table>
<tr><th>סימן</th><th>מופעים</th><th>קוד Huffman</th><th>ביטים</th></tr>
<tr><td>A</td><td>5</td><td>0</td><td><code>5 × 1 = 5</code></td></tr>
<tr><td>B</td><td>2</td><td>110</td><td><code>2 × 3 = 6</code></td></tr>
<tr><td>R</td><td>2</td><td>111</td><td><code>2 × 3 = 6</code></td></tr>
<tr><td>C</td><td>1</td><td>100</td><td><code>1 × 3 = 3</code></td></tr>
<tr><td>D</td><td>1</td><td>101</td><td><code>1 × 3 = 3</code></td></tr>
<tr><td><strong>סה"כ</strong></td><td>11</td><td></td><td><strong>23 ביטים</strong></td></tr>
</table>
<p>מאיפה הגיעו הקודים האלה? מעץ שבונים כך: כל פעם מאחדים את שני הצמתים הכי פחות שכיחים. קודם C ו-D (ביחד 2), אחר כך B ו-R (ביחד 4), אחר כך שני הצמתים החדשים (ביחד 6), ולבסוף A עם ה-6, לשורש של 11. ענף שמאלי הוא 0 וענף ימני הוא 1. האות A הצטרפה אחרונה, ולכן היא יושבת ממש מתחת לשורש ועולה ביט אחד.</p>
<p>בעץ כזה אף קוד אינו תחילית של קוד אחר, ולכן ה-decoder לא צריך מפרידים. הוא קורא את <code>0 110 111 0 100 0 101 0 110 111 0</code> כזרם אחד של ביטים, ותמיד יודע איפה נגמרת אות.</p>
<p>כמה טובה התוצאה? המחרוזת תופסת 88 ביטים ב-ASCII, ועם קוד קבוע של 3 ביטים לאות היא תופסת 33. עם Huffman נשארים <strong>23 ביטים</strong>. ה-entropy שלה היא בערך 2.04 ביטים לסימן, כפול 11, כלומר <strong>כ-22.4 ביטים</strong>. זו הרצפה התיאורטית, ו-Huffman נמצא כאן במרחק של פחות מביט אחד ממנה.</p>
<p>יש ל-Huffman מגבלה: כל סימן עולה מספר <em>שלם</em> של ביטים. סימן עם הסתברות של 95% נושא רק 0.07 ביט של מידע, ועדיין עולה ביט שלם. <strong>Arithmetic coding</strong> ו-<strong>ANS</strong> (Asymmetric Numeral Systems) מעלימים את הבזבוז הזה. zstd משתמש ב-<strong>FSE</strong>, מימוש של tANS, יחד עם Huffman ל-literals, וזה חלק גדול מהסיבה שהוא מנצח את DEFLATE באותה מהירות.</p>
<p>כל המשפחה הזו נקראת entropy coding, והיא מסתכלת על סימן אחד בכל פעם. בקובץ לוג החזרות הגדולות ארוכות הרבה יותר מסימן אחד.</p>`
        )
      },
      {
        h: T("Repeated strings become pointers: LZ77, and DEFLATE = LZ77 + Huffman", "מחרוזות שחוזרות הופכות למצביעים: LZ77, ו-DEFLATE שהוא LZ77 ועוד Huffman"),
        body: T(
          `<p>Look at any log: <code>"level":"info"</code> appears in every line. Shorter codes for the letters help a little, but it's better not to write the string again at all. That is the idea of <strong>LZ77</strong> (Lempel and Ziv, 1977). It keeps a <strong>window</strong> of recently seen bytes, and when a string repeats it writes a <strong>(distance, length)</strong> pair: "go back N bytes and copy L bytes".</p>
<p>In this short sentence (an underscore stands for a space), find the three places where a pair replaces letters:</p>
<pre>input:  the cat sat on the mat
tokens: t h e _ c a t _ s [back 4, copy 3] o n _ [back 15, copy 4] m [back 11, copy 2]
                           "at "                  "the "              "at"</pre>
<p>The word "the " was already in the window, 15 bytes back, so four letters became one pair. A match may even overlap itself, which gives RLE for free: <code>a [back 1, copy 9]</code> means ten <code>a</code>s.</p>
<p>Now put the two ideas together and you have the most common compressor in the world. <strong>DEFLATE</strong> (RFC 1951) is LZ77 with a <strong>32 KB window</strong> and matches of 3 to 258 bytes, followed by <strong>Huffman</strong> codes over the literals, lengths and distances that came out. It sits inside gzip, zlib, zip and PNG, and these wrappers differ only in their headers and checksums:</p>
<table>
<tr><th>Format</th><th>What it adds around DEFLATE</th><th>Used by</th></tr>
<tr><td>raw DEFLATE</td><td>nothing</td><td>inside zip, PNG (via zlib)</td></tr>
<tr><td>zlib (RFC 1950)</td><td>2-byte header + Adler-32</td><td>PNG, many libraries, HTTP <code>deflate</code></td></tr>
<tr><td>gzip (RFC 1952)</td><td>10-byte header (name, mtime) + CRC-32 + size mod 2^32</td><td><code>.gz</code> files, HTTP <code>gzip</code></td></tr>
</table>
<p>The window size is the main design choice of every LZ codec. DEFLATE's 32 KB fitted the memory budgets of the 1990s. zstd defaults to a few MB and can go to 128 MB and more with <code>--long</code>, and xz can use hundreds of MB. A bigger window finds repeats that are further apart, such as two copies of the same 5 MB file inside a tarball. The cost is memory on <strong>both</strong> sides, because the decompressor needs the window too.</p>
<blockquote>⚠️ Production tip: the gzip format stores the uncompressed size <em>mod 2^32</em>. Before gzip 1.12 (2022), <code>gzip -l</code> printed that field, so on a 6 GB file it reported a wrong size and a wrong ratio. Newer versions decompress the whole file to count, which is correct but slow. <code>zcat file.gz | wc -c</code> gives the true size on every version.</blockquote>
<p>We have two building blocks: find repeats, then shorten the codes. Every other codec on the list is a different mix of them.</p>`,
          `<p>הסתכל על כל לוג: <code>"level":"info"</code> מופיע בכל שורה. קוד קצר יותר לאותיות עוזר קצת, אבל עדיף פשוט לא לכתוב את המחרוזת שוב. זה הרעיון של <strong>LZ77</strong> (של Lempel ו-Ziv, מ-1977). הוא מחזיק <strong>חלון</strong> של bytes שנראו לאחרונה, וכשמחרוזת חוזרת הוא כותב זוג של <strong>(מרחק, אורך)</strong>: "חזור N bytes אחורה והעתק L bytes".</p>
<p>במשפט הקצר הזה (קו תחתון מסמן רווח), מצא את שלושת המקומות שבהם זוג כזה מחליף אותיות:</p>
<pre>input:  the cat sat on the mat
tokens: t h e _ c a t _ s [back 4, copy 3] o n _ [back 15, copy 4] m [back 11, copy 2]
                           "at "                  "the "              "at"</pre>
<p>המילה the והרווח שאחריה כבר היו בחלון, 15 bytes אחורה, ולכן ארבעה תווים הפכו לזוג אחד. התאמה יכולה אפילו לחפוף לעצמה, וככה מקבלים RLE בחינם: <code>a [back 1, copy 9]</code> נותן עשר פעמים <code>a</code>.</p>
<p>עכשיו מחברים את שני הרעיונות ומקבלים את ה-compressor הכי נפוץ בעולם. <strong>DEFLATE</strong> (RFC 1951) הוא LZ77 עם <strong>חלון של 32 KB</strong> והתאמות באורך 3 עד 258 bytes, ואחריו קודי <strong>Huffman</strong> על ה-literals, האורכים והמרחקים שיצאו. הוא נמצא בתוך gzip, zlib, zip ו-PNG, והעטיפות האלה שונות זו מזו רק ב-headers וב-checksums:</p>
<table>
<tr><th>פורמט</th><th>מה הוא מוסיף מסביב ל-DEFLATE</th><th>איפה משתמשים בו</th></tr>
<tr><td>raw DEFLATE</td><td>כלום</td><td>בתוך zip, ו-PNG (דרך zlib)</td></tr>
<tr><td>zlib (RFC 1950)</td><td>header של 2 bytes ו-Adler-32</td><td>PNG, הרבה ספריות, <code>deflate</code> ב-HTTP</td></tr>
<tr><td>gzip (RFC 1952)</td><td>header של 10 bytes (שם, mtime), CRC-32, וגודל modulo <code>2^32</code></td><td>קבצי <code>.gz</code>, <code>gzip</code> ב-HTTP</td></tr>
</table>
<p>גודל החלון הוא ההחלטה התכנונית המרכזית בכל codec ממשפחת LZ. ה-32 KB של DEFLATE התאימו לתקציבי הזיכרון של שנות ה-90. zstd משתמש כברירת מחדל בכמה MB ויכול להגיע ל-128 MB ויותר עם <code>--long</code>, ו-xz יכול להשתמש במאות MB. חלון גדול יותר מוצא חזרות רחוקות יותר, כמו שני עותקים של אותו קובץ של 5 MB בתוך tarball. המחיר הוא זיכרון <strong>בשני הצדדים</strong>, כי גם ה-decompressor צריך את החלון.</p>
<blockquote>⚠️ טיפ לפרודקשן: הפורמט של gzip שומר את הגודל הלא דחוס modulo <code>2^32</code>. לפני גרסה 1.12 של gzip (מ-2022), הפקודה <code>gzip -l</code> הדפיסה את השדה הזה, ולכן על קובץ של 6 GB היא דיווחה גודל ויחס שגויים. גרסאות חדשות יותר פורסות את כל הקובץ כדי לספור, וזה נכון אבל איטי. הפקודה <code>zcat file.gz | wc -c</code> נותנת את הגודל האמיתי בכל גרסה.</blockquote>
<p>יש לנו שתי אבני בניין: למצוא חזרות, ואז לקצר את הקודים. כל codec אחר ברשימה הוא תערובת אחרת שלהן.</p>`
        )
      },
      {
        h: T("The codec family: what actually differs", "משפחת ה-codecs: מה באמת שונה ביניהם"),
        body: T(
          `<p>All modern general-purpose codecs are "something from the LZ family plus an entropy coder". They differ in three things: how big the window is, how hard they search for matches, and what the entropy stage does. As you read the table, look at the "Inside" column first, because it explains the rest of the row:</p>
<table>
<tr><th>Codec</th><th>Inside</th><th>Strength</th><th>Typical home</th></tr>
<tr><td>gzip / zlib</td><td>LZ77 (32 KB) + Huffman</td><td>Universal: every tool, browser and language</td><td>HTTP fallback, <code>.tar.gz</code>, PNG</td></tr>
<tr><td>zstd (RFC 8878)</td><td>LZ (MB-sized window) + Huffman + FSE</td><td>Levels from <code>--fast=N</code> to 22; fast decompression at every level; dictionaries; multithreading</td><td>Kafka, Parquet, ClickHouse, backups, Linux kernel/btrfs, packages</td></tr>
<tr><td>Brotli (RFC 7932)</td><td>LZ77 + Huffman + context modeling + a <strong>built-in ~120 KB dictionary</strong> of common web strings</td><td>Best ratio on small text (HTML/CSS/JS), levels 0-11; level 11 is slow to compress</td><td>HTTP (<code>br</code>), WOFF2 fonts</td></tr>
<tr><td>LZ4</td><td>LZ only, no entropy stage</td><td>Decompression at GB/s per core</td><td>Postgres TOAST, ZFS, RAM/swap compression, Kafka</td></tr>
<tr><td>Snappy</td><td>LZ only</td><td>Similar to LZ4; Google heritage</td><td>Parquet/ORC default in many tools, Cassandra, LevelDB</td></tr>
<tr><td>xz / LZMA2</td><td>LZ (huge window) + range coder</td><td>High ratio, slow compress, ~100 MB/s decompress</td><td>Release tarballs, distro packages, <code>.7z</code></td></tr>
<tr><td>bzip2</td><td>Burrows-Wheeler transform + MTF + Huffman</td><td>Good ratio on text, slow both ways</td><td>Legacy archives; mostly replaced by xz and zstd</td></tr>
</table>
<p>LZ4 and Snappy skip the entropy stage altogether, and that is where their speed comes from. Brotli goes the other way and brings its own dictionary. A 2 KB JSON or HTML file has almost no internal repetition, but words like <code>&lt;div class="</code>, <code>function</code> and <code>Content-Type</code> are already "in the window" before the first byte arrives. That's why it wins on tiny responses.</p>
<p>How much do these differences matter? Here are indicative numbers from the <strong>zstd project's own benchmark</strong> (lzbench, Silesia corpus, one core of a Core i7-9700K, zstd 1.5.7). Compare the ratio of each row with its two speeds:</p>
<table>
<tr><th>Codec</th><th>Ratio</th><th>Compress</th><th>Decompress</th></tr>
<tr><td>zstd -1</td><td>2.896</td><td>510 MB/s</td><td>1550 MB/s</td></tr>
<tr><td>brotli -1</td><td>2.883</td><td>290 MB/s</td><td>425 MB/s</td></tr>
<tr><td>zlib (gzip) -1</td><td>2.743</td><td>105 MB/s</td><td>390 MB/s</td></tr>
<tr><td>zstd --fast=4</td><td>2.146</td><td>665 MB/s</td><td>2050 MB/s</td></tr>
<tr><td>lz4</td><td>2.101</td><td>675 MB/s</td><td>3850 MB/s</td></tr>
<tr><td>snappy</td><td>2.089</td><td>520 MB/s</td><td>1500 MB/s</td></tr>
</table>
<p>At about the same ratio, zstd compresses almost five times faster than zlib. LZ4 gives up a good part of the ratio and decompresses more than twice as fast as zstd. Read these numbers as shapes, not as promises for your data and your CPU.</p>
<p>The table also shows only the fast levels. At high levels the picture changes: <code>xz -9</code> and <code>zstd -19</code> reach ratios around 4 on the same corpus, but compress at only a few MB/s. When is that worth it?</p>`,
          `<p>כל ה-codecs הכלליים המודרניים הם "משהו ממשפחת LZ ועוד entropy coder". הם נבדלים בשלושה דברים: גודל החלון, כמה הם מתאמצים בחיפוש התאמות, ומה עושה שלב ה-entropy. כשאתה קורא את הטבלה, התחל מהעמודה "מה בפנים", כי היא מסבירה את שאר השורה:</p>
<table>
<tr><th>Codec</th><th>מה בפנים</th><th>החוזקה</th><th>איפה תפגוש אותו</th></tr>
<tr><td>gzip / zlib</td><td>LZ77 (32 KB) ו-Huffman</td><td>אוניברסלי: כל כלי, דפדפן ושפה</td><td>fallback ב-HTTP, <code>.tar.gz</code>, PNG</td></tr>
<tr><td>zstd (RFC 8878)</td><td>LZ (חלון בגודל MB-ים), Huffman ו-FSE</td><td>רמות מ-<code>--fast=N</code> ועד 22; פריסה מהירה בכל רמה; dictionaries; multithreading</td><td>Kafka, Parquet, ClickHouse, backups, הקרנל של Linux ו-btrfs, חבילות</td></tr>
<tr><td>Brotli (RFC 7932)</td><td>LZ77, Huffman, context modeling ו-<strong>dictionary מובנה של כ-120 KB</strong> של מחרוזות web נפוצות</td><td>יחס הכי טוב על טקסט קטן (HTML, CSS, JS), רמות 0-11; רמה 11 איטית בדחיסה</td><td>HTTP (<code>br</code>), פונטים ב-WOFF2</td></tr>
<tr><td>LZ4</td><td>רק LZ, בלי שלב entropy</td><td>פריסה במהירות של GB לשנייה לכל core</td><td>TOAST של Postgres, ZFS, דחיסת RAM ו-swap, Kafka</td></tr>
<tr><td>Snappy</td><td>רק LZ</td><td>דומה ל-LZ4, במקור של Google</td><td>ברירת מחדל של Parquet ו-ORC בהרבה כלים, Cassandra, LevelDB</td></tr>
<tr><td>xz / LZMA2</td><td>LZ (חלון ענק) ו-range coder</td><td>יחס גבוה, דחיסה איטית, פריסה בערך 100 MB/s</td><td>tarballs של releases, חבילות של הפצות, <code>.7z</code></td></tr>
<tr><td>bzip2</td><td>Burrows-Wheeler transform, MTF ו-Huffman</td><td>יחס טוב על טקסט, איטי בשני הכיוונים</td><td>ארכיונים ישנים; ברובו הוחלף ב-xz וב-zstd</td></tr>
</table>
<p>LZ4 ו-Snappy מדלגים לגמרי על שלב ה-entropy, ומשם מגיעה המהירות שלהם. Brotli הולך בכיוון ההפוך ומביא dictionary משלו. בקובץ JSON או HTML של 2 KB כמעט אין חזרות פנימיות, אבל מילים כמו <code>&lt;div class="</code>, <code>function</code> ו-<code>Content-Type</code> כבר "נמצאות בחלון" לפני שה-byte הראשון מגיע. לכן הוא מנצח בתשובות קטנטנות.</p>
<p>כמה ההבדלים האלה משנים? הנה מספרים להמחשה מתוך <strong>ה-benchmark של פרויקט zstd עצמו</strong> (lzbench, ה-corpus של Silesia, core אחד של Core i7-9700K, גרסה 1.5.7 של zstd). השווה בכל שורה את היחס לשתי המהירויות:</p>
<table>
<tr><th>Codec</th><th>יחס</th><th>דחיסה</th><th>פריסה</th></tr>
<tr><td>zstd -1</td><td>2.896</td><td>510 MB/s</td><td>1550 MB/s</td></tr>
<tr><td>brotli -1</td><td>2.883</td><td>290 MB/s</td><td>425 MB/s</td></tr>
<tr><td>zlib (gzip) -1</td><td>2.743</td><td>105 MB/s</td><td>390 MB/s</td></tr>
<tr><td>zstd --fast=4</td><td>2.146</td><td>665 MB/s</td><td>2050 MB/s</td></tr>
<tr><td>lz4</td><td>2.101</td><td>675 MB/s</td><td>3850 MB/s</td></tr>
<tr><td>snappy</td><td>2.089</td><td>520 MB/s</td><td>1500 MB/s</td></tr>
</table>
<p>ביחס דומה, zstd דוחס כמעט פי חמישה מהר יותר מ-zlib. LZ4 מוותר על חלק ניכר מהיחס, ופורס יותר מפי שניים מהר מ-zstd. קרא את המספרים כצורה כללית, לא כהבטחה ל-data ול-CPU שלך.</p>
<p>הטבלה גם מראה רק את הרמות המהירות. ברמות גבוהות התמונה משתנה: <code>xz -9</code> ו-<code>zstd -19</code> מגיעים ליחס של בערך 4 על אותו corpus, אבל דוחסים רק בכמה MB לשנייה. מתי זה משתלם?</p>`
        )
      },
      {
        h: T("Levels, the speed/ratio trade-off, and trained dictionaries", "רמות דחיסה, מהירות מול יחס, ו-dictionaries מאומנים"),
        body: T(
          `<p>A <strong>level</strong> tells the compressor how hard to search for matches. Higher levels cost CPU and memory while compressing, but for zstd, LZ4 and Brotli the <strong>decompression speed barely changes</strong>. So the question is how many times you compress compared to how many times you read:</p>
<ul>
<li><strong>Compress once, read many times</strong> (static web assets, release packages, cold archives): use a high level, such as <code>brotli -q 11</code> or <code>zstd -19</code>. You pay once, at build time.</li>
<li><strong>Compress on every request or every write</strong> (HTTP on the fly, Kafka producers, DB pages): use a low level, such as <code>zstd -1</code> to <code>-3</code>, gzip 4-6, Brotli 4-5, or LZ4.</li>
</ul>
<p>Inside that rule, measure on your own data. zstd has a benchmark built in. Follow the compression speed (the first MB/s number) and the ratio in the parentheses as the level goes up:</p>
<pre>$ zstd -b1 -e19 access.log          # benchmark levels 1..19 in memory
 1#access.log      : 524288000 ->  61203911 (x8.566),  612.4 MB/s, 2210.7 MB/s
 3#access.log      : 524288000 ->  53904412 (x9.726),  402.1 MB/s, 2150.3 MB/s
 9#access.log      : 524288000 ->  45111207 (x11.62),   98.6 MB/s, 2290.0 MB/s
19#access.log      : 524288000 ->  36550980 (x14.34),    3.1 MB/s, 1985.2 MB/s
# (one laptop, one log file: your numbers will differ. Note decompression stays ~2 GB/s.)

$ time gzip -6 -k access.log; time zstd -3 -T0 access.log</pre>
<p>From level 1 to level 19 the ratio went from 8.6 to 14.3, and compression became almost 200 times slower. Decompression stayed around 2 GB/s all the way. For a file you write once, level 19 is a bargain. For a log stream it would eat a core and still fall behind.</p>
<p><strong>Small messages are a different problem.</strong> A 600-byte JSON event has nothing earlier to point back to, so no level helps much. zstd can <strong>train a dictionary</strong> from samples, and then both sides start with the common keys and values already loaded. Note that the same dictionary file appears in both directions:</p>
<pre>$ zstd --train samples/*.json -o events.dict     # default dict size ~110 KB
$ zstd -D events.dict event.json -o event.json.zst
$ zstd -d -D events.dict event.json.zst</pre>
<p>On small, similar records this often multiplies the ratio several times (the zstd docs show large gains for records of a few KB or less; measure yours). The catch is that the dictionary is now part of your protocol. Give it versions (zstd embeds a dictionary ID in each frame), ship it to every reader, and retrain it when the schema drifts. The web has a standard way to do this over HTTP, <strong>Compression Dictionary Transport</strong> (RFC 9842), covered in <a href="#/lesson/compression-in-infra">compression in production</a>.</p>
<p>A dictionary solves the "many small things" problem for messages. For files there is an older solution, and it hides inside the name <code>.tar.gz</code>.</p>`,
          `<p><strong>רמה</strong> אומרת ל-compressor כמה להתאמץ בחיפוש התאמות. רמות גבוהות עולות CPU וזיכרון בזמן הדחיסה, אבל ב-zstd, LZ4 ו-Brotli <strong>מהירות הפריסה כמעט לא משתנה</strong>. לכן השאלה היא כמה פעמים דוחסים לעומת כמה פעמים קוראים:</p>
<ul>
<li><strong>דוחסים פעם אחת וקוראים הרבה פעמים</strong> (assets סטטיים של web, חבילות release, ארכיונים קרים): רמה גבוהה, כמו <code>brotli -q 11</code> או <code>zstd -19</code>. משלמים פעם אחת, בזמן ה-build.</li>
<li><strong>דוחסים בכל בקשה או בכל כתיבה</strong> (HTTP בזמן אמת, producers של Kafka, דפים של DB): רמה נמוכה. ב-zstd רמות 1 עד 3, ב-gzip רמות 4-6, ב-Brotli רמות 4-5, או LZ4.</li>
</ul>
<p>בתוך הכלל הזה, מדוד על ה-data שלך. ב-zstd יש benchmark מובנה. עקוב אחרי מהירות הדחיסה (מספר ה-MB/s הראשון) ואחרי היחס שבסוגריים, ככל שהרמה עולה:</p>
<pre>$ zstd -b1 -e19 access.log          # benchmark levels 1..19 in memory
 1#access.log      : 524288000 ->  61203911 (x8.566),  612.4 MB/s, 2210.7 MB/s
 3#access.log      : 524288000 ->  53904412 (x9.726),  402.1 MB/s, 2150.3 MB/s
 9#access.log      : 524288000 ->  45111207 (x11.62),   98.6 MB/s, 2290.0 MB/s
19#access.log      : 524288000 ->  36550980 (x14.34),    3.1 MB/s, 1985.2 MB/s
# (one laptop, one log file: your numbers will differ. Note decompression stays ~2 GB/s.)

$ time gzip -6 -k access.log; time zstd -3 -T0 access.log</pre>
<p>מרמה 1 לרמה 19 היחס עלה מ-8.6 ל-14.3, והדחיסה נהייתה כמעט פי 200 יותר איטית. הפריסה נשארה סביב 2 GB/s לאורך כל הדרך. לקובץ שכותבים פעם אחת, רמה 19 היא מציאה. בזרם של לוגים היא הייתה אוכלת core שלם ועדיין מפגרת.</p>
<p><strong>הודעות קטנות הן בעיה אחרת.</strong> לאירוע JSON של 600 bytes אין לאן להצביע אחורה, ולכן אף רמה לא עוזרת הרבה. zstd יכול <strong>לאמן dictionary</strong> מדוגמאות, ואז שני הצדדים מתחילים כשהמפתחות והערכים הנפוצים כבר טעונים. שים לב שאותו קובץ dictionary מופיע בשני הכיוונים:</p>
<pre>$ zstd --train samples/*.json -o events.dict     # default dict size ~110 KB
$ zstd -D events.dict event.json -o event.json.zst
$ zstd -d -D events.dict event.json.zst</pre>
<p>על רשומות קטנות ודומות זה הרבה פעמים משפר את היחס פי כמה (התיעוד של zstd מראה רווחים גדולים לרשומות של כמה KB ומטה, ומדוד אצלך). המלכודת היא שה-dictionary הופך לחלק מהפרוטוקול שלך. נהל לו גרסאות (zstd מטמיע dictionary ID בכל frame), הפץ אותו לכל מי שקורא, ואמן אותו מחדש כשה-schema משתנה. ל-web יש דרך סטנדרטית לעשות את זה מעל HTTP, <strong>Compression Dictionary Transport</strong> (RFC 9842), והיא מוסברת בשיעור על <a href="#/lesson/compression-in-infra">דחיסה בפרודקשן</a>.</p>
<p>ה-dictionary פותר את בעיית "הרבה דברים קטנים" בהודעות. לקבצים יש פתרון ותיק יותר, והוא מסתתר בשם <code>.tar.gz</code>.</p>`
        )
      },
      {
        h: T("Archives are not compression: tar, zip, 7z, and detecting formats", "ארכיון זה לא דחיסה: tar, zip, 7z, וזיהוי פורמטים"),
        body: T(
          `<p>The double extension is there because two separate jobs are involved. <strong>Archiving</strong> puts many files, with their names and permissions, into one stream. <strong>Compressing</strong> makes a stream smaller. The formats differ in the order in which they do the two, and the last column shows what that costs you:</p>
<table>
<tr><th>Format</th><th>How it combines them</th><th>Consequence</th></tr>
<tr><td><code>.tar.gz</code>, <code>.tar.zst</code>, <code>.tar.xz</code></td><td>tar concatenates files, then the whole stream is compressed ("solid")</td><td>Best ratio across many similar files; to extract one file you decompress everything before it</td></tr>
<tr><td><code>.zip</code></td><td>Each file compressed separately (DEFLATE), central directory at the end</td><td>Random access to one file; worse ratio on many small similar files; Java JARs, Office docs, Python wheels</td></tr>
<tr><td><code>.7z</code></td><td>LZMA2, solid blocks by default</td><td>High ratio; slow; less common on servers</td></tr>
</table>
<p>tar first makes one long stream, so the window sees all the files and a thousand similar configs compress as if they were one. zip compresses each file alone, starts every time with an empty window, and in return can hand you a single file without touching the rest.</p>
<p>These are the commands you'll use, followed by two ways to find out what a file really is, whatever its name says:</p>
<pre>$ tar --zstd -cf site.tar.zst site/                     # GNU tar 1.31+
$ tar -I 'zstd -T0 -10' -cf backup.tar.zst /data        # choose level + all cores
$ tar -tf backup.tar.zst | head                          # list without extracting

$ file *
logs.gz:     gzip compressed data, was "logs", from Unix, original size modulo 2^32 10485760
dump.zst:    Zstandard compressed data (v0.8+), Dictionary ID: None
pkg.xz:      XZ compressed data, checksum CRC64
app.jar:     Java archive data (JAR)

$ gzip -l logs.gz
         compressed        uncompressed  ratio uncompressed_name
              30612            10485760  99.7% logs</pre>
<p>When <code>file</code> isn't installed, <code>xxd file | head -1</code> shows the first bytes, and most formats begin with a fixed signature, the magic bytes: gzip <code>1f 8b</code>, zstd <code>28 b5 2f fd</code>, xz <code>fd 37 7a 58 5a 00</code>, bzip2 <code>BZh</code>, zip <code>PK 03 04</code>, LZ4 frame <code>04 22 4d 18</code>. Raw Brotli has <strong>no magic number</strong>, so you recognize it only from context: the HTTP header or the <code>.br</code> extension.</p>
<blockquote>💡 Real world: a <code>.jar</code>, <code>.docx</code>, <code>.whl</code> and <code>.apk</code> are all zip files. <code>unzip -l</code> works on all of them, and gzipping them again saves almost nothing.</blockquote>
<p>Back to the channel. The log shrank because its lines repeat, and the backup grew because encryption had left nothing to predict. For the nightly logs the answer is zstd at a low level, and for an archive that you write once, a high one. For every new case ask two questions: are there patterns left in this data, and how many times will it be read for each time it's written?</p>
<p>From here, <a href="#/lesson/compression-in-infra">compression in production</a> goes through HTTP, Kafka, databases and backups with the same questions, and <a href="#/lesson/image-compression">image compression</a> shows what you gain when you're allowed to lose information.</p>`,
          `<p>יש סיומת כפולה כי יש כאן שתי עבודות נפרדות. <strong>ארכוב</strong> מכניס הרבה קבצים, עם השמות וההרשאות שלהם, לתוך stream אחד. <strong>דחיסה</strong> מקטינה stream. הפורמטים נבדלים בסדר שבו הם עושים את השתיים, והעמודה האחרונה מראה מה זה עולה לך:</p>
<table>
<tr><th>פורמט</th><th>איך הוא משלב ביניהן</th><th>התוצאה</th></tr>
<tr><td><code>.tar.gz</code>, <code>.tar.zst</code>, <code>.tar.xz</code></td><td>tar משרשר את הקבצים, ואז כל ה-stream נדחס כיחידה אחת ("solid")</td><td>היחס הכי טוב על הרבה קבצים דומים; כדי לחלץ קובץ אחד צריך לפרוס את כל מה שלפניו</td></tr>
<tr><td><code>.zip</code></td><td>כל קובץ נדחס בנפרד (DEFLATE), עם central directory בסוף</td><td>גישה ישירה לקובץ בודד; יחס פחות טוב על הרבה קבצים קטנים ודומים; JAR של Java, מסמכי Office, wheels של Python</td></tr>
<tr><td><code>.7z</code></td><td>LZMA2, בלוקים solid כברירת מחדל</td><td>יחס גבוה; איטי; פחות נפוץ על שרתים</td></tr>
</table>
<p>tar יוצר קודם stream אחד ארוך, ולכן החלון רואה את כל הקבצים, ואלף קובצי config דומים נדחסים כאילו היו אחד. zip דוחס כל קובץ לבד, מתחיל בכל פעם עם חלון ריק, ובתמורה יכול לתת לך קובץ בודד בלי לגעת בשאר.</p>
<p>אלה הפקודות שתשתמש בהן, ואחריהן שתי דרכים לגלות מה קובץ באמת, בלי קשר לשם שלו:</p>
<pre>$ tar --zstd -cf site.tar.zst site/                     # GNU tar 1.31+
$ tar -I 'zstd -T0 -10' -cf backup.tar.zst /data        # choose level + all cores
$ tar -tf backup.tar.zst | head                          # list without extracting

$ file *
logs.gz:     gzip compressed data, was "logs", from Unix, original size modulo 2^32 10485760
dump.zst:    Zstandard compressed data (v0.8+), Dictionary ID: None
pkg.xz:      XZ compressed data, checksum CRC64
app.jar:     Java archive data (JAR)

$ gzip -l logs.gz
         compressed        uncompressed  ratio uncompressed_name
              30612            10485760  99.7% logs</pre>
<p>כשהפקודה <code>file</code> לא מותקנת, <code>xxd file | head -1</code> מראה את ה-bytes הראשונים, ורוב הפורמטים מתחילים בחתימה קבועה, ה-magic bytes: ל-gzip יש <code>1f 8b</code>, ל-zstd יש <code>28 b5 2f fd</code>, ל-xz יש <code>fd 37 7a 58 5a 00</code>, ל-bzip2 יש <code>BZh</code>, ל-zip יש <code>PK 03 04</code>, ול-frame של LZ4 יש <code>04 22 4d 18</code>. ל-Brotli גולמי <strong>אין magic number</strong>, ומזהים אותו רק מההקשר: ה-header של HTTP או הסיומת <code>.br</code>.</p>
<blockquote>💡 מהשטח: קבצי <code>.jar</code>, <code>.docx</code>, <code>.whl</code> ו-<code>.apk</code> הם כולם קבצי zip. הפקודה <code>unzip -l</code> עובדת על כולם, ו-gzip נוסף עליהם כמעט לא חוסך כלום.</blockquote>
<p>נחזור לערוץ. הלוג התכווץ כי השורות שלו חוזרות, וה-backup גדל כי ההצפנה לא השאירה בו שום דבר לנבא. ללוגים של כל לילה התשובה היא zstd ברמה נמוכה, ולארכיון שכותבים פעם אחת רמה גבוהה. בכל מקרה חדש שאל שתי שאלות: האם נשארו ב-data הזה דפוסים, וכמה פעמים יקראו אותו על כל פעם שכותבים?</p>
<p>מכאן, השיעור על <a href="#/lesson/compression-in-infra">דחיסה בפרודקשן</a> עובר עם אותן שאלות על HTTP, Kafka, מסדי נתונים ו-backups, והשיעור על <a href="#/lesson/image-compression">דחיסת תמונות</a> מראה מה מרוויחים כשמותר לאבד מידע.</p>`
        )
      }
    ],
    diagram:
`input bytes
    |
    v
[ LZ stage ]  window of recent bytes; repeats -> (distance, length)
    |          gzip: 32 KB window   zstd: MBs (--long: 128 MB+)   xz: up to 100s of MB
    v
literals + (dist,len) tokens
    |
    v
[ entropy stage ]  frequent symbols -> short codes
    |          gzip: Huffman   zstd: Huffman + FSE (ANS)   brotli: Huffman + context models
    v          lz4 / snappy: no entropy stage (that's why they're so fast)
compressed frame  + header + checksum   (gzip: 1f 8b ... CRC32 | zstd: 28 b5 2f fd ...)`,
    handsOn: [
      { cmd: "head -c 10M /dev/urandom > r.bin && gzip -kv r.bin && zstd -v r.bin",
        what: T("Prove random data doesn't shrink: both tools report ~100% (or slightly bigger).",
                "תוכיח לעצמך ש-data אקראי לא מתכווץ: שני הכלים מדווחים בערך 100% (ואפילו קצת יותר).") },
      { cmd: "zstd -b1 -e19 /var/log/syslog",
        what: T("Benchmark zstd levels 1-19 in memory on a real log: watch the ratio climb while compression speed collapses and decompression speed stays flat.",
                "תריץ benchmark של רמות 1-19 של zstd בזיכרון על לוג אמיתי: היחס עולה, מהירות הדחיסה צונחת, ומהירות הפריסה נשארת קבועה.") },
      { cmd: "for c in 'gzip -6' 'zstd -3' 'xz -6' 'lz4'; do /usr/bin/time -f \"$c %es\" $c -c big.json > /dev/null; done; for c in gzip zstd xz lz4; do $c -c big.json | wc -c; done",
        what: T("Time four codecs on the same file and compare output sizes: the speed/ratio curve on your own data.",
                "תמדוד זמן של ארבעה codecs על אותו קובץ ותשווה את גודל הפלט: עקומת המהירות מול היחס על ה-data שלך.") },
      { cmd: "mkdir s && for i in $(seq 1000); do echo \"{\\\"id\\\":$i,\\\"user\\\":\\\"u$((RANDOM%50))\\\",\\\"event\\\":\\\"click\\\",\\\"page\\\":\\\"/home\\\"}\" > s/$i.json; done && zstd --train s/* -o d.dict && zstd -c s/7.json | wc -c && zstd -D d.dict -c s/7.json | wc -c",
        what: T("Train a dictionary on 1,000 tiny JSON records and compare one record compressed with and without it.",
                "תאמן dictionary על 1,000 רשומות JSON קטנטנות ותשווה רשומה אחת דחוסה איתו ובלעדיו.") },
      { cmd: "file *.gz *.zst *.xz 2>/dev/null; xxd some.file | head -1",
        what: T("Identify compressed formats by their magic bytes.", "תזהה פורמטים דחוסים לפי ה-magic bytes שלהם.") }
    ],
    mnemonic: T(
      "\"Repeat → pointer, common → short, random → hopeless.\" LZ handles repeats, Huffman/ANS handles frequency, and nothing handles randomness.",
      "\"חזרה ← מצביע, נפוץ ← קצר, אקראי ← אבוד.\" LZ מטפל בחזרות, Huffman ו-ANS מטפלים בשכיחות, ושום דבר לא מטפל באקראיות."
    ),
    pitfalls: [
      T("Compressing encrypted or already-compressed data (TLS payloads, .jpg, .mp4, .zip, .gz). You burn CPU and often add bytes. Check with `file` or the magic bytes before adding a compression stage.",
        "לדחוס data מוצפן או כבר דחוס (payload של TLS, קבצי jpg, mp4, zip, gz). אתה שורף CPU והרבה פעמים אפילו מוסיף bytes. תבדוק עם file או עם ה-magic bytes לפני שאתה מוסיף שלב דחיסה."),
      T("Picking the maximum level by reflex. gzip -9 is several times slower than -6 for a ratio gain of 1-3%; zstd -19 compresses at a few MB/s. On the hot path that turns into CPU saturation and latency.",
        "לבחור את הרמה המקסימלית מתוך רפלקס. gzip -9 איטי פי כמה מ-6 בשביל שיפור של 1-3% ביחס, ו-zstd -19 דוחס בכמה MB לשנייה. ב-hot path זה הופך לרוויה של CPU ול-latency."),
      T("Trusting gzip -l on files above 4 GB with gzip older than 1.12: the size field is modulo 2^32, so the ratio it prints is wrong.",
        "לסמוך על gzip -l בקבצים מעל 4 GB כשגרסת ה-gzip ישנה מ-1.12: שדה הגודל הוא modulo 2^32, ולכן היחס שהוא מדפיס שגוי."),
      T("Using zip-style per-file compression for thousands of tiny similar files (or compressing each small record alone). Each file starts with an empty window; a solid tar.zst or a trained dictionary does far better.",
        "להשתמש בדחיסה לכל קובץ בנפרד בסגנון zip על אלפי קבצים קטנים ודומים (או לדחוס כל רשומה קטנה לבד). כל קובץ מתחיל עם חלון ריק; tar.zst שהוא solid או dictionary מאומן יעבדו הרבה יותר טוב.")
    ],
    interview: [
      { q: T("Why can't you compress a file that was already gzipped, or an encrypted file?", "למה אי אפשר לדחוס קובץ שכבר עבר gzip, או קובץ מוצפן?"),
        a: T("Compression removes redundancy. After good compression or encryption the bytes are close to uniformly random, about 8 bits of entropy per byte, so there are no repeats for LZ and no skewed frequencies for Huffman/ANS. A second pass only adds headers. By the pigeonhole principle no lossless compressor can shrink every input, so it must expand some, and these are the ones.",
           "דחיסה מסירה כפילויות. אחרי דחיסה טובה או הצפנה ה-bytes קרובים לאקראיים לגמרי, בערך 8 ביטים של entropy ל-byte, אז אין חזרות ל-LZ ואין שכיחויות מוטות ל-Huffman או ANS. מעבר שני רק מוסיף headers. לפי עקרון שובך היונים אף compressor ללא איבוד לא יכול להקטין כל קלט, ולכן הוא חייב להגדיל חלק מהקלטים, ואלה בדיוק הם.") },
      { q: T("You need to pick a codec for a service that compresses 200 MB/s of logs per node and rarely reads them back. What do you choose and how do you justify it?", "אתה צריך לבחור codec לשירות שדוחס 200 MB/s של לוגים לכל node וכמעט לא קורא אותם בחזרה. מה תבחר ואיך תצדיק?"),
        a: T("zstd at a low level (-1 to -3, maybe -T0). It compresses at several hundred MB/s per core with a much better ratio than LZ4 and is 4-5x faster than gzip at a similar or better ratio. I would prove it with zstd -b on a real sample, check the CPU cost per node against the storage saved per month, and keep the option of recompressing cold data at a higher level later.",
           "zstd ברמה נמוכה (1 עד 3, אולי עם -T0). הוא דוחס בכמה מאות MB לשנייה לכל core, עם יחס הרבה יותר טוב מ-LZ4, ומהיר פי 4-5 מ-gzip ביחס דומה או טוב יותר. הייתי מוכיח את זה עם zstd -b על דוגמה אמיתית, משווה את עלות ה-CPU לכל node מול האחסון שנחסך בחודש, ומשאיר אופציה לדחוס מחדש data קר ברמה גבוהה יותר בהמשך.") },
      { q: T("Why does Brotli beat gzip on small HTML and JS files?", "למה Brotli מנצח את gzip על קבצי HTML ו-JS קטנים?"),
        a: T("Brotli ships a built-in static dictionary (about 120 KB) of strings common on the web, plus context modeling for its Huffman codes. A small file has little internal repetition, so gzip's empty 32 KB window finds few matches, while Brotli can reference dictionary words from the first byte.",
           "ל-Brotli יש dictionary סטטי מובנה (בערך 120 KB) של מחרוזות נפוצות ב-web, ועוד context modeling לקודי ה-Huffman שלו. בקובץ קטן יש מעט חזרות פנימיות, ולכן החלון הריק של 32 KB ב-gzip מוצא מעט התאמות, בזמן ש-Brotli יכול להפנות למילים מה-dictionary כבר מה-byte הראשון.") }
    ],
    quiz: [
      { q: T("In the Huffman example for ABRACADABRA, why does A get a 1-bit code?", "בדוגמת ה-Huffman של ABRACADABRA, למה A מקבל קוד של ביט אחד?"),
        options: [
          T("Because it is the first letter of the string", "כי הוא האות הראשונה במחרוזת"),
          T("Because it is the most frequent symbol (5 of 11), so it is merged last and sits next to the root", "כי הוא הסימן הכי שכיח (5 מתוך 11), ולכן הוא מאוחד אחרון ויושב ליד השורש"),
          T("Because vowels always get shorter codes", "כי תנועות תמיד מקבלות קודים קצרים יותר"),
          T("Because Huffman assigns codes alphabetically", "כי Huffman נותן קודים לפי סדר האלף-בית")
        ],
        answer: 1,
        explain: T("Huffman merges the least frequent nodes first, so rare symbols end up deep in the tree (long codes) and the most frequent symbol stays close to the root (short code).",
                   "Huffman מאחד קודם את הצמתים הכי פחות שכיחים, ולכן סימנים נדירים מגיעים לעומק העץ (קודים ארוכים) והסימן הכי שכיח נשאר ליד השורש (קוד קצר).") },
      { q: T("What is DEFLATE?", "מה זה DEFLATE?"),
        options: [
          T("A Brotli variant with a bigger dictionary", "גרסה של Brotli עם dictionary גדול יותר"),
          T("Burrows-Wheeler transform + Huffman", "Burrows-Wheeler transform ו-Huffman"),
          T("LZ77 with a 32 KB window followed by Huffman coding; the core of gzip, zlib, zip and PNG", "LZ77 עם חלון של 32 KB ואחריו Huffman coding; הליבה של gzip, zlib, zip ו-PNG"),
          T("A lossy algorithm used in JPEG", "אלגוריתם lossy שמשמש ב-JPEG")
        ],
        answer: 2,
        explain: T("RFC 1951: LZ77 back-references in a 32 KB window, then Huffman codes. gzip and zlib are thin wrappers that add headers and checksums.",
                   "RFC 1951: back-references של LZ77 בחלון של 32 KB, ואחר כך קודי Huffman. gzip ו-zlib הם עטיפות דקות שמוסיפות headers ו-checksums.") },
      { q: T("You compress release packages once and they are downloaded millions of times. Which setting makes the most sense?", "אתה דוחס חבילות release פעם אחת, והן יורדות מיליוני פעמים. איזו הגדרה הכי הגיונית?"),
        options: [
          T("A high level such as zstd -19 or xz -9: compression is slow but paid once, and decompression stays fast", "רמה גבוהה כמו zstd -19 או xz -9: הדחיסה איטית אבל משולמת פעם אחת, והפריסה נשארת מהירה"),
          T("LZ4, because download speed only depends on CPU", "LZ4, כי מהירות ההורדה תלויה רק ב-CPU"),
          T("No compression, because clients pay the CPU", "בלי דחיסה, כי הלקוחות משלמים את ה-CPU"),
          T("gzip -1, because higher levels make decompression slower", "gzip -1, כי רמות גבוהות מאטות את הפריסה")
        ],
        answer: 0,
        explain: T("Compress-once/read-many is exactly where high levels pay off. For zstd and similar codecs decompression speed barely depends on the level.",
                   "דוחסים פעם אחת וקוראים הרבה: זה בדיוק המקום שבו רמות גבוהות משתלמות. ב-zstd וב-codecs דומים מהירות הפריסה כמעט לא תלויה ברמה.") },
      { q: T("Why does a trained zstd dictionary help small JSON messages so much?", "למה dictionary מאומן של zstd עוזר כל כך להודעות JSON קטנות?"),
        options: [
          T("It switches zstd to a lossy mode for JSON", "הוא מעביר את zstd למצב lossy עבור JSON"),
          T("It encrypts the keys so they take fewer bytes", "הוא מצפין את המפתחות כך שהם תופסים פחות bytes"),
          T("It removes whitespace from the JSON", "הוא מוחק רווחים מה-JSON"),
          T("A small message has nothing earlier to back-reference; the dictionary pre-loads the window with the common keys and values", "בהודעה קטנה אין למה להפנות אחורה; ה-dictionary טוען מראש את החלון במפתחות ובערכים הנפוצים")
        ],
        answer: 3,
        explain: T("LZ needs history. A dictionary gives every message the same pre-filled history, so repeated keys like \"user_id\" become short back-references from the first byte.",
                   "LZ צריך היסטוריה. dictionary נותן לכל הודעה את אותה היסטוריה מוכנה מראש, וכך מפתחות שחוזרים כמו \"user_id\" הופכים ל-back-references קצרים כבר מה-byte הראשון.") }
    ],
    related: ["compression-in-infra", "image-compression", "filesystems-compared", "linux-text-processing", "media-video-basics"]
  });

  // ------------------------------------------------------------------ 2. compression-in-infra
  INFRA.lessons.push({
    id: "compression-in-infra",
    track: "data",
    order: 93,
    icon: "📦",
    level: 2,
    minutes: 18,
    title: T("Compression in production: HTTP, Kafka, Parquet, databases, logs, backups and images",
             "דחיסה בפרודקשן: HTTP, Kafka, Parquet, מסדי נתונים, לוגים, backups ו-images"),
    tldr: T(
      "Compress once, at the right layer, with a level that matches how often you compress versus read. Text on the web gets Brotli/zstd/gzip negotiated via Accept-Encoding; Kafka compresses whole batches at the producer; Parquet, ClickHouse and Postgres compress columns or values; logs and backups get zstd before encryption. Never compress media, ciphertext or something another layer already compressed.",
      "דוחסים פעם אחת, בשכבה הנכונה, ברמה שמתאימה ליחס בין כמה פעמים דוחסים לכמה פעמים קוראים. טקסט ב-web מקבל Brotli, zstd או gzip לפי משא ומתן ב-Accept-Encoding; Kafka דוחס batches שלמים אצל ה-producer; Parquet, ClickHouse ו-Postgres דוחסים עמודות או ערכים; לוגים ו-backups מקבלים zstd לפני ההצפנה. לעולם לא דוחסים מדיה, ciphertext או משהו ששכבה אחרת כבר דחסה."
    ),
    intro: {
      en: `<p>The monthly cloud bill has grown again, and three teams come to the same meeting. The web team wants a faster site. The data team says the Kafka disks are filling up. The platform team pays for 60 TB of logs that almost nobody reads. Someone says "turn on compression", everyone nods, and a week later the CPU of the proxies has doubled, because now two layers compress the same bytes.</p>
<p>Compression is one of the cheapest savings in infrastructure, but only when it happens once, in the right place. This lesson walks the path of the data, from the browser through the CDN to Kafka, databases, logs, backups and container images. By the end you'll be able to say for each stop whether to compress there, with which codec and level, and what breaks if you get it wrong. If codecs and levels are new to you, start with <a href="#/lesson/compression-fundamentals">compression fundamentals</a>.</p>`,
      he: `<p>חשבון הענן החודשי גדל שוב, ושלושה צוותים מגיעים לאותה ישיבה. צוות ה-web רוצה אתר מהיר יותר. צוות ה-data אומר שהדיסקים של Kafka מתמלאים. צוות ה-platform משלם על 60 TB של לוגים שכמעט אף אחד לא קורא. מישהו אומר "בואו נדליק דחיסה", כולם מהנהנים, ושבוע אחר כך ה-CPU של ה-proxies הוכפל, כי עכשיו שתי שכבות דוחסות את אותם bytes.</p>
<p>דחיסה היא אחד החיסכונות הזולים בתשתיות, אבל רק כשהיא קורית פעם אחת ובמקום הנכון. השיעור הזה הולך במסלול של ה-data, מהדפדפן דרך ה-CDN אל Kafka, מסדי נתונים, לוגים, backups ו-container images. בסוף תדע להגיד על כל תחנה אם לדחוס בה, באיזה codec ובאיזו רמה, ומה נשבר כשטועים. אם codecs ורמות חדשים לך, התחל מהשיעור על <a href="#/lesson/compression-fundamentals">דחיסה מהיסוד</a>.</p>`
    },
    analogy: T(
      "Compression in a stack is like vacuum-packing for a move. It pays off for clothes (text, logs, JSON), it is pointless for a box of bricks (JPEGs, video, encrypted blobs), and it makes no sense to vacuum-pack something that is already vacuum-packed. The question is never \"should we vacuum-pack?\" but \"which box, at which station, and who unpacks it?\"",
      "דחיסה ב-stack היא כמו אריזה בוואקום לקראת מעבר דירה. זה משתלם לבגדים (טקסט, לוגים, JSON), זה חסר טעם לארגז לבנים (JPEG, וידאו, blobs מוצפנים), ואין שום היגיון לארוז בוואקום משהו שכבר ארוז בוואקום. השאלה אף פעם לא \"לארוז בוואקום או לא?\" אלא \"איזה ארגז, באיזו תחנה, ומי פותח אותו?\""
    ),
    sections: [
      {
        h: T("HTTP: the browser offers, the server picks", "HTTP: הדפדפן מציע, השרת בוחר"),
        body: T(
          `<p>Start with the web team. In HTTP, compression is a short negotiation: the browser lists what it can decode, and the server picks one and labels the body. Look for the two matching headers:</p>
<pre>GET /app.js HTTP/2
accept-encoding: gzip, deflate, br, zstd

HTTP/2 200
content-type: text/javascript
content-encoding: br
vary: Accept-Encoding</pre>
<p>The browser offered four encodings and the server answered with Brotli (<code>br</code>). The last line is easy to skip and important. <code>Vary: Accept-Encoding</code> tells every cache on the way to keep a separate copy per encoding. Forget it, and a CDN can serve Brotli bytes to a client that only speaks gzip.</p>
<p>Which encodings can you count on? This is the support as of late 2026:</p>
<table>
<tr><th>Encoding</th><th>Browsers</th><th>CDNs (examples)</th></tr>
<tr><td><code>gzip</code></td><td>Everything, forever</td><td>Everyone</td></tr>
<tr><td><code>br</code></td><td>All current browsers, over HTTPS only</td><td>CloudFront, Cloudflare, Fastly, Azure Front Door, Akamai</td></tr>
<tr><td><code>zstd</code></td><td>Chrome/Edge 123+, Firefox 126+; Safari on iOS 26.3+, and on a Mac only with macOS 26.3 or later (per caniuse)</td><td>Cloudflare (default to visitors on its Free plan, opt-in by Compression Rules on others); CloudFront's docs list only gzip and Brotli</td></tr>
</table>
<p>In short, gzip works everywhere, Brotli works on every current browser, and zstd is a good addition as long as something else is there as a fallback. Three more rules hold with every server and CDN.</p>
<ul>
<li><strong>Only compress text-like types</strong>: HTML, CSS, JS, JSON, SVG, XML, wasm, and fonts other than WOFF2. JPEG, PNG, WebP, AVIF, MP4, WOFF2, zip and gz are already compressed.</li>
<li><strong>Skip tiny bodies</strong> (under ~1 KB): headers and framing cost more than you save. CloudFront only compresses objects between 1,000 and 10,000,000 bytes.</li>
<li><strong>Compress at exactly one hop.</strong> CloudFront and Cloudflare both leave a response alone if the origin already sent <code>Content-Encoding</code>. Problems start when a middle layer strips that header but keeps the compressed bytes. That is the failure from the opening meeting, and you can practice it in the on-call scenario <a href="#/oncall/double-compression-cpu-spike">double compression</a>.</li>
</ul>
<blockquote>💡 Real world: dynamic responses are compressed on the fly at a low level (Brotli 4-5, gzip 5-6, zstd 3), because a user is waiting. Static assets should be <strong>pre-compressed at build time</strong> at the maximum level.</blockquote>
<p>How do you compress at build time, and is it always safe to compress a response?</p>`,
          `<p>נתחיל מצוות ה-web. ב-HTTP, דחיסה היא משא ומתן קצר: הדפדפן מפרט מה הוא יודע לפענח, והשרת בוחר אחד ומסמן את ה-body. חפש את שני ה-headers שמתאימים זה לזה:</p>
<pre>GET /app.js HTTP/2
accept-encoding: gzip, deflate, br, zstd

HTTP/2 200
content-type: text/javascript
content-encoding: br
vary: Accept-Encoding</pre>
<p>הדפדפן הציע ארבעה encodings, והשרת ענה עם Brotli (<code>br</code>). על השורה האחרונה קל לדלג, והיא חשובה. ה-header <code>Vary: Accept-Encoding</code> אומר לכל cache בדרך לשמור עותק נפרד לכל encoding. אם תשכח אותו, CDN עלול להגיש bytes של Brotli ללקוח שמבין רק gzip.</p>
<p>על אילו encodings אפשר לסמוך? זה מצב התמיכה בסוף 2026:</p>
<table>
<tr><th>Encoding</th><th>דפדפנים</th><th>CDN-ים (דוגמאות)</th></tr>
<tr><td><code>gzip</code></td><td>כולם, מאז ומעולם</td><td>כולם</td></tr>
<tr><td><code>br</code></td><td>כל הדפדפנים העדכניים, רק מעל HTTPS</td><td>CloudFront, Cloudflare, Fastly, Azure Front Door, Akamai</td></tr>
<tr><td><code>zstd</code></td><td>Chrome ו-Edge מגרסה 123 ו-Firefox מגרסה 126; ב-Safari לפי caniuse: ב-iOS מגרסה 26.3, וב-Mac רק עם macOS 26.3 ומעלה</td><td>Cloudflare (ברירת מחדל ללקוחות בתוכנית ה-Free, ובאחרות דרך Compression Rules); בתיעוד של CloudFront מופיעים רק gzip ו-Brotli</td></tr>
</table>
<p>בקיצור, gzip עובד בכל מקום, Brotli עובד בכל דפדפן עדכני, ו-zstd הוא תוספת טובה כל עוד יש גם encoding אחר כ-fallback. שלושה כללים נוספים נכונים בכל שרת ובכל CDN.</p>
<ul>
<li><strong>דוחסים רק סוגים שדומים לטקסט</strong>: HTML, CSS, JS, JSON, SVG, XML, wasm, ופונטים שאינם WOFF2. קבצי JPEG, PNG, WebP, AVIF, MP4, WOFF2, zip ו-gz כבר דחוסים.</li>
<li><strong>מדלגים על bodies קטנטנים</strong> (פחות מ-1 KB בערך): ה-headers וה-framing עולים יותר ממה שנחסך. CloudFront דוחס רק אובייקטים בגודל שבין 1,000 ל-10,000,000 bytes.</li>
<li><strong>דוחסים בדיוק ב-hop אחד.</strong> גם CloudFront וגם Cloudflare לא נוגעים בתשובה אם ה-origin כבר שלח <code>Content-Encoding</code>. הבעיות מתחילות כששכבה באמצע מוחקת את ה-header אבל משאירה את ה-bytes הדחוסים. זו התקלה מהישיבה שבפתיחה, ואפשר לתרגל אותה בתרחיש ה-on-call על <a href="#/oncall/double-compression-cpu-spike">דחיסה כפולה</a>.</li>
</ul>
<blockquote>💡 מהשטח: תשובות דינמיות נדחסות בזמן אמת ברמה נמוכה (רמה 4-5 ב-Brotli, רמה 5-6 ב-gzip, ורמה 3 ב-zstd), כי יש משתמש שמחכה. assets סטטיים כדאי <strong>לדחוס מראש בזמן ה-build</strong> ברמה המקסימלית.</blockquote>
<p>איך דוחסים בזמן ה-build, והאם תמיד בטוח לדחוס תשובה?</p>`
        )
      },
      {
        h: T("Static assets, dictionaries, and when compression leaks a secret", "Assets סטטיים, dictionaries, ומתי דחיסה מדליפה סוד"),
        body: T(
          `<p>A JavaScript bundle changes only on deploy and is downloaded thousands of times. So compress it once, at the highest level, and let the server pick the right file. The first half of this sample is the build step, and the second half is the nginx config that serves the result:</p>
<pre># build step
find dist -type f \\( -name '*.js' -o -name '*.css' -o -name '*.html' -o -name '*.svg' -o -name '*.json' \\) \\
  -exec brotli -k -q 11 {} \\; -exec gzip -k -9 {} \\;
# dist/app.3f9c.js  412 KB  -&gt;  app.3f9c.js.gz 118 KB  -&gt;  app.3f9c.js.br 98 KB  (typical shape)

# nginx
gzip            on;          # on-the-fly fallback for dynamic responses
gzip_comp_level 5;
gzip_min_length 1024;
gzip_types      text/css application/javascript application/json image/svg+xml application/xml text/plain;
gzip_vary       on;
gzip_static     on;          # serve app.js.gz if it exists (no CPU per request)
# brotli_static on;          # same for .br, needs the third-party ngx_brotli module</pre>
<p>With <code>gzip_static on</code>, nginx looks for <code>app.js.gz</code> next to <code>app.js</code> and sends it with no CPU work per request. The <code>gzip on</code> block above it is only the fallback for dynamic responses, at a moderate level.</p>
<p>An object store works in a similar way: upload <code>app.js</code> with the metadata <code>Content-Encoding: br</code>. But a bucket can't negotiate, so either everyone gets one encoding or you let the CDN compress (see <a href="#/lesson/s3-cloudfront-static-site">a static site on S3 and CloudFront</a>).</p>
<p>A newer step goes further. Most of a new release is identical to the old one that the browser already holds. <strong>Compression Dictionary Transport</strong> (RFC 9842, 2025) lets a response declare itself a dictionary (<code>Use-As-Dictionary</code>). The next request says <code>Available-Dictionary: :hash:</code>, and the server can answer with <code>Content-Encoding: dcb</code> (Brotli) or <code>dcz</code> (zstd) against the old version. A new release of a 400 KB bundle then ships as a delta of a few KB. Chromium-based browsers implement it, and Firefox does from version 161. Safari doesn't yet, so check it and your CDN before relying on it.</p>
<p>Now the safety question. Compression leaks information through <em>size</em>. Suppose an attacker can inject a guess into a response that also contains a secret, such as a CSRF token or a session ID. A correct guess repeats the secret, compresses better, and makes the response a few bytes shorter. Measured over many requests, that recovers the secret byte by byte. Two famous attacks are built on this:</p>
<ul>
<li><strong>CRIME</strong> (2012) used TLS-level compression. That is why TLS compression is disabled everywhere and TLS 1.3 removed it.</li>
<li><strong>BREACH</strong> (2013) uses ordinary HTTP body compression. To defend, don't reflect user input in the same compressed response as secrets, mask CSRF tokens per request, use SameSite cookies and rate-limit. Static assets and public JSON are safe to compress.</li>
</ul>
<p>That covers the web team. The data team has a different problem: millions of small messages, where each one alone hardly compresses.</p>`,
          `<p>bundle של JavaScript משתנה רק ב-deploy ויורד אלפי פעמים. לכן דוחסים אותו פעם אחת, ברמה הכי גבוהה, ונותנים לשרת לבחור את הקובץ הנכון. החצי הראשון של הדוגמה הוא שלב ה-build, והחצי השני הוא ה-config של nginx שמגיש את התוצאה:</p>
<pre># build step
find dist -type f \\( -name '*.js' -o -name '*.css' -o -name '*.html' -o -name '*.svg' -o -name '*.json' \\) \\
  -exec brotli -k -q 11 {} \\; -exec gzip -k -9 {} \\;
# dist/app.3f9c.js  412 KB  -&gt;  app.3f9c.js.gz 118 KB  -&gt;  app.3f9c.js.br 98 KB  (typical shape)

# nginx
gzip            on;          # on-the-fly fallback for dynamic responses
gzip_comp_level 5;
gzip_min_length 1024;
gzip_types      text/css application/javascript application/json image/svg+xml application/xml text/plain;
gzip_vary       on;
gzip_static     on;          # serve app.js.gz if it exists (no CPU per request)
# brotli_static on;          # same for .br, needs the third-party ngx_brotli module</pre>
<p>עם <code>gzip_static on</code>, השרת מחפש את <code>app.js.gz</code> ליד <code>app.js</code> ושולח אותו בלי שום עבודת CPU לכל בקשה. הבלוק של <code>gzip on</code> שמעליו הוא רק ה-fallback לתשובות דינמיות, ברמה בינונית.</p>
<p>ב-object store זה עובד בצורה דומה: מעלים את <code>app.js</code> עם metadata של <code>Content-Encoding: br</code>. אבל bucket לא יודע לנהל משא ומתן, אז או שכולם מקבלים encoding אחד, או שנותנים ל-CDN לדחוס (ראה <a href="#/lesson/s3-cloudfront-static-site">אתר סטטי על S3 ו-CloudFront</a>).</p>
<p>יש גם צעד חדש יותר. רוב הגרסה החדשה זהה לגרסה הישנה, שכבר נמצאת אצל הדפדפן. התקן <strong>Compression Dictionary Transport</strong> (RFC 9842, מ-2025) מאפשר לתשובה להכריז על עצמה כ-dictionary (<code>Use-As-Dictionary</code>). הבקשה הבאה שולחת <code>Available-Dictionary: :hash:</code>, והשרת יכול לענות עם <code>Content-Encoding: dcb</code> (Brotli) או <code>dcz</code> (zstd) מול הגרסה הישנה. כך גרסה חדשה של bundle בגודל 400 KB יורדת כ-delta של כמה KB. דפדפנים מבוססי Chromium מממשים את זה, וגם Firefox מגרסה 161. ב-Safari זה עוד לא קיים, אז בדוק אותו ואת ה-CDN שלך לפני שאתה בונה על זה.</p>
<p>ועכשיו שאלת הבטיחות. דחיסה מדליפה מידע דרך <em>הגודל</em>. נניח שתוקף יכול להכניס ניחוש לתשובה שיש בה גם סוד, כמו CSRF token או מזהה session. ניחוש נכון חוזר על הסוד, נדחס טוב יותר, והתשובה מתקצרת בכמה bytes. כשמודדים את זה על הרבה בקשות, משחזרים את הסוד byte אחרי byte. שתי התקפות מפורסמות בנויות על זה:</p>
<ul>
<li><strong>CRIME</strong> (מ-2012) ניצלה דחיסה ברמת ה-TLS. בגלל זה דחיסת TLS כבויה בכל מקום, ו-TLS 1.3 הסיר אותה לגמרי.</li>
<li><strong>BREACH</strong> (מ-2013) מנצלת דחיסה רגילה של body ב-HTTP. כדי להתגונן, לא מחזירים קלט של משתמש באותה תשובה דחוסה שיש בה סודות, ממסכים CSRF tokens מחדש בכל בקשה, משתמשים ב-cookies עם SameSite ומגבילים קצב. assets סטטיים ו-JSON ציבורי בטוחים לדחיסה.</li>
</ul>
<p>זה סוגר את צוות ה-web. לצוות ה-data יש בעיה אחרת: מיליוני הודעות קטנות, שכל אחת מהן לבדה כמעט לא נדחסת.</p>`
        )
      },
      {
        h: T("Kafka, Parquet and databases: compress where the data is grouped", "Kafka, Parquet ומסדי נתונים: דוחסים איפה שה-data מקובץ"),
        body: T(
          `<p>The answer to small messages is to compress them together. <strong>Kafka</strong> compresses at the <strong>producer, per batch</strong>. The broker stores the batch as it is and the consumers decompress it, so the CPU is paid once, and disk, replication and network all shrink. In the config, the two settings after the codec decide how big a batch gets, and a bigger batch gives the compressor more context:</p>
<pre># producer
compression.type=zstd        # none | gzip | snappy | lz4 | zstd  (default: none)
linger.ms=10                 # wait up to 10 ms to fill a batch
batch.size=262144            # 256 KB per partition batch
# compression.zstd.level=3   # per-codec levels exist since Kafka 3.8 (KIP-390)

# topic / broker
compression.type=producer    # default: keep what the producer sent</pre>
<p>The last line is where the Kafka disks turn into a CPU problem. If you set the topic to a <em>different</em> codec than the producer (topic <code>zstd</code>, producer <code>lz4</code>), the broker decompresses and recompresses every batch, its CPU jumps and zero-copy is lost. Keep the topic at <code>producer</code> unless you mean it. JSON events typically shrink several times with zstd and less with lz4, so measure on a sample.</p>
<p>Analytics files group the data in another way, by column. <strong>Parquet and ORC</strong> first <em>encode</em> each column (dictionary, RLE, delta, bit-packing) and then compress each page with a codec. Spark and pyarrow default to <strong>snappy</strong>. <strong>zstd</strong> usually gives noticeably smaller files at a similar read speed, which lowers both storage and the bytes scanned in engines like Athena and BigQuery (see <a href="#/lesson/data-lakehouse-formats">lakehouse formats</a> and <a href="#/lesson/db-olap-columnar">columnar databases</a>). Switching is one setting:</p>
<pre>spark.conf.set("spark.sql.parquet.compression.codec", "zstd")
pq.write_table(table, "events.parquet", compression="zstd", compression_level=3)   # pyarrow</pre>
<p><strong>ClickHouse</strong> also compresses every column block, and the open-source version defaults to LZ4. It lets you add a specialized codec that knows the shape of the column and runs before the general one. In this table each column got the codec that fits its data:</p>
<pre>CREATE TABLE metrics (
  ts    DateTime CODEC(DoubleDelta, ZSTD(3)),   -- regular timestamps -&gt; tiny
  value Float64  CODEC(Gorilla, ZSTD(1)),       -- slowly changing floats
  host  LowCardinality(String)
) ENGINE = MergeTree ORDER BY (host, ts);</pre>
<p><strong>Postgres</strong> stores rows, so it compresses single large values, through a mechanism called <strong>TOAST</strong>. When a row exceeds about 2 KB, large values (text, jsonb, bytea) are compressed and, if they are still big, moved out of line. The default was <code>pglz</code> for many years. <code>lz4</code> is faster, has been available since PostgreSQL 14, and became the default in PostgreSQL 19 when the server is built with it. On versions 14-18 you turn it on yourself, and the last query shows what is really stored:</p>
<pre>SET default_toast_compression = 'lz4';                          -- or in postgresql.conf
ALTER TABLE events ALTER COLUMN payload SET COMPRESSION lz4;    -- affects NEW values only
SELECT pg_column_compression(payload), count(*) FROM events GROUP BY 1;</pre>
<p>Note the comment: existing rows keep the old codec until they are rewritten.</p>
<p><strong>MySQL/InnoDB</strong> has two options: <code>ROW_FORMAT=COMPRESSED</code> (zlib, with <code>KEY_BLOCK_SIZE</code>) and transparent page compression, <code>COMPRESSION='zlib'|'lz4'</code>, which relies on hole punching in the filesystem. Filesystems such as ZFS and btrfs can compress transparently as well (<code>compression=lz4</code> or <code>zstd</code>, see <a href="#/lesson/filesystems-compared">filesystems compared</a>). Pick <strong>one</strong> layer, or you'll compress pages that are already compressed.</p>
<p>So far we compressed to make things faster or smaller. For the platform team, with its 60 TB of logs, the question is money.</p>`,
          `<p>התשובה להודעות קטנות היא לדחוס אותן יחד. <strong>Kafka</strong> דוחס <strong>אצל ה-producer, לכל batch</strong>. ה-broker שומר את ה-batch כמו שהוא וה-consumers פורסים אותו, ולכן ה-CPU משולם פעם אחת, והדיסק, ה-replication והרשת כולם מרוויחים. ב-config, שתי ההגדרות שאחרי ה-codec קובעות כמה גדול יהיה batch, ו-batch גדול יותר נותן ל-compressor יותר הקשר:</p>
<pre># producer
compression.type=zstd        # none | gzip | snappy | lz4 | zstd  (default: none)
linger.ms=10                 # wait up to 10 ms to fill a batch
batch.size=262144            # 256 KB per partition batch
# compression.zstd.level=3   # per-codec levels exist since Kafka 3.8 (KIP-390)

# topic / broker
compression.type=producer    # default: keep what the producer sent</pre>
<p>השורה האחרונה היא המקום שבו בעיית הדיסקים של Kafka הופכת לבעיית CPU. אם מגדירים ל-topic codec <em>שונה</em> מזה של ה-producer (ה-topic על <code>zstd</code> וה-producer על <code>lz4</code>), ה-broker פורס ודוחס מחדש כל batch, ה-CPU שלו קופץ ו-zero-copy הולך לאיבוד. השאר את ה-topic על <code>producer</code>, אלא אם אתה באמת מתכוון לזה. אירועי JSON בדרך כלל מתכווצים פי כמה עם zstd ופחות עם lz4, אז מדוד על דוגמה.</p>
<p>קבצים של אנליטיקה מקבצים את ה-data אחרת, לפי עמודה. <strong>Parquet ו-ORC</strong> קודם <em>מקודדים</em> כל עמודה (dictionary, RLE, delta, bit-packing), ורק אז דוחסים כל page עם codec. ב-Spark וב-pyarrow ברירת המחדל היא <strong>snappy</strong>. עם <strong>zstd</strong> מקבלים בדרך כלל קבצים קטנים יותר באופן מורגש במהירות קריאה דומה, וזה מוריד גם את האחסון וגם את כמות ה-bytes שנסרקים במנועים כמו Athena ו-BigQuery (ראה <a href="#/lesson/data-lakehouse-formats">פורמטים של lakehouse</a> ו-<a href="#/lesson/db-olap-columnar">מסדי נתונים עמודתיים</a>). המעבר הוא הגדרה אחת:</p>
<pre>spark.conf.set("spark.sql.parquet.compression.codec", "zstd")
pq.write_table(table, "events.parquet", compression="zstd", compression_level=3)   # pyarrow</pre>
<p>גם <strong>ClickHouse</strong> דוחס כל בלוק של עמודה, ובגרסת הקוד הפתוח ברירת המחדל היא LZ4. הוא מאפשר להוסיף codec ייעודי שמכיר את הצורה של העמודה ורץ לפני ה-codec הכללי. בטבלה הזו כל עמודה קיבלה את ה-codec שמתאים ל-data שלה:</p>
<pre>CREATE TABLE metrics (
  ts    DateTime CODEC(DoubleDelta, ZSTD(3)),   -- regular timestamps -&gt; tiny
  value Float64  CODEC(Gorilla, ZSTD(1)),       -- slowly changing floats
  host  LowCardinality(String)
) ENGINE = MergeTree ORDER BY (host, ts);</pre>
<p><strong>Postgres</strong> שומר שורות, ולכן הוא דוחס ערכים בודדים גדולים, במנגנון שנקרא <strong>TOAST</strong>. כששורה עוברת בערך 2 KB, ערכים גדולים (text, jsonb, bytea) נדחסים, ואם הם עדיין גדולים הם עוברים לאחסון נפרד מחוץ לשורה. במשך שנים ברירת המחדל הייתה <code>pglz</code>. האפשרות <code>lz4</code> מהירה יותר, קיימת מאז PostgreSQL 14, ומגרסה 19 היא ברירת המחדל כשהשרת נבנה איתה. בגרסאות 14 עד 18 מפעילים אותה לבד, והשאילתה האחרונה מראה מה באמת שמור:</p>
<pre>SET default_toast_compression = 'lz4';                          -- or in postgresql.conf
ALTER TABLE events ALTER COLUMN payload SET COMPRESSION lz4;    -- affects NEW values only
SELECT pg_column_compression(payload), count(*) FROM events GROUP BY 1;</pre>
<p>שים לב להערה: שורות קיימות נשארות עם ה-codec הישן עד שכותבים אותן מחדש.</p>
<p>ב-<strong>MySQL ו-InnoDB</strong> יש שתי אפשרויות: <code>ROW_FORMAT=COMPRESSED</code> (zlib, עם <code>KEY_BLOCK_SIZE</code>) ודחיסת pages שקופה עם <code>COMPRESSION='zlib'|'lz4'</code>, שנשענת על hole punching של מערכת הקבצים. גם מערכות קבצים כמו ZFS ו-btrfs יודעות לדחוס בשקיפות (<code>compression=lz4</code> או <code>zstd</code>, ראה <a href="#/lesson/filesystems-compared">השוואת מערכות קבצים</a>). בחר שכבה <strong>אחת</strong>, אחרת תדחס pages שכבר דחוסים.</p>
<p>עד כאן דחסנו כדי שדברים יהיו מהירים או קטנים יותר. אצל צוות ה-platform, עם 60 TB של לוגים, השאלה היא כסף.</p>`
        )
      },
      {
        h: T("Logs and backups: the cost math, and the order of operations", "לוגים ו-backups: חשבון העלות וסדר הפעולות"),
        body: T(
          `<p>The decision is simple arithmetic. On one side, <strong>bytes saved × $/GB</strong> for storage, transfer and scanning. On the other, <strong>CPU-seconds × $/CPU-second</strong>. For text it is almost never close. Compare the two dollar amounts, and then look at how little CPU they cost:</p>
<pre>2 TB/day of JSON logs, 30-day retention, object storage at ~$0.023/GB-month (S3 Standard, us-east-1 list price)
  raw:          60 TB stored   ~ $1,380 / month
  zstd -3 (8x): 7.5 TB stored  ~   $173 / month      (8x is typical for JSON logs: measure yours)
  CPU:          2 TB/day = ~23 MB/s average; zstd -3 does several hundred MB/s per core
                -&gt; well under one core, fleet-wide</pre>
<p>The storage bill dropped from about $1,380 to $173 a month, for less than one core across the whole fleet. On top of that, every GB you don't move between AZs or regions is transfer you don't pay for (see <a href="#/lesson/cloud-data-transfer-costs">data transfer costs</a>). Log shippers such as Fluent Bit, Vector and the OpenTelemetry Collector exporters support gzip or zstd on the wire. Turn it on for anything that crosses an AZ.</p>
<p>Data that has gone cold can be <strong>recompressed later</strong>. Ingest at zstd -3 for speed, and let a nightly job rewrite week-old objects at zstd -19. Decompression speed stays the same, so readers don't notice.</p>
<p><strong>Backups</strong> add one more step, encryption, and now the order matters. Ciphertext looks random, so it must be <strong>compress → encrypt</strong>, never the other way. In these commands notice <code>-T0</code>, which uses all the cores, and the flag that stops gpg from compressing a second time:</p>
<pre># multi-threaded gzip (compatible) vs zstd (faster, smaller)
tar -cf - /data | pigz -p 16 &gt; data.tar.gz
tar -cf - /data | zstd -T0 -6 | gpg --encrypt --recipient backup-key --compress-algo none -o data.tar.zst.gpg
#                                                       ^ gpg compresses by default: don't do it twice

pg_dump -Fd -j 8 -Z zstd:5 -f /backup/db mydb     # PostgreSQL 16+: gzip, lz4 or zstd
zstd -t data.tar.zst                               # integrity test before you trust it</pre>
<p>The last command matters as much as the first ones: an archive you never tested is only a hope of a backup.</p>
<blockquote>⚠️ Production tip: compress-then-encrypt leaks the <em>compressed size</em>. For a nightly backup that's harmless. For an interactive protocol where an attacker controls part of the plaintext, it is exactly the CRIME/BREACH problem. The mechanism is the same and the threat model is different.</blockquote>
<p>Storage and backups can take their time. What about data that has to cross the network right now?</p>`,
          `<p>ההחלטה היא חשבון פשוט. בצד אחד, <strong>bytes שנחסכו כפול מחיר ל-GB</strong>, באחסון, בהעברה ובסריקה. בצד השני, <strong>שניות CPU כפול המחיר שלהן</strong>. בטקסט זה כמעט אף פעם לא צמוד. השווה את שני הסכומים בדולרים, ואז ראה כמה מעט CPU הם עולים:</p>
<pre>2 TB/day of JSON logs, 30-day retention, object storage at ~$0.023/GB-month (S3 Standard, us-east-1 list price)
  raw:          60 TB stored   ~ $1,380 / month
  zstd -3 (8x): 7.5 TB stored  ~   $173 / month      (8x is typical for JSON logs: measure yours)
  CPU:          2 TB/day = ~23 MB/s average; zstd -3 does several hundred MB/s per core
                -&gt; well under one core, fleet-wide</pre>
<p>חשבון האחסון ירד מבערך $1,380 ל-$173 בחודש, תמורת פחות מ-core אחד בכל ה-fleet. ובנוסף, כל GB שאתה לא מעביר בין AZ-ים או regions הוא העברה שאתה לא משלם עליה (ראה <a href="#/lesson/cloud-data-transfer-costs">עלויות data transfer</a>). כלים ששולחים לוגים, כמו Fluent Bit, Vector וה-exporters של OpenTelemetry Collector, תומכים ב-gzip או zstd על הרשת. הדלק את זה לכל דבר שחוצה AZ.</p>
<p>data שהתקרר אפשר <strong>לדחוס מחדש מאוחר יותר</strong>. קולטים עם zstd ברמה 3 בשביל המהירות, ונותנים ל-job לילי לכתוב מחדש אובייקטים בני שבוע ברמה 19. מהירות הפריסה לא משתנה, ולכן מי שקורא לא מרגיש.</p>
<p>ב-<strong>backups</strong> יש עוד שלב, הצפנה, ועכשיו הסדר חשוב. ciphertext נראה אקראי, ולכן <strong>קודם דוחסים ואחר כך מצפינים</strong>, אף פעם לא להפך. בפקודות האלה שים לב ל-<code>-T0</code>, שמשתמש בכל ה-cores, ול-flag שמונע מ-gpg לדחוס פעם שנייה:</p>
<pre># multi-threaded gzip (compatible) vs zstd (faster, smaller)
tar -cf - /data | pigz -p 16 &gt; data.tar.gz
tar -cf - /data | zstd -T0 -6 | gpg --encrypt --recipient backup-key --compress-algo none -o data.tar.zst.gpg
#                                                       ^ gpg compresses by default: don't do it twice

pg_dump -Fd -j 8 -Z zstd:5 -f /backup/db mydb     # PostgreSQL 16+: gzip, lz4 or zstd
zstd -t data.tar.zst                               # integrity test before you trust it</pre>
<p>הפקודה האחרונה חשובה לא פחות מהראשונות: ארכיון שאף פעם לא בדקת הוא רק תקווה ל-backup.</p>
<blockquote>⚠️ טיפ לפרודקשן: דחיסה ואחריה הצפנה מדליפה את <em>הגודל הדחוס</em>. ב-backup לילי זה לא מזיק. בפרוטוקול אינטראקטיבי שבו התוקף שולט בחלק מה-plaintext, זו בדיוק הבעיה של CRIME ו-BREACH. המנגנון זהה, ומודל האיום אחר.</blockquote>
<p>אחסון ו-backups יכולים לקחת את הזמן. מה לגבי data שצריך לעבור ברשת עכשיו?</p>`
        )
      },
      {
        h: T("Container images and network links: when compression helps and when it hurts", "Container images וקישורי רשת: מתי דחיסה עוזרת ומתי היא מזיקה"),
        body: T(
          `<p>The first example is one you wait for on every deploy. <strong>Image layers</strong> are tarballs, gzip-compressed by default (<code>application/vnd.oci.image.layer.v1.tar+gzip</code>). The OCI spec also defines <code>+zstd</code> layers, which pull and unpack faster because zstd decompresses several times faster than gzip. containerd has supported them since 1.5. You choose the codec when you build or push:</p>
<pre>docker buildx build . --output type=image,name=registry.example.internal/app:1.4,push=true,\\
compression=zstd,compression-level=3,force-compression=true,oci-mediatypes=true

podman push --compression-format zstd:chunked registry.example.internal/app:1.4</pre>
<p>The second command goes one step further. <code>zstd:chunked</code> and <strong>eStargz</strong> add an index, so a runtime can fetch individual files and start before the whole layer has arrived. This is called lazy pulling (see <a href="#/lesson/container-registries">container registries</a>).</p>
<p>Before switching, test the <strong>whole chain</strong>: old Docker engines, some scanners and some registries still expect gzip layers. A safe pattern is to keep gzip for public images and use zstd for internal ones that you pull thousands of times.</p>
<p>Images are one case of a general trade. <strong>On the wire</strong>, compression exchanges CPU time for transmission time, so it helps only when the link is the slow part. In each row, ask which of the two is the bottleneck:</p>
<table>
<tr><th>Situation</th><th>Compress?</th><th>Why</th></tr>
<tr><td>Text over a WAN or cross-region (100 Mbps-1 Gbps)</td><td>Yes</td><td>Transmission dominates; zstd/lz4 cost little</td></tr>
<tr><td>Bulk copy on a 10-25 Gbps LAN</td><td>Usually no, or LZ4 only</td><td>Single-core gzip (~100 MB/s) is far slower than the link (1.25 GB/s at 10 Gbps)</td></tr>
<tr><td>Payload already TLS-encrypted, or media/zip/gz</td><td>No</td><td>Nothing left to remove; compress <em>before</em> TLS in the application</td></tr>
<tr><td>CPU-bound host (busy DB, saturated proxy)</td><td>Move it elsewhere</td><td>Compression competes with the real work; let the client, a sidecar or the CDN pay</td></tr>
</table>
<p>The same tools behave well or badly depending on the link. Both of these commands have compression built in, and it's up to you to know where they run:</p>
<pre>ssh -C user@host        # zlib compression of the SSH stream: helps on slow links, hurts on LAN
rsync -az --compress-choice=zstd src/ host:dst/   # rsync 3.2+: pick the codec; it skips .gz/.jpg etc.</pre>
<p>You've now seen every stop on the path. All that's left is to put the decisions side by side.</p>`,
          `<p>הדוגמה הראשונה היא משהו שאתה מחכה לו בכל deploy. <strong>שכבות של image</strong> הן tarballs, שנדחסים ב-gzip כברירת מחדל (<code>application/vnd.oci.image.layer.v1.tar+gzip</code>). ה-spec של OCI מגדיר גם שכבות <code>+zstd</code>, שנמשכות ונפרסות מהר יותר, כי zstd פורס פי כמה מהר מ-gzip. containerd תומך בהן מגרסה 1.5. את ה-codec בוחרים ב-build או ב-push:</p>
<pre>docker buildx build . --output type=image,name=registry.example.internal/app:1.4,push=true,\\
compression=zstd,compression-level=3,force-compression=true,oci-mediatypes=true

podman push --compression-format zstd:chunked registry.example.internal/app:1.4</pre>
<p>הפקודה השנייה הולכת צעד קדימה. הפורמטים <code>zstd:chunked</code> ו-<strong>eStargz</strong> מוסיפים אינדקס, כך שה-runtime יכול להביא קבצים בודדים ולהתחיל לרוץ לפני שכל השכבה הגיעה. לזה קוראים lazy pulling (ראה <a href="#/lesson/container-registries">container registries</a>).</p>
<p>לפני שעוברים, בדוק את <strong>כל השרשרת</strong>: Docker engines ישנים, חלק מהסורקים וחלק מה-registries עדיין מצפים לשכבות gzip. דפוס בטוח הוא להשאיר gzip ב-images ציבוריים, ולהשתמש ב-zstd ב-images פנימיים שמושכים אלפי פעמים.</p>
<p>images הם מקרה אחד של עסקה כללית. <strong>על הרשת</strong>, דחיסה מחליפה זמן שידור בזמן CPU, ולכן היא עוזרת רק כשהקישור הוא החלק האיטי. בכל שורה שאל מי מהשניים הוא צוואר הבקבוק:</p>
<table>
<tr><th>מצב</th><th>לדחוס?</th><th>למה</th></tr>
<tr><td>טקסט על WAN או בין regions (בין 100 Mbps ל-1 Gbps)</td><td>כן</td><td>זמן השידור שולט; zstd ו-lz4 עולים מעט</td></tr>
<tr><td>העתקה גדולה ב-LAN של 10-25 Gbps</td><td>בדרך כלל לא, או רק LZ4</td><td>gzip על core אחד (בערך 100 MB/s) הרבה יותר איטי מהקישור (1.25 GB/s ב-10 Gbps)</td></tr>
<tr><td>payload שכבר מוצפן ב-TLS, או מדיה, zip ו-gz</td><td>לא</td><td>לא נשאר מה להסיר; דוחסים <em>לפני</em> ה-TLS, באפליקציה</td></tr>
<tr><td>host שחסום על CPU (DB עמוס, proxy רווי)</td><td>להעביר למקום אחר</td><td>הדחיסה מתחרה בעבודה האמיתית; שהלקוח, sidecar או ה-CDN ישלמו</td></tr>
</table>
<p>אותם כלים מתנהגים טוב או רע לפי הקישור. בשתי הפקודות האלה הדחיסה מובנית, ועליך לדעת איפה הן רצות:</p>
<pre>ssh -C user@host        # zlib compression of the SSH stream: helps on slow links, hurts on LAN
rsync -az --compress-choice=zstd src/ host:dst/   # rsync 3.2+: pick the codec; it skips .gz/.jpg etc.</pre>
<p>עברנו בכל התחנות במסלול. נשאר רק לשים את ההחלטות זו ליד זו.</p>`
        )
      },
      {
        h: T("The decision table: workload → codec → level", "טבלת ההחלטה: workload ← codec ← רמה"),
        body: T(
          `<p>Here is the whole path in one table. Find your workload in the first column. The last column is the thing people usually forget:</p>
<table>
<tr><th>Workload</th><th>Codec</th><th>Level / setting</th><th>Notes</th></tr>
<tr><td>Static JS/CSS/HTML/SVG</td><td>Brotli + gzip (zstd optional)</td><td>br 11, gzip 9, pre-compressed at build</td><td><code>gzip_static</code> / CDN; <code>Vary: Accept-Encoding</code></td></tr>
<tr><td>Dynamic API JSON / HTML</td><td>br or zstd, gzip fallback</td><td>br 4-5, zstd 3, gzip 5-6</td><td>Compress at one hop only (usually the edge); &gt; 1 KB</td></tr>
<tr><td>Kafka high throughput</td><td>zstd (ratio) or lz4 (lowest CPU)</td><td>default level; <code>linger.ms</code> 5-20</td><td>Topic <code>compression.type=producer</code></td></tr>
<tr><td>Parquet data lake</td><td>zstd</td><td>3 (default)</td><td>snappy if a reader can't do zstd</td></tr>
<tr><td>ClickHouse columns</td><td>LZ4 default; ZSTD for cold/wide columns</td><td>ZSTD(1-3) + Delta / DoubleDelta / Gorilla</td><td>Check with <code>system.columns</code> compressed vs uncompressed bytes</td></tr>
<tr><td>Postgres large text/jsonb</td><td>lz4 TOAST</td><td><code>default_toast_compression</code></td><td>Default since PostgreSQL 19; new values only, old rows keep pglz</td></tr>
<tr><td>Log shipping and archives</td><td>zstd</td><td>-3 at ingest, -19 for cold rewrite</td><td>Huge savings; tiny CPU</td></tr>
<tr><td>Backups</td><td>zstd (or pigz for compatibility)</td><td><code>-T0 -3..-10</code>, then encrypt</td><td>Test restore + <code>zstd -t</code></td></tr>
<tr><td>Container images</td><td>gzip (compat) / zstd (internal)</td><td>zstd 3</td><td>Test runtime, registry, scanner</td></tr>
<tr><td>Images, video, audio, zip, TLS streams</td><td>none</td><td>-</td><td>Already compressed; see <code>image-compression</code></td></tr>
</table>
<blockquote>💡 Real world: the most common production win is not picking a smarter codec. It is turning compression <strong>on</strong> for logs and cross-AZ traffic, and turning it <strong>off</strong> for media and for layers that compress twice.</blockquote>
<p>With this table, the meeting from the beginning takes ten minutes. The web team pre-compresses its assets at build time, and only the CDN compresses dynamic responses. The data team sets zstd at the producers and leaves the topics on <code>producer</code>. The platform team turns on zstd for the logs and sees it on the next bill. And nobody compresses twice, because for every stream there is one place where it happens.</p>
<p>What to remember: once, early, and at a level that matches how often the data is read. Images and video are the big exception in the table, and they have their own rules in <a href="#/lesson/image-compression">image compression</a>. For the caching side of <code>Vary</code>, continue with <a href="#/lesson/net-http-caching">HTTP caching</a>.</p>`,
          `<p>הנה כל המסלול בטבלה אחת. מצא את ה-workload שלך בעמודה הראשונה. בעמודה האחרונה נמצא הדבר שבדרך כלל שוכחים:</p>
<table>
<tr><th>Workload</th><th>Codec</th><th>רמה או הגדרה</th><th>הערות</th></tr>
<tr><td>JS, CSS, HTML ו-SVG סטטיים</td><td>Brotli ו-gzip (zstd אופציונלי)</td><td>רמה 11 ב-br, רמה 9 ב-gzip, דחוסים מראש ב-build</td><td><code>gzip_static</code> או CDN; <code>Vary: Accept-Encoding</code></td></tr>
<tr><td>JSON ו-HTML דינמיים של API</td><td>br או zstd, עם gzip כ-fallback</td><td>רמה 4-5 ב-br, רמה 3 ב-zstd, ורמה 5-6 ב-gzip</td><td>דוחסים רק ב-hop אחד (בדרך כלל ב-edge); מעל 1 KB</td></tr>
<tr><td>Kafka עם throughput גבוה</td><td>zstd (יחס) או lz4 (הכי מעט CPU)</td><td>רמת ברירת המחדל; <code>linger.ms</code> בין 5 ל-20</td><td>ב-topic: <code>compression.type=producer</code></td></tr>
<tr><td>Data lake של Parquet</td><td>zstd</td><td>3 (ברירת המחדל)</td><td>snappy אם יש קורא שלא תומך ב-zstd</td></tr>
<tr><td>עמודות ב-ClickHouse</td><td>LZ4 כברירת מחדל; ZSTD לעמודות קרות או רחבות</td><td>ZSTD ברמה 1-3, אחרי codec ייעודי (Delta, DoubleDelta או Gorilla)</td><td>תבדוק ב-<code>system.columns</code> את ה-bytes הדחוסים מול הלא דחוסים</td></tr>
<tr><td>text ו-jsonb גדולים ב-Postgres</td><td>TOAST עם lz4</td><td><code>default_toast_compression</code></td><td>ברירת המחדל מאז PostgreSQL 19; רק ערכים חדשים, ושורות ישנות נשארות עם pglz</td></tr>
<tr><td>שילוח לוגים וארכיונים</td><td>zstd</td><td>3 בקליטה, 19 בכתיבה מחדש של data קר</td><td>חיסכון עצום; מעט מאוד CPU</td></tr>
<tr><td>Backups</td><td>zstd (או pigz בשביל תאימות)</td><td><code>-T0 -3..-10</code>, ואז הצפנה</td><td>לבדוק restore ולהריץ <code>zstd -t</code></td></tr>
<tr><td>Container images</td><td>gzip (תאימות) או zstd (פנימי)</td><td>zstd ברמה 3</td><td>לבדוק runtime, registry וסורק</td></tr>
<tr><td>תמונות, וידאו, אודיו, zip, streams של TLS</td><td>בלי דחיסה</td><td>-</td><td>כבר דחוסים; ראה <code>image-compression</code></td></tr>
</table>
<blockquote>💡 מהשטח: הניצחון הכי נפוץ בפרודקשן הוא לא לבחור codec חכם יותר. הוא <strong>להדליק</strong> דחיסה ללוגים ולתעבורה בין AZ-ים, <strong>ולכבות</strong> אותה למדיה ולשכבות שדוחסות פעמיים.</blockquote>
<p>עם הטבלה הזו, הישיבה מההתחלה לוקחת עשר דקות. צוות ה-web דוחס את ה-assets מראש בזמן ה-build, ורק ה-CDN דוחס תשובות דינמיות. צוות ה-data מגדיר zstd אצל ה-producers ומשאיר את ה-topics על <code>producer</code>. צוות ה-platform מדליק zstd על הלוגים ורואה את זה בחשבונית הבאה. ואף אחד לא דוחס פעמיים, כי לכל stream יש מקום אחד שבו זה קורה.</p>
<p>מה לזכור: פעם אחת, מוקדם, וברמה שמתאימה לכמה פעמים קוראים. תמונות ווידאו הם היוצא מן הכלל הגדול בטבלה, והכללים שלהם נמצאים בשיעור על <a href="#/lesson/image-compression">דחיסת תמונות</a>. לצד של ה-cache ושל <code>Vary</code>, המשך לשיעור על <a href="#/lesson/net-http-caching">HTTP caching</a>.</p>`
        )
      }
    ],
    diagram:
`browser --Accept-Encoding: br, zstd, gzip--> CDN edge --(origin fetch)--> nginx --> app
                                              |                            |
                             compresses HERE (once), caches per encoding   |
                             Vary: Accept-Encoding                         |
          <--Content-Encoding: br------------- |   origin sends identity, OR sends
                                                    Content-Encoding and the CDN leaves it alone

producer --[batch of 500 msgs, zstd]--> broker (stores as-is) --> consumer decompresses
tar /data | zstd -T0 | encrypt --> object storage      (compress BEFORE encrypt)`,
    handsOn: [
      { cmd: "for e in identity gzip br zstd; do printf \"%-8s \" $e; curl -s -o /dev/null -H \"Accept-Encoding: $e\" -w '%{size_download} bytes\\n' https://developer.mozilla.org/en-US/; done",
        what: T("Download the same page with each encoding and compare the bytes on the wire.",
                "תוריד את אותו עמוד עם כל encoding ותשווה את כמות ה-bytes שעוברת ברשת.") },
      { cmd: "curl -sI -H 'Accept-Encoding: br, gzip' https://www.wikipedia.org/ | grep -iE 'content-encoding|vary|content-type'",
        what: T("See which encoding a real site picks and whether it sends Vary.", "תראה איזה encoding אתר אמיתי בוחר, והאם הוא שולח Vary.") },
      { cmd: "kafka-producer-perf-test.sh --topic t --num-records 200000 --record-size 1000 --throughput -1 --producer-props bootstrap.servers=localhost:9092 compression.type=zstd linger.ms=10",
        what: T("Run the producer benchmark with compression.type none, lz4 and zstd and compare MB/s and broker disk usage.",
                "תריץ את ה-benchmark של ה-producer עם compression.type של none, lz4 ו-zstd, ותשווה MB/s ואת השימוש בדיסק של ה-broker.") },
      { cmd: "psql -c \"SELECT pg_column_compression(payload) AS codec, count(*), pg_size_pretty(sum(pg_column_size(payload))) FROM events GROUP BY 1;\"",
        what: T("See which TOAST codec each stored value actually uses and how much space it takes.",
                "תראה באיזה codec של TOAST כל ערך שמור באמת משתמש, וכמה מקום הוא תופס.") },
      { cmd: "tar -cf - ./data | zstd -T0 -6 -v > data.tar.zst && zstd -t data.tar.zst",
        what: T("Compress a directory on all cores and verify the archive.", "תדחוס תיקייה על כל ה-cores ותאמת את הארכיון.") }
    ],
    mnemonic: T(
      "\"Once, early, matching the reads.\" Compress once (one hop), early (before encryption), and with a level that matches how often it is read.",
      "\"פעם אחת, מוקדם, לפי הקריאות.\" דוחסים פעם אחת (ב-hop אחד), מוקדם (לפני ההצפנה), וברמה שמתאימה לכמה פעמים קוראים."
    ),
    pitfalls: [
      T("Two layers both compressing (app middleware + proxy, or a proxy that drops Content-Encoding but keeps the bytes): CPU doubles and clients receive garbage.",
        "שתי שכבות שדוחסות (middleware באפליקציה וגם proxy, או proxy שמוחק את Content-Encoding אבל משאיר את ה-bytes): ה-CPU מוכפל והלקוחות מקבלים זבל."),
      T("Setting a Kafka topic's compression.type to a codec different from the producers'. The broker silently recompresses every batch.",
        "להגדיר ל-topic ב-Kafka ערך compression.type שונה מזה של ה-producers. ה-broker דוחס מחדש כל batch בלי להגיד כלום."),
      T("Encrypting before compressing (or letting gpg compress a .zst again). Ciphertext doesn't compress; you pay CPU for nothing.",
        "להצפין לפני שדוחסים (או לתת ל-gpg לדחוס שוב קובץ zst). ciphertext לא נדחס, ואתה משלם CPU על כלום."),
      T("Compressing responses that mix secrets with reflected user input (BREACH), or adding Content-Encoding without Vary: Accept-Encoding so caches serve the wrong variant.",
        "לדחוס תשובות שמערבבות סודות עם קלט משתמש שמוחזר (BREACH), או להוסיף Content-Encoding בלי Vary: Accept-Encoding, כך שה-caches מגישים את הגרסה הלא נכונה.")
    ],
    interview: [
      { q: T("Where would you compress in a browser → CDN → nginx → app stack, and why only there?", "איפה היית דוחס ב-stack של דפדפן, CDN, nginx ואפליקציה, ולמה רק שם?"),
        a: T("Static assets: pre-compressed at build (br 11 + gzip 9), served as files. Dynamic responses: at one hop, usually the CDN edge, because it's closest to the client, caches per encoding and takes CPU off my origin. The origin either sends identity or sends a proper Content-Encoding that the CDN passes through. Nothing in between compresses or strips the header, Vary: Accept-Encoding is set, and images/video are excluded by content type.",
           "assets סטטיים: דחוסים מראש ב-build (br ברמה 11 ו-gzip ברמה 9) ומוגשים כקבצים. תשובות דינמיות: ב-hop אחד, בדרך כלל ב-edge של ה-CDN, כי הוא הכי קרוב ללקוח, שומר cache לכל encoding ומוריד CPU מה-origin. ה-origin שולח או identity או Content-Encoding תקין שה-CDN מעביר הלאה. אף אחד באמצע לא דוחס ולא מוחק את ה-header, יש Vary: Accept-Encoding, ותמונות ווידאו מוחרגים לפי content type.") },
      { q: T("Why compress before encrypting a backup, and when is that order dangerous?", "למה דוחסים לפני שמצפינים backup, ומתי הסדר הזה מסוכן?"),
        a: T("Ciphertext is indistinguishable from random data, so compressing after encryption saves nothing. Compressing first shrinks the data and then encrypts fewer bytes. The danger is that the ciphertext length reveals the compressed size; if an attacker can inject chosen text next to a secret and observe sizes (HTTP with CRIME/BREACH), that leaks the secret. For backups the attacker has no such oracle.",
           "ciphertext לא ניתן להבחנה מ-data אקראי, ולכן דחיסה אחרי הצפנה לא חוסכת כלום. כשדוחסים קודם, ה-data קטן ואז מצפינים פחות bytes. הסכנה היא שאורך ה-ciphertext חושף את הגודל הדחוס; אם תוקף יכול להכניס טקסט שהוא בוחר ליד סוד ולמדוד גדלים (HTTP עם CRIME או BREACH), זה מדליף את הסוד. ב-backups לתוקף אין oracle כזה.") },
      { q: T("Kafka broker CPU doubled after a config change but traffic didn't. What do you suspect?", "ה-CPU של ה-brokers ב-Kafka הוכפל אחרי שינוי קונפיגורציה, אבל התעבורה לא השתנתה. מה החשד שלך?"),
        a: T("A topic or broker compression.type that no longer matches the producers' codec (for example topic set to zstd while producers send lz4, or producers switched codec). The broker must decompress and recompress every batch, losing zero-copy. Check kafka-configs --describe on the topic and the producers' compression.type; set the topic back to producer.",
           "compression.type של topic או broker שכבר לא תואם ל-codec של ה-producers (למשל topic שמוגדר ל-zstd בזמן שה-producers שולחים lz4, או producers שהחליפו codec). ה-broker חייב לפרוס ולדחוס מחדש כל batch, ומאבד את zero-copy. תבדוק את ה-topic עם kafka-configs --describe ואת ה-compression.type של ה-producers, ותחזיר את ה-topic ל-producer.") }
    ],
    quiz: [
      { q: T("A CloudFront distribution has compression enabled, and the origin already returns Content-Encoding: gzip. What does CloudFront do?", "ב-distribution של CloudFront הדחיסה מופעלת, וה-origin כבר מחזיר Content-Encoding: gzip. מה CloudFront עושה?"),
        options: [
          T("Decompresses it and recompresses with Brotli", "פורס ודוחס מחדש עם Brotli"),
          T("Compresses it again with gzip", "דוחס שוב עם gzip"),
          T("Passes it through and caches it without compressing again", "מעביר הלאה ושומר ב-cache בלי לדחוס שוב"),
          T("Returns 502 because of the conflict", "מחזיר 502 בגלל ההתנגשות")
        ],
        answer: 2,
        explain: T("CloudFront's docs: when the origin response has a Content-Encoding header, CloudFront doesn't compress the object, regardless of the header's value.",
                   "לפי התיעוד של CloudFront: כשבתשובה מה-origin יש header של Content-Encoding, CloudFront לא דוחס את האובייקט, בלי קשר לערך של ה-header.") },
      { q: T("What does a Kafka topic with compression.type=producer mean?", "מה המשמעות של topic ב-Kafka עם compression.type=producer?"),
        options: [
          T("The broker keeps whatever codec the producer used, without recompressing", "ה-broker שומר את ה-codec שה-producer השתמש בו, בלי לדחוס מחדש"),
          T("The producer must not compress", "אסור ל-producer לדחוס"),
          T("The broker always recompresses with gzip", "ה-broker תמיד דוחס מחדש עם gzip"),
          T("Consumers choose the codec", "ה-consumers בוחרים את ה-codec")
        ],
        answer: 0,
        explain: T("It's the default and the efficient choice: batches are stored as the producer compressed them, and consumers decompress.",
                   "זו ברירת המחדל והבחירה היעילה: ה-batches נשמרים כמו שה-producer דחס אותם, וה-consumers פורסים.") },
      { q: T("Which response is a BREACH risk if compressed?", "איזו תשובה מהווה סיכון BREACH אם דוחסים אותה?"),
        options: [
          T("A static app.js bundle", "bundle סטטי של app.js"),
          T("A public JSON list of products", "רשימת JSON ציבורית של מוצרים"),
          T("A PNG logo", "לוגו ב-PNG"),
          T("An HTML page that contains a CSRF token and echoes the search query from the URL", "עמוד HTML שמכיל CSRF token ומחזיר את שאילתת החיפוש מה-URL")
        ],
        answer: 3,
        explain: T("BREACH needs a secret and attacker-controlled reflected input in the same compressed response, plus the ability to observe its size.",
                   "BREACH צריך סוד וקלט שהתוקף שולט בו ומוחזר באותה תשובה דחוסה, ועוד יכולת למדוד את הגודל שלה.") },
      { q: T("You copy 2 TB between two hosts on a 25 Gbps LAN. Which is usually fastest?", "אתה מעתיק 2 TB בין שני hosts ב-LAN של 25 Gbps. מה בדרך כלל הכי מהיר?"),
        options: [
          T("gzip -9 on the stream", "gzip -9 על ה-stream"),
          T("No compression, or LZ4 at most", "בלי דחיסה, או לכל היותר LZ4"),
          T("xz -9 to minimize bytes", "xz -9 כדי לצמצם bytes"),
          T("bzip2, because it parallelizes well", "bzip2, כי הוא מתמקבל טוב")
        ],
        answer: 1,
        explain: T("25 Gbps is about 3 GB/s. A single-core gzip runs around 100 MB/s, xz far slower, so compression becomes the bottleneck. Compress only when the link is the bottleneck.",
                   "25 Gbps זה בערך 3 GB לשנייה. gzip על core אחד רץ בערך ב-100 MB/s, ו-xz הרבה יותר לאט, אז הדחיסה הופכת לצוואר הבקבוק. דוחסים רק כשהקישור הוא צוואר הבקבוק.") }
    ],
    related: ["compression-fundamentals", "image-compression", "web-perf-static-sites", "cdn-production", "net-http-caching", "staff-kafka-deep", "data-lakehouse-formats", "db-olap-columnar", "pr-backups-strategy", "container-registries", "cloud-data-transfer-costs"]
  });

  // ------------------------------------------------------------------ 3. image-compression
  INFRA.lessons.push({
    id: "image-compression",
    track: "media",
    order: 6,
    icon: "🖼️",
    level: 2,
    minutes: 17,
    title: T("Image compression: JPEG, PNG, WebP, AVIF, JPEG XL, and serving the right one",
             "דחיסת תמונות: JPEG, PNG, WebP, AVIF, JPEG XL, ואיך מגישים את הנכונה"),
    tldr: T(
      "Photos compress lossily: convert to YCbCr, halve the color resolution, transform 8×8 (or larger) blocks into frequencies, and round away the high frequencies; that rounding (quantization) is the quality knob. Graphics with flat colors and text want lossless PNG/WebP or SVG. On the web, serve AVIF → WebP → JPEG via <picture> or an image CDN that negotiates on the Accept header, at the right pixel size, with metadata stripped.",
      "תמונות צילום נדחסות ב-lossy: ממירים ל-YCbCr, מורידים את רזולוציית הצבע בחצי, הופכים בלוקים של 8×8 (או גדולים יותר) לתדרים, ומעגלים החוצה את התדרים הגבוהים; העיגול הזה (quantization) הוא כפתור האיכות. גרפיקה עם צבעים אחידים וטקסט צריכה PNG או WebP ללא איבוד, או SVG. ב-web מגישים AVIF, אחריו WebP ואחריו JPEG, דרך picture או image CDN שמחליט לפי ה-header של Accept, בגודל הפיקסלים הנכון ובלי metadata."
    ),
    intro: {
      en: `<p>Your marketplace lets sellers upload photos straight from their phones. A few months later the product page weighs 40 MB on mobile, the bandwidth bill is climbing, and a user writes that the photo of a chair they sold shows, in its details, the exact location of their home. A colleague suggests to "just gzip the images". Another says AVIF will solve everything.</p>
<p>Neither is the right first step. Images are compressed by codecs of their own, which throw away what the eye doesn't notice, and knowing what they throw away tells you which format to pick. By the end you'll be able to explain where JPEG loses quality, choose between JPEG, PNG, WebP, AVIF, JPEG XL and SVG, and build a pipeline that serves the right file to each browser.</p>`,
      he: `<p>ה-marketplace שלך מאפשר למוכרים להעלות תמונות ישר מהטלפון. אחרי כמה חודשים דף המוצר שוקל 40 MB במובייל, חשבון הרשת מטפס, ומשתמש כותב לך שבפרטים של התמונה של הכיסא שהוא מכר מופיע המיקום המדויק של הבית שלו. חבר צוות אחד מציע "פשוט לעשות gzip לתמונות". אחר אומר ש-AVIF יפתור הכל.</p>
<p>אף אחד מהשניים הוא לא הצעד הראשון. תמונות נדחסות ב-codecs משלהן, שזורקים את מה שהעין לא שמה לב אליו, וכשיודעים מה הם זורקים יודעים גם איזה פורמט לבחור. בסוף השיעור תדע להסביר איפה JPEG מאבד איכות, לבחור בין JPEG, PNG, WebP, AVIF, JPEG XL ו-SVG, ולבנות pipeline שמגיש לכל דפדפן את הקובץ הנכון.</p>`
    },
    analogy: T(
      "JPEG is like describing a painting over the phone. You first say the big shapes and overall colors (low frequencies), then finer and finer details. The quality setting decides when you hang up: at 90 you describe almost every brushstroke, at 40 the listener gets the composition but the edges get blurry and blocky. And you barely mention exact colors, because the eye cares far more about light and dark than about hue: that is chroma subsampling.",
      "JPEG זה כמו לתאר ציור בטלפון. קודם אתה מתאר את הצורות הגדולות והצבעים הכלליים (תדרים נמוכים), ואז פרטים עדינים יותר ויותר. הגדרת האיכות מחליטה מתי אתה מנתק: ב-90 אתה מתאר כמעט כל משיכת מכחול, ב-40 השומע מקבל את הקומפוזיציה אבל הקצוות נהיים מטושטשים ומרובעים. ואתה כמעט לא מזכיר צבעים מדויקים, כי לעין הרבה יותר אכפת מאור וחושך מאשר מגוון: זה chroma subsampling."
    ),
    sections: [
      {
        h: T("Why images need their own codecs", "למה לתמונות יש codecs משלהן"),
        body: T(
          `<p>Let's check the gzip idea first. A 12-megapixel phone photo is 4000 × 3000 pixels × 3 bytes = <strong>36 MB raw</strong>, and gzip barely shrinks it, because it looks for exact repeats and camera noise looks random. Image codecs use two facts that a general codec can't: neighboring pixels are similar, and the human eye ignores a lot.</p>
<p>See how far that goes. The table shows one photo in five forms, from the raw pixels down:</p>
<table>
<tr><th>Same 1600×1067 photo (indicative)</th><th>Size</th></tr>
<tr><td>Raw RGB</td><td>~5.1 MB</td></tr>
<tr><td>PNG (lossless)</td><td>~2-3 MB</td></tr>
<tr><td>JPEG quality 80 (mozjpeg)</td><td>~200-250 KB</td></tr>
<tr><td>WebP quality 80</td><td>~150-180 KB</td></tr>
<tr><td>AVIF quality ~60</td><td>~90-120 KB</td></tr>
</table>
<p>The exact numbers swing a lot with the content, since a sky compresses far better than foliage, so read them as shapes. <strong>Lossy beats lossless by about 10x on photos</strong>, and each newer codec saves roughly another 20-50% at a similar visual quality.</p>
<p>That doesn't make lossy the answer for every picture. There are three families, and each has its own job:</p>
<ul>
<li><strong>Lossy raster</strong> (JPEG, lossy WebP, AVIF, JPEG XL): photos, and anything with gradients and noise.</li>
<li><strong>Lossless raster</strong> (PNG, lossless WebP, lossless JPEG XL): screenshots, UI, diagrams, pixel art, and anything with sharp edges and text, where damage shows.</li>
<li><strong>Vector</strong> (SVG): logos, icons and illustrations described as shapes. It scales to any size, is often a few KB, and compresses well with Brotli or gzip because it is XML text.</li>
</ul>
<blockquote>💡 Real world: the biggest saving on most sites is not the codec but <strong>pixel dimensions</strong>. A 4000-pixel-wide upload displayed in a 400-pixel card has 100x more pixels than needed. Resize first, then pick the codec.</blockquote>
<p>How can a file lose nine tenths of its data and still look the same? JPEG is the best place to see it.</p>`,
          `<p>נבדוק קודם את הרעיון של gzip. תמונה של 12 מגה-פיקסל מטלפון היא 4000 על 3000 פיקסלים כפול 3 bytes, כלומר <strong>36 MB גולמי</strong>. gzip כמעט לא מקטין אותה, כי הוא מחפש חזרות מדויקות והרעש של המצלמה נראה אקראי. codecs של תמונות מנצלים שתי עובדות ש-codec כללי לא יכול לנצל: פיקסלים שכנים דומים זה לזה, והעין האנושית מתעלמת מהרבה דברים.</p>
<p>ראה כמה רחוק זה מגיע. הטבלה מציגה תמונה אחת בחמש צורות, מהפיקסלים הגולמיים ומטה:</p>
<table>
<tr><th>אותה תמונה של 1600×1067 (להמחשה)</th><th>גודל</th></tr>
<tr><td>RGB גולמי</td><td>בערך 5.1 MB</td></tr>
<tr><td>PNG (ללא איבוד)</td><td>בערך 2-3 MB</td></tr>
<tr><td>JPEG באיכות 80 (mozjpeg)</td><td>בערך 200-250 KB</td></tr>
<tr><td>WebP באיכות 80</td><td>בערך 150-180 KB</td></tr>
<tr><td>AVIF באיכות של כ-60</td><td>בערך 90-120 KB</td></tr>
</table>
<p>המספרים המדויקים זזים הרבה לפי התוכן, כי שמיים נדחסים הרבה יותר טוב מעלווה, אז קרא אותם כצורה כללית. <strong>בתמונות צילום lossy מנצח את lossless בערך פי 10</strong>, וכל codec חדש יותר חוסך עוד בערך 20-50% באיכות דומה לעין.</p>
<p>זה לא הופך את lossy לתשובה לכל תמונה. יש שלוש משפחות, ולכל אחת תפקיד משלה:</p>
<ul>
<li><strong>Raster עם איבוד</strong> (JPEG, WebP lossy, AVIF, JPEG XL): תמונות צילום, וכל דבר עם מעברי צבע ורעש.</li>
<li><strong>Raster ללא איבוד</strong> (PNG, WebP lossless, JPEG XL lossless): צילומי מסך, UI, דיאגרמות, pixel art, וכל דבר עם קצוות חדים וטקסט, שבו כל נזק בולט.</li>
<li><strong>וקטור</strong> (SVG): לוגואים, אייקונים ואיורים שמתוארים כצורות. הוא מתרחב לכל גודל, בדרך כלל שוקל כמה KB, ונדחס טוב עם Brotli או gzip כי הוא טקסט XML.</li>
</ul>
<blockquote>💡 מהשטח: החיסכון הכי גדול ברוב האתרים הוא לא ה-codec אלא <strong>מידות הפיקסלים</strong>. העלאה ברוחב 4000 פיקסלים שמוצגת בכרטיס של 400 פיקסלים מכילה פי 100 פיקסלים ממה שצריך. קודם משנים גודל, ורק אז בוחרים codec.</blockquote>
<p>איך קובץ מאבד תשע עשיריות מה-data שלו ועדיין נראה אותו דבר? הכי טוב לראות את זה ב-JPEG.</p>`
        )
      },
      {
        h: T("Inside JPEG: five steps, and the two that lose information", "בתוך JPEG: חמישה שלבים, והשניים שמאבדים מידע"),
        body: T(
          `<p>JPEG (ITU-T T.81, 1992) is a pipeline of five steps. Only two of them lose information, and the rest prepare the data for those two or pack the result. As you read, notice how each step sets up the next:</p>
<ol>
<li><strong>Color transform</strong>: RGB becomes <strong>Y</strong> (brightness, or luma) plus <strong>Cb and Cr</strong> (the blue and red color difference). The eye is far more sensitive to Y, so it helps to have it apart.</li>
<li><strong>Chroma subsampling (lossy)</strong>: <strong>4:2:0</strong> keeps one Cb and one Cr sample per 2×2 block of pixels. For 12 MP that's 12M Y + 3M Cb + 3M Cr = 18M samples instead of 36M: <strong>half the data gone before any math</strong>, and mostly invisible on photos. It does show as color bleeding around thin red text, which is why screenshots look bad as JPEG. <code>4:4:4</code> keeps full color.</li>
<li><strong>8×8 DCT</strong>: each 8×8 block of samples becomes 64 frequency coefficients, one "DC" (the block's average) and 63 "AC" (from coarse to fine patterns). This step is reversible. It only reorganizes the data, so that the energy concentrates in a few low-frequency numbers.</li>
<li><strong>Quantization (lossy, the main loss)</strong>: each coefficient is divided by an entry of a quantization table and rounded. The entries for high frequencies are large, so most fine-detail coefficients become <strong>0</strong>. The "quality 1-100" setting in libjpeg-style encoders just scales this table.</li>
<li><strong>Entropy coding (lossless)</strong>: the coefficients are read in zigzag order, from low to high frequency, runs of zeros are run-length coded, and the result is Huffman coded. These are the same ideas as in <a href="#/lesson/compression-fundamentals">compression fundamentals</a>.</li>
</ol>
<p>Here is one block after step 4. Look at the end of the row:</p>
<pre>quantized 8x8 block at quality ~75, zigzag order:
  -26  -3   0  -3  -2  -6   2  -4   1  -3   1   1   5   1   2  -1   1  -1   2   0   0 ... 0 0 0 0
  -&gt; "(-26) (-3) (0,-3) ... EOB"   ~ 64 coefficients stored in a dozen bytes</pre>
<p>The tail is all zeros, so one "end of block" mark (EOB) replaces it, and 64 numbers fit in a dozen bytes. That's where the big saving comes from: the DCT gathered the fine detail in one place, and quantization erased it.</p>
<p>The typical damage follows directly. <strong>Blocking</strong> is 8×8 squares that appear at low quality, because each block is rounded on its own. <strong>Ringing</strong> is halos near sharp edges, because a sharp edge needs exactly the high frequencies that were thrown away.</p>
<p><strong>Progressive JPEG</strong> stores the coefficients in several scans: first a blurry full image from the low frequencies, then refinements. The final pixels are the same, the page feels faster, and the file is usually slightly smaller for images over ~10 KB. <strong>mozjpeg</strong> produces progressive output with optimized tables by default and is a drop-in replacement for libjpeg.</p>
<p>JPEG is more than thirty years old. What do the newer formats do better, and when is each one the right choice?</p>`,
          `<p>JPEG (ITU-T T.81, מ-1992) הוא pipeline של חמישה שלבים. רק שניים מהם מאבדים מידע, והשאר מכינים את ה-data בשבילם או אורזים את התוצאה. תוך כדי קריאה, שים לב איך כל שלב מכין את הבא:</p>
<ol>
<li><strong>המרת צבע</strong>: מ-RGB עוברים ל-<strong>Y</strong> (בהירות, luma) ועוד <strong>Cb ו-Cr</strong> (הפרשי הצבע הכחול והאדום). העין רגישה הרבה יותר ל-Y, ולכן כדאי להפריד אותו.</li>
<li><strong>Chroma subsampling (עם איבוד)</strong>: ב-<strong>4:2:0</strong> נשארת דגימה אחת של Cb ואחת של Cr לכל בלוק של 2×2 פיקסלים. בתמונה של 12 מגה-פיקסל זה 12 מיליון דגימות Y ועוד 3 מיליון Cb ו-3 מיליון Cr, כלומר 18 מיליון דגימות במקום 36: <strong>חצי מה-data נעלם עוד לפני כל חישוב</strong>, וכמעט לא רואים את זה בתמונות צילום. זה כן בולט כמריחת צבע סביב טקסט אדום דק, ולכן צילומי מסך נראים רע כ-JPEG. ב-<code>4:4:4</code> הצבע נשמר במלואו.</li>
<li><strong>DCT של 8×8</strong>: כל בלוק של 8×8 דגימות הופך ל-64 מקדמי תדר: מקדם "DC" אחד (הממוצע של הבלוק) ו-63 מקדמי "AC" (מדפוסים גסים ועד עדינים). השלב הזה הפיך. הוא רק מסדר מחדש את ה-data, כך שהאנרגיה מתרכזת בכמה מספרים של תדר נמוך.</li>
<li><strong>Quantization (עם איבוד, האיבוד העיקרי)</strong>: כל מקדם מחולק בערך מטבלת quantization ומעוגל. הערכים של התדרים הגבוהים גדולים, ולכן רוב המקדמים של הפרטים העדינים הופכים ל-<strong>0</strong>. הגדרת "איכות 1-100" ב-encoders בסגנון libjpeg פשוט מגדילה או מקטינה את הטבלה הזו.</li>
<li><strong>Entropy coding (ללא איבוד)</strong>: קוראים את המקדמים בסדר zigzag, מתדר נמוך לגבוה, רצפים של אפסים מקודדים ב-run-length, והתוצאה מקודדת ב-Huffman. אלה אותם רעיונות כמו בשיעור על <a href="#/lesson/compression-fundamentals">דחיסה מהיסוד</a>.</li>
</ol>
<p>הנה בלוק אחד אחרי השלב הרביעי. הסתכל על סוף השורה:</p>
<pre>quantized 8x8 block at quality ~75, zigzag order:
  -26  -3   0  -3  -2  -6   2  -4   1  -3   1   1   5   1   2  -1   1  -1   2   0   0 ... 0 0 0 0
  -&gt; "(-26) (-3) (0,-3) ... EOB"   ~ 64 coefficients stored in a dozen bytes</pre>
<p>כל הזנב הוא אפסים, ולכן סימן אחד של "סוף בלוק" (EOB) מחליף אותו, ו-64 מספרים נכנסים בתריסר bytes. משם מגיע החיסכון הגדול: ה-DCT ריכז את הפרטים העדינים במקום אחד, וה-quantization מחק אותם.</p>
<p>גם הנזקים המוכרים נובעים ישירות מזה. <strong>Blocking</strong> הוא ריבועים של 8×8 שמופיעים באיכות נמוכה, כי כל בלוק מעוגל לבד. <strong>Ringing</strong> הוא הילות ליד קצוות חדים, כי קצה חד צריך בדיוק את התדרים הגבוהים שנזרקו.</p>
<p><strong>JPEG פרוגרסיבי</strong> שומר את המקדמים בכמה סריקות: קודם תמונה מלאה ומטושטשת מהתדרים הנמוכים, ואחר כך שיפורים. הפיקסלים בסוף זהים, הדף מרגיש מהיר יותר, ובדרך כלל הקובץ קצת קטן יותר בתמונות מעל 10 KB בערך. <strong>mozjpeg</strong> מייצר פלט פרוגרסיבי עם טבלאות אופטימליות כברירת מחדל, ואפשר להחליף בו את libjpeg בלי לשנות קוד.</p>
<p>JPEG בן יותר משלושים שנה. מה הפורמטים החדשים עושים טוב יותר, ומתי כל אחד מהם הוא הבחירה הנכונה?</p>`
        )
      },
      {
        h: T("PNG, WebP, AVIF, JPEG XL and SVG: what each is for", "PNG, WebP, AVIF, JPEG XL ו-SVG: למה כל אחד מתאים"),
        body: T(
          `<p>Start with the other veteran. <strong>PNG</strong> is lossless, and it wins by prediction. Each row passes through a <strong>filter</strong> (None, Sub, Up, Average or Paeth) that predicts every byte from its left and upper neighbors and stores only the difference. Then the result goes through DEFLATE. Flat UI colors turn into long runs of zeros and compress very well, and photo noise doesn't. To shrink PNGs further, <code>oxipng</code> and <code>optipng</code> stay lossless, while <code>pngquant</code> reduces the image to a 256-color palette, which is lossy and often 60-80% smaller for UI graphics.</p>
<p>The newer formats borrow from video codecs or start fresh. In the table, compare the strengths with the browser support, because the best codec is useless if the browser can't open it:</p>
<table>
<tr><th>Format</th><th>Built on</th><th>Strengths</th><th>Browser support (late 2026)</th></tr>
<tr><td>JPEG</td><td>8×8 DCT + Huffman</td><td>Universal, fast, progressive</td><td>Everywhere</td></tr>
<tr><td>PNG</td><td>Filters + DEFLATE</td><td>Lossless, alpha, exact pixels</td><td>Everywhere</td></tr>
<tr><td>WebP</td><td>VP8 intra frame (lossy) / VP8L (lossless)</td><td>~25-35% smaller than JPEG; alpha; animation; lossless mode beats PNG</td><td>All current browsers</td></tr>
<tr><td>AVIF</td><td>AV1 intra frame in a HEIF container</td><td>Often ~50% smaller than JPEG; 10/12-bit, HDR, wide gamut, alpha; slow to encode</td><td>All current browsers (Safari since 16)</td></tr>
<tr><td>JPEG XL</td><td>ISO/IEC 18181: VarDCT / modular</td><td>Lossless re-packing of existing JPEGs (~20% smaller, byte-exact reversible); excellent progressive; fast encode</td><td>Safari 17+ (partial); caniuse lists Chrome 155+ and Firefox 158+ with it on by default; check caniuse and keep a fallback</td></tr>
<tr><td>SVG</td><td>XML vector shapes</td><td>Resolution-independent, tiny for icons/logos</td><td>Everywhere</td></tr>
</table>
<p>So what do you pick in practice? For photos, AVIF with a WebP or JPEG fallback. For UI and screenshots, lossless WebP or PNG, or high-quality lossy AVIF/WebP if the size matters. For logos and icons, SVG. And for a huge JPEG archive that you must keep bit-exact, lossless transcoding to JPEG XL.</p>
<blockquote>⚠️ Production tip: SVG is code. It can contain <code>&lt;script&gt;</code> and event handlers. Never serve user-uploaded SVG from your main origin without sanitizing it. Serve it from a separate domain or with <code>Content-Security-Policy</code>, or convert it to PNG.</blockquote>
<p>AVIF, by the way, is literally one key frame of an AV1 video. The same ideas, with motion prediction between frames added, are in <a href="#/lesson/media-video-basics">video basics</a>.</p>
<p>You know which format you want. How do you produce it without ruining the photo, and without publishing the seller's address?</p>`,
          `<p>נתחיל מהוותיק השני. <strong>PNG</strong> הוא ללא איבוד, והכוח שלו הוא ניבוי. כל שורה עוברת <strong>filter</strong> (None, Sub, Up, Average או Paeth) שמנבא כל byte לפי השכנים שמשמאל ומלמעלה, ושומר רק את ההפרש. אחר כך התוצאה עוברת DEFLATE. צבעים אחידים של UI הופכים לרצפים ארוכים של אפסים ונדחסים מצוין, ורעש של תמונת צילום לא. כדי להקטין PNG עוד יותר, <code>oxipng</code> ו-<code>optipng</code> נשארים ללא איבוד, ו-<code>pngquant</code> מצמצם את התמונה לפלטה של 256 צבעים. זה עם איבוד, והרבה פעמים קטן ב-60-80% בגרפיקת UI.</p>
<p>הפורמטים החדשים שואלים רעיונות מ-codecs של וידאו או מתחילים מאפס. בטבלה, השווה בין החוזקות לתמיכה בדפדפנים, כי ה-codec הכי טוב לא שווה כלום אם הדפדפן לא יודע לפתוח אותו:</p>
<table>
<tr><th>פורמט</th><th>מבוסס על</th><th>חוזקות</th><th>תמיכה בדפדפנים (סוף 2026)</th></tr>
<tr><td>JPEG</td><td>DCT של 8×8 ו-Huffman</td><td>אוניברסלי, מהיר, פרוגרסיבי</td><td>בכל מקום</td></tr>
<tr><td>PNG</td><td>filters ו-DEFLATE</td><td>ללא איבוד, שקיפות, פיקסלים מדויקים</td><td>בכל מקום</td></tr>
<tr><td>WebP</td><td>frame פנימי של VP8 (lossy) או VP8L (lossless)</td><td>קטן ב-25-35% בערך מ-JPEG; שקיפות; אנימציה; מצב ה-lossless מנצח את PNG</td><td>כל הדפדפנים העדכניים</td></tr>
<tr><td>AVIF</td><td>frame פנימי של AV1 בתוך container של HEIF</td><td>הרבה פעמים קטן בערך בחצי מ-JPEG; 10 או 12 ביט, HDR, gamut רחב, שקיפות; איטי בקידוד</td><td>כל הדפדפנים העדכניים; ב-Safari מגרסה 16</td></tr>
<tr><td>JPEG XL</td><td>התקן ISO/IEC 18181, עם VarDCT או modular</td><td>אריזה מחדש ללא איבוד של קבצי JPEG קיימים (קטן ב-20% בערך, הפיך עד רמת ה-byte); פרוגרסיבי מצוין; קידוד מהיר</td><td>Safari מגרסה 17 (חלקי); לפי caniuse, ב-Chrome מגרסה 155 וב-Firefox מגרסה 158 זה מופעל כברירת מחדל; תבדוק ב-caniuse ותשאיר fallback</td></tr>
<tr><td>SVG</td><td>צורות וקטוריות ב-XML</td><td>לא תלוי ברזולוציה, זעיר לאייקונים ולוגואים</td><td>בכל מקום</td></tr>
</table>
<p>אז מה בוחרים בפועל? לתמונות צילום, AVIF עם fallback ל-WebP או ל-JPEG. ל-UI ולצילומי מסך, WebP lossless או PNG, ואם הגודל חשוב אז AVIF או WebP עם איבוד באיכות גבוהה. ללוגואים ולאייקונים, SVG. ולארכיון JPEG ענק שחייבים לשמור בדיוק, המרה ללא איבוד ל-JPEG XL.</p>
<blockquote>⚠️ טיפ לפרודקשן: SVG זה קוד. הוא יכול להכיל <code>&lt;script&gt;</code> ו-event handlers. אל תגיש SVG שמשתמשים העלו מה-origin הראשי שלך בלי לנקות אותו. הגש אותו מ-domain נפרד או עם <code>Content-Security-Policy</code>, או המר אותו ל-PNG.</blockquote>
<p>אגב, קובץ AVIF הוא ממש key frame אחד של וידאו ב-AV1. אותם רעיונות, בתוספת ניבוי תנועה בין frames, נמצאים בשיעור על <a href="#/lesson/media-video-basics">יסודות הווידאו</a>.</p>
<p>עכשיו אתה יודע איזה פורמט אתה רוצה. איך מייצרים אותו בלי להרוס את התמונה, ובלי לפרסם את הכתובת של המוכר?</p>`
        )
      },
      {
        h: T("Encoding in practice: tools, quality numbers, metadata", "קידוד בפועל: כלים, מספרי איכות ו-metadata"),
        body: T(
          `<p>The first surprise is the quality number: it is <strong>not comparable across encoders</strong>. JPEG q80, WebP q80 and AVIF q60 look roughly similar, but each has a scale of its own. These are typical starting points on the command line. In the first command, notice how many jobs one line does:</p>
<pre># JPEG via ImageMagick 7: fix rotation, strip metadata, resize only if larger, progressive
magick in.jpg -auto-orient -strip -resize '1600x&gt;' -quality 80 -sampling-factor 4:2:0 -interlace JPEG out.jpg

cwebp -q 80 -m 6 in.jpg -o out.webp            # lossy WebP; -lossless for UI/screenshots
avifenc -q 60 -s 6 in.jpg out.avif             # libavif: -q 0..100, -s speed 0 (slow) .. 10 (fast)
cjxl in.jpg out.jxl                            # JPEG input: lossless transcode by default (~20% smaller)
djxl out.jxl back.jpg                          # ...and back to the exact original bytes
cjxl in.png out.jxl -d 1.0                     # distance 1.0 ~ visually lossless

vips thumbnail in.jpg out.webp[Q=80] 1600      # libvips: fast, low memory, good for batch jobs</pre>
<p>It rotates the photo, strips the metadata, shrinks it only if it is wider than 1600 pixels, and writes a progressive JPEG. The two <code>cjxl</code>/<code>djxl</code> lines show the lossless round trip from the previous section: the JPEG you get back is the original, byte for byte.</p>
<p>In an application you'll do the same through a library. This is the same pipeline in Node.js:</p>
<pre>// Node.js with sharp (libvips): rotate() applies EXIF orientation; metadata is dropped by default
await sharp("in.jpg").rotate().resize({ width: 1600, withoutEnlargement: true })
  .avif({ quality: 50, effort: 4 }).toFile("out.avif");</pre>
<p>Both samples drop the <strong>metadata</strong>, and this is the fix for the seller from the beginning. A phone photo carries EXIF with the camera model, timestamps and often the <strong>GPS coordinates</strong> of where it was taken. Publishing that is a privacy leak, because it can be somebody's home address. Strip it on upload, but be careful with two fields that affect how the image looks:</p>
<ul>
<li><strong>Orientation</strong>: apply it to the pixels first (<code>-auto-orient</code>, <code>.rotate()</code>), or images show sideways after stripping.</li>
<li><strong>ICC color profile</strong>: wide-gamut (Display P3) photos look dull if the profile is removed without converting to sRGB.</li>
</ul>
<p>To see what a photo gives away, and to remove only the location:</p>
<pre>exiftool -a -G1 photo.jpg | grep -i gps        # what's in there?
exiftool -gps:all= -overwrite_original photo.jpg</pre>
<p>The last thing to plan is the <strong>cost of encoding</strong>. AVIF at slow speeds can take seconds per large image, and lots of RAM. Encode once at upload, or lazily on first use and then cache, never on every request, and give the image worker its own CPU budget.</p>
<p>Now you have several versions of each image. The last question is who gets which.</p>`,
          `<p>ההפתעה הראשונה היא מספר האיכות: הוא <strong>לא ניתן להשוואה בין encoders</strong>. איכות 80 ב-JPEG, איכות 80 ב-WebP ואיכות 60 ב-AVIF נראות בערך דומה, אבל לכל אחד סקאלה משלו. אלה נקודות התחלה מקובלות בשורת הפקודה. בפקודה הראשונה, שים לב כמה עבודות עושה שורה אחת:</p>
<pre># JPEG via ImageMagick 7: fix rotation, strip metadata, resize only if larger, progressive
magick in.jpg -auto-orient -strip -resize '1600x&gt;' -quality 80 -sampling-factor 4:2:0 -interlace JPEG out.jpg

cwebp -q 80 -m 6 in.jpg -o out.webp            # lossy WebP; -lossless for UI/screenshots
avifenc -q 60 -s 6 in.jpg out.avif             # libavif: -q 0..100, -s speed 0 (slow) .. 10 (fast)
cjxl in.jpg out.jxl                            # JPEG input: lossless transcode by default (~20% smaller)
djxl out.jxl back.jpg                          # ...and back to the exact original bytes
cjxl in.png out.jxl -d 1.0                     # distance 1.0 ~ visually lossless

vips thumbnail in.jpg out.webp[Q=80] 1600      # libvips: fast, low memory, good for batch jobs</pre>
<p>היא מסובבת את התמונה, מוחקת את ה-metadata, מקטינה רק אם הרוחב גדול מ-1600 פיקסלים, וכותבת JPEG פרוגרסיבי. השורות של <code>cjxl</code> ושל <code>djxl</code> מראות את ההלוך ושוב ללא איבוד מהסעיף הקודם: ה-JPEG שחוזר זהה למקור, byte אחרי byte.</p>
<p>באפליקציה עושים את אותו דבר דרך ספרייה. זה אותו pipeline ב-Node.js:</p>
<pre>// Node.js with sharp (libvips): rotate() applies EXIF orientation; metadata is dropped by default
await sharp("in.jpg").rotate().resize({ width: 1600, withoutEnlargement: true })
  .avif({ quality: 50, effort: 4 }).toFile("out.avif");</pre>
<p>שתי הדוגמאות מוחקות את ה-<strong>metadata</strong>, וזה התיקון למוכר מההתחלה. תמונה מטלפון נושאת EXIF עם דגם המצלמה, חותמות זמן והרבה פעמים <strong>קואורדינטות GPS</strong> של המקום שבו צולמה. לפרסם את זה זו דליפת פרטיות, כי זו יכולה להיות כתובת הבית של מישהו. מחק את זה בזמן ההעלאה, אבל היזהר בשני שדות שמשפיעים על איך שהתמונה נראית:</p>
<ul>
<li><strong>Orientation</strong>: קודם החל אותו על הפיקסלים (<code>-auto-orient</code>, <code>.rotate()</code>), אחרת התמונות יוצגו על הצד אחרי המחיקה.</li>
<li><strong>פרופיל צבע ICC</strong>: תמונות עם gamut רחב (Display P3) נראות דהויות אם מוחקים את הפרופיל בלי להמיר ל-sRGB.</li>
</ul>
<p>כך רואים מה תמונה מגלה, וכך מוחקים רק את המיקום:</p>
<pre>exiftool -a -G1 photo.jpg | grep -i gps        # what's in there?
exiftool -gps:all= -overwrite_original photo.jpg</pre>
<p>הדבר האחרון לתכנן הוא <strong>מחיר הקידוד</strong>. AVIF במהירויות איטיות יכול לקחת שניות לתמונה גדולה, והרבה RAM. מקודדים פעם אחת בזמן ההעלאה, או בשימוש הראשון ואז שומרים ב-cache, אף פעם לא בכל בקשה, ונותנים ל-worker של התמונות תקציב CPU משלו.</p>
<p>עכשיו יש לך כמה גרסאות של כל תמונה. השאלה האחרונה היא מי מקבל איזו.</p>`
        )
      },
      {
        h: T("Serving: let the browser choose, or let the CDN choose for it", "הגשה: לתת לדפדפן לבחור, או לתת ל-CDN לבחור בשבילו"),
        body: T(
          `<p>The first option is to list the versions in the HTML. The browser takes the first <code>&lt;source&gt;</code> whose <code>type</code> it supports. Then, from <code>srcset</code>, it takes the smallest width that covers the slot described by <code>sizes</code>, multiplied by the device pixel ratio. Read this sample from top to bottom, the way the browser does:</p>
<pre>&lt;picture&gt;
  &lt;source type="image/avif" srcset="/img/hero-800.avif 800w, /img/hero-1600.avif 1600w"
          sizes="(max-width: 700px) 100vw, 700px"&gt;
  &lt;source type="image/webp" srcset="/img/hero-800.webp 800w, /img/hero-1600.webp 1600w"
          sizes="(max-width: 700px) 100vw, 700px"&gt;
  &lt;img src="/img/hero-1600.jpg" srcset="/img/hero-800.jpg 800w, /img/hero-1600.jpg 1600w"
       sizes="(max-width: 700px) 100vw, 700px"
       width="1600" height="900" alt="Team at the whiteboard"
       fetchpriority="high" decoding="async"&gt;
&lt;/picture&gt;</pre>
<p>A browser that knows AVIF stops at the first <code>source</code>, an older one goes on to WebP, and the plain <code>img</code> is there for everyone else. The other attributes on it matter too. <code>width</code> and <code>height</code> reserve space, so the layout doesn't jump. <code>fetchpriority="high"</code> on the hero image helps Largest Contentful Paint. Images below the fold get <code>loading="lazy"</code>, and the hero never does. The Core Web Vitals side is in <a href="#/lesson/web-perf-static-sites">web performance for static sites</a>.</p>
<p>Six files for every photo is a lot to manage. <strong>Image CDNs</strong> make the variants for you from one original: they resize, choose the format from the request's <code>Accept</code> header (<code>image/avif,image/webp,*/*</code>), and cache each variant at the edge. The instructions sit in the URL:</p>
<pre>Cloudflare Images:  /cdn-cgi/image/width=800,quality=75,format=auto/uploads/hero.jpg
imgix:              https://acme.imgix.net/hero.jpg?w=800&amp;auto=format,compress
AWS:                CloudFront + Lambda (the "Dynamic Image Transformation for Amazon CloudFront" solution)</pre>
<p>There is a catch. The same URL now returns different bytes, so caches must key on the format: <code>Vary: Accept</code>. But the raw <code>Accept</code> strings differ between browser versions, and that fragments the cache. Normalize them at the edge into a few buckets (<code>avif</code>, <code>webp</code>, <code>jpeg</code>), for example in a CloudFront Function, and put only the bucket in the cache key (see <a href="#/lesson/net-http-caching">HTTP caching</a>).</p>
<p>One knob is left, the quality. <strong>Pick it by measurement, not by eye.</strong> Perceptual metrics compare the encoded image to the original the way a viewer would. <strong>SSIM</strong> is structural similarity, where 1.0 means identical. <strong>Butteraugli</strong>, from the JPEG XL team, counts the other way: lower is better, and ~1.0 is barely noticeable. <strong>SSIMULACRA 2</strong> runs from 0 to 100, and according to its authors around 70 is "high quality" and 90 is "visually lossless".</p>
<p>A pipeline can binary-search the encoder quality for each image until the score hits a target. Busy photos then get a lower quality number and flat graphics a higher one, and the whole catalog gets smaller at the same perceived quality.</p>
<p>Now the marketplace has a plan, and the order matters. Resize to the size on the screen, encode to AVIF or WebP with a JPEG fallback, remove the metadata after applying the orientation, and route by <code>Accept</code> with <code>Vary</code>. The first step saves the most and needs no new format at all. To compress everything on the page that isn't an image, continue with <a href="#/lesson/compression-in-infra">compression in production</a>.</p>`,
          `<p>האפשרות הראשונה היא לפרט את הגרסאות ב-HTML. הדפדפן לוקח את ה-<code>&lt;source&gt;</code> הראשון שה-<code>type</code> שלו נתמך. אחר כך, מתוך <code>srcset</code>, הוא לוקח את הרוחב הקטן ביותר שמכסה את המקום שמתואר ב-<code>sizes</code>, כפול יחס הפיקסלים של המכשיר. קרא את הדוגמה מלמעלה למטה, כמו שהדפדפן קורא:</p>
<pre>&lt;picture&gt;
  &lt;source type="image/avif" srcset="/img/hero-800.avif 800w, /img/hero-1600.avif 1600w"
          sizes="(max-width: 700px) 100vw, 700px"&gt;
  &lt;source type="image/webp" srcset="/img/hero-800.webp 800w, /img/hero-1600.webp 1600w"
          sizes="(max-width: 700px) 100vw, 700px"&gt;
  &lt;img src="/img/hero-1600.jpg" srcset="/img/hero-800.jpg 800w, /img/hero-1600.jpg 1600w"
       sizes="(max-width: 700px) 100vw, 700px"
       width="1600" height="900" alt="Team at the whiteboard"
       fetchpriority="high" decoding="async"&gt;
&lt;/picture&gt;</pre>
<p>דפדפן שמכיר AVIF עוצר ב-<code>source</code> הראשון, דפדפן ישן יותר ממשיך ל-WebP, וה-<code>img</code> הפשוט נשאר לכל השאר. גם שאר התכונות שעליו חשובות. <code>width</code> ו-<code>height</code> שומרות מקום, כדי שה-layout לא יקפוץ. <code>fetchpriority="high"</code> על תמונת ה-hero עוזר ל-Largest Contentful Paint. תמונות שמתחת לקפל מקבלות <code>loading="lazy"</code>, וה-hero אף פעם לא. הצד של Core Web Vitals נמצא בשיעור על <a href="#/lesson/web-perf-static-sites">ביצועים של אתרים סטטיים</a>.</p>
<p>שישה קבצים לכל תמונה זה הרבה לנהל. <strong>Image CDNs</strong> מייצרים בשבילך את הגרסאות מתוך מקור אחד: משנים גודל, בוחרים פורמט לפי ה-header של <code>Accept</code> בבקשה (<code>image/avif,image/webp,*/*</code>), ושומרים כל גרסה ב-cache ב-edge. ההוראות יושבות ב-URL:</p>
<pre>Cloudflare Images:  /cdn-cgi/image/width=800,quality=75,format=auto/uploads/hero.jpg
imgix:              https://acme.imgix.net/hero.jpg?w=800&amp;auto=format,compress
AWS:                CloudFront + Lambda (the "Dynamic Image Transformation for Amazon CloudFront" solution)</pre>
<p>יש כאן מלכודת. אותו URL מחזיר עכשיו bytes שונים, ולכן ה-caches חייבים להפריד לפי פורמט: <code>Vary: Accept</code>. אבל מחרוזות ה-<code>Accept</code> הגולמיות שונות בין גרסאות דפדפן, וזה מפצל את ה-cache. נרמל אותן ב-edge לכמה קבוצות (<code>avif</code>, <code>webp</code>, <code>jpeg</code>), למשל ב-CloudFront Function, ושים רק את הקבוצה ב-cache key (ראה <a href="#/lesson/net-http-caching">HTTP caching</a>).</p>
<p>נשאר כפתור אחד, האיכות. <strong>בוחרים אותה לפי מדידה, לא לפי העין.</strong> מדדים תפיסתיים משווים את התמונה המקודדת למקור כמו שצופה היה משווה. <strong>SSIM</strong> הוא דמיון מבני, והערך 1.0 אומר זהה. <strong>Butteraugli</strong>, של צוות JPEG XL, סופר הפוך: נמוך יותר זה טוב יותר, וסביב 1.0 ההבדל בקושי מורגש. <strong>SSIMULACRA 2</strong> רץ מ-0 עד 100, ולפי המחברים שלו בערך 70 זה "איכות גבוהה" ו-90 זה "ללא איבוד שנראה לעין".</p>
<p>ה-pipeline יכול לעשות חיפוש בינארי על האיכות של ה-encoder לכל תמונה, עד שהציון מגיע ליעד. כך תמונות עמוסות מקבלות מספר איכות נמוך יותר, גרפיקה שטוחה מקבלת גבוה יותר, וכל הקטלוג קטן יותר באותה איכות לעין.</p>
<p>עכשיו יש ל-marketplace תוכנית, והסדר חשוב. משנים לגודל שמוצג על המסך, מקודדים ל-AVIF או ל-WebP עם fallback ל-JPEG, מוחקים את ה-metadata אחרי שהחלנו את ה-orientation, ומנתבים לפי <code>Accept</code> עם <code>Vary</code>. הצעד הראשון חוסך הכי הרבה, ולא צריך בשבילו שום פורמט חדש. כדי לדחוס את כל מה שבדף ואינו תמונה, המשך לשיעור על <a href="#/lesson/compression-in-infra">דחיסה בפרודקשן</a>.</p>`
        )
      }
    ],
    diagram:
`JPEG encoder
RGB --> YCbCr --> 4:2:0 subsample --> 8x8 DCT --> QUANTIZE --> zigzag + RLE + Huffman --> .jpg
                   (lossy: color)     (lossless)   (lossy: the       (lossless)
                                                    quality knob)
Serving
upload --> strip GPS, auto-orient --> store original
browser --Accept: image/avif,image/webp--> image CDN --(miss)--> resize + encode AVIF --> cache
                                           cache key: url + width + {avif|webp|jpeg}`,
    handsOn: [
      { cmd: "for q in 95 85 75 60 40; do magick in.jpg -quality $q q$q.jpg; done; ls -l q*.jpg",
        what: T("Encode one photo at five JPEG qualities, compare sizes, then zoom into edges to find where blocking and ringing start.",
                "תקודד תמונה אחת בחמש רמות איכות של JPEG, תשווה גדלים, ואז תעשה zoom לקצוות כדי לראות איפה מתחילים blocking ו-ringing.") },
      { cmd: "cwebp -q 80 in.jpg -o out.webp && avifenc -q 60 -s 6 in.jpg out.avif && cjxl in.jpg out.jxl && ls -l in.jpg out.*",
        what: T("Same photo in WebP, AVIF and lossless JPEG XL: compare sizes and encode times.",
                "אותה תמונה ב-WebP, ב-AVIF וב-JPEG XL ללא איבוד: תשווה גדלים וזמני קידוד.") },
      { cmd: "exiftool -a -G1 phone-photo.jpg | grep -iE 'gps|model|date' && magick phone-photo.jpg -auto-orient -strip clean.jpg && exiftool clean.jpg | grep -ci gps",
        what: T("See the GPS and camera data in a phone photo, then strip it safely (orientation applied first).",
                "תראה את ה-GPS ונתוני המצלמה בתמונה מטלפון, ואז תמחק אותם בבטחה (אחרי שה-orientation הוחל).") },
      { cmd: "curl -sI -H 'Accept: image/avif,image/webp,*/*' 'https://YOUR-SITE/cdn-cgi/image/width=800,format=auto/hero.jpg' | grep -iE 'content-type|vary|cf-cache-status'",
        what: T("Check that an image CDN returns AVIF for an AVIF-capable Accept header, and that it sends Vary (repeat with 'Accept: image/jpeg').",
                "תבדוק ש-image CDN מחזיר AVIF כשה-header של Accept תומך ב-AVIF, ושהוא שולח Vary (ותחזור עם 'Accept: image/jpeg').") },
      { cmd: "magick in.jpg -quality 60 test.jpg && magick compare -metric SSIM in.jpg test.jpg null: ; echo",
        what: T("Measure SSIM between the original and a compressed version instead of judging by eye.",
                "תמדוד SSIM בין המקור לגרסה הדחוסה במקום לשפוט לפי העין.") }
    ],
    mnemonic: T(
      "\"Resize, Recode, Remove, Route\": resize to the display size, recode to AVIF/WebP, remove metadata, route by Accept with Vary.",
      "\"גודל, פורמט, ניקוי, ניתוב\": משנים לגודל התצוגה, מקודדים ל-AVIF או WebP, מנקים metadata, ומנתבים לפי Accept עם Vary."
    ),
    pitfalls: [
      T("Saving screenshots, diagrams or text as JPEG: 4:2:0 subsampling and ringing smear thin colored lines. Use lossless WebP/PNG or SVG.",
        "לשמור צילומי מסך, דיאגרמות או טקסט כ-JPEG: ה-subsampling של 4:2:0 וה-ringing מורחים קווים צבעוניים דקים. תשתמש ב-WebP lossless, ב-PNG או ב-SVG."),
      T("Stripping EXIF without applying orientation first (sideways photos) or dropping the ICC profile of Display P3 images (dull colors).",
        "למחוק EXIF בלי להחיל קודם את ה-orientation (תמונות על הצד), או למחוק את פרופיל ה-ICC של תמונות Display P3 (צבעים דהויים)."),
      T("Content negotiation by Accept without Vary or without normalizing Accept: either a Safari 15 user gets an AVIF it can't render, or the cache is fragmented into hundreds of variants.",
        "content negotiation לפי Accept בלי Vary או בלי לנרמל את Accept: או שמשתמש עם דפדפן ישן מקבל AVIF שהוא לא יודע להציג, או שה-cache מתפצל למאות גרסאות."),
      T("Encoding AVIF on the request path at a slow speed setting: seconds of CPU per image, and the image service falls over under a traffic spike.",
        "לקודד AVIF בנתיב הבקשה בהגדרת מהירות איטית: שניות של CPU לכל תמונה, ושירות התמונות קורס בקפיצת תעבורה.")
    ],
    interview: [
      { q: T("Where exactly does JPEG lose information?", "איפה בדיוק JPEG מאבד מידע?"),
        a: T("In two places. Chroma subsampling (4:2:0 keeps one color sample per 2×2 pixels, removing half the samples) and quantization (DCT coefficients are divided by a table and rounded, so most high-frequency coefficients become zero). The color transform and the DCT are reversible up to rounding, and the zigzag/RLE/Huffman stage is lossless. The quality setting scales the quantization table.",
           "בשני מקומות. chroma subsampling (ב-4:2:0 נשארת דגימת צבע אחת לכל 2×2 פיקסלים, וחצי מהדגימות נעלמות) ו-quantization (מקדמי ה-DCT מחולקים בטבלה ומעוגלים, כך שרוב המקדמים של התדרים הגבוהים הופכים לאפס). המרת הצבע וה-DCT הפיכים עד כדי עיגול, ושלב ה-zigzag, ה-RLE וה-Huffman הוא ללא איבוד. הגדרת האיכות משנה את קנה המידה של טבלת ה-quantization.") },
      { q: T("Design image delivery for a marketplace where sellers upload 20 MB phone photos.", "תתכנן הגשת תמונות ל-marketplace שבו מוכרים מעלים תמונות של 20 MB מהטלפון."),
        a: T("Upload straight to object storage with a pre-signed URL. An async worker auto-orients, strips EXIF (GPS especially), converts to sRGB and stores a normalized master. An image CDN or a resize function generates widths (e.g. 320/640/1080/1600) in AVIF, WebP and JPEG on first request and caches them; Accept is normalized to three buckets in the cache key with Vary: Accept. The page uses srcset/sizes, width/height and lazy loading below the fold. Quality is tuned per image with a perceptual metric target, and encoding never happens on the user's request path for uncached hot paths without a CPU budget.",
           "העלאה ישירה ל-object storage עם pre-signed URL. worker אסינכרוני מחיל orientation, מוחק EXIF (במיוחד GPS), ממיר ל-sRGB ושומר master מנורמל. image CDN או פונקציית resize מייצרים רוחבים (למשל 320, 640, 1080, 1600) ב-AVIF, WebP ו-JPEG בבקשה הראשונה ושומרים ב-cache; ה-Accept מנורמל לשלוש קבוצות ב-cache key עם Vary: Accept. העמוד משתמש ב-srcset ו-sizes, ב-width ו-height, וב-lazy loading מתחת לקפל. האיכות מכוונת לכל תמונה לפי יעד של מדד תפיסתי, והקידוד לא קורה בנתיב הבקשה של המשתמש בלי תקציב CPU.") }
    ],
    quiz: [
      { q: T("Why does a 4:2:0 JPEG of a screenshot show colored fringes around thin red text?", "למה ב-JPEG עם 4:2:0 של צילום מסך מופיעים שוליים צבעוניים סביב טקסט אדום דק?"),
        options: [
          T("PNG filters were applied by mistake", "הופעלו בטעות filters של PNG"),
          T("The red channel is stored at lower bit depth", "הערוץ האדום נשמר בעומק ביטים נמוך יותר"),
          T("Huffman coding reorders the colors", "Huffman coding משנה את סדר הצבעים"),
          T("Color (Cb/Cr) is stored once per 2×2 pixels, so a 1-pixel colored stroke smears into its neighbors", "הצבע (Cb ו-Cr) נשמר פעם אחת לכל 2×2 פיקסלים, אז קו צבעוני ברוחב פיקסל אחד נמרח לשכנים")
        ],
        answer: 3,
        explain: T("Chroma subsampling halves color resolution in both directions. Fine colored detail can't be represented; use 4:4:4 or a lossless format for such images.",
                   "chroma subsampling מוריד את רזולוציית הצבע בחצי בשני הכיוונים. פרטים צבעוניים עדינים לא ניתנים לייצוג; לתמונות כאלה תשתמש ב-4:4:4 או בפורמט ללא איבוד.") },
      { q: T("Which JPEG step does the 'quality' setting control?", "באיזה שלב של JPEG שולטת הגדרת ה-'quality'?"),
        options: [
          T("The quantization table that coefficients are divided by and rounded", "טבלת ה-quantization שבה מחלקים את המקדמים ומעגלים"),
          T("The DCT block size", "גודל הבלוק של ה-DCT"),
          T("The number of Huffman tables", "מספר טבלאות ה-Huffman"),
          T("The RGB to YCbCr matrix", "המטריצה של ההמרה מ-RGB ל-YCbCr")
        ],
        answer: 0,
        explain: T("Quality scales the quantization table: lower quality means bigger divisors, more coefficients rounded to zero, smaller files and more artifacts.",
                   "האיכות משנה את קנה המידה של טבלת ה-quantization: איכות נמוכה יותר אומרת מחלקים גדולים יותר, יותר מקדמים שמתעגלים לאפס, קבצים קטנים יותר ויותר artifacts.") },
      { q: T("An image CDN returns AVIF or JPEG for the same URL depending on the browser. What must the response include for shared caches?", "image CDN מחזיר AVIF או JPEG לאותו URL לפי הדפדפן. מה התשובה חייבת לכלול בשביל caches משותפים?"),
        options: [
          T("Content-Encoding: avif", "Content-Encoding: avif"),
          T("Vary: Accept (and ideally a normalized format bucket in the cache key)", "Vary: Accept (ובאופן אידיאלי קבוצת פורמט מנורמלת ב-cache key)"),
          T("Cache-Control: no-store", "Cache-Control: no-store"),
          T("Accept-Ranges: bytes", "Accept-Ranges: bytes")
        ],
        answer: 1,
        explain: T("The format is chosen from the Accept request header, so caches must vary on it. Image formats are Content-Type, not Content-Encoding.",
                   "הפורמט נבחר לפי ה-header של Accept בבקשה, ולכן ה-caches חייבים להפריד לפיו. פורמט תמונה הוא Content-Type, לא Content-Encoding.") },
      { q: T("You have 50 TB of legacy JPEGs that must stay byte-exact. Which option shrinks them without any quality loss?", "יש לך 50 TB של JPEG ישנים שחייבים להישאר זהים עד רמת ה-byte. איזו אפשרות מקטינה אותם בלי שום איבוד איכות?"),
        options: [
          T("Re-encode to JPEG quality 70", "לקודד מחדש ל-JPEG באיכות 70"),
          T("Convert to AVIF at quality 90", "להמיר ל-AVIF באיכות 90"),
          T("Lossless JPEG XL transcoding (cjxl), reversible to the original file with djxl", "המרה ללא איבוד ל-JPEG XL עם cjxl, שאפשר להפוך חזרה לקובץ המקורי עם djxl"),
          T("gzip -9 every file", "gzip -9 על כל קובץ")
        ],
        answer: 2,
        explain: T("JPEG XL can repack the existing DCT coefficients with better entropy coding (~20% smaller) and reconstruct the original JPEG bit for bit. Re-encoding loses quality; gzip barely helps.",
                   "JPEG XL יכול לארוז מחדש את מקדמי ה-DCT הקיימים עם entropy coding טוב יותר (בערך 20% קטן יותר) ולשחזר את ה-JPEG המקורי ביט אחרי ביט. קידוד מחדש מאבד איכות, ו-gzip כמעט לא עוזר.") }
    ],
    related: ["compression-fundamentals", "compression-in-infra", "media-video-basics", "media-vod-streaming", "web-perf-static-sites", "net-http-caching", "cdn-production", "s3-cloudfront-static-site"]
  });

  // ------------------------------------------------------------------ glossary
  INFRA.glossary.push(
    { term: "Shannon entropy", track: "foundations", aliases: ["information entropy"],
      def: T("The average number of bits per symbol a source really carries, -Σ p·log2(p); the floor no lossless compressor can beat. Random bytes: 8 bits/byte, so they don't compress.",
             "מספר הביטים הממוצע לסימן שמקור מידע באמת נושא; הרצפה שאף compressor ללא איבוד לא יכול לעבור. ב-bytes אקראיים זה 8 ביטים ל-byte, ולכן הם לא נדחסים."),
      lesson: "compression-fundamentals" },
    { term: "Huffman coding", track: "foundations",
      def: T("Entropy coding that gives each symbol a prefix-free bit code whose length depends on its frequency: common symbols get short codes. Used inside DEFLATE, JPEG and zstd.",
             "Entropy coding שנותן לכל סימן קוד ביטים שאינו תחילית של קוד אחר, באורך שתלוי בשכיחות שלו: סימנים נפוצים מקבלים קודים קצרים. נמצא בתוך DEFLATE, JPEG ו-zstd."),
      lesson: "compression-fundamentals" },
    { term: "LZ77", track: "foundations",
      def: T("Dictionary compression over a sliding window of recent bytes: a repeated string is replaced by a (distance, length) back-reference. The basis of gzip, zstd, Brotli, LZ4 and Snappy.",
             "דחיסת dictionary על חלון נע של bytes אחרונים: מחרוזת שחוזרת מוחלפת ב-back-reference של (מרחק, אורך). הבסיס של gzip, zstd, Brotli, LZ4 ו-Snappy."),
      lesson: "compression-fundamentals" },
    { term: "DEFLATE", track: "foundations",
      def: T("RFC 1951: LZ77 with a 32 KB window followed by Huffman coding. The algorithm inside gzip, zlib, zip and PNG.",
             "RFC 1951: LZ77 עם חלון של 32 KB ואחריו Huffman coding. האלגוריתם שבתוך gzip, zlib, zip ו-PNG."),
      lesson: "compression-fundamentals" },
    { term: "Zstandard", track: "foundations", aliases: ["zstd"],
      def: T("Modern LZ + Huffman/FSE codec (RFC 8878) with levels from very fast to very strong, fast decompression at every level, trained dictionaries and multithreading.",
             "codec מודרני של LZ עם Huffman ו-FSE (RFC 8878), עם רמות ממהיר מאוד ועד חזק מאוד, פריסה מהירה בכל רמה, dictionaries מאומנים ו-multithreading."),
      lesson: "compression-fundamentals" },
    { term: "Brotli", track: "networking",
      def: T("Compression format (RFC 7932) with a built-in dictionary of common web strings; best ratio for small HTML/CSS/JS. Sent as Content-Encoding: br, over HTTPS.",
             "פורמט דחיסה (RFC 7932) עם dictionary מובנה של מחרוזות web נפוצות; היחס הכי טוב ל-HTML, CSS ו-JS קטנים. נשלח כ-Content-Encoding: br, מעל HTTPS."),
      lesson: "compression-in-infra" },
    { term: "Content-Encoding", track: "networking", aliases: ["Accept-Encoding"],
      def: T("HTTP response header naming the compression applied to the body (gzip, br, zstd). The client advertises what it supports in Accept-Encoding; caches need Vary: Accept-Encoding.",
             "header של תשובת HTTP שמציין איזו דחיסה הופעלה על ה-body (gzip, br, zstd). הלקוח מפרסם במה הוא תומך ב-Accept-Encoding; ה-caches צריכים Vary: Accept-Encoding."),
      lesson: "compression-in-infra" },
    { term: "Chroma subsampling", track: "media", aliases: ["4:2:0"],
      def: T("Storing color (Cb/Cr) at lower resolution than brightness (Y). 4:2:0 keeps one color sample per 2×2 pixels: half the data, mostly invisible on photos, visible on thin colored text.",
             "שמירת הצבע (Cb ו-Cr) ברזולוציה נמוכה יותר מהבהירות (Y). ב-4:2:0 נשארת דגימת צבע אחת לכל 2×2 פיקסלים: חצי מה-data, כמעט לא נראה בתמונות צילום, אבל בולט בטקסט צבעוני דק."),
      lesson: "image-compression" }
  );

  // ------------------------------------------------------------------ on-call scenario
  INFRA.scenarios.push({
    id: "double-compression-cpu-spike",
    icon: "🗜️",
    title: T("Compression everywhere: CPU spike and garbled responses", "דחיסה בכל מקום: קפיצת CPU ותשובות משובשות"),
    start: "s1",
    steps: {
      s1: {
        text: T(
          "Tuesday 10:40. Yesterday two changes shipped: the API team added a gzip middleware to the Node service (level 9, \"for smaller payloads\"), and the platform team enabled gzip in the shared nginx ingress. Now origin CPU is at 92% and climbing, p99 latency tripled, and support has 40 tickets: \"the app shows a blank feed\", \"JSON parse error: Unexpected token\". Browsers on the website seem mostly fine.",
          "יום שלישי, 10:40. אתמול יצאו שני שינויים: צוות ה-API הוסיף middleware של gzip לשירות ה-Node (רמה 9, \"בשביל payloads קטנים יותר\"), וצוות הפלטפורמה הדליק gzip ב-ingress המשותף של nginx. עכשיו ה-CPU של ה-origin על 92% ועולה, ה-latency של p99 שולש, ול-support יש 40 קריאות על feed ריק באפליקציה ועל שגיאות parse של JSON. הדפדפנים באתר נראים ברובם בסדר."
        ),
        data:
`deploys (last 24h)
  2026-12-14 16:05  api-feed      v3.18.0  "add compression() middleware, level 9"
  2026-12-14 17:20  ingress-nginx config   "gzip on; gzip_proxied any; gzip_types application/json image/jpeg ..."

api-feed pods            CPU (avg)   before: 31%   now: 92%    replicas: 12 (HPA max 12)
p99 /v1/feed             before: 180 ms   now: 610 ms
mobile client errors     "SyntaxError: Unexpected token '\\x1f' in JSON at position 0"   x 3,812 / 10 min`,
        choices: [
          { label: T("Raise the HPA max to 30 replicas so CPU comes down", "להעלות את מקסימום ה-HPA ל-30 replicas כדי שה-CPU ירד"),
            next: "s1b", score: 0,
            feedback: T("More pods spread the CPU, but the garbled responses are a correctness bug, not a capacity one. You also don't know yet what is burning the CPU.",
                        "יותר Pod-ים מפזרים את ה-CPU, אבל התשובות המשובשות הן באג נכונות, לא בעיית קיבולת. וגם עוד אין לך מושג מה שורף את ה-CPU.") },
          { label: T("Look at what actually comes back on the wire: curl the endpoint with and without Accept-Encoding", "להסתכל מה באמת חוזר על הרשת: curl ל-endpoint עם Accept-Encoding ובלעדיו"),
            next: "s2", score: 10,
            feedback: T("Right first move. \\x1f at position 0 is a strong hint: 1f 8b is the gzip magic number.",
                        "צעד ראשון נכון. \\x1f במיקום 0 זה רמז חזק: 1f 8b הוא ה-magic number של gzip.") },
          { label: T("Turn off compression at the CDN, it was probably the CDN", "לכבות דחיסה ב-CDN, זה כנראה ה-CDN"),
            next: "s1c", score: 2,
            feedback: T("The CDN didn't change yesterday. Guessing at a layer that wasn't touched wastes time.",
                        "ה-CDN לא השתנה אתמול. לנחש שכבה שאף אחד לא נגע בה זה בזבוז זמן.") }
        ]
      },
      s1b: {
        text: T(
          "Replicas go to 30. Average CPU drops to 58%, the node pool autoscales (+9 nodes), and the error count from mobile clients is exactly the same. The incident channel asks what changed.",
          "ה-replicas עולים ל-30. ה-CPU הממוצע יורד ל-58%, ה-node pool גדל אוטומטית (תשעה nodes נוספים), ומספר השגיאות מהלקוחות במובייל בדיוק אותו דבר. בערוץ התקלה שואלים מה השתנה."
        ),
        choices: [
          { label: T("Go back and inspect the actual responses", "לחזור ולבדוק את התשובות בפועל"), next: "s2", score: 3,
            feedback: T("Better late than never. Remember to scale back down once it's fixed.", "עדיף מאוחר מאשר אף פעם. תזכור להקטין בחזרה אחרי התיקון.") }
        ]
      },
      s1c: {
        text: T(
          "CDN compression is off. Browsers now get uncompressed HTML (bigger pages), CPU on the origin is unchanged, and mobile errors continue: the mobile API calls go straight to the ingress, not through the CDN.",
          "הדחיסה ב-CDN כבויה. הדפדפנים מקבלים עכשיו HTML לא דחוס (עמודים גדולים יותר), ה-CPU של ה-origin לא זז, והשגיאות במובייל ממשיכות: הקריאות של אפליקציית המובייל הולכות ישר ל-ingress, לא דרך ה-CDN."
        ),
        choices: [
          { label: T("Re-enable CDN compression and inspect the responses directly", "להדליק בחזרה את הדחיסה ב-CDN ולבדוק את התשובות ישירות"), next: "s2", score: 3,
            feedback: T("Good recovery. Change one thing at a time, and only things the evidence points to.", "התאוששות טובה. משנים דבר אחד בכל פעם, ורק את מה שהראיות מצביעות עליו.") }
        ]
      },
      s2: {
        text: T(
          "You call the API through the ingress, the way the mobile app does. One request advertises gzip; then you look at the first bytes of the body after curl decodes it once.",
          "אתה קורא ל-API דרך ה-ingress, כמו שאפליקציית המובייל עושה. בקשה אחת מפרסמת gzip; ואז אתה מסתכל על ה-bytes הראשונים של ה-body אחרי ש-curl פענח אותו פעם אחת."
        ),
        data:
`$ curl -s -D- -o body -H 'Accept-Encoding: br, gzip' https://api.example.internal/v1/feed
HTTP/2 200
content-type: application/json
content-encoding: gzip
vary: Accept-Encoding
content-length: 18412

$ curl -s --compressed https://api.example.internal/v1/feed | head -c 4 | xxd
00000000: 1f8b 0800                                ....          # still gzip after ONE decode

$ curl -s --compressed https://api.example.internal/v1/feed | gunzip | head -c 60
{"items":[{"id":"p_88213","title":"Winter jackets","img":"/m/88213.jpg"...`,
        choices: [
          { label: T("Tell the mobile team to detect 1f 8b and gunzip a second time", "להגיד לצוות המובייל לזהות 1f 8b ולעשות gunzip פעם שנייה"),
            next: "lose", score: 0,
            feedback: T("That ships a workaround to millions of devices for a server bug, and breaks again the day the server is fixed.",
                        "זה שולח עקיפה למיליוני מכשירים בשביל באג בשרת, וזה יישבר שוב ביום שבו השרת יתוקן.") },
          { label: T("Find which hop adds the second layer: curl the pod directly, then through each layer", "למצוא איזה hop מוסיף את השכבה השנייה: curl ישירות ל-Pod, ואז דרך כל שכבה"),
            next: "s3", score: 10,
            feedback: T("Yes. The body is compressed twice but labeled once. Walk the path hop by hop.",
                        "כן. ה-body דחוס פעמיים אבל מסומן פעם אחת. עוברים על הנתיב hop אחרי hop.") }
        ]
      },
      s3: {
        text: T(
          "You port-forward to a pod and to the internal BFF (a small Node proxy that sits between the ingress and api-feed and copies an allowlist of headers), and compare.",
          "אתה עושה port-forward ל-Pod ול-BFF הפנימי (proxy קטן ב-Node שיושב בין ה-ingress ל-api-feed ומעתיק רשימה מותרת של headers), ומשווה."
        ),
        data:
`hop                         content-encoding   body starts with   size
api-feed pod  :8080         gzip               1f 8b              18,190 B
bff           :3000         (none)             1f 8b              18,190 B    <-- header dropped, bytes kept
ingress-nginx :443          gzip               1f 8b              18,412 B    <-- nginx sees "uncompressed" JSON, gzips again

bff/src/proxy.js
  const PASS = ["content-type", "cache-control", "etag", "x-request-id"];   // no content-encoding`,
        choices: [
          { label: T("Turn off gzip in nginx; the BFF problem can wait", "לכבות gzip ב-nginx; הבעיה ב-BFF יכולה לחכות"),
            next: "s3b", score: 3,
            feedback: T("Half a fix. Without nginx's layer, clients receive gzip bytes with no Content-Encoding header at all.",
                        "חצי תיקון. בלי השכבה של nginx, הלקוחות מקבלים bytes של gzip בלי שום header של Content-Encoding.") },
          { label: T("Pick ONE place to compress: remove the app middleware (or make the BFF pass content-encoding), and let the ingress/edge compress", "לבחור מקום אחד לדחיסה: להסיר את ה-middleware מהאפליקציה (או לגרום ל-BFF להעביר content-encoding), ולתת ל-ingress או ל-edge לדחוס"),
            next: "s4", score: 10,
            feedback: T("Correct. Compress at exactly one hop, and every hop in between must either pass the header with the bytes or decode.",
                        "נכון. דוחסים בדיוק ב-hop אחד, וכל hop באמצע חייב או להעביר את ה-header יחד עם ה-bytes, או לפענח.") }
        ]
      },
      s3b: {
        text: T(
          "nginx gzip is off. Now the response has no content-encoding header but the body is still gzip from the app. Browsers and the mobile app both fail: \"Unexpected token\" errors double, and the website breaks too.",
          "ה-gzip ב-nginx כבוי. עכשיו לתשובה אין header של content-encoding, אבל ה-body עדיין gzip מהאפליקציה. גם הדפדפנים וגם האפליקציה נכשלים: השגיאות של \"Unexpected token\" מוכפלות, וגם האתר נשבר."
        ),
        choices: [
          { label: T("Roll back the app middleware deploy (v3.18.0) and restore nginx gzip", "לעשות rollback ל-deploy של ה-middleware (v3.18.0) ולהחזיר את ה-gzip ב-nginx"),
            next: "s4", score: 5,
            feedback: T("Rollback of the change that introduced the second layer: fastest safe fix.", "rollback לשינוי שהכניס את השכבה השנייה: התיקון הבטוח הכי מהיר.") }
        ]
      },
      s4: {
        text: T(
          "Responses are clean again: one content-encoding, JSON after one decode, mobile errors at zero. But ingress CPU is still 2.5x higher than last week. You take a CPU profile of the nginx workers and look at what is being compressed.",
          "התשובות נקיות שוב: content-encoding אחד, JSON אחרי פענוח אחד, אפס שגיאות במובייל. אבל ה-CPU של ה-ingress עדיין גבוה פי 2.5 משבוע שעבר. אתה לוקח CPU profile של ה-workers של nginx ומסתכל מה נדחס."
        ),
        data:
`perf top -p $(pgrep -d, nginx)
  47.9%  libz.so.1   deflate_slow
  11.2%  libz.so.1   longest_match
   6.1%  nginx       ngx_http_gzip_body_filter

access log, last 10 min, by content type (gzip applied)
  image/jpeg         61%  of bytes   ratio 0.99   (gzip_comp_level 9)
  application/json   34%  of bytes   ratio 0.19
  text/html           5%  of bytes   ratio 0.22`,
        choices: [
          { label: T("Restrict gzip_types to text types, set gzip_min_length 1024 and gzip_comp_level 5", "להגביל את gzip_types לסוגי טקסט, להגדיר gzip_min_length 1024 ו-gzip_comp_level 5"),
            next: "win", score: 10,
            feedback: T("JPEGs compress to 99% of their size at level 9: pure waste. Text-only, a moderate level, and a minimum size remove most of the cost.",
                        "קבצי JPEG נדחסים ל-99% מהגודל שלהם ברמה 9: בזבוז נקי. רק טקסט, רמה בינונית וגודל מינימלי מורידים את רוב העלות.") },
          { label: T("Switch the ingress to Brotli level 11 for everything to get better savings", "להעביר את ה-ingress ל-Brotli ברמה 11 לכל דבר כדי לחסוך יותר"),
            next: "lose", score: 0,
            feedback: T("Brotli 11 is far slower than gzip 9 and still can't shrink JPEGs. CPU would go through the roof.",
                        "Brotli ברמה 11 הרבה יותר איטי מ-gzip ברמה 9, ועדיין לא יכול להקטין JPEG. ה-CPU היה עף לשמיים.") }
        ]
      },
      win: {
        text: T(
          "Ingress CPU drops back to last week's level, p99 is 170 ms, mobile errors are zero. The postmortem actions: one owner for compression (the edge/ingress), the BFF passes content-encoding with the body, gzip_types limited to text with gzip_vary on, and a synthetic check that asserts \"body decodes to JSON after exactly one gunzip\".",
          "ה-CPU של ה-ingress חוזר לרמה של שבוע שעבר, p99 על 170 ms, אפס שגיאות במובייל. פעולות מה-postmortem: בעלים אחד לדחיסה (ה-edge או ה-ingress), ה-BFF מעביר content-encoding יחד עם ה-body, gzip_types מוגבל לטקסט עם gzip_vary on, ובדיקה סינתטית שמוודאת שה-body מתפענח ל-JSON אחרי gunzip אחד בדיוק."
        ),
        end: "win"
      },
      lose: {
        text: T(
          "The incident drags on. Either clients now carry a hack for a server bug, or CPU saturates and the ingress starts returning 504s. The lesson: compression must happen at exactly one hop, only on compressible types, and every proxy must keep the Content-Encoding header with the bytes it describes.",
          "התקלה נמרחת. או שהלקוחות סוחבים עכשיו hack בשביל באג בשרת, או שה-CPU מגיע לרוויה וה-ingress מתחיל להחזיר 504. הלקח: דחיסה צריכה לקרות בדיוק ב-hop אחד, רק על סוגים שאפשר לדחוס, וכל proxy חייב לשמור את ה-header של Content-Encoding יחד עם ה-bytes שהוא מתאר."
        ),
        end: "lose"
      }
    },
    lessons: ["compression-in-infra", "compression-fundamentals", "net-proxies-cdn"]
  });
})();
