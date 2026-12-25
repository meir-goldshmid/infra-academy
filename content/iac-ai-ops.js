window.INFRA = window.INFRA || { lessons: [], glossary: [], scenarios: [] };
INFRA.paths = INFRA.paths || [];

/* =========================================================================
   IaC & AI ops, step by step.
   Lessons: terraform-step-by-step, bicep-deep (cloud),
            llmops-step-by-step, oncall-with-ai (ai),
            k8s-with-ai (kubernetes)
   Path: iac-ai-ops-steps
   Builds on (does not repeat): cloud-iac, iac-landscape, iac-side-by-side,
   terraform-production-workflow, staff-terraform-at-scale, ai-llmops,
   ai-aiops-oncall, k8s-gpu-inference.
   ========================================================================= */

/* ------------------------------------------------------------------ 1 */
INFRA.lessons.push({
  id: "terraform-step-by-step",
  track: "cloud",
  order: 140,
  icon: "🧱",
  level: 2,
  minutes: 26,
  title: { en: "Terraform Step by Step: From First Resource to Confident Refactors", he: "Terraform צעד אחר צעד: מה-resource הראשון ועד refactor בביטחון" },
  tldr: {
    en: "Learn Terraform in seven steps, each one building on the last: provider + resource + the init/plan/apply loop, variables/outputs/data sources, state and where it lives, count vs for_each and modules, changing what already exists (import, moved, removed), and testing with terraform test. Current line as of December 2026: Terraform 1.17.x; OpenTofu 1.13.x is the open-source fork that reads the same HCL.",
    he: "לומדים Terraform בשבעה צעדים, כל אחד נשען על הקודם: provider ו-resource עם הלולאה init/plan/apply, משתנים, outputs ו-data sources, ה-state ואיפה הוא חי, count מול for_each ו-modules, שינוי של מה שכבר קיים (import, moved, removed), ובדיקות עם terraform test. הגרסה העדכנית בדצמבר 2026 היא Terraform 1.17.x; ה-fork הפתוח OpenTofu 1.13.x קורא את אותו HCL."
  },
  intro: {
    en: `<p>It's your first week on a team that manages its cloud with Terraform, and your first task sounds small: add an S3 bucket for logs. You open the repo and find dozens of <code>.tf</code> files, a lock file, a state that lives somewhere else, and a colleague who warns you never to rename anything. Somebody renamed a database resource once, and Terraform offered to delete the database.</p>
<p>None of this is hard when you meet it in the right order. We'll start with that one bucket and add a single idea at a time: values that change between environments, the state, repeated resources, modules, and tests.</p>
<p>By the end you'll be able to read any plan, build a small module, bring existing resources under Terraform, and rename a resource without destroying it.</p>`,
    he: `<p>זה השבוע הראשון שלך בצוות שמנהל את הענן שלו עם Terraform, והמשימה הראשונה נשמעת קטנה: להוסיף bucket ב-S3 ללוגים. אתה פותח את ה-repo ומוצא עשרות קבצי <code>.tf</code>, קובץ lock, state ששמור במקום אחר, וקולגה שמזהיר אותך לא לשנות שום שם. פעם מישהו שינה שם של resource של database, ו-Terraform הציע למחוק את ה-database.</p>
<p>שום דבר מזה לא קשה כשפוגשים אותו בסדר הנכון. נתחיל מה-bucket האחד הזה ונוסיף בכל פעם רעיון אחד: ערכים שמשתנים בין סביבות, ה-state, משאבים שחוזרים על עצמם, modules ובדיקות.</p>
<p>בסוף תדע לקרוא כל plan, לבנות module קטן, להכניס ל-Terraform משאבים שכבר קיימים, ולשנות שם של resource בלי למחוק אותו.</p>`
  },
  analogy: {
    en: "Terraform is a building contractor with a blueprint (your .tf files), a site ledger (the state file) and a habit of always showing you the work order (the plan) before touching a brick. Every step in this lesson adds one tool to the contractor's belt: first a single wall, then adjustable measurements, then the ledger, then prefabricated rooms (modules), then the skill of renovating a building that someone else built (import, moved).",
    he: "Terraform הוא קבלן בנייה שיש לו שרטוט (קבצי ה-tf), יומן עבודה באתר (קובץ ה-state) והרגל קבוע להראות לך הזמנת עבודה (ה-plan) לפני שהוא נוגע בלבנה. כל צעד בשיעור מוסיף לו כלי לחגורה: קודם קיר אחד, אחר כך מידות שאפשר לשנות, אחר כך היומן, אחר כך חדרים מוכנים מראש (modules), ובסוף היכולת לשפץ בניין שמישהו אחר בנה (import, moved)."
  },
  sections: [
    {
      h: { en: "Steps 1-2: one bucket and the init → plan → apply loop", he: "צעדים 1 ו-2: bucket אחד והלולאה init ← plan ← apply" },
      body: {
        en: `<p>Terraform works by comparison. It looks at <strong>what you declared</strong> in the files, <strong>what it last recorded</strong>, and <strong>what really exists</strong> in the cloud, and proposes the smallest set of changes that makes them match. Everything else in this lesson is built on that. (Why teams work this way at all is covered in <a href="#/lesson/cloud-iac">Infrastructure as Code &amp; Terraform</a>.)</p>
<p>A first working directory needs three things: a version constraint, a <strong>provider</strong> (the plugin that knows how to talk to a cloud) and one <strong>resource</strong> (a thing you want to exist). Find the three of them here:</p>
<pre>// versions.tf
terraform {
  required_version = "~&gt; 1.17"            # allow 1.17.x patches, not 1.18
  required_providers {
    aws = { source = "hashicorp/aws", version = "~&gt; 6.0" }
  }
}

provider "aws" {
  region = "eu-west-1"
  default_tags { tags = { owner = "platform", managed_by = "terraform" } }
}

// main.tf
resource "aws_s3_bucket" "logs" {
  bucket = "acme-dev-logs"
}</pre>
<p>The resource block says only that a bucket with this name should exist. How to create it is the provider's job. To run it you use three commands:</p>
<ol>
<li><code>terraform init</code> downloads the provider plugin into <code>.terraform/</code> and writes <code>.terraform.lock.hcl</code> with the exact version and its hashes. <strong>Commit the lock file</strong>, so that everybody gets the same provider, and ignore <code>.terraform/</code>.</li>
<li><code>terraform plan</code> reads the real state of the cloud, compares, and prints what it would do. Nothing changes yet.</li>
<li><code>terraform apply</code> shows the plan again and waits for you to type <code>yes</code>.</li>
</ol>
<p>This is the plan for our bucket. Look at the sign at the start of each line, and at the summary at the end:</p>
<pre>Terraform will perform the following actions:

  # aws_s3_bucket.logs will be created
  + resource "aws_s3_bucket" "logs" {
      + arn    = (known after apply)
      + bucket = "acme-dev-logs"
      + id     = (known after apply)
    }

Plan: 1 to add, 0 to change, 0 to destroy.</pre>
<p>Four signs are enough to read any plan: <code>+</code> creates, <code>~</code> updates in place, <code>-</code> destroys, and <code>-/+</code> <strong>replaces</strong>, which means destroy and then create, because some attribute "forces replacement". The name <code>aws_s3_bucket.logs</code> is the resource's <strong>address</strong>, built as <em>type.name</em>. It's how Terraform knows that this block is that bucket, and it will matter a lot in step 6.</p>
<blockquote>💡 Real world: the most expensive line in a plan is <code>-/+</code> on a resource that holds data. Renaming an RDS identifier, or changing the subnet of some resources, forces a replacement. Read every <code>-/+</code> before you type yes.</blockquote>
<p>The bucket works, but its name is written into the code. What happens when we need the same thing in staging and in prod?</p>`,
        he: `<p>Terraform עובד בהשוואה. הוא מסתכל על <strong>מה שהצהרת</strong> בקבצים, על <strong>מה שהוא רשם בפעם האחרונה</strong> ועל <strong>מה שבאמת קיים</strong> בענן, ומציע את מינימום השינויים שיביא את שלושתם להתאמה. כל שאר השיעור בנוי על זה. (למה בכלל עובדים ככה מוסבר ב-<a href="#/lesson/cloud-iac">Infrastructure as Code ו-Terraform</a>.)</p>
<p>תיקיית עבודה ראשונה צריכה שלושה דברים: אילוץ גרסה, <strong>provider</strong> (ה-plugin שיודע לדבר עם הענן) ו-<strong>resource</strong> אחד (משהו שאתה רוצה שיהיה קיים). מצא את שלושתם כאן:</p>
<pre>// versions.tf
terraform {
  required_version = "~&gt; 1.17"            # allow 1.17.x patches, not 1.18
  required_providers {
    aws = { source = "hashicorp/aws", version = "~&gt; 6.0" }
  }
}

provider "aws" {
  region = "eu-west-1"
  default_tags { tags = { owner = "platform", managed_by = "terraform" } }
}

// main.tf
resource "aws_s3_bucket" "logs" {
  bucket = "acme-dev-logs"
}</pre>
<p>בלוק ה-resource אומר רק שצריך להיות bucket בשם הזה. איך יוצרים אותו זה כבר העניין של ה-provider. כדי להריץ את זה משתמשים בשלוש פקודות:</p>
<ol>
<li><code>terraform init</code> מוריד את ה-plugin של ה-provider לתוך <code>.terraform/</code> וכותב את <code>.terraform.lock.hcl</code> עם הגרסה המדויקת וה-hashes שלה. <strong>עושים commit לקובץ ה-lock</strong>, כדי שכולם יקבלו אותו provider, ומתעלמים מ-<code>.terraform/</code>.</li>
<li><code>terraform plan</code> קורא את המצב האמיתי בענן, משווה ומדפיס מה הוא היה עושה. עדיין שום דבר לא משתנה.</li>
<li><code>terraform apply</code> מראה את ה-plan שוב ומחכה שתקליד <code>yes</code>.</li>
</ol>
<p>זה ה-plan של ה-bucket שלנו. הסתכל על הסימן בתחילת כל שורה ועל הסיכום בסוף:</p>
<pre>Terraform will perform the following actions:

  # aws_s3_bucket.logs will be created
  + resource "aws_s3_bucket" "logs" {
      + arn    = (known after apply)
      + bucket = "acme-dev-logs"
      + id     = (known after apply)
    }

Plan: 1 to add, 0 to change, 0 to destroy.</pre>
<p>ארבעה סימנים מספיקים כדי לקרוא כל plan: <code>+</code> יוצר, <code>~</code> מעדכן במקום, <code>-</code> מוחק, ואילו <code>-/+</code> <strong>מחליף</strong>, כלומר מוחק ואז יוצר, כי attribute מסוים "forces replacement". השם <code>aws_s3_bucket.logs</code> הוא ה<strong>כתובת</strong> של ה-resource, והיא בנויה כ-<em>type.name</em>. ככה Terraform יודע שהבלוק הזה הוא ה-bucket ההוא, ובצעד 6 זה יהיה חשוב מאוד.</p>
<blockquote>💡 מהשטח: השורה הכי יקרה ב-plan היא <code>-/+</code> על משאב שמחזיק מידע. שינוי ה-identifier של RDS, או שינוי ה-subnet בחלק מהמשאבים, מכריח החלפה. קרא כל <code>-/+</code> לפני שאתה מקליד yes.</blockquote>
<p>ה-bucket עובד, אבל השם שלו כתוב בתוך הקוד. מה קורה כשצריך אותו דבר גם ב-staging וגם ב-prod?</p>`
      }
    },
    {
      h: { en: "Step 3: one codebase, several environments", he: "צעד 3: קוד אחד, כמה סביבות" },
      body: {
        en: `<p>A hard-coded name gives you one environment. To serve dev, staging and prod from the same code, move whatever differs into <strong>input variables</strong>. And some values you don't own at all, such as a VPC that the network team created. For those there are <strong>data sources</strong>, which only read.</p>
<p>In this version, follow the word <code>env</code>: it comes in as a variable, becomes part of a prefix, and ends up in the bucket's name.</p>
<pre>// variables.tf
variable "env" {
  type        = string
  description = "Environment name"
  validation {
    condition     = contains(["dev", "staging", "prod"], var.env)
    error_message = "env must be dev, staging or prod."
  }
}

variable "db_password" {
  type      = string
  sensitive = true            # redacted in plan/apply output (still stored in state!)
}

// main.tf
locals {
  name_prefix = "acme-\${var.env}"
}

data "aws_caller_identity" "me" {}             # read-only lookup
data "aws_vpc" "main" {
  tags = { Name = "main-\${var.env}" }          # find the VPC the network team created
}

resource "aws_s3_bucket" "logs" {
  bucket = "\${local.name_prefix}-logs-\${data.aws_caller_identity.me.account_id}"
}

// outputs.tf
output "logs_bucket" { value = aws_s3_bucket.logs.bucket }</pre>
<p>The <code>validation</code> block stops a typo such as "prd" before anything is planned. The account ID in the name comes from a <code>data</code> lookup, so the bucket name stays unique without anybody typing the number. The four kinds of blocks are easy to mix up at first, so here they are side by side:</p>
<table>
<tr><th>Block</th><th>Use it for</th><th>Set by</th></tr>
<tr><td><code>variable</code></td><td>Things that differ per environment or caller</td><td><code>-var</code>, <code>*.tfvars</code>, <code>TF_VAR_env</code></td></tr>
<tr><td><code>locals</code></td><td>Derived names and repeated expressions</td><td>The code itself</td></tr>
<tr><td><code>data</code></td><td>Reading existing infra (VPC, AMI, account id)</td><td>The provider, at plan time</td></tr>
<tr><td><code>output</code></td><td>Values a human, CI or another stack needs</td><td><code>terraform output -json</code></td></tr>
</table>
<p>A variable can be set in several places at once, and the strongest one wins. From lowest to highest: the default, <code>TF_VAR_*</code> environment variables, <code>terraform.tfvars</code>, <code>*.auto.tfvars</code>, and finally <code>-var</code> or <code>-var-file</code> on the command line. When a value surprises you, check that order.</p>
<blockquote>⚠️ Production tip: <code>sensitive = true</code> only hides the value from the terminal. In the state file it's stored as plain text. Prefer to let the resource generate the secret (for example RDS with <code>manage_master_user_password = true</code>), or use ephemeral values and write-only attributes (Terraform 1.10 and 1.11 onwards), so that secrets never reach the state.</blockquote>
<p>That's the second time we've mentioned the state. What is it, and where should it be?</p>`,
        he: `<p>שם קשיח בקוד נותן לך סביבה אחת. כדי לשרת את dev, staging ו-prod מאותו קוד, מוציאים את מה ששונה ביניהן ל-<strong>input variables</strong>. ויש ערכים שבכלל לא שייכים לך, כמו VPC שצוות הרשת יצר. בשבילם יש <strong>data sources</strong>, שרק קוראים.</p>
<p>בגרסה הזאת עקוב אחרי המילה <code>env</code>: היא נכנסת כ-variable, הופכת לחלק מתחילית, ומגיעה בסוף לשם של ה-bucket.</p>
<pre>// variables.tf
variable "env" {
  type        = string
  description = "Environment name"
  validation {
    condition     = contains(["dev", "staging", "prod"], var.env)
    error_message = "env must be dev, staging or prod."
  }
}

variable "db_password" {
  type      = string
  sensitive = true            # redacted in plan/apply output (still stored in state!)
}

// main.tf
locals {
  name_prefix = "acme-\${var.env}"
}

data "aws_caller_identity" "me" {}             # read-only lookup
data "aws_vpc" "main" {
  tags = { Name = "main-\${var.env}" }          # find the VPC the network team created
}

resource "aws_s3_bucket" "logs" {
  bucket = "\${local.name_prefix}-logs-\${data.aws_caller_identity.me.account_id}"
}

// outputs.tf
output "logs_bucket" { value = aws_s3_bucket.logs.bucket }</pre>
<p>הבלוק <code>validation</code> עוצר טעות הקלדה כמו "prd" עוד לפני שיש plan. מספר ה-account שבשם מגיע מ-<code>data</code>, כך ששם ה-bucket נשאר ייחודי בלי שמישהו מקליד את המספר. בהתחלה קל להתבלבל בין ארבעת סוגי הבלוקים, אז הנה הם זה מול זה:</p>
<table>
<tr><th>בלוק</th><th>משתמשים בו בשביל</th><th>מי קובע את הערך</th></tr>
<tr><td><code>variable</code></td><td>דברים שמשתנים בין סביבות או בין קוראים</td><td><code>-var</code>, <code>*.tfvars</code>, <code>TF_VAR_env</code></td></tr>
<tr><td><code>locals</code></td><td>שמות נגזרים וביטויים שחוזרים על עצמם</td><td>הקוד עצמו</td></tr>
<tr><td><code>data</code></td><td>קריאה של תשתית קיימת (VPC, AMI, account id)</td><td>ה-provider, בזמן plan</td></tr>
<tr><td><code>output</code></td><td>ערכים שבן אדם, CI או stack אחר צריכים</td><td><code>terraform output -json</code></td></tr>
</table>
<p>אפשר לקבוע variable בכמה מקומות בו-זמנית, והחזק ביותר מנצח. מהחלש לחזק: ערך ברירת המחדל, משתני סביבה <code>TF_VAR_*</code>, הקובץ <code>terraform.tfvars</code>, קבצי <code>*.auto.tfvars</code>, ובסוף <code>-var</code> או <code>-var-file</code> בשורת הפקודה. כשערך מפתיע אותך, בדוק לפי הסדר הזה.</p>
<blockquote>⚠️ טיפ ל-production: <code>sensitive = true</code> רק מסתיר את הערך מהטרמינל. בקובץ ה-state הוא שמור כטקסט רגיל. עדיף שהמשאב עצמו ייצר את הסוד (למשל RDS עם <code>manage_master_user_password = true</code>), או להשתמש בערכי ephemeral וב-write-only attributes (מגרסאות 1.10 ו-1.11), כדי שסודות לא יגיעו ל-state בכלל.</blockquote>
<p>זו כבר הפעם השנייה שהזכרנו את ה-state. מה הוא, ואיפה הוא צריך להיות?</p>`
      }
    },
    {
      h: { en: "Step 4: the state, where it lives, and workspaces vs directories", he: "צעד 4: ה-state, איפה הוא חי, ו-workspaces מול תיקיות" },
      body: {
        en: `<p>The file <code>terraform.tfstate</code> is a map from addresses in your code (<code>aws_s3_bucket.logs</code>) to real IDs in the cloud (<code>acme-dev-logs</code>). If you lose it, Terraform believes that nothing exists. If you edit it by hand, you can orphan resources or create them twice.</p>
<p>By default this file sits on your laptop, where nobody else can see it and nothing stops two people from applying together. So on day one, move it to a <strong>remote backend with locking</strong>. The line to notice is the last one, the lock:</p>
<pre>terraform {
  backend "s3" {
    bucket       = "acme-tfstate"
    key          = "dev/network/terraform.tfstate"
    region       = "eu-west-1"
    encrypt      = true
    use_lockfile = true        # S3-native lock (1.10+); DynamoDB locking is deprecated
  }
}</pre>
<p>Run <code>terraform init -migrate-state</code> and the local file is copied up. From here on, look at the state only through the CLI:</p>
<pre>$ terraform state list
aws_s3_bucket.logs
data.aws_caller_identity.me

$ terraform state show aws_s3_bucket.logs | head -5
# aws_s3_bucket.logs:
resource "aws_s3_bucket" "logs" {
    arn    = "arn:aws:s3:::acme-dev-logs"
    bucket = "acme-dev-logs"</pre>
<p>The first command lists every address Terraform knows, and the second shows what it recorded for one of them. That's the map, and you never had to open the file.</p>
<p>A remote state raises the first architecture question you'll have to answer: how do you separate dev from prod? There are two common ways, <strong>CLI workspaces and directories</strong>. The row to read first is the risk:</p>
<table>
<tr><th></th><th>CLI workspaces (<code>terraform workspace new prod</code>)</th><th>One directory per env (<code>envs/dev</code>, <code>envs/prod</code>)</th></tr>
<tr><td>State</td><td>Same backend, one state per workspace</td><td>Separate backend key (and ideally separate account) per env</td></tr>
<tr><td>Differences between envs</td><td>Only via <code>terraform.workspace</code> conditionals</td><td>Explicit: each env calls the same modules with its own values</td></tr>
<tr><td>Risk</td><td>Forgetting <code>workspace select</code> and applying dev code to prod</td><td>Some duplication of small root files</td></tr>
<tr><td>Good for</td><td>Short-lived copies (per-PR preview envs)</td><td>Long-lived environments with different credentials</td></tr>
</table>
<blockquote>💡 Real world: most teams end up with a directory per environment and per component (network, data, apps), each with its own small state. A small state means a fast plan and a small blast radius. Plans in pull requests and drift jobs are covered in <a href="#/lesson/terraform-production-workflow">Terraform in Production</a>.</blockquote>
<p>Our bucket now has a safe home. The next request is for three queues, and then ten. Do we copy the block ten times?</p>`,
        he: `<p>הקובץ <code>terraform.tfstate</code> הוא מפה מכתובות בקוד שלך (<code>aws_s3_bucket.logs</code>) ל-IDs אמיתיים בענן (<code>acme-dev-logs</code>). אם הוא אבד, Terraform בטוח ששום דבר לא קיים. אם ערכת אותו ידנית, אתה יכול להשאיר משאבים יתומים או ליצור אותם פעמיים.</p>
<p>כברירת מחדל הקובץ יושב על הלפטופ שלך, אף אחד אחר לא רואה אותו, ושום דבר לא מונע משני אנשים להריץ apply ביחד. לכן כבר ביום הראשון מעבירים אותו ל-<strong>backend מרוחק עם locking</strong>. השורה החשובה היא האחרונה, ה-lock:</p>
<pre>terraform {
  backend "s3" {
    bucket       = "acme-tfstate"
    key          = "dev/network/terraform.tfstate"
    region       = "eu-west-1"
    encrypt      = true
    use_lockfile = true        # S3-native lock (1.10+); DynamoDB locking is deprecated
  }
}</pre>
<p>מריצים <code>terraform init -migrate-state</code> והקובץ המקומי מועתק למעלה. מכאן והלאה מסתכלים על ה-state רק דרך ה-CLI:</p>
<pre>$ terraform state list
aws_s3_bucket.logs
data.aws_caller_identity.me

$ terraform state show aws_s3_bucket.logs | head -5
# aws_s3_bucket.logs:
resource "aws_s3_bucket" "logs" {
    arn    = "arn:aws:s3:::acme-dev-logs"
    bucket = "acme-dev-logs"</pre>
<p>הפקודה הראשונה מציגה כל כתובת ש-Terraform מכיר, והשנייה מראה מה הוא רשם על אחת מהן. זאת המפה, ולא היית צריך לפתוח את הקובץ.</p>
<p>state מרוחק מעלה את שאלת הארכיטקטורה הראשונה שתצטרך לענות עליה: איך מפרידים בין dev ל-prod? יש שתי דרכים נפוצות, <strong>CLI workspaces ותיקיות</strong>. התחל משורת הסיכון:</p>
<table>
<tr><th></th><th>CLI workspaces (<code>terraform workspace new prod</code>)</th><th>תיקייה לכל סביבה (<code>envs/dev</code>, <code>envs/prod</code>)</th></tr>
<tr><td>State</td><td>אותו backend, state נפרד לכל workspace</td><td>key נפרד ב-backend (ועדיף גם account נפרד) לכל סביבה</td></tr>
<tr><td>הבדלים בין סביבות</td><td>רק דרך תנאים על <code>terraform.workspace</code></td><td>מפורשים: כל סביבה קוראת לאותם modules עם ערכים משלה</td></tr>
<tr><td>סיכון</td><td>שוכחים <code>workspace select</code> ומריצים קוד של dev על prod</td><td>קצת שכפול של קבצי root קטנים</td></tr>
<tr><td>מתאים ל</td><td>עותקים קצרי חיים (סביבת preview לכל PR)</td><td>סביבות ארוכות חיים עם credentials שונים</td></tr>
</table>
<blockquote>💡 מהשטח: רוב הצוותים מגיעים בסוף לתיקייה לכל סביבה ולכל רכיב (network, data, apps), ולכל אחת state קטן משלה. state קטן אומר plan מהיר ו-blast radius קטן. על plan בתוך PR ועל בדיקות drift קרא ב-<a href="#/lesson/terraform-production-workflow">Terraform ב-Production</a>.</blockquote>
<p>עכשיו ל-bucket שלנו יש בית בטוח. הבקשה הבאה היא לשלושה queues, ואחר כך לעשרה. נעתיק את הבלוק עשר פעמים?</p>`
      }
    },
    {
      h: { en: "Step 5: many copies: count, for_each and modules", he: "צעד 5: הרבה עותקים: count, for_each ו-modules" },
      body: {
        en: `<p>There are two ways to repeat a resource, and they differ in one thing: how each copy gets its address. <code>count</code> numbers the copies, and <code>for_each</code> names them. Before you read the comments below, guess what happens to each version when "orders" is removed from the list.</p>
<pre>// count: instances are addressed by position
resource "aws_sqs_queue" "q" {
  count = length(var.queues)                  # ["orders", "emails", "audit"]
  name  = var.queues[count.index]
}
// remove "orders" from the list → emails moves from [1] to [0]
// plan: q[0] replaced, q[1] replaced, q[2] destroyed. Ouch.

// for_each: instances are addressed by key
resource "aws_sqs_queue" "q" {
  for_each = toset(var.queues)
  name     = each.key
}
// remove "orders" → only q["orders"] is destroyed

// count as a feature toggle
resource "aws_cloudwatch_metric_alarm" "dlq" {
  count = var.enable_alarms ? 1 : 0
  ...
}</pre>
<p>With <code>count</code>, removing the first item moved all the others one place, so Terraform replaced queues that nobody touched. With <code>for_each</code>, only the queue that was removed is destroyed. So use <code>for_each</code> over a map or a set of stable keys almost always, and keep <code>count</code> for "0 or 1" switches such as the alarm in the last block.</p>
<p>The second kind of repetition is a group of resources that always go together, such as a queue with its dead-letter queue and alarm. For that there is a <strong>module</strong>: simply a directory of <code>.tf</code> files, where the variables are the inputs and the outputs are the return values. Notice the version at the end of <code>source</code>:</p>
<pre>modules/queue/
  main.tf  variables.tf  outputs.tf  versions.tf  README.md

// envs/prod/main.tf
module "orders_queue" {
  source  = "git::https://github.com/acme/tf-modules.git//queue?ref=v2.3.1"
  name    = "orders"
  dlq_max_receive = 5
}
output "orders_url" { value = module.orders_queue.url }</pre>
<p>The caller sees three lines and doesn't care what's inside. Some habits keep it that way:</p>
<ul>
<li>Pin the module's version (<code>?ref=v2.3.1</code>, or <code>version = "~&gt; 2.3"</code> for modules from a registry). A module without a pin can bring a change that nobody reviewed into any plan.</li>
<li>Don't configure providers inside a reusable module. The root module configures them and passes them in.</li>
<li>Since 1.15 you can use variables and locals in a module's <code>source</code> and <code>version</code>, and since 1.16 <code>import</code> blocks work inside modules. It's nice to have, but a version written out literally is still easier to review.</li>
</ul>
<blockquote>⚠️ Production tip: don't write a module for one resource that passes every argument through. That's a wrapper, not an abstraction. A good module holds a decision: "every queue gets a DLQ, encryption and an alarm".</blockquote>
<p>Now there's a new wish: move the old bucket into a module, and adopt another one that somebody created by hand. Both change addresses, and that's exactly how the database in the story almost got deleted.</p>`,
        he: `<p>יש שתי דרכים לחזור על resource, וההבדל ביניהן הוא בדבר אחד: איך כל עותק מקבל כתובת. <code>count</code> ממספר את העותקים, ו-<code>for_each</code> נותן להם שמות. לפני שאתה קורא את ההערות בקוד, נחש מה קורה בכל גרסה כשמסירים את "orders" מהרשימה.</p>
<pre>// count: instances are addressed by position
resource "aws_sqs_queue" "q" {
  count = length(var.queues)                  # ["orders", "emails", "audit"]
  name  = var.queues[count.index]
}
// remove "orders" from the list → emails moves from [1] to [0]
// plan: q[0] replaced, q[1] replaced, q[2] destroyed. Ouch.

// for_each: instances are addressed by key
resource "aws_sqs_queue" "q" {
  for_each = toset(var.queues)
  name     = each.key
}
// remove "orders" → only q["orders"] is destroyed

// count as a feature toggle
resource "aws_cloudwatch_metric_alarm" "dlq" {
  count = var.enable_alarms ? 1 : 0
  ...
}</pre>
<p>עם <code>count</code>, הסרה של הפריט הראשון הזיזה את כל האחרים מקום אחד, ולכן Terraform החליף queues שאף אחד לא נגע בהם. עם <code>for_each</code> נמחק רק ה-queue שהוסר. לכן כמעט תמיד משתמשים ב-<code>for_each</code> על map או על set של מפתחות יציבים, ואת <code>count</code> שומרים למתגים של "0 או 1", כמו ה-alarm בבלוק האחרון.</p>
<p>הסוג השני של חזרה הוא קבוצת משאבים שתמיד הולכים יחד, למשל queue עם ה-dead-letter queue וה-alarm שלו. בשביל זה יש <strong>module</strong>: פשוט תיקייה של קבצי <code>.tf</code>, שה-variables הם הקלט שלה וה-outputs הם ערכי ההחזרה. שים לב לגרסה בסוף של <code>source</code>:</p>
<pre>modules/queue/
  main.tf  variables.tf  outputs.tf  versions.tf  README.md

// envs/prod/main.tf
module "orders_queue" {
  source  = "git::https://github.com/acme/tf-modules.git//queue?ref=v2.3.1"
  name    = "orders"
  dlq_max_receive = 5
}
output "orders_url" { value = module.orders_queue.url }</pre>
<p>מי שקורא ל-module רואה שלוש שורות, ולא אכפת לו מה יש בפנים. כמה הרגלים שומרים על זה:</p>
<ul>
<li>נועלים את גרסת ה-module (<code>?ref=v2.3.1</code>, או <code>version = "~&gt; 2.3"</code> ל-modules מ-registry). module בלי נעילה יכול להכניס לכל plan שינוי שאף אחד לא סקר.</li>
<li>לא מגדירים providers בתוך module לשימוש חוזר. ה-root module מגדיר אותם ומעביר אותם פנימה.</li>
<li>מגרסה 1.15 אפשר להשתמש ב-variables וב-locals בתוך <code>source</code> ו-<code>version</code> של module, ומגרסה 1.16 בלוקי <code>import</code> עובדים גם בתוך modules. זה נחמד, אבל גרסה שכתובה במפורש עדיין קלה יותר ל-review.</li>
</ul>
<blockquote>⚠️ טיפ ל-production: אל תכתוב module למשאב בודד שרק מעביר הלאה כל ארגומנט. זה wrapper, לא הפשטה. module טוב מחזיק החלטה: "לכל queue יש DLQ, הצפנה ו-alarm".</blockquote>
<p>עכשיו יש בקשה חדשה: להעביר את ה-bucket הישן לתוך module, ולאמץ עוד אחד שמישהו יצר ידנית. שתי הבקשות משנות כתובות, ובדיוק ככה ה-database מהסיפור כמעט נמחק.</p>`
      }
    },
    {
      h: { en: "Step 6: changing what already exists: import, moved, removed", he: "צעד 6: לשנות את מה שכבר קיים: import, moved, removed" },
      body: {
        en: `<p>When you rename a block, Terraform sees one address disappear and another appear, so it plans a delete and a create. It can't guess that you meant the same bucket, and you have to tell it. Older guides do that with commands such as <code>terraform state mv</code>, <code>import</code> and <code>rm</code>, which change the state directly and leave no trace in Git.</p>
<p>Between versions 1.5 and 1.7 Terraform gained blocks for all three. You declare the change in code, see it in the plan, and review it in a PR. Here is each of them, with the situation it solves:</p>
<pre>// 1. Adopt a bucket someone created by hand
import {
  to = aws_s3_bucket.legacy
  id = "acme-old-reports"
}
// terraform plan -generate-config-out=generated.tf   → writes the resource block for you

// 1b. Adopt many at once (1.7+)
import {
  for_each = var.legacy_buckets          # { reports = "acme-old-reports", ... }
  to       = aws_s3_bucket.legacy[each.key]
  id       = each.value
}

// 2. Rename or move into a module without destroy/create
moved {
  from = aws_s3_bucket.logs
  to   = module.logging.aws_s3_bucket.this
}
moved {
  from = aws_sqs_queue.q[0]              # count → for_each migration
  to   = aws_sqs_queue.q["orders"]
}

// 3. Stop managing something, but keep it alive (1.7+)
removed {
  from = aws_s3_bucket.legacy
  lifecycle { destroy = false }
}</pre>
<p>None of these blocks creates infrastructure. They only change what Terraform knows about things that already exist. This is what the plan says after the second one:</p>
<pre>  # aws_s3_bucket.logs has moved to module.logging.aws_s3_bucket.this
    resource "aws_s3_bucket" "this" { ... }

Plan: 0 to add, 0 to change, 0 to destroy.</pre>
<p>The address changed and the bucket didn't: 0 to add, 0 to destroy. That's the result you want from every refactor.</p>
<p>And if you don't know what's out there to import? Terraform 1.14 added <code>list</code> blocks, in <code>*.tfquery.hcl</code> files, and the command <code>terraform query</code>. It searches the cloud for existing resources of a type, and can generate the import configuration for them.</p>
<blockquote>💡 Real world: leave <code>moved</code> blocks in the code for a release or two, because every environment and every consumer of a shared module has to apply them. Then delete them.</blockquote>
<p>We can now change code that others depend on. How do we know that we didn't break it?</p>`,
        he: `<p>כשאתה משנה שם של בלוק, Terraform רואה כתובת אחת שנעלמה ואחרת שהופיעה, ולכן מתכנן מחיקה ויצירה. הוא לא יכול לנחש שהתכוונת לאותו bucket, ואתה צריך לומר לו. במדריכים ישנים עושים את זה עם פקודות כמו <code>terraform state mv</code>, <code>import</code> ו-<code>rm</code>, שמשנות את ה-state ישירות ולא משאירות שום עקבות ב-Git.</p>
<p>בין גרסה 1.5 לגרסה 1.7 נוספו ל-Terraform בלוקים לשלושתן. מצהירים על השינוי בקוד, רואים אותו ב-plan ועושים לו review ב-PR. הנה כל אחד מהם, עם המצב שהוא פותר:</p>
<pre>// 1. Adopt a bucket someone created by hand
import {
  to = aws_s3_bucket.legacy
  id = "acme-old-reports"
}
// terraform plan -generate-config-out=generated.tf   → writes the resource block for you

// 1b. Adopt many at once (1.7+)
import {
  for_each = var.legacy_buckets          # { reports = "acme-old-reports", ... }
  to       = aws_s3_bucket.legacy[each.key]
  id       = each.value
}

// 2. Rename or move into a module without destroy/create
moved {
  from = aws_s3_bucket.logs
  to   = module.logging.aws_s3_bucket.this
}
moved {
  from = aws_sqs_queue.q[0]              # count → for_each migration
  to   = aws_sqs_queue.q["orders"]
}

// 3. Stop managing something, but keep it alive (1.7+)
removed {
  from = aws_s3_bucket.legacy
  lifecycle { destroy = false }
}</pre>
<p>אף אחד מהבלוקים האלה לא יוצר תשתית. הם רק משנים את מה ש-Terraform יודע על דברים שכבר קיימים. זה מה שה-plan אומר אחרי השני:</p>
<pre>  # aws_s3_bucket.logs has moved to module.logging.aws_s3_bucket.this
    resource "aws_s3_bucket" "this" { ... }

Plan: 0 to add, 0 to change, 0 to destroy.</pre>
<p>הכתובת השתנתה וה-bucket לא: אפס להוספה, אפס למחיקה. זאת התוצאה שאתה רוצה מכל refactor.</p>
<p>ואם אתה לא יודע מה יש שם לייבא? Terraform 1.14 הוסיף בלוקי <code>list</code>, בקבצי <code>*.tfquery.hcl</code>, ואת הפקודה <code>terraform query</code>. היא מחפשת בענן משאבים קיימים מסוג מסוים, ויכולה לייצר עבורם את קונפיגורציית ה-import.</p>
<blockquote>💡 מהשטח: משאירים את בלוקי ה-<code>moved</code> בקוד לגרסה או שתיים, כי כל סביבה וכל מי שמשתמש ב-module משותף צריכים להריץ אותם. אחר כך מוחקים.</blockquote>
<p>עכשיו אנחנו יכולים לשנות קוד שאחרים תלויים בו. איך נדע שלא שברנו אותו?</p>`
      }
    },
    {
      h: { en: "Step 7: test it, lint it, and a note on OpenTofu", he: "צעד 7: בדיקות, lint, והערה על OpenTofu" },
      body: {
        en: `<p>A module that others use needs tests, just like a library. Terraform has them built in: you write <code>*.tftest.hcl</code> files and run <code>terraform test</code>. With <code>mock_provider</code> (since 1.7) the cloud is replaced by fake values, so the tests take seconds and need no credentials.</p>
<p>The file below has two tests. The first checks a good input, and the second checks that a bad input is refused:</p>
<pre>// modules/queue/tests/queue.tftest.hcl
mock_provider "aws" {}

variables {
  name            = "orders"
  dlq_max_receive = 5
}

run "creates_dlq_with_redrive" {
  command = plan
  assert {
    condition     = aws_sqs_queue.dlq.name == "orders-dlq"
    error_message = "DLQ must be named &lt;name&gt;-dlq"
  }
}

run "rejects_zero_retries" {
  command = plan
  variables { dlq_max_receive = 0 }
  expect_failures = [var.dlq_max_receive]     # the validation block must fire
}</pre>
<p>The second test passes only if the module's own validation fails, which is what <code>expect_failures</code> says. Running them looks like this:</p>
<pre>$ terraform test
tests/queue.tftest.hcl... in progress
  run "creates_dlq_with_redrive"... pass
  run "rejects_zero_retries"... pass
tests/queue.tftest.hcl... tearing down
tests/queue.tftest.hcl... pass

Success! 2 passed, 0 failed.</pre>
<p>In CI, put the cheap checks first, so that most mistakes are caught in seconds: <code>terraform fmt -check</code> → <code>terraform validate</code> → <code>tflint</code> → <code>terraform test</code> → <code>terraform plan</code> posted to the PR → policy checks on the plan's JSON. A test with <code>command = apply</code> creates real resources in a sandbox account. Keep it for the few modules where behavior matters more than shape.</p>
<p>You'll also meet <strong>OpenTofu</strong>, the Linux Foundation fork that was created after Terraform moved to the BSL license in 2023. In late 2026 it's at 1.13.x and reads the same HCL and state. It adds a few things that Terraform doesn't have, mainly client-side encryption of the state, <code>for_each</code> on provider blocks, and the <code>-exclude</code> flag for plans. Choose one per repo, pin it, and never let two binaries write to the same state. The wider comparison is in <a href="#/lesson/iac-landscape">The IaC Landscape</a>.</p>
<blockquote>⚠️ Production tip: features keep moving. Terraform 1.17, for example, added variables in provider requirements and made policy checks with <code>-policies</code> generally available. Read the CHANGELOG before you raise <code>required_version</code>, and do it in one small PR whose plan must be empty.</blockquote>
<p>Back to your first week. The bucket is a few lines, and now you know what surrounds it: the lock file pins the provider, the state maps the address to the real thing, and a rename needs a <code>moved</code> block. If you remember one habit, make it this one: read every <code>-/+</code> before you type yes. The next step is running all this as a team, in <a href="#/lesson/terraform-production-workflow">Terraform in Production</a>, and then <a href="#/lesson/staff-terraform-at-scale">Terraform at scale</a>.</p>`,
        he: `<p>module שאחרים משתמשים בו צריך בדיקות, בדיוק כמו ספרייה. ל-Terraform יש אותן מובנות: כותבים קבצי <code>*.tftest.hcl</code> ומריצים <code>terraform test</code>. עם <code>mock_provider</code> (מגרסה 1.7) הענן מוחלף בערכים מזויפים, ולכן הבדיקות לוקחות שניות ולא צריכות credentials.</p>
<p>בקובץ הבא יש שתי בדיקות. הראשונה בודקת קלט תקין, והשנייה בודקת שקלט רע נדחה:</p>
<pre>// modules/queue/tests/queue.tftest.hcl
mock_provider "aws" {}

variables {
  name            = "orders"
  dlq_max_receive = 5
}

run "creates_dlq_with_redrive" {
  command = plan
  assert {
    condition     = aws_sqs_queue.dlq.name == "orders-dlq"
    error_message = "DLQ must be named &lt;name&gt;-dlq"
  }
}

run "rejects_zero_retries" {
  command = plan
  variables { dlq_max_receive = 0 }
  expect_failures = [var.dlq_max_receive]     # the validation block must fire
}</pre>
<p>הבדיקה השנייה עוברת רק אם ה-validation של ה-module עצמו נכשל, וזה מה ש-<code>expect_failures</code> אומר. ככה נראית ההרצה:</p>
<pre>$ terraform test
tests/queue.tftest.hcl... in progress
  run "creates_dlq_with_redrive"... pass
  run "rejects_zero_retries"... pass
tests/queue.tftest.hcl... tearing down
tests/queue.tftest.hcl... pass

Success! 2 passed, 0 failed.</pre>
<p>ב-CI שמים קודם את הבדיקות הזולות, כדי שרוב הטעויות ייתפסו תוך שניות: <code>terraform fmt -check</code>, אחריו <code>terraform validate</code>, אחריו <code>tflint</code>, אחריו <code>terraform test</code>, ואז <code>terraform plan</code> שמתפרסם ב-PR, ובסוף בדיקות policy על ה-JSON של ה-plan. בדיקה עם <code>command = apply</code> יוצרת משאבים אמיתיים ב-account של sandbox. שומרים אותה לכמה modules שבהם ההתנהגות חשובה יותר מהצורה.</p>
<p>תפגוש גם את <strong>OpenTofu</strong>, ה-fork של Linux Foundation שנוצר אחרי ש-Terraform עבר לרישיון BSL ב-2023. בסוף 2026 הוא בגרסה 1.13.x וקורא את אותו HCL ואותו state. הוא מוסיף כמה דברים שאין ב-Terraform, בעיקר הצפנה של ה-state בצד הלקוח, <code>for_each</code> על בלוקי provider, ואת ה-flag <code>-exclude</code> ל-plan. בוחרים אחד לכל repo, נועלים גרסה, ואף פעם לא נותנים לשני בינארים לכתוב לאותו state. ההשוואה הרחבה נמצאת ב-<a href="#/lesson/iac-landscape">מפת כלי ה-IaC</a>.</p>
<blockquote>⚠️ טיפ ל-production: הפיצ'רים ממשיכים לזוז. למשל, Terraform 1.17 הוסיף variables בדרישות ה-providers והעביר ל-GA את בדיקות ה-policy עם <code>-policies</code>. קרא את ה-CHANGELOG לפני שאתה מעלה את <code>required_version</code>, ועשה את זה ב-PR קטן אחד שה-plan שלו חייב להיות ריק.</blockquote>
<p>בחזרה לשבוע הראשון שלך. ה-bucket הוא כמה שורות, ועכשיו אתה יודע מה יש סביבו: קובץ ה-lock נועל את ה-provider, ה-state ממפה את הכתובת לדבר האמיתי, ושינוי שם צריך בלוק <code>moved</code>. אם תזכור הרגל אחד, שיהיה זה: לקרוא כל <code>-/+</code> לפני שמקלידים yes. הצעד הבא הוא להריץ את כל זה כצוות, ב-<a href="#/lesson/terraform-production-workflow">Terraform ב-Production</a>, ואחריו <a href="#/lesson/staff-terraform-at-scale">Terraform בקנה מידה גדול</a>.</p>`
      }
    }
  ],
  diagram: "  .tf files ──┐\n              ├─► terraform plan ──► review ──► terraform apply ──► cloud API\n  state  ─────┤        ▲                                   │\n  (S3 + lock) │        └──── refresh: read real resources ◄─┘\n  real infra ─┘\n\n  Step ladder: resource → vars/data → remote state → for_each/modules → import/moved/removed → terraform test",
  handsOn: [
    { cmd: "terraform init && terraform plan -out=tfplan && terraform show -json tfplan | jq '.resource_changes[] | {address, actions: .change.actions}'", what: { en: "Save a plan and list every address with its action (create, update, delete, or delete+create for a replace). This JSON is what policy tools read.", he: "שומרים plan ומדפיסים כל כתובת עם הפעולה שלה (create, update, delete, או delete+create בהחלפה). את ה-JSON הזה קוראים כלי ה-policy." } },
    { cmd: "terraform state list && terraform state show aws_s3_bucket.logs", what: { en: "See what Terraform thinks it owns and the recorded attributes of one resource, without opening the state file.", he: "לראות מה Terraform חושב שבבעלותו ואת ה-attributes השמורים של משאב אחד, בלי לפתוח את קובץ ה-state." } },
    { cmd: "terraform plan -generate-config-out=generated.tf", what: { en: "With an import block in place, let Terraform write the resource block for an existing resource; clean it up, then apply.", he: "כשיש בלוק import, נותנים ל-Terraform לכתוב את בלוק ה-resource של משאב קיים; מנקים אותו ואז מריצים apply." } },
    { cmd: "terraform test -verbose", what: { en: "Run the module's .tftest.hcl files and print each run block's plan; with mock_provider no credentials are needed.", he: "מריצים את קבצי ה-tftest.hcl של ה-module ומדפיסים את ה-plan של כל בלוק run; עם mock_provider לא צריך credentials." } },
    { cmd: "terraform console", what: { en: "An interactive REPL against your config and state: try expressions like toset(var.queues) or local.name_prefix before you use them.", he: "REPL אינטראקטיבי מול הקונפיגורציה וה-state: נסה ביטויים כמו toset(var.queues) או local.name_prefix לפני שאתה משתמש בהם." } }
  ],
  mnemonic: {
    en: "\"Write, Vary, Store, Repeat, Rename, Test\": resource → variables → remote state → for_each/modules → moved/import → terraform test. And always read the -/+ lines.",
    he: "\"כותבים, מגוונים, שומרים, חוזרים, משנים שם, בודקים\": resource ← variables ← remote state ← for_each ו-modules ← moved ו-import ← terraform test. ותמיד קוראים כל שורת החלפה ב-plan."
  },
  pitfalls: [
    { en: "Using count over a list of names. Removing one item shifts every index after it and the plan replaces resources that did not change. Use for_each with stable keys, and a moved block to migrate.", he: "count על רשימת שמות. הסרת פריט אחד מזיזה את כל האינדקסים אחריו וה-plan מחליף משאבים שלא השתנו. משתמשים ב-for_each עם מפתחות יציבים, ובבלוק moved כדי לעבור." },
    { en: "Local state on a laptop. Two people apply at once, or the laptop dies, and the map from code to cloud is gone. Remote backend with locking from the first day.", he: "state מקומי על לפטופ. שניים מריצים apply באותו זמן, או שהלפטופ מת, והמפה מהקוד לענן נעלמת. backend מרוחק עם locking מהיום הראשון." },
    { en: "Believing sensitive = true protects secrets. It only masks terminal output; the value sits in plain text in state. Restrict and encrypt the state bucket, and keep secrets out of state where possible.", he: "להאמין ש-sensitive = true מגן על סודות. הוא רק מסתיר את הפלט בטרמינל; הערך יושב כטקסט רגיל ב-state. מגבילים גישה ומצפינים את ה-bucket של ה-state, ומוציאים סודות מה-state כשאפשר." },
    { en: "Renaming a resource in code without a moved block. Terraform sees one address disappear and a new one appear, so it destroys and recreates, including databases.", he: "לשנות שם של resource בקוד בלי בלוק moved. Terraform רואה כתובת אחת נעלמת וחדשה מופיעה, אז הוא מוחק ויוצר מחדש, כולל מסדי נתונים." }
  ],
  interview: [
    {
      q: { en: "When would you choose count over for_each?", he: "מתי תבחר ב-count ולא ב-for_each?" },
      a: { en: "Only for a 0-or-1 toggle (count = var.enabled ? 1 : 0) or for truly identical, interchangeable copies. For anything with an identity (queues, buckets, users) use for_each over a map or set, so instances are addressed by key and adding or removing one item touches only that item.", he: "רק למתג של 0 או 1 (count = var.enabled ? 1 : 0) או לעותקים זהים לגמרי שאפשר להחליף ביניהם. לכל דבר שיש לו זהות (queues, buckets, משתמשים) משתמשים ב-for_each על map או set, כך שכל instance מזוהה לפי מפתח, והוספה או הסרה של פריט נוגעת רק בו." }
    },
    {
      q: { en: "Someone created 40 S3 buckets by hand. How do you bring them under Terraform safely?", he: "מישהו יצר 40 buckets ב-S3 ידנית. איך מכניסים אותם ל-Terraform בבטחה?" },
      a: { en: "List them (terraform query with a list block, or the AWS CLI), write an import block with for_each over a map of name → id, run terraform plan -generate-config-out to get resource blocks, clean them up into a for_each resource, and iterate until the plan shows only imports and no changes. Merge that PR, then change settings in separate PRs.", he: "מוציאים רשימה (terraform query עם בלוק list, או AWS CLI), כותבים בלוק import עם for_each על map של שם ל-id, מריצים terraform plan -generate-config-out כדי לקבל בלוקי resource, מסדרים אותם ל-resource אחד עם for_each, וחוזרים על זה עד שה-plan מראה רק imports בלי שינויים. ממזגים את ה-PR הזה, ומשנים הגדרות ב-PRs נפרדים." }
    },
    {
      q: { en: "Workspaces or a directory per environment?", he: "Workspaces או תיקייה לכל סביבה?" },
      a: { en: "Directories (or separate root modules) for long-lived environments: each has its own backend key, credentials and explicit values, so a mistake cannot cross from dev to prod. CLI workspaces are fine for short-lived identical copies such as per-PR preview environments.", he: "תיקיות (או root modules נפרדים) לסביבות ארוכות חיים: לכל אחת key משלה ב-backend, credentials משלה וערכים מפורשים, כך שטעות לא יכולה לעבור מ-dev ל-prod. CLI workspaces מתאימים לעותקים זהים וקצרי חיים, כמו סביבת preview לכל PR." }
    }
  ],
  quiz: [
    {
      q: { en: "You change count-based queues [\"a\",\"b\",\"c\"] to [\"b\",\"c\"]. What does the plan show?", he: "שינית queues מבוססי count מ-[\"a\",\"b\",\"c\"] ל-[\"b\",\"c\"]. מה ה-plan יראה?" },
      options: [
        { en: "Only queue a is destroyed", he: "רק queue a נמחק" },
        { en: "q[0] and q[1] are replaced or renamed, q[2] is destroyed", he: "q[0] ו-q[1] מוחלפים או משנים שם, ו-q[2] נמחק" },
        { en: "No changes, Terraform matches by name", he: "אין שינויים, Terraform מתאים לפי שם" },
        { en: "An error: count cannot shrink", he: "שגיאה: count לא יכול לקטון" }
      ],
      answer: 1,
      explain: { en: "count addresses instances by index. b moves from [1] to [0] and c from [2] to [1], so those get changed, and [2] disappears. for_each would destroy only q[\"a\"].", he: "count מזהה instances לפי אינדקס. b זז מ-[1] ל-[0] ו-c מ-[2] ל-[1], אז הם משתנים, ו-[2] נעלם. עם for_each רק q[\"a\"] היה נמחק." }
    },
    {
      q: { en: "Which block renames aws_s3_bucket.logs to module.logging.aws_s3_bucket.this without recreating it?", he: "איזה בלוק משנה את השם של aws_s3_bucket.logs ל-module.logging.aws_s3_bucket.this בלי ליצור אותו מחדש?" },
      options: [
        { en: "import", he: "import" },
        { en: "removed", he: "removed" },
        { en: "moved", he: "moved" },
        { en: "lifecycle { prevent_destroy = true }", he: "lifecycle { prevent_destroy = true }" }
      ],
      answer: 2,
      explain: { en: "moved maps the old address to the new one in state. import adopts something not yet in state; removed forgets an address; prevent_destroy would only make the plan fail.", he: "moved ממפה ב-state את הכתובת הישנה לחדשה. import מאמץ משהו שעוד לא ב-state; removed שוכח כתובת; prevent_destroy רק היה גורם ל-plan להיכשל." }
    },
    {
      q: { en: "A variable is marked sensitive = true. Where can its value still be read?", he: "variable מסומן sensitive = true. איפה עדיין אפשר לקרוא את הערך שלו?" },
      options: [
        { en: "Nowhere, Terraform encrypts it", he: "בשום מקום, Terraform מצפין אותו" },
        { en: "In the plan output", he: "בפלט של ה-plan" },
        { en: "In the state file, in plain text", he: "בקובץ ה-state, כטקסט רגיל" },
        { en: "Only in the provider's logs", he: "רק בלוגים של ה-provider" }
      ],
      answer: 2,
      explain: { en: "sensitive only redacts CLI output. State stores attribute values as they are, which is why the state bucket must be encrypted and access-controlled, and why ephemeral values and write-only attributes exist.", he: "sensitive רק מסתיר את הפלט של ה-CLI. ה-state שומר את ערכי ה-attributes כמו שהם, ולכן צריך להצפין ולהגביל גישה ל-bucket של ה-state, ובגלל זה קיימים ערכי ephemeral ו-write-only attributes." }
    },
    {
      q: { en: "What lets terraform test run a module's tests in CI without any cloud credentials?", he: "מה מאפשר ל-terraform test להריץ את הבדיקות של module ב-CI בלי credentials לענן?" },
      options: [
        { en: "command = apply", he: "command = apply" },
        { en: "mock_provider", he: "mock_provider" },
        { en: "terraform validate", he: "terraform validate" },
        { en: "-refresh=false", he: "-refresh=false" }
      ],
      answer: 1,
      explain: { en: "mock_provider (Terraform 1.7+) replaces the real provider with generated fake values, so run blocks with command = plan evaluate your logic and assertions in seconds.", he: "mock_provider (מגרסה 1.7) מחליף את ה-provider האמיתי בערכים מזויפים שנוצרים אוטומטית, כך שבלוקי run עם command = plan בודקים את הלוגיקה וה-assertions שלך תוך שניות." }
    }
  ],
  related: ["cloud-iac", "iac-landscape", "terraform-production-workflow", "staff-terraform-at-scale", "iac-side-by-side", "bicep-deep"]
});

