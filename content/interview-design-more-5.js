window.INFRA = window.INFRA || { lessons: [], glossary: [], scenarios: [] };
window.INFRA.designs = window.INFRA.designs || [];

/* ------------------------------------------------------------------ */
window.INFRA.designs.push({
  id: "sd-stock-exchange", icon: "📈", level: 3,
  title: { en: "Design a Stock Exchange (Order Matching Engine)", he: "תכנון בורסה (מנוע התאמת פקודות)" },
  prompt: {
    en: "Design the core of an electronic stock exchange: brokers send buy/sell orders over the network, we match them into trades, and we publish market data to everyone. Matching must be fair, deterministic and fast.",
    he: "תתכנן את הליבה של בורסה אלקטרונית: ברוקרים שולחים פקודות קנייה ומכירה ברשת, אנחנו מתאימים אותן לעסקאות ומפרסמים market data לכולם. ההתאמה חייבת להיות הוגנת, דטרמיניסטית ומהירה."
  },
  clarify: [
    { en: "How many symbols and what order rate at peak? (assume 5,000 symbols, ~1M order messages/s at the open, a hot symbol at ~100k msgs/s)", he: "כמה symbols ומה קצב הפקודות ב-peak? (נניח 5,000 symbols, כ-1M הודעות פקודה לשנייה בפתיחת המסחר, ו-symbol חם בכ-100k הודעות לשנייה)" },
    { en: "Which order types: limit and market only, or also IOC/FOK, stop and iceberg? Is there an opening/closing auction?", he: "אילו סוגי פקודות: רק limit ו-market, או גם IOC/FOK, stop ו-iceberg? יש מכרז פתיחה וסגירה?" },
    { en: "What is the latency target? (assume order-in to ack-out p99 under 50 µs inside the data center; brokers are co-located)", he: "מה יעד ה-latency? (נניח מקבלת פקודה ועד ack ב-p99 מתחת ל-50 µs בתוך ה-data center; הברוקרים יושבים ב-co-location)" },
    { en: "Matching priority: strict price-time (FIFO per price level) or pro-rata?", he: "סדר עדיפות בהתאמה: price-time קשיח (FIFO בכל רמת מחיר) או pro-rata?" },
    { en: "Do we own clearing and settlement, or only matching plus pre-trade risk checks?", he: "אנחנו אחראים גם על clearing ו-settlement, או רק על התאמה ועל בדיקות סיכון לפני עסקה?" },
    { en: "Recovery objective: may we lose any acknowledged order on failover? (answer: never; RPO = 0 for acked messages)", he: "יעד התאוששות: מותר לאבד פקודה שקיבלה ack ב-failover? (התשובה: אף פעם; RPO = 0 להודעות שקיבלו ack)" }
  ],
  functional: [
    { en: "Accept new, cancel and replace orders (limit, market, IOC) from authenticated broker sessions and ack every one.", he: "לקבל פקודות חדשות, ביטולים והחלפות (limit, market, IOC) מ-sessions מאומתים של ברוקרים, ולשלוח ack לכל אחת." },
    { en: "Match orders per symbol with price-time priority and emit executions (fills) to both sides.", he: "להתאים פקודות לכל symbol לפי price-time priority ולשלוח executions (fills) לשני הצדדים." },
    { en: "Run pre-trade risk checks: price bands, max order size, per-broker credit limits, kill switch.", he: "להריץ בדיקות סיכון לפני עסקה: טווחי מחיר, גודל פקודה מקסימלי, מסגרות אשראי לכל ברוקר, ו-kill switch." },
    { en: "Publish market data: every book change (incremental) plus periodic snapshots, to thousands of subscribers.", he: "לפרסם market data: כל שינוי בספר (incremental) ועוד snapshots תקופתיים, לאלפי מנויים." },
    { en: "Provide a complete, replayable audit trail of every message for regulators and for recovery.", he: "לשמור audit trail מלא לכל הודעה, שאפשר להריץ מחדש, בשביל הרגולטור ובשביל התאוששות." }
  ],
  nonFunctional: [
    { en: "Latency: order-to-ack p50 ~10 µs, p99 under 50 µs; jitter matters as much as the mean.", he: "Latency: מפקודה ועד ack ב-p50 כ-10 µs, ב-p99 מתחת ל-50 µs; ה-jitter חשוב בדיוק כמו הממוצע." },
    { en: "Determinism and fairness: the same input sequence always produces the same trades; first in, first filled.", he: "דטרמיניזם והוגנות: אותו רצף קלט תמיד מייצר אותן עסקאות; מי שהגיע ראשון מקבל fill ראשון." },
    { en: "Durability: no acknowledged order is ever lost; failover to a hot standby in under a second.", he: "Durability: פקודה שקיבלה ack לעולם לא הולכת לאיבוד; failover ל-hot standby תוך פחות משנייה." },
    { en: "Throughput: ~1M msgs/s aggregate at the open, bursts 3-5x the average for a few seconds.", he: "Throughput: כ-1M הודעות לשנייה בסך הכול בפתיחה, עם bursts של פי 3-5 מהממוצע לכמה שניות." },
    { en: "Availability during trading hours ~99.99%, with planned maintenance only outside the session.", he: "זמינות בשעות המסחר כ-99.99%, ותחזוקה מתוכננת רק מחוץ לשעות המסחר." }
  ],
  estimates: {
    en: `<p><strong>Message rate:</strong> a typical day has ~500M order messages over 6.5 h ≈ 21k/s average, but the open and close are spiky: plan for <strong>1M msgs/s</strong> aggregate. Most messages are cancels and replaces (an order-to-trade ratio of 20:1 to 50:1 is normal), so trades are only ~20-50k/s.</p>
<p><strong>Per-symbol load:</strong> the top symbol can take ~10% of traffic ≈ <strong>100k msgs/s</strong>. A single core doing ~1-2 µs of matching work per message handles ~500k-1M msgs/s, so <strong>one thread per symbol shard is enough</strong>; we spread symbols across ~16-32 matcher cores.</p>
<p><strong>Order book memory:</strong> a busy symbol has ~100k resting orders × ~64 bytes ≈ 6.4 MB; 5,000 symbols average ~5k orders each ≈ 25M orders × 64 B ≈ <strong>1.6 GB</strong>. All of it fits in RAM (and the hot books fit in L2/L3 cache), which is the whole point.</p>
<p><strong>Journal:</strong> ~100 bytes per sequenced message × 500M/day ≈ <strong>50 GB/day</strong>; at 1M msgs/s peak that is 100 MB/s of sequential writes, easy for NVMe, and the same stream goes to the standby over a 10/25 GbE link.</p>
<p><strong>Latency budget (wire to wire, ~20 µs target):</strong> NIC + kernel-bypass receive ~1-2 µs · gateway parse + session checks ~2 µs · risk check ~1-2 µs · sequencer + journal replication ~5-8 µs · matching ~1-2 µs · ack encode + send ~2 µs. One network round trip across the data center is ~5-10 µs and an fsync to NVMe is 10-100 µs, which is why <strong>there is no database and no synchronous disk flush on the hot path</strong>.</p>
<p><strong>Market data:</strong> ~2M book updates/s at peak × ~40 bytes ≈ 80 MB/s, sent <em>once</em> via UDP multicast regardless of subscriber count; unicast TCP to 3,000 subscribers would need 240 GB/s.</p>`,
    he: `<p><strong>קצב הודעות:</strong> ביום רגיל יש כ-500M הודעות פקודה לאורך 6.5 שעות ≈ 21k לשנייה בממוצע, אבל הפתיחה והסגירה קופצניות: מתכננים ל-<strong>1M הודעות לשנייה</strong> בסך הכול. רוב ההודעות הן ביטולים והחלפות (יחס של 20:1 עד 50:1 בין פקודות לעסקאות הוא נורמלי), כך שעסקאות הן רק כ-20-50k לשנייה.</p>
<p><strong>עומס לכל symbol:</strong> ה-symbol הכי חם יכול לקחת כ-10% מהתנועה ≈ <strong>100k הודעות לשנייה</strong>. Core אחד שעושה כ-1-2 µs עבודת התאמה להודעה מטפל בכ-500k עד 1M הודעות לשנייה, אז <strong>thread אחד לכל shard של symbols מספיק</strong>; מפזרים את ה-symbols על כ-16-32 cores של matcher.</p>
<p><strong>זיכרון של ספר הפקודות:</strong> ל-symbol עמוס יש כ-100k פקודות ממתינות × כ-64 בייט ≈ 6.4 MB; ל-5,000 symbols יש בממוצע כ-5k פקודות לכל אחד ≈ 25M פקודות × 64 B ≈ <strong>1.6 GB</strong>. הכול נכנס ל-RAM (והספרים החמים נכנסים ל-L2/L3 cache), וזו כל הנקודה.</p>
<p><strong>Journal:</strong> כ-100 בייט לכל הודעה ממוספרת × 500M ביום ≈ <strong>50 GB ביום</strong>; ב-peak של 1M הודעות לשנייה זה 100 MB/s של כתיבה רציפה, קל ל-NVMe, ואותו stream נשלח ל-standby על קישור של 10/25 GbE.</p>
<p><strong>תקציב latency (מהחוט ועד החוט, יעד של כ-20 µs):</strong> קבלה ב-NIC עם kernel bypass כ-1-2 µs · פענוח ב-gateway ובדיקות session כ-2 µs · בדיקת סיכון כ-1-2 µs · sequencer ושכפול journal כ-5-8 µs · התאמה כ-1-2 µs · קידוד ושליחת ack כ-2 µs. Round trip אחד ברשת בתוך ה-data center הוא כ-5-10 µs ו-fsync ל-NVMe הוא 10-100 µs, ולכן <strong>אין database ואין flush סינכרוני לדיסק בנתיב החם</strong>.</p>
<p><strong>Market data:</strong> כ-2M עדכוני ספר לשנייה ב-peak × כ-40 בייט ≈ 80 MB/s, שנשלחים <em>פעם אחת</em> ב-UDP multicast בלי קשר למספר המנויים; unicast ב-TCP ל-3,000 מנויים היה דורש 240 GB/s.</p>`
  },
  api: `# Order entry: binary protocol over TCP (FIX for slower clients, a fixed-width binary
# protocol like OUCH/BOE for latency-sensitive ones). One session per broker connection.
NewOrder    {cl_ord_id, symbol, side:BUY|SELL, type:LIMIT|MARKET, tif:DAY|IOC|FOK, qty, price}
CancelOrder {cl_ord_id, orig_cl_ord_id}
Replace     {cl_ord_id, orig_cl_ord_id, new_qty, new_price}   # price change loses time priority

# Responses on the same session (every message carries the global seq_no)
Ack       {cl_ord_id, order_id, seq_no, ts_ns}
Reject    {cl_ord_id, reason: PRICE_BAND|CREDIT_LIMIT|UNKNOWN_SYMBOL|HALTED|DUP_CL_ORD_ID}
Execution {order_id, exec_id, fill_qty, fill_price, leaves_qty, liquidity: MAKER|TAKER, seq_no}

# Market data: UDP multicast (one group per symbol range), ITCH-like
AddOrder {seq, symbol, order_id, side, qty, price} | Execute {seq, order_id, qty}
Delete {seq, order_id} | Trade {seq, symbol, qty, price}
# Recovery: TCP snapshot service + gap-fill (retransmit seq range) service`,
  dataModel: `In memory, per symbol (owned by exactly one matcher thread):
  OrderBook {
    bids: price levels sorted DESC  -> array indexed by tick, or red-black tree / skip list
    asks: price levels sorted ASC
    best_bid_idx, best_ask_idx           -- O(1) top of book
  }
  PriceLevel { price, total_qty, head -> Order <-> Order <-> Order (intrusive doubly linked FIFO) }
  Order { order_id, broker_id, side, price, leaves_qty, ts_seq, prev, next }  -- ~64 B, pooled
  orders_by_id: hash map order_id -> Order*   -- O(1) cancel

Durable:
  journal: append-only file of sequenced input messages (seq_no, ts_ns, payload)  -- source of truth
  snapshots: periodic dump of all books + seq_no, so replay starts from the last snapshot
  trades / drop copy / audit: built asynchronously from the journal, off the hot path`,
  diagram: `  Brokers (co-located)
     | TCP binary / FIX sessions
     v
 +------------------+     +------------------+
 | Order gateways   | --> | Pre-trade risk   |   credit limits, price bands, fat-finger, kill switch
 | parse, auth      |     | (in-memory)      |
 +------------------+     +--------+---------+
                                   v
                         +-------------------+   assigns global seq_no, writes journal,
                         |    SEQUENCER      |---> replicates to standby (ack before release)
                         +---------+---------+
                                   | totally ordered stream
               +-------------------+-------------------+
               v                   v                   v
        +-------------+     +-------------+     +-------------+
        | Matcher A-F |     | Matcher G-M |     | Matcher N-Z |   single thread each, pinned core,
        | books in RAM|     |             |     |             |   deterministic, no locks, no I/O
        +------+------+     +------+------+     +------+------+
               | executions / book events (also sequenced)
       +-------+---------+------------------+
       v                 v                  v
  Acks/fills to     Market data        Drop copy, clearing,
  gateways          publisher          surveillance, DB (async)
                    UDP multicast A/B feeds + snapshot + gap-fill

  Hot standby: same journal stream -> identical matchers replaying in lockstep, promoted on failure`,
  deepDives: [
    {
      h: { en: "Order book data structures: price levels with a FIFO each", he: "מבני הנתונים של ספר הפקודות: רמות מחיר, ו-FIFO בכל אחת" },
      body: {
        en: `<p>The book holds two sides. Each side is a set of <strong>price levels</strong>; each level is a <strong>FIFO queue</strong> of resting orders at that price (price-time priority). The operations and their target cost:</p>
<ul>
<li><strong>Add</strong> at a level: append to the tail, O(1). Creating a new level must be cheap too.</li>
<li><strong>Cancel</strong> by order_id (the most common message): hash map <code>order_id → Order*</code>, unlink from an intrusive doubly linked list, O(1). If the level becomes empty, remove it.</li>
<li><strong>Match</strong>: take the best opposite level (cached index), walk from the head, decrement <code>leaves_qty</code>, emit a fill per touched order.</li>
<li><strong>Best bid/ask</strong>: O(1) from cached pointers, updated when a level empties.</li>
</ul>
<p>For prices, the fastest layout is a <strong>flat array indexed by tick</strong> around the current price (e.g. a ±20% band at a $0.01 tick = a few thousand slots): level lookup is one array index, and finding the next non-empty level is a short scan or a bitmap search. A balanced tree or skip list handles sparse or unbounded price ranges at O(log n). Orders come from a <strong>pre-allocated pool</strong>: no <code>malloc</code>, no GC pauses (Java exchanges use off-heap arrays or allocation-free code paths for exactly this reason).</p>
<blockquote>💡 A replace that changes price = cancel + new order, so it loses time priority. A replace that only reduces quantity keeps its place. Get this wrong and market makers will notice within a day.</blockquote>`,
        he: `<p>הספר מחזיק שני צדדים. כל צד הוא אוסף של <strong>רמות מחיר</strong>, וכל רמה היא <strong>תור FIFO</strong> של פקודות ממתינות באותו מחיר (price-time priority). הפעולות והעלות שאנחנו מכוונים אליה:</p>
<ul>
<li><strong>הוספה</strong> לרמה: מוסיפים לזנב, O(1). גם יצירת רמה חדשה צריכה להיות זולה.</li>
<li><strong>ביטול</strong> לפי order_id (ההודעה הכי נפוצה): hash map של <code>order_id → Order*</code>, מנתקים מרשימה מקושרת דו-כיוונית מסוג intrusive, ב-O(1). אם הרמה מתרוקנת, מוחקים אותה.</li>
<li><strong>התאמה</strong>: לוקחים את הרמה הכי טובה בצד השני (אינדקס שמור), הולכים מהראש, מורידים את <code>leaves_qty</code> ומוציאים fill לכל פקודה שנגענו בה.</li>
<li><strong>הקנייה והמכירה הטובות ביותר</strong>: ב-O(1) ממצביעים שמורים, שמתעדכנים כשרמה מתרוקנת.</li>
</ul>
<p>למחירים, המבנה הכי מהיר הוא <strong>מערך שטוח לפי tick</strong> סביב המחיר הנוכחי (למשל טווח של ±20% ב-tick של $0.01 = כמה אלפי תאים): חיפוש רמה הוא גישה אחת למערך, ומציאת הרמה הלא-ריקה הבאה היא סריקה קצרה או חיפוש ב-bitmap. עץ מאוזן או skip list מתאימים לטווחי מחיר דלילים או לא חסומים, ב-O(log n). הפקודות מגיעות מ-<strong>pool שהוקצה מראש</strong>: אין <code>malloc</code> ואין עצירות GC (בורסות שכתובות ב-Java משתמשות במערכים off-heap או בנתיבי קוד בלי הקצאות בדיוק בגלל זה).</p>
<blockquote>💡 החלפה שמשנה מחיר = ביטול + פקודה חדשה, ולכן היא מאבדת את המקום בתור. החלפה שרק מקטינה כמות שומרת על המקום. אם תטעה בזה, ה-market makers ישימו לב תוך יום.</blockquote>`
      }
    },
    {
      h: { en: "Sequencer + single-threaded deterministic matcher", he: "Sequencer ו-matcher דטרמיניסטי עם thread יחיד" },
      body: {
        en: `<p>Fairness means a total order. The <strong>sequencer</strong> stamps every inbound message with a monotonically increasing <code>seq_no</code>, appends it to the journal, and only then releases it to the matcher. The matcher is a <strong>single thread per symbol shard</strong>, pinned to an isolated core (<code>isolcpus</code>, busy polling, no interrupts on that core), processing messages strictly in sequence order.</p>
<ul>
<li><strong>Why single-threaded?</strong> Matching one symbol is inherently sequential: the second order's outcome depends on the first. Locks would add 50-100 ns per acquisition plus cache-line ping-pong between cores, and make the result depend on thread scheduling. One thread with hot caches does a few million operations per second with zero contention.</li>
<li><strong>Deterministic</strong>: the matcher's output depends only on its input sequence. No wall-clock reads (timestamps come from the sequencer), no random numbers, no hash-map iteration order leaking into results. That is what makes replay and the hot standby possible.</li>
<li><strong>Communication</strong> between gateway, sequencer and matcher uses lock-free single-producer/single-consumer ring buffers in shared memory (the LMAX Disruptor pattern), not queues with mutexes.</li>
<li><strong>Scaling</strong> = shard by symbol. Cross-symbol logic (index products, a broker's credit across all symbols) lives in the risk layer before the sequencer, not in the matcher.</li>
</ul>`,
        he: `<p>הוגנות פירושה סדר מלא. ה-<strong>sequencer</strong> מטביע על כל הודעה נכנסת <code>seq_no</code> שעולה באופן מונוטוני, מוסיף אותה ל-journal, ורק אז משחרר אותה ל-matcher. ה-matcher הוא <strong>thread יחיד לכל shard של symbols</strong>, מוצמד ל-core מבודד (<code>isolcpus</code>, busy polling, בלי interrupts על ה-core הזה), ומעבד הודעות בדיוק לפי סדר המספור.</p>
<ul>
<li><strong>למה thread יחיד?</strong> התאמה של symbol אחד היא סדרתית מטבעה: התוצאה של הפקודה השנייה תלויה בראשונה. Locks היו מוסיפים 50-100 ns לכל נעילה, ועוד ping-pong של cache lines בין cores, והתוצאה הייתה תלויה ב-scheduling של ה-threads. Thread אחד עם cache חם עושה כמה מיליוני פעולות בשנייה בלי שום contention.</li>
<li><strong>דטרמיניסטי</strong>: הפלט של ה-matcher תלוי רק ברצף הקלט שלו. אין קריאות לשעון (ה-timestamps מגיעים מה-sequencer), אין מספרים אקראיים, וסדר האיטרציה של hash map לא משפיע על התוצאה. זה מה שמאפשר replay ו-hot standby.</li>
<li><strong>תקשורת</strong> בין ה-gateway, ה-sequencer וה-matcher עוברת ב-ring buffers בלי נעילות ב-shared memory, עם כותב אחד וקורא אחד (דפוס ה-LMAX Disruptor), לא בתורים עם mutex.</li>
<li><strong>Scaling</strong> = sharding לפי symbol. לוגיקה שחוצה symbols (מוצרי מדד, מסגרת אשראי של ברוקר על כל ה-symbols) יושבת בשכבת הסיכון לפני ה-sequencer, לא ב-matcher.</li>
</ul>`
      }
    },
    {
      h: { en: "Event-sourced journal, replay and the hot standby", he: "Journal בשיטת event sourcing, replay ו-hot standby" },
      body: {
        en: `<p>The state of the exchange is a pure function of the journal: <code>books = replay(snapshot, journal[snapshot.seq+1 ..])</code>. So durability reduces to "is the journal entry safe?", and we never write the book to a database on the hot path.</p>
<ul>
<li><strong>Durable without fsync per message</strong>: the sequencer sends each journal record to the standby (and often a third replica) and waits for their in-memory acknowledgment before releasing the message (~5 µs over a direct link or RDMA). Two machines in different racks with UPS losing power within the same microseconds is the accepted risk; disk writes happen asynchronously in batches.</li>
<li><strong>Hot standby</strong> runs the identical deterministic matcher code on the same sequenced stream, so its books are byte-for-byte equal to the primary's. Failover = the standby stops waiting for the primary and starts emitting output from the next seq_no. Detection is a heartbeat with a ~100-500 ms timeout plus an external arbiter to avoid split brain (two primaries both matching is the worst possible failure).</li>
<li><strong>Snapshots</strong> every N minutes (taken on the standby, so the primary never pauses) bound replay time: replaying 10M messages at 5M/s takes 2 s.</li>
<li><strong>Bonus</strong>: a bug can be reproduced exactly by replaying the day's journal into a debug build, and a new matcher version can be validated by replaying production journals and diffing the output.</li>
</ul>`,
        he: `<p>ה-state של הבורסה הוא פונקציה טהורה של ה-journal: <code>books = replay(snapshot, journal[snapshot.seq+1 ..])</code>. לכן durability מצטמצם לשאלה "האם הרשומה ב-journal בטוחה?", ואנחנו אף פעם לא כותבים את הספר ל-database בנתיב החם.</p>
<ul>
<li><strong>Durable בלי fsync לכל הודעה</strong>: ה-sequencer שולח כל רשומת journal ל-standby (ולפעמים גם ל-replica שלישית) ומחכה לאישור שלהם מהזיכרון לפני שהוא משחרר את ההודעה (כ-5 µs על קישור ישיר או RDMA). הסיכון המקובל הוא ששתי מכונות ב-racks שונים עם UPS יאבדו חשמל באותן מיקרו-שניות; הכתיבה לדיסק קורית באופן אסינכרוני ב-batches.</li>
<li><strong>Hot standby</strong> מריץ את אותו קוד matcher דטרמיניסטי על אותו stream ממוספר, כך שהספרים שלו זהים בייט-בייט לספרים של ה-primary. Failover = ה-standby מפסיק לחכות ל-primary ומתחיל להוציא פלט מה-seq_no הבא. הזיהוי הוא heartbeat עם timeout של כ-100-500 ms, ועוד arbiter חיצוני כדי למנוע split brain (שני primaries שמתאימים במקביל זו התקלה הכי גרועה שיש).</li>
<li><strong>Snapshots</strong> כל N דקות (נלקחים על ה-standby, כדי שה-primary אף פעם לא ייעצר) מגבילים את זמן ה-replay: הרצה מחדש של 10M הודעות בקצב של 5M לשנייה לוקחת 2 שניות.</li>
<li><strong>בונוס</strong>: אפשר לשחזר באג בדיוק על ידי replay של ה-journal של היום לתוך build של debug, ואפשר לאמת גרסה חדשה של ה-matcher על ידי replay של journals מ-production והשוואת הפלט.</li>
</ul>`
      }
    },
    {
      h: { en: "Market data fan-out: multicast, snapshots and gap fill", he: "הפצת market data: multicast, snapshots ו-gap fill" },
      body: {
        en: `<p>Thousands of subscribers must see every book change at the same moment (fairness again) and as fast as possible. TCP per subscriber would mean thousands of send buffers and the slowest client back-pressuring the publisher. Instead:</p>
<ul>
<li><strong>UDP multicast</strong>: the publisher sends each packet once; switches replicate it. Packets carry <code>seq</code> numbers so receivers detect gaps.</li>
<li><strong>A/B feeds</strong>: the same stream on two multicast groups over two independent networks. Receivers arbitrate: take whichever copy of seq N arrives first. A single dropped packet almost never costs a retransmit.</li>
<li><strong>Gap fill</strong>: if both copies are lost, the receiver asks a TCP retransmission service for the missing seq range (rate limited, because a storm of gap requests during a burst can melt it).</li>
<li><strong>Snapshots</strong>: a late joiner or a client that fell far behind loads a full book snapshot stamped with seq S from a snapshot channel, then applies incremental messages after S from the live feed it buffered meanwhile.</li>
<li><strong>Fair release</strong>: some venues equalize cable lengths in the co-location hall so no subscriber gets the packet nanoseconds earlier.</li>
</ul>
<p>Retail and web clients do not get multicast: a separate tier consumes the feed and serves conflated (e.g. every 100 ms) updates over WebSocket through a CDN-like distribution layer.</p>`,
        he: `<p>אלפי מנויים חייבים לראות כל שינוי בספר באותו רגע (שוב הוגנות) ובמהירות המקסימלית. TCP לכל מנוי היה אומר אלפי send buffers, ושהלקוח האיטי ביותר עושה back-pressure ל-publisher. במקום זה:</p>
<ul>
<li><strong>UDP multicast</strong>: ה-publisher שולח כל packet פעם אחת, וה-switches משכפלים אותו. ב-packets יש מספרי <code>seq</code> כדי שהמקבלים יזהו חורים.</li>
<li><strong>A/B feeds</strong>: אותו stream על שתי קבוצות multicast בשתי רשתות בלתי תלויות. המקבלים עושים arbitration: לוקחים את העותק של seq N שהגיע ראשון. Packet בודד שנפל כמעט אף פעם לא עולה ב-retransmit.</li>
<li><strong>Gap fill</strong>: אם שני העותקים אבדו, המקבל מבקש משירות retransmission ב-TCP את טווח ה-seq החסר (עם rate limit, כי סערה של בקשות gap בזמן burst יכולה להפיל אותו).</li>
<li><strong>Snapshots</strong>: לקוח שמצטרף באיחור או שפיגר הרבה טוען snapshot מלא של הספר עם seq S מערוץ snapshots, ואז מחיל את ההודעות שאחרי S מה-feed החי ששמר בינתיים ב-buffer.</li>
<li><strong>שחרור הוגן</strong>: יש בורסות שמשוות את אורך הכבלים באולם ה-co-location כדי שאף מנוי לא יקבל את ה-packet ננו-שניות לפני האחרים.</li>
</ul>
<p>לקוחות retail ו-web לא מקבלים multicast: שכבה נפרדת צורכת את ה-feed ומגישה עדכונים מאוחדים (conflated, למשל כל 100 ms) ב-WebSocket דרך שכבת הפצה בסגנון CDN.</p>`
      }
    },
    {
      h: { en: "Pre-trade risk and the 'no database on the hot path' rule", he: "סיכון לפני עסקה, והכלל שאין database בנתיב החם" },
      body: {
        en: `<p>Risk checks must run on every order before it reaches the book, inside a ~1-2 µs budget. Everything they need is in memory: per-broker credit used and limit, per-symbol price bands (e.g. reject a limit price more than 10% from the reference), max order quantity and notional, and a <strong>kill switch</strong> per broker session.</p>
<ul>
<li>Credit is reserved when an order is accepted, released on cancel and adjusted on fill, so the risk engine must see executions too (it consumes the matcher's output stream).</li>
<li>Limits are changed by an admin path that sends a sequenced control message, so changes take effect at a precise, replayable point in the stream.</li>
<li><strong>Market-wide protections</strong>: per-symbol volatility halts (limit up/limit down) are matcher state transitions triggered by sequenced messages, so primary and standby halt at the same seq_no.</li>
</ul>
<p>Databases still exist, but downstream: a consumer reads the journal or output stream and writes trades, orders and audit records into Postgres or a columnar store for reporting, clearing and surveillance. If that consumer lags by a minute, trading is unaffected.</p>`,
        he: `<p>בדיקות הסיכון חייבות לרוץ על כל פקודה לפני שהיא מגיעה לספר, בתקציב של כ-1-2 µs. כל מה שהן צריכות נמצא בזיכרון: האשראי שנוצל והמסגרת של כל ברוקר, טווחי מחיר לכל symbol (למשל לדחות מחיר limit שרחוק יותר מ-10% ממחיר הייחוס), כמות ו-notional מקסימליים לפקודה, ו-<strong>kill switch</strong> לכל session של ברוקר.</p>
<ul>
<li>אשראי נשמר כשהפקודה מתקבלת, משתחרר בביטול ומתעדכן ב-fill, ולכן מנוע הסיכון חייב לראות גם את ה-executions (הוא צורך את ה-stream של הפלט מה-matcher).</li>
<li>מסגרות משתנות בנתיב admin ששולח הודעת בקרה ממוספרת, כך שהשינוי נכנס לתוקף בנקודה מדויקת ב-stream, שאפשר להריץ שוב.</li>
<li><strong>הגנות ברמת השוק</strong>: עצירות מסחר לכל symbol בגלל תנודתיות (limit up/limit down) הן מעברי state ב-matcher שמופעלים על ידי הודעות ממוספרות, כך שה-primary וה-standby עוצרים באותו seq_no.</li>
</ul>
<p>יש databases, אבל בהמשך הזרם: consumer קורא את ה-journal או את ה-stream של הפלט וכותב עסקאות, פקודות ורשומות audit ל-Postgres או ל-store עמודתי בשביל דוחות, clearing ופיקוח. אם ה-consumer הזה מפגר בדקה, המסחר לא מושפע.</p>`
      }
    }
  ],
  tradeoffs: [
    { en: "Single-threaded matcher per shard: simple, deterministic and cache-friendly, but a single hot symbol is capped by one core (fine: ~1M msgs/s is above any real symbol).", he: "Matcher עם thread יחיד לכל shard: פשוט, דטרמיניסטי וידידותי ל-cache, אבל symbol חם אחד מוגבל ל-core אחד (וזה בסדר: כ-1M הודעות לשנייה זה מעל כל symbol אמיתי)." },
    { en: "Replicate-to-RAM-then-ack instead of fsync: microsecond latency, at the cost of trusting that two independently powered machines don't fail in the same instant.", he: "שכפול ל-RAM ואז ack במקום fsync: latency של מיקרו-שניות, במחיר של אמון ששתי מכונות עם חשמל עצמאי לא ייפלו באותו רגע." },
    { en: "UDP multicast market data: one send for everyone and fair, but lossy; you need A/B feeds, sequence numbers, gap fill and snapshots on top.", he: "Market data ב-UDP multicast: שליחה אחת לכולם והוגנת, אבל עם איבודים; צריך מעליה A/B feeds, מספרי seq, gap fill ו-snapshots." },
    { en: "Kernel bypass (DPDK, Solarflare/Onload) and busy polling cut latency by ~10x but burn whole cores at 100% and make the system harder to operate and debug.", he: "Kernel bypass (DPDK, Solarflare/Onload) ו-busy polling מורידים latency בערך פי 10, אבל שורפים cores שלמים ב-100% ומקשים על התפעול וה-debug." },
    { en: "Price-time priority rewards speed (and drives an arms race); pro-rata or speed bumps reduce that, but are more complex and less familiar to participants.", he: "Price-time priority מתגמל מהירות (ומניע מרוץ חימוש); pro-rata או speed bumps מקטינים את זה, אבל מסובכים יותר ופחות מוכרים למשתתפים." }
  ],
  followUps: [
    { q: { en: "The primary dies after replicating message N to the standby but before sending the ack to the broker. What does the broker see?", he: "ה-primary מת אחרי ששכפל את הודעה N ל-standby, אבל לפני ששלח ack לברוקר. מה הברוקר רואה?" },
      a: { en: "The order is in the journal, so after failover the standby has processed it and the order exists. The broker's TCP session dropped, so on reconnect it performs session-level resync (FIX-style: it sends the last seq it received, the exchange retransmits everything after it, including the ack for N). The broker must not blindly send a new order with a new cl_ord_id; resending with the same cl_ord_id is safe because the exchange rejects duplicate cl_ord_ids per session.", he: "הפקודה ב-journal, אז אחרי ה-failover ה-standby כבר עיבד אותה והיא קיימת. ה-session של הברוקר ב-TCP נפל, ולכן בחיבור מחדש הוא עושה resync ברמת ה-session (בסגנון FIX: הוא שולח את ה-seq האחרון שקיבל, והבורסה שולחת מחדש את כל מה שאחריו, כולל ה-ack של N). אסור לברוקר לשלוח בעיוורון פקודה חדשה עם cl_ord_id חדש; שליחה חוזרת עם אותו cl_ord_id בטוחה, כי הבורסה דוחה cl_ord_id כפול באותו session." } },
    { q: { en: "How would you make the sequencer itself not a single point of failure?", he: "איך תמנע מה-sequencer עצמו להיות single point of failure?" },
      a: { en: "Run it as a primary/standby pair where the standby sequencer receives every record before release (the same replication used for the journal). Leadership is decided by an external arbiter or a small consensus group (Raft) used only for the failover decision, not per message. Some designs put the sequencer inside a Raft-replicated log (Aeron Cluster works this way) at ~10-20 µs per message.", he: "מריצים אותו כזוג primary/standby, שבו ה-sequencer הגיבוי מקבל כל רשומה לפני השחרור (אותו שכפול שמשמש את ה-journal). ההנהגה נקבעת על ידי arbiter חיצוני או קבוצת consensus קטנה (Raft) שמשמשת רק להחלטת ה-failover, לא לכל הודעה. יש תכנונים שמכניסים את ה-sequencer לתוך log משוכפל ב-Raft (כך עובד Aeron Cluster) בעלות של כ-10-20 µs להודעה." } },
    { q: { en: "Your p50 is 12 µs but p99.9 spikes to 400 µs every few seconds. Where do you look?", he: "ה-p50 שלך 12 µs, אבל ה-p99.9 קופץ ל-400 µs כל כמה שניות. איפה תחפש?" },
      a: { en: "Periodic jitter sources: GC or allocation on the hot path, a timer interrupt or kernel housekeeping on the matcher core (check isolcpus, nohz_full, IRQ affinity), CPU frequency scaling or deep C-states, page faults on first touch (pre-fault and mlock memory), transparent huge page compaction, a logging call that occasionally flushes, or a snapshot running on the same box. Measure with hardware timestamps per stage to see which stage owns the spike.", he: "מקורות jitter מחזוריים: GC או הקצאות בנתיב החם, timer interrupt או עבודת תחזוקה של ה-kernel על ה-core של ה-matcher (תבדוק isolcpus, nohz_full ו-IRQ affinity), שינויי תדר CPU או C-states עמוקים, page faults בנגיעה ראשונה (תעשה pre-fault ו-mlock לזיכרון), דחיסה של transparent huge pages, קריאת logging שלפעמים עושה flush, או snapshot שרץ על אותה מכונה. מודדים עם hardware timestamps לכל שלב כדי לראות לאיזה שלב שייכת הקפיצה." } },
    { q: { en: "How does an opening auction differ from continuous matching?", he: "במה מכרז פתיחה שונה מהתאמה רציפה?" },
      a: { en: "During the pre-open, orders accumulate without matching. At auction time, the engine computes the single price that maximizes executed volume (then minimizes imbalance), executes everything crossable at that price at once (after publishing indicative prices beforehand), and then switches the symbol to continuous trading. It is another state of the same deterministic state machine, triggered by a sequenced timer message.", he: "ב-pre-open הפקודות מצטברות בלי התאמה. בזמן המכרז המנוע מחשב את המחיר היחיד שממקסם את הכמות שמתבצעת (ואחר כך ממזער חוסר איזון), מבצע בבת אחת את כל מה שאפשר להצליב במחיר הזה (אחרי שפרסם קודם מחירים אינדיקטיביים), ואז מעביר את ה-symbol למסחר רציף. זה עוד state באותה מכונת מצבים דטרמיניסטית, שמופעל על ידי הודעת timer ממוספרת." } }
  ],
  related: ["arch-event-driven", "staff-queueing-tail-latency", "net-tcp-vs-udp", "linux-kernel-tuning", "staff-consensus-consistency", "latency-numbers", "atomics-optimistic-concurrency"]
});

