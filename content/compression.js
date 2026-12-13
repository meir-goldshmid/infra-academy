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
    analogy: T(
      "Think of taking notes in a fast lecture. Words you write all the time get shorthand (\"w/\" for \"with\", \"b/c\" for \"because\"): that is entropy coding. When the lecturer repeats a sentence from five minutes ago you just write \"(same as line 12)\": that is an LZ back-reference. And if the lecturer reads out a list of random lottery numbers, no trick helps: you have to write every digit. That is random data.",
      "תחשוב שאתה רושם סיכום בהרצאה מהירה. למילים שחוזרות כל הזמן אתה ממציא קיצור (\"ע\"י\", \"וכו'\"): זה entropy coding. כשהמרצה חוזר על משפט שאמר לפני חמש דקות, אתה פשוט כותב \"(כמו בשורה 12)\": זה back-reference של LZ. ואם המרצה מקריא רשימה של מספרי לוטו אקראיים, שום טריק לא יעזור, ואתה חייב לכתוב כל ספרה. זה data אקראי."
    ),
    sections: [
      {
        h: T("Why data shrinks at all: redundancy and entropy", "למה data בכלל מתכווץ: כפילויות ו-entropy"),
        body: T(
          `<p>A compressor can only remove what is <strong>predictable</strong>. Shannon's <strong>entropy</strong> measures how unpredictable each symbol is, in bits: <code>H = -Σ p·log2(p)</code>. A file of 1,000,000 identical bytes has entropy close to 0; a file of uniformly random bytes has 8 bits per byte, the maximum, and <em>cannot</em> be made smaller.</p>
<p>There is also a counting argument (the pigeonhole principle): there are 2^n possible n-bit inputs but only 2^n - 1 shorter outputs, so <strong>no lossless compressor can shrink every input</strong>. Each one bets that real data (logs, JSON, HTML, source code) has patterns, and pays a few bytes of overhead on data that doesn't.</p>
<pre>$ head -c 10M /dev/urandom &gt; random.bin
$ gzip -k random.bin; ls -l random.bin*
-rw-r--r-- 1 me me 10485760 random.bin
-rw-r--r-- 1 me me 10487373 random.bin.gz     # BIGGER: header + "stored" blocks

$ yes '{"level":"info","msg":"request ok","status":200}' | head -c 10M &gt; logs.json
$ gzip -k logs.json; ls -l logs.json.gz
-rw-r--r-- 1 me me    30612 logs.json.gz      # ~340x: pure repetition</pre>
<p>Real logs sit in between, typically <strong>5-15x</strong> with zstd or gzip, because timestamps, IDs and latencies vary while keys and messages repeat.</p>
<p><strong>Lossless vs lossy.</strong> Lossless (gzip, zstd, PNG, FLAC) returns the exact bytes: mandatory for text, code, databases and backups. Lossy (JPEG, AVIF, H.264, MP3) throws away information people won't notice and gets 10-100x on photos and video. You can never "uncompress" a lossy file back to the original.</p>
<blockquote>💡 Real world: encrypted data looks random by design. That is why you <strong>compress first, then encrypt</strong>: the other order spends CPU and saves nothing. The lesson <code>compression-in-infra</code> shows it on backups.</blockquote>`,
          `<p>compressor יכול להסיר רק את מה <strong>שאפשר לנבא</strong>. ה-<strong>entropy</strong> של Shannon מודדת כמה כל סימן לא צפוי, בביטים: <code>H = -Σ p·log2(p)</code>. לקובץ של מיליון bytes זהים יש entropy קרובה ל-0; לקובץ של bytes אקראיים לגמרי יש 8 ביטים לכל byte, המקסימום, ואי אפשר בשום אופן להקטין אותו.</p>
<p>יש גם טיעון ספירה (עקרון שובך היונים): יש יותר קלטים אפשריים באורך n ביטים מאשר פלטים קצרים יותר, ולכן <strong>אין compressor ללא איבוד שמקטין כל קלט</strong>. כל אחד מהם מהמר על כך שלדאטה אמיתי (לוגים, JSON, HTML, קוד) יש דפוסים, ומשלם כמה bytes של overhead על data שאין בו דפוסים.</p>
<pre>$ head -c 10M /dev/urandom &gt; random.bin
$ gzip -k random.bin; ls -l random.bin*
-rw-r--r-- 1 me me 10485760 random.bin
-rw-r--r-- 1 me me 10487373 random.bin.gz     # BIGGER: header + "stored" blocks

$ yes '{"level":"info","msg":"request ok","status":200}' | head -c 10M &gt; logs.json
$ gzip -k logs.json; ls -l logs.json.gz
-rw-r--r-- 1 me me    30612 logs.json.gz      # ~340x: pure repetition</pre>
<p>לוגים אמיתיים נמצאים באמצע, בדרך כלל פי <strong>5-15</strong> עם zstd או gzip, כי timestamps, מזהים ו-latency משתנים, אבל המפתחות וההודעות חוזרים.</p>
<p><strong>Lossless מול lossy.</strong> דחיסה lossless (gzip, zstd, PNG, FLAC) מחזירה בדיוק את אותם bytes, וזה חובה לטקסט, קוד, מסדי נתונים ו-backups. דחיסה lossy (JPEG, AVIF, H.264, MP3) זורקת מידע שאנשים לא ישימו לב אליו, ומגיעה לפי 10-100 בתמונות ווידאו. קובץ lossy אי אפשר "לפרוס" בחזרה למקור.</p>
<blockquote>💡 מהשטח: data מוצפן נראה אקראי, וזה בכוונה. בגלל זה <strong>קודם דוחסים ורק אז מצפינים</strong>: בסדר ההפוך אתה שורף CPU ולא חוסך כלום. השיעור <code>compression-in-infra</code> מראה את זה על backups.</blockquote>`
        )
      },
      {
        h: T("Entropy coding: run-length and a worked Huffman example", "Entropy coding: run-length ודוגמה מלאה של Huffman"),
        body: T(
          `<p><strong>Run-length encoding (RLE)</strong> is the simplest trick: <code>AAAAAAABBB</code> becomes <code>7A3B</code>. Great for long runs (fax pages, bitmaps, Parquet columns full of the same value), useless on text.</p>
<p><strong>Huffman coding</strong> gives each symbol a variable-length, prefix-free bit code: frequent symbols get short codes. Take <code>ABRACADABRA</code> (11 chars):</p>
<table>
<tr><th>Symbol</th><th>Count</th><th>Huffman code</th><th>Bits used</th></tr>
<tr><td>A</td><td>5</td><td>0</td><td><code>5 × 1 = 5</code></td></tr>
<tr><td>B</td><td>2</td><td>110</td><td><code>2 × 3 = 6</code></td></tr>
<tr><td>R</td><td>2</td><td>111</td><td><code>2 × 3 = 6</code></td></tr>
<tr><td>C</td><td>1</td><td>100</td><td><code>1 × 3 = 3</code></td></tr>
<tr><td>D</td><td>1</td><td>101</td><td><code>1 × 3 = 3</code></td></tr>
<tr><td><strong>Total</strong></td><td>11</td><td></td><td><strong>23 bits</strong></td></tr>
</table>
<p>How the tree is built: repeatedly merge the two least frequent nodes. C(1)+D(1)=2, then B(2)+R(2)=4, then CD(2)+BR(4)=6, then A(5)+6=11 (the root). Left edge = 0, right = 1. Because no code is a prefix of another, the decoder never needs separators: <code>0 110 111 0 100 0 101 0 110 111 0</code>.</p>
<p>Compare: 88 bits as ASCII, 33 bits with a fixed 3-bit code, <strong>23 bits</strong> with Huffman. The entropy of this string is about 2.04 bits/symbol × 11 ≈ <strong>22.4 bits</strong>, the theoretical floor, so Huffman is within one bit of optimal here.</p>
<p>Huffman's limit: each symbol costs a <em>whole</em> number of bits, so a symbol with 95% probability still costs 1 bit instead of 0.07. <strong>Arithmetic coding</strong> and <strong>ANS</strong> (Asymmetric Numeral Systems) remove that waste. zstd uses <strong>FSE</strong> (a tANS implementation) plus Huffman for literals; that is a big part of why it beats DEFLATE at the same speed.</p>`,
          `<p>הטריק הכי פשוט הוא <strong>RLE</strong> (קיצור של Run-length encoding): <code>AAAAAAABBB</code> הופך ל-<code>7A3B</code>. מעולה לרצפים ארוכים (דפי פקס, bitmaps, עמודות Parquet מלאות באותו ערך), חסר תועלת על טקסט.</p>
<p><strong>Huffman coding</strong> נותן לכל סימן קוד ביטים באורך משתנה, כך שאף קוד אינו תחילית של קוד אחר: לסימנים נפוצים מקבלים קודים קצרים. ניקח את <code>ABRACADABRA</code> (אחד עשר תווים):</p>
<table>
<tr><th>סימן</th><th>מופעים</th><th>קוד Huffman</th><th>ביטים</th></tr>
<tr><td>A</td><td>5</td><td>0</td><td><code>5 × 1 = 5</code></td></tr>
<tr><td>B</td><td>2</td><td>110</td><td><code>2 × 3 = 6</code></td></tr>
<tr><td>R</td><td>2</td><td>111</td><td><code>2 × 3 = 6</code></td></tr>
<tr><td>C</td><td>1</td><td>100</td><td><code>1 × 3 = 3</code></td></tr>
<tr><td>D</td><td>1</td><td>101</td><td><code>1 × 3 = 3</code></td></tr>
<tr><td><strong>סה"כ</strong></td><td>11</td><td></td><td><strong>23 ביטים</strong></td></tr>
</table>
<p>איך בונים את העץ: כל פעם מאחדים את שני הצמתים הכי פחות שכיחים. קודם C ו-D (ביחד 2), אחר כך B ו-R (ביחד 4), אחר כך שני הצמתים האלה (ביחד 6), ולבסוף A עם ה-6 לשורש של 11. ענף שמאלי הוא 0, ימני הוא 1. כיוון שאף קוד אינו תחילית של אחר, ה-decoder לא צריך מפרידים: <code>0 110 111 0 100 0 101 0 110 111 0</code>.</p>
<p>להשוואה: ב-ASCII זה 88 ביטים, עם קוד קבוע של 3 ביטים זה 33, ועם Huffman רק <strong>23 ביטים</strong>. ה-entropy של המחרוזת היא בערך 2.04 ביטים לסימן, כפול 11, כלומר <strong>כ-22.4 ביטים</strong>. זה הרצפה התיאורטית, ו-Huffman נמצא פה בטווח של ביט אחד ממנה.</p>
<p>המגבלה של Huffman: כל סימן עולה מספר <em>שלם</em> של ביטים, כך שסימן עם הסתברות של 95% עדיין עולה ביט שלם במקום 0.07. <strong>Arithmetic coding</strong> ו-<strong>ANS</strong> (Asymmetric Numeral Systems) מעלימים את הבזבוז הזה. zstd משתמש ב-<strong>FSE</strong> (מימוש של tANS) ועוד Huffman ל-literals, וזה חלק גדול מהסיבה שהוא מנצח את DEFLATE באותה מהירות.</p>`
        )
      },
      {
        h: T("LZ77: the sliding window, and DEFLATE = LZ77 + Huffman", "LZ77: החלון הנע, ו-DEFLATE שהוא LZ77 ועוד Huffman"),
        body: T(
          `<p>Entropy coding only looks at single symbols. Real data repeats <strong>whole strings</strong>: <code>"level":"info"</code> appears in every log line. <strong>LZ77</strong> (Lempel and Ziv, 1977) keeps a <strong>window</strong> of recently seen bytes and replaces a repeat with a <strong>(distance, length)</strong> pair: "go back N bytes and copy L bytes".</p>
<pre>input:  the cat sat on the mat
tokens: t h e _ c a t _ s [back 4, copy 3] o n _ [back 15, copy 4] m [back 9, copy 2]
                           "at "                  "the "              "at"</pre>
<p>Matches may overlap themselves, which gives RLE for free: <code>a [back 1, copy 9]</code> = ten <code>a</code>s.</p>
<p><strong>DEFLATE</strong> (RFC 1951), the algorithm inside gzip, zlib, zip and PNG, is exactly: LZ77 with a <strong>32 KB window</strong> and matches of 3 to 258 bytes, then <strong>Huffman</strong> codes over the resulting literals, lengths and distances. The wrappers differ only in headers and checksums:</p>
<table>
<tr><th>Format</th><th>What it adds around DEFLATE</th><th>Used by</th></tr>
<tr><td>raw DEFLATE</td><td>nothing</td><td>inside zip, PNG (via zlib)</td></tr>
<tr><td>zlib (RFC 1950)</td><td>2-byte header + Adler-32</td><td>PNG, many libraries, HTTP <code>deflate</code></td></tr>
<tr><td>gzip (RFC 1952)</td><td>10-byte header (name, mtime) + CRC-32 + size mod 2^32</td><td><code>.gz</code> files, HTTP <code>gzip</code></td></tr>
</table>
<p>The window size is the key design knob of every LZ codec. DEFLATE's 32 KB was chosen in 1990s memory budgets; zstd defaults to a few MB and can go to 128 MB+ with <code>--long</code>; xz can use hundreds of MB. A bigger window finds repeats that are further apart (two copies of the same 5 MB file inside a tarball), at the cost of memory on <strong>both</strong> sides: the decompressor needs the window too.</p>
<blockquote>⚠️ Production tip: gzip stores the uncompressed size <em>mod 2^32</em>. <code>gzip -l</code> on a 6 GB file therefore reports a wrong size and a wrong ratio. Use <code>zcat file.gz | wc -c</code> when you need the truth.</blockquote>`,
          `<p>Entropy coding מסתכל רק על סימנים בודדים. דאטה אמיתי חוזר על <strong>מחרוזות שלמות</strong>: <code>"level":"info"</code> מופיע בכל שורת לוג. <strong>LZ77</strong> (של Lempel ו-Ziv, מ-1977) מחזיק <strong>חלון</strong> של bytes שנראו לאחרונה, ומחליף חזרה בזוג <strong>(מרחק, אורך)</strong>: "תחזור N bytes אחורה ותעתיק L bytes".</p>
<pre>input:  the cat sat on the mat
tokens: t h e _ c a t _ s [back 4, copy 3] o n _ [back 15, copy 4] m [back 9, copy 2]
                           "at "                  "the "              "at"</pre>
<p>התאמה יכולה לחפוף לעצמה, וככה מקבלים RLE בחינם: <code>a [back 1, copy 9]</code> נותן עשרה <code>a</code>.</p>
<p><strong>DEFLATE</strong> (RFC 1951), האלגוריתם שבתוך gzip, zlib, zip ו-PNG, הוא בדיוק זה: LZ77 עם <strong>חלון של 32 KB</strong> והתאמות באורך 3 עד 258 bytes, ואחר כך קודי <strong>Huffman</strong> על ה-literals, האורכים והמרחקים שיצאו. העטיפות שונות רק ב-headers וב-checksums:</p>
<table>
<tr><th>פורמט</th><th>מה הוא מוסיף מסביב ל-DEFLATE</th><th>איפה משתמשים בו</th></tr>
<tr><td>raw DEFLATE</td><td>כלום</td><td>בתוך zip, ו-PNG (דרך zlib)</td></tr>
<tr><td>zlib (RFC 1950)</td><td>header של 2 bytes ו-Adler-32</td><td>PNG, הרבה ספריות, <code>deflate</code> ב-HTTP</td></tr>
<tr><td>gzip (RFC 1952)</td><td>header של 10 bytes (שם, mtime), CRC-32, וגודל modulo 2^32</td><td>קבצי <code>.gz</code>, <code>gzip</code> ב-HTTP</td></tr>
</table>
<p>גודל החלון הוא הכפתור התכנוני המרכזי של כל codec ממשפחת LZ. ה-32 KB של DEFLATE נבחרו לפי תקציבי הזיכרון של שנות ה-90; zstd משתמש כברירת מחדל בכמה MB ויכול להגיע ל-128 MB ויותר עם <code>--long</code>; ו-xz יכול להשתמש במאות MB. חלון גדול יותר מוצא חזרות רחוקות יותר (שני עותקים של אותו קובץ של 5 MB בתוך tarball), במחיר זיכרון <strong>בשני הצדדים</strong>: גם ה-decompressor צריך את החלון.</p>
<blockquote>⚠️ טיפ לפרודקשן: gzip שומר את הגודל הלא דחוס modulo 2^32. לכן <code>gzip -l</code> על קובץ של 6 GB מדווח גודל ויחס שגויים. כשאתה צריך את המספר האמיתי, תריץ <code>zcat file.gz | wc -c</code>.</blockquote>`
        )
      },
      {
        h: T("The codec family: what actually differs", "משפחת ה-codecs: מה באמת שונה ביניהם"),
        body: T(
          `<p>All modern general-purpose codecs are "LZ-something + entropy coder". They differ in window size, how hard they search for matches, and the entropy stage.</p>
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
<p>Brotli's static dictionary is why it wins on tiny responses: a 2 KB JSON or HTML file has almost no internal repetition, but words like <code>&lt;div class="</code>, <code>function</code> and <code>Content-Type</code> are already "in the window" before the first byte.</p>
<p>Indicative numbers from the <strong>zstd project's own benchmark</strong> (lzbench, Silesia corpus, one core of a Core i7-9700K, zstd 1.5.7):</p>
<table>
<tr><th>Codec</th><th>Ratio</th><th>Compress</th><th>Decompress</th></tr>
<tr><td>zstd -1</td><td>2.896</td><td>510 MB/s</td><td>1550 MB/s</td></tr>
<tr><td>brotli -1</td><td>2.883</td><td>290 MB/s</td><td>425 MB/s</td></tr>
<tr><td>zlib (gzip) -1</td><td>2.743</td><td>105 MB/s</td><td>390 MB/s</td></tr>
<tr><td>zstd --fast=4</td><td>2.146</td><td>665 MB/s</td><td>2050 MB/s</td></tr>
<tr><td>lz4</td><td>2.101</td><td>675 MB/s</td><td>3850 MB/s</td></tr>
<tr><td>snappy</td><td>2.089</td><td>520 MB/s</td><td>1500 MB/s</td></tr>
</table>
<p>Read it as shapes, not promises: on your data and CPU run <code>zstd -b</code> (next section). At high levels the picture changes: <code>xz -9</code> and <code>zstd -19</code> reach ratios around 4 on the same corpus but compress at only a few MB/s.</p>`,
          `<p>כל ה-codecs הכלליים המודרניים הם "משהו ממשפחת LZ ועוד entropy coder". ההבדלים הם בגודל החלון, בכמה קשה הם מחפשים התאמות, ובשלב ה-entropy.</p>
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
<p>ה-dictionary הסטטי של Brotli הוא הסיבה שהוא מנצח בתשובות קטנטנות: בקובץ JSON או HTML של 2 KB כמעט אין חזרות פנימיות, אבל מילים כמו <code>&lt;div class="</code>, <code>function</code> ו-<code>Content-Type</code> כבר "נמצאות בחלון" לפני ה-byte הראשון.</p>
<p>מספרים להמחשה מתוך <strong>ה-benchmark של פרויקט zstd עצמו</strong> (lzbench, ה-corpus של Silesia, core אחד של Core i7-9700K, גרסה 1.5.7 של zstd):</p>
<table>
<tr><th>Codec</th><th>יחס</th><th>דחיסה</th><th>פריסה</th></tr>
<tr><td>zstd -1</td><td>2.896</td><td>510 MB/s</td><td>1550 MB/s</td></tr>
<tr><td>brotli -1</td><td>2.883</td><td>290 MB/s</td><td>425 MB/s</td></tr>
<tr><td>zlib (gzip) -1</td><td>2.743</td><td>105 MB/s</td><td>390 MB/s</td></tr>
<tr><td>zstd --fast=4</td><td>2.146</td><td>665 MB/s</td><td>2050 MB/s</td></tr>
<tr><td>lz4</td><td>2.101</td><td>675 MB/s</td><td>3850 MB/s</td></tr>
<tr><td>snappy</td><td>2.089</td><td>520 MB/s</td><td>1500 MB/s</td></tr>
</table>
<p>תקרא את הטבלה כצורה כללית, לא כהבטחה: על ה-data וה-CPU שלך תריץ <code>zstd -b</code> (בפרק הבא). ברמות גבוהות התמונה משתנה: <code>xz -9</code> ו-<code>zstd -19</code> מגיעים ליחס של בערך 4 על אותו corpus, אבל דוחסים רק בכמה MB לשנייה.</p>`
        )
      },
      {
        h: T("Levels, the speed/ratio trade-off, and trained dictionaries", "רמות דחיסה, מהירות מול יחס, ו-dictionaries מאומנים"),
        body: T(
          `<p>A <strong>level</strong> tells the compressor how hard to search for matches. Higher levels cost compression CPU and memory; for zstd, LZ4 and Brotli the <strong>decompression speed barely changes</strong> with the level. That asymmetry drives the rule:</p>
<ul>
<li><strong>Compress once, read many times</strong> (static web assets, release packages, cold archives): use a high level (<code>brotli -q 11</code>, <code>zstd -19</code>). You pay once at build time.</li>
<li><strong>Compress on every request or every write</strong> (HTTP on the fly, Kafka producers, DB pages): use a low level (<code>zstd -1</code> to <code>-3</code>, gzip 4-6, Brotli 4-5, LZ4).</li>
</ul>
<p>Measure on your own data instead of guessing:</p>
<pre>$ zstd -b1 -e19 access.log          # benchmark levels 1..19 in memory
 1#access.log      : 524288000 ->  61203911 (x8.566),  612.4 MB/s, 2210.7 MB/s
 3#access.log      : 524288000 ->  53904412 (x9.726),  402.1 MB/s, 2150.3 MB/s
 9#access.log      : 524288000 ->  45111207 (x11.62),   98.6 MB/s, 2290.0 MB/s
19#access.log      : 524288000 ->  36550980 (x14.34),    3.1 MB/s, 1985.2 MB/s
# (one laptop, one log file: your numbers will differ. Note decompression stays ~2 GB/s.)

$ time gzip -6 -k access.log; time zstd -3 -T0 access.log</pre>
<p><strong>Small messages are hard</strong>: a 600-byte JSON event has nothing to back-reference. zstd can <strong>train a dictionary</strong> from samples, and both sides then start "pre-loaded" with the common keys and values:</p>
<pre>$ zstd --train samples/*.json -o events.dict     # default dict size ~110 KB
$ zstd -D events.dict event.json -o event.json.zst
$ zstd -d -D events.dict event.json.zst</pre>
<p>On small, similar records this often multiplies the ratio several times (the zstd docs show large gains for records of a few KB or less; measure yours). The catch: the dictionary is now part of your protocol. Version it (zstd embeds a dictionary ID in each frame), ship it to every reader, and retrain when the schema drifts. HTTP has a standard way to do this for the web: <strong>Compression Dictionary Transport</strong> (RFC 9842, see <code>compression-in-infra</code>).</p>`,
          `<p><strong>רמה</strong> אומרת ל-compressor כמה להתאמץ בחיפוש התאמות. רמות גבוהות עולות CPU וזיכרון בדחיסה; ב-zstd, LZ4 ו-Brotli <strong>מהירות הפריסה כמעט לא משתנה</strong> לפי הרמה. מהאסימטריה הזו יוצא הכלל:</p>
<ul>
<li><strong>דוחסים פעם אחת וקוראים הרבה פעמים</strong> (assets סטטיים של web, חבילות release, ארכיונים קרים): רמה גבוהה (<code>brotli -q 11</code>, <code>zstd -19</code>). משלמים פעם אחת, בזמן ה-build.</li>
<li><strong>דוחסים בכל בקשה או בכל כתיבה</strong> (HTTP בזמן אמת, producers של Kafka, דפים של DB): רמה נמוכה (ב-zstd רמות 1 עד 3, ב-gzip רמות 4-6, ב-Brotli רמות 4-5, או LZ4).</li>
</ul>
<p>תמדוד על ה-data שלך במקום לנחש:</p>
<pre>$ zstd -b1 -e19 access.log          # benchmark levels 1..19 in memory
 1#access.log      : 524288000 ->  61203911 (x8.566),  612.4 MB/s, 2210.7 MB/s
 3#access.log      : 524288000 ->  53904412 (x9.726),  402.1 MB/s, 2150.3 MB/s
 9#access.log      : 524288000 ->  45111207 (x11.62),   98.6 MB/s, 2290.0 MB/s
19#access.log      : 524288000 ->  36550980 (x14.34),    3.1 MB/s, 1985.2 MB/s
# (one laptop, one log file: your numbers will differ. Note decompression stays ~2 GB/s.)

$ time gzip -6 -k access.log; time zstd -3 -T0 access.log</pre>
<p><strong>הודעות קטנות הן בעיה</strong>: לאירוע JSON של 600 bytes אין למה לעשות back-reference. zstd יכול <strong>לאמן dictionary</strong> מדוגמאות, ואז שני הצדדים מתחילים "טעונים מראש" עם המפתחות והערכים הנפוצים:</p>
<pre>$ zstd --train samples/*.json -o events.dict     # default dict size ~110 KB
$ zstd -D events.dict event.json -o event.json.zst
$ zstd -d -D events.dict event.json.zst</pre>
<p>על רשומות קטנות ודומות זה הרבה פעמים מכפיל את היחס כמה מונים (התיעוד של zstd מראה רווחים גדולים לרשומות של כמה KB ומטה; תמדוד אצלך). המלכודת: ה-dictionary הופך לחלק מהפרוטוקול שלך. צריך לנהל לו גרסאות (zstd מטמיע dictionary ID בכל frame), להפיץ אותו לכל מי שקורא, ולאמן מחדש כשה-schema משתנה. ל-web יש לזה דרך סטנדרטית ב-HTTP: <strong>Compression Dictionary Transport</strong> (RFC 9842, ראה <code>compression-in-infra</code>).</p>`
        )
      },
      {
        h: T("Archives are not compression: tar, zip, 7z, and detecting formats", "ארכיון זה לא דחיסה: tar, zip, 7z, וזיהוי פורמטים"),
        body: T(
          `<p>Two separate jobs are often confused: <strong>archiving</strong> (many files + names + permissions into one stream) and <strong>compressing</strong> (making a stream smaller).</p>
<table>
<tr><th>Format</th><th>How it combines them</th><th>Consequence</th></tr>
<tr><td><code>.tar.gz</code>, <code>.tar.zst</code>, <code>.tar.xz</code></td><td>tar concatenates files, then the whole stream is compressed ("solid")</td><td>Best ratio across many similar files; to extract one file you decompress everything before it</td></tr>
<tr><td><code>.zip</code></td><td>Each file compressed separately (DEFLATE), central directory at the end</td><td>Random access to one file; worse ratio on many small similar files; Java JARs, Office docs, Python wheels</td></tr>
<tr><td><code>.7z</code></td><td>LZMA2, solid blocks by default</td><td>High ratio; slow; less common on servers</td></tr>
</table>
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
<p>Magic bytes, when <code>file</code> is not around: gzip <code>1f 8b</code>, zstd <code>28 b5 2f fd</code>, xz <code>fd 37 7a 58 5a 00</code>, bzip2 <code>BZh</code>, zip <code>PK 03 04</code>, LZ4 frame <code>04 22 4d 18</code>. Raw Brotli has <strong>no magic number</strong>, so you identify it only from context (the HTTP header or the <code>.br</code> extension). <code>xxd file | head -1</code> shows the first bytes.</p>
<blockquote>💡 Real world: a <code>.jar</code>, <code>.docx</code>, <code>.whl</code> and <code>.apk</code> are all zip files. <code>unzip -l</code> works on all of them, and gzipping them again saves almost nothing.</blockquote>`,
          `<p>שתי עבודות נפרדות שהרבה פעמים מתבלבלים ביניהן: <strong>ארכוב</strong> (הרבה קבצים, שמות והרשאות לתוך stream אחד) ו-<strong>דחיסה</strong> (להקטין stream).</p>
<table>
<tr><th>פורמט</th><th>איך הוא משלב ביניהן</th><th>התוצאה</th></tr>
<tr><td><code>.tar.gz</code>, <code>.tar.zst</code>, <code>.tar.xz</code></td><td>tar משרשר את הקבצים, ואז כל ה-stream נדחס כיחידה אחת ("solid")</td><td>היחס הכי טוב על הרבה קבצים דומים; כדי לחלץ קובץ אחד צריך לפרוס את כל מה שלפניו</td></tr>
<tr><td><code>.zip</code></td><td>כל קובץ נדחס בנפרד (DEFLATE), עם central directory בסוף</td><td>גישה ישירה לקובץ בודד; יחס פחות טוב על הרבה קבצים קטנים ודומים; JAR של Java, מסמכי Office, wheels של Python</td></tr>
<tr><td><code>.7z</code></td><td>LZMA2, בלוקים solid כברירת מחדל</td><td>יחס גבוה; איטי; פחות נפוץ על שרתים</td></tr>
</table>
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
<p>Magic bytes, כשאין לך את <code>file</code>: ל-gzip יש <code>1f 8b</code>, ל-zstd יש <code>28 b5 2f fd</code>, ל-xz יש <code>fd 37 7a 58 5a 00</code>, ל-bzip2 יש <code>BZh</code>, ל-zip יש <code>PK 03 04</code>, ול-frame של LZ4 יש <code>04 22 4d 18</code>. ל-Brotli גולמי <strong>אין magic number</strong>, ומזהים אותו רק מההקשר (ה-header של HTTP או סיומת <code>.br</code>). הפקודה <code>xxd file | head -1</code> מראה את ה-bytes הראשונים.</p>
<blockquote>💡 מהשטח: קבצי <code>.jar</code>, <code>.docx</code>, <code>.whl</code> ו-<code>.apk</code> הם כולם קבצי zip. <code>unzip -l</code> עובד על כולם, ו-gzip נוסף עליהם כמעט לא חוסך כלום.</blockquote>`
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
      T("Trusting gzip -l on files above 4 GB: the size field is modulo 2^32, so the ratio it prints is wrong.",
        "לסמוך על gzip -l בקבצים מעל 4 GB: שדה הגודל הוא modulo 2^32, ולכן היחס שהוא מדפיס שגוי."),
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
    analogy: T(
      "Compression in a stack is like vacuum-packing for a move. It pays off for clothes (text, logs, JSON), it is pointless for a box of bricks (JPEGs, video, encrypted blobs), and it makes no sense to vacuum-pack something that is already vacuum-packed. The question is never \"should we vacuum-pack?\" but \"which box, at which station, and who unpacks it?\"",
      "דחיסה ב-stack היא כמו אריזה בוואקום לקראת מעבר דירה. זה משתלם לבגדים (טקסט, לוגים, JSON), זה חסר טעם לארגז לבנים (JPEG, וידאו, blobs מוצפנים), ואין שום היגיון לארוז בוואקום משהו שכבר ארוז בוואקום. השאלה אף פעם לא \"לארוז בוואקום או לא?\" אלא \"איזה ארגז, באיזו תחנה, ומי פותח אותו?\""
    ),
    sections: [
      {
        h: T("HTTP: Accept-Encoding, Content-Encoding and who supports what", "HTTP: Accept-Encoding, Content-Encoding ומי תומך במה"),
        body: T(
          `<p>The browser lists what it can decode; the server picks one and labels the body:</p>
<pre>GET /app.js HTTP/2
accept-encoding: gzip, deflate, br, zstd

HTTP/2 200
content-type: text/javascript
content-encoding: br
vary: Accept-Encoding</pre>
<p><code>Vary: Accept-Encoding</code> tells every cache to keep separate copies per encoding; forget it and a CDN can serve Brotli bytes to a client that only speaks gzip. Support as of late 2026:</p>
<table>
<tr><th>Encoding</th><th>Browsers</th><th>CDNs (examples)</th></tr>
<tr><td><code>gzip</code></td><td>Everything, forever</td><td>Everyone</td></tr>
<tr><td><code>br</code></td><td>All current browsers, over HTTPS only</td><td>CloudFront, Cloudflare, Fastly, Azure Front Door, Akamai</td></tr>
<tr><td><code>zstd</code></td><td>Chrome/Edge 123+, Firefox 126+; Safari 26 partial (per caniuse; check before relying on it)</td><td>Cloudflare (default to visitors on its Free plan, opt-in by Compression Rules on others); CloudFront's docs list only gzip and Brotli</td></tr>
</table>
<p>Rules that hold everywhere:</p>
<ul>
<li><strong>Only compress text-like types</strong>: HTML, CSS, JS, JSON, SVG, XML, wasm, fonts other than WOFF2. JPEG, PNG, WebP, AVIF, MP4, WOFF2, zip and gz are already compressed.</li>
<li><strong>Skip tiny bodies</strong> (under ~1 KB): headers and framing cost more than you save. CloudFront only compresses objects between 1,000 and 10,000,000 bytes.</li>
<li><strong>Compress at exactly one hop.</strong> CloudFront and Cloudflare both leave a response alone if the origin already sent <code>Content-Encoding</code>. Problems start when a middle layer strips that header but keeps the compressed bytes (see the on-call scenario <code>double-compression-cpu-spike</code>).</li>
</ul>
<blockquote>💡 Real world: dynamic responses get compressed on the fly at a low level (Brotli 4-5, gzip 5-6, zstd 3). Static assets should be <strong>pre-compressed at build time</strong> at the maximum level (next section).</blockquote>`,
          `<p>הדפדפן מפרט מה הוא יודע לפענח; השרת בוחר אחד ומסמן את ה-body:</p>
<pre>GET /app.js HTTP/2
accept-encoding: gzip, deflate, br, zstd

HTTP/2 200
content-type: text/javascript
content-encoding: br
vary: Accept-Encoding</pre>
<p>ה-header <code>Vary: Accept-Encoding</code> אומר לכל cache לשמור עותק נפרד לכל encoding; אם תשכח אותו, CDN עלול להגיש bytes של Brotli ללקוח שמבין רק gzip. מצב התמיכה בסוף 2026:</p>
<table>
<tr><th>Encoding</th><th>דפדפנים</th><th>CDN-ים (דוגמאות)</th></tr>
<tr><td><code>gzip</code></td><td>כולם, מאז ומעולם</td><td>כולם</td></tr>
<tr><td><code>br</code></td><td>כל הדפדפנים העדכניים, רק מעל HTTPS</td><td>CloudFront, Cloudflare, Fastly, Azure Front Door, Akamai</td></tr>
<tr><td><code>zstd</code></td><td>Chrome ו-Edge מגרסה 123 ו-Firefox מגרסה 126; ב-Safari 26 תמיכה חלקית (לפי caniuse, תבדוק לפני שאתה סומך על זה)</td><td>Cloudflare (ברירת מחדל ללקוחות בתוכנית ה-Free, ובאחרות דרך Compression Rules); בתיעוד של CloudFront מופיעים רק gzip ו-Brotli</td></tr>
</table>
<p>כללים שתקפים בכל מקום:</p>
<ul>
<li><strong>דוחסים רק סוגים שדומים לטקסט</strong>: HTML, CSS, JS, JSON, SVG, XML, wasm, ופונטים שאינם WOFF2. קבצי JPEG, PNG, WebP, AVIF, MP4, WOFF2, zip ו-gz כבר דחוסים.</li>
<li><strong>מדלגים על bodies קטנטנים</strong> (פחות מ-1 KB בערך): ה-headers וה-framing עולים יותר ממה שנחסך. CloudFront דוחס רק אובייקטים בגודל שבין 1,000 ל-10,000,000 bytes.</li>
<li><strong>דוחסים בדיוק ב-hop אחד.</strong> גם CloudFront וגם Cloudflare לא נוגעים בתשובה אם ה-origin כבר שלח <code>Content-Encoding</code>. הבעיות מתחילות כששכבה באמצע מוחקת את ה-header אבל משאירה את ה-bytes הדחוסים (ראה את תרחיש ה-on-call בשם <code>double-compression-cpu-spike</code>).</li>
</ul>
<blockquote>💡 מהשטח: תשובות דינמיות נדחסות בזמן אמת ברמה נמוכה (רמה 4-5 ב-Brotli, רמה 5-6 ב-gzip, ורמה 3 ב-zstd). assets סטטיים כדאי <strong>לדחוס מראש בזמן ה-build</strong> ברמה המקסימלית (בפרק הבא).</blockquote>`
        )
      },
      {
        h: T("Static assets, dictionaries, and the BREACH/CRIME warning", "Assets סטטיים, dictionaries, והאזהרה של BREACH ו-CRIME"),
        body: T(
          `<p>For files that change only on deploy, compress once at the highest level and let the server pick the right file:</p>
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
<p>Object-store hosting works the same way: upload <code>app.js</code> with metadata <code>Content-Encoding: br</code>. But a bucket can't negotiate, so either one encoding for everyone or let the CDN compress (see <code>s3-cloudfront-static-site</code>).</p>
<p><strong>Compression Dictionary Transport</strong> (RFC 9842, 2025) lets a response declare itself a dictionary (<code>Use-As-Dictionary</code>); the next request says <code>Available-Dictionary: :hash:</code> and the server can answer with <code>Content-Encoding: dcb</code> (Brotli) or <code>dcz</code> (zstd) against the old version. A new release of a 400 KB bundle then ships as a delta of a few KB. Chromium-based browsers implement it; check other browsers and your CDN before relying on it.</p>
<p><strong>Security: CRIME and BREACH.</strong> Compression leaks information through <em>size</em>. If an attacker can inject a guess into a response that also contains a secret (a CSRF token, a session ID), a correct guess compresses better and the response gets a few bytes shorter. Measured over many requests, that recovers the secret byte by byte.</p>
<ul>
<li><strong>CRIME</strong> (2012) used TLS-level compression; that is why TLS compression is disabled everywhere and TLS 1.3 removed it.</li>
<li><strong>BREACH</strong> (2013) uses ordinary HTTP body compression. Mitigations: don't reflect user input in the same compressed response as secrets, mask CSRF tokens per request, use SameSite cookies, rate-limit. Static assets and public JSON are safe to compress.</li>
</ul>`,
          `<p>לקבצים שמשתנים רק ב-deploy, דוחסים פעם אחת ברמה הכי גבוהה, ונותנים לשרת לבחור את הקובץ הנכון:</p>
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
<p>אחסון ב-object store עובד באותה צורה: מעלים את <code>app.js</code> עם metadata של <code>Content-Encoding: br</code>. אבל bucket לא יודע לנהל משא ומתן, אז או שיש encoding אחד לכולם, או שנותנים ל-CDN לדחוס (ראה <code>s3-cloudfront-static-site</code>).</p>
<p>התקן <strong>Compression Dictionary Transport</strong> (RFC 9842, מ-2025) מאפשר לתשובה להכריז על עצמה כ-dictionary (<code>Use-As-Dictionary</code>); הבקשה הבאה שולחת <code>Available-Dictionary: :hash:</code>, והשרת יכול לענות עם <code>Content-Encoding: dcb</code> (Brotli) או <code>dcz</code> (zstd) מול הגרסה הישנה. ככה גרסה חדשה של bundle בגודל 400 KB יורדת כ-delta של כמה KB. דפדפנים מבוססי Chromium מממשים את זה; תבדוק דפדפנים אחרים ואת ה-CDN שלך לפני שאתה בונה על זה.</p>
<p><strong>אבטחה: CRIME ו-BREACH.</strong> דחיסה מדליפה מידע דרך <em>הגודל</em>. אם תוקף יכול להכניס ניחוש לתשובה שיש בה גם סוד (CSRF token, מזהה session), ניחוש נכון נדחס טוב יותר והתשובה מתקצרת בכמה bytes. כשמודדים את זה על הרבה בקשות, משחזרים את הסוד byte אחרי byte.</p>
<ul>
<li><strong>CRIME</strong> (מ-2012) ניצל דחיסה ברמת ה-TLS; בגלל זה דחיסת TLS כבויה בכל מקום, ו-TLS 1.3 הסיר אותה לגמרי.</li>
<li><strong>BREACH</strong> (מ-2013) מנצל דחיסה רגילה של body ב-HTTP. ההגנות: לא להחזיר קלט של משתמש באותה תשובה דחוסה שיש בה סודות, למסך CSRF tokens מחדש בכל בקשה, להשתמש ב-cookies עם SameSite, ולהגביל קצב. assets סטטיים ו-JSON ציבורי בטוחים לדחיסה.</li>
</ul>`
        )
      },
      {
        h: T("Kafka, Parquet and databases: compress where the data is batched", "Kafka, Parquet ומסדי נתונים: דוחסים איפה שה-data מקובץ"),
        body: T(
          `<p><strong>Kafka</strong> compresses at the <strong>producer, per batch</strong>. The broker stores the batch as is and consumers decompress, so the CPU cost is paid once and disk, replication and network all shrink. Bigger batches give the compressor more context:</p>
<pre># producer
compression.type=zstd        # none | gzip | snappy | lz4 | zstd  (default: none)
linger.ms=10                 # wait up to 10 ms to fill a batch
batch.size=262144            # 256 KB per partition batch
# compression.zstd.level=3   # per-codec levels exist since Kafka 3.8 (KIP-390)

# topic / broker
compression.type=producer    # default: keep what the producer sent</pre>
<p>⚠️ If you set the topic to a <em>different</em> codec than the producer (topic <code>zstd</code>, producer <code>lz4</code>), the broker decompresses and recompresses every batch: broker CPU jumps and zero-copy is lost. Keep the topic at <code>producer</code> unless you mean it. JSON events typically shrink several times with zstd and less with lz4; measure on a sample.</p>
<p><strong>Parquet / ORC</strong> first <em>encode</em> each column (dictionary, RLE, delta, bit-packing), then compress each page with a codec. Spark and pyarrow default to <strong>snappy</strong>; <strong>zstd</strong> usually gives noticeably smaller files at similar read speed, which lowers storage and scan bytes in Athena/BigQuery-style engines (see <code>data-lakehouse-formats</code> and <code>db-olap-columnar</code>).</p>
<pre>spark.conf.set("spark.sql.parquet.compression.codec", "zstd")
pq.write_table(table, "events.parquet", compression="zstd", compression_level=3)   # pyarrow</pre>
<p><strong>ClickHouse</strong> compresses every column block; open-source ClickHouse defaults to LZ4. Specialized codecs run before the general one:</p>
<pre>CREATE TABLE metrics (
  ts    DateTime CODEC(DoubleDelta, ZSTD(3)),   -- regular timestamps -&gt; tiny
  value Float64  CODEC(Gorilla, ZSTD(1)),       -- slowly changing floats
  host  LowCardinality(String)
) ENGINE = MergeTree ORDER BY (host, ts);</pre>
<p><strong>Postgres TOAST</strong>: when a row exceeds about 2 KB, large values (text, jsonb, bytea) are compressed and, if still big, moved out of line. The default is <code>pglz</code>; since PostgreSQL 14 you can use <code>lz4</code> (faster, if the server was built with it):</p>
<pre>SET default_toast_compression = 'lz4';                          -- or in postgresql.conf
ALTER TABLE events ALTER COLUMN payload SET COMPRESSION lz4;    -- affects NEW values only
SELECT pg_column_compression(payload), count(*) FROM events GROUP BY 1;</pre>
<p><strong>MySQL/InnoDB</strong> has two options: <code>ROW_FORMAT=COMPRESSED</code> (zlib, <code>KEY_BLOCK_SIZE</code>) and transparent page compression <code>COMPRESSION='zlib'|'lz4'</code>, which relies on filesystem hole punching. Filesystems such as ZFS and btrfs can also compress transparently (<code>compression=lz4</code> or <code>zstd</code>; see <code>filesystems-compared</code>). Pick <strong>one</strong> layer, or you compress compressed pages.</p>`,
          `<p><strong>Kafka</strong> דוחס <strong>אצל ה-producer, לכל batch</strong>. ה-broker שומר את ה-batch כמו שהוא וה-consumers פורסים, כך שמחיר ה-CPU משולם פעם אחת, ודיסק, replication ורשת כולם קטנים. batches גדולים יותר נותנים ל-compressor יותר הקשר:</p>
<pre># producer
compression.type=zstd        # none | gzip | snappy | lz4 | zstd  (default: none)
linger.ms=10                 # wait up to 10 ms to fill a batch
batch.size=262144            # 256 KB per partition batch
# compression.zstd.level=3   # per-codec levels exist since Kafka 3.8 (KIP-390)

# topic / broker
compression.type=producer    # default: keep what the producer sent</pre>
<p>⚠️ אם מגדירים ל-topic codec <em>שונה</em> מזה של ה-producer (ה-topic על <code>zstd</code> וה-producer על <code>lz4</code>), ה-broker פורס ודוחס מחדש כל batch: ה-CPU של ה-broker קופץ ו-zero-copy הולך לאיבוד. תשאיר את ה-topic על <code>producer</code>, אלא אם אתה באמת מתכוון לזה. אירועי JSON בדרך כלל מתכווצים פי כמה עם zstd ופחות עם lz4; תמדוד על דוגמה.</p>
<p><strong>Parquet ו-ORC</strong> קודם <em>מקודדים</em> כל עמודה (dictionary, RLE, delta, bit-packing), ורק אז דוחסים כל page עם codec. ב-Spark וב-pyarrow ברירת המחדל היא <strong>snappy</strong>; עם <strong>zstd</strong> מקבלים בדרך כלל קבצים קטנים יותר באופן מורגש במהירות קריאה דומה, וזה מוריד את האחסון ואת כמות ה-bytes שנסרקים במנועים בסגנון Athena ו-BigQuery (ראה <code>data-lakehouse-formats</code> ו-<code>db-olap-columnar</code>).</p>
<pre>spark.conf.set("spark.sql.parquet.compression.codec", "zstd")
pq.write_table(table, "events.parquet", compression="zstd", compression_level=3)   # pyarrow</pre>
<p><strong>ClickHouse</strong> דוחס כל בלוק של עמודה; בגרסת הקוד הפתוח ברירת המחדל היא LZ4. codecs ייעודיים רצים לפני ה-codec הכללי:</p>
<pre>CREATE TABLE metrics (
  ts    DateTime CODEC(DoubleDelta, ZSTD(3)),   -- regular timestamps -&gt; tiny
  value Float64  CODEC(Gorilla, ZSTD(1)),       -- slowly changing floats
  host  LowCardinality(String)
) ENGINE = MergeTree ORDER BY (host, ts);</pre>
<p><strong>TOAST ב-Postgres</strong>: כששורה עוברת בערך 2 KB, ערכים גדולים (text, jsonb, bytea) נדחסים, ואם הם עדיין גדולים, הם עוברים לאחסון נפרד מחוץ לשורה. ברירת המחדל היא <code>pglz</code>; מגרסה 14 של PostgreSQL אפשר להשתמש ב-<code>lz4</code> (מהיר יותר, בתנאי שהשרת נבנה איתו):</p>
<pre>SET default_toast_compression = 'lz4';                          -- or in postgresql.conf
ALTER TABLE events ALTER COLUMN payload SET COMPRESSION lz4;    -- affects NEW values only
SELECT pg_column_compression(payload), count(*) FROM events GROUP BY 1;</pre>
<p>ב-<strong>MySQL ו-InnoDB</strong> יש שתי אפשרויות: <code>ROW_FORMAT=COMPRESSED</code> (zlib, עם <code>KEY_BLOCK_SIZE</code>) ודחיסת pages שקופה עם <code>COMPRESSION='zlib'|'lz4'</code>, שנשענת על hole punching של מערכת הקבצים. גם מערכות קבצים כמו ZFS ו-btrfs יודעות לדחוס בשקיפות (<code>compression=lz4</code> או <code>zstd</code>; ראה <code>filesystems-compared</code>). תבחר שכבה <strong>אחת</strong>, אחרת אתה דוחס pages שכבר דחוסים.</p>`
        )
      },
      {
        h: T("Logs, object storage and backups: the cost math and the order of operations", "לוגים, object storage ו-backups: חשבון העלות וסדר הפעולות"),
        body: T(
          `<p>The decision is arithmetic: <strong>bytes saved × $/GB</strong> (storage, transfer, scan) against <strong>CPU-seconds × $/CPU-second</strong>. For text it is almost never close:</p>
<pre>2 TB/day of JSON logs, 30-day retention, object storage at ~$0.023/GB-month (S3 Standard, us-east-1 list price)
  raw:          60 TB stored   ~ $1,380 / month
  zstd -3 (8x): 7.5 TB stored  ~   $173 / month      (8x is typical for JSON logs: measure yours)
  CPU:          2 TB/day = ~23 MB/s average; zstd -3 does several hundred MB/s per core
                -&gt; well under one core, fleet-wide</pre>
<p>Plus every GB you don't move between AZs or regions is transfer you don't pay (see <code>cloud-data-transfer-costs</code>). Log shippers (Fluent Bit, Vector, OpenTelemetry Collector exporters) support gzip or zstd on the wire; turn it on for anything that crosses an AZ.</p>
<p><strong>Backups</strong>: use all cores, then encrypt. Order matters: ciphertext is random, so <strong>compress → encrypt</strong>, never the other way.</p>
<pre># multi-threaded gzip (compatible) vs zstd (faster, smaller)
tar -cf - /data | pigz -p 16 &gt; data.tar.gz
tar -cf - /data | zstd -T0 -6 | gpg --encrypt --recipient backup-key --compress-algo none -o data.tar.zst.gpg
#                                                       ^ gpg compresses by default: don't do it twice

pg_dump -Fd -j 8 -Z zstd:5 -f /backup/db mydb     # PostgreSQL 16+: gzip, lz4 or zstd
zstd -t data.tar.zst                               # integrity test before you trust it</pre>
<blockquote>⚠️ Production tip: compress-then-encrypt leaks the <em>compressed size</em>. For a nightly backup that's harmless. For interactive protocols where an attacker controls part of the plaintext it is exactly the CRIME/BREACH problem. Same mechanism, different threat model.</blockquote>
<p>Cold data can be <strong>recompressed later</strong>: ingest at zstd -3 for speed, then a nightly job rewrites week-old objects at zstd -19. Decompression speed stays the same, so readers don't notice.</p>`,
          `<p>ההחלטה היא חשבון: <strong>bytes שנחסכו כפול מחיר ל-GB</strong> (אחסון, העברה, סריקה) מול <strong>שניות CPU כפול המחיר שלהן</strong>. בטקסט זה כמעט אף פעם לא צמוד:</p>
<pre>2 TB/day of JSON logs, 30-day retention, object storage at ~$0.023/GB-month (S3 Standard, us-east-1 list price)
  raw:          60 TB stored   ~ $1,380 / month
  zstd -3 (8x): 7.5 TB stored  ~   $173 / month      (8x is typical for JSON logs: measure yours)
  CPU:          2 TB/day = ~23 MB/s average; zstd -3 does several hundred MB/s per core
                -&gt; well under one core, fleet-wide</pre>
<p>ובנוסף, כל GB שאתה לא מעביר בין AZ-ים או regions הוא העברה שאתה לא משלם עליה (ראה <code>cloud-data-transfer-costs</code>). log shippers (Fluent Bit, Vector, exporters של OpenTelemetry Collector) תומכים ב-gzip או zstd על הרשת; תדליק את זה לכל דבר שחוצה AZ.</p>
<p><strong>Backups</strong>: משתמשים בכל ה-cores, ואז מצפינים. הסדר חשוב: ciphertext הוא אקראי, ולכן <strong>קודם דוחסים ואחר כך מצפינים</strong>, אף פעם לא להפך.</p>
<pre># multi-threaded gzip (compatible) vs zstd (faster, smaller)
tar -cf - /data | pigz -p 16 &gt; data.tar.gz
tar -cf - /data | zstd -T0 -6 | gpg --encrypt --recipient backup-key --compress-algo none -o data.tar.zst.gpg
#                                                       ^ gpg compresses by default: don't do it twice

pg_dump -Fd -j 8 -Z zstd:5 -f /backup/db mydb     # PostgreSQL 16+: gzip, lz4 or zstd
zstd -t data.tar.zst                               # integrity test before you trust it</pre>
<blockquote>⚠️ טיפ לפרודקשן: דחיסה ואחריה הצפנה מדליפה את <em>הגודל הדחוס</em>. ל-backup לילי זה לא מזיק. בפרוטוקולים אינטראקטיביים שבהם התוקף שולט בחלק מה-plaintext, זו בדיוק הבעיה של CRIME ו-BREACH. אותו מנגנון, מודל איום אחר.</blockquote>
<p>data קר אפשר <strong>לדחוס מחדש מאוחר יותר</strong>: קולטים עם zstd ברמה 3 בשביל המהירות, ו-job לילי כותב מחדש אובייקטים בני שבוע ברמה 19. מהירות הפריסה לא משתנה, אז מי שקורא לא מרגיש.</p>`
        )
      },
      {
        h: T("Container images and network links: when compression helps and when it hurts", "Container images וקישורי רשת: מתי דחיסה עוזרת ומתי היא מזיקה"),
        body: T(
          `<p><strong>Image layers</strong> are tarballs, gzip-compressed by default (<code>application/vnd.oci.image.layer.v1.tar+gzip</code>). The OCI spec also defines <code>+zstd</code> layers, which pull and unpack faster because zstd decompresses several times faster than gzip. containerd supports them since 1.5:</p>
<pre>docker buildx build . --output type=image,name=registry.example.internal/app:1.4,push=true,\\
compression=zstd,compression-level=3,force-compression=true,oci-mediatypes=true

podman push --compression-format zstd:chunked registry.example.internal/app:1.4</pre>
<p><code>zstd:chunked</code> and <strong>eStargz</strong> add an index so a runtime can fetch individual files and start before the whole layer arrives (lazy pulling, see <code>container-registries</code>). Before switching, test the <strong>whole chain</strong>: old Docker engines, some scanners and some registries still expect gzip layers. A safe pattern is to keep gzip for public images and use zstd for internal ones you pull thousands of times.</p>
<p><strong>On the wire</strong>, compression is a trade between CPU time and transmission time:</p>
<table>
<tr><th>Situation</th><th>Compress?</th><th>Why</th></tr>
<tr><td>Text over a WAN or cross-region (100 Mbps-1 Gbps)</td><td>Yes</td><td>Transmission dominates; zstd/lz4 cost little</td></tr>
<tr><td>Bulk copy on a 10-25 Gbps LAN</td><td>Usually no, or LZ4 only</td><td>Single-core gzip (~100 MB/s) is far slower than the link (1.25 GB/s at 10 Gbps)</td></tr>
<tr><td>Payload already TLS-encrypted, or media/zip/gz</td><td>No</td><td>Nothing left to remove; compress <em>before</em> TLS in the application</td></tr>
<tr><td>CPU-bound host (busy DB, saturated proxy)</td><td>Move it elsewhere</td><td>Compression competes with the real work; let the client, a sidecar or the CDN pay</td></tr>
</table>
<pre>ssh -C user@host        # zlib compression of the SSH stream: helps on slow links, hurts on LAN
rsync -az --compress-choice=zstd src/ host:dst/   # rsync 3.2+: pick the codec; it skips .gz/.jpg etc.</pre>`,
          `<p><strong>שכבות של image</strong> הן tarballs, שנדחסים ב-gzip כברירת מחדל (<code>application/vnd.oci.image.layer.v1.tar+gzip</code>). ה-spec של OCI מגדיר גם שכבות <code>+zstd</code>, שנמשכות ונפרסות מהר יותר, כי zstd פורס פי כמה יותר מהר מ-gzip. containerd תומך בהן מגרסה 1.5:</p>
<pre>docker buildx build . --output type=image,name=registry.example.internal/app:1.4,push=true,\\
compression=zstd,compression-level=3,force-compression=true,oci-mediatypes=true

podman push --compression-format zstd:chunked registry.example.internal/app:1.4</pre>
<p>הפורמטים <code>zstd:chunked</code> ו-<strong>eStargz</strong> מוסיפים אינדקס, כך שה-runtime יכול להביא קבצים בודדים ולהתחיל לרוץ לפני שכל השכבה הגיעה (lazy pulling, ראה <code>container-registries</code>). לפני שעוברים, תבדוק את <strong>כל השרשרת</strong>: Docker engines ישנים, חלק מהסורקים וחלק מה-registries עדיין מצפים לשכבות gzip. דפוס בטוח: להשאיר gzip ב-images ציבוריים, ולהשתמש ב-zstd ב-images פנימיים שמושכים אלפי פעמים.</p>
<p><strong>על הרשת</strong>, דחיסה היא החלפה בין זמן CPU לזמן שידור:</p>
<table>
<tr><th>מצב</th><th>לדחוס?</th><th>למה</th></tr>
<tr><td>טקסט על WAN או בין regions (בין 100 Mbps ל-1 Gbps)</td><td>כן</td><td>זמן השידור שולט; zstd ו-lz4 עולים מעט</td></tr>
<tr><td>העתקה גדולה ב-LAN של 10-25 Gbps</td><td>בדרך כלל לא, או רק LZ4</td><td>gzip על core אחד (בערך 100 MB/s) הרבה יותר איטי מהקישור (1.25 GB/s ב-10 Gbps)</td></tr>
<tr><td>payload שכבר מוצפן ב-TLS, או מדיה, zip ו-gz</td><td>לא</td><td>לא נשאר מה להסיר; דוחסים <em>לפני</em> ה-TLS, באפליקציה</td></tr>
<tr><td>host שחסום על CPU (DB עמוס, proxy רווי)</td><td>להעביר למקום אחר</td><td>הדחיסה מתחרה בעבודה האמיתית; שהלקוח, sidecar או ה-CDN ישלמו</td></tr>
</table>
<pre>ssh -C user@host        # zlib compression of the SSH stream: helps on slow links, hurts on LAN
rsync -az --compress-choice=zstd src/ host:dst/   # rsync 3.2+: pick the codec; it skips .gz/.jpg etc.</pre>`
        )
      },
      {
        h: T("Decision table: workload → codec → level", "טבלת החלטה: workload ← codec ← רמה"),
        body: T(
          `<table>
<tr><th>Workload</th><th>Codec</th><th>Level / setting</th><th>Notes</th></tr>
<tr><td>Static JS/CSS/HTML/SVG</td><td>Brotli + gzip (zstd optional)</td><td>br 11, gzip 9, pre-compressed at build</td><td><code>gzip_static</code> / CDN; <code>Vary: Accept-Encoding</code></td></tr>
<tr><td>Dynamic API JSON / HTML</td><td>br or zstd, gzip fallback</td><td>br 4-5, zstd 3, gzip 5-6</td><td>Compress at one hop only (usually the edge); &gt; 1 KB</td></tr>
<tr><td>Kafka high throughput</td><td>zstd (ratio) or lz4 (lowest CPU)</td><td>default level; <code>linger.ms</code> 5-20</td><td>Topic <code>compression.type=producer</code></td></tr>
<tr><td>Parquet data lake</td><td>zstd</td><td>3 (default)</td><td>snappy if a reader can't do zstd</td></tr>
<tr><td>ClickHouse columns</td><td>LZ4 default; ZSTD for cold/wide columns</td><td>ZSTD(1-3) + Delta / DoubleDelta / Gorilla</td><td>Check with <code>system.columns</code> compressed vs uncompressed bytes</td></tr>
<tr><td>Postgres large text/jsonb</td><td>lz4 TOAST</td><td><code>default_toast_compression</code></td><td>New values only; old rows keep pglz</td></tr>
<tr><td>Log shipping and archives</td><td>zstd</td><td>-3 at ingest, -19 for cold rewrite</td><td>Huge savings; tiny CPU</td></tr>
<tr><td>Backups</td><td>zstd (or pigz for compatibility)</td><td><code>-T0 -3..-10</code>, then encrypt</td><td>Test restore + <code>zstd -t</code></td></tr>
<tr><td>Container images</td><td>gzip (compat) / zstd (internal)</td><td>zstd 3</td><td>Test runtime, registry, scanner</td></tr>
<tr><td>Images, video, audio, zip, TLS streams</td><td>none</td><td>-</td><td>Already compressed; see <code>image-compression</code></td></tr>
</table>
<blockquote>💡 Real world: the most common production win is not picking a smarter codec. It is turning compression <strong>on</strong> for logs and cross-AZ traffic, and turning it <strong>off</strong> for media and for layers that compress twice.</blockquote>`,
          `<table>
<tr><th>Workload</th><th>Codec</th><th>רמה או הגדרה</th><th>הערות</th></tr>
<tr><td>JS, CSS, HTML ו-SVG סטטיים</td><td>Brotli ו-gzip (zstd אופציונלי)</td><td>רמה 11 ב-br, רמה 9 ב-gzip, דחוסים מראש ב-build</td><td><code>gzip_static</code> או CDN; <code>Vary: Accept-Encoding</code></td></tr>
<tr><td>JSON ו-HTML דינמיים של API</td><td>br או zstd, עם gzip כ-fallback</td><td>רמה 4-5 ב-br, רמה 3 ב-zstd, ורמה 5-6 ב-gzip</td><td>דוחסים רק ב-hop אחד (בדרך כלל ב-edge); מעל 1 KB</td></tr>
<tr><td>Kafka עם throughput גבוה</td><td>zstd (יחס) או lz4 (הכי מעט CPU)</td><td>רמת ברירת המחדל; <code>linger.ms</code> בין 5 ל-20</td><td>ב-topic: <code>compression.type=producer</code></td></tr>
<tr><td>Data lake של Parquet</td><td>zstd</td><td>3 (ברירת המחדל)</td><td>snappy אם יש קורא שלא תומך ב-zstd</td></tr>
<tr><td>עמודות ב-ClickHouse</td><td>LZ4 כברירת מחדל; ZSTD לעמודות קרות או רחבות</td><td>ZSTD ברמה 1-3, אחרי codec ייעודי (Delta, DoubleDelta או Gorilla)</td><td>תבדוק ב-<code>system.columns</code> את ה-bytes הדחוסים מול הלא דחוסים</td></tr>
<tr><td>text ו-jsonb גדולים ב-Postgres</td><td>TOAST עם lz4</td><td><code>default_toast_compression</code></td><td>רק ערכים חדשים; שורות ישנות נשארות עם pglz</td></tr>
<tr><td>שילוח לוגים וארכיונים</td><td>zstd</td><td>3 בקליטה, 19 בכתיבה מחדש של data קר</td><td>חיסכון עצום; מעט מאוד CPU</td></tr>
<tr><td>Backups</td><td>zstd (או pigz בשביל תאימות)</td><td><code>-T0 -3..-10</code>, ואז הצפנה</td><td>לבדוק restore ולהריץ <code>zstd -t</code></td></tr>
<tr><td>Container images</td><td>gzip (תאימות) או zstd (פנימי)</td><td>zstd ברמה 3</td><td>לבדוק runtime, registry וסורק</td></tr>
<tr><td>תמונות, וידאו, אודיו, zip, streams של TLS</td><td>בלי דחיסה</td><td>-</td><td>כבר דחוסים; ראה <code>image-compression</code></td></tr>
</table>
<blockquote>💡 מהשטח: הניצחון הכי נפוץ בפרודקשן הוא לא לבחור codec חכם יותר. הוא <strong>להדליק</strong> דחיסה ללוגים ולתעבורה בין AZ-ים, <strong>ולכבות</strong> אותה למדיה ולשכבות שדוחסות פעמיים.</blockquote>`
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
    analogy: T(
      "JPEG is like describing a painting over the phone. You first say the big shapes and overall colors (low frequencies), then finer and finer details. The quality setting decides when you hang up: at 90 you describe almost every brushstroke, at 40 the listener gets the composition but the edges get blurry and blocky. And you barely mention exact colors, because the eye cares far more about light and dark than about hue: that is chroma subsampling.",
      "JPEG זה כמו לתאר ציור בטלפון. קודם אתה מתאר את הצורות הגדולות והצבעים הכלליים (תדרים נמוכים), ואז פרטים עדינים יותר ויותר. הגדרת האיכות מחליטה מתי אתה מנתק: ב-90 אתה מתאר כמעט כל משיכת מכחול, ב-40 השומע מקבל את הקומפוזיציה אבל הקצוות נהיים מטושטשים ומרובעים. ואתה כמעט לא מזכיר צבעים מדויקים, כי לעין הרבה יותר אכפת מאור וחושך מאשר מגוון: זה chroma subsampling."
    ),
    sections: [
      {
        h: T("Why images need their own codecs", "למה לתמונות יש codecs משלהן"),
        body: T(
          `<p>A 12-megapixel phone photo is 4000 × 3000 pixels × 3 bytes = <strong>36 MB raw</strong>. gzip barely helps (camera noise looks random). Image codecs exploit two things general codecs can't: neighboring pixels are similar, and the human eye ignores a lot.</p>
<table>
<tr><th>Same 1600×1067 photo (indicative)</th><th>Size</th></tr>
<tr><td>Raw RGB</td><td>~5.1 MB</td></tr>
<tr><td>PNG (lossless)</td><td>~2-3 MB</td></tr>
<tr><td>JPEG quality 80 (mozjpeg)</td><td>~200-250 KB</td></tr>
<tr><td>WebP quality 80</td><td>~150-180 KB</td></tr>
<tr><td>AVIF quality ~60</td><td>~90-120 KB</td></tr>
</table>
<p>The exact numbers swing a lot with content (a sky compresses far better than foliage), so treat these as shapes: <strong>lossy beats lossless by about 10x on photos</strong>, and each newer codec saves roughly another 20-50% at similar visual quality.</p>
<p>Three families, three jobs:</p>
<ul>
<li><strong>Lossy raster</strong> (JPEG, lossy WebP, AVIF, JPEG XL): photos and anything with gradients and noise.</li>
<li><strong>Lossless raster</strong> (PNG, lossless WebP, lossless JPEG XL): screenshots, UI, diagrams, pixel art, anything with sharp edges and text where artifacts show.</li>
<li><strong>Vector</strong> (SVG): logos, icons and illustrations described as shapes. Scales to any size, often a few KB, and compresses well with Brotli/gzip because it is XML text.</li>
</ul>
<blockquote>💡 Real world: the single biggest saving on most sites is not the codec but <strong>pixel dimensions</strong>. A 4000-pixel-wide upload displayed in a 400-pixel card is 100x more pixels than needed. Resize first, then pick the codec.</blockquote>`,
          `<p>תמונה של 12 מגה-פיקסל מטלפון היא 4000 על 3000 פיקסלים כפול 3 bytes, כלומר <strong>36 MB גולמי</strong>. gzip כמעט לא עוזר (הרעש של המצלמה נראה אקראי). codecs של תמונות מנצלים שני דברים ש-codecs כלליים לא יכולים: פיקסלים שכנים דומים זה לזה, והעין האנושית מתעלמת מהרבה דברים.</p>
<table>
<tr><th>אותה תמונה של 1600×1067 (להמחשה)</th><th>גודל</th></tr>
<tr><td>RGB גולמי</td><td>בערך 5.1 MB</td></tr>
<tr><td>PNG (ללא איבוד)</td><td>בערך 2-3 MB</td></tr>
<tr><td>JPEG באיכות 80 (mozjpeg)</td><td>בערך 200-250 KB</td></tr>
<tr><td>WebP באיכות 80</td><td>בערך 150-180 KB</td></tr>
<tr><td>AVIF באיכות של כ-60</td><td>בערך 90-120 KB</td></tr>
</table>
<p>המספרים המדויקים זזים הרבה לפי התוכן (שמיים נדחסים הרבה יותר טוב מעלווה), אז תתייחס אליהם כצורה: <strong>בתמונות צילום lossy מנצח את lossless בערך פי 10</strong>, וכל codec חדש יותר חוסך עוד בערך 20-50% באיכות ויזואלית דומה.</p>
<p>שלוש משפחות, שלושה תפקידים:</p>
<ul>
<li><strong>Raster עם איבוד</strong> (JPEG, WebP lossy, AVIF, JPEG XL): תמונות צילום וכל דבר עם מעברי צבע ורעש.</li>
<li><strong>Raster ללא איבוד</strong> (PNG, WebP lossless, JPEG XL lossless): צילומי מסך, UI, דיאגרמות, pixel art, וכל דבר עם קצוות חדים וטקסט שבו artifacts בולטים.</li>
<li><strong>וקטור</strong> (SVG): לוגואים, אייקונים ואיורים שמתוארים כצורות. מתרחב לכל גודל, בדרך כלל כמה KB, ונדחס טוב עם Brotli או gzip כי הוא טקסט XML.</li>
</ul>
<blockquote>💡 מהשטח: החיסכון הכי גדול ברוב האתרים הוא לא ה-codec אלא <strong>מידות הפיקסלים</strong>. העלאה ברוחב 4000 פיקסלים שמוצגת בכרטיס של 400 פיקסלים מכילה פי 100 פיקסלים ממה שצריך. קודם משנים גודל, ורק אז בוחרים codec.</blockquote>`
        )
      },
      {
        h: T("Inside JPEG: YCbCr, 4:2:0, the 8×8 DCT, and where the loss happens", "מבפנים של JPEG: YCbCr, 4:2:0, ה-DCT של 8×8, ואיפה קורה האיבוד"),
        body: T(
          `<p>JPEG (ITU-T T.81, 1992) is a pipeline. Only two steps lose information; the rest is lossless bookkeeping.</p>
<ol>
<li><strong>Color transform</strong>: RGB → <strong>Y</strong> (brightness/luma) + <strong>Cb, Cr</strong> (blue and red color difference). The eye is far more sensitive to Y.</li>
<li><strong>Chroma subsampling (lossy)</strong>: <strong>4:2:0</strong> keeps one Cb and one Cr sample per 2×2 block of pixels. For 12 MP that's 12M Y + 3M Cb + 3M Cr = 18M samples instead of 36M: <strong>half the data gone before any math</strong>, mostly invisible on photos. It shows as color bleeding around thin red text, which is why screenshots look bad as JPEG. <code>4:4:4</code> keeps full color.</li>
<li><strong>8×8 DCT</strong>: each 8×8 block of samples becomes 64 frequency coefficients: one "DC" (the block's average) and 63 "AC" (from coarse to fine patterns). This step is reversible; it only reorganizes the data so the energy concentrates in a few low-frequency numbers.</li>
<li><strong>Quantization (lossy, the main loss)</strong>: each coefficient is divided by an entry of a quantization table and rounded. High-frequency entries are large, so most fine-detail coefficients become <strong>0</strong>. The "quality 1-100" setting in libjpeg-style encoders just scales this table.</li>
<li><strong>Entropy coding (lossless)</strong>: coefficients are read in zigzag order (low to high frequency), runs of zeros are run-length coded, and the result is Huffman coded: the same ideas as in <code>compression-fundamentals</code>.</li>
</ol>
<pre>quantized 8x8 block at quality ~75, zigzag order:
  -26  -3   0  -3  -2  -6   2  -4   1  -3   1   1   5   1   2  -1   1  -1   2   0   0 ... 0 0 0 0
  -&gt; "(-26) (-3) (0,-3) ... EOB"   ~ 64 coefficients stored in a dozen bytes</pre>
<p>Artifacts follow directly: <strong>blocking</strong> (8×8 squares at low quality, each block rounded on its own) and <strong>ringing</strong> (halos near sharp edges, because sharp edges need exactly the high frequencies that were thrown away).</p>
<p><strong>Progressive JPEG</strong> stores the coefficients in several scans: first a blurry full image (low frequencies), then refinements. Same pixels at the end, better perceived speed, and usually slightly smaller for images over ~10 KB. <strong>mozjpeg</strong> produces progressive output with optimized tables by default and is a drop-in libjpeg replacement.</p>`,
          `<p>JPEG (ITU-T T.81, מ-1992) הוא pipeline. רק שני שלבים בו מאבדים מידע; כל השאר הוא הנהלת חשבונות ללא איבוד.</p>
<ol>
<li><strong>המרת צבע</strong>: מ-RGB ל-<strong>Y</strong> (בהירות, luma) ועוד <strong>Cb ו-Cr</strong> (הפרשי הצבע הכחול והאדום). העין רגישה הרבה יותר ל-Y.</li>
<li><strong>Chroma subsampling (עם איבוד)</strong>: ב-<strong>4:2:0</strong> נשארת דגימה אחת של Cb ואחת של Cr לכל בלוק של 2×2 פיקסלים. בתמונה של 12 מגה-פיקסל זה 12 מיליון דגימות Y ועוד 3 מיליון Cb ו-3 מיליון Cr, כלומר 18 מיליון דגימות במקום 36: <strong>חצי מה-data נעלם עוד לפני כל חישוב</strong>, וכמעט בלי שרואים את זה בתמונות צילום. זה כן בולט כמריחת צבע סביב טקסט אדום דק, ולכן צילומי מסך נראים רע כ-JPEG. ב-<code>4:4:4</code> הצבע נשמר במלואו.</li>
<li><strong>DCT של 8×8</strong>: כל בלוק של 8×8 דגימות הופך ל-64 מקדמי תדר: מקדם "DC" אחד (הממוצע של הבלוק) ו-63 מקדמי "AC" (מדפוסים גסים ועד עדינים). השלב הזה הפיך; הוא רק מסדר מחדש את ה-data כך שהאנרגיה מתרכזת בכמה מספרים של תדר נמוך.</li>
<li><strong>Quantization (עם איבוד, האיבוד העיקרי)</strong>: כל מקדם מחולק בערך מטבלת quantization ומעוגל. הערכים של התדרים הגבוהים גדולים, ולכן רוב המקדמים של הפרטים העדינים הופכים ל-<strong>0</strong>. הגדרת "איכות 1-100" ב-encoders בסגנון libjpeg פשוט מגדילה או מקטינה את הטבלה הזו.</li>
<li><strong>Entropy coding (ללא איבוד)</strong>: קוראים את המקדמים בסדר zigzag (מתדר נמוך לגבוה), רצפים של אפסים מקודדים ב-run-length, והתוצאה מקודדת ב-Huffman: אותם רעיונות כמו ב-<code>compression-fundamentals</code>.</li>
</ol>
<pre>quantized 8x8 block at quality ~75, zigzag order:
  -26  -3   0  -3  -2  -6   2  -4   1  -3   1   1   5   1   2  -1   1  -1   2   0   0 ... 0 0 0 0
  -&gt; "(-26) (-3) (0,-3) ... EOB"   ~ 64 coefficients stored in a dozen bytes</pre>
<p>ה-artifacts נובעים ישירות מזה: <strong>blocking</strong> (ריבועים של 8×8 באיכות נמוכה, כי כל בלוק מעוגל לבד) ו-<strong>ringing</strong> (הילות ליד קצוות חדים, כי קצוות חדים צריכים בדיוק את התדרים הגבוהים שנזרקו).</p>
<p><strong>JPEG פרוגרסיבי</strong> שומר את המקדמים בכמה סריקות: קודם תמונה מלאה ומטושטשת (תדרים נמוכים), ואחר כך שיפורים. בסוף מקבלים את אותם פיקסלים, התחושה מהירה יותר, ובדרך כלל הקובץ קצת קטן יותר בתמונות מעל 10 KB בערך. <strong>mozjpeg</strong> מייצר פלט פרוגרסיבי עם טבלאות אופטימליות כברירת מחדל, ואפשר להחליף בו את libjpeg בלי לשנות קוד.</p>`
        )
      },
      {
        h: T("PNG, WebP, AVIF, JPEG XL and SVG: what each is for", "PNG, WebP, AVIF, JPEG XL ו-SVG: למה כל אחד מתאים"),
        body: T(
          `<p><strong>PNG</strong> is lossless: each row is passed through a <strong>filter</strong> (None, Sub, Up, Average or Paeth: predict each byte from its left/upper neighbors and store only the difference), then the result goes through DEFLATE. Flat UI colors turn into long runs of zeros and compress very well; photo noise doesn't. Tools: <code>oxipng</code>/<code>optipng</code> (smaller lossless), <code>pngquant</code> (lossy reduction to a 256-color palette, often 60-80% smaller for UI graphics).</p>
<table>
<tr><th>Format</th><th>Built on</th><th>Strengths</th><th>Browser support (late 2026)</th></tr>
<tr><td>JPEG</td><td>8×8 DCT + Huffman</td><td>Universal, fast, progressive</td><td>Everywhere</td></tr>
<tr><td>PNG</td><td>Filters + DEFLATE</td><td>Lossless, alpha, exact pixels</td><td>Everywhere</td></tr>
<tr><td>WebP</td><td>VP8 intra frame (lossy) / VP8L (lossless)</td><td>~25-35% smaller than JPEG; alpha; animation; lossless mode beats PNG</td><td>All current browsers</td></tr>
<tr><td>AVIF</td><td>AV1 intra frame in a HEIF container</td><td>Often ~50% smaller than JPEG; 10/12-bit, HDR, wide gamut, alpha; slow to encode</td><td>All current browsers (Safari since 16)</td></tr>
<tr><td>JPEG XL</td><td>ISO/IEC 18181: VarDCT / modular</td><td>Lossless re-packing of existing JPEGs (~20% smaller, byte-exact reversible); excellent progressive; fast encode</td><td>Safari 17+ (partial); caniuse lists Chrome 155+ and Firefox 158+ with it on by default; check caniuse and keep a fallback</td></tr>
<tr><td>SVG</td><td>XML vector shapes</td><td>Resolution-independent, tiny for icons/logos</td><td>Everywhere</td></tr>
</table>
<p>Practical choices: photos → AVIF with WebP/JPEG fallback; UI and screenshots → lossless WebP or PNG (or AVIF/WebP lossy at high quality if the size matters); logos and icons → SVG; huge JPEG archives you must keep bit-exact → JPEG XL lossless transcoding.</p>
<blockquote>⚠️ Production tip: SVG is code. It can contain <code>&lt;script&gt;</code> and event handlers. Never serve user-uploaded SVG from your main origin without sanitizing it; serve it from a separate domain or with <code>Content-Security-Policy</code>, or convert it to PNG.</blockquote>
<p>For video (where these same ideas run with motion prediction between frames), see <code>media-video-basics</code>: AVIF is literally one AV1 key frame.</p>`,
          `<p><strong>PNG</strong> הוא ללא איבוד: כל שורה עוברת <strong>filter</strong> (None, Sub, Up, Average או Paeth: מנבאים כל byte מהשכנים שמשמאל ומלמעלה ושומרים רק את ההפרש), ואחר כך התוצאה עוברת DEFLATE. צבעים אחידים של UI הופכים לרצפים ארוכים של אפסים ונדחסים מצוין; רעש של תמונת צילום לא. כלים: <code>oxipng</code> ו-<code>optipng</code> (קטן יותר, ללא איבוד), ו-<code>pngquant</code> (הקטנה עם איבוד לפלטה של 256 צבעים, הרבה פעמים קטן ב-60-80% לגרפיקת UI).</p>
<table>
<tr><th>פורמט</th><th>מבוסס על</th><th>חוזקות</th><th>תמיכה בדפדפנים (סוף 2026)</th></tr>
<tr><td>JPEG</td><td>DCT של 8×8 ו-Huffman</td><td>אוניברסלי, מהיר, פרוגרסיבי</td><td>בכל מקום</td></tr>
<tr><td>PNG</td><td>filters ו-DEFLATE</td><td>ללא איבוד, שקיפות, פיקסלים מדויקים</td><td>בכל מקום</td></tr>
<tr><td>WebP</td><td>frame פנימי של VP8 (lossy) או VP8L (lossless)</td><td>קטן ב-25-35% בערך מ-JPEG; שקיפות; אנימציה; מצב ה-lossless מנצח את PNG</td><td>כל הדפדפנים העדכניים</td></tr>
<tr><td>AVIF</td><td>frame פנימי של AV1 בתוך container של HEIF</td><td>הרבה פעמים קטן בערך בחצי מ-JPEG; 10 או 12 ביט, HDR, gamut רחב, שקיפות; איטי בקידוד</td><td>כל הדפדפנים העדכניים; ב-Safari מגרסה 16</td></tr>
<tr><td>JPEG XL</td><td>התקן ISO/IEC 18181, עם VarDCT או modular</td><td>אריזה מחדש ללא איבוד של קבצי JPEG קיימים (קטן ב-20% בערך, הפיך עד רמת ה-byte); פרוגרסיבי מצוין; קידוד מהיר</td><td>Safari מגרסה 17 (חלקי); לפי caniuse, ב-Chrome מגרסה 155 וב-Firefox מגרסה 158 זה מופעל כברירת מחדל; תבדוק ב-caniuse ותשאיר fallback</td></tr>
<tr><td>SVG</td><td>צורות וקטוריות ב-XML</td><td>לא תלוי ברזולוציה, זעיר לאייקונים ולוגואים</td><td>בכל מקום</td></tr>
</table>
<p>בחירות מעשיות: תמונות צילום ← AVIF עם fallback ל-WebP ול-JPEG; UI וצילומי מסך ← WebP lossless או PNG (או AVIF או WebP lossy באיכות גבוהה אם הגודל חשוב); לוגואים ואייקונים ← SVG; ארכיוני JPEG ענקיים שחייבים לשמור בדיוק ← המרה ללא איבוד ל-JPEG XL.</p>
<blockquote>⚠️ טיפ לפרודקשן: SVG זה קוד. הוא יכול להכיל <code>&lt;script&gt;</code> ו-event handlers. אל תגיש SVG שמשתמשים העלו מה-origin הראשי שלך בלי לנקות אותו; תגיש אותו מ-domain נפרד או עם <code>Content-Security-Policy</code>, או תמיר אותו ל-PNG.</blockquote>
<p>לווידאו (שבו אותם רעיונות רצים יחד עם ניבוי תנועה בין frames), ראה <code>media-video-basics</code>: קובץ AVIF הוא ממש key frame אחד של AV1.</p>`
        )
      },
      {
        h: T("Encoding in practice: tools, quality numbers, metadata", "קידוד בפועל: כלים, מספרי איכות ו-metadata"),
        body: T(
          `<p>Quality numbers are <strong>not comparable across encoders</strong>: JPEG q80, WebP q80 and AVIF q60 are roughly similar visually, but each scale is its own. Typical starting points:</p>
<pre># JPEG via ImageMagick 7: fix rotation, strip metadata, resize only if larger, progressive
magick in.jpg -auto-orient -strip -resize '1600x&gt;' -quality 80 -sampling-factor 4:2:0 -interlace JPEG out.jpg

cwebp -q 80 -m 6 in.jpg -o out.webp            # lossy WebP; -lossless for UI/screenshots
avifenc -q 60 -s 6 in.jpg out.avif             # libavif: -q 0..100, -s speed 0 (slow) .. 10 (fast)
cjxl in.jpg out.jxl                            # JPEG input: lossless transcode by default (~20% smaller)
djxl out.jxl back.jpg                          # ...and back to the exact original bytes
cjxl in.png out.jxl -d 1.0                     # distance 1.0 ~ visually lossless

vips thumbnail in.jpg out.webp[Q=80] 1600      # libvips: fast, low memory, good for batch jobs</pre>
<pre>// Node.js with sharp (libvips): rotate() applies EXIF orientation; metadata is dropped by default
await sharp("in.jpg").rotate().resize({ width: 1600, withoutEnlargement: true })
  .avif({ quality: 50, effort: 4 }).toFile("out.avif");</pre>
<p><strong>Metadata</strong>: a phone photo carries EXIF with camera model, timestamps and often <strong>GPS coordinates</strong> of where it was taken. Publishing that is a privacy leak (people's home addresses). Strip it on upload. But be careful what you drop:</p>
<ul>
<li><strong>Orientation</strong>: apply it to the pixels first (<code>-auto-orient</code>, <code>.rotate()</code>), or images show sideways after stripping.</li>
<li><strong>ICC color profile</strong>: wide-gamut (Display P3) photos look dull if the profile is removed without converting to sRGB.</li>
</ul>
<pre>exiftool -a -G1 photo.jpg | grep -i gps        # what's in there?
exiftool -gps:all= -overwrite_original photo.jpg</pre>
<p><strong>Encode cost matters at scale</strong>: AVIF at slow speeds can take seconds per large image and lots of RAM. Encode once at upload (or lazily, then cache), never per request, and give the image worker its own CPU budget.</p>`,
          `<p>מספרי איכות <strong>לא ניתנים להשוואה בין encoders</strong>: איכות 80 ב-JPEG, איכות 80 ב-WebP ואיכות 60 ב-AVIF נראות בערך דומה, אבל לכל אחד סקאלה משלו. נקודות התחלה מקובלות:</p>
<pre># JPEG via ImageMagick 7: fix rotation, strip metadata, resize only if larger, progressive
magick in.jpg -auto-orient -strip -resize '1600x&gt;' -quality 80 -sampling-factor 4:2:0 -interlace JPEG out.jpg

cwebp -q 80 -m 6 in.jpg -o out.webp            # lossy WebP; -lossless for UI/screenshots
avifenc -q 60 -s 6 in.jpg out.avif             # libavif: -q 0..100, -s speed 0 (slow) .. 10 (fast)
cjxl in.jpg out.jxl                            # JPEG input: lossless transcode by default (~20% smaller)
djxl out.jxl back.jpg                          # ...and back to the exact original bytes
cjxl in.png out.jxl -d 1.0                     # distance 1.0 ~ visually lossless

vips thumbnail in.jpg out.webp[Q=80] 1600      # libvips: fast, low memory, good for batch jobs</pre>
<pre>// Node.js with sharp (libvips): rotate() applies EXIF orientation; metadata is dropped by default
await sharp("in.jpg").rotate().resize({ width: 1600, withoutEnlargement: true })
  .avif({ quality: 50, effort: 4 }).toFile("out.avif");</pre>
<p><strong>Metadata</strong>: תמונה מטלפון נושאת EXIF עם דגם המצלמה, חותמות זמן והרבה פעמים <strong>קואורדינטות GPS</strong> של המקום שבו צולמה. לפרסם את זה זו דליפת פרטיות (כתובות מגורים של אנשים). תמחק את זה בזמן ההעלאה. אבל תיזהר במה אתה מוחק:</p>
<ul>
<li><strong>Orientation</strong>: קודם תחיל אותו על הפיקסלים (<code>-auto-orient</code>, <code>.rotate()</code>), אחרת התמונות יוצגו על הצד אחרי המחיקה.</li>
<li><strong>פרופיל צבע ICC</strong>: תמונות עם gamut רחב (Display P3) נראות דהויות אם מוחקים את הפרופיל בלי להמיר ל-sRGB.</li>
</ul>
<pre>exiftool -a -G1 photo.jpg | grep -i gps        # what's in there?
exiftool -gps:all= -overwrite_original photo.jpg</pre>
<p><strong>עלות הקידוד חשובה בסקייל</strong>: AVIF במהירויות איטיות יכול לקחת שניות לתמונה גדולה והרבה RAM. מקודדים פעם אחת בזמן ההעלאה (או בעצלות ואז שומרים ב-cache), אף פעם לא בכל בקשה, ונותנים ל-worker של התמונות תקציב CPU משלו.</p>`
        )
      },
      {
        h: T("Serving: <picture>, srcset/sizes, image CDNs and Vary: Accept", "הגשה: picture, srcset ו-sizes, image CDNs ו-Vary: Accept"),
        body: T(
          `<p>The browser picks the first <code>&lt;source&gt;</code> whose <code>type</code> it supports, and from <code>srcset</code> the smallest width that covers the slot described by <code>sizes</code> × device pixel ratio:</p>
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
<p><code>width</code>/<code>height</code> reserve space (no layout shift); <code>fetchpriority="high"</code> on the hero image helps Largest Contentful Paint; below-the-fold images get <code>loading="lazy"</code> (never the hero). See <code>web-perf-static-sites</code> for the Core Web Vitals side.</p>
<p><strong>Image CDNs</strong> do the variants for you from one original: resize, choose the format from the request's <code>Accept</code> header (<code>image/avif,image/webp,*/*</code>), cache each variant at the edge.</p>
<pre>Cloudflare Images:  /cdn-cgi/image/width=800,quality=75,format=auto/uploads/hero.jpg
imgix:              https://acme.imgix.net/hero.jpg?w=800&amp;auto=format,compress
AWS:                CloudFront + Lambda (the "Dynamic Image Transformation for Amazon CloudFront" solution)</pre>
<p>Because the same URL now returns different bytes, caches must key on the format: <code>Vary: Accept</code>. But raw <code>Accept</code> strings differ per browser version, which fragments the cache. Normalize it at the edge into a few buckets (<code>avif</code> / <code>webp</code> / <code>jpeg</code>), for example in a CloudFront Function, and put only that bucket in the cache key (see <code>net-http-caching</code>).</p>
<p><strong>Pick quality by measurement, not by eye</strong>: perceptual metrics compare the encoded image to the original the way a viewer would. <strong>SSIM</strong> (structural similarity, 1.0 = identical), <strong>Butteraugli</strong> (from the JPEG XL team, lower is better, ~1.0 ≈ barely noticeable) and <strong>SSIMULACRA 2</strong> (0-100; around 70 is "high quality", 90 "visually lossless" per its authors). Pipelines binary-search the encoder quality per image until the score hits a target: busy photos get a lower quality number, flat graphics a higher one, and the whole catalog gets smaller at the same perceived quality.</p>`,
          `<p>הדפדפן בוחר את ה-<code>&lt;source&gt;</code> הראשון שה-<code>type</code> שלו נתמך, ומתוך <code>srcset</code> את הרוחב הקטן ביותר שמכסה את המקום שמתואר ב-<code>sizes</code> כפול יחס הפיקסלים של המכשיר:</p>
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
<p>התכונות <code>width</code> ו-<code>height</code> שומרות מקום (בלי קפיצות layout); <code>fetchpriority="high"</code> על תמונת ה-hero עוזר ל-Largest Contentful Paint; תמונות שמתחת לקפל מקבלות <code>loading="lazy"</code> (אף פעם לא ה-hero). לצד של Core Web Vitals, ראה <code>web-perf-static-sites</code>.</p>
<p><strong>Image CDNs</strong> מייצרים בשבילך את הגרסאות מתוך מקור אחד: משנים גודל, בוחרים פורמט לפי ה-header של <code>Accept</code> בבקשה (<code>image/avif,image/webp,*/*</code>), ושומרים כל גרסה ב-cache ב-edge.</p>
<pre>Cloudflare Images:  /cdn-cgi/image/width=800,quality=75,format=auto/uploads/hero.jpg
imgix:              https://acme.imgix.net/hero.jpg?w=800&amp;auto=format,compress
AWS:                CloudFront + Lambda (the "Dynamic Image Transformation for Amazon CloudFront" solution)</pre>
<p>כיוון שאותו URL מחזיר עכשיו bytes שונים, ה-caches חייבים להפריד לפי פורמט: <code>Vary: Accept</code>. אבל מחרוזות ה-<code>Accept</code> הגולמיות שונות בין גרסאות דפדפן, וזה מפצל את ה-cache. תנרמל אותן ב-edge לכמה קבוצות (<code>avif</code>, <code>webp</code>, <code>jpeg</code>), למשל ב-CloudFront Function, ותשים רק את הקבוצה ב-cache key (ראה <code>net-http-caching</code>).</p>
<p><strong>בוחרים איכות לפי מדידה, לא לפי העין</strong>: מדדים תפיסתיים משווים את התמונה המקודדת למקור כמו שצופה היה משווה. <strong>SSIM</strong> (דמיון מבני, 1.0 זה זהה), <strong>Butteraugli</strong> (של צוות JPEG XL, נמוך יותר זה טוב יותר, ובערך 1.0 זה בקושי מורגש) ו-<strong>SSIMULACRA 2</strong> (סקאלה של 0-100; לפי המחברים, בערך 70 זה "איכות גבוהה" ו-90 זה "ללא איבוד נראה לעין"). pipelines עושים חיפוש בינארי על האיכות של ה-encoder לכל תמונה עד שהציון מגיע ליעד: תמונות עמוסות מקבלות מספר איכות נמוך יותר, גרפיקה שטוחה מקבלת גבוה יותר, וכל הקטלוג קטן יותר באותה איכות נתפסת.</p>`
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