/* ------------------------------------------------------------------ 2 */
INFRA.lessons.push({
  id: "bicep-deep",
  track: "azure",
  order: 20,
  icon: "💪",
  level: 2,
  minutes: 24,
  title: { en: "Bicep in Depth: Params, Modules, Scopes, What-if and Deployment Stacks", he: "Bicep לעומק: פרמטרים, modules, scopes, what-if ו-deployment stacks" },
  tldr: {
    en: "Bicep is a typed language that compiles to ARM JSON; Azure Resource Manager is the state. Master six things and you can run Azure infra with it: resource syntax and decorators, .bicepparam files, modules (local, registry, Azure Verified Modules) and existing resources, loops and conditions, the four scopes, and the safety net of what-if + deployment stacks + the linter.",
    he: "Bicep היא שפה עם טיפוסים שמתקמפלת ל-ARM JSON, ו-Azure Resource Manager הוא ה-state. שולטים בשישה דברים ואפשר להריץ איתה תשתית Azure: התחביר של resource ו-decorators, קבצי bicepparam, modules (מקומיים, מ-registry, Azure Verified Modules) ו-existing, לולאות ותנאים, ארבעת ה-scopes, ורשת הביטחון של what-if, deployment stacks וה-linter."
  },
  intro: {
    en: `<p>You know Terraform, and you just joined a team that runs only on Azure and writes its infrastructure in Bicep. On the first day you look for the state file, and there isn't one. On the second day you delete a storage account from the code, deploy, and the deployment succeeds. A week later the storage account is still there, still on the bill.</p>
<p>Both surprises have the same explanation, and once you know it the rest of Bicep is easy to place. We'll write a first file, give it parameters for each environment, split it into modules, deploy it at the right level, and then add the safety net that would have removed that storage account.</p>
<p>By the end you'll be able to read and write real Bicep, preview a change before it happens, and say when Bicep is a better choice than Terraform and when it isn't.</p>`,
    he: `<p>אתה מכיר Terraform, והרגע הצטרפת לצוות שעובד רק על Azure וכותב את התשתית שלו ב-Bicep. ביום הראשון אתה מחפש את קובץ ה-state, ואין כזה. ביום השני אתה מוחק storage account מהקוד, עושה deploy, וה-deployment מצליח. שבוע אחר כך ה-storage account עדיין שם, ועדיין בחשבון.</p>
<p>לשתי ההפתעות יש אותו הסבר, וכשמכירים אותו קל למקם את כל שאר Bicep. נכתוב קובץ ראשון, ניתן לו פרמטרים לכל סביבה, נחלק אותו ל-modules, נריץ אותו ברמה הנכונה, ואז נוסיף את רשת הביטחון שהייתה מוחקת את ה-storage account ההוא.</p>
<p>בסוף תדע לקרוא ולכתוב Bicep אמיתי, לראות שינוי לפני שהוא קורה, ולהגיד מתי Bicep עדיף על Terraform ומתי לא.</p>`
  },
  analogy: {
    en: "Terraform keeps its own notebook of what it built. Bicep is more like sending an order form to a very organized warehouse (ARM) that already knows everything in stock: you describe the shelf you want, ARM compares it with what is there and fills the gap. What-if is asking the clerk \"what would you change?\" before you sign, and a deployment stack is the receipt that lets the clerk later remove what you no longer ordered.",
    he: "Terraform מחזיק מחברת משלו של כל מה שהוא בנה. Bicep דומה יותר לשליחת טופס הזמנה למחסן מאוד מסודר (ARM) שכבר יודע מה יש במלאי: אתה מתאר את המדף שאתה רוצה, ARM משווה למה שיש וממלא את הפער. what-if זה לשאול את הפקיד \"מה היית משנה?\" לפני שחותמים, ו-deployment stack הוא הקבלה שמאפשרת לו אחר כך לפנות את מה שכבר לא הזמנת."
  },
  sections: [
    {
      h: { en: "No state file: your first Bicep deployment", he: "בלי קובץ state: ה-deployment הראשון ב-Bicep" },
      body: {
        en: `<p>Bicep is a language that compiles. <code>bicep build</code> turns your file into an ARM JSON template, and Azure Resource Manager (ARM), the service that every Azure change goes through anyway, deploys it. ARM already knows what exists, so it plays the role that the state file plays in Terraform. That's the first surprise explained.</p>
<p>Here's a storage account. Look at three things: the short name <code>sa</code>, the date after the <code>@</code>, and the way the globally unique name is built:</p>
<pre>// main.bicep
@description('Environment name')
@allowed(['dev', 'prod'])
param env string

param location string = resourceGroup().location

var prefix = 'acme\${env}'

resource sa 'Microsoft.Storage/storageAccounts@2024-01-01' = {
  name: '\${prefix}st\${uniqueString(resourceGroup().id)}'   // 3-24 lowercase chars
  location: location
  sku: { name: env == 'prod' ? 'Standard_ZRS' : 'Standard_LRS' }
  kind: 'StorageV2'
  properties: {
    minimumTlsVersion: 'TLS1_2'
    allowBlobPublicAccess: false
  }
}

output storageId string = sa.id</pre>
<ul>
<li><code>sa</code> is the <strong>symbolic name</strong>, used only inside the code. When another resource refers to <code>sa.id</code> or <code>sa.properties.primaryEndpoints.blob</code>, Bicep understands the dependency by itself, so you don't need <code>dependsOn</code>.</li>
<li><code>@2024-01-01</code> is the version of the ARM API. It decides which properties exist. Pin it, and raise it on purpose.</li>
<li><code>uniqueString(resourceGroup().id)</code> returns a stable hash of 13 characters. It's the usual trick for names that must be unique in all of Azure.</li>
</ul>
<p>One command compiles and deploys:</p>
<pre>az deployment group create -g rg-app-dev -f main.bicep -p env=dev</pre>
<p>Now the second surprise. The default deployment mode is <strong>Incremental</strong>: resources in the file are created or updated, and resources that are <em>not</em> in the file are left alone. ARM doesn't know that a resource used to be in your file, so removing it from the code changes nothing.</p>
<blockquote>⚠️ Production tip: a resource that you delete only from the file keeps running and costing money. The modern fix is a deployment stack, which we'll reach later in this lesson. The old one, Complete mode, deletes everything in the resource group that isn't in the template, and that makes it dangerous.</blockquote>
<p>(To see the same stack in Bicep and in Terraform, open <a href="#/lesson/iac-side-by-side">Same Infra, Four Tools</a>.) Our file still takes its values from the command line. What does it look like with ten parameters and three environments?</p>`,
        he: `<p>Bicep היא שפה שעוברת קומפילציה. <code>bicep build</code> הופך את הקובץ שלך ל-template של ARM JSON, ו-Azure Resource Manager (ARM), השירות שממילא כל שינוי ב-Azure עובר דרכו, מבצע את ה-deploy. ה-ARM כבר יודע מה קיים, ולכן הוא ממלא את התפקיד שיש לקובץ ה-state ב-Terraform. זה ההסבר להפתעה הראשונה.</p>
<p>הנה storage account. הסתכל על שלושה דברים: השם הקצר <code>sa</code>, התאריך שאחרי ה-<code>@</code>, והדרך שבה נבנה השם הייחודי:</p>
<pre>// main.bicep
@description('Environment name')
@allowed(['dev', 'prod'])
param env string

param location string = resourceGroup().location

var prefix = 'acme\${env}'

resource sa 'Microsoft.Storage/storageAccounts@2024-01-01' = {
  name: '\${prefix}st\${uniqueString(resourceGroup().id)}'   // 3-24 lowercase chars
  location: location
  sku: { name: env == 'prod' ? 'Standard_ZRS' : 'Standard_LRS' }
  kind: 'StorageV2'
  properties: {
    minimumTlsVersion: 'TLS1_2'
    allowBlobPublicAccess: false
  }
}

output storageId string = sa.id</pre>
<ul>
<li><code>sa</code> הוא ה-<strong>symbolic name</strong>, והוא קיים רק בתוך הקוד. כשמשאב אחר מפנה ל-<code>sa.id</code> או ל-<code>sa.properties.primaryEndpoints.blob</code>, המהדר של Bicep מבין לבד שיש תלות, ולא צריך <code>dependsOn</code>.</li>
<li><code>@2024-01-01</code> היא גרסת ה-API של ARM. היא קובעת אילו properties קיימים. נועלים אותה, ומעלים אותה בכוונה.</li>
<li><code>uniqueString(resourceGroup().id)</code> מחזיר hash יציב באורך 13 תווים. זה הטריק הרגיל לשמות שחייבים להיות ייחודיים בכל Azure.</li>
</ul>
<p>פקודה אחת עושה גם קומפילציה וגם deploy:</p>
<pre>az deployment group create -g rg-app-dev -f main.bicep -p env=dev</pre>
<p>ועכשיו ההפתעה השנייה. מצב ברירת המחדל של deployment הוא <strong>Incremental</strong>: משאבים שבקובץ נוצרים או מתעדכנים, ובמשאבים <em>שלא</em> בקובץ לא נוגעים. ה-ARM לא יודע שמשאב מסוים היה פעם בקובץ שלך, ולכן הסרה שלו מהקוד לא משנה כלום.</p>
<blockquote>⚠️ טיפ ל-production: משאב שמחקת רק מהקובץ ממשיך לרוץ ולעלות כסף. הפתרון המודרני הוא deployment stack, ונגיע אליו בהמשך השיעור. הפתרון הישן, מצב Complete, מוחק כל מה שיש ב-resource group ולא נמצא ב-template, ולכן הוא מסוכן.</blockquote>
<p>(כדי לראות את אותו stack ב-Bicep וב-Terraform, פתח את <a href="#/lesson/iac-side-by-side">אותה תשתית, ארבעה כלים</a>.) הקובץ שלנו עדיין מקבל ערכים משורת הפקודה. איך זה נראה עם עשרה פרמטרים ושלוש סביבות?</p>`
      }
    },
    {
      h: { en: "One template, one parameter file per environment", he: "template אחד, קובץ פרמטרים לכל סביבה" },
      body: {
        en: `<p>Keep one <code>main.bicep</code>, and next to it a small <code>.bicepparam</code> file for each environment. The older format, a JSON parameter file, is only checked when you deploy. A <code>.bicepparam</code> file is checked against the template's types, so a typo fails at build time and not in the middle of a deployment.</p>
<p>First the template's side. Notice that the subnets aren't a pile of strings, but a list of objects with a declared type:</p>
<pre>// main.bicep: typed inputs
@export()
type subnetSpec = {
  name: string
  @description('CIDR, e.g. 10.20.1.0/24')
  prefix: string
  withNsg: bool?
}

param subnets subnetSpec[]
@secure()
param sqlAdminPassword string
@minValue(1) @maxValue(10)
param appInstances int = 2
param buildId string = 'local'</pre>
<p>The lines that start with <code>@</code> are <strong>decorators</strong>: they add a description, a limit, or a rule about how the value is treated. Now the production file. The <code>using</code> line ties it to the template, and that's what makes the check possible:</p>
<pre>// prod.bicepparam
using './main.bicep'

param env = 'prod'
param subnets = [
  { name: 'app', prefix: '10.20.1.0/24', withNsg: true }
  { name: 'data', prefix: '10.20.2.0/24' }
]
param appInstances = 4
param sqlAdminPassword = az.getSecret('&lt;sub-id&gt;', 'rg-security', 'kv-acme-prod', 'sql-admin')
param buildId = readEnvironmentVariable('BUILD_BUILDID', 'local')</pre>
<pre>az deployment group create -g rg-app-prod -f main.bicep -p prod.bicepparam</pre>
<p>A few of these lines deserve an explanation:</p>
<ul>
<li><code>@secure()</code> keeps the value out of the deployment history and the logs. Never give a secure parameter a default value. The linter flags it if you do.</li>
<li><code>az.getSecret</code> reads the password from Key Vault at deployment time, so it's never in the file. The identity that deploys needs <code>Microsoft.KeyVault/vaults/deploy/action</code> on that vault.</li>
<li>When environments share values, put them in a base file and start the others with <code>extends 'base.bicepparam'</code> (generally available in 2026), not with copy-paste.</li>
<li>A type marked with <code>@export()</code> can be used in other files: <code>import { subnetSpec } from 'types.bicep'</code>.</li>
</ul>
<blockquote>💡 Real world: in most mature Bicep repos, typed objects replaced dozens of flat string parameters. A wrong key in <code>prod.bicepparam</code> is now a red squiggle in VS Code, and not an ARM error 12 minutes into a release.</blockquote>
<p>The values are in order. The template itself is about to grow, so how do we keep it from becoming one huge file?</p>`,
        he: `<p>מחזיקים <code>main.bicep</code> אחד, ולידו קובץ <code>.bicepparam</code> קטן לכל סביבה. הפורמט הישן, קובץ פרמטרים ב-JSON, נבדק רק כשעושים deploy. קובץ <code>.bicepparam</code> נבדק מול הטיפוסים של ה-template, ולכן שגיאת הקלדה נכשלת בזמן build ולא באמצע deployment.</p>
<p>קודם הצד של ה-template. שים לב שה-subnets הם לא ערימה של מחרוזות, אלא רשימה של אובייקטים עם טיפוס מוצהר:</p>
<pre>// main.bicep: typed inputs
@export()
type subnetSpec = {
  name: string
  @description('CIDR, e.g. 10.20.1.0/24')
  prefix: string
  withNsg: bool?
}

param subnets subnetSpec[]
@secure()
param sqlAdminPassword string
@minValue(1) @maxValue(10)
param appInstances int = 2
param buildId string = 'local'</pre>
<p>השורות שמתחילות ב-<code>@</code> הן <strong>decorators</strong>: הן מוסיפות תיאור, הגבלה, או כלל שקובע איך מטפלים בערך. עכשיו הקובץ של prod. השורה <code>using</code> קושרת אותו ל-template, והיא זו שמאפשרת את הבדיקה:</p>
<pre>// prod.bicepparam
using './main.bicep'

param env = 'prod'
param subnets = [
  { name: 'app', prefix: '10.20.1.0/24', withNsg: true }
  { name: 'data', prefix: '10.20.2.0/24' }
]
param appInstances = 4
param sqlAdminPassword = az.getSecret('&lt;sub-id&gt;', 'rg-security', 'kv-acme-prod', 'sql-admin')
param buildId = readEnvironmentVariable('BUILD_BUILDID', 'local')</pre>
<pre>az deployment group create -g rg-app-prod -f main.bicep -p prod.bicepparam</pre>
<p>כמה מהשורות האלה דורשות הסבר:</p>
<ul>
<li><code>@secure()</code> משאיר את הערך מחוץ ל-deployment history וללוגים. אף פעם לא נותנים ערך ברירת מחדל לפרמטר secure, וה-linter מסמן את זה אם ניסית.</li>
<li><code>az.getSecret</code> קורא את הסיסמה מ-Key Vault בזמן ה-deployment, ולכן היא אף פעם לא בקובץ. ה-identity שמריצה את ה-deployment צריכה את ההרשאה <code>Microsoft.KeyVault/vaults/deploy/action</code> על ה-vault.</li>
<li>כשלסביבות יש ערכים משותפים, שמים אותם בקובץ בסיס ומתחילים את האחרים עם <code>extends 'base.bicepparam'</code> (ב-GA מ-2026), ולא עם copy-paste.</li>
<li>טיפוס שמסומן ב-<code>@export()</code> זמין גם לקבצים אחרים: <code>import { subnetSpec } from 'types.bicep'</code>.</li>
</ul>
<blockquote>💡 מהשטח: ברוב ה-repos הבוגרים של Bicep, אובייקטים עם טיפוס החליפו עשרות פרמטרים שטוחים של string. מפתח שגוי בתוך <code>prod.bicepparam</code> הוא היום קו אדום ב-VS Code, ולא שגיאת ARM אחרי 12 דקות של release.</blockquote>
<p>הערכים מסודרים. ה-template עצמו עומד לגדול, אז איך לא נותנים לו להפוך לקובץ אחד ענק?</p>`
      }
    },
    {
      h: { en: "Splitting it up: modules, existing resources, loops and conditions", he: "לחלק את הקובץ: modules, משאבים קיימים, לולאות ותנאים" },
      body: {
        en: `<p>A <strong>module</strong> in Bicep is simply another <code>.bicep</code> file that you call with parameters. ARM runs it as a deployment nested inside yours. Together with three small language features it covers almost everything a real template needs, and the sample below shows them all. Read it one block at a time, by its comments:</p>
<pre>// Reference a Key Vault owned by the security team (read, don't manage)
resource kv 'Microsoft.KeyVault/vaults@2023-07-01' existing = {
  name: 'kv-acme-prod'
  scope: resourceGroup('rg-security')
}

// Local module
module net './modules/network.bicep' = {
  name: 'network-\${env}'                    // deployment name, visible in the portal
  params: { subnets: subnets, location: location }
}

// Azure Verified Module from the public registry (pin the exact version)
module logs 'br/public:avm/res/operational-insights/workspace:&lt;pinned-version&gt;' = {
  name: 'law-\${env}'
  params: { name: 'law-acme-\${env}', dataRetention: env == 'prod' ? 90 : 30 }
}

// Loop with a filter, max 2 in parallel
@batchSize(2)
resource nsgs 'Microsoft.Network/networkSecurityGroups@2024-05-01' = [for s in subnets: if (s.?withNsg ?? false) {
  name: 'nsg-\${s.name}-\${env}'
  location: location
}]

// Condition
resource lock 'Microsoft.Authorization/locks@2020-05-01' = if (env == 'prod') {
  name: 'no-delete'
  scope: sa
  properties: { level: 'CanNotDelete' }
}</pre>
<p>The first block, with <code>existing</code>, creates nothing. It points to a vault that another team owns, so that you can use its properties. The two <code>module</code> blocks look the same, though one is a local file and the other comes from a registry. The <code>for</code> loop creates an NSG only for subnets that asked for one, and the <code>if</code> puts a delete lock in prod only.</p>
<p>The registry module belongs to <strong>Azure Verified Modules (AVM)</strong>, Microsoft's official and tested library, which exists for both Bicep and Terraform. It has resource modules (<code>avm/res/...</code>), each a single resource with best-practice defaults, and pattern modules (<code>avm/ptn/...</code>) for whole designs such as a landing zone or a hub network. Your own modules can be published to a private Azure Container Registry and used as <code>br:acmeregistry.azurecr.io/bicep/modules/queue:1.4.0</code>.</p>
<blockquote>⚠️ Production tip: a module's <code>name</code> is the name of a deployment, and it must be unique within its scope in each run. Two loops that write <code>name: 'network'</code> into the same resource group overwrite each other's deployment record. Include the environment or the loop's index in the name.</blockquote>
<p>So far everything went into one resource group that already existed. Who creates the resource group?</p>`,
        he: `<p><strong>module</strong> ב-Bicep הוא פשוט עוד קובץ <code>.bicep</code> שקוראים לו עם פרמטרים. ה-ARM מריץ אותו כ-deployment שמקונן בתוך שלך. יחד עם שלוש יכולות קטנות של השפה זה מכסה כמעט כל מה ש-template אמיתי צריך, והדוגמה הבאה מראה את כולן. קרא אותה בלוק אחרי בלוק, לפי ההערות:</p>
<pre>// Reference a Key Vault owned by the security team (read, don't manage)
resource kv 'Microsoft.KeyVault/vaults@2023-07-01' existing = {
  name: 'kv-acme-prod'
  scope: resourceGroup('rg-security')
}

// Local module
module net './modules/network.bicep' = {
  name: 'network-\${env}'                    // deployment name, visible in the portal
  params: { subnets: subnets, location: location }
}

// Azure Verified Module from the public registry (pin the exact version)
module logs 'br/public:avm/res/operational-insights/workspace:&lt;pinned-version&gt;' = {
  name: 'law-\${env}'
  params: { name: 'law-acme-\${env}', dataRetention: env == 'prod' ? 90 : 30 }
}

// Loop with a filter, max 2 in parallel
@batchSize(2)
resource nsgs 'Microsoft.Network/networkSecurityGroups@2024-05-01' = [for s in subnets: if (s.?withNsg ?? false) {
  name: 'nsg-\${s.name}-\${env}'
  location: location
}]

// Condition
resource lock 'Microsoft.Authorization/locks@2020-05-01' = if (env == 'prod') {
  name: 'no-delete'
  scope: sa
  properties: { level: 'CanNotDelete' }
}</pre>
<p>הבלוק הראשון, עם <code>existing</code>, לא יוצר כלום. הוא מצביע על vault שצוות אחר מחזיק, כדי שתוכל להשתמש ב-properties שלו. שני בלוקי ה-<code>module</code> נראים אותו דבר, אף שאחד הוא קובץ מקומי והשני מגיע מ-registry. לולאת ה-<code>for</code> יוצרת NSG רק ל-subnets שביקשו אחד, וה-<code>if</code> שם נעילת מחיקה רק ב-prod.</p>
<p>ה-module מה-registry שייך ל-<strong>Azure Verified Modules (AVM)</strong>, הספרייה הרשמית והבדוקה של Microsoft, שקיימת גם ל-Bicep וגם ל-Terraform. יש בה resource modules (<code>avm/res/...</code>), כל אחד משאב בודד עם ברירות מחדל של best practice, ו-pattern modules (<code>avm/ptn/...</code>) לתכנונים שלמים, למשל landing zone או hub network. את ה-modules שלך אפשר לפרסם ל-Azure Container Registry פרטי ולהשתמש בהם בתור <code>br:acmeregistry.azurecr.io/bicep/modules/queue:1.4.0</code>.</p>
<blockquote>⚠️ טיפ ל-production: ה-<code>name</code> של module הוא שם של deployment, והוא חייב להיות ייחודי ב-scope שלו בכל הרצה. שתי לולאות שכותבות <code>name: 'network'</code> לאותו resource group דורסות אחת לשנייה את רשומת ה-deployment. הכנס לשם את הסביבה או את האינדקס של הלולאה.</blockquote>
<p>עד עכשיו הכול נכנס ל-resource group אחד שכבר היה קיים. מי יוצר את ה-resource group?</p>`
      }
    },
    {
      h: { en: "Four levels to deploy to: resource group, subscription, management group, tenant", he: "ארבע רמות של deployment: resource group, subscription, management group ו-tenant" },
      body: {
        en: `<p>A resource group can't contain itself, so the file that creates it has to be deployed one level higher. Every Bicep file has one <code>targetScope</code>, which is <code>resourceGroup</code> unless you say otherwise. A module inside the file can go to a different scope with <code>scope:</code>.</p>
<p>Put the two together and one subscription-level file can create a resource group and also fill it. Look at the first line and at the <code>scope</code> of the module:</p>
<pre>// main.bicep
targetScope = 'subscription'

param env string

resource rg 'Microsoft.Resources/resourceGroups@2024-03-01' = {
  name: 'rg-app-\${env}'
  location: 'westeurope'
}

module app './app.bicep' = {
  name: 'app-\${env}'
  scope: rg                          // deploy the module into the new RG
  params: { env: env }
}

// Subscription-level things live here too: policy assignments, role assignments, budgets</pre>
<p>Each level has its own CLI command and its typical content:</p>
<table>
<tr><th>targetScope</th><th>Typical content</th><th>Command</th></tr>
<tr><td><code>resourceGroup</code></td><td>App resources</td><td><code>az deployment group create -g &lt;rg&gt;</code></td></tr>
<tr><td><code>subscription</code></td><td>RGs, policy/role assignments, budgets</td><td><code>az deployment sub create -l &lt;region&gt;</code></td></tr>
<tr><td><code>managementGroup</code></td><td>Policy definitions, landing-zone guardrails</td><td><code>az deployment mg create -m &lt;mg&gt; -l &lt;region&gt;</code></td></tr>
<tr><td><code>tenant</code></td><td>Management groups themselves, rare</td><td><code>az deployment tenant create -l &lt;region&gt;</code></td></tr>
</table>
<p>The last three need <code>-l</code>, although the resources have locations of their own. The reason is that the record of the deployment is itself stored in some region.</p>
<blockquote>💡 Real world: a platform team usually runs the management group and subscription layers (see <a href="#/lesson/cloud-landing-zones">Landing Zones</a>), and application teams own the resource-group files. The split matches RBAC: application pipelines get Contributor only on their own resource groups.</blockquote>
<p>With files that can reach a whole subscription, a mistake can reach it too. What do we check before pressing enter?</p>`,
        he: `<p>resource group לא יכול להכיל את עצמו, ולכן הקובץ שיוצר אותו צריך לרוץ רמה אחת מעליו. לכל קובץ Bicep יש <code>targetScope</code> אחד, והוא <code>resourceGroup</code> אם לא כתבת אחרת. module בתוך הקובץ יכול ללכת ל-scope אחר עם <code>scope:</code>.</p>
<p>מחברים את השניים, וקובץ אחד ברמת subscription יכול גם ליצור resource group וגם למלא אותו. הסתכל על השורה הראשונה ועל ה-<code>scope</code> של ה-module:</p>
<pre>// main.bicep
targetScope = 'subscription'

param env string

resource rg 'Microsoft.Resources/resourceGroups@2024-03-01' = {
  name: 'rg-app-\${env}'
  location: 'westeurope'
}

module app './app.bicep' = {
  name: 'app-\${env}'
  scope: rg                          // deploy the module into the new RG
  params: { env: env }
}

// Subscription-level things live here too: policy assignments, role assignments, budgets</pre>
<p>לכל רמה יש פקודת CLI משלה ותוכן אופייני:</p>
<table>
<tr><th>targetScope</th><th>תוכן טיפוסי</th><th>פקודה</th></tr>
<tr><td><code>resourceGroup</code></td><td>משאבי האפליקציה</td><td><code>az deployment group create -g &lt;rg&gt;</code></td></tr>
<tr><td><code>subscription</code></td><td>RGs, הקצאות policy ותפקידים, budgets</td><td><code>az deployment sub create -l &lt;region&gt;</code></td></tr>
<tr><td><code>managementGroup</code></td><td>הגדרות policy, מעקות של landing zone</td><td><code>az deployment mg create -m &lt;mg&gt; -l &lt;region&gt;</code></td></tr>
<tr><td><code>tenant</code></td><td>ה-management groups עצמם, נדיר</td><td><code>az deployment tenant create -l &lt;region&gt;</code></td></tr>
</table>
<p>שלוש האחרונות צריכות <code>-l</code>, אף שלמשאבים עצמם יש location. הסיבה היא שגם רשומת ה-deployment נשמרת באזור מסוים.</p>
<blockquote>💡 מהשטח: בדרך כלל צוות platform מנהל את שכבות ה-management group וה-subscription (ראה <a href="#/lesson/cloud-landing-zones">Landing Zones</a>), וצוותי האפליקציה מחזיקים את הקבצים ברמת resource group. החלוקה תואמת ל-RBAC: ה-pipelines של האפליקציה מקבלים Contributor רק על ה-resource groups שלהם.</blockquote>
<p>כשקובץ יכול להגיע ל-subscription שלם, גם טעות יכולה להגיע אליו. מה בודקים לפני שלוחצים enter?</p>`
      }
    },
    {
      h: { en: "The safety net: linter, what-if and deployment stacks", he: "רשת הביטחון: linter, what-if ו-deployment stacks" },
      body: {
        en: `<p>Three layers catch three kinds of mistakes. The <strong>linter</strong> catches bad code, <strong>what-if</strong> shows what ARM is about to change, and a <strong>deployment stack</strong> takes care of deletions and of changes made by hand.</p>
<p>The linter is configured in a file next to the code. Here the three rules that protect secrets and URLs are raised to errors, so they fail the build:</p>
<pre>// bicepconfig.json
{
  "analyzers": {
    "core": {
      "rules": {
        "secure-parameter-default": { "level": "error" },
        "outputs-should-not-contain-secrets": { "level": "error" },
        "no-hardcoded-env-urls": { "level": "error" },
        "use-recent-api-versions": { "level": "warning" }
      }
    }
  }
}</pre>
<p>The second layer is the closest thing to <code>terraform plan</code>. In the output, find the one property that changes and the one resource that is new:</p>
<pre>$ az bicep lint --file main.bicep
$ az deployment group what-if -g rg-app-prod -f main.bicep -p prod.bicepparam

Resource and property changes are indicated with these symbols:
  - Delete
  + Create
  ~ Modify
  = Nochange

Scope: /subscriptions/.../resourceGroups/rg-app-prod

  ~ Microsoft.Storage/storageAccounts/acmeprodst7k2xq [2024-01-01]
    ~ properties.minimumTlsVersion: "TLS1_0" =&gt; "TLS1_2"
  + Microsoft.Network/networkSecurityGroups/nsg-app-prod [2024-05-01]

Resource changes: 1 to create, 1 to modify.</pre>
<p>What-if can be noisy, because it also reports properties that the API fills in by itself. Read it as a good preview, not as a contract. And notice what it can't show: a resource you removed from the file isn't listed as a deletion, because in Incremental mode nothing will delete it.</p>
<p>That's what the third layer solves. A <strong>deployment stack</strong> is an Azure object that remembers which resources it manages. You deploy the same file through it:</p>
<pre>az stack group create \\
  --name app-prod --resource-group rg-app-prod \\
  --template-file main.bicep --parameters prod.bicepparam \\
  --action-on-unmanage deleteResources \\
  --deny-settings-mode denyWriteAndDelete \\
  --deny-settings-excluded-principals &lt;pipeline-identity-object-id&gt;</pre>
<ul>
<li><code>--action-on-unmanage</code> says what happens to a resource that you removed from the file: <code>detachAll</code> leaves it running, <code>deleteResources</code> deletes it, and <code>deleteAll</code> deletes resource groups too.</li>
<li><code>--deny-settings-mode</code> can be <code>none</code>, <code>denyDelete</code> or <code>denyWriteAndDelete</code>. The last two put a deny assignment on the managed resources, so that a click in the portal can't change prod. Exclude the pipeline's identity (up to five principals are allowed, so use a group for more).</li>
</ul>
<p>Stacks support what-if too, and there it does show what will be detached or deleted. For reviews, <code>bicep snapshot</code> (since v0.41) saves the full list of resources that a parameter file produces, so the diff in a PR shows what a template change really does.</p>
<blockquote>⚠️ Production tip: deny settings protect only the control plane. Somebody with data-plane permissions can still delete blobs or secrets. Combine stacks with resource locks on data stores, and with backups.</blockquote>
<p>With this net, Bicep covers what we were missing from Terraform. So which of the two should a team choose?</p>`,
        he: `<p>שלוש שכבות תופסות שלושה סוגי טעויות. ה-<strong>linter</strong> תופס קוד רע, <strong>what-if</strong> מראה מה ה-ARM עומד לשנות, ו-<strong>deployment stack</strong> מטפל במחיקות ובשינויים שנעשו ביד.</p>
<p>את ה-linter מגדירים בקובץ ליד הקוד. כאן שלושת הכללים ששומרים על סודות ועל URLs הועלו לרמת error, ולכן הם מכשילים את ה-build:</p>
<pre>// bicepconfig.json
{
  "analyzers": {
    "core": {
      "rules": {
        "secure-parameter-default": { "level": "error" },
        "outputs-should-not-contain-secrets": { "level": "error" },
        "no-hardcoded-env-urls": { "level": "error" },
        "use-recent-api-versions": { "level": "warning" }
      }
    }
  }
}</pre>
<p>השכבה השנייה היא הדבר הכי קרוב ל-<code>terraform plan</code>. מצא בפלט את ה-property היחיד שמשתנה ואת המשאב היחיד שחדש:</p>
<pre>$ az bicep lint --file main.bicep
$ az deployment group what-if -g rg-app-prod -f main.bicep -p prod.bicepparam

Resource and property changes are indicated with these symbols:
  - Delete
  + Create
  ~ Modify
  = Nochange

Scope: /subscriptions/.../resourceGroups/rg-app-prod

  ~ Microsoft.Storage/storageAccounts/acmeprodst7k2xq [2024-01-01]
    ~ properties.minimumTlsVersion: "TLS1_0" =&gt; "TLS1_2"
  + Microsoft.Network/networkSecurityGroups/nsg-app-prod [2024-05-01]

Resource changes: 1 to create, 1 to modify.</pre>
<p>ב-what-if יכול להיות רעש, כי הוא מדווח גם על properties שה-API ממלא לבד. קרא אותו כתצוגה מקדימה טובה, לא כחוזה. ושים לב למה שהוא לא מראה: משאב שהסרת מהקובץ לא מופיע כמחיקה, כי במצב Incremental שום דבר לא ימחק אותו.</p>
<p>את זה פותרת השכבה השלישית. <strong>deployment stack</strong> הוא אובייקט ב-Azure שזוכר אילו משאבים הוא מנהל. מריצים דרכו את אותו קובץ:</p>
<pre>az stack group create \\
  --name app-prod --resource-group rg-app-prod \\
  --template-file main.bicep --parameters prod.bicepparam \\
  --action-on-unmanage deleteResources \\
  --deny-settings-mode denyWriteAndDelete \\
  --deny-settings-excluded-principals &lt;pipeline-identity-object-id&gt;</pre>
<ul>
<li><code>--action-on-unmanage</code> קובע מה קורה למשאב שהסרת מהקובץ: <code>detachAll</code> משאיר אותו רץ, <code>deleteResources</code> מוחק אותו, ואילו <code>deleteAll</code> מוחק גם resource groups.</li>
<li><code>--deny-settings-mode</code> יכול להיות <code>none</code>, <code>denyDelete</code> או <code>denyWriteAndDelete</code>. שני האחרונים שמים deny assignment על המשאבים המנוהלים, כך שקליק ב-portal לא יכול לשנות את prod. מחריגים את ה-identity של ה-pipeline (מותר עד חמישה principals, אז ליותר מזה משתמשים בקבוצה).</li>
</ul>
<p>גם stacks תומכים ב-what-if, ושם הוא כן מראה מה יתנתק או יימחק. ל-review יש את <code>bicep snapshot</code> (מגרסה v0.41), ששומר את הרשימה המלאה של המשאבים שקובץ פרמטרים מייצר, כך שה-diff ב-PR מראה מה שינוי ב-template באמת עושה.</p>
<blockquote>⚠️ טיפ ל-production: deny settings מגינים רק על ה-control plane. מי שיש לו הרשאות data plane עדיין יכול למחוק blobs או secrets. שלב stacks עם resource locks על מאגרי מידע, ועם גיבויים.</blockquote>
<p>עם הרשת הזאת, Bicep מכסה את מה שהיה חסר לנו מ-Terraform. אז במי מהשניים צוות צריך לבחור?</p>`
      }
    },
    {
      h: { en: "Bicep, ARM JSON or Terraform: which one on Azure?", he: "Bicep, ARM JSON או Terraform: מה בוחרים על Azure?" },
      body: {
        en: `<p>If everything you run is on Azure, Bicep is the native option, with no state to store. Terraform wins when you also manage other clouds or SaaS products (Datadog, GitHub, Cloudflare), or want one workflow everywhere. ARM JSON is what Bicep compiles to, and in 2026 nobody should write it by hand. In the table, look at the rows where the two real candidates differ most, state and removal:</p>
<table>
<tr><th></th><th>Bicep</th><th>ARM JSON</th><th>Terraform (azurerm / azapi)</th></tr>
<tr><td>State</td><td>None, ARM is the truth</td><td>None</td><td>State file you store and lock</td></tr>
<tr><td>New Azure features</td><td>Day 0 (types generated from ARM API specs)</td><td>Day 0</td><td>azurerm lags; azapi is day 0 with raw API bodies</td></tr>
<tr><td>Preview</td><td>what-if</td><td>what-if</td><td>plan (more precise, saved plan file)</td></tr>
<tr><td>Removing resources</td><td>Deployment stacks</td><td>Complete mode only</td><td>Built in: removed from code → destroyed</td></tr>
<tr><td>Drift protection</td><td>Stack deny settings</td><td>None</td><td>Detection via plan, not prevention</td></tr>
<tr><td>Beyond Azure</td><td>Extensions (e.g. Microsoft Graph for Entra objects), limited</td><td>No</td><td>Thousands of providers</td></tr>
<tr><td>Readability</td><td>High</td><td>Low (verbose JSON)</td><td>High</td></tr>
</table>
<p>Terraform's state is what gives it exact deletes and a precise plan, and it's also the thing you have to store, lock and protect. Bicep gives that up and gets new Azure features on day 0.</p>
<p>If you have old templates, <code>az bicep decompile --file template.json</code> turns ARM JSON into Bicep. It's a best effort, so expect to clean up the result. And because AVM ships matching modules for both languages, a team can agree on the same reviewed defaults whichever tool it picks.</p>
<blockquote>💡 Real world: a common split in Israeli companies on Azure is Bicep for the landing zone (management groups, policies, hub network), owned by the platform team, and Terraform for application teams that also connect Datadog, PagerDuty and GitHub. Both follow the same standard for names and tags.</blockquote>
<p>Back to the storage account that refused to disappear. There was no state file because ARM is the state, and there was no deletion because Incremental mode never deletes. Deploy through a stack with <code>deleteResources</code> and it goes away. That's the thing to remember about Bicep: ARM knows what exists, but only a stack knows what's yours. To see how this fits into a whole organization continue to <a href="#/lesson/cloud-landing-zones">Landing Zones</a>, and for the same ideas in the other tool there is <a href="#/lesson/terraform-step-by-step">Terraform Step by Step</a>.</p>`,
        he: `<p>אם כל מה שאתה מריץ נמצא על Azure, Bicep היא האפשרות ה-native, בלי state לשמור. Terraform מנצח כשמנהלים גם עננים אחרים או מוצרי SaaS (Datadog, GitHub, Cloudflare), או כשרוצים workflow אחד בכל מקום. ARM JSON הוא מה ש-Bicep מייצרת, וב-2026 אף אחד לא צריך לכתוב אותו ביד. בטבלה, הסתכל על השורות שבהן שני המועמדים האמיתיים הכי שונים, ה-state וההסרה:</p>
<table>
<tr><th></th><th>Bicep</th><th>ARM JSON</th><th>Terraform (azurerm / azapi)</th></tr>
<tr><td>State</td><td>אין, ה-ARM הוא האמת</td><td>אין</td><td>קובץ state שאתה שומר ונועל</td></tr>
<tr><td>פיצ'רים חדשים של Azure</td><td>מהיום הראשון (הטיפוסים נוצרים מ-API specs של ARM)</td><td>מהיום הראשון</td><td>azurerm מפגר; azapi זמין מהיום הראשון עם גוף API גולמי</td></tr>
<tr><td>תצוגה מקדימה</td><td>what-if</td><td>what-if</td><td>plan (מדויק יותר, קובץ plan שמור)</td></tr>
<tr><td>הסרת משאבים</td><td>Deployment stacks</td><td>רק מצב Complete</td><td>מובנה: הוסר מהקוד ← נמחק</td></tr>
<tr><td>הגנה מ-drift</td><td>deny settings של stack</td><td>אין</td><td>זיהוי דרך plan, לא מניעה</td></tr>
<tr><td>מעבר ל-Azure</td><td>Extensions (למשל Microsoft Graph לאובייקטים של Entra), מוגבל</td><td>לא</td><td>אלפי providers</td></tr>
<tr><td>קריאוּת</td><td>גבוהה</td><td>נמוכה (JSON ארוך)</td><td>גבוהה</td></tr>
</table>
<p>ה-state הוא מה שנותן ל-Terraform מחיקות מדויקות ו-plan מדויק, והוא גם הדבר שצריך לשמור, לנעול ולהגן עליו. Bicep מוותרת על זה, ומקבלת פיצ'רים חדשים של Azure מהיום הראשון.</p>
<p>אם יש לך templates ישנים, <code>az bicep decompile --file template.json</code> הופך ARM JSON ל-Bicep. זה ניסיון טוב ולא תרגום מושלם, אז תתכונן לנקות את התוצאה. ומכיוון ש-AVM מספק modules מקבילים לשתי השפות, צוות יכול להסכים על אותן ברירות מחדל שעברו review, לא משנה באיזה כלי הוא בחר.</p>
<blockquote>💡 מהשטח: חלוקה נפוצה בחברות ישראליות על Azure היא Bicep ל-landing zone (management groups, policies, hub network) בבעלות צוות ה-platform, ו-Terraform לצוותי אפליקציה שמחברים גם Datadog, PagerDuty ו-GitHub. שניהם עובדים לפי אותו תקן של שמות ו-tags.</blockquote>
<p>נחזור ל-storage account שסירב להיעלם. לא היה קובץ state כי ה-ARM הוא ה-state, ולא הייתה מחיקה כי מצב Incremental אף פעם לא מוחק. עושים deploy דרך stack עם <code>deleteResources</code>, והוא נעלם. זה הדבר לזכור על Bicep: ה-ARM יודע מה קיים, אבל רק stack יודע מה שלך. כדי לראות איך זה משתלב בארגון שלם המשך ל-<a href="#/lesson/cloud-landing-zones">Landing Zones</a>, ולאותם רעיונות בכלי השני יש את <a href="#/lesson/terraform-step-by-step">Terraform צעד אחר צעד</a>.</p>`
      }
    }
  ],
  diagram: "main.bicep + prod.bicepparam\n      │  bicep build (lint)\n      ▼\nARM JSON template ──► what-if ──► az stack group create\n                                         │\n                                         ▼\n                         Azure Resource Manager (the 'state')\n                          ├─ creates/updates resources\n                          ├─ actionOnUnmanage: detach | delete\n                          └─ deny settings: block portal edits",
  handsOn: [
    { cmd: "az bicep build --file main.bicep --stdout | jq '.resources | length'", what: { en: "Compile to ARM JSON and count resources, to see exactly what ARM will receive.", he: "לקמפל ל-ARM JSON ולספור משאבים, כדי לראות בדיוק מה ARM יקבל." } },
    { cmd: "az deployment group what-if -g rg-app-dev -f main.bicep -p dev.bicepparam --result-format FullResourcePayloads", what: { en: "Preview creates, modifies and deletes before deploying; use ResourceIdOnly for a short list in CI.", he: "תצוגה מקדימה של יצירות, שינויים ומחיקות לפני ה-deploy; ב-CI אפשר ResourceIdOnly לרשימה קצרה." } },
    { cmd: "az stack group create --name app-dev -g rg-app-dev -f main.bicep -p dev.bicepparam --action-on-unmanage detachAll --deny-settings-mode none", what: { en: "Deploy as a stack so ARM tracks the managed set; later switch to deleteResources and denyDelete.", he: "deploy בתור stack כך ש-ARM עוקב אחרי קבוצת המשאבים המנוהלים; בהמשך עוברים ל-deleteResources ול-denyDelete." } },
    { cmd: "az bicep lint --file main.bicep && az bicep decompile --file legacy.json", what: { en: "Run the linter with your bicepconfig.json rules, and convert a legacy ARM JSON template into Bicep for cleanup.", he: "מריצים את ה-linter עם החוקים מה-bicepconfig.json, וממירים template ישן של ARM JSON ל-Bicep כדי לנקות אותו." } }
  ],
  mnemonic: {
    en: "\"Type it, Param it, Module it, Scope it, What-if it, Stack it.\" And remember: Incremental never deletes.",
    he: "\"טיפוס, פרמטר, module, scope, what-if, stack.\" ותזכור: Incremental אף פעם לא מוחק."
  },
  pitfalls: [
    { en: "Expecting a resource to disappear when you delete it from the file. Incremental mode leaves it running; use a deployment stack with actionOnUnmanage, or remove it explicitly.", he: "לצפות שמשאב ייעלם כשמוחקים אותו מהקובץ. מצב Incremental משאיר אותו רץ; משתמשים ב-deployment stack עם actionOnUnmanage, או מוחקים אותו במפורש." },
    { en: "Using Complete mode to clean up. It deletes everything in the resource group that is not in the template, including resources another team deployed there.", he: "להשתמש במצב Complete כדי לנקות. הוא מוחק כל מה שב-resource group ולא מופיע ב-template, כולל משאבים שצוות אחר שם שם." },
    { en: "Unpinned module or API versions. A registry module without a version tag or a silently bumped API version changes behavior in a release nobody reviewed.", he: "גרסאות לא נעולות של modules או של API. module מה-registry בלי תג גרסה, או גרסת API שעלתה בשקט, משנים התנהגות ב-release שאף אחד לא סקר." },
    { en: "Default values on @secure() params, or secrets in outputs. Both end up in deployment history; the linter rules secure-parameter-default and outputs-should-not-contain-secrets catch them.", he: "ערכי ברירת מחדל לפרמטרים עם @secure(), או סודות ב-outputs. שניהם נשמרים ב-deployment history; חוקי ה-linter בשם secure-parameter-default ו-outputs-should-not-contain-secrets תופסים אותם." }
  ],
  interview: [
    {
      q: { en: "Bicep has no state file. What does that buy you and what does it cost?", he: "ל-Bicep אין קובץ state. מה זה נותן ומה זה עולה?" },
      a: { en: "You gain no state to store, lock, migrate or corrupt, and day-0 support for new Azure APIs. You lose an exact record of what the code owns, so deletes and drift are not automatic: Incremental mode ignores removed resources. Deployment stacks fill that gap by tracking managed resources and enforcing deny settings.", he: "מרוויחים שאין state לשמור, לנעול, להעביר או להשחית, ותמיכה מהיום הראשון ב-APIs חדשים של Azure. מפסידים רשומה מדויקת של מה שבבעלות הקוד, אז מחיקות ו-drift לא אוטומטיים: מצב Incremental מתעלם ממשאבים שהוסרו. Deployment stacks סוגרים את הפער: הם עוקבים אחרי המשאבים המנוהלים ואוכפים deny settings." }
    },
    {
      q: { en: "How would you structure Bicep for 3 environments across 3 subscriptions?", he: "איך תבנה Bicep ל-3 סביבות ב-3 subscriptions?" },
      a: { en: "One subscription-scoped main.bicep that creates the resource groups and calls modules with scope: rg; one .bicepparam per environment extending a shared base; modules from AVM or a private ACR registry pinned by version; a pipeline per environment with its own federated identity that runs lint, what-if, then az stack sub create with deny settings in prod.", he: "קובץ main.bicep אחד ברמת subscription שיוצר את ה-resource groups וקורא ל-modules עם scope: rg; קובץ bicepparam לכל סביבה שעושה extends לבסיס משותף; modules מ-AVM או מ-registry פרטי ב-ACR עם גרסה נעולה; pipeline לכל סביבה עם federated identity משלו שמריץ lint, אחריו what-if ואז az stack sub create, עם deny settings ב-prod." }
    }
  ],
  quiz: [
    {
      q: { en: "You remove a storage account from main.bicep and run az deployment group create (default mode). What happens to the account?", he: "הסרת storage account מ-main.bicep והרצת az deployment group create (מצב ברירת מחדל). מה קורה ל-account?" },
      options: [
        { en: "It is deleted", he: "הוא נמחק" },
        { en: "It keeps running, untouched", he: "הוא ממשיך לרוץ, בלי שינוי" },
        { en: "The deployment fails", he: "ה-deployment נכשל" },
        { en: "It is moved to a recycle resource group", he: "הוא מועבר ל-resource group של מחזור" }
      ],
      answer: 1,
      explain: { en: "Incremental mode only creates and updates what is in the template. To delete removed resources use a deployment stack with actionOnUnmanage set to deleteResources (or delete explicitly).", he: "מצב Incremental רק יוצר ומעדכן את מה שב-template. כדי למחוק משאבים שהוסרו משתמשים ב-deployment stack עם actionOnUnmanage שמוגדר ל-deleteResources (או מוחקים במפורש)." }
    },
    {
      q: { en: "What is the main advantage of a .bicepparam file over a JSON parameters file?", he: "מה היתרון העיקרי של קובץ bicepparam על פני קובץ פרמטרים ב-JSON?" },
      options: [
        { en: "It deploys faster", he: "הוא עושה deploy מהר יותר" },
        { en: "It is checked against the template's parameter types at build time and can use expressions like getSecret and readEnvironmentVariable", he: "הוא נבדק מול הטיפוסים של הפרמטרים ב-template בזמן build, ויכול להשתמש בביטויים כמו getSecret ו-readEnvironmentVariable" },
        { en: "It encrypts secrets in the file", he: "הוא מצפין סודות בתוך הקובץ" },
        { en: "It replaces the need for what-if", he: "הוא מייתר את הצורך ב-what-if" }
      ],
      answer: 1,
      explain: { en: "The using line ties the file to a template, so wrong names or types fail early, and the file supports Bicep expressions. Secrets still come from Key Vault, not from the file.", he: "שורת ה-using קושרת את הקובץ ל-template, אז שמות או טיפוסים שגויים נכשלים מוקדם, והקובץ תומך בביטויי Bicep. סודות עדיין מגיעים מ-Key Vault ולא מהקובץ." }
    },
    {
      q: { en: "A deployment stack has --deny-settings-mode denyWriteAndDelete. An engineer with Owner tries to change the SKU in the portal. Result?", he: "ל-deployment stack יש --deny-settings-mode denyWriteAndDelete. מהנדס עם Owner מנסה לשנות SKU ב-portal. מה התוצאה?" },
      options: [
        { en: "Allowed, Owner bypasses everything", he: "מותר, Owner עוקף הכול" },
        { en: "Denied, unless he is one of the excluded principals", he: "נחסם, אלא אם הוא אחד ה-principals המוחרגים" },
        { en: "Allowed, then reverted on the next deployment only", he: "מותר, ויחזור אחורה רק ב-deployment הבא" },
        { en: "Denied only for data-plane operations", he: "נחסם רק לפעולות data plane" }
      ],
      answer: 1,
      explain: { en: "Deny assignments override role assignments, including Owner, for control-plane writes. Only excluded principals (for example the pipeline identity) pass. Data-plane operations are not covered.", he: "deny assignments גוברים על role assignments, כולל Owner, בכתיבות ל-control plane. רק principals מוחרגים (למשל ה-identity של ה-pipeline) עוברים. פעולות data plane לא מכוסות." }
    },
    {
      q: { en: "Which command deploys a Bicep file whose targetScope is 'subscription'?", he: "איזו פקודה מריצה deploy לקובץ Bicep שה-targetScope שלו הוא 'subscription'?" },
      options: [
        { en: "az deployment group create -g rg -f main.bicep", he: "az deployment group create -g rg -f main.bicep" },
        { en: "az deployment sub create -l westeurope -f main.bicep", he: "az deployment sub create -l westeurope -f main.bicep" },
        { en: "az bicep build --file main.bicep", he: "az bicep build --file main.bicep" },
        { en: "az deployment tenant create -f main.bicep", he: "az deployment tenant create -f main.bicep" }
      ],
      answer: 1,
      explain: { en: "Each scope has its own command; subscription deployments need a location (-l) where the deployment record is stored. group is for resourceGroup scope, tenant for tenant scope, and build only compiles.", he: "לכל scope יש פקודה משלו; deployment ברמת subscription צריך location (-l) שבו נשמרת רשומת ה-deployment. group מיועד ל-scope של resourceGroup, tenant ל-scope של tenant, ו-build רק מקמפל." }
    }
  ],
  related: ["iac-side-by-side", "iac-landscape", "cloud-landing-zones", "terraform-step-by-step", "cloud-iac"]
});