/* ------------------------------------------------------------------ */
window.INFRA.designs.push({
  id: "sd-flash-sale", icon: "⚡", level: 3,
  title: { en: "Design a Flash Sale (Limited Inventory Checkout)", he: "תכנון Flash Sale (קופה עם מלאי מוגבל)" },
  prompt: {
    en: "We are selling 10,000 units of a hot sneaker at exactly 10:00. We expect 2M users to hit 'Buy' within the first minute. Design the system so we sell exactly 10,000 (never 10,001), the site stays up, and real users get a fair shot.",
    he: "אנחנו מוכרים 10,000 זוגות של נעל מבוקשת בדיוק ב-10:00, ומצפים ש-2M משתמשים ילחצו על 'קנה' בדקה הראשונה. תתכנן מערכת שמוכרת בדיוק 10,000 (אף פעם לא 10,001), שהאתר נשאר למעלה, ושלמשתמשים אמיתיים יש סיכוי הוגן."
  },
  clarify: [
    { en: "How many SKUs and units? One product with sizes (~20 SKUs, 10k units total) or a sale across thousands of products?", he: "כמה SKUs ויחידות? מוצר אחד עם מידות (כ-20 SKUs, 10k יחידות בסך הכול) או מבצע על אלפי מוצרים?" },
    { en: "Limit per customer? (assume 1 per account, enforced) Is fairness 'first come' or a lottery among everyone who showed up in the first N minutes?", he: "יש הגבלה לכל לקוח? (נניח אחת לחשבון, ובאכיפה) הוגנות זה 'כל הקודם זוכה' או הגרלה בין כל מי שהגיע ב-N הדקות הראשונות?" },
    { en: "How long may a buyer hold an item before paying? (assume a 10-minute reservation, then it returns to stock)", he: "כמה זמן קונה יכול להחזיק פריט לפני תשלום? (נניח הזמנה ל-10 דקות, ואחר כך הפריט חוזר למלאי)" },
    { en: "Is the rest of the shop (other products, existing orders) on the same infrastructure? It must not go down because of the sale.", he: "שאר החנות (מוצרים אחרים, הזמנות קיימות) יושבת על אותה תשתית? אסור שהיא תיפול בגלל המבצע." },
    { en: "How bad is the bot problem? (assume scalpers with thousands of accounts and residential proxies)", he: "כמה חמורה בעיית ה-bots? (נניח scalpers עם אלפי חשבונות ו-residential proxies)" },
    { en: "Which payment provider and what is its rate limit? (often a few hundred to a few thousand authorizations/s)", he: "איזה ספק תשלומים, ומה ה-rate limit שלו? (בדרך כלל בין כמה מאות לכמה אלפי authorizations בשנייה)" }
  ],
  functional: [
    { en: "Before T=0 users land on a product page and a waiting room; at T=0 they are admitted in controlled batches.", he: "לפני T=0 משתמשים מגיעים לדף מוצר ולחדר המתנה; ב-T=0 מכניסים אותם ב-batches מבוקרים." },
    { en: "An admitted user can reserve one unit (atomically, no oversell) and gets a reservation valid for 10 minutes.", he: "משתמש שנכנס יכול לשריין יחידה אחת (באופן אטומי, בלי oversell) ומקבל שריון שתקף ל-10 דקות." },
    { en: "The user pays; on success the reservation becomes an order, on timeout or failure the unit returns to stock.", he: "המשתמש משלם; בהצלחה השריון הופך להזמנה, וב-timeout או בכישלון היחידה חוזרת למלאי." },
    { en: "Users see live status: position in queue, 'sold out', or 'units may come back' while reservations are pending.", he: "המשתמשים רואים סטטוס חי: המקום בתור, 'אזל', או 'ייתכן שיחידות יחזרו' כל עוד יש שריונים פתוחים." }
  ],
  nonFunctional: [
    { en: "Correctness: sold + reserved never exceeds 10,000; every paid order is fulfilled; no double charge.", he: "נכונות: נמכר + משוריין אף פעם לא עובר 10,000; כל הזמנה ששולמה מסופקת; אין חיוב כפול." },
    { en: "Survive ~2M users and ~500k-1M requests/s in the first seconds, mostly reads and retries.", he: "לשרוד כ-2M משתמשים וכ-500k עד 1M בקשות לשנייה בשניות הראשונות, רובן קריאות ו-retries." },
    { en: "Isolation: the main catalog, cart and order history keep their normal SLOs during the sale.", he: "בידוד: הקטלוג הראשי, העגלה והיסטוריית ההזמנות שומרים על ה-SLO הרגיל שלהם בזמן המבצע." },
    { en: "Fairness: bots and multi-account abuse are filtered; a user's place in line is not lost by refreshing.", he: "הוגנות: bots וניצול של חשבונות מרובים מסוננים; משתמש לא מאבד את המקום בתור כשהוא עושה refresh." }
  ],
  estimates: {
    en: `<p><strong>Users vs units:</strong> 2M users for 10k units = <strong>200 users per unit</strong>. 99.5% of visitors will leave empty-handed; the system's job is mostly to say "no" quickly and cheaply.</p>
<p><strong>Request storm:</strong> 2M users, each refreshing or retrying every ~2 s in the first minute ≈ <strong>1M req/s</strong> peak if we let them hit origin. A normal day for this shop is maybe 5k req/s, so that is 200x. We do not scale the backend 200x; we absorb it at the edge.</p>
<p><strong>Edge:</strong> the product page is static and cached at the CDN (hit ratio ~99%+), stock shown as a coarse value ("available" / "sold out") with a 1-2 s TTL. The waiting room is a CDN-hosted page polling a tiny token endpoint.</p>
<p><strong>Admission rate:</strong> what can the real bottleneck take? The payment provider allows, say, 500 authorizations/s, and the reservation path is good for ~20k ops/s. Admitting <strong>~2,000 users/s</strong> means the 10k units are reserved within ~10-30 s (not everyone admitted completes checkout). After stock + pending reservations reach zero, everyone else gets "sold out" from the queue itself.</p>
<p><strong>Inventory hot key:</strong> one SKU counter in Redis handles ~100k+ simple ops/s on a single shard (a Lua script is ~10-20 µs). With admission control in front it sees only ~2-5k ops/s, so it is not the bottleneck. Without admission control it would be.</p>
<p><strong>Orders DB:</strong> 10k orders in a few minutes ≈ 50-100 writes/s. Trivial, as long as the 2M losers never reach it.</p>`,
    he: `<p><strong>משתמשים מול יחידות:</strong> 2M משתמשים על 10k יחידות = <strong>200 משתמשים ליחידה</strong>. 99.5% מהמבקרים ייצאו בידיים ריקות; התפקיד העיקרי של המערכת הוא להגיד "לא" מהר ובזול.</p>
<p><strong>סערת בקשות:</strong> 2M משתמשים, שכל אחד עושה refresh או retry כל כ-2 שניות בדקה הראשונה ≈ <strong>1M בקשות לשנייה</strong> ב-peak, אם נותנים להם להגיע ל-origin. יום רגיל בחנות הזו הוא אולי 5k בקשות לשנייה, כלומר פי 200. לא מגדילים את ה-backend פי 200; סופגים את זה ב-edge.</p>
<p><strong>Edge:</strong> דף המוצר סטטי ושמור ב-CDN (hit ratio של 99% ומעלה), והמלאי מוצג כערך גס ("יש במלאי" או "אזל") עם TTL של 1-2 שניות. חדר ההמתנה הוא דף שיושב ב-CDN ועושה polling ל-endpoint קטנטן של tokens.</p>
<p><strong>קצב הכניסה:</strong> כמה צוואר הבקבוק האמיתי מסוגל לקבל? נניח שספק התשלומים מרשה 500 authorizations לשנייה, ונתיב השריון מחזיק כ-20k פעולות לשנייה. אם מכניסים <strong>כ-2,000 משתמשים לשנייה</strong>, 10k היחידות משוריינות תוך כ-10-30 שניות (לא כל מי שנכנס משלים קנייה). כשהמלאי והשריונים הפתוחים מגיעים לאפס, כל השאר מקבלים "אזל" ישר מהתור.</p>
<p><strong>Hot key של המלאי:</strong> מונה SKU אחד ב-Redis מחזיק 100k פעולות פשוטות לשנייה ויותר על shard יחיד (סקריפט Lua לוקח כ-10-20 µs). עם בקרת כניסה לפניו הוא רואה רק כ-2-5k פעולות לשנייה, אז הוא לא צוואר הבקבוק. בלי בקרת כניסה הוא היה.</p>
<p><strong>DB של הזמנות:</strong> 10k הזמנות בכמה דקות ≈ 50-100 כתיבות לשנייה. זניח, כל עוד 2M המפסידים לא מגיעים אליו.</p>`
  },
  api: `# Waiting room (served from edge + a tiny token service)
POST /v1/sales/{sale_id}/queue            -> 200 {queue_token, position_estimate: 48211}
GET  /v1/sales/{sale_id}/queue/{token}    -> 200 {status: WAITING|ADMITTED|SOLD_OUT, eta_s,
                                                  access_token?}   # signed JWT, 5 min TTL

# Reservation (requires access_token; one per account)
POST /v1/sales/{sale_id}/reservations  {sku}   Idempotency-Key: <uuid>
     -> 201 {reservation_id, expires_at}   | 409 SOLD_OUT | 409 ALREADY_RESERVED | 429

# Checkout
POST /v1/reservations/{id}/checkout {payment_method_token}   Idempotency-Key: <uuid>
     -> 202 {order_id, status: PAYMENT_PENDING}
GET  /v1/orders/{order_id}  -> {status: PAID|FAILED|EXPIRED}

# Public stock signal (CDN-cached 1 s)
GET  /v1/sales/{sale_id}/stock -> {state: AVAILABLE|LOW|SOLD_OUT|MAYBE_LATER}`,
  dataModel: `Redis (per sale, single hash slot via {sale_id} tag):
  stock:{sale}:{sku}            INT   -- units not yet reserved
  resv:{sale}:{reservation_id}  HASH {user_id, sku, expires_at}  TTL 10 min (+ ZSET by expiry)
  buyer:{sale}:{user_id}        STRING reservation_id  NX  -- one per account
  idem:{key}                    STRING response  TTL 24h

Postgres (source of truth for money):
  sales(id, starts_at, per_user_limit)
  inventory(sale_id, sku, total, reserved, sold, CHECK (reserved + sold <= total))
  reservations(id PK, sale_id, sku, user_id, status: HELD|CONVERTED|EXPIRED|RELEASED, expires_at,
               UNIQUE(sale_id, user_id))
  orders(id PK, reservation_id UNIQUE, user_id, amount, status, payment_intent_id, idem_key UNIQUE)`,
  diagram: `   2M browsers / apps (+ bots)
          |
   +------v-------------------------------+
   | CDN + WAF + bot management           |   static product page, waiting-room page,
   | (JS challenge, rate limit per IP/ASN)|   stock badge cached 1 s
   +------+-------------------------------+
          | only queue / token calls pass
   +------v--------------+    admits N users/s     +-----------------------+
   | Waiting room service | ----------------------> | signed access_token   |
   | (queue position in   |   (rate = what checkout | (JWT, 5 min, bound to |
   |  Redis ZSET / FIFO)  |    can actually absorb) |  user + sale)         |
   +---------------------+                          +-----------+-----------+
                                                                |
                                          +---------------------v-------------------+
                                          | Reservation service (stateless, own pods)|
                                          |  Lua: check buyer, DECR stock, set resv  |
                                          +----+-------------------+----------------+
                                               |                   | async (outbox / stream)
                                     +---------v-----+     +-------v---------+
                                     | Redis primary  |     | Postgres orders |
                                     | + replica (AOF)|     | inventory CHECK |
                                     +---------+-----+     +-------+---------+
                                               ^                   |
            expiry worker: ZRANGEBYSCORE ------+                   v
            returns units to stock                     Payment service -> PSP (500 auth/s)
                                                       webhooks -> order PAID / FAILED
   Reconciliation job: Redis counters vs Postgres rows vs PSP captures, every minute + after sale`,
  deepDives: [
    {
      h: { en: "The waiting room: turn a stampede into a queue", he: "חדר ההמתנה: להפוך דהירה לתור" },
      body: {
        en: `<p>The single most important component. Without it, 2M clients hammer the checkout path, latency climbs, clients retry, and the system tips into a metastable failure where it spends all its capacity on requests that will time out anyway.</p>
<ul>
<li><strong>Before T=0</strong>, users who open the page get a queue token. Fair options: (a) FIFO by arrival after T=0, or (b) everyone who arrives before T=0+2 min gets a <em>random</em> position. Random is fairer (network latency and bots stop mattering) and kills the incentive to refresh at 09:59:59.</li>
<li>The waiting-room page is static on the CDN and polls <code>GET /queue/{token}</code> every 5-10 s with jitter. The token is a signed blob (position, sale, user, issued_at), so polling is a cheap stateless check plus one Redis read for the current "admitted up to" counter.</li>
<li>An <strong>admission controller</strong> advances "admitted up to position X" at a rate set by downstream health: reservation p99, Redis CPU, PSP error rate. It is a feedback loop, not a fixed number.</li>
<li>Admitted users get a short-lived <strong>access token</strong>. The reservation API rejects any call without one at the edge, so bots that skip the queue and call the API directly get nothing.</li>
<li>When stock + held reservations = 0, the queue switches to "sold out, but units may come back" and stops admitting; when reservations expire it admits more people.</li>
</ul>
<blockquote>💡 Managed versions exist (Cloudflare Waiting Room, Queue-it, Akamai). Interviewers mainly want to see that you put a rate-controlled gate in front of the scarce resource, sized from the bottleneck backwards.</blockquote>`,
        he: `<p>הרכיב הכי חשוב. בלעדיו 2M לקוחות מפציצים את נתיב הקנייה, ה-latency עולה, הלקוחות עושים retry, והמערכת נופלת ל-metastable failure שבו כל הקיבולת הולכת על בקשות שגם ככה יגיעו ל-timeout.</p>
<ul>
<li><strong>לפני T=0</strong> משתמשים שפותחים את הדף מקבלים queue token. אפשרויות הוגנות: (א) FIFO לפי זמן הגעה אחרי T=0, או (ב) כל מי שמגיע לפני T=0+2 דקות מקבל מקום <em>אקראי</em>. אקראי הוגן יותר (latency של רשת ו-bots מפסיקים להשפיע) ומבטל את המוטיבציה לעשות refresh ב-09:59:59.</li>
<li>דף ההמתנה סטטי ב-CDN ועושה polling ל-<code>GET /queue/{token}</code> כל 5-10 שניות עם jitter. ה-token הוא blob חתום (מקום, מבצע, משתמש, זמן הנפקה), כך שה-polling הוא בדיקה זולה בלי state, ועוד קריאה אחת מ-Redis של המונה "נכנסו עד מקום X".</li>
<li><strong>בקר כניסה</strong> מקדם את "נכנסו עד מקום X" בקצב שנקבע לפי הבריאות של מה שאחריו: ה-p99 של השריון, ה-CPU של Redis, שיעור השגיאות של ספק התשלומים. זו לולאת משוב, לא מספר קבוע.</li>
<li>מי שנכנס מקבל <strong>access token</strong> קצר מועד. ה-API של השריון דוחה כבר ב-edge כל קריאה בלעדיו, כך ש-bots שמדלגים על התור וקוראים ישר ל-API לא מקבלים כלום.</li>
<li>כשמלאי + שריונים פתוחים = 0, התור עובר ל"אזל, אבל ייתכן שיחידות יחזרו" ומפסיק להכניס; כששריונים פגים הוא מכניס עוד אנשים.</li>
</ul>
<blockquote>💡 יש גרסאות מנוהלות (Cloudflare Waiting Room, Queue-it, Akamai). המראיינים רוצים בעיקר לראות ששמת שער עם בקרת קצב לפני המשאב הנדיר, ושגדלת אותו אחורה מצוואר הבקבוק.</blockquote>`
      }
    },
    {
      h: { en: "No oversell: atomic decrement in Redis (Lua) vs a conditional DB update", he: "בלי oversell: הורדה אטומית ב-Redis (Lua) מול עדכון מותנה ב-DB" },
      body: {
        en: `<p>The classic bug is read-then-write: two requests read <code>stock = 1</code>, both decrement, you sold 10,001. The decrement and the check must be one atomic step.</p>
<p><strong>Option A: Redis + Lua</strong> (scripts run atomically, nothing interleaves):</p>
<pre>-- KEYS: stock, buyer, resv, expiry_zset   ARGV: user, resv_id, now, ttl
if redis.call('EXISTS', KEYS[2]) == 1 then return {-2} end        -- already has one
local left = tonumber(redis.call('GET', KEYS[1]) or '0')
if left &lt;= 0 then return {-1} end                                  -- sold out
redis.call('DECR', KEYS[1])
redis.call('SET', KEYS[2], ARGV[2], 'EX', 86400)
redis.call('HSET', KEYS[3], 'user', ARGV[1], 'exp', ARGV[3] + ARGV[4])
redis.call('ZADD', KEYS[4], ARGV[3] + ARGV[4], ARGV[2])
return {left - 1}</pre>
<p>All keys share a hash tag <code>{sale}</code> so they live on one cluster slot. ~10-20 µs per call. Risk: Redis is not the money system of record. With async replication a failover can lose the last few hundred ms of decrements, and AOF with <code>appendfsync everysec</code> can lose up to ~1 s. So Redis is the <em>gate</em>, and Postgres is the truth: every reservation is also written durably (via a stream/outbox), and reconciliation catches drift.</p>
<p><strong>Option B: database conditional update</strong>:</p>
<pre>UPDATE inventory SET reserved = reserved + 1
WHERE sale_id = $1 AND sku = $2 AND reserved + sold &lt; total;   -- 1 row = success, 0 = sold out</pre>
<p>Correct and durable, with a <code>CHECK</code> constraint as a backstop. But every request takes a row lock on the same row: a hot row in Postgres tops out around ~1-3k updates/s with commit latency. That is fine <em>behind</em> a waiting room admitting 2k/s; it is fatal without one. Trick to raise the ceiling: split stock into N bucket rows (e.g. 20 rows × 500 units) and pick a random bucket, at the cost of "sold out" needing all buckets to be empty.</p>`,
        he: `<p>הבאג הקלאסי הוא קריאה ואז כתיבה: שתי בקשות קוראות <code>stock = 1</code>, שתיהן מורידות, ומכרת 10,001. הבדיקה וההורדה חייבות להיות צעד אטומי אחד.</p>
<p><strong>אפשרות א: Redis עם Lua</strong> (סקריפטים רצים באופן אטומי, שום דבר לא נכנס באמצע):</p>
<pre>-- KEYS: stock, buyer, resv, expiry_zset   ARGV: user, resv_id, now, ttl
if redis.call('EXISTS', KEYS[2]) == 1 then return {-2} end        -- already has one
local left = tonumber(redis.call('GET', KEYS[1]) or '0')
if left &lt;= 0 then return {-1} end                                  -- sold out
redis.call('DECR', KEYS[1])
redis.call('SET', KEYS[2], ARGV[2], 'EX', 86400)
redis.call('HSET', KEYS[3], 'user', ARGV[1], 'exp', ARGV[3] + ARGV[4])
redis.call('ZADD', KEYS[4], ARGV[3] + ARGV[4], ARGV[2])
return {left - 1}</pre>
<p>לכל המפתחות יש hash tag משותף <code>{sale}</code>, כך שהם יושבים על אותו slot ב-cluster. כ-10-20 µs לקריאה. הסיכון: Redis הוא לא מערכת הרישום של הכסף. עם שכפול אסינכרוני, failover יכול לאבד את כמה מאות ה-ms האחרונות של הורדות, ו-AOF עם <code>appendfsync everysec</code> יכול לאבד עד כשנייה. לכן Redis הוא ה-<em>שער</em> ו-Postgres הוא האמת: כל שריון נכתב גם באופן durable (דרך stream או outbox), ו-reconciliation תופס סטיות.</p>
<p><strong>אפשרות ב: עדכון מותנה ב-database</strong>:</p>
<pre>UPDATE inventory SET reserved = reserved + 1
WHERE sale_id = $1 AND sku = $2 AND reserved + sold &lt; total;   -- 1 row = success, 0 = sold out</pre>
<p>נכון ו-durable, עם אילוץ <code>CHECK</code> כרשת ביטחון. אבל כל בקשה לוקחת row lock על אותה שורה: שורה חמה ב-Postgres נעצרת בערך ב-1-3k עדכונים לשנייה, עם latency של commit. זה בסדר <em>מאחורי</em> חדר המתנה שמכניס 2k לשנייה, וקטלני בלעדיו. טריק להעלות את התקרה: לפצל את המלאי ל-N שורות של דליים (למשל 20 שורות × 500 יחידות) ולבחור דלי אקראי, במחיר ש"אזל" דורש שכל הדליים יהיו ריקים.</p>`
      }
    },
    {
      h: { en: "Reservation with TTL, then payment: the state machine", he: "שריון עם TTL ואז תשלום: מכונת המצבים" },
      body: {
        en: `<p>Charging the card inside the reservation request would hold scarce stock hostage to a 2-5 s PSP call and 3-D Secure challenges that can take a minute. So split it:</p>
<ol>
<li><code>HELD</code>: unit decremented, reservation expires in 10 min. The user sees a countdown.</li>
<li><code>PAYMENT_PENDING</code>: checkout creates a payment intent with the PSP using the reservation id as the PSP idempotency key. The reservation's expiry is extended by a short grace period while payment is in flight, so the unit is not released while the bank is still deciding.</li>
<li><code>CONVERTED</code>: the PSP webhook (or poll) confirms; in one Postgres transaction set reservation CONVERTED, order PAID, <code>sold += 1, reserved -= 1</code>.</li>
<li><code>EXPIRED / RELEASED</code>: an expiry worker runs <code>ZRANGEBYSCORE expiry 0 now</code>, and for each id runs a Lua script that deletes the reservation only if still HELD and does <code>INCR stock</code>. The waiting room then admits more users.</li>
</ol>
<p>Race to handle: payment succeeds at 10:00 + 10 min + 1 s, right after the expiry worker returned the unit and someone else took it. Options: never expire while a payment intent is open (check PSP status first), and if it still happens, refund automatically and apologize. Reconciliation must find these.</p>`,
        he: `<p>חיוב הכרטיס בתוך בקשת השריון היה מחזיק מלאי נדיר כבן ערובה לקריאה של 2-5 שניות לספק התשלומים, ולאתגרי 3-D Secure שיכולים לקחת דקה. אז מפצלים:</p>
<ol>
<li><code>HELD</code>: היחידה הורדה, השריון פג בעוד 10 דקות. המשתמש רואה ספירה לאחור.</li>
<li><code>PAYMENT_PENDING</code>: ה-checkout יוצר payment intent אצל ספק התשלומים, עם מזהה השריון בתור idempotency key אצל הספק. תוקף השריון מוארך במעט בזמן שהתשלום באוויר, כדי שהיחידה לא תשתחרר בזמן שהבנק עוד מחליט.</li>
<li><code>CONVERTED</code>: ה-webhook של הספק (או polling) מאשר; בטרנזקציה אחת ב-Postgres מסמנים את השריון CONVERTED ואת ההזמנה PAID, ומעדכנים <code>sold += 1, reserved -= 1</code>.</li>
<li><code>EXPIRED / RELEASED</code>: expiry worker מריץ <code>ZRANGEBYSCORE expiry 0 now</code>, ולכל מזהה מריץ סקריפט Lua שמוחק את השריון רק אם הוא עדיין HELD ועושה <code>INCR stock</code>. אחר כך חדר ההמתנה מכניס עוד משתמשים.</li>
</ol>
<p>Race שצריך לטפל בו: התשלום מצליח ב-10:00 + 10 דקות + שנייה, בדיוק אחרי שה-expiry worker החזיר את היחידה ומישהו אחר לקח אותה. אפשרויות: לא להפקיע שריון כל עוד יש payment intent פתוח (בודקים קודם את הסטטוס אצל הספק), ואם זה עדיין קורה, להחזיר כסף אוטומטית ולהתנצל. ה-reconciliation חייב למצוא את המקרים האלה.</p>`
      }
    },
    {
      h: { en: "Idempotency and bots", he: "Idempotency ו-bots" },
      body: {
        en: `<p>Under load, clients time out and retry, and users double-click. Without idempotency one user can get two reservations or two charges.</p>
<ul>
<li>Every mutating call carries an <code>Idempotency-Key</code>. The server stores <code>key → response</code> (Redis <code>SET NX</code> with a 24 h TTL, plus a unique column in Postgres for orders). A retry returns the stored result instead of acting twice.</li>
<li>Business-level uniqueness too: <code>UNIQUE(sale_id, user_id)</code> on reservations and <code>UNIQUE(reservation_id)</code> on orders, so even a bug in key handling cannot create a second one.</li>
<li>PSP calls reuse the reservation id as the PSP's idempotency key, so a retried charge is the same charge.</li>
</ul>
<p><strong>Bots</strong> are the other half of fairness:</p>
<ul>
<li>Edge bot management: JS/proof-of-work challenges, device fingerprinting, rate limits per IP, /24 and ASN, blocking known datacenter ranges.</li>
<li>Account-level rules: accounts must exist and be verified (phone, past purchase) days before the sale; one unit per account <em>and</em> per payment card <em>and</em> per shipping address, checked at checkout.</li>
<li>The access token is bound to the user and expires in minutes, so a token cannot be farmed and resold.</li>
<li>The random-lottery queue removes the advantage of having the fastest script.</li>
</ul>`,
        he: `<p>בעומס, לקוחות מגיעים ל-timeout ועושים retry, ומשתמשים לוחצים פעמיים. בלי idempotency משתמש אחד יכול לקבל שני שריונים או שני חיובים.</p>
<ul>
<li>כל קריאה שמשנה משהו נושאת <code>Idempotency-Key</code>. השרת שומר <code>key → response</code> (ב-Redis עם <code>SET NX</code> ו-TTL של 24 שעות, ועוד עמודה ייחודית ב-Postgres להזמנות). Retry מחזיר את התוצאה השמורה במקום לבצע פעמיים.</li>
<li>גם ייחודיות ברמה העסקית: <code>UNIQUE(sale_id, user_id)</code> על שריונים ו-<code>UNIQUE(reservation_id)</code> על הזמנות, כך שגם באג בטיפול במפתחות לא יכול ליצור עותק שני.</li>
<li>קריאות לספק התשלומים משתמשות במזהה השריון בתור ה-idempotency key שלו, כך שחיוב שנשלח שוב הוא אותו חיוב.</li>
</ul>
<p><strong>Bots</strong> הם החצי השני של ההוגנות:</p>
<ul>
<li>בקרת bots ב-edge: אתגרי JS או proof-of-work, device fingerprinting, rate limits לפי IP, לפי /24 ולפי ASN, וחסימה של טווחי data center מוכרים.</li>
<li>כללים ברמת החשבון: החשבון חייב להיות קיים ומאומת (טלפון, רכישה קודמת) כמה ימים לפני המבצע; יחידה אחת לחשבון <em>וגם</em> לכרטיס אשראי <em>וגם</em> לכתובת משלוח, ונבדק ב-checkout.</li>
<li>ה-access token קשור למשתמש ופג תוך דקות, כך שאי אפשר לאסוף tokens ולמכור אותם.</li>
<li>תור בהגרלה מבטל את היתרון של מי שיש לו את הסקריפט הכי מהיר.</li>
</ul>`
      }
    },
    {
      h: { en: "Isolation, pre-warming, load shedding and reconciliation", he: "בידוד, חימום מראש, load shedding ו-reconciliation" },
      body: {
        en: `<ul>
<li><strong>Isolate the blast radius</strong>: the sale runs on its own reservation pods, its own Redis, its own DB connection pool and its own edge rules. The catalog, cart and account pages for everyone else never share a thread pool with the sale. A bulkhead, not a shared fate.</li>
<li><strong>Pre-warm</strong> 30 minutes before: scale pods to the target count (autoscaling reacts in minutes, the spike is seconds), pre-load stock counters, pre-render and push the product page to the CDN, warm connection pools, ask the cloud provider to pre-warm load balancers, and give the PSP notice.</li>
<li><strong>Load shedding</strong>: every service has a concurrency limit and returns a fast <code>429</code>/<code>503</code> with <code>Retry-After</code> instead of queueing; clients use jittered exponential backoff. Shed the least valuable work first: stock badge polling and recommendations before reservations, reservations before payments of already-held units.</li>
<li><strong>Graceful degradation</strong>: if Redis is unhealthy, the waiting room pauses admission instead of letting traffic fall through to Postgres. Showing "high demand, you are in line" is better than an error page.</li>
<li><strong>Reconciliation</strong>: a job compares Redis stock + held reservations, Postgres <code>reserved + sold</code>, and PSP captures, every minute during the sale and fully afterwards. Mismatches trigger alerts and automated fixes (refund unpaired captures, release orphaned holds). Run a full rehearsal with synthetic load a week before.</li>
</ul>`,
        he: `<ul>
<li><strong>לבודד את ה-blast radius</strong>: המבצע רץ על pods שריון משלו, Redis משלו, connection pool משלו ל-DB וכללי edge משלו. הקטלוג, העגלה ודפי החשבון של כל השאר אף פעם לא חולקים thread pool עם המבצע. Bulkhead, לא גורל משותף.</li>
<li><strong>חימום מראש</strong> חצי שעה לפני: מגדילים את ה-pods למספר היעד (autoscaling מגיב בדקות, והקפיצה היא בשניות), טוענים מראש את מוני המלאי, מרנדרים את דף המוצר ודוחפים אותו ל-CDN, מחממים connection pools, מבקשים מספק הענן לחמם מראש את ה-load balancers, ומודיעים לספק התשלומים.</li>
<li><strong>Load shedding</strong>: לכל שירות יש תקרת concurrency, והוא מחזיר מהר <code>429</code> או <code>503</code> עם <code>Retry-After</code> במקום לצבור תור; הלקוחות משתמשים ב-exponential backoff עם jitter. זורקים קודם את העבודה הכי פחות חשובה: polling של תג המלאי והמלצות לפני שריונים, ושריונים לפני תשלומים על יחידות שכבר משוריינות.</li>
<li><strong>Graceful degradation</strong>: אם Redis לא בריא, חדר ההמתנה עוצר את הכניסה במקום לתת לתנועה ליפול ל-Postgres. עדיף להציג "ביקוש גבוה, אתה בתור" מאשר דף שגיאה.</li>
<li><strong>Reconciliation</strong>: job משווה בין המלאי ב-Redis ועוד השריונים הפתוחים, לבין <code>reserved + sold</code> ב-Postgres ולבין החיובים אצל ספק התשלומים, כל דקה בזמן המבצע ובאופן מלא אחריו. אי התאמות מפעילות התראות ותיקונים אוטומטיים (החזר כספי לחיובים בלי הזמנה, שחרור שריונים יתומים). עושים חזרה גנרלית מלאה עם עומס סינתטי שבוע לפני.</li>
</ul>`
      }
    }
  ],
  tradeoffs: [
    { en: "Redis as the inventory gate: ~100k ops/s and microsecond latency, but not durable enough for money; you need a durable record and reconciliation behind it.", he: "Redis כשער המלאי: כ-100k פעולות לשנייה ו-latency של מיקרו-שניות, אבל לא durable מספיק לכסף; צריך מאחוריו רישום durable ו-reconciliation." },
    { en: "DB conditional update: simplest correct answer and naturally durable, but one hot row caps at ~1-3k/s; acceptable only behind strict admission control or with bucketed rows.", he: "עדכון מותנה ב-DB: התשובה הנכונה הכי פשוטה ו-durable מטבעה, אבל שורה חמה אחת נעצרת בכ-1-3k לשנייה; מקובל רק מאחורי בקרת כניסה קשוחה או עם פיצול לדליים." },
    { en: "Random-lottery queue vs FIFO: lottery is fairer and kills refresh storms and bot speed advantages, but users perceive 'I was first and lost' as unfair; communicate it upfront.", he: "תור בהגרלה מול FIFO: הגרלה הוגנת יותר ומבטלת סערות refresh ואת יתרון המהירות של bots, אבל משתמשים חווים 'הייתי ראשון והפסדתי' כלא הוגן; צריך להודיע על זה מראש." },
    { en: "Long reservation TTL is friendlier to slow payers but lets scalpers lock stock; short TTL sells faster but causes more payment-vs-expiry races.", he: "TTL ארוך לשריון נוח למי שמשלם לאט, אבל מאפשר ל-scalpers לנעול מלאי; TTL קצר מוכר מהר יותר, אבל יוצר יותר races בין תשלום לפקיעה." }
  ],
  followUps: [
    { q: { en: "Redis fails over 20 seconds into the sale and the new primary is missing the last ~300 decrements. What happens and how do you prevent oversell?", he: "Redis עושה failover אחרי 20 שניות של מבצע, ול-primary החדש חסרות כ-300 ההורדות האחרונות. מה קורה ואיך מונעים oversell?" },
      a: { en: "The counter is now ~300 too high, so Redis would let 300 extra reservations through. Defenses: (1) pause admission on failover, (2) rebuild the counter from the durable record (total minus Postgres reserved and sold) before resuming, (3) keep the Postgres CHECK (reserved + sold <= total) as the final gate when a reservation is persisted, so the extra ones fail there and get a 'sorry, sold out'. Using WAIT 1 after the Lua script reduces the window at a small latency cost.", he: "המונה גבוה עכשיו בכ-300, אז Redis ייתן ל-300 שריונים מיותרים לעבור. הגנות: (1) לעצור כניסה ב-failover, (2) לבנות מחדש את המונה מהרישום ה-durable (הכמות הכוללת פחות reserved ו-sold ב-Postgres) לפני שממשיכים, (3) לשמור את ה-CHECK ב-Postgres (reserved + sold <= total) כשער אחרון כששריון נשמר, כך שהעודפים נכשלים שם ומקבלים 'מצטערים, אזל'. שימוש ב-WAIT 1 אחרי סקריפט ה-Lua מקטין את החלון, במחיר latency קטן." } },
    { q: { en: "Now it is 500 different products in the sale, each with its own stock. What changes?", he: "עכשיו יש במבצע 500 מוצרים שונים, לכל אחד מלאי משלו. מה משתנה?" },
      a: { en: "Inventory keys shard naturally by SKU across Redis cluster slots, so throughput scales. The waiting room can stay global or be per product. A cart with several items needs all-or-nothing reservation: a Lua script works only if all keys share a slot, so either reserve item by item with compensation (release what you got if one fails) or route per-cart through a single coordinator. Popular items still form hot keys; bucket them.", he: "מפתחות המלאי מתחלקים באופן טבעי לפי SKU על פני slots ב-Redis cluster, כך שה-throughput גדל. חדר ההמתנה יכול להישאר גלובלי או להיות לכל מוצר. עגלה עם כמה פריטים צריכה שריון של הכול או כלום: סקריפט Lua עובד רק אם כל המפתחות באותו slot, אז או ששריון פריט אחר פריט עם פיצוי (משחררים את מה שקיבלת אם אחד נכשל), או שמנתבים כל עגלה דרך coordinator אחד. פריטים פופולריים עדיין הופכים ל-hot keys; מפצלים אותם לדליים." } },
    { q: { en: "Why not just autoscale the checkout service to 1M req/s?", he: "למה לא פשוט לעשות autoscale לשירות ה-checkout ל-1M בקשות לשנייה?" },
      a: { en: "Because the scarce resource is 10k units and a PSP at ~500 auth/s, not CPU. Autoscaling takes minutes while the spike lasts seconds, and scaling stateless pods only moves the pile-up to the DB, Redis hot key and PSP. It also costs a fortune to buy 200x capacity for one minute. Admission control sized from the real bottleneck is cheaper and more correct.", he: "כי המשאב הנדיר הוא 10k יחידות וספק תשלומים בכ-500 authorizations לשנייה, לא CPU. Autoscaling לוקח דקות והקפיצה נמשכת שניות, וגדילה של pods בלי state רק מזיזה את הפקק ל-DB, ל-hot key ב-Redis ולספק התשלומים. גם עולה הון לקנות פי 200 קיבולת לדקה אחת. בקרת כניסה שגודלה לפי צוואר הבקבוק האמיתי זולה ונכונה יותר." } }
  ],
  related: ["redis-deep", "pr-idempotency", "staff-overload-metastable", "pr-rate-limiters", "net-ddos-edge", "db-transactions", "cdn-production", "staff-exactly-once"]
});

