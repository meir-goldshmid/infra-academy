window.INFRA = window.INFRA || { lessons: [], glossary: [], scenarios: [] };

/* ============================================================
   Track: git — Git & Code Hosting (part 1)
   git-internals, git-workflow, git-undo-rescue, git-debugging
   ============================================================ */

/* ------------------------------------------------------------
   1. How Git really works
   ------------------------------------------------------------ */
INFRA.lessons.push({
  id: "git-internals",
  track: "git",
  order: 1,
  icon: "🧬",
  level: 2,
  minutes: 20,
  title: { en: "How Git really works: objects, refs, HEAD & the index", he: "איך Git באמת עובד: objects, refs, HEAD וה-index" },
  tldr: {
    en: "Git is a content-addressed key-value store of snapshots (blobs, trees, commits, tags) plus a handful of tiny text files (refs) that point at commits. Once you see that, branches, detached HEAD, fetch and \"lost\" commits stop being magic.",
    he: "Git הוא key-value store של snapshots שממוען לפי תוכן (blobs, trees, commits, tags), ועוד כמה קבצי טקסט קטנטנים (refs) שמצביעים על commits. ברגע שאתה רואה את זה, branches, detached HEAD, fetch ו-commits \"שנעלמו\" מפסיקים להיות קסם."
  },
  intro: {
    en: `<p>"Git deleted my work." A developer checked out the tag of the last release to look into a customer's bug, fixed it on the spot, made two commits, and went back to <code>main</code>. Now the commits are nowhere. They aren't in the log, and they aren't on any branch.</p>
<p>They weren't deleted, and bringing them back takes one command. But the command looks like magic if your picture of Git is a list of changes with branches as separate folders. Git is much simpler than that. In this lesson we'll open the <code>.git</code> directory and build the real picture: a store of snapshots, a few tiny files that point at them, and a waiting room for the next commit. Then the disappearing work will be easy to explain, and to find.</p>`,
    he: `<p>"Git מחק לי את העבודה". מישהו בצוות עשה checkout ל-tag של הגרסה האחרונה כדי לבדוק באג של לקוח, תיקן אותו במקום, עשה שני commits וחזר ל-<code>main</code>. עכשיו ה-commits לא נמצאים בשום מקום. הם לא בלוג, והם לא על אף branch.</p>
<p>הם לא נמחקו, ולהחזיר אותם לוקח פקודה אחת. אבל הפקודה נראית כמו קסם אם התמונה שלך של Git היא רשימה של שינויים, עם branches בתור תיקיות נפרדות. Git הרבה יותר פשוט מזה. בשיעור הזה נפתח את התיקייה <code>.git</code> ונבנה את התמונה האמיתית: מחסן של snapshots, כמה קבצים זעירים שמצביעים עליהם, וחדר המתנה ל-commit הבא. אחרי זה יהיה קל להסביר לאן נעלמה העבודה, וגם למצוא אותה.</p>`
  },
  analogy: {
    en: "Think of a warehouse where every box is labeled with the fingerprint of its contents. Two identical boxes get the same label, so the warehouse stores only one. A commit is a box holding a photo of the whole shelf plus a note saying \"the previous photo is box X\". A branch is just a sticky note on the wall reading \"latest photo of feature-login: box 3f2a1bc\" — moving a branch means rewriting a sticky note, not moving any boxes.",
    he: "תחשוב על מחסן שבו כל ארגז מסומן בטביעת אצבע של התוכן שלו. שני ארגזים זהים מקבלים אותה תווית, אז המחסן שומר רק אחד. commit הוא ארגז שמכיל צילום של כל המדף ופתק שאומר \"הצילום הקודם הוא ארגז X\". branch הוא בסך הכל פתק דביק על הקיר: \"הצילום האחרון של feature-login: ארגז 3f2a1bc\". להזיז branch זה לכתוב מחדש פתק, לא להזיז ארגזים."
  },
  sections: [
    {
      h: { en: "A warehouse where the label is the content", he: "מחסן שבו התווית היא התוכן" },
      body: {
        en: `<p>Everything Git stores lives in <code>.git/objects</code>, and there are only four kinds of things there:</p>
<ul><li>A <strong>blob</strong> is the raw content of a file, without a filename and without permissions.</li>
<li>A <strong>tree</strong> is a directory listing. For each entry (a blob or another tree) it holds the mode, type, hash and name.</li>
<li>A <strong>commit</strong> holds one root tree, its parent commit or commits, the author and committer, and a message.</li>
<li>A <strong>tag</strong> (the annotated kind) points at an object, usually a commit, and adds a tagger, a message and optionally a GPG/SSH signature.</li></ul>
<p>Where do their names come from? Git doesn't invent them. The name of an object is the hash of <code>"&lt;type&gt; &lt;size&gt;\\0&lt;content&gt;"</code>, so the same content always gets the same name, on every computer in the world.</p>
<p>Let's follow the chain with our own eyes. First we hash the word "hello", then we print the last commit, and then the tree that this commit points at:</p>
<pre>$ echo 'hello' | git hash-object --stdin
ce013625030ba8dba906f756967f9e9ca394464a      # same hash on every machine

$ git cat-file -t HEAD
commit
$ git cat-file -p HEAD
tree 9a3c1f0e2b7d4a8c6e5f1d2b3a4c5d6e7f8a9b0c
parent 4b8e2d1a9f3c7e6b5a4d3c2b1a0f9e8d7c6b5a4f
author Dana Levi &lt;dana@example.com&gt; 1731580000 +0200
committer Dana Levi &lt;dana@example.com&gt; 1731580000 +0200

Add retry with jitter to payment client

$ git cat-file -p 'HEAD^{tree}'
100644 blob a1b2c3d4...   README.md
040000 tree e5f6a7b8...   src
100755 blob c9d0e1f2...   deploy.sh</pre>
<p>The hash of <code>hello</code> will be identical on your machine, so try it. The commit turned out to be a few lines of text: which tree, which parent, who, when and why. And the tree is a plain directory listing. There's no mystery object behind any of this.</p>
<p>Notice that the hash of a commit covers its tree <em>and</em> its parent. Change one byte anywhere in history, and the hash of every commit after it changes too. That's why "rewriting history" always creates new commits, and why a commit id is a fingerprint of the whole project up to that point.</p>
<p>A word about the hash itself, because the <strong>move from SHA-1 to SHA-256</strong> comes up often. Git ids are SHA-1, 40 hex characters. After the SHAttered collision in 2017, Git switched to a hardened version that detects collisions (SHA-1DC), and it also added SHA-256 repositories: <code>git init --object-format=sha256</code>, 64 hex characters, available since Git 2.29. The project plans to make SHA-256 the default for new repos in Git 3.0. Support among hosting providers is still uneven, so most real repos are SHA-1 today, and you can't mix the two formats in one repo without the interop layer.</p>
<p>So every commit points at a complete tree. Doesn't that mean that Git copies the entire project every time?</p>`,
        he: `<p>כל מה ש-Git שומר נמצא ב-<code>.git/objects</code>, ויש שם רק ארבעה סוגים של דברים:</p>
<ul><li><strong>blob</strong> הוא התוכן הגולמי של קובץ, בלי שם ובלי הרשאות.</li>
<li><strong>tree</strong> הוא רשימה של תיקייה. לכל רשומה (blob או tree אחר) הוא מחזיק mode, סוג, hash ושם.</li>
<li><strong>commit</strong> מחזיק tree שורש אחד, את ה-commit או ה-commits שהם ההורים שלו, את ה-author וה-committer, והודעה.</li>
<li><strong>tag</strong> (מהסוג ה-annotated) מצביע על object, בדרך כלל commit, ומוסיף tagger, הודעה ואולי גם חתימת GPG/SSH.</li></ul>
<p>מאיפה מגיעים השמות שלהם? Git לא ממציא אותם. השם של object הוא ה-hash של <code>"&lt;type&gt; &lt;size&gt;\\0&lt;content&gt;"</code>, ולכן אותו תוכן מקבל תמיד אותו שם, בכל מחשב בעולם.</p>
<p>בוא נעקוב אחרי השרשרת במו עינינו. קודם נעשה hash למילה "hello", אחר כך נדפיס את ה-commit האחרון, ואז את ה-tree שה-commit הזה מצביע עליו:</p>
<pre>$ echo 'hello' | git hash-object --stdin
ce013625030ba8dba906f756967f9e9ca394464a      # same hash on every machine

$ git cat-file -t HEAD
commit
$ git cat-file -p HEAD
tree 9a3c1f0e2b7d4a8c6e5f1d2b3a4c5d6e7f8a9b0c
parent 4b8e2d1a9f3c7e6b5a4d3c2b1a0f9e8d7c6b5a4f
author Dana Levi &lt;dana@example.com&gt; 1731580000 +0200
committer Dana Levi &lt;dana@example.com&gt; 1731580000 +0200

Add retry with jitter to payment client

$ git cat-file -p 'HEAD^{tree}'
100644 blob a1b2c3d4...   README.md
040000 tree e5f6a7b8...   src
100755 blob c9d0e1f2...   deploy.sh</pre>
<p>ה-hash של <code>hello</code> יהיה זהה גם במחשב שלך, אז נסה. ה-commit התגלה ככמה שורות טקסט: איזה tree, איזה הורה, מי, מתי ולמה. וה-tree הוא סתם רשימה של תיקייה. אין מאחורי זה שום object מסתורי.</p>
<p>שים לב שה-hash של commit מכסה את ה-tree שלו <em>וגם</em> את ההורה שלו. שנה בייט אחד איפשהו בהיסטוריה, וה-hash של כל commit שאחריו ישתנה גם הוא. לכן "שכתוב היסטוריה" תמיד יוצר commits חדשים, ולכן commit id הוא טביעת אצבע של כל הפרויקט עד אותה נקודה.</p>
<p>מילה על ה-hash עצמו, כי <strong>המעבר מ-SHA-1 ל-SHA-256</strong> עולה הרבה. המזהים של Git הם SHA-1, באורך 40 תווי hex. אחרי ההתנגשות של SHAttered ב-2017, Git עבר לגרסה מוקשחת שמזהה collisions (בשם SHA-1DC), והוסיף גם repos של SHA-256: הפקודה היא <code>git init --object-format=sha256</code>, האורך הוא 64 תווי hex, וזה זמין מ-Git 2.29. הפרויקט מתכנן להפוך את SHA-256 לברירת המחדל ב-repos חדשים ב-Git 3.0. התמיכה אצל ספקי ה-hosting עדיין חלקית, ולכן רוב ה-repos האמיתיים היום הם SHA-1, ואי אפשר לערבב את שני הפורמטים באותו repo בלי שכבת ה-interop.</p>
<p>אז כל commit מצביע על tree שלם. זה לא אומר ש-Git מעתיק את כל הפרויקט בכל פעם?</p>`
      }
    },
    {
      h: { en: "Full snapshots, small repository", he: "snapshots מלאים, repository קטן" },
      body: {
        en: `<p>It does keep a <strong>full snapshot</strong> for every commit, and it copies almost nothing. A file that didn't change has the same content, so it has the same hash, and the new tree simply points at the blob that is already there. The diffs you see in <code>git diff</code> and <code>git show</code> are <em>computed</em> on the spot by comparing two trees. They are never what is stored.</p>
<p>New objects begin as <strong>loose objects</strong>, files compressed with zlib such as <code>.git/objects/ce/013625...</code> (the first 2 hex characters are the directory). From time to time Git gathers them into a <strong>packfile</strong>: one <code>.pack</code> file with an <code>.idx</code> next to it. This happens in <code>git gc</code>, which starts by itself at ~6,700 loose objects, and in the transfer of every push and fetch.</p>
<p>Inside a packfile, similar objects are stored as <strong>deltas</strong>, the difference from one another. The base is chosen by similarity (same filename, similar size) and not by history. Usually the newest version is kept whole and the older ones as deltas, because you read recent versions the most.</p>
<p>You can see the balance in your own repo. Compare <code>count</code>, the loose objects, with <code>in-pack</code>:</p>
<pre>$ git count-objects -vH
count: 37                 # loose objects
size: 148.00 KiB
in-pack: 184302           # objects inside packfiles
packs: 2
size-pack: 92.41 MiB
prune-packable: 0
garbage: 0
size-garbage: 0 bytes

$ ls .git/objects/pack/
pack-5e1c...a9.idx  pack-5e1c...a9.pack  pack-77d0...14.idx  pack-77d0...14.pack</pre>
<p>Only 37 objects are loose, and 184302 sit inside 2 packs that take 92.41 MiB together. That's the whole history.</p>
<blockquote>💡 Real world: a 10-year-old monorepo with 400k commits often fits in 1-3 GB when packed, because text compresses extremely well. What inflates repos is binaries (zip, jar, model weights). Every version is a new blob that hardly shrinks as a delta, and that's why Git LFS and partial clone exist.</blockquote>
<p>We have a warehouse full of boxes named by their hashes. Nobody wants to work with names like <code>3f2a1bc</code>, so where do the human names come in?</p>`,
        he: `<p>הוא באמת שומר <strong>snapshot מלא</strong> לכל commit, ולא מעתיק כמעט כלום. לקובץ שלא השתנה יש אותו תוכן, ולכן אותו hash, וה-tree החדש פשוט מצביע על ה-blob שכבר נמצא שם. את ה-diffs שאתה רואה ב-<code>git diff</code> וב-<code>git show</code> <em>מחשבים</em> במקום, על ידי השוואה של שני trees. הם אף פעם לא מה שנשמר.</p>
<p>objects חדשים מתחילים בתור <strong>loose objects</strong>, קבצים דחוסים ב-zlib כמו <code>.git/objects/ce/013625...</code> (2 תווי ה-hex הראשונים הם התיקייה). מדי פעם Git אוסף אותם לתוך <strong>packfile</strong>: קובץ <code>.pack</code> אחד ולידו <code>.idx</code>. זה קורה ב-<code>git gc</code>, שמתחיל מעצמו בסביבות 6,700 loose objects, ובהעברה של כל push ו-fetch.</p>
<p>בתוך packfile, objects דומים נשמרים בתור <strong>deltas</strong>, כלומר ההבדל ביניהם. ה-base נבחר לפי דמיון (אותו שם קובץ, גודל דומה) ולא לפי היסטוריה. בדרך כלל הגרסה החדשה ביותר נשמרת שלמה והישנות בתור deltas, כי את הגרסאות האחרונות קוראים הכי הרבה.</p>
<p>אפשר לראות את היחס ב-repo שלך. השווה בין <code>count</code>, שהוא ה-loose objects, לבין <code>in-pack</code>:</p>
<pre>$ git count-objects -vH
count: 37                 # loose objects
size: 148.00 KiB
in-pack: 184302           # objects inside packfiles
packs: 2
size-pack: 92.41 MiB
prune-packable: 0
garbage: 0
size-garbage: 0 bytes

$ ls .git/objects/pack/
pack-5e1c...a9.idx  pack-5e1c...a9.pack  pack-77d0...14.idx  pack-77d0...14.pack</pre>
<p>רק 37 objects הם loose, ו-184302 יושבים בתוך 2 packs שתופסים ביחד 92.41 MiB. זו כל ההיסטוריה.</p>
<blockquote>💡 מהעולם האמיתי: monorepo בן 10 שנים עם 400 אלף commits נכנס הרבה פעמים ל-1-3GB כשהוא ארוז, כי טקסט נדחס מצוין. מה שמנפח repos הוא קבצים בינאריים (zip, jar, משקולות של מודלים). כל גרסה היא blob חדש שכמעט לא מתכווץ בתור delta, ובשביל זה קיימים Git LFS ו-partial clone.</blockquote>
<p>יש לנו מחסן מלא ארגזים שהשם שלהם הוא hash. אף אחד לא רוצה לעבוד עם שמות כמו <code>3f2a1bc</code>, אז איפה נכנסים השמות של בני האדם?</p>`
      }
    },
    {
      h: { en: "A branch is a 41-byte file", he: "branch הוא קובץ של 41 בייטים" },
      body: {
        en: `<p>They are called refs, and they're tiny files. A <strong>branch</strong> is a file that contains one commit id, 40 characters. To commit on a branch, Git writes the new commit object and then overwrites that file with the new id. Creating a branch costs 41 bytes, which is why branches in Git are cheap and in SVN they weren't.</p>
<p>See for yourself. We'll read <code>HEAD</code>, then the file it mentions, and then ask Git to translate a few names into ids:</p>
<pre>$ ls .git
HEAD  config  description  hooks/  index  info/  logs/  objects/  packed-refs  refs/
$ cat .git/HEAD
ref: refs/heads/main               # HEAD is a symbolic ref: "I am on main"
$ cat .git/refs/heads/main
3f2a1bc9e8d7c6b5a4f3e2d1c0b9a8f7e6d5c4b3
$ git rev-parse main HEAD~2 origin/main
3f2a1bc9e8d7c6b5a4f3e2d1c0b9a8f7e6d5c4b3
9d8c7b6a5f4e3d2c1b0a9f8e7d6c5b4a3f2e1d0c
3f2a1bc9e8d7c6b5a4f3e2d1c0b9a8f7e6d5c4b3
$ git rev-parse --abbrev-ref @{upstream}
origin/main</pre>
<p><code>HEAD</code> contains the name of a branch: "I am on main". The file of <code>main</code> contains an id. And <code>origin/main</code> is the same id, so at the last fetch there was no difference between you and the server.</p>
<p>Refs are arranged by folder. Under <code>refs/heads/*</code> are your local branches, and under <code>refs/remotes/origin/*</code> the remote-tracking branches, which we'll get to soon. Under <code>refs/tags/*</code> are the tags: a lightweight tag is a ref straight to a commit, and an annotated one points at a tag object. When there are thousands of refs, Git packs them into one file, <code>.git/packed-refs</code>. For repos with 100k+ refs, Git 2.45+ also offers a storage format called <strong>reftable</strong> (<code>--ref-format=reftable</code>).</p>
<p>Now we can solve the mystery from the beginning. When you check out a tag or a commit directly, for example with <code>git switch --detach v1.4.0</code>, <strong>HEAD</strong> no longer holds the name of a branch. It holds a raw commit id, and this state is called <strong>detached HEAD</strong>. You can commit there, but there's no branch file to move forward. The moment you switch away, nothing points at those two commits.</p>
<p>They still exist in the warehouse, and the reflog, Git's local diary of where HEAD has been, remembers them. Run <code>git switch -c rescue</code> while you're still there, or give that command the id from the reflog later, and they have a name again.</p>
<p>You'll often need to point at a commit without knowing its id, and Git has a small language for that. <code>HEAD~3</code> goes 3 commits back along the first parents. <code>HEAD^2</code> is the second parent of a merge. <code>main@{yesterday}</code> and <code>HEAD@{2}</code> are positions in the reflog. And <code>A..B</code> means the commits that are in B and not in A.</p>
<p>We know how a commit is stored and how it gets a name. What is still missing is the moment before it's created.</p>`,
        he: `<p>קוראים להם refs, והם קבצים זעירים. <strong>branch</strong> הוא קובץ שמכיל commit id אחד, 40 תווים. כדי לעשות commit על branch, Git כותב את ה-commit object החדש ואז דורס את הקובץ הזה עם ה-id החדש. יצירה של branch עולה 41 בייטים, ולכן branches ב-Git הם זולים, וב-SVN הם לא היו.</p>
<p>בדוק בעצמך. נקרא את <code>HEAD</code>, אחר כך את הקובץ שהוא מזכיר, ואז נבקש מ-Git לתרגם כמה שמות ל-ids:</p>
<pre>$ ls .git
HEAD  config  description  hooks/  index  info/  logs/  objects/  packed-refs  refs/
$ cat .git/HEAD
ref: refs/heads/main               # HEAD is a symbolic ref: "I am on main"
$ cat .git/refs/heads/main
3f2a1bc9e8d7c6b5a4f3e2d1c0b9a8f7e6d5c4b3
$ git rev-parse main HEAD~2 origin/main
3f2a1bc9e8d7c6b5a4f3e2d1c0b9a8f7e6d5c4b3
9d8c7b6a5f4e3d2c1b0a9f8e7d6c5b4a3f2e1d0c
3f2a1bc9e8d7c6b5a4f3e2d1c0b9a8f7e6d5c4b3
$ git rev-parse --abbrev-ref @{upstream}
origin/main</pre>
<p>הקובץ <code>HEAD</code> מכיל שם של branch: "אני על main". הקובץ של <code>main</code> מכיל id. ו-<code>origin/main</code> הוא אותו id, כלומר ב-fetch האחרון לא היה הבדל בינך לבין השרת.</p>
<p>ה-refs מסודרים לפי תיקיות. תחת <code>refs/heads/*</code> נמצאים ה-branches המקומיים שלך, ותחת <code>refs/remotes/origin/*</code> ה-remote-tracking branches, שנגיע אליהם עוד מעט. תחת <code>refs/tags/*</code> נמצאים ה-tags: lightweight tag הוא ref ישר אל commit, ו-tag מסוג annotated מצביע על tag object. כשיש אלפי refs, Git אורז אותם לקובץ אחד, <code>.git/packed-refs</code>. ל-repos עם מעל 100 אלף refs יש מ-Git 2.45 גם פורמט אחסון בשם <strong>reftable</strong> (<code>--ref-format=reftable</code>).</p>
<p>עכשיו אפשר לפתור את התעלומה מההתחלה. כשעושים checkout ישירות ל-tag או ל-commit, למשל עם <code>git switch --detach v1.4.0</code>, ה-<strong>HEAD</strong> כבר לא מחזיק שם של branch. הוא מחזיק commit id גולמי, ולמצב הזה קוראים <strong>detached HEAD</strong>. אפשר לעשות שם commit, אבל אין קובץ של branch שיתקדם. ברגע שעוברים למקום אחר, שום דבר לא מצביע על שני ה-commits האלה.</p>
<p>הם עדיין קיימים במחסן, וה-reflog, היומן המקומי של Git שרושם איפה HEAD היה, זוכר אותם. הרץ <code>git switch -c rescue</code> כשאתה עדיין שם, או תן לפקודה הזו אחר כך את ה-id מתוך ה-reflog, ושוב יש להם שם.</p>
<p>הרבה פעמים תרצה להצביע על commit בלי לדעת את ה-id שלו, ול-Git יש שפה קטנה בשביל זה. <code>HEAD~3</code> הולך 3 commits אחורה דרך ההורה הראשון. <code>HEAD^2</code> הוא ההורה השני של merge. <code>main@{yesterday}</code> ו-<code>HEAD@{2}</code> הם מיקומים ב-reflog. ו-<code>A..B</code> אומר ה-commits שיש ב-B ואין ב-A.</p>
<p>אנחנו יודעים איך commit נשמר ואיך הוא מקבל שם. מה שעוד חסר הוא הרגע שלפני שהוא נוצר.</p>`
      }
    },
    {
      h: { en: "The waiting room of the next commit", he: "חדר ההמתנה של ה-commit הבא" },
      body: {
        en: `<p>At any moment Git compares three versions of your project. <strong>HEAD</strong> is the last commit. The <strong>working tree</strong> is the files on your disk. Between them is the <strong>index</strong>, also called the staging area: a binary file, <code>.git/index</code>, that lists every tracked path with the hash of its blob, its mode and some information about the file on disk.</p>
<p>This turns two familiar commands into something very concrete. <code>git add</code> hashes the file into a blob and updates its entry in the index. <code>git commit</code> turns the index into tree objects and writes a commit. That's all they do.</p>
<p>Let's print the index, and then the short status. In the status, pay attention to which of the two columns the M is in:</p>
<pre>$ git ls-files -s | head -3
100644 a1b2c3d4e5f6... 0	README.md
100755 c9d0e1f2a3b4... 0	deploy.sh
100644 77aa88bb99cc... 0	src/app.py
#  mode   blob hash   stage  path   (stage 1/2/3 appear only during a conflict)

$ git status -s
M  src/app.py      # left column: index vs HEAD (staged)
 M deploy.sh       # right column: working tree vs index (unstaged)
?? notes.txt       # untracked</pre>
<p><code>src/app.py</code> has its M on the left: the index differs from HEAD, so this change will enter the next commit. <code>deploy.sh</code> has it on the right: the file changed on disk, but you haven't added it. And <code>notes.txt</code> isn't tracked at all.</p>
<p>The index is also the reason that <code>git status</code> takes milliseconds in a repo with 100k files. It remembers each file's modification time, size and inode, and Git hashes again only the files where these changed. In huge repos you can skip even that scan with <code>core.fsmonitor=true</code> and <code>core.untrackedCache=true</code>.</p>
<blockquote>💡 Real world: <code>git add -p</code> stages one piece of a file at a time. Thanks to the index, a messy afternoon of edits can become three clean commits that are easy to review.</blockquote>
<p>Everything so far happened on your own machine, without a network. One part of the picture is left: the other copy.</p>`,
        he: `<p>בכל רגע Git משווה בין שלוש גרסאות של הפרויקט שלך. <strong>HEAD</strong> הוא ה-commit האחרון. ה-<strong>working tree</strong> הוא הקבצים על הדיסק. ביניהם נמצא ה-<strong>index</strong>, שנקרא גם staging area: קובץ בינארי, <code>.git/index</code>, שמפרט כל path שנמצא במעקב עם ה-hash של ה-blob שלו, ה-mode וקצת מידע על הקובץ שבדיסק.</p>
<p>זה הופך שתי פקודות מוכרות למשהו מאוד מוחשי. <code>git add</code> עושה hash לקובץ לתוך blob ומעדכן את הרשומה שלו ב-index. <code>git commit</code> הופך את ה-index ל-tree objects וכותב commit. זה כל מה שהן עושות.</p>
<p>בוא נדפיס את ה-index, ואחר כך את ה-status הקצר. ב-status, שים לב באיזו משתי העמודות נמצאת האות M:</p>
<pre>$ git ls-files -s | head -3
100644 a1b2c3d4e5f6... 0	README.md
100755 c9d0e1f2a3b4... 0	deploy.sh
100644 77aa88bb99cc... 0	src/app.py
#  mode   blob hash   stage  path   (stage 1/2/3 appear only during a conflict)

$ git status -s
M  src/app.py      # left column: index vs HEAD (staged)
 M deploy.sh       # right column: working tree vs index (unstaged)
?? notes.txt       # untracked</pre>
<p>אצל <code>src/app.py</code> האות M נמצאת משמאל: ה-index שונה מ-HEAD, ולכן השינוי הזה ייכנס ל-commit הבא. אצל <code>deploy.sh</code> היא מימין: הקובץ השתנה בדיסק, אבל לא הוספת אותו. ו-<code>notes.txt</code> בכלל לא במעקב.</p>
<p>ה-index הוא גם הסיבה ש-<code>git status</code> לוקח מילישניות ב-repo עם 100 אלף קבצים. הוא זוכר לכל קובץ את זמן השינוי, הגודל וה-inode, ו-Git עושה hash מחדש רק לקבצים שבהם אלה השתנו. ב-repos ענקיים אפשר לדלג אפילו על הסריקה הזו עם <code>core.fsmonitor=true</code> ו-<code>core.untrackedCache=true</code>.</p>
<blockquote>💡 מהעולם האמיתי: <code>git add -p</code> מכין ל-commit חלק אחד של קובץ בכל פעם. בזכות ה-index, אחר צהריים מבולגן של שינויים יכול להפוך לשלושה commits נקיים שקל לעשות להם review.</blockquote>
<p>כל מה שהיה עד כאן קרה על המכונה שלך, בלי רשת. נשאר חלק אחד בתמונה: העותק השני.</p>`
      }
    },
    {
      h: { en: "The other copy: what fetch really does", he: "העותק השני: מה fetch באמת עושה" },
      body: {
        en: `<p>A <strong>remote</strong> is only a name for a URL, with a rule about which branches to copy, written in <code>.git/config</code>. When you run <code>git fetch origin</code>, Git downloads the objects you're missing, in a packfile, and updates the <strong>remote-tracking branches</strong> in <code>refs/remotes/origin/*</code>. Think of them as a read-only photo of where the server's branches were at that moment. Fetch never touches your own branches or your files.</p>
<p>Here is the configuration, followed by a real fetch. Look at the two lines with arrows near the end:</p>
<pre>[remote "origin"]
    url = git@github.com:acme/payments.git
    fetch = +refs/heads/*:refs/remotes/origin/*
[branch "main"]
    remote = origin
    merge = refs/heads/main          # this makes origin/main main's upstream

$ git fetch origin
remote: Enumerating objects: 42, done.
remote: Counting objects: 100% (42/42), done.
remote: Compressing objects: 100% (18/18), done.
remote: Total 27 (delta 14), reused 0 (delta 0), pack-reused 0
Unpacking objects: 100% (27/27), 6.12 KiB | 1.53 MiB/s, done.
   3f2a1bc..8e7d6c5  main       -&gt; origin/main
 + 1a2b3c4...9f8e7d6 feat/retry -&gt; origin/feat/retry  (forced update)
$ git status -sb
## main...origin/main [behind 3]</pre>
<p>The first arrow says that <code>main</code> on the server moved forward, and your photo was updated. The second one carries a plus sign and the words <code>(forced update)</code>: somebody rewrote <code>feat/retry</code>, and the old commits were replaced. The last line shows the result. Your <code>main</code> hasn't moved, and it's now 3 commits behind.</p>
<p>Bringing those commits into your branch is a separate step. <strong>pull = fetch + integrate</strong>. The integration is a merge by default, a rebase with <code>pull.rebase=true</code>, or a refusal to do anything complicated with <code>pull.ff=only</code>. On shared branches, prefer to run <code>git fetch</code>, look at what came with <code>git log --oneline main..origin/main</code>, and only then integrate.</p>
<blockquote>⚠️ Production tip: "ahead/behind" in <code>git status</code> is relative to your <em>last fetch</em>, not to the server as it is now. After a week without a fetch, "Your branch is up to date with 'origin/main'" means nothing.</blockquote>
<p>Let's return to the developer who lost two commits. You can now say what happened without the word "deleted": the commits are in the warehouse, no sticky note points at them, and one new branch brings them back. That's the whole model. Objects stay, refs move, and almost every Git command does one of the two.</p>
<p>To see what happens when two branches meet, continue to <a href="#/lesson/git-workflow">branching, merging and rebasing</a>. If you have your own lost commits waiting right now, go straight to <a href="#/lesson/git-undo-rescue">undo and rescue</a>.</p>`,
        he: `<p><strong>remote</strong> הוא רק שם ל-URL, עם כלל שאומר אילו branches להעתיק, והוא כתוב ב-<code>.git/config</code>. כשמריצים <code>git fetch origin</code>, Git מוריד את ה-objects שחסרים לך, בתוך packfile, ומעדכן את ה-<strong>remote-tracking branches</strong> תחת <code>refs/remotes/origin/*</code>. חשוב עליהם כמו על צילום לקריאה בלבד של המקום שבו ה-branches בשרת היו באותו רגע. fetch אף פעם לא נוגע ב-branches שלך או בקבצים שלך.</p>
<p>הנה ההגדרות, ואחריהן fetch אמיתי. הסתכל על שתי השורות עם החצים לקראת הסוף:</p>
<pre>[remote "origin"]
    url = git@github.com:acme/payments.git
    fetch = +refs/heads/*:refs/remotes/origin/*
[branch "main"]
    remote = origin
    merge = refs/heads/main          # this makes origin/main main's upstream

$ git fetch origin
remote: Enumerating objects: 42, done.
remote: Counting objects: 100% (42/42), done.
remote: Compressing objects: 100% (18/18), done.
remote: Total 27 (delta 14), reused 0 (delta 0), pack-reused 0
Unpacking objects: 100% (27/27), 6.12 KiB | 1.53 MiB/s, done.
   3f2a1bc..8e7d6c5  main       -&gt; origin/main
 + 1a2b3c4...9f8e7d6 feat/retry -&gt; origin/feat/retry  (forced update)
$ git status -sb
## main...origin/main [behind 3]</pre>
<p>החץ הראשון אומר ש-<code>main</code> בשרת התקדם, והצילום שלך התעדכן. בשורה השנייה יש סימן פלוס ואת המילים <code>(forced update)</code>: מישהו שכתב את <code>feat/retry</code>, וה-commits הישנים הוחלפו. השורה האחרונה מראה את התוצאה. ה-<code>main</code> שלך לא זז, ועכשיו הוא 3 commits מאחור.</p>
<p>להכניס את ה-commits האלה ל-branch שלך זה צעד נפרד. <strong>pull = fetch + שילוב</strong>. השילוב הוא merge כברירת מחדל, rebase עם <code>pull.rebase=true</code>, או סירוב לעשות כל דבר מסובך עם <code>pull.ff=only</code>. ב-branches משותפים עדיף להריץ <code>git fetch</code>, להסתכל מה הגיע עם <code>git log --oneline main..origin/main</code>, ורק אז לשלב.</p>
<blockquote>⚠️ טיפ לפרודקשן: ה-"ahead/behind" ב-<code>git status</code> הוא ביחס ל-<em>fetch האחרון שלך</em>, לא לשרת כמו שהוא עכשיו. אחרי שבוע בלי fetch, ההודעה "Your branch is up to date with 'origin/main'" לא אומרת כלום.</blockquote>
<p>נחזור למי שאיבד שני commits. עכשיו אתה יכול להגיד מה קרה בלי המילה "נמחק": ה-commits במחסן, אף פתק לא מצביע עליהם, ו-branch חדש אחד מחזיר אותם. זה כל המודל. objects נשארים, refs זזים, וכמעט כל פקודה של Git עושה אחד מהשניים.</p>
<p>כדי לראות מה קורה כששני branches נפגשים, המשך אל <a href="#/lesson/git-workflow">branching, merge ו-rebase</a>. ואם מחכים לך commits אבודים ממש עכשיו, עבור ישר אל <a href="#/lesson/git-undo-rescue">undo והצלה</a>.</p>`
      }
    }
  ],
  diagram: `refs/heads/main ──► C3 ──parent──► C2 ──parent──► C1
     ▲                │               │
   HEAD               ▼ tree          ▼ tree
 (ref: refs/heads/main)  T3            T2
                       ├─ README.md ─► blob a1b2   ◄── reused by T2 (unchanged)
                       └─ src/  ─► tree e5f6
                                   └─ app.py ─► blob 77aa (new content = new blob)

refs/remotes/origin/main ──► C2      (where the server was at last fetch)`,
  handsOn: [
    { cmd: "git cat-file -p HEAD && git cat-file -p 'HEAD^{tree}'", what: { en: "Read the raw commit object, then the root tree it points to.", he: "לקרוא את ה-commit object הגולמי, ואז את ה-tree השורש שהוא מצביע עליו." } },
    { cmd: "cat .git/HEAD; cat .git/refs/heads/$(git branch --show-current) 2>/dev/null || grep \"refs/heads/$(git branch --show-current)\" .git/packed-refs", what: { en: "Prove a branch is just a file holding a commit id (it may live in packed-refs).", he: "להוכיח ש-branch הוא סתם קובץ שמחזיק commit id (הוא יכול לשבת ב-packed-refs)." } },
    { cmd: "git count-objects -vH && git gc && git count-objects -vH", what: { en: "Watch loose objects get packed into a packfile.", he: "לראות איך loose objects נארזים לתוך packfile." } },
    { cmd: "git ls-files -s | head; git status -s", what: { en: "See what the index holds and how it differs from HEAD and the working tree.", he: "לראות מה ה-index מחזיק ובמה הוא שונה מ-HEAD ומה-working tree." } },
    { cmd: "git fetch && git log --oneline --graph main..origin/main", what: { en: "See what you would get before pulling.", he: "לראות מה תקבל לפני שאתה עושה pull." } }
  ],
  mnemonic: {
    en: "Objects are forever, refs are post-its. Blob = file, tree = folder, commit = snapshot + parent, branch = pointer.",
    he: "Objects נשארים לתמיד, refs הם פתקים דביקים. Blob = קובץ, tree = תיקייה, commit = snapshot + הורה, branch = מצביע."
  },
  pitfalls: [
    { en: "Thinking Git stores diffs and that a branch \"contains\" commits. A branch is one pointer; which commits are \"on\" it is just reachability from that pointer.", he: "לחשוב ש-Git שומר diffs ושב-branch \"יש\" commits. branch הוא מצביע אחד; אילו commits \"עליו\" זה פשוט מה שנגיש מהמצביע הזה." },
    { en: "Committing in detached HEAD (e.g. after checking out a tag in CI or during a bisect) and switching away — the work is orphaned. Run git switch -c name before leaving.", he: "לעשות commit ב-detached HEAD (למשל אחרי checkout ל-tag ב-CI או באמצע bisect) ולעבור למקום אחר — העבודה נשארת יתומה. תריץ git switch -c name לפני שאתה עוזב." },
    { en: "Trusting origin/main without fetching. It is a local cache that can be days old.", he: "לסמוך על origin/main בלי fetch. זה cache מקומי שיכול להיות בן כמה ימים." },
    { en: "Committing a 300MB binary, then deleting it in the next commit. The blob stays in history and in every clone forever until you rewrite history.", he: "לעשות commit לבינארי של 300MB ולמחוק אותו ב-commit הבא. ה-blob נשאר בהיסטוריה ובכל clone לתמיד, עד שתשכתב היסטוריה." }
  ],
  interview: [
    { q: { en: "What exactly is a Git branch, and what happens on disk when you commit?", he: "מה בדיוק זה branch ב-Git, ומה קורה על הדיסק כשאתה עושה commit?" },
      a: { en: "A ref: a file (or packed-refs line) holding a commit id. On commit Git writes blobs for staged content (already done by git add), builds tree objects from the index, writes a commit object pointing at the root tree and the current HEAD commit as parent, then updates the branch ref HEAD points to — and appends a line to the reflog.", he: "ref: קובץ (או שורה ב-packed-refs) שמחזיק commit id. ב-commit, Git כותב blobs לתוכן שהוכן (את זה כבר עשה git add), בונה tree objects מה-index, כותב commit object שמצביע על ה-tree השורש ועל ה-commit הנוכחי של HEAD כהורה, ואז מעדכן את ה-ref של ה-branch ש-HEAD מצביע עליו — ומוסיף שורה ל-reflog." } },
    { q: { en: "Git stores full snapshots per commit. Why don't repos explode in size?", he: "Git שומר snapshot מלא לכל commit. למה repos לא מתפוצצים בגודל?" },
      a: { en: "Content addressing dedupes: unchanged files reuse the same blob and unchanged directories the same tree. Objects are zlib-compressed, and packfiles store similar objects as deltas against each other, so text history compresses massively. Binaries are the exception — they delta poorly.", he: "המיעון לפי תוכן מונע כפילויות: קבצים שלא השתנו משתמשים באותו blob, ותיקיות שלא השתנו באותו tree. ה-objects דחוסים ב-zlib, ו-packfiles שומרים objects דומים כ-deltas אחד מול השני, אז היסטוריה של טקסט נדחסת מאוד. בינאריים הם היוצא מן הכלל — ה-deltas שלהם גרועים." } },
    { q: { en: "Difference between git fetch and git pull?", he: "מה ההבדל בין git fetch ל-git pull?" },
      a: { en: "fetch downloads objects and updates remote-tracking refs (origin/*) only — safe, never changes your work. pull runs fetch and then merges (or rebases) the upstream into your current branch, which can create merge commits or conflicts.", he: "fetch מוריד objects ומעדכן רק את ה-remote-tracking refs (origin/*) — בטוח, אף פעם לא משנה את העבודה שלך. pull מריץ fetch ואז עושה merge (או rebase) של ה-upstream לתוך ה-branch הנוכחי, מה שיכול לייצר merge commits או conflicts." } }
  ],
  quiz: [
    { q: { en: "You change one line in one file out of 2,000 and commit. What new objects does Git create?", he: "שינית שורה אחת בקובץ אחד מתוך 2,000 ועשית commit. אילו objects חדשים Git יוצר?" },
      options: [
        { en: "A diff object with the changed line", he: "diff object עם השורה שהשתנתה" },
        { en: "A new blob for that file, new trees for every directory on its path up to the root, and a new commit", he: "blob חדש לקובץ הזה, trees חדשים לכל תיקייה בנתיב שלו עד השורש, ו-commit חדש" },
        { en: "2,000 new blobs (a full snapshot) and a new commit", he: "2,000 blobs חדשים (snapshot מלא) ו-commit חדש" },
        { en: "Only a new commit; the blob is updated in place", he: "רק commit חדש; ה-blob מתעדכן במקום" }
      ], answer: 1,
      explain: { en: "Snapshots reuse unchanged blobs and trees by hash. Only the changed blob and the trees on its path get new hashes, plus the commit. Objects are immutable — nothing is updated in place.", he: "snapshots משתמשים שוב ב-blobs וב-trees שלא השתנו לפי hash. רק ה-blob שהשתנה וה-trees בנתיב שלו מקבלים hash חדש, ועוד ה-commit. objects הם immutable — שום דבר לא מתעדכן במקום." } },
    { q: { en: "cat .git/HEAD prints a 40-character hex string instead of \"ref: refs/heads/...\". What does it mean?", he: "cat .git/HEAD מדפיס מחרוזת hex של 40 תווים במקום \"ref: refs/heads/...\". מה זה אומר?" },
      options: [
        { en: "The repository is corrupted", he: "ה-repository מושחת" },
        { en: "You are in detached HEAD: new commits won't advance any branch", he: "אתה ב-detached HEAD: commits חדשים לא יקדמו אף branch" },
        { en: "The repo uses SHA-256", he: "ה-repo משתמש ב-SHA-256" },
        { en: "HEAD is a packed ref", he: "HEAD הוא packed ref" }
      ], answer: 1,
      explain: { en: "A symbolic HEAD names a branch; a raw id means detached. Commit there and switch away, and the commits are reachable only from the reflog. (SHA-256 ids would be 64 chars.)", he: "HEAD סימבולי מצביע על שם של branch; id גולמי אומר detached. תעשה שם commit ותעבור למקום אחר, וה-commits נגישים רק מה-reflog. (ids של SHA-256 הם באורך 64 תווים.)" } },
    { q: { en: "After git fetch, which refs changed?", he: "אחרי git fetch, אילו refs השתנו?" },
      options: [
        { en: "Your current branch and the working tree", he: "ה-branch הנוכחי שלך וה-working tree" },
        { en: "Only refs/remotes/origin/* (and FETCH_HEAD)", he: "רק refs/remotes/origin/* (ו-FETCH_HEAD)" },
        { en: "All local branches with an upstream", he: "כל ה-branches המקומיים שיש להם upstream" },
        { en: "Nothing; fetch only checks connectivity", he: "כלום; fetch רק בודק חיבור" }
      ], answer: 1,
      explain: { en: "fetch updates remote-tracking branches and FETCH_HEAD only. Integrating into your branch is a separate merge/rebase step — which is what pull adds.", he: "fetch מעדכן רק remote-tracking branches ו-FETCH_HEAD. השילוב לתוך ה-branch שלך הוא שלב נפרד של merge/rebase — וזה מה ש-pull מוסיף." } },
    { q: { en: "Why does git status stay fast in a repo with 100k files?", he: "למה git status נשאר מהיר ב-repo עם 100 אלף קבצים?" },
      options: [
        { en: "It only checks files changed in the last commit", he: "הוא בודק רק קבצים שהשתנו ב-commit האחרון" },
        { en: "The index caches stat data, so Git re-hashes only files whose mtime/size changed", he: "ה-index שומר stat data ב-cache, אז Git עושה hash מחדש רק לקבצים שה-mtime/size שלהם השתנו" },
        { en: "It asks the server", he: "הוא שואל את השרת" },
        { en: "Packfiles are pre-diffed against the working tree", he: "ה-packfiles כבר מחושבים מול ה-working tree" }
      ], answer: 1,
      explain: { en: "The index stores mtime, size, inode etc. per path. Unchanged stat = unchanged file, no hashing needed. fsmonitor goes further by avoiding even the stat calls.", he: "ה-index שומר mtime, גודל, inode וכו' לכל path. stat שלא השתנה = קובץ שלא השתנה, אין צורך ב-hash. fsmonitor הולך רחוק יותר ונמנע אפילו מקריאות ה-stat." } }
  ],
  playground: "terminal",
  related: ["git-workflow", "git-undo-rescue", "git-large-repos"]
});

