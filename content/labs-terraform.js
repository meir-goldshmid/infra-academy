/* Hands-on labs: Terraform (azurerm 4.x on a simulated Azure subscription). Junior to Staff/Principal.
   Engine: js/labs-terraform.js (HCL parser, plan/apply, state, workspaces, remote backend + locks, drift, import, moved).
   Format: CONTENT_SCHEMA.md ("Labs"). Every lab's solution is played by node tools/test-labs.js. */
(function () {
  const I = window.INFRA = window.INFRA || {}; I.labs = I.labs || [];
  const TF = () => I.labEngine.tf;
  const any = (Q, f) => Q.tf.any(f);
  // the literal values of a .tfvars / .tf file's top-level attributes (null if it doesn't parse)
  function hclVals(Q, p) {
    const s = Q.file(p); if (s == null) return null;
    try { const b = I.labEngine.hcl.parse(s, p); const o = {}; Object.entries(b.attrs).forEach(([k, a]) => { if (a.e.t === "lit") o[k] = a.e.v; }); return o; } catch (e) { return null; }
  }
  const VERSIONS = `terraform {
  required_version = ">= 1.9"

  required_providers {
    azurerm = {
      source  = "hashicorp/azurerm"
      version = "~> 4.0"
    }
  }
}

provider "azurerm" {
  features {}
}
`;
  const versionsRemote = (key) => `terraform {
  required_version = ">= 1.9"

  required_providers {
    azurerm = {
      source  = "hashicorp/azurerm"
      version = "~> 4.0"
    }
  }

  backend "azurerm" {
    resource_group_name  = "rg-tfstate"
    storage_account_name = "sttfstateacme"
    container_name       = "tfstate"
    key                  = "${key}"
    use_azuread_auth     = true
  }
}

provider "azurerm" {
  features {}
}
`;
  const LESSONS = ["terraform-step-by-step", "cloud-iac", "terraform-production-workflow"];

  // ======================================================================
  // 1. Junior: first infrastructure
  // ======================================================================
  const D1 = "/home/dev/infra/shop-images";
  I.labs.push({
    id: "tf-first-infra", topic: "terraform", level: 1, icon: "🏗", minutes: 25,
    title: { en: "Terraform: your first infrastructure, from init to output", he: "Terraform: התשתית הראשונה שלך, מ-init עד output" },
    brief: {
      en: "The shop team needs a storage account for product images in <b>dev</b>, and they want it in code, not clicked in the portal. A teammate started <code>main.tf</code> and left: the resource group is missing, the storage account name is invalid, and the file is a formatting mess. You will run the full loop every Terraform user runs a hundred times a week: <b>init → validate → fmt → plan → apply → output</b>, and look inside the state file to see what Terraform remembers. Open files in the editor (<code>nano main.tf</code>) and press Save.",
      he: "צוות ה-shop צריך storage account לתמונות מוצרים ב-<b>dev</b>, והם רוצים אותו בקוד, לא בקליקים ב-portal. חבר צוות התחיל את <code>main.tf</code> ועזב: חסר resource group, השם של ה-storage account לא חוקי, והקובץ מבולגן. תריץ את הלולאה שכל מי שעובד עם Terraform מריץ מאה פעמים בשבוע: <b>init ← validate ← fmt ← plan ← apply ← output</b>, ותציץ לתוך קובץ ה-state כדי לראות מה Terraform זוכר. פתח קבצים בעורך (<code>nano main.tf</code>) ולחץ Save."
    },
    lessons: LESSONS.concat(["azure-storage-account"]),
    commands: ["alias tf=terraform", "terraform init", "terraform validate", "terraform fmt [-check] [-diff]", "terraform plan [-out=tfplan]", "terraform show tfplan", "terraform apply tfplan", "terraform output [-raw NAME] [-json]", "terraform state list | show ADDR", "terraform console (echo 'expr' | terraform console)", "nano main.tf / nano outputs.tf", "cat terraform.tfstate", "az group list -o table", "az storage account list -o table"],
    view: [],
    setup(W, E) {
      E.tf.setup(W, { dir: D1, files: {
        "versions.tf": VERSIONS,
        "main.tf": `# The shop team needs a storage account for product images in dev.
# TODO: add the resource group "rg" here (name rg-shop-dev, location westeurope).

resource "azurerm_storage_account" "images" {
name = "st-shop-images-dev"
  resource_group_name = azurerm_resource_group.rg.name
    location = azurerm_resource_group.rg.location
  account_tier = "Standard"
  account_replication_type = "LRS"

  tags = {
    team = "shop"
    env = "dev"
  }
}
`
      } });
    },
    tasks: [
      { id: "alias", t: { en: "You will type <code>terraform</code> a lot. Make the short alias every Terraform user has: <code>tf</code>.", he: "אתה הולך להקליד <code>terraform</code> הרבה. צור את הקיצור שיש לכל מי שעובד עם Terraform: <code>tf</code>." },
        why: { en: "Now <code>tf plan</code> = <code>terraform plan</code>. In your real shell put it in <code>~/.bashrc</code> or <code>~/.zshrc</code>. Teams often add <code>tfp</code>, <code>tfa</code> too; keep <code>apply</code> long enough that you never run it by accident.", he: "עכשיו <code>tf plan</code> = <code>terraform plan</code>. ב-shell האמיתי שלך שים את זה ב-<code>~/.bashrc</code> או <code>~/.zshrc</code>. צוותים מוסיפים לפעמים גם <code>tfp</code> ו-<code>tfa</code>; תשאיר את <code>apply</code> ארוך מספיק כדי שלא תריץ אותו בטעות." },
        hints: [{ en: "The shell command is <code>alias NAME=VALUE</code>.", he: "פקודת ה-shell היא <code>alias NAME=VALUE</code>." }, { en: "<code>alias tf=terraform</code>", he: "<code>alias tf=terraform</code>" }],
        check: (Q) => !!(Q.W.aliases && Q.W.aliases.tf === "terraform") },
      { id: "init", t: { en: "Prepare the folder: download the azurerm provider and create the lock file.", he: "הכן את התיקייה: הורד את ה-provider של azurerm וצור את קובץ ה-lock." },
        why: { en: "<code>init</code> read <code>versions.tf</code>, found the constraint <code>~&gt; 4.0</code>, downloaded azurerm 4.14.0 into <code>.terraform/</code> and wrote <code>.terraform.lock.hcl</code> with the exact version and its hashes. Commit the lock file so every laptop and every CI run uses the same provider; add <code>.terraform/</code> to <code>.gitignore</code>.", he: "<code>init</code> קרא את <code>versions.tf</code>, מצא את האילוץ <code>~&gt; 4.0</code>, הוריד את azurerm 4.14.0 לתוך <code>.terraform/</code> וכתב את <code>.terraform.lock.hcl</code> עם הגרסה המדויקת וה-hashes שלה. עשה commit לקובץ ה-lock כדי שכל מחשב וכל ריצת CI ישתמשו באותו provider; את <code>.terraform/</code> הוסף ל-<code>.gitignore</code>." },
        hints: [{ en: "It's the first command in every Terraform folder.", he: "זו הפקודה הראשונה בכל תיקיית Terraform." }, { en: "<code>tf init</code>, then <code>ls -la</code> to see what it created.", he: "<code>tf init</code>, ואז <code>ls -la</code> כדי לראות מה הוא יצר." }],
        check: (Q) => Q.tf.inited(D1) },
      { id: "rg", t: { en: "Open <code>main.tf</code> and replace the TODO with a resource group: address <code>azurerm_resource_group.rg</code>, name <code>rg-shop-dev</code>, location <code>westeurope</code>.", he: "פתח את <code>main.tf</code> והחלף את ה-TODO ב-resource group: כתובת <code>azurerm_resource_group.rg</code>, שם <code>rg-shop-dev</code>, מיקום <code>westeurope</code>." },
        why: { en: "A resource block is <code>resource \"TYPE\" \"LOCAL_NAME\" { ... }</code>. The type comes from the provider; the local name is yours and only exists inside Terraform: together they make the <b>address</b> <code>azurerm_resource_group.rg</code>. The storage account already points at it with <code>azurerm_resource_group.rg.name</code>, which also tells Terraform to create the group first.", he: "בלוק resource הוא <code>resource \"TYPE\" \"LOCAL_NAME\" { ... }</code>. ה-type מגיע מה-provider; ה-local name שלך וקיים רק בתוך Terraform: ביחד הם יוצרים את ה-<b>כתובת</b> <code>azurerm_resource_group.rg</code>. ה-storage account כבר מצביע עליו עם <code>azurerm_resource_group.rg.name</code>, וזה גם אומר ל-Terraform ליצור קודם את הקבוצה." },
        hints: [{ en: "<code>nano main.tf</code>. The block needs two arguments: <code>name</code> and <code>location</code>.", he: "<code>nano main.tf</code>. הבלוק צריך שני ארגומנטים: <code>name</code> ו-<code>location</code>." }, { en: "<pre>resource \"azurerm_resource_group\" \"rg\" {\n  name     = \"rg-shop-dev\"\n  location = \"westeurope\"\n}</pre>", he: "<pre>resource \"azurerm_resource_group\" \"rg\" {\n  name     = \"rg-shop-dev\"\n  location = \"westeurope\"\n}</pre>" }],
        check: (Q) => Q.tf.litAttr(D1, "azurerm_resource_group.rg", "name") === "rg-shop-dev" && String(Q.tf.litAttr(D1, "azurerm_resource_group.rg", "location") || "").toLowerCase().replace(/\s/g, "") === "westeurope" },
      { id: "validate", t: { en: "Run <code>validate</code>. The provider rejects the storage account name: read the rule in the error, fix the name in <code>main.tf</code>, and validate again until it says <b>Success</b>.", he: "הרץ <code>validate</code>. ה-provider דוחה את השם של ה-storage account: קרא את הכלל בשגיאה, תקן את השם ב-<code>main.tf</code>, והרץ validate שוב עד שיופיע <b>Success</b>." },
        why: { en: "Storage account names are part of a public DNS name (<code>NAME.blob.core.windows.net</code>), so Azure allows only 3 to 24 lowercase letters and digits, unique across all of Azure. <code>validate</code> runs the provider's own checks without touching the cloud, so mistakes like this die on your laptop or in the PR, not halfway through an apply.", he: "שמות של storage account הם חלק משם DNS ציבורי (<code>NAME.blob.core.windows.net</code>), ולכן Azure מאפשר רק 3 עד 24 אותיות קטנות וספרות, ייחודיים בכל Azure. <code>validate</code> מריץ את הבדיקות של ה-provider עצמו בלי לגעת בענן, כך שטעויות כאלה מתות על המחשב שלך או ב-PR, לא באמצע apply." },
        hints: [{ en: "<code>tf validate</code>. The rule: lowercase letters and numbers only, 3 to 24 characters.", he: "<code>tf validate</code>. הכלל: רק אותיות קטנות וספרות, 3 עד 24 תווים." }, { en: "Use <code>stshopimagesdev</code>, then <code>tf validate</code> again.", he: "השתמש ב-<code>stshopimagesdev</code>, ואז <code>tf validate</code> שוב." }],
        check: (Q) => { const l = Q.tf.last("validate"); return !!l && l.ok && /^[a-z0-9]{3,24}$/.test(Q.tf.litAttr(D1, "azurerm_storage_account.images", "name") || ""); } },
      { id: "fmt", t: { en: "Check the formatting without changing anything, then let Terraform fix it. Look at <code>main.tf</code> afterwards.", he: "בדוק את הפורמט בלי לשנות כלום, ואז תן ל-Terraform לתקן אותו. הסתכל על <code>main.tf</code> אחרי זה." },
        why: { en: "<code>fmt -check</code> printed the file name and exited with code 3: that's the CI gate. <code>fmt</code> then rewrote it: two-space indents and the <code>=</code> signs aligned in each block. One canonical style means diffs in PRs show real changes, never whitespace.", he: "<code>fmt -check</code> הדפיס את שם הקובץ ויצא עם קוד 3: זה ה-gate ב-CI. אחר כך <code>fmt</code> כתב אותו מחדש: הזחה של שני רווחים וסימני <code>=</code> מיושרים בכל בלוק. סגנון קנוני אחד אומר שה-diff ב-PR מראה שינויים אמיתיים, אף פעם לא רווחים." },
        hints: [{ en: "<code>tf fmt -check</code> first. Add <code>-diff</code> to see what would change.", he: "קודם <code>tf fmt -check</code>. הוסף <code>-diff</code> כדי לראות מה ישתנה." }, { en: "<code>tf fmt</code>, then <code>cat main.tf</code>.", he: "<code>tf fmt</code>, ואז <code>cat main.tf</code>." }],
        check: (Q) => Q.tf.fmtOk(D1 + "/main.tf") && any(Q, x => x.cmd === "fmt" && !x.check) },
      { id: "plan", t: { en: "Make a plan and <b>save it</b> to a file called <code>tfplan</code>. How many resources will be added?", he: "צור plan ו-<b>שמור אותו</b> לקובץ בשם <code>tfplan</code>. כמה resources ייווצרו?" },
        why: { en: "Two to add. <code>+</code> means create. <code>(known after apply)</code> marks values only Azure can give you, like the <code>id</code> and the blob endpoint. Saving the plan with <code>-out</code> freezes this exact decision so the apply does what you reviewed, nothing more.", he: "שניים ייווצרו. <code>+</code> אומר יצירה. <code>(known after apply)</code> מסמן ערכים שרק Azure יכול לתת לך, כמו ה-<code>id</code> וה-blob endpoint. שמירת ה-plan עם <code>-out</code> מקפיאה את ההחלטה המדויקת הזאת, כך שה-apply עושה את מה שבדקת ולא יותר." },
        hints: [{ en: "<code>tf plan</code> with the <code>-out</code> flag.", he: "<code>tf plan</code> עם הדגל <code>-out</code>." }, { en: "<code>tf plan -out=tfplan</code>", he: "<code>tf plan -out=tfplan</code>" }],
        check: (Q) => any(Q, x => x.cmd === "plan" && x.ok && x.saved && x.add === 2) },
      { id: "show", t: { en: "Before applying, read the saved plan file again, the way a reviewer would.", he: "לפני ה-apply, קרא שוב את קובץ ה-plan השמור, כמו ש-reviewer היה קורא." },
        why: { en: "<code>tfplan</code> is a binary zip, so <code>cat</code> is useless. <code>terraform show tfplan</code> renders it; <code>terraform show -json tfplan</code> gives machine-readable output that CI tools scan for deletes. The habit to keep: <code>terraform plan -out=tfplan &amp;&amp; terraform show tfplan</code>.", he: "<code>tfplan</code> הוא zip בינארי, אז <code>cat</code> לא עוזר. <code>terraform show tfplan</code> מציג אותו; <code>terraform show -json tfplan</code> נותן פלט למכונות שכלי CI סורקים כדי למצוא מחיקות. ההרגל לשמור: <code>terraform plan -out=tfplan &amp;&amp; terraform show tfplan</code>." },
        hints: [{ en: "<code>tf show</code> takes a plan file as an argument.", he: "<code>tf show</code> מקבל קובץ plan כארגומנט." }, { en: "<code>tf show tfplan</code>", he: "<code>tf show tfplan</code>" }],
        check: (Q) => any(Q, x => x.cmd === "show" && x.plan) },
      { id: "apply", t: { en: "Apply the saved plan. Then check in the \"portal\" that the storage account really exists.", he: "עשה apply לתוכנית השמורה. אחר כך בדוק ב-\"portal\" שה-storage account באמת קיים." },
        why: { en: "Terraform created the group first and the account second, because the account references the group. No <code>yes</code> prompt: a saved plan was already approved when you reviewed it. <code>az storage account list -o table</code> reads the cloud directly; that's how you verify, not by trusting the tool that made the change.", he: "Terraform יצר קודם את הקבוצה ואחר כך את ה-account, כי ה-account מפנה לקבוצה. אין prompt של <code>yes</code>: תוכנית שמורה כבר אושרה כשבדקת אותה. <code>az storage account list -o table</code> קורא ישר מהענן; ככה מוודאים, ולא סומכים על הכלי שעשה את השינוי." },
        hints: [{ en: "<code>tf apply</code> with the plan file name.", he: "<code>tf apply</code> עם שם קובץ ה-plan." }, { en: "<code>tf apply tfplan</code>, then <code>az storage account list -o table</code>", he: "<code>tf apply tfplan</code>, ואז <code>az storage account list -o table</code>" }],
        check: (Q) => any(Q, x => x.cmd === "apply" && x.ok && x.fromPlan && x.result && x.result.added >= 2) && !!Q.tf.cloud("azurerm_storage_account").find(r => r.attrs.resource_group_name === "rg-shop-dev") },
      { id: "noop", t: { en: "Run a plain plan again. What does Terraform say now, and why does that matter?", he: "הרץ plan רגיל שוב. מה Terraform אומר עכשיו, ולמה זה חשוב?" },
        why: { en: "<b>No changes.</b> Terraform is declarative and idempotent: it compares the code, the state and the real cloud, and only acts on differences. A clean plan right after an apply is your proof that the code describes reality. When a fresh apply still shows changes, something is fighting you: a default the provider fills in, or a script that changes the resource.", he: "<b>No changes.</b> Terraform הוא דקלרטיבי ו-idempotent: הוא משווה את הקוד, ה-state והענן האמיתי, ופועל רק על ההבדלים. plan נקי מיד אחרי apply הוא ההוכחה שהקוד מתאר את המציאות. אם אחרי apply טרי עדיין יש שינויים, משהו נלחם בך: ערך ברירת מחדל שה-provider ממלא, או סקריפט שמשנה את ה-resource." },
        hints: [{ en: "<code>tf plan</code>", he: "<code>tf plan</code>" }],
        check: (Q) => any(Q, x => x.cmd === "apply" && x.ok && x.fromPlan) && any(Q, x => x.cmd === "plan" && x.ok && x.noChanges && !x.refreshOnly && Object.keys(Q.tf.state(D1)).length >= 2) },
      { id: "outputs", t: { en: "The backend team needs the blob endpoint for their config. Create <code>outputs.tf</code> with two outputs: <code>images_endpoint</code> (the account's <code>primary_blob_endpoint</code>) and <code>rg_name</code>. Apply so they land in the state.", he: "צוות ה-backend צריך את ה-blob endpoint בשביל הקונפיגורציה שלהם. צור <code>outputs.tf</code> עם שני outputs: <code>images_endpoint</code> (ה-<code>primary_blob_endpoint</code> של ה-account) ו-<code>rg_name</code>. עשה apply כדי שהם ייכנסו ל-state." },
        why: { en: "The plan showed <b>Changes to Outputs</b> and nothing else: outputs live in the state, so even a change that touches no resource needs an apply. Outputs are the module's public API: other configurations, scripts and pipelines read them instead of hard-coding names.", he: "ה-plan הראה <b>Changes to Outputs</b> ותו לא: outputs גרים ב-state, ולכן גם שינוי שלא נוגע באף resource צריך apply. outputs הם ה-API הציבורי של ה-module: קונפיגורציות אחרות, סקריפטים ו-pipelines קוראים אותם במקום לכתוב שמות קשיחים." },
        hints: [{ en: "<code>nano outputs.tf</code>. An output block is <code>output \"NAME\" { value = EXPRESSION }</code>.", he: "<code>nano outputs.tf</code>. בלוק output הוא <code>output \"NAME\" { value = EXPRESSION }</code>." }, { en: "<pre>output \"images_endpoint\" {\n  value = azurerm_storage_account.images.primary_blob_endpoint\n}\n\noutput \"rg_name\" {\n  value = azurerm_resource_group.rg.name\n}</pre>Then <code>tf plan -out=tfplan</code> and <code>tf apply tfplan</code>.", he: "<pre>output \"images_endpoint\" {\n  value = azurerm_storage_account.images.primary_blob_endpoint\n}\n\noutput \"rg_name\" {\n  value = azurerm_resource_group.rg.name\n}</pre>ואז <code>tf plan -out=tfplan</code> ו-<code>tf apply tfplan</code>." }],
        check: (Q) => { const o = Q.tf.stateOf(D1).outputs; return !!(o.images_endpoint && o.rg_name && /blob\.core\.windows\.net/.test(o.images_endpoint.value)); } },
      { id: "raw", t: { en: "Print only the endpoint, as a bare string a script could use in <code>export IMAGES_URL=$(...)</code>.", he: "הדפס רק את ה-endpoint, כמחרוזת נקייה שסקריפט יכול להשתמש בה ב-<code>export IMAGES_URL=$(...)</code>." },
        why: { en: "<code>terraform output NAME</code> prints HCL with quotes; <code>-raw</code> prints the bare value, and <code>-json</code> gives everything for <code>jq</code>. Outputs come from the state, so this works with no cloud access at all.", he: "<code>terraform output NAME</code> מדפיס HCL עם מירכאות; <code>-raw</code> מדפיס את הערך הנקי, ו-<code>-json</code> נותן הכול בשביל <code>jq</code>. ה-outputs מגיעים מה-state, אז זה עובד בלי שום גישה לענן." },
        hints: [{ en: "<code>tf output</code> has a flag for a bare string.", he: "ל-<code>tf output</code> יש דגל למחרוזת נקייה." }, { en: "<code>tf output -raw images_endpoint</code>", he: "<code>tf output -raw images_endpoint</code>" }],
        check: (Q) => Q.ran(/\boutput\s+-raw\s+images_endpoint\b/) && !!Q.tf.stateOf(D1).outputs.images_endpoint },
      { id: "state", t: { en: "Look at what Terraform remembers: list every address in the state, then show the full record of the storage account.", he: "תסתכל על מה ש-Terraform זוכר: הצג כל כתובת ב-state, ואחר כך את הרשומה המלאה של ה-storage account." },
        why: { en: "The state maps <code>azurerm_storage_account.images</code> to a real Azure id, plus every attribute as last seen. That mapping is the whole reason state exists: the code says <i>what</i>, the state says <i>which real object</i>. <code>terraform state list | grep storage</code> is the fastest way around a big state.", he: "ה-state ממפה את <code>azurerm_storage_account.images</code> ל-id אמיתי ב-Azure, יחד עם כל מאפיין כפי שנראה לאחרונה. המיפוי הזה הוא כל הסיבה שה-state קיים: הקוד אומר <i>מה</i>, ה-state אומר <i>איזה אובייקט אמיתי</i>. <code>terraform state list | grep storage</code> היא הדרך הכי מהירה להתמצא ב-state גדול." },
        hints: [{ en: "<code>tf state list</code>, then <code>tf state show ADDRESS</code>.", he: "<code>tf state list</code>, ואז <code>tf state show ADDRESS</code>." }, { en: "<code>tf state show azurerm_storage_account.images</code>", he: "<code>tf state show azurerm_storage_account.images</code>" }],
        check: (Q) => any(Q, x => x.cmd === "state list") && any(Q, x => x.cmd === "state show" && /storage_account/.test(x.addr)) },
      { id: "where", t: { en: "Decide: where should <code>terraform.tfstate</code> live for a real team?", he: "החלט: איפה <code>terraform.tfstate</code> צריך לגור בצוות אמיתי?" },
        ask: {
          q: { en: "Your state is a local file on your laptop. Where should it live once the team shares this code?", he: "ה-state שלך הוא קובץ מקומי על המחשב שלך. איפה הוא צריך לגור כשכל הצוות עובד על הקוד הזה?" },
          options: [
            { en: "Commit terraform.tfstate to Git next to the code, so everyone has it", he: "לעשות commit ל-terraform.tfstate ב-Git ליד הקוד, כדי שלכולם יהיה אותו" },
            { en: "In a remote backend (an Azure storage container, S3, Terraform Cloud) with locking, encryption and versioning, and with tight access", he: "ב-remote backend (container ב-Azure storage, S3, Terraform Cloud) עם נעילה, הצפנה ו-versioning, ועם הרשאות מצומצמות" },
            { en: "Nowhere: delete it after each apply, Terraform can always rebuild it from the cloud", he: "בשום מקום: למחוק אותו אחרי כל apply, Terraform תמיד יכול לבנות אותו מחדש מהענן" }
          ],
          answer: 1,
          why: [{ en: "State holds secrets in plain text (access keys, passwords), and Git has no locking: two people applying from two clones overwrite each other's state.", he: "ה-state מחזיק סודות כטקסט גלוי (access keys, סיסמאות), ול-Git אין נעילה: שני אנשים שעושים apply משני clones דורסים אחד לשני את ה-state." }, null, { en: "Without state Terraform has no idea which real objects are its own: the next plan would try to create everything again and fail on every name.", he: "בלי state ל-Terraform אין מושג אילו אובייקטים אמיתיים שייכים לו: ה-plan הבא ינסה ליצור הכול מחדש וייכשל על כל שם." }],
          explain: { en: "Right. A remote backend gives one shared truth, a lock so two applies never run at once, and versions to roll back a broken state. Treat it like a database of secrets.", he: "נכון. remote backend נותן אמת אחת משותפת, נעילה כך ששני apply-ים לא רצים יחד, וגרסאות כדי לשחזר state שנהרס. תתייחס אליו כמו למסד נתונים של סודות." }
        },
        hints: [{ en: "Think about secrets inside the file, and about two people running apply at the same time.", he: "חשוב על סודות בתוך הקובץ, ועל שני אנשים שמריצים apply באותו זמן." }] },
      { id: "why-out", t: { en: "Decide: why <code>plan -out</code> and then <code>apply tfplan</code>, instead of just <code>apply</code>?", he: "החלט: למה <code>plan -out</code> ואז <code>apply tfplan</code>, ולא פשוט <code>apply</code>?" },
        ask: {
          q: { en: "What does applying a saved plan guarantee that a plain apply does not?", he: "מה apply של תוכנית שמורה מבטיח ש-apply רגיל לא מבטיח?" },
          options: [
            { en: "It runs faster because it skips the refresh", he: "הוא רץ מהר יותר כי הוא מדלג על ה-refresh" },
            { en: "Exactly the reviewed changes happen; if the state moved since the plan, Terraform refuses with \"Saved plan is stale\"", he: "קורים בדיוק השינויים שנבדקו; אם ה-state זז מאז ה-plan, Terraform מסרב עם \"Saved plan is stale\"" },
            { en: "It can't fail, because the plan was already validated", he: "הוא לא יכול להיכשל, כי ה-plan כבר עבר בדיקה" }
          ],
          answer: 1,
          why: [{ en: "Speed is not the point. The point is that the reviewed plan and the executed plan are the same plan.", he: "המהירות היא לא העניין. העניין הוא שה-plan שנבדק וה-plan שמתבצע הם אותו plan." }, null, { en: "Applies fail all the time: quotas, name conflicts, API errors. A saved plan guarantees <i>what</i> will be attempted, not that the cloud agrees.", he: "apply-ים נכשלים כל הזמן: quotas, התנגשויות שמות, שגיאות API. תוכנית שמורה מבטיחה <i>מה</i> ינסו לעשות, לא שהענן יסכים." }],
          explain: { en: "Right. A plain apply re-plans: if a teammate merged something in between, you approve changes nobody reviewed. CI pipelines always plan to a file, show it in the PR, and apply that file.", he: "נכון. apply רגיל עושה plan מחדש: אם חבר צוות מיזג משהו בינתיים, אתה מאשר שינויים שאף אחד לא בדק. pipelines של CI תמיד שומרים plan לקובץ, מציגים אותו ב-PR, ועושים apply לקובץ הזה." }
        },
        hints: [{ en: "What if someone else applied between your plan and your apply?", he: "מה אם מישהו אחר עשה apply בין ה-plan שלך ל-apply שלך?" }] }
    ],
    tips: [
      { en: "<code>alias tf=terraform</code> in <code>~/.bashrc</code>. Add <code>complete -C $(which terraform) terraform</code> (or run <code>terraform -install-autocomplete</code>) for tab completion of sub-commands.", he: "<code>alias tf=terraform</code> ב-<code>~/.bashrc</code>. הוסף <code>complete -C $(which terraform) terraform</code> (או הרץ <code>terraform -install-autocomplete</code>) כדי לקבל השלמה עם Tab לתת-פקודות." },
      { en: "The review habit: <code>terraform plan -out=tfplan &amp;&amp; terraform show tfplan</code>, then <code>terraform apply tfplan</code>. Never apply what you didn't read.", he: "הרגל ה-review: <code>terraform plan -out=tfplan &amp;&amp; terraform show tfplan</code>, ואז <code>terraform apply tfplan</code>. אף פעם לא לעשות apply למשהו שלא קראת." },
      { en: "<code>terraform fmt -recursive</code> before every commit; <code>terraform fmt -check -recursive</code> in CI (exit code 3 = not formatted).", he: "<code>terraform fmt -recursive</code> לפני כל commit; <code>terraform fmt -check -recursive</code> ב-CI (קוד יציאה 3 = לא מפורמט)." },
      { en: "<code>terraform -chdir=infra/dev plan</code> runs in another folder without <code>cd</code>. Handy in scripts and Makefiles.", he: "<code>terraform -chdir=infra/dev plan</code> רץ בתיקייה אחרת בלי <code>cd</code>. נוח בסקריפטים וב-Makefile." },
      { en: "<code>terraform state list | grep storage</code> finds an address in a state with hundreds of resources.", he: "<code>terraform state list | grep storage</code> מוצא כתובת ב-state עם מאות resources." },
      { en: "Never edit <code>terraform.tfstate</code> by hand. Use <code>state mv</code>, <code>state rm</code>, <code>import</code> or <code>moved</code> blocks; they keep the serial and lineage consistent.", he: "אף פעם לא לערוך את <code>terraform.tfstate</code> ביד. השתמש ב-<code>state mv</code>, <code>state rm</code>, <code>import</code> או בלוקים של <code>moved</code>; הם שומרים על ה-serial וה-lineage עקביים." }
    ],
    debrief: {
      en: "You ran the loop every Terraform change goes through. <b>init</b> installs and pins providers. <b>validate</b> and <b>fmt</b> are cheap checks that belong in every PR. <b>plan -out</b> makes a reviewable decision, <b>apply tfplan</b> executes exactly that decision, and a clean plan right after proves the code matches reality. The <b>state</b> maps each address in code to a real cloud id; outputs live there too. Next: variables and environments.",
      he: "עברת את הלולאה שכל שינוי ב-Terraform עובר. <b>init</b> מתקין ונועל providers. <b>validate</b> ו-<b>fmt</b> הן בדיקות זולות שמקומן בכל PR. <b>plan -out</b> יוצר החלטה שאפשר לבדוק, <b>apply tfplan</b> מבצע בדיוק את ההחלטה הזאת, ו-plan נקי מיד אחרי זה מוכיח שהקוד תואם למציאות. ה-<b>state</b> ממפה כל כתובת בקוד ל-id אמיתי בענן; גם ה-outputs גרים שם. הבא בתור: משתנים וסביבות."
    },
    followups: [
      { level: 1, q: { en: "What does terraform init do, and what should you commit afterwards?", he: "מה terraform init עושה, ומה צריך לעשות commit אחרי זה?" }, a: { en: "It configures the backend, downloads the providers that match the version constraints into .terraform/, installs modules, and writes .terraform.lock.hcl with exact provider versions and hashes. Commit the lock file so every machine and CI run uses the same provider build; never commit .terraform/ (it's a cache) or state files.", he: "הוא מגדיר את ה-backend, מוריד את ה-providers שמתאימים לאילוצי הגרסה לתוך .terraform/, מתקין modules, וכותב את .terraform.lock.hcl עם גרסאות provider מדויקות ו-hashes. עושים commit לקובץ ה-lock כדי שכל מחשב וכל ריצת CI ישתמשו באותו build של provider; אף פעם לא עושים commit ל-.terraform/ (זה cache) או לקבצי state." } },
      { level: 2, q: { en: "What is the difference between validate and plan?", he: "מה ההבדל בין validate ל-plan?" }, a: { en: "validate checks the configuration alone: syntax, references, types, required arguments and provider validation rules. It reads no state and calls no cloud API. plan also refreshes every resource in state from the cloud, compares with the config and computes the actions, so it needs credentials and can find drift, conflicts and replacements that validate can't see.", he: "validate בודק את הקונפיגורציה לבד: תחביר, הפניות, טיפוסים, ארגומנטים חובה וכללי ולידציה של ה-provider. הוא לא קורא state ולא קורא ל-API של הענן. plan גם עושה refresh לכל resource ב-state מהענן, משווה לקונפיגורציה ומחשב את הפעולות, ולכן הוא צריך הרשאות ויכול למצוא drift, התנגשויות והחלפות ש-validate לא רואה." } },
      { level: 3, q: { en: "Why do Terraform plans show \"(known after apply)\", and how can that hurt you?", he: "למה ב-plan של Terraform מופיע \"(known after apply)\", ואיך זה יכול לפגוע בך?" }, a: { en: "Some values only exist once the provider creates the object (ids, endpoints, generated names). Anything derived from them is unknown at plan time. It hurts when an unknown value feeds a ForceNew argument (the plan shows a replacement you didn't expect) or count/for_each (Terraform can't even plan). Design keys and counts from known inputs, not from computed attributes.", he: "חלק מהערכים קיימים רק אחרי שה-provider יוצר את האובייקט (ids, endpoints, שמות שנוצרים). כל מה שנגזר מהם לא ידוע בזמן plan. זה פוגע כשערך לא ידוע מזין ארגומנט ForceNew (ה-plan מראה החלפה שלא ציפית לה) או count/for_each (Terraform בכלל לא מצליח לעשות plan). תתכנן keys ו-counts מקלטים ידועים, לא ממאפיינים מחושבים." } },
      { level: 4, q: { en: "A team wants to stop using saved plans because \"plan in the PR and apply on merge is good enough\". What do you tell them?", he: "צוות רוצה להפסיק להשתמש בתוכניות שמורות כי \"plan ב-PR ו-apply אחרי merge זה מספיק טוב\". מה אתה אומר להם?" }, a: { en: "Between the PR plan and the merge, main and the cloud move: other PRs merge, someone clicks in the portal, a provider default changes. A plain apply on merge executes a new, unreviewed plan. Either apply the exact plan artifact (and accept \"stale plan\" failures that force a re-plan), or re-plan on merge and gate the apply on a human approving that new plan, with automatic blocks on deletes of stateful resources.", he: "בין ה-plan ב-PR ל-merge, ה-main והענן זזים: PR-ים אחרים נכנסים, מישהו לוחץ ב-portal, ברירת מחדל של provider משתנה. apply רגיל אחרי merge מבצע plan חדש שאף אחד לא בדק. או שעושים apply בדיוק ל-artifact של ה-plan (ומקבלים כישלונות \"stale plan\" שמכריחים plan מחדש), או שעושים plan מחדש אחרי merge ומתנים את ה-apply באישור אנושי של ה-plan החדש, עם חסימה אוטומטית של מחיקות של resources עם מידע." } }
    ],
    solution: [
      "alias tf=terraform", "tf init",
      { edit: D1 + "/main.tf", replace: [["# TODO: add the resource group \"rg\" here (name rg-shop-dev, location westeurope).", "resource \"azurerm_resource_group\" \"rg\" {\n  name     = \"rg-shop-dev\"\n  location = \"westeurope\"\n}"]] },
      "tf validate",
      { edit: D1 + "/main.tf", replace: [["name = \"st-shop-images-dev\"", "name = \"stshopimagesdev\""]] },
      "tf validate", "tf fmt -check", "tf fmt", "cat main.tf",
      "tf plan -out=tfplan", "tf show tfplan", "tf apply tfplan", "az storage account list -o table", "tf plan",
      { write: D1 + "/outputs.tf", content: "output \"images_endpoint\" {\n  value = azurerm_storage_account.images.primary_blob_endpoint\n}\n\noutput \"rg_name\" {\n  value = azurerm_resource_group.rg.name\n}\n" },
      "tf plan -out=tfplan", "tf apply tfplan", "tf output -raw images_endpoint", "tf state list", "tf state show azurerm_storage_account.images",
      { answer: "where" }, { answer: "why-out" }
    ]
  });

  // ======================================================================
  // 2. Mid: variables, tfvars and environments
  // ======================================================================
  const D2 = "/home/dev/infra/orders";
  I.labs.push({
    id: "tf-vars-envs", topic: "terraform", level: 2, icon: "🧩", minutes: 30,
    title: { en: "Terraform: variables, tfvars, and dev vs prod without copy-paste", he: "Terraform: משתנים, tfvars, ו-dev מול prod בלי copy-paste" },
    brief: {
      en: "The orders service runs in dev from a <code>main.tf</code> full of hard-coded <code>dev</code> strings. Now the backend team wants the same stack in <b>prod</b>, and the first idea on the table is to copy the folder. You'll do it properly: input <b>variables</b> with validation, <b>locals</b> for shared tags, one <code>.tfvars</code> file per environment, and <b>workspaces</b> to keep two states apart. Then you'll see, with your own eyes, the classic mistake workspaces make easy: the right code with the wrong variables in the wrong state.",
      he: "שירות ה-orders רץ ב-dev מתוך <code>main.tf</code> מלא במחרוזות <code>dev</code> קשיחות. עכשיו צוות ה-backend רוצה את אותו stack ב-<b>prod</b>, והרעיון הראשון על השולחן הוא להעתיק את התיקייה. אתה תעשה את זה נכון: <b>variables</b> עם validation, <b>locals</b> ל-tags משותפים, קובץ <code>.tfvars</code> אחד לכל סביבה, ו-<b>workspaces</b> כדי להחזיק שני states בנפרד. אחר כך תראה בעיניים את הטעות הקלאסית ש-workspaces מקלים עליה: הקוד הנכון עם המשתנים הלא נכונים ב-state הלא נכון."
    },
    lessons: LESSONS,
    commands: ["nano variables.tf | main.tf | dev.tfvars | prod.tfvars", "terraform init", "terraform plan -var 'env=dev' | -var-file=dev.tfvars [-out=FILE]", "terraform apply FILE | -var-file=FILE -auto-approve", "terraform workspace new|select|list|show NAME", "echo 'local.common_tags' | terraform console -var-file=dev.tfvars", "terraform state list", "ls terraform.tfstate.d", "az group list -o table"],
    view: [],
    setup(W, E) {
      E.tf.setup(W, { dir: D2, files: {
        "versions.tf": VERSIONS,
        "main.tf": `resource "azurerm_resource_group" "rg" {
  name     = "rg-orders-dev"
  location = "westeurope"

  tags = {
    app = "orders"
    env = "dev"
  }
}

resource "azurerm_storage_account" "data" {
  name                     = "stordersdev01"
  resource_group_name      = azurerm_resource_group.rg.name
  location                 = azurerm_resource_group.rg.location
  account_tier             = "Standard"
  account_replication_type = "LRS"

  tags = {
    app = "orders"
    env = "dev"
  }
}
`
      } });
    },
    tasks: [
      { id: "vars", t: { en: "Create <code>variables.tf</code> with two inputs: <code>env</code> (a string, <b>no default</b>, with a <code>validation</code> block that allows only <code>dev</code> or <code>prod</code>) and <code>replication</code> (a string, default <code>\"LRS\"</code>).", he: "צור <code>variables.tf</code> עם שני קלטים: <code>env</code> (מחרוזת, <b>בלי default</b>, עם בלוק <code>validation</code> שמאפשר רק <code>dev</code> או <code>prod</code>) ו-<code>replication</code> (מחרוזת, default <code>\"LRS\"</code>)." },
        why: { en: "No default on <code>env</code> is deliberate: nobody can apply without saying which environment they mean. The validation turns a typo like <code>prd</code> into a clear error at plan time instead of a third, accidental environment.", he: "ל-<code>env</code> אין default בכוונה: אף אחד לא יכול לעשות apply בלי להגיד לאיזו סביבה הוא מתכוון. ה-validation הופך שגיאת כתיב כמו <code>prd</code> לשגיאה ברורה בזמן plan, במקום סביבה שלישית שנוצרה בטעות." },
        hints: [{ en: "A validation block has <code>condition</code> and <code>error_message</code>. <code>contains([\"dev\", \"prod\"], var.env)</code> is the condition.", he: "לבלוק validation יש <code>condition</code> ו-<code>error_message</code>. התנאי הוא <code>contains([\"dev\", \"prod\"], var.env)</code>." }, { en: "<pre>variable \"env\" {\n  type        = string\n  description = \"Environment name\"\n\n  validation {\n    condition     = contains([\"dev\", \"prod\"], var.env)\n    error_message = \"env must be dev or prod.\"\n  }\n}\n\nvariable \"replication\" {\n  type    = string\n  default = \"LRS\"\n}</pre>", he: "<pre>variable \"env\" {\n  type        = string\n  description = \"Environment name\"\n\n  validation {\n    condition     = contains([\"dev\", \"prod\"], var.env)\n    error_message = \"env must be dev or prod.\"\n  }\n}\n\nvariable \"replication\" {\n  type    = string\n  default = \"LRS\"\n}</pre>" }],
        check: (Q) => { const t = Q.tf.tree(D2); if (!t.root || t.diags.length) return false; const v = t.root.variables; return !!(v.env && !v.env.hasDefault && v.env.validations.length && v.replication && v.replication.default === "LRS"); } },
      { id: "refactor", t: { en: "Refactor <code>main.tf</code>: add a <code>locals</code> block with <code>common_tags</code> (app and env), use it for both <code>tags</code>, build both names from <code>var.env</code> (<code>rg-orders-${var.env}</code>, <code>storders${var.env}01</code>) and take the replication from <code>var.replication</code>.", he: "עשה refactor ל-<code>main.tf</code>: הוסף בלוק <code>locals</code> עם <code>common_tags</code> (app ו-env), השתמש בו בשני ה-<code>tags</code>, בנה את שני השמות מ-<code>var.env</code> (<code>rg-orders-${var.env}</code>, <code>storders${var.env}01</code>) וקח את ה-replication מ-<code>var.replication</code>." },
        why: { en: "Variables are the inputs; <b>locals</b> are named values computed once inside the module. Putting the tags in one local means the next tag (cost center, owner) is a one-line change that reaches every resource. <code>${...}</code> inside a string is interpolation.", he: "variables הם הקלטים; <b>locals</b> הם ערכים עם שם שמחושבים פעם אחת בתוך ה-module. tags ב-local אחד אומר שה-tag הבא (cost center, owner) הוא שינוי של שורה אחת שמגיע לכל resource. <code>${...}</code> בתוך מחרוזת זה interpolation." },
        hints: [{ en: "<pre>locals {\n  common_tags = {\n    app = \"orders\"\n    env = var.env\n  }\n}</pre>Then <code>tags = local.common_tags</code> in both resources.", he: "<pre>locals {\n  common_tags = {\n    app = \"orders\"\n    env = var.env\n  }\n}</pre>ואז <code>tags = local.common_tags</code> בשני ה-resources." }, { en: "Names: <code>name = \"rg-orders-${var.env}\"</code> and <code>name = \"storders${var.env}01\"</code>; replication: <code>account_replication_type = var.replication</code>.", he: "שמות: <code>name = \"rg-orders-${var.env}\"</code> ו-<code>name = \"storders${var.env}01\"</code>; replication: <code>account_replication_type = var.replication</code>." }],
        check: (Q) => { const t = Q.tf.tree(D2); if (!t.root || t.diags.length || !t.root.locals.common_tags) return false; const s = (a, k) => Q.tf.attrSrc(D2, a, k) || ""; return /var\.env/.test(s("azurerm_resource_group.rg", "name")) && /var\.env/.test(s("azurerm_storage_account.data", "name")) && /var\.replication/.test(s("azurerm_storage_account.data", "account_replication_type")) && /local\.common_tags/.test(s("azurerm_resource_group.rg", "tags")) && /local\.common_tags/.test(s("azurerm_storage_account.data", "tags")); } },
      { id: "tfvars", t: { en: "Create one variables file per environment: <code>dev.tfvars</code> with <code>env = \"dev\"</code>, and <code>prod.tfvars</code> with <code>env = \"prod\"</code> and <code>replication = \"GRS\"</code> (prod data must survive a region outage).", he: "צור קובץ משתנים לכל סביבה: <code>dev.tfvars</code> עם <code>env = \"dev\"</code>, ו-<code>prod.tfvars</code> עם <code>env = \"prod\"</code> ו-<code>replication = \"GRS\"</code> (מידע של prod חייב לשרוד נפילה של region)." },
        why: { en: "A <code>.tfvars</code> file is just assignments, no blocks. The difference between environments now lives in two small, reviewable files instead of two copies of the whole stack drifting apart.", he: "קובץ <code>.tfvars</code> הוא רק השמות, בלי בלוקים. ההבדל בין הסביבות גר עכשיו בשני קבצים קטנים שקל לבדוק, במקום שני עותקים של כל ה-stack שמתרחקים אחד מהשני." },
        hints: [{ en: "<code>nano dev.tfvars</code>: one line, <code>env = \"dev\"</code>.", he: "<code>nano dev.tfvars</code>: שורה אחת, <code>env = \"dev\"</code>." }, { en: "<code>prod.tfvars</code>:<pre>env         = \"prod\"\nreplication = \"GRS\"</pre>", he: "<code>prod.tfvars</code>:<pre>env         = \"prod\"\nreplication = \"GRS\"</pre>" }],
        check: (Q) => { const d = hclVals(Q, D2 + "/dev.tfvars"), p = hclVals(Q, D2 + "/prod.tfvars"); return !!(d && p && d.env === "dev" && p.env === "prod" && p.replication === "GRS"); } },
      { id: "novar", t: { en: "Run <code>init</code>, then a plan with <b>no</b> variables at all. Read the error.", he: "הרץ <code>init</code>, ואחר כך plan <b>בלי</b> שום משתנה. קרא את השגיאה." },
        why: { en: "\"No value for required variable\": exactly what you wanted. In a terminal Terraform would prompt you; in CI (<code>-input=false</code>) it fails. A required <code>env</code> makes \"I forgot which environment\" impossible.", he: "\"No value for required variable\": בדיוק מה שרצית. בטרמינל Terraform היה שואל אותך; ב-CI (<code>-input=false</code>) הוא נכשל. <code>env</code> חובה הופך את \"שכחתי באיזו סביבה אני\" לבלתי אפשרי." },
        hints: [{ en: "<code>terraform init</code>, then <code>terraform plan</code>.", he: "<code>terraform init</code>, ואז <code>terraform plan</code>." }],
        check: (Q) => any(Q, x => x.cmd === "plan" && x.novar) },
      { id: "valid", t: { en: "Now try a typo on purpose: plan with <code>-var 'env=prd'</code>.", he: "עכשיו נסה שגיאת כתיב בכוונה: plan עם <code>-var 'env=prd'</code>." },
        why: { en: "Your validation fired, with your own message and the bad value. This is cheap insurance: rules about inputs belong next to the variable, not in a wiki.", he: "ה-validation שלך עבד, עם ההודעה שלך והערך השגוי. זה ביטוח זול: כללים על קלטים שייכים ליד המשתנה, לא ב-wiki." },
        hints: [{ en: "<code>terraform plan -var 'env=prd'</code>", he: "<code>terraform plan -var 'env=prd'</code>" }],
        check: (Q) => any(Q, x => x.cmd === "plan" && (x.errors || []).includes("Invalid value for variable")) },
      { id: "dev", t: { en: "Create a workspace called <code>dev</code> and apply the dev variables file there.", he: "צור workspace בשם <code>dev</code> ועשה שם apply עם קובץ המשתנים של dev." },
        why: { en: "A new workspace starts with an empty state, so the plan showed 2 to add. With the local backend its state lives in <code>terraform.tfstate.d/dev/</code>; check with <code>ls terraform.tfstate.d</code>.", he: "workspace חדש מתחיל עם state ריק, ולכן ה-plan הראה 2 to add. עם ה-backend המקומי ה-state שלו גר ב-<code>terraform.tfstate.d/dev/</code>; בדוק עם <code>ls terraform.tfstate.d</code>." },
        hints: [{ en: "<code>terraform workspace new dev</code>", he: "<code>terraform workspace new dev</code>" }, { en: "<code>terraform plan -var-file=dev.tfvars -out=dev.tfplan</code>, then <code>terraform apply dev.tfplan</code>", he: "<code>terraform plan -var-file=dev.tfvars -out=dev.tfplan</code>, ואז <code>terraform apply dev.tfplan</code>" }],
        check: (Q) => { const s = Q.tf.state(D2, "dev"); return !!(s["azurerm_resource_group.rg"] && s["azurerm_resource_group.rg"].attrs.name === "rg-orders-dev" && s["azurerm_storage_account.data"]); } },
      { id: "prod", t: { en: "Create a <code>prod</code> workspace, save a plan with the prod variables, read it, and apply it.", he: "צור workspace בשם <code>prod</code>, שמור plan עם המשתנים של prod, קרא אותו, ועשה לו apply." },
        why: { en: "Same code, different inputs, different state: <code>rg-orders-prod</code> with a GRS account. The plan prompt even names the workspace (<i>Do you want to perform these actions in workspace \"prod\"?</i>). Put <code>terraform workspace show</code> in your prompt so you always know where you are.", he: "אותו קוד, קלטים אחרים, state אחר: <code>rg-orders-prod</code> עם account מסוג GRS. ה-prompt של ה-apply אפילו מציין את ה-workspace (<i>Do you want to perform these actions in workspace \"prod\"?</i>). שים את <code>terraform workspace show</code> ב-prompt שלך כדי שתמיד תדע איפה אתה." },
        hints: [{ en: "<code>terraform workspace new prod</code>", he: "<code>terraform workspace new prod</code>" }, { en: "<code>terraform plan -var-file=prod.tfvars -out=prod.tfplan</code>, then <code>terraform apply prod.tfplan</code>", he: "<code>terraform plan -var-file=prod.tfvars -out=prod.tfplan</code>, ואז <code>terraform apply prod.tfplan</code>" }],
        check: (Q) => { const sa = Q.tf.cloudFind("azurerm_storage_account", "stordersprod01"); const s = Q.tf.state(D2, "prod"); return !!(sa && sa.attrs.account_replication_type === "GRS" && s["azurerm_storage_account.data"]); } },
      { id: "console", t: { en: "Test an expression before you trust it: print <code>local.common_tags</code> with the prod variables, using <code>terraform console</code>.", he: "בדוק ביטוי לפני שאתה סומך עליו: הדפס את <code>local.common_tags</code> עם המשתנים של prod, בעזרת <code>terraform console</code>." },
        why: { en: "<code>terraform console</code> evaluates expressions with your real variables, locals and state. It's the REPL for HCL: test a <code>for</code> expression, a <code>lookup()</code> or a <code>cidrsubnet()</code> here, not in a plan that takes two minutes.", he: "<code>terraform console</code> מחשב ביטויים עם המשתנים, ה-locals וה-state האמיתיים שלך. זה ה-REPL של HCL: בדוק פה ביטוי <code>for</code>, <code>lookup()</code> או <code>cidrsubnet()</code>, ולא ב-plan שלוקח שתי דקות." },
        hints: [{ en: "The console reads expressions from stdin, so pipe one in.", he: "ה-console קורא ביטויים מ-stdin, אז העבר אחד ב-pipe." }, { en: "<code>echo 'local.common_tags' | terraform console -var-file=prod.tfvars</code>", he: "<code>echo 'local.common_tags' | terraform console -var-file=prod.tfvars</code>" }],
        check: (Q) => any(Q, x => x.cmd === "console" && (x.exprs || []).some(e => /local\.|var\./.test(e))) },
      { id: "oops", t: { en: "The classic mistake, safely: switch back to the <code>dev</code> workspace and run a plan with <b>prod.tfvars</b>. Read it carefully. <b>Do not apply.</b>", he: "הטעות הקלאסית, בבטחה: חזור ל-workspace של <code>dev</code> והרץ plan עם <b>prod.tfvars</b>. קרא אותו בעיון. <b>אל תעשה apply.</b>" },
        why: { en: "Terraform wants to <b>replace</b> the dev resource group and storage account with prod-named ones: <code>-/+</code> and <code># forces replacement</code> on <code>name</code>. Nothing in Terraform links a workspace to its tfvars file; that link lives only in your head or your pipeline. One wrong flag and dev is deleted. Pipelines must pick both from the same variable, and you read every <code>-/+</code>.", he: "Terraform רוצה <b>להחליף</b> את ה-resource group וה-storage account של dev באחרים עם שמות של prod: <code>-/+</code> ו-<code># forces replacement</code> על <code>name</code>. שום דבר ב-Terraform לא מקשר workspace לקובץ ה-tfvars שלו; הקשר הזה קיים רק בראש שלך או ב-pipeline. דגל אחד לא נכון ו-dev נמחק. pipelines חייבים לבחור את שניהם מאותו משתנה, ואתה קורא כל <code>-/+</code>." },
        hints: [{ en: "<code>terraform workspace select dev</code>", he: "<code>terraform workspace select dev</code>" }, { en: "<code>terraform plan -var-file=prod.tfvars</code> and look for <code>-/+</code>", he: "<code>terraform plan -var-file=prod.tfvars</code> וחפש <code>-/+</code>" }],
        check: (Q) => any(Q, x => x.cmd === "plan" && x.ok && x.ws === "dev" && x.replace > 0 && x.vars && x.vars.env === "prod") && !!Q.tf.cloudFind("azurerm_resource_group", "rg-orders-dev") },
      { id: "isolate", t: { en: "Decide: how should dev and prod state really be separated in a company?", he: "החלט: איך צריך באמת להפריד את ה-state של dev ו-prod בחברה?" },
        ask: {
          q: { en: "Workspaces worked here. For long-lived dev and prod environments, what do most experienced teams do?", he: "workspaces עבדו כאן. לסביבות dev ו-prod שחיות לאורך זמן, מה רוב הצוותים המנוסים עושים?" },
          options: [
            { en: "Keep workspaces: one backend, one set of credentials, terraform workspace select prod before applying", he: "להישאר עם workspaces: backend אחד, סט הרשאות אחד, terraform workspace select prod לפני apply" },
            { en: "Separate state per environment: its own backend key (or storage account) and its own credentials and subscription, chosen by the pipeline (a folder per env, or -backend-config=prod.backend.hcl)", he: "state נפרד לכל סביבה: backend key (או storage account) משלו, והרשאות ו-subscription משלו, שה-pipeline בוחר (תיקייה לכל סביבה, או -backend-config=prod.backend.hcl)" },
            { en: "One state for both environments, with count = 2 on every resource", he: "state אחד לשתי הסביבות, עם count = 2 על כל resource" }
          ],
          answer: 1,
          why: [{ en: "With workspaces, the same identity can write both states, and the environment is one forgotten <code>select</code> away. You just saw how close that is.", he: "עם workspaces, אותה זהות יכולה לכתוב לשני ה-states, והסביבה רחוקה <code>select</code> אחד שנשכח. הרגע ראית כמה זה קרוב." }, null, { en: "One state means one blast radius: every plan touches prod, every lock blocks both, and a bad refactor destroys both.", he: "state אחד זה blast radius אחד: כל plan נוגע ב-prod, כל lock חוסם את שתיהן, ו-refactor גרוע הורס את שתיהן." }],
          explain: { en: "Right. The goal is that a dev credential physically can't touch prod state or prod resources. Workspaces are great for short-lived copies (a feature branch environment), not as the wall between dev and prod.", he: "נכון. המטרה היא שהרשאה של dev פיזית לא תוכל לגעת ב-state או ב-resources של prod. workspaces מצוינים לעותקים קצרי חיים (סביבה ל-feature branch), לא בתור הקיר בין dev ל-prod." }
        },
        hints: [{ en: "Ask: what stops a dev credential from writing prod state?", he: "שאל: מה מונע מהרשאה של dev לכתוב ל-state של prod?" }] },
      { id: "precedence", t: { en: "Decide: which value wins?", he: "החלט: איזה ערך מנצח?" },
        ask: {
          q: { en: "terraform.tfvars says env = \"dev\", the shell has TF_VAR_env=qa, and you run terraform plan -var-file=prod.tfvars (which says env = \"prod\"). Which value does Terraform use?", he: "ב-terraform.tfvars כתוב env = \"dev\", ב-shell מוגדר TF_VAR_env=qa, ואתה מריץ terraform plan -var-file=prod.tfvars (שבו כתוב env = \"prod\"). באיזה ערך Terraform משתמש?" },
          options: [{ en: "dev, because terraform.tfvars is loaded automatically", he: "dev, כי terraform.tfvars נטען אוטומטית" }, { en: "qa, because environment variables always win", he: "qa, כי משתני סביבה תמיד מנצחים" }, { en: "prod, because -var and -var-file on the command line are applied last", he: "prod, כי הדגלים בשורת הפקודה (-var ו-var-file) מוחלים אחרונים" }],
          answer: 2,
          why: [{ en: "terraform.tfvars is loaded, but before the command-line flags, so they override it.", he: "terraform.tfvars נטען, אבל לפני הדגלים בשורת הפקודה, ולכן הם דורסים אותו." }, { en: "TF_VAR_ variables are the <i>weakest</i> source after defaults: every file and flag overrides them.", he: "משתני TF_VAR_ הם המקור ה<i>חלש</i> ביותר אחרי ה-defaults: כל קובץ וכל דגל דורסים אותם." }, null],
          explain: { en: "Right. Order, last wins: defaults, then TF_VAR_ environment variables, then terraform.tfvars, then *.auto.tfvars, then -var and -var-file in the order you typed them.", he: "נכון. הסדר, האחרון מנצח: defaults, אחר כך משתני סביבה TF_VAR_, אחר כך terraform.tfvars, אחר כך קבצי <code>*.auto.tfvars</code>, ואחר כך הדגלים <code>-var</code> ו-<code>-var-file</code> לפי הסדר שבו הקלדת אותם." }
        },
        hints: [{ en: "The more explicit the source, the later it is applied.", he: "ככל שהמקור מפורש יותר, הוא מוחל מאוחר יותר." }] }
    ],
    tips: [
      { en: "Show the workspace in your prompt: <code>PS1='[tf:$(terraform workspace show 2&gt;/dev/null)] \\w$ '</code>. Most real accidents are \"I thought I was in dev\".", he: "הצג את ה-workspace ב-prompt: <code>PS1='[tf:$(terraform workspace show 2&gt;/dev/null)] \\w$ '</code>. רוב התאונות האמיתיות הן \"חשבתי שאני ב-dev\"." },
      { en: "Pick the vars file from the workspace so they can't disagree: <code>terraform plan -var-file=\"$(terraform workspace show).tfvars\"</code>.", he: "בחר את קובץ המשתנים לפי ה-workspace כדי שהם לא יוכלו לא להסכים: <code>terraform plan -var-file=\"$(terraform workspace show).tfvars\"</code>." },
      { en: "<code>export TF_VAR_db_password=...</code> passes secrets without writing them to a file. They still end up in state, so protect the state.", he: "<code>export TF_VAR_db_password=...</code> מעביר סודות בלי לכתוב אותם לקובץ. הם עדיין מגיעים ל-state, אז תגן על ה-state." },
      { en: "<code>echo 'merge(local.common_tags, {owner = \"sre\"})' | terraform console</code>: test expressions in seconds.", he: "<code>echo 'merge(local.common_tags, {owner = \"sre\"})' | terraform console</code>: בדוק ביטויים בשניות." },
      { en: "Separate state per env with one codebase: <code>terraform init -backend-config=env/prod.backend.hcl -reconfigure</code>, where the file sets <code>key</code> (and the storage account) for that environment.", he: "state נפרד לכל סביבה עם קוד אחד: <code>terraform init -backend-config=env/prod.backend.hcl -reconfigure</code>, כשהקובץ קובע את ה-<code>key</code> (ואת ה-storage account) של אותה סביבה." },
      { en: "Mark secrets <code>sensitive = true</code> on the variable and the output: plans and logs show <code>(sensitive value)</code> instead of the password.", he: "סמן סודות ב-<code>sensitive = true</code> על המשתנה ועל ה-output: plans ו-logs מציגים <code>(sensitive value)</code> במקום הסיסמה." }
    ],
    debrief: {
      en: "One codebase, two environments, no copy-paste. <b>Variables</b> are inputs (with validation as the first line of defense), <b>locals</b> are values computed once, and a <code>.tfvars</code> file per environment holds the differences. <b>Workspaces</b> gave each environment its own state, and also showed their weak spot: nothing ties a workspace to its variables, so the wrong pair produces a plan that replaces dev with prod. That's why long-lived environments usually get fully separate state and credentials.",
      he: "קוד אחד, שתי סביבות, בלי copy-paste. <b>variables</b> הם קלטים (עם validation כקו הגנה ראשון), <b>locals</b> הם ערכים שמחושבים פעם אחת, וקובץ <code>.tfvars</code> לכל סביבה מחזיק את ההבדלים. <b>workspaces</b> נתנו לכל סביבה state משלה, וגם הראו את נקודת התורפה שלהם: שום דבר לא קושר workspace למשתנים שלו, אז הזוג הלא נכון מייצר plan שמחליף את dev ב-prod. לכן סביבות שחיות לאורך זמן מקבלות בדרך כלל state והרשאות נפרדים לגמרי."
    },
    followups: [
      { level: 1, q: { en: "What is the difference between a variable, a local and an output?", he: "מה ההבדל בין variable, local ו-output?" }, a: { en: "A variable is an input to a module, set by the caller (tfvars, -var, TF_VAR_, or the parent module). A local is a named expression computed inside the module, not settable from outside. An output is a value the module exposes to its caller, or to the user and other tools via terraform output.", he: "variable הוא קלט ל-module, שמי שקורא לו קובע (tfvars, -var, TF_VAR_, או ה-module ההורה). local הוא ביטוי עם שם שמחושב בתוך ה-module, ואי אפשר לקבוע אותו מבחוץ. output הוא ערך שה-module חושף למי שקרא לו, או למשתמש ולכלים אחרים דרך terraform output." } },
      { level: 2, q: { en: "Workspaces or separate directories per environment: what are the trade-offs?", he: "workspaces או תיקייה לכל סביבה: מה ה-trade-offs?" }, a: { en: "Workspaces: one codebase and one backend config, quick to create, good for ephemeral environments; but the same credentials reach every state and the current workspace is hidden state on your laptop. Separate directories or backend configs: explicit, separate credentials and blast radius, easy to see in a PR which environment changes; but more wiring, usually solved with shared modules plus thin per-env roots, or tools like Terragrunt.", he: "workspaces: קוד אחד וקונפיגורציית backend אחת, מהיר ליצור, טוב לסביבות זמניות; אבל אותן הרשאות מגיעות לכל state, וה-workspace הנוכחי הוא מצב נסתר על המחשב שלך. תיקיות או backend configs נפרדים: מפורש, הרשאות ו-blast radius נפרדים, קל לראות ב-PR איזו סביבה משתנה; אבל יותר חיווט, שבדרך כלל פותרים עם modules משותפים ותיקיות root דקות לכל סביבה, או עם כלים כמו Terragrunt." } },
      { level: 3, q: { en: "How do you keep secrets like a DB password out of Terraform code, and are they safe once in state?", he: "איך מחזיקים סודות כמו סיסמת DB מחוץ לקוד של Terraform, והאם הם בטוחים כשהם ב-state?" }, a: { en: "Pass them as sensitive variables from the CI secret store (TF_VAR_...), or better, read them at apply time from a vault (Key Vault data source) or let the platform generate them (random_password, managed identities, no password at all). They still land in state in plain text, so the state backend needs encryption, tight RBAC and audit logs. Since Terraform 1.10, ephemeral values and write-only arguments can keep some secrets out of state entirely.", he: "מעבירים אותם כ-sensitive variables מה-secret store של ה-CI (TF_VAR_...), או עדיף, קוראים אותם בזמן apply מ-vault (data source של Key Vault) או נותנים לפלטפורמה לייצר אותם (random_password, managed identities, בלי סיסמה בכלל). הם עדיין נוחתים ב-state כטקסט גלוי, ולכן ה-backend צריך הצפנה, RBAC הדוק ו-audit logs. מאז Terraform 1.10, ערכים ephemeral וארגומנטים write-only יכולים להשאיר חלק מהסודות מחוץ ל-state לגמרי." } },
      { level: 4, q: { en: "You run 40 services across dev, staging and prod in 3 regions. How do you structure the Terraform code and state?", he: "אתה מריץ 40 שירותים על dev, staging ו-prod ב-3 regions. איך אתה בונה את הקוד וה-state של Terraform?" }, a: { en: "Versioned shared modules for the building blocks; thin root configurations per service, environment and region (or one root with per-env backend configs generated by a tool like Terragrunt); a state per service-env-region so blast radius and lock contention stay small; credentials per environment with prod isolated in its own subscription; promotion by bumping module versions dev to staging to prod; and a pipeline that plans every affected root on each PR.", he: "modules משותפים עם גרסאות לאבני הבניין; תיקיות root דקות לכל שירות, סביבה ו-region (או root אחד עם backend configs לכל סביבה שכלי כמו Terragrunt מייצר); state לכל שירות-סביבה-region כדי שה-blast radius והתחרות על נעילות יישארו קטנים; הרשאות לכל סביבה, עם prod מבודד ב-subscription משלו; קידום על ידי העלאת גרסת module מ-dev ל-staging ל-prod; ו-pipeline שעושה plan לכל root מושפע בכל PR." } }
    ],
    solution: [
      { write: D2 + "/variables.tf", content: "variable \"env\" {\n  type        = string\n  description = \"Environment name\"\n\n  validation {\n    condition     = contains([\"dev\", \"prod\"], var.env)\n    error_message = \"env must be dev or prod.\"\n  }\n}\n\nvariable \"replication\" {\n  type    = string\n  default = \"LRS\"\n}\n" },
      { write: D2 + "/main.tf", content: "locals {\n  common_tags = {\n    app = \"orders\"\n    env = var.env\n  }\n}\n\nresource \"azurerm_resource_group\" \"rg\" {\n  name     = \"rg-orders-${var.env}\"\n  location = \"westeurope\"\n  tags     = local.common_tags\n}\n\nresource \"azurerm_storage_account\" \"data\" {\n  name                     = \"storders${var.env}01\"\n  resource_group_name      = azurerm_resource_group.rg.name\n  location                 = azurerm_resource_group.rg.location\n  account_tier             = \"Standard\"\n  account_replication_type = var.replication\n  tags                     = local.common_tags\n}\n" },
      { write: D2 + "/dev.tfvars", content: "env = \"dev\"\n" },
      { write: D2 + "/prod.tfvars", content: "env         = \"prod\"\nreplication = \"GRS\"\n" },
      "terraform init", "terraform plan", "terraform plan -var 'env=prd'",
      "terraform workspace new dev", "terraform plan -var-file=dev.tfvars -out=dev.tfplan", "terraform apply dev.tfplan", "ls terraform.tfstate.d",
      "terraform workspace new prod", "terraform plan -var-file=prod.tfvars -out=prod.tfplan", "terraform apply prod.tfplan",
      "echo 'local.common_tags' | terraform console -var-file=prod.tfvars",
      "terraform workspace select dev", "terraform plan -var-file=prod.tfvars",
      { answer: "isolate" }, { answer: "precedence" }
    ]
  });

  // ======================================================================
  // 3. Senior: drift and import
  // ======================================================================
  const D3 = "/home/dev/infra/payments";
  const PAY_MAIN = `resource "azurerm_resource_group" "rg" {
  name     = "rg-payments-prod"
  location = "westeurope"
}

resource "azurerm_storage_account" "ledger" {
  name                     = "stpaymentsledger01"
  resource_group_name      = azurerm_resource_group.rg.name
  location                 = azurerm_resource_group.rg.location
  account_tier             = "Standard"
  account_replication_type = "ZRS"
  min_tls_version          = "TLS1_2"

  tags = {
    env  = "prod"
    team = "payments"
  }
}

resource "azurerm_network_security_group" "api" {
  name                = "nsg-payments-api"
  location            = azurerm_resource_group.rg.location
  resource_group_name = azurerm_resource_group.rg.name

  security_rule {
    name                       = "allow-https"
    priority                   = 200
    direction                  = "Inbound"
    access                     = "Allow"
    protocol                   = "Tcp"
    source_port_range          = "*"
    destination_port_range     = "443"
    source_address_prefix      = "*"
    destination_address_prefix = "*"
  }
}
`;
  I.labs.push({
    id: "tf-drift-import", topic: "terraform", level: 3, icon: "🧭", minutes: 35,
    title: { en: "Terraform drift: someone clicked in the portal", he: "Terraform drift: מישהו לחץ ב-portal" },
    brief: {
      en: "Monday morning, payments prod. Over the weekend people \"helped\": a tag on the ledger storage account was changed and a new one added, an <b>SSH rule open to the whole internet</b> appeared on the API's network security group, and the data team created a storage account for exports by hand. The code in Git knows none of this. Your job: <b>see</b> the drift, find <b>who</b> did it, decide <b>what to keep</b>, write it into code, revert the rest, and bring the hand-made account under Terraform with an <b>import block</b>, until the plan is clean.",
      he: "יום שני בבוקר, payments ב-prod. בסוף השבוע אנשים \"עזרו\": tag על ה-storage account של ה-ledger שונה ונוסף tag חדש, על ה-network security group של ה-API הופיע <b>כלל SSH שפתוח לכל האינטרנט</b>, וצוות ה-data יצר ביד storage account בשביל exports. הקוד ב-Git לא יודע על כל זה. המשימה שלך: <b>לראות</b> את ה-drift, למצוא <b>מי</b> עשה אותו, להחליט <b>מה נשאר</b>, לכתוב את זה בקוד, להחזיר את השאר, ולהכניס את ה-account שנוצר ביד לניהול של Terraform עם <b>import block</b>, עד שה-plan נקי."
    },
    lessons: LESSONS.concat(["staff-terraform-at-scale"]),
    commands: ["terraform init", "terraform plan [-refresh-only] [-out=tfplan] [-detailed-exitcode]", "terraform plan -generate-config-out=generated.tf", "terraform apply tfplan", "terraform import ADDR ID", "terraform state list | show ADDR", "az monitor activity-log list -g RG -o table", "az network nsg rule list -g RG --nsg-name NSG -o table", "az storage account list -g RG -o table", "az storage account show -n NAME -g RG --query id -o tsv", "nano main.tf | imports.tf"],
    view: [],
    setup(W, E) {
      E.tf.setup(W, { dir: D3, files: { "versions.tf": VERSIONS, "main.tf": PAY_MAIN } });
      E.tf.run(W, "terraform init"); E.tf.run(W, "terraform apply -auto-approve");
      const sa = E.tf.cloudFind(W, "azurerm_storage_account", "stpaymentsledger01");
      sa.attrs.tags = { env: "prod", team: "billing", costcenter: "cc-7731" };
      E.tf.activity(W, "Microsoft.Storage/storageAccounts/write", sa.attrs.id, "finance-ops@acme.io", 3000);
      const nsg = E.tf.cloudFind(W, "azurerm_network_security_group", "nsg-payments-api");
      nsg.attrs.security_rule.push({ name: "allow-ssh-debug", priority: 100, direction: "Inbound", access: "Allow", protocol: "Tcp", source_port_range: "*", destination_port_range: "22", source_address_prefix: "*", destination_address_prefix: "*" });
      E.tf.activity(W, "Microsoft.Network/networkSecurityGroups/securityRules/write", nsg.attrs.id + "/securityRules/allow-ssh-debug", "night-oncall@acme.io", 1500);
      const ex = E.tf.cloudAdd(W, "azurerm_storage_account", { name: "stpaymentsexports", resource_group_name: "rg-payments-prod", location: "westeurope", account_tier: "Standard", account_replication_type: "LRS", tags: { owner: "data" } }, { by: "portal" });
      E.tf.activity(W, "Microsoft.Storage/storageAccounts/write", ex.attrs.id, "data-eng@acme.io", 900);
      E.tf.uninit(W, D3); E.tf.clearLog(W);
    },
    tasks: [
      { id: "init", t: { en: "You just pulled the repo on a fresh laptop. Get the folder ready.", he: "הרגע עשית pull ל-repo על מחשב חדש. הכן את התיקייה." },
        why: { en: "The lock file came with the repo, so init reused the pinned azurerm version instead of picking a new one. Same provider as CI, same behavior.", he: "קובץ ה-lock הגיע עם ה-repo, אז init השתמש שוב בגרסת azurerm הנעולה במקום לבחור חדשה. אותו provider כמו ב-CI, אותה התנהגות." },
        hints: [{ en: "<code>terraform init</code>", he: "<code>terraform init</code>" }],
        check: (Q) => Q.tf.inited(D3) },
      { id: "plan", t: { en: "Run a plan. Read the section <b>Objects have changed outside of Terraform</b>: what changed, on which resources?", he: "הרץ plan. קרא את החלק <b>Objects have changed outside of Terraform</b>: מה השתנה, ועל אילו resources?" },
        why: { en: "Before diffing, plan <b>refreshes</b>: it reads every resource in state from Azure. The ledger's tags changed and the NSG has an extra rule. The second half of the plan is Terraform's answer: put everything back the way the code says, including deleting a tag that someone may need.", he: "לפני ההשוואה, plan עושה <b>refresh</b>: הוא קורא מ-Azure כל resource שב-state. ה-tags של ה-ledger השתנו ול-NSG יש כלל נוסף. החצי השני של ה-plan הוא התשובה של Terraform: להחזיר הכול למה שהקוד אומר, כולל למחוק tag שאולי מישהו צריך." },
        hints: [{ en: "<code>terraform plan</code>", he: "<code>terraform plan</code>" }],
        check: (Q) => any(Q, x => x.cmd === "plan" && x.ok && x.drift > 0 && !x.refreshOnly) },
      { id: "who", t: { en: "Before you undo anything, find out who changed what. Read the activity log of the resource group.", he: "לפני שאתה מבטל משהו, תברר מי שינה מה. קרא את ה-activity log של ה-resource group." },
        why: { en: "Finance tagged the ledger with a cost center, the night on-call opened SSH \"for debugging\", and data engineering created the exports account. Each one needs a different answer, and you only know that because you asked before you applied. Drift is a people problem first.", he: "ה-finance תייגו את ה-ledger עם cost center, ה-on-call של הלילה פתח SSH \"בשביל debug\", וה-data engineering יצרו את ה-account של ה-exports. כל אחד צריך תשובה אחרת, ואתה יודע את זה רק כי שאלת לפני שעשית apply. drift הוא קודם כול בעיה של אנשים." },
        hints: [{ en: "<code>az monitor activity-log list</code> with the resource group.", he: "<code>az monitor activity-log list</code> עם ה-resource group." }, { en: "<code>az monitor activity-log list -g rg-payments-prod -o table</code>", he: "<code>az monitor activity-log list -g rg-payments-prod -o table</code>" }],
        check: (Q) => Q.ran(/az monitor activity-log list\b/) },
      { id: "refresh", t: { en: "Run a <b>refresh-only</b> plan: the view of the drift alone, with no proposed changes.", he: "הרץ plan מסוג <b>refresh-only</b>: מבט על ה-drift בלבד, בלי הצעות לשינוי." },
        why: { en: "<code>-refresh-only</code> asks one question: how does reality differ from my state? Applying it would only update the state to match the cloud. It would <i>not</i> change the code, so the next normal plan would still try to remove the SSH rule and the tag. It's a lens, not a fix.", he: "<code>-refresh-only</code> שואל שאלה אחת: במה המציאות שונה מה-state שלי? apply שלו רק היה מעדכן את ה-state כדי שיתאים לענן. הוא <i>לא</i> היה משנה את הקוד, אז ה-plan הרגיל הבא עדיין היה מנסה למחוק את כלל ה-SSH ואת ה-tag. זו עדשה, לא תיקון." },
        hints: [{ en: "<code>terraform plan -refresh-only</code>", he: "<code>terraform plan -refresh-only</code>" }],
        check: (Q) => any(Q, x => x.cmd === "plan" && x.ok && x.refreshOnly && x.drift > 0) },
      { id: "decide", t: { en: "Decide what to do with each change.", he: "החלט מה לעשות עם כל שינוי." },
        ask: {
          q: { en: "Finance needs the costcenter tag for billing. Team must stay \"payments\". SSH from the internet must not exist in prod. What's the right move?", he: "ה-finance צריכים את ה-tag של costcenter בשביל החיובים. ה-team חייב להישאר \"payments\". SSH מהאינטרנט אסור שיהיה ב-prod. מה הצעד הנכון?" },
          options: [
            { en: "terraform apply -refresh-only: accept everything into state, so the plan goes quiet", he: "terraform apply -refresh-only: לקבל הכול לתוך ה-state, כדי שה-plan ישתוק" },
            { en: "terraform apply right now: put everything back exactly as the code says", he: "terraform apply עכשיו: להחזיר הכול בדיוק למה שהקוד אומר" },
            { en: "Write costcenter into the code (keep team = payments), then plan and apply: Terraform restores the team tag and deletes the SSH rule", he: "לכתוב את costcenter בקוד (ולהשאיר team = payments), ואז plan ו-apply: Terraform מחזיר את ה-tag של team ומוחק את כלל ה-SSH" }
          ],
          answer: 2,
          why: [{ en: "That accepts the SSH rule into state but not into code, so the next plan deletes it anyway, while hiding the problem today. And nobody decided anything.", he: "זה מקבל את כלל ה-SSH לתוך ה-state אבל לא לתוך הקוד, אז ה-plan הבא ימחק אותו בכל מקרה, ובינתיים מסתיר את הבעיה היום. ואף אחד לא החליט כלום." }, { en: "That removes the costcenter tag finance asked for, and they'll just click it back tomorrow. Drift that people need must become code.", he: "זה מוחק את ה-tag של costcenter שה-finance ביקשו, והם פשוט יוסיפו אותו בקליק מחר. drift שאנשים צריכים חייב להפוך לקוד." }, null],
          explain: { en: "Right. Every drift gets a decision: <b>codify</b> what's legitimate, <b>revert</b> what isn't. The code is the only place a change survives the next apply.", he: "נכון. כל drift מקבל החלטה: <b>לכתוב בקוד</b> את מה שלגיטימי, <b>להחזיר</b> את מה שלא. הקוד הוא המקום היחיד שבו שינוי שורד את ה-apply הבא." }
        },
        hints: [{ en: "Which change do people actually need? Which one is a security hole?", he: "איזה שינוי אנשים באמת צריכים? איזה מהם הוא חור אבטחה?" }] },
      { id: "codify", t: { en: "Edit <code>main.tf</code>: add <code>costcenter = \"cc-7731\"</code> to the ledger's tags. Keep <code>team = \"payments\"</code>.", he: "ערוך את <code>main.tf</code>: הוסף <code>costcenter = \"cc-7731\"</code> ל-tags של ה-ledger. השאר <code>team = \"payments\"</code>." },
        why: { en: "Now the legitimate change is reviewed, versioned and permanent. If finance needs another tag next quarter, the path is a PR, not the portal.", he: "עכשיו השינוי הלגיטימי עבר review, יש לו גרסה והוא קבוע. אם ה-finance יצטרכו tag נוסף ברבעון הבא, הדרך היא PR, לא ה-portal." },
        hints: [{ en: "<code>nano main.tf</code>, find the <code>tags</code> block of <code>azurerm_storage_account.ledger</code>.", he: "<code>nano main.tf</code>, מצא את בלוק ה-<code>tags</code> של <code>azurerm_storage_account.ledger</code>." }, { en: "<pre>  tags = {\n    env        = \"prod\"\n    team       = \"payments\"\n    costcenter = \"cc-7731\"\n  }</pre>", he: "<pre>  tags = {\n    env        = \"prod\"\n    team       = \"payments\"\n    costcenter = \"cc-7731\"\n  }</pre>" }],
        check: (Q) => { const t = Q.tf.litAttr(D3, "azurerm_storage_account.ledger", "tags"); return !!(t && t.costcenter === "cc-7731" && t.team === "payments"); } },
      { id: "revert", t: { en: "Plan to a file, read it (the SSH rule must be on its way out), and apply it.", he: "עשה plan לקובץ, קרא אותו (כלל ה-SSH חייב להיות בדרך החוצה), ועשה לו apply." },
        why: { en: "Two in-place updates: the NSG loses <code>allow-ssh-debug</code>, the ledger gets <code>team = payments</code> back and keeps <code>costcenter</code>. Check with <code>az network nsg rule list ... -o table</code>. Next step for the team: an Azure Policy or a scheduled <code>plan -detailed-exitcode</code> that alerts on drift, so nobody finds it by luck on Monday.", he: "שני עדכונים במקום: ה-NSG מאבד את <code>allow-ssh-debug</code>, ה-ledger מקבל בחזרה <code>team = payments</code> ושומר את <code>costcenter</code>. בדוק עם <code>az network nsg rule list ... -o table</code>. הצעד הבא לצוות: Azure Policy או <code>plan -detailed-exitcode</code> מתוזמן שמתריע על drift, כדי שאף אחד לא יגלה אותו במזל ביום שני." },
        hints: [{ en: "<code>terraform plan -out=tfplan</code>, read it, then <code>terraform apply tfplan</code>.", he: "<code>terraform plan -out=tfplan</code>, קרא אותו, ואז <code>terraform apply tfplan</code>." }, { en: "Verify: <code>az network nsg rule list -g rg-payments-prod --nsg-name nsg-payments-api -o table</code>", he: "וודא: <code>az network nsg rule list -g rg-payments-prod --nsg-name nsg-payments-api -o table</code>" }],
        check: (Q) => { const n = Q.tf.cloudFind("azurerm_network_security_group", "nsg-payments-api"), s = Q.tf.cloudFind("azurerm_storage_account", "stpaymentsledger01"); return !!(n && s && !(n.attrs.security_rule || []).some(r => String(r.destination_port_range) === "22") && s.attrs.tags.team === "payments" && s.attrs.tags.costcenter === "cc-7731"); } },
      { id: "find", t: { en: "Now the hand-made account. List the storage accounts in the group, then print the full Azure <b>resource ID</b> of <code>stpaymentsexports</code>.", he: "עכשיו ה-account שנוצר ביד. הצג את ה-storage accounts בקבוצה, ואחר כך הדפס את ה-<b>resource ID</b> המלא של <code>stpaymentsexports</code> ב-Azure." },
        why: { en: "Terraform plans never mention this account: it isn't in state and isn't in code, so for Terraform it doesn't exist. Only the cloud's own inventory shows it. To adopt it you need its ID: for azurerm that's the full ARM path.", he: "ה-plans של Terraform אף פעם לא מזכירים את ה-account הזה: הוא לא ב-state ולא בקוד, אז מבחינת Terraform הוא לא קיים. רק המלאי של הענן עצמו מראה אותו. כדי לאמץ אותו אתה צריך את ה-ID שלו: ב-azurerm זה הנתיב המלא של ARM." },
        hints: [{ en: "<code>az storage account list -g rg-payments-prod -o table</code>", he: "<code>az storage account list -g rg-payments-prod -o table</code>" }, { en: "<code>az storage account show -n stpaymentsexports -g rg-payments-prod --query id -o tsv</code>", he: "<code>az storage account show -n stpaymentsexports -g rg-payments-prod --query id -o tsv</code>" }],
        check: (Q) => Q.ran(/az storage account show\b.*stpaymentsexports/) },
      { id: "block", t: { en: "Create <code>imports.tf</code> with an <code>import</code> block: <code>to = azurerm_storage_account.exports</code> and <code>id</code> = the ID you just printed. Run a plan and read the error.", he: "צור <code>imports.tf</code> עם בלוק <code>import</code>: <code>to = azurerm_storage_account.exports</code> ו-<code>id</code> = ה-ID שהדפסת עכשיו. הרץ plan וקרא את השגיאה." },
        why: { en: "\"Configuration for import target does not exist\": an import block adopts a real object into an address, and the address needs a resource block. You could write it by hand from <code>az ... show</code>, or let Terraform draft it.", he: "\"Configuration for import target does not exist\": בלוק import מאמץ אובייקט אמיתי לכתובת, והכתובת צריכה בלוק resource. אפשר לכתוב אותו ביד לפי <code>az ... show</code>, או לתת ל-Terraform לכתוב טיוטה." },
        hints: [{ en: "<pre>import {\n  to = azurerm_storage_account.exports\n  id = \"/subscriptions/.../resourceGroups/rg-payments-prod/providers/Microsoft.Storage/storageAccounts/stpaymentsexports\"\n}</pre>", he: "<pre>import {\n  to = azurerm_storage_account.exports\n  id = \"/subscriptions/.../resourceGroups/rg-payments-prod/providers/Microsoft.Storage/storageAccounts/stpaymentsexports\"\n}</pre>" }, { en: "Copy the exact ID from <code>az storage account show ... --query id -o tsv</code>, then <code>terraform plan</code>.", he: "העתק את ה-ID המדויק מ-<code>az storage account show ... --query id -o tsv</code>, ואז <code>terraform plan</code>." }],
        check: (Q) => { const t = Q.tf.tree(D3); return !!(t.root && t.root.imports.some(i => i.to === "azurerm_storage_account.exports")); } },
      { id: "generate", t: { en: "Let Terraform write the resource block for you: plan with <code>-generate-config-out=generated.tf</code>, then read the file.", he: "תן ל-Terraform לכתוב בשבילך את בלוק ה-resource: plan עם <code>-generate-config-out=generated.tf</code>, ואז קרא את הקובץ." },
        why: { en: "Terraform read the real object and wrote HCL for it, then planned <b>1 to import, 0 to change</b>. Treat the file as a draft: delete arguments that are just defaults, replace hard-coded names with references (<code>azurerm_resource_group.rg.name</code>), and move it next to its neighbours.", he: "Terraform קרא את האובייקט האמיתי וכתב בשבילו HCL, ואז עשה plan של <b>1 to import, 0 to change</b>. תתייחס לקובץ כטיוטה: מחק ארגומנטים שהם סתם defaults, החלף שמות קשיחים בהפניות (<code>azurerm_resource_group.rg.name</code>), והעבר אותו ליד השכנים שלו." },
        hints: [{ en: "<code>terraform plan -generate-config-out=generated.tf</code>, then <code>cat generated.tf</code>", he: "<code>terraform plan -generate-config-out=generated.tf</code>, ואז <code>cat generated.tf</code>" }],
        check: (Q) => !!Q.file(D3 + "/generated.tf") && !!Q.tf.res(D3, "azurerm_storage_account.exports") },
      { id: "import", t: { en: "Apply the import through a saved plan.", he: "עשה את ה-import דרך plan שמור." },
        why: { en: "\"1 imported, 0 added, 0 changed\". The import went through the same plan, review and apply as any change: that's why import blocks beat the old <code>terraform import</code> command, which writes state immediately with nothing to review.", he: "\"1 imported, 0 added, 0 changed\". ה-import עבר את אותו plan, review ו-apply כמו כל שינוי: בגלל זה בלוקים של import עדיפים על הפקודה הישנה <code>terraform import</code>, שכותבת state מיד בלי שום דבר לבדוק." },
        hints: [{ en: "<code>terraform plan -out=tfplan</code>, then <code>terraform apply tfplan</code>", he: "<code>terraform plan -out=tfplan</code>, ואז <code>terraform apply tfplan</code>" }],
        check: (Q) => !!Q.tf.state(D3)["azurerm_storage_account.exports"] },
      { id: "clean", t: { en: "Prove it's done the way a pipeline would: a plan with <code>-detailed-exitcode</code> that finds nothing to do.", he: "הוכח שסיימת כמו ש-pipeline היה מוכיח: plan עם <code>-detailed-exitcode</code> שלא מוצא מה לעשות." },
        why: { en: "Exit code 0 = no changes, 2 = changes, 1 = error. Run this nightly against prod and alert on 2: that's a drift detector in one line. Your import block can stay as a record, or be deleted now that the object is in state.", he: "קוד יציאה 0 = אין שינויים, 2 = יש שינויים, 1 = שגיאה. תריץ את זה כל לילה מול prod ותתריע על 2: זה גלאי drift בשורה אחת. בלוק ה-import שלך יכול להישאר כתיעוד, או להימחק עכשיו כשהאובייקט ב-state." },
        hints: [{ en: "<code>terraform plan -detailed-exitcode</code>", he: "<code>terraform plan -detailed-exitcode</code>" }],
        check: (Q) => any(Q, x => x.cmd === "plan" && x.ok && x.detailed && x.noChanges && !x.refreshOnly) && !!Q.tf.state(D3)["azurerm_storage_account.exports"] },
      { id: "cli", t: { en: "Decide: import block or <code>terraform import</code>?", he: "החלט: בלוק import או <code>terraform import</code>?" },
        ask: {
          q: { en: "Why do teams prefer import blocks (Terraform 1.5+) over the terraform import command?", he: "למה צוותים מעדיפים בלוקים של import (מ-Terraform 1.5) על פני הפקודה terraform import?" },
          options: [
            { en: "The CLI command can't import Azure resources", he: "הפקודה ב-CLI לא יכולה לעשות import ל-resources של Azure" },
            { en: "Import blocks are code: they show up in the plan, get reviewed in the PR, run in CI with the right credentials, and can generate config; the CLI changes state instantly from someone's laptop", he: "בלוקים של import הם קוד: הם מופיעים ב-plan, עוברים review ב-PR, רצים ב-CI עם ההרשאות הנכונות, ויכולים לייצר קונפיגורציה; ה-CLI משנה state מיד מהמחשב של מישהו" },
            { en: "Import blocks also delete the object from the portal so only Terraform can see it", he: "בלוקים של import גם מוחקים את האובייקט מה-portal כך שרק Terraform יכול לראות אותו" }
          ],
          answer: 1,
          why: [{ en: "It can; you could have run <code>terraform import azurerm_storage_account.exports &lt;id&gt;</code>. The difference is the process, not the capability.", he: "היא יכולה; יכולת להריץ <code>terraform import azurerm_storage_account.exports &lt;id&gt;</code>. ההבדל הוא בתהליך, לא ביכולת." }, null, { en: "Import never touches the object. It only records it in state under an address.", he: "import אף פעם לא נוגע באובייקט. הוא רק רושם אותו ב-state תחת כתובת." }],
          explain: { en: "Right. State changes deserve the same review as resource changes. The CLI is still handy for a one-off on your own sandbox.", he: "נכון. שינויים ב-state ראויים לאותו review כמו שינויים ב-resources. ה-CLI עדיין שימושי לפעולה חד-פעמית ב-sandbox שלך." }
        },
        hints: [{ en: "Think about review and audit, not about what's possible.", he: "חשוב על review ו-audit, לא על מה אפשרי." }] }
    ],
    tips: [
      { en: "Nightly drift check in CI: <code>terraform plan -detailed-exitcode -lock=false -input=false</code>; exit code 2 opens a ticket. Use <code>-lock=false</code> only for read-only plans like this.", he: "בדיקת drift לילית ב-CI: <code>terraform plan -detailed-exitcode -lock=false -input=false</code>; קוד יציאה 2 פותח טיקט. השתמש ב-<code>-lock=false</code> רק ב-plans לקריאה בלבד כמו זה." },
      { en: "<code>terraform plan -refresh-only</code> to see drift without proposed changes; <code>terraform apply -refresh-only</code> only when you <i>accept</i> the drift into state.", he: "<code>terraform plan -refresh-only</code> כדי לראות drift בלי הצעות לשינוי; <code>terraform apply -refresh-only</code> רק כשאתה <i>מקבל</i> את ה-drift לתוך ה-state." },
      { en: "Get IDs for import fast: <code>az resource list -g RG --query \"[].id\" -o tsv</code>.", he: "השג IDs ל-import מהר: <code>az resource list -g RG --query \"[].id\" -o tsv</code>." },
      { en: "<code>terraform plan -generate-config-out=generated.tf</code> writes the draft HCL for every import block that has no resource yet. Review it, then fold it into your files.", he: "<code>terraform plan -generate-config-out=generated.tf</code> כותב טיוטת HCL לכל בלוק import שעוד אין לו resource. בדוק אותה, ואז שלב אותה בקבצים שלך." },
      { en: "<code>TF_LOG=DEBUG terraform plan 2&gt; debug.log</code> shows every API call the provider makes: the fastest way to see why a refresh is slow or which call fails.", he: "<code>TF_LOG=DEBUG terraform plan 2&gt; debug.log</code> מראה כל קריאת API שה-provider עושה: הדרך המהירה ביותר לראות למה refresh איטי או איזו קריאה נכשלת." }
    ],
    debrief: {
      en: "Drift is the gap between code, state and reality. <b>plan</b> refreshes and shows it, <b>-refresh-only</b> isolates it, and the activity log tells you who and why. Each change gets a decision: codify it (the costcenter tag) or let Terraform revert it (the SSH rule). Objects that exist only in the cloud are invisible to Terraform until you <b>import</b> them; import blocks plus <code>-generate-config-out</code> make that a reviewed change instead of a laptop operation. A nightly <code>-detailed-exitcode</code> plan turns all of this into an alert instead of a Monday surprise.",
      he: "drift הוא הפער בין הקוד, ה-state והמציאות. <b>plan</b> עושה refresh ומראה אותו, <b>-refresh-only</b> מבודד אותו, וה-activity log אומר לך מי ולמה. כל שינוי מקבל החלטה: לכתוב אותו בקוד (ה-tag של costcenter) או לתת ל-Terraform להחזיר אותו (כלל ה-SSH). אובייקטים שקיימים רק בענן בלתי נראים ל-Terraform עד שעושים להם <b>import</b>; בלוקים של import יחד עם <code>-generate-config-out</code> הופכים את זה לשינוי שעובר review במקום פעולה מהמחשב. plan לילי עם <code>-detailed-exitcode</code> הופך את כל זה להתראה במקום הפתעה ביום שני."
    },
    followups: [
      { level: 2, q: { en: "What is drift, and how does Terraform detect it?", he: "מה זה drift, ואיך Terraform מזהה אותו?" }, a: { en: "Drift is any difference between the real infrastructure and what Terraform last recorded or what the code declares. During plan Terraform refreshes: it reads each resource in state through the provider and compares with state (reported as changes outside Terraform) and then with the config (the planned actions). It cannot see resources that aren't in state at all.", he: "drift הוא כל הבדל בין התשתית האמיתית לבין מה ש-Terraform רשם לאחרונה או מה שהקוד מגדיר. במהלך plan, Terraform עושה refresh: הוא קורא כל resource שב-state דרך ה-provider ומשווה ל-state (מדווח כשינויים מחוץ ל-Terraform) ואחר כך לקונפיגורציה (הפעולות המתוכננות). הוא לא יכול לראות resources שבכלל לא ב-state." } },
      { level: 3, q: { en: "When would you use lifecycle ignore_changes, and what's the danger?", he: "מתי היית משתמש ב-lifecycle ignore_changes, ומה הסכנה?" }, a: { en: "When something outside Terraform legitimately owns an attribute: an autoscaler changes a node count, a platform adds its own tags, Azure moves a database zone after failover. ignore_changes stops the fight. The danger is that it also hides real problems and silently stops your code from managing that field; use it per attribute with a comment explaining who owns it, never ignore_changes = all on important resources.", he: "כשמשהו מחוץ ל-Terraform הוא הבעלים הלגיטימי של מאפיין: autoscaler משנה מספר nodes, פלטפורמה מוסיפה tags משלה, Azure מזיז zone של מסד נתונים אחרי failover. ignore_changes מפסיק את המלחמה. הסכנה היא שהוא גם מסתיר בעיות אמיתיות ומפסיק בשקט לנהל את השדה מהקוד; השתמש בו לכל מאפיין בנפרד עם הערה שמסבירה מי הבעלים, ואף פעם לא ignore_changes = all על resources חשובים." } },
      { level: 3, q: { en: "How would you bring 200 hand-made resources under Terraform?", he: "איך היית מכניס 200 resources שנוצרו ביד לניהול של Terraform?" }, a: { en: "Inventory them (az resource list / Resource Graph), group them into sensible root modules, generate import blocks with a script from the IDs, run plan -generate-config-out to draft the HCL, refactor the drafts (references, variables, modules), and iterate until plan shows only imports and no changes. Ship it in reviewed batches, and freeze portal changes (Azure Policy, RBAC) during the migration.", he: "לעשות להם מלאי (az resource list / Resource Graph), לקבץ אותם ל-root modules הגיוניים, לייצר בלוקים של import עם סקריפט מתוך ה-IDs, להריץ plan -generate-config-out כדי לקבל טיוטת HCL, לעשות refactor לטיוטות (הפניות, משתנים, modules), ולחזור על זה עד שה-plan מראה רק imports ושום שינוי. לשחרר את זה בקבוצות שעוברות review, ולהקפיא שינויים ב-portal (Azure Policy, RBAC) בזמן המעבר." } },
      { level: 4, q: { en: "How do you stop drift from happening in the first place, without blocking on-call in an emergency?", he: "איך מונעים מ-drift לקרות מלכתחילה, בלי לחסום את ה-on-call במצב חירום?" }, a: { en: "Make the portal read-only for humans in prod (RBAC: readers by default, writes only through the pipeline identity), enforce guardrails with Azure Policy, and provide a break-glass role with just-in-time elevation (PIM) that alerts and expires. Then detect what still happens: a scheduled detailed-exitcode plan and activity-log alerts. After any break-glass, the follow-up task is to codify or revert, tracked like any incident action.", he: "להפוך את ה-portal לקריאה בלבד לבני אדם ב-prod (RBAC: readers כברירת מחדל, כתיבה רק דרך הזהות של ה-pipeline), לאכוף מגבלות עם Azure Policy, ולתת תפקיד break-glass עם הרשאה זמנית (PIM) שמתריע ופג תוקף. אחר כך לזהות את מה שעדיין קורה: plan מתוזמן עם detailed-exitcode והתראות על ה-activity log. אחרי כל break-glass, משימת ההמשך היא לכתוב בקוד או להחזיר, ועוקבים אחריה כמו אחרי כל action item של תקלה." } }
    ],
    solution: [
      "terraform init", "terraform plan", "az monitor activity-log list -g rg-payments-prod -o table", "terraform plan -refresh-only", { answer: "decide" },
      { edit: D3 + "/main.tf", replace: [["    env  = \"prod\"\n    team = \"payments\"\n  }", "    env        = \"prod\"\n    team       = \"payments\"\n    costcenter = \"cc-7731\"\n  }"]] },
      "terraform plan -out=tfplan", "terraform apply tfplan", "az network nsg rule list -g rg-payments-prod --nsg-name nsg-payments-api -o table",
      "az storage account list -g rg-payments-prod -o table", "az storage account show -n stpaymentsexports -g rg-payments-prod --query id -o tsv",
      (Q) => ({ write: D3 + "/imports.tf", content: `import {\n  to = azurerm_storage_account.exports\n  id = "${I.labEngine.tf.rgId("rg-payments-prod")}/providers/Microsoft.Storage/storageAccounts/stpaymentsexports"\n}\n` }),
      "terraform plan", "terraform plan -generate-config-out=generated.tf", "cat generated.tf",
      "terraform plan -out=tfplan", "terraform apply tfplan", "terraform plan -detailed-exitcode", { answer: "cli" }
    ]
  });

  // ======================================================================
  // 4. Senior: state surgery without downtime (moved, state mv, modules)
  // ======================================================================
  const D4 = "/home/dev/infra/checkout";
  I.labs.push({
    id: "tf-state-surgery", topic: "terraform", level: 3, icon: "🩺", minutes: 35,
    title: { en: "Terraform state surgery: rename and move into a module, zero downtime", he: "ניתוח state ב-Terraform: שינוי שם והעברה ל-module, בלי downtime" },
    brief: {
      en: "The checkout team's storage account holds every receipt ever issued. It's called <code>azurerm_storage_account.sa</code> in code, and the platform team has published a reusable <code>modules/storage</code> that every service should use. The refactor looks harmless: rename the resource, then call the module. But Terraform knows objects by <b>address</b>, and a new address looks like a new object: the naive plan deletes the account and creates an empty one. You'll do it the safe way, with <code>moved {}</code> blocks and <code>terraform state mv</code>, and you won't apply anything until the plan says <b>0 to destroy</b>.",
      he: "ה-storage account של צוות ה-checkout מחזיק כל קבלה שאי פעם הונפקה. בקוד הוא נקרא <code>azurerm_storage_account.sa</code>, וצוות הפלטפורמה פרסם <code>modules/storage</code> שכל שירות צריך להשתמש בו. ה-refactor נראה תמים: לשנות את שם ה-resource, ואז לקרוא ל-module. אבל Terraform מכיר אובייקטים לפי <b>כתובת</b>, וכתובת חדשה נראית כמו אובייקט חדש: ה-plan הנאיבי מוחק את ה-account ויוצר אחד ריק. אתה תעשה את זה בדרך הבטוחה, עם בלוקים של <code>moved {}</code> ועם <code>terraform state mv</code>, ולא תעשה apply לשום דבר עד שה-plan יגיד <b>0 to destroy</b>."
    },
    lessons: LESSONS.concat(["staff-terraform-at-scale"]),
    commands: ["terraform plan [-out=tfplan]", "terraform apply tfplan", "terraform state list | show ADDR | pull", "terraform state pull > backup.tfstate", "terraform state mv [-dry-run] SRC DST", "terraform init", "terraform validate", "terraform output", "nano main.tf | moved.tf | outputs.tf", "cat modules/storage/*.tf"],
    view: [],
    setup(W, E) {
      E.tf.setup(W, { dir: D4, files: {
        "versions.tf": VERSIONS,
        "main.tf": `resource "azurerm_resource_group" "rg" {
  name     = "rg-checkout-prod"
  location = "westeurope"
}

resource "azurerm_storage_account" "sa" {
  name                     = "stcheckoutprod01"
  resource_group_name      = azurerm_resource_group.rg.name
  location                 = azurerm_resource_group.rg.location
  account_tier             = "Standard"
  account_replication_type = "ZRS"
}

resource "azurerm_storage_container" "receipts" {
  name               = "receipts"
  storage_account_id = azurerm_storage_account.sa.id
}
`,
        "outputs.tf": `output "receipts_endpoint" {
  value = azurerm_storage_account.sa.primary_blob_endpoint
}
`,
        "modules/storage/main.tf": `# Platform team: standard storage account with private containers.
resource "azurerm_storage_account" "this" {
  name                     = var.name
  resource_group_name      = var.resource_group_name
  location                 = var.location
  account_tier             = "Standard"
  account_replication_type = var.replication
}

resource "azurerm_storage_container" "this" {
  for_each           = toset(var.containers)
  name               = each.key
  storage_account_id = azurerm_storage_account.this.id
}
`,
        "modules/storage/variables.tf": `variable "name" {
  type = string
}

variable "resource_group_name" {
  type = string
}

variable "location" {
  type = string
}

variable "replication" {
  type    = string
  default = "ZRS"
}

variable "containers" {
  type    = list(string)
  default = []
}
`,
        "modules/storage/outputs.tf": `output "id" {
  value = azurerm_storage_account.this.id
}

output "blob_endpoint" {
  value = azurerm_storage_account.this.primary_blob_endpoint
}
`
      } });
      E.tf.run(W, "terraform init"); E.tf.run(W, "terraform apply -auto-approve");
      W.tfOrig = { sa: E.tf.cloudFind(W, "azurerm_storage_account", "stcheckoutprod01").created };
      E.tf.clearLog(W);
    },
    tasks: [
      { id: "baseline", t: { en: "Before any surgery, check the patient: run a plan and confirm the code and the cloud agree.", he: "לפני כל ניתוח, בדוק את המטופל: הרץ plan וודא שהקוד והענן מסכימים." },
        why: { en: "No changes. Never start a refactor on top of pending changes or drift: you wouldn't be able to tell which lines in the next plan come from your refactor and which were already there.", he: "No changes. אף פעם לא מתחילים refactor מעל שינויים ממתינים או drift: לא תוכל לדעת אילו שורות ב-plan הבא באות מה-refactor שלך ואילו כבר היו שם." },
        hints: [{ en: "<code>terraform plan</code>", he: "<code>terraform plan</code>" }],
        check: (Q) => any(Q, x => x.cmd === "plan" && x.ok && x.noChanges) },
      { id: "backup", t: { en: "Take a backup of the state before you touch it.", he: "גבה את ה-state לפני שאתה נוגע בו." },
        why: { en: "<code>terraform state pull</code> prints the current state wherever it lives (local file or remote backend). Redirected to a file it's your undo button. Remote backends with versioning give you this too, but a local copy right before surgery costs nothing.", he: "<code>terraform state pull</code> מדפיס את ה-state הנוכחי איפה שהוא גר (קובץ מקומי או remote backend). כשמפנים אותו לקובץ, זה כפתור ה-undo שלך. remote backends עם versioning נותנים את זה גם, אבל עותק מקומי רגע לפני הניתוח לא עולה כלום." },
        hints: [{ en: "<code>terraform state pull</code> prints JSON; redirect it.", he: "<code>terraform state pull</code> מדפיס JSON; תפנה אותו לקובץ." }, { en: "<code>terraform state pull &gt; backup.tfstate</code>", he: "<code>terraform state pull &gt; backup.tfstate</code>" }],
        check: (Q) => /"serial"/.test(Q.file(D4 + "/backup.tfstate") || "") },
      { id: "rename", t: { en: "The naming review wants <code>assets</code>, not <code>sa</code>. Rename the resource in <code>main.tf</code> (and fix the two references to it), then plan. Read what Terraform wants to do. <b>Don't apply.</b>", he: "ה-review של השמות רוצה <code>assets</code> ולא <code>sa</code>. שנה את שם ה-resource ב-<code>main.tf</code> (ותקן את שתי ההפניות אליו), ואז plan. קרא מה Terraform רוצה לעשות. <b>אל תעשה apply.</b>" },
        why: { en: "Destroy <code>azurerm_storage_account.sa</code>, create <code>azurerm_storage_account.assets</code>, and replace the container. Terraform has no idea you meant the same account: in state, <code>sa</code> has an object and <code>assets</code> has none. Applying this deletes every receipt. A rename in code is a delete plus a create, unless you tell Terraform otherwise.", he: "למחוק את <code>azurerm_storage_account.sa</code>, ליצור את <code>azurerm_storage_account.assets</code>, ולהחליף את ה-container. ל-Terraform אין מושג שהתכוונת לאותו account: ב-state, ל-<code>sa</code> יש אובייקט ול-<code>assets</code> אין. apply של זה מוחק כל קבלה. שינוי שם בקוד הוא מחיקה ועוד יצירה, אלא אם אומרים ל-Terraform אחרת." },
        hints: [{ en: "Rename in three places: the block label in <code>main.tf</code>, the container's <code>storage_account_id</code>, and <code>outputs.tf</code>.", he: "שנה בשלושה מקומות: התווית של הבלוק ב-<code>main.tf</code>, ה-<code>storage_account_id</code> של ה-container, ו-<code>outputs.tf</code>." }, { en: "<code>sed -i 's/azurerm_storage_account\\.sa\\b/azurerm_storage_account.assets/' outputs.tf</code> helps; then <code>terraform plan</code> and look for <code>will be destroyed</code>.", he: "<code>sed -i 's/azurerm_storage_account\\.sa\\b/azurerm_storage_account.assets/' outputs.tf</code> עוזר; ואז <code>terraform plan</code> וחפש <code>will be destroyed</code>." }],
        check: (Q) => !!Q.tf.res(D4, "azurerm_storage_account.assets") && any(Q, x => x.cmd === "plan" && x.ok && (x.changes || []).some(c => c.addr === "azurerm_storage_account.sa" && c.action === "delete")) },
      { id: "moved", t: { en: "Tell Terraform it's the same object: add a <code>moved</code> block (in <code>moved.tf</code>) from the old address to the new one, and plan again.", he: "תגיד ל-Terraform שזה אותו אובייקט: הוסף בלוק <code>moved</code> (ב-<code>moved.tf</code>) מהכתובת הישנה לחדשה, והרץ plan שוב." },
        why: { en: "<i># azurerm_storage_account.sa has moved to azurerm_storage_account.assets</i> and <b>0 to destroy</b>. The container stopped being replaced too, because its <code>storage_account_id</code> is known again. A moved block is a refactor note in code: reviewed in the PR, applied in every environment that runs this code.", he: "<i># azurerm_storage_account.sa has moved to azurerm_storage_account.assets</i> ו-<b>0 to destroy</b>. גם ה-container הפסיק להיות מוחלף, כי ה-<code>storage_account_id</code> שלו שוב ידוע. בלוק moved הוא הערת refactor בקוד: עובר review ב-PR, ומתבצע בכל סביבה שמריצה את הקוד הזה." },
        hints: [{ en: "<pre>moved {\n  from = azurerm_storage_account.sa\n  to   = azurerm_storage_account.assets\n}</pre>", he: "<pre>moved {\n  from = azurerm_storage_account.sa\n  to   = azurerm_storage_account.assets\n}</pre>" }, { en: "<code>nano moved.tf</code>, paste it, Save, then <code>terraform plan</code>.", he: "<code>nano moved.tf</code>, הדבק, Save, ואז <code>terraform plan</code>." }],
        check: (Q) => any(Q, x => x.cmd === "plan" && x.ok && x.moves > 0 && x.destroy === 0 && x.add === 0) },
      { id: "apply1", t: { en: "Apply the rename through a saved plan, then confirm the state knows the new address.", he: "עשה apply לשינוי השם דרך plan שמור, ואז וודא שה-state מכיר את הכתובת החדשה." },
        why: { en: "Apply touched nothing in Azure: it only rewrote the address in state. The account is the same object it was this morning (same id, same data).", he: "ה-apply לא נגע בשום דבר ב-Azure: הוא רק כתב מחדש את הכתובת ב-state. ה-account הוא אותו אובייקט שהיה הבוקר (אותו id, אותו מידע)." },
        hints: [{ en: "<code>terraform plan -out=tfplan</code>, <code>terraform apply tfplan</code>, then <code>terraform state list</code>", he: "<code>terraform plan -out=tfplan</code>, <code>terraform apply tfplan</code>, ואז <code>terraform state list</code>" }],
        check: (Q) => { const s = Q.tf.state(D4); const c = Q.tf.cloudFind("azurerm_storage_account", "stcheckoutprod01"); return !!(s["azurerm_storage_account.assets"] && !s["azurerm_storage_account.sa"] && c && Q.W.tfOrig && c.created === Q.W.tfOrig.sa); } },
      { id: "module", t: { en: "Now adopt the platform module. Read <code>modules/storage/*.tf</code>, then in <code>main.tf</code> replace the account and the container with <code>module \"storage\"</code> (source <code>./modules/storage</code>, the same name, group and location, and <code>containers = [\"receipts\"]</code>).", he: "עכשיו אמץ את ה-module של הפלטפורמה. קרא את <code>modules/storage/*.tf</code>, ואז ב-<code>main.tf</code> החלף את ה-account ואת ה-container ב-<code>module \"storage\"</code> (source <code>./modules/storage</code>, אותו שם, אותה קבוצה ואותו מיקום, ו-<code>containers = [\"receipts\"]</code>)." },
        why: { en: "Inside the module the account is <code>azurerm_storage_account.this</code> and containers are a <code>for_each</code> keyed by name. From the root, their full addresses become <code>module.storage.azurerm_storage_account.this</code> and <code>module.storage.azurerm_storage_container.this[\"receipts\"]</code>. New addresses again, so again a destroy waiting to happen.", he: "בתוך ה-module ה-account הוא <code>azurerm_storage_account.this</code> וה-containers הם <code>for_each</code> לפי שם. מה-root, הכתובות המלאות שלהם הופכות ל-<code>module.storage.azurerm_storage_account.this</code> ול-<code>module.storage.azurerm_storage_container.this[\"receipts\"]</code>. שוב כתובות חדשות, ולכן שוב מחיקה שמחכה לקרות." },
        hints: [{ en: "Keep the resource group. Delete both resource blocks and add the module call.", he: "השאר את ה-resource group. מחק את שני בלוקי ה-resource והוסף את הקריאה ל-module." }, { en: "<pre>module \"storage\" {\n  source              = \"./modules/storage\"\n  name                = \"stcheckoutprod01\"\n  resource_group_name = azurerm_resource_group.rg.name\n  location            = azurerm_resource_group.rg.location\n  containers          = [\"receipts\"]\n}</pre>", he: "<pre>module \"storage\" {\n  source              = \"./modules/storage\"\n  name                = \"stcheckoutprod01\"\n  resource_group_name = azurerm_resource_group.rg.name\n  location            = azurerm_resource_group.rg.location\n  containers          = [\"receipts\"]\n}</pre>" }],
        check: (Q) => { const t = Q.tf.tree(D4); return !!(t.root && t.root.modules.storage && t.root.modules.storage.source === "./modules/storage" && !t.root.resources.some(r => r.type !== "azurerm_resource_group")); } },
      { id: "init", t: { en: "Plan. When Terraform complains about the module, fix that the right way.", he: "הרץ plan. כש-Terraform מתלונן על ה-module, תקן את זה בדרך הנכונה." },
        why: { en: "\"Module not installed\": every new module call, even a local one, needs <code>terraform init</code> (or <code>terraform get</code>) so Terraform records where it comes from in <code>.terraform/modules</code>. CI runs init on every job for the same reason.", he: "\"Module not installed\": כל קריאה חדשה ל-module, גם מקומי, צריכה <code>terraform init</code> (או <code>terraform get</code>) כדי ש-Terraform ירשום מאיפה הוא מגיע ב-<code>.terraform/modules</code>. ה-CI מריץ init בכל job מאותה סיבה." },
        hints: [{ en: "<code>terraform plan</code>, then <code>terraform init</code>.", he: "<code>terraform plan</code>, ואז <code>terraform init</code>." }],
        check: (Q) => { const r = Q.tf.rec(D4); return !!(r && r.inited && r.modules && r.modules["module.storage"]); } },
      { id: "output", t: { en: "Plan again: an output now points at a resource that no longer exists. Point it at the module's output instead, and validate.", he: "הרץ plan שוב: output מצביע עכשיו על resource שכבר לא קיים. כוון אותו ל-output של ה-module במקום, והרץ validate." },
        why: { en: "Modules are black boxes: from the root you can't reach <code>module.storage.azurerm_storage_account.this</code> directly, only what the module chooses to export. <code>module.storage.blob_endpoint</code> is that public API.", he: "modules הם קופסאות שחורות: מה-root אי אפשר להגיע ישר ל-<code>module.storage.azurerm_storage_account.this</code>, רק למה שה-module בוחר לייצא. <code>module.storage.blob_endpoint</code> הוא ה-API הציבורי הזה." },
        hints: [{ en: "<code>nano outputs.tf</code>: <code>value = module.storage.blob_endpoint</code>", he: "<code>nano outputs.tf</code>: <code>value = module.storage.blob_endpoint</code>" }, { en: "Then <code>terraform validate</code>.", he: "ואז <code>terraform validate</code>." }],
        check: (Q) => /module\.storage\.blob_endpoint/.test(Q.file(D4 + "/outputs.tf") || "") && Q.tf.valid(D4) },
      { id: "statemv", t: { en: "Move the storage account in state by hand with <code>terraform state mv</code>: from its current address to <code>module.storage.azurerm_storage_account.this</code>. Try <code>-dry-run</code> first.", he: "העבר את ה-storage account ב-state ביד עם <code>terraform state mv</code>: מהכתובת הנוכחית שלו ל-<code>module.storage.azurerm_storage_account.this</code>. נסה קודם <code>-dry-run</code>." },
        why: { en: "<code>state mv</code> rewrites state immediately: no plan, no review, and only in this one state. If dev and staging have the same code, each needs the same command run by hand. That's the trade-off you'll weigh in a minute.", he: "<code>state mv</code> כותב את ה-state מחדש מיד: בלי plan, בלי review, ורק ב-state הזה. אם ל-dev ול-staging יש אותו קוד, כל אחד צריך את אותה פקודה שמורצת ביד. זה ה-trade-off שתשקול עוד רגע." },
        hints: [{ en: "<code>terraform state mv -dry-run azurerm_storage_account.assets module.storage.azurerm_storage_account.this</code>", he: "<code>terraform state mv -dry-run azurerm_storage_account.assets module.storage.azurerm_storage_account.this</code>" }, { en: "Then the same without <code>-dry-run</code>.", he: "ואז אותו דבר בלי <code>-dry-run</code>." }],
        check: (Q) => !!Q.tf.state(D4)["module.storage.azurerm_storage_account.this"] && any(Q, x => x.cmd === "state mv") },
      { id: "moved2", t: { en: "Do the container the declarative way: replace the old moved block's content (or add a new one) so <code>azurerm_storage_container.receipts</code> moves to <code>module.storage.azurerm_storage_container.this[\"receipts\"]</code>. Plan until it says <b>0 to add, 0 to change, 0 to destroy</b>.", he: "תעשה את ה-container בדרך הדקלרטיבית: החלף את התוכן של בלוק ה-moved הישן (או הוסף חדש) כך ש-<code>azurerm_storage_container.receipts</code> יעבור ל-<code>module.storage.azurerm_storage_container.this[\"receipts\"]</code>. הרץ plan עד שהוא אומר <b>0 to add, 0 to change, 0 to destroy</b>." },
        why: { en: "A moved block can target a module and a <code>for_each</code> key. The plan now shows only a move: this is the plan you wanted before touching prod. If you still see a destroy, read the address in the plan character by character; the key in brackets is part of it.", he: "בלוק moved יכול לכוון ל-module ול-key של <code>for_each</code>. ה-plan מראה עכשיו רק העברה: זה ה-plan שרצית לפני שנוגעים ב-prod. אם אתה עדיין רואה destroy, קרא את הכתובת ב-plan תו אחרי תו; ה-key בסוגריים הוא חלק ממנה." },
        hints: [{ en: "<pre>moved {\n  from = azurerm_storage_container.receipts\n  to   = module.storage.azurerm_storage_container.this[\"receipts\"]\n}</pre>", he: "<pre>moved {\n  from = azurerm_storage_container.receipts\n  to   = module.storage.azurerm_storage_container.this[\"receipts\"]\n}</pre>" }, { en: "Then <code>terraform plan</code>.", he: "ואז <code>terraform plan</code>." }],
        check: (Q) => any(Q, x => x.cmd === "plan" && x.ok && x.destroy === 0 && x.add === 0 && x.change === 0 && x.moves > 0 && (x.changes || []).length === 0) && !!Q.tf.state(D4)["module.storage.azurerm_storage_account.this"] },
      { id: "apply2", t: { en: "Apply through a saved plan and check the final state: three addresses, and the same Azure objects as this morning.", he: "עשה apply דרך plan שמור ובדוק את ה-state הסופי: שלוש כתובות, ואותם אובייקטים ב-Azure כמו הבוקר." },
        why: { en: "Zero downtime, zero data moved: every change happened in Terraform's bookkeeping. The receipts never noticed.", he: "אפס downtime, אפס מידע שזז: כל שינוי קרה ברישום של Terraform. הקבלות לא שמו לב בכלל." },
        hints: [{ en: "<code>terraform plan -out=tfplan</code>, <code>terraform apply tfplan</code>, <code>terraform state list</code>", he: "<code>terraform plan -out=tfplan</code>, <code>terraform apply tfplan</code>, <code>terraform state list</code>" }],
        check: (Q) => { const s = Q.tf.state(D4); const c = Q.tf.cloudFind("azurerm_storage_account", "stcheckoutprod01"); return !!(s["module.storage.azurerm_storage_account.this"] && s['module.storage.azurerm_storage_container.this["receipts"]'] && !s["azurerm_storage_container.receipts"] && c && c.created === Q.W.tfOrig.sa) && any(Q, x => x.cmd === "apply" && x.ok && x.fromPlan && x.moves > 0); } },
      { id: "which", t: { en: "Decide: <code>moved {}</code> or <code>terraform state mv</code>?", he: "החלט: <code>moved {}</code> או <code>terraform state mv</code>?" },
        ask: {
          q: { en: "The same checkout code is deployed to dev, staging and prod (three states). Which tool fits this refactor best?", he: "אותו קוד של checkout פרוס ב-dev, staging ו-prod (שלושה states). איזה כלי מתאים הכי טוב ל-refactor הזה?" },
          options: [
            { en: "terraform state mv, run by an engineer in each of the three states, before merging", he: "terraform state mv, שמהנדס מריץ בכל אחד משלושת ה-states, לפני ה-merge" },
            { en: "moved blocks: they ship with the code, show up in each environment's plan, get reviewed in the PR, and every state is updated by its normal apply", he: "בלוקים של moved: הם יוצאים עם הקוד, מופיעים ב-plan של כל סביבה, עוברים review ב-PR, וכל state מתעדכן ב-apply הרגיל שלו" },
            { en: "Edit the JSON in each terraform.tfstate and rename the addresses", he: "לערוך את ה-JSON בכל terraform.tfstate ולשנות את הכתובות" }
          ],
          answer: 1,
          why: [{ en: "Three manual operations, unreviewed, timed against a merge: if one is forgotten, that environment's next apply destroys the account.", he: "שלוש פעולות ידניות, בלי review, מתוזמנות מול merge: אם אחת נשכחת, ה-apply הבא של אותה סביבה מוחק את ה-account." }, null, { en: "Never edit state by hand: one typo and Terraform loses track of a production object, with no plan to warn you.", he: "אף פעם לא עורכים state ביד: שגיאת הקלדה אחת ו-Terraform מאבד מעקב אחרי אובייקט של production, בלי plan שיזהיר אותך." }],
          explain: { en: "Right. <code>moved</code> is the default for refactors. Keep <code>state mv</code> for cases moved can't express (moving between two different states or root modules) and for emergencies.", he: "נכון. <code>moved</code> הוא ברירת המחדל ל-refactors. שמור את <code>state mv</code> למקרים ש-moved לא יכול לבטא (העברה בין שני states או root modules שונים) ולמצבי חירום." }
        },
        hints: [{ en: "Count how many states have to change, and who reviews each change.", he: "ספור כמה states צריכים להשתנות, ומי עושה review לכל שינוי." }] },
      { id: "cleanup", t: { en: "Decide: when can you delete the <code>moved</code> blocks?", he: "החלט: מתי אפשר למחוק את בלוקי ה-<code>moved</code>?" },
        ask: {
          q: { en: "Your moved blocks are merged and applied in prod. When is it safe to remove them?", he: "בלוקי ה-moved שלך מוזגו ועברו apply ב-prod. מתי בטוח להסיר אותם?" },
          options: [
            { en: "Right after the first successful apply anywhere", he: "מיד אחרי ה-apply המוצלח הראשון, בכל מקום" },
            { en: "Once every state that uses this code has applied them; for a shared module used by other teams, keep them for a long time (until the next major version)", he: "כשכל state שמשתמש בקוד הזה כבר עשה להם apply; ל-module משותף שצוותים אחרים משתמשים בו, השאר אותם הרבה זמן (עד הגרסה הראשית הבאה)" },
            { en: "Never: Terraform needs them forever or the resources are destroyed", he: "אף פעם: Terraform צריך אותם לנצח, אחרת ה-resources נמחקים" }
          ],
          answer: 1,
          why: [{ en: "Other environments (or other teams' states) may not have applied yet. Remove the block and their next plan is a destroy and create again.", he: "סביבות אחרות (או states של צוותים אחרים) אולי עוד לא עשו apply. תסיר את הבלוק, וה-plan הבא שלהם הוא שוב מחיקה ויצירה." }, null, { en: "Once a state records the new address, the block is a no-op for that state. It's only needed by states that haven't moved yet.", he: "ברגע ש-state רושם את הכתובת החדשה, הבלוק לא עושה בו כלום. הוא נחוץ רק ל-states שעוד לא עברו." }],
          explain: { en: "Right. Moved blocks are cheap to keep. Module authors leave them in for consumers who upgrade late, and document them in the changelog.", he: "נכון. בלוקי moved זולים לשמור. מי שכותב modules משאיר אותם בשביל צרכנים שמשדרגים מאוחר, ומתעד אותם ב-changelog." }
        },
        hints: [{ en: "Who else runs this code against their own state?", he: "מי עוד מריץ את הקוד הזה מול ה-state שלו?" }] }
    ],
    tips: [
      { en: "Before any state surgery: <code>terraform state pull &gt; backup-$(date +%F-%H%M).tfstate</code>. If it goes wrong, <code>terraform state push backup-....tfstate</code> restores it (carefully, with the lock held).", he: "לפני כל ניתוח state: <code>terraform state pull &gt; backup-$(date +%F-%H%M).tfstate</code>. אם משהו משתבש, <code>terraform state push backup-....tfstate</code> משחזר אותו (בזהירות, כשהנעילה אצלך)." },
      { en: "<code>terraform state mv -dry-run SRC DST</code> shows what would move without touching anything.", he: "<code>terraform state mv -dry-run SRC DST</code> מראה מה יזוז בלי לגעת בכלום." },
      { en: "Quote addresses with keys: <code>terraform state show 'module.storage.azurerm_storage_container.this[\"receipts\"]'</code>. Without single quotes the shell eats the brackets and quotes.", he: "שים מירכאות סביב כתובות עם keys: <code>terraform state show 'module.storage.azurerm_storage_container.this[\"receipts\"]'</code>. בלי מירכאות בודדות ה-shell אוכל את הסוגריים והמירכאות." },
      { en: "Refactor rule: a PR that renames or moves resources must show <b>0 to destroy</b> in its plan. Make CI fail when it doesn't.", he: "כלל ל-refactor: PR שמשנה שמות או מזיז resources חייב להראות <b>0 to destroy</b> ב-plan שלו. גרום ל-CI להיכשל כשזה לא כך." },
      { en: "Removing something from Terraform without deleting it? Since 1.7 use a <code>removed {}</code> block with <code>lifecycle { destroy = false }</code> instead of <code>terraform state rm</code>.", he: "מוציא משהו מ-Terraform בלי למחוק אותו? מאז 1.7 השתמש בבלוק <code>removed {}</code> עם <code>lifecycle { destroy = false }</code> במקום <code>terraform state rm</code>." }
    ],
    debrief: {
      en: "Terraform tracks objects by <b>address</b>, so renaming a resource or moving it into a module looks like delete plus create. You saw the dangerous plan, then fixed it two ways: <code>moved {}</code> blocks (declarative, reviewed, applied in every environment) and <code>terraform state mv</code> (immediate, one state, no review). The rule that made it safe: a backup first, and no apply until the plan said 0 to destroy. The account and its receipts never changed; only Terraform's bookkeeping did.",
      he: "Terraform עוקב אחרי אובייקטים לפי <b>כתובת</b>, ולכן שינוי שם של resource או העברה שלו ל-module נראים כמו מחיקה ועוד יצירה. ראית את ה-plan המסוכן, ואז תיקנת אותו בשתי דרכים: בלוקים של <code>moved {}</code> (דקלרטיבי, עובר review, מתבצע בכל סביבה) ו-<code>terraform state mv</code> (מיידי, state אחד, בלי review). הכלל שהפך את זה לבטוח: קודם גיבוי, ושום apply עד שה-plan אמר 0 to destroy. ה-account והקבלות שלו לא השתנו; רק הרישום של Terraform השתנה."
    },
    followups: [
      { level: 2, q: { en: "Why does renaming a resource in Terraform code plan a destroy?", he: "למה שינוי שם של resource בקוד של Terraform מתכנן מחיקה?" }, a: { en: "State maps addresses (type.name[key], with module path) to real object IDs. After a rename the old address is in state but not in config (so: destroy) and the new address is in config but not in state (so: create). Terraform can't guess intent; a moved block or state mv tells it the two addresses are the same object.", he: "ה-state ממפה כתובות (type.name[key], עם נתיב ה-module) ל-IDs של אובייקטים אמיתיים. אחרי שינוי שם, הכתובת הישנה נמצאת ב-state אבל לא בקונפיגורציה (ולכן: מחיקה), והכתובת החדשה נמצאת בקונפיגורציה אבל לא ב-state (ולכן: יצירה). Terraform לא יכול לנחש כוונה; בלוק moved או state mv אומרים לו ששתי הכתובות הן אותו אובייקט." } },
      { level: 3, q: { en: "You changed a resource from count to for_each. What happens and how do you fix it?", he: "שינית resource מ-count ל-for_each. מה קורה ואיך מתקנים?" }, a: { en: "Addresses change from x[0], x[1] to x[\"a\"], x[\"b\"], so the plan destroys every instance and creates new ones. Add one moved block per instance (from = x[0], to = x[\"a\"]) or run state mv for each; then plan must show only moves. That's also why for_each is preferred: removing an item from a count list shifts every later index and recreates them.", he: "הכתובות משתנות מ-x[0], x[1] ל-x[\"a\"], x[\"b\"], ולכן ה-plan מוחק כל מופע ויוצר חדשים. מוסיפים בלוק moved אחד לכל מופע (from = x[0], to = x[\"a\"]) או מריצים state mv לכל אחד; ואז ה-plan חייב להראות רק העברות. זו גם הסיבה ש-for_each עדיף: הסרת פריט מרשימת count מזיזה כל אינדקס שאחריו ויוצרת אותם מחדש." } },
      { level: 4, q: { en: "How would you split a 3,000-resource monolithic state into smaller states with zero downtime?", he: "איך היית מפצל state מונוליטי של 3,000 resources ל-states קטנים יותר בלי downtime?" }, a: { en: "Design the target layout (per service or layer), freeze applies on the monolith, back up its state, then for each slice: create the new root, move the code, and either use terraform state mv -state-out between local copies or, more safely, import blocks in the new root plus removed blocks (destroy = false) in the old one, so both sides are reviewed plans. Verify each new root plans clean and the old one shows only removals from state, apply both, and unfreeze. Do it in small batches with a rehearsal on a copy of the state.", he: "לתכנן את המבנה הסופי (לפי שירות או שכבה), להקפיא apply-ים על המונוליט, לגבות את ה-state שלו, ואז לכל פרוסה: ליצור את ה-root החדש, להעביר את הקוד, ולהשתמש ב-terraform state mv -state-out בין עותקים מקומיים או, בטוח יותר, בבלוקים של import ב-root החדש ובבלוקים של removed (destroy = false) בישן, כך ששני הצדדים הם plans שעוברים review. לוודא שכל root חדש עושה plan נקי ושהישן מראה רק הסרות מה-state, לעשות apply לשניהם, ולהסיר את ההקפאה. בקבוצות קטנות, עם חזרה גנרלית על עותק של ה-state." } }
    ],
    solution: [
      "terraform plan", "terraform state pull > backup.tfstate",
      { edit: D4 + "/main.tf", replace: [["resource \"azurerm_storage_account\" \"sa\" {", "resource \"azurerm_storage_account\" \"assets\" {"], ["storage_account_id = azurerm_storage_account.sa.id", "storage_account_id = azurerm_storage_account.assets.id"]] },
      "sed -i 's/azurerm_storage_account\\.sa\\b/azurerm_storage_account.assets/' outputs.tf",
      "terraform plan",
      { write: D4 + "/moved.tf", content: "moved {\n  from = azurerm_storage_account.sa\n  to   = azurerm_storage_account.assets\n}\n" },
      "terraform plan", "terraform plan -out=tfplan", "terraform apply tfplan", "terraform state list",
      "cat modules/storage/main.tf",
      { write: D4 + "/main.tf", content: "resource \"azurerm_resource_group\" \"rg\" {\n  name     = \"rg-checkout-prod\"\n  location = \"westeurope\"\n}\n\nmodule \"storage\" {\n  source              = \"./modules/storage\"\n  name                = \"stcheckoutprod01\"\n  resource_group_name = azurerm_resource_group.rg.name\n  location            = azurerm_resource_group.rg.location\n  containers          = [\"receipts\"]\n}\n" },
      "terraform plan", "terraform init", "terraform plan",
      { write: D4 + "/outputs.tf", content: "output \"receipts_endpoint\" {\n  value = module.storage.blob_endpoint\n}\n" },
      "terraform validate",
      "terraform state mv -dry-run azurerm_storage_account.assets module.storage.azurerm_storage_account.this",
      "terraform state mv azurerm_storage_account.assets module.storage.azurerm_storage_account.this",
      { write: D4 + "/moved.tf", content: "moved {\n  from = azurerm_storage_container.receipts\n  to   = module.storage.azurerm_storage_container.this[\"receipts\"]\n}\n" },
      "terraform plan", "terraform plan -out=tfplan", "terraform apply tfplan", "terraform state list",
      { answer: "which" }, { answer: "cleanup" }
    ]
  });

  // ======================================================================
  // 5. Staff/Principal: the plan wants to destroy the prod database
  // ======================================================================
  const D5 = "/home/dev/infra/orders-db";
  const DB_MAIN = (name, extraTags, lifecycle) => `locals {
  app = "orders"
  env = "prod"
}

resource "azurerm_resource_group" "rg" {
  name     = "rg-\${local.app}-\${local.env}"
  location = "westeurope"
}

resource "azurerm_postgresql_flexible_server" "db" {
  name                   = ${name}
  resource_group_name    = azurerm_resource_group.rg.name
  location               = azurerm_resource_group.rg.location
  version                = "16"
  sku_name               = "GP_Standard_D4ds_v5"
  storage_mb             = 131072
  administrator_login    = "pgadmin"
  administrator_password = var.db_password
  zone                   = "1"
  backup_retention_days  = 14

  high_availability {
    mode                      = "ZoneRedundant"
    standby_availability_zone = "2"
  }
${lifecycle || ""}
  tags = {
    app = local.app
    env = local.env
${extraTags || ""}  }
}
`;
  const LOCK_ID = "6f1c2a4e-93b7-4d0e-a1f5-2c8e9b7d4a31";
  I.labs.push({
    id: "tf-prod-db-replace", topic: "terraform", level: 4, icon: "🧨", minutes: 40,
    title: { en: "\"The plan wants to destroy the prod database\"", he: "\"ה-plan רוצה למחוק את מסד הנתונים של prod\"" },
    brief: {
      en: "The backend team opened a PR: \"naming convention v2\", a one-line change to how the orders Postgres server is named, plus a new tag. CI's last apply on this state <b>crashed</b> at 06:12 and the pipeline is red. Last week Azure also failed the database over to its standby zone. You pulled the branch. Before anyone clicks merge, you'll get through a <b>stale state lock</b>, read a plan that would <b>replace</b> the production database, put a guardrail on it, ship the harmless part of the PR, and stop Terraform from \"fixing\" Azure's failover. Remote state lives in an Azure storage container.",
      he: "צוות ה-backend פתח PR: \"naming convention v2\", שינוי של שורה אחת בשם של שרת ה-Postgres של orders, ועוד tag חדש. ה-apply האחרון של ה-CI על ה-state הזה <b>קרס</b> ב-06:12 וה-pipeline אדום. בשבוע שעבר Azure גם עשה failover למסד הנתונים ל-zone של ה-standby. עשית pull ל-branch. לפני שמישהו לוחץ merge, תעבור <b>נעילת state תקועה</b>, תקרא plan שהיה <b>מחליף</b> את מסד הנתונים של production, תשים עליו מעקה בטיחות, תשחרר את החלק הלא מזיק של ה-PR, ותמנע מ-Terraform \"לתקן\" את ה-failover של Azure. ה-state המרוחק גר ב-container של Azure storage."
    },
    lessons: LESSONS.concat(["staff-terraform-at-scale"]),
    commands: ["terraform init", "terraform plan [-out=tfplan] [-lock=false]", "terraform force-unlock [-force] LOCK_ID", "terraform apply tfplan", "terraform show tfplan | -json tfplan", "terraform state list | show ADDR | pull", "az postgres flexible-server show -n NAME -g RG --query highAvailability", "nano main.tf", "git diff (read the PR in main.tf)"],
    view: [],
    setup(W, E) {
      E.tf.setup(W, { dir: D5, files: { "versions.tf": versionsRemote("orders/prod.tfstate"), "variables.tf": `variable "db_password" {\n  type      = string\n  sensitive = true\n}\n`, "main.tf": DB_MAIN("\"psql-${local.app}-${local.env}\""), "terraform.tfvars": "" }, env: { TF_VAR_db_password: "from-ci-secret-store" } });
      E.tf.run(W, "terraform init"); E.tf.run(W, "terraform apply -auto-approve");
      const db = E.tf.cloudFind(W, "azurerm_postgresql_flexible_server", "psql-orders-prod");
      W.tfOrig = { db: db.created };
      db.attrs.zone = "2"; db.attrs.high_availability = [{ mode: "ZoneRedundant", standby_availability_zone: "1" }];
      E.write(W, D5 + "/main.tf", DB_MAIN("\"${local.env}-${local.app}-psql\" # naming convention v2", "    naming = \"v2\"\n"));
      E.write(W, D5 + "/terraform.tfvars", "# db_password comes from TF_VAR_db_password (CI secret store)\n");
      E.tf.lock(W, D5, { id: LOCK_ID, who: "runner@ci-runner-7", created: "2026-12-18 06:12:44.918311 +0000 UTC" });
      E.tf.uninit(W, D5); E.tf.clearLog(W);
    },
    tasks: [
      { id: "init", t: { en: "Initialize the folder. Notice where the state lives.", he: "אתחל את התיקייה. שים לב איפה ה-state גר." },
        why: { en: "\"Successfully configured the backend \\\"azurerm\\\"\": the state is a blob (<code>tfstate/orders/prod.tfstate</code>) in a storage account, shared with CI. Azure blob <b>leases</b> are the lock: only one writer at a time.", he: "\"Successfully configured the backend \\\"azurerm\\\"\": ה-state הוא blob (<code>tfstate/orders/prod.tfstate</code>) ב-storage account, משותף עם ה-CI. ה-<b>leases</b> של Azure blob הם הנעילה: רק כותב אחד בכל רגע." },
        hints: [{ en: "<code>terraform init</code>", he: "<code>terraform init</code>" }],
        check: (Q) => { const r = Q.tf.rec(D5); return !!(r && r.inited && r.backend && r.backend.type === "azurerm"); } },
      { id: "lock", t: { en: "Run a plan. Read the error and the lock info carefully: who holds it, since when, doing what?", he: "הרץ plan. קרא בעיון את השגיאה ואת פרטי הנעילה: מי מחזיק אותה, ממתי, ומה הוא עושה?" },
        why: { en: "A lock from <code>runner@ci-runner-7</code>, operation <b>Apply</b>, created hours ago. A crashed job never released it. The lock did its job: it stops you from writing state while someone else might be.", he: "נעילה של <code>runner@ci-runner-7</code>, פעולה <b>Apply</b>, שנוצרה לפני שעות. job שקרס אף פעם לא שחרר אותה. הנעילה עשתה את העבודה שלה: היא מונעת ממך לכתוב state כשמישהו אחר אולי כותב." },
        hints: [{ en: "<code>terraform plan</code>", he: "<code>terraform plan</code>" }],
        check: (Q) => any(Q, x => x.lockErr) },
      { id: "safe", t: { en: "Decide: what do you check before removing someone else's lock?", he: "החלט: מה אתה בודק לפני שאתה מסיר נעילה של מישהו אחר?" },
        ask: {
          q: { en: "The state is locked by a CI apply that started at 06:12. What do you do?", he: "ה-state נעול על ידי apply של CI שהתחיל ב-06:12. מה אתה עושה?" },
          options: [
            { en: "terraform force-unlock right away: locks from CI are always stale", he: "terraform force-unlock מיד: נעילות מה-CI תמיד תקועות" },
            { en: "Confirm the run is dead: the pipeline shows the job failed, no runner is still executing it, and nobody on the team is applying. Then force-unlock with that exact ID and tell the team", he: "לוודא שהריצה מתה: ה-pipeline מראה שה-job נכשל, אף runner לא מריץ אותו עדיין, ואף אחד בצוות לא עושה apply. ואז force-unlock עם ה-ID המדויק הזה ולעדכן את הצוות" },
            { en: "Use -lock=false on all commands from now on, so locks stop getting in the way", he: "לכבות את הנעילה (lock=false) בכל הפקודות מעכשיו, כדי שנעילות יפסיקו להפריע" }
          ],
          answer: 1,
          why: [{ en: "A slow apply (a database create takes 6+ minutes) also holds the lock. Breaking a live lock means two writers, and the later write wins: state loses resources that exist.", he: "גם apply איטי (יצירת מסד נתונים לוקחת 6 דקות ויותר) מחזיק את הנעילה. לשבור נעילה חיה זה שני כותבים, והכתיבה המאוחרת מנצחת: ה-state מאבד resources שקיימים." }, null, { en: "That removes the protection for everyone forever. Disabling locks is for read-only plans at most.", he: "זה מוריד את ההגנה לכולם לתמיד. ביטול נעילות מתאים לכל היותר ל-plans לקריאה בלבד." }],
          explain: { en: "Right. Prove it's dead, unlock by ID, and announce it. Then find why the job crashed: a lock that keeps going stale is a pipeline bug (timeouts, killed runners).", he: "נכון. מוכיחים שהיא מתה, משחררים לפי ID, ומודיעים. אחר כך מבררים למה ה-job קרס: נעילה שנתקעת שוב ושוב היא באג ב-pipeline (timeouts, runners שנהרגים)." }
        },
        hints: [{ en: "What if the apply is still running, just slowly?", he: "מה אם ה-apply עדיין רץ, פשוט לאט?" }] },
      { id: "unlock", t: { en: "The pipeline confirms the job died at 06:13. Remove the lock using its ID.", he: "ה-pipeline מאשר שה-job מת ב-06:13. הסר את הנעילה עם ה-ID שלה." },
        why: { en: "The command needs the exact lock ID, so you can't unlock a different, newer lock by accident. It asks for <code>yes</code>; <code>-force</code> skips the question. In this terminal, pipe the answer or use <code>-force</code>.", he: "הפקודה צריכה את ה-ID המדויק של הנעילה, כדי שלא תשחרר בטעות נעילה אחרת וחדשה יותר. היא מבקשת <code>yes</code>; <code>-force</code> מדלג על השאלה. בטרמינל הזה, העבר את התשובה ב-pipe או השתמש ב-<code>-force</code>." },
        hints: [{ en: "<code>terraform force-unlock LOCK_ID</code>, with the ID from the error.", he: "<code>terraform force-unlock LOCK_ID</code>, עם ה-ID מהשגיאה." }, { en: "<code>terraform force-unlock -force " + LOCK_ID + "</code>", he: "<code>terraform force-unlock -force " + LOCK_ID + "</code>" }],
        check: (Q) => !Q.tf.locked(D5) && any(Q, x => x.cmd === "force-unlock" && x.ok) },
      { id: "read", t: { en: "Now run a plain plan (no <code>-out</code>) and read every line of it. What would applying this PR do to the database?", he: "עכשיו הרץ plan רגיל (בלי <code>-out</code>) וקרא כל שורה שלו. מה apply של ה-PR הזה היה עושה למסד הנתונים?" },
        why: { en: "<code>-/+</code> and <i>must be replaced</i>: <code>name</code> has <code># forces replacement</code>. Azure can't rename a Postgres server, so the provider destroys the old one and creates a new, <b>empty</b> one. The PR description said \"rename\". The plan says \"delete production data\". Always believe the plan.", he: "<code>-/+</code> ו-<i>must be replaced</i>: ל-<code>name</code> יש <code># forces replacement</code>. Azure לא יכול לשנות שם של שרת Postgres, אז ה-provider מוחק את הישן ויוצר חדש <b>ריק</b>. בתיאור של ה-PR כתוב \"rename\". ב-plan כתוב \"מחק את המידע של production\". תמיד תאמין ל-plan." },
        hints: [{ en: "<code>terraform plan</code>, then look for <code>-/+</code> and <code># forces replacement</code>.", he: "<code>terraform plan</code>, ואז חפש <code>-/+</code> ו-<code># forces replacement</code>." }],
        check: (Q) => any(Q, x => x.cmd === "plan" && x.ok && (x.changes || []).some(c => c.addr === "azurerm_postgresql_flexible_server.db" && c.action === "replace")) },
      { id: "meaning", t: { en: "Decide: what exactly does <code>-/+</code> mean for this server?", he: "החלט: מה בדיוק <code>-/+</code> אומר לשרת הזה?" },
        ask: {
          q: { en: "The plan shows -/+ on azurerm_postgresql_flexible_server.db with name # forces replacement. If CI applied it, what happens?", he: "ה-plan מראה -/+ על azurerm_postgresql_flexible_server.db עם name # forces replacement. אם ה-CI היה עושה לזה apply, מה קורה?" },
          options: [
            { en: "Azure renames the server in place; connections drop for a few seconds", he: "Azure משנה את שם השרת במקום; החיבורים נופלים לכמה שניות" },
            { en: "Terraform deletes the server (and its data), then creates a new empty server with the new name; the app's connection string points at a host that no longer exists", he: "Terraform מוחק את השרת (ואת המידע שלו), ואז יוצר שרת ריק חדש עם השם החדש; ה-connection string של האפליקציה מצביע על host שכבר לא קיים" },
            { en: "Terraform creates the new server first, copies the data, then deletes the old one", he: "Terraform יוצר קודם את השרת החדש, מעתיק את המידע, ואז מוחק את הישן" }
          ],
          answer: 1,
          why: [{ en: "No in-place rename exists for this resource; that's what <i># forces replacement</i> tells you.", he: "אין שינוי שם במקום ל-resource הזה; זה בדיוק מה ש-<i># forces replacement</i> אומר לך." }, null, { en: "Terraform never copies data. Even <code>create_before_destroy</code> (<code>+/-</code>) only changes the order; the new server is still empty, and here the names would even collide.", he: "Terraform אף פעם לא מעתיק מידע. גם <code>create_before_destroy</code> (<code>+/-</code>) רק משנה את הסדר; השרת החדש עדיין ריק, וכאן השמות אפילו היו מתנגשים." }],
          explain: { en: "Right. <code>-/+</code> = destroy, then create. For stateful resources that's data loss, with backups as your only way back (and point-in-time restore on a deleted server is a support ticket, not a button).", he: "נכון. <code>-/+</code> = מחיקה, ואז יצירה. ל-resources עם מידע זה אובדן מידע, וה-backups הם הדרך היחידה חזרה (ושחזור point-in-time לשרת שנמחק הוא קריאה ל-support, לא כפתור)." }
        },
        hints: [{ en: "Read the symbol legend at the top of the plan.", he: "קרא את המקרא של הסימנים בראש ה-plan." }] },
      { id: "guard", t: { en: "Put a guardrail on the database: add a <code>lifecycle</code> block with <code>prevent_destroy = true</code> to the server. Plan again.", he: "שים מעקה בטיחות על מסד הנתונים: הוסף לשרת בלוק <code>lifecycle</code> עם <code>prevent_destroy = true</code>. הרץ plan שוב." },
        why: { en: "\"Instance cannot be destroyed\": the plan itself now fails, so no pipeline and no tired human can apply it. It doesn't stop deletion from the portal and it disappears if someone deletes the block, but it turns the most expensive mistake in this repo into a red build.", he: "\"Instance cannot be destroyed\": עכשיו ה-plan עצמו נכשל, כך שאף pipeline ואף בן אדם עייף לא יכולים לעשות לו apply. זה לא מונע מחיקה מה-portal וזה נעלם אם מישהו מוחק את הבלוק, אבל זה הופך את הטעות הכי יקרה ב-repo הזה ל-build אדום." },
        hints: [{ en: "<code>nano main.tf</code>, inside <code>resource \"azurerm_postgresql_flexible_server\" \"db\"</code>.", he: "<code>nano main.tf</code>, בתוך <code>resource \"azurerm_postgresql_flexible_server\" \"db\"</code>." }, { en: "<pre>  lifecycle {\n    prevent_destroy = true\n  }</pre>Then <code>terraform plan</code>.", he: "<pre>  lifecycle {\n    prevent_destroy = true\n  }</pre>ואז <code>terraform plan</code>." }],
        check: (Q) => { const r = Q.tf.res(D5, "azurerm_postgresql_flexible_server.db"); return !!(r && r.lifecycle.prevent_destroy) && any(Q, x => x.cmd === "plan" && (x.errors || []).includes("Instance cannot be destroyed")); } },
      { id: "fix", t: { en: "Now fix the PR safely: keep the database's real name (the naming convention can live in a tag), keep the guardrail, and plan until there is <b>nothing to replace or destroy</b>.", he: "עכשיו תקן את ה-PR בבטחה: שמור את השם האמיתי של מסד הנתונים (ה-naming convention יכול לגור ב-tag), השאר את המעקה, והרץ plan עד שאין <b>שום דבר להחליף או למחוק</b>." },
        why: { en: "Names of stateful cloud resources are forever: changing one means a migration project (new server, data copy, cutover), never a one-line PR. The convention still wins, for new resources and through the <code>naming = \"v2\"</code> tag. Notice what's left in the plan: a zone change you didn't ask for.", he: "שמות של resources עם מידע בענן הם לתמיד: לשנות אחד זה פרויקט migration (שרת חדש, העתקת מידע, cutover), אף פעם לא PR של שורה אחת. ה-convention עדיין מנצח, ל-resources חדשים ודרך ה-tag <code>naming = \"v2\"</code>. שים לב מה נשאר ב-plan: שינוי zone שלא ביקשת." },
        hints: [{ en: "Set the name back to <code>\"psql-${local.app}-${local.env}\"</code>.", he: "החזר את השם ל-<code>\"psql-${local.app}-${local.env}\"</code>." }, { en: "Then <code>terraform plan</code>: no <code>-/+</code>, no <code>Error</code>.", he: "ואז <code>terraform plan</code>: בלי <code>-/+</code>, בלי <code>Error</code>." }],
        check: (Q) => { const r = Q.tf.res(D5, "azurerm_postgresql_flexible_server.db"); const l = Q.tf.last("plan"); return !!(r && r.lifecycle.prevent_destroy && l && l.ok && l.replace === 0 && l.destroy === 0); } },
      { id: "zone", t: { en: "Decide: the plan wants <code>zone = \"2\" -&gt; \"1\"</code> and to swap the standby zone. Nobody changed that in code. What is it?", he: "החלט: ה-plan רוצה <code>zone = \"2\" -&gt; \"1\"</code> ולהחליף את ה-zone של ה-standby. אף אחד לא שינה את זה בקוד. מה זה?" },
        ask: {
          q: { en: "Check az postgres flexible-server show ... --query highAvailability. Why does Terraform want to move the zone back, and should it?", he: "בדוק az postgres flexible-server show ... --query highAvailability. למה Terraform רוצה להחזיר את ה-zone, והאם הוא צריך?" },
          options: [
            { en: "Someone moved the server by hand; let Terraform move it back", he: "מישהו הזיז את השרת ביד; תן ל-Terraform להחזיר אותו" },
            { en: "Azure failed over to the standby, so the primary now runs in zone 2. Applying would force a failback (another failover, a short outage) to match the code. Azure owns this field: ignore it", he: "Azure עשה failover ל-standby, אז ה-primary רץ עכשיו ב-zone 2. apply היה מכריח failback (עוד failover, השבתה קצרה) כדי להתאים לקוד. Azure הוא הבעלים של השדה הזה: התעלם ממנו" },
            { en: "It's a provider bug; pin an older azurerm version", he: "זה באג ב-provider; נעל גרסה ישנה יותר של azurerm" }
          ],
          answer: 1,
          why: [{ en: "The activity was Azure's own HA failover. Moving it back is a planned outage for nothing.", he: "הפעולה הייתה ה-failover של ה-HA של Azure עצמו. להחזיר אותו זו השבתה מתוכננת בשביל כלום." }, null, { en: "The provider reports reality correctly; the zone really changed. The docs for this resource recommend <code>ignore_changes</code> for exactly this.", he: "ה-provider מדווח על המציאות נכון; ה-zone באמת השתנה. התיעוד של ה-resource הזה ממליץ על <code>ignore_changes</code> בדיוק בשביל זה." }],
          explain: { en: "Right. When the platform legitimately changes a field (failover, autoscaling, platform-managed tags), tell Terraform to stop fighting it with <code>lifecycle { ignore_changes = [...] }</code>.", he: "נכון. כשהפלטפורמה משנה שדה באופן לגיטימי (failover, autoscaling, tags שהפלטפורמה מנהלת), תגיד ל-Terraform להפסיק להילחם בזה עם <code>lifecycle { ignore_changes = [...] }</code>." }
        },
        hints: [{ en: "<code>az postgres flexible-server show -n psql-orders-prod -g rg-orders-prod --query highAvailability</code>", he: "<code>az postgres flexible-server show -n psql-orders-prod -g rg-orders-prod --query highAvailability</code>" }] },
      { id: "ignore", t: { en: "Add <code>ignore_changes</code> for <code>zone</code> and <code>high_availability[0].standby_availability_zone</code> to the same <code>lifecycle</code> block. Plan: only the tag should remain.", he: "הוסף <code>ignore_changes</code> ל-<code>zone</code> ול-<code>high_availability[0].standby_availability_zone</code> באותו בלוק <code>lifecycle</code>. הרץ plan: רק ה-tag אמור להישאר." },
        why: { en: "One <code>~</code> update: <code>+ \"naming\" = \"v2\"</code>. Each ignored attribute is a decision that someone else owns that field; leave a comment in the code saying who and why, or the next engineer will delete it.", he: "עדכון <code>~</code> אחד: <code>+ \"naming\" = \"v2\"</code>. כל מאפיין שמתעלמים ממנו הוא החלטה שמישהו אחר הוא הבעלים של השדה; השאר הערה בקוד שאומרת מי ולמה, אחרת המהנדס הבא ימחק את זה." },
        hints: [{ en: "<pre>  lifecycle {\n    prevent_destroy = true\n    ignore_changes  = [zone, high_availability[0].standby_availability_zone]\n  }</pre>", he: "<pre>  lifecycle {\n    prevent_destroy = true\n    ignore_changes  = [zone, high_availability[0].standby_availability_zone]\n  }</pre>" }, { en: "Then <code>terraform plan</code>.", he: "ואז <code>terraform plan</code>." }],
        check: (Q) => { const r = Q.tf.res(D5, "azurerm_postgresql_flexible_server.db"); const l = Q.tf.last("plan"); if (!r || !r.lifecycle.prevent_destroy || !r.lifecycle.ignore.some(s => s[0] === "zone") || !r.lifecycle.ignore.some(s => s[0] === "high_availability") || !l || !l.ok) return false; const c = (l.changes || []).find(x => x.addr === "azurerm_postgresql_flexible_server.db"); return !!c && c.action === "update" && c.changed.join() === "tags"; } },
      { id: "ship", t: { en: "Ship it the reviewed way: save the plan, read it with <code>terraform show</code>, apply the file.", he: "שחרר את זה בדרך שעוברת review: שמור את ה-plan, קרא אותו עם <code>terraform show</code>, ועשה apply לקובץ." },
        why: { en: "Same server, same id, data untouched, still running in zone 2, and it has the new tag. The PR delivered what it was really for, without the hidden delete.", he: "אותו שרת, אותו id, המידע לא נגעו בו, עדיין רץ ב-zone 2, ויש לו את ה-tag החדש. ה-PR נתן את מה שהוא באמת נועד לתת, בלי המחיקה הנסתרת." },
        hints: [{ en: "<code>terraform plan -out=tfplan &amp;&amp; terraform show tfplan</code>", he: "<code>terraform plan -out=tfplan &amp;&amp; terraform show tfplan</code>" }, { en: "<code>terraform apply tfplan</code>", he: "<code>terraform apply tfplan</code>" }],
        check: (Q) => { const d = Q.tf.cloudFind("azurerm_postgresql_flexible_server", "psql-orders-prod"); return !!(d && Q.W.tfOrig && d.created === Q.W.tfOrig.db && d.attrs.tags.naming === "v2" && d.attrs.zone === "2") && any(Q, x => x.cmd === "apply" && x.ok && x.fromPlan); } },
      { id: "ci", t: { en: "Decide: how do you make sure this can't reach prod again, even without you reading the plan?", he: "החלט: איך אתה מוודא שזה לא יוכל להגיע שוב ל-prod, גם בלי שאתה קורא את ה-plan?" },
        ask: {
          q: { en: "Which guardrail set is the most effective for the whole org?", he: "איזה סט מעקות בטיחות הכי אפקטיבי לכל הארגון?" },
          options: [
            { en: "Require two human approvals on every infrastructure PR", he: "לדרוש שני אישורים אנושיים על כל PR של תשתית" },
            { en: "In CI, scan terraform show -json tfplan and fail (or require a named approver) when any action includes \"delete\" on stateful types; prevent_destroy on databases and storage; an Azure resource lock (CanNotDelete) on prod data; tested backups", he: "ב-CI, לסרוק את terraform show -json tfplan ולהיכשל (או לדרוש מאשר מוגדר) כשפעולה כלשהי כוללת \"delete\" על types עם מידע; prevent_destroy על מסדי נתונים ו-storage; Azure resource lock מסוג CanNotDelete על המידע של prod; backups שנבדקו" },
            { en: "Always apply with -target so only the intended resource changes", he: "תמיד לעשות apply עם הדגל target כדי שרק ה-resource המיועד ישתנה" }
          ],
          answer: 1,
          why: [{ en: "Humans approved this exact PR title (\"rename\") all the time. Reviewers skim; a machine check on the plan never gets tired.", he: "בני אדם אישרו PR עם הכותרת הזאת בדיוק (\"rename\") כל הזמן. reviewers מרפרפים; בדיקה של מכונה על ה-plan אף פעם לא מתעייפת." }, null, { en: "<code>-target</code> is for emergencies and it can still replace the targeted resource. It also leaves the rest of the config unapplied and drifting.", he: "<code>-target</code> נועד למצבי חירום, והוא עדיין יכול להחליף את ה-resource שמכוונים אליו. הוא גם משאיר את שאר הקונפיגורציה בלי apply וב-drift." }],
          explain: { en: "Right. Defense in depth: the plan check catches it in CI, <code>prevent_destroy</code> fails the plan, the Azure lock stops even a portal delete, and backups are the last line. One control will fail some day; four rarely fail together.", he: "נכון. הגנה בשכבות: בדיקת ה-plan תופסת את זה ב-CI, <code>prevent_destroy</code> מכשיל את ה-plan, ה-lock של Azure עוצר אפילו מחיקה מה-portal, וה-backups הם הקו האחרון. בקרה אחת תיכשל מתישהו; ארבע כמעט אף פעם לא נכשלות יחד." }
        },
        hints: [{ en: "Look for the answer that doesn't depend on a human reading carefully.", he: "חפש את התשובה שלא תלויה בבן אדם שקורא בעיון." }] }
    ],
    tips: [
      { en: "Find deletes in a plan with a machine: <code>terraform show -json tfplan | jq -r '.resource_changes[] | select(.change.actions | index(\"delete\")) | .address'</code>. Empty output = safe to auto-apply.", he: "מצא מחיקות ב-plan עם מכונה: <code>terraform show -json tfplan | jq -r '.resource_changes[] | select(.change.actions | index(\"delete\")) | .address'</code>. פלט ריק = בטוח ל-apply אוטומטי." },
      { en: "<code>terraform plan -out=tfplan | grep -E 'forces replacement|must be replaced|will be destroyed'</code>: the three phrases to search for in every big plan.", he: "<code>terraform plan -out=tfplan | grep -E 'forces replacement|must be replaced|will be destroyed'</code>: שלושת הביטויים שמחפשים בכל plan גדול." },
      { en: "<code>-target</code> is for emergencies only (a broken dependency, a bootstrap). It skips the rest of your config and Terraform warns you every time for a reason.", he: "<code>-target</code> רק למצבי חירום (תלות שבורה, bootstrap). הוא מדלג על שאר הקונפיגורציה, ו-Terraform מזהיר אותך כל פעם מסיבה טובה." },
      { en: "Stuck lock? Read <code>Who</code> and <code>Created</code>, prove the run is dead, then <code>terraform force-unlock LOCK_ID</code>. Never <code>-lock=false</code> on an apply.", he: "נעילה תקועה? קרא את <code>Who</code> ואת <code>Created</code>, הוכח שהריצה מתה, ואז <code>terraform force-unlock LOCK_ID</code>. אף פעם לא <code>-lock=false</code> על apply." },
      { en: "Need a real replacement on purpose? <code>terraform plan -replace=ADDRESS -out=tfplan</code> (the modern <code>taint</code>), reviewed like any plan.", he: "צריך החלפה אמיתית בכוונה? <code>terraform plan -replace=ADDRESS -out=tfplan</code> (ה-<code>taint</code> המודרני), שעובר review כמו כל plan." },
      { en: "<code>TF_LOG=DEBUG TF_LOG_PATH=tf.log terraform plan</code> writes the provider's API calls to a file when you need to know what Azure actually returned.", he: "<code>TF_LOG=DEBUG TF_LOG_PATH=tf.log terraform plan</code> כותב לקובץ את קריאות ה-API של ה-provider, כשאתה צריך לדעת מה Azure באמת החזיר." }
    ],
    debrief: {
      en: "A one-line \"rename\" was really \"delete the production database\". You got there safely: a stale lock removed only after proving its run was dead; a plan read line by line, where <code># forces replacement</code> on <code>name</code> told the truth; <code>prevent_destroy</code> turning that mistake into a failed plan; the name kept and the convention moved to a tag; and <code>ignore_changes</code> for the fields Azure owns after a failover. The org-level lesson: guardrails in layers (plan scanning in CI, prevent_destroy, cloud resource locks, tested backups), because one of them will eventually be skipped.",
      he: "\"rename\" של שורה אחת היה בעצם \"מחק את מסד הנתונים של production\". הגעת לשם בבטחה: נעילה תקועה הוסרה רק אחרי שהוכחת שהריצה שלה מתה; plan שנקרא שורה אחרי שורה, שבו <code># forces replacement</code> על <code>name</code> אמר את האמת; <code>prevent_destroy</code> שהפך את הטעות ל-plan שנכשל; השם נשמר וה-convention עבר ל-tag; ו-<code>ignore_changes</code> לשדות ש-Azure הוא הבעלים שלהם אחרי failover. הלקח ברמת הארגון: מעקות בטיחות בשכבות (סריקת plans ב-CI, prevent_destroy, resource locks בענן, backups שנבדקו), כי אחד מהם ידולג מתישהו."
    },
    followups: [
      { level: 2, q: { en: "What's the difference between -/+ and +/- in a plan?", he: "מה ההבדל בין -/+ ל-+/- ב-plan?" }, a: { en: "Both are replacements. -/+ destroys the old object first and then creates the new one (the default). +/- creates the replacement first and destroys the old one after, which you get with lifecycle create_before_destroy; it reduces downtime for things like certificates or node pools but needs names that can coexist.", he: "שניהם החלפות. -/+ מוחק קודם את האובייקט הישן ואז יוצר את החדש (ברירת המחדל). +/- יוצר קודם את המחליף ומוחק את הישן אחר כך, וזה מה שמקבלים עם lifecycle create_before_destroy; זה מקטין downtime לדברים כמו certificates או node pools, אבל דורש שמות שיכולים להתקיים יחד." } },
      { level: 3, q: { en: "What does prevent_destroy protect against, and what doesn't it?", he: "ממה prevent_destroy מגן, וממה לא?" }, a: { en: "It makes any plan that would destroy or replace the resource fail, including terraform destroy. It doesn't protect against deletion outside Terraform (portal, CLI), against someone removing the block or the whole resource from code (then Terraform simply forgets the lifecycle), or against changes that lose data without a replace. Pair it with cloud-side locks and backups.", he: "הוא גורם לכל plan שהיה מוחק או מחליף את ה-resource להיכשל, כולל terraform destroy. הוא לא מגן ממחיקה מחוץ ל-Terraform (portal, CLI), ממישהו שמוחק את הבלוק או את כל ה-resource מהקוד (ואז Terraform פשוט שוכח את ה-lifecycle), או משינויים שמאבדים מידע בלי החלפה. תשלב אותו עם locks בצד הענן ועם backups." } },
      { level: 3, q: { en: "How does state locking work with the azurerm backend, and what happens if you break a live lock?", he: "איך עובדת נעילת state עם ה-backend של azurerm, ומה קורה אם שוברים נעילה חיה?" }, a: { en: "Terraform takes a lease on the state blob before any write operation and stores lock info (ID, who, operation, time) in the blob metadata; others get \"state blob is already locked\". force-unlock breaks the lease. If the original run is alive, two processes then write state; whichever writes last wins, so resources one of them created can vanish from state (orphans) or be duplicated on the next apply.", he: "Terraform לוקח lease על ה-blob של ה-state לפני כל פעולת כתיבה, ושומר פרטי נעילה (ID, מי, פעולה, זמן) ב-metadata של ה-blob; אחרים מקבלים \"state blob is already locked\". force-unlock שובר את ה-lease. אם הריצה המקורית חיה, שני תהליכים כותבים אז state; מי שכותב אחרון מנצח, כך ש-resources שאחד מהם יצר יכולים להיעלם מה-state (יתומים) או להיווצר פעמיים ב-apply הבא." } },
      { level: 4, q: { en: "Design the Terraform delivery pipeline for 30 teams so a PR like this one can't delete production data.", he: "תכנן את ה-pipeline של Terraform ל-30 צוותים כך ש-PR כמו זה לא יוכל למחוק מידע של production." }, a: { en: "Plan on every PR with the plan posted as a comment; policy as code on the JSON plan (OPA/Conftest or Sentinel) that blocks deletes and replaces of stateful types unless a break-glass label and an owner approval exist; prevent_destroy and cloud resource locks on data; applies only from the pipeline identity with a saved plan, serialized per state (concurrency groups) with locking; drift detection nightly; backups with restore drills; and a shared module library where the stateful modules carry these lifecycles by default so teams don't have to remember.", he: "plan בכל PR, עם ה-plan כתגובה ב-PR; policy as code על ה-JSON של ה-plan (OPA/Conftest או Sentinel) שחוסם מחיקות והחלפות של types עם מידע אלא אם יש label של break-glass ואישור של הבעלים; prevent_destroy ו-resource locks בענן על המידע; apply רק מהזהות של ה-pipeline עם plan שמור, אחד בכל פעם לכל state (concurrency groups) עם נעילה; זיהוי drift כל לילה; backups עם תרגולי שחזור; וספריית modules משותפת שבה ה-modules עם המידע מגיעים עם ה-lifecycles האלה כברירת מחדל, כדי שצוותים לא יצטרכו לזכור." } }
    ],
    solution: [
      "terraform init", "terraform plan", { answer: "safe" },
      "terraform force-unlock -force " + LOCK_ID,
      "terraform plan", { answer: "meaning" },
      { edit: D5 + "/main.tf", replace: [["    standby_availability_zone = \"2\"\n  }\n", "    standby_availability_zone = \"2\"\n  }\n\n  lifecycle {\n    prevent_destroy = true\n  }\n"]] },
      "terraform plan",
      { edit: D5 + "/main.tf", replace: [["\"${local.env}-${local.app}-psql\" # naming convention v2", "\"psql-${local.app}-${local.env}\""]] },
      "terraform plan", "az postgres flexible-server show -n psql-orders-prod -g rg-orders-prod --query highAvailability", { answer: "zone" },
      { edit: D5 + "/main.tf", replace: [["    prevent_destroy = true\n", "    prevent_destroy = true\n    ignore_changes  = [zone, high_availability[0].standby_availability_zone]\n"]] },
      "terraform plan", "terraform plan -out=tfplan", "terraform show tfplan", "terraform apply tfplan", { answer: "ci" }
    ]
  });

  // ======================================================================
  // 6. Senior: reusable module with for_each + a CI pipeline review
  // ======================================================================
  const D6 = "/home/dev/infra/network";
  const WF = D6 + "/.github/workflows/terraform.yml";
  const wf = (Q) => { try { return I.labEngine.yaml.parse(Q.file(WF) || ""); } catch (e) { return null; } };
  const runs = (job) => ((job && job.steps) || []).map(s => [s.run, s.uses, s.with && JSON.stringify(s.with)].filter(Boolean).join(" ")).join("\n");
  I.labs.push({
    id: "tf-modules-ci", topic: "terraform", level: 3, icon: "🧱", minutes: 35,
    title: { en: "Terraform modules with for_each, and a CI pipeline you'd trust", he: "modules של Terraform עם for_each, ו-pipeline של CI שאפשר לסמוך עליו" },
    brief: {
      en: "Three backend services need the same network: a VNet plus a few subnets. Instead of three copies, you'll finish a <b>network module</b>: subnets from a map with <code>for_each</code>, outputs as the module's API, and a root that calls it. Then you'll review the team's GitHub Actions workflow for Terraform. It \"works\", and it would apply unreviewed changes from any pull request. Fix it into the standard shape: checks and a saved plan on PRs, apply of that plan only on <code>main</code>, one apply at a time.",
      he: "שלושה שירותי backend צריכים את אותה רשת: VNet ועוד כמה subnets. במקום שלושה עותקים, אתה תסיים <b>network module</b>: subnets ממפה עם <code>for_each</code>, outputs בתור ה-API של ה-module, ו-root שקורא לו. אחר כך תעשה review ל-workflow של GitHub Actions שהצוות כתב ל-Terraform. הוא \"עובד\", והוא היה עושה apply לשינויים שלא נבדקו מכל pull request. תתקן אותו לצורה הסטנדרטית: בדיקות ו-plan שמור ב-PR, apply של אותו plan רק על <code>main</code>, apply אחד בכל פעם."
    },
    lessons: LESSONS.concat(["iac-side-by-side"]),
    commands: ["nano modules/network/main.tf | outputs.tf", "nano main.tf | outputs.tf", "terraform init", "terraform fmt -check -recursive / terraform fmt -recursive", "terraform validate", "terraform plan -out=tfplan", "terraform apply tfplan", "terraform output [-json]", "echo 'cidrsubnet(\"10.20.0.0/16\", 8, 3)' | terraform console", "terraform state list", "nano .github/workflows/terraform.yml"],
    view: [],
    setup(W, E) {
      E.tf.setup(W, { dir: D6, files: {
        "versions.tf": VERSIONS,
        "main.tf": `resource "azurerm_resource_group" "rg" {
  name     = "rg-net-shared-dev"
  location = "westeurope"
}

# TODO: call ./modules/network here (name vnet-shared-dev, address space 10.20.0.0/16,
#       subnets: app = 10.20.1.0/24, db = 10.20.2.0/24)
`,
        "outputs.tf": `# TODO: output "db_subnet_id" from the module
`,
        "modules/network/variables.tf": `variable "name" {
  type = string
}

variable "resource_group_name" {
  type = string
}

variable "location" {
  type = string
}

variable "address_space" {
  type = list(string)
}

variable "subnets" {
  description = "subnet name => CIDR"
  type= map(string)
  default = {}
}
`,
        "modules/network/main.tf": `resource "azurerm_virtual_network" "this" {
  name                = var.name
  resource_group_name = var.resource_group_name
  location            = var.location
  address_space       = var.address_space
}

# TODO: one azurerm_subnet "this" per entry in var.subnets (for_each)
`,
        "modules/network/outputs.tf": `output "vnet_id" {
  value = azurerm_virtual_network.this.id
}

# TODO: output "subnet_ids": a map of subnet name => subnet id
`,
        ".github/workflows/terraform.yml": `name: terraform
on:
  pull_request:
  push:
    branches: [main]

jobs:
  plan:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: hashicorp/setup-terraform@v3
      - run: terraform init -input=false
      - run: terraform plan -input=false

  apply:
    runs-on: ubuntu-latest
    needs: plan
    steps:
      - uses: actions/checkout@v4
      - uses: hashicorp/setup-terraform@v3
      - run: terraform init -input=false
      - run: terraform apply -auto-approve -input=false
`
      } });
    },
    tasks: [
      { id: "subnets", t: { en: "In <code>modules/network/main.tf</code>, replace the TODO with <code>azurerm_subnet.this</code> using <code>for_each = var.subnets</code>: the key is the subnet name, the value its CIDR.", he: "ב-<code>modules/network/main.tf</code>, החלף את ה-TODO ב-<code>azurerm_subnet.this</code> עם <code>for_each = var.subnets</code>: ה-key הוא שם ה-subnet, ה-value הוא ה-CIDR שלו." },
        why: { en: "<code>for_each</code> makes one instance per key: <code>azurerm_subnet.this[\"app\"]</code>, <code>azurerm_subnet.this[\"db\"]</code>. <code>each.key</code> and <code>each.value</code> are the current entry. Keys are stable names, so adding or removing a subnet never touches the others.", he: "<code>for_each</code> יוצר מופע אחד לכל key: <code>azurerm_subnet.this[\"app\"]</code>, <code>azurerm_subnet.this[\"db\"]</code>. <code>each.key</code> ו-<code>each.value</code> הם הרשומה הנוכחית. ה-keys הם שמות יציבים, ולכן הוספה או הסרה של subnet אף פעם לא נוגעת באחרים." },
        hints: [{ en: "Subnets need <code>name</code>, <code>resource_group_name</code>, <code>virtual_network_name</code> and <code>address_prefixes</code> (a list).", he: "subnet צריך <code>name</code>, <code>resource_group_name</code>, <code>virtual_network_name</code> ו-<code>address_prefixes</code> (רשימה)." }, { en: "<pre>resource \"azurerm_subnet\" \"this\" {\n  for_each             = var.subnets\n  name                 = each.key\n  resource_group_name  = var.resource_group_name\n  virtual_network_name = azurerm_virtual_network.this.name\n  address_prefixes     = [each.value]\n}</pre>", he: "<pre>resource \"azurerm_subnet\" \"this\" {\n  for_each             = var.subnets\n  name                 = each.key\n  resource_group_name  = var.resource_group_name\n  virtual_network_name = azurerm_virtual_network.this.name\n  address_prefixes     = [each.value]\n}</pre>" }],
        check: (Q) => { const t = Q.tf.tree(D6 + "/modules/network"); const r = t.root && t.root.resources.find(x => x.type === "azurerm_subnet" && x.name === "this"); return !!(r && r.body.attrs.for_each && !t.diags.length); } },
      { id: "modout", t: { en: "In <code>modules/network/outputs.tf</code>, add <code>subnet_ids</code>: a map from subnet name to subnet id, built with a <code>for</code> expression.", he: "ב-<code>modules/network/outputs.tf</code>, הוסף <code>subnet_ids</code>: מפה משם subnet ל-id שלו, שנבנית עם ביטוי <code>for</code>." },
        why: { en: "Callers can only see outputs. A map keyed by name is a good API: <code>module.network.subnet_ids[\"db\"]</code> reads like what it means and doesn't break when subnets are added.", he: "מי שקורא ל-module רואה רק outputs. מפה לפי שם היא API טוב: <code>module.network.subnet_ids[\"db\"]</code> נקרא כמו מה שהוא אומר ולא נשבר כשמוסיפים subnets." },
        hints: [{ en: "<code>{ for k, s in azurerm_subnet.this : k =&gt; s.id }</code>", he: "<code>{ for k, s in azurerm_subnet.this : k =&gt; s.id }</code>" }, { en: "<pre>output \"subnet_ids\" {\n  value = { for k, s in azurerm_subnet.this : k =&gt; s.id }\n}</pre>", he: "<pre>output \"subnet_ids\" {\n  value = { for k, s in azurerm_subnet.this : k =&gt; s.id }\n}</pre>" }],
        check: (Q) => { const t = Q.tf.tree(D6 + "/modules/network"); return !!(t.root && t.root.outputs.subnet_ids && t.root.outputs.subnet_ids.e && t.root.outputs.subnet_ids.e.t === "for" && !t.diags.length); } },
      { id: "call", t: { en: "In the root <code>main.tf</code>, call the module as <code>module \"network\"</code> (see the TODO for the values). In the root <code>outputs.tf</code>, output <code>db_subnet_id</code> from the module.", he: "ב-<code>main.tf</code> של ה-root, קרא ל-module בשם <code>module \"network\"</code> (הערכים ב-TODO). ב-<code>outputs.tf</code> של ה-root, הוצא output בשם <code>db_subnet_id</code> מה-module." },
        why: { en: "The root wires inputs in and reads outputs out; it never reaches inside. The same module can now be called three times, with three maps of subnets, by three services.", he: "ה-root מחבר קלטים פנימה וקורא outputs החוצה; הוא אף פעם לא נכנס פנימה. את אותו module אפשר עכשיו לקרוא שלוש פעמים, עם שלוש מפות של subnets, משלושה שירותים." },
        hints: [{ en: "<pre>module \"network\" {\n  source              = \"./modules/network\"\n  name                = \"vnet-shared-dev\"\n  resource_group_name = azurerm_resource_group.rg.name\n  location            = azurerm_resource_group.rg.location\n  address_space       = [\"10.20.0.0/16\"]\n  subnets = {\n    app = \"10.20.1.0/24\"\n    db  = \"10.20.2.0/24\"\n  }\n}</pre>", he: "<pre>module \"network\" {\n  source              = \"./modules/network\"\n  name                = \"vnet-shared-dev\"\n  resource_group_name = azurerm_resource_group.rg.name\n  location            = azurerm_resource_group.rg.location\n  address_space       = [\"10.20.0.0/16\"]\n  subnets = {\n    app = \"10.20.1.0/24\"\n    db  = \"10.20.2.0/24\"\n  }\n}</pre>" }, { en: "<pre>output \"db_subnet_id\" {\n  value = module.network.subnet_ids[\"db\"]\n}</pre>", he: "<pre>output \"db_subnet_id\" {\n  value = module.network.subnet_ids[\"db\"]\n}</pre>" }],
        check: (Q) => { const t = Q.tf.tree(D6); return !!(t.root && !t.diags.length && t.root.modules.network && t.root.modules.network.source === "./modules/network" && t.root.outputs.db_subnet_id); } },
      { id: "apply", t: { en: "Init (the module is new), plan to a file, and apply. Then read the outputs as JSON.", he: "init (ה-module חדש), plan לקובץ, ו-apply. אחר כך קרא את ה-outputs כ-JSON." },
        why: { en: "Notice the addresses in the plan: <code>module.network.azurerm_subnet.this[\"app\"]</code>. Module path, type, name, key: that's the full address you'd use in <code>state show</code>, <code>-target</code> or a <code>moved</code> block.", he: "שים לב לכתובות ב-plan: <code>module.network.azurerm_subnet.this[\"app\"]</code>. נתיב ה-module, ה-type, השם, ה-key: זו הכתובת המלאה שתשתמש בה ב-<code>state show</code>, ב-<code>-target</code> או בבלוק <code>moved</code>." },
        hints: [{ en: "<code>terraform init</code>, <code>terraform plan -out=tfplan</code>, <code>terraform apply tfplan</code>", he: "<code>terraform init</code>, <code>terraform plan -out=tfplan</code>, <code>terraform apply tfplan</code>" }, { en: "<code>terraform output -json</code>", he: "<code>terraform output -json</code>" }],
        check: (Q) => { const s = Q.tf.stateOf(D6); return !!(s.res['module.network.azurerm_subnet.this["db"]'] && s.outputs.db_subnet_id) && Q.ran(/\boutput\b.*-json/); } },
      { id: "cidr", t: { en: "A cache subnet is coming. Before you pick its range by hand, ask Terraform: what is the 4th /24 inside <code>10.20.0.0/16</code>? Use <code>cidrsubnet()</code> in the console.", he: "מגיע subnet ל-cache. לפני שאתה בוחר לו טווח ביד, שאל את Terraform: מה ה-<code>/24</code> הרביעי בתוך <code>10.20.0.0/16</code>? השתמש ב-<code>cidrsubnet()</code> ב-console." },
        why: { en: "<code>cidrsubnet(prefix, newbits, netnum)</code>: 16 + 8 = /24, number 3 (counting from 0) = <code>10.20.3.0/24</code>. Computing ranges in code removes a whole class of overlapping-subnet incidents.", he: "<code>cidrsubnet(prefix, newbits, netnum)</code>: <code>16 + 8 = /24</code>, מספר 3 (סופרים מ-0) = <code>10.20.3.0/24</code>. חישוב טווחים בקוד מעלים סוג שלם של תקלות של subnets חופפים." },
        hints: [{ en: "<code>echo 'cidrsubnet(\"10.20.0.0/16\", 8, 3)' | terraform console</code>", he: "<code>echo 'cidrsubnet(\"10.20.0.0/16\", 8, 3)' | terraform console</code>" }],
        check: (Q) => any(Q, x => x.cmd === "console" && (x.exprs || []).some(e => /cidrsubnet\(/.test(e))) },
      { id: "add", t: { en: "Add <code>cache = \"10.20.3.0/24\"</code> to the module call's subnets. Plan: exactly 1 to add and nothing else. Apply it.", he: "הוסף <code>cache = \"10.20.3.0/24\"</code> ל-subnets בקריאה ל-module. plan: בדיוק 1 to add ושום דבר אחר. עשה apply." },
        why: { en: "With <code>for_each</code> the new key is just one new instance. With <code>count</code> and a list, inserting in the middle would shift indexes and plan to replace the subnets after it, with every NIC still attached to them.", he: "עם <code>for_each</code> ה-key החדש הוא רק מופע חדש אחד. עם <code>count</code> ורשימה, הכנסה באמצע הייתה מזיזה אינדקסים ומתכננת להחליף את ה-subnets שאחריה, כשכל ה-NICs עדיין מחוברים אליהם." },
        hints: [{ en: "Edit the <code>subnets</code> map in <code>main.tf</code>.", he: "ערוך את המפה <code>subnets</code> ב-<code>main.tf</code>." }, { en: "<code>terraform plan -out=tfplan</code>, check <b>1 to add, 0 to change, 0 to destroy</b>, then <code>terraform apply tfplan</code>.", he: "<code>terraform plan -out=tfplan</code>, בדוק <b>1 to add, 0 to change, 0 to destroy</b>, ואז <code>terraform apply tfplan</code>." }],
        check: (Q) => !!Q.tf.state(D6)['module.network.azurerm_subnet.this["cache"]'] && any(Q, x => x.cmd === "plan" && x.ok && x.add === 1 && x.destroy === 0 && x.change === 0) },
      { id: "each", t: { en: "Decide: why <code>for_each</code> with a map instead of <code>count</code> with a list?", he: "החלט: למה <code>for_each</code> עם מפה ולא <code>count</code> עם רשימה?" },
        ask: {
          q: { en: "Subnets were a list [\"app\", \"db\", \"cache\"] with count. Someone removes \"app\". What does the plan do?", he: "ה-subnets היו רשימה [\"app\", \"db\", \"cache\"] עם count. מישהו מסיר את \"app\". מה ה-plan עושה?" },
          options: [
            { en: "Destroys only the app subnet", he: "מוחק רק את ה-subnet של app" },
            { en: "Indexes shift: [0] becomes db and [1] becomes cache, so Terraform updates or replaces db and cache and destroys [2]; with for_each, only \"app\" is destroyed", he: "האינדקסים זזים: [0] הופך ל-db ו-[1] הופך ל-cache, אז Terraform מעדכן או מחליף את db ואת cache ומוחק את [2]; עם for_each, רק \"app\" נמחק" },
            { en: "Fails with an error until you remove the last element instead", he: "נכשל עם שגיאה עד שמסירים את האיבר האחרון במקום" }
          ],
          answer: 1,
          why: [{ en: "That's what you'd hope. But count addresses are positions, not names.", he: "זה מה שהיית מקווה. אבל כתובות של count הן מיקומים, לא שמות." }, null, { en: "Terraform happily plans it; that's the danger.", he: "Terraform מתכנן את זה בשמחה; זו בדיוק הסכנה." }],
          explain: { en: "Right. Use <code>count</code> for \"0 or 1\" (a feature flag) or truly identical copies; use <code>for_each</code> with stable keys for anything with an identity.", he: "נכון. השתמש ב-<code>count</code> ל\"0 או 1\" (feature flag) או לעותקים זהים באמת; השתמש ב-<code>for_each</code> עם keys יציבים לכל דבר שיש לו זהות." }
        },
        hints: [{ en: "count addresses are x[0], x[1], x[2]. What do they point at after the removal?", he: "כתובות של count הן x[0], x[1], x[2]. על מה הן מצביעות אחרי ההסרה?" }] },
      { id: "fmt", t: { en: "Before you push, run the formatting check the way CI will: recursively, without changing anything. Then fix what it finds.", he: "לפני ה-push, הרץ את בדיקת הפורמט כמו שה-CI יריץ: רקורסיבית, בלי לשנות כלום. ואז תקן את מה שהיא מוצאת." },
        why: { en: "Without <code>-recursive</code>, <code>fmt</code> only looks at the current folder and misses every module. CI runs <code>terraform fmt -check -recursive</code>; run the same locally (or in a pre-commit hook) and the pipeline never fails on whitespace.", he: "בלי <code>-recursive</code>, <code>fmt</code> מסתכל רק על התיקייה הנוכחית ומפספס כל module. ה-CI מריץ <code>terraform fmt -check -recursive</code>; תריץ את אותו דבר מקומית (או ב-pre-commit hook) וה-pipeline אף פעם לא ייכשל על רווחים." },
        hints: [{ en: "<code>terraform fmt -check -recursive</code>", he: "<code>terraform fmt -check -recursive</code>" }, { en: "<code>terraform fmt -recursive</code>", he: "<code>terraform fmt -recursive</code>" }],
        check: (Q) => any(Q, x => x.cmd === "fmt" && x.recursive && !x.check) && Object.keys(Q.W.hosts.laptop.fs).filter(p => p.startsWith(D6 + "/") && /\.tf$/.test(p)).every(p => Q.tf.fmtOk(p)) },
      { id: "ci-pr", t: { en: "Now the pipeline. Open <code>.github/workflows/terraform.yml</code>. Make the <code>plan</code> job a real PR gate: add <code>terraform fmt -check -recursive</code> and <code>terraform validate</code> steps, make the plan write <code>-out=tfplan</code>, and upload it with <code>actions/upload-artifact@v4</code>.", he: "עכשיו ה-pipeline. פתח את <code>.github/workflows/terraform.yml</code>. הפוך את ה-job של <code>plan</code> ל-gate אמיתי ל-PR: הוסף שלבים של <code>terraform fmt -check -recursive</code> ו-<code>terraform validate</code>, גרום ל-plan לכתוב <code>-out=tfplan</code>, והעלה אותו עם <code>actions/upload-artifact@v4</code>." },
        why: { en: "Cheap checks first, then a saved plan the reviewer can read (many teams also post <code>terraform show tfplan</code> as a PR comment). The artifact is what the apply job will execute, so review and execution are the same thing.", he: "קודם הבדיקות הזולות, ואז plan שמור שה-reviewer יכול לקרוא (הרבה צוותים גם מפרסמים את <code>terraform show tfplan</code> כתגובה ב-PR). ה-artifact הוא מה שה-job של ה-apply יבצע, כך שה-review והביצוע הם אותו דבר." },
        hints: [{ en: "Add steps under <code>jobs.plan.steps</code>, after <code>terraform init</code>.", he: "הוסף שלבים תחת <code>jobs.plan.steps</code>, אחרי <code>terraform init</code>." }, { en: "<pre>      - run: terraform fmt -check -recursive\n      - run: terraform validate\n      - run: terraform plan -input=false -out=tfplan\n      - uses: actions/upload-artifact@v4\n        with:\n          name: tfplan\n          path: tfplan</pre>", he: "<pre>      - run: terraform fmt -check -recursive\n      - run: terraform validate\n      - run: terraform plan -input=false -out=tfplan\n      - uses: actions/upload-artifact@v4\n        with:\n          name: tfplan\n          path: tfplan</pre>" }],
        check: (Q) => { const w = wf(Q); if (!w || !w.jobs || !w.jobs.plan) return false; const r = runs(w.jobs.plan); return /fmt -check/.test(r) && /terraform validate/.test(r) && /terraform plan[^\n]*-out[= ]tfplan/.test(r) && /upload-artifact/.test(r); } },
      { id: "ci-apply", t: { en: "Fix the <code>apply</code> job: run it only for pushes to <code>main</code> (an <code>if:</code>), download the <code>tfplan</code> artifact, apply <b>that file</b> instead of <code>-auto-approve</code>, and add a <code>concurrency</code> group so two applies never run at once.", he: "תקן את ה-job של <code>apply</code>: הרץ אותו רק על push ל-<code>main</code> (עם <code>if:</code>), הורד את ה-artifact של <code>tfplan</code>, עשה apply ל<b>קובץ הזה</b> במקום <code>-auto-approve</code>, והוסף קבוצת <code>concurrency</code> כדי ששני apply-ים אף פעם לא ירוצו יחד." },
        why: { en: "Before: any PR, even from a fork-like branch, ran <code>apply -auto-approve</code> on unreviewed code. Now: PRs only plan, <code>main</code> applies a saved plan, and the concurrency group queues applies instead of letting them fight over the state lock. Add a GitHub <b>environment</b> with required reviewers for prod and you have a manual gate too.", he: "לפני: כל PR, אפילו מ-branch כמו fork, הריץ <code>apply -auto-approve</code> על קוד שלא נבדק. עכשיו: PR-ים רק עושים plan, <code>main</code> עושה apply לתוכנית שמורה, וקבוצת ה-concurrency מכניסה apply-ים לתור במקום לתת להם להילחם על נעילת ה-state. הוסף <b>environment</b> של GitHub עם reviewers חובה ל-prod, ויש לך גם gate ידני." },
        hints: [{ en: "<code>if: github.event_name == 'push' &amp;&amp; github.ref == 'refs/heads/main'</code> on the job; <code>concurrency: terraform-network-dev</code> at the top level or on the job.", he: "<code>if: github.event_name == 'push' &amp;&amp; github.ref == 'refs/heads/main'</code> על ה-job; <code>concurrency: terraform-network-dev</code> ברמה העליונה או על ה-job." }, { en: "<pre>  apply:\n    runs-on: ubuntu-latest\n    needs: plan\n    if: github.event_name == 'push' &amp;&amp; github.ref == 'refs/heads/main'\n    concurrency: terraform-network-dev\n    steps:\n      - uses: actions/checkout@v4\n      - uses: hashicorp/setup-terraform@v3\n      - run: terraform init -input=false\n      - uses: actions/download-artifact@v4\n        with:\n          name: tfplan\n      - run: terraform apply -input=false tfplan</pre>", he: "<pre>  apply:\n    runs-on: ubuntu-latest\n    needs: plan\n    if: github.event_name == 'push' &amp;&amp; github.ref == 'refs/heads/main'\n    concurrency: terraform-network-dev\n    steps:\n      - uses: actions/checkout@v4\n      - uses: hashicorp/setup-terraform@v3\n      - run: terraform init -input=false\n      - uses: actions/download-artifact@v4\n        with:\n          name: tfplan\n      - run: terraform apply -input=false tfplan</pre>" }],
        check: (Q) => { const w = wf(Q); if (!w || !w.jobs || !w.jobs.apply) return false; const a = w.jobs.apply, r = runs(a); return /refs\/heads\/main|event_name\s*==\s*'push'/.test(String(a.if || "")) && /download-artifact/.test(r) && /terraform apply[^\n]*\btfplan\b/.test(r) && !/-auto-approve/.test(r) && !!(a.concurrency || w.concurrency); } },
      { id: "stale", t: { en: "Decide: two PRs, both planned green. PR A merges and applies. Then PR B merges. What should happen?", he: "החלט: שני PR-ים, לשניהם plan ירוק. PR A עובר merge ו-apply. אחר כך PR B עובר merge. מה צריך לקרות?" },
        ask: {
          q: { en: "PR B's saved plan was made before PR A changed the state. What is the safe behavior?", he: "ה-plan השמור של PR B נוצר לפני ש-PR A שינה את ה-state. מה ההתנהגות הבטוחה?" },
          options: [
            { en: "Apply PR B's old plan anyway; it was reviewed", he: "לעשות apply ל-plan הישן של PR B בכל זאת; הוא עבר review" },
            { en: "Terraform refuses the old plan (\"Saved plan is stale\"); the pipeline re-plans on main, and that new plan is what gets approved and applied", he: "Terraform מסרב לתוכנית הישנה (\"Saved plan is stale\"); ה-pipeline עושה plan מחדש על main, וה-plan החדש הוא מה שמאושר ועובר apply" },
            { en: "Disable state locking so both plans can apply in parallel", he: "לבטל את נעילת ה-state כדי ששני ה-plans יוכלו לעבור apply במקביל" }
          ],
          answer: 1,
          why: [{ en: "It was reviewed against a world that no longer exists. Terraform won't even let you: the state serial changed.", he: "הוא עבר review מול עולם שכבר לא קיים. Terraform אפילו לא ייתן לך: ה-serial של ה-state השתנה." }, null, { en: "Then both write the state and one silently loses.", he: "ואז שניהם כותבים ל-state ואחד מפסיד בשקט." }],
          explain: { en: "Right. That's why mature pipelines plan again on the merge commit (or require the branch to be up to date before merge) and gate the apply on that plan. Tools like Atlantis or Terraform Cloud lock the state per PR to avoid this race entirely.", he: "נכון. בגלל זה pipelines בוגרים עושים plan שוב על ה-commit של ה-merge (או דורשים שה-branch יהיה מעודכן לפני merge) ומתנים את ה-apply ב-plan הזה. כלים כמו Atlantis או Terraform Cloud נועלים את ה-state לכל PR כדי להימנע מה-race הזה לגמרי." }
        },
        hints: [{ en: "What does Terraform check before applying a saved plan?", he: "מה Terraform בודק לפני apply של תוכנית שמורה?" }] }
    ],
    tips: [
      { en: "Pre-commit hooks (<code>pre-commit-terraform</code>): <code>terraform_fmt</code>, <code>terraform_validate</code>, <code>terraform_docs</code> and <code>tflint</code> on every commit, so CI only catches what slipped through.", he: "pre-commit hooks (<code>pre-commit-terraform</code>): <code>terraform_fmt</code>, <code>terraform_validate</code>, <code>terraform_docs</code> ו-<code>tflint</code> בכל commit, כך שה-CI תופס רק את מה שחמק." },
      { en: "In CI always pass <code>-input=false</code> (fail instead of waiting for a prompt) and <code>-lock-timeout=5m</code> (wait for a short lock instead of failing instantly).", he: "ב-CI תמיד תעביר <code>-input=false</code> (להיכשל במקום לחכות ל-prompt) ו-<code>-lock-timeout=5m</code> (לחכות לנעילה קצרה במקום להיכשל מיד)." },
      { en: "Pin modules from a registry or Git by version: <code>source = \"git::https://github.com/acme/tf-modules.git//network?ref=v1.4.0\"</code>. Never point production at a branch.", he: "נעל modules מ-registry או מ-Git לפי גרסה: <code>source = \"git::https://github.com/acme/tf-modules.git//network?ref=v1.4.0\"</code>. אף פעם לא לכוון production ל-branch." },
      { en: "<code>echo 'module.network' | terraform console</code> prints everything a module exports, handy when wiring outputs.", he: "<code>echo 'module.network' | terraform console</code> מדפיס את כל מה ש-module מייצא, שימושי כשמחברים outputs." },
      { en: "Use OIDC for CI credentials (<code>azure/login</code> with federated credentials, <code>ARM_USE_OIDC=true</code>): no client secret stored in GitHub at all.", he: "השתמש ב-OIDC להרשאות של ה-CI (<code>azure/login</code> עם federated credentials, <code>ARM_USE_OIDC=true</code>): בלי client secret ששמור ב-GitHub בכלל." }
    ],
    debrief: {
      en: "You built a module the way platform teams do: inputs as variables, <code>for_each</code> over a map so each subnet has a stable identity, and outputs as the only public API. The root just wires it up. Then you turned a dangerous workflow into the standard one: PRs run fmt, validate and a saved plan; only <code>main</code> applies, and it applies that saved plan; a concurrency group serializes applies; and a stale plan is refused rather than trusted.",
      he: "בנית module כמו שצוותי פלטפורמה בונים: קלטים כ-variables, <code>for_each</code> על מפה כך שלכל subnet יש זהות יציבה, ו-outputs בתור ה-API הציבורי היחיד. ה-root רק מחבר. אחר כך הפכת workflow מסוכן לסטנדרטי: PR-ים מריצים fmt, validate ו-plan שמור; רק <code>main</code> עושה apply, והוא עושה apply לאותו plan שמור; קבוצת concurrency מסדרת את ה-apply-ים בתור; ו-plan מיושן נדחה במקום שיסמכו עליו."
    },
    followups: [
      { level: 2, q: { en: "What makes a good Terraform module?", he: "מה הופך module של Terraform לטוב?" }, a: { en: "A clear purpose (one concept, not \"everything for service X\"), typed and documented variables with validation and sensible defaults, outputs for everything a caller may need, no provider blocks inside (callers configure providers), stable resource addresses (for_each keys, moved blocks when refactoring), semantic versioning with a changelog, and examples plus tests (terraform test or Terratest).", he: "מטרה ברורה (מושג אחד, לא \"הכול בשביל שירות X\"), variables עם טיפוסים ותיעוד, עם validation וברירות מחדל הגיוניות, outputs לכל מה שמי שקורא עשוי לצטרך, בלי בלוקי provider בפנים (מי שקורא מגדיר providers), כתובות resource יציבות (keys של for_each, בלוקי moved ב-refactor), semantic versioning עם changelog, ודוגמאות ובדיקות (terraform test או Terratest)." } },
      { level: 3, q: { en: "Plan in PR, apply on merge: what can go wrong, and how do Atlantis-style workflows differ?", he: "plan ב-PR ו-apply אחרי merge: מה יכול להשתבש, ובמה workflows בסגנון Atlantis שונים?" }, a: { en: "The PR plan can be stale at merge time, two merges can race, and an apply failure after merge leaves main ahead of reality. Atlantis-style workflows apply from the PR before merging (atlantis apply), holding a per-PR lock on the state so no other PR can plan it, and merge only after a successful apply, so main always reflects what's deployed. The trade-off is a longer-lived lock and discipline about applying before merge.", he: "ה-plan של ה-PR יכול להיות מיושן בזמן ה-merge, שני merges יכולים להתחרות, וכישלון apply אחרי merge משאיר את main לפני המציאות. workflows בסגנון Atlantis עושים apply מה-PR לפני ה-merge (atlantis apply), עם נעילה לכל PR על ה-state כך שאף PR אחר לא יכול לעשות לו plan, ועושים merge רק אחרי apply מוצלח, כך ש-main תמיד משקף את מה שפרוס. ה-trade-off הוא נעילה שחיה יותר זמן ומשמעת של apply לפני merge." } },
      { level: 4, q: { en: "How would you let 30 product teams self-serve infrastructure with Terraform without the platform team becoming a bottleneck or a single point of failure?", he: "איך היית נותן ל-30 צוותי מוצר לעשות self-service לתשתית עם Terraform, בלי שצוות הפלטפורמה יהפוך לצוואר בקבוק או ל-single point of failure?" }, a: { en: "A versioned module catalog that encodes the guardrails (tags, private networking, prevent_destroy on data), a golden-path repo template with the pipeline already wired (fmt, validate, tflint, policy checks on the JSON plan, saved-plan apply, OIDC per environment), policy as code owned by platform but run in every team's pipeline, per-team state and credentials so blast radius stays local, and platform review only for policy exceptions. Measure lead time and policy-violation rates, and keep modules backward compatible with moved blocks.", he: "קטלוג modules עם גרסאות שמקודד את מעקות הבטיחות (tags, רשת פרטית, prevent_destroy על מידע), תבנית repo של golden path עם ה-pipeline כבר מחובר (fmt, validate, tflint, בדיקות policy על ה-JSON של ה-plan, apply של plan שמור, OIDC לכל סביבה), policy as code שצוות הפלטפורמה הבעלים שלו אבל רץ ב-pipeline של כל צוות, state והרשאות לכל צוות כך שה-blast radius נשאר מקומי, ו-review של הפלטפורמה רק לחריגות מה-policy. למדוד lead time ושיעור הפרות policy, ולשמור על תאימות לאחור של modules עם בלוקי moved." } }
    ],
    solution: [
      { edit: D6 + "/modules/network/main.tf", replace: [["# TODO: one azurerm_subnet \"this\" per entry in var.subnets (for_each)", "resource \"azurerm_subnet\" \"this\" {\n  for_each             = var.subnets\n  name                 = each.key\n  resource_group_name  = var.resource_group_name\n  virtual_network_name = azurerm_virtual_network.this.name\n  address_prefixes     = [each.value]\n}"]] },
      { edit: D6 + "/modules/network/outputs.tf", replace: [["# TODO: output \"subnet_ids\": a map of subnet name => subnet id", "output \"subnet_ids\" {\n  value = { for k, s in azurerm_subnet.this : k => s.id }\n}"]] },
      { edit: D6 + "/main.tf", replace: [["# TODO: call ./modules/network here (name vnet-shared-dev, address space 10.20.0.0/16,\n#       subnets: app = 10.20.1.0/24, db = 10.20.2.0/24)", "module \"network\" {\n  source              = \"./modules/network\"\n  name                = \"vnet-shared-dev\"\n  resource_group_name = azurerm_resource_group.rg.name\n  location            = azurerm_resource_group.rg.location\n  address_space       = [\"10.20.0.0/16\"]\n  subnets = {\n    app = \"10.20.1.0/24\"\n    db  = \"10.20.2.0/24\"\n  }\n}"]] },
      { write: D6 + "/outputs.tf", content: "output \"db_subnet_id\" {\n  value = module.network.subnet_ids[\"db\"]\n}\n" },
      "terraform init", "terraform plan -out=tfplan", "terraform apply tfplan", "terraform output -json",
      "echo 'cidrsubnet(\"10.20.0.0/16\", 8, 3)' | terraform console",
      { edit: D6 + "/main.tf", replace: [["    db  = \"10.20.2.0/24\"\n", "    db    = \"10.20.2.0/24\"\n    cache = \"10.20.3.0/24\"\n"], ["    app = \"10.20.1.0/24\"\n", "    app   = \"10.20.1.0/24\"\n"]] },
      "terraform plan -out=tfplan", "terraform apply tfplan", { answer: "each" },
      "terraform fmt -check -recursive", "terraform fmt -recursive",
      { edit: WF, replace: [["      - run: terraform plan -input=false\n", "      - run: terraform fmt -check -recursive\n      - run: terraform validate\n      - run: terraform plan -input=false -out=tfplan\n      - uses: actions/upload-artifact@v4\n        with:\n          name: tfplan\n          path: tfplan\n"]] },
      { edit: WF, replace: [["    needs: plan\n    steps:", "    needs: plan\n    if: github.event_name == 'push' && github.ref == 'refs/heads/main'\n    concurrency: terraform-network-dev\n    steps:"], ["      - run: terraform apply -auto-approve -input=false\n", "      - uses: actions/download-artifact@v4\n        with:\n          name: tfplan\n      - run: terraform apply -input=false tfplan\n"]] },
      { answer: "stale" }
    ]
  });
})();