/* ------------------------------------------------------------------ */
window.INFRA.designs.push({
  id: "sd-video-conferencing", icon: "🎥", level: 3,
  title: { en: "Design Video Conferencing (Zoom / Google Meet)", he: "תכנון שיחות וידאו (בסגנון Zoom / Google Meet)" },
  prompt: {
    en: "Design a video conferencing service: 1:1 calls and meetings of up to 100 participants with audio, video and screen share, in browsers and mobile apps, worldwide. Add cloud recording.",
    he: "תתכנן שירות שיחות וידאו: שיחות 1:1 ופגישות של עד 100 משתתפים עם אודיו, וידאו ושיתוף מסך, בדפדפן ובאפליקציות מובייל, בכל העולם. תוסיף הקלטה בענן."
  },
  clarify: [
    { en: "Meeting size distribution? (assume 60% are 2-4 people, max 100 interactive; webinars of 10k viewers are a separate product)", he: "מה התפלגות גודל הפגישות? (נניח ש-60% הן 2-4 אנשים, מקסימום 100 משתתפים פעילים; וובינרים של 10k צופים הם מוצר נפרד)" },
    { en: "Concurrency at peak? (assume 2M concurrent participants in ~400k meetings)", he: "כמה במקביל ב-peak? (נניח 2M משתתפים במקביל בכ-400k פגישות)" },
    { en: "Latency target? (mouth-to-ear under ~150 ms one way is 'natural'; above ~300 ms people talk over each other)", he: "יעד latency? (מהפה לאוזן מתחת לכ-150 ms לכיוון אחד מרגיש 'טבעי'; מעל כ-300 ms אנשים מתחילים לדבר אחד על השני)" },
    { en: "Do we need end-to-end encryption? (it constrains server-side features like recording and transcription)", he: "צריך end-to-end encryption? (זה מגביל פיצ'רים בצד השרת כמו הקלטה ותמלול)" },
    { en: "Max video quality per stream and do we support gallery view of 25+ tiles?", he: "מה איכות הווידאו המקסימלית לכל stream, ואנחנו תומכים בתצוגת גלריה של 25 חלונות ויותר?" }
  ],
  functional: [
    { en: "Create/join a meeting by link; signaling for join, leave, mute, raise hand, chat.", he: "ליצור פגישה ולהצטרף אליה בקישור; signaling להצטרפות, יציאה, השתקה, הרמת יד וצ'אט." },
    { en: "Real-time audio, video and screen share between all participants, adapting to each one's network.", he: "אודיו, וידאו ושיתוף מסך בזמן אמת בין כל המשתתפים, עם התאמה לרשת של כל אחד." },
    { en: "Active-speaker detection and gallery/speaker layouts.", he: "זיהוי של מי שמדבר עכשיו, ותצוגות גלריה ודובר." },
    { en: "Optional cloud recording delivered as an MP4 shortly after the meeting ends.", he: "הקלטה בענן אופציונלית, שנמסרת כ-MP4 זמן קצר אחרי סוף הפגישה." }
  ],
  nonFunctional: [
    { en: "Mouth-to-ear latency under 150 ms for users in the same region, under ~300 ms intercontinental.", he: "Latency מהפה לאוזן מתחת ל-150 ms למשתמשים באותו region, ומתחת לכ-300 ms בין יבשות." },
    { en: "Audio is king: it must survive 5-10% packet loss and bandwidth drops; video degrades first.", he: "האודיו הכי חשוב: הוא חייב לשרוד 5-10% packet loss וירידות ב-bandwidth; הווידאו נפגע ראשון." },
    { en: "A media server failure drops participants for at most a few seconds before they reconnect elsewhere.", he: "נפילה של media server מנתקת משתתפים לכל היותר לכמה שניות, עד שהם מתחברים מחדש לשרת אחר." },
    { en: "Works behind NATs and corporate firewalls (UDP blocked, only 443 open).", he: "עובד מאחורי NAT ו-firewalls ארגוניים (UDP חסום, רק 443 פתוח)." }
  ],
  estimates: {
    en: `<p><strong>Bitrates:</strong> audio Opus ~32 kbps; video 720p ~1.5 Mbps, 360p ~500 kbps, 180p ~150 kbps; screen share 0.5-2.5 Mbps depending on motion.</p>
<p><strong>Why not mesh:</strong> in a mesh each of N participants uploads N-1 copies. At N=8 with 720p that is 7 × 1.5 = <strong>10.5 Mbps upload</strong> and 7 encodes on a laptop CPU. Mesh is fine only for 2-4 people.</p>
<p><strong>SFU per participant:</strong> uplink with simulcast (720p + 360p + 180p) ≈ 2.2 Mbps. Downlink in a 10-person gallery: 9 tiles at ~180-360p ≈ 9 × 300 kbps ≈ <strong>2.7 Mbps</strong>, plus audio from only the top 3 speakers. Server egress per participant ≈ 2.5-3 Mbps.</p>
<p><strong>Fleet:</strong> 2M concurrent participants × ~2.5 Mbps egress ≈ <strong>5 Tbps</strong> of media egress. An SFU node does no transcoding, so it is bandwidth/packet bound: a 16-vCPU node with a 10-25 Gbps NIC forwards ~1,000-2,000 participants (~3-5 Gbps and ~300-500k packets/s). 2M ÷ ~1,000 = <strong>~2,000 SFU nodes</strong> across ~15-20 regions, plus headroom for the 9:00 Monday peak.</p>
<p><strong>Cost reality:</strong> at cloud egress list prices (~$0.05-0.09/GB) 5 Tbps for an hour is ~2,250 TB ≈ six figures per hour, which is why large providers run their own data centers and peering, and why the downlink budget (how many tiles at what quality) is a business decision.</p>
<p><strong>TURN:</strong> ~10-20% of users cannot connect peer-to-server over UDP and need TURN relay, often TCP/TLS on 443; size TURN at ~20% of media traffic.</p>
<p><strong>Recording:</strong> 5% of meetings recorded, a composed 720p stream ≈ 1.5 Mbps ≈ 675 MB/hour; 20k recorded meeting-hours/day ≈ <strong>13.5 TB/day</strong> to object storage.</p>`,
    he: `<p><strong>Bitrates:</strong> אודיו ב-Opus כ-32 kbps; וידאו: 720p בערך 1.5 Mbps; 360p בערך 500 kbps; 180p בערך 150 kbps; שיתוף מסך 0.5-2.5 Mbps לפי כמות התנועה במסך.</p>
<p><strong>למה לא mesh:</strong> ב-mesh כל אחד מ-N המשתתפים מעלה N-1 עותקים. ב-N=8 עם 720p זה 7 × 1.5 = <strong>10.5 Mbps upload</strong>, ו-7 קידודים על CPU של לפטופ. Mesh מתאים רק ל-2-4 אנשים.</p>
<p><strong>SFU לכל משתתף:</strong> ה-uplink עם simulcast (720p + 360p + 180p) ≈ 2.2 Mbps. ה-downlink בגלריה של 10 אנשים: 9 חלונות ב-180p עד 360p ≈ 9 × 300 kbps ≈ <strong>2.7 Mbps</strong>, ועוד אודיו רק משלושת הדוברים הבולטים. ה-egress של השרת לכל משתתף ≈ 2.5-3 Mbps.</p>
<p><strong>ה-fleet:</strong> 2M משתתפים במקביל × כ-2.5 Mbps egress ≈ <strong>5 Tbps</strong> של מדיה יוצאת. שרת SFU לא עושה transcoding, אז הוא מוגבל ב-bandwidth ובכמות packets: שרת עם 16 vCPU ו-NIC של 10-25 Gbps מעביר כ-1,000-2,000 משתתפים (כ-3-5 Gbps וכ-300-500k packets לשנייה). 2M ÷ כ-1,000 = <strong>כ-2,000 שרתי SFU</strong> בכ-15-20 regions, ועוד מרווח ל-peak של יום שני ב-9:00.</p>
<p><strong>מציאות העלויות:</strong> במחירי מחירון של egress בענן (כ-$0.05-0.09 ל-GB), 5 Tbps לשעה זה כ-2,250 TB ≈ סכום בן שש ספרות לשעה. לכן ספקים גדולים מריצים data centers ו-peering משלהם, ולכן תקציב ה-downlink (כמה חלונות ובאיזו איכות) הוא החלטה עסקית.</p>
<p><strong>TURN:</strong> כ-10-20% מהמשתמשים לא מצליחים להתחבר לשרת ב-UDP וצריכים relay של TURN, הרבה פעמים ב-TCP/TLS על 443; מגדלים את ה-TURN לכ-20% מתנועת המדיה.</p>
<p><strong>הקלטה:</strong> 5% מהפגישות מוקלטות, stream מורכב ב-720p ≈ 1.5 Mbps ≈ 675 MB לשעה; 20k שעות פגישה מוקלטות ביום ≈ <strong>13.5 TB ביום</strong> ל-object storage.</p>`
  },
  api: `# Control plane (HTTPS)
POST /v1/meetings {topic, start_time, settings:{waiting_room, record}}  -> 201 {meeting_id, join_url}
POST /v1/meetings/{id}/join {display_name}  -> 200 {participant_id, signaling_url, ice_servers:[
        {urls:"stun:stun.example.net:3478"},
        {urls:["turn:turn-fra.example.net:3478?transport=udp",
               "turns:turn-fra.example.net:443?transport=tcp"], username, credential (HMAC, 10 min TTL)}],
        media_server_hint:"sfu-fra-17"}

# Signaling (WebSocket, JSON)
-> {type:"offer", sdp}            <- {type:"answer", sdp}
-> {type:"ice", candidate}        <- {type:"ice", candidate}
<- {type:"participant_joined", id, name}   <- {type:"active_speaker", id}
-> {type:"subscribe", tracks:[{id, max_layer:"360p"}]}    # client tells SFU what it can show
-> {type:"mute", kind:"audio"}

# Media (UDP, DTLS-SRTP): RTP audio/video + RTCP feedback (NACK, PLI, REMB/transport-cc)`,
  dataModel: `meetings(id PK, host_id, topic, settings_json, region_home, created_at)          -- Postgres
participants(meeting_id, participant_id, user_id?, joined_at, left_at, sfu_node)  -- for billing/audit
live_state (in memory on signaling + Redis): meeting_id -> {sfu_nodes[], participants{id: tracks, muted, role}}
sfu_registry: node_id, region, load (participants, Mbps, CPU), health        -- heartbeat every 2 s
recordings(id, meeting_id, status: RECORDING|PROCESSING|READY, s3_key, duration_s, size_bytes)`,
  diagram: `                 +-------------------+          +----------------------+
  Client A ------| Signaling (WSS)   |<-------->| Meeting / room svc   |  Postgres, Redis
  (browser)      | stateless, sticky |          | SFU allocator        |  (who is where)
     |           +-------------------+          +----------+-----------+
     |  ICE: STUN binding to learn public IP:port         | picks SFU by region + load
     |  (fallback TURN UDP 3478 / TLS 443)                 v
     |                                 +----------------------------------+
     +===== SRTP over UDP ============>|  SFU  (region: Frankfurt)        |
     |   simulcast 720p/360p/180p      |  forwards selected layer per     |
     |                                 |  subscriber, no transcoding      |
  Client B <==== chosen layers ========+-----------+----------------------+
                                                   |  cascade (one copy per remote SFU)
                                       +-----------v----------------------+
  Client C (US) <======================|  SFU  (region: Virginia)         |
                                       +-----------+----------------------+
                                                   |
                                       +-----------v-----------+    +------------------+
                                       | Recording bot (joins  |--->| Compose + encode |--> S3 (MP4)
                                       | as hidden participant)|    | workers (GPU/CPU)|    + CDN link
                                       +-----------------------+    +------------------+`,
  deepDives: [
    {
      h: { en: "Signaling and ICE: getting packets through NAT", he: "Signaling ו-ICE: להעביר packets דרך NAT" },
      body: {
        en: `<p>WebRTC does not define signaling, so we run our own over WebSocket. Its job: exchange SDP (codecs, tracks, encryption fingerprints) and ICE candidates, then carry meeting events. Media never goes through signaling.</p>
<ul>
<li><strong>ICE candidates</strong>: <em>host</em> (local IP), <em>server-reflexive</em> (public IP:port learned from a STUN binding request; STUN is a cheap, stateless UDP echo), and <em>relay</em> (allocated on a TURN server). ICE runs connectivity checks on candidate pairs and picks the best working one.</li>
<li>With an SFU, the server has a public IP, so most clients connect directly with their srflx candidate; symmetric NATs and UDP-blocking firewalls need TURN. Our SFUs can also listen on <strong>TCP/TLS 443</strong> (ICE-TCP) so corporate users don't need a separate relay hop.</li>
<li>TURN credentials are short-lived HMACs (<code>username = expiry:user</code>, <code>credential = HMAC(secret, username)</code>), so a leaked credential cannot be used as a free relay for long.</li>
<li>Media is always encrypted: DTLS handshake to derive keys, then SRTP. Signaling is the trust anchor because it carries the DTLS fingerprints.</li>
</ul>
<p>Failure mode: if the client's network changes (Wi-Fi to LTE), ICE restart re-gathers candidates and the call continues after ~1-2 s, without rejoining the meeting.</p>`,
        he: `<p>WebRTC לא מגדיר signaling, אז אנחנו מריצים signaling משלנו על WebSocket. התפקיד שלו: להחליף SDP (codecs, tracks, טביעות אצבע של ההצפנה) ו-ICE candidates, ואחר כך להעביר אירועי פגישה. המדיה עצמה אף פעם לא עוברת דרך ה-signaling.</p>
<ul>
<li><strong>ICE candidates</strong>: <em>host</em> (ה-IP המקומי), <em>server-reflexive</em> (ה-IP:port הציבורי שנלמד מבקשת STUN; STUN הוא echo זול ב-UDP בלי state), ו-<em>relay</em> (כתובת שהוקצתה על שרת TURN). ICE מריץ בדיקות קישוריות על זוגות candidates ובוחר את הזוג הכי טוב שעובד.</li>
<li>עם SFU יש לשרת IP ציבורי, אז רוב הלקוחות מתחברים ישירות עם ה-srflx candidate שלהם; NAT סימטרי ו-firewalls שחוסמים UDP צריכים TURN. ה-SFUs שלנו יכולים גם להאזין ב-<strong>TCP/TLS על 443</strong> (ICE-TCP), כך שמשתמשים ארגוניים לא צריכים hop נוסף של relay.</li>
<li>ה-credentials של TURN הם HMAC קצר מועד (<code>username = expiry:user</code>, <code>credential = HMAC(secret, username)</code>), כך ש-credential שדלף לא יכול לשמש הרבה זמן כ-relay בחינם.</li>
<li>המדיה תמיד מוצפנת: handshake של DTLS כדי לגזור מפתחות, ואחר כך SRTP. ה-signaling הוא עוגן האמון, כי הוא מעביר את טביעות האצבע של DTLS.</li>
</ul>
<p>מצב תקלה: אם הרשת של הלקוח משתנה (מ-Wi-Fi ל-LTE), ICE restart אוסף candidates מחדש והשיחה ממשיכה אחרי כ-1-2 שניות, בלי להצטרף מחדש לפגישה.</p>`
      }
    },
    {
      h: { en: "Mesh vs MCU vs SFU", he: "Mesh מול MCU מול SFU" },
      body: {
        en: `<table>
<tr><th>Topology</th><th>Client upload</th><th>Server CPU</th><th>Latency</th><th>Good for</th></tr>
<tr><td>Mesh (P2P)</td><td>N-1 streams</td><td>none</td><td>lowest</td><td>1:1, up to ~4</td></tr>
<tr><td>MCU (mixer)</td><td>1 stream</td><td>decode + compose + encode per meeting: very high</td><td>+50-200 ms</td><td>legacy SIP/room systems, phone dial-in</td></tr>
<tr><td>SFU (router)</td><td>1 stream (simulcast)</td><td>packet forwarding only</td><td>+5-20 ms</td><td>everything else</td></tr>
</table>
<p>The SFU receives each publisher's RTP and forwards packets to each subscriber, rewriting sequence numbers and timestamps when it switches layers. It does not decode video, so a node handles thousands of participants, and each client can get a different layout. The cost is downlink: each client decodes several streams, so we cap tiles (e.g. 25 per page) and request low layers for small tiles.</p>
<p>Common production mix: 1:1 calls try P2P first (zero server cost) and fall back to the SFU; everything else goes through an SFU; an MCU-like mixer is used only for audio dial-in (PSTN) and for composing recordings.</p>`,
        he: `<table>
<tr><th>טופולוגיה</th><th>Upload של לקוח</th><th>CPU בשרת</th><th>Latency</th><th>מתאים עבור</th></tr>
<tr><td>Mesh (P2P)</td><td>N-1 streams</td><td>אין</td><td>הכי נמוך</td><td>1:1, עד כ-4 משתתפים</td></tr>
<tr><td>MCU (מיקסר)</td><td>stream אחד</td><td>פענוח, הרכבה וקידוד לכל פגישה: גבוה מאוד</td><td>תוספת של 50-200 ms</td><td>מערכות SIP וחדרי ישיבות ישנים, חיוג טלפוני</td></tr>
<tr><td>SFU (נתב)</td><td>stream אחד (simulcast)</td><td>רק העברת packets</td><td>תוספת של 5-20 ms</td><td>כל השאר</td></tr>
</table>
<p>ה-SFU מקבל את ה-RTP של כל משדר ומעביר packets לכל מנוי, ומשכתב מספרי sequence ו-timestamps כשהוא מחליף שכבה. הוא לא מפענח וידאו, אז שרת אחד מטפל באלפי משתתפים, וכל לקוח יכול לקבל תצוגה אחרת. המחיר הוא ב-downlink: כל לקוח מפענח כמה streams, ולכן מגבילים את מספר החלונות (למשל 25 בעמוד) ומבקשים שכבות נמוכות לחלונות קטנים.</p>
<p>השילוב הנפוץ ב-production: שיחות 1:1 מנסות קודם P2P (אפס עלות שרת) ונופלות ל-SFU אם צריך; כל השאר עובר דרך SFU; ומיקסר בסגנון MCU משמש רק לחיוג אודיו מטלפון (PSTN) ולהרכבת הקלטות.</p>`
      }
    },
    {
      h: { en: "Simulcast, SVC and bandwidth estimation", he: "Simulcast, SVC והערכת bandwidth" },
      body: {
        en: `<p>Participants have wildly different networks. The SFU cannot transcode, so the sender provides choices:</p>
<ul>
<li><strong>Simulcast</strong>: the client encodes the same camera 2-3 times (e.g. 1280×720 @1.5 Mbps, 640×360 @500 kbps, 320×180 @150 kbps). The SFU forwards one layer per subscriber and switches on keyframes.</li>
<li><strong>SVC</strong> (VP9/AV1): one stream with spatial/temporal layers; the SFU drops layers by dropping packets. More efficient uplink, more complex SFU logic.</li>
<li><strong>Bandwidth estimation</strong>: each receiver sends transport-wide congestion control feedback (arrival times of every packet). The sender (and the SFU, for its downlink to each client) runs Google Congestion Control: rising one-way delay means queues are building, so cut the rate before loss happens.</li>
<li>The SFU combines estimate + what the UI asked for (<code>subscribe {max_layer}</code>) + priority (active speaker and screen share first) to pick layers. When the downlink drops to 600 kbps it keeps audio and the speaker at 360p and sends thumbnails at 180p or pauses them.</li>
<li><strong>Loss recovery</strong>: NACK + retransmission for video when the RTT is short, Opus in-band FEC and packet loss concealment for audio, PLI to request a keyframe after heavy loss. A jitter buffer of ~20-80 ms on the receiver absorbs arrival variance; it adapts, because every ms of buffer is latency.</li>
</ul>`,
        he: `<p>למשתתפים יש רשתות שונות לגמרי. ה-SFU לא יכול לעשות transcoding, אז השולח מספק אפשרויות:</p>
<ul>
<li><strong>Simulcast</strong>: הלקוח מקודד את אותה מצלמה 2-3 פעמים (למשל: 1280×720 בקצב 1.5 Mbps; 640×360 בקצב 500 kbps; 320×180 בקצב 150 kbps). ה-SFU מעביר שכבה אחת לכל מנוי ומחליף שכבות על keyframes.</li>
<li><strong>SVC</strong> (VP9/AV1): stream אחד עם שכבות מרחביות וזמניות; ה-SFU מוריד שכבות על ידי השמטת packets. Uplink יעיל יותר, לוגיקה מסובכת יותר ב-SFU.</li>
<li><strong>הערכת bandwidth</strong>: כל מקבל שולח feedback של transport-wide congestion control (זמני ההגעה של כל packet). השולח (וגם ה-SFU, ל-downlink שלו לכל לקוח) מריץ Google Congestion Control: עלייה ב-delay החד-כיווני אומרת שתורים מתמלאים, אז מורידים קצב לפני שמתחילים איבודים.</li>
<li>ה-SFU משלב את ההערכה, את מה שה-UI ביקש (<code>subscribe {max_layer}</code>) ואת העדיפות (קודם הדובר הפעיל ושיתוף המסך) כדי לבחור שכבות. כשה-downlink יורד ל-600 kbps הוא שומר על האודיו ועל הדובר ב-360p, ושולח את החלונות הקטנים ב-180p או עוצר אותם.</li>
<li><strong>התאוששות מאיבודים</strong>: NACK ו-retransmission לווידאו כשה-RTT קצר, FEC מובנה של Opus והסתרת איבודים לאודיו, ו-PLI כדי לבקש keyframe אחרי איבוד כבד. Jitter buffer של כ-20-80 ms אצל המקבל סופג את השונות בזמני ההגעה; הוא מסתגל, כי כל ms ב-buffer הוא latency.</li>
</ul>`
      }
    },
    {
      h: { en: "Regions, cascading SFUs and the latency budget", he: "Regions, SFUs מדורגים ותקציב ה-latency" },
      body: {
        en: `<p>Latency budget for 150 ms mouth-to-ear: capture + encode ~20-30 ms · client to SFU ~10-30 ms · SFU forwarding ~1-5 ms · SFU to client ~10-30 ms · jitter buffer ~30-50 ms · decode + render ~10-20 ms. The network legs only fit if each user talks to a <strong>nearby</strong> SFU.</p>
<ul>
<li><strong>Allocation</strong>: the first participant's region picks the meeting's home SFU (GeoDNS/anycast to find the closest region, then the least-loaded healthy node). Keep a meeting on as few nodes as possible.</li>
<li><strong>Cascading</strong>: when participants join from another continent, they connect to an SFU in their own region, and the two SFUs exchange each stream <em>once</em> over the provider's backbone. 20 people in Europe and 20 in the US: one copy of each stream crosses the Atlantic instead of 20.</li>
<li>Very large meetings also cascade within a region when one node's NIC or CPU would be exceeded.</li>
<li>The backbone between regions is private (or premium-tier cloud networking), avoiding public-internet jitter on the long leg. Last mile stays the biggest variable.</li>
</ul>`,
        he: `<p>תקציב latency של 150 ms מהפה לאוזן: לכידה וקידוד כ-20-30 ms · מהלקוח ל-SFU כ-10-30 ms · העברה ב-SFU כ-1-5 ms · מה-SFU ללקוח כ-10-30 ms · jitter buffer כ-30-50 ms · פענוח ורינדור כ-10-20 ms. החלקים של הרשת נכנסים בתקציב רק אם כל משתמש מדבר עם SFU <strong>קרוב</strong>.</p>
<ul>
<li><strong>הקצאה</strong>: ה-region של המשתתף הראשון קובע את ה-SFU הבית של הפגישה (GeoDNS או anycast כדי למצוא את ה-region הקרוב, ואחר כך השרת הבריא עם הכי פחות עומס). משאירים פגישה על כמה שפחות שרתים.</li>
<li><strong>דירוג (cascading)</strong>: כשמשתתפים מצטרפים מיבשת אחרת, הם מתחברים ל-SFU ב-region שלהם, ושני ה-SFUs מחליפים כל stream <em>פעם אחת</em> על ה-backbone של הספק. 20 אנשים באירופה ו-20 בארה"ב: עותק אחד של כל stream חוצה את האוקיינוס, במקום 20.</li>
<li>פגישות גדולות מאוד מדורגות גם בתוך region, כשה-NIC או ה-CPU של שרת אחד לא מספיקים.</li>
<li>ה-backbone בין ה-regions פרטי (או רשת ענן בדרגת premium), כך שהקטע הארוך לא סובל מה-jitter של האינטרנט הציבורי. ה-last mile נשאר המשתנה הכי גדול.</li>
</ul>`
      }
    },
    {
      h: { en: "Recording pipeline and failure handling", he: "Pipeline של הקלטה וטיפול בתקלות" },
      body: {
        en: `<p><strong>Recording</strong>: a recorder "bot" joins the meeting as a hidden participant on the same SFU and subscribes to all tracks (high layers). Two approaches:</p>
<ul>
<li><strong>Raw capture</strong>: write each track's RTP to disk/object storage (cheap during the meeting), then after the meeting a batch job decodes, composes the layout timeline (who was speaking when) and encodes one MP4. Ready in ~0.3-1x meeting length.</li>
<li><strong>Live composition</strong>: a headless browser or GPU compositor renders the layout and encodes in real time. Available immediately, but costs one encoder per recorded meeting for its whole duration.</li>
</ul>
<p>Upload chunks to S3 every ~10 s, so a crashed recorder loses seconds, not the meeting. Recording is incompatible with true E2EE unless the recorder is a key-holding client.</p>
<p><strong>Failures</strong>:</p>
<ul>
<li><strong>SFU node dies</strong>: clients detect it in ~2-3 s (no RTP/RTCP, ICE consent freshness fails), signaling tells them the new node, and they renegotiate. The meeting state lives in the room service, not in the SFU, so reallocation is cheap. Drain nodes before deploys (stop new meetings, wait for meetings to end or migrate).</li>
<li><strong>Signaling node dies</strong>: media keeps flowing; clients reconnect the WebSocket and resubscribe.</li>
<li><strong>Region outage</strong>: GeoDNS stops sending new joins there; existing participants reconnect to the next closest region with higher latency.</li>
<li><strong>Overload</strong>: the allocator refuses to put new meetings on nodes above ~70% NIC; under fleet-wide pressure, cap default video quality (720p to 360p) before rejecting meetings.</li>
</ul>`,
        he: `<p><strong>הקלטה</strong>: "bot" מקליט מצטרף לפגישה כמשתתף נסתר על אותו SFU ונרשם לכל ה-tracks (בשכבות הגבוהות). שתי גישות:</p>
<ul>
<li><strong>לכידה גולמית</strong>: כותבים את ה-RTP של כל track לדיסק או ל-object storage (זול בזמן הפגישה), ואחרי הפגישה job של batch מפענח, מרכיב את ציר הזמן של התצוגה (מי דיבר מתי) ומקודד MP4 אחד. מוכן תוך כ-0.3 עד 1 מאורך הפגישה.</li>
<li><strong>הרכבה חיה</strong>: דפדפן headless או compositor על GPU מרנדר את התצוגה ומקודד בזמן אמת. זמין מיד, אבל עולה encoder אחד לכל פגישה מוקלטת לאורך כל הפגישה.</li>
</ul>
<p>מעלים chunks ל-S3 כל כ-10 שניות, כך ש-recorder שקרס מאבד שניות ולא את כל הפגישה. הקלטה לא מסתדרת עם E2EE אמיתי, אלא אם ה-recorder הוא לקוח שמחזיק מפתחות.</p>
<p><strong>תקלות</strong>:</p>
<ul>
<li><strong>שרת SFU נופל</strong>: הלקוחות מזהים את זה תוך כ-2-3 שניות (אין RTP/RTCP, בדיקת ה-consent של ICE נכשלת), ה-signaling אומר להם מה השרת החדש, והם עושים negotiation מחדש. ה-state של הפגישה יושב ב-room service, לא ב-SFU, אז הקצאה מחדש זולה. לפני deploy עושים drain לשרתים (לא מקבלים פגישות חדשות, מחכים שפגישות ייגמרו או מעבירים אותן).</li>
<li><strong>שרת signaling נופל</strong>: המדיה ממשיכה לזרום; הלקוחות מתחברים מחדש ל-WebSocket ונרשמים שוב.</li>
<li><strong>נפילה של region</strong>: ה-GeoDNS מפסיק לשלוח לשם הצטרפויות חדשות; משתתפים קיימים מתחברים מחדש ל-region הקרוב הבא, עם latency גבוה יותר.</li>
<li><strong>עומס יתר</strong>: ה-allocator מסרב לשים פגישות חדשות על שרתים שה-NIC שלהם מעל כ-70%; בלחץ על כל ה-fleet מגבילים את איכות ברירת המחדל (מ-720p ל-360p) לפני שדוחים פגישות.</li>
</ul>`
      }
    }
  ],
  tradeoffs: [
    { en: "SFU over MCU: far cheaper and lower latency, flexible per-client layouts, but pushes decoding work and downlink bandwidth to clients.", he: "SFU במקום MCU: הרבה יותר זול ועם latency נמוך יותר, ותצוגה גמישה לכל לקוח, אבל מעביר את עבודת הפענוח ואת ה-bandwidth של ה-downlink ללקוחות." },
    { en: "Simulcast vs SVC: simulcast works with every codec and hardware encoder but costs ~30-50% more uplink; SVC is efficient but needs VP9/AV1 and smarter SFUs.", he: "Simulcast מול SVC: simulcast עובד עם כל codec ועם encoders בחומרה, אבל עולה בערך 30-50% יותר uplink; SVC יעיל, אבל דורש VP9/AV1 ו-SFUs חכמים יותר." },
    { en: "UDP first, TCP/TLS 443 fallback: UDP keeps latency low and lets congestion control work; TCP fallback reaches locked-down networks but suffers head-of-line blocking under loss.", he: "UDP קודם ונפילה ל-TCP/TLS על 443: UDP שומר על latency נמוך ומאפשר ל-congestion control לעבוד; הנפילה ל-TCP מגיעה לרשתות נעולות, אבל סובלת מ-head-of-line blocking כשיש איבודים." },
    { en: "End-to-end encryption (insertable streams / MLS) protects content from the provider but disables server-side recording, transcription and dial-in mixing.", he: "End-to-end encryption (insertable streams או MLS) מגן על התוכן מפני הספק, אבל מבטל הקלטה, תמלול ומיקס של חיוג טלפוני בצד השרת." }
  ],
  followUps: [
    { q: { en: "One participant on hotel Wi-Fi has 15% packet loss. How do you keep the meeting good for everyone else?", he: "משתתף אחד ב-Wi-Fi של מלון סובל מ-15% packet loss. איך שומרים על פגישה טובה לכל השאר?" },
      a: { en: "The SFU isolates links: each subscriber's downlink is estimated and served independently, so one bad receiver only gets lower layers for itself. If the bad link is that person's uplink, their own video drops to the lowest layer or pauses, audio uses Opus FEC and redundancy (RED), and other participants simply see a low-quality tile. Nothing in the SFU waits for the slow participant.", he: "ה-SFU מבודד קישורים: ה-downlink של כל מנוי מוערך ומוגש בנפרד, כך שמקבל אחד עם רשת גרועה מקבל שכבות נמוכות רק לעצמו. אם הבעיה ב-uplink של אותו אדם, הווידאו שלו יורד לשכבה הנמוכה או נעצר, האודיו משתמש ב-FEC של Opus ובכפילות (RED), ושאר המשתתפים פשוט רואים חלון באיכות נמוכה. שום דבר ב-SFU לא מחכה למשתתף האיטי." } },
    { q: { en: "How would you support a 10,000-viewer town hall?", he: "איך תתמוך ב-town hall עם 10,000 צופים?" },
      a: { en: "Split speakers from viewers. The 5-10 speakers stay in a normal SFU meeting. Viewers get either (a) a cascaded tree of SFUs with receive-only subscriptions (~1 s latency, interactive Q&A possible), or (b) a composed stream pushed to a CDN as LL-HLS/DASH (2-5 s latency, cheapest, scales to millions). Promoting a viewer to speaker moves them from the CDN path to the SFU.", he: "מפרידים בין דוברים לצופים. 5-10 הדוברים נשארים בפגישת SFU רגילה. הצופים מקבלים או (א) עץ מדורג של SFUs עם הרשמות לקבלה בלבד (latency של כשנייה, אפשר שאלות ותשובות חיות), או (ב) stream מורכב שנדחף ל-CDN כ-LL-HLS או DASH (latency של 2-5 שניות, הכי זול, וגדל למיליונים). כשצופה הופך לדובר, מעבירים אותו מנתיב ה-CDN ל-SFU." } },
    { q: { en: "Active speaker detection: where does it run and why?", he: "זיהוי הדובר הפעיל: איפה זה רץ ולמה?" },
      a: { en: "In the SFU, using the audio-level RTP header extension (RFC 6464) that each sender includes, so the SFU never decodes audio. It smooths levels over ~1-2 s to avoid flapping, picks the top N speakers, forwards only their audio (saving bandwidth in big meetings), and emits active_speaker events over signaling so clients switch layouts and request a higher video layer for the speaker.", he: "ב-SFU, לפי ה-RTP header extension של עוצמת אודיו (RFC 6464) שכל שולח מוסיף, כך שה-SFU אף פעם לא מפענח אודיו. הוא מחליק את העוצמות על פני כ-1-2 שניות כדי למנוע קפיצות, בוחר את N הדוברים הבולטים, מעביר רק את האודיו שלהם (חוסך bandwidth בפגישות גדולות), ושולח אירועי active_speaker ב-signaling כדי שהלקוחות יחליפו תצוגה ויבקשו שכבת וידאו גבוהה יותר לדובר." } }
  ],
  related: ["pr-realtime-protocols", "net-tcp-vs-udp", "staff-overload-metastable", "s3-deep", "net-proxies-cdn", "latency-numbers"]
});