/* ------------------------------------------------------------
   2. Branching, merging & rebasing
   ------------------------------------------------------------ */
INFRA.lessons.push({
  id: "git-workflow",
  track: "git",
  order: 2,
  icon: "🔀",
  level: 2,
  minutes: 21,
  title: { en: "Branching, merging & rebasing done right", he: "Branching, merge ו-rebase כמו שצריך" },
  tldr: {
    en: "Merge preserves what happened, rebase rewrites it into what should have happened. Rebase your own unpushed or private work freely; never rewrite a branch others build on, and when you must force-push use --force-with-lease.",
    he: "Merge שומר את מה שקרה, rebase משכתב את זה למה שהיה צריך לקרות. תעשה rebase חופשי לעבודה פרטית שלך או כזו שעוד לא עשית לה push; אף פעם אל תשכתב branch שאחרים בונים עליו, וכשחייבים force-push — רק עם --force-with-lease."
  },
  intro: {
    en: `<p>Two people work on the same feature branch. One of them wants a tidy history, so before lunch they rebase the branch and force-push it. After lunch the other one runs <code>git pull</code>, and every commit now appears twice. A conflict pops up in a file that nobody has touched since yesterday, and somebody says the sentence you hear in every team: "Next time let's just not use rebase."</p>
<p>Rebase isn't the problem. It's a very good tool that was used in the one place where it does damage. In this lesson we'll see the four ways to bring a branch into <code>main</code>, clean up commits before a review, draw the line that rebase must not cross, and solve a conflict calmly, one step at a time.</p>`,
    he: `<p>שני אנשים עובדים על אותו feature branch. אחד מהם רוצה היסטוריה מסודרת, אז לפני ארוחת הצהריים הוא עושה rebase ל-branch ו-force-push. אחרי האוכל השני מריץ <code>git pull</code>, ועכשיו כל commit מופיע פעמיים. קופץ conflict בקובץ שאף אחד לא נגע בו מאתמול, ומישהו אומר את המשפט ששומעים בכל צוות: "בפעם הבאה בוא פשוט לא נשתמש ב-rebase".</p>
<p>הבעיה היא לא rebase. הוא כלי טוב מאוד, שהשתמשו בו במקום היחיד שבו הוא גורם נזק. בשיעור הזה נראה את ארבע הדרכים להכניס branch ל-<code>main</code>, ננקה commits לפני review, נסמן את הקו שאסור ל-rebase לחצות, ונפתור conflict ברוגע, צעד אחרי צעד.</p>`
  },
  analogy: {
    en: "Merging is stapling two notebooks together with a cover page saying \"joined here\" — honest, but the binder gets thick. Rebasing is rewriting your notebook pages as if you had started writing after reading the latest version of the team notebook — clean, but they are new pages with new page numbers, so anyone who photocopied your old pages now has a mismatching copy.",
    he: "merge זה להדק שתי מחברות יחד עם דף שער שאומר \"פה הן התחברו\" — כנה, אבל הקלסר מתעבה. rebase זה לכתוב מחדש את הדפים שלך כאילו התחלת לכתוב רק אחרי שקראת את הגרסה האחרונה של המחברת של הצוות — נקי, אבל אלה דפים חדשים עם מספרי עמודים חדשים, אז מי שצילם את הדפים הישנים שלך מחזיק עכשיו עותק שלא מתאים."
  },
  sections: [
    {
      h: { en: "Four ways to bring a branch home", he: "ארבע דרכים להחזיר branch הביתה" },
      body: {
        en: `<p>Here is the situation every branch reaches. You made two commits, F1 and F2, on <code>feat</code>. Meanwhile <code>main</code> moved on without you, with M1 and M2. Now the two lines have to become one.</p>
<p>The drawing shows the starting point and then four possible results. In each one, ask two questions: how many new commits were created, and did F1 and F2 themselves survive?</p>
<pre>            F1──F2   feat
           /
  A──B──C──M1──M2    main

1) Fast-forward (only possible if main did NOT move):  git merge --ff-only feat
  A──B──C──F1──F2    main = feat   (no new commit, just moves the pointer)

2) Merge commit:  git merge --no-ff feat
  A──B──C──M1──M2──M    main      (M has 2 parents: M2 and F2)
           \\       /
            F1──F2

3) Squash merge:  git merge --squash feat &amp;&amp; git commit
  A──B──C──M1──M2──S    main      (S = F1+F2 as ONE new commit, single parent)

4) Rebase then fast-forward:  git rebase main feat &amp;&amp; git switch main &amp;&amp; git merge --ff-only feat
  A──B──C──M1──M2──F1'──F2'    main   (F1', F2' are NEW commits, new hashes)</pre>
<p>In the first way nothing is created, because Git only moves a pointer. It works only if <code>main</code> stood still. The second keeps everything and adds a commit M with two parents. The third squeezes F1 and F2 into one new commit, S. The fourth copies them on top of M2, and the copies F1' and F2' have new hashes. Remember those little marks, because they caused the trouble in our story.</p>
<p>None of the four is "the right one". Each keeps something and gives something up:</p>
<table>
<tr><th>Strategy</th><th>History</th><th>Good for</th><th>Cost</th></tr>
<tr><td>Merge commit</td><td>True, non-linear</td><td>Long-lived branches, release branches, "what exactly shipped together"</td><td>Noisy graph; bisect walks into feature internals</td></tr>
<tr><td>Squash</td><td>Linear, 1 commit per PR</td><td>Most product teams; easy revert of a whole PR</td><td>Loses per-commit detail; the source branch looks "unmerged" to Git</td></tr>
<tr><td>Rebase + FF</td><td>Linear, every commit kept</td><td>Teams that curate commits; kernel-style history</td><td>Needs discipline; rewrites hashes</td></tr>
</table>
<blockquote>💡 Real world: the GitHub buttons "Squash and merge", "Rebase and merge" and "Create a merge commit" are options 3, 4 and 2. Most teams choose one in the repo settings and turn off the others, so that the history stays consistent.</blockquote>
<p>If your team keeps every commit, those commits had better be readable. Real work rarely looks like that, so the next step is to clean up.</p>`,
        he: `<p>הנה המצב שכל branch מגיע אליו. עשית שני commits בשם F1 ו-F2 על <code>feat</code>. בינתיים <code>main</code> התקדם בלעדיך, עם M1 ו-M2. עכשיו שני הקווים צריכים להפוך לאחד.</p>
<p>השרטוט מראה את נקודת הפתיחה ואחריה ארבע תוצאות אפשריות. בכל אחת שאל שתי שאלות: כמה commits חדשים נוצרו, והאם F1 ו-F2 עצמם שרדו?</p>
<pre>            F1──F2   feat
           /
  A──B──C──M1──M2    main

1) Fast-forward (only possible if main did NOT move):  git merge --ff-only feat
  A──B──C──F1──F2    main = feat   (no new commit, just moves the pointer)

2) Merge commit:  git merge --no-ff feat
  A──B──C──M1──M2──M    main      (M has 2 parents: M2 and F2)
           \\       /
            F1──F2

3) Squash merge:  git merge --squash feat &amp;&amp; git commit
  A──B──C──M1──M2──S    main      (S = F1+F2 as ONE new commit, single parent)

4) Rebase then fast-forward:  git rebase main feat &amp;&amp; git switch main &amp;&amp; git merge --ff-only feat
  A──B──C──M1──M2──F1'──F2'    main   (F1', F2' are NEW commits, new hashes)</pre>
<p>בדרך הראשונה לא נוצר כלום, כי Git רק מזיז מצביע. היא עובדת רק אם <code>main</code> עמד במקום. השנייה שומרת הכול ומוסיפה commit בשם M עם שני הורים. השלישית דוחסת את F1 ואת F2 ל-commit חדש אחד, S. הרביעית מעתיקה אותם מעל M2, ולעותקים F1' ו-F2' יש hashes חדשים. זכור את הגרשים הקטנים האלה, כי הם אלה שגרמו לצרה בסיפור שלנו.</p>
<p>אף אחת מהארבע היא לא "הנכונה". כל אחת שומרת על משהו ומוותרת על משהו:</p>
<table>
<tr><th>אסטרטגיה</th><th>היסטוריה</th><th>מתאים ל</th><th>מחיר</th></tr>
<tr><td>Merge commit</td><td>אמיתית, לא לינארית</td><td>branches ארוכי חיים, release branches, "מה בדיוק עלה יחד"</td><td>גרף רועש; bisect נכנס לתוך הפנים של פיצ'רים</td></tr>
<tr><td>Squash</td><td>לינארית, commit אחד ל-PR</td><td>רוב צוותי המוצר; revert קל ל-PR שלם</td><td>מאבדים פירוט לכל commit; ה-branch המקורי נראה ל-Git "לא ממוזג"</td></tr>
<tr><td>Rebase + FF</td><td>לינארית, כל commit נשמר</td><td>צוותים שמלטשים commits; היסטוריה בסגנון ה-kernel</td><td>דורש משמעת; משכתב hashes</td></tr>
</table>
<blockquote>💡 מהעולם האמיתי: הכפתורים "Squash and merge", "Rebase and merge" ו-"Create a merge commit" ב-GitHub הם אפשרויות 3, 4 ו-2. רוב הצוותים בוחרים אחת בהגדרות ה-repo ומכבים את השאר, כדי שההיסטוריה תישאר עקבית.</blockquote>
<p>אם הצוות שלך שומר כל commit, כדאי שיהיה אפשר לקרוא אותם. עבודה אמיתית כמעט אף פעם לא נראית ככה, ולכן הצעד הבא הוא לנקות.</p>`
      }
    },
    {
      h: { en: "Tidy up before the guests arrive", he: "לסדר לפני שהאורחים מגיעים" },
      body: {
        en: `<p>Your branch probably contains commits called "wip" and "Fix typo". They helped you while you worked, and they'll only disturb whoever reviews it. <code>git rebase -i</code> lets you rewrite <em>your own</em> commits, as long as they weren't pushed or live on a private branch. You can reorder them, join them, change a message, split one or drop it.</p>
<p>Git opens a list of your commits, oldest first, and you edit it like a to-do list. Compare the list you receive with the list you save:</p>
<pre>$ git rebase -i origin/main
pick 1a2b3c4 Add retry client
pick 5d6e7f8 wip
pick 9a0b1c2 Fix typo in retry client
pick 3d4e5f6 Add metrics for retries

# edit to:
pick   1a2b3c4 Add retry client
fixup  9a0b1c2 Fix typo in retry client     # melt into previous, drop its message
drop   5d6e7f8 wip
reword 3d4e5f6 Add metrics for retries
# Commands: p pick, r reword, e edit (stop to amend/split), s squash (meld + edit msg),
#           f fixup (meld, keep first msg), d drop, x exec &lt;cmd&gt; (run tests after each)</pre>
<p>Four commits became two. The typo fix melted into the commit that introduced the typo, "wip" is gone, and the last commit gets a better message. A reviewer will now see two clear steps, and won't have to read about a typo that no longer exists.</p>
<p>Often you know in advance where a fix belongs. In the review somebody asks for a change in an older commit, and <strong>autosquash</strong> does the sorting for you:</p>
<pre>$ git commit --fixup=1a2b3c4          # creates "fixup! Add retry client"
$ git rebase -i --autosquash origin/main   # fixups are pre-sorted under their targets
$ git config --global rebase.autoSquash true
$ git rebase -i --exec "make test" origin/main   # prove every commit builds</pre>
<p>The first command creates a commit marked as a fix for <code>1a2b3c4</code>, and the second one places it right under its target. The config line makes that the default. The last command runs your tests after every commit, to prove that each of them builds by itself.</p>
<p>Two extras are worth knowing. If you work with a <em>stack</em>, several branches that depend on one another, <code>rebase.updateRefs=true</code> (Git 2.38+) moves all of them in one rebase. And if you cut a branch from the wrong place, <code>git rebase --onto main old-base feat</code> transplants it to the right one.</p>
<p>All of this creates new commits instead of the old ones. When the old ones are only yours, nobody is hurt. And when they aren't?</p>`,
        he: `<p>ב-branch שלך יש כנראה commits בשם "wip" ו-"Fix typo". הם עזרו לך בזמן העבודה, ולמי שעושה review הם רק יפריעו. <code>git rebase -i</code> מאפשר לשכתב commits <em>שלך</em>, כל עוד לא עשית להם push או שהם על branch פרטי. אפשר לשנות את הסדר, לאחד, לשנות הודעה, לפצל או למחוק.</p>
<p>Git פותח רשימה של ה-commits שלך, מהישן לחדש, ואתה עורך אותה כמו רשימת משימות. השווה בין הרשימה שקיבלת לרשימה ששמרת:</p>
<pre>$ git rebase -i origin/main
pick 1a2b3c4 Add retry client
pick 5d6e7f8 wip
pick 9a0b1c2 Fix typo in retry client
pick 3d4e5f6 Add metrics for retries

# edit to:
pick   1a2b3c4 Add retry client
fixup  9a0b1c2 Fix typo in retry client     # melt into previous, drop its message
drop   5d6e7f8 wip
reword 3d4e5f6 Add metrics for retries
# Commands: p pick, r reword, e edit (stop to amend/split), s squash (meld + edit msg),
#           f fixup (meld, keep first msg), d drop, x exec &lt;cmd&gt; (run tests after each)</pre>
<p>ארבעה commits הפכו לשניים. התיקון של שגיאת ההקלדה נבלע ב-commit שהכניס אותה, "wip" נעלם, וה-commit האחרון יקבל הודעה טובה יותר. מי שעושה review יראה עכשיו שני צעדים ברורים, ולא יצטרך לקרוא על שגיאת הקלדה שכבר לא קיימת.</p>
<p>הרבה פעמים אתה יודע מראש לאן תיקון שייך. ב-review מבקשים שינוי ב-commit ישן יותר, ו-<strong>autosquash</strong> עושה את המיון בשבילך:</p>
<pre>$ git commit --fixup=1a2b3c4          # creates "fixup! Add retry client"
$ git rebase -i --autosquash origin/main   # fixups are pre-sorted under their targets
$ git config --global rebase.autoSquash true
$ git rebase -i --exec "make test" origin/main   # prove every commit builds</pre>
<p>הפקודה הראשונה יוצרת commit שמסומן כתיקון של <code>1a2b3c4</code>, והשנייה ממקמת אותו בדיוק מתחת ליעד שלו. שורת ה-config הופכת את זה לברירת המחדל. הפקודה האחרונה מריצה את הטסטים אחרי כל commit, כדי להוכיח שכל אחד מהם עובר build בפני עצמו.</p>
<p>שתי תוספות ששווה להכיר. אם אתה עובד עם <em>stack</em>, כמה branches שתלויים זה בזה, ההגדרה <code>rebase.updateRefs=true</code> (מ-Git 2.38) מזיזה את כולם ב-rebase אחד. ואם חתכת branch מהמקום הלא נכון, <code>git rebase --onto main old-base feat</code> משתיל אותו במקום הנכון.</p>
<p>כל זה יוצר commits חדשים במקום הישנים. כשהישנים הם רק שלך, אף אחד לא נפגע. וכשהם לא?</p>`
      }
    },
    {
      h: { en: "The line you don't cross", he: "הקו שלא חוצים" },
      body: {
        en: `<p><strong>The golden rule:</strong> don't rewrite commits that somebody else may have built on. That means <code>main</code>, <code>release/*</code>, and any feature branch that two people push to.</p>
<p>Our story broke exactly this rule. Rebase created commits with new hashes, and the other clone still held the old ones. From Git's point of view these were different commits, so the next pull brought both sets together. The same thing can bring back to life commits that were removed on purpose.</p>
<p>Rebasing <em>your own</em> PR branch after you pushed it is normal and healthy. The server will refuse an ordinary push, because the history no longer continues the old one, so you have to force it. Do it with a lease:</p>
<pre>$ git push --force-with-lease --force-if-includes
# --force-with-lease: refuse if origin/feat is no longer what MY last fetch saw
#   (i.e. a teammate pushed meanwhile)
# --force-if-includes (Git 2.30+): also refuse if I fetched their commits but never
#   integrated them (protects against background "git fetch" in IDEs defeating the lease)

 ! [rejected]        feat -&gt; feat (stale info)
error: failed to push some refs to 'github.com:acme/payments.git'</pre>
<p>The lease says: "overwrite the branch only if it still looks the way I last saw it". If a teammate pushed in the meantime, you get the rejection shown at the end instead of erasing their work. <code>--force-if-includes</code> closes one more hole, the case where your IDE ran a fetch in the background and you never really saw their commits.</p>
<p>Plain <code>git push --force</code> checks nothing. It overwrites whatever is on the server and deletes other people's commits without a word. The best way to avoid it is a shorter name for the safe version: <code>git config --global alias.pushf "push --force-with-lease --force-if-includes"</code>.</p>
<blockquote>⚠️ Production tip: protect <code>main</code> and <code>release/*</code> with branch protection or rulesets. Block force pushes and deletions, and require PRs and status checks. A mistaken force-push to main then becomes impossible, not only discouraged.</blockquote>
<p>Even when everyone follows the rule, two people will sometimes change the same line. Let's see what to do when that happens.</p>`,
        he: `<p><strong>כלל הזהב:</strong> לא משכתבים commits שמישהו אחר אולי בנה עליהם. כלומר <code>main</code>, <code>release/*</code>, וכל feature branch ששני אנשים עושים אליו push.</p>
<p>הסיפור שלנו שבר בדיוק את הכלל הזה. ה-rebase יצר commits עם hashes חדשים, וב-clone השני עדיין היו הישנים. מבחינת Git אלה היו commits שונים, ולכן ה-pull הבא חיבר את שתי הקבוצות. באותה דרך יכולים לחזור לחיים commits שהוסרו בכוונה.</p>
<p>לעשות rebase ל-branch של ה-PR <em>שלך</em> אחרי push זה נורמלי ובריא. השרת יסרב ל-push רגיל, כי ההיסטוריה כבר לא ממשיכה את הישנה, ולכן חייבים force. עשה אותו עם lease:</p>
<pre>$ git push --force-with-lease --force-if-includes
# --force-with-lease: refuse if origin/feat is no longer what MY last fetch saw
#   (i.e. a teammate pushed meanwhile)
# --force-if-includes (Git 2.30+): also refuse if I fetched their commits but never
#   integrated them (protects against background "git fetch" in IDEs defeating the lease)

 ! [rejected]        feat -&gt; feat (stale info)
error: failed to push some refs to 'github.com:acme/payments.git'</pre>
<p>ה-lease אומר: "דרוס את ה-branch רק אם הוא עדיין נראה כמו שראיתי אותו לאחרונה". אם מישהו מהצוות עשה push בינתיים, תקבל את הסירוב שמופיע בסוף במקום למחוק לו את העבודה. <code>--force-if-includes</code> סוגר עוד פרצה, המקרה שבו ה-IDE שלך הריץ fetch ברקע ואתה בעצם אף פעם לא ראית את ה-commits האלה.</p>
<p><code>git push --force</code> רגיל לא בודק כלום. הוא דורס את מה שיש בשרת ומוחק commits של אחרים בלי להגיד מילה. הדרך הטובה ביותר להימנע ממנו היא שם קצר יותר לגרסה הבטוחה: <code>git config --global alias.pushf "push --force-with-lease --force-if-includes"</code>.</p>
<blockquote>⚠️ טיפ לפרודקשן: הגן על <code>main</code> ועל <code>release/*</code> עם branch protection או rulesets. חסום force push ומחיקה, ודרוש PRs ו-status checks. ככה force-push בטעות ל-main נהיה בלתי אפשרי, ולא רק "לא מומלץ".</blockquote>
<p>גם כשכולם שומרים על הכלל, לפעמים שני אנשים ישנו את אותה שורה. בוא נראה מה עושים כשזה קורה.</p>`
      }
    },
    {
      h: { en: "Solving a conflict without panic", he: "לפתור conflict בלי להיבהל" },
      body: {
        en: `<p>A conflict isn't an error. It means that both sides changed the same lines (or one edited a file that the other deleted) since the point where they separated, called the <strong>merge base</strong>. Git can't know which intention wins, so it asks you.</p>
<p>By default it shows you only the two results. That's a pity, because the useful question is "what did each side <em>change</em>?", and to answer it you must see the original. Turn on <code>zdiff3</code> and Git shows the base as well:</p>
<pre>$ git config --global merge.conflictStyle zdiff3
$ git merge feat
CONFLICT (content): Merge conflict in src/client.py
Automatic merge failed; fix conflicts and then commit the result.
$ git status -s
UU src/client.py

&lt;&lt;&lt;&lt;&lt;&lt;&lt; HEAD
TIMEOUT_S = 5
RETRIES = 3
||||||| base
TIMEOUT_S = 10
RETRIES = 3
=======
TIMEOUT_S = 10
RETRIES = 5
&gt;&gt;&gt;&gt;&gt;&gt;&gt; feat
# base had 10/3; main changed timeout, feat changed retries -&gt; keep BOTH: 5 and 5</pre>
<p>Read it from the middle. The original had a timeout of 10 and 3 retries. Our side changed only the timeout, and the other side changed only the retries. So nobody disagrees at all, and the right answer is to keep both changes: 5 and 5. Without the base, you would have had to guess.</p>
<p>From here the way is always the same:</p>
<ol><li>Edit the file to the correct result and delete all the markers. <code>git diff --check</code> finds markers you forgot.</li>
<li>Run <code>git add src/client.py</code> to mark it as resolved.</li>
<li>Run the tests, and then <code>git merge --continue</code> or <code>git rebase --continue</code>. You can get out at any moment with <code>--abort</code>.</li></ol>
<p>Sometimes you want one side of a whole file. <code>git checkout --ours file</code> and <code>--theirs file</code> do that, but watch out: <strong>during a rebase they are swapped</strong>. "Ours" is the branch you are rebasing <em>onto</em> (main), and "theirs" is your own commit that is being replayed. If you prefer a visual tool, <code>git mergetool</code> opens one with three panes, such as vimdiff, meld or VS Code (with <code>merge.tool=vscode</code>).</p>
<p>And if you rebase a long branch again and again, you may meet the same conflict every time. Turn on <strong>rerere</strong> ("reuse recorded resolution") with <code>rerere.enabled=true</code>. Git remembers how you solved each conflict, and applies the same solution when it returns.</p>
<p>The best conflict, of course, is the one that never happens. For that we need smaller changes.</p>`,
        he: `<p>conflict הוא לא תקלה. הוא אומר ששני הצדדים שינו את אותן שורות (או שאחד ערך קובץ שהשני מחק) מאז הנקודה שבה הם נפרדו, שנקראת <strong>merge base</strong>. Git לא יכול לדעת איזו כוונה מנצחת, ולכן הוא שואל אותך.</p>
<p>כברירת מחדל הוא מראה לך רק את שתי התוצאות. חבל, כי השאלה המועילה היא "מה כל צד <em>שינה</em>?", וכדי לענות עליה חייבים לראות את המקור. הדלק את <code>zdiff3</code>, ו-Git יראה גם את ה-base:</p>
<pre>$ git config --global merge.conflictStyle zdiff3
$ git merge feat
CONFLICT (content): Merge conflict in src/client.py
Automatic merge failed; fix conflicts and then commit the result.
$ git status -s
UU src/client.py

&lt;&lt;&lt;&lt;&lt;&lt;&lt; HEAD
TIMEOUT_S = 5
RETRIES = 3
||||||| base
TIMEOUT_S = 10
RETRIES = 3
=======
TIMEOUT_S = 10
RETRIES = 5
&gt;&gt;&gt;&gt;&gt;&gt;&gt; feat
# base had 10/3; main changed timeout, feat changed retries -&gt; keep BOTH: 5 and 5</pre>
<p>קרא את זה מהאמצע. במקור היו timeout של 10 ו-3 ניסיונות. הצד שלנו שינה רק את ה-timeout, והצד השני שינה רק את מספר הניסיונות. כלומר אין כאן שום ויכוח, והתשובה הנכונה היא לשמור את שני השינויים: 5 ו-5. בלי ה-base היית צריך לנחש.</p>
<p>מכאן הדרך היא תמיד אותה דרך:</p>
<ol><li>ערוך את הקובץ לתוצאה הנכונה ומחק את כל הסימונים. <code>git diff --check</code> מוצא סימונים ששכחת.</li>
<li>הרץ <code>git add src/client.py</code> כדי לסמן שזה נפתר.</li>
<li>הרץ את הטסטים, ואז <code>git merge --continue</code> או <code>git rebase --continue</code>. אפשר לצאת בכל רגע עם <code>--abort</code>.</li></ol>
<p>לפעמים רוצים צד אחד של קובץ שלם. <code>git checkout --ours file</code> ו-<code>--theirs file</code> עושים את זה, אבל היזהר: <strong>ב-rebase הם מתהפכים</strong>. "ours" הוא ה-branch שעליו אתה עושה rebase (כלומר main), ו-"theirs" הוא ה-commit שלך שמוחל מחדש. אם נוח לך יותר עם כלי ויזואלי, <code>git mergetool</code> פותח אחד עם שלושה חלונות, כמו vimdiff, meld או VS Code (עם <code>merge.tool=vscode</code>).</p>
<p>ואם אתה עושה rebase שוב ושוב ל-branch ארוך, אולי תפגוש את אותו conflict בכל פעם. הדלק את <strong>rerere</strong> (קיצור של "reuse recorded resolution") עם <code>rerere.enabled=true</code>. Git זוכר איך פתרת כל conflict, ומחיל את אותו פתרון כשהוא חוזר.</p>
<p>ה-conflict הטוב ביותר הוא כמובן זה שלא קורה. בשביל זה צריך שינויים קטנים יותר.</p>`
      }
    },
    {
      h: { en: "Small changes, clear messages, calm pulls", he: "שינויים קטנים, הודעות ברורות, pull רגוע" },
      body: {
        en: `<p>A year from now somebody will run <code>git log</code> on a strange line and find your commit. What will it tell them? Here is a message that helps:</p>
<pre>Add jittered retry to payment client          &lt;- subject: imperative, ~50 chars, no period

Card-network timeouts spiked to 2% during peak; a fixed 1s retry caused
synchronized retry storms. Use full jitter (0..base*2^n, cap 8s), max 3
attempts, and only for idempotent calls (keyed by Idempotency-Key).
                                               &lt;- body wrapped at 72: WHY, not what
Refs: PAY-1423</pre>
<p>The subject completes the sentence "If applied, this commit will…". The body doesn't describe the code, because the diff already shows <em>what</em> changed. It explains <em>why</em>: what happened in production, what the decision was, and which simpler solution didn't work.</p>
<p><strong>Keep PRs small</strong> for the same reason, to help the person who reads. The quality of a review drops sharply after ~400 changed lines, and the classic Cisco/SmartBear study found that 200-400 lines per review session is optimal. Separate a refactor from a change in behaviour, release behind a feature flag, or stack several PRs.</p>
<p>Inside the PR, make one logical change per commit, and make sure that each commit builds. It looks like an extra effort today, but it's what makes <code>git bisect</code> and <code>git revert</code> work on the day you need them.</p>
<p>Finally, a few settings that make daily work quieter. Read the comments, because the first and the third are alternatives and you should choose one:</p>
<pre>$ git config --global pull.rebase true        # pull = fetch + rebase, no "Merge branch 'main' of ..." noise
$ git config --global rebase.autoStash true   # stash dirty tree around the rebase
$ git config --global pull.ff only            # alternative: refuse anything but fast-forward
$ git config --global push.autoSetupRemote true</pre>
<p>With <code>pull.rebase true</code>, your local commits are placed on top of what arrived, without a merge commit for every pull. With <code>pull.ff only</code>, Git stops and lets you decide. The last line saves you from typing the upstream on the first push of each new branch.</p>
<p>Now go back to the two people from the beginning. The answer isn't "never use rebase". It's a short agreement: each of us rebases only what is ours, we merge what is shared, and every forced push goes with a lease. Teams that agree on these three sentences rarely see a commit twice.</p>
<p>If the duplicated commits have already happened to you, continue to <a href="#/lesson/git-undo-rescue">undo and rescue</a>. For what makes a PR easy to review, continue to <a href="#/lesson/pr-code-review-quality">code review quality</a>.</p>`,
        he: `<p>בעוד שנה מישהו יריץ <code>git log</code> על שורה מוזרה וימצא את ה-commit שלך. מה הוא יספר לו? הנה הודעה שעוזרת:</p>
<pre>Add jittered retry to payment client          &lt;- subject: imperative, ~50 chars, no period

Card-network timeouts spiked to 2% during peak; a fixed 1s retry caused
synchronized retry storms. Use full jitter (0..base*2^n, cap 8s), max 3
attempts, and only for idempotent calls (keyed by Idempotency-Key).
                                               &lt;- body wrapped at 72: WHY, not what
Refs: PAY-1423</pre>
<p>ה-subject משלים את המשפט "If applied, this commit will…". ה-body לא מתאר את הקוד, כי ה-diff כבר מראה <em>מה</em> השתנה. הוא מסביר <em>למה</em>: מה קרה בפרודקשן, מה הוחלט, ואיזה פתרון פשוט יותר לא עבד.</p>
<p><strong>שמור על PRs קטנים</strong> מאותה סיבה, כדי לעזור למי שקורא. איכות ה-review צונחת אחרי ~400 שורות ששונו, והמחקר הקלאסי של Cisco/SmartBear מצא ש-200-400 שורות לסשן review הן האופטימום. הפרד בין refactor לשינוי התנהגות, שחרר מאחורי feature flag, או בנה stack של כמה PRs.</p>
<p>בתוך ה-PR עשה שינוי לוגי אחד לכל commit, וודא שכל commit עובר build. היום זה נראה כמו מאמץ מיותר, אבל זה מה שגורם ל-<code>git bisect</code> ול-<code>git revert</code> לעבוד ביום שתצטרך אותם.</p>
<p>ולסיום, כמה הגדרות שהופכות את היומיום לשקט יותר. קרא את ההערות, כי הראשונה והשלישית הן חלופות וצריך לבחור אחת מהן:</p>
<pre>$ git config --global pull.rebase true        # pull = fetch + rebase, no "Merge branch 'main' of ..." noise
$ git config --global rebase.autoStash true   # stash dirty tree around the rebase
$ git config --global pull.ff only            # alternative: refuse anything but fast-forward
$ git config --global push.autoSetupRemote true</pre>
<p>עם <code>pull.rebase true</code>, ה-commits המקומיים שלך מונחים מעל מה שהגיע, בלי merge commit על כל pull. עם <code>pull.ff only</code>, Git נעצר ונותן לך להחליט. השורה האחרונה חוסכת לך להקליד את ה-upstream ב-push הראשון של כל branch חדש.</p>
<p>עכשיו חזור לשני האנשים מההתחלה. התשובה היא לא "אף פעם לא rebase". היא הסכם קצר: כל אחד עושה rebase רק למה ששלו, למה שמשותף עושים merge, וכל force-push הולך עם lease. צוותים שמסכימים על שלושת המשפטים האלה כמעט לא רואים commit פעמיים.</p>
<p>אם ה-commits הכפולים כבר קרו לך, המשך אל <a href="#/lesson/git-undo-rescue">undo והצלה</a>. כדי להבין מה הופך PR לקל ל-review, המשך אל <a href="#/lesson/pr-code-review-quality">איכות של code review</a>.</p>`
      }
    }
  ],
  handsOn: [
    { cmd: "git log --oneline --graph --decorate --all -20", what: { en: "See the real shape of history: merges, branches, where each ref points.", he: "לראות את הצורה האמיתית של ההיסטוריה: merges, branches, ולאן כל ref מצביע." } },
    { cmd: "git commit --fixup=HEAD~2 && git rebase -i --autosquash origin/main", what: { en: "Fold a review fix into the commit it belongs to.", he: "לקפל תיקון מה-review לתוך ה-commit שהוא שייך אליו." } },
    { cmd: "git config --global merge.conflictStyle zdiff3 && git config --global rerere.enabled true", what: { en: "See the base in conflicts and let Git remember your resolutions.", he: "לראות את ה-base ב-conflicts ולתת ל-Git לזכור את הפתרונות שלך." } },
    { cmd: "git push --force-with-lease --force-if-includes", what: { en: "The only acceptable way to push a rebased branch.", he: "הדרך המקובלת היחידה לעשות push ל-branch אחרי rebase." } },
    { cmd: "git merge-base main feat && git diff main...feat --stat", what: { en: "Find the common ancestor and what the branch changed since it (three dots = vs merge base).", he: "למצוא את האב המשותף ומה ה-branch שינה מאז (שלוש נקודות = מול ה-merge base)." } }
  ],
  mnemonic: {
    en: "Merge = true story, rebase = edited story. Rebase what's yours, merge what's shared, and always lease your force.",
    he: "Merge = הסיפור האמיתי, rebase = הסיפור הערוך. rebase למה ששלך, merge למה שמשותף, ו-force תמיד עם lease."
  },
  pitfalls: [
    { en: "Rebasing a shared branch and force-pushing: teammates' next pull duplicates commits or silently drops their work.", he: "לעשות rebase ל-branch משותף ו-force-push: ה-pull הבא של חברי הצוות משכפל commits או מעלים בשקט את העבודה שלהם." },
    { en: "Forgetting that --ours/--theirs flip during a rebase and keeping the wrong side of a conflict.", he: "לשכוח ש---ours/--theirs מתהפכים ב-rebase ולשמור את הצד הלא נכון של ה-conflict." },
    { en: "Committing conflict markers. Run git diff --check (or a pre-commit hook) before git add.", he: "לעשות commit עם סימוני conflict. תריץ git diff --check (או pre-commit hook) לפני git add." },
    { en: "Giant PRs with mixed refactor + feature: reviewers skim, bugs slip through, and reverting one part means reverting everything.", he: "PR-ים ענקיים שמערבבים refactor עם פיצ'ר: ה-reviewers מרפרפים, באגים עוברים, ו-revert לחלק אחד אומר revert להכל." }
  ],
  interview: [
    { q: { en: "Merge vs rebase — which do you use and when?", he: "Merge או rebase — במה אתה משתמש ומתי?" },
      a: { en: "Rebase (often interactive) for my own branch to stay current with main and to clean up commits before review; merge — or the team's chosen squash/rebase-merge — to land it. Never rebase a branch others have pulled. Merge commits are right for long-lived/release branches where the true topology matters.", he: "rebase (הרבה פעמים interactive) ל-branch שלי, כדי להישאר מעודכן מול main ולנקות commits לפני review; merge — או ה-squash/rebase-merge שהצוות בחר — כדי להכניס אותו. אף פעם לא rebase ל-branch שאחרים עשו לו pull. merge commits מתאימים ל-branches ארוכי חיים או release branches, שבהם הטופולוגיה האמיתית חשובה." } },
    { q: { en: "What does --force-with-lease protect against that --force doesn't?", he: "מפני מה --force-with-lease מגן ש---force לא?" },
      a: { en: "It's a compare-and-swap: the push succeeds only if the remote ref still equals what my remote-tracking ref says. If a teammate pushed since my last fetch, it is rejected instead of erasing their commits. --force-if-includes closes the gap where an automatic fetch updated my tracking ref without me integrating.", he: "זה compare-and-swap: ה-push מצליח רק אם ה-ref בשרת עדיין שווה למה שה-remote-tracking ref שלי אומר. אם חבר צוות עשה push מאז ה-fetch האחרון שלי, ה-push נדחה במקום למחוק לו commits. --force-if-includes סוגר את הפרצה שבה fetch אוטומטי עדכן את ה-tracking ref שלי בלי ששילבתי." } }
  ],
  quiz: [
    { q: { en: "main has not moved since you branched. git merge feat produces...", he: "main לא זז מאז שפתחת branch. git merge feat מייצר..." },
      options: [
        { en: "A merge commit with two parents", he: "merge commit עם שני הורים" },
        { en: "A fast-forward: main's pointer just moves to feat's tip, no new commit", he: "fast-forward: המצביע של main פשוט זז לקצה של feat, בלי commit חדש" },
        { en: "A squashed commit", he: "commit אחד מאוחד (squash)" },
        { en: "A conflict", he: "conflict" }
      ], answer: 1,
      explain: { en: "If the target is an ancestor of the source, Git just moves the ref (unless --no-ff forces a merge commit).", he: "אם היעד הוא אב קדמון של המקור, Git פשוט מזיז את ה-ref (אלא אם --no-ff מכריח merge commit)." } },
    { q: { en: "You rebased your PR branch onto the latest main. Why does a plain git push get rejected?", he: "עשית rebase ל-branch של ה-PR על ה-main העדכני. למה git push רגיל נדחה?" },
      options: [
        { en: "Rebased branches can't be pushed", he: "אי אפשר לעשות push ל-branch אחרי rebase" },
        { en: "The remote branch tip is no longer an ancestor of your new commits (they have new hashes), so it's not a fast-forward", he: "הקצה של ה-branch בשרת כבר לא אב קדמון של ה-commits החדשים שלך (יש להם hashes חדשים), אז זה לא fast-forward" },
        { en: "Branch protection always blocks rebased commits", he: "branch protection תמיד חוסם commits אחרי rebase" },
        { en: "You need to run git gc first", he: "צריך להריץ git gc קודם" }
      ], answer: 1,
      explain: { en: "Rebase replaced your commits with new ones; the old tip on the server would be discarded, so Git demands a force — use --force-with-lease.", he: "ה-rebase החליף את ה-commits שלך בחדשים; הקצה הישן בשרת ייזרק, אז Git דורש force — תשתמש ב---force-with-lease." } },
    { q: { en: "During git rebase main, you run git checkout --theirs config.yaml. Whose version do you get?", he: "באמצע git rebase main אתה מריץ git checkout --theirs config.yaml. של מי הגרסה שתקבל?" },
      options: [
        { en: "main's version", he: "הגרסה של main" },
        { en: "Your branch's commit being replayed", he: "ה-commit מה-branch שלך שמשוחזר" },
        { en: "The merge base version", he: "הגרסה של ה-merge base" },
        { en: "The remote's version", he: "הגרסה של השרת" }
      ], answer: 1,
      explain: { en: "Rebase checks out main and replays your commits onto it, so \"ours\" = main (upstream) and \"theirs\" = your commit. The opposite of a merge.", he: "rebase עושה checkout ל-main ומשחזר עליו את ה-commits שלך, אז \"ours\" = main (upstream) ו-\"theirs\" = ה-commit שלך. הפוך מ-merge." } },
    { q: { en: "What does rerere.enabled=true do?", he: "מה עושה rerere.enabled=true?" },
      options: [
        { en: "Retries failed pushes", he: "מנסה שוב push-ים שנכשלו" },
        { en: "Records conflict resolutions and replays them automatically when the same conflict recurs", he: "מתעד פתרונות של conflicts ומחיל אותם אוטומטית כשאותו conflict חוזר" },
        { en: "Rebases on every pull", he: "עושה rebase בכל pull" },
        { en: "Re-runs hooks after rebase", he: "מריץ שוב hooks אחרי rebase" }
      ], answer: 1,
      explain: { en: "Reuse Recorded Resolution. Essential when repeatedly rebasing long branches or re-doing a merge.", he: "Reuse Recorded Resolution. חיוני כשעושים rebase שוב ושוב ל-branches ארוכים או מבצעים merge מחדש." } }
  ],
  playground: "terminal",
  related: ["git-internals", "git-undo-rescue", "cicd-github-actions", "pr-code-review-quality"]
});