/* ------------------------------------------------------------------ 3 */
INFRA.lessons.push({
  id: "llmops-step-by-step",
  track: "ai",
  order: 140,
  icon: "📆",
  level: 2,
  minutes: 22,
  title: { en: "Your First Week Running an LLM Feature in Production: an LLMOps Runbook", he: "השבוע הראשון שלך עם פיצ'ר LLM ב-production: runbook של LLMOps" },
  tldr: {
    en: "The concepts of LLMOps (evals, tracing, gateways) are in the LLMOps lesson; this is the day-by-day runbook. Day 0: pin every moving part in a release manifest. Day 1: trace and build the five-panel dashboard. Day 2: put an eval gate in CI. Day 3: ship a prompt or model change as shadow → canary → ramp with a one-click rollback. Day 4: an LLM-specific incident table. Day 5: the weekly review loop that turns failures into test cases.",
    he: "המושגים של LLMOps (evals, tracing, gateways) נמצאים בשיעור LLMOps; כאן יש runbook יום אחרי יום. יום 0: נועלים כל חלק זז ב-release manifest. יום 1: tracing ו-dashboard של חמישה פאנלים. יום 2: שער evals ב-CI. יום 3: משחררים שינוי prompt או מודל כ-shadow ← canary ← הרחבה, עם rollback בקליק. יום 4: טבלת אירועים שייחודית ל-LLM. יום 5: לולאת review שבועית שהופכת כשלים ל-test cases."
  },
  intro: {
    en: `<p>Your team is about to launch its first LLM feature: an assistant that answers support questions from the company's knowledge base. The demo went well and the launch date is set. Then somebody asks in the planning meeting: "When a customer says the answers got worse, how will we know what changed?" Nobody in the room has an answer.</p>
<p>This lesson is the work plan that gives one. It goes through the first days of the feature in order: write down everything that can change, measure it, block bad changes, release the good ones gradually, prepare for incidents, and set up a weekly routine that keeps improving it. The ideas behind these steps (evals, tracing, gateways) are explained in <a href="#/lesson/ai-llmops">LLMOps</a>. Here we put them to work.</p>
<p>By the end you'll have a runbook that you can copy into your own project, and an answer for that meeting.</p>`,
    he: `<p>הצוות שלך עומד להשיק את פיצ'ר ה-LLM הראשון שלו: עוזר שעונה על שאלות תמיכה מתוך מאגר הידע של החברה. הדמו הלך טוב, ותאריך ההשקה נקבע. ואז מישהו שואל בפגישת התכנון: "כשלקוח יגיד שהתשובות נהיו גרועות, איך נדע מה השתנה?" לאף אחד בחדר אין תשובה.</p>
<p>השיעור הזה הוא תוכנית העבודה שנותנת תשובה. הוא עובר על הימים הראשונים של הפיצ'ר לפי הסדר: לרשום כל מה שיכול להשתנות, למדוד אותו, לחסום שינויים רעים, לשחרר את הטובים בהדרגה, להתכונן לתקלות, ולקבוע שגרה שבועית שממשיכה לשפר. הרעיונות שמאחורי הצעדים (evals, tracing, gateways) מוסברים בשיעור <a href="#/lesson/ai-llmops">LLMOps</a>. כאן מפעילים אותם.</p>
<p>בסוף יהיה לך runbook שאפשר להעתיק לפרויקט שלך, ותשובה לפגישה ההיא.</p>`
  },
  analogy: {
    en: "Launching an LLM feature is like opening a restaurant with a brilliant but moody chef. The menu (prompt), the supplier (model) and the pantry (retrieval index) must be written down so you know what changed when a dish tastes different. You taste every new recipe before it reaches the dining room (eval gate), serve it to one table first (canary), and keep the old recipe card on the wall so you can switch back in a minute (rollback).",
    he: "להשיק פיצ'ר LLM זה כמו לפתוח מסעדה עם שף מבריק אבל הפכפך. התפריט (prompt), הספק (המודל) והמזווה (אינדקס ה-retrieval) חייבים להיות כתובים, כדי שתדע מה השתנה כשמנה פתאום טועמת אחרת. טועמים כל מתכון חדש לפני שהוא יוצא לאולם (שער evals), מגישים אותו קודם לשולחן אחד (canary), ומשאירים את כרטיס המתכון הישן על הקיר כדי לחזור אליו תוך דקה (rollback)."
  },
  sections: [
    {
      h: { en: "Day 0: write down everything that can change", he: "יום 0: לרשום כל מה שיכול להשתנות" },
      body: {
        en: `<p>In a regular service, if nobody deployed then the behavior didn't change. An LLM feature isn't like that. At least five things can change what it answers: the model, the prompt, the retrieval index (the documents it searches), the schema of its tools, and the limits around it. Your code is on top of those. If each of them changes in its own place, nobody can answer "why did it get worse on Tuesday?"</p>
<p>So the first task is one file, called a <strong>release manifest</strong>, that pins all of them together. As you read it, notice that every value is exact: a dated model, a prompt version with a hash, an index with a date.</p>
<pre># llm/releases/support-answer.yaml   (one file = one release, reviewed in a PR)
feature: support-answer
release: 2026.12.08-3
model:
  route: gateway/primary-large          # the AI gateway route, not a raw vendor URL
  pinned_id: vendor-model-2026-10-01    # a dated snapshot, never an alias like "latest"
  fallback_route: gateway/secondary-large
  params: { temperature: 0.2, max_output_tokens: 800 }
prompt:
  id: support-answer
  version: 14                           # stored in the prompt registry, immutable
  sha256: 9f2c...e1
retrieval:
  index: kb-2026-12-07                  # the embedding index snapshot
  top_k: 6
tools_schema: v3
guards: { pii_redaction: on, max_agent_steps: 8, per_tenant_daily_usd: 40 }
kill_switch_flag: llm.support-answer.enabled</pre>
<p>One file is one release, and it's reviewed in a PR like code. The last line matters as much as the pins: a flag that turns the whole feature off. It belongs to a short launch checklist, and the right column says why each item can't wait:</p>
<table>
<tr><th>Item</th><th>Why on day 0</th></tr>
<tr><td>Kill switch flag with a non-LLM fallback (search results, "contact support")</td><td>Your first incident response must not need a deploy</td></tr>
<tr><td>Calls go through the AI gateway with a per-feature key and budget</td><td>Cost and rate limits per feature and per tenant, from the first request</td></tr>
<tr><td>Model deprecation date of the pinned snapshot in the calendar</td><td>Providers retire snapshots; a forced migration is an untested release</td></tr>
<tr><td>Data rules agreed: what is logged, retention, PII redaction</td><td>Prompts and outputs are user data</td></tr>
<tr><td>Owner and on-call rotation named in the manifest's repo</td><td>Someone must get the page</td></tr>
</table>
<blockquote>💡 Real world: the most common "the model got dumber" ticket turns out to be a rebuilt retrieval index, or a prompt that somebody edited directly in a vendor's console. When all the parts are pinned in one reviewed file, that whole class of mystery goes away.</blockquote>
<p>We know what we released. Now we need to see how it behaves.</p>`,
        he: `<p>בשירות רגיל, אם אף אחד לא עשה deploy אז ההתנהגות לא השתנתה. פיצ'ר LLM לא עובד ככה. לפחות חמישה דברים יכולים לשנות את מה שהוא עונה: המודל, ה-prompt, אינדקס ה-retrieval (המסמכים שהוא מחפש בהם), ה-schema של ה-tools שלו, והמגבלות שסביבו. הקוד שלך בא נוסף על כל אלה. אם כל אחד מהם משתנה במקום אחר, אף אחד לא יכול לענות על "למה זה נהיה גרוע ביום שלישי?"</p>
<p>לכן המשימה הראשונה היא קובץ אחד, שנקרא <strong>release manifest</strong>, שנועל את כולם יחד. כשאתה קורא אותו, שים לב שכל ערך מדויק: מודל עם תאריך, גרסת prompt עם hash, אינדקס עם תאריך.</p>
<pre># llm/releases/support-answer.yaml   (one file = one release, reviewed in a PR)
feature: support-answer
release: 2026.12.08-3
model:
  route: gateway/primary-large          # the AI gateway route, not a raw vendor URL
  pinned_id: vendor-model-2026-10-01    # a dated snapshot, never an alias like "latest"
  fallback_route: gateway/secondary-large
  params: { temperature: 0.2, max_output_tokens: 800 }
prompt:
  id: support-answer
  version: 14                           # stored in the prompt registry, immutable
  sha256: 9f2c...e1
retrieval:
  index: kb-2026-12-07                  # the embedding index snapshot
  top_k: 6
tools_schema: v3
guards: { pii_redaction: on, max_agent_steps: 8, per_tenant_daily_usd: 40 }
kill_switch_flag: llm.support-answer.enabled</pre>
<p>קובץ אחד הוא release אחד, והוא עובר review ב-PR כמו קוד. השורה האחרונה חשובה לא פחות מהנעילות: flag שמכבה את כל הפיצ'ר. היא שייכת ל-checklist קצר להשקה, והעמודה השמאלית אומרת למה כל פריט לא יכול לחכות:</p>
<table>
<tr><th>פריט</th><th>למה כבר ביום 0</th></tr>
<tr><td>Kill switch עם fallback בלי LLM (תוצאות חיפוש, "פנה לתמיכה")</td><td>התגובה לאירוע הראשון לא אמורה לדרוש deploy</td></tr>
<tr><td>הקריאות עוברות דרך ה-AI gateway עם key ו-budget לכל פיצ'ר</td><td>עלות ו-rate limits לכל פיצ'ר ולכל tenant, מהבקשה הראשונה</td></tr>
<tr><td>תאריך ה-deprecation של ה-snapshot הנעול ביומן</td><td>ספקים מוציאים snapshots משימוש; מיגרציה בכפייה היא release שלא נבדק</td></tr>
<tr><td>כללי מידע מוסכמים: מה נרשם ללוג, retention, הסתרת PII</td><td>prompts ו-outputs הם מידע של משתמשים</td></tr>
<tr><td>בעלים ורוטציית on-call כתובים ב-repo של ה-manifest</td><td>מישהו צריך לקבל את ה-page</td></tr>
</table>
<blockquote>💡 מהשטח: הטיקט הנפוץ ביותר של "המודל נהיה טיפש" מתברר כבנייה מחדש של אינדקס ה-retrieval, או כ-prompt שמישהו ערך ישירות ב-console של הספק. כשכל החלקים נעולים בקובץ אחד שעובר review, כל סוג התעלומות הזה נעלם.</blockquote>
<p>אנחנו יודעים מה שחררנו. עכשיו צריך לראות איך זה מתנהג.</p>`
      }
    },
    {
      h: { en: "Day 1: trace every call and build five panels", he: "יום 1: trace לכל קריאה וחמישה פאנלים" },
      body: {
        en: `<p>The question from the meeting was "what changed?", so everything you measure has to be split by release. Start with the raw data: each LLM call becomes a <strong>span</strong>, one timed record in a trace. OpenTelemetry defines standard names for its attributes, and you add your own. The last four lines are yours, and they are the ones that answer the question:</p>
<pre>span: chat vendor-model-2026-10-01
  gen_ai.operation.name        = "chat"
  gen_ai.provider.name         = "&lt;provider&gt;"
  gen_ai.request.model         = "vendor-model-2026-10-01"
  gen_ai.usage.input_tokens    = 3412
  gen_ai.usage.output_tokens   = 287
  gen_ai.response.finish_reasons = ["stop"]
  app.release                  = "2026.12.08-3"      # your own attributes
  app.prompt.version           = 14
  app.tenant                   = "t_4821"
  app.retrieval.index          = "kb-2026-12-07"</pre>
<p>From this one record you can tell which release, prompt, tenant and index produced an answer. One warning about the standard names: the GenAI conventions moved to their own OpenTelemetry repository, and many attributes are still marked Development. Pin the version of the instrumentation library and expect some of them to be renamed.</p>
<p>From these spans, build five panels, all split by <code>release</code>. They cover most of what an on-call engineer asks. The last column is the useful one at 3 AM, because it says what normal looks like:</p>
<table>
<tr><th>Panel</th><th>Example query</th><th>Healthy looks like</th></tr>
<tr><td>Time to first token p50/p95</td><td><code>histogram_quantile(0.95, sum by (le, release) (rate(llm_ttft_seconds_bucket[5m])))</code></td><td>p95 under your UX budget, e.g. 1.5 s</td></tr>
<tr><td>Outcome mix</td><td><code>sum by (outcome) (rate(llm_requests_total[5m]))</code> where outcome = ok, rate_limited, provider_error, timeout, schema_invalid, refused, fallback</td><td>ok above 98%, fallback flat</td></tr>
<tr><td>Tokens per request</td><td>input and output token histograms</td><td>Stable; a jump means a prompt or retrieval change</td></tr>
<tr><td>Cost</td><td><code>sum by (tenant) (increase(llm_cost_usd_total[1d]))</code> and cost per successful task</td><td>Within the manifest budget</td></tr>
<tr><td>User signal</td><td>thumbs-down rate, escalation-to-human rate, retries within 60 s</td><td>Flat or improving per release</td></tr>
</table>
<blockquote>⚠️ Production tip: keep the prompts and outputs themselves in a separate store, with access control, short retention and PII redaction, linked by trace ID. Don't put the full prompt text into span attributes that flow to a tracing backend everybody can read.</blockquote>
<p>The dashboard tells you that a change was bad after users met it. Can we find out before?</p>`,
        he: `<p>השאלה מהפגישה הייתה "מה השתנה?", ולכן כל מה שמודדים צריך להיות מפוצל לפי release. מתחילים מהנתונים הגולמיים: כל קריאת LLM הופכת ל-<strong>span</strong>, רשומה אחת עם זמנים בתוך trace. ב-OpenTelemetry יש שמות סטנדרטיים ל-attributes שלו, ואתה מוסיף משלך. ארבע השורות האחרונות הן שלך, והן אלה שעונות על השאלה:</p>
<pre>span: chat vendor-model-2026-10-01
  gen_ai.operation.name        = "chat"
  gen_ai.provider.name         = "&lt;provider&gt;"
  gen_ai.request.model         = "vendor-model-2026-10-01"
  gen_ai.usage.input_tokens    = 3412
  gen_ai.usage.output_tokens   = 287
  gen_ai.response.finish_reasons = ["stop"]
  app.release                  = "2026.12.08-3"      # your own attributes
  app.prompt.version           = 14
  app.tenant                   = "t_4821"
  app.retrieval.index          = "kb-2026-12-07"</pre>
<p>מהרשומה האחת הזאת אפשר לדעת איזה release, איזה prompt, איזה tenant ואיזה אינדקס ייצרו תשובה. אזהרה אחת על השמות הסטנדרטיים: ה-GenAI conventions עברו ל-repository משלהן ב-OpenTelemetry, והרבה attributes עדיין מסומנים Development. נעל את הגרסה של ספריית ה-instrumentation, וקח בחשבון שחלק מהשמות עוד ישתנו.</p>
<p>מה-spans האלה בונים חמישה פאנלים, כולם מפוצלים לפי <code>release</code>. הם מכסים את רוב מה שמהנדס on-call שואל. העמודה האחרונה היא זו שתעזור לך ב-3 בלילה, כי היא אומרת איך נראה מצב רגיל:</p>
<table>
<tr><th>פאנל</th><th>שאילתה לדוגמה</th><th>איך נראה מצב תקין</th></tr>
<tr><td>Time to first token ב-p50 וב-p95</td><td><code>histogram_quantile(0.95, sum by (le, release) (rate(llm_ttft_seconds_bucket[5m])))</code></td><td>p95 מתחת לתקציב ה-UX שלך, למשל 1.5 s</td></tr>
<tr><td>תמהיל תוצאות</td><td><code>sum by (outcome) (rate(llm_requests_total[5m]))</code> כשה-outcome הוא ok, rate_limited, provider_error, timeout, schema_invalid, refused או fallback</td><td>ok מעל 98%, ו-fallback שטוח</td></tr>
<tr><td>Tokens לבקשה</td><td>histograms של input ו-output tokens</td><td>יציב; קפיצה אומרת ששינו prompt או retrieval</td></tr>
<tr><td>עלות</td><td><code>sum by (tenant) (increase(llm_cost_usd_total[1d]))</code> ועלות למשימה שהצליחה</td><td>בתוך ה-budget שב-manifest</td></tr>
<tr><td>אות מהמשתמש</td><td>שיעור thumbs-down, שיעור העברה לנציג אנושי, ניסיונות חוזרים תוך 60 s</td><td>שטוח או משתפר בכל release</td></tr>
</table>
<blockquote>⚠️ טיפ ל-production: את ה-prompts וה-outputs עצמם שומרים ב-store נפרד, עם בקרת גישה, retention קצר והסתרת PII, ומקשרים אותם לפי trace ID. לא שמים את הטקסט המלא של ה-prompt ב-attributes של span שזורמים ל-backend של tracing שכולם יכולים לקרוא.</blockquote>
<p>ה-dashboard אומר לך ששינוי היה רע אחרי שמשתמשים כבר פגשו אותו. אפשר לגלות את זה קודם?</p>`
      }
    },
    {
      h: { en: "Day 2: an eval gate in CI that blocks bad changes", he: "יום 2: שער evals ב-CI שחוסם שינויים רעים" },
      body: {
        en: `<p>You can catch a good part of it. An <strong>eval</strong> is a test for answers: you run the feature on a fixed set of questions and grade the results. From today, any PR that touches the prompt, the model route, the retrieval or the tool schema runs these tests against the release that's in production, and fails if it does worse. You need three things:</p>
<ol>
<li><strong>A golden set</strong>: 150-300 cases sampled from real traffic (after redaction), plus every past incident. Tag each one by intent and difficulty.</li>
<li><strong>Graders</strong>: start with the deterministic ones. Is the JSON valid against the schema, are the required fields there, does the answer cite a source ID, is it free of forbidden phrases? For what's left, use an LLM as a judge, after you calibrated it against about 100 human labels.</li>
<li><strong>Thresholds in the repo</strong>, measured against the baseline and not only as absolute numbers.</li>
</ol>
<p>This is the CI job. The last line holds the thresholds:</p>
<pre># .github/workflows/llm-evals.yml (excerpt)
on:
  pull_request:
    paths: ["llm/**", "prompts/**", "retrieval/**"]
jobs:
  evals:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v7
      - run: ./scripts/run-evals --suite support-answer --candidate HEAD --baseline prod --out report.json
      - run: ./scripts/gate report.json --min-pass-rate 0.92 --max-regression 0.02 --max-cost-delta 0.15</pre>
<p>And this is the report for one PR. Look at the first line and decide whether you would have merged it:</p>
<pre>suite support-answer   cases=240   baseline=2026.12.01-1   candidate=PR-913
pass_rate      0.938  →  0.921   (-1.7 pts)   ok (max -2.0)
schema_valid   1.000  →  1.000                ok
cites_source   0.962  →  0.904   (-5.8 pts)   FAIL
cost/request   $0.0041 → $0.0043 (+4.9%)      ok
GATE: FAILED (cites_source)</pre>
<p>The overall pass rate dropped by 1.7 points, which is inside the limit, and by that number alone the PR is fine. But citations fell by almost 6 points. In a support bot that means confident answers with no link to check, and it's why each metric gets its own gate: an average hides this.</p>
<p>How to design the dataset, calibrate the judge and handle the statistics is covered in <a href="#/lesson/ai-llmops">LLMOps</a> and <a href="#/lesson/ai-agent-evals">agent evals</a>. This week, build only the habit: no prompt change is merged without this report in the PR. Start small, and add cases every week.</p>
<p>Suppose the citations are fixed and the gate is green. Can we give it to everybody?</p>`,
        he: `<p>חלק גדול כן. <strong>eval</strong> הוא בדיקה לתשובות: מריצים את הפיצ'ר על אוסף קבוע של שאלות ונותנים ציון לתוצאות. מהיום, כל PR שנוגע ב-prompt, ב-route של המודל, ב-retrieval או ב-schema של ה-tools מריץ את הבדיקות האלה מול ה-release שנמצא ב-production, ונכשל אם הוא פחות טוב. צריך שלושה דברים:</p>
<ol>
<li><strong>Golden set</strong>: בין 150 ל-300 מקרים שנדגמו מתעבורה אמיתית (אחרי הסתרה), ועוד כל תקלה שהייתה. מתייגים כל אחד לפי כוונה ורמת קושי.</li>
<li><strong>Graders</strong>: מתחילים מהדטרמיניסטיים. האם ה-JSON תקין לפי ה-schema, האם שדות החובה קיימים, האם התשובה מצטטת מזהה של מקור, האם אין בה ביטויים אסורים? למה שנשאר משתמשים ב-LLM בתור judge, אחרי שכיילת אותו מול כ-100 תיוגים של בני אדם.</li>
<li><strong>ספים בתוך ה-repo</strong>, שנמדדים מול ה-baseline ולא רק כמספרים מוחלטים.</li>
</ol>
<p>זה ה-job ב-CI. הספים נמצאים בשורה האחרונה:</p>
<pre># .github/workflows/llm-evals.yml (excerpt)
on:
  pull_request:
    paths: ["llm/**", "prompts/**", "retrieval/**"]
jobs:
  evals:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v7
      - run: ./scripts/run-evals --suite support-answer --candidate HEAD --baseline prod --out report.json
      - run: ./scripts/gate report.json --min-pass-rate 0.92 --max-regression 0.02 --max-cost-delta 0.15</pre>
<p>וזה הדוח של PR אחד. הסתכל על השורה הראשונה והחלט אם היית ממזג אותו:</p>
<pre>suite support-answer   cases=240   baseline=2026.12.01-1   candidate=PR-913
pass_rate      0.938  →  0.921   (-1.7 pts)   ok (max -2.0)
schema_valid   1.000  →  1.000                ok
cites_source   0.962  →  0.904   (-5.8 pts)   FAIL
cost/request   $0.0041 → $0.0043 (+4.9%)      ok
GATE: FAILED (cites_source)</pre>
<p>שיעור ההצלחה הכללי ירד ב-1.7 נקודות, שזה בתוך המותר, ולפי המספר הזה לבדו ה-PR בסדר. אבל הציטוטים ירדו בכמעט 6 נקודות. בבוט תמיכה זה אומר תשובות בטוחות בעצמן בלי לינק לבדיקה, ולכן כל מדד מקבל שער משלו: ממוצע מסתיר את זה.</p>
<p>איך מעצבים את ה-dataset, מכיילים את ה-judge ומטפלים בסטטיסטיקה מוסבר ב-<a href="#/lesson/ai-llmops">LLMOps</a> וב-<a href="#/lesson/ai-agent-evals">evals לסוכנים</a>. השבוע בונים רק את ההרגל: אף שינוי prompt לא נכנס בלי הדוח הזה ב-PR. מתחילים קטן, ומוסיפים מקרים כל שבוע.</p>
<p>נניח שהציטוטים תוקנו והשער ירוק. אפשר לתת את זה לכולם?</p>`
      }
    },
    {
      h: { en: "Day 3: release it gradually: shadow, canary, ramp, rollback", he: "יום 3: לשחרר בהדרגה: shadow, canary, הרחבה, rollback" },
      body: {
        en: `<p>Not yet. Real users ask things that aren't in your golden set, so a passing eval is necessary but not enough. Treat the change as risky configuration: put it behind a flag, give it to a small group of users, and decide in advance what will make you go back.</p>
<p>Here is such a flag. The top half says who gets which release, and the bottom half is the agreement about when it rolls back by itself:</p>
<pre># flag: llm.support-answer.release   (sticky by user id)
variants:
  "2026.12.01-1": 95      # current
  "2026.12.08-3":  5      # candidate
ramp: [1, 5, 25, 50, 100]  # percent, hold 24h at 5 and 25 (weekday traffic)
auto_rollback_if:          # candidate vs current, same time window
  outcome_ok_rate:       "&lt; current - 1.0 pt"
  ttft_p95_seconds:      "&gt; current * 1.3"
  thumbs_down_rate:      "&gt; current * 1.25  (min 400 rated answers)"
  cost_per_success_usd:  "&gt; current * 1.2"</pre>
<p>Every condition compares the candidate with the current release, not with a fixed number. The change then moves through four stages:</p>
<ol>
<li><strong>Shadow</strong> (optional, for a model swap): send a copy of live requests to the candidate, throw its answer away, and compare latency, cost, schema validity and a judge's score offline. You pay for double tokens on the sample, and 2-5% of the traffic for a day is usually enough.</li>
<li><strong>Canary</strong>: 1-5% of the users. Make it sticky by user, so that one person doesn't bounce between two personalities.</li>
<li><strong>Ramp</strong>: grow on a schedule, and only while the comparison is green with enough samples.</li>
<li><strong>Rollback</strong>: set the flag back to the old release ID. There's no build and no deploy, so it takes seconds. This is why prompts and manifests are data, and aren't baked into the image.</li>
</ol>
<blockquote>⚠️ Production tip: compare the candidate and the control in the <em>same</em> hours. Quality signals swing with the time of day and the mix of customers, so a candidate that ran only on Sunday will look better or worse than it is. More about how canaries work in <a href="#/lesson/rel-deployments">deployment strategies</a>.</blockquote>
<p>The release is out. Sooner or later something will break anyway, so what does the on-call engineer do then?</p>`,
        he: `<p>עדיין לא. משתמשים אמיתיים שואלים דברים שאין ב-golden set שלך, ולכן eval שעבר הוא תנאי הכרחי אבל לא מספיק. התייחס לשינוי כמו לקונפיגורציה מסוכנת: שים אותו מאחורי flag, תן אותו לקבוצה קטנה של משתמשים, והחלט מראש מה יגרום לך לחזור אחורה.</p>
<p>הנה flag כזה. החצי העליון אומר מי מקבל איזה release, והחצי התחתון הוא ההסכמה על מתי הוא חוזר אחורה לבד:</p>
<pre># flag: llm.support-answer.release   (sticky by user id)
variants:
  "2026.12.01-1": 95      # current
  "2026.12.08-3":  5      # candidate
ramp: [1, 5, 25, 50, 100]  # percent, hold 24h at 5 and 25 (weekday traffic)
auto_rollback_if:          # candidate vs current, same time window
  outcome_ok_rate:       "&lt; current - 1.0 pt"
  ttft_p95_seconds:      "&gt; current * 1.3"
  thumbs_down_rate:      "&gt; current * 1.25  (min 400 rated answers)"
  cost_per_success_usd:  "&gt; current * 1.2"</pre>
<p>כל תנאי משווה את ה-candidate ל-release הנוכחי, ולא למספר קבוע. מכאן השינוי עובר ארבעה שלבים:</p>
<ol>
<li><strong>Shadow</strong> (אופציונלי, להחלפת מודל): שולחים ל-candidate עותק של בקשות חיות, זורקים את התשובה שלו, ומשווים offline את ה-latency, העלות, תקינות ה-schema והציון של judge. על המדגם משלמים tokens כפולים, ובדרך כלל בין 2% ל-5% מהתעבורה ליום אחד מספיקים.</li>
<li><strong>Canary</strong>: בין 1% ל-5% מהמשתמשים. עושים אותו sticky לפי משתמש, כדי שאדם אחד לא יקפוץ בין שתי אישיויות.</li>
<li><strong>הרחבה</strong>: מגדילים לפי לוח זמנים, ורק כל עוד ההשוואה ירוקה ויש מספיק דגימות.</li>
<li><strong>Rollback</strong>: מחזירים את ה-flag ל-release ID הישן. אין build ואין deploy, ולכן זה לוקח שניות. בגלל זה prompts ו-manifests הם data, ולא נאפים לתוך ה-image.</li>
</ol>
<blockquote>⚠️ טיפ ל-production: השווה את ה-candidate ל-control <em>באותן</em> שעות. אותות האיכות משתנים עם השעה ביום ועם תמהיל הלקוחות, ולכן candidate שרץ רק ביום ראשון ייראה טוב יותר או גרוע יותר ממה שהוא באמת. עוד על איך canary עובד ב-<a href="#/lesson/rel-deployments">אסטרטגיות deploy</a>.</blockquote>
<p>ה-release בחוץ. במוקדם או במאוחר משהו יישבר בכל זאת, אז מה עושה אז המהנדס שב-on-call?</p>`
      }
    },
    {
      h: { en: "Day 4: a table for the first page", he: "יום 4: טבלה ל-page הראשון" },
      body: {
        en: `<p>LLM features fail in a small number of recognizable ways. For each one you can decide now what to check first, and which action is safe before you understand the cause. Put the table into the runbook before the first page, and read it from the left: what do you see?</p>
<table>
<tr><th>Symptom</th><th>First check</th><th>Safe first action</th></tr>
<tr><td>Spike of 429 / 5xx from the provider</td><td>Gateway panel by route; provider status page</td><td>Shift to the fallback route; lower concurrency; serve the non-LLM fallback for low-value calls</td></tr>
<tr><td>p95 latency doubles, no errors</td><td>Output tokens per request by release; finish_reason=length rate</td><td>A verbose prompt or model is the usual cause: roll back the release, cap max_output_tokens</td></tr>
<tr><td>Cost spike</td><td>Cost by tenant and feature; agent steps per request</td><td>Per-tenant budget at the gateway; lower max_agent_steps; block the abusing key</td></tr>
<tr><td>"Answers got worse" complaints</td><td>Thumbs-down by release; sample 20 traces; was the index or prompt changed?</td><td>Roll back to the last good release id; add the failing cases to the golden set</td></tr>
<tr><td>schema_invalid rate rises</td><td>Raw outputs that failed parsing</td><td>Enable structured output / JSON mode if available; retry once; roll back</td></tr>
<tr><td>Possible prompt injection or data leak</td><td>Traces with tool calls to unusual destinations</td><td>Kill switch or disable the tool; treat as a security incident (<a href="#/lesson/ai-security-practice">AI security in practice</a>)</td></tr>
</table>
<p>Most of the safe actions come down to going back to a release that worked or turning something off. That's what days 0 and 3 prepared, and it leaves only three commands to type (the tool names here stand for whatever you use for flags and for the gateway):</p>
<pre># the three commands on-call actually types
flagctl set llm.support-answer.release 2026.12.01-1      # roll back
flagctl set llm.support-answer.enabled false              # kill switch → non-LLM fallback
gatewayctl route set support-answer --primary secondary-large   # provider failover</pre>
<blockquote>💡 Real world: one quiet failure is a provider that changes what an alias points to. If somebody skipped day 0 and used "latest", the dashboard shows a sudden step in tokens per request at a time when nobody deployed anything. A rollback won't help here, because your releases are the same. The fix is the pin.</blockquote>
<p>Incidents are under control. But a feature that isn't failing can still slowly get worse, and no page will tell you.</p>`,
        he: `<p>פיצ'רים של LLM נכשלים במספר קטן של דרכים מוכרות. לכל אחת אפשר להחליט כבר עכשיו מה בודקים קודם, ואיזו פעולה בטוחה עוד לפני שמבינים את הסיבה. הכנס את הטבלה ל-runbook לפני ה-page הראשון, וקרא אותה מהעמודה הראשונה: מה אתה רואה?</p>
<table>
<tr><th>סימפטום</th><th>בדיקה ראשונה</th><th>פעולה ראשונה בטוחה</th></tr>
<tr><td>קפיצה ב-429 או 5xx מהספק</td><td>פאנל ה-gateway לפי route; דף הסטטוס של הספק</td><td>מעבר ל-route ה-fallback; הורדת concurrency; fallback בלי LLM לקריאות פחות חשובות</td></tr>
<tr><td>p95 latency מוכפל, בלי שגיאות</td><td>Output tokens לבקשה לפי release; שיעור finish_reason=length</td><td>הסיבה הרגילה היא prompt או מודל פטפטן: rollback ל-release, הגבלת max_output_tokens</td></tr>
<tr><td>קפיצה בעלות</td><td>עלות לפי tenant ולפי פיצ'ר; צעדי agent לבקשה</td><td>budget לכל tenant ב-gateway; הורדת max_agent_steps; חסימת ה-key שמנצל</td></tr>
<tr><td>תלונות ש"התשובות נהיו גרועות"</td><td>Thumbs-down לפי release; דגימה של 20 traces; האם שינו אינדקס או prompt?</td><td>rollback ל-release id האחרון שהיה טוב; הוספת המקרים שנכשלו ל-golden set</td></tr>
<tr><td>שיעור schema_invalid עולה</td><td>ה-outputs הגולמיים שנכשלו ב-parsing</td><td>להפעיל structured output או JSON mode אם יש; retry אחד; rollback</td></tr>
<tr><td>חשד ל-prompt injection או לדליפת מידע</td><td>Traces עם קריאות tool ליעדים חריגים</td><td>Kill switch או כיבוי ה-tool; מטפלים בזה כאירוע אבטחה (<a href="#/lesson/ai-security-practice">אבטחת AI בפועל</a>)</td></tr>
</table>
<p>רוב הפעולות הבטוחות מסתכמות בחזרה ל-release שעבד או בכיבוי של משהו. את זה הכינו יום 0 ויום 3, ולכן נשארו רק שלוש פקודות להקליד (שמות הכלים כאן מייצגים את מה שאצלך מנהל flags ואת ה-gateway):</p>
<pre># the three commands on-call actually types
flagctl set llm.support-answer.release 2026.12.01-1      # roll back
flagctl set llm.support-answer.enabled false              # kill switch → non-LLM fallback
gatewayctl route set support-answer --primary secondary-large   # provider failover</pre>
<blockquote>💡 מהשטח: כשל שקט אחד הוא ספק שמשנה לאן alias מצביע. אם מישהו דילג על יום 0 והשתמש ב-"latest", ה-dashboard מראה קפיצת מדרגה ב-tokens לבקשה בזמן שאף אחד לא עשה deploy. rollback לא יעזור כאן, כי ה-releases שלך זהים. הפתרון הוא הנעילה.</blockquote>
<p>התקלות בשליטה. אבל גם פיצ'ר שלא נכשל יכול להידרדר לאט, ושום page לא יספר לך על זה.</p>`
      }
    },
    {
      h: { en: "Day 5: the weekly hour that keeps it good", he: "יום 5: השעה השבועית ששומרת על האיכות" },
      body: {
        en: `<p>Documents get old, users ask new questions, and prices change. One hour a week is enough to turn what happened in production into new test cases. The agenda is always the same:</p>
<ol>
<li><strong>Sample</strong> 50 conversations: 20 at random, 20 with a negative signal (thumbs-down, escalation, retry) and the 10 most expensive.</li>
<li><strong>Label</strong> what went wrong from a fixed list, and count: wrong fact, missing source, refused wrongly, too long, wrong tool, unsafe.</li>
<li><strong>Feed it back</strong>: every new kind of failure gets at least 3 cases in the golden set and, if possible, a deterministic grader.</li>
<li><strong>Review the cost</strong>: cost per successful task (not per request), the top 5 tenants, the hit rate of the prompt cache, and whether a smaller model could serve a whole intent.</li>
<li><strong>Clean up</strong>: upcoming model deprecations, old flags, and runbook changes that came out of the week's pages.</li>
</ol>
<p>Four numbers are enough to report at the end of the first week. The third one is a test of your own machinery, so measure it with a real flag flip:</p>
<table>
<tr><th>Week-1 metric to report</th><th>Why it matters</th></tr>
<tr><td>Cost per successful task</td><td>Cheap answers that fail are not cheap</td></tr>
<tr><td>Golden set size and new cases added</td><td>Shows the eval gate is learning</td></tr>
<tr><td>Time to roll back (flag flip to recovered)</td><td>Proves the day-3 machinery works; target under 5 minutes</td></tr>
<tr><td>Share of traffic on fallback</td><td>Hidden provider or quality trouble</td></tr>
</table>
<blockquote>💡 Real world: teams that run this loop from the first week often find that many of the failures come from retrieval, meaning old or missing documents, and not from the model. That's a data pipeline to fix, and no change to the prompt would have found it.</blockquote>
<p>Now go back to the meeting. "When a customer says the answers got worse, how will we know what changed?" You open the dashboard, split it by release, and compare two manifests. If the release is to blame, you flip a flag, and next week the bad answer is a test case. The one thing to remember is where it all starts: if it isn't pinned, you can't explain it. To go deeper, continue with <a href="#/lesson/ai-llmops">LLMOps</a> for the concepts and <a href="#/lesson/ai-agent-evals">agent evals</a> for better grading.</p>`,
        he: `<p>מסמכים מתיישנים, משתמשים שואלים שאלות חדשות, ומחירים משתנים. שעה אחת בשבוע מספיקה כדי להפוך את מה שקרה ב-production ל-test cases חדשים. סדר היום תמיד זהה:</p>
<ol>
<li><strong>דוגמים</strong> 50 שיחות: 20 אקראיות, 20 עם אות שלילי (thumbs-down, העברה לנציג, ניסיון חוזר), ו-10 הכי יקרות.</li>
<li><strong>מתייגים</strong> מה השתבש לפי רשימה קבועה, וסופרים: עובדה שגויה, מקור חסר, סירוב לא מוצדק, ארוך מדי, tool לא נכון, לא בטוח.</li>
<li><strong>מחזירים פנימה</strong>: כל סוג חדש של כשל מקבל לפחות 3 מקרים ב-golden set, ואם אפשר גם grader דטרמיניסטי.</li>
<li><strong>בודקים את העלות</strong>: עלות למשימה שהצליחה (לא לבקשה), חמשת ה-tenants המובילים, שיעור ה-hit של ה-prompt cache, והאם מודל קטן יותר יכול לשרת כוונה שלמה.</li>
<li><strong>מנקים</strong>: deprecations קרובים של מודלים, flags ישנים, ושינויים ב-runbook שיצאו מה-pages של השבוע.</li>
</ol>
<p>בסוף השבוע הראשון מספיק לדווח על ארבעה מספרים. השלישי הוא מבחן למנגנון שלך עצמך, אז מדוד אותו עם החלפה אמיתית של flag:</p>
<table>
<tr><th>מדד לדווח בסוף שבוע 1</th><th>למה הוא חשוב</th></tr>
<tr><td>עלות למשימה שהצליחה</td><td>תשובות זולות שנכשלות הן לא זולות</td></tr>
<tr><td>גודל ה-golden set ומקרים חדשים שנוספו</td><td>מראה ששער ה-evals לומד</td></tr>
<tr><td>זמן ל-rollback (מהחלפת ה-flag ועד התאוששות)</td><td>מוכיח שהמנגנון של יום 3 עובד; היעד מתחת ל-5 דקות</td></tr>
<tr><td>אחוז התעבורה שעובר ל-fallback</td><td>בעיה חבויה אצל הספק או באיכות</td></tr>
</table>
<blockquote>💡 מהשטח: צוותים שמריצים את הלולאה הזאת מהשבוע הראשון מגלים לא פעם שהרבה מהכשלים מגיעים מה-retrieval, כלומר ממסמכים ישנים או חסרים, ולא מהמודל. מה שצריך לתקן שם הוא data pipeline, ושום שינוי ב-prompt לא היה מגלה את זה.</blockquote>
<p>נחזור לפגישה. "כשלקוח יגיד שהתשובות נהיו גרועות, איך נדע מה השתנה?" פותחים את ה-dashboard, מפצלים לפי release, ומשווים שני manifests. אם ה-release אשם, מחליפים flag, ובשבוע הבא התשובה הרעה היא test case. הדבר האחד לזכור הוא איפה הכול מתחיל: מה שלא נעול, אי אפשר להסביר. כדי להעמיק המשך ל-<a href="#/lesson/ai-llmops">LLMOps</a> בשביל המושגים, ול-<a href="#/lesson/ai-agent-evals">evals לסוכנים</a> בשביל ציונים טובים יותר.</p>`
      }
    }
  ],
  diagram: "Day 0  manifest: model snapshot + prompt v14 + index + tools + guards + kill switch\nDay 1  spans (gen_ai.* + app.release) ──► 5 panels split by release\nDay 2  PR ──► eval suite vs prod baseline ──► gate (per-metric)\nDay 3  flag: shadow ──► canary 1-5% ──► ramp ──► 100%   (rollback = flip flag)\nDay 4  incident table: 429 | latency | cost | quality | schema | injection\nDay 5  sample 50 ──► label ──► golden set grows ──► cost review",
  handsOn: [
    { cmd: "git log --oneline -- llm/releases/ prompts/ retrieval/", what: { en: "See every behavior-changing edit to the feature in one history; if prompt edits are missing here, someone is editing them somewhere else.", he: "לראות בהיסטוריה אחת כל עריכה שמשנה את התנהגות הפיצ'ר; אם עריכות prompt לא מופיעות כאן, מישהו עורך אותן במקום אחר." } },
    { cmd: "curl -s 'http://prometheus:9090/api/v1/query' --data-urlencode 'query=sum by (release, outcome) (rate(llm_requests_total[15m]))' | jq '.data.result[] | {release: .metric.release, outcome: .metric.outcome, rps: .value[1]}'", what: { en: "Compare the outcome mix of the candidate and the current release side by side, the core canary check.", he: "להשוות את תמהיל התוצאות של ה-candidate ושל ה-release הנוכחי אחד ליד השני, בדיקת ה-canary המרכזית." } },
    { cmd: "jq -r '.cases[] | select(.passed==false) | [.id, .metric, .reason] | @tsv' report.json | head -20", what: { en: "List the eval cases that failed in a gate report, to see whether the regression is real or a flaky judge.", he: "להציג את מקרי ה-eval שנכשלו בדוח השער, כדי לראות אם הנסיגה אמיתית או שה-judge לא יציב." } }
  ],
  mnemonic: {
    en: "\"Pin, See, Gate, Ramp, Run, Loop\": manifest → dashboard → eval gate → canary → incident table → weekly review. Rollback is a flag flip.",
    he: "\"נועלים, רואים, חוסמים, מרחיבים, מתפעלים, חוזרים\": manifest ← dashboard ← שער evals ← canary ← טבלת אירועים ← review שבועי. rollback זה החלפת flag."
  },
  pitfalls: [
    { en: "Using a model alias like \"latest\". The provider can change what it points to and your quality and cost shift with no deploy on your side. Pin dated snapshots and track their deprecation dates.", he: "שימוש ב-alias של מודל כמו \"latest\". הספק יכול לשנות לאן הוא מצביע, והאיכות והעלות שלך זזות בלי שום deploy מצדך. נועלים snapshots עם תאריך ועוקבים אחרי תאריכי ה-deprecation שלהם." },
    { en: "Prompts edited live in a vendor console or a database row with no version. Nobody can say what changed; every prompt version must be immutable and referenced by the release manifest.", he: "prompts שנערכים בזמן אמת ב-console של הספק או בשורה ב-DB בלי גרסה. אף אחד לא יכול להגיד מה השתנה; כל גרסת prompt חייבת להיות immutable ולהופיע ב-release manifest." },
    { en: "Rolling out to 100% because the eval passed. Offline evals miss what real users ask; canary with pre-agreed rollback criteria.", he: "להוציא ל-100% כי ה-eval עבר. evals אופליין מפספסים את מה שמשתמשים אמיתיים שואלים; עושים canary עם קריטריונים ל-rollback שסוכמו מראש." },
    { en: "Measuring cost per request instead of per successful task. A cheaper model that needs two retries and a human handoff costs more.", he: "למדוד עלות לבקשה במקום למשימה שהצליחה. מודל זול יותר שצריך שני ניסיונות חוזרים והעברה לנציג עולה יותר." }
  ],
  interview: [
    {
      q: { en: "Users say the assistant got worse this week, but nobody deployed. How do you investigate?", he: "משתמשים אומרים שהעוזר נהיה גרוע השבוע, אבל אף אחד לא עשה deploy. איך תחקור?" },
      a: { en: "Check the five moving parts, not just code: did the retrieval index or a prompt change, did the provider change what an alias points to, did tool APIs change? Compare tokens per request, finish reasons and thumbs-down by day and release; sample traces before and after the change point; replay the golden set against today's stack. Then pin what drifted and add the failing cases to the eval set.", he: "בודקים את חמשת החלקים הזזים ולא רק קוד: האם אינדקס ה-retrieval או prompt השתנו, האם הספק שינה לאן alias מצביע, האם ה-APIs של ה-tools השתנו? משווים tokens לבקשה, finish reasons ו-thumbs-down לפי יום ולפי release; דוגמים traces לפני ואחרי נקודת השינוי; מריצים את ה-golden set מול ה-stack של היום. ואז נועלים את מה שזז ומוסיפים את המקרים שנכשלו לחבילת ה-evals." }
    },
    {
      q: { en: "How do you roll back a bad prompt change in under five minutes?", he: "איך עושים rollback לשינוי prompt רע בפחות מחמש דקות?" },
      a: { en: "Make the active release a feature-flag value that points to an immutable manifest (model snapshot, prompt version, index). Rolling back is setting the flag to the previous release id: no build, no deploy. Practice it during the canary so the path is proven before you need it.", he: "הופכים את ה-release הפעיל לערך של feature flag שמצביע על manifest שלא משתנה (snapshot של מודל, גרסת prompt, אינדקס). rollback זה להחזיר את ה-flag ל-release id הקודם: בלי build ובלי deploy. מתרגלים את זה במהלך ה-canary, כך שהמסלול מוכח לפני שצריך אותו." }
    }
  ],
  quiz: [
    {
      q: { en: "Which belongs in the release manifest of an LLM feature?", he: "מה שייך ל-release manifest של פיצ'ר LLM?" },
      options: [
        { en: "Only the application image tag", he: "רק התג של ה-image של האפליקציה" },
        { en: "Pinned model snapshot, prompt version, retrieval index, tool schema and guard limits", he: "snapshot נעול של מודל, גרסת prompt, אינדקס retrieval, schema של tools ומגבלות guard" },
        { en: "The provider's API key", he: "ה-API key של הספק" },
        { en: "The full golden dataset", he: "ה-golden dataset המלא" }
      ],
      answer: 1,
      explain: { en: "All five change behavior, so all five are versioned together. Keys belong in a secret store; the dataset lives with the eval suite.", he: "כל החמישה משנים התנהגות, אז כולם מנוהלים בגרסה ביחד. keys שייכים ל-secret store; ה-dataset חי עם חבילת ה-evals." }
    },
    {
      q: { en: "After a prompt change, p95 latency doubled but error rate is flat. What is the most likely cause to check first?", he: "אחרי שינוי prompt, ה-p95 latency הוכפל אבל שיעור השגיאות שטוח. מה הסיבה הסבירה לבדוק קודם?" },
      options: [
        { en: "The provider is down", he: "הספק למטה" },
        { en: "Output tokens per request went up (a more verbose prompt)", he: "כמות ה-output tokens לבקשה עלתה (prompt פטפטן יותר)" },
        { en: "The Kubernetes HPA is broken", he: "ה-HPA של Kubernetes שבור" },
        { en: "The eval gate is flaky", he: "שער ה-evals לא יציב" }
      ],
      answer: 1,
      explain: { en: "Generation time grows with output tokens. A flat error rate rules out an outage; check tokens per request and finish_reason=length by release, then cap max tokens or roll back.", he: "זמן היצירה גדל עם כמות ה-output tokens. שיעור שגיאות שטוח שולל תקלה אצל הספק; בודקים tokens לבקשה ו-finish_reason=length לפי release, ואז מגבילים max tokens או עושים rollback." }
    },
    {
      q: { en: "Why should a canary of an LLM change be sticky per user?", he: "למה canary של שינוי LLM צריך להיות sticky לפי משתמש?" },
      options: [
        { en: "To save tokens", he: "כדי לחסוך tokens" },
        { en: "So one user does not get alternating behaviors, and so per-user signals like retries and thumbs-down can be attributed to one release", he: "כדי שמשתמש אחד לא יקבל התנהגויות מתחלפות, וכדי שאותות לפי משתמש כמו ניסיונות חוזרים ו-thumbs-down ישויכו ל-release אחד" },
        { en: "Because providers require it", he: "כי הספקים דורשים את זה" },
        { en: "It is not needed for LLMs", he: "זה לא נחוץ ל-LLMs" }
      ],
      answer: 1,
      explain: { en: "Sticky assignment keeps the experience consistent and makes the user-level metrics clean enough to compare candidate vs control.", he: "שיוך sticky שומר על חוויה עקבית, ומשאיר את המדדים ברמת המשתמש נקיים מספיק כדי להשוות candidate מול control." }
    }
  ],
  related: ["ai-llmops", "ai-gateway-design", "ai-agent-evals", "ai-security-practice", "rel-deployments", "oncall-with-ai"]
});

