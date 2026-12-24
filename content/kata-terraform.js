/* Dojo katas: Terraform. Planned and applied by the OpenTofu core against an in-memory cloud. Format: CONTENT_SCHEMA.md, "Katas". */
window.INFRA = window.INFRA || { lessons: [], glossary: [], scenarios: [] };
INFRA.katas = INFRA.katas || [];
INFRA.katas.push(
{
  id: "tf-references", track: "terraform", level: 1, kind: "refactor", minutes: 12,
  title: { en: "Replace copied ids with references, variables and outputs", he: "להחליף מזהים מועתקים ב-references, משתנים ו-outputs" },
  why: { en: "Somebody copied ids from the console into the code. It works for one environment, once. A new environment gets the network of the old one.", he: "מישהו העתיק מזהים מה-console לתוך הקוד. זה עובד לסביבה אחת, פעם אחת. סביבה חדשה מקבלת את הרשת של הישנה." },
  learn: {
    en: `<p>A resource has a type, a name and arguments. Another resource reads its attributes with <code>type.name.attribute</code>:</p>
<pre>resource "aws_sqs_queue" "jobs" {
  name = "\${var.team}-jobs"               # \${ } puts a value inside a string
}

resource "aws_ssm_parameter" "queue" {
  name  = "/jobs/queue"
  type  = "String"
  value = aws_sqs_queue.jobs.arn          # a reference, no quotes
}</pre>
<p>A reference also sets the order: Terraform creates the queue first, because the parameter needs it. You don't write the order yourself.</p>
<p>A <code>variable</code> is an input and an <code>output</code> is a result. Without a <code>default</code> the variable is required:</p>
<pre>variable "team" {
  type = string
}

variable "retention" {
  type    = number
  default = 7
}

output "queue_arn" {
  value = aws_sqs_queue.jobs.arn
}</pre>`,
    he: `<p>ל-resource יש סוג, שם וארגומנטים. משאב אחר קורא את המאפיינים שלו עם <code>type.name.attribute</code>:</p>
<pre>resource "aws_sqs_queue" "jobs" {
  name = "\${var.team}-jobs"               # \${ } puts a value inside a string
}

resource "aws_ssm_parameter" "queue" {
  name  = "/jobs/queue"
  type  = "String"
  value = aws_sqs_queue.jobs.arn          # a reference, no quotes
}</pre>
<p>ה-reference גם קובע את הסדר: Terraform יוצר קודם את התור, כי הפרמטר צריך אותו. לא כותבים את הסדר לבד.</p>
<p>בלוק <code>variable</code> הוא קלט, ובלוק <code>output</code> הוא תוצאה. בלי <code>default</code> המשתנה הוא חובה:</p>
<pre>variable "team" {
  type = string
}

variable "retention" {
  type    = number
  default = 7
}

output "queue_arn" {
  value = aws_sqs_queue.jobs.arn
}</pre>`
  },
  task: {
    en: `<p>Change <code>main.tf</code> so that it can create any environment. Keep the resource names:</p><ul><li>a variable <code>env</code> (string, required) and a variable <code>instance_type</code> (string, default <code>t3.micro</code>);</li><li>no copied ids: the subnet and the security group are in <b>this</b> VPC, and the instance is in this subnet with this security group;</li><li>the word <code>dev</code> in the names comes from <code>env</code>. For <code>env = "prod"</code> the <code>Name</code> tags are <code>prod-vpc</code>, <code>prod-app</code> and <code>prod-web</code>, and the security group is called <code>prod-web</code>;</li><li>outputs: <code>vpc_id</code>, and <code>web_ip</code> with the private IP of the instance.</li></ul>`,
    he: `<p>שנה את <code>main.tf</code> כך שיוכל ליצור כל סביבה. השאר את שמות ה-resource-ים:</p><ul><li>משתנה <code>env</code> (מחרוזת, חובה) ומשתנה <code>instance_type</code> (מחרוזת, ברירת מחדל <code>t3.micro</code>).</li><li>בלי מזהים מועתקים: ה-subnet וה-security group נמצאים ב-VPC <b>הזה</b>, וה-instance נמצא ב-subnet הזה עם ה-security group הזה.</li><li>המילה <code>dev</code> בשמות מגיעה מ-<code>env</code>. עבור <code>env = "prod"</code> תגיות ה-<code>Name</code> הן <code>prod-vpc</code>, <code>prod-app</code> ו-<code>prod-web</code>, ושם ה-security group הוא <code>prod-web</code>.</li><li>שני outputs: האחד <code>vpc_id</code>, והשני <code>web_ip</code> עם ה-IP הפרטי של ה-instance.</li></ul>`
  },
  files: { "main.tf": `terraform {
  required_providers {
    aws = {
      source = "hashicorp/aws"
    }
  }
}

resource "aws_vpc" "main" {
  cidr_block = "10.0.0.0/16"
  tags       = { Name = "dev-vpc" }
}

resource "aws_subnet" "app" {
  vpc_id     = "vpc-0a1b2c3d4e5f67890"
  cidr_block = "10.0.1.0/24"
  tags       = { Name = "dev-app" }
}

resource "aws_security_group" "web" {
  name   = "dev-web"
  vpc_id = "vpc-0a1b2c3d4e5f67890"

  ingress {
    from_port   = 443
    to_port     = 443
    protocol    = "tcp"
    cidr_blocks = ["10.0.0.0/16"]
  }
}

resource "aws_instance" "web" {
  ami                    = "ami-0abc1234def567890"
  instance_type          = "t3.micro"
  subnet_id              = "subnet-0a1b2c3d4e5f67890"
  vpc_security_group_ids = ["sg-0a1b2c3d4e5f67890"]
  tags                   = { Name = "dev-web" }
}
` },
  preview: { cmd: "terraform plan -var env=staging", run: async (T) => (await T.plan({ vars: { env: "staging" } })).text },
  checks: [
    { t: { en: "<code>env</code> is required, and <code>instance_type</code> has a default", he: "המשתנה <code>env</code> הוא חובה, ול-<code>instance_type</code> יש ברירת מחדל" }, run: async (T) => { T.invalid(await T.plan(), /No value for required variable[\s\S]*"env"/, "a plan without env"); const v = { env: "prod" }; const i = async (vars) => T.planned(T.valid(await T.plan({ vars })), "aws_instance.web").instance_type; T.eq(await i(v), "t3.micro", "instance_type without a value"); T.eq(await i({ ...v, instance_type: "m7g.large" }), "m7g.large", "instance_type with -var instance_type=m7g.large"); } },
    { t: { en: "The subnet and the security group are in this VPC", he: "ה-subnet וה-security group נמצאים ב-VPC הזה" }, run: async (T) => { const r = T.valid(await T.apply({ vars: { env: "prod" } })), id = T.planned(r, "aws_vpc.main").id; T.eq(T.planned(r, "aws_subnet.app").vpc_id, id, "vpc_id of the subnet"); T.eq(T.planned(r, "aws_security_group.web").vpc_id, id, "vpc_id of the security group"); } },
    { t: { en: "The instance uses this subnet and this security group", he: "ה-instance משתמש ב-subnet הזה וב-security group הזה" }, run: async (T) => { const r = T.valid(await T.apply({ vars: { env: "prod" } })), i = T.planned(r, "aws_instance.web"); T.eq(i.subnet_id, T.planned(r, "aws_subnet.app").id, "subnet_id"); T.eq(i.vpc_security_group_ids, [T.planned(r, "aws_security_group.web").id], "vpc_security_group_ids"); } },
    { t: { en: "The names follow <code>env</code>", he: "השמות נגזרים מ-<code>env</code>" }, run: async (T) => { for (const env of ["prod", "staging"]) { const r = T.valid(await T.plan({ vars: { env } })), n = (a) => (T.planned(r, a).tags || {}).Name; T.eq([n("aws_vpc.main"), n("aws_subnet.app"), n("aws_instance.web"), T.planned(r, "aws_security_group.web").name], [`${env}-vpc`, `${env}-app`, `${env}-web`, `${env}-web`], `names for env=${env} (vpc, subnet, instance, security group)`); } } },
    { t: { en: "The outputs give the VPC id and the private IP", he: "ה-outputs מחזירים את מזהה ה-VPC ואת ה-IP הפרטי" }, run: async (T) => { const r = T.valid(await T.apply({ vars: { env: "prod" } })), o = T.outputs(r); T.eq(o.vpc_id, T.planned(r, "aws_vpc.main").id, "output vpc_id"); T.eq(o.web_ip, T.planned(r, "aws_instance.web").private_ip, "output web_ip"); } }
  ],
  solution: { "main.tf": `terraform {
  required_providers {
    aws = {
      source = "hashicorp/aws"
    }
  }
}

variable "env" {
  description = "Name of the environment, for example dev or prod"
  type        = string
}

variable "instance_type" {
  type    = string
  default = "t3.micro"
}

resource "aws_vpc" "main" {
  cidr_block = "10.0.0.0/16"
  tags       = { Name = "\${var.env}-vpc" }
}

resource "aws_subnet" "app" {
  vpc_id     = aws_vpc.main.id
  cidr_block = "10.0.1.0/24"
  tags       = { Name = "\${var.env}-app" }
}

resource "aws_security_group" "web" {
  name   = "\${var.env}-web"
  vpc_id = aws_vpc.main.id

  ingress {
    from_port   = 443
    to_port     = 443
    protocol    = "tcp"
    cidr_blocks = [aws_vpc.main.cidr_block]
  }
}

resource "aws_instance" "web" {
  ami                    = "ami-0abc1234def567890"
  instance_type          = var.instance_type
  subnet_id              = aws_subnet.app.id
  vpc_security_group_ids = [aws_security_group.web.id]
  tags                   = { Name = "\${var.env}-web" }
}

output "vpc_id" {
  value = aws_vpc.main.id
}

output "web_ip" {
  value = aws_instance.web.private_ip
}
` },
  hints: [
    { en: `The id of the VPC is <code>aws_vpc.main.id</code>, without quotes. The same pattern gives you the subnet and the security group.`, he: `המזהה של ה-VPC הוא <code>aws_vpc.main.id</code>, בלי מירכאות. לפי אותה תבנית מקבלים גם את ה-subnet ואת ה-security group.` },
    { en: `Inside a string write <code>"\${var.env}-web"</code>. <code>vpc_security_group_ids</code> is a list, so its value goes in <code>[ ]</code>.`, he: `בתוך מחרוזת כותבים <code>"\${var.env}-web"</code>. הארגומנט <code>vpc_security_group_ids</code> הוא רשימה, ולכן הערך שלו נכנס בתוך <code>[ ]</code>.` }
  ],
  lessons: ["terraform-step-by-step"],
  after: {
    en: `<ul><li>In a plan, <code>(known after apply)</code> means that the value exists only after the resource is created. That is normal for ids.</li><li>You rarely need <code>depends_on</code>. A reference is enough, and Terraform creates things that don't depend on each other in parallel (10 at a time by default).</li><li>Things that already exist and are managed elsewhere are read with a <code>data</code> source, not with a copied id.</li><li>Don't mark <code>env</code> with a default like <code>dev</code>: one day somebody runs it against prod and forgets the variable.</li></ul>`,
    he: `<ul><li>ב-plan, הכיתוב <code>(known after apply)</code> אומר שהערך קיים רק אחרי שה-resource נוצר. זה רגיל במזהים.</li><li>כמעט אף פעם לא צריך <code>depends_on</code>. מספיק reference, ו-Terraform יוצר במקביל דברים שלא תלויים זה בזה (כברירת מחדל 10 בבת אחת).</li><li>דברים שכבר קיימים ומנוהלים במקום אחר קוראים עם <code>data</code>, ולא עם מזהה מועתק.</li><li>אל תיתן ל-<code>env</code> ברירת מחדל כמו <code>dev</code>: יום אחד מישהו יריץ את זה מול prod וישכח את המשתנה.</li></ul>`
  }
},
{
  id: "tf-locals-for", track: "terraform", level: 1, kind: "write", minutes: 15,
  title: { en: "Shape data with locals and for expressions", he: "לעצב נתונים עם locals וביטויי for" },
  why: { en: "Good Terraform keeps the facts in one map and calculates the rest. Copy-paste keeps the same port in four places, and one of them is wrong.", he: "קוד Terraform טוב שומר את העובדות ב-map אחד ומחשב את השאר. copy-paste שומר את אותו port בארבעה מקומות, ואחד מהם שגוי." },
  learn: {
    en: `<p>A <code>for</code> expression builds a list or a map from another one. The brackets decide what you get:</p>
<pre>locals {
  disks = {
    root = { size = 20, kind = "ssd" }
    logs = { size = 500, kind = "hdd" }
    data = { size = 100, kind = "ssd" }
  }

  big   = [for name, d in local.disks : name if d.size &gt; 50]     # ["data", "logs"]
  sizes = { for name, d in local.disks : name =&gt; d.size }        # { data = 100, logs = 500, root = 20 }
  kinds = { for name, d in local.disks : d.kind =&gt; name... }     # { hdd = ["logs"], ssd = ["data", "root"] }
}</pre>
<p>The three dots <b>group</b>: keys that appear more than once collect their values in a list. Without the dots a repeated key is an error.</p>
<p>A map is always visited in the order of its keys, so the results are sorted by name.</p>
<p><code>merge(a, b)</code> joins two maps. When both have the same key, the last one wins. <code>locals</code> are names for values you use more than once; you read them as <code>local.name</code>.</p>`,
    he: `<p>ביטוי <code>for</code> בונה list או map מתוך אוסף אחר. סוג הסוגריים קובע מה מקבלים:</p>
<pre>locals {
  disks = {
    root = { size = 20, kind = "ssd" }
    logs = { size = 500, kind = "hdd" }
    data = { size = 100, kind = "ssd" }
  }

  big   = [for name, d in local.disks : name if d.size &gt; 50]     # ["data", "logs"]
  sizes = { for name, d in local.disks : name =&gt; d.size }        # { data = 100, logs = 500, root = 20 }
  kinds = { for name, d in local.disks : d.kind =&gt; name... }     # { hdd = ["logs"], ssd = ["data", "root"] }
}</pre>
<p>שלוש הנקודות <b>מקבצות</b>: מפתחות שחוזרים כמה פעמים אוספים את הערכים שלהם לרשימה. בלי הנקודות, מפתח שחוזר הוא שגיאה.</p>
<p>על map עוברים תמיד לפי סדר המפתחות, ולכן התוצאות ממוינות לפי שם.</p>
<p>הפונקציה <code>merge(a, b)</code> מחברת שני map-ים. כשאותו מפתח נמצא בשניהם, האחרון מנצח. בלוק <code>locals</code> נותן שמות לערכים שמשתמשים בהם יותר מפעם אחת, וקוראים אותם עם <code>local.name</code>.</p>`
  },
  task: {
    en: `<p><code>variables.tf</code> has a map of services and a map of common tags. Fill the four outputs in <code>main.tf</code>. They must be right for any services, not only for the default ones:</p><ul><li><code>public_services</code>: a list of the names of the public services, sorted;</li><li><code>urls</code>: a map with the public services only, from name to <code>https://NAME.example.com:PORT</code>;</li><li><code>by_team</code>: a map from team to the sorted list of its service names;</li><li><code>tags</code>: a map from service name to its tags: the common tags, plus <code>Name</code> (the service) and <code>Team</code>. If a common tag has the same key, the value of the service wins.</li></ul>`,
    he: `<p>בקובץ <code>variables.tf</code> יש map של שירותים ו-map של תגיות משותפות. מלא את ארבעת ה-outputs ב-<code>main.tf</code>. הם צריכים להיות נכונים לכל אוסף שירותים, ולא רק לברירת המחדל:</p><ul><li>הפלט <code>public_services</code>: רשימה ממוינת של שמות השירותים הציבוריים.</li><li>הפלט <code>urls</code>: מכיל רק את השירותים הציבוריים, משם אל <code>https://NAME.example.com:PORT</code>.</li><li>הפלט <code>by_team</code>: מיפוי מצוות אל הרשימה הממוינת של שמות השירותים שלו.</li><li>הפלט <code>tags</code>: מיפוי משם השירות אל התגיות שלו: התגיות המשותפות, ועוד <code>Name</code> (שם השירות) ו-<code>Team</code>. אם יש תגית משותפת עם אותו מפתח, הערך של השירות מנצח.</li></ul>`
  },
  files: { "main.tf": `locals {
}

output "public_services" {
  value = []
}

output "urls" {
  value = {}
}

output "by_team" {
  value = {}
}

output "tags" {
  value = {}
}
` },
  given: { "variables.tf": `variable "services" {
  type = map(object({
    port   = number
    team   = string
    public = bool
  }))
  default = {
    web  = { port = 443, team = "shop", public = true }
    cart = { port = 8080, team = "shop", public = false }
    auth = { port = 8443, team = "platform", public = true }
  }
}

variable "common_tags" {
  type = map(string)
  default = {
    ManagedBy = "terraform"
    Team      = "unknown"
  }
}
` },
  // helpers for the checks
  lib: { other: { services: { z: { port: 1, team: "b", public: true }, y: { port: 2, team: "a", public: false }, x: { port: 3, team: "b", public: true }, w: { port: 4, team: "b", public: false } }, common_tags: { Env: "prod", Name: "none" } } },
  checks: [
    { t: { en: "<code>public_services</code> has the public names, sorted", he: "הפלט <code>public_services</code> מכיל את השמות הציבוריים, ממוינים" }, run: async (T) => { T.eq(T.outputs(T.valid(await T.plan())).public_services, ["auth", "web"], "public_services"); T.eq(T.outputs(T.valid(await T.plan({ vars: INFRA.katas.find(k => k.id === "tf-locals-for").lib.other }))).public_services, ["x", "z"], "public_services for other services"); } },
    { t: { en: "<code>urls</code> has the public services with their ports", he: "הפלט <code>urls</code> מכיל את השירותים הציבוריים עם ה-port-ים שלהם" }, run: async (T) => { T.eq(T.outputs(T.valid(await T.plan())).urls, { auth: "https://auth.example.com:8443", web: "https://web.example.com:443" }, "urls"); T.eq(T.outputs(T.valid(await T.plan({ vars: INFRA.katas.find(k => k.id === "tf-locals-for").lib.other }))).urls, { x: "https://x.example.com:3", z: "https://z.example.com:1" }, "urls for other services"); } },
    { t: { en: "<code>by_team</code> groups the services", he: "הפלט <code>by_team</code> מקבץ את השירותים" }, run: async (T) => { T.eq(T.outputs(T.valid(await T.plan())).by_team, { platform: ["auth"], shop: ["cart", "web"] }, "by_team"); T.eq(T.outputs(T.valid(await T.plan({ vars: INFRA.katas.find(k => k.id === "tf-locals-for").lib.other }))).by_team, { a: ["y"], b: ["w", "x", "z"] }, "by_team for other services"); } },
    { t: { en: "<code>tags</code> merges the common tags, and the service wins", he: "הפלט <code>tags</code> ממזג את התגיות המשותפות, והשירות מנצח" }, run: async (T) => { const c = (name, team) => ({ ManagedBy: "terraform", Name: name, Team: team }); T.eq(T.outputs(T.valid(await T.plan())).tags, { auth: c("auth", "platform"), cart: c("cart", "shop"), web: c("web", "shop") }, "tags"); T.eq(T.outputs(T.valid(await T.plan({ vars: INFRA.katas.find(k => k.id === "tf-locals-for").lib.other }))).tags.y, { Env: "prod", Name: "y", Team: "a" }, "tags of y for other services"); } }
  ],
  solution: { "main.tf": `locals {
  public = { for name, s in var.services : name => s if s.public }
}

output "public_services" {
  value = keys(local.public)
}

output "urls" {
  value = { for name, s in local.public : name => "https://\${name}.example.com:\${s.port}" }
}

output "by_team" {
  value = { for name, s in var.services : s.team => name... }
}

output "tags" {
  value = { for name, s in var.services : name => merge(var.common_tags, { Name = name, Team = s.team }) }
}
` },
  hints: [
    { en: `Start with a local, <code>public</code>: a map with the same names and values, filtered with <code>if s.public</code>. Two of the outputs use it.`, he: `התחל מ-local בשם <code>public</code>: map עם אותם שמות וערכים, מסונן עם <code>if s.public</code>. שניים מה-outputs משתמשים בו.` },
    { en: `<code>by_team</code> needs the three dots after the value: <code>s.team =&gt; name...</code>. In <code>merge</code> the order of the arguments decides who wins.`, he: `בשביל <code>by_team</code> צריך שלוש נקודות אחרי הערך: <code>s.team =&gt; name...</code>. ב-<code>merge</code> סדר הארגומנטים קובע מי מנצח.` }
  ],
  lessons: ["terraform-step-by-step"],
  after: {
    en: `<ul><li>To try expressions, run <code>terraform console</code> in the folder and paste them.</li><li><code>sort()</code> works on strings, so <code>sort(["80", "443"])</code> gives <code>["443", "80"]</code>.</li><li>In real AWS code, common tags belong in <code>default_tags</code> of the provider. Merge by hand only what is different for each resource.</li><li>One <code>for</code> inside another is still readable. With three levels, split it into named locals, or change the shape of the input.</li></ul>`,
    he: `<ul><li>כדי לנסות ביטויים, הרץ <code>terraform console</code> בתיקייה והדבק אותם שם.</li><li>הפונקציה <code>sort()</code> עובדת על מחרוזות, ולכן <code>sort(["80", "443"])</code> מחזירה <code>["443", "80"]</code>.</li><li>בקוד AWS אמיתי, תגיות משותפות שמים ב-<code>default_tags</code> של ה-provider. מזג ידנית רק את מה ששונה בין משאב למשאב.</li><li>ביטוי <code>for</code> אחד בתוך אחר עדיין קריא. בשלוש רמות, פצל ל-locals עם שמות או שנה את מבנה הקלט.</li></ul>`
  }
},
{
  id: "tf-secure-bucket", track: "terraform", level: 1, kind: "fix", minutes: 12,
  title: { en: "A private, encrypted bucket that can undo a delete", he: "bucket פרטי ומוצפן שאפשר לשחזר בו מחיקה" },
  why: { en: "This is the first thing a security review checks. The bucket in the starter can be made public by one wrong policy, and an overwritten file is gone for good.", he: "זה הדבר הראשון ש-security review בודק. את ה-bucket בקוד ההתחלתי אפשר לחשוף לעולם עם policy אחד שגוי, וקובץ שנדרס אבוד לתמיד." },
  learn: {
    en: `<p>In the AWS provider a bucket is split into several resources. The bucket itself is almost empty, and each setting is a separate resource that points at it:</p>
<pre>resource "aws_s3_bucket_lifecycle_configuration" "media" {
  bucket = aws_s3_bucket.media.id
  rule {
    id     = "old-uploads"
    status = "Enabled"
    expiration {
      days = 90
    }
  }
}</pre>
<p>The ones you need here:</p><ul><li><code>aws_s3_bucket_public_access_block</code> has four switches, all <code>false</code> until you set them: <code>block_public_acls</code>, <code>ignore_public_acls</code>, <code>block_public_policy</code> and <code>restrict_public_buckets</code>. The first pair is about ACLs, the second about policies.</li><li><code>aws_s3_bucket_versioning</code> has a block <code>versioning_configuration</code> with a <code>status</code>. With versioning, a delete only adds a marker and the old version stays.</li><li><code>aws_s3_bucket_server_side_encryption_configuration</code> has a block <code>rule</code>, with a block <code>apply_server_side_encryption_by_default</code> inside, that has <code>sse_algorithm</code> and <code>kms_master_key_id</code>.</li></ul>
<p><code>force_destroy = true</code> on a bucket lets Terraform delete it together with everything inside.</p>`,
    he: `<p>ב-provider של AWS ה-bucket מפוצל לכמה resource-ים. ה-bucket עצמו כמעט ריק, וכל הגדרה היא resource נפרד שמצביע עליו:</p>
<pre>resource "aws_s3_bucket_lifecycle_configuration" "media" {
  bucket = aws_s3_bucket.media.id
  rule {
    id     = "old-uploads"
    status = "Enabled"
    expiration {
      days = 90
    }
  }
}</pre>
<p>אלה שצריך כאן:</p><ul><li>המשאב <code>aws_s3_bucket_public_access_block</code> מכיל ארבעה מתגים, וכולם <code>false</code> עד שמגדירים אותם: <code>block_public_acls</code>, <code>ignore_public_acls</code>, <code>block_public_policy</code> ו-<code>restrict_public_buckets</code>. הזוג הראשון עוסק ב-ACL-ים, והשני ב-policies.</li><li>המשאב <code>aws_s3_bucket_versioning</code> מכיל בלוק <code>versioning_configuration</code> עם <code>status</code>. עם versioning, מחיקה רק מוסיפה סימון, והגרסה הישנה נשארת.</li><li>המשאב <code>aws_s3_bucket_server_side_encryption_configuration</code> מכיל בלוק <code>rule</code>, ובתוכו בלוק <code>apply_server_side_encryption_by_default</code> עם <code>sse_algorithm</code> ו-<code>kms_master_key_id</code>.</li></ul>
<p>ההגדרה <code>force_destroy = true</code> ב-bucket מאפשרת ל-Terraform למחוק אותו יחד עם כל מה שבתוכו.</p>`
  },
  task: {
    en: `<p>Fix the bucket <code>aws_s3_bucket.invoices</code>:</p><ul><li>nobody can make it public: all four switches are on;</li><li>versioning is <code>Enabled</code>;</li><li>objects are encrypted by default with <code>aws:kms</code> and the key <code>aws_kms_key.invoices</code>, and the key rotates (<code>enable_key_rotation</code>);</li><li><code>terraform destroy</code> can't delete a bucket that still has files: no <code>force_destroy</code>;</li><li>every setting refers to the bucket, so that another value of <code>name</code> still works.</li></ul>`,
    he: `<p>תקן את ה-bucket <code>aws_s3_bucket.invoices</code>:</p><ul><li>אף אחד לא יכול להפוך אותו לציבורי: כל ארבעת המתגים דלוקים.</li><li>ה-versioning במצב <code>Enabled</code>.</li><li>אובייקטים מוצפנים כברירת מחדל עם <code>aws:kms</code> ועם המפתח <code>aws_kms_key.invoices</code>, והמפתח מתחלף (<code>enable_key_rotation</code>).</li><li>הפקודה <code>terraform destroy</code> לא יכולה למחוק bucket שעוד יש בו קבצים: בלי <code>force_destroy</code>.</li><li>כל הגדרה מפנה אל ה-bucket, כך שגם ערך אחר של <code>name</code> עובד.</li></ul>`
  },
  files: { "main.tf": `terraform {
  required_providers {
    aws = {
      source = "hashicorp/aws"
    }
  }
}

variable "name" {
  type    = string
  default = "acme-invoices"
}

resource "aws_kms_key" "invoices" {
  description = "Encrypts the invoices"
}

resource "aws_s3_bucket" "invoices" {
  bucket        = var.name
  force_destroy = true
}

resource "aws_s3_bucket_public_access_block" "invoices" {
  bucket            = "acme-invoices"
  block_public_acls = true
}

resource "aws_s3_bucket_versioning" "invoices" {
  bucket = "acme-invoices"
  versioning_configuration {
    status = "Suspended"
  }
}
` },
  // helpers for the checks
  lib: { // the resource of this type that belongs to the bucket acme-other
    async get(T, type) { const r = T.valid(await T.apply({ vars: { name: "acme-other" } })), all = Object.entries(T.planned(r)).filter(([a]) => a.startsWith(type + ".")).map(([, v]) => v); if (!all.length) T.fail(`there is no ${type}`); const x = all.find(v => v.bucket === "acme-other"); if (!x) T.fail(`with name=acme-other, ${type} is set on the bucket "${all[0].bucket}"`); x.key = T.planned(r, "aws_kms_key.invoices"); return x; }
  },
  checks: [
    { t: { en: "Nobody can make the bucket public", he: "אף אחד לא יכול להפוך את ה-bucket לציבורי" }, run: async (T) => { const x = await INFRA.katas.find(k => k.id === "tf-secure-bucket").lib.get(T, "aws_s3_bucket_public_access_block"), off = ["block_public_acls", "ignore_public_acls", "block_public_policy", "restrict_public_buckets"].filter(k => x[k] !== true); T.ok(!off.length, "these switches are off: " + off.join(", ")); } },
    { t: { en: "Versioning is enabled", he: "ה-versioning מופעל" }, run: async (T) => { const x = await INFRA.katas.find(k => k.id === "tf-secure-bucket").lib.get(T, "aws_s3_bucket_versioning"); T.eq(x.versioning_configuration[0].status, "Enabled", "versioning status"); } },
    { t: { en: "Objects are encrypted with the KMS key, and the key rotates", he: "אובייקטים מוצפנים עם מפתח ה-KMS, והמפתח מתחלף" }, run: async (T) => { const x = await INFRA.katas.find(k => k.id === "tf-secure-bucket").lib.get(T, "aws_s3_bucket_server_side_encryption_configuration"), e = x.rule[0].apply_server_side_encryption_by_default[0] || {}; T.eq(e.sse_algorithm, "aws:kms", "sse_algorithm"); T.ok([x.key.arn, x.key.id].includes(e.kms_master_key_id), `kms_master_key_id is ${e.kms_master_key_id || "not set"}; it must be aws_kms_key.invoices`); T.eq(x.key.enable_key_rotation, true, "enable_key_rotation of the key"); } },
    { t: { en: "A bucket with files in it can't be destroyed", he: "אי אפשר להשמיד bucket שיש בו קבצים" }, run: async (T) => { T.eq((await INFRA.katas.find(k => k.id === "tf-secure-bucket").lib.get(T, "aws_s3_bucket")).force_destroy, false, "force_destroy"); } }
  ],
  solution: { "main.tf": `terraform {
  required_providers {
    aws = {
      source = "hashicorp/aws"
    }
  }
}

variable "name" {
  type    = string
  default = "acme-invoices"
}

resource "aws_kms_key" "invoices" {
  description         = "Encrypts the invoices"
  enable_key_rotation = true
}

resource "aws_s3_bucket" "invoices" {
  bucket = var.name
}

resource "aws_s3_bucket_public_access_block" "invoices" {
  bucket                  = aws_s3_bucket.invoices.id
  block_public_acls       = true
  ignore_public_acls      = true
  block_public_policy     = true
  restrict_public_buckets = true
}

resource "aws_s3_bucket_versioning" "invoices" {
  bucket = aws_s3_bucket.invoices.id
  versioning_configuration {
    status = "Enabled"
  }
}

resource "aws_s3_bucket_server_side_encryption_configuration" "invoices" {
  bucket = aws_s3_bucket.invoices.id
  rule {
    bucket_key_enabled = true
    apply_server_side_encryption_by_default {
      sse_algorithm     = "aws:kms"
      kms_master_key_id = aws_kms_key.invoices.arn
    }
  }
}
` },
  hints: [
    { en: `Replace each <code>"acme-invoices"</code> in the settings with <code>aws_s3_bucket.invoices.id</code>. Then turn the four switches on.`, he: `החלף כל <code>"acme-invoices"</code> בהגדרות ב-<code>aws_s3_bucket.invoices.id</code>. אחר כך הדלק את ארבעת המתגים.` },
    { en: `The encryption resource has two nested blocks: <code>rule { apply_server_side_encryption_by_default { ... } }</code>, with <code>kms_master_key_id = aws_kms_key.invoices.arn</code>.`, he: `במשאב ההצפנה יש שני בלוקים מקוננים: <code>rule { apply_server_side_encryption_by_default { ... } }</code>, ובפנים <code>kms_master_key_id = aws_kms_key.invoices.arn</code>.` }
  ],
  lessons: ["s3-deep","terraform-step-by-step"],
  after: {
    en: `<ul><li>Since January 2023 S3 encrypts every new object with its own keys (SSE-S3) even if you do nothing. A KMS key of yours adds control: who may decrypt, and a record in CloudTrail.</li><li>Set <code>bucket_key_enabled = true</code> with KMS. Without it every object is a separate KMS request, which costs money and can hit the KMS rate limit.</li><li>New buckets block public access by default since April 2023. Write it in the code anyway: then a change by hand shows up in the next plan.</li><li>Versioning keeps every old version and you pay for all of them. Add a lifecycle rule that deletes old versions after some weeks.</li></ul>`,
    he: `<ul><li>מאז ינואר 2023 S3 מצפין כל אובייקט חדש עם מפתחות שלו (SSE-S3) גם אם לא עשית כלום. מפתח KMS משלך מוסיף שליטה: מי יכול לפענח, ורישום ב-CloudTrail.</li><li>הגדר <code>bucket_key_enabled = true</code> יחד עם KMS. בלי זה כל אובייקט הוא בקשה נפרדת ל-KMS, וזה עולה כסף ויכול להגיע למגבלת הקצב של KMS.</li><li>מאז אפריל 2023 bucket-ים חדשים חוסמים גישה ציבורית כברירת מחדל. כתוב את זה בקוד בכל זאת: כך שינוי ידני מופיע ב-plan הבא.</li><li>ה-versioning שומר כל גרסה ישנה, ומשלמים על כולן. הוסף כלל lifecycle שמוחק גרסאות ישנות אחרי כמה שבועות.</li></ul>`
  }
},
{
  id: "tf-module-inputs", track: "terraform", level: 2, kind: "write", minutes: 25,
  title: { en: "A module that refuses bad input", he: "module שמסרב לקלט שגוי" },
  why: { en: `Twenty teams use your module. A typo such as <code>env = "production"</code> should fail in the plan with a clear sentence, not create resources with a wrong name.`, he: `עשרים צוותים משתמשים ב-module שלך. טעות כמו <code>env = "production"</code> צריכה ליפול ב-plan עם משפט ברור, ולא ליצור משאבים עם שם שגוי.` },
  learn: {
    en: `<p>A module is a folder. Its variables are the interface, and a good interface has types, defaults and rules:</p>
<pre>variable "schedule" {
  type = object({
    hour   = number
    minute = optional(number, 0)          # may be left out, then it is 0
  })
  default  = { hour = 3 }                 # minute becomes 0 here too
  nullable = false                        # null means "use the default"

  validation {
    condition     = var.schedule.hour &gt;= 0 &amp;&amp; var.schedule.hour &lt;= 23
    error_message = "schedule.hour must be between 0 and 23."
  }
}</pre>
<p>Useful in conditions: <code>contains(["a", "b"], var.x)</code>, <code>can(regex("^[a-z]+$", var.x))</code>, <code>floor(n) == n</code> (a whole number) and <code>startswith(var.x, "/")</code>. A variable can have several <code>validation</code> blocks, one per rule, each with its own message.</p>
<p>Without <code>nullable = false</code>, a caller that passes <code>null</code> gets <code>null</code> inside the module, and the default is not used.</p>`,
    he: `<p>ה-module הוא תיקייה. המשתנים שלו הם הממשק, ולממשק טוב יש טיפוסים, ברירות מחדל וכללים:</p>
<pre>variable "schedule" {
  type = object({
    hour   = number
    minute = optional(number, 0)          # may be left out, then it is 0
  })
  default  = { hour = 3 }                 # minute becomes 0 here too
  nullable = false                        # null means "use the default"

  validation {
    condition     = var.schedule.hour &gt;= 0 &amp;&amp; var.schedule.hour &lt;= 23
    error_message = "schedule.hour must be between 0 and 23."
  }
}</pre>
<p>שימושי בתנאים: <code>contains(["a", "b"], var.x)</code>, <code>can(regex("^[a-z]+$", var.x))</code>, <code>floor(n) == n</code> (מספר שלם) ו-<code>startswith(var.x, "/")</code>. למשתנה אחד יכולים להיות כמה בלוקים של <code>validation</code>, אחד לכל כלל, וכל אחד עם הודעה משלו.</p>
<p>בלי <code>nullable = false</code>, מי שמעביר <code>null</code> מקבל <code>null</code> בתוך ה-module, וברירת המחדל לא נכנסת לפעולה.</p>`
  },
  task: {
    en: `<p>Write the module <code>modules/service</code>. The root <code>main.tf</code> shows a call. The module takes:</p><table><tr><th>Input</th><th>Rules</th></tr><tr><td><code>name</code></td><td>required. 3 to 20 characters: small letters, digits and <code>-</code>, and the first one is a letter</td></tr><tr><td><code>env</code></td><td>required: <code>dev</code>, <code>staging</code> or <code>prod</code></td></tr><tr><td><code>vpc_id</code></td><td>required</td></tr><tr><td><code>port</code></td><td>a whole number from 1 to 65535, default 8080</td></tr><tr><td><code>retention_days</code></td><td>7, 14, 30, 90 or 365, default 30</td></tr><tr><td><code>health</code></td><td>an object. <code>path</code> starts with <code>/</code>, default <code>/healthz</code>. <code>interval</code> is from 5 to 300, default 10. Each one can be left out</td></tr><tr><td><code>tags</code></td><td>a map of strings, default empty</td></tr></table><p>Passing <code>null</code> for an input with a default uses the default. A bad value fails the plan through a <code>validation</code>.</p><p>It creates:</p><ul><li>one <code>aws_cloudwatch_log_group</code> called <code>/ENV/NAME</code> with the retention;</li><li>one <code>aws_lb_target_group</code> called <code>NAME-ENV</code> in the VPC, with the port, protocol <code>HTTP</code> and the health check;</li><li>both with the given tags plus <code>Service = NAME</code> and <code>Env = ENV</code>.</li></ul><p>Outputs: <code>log_group_name</code> and <code>target_group_arn</code>.</p>`,
    he: `<p>כתוב את ה-module שבתיקייה <code>modules/service</code>. קובץ ה-root, <code>main.tf</code>, מראה קריאה לדוגמה. ה-module מקבל:</p><table><tr><th>קלט</th><th>כללים</th></tr><tr><td><code>name</code></td><td>חובה. 3 עד 20 תווים: אותיות קטנות, ספרות ו-<code>-</code>, והתו הראשון הוא אות</td></tr><tr><td><code>env</code></td><td>חובה: <code>dev</code>, <code>staging</code> או <code>prod</code></td></tr><tr><td><code>vpc_id</code></td><td>חובה</td></tr><tr><td><code>port</code></td><td>מספר שלם בין 1 ל-65535, ברירת מחדל 8080</td></tr><tr><td><code>retention_days</code></td><td>אחד מ-7, 14, 30, 90, 365, ברירת מחדל 30</td></tr><tr><td><code>health</code></td><td>אובייקט. השדה <code>path</code> מתחיל ב-<code>/</code>, ברירת מחדל <code>/healthz</code>. השדה <code>interval</code> בין 5 ל-300, ברירת מחדל 10. אפשר להשמיט כל אחד מהם</td></tr><tr><td><code>tags</code></td><td>מיפוי של מחרוזות, ברירת מחדל ריק</td></tr></table><p>כשמעבירים <code>null</code> לקלט שיש לו ברירת מחדל, מקבלים את ברירת המחדל. ערך שגוי מפיל את ה-plan דרך <code>validation</code>.</p><p>ה-module יוצר:</p><ul><li>משאב אחד מסוג <code>aws_cloudwatch_log_group</code> בשם <code>/ENV/NAME</code>, עם ה-retention.</li><li>משאב אחד מסוג <code>aws_lb_target_group</code> בשם <code>NAME-ENV</code> בתוך ה-VPC, עם ה-port, פרוטוקול <code>HTTP</code> ובדיקת הבריאות.</li><li>על שניהם התגיות שהתקבלו, ועוד <code>Service = NAME</code> ו-<code>Env = ENV</code>.</li></ul><p>שני outputs: <code>log_group_name</code> ו-<code>target_group_arn</code>.</p>`
  },
  files: { "modules/service/variables.tf": `variable "name" {}

variable "env" {}

variable "vpc_id" {}
`, "modules/service/main.tf": `resource "aws_cloudwatch_log_group" "this" {
  name = var.name
}
`, "modules/service/outputs.tf": `output "log_group_name" {
  value = aws_cloudwatch_log_group.this.name
}
` },
  given: { "main.tf": `terraform {
  required_providers {
    aws = {
      source = "hashicorp/aws"
    }
  }
}

resource "aws_vpc" "main" {
  cidr_block = "10.0.0.0/16"
}

module "cart" {
  source = "./modules/service"

  name   = "cart"
  env    = "dev"
  vpc_id = aws_vpc.main.id
}
` },
  // helpers for the checks
  lib: { // plans or applies a root that calls the module with these arguments
    tf(T, op, args) { const a = Object.assign({ name: '"cart"', env: '"prod"' }, args); return T.tf(op, { files: Object.assign({}, T.files, { "main.tf": `terraform {\n  required_providers {\n    aws = { source = "hashicorp/aws" }\n  }\n}\nresource "aws_vpc" "main" {\n  cidr_block = "10.0.0.0/16"\n}\nmodule "s" {\n  source = "./modules/service"\n  vpc_id = aws_vpc.main.id\n${Object.entries(a).filter(([, v]) => v != null).map(([k, v]) => `  ${k} = ${v}`).join("\n")}\n}\noutput "log_group_name" {\n  value = module.s.log_group_name\n}\noutput "target_group_arn" {\n  value = module.s.target_group_arn\n}\n` }) }); },
    async get(T, args) { const r = T.valid(await INFRA.katas.find(k => k.id === "tf-module-inputs").lib.tf(T, "apply", args)), all = T.planned(r), one = (t) => { const l = Object.keys(all).filter(a => a.startsWith("module.s.") && a.includes(t + ".")); if (l.length !== 1) T.fail(`the module must create one ${t}, found ${l.length}`); return all[l[0]]; }; return { log: one("aws_cloudwatch_log_group"), tg: one("aws_lb_target_group"), vpc: all["aws_vpc.main"], out: T.outputs(r) }; },
    async refuse(T, list) { const ok = []; for (const [k, v] of list) { const e = T.errors(await INFRA.katas.find(k => k.id === "tf-module-inputs").lib.tf(T, "plan", { [k]: v })).join("\n"); if (!e) ok.push(`${k} = ${v}`); else if (!/Invalid value for (input )?variable|Invalid variable value/i.test(e)) T.fail(`${k} = ${v} failed, but not in a validation:\n${e.slice(0, 400)}`); } T.ok(!ok.length, "accepted, but must be rejected: " + ok.join(" ; ")); }
  },
  checks: [
    { t: { en: "The log group and the target group with the defaults", he: "ה-log group וה-target group עם ברירות המחדל" }, run: async (T) => { const { log, tg, vpc } = await INFRA.katas.find(k => k.id === "tf-module-inputs").lib.get(T, {}); T.eq([log.name, log.retention_in_days], ["/prod/cart", 30], "log group (name, retention)"); T.eq([tg.name, tg.port, tg.protocol, tg.vpc_id], ["cart-prod", 8080, "HTTP", vpc.id], "target group (name, port, protocol, vpc)"); const h = (tg.health_check || [])[0] || {}; T.eq([h.path, h.interval], ["/healthz", 10], "health check (path, interval)"); } },
    { t: { en: "Every input reaches the resources", he: "כל קלט מגיע אל המשאבים" }, run: async (T) => { const { log, tg } = await INFRA.katas.find(k => k.id === "tf-module-inputs").lib.get(T, { port: "9000", retention_days: "90", health: '{ path = "/ready", interval = 30 }' }), h = (tg.health_check || [])[0] || {}; T.eq([log.retention_in_days, tg.port, h.path, h.interval], [90, 9000, "/ready", 30], "retention, port, health path, health interval"); } },
    { t: { en: "A part of <code>health</code>, or <code>null</code>, uses the defaults", he: "חלק מ-<code>health</code>, או <code>null</code>, מקבלים את ברירות המחדל" }, run: async (T) => { const { tg } = await INFRA.katas.find(k => k.id === "tf-module-inputs").lib.get(T, { health: "{ interval = 60 }" }), h = (tg.health_check || [])[0] || {}; T.eq([h.path, h.interval], ["/healthz", 60], "health = { interval = 60 } gives (path, interval)"); const n = await INFRA.katas.find(k => k.id === "tf-module-inputs").lib.get(T, { port: "null", retention_days: "null", health: "null", tags: "null" }), g = (n.tg.health_check || [])[0] || {}; T.eq([n.tg.port, n.log.retention_in_days, g.path, g.interval], [8080, 30, "/healthz", 10], "with null inputs: port, retention, health path, health interval"); } },
    { t: { en: "The tags are merged on both resources", he: "התגיות ממוזגות בשני המשאבים" }, run: async (T) => { const { log, tg } = await INFRA.katas.find(k => k.id === "tf-module-inputs").lib.get(T, { tags: '{ Team = "shop" }' }), want = { Team: "shop", Service: "cart", Env: "prod" }; T.eq(log.tags, want, "tags of the log group"); T.eq(tg.tags, want, "tags of the target group"); } },
    { t: { en: "A bad <code>name</code> or <code>env</code> is rejected", he: "ערך שגוי של <code>name</code> או <code>env</code> נדחה" }, run: async (T) => { await INFRA.katas.find(k => k.id === "tf-module-inputs").lib.get(T, { name: '"a-1"' }); await INFRA.katas.find(k => k.id === "tf-module-inputs").lib.get(T, { name: '"abcdefghij-123456789"' }); await INFRA.katas.find(k => k.id === "tf-module-inputs").lib.refuse(T, [["name", '"ab"'], ["name", '"abcdefghij-1234567890"'], ["name", '"Cart"'], ["name", '"1cart"'], ["name", '"my_cart"'], ["env", '"production"'], ["env", '""']]); } },
    { t: { en: "A bad number or health check is rejected", he: "מספר שגוי או בדיקת בריאות שגויה נדחים" }, run: async (T) => { await INFRA.katas.find(k => k.id === "tf-module-inputs").lib.get(T, { port: "65535", health: "{ interval = 300 }" }); await INFRA.katas.find(k => k.id === "tf-module-inputs").lib.refuse(T, [["port", "0"], ["port", "65536"], ["port", "80.5"], ["retention_days", "31"], ["health", '{ path = "ready" }'], ["health", "{ interval = 4 }"], ["health", "{ interval = 301 }"]]); } },
    { t: { en: "The outputs", he: "ה-outputs" }, run: async (T) => { const { log, tg, out } = await INFRA.katas.find(k => k.id === "tf-module-inputs").lib.get(T, {}); T.eq(out, { log_group_name: log.name, target_group_arn: tg.arn }, "outputs"); } }
  ],
  solution: { "modules/service/variables.tf": `variable "name" {
  description = "Name of the service"
  type        = string

  validation {
    condition     = can(regex("^[a-z][a-z0-9-]{2,19}$", var.name))
    error_message = "name must have 3 to 20 characters: small letters, digits and -, starting with a letter."
  }
}

variable "env" {
  type = string

  validation {
    condition     = contains(["dev", "staging", "prod"], var.env)
    error_message = "env must be dev, staging or prod."
  }
}

variable "vpc_id" {
  type = string
}

variable "port" {
  type     = number
  default  = 8080
  nullable = false

  validation {
    condition     = var.port >= 1 && var.port <= 65535 && floor(var.port) == var.port
    error_message = "port must be a whole number from 1 to 65535."
  }
}

variable "retention_days" {
  type     = number
  default  = 30
  nullable = false

  validation {
    condition     = contains([7, 14, 30, 90, 365], var.retention_days)
    error_message = "retention_days must be 7, 14, 30, 90 or 365."
  }
}

variable "health" {
  description = "The health check of the load balancer"
  type = object({
    path     = optional(string, "/healthz")
    interval = optional(number, 10)
  })
  default  = {}
  nullable = false

  validation {
    condition     = startswith(var.health.path, "/")
    error_message = "health.path must start with /."
  }

  validation {
    condition     = var.health.interval >= 5 && var.health.interval <= 300
    error_message = "health.interval must be from 5 to 300 seconds."
  }
}

variable "tags" {
  type     = map(string)
  default  = {}
  nullable = false
}
`, "modules/service/main.tf": `locals {
  tags = merge(var.tags, { Service = var.name, Env = var.env })
}

resource "aws_cloudwatch_log_group" "this" {
  name              = "/\${var.env}/\${var.name}"
  retention_in_days = var.retention_days
  tags              = local.tags
}

resource "aws_lb_target_group" "this" {
  name     = "\${var.name}-\${var.env}"
  port     = var.port
  protocol = "HTTP"
  vpc_id   = var.vpc_id
  tags     = local.tags

  health_check {
    path     = var.health.path
    interval = var.health.interval
  }
}
`, "modules/service/outputs.tf": `output "log_group_name" {
  value = aws_cloudwatch_log_group.this.name
}

output "target_group_arn" {
  value = aws_lb_target_group.this.arn
}
` },
  hints: [
    { en: `Write one <code>variable</code> block per row of the table, first with the type and the default, and only then the <code>validation</code>.`, he: `כתוב בלוק <code>variable</code> לכל שורה בטבלה, קודם עם הטיפוס וברירת המחדל, ורק אחר כך את ה-<code>validation</code>.` },
    { en: `For the name: <code>can(regex("^[a-z][a-z0-9-]{2,19}$", var.name))</code>. The first letter plus 2 to 19 more gives 3 to 20.`, he: `בשביל השם: <code>can(regex("^[a-z][a-z0-9-]{2,19}$", var.name))</code>. האות הראשונה ועוד 2 עד 19 תווים נותנות 3 עד 20.` },
    { en: `<code>health</code> has <code>default = {}</code> and <code>nullable = false</code>, and its fields are <code>optional(string, "/healthz")</code> and <code>optional(number, 10)</code>.`, he: `למשתנה <code>health</code> יש <code>default = {}</code> ו-<code>nullable = false</code>, והשדות שלו הם <code>optional(string, "/healthz")</code> ו-<code>optional(number, 10)</code>.` }
  ],
  lessons: ["terraform-production-workflow"],
  after: {
    en: `<ul><li>A message should say what is allowed, not only that the value is invalid. The person who reads it never opened your module.</li><li>From Terraform 1.9 a validation can use other variables, for example "in prod keep the logs for at least 90 days". Before that you need a <code>precondition</code>.</li><li>Changing the inputs or the outputs of a shared module breaks its callers. Give the module version tags, and pin the version in every call.</li><li>Don't put a <code>provider</code> block inside a module. Such a module can't be used with <code>count</code> or <code>for_each</code>, and it is hard to remove.</li><li>Test the rules with <code>terraform test</code> and <code>expect_failures</code>.</li></ul>`,
    he: `<ul><li>הודעת שגיאה צריכה להגיד מה מותר, ולא רק שהערך לא תקין. מי שקורא אותה אף פעם לא פתח את ה-module שלך.</li><li>מגרסה 1.9 של Terraform בלוק validation יכול להשתמש במשתנים אחרים, למשל "ב-prod שומרים לוגים לפחות 90 יום". לפני זה צריך <code>precondition</code>.</li><li>שינוי בקלט או בפלט של module משותף שובר את מי שקורא לו. תן ל-module תגיות גרסה, וקבע את הגרסה בכל קריאה.</li><li>אל תשים בלוק <code>provider</code> בתוך module. אי אפשר להשתמש ב-module כזה עם <code>count</code> או <code>for_each</code>, וקשה להסיר אותו.</li><li>בדוק את הכללים עם <code>terraform test</code> ועם <code>expect_failures</code>.</li></ul>`
  }
},
{
  id: "tf-sg-rules", track: "terraform", level: 2, kind: "refactor", minutes: 20,
  title: { en: "Security group rules from a map, with a guard", he: "כללי security group מתוך map, עם הגנה" },
  why: { en: "Every new port was a copied block, until someone copied <code>0.0.0.0/0</code> into the SSH rule. Rules are data, so keep them as data and check them.", he: "כל port חדש היה בלוק מועתק, עד שמישהו העתיק <code>0.0.0.0/0</code> לכלל של SSH. כללים הם נתונים, אז שמור אותם כנתונים ובדוק אותם." },
  learn: {
    en: `<p>A <code>dynamic</code> block writes a nested block once for every item. The name after <code>dynamic</code> is the block to create, and also the name of the iterator:</p>
<pre>dynamic "attribute" {
  for_each = var.columns                 # { id = "S", created = "N" }
  content {
    name = attribute.key
    type = attribute.value
  }
}</pre>
<p>The other way is a separate resource for each rule, with <code>for_each</code> on the resource. For security groups that is <code>aws_vpc_security_group_ingress_rule</code>: one rule has one source, <code>cidr_ipv4</code> or <code>referenced_security_group_id</code>. If an item holds a list, first flatten it to one map entry per rule. Both ways pass here.</p>
<p>In a <code>validation</code>, <code>alltrue([for r in var.x : ...])</code> checks every item. In a condition <code>a || b</code> means "or" and <code>!a</code> means "not". <code>coalesce(a, b)</code> gives the first value that isn't null.</p>`,
    he: `<p>בלוק <code>dynamic</code> כותב בלוק מקונן פעם אחת לכל איבר. השם שאחרי <code>dynamic</code> הוא הבלוק שנוצר, וגם השם של ה-iterator:</p>
<pre>dynamic "attribute" {
  for_each = var.columns                 # { id = "S", created = "N" }
  content {
    name = attribute.key
    type = attribute.value
  }
}</pre>
<p>הדרך השנייה היא resource נפרד לכל כלל, עם <code>for_each</code> על ה-resource. ב-security group זה <code>aws_vpc_security_group_ingress_rule</code>: לכל כלל יש מקור אחד, <code>cidr_ipv4</code> או <code>referenced_security_group_id</code>. אם איבר מכיל רשימה, קודם משטחים אותה לרשומה אחת ב-map לכל כלל. שתי הדרכים עוברות כאן.</p>
<p>בתוך <code>validation</code>, הביטוי <code>alltrue([for r in var.x : ...])</code> בודק כל איבר. בתנאי, <code>a || b</code> פירושו "או" ו-<code>!a</code> פירושו "לא". הפונקציה <code>coalesce(a, b)</code> מחזירה את הערך הראשון שהוא לא null.</p>`
  },
  task: {
    en: `<p>Replace the copied <code>ingress</code> blocks with rules from <code>var.rules</code>. The type of the variable is ready.</p><ul><li>A rule opens the ports from <code>port</code> to <code>to_port</code> (or only <code>port</code>, when <code>to_port</code> isn't set), with <code>protocol</code>, for every address range in <code>cidrs</code> and for the security group <code>source_sg</code> if it is set. The key of the rule is its <code>description</code>.</li><li>Fill the default of <code>rules</code> so that exactly the same ports are open as today, with the same descriptions.</li><li>An empty map gives a security group without ingress rules. The egress stays.</li><li>The first plan doesn't replace the security group.</li><li>Two validations: <code>0.0.0.0/0</code> is allowed only in a rule that opens just port 80 or just port 443, and a rule needs at least one source (<code>cidrs</code> or <code>source_sg</code>).</li></ul>`,
    he: `<p>החלף את בלוקי ה-<code>ingress</code> המועתקים בכללים מתוך <code>var.rules</code>. הטיפוס של המשתנה כבר מוכן.</p><ul><li>כלל פותח את ה-port-ים מ-<code>port</code> עד <code>to_port</code> (או רק את <code>port</code>, אם <code>to_port</code> לא הוגדר), עם <code>protocol</code>, לכל טווח כתובות ב-<code>cidrs</code>, וגם ל-security group שב-<code>source_sg</code> אם הוא הוגדר. המפתח של הכלל הוא ה-<code>description</code> שלו.</li><li>מלא את ברירת המחדל של <code>rules</code> כך שייפתחו בדיוק אותם port-ים כמו היום, עם אותם תיאורים.</li><li>כשה-map ריק מקבלים security group בלי כללי ingress. ה-egress נשאר.</li><li>ה-plan הראשון לא מחליף (replace) את ה-security group.</li><li>שתי validation-ים: הטווח <code>0.0.0.0/0</code> מותר רק בכלל שפותח את port 80 בלבד או את port 443 בלבד, ולכל כלל צריך לפחות מקור אחד (<code>cidrs</code> או <code>source_sg</code>).</li></ul>`
  },
  files: { "main.tf": `terraform {
  required_providers {
    aws = {
      source = "hashicorp/aws"
    }
  }
}

resource "aws_vpc" "main" {
  cidr_block = "10.0.0.0/16"
}

resource "aws_security_group" "web" {
  name        = "web"
  description = "Public web servers"
  vpc_id      = aws_vpc.main.id

  ingress {
    description = "https"
    from_port   = 443
    to_port     = 443
    protocol    = "tcp"
    cidr_blocks = ["0.0.0.0/0"]
  }

  ingress {
    description = "ssh"
    from_port   = 22
    to_port     = 22
    protocol    = "tcp"
    cidr_blocks = ["10.0.0.0/16", "192.168.7.0/24"]
  }

  ingress {
    description = "metrics"
    from_port   = 9100
    to_port     = 9110
    protocol    = "tcp"
    cidr_blocks = ["10.0.9.0/24"]
  }

  egress {
    from_port   = 0
    to_port     = 0
    protocol    = "-1"
    cidr_blocks = ["0.0.0.0/0"]
  }
}
`, "variables.tf": `variable "rules" {
  description = "Ingress rules; the key is the description"
  type = map(object({
    port      = number
    to_port   = optional(number)
    protocol  = optional(string, "tcp")
    cidrs     = optional(list(string), [])
    source_sg = optional(string)
  }))
  default = {}
}
` },
  // what is deployed today
  before: { "main.tf": `terraform {
  required_providers {
    aws = {
      source = "hashicorp/aws"
    }
  }
}

resource "aws_vpc" "main" {
  cidr_block = "10.0.0.0/16"
}

resource "aws_security_group" "web" {
  name        = "web"
  description = "Public web servers"
  vpc_id      = aws_vpc.main.id

  ingress {
    description = "https"
    from_port   = 443
    to_port     = 443
    protocol    = "tcp"
    cidr_blocks = ["0.0.0.0/0"]
  }

  ingress {
    description = "ssh"
    from_port   = 22
    to_port     = 22
    protocol    = "tcp"
    cidr_blocks = ["10.0.0.0/16", "192.168.7.0/24"]
  }

  ingress {
    description = "metrics"
    from_port   = 9100
    to_port     = 9110
    protocol    = "tcp"
    cidr_blocks = ["10.0.9.0/24"]
  }

  egress {
    from_port   = 0
    to_port     = 0
    protocol    = "-1"
    cidr_blocks = ["0.0.0.0/0"]
  }
}
` },
  // helpers for the checks
  lib: { // what is open, whichever way it is written: one line per source
    open(T, r) {
      const all = T.planned(r), sg = T.planned(r, "aws_security_group.web"), out = [], add = (d, p, a, b, src) => out.push(`${d || "(no description)"}: ${p} ${a}-${b} from ${src}`);
      for (const i of sg.ingress || []) { for (const c of i.cidr_blocks || []) add(i.description, i.protocol, i.from_port, i.to_port, c); for (const s of i.security_groups || []) add(i.description, i.protocol, i.from_port, i.to_port, s); }
      for (const [a, x] of Object.entries(all)) if (a.startsWith("aws_vpc_security_group_ingress_rule.")) { T.eq(x.security_group_id, sg.id, `security_group_id of ${a}`); add(x.description, x.ip_protocol, x.from_port, x.to_port, x.cidr_ipv4 || x.referenced_security_group_id); }
      return out.sort();
    },
    today: ["https: tcp 443-443 from 0.0.0.0/0", "metrics: tcp 9100-9110 from 10.0.9.0/24", "ssh: tcp 22-22 from 10.0.0.0/16", "ssh: tcp 22-22 from 192.168.7.0/24"]
  },
  checks: [
    { t: { en: "Without a value, the same ports are open as today", he: "בלי לתת ערך, פתוחים אותם port-ים כמו היום" }, run: async (T) => { const r = T.valid(await T.apply({ vars: { rules: { only: { port: 8080, cidrs: ["10.0.0.0/8"] } } } })); T.eq(INFRA.katas.find(k => k.id === "tf-sg-rules").lib.open(T, r), ["only: tcp 8080-8080 from 10.0.0.0/8"], "open ports with one rule in var.rules"); T.eq(INFRA.katas.find(k => k.id === "tf-sg-rules").lib.open(T, T.valid(await T.apply())), INFRA.katas.find(k => k.id === "tf-sg-rules").lib.today, "open ports with the default rules"); } },
    { t: { en: "The first plan doesn't replace the security group", he: "ה-plan הראשון לא מחליף את ה-security group" }, run: async (T) => { T.ok(/var\.rules/.test(T.code("main.tf")), "main.tf doesn't use var.rules yet"); const b = await T.tf("apply", { files: INFRA.katas.find(k => k.id === "tf-sg-rules").before }), c = T.changes(T.valid(await T.plan({ state: b.state, cloud: b.cloud }))).filter(x => /delete/.test(x.act)); T.ok(!c.length, "the plan destroys: " + c.map(x => `${x.addr} (${x.act})`).join(", ")); } },
    { t: { en: "Ranges, other protocols and a source security group work", he: "טווחים, פרוטוקולים אחרים ו-security group כמקור עובדים" }, run: async (T) => { const r = T.valid(await T.apply({ vars: { rules: { dns: { port: 53, protocol: "udp", cidrs: ["10.1.0.0/16", "10.2.0.0/16"] }, app: { port: 8000, to_port: 8010, source_sg: "sg-0aaa" }, http: { port: 80, to_port: 80, cidrs: ["0.0.0.0/0"] }, mixed: { port: 5432, cidrs: ["10.3.0.0/16"], source_sg: "sg-0bbb" } } } })); T.eq(INFRA.katas.find(k => k.id === "tf-sg-rules").lib.open(T, r), ["app: tcp 8000-8010 from sg-0aaa", "dns: udp 53-53 from 10.1.0.0/16", "dns: udp 53-53 from 10.2.0.0/16", "http: tcp 80-80 from 0.0.0.0/0", "mixed: tcp 5432-5432 from 10.3.0.0/16", "mixed: tcp 5432-5432 from sg-0bbb"], "open ports"); } },
    { t: { en: "An empty map closes everything, and the egress stays", he: "כשה-map ריק הכול סגור, וה-egress נשאר" }, run: async (T) => { const r = T.valid(await T.apply({ vars: { rules: {} } })); T.eq(INFRA.katas.find(k => k.id === "tf-sg-rules").lib.open(T, r), [], "open ports"); const e = T.planned(r, "aws_security_group.web").egress || []; T.eq(e.map(x => [x.protocol, x.cidr_blocks]), [["-1", ["0.0.0.0/0"]]], "egress"); } },
    { t: { en: "The world can only reach port 80 or 443", he: "העולם יכול להגיע רק ל-port 80 או 443" }, run: async (T) => { const p = (x) => T.plan({ vars: { rules: { x } } }), re = /Invalid value for (input )?variable/; T.valid(await p({ port: 443, cidrs: ["10.0.0.0/8", "0.0.0.0/0"] })); for (const [x, w] of [[{ port: 22, cidrs: ["0.0.0.0/0"] }, "port 22 open to 0.0.0.0/0"], [{ port: 22, cidrs: ["10.0.0.0/8", "0.0.0.0/0"] }, "port 22 with 0.0.0.0/0 as the second range"], [{ port: 80, to_port: 443, cidrs: ["0.0.0.0/0"] }, "ports 80 to 443 open to 0.0.0.0/0"]]) T.invalid(await p(x), re, w); } },
    { t: { en: "A rule without a source is rejected", he: "כלל בלי מקור נדחה" }, run: async (T) => { T.invalid(await T.plan({ vars: { rules: { x: { port: 8080 } } } }), /Invalid value for (input )?variable/, "a rule without cidrs and source_sg"); } }
  ],
  solution: { "main.tf": `terraform {
  required_providers {
    aws = {
      source = "hashicorp/aws"
    }
  }
}

resource "aws_vpc" "main" {
  cidr_block = "10.0.0.0/16"
}

resource "aws_security_group" "web" {
  name        = "web"
  description = "Public web servers"
  vpc_id      = aws_vpc.main.id

  dynamic "ingress" {
    for_each = var.rules
    content {
      description     = ingress.key
      from_port       = ingress.value.port
      to_port         = coalesce(ingress.value.to_port, ingress.value.port)
      protocol        = ingress.value.protocol
      cidr_blocks     = ingress.value.cidrs
      security_groups = ingress.value.source_sg == null ? [] : [ingress.value.source_sg]
    }
  }

  egress {
    from_port   = 0
    to_port     = 0
    protocol    = "-1"
    cidr_blocks = ["0.0.0.0/0"]
  }
}
`, "variables.tf": `variable "rules" {
  description = "Ingress rules; the key is the description"
  type = map(object({
    port      = number
    to_port   = optional(number)
    protocol  = optional(string, "tcp")
    cidrs     = optional(list(string), [])
    source_sg = optional(string)
  }))
  default = {
    https   = { port = 443, cidrs = ["0.0.0.0/0"] }
    ssh     = { port = 22, cidrs = ["10.0.0.0/16", "192.168.7.0/24"] }
    metrics = { port = 9100, to_port = 9110, cidrs = ["10.0.9.0/24"] }
  }

  validation {
    condition = alltrue([
      for r in var.rules : !contains(r.cidrs, "0.0.0.0/0") || (contains([80, 443], r.port) && coalesce(r.to_port, r.port) == r.port)
    ])
    error_message = "Only a rule for port 80 or port 443 alone can be open to 0.0.0.0/0."
  }

  validation {
    condition     = alltrue([for r in var.rules : length(r.cidrs) > 0 || r.source_sg != null])
    error_message = "Every rule needs cidrs or source_sg."
  }
}
` },
  hints: [
    { en: `Use <code>dynamic "ingress"</code> with <code>for_each = var.rules</code>. Inside <code>content</code> the key is <code>ingress.key</code> and the port is <code>ingress.value.port</code>.`, he: `השתמש ב-<code>dynamic "ingress"</code> עם <code>for_each = var.rules</code>. בתוך <code>content</code> המפתח הוא <code>ingress.key</code> וה-port הוא <code>ingress.value.port</code>.` },
    { en: `<code>to_port = coalesce(ingress.value.to_port, ingress.value.port)</code>. The source group is a list of zero or one: <code>x == null ? [] : [x]</code>.`, he: `כתוב <code>to_port = coalesce(ingress.value.to_port, ingress.value.port)</code>. ה-security group של המקור הוא רשימה של אפס או אחד: <code>x == null ? [] : [x]</code>.` },
    { en: `The guard reads "either it isn't open to the world, or it is one allowed port": <code>!contains(r.cidrs, "0.0.0.0/0") || (...)</code>. Don't forget <code>to_port</code>.`, he: `ההגנה אומרת "או שהכלל לא פתוח לעולם, או שהוא port מותר אחד": <code>!contains(r.cidrs, "0.0.0.0/0") || (...)</code>. אל תשכח את <code>to_port</code>.` }
  ],
  after: {
    en: `<ul><li>In new code AWS and HashiCorp recommend one <code>aws_vpc_security_group_ingress_rule</code> per rule. Each rule has its own id, its own tags and its own line in the plan.</li><li>Never mix the two ways on one group. The inline blocks think they own all the rules and delete the separate ones, and every apply flips them.</li><li>Changing the <code>name</code> or <code>description</code> of a security group replaces it. The description of a rule can be updated in place.</li><li>The guard misses <code>0.0.0.0/1</code> plus <code>128.0.0.0/1</code>, and <code>::/0</code> if you add IPv6. Keep a scanner such as Checkov or Trivy in the pipeline as well.</li></ul>`,
    he: `<ul><li>בקוד חדש, AWS ו-HashiCorp ממליצים על <code>aws_vpc_security_group_ingress_rule</code> אחד לכל כלל. לכל כלל יש מזהה משלו, תגיות משלו ושורה משלו ב-plan.</li><li>אף פעם אל תערבב את שתי הדרכים באותו security group. הבלוקים הפנימיים חושבים שכל הכללים שלהם ומוחקים את הנפרדים, וכל apply הופך את המצב.</li><li>שינוי של <code>name</code> או <code>description</code> ב-security group מחליף אותו. את התיאור של כלל בודד אפשר לעדכן במקום.</li><li>ההגנה מפספסת את <code>0.0.0.0/1</code> יחד עם <code>128.0.0.0/1</code>, וגם את <code>::/0</code> אם תוסיף IPv6. השאר ב-pipeline גם סורק כמו Checkov או Trivy.</li></ul>`
  }
},
{
  id: "tf-iam-least-privilege", track: "terraform", level: 2, kind: "fix", minutes: 20,
  title: { en: "From s3:* to least privilege", he: "מ-s3:* להרשאות המינימום" },
  why: { en: `The upload service has <code>s3:*</code> on everything "for now". One bug in it, and an attacker reads every bucket in the account.`, he: `לשירות ההעלאות יש <code>s3:*</code> על הכול, "בינתיים". באג אחד בו, ותוקף קורא כל bucket בחשבון.` },
  learn: {
    en: `<p>A role has two sides: the <b>trust policy</b> says who can become the role, and the <b>permission policies</b> say what the role can do. Write both with the data source <code>aws_iam_policy_document</code>. Terraform then checks the structure, and you can use references:</p>
<pre>data "aws_iam_policy_document" "reports" {
  statement {
    sid       = "ReadReports"
    actions   = ["dynamodb:GetItem", "dynamodb:Query"]
    resources = [aws_dynamodb_table.reports.arn]

    condition {
      test     = "StringLike"
      variable = "dynamodb:LeadingKeys"
      values   = ["public#*"]
    }
  }
}</pre>
<p>Use it as <code>data.aws_iam_policy_document.reports.json</code>. In a trust policy the statement has <code>principals { type = "Service", identifiers = [...] }</code> and no resources.</p>
<p>S3 has two levels. Actions on objects (<code>s3:GetObject</code>, <code>s3:PutObject</code>) need the ARN of the objects: <code>arn:aws:s3:::bucket/path/*</code>. <code>s3:ListBucket</code> needs the ARN of the bucket itself, and you limit the folder with a condition on <code>s3:prefix</code>.</p>`,
    he: `<p>ל-role יש שני צדדים: <b>trust policy</b> אומר מי יכול להפוך ל-role, ו-<b>permission policies</b> אומרים מה ה-role יכול לעשות. כתוב את שניהם עם ה-data source בשם <code>aws_iam_policy_document</code>. כך Terraform בודק את המבנה, ואפשר להשתמש ב-references:</p>
<pre>data "aws_iam_policy_document" "reports" {
  statement {
    sid       = "ReadReports"
    actions   = ["dynamodb:GetItem", "dynamodb:Query"]
    resources = [aws_dynamodb_table.reports.arn]

    condition {
      test     = "StringLike"
      variable = "dynamodb:LeadingKeys"
      values   = ["public#*"]
    }
  }
}</pre>
<p>קוראים אותו עם <code>data.aws_iam_policy_document.reports.json</code>. ב-trust policy יש ל-statement בלוק <code>principals { type = "Service", identifiers = [...] }</code>, ואין resources.</p>
<p>ב-S3 יש שתי רמות. פעולות על אובייקטים (<code>s3:GetObject</code>, <code>s3:PutObject</code>) צריכות את ה-ARN של האובייקטים: <code>arn:aws:s3:::bucket/path/*</code>. הפעולה <code>s3:ListBucket</code> צריכה את ה-ARN של ה-bucket עצמו, ואת התיקייה מגבילים עם תנאי על <code>s3:prefix</code>.</p>`
  },
  task: {
    en: `<p>Fix the role <code>aws_iam_role.uploader</code>. It can do exactly this:</p><ul><li>only ECS tasks can assume it: the service <code>ecs-tasks.amazonaws.com</code>, with <code>sts:AssumeRole</code>;</li><li>read and write objects under <code>uploads/</code> in the bucket (<code>s3:GetObject</code> and <code>s3:PutObject</code>);</li><li>list the bucket, only with a prefix that starts with <code>uploads/</code>;</li><li>send messages to the queue <code>aws_sqs_queue.jobs</code> (<code>sqs:SendMessage</code>).</li></ul><p>Everything else is denied: other actions, folders, buckets and queues. The ARNs come from references, so another <code>name</code> still works. The checks send requests to a small IAM simulator, so <code>jsonencode</code>, one policy or several are all fine.</p>`,
    he: `<p>תקן את ה-role בשם <code>aws_iam_role.uploader</code>. מותר לו בדיוק זה:</p><ul><li>רק ECS tasks יכולים לקבל אותו: השירות <code>ecs-tasks.amazonaws.com</code>, עם <code>sts:AssumeRole</code>.</li><li>לקרוא ולכתוב אובייקטים מתחת ל-<code>uploads/</code> ב-bucket (<code>s3:GetObject</code> ו-<code>s3:PutObject</code>).</li><li>להציג את תוכן ה-bucket, רק עם prefix שמתחיל ב-<code>uploads/</code>.</li><li>לשלוח הודעות לתור <code>aws_sqs_queue.jobs</code> (<code>sqs:SendMessage</code>).</li></ul><p>כל השאר חסום: פעולות אחרות, תיקיות, bucket-ים ותורים. ה-ARN-ים מגיעים מ-references, כך שגם <code>name</code> אחר עובד. הבדיקות שולחות בקשות לסימולטור IAM קטן, ולכן גם <code>jsonencode</code>, policy אחד או כמה, הכול בסדר.</p>`
  },
  files: { "main.tf": `terraform {
  required_providers {
    aws = {
      source = "hashicorp/aws"
    }
  }
}

variable "name" {
  type    = string
  default = "acme"
}

resource "aws_s3_bucket" "files" {
  bucket = "\${var.name}-files"
}

resource "aws_sqs_queue" "jobs" {
  name = "\${var.name}-jobs"
}

data "aws_iam_policy_document" "trust" {
  statement {
    actions = ["sts:AssumeRole"]
    principals {
      type        = "AWS"
      identifiers = ["*"]
    }
  }
}

resource "aws_iam_role" "uploader" {
  name               = "\${var.name}-uploader"
  assume_role_policy = data.aws_iam_policy_document.trust.json
}

data "aws_iam_policy_document" "uploader" {
  statement {
    actions   = ["s3:*", "sqs:*"]
    resources = ["*"]
  }
}

resource "aws_iam_role_policy" "uploader" {
  name   = "uploader"
  role   = aws_iam_role.uploader.id
  policy = data.aws_iam_policy_document.uploader.json
}
` },
  // helpers for the checks
  lib: { // a small IAM simulator
    list: (x) => x == null ? [] : Array.isArray(x) ? x : [x],
    like: (pat, s) => new RegExp("^" + String(pat).replace(/[.+^${}()|[\]\\]/g, "\\$&").replace(/\*/g, "[\\s\\S]*").replace(/\?/g, ".") + "$").test(s),
    async load(T) { // the statements that apply to the role, for name=other
      const L = INFRA.katas.find(k => k.id === "tf-iam-least-privilege").lib, r = T.valid(await T.apply({ vars: { name: "other" } })), all = T.planned(r), role = T.planned(r, "aws_iam_role.uploader"), docs = [], mine = (x) => [role.id, role.name].includes(x.role);
      for (const [a, x] of Object.entries(all)) {
        if (a.startsWith("aws_iam_role_policy.") && mine(x)) docs.push(x.policy);
        if (a.startsWith("aws_iam_role_policy_attachment.") && mine(x)) { const p = Object.values(all).find(y => y.policy && y.arn === x.policy_arn); if (!p) T.fail(`${a} attaches ${x.policy_arn}, a policy that is not in this code`); docs.push(p.policy); }
      }
      if (!docs.length) T.fail("the role has no permission policy"); const parse = (s) => { try { return L.list(JSON.parse(s).Statement); } catch (e) { T.fail("a policy is not valid JSON: " + e.message); } };
      return { trust: parse(role.assume_role_policy), st: docs.flatMap(parse) };
    },
    can(T, st, action, resource, ctx) {
      const L = INFRA.katas.find(k => k.id === "tf-iam-least-privilege").lib, hit = (s) => {
        if (s.NotAction || s.NotResource) T.fail("NotAction and NotResource are not supported by this simulator");
        if (!L.list(s.Action).some(a => L.like(String(a).toLowerCase(), action.toLowerCase())) || !L.list(s.Resource).some(x => L.like(x, resource))) return false;
        return Object.entries(s.Condition || {}).every(([op, m]) => Object.entries(m).every(([k, vals]) => { const o = op.replace(/^ForAnyValue:/, ""), v = Object.entries(ctx || {}).find(([c]) => c.toLowerCase() === k.toLowerCase()); if (!/^String(Equals|Like)(IfExists)?$/.test(o)) T.fail(`the condition ${op} is not supported by this simulator: use StringLike or StringEquals`); if (!v) return /IfExists$/.test(o); return L.list(vals).some(x => /Like/.test(o) ? L.like(x, v[1]) : x === v[1]); }));
      };
      const m = st.filter(hit); return m.some(s => s.Effect === "Allow") && !m.some(s => s.Effect === "Deny");
    },
    async ask(T, want, reqs) { const { st } = await INFRA.katas.find(k => k.id === "tf-iam-least-privilege").lib.load(T), bad = reqs.filter(([a, r, c]) => INFRA.katas.find(k => k.id === "tf-iam-least-privilege").lib.can(T, st, a, r, c) !== want); T.ok(!bad.length, (want ? "denied, but the service needs it:\n" : "allowed, but must be denied:\n") + bad.map(([a, r, c]) => `  ${a} on ${r}${c ? " with " + JSON.stringify(c) : ""}`).join("\n")); }
  },
  preview: { cmd: "terraform apply, then aws iam get-role and get-role-policy", run: async (T) => { const r = await T.apply(); if (T.errors(r).length) return r.text; const x = T.planned(r), f = (s) => JSON.stringify(JSON.parse(s), null, 2); return Object.entries(x).filter(([, v]) => v.assume_role_policy || (v.policy && v.policy[0] === "{")).map(([a, v]) => `# ${a}\n${f(v.assume_role_policy || v.policy)}`).join("\n\n"); } },
  checks: [
    { t: { en: "Only ECS tasks can assume the role", he: "רק ECS tasks יכולים לקבל את ה-role" }, run: async (T) => { const { trust } = await INFRA.katas.find(k => k.id === "tf-iam-least-privilege").lib.load(T), who = trust.filter(s => s.Effect === "Allow").flatMap(s => typeof s.Principal === "string" ? ["AWS " + s.Principal] : Object.entries(s.Principal || {}).flatMap(([k, v]) => INFRA.katas.find(k => k.id === "tf-iam-least-privilege").lib.list(v).map(x => k + " " + x))); T.eq([...new Set(who)], ["Service ecs-tasks.amazonaws.com"], "who can assume the role"); T.eq([...new Set(trust.flatMap(s => INFRA.katas.find(k => k.id === "tf-iam-least-privilege").lib.list(s.Action)))], ["sts:AssumeRole"], "actions in the trust policy"); } },
    { t: { en: "The service can do its work", he: "השירות יכול לעשות את העבודה שלו" }, run: async (T) => INFRA.katas.find(k => k.id === "tf-iam-least-privilege").lib.ask(T, true, [["s3:GetObject", "arn:aws:s3:::other-files/uploads/a.png"], ["s3:PutObject", "arn:aws:s3:::other-files/uploads/2026/b.png"], ["s3:ListBucket", "arn:aws:s3:::other-files", { "s3:prefix": "uploads/" }], ["s3:ListBucket", "arn:aws:s3:::other-files", { "s3:prefix": "uploads/2026/" }], ["sqs:SendMessage", "arn:aws:sqs:eu-west-1:123456789012:other-jobs"]]) },
    { t: { en: "No other action is allowed", he: "שום פעולה אחרת לא מותרת" }, run: async (T) => INFRA.katas.find(k => k.id === "tf-iam-least-privilege").lib.ask(T, false, [["s3:DeleteObject", "arn:aws:s3:::other-files/uploads/a.png"], ["s3:PutObjectAcl", "arn:aws:s3:::other-files/uploads/a.png"], ["s3:GetObjectVersion", "arn:aws:s3:::other-files/uploads/a.png"], ["s3:PutBucketPolicy", "arn:aws:s3:::other-files"], ["s3:DeleteBucket", "arn:aws:s3:::other-files"], ["sqs:ReceiveMessage", "arn:aws:sqs:eu-west-1:123456789012:other-jobs"], ["sqs:PurgeQueue", "arn:aws:sqs:eu-west-1:123456789012:other-jobs"], ["iam:PassRole", "arn:aws:iam::123456789012:role/admin"]]) },
    { t: { en: "No other folder, bucket or queue is reachable", he: "אין גישה לתיקייה, bucket או תור אחרים" }, run: async (T) => INFRA.katas.find(k => k.id === "tf-iam-least-privilege").lib.ask(T, false, [["s3:GetObject", "arn:aws:s3:::other-files/private/a.png"], ["s3:GetObject", "arn:aws:s3:::other-files/uploads-old/a.png"], ["s3:PutObject", "arn:aws:s3:::payroll/uploads/a.png"], ["s3:GetObject", "arn:aws:s3:::other-files-backup/uploads/a.png"], ["sqs:SendMessage", "arn:aws:sqs:eu-west-1:123456789012:other-jobs-dlq"], ["sqs:SendMessage", "arn:aws:sqs:eu-west-1:123456789012:billing"]]) },
    { t: { en: "Listing works only under <code>uploads/</code>", he: "הצגת רשימה עובדת רק מתחת ל-<code>uploads/</code>" }, run: async (T) => INFRA.katas.find(k => k.id === "tf-iam-least-privilege").lib.ask(T, false, [["s3:ListBucket", "arn:aws:s3:::other-files"], ["s3:ListBucket", "arn:aws:s3:::other-files", { "s3:prefix": "" }], ["s3:ListBucket", "arn:aws:s3:::other-files", { "s3:prefix": "private/" }], ["s3:ListBucket", "arn:aws:s3:::payroll", { "s3:prefix": "uploads/" }]]) }
  ],
  solution: { "main.tf": `terraform {
  required_providers {
    aws = {
      source = "hashicorp/aws"
    }
  }
}

variable "name" {
  type    = string
  default = "acme"
}

resource "aws_s3_bucket" "files" {
  bucket = "\${var.name}-files"
}

resource "aws_sqs_queue" "jobs" {
  name = "\${var.name}-jobs"
}

data "aws_iam_policy_document" "trust" {
  statement {
    actions = ["sts:AssumeRole"]
    principals {
      type        = "Service"
      identifiers = ["ecs-tasks.amazonaws.com"]
    }
  }
}

resource "aws_iam_role" "uploader" {
  name               = "\${var.name}-uploader"
  assume_role_policy = data.aws_iam_policy_document.trust.json
}

data "aws_iam_policy_document" "uploader" {
  statement {
    sid       = "ReadAndWriteUploads"
    actions   = ["s3:GetObject", "s3:PutObject"]
    resources = ["\${aws_s3_bucket.files.arn}/uploads/*"]
  }

  statement {
    sid       = "ListUploads"
    actions   = ["s3:ListBucket"]
    resources = [aws_s3_bucket.files.arn]

    condition {
      test     = "StringLike"
      variable = "s3:prefix"
      values   = ["uploads/*"]
    }
  }

  statement {
    sid       = "SendJobs"
    actions   = ["sqs:SendMessage"]
    resources = [aws_sqs_queue.jobs.arn]
  }
}

resource "aws_iam_role_policy" "uploader" {
  name   = "uploader"
  role   = aws_iam_role.uploader.id
  policy = data.aws_iam_policy_document.uploader.json
}
` },
  hints: [
    { en: `You need three statements, because the objects, the bucket and the queue are three different resources.`, he: `צריך שלושה statement-ים, כי האובייקטים, ה-bucket והתור הם שלושה משאבים שונים.` },
    { en: `The objects are <code>"\${aws_s3_bucket.files.arn}/uploads/*"</code>. The slash before the star keeps <code>uploads-old/</code> out.`, he: `האובייקטים הם <code>"\${aws_s3_bucket.files.arn}/uploads/*"</code>. הלוכסן שלפני הכוכבית משאיר את <code>uploads-old/</code> בחוץ.` },
    { en: `The list statement is on <code>aws_s3_bucket.files.arn</code>, with <code>condition { test = "StringLike", variable = "s3:prefix", values = ["uploads/*"] }</code>, one argument per line.`, he: `ה-statement של הרשימה הוא על <code>aws_s3_bucket.files.arn</code>, עם <code>condition</code> שיש בו <code>test = "StringLike"</code>, <code>variable = "s3:prefix"</code> ו-<code>values = ["uploads/*"]</code>, כל אחד בשורה משלו.` }
  ],
  lessons: ["cloud-aws-iam-deep"],
  after: {
    en: `<ul><li>Without <code>s3:ListBucket</code>, reading an object that doesn't exist returns 403 and not 404. Many hours were lost on that "permission problem".</li><li>If the bucket or the queue uses your own KMS key, the role also needs <code>kms:Decrypt</code> and <code>kms:GenerateDataKey</code> on that key.</li><li>In the trust policy of a service role, add a condition on <code>aws:SourceAccount</code> or <code>aws:SourceArn</code>. It stops the confused deputy problem.</li><li>IAM Access Analyzer can write a first policy from the CloudTrail history of the role, and check your policy for mistakes in the pipeline.</li><li><code>aws_iam_role_policy</code> only adds its own policy. A policy that was attached by hand stays, and Terraform doesn't see it.</li></ul>`,
    he: `<ul><li>בלי <code>s3:ListBucket</code>, קריאה של אובייקט שלא קיים מחזירה 403 ולא 404. הרבה שעות הלכו לאיבוד על "בעיית ההרשאות" הזאת.</li><li>אם ה-bucket או התור משתמשים במפתח KMS משלך, ה-role צריך גם <code>kms:Decrypt</code> ו-<code>kms:GenerateDataKey</code> על המפתח הזה.</li><li>ב-trust policy של role לשירות, הוסף תנאי על <code>aws:SourceAccount</code> או <code>aws:SourceArn</code>. זה חוסם את בעיית ה-confused deputy.</li><li>הכלי IAM Access Analyzer יודע לכתוב policy ראשון מתוך היסטוריית CloudTrail של ה-role, ולבדוק ב-pipeline שאין טעויות ב-policy שלך.</li><li>המשאב <code>aws_iam_role_policy</code> רק מוסיף את ה-policy שלו. אם מישהו חיבר policy ידנית הוא נשאר, ו-Terraform לא רואה אותו.</li></ul>`
  }
},
{
  id: "tf-count-to-foreach", track: "terraform", level: 3, kind: "refactor", minutes: 20,
  title: { en: "From count to for_each without destroying a bucket", he: "מעבר מ-count ל-for_each בלי להשמיד bucket" },
  why: { en: "Someone removes the first name from the list, and the plan wants to destroy and recreate every bucket after it. The buckets hold data.", he: "מישהו מוחק את השם הראשון מהרשימה, וה-plan רוצה להשמיד וליצור מחדש כל bucket שאחריו. וב-bucket-ים יש נתונים." },
  learn: {
    en: `<p><code>count</code> gives resources a <b>number</b> as their address: <code>aws_s3_bucket.b[0]</code>. Remove the first element and every later one gets a new number, so Terraform sees other buckets. <code>for_each</code> uses a <b>key</b> that doesn't move: <code>aws_s3_bucket.b["logs"]</code>.</p>
<p>Changing one to the other changes every address. A <code>moved</code> block tells Terraform that it is the same object under a new address:</p>
<pre>moved {
  from = aws_s3_bucket.b[0]
  to   = aws_s3_bucket.b["logs"]
}</pre>
<p>The next plan prints <code>has moved to</code> with 0 to add and 0 to destroy. The block is reviewed in the pull request and works in every environment, unlike <code>terraform state mv</code> on one laptop.</p>`,
    he: `<p>עם <code>count</code> הכתובת של כל resource היא <b>מספר</b>: <code>aws_s3_bucket.b[0]</code>. אם מוחקים את האיבר הראשון, כל הבאים אחריו מקבלים מספר חדש, ו-Terraform רואה bucket-ים אחרים. עם <code>for_each</code> הכתובת היא <b>מפתח</b> שלא זז: <code>aws_s3_bucket.b["logs"]</code>.</p>
<p>המעבר מאחד לשני משנה את כל הכתובות. בלוק <code>moved</code> אומר ל-Terraform שזה אותו אובייקט בכתובת חדשה:</p>
<pre>moved {
  from = aws_s3_bucket.b[0]
  to   = aws_s3_bucket.b["logs"]
}</pre>
<p>ב-plan הבא רואים <code>has moved to</code>, עם 0 להוספה ו-0 להשמדה. הבלוק עובר review ב-pull request ועובד בכל הסביבות, בניגוד ל-<code>terraform state mv</code> שמריצים ממחשב אחד.</p>`
  },
  task: {
    en: `<p>The state already has three buckets made with <code>count</code>. Change <code>main.tf</code>:</p><ul><li>use <code>for_each</code>, keyed by the short name;</li><li>the first plan creates, changes and destroys nothing;</li><li>afterwards, removing any name from <code>names</code> touches only that bucket;</li><li>the output <code>arns</code> becomes a map from short name to ARN.</li></ul>`,
    he: `<p>ב-state כבר יש שלושה bucket-ים שנוצרו עם <code>count</code>. שנה את <code>main.tf</code>:</p><ul><li>השתמש ב-<code>for_each</code>, כשהמפתח הוא השם הקצר.</li><li>ה-plan הראשון לא יוצר, לא משנה ולא משמיד כלום.</li><li>אחרי זה, מחיקה של שם כלשהו מ-<code>names</code> נוגעת רק ב-bucket הזה.</li><li>ה-output בשם <code>arns</code> הופך ל-map משם קצר אל ARN.</li></ul>`
  },
  files: { "main.tf": `terraform {
  required_providers {
    aws = {
      source = "hashicorp/aws"
    }
  }
}

variable "names" {
  type    = list(string)
  default = ["logs", "media", "backups"]
}

resource "aws_s3_bucket" "b" {
  count  = length(var.names)
  bucket = "acme-\${var.names[count.index]}"
}

output "arns" {
  value = aws_s3_bucket.b[*].arn
}
` },
  // what is deployed today
  before: { "main.tf": `terraform {
  required_providers {
    aws = {
      source = "hashicorp/aws"
    }
  }
}
resource "aws_s3_bucket" "b" {
  count  = 3
  bucket = "acme-\${["logs", "media", "backups"][count.index]}"
}
` },
  preview: { cmd: "terraform plan", run: async (T) => { const b = await T.tf("apply", { files: INFRA.katas.find(k => k.id === "tf-count-to-foreach").before }); return (await T.plan({ state: b.state, cloud: b.cloud })).text; } },
  checks: [
    { t: { en: "The plan moves the three buckets and changes nothing", he: "ה-plan מעביר את שלושת ה-bucket-ים ולא משנה כלום" }, run: async (T) => { const b = await T.tf("apply", { files: INFRA.katas.find(k => k.id === "tf-count-to-foreach").before }), p = T.valid(await T.plan({ state: b.state, cloud: b.cloud })), c = T.changes(p); const real = c.filter(x => x.act !== "no-op"); T.ok(!real.length, "the plan is not empty: " + real.map(x => `${x.addr} (${x.act})`).join(", ")); T.eq(c.map(x => `${x.from} -> ${x.addr}`).sort(), ['aws_s3_bucket.b[0] -> aws_s3_bucket.b["logs"]', 'aws_s3_bucket.b[1] -> aws_s3_bucket.b["media"]', 'aws_s3_bucket.b[2] -> aws_s3_bucket.b["backups"]'], "moves"); } },
    { t: { en: "Removing the first name destroys one bucket and leaves the others alone", he: "מחיקת השם הראשון משמידה bucket אחד ולא נוגעת באחרים" }, run: async (T) => { const a = T.valid(await T.apply()), c = T.changes(T.valid(await T.plan({ state: a.state, cloud: a.cloud, vars: { names: '["media","backups"]' } }))); T.eq(c.map(x => `${x.addr} ${x.act}`), ['aws_s3_bucket.b["logs"] delete'], "changes"); } },
    { t: { en: "<code>arns</code> is a map by short name", he: "<code>arns</code> הוא map לפי השם הקצר" }, run: async (T) => { T.eq(T.outputs(T.valid(await T.apply())).arns, { logs: "arn:aws:s3:::acme-logs", media: "arn:aws:s3:::acme-media", backups: "arn:aws:s3:::acme-backups" }, "arns"); } }
  ],
  solution: { "main.tf": `terraform {
  required_providers {
    aws = {
      source = "hashicorp/aws"
    }
  }
}

variable "names" {
  type    = set(string)
  default = ["logs", "media", "backups"]
}

moved {
  from = aws_s3_bucket.b[0]
  to   = aws_s3_bucket.b["logs"]
}

moved {
  from = aws_s3_bucket.b[1]
  to   = aws_s3_bucket.b["media"]
}

moved {
  from = aws_s3_bucket.b[2]
  to   = aws_s3_bucket.b["backups"]
}

resource "aws_s3_bucket" "b" {
  for_each = var.names
  bucket   = "acme-\${each.key}"
}

output "arns" {
  value = { for name, b in aws_s3_bucket.b : name => b.arn }
}
` },
  hints: [
    { en: `<code>for_each</code> takes a set or a map, not a list: change the variable's type to <code>set(string)</code>, or use <code>toset(var.names)</code>.`, he: `המאפיין <code>for_each</code> מקבל set או map, לא list: שנה את הטיפוס של המשתנה ל-<code>set(string)</code>, או השתמש ב-<code>toset(var.names)</code>.` },
    { en: `Three <code>moved</code> blocks, and <code>{ for name, b in aws_s3_bucket.b : name => b.arn }</code> for the output.`, he: `צריך שלושה בלוקים של <code>moved</code>, ובשביל ה-output את הביטוי <code>{ for name, b in aws_s3_bucket.b : name => b.arn }</code>.` }
  ],
  after: {
    en: `<ul><li>The keys of <code>for_each</code> must be known at plan time. A key made from a new resource's id fails with "Invalid for_each argument".</li><li>Keep the <code>moved</code> blocks until every environment has applied them. In a shared module keep them for good.</li><li>For data you can't lose, add <code>prevent_destroy</code> as well: it stops the plan when someone gets this wrong.</li><li><code>count</code> is still right for "one or none": <code>count = var.enabled ? 1 : 0</code>.</li></ul>`,
    he: `<ul><li>המפתחות של <code>for_each</code> חייבים להיות ידועים כבר ב-plan. מפתח שנבנה מה-id של resource חדש נכשל עם השגיאה <code>Invalid for_each argument</code>.</li><li>השאר את בלוקי ה-<code>moved</code> עד שכל הסביבות עשו apply. ב-module משותף השאר אותם לתמיד.</li><li>לנתונים שאסור לאבד הוסף גם <code>prevent_destroy</code>: הוא עוצר את ה-plan כשמישהו טועה בזה.</li><li>המאפיין <code>count</code> עדיין מתאים ל"אחד או אפס": <code>count = var.enabled ? 1 : 0</code>.</li></ul>`
  }
},
{
  id: "tf-import-existing", track: "terraform", level: 3, kind: "write", minutes: 25,
  title: { en: "Adopt resources that were made by hand", he: "לאמץ משאבים שנוצרו ביד" },
  why: { en: "A bucket and three queues were created in the console two years ago, and production uses them. Now they must be in the code, without a second of downtime.", he: "bucket אחד ושלושה תורים נוצרו ב-console לפני שנתיים, ו-production משתמש בהם. עכשיו הם צריכים להיות בקוד, בלי שנייה אחת של downtime." },
  learn: {
    en: `<p>An <code>import</code> block connects a resource in the code to an object that already exists. You write the resource, and the next plan says "will be imported":</p>
<pre>import {
  to = aws_sns_topic.alerts
  id = "arn:aws:sns:eu-west-1:123456789012:alerts"   # every type has its own kind of id
}

resource "aws_sns_topic" "alerts" {
  name = "alerts"
}</pre>
<p>With <code>for_each</code> one block imports many (Terraform 1.7): <code>to = aws_sns_topic.t[each.key]</code> and <code>id = each.value</code>.</p>
<p><b>The goal is a plan with 0 to add, 0 to change and 0 to destroy.</b> A change in the plan means that your code is different from the real object: an apply would "fix" production to match your mistake. An add means that you forgot an import. Work on the code until only the imports are left.</p>
<p>A resource can't refer to itself, and that includes other keys of the same <code>for_each</code>.</p>`,
    he: `<p>בלוק <code>import</code> מחבר resource שבקוד לאובייקט שכבר קיים. כותבים את ה-resource, וב-plan הבא רואים "will be imported":</p>
<pre>import {
  to = aws_sns_topic.alerts
  id = "arn:aws:sns:eu-west-1:123456789012:alerts"   # every type has its own kind of id
}

resource "aws_sns_topic" "alerts" {
  name = "alerts"
}</pre>
<p>עם <code>for_each</code> בלוק אחד מייבא הרבה (מגרסה 1.7 של Terraform): <code>to = aws_sns_topic.t[each.key]</code> ו-<code>id = each.value</code>.</p>
<p><b>המטרה היא plan עם 0 להוספה, 0 לשינוי ו-0 להשמדה.</b> שינוי ב-plan אומר שהקוד שלך שונה מהאובייקט האמיתי: ה-apply "יתקן" את production לפי הטעות שלך. הוספה אומרת ששכחת import. עבוד על הקוד עד שנשארים רק ה-import-ים.</p>
<p>משאב לא יכול להפנות אל עצמו, וזה כולל מפתחות אחרים של אותו <code>for_each</code>.</p>`
  },
  task: {
    en: `<p>The file <code>existing.txt</code> shows what is in the account. Bring these five objects under Terraform, at these addresses:</p><ul><li><code>aws_s3_bucket.media</code> and <code>aws_s3_bucket_versioning.media</code>: the bucket <code>acme-media</code>. The import id of both is the bucket name;</li><li><code>aws_sqs_queue.dlq</code>: the queue <code>acme-encode-dlq</code>;</li><li><code>aws_sqs_queue.work["encode"]</code> and <code>aws_sqs_queue.work["notify"]</code>, from one resource with <code>for_each</code>. The import id of a queue is its URL.</li></ul><p>The first plan imports the five and changes nothing. After the apply the next plan is empty. The ARN in the redrive policy of <code>encode</code> comes from a reference to <code>aws_sqs_queue.dlq</code>. The queue <code>billing-events</code> belongs to another team, so leave it alone.</p>`,
    he: `<p>הקובץ <code>existing.txt</code> מראה מה יש בחשבון. הכנס את חמשת האובייקטים האלה תחת Terraform, בכתובות האלה:</p><ul><li>הכתובות <code>aws_s3_bucket.media</code> ו-<code>aws_s3_bucket_versioning.media</code>: ה-bucket בשם <code>acme-media</code>. ה-import id של שתיהן הוא שם ה-bucket.</li><li>הכתובת <code>aws_sqs_queue.dlq</code>: התור <code>acme-encode-dlq</code>.</li><li>הכתובות <code>aws_sqs_queue.work["encode"]</code> ו-<code>aws_sqs_queue.work["notify"]</code>, מתוך resource אחד עם <code>for_each</code>. ה-import id של תור הוא ה-URL שלו.</li></ul><p>ה-plan הראשון מייבא את החמישה ולא משנה כלום. אחרי ה-apply, ה-plan הבא ריק. ה-ARN שב-redrive policy של <code>encode</code> מגיע מ-reference אל <code>aws_sqs_queue.dlq</code>. התור <code>billing-events</code> שייך לצוות אחר, אז אל תיגע בו.</p>`
  },
  files: { "main.tf": `terraform {
  required_providers {
    aws = {
      source = "hashicorp/aws"
    }
  }
}

resource "aws_s3_bucket" "media" {
  bucket = "acme-media"
}
` },
  given: { "existing.txt": `$ aws s3api get-bucket-tagging --bucket acme-media
Team = media, CostCenter = 42

$ aws s3api get-bucket-versioning --bucket acme-media
Status: Enabled

$ aws sqs get-queue-attributes --attribute-names All (all the queues of the account)

https://sqs.eu-west-1.amazonaws.com/123456789012/acme-encode
  VisibilityTimeout: 900
  MessageRetentionPeriod: 345600
  RedrivePolicy: {"deadLetterTargetArn":"arn:aws:sqs:eu-west-1:123456789012:acme-encode-dlq","maxReceiveCount":5}

https://sqs.eu-west-1.amazonaws.com/123456789012/acme-encode-dlq
  VisibilityTimeout: 30
  MessageRetentionPeriod: 1209600

https://sqs.eu-west-1.amazonaws.com/123456789012/acme-notify
  VisibilityTimeout: 30
  MessageRetentionPeriod: 345600
  Tags: Team = growth

https://sqs.eu-west-1.amazonaws.com/123456789012/billing-events
  VisibilityTimeout: 30
  MessageRetentionPeriod: 345600
` },
  // helpers for the checks
  lib: {
    cloud() { const q = (name, o) => ({ ["aws_sqs_queue/https://sqs.eu-west-1.amazonaws.com/123456789012/" + name]: Object.assign({ id: "https://sqs.eu-west-1.amazonaws.com/123456789012/" + name, url: "https://sqs.eu-west-1.amazonaws.com/123456789012/" + name, arn: "arn:aws:sqs:eu-west-1:123456789012:" + name, name, fifo_queue: false, visibility_timeout_seconds: 30, message_retention_seconds: 345600 }, o) }); return Object.assign({ "aws_s3_bucket/acme-media": { id: "acme-media", bucket: "acme-media", arn: "arn:aws:s3:::acme-media", bucket_regional_domain_name: "acme-media.s3.eu-west-1.amazonaws.com", force_destroy: false, tags: { Team: "media", CostCenter: "42" } }, "aws_s3_bucket_versioning/acme-media": { id: "acme-media", bucket: "acme-media", versioning_configuration: [{ status: "Enabled" }] } }, q("acme-encode", { visibility_timeout_seconds: 900, redrive_policy: '{"deadLetterTargetArn":"arn:aws:sqs:eu-west-1:123456789012:acme-encode-dlq","maxReceiveCount":5}' }), q("acme-encode-dlq", { message_retention_seconds: 1209600 }), q("acme-notify", { tags: { Team: "growth" } }), q("billing-events")); },
    // the code without its import blocks
    noImport(s) { for (let m; (m = /^[ \t]*import\s*\{/m.exec(s));) { let i = m.index + m[0].length, d = 1; for (; d && i < s.length; i++) d += s[i] === "{" ? 1 : s[i] === "}" ? -1 : 0; s = s.slice(0, m.index) + s.slice(i); } return s; },
    want: ["aws_s3_bucket.media", "aws_s3_bucket_versioning.media", "aws_sqs_queue.dlq", 'aws_sqs_queue.work["encode"]', 'aws_sqs_queue.work["notify"]'],
    // "address (update: tags {..} -> null)"
    show: (c) => { const v = (x) => x === undefined ? "unknown" : JSON.stringify(x); return c.map(x => x.act === "update" ? `${x.addr} would change: ${Object.keys(x.after).filter(k => JSON.stringify(x.before[k]) !== JSON.stringify(x.after[k])).map(k => `${k} ${v(x.before[k])} -> ${v(x.after[k])}`).join(", ")}` : `${x.addr}: ${x.act}`).join("\n"); }
  },
  preview: { cmd: "terraform plan", run: async (T) => (await T.plan({ cloud: INFRA.katas.find(k => k.id === "tf-import-existing").lib.cloud() })).text },
  checks: [
    { t: { en: "The plan imports the five objects at the right addresses", he: "ה-plan מייבא את חמשת האובייקטים לכתובות הנכונות" }, run: async (T) => { const c = T.changes(T.valid(await T.plan({ cloud: INFRA.katas.find(k => k.id === "tf-import-existing").lib.cloud() }))); T.eq(c.filter(x => x.importing).map(x => x.addr).sort(), INFRA.katas.find(k => k.id === "tf-import-existing").lib.want, "imported addresses"); } },
    { t: { en: "The plan creates, changes and destroys nothing", he: "ה-plan לא יוצר, לא משנה ולא משמיד כלום" }, run: async (T) => { const c = T.changes(T.valid(await T.plan({ cloud: INFRA.katas.find(k => k.id === "tf-import-existing").lib.cloud() }))), real = c.filter(x => x.act !== "no-op"); T.ok(!real.length, INFRA.katas.find(k => k.id === "tf-import-existing").lib.show(real)); T.ok(c.length, "the plan is empty: nothing is imported yet"); } },
    { t: { en: "After the apply the next plan is empty, and the objects are as they were", he: "אחרי ה-apply ה-plan הבא ריק, והאובייקטים נשארו כמו שהיו" }, run: async (T) => { const cloud = INFRA.katas.find(k => k.id === "tf-import-existing").lib.cloud(), a = T.valid(await T.apply({ cloud })); T.eq(Object.keys(T.planned(a)).sort(), INFRA.katas.find(k => k.id === "tf-import-existing").lib.want, "addresses in the state"); const c = T.changes(T.valid(await T.plan({ state: a.state, cloud: a.cloud }))).filter(x => x.act !== "no-op"); T.ok(!c.length, "the second plan is not empty:\n" + INFRA.katas.find(k => k.id === "tf-import-existing").lib.show(c)); T.eq(Object.keys(a.cloud).sort(), Object.keys(cloud).sort(), "objects in the account"); } },
    { t: { en: "The redrive policy refers to the dead-letter queue", he: "ה-redrive policy מפנה אל תור ה-dead-letter" }, run: async (T) => { const f = Object.fromEntries(Object.entries(T.files).map(([n, s]) => [n, n.endsWith(".tf") ? INFRA.katas.find(k => k.id === "tf-import-existing").lib.noImport(s).replace(/acme-encode-dlq/g, "other-dlq") : s])); const p = T.valid(await T.apply({ files: f })), q = T.planned(p, 'aws_sqs_queue.work["encode"]'), d = T.planned(p, "aws_sqs_queue.dlq"); T.ok(q.redrive_policy, 'aws_sqs_queue.work["encode"] has no redrive_policy'); T.eq(JSON.parse(q.redrive_policy), { deadLetterTargetArn: d.arn, maxReceiveCount: 5 }, "the redrive policy"); T.ok(!/arn:aws:sqs/.test(INFRA.katas.find(k => k.id === "tf-import-existing").lib.noImport(T.code("main.tf"))), "main.tf has a copied queue ARN: use aws_sqs_queue.dlq.arn"); } }
  ],
  solution: { "main.tf": `terraform {
  required_providers {
    aws = {
      source = "hashicorp/aws"
    }
  }
}

locals {
  sqs = "https://sqs.eu-west-1.amazonaws.com/123456789012"

  queues = {
    encode = {
      visibility = 900
      redrive    = jsonencode({ deadLetterTargetArn = aws_sqs_queue.dlq.arn, maxReceiveCount = 5 })
      tags       = null
    }
    notify = {
      visibility = 30
      redrive    = null
      tags       = { Team = "growth" }
    }
  }
}

import {
  to = aws_s3_bucket.media
  id = "acme-media"
}

import {
  to = aws_s3_bucket_versioning.media
  id = "acme-media"
}

import {
  to = aws_sqs_queue.dlq
  id = "\${local.sqs}/acme-encode-dlq"
}

import {
  for_each = toset(["encode", "notify"])
  to       = aws_sqs_queue.work[each.key]
  id       = "\${local.sqs}/acme-\${each.key}"
}

resource "aws_s3_bucket" "media" {
  bucket = "acme-media"
  tags = {
    Team       = "media"
    CostCenter = "42"
  }
}

resource "aws_s3_bucket_versioning" "media" {
  bucket = aws_s3_bucket.media.id
  versioning_configuration {
    status = "Enabled"
  }
}

resource "aws_sqs_queue" "dlq" {
  name                      = "acme-encode-dlq"
  message_retention_seconds = 1209600
}

resource "aws_sqs_queue" "work" {
  for_each = local.queues

  name                       = "acme-\${each.key}"
  visibility_timeout_seconds = each.value.visibility
  redrive_policy             = each.value.redrive
  tags                       = each.value.tags
}
` },
  hints: [
    { en: `Start with the bucket: add its <code>import</code> block and run the plan. It shows the tags that your code would delete. Do the same for every object.`, he: `התחל מה-bucket: הוסף לו בלוק <code>import</code> והרץ plan. הוא מראה את התגיות שהקוד שלך היה מוחק. עשה אותו דבר לכל אובייקט.` },
    { en: `The two queues are different, so <code>for_each</code> needs a map of objects with the visibility, the redrive policy and the tags. A value of <code>null</code> means "not set".`, he: `שני התורים שונים, ולכן <code>for_each</code> צריך map של אובייקטים עם ה-visibility, ה-redrive policy והתגיות. הערך <code>null</code> פירושו "לא הוגדר".` },
    { en: `<code>redrive_policy = jsonencode({ deadLetterTargetArn = aws_sqs_queue.dlq.arn, maxReceiveCount = 5 })</code>. The number has no quotes: <code>"5"</code> would be a change.`, he: `כתוב <code>redrive_policy = jsonencode({ deadLetterTargetArn = aws_sqs_queue.dlq.arn, maxReceiveCount = 5 })</code>. המספר בלי מירכאות: <code>"5"</code> היה יוצר שינוי.` }
  ],
  lessons: ["staff-terraform-at-scale"],
  after: {
    en: `<ul><li>For many objects, <code>terraform plan -generate-config-out=new.tf</code> writes a first version of the resources. It is long and has values you don't need, so clean it before the review.</li><li>The <code>import</code> blocks can be deleted after every environment has applied them. If they stay, nothing happens.</li><li><code>terraform import</code> on the command line writes to the state at once, without a plan and without a review. Prefer the block.</li><li>If the object is already in the state of another project, two states now own it, and they fight. Remove it there first, with a <code>removed</code> block.</li><li>Add <code>prevent_destroy</code> to adopted data before you do anything else with it.</li></ul>`,
    he: `<ul><li>כשיש הרבה אובייקטים, הפקודה <code>terraform plan -generate-config-out=new.tf</code> כותבת גרסה ראשונה של ה-resource-ים. היא ארוכה ומכילה ערכים מיותרים, אז נקה אותה לפני ה-review.</li><li>אפשר למחוק את בלוקי ה-<code>import</code> אחרי שכל הסביבות עשו apply. אם הם נשארים, לא קורה כלום.</li><li>הפקודה <code>terraform import</code> כותבת ל-state מיד, בלי plan ובלי review. עדיף הבלוק.</li><li>אם האובייקט כבר נמצא ב-state של פרויקט אחר, עכשיו שני state-ים מנהלים אותו, והם נלחמים. הסר אותו שם קודם, עם בלוק <code>removed</code>.</li><li>הוסף <code>prevent_destroy</code> לנתונים שאימצת לפני שאתה עושה בהם משהו נוסף.</li></ul>`
  }
},
{
  id: "tf-lifecycle", track: "terraform", level: 3, kind: "fix", minutes: 25,
  title: { en: "Three lifecycle rules that prevent three outages", he: "שלושה כללי lifecycle שמונעים שלוש תקלות" },
  why: { en: "A port change took the site down for a minute. Every apply shrinks the fleet back to 2 in the middle of the peak. And one wrong rename would delete the database.", he: "שינוי של port הפיל את האתר לדקה. כל apply מקטין את ה-fleet בחזרה ל-2 באמצע שעת העומס. ושינוי שם אחד שגוי ימחק את ה-database." },
  learn: {
    en: `<p>Every resource can have a <code>lifecycle</code> block that changes how Terraform treats it:</p>
<pre>lifecycle {
  create_before_destroy = true          # replace = create the new one, move the users, delete the old one
  ignore_changes        = [user_data]   # somebody else changes this attribute; leave it alone
  prevent_destroy       = true          # any plan that destroys this resource fails
}</pre>
<p><b>create_before_destroy</b> means that for a moment both exist. If the name must be unique, the new one can't have the old name. Use <code>name_prefix</code>, and AWS adds a random ending. A target group allows at most 6 characters in its <code>name_prefix</code>.</p>
<p><b>ignore_changes</b> is a list of attribute names without quotes. Keep it short: <code>all</code> also hides the changes that you make yourself in the code.</p>
<p><b>prevent_destroy</b> stops a destroy and also a replacement. Changes in place still work.</p>`,
    he: `<p>לכל resource יכול להיות בלוק <code>lifecycle</code> שמשנה איך Terraform מתייחס אליו:</p>
<pre>lifecycle {
  create_before_destroy = true          # replace = create the new one, move the users, delete the old one
  ignore_changes        = [user_data]   # somebody else changes this attribute; leave it alone
  prevent_destroy       = true          # any plan that destroys this resource fails
}</pre>
<p>המשמעות של <b>create_before_destroy</b> היא שלרגע אחד שניהם קיימים. אם השם חייב להיות ייחודי, החדש לא יכול לקבל את השם הישן. השתמש ב-<code>name_prefix</code>, ו-AWS יוסיף סיומת אקראית. ב-target group מותרים לכל היותר 6 תווים ב-<code>name_prefix</code>.</p>
<p>הערך של <b>ignore_changes</b> הוא רשימה של שמות מאפיינים בלי מירכאות. שמור עליה קצרה: <code>all</code> מסתיר גם שינויים שאתה עצמך עושה בקוד.</p>
<p>ההגדרה <b>prevent_destroy</b> עוצרת השמדה וגם החלפה. שינויים במקום עדיין עובדים.</p>`
  },
  task: {
    en: `<p>This code is deployed. Fix it. Keep the addresses:</p><ul><li><b>Target group:</b> a change of <code>app_port</code> creates the new target group, points the listener at it, and only then deletes the old one. The two have different names, and a <code>name_prefix</code> has at most 6 characters. The first plan may replace the target group once, in this safe order;</li><li><b>Autoscaling group:</b> the autoscaler changes <code>desired_capacity</code>, and Terraform never changes it back. A change of <code>max_size</code> in the code still works, and leaves the desired number as it is;</li><li><b>Database:</b> any plan that destroys or replaces it fails. A change of <code>db_class</code> still works;</li><li>the first plan touches nothing except the target group and its listener.</li></ul>`,
    he: `<p>הקוד הזה כבר פרוס. תקן אותו. השאר את הכתובות:</p><ul><li><b>ה-target group:</b> שינוי של <code>app_port</code> יוצר target group חדש, מפנה אליו את ה-listener, ורק אז מוחק את הישן. לשניהם שמות שונים, וב-<code>name_prefix</code> יש לכל היותר 6 תווים. מותר ל-plan הראשון להחליף את ה-target group פעם אחת, בסדר הבטוח הזה.</li><li><b>ה-autoscaling group:</b> ה-autoscaler משנה את <code>desired_capacity</code>, ו-Terraform אף פעם לא מחזיר אותו. שינוי של <code>max_size</code> בקוד עדיין עובד, ומשאיר את המספר הרצוי כמו שהוא.</li><li><b>ה-database:</b> כל plan שמשמיד או מחליף אותו נכשל. שינוי של <code>db_class</code> עדיין עובד.</li><li>ה-plan הראשון לא נוגע בשום דבר חוץ מה-target group וה-listener שלו.</li></ul>`
  },
  files: { "main.tf": `terraform {
  required_providers {
    aws = {
      source = "hashicorp/aws"
    }
  }
}

variable "app_port" {
  type    = number
  default = 8080
}

variable "max_size" {
  type    = number
  default = 10
}

variable "db_class" {
  type    = string
  default = "db.t4g.medium"
}

variable "db_name" {
  type    = string
  default = "shop"
}

resource "aws_vpc" "main" {
  cidr_block = "10.0.0.0/16"
}

resource "aws_lb" "web" {
  name = "web"
}

resource "aws_lb_target_group" "web" {
  name     = "web"
  port     = var.app_port
  protocol = "HTTP"
  vpc_id   = aws_vpc.main.id
}

resource "aws_lb_listener" "web" {
  load_balancer_arn = aws_lb.web.arn
  port              = 80
  protocol          = "HTTP"

  default_action {
    type             = "forward"
    target_group_arn = aws_lb_target_group.web.arn
  }
}

resource "aws_launch_template" "web" {
  name_prefix   = "web-"
  image_id      = "ami-0abc1234def567890"
  instance_type = "t3.small"
}

resource "aws_autoscaling_group" "web" {
  name             = "web"
  min_size         = 2
  max_size         = var.max_size
  desired_capacity = 2

  launch_template {
    id      = aws_launch_template.web.id
    version = "$Latest"
  }
}

resource "aws_db_instance" "main" {
  identifier        = var.db_name
  engine            = "postgres"
  instance_class    = var.db_class
  allocated_storage = 100
  storage_encrypted = true
}
` },
  // helpers for the checks
  lib: {
    // the starter is what is deployed; the autoscaler has moved the group to 6 machines
    async today(T) { const b = await T.tf("apply", { files: INFRA.katas.find(k => k.id === "tf-lifecycle").files }); b.cloud["aws_autoscaling_group/web"].desired_capacity = 6; return { state: b.state, cloud: b.cloud }; },
    // the state after the reader's code was applied once
    async next(T) { const a = T.valid(await T.apply(await INFRA.katas.find(k => k.id === "tf-lifecycle").lib.today(T))); return { state: a.state, cloud: a.cloud, res: a }; },
    async plan(T, on, o) { return T.plan(Object.assign({ state: on.state, cloud: on.cloud }, o)); },
    real: (T, r) => T.changes(T.valid(r)).filter(x => x.act !== "no-op")
  },
  preview: { cmd: "terraform plan -var app_port=9090", run: async (T) => (await INFRA.katas.find(k => k.id === "tf-lifecycle").lib.plan(T, await INFRA.katas.find(k => k.id === "tf-lifecycle").lib.today(T), { vars: { app_port: 9090 } })).text },
  checks: [
    { t: { en: "A port change creates the new target group before it deletes the old one", he: "שינוי port יוצר את ה-target group החדש לפני שהוא מוחק את הישן" }, run: async (T) => { const n = await INFRA.katas.find(k => k.id === "tf-lifecycle").lib.next(T), old = T.planned(n.res, "aws_lb_target_group.web"), r = await INFRA.katas.find(k => k.id === "tf-lifecycle").lib.plan(T, n, { vars: { app_port: 9090 } }), c = INFRA.katas.find(k => k.id === "tf-lifecycle").lib.real(T, r).find(x => x.addr === "aws_lb_target_group.web"); T.ok(c, "a new app_port doesn't change the target group"); T.eq(c.act, "create+delete", "order of the replacement"); const a = T.valid(await T.apply({ state: n.state, cloud: n.cloud, vars: { app_port: 9090 } })), now = T.planned(a, "aws_lb_target_group.web"); T.eq(now.port, 9090, "port of the new target group"); T.ok(now.name !== old.name, `the new target group has the same name as the old one, "${old.name}": AWS refuses to create it while the old one exists`); T.eq(T.planned(a, "aws_lb_listener.web").default_action[0].target_group_arn, now.arn, "target group of the listener"); T.ok(!now.name_prefix || now.name_prefix.length <= 6, `name_prefix "${now.name_prefix}" is longer than 6 characters`); } },
    { t: { en: "The first plan touches only the target group and its listener, in the safe order", he: "ה-plan הראשון נוגע רק ב-target group וב-listener שלו, בסדר הבטוח" }, run: async (T) => { const c = INFRA.katas.find(k => k.id === "tf-lifecycle").lib.real(T, await INFRA.katas.find(k => k.id === "tf-lifecycle").lib.plan(T, await INFRA.katas.find(k => k.id === "tf-lifecycle").lib.today(T))), bad = c.filter(x => !(x.addr === "aws_lb_target_group.web" && x.act === "create+delete") && !(x.addr === "aws_lb_listener.web" && x.act === "update")); T.ok(!bad.length, "the first plan also has: " + bad.map(x => `${x.addr} (${x.act})`).join(", ")); } },
    { t: { en: "The autoscaler's number stays, and <code>max_size</code> still works", he: "המספר של ה-autoscaler נשאר, ו-<code>max_size</code> עדיין עובד" }, run: async (T) => { const t = await INFRA.katas.find(k => k.id === "tf-lifecycle").lib.today(T), a = T.valid(await T.apply(Object.assign({ vars: { max_size: 20 } }, t))), g = T.planned(a, "aws_autoscaling_group.web"); T.eq(g.desired_capacity, 6, "desired_capacity after an apply (the autoscaler set 6)"); T.eq(g.max_size, 20, "max_size after an apply with max_size=20"); } },
    { t: { en: "The database can't be destroyed or replaced", he: "אי אפשר להשמיד או להחליף את ה-database" }, run: async (T) => { const n = await INFRA.katas.find(k => k.id === "tf-lifecycle").lib.next(T), re = /cannot be destroyed|prevent_destroy/i; T.invalid(await INFRA.katas.find(k => k.id === "tf-lifecycle").lib.plan(T, n, { vars: { db_name: "shop2" } }), re, "a new db_name, which replaces the database,"); T.invalid(await INFRA.katas.find(k => k.id === "tf-lifecycle").lib.plan(T, n, { destroy: true, targets: ["aws_db_instance.main"] }), re, "terraform destroy of the database"); } },
    { t: { en: "<code>db_class</code> can still change in place", he: "עדיין אפשר לשנות את <code>db_class</code> במקום" }, run: async (T) => { const n = await INFRA.katas.find(k => k.id === "tf-lifecycle").lib.next(T), c = INFRA.katas.find(k => k.id === "tf-lifecycle").lib.real(T, await INFRA.katas.find(k => k.id === "tf-lifecycle").lib.plan(T, n, { vars: { db_class: "db.r8g.large" } })); T.eq(c.map(x => `${x.addr} ${x.act}`), ["aws_db_instance.main update"], "changes for a new db_class"); } }
  ],
  solution: { "main.tf": `terraform {
  required_providers {
    aws = {
      source = "hashicorp/aws"
    }
  }
}

variable "app_port" {
  type    = number
  default = 8080
}

variable "max_size" {
  type    = number
  default = 10
}

variable "db_class" {
  type    = string
  default = "db.t4g.medium"
}

variable "db_name" {
  type    = string
  default = "shop"
}

resource "aws_vpc" "main" {
  cidr_block = "10.0.0.0/16"
}

resource "aws_lb" "web" {
  name = "web"
}

resource "aws_lb_target_group" "web" {
  name_prefix = "web-"
  port        = var.app_port
  protocol    = "HTTP"
  vpc_id      = aws_vpc.main.id

  lifecycle {
    create_before_destroy = true
  }
}

resource "aws_lb_listener" "web" {
  load_balancer_arn = aws_lb.web.arn
  port              = 80
  protocol          = "HTTP"

  default_action {
    type             = "forward"
    target_group_arn = aws_lb_target_group.web.arn
  }
}

resource "aws_launch_template" "web" {
  name_prefix   = "web-"
  image_id      = "ami-0abc1234def567890"
  instance_type = "t3.small"
}

resource "aws_autoscaling_group" "web" {
  name             = "web"
  min_size         = 2
  max_size         = var.max_size
  desired_capacity = 2

  launch_template {
    id      = aws_launch_template.web.id
    version = "$Latest"
  }

  lifecycle {
    ignore_changes = [desired_capacity] # the autoscaler owns it
  }
}

resource "aws_db_instance" "main" {
  identifier        = var.db_name
  engine            = "postgres"
  instance_class    = var.db_class
  allocated_storage = 100
  storage_encrypted = true

  lifecycle {
    prevent_destroy = true
  }
}
` },
  hints: [
    { en: `One <code>lifecycle</code> block in each of the three resources, with one different line in each.`, he: `בלוק <code>lifecycle</code> אחד בכל אחד משלושת המשאבים, ובכל אחד שורה אחרת.` },
    { en: `<code>create_before_destroy</code> alone is not enough: a target group called <code>web</code> already exists. Replace <code>name</code> with <code>name_prefix = "web-"</code>.`, he: `ההגדרה <code>create_before_destroy</code> לבדה לא מספיקה: כבר קיים target group בשם <code>web</code>. החלף את <code>name</code> ב-<code>name_prefix = "web-"</code>.` }
  ],
  lessons: ["terraform-production-workflow"],
  after: {
    en: `<ul><li><code>prevent_destroy</code> lives in the code. If someone deletes the whole resource block, the rule goes with it and the plan destroys the database. Real protection is <code>deletion_protection = true</code>, which the cloud itself enforces. Use both.</li><li>Without <code>create_before_destroy</code>, replacing a target group in use fails: AWS doesn't delete a target group while a listener points at it.</li><li><code>create_before_destroy</code> spreads to the resources that this one depends on, because otherwise the order isn't possible.</li><li>You can also leave <code>desired_capacity</code> out of the code. The provider then keeps what it finds.</li><li><code>ignore_changes</code> has no effect on the create: the first machines come from your value.</li></ul>`,
    he: `<ul><li>ההגדרה <code>prevent_destroy</code> חיה בקוד. אם מישהו מוחק את כל הבלוק של ה-resource, הכלל נמחק איתו וה-plan משמיד את ה-database. ההגנה האמיתית היא <code>deletion_protection = true</code>, שהענן עצמו אוכף. השתמש בשתיהן.</li><li>בלי <code>create_before_destroy</code>, החלפה של target group שנמצא בשימוש נכשלת: AWS לא מוחק target group כל עוד listener מצביע עליו.</li><li>ההגדרה <code>create_before_destroy</code> מתפשטת גם אל המשאבים שהמשאב הזה תלוי בהם, כי אחרת הסדר לא אפשרי.</li><li>אפשר גם להשמיט את <code>desired_capacity</code> מהקוד. ה-provider משאיר אז את מה שהוא מוצא.</li><li>להגדרה <code>ignore_changes</code> אין השפעה על היצירה: המכונות הראשונות נוצרות לפי הערך שלך.</li></ul>`
  }
},
{
  id: "tf-split-modules", track: "terraform", level: 4, kind: "refactor", minutes: 45,
  title: { en: "Split a flat root into modules with a plan of zero changes", he: "לפצל root שטוח ל-modules עם plan של אפס שינויים" },
  why: { en: "Every big Terraform refactor is judged by one line: <code>0 to add, 0 to change, 0 to destroy</code>. It must be true in every environment, also in the one that is two versions behind.", he: "כל refactor גדול ב-Terraform נמדד בשורה אחת: <code>0 to add, 0 to change, 0 to destroy</code>. היא צריכה להיות נכונה בכל סביבה, גם בזאת שמפגרת בשתי גרסאות." },
  learn: {
    en: `<p>Moving a resource into a module changes its address, from <code>aws_sns_topic.a</code> to <code>module.alerts.aws_sns_topic.a</code>. A <code>moved</code> block in the root can point into a module:</p>
<pre>moved {
  from = aws_sns_topic.a
  to   = module.alerts.aws_sns_topic.a
}

moved {
  from = aws_sns_topic.team[0]                      # one key at a time, also from count to for_each
  to   = module.alerts.aws_sns_topic.team["db"]
}</pre>
<p><b>Moves form a chain.</b> Two blocks may not end at the same address. If an older block says <code>x → y</code> and you add <code>y → module.m.y</code>, a state that still has <code>x</code> follows both. If you delete the older block, that state doesn't know where <code>x</code> went: the plan destroys <code>x</code> and creates a new one.</p>
<p>A module sees only its own variables. What another module made is passed through the root: <code>vpc_id = module.network.vpc_id</code>, which needs an <code>output</code> in the first module and a <code>variable</code> in the second.</p>
<p>An attribute that comes from another value than before, even with the same content, is not a change. Only a different value is.</p>`,
    he: `<p>העברה של resource לתוך module משנה את הכתובת שלו, מ-<code>aws_sns_topic.a</code> אל <code>module.alerts.aws_sns_topic.a</code>. בלוק <code>moved</code> ב-root יכול להצביע לתוך module:</p>
<pre>moved {
  from = aws_sns_topic.a
  to   = module.alerts.aws_sns_topic.a
}

moved {
  from = aws_sns_topic.team[0]                      # one key at a time, also from count to for_each
  to   = module.alerts.aws_sns_topic.team["db"]
}</pre>
<p><b>המעברים יוצרים שרשרת.</b> אסור לשני בלוקים להסתיים באותה כתובת. אם בלוק ישן אומר <code>x → y</code> ואתה מוסיף <code>y → module.m.y</code>, אז state שעדיין יש בו <code>x</code> עובר את שניהם. אם תמחק את הבלוק הישן, ה-state הזה לא יודע לאן <code>x</code> הלך: ה-plan משמיד את <code>x</code> ויוצר חדש.</p>
<p>כל module רואה רק את המשתנים שלו. מה ש-module אחר יצר עובר דרך ה-root: הביטוי <code>vpc_id = module.network.vpc_id</code> צריך <code>output</code> ב-module הראשון ו-<code>variable</code> בשני.</p>
<p>אם מאפיין מגיע עכשיו ממקום אחר אבל התוכן שלו זהה, זה לא שינוי. רק ערך שונה הוא שינוי.</p>`
  },
  task: {
    en: `<p>Split <code>main.tf</code> into two modules. The files are ready and empty:</p><ul><li><code>module.network</code> (<code>./modules/network</code>): the VPC and the subnets;</li><li><code>module.app</code> (<code>./modules/app</code>): the security group, the queue, the role and its policy.</li></ul><p>No resource stays in the root. You choose the names inside the modules.</p><ul><li><b>Production</b> was applied with today's code. Its plan creates, changes and destroys nothing.</li><li><b>Staging</b> was last applied before the queue was renamed, so its state still has <code>aws_sqs_queue.q</code>. Its plan also creates, changes and destroys nothing.</li><li>The variable <code>zones</code> becomes a map from a zone to its subnet number, with the default <code>{ "eu-west-1a" = 0, "eu-west-1b" = 1 }</code>. The number decides the CIDR, as the index does today. Adding or removing any zone then touches only its own subnet.</li><li>The outputs keep their names and values: <code>vpc_id</code>, <code>queue_url</code>, and <code>subnet_ids</code>, a list in the order of the zone names.</li><li>It also works from zero, in a new account.</li></ul>`,
    he: `<p>פצל את <code>main.tf</code> לשני modules. הקבצים כבר מוכנים, וריקים:</p><ul><li>ה-module <code>module.network</code> (<code>./modules/network</code>): ה-VPC וה-subnet-ים.</li><li>ה-module <code>module.app</code> (<code>./modules/app</code>): ה-security group, התור, ה-role וה-policy שלו.</li></ul><p>אף resource לא נשאר ב-root. את השמות בתוך ה-modules אתה בוחר.</p><ul><li><b>סביבת production</b> עברה apply עם הקוד של היום. ה-plan שלה לא יוצר, לא משנה ולא משמיד כלום.</li><li><b>סביבת staging</b> עברה apply אחרון לפני ששינו את שם התור, ולכן ב-state שלה עדיין יש <code>aws_sqs_queue.q</code>. גם ה-plan שלה לא יוצר, לא משנה ולא משמיד כלום.</li><li>המשתנה <code>zones</code> הופך ל-map מ-zone אל מספר ה-subnet שלו, עם ברירת המחדל <code>{ "eu-west-1a" = 0, "eu-west-1b" = 1 }</code>. המספר קובע את ה-CIDR, כמו שה-index קובע היום. כך הוספה או מחיקה של zone כלשהו נוגעת רק ב-subnet שלו.</li><li>ה-outputs שומרים על השמות ועל הערכים: <code>vpc_id</code>, <code>queue_url</code>, ו-<code>subnet_ids</code> שהוא רשימה לפי הסדר של שמות ה-zone-ים.</li><li>הקוד עובד גם מאפס, בחשבון חדש.</li></ul>`
  },
  files: { "main.tf": `terraform {
  required_providers {
    aws = {
      source = "hashicorp/aws"
    }
  }
}

variable "cidr" {
  type    = string
  default = "10.0.0.0/16"
}

variable "zones" {
  type    = list(string)
  default = ["eu-west-1a", "eu-west-1b"]
}

# the queue was called "q" until last month
moved {
  from = aws_sqs_queue.q
  to   = aws_sqs_queue.jobs
}

resource "aws_vpc" "main" {
  cidr_block = var.cidr
}

resource "aws_subnet" "private" {
  count             = length(var.zones)
  vpc_id            = aws_vpc.main.id
  cidr_block        = cidrsubnet(var.cidr, 8, count.index)
  availability_zone = var.zones[count.index]
}

resource "aws_security_group" "app" {
  name   = "app"
  vpc_id = aws_vpc.main.id

  ingress {
    from_port   = 8080
    to_port     = 8080
    protocol    = "tcp"
    cidr_blocks = [aws_vpc.main.cidr_block]
  }
}

resource "aws_sqs_queue" "jobs" {
  name                       = "jobs"
  visibility_timeout_seconds = 120
}

resource "aws_iam_role" "app" {
  name = "app"
  assume_role_policy = jsonencode({
    Version   = "2012-10-17"
    Statement = [{ Effect = "Allow", Action = "sts:AssumeRole", Principal = { Service = "ecs-tasks.amazonaws.com" } }]
  })
}

resource "aws_iam_role_policy" "app" {
  name = "queue"
  role = aws_iam_role.app.id
  policy = jsonencode({
    Version   = "2012-10-17"
    Statement = [{ Effect = "Allow", Action = ["sqs:SendMessage", "sqs:ReceiveMessage", "sqs:DeleteMessage"], Resource = aws_sqs_queue.jobs.arn }]
  })
}

output "vpc_id" {
  value = aws_vpc.main.id
}

output "subnet_ids" {
  value = aws_subnet.private[*].id
}

output "queue_url" {
  value = aws_sqs_queue.jobs.url
}
`, "modules/network/main.tf": `# the VPC and the subnets
`, "modules/app/main.tf": `# the security group, the queue, the role and its policy
` },
  // helpers for the checks
  lib: {
    // what was applied: today's code (production), or the code from before the queue was renamed (staging)
    async env(T, name) { const now = INFRA.katas.find(k => k.id === "tf-split-modules").files["main.tf"], f = Object.assign({}, INFRA.katas.find(k => k.id === "tf-split-modules").files, { "main.tf": name === "staging" ? now.replace(/moved \{[^}]*\}/, "").replace('"aws_sqs_queue" "jobs"', '"aws_sqs_queue" "q"').replace(/aws_sqs_queue\.jobs/g, "aws_sqs_queue.q") : now }); const r = T.valid(await T.tf("apply", { files: f })); return { state: r.state, cloud: r.cloud, out: T.outputs(r) }; },
    real: (T, r) => T.changes(T.valid(r)).filter(x => x.act !== "no-op"),
    split(T, r) { const a = Object.keys(T.planned(r)), left = a.filter(x => !/^module\.(network|app)\./.test(x)); T.ok(!left.length, "these resources are not in module.network or module.app: " + left.join(", ")); return a; },
    async zero(T, name) { const e = await INFRA.katas.find(k => k.id === "tf-split-modules").lib.env(T, name), r = T.valid(await T.plan({ state: e.state, cloud: e.cloud })), c = INFRA.katas.find(k => k.id === "tf-split-modules").lib.real(T, r); T.ok(!c.length, `the plan of ${name} is not empty:\n` + c.map(x => `  ${x.addr}: ${x.act}`).join("\n")); INFRA.katas.find(k => k.id === "tf-split-modules").lib.split(T, r); }
  },
  preview: { cmd: "terraform plan   (first production, then staging)", run: async (T) => { const o = []; for (const n of ["production", "staging"]) { const e = await INFRA.katas.find(k => k.id === "tf-split-modules").lib.env(T, n); o.push(`##### ${n}\n` + (await T.plan({ state: e.state, cloud: e.cloud })).text); } return o.join("\n"); } },
  checks: [
    { t: { en: "Production: everything moves into the modules, with zero changes", he: "בסביבת production הכול עובר ל-modules, עם אפס שינויים" }, run: async (T) => INFRA.katas.find(k => k.id === "tf-split-modules").lib.zero(T, "production") },
    { t: { en: "Staging, which still has the old queue name: zero changes", he: "בסביבת staging, שיש בה עדיין השם הישן של התור, אפס שינויים" }, run: async (T) => INFRA.katas.find(k => k.id === "tf-split-modules").lib.zero(T, "staging") },
    { t: { en: "Each resource is in the right module, and it works from zero", he: "כל resource נמצא ב-module הנכון, וזה עובד מאפס" }, run: async (T) => { const r = T.valid(await T.apply()), a = INFRA.katas.find(k => k.id === "tf-split-modules").lib.split(T, r), inn = (m) => a.filter(x => x.startsWith(`module.${m}.`)).map(x => x.split(".")[2]).sort(); T.eq(inn("network"), ["aws_subnet", "aws_subnet", "aws_vpc"], "resource types in module.network"); T.eq(inn("app"), ["aws_iam_role", "aws_iam_role_policy", "aws_security_group", "aws_sqs_queue"], "resource types in module.app"); } },
    { t: { en: "The outputs keep their values", he: "ה-outputs שומרים על הערכים" }, run: async (T) => { const e = await INFRA.katas.find(k => k.id === "tf-split-modules").lib.env(T, "production"), r = T.valid(await T.apply({ state: e.state, cloud: e.cloud })); INFRA.katas.find(k => k.id === "tf-split-modules").lib.split(T, r); T.eq(T.outputs(r), e.out, "outputs after the refactor"); } },
    { t: { en: "Adding or removing a zone touches only its own subnet", he: "הוספה או מחיקה של zone נוגעת רק ב-subnet שלו" }, run: async (T) => { const e = await INFRA.katas.find(k => k.id === "tf-split-modules").lib.env(T, "production"), a = T.valid(await T.apply({ state: e.state, cloud: e.cloud })), p = async (zones) => INFRA.katas.find(k => k.id === "tf-split-modules").lib.real(T, await T.plan({ state: a.state, cloud: a.cloud, vars: { zones } })).map(x => `${x.type} ${(x.after || x.before).availability_zone} ${(x.after || x.before).cidr_block} ${x.act}`); T.eq(await p({ "eu-west-1b": 1 }), ["aws_subnet eu-west-1a 10.0.0.0/24 delete"], "plan without eu-west-1a"); T.eq(await p({ "eu-west-1a": 0, "eu-west-1b": 1, "eu-west-1c": 7 }), ["aws_subnet eu-west-1c 10.0.7.0/24 create"], "plan with eu-west-1c = 7"); } }
  ],
  solution: { "main.tf": `terraform {
  required_providers {
    aws = {
      source = "hashicorp/aws"
    }
  }
}

variable "cidr" {
  type    = string
  default = "10.0.0.0/16"
}

variable "zones" {
  description = "Availability zone => number of its subnet. Never change the number of a live zone."
  type        = map(number)
  default     = { "eu-west-1a" = 0, "eu-west-1b" = 1 }
}

module "network" {
  source = "./modules/network"
  cidr   = var.cidr
  zones  = var.zones
}

module "app" {
  source   = "./modules/app"
  vpc_id   = module.network.vpc_id
  vpc_cidr = var.cidr
}

# the queue was called "q" until last month; staging still needs this step
moved {
  from = aws_sqs_queue.q
  to   = aws_sqs_queue.jobs
}

moved {
  from = aws_sqs_queue.jobs
  to   = module.app.aws_sqs_queue.jobs
}

moved {
  from = aws_vpc.main
  to   = module.network.aws_vpc.main
}

moved {
  from = aws_subnet.private[0]
  to   = module.network.aws_subnet.private["eu-west-1a"]
}

moved {
  from = aws_subnet.private[1]
  to   = module.network.aws_subnet.private["eu-west-1b"]
}

moved {
  from = aws_security_group.app
  to   = module.app.aws_security_group.app
}

moved {
  from = aws_iam_role.app
  to   = module.app.aws_iam_role.app
}

moved {
  from = aws_iam_role_policy.app
  to   = module.app.aws_iam_role_policy.app
}

output "vpc_id" {
  value = module.network.vpc_id
}

output "subnet_ids" {
  value = module.network.subnet_ids
}

output "queue_url" {
  value = module.app.queue_url
}
`, "modules/network/main.tf": `variable "cidr" {
  type = string
}

variable "zones" {
  type = map(number)
}

resource "aws_vpc" "main" {
  cidr_block = var.cidr
}

resource "aws_subnet" "private" {
  for_each          = var.zones
  vpc_id            = aws_vpc.main.id
  cidr_block        = cidrsubnet(var.cidr, 8, each.value)
  availability_zone = each.key
}

output "vpc_id" {
  value = aws_vpc.main.id
}

output "subnet_ids" {
  description = "In the order of the zone names"
  value       = values(aws_subnet.private)[*].id
}
`, "modules/app/main.tf": `variable "vpc_id" {
  type = string
}

variable "vpc_cidr" {
  type = string
}

resource "aws_security_group" "app" {
  name   = "app"
  vpc_id = var.vpc_id

  ingress {
    from_port   = 8080
    to_port     = 8080
    protocol    = "tcp"
    cidr_blocks = [var.vpc_cidr]
  }
}

resource "aws_sqs_queue" "jobs" {
  name                       = "jobs"
  visibility_timeout_seconds = 120
}

resource "aws_iam_role" "app" {
  name = "app"
  assume_role_policy = jsonencode({
    Version   = "2012-10-17"
    Statement = [{ Effect = "Allow", Action = "sts:AssumeRole", Principal = { Service = "ecs-tasks.amazonaws.com" } }]
  })
}

resource "aws_iam_role_policy" "app" {
  name = "queue"
  role = aws_iam_role.app.id
  policy = jsonencode({
    Version   = "2012-10-17"
    Statement = [{ Effect = "Allow", Action = ["sqs:SendMessage", "sqs:ReceiveMessage", "sqs:DeleteMessage"], Resource = aws_sqs_queue.jobs.arn }]
  })
}

output "queue_url" {
  value = aws_sqs_queue.jobs.url
}
` },
  hints: [
    { en: `Work in small steps and run the plan after each one. First move the code of the network with its <code>moved</code> blocks, get to zero, and then do the app.`, he: `עבוד בצעדים קטנים והרץ plan אחרי כל אחד. קודם העבר את הקוד של הרשת עם בלוקי ה-<code>moved</code> שלה, הגע לאפס, ואז עבור ל-app.` },
    { en: `The subnets need one block per zone: <code>aws_subnet.private[0]</code> goes to <code>module.network.aws_subnet.private["eu-west-1a"]</code>, and the same for number 1.`, he: `ה-subnet-ים צריכים בלוק אחד לכל zone: הכתובת <code>aws_subnet.private[0]</code> עוברת אל <code>module.network.aws_subnet.private["eu-west-1a"]</code>, וכך גם מספר 1.` },
    { en: `Keep the old block from <code>q</code> to <code>jobs</code>, and add <code>aws_sqs_queue.jobs</code> to <code>module.app.aws_sqs_queue.jobs</code>. Staging follows both. <code>values(aws_subnet.private)[*].id</code> gives the ids in the order of the keys.`, he: `השאר את הבלוק הישן מ-<code>q</code> אל <code>jobs</code>, והוסף אחד מ-<code>aws_sqs_queue.jobs</code> אל <code>module.app.aws_sqs_queue.jobs</code>. סביבת staging עוברת את שניהם. הביטוי <code>values(aws_subnet.private)[*].id</code> נותן את המזהים לפי סדר המפתחות.` }
  ],
  lessons: ["staff-terraform-at-scale"],
  after: {
    en: `<ul><li><code>moved</code> works only inside one state. To move a resource to another state, use <code>removed</code> in the old project and <code>import</code> in the new one.</li><li>Don't mix a refactor with a real change in one pull request. With a pure refactor the reviewer only has to see zeros, and CI can check that for every environment.</li><li>Split by who changes it and how often, not by type of resource. A module that wraps one resource and passes all its arguments through only adds work.</li><li>Modules don't make the plan smaller. For a smaller blast radius and faster plans, split the state.</li><li>Terraform can move a resource to another type only when the provider supports that exact pair.</li></ul>`,
    he: `<ul><li>בלוק <code>moved</code> עובד רק בתוך state אחד. כדי להעביר resource ל-state אחר, השתמש ב-<code>removed</code> בפרויקט הישן וב-<code>import</code> בחדש.</li><li>אל תערבב refactor עם שינוי אמיתי באותו pull request. ב-refactor נקי ה-reviewer צריך לראות רק אפסים, ו-CI יכול לבדוק את זה בכל סביבה.</li><li>פצל לפי מי משנה את זה ובאיזו תדירות, ולא לפי סוג המשאב. module שעוטף resource אחד ומעביר את כל הארגומנטים שלו רק מוסיף עבודה.</li><li>חלוקה ל-modules לא מקטינה את ה-plan. כדי להקטין את ה-blast radius ולקבל plan מהיר יותר, פצל את ה-state.</li><li>אפשר להעביר resource לסוג אחר עם <code>moved</code> רק כשה-provider תומך בדיוק בזוג הזה.</li></ul>`
  }
},
{
  id: "tf-multi-az-network", track: "terraform", level: 4, kind: "write", minutes: 45,
  title: { en: "A network for 1 to 3 zones from one CIDR", he: "רשת ל-1 עד 3 zones מתוך CIDR אחד" },
  why: { en: "You can't resize a subnet and you can't move it. If the third zone changes the numbers of the first two, the plan replaces every subnet, with everything in it.", he: "אי אפשר לשנות גודל של subnet ואי אפשר להזיז אותו. אם ה-zone השלישי משנה את המספרים של שני הראשונים, ה-plan מחליף כל subnet, עם כל מה שבתוכו." },
  learn: {
    en: `<p><code>cidrsubnet(prefix, newbits, netnum)</code> cuts a network. <code>newbits</code> makes the mask longer, and <code>netnum</code> is the number of the piece:</p>
<pre>cidrsubnet("172.16.0.0/12", 4, 0)    # 172.16.0.0/16
cidrsubnet("172.16.0.0/12", 4, 1)    # 172.17.0.0/16
cidrsubnet("172.16.0.0/12", 8, 32)   # 172.18.0.0/20   the first small piece of the third big one</pre>
<p>Pieces of different sizes come from the same space, so they can overlap. One piece with 4 new bits covers 16 pieces with 8 new bits: big piece 0 covers small pieces 0 to 15, big piece 1 covers 16 to 31, and so on. Give each size its own area, with room for the biggest layout from day one.</p>
<p>A subnet is <b>public</b> when its route table sends <code>0.0.0.0/0</code> to an internet gateway. It is <b>private</b> when that route goes to a NAT gateway, and the NAT itself sits in a public subnet with a fixed address:</p>
<pre>data "aws_availability_zones" "up" {
  state = "available"
}                                       # .names is a list: eu-west-1a, eu-west-1b, eu-west-1c

resource "aws_route_table" "x" {
  vpc_id = aws_vpc.x.id
  route {
    cidr_block = "0.0.0.0/0"
    gateway_id = aws_internet_gateway.x.id     # or: nat_gateway_id = ...
  }
}</pre>
<p>Useful: <code>slice(list, 0, n)</code> gives the first <code>n</code>, <code>{ for i, z in list : z =&gt; i }</code> numbers a list, and <code>can(cidrnetmask(x))</code> tells you if <code>x</code> is a valid CIDR.</p>`,
    he: `<p>הפונקציה <code>cidrsubnet(prefix, newbits, netnum)</code> חותכת רשת. הפרמטר <code>newbits</code> מאריך את ה-mask, והפרמטר <code>netnum</code> הוא מספר החתיכה:</p>
<pre>cidrsubnet("172.16.0.0/12", 4, 0)    # 172.16.0.0/16
cidrsubnet("172.16.0.0/12", 4, 1)    # 172.17.0.0/16
cidrsubnet("172.16.0.0/12", 8, 32)   # 172.18.0.0/20   the first small piece of the third big one</pre>
<p>חתיכות בגדלים שונים נחתכות מאותו מרחב, ולכן הן יכולות לחפוף. חתיכה אחת עם 4 ביטים חדשים מכסה 16 חתיכות עם 8 ביטים חדשים: חתיכה גדולה 0 מכסה את הקטנות 0 עד 15, חתיכה גדולה 1 מכסה את 16 עד 31, וכן הלאה. תן לכל גודל אזור משלו, עם מקום לפריסה הגדולה ביותר כבר מהיום הראשון.</p>
<p>רשת subnet היא <b>ציבורית</b> כשה-route table שלה שולח את <code>0.0.0.0/0</code> אל internet gateway. היא <b>פרטית</b> כשה-route הזה הולך אל NAT gateway, וה-NAT עצמו יושב ב-subnet ציבורי עם כתובת קבועה:</p>
<pre>data "aws_availability_zones" "up" {
  state = "available"
}                                       # .names is a list: eu-west-1a, eu-west-1b, eu-west-1c

resource "aws_route_table" "x" {
  vpc_id = aws_vpc.x.id
  route {
    cidr_block = "0.0.0.0/0"
    gateway_id = aws_internet_gateway.x.id     # or: nat_gateway_id = ...
  }
}</pre>
<p>שימושי: <code>slice(list, 0, n)</code> מחזירה את <code>n</code> הראשונים, הביטוי <code>{ for i, z in list : z =&gt; i }</code> ממספר רשימה, ו-<code>can(cidrnetmask(x))</code> אומר אם <code>x</code> הוא CIDR תקין.</p>`
  },
  task: {
    en: `<p>Write the network. Inputs:</p><ul><li><code>cidr</code>: default <code>10.20.0.0/16</code>. Reject anything that isn't a valid CIDR between <code>/16</code> and <code>/20</code>;</li><li><code>az_count</code>: a whole number from 1 to 3, default 3. Reject anything else;</li><li><code>nat_per_az</code>: a bool, default <code>true</code>.</li></ul><p>The network:</p><ul><li>one VPC with <code>cidr</code>, in the first <code>az_count</code> zones of <code>aws_availability_zones</code>;</li><li>in each zone, one private subnet with a mask 3 bits longer than the VPC (<code>/19</code> for a <code>/16</code>), and one public subnet with a mask 6 bits longer (<code>/22</code>). Nothing overlaps. Public subnets have <code>map_public_ip_on_launch = true</code>, private ones don't;</li><li>public subnets reach <code>0.0.0.0/0</code> through one internet gateway;</li><li>private subnets reach it through a NAT gateway in their own zone, or all through one NAT gateway when <code>nat_per_az</code> is <code>false</code>. A NAT gateway sits in a public subnet and has its own <code>aws_eip</code>. Don't create more NAT gateways than needed;</li><li>every subnet has exactly one route table association. Write the routes inside <code>aws_route_table</code>.</li></ul><p>Changes on a live network:</p><ul><li>raising <code>az_count</code> only creates things, and lowering it again only destroys what was added;</li><li>switching <code>nat_per_az</code> doesn't touch the VPC or any subnet.</li></ul><p>Outputs: <code>vpc_id</code>, <code>private_subnets</code> and <code>public_subnets</code>, the last two as maps from zone name to subnet id.</p>`,
    he: `<p>כתוב את הרשת. הקלט:</p><ul><li>המשתנה <code>cidr</code>: ברירת מחדל <code>10.20.0.0/16</code>. דחה כל ערך שהוא לא CIDR תקין בין <code>/16</code> ל-<code>/20</code>.</li><li>המשתנה <code>az_count</code>: מספר שלם בין 1 ל-3, ברירת מחדל 3. דחה כל ערך אחר.</li><li>המשתנה <code>nat_per_az</code>: מסוג bool, ברירת מחדל <code>true</code>.</li></ul><p>הרשת:</p><ul><li>VPC אחד עם <code>cidr</code>, ב-<code>az_count</code> ה-zones הראשונים של <code>aws_availability_zones</code>.</li><li>בכל zone יש subnet פרטי אחד עם mask ארוך ב-3 ביטים מזה של ה-VPC (<code>/19</code> עבור <code>/16</code>), ו-subnet ציבורי אחד עם mask ארוך ב-6 ביטים (<code>/22</code>). שום דבר לא חופף. ל-subnet-ים הציבוריים יש <code>map_public_ip_on_launch = true</code>, ולפרטיים אין.</li><li>ה-subnet-ים הציבוריים מגיעים ל-<code>0.0.0.0/0</code> דרך internet gateway אחד.</li><li>הפרטיים מגיעים לשם דרך NAT gateway ב-zone שלהם, או כולם דרך NAT gateway אחד כש-<code>nat_per_az</code> הוא <code>false</code>. ה-NAT gateway יושב ב-subnet ציבורי, ויש לו <code>aws_eip</code> משלו. אל תיצור יותר NAT gateways ממה שצריך.</li><li>לכל subnet יש בדיוק route table association אחד. כתוב את ה-routes בתוך <code>aws_route_table</code>.</li></ul><p>שינויים ברשת חיה:</p><ul><li>הגדלה של <code>az_count</code> רק יוצרת דברים, והקטנה בחזרה רק משמידה את מה שנוסף.</li><li>שינוי של <code>nat_per_az</code> לא נוגע ב-VPC או ב-subnet כלשהו.</li></ul><p>הפלט: <code>vpc_id</code>, <code>private_subnets</code> ו-<code>public_subnets</code>, כששני האחרונים הם map משם ה-zone אל מזהה ה-subnet.</p>`
  },
  files: { "main.tf": `terraform {
  required_providers {
    aws = {
      source = "hashicorp/aws"
    }
  }
}

variable "cidr" {
  type    = string
  default = "10.20.0.0/16"
}

variable "az_count" {
  type    = number
  default = 3
}

variable "nat_per_az" {
  description = "One NAT gateway per zone (true) or one for all (false)"
  type        = bool
  default     = true
}

data "aws_availability_zones" "up" {
  state = "available"
}

resource "aws_vpc" "main" {
  cidr_block           = var.cidr
  enable_dns_hostnames = true
}
` },
  // helpers for the checks
  lib: {
    range(c) { const [ip, b] = c.split("/"), n = ip.split(".").reduce((a, x) => a * 256 + +x, 0); return [n, n + Math.pow(2, 32 - b) - 1, +b]; },
    // the network as a router sees it: per subnet its zone, mask and default route
    net(T, r) {
      const all = Object.entries(T.planned(r)), of = (t) => all.filter(([a]) => a.replace(/^(module\.[^.]+\.)+/, "").startsWith(t + ".")).map(([a, v]) => Object.assign({ addr: a }, v)), vpc = of("aws_vpc")[0], nats = of("aws_nat_gateway"), igws = of("aws_internet_gateway"), eips = of("aws_eip");
      const subs = of("aws_subnet").map(s => {
        const as = of("aws_route_table_association").filter(x => x.subnet_id === s.id); if (as.length !== 1) T.fail(`${s.addr} has ${as.length} route table associations, it must have 1`);
        const rt = of("aws_route_table").find(x => x.id === as[0].route_table_id); if (!rt) T.fail(`the association of ${s.addr} points at a route table that doesn't exist`);
        const d = (rt.route || []).filter(x => x.cidr_block === "0.0.0.0/0"); if (d.length !== 1) T.fail(`the route table of ${s.addr} has ${d.length} routes for 0.0.0.0/0, it must have 1`);
        const nat = nats.find(n => d[0].nat_gateway_id && n.id === d[0].nat_gateway_id), igw = igws.find(n => d[0].gateway_id && n.id === d[0].gateway_id); if (!nat === !igw) T.fail(`the default route of ${s.addr} must go to the internet gateway or to a NAT gateway`);
        return { addr: s.addr, id: s.id, zone: s.availability_zone, cidr: s.cidr_block, bits: INFRA.katas.find(k => k.id === "tf-multi-az-network").lib.range(s.cidr_block)[2], vpc: s.vpc_id, pub: !!igw, ip: !!s.map_public_ip_on_launch, nat };
      });
      if (!subs.length) T.fail("there are no subnets"); return { vpc, nats, igws, eips, subs };
    },
    load: async (T, vars) => INFRA.katas.find(k => k.id === "tf-multi-az-network").lib.net(T, T.valid(await T.apply({ vars }))),
    async layout(T, vars, zones, vb) {
      const n = await INFRA.katas.find(k => k.id === "tf-multi-az-network").lib.load(T, vars), w = JSON.stringify(vars), z = (p) => n.subs.filter(s => s.pub === p).map(s => `${s.zone} /${s.bits}`).sort();
      T.eq(z(false), zones.map(x => `eu-west-1${x} /${vb + 3}`), `private subnets with ${w}`); T.eq(z(true), zones.map(x => `eu-west-1${x} /${vb + 6}`), `public subnets with ${w}`);
      const [lo, hi] = INFRA.katas.find(k => k.id === "tf-multi-az-network").lib.range(n.vpc.cidr_block); for (const s of n.subs) { const [a, b] = INFRA.katas.find(k => k.id === "tf-multi-az-network").lib.range(s.cidr); T.eq(s.vpc, n.vpc.id, `vpc_id of ${s.addr}`); T.ok(a >= lo && b <= hi, `${s.addr} (${s.cidr}) is outside of the VPC ${n.vpc.cidr_block}`); for (const o of n.subs) if (o !== s) { const [c, d] = INFRA.katas.find(k => k.id === "tf-multi-az-network").lib.range(o.cidr); T.ok(b < c || d < a, `${s.addr} (${s.cidr}) overlaps ${o.addr} (${o.cidr})`); } T.eq(s.ip, s.pub, `map_public_ip_on_launch of ${s.addr}`); }
      return n;
    },
    nat(T, n, want) { T.eq(n.nats.length, want, "number of NAT gateways"); T.eq(n.igws.length, 1, "number of internet gateways"); T.eq(n.igws[0].vpc_id, n.vpc.id, "vpc_id of the internet gateway"); const e = n.nats.map(x => x.allocation_id); T.ok(new Set(e).size === want && e.every(x => n.eips.some(y => y.id === x)), "every NAT gateway needs its own aws_eip (allocation_id)"); T.eq(n.eips.length, want, "number of elastic IPs"); return n.nats.map(x => { const s = n.subs.find(y => y.id === x.subnet_id); if (!s || !s.pub) T.fail(`${x.addr} must be in a public subnet`); return [x.id, s.zone]; }); },
    async change(T, a, b) { const x = T.valid(await T.apply({ vars: a })); return T.changes(T.valid(await T.plan({ state: x.state, cloud: x.cloud, vars: b }))).filter(c => c.act !== "no-op"); }
  },
  checks: [
    { t: { en: "Three zones: the right masks, and nothing overlaps", he: "שלושה zones: ה-mask-ים נכונים ושום דבר לא חופף" }, run: async (T) => { await INFRA.katas.find(k => k.id === "tf-multi-az-network").lib.layout(T, {}, ["a", "b", "c"], 16); } },
    { t: { en: "Other sizes work too", he: "גם גדלים אחרים עובדים" }, run: async (T) => { await INFRA.katas.find(k => k.id === "tf-multi-az-network").lib.layout(T, { cidr: "172.18.64.0/18", az_count: 2 }, ["a", "b"], 18); await INFRA.katas.find(k => k.id === "tf-multi-az-network").lib.layout(T, { cidr: "10.9.16.0/20", az_count: 3 }, ["a", "b", "c"], 20); await INFRA.katas.find(k => k.id === "tf-multi-az-network").lib.layout(T, { az_count: 1 }, ["a"], 16); } },
    { t: { en: "One NAT gateway per zone, and each private subnet uses its own", he: "ה-NAT gateway הוא אחד לכל zone, וכל subnet פרטי משתמש בשלו" }, run: async (T) => { const n = await INFRA.katas.find(k => k.id === "tf-multi-az-network").lib.load(T, {}), z = Object.fromEntries(INFRA.katas.find(k => k.id === "tf-multi-az-network").lib.nat(T, n, 3)); for (const s of n.subs.filter(x => !x.pub)) T.eq(z[s.nat.id], s.zone, `zone of the NAT gateway that ${s.addr} uses`); } },
    { t: { en: "With <code>nat_per_az = false</code> there is one NAT gateway for all", he: "עם <code>nat_per_az = false</code> יש NAT gateway אחד לכולם" }, run: async (T) => { const n = await INFRA.katas.find(k => k.id === "tf-multi-az-network").lib.load(T, { nat_per_az: false }); INFRA.katas.find(k => k.id === "tf-multi-az-network").lib.nat(T, n, 1); T.eq(n.subs.filter(x => !x.pub).length, 3, "private subnets behind the NAT gateway"); } },
    { t: { en: "Another zone only adds, and going back only removes it", he: "עוד zone רק מוסיף, וחזרה אחורה רק מסירה אותו" }, run: async (T) => { for (const nat_per_az of [true, false]) { const up = await INFRA.katas.find(k => k.id === "tf-multi-az-network").lib.change(T, { az_count: 2, nat_per_az }, { az_count: 3, nat_per_az }), down = await INFRA.katas.find(k => k.id === "tf-multi-az-network").lib.change(T, { az_count: 3, nat_per_az }, { az_count: 2, nat_per_az }), f = (l, w) => l.filter(x => x.act !== w).map(x => `${x.addr} (${x.act})`).join(", "); T.ok(up.length && down.length, "az_count changes nothing"); T.ok(!f(up, "create"), `from 2 to 3 zones the plan also has: ${f(up, "create")}`); T.ok(!f(down, "delete"), `from 3 to 2 zones the plan also has: ${f(down, "delete")}`); } } },
    { t: { en: "Switching <code>nat_per_az</code> doesn't touch the VPC or the subnets", he: "שינוי של <code>nat_per_az</code> לא נוגע ב-VPC או ב-subnet-ים" }, run: async (T) => { for (const [a, b] of [[true, false], [false, true]]) { const c = await INFRA.katas.find(k => k.id === "tf-multi-az-network").lib.change(T, { nat_per_az: a }, { nat_per_az: b }), bad = c.filter(x => /^aws_(vpc|subnet|internet_gateway)$/.test(x.type)); T.ok(c.length, "nat_per_az changes nothing"); T.ok(!bad.length, `nat_per_az from ${a} to ${b} also changes ${bad.map(x => `${x.addr} (${x.act})`).join(", ")}`); } } },
    { t: { en: "Bad inputs are rejected", he: "קלט שגוי נדחה" }, run: async (T) => { const re = /Invalid value for (input )?variable/; for (const [k, v] of [["cidr", "10.0.0.0/8"], ["cidr", "10.0.0.0/21"], ["cidr", "ten"], ["cidr", "10.0.0.0"], ["az_count", 0], ["az_count", 4], ["az_count", 1.5]]) T.invalid(await T.plan({ vars: { [k]: v } }), re, `${k} = ${v}`); } },
    { t: { en: "The outputs are maps by zone", he: "ה-outputs הם map לפי zone" }, run: async (T) => { const r = T.valid(await T.apply({ vars: { az_count: 2 } })), n = INFRA.katas.find(k => k.id === "tf-multi-az-network").lib.net(T, r), m = (p) => Object.fromEntries(n.subs.filter(s => s.pub === p).map(s => [s.zone, s.id])); T.eq(T.outputs(r), { vpc_id: n.vpc.id, private_subnets: m(false), public_subnets: m(true) }, "outputs"); } }
  ],
  solution: { "main.tf": `terraform {
  required_providers {
    aws = {
      source = "hashicorp/aws"
    }
  }
}

variable "cidr" {
  type    = string
  default = "10.20.0.0/16"

  validation {
    condition     = can(cidrnetmask(var.cidr)) && can(regex("/(16|17|18|19|20)$", var.cidr))
    error_message = "cidr must be a valid network from /16 to /20, for example 10.20.0.0/16."
  }
}

variable "az_count" {
  type    = number
  default = 3

  validation {
    condition     = contains([1, 2, 3], var.az_count)
    error_message = "az_count must be 1, 2 or 3."
  }
}

variable "nat_per_az" {
  description = "One NAT gateway per zone (true) or one for all (false)"
  type        = bool
  default     = true
}

data "aws_availability_zones" "up" {
  state = "available"
}

locals {
  names = slice(data.aws_availability_zones.up.names, 0, var.az_count)
  zones = { for i, name in local.names : name => i }

  # The VPC is 8 blocks of +3 bits. Blocks 0 to 2 are the private subnets, and block 7 is cut
  # into 8 small ones (+6 bits) for the public subnets. Blocks 3 to 6 stay free.
  private = { for name, i in local.zones : name => cidrsubnet(var.cidr, 3, i) }
  public  = { for name, i in local.zones : name => cidrsubnet(var.cidr, 6, 56 + i) }

  # the zones that have a NAT gateway, and which one each zone uses
  nat_zones = var.nat_per_az ? toset(local.names) : toset([local.names[0]])
  nat_of    = { for name in local.names : name => var.nat_per_az ? name : local.names[0] }
}

resource "aws_vpc" "main" {
  cidr_block           = var.cidr
  enable_dns_hostnames = true
}

resource "aws_subnet" "private" {
  for_each          = local.private
  vpc_id            = aws_vpc.main.id
  cidr_block        = each.value
  availability_zone = each.key
  tags              = { Name = "private-\${each.key}" }
}

resource "aws_subnet" "public" {
  for_each                = local.public
  vpc_id                  = aws_vpc.main.id
  cidr_block              = each.value
  availability_zone       = each.key
  map_public_ip_on_launch = true
  tags                    = { Name = "public-\${each.key}" }
}

resource "aws_internet_gateway" "main" {
  vpc_id = aws_vpc.main.id
}

resource "aws_route_table" "public" {
  vpc_id = aws_vpc.main.id
  route {
    cidr_block = "0.0.0.0/0"
    gateway_id = aws_internet_gateway.main.id
  }
}

resource "aws_route_table_association" "public" {
  for_each       = aws_subnet.public
  subnet_id      = each.value.id
  route_table_id = aws_route_table.public.id
}

resource "aws_eip" "nat" {
  for_each = local.nat_zones
  domain   = "vpc"
}

resource "aws_nat_gateway" "main" {
  for_each      = local.nat_zones
  allocation_id = aws_eip.nat[each.key].id
  subnet_id     = aws_subnet.public[each.key].id
  depends_on    = [aws_internet_gateway.main]
}

resource "aws_route_table" "private" {
  for_each = local.zones
  vpc_id   = aws_vpc.main.id
  route {
    cidr_block     = "0.0.0.0/0"
    nat_gateway_id = aws_nat_gateway.main[local.nat_of[each.key]].id
  }
}

resource "aws_route_table_association" "private" {
  for_each       = aws_subnet.private
  subnet_id      = each.value.id
  route_table_id = aws_route_table.private[each.key].id
}

output "vpc_id" {
  value = aws_vpc.main.id
}

output "private_subnets" {
  value = { for name, s in aws_subnet.private : name => s.id }
}

output "public_subnets" {
  value = { for name, s in aws_subnet.public : name => s.id }
}
` },
  hints: [
    { en: `Start from a map <code>zones = { eu-west-1a = 0, ... }</code> in <code>locals</code>, and use it in every <code>for_each</code>. The number of a zone never changes when you add another.`, he: `התחל מ-map ב-<code>locals</code>: <code>zones = { eu-west-1a = 0, ... }</code>, והשתמש בו בכל <code>for_each</code>. המספר של zone לא משתנה כשמוסיפים עוד אחד.` },
    { en: `A block with 3 new bits holds 8 blocks with 6 new bits. The private subnets take the big blocks 0 to 2, so the public numbers must start at 24 or higher, for example <code>56 + i</code>.`, he: `בלוק עם 3 ביטים חדשים מכיל 8 בלוקים עם 6 ביטים חדשים. ה-subnet-ים הפרטיים תופסים את הבלוקים הגדולים 0 עד 2, ולכן המספרים של הציבוריים מתחילים מ-24 ומעלה, למשל <code>56 + i</code>.` },
    { en: `Make two locals for the NAT: the set of zones that have one (all, or only the first), and a map from each zone to the zone of its NAT. The private route table reads <code>aws_nat_gateway.main[local.nat_of[each.key]].id</code>.`, he: `צור שני locals בשביל ה-NAT: קבוצת ה-zones שיש בהם NAT (כולם, או רק הראשון), ו-map מכל zone אל ה-zone של ה-NAT שלו. ה-route table הפרטי קורא את <code>aws_nat_gateway.main[local.nat_of[each.key]].id</code>.` }
  ],
  lessons: ["net-vpc"],
  after: {
    en: `<ul><li>A classic (zonal) NAT gateway lives in one zone. With one for all, the failure of its zone cuts the internet for every zone, and traffic from the others also pays for crossing zones. It is a fair saving for dev, not for prod.</li><li>NAT also charges per GB. A gateway endpoint for S3 and DynamoDB is free and takes that traffic off the NAT.</li><li>AWS keeps 5 addresses in every subnet, and a subnet is never smaller than <code>/28</code>.</li><li><code>aws_availability_zones</code> can return a new zone one day. If it sorts before the others, positions move. In production write the zone names in a variable, and exclude local zones with a filter.</li><li>On EKS with the default VPC CNI every Pod takes an address from the subnet. That is why the private subnets are the big ones.</li></ul>`,
    he: `<ul><li>ה-NAT gateway הרגיל (zonal) חי ב-zone אחד. כשיש אחד לכולם, נפילה של ה-zone שלו מנתקת את כולם מהאינטרנט, והתעבורה מהאחרים גם משלמת על מעבר בין zones. זה חיסכון הוגן ל-dev, לא ל-prod.</li><li>על NAT משלמים גם לפי GB. ה-gateway endpoint ל-S3 ול-DynamoDB הוא בחינם, ומוריד את התעבורה הזאת מה-NAT.</li><li>בכל subnet, AWS שומר 5 כתובות לעצמו, ו-subnet אף פעם לא קטן מ-<code>/28</code>.</li><li>ה-data source <code>aws_availability_zones</code> יכול להחזיר יום אחד zone חדש. אם הוא ממוין לפני האחרים, המיקומים זזים. ב-production כתוב את שמות ה-zones במשתנה, וסנן החוצה local zones עם filter.</li><li>ב-EKS עם ה-VPC CNI הרגיל כל Pod לוקח כתובת מה-subnet. לכן ה-subnet-ים הפרטיים הם הגדולים.</li></ul>`
  }
},
{
  id: "tf-guardrails", track: "terraform", level: 4, kind: "write", minutes: 40,
  title: { en: "Guardrails: conditions, checks, and letting go without destroying", he: "מעקות בטיחות: תנאים, בדיקות, ושחרור משאב בלי להשמיד" },
  why: { en: "The plan was valid, the review was approved, and production got a database in one zone without backups. Rules that live in a wiki don't stop a plan. Rules in the code do.", he: "ה-plan היה תקין, ה-review אושר, ו-production קיבל database ב-zone אחד בלי גיבויים. כללים שכתובים ב-wiki לא עוצרים plan. כללים בקוד כן." },
  learn: {
    en: `<p>There are four places for a rule. Choose by what it needs to know and by what should happen:</p>
<table><tr><th>Where</th><th>When it runs</th><th>If it fails</th></tr><tr><td><code>validation</code> in a variable</td><td>first, on the inputs</td><td>stops</td></tr><tr><td><code>precondition</code> in <code>lifecycle</code></td><td>before this object is planned; it can use anything</td><td>stops</td></tr><tr><td><code>postcondition</code> in <code>lifecycle</code></td><td>after it was read or created; it sees the result as <code>self</code></td><td>stops everything that depends on it</td></tr><tr><td><code>check</code> block</td><td>at the end of every plan and apply</td><td>only a warning</td></tr></table>
<pre>data "aws_ami" "base" {
  most_recent = true
  owners      = ["self"]

  lifecycle {
    postcondition {
      condition     = startswith(self.name, "al2023")
      error_message = "\${self.id} is \${self.name}, not Amazon Linux 2023."
    }
  }
}

check "certificate" {
  assert {
    condition     = var.days_left &gt; 14
    error_message = "The certificate ends in \${var.days_left} days."
  }
}</pre>
<p><b>Letting go:</b> when you delete a resource block, the plan destroys the object. A <code>removed</code> block takes it out of the state and leaves it running (Terraform 1.7):</p>
<pre>removed {
  from = aws_sns_topic.alerts
  lifecycle {
    destroy = false
  }
}</pre>
<p>The resource block itself must be gone, and so must every reference to it.</p>`,
    he: `<p>יש ארבעה מקומות לכלל. בוחרים לפי מה שהוא צריך לדעת ולפי מה שצריך לקרות:</p>
<table><tr><th>איפה</th><th>מתי זה רץ</th><th>אם זה נכשל</th></tr><tr><td><code>validation</code> בתוך משתנה</td><td>ראשון, על הקלט</td><td>עוצר</td></tr><tr><td><code>precondition</code> בתוך <code>lifecycle</code></td><td>לפני התכנון של האובייקט הזה. יכול להשתמש בכל דבר</td><td>עוצר</td></tr><tr><td><code>postcondition</code> בתוך <code>lifecycle</code></td><td>אחרי שהאובייקט נקרא או נוצר. רואה את התוצאה בתור <code>self</code></td><td>עוצר את כל מי שתלוי בו</td></tr><tr><td>בלוק <code>check</code></td><td>בסוף כל plan ו-apply</td><td>רק אזהרה</td></tr></table>
<pre>data "aws_ami" "base" {
  most_recent = true
  owners      = ["self"]

  lifecycle {
    postcondition {
      condition     = startswith(self.name, "al2023")
      error_message = "\${self.id} is \${self.name}, not Amazon Linux 2023."
    }
  }
}

check "certificate" {
  assert {
    condition     = var.days_left &gt; 14
    error_message = "The certificate ends in \${var.days_left} days."
  }
}</pre>
<p><b>שחרור:</b> כשמוחקים בלוק של resource, ה-plan משמיד את האובייקט. בלוק <code>removed</code> מוציא אותו מה-state ומשאיר אותו לרוץ (מגרסה 1.7 של Terraform):</p>
<pre>removed {
  from = aws_sns_topic.alerts
  lifecycle {
    destroy = false
  }
}</pre>
<p>הבלוק של ה-resource עצמו צריך להיעלם, וגם כל הפניה אליו.</p>`
  },
  task: {
    en: `<p>This code is deployed in dev. Add the guardrails. Keep the variables and the addresses:</p><ol><li><b>In prod</b> (<code>env = "prod"</code>) the plan fails if <code>multi_az</code> is <code>false</code>, or if <code>backup_days</code> is less than 7. In other environments both are allowed.</li><li><b>Subnets:</b> the plan fails if one of the subnets in <code>subnet_ids</code> isn't in <code>vpc_id</code>, and the message has the id of that subnet. It also fails if the subnets together cover fewer than 2 zones. This is true in every environment.</li><li><b>Logs:</b> when <code>log_days</code> is less than 30, the plan and the apply still work, but print a warning.</li><li><b>The audit bucket</b> (<code>aws_s3_bucket.audit</code> and its versioning) now belongs to the security team. It leaves this state, and both stay in the account untouched. The export role still needs access to the bucket, so its policy must not change.</li></ol><p>With today's values the plan changes nothing and destroys nothing. After the apply, the next plan is empty.</p>`,
    he: `<p>הקוד הזה פרוס ב-dev. הוסף את המעקות. השאר את המשתנים ואת הכתובות:</p><ol><li><b>ב-prod</b> (<code>env = "prod"</code>) ה-plan נכשל אם <code>multi_az</code> הוא <code>false</code>, או אם <code>backup_days</code> קטן מ-7. בסביבות אחרות שניהם מותרים.</li><li><b>רשתות subnet:</b> ה-plan נכשל אם אחד ה-subnet-ים ב-<code>subnet_ids</code> לא נמצא ב-<code>vpc_id</code>, ובהודעה מופיע המזהה של אותו subnet. הוא נכשל גם אם כל ה-subnet-ים יחד מכסים פחות מ-2 zones. זה נכון בכל סביבה.</li><li><b>לוגים:</b> כש-<code>log_days</code> קטן מ-30, ה-plan וה-apply עדיין עובדים, אבל מדפיסים אזהרה.</li><li><b>ה-bucket של audit</b> (המשאב <code>aws_s3_bucket.audit</code> וה-versioning שלו) שייך עכשיו לצוות האבטחה. הוא יוצא מה-state הזה, ושניהם נשארים בחשבון בלי שינוי. ה-export role עדיין צריך גישה ל-bucket, ולכן אסור שה-policy שלו ישתנה.</li></ol><p>עם הערכים של היום ה-plan לא משנה ולא משמיד כלום. אחרי ה-apply, ה-plan הבא ריק.</p>`
  },
  files: { "main.tf": `terraform {
  required_providers {
    aws = {
      source = "hashicorp/aws"
    }
  }
}

variable "env" {
  type    = string
  default = "dev"
}

variable "vpc_id" {
  type    = string
  default = "vpc-0shop"
}

variable "subnet_ids" {
  type    = list(string)
  default = ["subnet-0aaa", "subnet-0bbb"]
}

variable "multi_az" {
  type    = bool
  default = false
}

variable "backup_days" {
  type    = number
  default = 1
}

variable "log_days" {
  type    = number
  default = 30
}

data "aws_subnet" "db" {
  for_each = toset(var.subnet_ids)
  id       = each.key
}

resource "aws_db_subnet_group" "main" {
  name       = "shop"
  subnet_ids = [for s in data.aws_subnet.db : s.id]
}

resource "aws_db_instance" "main" {
  identifier              = "shop"
  engine                  = "postgres"
  instance_class          = "db.t4g.medium"
  allocated_storage       = 100
  storage_encrypted       = true
  db_subnet_group_name    = aws_db_subnet_group.main.name
  multi_az                = var.multi_az
  backup_retention_period = var.backup_days
}

resource "aws_cloudwatch_log_group" "db" {
  name              = "/shop/db"
  retention_in_days = var.log_days
}

resource "aws_s3_bucket" "audit" {
  bucket = "acme-audit"
}

resource "aws_s3_bucket_versioning" "audit" {
  bucket = aws_s3_bucket.audit.id
  versioning_configuration {
    status = "Enabled"
  }
}

resource "aws_iam_role" "export" {
  name = "db-export"
  assume_role_policy = jsonencode({
    Version   = "2012-10-17"
    Statement = [{ Effect = "Allow", Action = "sts:AssumeRole", Principal = { Service = "export.rds.amazonaws.com" } }]
  })
}

resource "aws_iam_role_policy" "export" {
  name = "write-audit"
  role = aws_iam_role.export.id
  policy = jsonencode({
    Version   = "2012-10-17"
    Statement = [{ Effect = "Allow", Action = "s3:PutObject", Resource = "\${aws_s3_bucket.audit.arn}/*" }]
  })
}
` },
  // helpers for the checks
  lib: {
    subnets: () => Object.fromEntries([["0aaa", "0shop", "a"], ["0bbb", "0shop", "b"], ["0ccc", "0shop", "a"], ["0ddd", "0other", "c"]].map(([i, v, z], n) => ["aws_subnet/subnet-" + i, { id: "subnet-" + i, vpc_id: "vpc-" + v, cidr_block: `10.0.${n}.0/24`, availability_zone: "eu-west-1" + z }])),
    async dev(T) { const r = T.valid(await T.tf("apply", { files: INFRA.katas.find(k => k.id === "tf-guardrails").files, cloud: INFRA.katas.find(k => k.id === "tf-guardrails").lib.subnets() })); return { state: r.state, cloud: r.cloud }; },
    async plan(T, vars) { return T.plan(Object.assign(await INFRA.katas.find(k => k.id === "tf-guardrails").lib.dev(T), { vars })); },
    async stops(T, vars, what, id) { const r = await INFRA.katas.find(k => k.id === "tf-guardrails").lib.plan(T, vars), e = T.invalid(r, /condition failed|Invalid value for (input )?variable|assertion failed/i, what); if (id) T.ok(r.diags.some(d => d.severity === "error" && d.detail.includes(id)), `the error for ${what} doesn't have the id ${id}:\n${e.slice(0, 300)}`); },
    async runs(T, vars, what) { const e = T.errors(await INFRA.katas.find(k => k.id === "tf-guardrails").lib.plan(T, vars)); T.ok(!e.length, `${what} must be allowed, but the plan fails:\n${e.join("\n").slice(0, 400)}`); },
    prod: { env: "prod", multi_az: true, backup_days: 7 }
  },
  preview: { cmd: "terraform plan", run: async (T) => (await INFRA.katas.find(k => k.id === "tf-guardrails").lib.plan(T, {})).text },
  checks: [
    { t: { en: "In prod a single zone or few backups stop the plan", he: "ב-prod, zone אחד או מעט גיבויים עוצרים את ה-plan" }, run: async (T) => { const L = INFRA.katas.find(k => k.id === "tf-guardrails").lib; await L.stops(T, { ...L.prod, multi_az: false }, "prod without multi_az"); await L.stops(T, { ...L.prod, backup_days: 6 }, "prod with backup_days = 6"); await L.runs(T, L.prod, "prod with multi_az and 7 days"); await L.runs(T, { env: "staging", multi_az: false, backup_days: 0 }, "staging without backups"); } },
    { t: { en: "A subnet of another VPC stops the plan, and the message names it", he: "רשת subnet של VPC אחר עוצרת את ה-plan, וההודעה מזכירה אותה" }, run: async (T) => { await INFRA.katas.find(k => k.id === "tf-guardrails").lib.stops(T, { subnet_ids: ["subnet-0aaa", "subnet-0bbb", "subnet-0ddd"] }, "a subnet of another VPC", "subnet-0ddd"); await INFRA.katas.find(k => k.id === "tf-guardrails").lib.runs(T, { subnet_ids: ["subnet-0bbb", "subnet-0ccc"] }, "two subnets of this VPC in two zones"); } },
    { t: { en: "Subnets in a single zone stop the plan", he: "רשתות subnet ב-zone אחד עוצרות את ה-plan" }, run: async (T) => { await INFRA.katas.find(k => k.id === "tf-guardrails").lib.stops(T, { subnet_ids: ["subnet-0aaa", "subnet-0ccc"] }, "two subnets in the same zone"); await INFRA.katas.find(k => k.id === "tf-guardrails").lib.stops(T, { subnet_ids: ["subnet-0aaa"] }, "one subnet"); } },
    { t: { en: "Short log retention is only a warning", he: "שמירת לוגים קצרה היא רק אזהרה" }, run: async (T) => { const w = (r) => (r.diags || []).filter(d => d.severity === "warning" && /check|assert/i.test(d.summary)), d = await INFRA.katas.find(k => k.id === "tf-guardrails").lib.dev(T), a = T.valid(await T.apply({ ...d, vars: { log_days: 7 } })); T.ok(w(a).length, "log_days = 7 gives no warning from a check block"); T.eq(T.planned(a, "aws_cloudwatch_log_group.db").retention_in_days, 7, "retention after the apply"); T.ok(!w(await INFRA.katas.find(k => k.id === "tf-guardrails").lib.plan(T, { log_days: 30 })).length, "log_days = 30 gives a warning, but it is allowed"); } },
    { t: { en: "The audit bucket leaves the state and stays in the account", he: "ה-bucket של audit יוצא מה-state ונשאר בחשבון" }, run: async (T) => { const d = await INFRA.katas.find(k => k.id === "tf-guardrails").lib.dev(T), a = T.valid(await T.apply(d)), left = Object.keys(T.planned(a)).filter(x => x.startsWith("aws_s3_")); T.ok(!left.length, "still in the state: " + left.join(", ")); for (const k of ["aws_s3_bucket/acme-audit", "aws_s3_bucket_versioning/acme-audit"]) T.eq(a.cloud[k], d.cloud[k], `${k} in the account`); } },
    { t: { en: "With today's values nothing changes, and the next plan is empty", he: "עם הערכים של היום שום דבר לא משתנה, וה-plan הבא ריק" }, run: async (T) => { const d = await INFRA.katas.find(k => k.id === "tf-guardrails").lib.dev(T), show = (l) => l.map(x => `${x.addr} (${x.act})`).join(", "), p = T.valid(await T.plan(d)), c = T.changes(p).filter(x => x.act !== "no-op"); T.eq(c.map(x => `${x.addr} ${x.act}`).sort(), ["aws_s3_bucket.audit forget", "aws_s3_bucket_versioning.audit forget"], "changes in the plan"); const a = T.valid(await T.apply(d)), n = T.changes(T.valid(await T.plan({ state: a.state, cloud: a.cloud }))).filter(x => x.act !== "no-op"); T.ok(!n.length, "the next plan has: " + show(n)); } }
  ],
  solution: { "main.tf": `terraform {
  required_providers {
    aws = {
      source = "hashicorp/aws"
    }
  }
}

variable "env" {
  type    = string
  default = "dev"
}

variable "vpc_id" {
  type    = string
  default = "vpc-0shop"
}

variable "subnet_ids" {
  type    = list(string)
  default = ["subnet-0aaa", "subnet-0bbb"]
}

variable "multi_az" {
  type    = bool
  default = false
}

variable "backup_days" {
  type    = number
  default = 1
}

variable "log_days" {
  type    = number
  default = 30
}

locals {
  audit_bucket_arn = "arn:aws:s3:::acme-audit" # owned by the security team
}

data "aws_subnet" "db" {
  for_each = toset(var.subnet_ids)
  id       = each.key

  lifecycle {
    postcondition {
      condition     = self.vpc_id == var.vpc_id
      error_message = "\${self.id} is in \${self.vpc_id}, not in \${var.vpc_id}."
    }
  }
}

resource "aws_db_subnet_group" "main" {
  name       = "shop"
  subnet_ids = [for s in data.aws_subnet.db : s.id]

  lifecycle {
    precondition {
      condition     = length(distinct([for s in data.aws_subnet.db : s.availability_zone])) >= 2
      error_message = "The subnets must cover at least 2 availability zones."
    }
  }
}

resource "aws_db_instance" "main" {
  identifier              = "shop"
  engine                  = "postgres"
  instance_class          = "db.t4g.medium"
  allocated_storage       = 100
  storage_encrypted       = true
  db_subnet_group_name    = aws_db_subnet_group.main.name
  multi_az                = var.multi_az
  backup_retention_period = var.backup_days

  lifecycle {
    precondition {
      condition     = var.env != "prod" || var.multi_az
      error_message = "In prod the database must have multi_az = true."
    }
    precondition {
      condition     = var.env != "prod" || var.backup_days >= 7
      error_message = "In prod backup_days must be at least 7, not \${var.backup_days}."
    }
  }
}

resource "aws_cloudwatch_log_group" "db" {
  name              = "/shop/db"
  retention_in_days = var.log_days
}

check "log_retention" {
  assert {
    condition     = aws_cloudwatch_log_group.db.retention_in_days >= 30
    error_message = "The database logs are kept for less than 30 days."
  }
}

removed {
  from = aws_s3_bucket.audit
  lifecycle {
    destroy = false
  }
}

removed {
  from = aws_s3_bucket_versioning.audit
  lifecycle {
    destroy = false
  }
}

resource "aws_iam_role" "export" {
  name = "db-export"
  assume_role_policy = jsonencode({
    Version   = "2012-10-17"
    Statement = [{ Effect = "Allow", Action = "sts:AssumeRole", Principal = { Service = "export.rds.amazonaws.com" } }]
  })
}

resource "aws_iam_role_policy" "export" {
  name = "write-audit"
  role = aws_iam_role.export.id
  policy = jsonencode({
    Version   = "2012-10-17"
    Statement = [{ Effect = "Allow", Action = "s3:PutObject", Resource = "\${local.audit_bucket_arn}/*" }]
  })
}
` },
  hints: [
    { en: `"Only in prod" is written as <code>var.env != "prod" || var.multi_az</code>: either it isn't prod, or the rule is kept. Put it in a <code>precondition</code> of the database.`, he: `את "רק ב-prod" כותבים כך: <code>var.env != "prod" || var.multi_az</code>. או שזה לא prod, או שהכלל מתקיים. שים את זה ב-<code>precondition</code> של ה-database.` },
    { en: `A <code>postcondition</code> on the data source sees one subnet as <code>self</code>, so its message can have <code>self.id</code>. The number of zones needs all the subnets, so it belongs in the subnet group: <code>length(distinct([for s in data.aws_subnet.db : s.availability_zone]))</code>.`, he: `בלוק <code>postcondition</code> על ה-data source רואה subnet אחד בתור <code>self</code>, ולכן ההודעה שלו יכולה לכלול את <code>self.id</code>. בשביל מספר ה-zones צריך את כל ה-subnet-ים, ולכן המקום שלו הוא ב-subnet group: <code>length(distinct([for s in data.aws_subnet.db : s.availability_zone]))</code>.` },
    { en: `Two <code>removed</code> blocks, one per resource, and delete both resource blocks. The policy of the export role then needs the ARN as text: <code>arn:aws:s3:::acme-audit</code>.`, he: `שני בלוקים של <code>removed</code>, אחד לכל resource, ומחק את שני הבלוקים של ה-resource-ים. ה-policy של ה-export role צריך אז את ה-ARN כטקסט: <code>arn:aws:s3:::acme-audit</code>.` }
  ],
  lessons: ["staff-terraform-at-scale"],
  after: {
    en: `<ul><li>A condition with a value that is known only after the apply is checked during the apply. By then some resources may already exist. Try to build conditions from values that the plan knows.</li><li>A <code>postcondition</code> on a resource doesn't undo anything. The object was already created; only what depends on it stops.</li><li>Nobody reads warnings in a green pipeline. Send the failed checks from <code>terraform show -json</code> to an alert.</li><li>These rules protect one project. A rule for the whole company belongs in a policy tool (OPA, Sentinel) or in an SCP, where a project can't delete it.</li><li>After <code>removed</code>, the new owner should import the bucket the same day. An object that is in no state gets no updates and no review.</li></ul>`,
    he: `<ul><li>תנאי עם ערך שידוע רק אחרי ה-apply נבדק בזמן ה-apply. אז כבר יכולים להיות משאבים שנוצרו. נסה לבנות תנאים מערכים שה-plan מכיר.</li><li>בלוק <code>postcondition</code> על resource לא מבטל כלום. האובייקט כבר נוצר, ורק מה שתלוי בו נעצר.</li><li>אף אחד לא קורא אזהרות ב-pipeline ירוק. שלח את הבדיקות שנכשלו מתוך <code>terraform show -json</code> להתראה.</li><li>הכללים האלה מגינים על פרויקט אחד. כלל לכל החברה שייך לכלי policy (OPA, Sentinel) או ל-SCP, ששם פרויקט לא יכול למחוק אותו.</li><li>אחרי <code>removed</code>, הבעלים החדש צריך לעשות import ל-bucket עוד באותו יום. אובייקט שלא נמצא באף state לא מקבל עדכונים ולא review.</li></ul>`
  }
}
);