/* ------------------------------------------------------------
   3. Undo & rescue
   ------------------------------------------------------------ */
INFRA.lessons.push({
  id: "git-undo-rescue",
  track: "git",
  order: 3,
  icon: "🛟",
  level: 2,
  minutes: 21,
  title: { en: "Undo & rescue: reset, revert, reflog and leaked secrets", he: "Undo והצלה: reset, revert, reflog ו-secrets שדלפו" },
  tldr: {
    en: "Almost nothing committed is ever lost: the reflog remembers every place HEAD and your branches have been for ~90 days. Rewrite private history with reset/amend, undo shared history with revert — and a pushed secret is compromised the moment it lands, so rotate first, scrub second.",
    he: "כמעט שום דבר שעשית לו commit לא הולך לאיבוד: ה-reflog זוכר כל מקום שבו HEAD וה-branches שלך היו, בערך 90 יום. היסטוריה פרטית משכתבים עם reset/amend, היסטוריה משותפת מבטלים עם revert — ו-secret שעשית לו push נחשב דלוף ברגע שהוא נוחת, אז קודם מחליפים אותו ורק אחר כך מנקים."
  },
  intro: {
    en: `<p>It's late in the day. You want to drop the last commit, type <code>git reset --hard HEAD~3</code> instead of <code>HEAD~1</code>, and press Enter. Three commits are gone from the log. Your first instinct is to type more commands, quickly, until it looks right again.</p>
<p>Take your hands off the keyboard for a moment. Git kept those commits, and it even wrote down where you were a second ago. In this lesson we'll separate the three "undo" commands that everyone confuses, learn to read Git's diary, and see the one case where undoing isn't enough: a password that was already pushed. At the end you'll have a table that answers "what do I run now?" for the next bad evening.</p>`,
    he: `<p>סוף היום. אתה רוצה לזרוק את ה-commit האחרון, מקליד <code>git reset --hard HEAD~3</code> במקום <code>HEAD~1</code>, ולוחץ Enter. שלושה commits נעלמו מהלוג. האינסטינקט הראשון הוא להקליד עוד פקודות, מהר, עד שזה ייראה שוב בסדר.</p>
<p>הורד לרגע את הידיים מהמקלדת. Git שמר את ה-commits האלה, ואפילו רשם איפה היית לפני שנייה. בשיעור הזה נפריד בין שלוש פקודות ה"ביטול" שכולם מתבלבלים ביניהן, נלמד לקרוא את היומן של Git, ונראה את המקרה היחיד שבו ביטול לא מספיק: סיסמה שכבר עלתה ב-push. בסוף תהיה לך טבלה שעונה על "מה אני מריץ עכשיו?" לערב הרע הבא.</p>`
  },
  analogy: {
    en: "Git is a building with a security camera on every door. reset is moving the \"you are here\" sign — the rooms you left are still there. revert is putting up a new sign saying \"ignore the change in room 12\" — nothing is torn down, everyone sees the correction. The reflog is the camera footage: even after you moved the signs badly, you can rewind and see exactly where you were at 14:02.",
    he: "Git הוא בניין עם מצלמת אבטחה על כל דלת. reset זה להזיז את השלט \"אתה נמצא כאן\" — החדרים שעזבת עדיין שם. revert זה לתלות שלט חדש: \"תתעלמו מהשינוי בחדר 12\" — שום דבר לא נהרס, וכולם רואים את התיקון. ה-reflog הוא צילומי המצלמה: גם אחרי שהזזת את השלטים לא נכון, אפשר להריץ אחורה ולראות בדיוק איפה היית ב-14:02."
  },
  sections: [
    {
      h: { en: "Three commands that all sound like \"undo\"", he: "שלוש פקודות שכולן נשמעות כמו \"בטל\"" },
      body: {
        en: `<p>The names restore, reset and revert are almost the same word. The easiest way to keep them apart is to ask what each one touches.</p>
<p><strong><code>git restore</code></strong> touches <em>files</em>, and never history. <code>git restore app.py</code> throws away changes you haven't staged, by copying the file from the index. <code>git restore --staged app.py</code> takes the file out of the staging area. <code>git restore --source=HEAD~3 app.py</code> brings back an old version of it.</p>
<p><strong><code>git reset &lt;commit&gt;</code></strong> moves the <em>pointer of the current branch</em>. The commits themselves stay where they were. What changes between its three modes is how much gets dragged along with the pointer:</p>
<table>
<tr><th>Mode</th><th>Branch ref</th><th>Index</th><th>Working tree</th><th>Typical use</th></tr>
<tr><td><code>--soft</code></td><td>moved</td><td>kept</td><td>kept</td><td>Squash last N commits: <code>reset --soft HEAD~3 &amp;&amp; commit</code></td></tr>
<tr><td><code>--mixed</code> (default)</td><td>moved</td><td>reset</td><td>kept</td><td>Un-commit and re-stage differently</td></tr>
<tr><td><code>--hard</code></td><td>moved</td><td>reset</td><td><strong>reset</strong></td><td>Throw everything away — uncommitted work is gone for real</td></tr>
</table>
<p>Go down the "Working tree" column and you'll see why only the last mode is dangerous. <code>--soft</code> and <code>--mixed</code> never touch your files. <code>--hard</code> overwrites them, and work that you never committed is really gone.</p>
<p><strong><code>git revert &lt;commit&gt;</code></strong> doesn't move anything back. It creates a <em>new</em> commit with the opposite change, so history only grows. That's what makes it the only safe undo on <code>main</code>, or on anything that others have already pulled:</p>
<pre>$ git revert 8e7d6c5
[main 2c4e6a8] Revert "Enable new pricing engine"
 3 files changed, 4 insertions(+), 41 deletions(-)

$ git revert -m 1 a1b2c3d     # undo a MERGE commit: -m 1 = keep parent 1 (main) as mainline
</pre>
<p>The second command is for merges. A merge commit has two parents, so Git needs to know which side is the main line. <code>-m 1</code> says "keep parent 1", which is usually <code>main</code>.</p>
<blockquote>⚠️ Production tip: after you revert a merge, Git still considers those feature commits "already merged". If you fix the branch and merge it again, only the new commits come in, and half of the feature is missing. First <code>git revert</code> the revert commit, and then merge the fixes.</blockquote>
<p>Three smaller commands complete the daily set. <code>git commit --amend</code> fixes the message of the last commit or adds a file you forgot. It rewrites the commit, so use it only before a push. <code>git stash push -u -m "wip"</code> puts unfinished work aside, including untracked files thanks to <code>-u</code>, and <code>git stash pop</code> brings it back. And <code>git cherry-pick -x &lt;sha&gt;</code> copies one commit to another branch, for example a hotfix to <code>release/2.3</code>, while <code>-x</code> records in the message where it came from ("cherry picked from commit ...").</p>
<p>So reset only moved a pointer, and our three commits still exist somewhere. How do we find them?</p>`,
        he: `<p>השמות restore, reset ו-revert הם כמעט אותה מילה. הדרך הקלה להבדיל ביניהן היא לשאול במה כל אחת נוגעת.</p>
<p><strong><code>git restore</code></strong> נוגעת ב<em>קבצים</em>, ואף פעם לא בהיסטוריה. <code>git restore app.py</code> זורקת שינויים שלא הכנסת ל-staging, על ידי העתקה של הקובץ מה-index. <code>git restore --staged app.py</code> מוציאה את הקובץ מה-staging. <code>git restore --source=HEAD~3 app.py</code> מחזירה גרסה ישנה שלו.</p>
<p><strong><code>git reset &lt;commit&gt;</code></strong> מזיזה את <em>המצביע של ה-branch הנוכחי</em>. ה-commits עצמם נשארים במקומם. מה שמשתנה בין שלושת המצבים שלה הוא כמה דברים נגררים יחד עם המצביע:</p>
<table>
<tr><th>Mode</th><th>Branch ref</th><th>Index</th><th>Working tree</th><th>שימוש טיפוסי</th></tr>
<tr><td><code>--soft</code></td><td>זז</td><td>נשמר</td><td>נשמר</td><td>לאחד את N ה-commits האחרונים: <code>reset --soft HEAD~3 &amp;&amp; commit</code></td></tr>
<tr><td><code>--mixed</code> (ברירת מחדל)</td><td>זז</td><td>מתאפס</td><td>נשמר</td><td>לבטל commit ולהכין מחדש בצורה אחרת</td></tr>
<tr><td><code>--hard</code></td><td>זז</td><td>מתאפס</td><td><strong>מתאפס</strong></td><td>לזרוק הכל — עבודה שלא עשית לה commit נעלמת באמת</td></tr>
</table>
<p>עבור על העמודה Working tree מלמעלה למטה ותראה למה רק המצב האחרון מסוכן. <code>--soft</code> ו-<code>--mixed</code> אף פעם לא נוגעים בקבצים שלך. <code>--hard</code> דורס אותם, ועבודה שלא עשית לה commit באמת אבודה.</p>
<p><strong><code>git revert &lt;commit&gt;</code></strong> לא מזיזה שום דבר אחורה. היא יוצרת commit <em>חדש</em> עם השינוי ההפוך, ולכן ההיסטוריה רק גדלה. זה מה שהופך אותה לביטול הבטוח היחיד על <code>main</code>, או על כל דבר שאחרים כבר משכו:</p>
<pre>$ git revert 8e7d6c5
[main 2c4e6a8] Revert "Enable new pricing engine"
 3 files changed, 4 insertions(+), 41 deletions(-)

$ git revert -m 1 a1b2c3d     # undo a MERGE commit: -m 1 = keep parent 1 (main) as mainline
</pre>
<p>הפקודה השנייה מיועדת ל-merges. ל-merge commit יש שני הורים, ולכן Git צריך לדעת איזה צד הוא הקו הראשי. <code>-m 1</code> אומר "שמור את הורה 1", שהוא בדרך כלל <code>main</code>.</p>
<blockquote>⚠️ טיפ לפרודקשן: אחרי revert ל-merge, Git עדיין מחשיב את ה-commits של הפיצ'ר כ"כבר ממוזגים". אם תתקן את ה-branch ותעשה לו merge שוב, ייכנסו רק ה-commits החדשים, וחצי מהפיצ'ר יהיה חסר. קודם עשה <code>git revert</code> ל-commit של ה-revert, ורק אז merge לתיקונים.</blockquote>
<p>שלוש פקודות קטנות יותר משלימות את הסט היומי. <code>git commit --amend</code> מתקנת את ההודעה של ה-commit האחרון או מוסיפה קובץ ששכחת. היא משכתבת את ה-commit, ולכן משתמשים בה רק לפני push. <code>git stash push -u -m "wip"</code> שמה בצד עבודה לא גמורה, כולל קבצים שלא במעקב בזכות <code>-u</code>, ו-<code>git stash pop</code> מחזירה אותה. ו-<code>git cherry-pick -x &lt;sha&gt;</code> מעתיקה commit אחד ל-branch אחר, למשל hotfix אל <code>release/2.3</code>, כש-<code>-x</code> רושם בהודעה מאיפה הוא הגיע ("cherry picked from commit ...").</p>
<p>אז reset רק הזיזה מצביע, ושלושת ה-commits שלנו עדיין קיימים איפשהו. איך מוצאים אותם?</p>`
      }
    },
    {
      h: { en: "Git keeps a diary", he: "Git מנהל יומן" },
      body: {
        en: `<p>Every time HEAD or a branch moves, whether by commit, reset, rebase, checkout, merge, pull or amend, Git adds a line to a diary called the <strong>reflog</strong>. It lives in <code>.git/logs/HEAD</code> and in <code>.git/logs/refs/heads/&lt;branch&gt;</code>.</p>
<p>Commits that nothing points at aren't deleted right away either. <code>git gc</code> cleans them only after their lines in the diary expire: <strong>90 days</strong> for reachable entries (<code>gc.reflogExpire</code>) and <strong>30 days</strong> for unreachable ones (<code>gc.reflogExpireUnreachable</code>). So you have weeks, not minutes.</p>
<p>Here is our bad evening, with its solution. Look for the line that describes the place where you were just <em>before</em> the reset:</p>
<pre># Oops: reset --hard to the wrong commit, 3 commits "gone"
$ git reset --hard HEAD~3
HEAD is now at 4b8e2d1 Bump deps
$ git reflog -6
4b8e2d1 (HEAD -&gt; feat) HEAD@{0}: reset: moving to HEAD~3
9f8e7d6 HEAD@{1}: commit: Add retry metrics
5c4b3a2 HEAD@{2}: commit: Handle 429 from card network
1a2b3c4 HEAD@{3}: commit: Add retry client
4b8e2d1 HEAD@{4}: checkout: moving from main to feat
$ git reset --hard HEAD@{1}       # or: git reset --hard 9f8e7d6
HEAD is now at 9f8e7d6 Add retry metrics

# A rebase went wrong? ORIG_HEAD holds where you were before it
$ git reset --hard ORIG_HEAD
$ git reflog show feat@{2.hours.ago}   # time-based lookup works too</pre>
<p><code>HEAD@{0}</code> is the mistake, and <code>HEAD@{1}</code> is where you stood one step earlier, on "Add retry metrics". Resetting to it brings all three commits back, because each commit knows its parent. For a rebase that went wrong there is a shortcut: <code>ORIG_HEAD</code> holds the place you were in before it started.</p>
<p><strong>A deleted branch</strong> comes back the same way, because a branch is only a name. Git even printed the id when you deleted it: <code>Deleted branch feat/retry (was 9f8e7d6).</code> So <code>git branch feat/retry 9f8e7d6</code> restores it. If that output is gone, <code>git reflog</code> has a line that says "checkout: moving from feat/retry to main".</p>
<p>A few commits never entered any diary, for example a stash that you dropped, or an object that arrived and was never checked out. For those there is <code>git fsck --lost-found --no-reflogs</code>, which lists commits that nothing points at.</p>
<blockquote>⚠️ Production tip: the reflog is <strong>local and is never pushed</strong>. If a commit existed only on a laptop that was wiped, it's gone. When a shared branch was overwritten on the server, use the host's own push log: the "Activity" view and API on GitHub show the SHA before and after a force-push, and GitLab has audit events.</blockquote>
<p>The diary is wonderful news when you've lost something. It's bad news when you want something to disappear, because Git is just as good at keeping what you never wanted it to have.</p>`,
        he: `<p>בכל פעם ש-HEAD או branch זזים, בגלל commit, reset, rebase, checkout, merge, pull או amend, Git מוסיף שורה ליומן שנקרא <strong>reflog</strong>. הוא נמצא ב-<code>.git/logs/HEAD</code> וב-<code>.git/logs/refs/heads/&lt;branch&gt;</code>.</p>
<p>גם commits ששום דבר לא מצביע עליהם לא נמחקים מיד. <code>git gc</code> מנקה אותם רק אחרי שהשורות שלהם ביומן פגות: <strong>90 יום</strong> לרשומות נגישות (<code>gc.reflogExpire</code>) ו-<strong>30 יום</strong> ללא נגישות (<code>gc.reflogExpireUnreachable</code>). כלומר יש לך שבועות, לא דקות.</p>
<p>הנה הערב הרע שלנו, יחד עם הפתרון. חפש את השורה שמתארת את המקום שבו היית רגע <em>לפני</em> ה-reset:</p>
<pre># Oops: reset --hard to the wrong commit, 3 commits "gone"
$ git reset --hard HEAD~3
HEAD is now at 4b8e2d1 Bump deps
$ git reflog -6
4b8e2d1 (HEAD -&gt; feat) HEAD@{0}: reset: moving to HEAD~3
9f8e7d6 HEAD@{1}: commit: Add retry metrics
5c4b3a2 HEAD@{2}: commit: Handle 429 from card network
1a2b3c4 HEAD@{3}: commit: Add retry client
4b8e2d1 HEAD@{4}: checkout: moving from main to feat
$ git reset --hard HEAD@{1}       # or: git reset --hard 9f8e7d6
HEAD is now at 9f8e7d6 Add retry metrics

# A rebase went wrong? ORIG_HEAD holds where you were before it
$ git reset --hard ORIG_HEAD
$ git reflog show feat@{2.hours.ago}   # time-based lookup works too</pre>
<p><code>HEAD@{0}</code> הוא הטעות, ו-<code>HEAD@{1}</code> הוא המקום שבו עמדת צעד אחד קודם, על "Add retry metrics". לעשות אליו reset מחזיר את שלושת ה-commits, כי כל commit יודע מי ההורה שלו. ל-rebase שהשתבש יש קיצור דרך: <code>ORIG_HEAD</code> מחזיק את המקום שבו היית לפני שהוא התחיל.</p>
<p><strong>branch שנמחק</strong> חוזר באותה דרך, כי branch הוא רק שם. Git אפילו הדפיס את ה-id כשמחקת אותו: <code>Deleted branch feat/retry (was 9f8e7d6).</code> אז <code>git branch feat/retry 9f8e7d6</code> משחזר אותו. אם הפלט הזה כבר איננו, ב-<code>git reflog</code> יש שורה שאומרת "checkout: moving from feat/retry to main".</p>
<p>יש מעט commits שאף פעם לא נכנסו לשום יומן, למשל stash שזרקת, או object שהגיע ואף פעם לא עשו לו checkout. בשביל אלה יש את <code>git fsck --lost-found --no-reflogs</code>, שמציג commits ששום דבר לא מצביע עליהם.</p>
<blockquote>⚠️ טיפ לפרודקשן: ה-reflog הוא <strong>מקומי ואף פעם לא עולה ב-push</strong>. אם commit היה קיים רק על לפטופ שנמחק, הוא אבד. כש-branch משותף נדרס בשרת, השתמש בלוג ה-push של ספק ה-hosting: ב-GitHub, תצוגת ה-"Activity" וה-API מראים את ה-SHA לפני ואחרי force-push, וב-GitLab יש audit events.</blockquote>
<p>היומן הוא חדשות נהדרות כשאיבדת משהו. הוא חדשות רעות כשאתה רוצה שמשהו ייעלם, כי Git טוב באותה מידה בלשמור גם את מה שלא רצית שיהיה לו.</p>`
      }
    },
    {
      h: { en: "The secret that can't be un-pushed", he: "הסוד שאי אפשר להחזיר" },
      body: {
        en: `<p>You notice that a commit you pushed yesterday contains an AWS key. The natural reaction is to remove it from history as quickly as possible. It's the wrong first step.</p>
<p>Once a key lands in a public repo, assume that it's compromised. Scrapers follow GitHub's public event stream, and leaked keys are typically tried within minutes. A private repo is better, but not by much: every clone, fork, CI cache and PR ref already has a copy. Cleaning your copy doesn't clean theirs. So the order is:</p>
<ol><li><strong>Revoke or rotate the secret now.</strong> Deactivate the IAM key, change the database password, revoke the token. Then check the usage logs (CloudTrail and similar) for signs of abuse.</li>
<li>Remove it from the current version in a normal commit, and move it to a secret manager.</li>
<li>If needed, rewrite history so that it stops spreading. This is mandatory if the repo is about to become public.</li></ol>
<p>For the third step the Git project recommends <code>git filter-repo</code>. The sample shows its two common uses, dropping a whole file and replacing a string everywhere, and then BFG, an older tool that does the same:</p>
<pre># git filter-repo (recommended by the Git project; replaces filter-branch)
$ pip install git-filter-repo
$ git clone --mirror git@github.com:acme/payments.git &amp;&amp; cd payments.git
$ git filter-repo --invert-paths --path config/.env              # drop a file from all history
$ echo 'AKIAIOSFODNN7EXAMPLE==&gt;***REMOVED***' &gt; ../replacements.txt
$ git filter-repo --replace-text ../replacements.txt              # scrub a string everywhere
$ git push --force --mirror git@github.com:acme/payments.git   # filter-repo removes the origin remote

# BFG Repo-Cleaner (Java, older, fast)
$ java -jar bfg.jar --delete-files .env --replace-text passwords.txt payments.git
$ git reflog expire --expire=now --all &amp;&amp; git gc --prune=now --aggressive</pre>
<p>Notice that this is done on a fresh mirror clone and ends with a forced push of everything. Every commit after the leak gets a new hash. All your collaborators must clone again, because an ordinary pull would merge the dirty history right back in.</p>
<p>Even then the old commits may stay reachable on the host, through PR refs (<code>refs/pull/*</code>), forks and cached views. GitHub and GitLab both document a support request for purging them. This is why step 1 can't be skipped: rotation is the only step that really closes the door.</p>
<blockquote>💡 Real world: prevention is cheaper than cleanup. Turn on push protection and secret scanning at the host, and add a pre-commit scanner (gitleaks, trufflehog), so that the key is blocked before it leaves the laptop.</blockquote>`,
        he: `<p>אתה שם לב שב-commit שעשית לו push אתמול יש מפתח של AWS. התגובה הטבעית היא להוציא אותו מההיסטוריה כמה שיותר מהר. זה הצעד הראשון הלא נכון.</p>
<p>ברגע שמפתח נוחת ב-repo ציבורי, הנח שהוא דלף. scrapers עוקבים אחרי ה-event stream הציבורי של GitHub, ומפתחות שדלפו נבדקים בדרך כלל תוך דקות. repo פרטי הוא טוב יותר, אבל לא בהרבה: לכל clone, fork, cache של CI ו-ref של PR כבר יש עותק. לנקות את העותק שלך לא מנקה את שלהם. לכן הסדר הוא:</p>
<ol><li><strong>בטל או החלף את ה-secret עכשיו.</strong> השבת את מפתח ה-IAM, החלף את הסיסמה של ה-database, בטל את ה-token. אחר כך בדוק בלוגים של השימוש (CloudTrail ודומיו) אם יש סימנים לניצול.</li>
<li>הסר אותו מהגרסה הנוכחית ב-commit רגיל, והעבר אותו ל-secret manager.</li>
<li>אם צריך, שכתב את ההיסטוריה כדי שהוא יפסיק להתפשט. זו חובה אם ה-repo עומד להיות ציבורי.</li></ol>
<p>לצעד השלישי פרויקט Git ממליץ על <code>git filter-repo</code>. הדוגמה מראה את שני השימושים הנפוצים שלו, הסרה של קובץ שלם והחלפה של מחרוזת בכל מקום, ואחריהם את BFG, כלי ותיק יותר שעושה אותו דבר:</p>
<pre># git filter-repo (recommended by the Git project; replaces filter-branch)
$ pip install git-filter-repo
$ git clone --mirror git@github.com:acme/payments.git &amp;&amp; cd payments.git
$ git filter-repo --invert-paths --path config/.env              # drop a file from all history
$ echo 'AKIAIOSFODNN7EXAMPLE==&gt;***REMOVED***' &gt; ../replacements.txt
$ git filter-repo --replace-text ../replacements.txt              # scrub a string everywhere
$ git push --force --mirror git@github.com:acme/payments.git   # filter-repo removes the origin remote

# BFG Repo-Cleaner (Java, older, fast)
$ java -jar bfg.jar --delete-files .env --replace-text passwords.txt payments.git
$ git reflog expire --expire=now --all &amp;&amp; git gc --prune=now --aggressive</pre>
<p>שים לב שעושים את זה על mirror clone טרי, ומסיימים ב-push כפוי של הכול. כל commit שאחרי הדליפה מקבל hash חדש. כל השותפים חייבים לעשות clone מחדש, כי pull רגיל יחזיר את ההיסטוריה המלוכלכת פנימה דרך merge.</p>
<p>גם אז ה-commits הישנים עלולים להישאר נגישים אצל ספק ה-hosting, דרך refs של PRs (<code>refs/pull/*</code>), דרך forks ודרך תצוגות שנשמרו ב-cache. ל-GitHub ול-GitLab יש תיעוד של בקשת support לניקוי שלהם. לכן אי אפשר לדלג על צעד 1: ההחלפה היא הצעד היחיד שבאמת סוגר את הדלת.</p>
<blockquote>💡 מהעולם האמיתי: מניעה זולה יותר מניקוי. הדלק push protection ו-secret scanning אצל ספק ה-hosting, והוסף scanner ב-pre-commit (gitleaks, trufflehog), כדי שהמפתח ייחסם לפני שהוא יוצא מהלפטופ.</blockquote>`
      }
    },
    {
      h: { en: "What do I run now?", he: "מה אני מריץ עכשיו?" },
      body: {
        en: `<p>In a stressful moment nobody wants to think about pointers. So here is everything we covered, sorted by the situation you're in. The last column is the one to check before you press Enter, because a "Yes" there means that you shouldn't do it to commits that others have already pulled:</p>
<table>
<tr><th>Situation</th><th>Command</th><th>Rewrites history?</th></tr>
<tr><td>Discard local edits to a file</td><td><code>git restore file</code></td><td>No</td></tr>
<tr><td>Unstage a file</td><td><code>git restore --staged file</code></td><td>No</td></tr>
<tr><td>Typo in last commit msg / forgot a file (not pushed)</td><td><code>git commit --amend</code></td><td>Yes (1 commit)</td></tr>
<tr><td>Undo last 2 commits, keep the changes</td><td><code>git reset --soft HEAD~2</code></td><td>Yes</td></tr>
<tr><td>Throw away local commits, match the server</td><td><code>git fetch &amp;&amp; git reset --hard origin/main</code></td><td>Yes (local)</td></tr>
<tr><td>Bad commit already on main</td><td><code>git revert &lt;sha&gt;</code></td><td>No</td></tr>
<tr><td>Bad merge already on main</td><td><code>git revert -m 1 &lt;merge-sha&gt;</code></td><td>No</td></tr>
<tr><td>Need to switch branches with dirty work</td><td><code>git stash push -u</code> → <code>git stash pop</code></td><td>No</td></tr>
<tr><td>Hotfix needed on a release branch</td><td><code>git cherry-pick -x &lt;sha&gt;</code></td><td>No</td></tr>
<tr><td>"Lost" commits after reset/rebase/amend</td><td><code>git reflog</code> → <code>git reset --hard HEAD@{n}</code> or <code>git branch rescue &lt;sha&gt;</code></td><td>Restores</td></tr>
<tr><td>Deleted a branch</td><td><code>git branch name &lt;sha-from-reflog&gt;</code></td><td>Restores</td></tr>
<tr><td>Pushed a secret</td><td>Rotate → remove → <code>git filter-repo</code> + force push + re-clone</td><td>Yes (everything)</td></tr>
</table>
<p>Did you see the pattern? Commands that say "No" add something or change only files, so you can use them anywhere. Commands that say "Yes" belong on your own branch. And the two rows that say "Restores" are the ones that turn most disasters into a story you tell at lunch.</p>
<p>Before any operation that scares you, build a free safety net: <code>git branch backup/before-rebase</code>. It costs 41 bytes, and it means that whatever happens next, your commits have a name.</p>
<p>As for the evening we started with, it ends with two commands: <code>git reflog</code> to see where you were, and a reset to that line. The habit to take from here is the pause between them. As long as the work was committed, it's almost certainly still there. If it wasn't committed, no diary can help, so commit early, even if the message is only "wip".</p>
<p>To see why this works, with objects, refs and the index from the inside, continue to <a href="#/lesson/git-internals">how Git really works</a>. For the leaked key, continue to <a href="#/lesson/cloud-secrets-management">secrets management</a>, where it should have been in the first place.</p>`,
        he: `<p>ברגע של לחץ אף אחד לא רוצה לחשוב על מצביעים. אז הנה כל מה שעברנו עליו, מסודר לפי המצב שאתה נמצא בו. את העמודה האחרונה כדאי לבדוק לפני שלוחצים Enter, כי "כן" שם אומר שלא עושים את זה ל-commits שאחרים כבר משכו:</p>
<table>
<tr><th>מצב</th><th>פקודה</th><th>משכתב היסטוריה?</th></tr>
<tr><td>לזרוק שינויים מקומיים בקובץ</td><td><code>git restore file</code></td><td>לא</td></tr>
<tr><td>להוציא קובץ מה-staging</td><td><code>git restore --staged file</code></td><td>לא</td></tr>
<tr><td>טעות בהודעה של ה-commit האחרון / שכחת קובץ (לפני push)</td><td><code>git commit --amend</code></td><td>כן (commit אחד)</td></tr>
<tr><td>לבטל את שני ה-commits האחרונים ולשמור את השינויים</td><td><code>git reset --soft HEAD~2</code></td><td>כן</td></tr>
<tr><td>לזרוק commits מקומיים ולהתיישר לשרת</td><td><code>git fetch &amp;&amp; git reset --hard origin/main</code></td><td>כן (מקומית)</td></tr>
<tr><td>commit גרוע שכבר ב-main</td><td><code>git revert &lt;sha&gt;</code></td><td>לא</td></tr>
<tr><td>merge גרוע שכבר ב-main</td><td><code>git revert -m 1 &lt;merge-sha&gt;</code></td><td>לא</td></tr>
<tr><td>צריך להחליף branch עם עבודה מלוכלכת</td><td><code>git stash push -u</code> ← <code>git stash pop</code></td><td>לא</td></tr>
<tr><td>צריך hotfix על release branch</td><td><code>git cherry-pick -x &lt;sha&gt;</code></td><td>לא</td></tr>
<tr><td>commits "אבודים" אחרי reset/rebase/amend</td><td><code>git reflog</code> ← <code>git reset --hard HEAD@{n}</code> או <code>git branch rescue &lt;sha&gt;</code></td><td>משחזר</td></tr>
<tr><td>מחקת branch</td><td><code>git branch name &lt;sha-from-reflog&gt;</code></td><td>משחזר</td></tr>
<tr><td>עשית push ל-secret</td><td>להחליף ← להסיר ← <code>git filter-repo</code> + force push + clone מחדש</td><td>כן (הכל)</td></tr>
</table>
<p>ראית את הדפוס? פקודות עם "לא" מוסיפות משהו או משנות רק קבצים, ולכן אפשר להשתמש בהן בכל מקום. פקודות עם "כן" שייכות ל-branch שלך. ושתי השורות שאומרות "משחזר" הן אלה שהופכות את רוב האסונות לסיפור שמספרים בארוחת הצהריים.</p>
<p>לפני כל פעולה שמפחידה אותך, בנה רשת ביטחון בחינם: <code>git branch backup/before-rebase</code>. זה עולה 41 בייטים, ואומר שלא משנה מה יקרה עכשיו, ל-commits שלך יש שם.</p>
<p>ולגבי הערב שהתחלנו איתו, הוא נגמר בשתי פקודות: <code>git reflog</code> כדי לראות איפה היית, ו-reset אל השורה הזו. ההרגל שכדאי לקחת מכאן הוא ההפסקה ביניהן. כל עוד עשית לעבודה commit, היא כמעט בוודאות עדיין שם. אם לא עשית לה commit, שום יומן לא יעזור, אז עשה commit מוקדם, גם אם ההודעה היא רק "wip".</p>
<p>כדי לראות למה זה עובד, עם objects, refs וה-index מבפנים, המשך אל <a href="#/lesson/git-internals">איך Git באמת עובד</a>. ובשביל המפתח שדלף, המשך אל <a href="#/lesson/cloud-secrets-management">ניהול secrets</a>, המקום שבו הוא היה צריך להיות מההתחלה.</p>`
      }
    }
  ],
  diagram: `git reset --soft  : moves [branch]
git reset --mixed : moves [branch] + [index]
git reset --hard  : moves [branch] + [index] + [working tree]   <- uncommitted work lost

git revert X      : A──B──X──C──X'     (X' = inverse of X, history only grows)

reflog            : HEAD@{0} reset ─┐
                    HEAD@{1} commit ◄┘  git reset --hard HEAD@{1}  brings it back`,
  handsOn: [
    { cmd: "git reflog -15", what: { en: "See every place HEAD has been — your undo history.", he: "לראות כל מקום שבו HEAD היה — היסטוריית ה-undo שלך." } },
    { cmd: "git branch backup/now && git reset --hard HEAD~2 && git reset --hard HEAD@{1}", what: { en: "Practice: lose two commits and bring them back from the reflog.", he: "תרגול: לאבד שני commits ולהחזיר אותם מה-reflog." } },
    { cmd: "git stash push -u -m \"wip\" && git stash list && git stash show -p stash@{0}", what: { en: "Park work including untracked files and inspect it.", he: "להחנות עבודה כולל קבצים שלא במעקב ולבדוק אותה." } },
    { cmd: "git fsck --lost-found --no-reflogs | head", what: { en: "Find dangling commits that no reflog points to (e.g. a dropped stash).", he: "למצוא dangling commits שאף reflog לא מצביע עליהם (למשל stash שנזרק)." } }
  ],
  mnemonic: {
    en: "Restore files, reset pointers, revert in public. When in doubt: reflog, then breathe.",
    he: "Restore לקבצים, reset למצביעים, revert בפומבי. בספק? reflog, ואז לנשום."
  },
  pitfalls: [
    { en: "git reset --hard with uncommitted changes: those were never objects, so the reflog can't help. Stash or commit first.", he: "git reset --hard עם שינויים שלא עשית להם commit: הם אף פעם לא היו objects, אז ה-reflog לא יעזור. קודם stash או commit." },
    { en: "Resetting or amending commits already on main and force-pushing instead of using revert.", he: "לעשות reset או amend ל-commits שכבר ב-main ו-force-push, במקום להשתמש ב-revert." },
    { en: "Re-merging a branch after reverting its merge and wondering why half the changes are missing — revert the revert first.", he: "לעשות merge מחדש ל-branch אחרי revert ל-merge שלו ולתהות למה חצי מהשינויים חסרים — קודם revert ל-revert." },
    { en: "Scrubbing a leaked key from history but not rotating it. The key already left; rewriting history doesn't un-leak it.", he: "לנקות מפתח שדלף מההיסטוריה בלי להחליף אותו. המפתח כבר יצא; שכתוב היסטוריה לא מבטל את הדליפה." }
  ],
  interview: [
    { q: { en: "A teammate ran git reset --hard and lost a day of commits. Can you recover them?", he: "חבר צוות הריץ git reset --hard ואיבד יום של commits. אפשר לשחזר?" },
      a: { en: "Yes, if they were committed: git reflog shows the previous HEAD positions; git reset --hard HEAD@{n} or git branch rescue <sha>. Unreachable objects survive until reflog expiry (30 days default for unreachable) plus gc. Uncommitted, unstaged edits are gone; staged-but-uncommitted content can sometimes be found as dangling blobs with git fsck.", he: "כן, אם עשו להם commit: git reflog מראה את המיקומים הקודמים של HEAD; git reset --hard HEAD@{n} או git branch rescue <sha>. objects לא-נגישים שורדים עד שה-reflog פג (30 יום כברירת מחדל ללא-נגישים) ועוד gc. שינויים שלא הוכנו ולא עשו להם commit אבדו; תוכן שהוכן ב-staging בלי commit אפשר לפעמים למצוא כ-dangling blobs עם git fsck." } },
    { q: { en: "reset vs revert — when do you use which?", he: "reset או revert — מתי משתמשים בכל אחד?" },
      a: { en: "reset moves a branch pointer and rewrites history: fine for local/private branches. revert adds an inverse commit, preserving history: required for shared branches like main, and it is auditable and itself revertible.", he: "reset מזיז מצביע של branch ומשכתב היסטוריה: בסדר ל-branches מקומיים או פרטיים. revert מוסיף commit הפוך ושומר על ההיסטוריה: חובה ב-branches משותפים כמו main, והוא ניתן למעקב ואפשר לעשות לו revert בעצמו." } }
  ],
  quiz: [
    { q: { en: "A bad commit was merged to main an hour ago and 10 people have pulled. What do you do?", he: "commit גרוע נכנס ל-main לפני שעה ו-10 אנשים כבר עשו pull. מה עושים?" },
      options: [
        { en: "git reset --hard HEAD~1 && git push --force", he: "git reset --hard HEAD~1 && git push --force" },
        { en: "git revert <sha> and push", he: "git revert <sha> ו-push" },
        { en: "git commit --amend", he: "git commit --amend" },
        { en: "Delete main and recreate it", he: "למחוק את main וליצור אותו מחדש" }
      ], answer: 1,
      explain: { en: "Shared history must not be rewritten. revert adds an inverse commit everyone can pull normally.", he: "אסור לשכתב היסטוריה משותפת. revert מוסיף commit הפוך שכולם יכולים למשוך כרגיל." } },
    { q: { en: "Which reset keeps your changes staged, ready to commit again?", he: "איזה reset שומר את השינויים שלך ב-staging, מוכנים ל-commit מחדש?" },
      options: [
        { en: "--hard", he: "--hard" },
        { en: "--mixed", he: "--mixed" },
        { en: "--soft", he: "--soft" },
        { en: "--keep", he: "--keep" }
      ], answer: 2,
      explain: { en: "--soft moves only the branch ref; index and working tree stay, so everything appears staged. --mixed unstages; --hard discards.", he: "--soft מזיז רק את ה-ref של ה-branch; ה-index וה-working tree נשארים, אז הכל נראה מוכן ל-commit. --mixed מוציא מה-staging; --hard זורק." } },
    { q: { en: "You force-pushed a branch rewrite and then realize you dropped a needed commit. Where do you look first?", he: "עשית force-push לשכתוב של branch ואז הבנת שזרקת commit שהיה צריך. איפה מחפשים קודם?" },
      options: [
        { en: "git log origin/branch", he: "git log origin/branch" },
        { en: "Your local git reflog (HEAD and branch logs)", he: "ה-git reflog המקומי שלך (הלוגים של HEAD ושל ה-branch)" },
        { en: "git stash list", he: "git stash list" },
        { en: "It's gone; nothing to do", he: "זה אבד; אין מה לעשות" }
      ], answer: 1,
      explain: { en: "The reflog recorded the pre-rewrite tip. origin/branch now shows the rewritten history.", he: "ה-reflog תיעד את הקצה שלפני השכתוב. origin/branch מראה עכשיו את ההיסטוריה המשוכתבת." } },
    { q: { en: "An API key was pushed to a public repo 5 minutes ago. First action?", he: "API key עלה ב-push ל-repo ציבורי לפני 5 דקות. פעולה ראשונה?" },
      options: [
        { en: "Run git filter-repo and force-push", he: "להריץ git filter-repo ו-force-push" },
        { en: "Make the repo private", he: "להפוך את ה-repo לפרטי" },
        { en: "Revoke/rotate the key and check its usage logs", he: "לבטל/להחליף את המפתח ולבדוק את לוגי השימוש שלו" },
        { en: "Delete the commit with git revert", he: "למחוק את ה-commit עם git revert" }
      ], answer: 2,
      explain: { en: "Assume it's already harvested. Rotation stops the damage; history rewriting only limits further spread (and revert doesn't remove it from history at all).", he: "תניח שהוא כבר נאסף. ההחלפה עוצרת את הנזק; שכתוב היסטוריה רק מגביל המשך התפשטות (ו-revert בכלל לא מוציא אותו מההיסטוריה)." } }
  ],
  playground: "terminal",
  related: ["git-internals", "git-workflow", "git-repo-security", "cloud-secrets-management"]
});