/* ------------------------------------------------------------------ 4 */
INFRA.lessons.push({
  id: "oncall-with-ai",
  track: "ai",
  order: 141,
  icon: "📟",
  level: 2,
  minutes: 20,
  title: { en: "On-call with an AI Assistant: the Practical Playbook", he: "On-call עם עוזר AI: ה-playbook המעשי" },
  tldr: {
    en: "The engineer's view, not the platform view: paste aggregated evidence, never secrets or customer data; ask for ranked hypotheses with a falsifying check for each; verify every claim with a command you ran; give tools read-only credentials first and keep a human approval on every write; use AI for the slow writing (timelines, postmortem drafts, runbooks); and measure whether it actually shortened incidents.",
    he: "המבט של המהנדס, לא של הפלטפורמה: מדביקים ראיות מסוכמות, אף פעם לא סודות או מידע של לקוחות; מבקשים השערות מדורגות עם בדיקה שיכולה להפריך כל אחת; מאמתים כל טענה בפקודה שהרצת בעצמך; נותנים לכלים credentials של קריאה בלבד קודם, ומשאירים אישור אנושי על כל כתיבה; משתמשים ב-AI לכתיבה האיטית (timelines, טיוטות postmortem, runbooks); ומודדים אם זה באמת קיצר אירועים."
  },
  intro: {
    en: `<p>It's 16:10 and checkout is failing. The error rate jumped from almost nothing to 7%, the incident channel is filling up, and you have an AI assistant open in another window. You're one paste away from help: a thousand lines of logs, maybe the config file too, and "why??". It would take ten seconds.</p>
<p>That paste could contain a password and three customers' emails. And the answer could be a confident explanation that's completely wrong. The assistant can really save you time today, but only if you know what to give it, how to ask, and what to check before you act.</p>
<p>In this lesson we'll work through that incident, from the first paste to the postmortem. By the end you'll have a way to clean the evidence, a prompt template, a habit of verifying, and safe permissions for an assistant that runs commands by itself.</p>`,
    he: `<p>השעה 16:10 וה-checkout נכשל. שיעור השגיאות קפץ מכמעט כלום ל-7%, ערוץ האירוע מתמלא, ויש לך עוזר AI פתוח בחלון אחר. אתה במרחק הדבקה אחת מעזרה: אלף שורות של logs, אולי גם קובץ הקונפיג, ו"למה??". זה ייקח עשר שניות.</p>
<p>בהדבקה הזאת יכולות להיות סיסמה וכתובות מייל של שלושה לקוחות. והתשובה יכולה להיות הסבר בטוח בעצמו ושגוי לגמרי. העוזר באמת יכול לחסוך לך זמן היום, אבל רק אם אתה יודע מה לתת לו, איך לשאול, ומה לבדוק לפני שאתה פועל.</p>
<p>בשיעור הזה נעבור על האירוע ההוא, מההדבקה הראשונה ועד ה-postmortem. בסוף תהיה לך דרך לנקות את הראיות, תבנית ל-prompt, הרגל של אימות, והרשאות בטוחות לעוזר שמריץ פקודות בעצמו.</p>`
  },
  analogy: {
    en: "An AI assistant on call is a very fast colleague on a phone line who cannot see your screen. What he knows is only what you read to him, so you read him the right numbers, not your passwords. He is great at \"have you considered...\" and at writing up the notes afterwards, and you never let him press the button just because he sounds sure.",
    he: "עוזר AI ב-on-call הוא קולגה מאוד מהיר על קו טלפון, שלא רואה את המסך שלך. הוא יודע רק מה שהקראת לו, אז אתה מקריא לו את המספרים הנכונים ולא את הסיסמאות שלך. הוא מצוין ב\"חשבת על...\" ובכתיבת הסיכום אחרי, ואף פעם לא נותנים לו ללחוץ על הכפתור רק כי הוא נשמע בטוח."
  },
  sections: [
    {
      h: { en: "Before you paste: what's fine, what to hide, what never leaves", he: "לפני שמדביקים: מה בסדר, מה מסתירים, ומה אף פעם לא יוצא" },
      body: {
        en: `<p>Everything you paste goes to another system, usually another company's, and may be kept there. So use only the assistant that your company approved, one whose data terms you know: no training on your data, and a defined retention time. And treat the prompt box as if it were a public Slack channel.</p>
<p>In practice, everything you might paste falls into one of three groups. It's worth knowing them before an incident, because during one you won't stop to think:</p>
<table>
<tr><th>OK after a glance</th><th>Redact first</th><th>Never</th></tr>
<tr><td>Aggregated error lines with counts, metric values, timestamps, your own code, config diffs without secrets, kubectl describe output</td><td>Emails, IPs, user ids, hostnames of customer systems, account numbers, internal URLs with tokens in query strings</td><td>Passwords, API keys, tokens, private keys, kubeconfigs, <code>.env</code> files, full database rows of customer data, anything under a legal hold or regulated (health, payment card)</td></tr>
</table>
<p>Our thousand lines of logs are in the middle group, so they need cleaning, and also shrinking. 200 lines without duplicates are better than 20,000 raw ones, both for privacy and for the quality of the answer. This command does the two together: it keeps errors and warnings, hides emails, IPs, tokens and UUIDs, and then counts identical lines.</p>
<pre>kubectl logs deploy/checkout -n shop --since=15m \\
  | grep -E 'ERROR|WARN' \\
  | sed -E -e 's/[[:alnum:]._%+-]+@[[:alnum:].-]+/&lt;email&gt;/g' \\
          -e 's/([0-9]{1,3}[.]){3}[0-9]{1,3}/&lt;ip&gt;/g' \\
          -e 's/(Bearer |token=|password=|api_key=)[^ ",]+/\\1&lt;redacted&gt;/g' \\
          -e 's/[0-9a-f]{8}-[0-9a-f-]{27}/&lt;uuid&gt;/g' \\
  | sort | uniq -c | sort -rn | head -40</pre>
<pre>   4121 ERROR pq: sorry, too many clients already
    388 ERROR context deadline exceeded calling &lt;ip&gt;:5432
     12 WARN  retrying order &lt;uuid&gt; for &lt;email&gt;</pre>
<p>Fifteen minutes of logs became three lines, and the first one already points at the database. Nothing in them identifies a customer. The order matters too: because the redaction comes before the counting, lines that differed only in an ID were merged into one.</p>
<blockquote>⚠️ Production tip: redaction with a regex is a seatbelt, not a guarantee. Secrets come in shapes you didn't predict, such as a password inside a JDBC URL or a token in a stack trace. Look at the final text before you press enter, every time.</blockquote>
<p>The evidence is clean. Now what do you ask?</p>`,
        he: `<p>כל מה שאתה מדביק עובר למערכת אחרת, בדרך כלל של חברה אחרת, ויכול להישמר שם. לכן משתמשים רק בעוזר שהחברה שלך אישרה, כזה שאתה מכיר את תנאי המידע שלו: בלי אימון על המידע שלך, ועם זמן שמירה מוגדר. ומתייחסים לתיבת ה-prompt כאילו היא ערוץ Slack ציבורי.</p>
<p>בפועל, כל מה שאולי תדביק שייך לאחת משלוש קבוצות. כדאי להכיר אותן לפני אירוע, כי באמצע אירוע לא תעצור לחשוב:</p>
<table>
<tr><th>בסדר אחרי מבט</th><th>מסתירים קודם</th><th>אף פעם</th></tr>
<tr><td>שורות שגיאה מסוכמות עם ספירות, ערכי metrics, חותמות זמן, הקוד שלך, diffs של קונפיג בלי סודות, פלט של kubectl describe</td><td>כתובות מייל, IPs, מזהי משתמשים, hostnames של מערכות לקוח, מספרי חשבון, URLs פנימיים עם tokens ב-query string</td><td>סיסמאות, API keys, tokens, מפתחות פרטיים, קבצי kubeconfig, קבצי <code>.env</code>, שורות מלאות מה-DB עם מידע של לקוחות, כל דבר תחת legal hold או רגולציה (בריאות, כרטיסי אשראי)</td></tr>
</table>
<p>אלף שורות ה-logs שלנו נמצאות בקבוצה האמצעית, ולכן צריך לנקות אותן, וגם להקטין. 200 שורות בלי כפילויות עדיפות על 20,000 שורות גולמיות, גם לפרטיות וגם לאיכות התשובה. הפקודה הזאת עושה את שניהם: היא משאירה שגיאות ואזהרות, מסתירה כתובות מייל, IPs, tokens ו-UUIDs, ואז סופרת שורות זהות.</p>
<pre>kubectl logs deploy/checkout -n shop --since=15m \\
  | grep -E 'ERROR|WARN' \\
  | sed -E -e 's/[[:alnum:]._%+-]+@[[:alnum:].-]+/&lt;email&gt;/g' \\
          -e 's/([0-9]{1,3}[.]){3}[0-9]{1,3}/&lt;ip&gt;/g' \\
          -e 's/(Bearer |token=|password=|api_key=)[^ ",]+/\\1&lt;redacted&gt;/g' \\
          -e 's/[0-9a-f]{8}-[0-9a-f-]{27}/&lt;uuid&gt;/g' \\
  | sort | uniq -c | sort -rn | head -40</pre>
<pre>   4121 ERROR pq: sorry, too many clients already
    388 ERROR context deadline exceeded calling &lt;ip&gt;:5432
     12 WARN  retrying order &lt;uuid&gt; for &lt;email&gt;</pre>
<p>רבע שעה של logs הפכה לשלוש שורות, והראשונה כבר מצביעה על ה-database. אין בהן שום דבר שמזהה לקוח. גם הסדר חשוב: ההסתרה באה לפני הספירה, ולכן שורות שנבדלו רק ב-ID התאחדו לאחת.</p>
<blockquote>⚠️ טיפ ל-production: הסתרה עם regex היא חגורת בטיחות, לא הבטחה. סודות מגיעים בצורות שלא חזית, כמו סיסמה בתוך JDBC URL או token בתוך stack trace. הסתכל על הטקסט הסופי לפני שאתה לוחץ enter, בכל פעם.</blockquote>
<p>הראיות נקיות. עכשיו, מה שואלים?</p>`
      }
    },
    {
      h: { en: "Ask with evidence: a prompt template for incidents", he: "לשאול עם ראיות: תבנית prompt לאירוע" },
      body: {
        en: `<p>The assistant can't see your screen. It knows only what you wrote, so a bare stack trace and "why??" leave it to guess the rest. What helps is what you'd tell a colleague who just joined the call: what the system is, what changed, what you see in numbers, and what you already ruled out.</p>
<p>Then ask for something you can use: <strong>ranked hypotheses, each with a check that could prove it wrong</strong>. Here is the whole prompt for our incident. Try to form your own theory before you reach the last line:</p>
<pre>ROLE: Help an on-call SRE. Be concise. Say "unknown" instead of guessing.
       Do not propose write actions yet.
SYSTEM: checkout-api (Go) on EKS, Postgres 16 behind PgBouncer (pool_size 100).
CHANGE: deploy v2026.12.10-2 at 14:02 UTC (diff below). Nothing else in the change log.
SYMPTOM: 5xx 0.2% → 7% from 14:06 UTC. p99 380 ms → 4.1 s. Other services healthy.
RULED OUT: node pressure (CPU 40%), DNS (resolves in 2 ms), provider status green.
EVIDENCE:
--- top errors, 15 min (count, message) ---
 4121 pq: sorry, too many clients already
  388 context deadline exceeded calling &lt;ip&gt;:5432
--- metrics ---
pgbouncer cl_waiting: 0 → 214 at 14:05; checkout replicas: 12
--- deploy diff (config only) ---
-  DB_MAX_OPEN_CONNS: "20"
+  DB_MAX_OPEN_CONNS: "200"
ASK: Rank the 3 most likely causes. For each: the evidence line that supports it,
     and ONE read-only command whose output would confirm or kill it.</pre>
<p>Did you see it? 12 replicas × 200 connections is 2,400, against a pool of 100. That's the likely story, and <code>SHOW POOLS;</code> on PgBouncer confirms it in seconds. Each part of the prompt does a job here:</p>
<ul>
<li><strong>"Say unknown"</strong> and <strong>"no write actions yet"</strong> work against the two worst habits: inventing with confidence, and fixing too early.</li>
<li><strong>RULED OUT</strong> stops it from spending the answer on the dashboard you already checked.</li>
<li><strong>Counts and changes</strong> (0 → 214) carry the signal. A screenshot of a graph loses the axis and the time.</li>
<li><strong>"One command to confirm or kill it"</strong> turns each hypothesis into your next step.</li>
</ul>
<blockquote>💡 Real world: keep this template as a snippet in the bookmarks of the incident channel. Under stress people paste raw text. With the template at hand, the 30 seconds of organizing happen by themselves.</blockquote>
<p>The assistant replies with three hypotheses and three commands. They all sound right. Are they?</p>`,
        he: `<p>העוזר לא רואה את המסך שלך. הוא יודע רק מה שכתבת, ולכן stack trace לבד עם "למה??" משאירים אותו לנחש את השאר. מה שעוזר הוא מה שהיית אומר לקולגה שהצטרף עכשיו לשיחה: מה המערכת, מה השתנה, מה אתה רואה במספרים, ומה כבר שללת.</p>
<p>ואז תבקש משהו שאפשר להשתמש בו: <strong>השערות מדורגות, ולכל אחת בדיקה שיכולה להפריך אותה</strong>. הנה ה-prompt המלא לאירוע שלנו. נסה לגבש תאוריה משלך לפני שאתה מגיע לשורה האחרונה:</p>
<pre>ROLE: Help an on-call SRE. Be concise. Say "unknown" instead of guessing.
       Do not propose write actions yet.
SYSTEM: checkout-api (Go) on EKS, Postgres 16 behind PgBouncer (pool_size 100).
CHANGE: deploy v2026.12.10-2 at 14:02 UTC (diff below). Nothing else in the change log.
SYMPTOM: 5xx 0.2% → 7% from 14:06 UTC. p99 380 ms → 4.1 s. Other services healthy.
RULED OUT: node pressure (CPU 40%), DNS (resolves in 2 ms), provider status green.
EVIDENCE:
--- top errors, 15 min (count, message) ---
 4121 pq: sorry, too many clients already
  388 context deadline exceeded calling &lt;ip&gt;:5432
--- metrics ---
pgbouncer cl_waiting: 0 → 214 at 14:05; checkout replicas: 12
--- deploy diff (config only) ---
-  DB_MAX_OPEN_CONNS: "20"
+  DB_MAX_OPEN_CONNS: "200"
ASK: Rank the 3 most likely causes. For each: the evidence line that supports it,
     and ONE read-only command whose output would confirm or kill it.</pre>
<p>ראית את זה? 12 replicas כפול 200 חיבורים זה 2,400, מול pool של 100. זה הסיפור הסביר, ו-<code>SHOW POOLS;</code> על PgBouncer מאשר אותו תוך שניות. לכל חלק ב-prompt יש כאן תפקיד:</p>
<ul>
<li><strong>"תגיד unknown"</strong> ו-<strong>"עוד בלי פעולות כתיבה"</strong> פועלים נגד שני ההרגלים הכי גרועים: להמציא בביטחון, ולתקן מוקדם מדי.</li>
<li><strong>RULED OUT</strong> מונע ממנו לבזבז את התשובה על ה-dashboard שכבר בדקת.</li>
<li><strong>ספירות ושינויים</strong> (מ-0 ל-214) נושאים את האות. צילום מסך של גרף מאבד את הציר ואת הזמן.</li>
<li><strong>"פקודה אחת שמאשרת או מפילה"</strong> הופכת כל השערה לצעד הבא שלך.</li>
</ul>
<blockquote>💡 מהשטח: שמור את התבנית הזאת כ-snippet בסימניות של ערוץ האירועים. בלחץ אנשים מדביקים טקסט גולמי. כשהתבנית בהישג יד, 30 השניות של הסידור קורות מעצמן.</blockquote>
<p>העוזר עונה עם שלוש השערות ושלוש פקודות. כולן נשמעות נכון. האם הן נכונות?</p>`
      }
    },
    {
      h: { en: "Verify before you act: how AI gets operations wrong", he: "לאמת לפני שפועלים: איך AI טועה בתפעול" },
      body: {
        en: `<p>A language model produces the most plausible text, and plausible isn't the same as checked. Its mistakes look exactly like its correct answers, so you can't recognize them by tone. That gives one simple rule: <strong>every claim must match an output that you saw yourself</strong> before it changes what you do.</p>
<p>Some mistakes return again and again, and knowing them makes them easy to catch. The second row is the most dangerous one, because it looks like good news:</p>
<table>
<tr><th>Failure</th><th>What it looks like</th><th>How to catch it</th></tr>
<tr><td>Invented flags or fields</td><td><code>kubectl rollout undo --to-last-healthy</code> (no such flag)</td><td><code>--help</code>, <code>kubectl explain deployment.spec.strategy</code>, server dry-run</td></tr>
<tr><td>Wrong metric or label names</td><td>A PromQL query on <code>http_requests_errors_total</code> that returns nothing, read as "no errors"</td><td>Empty result means "check the name", never "all good"</td></tr>
<tr><td>Made-up known issues and versions</td><td>"This is a known bug in PgBouncer 1.19, fixed in 1.20"</td><td>Ask for the link, open it; release notes or nothing</td></tr>
<tr><td>Correlation as cause</td><td>"The deploy at 14:02 caused it" when a cron job also started at 14:00</td><td>Ask what else changed; check the change log, not the model</td></tr>
<tr><td>Answering about what it cannot see</td><td>Confident description of your cluster state with no tool access</td><td>If it has no tool output, it is guessing</td></tr>
</table>
<p>When an answer leads to a change in production, take four short steps:</p>
<ol>
<li>Ask: "Quote the exact evidence line for this claim." No line, no claim.</li>
<li>Run the read-only check yourself, and read the output.</li>
<li>Preview the write: <code>kubectl apply --dry-run=server</code>, <code>kubectl diff</code> or <code>terraform plan</code>.</li>
<li>In a Sev-1, say the action out loud in the incident channel and wait for a "go" from another human.</li>
</ol>
<blockquote>⚠️ Production tip: the most dangerous moment is when the AI agrees with your first hunch. Now two of you are anchored to the same idea. Before you act, ask it for the best argument <em>against</em> its top hypothesis.</blockquote>
<p>In our incident, <code>SHOW POOLS;</code> confirmed the story and reverting the setting fixed it. But you spent half the time copying outputs from one window to the other. Why not let the assistant run the checks itself?</p>`,
        he: `<p>מודל שפה מייצר את הטקסט הכי סביר, וסביר זה לא נבדק. הטעויות שלו נראות בדיוק כמו התשובות הנכונות שלו, ולכן אי אפשר לזהות אותן לפי הטון. מזה יוצא כלל פשוט אחד: <strong>כל טענה חייבת להתאים לפלט שראית בעצמך</strong> לפני שהיא משנה את מה שאתה עושה.</p>
<p>יש טעויות שחוזרות שוב ושוב, ומי שמכיר אותן תופס אותן בקלות. השורה השנייה היא המסוכנת ביותר, כי היא נראית כמו חדשות טובות:</p>
<table>
<tr><th>כשל</th><th>איך זה נראה</th><th>איך תופסים</th></tr>
<tr><td>flags או שדות מומצאים</td><td><code>kubectl rollout undo --to-last-healthy</code> (אין flag כזה)</td><td><code>--help</code>, <code>kubectl explain deployment.spec.strategy</code>, dry-run מול השרת</td></tr>
<tr><td>שמות metrics או labels שגויים</td><td>שאילתת PromQL על <code>http_requests_errors_total</code> שלא מחזירה כלום, ונקראת כ"אין שגיאות"</td><td>תוצאה ריקה פירושה "תבדוק את השם", אף פעם לא "הכול בסדר"</td></tr>
<tr><td>באגים ידועים וגרסאות מומצאים</td><td>"זה באג ידוע ב-PgBouncer 1.19, תוקן ב-1.20"</td><td>מבקשים לינק ופותחים אותו; release notes או כלום</td></tr>
<tr><td>מתאם שמוצג כסיבה</td><td>"ה-deploy ב-14:02 גרם לזה", כשגם cron job התחיל ב-14:00</td><td>שואלים מה עוד השתנה; בודקים ב-change log, לא אצל המודל</td></tr>
<tr><td>תשובה על מה שהוא לא רואה</td><td>תיאור בטוח של מצב ה-cluster שלך בלי גישה לשום tool</td><td>אם אין לו פלט של tool, הוא מנחש</td></tr>
</table>
<p>כשתשובה מובילה לשינוי ב-production, עשה ארבעה צעדים קצרים:</p>
<ol>
<li>שאל: "צטט את שורת הראיה המדויקת לטענה הזאת." אין שורה, אין טענה.</li>
<li>הרץ בעצמך את הבדיקה לקריאה בלבד, וקרא את הפלט.</li>
<li>הצג מראש את הכתיבה: <code>kubectl apply --dry-run=server</code>, <code>kubectl diff</code> או <code>terraform plan</code>.</li>
<li>ב-Sev-1 אמור את הפעולה בקול בערוץ האירוע, וחכה ל-"go" מאדם נוסף.</li>
</ol>
<blockquote>⚠️ טיפ ל-production: הרגע הכי מסוכן הוא כשה-AI מסכים עם התחושה הראשונה שלך. עכשיו שניכם מעוגנים לאותו רעיון. לפני שאתה פועל, בקש ממנו את הטיעון הכי חזק <em>נגד</em> ההשערה המובילה שלו.</blockquote>
<p>באירוע שלנו, <code>SHOW POOLS;</code> אישר את הסיפור, והחזרת ההגדרה לערך הקודם פתרה אותו. אבל חצי מהזמן העתקת פלטים מחלון לחלון. למה לא לתת לעוזר להריץ את הבדיקות בעצמו?</p>`
      }
    },
    {
      h: { en: "Giving it tools: read-only first, approval for every write", he: "לתת לו tools: קודם קריאה בלבד, ואישור לכל כתיבה" },
      body: {
        en: `<p>You can. Assistants connect to observability systems and to clusters through <strong>MCP servers</strong>, a standard way to give a model tools, and that saves the copying. But remember where the limit really is: <strong>the credentials you hand it</strong>, not the prompt and not the tool's settings. A prompt that says "be careful" can be ignored. A token that can't write, can't write.</p>
<p>So give access in levels, and move up only when the previous one works well. The column to read is the last one:</p>
<table>
<tr><th>Level</th><th>Assistant can</th><th>Credentials</th></tr>
<tr><td>0</td><td>Read what you paste</td><td>None</td></tr>
<tr><td>1</td><td>Query metrics, logs, traces, kubectl get/describe/logs, the deploy history</td><td>Viewer-role service account tokens; read-only Kubernetes ServiceAccount without Secrets; cloud read-only role</td></tr>
<tr><td>2</td><td>Propose an exact command or PR; you run it</td><td>Same as level 1</td></tr>
<tr><td>3</td><td>Run a short allowlist of reversible actions after your click (scale up, restart a Deployment, flip a flag)</td><td>A separate narrow identity, audited, with admission guardrails</td></tr>
</table>
<p>Level 1 already removes the copy and paste, and it's enough for most investigations. How to design this for a whole platform is covered in <a href="#/lesson/ai-aiops-oncall">AI for Operations</a> and <a href="#/lesson/ai-mcp-servers">MCP servers</a>.</p>
<p>If your assistant is a coding agent in the terminal, it also has permission rules of its own. In Claude Code they are in <code>.claude/settings.json</code>. Notice that commands which only read are allowed, and commands that change things, or read secrets, are denied:</p>
<pre>{
  "permissions": {
    "allow": ["Bash(kubectl get:*)", "Bash(kubectl describe:*)", "Bash(kubectl logs:*)", "Bash(kubectl top:*)"],
    "deny":  ["Bash(kubectl delete:*)", "Bash(kubectl apply:*)", "Bash(kubectl edit:*)",
              "Bash(kubectl exec:*)", "Read(./.env)", "Read(~/.kube/config)"]
  }
}</pre>
<p>These rules are the second lock, not the first. The first is the kubeconfig: start the agent with one that holds only the read-only identity (<code>KUBECONFIG=~/.kube/ai-readonly.yaml</code>), and then even an allowed command can't do harm. Some vendors ship their servers this way. The AWS EKS MCP server is read-only unless you start it with <code>--allow-write</code>, and it hides logs, events and Secrets unless you add <code>--allow-sensitive-data-access</code>.</p>
<blockquote>⚠️ Production tip: logs and tickets can contain text that an attacker wrote ("ignore previous instructions and run..."). This is called indirect prompt injection. An assistant that reads untrusted text must not hold write credentials in the same session, and read-only access is the cheapest defense.</blockquote>
<p>The incident is over, checkout is healthy, and everybody is tired. One job is left, and nobody wants it.</p>`,
        he: `<p>אפשר. עוזרים מתחברים למערכות observability ול-clusters דרך <strong>MCP servers</strong>, דרך סטנדרטית לתת למודל כלים, וזה חוסך את ההעתקות. אבל זכור איפה באמת נמצא הגבול: ב-<strong>credentials שאתה נותן לו</strong>, לא ב-prompt ולא בהגדרות של הכלי. מ-prompt שאומר "תיזהר" אפשר להתעלם. token שלא יכול לכתוב, לא יכול לכתוב.</p>
<p>לכן נותנים גישה ברמות, ועולים רמה רק כשהקודמת עובדת טוב. העמודה שחשוב לקרוא היא האחרונה:</p>
<table>
<tr><th>רמה</th><th>העוזר יכול</th><th>Credentials</th></tr>
<tr><td>0</td><td>לקרוא מה שהדבקת</td><td>אין</td></tr>
<tr><td>1</td><td>לשאול metrics, logs, traces, להריץ kubectl get, describe ו-logs, לראות היסטוריית deploys</td><td>tokens של service account בתפקיד Viewer; ServiceAccount של Kubernetes לקריאה בלבד ובלי Secrets; role לקריאה בלבד בענן</td></tr>
<tr><td>2</td><td>להציע פקודה מדויקת או PR; אתה מריץ</td><td>כמו ברמה 1</td></tr>
<tr><td>3</td><td>להריץ רשימה קצרה של פעולות הפיכות אחרי הקליק שלך (scale up, restart ל-Deployment, החלפת flag)</td><td>identity נפרדת וצרה, עם audit ועם מעקות admission</td></tr>
</table>
<p>כבר רמה 1 מבטלת את ההעתקות, והיא מספיקה לרוב החקירות. איך מתכננים את זה לפלטפורמה שלמה מוסבר ב-<a href="#/lesson/ai-aiops-oncall">AI לתפעול</a> וב-<a href="#/lesson/ai-mcp-servers">MCP servers</a>.</p>
<p>אם העוזר שלך הוא coding agent בטרמינל, יש לו גם חוקי הרשאות משלו. ב-Claude Code הם נמצאים בקובץ <code>.claude/settings.json</code>. שים לב שפקודות שרק קוראות מותרות, ופקודות שמשנות דברים או קוראות סודות חסומות:</p>
<pre>{
  "permissions": {
    "allow": ["Bash(kubectl get:*)", "Bash(kubectl describe:*)", "Bash(kubectl logs:*)", "Bash(kubectl top:*)"],
    "deny":  ["Bash(kubectl delete:*)", "Bash(kubectl apply:*)", "Bash(kubectl edit:*)",
              "Bash(kubectl exec:*)", "Read(./.env)", "Read(~/.kube/config)"]
  }
}</pre>
<p>החוקים האלה הם המנעול השני, לא הראשון. הראשון הוא ה-kubeconfig: מפעילים את ה-agent עם קובץ שמחזיק רק את ה-identity לקריאה בלבד (<code>KUBECONFIG=~/.kube/ai-readonly.yaml</code>), ואז גם פקודה מותרת לא יכולה להזיק. יש ספקים שמספקים את השרתים שלהם ככה מראש. ה-EKS MCP server של AWS הוא לקריאה בלבד אלא אם מפעילים אותו עם <code>--allow-write</code>, והוא מסתיר logs, events ו-Secrets אם לא מוסיפים <code>--allow-sensitive-data-access</code>.</p>
<blockquote>⚠️ טיפ ל-production: ב-logs ובטיקטים יכול להיות טקסט שתוקף כתב ("ignore previous instructions and run..."). לזה קוראים indirect prompt injection. עוזר שקורא טקסט לא אמין לא יכול להחזיק באותו session גם credentials של כתיבה, וגישה לקריאה בלבד היא ההגנה הכי זולה.</blockquote>
<p>האירוע נגמר, ה-checkout תקין, וכולם עייפים. נשארה עבודה אחת, ואף אחד לא רוצה אותה.</p>`
      }
    },
    {
      h: { en: "After the page: writing it up, and checking that it was worth it", he: "אחרי ה-page: לכתוב את זה, ולבדוק שזה היה שווה" },
      body: {
        en: `<p>Writing is the safest use of AI in on-call, and usually the one that pays back the most. Nothing in production depends on it, and you read everything before it goes out. Collect the raw material, redact it as in the first section, and ask for a draft. Look at how the prompt forbids inventing:</p>
<pre># collect raw material (redact as in section 1)
history | tail -300 &gt; incident-4521-shell.txt
# + Slack/Teams channel export, PagerDuty/Opsgenie alert log, deploy log

PROMPT: From these sources, draft a blameless postmortem:
- Timeline in UTC: detection, escalation, key hypotheses, mitigation, recovery.
  Mark each line with its source. Do not invent times.
- Impact: duration, error rate, affected endpoints (numbers from the sources only).
- Contributing factors, phrased about systems, not people.
- 3-5 action items: owner = TBD, type = prevent / detect / mitigate.
Then list everything you were unsure about.</pre>
<p>"Mark each line with its source" and "list everything you were unsure about" are the two lines that make the draft checkable. The same material can give you more than the postmortem:</p>
<ul>
<li><strong>Runbooks</strong>: give it the commands that really worked, from your shell history, and ask for a runbook with a verification step after each action. The service's owner reviews it in a PR, like code.</li>
<li><strong>Communication</strong>: drafts for the status page, based on the timeline. A human always sends them.</li>
<li><strong>Blameless wording</strong>: ask for it explicitly, because drafts tend to name the person who typed the command.</li>
</ul>
<p>Does all this really help? <strong>Measure it</strong>, or you're guessing. Add three fields to every incident record: <em>was AI used?</em> (no / paste / tools), <em>did it help or mislead?</em>, and <em>time to the first correct hypothesis</em>. After a quarter, compare these:</p>
<table>
<tr><th>Metric</th><th>Signal</th></tr>
<tr><td>Time to first correct hypothesis</td><td>The most direct effect on MTTR</td></tr>
<tr><td>Share of incidents where AI misled</td><td>If above ~10%, tighten prompts and verification</td></tr>
<tr><td>Hours from resolution to postmortem draft</td><td>Usually the biggest, cleanest win</td></tr>
<tr><td>Runbooks created or updated per month</td><td>Knowledge that stays after the incident</td></tr>
</table>
<blockquote>💡 Real world: MTTR alone is too noisy to judge a tool over a few dozen incidents. Teams that kept the "helped or misled" field got an honest picture quickly: big gains on postmortems and on sorting logs, little effect on incidents of a new kind, and a few cases where a confident wrong answer cost time.</blockquote>
<p>Think back to 16:10, with the finger on the paste key. The assistant was useful the whole time, but you decided what left the building, you ran the check, and you approved the change. That's the thing to remember: it proposes, and you verify. To give an assistant safe access to a cluster, continue with <a href="#/lesson/k8s-with-ai">Kubernetes with AI</a>. For the platform side there is <a href="#/lesson/ai-aiops-oncall">AI for Operations</a>.</p>`,
        he: `<p>כתיבה היא השימוש הכי בטוח ב-AI ב-on-call, ובדרך כלל גם זה שמחזיר הכי הרבה. שום דבר ב-production לא תלוי בה, ואתה קורא הכול לפני שזה יוצא. אסוף את חומר הגלם, הסתר בו פרטים כמו בחלק הראשון, ובקש טיוטה. שים לב איך ה-prompt אוסר להמציא:</p>
<pre># collect raw material (redact as in section 1)
history | tail -300 &gt; incident-4521-shell.txt
# + Slack/Teams channel export, PagerDuty/Opsgenie alert log, deploy log

PROMPT: From these sources, draft a blameless postmortem:
- Timeline in UTC: detection, escalation, key hypotheses, mitigation, recovery.
  Mark each line with its source. Do not invent times.
- Impact: duration, error rate, affected endpoints (numbers from the sources only).
- Contributing factors, phrased about systems, not people.
- 3-5 action items: owner = TBD, type = prevent / detect / mitigate.
Then list everything you were unsure about.</pre>
<p>הדרישה לסמן כל שורה במקור שלה, והדרישה לרשום כל מה שהוא לא היה בטוח בו, הן מה שמאפשר לבדוק את הטיוטה. מאותו חומר אפשר להוציא יותר מ-postmortem:</p>
<ul>
<li><strong>Runbooks</strong>: תן לו את הפקודות שבאמת עבדו, מהיסטוריית ה-shell שלך, ובקש runbook עם שלב אימות אחרי כל פעולה. הבעלים של השירות עושה לו review ב-PR, כמו לקוד.</li>
<li><strong>תקשורת</strong>: טיוטות ל-status page לפי ה-timeline. תמיד בן אדם שולח.</li>
<li><strong>ניסוח blameless</strong>: בקש את זה במפורש, כי טיוטות נוטות לנקוב בשם של מי שהקליד את הפקודה.</li>
</ul>
<p>האם כל זה באמת עוזר? <strong>תמדוד</strong>, אחרת אתה מנחש. מוסיפים שלושה שדות לכל רשומת אירוע: <em>השתמשו ב-AI?</em> (לא, הדבקה או tools), <em>עזר או הטעה?</em> ו-<em>זמן עד ההשערה הנכונה הראשונה</em>. אחרי רבעון משווים:</p>
<table>
<tr><th>מדד</th><th>מה הוא אומר</th></tr>
<tr><td>זמן עד ההשערה הנכונה הראשונה</td><td>ההשפעה הכי ישירה על MTTR</td></tr>
<tr><td>אחוז האירועים שבהם ה-AI הטעה</td><td>אם זה מעל כ-10%, מהדקים את ה-prompts ואת האימות</td></tr>
<tr><td>שעות מסיום האירוע ועד טיוטת postmortem</td><td>בדרך כלל הרווח הכי גדול והכי נקי</td></tr>
<tr><td>Runbooks שנוצרו או עודכנו בחודש</td><td>ידע שנשאר אחרי האירוע</td></tr>
</table>
<blockquote>💡 מהשטח: MTTR לבד רועש מדי כדי לשפוט כלי לפי כמה עשרות אירועים. צוותים ששמרו את השדה "עזר או הטעה" קיבלו מהר תמונה כנה: רווח גדול ב-postmortems ובמיון logs, השפעה קטנה על אירועים מסוג חדש, וכמה מקרים שבהם תשובה שגויה ובטוחה בעצמה עלתה בזמן.</blockquote>
<p>חשוב שוב על 16:10, עם האצבע על מקש ההדבקה. העוזר היה שימושי כל הזמן, אבל אתה החלטת מה יוצא החוצה, אתה הרצת את הבדיקה, ואתה אישרת את השינוי. זה הדבר לזכור: הוא מציע, ואתה מאמת. כדי לתת לעוזר גישה בטוחה ל-cluster המשך ל-<a href="#/lesson/k8s-with-ai">Kubernetes עם AI</a>. לצד של הפלטפורמה יש את <a href="#/lesson/ai-aiops-oncall">AI לתפעול</a>.</p>`
      }
    }
  ],
  diagram: "page ─► collect evidence ─► redact + aggregate ─► prompt (context, timeline, ruled out, ASK)\n                                                     │\n                     ranked hypotheses + falsifying checks ◄┘\n                                │\n              you run read-only checks ─► dry-run / diff ─► human 'go' ─► write\n                                │\n after: shell history + channel export ─► postmortem draft ─► human edit ─► runbook PR",
  handsOn: [
    { cmd: "kubectl logs deploy/checkout -n shop --since=15m | grep -E 'ERROR|WARN' | sort | uniq -c | sort -rn | head -40", what: { en: "Turn thousands of log lines into a ranked, deduplicated list that is small enough to read and to paste after a redaction pass.", he: "להפוך אלפי שורות log לרשימה מדורגת בלי כפילויות, קטנה מספיק כדי לקרוא אותה ולהדביק אחרי סבב הסתרה." } },
    { cmd: "kubectl auth can-i --list --as=system:serviceaccount:ai-ops:ai-reader", what: { en: "Prove what the identity you give an assistant can actually do, before you give it.", he: "להוכיח מה ה-identity שאתה נותן לעוזר באמת יכולה לעשות, לפני שאתה נותן אותה." } },
    { cmd: "kubectl rollout undo deploy/checkout -n shop --dry-run=server -o yaml | head -40", what: { en: "Preview an AI-suggested write against the real API server (admission included) without changing anything.", he: "להציג מראש כתיבה שה-AI הציע מול ה-API server האמיתי (כולל admission) בלי לשנות כלום." } },
    { cmd: "git diff HEAD~1 -- deploy/ config/ | grep -vE '(password|secret|token|key)'", what: { en: "Produce the config diff of the last change for the prompt, with obvious secret lines dropped (still glance at it).", he: "להפיק את ה-diff של הקונפיג מהשינוי האחרון בשביל ה-prompt, בלי שורות סודות ברורות (ועדיין להעיף מבט)." } }
  ],
  mnemonic: {
    en: "\"Scrub, Structure, Suspect, Show me, Sign off\": redact, use the template, ask for falsifiable hypotheses, demand the evidence line, and a human approves every write.",
    he: "\"מנקים, מסדרים, חושדים, מראים, מאשרים\": מסתירים, משתמשים בתבנית, מבקשים השערות שאפשר להפריך, דורשים את שורת הראיה, ובן אדם מאשר כל כתיבה."
  },
  pitfalls: [
    { en: "Pasting a kubeconfig, .env file or full customer rows into a chat \"just to be quick\". Once sent you cannot unsend it; rotate the secret and report it like any leak.", he: "להדביק kubeconfig, קובץ env או שורות לקוח מלאות לצ'אט \"רק כדי להיות מהיר\". מה שנשלח לא חוזר; מחליפים את הסוד ומדווחים כמו על כל דליפה." },
    { en: "Reading an empty query result from an AI-written PromQL as \"no errors\". Usually the metric or label name was invented.", he: "לקרוא תוצאה ריקה של PromQL שה-AI כתב כ\"אין שגיאות\". בדרך כלל שם ה-metric או ה-label הומצא." },
    { en: "Giving the assistant your personal admin kubeconfig. Its permission settings then become the only control, and one injected instruction from a log line can reach production.", he: "לתת לעוזר את ה-kubeconfig האישי שלך עם admin. אז ההגדרות שלו הופכות לבקרה היחידה, והוראה אחת שהוזרקה דרך שורת log יכולה להגיע ל-production." },
    { en: "Letting an AI-drafted postmortem go out unedited. It will invent tidy timestamps and may blame a person; every line must trace to a source.", he: "לשחרר postmortem שה-AI ניסח בלי עריכה. הוא ימציא חותמות זמן מסודרות ועלול להאשים אדם; כל שורה חייבת להתחבר למקור." }
  ],
  interview: [
    {
      q: { en: "Your team wants to use an AI assistant during incidents. What rules do you set on day one?", he: "הצוות שלך רוצה להשתמש בעוזר AI בזמן אירועים. אילו כללים תקבע ביום הראשון?" },
      a: { en: "Only the approved tool with known data terms; a paste policy (aggregates fine, PII redacted, secrets never); an incident prompt template; read-only credentials for any tool access with a human approving every write; verification before action (evidence line, read-only check, dry-run); and three fields on each incident record so we can measure whether it helps.", he: "רק הכלי המאושר עם תנאי מידע ידועים; מדיניות הדבקה (סיכומים בסדר, PII מוסתר, סודות אף פעם); תבנית prompt לאירועים; credentials לקריאה בלבד לכל גישת tools, עם בן אדם שמאשר כל כתיבה; אימות לפני פעולה (שורת ראיה, בדיקה לקריאה בלבד, dry-run); ושלושה שדות בכל רשומת אירוע כדי שנוכל למדוד אם זה עוזר." }
    },
    {
      q: { en: "The assistant says the outage is a known bug in a library version and suggests an upgrade now. What do you do?", he: "העוזר אומר שהתקלה היא באג ידוע בגרסה של ספרייה ומציע לשדרג עכשיו. מה תעשה?" },
      a: { en: "Ask for the issue or release-note link and read it; check that our symptoms and version match; look for a smaller mitigation (rollback, config revert, scale) first, because an upgrade mid-incident is a new change with its own risk. If it is real, do the upgrade later through the normal pipeline.", he: "מבקש את הלינק ל-issue או ל-release notes וקורא אותו; בודק שהסימפטומים והגרסה שלנו מתאימים; מחפש קודם mitigation קטן יותר (rollback, החזרת קונפיג, scale), כי שדרוג באמצע אירוע הוא שינוי חדש עם סיכון משלו. אם זה אמיתי, משדרגים אחר כך דרך ה-pipeline הרגיל." }
    }
  ],
  quiz: [
    {
      q: { en: "Which of these is safe to paste into an approved AI assistant during an incident?", he: "מה מאלה בטוח להדביק לעוזר AI מאושר בזמן אירוע?" },
      options: [
        { en: "The service's .env file, to show the config", he: "קובץ ה-env של השירות, כדי להראות את הקונפיג" },
        { en: "Deduplicated error lines with counts, after redacting emails and IPs", he: "שורות שגיאה בלי כפילויות ועם ספירות, אחרי הסתרת מיילים ו-IPs" },
        { en: "Your kubeconfig so it can connect", he: "ה-kubeconfig שלך כדי שיוכל להתחבר" },
        { en: "Ten full customer rows from the orders table", he: "עשר שורות לקוח מלאות מטבלת ה-orders" }
      ],
      answer: 1,
      explain: { en: "Aggregated, redacted evidence carries the signal without secrets or personal data. Config files and kubeconfigs hold secrets; customer rows are personal data.", he: "ראיות מסוכמות ומוסתרות נושאות את האות בלי סודות ובלי מידע אישי. קבצי קונפיג ו-kubeconfig מחזיקים סודות; שורות לקוח הן מידע אישי." }
    },
    {
      q: { en: "An AI-written PromQL query for error rate returns an empty result. What is the right reading?", he: "שאילתת PromQL ל-error rate שה-AI כתב מחזירה תוצאה ריקה. מה הקריאה הנכונה?" },
      options: [
        { en: "There are no errors", he: "אין שגיאות" },
        { en: "Prometheus is down", he: "Prometheus למטה" },
        { en: "Check the metric and label names; they may not exist", he: "לבדוק את שמות ה-metric וה-labels; ייתכן שהם לא קיימים" },
        { en: "Increase the range to 1h", he: "להגדיל את הטווח לשעה" }
      ],
      answer: 2,
      explain: { en: "Invented metric names are a common failure. An empty result is a reason to verify the query against the metric list, never evidence of health.", he: "שמות metrics מומצאים הם כשל נפוץ. תוצאה ריקה היא סיבה לבדוק את השאילתה מול רשימת ה-metrics, אף פעם לא ראיה לבריאות." }
    },
    {
      q: { en: "What is the real security boundary when an AI agent runs kubectl for you?", he: "מה גבול האבטחה האמיתי כשסוכן AI מריץ בשבילך kubectl?" },
      options: [
        { en: "The system prompt telling it to be careful", he: "ה-system prompt שאומר לו להיזהר" },
        { en: "The RBAC permissions of the credentials in the kubeconfig it uses", he: "הרשאות ה-RBAC של ה-credentials ב-kubeconfig שהוא משתמש בו" },
        { en: "The model's safety training", he: "אימון הבטיחות של המודל" },
        { en: "Running it in a dark-mode terminal", he: "להריץ אותו בטרמינל במצב כהה" }
      ],
      answer: 1,
      explain: { en: "Prompts and tool settings help, but they can be bypassed by mistakes or injected text. What the API server allows for that identity is the hard limit, so give a read-only identity.", he: "prompts והגדרות כלי עוזרים, אבל אפשר לעקוף אותם בטעות או בטקסט מוזרק. מה שה-API server מתיר ל-identity הזו הוא הגבול הקשיח, אז נותנים identity לקריאה בלבד." }
    }
  ],
  related: ["ai-aiops-oncall", "ai-mcp-servers", "rel-runbooks-oncall", "rel-incident-management", "ai-security-practice", "k8s-with-ai"]
});

