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
  analogy: {
    en: "Terraform is a building contractor with a blueprint (your .tf files), a site ledger (the state file) and a habit of always showing you the work order (the plan) before touching a brick. Every step in this lesson adds one tool to the contractor's belt: first a single wall, then adjustable measurements, then the ledger, then prefabricated rooms (modules), then the skill of renovating a building that someone else built (import, moved).",
    he: "Terraform הוא קבלן בנייה שיש לו שרטוט (קבצי ה-tf), יומן עבודה באתר (קובץ ה-state) והרגל קבוע להראות לך הזמנת עבודה (ה-plan) לפני שהוא נוגע בלבנה. כל צעד בשיעור מוסיף לו כלי לחגורה: קודם קיר אחד, אחר כך מידות שאפשר לשנות, אחר כך היומן, אחר כך חדרים מוכנים מראש (modules), ובסוף היכולת לשפץ בניין שמישהו אחר בנה (import, moved)."
  },
  sections: [
    {
      h: { en: "Step 1-2: provider, resource and the init → plan → apply loop", he: "צעדים 1-2: provider, resource והלולאה init ← plan ← apply" },
      body: {
        en: `<p>The point: Terraform compares <strong>what you declared</strong> with <strong>what it last recorded</strong> and <strong>what really exists</strong>, and proposes the minimum changes. Everything else is detail. (The why-IaC basics live in <a href="#/lesson/cloud-iac">Infrastructure as Code &amp; Terraform</a>.)</p>
<p>A first working directory needs three things: a version constraint, a provider, and one resource.</p>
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
<ol>
<li><code>terraform init</code> downloads the provider plugin into <code>.terraform/</code> and writes <code>.terraform.lock.hcl</code> with the exact version and hashes. <strong>Commit the lock file</strong>, ignore <code>.terraform/</code>.</li>
<li><code>terraform plan</code> refreshes real state, diffs, and prints the work order.</li>
<li><code>terraform apply</code> shows the plan again and waits for <code>yes</code>.</li>
</ol>
<pre>Terraform will perform the following actions:

  # aws_s3_bucket.logs will be created
  + resource "aws_s3_bucket" "logs" {
      + arn    = (known after apply)
      + bucket = "acme-dev-logs"
      + id     = (known after apply)
    }

Plan: 1 to add, 0 to change, 0 to destroy.</pre>
<p>Learn the four symbols now and you can read any plan: <code>+</code> create, <code>~</code> update in place, <code>-</code> destroy, <code>-/+</code> <strong>replace</strong> (destroy then create, because an attribute "forces replacement"). The address <code>aws_s3_bucket.logs</code> is <em>type.name</em>; it is how Terraform knows this block is that bucket.</p>
<blockquote>💡 Real world: the most expensive line in a plan is <code>-/+</code> on a stateful resource. Renaming an RDS identifier or changing a subnet on some resources forces replacement. Read every <code>-/+</code> before typing yes.</blockquote>`,
        he: `<p>השורה התחתונה: Terraform משווה בין <strong>מה שהצהרת</strong>, <strong>מה שהוא רשם בפעם האחרונה</strong> ו<strong>מה שבאמת קיים</strong>, ומציע את מינימום השינויים. כל השאר פרטים. (הבסיס של למה IaC נמצא ב-<a href="#/lesson/cloud-iac">Infrastructure as Code ו-Terraform</a>.)</p>
<p>תיקיית עבודה ראשונה צריכה שלושה דברים: אילוץ גרסה, provider ו-resource אחד.</p>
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
<ol>
<li><code>terraform init</code> מוריד את ה-plugin של ה-provider לתוך <code>.terraform/</code> וכותב את <code>.terraform.lock.hcl</code> עם הגרסה המדויקת וה-hashes. <strong>עושים commit לקובץ ה-lock</strong>, ומתעלמים מ-<code>.terraform/</code>.</li>
<li><code>terraform plan</code> מרענן את המצב האמיתי, משווה ומדפיס את הזמנת העבודה.</li>
<li><code>terraform apply</code> מראה את ה-plan שוב ומחכה ל-<code>yes</code>.</li>
</ol>
<pre>Terraform will perform the following actions:

  # aws_s3_bucket.logs will be created
  + resource "aws_s3_bucket" "logs" {
      + arn    = (known after apply)
      + bucket = "acme-dev-logs"
      + id     = (known after apply)
    }

Plan: 1 to add, 0 to change, 0 to destroy.</pre>
<p>תלמד עכשיו ארבעה סימנים ותוכל לקרוא כל plan: <code>+</code> יצירה, <code>~</code> עדכון במקום, <code>-</code> מחיקה, <code>-/+</code> <strong>החלפה</strong> (מחיקה ואז יצירה, כי attribute מסוים "forces replacement"). הכתובת <code>aws_s3_bucket.logs</code> בנויה כ-<em>type.name</em>, וככה Terraform יודע שהבלוק הזה הוא ה-bucket ההוא.</p>
<blockquote>💡 מהשטח: השורה הכי יקרה ב-plan היא <code>-/+</code> על משאב עם מידע. שינוי identifier של RDS או של subnet בחלק מהמשאבים מכריח החלפה. קרא כל <code>-/+</code> לפני שאתה מקליד yes.</blockquote>`
      }
    },
    {
      h: { en: "Step 3: variables, locals, outputs and data sources", he: "צעד 3: variables, locals, outputs ו-data sources" },
      body: {
        en: `<p>The point: hard-coded names make one environment; <strong>inputs</strong> make the same code serve dev, staging and prod, and <strong>data sources</strong> let you read things Terraform does not own.</p>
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
<table>
<tr><th>Block</th><th>Use it for</th><th>Set by</th></tr>
<tr><td><code>variable</code></td><td>Things that differ per environment or caller</td><td><code>-var</code>, <code>*.tfvars</code>, <code>TF_VAR_env</code></td></tr>
<tr><td><code>locals</code></td><td>Derived names and repeated expressions</td><td>The code itself</td></tr>
<tr><td><code>data</code></td><td>Reading existing infra (VPC, AMI, account id)</td><td>The provider, at plan time</td></tr>
<tr><td><code>output</code></td><td>Values a human, CI or another stack needs</td><td><code>terraform output -json</code></td></tr>
</table>
<p>Precedence, lowest to highest: defaults, <code>TF_VAR_*</code> env vars, <code>terraform.tfvars</code>, <code>*.auto.tfvars</code>, then <code>-var</code>/<code>-var-file</code> on the command line.</p>
<blockquote>⚠️ Production tip: <code>sensitive = true</code> only hides values from the terminal. The value is plain in the state file. Prefer having the resource generate secrets (for example RDS <code>manage_master_user_password = true</code>) or use ephemeral values and write-only attributes (Terraform 1.10/1.11+) so secrets never land in state.</blockquote>`,
        he: `<p>השורה התחתונה: שמות קשיחים בקוד נותנים סביבה אחת; <strong>inputs</strong> נותנים לאותו קוד לשרת dev, staging ו-prod, ו-<strong>data sources</strong> מאפשרים לקרוא דברים ש-Terraform לא מנהל.</p>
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
<table>
<tr><th>בלוק</th><th>משתמשים בו בשביל</th><th>מי קובע את הערך</th></tr>
<tr><td><code>variable</code></td><td>דברים שמשתנים בין סביבות או בין קוראים</td><td><code>-var</code>, <code>*.tfvars</code>, <code>TF_VAR_env</code></td></tr>
<tr><td><code>locals</code></td><td>שמות נגזרים וביטויים שחוזרים על עצמם</td><td>הקוד עצמו</td></tr>
<tr><td><code>data</code></td><td>קריאה של תשתית קיימת (VPC, AMI, account id)</td><td>ה-provider, בזמן plan</td></tr>
<tr><td><code>output</code></td><td>ערכים שבן אדם, CI או stack אחר צריכים</td><td><code>terraform output -json</code></td></tr>
</table>
<p>סדר העדיפויות, מהחלש לחזק: ערכי ברירת מחדל, משתני סביבה <code>TF_VAR_*</code>, הקובץ <code>terraform.tfvars</code>, קבצי <code>*.auto.tfvars</code>, ובסוף <code>-var</code> או <code>-var-file</code> בשורת הפקודה.</p>
<blockquote>⚠️ טיפ ל-production: <code>sensitive = true</code> רק מסתיר את הערך מהטרמינל. בקובץ ה-state הוא שמור כטקסט רגיל. עדיף שהמשאב עצמו ייצר את הסוד (למשל ב-RDS עם <code>manage_master_user_password = true</code>), או להשתמש בערכי ephemeral וב-write-only attributes (מגרסאות 1.10 ו-1.11) כדי שסודות לא יגיעו ל-state בכלל.</blockquote>`
      }
    },
    {
      h: { en: "Step 4: state, where it lives, and workspaces vs directories", he: "צעד 4: ה-state, איפה הוא חי, ו-workspaces מול תיקיות" },
      body: {
        en: `<p>The point: <code>terraform.tfstate</code> is the map from addresses (<code>aws_s3_bucket.logs</code>) to real IDs (<code>acme-dev-logs</code>). Lose it and Terraform thinks nothing exists; edit it by hand and you can orphan or double-create resources. On day one move it to a <strong>remote backend with locking</strong>.</p>
<pre>terraform {
  backend "s3" {
    bucket       = "acme-tfstate"
    key          = "dev/network/terraform.tfstate"
    region       = "eu-west-1"
    encrypt      = true
    use_lockfile = true        # S3-native lock (1.10+); DynamoDB locking is deprecated
  }
}</pre>
<p>Then <code>terraform init -migrate-state</code> copies the local file up. Inspect state only through the CLI:</p>
<pre>$ terraform state list
aws_s3_bucket.logs
data.aws_caller_identity.me

$ terraform state show aws_s3_bucket.logs | head -5
# aws_s3_bucket.logs:
resource "aws_s3_bucket" "logs" {
    arn    = "arn:aws:s3:::acme-dev-logs"
    bucket = "acme-dev-logs"</pre>
<p><strong>Workspaces vs directories</strong>, the first architecture choice you will make:</p>
<table>
<tr><th></th><th>CLI workspaces (<code>terraform workspace new prod</code>)</th><th>One directory per env (<code>envs/dev</code>, <code>envs/prod</code>)</th></tr>
<tr><td>State</td><td>Same backend, one state per workspace</td><td>Separate backend key (and ideally separate account) per env</td></tr>
<tr><td>Differences between envs</td><td>Only via <code>terraform.workspace</code> conditionals</td><td>Explicit: each env calls the same modules with its own values</td></tr>
<tr><td>Risk</td><td>Forgetting <code>workspace select</code> and applying dev code to prod</td><td>Some duplication of small root files</td></tr>
<tr><td>Good for</td><td>Short-lived copies (per-PR preview envs)</td><td>Long-lived environments with different credentials</td></tr>
</table>
<blockquote>💡 Real world: most teams end up with directories per environment and per component (network, data, apps), each with its own small state. Small states mean fast plans and a small blast radius. The production details (PR plans, drift jobs) are in <a href="#/lesson/terraform-production-workflow">Terraform in Production</a>.</blockquote>`,
        he: `<p>השורה התחתונה: <code>terraform.tfstate</code> הוא המפה מכתובות (<code>aws_s3_bucket.logs</code>) ל-IDs אמיתיים (<code>acme-dev-logs</code>). אם הוא אבד, Terraform חושב ששום דבר לא קיים; אם ערכת אותו ידנית, אתה יכול לייתם משאבים או ליצור אותם פעמיים. כבר ביום הראשון מעבירים אותו ל-<strong>backend מרוחק עם locking</strong>.</p>
<pre>terraform {
  backend "s3" {
    bucket       = "acme-tfstate"
    key          = "dev/network/terraform.tfstate"
    region       = "eu-west-1"
    encrypt      = true
    use_lockfile = true        # S3-native lock (1.10+); DynamoDB locking is deprecated
  }
}</pre>
<p>אחר כך <code>terraform init -migrate-state</code> מעלה את הקובץ המקומי. בודקים את ה-state רק דרך ה-CLI:</p>
<pre>$ terraform state list
aws_s3_bucket.logs
data.aws_caller_identity.me

$ terraform state show aws_s3_bucket.logs | head -5
# aws_s3_bucket.logs:
resource "aws_s3_bucket" "logs" {
    arn    = "arn:aws:s3:::acme-dev-logs"
    bucket = "acme-dev-logs"</pre>
<p><strong>Workspaces מול תיקיות</strong> היא ההחלטה הארכיטקטונית הראשונה שתקבל:</p>
<table>
<tr><th></th><th>CLI workspaces (<code>terraform workspace new prod</code>)</th><th>תיקייה לכל סביבה (<code>envs/dev</code>, <code>envs/prod</code>)</th></tr>
<tr><td>State</td><td>אותו backend, state נפרד לכל workspace</td><td>key נפרד ב-backend (ועדיף גם account נפרד) לכל סביבה</td></tr>
<tr><td>הבדלים בין סביבות</td><td>רק דרך תנאים על <code>terraform.workspace</code></td><td>מפורשים: כל סביבה קוראת לאותם modules עם ערכים משלה</td></tr>
<tr><td>סיכון</td><td>שוכחים <code>workspace select</code> ומריצים קוד של dev על prod</td><td>קצת שכפול של קבצי root קטנים</td></tr>
<tr><td>מתאים ל</td><td>עותקים קצרי חיים (סביבת preview לכל PR)</td><td>סביבות ארוכות חיים עם credentials שונים</td></tr>
</table>
<blockquote>💡 מהשטח: רוב הצוותים מגיעים בסוף לתיקייה לכל סביבה ולכל רכיב (network, data, apps), לכל אחת state קטן משלה. state קטן אומר plan מהיר ו-blast radius קטן. פרטי ה-production (plan ב-PR, בדיקות drift) נמצאים ב-<a href="#/lesson/terraform-production-workflow">Terraform ב-Production</a>.</blockquote>`
      }
    },
    {
      h: { en: "Step 5: count vs for_each, then modules", he: "צעד 5: count מול for_each, ואז modules" },
      body: {
        en: `<p>The point: use <code>for_each</code> with a map or set of stable keys almost always; use <code>count</code> only for "0 or 1" toggles. Then wrap repeated patterns in a module with a small, typed interface.</p>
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
<p>A <strong>module</strong> is just a directory of .tf files with variables as its inputs and outputs as its return values:</p>
<pre>modules/queue/
  main.tf  variables.tf  outputs.tf  versions.tf  README.md

// envs/prod/main.tf
module "orders_queue" {
  source  = "git::https://github.com/acme/tf-modules.git//queue?ref=v2.3.1"
  name    = "orders"
  dlq_max_receive = 5
}
output "orders_url" { value = module.orders_queue.url }</pre>
<ul>
<li>Pin module versions (<code>?ref=v2.3.1</code> or <code>version = "~&gt; 2.3"</code> for registry modules). An unpinned module is an unreviewed change in every plan.</li>
<li>Keep providers out of reusable modules; the root module configures them and passes them in.</li>
<li>Terraform 1.15+ accepts variables and locals in module <code>source</code>/<code>version</code>, and 1.16 allows <code>import</code> blocks inside modules. Nice, but a literal version is still easier to review.</li>
</ul>
<blockquote>⚠️ Production tip: do not write a module for a single resource with every argument passed through. That is a wrapper, not an abstraction. A good module encodes a decision ("every queue gets a DLQ, encryption and an alarm").</blockquote>`,
        he: `<p>השורה התחתונה: כמעט תמיד משתמשים ב-<code>for_each</code> עם map או set של מפתחות יציבים; ב-<code>count</code> משתמשים רק למתג של "0 או 1". אחר כך עוטפים דפוסים שחוזרים ב-module עם ממשק קטן ומוגדר טיפוסים.</p>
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
<p><strong>Module</strong> הוא פשוט תיקייה של קבצי tf, שה-variables הם הקלט שלה וה-outputs הם ערכי ההחזרה:</p>
<pre>modules/queue/
  main.tf  variables.tf  outputs.tf  versions.tf  README.md

// envs/prod/main.tf
module "orders_queue" {
  source  = "git::https://github.com/acme/tf-modules.git//queue?ref=v2.3.1"
  name    = "orders"
  dlq_max_receive = 5
}
output "orders_url" { value = module.orders_queue.url }</pre>
<ul>
<li>נועלים גרסת module (<code>?ref=v2.3.1</code>, או <code>version = "~&gt; 2.3"</code> ל-modules מה-registry). module בלי נעילה הוא שינוי שאף אחד לא סקר, בכל plan.</li>
<li>לא מגדירים providers בתוך modules לשימוש חוזר; ה-root module מגדיר אותם ומעביר אותם פנימה.</li>
<li>מגרסה 1.15 אפשר להשתמש ב-variables וב-locals בתוך <code>source</code> ו-<code>version</code> של module, ו-1.16 מאפשרת בלוקי <code>import</code> בתוך modules. נחמד, אבל גרסה כתובה במפורש עדיין קלה יותר ל-review.</li>
</ul>
<blockquote>⚠️ טיפ ל-production: אל תכתוב module למשאב בודד שרק מעביר הלאה כל ארגומנט. זה wrapper, לא הפשטה. module טוב מקודד החלטה ("לכל queue יש DLQ, הצפנה ו-alarm").</blockquote>`
      }
    },
    {
      h: { en: "Step 6: changing what already exists: import, moved, removed", he: "צעד 6: לשנות את מה שכבר קיים: import, moved, removed" },
      body: {
        en: `<p>The point: since Terraform 1.5-1.7 you never need <code>terraform state mv</code>/<code>import</code>/<code>rm</code> commands for routine work. Declare the change in code, see it in the plan, review it in a PR.</p>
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
<p>The plan tells you exactly what will happen:</p>
<pre>  # aws_s3_bucket.logs has moved to module.logging.aws_s3_bucket.this
    resource "aws_s3_bucket" "this" { ... }

Plan: 0 to add, 0 to change, 0 to destroy.</pre>
<p>Finding things to import: Terraform 1.14 added <code>list</code> blocks in <code>*.tfquery.hcl</code> files and the <code>terraform query</code> command, which searches the cloud for existing resources of a type and can generate the import config for them.</p>
<blockquote>💡 Real world: leave <code>moved</code> blocks in the code for a release or two (every environment and every consumer of a shared module must apply them), then delete them. A refactor PR whose plan says "0 to add, 0 to destroy" is the goal.</blockquote>`,
        he: `<p>השורה התחתונה: מאז Terraform 1.5-1.7 כבר לא צריך את הפקודות <code>terraform state mv</code>, <code>import</code> או <code>rm</code> לעבודה שוטפת. מצהירים על השינוי בקוד, רואים אותו ב-plan ועושים לו review ב-PR.</p>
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
<p>ה-plan אומר לך בדיוק מה יקרה:</p>
<pre>  # aws_s3_bucket.logs has moved to module.logging.aws_s3_bucket.this
    resource "aws_s3_bucket" "this" { ... }

Plan: 0 to add, 0 to change, 0 to destroy.</pre>
<p>איך מוצאים מה לייבא: Terraform 1.14 הוסיפה בלוקי <code>list</code> בקבצי <code>*.tfquery.hcl</code> ואת הפקודה <code>terraform query</code>, שמחפשת בענן משאבים קיימים מסוג מסוים ויכולה לייצר עבורם את קונפיגורציית ה-import.</p>
<blockquote>💡 מהשטח: משאירים את בלוקי ה-<code>moved</code> בקוד לגרסה או שתיים (כל סביבה וכל צרכן של module משותף צריכים להריץ אותם), ואז מוחקים. המטרה היא PR של refactor שה-plan שלו אומר "0 to add, 0 to destroy".</blockquote>`
      }
    },
    {
      h: { en: "Step 7: test it, lint it, and the OpenTofu note", he: "צעד 7: לבדוק, להריץ lint, והערה על OpenTofu" },
      body: {
        en: `<p>The point: a module you share needs tests the same way a library does. Terraform has a native framework: <code>*.tftest.hcl</code> files run by <code>terraform test</code>. With <code>mock_provider</code> (1.7+) they run in seconds with no cloud credentials.</p>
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
<pre>$ terraform test
tests/queue.tftest.hcl... in progress
  run "creates_dlq_with_redrive"... pass
  run "rejects_zero_retries"... pass
tests/queue.tftest.hcl... tearing down
tests/queue.tftest.hcl... pass

Success! 2 passed, 0 failed.</pre>
<p>A cheap CI ladder for every PR: <code>terraform fmt -check</code> → <code>terraform validate</code> → <code>tflint</code> → <code>terraform test</code> → <code>terraform plan</code> posted to the PR → policy checks on the plan JSON. Use <code>command = apply</code> runs (real resources in a sandbox account) only for the few modules where behavior matters more than shape.</p>
<p><strong>OpenTofu</strong>: the Linux Foundation fork created after the 2023 BSL license change. As of late 2026 it is on 1.13.x, reads the same HCL and state, and adds a few things Terraform lacks, notably client-side state encryption, <code>for_each</code> on provider blocks, and the <code>-exclude</code> planning flag. Pick one per repo, pin it, and do not let two binaries write the same state. The full landscape is in <a href="#/lesson/iac-landscape">The IaC Landscape</a>.</p>
<blockquote>⚠️ Production tip: features keep moving (Terraform 1.17 added variables in provider requirements and GA policy checks with <code>-policies</code>). Read the CHANGELOG before bumping <code>required_version</code>, and bump in one small PR whose plan must be empty.</blockquote>`,
        he: `<p>השורה התחתונה: module שאתה משתף צריך בדיקות כמו כל ספרייה. ל-Terraform יש framework מובנה: קבצי <code>*.tftest.hcl</code> שרצים עם <code>terraform test</code>. עם <code>mock_provider</code> (מגרסה 1.7) הם רצים בשניות ובלי credentials לענן.</p>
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
<pre>$ terraform test
tests/queue.tftest.hcl... in progress
  run "creates_dlq_with_redrive"... pass
  run "rejects_zero_retries"... pass
tests/queue.tftest.hcl... tearing down
tests/queue.tftest.hcl... pass

Success! 2 passed, 0 failed.</pre>
<p>סולם CI זול לכל PR: <code>terraform fmt -check</code>, אחריו <code>terraform validate</code>, אחריו <code>tflint</code>, אחריו <code>terraform test</code>, ואז <code>terraform plan</code> שמתפרסם ב-PR, ובסוף בדיקות policy על ה-JSON של ה-plan. הרצות עם <code>command = apply</code> (משאבים אמיתיים ב-account של sandbox) שומרים רק לכמה modules שבהם ההתנהגות חשובה יותר מהצורה.</p>
<p><strong>OpenTofu</strong>: ה-fork של Linux Foundation שנולד אחרי שינוי רישיון ה-BSL ב-2023. בסוף 2026 הוא בגרסה 1.13.x, קורא את אותו HCL ואותו state, ומוסיף כמה דברים שאין ב-Terraform, בעיקר הצפנת state בצד הלקוח, <code>for_each</code> על בלוקי provider, ו-flag בשם <code>-exclude</code> ל-plan. בוחרים אחד לכל repo, נועלים גרסה, ולא נותנים לשני בינארים לכתוב לאותו state. התמונה המלאה ב-<a href="#/lesson/iac-landscape">מפת כלי ה-IaC</a>.</p>
<blockquote>⚠️ טיפ ל-production: הפיצ'רים ממשיכים לזוז (Terraform 1.17 הוסיפה variables בדרישות ה-providers ובדיקות policy עם <code>-policies</code> שהגיעו ל-GA). קרא את ה-CHANGELOG לפני שאתה מעלה את <code>required_version</code>, ותעלה גרסה ב-PR קטן אחד שה-plan שלו חייב להיות ריק.</blockquote>`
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
  track: "cloud",
  order: 141,
  icon: "💪",
  level: 2,
  minutes: 24,
  title: { en: "Bicep in Depth: Params, Modules, Scopes, What-if and Deployment Stacks", he: "Bicep לעומק: פרמטרים, modules, scopes, what-if ו-deployment stacks" },
  tldr: {
    en: "Bicep is a typed language that compiles to ARM JSON; Azure Resource Manager is the state. Master six things and you can run Azure infra with it: resource syntax and decorators, .bicepparam files, modules (local, registry, Azure Verified Modules) and existing resources, loops and conditions, the four scopes, and the safety net of what-if + deployment stacks + the linter.",
    he: "Bicep היא שפה עם טיפוסים שמתקמפלת ל-ARM JSON, ו-Azure Resource Manager הוא ה-state. שולטים בשישה דברים ואפשר להריץ איתה תשתית Azure: התחביר של resource ו-decorators, קבצי bicepparam, modules (מקומיים, מ-registry, Azure Verified Modules) ו-existing, לולאות ותנאים, ארבעת ה-scopes, ורשת הביטחון של what-if, deployment stacks וה-linter."
  },
  analogy: {
    en: "Terraform keeps its own notebook of what it built. Bicep is more like sending an order form to a very organized warehouse (ARM) that already knows everything in stock: you describe the shelf you want, ARM compares it with what is there and fills the gap. What-if is asking the clerk \"what would you change?\" before you sign, and a deployment stack is the receipt that lets the clerk later remove what you no longer ordered.",
    he: "Terraform מחזיק מחברת משלו של כל מה שהוא בנה. Bicep דומה יותר לשליחת טופס הזמנה למחסן מאוד מסודר (ARM) שכבר יודע מה יש במלאי: אתה מתאר את המדף שאתה רוצה, ARM משווה למה שיש וממלא את הפער. what-if זה לשאול את הפקיד \"מה היית משנה?\" לפני שחותמים, ו-deployment stack הוא הקבלה שמאפשרת לו אחר כך לפנות את מה שכבר לא הזמנת."
  },
  sections: [
    {
      h: { en: "The mental model and your first file", he: "המודל המנטלי והקובץ הראשון" },
      body: {
        en: `<p>The point: there is no state file. <code>bicep build</code> turns your file into an ARM JSON template, ARM deploys it, and ARM itself is the source of truth. The default mode is <strong>Incremental</strong>: resources in the file are created or updated; resources <em>not</em> in the file are left alone. (The side-by-side with Terraform for the same stack is in <a href="#/lesson/iac-side-by-side">Same Infra, Four Tools</a>.)</p>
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
<li><code>sa</code> is the <strong>symbolic name</strong>; reference <code>sa.id</code>, <code>sa.properties.primaryEndpoints.blob</code> and Bicep infers the dependency (no <code>dependsOn</code> needed).</li>
<li><code>@2024-01-01</code> is the ARM API version: it decides which properties exist. Pin it and bump on purpose.</li>
<li><code>uniqueString(resourceGroup().id)</code> gives a stable 13-char hash, the standard trick for globally unique names.</li>
</ul>
<pre>az deployment group create -g rg-app-dev -f main.bicep -p env=dev</pre>
<blockquote>⚠️ Production tip: Incremental mode means deleting a resource from the file does <strong>not</strong> delete it in Azure. It keeps running and costing money. Deployment stacks (later in this lesson) are the modern fix; Complete mode is the old, dangerous one.</blockquote>`,
        he: `<p>השורה התחתונה: אין קובץ state. <code>bicep build</code> הופך את הקובץ שלך ל-template של ARM JSON, ה-ARM מבצע את ה-deploy, וה-ARM עצמו הוא מקור האמת. מצב ברירת המחדל הוא <strong>Incremental</strong>: משאבים שבקובץ נוצרים או מתעדכנים; משאבים <em>שלא</em> בקובץ לא נוגעים בהם. (ההשוואה מול Terraform על אותו stack נמצאת ב-<a href="#/lesson/iac-side-by-side">אותה תשתית, ארבעה כלים</a>.)</p>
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
<li><code>sa</code> הוא ה-<strong>symbolic name</strong>; כשאתה מפנה ל-<code>sa.id</code> או ל-<code>sa.properties.primaryEndpoints.blob</code>, Bicep מסיק את התלות לבד (לא צריך <code>dependsOn</code>).</li>
<li><code>@2024-01-01</code> היא גרסת ה-API של ARM, והיא קובעת אילו properties קיימים. נועלים אותה ומעלים בכוונה.</li>
<li><code>uniqueString(resourceGroup().id)</code> נותן hash יציב באורך 13 תווים, הטריק הסטנדרטי לשמות שחייבים להיות ייחודיים בכל Azure.</li>
</ul>
<pre>az deployment group create -g rg-app-dev -f main.bicep -p env=dev</pre>
<blockquote>⚠️ טיפ ל-production: מצב Incremental אומר שמחיקת משאב מהקובץ <strong>לא</strong> מוחקת אותו ב-Azure. הוא ממשיך לרוץ ולעלות כסף. Deployment stacks (בהמשך השיעור) הם הפתרון המודרני; מצב Complete הוא הישן והמסוכן.</blockquote>`
      }
    },
    {
      h: { en: "Parameters: types, decorators and .bicepparam files", he: "פרמטרים: טיפוסים, decorators וקבצי bicepparam" },
      body: {
        en: `<p>The point: keep one <code>main.bicep</code> and one small <code>.bicepparam</code> per environment. Unlike JSON parameter files, <code>.bicepparam</code> is type-checked against the template, so a typo fails at build time, not mid-deployment.</p>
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
param appInstances int = 2</pre>
<pre>// prod.bicepparam
using './main.bicep'

param subnets = [
  { name: 'app', prefix: '10.20.1.0/24', withNsg: true }
  { name: 'data', prefix: '10.20.2.0/24' }
]
param appInstances = 4
param sqlAdminPassword = az.getSecret('&lt;sub-id&gt;', 'rg-security', 'kv-acme-prod', 'sql-admin')
param buildId = readEnvironmentVariable('BUILD_BUILDID', 'local')</pre>
<pre>az deployment group create -g rg-app-prod -f main.bicep -p prod.bicepparam</pre>
<ul>
<li><code>@secure()</code> keeps the value out of deployment history and logs. Never give a secure param a default value (the linter flags it).</li>
<li><code>az.getSecret</code> pulls from Key Vault at deployment time; the deploying identity needs <code>Microsoft.KeyVault/vaults/deploy/action</code> on that vault.</li>
<li>Shared values across environments: a base file and <code>extends 'base.bicepparam'</code> (GA in 2026), instead of copy-paste.</li>
<li>User-defined types with <code>@export()</code> can be shared with <code>import { subnetSpec } from 'types.bicep'</code>.</li>
</ul>
<blockquote>💡 Real world: typed object params replaced dozens of flat string params in most mature Bicep repos. A wrong key in <code>prod.bicepparam</code> now shows as a red squiggle in VS Code instead of an ARM error 12 minutes into a release.</blockquote>`,
        he: `<p>השורה התחתונה: מחזיקים <code>main.bicep</code> אחד וקובץ <code>.bicepparam</code> קטן לכל סביבה. בניגוד לקבצי פרמטרים ב-JSON, קובץ bicepparam נבדק מול ה-template, אז שגיאת הקלדה נכשלת בזמן build ולא באמצע deployment.</p>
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
param appInstances int = 2</pre>
<pre>// prod.bicepparam
using './main.bicep'

param subnets = [
  { name: 'app', prefix: '10.20.1.0/24', withNsg: true }
  { name: 'data', prefix: '10.20.2.0/24' }
]
param appInstances = 4
param sqlAdminPassword = az.getSecret('&lt;sub-id&gt;', 'rg-security', 'kv-acme-prod', 'sql-admin')
param buildId = readEnvironmentVariable('BUILD_BUILDID', 'local')</pre>
<pre>az deployment group create -g rg-app-prod -f main.bicep -p prod.bicepparam</pre>
<ul>
<li><code>@secure()</code> מוציא את הערך מה-deployment history ומהלוגים. אף פעם לא נותנים ערך ברירת מחדל לפרמטר secure (ה-linter מסמן את זה).</li>
<li><code>az.getSecret</code> מושך מ-Key Vault בזמן ה-deployment; ל-identity שמריצה צריכה להיות ההרשאה <code>Microsoft.KeyVault/vaults/deploy/action</code> על ה-vault.</li>
<li>ערכים משותפים לכמה סביבות: קובץ בסיס ו-<code>extends 'base.bicepparam'</code> (הגיע ל-GA ב-2026), במקום copy-paste.</li>
<li>טיפוסים שהגדרת עם <code>@export()</code> אפשר לשתף עם <code>import { subnetSpec } from 'types.bicep'</code>.</li>
</ul>
<blockquote>💡 מהשטח: ברוב ה-repos הבוגרים של Bicep, פרמטרים מסוג object עם טיפוס החליפו עשרות פרמטרים שטוחים של string. מפתח שגוי ב-prod.bicepparam מופיע עכשיו כקו אדום ב-VS Code, במקום שגיאת ARM אחרי 12 דקות של release.</blockquote>`
      }
    },
    {
      h: { en: "Modules, existing resources, loops and conditions", he: "Modules, משאבים קיימים, לולאות ותנאים" },
      body: {
        en: `<p>The point: a module is just another .bicep file deployed as a nested deployment; <code>existing</code> references something you do not own; <code>[for ...]</code> and <code>if</code> replace copy-paste.</p>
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
<p><strong>Azure Verified Modules (AVM)</strong> is Microsoft's official, tested module library for both Bicep and Terraform: resource modules (<code>avm/res/...</code>, one resource with its best-practice defaults) and pattern modules (<code>avm/ptn/...</code>, a landing zone, a hub network). Publish your own modules to a private Azure Container Registry and consume them as <code>br:acmeregistry.azurecr.io/bicep/modules/queue:1.4.0</code>.</p>
<blockquote>⚠️ Production tip: a module's <code>name</code> is a deployment name and must be unique within its scope per run. Two loops writing <code>name: 'network'</code> into the same resource group overwrite each other's deployment record; include the env or the loop index.</blockquote>`,
        he: `<p>השורה התחתונה: module הוא פשוט עוד קובץ bicep שרץ כ-nested deployment; <code>existing</code> מפנה למשהו שלא בבעלותך; <code>[for ...]</code> ו-<code>if</code> מחליפים copy-paste.</p>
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
<p><strong>Azure Verified Modules (AVM)</strong> היא ספריית ה-modules הרשמית והנבדקת של Microsoft, גם ל-Bicep וגם ל-Terraform: resource modules (<code>avm/res/...</code>, משאב אחד עם ברירות מחדל של best practice) ו-pattern modules (<code>avm/ptn/...</code>, למשל landing zone או hub network). את ה-modules שלך מפרסמים ל-Azure Container Registry פרטי וצורכים אותם בתור <code>br:acmeregistry.azurecr.io/bicep/modules/queue:1.4.0</code>.</p>
<blockquote>⚠️ טיפ ל-production: ה-<code>name</code> של module הוא שם של deployment, והוא חייב להיות ייחודי ב-scope שלו בכל הרצה. שתי לולאות שכותבות <code>name: 'network'</code> לאותו resource group דורסות אחת לשנייה את רשומת ה-deployment; תכניס לשם את הסביבה או את האינדקס של הלולאה.</blockquote>`
      }
    },
    {
      h: { en: "Scopes: resource group, subscription, management group, tenant", he: "Scopes: resource group, subscription, management group, tenant" },
      body: {
        en: `<p>The point: every Bicep file has one <code>targetScope</code> (default <code>resourceGroup</code>), and you pick the matching CLI command. Modules can deploy to a different scope with <code>scope:</code>, which is how one subscription-level file creates resource groups and fills them.</p>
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
<table>
<tr><th>targetScope</th><th>Typical content</th><th>Command</th></tr>
<tr><td><code>resourceGroup</code></td><td>App resources</td><td><code>az deployment group create -g &lt;rg&gt;</code></td></tr>
<tr><td><code>subscription</code></td><td>RGs, policy/role assignments, budgets</td><td><code>az deployment sub create -l &lt;region&gt;</code></td></tr>
<tr><td><code>managementGroup</code></td><td>Policy definitions, landing-zone guardrails</td><td><code>az deployment mg create -m &lt;mg&gt; -l &lt;region&gt;</code></td></tr>
<tr><td><code>tenant</code></td><td>Management groups themselves, rare</td><td><code>az deployment tenant create -l &lt;region&gt;</code></td></tr>
</table>
<p>Subscription, management group and tenant deployments need <code>-l</code> because the deployment record itself is stored in a region.</p>
<blockquote>💡 Real world: platform teams run the management group and subscription layers (see <a href="#/lesson/cloud-landing-zones">Landing Zones</a>); app teams own resource-group files. The split matches RBAC: app pipelines get Contributor on their RGs only.</blockquote>`,
        he: `<p>השורה התחתונה: לכל קובץ Bicep יש <code>targetScope</code> אחד (ברירת המחדל היא <code>resourceGroup</code>), ובוחרים את פקודת ה-CLI שמתאימה לו. modules יכולים לרוץ ב-scope אחר עם <code>scope:</code>, וכך קובץ אחד ברמת subscription יוצר resource groups וממלא אותם.</p>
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
<table>
<tr><th>targetScope</th><th>תוכן טיפוסי</th><th>פקודה</th></tr>
<tr><td><code>resourceGroup</code></td><td>משאבי האפליקציה</td><td><code>az deployment group create -g &lt;rg&gt;</code></td></tr>
<tr><td><code>subscription</code></td><td>RGs, הקצאות policy ותפקידים, budgets</td><td><code>az deployment sub create -l &lt;region&gt;</code></td></tr>
<tr><td><code>managementGroup</code></td><td>הגדרות policy, מעקות של landing zone</td><td><code>az deployment mg create -m &lt;mg&gt; -l &lt;region&gt;</code></td></tr>
<tr><td><code>tenant</code></td><td>ה-management groups עצמם, נדיר</td><td><code>az deployment tenant create -l &lt;region&gt;</code></td></tr>
</table>
<p>deployments ברמת subscription, management group ו-tenant צריכים <code>-l</code>, כי רשומת ה-deployment עצמה נשמרת באזור מסוים.</p>
<blockquote>💡 מהשטח: צוותי platform מנהלים את שכבות ה-management group וה-subscription (ראה <a href="#/lesson/cloud-landing-zones">Landing Zones</a>); צוותי האפליקציה מחזיקים את קבצי ה-resource group. החלוקה הזו תואמת ל-RBAC: ה-pipelines של האפליקציה מקבלים Contributor רק על ה-RGs שלהם.</blockquote>`
      }
    },
    {
      h: { en: "The safety net: linter, what-if and deployment stacks", he: "רשת הביטחון: linter, what-if ו-deployment stacks" },
      body: {
        en: `<p>The point: three layers catch three kinds of mistakes. The <strong>linter</strong> catches bad code, <strong>what-if</strong> shows what ARM will change, and <strong>deployment stacks</strong> make deletes and manual tampering part of the model.</p>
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
<p>What-if can show noise (properties the API fills in), so read it like a plan, not a contract. Then deploy as a <strong>stack</strong>:</p>
<pre>az stack group create \\
  --name app-prod --resource-group rg-app-prod \\
  --template-file main.bicep --parameters prod.bicepparam \\
  --action-on-unmanage deleteResources \\
  --deny-settings-mode denyWriteAndDelete \\
  --deny-settings-excluded-principals &lt;pipeline-identity-object-id&gt;</pre>
<ul>
<li><code>--action-on-unmanage</code>: what happens to a resource you removed from the file: <code>detachAll</code> (default behavior, keep it), <code>deleteResources</code>, or <code>deleteAll</code> (also resource groups).</li>
<li><code>--deny-settings-mode</code>: <code>none</code>, <code>denyDelete</code> or <code>denyWriteAndDelete</code> puts a deny assignment on managed resources, so a portal click cannot drift prod. Exclude the pipeline identity (up to five principals; use a group for more).</li>
<li>Stacks support what-if too, and <code>bicep snapshot</code> (GA since v0.41) records the expanded resources per parameter file so a PR diff shows the effect of a template change.</li>
</ul>
<blockquote>⚠️ Production tip: deny settings apply to the control plane only. Someone with data-plane rights can still delete blobs or secrets. Pair stacks with resource locks on data stores and with backup.</blockquote>`,
        he: `<p>השורה התחתונה: שלוש שכבות תופסות שלושה סוגי טעויות. ה-<strong>linter</strong> תופס קוד רע, <strong>what-if</strong> מראה מה ARM ישנה, ו-<strong>deployment stacks</strong> מכניסים למודל גם מחיקות וגם שינויים ידניים.</p>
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
<p>ב-what-if יכול להיות רעש (properties שה-API ממלא לבד), אז קוראים אותו כמו plan ולא כמו חוזה. אחר כך מריצים deploy בתור <strong>stack</strong>:</p>
<pre>az stack group create \\
  --name app-prod --resource-group rg-app-prod \\
  --template-file main.bicep --parameters prod.bicepparam \\
  --action-on-unmanage deleteResources \\
  --deny-settings-mode denyWriteAndDelete \\
  --deny-settings-excluded-principals &lt;pipeline-identity-object-id&gt;</pre>
<ul>
<li><code>--action-on-unmanage</code>: מה קורה למשאב שהוצאת מהקובץ: <code>detachAll</code> (ההתנהגות הרגילה, משאירים אותו), <code>deleteResources</code>, או <code>deleteAll</code> (כולל resource groups).</li>
<li><code>--deny-settings-mode</code>: הערכים <code>none</code>, <code>denyDelete</code> או <code>denyWriteAndDelete</code> שמים deny assignment על המשאבים המנוהלים, כך שקליק ב-portal לא יכול לייצר drift ב-prod. מחריגים את ה-identity של ה-pipeline (עד חמישה principals; ליותר משתמשים בקבוצה).</li>
<li>גם stacks תומכים ב-what-if, ו-<code>bicep snapshot</code> (ב-GA מגרסה v0.41) שומר את המשאבים המורחבים לכל קובץ פרמטרים, כך שה-diff ב-PR מראה מה שינוי ב-template עושה בפועל.</li>
</ul>
<blockquote>⚠️ טיפ ל-production: deny settings חלים רק על ה-control plane. מי שיש לו הרשאות data plane עדיין יכול למחוק blobs או secrets. משלבים stacks עם resource locks על מאגרי מידע ועם גיבוי.</blockquote>`
      }
    },
    {
      h: { en: "Bicep vs ARM JSON vs Terraform on Azure", he: "Bicep מול ARM JSON מול Terraform על Azure" },
      body: {
        en: `<p>The point: on an Azure-only estate Bicep is the native, zero-state option; Terraform wins when you also manage other clouds, SaaS (Datadog, GitHub, Cloudflare) or want one workflow everywhere. Nobody should hand-write ARM JSON in 2026.</p>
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
<p>Migrating: <code>az bicep decompile --file template.json</code> gives a best-effort Bicep from ARM JSON; expect to clean it up. AVM ships equivalent Bicep and Terraform modules, so a team can standardize on the same reviewed defaults whichever tool it picks.</p>
<blockquote>💡 Real world: a common split in Israeli Azure shops is Bicep for the landing zone (management groups, policies, hub network) owned by the platform team, and Terraform for app teams that also wire Datadog, PagerDuty and GitHub. Both read the same naming and tagging standard.</blockquote>`,
        he: `<p>השורה התחתונה: בסביבה שכולה Azure, Bicep היא האופציה ה-native בלי state; Terraform מנצחת כשמנהלים גם עננים אחרים, SaaS (Datadog, GitHub, Cloudflare) או כשרוצים workflow אחד בכל מקום. אף אחד לא צריך לכתוב ARM JSON ביד ב-2026.</p>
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
<p>הגירה: <code>az bicep decompile --file template.json</code> נותן Bicep בערך נכון מתוך ARM JSON; תתכונן לנקות אותו. AVM מספק modules מקבילים ב-Bicep וב-Terraform, כך שצוות יכול להתיישר על אותן ברירות מחדל שעברו review, לא משנה איזה כלי בחר.</p>
<blockquote>💡 מהשטח: חלוקה נפוצה בחברות Azure בישראל: Bicep ל-landing zone (management groups, policies, hub network) בבעלות צוות ה-platform, ו-Terraform לצוותי אפליקציה שמחברים גם Datadog, PagerDuty ו-GitHub. שניהם עובדים לפי אותו תקן שמות ו-tags.</blockquote>`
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
  analogy: {
    en: "Launching an LLM feature is like opening a restaurant with a brilliant but moody chef. The menu (prompt), the supplier (model) and the pantry (retrieval index) must be written down so you know what changed when a dish tastes different. You taste every new recipe before it reaches the dining room (eval gate), serve it to one table first (canary), and keep the old recipe card on the wall so you can switch back in a minute (rollback).",
    he: "להשיק פיצ'ר LLM זה כמו לפתוח מסעדה עם שף מבריק אבל הפכפך. התפריט (prompt), הספק (המודל) והמזווה (אינדקס ה-retrieval) חייבים להיות כתובים, כדי שתדע מה השתנה כשמנה פתאום טועמת אחרת. טועמים כל מתכון חדש לפני שהוא יוצא לאולם (שער evals), מגישים אותו קודם לשולחן אחד (canary), ומשאירים את כרטיס המתכון הישן על הקיר כדי לחזור אליו תוך דקה (rollback)."
  },
  sections: [
    {
      h: { en: "Day 0: pin every moving part in a release manifest", he: "יום 0: נועלים כל חלק זז ב-release manifest" },
      body: {
        en: `<p>The point: an LLM feature has at least five things that change behavior, and only one of them is your code. If they are not versioned together, "it got worse on Tuesday" is unanswerable. (Concepts: <a href="#/lesson/ai-llmops">LLMOps</a>.)</p>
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
<p>The launch checklist that goes with it:</p>
<table>
<tr><th>Item</th><th>Why on day 0</th></tr>
<tr><td>Kill switch flag with a non-LLM fallback (search results, "contact support")</td><td>Your first incident response must not need a deploy</td></tr>
<tr><td>Calls go through the AI gateway with a per-feature key and budget</td><td>Cost and rate limits per feature and per tenant, from the first request</td></tr>
<tr><td>Model deprecation date of the pinned snapshot in the calendar</td><td>Providers retire snapshots; a forced migration is an untested release</td></tr>
<tr><td>Data rules agreed: what is logged, retention, PII redaction</td><td>Prompts and outputs are user data</td></tr>
<tr><td>Owner and on-call rotation named in the manifest's repo</td><td>Someone must get the page</td></tr>
</table>
<blockquote>💡 Real world: the most common "the model got dumber" ticket turns out to be a retrieval index rebuild or a prompt edit made directly in a vendor console. Pinning all five parts in one reviewed file removes that whole class of mystery.</blockquote>`,
        he: `<p>השורה התחתונה: לפיצ'ר LLM יש לפחות חמישה דברים שמשנים התנהגות, ורק אחד מהם הוא הקוד שלך. אם הם לא מנוהלים בגרסה ביחד, לשאלה "זה נהיה גרוע ביום שלישי" אין תשובה. (המושגים: <a href="#/lesson/ai-llmops">LLMOps</a>.)</p>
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
<p>ה-checklist להשקה שהולך איתו:</p>
<table>
<tr><th>פריט</th><th>למה כבר ביום 0</th></tr>
<tr><td>Kill switch עם fallback בלי LLM (תוצאות חיפוש, "פנה לתמיכה")</td><td>התגובה לאירוע הראשון לא אמורה לדרוש deploy</td></tr>
<tr><td>הקריאות עוברות דרך ה-AI gateway עם key ו-budget לכל פיצ'ר</td><td>עלות ו-rate limits לכל פיצ'ר ולכל tenant, מהבקשה הראשונה</td></tr>
<tr><td>תאריך ה-deprecation של ה-snapshot הנעול ביומן</td><td>ספקים מוציאים snapshots משימוש; מיגרציה בכפייה היא release שלא נבדק</td></tr>
<tr><td>כללי מידע מוסכמים: מה נרשם ללוג, retention, הסתרת PII</td><td>prompts ו-outputs הם מידע של משתמשים</td></tr>
<tr><td>בעלים ורוטציית on-call כתובים ב-repo של ה-manifest</td><td>מישהו צריך לקבל את ה-page</td></tr>
</table>
<blockquote>💡 מהשטח: הטיקט הנפוץ ביותר של "המודל נהיה טיפש" מתברר בדרך כלל כבנייה מחדש של אינדקס ה-retrieval, או כעריכת prompt שמישהו עשה ישירות ב-console של הספק. נעילה של כל חמשת החלקים בקובץ אחד שעובר review מעלימה את כל סוג התעלומות הזה.</blockquote>`
      }
    },
    {
      h: { en: "Day 1: trace every call and build the five-panel dashboard", he: "יום 1: trace לכל קריאה ו-dashboard של חמישה פאנלים" },
      body: {
        en: `<p>The point: you cannot operate what you cannot slice by release. Every LLM call becomes a span with the OpenTelemetry GenAI attributes plus <strong>your</strong> release and prompt version, and five panels answer 90% of on-call questions.</p>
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
<p>The GenAI conventions now live in their own OpenTelemetry repository and many attributes are still marked Development, so pin the instrumentation library version and expect renames. The five panels, all split by <code>release</code>:</p>
<table>
<tr><th>Panel</th><th>Example query</th><th>Healthy looks like</th></tr>
<tr><td>Time to first token p50/p95</td><td><code>histogram_quantile(0.95, sum by (le, release) (rate(llm_ttft_seconds_bucket[5m])))</code></td><td>p95 under your UX budget, e.g. 1.5 s</td></tr>
<tr><td>Outcome mix</td><td><code>sum by (outcome) (rate(llm_requests_total[5m]))</code> where outcome = ok, rate_limited, provider_error, timeout, schema_invalid, refused, fallback</td><td>ok above 98%, fallback flat</td></tr>
<tr><td>Tokens per request</td><td>input and output token histograms</td><td>Stable; a jump means a prompt or retrieval change</td></tr>
<tr><td>Cost</td><td><code>sum by (tenant) (increase(llm_cost_usd_total[1d]))</code> and cost per successful task</td><td>Within the manifest budget</td></tr>
<tr><td>User signal</td><td>thumbs-down rate, escalation-to-human rate, retries within 60 s</td><td>Flat or improving per release</td></tr>
</table>
<blockquote>⚠️ Production tip: log prompts and outputs to a separate, access-controlled store with short retention and PII redaction, linked by trace id. Do not put full prompt text into span attributes that flow to a shared tracing backend.</blockquote>`,
        he: `<p>השורה התחתונה: אי אפשר לתפעל משהו שאי אפשר לחתוך לפי release. כל קריאת LLM הופכת ל-span עם ה-attributes של OpenTelemetry GenAI, ועוד ה-release וגרסת ה-prompt <strong>שלך</strong>, וחמישה פאנלים עונים על 90% משאלות ה-on-call.</p>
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
<p>ה-GenAI conventions עברו ל-repository משלהן ב-OpenTelemetry והרבה attributes עדיין מסומנים Development, אז נועלים את גרסת ספריית ה-instrumentation ומצפים לשינויי שמות. חמשת הפאנלים, כולם מפוצלים לפי <code>release</code>:</p>
<table>
<tr><th>פאנל</th><th>שאילתה לדוגמה</th><th>איך נראה מצב תקין</th></tr>
<tr><td>Time to first token ב-p50 וב-p95</td><td><code>histogram_quantile(0.95, sum by (le, release) (rate(llm_ttft_seconds_bucket[5m])))</code></td><td>p95 מתחת לתקציב ה-UX שלך, למשל 1.5 s</td></tr>
<tr><td>תמהיל תוצאות</td><td><code>sum by (outcome) (rate(llm_requests_total[5m]))</code> כשה-outcome הוא ok, rate_limited, provider_error, timeout, schema_invalid, refused או fallback</td><td>ok מעל 98%, ו-fallback שטוח</td></tr>
<tr><td>Tokens לבקשה</td><td>histograms של input ו-output tokens</td><td>יציב; קפיצה אומרת ששינו prompt או retrieval</td></tr>
<tr><td>עלות</td><td><code>sum by (tenant) (increase(llm_cost_usd_total[1d]))</code> ועלות למשימה שהצליחה</td><td>בתוך ה-budget שב-manifest</td></tr>
<tr><td>אות מהמשתמש</td><td>שיעור thumbs-down, שיעור העברה לנציג אנושי, ניסיונות חוזרים תוך 60 s</td><td>שטוח או משתפר בכל release</td></tr>
</table>
<blockquote>⚠️ טיפ ל-production: שומרים prompts ו-outputs ב-store נפרד עם בקרת גישה, retention קצר והסתרת PII, ומקשרים לפי trace id. לא שמים את הטקסט המלא של ה-prompt ב-attributes של span שזורמים ל-backend משותף של tracing.</blockquote>`
      }
    },
    {
      h: { en: "Day 2: an eval gate in CI that blocks bad changes", he: "יום 2: שער evals ב-CI שחוסם שינויים רעים" },
      body: {
        en: `<p>The point: any PR that touches the prompt, model route, retrieval or tool schema must run the eval suite against the current production release and fail on regression. Start small and real; grow it every week.</p>
<ol>
<li><strong>Golden set</strong>: 150-300 cases sampled from real (redacted) traffic, plus every past incident. Tag each by intent and difficulty.</li>
<li><strong>Graders</strong>: deterministic first (JSON schema valid, required fields, cites a source id, no forbidden phrases), then an LLM judge calibrated against ~100 human labels for the fuzzy parts.</li>
<li><strong>Thresholds in the repo</strong>, compared with the baseline, not absolute only.</li>
</ol>
<pre># .github/workflows/llm-evals.yml (excerpt)
on:
  pull_request:
    paths: ["llm/**", "prompts/**", "retrieval/**"]
jobs:
  evals:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - run: ./scripts/run-evals --suite support-answer --candidate HEAD --baseline prod --out report.json
      - run: ./scripts/gate report.json --min-pass-rate 0.92 --max-regression 0.02 --max-cost-delta 0.15</pre>
<pre>suite support-answer   cases=240   baseline=2026.12.01-1   candidate=PR-913
pass_rate      0.938  →  0.921   (-1.7 pts)   ok (max -2.0)
schema_valid   1.000  →  1.000                ok
cites_source   0.962  →  0.904   (-5.8 pts)   FAIL
cost/request   $0.0041 → $0.0043 (+4.9%)      ok
GATE: FAILED (cites_source)</pre>
<p>Statistics, judge calibration and dataset design go deeper in <a href="#/lesson/ai-llmops">LLMOps</a> and <a href="#/lesson/ai-agent-evals">agent evals</a>; the habit to build this week is simply that no prompt change merges without this report in the PR.</p>
<blockquote>💡 Real world: per-metric gates catch what an average hides. In the report above the overall pass rate barely moved, but source citations dropped almost 6 points, which in a support bot means confident answers with no link to check.</blockquote>`,
        he: `<p>השורה התחתונה: כל PR שנוגע ב-prompt, ב-route של המודל, ב-retrieval או ב-schema של ה-tools חייב להריץ את חבילת ה-evals מול ה-release הנוכחי ב-production, ולהיכשל אם יש נסיגה. מתחילים קטן ואמיתי, ומגדילים כל שבוע.</p>
<ol>
<li><strong>Golden set</strong>: 150 עד 300 מקרים שנדגמו מתעבורה אמיתית (אחרי הסתרה), ועוד כל אירוע עבר. מתייגים כל אחד לפי כוונה ורמת קושי.</li>
<li><strong>Graders</strong>: קודם דטרמיניסטיים (JSON schema תקין, שדות חובה, מצטט מזהה מקור, בלי ביטויים אסורים), ואחר כך LLM judge שעבר כיול מול כ-100 תיוגים אנושיים בשביל החלקים העמומים.</li>
<li><strong>ספים בתוך ה-repo</strong>, בהשוואה ל-baseline ולא רק כערך מוחלט.</li>
</ol>
<pre># .github/workflows/llm-evals.yml (excerpt)
on:
  pull_request:
    paths: ["llm/**", "prompts/**", "retrieval/**"]
jobs:
  evals:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - run: ./scripts/run-evals --suite support-answer --candidate HEAD --baseline prod --out report.json
      - run: ./scripts/gate report.json --min-pass-rate 0.92 --max-regression 0.02 --max-cost-delta 0.15</pre>
<pre>suite support-answer   cases=240   baseline=2026.12.01-1   candidate=PR-913
pass_rate      0.938  →  0.921   (-1.7 pts)   ok (max -2.0)
schema_valid   1.000  →  1.000                ok
cites_source   0.962  →  0.904   (-5.8 pts)   FAIL
cost/request   $0.0041 → $0.0043 (+4.9%)      ok
GATE: FAILED (cites_source)</pre>
<p>סטטיסטיקה, כיול של ה-judge ועיצוב ה-dataset מוסברים לעומק ב-<a href="#/lesson/ai-llmops">LLMOps</a> וב-<a href="#/lesson/ai-agent-evals">evals לסוכנים</a>; ההרגל לבנות השבוע הוא פשוט שאף שינוי prompt לא נכנס בלי הדוח הזה ב-PR.</p>
<blockquote>💡 מהשטח: שער לכל מדד תופס מה שממוצע מסתיר. בדוח למעלה שיעור ההצלחה הכללי כמעט לא זז, אבל ציטוט המקורות ירד בכמעט 6 נקודות, ובבוט תמיכה זה אומר תשובות בטוחות בעצמן בלי לינק לבדיקה.</blockquote>`
      }
    },
    {
      h: { en: "Day 3: ship a prompt or model change: shadow, canary, ramp, rollback", he: "יום 3: לשחרר שינוי prompt או מודל: shadow, canary, הרחבה, rollback" },
      body: {
        en: `<p>The point: a passing eval is necessary, not sufficient; real users ask things your golden set does not. Ship LLM changes like risky config: behind a flag, to a small sticky slice, with automatic rollback criteria decided in advance.</p>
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
<ol>
<li><strong>Shadow</strong> (optional, for model swaps): send a copy of live requests to the candidate, discard its answer, and compare latency, cost, schema validity and a judge score offline. Costs double tokens for the sample; 2-5% of traffic for a day is usually enough.</li>
<li><strong>Canary</strong>: 1-5% sticky by user, so one person does not bounce between personalities.</li>
<li><strong>Ramp</strong> on a schedule, only when the comparison is green with enough samples.</li>
<li><strong>Rollback</strong> = set the flag back to the old release id. No build, no deploy, seconds. This is why prompts and manifests are data, not code baked into the image.</li>
</ol>
<blockquote>⚠️ Production tip: compare candidate and control in the <em>same</em> hours. LLM quality signals swing by time of day and customer mix; a candidate that ran only on Sunday will look better or worse than it is. More on canary mechanics in <a href="#/lesson/rel-deployments">deployment strategies</a>.</blockquote>`,
        he: `<p>השורה התחתונה: eval שעבר הוא תנאי הכרחי, לא מספיק; משתמשים אמיתיים שואלים דברים שאין ב-golden set. משחררים שינויי LLM כמו קונפיג מסוכן: מאחורי flag, לפרוסה קטנה ו-sticky, עם קריטריונים ל-rollback אוטומטי שנקבעו מראש.</p>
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
<ol>
<li><strong>Shadow</strong> (אופציונלי, בהחלפת מודל): שולחים עותק של בקשות חיות ל-candidate, זורקים את התשובה שלו, ומשווים offline את ה-latency, העלות, תקינות ה-schema וציון של judge. זה עולה פי שניים tokens על המדגם; 2-5% מהתעבורה ליום אחד בדרך כלל מספיקים.</li>
<li><strong>Canary</strong>: 1-5% ו-sticky לפי משתמש, כדי שאדם אחד לא יקפוץ בין שתי אישיויות.</li>
<li><strong>הרחבה</strong> לפי לוח זמנים, רק כשההשוואה ירוקה עם מספיק דגימות.</li>
<li><strong>Rollback</strong> זה להחזיר את ה-flag ל-release id הישן. בלי build, בלי deploy, תוך שניות. בגלל זה prompts ו-manifests הם data ולא קוד שנאפה לתוך ה-image.</li>
</ol>
<blockquote>⚠️ טיפ ל-production: משווים candidate ו-control באותן שעות בדיוק. אותות האיכות של LLM משתנים לפי שעה ביום ולפי תמהיל הלקוחות; candidate שרץ רק ביום ראשון ייראה טוב יותר או גרוע יותר ממה שהוא באמת. עוד על המכניקה של canary ב-<a href="#/lesson/rel-deployments">אסטרטגיות deploy</a>.</blockquote>`
      }
    },
    {
      h: { en: "Day 4: the LLM incident table", he: "יום 4: טבלת האירועים של LLM" },
      body: {
        en: `<p>The point: LLM features fail in a few recognizable ways, and each has a first check and a safe first action. Put this table in the runbook before the first page.</p>
<table>
<tr><th>Symptom</th><th>First check</th><th>Safe first action</th></tr>
<tr><td>Spike of 429 / 5xx from the provider</td><td>Gateway panel by route; provider status page</td><td>Shift to the fallback route; lower concurrency; serve the non-LLM fallback for low-value calls</td></tr>
<tr><td>p95 latency doubles, no errors</td><td>Output tokens per request by release; finish_reason=length rate</td><td>A verbose prompt or model is the usual cause: roll back the release, cap max_output_tokens</td></tr>
<tr><td>Cost spike</td><td>Cost by tenant and feature; agent steps per request</td><td>Per-tenant budget at the gateway; lower max_agent_steps; block the abusing key</td></tr>
<tr><td>"Answers got worse" complaints</td><td>Thumbs-down by release; sample 20 traces; was the index or prompt changed?</td><td>Roll back to the last good release id; add the failing cases to the golden set</td></tr>
<tr><td>schema_invalid rate rises</td><td>Raw outputs that failed parsing</td><td>Enable structured output / JSON mode if available; retry once; roll back</td></tr>
<tr><td>Possible prompt injection or data leak</td><td>Traces with tool calls to unusual destinations</td><td>Kill switch or disable the tool; treat as a security incident (<a href="#/lesson/ai-security-practice">AI security in practice</a>)</td></tr>
</table>
<pre># the three commands on-call actually types
flagctl set llm.support-answer.release 2026.12.01-1      # roll back
flagctl set llm.support-answer.enabled false              # kill switch → non-LLM fallback
gatewayctl route set support-answer --primary secondary-large   # provider failover</pre>
<blockquote>💡 Real world: a quiet failure mode is the provider changing what an alias points to. If someone skipped day 0 and used "latest", the dashboards show a step change in tokens per request at a time when nobody deployed anything. The fix is the pin, not a rollback.</blockquote>`,
        he: `<p>השורה התחתונה: פיצ'רים של LLM נכשלים בכמה דרכים מוכרות, ולכל אחת יש בדיקה ראשונה ופעולה ראשונה בטוחה. מכניסים את הטבלה הזו ל-runbook לפני ה-page הראשון.</p>
<table>
<tr><th>סימפטום</th><th>בדיקה ראשונה</th><th>פעולה ראשונה בטוחה</th></tr>
<tr><td>קפיצה ב-429 או 5xx מהספק</td><td>פאנל ה-gateway לפי route; דף הסטטוס של הספק</td><td>מעבר ל-route ה-fallback; הורדת concurrency; fallback בלי LLM לקריאות פחות חשובות</td></tr>
<tr><td>p95 latency מוכפל, בלי שגיאות</td><td>Output tokens לבקשה לפי release; שיעור finish_reason=length</td><td>הסיבה הרגילה היא prompt או מודל פטפטן: rollback ל-release, הגבלת max_output_tokens</td></tr>
<tr><td>קפיצה בעלות</td><td>עלות לפי tenant ולפי פיצ'ר; צעדי agent לבקשה</td><td>budget לכל tenant ב-gateway; הורדת max_agent_steps; חסימת ה-key שמנצל</td></tr>
<tr><td>תלונות ש"התשובות נהיו גרועות"</td><td>Thumbs-down לפי release; דגימה של 20 traces; האם שינו אינדקס או prompt?</td><td>rollback ל-release id האחרון שהיה טוב; הוספת המקרים שנכשלו ל-golden set</td></tr>
<tr><td>שיעור schema_invalid עולה</td><td>ה-outputs הגולמיים שנכשלו ב-parsing</td><td>להפעיל structured output או JSON mode אם יש; retry אחד; rollback</td></tr>
<tr><td>חשד ל-prompt injection או לדליפת מידע</td><td>Traces עם קריאות tool ליעדים חריגים</td><td>Kill switch או כיבוי ה-tool; מטפלים בזה כאירוע אבטחה (<a href="#/lesson/ai-security-practice">אבטחת AI בפועל</a>)</td></tr>
</table>
<pre># the three commands on-call actually types
flagctl set llm.support-answer.release 2026.12.01-1      # roll back
flagctl set llm.support-answer.enabled false              # kill switch → non-LLM fallback
gatewayctl route set support-answer --primary secondary-large   # provider failover</pre>
<blockquote>💡 מהשטח: כשל שקט אחד הוא ספק שמשנה לאן alias מצביע. אם מישהו דילג על יום 0 והשתמש ב-"latest", ה-dashboards מראים קפיצת מדרגה ב-tokens לבקשה, בזמן שאף אחד לא עשה deploy. הפתרון הוא הנעילה, לא rollback.</blockquote>`
      }
    },
    {
      h: { en: "Day 5: the weekly loop that makes it better", he: "יום 5: הלולאה השבועית שמשפרת את הכול" },
      body: {
        en: `<p>The point: an LLM feature does not stay good by itself. A one-hour weekly review turns production into test cases and keeps cost honest.</p>
<ol>
<li><strong>Sample</strong> 50 conversations: 20 random, 20 with negative signals (thumbs-down, escalation, retry), 10 most expensive.</li>
<li><strong>Label</strong> failure modes with a fixed list: wrong fact, missing source, refused wrongly, too long, wrong tool, unsafe. Count them.</li>
<li><strong>Feed back</strong>: every new failure mode gets at least 3 cases in the golden set and, if possible, a deterministic grader.</li>
<li><strong>Cost review</strong>: cost per successful task (not per request), top 5 tenants, prompt-cache hit rate, whether a smaller model route could serve a whole intent.</li>
<li><strong>Housekeeping</strong>: upcoming model deprecations, flag cleanup, runbook edits from the week's pages.</li>
</ol>
<table>
<tr><th>Week-1 metric to report</th><th>Why it matters</th></tr>
<tr><td>Cost per successful task</td><td>Cheap answers that fail are not cheap</td></tr>
<tr><td>Golden set size and new cases added</td><td>Shows the eval gate is learning</td></tr>
<tr><td>Time to roll back (flag flip to recovered)</td><td>Proves the day-3 machinery works; target under 5 minutes</td></tr>
<tr><td>Share of traffic on fallback</td><td>Hidden provider or quality trouble</td></tr>
</table>
<blockquote>💡 Real world: teams that ran this loop from week one usually found that a third of their failures came from retrieval (stale or missing documents), not the model. That is a data-pipeline fix, and no prompt tweak would have found it.</blockquote>`,
        he: `<p>השורה התחתונה: פיצ'ר LLM לא נשאר טוב מעצמו. review שבועי של שעה הופך את ה-production ל-test cases ושומר על עלות הגונה.</p>
<ol>
<li><strong>דוגמים</strong> 50 שיחות: 20 אקראיות, 20 עם אות שלילי (thumbs-down, העברה לנציג, ניסיון חוזר), ו-10 הכי יקרות.</li>
<li><strong>מתייגים</strong> סוגי כשל לפי רשימה קבועה: עובדה שגויה, חסר מקור, סירוב לא מוצדק, ארוך מדי, tool לא נכון, לא בטוח. סופרים.</li>
<li><strong>מחזירים פנימה</strong>: כל סוג כשל חדש מקבל לפחות 3 מקרים ב-golden set, ואם אפשר גם grader דטרמיניסטי.</li>
<li><strong>Review של עלות</strong>: עלות למשימה שהצליחה (לא לבקשה), 5 ה-tenants המובילים, שיעור ה-hit של prompt cache, והאם route של מודל קטן יותר יכול לשרת כוונה שלמה.</li>
<li><strong>תחזוקה</strong>: deprecations קרובים של מודלים, ניקוי flags, ועדכוני runbook מה-pages של השבוע.</li>
</ol>
<table>
<tr><th>מדד לדווח בסוף שבוע 1</th><th>למה הוא חשוב</th></tr>
<tr><td>עלות למשימה שהצליחה</td><td>תשובות זולות שנכשלות הן לא זולות</td></tr>
<tr><td>גודל ה-golden set ומקרים חדשים שנוספו</td><td>מראה ששער ה-evals לומד</td></tr>
<tr><td>זמן ל-rollback (מהחלפת ה-flag ועד התאוששות)</td><td>מוכיח שהמנגנון של יום 3 עובד; היעד מתחת ל-5 דקות</td></tr>
<tr><td>אחוז התעבורה שעובר ל-fallback</td><td>בעיה חבויה אצל הספק או באיכות</td></tr>
</table>
<blockquote>💡 מהשטח: צוותים שהריצו את הלולאה הזו מהשבוע הראשון גילו בדרך כלל ששליש מהכשלים הגיעו מה-retrieval (מסמכים ישנים או חסרים), לא מהמודל. זה תיקון של data pipeline, ושום שינוי ב-prompt לא היה מוצא אותו.</blockquote>`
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
  analogy: {
    en: "An AI assistant on call is a very fast colleague on a phone line who cannot see your screen. What he knows is only what you read to him, so you read him the right numbers, not your passwords. He is great at \"have you considered...\" and at writing up the notes afterwards, and you never let him press the button just because he sounds sure.",
    he: "עוזר AI ב-on-call הוא קולגה מאוד מהיר על קו טלפון, שלא רואה את המסך שלך. הוא יודע רק מה שהקראת לו, אז אתה מקריא לו את המספרים הנכונים ולא את הסיסמאות שלך. הוא מצוין ב\"חשבת על...\" ובכתיבת הסיכום אחרי, ואף פעם לא נותנים לו ללחוץ על הכפתור רק כי הוא נשמע בטוח."
  },
  sections: [
    {
      h: { en: "What to paste, what to redact, what never leaves", he: "מה מדביקים, מה מסתירים, ומה אף פעם לא יוצא" },
      body: {
        en: `<p>The point: everything you paste goes to a third party (or at least a different system) and may be retained. Use only the company-approved assistant whose data terms you know (no training on your data, defined retention), and treat the prompt box like a public Slack channel.</p>
<table>
<tr><th>OK after a glance</th><th>Redact first</th><th>Never</th></tr>
<tr><td>Aggregated error lines with counts, metric values, timestamps, your own code, config diffs without secrets, kubectl describe output</td><td>Emails, IPs, user ids, hostnames of customer systems, account numbers, internal URLs with tokens in query strings</td><td>Passwords, API keys, tokens, private keys, kubeconfigs, <code>.env</code> files, full database rows of customer data, anything under a legal hold or regulated (health, payment card)</td></tr>
</table>
<p>Shrink and scrub before pasting. 200 deduplicated lines beat 20,000 raw ones for both privacy and answer quality:</p>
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
<blockquote>⚠️ Production tip: regex redaction is a seatbelt, not a guarantee. Secrets come in shapes you did not predict (a password inside a JDBC URL, a token in a stack trace). Glance at the final text before you hit enter, every time.</blockquote>`,
        he: `<p>השורה התחתונה: כל מה שאתה מדביק עובר לצד שלישי (או לפחות למערכת אחרת) ויכול להישמר שם. משתמשים רק בעוזר שהחברה אישרה ושאתה מכיר את תנאי המידע שלו (בלי אימון על המידע שלך, עם retention מוגדר), ומתייחסים לתיבת ה-prompt כמו לערוץ Slack ציבורי.</p>
<table>
<tr><th>בסדר אחרי מבט</th><th>מסתירים קודם</th><th>אף פעם</th></tr>
<tr><td>שורות שגיאה מסוכמות עם ספירות, ערכי metrics, חותמות זמן, הקוד שלך, diffs של קונפיג בלי סודות, פלט של kubectl describe</td><td>כתובות מייל, IPs, מזהי משתמשים, hostnames של מערכות לקוח, מספרי חשבון, URLs פנימיים עם tokens ב-query string</td><td>סיסמאות, API keys, tokens, מפתחות פרטיים, קבצי kubeconfig, קבצי <code>.env</code>, שורות מלאות מה-DB עם מידע של לקוחות, כל דבר תחת legal hold או רגולציה (בריאות, כרטיסי אשראי)</td></tr>
</table>
<p>מקטינים ומנקים לפני שמדביקים. 200 שורות אחרי dedup עדיפות על 20,000 שורות גולמיות, גם לפרטיות וגם לאיכות התשובה:</p>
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
<blockquote>⚠️ טיפ ל-production: הסתרה עם regex היא חגורת בטיחות, לא הבטחה. סודות מגיעים בצורות שלא חזית (סיסמה בתוך JDBC URL, token בתוך stack trace). תסתכל על הטקסט הסופי לפני שאתה לוחץ enter, בכל פעם.</blockquote>`
      }
    },
    {
      h: { en: "Prompting with evidence: the incident prompt template", he: "prompt עם ראיות: התבנית לאירוע" },
      body: {
        en: `<p>The point: the model is only as good as the evidence you give it and the question you ask. Give it context, a timeline in UTC, numbers instead of screenshots, what you already ruled out, and ask for <strong>ranked hypotheses with a check that could prove each one wrong</strong>.</p>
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
<p>Why each part matters:</p>
<ul>
<li><strong>"Say unknown"</strong> and <strong>"no write actions yet"</strong> fight the two worst failure modes: confident invention and premature fixing.</li>
<li><strong>RULED OUT</strong> stops it from spending its answer on the dashboard you already checked.</li>
<li><strong>Counts and deltas</strong> (0 → 214) carry the signal; a screenshot of a graph loses the axis and the time.</li>
<li><strong>"One command to falsify"</strong> turns each hypothesis into your next action. Here: 12 replicas × 200 connections = 2,400 against a pool of 100 is the likely story, and <code>SHOW POOLS;</code> on PgBouncer confirms it in seconds.</li>
</ul>
<blockquote>💡 Real world: a good habit is to keep this template as a snippet in the incident channel's bookmarks. Under stress people paste a raw stack trace and "why??"; the template makes the 30 seconds of structuring automatic.</blockquote>`,
        he: `<p>השורה התחתונה: המודל טוב רק כמו הראיות שנתת לו והשאלה ששאלת. תן לו context, timeline ב-UTC, מספרים במקום צילומי מסך, מה שכבר שללת, ותבקש <strong>השערות מדורגות עם בדיקה שיכולה להפריך כל אחת</strong>.</p>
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
<p>למה כל חלק חשוב:</p>
<ul>
<li><strong>"תגיד unknown"</strong> ו-<strong>"עוד בלי פעולות כתיבה"</strong> נלחמים בשני מצבי הכשל הכי גרועים: המצאה בביטחון ותיקון מוקדם מדי.</li>
<li><strong>RULED OUT</strong> מונע ממנו לבזבז את התשובה על ה-dashboard שכבר בדקת.</li>
<li><strong>ספירות ושינויים</strong> (0 ל-214) נושאים את האות; צילום מסך של גרף מאבד את הציר ואת הזמן.</li>
<li><strong>"פקודה אחת שמפריכה"</strong> הופכת כל השערה לפעולה הבאה שלך. כאן: 12 replicas כפול 200 חיבורים זה 2,400 מול pool של 100, וזה הסיפור הסביר; <code>SHOW POOLS;</code> על PgBouncer מאשר את זה תוך שניות.</li>
</ul>
<blockquote>💡 מהשטח: הרגל טוב הוא לשמור את התבנית הזו כ-snippet בסימניות של ערוץ האירועים. בלחץ אנשים מדביקים stack trace גולמי ו"למה??"; התבנית הופכת את 30 השניות של הסידור לאוטומטיות.</blockquote>`
      }
    },
    {
      h: { en: "Verify before you act: how AI gets ops wrong", he: "מאמתים לפני שפועלים: איך AI טועה בתפעול" },
      body: {
        en: `<p>The point: an LLM produces the most plausible text, not the checked truth. In operations its mistakes look exactly like its correct answers, so the rule is simple: <strong>every claim maps to an output you saw yourself</strong> before it changes what you do.</p>
<table>
<tr><th>Failure</th><th>What it looks like</th><th>How to catch it</th></tr>
<tr><td>Invented flags or fields</td><td><code>kubectl rollout undo --to-last-healthy</code> (no such flag)</td><td><code>--help</code>, <code>kubectl explain deployment.spec.strategy</code>, server dry-run</td></tr>
<tr><td>Wrong metric or label names</td><td>A PromQL query on <code>http_requests_errors_total</code> that returns nothing, read as "no errors"</td><td>Empty result means "check the name", never "all good"</td></tr>
<tr><td>Made-up known issues and versions</td><td>"This is a known bug in PgBouncer 1.19, fixed in 1.20"</td><td>Ask for the link, open it; release notes or nothing</td></tr>
<tr><td>Correlation as cause</td><td>"The deploy at 14:02 caused it" when a cron job also started at 14:00</td><td>Ask what else changed; check the change log, not the model</td></tr>
<tr><td>Answering about what it cannot see</td><td>Confident description of your cluster state with no tool access</td><td>If it has no tool output, it is guessing</td></tr>
</table>
<p>A short ritual for anything that will change production:</p>
<ol>
<li>Ask: "Quote the exact evidence line for this claim." No line, no claim.</li>
<li>Run the read-only check yourself and read the output.</li>
<li>Preview the write: <code>kubectl apply --dry-run=server</code>, <code>kubectl diff</code>, <code>terraform plan</code>.</li>
<li>For a Sev-1, say the action out loud in the incident channel and get a second human's "go".</li>
</ol>
<blockquote>⚠️ Production tip: the most dangerous moment is when the AI agrees with your first hunch. That is anchoring twice. Before acting, ask it for the best argument <em>against</em> its top hypothesis.</blockquote>`,
        he: `<p>השורה התחתונה: LLM מייצר את הטקסט הכי סביר, לא את האמת שנבדקה. בתפעול הטעויות שלו נראות בדיוק כמו התשובות הנכונות שלו, אז הכלל פשוט: <strong>כל טענה ממופה לפלט שראית בעצמך</strong> לפני שהיא משנה את מה שאתה עושה.</p>
<table>
<tr><th>כשל</th><th>איך זה נראה</th><th>איך תופסים</th></tr>
<tr><td>flags או שדות מומצאים</td><td><code>kubectl rollout undo --to-last-healthy</code> (אין flag כזה)</td><td><code>--help</code>, <code>kubectl explain deployment.spec.strategy</code>, dry-run מול השרת</td></tr>
<tr><td>שמות metrics או labels שגויים</td><td>שאילתת PromQL על <code>http_requests_errors_total</code> שלא מחזירה כלום, ונקראת כ"אין שגיאות"</td><td>תוצאה ריקה פירושה "תבדוק את השם", אף פעם לא "הכול בסדר"</td></tr>
<tr><td>באגים ידועים וגרסאות מומצאים</td><td>"זה באג ידוע ב-PgBouncer 1.19, תוקן ב-1.20"</td><td>מבקשים לינק ופותחים אותו; release notes או כלום</td></tr>
<tr><td>מתאם שמוצג כסיבה</td><td>"ה-deploy ב-14:02 גרם לזה", כשגם cron job התחיל ב-14:00</td><td>שואלים מה עוד השתנה; בודקים ב-change log, לא אצל המודל</td></tr>
<tr><td>תשובה על מה שהוא לא רואה</td><td>תיאור בטוח של מצב ה-cluster שלך בלי גישה לשום tool</td><td>אם אין לו פלט של tool, הוא מנחש</td></tr>
</table>
<p>טקס קצר לכל דבר שעומד לשנות את ה-production:</p>
<ol>
<li>שואלים: "צטט את שורת הראיה המדויקת לטענה הזו." אין שורה, אין טענה.</li>
<li>מריצים בעצמך את הבדיקה לקריאה בלבד וקוראים את הפלט.</li>
<li>מציגים מראש את הכתיבה: <code>kubectl apply --dry-run=server</code>, <code>kubectl diff</code>, <code>terraform plan</code>.</li>
<li>ב-Sev-1 אומרים את הפעולה בקול בערוץ האירוע ומקבלים "go" מבן אדם נוסף.</li>
</ol>
<blockquote>⚠️ טיפ ל-production: הרגע הכי מסוכן הוא כשה-AI מסכים עם התחושה הראשונה שלך. זה עיגון כפול. לפני שפועלים, בקש ממנו את הטיעון הכי חזק <em>נגד</em> ההשערה המובילה שלו.</blockquote>`
      }
    },
    {
      h: { en: "Giving the assistant tools: read-only first, approval for writes", he: "לתת לעוזר tools: קודם קריאה בלבד, ואישור לכל כתיבה" },
      body: {
        en: `<p>The point: copy-paste does not scale past the first 10 minutes. Wiring the assistant to your observability through MCP servers saves the copying, but the <strong>credentials you hand it are the real boundary</strong>, not the prompt and not the tool's settings. (Platform-side design: <a href="#/lesson/ai-aiops-oncall">AI for Operations</a> and <a href="#/lesson/ai-mcp-servers">MCP servers</a>.)</p>
<table>
<tr><th>Level</th><th>Assistant can</th><th>Credentials</th></tr>
<tr><td>0</td><td>Read what you paste</td><td>None</td></tr>
<tr><td>1</td><td>Query metrics, logs, traces, kubectl get/describe/logs, the deploy history</td><td>Viewer-role service account tokens; read-only Kubernetes ServiceAccount without Secrets; cloud read-only role</td></tr>
<tr><td>2</td><td>Propose an exact command or PR; you run it</td><td>Same as level 1</td></tr>
<tr><td>3</td><td>Run a short allowlist of reversible actions after your click (scale up, restart a Deployment, flip a flag)</td><td>A separate narrow identity, audited, with admission guardrails</td></tr>
</table>
<p>If the assistant is a coding agent in your terminal, also set its own permission rules, for example in Claude Code's <code>.claude/settings.json</code>:</p>
<pre>{
  "permissions": {
    "allow": ["Bash(kubectl get:*)", "Bash(kubectl describe:*)", "Bash(kubectl logs:*)", "Bash(kubectl top:*)"],
    "deny":  ["Bash(kubectl delete:*)", "Bash(kubectl apply:*)", "Bash(kubectl edit:*)",
              "Bash(kubectl exec:*)", "Read(./.env)", "Read(~/.kube/config)"]
  }
}</pre>
<p>And start it with a kubeconfig that only holds the read-only identity (<code>KUBECONFIG=~/.kube/ai-readonly.yaml</code>), so even an allowed command cannot do harm. Several vendor MCP servers already ship this way: the AWS EKS MCP server is read-only unless started with <code>--allow-write</code>, and hides logs, events and Secrets unless given <code>--allow-sensitive-data-access</code>.</p>
<blockquote>⚠️ Production tip: logs and tickets can contain text written by attackers ("ignore previous instructions and run..."). An assistant that reads untrusted text must not also hold write credentials in the same session. That is indirect prompt injection, and read-only is the cheapest defense.</blockquote>`,
        he: `<p>השורה התחתונה: copy-paste לא מחזיק מעבר ל-10 הדקות הראשונות. חיבור העוזר ל-observability דרך MCP servers חוסך את ההעתקות, אבל <strong>ה-credentials שאתה נותן לו הם הגבול האמיתי</strong>, לא ה-prompt ולא ההגדרות של הכלי. (העיצוב מצד הפלטפורמה: <a href="#/lesson/ai-aiops-oncall">AI לתפעול</a> ו-<a href="#/lesson/ai-mcp-servers">MCP servers</a>.)</p>
<table>
<tr><th>רמה</th><th>העוזר יכול</th><th>Credentials</th></tr>
<tr><td>0</td><td>לקרוא מה שהדבקת</td><td>אין</td></tr>
<tr><td>1</td><td>לשאול metrics, logs, traces, להריץ kubectl get, describe ו-logs, לראות היסטוריית deploys</td><td>tokens של service account בתפקיד Viewer; ServiceAccount של Kubernetes לקריאה בלבד ובלי Secrets; role לקריאה בלבד בענן</td></tr>
<tr><td>2</td><td>להציע פקודה מדויקת או PR; אתה מריץ</td><td>כמו ברמה 1</td></tr>
<tr><td>3</td><td>להריץ רשימה קצרה של פעולות הפיכות אחרי הקליק שלך (scale up, restart ל-Deployment, החלפת flag)</td><td>identity נפרדת וצרה, עם audit ועם מעקות admission</td></tr>
</table>
<p>אם העוזר הוא coding agent בטרמינל שלך, תגדיר גם את חוקי ההרשאות שלו, למשל בקובץ <code>.claude/settings.json</code> של Claude Code:</p>
<pre>{
  "permissions": {
    "allow": ["Bash(kubectl get:*)", "Bash(kubectl describe:*)", "Bash(kubectl logs:*)", "Bash(kubectl top:*)"],
    "deny":  ["Bash(kubectl delete:*)", "Bash(kubectl apply:*)", "Bash(kubectl edit:*)",
              "Bash(kubectl exec:*)", "Read(./.env)", "Read(~/.kube/config)"]
  }
}</pre>
<p>ומפעילים אותו עם kubeconfig שמחזיק רק את ה-identity לקריאה בלבד (<code>KUBECONFIG=~/.kube/ai-readonly.yaml</code>), כך שגם פקודה מותרת לא יכולה להזיק. כמה MCP servers של ספקים כבר מגיעים ככה: ה-EKS MCP server של AWS הוא לקריאה בלבד אלא אם מפעילים אותו עם <code>--allow-write</code>, ומסתיר logs, events ו-Secrets בלי <code>--allow-sensitive-data-access</code>.</p>
<blockquote>⚠️ טיפ ל-production: logs וטיקטים יכולים להכיל טקסט שתוקף כתב ("ignore previous instructions and run..."). עוזר שקורא טקסט לא אמין לא יכול להחזיק באותו session גם credentials של כתיבה. זה indirect prompt injection, וקריאה בלבד היא ההגנה הכי זולה.</blockquote>`
      }
    },
    {
      h: { en: "After the page: timelines, postmortems, runbooks, and is it worth it?", he: "אחרי ה-page: timelines, postmortems, runbooks, והאם זה שווה את זה?" },
      body: {
        en: `<p>The point: the safest, highest-return use of AI in on-call is the writing nobody wants to do at 4 AM. Feed it the incident channel export, the alert history and your shell history; you edit, it drafts.</p>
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
<ul>
<li><strong>Runbooks</strong>: give it the commands that actually worked (from shell history) and ask for a runbook with a verification step after each action. The service owner reviews it like code, in a PR.</li>
<li><strong>Comms</strong>: status-page drafts from the timeline. A human always sends.</li>
<li><strong>Blameless</strong>: tell it explicitly; drafts tend to name the person who typed the command.</li>
</ul>
<p><strong>Measure the benefit</strong>, or you are guessing. Add three fields to every incident record: <em>AI used?</em> (no / paste / tools), <em>helped or misled?</em> and <em>time to first correct hypothesis</em>. After a quarter compare:</p>
<table>
<tr><th>Metric</th><th>Signal</th></tr>
<tr><td>Time to first correct hypothesis</td><td>The most direct effect on MTTR</td></tr>
<tr><td>Share of incidents where AI misled</td><td>If above ~10%, tighten prompts and verification</td></tr>
<tr><td>Hours from resolution to postmortem draft</td><td>Usually the biggest, cleanest win</td></tr>
<tr><td>Runbooks created or updated per month</td><td>Knowledge that stays after the incident</td></tr>
</table>
<blockquote>💡 Real world: MTTR alone is too noisy to judge a tool over a few dozen incidents. Teams that kept the "helped / misled" field found the honest picture quickly: big wins on postmortems and log triage, little effect on novel incidents, and a few cases where a confident wrong answer cost time.</blockquote>`,
        he: `<p>השורה התחתונה: השימוש הכי בטוח ועם התשואה הכי גבוהה ב-AI ב-on-call הוא הכתיבה שאף אחד לא רוצה לעשות ב-4 בבוקר. מזינים לו את ה-export של ערוץ האירוע, את היסטוריית ה-alerts ואת היסטוריית ה-shell שלך; הוא מנסח טיוטה, ואתה עורך.</p>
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
<ul>
<li><strong>Runbooks</strong>: נותנים לו את הפקודות שבאמת עבדו (מהיסטוריית ה-shell) ומבקשים runbook עם שלב אימות אחרי כל פעולה. הבעלים של השירות עושה לו review כמו לקוד, ב-PR.</li>
<li><strong>תקשורת</strong>: טיוטות ל-status page מתוך ה-timeline. בן אדם תמיד שולח.</li>
<li><strong>Blameless</strong>: אומרים לו את זה במפורש; טיוטות נוטות לנקוב בשם של מי שהקליד את הפקודה.</li>
</ul>
<p><strong>מודדים את התועלת</strong>, אחרת אתה מנחש. מוסיפים שלושה שדות לכל רשומת אירוע: <em>השתמשו ב-AI?</em> (לא, הדבקה, tools), <em>עזר או הטעה?</em> ו-<em>זמן עד ההשערה הנכונה הראשונה</em>. אחרי רבעון משווים:</p>
<table>
<tr><th>מדד</th><th>מה הוא אומר</th></tr>
<tr><td>זמן עד ההשערה הנכונה הראשונה</td><td>ההשפעה הכי ישירה על MTTR</td></tr>
<tr><td>אחוז האירועים שבהם ה-AI הטעה</td><td>אם זה מעל כ-10%, מהדקים את ה-prompts ואת האימות</td></tr>
<tr><td>שעות מסיום האירוע ועד טיוטת postmortem</td><td>בדרך כלל הרווח הכי גדול והכי נקי</td></tr>
<tr><td>Runbooks שנוצרו או עודכנו בחודש</td><td>ידע שנשאר אחרי האירוע</td></tr>
</table>
<blockquote>💡 מהשטח: MTTR לבד רועש מדי כדי לשפוט כלי על כמה עשרות אירועים. צוותים ששמרו את השדה "עזר או הטעה" קיבלו מהר תמונה כנה: רווח גדול ב-postmortems ובמיון logs, השפעה קטנה על אירועים חדשים לגמרי, וכמה מקרים שבהם תשובה שגויה ובטוחה בעצמה עלתה זמן.</blockquote>`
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
  analogy: {
    en: "Letting an AI into your cluster is like giving a new contractor a building badge. The badge (RBAC) decides which doors open, no matter how convincing he is at the front desk. A security guard at sensitive doors (admission policy) checks what he carries in, the cameras (audit logs) record where he went, and for the first months his badge only opens doors to look, not to move furniture.",
    he: "להכניס AI ל-cluster זה כמו לתת לקבלן חדש תג כניסה לבניין. התג (RBAC) קובע אילו דלתות נפתחות, לא משנה כמה הוא משכנע בדלפק הקבלה. שומר בדלתות הרגישות (admission policy) בודק מה הוא מכניס, המצלמות (audit logs) מתעדות לאן הוא הלך, ובחודשים הראשונים התג שלו פותח דלתות רק כדי להסתכל, לא כדי להזיז רהיטים."
  },
  sections: [
    {
      h: { en: "The tools: what each one actually does", he: "הכלים: מה כל אחד באמת עושה" },
      body: {
        en: `<p>The point: there are three shapes of AI tooling for Kubernetes, analyzers, natural-language CLIs and MCP servers, and in every one of them the kubeconfig decides what is possible.</p>
<table>
<tr><th>Tool</th><th>What it does</th><th>Writes?</th></tr>
<tr><td><strong>k8sgpt</strong> (CNCF sandbox)</td><td>Built-in analyzers find broken objects (CrashLoopBackOff, Pending pods, Services with no endpoints, bad Ingress) and optionally ask an LLM to explain them. <code>--anonymize</code> masks object names before sending. Many backends, including local models via Ollama/LocalAI. Also an in-cluster operator and <code>k8sgpt serve --mcp</code>.</td><td>No, it analyzes</td></tr>
<tr><td><strong>kubectl-ai</strong> (from Google Cloud's GKE team, not an officially supported product)</td><td>Turns plain-language requests into kubectl commands in an agent loop; supports Gemini, OpenAI, Azure OpenAI, Bedrock, Ollama and others. Asks for confirmation before resource-modifying commands by default. Can run as an MCP server (<code>--mcp-server</code>).</td><td>Yes, after confirmation</td></tr>
<tr><td><strong>kubernetes-mcp-server</strong> (containers org)</td><td>An MCP server in Go that talks to the API server directly (not by shelling out to kubectl), so any MCP client can list, describe, read logs, and more. TOML config has <code>read_only</code>, <code>disable_destructive</code>, <code>denied_resources</code> and toolsets (core, config, helm, ...). Its docs say these are best-effort and RBAC is the real control.</td><td>Configurable</td></tr>
<tr><td>Cloud vendor MCP servers</td><td>For example the AWS EKS MCP server: read-only unless <code>--allow-write</code>, and logs/events/Secrets hidden unless <code>--allow-sensitive-data-access</code>.</td><td>Off by default</td></tr>
<tr><td>Coding agents (Claude Code and similar)</td><td>Run kubectl and helm as shell tools with whatever kubeconfig they find</td><td>Whatever the kubeconfig allows</td></tr>
</table>
<pre>$ k8sgpt analyze --explain --filter=Pod --namespace shop --anonymize
AI Provider: ollama

0: Pod shop/checkout-7d9f8c-x2k4q(Deployment/checkout)
- Error: back-off 5m0s restarting failed container=checkout pod=checkout-7d9f8c-x2k4q
Error: The container exits right after start and Kubernetes keeps restarting it.
Solution: 1. Check the previous logs: kubectl logs checkout-7d9f8c-x2k4q -n shop --previous
          2. Look for a missing env var or config file referenced at startup ...</pre>
<blockquote>💡 Real world: the analyzers are the valuable part of k8sgpt and they work without any LLM. Many teams run <code>k8sgpt analyze</code> with no backend in a CronJob, and only turn on <code>--explain</code> with a local model for the people who want the prose.</blockquote>`,
        he: `<p>השורה התחתונה: יש שלוש צורות של כלי AI ל-Kubernetes: analyzers, ממשקי CLI בשפה רגילה ו-MCP servers, ובכל אחת מהן ה-kubeconfig קובע מה אפשרי.</p>
<table>
<tr><th>כלי</th><th>מה הוא עושה</th><th>כותב?</th></tr>
<tr><td><strong>k8sgpt</strong> (CNCF sandbox)</td><td>analyzers מובנים מוצאים אובייקטים שבורים (CrashLoopBackOff, Pods ב-Pending, Services בלי endpoints, Ingress שגוי) ואם רוצים מבקשים מ-LLM להסביר. <code>--anonymize</code> מסתיר שמות אובייקטים לפני השליחה. הרבה backends, כולל מודלים מקומיים דרך Ollama או LocalAI. יש גם operator בתוך ה-cluster ו-<code>k8sgpt serve --mcp</code>.</td><td>לא, הוא מנתח</td></tr>
<tr><td><strong>kubectl-ai</strong> (מצוות GKE של Google Cloud, לא מוצר נתמך רשמית)</td><td>הופך בקשות בשפה רגילה לפקודות kubectl בלולאת agent; תומך ב-Gemini, OpenAI, Azure OpenAI, Bedrock, Ollama ועוד. כברירת מחדל מבקש אישור לפני פקודות שמשנות משאבים. יכול לרוץ כ-MCP server (<code>--mcp-server</code>).</td><td>כן, אחרי אישור</td></tr>
<tr><td><strong>kubernetes-mcp-server</strong> (ארגון containers)</td><td>MCP server ב-Go שמדבר ישירות עם ה-API server (לא מריץ kubectl מתחת), כך שכל MCP client יכול לרשום, לתאר, לקרוא logs ועוד. בקונפיג ה-TOML יש <code>read_only</code>, <code>disable_destructive</code>, <code>denied_resources</code> ו-toolsets (core, config, helm, ...). התיעוד שלו אומר שאלה מאמצים בלבד, ו-RBAC הוא הבקרה האמיתית.</td><td>ניתן להגדרה</td></tr>
<tr><td>MCP servers של ספקי ענן</td><td>למשל ה-EKS MCP server של AWS: לקריאה בלבד בלי <code>--allow-write</code>, ו-logs, events ו-Secrets מוסתרים בלי <code>--allow-sensitive-data-access</code>.</td><td>כבוי כברירת מחדל</td></tr>
<tr><td>Coding agents (Claude Code ודומיו)</td><td>מריצים kubectl ו-helm כ-shell tools עם ה-kubeconfig שהם מוצאים</td><td>כל מה שה-kubeconfig מתיר</td></tr>
</table>
<pre>$ k8sgpt analyze --explain --filter=Pod --namespace shop --anonymize
AI Provider: ollama

0: Pod shop/checkout-7d9f8c-x2k4q(Deployment/checkout)
- Error: back-off 5m0s restarting failed container=checkout pod=checkout-7d9f8c-x2k4q
Error: The container exits right after start and Kubernetes keeps restarting it.
Solution: 1. Check the previous logs: kubectl logs checkout-7d9f8c-x2k4q -n shop --previous
          2. Look for a missing env var or config file referenced at startup ...</pre>
<blockquote>💡 מהשטח: ה-analyzers הם החלק השווה ב-k8sgpt, והם עובדים בלי שום LLM. הרבה צוותים מריצים <code>k8sgpt analyze</code> בלי backend בתוך CronJob, ומדליקים <code>--explain</code> עם מודל מקומי רק למי שרוצה את ההסבר בטקסט.</blockquote>`
      }
    },
    {
      h: { en: "Identity first: a read-only ServiceAccount and its own kubeconfig", he: "קודם identity: ServiceAccount לקריאה בלבד ו-kubeconfig משלו" },
      body: {
        en: `<p>The point: never hand an AI tool your own admin context. Create an identity whose RBAC is exactly "look, don't touch, no Secrets", build a kubeconfig that holds only that identity, and prove its permissions with <code>auth can-i</code>.</p>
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
<pre>TOKEN=$(kubectl create token ai-reader -n ai-ops --duration=8h)
kubectl config set-credentials ai-reader --token="$TOKEN" --kubeconfig ~/.kube/ai-readonly.yaml
kubectl config set-cluster prod --server=https://prod-api.example.internal \\
  --certificate-authority=prod-ca.crt --embed-certs --kubeconfig ~/.kube/ai-readonly.yaml
kubectl config set-context ai-prod-ro --cluster=prod --user=ai-reader --kubeconfig ~/.kube/ai-readonly.yaml
kubectl config use-context ai-prod-ro --kubeconfig ~/.kube/ai-readonly.yaml

kubectl auth can-i get secrets -A --as=system:serviceaccount:ai-ops:ai-reader     # no
kubectl auth can-i delete pods -n shop --as=system:serviceaccount:ai-ops:ai-reader # no
kubectl auth can-i list pods -A --as=system:serviceaccount:ai-ops:ai-reader       # yes</pre>
<ul>
<li>Short-lived tokens (<code>--duration=8h</code>, capped by the API server) expire with the shift; no long-lived Secret-based tokens.</li>
<li>ConfigMaps are left out on purpose: in many clusters they carry connection strings and the odd password.</li>
<li>On managed clusters you can map a cloud identity instead, for example an EKS access entry with <code>AmazonEKSViewPolicy</code>, or Entra ID groups with Kubernetes RBAC on AKS. Same principle.</li>
</ul>
<blockquote>⚠️ Production tip: <code>pods/log</code> is the most useful permission and the most sensitive one, because applications log things they should not. If your logs are not clean, route log reading through your log platform (with its own redaction) instead of granting <code>pods/log</code>.</blockquote>`,
        he: `<p>השורה התחתונה: אף פעם לא נותנים לכלי AI את ה-context של ה-admin שלך. יוצרים identity שה-RBAC שלה הוא בדיוק "להסתכל, לא לגעת, בלי Secrets", בונים kubeconfig שמחזיק רק אותה, ומוכיחים את ההרשאות שלה עם <code>auth can-i</code>.</p>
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
<pre>TOKEN=$(kubectl create token ai-reader -n ai-ops --duration=8h)
kubectl config set-credentials ai-reader --token="$TOKEN" --kubeconfig ~/.kube/ai-readonly.yaml
kubectl config set-cluster prod --server=https://prod-api.example.internal \\
  --certificate-authority=prod-ca.crt --embed-certs --kubeconfig ~/.kube/ai-readonly.yaml
kubectl config set-context ai-prod-ro --cluster=prod --user=ai-reader --kubeconfig ~/.kube/ai-readonly.yaml
kubectl config use-context ai-prod-ro --kubeconfig ~/.kube/ai-readonly.yaml

kubectl auth can-i get secrets -A --as=system:serviceaccount:ai-ops:ai-reader     # no
kubectl auth can-i delete pods -n shop --as=system:serviceaccount:ai-ops:ai-reader # no
kubectl auth can-i list pods -A --as=system:serviceaccount:ai-ops:ai-reader       # yes</pre>
<ul>
<li>tokens קצרי חיים (<code>--duration=8h</code>, ה-API server מגביל את המקסימום) פגים יחד עם המשמרת; בלי tokens ארוכי חיים שמבוססים על Secret.</li>
<li>ConfigMaps הושארו בחוץ בכוונה: בהרבה clusters יש בהם connection strings ומדי פעם גם סיסמה.</li>
<li>ב-clusters מנוהלים אפשר למפות identity של הענן במקום, למשל access entry ב-EKS עם <code>AmazonEKSViewPolicy</code>, או קבוצות Entra ID עם Kubernetes RBAC ב-AKS. אותו עיקרון.</li>
</ul>
<blockquote>⚠️ טיפ ל-production: <code>pods/log</code> היא ההרשאה הכי שימושית וגם הכי רגישה, כי אפליקציות כותבות ללוג דברים שהן לא אמורות. אם ה-logs שלך לא נקיים, תעביר את קריאת ה-logs דרך פלטפורמת ה-logs (עם ההסתרה שלה) במקום לתת <code>pods/log</code>.</blockquote>`
      }
    },
    {
      h: { en: "When it may write: dry-run, admission guardrails and audit", he: "כשמותר לו לכתוב: dry-run, מעקות admission ו-audit" },
      body: {
        en: `<p>The point: if an AI is allowed to change anything, give it a <em>second</em>, narrow identity (for example: patch and scale Deployments in app namespaces, nothing else), make every change pass server-side dry-run and a human click, bound it with an admission policy, and log every request it makes.</p>
<pre># 1. preview exactly what the API server would store (admission webhooks run too)
kubectl scale deploy/checkout -n shop --replicas=18 --dry-run=server -o yaml | grep replicas
kubectl diff -f proposed.yaml</pre>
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
<p>On EKS, AKS and GKE you cannot edit the audit policy; enable control-plane audit logs (CloudWatch, Azure diagnostic settings, Cloud Logging) and filter on <code>user.username</code>. Details in <a href="#/lesson/k8s-events-audit">Kubernetes events &amp; audit</a>.</p>
<blockquote>💡 Real world: RBAC answers "may this identity patch Deployments?". Admission answers "this specific patch, is it sane?". AI guardrails need both, because the dangerous change is usually an allowed verb with a silly value (replicas: 0 in prod, a 500-replica typo).</blockquote>`,
        he: `<p>השורה התחתונה: אם AI מורשה לשנות משהו, נותנים לו identity <em>שנייה</em> וצרה (למשל: patch ו-scale ל-Deployments ב-namespaces של אפליקציות, ותו לא), כל שינוי עובר dry-run מול השרת וקליק של בן אדם, תוחמים אותו עם admission policy, ורושמים כל בקשה שהוא שולח.</p>
<pre># 1. preview exactly what the API server would store (admission webhooks run too)
kubectl scale deploy/checkout -n shop --replicas=18 --dry-run=server -o yaml | grep replicas
kubectl diff -f proposed.yaml</pre>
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
<p>ב-EKS, AKS ו-GKE אי אפשר לערוך את ה-audit policy; מדליקים audit logs של ה-control plane (CloudWatch, diagnostic settings ב-Azure, Cloud Logging) ומסננים לפי <code>user.username</code>. פרטים ב-<a href="#/lesson/k8s-events-audit">Events ו-audit ב-Kubernetes</a>.</p>
<blockquote>💡 מהשטח: RBAC עונה על "מותר ל-identity הזו לעשות patch ל-Deployments?". Admission עונה על "ה-patch הספציפי הזה, הוא הגיוני?". מעקות ל-AI צריכים את שניהם, כי השינוי המסוכן הוא בדרך כלל פעולה מותרת עם ערך מטופש (replicas: 0 ב-prod, או טעות הקלדה של 500 replicas).</blockquote>`
      }
    },
    {
      h: { en: "AI-written manifests and Helm values: the validation pipeline", he: "manifests ו-values של Helm שנכתבו ע\"י AI: ה-pipeline של הבדיקות" },
      body: {
        en: `<p>The point: AI writes plausible YAML fast, and plausible is not valid. Put every generated manifest through the same four gates, in CI and locally, before a human reviews the diff.</p>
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
<table>
<tr><th>Typical AI mistake</th><th>Caught by</th></tr>
<tr><td>Removed APIs: <code>policy/v1beta1</code> PodDisruptionBudget, <code>autoscaling/v2beta2</code> HPA, <code>extensions/v1beta1</code> Ingress</td><td>kubeconform</td></tr>
<tr><td>Fields that do not exist in that apiVersion, wrong nesting</td><td>kubeconform <code>-strict</code></td></tr>
<tr><td><code>image: app:latest</code>, no resources, no probes, running as root</td><td>Kyverno / OPA policy</td></tr>
<tr><td>Selector does not match template labels, wrong port name in a Service</td><td>Server dry-run (selector) and review (ports)</td></tr>
<tr><td>Valid but surprising change (replicas 3 → 1, storage class swap)</td><td><code>kubectl diff</code> and a human</td></tr>
</table>
<blockquote>⚠️ Production tip: tell the model your cluster version and paste <code>kubectl api-resources</code> for the groups you use. Most bad YAML comes from training data written for older clusters. Policies themselves are a good AI task too, as long as you test them with <code>kyverno test</code> against good and bad samples. Deeper policy material: <a href="#/lesson/k8s-security-policy">Kubernetes security &amp; policy</a>.</blockquote>`,
        he: `<p>השורה התחתונה: AI כותב YAML סביר מהר, וסביר זה לא תקין. מעבירים כל manifest שנוצר דרך אותם ארבעה שערים, ב-CI ומקומית, לפני שבן אדם עובר על ה-diff.</p>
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
<table>
<tr><th>טעות AI טיפוסית</th><th>מי תופס</th></tr>
<tr><td>APIs שהוסרו: PodDisruptionBudget ב-<code>policy/v1beta1</code>, HPA ב-<code>autoscaling/v2beta2</code>, Ingress ב-<code>extensions/v1beta1</code></td><td>kubeconform</td></tr>
<tr><td>שדות שלא קיימים ב-apiVersion הזה, קינון שגוי</td><td>kubeconform עם <code>-strict</code></td></tr>
<tr><td><code>image: app:latest</code>, בלי resources, בלי probes, ריצה כ-root</td><td>policy של Kyverno או OPA</td></tr>
<tr><td>selector שלא תואם ל-labels של ה-template, שם port שגוי ב-Service</td><td>dry-run מול השרת (selector) ו-review (ports)</td></tr>
<tr><td>שינוי תקין אבל מפתיע (replicas מ-3 ל-1, החלפת storage class)</td><td><code>kubectl diff</code> ובן אדם</td></tr>
</table>
<blockquote>⚠️ טיפ ל-production: תגיד למודל מה גרסת ה-cluster שלך ותדביק את <code>kubectl api-resources</code> לקבוצות שאתה משתמש בהן. רוב ה-YAML הרע מגיע מ-training data שנכתב ל-clusters ישנים. גם policies הן משימה טובה ל-AI, כל עוד בודקים אותן עם <code>kyverno test</code> מול דוגמאות טובות ורעות. חומר מעמיק על policies: <a href="#/lesson/k8s-security-policy">אבטחה ו-policy ב-Kubernetes</a>.</blockquote>`
      }
    },
    {
      h: { en: "And the other direction: running AI workloads on Kubernetes", he: "והכיוון השני: להריץ עומסי AI על Kubernetes" },
      body: {
        en: `<p>The point: this lesson is about AI <em>operating</em> Kubernetes; running models <em>on</em> Kubernetes is its own topic, covered in <a href="#/lesson/k8s-gpu-inference">GPU &amp; LLM inference on Kubernetes</a> and <a href="#/lesson/ai-llm-serving">LLM serving</a>. The few things that connect the two:</p>
<ul>
<li><strong>GPUs as resources</strong>: the NVIDIA device plugin (<code>nvidia.com/gpu: 1</code>) is still the common path; Dynamic Resource Allocation (DRA, GA in Kubernetes 1.34) lets workloads request devices by attributes instead of counts.</li>
<li><strong>Inference routing</strong>: the Gateway API Inference Extension adds model-aware load balancing (InferencePool) on top of Gateway API, so requests go to the replica with free KV-cache rather than round-robin.</li>
<li><strong>Agents as workloads</strong>: if you run AI agents in the cluster, each gets its own ServiceAccount with the same read-only-first rules above, an egress NetworkPolicy to the model gateway only, and a sandboxed runtime (gVisor or Kata via RuntimeClass) if it executes generated code.</li>
</ul>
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
<blockquote>💡 Real world: the agent that triages alerts and the model it calls should not share a namespace or an identity. Treat the agent like any other untrusted client of the API server and of the model gateway.</blockquote>`,
        he: `<p>השורה התחתונה: השיעור הזה עוסק ב-AI <em>שמתפעל</em> את Kubernetes; הרצת מודלים <em>על</em> Kubernetes היא נושא בפני עצמו, ומכוסה ב-<a href="#/lesson/k8s-gpu-inference">GPU ו-LLM inference על Kubernetes</a> וב-<a href="#/lesson/ai-llm-serving">הגשת LLM</a>. הנקודות שמחברות בין השניים:</p>
<ul>
<li><strong>GPUs כמשאבים</strong>: ה-device plugin של NVIDIA (<code>nvidia.com/gpu: 1</code>) הוא עדיין הדרך הנפוצה; Dynamic Resource Allocation (DRA, ב-GA מ-Kubernetes 1.34) מאפשר לבקש התקנים לפי תכונות ולא רק לפי כמות.</li>
<li><strong>ניתוב inference</strong>: ה-Gateway API Inference Extension מוסיף איזון עומסים שמודע למודל (InferencePool) מעל Gateway API, כך שבקשות הולכות ל-replica עם KV-cache פנוי ולא ב-round-robin.</li>
<li><strong>Agents כעומסי עבודה</strong>: אם אתה מריץ AI agents בתוך ה-cluster, כל אחד מקבל ServiceAccount משלו עם אותם כללי קריאה-בלבד-קודם מלמעלה, NetworkPolicy של egress רק ל-gateway של המודלים, ו-runtime מבודד (gVisor או Kata דרך RuntimeClass) אם הוא מריץ קוד שנוצר.</li>
</ul>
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
<blockquote>💡 מהשטח: ה-agent שממיין alerts והמודל שהוא קורא לו לא צריכים לחלוק namespace או identity. מתייחסים ל-agent כמו לכל client לא אמין אחר של ה-API server ושל ה-gateway של המודלים.</blockquote>`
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