/* ------------------------------------------------------------
   4. Debugging with Git
   ------------------------------------------------------------ */
INFRA.lessons.push({
  id: "git-debugging",
  track: "git",
  order: 4,
  icon: "🔎",
  level: 2,
  minutes: 18,
  title: { en: "Debugging with Git: bisect, blame, pickaxe & worktrees", he: "Debugging עם Git: bisect, blame, pickaxe ו-worktrees" },
  tldr: {
    en: "History is a debugging database. git bisect finds the commit that broke something in log2(N) steps (1,000 commits ≈ 10 tests), pickaxe (log -S/-G) finds when a string appeared or vanished, blame -w -C -C finds who really wrote a line, and worktrees let you check a hotfix without stashing anything.",
    he: "ההיסטוריה היא מסד נתונים ל-debugging. git bisect מוצא את ה-commit ששבר משהו ב-log2(N) צעדים (1,000 commits ≈ 10 בדיקות), pickaxe (log -S/-G) מוצא מתי מחרוזת הופיעה או נעלמה, blame -w -C -C מוצא מי באמת כתב שורה, ו-worktrees מאפשרים לבדוק hotfix בלי לעשות stash לכלום."
  },
  intro: {
    en: `<p>Finance reports that prices in euro are rounded wrongly. Version v2.3.0 was fine, <code>main</code> is broken, and between them there are 840 commits by a dozen people. You could start reading code and hope. You could also ask in the team channel, and get six theories.</p>
<p>Or you could ask the history. Every one of those 840 commits is a saved, complete version of the project, and Git has tools that search it like a database: which commit broke it, who wrote this line and why, when a word first appeared. In this lesson we'll use them on our rounding bug, one after the other, and even manage to send a hotfix in the middle without losing the work on your desk.</p>`,
    he: `<p>מחלקת הכספים מדווחת שמחירים באירו מעוגלים לא נכון. גרסה v2.3.0 הייתה תקינה, <code>main</code> שבור, וביניהם יש 840 commits של תריסר אנשים. אפשר להתחיל לקרוא קוד ולקוות. אפשר גם לשאול בערוץ של הצוות, ולקבל שש תאוריות.</p>
<p>ואפשר לשאול את ההיסטוריה. כל אחד מ-840 ה-commits האלה הוא גרסה שמורה ושלמה של הפרויקט, ול-Git יש כלים שמחפשים בה כמו ב-database: איזה commit שבר, מי כתב את השורה הזו ולמה, מתי הופיעה מילה בפעם הראשונה. בשיעור הזה נשתמש בהם על באג העיגול שלנו, אחד אחרי השני, ואפילו נצליח לשלוח hotfix באמצע בלי לאבד את העבודה שעל השולחן.</p>`
  },
  analogy: {
    en: "bisect is the \"guess my number\" game: \"is it broken at commit 500?\" — yes — \"at 250?\" — no — and in ten questions you've cornered one commit out of a thousand. Pickaxe is a metal detector you sweep across years of history for one specific string; blame is the label on each brick saying who laid it, and -C -C peels off the label of whoever merely moved the brick.",
    he: "bisect זה המשחק \"נחש את המספר\": \"זה שבור ב-commit 500?\" — כן — \"ב-250?\" — לא — ובעשר שאלות תפסת commit אחד מתוך אלף. pickaxe הוא גלאי מתכות שאתה מעביר על שנים של היסטוריה בחיפוש אחרי מחרוזת אחת; blame הוא התווית על כל לבנה שאומרת מי הניח אותה, ו--C -C מקלף את התווית של מי שרק הזיז את הלבנה."
  },
  sections: [
    {
      h: { en: "840 suspects, ten questions", he: "840 חשודים, עשר שאלות" },
      body: {
        en: `<p>Think of the game "guess my number". You don't ask "is it 1? is it 2?", you ask "is it above the middle?". Every answer removes half of the options. <strong>git bisect</strong> plays this game with commits: it checks out the one in the middle, you say whether it's good or bad, and it repeats. For 840 commits that is ⌈log2(840)⌉ = <strong>10 steps</strong>.</p>
<p>You only have to know one bad commit and one good one. Follow how the number of remaining revisions shrinks:</p>
<pre>$ git bisect start
$ git bisect bad                 # current HEAD is broken
$ git bisect good v2.3.0
Bisecting: 419 revisions left to test after this (roughly 9 steps)
[7c1d9e2...] Switch HTTP client pool to keep-alive
$ make test-checkout   # ... fails
$ git bisect bad
Bisecting: 209 revisions left to test after this (roughly 8 steps)
...
3f2a1bc9e8d7c6b5a4f3e2d1c0b9a8f7e6d5c4b3 is the first bad commit
commit 3f2a1bc9e8d7c6b5a4f3e2d1c0b9a8f7e6d5c4b3
Author: Dana Levi &lt;dana@example.com&gt;
    Cache currency rates for 24h instead of 1h
$ git bisect reset               # back to where you started</pre>
<p>After the last question Git names the first bad commit: "Cache currency rates for 24h instead of 1h". Now it's one commit to read instead of 840. The final command, <code>git bisect reset</code>, returns you to where you started. Don't skip it, or you'll go on working in detached HEAD.</p>
<p>Ten manual checks are fine once. It's nicer when Git <strong>does it alone</strong>, with <code>git bisect run</code> and a script. The exit code of the script is the verdict: <code>0</code> means good, <code>1-127</code> (except 125) means bad, <code>125</code> means "I can't test this commit, skip it", and <code>128+</code> stops everything.</p>
<pre>$ cat /tmp/check.sh
#!/bin/sh
make build &gt;/dev/null 2&gt;&amp;1 || exit 125          # unbuildable commit: skip it
pytest -q tests/test_pricing.py::test_eur_rounding
$ git bisect start main v2.3.0
$ git bisect run /tmp/check.sh
running '/tmp/check.sh'
...
3f2a1bc... is the first bad commit
bisect found first bad commit</pre>
<p>The first line of work in the script is the important one. If an old commit doesn't even build, that isn't our bug, so we exit with 125 instead of blaming it. Notice also where the script lives: <em>outside</em> the repo, because old commits don't contain it.</p>
<p>A few options are useful in special cases. <code>git bisect skip</code> passes over a commit that can't be built. <code>git bisect terms --term-old=fast --term-new=slow</code> gives better names when you're looking for a change in performance and not for a bug. <code>git bisect log &gt; bisect.txt</code> and <code>git bisect replay</code> let you share or repeat a session. And <code>--first-parent</code> checks only the merge commits on main, one PR at a time.</p>
<blockquote>💡 Real world: bisect works well only when every commit builds. That's one more reason why squash-merge, or a rule that "each commit passes CI", pays off.</blockquote>
<p>We know <em>when</em> it broke. But the commit about a cache doesn't look like a rounding problem at first sight, so let's look at the line itself.</p>`,
        he: `<p>חשוב על המשחק "נחש את המספר". לא שואלים "זה 1? זה 2?", שואלים "זה מעל האמצע?". כל תשובה מוחקת חצי מהאפשרויות. <strong>git bisect</strong> משחק את המשחק הזה עם commits: הוא עושה checkout לזה שבאמצע, אתה אומר אם הוא תקין או שבור, וחוזר חלילה. בשביל 840 commits אלה <code>⌈log2(840)⌉</code>, כלומר <strong>10 צעדים</strong>.</p>
<p>צריך לדעת רק על commit אחד שבור ועל אחד תקין. עקוב איך מספר הגרסאות שנשארו הולך וקטן:</p>
<pre>$ git bisect start
$ git bisect bad                 # current HEAD is broken
$ git bisect good v2.3.0
Bisecting: 419 revisions left to test after this (roughly 9 steps)
[7c1d9e2...] Switch HTTP client pool to keep-alive
$ make test-checkout   # ... fails
$ git bisect bad
Bisecting: 209 revisions left to test after this (roughly 8 steps)
...
3f2a1bc9e8d7c6b5a4f3e2d1c0b9a8f7e6d5c4b3 is the first bad commit
commit 3f2a1bc9e8d7c6b5a4f3e2d1c0b9a8f7e6d5c4b3
Author: Dana Levi &lt;dana@example.com&gt;
    Cache currency rates for 24h instead of 1h
$ git bisect reset               # back to where you started</pre>
<p>אחרי השאלה האחרונה Git קורא בשם ל-commit השבור הראשון: "Cache currency rates for 24h instead of 1h". עכשיו צריך לקרוא commit אחד במקום 840. הפקודה האחרונה, <code>git bisect reset</code>, מחזירה אותך למקום שבו התחלת. אל תדלג עליה, אחרת תמשיך לעבוד ב-detached HEAD.</p>
<p>עשר בדיקות ידניות זה בסדר פעם אחת. נעים יותר כש-Git <strong>עושה את זה לבד</strong>, עם <code>git bisect run</code> וסקריפט. ה-exit code של הסקריפט הוא פסק הדין: <code>0</code> אומר תקין, <code>1-127</code> (חוץ מ-125) אומר שבור, <code>125</code> אומר "אי אפשר לבדוק את ה-commit הזה, דלג", ו-<code>128+</code> עוצר הכול.</p>
<pre>$ cat /tmp/check.sh
#!/bin/sh
make build &gt;/dev/null 2&gt;&amp;1 || exit 125          # unbuildable commit: skip it
pytest -q tests/test_pricing.py::test_eur_rounding
$ git bisect start main v2.3.0
$ git bisect run /tmp/check.sh
running '/tmp/check.sh'
...
3f2a1bc... is the first bad commit
bisect found first bad commit</pre>
<p>שורת העבודה הראשונה בסקריפט היא החשובה. אם commit ישן בכלל לא עובר build, זה לא הבאג שלנו, ולכן יוצאים עם 125 במקום להאשים אותו. שים לב גם איפה הסקריפט נמצא: <em>מחוץ</em> ל-repo, כי ב-commits ישנים הוא לא קיים.</p>
<p>כמה אפשרויות מועילות במקרים מיוחדים. <code>git bisect skip</code> מדלג על commit שאי אפשר לבנות. <code>git bisect terms --term-old=fast --term-new=slow</code> נותן שמות טובים יותר כשמחפשים שינוי בביצועים ולא באג. <code>git bisect log &gt; bisect.txt</code> ו-<code>git bisect replay</code> מאפשרים לשתף סשן או לחזור עליו. ו-<code>--first-parent</code> בודק רק את ה-merge commits ב-main, כל פעם PR אחד.</p>
<blockquote>💡 מהעולם האמיתי: bisect עובד טוב רק כשכל commit עובר build. זו עוד סיבה שמדיניות של squash-merge, או כלל של "כל commit עובר CI", משתלמת.</blockquote>
<p>אנחנו יודעים <em>מתי</em> זה נשבר. אבל commit על cache לא נראה במבט ראשון כמו בעיית עיגול, אז בוא נסתכל על השורה עצמה.</p>`
      }
    },
    {
      h: { en: "Who really wrote this line?", he: "מי באמת כתב את השורה הזו?" },
      body: {
        en: `<p><code>git blame</code> writes a name next to every line. The trouble is that it names the last person who <em>touched</em> the line, and that's often whoever ran the formatter or moved the function to another file. A few flags make it tell the truth. Look at line 121, the one that does the rounding:</p>
<pre>$ git blame -w -C -C -L 120,135 src/pricing.py
^4b8e2d1 (Noa Katz   2023-02-11 120)     def round_eur(amount):
3f2a1bc9 (Dana Levi  2026-10-28 121)         return amount.quantize(Decimal("0.1"))
a1b2c3d4 (Omer Ben   2024-06-03 122)     # banker's rounding per finance spec
#  -w        ignore whitespace-only changes
#  -C        detect lines moved/copied from other files changed in the same commit
#  -C -C     ... also from any file in the commit that created this file
#  -C -C -C  ... from any file in any commit (slow)
#  -M        detect lines moved within the same file
#  -L 120,135 or -L :round_eur   restrict to a range or function</pre>
<p>There it is. The same commit that changed the cache, <code>3f2a1bc9</code>, also changed the rounding to <code>Decimal("0.1")</code>, one digit after the point instead of two. The line below it is older, and its comment even says that the finance department has a specification. The comments at the bottom of the sample explain each flag: <code>-w</code> ignores whitespace, and every additional <code>-C</code> searches further for the place the code was copied from.</p>
<p>Commits that reformatted the whole project (black, prettier) deserve special treatment. List their hashes in a file called <code>.git-blame-ignore-revs</code> and run <code>git config blame.ignoreRevsFile .git-blame-ignore-revs</code>. GitHub's blame view respects this file automatically.</p>
<blockquote>⚠️ Production tip: blame answers "which commit", not "whose fault". Open the commit and its PR and read <em>why</em> it was done, because that's where the real value is. A blameless culture applies to git blame too.</blockquote>
<p>Blame starts from a line that exists. But what if the thing you're looking for is no longer in the code?</p>`,
        he: `<p><code>git blame</code> כותב שם ליד כל שורה. הבעיה היא שהוא כותב את מי ש<em>נגע</em> בשורה אחרון, והרבה פעמים זה מי שהריץ את ה-formatter או העביר את הפונקציה לקובץ אחר. כמה flags גורמים לו לומר אמת. הסתכל על שורה 121, זו שעושה את העיגול:</p>
<pre>$ git blame -w -C -C -L 120,135 src/pricing.py
^4b8e2d1 (Noa Katz   2023-02-11 120)     def round_eur(amount):
3f2a1bc9 (Dana Levi  2026-10-28 121)         return amount.quantize(Decimal("0.1"))
a1b2c3d4 (Omer Ben   2024-06-03 122)     # banker's rounding per finance spec
#  -w        ignore whitespace-only changes
#  -C        detect lines moved/copied from other files changed in the same commit
#  -C -C     ... also from any file in the commit that created this file
#  -C -C -C  ... from any file in any commit (slow)
#  -M        detect lines moved within the same file
#  -L 120,135 or -L :round_eur   restrict to a range or function</pre>
<p>הנה זה. אותו commit ששינה את ה-cache, <code>3f2a1bc9</code>, שינה גם את העיגול ל-<code>Decimal("0.1")</code>, ספרה אחת אחרי הנקודה במקום שתיים. השורה שמתחתיה ישנה יותר, וההערה שלה אפילו אומרת שלמחלקת הכספים יש מפרט. ההערות שבתחתית הדוגמה מסבירות כל flag: <code>-w</code> מתעלם מרווחים, וכל <code>-C</code> נוסף מחפש רחוק יותר את המקום שממנו הקוד הועתק.</p>
<p>ל-commits שעיצבו מחדש את כל הפרויקט (black, prettier) מגיע טיפול מיוחד. רשום את ה-hashes שלהם בקובץ בשם <code>.git-blame-ignore-revs</code> והרץ <code>git config blame.ignoreRevsFile .git-blame-ignore-revs</code>. תצוגת ה-blame של GitHub מכבדת את הקובץ הזה אוטומטית.</p>
<blockquote>⚠️ טיפ לפרודקשן: blame עונה על "איזה commit", לא על "באשמת מי". פתח את ה-commit ואת ה-PR שלו וקרא <em>למה</em> זה נעשה, כי שם נמצא הערך האמיתי. תרבות blameless חלה גם על git blame.</blockquote>
<p>blame מתחיל משורה שקיימת. אבל מה אם הדבר שאתה מחפש כבר לא נמצא בקוד?</p>`
      }
    },
    {
      h: { en: "Searching in code that is no longer there", he: "לחפש בקוד שכבר לא קיים" },
      body: {
        en: `<p>An ordinary search looks at the files you have now. Git can search through everything that was ever committed. The most famous way is the <strong>pickaxe</strong>, <code>git log -S</code>, which finds the commits where a string appeared or disappeared. The sample goes over the useful searches, and the comment above each one is the question it answers:</p>
<pre># When did this string appear or disappear? (-S: number of occurrences changed)
$ git log -S "FEATURE_NEW_CHECKOUT" --oneline
9d8c7b6 Remove new-checkout flag (100% rollout)
1a2b3c4 Add new-checkout feature flag

# Any added/removed line matching a regex (-G), with the patch
$ git log -G "timeout\\s*=\\s*[0-9]+" -p -- src/client.py

# The full history of one function, even as it moved around in the file
$ git log -L :charge_card:src/payments.py
$ git log -L 40,60:deploy/values.yaml

# Search the code at any revision (fast: uses the index, skips untracked/ignored)
$ git grep -n "DB_HOST"                        # working tree
$ git grep -n "DB_HOST" v2.3.0 -- '*.yaml'      # as of a tag

# Who works on this? Where is the churn?
$ git shortlog -sne --since="6 months ago" -- services/billing | head -3
   142  Dana Levi &lt;dana@example.com&gt;
    87  Omer Ben &lt;omer@example.com&gt;
    12  Noa Katz &lt;noa@example.com&gt;
$ git log --since="3 months ago" --format= --name-only | sort | uniq -c | sort -rn | head -5
     61 services/billing/invoice.py      # hotspot: high churn = likely bug nest</pre>
<p>The first search tells the full life of a feature flag in two lines: when it was added, and when it was removed after a full rollout. <code>git log -L</code> follows a single function through time, even when it moves around in the file. <code>git grep</code> searches the code as it was in any version. And the last two commands answer questions about people and risk: who works on this directory, and which files change the most. A file that changes all the time is a good place to look for bugs.</p>
<p>The difference between <code>-S</code> and <code>-G</code> confuses everyone at first. <code>-S</code> reacts only when the <em>number of times</em> the string appears has changed, so a line that merely moved isn't reported. <code>-G</code> reacts whenever a changed line matches the pattern.</p>
<p>Two additions for hard cases: <code>--all</code> searches every branch, and <code>--diff-filter=D --name-only</code> shows when a file was deleted.</p>
<p>Now the cause is clear, and the fix is one line. There's just one problem: your desk is covered with the half-finished work of another feature.</p>`,
        he: `<p>חיפוש רגיל מסתכל על הקבצים שיש לך עכשיו. Git יכול לחפש בכל מה שאי פעם נכנס ב-commit. הדרך המפורסמת ביותר היא ה-<strong>pickaxe</strong>, כלומר <code>git log -S</code>, שמוצא את ה-commits שבהם מחרוזת הופיעה או נעלמה. הדוגמה עוברת על החיפושים השימושיים, וההערה שמעל כל אחד היא השאלה שהוא עונה עליה:</p>
<pre># When did this string appear or disappear? (-S: number of occurrences changed)
$ git log -S "FEATURE_NEW_CHECKOUT" --oneline
9d8c7b6 Remove new-checkout flag (100% rollout)
1a2b3c4 Add new-checkout feature flag

# Any added/removed line matching a regex (-G), with the patch
$ git log -G "timeout\\s*=\\s*[0-9]+" -p -- src/client.py

# The full history of one function, even as it moved around in the file
$ git log -L :charge_card:src/payments.py
$ git log -L 40,60:deploy/values.yaml

# Search the code at any revision (fast: uses the index, skips untracked/ignored)
$ git grep -n "DB_HOST"                        # working tree
$ git grep -n "DB_HOST" v2.3.0 -- '*.yaml'      # as of a tag

# Who works on this? Where is the churn?
$ git shortlog -sne --since="6 months ago" -- services/billing | head -3
   142  Dana Levi &lt;dana@example.com&gt;
    87  Omer Ben &lt;omer@example.com&gt;
    12  Noa Katz &lt;noa@example.com&gt;
$ git log --since="3 months ago" --format= --name-only | sort | uniq -c | sort -rn | head -5
     61 services/billing/invoice.py      # hotspot: high churn = likely bug nest</pre>
<p>החיפוש הראשון מספר את כל החיים של feature flag בשתי שורות: מתי הוא נוסף, ומתי הוא הוסר אחרי rollout מלא. <code>git log -L</code> עוקב אחרי פונקציה אחת לאורך הזמן, גם כשהיא זזה בתוך הקובץ. <code>git grep</code> מחפש בקוד כמו שהיה בכל גרסה. ושתי הפקודות האחרונות עונות על שאלות של אנשים וסיכון: מי עובד על התיקייה הזו, ואילו קבצים משתנים הכי הרבה. קובץ שמשתנה כל הזמן הוא מקום טוב לחפש בו באגים.</p>
<p>ההבדל בין <code>-S</code> ל-<code>-G</code> מבלבל את כולם בהתחלה. <code>-S</code> מגיב רק כש<em>מספר הפעמים</em> שהמחרוזת מופיעה השתנה, ולכן שורה שרק זזה לא מדווחת. <code>-G</code> מגיב בכל פעם ששורה שהשתנתה מתאימה לתבנית.</p>
<p>שתי תוספות למקרים קשים: <code>--all</code> מחפש בכל ה-branches, ו-<code>--diff-filter=D --name-only</code> מראה מתי קובץ נמחק.</p>
<p>עכשיו הסיבה ברורה, והתיקון הוא שורה אחת. יש רק בעיה אחת: השולחן שלך מכוסה בעבודה חצי גמורה של פיצ'ר אחר.</p>`
      }
    },
    {
      h: { en: "A second desk for the hotfix", he: "שולחן שני בשביל ה-hotfix" },
      body: {
        en: `<p>The usual way is stash, switch branch, rebuild, fix, switch back, rebuild again and hope that the stash returns cleanly. Git offers something calmer: a <strong>worktree</strong>, a second working directory that shares the same <code>.git</code>. Your current work stays exactly as it is, and the fix happens in the directory next to it:</p>
<pre>$ git fetch origin
$ git worktree add -b hotfix/pay-1450 ../payments-hotfix origin/main
Preparing worktree (new branch 'hotfix/pay-1450')
HEAD is now at 8e7d6c5 Merge pull request #2231 from acme/feat/retry
$ cd ../payments-hotfix &amp;&amp; vim src/client.py &amp;&amp; git commit -am "Fix null currency" &amp;&amp; git push -u origin HEAD
$ git worktree list
/home/dana/payments          9f8e7d6 [feat/retry]
/home/dana/payments-hotfix   b4c5d6e [hotfix/pay-1450]
$ git worktree remove ../payments-hotfix     # when done (git worktree prune cleans stale ones)</pre>
<p>After the first two commands there's a clean copy of <code>origin/main</code> in <code>../payments-hotfix</code>, on a new branch. You fix, commit and push from there. <code>git worktree list</code> shows both desks, each with its own branch, and at the end you remove the second one.</p>
<p>It isn't a second clone, and nothing is downloaded again. The objects are shared, and only the files on disk are duplicated. There's one rule: a branch can be checked out in only one worktree at a time. Git refuses otherwise, so that two directories don't fight over the same ref.</p>
<p>Once you get used to it, you'll find more uses. You can run a long test suite on one branch while you write code on another, review a PR locally, run a bisect without giving up your directory, or let several AI coding agents work on parallel branches.</p>
<p>The hotfix is out. Before we finish, let's make sure that next time all of this is ready in advance.</p>`,
        he: `<p>הדרך הרגילה היא stash, להחליף branch, לעשות build, לתקן, לחזור, לעשות שוב build ולקוות שה-stash יחזור נקי. Git מציע משהו רגוע יותר: <strong>worktree</strong>, תיקיית עבודה שנייה שחולקת את אותו <code>.git</code>. העבודה הנוכחית שלך נשארת בדיוק כמו שהיא, והתיקון קורה בתיקייה שלידה:</p>
<pre>$ git fetch origin
$ git worktree add -b hotfix/pay-1450 ../payments-hotfix origin/main
Preparing worktree (new branch 'hotfix/pay-1450')
HEAD is now at 8e7d6c5 Merge pull request #2231 from acme/feat/retry
$ cd ../payments-hotfix &amp;&amp; vim src/client.py &amp;&amp; git commit -am "Fix null currency" &amp;&amp; git push -u origin HEAD
$ git worktree list
/home/dana/payments          9f8e7d6 [feat/retry]
/home/dana/payments-hotfix   b4c5d6e [hotfix/pay-1450]
$ git worktree remove ../payments-hotfix     # when done (git worktree prune cleans stale ones)</pre>
<p>אחרי שתי הפקודות הראשונות יש עותק נקי של <code>origin/main</code> בתיקייה <code>../payments-hotfix</code>, על branch חדש. מתקנים, עושים commit ו-push משם. <code>git worktree list</code> מראה את שני השולחנות, כל אחד עם ה-branch שלו, ובסוף מסירים את השני.</p>
<p>זה לא clone שני, ושום דבר לא יורד מחדש. ה-objects משותפים, ורק הקבצים שבדיסק משוכפלים. יש כלל אחד: branch יכול להיות ב-checkout רק ב-worktree אחד בכל רגע. אחרת Git מסרב, כדי ששתי תיקיות לא יריבו על אותו ref.</p>
<p>אחרי שתתרגל לזה, תמצא עוד שימושים. אפשר להריץ test suite ארוך על branch אחד בזמן שאתה כותב קוד באחר, לעשות review ל-PR על המחשב שלך, להריץ bisect בלי לוותר על התיקייה שלך, או לתת לכמה AI coding agents לעבוד על branches מקבילים.</p>
<p>ה-hotfix בחוץ. לפני שנסיים, בוא נוודא שבפעם הבאה כל זה מוכן מראש.</p>`
      }
    },
    {
      h: { en: "Settings to have before the next bug", he: "הגדרות שכדאי שיהיו לפני הבאג הבא" },
      body: {
        en: `<p>Many of the best features of Git are turned off by default. This is a <code>~/.gitconfig</code> that you can take as it is, or line by line. Read the comments and keep the lines whose benefit you understand:</p>
<pre>[rerere]
    enabled = true               # remember conflict resolutions
[fetch]
    prune = true                 # delete origin/x when x is deleted on the server
    pruneTags = true
[diff]
    algorithm = histogram        # clearer diffs than default myers (better on moved blocks)
    colorMoved = default         # moved lines shown in a different color
[merge]
    conflictStyle = zdiff3       # show the merge base inside conflicts
[rebase]
    autoSquash = true
    autoStash = true
    updateRefs = true
[push]
    autoSetupRemote = true       # first push of a new branch sets upstream
[branch]
    sort = -committerdate        # git branch: most recent first
[help]
    autocorrect = prompt
[alias]
    lg    = log --graph --oneline --decorate --all
    st    = status -sb
    pushf = push --force-with-lease --force-if-includes
    undo  = reset --soft HEAD~1
    who   = shortlog -sne --no-merges
    recent = for-each-ref --sort=-committerdate --count=15 --format='%(refname:short)  %(committerdate:relative)' refs/heads/</pre>
<p>The first group makes Git remember and explain more: <code>rerere</code> repeats the solutions you already gave to conflicts, and <code>zdiff3</code> shows the original text inside a conflict. The settings under <code>fetch</code>, <code>push</code> and <code>branch</code> remove small daily annoyances, such as branches that were deleted on the server and still appear on your side. The aliases at the end are shortcuts for commands we've used, and <code>who</code> is the shortlog from the search section.</p>
<p>Instead of editing the file, you can run <code>git config --global key value</code> for each line. In large repos also run <code>git maintenance start</code>, which prepares things in the background: prefetch, commit-graph and a gradual repack.</p>
<p>Let's close the rounding case. Bisect told us <em>when</em> it broke, in ten steps out of 840 commits. Blame showed <em>which line</em> and which commit, the pickaxe can tell <em>when a word came and went</em>, and a worktree let us fix it without clearing the desk. None of these tools needed a theory about the cause, and that's their strength: when you don't know where to look, let the history answer first.</p>
<p>All of this depends on commits that are small and that build, so continue to <a href="#/lesson/git-workflow">branching, merging and rebasing</a> to see how to create such a history. If your repo is so big that even these commands are slow, continue to <a href="#/lesson/git-large-repos">large repositories</a>.</p>`,
        he: `<p>הרבה מהיכולות הטובות ביותר של Git כבויות כברירת מחדל. הנה <code>~/.gitconfig</code> שאפשר לקחת כמו שהוא, או שורה אחרי שורה. קרא את ההערות והשאר את השורות שאתה מבין מה הן נותנות לך:</p>
<pre>[rerere]
    enabled = true               # remember conflict resolutions
[fetch]
    prune = true                 # delete origin/x when x is deleted on the server
    pruneTags = true
[diff]
    algorithm = histogram        # clearer diffs than default myers (better on moved blocks)
    colorMoved = default         # moved lines shown in a different color
[merge]
    conflictStyle = zdiff3       # show the merge base inside conflicts
[rebase]
    autoSquash = true
    autoStash = true
    updateRefs = true
[push]
    autoSetupRemote = true       # first push of a new branch sets upstream
[branch]
    sort = -committerdate        # git branch: most recent first
[help]
    autocorrect = prompt
[alias]
    lg    = log --graph --oneline --decorate --all
    st    = status -sb
    pushf = push --force-with-lease --force-if-includes
    undo  = reset --soft HEAD~1
    who   = shortlog -sne --no-merges
    recent = for-each-ref --sort=-committerdate --count=15 --format='%(refname:short)  %(committerdate:relative)' refs/heads/</pre>
<p>הקבוצה הראשונה גורמת ל-Git לזכור ולהסביר יותר: <code>rerere</code> חוזר על פתרונות שכבר נתת ל-conflicts, ו-<code>zdiff3</code> מראה את הטקסט המקורי בתוך conflict. ההגדרות תחת <code>fetch</code>, <code>push</code> ו-<code>branch</code> מורידות מטרדים יומיומיים קטנים, כמו branches שנמחקו בשרת ועדיין מופיעים אצלך. ה-aliases שבסוף הם קיצורים לפקודות שהשתמשנו בהן, ו-<code>who</code> הוא ה-shortlog מהחלק על החיפוש.</p>
<p>במקום לערוך את הקובץ, אפשר להריץ <code>git config --global key value</code> לכל שורה. ב-repos גדולים הרץ גם <code>git maintenance start</code>, שמכין דברים ברקע: prefetch, commit-graph ו-repack הדרגתי.</p>
<p>בוא נסגור את תיק העיגול. bisect אמר לנו <em>מתי</em> זה נשבר, בעשרה צעדים מתוך 840 commits. blame הראה <em>איזו שורה</em> ואיזה commit, ה-pickaxe יודע לספר <em>מתי מילה באה והלכה</em>, ו-worktree נתן לנו לתקן בלי לפנות את השולחן. אף אחד מהכלים האלה לא היה צריך תאוריה על הסיבה, וזה הכוח שלהם: כשאתה לא יודע איפה לחפש, תן להיסטוריה לענות קודם.</p>
<p>כל זה תלוי ב-commits קטנים שעוברים build, אז המשך אל <a href="#/lesson/git-workflow">branching, merge ו-rebase</a> כדי לראות איך יוצרים היסטוריה כזו. ואם ה-repo שלך כל כך גדול שגם הפקודות האלה איטיות, המשך אל <a href="#/lesson/git-large-repos">repositories גדולים</a>.</p>`
      }
    }
  ],
  diagram: `git bisect over 1,000 commits (good = v2.3.0, bad = main)

 good ├──────────────────────────────┼──────────────────────────────┤ bad
                                   500? bad
 good ├──────────────┼──────────────┤
                    250? good
                     ├──────┼───────┤
                          375? bad   ...  ~10 steps -> "3f2a1bc is the first bad commit"`,
  handsOn: [
    { cmd: "git bisect start HEAD HEAD~50 && git bisect run sh -c 'make test'", what: { en: "Let Git find the first failing commit among the last 50 automatically (then git bisect reset).", he: "לתת ל-Git למצוא אוטומטית את ה-commit הראשון שנכשל מבין 50 האחרונים (ואז git bisect reset)." } },
    { cmd: "git log -S \"some_function\" --oneline --all", what: { en: "Find the commits that added or removed a symbol.", he: "למצוא את ה-commits שהוסיפו או הסירו symbol." } },
    { cmd: "git blame -w -C -C -L :main path/to/file.py", what: { en: "Blame one function, ignoring whitespace and following code moved from other files.", he: "blame לפונקציה אחת, בלי להתחשב ב-whitespace ותוך מעקב אחרי קוד שהועבר מקבצים אחרים." } },
    { cmd: "git worktree add ../hotfix -b hotfix/x origin/main && git worktree list", what: { en: "Open a second checkout for a hotfix without touching your current work.", he: "לפתוח checkout שני ל-hotfix בלי לגעת בעבודה הנוכחית." } }
  ],
  mnemonic: {
    en: "Bisect finds WHEN, pickaxe finds WHAT, blame finds WHO (then read WHY in the PR), worktree gives you a second desk.",
    he: "Bisect מוצא מתי, pickaxe מוצא מה, blame מוצא מי (ואת הלמה קוראים ב-PR), ו-worktree נותן לך שולחן שני."
  },
  pitfalls: [
    { en: "Writing the bisect test script inside the repo — older commits don't have it, so every step \"fails\". Keep it in /tmp.", he: "לכתוב את סקריפט ה-bisect בתוך ה-repo — ל-commits ישנים אין אותו, אז כל צעד \"נכשל\". תשמור אותו ב-/tmp." },
    { en: "Not exiting 125 for unbuildable commits, so bisect blames a commit that simply didn't compile.", he: "לא לצאת עם 125 ב-commits שלא עוברים build, ואז bisect מאשים commit שפשוט לא התקמפל." },
    { en: "Trusting plain blame after a reformat or file move — it points at the formatter. Use -w -C -C and .git-blame-ignore-revs.", he: "לסמוך על blame רגיל אחרי reformat או העברת קובץ — הוא מצביע על ה-formatter. תשתמש ב--w -C -C וב-.git-blame-ignore-revs." },
    { en: "Forgetting git bisect reset and continuing to work in detached HEAD.", he: "לשכוח git bisect reset ולהמשיך לעבוד ב-detached HEAD." }
  ],
  interview: [
    { q: { en: "A regression appeared somewhere in the last 2,000 commits. How do you find it efficiently?", he: "רגרסיה הופיעה איפשהו ב-2,000 ה-commits האחרונים. איך מוצאים אותה ביעילות?" },
      a: { en: "Write a script that reproduces it and exits 0/1 (125 to skip unbuildable commits), keep it outside the repo, then git bisect start <bad> <good> and git bisect run. About 11 steps (log2 2000). With merge-heavy history, --first-parent narrows it to the offending PR first.", he: "לכתוב סקריפט שמשחזר את הבעיה ויוצא עם 0/1 (125 כדי לדלג על commits שלא עוברים build), לשמור אותו מחוץ ל-repo, ואז git bisect start <bad> <good> ו-git bisect run. בערך 11 צעדים (log2 של 2000). בהיסטוריה עם הרבה merges, --first-parent מצמצם קודם ל-PR האשם." } },
    { q: { en: "What's the difference between git log -S and -G?", he: "מה ההבדל בין git log -S ל--G?" },
      a: { en: "-S \"str\" lists commits where the number of occurrences of str changed (added or removed). -G regex lists commits whose diff has an added/removed line matching the regex, including lines that merely changed around it.", he: "-S \"str\" מציג commits שבהם מספר המופעים של str השתנה (נוסף או הוסר). -G regex מציג commits שב-diff שלהם יש שורה שנוספה/הוסרה ומתאימה ל-regex, כולל שורות שרק השתנו סביבו." } }
  ],
  quiz: [
    { q: { en: "About how many test runs does git bisect need for 4,000 commits?", he: "בערך כמה הרצות בדיקה git bisect צריך ל-4,000 commits?" },
      options: [
        { en: "~12", he: "~12" },
        { en: "~64", he: "~64" },
        { en: "~400", he: "~400" },
        { en: "~2,000", he: "~2,000" }
      ], answer: 0,
      explain: { en: "Binary search: log2(4000) ≈ 12.", he: "חיפוש בינארי: log2(4000) ≈ 12." } },
    { q: { en: "In a git bisect run script, which exit code means \"can't test this commit, skip it\"?", he: "בסקריפט של git bisect run, איזה exit code אומר \"אי אפשר לבדוק את ה-commit הזה, לדלג\"?" },
      options: [
        { en: "1", he: "1" },
        { en: "125", he: "125" },
        { en: "127", he: "127" },
        { en: "255", he: "255" }
      ], answer: 1,
      explain: { en: "0 = good, 1-127 except 125 = bad, 125 = skip, 128+ aborts the bisect.", he: "0 = תקין, 1-127 חוץ מ-125 = שבור, 125 = לדלג, 128 ומעלה עוצר את ה-bisect." } },
    { q: { en: "A function was moved from utils.py to pricing.py in a refactor commit. Plain blame on pricing.py credits the refactorer. What helps?", he: "פונקציה הועברה מ-utils.py ל-pricing.py ב-commit של refactor. blame רגיל על pricing.py נותן קרדיט למי שעשה את ה-refactor. מה עוזר?" },
      options: [
        { en: "git blame -w", he: "git blame -w" },
        { en: "git blame -C -C", he: "git blame -C -C" },
        { en: "git log -S", he: "git log -S" },
        { en: "git blame --reverse", he: "git blame --reverse" }
      ], answer: 1,
      explain: { en: "-C detects lines moved/copied from other files; doubling it widens the search to all files in the commit that created the file. -w only ignores whitespace.", he: "-C מזהה שורות שהועברו או הועתקו מקבצים אחרים; פעמיים מרחיב את החיפוש לכל הקבצים ב-commit שיצר את הקובץ. -w רק מתעלם מ-whitespace." } },
    { q: { en: "Why use git worktree add instead of a second git clone for a hotfix?", he: "למה להשתמש ב-git worktree add במקום git clone שני בשביל hotfix?" },
      options: [
        { en: "Worktrees bypass branch protection", he: "worktrees עוקפים branch protection" },
        { en: "It shares the object store and refs: no re-download, branches and commits visible from both directories", he: "הוא חולק את ה-object store וה-refs: בלי להוריד מחדש, ו-branches ו-commits נראים משתי התיקיות" },
        { en: "It lets the same branch be checked out twice", he: "הוא מאפשר checkout לאותו branch פעמיים" },
        { en: "It automatically stashes your changes", he: "הוא עושה stash לשינויים שלך אוטומטית" }
      ], answer: 1,
      explain: { en: "One .git, many checkouts. Git actually forbids checking out the same branch in two worktrees.", he: ".git אחד, הרבה checkouts. Git דווקא אוסר checkout לאותו branch בשני worktrees." } }
  ],
  playground: "terminal",
  related: ["git-internals", "git-undo-rescue", "git-large-repos", "pr-code-review-quality"]
});