/* ------------------------------------------------------------------ */
window.INFRA.designs.push({
  id: "sd-code-execution-sandbox", icon: "🧪", level: 3,
  title: { en: "Design an Online Judge / Code Execution Sandbox", he: "תכנון Online Judge ו-sandbox להרצת קוד" },
  prompt: {
    en: "Design the backend of a LeetCode-like platform: users submit code in ~20 languages, we compile and run it against hidden test cases with time and memory limits, and return a verdict. The same engine should later power 'Run' in a notebook product. Assume the code is hostile.",
    he: "תתכנן את ה-backend של פלטפורמה בסגנון LeetCode: משתמשים שולחים קוד בכ-20 שפות, אנחנו מקמפלים ומריצים אותו מול test cases נסתרים עם מגבלות זמן וזיכרון, ומחזירים תוצאה. אותו מנוע ישמש אחר כך ל-'Run' במוצר notebooks. תניח שהקוד עוין."
  },
  clarify: [
    { en: "Submission volume, normal vs contest peak? (assume 5M submissions/day normally; a weekly contest brings 50k users submitting within the first 10 minutes)", he: "כמה submissions, ביום רגיל מול peak של תחרות? (נניח 5M ביום רגיל; תחרות שבועית מביאה 50k משתמשים ששולחים ב-10 הדקות הראשונות)" },
    { en: "Limits per run? (assume 2 s CPU per test, 256 MB memory, no network, output up to 64 KB)", he: "מה המגבלות לכל הרצה? (נניח 2 שניות CPU לכל טסט, 256 MB זיכרון, בלי רשת, פלט עד 64 KB)" },
    { en: "How many test cases per problem and how big? (assume 50-200 cases, inputs up to ~10 MB)", he: "כמה test cases לכל בעיה ובאיזה גודל? (נניח 50-200 טסטים, קלטים עד כ-10 MB)" },
    { en: "Latency expectation for a verdict? (assume p95 under 5 s outside contests; 'Run' in a notebook under 1 s to start)", he: "מה הציפייה ל-latency של תוצאה? (נניח p95 מתחת ל-5 שניות מחוץ לתחרויות; 'Run' ב-notebook מתחיל תוך פחות משנייה)" },
    { en: "Must runtime measurements be comparable across submissions (for 'beats 87%')? That affects how much noise we tolerate.", he: "מדידות זמן הריצה צריכות להיות ברות השוואה בין submissions (בשביל 'עדיף על 87%')? זה משפיע על כמה רעש מותר." }
  ],
  functional: [
    { en: "Submit code + language + problem; get a verdict: Accepted, Wrong Answer, TLE, MLE, Runtime Error, Compile Error, with runtime and memory.", he: "לשלוח קוד, שפה ובעיה; לקבל תוצאה: Accepted, Wrong Answer, TLE, MLE, Runtime Error או Compile Error, עם זמן ריצה וזיכרון." },
    { en: "Run against hidden tests, stop at the first failure (for submit) or run all (for custom input 'Run').", he: "להריץ מול טסטים נסתרים ולעצור בכישלון הראשון (ב-submit), או להריץ הכול (ב-'Run' עם קלט מותאם)." },
    { en: "Live progress (test 37/120) pushed to the browser.", he: "התקדמות חיה (טסט 37 מתוך 120) שנדחפת לדפדפן." },
    { en: "Contests: priority lanes, per-user rate limits, and a final rejudge if a test was wrong.", he: "תחרויות: נתיבי עדיפות, rate limits לכל משתמש, ו-rejudge סופי אם טסט היה שגוי." }
  ],
  nonFunctional: [
    { en: "Security first: untrusted code must not escape, reach the network, read other users' code or hidden tests, or harm the host.", he: "אבטחה לפני הכול: קוד לא מהימן לא יכול לברוח, להגיע לרשת, לקרוא קוד של משתמשים אחרים או טסטים נסתרים, או לפגוע ב-host." },
    { en: "Isolation between tenants: one user's fork bomb or 100% CPU loop must not slow anyone else.", he: "בידוד בין tenants: fork bomb או לולאה של 100% CPU של משתמש אחד לא יכולים להאט אף אחד אחר." },
    { en: "Absorb a 10-20x contest spike while keeping verdict latency bounded.", he: "לספוג קפיצה של פי 10-20 בתחרות ועדיין לשמור על latency חסום לתוצאות." },
    { en: "Fair, reproducible timing (CPU time, not wall time; dedicated cores).", he: "מדידת זמן הוגנת וחוזרת על עצמה (זמן CPU ולא זמן קיר; cores ייעודיים)." }
  ],
  estimates: {
    en: `<p><strong>Normal load:</strong> 5M submissions/day ≈ 58/s average, ~150/s at the daily peak.</p>
<p><strong>Work per submission:</strong> compile ~1-3 s for C++/Rust/Java (0 for Python), then ~100 tests × average ~30 ms ≈ 3 s of CPU, plus per-test process start. Call it <strong>~5 core-seconds</strong> per submission. At 150/s that is ~750 busy cores; with 60% target utilization ≈ <strong>1,250 cores</strong>, e.g. ~80 hosts of 16 cores.</p>
<p><strong>Contest spike:</strong> 50k users × ~3 submissions in the first 10 min = 150k submissions / 600 s ≈ <strong>250/s</strong> on top of normal traffic, with the first minute much spikier (~1,000/s for a few seconds as everyone submits problem 1). We do not provision for the spike's peak: we queue it, pre-scale before the contest, and keep p95 within ~10-20 s.</p>
<p><strong>Sandbox startup:</strong> a fresh Docker container ~300-800 ms; gVisor ~150-300 ms; a Firecracker microVM boots in ~125 ms and a snapshot restore in ~5-30 ms; a pre-forked process inside a warm sandbox ~1-5 ms. Starting a new isolation boundary per <em>test</em> would cost more than running the test, so we use <strong>one sandbox per submission</strong>, many processes inside it, and a warm pool of ready sandboxes.</p>
<p><strong>Memory:</strong> each sandbox reserves 256 MB + runtime overhead (JVM ~100 MB) ≈ 512 MB; 16 concurrent sandboxes per 16-core host ≈ 8 GB, so hosts with 32 GB have room for the page cache holding test data.</p>
<p><strong>Test data:</strong> 3,000 problems × 100 tests × ~200 KB average ≈ <strong>60 GB</strong>; cached on each host's local NVMe, fetched from object storage by content hash.</p>`,
    he: `<p><strong>עומס רגיל:</strong> 5M submissions ביום ≈ 58 לשנייה בממוצע, כ-150 לשנייה ב-peak היומי.</p>
<p><strong>עבודה לכל submission:</strong> קומפילציה של כ-1-3 שניות ל-C++/Rust/Java (0 ל-Python), ואז כ-100 טסטים × ממוצע של כ-30 ms ≈ 3 שניות CPU, ועוד הפעלת תהליך לכל טסט. נגיד <strong>כ-5 שניות core</strong> לכל submission. ב-150 לשנייה זה כ-750 cores עסוקים; עם יעד ניצולת של 60% ≈ <strong>1,250 cores</strong>, למשל כ-80 שרתים של 16 cores.</p>
<p><strong>קפיצה בתחרות:</strong> 50k משתמשים × כ-3 submissions ב-10 הדקות הראשונות = 150k submissions ב-600 שניות ≈ <strong>250 לשנייה</strong> מעל התנועה הרגילה, והדקה הראשונה הרבה יותר קופצנית (כ-1,000 לשנייה לכמה שניות, כשכולם שולחים את בעיה 1). לא מקצים קיבולת לשיא של הקפיצה: שמים אותה בתור, מגדילים מראש לפני התחרות, ושומרים על p95 של כ-10-20 שניות.</p>
<p><strong>זמן עלייה של sandbox:</strong> container חדש של Docker כ-300-800 ms; gVisor כ-150-300 ms; microVM של Firecracker עולה בכ-125 ms ושחזור מ-snapshot לוקח כ-5-30 ms; תהליך שעבר pre-fork בתוך sandbox חם כ-1-5 ms. הקמת גבול בידוד חדש לכל <em>טסט</em> הייתה עולה יותר מהרצת הטסט, ולכן משתמשים ב-<strong>sandbox אחד לכל submission</strong>, הרבה תהליכים בתוכו, ו-warm pool של sandboxes מוכנים.</p>
<p><strong>זיכרון:</strong> כל sandbox שומר 256 MB ועוד overhead של ה-runtime (JVM כ-100 MB) ≈ 512 MB; 16 sandboxes במקביל על שרת של 16 cores ≈ 8 GB, כך שבשרתים של 32 GB נשאר מקום ל-page cache שמחזיק את נתוני הטסטים.</p>
<p><strong>נתוני טסטים:</strong> 3,000 בעיות × 100 טסטים × ממוצע של כ-200 KB ≈ <strong>60 GB</strong>; שמורים ב-NVMe המקומי של כל שרת, ונמשכים מ-object storage לפי content hash.</p>`
  },
  api: `POST /v1/submissions {problem_id, language:"cpp20", code, contest_id?}   Idempotency-Key: <uuid>
     -> 202 {submission_id, status:"QUEUED"}
GET  /v1/submissions/{id}
     -> {status: QUEUED|COMPILING|RUNNING|DONE, verdict?: AC|WA|TLE|MLE|RE|CE|OLE,
         passed: 37, total: 120, runtime_ms: 48, memory_kb: 14200, first_failed_test?: 38}
WS   /v1/submissions/{id}/events  <- {status:"RUNNING", passed:37, total:120}

POST /v1/run {language, code, stdin}        # notebook / custom input, smaller limits, no hidden tests
     -> 200 {stdout, stderr, exit_code, cpu_ms, memory_kb, truncated:false}

Internal job (queue message):
{submission_id, tenant, priority: contest|normal|rejudge, language, code_ref:s3://..,
 tests_ref: sha256:..., limits:{cpu_ms:2000, mem_mb:256, pids:64, out_kb:64}}`,
  dataModel: `submissions(id PK, user_id, problem_id, contest_id?, language, code_s3_key,
            status, verdict, passed, total, runtime_ms, memory_kb, created_at, judged_by_host)
  index (user_id, created_at), (contest_id, user_id)
problems(id, limits_json, tests_manifest_sha256, checker: exact|float_eps|special_judge)
test_sets: object storage, content-addressed (sha256), immutable; hosts cache by hash
language_images(language, version, image_digest | rootfs_snapshot_id, compile_cmd, run_cmd)
quotas(user_id, window, submissions_used)  -- Redis`,
  diagram: `  Browser --> API --> Postgres (submission row) --> Queue (per-priority: contest > normal > rejudge)
                |                                    |  fair share per user (max 2 in flight)
                | WS progress <-- Redis pub/sub <-+  v
                                                  | +---------------------------------------------+
                                                  | | Worker host (bare metal or nested-virt VM)   |
                                                  | |  agent: pulls jobs, picks warm sandbox       |
                                                  +-|  +----------+ +----------+ +----------+      |
                                                    |  | microVM  | | microVM  | | microVM  | ...  |
                                                    |  | cpp20    | | python3  | | java21   |      |
                                                    |  | no NIC   | | no NIC   | | no NIC   |      |
                                                    |  | cgroups: cpu 1 core, mem 256M, pids 64 |  |
                                                    |  +----------+ +----------+ +----------+      |
                                                    |  test cache (local NVMe, by sha256, RO)     |
                                                    +---------------------------------------------+
                                                       | verdict + metrics
                                                       v
                                          Result writer -> Postgres -> notify (Redis pub/sub)
  Warm pool manager keeps N ready sandboxes per language; destroys each sandbox after ONE submission.`,
  deepDives: [
    {
      h: { en: "Isolation options: containers + seccomp vs gVisor vs Firecracker", he: "אפשרויות בידוד: containers עם seccomp מול gVisor מול Firecracker" },
      body: {
        en: `<p>The threat: arbitrary native code, written by someone actively trying to escape. The shared Linux kernel is the attack surface: ~350+ syscalls, and kernel privilege-escalation CVEs appear every year.</p>
<table>
<tr><th>Option</th><th>Boundary</th><th>Startup</th><th>Overhead</th><th>Risk</th></tr>
<tr><td>Container (namespaces + cgroups) + seccomp + no caps</td><td>shared host kernel, syscalls filtered</td><td>~100 ms-1 s</td><td>~0</td><td>one kernel bug = host compromise</td></tr>
<tr><td>gVisor (runsc)</td><td>user-space kernel (Sentry) intercepts syscalls; tiny host syscall set</td><td>~150-300 ms</td><td>syscall-heavy code 2-10x slower; CPU-bound ~0</td><td>much smaller host surface</td></tr>
<tr><td>Firecracker microVM (KVM)</td><td>hardware virtualization, minimal device model</td><td>~125 ms boot, ms from snapshot</td><td>~5 MB per VM, near-native CPU</td><td>hypervisor boundary (what AWS Lambda relies on)</td></tr>
</table>
<p>For a public judge running hostile code, use a <strong>VM boundary</strong> (Firecracker or Kata Containers) or gVisor, <em>and</em> layer inside it: run as an unprivileged uid, drop all capabilities, seccomp allow-list, read-only rootfs, <code>no_new_privs</code>, a tmpfs scratch dir. Defense in depth: an attacker must break the seccomp filter, then the guest kernel, then the hypervisor. Firecracker needs KVM, so hosts must be bare metal or VMs with nested virtualization.</p>
<p>Plain containers are acceptable only for trusted code (your own CI) or as the inner layer.</p>`,
        he: `<p>האיום: קוד native שרירותי, שכתב מישהו שמנסה באופן פעיל לברוח. ה-kernel המשותף של Linux הוא שטח התקיפה: יותר מ-350 syscalls, ובכל שנה מתגלים CVEs של הסלמת הרשאות ב-kernel.</p>
<table>
<tr><th>אפשרות</th><th>גבול הבידוד</th><th>זמן עלייה</th><th>Overhead</th><th>סיכון</th></tr>
<tr><td>Container (namespaces + cgroups) + seccomp, בלי capabilities</td><td>kernel משותף עם ה-host, syscalls מסוננים</td><td>כ-100 ms עד שנייה</td><td>כמעט 0</td><td>באג אחד ב-kernel = השתלטות על ה-host</td></tr>
<tr><td>gVisor (runsc)</td><td>kernel ב-user space (Sentry) שמיירט syscalls; סט קטן מאוד של syscalls ל-host</td><td>כ-150-300 ms</td><td>קוד שעושה הרבה syscalls איטי פי 2-10; קוד CPU-bound כמעט 0</td><td>שטח תקיפה קטן בהרבה ב-host</td></tr>
<tr><td>Firecracker microVM (KVM)</td><td>וירטואליזציה בחומרה, מודל התקנים מינימלי</td><td>כ-125 ms boot, אלפיות שנייה מ-snapshot</td><td>כ-5 MB ל-VM, CPU כמעט native</td><td>גבול של hypervisor (מה ש-AWS Lambda סומך עליו)</td></tr>
</table>
<p>ל-judge ציבורי שמריץ קוד עוין, משתמשים ב-<strong>גבול של VM</strong> (Firecracker או Kata Containers) או ב-gVisor, <em>ובנוסף</em> שכבות בפנים: מריצים כ-uid בלי הרשאות, מורידים את כל ה-capabilities, seccomp עם allow-list, rootfs לקריאה בלבד, <code>no_new_privs</code>, ותיקיית עבודה על tmpfs. Defense in depth: התוקף צריך לשבור את מסנן ה-seccomp, אחר כך את ה-kernel של ה-guest, ואחר כך את ה-hypervisor. Firecracker צריך KVM, אז השרתים חייבים להיות bare metal או VMs עם nested virtualization.</p>
<p>Containers רגילים מקובלים רק לקוד מהימן (ה-CI שלך) או כשכבה הפנימית.</p>`
      }
    },
    {
      h: { en: "Resource limits: CPU time, memory, pids, output, no network", he: "מגבלות משאבים: זמן CPU, זיכרון, pids, פלט, בלי רשת" },
      body: {
        en: `<p>Every run gets hard limits, enforced by the kernel, not by trusting the program:</p>
<pre>cgroup v2 (per sandbox):
  cpu.max        = "100000 100000"   # 1 full core, no more
  memory.max     = 268435456         # 256 MB, then OOM kill -&gt; verdict MLE
  memory.swap.max = 0
  pids.max       = 64                # fork bomb hits the wall at 64
per process (prlimit / setrlimit):
  RLIMIT_CPU   = 3 s (soft 2 s -&gt; SIGXCPU, hard 3 s -&gt; SIGKILL)  -&gt; verdict TLE
  RLIMIT_FSIZE = 64 KB  (output file)                             -&gt; verdict OLE
  RLIMIT_NOFILE = 64,  RLIMIT_STACK = 256 MB (deep recursion in C++ needs it)
wall-clock watchdog = 3 x CPU limit  # catches sleep() and blocking reads
network: no NIC in the microVM (or an empty netns with only lo)</pre>
<ul>
<li><strong>CPU time, not wall time</strong>, for the verdict: wall time is noisy under contention. Read <code>cpu.stat</code> usage_usec from the cgroup. Pin each sandbox to a dedicated core (cpuset) and disable SMT siblings or frequency boost on judge hosts if timing must be comparable.</li>
<li><strong>Memory</strong>: peak from <code>memory.peak</code>; distinguish OOM kill (MLE) from a segfault (RE) by reading <code>memory.events</code>.</li>
<li><strong>Disk</strong>: tmpfs with a size cap, so writing 100 GB fails fast.</li>
<li><strong>No network</strong> blocks crypto-mining pools, data exfiltration of hidden tests, and using us as a DDoS source.</li>
</ul>`,
        he: `<p>כל הרצה מקבלת מגבלות קשיחות שה-kernel אוכף, בלי לסמוך על התוכנית:</p>
<pre>cgroup v2 (per sandbox):
  cpu.max        = "100000 100000"   # 1 full core, no more
  memory.max     = 268435456         # 256 MB, then OOM kill -&gt; verdict MLE
  memory.swap.max = 0
  pids.max       = 64                # fork bomb hits the wall at 64
per process (prlimit / setrlimit):
  RLIMIT_CPU   = 3 s (soft 2 s -&gt; SIGXCPU, hard 3 s -&gt; SIGKILL)  -&gt; verdict TLE
  RLIMIT_FSIZE = 64 KB  (output file)                             -&gt; verdict OLE
  RLIMIT_NOFILE = 64,  RLIMIT_STACK = 256 MB (deep recursion in C++ needs it)
wall-clock watchdog = 3 x CPU limit  # catches sleep() and blocking reads
network: no NIC in the microVM (or an empty netns with only lo)</pre>
<ul>
<li><strong>זמן CPU ולא זמן קיר</strong> לקביעת התוצאה: זמן קיר רועש כשיש תחרות על משאבים. קוראים את usage_usec מ-<code>cpu.stat</code> של ה-cgroup. מצמידים כל sandbox ל-core ייעודי (cpuset) ומכבים SMT siblings או turbo בשרתי ה-judge, אם המדידות צריכות להיות ברות השוואה.</li>
<li><strong>זיכרון</strong>: השיא מ-<code>memory.peak</code>; מבדילים בין OOM kill (MLE) לבין segfault (RE) לפי <code>memory.events</code>.</li>
<li><strong>דיסק</strong>: tmpfs עם תקרת גודל, כך שכתיבה של 100 GB נכשלת מהר.</li>
<li><strong>בלי רשת</strong> חוסם pools של כריית מטבעות, הוצאה של טסטים נסתרים, ושימוש בנו כמקור ל-DDoS.</li>
</ul>`
      }
    },
    {
      h: { en: "Warm pools and the execution flow inside a sandbox", he: "Warm pools ומהלך ההרצה בתוך sandbox" },
      body: {
        en: `<p>A per-language <strong>warm pool</strong> keeps sandboxes booted with the toolchain loaded (JVM started, Python interpreter imported, compiler binaries in page cache). Firecracker makes this cheap: boot once, take a memory snapshot, and restore clones from it in milliseconds.</p>
<ol>
<li>The agent takes a ready sandbox for the language and injects the code + a read-only mount of the test set (by hash) via vsock or a block device.</li>
<li>Compile with its own limits (e.g. 10 s, 1 GB). Compile Error returns immediately.</li>
<li>For each test: a small in-sandbox runner forks the binary with stdin from the test file, stdout to a capped file, measures CPU/memory, compares with the expected output (exact, token-wise, float epsilon, or a problem-specific checker that runs in its own sandbox). Stop at the first failure for submit mode.</li>
<li>Report progress every N tests; return the verdict.</li>
<li><strong>Destroy the sandbox.</strong> Never reuse it for another user, even if it looks clean: a previous run could have left a background process, a modified file or poisoned cache. Reuse across tests of the same submission is fine.</li>
</ol>
<p>The pool manager refills asynchronously and sizes each language's pool by its recent demand (C++ and Python dominate; Haskell gets 2 warm slots and a cold-start penalty).</p>`,
        he: `<p><strong>Warm pool</strong> לכל שפה מחזיק sandboxes שכבר עלו עם ה-toolchain טעון (JVM שכבר רץ, interpreter של Python שכבר עשה import, קבצי הקומפיילר ב-page cache). Firecracker הופך את זה לזול: מעלים פעם אחת, לוקחים snapshot של הזיכרון, ומשחזרים ממנו עותקים באלפיות שנייה.</p>
<ol>
<li>ה-agent לוקח sandbox מוכן לשפה ומזריק את הקוד ו-mount לקריאה בלבד של סט הטסטים (לפי hash), דרך vsock או block device.</li>
<li>קומפילציה עם מגבלות משלה (למשל 10 שניות, 1 GB). Compile Error חוזר מיד.</li>
<li>לכל טסט: runner קטן בתוך ה-sandbox עושה fork לבינארי, עם stdin מקובץ הטסט ו-stdout לקובץ עם תקרה, מודד CPU וזיכרון, ומשווה לפלט הצפוי (התאמה מדויקת, לפי tokens, עם epsilon ל-float, או checker ייעודי לבעיה שרץ ב-sandbox משלו). במצב submit עוצרים בכישלון הראשון.</li>
<li>מדווחים התקדמות כל N טסטים ומחזירים את התוצאה.</li>
<li><strong>הורסים את ה-sandbox.</strong> אף פעם לא משתמשים בו שוב למשתמש אחר, גם אם הוא נראה נקי: הרצה קודמת יכלה להשאיר תהליך ברקע, קובץ ששונה או cache מורעל. שימוש חוזר בין טסטים של אותו submission זה בסדר.</li>
</ol>
<p>מנהל ה-pool ממלא מחדש באופן אסינכרוני ומגדיר את גודל ה-pool של כל שפה לפי הביקוש האחרון (C++ ו-Python שולטות; Haskell מקבלת 2 מקומות חמים ועונש של cold start).</p>`
      }
    },
    {
      h: { en: "Queueing, fairness and contest spikes", he: "תורים, הוגנות וקפיצות של תחרויות" },
      body: {
        en: `<ul>
<li><strong>Priority queues</strong>: contest submissions &gt; normal &gt; custom 'Run' &gt; rejudges and plagiarism batch jobs. Workers pull from the highest non-empty lane, with a small guaranteed share for lower lanes so they never starve.</li>
<li><strong>Fair share per user</strong>: at most 2 submissions in flight per user, and a token bucket (e.g. 10 per minute). Without it, one script submitting 1,000 times fills the queue. Implement as per-user sub-queues with round-robin, the same idea as per-endpoint queues in webhook delivery.</li>
<li><strong>Contest pre-scaling</strong>: contests are scheduled, so scale the worker fleet 30 minutes before (spot/preemptible instances are fine: a preempted job simply goes back to the queue) and pre-warm pools for the contest's problems and popular languages. Pre-fetch the contest's test sets to every host.</li>
<li><strong>Backpressure</strong>: when queue age exceeds a target, show an honest ETA and slow down custom 'Run' (or disable it) to protect real submissions. Never drop accepted submissions; they are durable in the queue (ack after the verdict is written, visibility timeout ~2x max job time).</li>
<li><strong>At-least-once</strong> execution is safe because judging is deterministic and idempotent: if a worker dies mid-run, another runs the same job and writes the same verdict (keyed by submission_id).</li>
</ul>`,
        he: `<ul>
<li><strong>תורי עדיפות</strong>: submissions של תחרות קודמים לרגילים, רגילים ל-'Run' עם קלט מותאם, וזה ל-rejudges ול-jobs של בדיקת העתקות. ה-workers מושכים מהנתיב הכי גבוה שלא ריק, עם נתח קטן מובטח לנתיבים הנמוכים כדי שאף פעם לא ירעבו.</li>
<li><strong>חלק הוגן לכל משתמש</strong>: לכל היותר 2 submissions באוויר לכל משתמש, ו-token bucket (למשל 10 לדקה). בלי זה, סקריפט אחד ששולח 1,000 פעמים ממלא את התור. מממשים כתתי-תורים לכל משתמש עם round-robin, אותו רעיון כמו תור לכל endpoint ב-webhook delivery.</li>
<li><strong>הגדלה מראש לתחרות</strong>: תחרויות מתוזמנות, אז מגדילים את ה-fleet של ה-workers חצי שעה לפני (מכונות spot או preemptible מתאימות: job שנקטע פשוט חוזר לתור), ומחממים pools לבעיות של התחרות ולשפות הפופולריות. מורידים מראש את סטי הטסטים של התחרות לכל שרת.</li>
<li><strong>Backpressure</strong>: כשגיל התור עובר יעד, מציגים ETA כנה ומאטים את ה-'Run' עם קלט מותאם (או מכבים אותו) כדי להגן על submissions אמיתיים. אף פעם לא זורקים submissions שהתקבלו; הם durable בתור (ack אחרי שהתוצאה נכתבה, ו-visibility timeout של בערך פי 2 מזמן ה-job המקסימלי).</li>
<li><strong>הרצה at-least-once</strong> בטוחה, כי השיפוט דטרמיניסטי ו-idempotent: אם worker מת באמצע, worker אחר מריץ את אותו job וכותב את אותה תוצאה (לפי submission_id).</li>
</ul>`
      }
    },
    {
      h: { en: "Abuse: fork bombs, mining, escapes and leaking hidden tests", he: "ניצול לרעה: fork bombs, כרייה, בריחות והדלפת טסטים נסתרים" },
      body: {
        en: `<ul>
<li><strong>Fork bomb</strong> (<code>:(){ :|:&amp; };:</code> or <code>while(1) fork();</code>): stopped by <code>pids.max</code>; the sandbox is killed and destroyed. Verdict RE.</li>
<li><strong>Crypto mining / long jobs</strong>: no network means no pool to submit shares to, and the CPU limit + wall-clock watchdog kill it in seconds. On a notebook product with network access, egress goes through an allow-list proxy and CPU-heavy patterns are flagged.</li>
<li><strong>Escape attempts</strong>: the VM boundary + seccomp + unprivileged user make a single bug insufficient. Keep host kernels and Firecracker patched, run the agent outside the guest, and alert on anomalies (seccomp violations logged via audit, unexpected syscalls, a guest kernel panic).</li>
<li><strong>Stealing hidden tests</strong>: tests are mounted per submission, read-only, only for that problem. The classic leak is a side channel: printing test input into stderr, or encoding it into runtime/verdict differences across many submissions. Mitigate: never show stdout/stderr for hidden tests, show only the first failing test index, rate limit submissions, and detect accounts with suspicious submission patterns.</li>
<li><strong>Resource exhaustion of the host</strong>: huge output (capped), huge files (tmpfs cap), memory (cgroup), and kernel memory via many small objects (pids and nofile caps limit it).</li>
</ul>`,
        he: `<ul>
<li><strong>Fork bomb</strong> (<code>:(){ :|:&amp; };:</code> או <code>while(1) fork();</code>): נעצר על ידי <code>pids.max</code>; ה-sandbox נהרג ונהרס. התוצאה RE.</li>
<li><strong>כריית מטבעות ו-jobs ארוכים</strong>: בלי רשת אין pool לשלוח אליו תוצאות, ומגבלת ה-CPU וה-watchdog של זמן הקיר הורגים את זה תוך שניות. במוצר notebooks עם גישה לרשת, ה-egress עובר דרך proxy עם allow-list, ודפוסים כבדי CPU מסומנים.</li>
<li><strong>ניסיונות בריחה</strong>: גבול ה-VM, ה-seccomp והמשתמש בלי ההרשאות גורמים לכך שבאג אחד לא מספיק. שומרים על ה-kernels של ה-host ועל Firecracker מעודכנים, מריצים את ה-agent מחוץ ל-guest, ומתריעים על חריגות (הפרות seccomp שנרשמות ב-audit, syscalls לא צפויים, kernel panic ב-guest).</li>
<li><strong>גניבת טסטים נסתרים</strong>: הטסטים עושים mount לכל submission, לקריאה בלבד, ורק לבעיה הזו. הדליפה הקלאסית היא side channel: הדפסה של קלט הטסט ל-stderr, או קידוד שלו בהבדלים של זמן ריצה או תוצאה לאורך הרבה submissions. מה עושים: לא מציגים אף פעם stdout או stderr של טסטים נסתרים, מציגים רק את מספר הטסט הראשון שנכשל, מגבילים קצב submissions, ומזהים חשבונות עם דפוסי שליחה חשודים.</li>
<li><strong>מיצוי משאבים של ה-host</strong>: פלט ענק (יש תקרה), קבצים ענקיים (תקרה על ה-tmpfs), זיכרון (cgroup), וזיכרון של ה-kernel דרך הרבה אובייקטים קטנים (תקרות pids ו-nofile מגבילות את זה).</li>
</ul>`
      }
    }
  ],
  tradeoffs: [
    { en: "Firecracker/Kata vs gVisor vs containers: stronger isolation costs startup time and needs KVM; containers are fastest but a kernel bug is a full breach.", he: "Firecracker/Kata מול gVisor מול containers: בידוד חזק יותר עולה בזמן עלייה ודורש KVM; containers הכי מהירים, אבל באג ב-kernel הוא פריצה מלאה." },
    { en: "One sandbox per submission (not per test): amortizes startup across ~100 tests; the price is that tests of one submission share a boundary (acceptable, same author).", he: "Sandbox אחד לכל submission (ולא לכל טסט): מפזר את עלות העלייה על כ-100 טסטים; המחיר הוא שטסטים של אותו submission חולקים גבול (מקובל, זה אותו כותב)." },
    { en: "Dedicated pinned cores give reproducible timing for 'beats X%' but waste capacity; shared cores pack more sandboxes but make runtime noisy.", he: "Cores ייעודיים ומוצמדים נותנים מדידת זמן חוזרת בשביל 'עדיף על X%', אבל מבזבזים קיבולת; cores משותפים דוחסים יותר sandboxes, אבל הופכים את זמן הריצה לרועש." },
    { en: "Large warm pools cut latency but cost idle memory; size per language from demand and accept cold starts for rare languages.", he: "Warm pools גדולים מורידים latency אבל עולים בזיכרון שעומד בטל; מגדירים גודל לכל שפה לפי הביקוש, ומקבלים cold starts לשפות נדירות." }
  ],
  followUps: [
    { q: { en: "A popular problem turns out to have a wrong expected output in test 57, and 40k submissions were judged during the contest. What do you do?", he: "מתברר שבבעיה פופולרית יש פלט צפוי שגוי בטסט 57, ו-40k submissions נשפטו בזמן התחרות. מה עושים?" },
      a: { en: "Fix the test set (a new content hash), then enqueue a rejudge of all affected submissions in the low-priority lane, after the contest traffic. Because judging is deterministic and keyed by submission_id + test set hash, rejudging is just re-running jobs; store both verdicts and recompute the scoreboard from the new ones. Freeze the scoreboard and announce it while rejudging.", he: "מתקנים את סט הטסטים (content hash חדש), ואז מכניסים rejudge של כל ה-submissions שהושפעו לנתיב בעדיפות נמוכה, אחרי התנועה של התחרות. מאחר שהשיפוט דטרמיניסטי ומזוהה לפי submission_id ועוד ה-hash של סט הטסטים, rejudge הוא פשוט הרצה מחדש של jobs; שומרים את שתי התוצאות ומחשבים מחדש את טבלת הניקוד מהחדשות. בזמן ה-rejudge מקפיאים את הטבלה ומודיעים על זה." } },
    { q: { en: "The notebook product needs pip install and internet access. How does the design change?", he: "מוצר ה-notebooks צריך pip install וגישה לאינטרנט. איך התכנון משתנה?" },
      a: { en: "The sandbox becomes long-lived (a session of minutes to hours) with a persistent volume, so per-tenant VMs replace per-submission ones. Network goes through an egress proxy with an allow-list (package indexes, approved hosts), per-tenant bandwidth limits and abuse detection (mining pools, port scans, spam). Idle sessions are snapshotted and suspended to free capacity. The isolation boundary must still be a VM, because the code is just as untrusted.", he: "ה-sandbox הופך לארוך חיים (session של דקות עד שעות) עם volume קבוע, כך ש-VMs לכל tenant מחליפים VMs לכל submission. הרשת עוברת דרך egress proxy עם allow-list (אינדקסים של חבילות, hosts מאושרים), מגבלות bandwidth לכל tenant וזיהוי ניצול לרעה (pools של כרייה, סריקות פורטים, spam). Sessions לא פעילים נשמרים ב-snapshot ומושהים כדי לפנות קיבולת. גבול הבידוד עדיין חייב להיות VM, כי הקוד לא מהימן באותה מידה." } },
    { q: { en: "Users complain the same solution gets 48 ms one time and 95 ms the next. Why, and how do you fix it?", he: "משתמשים מתלוננים שאותו פתרון מקבל 48 ms פעם אחת ו-95 ms בפעם הבאה. למה, ואיך מתקנים?" },
      a: { en: "Noisy neighbors sharing L3 cache and memory bandwidth, SMT siblings, CPU frequency boost varying with temperature and load, and cold page cache for test files. Fixes: measure CPU time not wall time, pin sandboxes to dedicated physical cores with SMT off, fix CPU frequency, warm the test data, run timing-sensitive tests a few times and take the minimum, and display runtime in buckets rather than exact milliseconds.", he: "שכנים רועשים שחולקים L3 cache ו-bandwidth של זיכרון, SMT siblings, תדר CPU שמשתנה לפי חום ועומס, ו-page cache קר לקבצי הטסטים. תיקונים: למדוד זמן CPU ולא זמן קיר, להצמיד sandboxes ל-cores פיזיים ייעודיים עם SMT כבוי, לקבע את תדר ה-CPU, לחמם את נתוני הטסטים, להריץ טסטים רגישים לזמן כמה פעמים ולקחת את המינימום, ולהציג זמן ריצה בטווחים במקום באלפיות שנייה מדויקות." } }
  ],
  related: ["container-internals", "linux-cgroups-v2", "linux-namespaces-hands-on", "container-runtimes-oci", "pr-tenant-isolation-deep", "faas-vs-container-serverless", "pr-queue-kinds", "ai-agent-runtime"]
});