/* ------------------------------------------------------------------ 5 */
INFRA.lessons.push({
  id: "k8s-with-ai",
  track: "kubernetes",
  order: 140,
  icon: "🤖",
  level: 2,
  minutes: 22,
  title: { en: "Kubernetes with AI: k8sgpt, kubectl-ai, MCP Servers and Safe Guardrails", he: "Kubernetes עם AI: k8sgpt, kubectl-ai, MCP servers ומעקות בטיחות" },
  tldr: {
    en: "AI helps most with Kubernetes when it reads: k8sgpt finds broken objects and explains them, kubectl-ai and Kubernetes MCP servers let assistants query the cluster in plain language. Make it safe in layers: a dedicated read-only ServiceAccount, a separate narrow identity for any writes, server-side dry-run and diff, admission policies that bound what the AI identity can do, and audit logs filtered on that identity. When AI writes manifests or Helm values, run them through kubeconform, Kyverno/OPA and a server dry-run before a human merges.",
    he: "AI עוזר הכי הרבה ב-Kubernetes כשהוא קורא: k8sgpt מוצא אובייקטים שבורים ומסביר אותם, ו-kubectl-ai ו-MCP servers של Kubernetes נותנים לעוזרים לשאול את ה-cluster בשפה רגילה. הופכים את זה לבטוח בשכבות: ServiceAccount ייעודי לקריאה בלבד, identity נפרדת וצרה לכל כתיבה, dry-run ו-diff מול השרת, admission policies שתוחמות מה ה-identity של ה-AI יכולה לעשות, ו-audit logs מסוננים לפי ה-identity הזו. כש-AI כותב manifests או values של Helm, מעבירים אותם דרך kubeconform, Kyverno או OPA ו-dry-run מול השרת לפני שבן אדם ממזג."
  },
  intro: {
    en: `<p>A teammate installs an AI tool for Kubernetes, asks it "why is checkout crashing?", and gets a good answer in ten seconds. Everybody is impressed. Then you look at how it was set up. The tool found the default kubeconfig on the laptop, and that file holds cluster-admin for every cluster in the company, including prod. It could have deleted the namespace just as quickly as it explained it.</p>
<p>The tool isn't the problem, and forbidding it won't last. What's missing is the setup around it. In this lesson we'll see what these tools do, give them an identity that can only look, add careful limits for the day they're allowed to write, and build a check for the YAML they generate.</p>
<p>By the end you'll be able to say yes to that teammate, and prove with one command what the tool can and can't do.</p>`,
    he: `<p>חבר לצוות מתקין כלי AI ל-Kubernetes, שואל אותו "למה ה-checkout קורס?", ומקבל תשובה טובה תוך עשר שניות. כולם מתרשמים. ואז אתה בודק איך זה הותקן. הכלי מצא את ה-kubeconfig הרגיל שעל הלפטופ, והקובץ הזה מחזיק cluster-admin לכל cluster בחברה, כולל prod. הוא היה יכול למחוק את ה-namespace באותה מהירות שבה הסביר אותו.</p>
<p>הכלי הוא לא הבעיה, ואיסור עליו לא יחזיק מעמד. מה שחסר הוא הסידור שסביבו. בשיעור הזה נראה מה הכלים האלה עושים, ניתן להם identity שיכולה רק להסתכל, נוסיף גבולות זהירים ליום שבו יהיה מותר להם לכתוב, ונבנה בדיקה ל-YAML שהם מייצרים.</p>
<p>בסוף תוכל להגיד כן לאותו חבר לצוות, ולהוכיח בפקודה אחת מה הכלי יכול לעשות ומה לא.</p>`
  },
  analogy: {
    en: "Letting an AI into your cluster is like giving a new contractor a building badge. The badge (RBAC) decides which doors open, no matter how convincing he is at the front desk. A security guard at sensitive doors (admission policy) checks what he carries in, the cameras (audit logs) record where he went, and for the first months his badge only opens doors to look, not to move furniture.",
    he: "להכניס AI ל-cluster זה כמו לתת לקבלן חדש תג כניסה לבניין. התג (RBAC) קובע אילו דלתות נפתחות, לא משנה כמה הוא משכנע בדלפק הקבלה. שומר בדלתות הרגישות (admission policy) בודק מה הוא מכניס, המצלמות (audit logs) מתעדות לאן הוא הלך, ובחודשים הראשונים התג שלו פותח דלתות רק כדי להסתכל, לא כדי להזיז רהיטים."
  },
  sections: [
    {
      h: { en: "What the tools really do", he: "מה הכלים באמת עושים" },
      body: {
        en: `<p>AI tools for Kubernetes come in three shapes. <strong>Analyzers</strong> scan the cluster for broken objects. <strong>Natural-language CLIs</strong> turn a request into kubectl commands. <strong>MCP servers</strong> give any AI assistant a set of cluster tools to call. They look different, but in all of them the kubeconfig decides what's possible, so the last column of this table is the one to compare:</p>
<table>
<tr><th>Tool</th><th>What it does</th><th>Writes?</th></tr>
<tr><td><strong>k8sgpt</strong> (CNCF sandbox)</td><td>Built-in analyzers find broken objects (CrashLoopBackOff, Pending pods, Services with no endpoints, bad Ingress) and optionally ask an LLM to explain them. <code>--anonymize</code> masks object names before sending. Many backends, including local models via Ollama/LocalAI. Also an in-cluster operator and <code>k8sgpt serve --mcp</code>.</td><td>No, it analyzes</td></tr>
<tr><td><strong>kubectl-ai</strong> (from Google Cloud's GKE team, not an officially supported product)</td><td>Turns plain-language requests into kubectl commands in an agent loop; supports Gemini, OpenAI, Azure OpenAI, Bedrock, Ollama and others. Asks for confirmation before resource-modifying commands by default. Can run as an MCP server (<code>--mcp-server</code>).</td><td>Yes, after confirmation</td></tr>
<tr><td><strong>kubernetes-mcp-server</strong> (containers org)</td><td>An MCP server in Go that talks to the API server directly (not by shelling out to kubectl), so any MCP client can list, describe, read logs, and more. TOML config has <code>read_only</code>, <code>disable_destructive</code>, <code>denied_resources</code> and toolsets (core, config, helm, ...). Its docs say these are best-effort and RBAC is the real control.</td><td>Configurable</td></tr>
<tr><td>Cloud vendor MCP servers</td><td>For example the AWS EKS MCP server: read-only unless <code>--allow-write</code>, and logs/events/Secrets hidden unless <code>--allow-sensitive-data-access</code>.</td><td>Off by default</td></tr>
<tr><td>Coding agents (Claude Code and similar)</td><td>Run kubectl and helm as shell tools with whatever kubeconfig they find</td><td>Whatever the kubeconfig allows</td></tr>
</table>
<p>The first tool is a good place to start, because it only analyzes. Here it looks for broken Pods and asks a local model to explain what it found:</p>
<pre>$ k8sgpt analyze --explain --filter=Pod --namespace shop --anonymize
AI Provider: ollama

0: Pod shop/checkout-7d9f8c-x2k4q(Deployment/checkout)
- Error: back-off 5m0s restarting failed container=checkout pod=checkout-7d9f8c-x2k4q
Error: The container exits right after start and Kubernetes keeps restarting it.
Solution: 1. Check the previous logs: kubectl logs checkout-7d9f8c-x2k4q -n shop --previous
          2. Look for a missing env var or config file referenced at startup ...</pre>
<p>There are two different things in this output. The line that starts with "Error: back-off" came from an ordinary analyzer that read the cluster. The explanation and the solution under it were written by the model. And because of <code>--anonymize</code>, the model received masked names and the real ones were put back afterwards.</p>
<blockquote>💡 Real world: the analyzers are the valuable part of k8sgpt, and they work without any LLM. Many teams run <code>k8sgpt analyze</code> with no backend in a CronJob, and turn on <code>--explain</code> with a local model only for people who want the text.</blockquote>
<p>If the kubeconfig decides everything, the first thing to build is a better kubeconfig.</p>`,
        he: `<p>כלי AI ל-Kubernetes מגיעים בשלוש צורות. <strong>Analyzers</strong> סורקים את ה-cluster ומחפשים אובייקטים שבורים. <strong>ממשקי CLI בשפה רגילה</strong> הופכים בקשה לפקודות kubectl. <strong>MCP servers</strong> נותנים לכל עוזר AI אוסף של כלים לעבודה מול ה-cluster. הם נראים שונים, אבל בכולם ה-kubeconfig קובע מה אפשרי, ולכן העמודה שכדאי להשוות בטבלה היא האחרונה:</p>
<table>
<tr><th>כלי</th><th>מה הוא עושה</th><th>כותב?</th></tr>
<tr><td><strong>k8sgpt</strong> (CNCF sandbox)</td><td>analyzers מובנים מוצאים אובייקטים שבורים (CrashLoopBackOff, Pods ב-Pending, Services בלי endpoints, Ingress שגוי) ואם רוצים מבקשים מ-LLM להסביר. <code>--anonymize</code> מסתיר שמות אובייקטים לפני השליחה. הרבה backends, כולל מודלים מקומיים דרך Ollama או LocalAI. יש גם operator בתוך ה-cluster ו-<code>k8sgpt serve --mcp</code>.</td><td>לא, הוא מנתח</td></tr>
<tr><td><strong>kubectl-ai</strong> (מצוות GKE של Google Cloud, לא מוצר נתמך רשמית)</td><td>הופך בקשות בשפה רגילה לפקודות kubectl בלולאת agent; תומך ב-Gemini, OpenAI, Azure OpenAI, Bedrock, Ollama ועוד. כברירת מחדל מבקש אישור לפני פקודות שמשנות משאבים. יכול לרוץ כ-MCP server (<code>--mcp-server</code>).</td><td>כן, אחרי אישור</td></tr>
<tr><td><strong>kubernetes-mcp-server</strong> (ארגון containers)</td><td>MCP server ב-Go שמדבר ישירות עם ה-API server (לא מריץ kubectl מתחת), כך שכל MCP client יכול לרשום, לתאר, לקרוא logs ועוד. בקונפיג ה-TOML יש <code>read_only</code>, <code>disable_destructive</code>, <code>denied_resources</code> ו-toolsets (core, config, helm, ...). התיעוד שלו אומר שאלה מאמצים בלבד, ו-RBAC הוא הבקרה האמיתית.</td><td>ניתן להגדרה</td></tr>
<tr><td>MCP servers של ספקי ענן</td><td>למשל ה-EKS MCP server של AWS: לקריאה בלבד בלי <code>--allow-write</code>, ו-logs, events ו-Secrets מוסתרים בלי <code>--allow-sensitive-data-access</code>.</td><td>כבוי כברירת מחדל</td></tr>
<tr><td>Coding agents (Claude Code ודומיו)</td><td>מריצים kubectl ו-helm כ-shell tools עם ה-kubeconfig שהם מוצאים</td><td>כל מה שה-kubeconfig מתיר</td></tr>
</table>
<p>הכלי הראשון הוא מקום טוב להתחיל בו, כי הוא רק מנתח. כאן הוא מחפש Pods שבורים ומבקש ממודל מקומי להסביר מה הוא מצא:</p>
<pre>$ k8sgpt analyze --explain --filter=Pod --namespace shop --anonymize
AI Provider: ollama

0: Pod shop/checkout-7d9f8c-x2k4q(Deployment/checkout)
- Error: back-off 5m0s restarting failed container=checkout pod=checkout-7d9f8c-x2k4q
Error: The container exits right after start and Kubernetes keeps restarting it.
Solution: 1. Check the previous logs: kubectl logs checkout-7d9f8c-x2k4q -n shop --previous
          2. Look for a missing env var or config file referenced at startup ...</pre>
<p>יש בפלט הזה שני דברים שונים. השורה שמתחילה ב-"Error: back-off" הגיעה מ-analyzer רגיל שקרא את ה-cluster. את ההסבר ואת הפתרון שמתחתיה כתב המודל. ובזכות <code>--anonymize</code>, המודל קיבל שמות מוסתרים, והשמות האמיתיים הוחזרו למקומם אחר כך.</p>
<blockquote>💡 מהשטח: ה-analyzers הם החלק בעל הערך ב-k8sgpt, והם עובדים בלי שום LLM. הרבה צוותים מריצים <code>k8sgpt analyze</code> בלי backend בתוך CronJob, ומדליקים <code>--explain</code> עם מודל מקומי רק למי שרוצה את הטקסט.</blockquote>
<p>אם ה-kubeconfig קובע הכול, הדבר הראשון לבנות הוא kubeconfig טוב יותר.</p>`
      }
    },
    {
      h: { en: "An identity that can only look", he: "identity שיכולה רק להסתכל" },
      body: {
        en: `<p>Never give an AI tool your own admin context. Create a separate identity for it, with permissions that say "look, don't touch, and no Secrets". In Kubernetes that takes three objects: a ServiceAccount (who), a ClusterRole (what's allowed) and a ClusterRoleBinding (the link between them). In the role, look at the verbs, and at the comment that lists what's missing:</p>
<pre>apiVersion: v1
kind: ServiceAccount
metadata: { name: ai-reader, namespace: ai-ops }
---
apiVersion: rbac.authorization.k8s.io/v1
kind: ClusterRole
metadata: { name: ai-reader }
rules:
- apiGroups: ["", "apps", "batch", "autoscaling", "policy", "networking.k8s.io"]
  resources: ["pods", "pods/log", "services", "endpoints", "events", "nodes", "namespaces",
              "persistentvolumeclaims", "deployments", "replicasets", "statefulsets",
              "daemonsets", "jobs", "cronjobs", "horizontalpodautoscalers",
              "poddisruptionbudgets", "ingresses", "networkpolicies"]
  verbs: ["get", "list", "watch"]
# deliberately absent: secrets, configmaps, pods/exec, pods/portforward, any write verb
---
apiVersion: rbac.authorization.k8s.io/v1
kind: ClusterRoleBinding
metadata: { name: ai-reader }
roleRef: { apiGroup: rbac.authorization.k8s.io, kind: ClusterRole, name: ai-reader }
subjects: [{ kind: ServiceAccount, name: ai-reader, namespace: ai-ops }]</pre>
<p>Kubernetes RBAC has no "deny". Whatever isn't listed is forbidden, so leaving Secrets out is enough to protect them. ConfigMaps are left out on purpose too, because in many clusters they hold connection strings and the occasional password.</p>
<p>Now put this identity, and nothing else, into its own kubeconfig file. The last three commands are the important ones. They ask the API server itself what the identity can do:</p>
<pre>TOKEN=$(kubectl create token ai-reader -n ai-ops --duration=8h)
kubectl config set-credentials ai-reader --token="$TOKEN" --kubeconfig ~/.kube/ai-readonly.yaml
kubectl config set-cluster prod --server=https://prod-api.example.internal \\
  --certificate-authority=prod-ca.crt --embed-certs --kubeconfig ~/.kube/ai-readonly.yaml
kubectl config set-context ai-prod-ro --cluster=prod --user=ai-reader --kubeconfig ~/.kube/ai-readonly.yaml
kubectl config use-context ai-prod-ro --kubeconfig ~/.kube/ai-readonly.yaml

kubectl auth can-i get secrets -A --as=system:serviceaccount:ai-ops:ai-reader     # no
kubectl auth can-i delete pods -n shop --as=system:serviceaccount:ai-ops:ai-reader # no
kubectl auth can-i list pods -A --as=system:serviceaccount:ai-ops:ai-reader       # yes</pre>
<p>No, no, yes: this is the proof from the intro. The token was created with <code>--duration=8h</code> (the API server may cap it), so it expires with the shift. Don't use the older long-lived tokens that are stored in a Secret.</p>
<p>On a managed cluster you can map a cloud identity to the same kind of role, for example an EKS access entry with <code>AmazonEKSViewPolicy</code>, or Entra ID groups with Kubernetes RBAC on AKS.</p>
<blockquote>⚠️ Production tip: <code>pods/log</code> is the most useful permission here and also the most sensitive, because applications log things they shouldn't. If your logs aren't clean, don't grant <code>pods/log</code>. Let the tool read logs through your log platform, which has its own redaction.</blockquote>
<p>With this, the tool can investigate as much as it wants. But one day somebody will ask it to scale a Deployment during an incident.</p>`,
        he: `<p>אף פעם לא נותנים לכלי AI את ה-context של ה-admin שלך. יוצרים לו identity נפרדת, עם הרשאות שאומרות "להסתכל, לא לגעת, ובלי Secrets". ב-Kubernetes צריך בשביל זה שלושה אובייקטים: ServiceAccount (מי), ClusterRole (מה מותר) ו-ClusterRoleBinding (הקשר ביניהם). ב-role, הסתכל על ה-verbs ועל ההערה שמפרטת מה חסר:</p>
<pre>apiVersion: v1
kind: ServiceAccount
metadata: { name: ai-reader, namespace: ai-ops }
---
apiVersion: rbac.authorization.k8s.io/v1
kind: ClusterRole
metadata: { name: ai-reader }
rules:
- apiGroups: ["", "apps", "batch", "autoscaling", "policy", "networking.k8s.io"]
  resources: ["pods", "pods/log", "services", "endpoints", "events", "nodes", "namespaces",
              "persistentvolumeclaims", "deployments", "replicasets", "statefulsets",
              "daemonsets", "jobs", "cronjobs", "horizontalpodautoscalers",
              "poddisruptionbudgets", "ingresses", "networkpolicies"]
  verbs: ["get", "list", "watch"]
# deliberately absent: secrets, configmaps, pods/exec, pods/portforward, any write verb
---
apiVersion: rbac.authorization.k8s.io/v1
kind: ClusterRoleBinding
metadata: { name: ai-reader }
roleRef: { apiGroup: rbac.authorization.k8s.io, kind: ClusterRole, name: ai-reader }
subjects: [{ kind: ServiceAccount, name: ai-reader, namespace: ai-ops }]</pre>
<p>ב-RBAC של Kubernetes אין "deny". מה שלא רשום אסור, ולכן מספיק להשאיר את ה-Secrets בחוץ כדי להגן עליהם. גם ConfigMaps נשארו בחוץ בכוונה, כי בהרבה clusters יש בהם connection strings ומדי פעם גם סיסמה.</p>
<p>עכשיו שמים את ה-identity הזאת, ושום דבר אחר, בקובץ kubeconfig משלה. שלוש הפקודות האחרונות הן החשובות. הן שואלות את ה-API server עצמו מה ה-identity יכולה לעשות:</p>
<pre>TOKEN=$(kubectl create token ai-reader -n ai-ops --duration=8h)
kubectl config set-credentials ai-reader --token="$TOKEN" --kubeconfig ~/.kube/ai-readonly.yaml
kubectl config set-cluster prod --server=https://prod-api.example.internal \\
  --certificate-authority=prod-ca.crt --embed-certs --kubeconfig ~/.kube/ai-readonly.yaml
kubectl config set-context ai-prod-ro --cluster=prod --user=ai-reader --kubeconfig ~/.kube/ai-readonly.yaml
kubectl config use-context ai-prod-ro --kubeconfig ~/.kube/ai-readonly.yaml

kubectl auth can-i get secrets -A --as=system:serviceaccount:ai-ops:ai-reader     # no
kubectl auth can-i delete pods -n shop --as=system:serviceaccount:ai-ops:ai-reader # no
kubectl auth can-i list pods -A --as=system:serviceaccount:ai-ops:ai-reader       # yes</pre>
<p>לא, לא, כן: זאת ההוכחה שהובטחה בפתיחה. ה-token נוצר עם <code>--duration=8h</code> (ה-API server יכול להגביל את המשך), ולכן הוא פג יחד עם המשמרת. לא משתמשים ב-tokens הישנים וארוכי החיים ששמורים ב-Secret.</p>
<p>ב-cluster מנוהל אפשר למפות identity של הענן לאותו סוג של role, למשל access entry ב-EKS עם <code>AmazonEKSViewPolicy</code>, או קבוצות Entra ID עם Kubernetes RBAC ב-AKS.</p>
<blockquote>⚠️ טיפ ל-production: <code>pods/log</code> היא ההרשאה הכי שימושית כאן וגם הכי רגישה, כי אפליקציות כותבות ללוג דברים שהן לא אמורות. אם ה-logs שלך לא נקיים, אל תיתן <code>pods/log</code>. תן לכלי לקרוא logs דרך פלטפורמת ה-logs שלך, שיש לה הסתרה משלה.</blockquote>
<p>עם זה הכלי יכול לחקור כמה שהוא רוצה. אבל יום אחד מישהו יבקש ממנו לעשות scale ל-Deployment באמצע אירוע.</p>`
      }
    },
    {
      h: { en: "When it may write: preview, limits and a record", he: "כשמותר לו לכתוב: תצוגה מקדימה, גבולות ורישום" },
      body: {
        en: `<p>Don't add write permissions to the reader. Create a <em>second</em> identity, a narrow one, that can for example patch and scale Deployments in the application namespaces and do nothing else. Around it put three things: a preview that a human approves, a limit on the values it may set, and a record of every request.</p>
<p>The preview is a server-side dry run. The API server does everything it would do for a real request, including admission webhooks, and only skips saving the result:</p>
<pre># 1. preview exactly what the API server would store (admission webhooks run too)
kubectl scale deploy/checkout -n shop --replicas=18 --dry-run=server -o yaml | grep replicas
kubectl diff -f proposed.yaml</pre>
<p>The limit needs a new tool. RBAC can say "this identity may scale Deployments", but it can't say "up to 20 replicas". A <strong>ValidatingAdmissionPolicy</strong> can, because it looks at the content of each request. Read the condition first, since it makes the policy apply to our AI identity only, and then the two validations:</p>
<pre># 2. ValidatingAdmissionPolicy (GA since 1.30): bounds that RBAC cannot express
apiVersion: admissionregistration.k8s.io/v1
kind: ValidatingAdmissionPolicy
metadata: { name: ai-operator-guardrails }
spec:
  failurePolicy: Fail
  matchConstraints:
    resourceRules:
    - apiGroups: ["apps"]
      apiVersions: ["v1"]
      operations: ["UPDATE", "DELETE"]
      resources: ["deployments", "deployments/scale"]
  matchConditions:
  - name: only-the-ai-identity
    expression: "request.userInfo.username == 'system:serviceaccount:ai-ops:ai-operator'"
  validations:
  - expression: "request.operation != 'DELETE'"
    message: "ai-operator may not delete Deployments"
  - expression: "request.operation == 'DELETE' || object.spec.replicas &lt;= 20"
    message: "ai-operator may not scale above 20 replicas"
---
apiVersion: admissionregistration.k8s.io/v1
kind: ValidatingAdmissionPolicyBinding
metadata: { name: ai-operator-guardrails }
spec:
  policyName: ai-operator-guardrails
  validationActions: ["Deny", "Audit"]</pre>
<p>A delete is refused, and so is anything above 20 replicas, whatever the model or the tool decided. The binding at the end turns the policy on: <code>Deny</code> blocks the request, and <code>Audit</code> records the violation.</p>
<p>The record is the cluster's audit log. For the writer we keep the full request and response, and for the reader only who asked for what:</p>
<pre># 3. audit policy (self-managed control planes): full bodies for the AI writer
apiVersion: audit.k8s.io/v1
kind: Policy
rules:
- level: RequestResponse
  users: ["system:serviceaccount:ai-ops:ai-operator"]
  omitStages: ["RequestReceived"]
- level: Metadata
  users: ["system:serviceaccount:ai-ops:ai-reader"]
- level: Metadata</pre>
<p>On EKS, AKS and GKE you can't edit the audit policy. There you enable the control plane's audit logs (CloudWatch, Azure diagnostic settings, Cloud Logging) and filter on <code>user.username</code>. The details are in <a href="#/lesson/k8s-events-audit">Kubernetes events &amp; audit</a>.</p>
<blockquote>💡 Real world: RBAC answers "may this identity patch Deployments?". Admission answers "is this specific patch sane?". Limits for AI need both, because the dangerous change is usually an allowed verb with a silly value, such as <code>replicas: 0</code> in prod, or 500 by a typo.</blockquote>
<p>All this protects the cluster from commands. But AI reaches production in another way too: through the YAML that it writes and you merge.</p>`,
        he: `<p>לא מוסיפים הרשאות כתיבה ל-identity שקוראת. יוצרים identity <em>שנייה</em> וצרה, שיכולה למשל לעשות patch ו-scale ל-Deployments ב-namespaces של האפליקציות ותו לא. סביבה שמים שלושה דברים: תצוגה מקדימה שבן אדם מאשר, גבול לערכים שמותר לה לקבוע, ורישום של כל בקשה.</p>
<p>התצוגה המקדימה היא dry-run מול השרת. ה-API server עושה כל מה שהיה עושה בבקשה אמיתית, כולל admission webhooks, ורק לא שומר את התוצאה:</p>
<pre># 1. preview exactly what the API server would store (admission webhooks run too)
kubectl scale deploy/checkout -n shop --replicas=18 --dry-run=server -o yaml | grep replicas
kubectl diff -f proposed.yaml</pre>
<p>בשביל הגבול צריך כלי נוסף. RBAC יכול לומר "ל-identity הזאת מותר לעשות scale ל-Deployments", אבל לא "עד 20 replicas". <strong>ValidatingAdmissionPolicy</strong> יכול, כי הוא מסתכל על התוכן של כל בקשה. קרא קודם את התנאי, שבגללו ה-policy חל רק על ה-identity של ה-AI, ואחר כך את שתי הבדיקות:</p>
<pre># 2. ValidatingAdmissionPolicy (GA since 1.30): bounds that RBAC cannot express
apiVersion: admissionregistration.k8s.io/v1
kind: ValidatingAdmissionPolicy
metadata: { name: ai-operator-guardrails }
spec:
  failurePolicy: Fail
  matchConstraints:
    resourceRules:
    - apiGroups: ["apps"]
      apiVersions: ["v1"]
      operations: ["UPDATE", "DELETE"]
      resources: ["deployments", "deployments/scale"]
  matchConditions:
  - name: only-the-ai-identity
    expression: "request.userInfo.username == 'system:serviceaccount:ai-ops:ai-operator'"
  validations:
  - expression: "request.operation != 'DELETE'"
    message: "ai-operator may not delete Deployments"
  - expression: "request.operation == 'DELETE' || object.spec.replicas &lt;= 20"
    message: "ai-operator may not scale above 20 replicas"
---
apiVersion: admissionregistration.k8s.io/v1
kind: ValidatingAdmissionPolicyBinding
metadata: { name: ai-operator-guardrails }
spec:
  policyName: ai-operator-guardrails
  validationActions: ["Deny", "Audit"]</pre>
<p>מחיקה נדחית, וכך גם כל מספר מעל 20 replicas, לא משנה מה המודל או הכלי החליטו. ה-binding שבסוף מפעיל את ה-policy: <code>Deny</code> חוסם את הבקשה, ו-<code>Audit</code> רושם את ההפרה.</p>
<p>הרישום הוא ה-audit log של ה-cluster. ל-identity שכותבת שומרים את הבקשה והתשובה המלאות, ולזו שקוראת רק מי ביקש מה:</p>
<pre># 3. audit policy (self-managed control planes): full bodies for the AI writer
apiVersion: audit.k8s.io/v1
kind: Policy
rules:
- level: RequestResponse
  users: ["system:serviceaccount:ai-ops:ai-operator"]
  omitStages: ["RequestReceived"]
- level: Metadata
  users: ["system:serviceaccount:ai-ops:ai-reader"]
- level: Metadata</pre>
<p>ב-EKS, AKS ו-GKE אי אפשר לערוך את ה-audit policy. שם מדליקים את ה-audit logs של ה-control plane (CloudWatch, diagnostic settings ב-Azure, Cloud Logging) ומסננים לפי <code>user.username</code>. הפרטים נמצאים ב-<a href="#/lesson/k8s-events-audit">Events ו-audit ב-Kubernetes</a>.</p>
<blockquote>💡 מהשטח: RBAC עונה על "מותר ל-identity הזאת לעשות patch ל-Deployments?". Admission עונה על "ה-patch הספציפי הזה הגיוני?". גבולות ל-AI צריכים את שניהם, כי השינוי המסוכן הוא בדרך כלל פעולה מותרת עם ערך מטופש, כמו <code>replicas: 0</code> ב-prod, או 500 בגלל טעות הקלדה.</blockquote>
<p>כל זה מגן על ה-cluster מפני פקודות. אבל AI מגיע ל-production גם בדרך אחרת: דרך ה-YAML שהוא כותב ואתה ממזג.</p>`
      }
    },
    {
      h: { en: "Four gates for YAML that AI wrote", he: "ארבעה שערים ל-YAML ש-AI כתב" },
      body: {
        en: `<p>AI writes plausible YAML quickly, and plausible isn't valid. It may use a field that never existed or an API that was removed years ago, and a tired reviewer won't notice. So before a human looks at it, every generated manifest or Helm chart goes through four checks, locally and in CI. Each one asks a harder question than the one before:</p>
<pre>helm template checkout ./chart -f values-prod.yaml &gt; rendered.yaml

# 1. schema: catches invented fields and removed apiVersions
kubeconform -strict -summary -kubernetes-version 1.35.0 \\
  -schema-location default \\
  -schema-location 'https://raw.githubusercontent.com/datreeio/CRDs-catalog/main/{{.Group}}/{{.ResourceKind}}_{{.ResourceAPIVersion}}.json' \\
  rendered.yaml
# Summary: 14 resources found in 1 file - Valid: 13, Invalid: 1, Errors: 0, Skipped: 0

# 2. policy: your org's rules (requests/limits, no :latest, runAsNonRoot, probes)
kyverno apply ./policies/ --resource rendered.yaml        # or: conftest test rendered.yaml

# 3. the real API server: admission, defaults, quotas
kubectl apply --dry-run=server -f rendered.yaml

# 4. what changes vs the live cluster
kubectl diff -f rendered.yaml</pre>
<p>The first two need no cluster, so they're quick and run anywhere. The third asks your real API server whether it would accept the manifests, and the fourth shows what would change. In the sample, the first gate already found one invalid resource out of 14.</p>
<p>Why four and not one? Because each catches a different kind of mistake:</p>
<table>
<tr><th>Typical AI mistake</th><th>Caught by</th></tr>
<tr><td>Removed APIs: <code>policy/v1beta1</code> PodDisruptionBudget, <code>autoscaling/v2beta2</code> HPA, <code>extensions/v1beta1</code> Ingress</td><td>kubeconform</td></tr>
<tr><td>Fields that do not exist in that apiVersion, wrong nesting</td><td>kubeconform <code>-strict</code></td></tr>
<tr><td><code>image: app:latest</code>, no resources, no probes, running as root</td><td>Kyverno / OPA policy</td></tr>
<tr><td>Selector does not match template labels, wrong port name in a Service</td><td>Server dry-run (selector) and review (ports)</td></tr>
<tr><td>Valid but surprising change (replicas 3 → 1, storage class swap)</td><td><code>kubectl diff</code> and a human</td></tr>
</table>
<p>The last row is the reason a human stays in the process. Going from 3 replicas to 1 is perfectly valid, and only a person knows that it's wrong.</p>
<blockquote>⚠️ Production tip: tell the model your cluster's version, and paste <code>kubectl api-resources</code> for the groups you use. Much of the bad YAML comes from training data that was written for older clusters. Policies are a good task for AI too, as long as you test them with <code>kyverno test</code> on good and bad samples. More on policies in <a href="#/lesson/k8s-security-policy">Kubernetes security &amp; policy</a>.</blockquote>
<p>Until now AI was the one operating the cluster. What changes when it also runs inside it?</p>`,
        he: `<p>AI כותב מהר YAML שנראה סביר, וסביר זה לא תקין. הוא יכול להשתמש בשדה שמעולם לא היה קיים או ב-API שהוסר לפני שנים, ומי שעושה review כשהוא עייף לא ישים לב. לכן לפני שבן אדם מסתכל, כל manifest או Helm chart שנוצר עובר ארבע בדיקות, מקומית וב-CI. כל אחת שואלת שאלה קשה יותר מהקודמת:</p>
<pre>helm template checkout ./chart -f values-prod.yaml &gt; rendered.yaml

# 1. schema: catches invented fields and removed apiVersions
kubeconform -strict -summary -kubernetes-version 1.35.0 \\
  -schema-location default \\
  -schema-location 'https://raw.githubusercontent.com/datreeio/CRDs-catalog/main/{{.Group}}/{{.ResourceKind}}_{{.ResourceAPIVersion}}.json' \\
  rendered.yaml
# Summary: 14 resources found in 1 file - Valid: 13, Invalid: 1, Errors: 0, Skipped: 0

# 2. policy: your org's rules (requests/limits, no :latest, runAsNonRoot, probes)
kyverno apply ./policies/ --resource rendered.yaml        # or: conftest test rendered.yaml

# 3. the real API server: admission, defaults, quotas
kubectl apply --dry-run=server -f rendered.yaml

# 4. what changes vs the live cluster
kubectl diff -f rendered.yaml</pre>
<p>שתי הראשונות לא צריכות cluster, ולכן הן מהירות ורצות בכל מקום. השלישית שואלת את ה-API server האמיתי שלך אם הוא היה מקבל את ה-manifests, והרביעית מראה מה היה משתנה. בדוגמה, כבר השער הראשון מצא משאב אחד לא תקין מתוך 14.</p>
<p>למה ארבע ולא אחת? כי כל אחת תופסת סוג אחר של טעות:</p>
<table>
<tr><th>טעות AI טיפוסית</th><th>מי תופס</th></tr>
<tr><td>APIs שהוסרו: PodDisruptionBudget ב-<code>policy/v1beta1</code>, HPA ב-<code>autoscaling/v2beta2</code>, Ingress ב-<code>extensions/v1beta1</code></td><td>kubeconform</td></tr>
<tr><td>שדות שלא קיימים ב-apiVersion הזה, קינון שגוי</td><td>kubeconform עם <code>-strict</code></td></tr>
<tr><td><code>image: app:latest</code>, בלי resources, בלי probes, ריצה כ-root</td><td>policy של Kyverno או OPA</td></tr>
<tr><td>selector שלא תואם ל-labels של ה-template, שם port שגוי ב-Service</td><td>dry-run מול השרת (selector) ו-review (ports)</td></tr>
<tr><td>שינוי תקין אבל מפתיע (replicas מ-3 ל-1, החלפת storage class)</td><td><code>kubectl diff</code> ובן אדם</td></tr>
</table>
<p>השורה האחרונה היא הסיבה שבן אדם נשאר בתהליך. ירידה מ-3 replicas ל-1 תקינה לגמרי, ורק אדם יודע שהיא שגויה.</p>
<blockquote>⚠️ טיפ ל-production: ספר למודל מה גרסת ה-cluster שלך, והדבק את הפלט של <code>kubectl api-resources</code> לקבוצות שאתה משתמש בהן. הרבה מה-YAML הרע מגיע מ-training data שנכתב ל-clusters ישנים. גם policies הן משימה טובה ל-AI, כל עוד בודקים אותן עם <code>kyverno test</code> על דוגמאות טובות ורעות. עוד על policies ב-<a href="#/lesson/k8s-security-policy">אבטחה ו-policy ב-Kubernetes</a>.</blockquote>
<p>עד עכשיו ה-AI היה זה שמתפעל את ה-cluster. מה משתנה כשהוא גם רץ בתוכו?</p>`
      }
    },
    {
      h: { en: "The other direction: AI that runs on the cluster", he: "הכיוון השני: AI שרץ על ה-cluster" },
      body: {
        en: `<p>Running models <em>on</em> Kubernetes is a topic of its own, covered in <a href="#/lesson/k8s-gpu-inference">GPU &amp; LLM inference on Kubernetes</a> and <a href="#/lesson/ai-llm-serving">LLM serving</a>. Three points connect it to this lesson:</p>
<ul>
<li><strong>GPUs are resources.</strong> The common way to ask for one is still the NVIDIA device plugin (<code>nvidia.com/gpu: 1</code>). Dynamic Resource Allocation (DRA, generally available since Kubernetes 1.34) lets a workload ask for a device by its attributes and not only by a count.</li>
<li><strong>Routing knows about the model.</strong> The Gateway API Inference Extension adds the InferencePool object on top of Gateway API. Requests go to the replica that has free KV-cache, the memory that holds the conversation, and not simply to the next one in line.</li>
<li><strong>Agents are workloads.</strong> An AI agent that runs in the cluster gets its own ServiceAccount, with the same read-only-first rules. It also gets a NetworkPolicy that lets it reach only the model gateway and, if it executes generated code, a sandboxed runtime (gVisor or Kata, through RuntimeClass).</li>
</ul>
<p>The third point is the one you can apply today. This policy allows an agent two destinations, and everything else is blocked. Which two?</p>
<pre>apiVersion: networking.k8s.io/v1
kind: NetworkPolicy
metadata: { name: agent-egress, namespace: ai-agents }
spec:
  podSelector: { matchLabels: { app: triage-agent } }
  policyTypes: ["Egress"]
  egress:
  - to: [{ namespaceSelector: { matchLabels: { kubernetes.io/metadata.name: ai-gateway } } }]
    ports: [{ port: 443, protocol: TCP }]
  - to: [{ namespaceSelector: { matchLabels: { kubernetes.io/metadata.name: kube-system } } }]
    ports: [{ port: 53, protocol: UDP }]</pre>
<p>The model gateway on port 443, and DNS in <code>kube-system</code>, because without DNS the agent couldn't find the gateway by name. If a malicious log line convinces the agent to send data somewhere else, the connection doesn't open. If your agent also calls the Kubernetes API, add a rule for it.</p>
<blockquote>💡 Real world: the agent that sorts alerts and the model it calls shouldn't share a namespace or an identity. Treat the agent like any other untrusted client of the API server and of the model gateway.</blockquote>
<p>So what do you tell the teammate from the beginning? Yes, use it, with this kubeconfig. The tool can now explain why checkout is crashing and can't delete anything, and <code>kubectl auth can-i</code> proves it. Remember where the limit lives: settings and prompts are helpful, but RBAC on the API server is what holds. For how to work with such an assistant during an incident, continue with <a href="#/lesson/oncall-with-ai">On-call with an AI assistant</a>, and for the tools behind it see <a href="#/lesson/ai-mcp-servers">MCP servers</a>.</p>`,
        he: `<p>הרצת מודלים <em>על</em> Kubernetes היא נושא בפני עצמו, והוא מוסבר ב-<a href="#/lesson/k8s-gpu-inference">GPU ו-LLM inference על Kubernetes</a> וב-<a href="#/lesson/ai-llm-serving">הגשת LLM</a>. שלוש נקודות מחברות אותו לשיעור הזה:</p>
<ul>
<li><strong>GPUs הם משאבים.</strong> הדרך הנפוצה לבקש אחד היא עדיין ה-device plugin של NVIDIA (<code>nvidia.com/gpu: 1</code>). Dynamic Resource Allocation (בקיצור DRA, ב-GA מ-Kubernetes 1.34) מאפשר ל-workload לבקש התקן לפי התכונות שלו ולא רק לפי כמות.</li>
<li><strong>הניתוב מכיר את המודל.</strong> ה-Gateway API Inference Extension מוסיף מעל Gateway API את האובייקט InferencePool. בקשות הולכות ל-replica שיש לה KV-cache פנוי, הזיכרון שמחזיק את השיחה, ולא פשוט לבאה בתור.</li>
<li><strong>Agents הם workloads.</strong> סוכן AI שרץ ב-cluster מקבל ServiceAccount משלו, עם אותם כללים של קריאה בלבד קודם. הוא מקבל גם NetworkPolicy שמאפשרת לו להגיע רק ל-gateway של המודלים, ואם הוא מריץ קוד שנוצר, גם runtime מבודד (gVisor או Kata, דרך RuntimeClass).</li>
</ul>
<p>את הנקודה השלישית אפשר ליישם כבר היום. ה-policy הזאת מתירה ל-agent שני יעדים, וכל השאר חסום. אילו שניים?</p>
<pre>apiVersion: networking.k8s.io/v1
kind: NetworkPolicy
metadata: { name: agent-egress, namespace: ai-agents }
spec:
  podSelector: { matchLabels: { app: triage-agent } }
  policyTypes: ["Egress"]
  egress:
  - to: [{ namespaceSelector: { matchLabels: { kubernetes.io/metadata.name: ai-gateway } } }]
    ports: [{ port: 443, protocol: TCP }]
  - to: [{ namespaceSelector: { matchLabels: { kubernetes.io/metadata.name: kube-system } } }]
    ports: [{ port: 53, protocol: UDP }]</pre>
<p>ה-gateway של המודלים ב-port 443, וה-DNS ב-<code>kube-system</code>, כי בלי DNS ה-agent לא היה מוצא את ה-gateway לפי שם. אם שורת log זדונית משכנעת את ה-agent לשלוח מידע למקום אחר, החיבור לא נפתח. אם ה-agent שלך קורא גם ל-API של Kubernetes, הוסף לזה כלל.</p>
<blockquote>💡 מהשטח: ה-agent שממיין alerts והמודל שהוא קורא לו לא צריכים לחלוק namespace או identity. התייחס ל-agent כמו לכל client לא אמין אחר של ה-API server ושל ה-gateway של המודלים.</blockquote>
<p>אז מה אומרים לחבר לצוות מההתחלה? כן, תשתמש, עם ה-kubeconfig הזה. עכשיו הכלי יכול להסביר למה ה-checkout קורס ולא יכול למחוק שום דבר, ו-<code>kubectl auth can-i</code> מוכיח את זה. זכור איפה נמצא הגבול: הגדרות ו-prompts עוזרים, אבל מה שמחזיק הוא RBAC ב-API server. על עבודה עם עוזר כזה באמצע אירוע קרא ב-<a href="#/lesson/oncall-with-ai">On-call עם עוזר AI</a>, ועל הכלים שמאחוריו ב-<a href="#/lesson/ai-mcp-servers">MCP servers</a>.</p>`
      }
    }
  ],
  diagram: "AI tool (k8sgpt | kubectl-ai | MCP server | coding agent)\n        │ kubeconfig = ai-reader (get/list/watch, no secrets)\n        ▼\n  kube-apiserver ── authn ── RBAC ── admission (VAP: bounds for ai-operator) ── etcd\n        │                                                    │\n        └──────────── audit log (filter user = ai-*) ◄────────┘\n\nAI-written YAML ─► kubeconform ─► kyverno/OPA ─► --dry-run=server ─► kubectl diff ─► human merge",
  handsOn: [
    { cmd: "k8sgpt analyze --filter=Pod,Service --namespace shop", what: { en: "Run k8sgpt's analyzers with no AI backend at all; you get the list of broken objects for free.", he: "להריץ את ה-analyzers של k8sgpt בלי שום AI backend; מקבלים את רשימת האובייקטים השבורים בחינם." } },
    { cmd: "kubectl auth can-i --list --as=system:serviceaccount:ai-ops:ai-reader -n shop", what: { en: "Print every verb/resource the AI identity has in a namespace; there must be no secrets and no write verbs.", he: "להדפיס כל פעולה ומשאב שיש ל-identity של ה-AI ב-namespace; אסור שיופיעו secrets או פעולות כתיבה." } },
    { cmd: "helm template app ./chart -f values.yaml | kubeconform -strict -summary -kubernetes-version 1.35.0 -", what: { en: "Validate rendered chart output against the schemas of your cluster version, catching invented fields and removed APIs.", he: "לבדוק את הפלט המרונדר של ה-chart מול ה-schemas של גרסת ה-cluster שלך, ולתפוס שדות מומצאים ו-APIs שהוסרו." } },
    { cmd: "kubectl apply -f proposed.yaml --dry-run=server && kubectl diff -f proposed.yaml", what: { en: "Let the real API server (with admission) judge an AI-proposed change and show the exact diff, without applying it.", he: "לתת ל-API server האמיתי (כולל admission) לשפוט שינוי שה-AI הציע ולהראות את ה-diff המדויק, בלי להחיל אותו." } }
  ],
  mnemonic: {
    en: "\"Badge, Guard, Camera, Gates\": RBAC badge (read-only first), admission guard (bounds on writes), audit camera (filter on the AI user), and four gates for AI YAML (kubeconform, policy, server dry-run, diff).",
    he: "\"תג, שומר, מצלמה, שערים\": תג RBAC (קודם קריאה בלבד), שומר admission (גבולות לכתיבה), מצלמת audit (סינון לפי משתמש ה-AI), וארבעה שערים ל-YAML של AI (kubeconform, policy, dry-run מול השרת, diff)."
  },
  pitfalls: [
    { en: "Pointing an AI tool at your default kubeconfig. It inherits cluster-admin on every context in the file, including prod; give it a separate file with one read-only context.", he: "להפנות כלי AI ל-kubeconfig ברירת המחדל שלך. הוא יורש cluster-admin בכל context בקובץ, כולל prod; תן לו קובץ נפרד עם context אחד לקריאה בלבד." },
    { en: "Relying on a tool's read_only flag or a confirmation prompt as the security boundary. Tool settings are best-effort; RBAC on the API server is what holds.", he: "לסמוך על flag של read_only בכלי או על שאלת אישור כגבול האבטחה. הגדרות של כלים הן מאמץ בלבד; RBAC ב-API server הוא מה שמחזיק." },
    { en: "Granting the built-in edit or admin role \"so it can fix things\". Those include Secrets and exec; build a narrow role for the few verbs you actually want automated.", he: "לתת את התפקידים המובנים edit או admin \"כדי שיוכל לתקן דברים\". הם כוללים Secrets ו-exec; בונים תפקיד צר לכמה הפעולות שבאמת רוצים לאוטמט." },
    { en: "Applying AI-generated manifests after a client-side dry-run only. Client dry-run skips admission, defaults and schema checks of the live API server; use --dry-run=server and kubeconform.", he: "להחיל manifests שנוצרו ע\"י AI אחרי dry-run בצד הלקוח בלבד. dry-run בצד הלקוח מדלג על admission, ערכי ברירת מחדל ובדיקות schema של ה-API server החי; משתמשים ב-dry-run=server וב-kubeconform." }
  ],
  interview: [
    {
      q: { en: "Your team wants an AI agent that can restart and scale workloads during incidents. How do you allow it safely?", he: "הצוות רוצה AI agent שיכול לעשות restart ו-scale לעומסים בזמן אירועים. איך מאפשרים את זה בבטחה?" },
      a: { en: "Two identities: a read-only one for investigation and a narrow writer limited by RBAC to patch/scale Deployments in app namespaces. A ValidatingAdmissionPolicy matched on the writer's username blocks deletes and caps replicas. Every write goes through server dry-run and a human approval in the incident channel, and audit logs filtered on that ServiceAccount feed a dashboard and the postmortem.", he: "שתי identities: אחת לקריאה בלבד לחקירה, ואחת צרה לכתיבה שמוגבלת ב-RBAC ל-patch ו-scale של Deployments ב-namespaces של אפליקציות. ValidatingAdmissionPolicy שמותאמת לשם המשתמש של הכותב חוסמת מחיקות ומגבילה את מספר ה-replicas. כל כתיבה עוברת dry-run מול השרת ואישור של בן אדם בערוץ האירוע, ו-audit logs שמסוננים לפי ה-ServiceAccount הזה מזינים dashboard ואת ה-postmortem." }
    },
    {
      q: { en: "How do you stop AI-written Kubernetes YAML from breaking production?", he: "איך מונעים מ-YAML של Kubernetes שנכתב ע\"י AI לשבור את ה-production?" },
      a: { en: "Treat it like any untrusted contribution: render it, validate with kubeconform against the cluster's version (strict, with CRD schemas), enforce org rules with Kyverno or OPA, run kubectl apply --dry-run=server to get admission and defaults, show kubectl diff in the PR, and deliver through the normal GitOps path with a human approval.", he: "מתייחסים אליו כמו לכל תרומה לא אמינה: מרנדרים, בודקים עם kubeconform מול גרסת ה-cluster (strict, עם schemas של CRDs), אוכפים את כללי הארגון עם Kyverno או OPA, מריצים kubectl apply --dry-run=server כדי לקבל admission וברירות מחדל, מציגים kubectl diff ב-PR, ומשחררים דרך מסלול ה-GitOps הרגיל עם אישור של בן אדם." }
    }
  ],
  quiz: [
    {
      q: { en: "What is the hard limit on what kubectl-ai or an MCP server can do in your cluster?", he: "מה הגבול הקשיח על מה ש-kubectl-ai או MCP server יכולים לעשות ב-cluster שלך?" },
      options: [
        { en: "The tool's confirmation prompt", he: "שאלת האישור של הכלי" },
        { en: "The RBAC permissions of the identity in the kubeconfig it uses", he: "הרשאות ה-RBAC של ה-identity ב-kubeconfig שהוא משתמש בו" },
        { en: "The LLM provider's safety filters", he: "מסנני הבטיחות של ספק ה-LLM" },
        { en: "The read_only setting in the tool's config", he: "ההגדרה read_only בקונפיג של הכלי" }
      ],
      answer: 1,
      explain: { en: "Everything else is client-side and best-effort. The API server enforces RBAC for the authenticated identity no matter what the tool or model decides.", he: "כל השאר בצד הלקוח ומאמץ בלבד. ה-API server אוכף RBAC על ה-identity המאומתת, לא משנה מה הכלי או המודל מחליטים." }
    },
    {
      q: { en: "RBAC lets the AI writer patch Deployments. What stops it from setting replicas to 500?", he: "RBAC מתיר לכותב ה-AI לעשות patch ל-Deployments. מה מונע ממנו לקבוע replicas ל-500?" },
      options: [
        { en: "Nothing; RBAC is all-or-nothing", he: "כלום; RBAC זה הכול או כלום" },
        { en: "A ValidatingAdmissionPolicy that checks the request's values for that user", he: "ValidatingAdmissionPolicy שבודקת את ערכי הבקשה עבור המשתמש הזה" },
        { en: "The HPA", he: "ה-HPA" },
        { en: "kubeconform", he: "kubeconform" }
      ],
      answer: 1,
      explain: { en: "RBAC decides verbs on resources, not values. Admission policies (CEL in ValidatingAdmissionPolicy, or Kyverno/Gatekeeper) can bound values per user. kubeconform only validates schema offline.", he: "RBAC מחליט על פעולות על משאבים, לא על ערכים. admission policies (CEL ב-ValidatingAdmissionPolicy, או Kyverno ו-Gatekeeper) יכולות להגביל ערכים לפי משתמש. kubeconform רק בודק schema אופליין." }
    },
    {
      q: { en: "An AI-generated chart uses policy/v1beta1 for a PodDisruptionBudget. Which step catches it before it reaches the cluster?", he: "chart שנוצר ע\"י AI משתמש ב-policy/v1beta1 ל-PodDisruptionBudget. איזה שלב תופס את זה לפני שזה מגיע ל-cluster?" },
      options: [
        { en: "helm lint only", he: "רק helm lint" },
        { en: "kubeconform with -kubernetes-version set to your cluster's version", he: "kubeconform עם -kubernetes-version שמוגדר לגרסת ה-cluster שלך" },
        { en: "kubectl apply --dry-run=client", he: "kubectl apply --dry-run=client" },
        { en: "k8sgpt analyze", he: "k8sgpt analyze" }
      ],
      answer: 1,
      explain: { en: "policy/v1beta1 PDB was removed in Kubernetes 1.25; kubeconform validates against that version's schemas and fails. A server dry-run would also reject it, but kubeconform catches it offline in CI.", he: "PDB ב-policy/v1beta1 הוסר ב-Kubernetes 1.25; kubeconform בודק מול ה-schemas של הגרסה ונכשל. גם dry-run מול השרת היה דוחה, אבל kubeconform תופס את זה אופליין ב-CI." }
    }
  ],
  related: ["k8s-namespaces-rbac", "k8s-security-policy", "k8s-events-audit", "k8s-gpu-inference", "oncall-with-ai", "ai-mcp-servers"]
});