/* ============================== GLOSSARY ============================== */
[
  ["Git object (blob / tree / commit)", "Git's immutable, content-addressed storage units: blob = file content, tree = directory listing, commit = root tree + parents + metadata. Named by the hash of their content.", "יחידות האחסון של Git, שלא משתנות וממוענות לפי תוכן: blob = תוכן קובץ, tree = רשימת תיקייה, commit = tree שורש + הורים + מטא-דאטה. השם שלהן הוא ה-hash של התוכן.", "git-internals"],
  ["Packfile", "A single .pack file (+ .idx) where Git stores many objects zlib-compressed and delta-encoded against similar objects; built by git gc and used for every fetch/push transfer.", "קובץ .pack אחד (+ .idx) שבו Git שומר הרבה objects דחוסים ב-zlib ומקודדים כ-delta מול objects דומים; נבנה ע\"י git gc ומשמש בכל העברה של fetch/push.", "git-internals"],
  ["Detached HEAD", "State where HEAD holds a raw commit id instead of a branch name (after checking out a tag or commit). New commits advance no branch and are reachable only via the reflog unless you create one.", "מצב שבו HEAD מחזיק commit id גולמי במקום שם של branch (אחרי checkout ל-tag או commit). commits חדשים לא מקדמים אף branch ונגישים רק דרך ה-reflog, אלא אם תיצור branch.", "git-internals"],
  ["Fast-forward merge", "A merge where the target branch is an ancestor of the source, so Git just moves the pointer forward — no merge commit. --ff-only refuses anything else.", "merge שבו ה-branch היעד הוא אב קדמון של המקור, אז Git פשוט מזיז את המצביע קדימה — בלי merge commit. --ff-only מסרב לכל דבר אחר.", "git-workflow"],
  ["Interactive rebase", "git rebase -i: replay a range of commits with a to-do list to pick, reword, edit, squash, fixup, reorder or drop them. Rewrites hashes — for unshared work.", "git rebase -i: לשחזר טווח של commits עם רשימת משימות כדי לבחור, לשנות הודעה, לערוך, לאחד, לעשות fixup, לשנות סדר או למחוק. משכתב hashes — לעבודה שלא שותפה.", "git-workflow"],
  ["--force-with-lease", "A safe force-push: succeeds only if the remote branch still points where your remote-tracking ref says (compare-and-swap), so you can't erase commits pushed by others since your last fetch.", "force-push בטוח: מצליח רק אם ה-branch בשרת עדיין מצביע לאן שה-remote-tracking ref שלך אומר (compare-and-swap), כך שאי אפשר למחוק commits שאחרים עשו להם push מאז ה-fetch האחרון שלך.", "git-workflow"],
  ["Reflog", "A local, per-ref log of every position HEAD and each branch has had (commit, reset, rebase, checkout). Kept ~90 days (30 for unreachable); the main tool to recover \"lost\" commits. Never pushed.", "לוג מקומי, לכל ref, של כל מיקום ש-HEAD וכל branch היו בו (commit, reset, rebase, checkout). נשמר בערך 90 יום (30 ללא-נגישים); הכלי המרכזי לשחזר commits \"אבודים\". אף פעם לא עובר ב-push.", "git-undo-rescue"],
  ["git revert", "Creates a new commit that applies the inverse of an earlier commit, undoing it without rewriting history — the safe undo on shared branches. Merges need -m 1.", "יוצר commit חדש שמחיל את ההפך של commit קודם, ומבטל אותו בלי לשכתב היסטוריה — ה-undo הבטוח ב-branches משותפים. ל-merges צריך -m 1.", "git-undo-rescue"],
  ["git filter-repo", "The Git-project-recommended tool (replacing filter-branch) for rewriting whole history: drop paths, replace leaked strings, split repos. Requires force-push and re-clones afterwards.", "הכלי שפרויקט Git ממליץ עליו (במקום filter-branch) לשכתוב כל ההיסטוריה: להסיר paths, להחליף מחרוזות שדלפו, לפצל repos. דורש force-push ו-clone מחדש אחר כך.", "git-undo-rescue"],
  ["git bisect", "Binary search through history for the commit that introduced a change: mark good/bad (or automate with git bisect run and exit codes 0/1/125) and find it in log2(N) steps.", "חיפוש בינארי בהיסטוריה אחרי ה-commit שהכניס שינוי: מסמנים good/bad (או אוטומציה עם git bisect run ו-exit codes 0/1/125) ומוצאים אותו ב-log2(N) צעדים.", "git-debugging"],
  ["Pickaxe (git log -S / -G)", "History search for commits whose diff adds or removes a string (-S, occurrence count changed) or a line matching a regex (-G).", "חיפוש בהיסטוריה אחרי commits שה-diff שלהם מוסיף או מסיר מחרוזת (-S, מספר המופעים השתנה) או שורה שמתאימה ל-regex (-G).", "git-debugging"],
  ["git worktree", "Extra working directories attached to one repository, sharing its object store and refs — check out another branch (e.g. a hotfix) without stashing or cloning again.", "תיקיות עבודה נוספות שמחוברות ל-repository אחד וחולקות את ה-object store וה-refs שלו — checkout ל-branch אחר (למשל hotfix) בלי stash ובלי clone נוסף.", "git-debugging"]
].forEach(([term, en, he, lesson]) => INFRA.glossary.push({ term, track: "git", def: { en, he }, lesson }));