/* ------------------------------------------------------------------ */
window.INFRA.designs.push({
  id: "sd-email-service", icon: "📧", level: 3,
  title: { en: "Design an Email Service (Gmail-like)", he: "תכנון שירות מייל (בסגנון Gmail)" },
  prompt: {
    en: "Design a consumer email service for 1B users: receive mail from the internet, filter spam, store mailboxes, let users read, search and organize threads on web and mobile, and send mail that actually lands in inboxes.",
    he: "תתכנן שירות מייל לצרכנים עם 1B משתמשים: לקבל מיילים מהאינטרנט, לסנן spam, לשמור תיבות דואר, לאפשר למשתמשים לקרוא, לחפש ולארגן שרשורים ב-web ובמובייל, ולשלוח מיילים שבאמת מגיעים ל-inbox."
  },
  clarify: [
    { en: "Scale: users, mail received and sent per day? (assume 1B users, ~300B inbound messages/day of which ~50-85% is spam or junk, ~10B outbound/day)", he: "Scale: כמה משתמשים, כמה מיילים נכנסים ויוצאים ביום? (נניח 1B משתמשים, כ-300B הודעות נכנסות ביום שמתוכן כ-50-85% הן spam או זבל, וכ-10B יוצאות ביום)" },
    { en: "Storage quota per user and retention? (assume 15 GB free, messages kept until deleted, trash purged after 30 days)", he: "מה מכסת האחסון לכל משתמש ומה מדיניות השמירה? (נניח 15 GB בחינם, הודעות נשמרות עד שנמחקות, והאשפה מתרוקנת אחרי 30 יום)" },
    { en: "Protocols: only our web/mobile API, or also IMAP/POP3/SMTP submission for third-party clients?", he: "פרוטוקולים: רק ה-API שלנו ל-web ולמובייל, או גם IMAP/POP3 ו-SMTP submission ללקוחות צד שלישי?" },
    { en: "Search expectations: full-text over the whole mailbox including attachments, results in under ~500 ms?", he: "מה הציפייה מהחיפוש: full-text על כל התיבה כולל קבצים מצורפים, עם תוצאות תוך פחות מכ-500 ms?" },
    { en: "Consistency: after I send or archive, must every device see it immediately? (yes for my own actions: read-your-writes)", he: "Consistency: אחרי ששלחתי או העברתי לארכיון, כל מכשיר חייב לראות את זה מיד? (כן לפעולות שלי: read-your-writes)" }
  ],
  functional: [
    { en: "Receive mail from any internet server via SMTP, classify spam/phishing/malware, and deliver to the right mailbox folder or label.", he: "לקבל מייל מכל שרת באינטרנט ב-SMTP, לסווג spam, phishing ו-malware, ולמסור לתיקייה או ל-label הנכונים בתיבה." },
    { en: "List, read, label, archive, delete; group messages into conversations (threads).", he: "להציג רשימה, לקרוא, לסמן ב-label, להעביר לארכיון ולמחוק; לקבץ הודעות לשיחות (threads)." },
    { en: "Full-text search over subject, body, participants and attachment text, with filters (from:, has:attachment, before:).", he: "חיפוש full-text בנושא, בגוף ההודעה, במשתתפים ובטקסט של קבצים מצורפים, עם filters (from:, has:attachment, before:)." },
    { en: "Compose and send with attachments up to 25 MB; outbound mail authenticated with SPF/DKIM/DMARC.", he: "לכתוב ולשלוח עם קבצים מצורפים עד 25 MB; מיילים יוצאים מאומתים עם SPF/DKIM/DMARC." },
    { en: "Push new-mail notifications to devices; incremental sync for mobile clients.", he: "לדחוף התראות על מייל חדש למכשירים; סנכרון מצטבר ללקוחות מובייל." }
  ],
  nonFunctional: [
    { en: "Durability: an accepted message (SMTP 250 OK) is never lost; 11 nines for stored mail.", he: "Durability: הודעה שהתקבלה (SMTP 250 OK) לעולם לא הולכת לאיבוד; 11 תשיעיות למייל שמור." },
    { en: "Availability 99.9%+ for reading; inbound SMTP can tolerate short outages because senders retry for up to days.", he: "זמינות של 99.9% ומעלה לקריאה; קבלת SMTP יכולה לסבול הפסקות קצרות, כי שרתים שולחים עושים retry עד כמה ימים." },
    { en: "Inbox list p99 under 200 ms; search under 500 ms; new mail visible within seconds of acceptance.", he: "רשימת ה-inbox ב-p99 מתחת ל-200 ms; חיפוש מתחת ל-500 ms; מייל חדש מופיע תוך שניות מהקבלה." },
    { en: "Strict per-user isolation and encryption at rest; no user can ever see another's mail.", he: "בידוד קשיח בין משתמשים והצפנה at rest; אף משתמש לא יכול לראות אף פעם מייל של מישהו אחר." }
  ],
  estimates: {
    en: `<p><strong>Inbound:</strong> 300B SMTP messages/day ≈ <strong>3.5M/s</strong> average. Most are rejected cheaply at connection time (IP reputation, no valid recipient, failed auth), so only ~30-50% reach full content scanning and ~25% get stored ≈ 75B stored messages/day ≈ <strong>870k stored msgs/s</strong>.</p>
<p><strong>Storage:</strong> average stored message ~75 KB (body ~10-20 KB, attachments dominate). 75B × 75 KB ≈ <strong>5.6 PB/day</strong> raw. Dedup of attachments (same newsletter image or PDF sent to a million users) and compression cut that by ~2-3x. Total mail at rest: 1B users × ~2-3 GB average used ≈ <strong>2-3 EB</strong> logical, stored with erasure coding (~1.5x) rather than 3x replication.</p>
<p><strong>Metadata:</strong> per message ~1 KB (ids, headers, labels, thread id, flags) → 75 TB/day of new metadata; billions of rows per day, sharded by user.</p>
<p><strong>Reads:</strong> 1B users, ~300M DAU, ~20 inbox opens/day ≈ 6B list calls/day ≈ <strong>70k/s</strong> average, ~200k/s peak. Each list = one shard, one indexed range scan of ~50 rows. Search ~1B queries/day ≈ 12k/s.</p>
<p><strong>Search index:</strong> an inverted index is ~20-30% of the text size; on ~200 PB of extracted text that is ~50 PB of index, which is why the index is per user and mostly on disk, loaded on demand.</p>
<p><strong>Outbound:</strong> 10B/day ≈ 115k/s average, delivered to millions of other mail servers, each with its own rate limits.</p>`,
    he: `<p><strong>נכנס:</strong> 300B הודעות SMTP ביום ≈ <strong>3.5M לשנייה</strong> בממוצע. רובן נדחות בזול כבר בשלב החיבור (מוניטין IP, אין נמען תקין, אימות שנכשל), כך שרק כ-30-50% מגיעות לסריקת תוכן מלאה, ורק כ-25% נשמרות ≈ 75B הודעות נשמרות ביום ≈ <strong>870k הודעות נשמרות לשנייה</strong>.</p>
<p><strong>אחסון:</strong> הודעה שמורה ממוצעת כ-75 KB (הגוף כ-10-20 KB, הקבצים המצורפים הם רוב הנפח). 75B × 75 KB ≈ <strong>5.6 PB ביום</strong> גולמי. Dedup של קבצים מצורפים (אותה תמונה של ניוזלטר או אותו PDF שנשלחו למיליון משתמשים) ודחיסה מקטינים את זה בערך פי 2-3. סך המייל באחסון: 1B משתמשים × שימוש ממוצע של כ-2-3 GB ≈ <strong>2-3 EB</strong> לוגי, שנשמר עם erasure coding (כ-1.5x) ולא עם שכפול פי 3.</p>
<p><strong>Metadata:</strong> כ-1 KB להודעה (מזהים, headers, labels, מזהה thread, דגלים) ← 75 TB ביום של metadata חדש; מיליארדי שורות ביום, עם sharding לפי משתמש.</p>
<p><strong>קריאות:</strong> 1B משתמשים, כ-300M DAU, כ-20 פתיחות inbox ביום ≈ 6B קריאות רשימה ביום ≈ <strong>70k לשנייה</strong> בממוצע, כ-200k לשנייה ב-peak. כל רשימה = shard אחד, סריקת טווח אחת באינדקס של כ-50 שורות. חיפוש: כ-1B שאילתות ביום ≈ 12k לשנייה.</p>
<p><strong>אינדקס החיפוש:</strong> inverted index הוא כ-20-30% מגודל הטקסט; על כ-200 PB של טקסט שחולץ זה כ-50 PB של אינדקס, ולכן האינדקס הוא לכל משתמש ויושב בעיקר על דיסק, ונטען לפי דרישה.</p>
<p><strong>יוצא:</strong> 10B ביום ≈ 115k לשנייה בממוצע, שנמסרים למיליוני שרתי מייל אחרים, ולכל אחד יש rate limits משלו.</p>`
  },
  api: `# Client API (HTTPS / JSON; IMAP gateway translates to the same internal calls)
GET  /v1/threads?label=INBOX&page_token=..&limit=50
     -> {threads:[{thread_id, snippet, participants, last_ts, unread, labels}], next_page_token}
GET  /v1/threads/{thread_id}   -> {messages:[{msg_id, from, to, date, body_html_ref, attachments:[..]}]}
POST /v1/messages:modify {msg_ids:[..], add_labels:["Work"], remove_labels:["INBOX"]}
GET  /v1/search?q=from:alice has:attachment invoice before:2026/06/01
POST /v1/attachments:upload  -> {upload_url (presigned), attachment_id}
POST /v1/messages:send {to, cc, subject, body, attachment_ids, in_reply_to}  Idempotency-Key: ..
     -> 202 {msg_id, status:"QUEUED"}
GET  /v1/history?start_history_id=88123   -> {changes:[{type:"added", msg_id}, {type:"labels", ..}], history_id}

# Inbound from the internet: SMTP on port 25 (STARTTLS), MX records -> anycast / regional MTAs
# Outbound: our MTAs -> recipient MX, DKIM-signed, from IP pools with warm reputation`,
  dataModel: `Sharded by user_id (Bigtable/Cassandra-style wide rows or a sharded SQL), one user = one shard:
  messages(user_id, msg_id, thread_id, internal_date, from, to, subject, snippet,
           size, body_blob_ref, attachment_refs[], flags: unread|starred, spam_score)
    PK (user_id, msg_id)
  labels_index(user_id, label_id, internal_date DESC, msg_id)   -- inbox list = range scan
  threads(user_id, thread_id, last_date, msg_ids[], subject_norm)
  history(user_id, history_id, change)                           -- incremental sync, kept ~30 days
Blob store (content-addressed, erasure-coded):
  blob(sha256 -> encrypted bytes, refcount)        -- bodies and attachments; dedup across users
Search: per-user inverted index segments (term -> msg_ids), on disk, cached when active
Outbound queue: (msg_id, recipient_domain, next_attempt_at, attempts, last_smtp_reply)`,
  diagram: `  Internet MTAs                                                     Web / mobile / IMAP clients
       | SMTP :25 (MX)                                                        | HTTPS
  +----v------------------+   reject early: IP reputation, RBLs,     +-------v---------+
  | Inbound MTA fleet      |   rate limit per IP, recipient check,    |  API gateway    |
  | (anycast/regional LBs) |   SPF / DKIM / DMARC verify               +-------+---------+
  +----+------------------+                                                  |
       | spool to durable queue BEFORE replying 250 OK                       v
  +----v------------------+     +------------------+               +------------------+
  | Durable inbound queue  |---->| Spam / phishing  |               | Mailbox service  |<--+
  | (replicated log)       |     | ML + AV scanning |               | (routes by user) |   |
  +-----------------------+     +--------+---------+               +--+-----+------+--+   |
                                         | verdict + labels             |     |      |      |
                                +--------v---------+   write blobs      |     |      |      |
                                | Delivery writer  |----> Blob store <--+     |      |      |
                                | (rules, filters, |      (EC, dedup)         |      |      |
                                |  thread assign)  |----> Metadata shards <---+      |      |
                                +--------+---------+      (by user_id)               |      |
                                         |  async                                    |      |
                                         +--> Indexer -> per-user search index <-----+      |
                                         +--> Push notifier (APNs/FCM) / history log        |
  Compose -> Outbound queue -> Outbound MTAs (DKIM sign, IP pools, per-domain throttles) ----+
                                   | bounces / DSNs / feedback loops -> reputation system`,
  deepDives: [
    {
      h: { en: "Inbound SMTP: accept durably, reject early", he: "SMTP נכנס: לקבל באופן durable, לדחות מוקדם" },
      body: {
        en: `<p>SMTP mechanics (MX lookup, the dialog, SPF/DKIM/DMARC) are covered in the email lesson; here the design questions are scale and durability.</p>
<ul>
<li><strong>Reject as early as possible</strong>, because each stage is 10-100x more expensive than the previous one. At TCP connect: IP reputation and DNS blocklists (drop known botnets before TLS). At <code>RCPT TO</code>: does the mailbox exist and is it over quota? Reply <code>550</code> and never accept the body. At <code>DATA</code> end: SPF/DKIM/DMARC results and the fast spam model. Rejecting at SMTP time (5xx) instead of accepting and dropping also avoids backscatter.</li>
<li><strong>The 250 OK contract</strong>: once we reply <code>250 OK</code>, the sender deletes its copy, so the message must already be durable: write it to a replicated queue (e.g. 3 replicas across zones, acked) <em>before</em> replying. If our pipeline is down, reply <code>451</code> (temporary) and the sender will retry for up to ~5 days. Inbound SMTP is naturally backpressure-friendly.</li>
<li><strong>Greylisting and tarpitting</strong> for suspicious senders: temporary failure on first contact; real MTAs retry, many spam bots don't.</li>
<li>Large messages (up to ~50 MB with encoding overhead): stream to the blob store while receiving, keep only a reference in the queue.</li>
</ul>`,
        he: `<p>המכניקה של SMTP (חיפוש MX, הדיאלוג, SPF/DKIM/DMARC) מוסברת בשיעור על מייל; כאן שאלות התכנון הן scale ו-durability.</p>
<ul>
<li><strong>לדחות כמה שיותר מוקדם</strong>, כי כל שלב יקר פי 10-100 מהשלב שלפניו. ב-TCP connect: מוניטין IP ורשימות חסימה ב-DNS (זורקים botnets מוכרים לפני TLS). ב-<code>RCPT TO</code>: התיבה קיימת והיא לא מעבר למכסה? עונים <code>550</code> ולא מקבלים את הגוף בכלל. בסוף ה-<code>DATA</code>: תוצאות SPF/DKIM/DMARC ומודל ה-spam המהיר. דחייה בזמן ה-SMTP (5xx) במקום לקבל ולזרוק גם מונעת backscatter.</li>
<li><strong>החוזה של 250 OK</strong>: ברגע שעונים <code>250 OK</code>, השולח מוחק את העותק שלו, ולכן ההודעה חייבת להיות כבר durable: כותבים אותה לתור משוכפל (למשל 3 replicas בכמה zones, עם ack) <em>לפני</em> שעונים. אם ה-pipeline שלנו למטה, עונים <code>451</code> (זמני) והשולח ינסה שוב עד כ-5 ימים. SMTP נכנס תומך באופן טבעי ב-backpressure.</li>
<li><strong>Greylisting ו-tarpitting</strong> לשולחים חשודים: כישלון זמני במגע הראשון; שרתי מייל אמיתיים מנסים שוב, והרבה bots של spam לא.</li>
<li>הודעות גדולות (עד כ-50 MB עם ה-overhead של הקידוד): מזרימים ל-blob store תוך כדי הקבלה, ובתור שומרים רק reference.</li>
</ul>`
      }
    },
    {
      h: { en: "Spam and phishing filtering pipeline", he: "Pipeline לסינון spam ו-phishing" },
      body: {
        en: `<p>Layered, cheapest first:</p>
<ol>
<li><strong>Connection signals</strong>: sender IP and /24 reputation, ASN, reverse DNS, TLS, sending rate, new-IP penalty.</li>
<li><strong>Authentication</strong>: SPF pass/fail, DKIM valid for which domain, DMARC alignment and policy (<code>p=reject</code> means reject). Unauthenticated mail claiming to be a bank domain is phishing by definition.</li>
<li><strong>Domain reputation</strong>: per authenticated domain (DKIM <code>d=</code>), built from user actions over time: "report spam", "not spam", opens, replies.</li>
<li><strong>Content ML</strong>: text and URL features, attachment types, lookalike domains, and URL reputation (links are also re-checked at click time, because they turn malicious after delivery).</li>
<li><strong>Malware scanning</strong> of attachments in a sandbox; risky types (executables, macro-enabled docs) blocked or warned.</li>
<li><strong>Per-user personalization</strong>: one user's newsletter is another's spam; user filters and past actions adjust the final decision.</li>
</ol>
<p>Output is a score and a destination (inbox, a category tab, spam, quarantine, reject). User feedback flows back as training data within hours, because spam campaigns change daily. Precision matters more than recall: a legitimate invoice in spam costs more trust than one spam in the inbox.</p>`,
        he: `<p>בשכבות, מהזולה ליקרה:</p>
<ol>
<li><strong>סיגנלים של החיבור</strong>: מוניטין של ה-IP השולח ושל ה-/24 שלו, ASN, reverse DNS, TLS, קצב השליחה, ועונש ל-IP חדש.</li>
<li><strong>אימות</strong>: SPF עבר או נכשל, DKIM תקף ולאיזה domain, יישור ומדיניות של DMARC (<code>p=reject</code> אומר לדחות). מייל לא מאומת שטוען שהוא מ-domain של בנק הוא phishing בהגדרה.</li>
<li><strong>מוניטין של domain</strong>: לכל domain מאומת (ה-<code>d=</code> של DKIM), שנבנה לאורך זמן מפעולות של משתמשים: "דווח כ-spam", "לא spam", פתיחות ותשובות.</li>
<li><strong>ML על התוכן</strong>: מאפיינים של הטקסט ושל ה-URLs, סוגי קבצים מצורפים, domains שמתחזים לאחרים, ומוניטין של URLs (הקישורים נבדקים שוב גם בזמן הלחיצה, כי הם הופכים לזדוניים אחרי המסירה).</li>
<li><strong>סריקת malware</strong> לקבצים מצורפים ב-sandbox; סוגים מסוכנים (קבצי הרצה, מסמכים עם macros) נחסמים או מקבלים אזהרה.</li>
<li><strong>התאמה אישית</strong>: הניוזלטר של משתמש אחד הוא spam של משתמש אחר; ה-filters של המשתמש והפעולות הקודמות שלו מכווננים את ההחלטה הסופית.</li>
</ol>
<p>הפלט הוא ציון ויעד (inbox, טאב של קטגוריה, spam, הסגר, דחייה). הפידבק של המשתמשים חוזר כנתוני אימון תוך שעות, כי קמפיינים של spam משתנים כל יום. Precision חשוב יותר מ-recall: חשבונית לגיטימית שנפלה ל-spam עולה יותר אמון מהודעת spam אחת ב-inbox.</p>`
      }
    },
    {
      h: { en: "Mailbox storage: shard by user, blobs separate, threads and labels", he: "אחסון תיבות: sharding לפי משתמש, blobs בנפרד, threads ו-labels" },
      body: {
        en: `<p>Almost every query is scoped to one user ("my inbox", "search my mail"), so <strong>user_id is the shard key</strong>: one user's metadata lives on one shard (plus replicas), every list or search touches exactly one shard, and there are no cross-shard joins. Shards are small units (~thousands of users each) so they can be moved to rebalance; a directory service maps user → shard.</p>
<ul>
<li><strong>Metadata vs content</strong>: rows hold headers, labels, flags and a pointer; bodies and attachments live in a content-addressed blob store (erasure coded, encrypted). Metadata stays small enough for SSD; blobs can go to cheaper tiers when old.</li>
<li><strong>Labels, not folders</strong>: a message has a set of labels (INBOX, Work, STARRED). The inbox view is a range scan on <code>labels_index(user, INBOX, date DESC)</code>. Archive = remove the INBOX label. Each label change updates the index rows and appends to <code>history</code> in the same shard transaction.</li>
<li><strong>Threading</strong>: assign a thread from <code>In-Reply-To</code> / <code>References</code> headers (RFC 5322); if missing, fall back to normalized subject ("Re: ", "Fwd: " stripped) + overlapping participants within a time window. Thread assignment is per user (my copy of a conversation may differ from yours).</li>
<li><strong>Attachment dedup</strong>: hash the attachment; if the blob exists, increment a refcount. A newsletter sent to 10M users stores its images once. Per-user encryption keys conflict with cross-user dedup, so dedup is often limited to content that arrived identically to many users, or done within a tenant.</li>
<li><strong>Multi-device sync</strong>: the <code>history</code> log gives each change a monotonically increasing <code>history_id</code> per user; mobile clients ask "changes since 88123" instead of re-listing. Push (APNs/FCM) only says "something changed"; the client then syncs.</li>
</ul>`,
        he: `<p>כמעט כל שאילתה מוגבלת למשתמש אחד ("ה-inbox שלי", "חפש במייל שלי"), ולכן <strong>user_id הוא ה-shard key</strong>: ה-metadata של משתמש אחד יושב על shard אחד (ועוד replicas), כל רשימה או חיפוש נוגעים ב-shard אחד בדיוק, ואין joins בין shards. ה-shards הם יחידות קטנות (כמה אלפי משתמשים כל אחד), כך שאפשר להזיז אותם כדי לאזן; directory service ממפה משתמש ל-shard.</p>
<ul>
<li><strong>Metadata מול תוכן</strong>: השורות מחזיקות headers, labels, דגלים ומצביע; גוף ההודעה והקבצים המצורפים יושבים ב-blob store לפי content hash (עם erasure coding והצפנה). ה-metadata נשאר קטן מספיק ל-SSD; blobs ישנים יכולים לעבור לשכבות אחסון זולות יותר.</li>
<li><strong>Labels ולא תיקיות</strong>: להודעה יש סט של labels (INBOX, Work, STARRED). תצוגת ה-inbox היא סריקת טווח על <code>labels_index(user, INBOX, date DESC)</code>. ארכיון = הסרה של ה-label INBOX. כל שינוי label מעדכן את שורות האינדקס ומוסיף רשומה ל-<code>history</code> באותה טרנזקציה של ה-shard.</li>
<li><strong>Threading</strong>: משייכים ל-thread לפי ה-headers <code>In-Reply-To</code> ו-<code>References</code> (RFC 5322); אם הם חסרים, נופלים לנושא מנורמל (בלי "Re: " ו-"Fwd: ") ועוד חפיפה במשתתפים בתוך חלון זמן. השיוך ל-thread הוא לכל משתמש (העותק שלי של שיחה יכול להיות שונה משלך).</li>
<li><strong>Dedup לקבצים מצורפים</strong>: מחשבים hash לקובץ; אם ה-blob כבר קיים, מגדילים refcount. ניוזלטר שנשלח ל-10M משתמשים שומר את התמונות שלו פעם אחת. מפתחות הצפנה לכל משתמש מתנגשים עם dedup בין משתמשים, ולכן ה-dedup מוגבל הרבה פעמים לתוכן שהגיע זהה להרבה משתמשים, או נעשה בתוך tenant אחד.</li>
<li><strong>סנכרון בין מכשירים</strong>: ה-log של <code>history</code> נותן לכל שינוי <code>history_id</code> שעולה באופן מונוטוני לכל משתמש; לקוחות מובייל שואלים "מה השתנה מאז 88123" במקום לטעון את הרשימה מחדש. ה-push (APNs/FCM) רק אומר "משהו השתנה", ואז הלקוח מסנכרן.</li>
</ul>`
      }
    },
    {
      h: { en: "Search: a per-user inverted index", he: "חיפוש: inverted index לכל משתמש" },
      body: {
        en: `<p>A single global Elasticsearch index over exabytes of mail would be enormous, and every query would need a <code>user_id</code> filter over a shared index. Mail search is the opposite of web search: tiny corpus per user, huge number of corpora. So:</p>
<ul>
<li><strong>One index per user</strong> (or per small group of users), co-located with the user's shard. Segments are LSM-style: new mail goes into a small in-memory segment and is flushed to immutable on-disk segments that are merged in the background.</li>
<li>Indexing is <strong>asynchronous</strong>: the delivery writer emits an event; indexers extract text (HTML stripped, attachments run through text extraction, OCR for images in some tiers) and update the user's index within seconds. The UI shows new mail immediately from metadata even if search lags.</li>
<li>Most users rarely search, so their index stays cold on disk; on first query it is loaded (~tens of ms from SSD), then cached while the session is active.</li>
<li>Structured operators (<code>from:</code>, <code>label:</code>, <code>before:</code>, <code>has:attachment</code>) map to metadata fields and are intersected with full-text postings.</li>
<li>Deletes must be honored in the index too (tombstones, purged on merge), or deleted mail would still appear in results; a privacy bug.</li>
</ul>`,
        he: `<p>אינדקס Elasticsearch גלובלי אחד על exabytes של מייל היה ענק, וכל שאילתה הייתה צריכה filter של <code>user_id</code> על אינדקס משותף. חיפוש במייל הוא ההפך מחיפוש ב-web: קורפוס קטנטן לכל משתמש, ומספר עצום של קורפוסים. לכן:</p>
<ul>
<li><strong>אינדקס אחד לכל משתמש</strong> (או לקבוצה קטנה של משתמשים), שיושב ליד ה-shard של המשתמש. ה-segments בסגנון LSM: מייל חדש נכנס ל-segment קטן בזיכרון, נכתב ל-segments קבועים על הדיסק, והם מתמזגים ברקע.</li>
<li>האינדוקס <strong>אסינכרוני</strong>: ה-delivery writer מוציא event; ה-indexers מחלצים טקסט (מורידים HTML, מריצים חילוץ טקסט על קבצים מצורפים, ו-OCR לתמונות בחלק מהשכבות) ומעדכנים את האינדקס של המשתמש תוך שניות. ה-UI מציג מייל חדש מיד מתוך ה-metadata, גם אם החיפוש מפגר.</li>
<li>רוב המשתמשים מחפשים לעתים רחוקות, אז האינדקס שלהם נשאר קר על הדיסק; בשאילתה הראשונה הוא נטען (עשרות ms מ-SSD), ואז נשמר ב-cache כל עוד ה-session פעיל.</li>
<li>אופרטורים מובנים (<code>from:</code>, <code>label:</code>, <code>before:</code>, <code>has:attachment</code>) ממופים לשדות metadata, ועושים להם חיתוך עם ה-postings של ה-full-text.</li>
<li>גם באינדקס חייבים לכבד מחיקות (tombstones שמתנקים ב-merge), אחרת מייל שנמחק עדיין יופיע בתוצאות; זה באג פרטיות.</li>
</ul>`
      }
    },
    {
      h: { en: "Outbound delivery and IP reputation", he: "שליחה יוצאת ומוניטין IP" },
      body: {
        en: `<p>Sending is a giant queueing problem against millions of independent receivers, each with opaque rate limits and spam filters.</p>
<ul>
<li><strong>Per-domain queues</strong>: group recipients by destination MX; reuse SMTP connections and pipelining to big receivers; respect their throttling (<code>421</code>, <code>451 4.7.x</code>) with exponential backoff; retry temporary failures for up to ~5 days, then send a bounce (DSN) to the user.</li>
<li><strong>Authentication</strong>: DKIM-sign every message (key rotated periodically, selector in DNS), SPF includes our sending ranges, DMARC aligned. Hosted custom domains get their own DKIM keys.</li>
<li><strong>IP pools</strong>: separate pools for consumer mail, transactional mail and suspicious accounts, so one compromised account blasting spam doesn't tank the reputation of everyone's mail. New IPs are warmed gradually (hundreds, then thousands per day).</li>
<li><strong>Abuse controls</strong>: per-account sending limits (e.g. 500 recipients/day for new accounts), outbound spam scoring, and automated suspension of accounts that start sending phishing (account takeover is the main source).</li>
<li><strong>Feedback</strong>: bounces, complaint feedback loops and DMARC aggregate reports feed the reputation system.</li>
</ul>`,
        he: `<p>שליחה היא בעיית תורים ענקית מול מיליוני מקבלים בלתי תלויים, ולכל אחד rate limits ומסנני spam שלא רואים מבחוץ.</p>
<ul>
<li><strong>תור לכל domain</strong>: מקבצים נמענים לפי ה-MX של היעד; עושים שימוש חוזר בחיבורי SMTP וב-pipelining מול מקבלים גדולים; מכבדים את ה-throttling שלהם (<code>421</code>, <code>451 4.7.x</code>) עם exponential backoff; עושים retry לכישלונות זמניים עד כ-5 ימים, ואז שולחים למשתמש bounce (DSN).</li>
<li><strong>אימות</strong>: חותמים ב-DKIM על כל הודעה (המפתח מתחלף מדי פעם, וה-selector ב-DNS), ה-SPF כולל את טווחי השליחה שלנו, ו-DMARC מיושר. Domains מותאמים אישית שמתארחים אצלנו מקבלים מפתחות DKIM משלהם.</li>
<li><strong>Pools של IPs</strong>: pools נפרדים למייל של צרכנים, למייל טרנזקציוני ולחשבונות חשודים, כך שחשבון פרוץ אחד ששולח spam לא מוריד את המוניטין של המייל של כולם. IPs חדשים מחוממים בהדרגה (מאות ביום, ואחר כך אלפים).</li>
<li><strong>בקרות ניצול לרעה</strong>: מגבלות שליחה לכל חשבון (למשל 500 נמענים ביום לחשבון חדש), ציון spam ליוצא, והשעיה אוטומטית של חשבונות שמתחילים לשלוח phishing (השתלטות על חשבונות היא המקור העיקרי).</li>
<li><strong>פידבק</strong>: bounces, feedback loops של תלונות ודוחות aggregate של DMARC מזינים את מערכת המוניטין.</li>
</ul>`
      }
    }
  ],
  tradeoffs: [
    { en: "Shard by user: every common query hits one shard and isolation is natural, but huge mailboxes (shared support inboxes with 50M messages) become hot shards that need splitting by time.", he: "Sharding לפי משתמש: כל שאילתה נפוצה פוגעת ב-shard אחד והבידוד טבעי, אבל תיבות ענקיות (תיבות תמיכה משותפות עם 50M הודעות) הופכות ל-hot shards שצריך לפצל לפי זמן." },
    { en: "Per-user search index vs a global cluster: tiny independent indexes scale and isolate well, but cross-user features (admin eDiscovery over a whole company) need fan-out queries.", he: "אינדקס חיפוש לכל משתמש מול cluster גלובלי: אינדקסים קטנים ועצמאיים גדלים ומבודדים טוב, אבל פיצ'רים שחוצים משתמשים (eDiscovery של admin על כל חברה) דורשים שאילתות fan-out." },
    { en: "Erasure coding vs replication for blobs: ~1.5x instead of 3x storage at exabyte scale is a huge saving, at the cost of more CPU and slower reconstruction on failures.", he: "Erasure coding מול שכפול ל-blobs: כ-1.5x במקום 3x אחסון בסקייל של exabytes הוא חיסכון עצום, במחיר של יותר CPU ושחזור איטי יותר בתקלות." },
    { en: "Aggressive spam rejection at SMTP time saves enormous resources but risks bouncing legitimate mail; accepting into a spam folder is safer but costs storage.", he: "דחייה אגרסיבית של spam בזמן ה-SMTP חוסכת משאבים עצומים, אבל מסכנת החזרה של מייל לגיטימי; קבלה לתיקיית spam בטוחה יותר, אבל עולה באחסון." }
  ],
  followUps: [
    { q: { en: "A user deletes a message. When is it really gone, including backups, search index and deduplicated attachments?", he: "משתמש מוחק הודעה. מתי היא באמת נעלמת, כולל גיבויים, אינדקס החיפוש וקבצים מצורפים שעברו dedup?" },
      a: { en: "Delete moves it to Trash; after 30 days (or 'empty trash') the metadata row is deleted, a tombstone removes it from the search index, and the blob refcount is decremented. When the refcount reaches zero, the blob is garbage-collected after a safety delay. Backups expire on their own retention (e.g. 30-60 days). For strict deletion guarantees use crypto-shredding: encrypt per-user data with a user key and destroy the key on account deletion.", he: "מחיקה מעבירה לאשפה; אחרי 30 יום (או 'רוקן אשפה') שורת ה-metadata נמחקת, tombstone מסיר אותה מאינדקס החיפוש, וה-refcount של ה-blob יורד. כשה-refcount מגיע לאפס, ה-blob עובר garbage collection אחרי השהיית ביטחון. הגיבויים פגים לפי מדיניות השמירה שלהם (למשל 30-60 יום). להבטחות מחיקה קשיחות משתמשים ב-crypto-shredding: מצפינים את המידע של כל משתמש במפתח משלו ומשמידים את המפתח כשהחשבון נמחק." } },
    { q: { en: "Our outbound IPs got listed on a major blocklist and mail to one big provider is bouncing. What now?", he: "ה-IPs היוצאים שלנו נכנסו לרשימת חסימה גדולה, ומייל לספק גדול אחד חוזר. מה עכשיו?" },
      a: { en: "Find the cause first: which accounts or campaign triggered it (usually compromised accounts). Suspend them, shift traffic for that destination to clean pools, slow down sending to that provider (it will retry from queue), request delisting with evidence of the fix, and use the provider's postmaster tools. Long term: tighter per-account limits for new accounts, outbound spam scoring, and pool separation so it cannot spread again.", he: "קודם מוצאים את הסיבה: אילו חשבונות או איזה קמפיין גרמו לזה (בדרך כלל חשבונות פרוצים). משעים אותם, מעבירים את התנועה ליעד הזה ל-pools נקיים, מאטים את השליחה לאותו ספק (ההודעות יקבלו retry מהתור), מבקשים הסרה מהרשימה עם הוכחה לתיקון, ומשתמשים בכלי ה-postmaster של הספק. לטווח ארוך: מגבלות הדוקות יותר לחשבונות חדשים, ציון spam ליוצא, והפרדת pools כדי שזה לא יוכל להתפשט שוב." } },
    { q: { en: "How do you support IMAP clients without making IMAP's model drive your storage design?", he: "איך תומכים בלקוחות IMAP בלי שהמודל של IMAP יכתיב את תכנון האחסון?" },
      a: { en: "Run a stateless IMAP gateway that maps IMAP concepts onto the internal API: folders become labels (a message with two labels appears in two folders), IMAP UIDs and UIDVALIDITY are derived from per-label sequence numbers stored in metadata, and IDLE is implemented on top of the history/push stream. IMAP's quirks stay at the edge; the core model stays labels + history.", he: "מריצים IMAP gateway בלי state שממפה את המושגים של IMAP ל-API הפנימי: תיקיות הופכות ל-labels (הודעה עם שני labels מופיעה בשתי תיקיות), ה-UIDs וה-UIDVALIDITY של IMAP נגזרים ממספרים רצים לכל label שנשמרים ב-metadata, ו-IDLE ממומש מעל ה-stream של ה-history וה-push. המוזרויות של IMAP נשארות ב-edge; מודל הליבה נשאר labels ועוד history." } }
  ],
  related: ["pr-email-sms", "db-sharding", "db-search-engines", "s3-deep", "pr-tenant-isolation-deep", "pr-data-security", "arch-queues", "net-dns"]
});