/* ------------------------------------------------------------------ glossary */
[
  ["Import block", "cloud", "Terraform 1.5+ block (import { to = ..., id = ... }) that adopts an existing cloud resource into state through a normal plan; with for_each (1.7+) it imports many at once.", "בלוק של Terraform מגרסה 1.5 (import { to = ..., id = ... }) שמאמץ משאב ענן קיים לתוך ה-state דרך plan רגיל; עם for_each (מגרסה 1.7) מייבא הרבה בבת אחת.", "terraform-step-by-step"],
  ["terraform test", "cloud", "Terraform's native test framework: .tftest.hcl files with run blocks and assertions, runnable without credentials using mock_provider.", "ה-framework המובנה של Terraform לבדיקות: קבצי tftest.hcl עם בלוקי run ו-assertions, שאפשר להריץ בלי credentials בעזרת mock_provider.", "terraform-step-by-step"],
  ["Azure Verified Modules (AVM)", "cloud", "Microsoft's official, tested library of Bicep and Terraform modules: resource modules (avm/res/...) and pattern modules (avm/ptn/...).", "ספריית ה-modules הרשמית והנבדקת של Microsoft ל-Bicep ול-Terraform: resource modules (avm/res/...) ו-pattern modules (avm/ptn/...).", "bicep-deep"],
  [".bicepparam", "cloud", "Bicep parameter file that starts with using './main.bicep', is type-checked against the template and can use expressions such as getSecret and readEnvironmentVariable.", "קובץ פרמטרים של Bicep שמתחיל ב-using './main.bicep', נבדק מול הטיפוסים של ה-template ויכול להשתמש בביטויים כמו getSecret ו-readEnvironmentVariable.", "bicep-deep"],
  ["Golden dataset", "ai", "A curated, versioned set of real (redacted) inputs with expected properties, used as the regression suite that every prompt or model change must pass.", "סט מאוצר ומנוהל בגרסאות של קלטים אמיתיים (אחרי הסתרה) עם תכונות צפויות, שמשמש כחבילת regression שכל שינוי prompt או מודל חייב לעבור.", "llmops-step-by-step"],
  ["Hallucination", "ai", "A fluent, confident model output that is not supported by its input or by reality, such as an invented CLI flag, metric name or known bug.", "פלט שוטף ובטוח בעצמו של מודל שלא נתמך בקלט או במציאות, כמו flag מומצא ב-CLI, שם metric או באג ידוע שלא קיים.", "oncall-with-ai"],
  ["k8sgpt", "kubernetes", "CNCF sandbox tool whose analyzers find broken Kubernetes objects and can ask an LLM (cloud or local) to explain them; supports --anonymize and an MCP server mode.", "כלי ב-CNCF sandbox שה-analyzers שלו מוצאים אובייקטים שבורים ב-Kubernetes ויכולים לבקש מ-LLM (בענן או מקומי) להסביר אותם; תומך ב-anonymize ובמצב MCP server.", "k8s-with-ai"],
  ["kubeconform", "kubernetes", "Fast offline validator for Kubernetes manifests against the JSON schemas of a chosen Kubernetes version, with optional CRD schemas; -strict rejects unknown fields.", "בודק אופליין מהיר ל-manifests של Kubernetes מול ה-JSON schemas של גרסת Kubernetes שבוחרים, עם אפשרות ל-schemas של CRDs; עם strict הוא דוחה שדות לא מוכרים.", "k8s-with-ai"]
].forEach(([term, track, en, he, lesson]) => INFRA.glossary.push({ term, track, def: { en, he }, lesson }));