/* ============================== SCENARIO ============================== */
INFRA.scenarios.push({
  id: "bad-force-push",
  icon: "💥",
  title: { en: "Someone force-pushed over main", he: "מישהו עשה force-push על main" },
  start: "s1",
  steps: {
    s1: {
      text: {
        en: "10:40, Tuesday. CI on main is red and Slack is on fire: \"where did my merged PR go?\" Three developers report their merged work vanished. You fetch and look.",
        he: "10:40, יום שלישי. ה-CI על main אדום וה-Slack בוער: \"לאן נעלם ה-PR שמיזגתי?\" שלושה מפתחים מדווחים שעבודה שכבר מוזגה נעלמה. אתה עושה fetch ומסתכל."
      },
      data: `$ git fetch origin
 + 8e7d6c5...41c0a9f main       -> origin/main  (forced update)
$ git log --oneline -4 origin/main
41c0a9f WIP local experiments
4b8e2d1 Bump deps
2d9e1f0 Merge pull request #2198 from acme/feat/invoices
7a6b5c4 Fix flaky invoice test`,
      choices: [
        { label: { en: "Freeze main: tell everyone to stop pushing and pulling main, and lock the branch", he: "להקפיא את main: להגיד לכולם להפסיק לעשות push ו-pull ל-main, ולנעול את ה-branch" }, next: "s2", score: 15,
          feedback: { en: "Right. Every new pull spreads the bad history to more clones, and every new push on top makes the merge-back harder. Stop the bleeding first.", he: "נכון. כל pull חדש מפיץ את ההיסטוריה הגרועה ליותר clones, וכל push חדש מעליה מסבך את השחזור. קודם עוצרים את הדימום." } },
        { label: { en: "Immediately git push --force your own local main back over it", he: "מיד לעשות git push --force ל-main המקומי שלך מעליו" }, next: "s2b", score: -10,
          feedback: { en: "Your local main may be days old — you could overwrite the server with an even older state and wipe more work. Never answer a force-push with a blind force-push.", he: "ה-main המקומי שלך יכול להיות בן כמה ימים — אתה עלול לדרוס את השרת עם מצב עוד יותר ישן ולמחוק עוד עבודה. אף פעם לא עונים ל-force-push עם force-push עיוור." } },
        { label: { en: "Ask the three developers to re-open and re-merge their PRs", he: "לבקש משלושת המפתחים לפתוח מחדש ולמזג את ה-PR-ים שלהם" }, next: "s2b", score: -5,
          feedback: { en: "Slow, error-prone, and you don't even know yet how many commits are missing — there may be dozens, not three.", he: "איטי, מועד לטעויות, ואתה עוד לא יודע כמה commits חסרים — יכולים להיות עשרות, לא שלושה." } }
      ]
    },
    s2b: {
      text: {
        en: "A senior engineer stops you: \"Before anyone pushes anything else — what exactly was main before the force-push?\" You freeze pushes to main and start investigating.",
        he: "מהנדס בכיר עוצר אותך: \"לפני שמישהו עושה push למשהו נוסף — מה בדיוק היה main לפני ה-force-push?\" אתה מקפיא push-ים ל-main ומתחיל לחקור."
      },
      choices: [
        { label: { en: "Find the pre-force-push SHA", he: "למצוא את ה-SHA שלפני ה-force-push" }, next: "s2", score: 5,
          feedback: { en: "Good recovery. Evidence first, action second.", he: "התאוששות טובה. קודם ראיות, אחר כך פעולה." } }
      ]
    },
    s2: {
      text: {
        en: "main is locked (ruleset: no pushes except admins). You need the commit main pointed to right before the force-push. Your own fetch output already printed something useful. Where do you get the authoritative value?",
        he: "main נעול (ruleset: בלי push-ים חוץ מ-admins). אתה צריך את ה-commit ש-main הצביע עליו רגע לפני ה-force-push. פלט ה-fetch שלך כבר הדפיס משהו שימושי. מאיפה מקבלים את הערך המוסמך?"
      },
      data: `$ gh api "repos/acme/payments/activity?ref=refs/heads/main&activity_type=force_push" \\
    --jq '.[0] | {before, after, actor: .actor.login, timestamp}'
{
  "before": "8e7d6c5f1a2b3c4d5e6f708192a3b4c5d6e7f809",
  "after": "41c0a9f3e2d1c0b9a8f7e6d5c4b3a2f1e0d9c8b7",
  "actor": "omer-ben",
  "timestamp": "2026-11-10T10:31:07Z"
}`,
      choices: [
        { label: { en: "Use the hosting provider's push log (before = 8e7d6c5) and cross-check with the '8e7d6c5...41c0a9f' from your fetch", he: "להשתמש בלוג ה-push של ספק ה-hosting (before = 8e7d6c5) ולהצליב עם '8e7d6c5...41c0a9f' מה-fetch שלך" }, next: "s3", score: 15,
          feedback: { en: "Two independent sources agree on the old tip. The server log is authoritative and doesn't depend on anyone's laptop.", he: "שני מקורות בלתי תלויים מסכימים על הקצה הישן. הלוג של השרת מוסמך ולא תלוי בלפטופ של אף אחד." } },
        { label: { en: "Ask Omer to run git reflog on his machine and reset main from there", he: "לבקש מעומר להריץ git reflog אצלו ולעשות reset ל-main משם" }, next: "s3", score: 5,
          feedback: { en: "His reflog shows where HIS local main was, which is probably the stale state he force-pushed. Useful as a clue, not as the source of truth.", he: "ה-reflog שלו מראה איפה ה-main המקומי <em>שלו</em> היה, שזה כנראה בדיוק המצב הישן שהוא דחף ב-force. שימושי כרמז, לא כמקור אמת." } },
        { label: { en: "Restore main from last night's repository backup", he: "לשחזר את main מהגיבוי של ה-repository מאתמול בלילה" }, next: "s3", score: 0,
          feedback: { en: "Would work, but you'd lose everything merged this morning. Use the exact pre-push SHA instead.", he: "יעבוד, אבל תאבד את כל מה שמוזג הבוקר. עדיף להשתמש ב-SHA המדויק שלפני ה-push." } }
      ]
    },
    s3: {
      text: {
        en: "Does 8e7d6c5 still exist? It's no longer referenced by main on the server. You check your clone and a CI runner's cache, and look at what the bad push actually contains.",
        he: "האם 8e7d6c5 עדיין קיים? הוא כבר לא מוצבע ע\"י main בשרת. אתה בודק ב-clone שלך וב-cache של CI runner, ומסתכל מה ה-push הגרוע בעצם מכיל."
      },
      data: `$ git cat-file -t 8e7d6c5
commit
$ git log --oneline 41c0a9f..8e7d6c5 | wc -l
23                                  # 23 commits on old main missing from new main
$ git log --oneline 8e7d6c5..41c0a9f
41c0a9f WIP local experiments        # the only commit unique to the bad push
$ git reflog show origin/main -3
41c0a9f refs/remotes/origin/main@{0}: fetch: forced-update
8e7d6c5 refs/remotes/origin/main@{1}: fetch: fast-forward
9a1b2c3 refs/remotes/origin/main@{2}: fetch: fast-forward`,
      choices: [
        { label: { en: "Create a safety branch at 8e7d6c5 and push it before anything else", he: "ליצור branch ביטחון על 8e7d6c5 ולעשות לו push לפני כל דבר אחר" }, next: "s4", score: 15,
          feedback: { en: "Now the 23 commits are referenced on the server and can't be garbage-collected, no matter what happens next.", he: "עכשיו 23 ה-commits מוצבעים בשרת ולא יכולים לעבור garbage collection, לא משנה מה יקרה הלאה." } },
        { label: { en: "Skip the backup, go straight to fixing main", he: "לדלג על הגיבוי ולעבור ישר לתקן את main" }, next: "s4", score: 0,
          feedback: { en: "Probably fine, but a 41-byte safety ref costs nothing and protects you from a typo in the next step.", he: "כנראה יהיה בסדר, אבל ref ביטחון של 41 בייטים לא עולה כלום ומגן עליך מטעות הקלדה בצעד הבא." } }
      ]
    },
    s4: {
      text: {
        en: "Safety branch rescue/main-8e7d6c5 is pushed. One problem: 41c0a9f (Omer's WIP) is junk, but between 10:31 and the lock, a teammate (Dana) pushed a real hotfix directly on top of the bad main. How do you rebuild main?",
        he: "ה-branch rescue/main-8e7d6c5 עלה. בעיה אחת: 41c0a9f (ה-WIP של עומר) הוא זבל, אבל בין 10:31 לנעילה, חברת צוות (דנה) עשתה push ל-hotfix אמיתי ישירות מעל ה-main הגרוע. איך בונים את main מחדש?"
      },
      data: `$ git log --oneline -2 origin/main
c7e8f90 Fix null currency in refund path    # Dana's real hotfix
41c0a9f WIP local experiments               # junk from the bad force-push`,
      choices: [
        { label: { en: "Start from 8e7d6c5, cherry-pick Dana's c7e8f90 on top, run CI, then update main with an explicit lease", he: "להתחיל מ-8e7d6c5, לעשות cherry-pick ל-c7e8f90 של דנה מעליו, להריץ CI, ואז לעדכן את main עם lease מפורש" }, next: "s5", score: 20,
          feedback: { en: "You keep all 23 lost commits plus the hotfix, and drop the junk. The lease guarantees nobody slipped another push in.", he: "שומרים את כל 23 ה-commits שאבדו ועוד את ה-hotfix, וזורקים את הזבל. ה-lease מבטיח שאף אחד לא הכניס עוד push בינתיים." } },
        { label: { en: "Just force-push 8e7d6c5 to main", he: "פשוט לעשות force-push ל-8e7d6c5 על main" }, next: "lose", score: -10,
          feedback: { en: "You just did to Dana what Omer did to everyone: her hotfix is gone from main, and production keeps failing refunds.", he: "עשית לדנה בדיוק מה שעומר עשה לכולם: ה-hotfix שלה נעלם מ-main, והפרודקשן ממשיך להיכשל ב-refunds." } },
        { label: { en: "git merge 8e7d6c5 into current main without force", he: "git merge ל-8e7d6c5 לתוך ה-main הנוכחי בלי force" }, next: "s5", score: 5,
          feedback: { en: "No force needed and nothing lost — but the WIP junk commit stays in main's history and must be reverted separately. Acceptable if force-push is forbidden by policy.", he: "לא צריך force ושום דבר לא אבד — אבל ה-commit של ה-WIP נשאר בהיסטוריה של main וצריך revert נפרד. סביר אם force-push אסור לפי מדיניות." } }
      ]
    },
    s5: {
      text: {
        en: "main is restored and CI is green. Developers whose clones pulled the bad main need to resync, and you need to make sure this can't happen again.",
        he: "main שוחזר וה-CI ירוק. מפתחים שה-clones שלהם משכו את ה-main הגרוע צריכים להסתנכרן, ואתה צריך לוודא שזה לא יקרה שוב."
      },
      data: `$ git push --force-with-lease=main:c7e8f90 origin rebuilt-main:main
 + c7e8f90...e1f2a3b rebuilt-main -> main (forced update)

# message to the team:
git fetch origin && git switch main && git reset --hard origin/main
# (only if you have no local commits on main; otherwise rebase them onto origin/main)`,
      choices: [
        { label: { en: "Re-enable protection on main: block force pushes and deletions for everyone (incl. admins), require PRs; write a blameless postmortem", he: "להחזיר הגנה על main: לחסום force push ומחיקה לכולם (כולל admins), לדרוש PR-ים; לכתוב postmortem בלי האשמות" }, next: "win", score: 20,
          feedback: { en: "The root cause wasn't Omer — it was that main allowed a force push at all. Fix the system.", he: "שורש הבעיה הוא לא עומר — אלא ש-main בכלל אפשר force push. מתקנים את המערכת." } },
        { label: { en: "Revoke Omer's write access and move on", he: "לשלול לעומר הרשאות כתיבה ולהמשיך הלאה" }, next: "lose", score: -10,
          feedback: { en: "Blame without a guardrail: the next person with a stale main and a habit of git push -f does it again next month.", he: "האשמה בלי מעקה בטיחות: הבן אדם הבא עם main ישן והרגל של git push -f יעשה את זה שוב בחודש הבא." } }
      ]
    },
    win: {
      text: {
        en: "Recovered in 35 minutes with zero lost commits. You froze the branch, found the pre-push SHA from the server's push log, pinned it with a safety ref, rebuilt main keeping the late hotfix, pushed with an explicit lease, and made force-pushes to main impossible. The postmortem's action item list is one line long.",
        he: "שוחזר תוך 35 דקות, בלי אף commit שאבד. הקפאת את ה-branch, מצאת את ה-SHA שלפני ה-push מלוג ה-push של השרת, נעצת אותו עם ref ביטחון, בנית מחדש את main כולל ה-hotfix המאוחר, עשית push עם lease מפורש, והפכת force-push ל-main לבלתי אפשרי. רשימת ה-action items ב-postmortem היא שורה אחת."
      },
      end: "win"
    },
    lose: {
      text: {
        en: "Work was lost or the hole is still open. Remember: freeze first, get the old SHA from the server's push log (or a fresh clone's reflog), pin it with a branch, rebuild keeping anything pushed since, update with --force-with-lease, then block force pushes on main for everyone.",
        he: "עבודה אבדה או שהחור עדיין פתוח. תזכור: קודם מקפיאים, מוציאים את ה-SHA הישן מלוג ה-push של השרת (או מה-reflog של clone עדכני), נועצים אותו עם branch, בונים מחדש תוך שמירה על כל מה שעלה מאז, מעדכנים עם --force-with-lease, ואז חוסמים force push על main לכולם."
      },
      end: "lose"
    }
  },
  lessons: ["git-undo-rescue", "git-internals", "git-workflow"]
});