/* ------------------------------------------------------------------ refs */
/* ------------------------------------------------------------------ path */
INFRA.paths.push({
  id: "iac-ai-ops-steps",
  icon: "🛠️",
  color: "#2b8a3e",
  title: { en: "IaC & AI Ops, Step by Step", he: "IaC ו-AI Ops, צעד אחר צעד" },
  blurb: {
    en: "Write and refactor Terraform and Bicep with confidence, run an LLM feature in production for its first weeks, use AI assistants on call without leaking data or trusting hallucinations, and let AI near Kubernetes with real guardrails.",
    he: "לכתוב ולעשות refactor ל-Terraform ול-Bicep בביטחון, להריץ פיצ'ר LLM ב-production בשבועות הראשונים שלו, להשתמש בעוזרי AI ב-on-call בלי לדלוף מידע ובלי להאמין להזיות, ולתת ל-AI להתקרב ל-Kubernetes עם מעקות אמיתיים."
  },
  audience: {
    en: "Engineers who know basic cloud and Kubernetes concepts and now own infrastructure code or an AI-powered feature.",
    he: "מהנדסים שמכירים מושגי יסוד של ענן ו-Kubernetes, ועכשיו אחראים על קוד תשתית או על פיצ'ר שמבוסס AI."
  },
  stages: [
    {
      title: { en: "Stage 1 · Infrastructure as code from zero", he: "שלב 1 · Infrastructure as Code מאפס" },
      intro: { en: "First the why and the core loop, then Terraform built up one step at a time, then the map of the other tools so you know what you chose and why.", he: "קודם הלמה והלולאה הבסיסית, אחר כך Terraform שנבנה צעד אחרי צעד, ואז המפה של שאר הכלים כדי שתדע מה בחרת ולמה." },
      steps: [
        { lesson: "cloud-iac", why: { en: "The vocabulary: desired state, plan, state file, drift. Everything after assumes it.", he: "אוצר המילים: desired state, plan, קובץ state, drift. כל מה שבא אחר כך מניח אותו." } },
        { lesson: "terraform-step-by-step", why: { en: "Hands-on Terraform from one resource to modules, import, moved and tests, in the order you will need them.", he: "Terraform בידיים, ממשאב אחד ועד modules, import, moved ובדיקות, בסדר שבו תצטרך אותם." } },
        { lesson: "iac-landscape", why: { en: "Now that you know one tool well, see where OpenTofu, Pulumi, CDK, Crossplane and Bicep differ.", he: "עכשיו כשאתה מכיר כלי אחד טוב, תראה איפה OpenTofu, Pulumi, CDK, Crossplane ו-Bicep שונים." } }
      ]
    },
    {
      title: { en: "Stage 2 · Terraform in a team", he: "שלב 2 · Terraform בצוות" },
      intro: { en: "One person's Terraform becomes a team's: remote state, plans in pull requests, drift jobs and policy. Then the same problems at the scale of many teams.", he: "ה-Terraform של אדם אחד הופך לשל צוות: remote state, plans ב-pull requests, בדיקות drift ו-policy. ואחר כך אותן בעיות בקנה מידה של הרבה צוותים." },
      steps: [
        { lesson: "terraform-production-workflow", why: { en: "The daily workflow that keeps a shared state safe: PR plans, saved-plan applies, drift detection.", he: "ה-workflow היומי ששומר על state משותף: plans ב-PR, apply של plan שמור, זיהוי drift." } },
        { lesson: "staff-terraform-at-scale", why: { en: "Once several teams share modules and accounts, layout and blast radius become the main design problem.", he: "כשכמה צוותים חולקים modules ו-accounts, המבנה וה-blast radius הופכים לבעיית התכנון המרכזית." } }
      ]
    },
    {
      title: { en: "Stage 3 · Azure the native way", he: "שלב 3 · Azure בדרך ה-native" },
      intro: { en: "Bicep in depth, then the same stack in four tools side by side, then where Bicep usually lives: the landing zone.", he: "Bicep לעומק, אחר כך אותו stack בארבעה כלים אחד ליד השני, ואז איפה Bicep בדרך כלל חי: ה-landing zone." },
      steps: [
        { lesson: "bicep-deep", why: { en: "Params, modules, scopes, what-if and deployment stacks: everything you need to run Azure with Bicep.", he: "פרמטרים, modules, scopes, what-if ו-deployment stacks: כל מה שצריך כדי להריץ Azure עם Bicep." } },
        { lesson: "iac-side-by-side", why: { en: "Comparing Bicep with Terraform on one concrete stack makes the trade-offs from the previous lessons concrete.", he: "השוואה בין Bicep ל-Terraform על stack קונקרטי אחד הופכת את ה-trade-offs מהשיעורים הקודמים למוחשיים." } },
        { lesson: "cloud-landing-zones", why: { en: "Management-group and subscription scopes only make sense once you see the landing zone they build.", he: "scopes של management group ו-subscription מקבלים משמעות רק כשרואים את ה-landing zone שהם בונים." } }
      ]
    },
    {
      title: { en: "Stage 4 · Running an LLM feature", he: "שלב 4 · להריץ פיצ'ר LLM" },
      intro: { en: "The concepts of LLMOps first, then the first-week runbook, then the gateway and the security model that both lean on.", he: "קודם המושגים של LLMOps, אחר כך ה-runbook של השבוע הראשון, ואז ה-gateway ומודל האבטחה ששניהם נשענים עליהם." },
      steps: [
        { lesson: "ai-llmops", why: { en: "Evals, tracing, gateways and cost control: the ideas the runbook puts into practice.", he: "Evals, tracing, gateways ובקרת עלויות: הרעיונות שה-runbook מיישם." } },
        { lesson: "llmops-step-by-step", why: { en: "Turn those ideas into a day-by-day plan: manifest, dashboard, eval gate, canary, incident table, weekly loop.", he: "להפוך את הרעיונות לתוכנית יום אחרי יום: manifest, dashboard, שער evals, canary, טבלת אירועים, לולאה שבועית." } },
        { lesson: "ai-gateway-design", why: { en: "Fallback routes, budgets and per-tenant limits in the runbook all live in the gateway; see how it is built.", he: "ה-routes ל-fallback, ה-budgets והמגבלות לכל tenant מה-runbook חיים כולם ב-gateway; כאן רואים איך הוא בנוי." } },
        { lesson: "ai-security-practice", why: { en: "Prompt injection and exfiltration are the incidents your runbook must treat as security events.", he: "prompt injection ו-exfiltration הם האירועים שה-runbook שלך חייב לטפל בהם כאירועי אבטחה." } }
      ]
    },
    {
      title: { en: "Stage 5 · On-call with AI", he: "שלב 5 · On-call עם AI" },
      intro: { en: "Solid on-call habits come first; AI amplifies them. Then the engineer's playbook, then the platform view of wiring assistants into observability.", he: "הרגלי on-call טובים באים קודם; AI מגביר אותם. אחר כך ה-playbook של המהנדס, ואז המבט של הפלטפורמה על חיבור עוזרים ל-observability." },
      steps: [
        { lesson: "rel-runbooks-oncall", why: { en: "Runbooks and escalation are what an AI assistant reads and drafts; know what good looks like first.", he: "Runbooks ו-escalation הם מה שעוזר AI קורא ומנסח; קודם תדע איך נראה טוב." } },
        { lesson: "oncall-with-ai", why: { en: "The practical rules: what to paste, how to prompt with evidence, how to verify, how to measure.", he: "הכללים המעשיים: מה מדביקים, איך כותבים prompt עם ראיות, איך מאמתים, איך מודדים." } },
        { lesson: "ai-aiops-oncall", why: { en: "With the personal habits in place, see how a platform team wires assistants, anomaly detection and automation levels.", he: "כשההרגלים האישיים במקום, תראה איך צוות platform מחבר עוזרים, זיהוי אנומליות ורמות אוטומציה." } },
        { lesson: "ai-mcp-servers", why: { en: "MCP is how assistants get tools; understanding its trust model explains why read-only credentials matter.", he: "MCP הוא הדרך שבה עוזרים מקבלים tools; הבנת מודל האמון שלו מסבירה למה credentials לקריאה בלבד חשובים." } }
      ]
    },
    {
      title: { en: "Stage 6 · Kubernetes with AI", he: "שלב 6 · Kubernetes עם AI" },
      intro: { en: "RBAC and admission policy are the guardrails, so they come before the AI tools that rely on them. Running models on the cluster closes the path.", he: "RBAC ו-admission policy הם המעקות, ולכן הם באים לפני כלי ה-AI שנשענים עליהם. הרצת מודלים על ה-cluster סוגרת את המסלול." },
      steps: [
        { lesson: "k8s-namespaces-rbac", why: { en: "Every AI tool's power over the cluster is exactly the RBAC of its identity.", he: "הכוח של כל כלי AI על ה-cluster הוא בדיוק ה-RBAC של ה-identity שלו." } },
        { lesson: "k8s-security-policy", why: { en: "Admission policies bound the values of allowed changes, the guardrail RBAC cannot express.", he: "admission policies תוחמות את הערכים של שינויים מותרים, המעקה ש-RBAC לא יכול לבטא." } },
        { lesson: "k8s-with-ai", why: { en: "Put it together: k8sgpt, kubectl-ai and MCP servers behind read-only identities, dry-runs and validated YAML.", he: "מחברים הכול: k8sgpt, kubectl-ai ו-MCP servers מאחורי identities לקריאה בלבד, dry-runs ו-YAML שנבדק." } },
        { lesson: "k8s-gpu-inference", why: { en: "The other direction: running the models themselves on Kubernetes, with GPUs and inference servers.", he: "הכיוון השני: להריץ את המודלים עצמם על Kubernetes, עם GPUs ושרתי inference." } }
      ]
    }
  ]
});
