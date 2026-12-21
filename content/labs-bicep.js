/* Hands-on labs: Bicep and Azure Resource Manager. Junior to Staff/Principal.
   Engine: js/labs-bicep.js (Bicep compiler, ARM deployments, what-if, locks, az). Format: CONTENT_SCHEMA.md ("Labs").
   Every lab's solution is played by node tools/test-labs.js. */
(function () {
  const I = window.INFRA = window.INFRA || {}; I.labs = I.labs || [];
  const SUB = "6f1c2b7e-3a94-4d1e-9c55-2e8a7b0d4f13"; // the fake subscription in js/labs-bicep.js
  const DIR = "/home/dev/infra";
  const lc = (s) => String(s || "").toLowerCase();
  // put the student in ~/infra with the lab's files
  function workdir(W, E, files) {
    const h = E.host(W); h.dirs.push(DIR); h.cwd = DIR;
    Object.entries(files).forEach(([k, v]) => E.write(W, DIR + "/" + k, v));
  }
  // did the student run B after the last A?
  const after = (Q, a, b) => { const h = Q.W.hist, i = h.map(x => a.test(x.cmd)).lastIndexOf(true); return i >= 0 && h.slice(i + 1).some(x => b.test(x.cmd)); };
  const storage = (Q, rg) => Q.arm.ofType(rg, "Microsoft.Storage/storageAccounts")[0] || null;

  // ======================================================================
  // 1. Junior: the first Bicep deployment
  // ======================================================================
  const MAIN1 = `// Storage for the shop's product images.
@description('Name of the storage account')
param storageName string = 'stShopImagesDev'

@description('Storage redundancy')
@allowed([
  'Standard_LRS'
  'Standard_GRS'
  'Standard_RAGRS'
])
param skuName string = 'Standard_LRS'

resource st 'Microsoft.Storage/storageAccounts@2023-05-01' = {
  name: storageName
  location: 'westeurope'
  sku: {
    name: skuName
  }
  kind: 'StorageV2'
  properties: {
    minimumTlsVersion: 'TLS1_2'
    allowBlobPublicAccess: false
    supportsHttpsTrafficOnly: true
  }
}

output blobEndpoint string = st.properties.primaryEndpoints.blob
`;
  I.labs.push({
    id: "bicep-first-deployment", topic: "bicep", level: 1, icon: "💪", minutes: 25,
    title: { en: "Your first Bicep deployment: build, validate, what-if, create", he: "ה-deployment הראשון שלך ב-Bicep: build, validate, what-if, create" },
    brief: {
      en: "The backend team needs a storage account for product images in the dev subscription, and they want it in code, not clicked in the portal. A teammate started <code>~/infra/main.bicep</code> and went on vacation. Your mission: log in, create the resource group, and take the file through the whole Bicep loop: <b>build</b> (see the ARM JSON), <b>validate</b>, <b>what-if</b>, <b>create</b>. Two small bugs are waiting on the way. Open the file with <code>nano main.bicep</code> (or click it in the file list).",
      he: "צוות ה-backend צריך storage account לתמונות מוצרים ב-subscription של dev, והם רוצים אותו בקוד, לא בקליקים בפורטל. חבר צוות התחיל את <code>~/infra/main.bicep</code> ויצא לחופש. המשימה שלך: להתחבר, ליצור את ה-resource group, ולהעביר את הקובץ את כל הלולאה של Bicep: <b>build</b> (לראות את ה-ARM JSON), <b>validate</b>, <b>what-if</b>, <b>create</b>. שני באגים קטנים מחכים בדרך. פתח את הקובץ עם <code>nano main.bicep</code> (או לחץ עליו ברשימת הקבצים)."
    },
    lessons: ["bicep-deep", "arm-templates-deep", "azure-storage-account"],
    commands: ["az login", "az account show", "az group create -n <rg> -l <region>", "az bicep build --file main.bicep", "cat main.json", "nano main.bicep", "az deployment group validate -g <rg> -f main.bicep", "az deployment group what-if -g <rg> -f main.bicep [-p key=value]", "az deployment group create -g <rg> -f main.bicep [-p key=value]", "az deployment group show -g <rg> -n main --query <path>", "az resource list -g <rg> -o table", "az config set defaults.group=<rg>"],
    view: [],
    editable: [DIR + "/main.bicep"],
    setup(W, E) {
      E.arm.init(W, { loggedIn: false, subName: "sub-shop-dev" });
      workdir(W, E, { "main.bicep": MAIN1 });
    },
    tasks: [
      { id: "login", t: { en: "Log in to Azure, then check <b>which subscription</b> your commands will hit.", he: "התחבר ל-Azure, ואז בדוק <b>על איזה subscription</b> הפקודות שלך ירוצו." },
        why: { en: "<code>az account show</code> is the first command of every session. It prints the subscription name and id that every following <code>az</code> command uses. Deploying to the wrong subscription is a classic way to create a prod incident from a dev laptop.", he: "<code>az account show</code> היא הפקודה הראשונה של כל session. היא מדפיסה את השם וה-id של ה-subscription שכל פקודת <code>az</code> אחריה משתמשת בו. deploy ל-subscription הלא נכון זו דרך קלאסית לייצר תקלת prod מלפטופ של dev." },
        hints: [{ en: "There are two commands: one logs you in, the other shows the current account.", he: "יש שתי פקודות: אחת מחברת אותך, והשנייה מציגה את ה-account הנוכחי." }, { en: "<code>az login</code>, then <code>az account show</code>", he: "<code>az login</code>, ואז <code>az account show</code>" }],
        check: (Q) => Q.arm.W.loggedIn && Q.arm.ok(/^az account show/) },
      { id: "rg", t: { en: "Create the resource group <code>rg-shop-dev</code> in <code>westeurope</code>.", he: "צור את ה-resource group בשם <code>rg-shop-dev</code> ב-<code>westeurope</code>." },
        why: { en: "A resource group is the folder that a group deployment targets. Bicep files usually don't create their own group: the group exists first, then <code>az deployment group create -g</code> deploys <b>into</b> it.", he: "resource group היא התיקייה שאליה group deployment מכוון. קבצי Bicep בדרך כלל לא יוצרים את ה-group שלהם: ה-group קיים קודם, ואז <code>az deployment group create -g</code> עושה deploy <b>לתוכו</b>." },
        hints: [{ en: "<code>az group create</code> takes a name (<code>-n</code>) and a location (<code>-l</code>).", he: "<code>az group create</code> מקבל שם (<code>-n</code>) ו-location (<code>-l</code>)." }, { en: "<code>az group create -n rg-shop-dev -l westeurope</code>", he: "<code>az group create -n rg-shop-dev -l westeurope</code>" }],
        check: (Q) => { const g = Q.arm.rg("rg-shop-dev"); return !!g && g.location === "westeurope"; } },
      { id: "build", t: { en: "Compile <code>main.bicep</code> to an ARM template and look at the result (<code>main.json</code>). Read the warning too.", he: "קמפל את <code>main.bicep</code> ל-ARM template ותסתכל על התוצאה (<code>main.json</code>). קרא גם את האזהרה." },
        why: { en: "Azure Resource Manager only speaks JSON. Bicep is a friendlier language that compiles to it: <code>main.json</code> is exactly what <code>az deployment</code> sends. The warning, <b>no-hardcoded-location</b>, comes from the Bicep linter: a hard-coded region makes the file useless for any other region.", he: "השפה היחידה ש-Azure Resource Manager מבין היא JSON. Bicep היא שפה נוחה יותר שמתקמפלת אליו: <code>main.json</code> הוא בדיוק מה ש-<code>az deployment</code> שולח. האזהרה, <b>no-hardcoded-location</b>, מגיעה מה-linter של Bicep: region קשיח הופך את הקובץ לחסר תועלת בכל region אחר." },
        hints: [{ en: "<code>az bicep build</code> takes <code>--file</code>.", he: "<code>az bicep build</code> מקבל <code>--file</code>." }, { en: "<code>az bicep build --file main.bicep</code>, then <code>cat main.json</code>", he: "<code>az bicep build --file main.bicep</code>, ואז <code>cat main.json</code>" }],
        check: (Q) => !!Q.arm.build(DIR + "/main.bicep") && Q.file(DIR + "/main.json") != null && after(Q, /bicep build/, /^(cat|less|head|nano|vi|code|jq)\b.*main\.json/) },
      { id: "location", t: { en: "Fix the warning: add a <code>location</code> parameter whose default is the resource group's location, and use it. Build again: no warning.", he: "תקן את האזהרה: הוסף parameter בשם <code>location</code> שברירת המחדל שלו היא ה-location של ה-resource group, ותשתמש בו. תריץ build שוב: בלי אזהרה." },
        why: { en: "<code>param location string = resourceGroup().location</code> is the standard Bicep pattern: by default the resources follow their group, and a caller can still override it with <code>-p location=northeurope</code>.", he: "<code>param location string = resourceGroup().location</code> הוא ה-pattern הסטנדרטי ב-Bicep: כברירת מחדל ה-resources הולכים אחרי ה-group שלהם, ומי שקורא לקובץ עדיין יכול לדרוס עם <code>-p location=northeurope</code>." },
        hints: [{ en: "Two edits in <code>main.bicep</code>: a new <code>param</code> line at the top, and the resource's <code>location:</code> uses it.", he: "שני שינויים ב-<code>main.bicep</code>: שורת <code>param</code> חדשה למעלה, וה-<code>location:</code> של ה-resource משתמש בה." }, { en: "Add <code>param location string = resourceGroup().location</code>, change <code>location: 'westeurope'</code> to <code>location: location</code>, save, then <code>az bicep build --file main.bicep</code>", he: "הוסף <code>param location string = resourceGroup().location</code>, שנה את <code>location: 'westeurope'</code> ל-<code>location: location</code>, שמור, ואז <code>az bicep build --file main.bicep</code>" }],
        check: (Q) => { const b = Q.arm.build(DIR + "/main.bicep"); return !!b && b.errors === 0 && !b.warnings.includes("no-hardcoded-location") && /resourceGroup\(\)\.location/.test(Q.file(DIR + "/main.bicep") || ""); } },
      { id: "validate", t: { en: "Ask Azure to validate the deployment into <code>rg-shop-dev</code>, without creating anything. What does it reject?", he: "בקש מ-Azure לעשות validate ל-deployment לתוך <code>rg-shop-dev</code>, בלי ליצור כלום. מה הוא דוחה?" },
        why: { en: "Bicep compiled fine, but Azure's <b>preflight</b> knows the rules of each resource type: a storage account name is 3 to 24 characters, <b>lower-case letters and numbers only</b>. <code>stShopImagesDev</code> has capitals. Validate catches this in two seconds, before anything is half-created.", he: "Bicep התקמפל בלי בעיה, אבל ה-<b>preflight</b> של Azure מכיר את החוקים של כל סוג resource: שם של storage account הוא 3 עד 24 תווים, <b>רק אותיות קטנות ומספרים</b>. ב-<code>stShopImagesDev</code> יש אותיות גדולות. validate תופס את זה בשתי שניות, לפני שמשהו נוצר חצי." },
        hints: [{ en: "<code>az deployment group validate</code> takes the resource group (<code>-g</code>) and the template file (<code>-f</code>).", he: "<code>az deployment group validate</code> מקבל את ה-resource group (<code>-g</code>) ואת קובץ ה-template (<code>-f</code>)." }, { en: "<code>az deployment group validate -g rg-shop-dev -f main.bicep</code>", he: "<code>az deployment group validate -g rg-shop-dev -f main.bicep</code>" }],
        check: (Q) => Q.arm.failedCmd(/deployment group validate/) || Q.arm.ok(/deployment group validate/) },
      { id: "name", t: { en: "Storage names are also <b>global</b>: every account in Azure shares one namespace. Make the default name valid and unique: <code>'stshop${uniqueString(resourceGroup().id)}'</code>. Validate again until it passes.", he: "שמות של storage הם גם <b>גלובליים</b>: כל ה-accounts ב-Azure חולקים namespace אחד. הפוך את שם ברירת המחדל לתקין וייחודי: <code>'stshop${uniqueString(resourceGroup().id)}'</code>. תריץ validate שוב עד שהוא עובר." },
        why: { en: "<code>uniqueString()</code> hashes its input into 13 lower-case characters. The same input always gives the same output, so the name is <b>stable</b> across deployments (no new account each time) and unique per resource group. 6 + 13 = 19 characters: under the limit of 24.", he: "<code>uniqueString()</code> עושה hash לקלט שלו ל-13 תווים באותיות קטנות. אותו קלט תמיד נותן אותה תוצאה, כך שהשם <b>יציב</b> בין deployments (לא נוצר account חדש כל פעם) וייחודי לכל resource group. 6 + 13 = 19 תווים: מתחת לגבול של 24." },
        hints: [{ en: "Change the default value of <code>param storageName</code> in <code>main.bicep</code>, save, and run the same validate command.", he: "שנה את ערך ברירת המחדל של <code>param storageName</code> ב-<code>main.bicep</code>, שמור, והרץ את אותה פקודת validate." }, { en: "<code>param storageName string = 'stshop${uniqueString(resourceGroup().id)}'</code>, then <code>az deployment group validate -g rg-shop-dev -f main.bicep</code>", he: "<code>param storageName string = 'stshop${uniqueString(resourceGroup().id)}'</code>, ואז <code>az deployment group validate -g rg-shop-dev -f main.bicep</code>" }],
        check: (Q) => Q.arm.ok(/deployment group validate/) },
      { id: "whatif", t: { en: "Before creating anything, preview the change with <b>what-if</b>. How many resources will be created?", he: "לפני שיוצרים משהו, תציג את השינוי עם <b>what-if</b>. כמה resources ייווצרו?" },
        why: { en: "One: <b>+ Create</b> for the storage account, with every property it will get. what-if compares your template with what really exists in Azure. Running it before every <code>create</code> is the single best habit in infrastructure as code.", he: "אחד: <b>+ Create</b> ל-storage account, עם כל ה-properties שהוא יקבל. what-if משווה את ה-template שלך למה שבאמת קיים ב-Azure. להריץ אותו לפני כל <code>create</code> זה ההרגל הכי חשוב כשעובדים עם IaC." },
        hints: [{ en: "Same flags as validate, a different verb.", he: "אותם דגלים כמו validate, פועל אחר." }, { en: "<code>az deployment group what-if -g rg-shop-dev -f main.bicep</code>", he: "<code>az deployment group what-if -g rg-shop-dev -f main.bicep</code>" }],
        check: (Q) => Q.arm.ok(/deployment group what-if/) },
      { id: "create", t: { en: "Deploy it for real.", he: "תעשה deploy באמת." },
        why: { en: "ARM created a <b>deployment</b> named <code>main</code> (after the file) inside the resource group, and sent a PUT for the storage account. The deployment is a record: what was deployed, with which parameters, when, and whether it worked.", he: "ARM יצר <b>deployment</b> בשם <code>main</code> (על שם הקובץ) בתוך ה-resource group, ושלח PUT ל-storage account. ה-deployment הוא רשומה: מה עשו לו deploy, עם אילו parameters, מתי, והאם זה עבד." },
        hints: [{ en: "<code>az deployment group create</code>, same flags.", he: "<code>az deployment group create</code>, אותם דגלים." }, { en: "<code>az deployment group create -g rg-shop-dev -f main.bicep</code>", he: "<code>az deployment group create -g rg-shop-dev -f main.bicep</code>" }],
        check: (Q) => !!storage(Q, "rg-shop-dev") && (Q.arm.dep("rg-shop-dev", "main") || {}).state === "Succeeded" },
      { id: "list", t: { en: "List what is now in the resource group, as a readable table.", he: "הצג מה יש עכשיו ב-resource group, כטבלה קריאה." },
        why: { en: "<code>-o table</code> turns az's JSON into columns for humans. Keep JSON (the default) for scripts and <code>--query</code>.", he: "<code>-o table</code> הופך את ה-JSON של az לעמודות לבני אדם. את ה-JSON (ברירת המחדל) תשמור לסקריפטים ול-<code>--query</code>." },
        hints: [{ en: "<code>az resource list</code> with the group and an output format.", he: "<code>az resource list</code> עם ה-group ופורמט פלט." }, { en: "<code>az resource list -g rg-shop-dev -o table</code>", he: "<code>az resource list -g rg-shop-dev -o table</code>" }],
        check: (Q) => Q.arm.ok(/^az resource list\b.*(-o|--output) table/) },
      { id: "outputs", t: { en: "The backend team needs the blob endpoint. Read the deployment's <b>outputs</b>, not the portal.", he: "צוות ה-backend צריך את ה-blob endpoint. קרא את ה-<b>outputs</b> של ה-deployment, לא את הפורטל." },
        why: { en: "Outputs are the template's return values, stored with the deployment. <code>--query properties.outputs</code> extracts them; add <code>.blobEndpoint.value -o tsv</code> to get the bare string for a script or a pipeline variable.", he: "outputs הם ערכי ההחזרה של ה-template, והם נשמרים עם ה-deployment. <code>--query properties.outputs</code> שולף אותם; הוסף <code>.blobEndpoint.value -o tsv</code> כדי לקבל רק את המחרוזת בשביל סקריפט או משתנה של pipeline." },
        hints: [{ en: "<code>az deployment group show</code> with the deployment name (<code>main</code>) and <code>--query</code>.", he: "<code>az deployment group show</code> עם שם ה-deployment (<code>main</code>) ו-<code>--query</code>." }, { en: "<code>az deployment group show -g rg-shop-dev -n main --query properties.outputs</code>", he: "<code>az deployment group show -g rg-shop-dev -n main --query properties.outputs</code>" }],
        check: (Q) => Q.arm.ok(/deployment group show\b.*--query\s+\S*outputs/) },
      { id: "grs", t: { en: "Product images must survive a regional outage. Switch the account to <code>Standard_GRS</code> with a parameter on the command line (don't edit the file). Run what-if first and find the <b>~</b> line, then deploy.", he: "תמונות המוצרים חייבות לשרוד נפילה של region. העבר את ה-account ל-<code>Standard_GRS</code> עם parameter בשורת הפקודה (בלי לערוך את הקובץ). קודם תריץ what-if ותמצא את שורת ה-<b>~</b>, ואז תעשה deploy." },
        why: { en: "what-if showed <b>~ Modify</b> with one property diff: <code>sku.name: \"Standard_LRS\" => \"Standard_GRS\"</code>. Same resource, updated in place. <code>-p key=value</code> overrides one parameter; it wins over the default in the file.", he: "what-if הראה <b>~ Modify</b> עם diff של property אחד: <code>sku.name: \"Standard_LRS\" => \"Standard_GRS\"</code>. אותו resource, שמתעדכן במקום. <code>-p key=value</code> דורס parameter אחד; הוא מנצח את ברירת המחדל שבקובץ." },
        hints: [{ en: "Add <code>-p skuName=Standard_GRS</code> to what-if, then to create.", he: "הוסף <code>-p skuName=Standard_GRS</code> ל-what-if, ואז ל-create." }, { en: "<code>az deployment group what-if -g rg-shop-dev -f main.bicep -p skuName=Standard_GRS</code>, then the same with <code>create</code>", he: "<code>az deployment group what-if -g rg-shop-dev -f main.bicep -p skuName=Standard_GRS</code>, ואז אותו דבר עם <code>create</code>" }],
        check: (Q) => { const s = storage(Q, "rg-shop-dev"); return !!s && s.cfg.sku.name === "Standard_GRS" && Q.arm.whatifs(w => w.changes.some(c => c.op === "~" && /storageAccounts/i.test(c.type))).length > 0; } },
      { id: "twice", t: { en: "Decide: what happens if the pipeline runs the exact same <code>create</code> command again, with nothing changed?", he: "החלט: מה קורה אם ה-pipeline מריץ שוב בדיוק את אותה פקודת <code>create</code>, בלי שום שינוי?" },
        ask: {
          q: { en: "Running the same deployment twice, unchanged:", he: "הרצה של אותו deployment פעמיים, בלי שינוי:" },
          options: [
            { en: "Fails: the storage account already exists", he: "נכשלת: ה-storage account כבר קיים" },
            { en: "Succeeds and changes nothing: ARM deployments are declarative and idempotent", he: "מצליחה ולא משנה כלום: deployments של ARM הם הצהרתיים ו-idempotent" },
            { en: "Creates a second storage account next to the first one", he: "יוצרת storage account שני ליד הראשון" }
          ],
          answer: 1,
          why: [{ en: "That's how an imperative script behaves (<code>az storage account create</code> twice). A template describes the end state; if it's already true, the PUT is a no-op.", he: "ככה מתנהג סקריפט אימפרטיבי (<code>az storage account create</code> פעמיים). template מתאר את מצב הסיום; אם הוא כבר נכון, ה-PUT לא עושה כלום." }, null, { en: "The name is the identity. Same name, same resource group, same type = the same resource. That's also why <code>uniqueString()</code> must be stable.", he: "השם הוא הזהות. אותו שם, אותו resource group, אותו סוג = אותו resource. זו גם הסיבה ש-<code>uniqueString()</code> חייב להיות יציב." }],
          explain: { en: "Right. You can run a template a hundred times: what-if says <b>= Nochange</b> and the deployment succeeds without touching anything. That's what makes it safe to run from CI on every merge.", he: "נכון. אפשר להריץ template מאה פעמים: what-if אומר <b>= Nochange</b> וה-deployment מצליח בלי לגעת בכלום. זה מה שהופך את זה לבטוח להרצה מ-CI על כל merge." }
        },
        hints: [{ en: "Think of what a template is: a list of commands, or a description of the end state?", he: "תחשוב מה זה template: רשימת פקודות, או תיאור של מצב הסיום?" }] }
    ],
    tips: [
      { en: "<code>az bicep build --file main.bicep --stdout | less</code> shows the ARM JSON without writing a file. When a deployment error quotes a JSON line number, this is the file it means.", he: "<code>az bicep build --file main.bicep --stdout | less</code> מציג את ה-ARM JSON בלי לכתוב קובץ. כששגיאת deployment מצטטת מספר שורה ב-JSON, זה הקובץ שהיא מתכוונת אליו." },
      { en: "What-if before every create. Or both in one step: <code>az deployment group create -g rg -f main.bicep -c</code> (<code>-c</code> = <code>--confirm-with-what-if</code>) shows the diff and asks y/n.", he: "what-if לפני כל create. או שניהם בצעד אחד: <code>az deployment group create -g rg -f main.bicep -c</code> (<code>-c</code> = <code>--confirm-with-what-if</code>) מציג את ה-diff ושואל y/n." },
      { en: "Tired of typing <code>-g</code>? <code>az config set defaults.group=rg-shop-dev</code>. Remove it with <code>az config unset defaults.group</code> before you touch another environment.", he: "נמאס להקליד <code>-g</code>? <code>az config set defaults.group=rg-shop-dev</code>. תסיר עם <code>az config unset defaults.group</code> לפני שאתה נוגע בסביבה אחרת." },
      { en: "<code>-o table</code> for your eyes; <code>--query ... -o tsv</code> for scripts: <code>az deployment group show -g rg-shop-dev -n main --query properties.outputs.blobEndpoint.value -o tsv</code>", he: "<code>-o table</code> בשביל העיניים; <code>--query ... -o tsv</code> בשביל סקריפטים: <code>az deployment group show -g rg-shop-dev -n main --query properties.outputs.blobEndpoint.value -o tsv</code>" },
      { en: "In VS Code, install the <b>Bicep</b> extension: <b>Ctrl+Space</b> completes resource types, API versions and properties, and the linter underlines problems while you type.", he: "ב-VS Code, התקן את התוסף <b>Bicep</b>: <b>Ctrl+Space</b> משלים סוגי resources, גרסאות API ו-properties, וה-linter מסמן בעיות תוך כדי הקלדה." },
      { en: "Names that must be globally unique (storage, Key Vault, web apps): <code>'st${uniqueString(resourceGroup().id)}'</code>. Stable per group, so redeploys reuse the same resource.", he: "שמות שחייבים להיות ייחודיים גלובלית (storage, Key Vault, web apps): <code>'st${uniqueString(resourceGroup().id)}'</code>. יציב לכל group, אז deploy חוזר משתמש באותו resource." }
    ],
    debrief: {
      en: "You ran the full Bicep loop. <b>build</b> showed that Bicep is a compiler: Azure only ever sees the ARM JSON. <b>validate</b> ran ARM's preflight and caught an invalid name before anything existed. <b>what-if</b> showed the exact diff against real Azure, and <b>create</b> made a deployment record with outputs you can query. Changing a parameter produced a <b>~ Modify</b>, and running it again would change nothing: templates are declarative and idempotent.",
      he: "עברת את כל הלולאה של Bicep. <b>build</b> הראה ש-Bicep הוא קומפיילר: Azure רואה רק את ה-ARM JSON. <b>validate</b> הריץ את ה-preflight של ARM ותפס שם לא תקין לפני שמשהו היה קיים. <b>what-if</b> הראה את ה-diff המדויק מול Azure האמיתי, ו-<b>create</b> יצר רשומת deployment עם outputs שאפשר לשאול. שינוי של parameter יצר <b>~ Modify</b>, והרצה חוזרת לא הייתה משנה כלום: templates הם הצהרתיים ו-idempotent."
    },
    followups: [
      { level: 1, q: { en: "What is the relationship between Bicep and ARM templates?", he: "מה הקשר בין Bicep ל-ARM templates?" }, a: { en: "Bicep is a domain-specific language that transpiles to ARM template JSON; Azure Resource Manager only ever receives JSON. Anything ARM can deploy, Bicep can express, on day one of a new API version, because it uses the same resource provider schemas. Bicep adds types, modules, a linter, and readable syntax, and keeps no state file: the state is Azure itself.", he: "Bicep היא שפה ייעודית שמתקמפלת ל-ARM template ב-JSON; מה שמגיע ל-Azure Resource Manager הוא תמיד JSON. כל מה ש-ARM יודע לעשות לו deploy, Bicep יכול לבטא, מהיום הראשון של גרסת API חדשה, כי הוא משתמש באותן סכמות של ה-resource providers. Bicep מוסיף טיפוסים, modules, linter ותחביר קריא, ואין לו state file: ה-state הוא Azure עצמו." } },
      { level: 2, q: { en: "What's the difference between validate and what-if?", he: "מה ההבדל בין validate ל-what-if?" }, a: { en: "validate runs ARM's preflight: template syntax, parameter types and allowed values, resource name rules, some quota checks. It answers \"would ARM accept this?\". what-if also runs preflight, then compares every resource with its current state and shows create / modify (with property diffs) / delete / no change / ignore. Neither catches runtime failures such as a globally taken name or a policy that denies at deploy time.", he: "validate מריץ את ה-preflight של ARM: תחביר, טיפוסים וערכים מותרים של parameters, חוקי שמות, חלק מבדיקות ה-quota. הוא עונה על \"האם ARM יקבל את זה?\". what-if מריץ גם preflight, ואז משווה כל resource למצב הנוכחי שלו ומציג את סוג השינוי (create / modify עם diff של properties / delete / no change / ignore) לכל אחד. אף אחד מהם לא תופס כשלונות בזמן ריצה, כמו שם שכבר תפוס גלובלית או policy שחוסמת בזמן ה-deploy." } },
      { level: 3, q: { en: "Why use uniqueString(resourceGroup().id) instead of a random suffix in the pipeline?", he: "למה להשתמש ב-uniqueString(resourceGroup().id) ולא ב-suffix אקראי ב-pipeline?" }, a: { en: "Because the name is the resource's identity. A random suffix gives a new name on every run, so every deployment creates a new account and orphans the old one, and data appears to vanish. uniqueString is a deterministic hash: the same group id always produces the same 13 characters, so the name is unique across Azure but stable across runs. Seed it with what defines uniqueness (subscription, group, env) and nothing that changes.", he: "כי השם הוא הזהות של ה-resource. suffix אקראי נותן שם חדש בכל הרצה, אז כל deployment יוצר account חדש ומשאיר את הישן יתום, והמידע \"נעלם\". הפונקציה uniqueString היא hash דטרמיניסטי: אותו group id תמיד נותן אותם 13 תווים, אז השם ייחודי בכל Azure אבל יציב בין הרצות. תזין לו את מה שמגדיר ייחודיות (subscription, group, env) ושום דבר שמשתנה." } },
      { level: 4, q: { en: "Bicep has no state file. What does that buy you, and what does it cost compared to Terraform?", he: "ל-Bicep אין state file. מה זה נותן לך, ומה זה עולה בהשוואה ל-Terraform?" }, a: { en: "It buys simplicity and no state corruption, locking or secrets-in-state problems; drift is always measured against the real Azure. It costs you the knowledge of what the template <i>used</i> to manage: removing a resource from the file doesn't delete it (unless you use Complete mode or deployment stacks), and refactors like renames can't be expressed with a 'moved' block. Deployment stacks close much of that gap by tracking managed resources in Azure itself.", he: "זה נותן פשטות ובלי בעיות של state פגום, נעילות או סודות בתוך ה-state; drift תמיד נמדד מול Azure האמיתי. זה עולה בזה שאין זיכרון של מה שה-template <i>היה</i> מנהל: הסרת resource מהקובץ לא מוחקת אותו (אלא אם משתמשים ב-Complete mode או ב-deployment stacks), ושינויים כמו rename אי אפשר לבטא עם בלוק 'moved'. ה-deployment stacks סוגרים חלק גדול מהפער כי הם עוקבים אחרי ה-resources המנוהלים ב-Azure עצמו." } }
    ],
    solution: [
      "az account show", "az login", "az account show",
      "az group create -n rg-shop-dev -l westeurope",
      "az bicep build --file main.bicep", "cat main.json",
      { edit: DIR + "/main.bicep", replace: [["@description('Name of the storage account')", "param location string = resourceGroup().location\n\n@description('Name of the storage account')"], ["location: 'westeurope'", "location: location"]] },
      "az bicep build --file main.bicep",
      "az deployment group validate -g rg-shop-dev -f main.bicep",
      { edit: DIR + "/main.bicep", replace: [["param storageName string = 'stShopImagesDev'", "param storageName string = 'stshop${uniqueString(resourceGroup().id)}'"]] },
      "az deployment group validate -g rg-shop-dev -f main.bicep",
      "az deployment group what-if -g rg-shop-dev -f main.bicep",
      "az deployment group create -g rg-shop-dev -f main.bicep",
      "az resource list -g rg-shop-dev -o table",
      "az deployment group show -g rg-shop-dev -n main --query properties.outputs",
      "az deployment group what-if -g rg-shop-dev -f main.bicep -p skuName=Standard_GRS",
      "az deployment group create -g rg-shop-dev -f main.bicep -p skuName=Standard_GRS -o none",
      { answer: "twice" }
    ]
  });

  // ======================================================================
  // 2. Mid: parameters and environments, and a deployment that fails at runtime
  // ======================================================================
  const MAIN2 = `@description('Environment name')
@allowed([
  'dev'
  'staging'
  'prod'
])
param env string

@description('Short app name, used in every resource name')
@minLength(3)
@maxLength(8)
param appName string = 'shop'

param location string = resourceGroup().location

@secure()
@description('SQL admin password. Comes from Key Vault, never from a file in Git.')
param sqlAdminPassword string

var planSku = {
  dev: 'B1'
  staging: 'S1'
  prod: 'P1v3'
}

resource st 'Microsoft.Storage/storageAccounts@2023-05-01' = {
  name: 'st\${appName}\${env}'
  location: location
  sku: {
    name: env == 'prod' ? 'Standard_GRS' : 'Standard_LRS'
  }
  kind: 'StorageV2'
  properties: {
    minimumTlsVersion: 'TLS1_2'
    allowBlobPublicAccess: false
  }
}

resource plan 'Microsoft.Web/serverfarms@2023-12-01' = {
  name: 'plan-\${appName}-\${env}'
  location: location
  sku: {
    name: planSku[env]
  }
  kind: 'linux'
  properties: {
    reserved: true
  }
}

resource sql 'Microsoft.Sql/servers@2023-08-01-preview' = {
  name: 'sql-\${appName}-\${env}'
  location: location
  properties: {
    administratorLogin: 'sqladmin'
    administratorLoginPassword: sqlAdminPassword
    minimalTlsVersion: '1.2'
  }
}

output storageName string = st.name
output planName string = plan.name
`;
  const DEV_PARAMS = `using './main.bicep'

param env = 'dev'
param sqlAdminPassword = az.getSecret('${SUB}', 'rg-shop-shared', 'kv-shop-dev', 'sql-admin-password')
`;
  const PROD_JSON = `{
  "$schema": "https://schema.management.azure.com/schemas/2019-04-01/deploymentParameters.json#",
  "contentVersion": "1.0.0.0",
  "parameters": {
    "env": {
      "value": "production"
    },
    "sqlAdminPassword": {
      "reference": {
        "keyVault": {
          "id": "/subscriptions/${SUB}/resourceGroups/rg-shop-shared/providers/Microsoft.KeyVault/vaults/kv-shop-prod"
        },
        "secretName": "sql-admin-password"
      }
    }
  }
}
`;
  const vault = (E, W, rg, name, forTemplates) => E.arm.put(W, rg, "Microsoft.KeyVault/vaults", name, { location: "westeurope", properties: { tenantId: "3e9b0c51-8d2a-4f6b-b1c7-9a4e2d6f8b30", sku: { family: "A", name: "standard" }, enableRbacAuthorization: true, enabledForTemplateDeployment: !!forTemplates, enableSoftDelete: true, softDeleteRetentionInDays: 90 } }, "2023-07-01");
  const prodFailed = (Q) => Q.arm.fails("rg-shop-prod").find(f => f.code === "StorageAccountAlreadyTaken");
  I.labs.push({
    id: "bicep-params-environments", topic: "bicep", level: 2, icon: "💪", minutes: 30,
    title: { en: "One template, many environments: .bicepparam, @secure and a failed deployment", he: "template אחד, הרבה סביבות: bicepparam, @secure ו-deployment שנכשל" },
    brief: {
      en: "The shop's template (<code>main.bicep</code>: storage, an App Service plan and a SQL server) runs fine in dev with <code>dev.bicepparam</code>. Now it has to go to <b>prod</b>. The only prod parameters are an old <code>prod.parameters.json</code> from the ARM days. Your mission: get a clean prod deployment, keep the SQL password out of Git and out of the deployment history, and when the deployment fails (it will), find the real error yourself.",
      he: "ה-template של החנות (<code>main.bicep</code>: storage, App Service plan ו-SQL server) רץ טוב ב-dev עם <code>dev.bicepparam</code>. עכשיו הוא צריך לעלות ל-<b>prod</b>. ה-parameters היחידים של prod הם <code>prod.parameters.json</code> ישן מימי ה-ARM. המשימה שלך: להגיע ל-deployment נקי ב-prod, לשמור את סיסמת ה-SQL מחוץ ל-Git ומחוץ להיסטוריית ה-deployments, וכשה-deployment נכשל (הוא ייכשל), למצוא בעצמך את השגיאה האמיתית."
    },
    lessons: ["bicep-deep", "arm-templates-deep", "azure-key-vault"],
    commands: ["cat main.bicep dev.bicepparam prod.parameters.json", "az deployment group create -g <rg> -f main.bicep -p dev.bicepparam", "az deployment group validate -g <rg> -f main.bicep -p @prod.parameters.json", "nano prod.bicepparam", "az bicep build-params --file prod.bicepparam", "az keyvault show -n <vault>", "az keyvault update -n <vault> --enabled-for-template-deployment true", "az deployment group create -g <rg> -p prod.bicepparam", "az deployment operation group list -g <rg> -n main [--query ...]", "az deployment group show -g <rg> -n main --query properties.parameters", "az resource list -g <rg> -o table"],
    view: [],
    editable: [DIR + "/main.bicep", DIR + "/dev.bicepparam", DIR + "/prod.parameters.json", DIR + "/prod.bicepparam"],
    setup(W, E) {
      const A = E.arm; A.init(W, { subName: "sub-shop", taken: ["stshopprod"] });
      ["rg-shop-dev", "rg-shop-prod", "rg-shop-shared"].forEach(g => A.addGroup(W, g, "westeurope"));
      vault(E, W, "rg-shop-shared", "kv-shop-dev", true); vault(E, W, "rg-shop-shared", "kv-shop-prod", false);
      A.secret(W, "kv-shop-dev", "sql-admin-password", "Dev-only-Pa55!"); A.secret(W, "kv-shop-prod", "sql-admin-password", "x9#Lq2!vRt7@pZ4m");
      workdir(W, E, { "main.bicep": MAIN2, "dev.bicepparam": DEV_PARAMS, "prod.parameters.json": PROD_JSON });
    },
    tasks: [
      { id: "dev", t: { en: "Read <code>main.bicep</code> and <code>dev.bicepparam</code>, then deploy dev into <code>rg-shop-dev</code>.", he: "קרא את <code>main.bicep</code> ואת <code>dev.bicepparam</code>, ואז תעשה deploy ל-dev לתוך <code>rg-shop-dev</code>." },
        why: { en: "A <code>.bicepparam</code> file starts with <code>using './main.bicep'</code>, so it's tied to its template and type-checked against it. The password never appears: <code>az.getSecret()</code> tells ARM to read it from Key Vault <b>during</b> the deployment.", he: "קובץ <code>.bicepparam</code> מתחיל ב-<code>using './main.bicep'</code>, אז הוא קשור ל-template שלו ונבדק מולו בטיפוסים. הסיסמה אף פעם לא מופיעה: <code>az.getSecret()</code> אומר ל-ARM לקרוא אותה מ-Key Vault <b>בזמן</b> ה-deployment." },
        hints: [{ en: "<code>az deployment group create</code> with <code>-g</code>, <code>-f</code> and <code>-p &lt;file&gt;.bicepparam</code>.", he: "<code>az deployment group create</code> עם <code>-g</code>, <code>-f</code> ו-<code>-p &lt;file&gt;.bicepparam</code>." }, { en: "<code>az deployment group create -g rg-shop-dev -f main.bicep -p dev.bicepparam</code>", he: "<code>az deployment group create -g rg-shop-dev -f main.bicep -p dev.bicepparam</code>" }],
        check: (Q) => (Q.arm.dep("rg-shop-dev", "main") || {}).state === "Succeeded" },
      { id: "legacy", t: { en: "Validate prod with the old file: <code>-p @prod.parameters.json</code> into <code>rg-shop-prod</code>. Read the error: which parameter, and which <b>line</b> does it point to?", he: "תריץ validate ל-prod עם הקובץ הישן: <code>-p @prod.parameters.json</code> לתוך <code>rg-shop-prod</code>. קרא את השגיאה: איזה parameter, ולאיזו <b>שורה</b> היא מפנה?" },
        why: { en: "<b>InvalidTemplate</b>: <code>production</code> isn't in <code>@allowed</code> (<code>dev</code>, <code>staging</code>, <code>prod</code>). The <code>lineNumber</code> points into the compiled <b>ARM JSON</b>, not your Bicep: run <code>az bicep build --file main.bicep</code> and open <code>main.json</code> at that line to see <code>allowedValues</code>. A JSON parameter file is only checked by Azure, at deploy time.", he: "<b>InvalidTemplate</b>: <code>production</code> לא נמצא ב-<code>@allowed</code> (<code>dev</code>, <code>staging</code>, <code>prod</code>). ה-<code>lineNumber</code> מפנה ל-<b>ARM JSON</b> המקומפל, לא ל-Bicep שלך: הרץ <code>az bicep build --file main.bicep</code> ופתח את <code>main.json</code> בשורה הזאת כדי לראות את <code>allowedValues</code>. קובץ parameters ב-JSON נבדק רק על ידי Azure, בזמן ה-deploy." },
        hints: [{ en: "The <code>@</code> before a JSON file name means \"read this file\" in az.", he: "ה-<code>@</code> לפני שם קובץ JSON אומר ל-az \"תקרא את הקובץ הזה\"." }, { en: "<code>az deployment group validate -g rg-shop-prod -f main.bicep -p @prod.parameters.json</code>", he: "<code>az deployment group validate -g rg-shop-prod -f main.bicep -p @prod.parameters.json</code>" }],
        check: (Q) => Q.arm.failedCmd(/deployment group validate\b.*prod\.parameters\.json/) },
      { id: "bicepparam", t: { en: "Replace the JSON file with a new <code>prod.bicepparam</code>: <code>using './main.bicep'</code>, <code>env = 'prod'</code>, and the password from <code>kv-shop-prod</code> (secret <code>sql-admin-password</code>, group <code>rg-shop-shared</code>) with <code>az.getSecret()</code>. Copy the shape of <code>dev.bicepparam</code>.", he: "תחליף את קובץ ה-JSON ב-<code>prod.bicepparam</code> חדש: <code>using './main.bicep'</code>, <code>env = 'prod'</code>, והסיסמה מ-<code>kv-shop-prod</code> (secret בשם <code>sql-admin-password</code>, ב-group <code>rg-shop-shared</code>) עם <code>az.getSecret()</code>. תעתיק את המבנה של <code>dev.bicepparam</code>." },
        why: { en: "Try writing <code>env = 'production'</code> in it and run <code>az bicep build-params --file prod.bicepparam</code>: the Bicep compiler rejects it on your laptop (<b>BCP033</b>), before Azure is ever called. That's the main win of <code>.bicepparam</code> over JSON: typos die at compile time.", he: "נסה לכתוב בו <code>env = 'production'</code> ולהריץ <code>az bicep build-params --file prod.bicepparam</code>: הקומפיילר של Bicep דוחה את זה על הלפטופ שלך (<b>BCP033</b>), עוד לפני שפונים ל-Azure. זה היתרון המרכזי של <code>.bicepparam</code> על JSON: שגיאות הקלדה מתות בזמן הקומפילציה." },
        hints: [{ en: "<code>cp dev.bicepparam prod.bicepparam</code>, then <code>nano prod.bicepparam</code> and change the env and the vault name.", he: "<code>cp dev.bicepparam prod.bicepparam</code>, ואז <code>nano prod.bicepparam</code> ושנה את ה-env ואת שם ה-vault." }, { en: "Three lines: <code>using './main.bicep'</code>, <code>param env = 'prod'</code>, <code>param sqlAdminPassword = az.getSecret('" + SUB + "', 'rg-shop-shared', 'kv-shop-prod', 'sql-admin-password')</code>", he: "שלוש שורות: <code>using './main.bicep'</code>, <code>param env = 'prod'</code>, <code>param sqlAdminPassword = az.getSecret('" + SUB + "', 'rg-shop-shared', 'kv-shop-prod', 'sql-admin-password')</code>" }],
        check: (Q) => { if (Q.file(DIR + "/prod.bicepparam") == null) return false; const P = Q.arm.compileParams(DIR + "/prod.bicepparam"); if (P.errors.length) return false; const env = P.decls.find(d => d.kind === "param" && d.name === "env"), pw = P.decls.find(d => d.kind === "param" && d.name === "sqlAdminPassword"); return !!env && env.value.k === "str" && env.value.parts.join("") === "prod" && !!pw && pw.value.k === "call" && pw.value.fn === "getSecret" && /kv-shop-prod/.test(Q.file(DIR + "/prod.bicepparam")); } },
      { id: "kv", t: { en: "Validate prod with <code>-p prod.bicepparam</code>. The Key Vault refuses: find out why with <code>az keyvault show</code>, fix the vault, and validate again until it passes.", he: "תריץ validate ל-prod עם <code>-p prod.bicepparam</code>. ה-Key Vault מסרב: תבין למה עם <code>az keyvault show</code>, תתקן את ה-vault, ותריץ validate שוב עד שהוא עובר." },
        why: { en: "For ARM to read a secret during a deployment, the vault needs <code>enabledForTemplateDeployment: true</code>, and the person deploying needs the <code>Microsoft.KeyVault/vaults/deploy/action</code> permission on it. The dev vault had the flag; the prod vault didn't. The secret value still never leaves Azure: it goes from Key Vault straight to the resource provider.", he: "כדי ש-ARM יוכל לקרוא secret בזמן deployment, ה-vault צריך <code>enabledForTemplateDeployment: true</code>, ומי שעושה deploy צריך עליו את ההרשאה <code>Microsoft.KeyVault/vaults/deploy/action</code>. ל-vault של dev היה את הדגל; ל-vault של prod לא. ערך ה-secret עדיין אף פעם לא יוצא מ-Azure: הוא עובר מ-Key Vault ישר ל-resource provider." },
        hints: [{ en: "<code>az keyvault show -n kv-shop-prod --query properties</code>: compare it with <code>kv-shop-dev</code>.", he: "<code>az keyvault show -n kv-shop-prod --query properties</code>: תשווה ל-<code>kv-shop-dev</code>." }, { en: "<code>az keyvault update -n kv-shop-prod --enabled-for-template-deployment true</code>, then <code>az deployment group validate -g rg-shop-prod -p prod.bicepparam</code>", he: "<code>az keyvault update -n kv-shop-prod --enabled-for-template-deployment true</code>, ואז <code>az deployment group validate -g rg-shop-prod -p prod.bicepparam</code>" }],
        check: (Q) => { const v = Q.arm.vault("kv-shop-prod"); return !!v && v.cfg.properties.enabledForTemplateDeployment === true && Q.arm.ok(/deployment group validate\b.*prod\.bicepparam/); } },
      { id: "fail", t: { en: "Validate passed, so deploy prod for real into <code>rg-shop-prod</code>. What happens?", he: "validate עבר, אז תעשה deploy אמיתי ל-prod לתוך <code>rg-shop-prod</code>. מה קורה?" },
        why: { en: "<b>DeploymentFailed</b>, even though validate passed. Validate checks the rules; it can't know that the name <code>stshopprod</code> is already used by <b>another</b> Azure customer, because storage names are global. The top-level error never says which resource broke: it tells you to list the operations.", he: "התוצאה: <b>DeploymentFailed</b>, למרות ש-validate עבר. validate בודק חוקים; הוא לא יכול לדעת שהשם <code>stshopprod</code> כבר בשימוש אצל לקוח Azure <b>אחר</b>, כי שמות storage הם גלובליים. השגיאה הראשית אף פעם לא אומרת איזה resource נשבר: היא אומרת לך לעבור על ה-operations." },
        hints: [{ en: "Same command as validate, with <code>create</code>.", he: "אותה פקודה כמו validate, עם <code>create</code>." }, { en: "<code>az deployment group create -g rg-shop-prod -p prod.bicepparam</code>", he: "<code>az deployment group create -g rg-shop-prod -p prod.bicepparam</code>" }],
        check: (Q) => !!prodFailed(Q) },
      { id: "ops", t: { en: "Find the real error: list the deployment's <b>operations</b> and find the one that failed. Bonus: filter it with <code>--query</code>.", he: "מצא את השגיאה האמיתית: הצג את ה-<b>operations</b> של ה-deployment ומצא את זו שנכשלה. בונוס: סנן עם <code>--query</code>." },
        why: { en: "One operation per resource. The failed one says <code>StorageAccountAlreadyTaken</code> on <code>stshopprod</code>. The filter <code>[?properties.provisioningState=='Failed'].properties.statusMessage.error</code> is worth memorizing: on a deployment with 40 resources it's the only way to find the needle.", he: "operation אחת לכל resource. זו שנכשלה אומרת <code>StorageAccountAlreadyTaken</code> על <code>stshopprod</code>. כדאי לזכור בעל פה את הסינון <code>[?properties.provisioningState=='Failed'].properties.statusMessage.error</code>: ב-deployment עם 40 resources זו הדרך היחידה למצוא את המחט." },
        hints: [{ en: "<code>az deployment operation group list</code> takes the group and the deployment name (<code>main</code>).", he: "<code>az deployment operation group list</code> מקבל את ה-group ואת שם ה-deployment (<code>main</code>)." }, { en: "<code>az deployment operation group list -g rg-shop-prod -n main --query \"[?properties.provisioningState=='Failed'].properties.statusMessage.error\"</code>", he: "<code>az deployment operation group list -g rg-shop-prod -n main --query \"[?properties.provisioningState=='Failed'].properties.statusMessage.error\"</code>" }],
        check: (Q) => { const f = prodFailed(Q); return !!f && Q.arm.W.log.some(l => l.code === 0 && l.at >= f.at && /deployment operation group list/.test(l.line) && /rg-shop-prod/.test(l.line)); } },
      { id: "partial", t: { en: "Decide: the deployment failed. What is in <code>rg-shop-prod</code> right now? (Check with <code>az resource list -g rg-shop-prod -o table</code>.)", he: "החלט: ה-deployment נכשל. מה יש עכשיו ב-<code>rg-shop-prod</code>? (תבדוק עם <code>az resource list -g rg-shop-prod -o table</code>.)" },
        ask: {
          q: { en: "After a DeploymentFailed caused by one resource:", he: "אחרי DeploymentFailed שנגרם על ידי resource אחד:" },
          options: [
            { en: "Nothing: ARM rolls back the whole deployment like a database transaction", he: "כלום: ARM מחזיר את כל ה-deployment אחורה כמו טרנזקציה בבסיס נתונים" },
            { en: "The resources that succeeded (the plan and the SQL server) stay; only the storage account is missing", he: "ה-resources שהצליחו (ה-plan וה-SQL server) נשארים; רק ה-storage account חסר" },
            { en: "Everything, including a half-created storage account in a Failed state", he: "הכול, כולל storage account חצי-נוצר במצב Failed" }
          ],
          answer: 1,
          why: [{ en: "ARM has no transactions. Independent resources deploy in parallel and the ones that succeeded stay. (There's an opt-in <code>--rollback-on-error</code> that redeploys the last successful deployment, which is not the same thing.)", he: "ל-ARM אין טרנזקציות. resources בלתי תלויים עולים במקביל ואלה שהצליחו נשארים. (יש אופציה <code>--rollback-on-error</code> שעושה deploy מחדש ל-deployment המוצלח האחרון, וזה לא אותו דבר.)" }, null, { en: "The storage PUT was rejected before anything was created: the name was taken, so no account exists for you.", he: "ה-PUT של ה-storage נדחה לפני שמשהו נוצר: השם היה תפוס, אז אין לך account בכלל." }],
          explain: { en: "Right. A failed deployment leaves a partial state, and the fix is to redeploy the corrected template: it's idempotent, so the existing resources come back as no change.", he: "נכון. deployment שנכשל משאיר מצב חלקי, והתיקון הוא deploy מחדש של ה-template המתוקן: הוא idempotent, אז ה-resources שכבר קיימים יחזרו בלי שינוי." }
        },
        hints: [{ en: "Look at the operations again: which ones say Succeeded?", he: "תסתכל שוב ב-operations: אילו מהן אומרות Succeeded?" }] },
      { id: "fix", t: { en: "Fix the storage name in <code>main.bicep</code> so it's globally unique and never longer than 24 characters, then deploy prod again.", he: "תקן את שם ה-storage ב-<code>main.bicep</code> כך שיהיה ייחודי גלובלית ולעולם לא ארוך מ-24 תווים, ואז תעשה deploy ל-prod שוב." },
        why: { en: "<code>uniqueString(resourceGroup().id)</code> adds 13 characters, and <code>appName</code> may be up to 8, so <code>'st' + 8 + 'staging' + 13</code> = 30: too long. Wrapping the name in <code>take(..., 24)</code> keeps it legal for every allowed input. Note the cost: dev's account will get a <b>new</b> name on its next deploy, and the old <code>stshopdev</code> stays behind. Renaming a resource in IaC is really delete-and-create.", he: "<code>uniqueString(resourceGroup().id)</code> מוסיף 13 תווים, ו-<code>appName</code> יכול להגיע עד 8, אז <code>'st' + 8 + 'staging' + 13</code> = 30: ארוך מדי. עטיפת השם ב-<code>take(..., 24)</code> שומרת אותו חוקי לכל קלט מותר. שים לב למחיר: ה-account של dev יקבל שם <b>חדש</b> ב-deploy הבא שלו, ו-<code>stshopdev</code> הישן יישאר מאחור. שינוי שם של resource ב-IaC הוא בעצם מחיקה ויצירה." },
        hints: [{ en: "Change the <code>name:</code> line of <code>resource st</code>. <code>take(string, n)</code> cuts a string to n characters.", he: "שנה את שורת ה-<code>name:</code> של <code>resource st</code>. <code>take(string, n)</code> חותך מחרוזת ל-n תווים." }, { en: "<code>name: take('st${appName}${env}${uniqueString(resourceGroup().id)}', 24)</code>, then <code>az deployment group create -g rg-shop-prod -p prod.bicepparam</code>", he: "<code>name: take('st${appName}${env}${uniqueString(resourceGroup().id)}', 24)</code>, ואז <code>az deployment group create -g rg-shop-prod -p prod.bicepparam</code>" }],
        check: (Q) => { const s = storage(Q, "rg-shop-prod"); return !!s && (Q.arm.dep("rg-shop-prod", "main") || {}).state === "Succeeded"; } },
      { id: "history", t: { en: "Security review: prove that the SQL password is not stored in the deployment history. Query the prod deployment's <b>parameters</b>.", he: "סקירת אבטחה: תוכיח שסיסמת ה-SQL לא שמורה בהיסטוריית ה-deployments. תשאל את ה-<b>parameters</b> של ה-deployment של prod." },
        why: { en: "<code>sqlAdminPassword</code> shows only <code>\"type\": \"SecureString\"</code>, with no value. That's what <code>@secure()</code> buys: ARM doesn't log the value, return it from GET, or show it in what-if. Without <code>@secure()</code>, anyone with Reader on the resource group could read the password from the deployment history.", he: "<code>sqlAdminPassword</code> מופיע רק עם <code>\"type\": \"SecureString\"</code>, בלי ערך. זה מה ש-<code>@secure()</code> נותן: ARM לא שומר את הערך בלוג, לא מחזיר אותו ב-GET ולא מראה אותו ב-what-if. בלי <code>@secure()</code>, כל מי שיש לו Reader על ה-resource group היה יכול לקרוא את הסיסמה מהיסטוריית ה-deployments." },
        hints: [{ en: "<code>az deployment group show</code> with <code>--query properties.parameters</code>.", he: "<code>az deployment group show</code> עם <code>--query properties.parameters</code>." }, { en: "<code>az deployment group show -g rg-shop-prod -n main --query properties.parameters</code>", he: "<code>az deployment group show -g rg-shop-prod -n main --query properties.parameters</code>" }],
        check: (Q) => Q.arm.W.log.some(l => l.code === 0 && /deployment group show\b/.test(l.line) && /rg-shop-prod/.test(l.line) && /properties\.parameters/.test(l.line)) },
      { id: "secrets", t: { en: "Decide: a teammate asks why not just put the prod password in <code>prod.bicepparam</code>, since the repo is private.", he: "החלט: חבר צוות שואל למה לא פשוט לשים את סיסמת prod ב-<code>prod.bicepparam</code>, הרי ה-repo פרטי." },
        ask: {
          q: { en: "The best answer:", he: "התשובה הכי טובה:" },
          options: [
            { en: "It's fine if the parameter is marked @secure()", he: "זה בסדר אם ה-parameter מסומן ב-@secure()" },
            { en: "Git keeps it forever in history and in every clone and CI cache; the secret belongs in Key Vault, referenced by name, so rotation is one place and access is audited", he: "Git שומר אותו לנצח בהיסטוריה ובכל clone ו-cache של CI; ה-secret שייך ל-Key Vault, עם הפניה לפי שם, כך ש-rotation קורה במקום אחד והגישה מתועדת" },
            { en: "Bicep refuses to compile a file with a password in it", he: "Bicep מסרב לקמפל קובץ שיש בו סיסמה" }
          ],
          answer: 1,
          why: [{ en: "@secure() protects the value inside ARM. It does nothing for the copy sitting in your Git history.", he: "@secure() מגן על הערך בתוך ARM. הוא לא עושה כלום להעתק שיושב בהיסטוריה של Git." }, null, { en: "It compiles. The linter only warns about a hard-coded default on a @secure() param (secure-parameter-default).", he: "זה מתקמפל. ה-linter רק מזהיר (בכלל secure-parameter-default) כש-parameter עם @secure() מקבל ברירת מחדל קשיחה." }],
          explain: { en: "Right. A private repo is still read by every developer, every CI runner and every backup. Key Vault plus <code>az.getSecret()</code> keeps one copy, with RBAC, audit logs and rotation.", he: "נכון. repo פרטי עדיין נקרא על ידי כל מפתח, כל runner של CI וכל גיבוי. Key Vault ביחד עם <code>az.getSecret()</code> שומר עותק אחד, עם RBAC, audit logs ו-rotation." }
        },
        hints: [{ en: "Where does a value committed to Git end up, and for how long?", he: "לאן מגיע ערך שעשו לו commit ל-Git, ולכמה זמן?" }] }
    ],
    tips: [
      { en: "With a <code>.bicepparam</code> you can drop <code>-f</code>: <code>az deployment group create -g rg-shop-prod -p prod.bicepparam</code> finds the template through its <code>using</code> line.", he: "עם <code>.bicepparam</code> אפשר לוותר על <code>-f</code>: <code>az deployment group create -g rg-shop-prod -p prod.bicepparam</code> מוצא את ה-template דרך שורת ה-<code>using</code> שלו." },
      { en: "<code>az bicep build-params --file prod.bicepparam</code> type-checks a parameter file locally, with no Azure call. Put it in CI next to <code>az bicep lint</code>.", he: "<code>az bicep build-params --file prod.bicepparam</code> בודק טיפוסים בקובץ parameters מקומית, בלי לפנות ל-Azure. שים אותו ב-CI ליד <code>az bicep lint</code>." },
      { en: "Failed deployment? Go straight to the failed operation: <code>az deployment operation group list -g RG -n NAME --query \"[?properties.provisioningState=='Failed'].properties.statusMessage.error\"</code>", he: "deployment נכשל? לך ישר ל-operation שנכשלה: <code>az deployment operation group list -g RG -n NAME --query \"[?properties.provisioningState=='Failed'].properties.statusMessage.error\"</code>" },
      { en: "<code>-p</code> can repeat and the last value wins: <code>-p prod.bicepparam -p appName=shop2</code> overrides one value for a single run.", he: "<code>-p</code> יכול לחזור על עצמו והערך האחרון מנצח: <code>-p prod.bicepparam -p appName=shop2</code> דורס ערך אחד להרצה אחת." },
      { en: "Check a global name before you deploy: <code>az storage account check-name -n stshopprod</code>.", he: "תבדוק שם גלובלי לפני deploy: <code>az storage account check-name -n stshopprod</code>." }
    ],
    debrief: {
      en: "One template, one parameter file per environment. <code>.bicepparam</code> files are typed against their template, so a wrong value fails on your laptop instead of in Azure. Secrets stay in Key Vault and reach ARM through <code>az.getSecret()</code>, and <code>@secure()</code> keeps them out of the deployment history. You also met the gap between <b>validate</b> (rules) and a real deployment (the world): a globally taken name only fails at runtime, the error lives in the <b>operations</b>, and ARM never rolls back the parts that succeeded.",
      he: "template אחד, קובץ parameters אחד לכל סביבה. קבצי <code>.bicepparam</code> נבדקים בטיפוסים מול ה-template שלהם, אז ערך שגוי נכשל על הלפטופ שלך ולא ב-Azure. סודות נשארים ב-Key Vault ומגיעים ל-ARM דרך <code>az.getSecret()</code>, ו-<code>@secure()</code> שומר אותם מחוץ להיסטוריית ה-deployments. פגשת גם את הפער בין <b>validate</b> (חוקים) ל-deployment אמיתי (העולם): שם שתפוס גלובלית נכשל רק בזמן ריצה, השגיאה נמצאת ב-<b>operations</b>, ו-ARM אף פעם לא מחזיר אחורה את החלקים שהצליחו."
    },
    followups: [
      { level: 1, q: { en: "What does @secure() do on a Bicep parameter?", he: "מה @secure() עושה ל-parameter ב-Bicep?" }, a: { en: "It makes the parameter a securestring (or secureObject): ARM doesn't store its value in the deployment history, doesn't log it, and what-if doesn't print it. It doesn't encrypt anything in your files and doesn't stop you from passing it on the command line, where it may end up in shell history.", he: "הוא הופך את ה-parameter ל-securestring (או secureObject): ARM לא שומר את הערך בהיסטוריית ה-deployments, לא כותב אותו ללוג, ו-what-if לא מדפיס אותו. הוא לא מצפין כלום בקבצים שלך ולא מונע ממך להעביר אותו בשורת הפקודה, שם הוא עלול להישמר ב-history של ה-shell." } },
      { level: 2, q: { en: "Why did validate pass but the deployment fail?", he: "למה validate עבר אבל ה-deployment נכשל?" }, a: { en: "Validate is preflight: it checks the template, the parameter rules and per-type rules (name length and characters, SKUs, quotas). It can't check runtime facts such as a globally unique name owned by someone else, a policy with a deny effect evaluated on the real request, a dependency that fails, or capacity in the region. Those only show up as failed operations.", he: "validate הוא preflight: הוא בודק את ה-template, את החוקים של ה-parameters ואת החוקים לכל סוג (אורך ותווים בשם, SKUs, quotas). הוא לא יכול לבדוק עובדות של זמן ריצה כמו שם ייחודי גלובלית שמישהו אחר מחזיק, policy עם deny שנבדקת על הבקשה האמיתית, תלות שנכשלת, או קיבולת ב-region. אלה מופיעים רק כ-operations שנכשלו." } },
      { level: 3, q: { en: "How do you structure parameters for dev, staging and prod so they can't drift apart?", he: "איך בונים parameters ל-dev, staging ו-prod כך שהם לא יתרחקו זה מזה?" }, a: { en: "One template, with differences expressed as data: an env parameter with @allowed, maps like planSku[env] inside the template, and one small .bicepparam per environment that holds only what truly differs. Secrets come from Key Vault references, never files. CI runs build-params and what-if for every environment on every PR, so a change that breaks prod's parameters fails before merge.", he: "template אחד, וההבדלים מבוטאים כמידע: parameter של env עם @allowed, מפות כמו planSku[env] בתוך ה-template, ו-.bicepparam קטן לכל סביבה שמחזיק רק את מה שבאמת שונה. סודות מגיעים מהפניות ל-Key Vault, אף פעם לא מקבצים. ה-CI מריץ build-params ו-what-if לכל סביבה בכל PR, אז שינוי ששובר את ה-parameters של prod נכשל לפני ה-merge." } },
      { level: 4, q: { en: "ARM has no rollback. How do you design a safe prod rollout for a 40-resource template?", he: "ל-ARM אין rollback. איך מתכננים rollout בטוח ל-prod עבור template עם 40 resources?" }, a: { en: "Make every deployment re-runnable (idempotent, stable names), so the recovery from a partial failure is simply fixing and redeploying. Split by lifecycle into modules or separate deployments (network, data, app) so a bad app change can't touch data. Gate prod with what-if output reviewed in the PR, deploy the same commit to staging first, protect stateful resources with locks or deployment stacks' deny settings, and keep forward fixes small. --rollback-on-error only redeploys the last good deployment; it doesn't delete what the failed one created.", he: "לדאוג שכל deployment אפשר להריץ שוב (idempotent, שמות יציבים), כך שההתאוששות מכשל חלקי היא פשוט לתקן ולעשות deploy מחדש. לפצל לפי מחזור חיים ל-modules או ל-deployments נפרדים (רשת, data, אפליקציה) כך ששינוי רע באפליקציה לא יכול לגעת ב-data. לחסום את prod עם פלט what-if שנסקר ב-PR, לעשות deploy לאותו commit ב-staging קודם, להגן על resources עם state באמצעות locks או deny settings של deployment stacks, ולשמור על תיקונים קדימה קטנים. --rollback-on-error רק עושה deploy מחדש ל-deployment הטוב האחרון; הוא לא מוחק את מה שה-deployment שנכשל יצר." } }
    ],
    solution: [
      "cat main.bicep", "cat dev.bicepparam",
      "az deployment group create -g rg-shop-dev -f main.bicep -p dev.bicepparam -o none",
      "az deployment group validate -g rg-shop-prod -f main.bicep -p @prod.parameters.json",
      "cp dev.bicepparam prod.bicepparam",
      { edit: DIR + "/prod.bicepparam", replace: [["param env = 'dev'", "param env = 'production'"], ["kv-shop-dev", "kv-shop-prod"]] },
      "az bicep build-params --file prod.bicepparam",
      { edit: DIR + "/prod.bicepparam", replace: [["param env = 'production'", "param env = 'prod'"]] },
      "az deployment group validate -g rg-shop-prod -p prod.bicepparam",
      "az keyvault show -n kv-shop-prod --query properties",
      "az keyvault update -n kv-shop-prod --enabled-for-template-deployment true -o none",
      "az deployment group validate -g rg-shop-prod -p prod.bicepparam -o none",
      "az deployment group create -g rg-shop-prod -p prod.bicepparam",
      "az deployment operation group list -g rg-shop-prod -n main --query \"[?properties.provisioningState=='Failed'].properties.statusMessage.error\"",
      "az resource list -g rg-shop-prod -o table",
      { answer: "partial" },
      { edit: DIR + "/main.bicep", replace: [["name: 'st${appName}${env}'", "name: take('st${appName}${env}${uniqueString(resourceGroup().id)}', 24)"]] },
      "az deployment group create -g rg-shop-prod -p prod.bicepparam -o none",
      "az deployment group show -g rg-shop-prod -n main --query properties.parameters",
      { answer: "secrets" }
    ]
  });

  // ======================================================================
  // 3. Senior: what-if saved us (a module that would overwrite the shared VNet)
  // ======================================================================
  const APP_BASE = (o) => `param location string = resourceGroup().location
param env string = 'prod'

var storageName = 'stshop\${env}\${uniqueString(resourceGroup().id)}'

resource st 'Microsoft.Storage/storageAccounts@2023-05-01' = {
  name: storageName
  location: location
  sku: {
    name: 'Standard_GRS'
  }
  kind: 'StorageV2'
  properties: {
${o.pr ? `    minimumTlsVersion: 'TLS1_0'        // the legacy batch job still speaks TLS 1.0
    allowBlobPublicAccess: true        // so the CDN can read product images
` : `    minimumTlsVersion: 'TLS1_2'
    allowBlobPublicAccess: false
`}    supportsHttpsTrafficOnly: true
  }
}

resource plan 'Microsoft.Web/serverfarms@2023-12-01' = {
  name: 'plan-shop-\${env}'
  location: location
  sku: {
    name: 'P1v3'
  }
  kind: 'linux'
  properties: {
    reserved: true
  }
}
${o.pr ? `
// NEW: VNet integration, so the app can reach the private SQL endpoint
module network 'network.bicep' = {
  name: 'network'
  scope: resourceGroup('rg-network')
  params: {
    location: location
  }
}
` : ""}
resource app 'Microsoft.Web/sites@2023-12-01' = {
  name: 'app-shop-\${env}'
  location: location
  kind: 'app,linux'
  properties: {
    serverFarmId: plan.id
    httpsOnly: true
${o.pr ? `    virtualNetworkSubnetId: network.outputs.appSubnetId
    vnetRouteAllEnabled: true
` : ""}    siteConfig: {
      linuxFxVersion: 'NODE|20-lts'
      minTlsVersion: '1.2'
    }
  }
}
`;
  const NET = (all) => `// ${all ? "Owned by the network team. Deployed from the network repo." : "Copied from the network team's wiki page"}
param location string${all ? " = resourceGroup().location" : ""}

resource vnet 'Microsoft.Network/virtualNetworks@2024-05-01' = {
  name: 'vnet-shared'
  location: location
  properties: {
    addressSpace: {
      addressPrefixes: [
        '10.20.0.0/16'
      ]
    }
    subnets: [
      {
        name: 'snet-app'
        properties: {
          addressPrefix: '10.20.1.0/24'
          delegations: [
            {
              name: 'web'
              properties: {
                serviceName: 'Microsoft.Web/serverFarms'
              }
            }
          ]
        }
      }
${all ? `      {
        name: 'snet-data'
        properties: {
          addressPrefix: '10.20.2.0/24'
        }
      }
      {
        name: 'snet-pe'
        properties: {
          addressPrefix: '10.20.3.0/24'
          privateEndpointNetworkPolicies: 'Disabled'
        }
      }
` : ""}    ]
  }
}
${all ? "" : `
output appSubnetId string = '\${vnet.id}/subnets/snet-app'
`}`;
  const lastWhatIf = (Q, rg) => { const w = Q.arm.whatifs(x => x.rg === rg); return w[w.length - 1] || null; };
  const goodPlan = (Q) => { const p = Q.arm.plan(DIR + "/main.bicep", { rg: "rg-shop-prod" }); return p && p.plan ? p : null; };
  I.labs.push({
    id: "bicep-whatif-saved-us", topic: "bicep", level: 3, icon: "💪", minutes: 30,
    title: { en: "What-if saved us: review a teammate's change before it hits prod", he: "what-if הציל אותנו: לבדוק שינוי של חבר צוות לפני שהוא מגיע ל-prod" },
    brief: {
      en: "A backend engineer opened a PR: \"add VNet integration to app-shop-prod so it can reach the private SQL endpoint\". The diff looks small. To get the subnet id they copied the shared VNet's Bicep from the network team's wiki into <code>network.bicep</code> and deploy it as a module into <code>rg-network</code>. They also \"temporarily\" relaxed two storage settings. You're the reviewer. Your mission: run what-if, read it like a pro, and turn the PR into something safe to merge.",
      he: "מהנדס backend פתח PR: \"הוספת VNet integration ל-app-shop-prod כדי שיגיע ל-private endpoint של ה-SQL\". ה-diff נראה קטן. כדי להשיג את ה-id של ה-subnet, הוא העתיק את ה-Bicep של ה-VNet המשותף מהוויקי של צוות הרשת ל-<code>network.bicep</code>, ועושה לו deploy כ-module לתוך <code>rg-network</code>. הוא גם \"זמנית\" הקל שתי הגדרות של storage. אתה ה-reviewer. המשימה שלך: להריץ what-if, לקרוא אותו כמו מקצוען, ולהפוך את ה-PR למשהו שבטוח לעשות לו merge."
    },
    lessons: ["bicep-deep", "arm-templates-deep", "iac-side-by-side"],
    commands: ["cat main.bicep network.bicep", "az deployment group what-if -g rg-shop-prod -f main.bicep", "nano main.bicep", "az bicep build --file main.bicep", "az deployment group create -g rg-shop-prod -f main.bicep -c", "az network vnet subnet list -g rg-network --vnet-name vnet-shared -o table", "az resource list -g rg-network -o table"],
    view: [],
    editable: [DIR + "/main.bicep", DIR + "/network.bicep"],
    setup(W, E) {
      const A = E.arm; A.init(W, { subName: "sub-shop-prod" });
      ["rg-shop-prod", "rg-network"].forEach(g => A.addGroup(W, g, "westeurope"));
      const h = E.host(W); h.dirs.push(DIR);
      E.write(W, "/tmp/net.bicep", NET(true)); E.write(W, "/tmp/app.bicep", APP_BASE({ pr: false }));
      A.deploy(W, { rg: "rg-network", file: "/tmp/net.bicep", name: "vnet-shared", ts: "2026-09-14T11:02:51Z" });
      A.deploy(W, { rg: "rg-shop-prod", file: "/tmp/app.bicep", name: "main", ts: "2026-12-16T15:20:09Z" });
      delete h.fs["/tmp/net.bicep"]; delete h.fs["/tmp/app.bicep"];
      workdir(W, E, { "main.bicep": APP_BASE({ pr: true }), "network.bicep": NET(false) });
    },
    tasks: [
      { id: "whatif", t: { en: "Run what-if for the PR's <code>main.bicep</code> against <code>rg-shop-prod</code>. Read every scope, not just the first one.", he: "תריץ what-if ל-<code>main.bicep</code> של ה-PR מול <code>rg-shop-prod</code>. קרא כל scope, לא רק את הראשון." },
        why: { en: "There are two scopes: <code>rg-shop-prod</code> and, because of the module, <code>rg-network</code>. In the second one, <code>vnet-shared</code> is <b>~ Modify</b> with <code>- 1</code> and <code>- 2</code> under <code>properties.subnets</code>: a VNet's subnets are a property of the VNet, and a PUT with one subnet means \"the VNet has exactly one subnet\". ARM would delete <code>snet-data</code> and <code>snet-pe</code>, or fail halfway if they're in use.", he: "יש שני scopes: <code>rg-shop-prod</code> וגם, בגלל ה-module, <code>rg-network</code>. בשני, <code>vnet-shared</code> מסומן <b>~ Modify</b> עם <code>- 1</code> ו-<code>- 2</code> מתחת ל-<code>properties.subnets</code>: ה-subnets של VNet הם property של ה-VNet, ו-PUT עם subnet אחד אומר \"ל-VNet יש בדיוק subnet אחד\". ARM היה מוחק את <code>snet-data</code> ואת <code>snet-pe</code>, או נכשל באמצע אם הם בשימוש." },
        hints: [{ en: "<code>az deployment group what-if</code> with <code>-g</code> and <code>-f</code>.", he: "<code>az deployment group what-if</code> עם <code>-g</code> ו-<code>-f</code>." }, { en: "<code>az deployment group what-if -g rg-shop-prod -f main.bicep</code>", he: "<code>az deployment group what-if -g rg-shop-prod -f main.bicep</code>" }],
        check: (Q) => Q.arm.whatifs(w => w.rg === "rg-shop-prod" && w.changes.some(c => c.op === "~" && /virtualNetworks$/i.test(c.type))).length > 0 },
      { id: "verdict", t: { en: "Decide: what in this what-if must block the PR?", he: "החלט: מה ב-what-if הזה חייב לחסום את ה-PR?" },
        ask: {
          q: { en: "Which changes block the merge?", he: "אילו שינויים חוסמים את ה-merge?" },
          options: [
            { en: "Only the app's ~ Modify: adding virtualNetworkSubnetId restarts the app", he: "רק ה-~ Modify של האפליקציה: הוספת virtualNetworkSubnetId עושה restart לאפליקציה" },
            { en: "The shared VNet losing two subnets, and the storage account going public with TLS 1.0", he: "ה-VNet המשותף שמאבד שני subnets, וה-storage account שהופך לציבורי עם TLS 1.0" },
            { en: "Nothing: what-if is often noisy, so the - lines are probably false positives", he: "כלום: what-if הרבה פעמים רועש, אז כנראה ששורות ה-- הן false positives ולא שינוי אמיתי" }
          ],
          answer: 1,
          why: [{ en: "That change is the point of the PR, and it's expected. The danger is elsewhere.", he: "השינוי הזה הוא כל המטרה של ה-PR, והוא צפוי. הסכנה נמצאת במקום אחר." }, null, { en: "Noise exists (read-only properties, defaults), but array items being removed from a resource you don't own is exactly the signal you're here for.", he: "רעש קיים (properties לקריאה בלבד, ברירות מחדל), אבל פריטים שנמחקים ממערך של resource שאינו שלך זה בדיוק הסיגנל שבשבילו אתה כאן." }],
          explain: { en: "Right. One change breaks another team's network; the other two (<code>allowBlobPublicAccess: true</code>, <code>minimumTlsVersion: TLS1_0</code>) quietly undo security controls. Neither was in the PR description.", he: "נכון. שינוי אחד שובר את הרשת של צוות אחר; שני האחרים (<code>allowBlobPublicAccess: true</code>, <code>minimumTlsVersion: TLS1_0</code>) מבטלים בשקט בקרות אבטחה. אף אחד מהם לא הופיע בתיאור של ה-PR." }
        },
        hints: [{ en: "Look for <b>-</b> lines and for security properties in the <b>~</b> blocks.", he: "חפש שורות <b>-</b> ו-properties של אבטחה בבלוקים של <b>~</b>." }] },
      { id: "storage", t: { en: "Revert the storage regression in <code>main.bicep</code>: <code>minimumTlsVersion: 'TLS1_2'</code> and <code>allowBlobPublicAccess: false</code>.", he: "תחזיר את הרגרסיה של ה-storage ב-<code>main.bicep</code>: <code>minimumTlsVersion: 'TLS1_2'</code> ו-<code>allowBlobPublicAccess: false</code>." },
        why: { en: "The real fix for the CDN is a private origin or a SAS-scoped container, not a public account, and the batch job needs a TLS upgrade ticket, not a weaker storage account. Say so in the review: \"temporary\" security exceptions in IaC become permanent because the next deploy keeps re-applying them.", he: "התיקון האמיתי ל-CDN הוא origin פרטי או container עם SAS מוגבל, לא account ציבורי, וה-batch job צריך טיקט לשדרוג TLS, לא storage account חלש יותר. תכתוב את זה ב-review: חריגות אבטחה \"זמניות\" ב-IaC הופכות לקבועות, כי כל deploy הבא ממשיך להחיל אותן." },
        hints: [{ en: "<code>nano main.bicep</code>: two lines inside <code>resource st</code> → <code>properties</code>.", he: "<code>nano main.bicep</code>: שתי שורות בתוך <code>resource st</code>, תחת <code>properties</code>." }, { en: "Set <code>minimumTlsVersion: 'TLS1_2'</code> and <code>allowBlobPublicAccess: false</code>, and save.", he: "תגדיר <code>minimumTlsVersion: 'TLS1_2'</code> ו-<code>allowBlobPublicAccess: false</code>, ותשמור." }],
        check: (Q) => { const p = goodPlan(Q); const st = p && p.plan.find(x => /storageAccounts$/i.test(x.type)); return !!st && st.cfg.properties.minimumTlsVersion === "TLS1_2" && st.cfg.properties.allowBlobPublicAccess === false; } },
      { id: "existing", t: { en: "Stop deploying a resource you don't own. Remove the <code>network</code> module and reference the VNet with <code>existing</code> (scope <code>resourceGroup('rg-network')</code>), plus its <code>snet-app</code> subnet as an <code>existing</code> child (<code>parent: vnet</code>). Point the app at the subnet's <code>.id</code>.", he: "תפסיק לעשות deploy ל-resource שאינו שלך. תסיר את ה-module בשם <code>network</code> ותפנה ל-VNet עם <code>existing</code> (scope של <code>resourceGroup('rg-network')</code>), וגם ל-subnet בשם <code>snet-app</code> כ-child עם <code>existing</code> (<code>parent: vnet</code>). תכוון את האפליקציה ל-<code>.id</code> של ה-subnet." },
        why: { en: "<code>existing</code> means \"look this up, don't manage it\": Bicep emits no PUT for it, only a reference, so the network team's resource is read and never written. This is how teams share infrastructure in Bicep: the owner deploys it, everyone else references it.", he: "<code>existing</code> אומר \"תמצא את זה, אל תנהל את זה\": Bicep לא מייצר PUT בשבילו, רק הפניה, אז ה-resource של צוות הרשת נקרא ואף פעם לא נכתב. כך צוותים חולקים תשתית ב-Bicep: הבעלים עושה לו deploy, וכל השאר מפנים אליו." },
        hints: [{ en: "Delete the whole <code>module network ...</code> block. Add <code>resource vnet 'Microsoft.Network/virtualNetworks@2024-05-01' existing = { name: 'vnet-shared'  scope: resourceGroup('rg-network') }</code> (each property on its own line).", he: "תמחק את כל הבלוק <code>module network ...</code>. תוסיף <code>resource vnet 'Microsoft.Network/virtualNetworks@2024-05-01' existing = { name: 'vnet-shared'  scope: resourceGroup('rg-network') }</code> (כל property בשורה משלו)." }, { en: "Then <code>resource appSubnet 'Microsoft.Network/virtualNetworks/subnets@2024-05-01' existing = { parent: vnet  name: 'snet-app' }</code> and <code>virtualNetworkSubnetId: appSubnet.id</code>. Build to check: <code>az bicep build --file main.bicep</code>", he: "ואז <code>resource appSubnet 'Microsoft.Network/virtualNetworks/subnets@2024-05-01' existing = { parent: vnet  name: 'snet-app' }</code> ו-<code>virtualNetworkSubnetId: appSubnet.id</code>. תריץ build כדי לבדוק: <code>az bicep build --file main.bicep</code>" }],
        check: (Q) => { const p = goodPlan(Q); if (!p) return false; const app = p.plan.find(x => /Web\/sites$/i.test(x.type)); return !p.plan.some(x => /virtualNetworks/i.test(x.type)) && !!app && /\/resourceGroups\/rg-network\/providers\/Microsoft\.Network\/virtualNetworks\/vnet-shared\/subnets\/snet-app$/i.test(app.cfg.properties.virtualNetworkSubnetId || "") && /existing/.test(Q.file(DIR + "/main.bicep") || ""); } },
      { id: "whatif2", t: { en: "Run what-if again. The only change left should be the app.", he: "תריץ what-if שוב. השינוי היחיד שצריך להישאר הוא האפליקציה." },
        why: { en: "Now there's one scope, the storage account and the plan are <b>= Nochange</b>, and the app is <b>~ Modify</b> with exactly the two properties the PR promised. That is what a reviewable diff looks like: it matches the PR description line by line. Paste it into the PR.", he: "עכשיו יש scope אחד, ה-storage account וה-plan מסומנים <b>= Nochange</b>, והאפליקציה <b>~ Modify</b> עם בדיוק שני ה-properties שה-PR הבטיח. ככה נראה diff שאפשר לעשות לו review: הוא תואם את תיאור ה-PR שורה אחר שורה. תדביק אותו ב-PR." },
        hints: [{ en: "Same what-if command as before.", he: "אותה פקודת what-if כמו קודם." }, { en: "<code>az deployment group what-if -g rg-shop-prod -f main.bicep</code>", he: "<code>az deployment group what-if -g rg-shop-prod -f main.bicep</code>" }],
        check: (Q) => { const w = lastWhatIf(Q, "rg-shop-prod"); if (!w) return false; const st = w.changes.find(c => /storageAccounts$/i.test(c.type)), app = w.changes.find(c => /Web\/sites$/i.test(c.type)); return !w.changes.some(c => /virtualNetworks/i.test(c.type) && c.op !== "*") && !!st && st.op === "=" && !!app && app.op === "~"; } },
      { id: "deploy", t: { en: "Deploy it, with what-if and a confirmation prompt in one command.", he: "תעשה deploy, עם what-if ואישור באותה פקודה." },
        why: { en: "<code>-c</code> (<code>--confirm-with-what-if</code>) prints the what-if and asks before it changes anything. It's the habit to use when you deploy by hand; in a pipeline, the what-if runs in the PR and a human approves the prod stage.", he: "<code>-c</code> (<code>--confirm-with-what-if</code>) מדפיס את ה-what-if ושואל לפני שהוא משנה משהו. זה ההרגל כשעושים deploy ידני; ב-pipeline, ה-what-if רץ ב-PR ובן אדם מאשר את שלב ה-prod." },
        hints: [{ en: "<code>az deployment group create</code> has a flag that runs what-if first and asks for confirmation.", he: "ל-<code>az deployment group create</code> יש דגל שמריץ what-if קודם ומבקש אישור." }, { en: "<code>az deployment group create -g rg-shop-prod -f main.bicep -c</code>", he: "<code>az deployment group create -g rg-shop-prod -f main.bicep -c</code>" }],
        check: (Q) => { const app = Q.arm.res("rg-shop-prod", "Microsoft.Web/sites", "app-shop-prod"); return !!app && /snet-app$/.test(app.cfg.properties.virtualNetworkSubnetId || "") && Q.arm.ok(/deployment group create\b.*(\s-c\b|--confirm-with-what-if)/); } },
      { id: "subnets", t: { en: "Prove to the network team that their VNet is untouched: list its subnets.", he: "תוכיח לצוות הרשת שה-VNet שלהם לא נפגע: הצג את ה-subnets שלו." },
        why: { en: "Three subnets, as before. When you touch a shared dependency, close the loop with its owners using their resource's real state, not your template.", he: "שלושה subnets, כמו קודם. כשאתה נוגע בתלות משותפת, תסגור את המעגל מול הבעלים שלה עם המצב האמיתי של ה-resource שלהם, לא עם ה-template שלך." },
        hints: [{ en: "<code>az network vnet subnet list</code> takes the group and <code>--vnet-name</code>.", he: "<code>az network vnet subnet list</code> מקבל את ה-group ואת <code>--vnet-name</code>." }, { en: "<code>az network vnet subnet list -g rg-network --vnet-name vnet-shared -o table</code>", he: "<code>az network vnet subnet list -g rg-network --vnet-name vnet-shared -o table</code>" }],
        check: (Q) => { const v = Q.arm.res("rg-network", "Microsoft.Network/virtualNetworks", "vnet-shared"); return !!v && v.cfg.properties.subnets.length === 3 && Q.arm.ok(/network vnet (subnet list|show)\b/); } },
      { id: "limits", t: { en: "Decide: what-if saved you today. Which change can it <b>not</b> reliably show you?", he: "החלט: what-if הציל אותך היום. איזה שינוי הוא <b>לא</b> יכול להראות לך בצורה אמינה?" },
        ask: {
          q: { en: "A known blind spot of what-if:", he: "נקודה עיוורת ידועה של what-if:" },
          options: [
            { en: "Property changes on resources declared directly in the template", he: "שינויי properties ב-resources שמוצהרים ישירות ב-template" },
            { en: "Resources whose name or scope depends on a runtime value (reference(), a module output), and changes made after the PUT by Azure Policy (modify / deployIfNotExists)", he: "resources שהשם או ה-scope שלהם תלויים בערך של זמן ריצה (reference(), output של module), ושינויים ש-Azure Policy עושה (modify / deployIfNotExists) אחרי ה-PUT" },
            { en: "Resources in Complete mode that would be deleted", he: "resources במצב Complete שהיו נמחקים" }
          ],
          answer: 1,
          why: [{ en: "That's its core job, and it does it well.", he: "זו העבודה המרכזית שלו, והוא עושה אותה טוב." }, null, { en: "what-if shows those as <b>- Delete</b>. The next lab is about exactly that.", he: "what-if מציג אותם כ-<b>- Delete</b>. המעבדה הבאה עוסקת בדיוק בזה." }],
          explain: { en: "Right. what-if evaluates the template before anything runs. Values only known at deploy time can't be resolved (newer versions mark them as <b>! Unsupported</b> or show the expression), and policies that rewrite resources after your PUT are invisible. Treat what-if as a strong signal, not a proof.", he: "נכון. what-if מעריך את ה-template לפני שמשהו רץ. ערכים שידועים רק בזמן ה-deploy לא ניתנים לפתרון (גרסאות חדשות מסמנות אותם <b>! Unsupported</b> או מציגות את הביטוי), ו-policies שמשנות resources אחרי ה-PUT שלך בלתי נראות. תתייחס ל-what-if כסיגנל חזק, לא כהוכחה." }
        },
        hints: [{ en: "what-if runs before the deployment. What can't be known before?", he: "what-if רץ לפני ה-deployment. מה אי אפשר לדעת לפני?" }] }
    ],
    tips: [
      { en: "Put what-if in every PR: run <code>az deployment group what-if ... --no-pretty-print</code> in CI for a JSON result, and fail the job if <code>changes[?changeType=='Delete']</code> isn't empty.", he: "תכניס what-if לכל PR: הרץ <code>az deployment group what-if ... --no-pretty-print</code> ב-CI כדי לקבל תוצאה ב-JSON, ותכשיל את ה-job אם <code>changes[?changeType=='Delete']</code> לא ריק." },
      { en: "Read what-if bottom-up: the summary line (<code>Resource changes: ...</code>) first, then every <b>-</b>, then the <b>~</b> blocks. A <b>-</b> inside an array (<code>- 1:</code>) is a deletion too.", he: "קרא what-if מלמטה למעלה: קודם שורת הסיכום (<code>Resource changes: ...</code>), אחר כך כל <b>-</b>, ואז הבלוקים של <b>~</b>. <b>-</b> בתוך מערך (<code>- 1:</code>) הוא גם מחיקה." },
      { en: "Referencing another team's resource? <code>existing</code> + <code>scope: resourceGroup('rg-network')</code>. Child resources: <code>parent: vnet</code>, so you never glue ids together by hand.", he: "מפנה ל-resource של צוות אחר? <code>existing</code> ועוד <code>scope: resourceGroup('rg-network')</code>. ל-child resources: <code>parent: vnet</code>, כך שאתה אף פעם לא מדביק ids ביד." },
      { en: "Never declare subnets in two places. Subnets inside the VNet's <code>subnets</code> array plus separate subnet resources fight on every deploy.", he: "אף פעם אל תצהיר על subnets בשני מקומות. subnets בתוך המערך <code>subnets</code> של ה-VNet ועוד resources נפרדים של subnet נלחמים זה בזה בכל deploy." },
      { en: "<code>az deployment group create ... -c</code> by hand; in pipelines, what-if in the PR and an approval gate before prod.", he: "<code>az deployment group create ... -c</code> ידנית; ב-pipelines, what-if ב-PR ושער אישור לפני prod." }
    ],
    debrief: {
      en: "The PR's diff was small; its blast radius wasn't. what-if showed it across <b>every scope</b> the deployment touches, including another team's resource group: a VNet PUT with one subnet means \"delete the others\". You fixed it the Bicep way: <code>existing</code> for what you don't own, <code>parent:</code> for children, and you reverted two quiet security regressions. Then you deployed with <code>-c</code> and verified the shared resource from its real state.",
      he: "ה-diff של ה-PR היה קטן; ה-blast radius שלו לא. what-if הראה אותו בכל <b>scope</b> שה-deployment נוגע בו, כולל resource group של צוות אחר: PUT ל-VNet עם subnet אחד אומר \"תמחק את האחרים\". תיקנת את זה בדרך של Bicep: <code>existing</code> למה שאינו שלך, <code>parent:</code> ל-children, והחזרת שתי רגרסיות אבטחה שקטות. אחר כך עשית deploy עם <code>-c</code> ובדקת את ה-resource המשותף לפי המצב האמיתי שלו."
    },
    followups: [
      { level: 2, q: { en: "What does the existing keyword do in Bicep?", he: "מה מילת המפתח existing עושה ב-Bicep?" }, a: { en: "It declares a reference to a resource that already exists, so you can read its id, name and properties (and call things like getSecret on a vault) without deploying it. No PUT is generated, so the template never changes or deletes it. With scope: resourceGroup('x') or subscription() it can point outside the deployment's own group.", he: "הוא מצהיר על הפניה ל-resource שכבר קיים, כך שאפשר לקרוא את ה-id, השם וה-properties שלו (ולקרוא לדברים כמו getSecret על vault) בלי לעשות לו deploy. לא נוצר PUT, אז ה-template אף פעם לא משנה או מוחק אותו. עם scope: resourceGroup('x') או subscription() הוא יכול להצביע מחוץ ל-group של ה-deployment עצמו." } },
      { level: 3, q: { en: "Why is redeclaring a VNet with fewer subnets dangerous, and how do you avoid it?", he: "למה הצהרה מחדש על VNet עם פחות subnets מסוכנת, ואיך נמנעים מזה?" }, a: { en: "ARM resources are PUT as a whole: the subnets array is the desired list, so missing subnets are deleted (or the deployment fails if they're in use, leaving things half-applied). Avoid it by having one owner per resource, referencing it elsewhere with existing, and if subnets must be managed by different teams, model each as a separate Microsoft.Network/virtualNetworks/subnets resource and never inline them in the VNet.", he: "resources ב-ARM נשלחים ב-PUT בשלמותם: מערך ה-subnets הוא הרשימה הרצויה, אז subnets חסרים נמחקים (או שה-deployment נכשל אם הם בשימוש, ומשאיר דברים חצי-מוחלים). נמנעים מזה עם בעלים אחד לכל resource, הפניה אליו מכל מקום אחר עם existing, ואם צוותים שונים חייבים לנהל subnets, לבנות כל אחד כ-resource נפרד מסוג Microsoft.Network/virtualNetworks/subnets ואף פעם לא בתוך ה-VNet." } },
      { level: 3, q: { en: "How would you make what-if a merge gate for every IaC PR?", he: "איך היית הופך את what-if לשער merge לכל PR של IaC?" }, a: { en: "A CI job per environment runs az deployment group what-if with --no-pretty-print (JSON), using a read-only identity via OIDC. It posts a human-readable summary as a PR comment, fails on any Delete or on changes to protected resource types unless the PR has an explicit label, and the prod deploy stage re-runs what-if and needs an approval. CODEOWNERS on shared modules makes the owning team review changes to their resources.", he: "job של CI לכל סביבה מריץ az deployment group what-if עם --no-pretty-print (JSON), עם identity לקריאה בלבד דרך OIDC. הוא מפרסם סיכום קריא כתגובה ב-PR, נכשל על כל Delete או על שינוי בסוגי resources מוגנים אלא אם ל-PR יש label מפורש, ושלב ה-deploy ל-prod מריץ what-if שוב ודורש אישור. CODEOWNERS על modules משותפים גורם לצוות הבעלים לעשות review לשינויים ב-resources שלו." } },
      { level: 4, q: { en: "what-if can't see runtime values and policy effects. What else do you put around it?", he: "what-if לא רואה ערכי זמן ריצה והשפעות של policy. מה עוד שמים סביבו?" }, a: { en: "Layers: Azure Policy in audit then deny mode as guardrails that hold no matter which tool deploys; locks or deployment stacks' deny settings on shared and stateful resources; RBAC so the app pipeline's identity simply can't write to rg-network; staging that mirrors prod's topology so a deploy runs for real before prod; and drift detection (scheduled what-if, Resource Graph queries) after deploy.", he: "שכבות: מדיניות של Azure Policy במצב audit ואז deny כמעקות שמחזיקים לא משנה איזה כלי עושה deploy; locks או deny settings של deployment stacks על resources משותפים ועם state; RBAC כך שה-identity של ה-pipeline של האפליקציה פשוט לא יכול לכתוב ל-rg-network; staging שמשקף את הטופולוגיה של prod כך ש-deploy רץ באמת לפני prod; וזיהוי drift (what-if מתוזמן, שאילתות Resource Graph) אחרי ה-deploy." } }
    ],
    solution: [
      "cat main.bicep", "cat network.bicep",
      "az deployment group what-if -g rg-shop-prod -f main.bicep",
      { answer: "verdict" },
      { edit: DIR + "/main.bicep", replace: [["    minimumTlsVersion: 'TLS1_0'        // the legacy batch job still speaks TLS 1.0\n    allowBlobPublicAccess: true        // so the CDN can read product images\n", "    minimumTlsVersion: 'TLS1_2'\n    allowBlobPublicAccess: false\n"]] },
      { edit: DIR + "/main.bicep", replace: [["// NEW: VNet integration, so the app can reach the private SQL endpoint\nmodule network 'network.bicep' = {\n  name: 'network'\n  scope: resourceGroup('rg-network')\n  params: {\n    location: location\n  }\n}\n", "// The shared VNet belongs to the network team: reference it, never deploy it.\nresource vnet 'Microsoft.Network/virtualNetworks@2024-05-01' existing = {\n  name: 'vnet-shared'\n  scope: resourceGroup('rg-network')\n}\n\nresource appSubnet 'Microsoft.Network/virtualNetworks/subnets@2024-05-01' existing = {\n  parent: vnet\n  name: 'snet-app'\n}\n"], ["virtualNetworkSubnetId: network.outputs.appSubnetId", "virtualNetworkSubnetId: appSubnet.id"]] },
      "az bicep build --file main.bicep",
      "az deployment group what-if -g rg-shop-prod -f main.bicep",
      "az deployment group create -g rg-shop-prod -f main.bicep -c -o none",
      "az network vnet subnet list -g rg-network --vnet-name vnet-shared -o table",
      { answer: "limits" }
    ]
  });

  // ======================================================================
  // 4. Staff/Principal: Complete mode deleted the database
  // ======================================================================
  const APP4 = `@allowed([
  'staging'
  'prod'
])
param env string
param location string = resourceGroup().location

resource st 'Microsoft.Storage/storageAccounts@2023-05-01' = {
  name: take('stshop\${env}\${uniqueString(resourceGroup().id)}', 24)
  location: location
  sku: {
    name: 'Standard_GRS'
  }
  kind: 'StorageV2'
  properties: {
    minimumTlsVersion: 'TLS1_2'
    allowBlobPublicAccess: false
  }
}

resource plan 'Microsoft.Web/serverfarms@2023-12-01' = {
  name: 'plan-shop-\${env}'
  location: location
  sku: {
    name: 'P1v3'
  }
  kind: 'linux'
  properties: {
    reserved: true
  }
}

resource app 'Microsoft.Web/sites@2023-12-01' = {
  name: 'app-shop-\${env}'
  location: location
  kind: 'app,linux'
  properties: {
    serverFarmId: plan.id
    httpsOnly: true
    siteConfig: {
      linuxFxVersion: 'NODE|20-lts'
      appSettings: [
        {
          name: 'SQL_SERVER'
          value: 'sql-shop-\${env}.database.windows.net'
        }
      ]
    }
  }
}
`;
  const DATA4 = `// Owned by the data pipeline. The app pipeline never deploys this file.
param env string
param location string = resourceGroup().location

@secure()
param sqlAdminPassword string

resource sql 'Microsoft.Sql/servers@2023-08-01-preview' = {
  name: 'sql-shop-\${env}'
  location: location
  properties: {
    administratorLogin: 'sqladmin'
    administratorLoginPassword: sqlAdminPassword
    minimalTlsVersion: '1.2'
  }
}

resource db 'Microsoft.Sql/servers/databases@2023-08-01-preview' = {
  parent: sql
  name: 'sqldb-orders'
  location: location
  sku: {
    name: 'S1'
    tier: 'Standard'
  }
}
`;
  const DATA_PARAMS = (env) => `using './data.bicep'

param env = '${env}'
param sqlAdminPassword = az.getSecret('${SUB}', 'rg-shop-shared', 'kv-shop-shared', 'sql-admin-password-${env}')
`;
  const PIPE4 = `#!/usr/bin/env bash
# Deploys the app tier. CI runs it on every merge to main: ./deploy-app.sh staging && ./deploy-app.sh prod
set -euo pipefail
ENV="\${1:?usage: deploy-app.sh <env>}"

# "Complete" keeps the resource group clean: anything not in app.bicep gets removed.
az deployment group create \\
  --resource-group "rg-shop-\${ENV}" \\
  --template-file app.bicep \\
  --parameters env="\${ENV}" \\
  --mode Complete \\
  --name "app-pipeline-\${GITHUB_RUN_NUMBER:-local}"
`;
  const sqlOf = (Q, env) => Q.arm.res("rg-shop-" + env, "Microsoft.Sql/servers", "sql-shop-" + env);
  I.labs.push({
    id: "bicep-complete-mode", topic: "bicep", level: 4, icon: "💪", minutes: 35,
    title: { en: "Complete mode deleted the database: investigate, recover, prevent", he: "בסיס הנתונים נמחק ב-Complete mode: לחקור, לשחזר, למנוע" },
    brief: {
      en: "09:12, you're on call. The orders API in prod returns 500: <i>Cannot open server 'sql-shop-prod'</i>. Nobody touched the database. The app pipeline ran at 08:51 for a change merged this morning, and it \"succeeded\". (Staging deploys nightly, so it hasn't run that change yet.) In <code>~/infra</code> you have the repo: <code>app.bicep</code> (app tier), <code>data.bicep</code> (owned by the data pipeline) with its parameter files, and <code>pipeline/deploy-app.sh</code>. Your mission: prove what happened from Azure's own records, bring the server back, make sure this pipeline can never delete it again, and fix the pipeline.",
      he: "09:12, אתה on-call. ה-API של orders ב-prod מחזיר 500: <i>Cannot open server 'sql-shop-prod'</i>. אף אחד לא נגע בבסיס הנתונים. ה-pipeline של האפליקציה רץ ב-08:51 בשביל שינוי שעשו לו merge הבוקר, והוא \"הצליח\". (ל-staging עושים deploy בלילה, אז הוא עוד לא הריץ את השינוי הזה.) ב-<code>~/infra</code> יש לך את ה-repo: <code>app.bicep</code> (שכבת האפליקציה), <code>data.bicep</code> (בבעלות ה-pipeline של ה-data) עם קבצי ה-parameters שלו, ו-<code>pipeline/deploy-app.sh</code>. המשימה שלך: להוכיח מה קרה מהרשומות של Azure עצמו, להחזיר את השרת, לוודא שה-pipeline הזה לעולם לא יוכל למחוק אותו שוב, ולתקן את ה-pipeline."
    },
    lessons: ["arm-templates-deep", "bicep-deep", "iac-side-by-side"],
    oncall: ["arm-complete-mode-deletion"],
    commands: ["az resource list -g <rg> -o table", "az deployment group list -g <rg> -o table", "az deployment operation group list -g <rg> -n <deployment> [--query ...]", "az deployment group what-if -g <rg> -f app.bicep -p env=<env> --mode Complete", "az deployment group create -g <rg> -p data.<env>.bicepparam", "az lock create -n <name> -t CanNotDelete -g <rg> --resource <name> --resource-type Microsoft.Sql/servers", "az lock list -g <rg> -o table", "nano pipeline/deploy-app.sh"],
    view: [],
    editable: [DIR + "/app.bicep", DIR + "/data.bicep", DIR + "/data.prod.bicepparam", DIR + "/data.staging.bicepparam", DIR + "/pipeline/deploy-app.sh"],
    setup(W, E) {
      const A = E.arm; A.init(W, { subName: "sub-shop-prod" });
      ["rg-shop-staging", "rg-shop-prod", "rg-shop-shared"].forEach(g => A.addGroup(W, g, "westeurope"));
      vault(E, W, "rg-shop-shared", "kv-shop-shared", true);
      A.secret(W, "kv-shop-shared", "sql-admin-password-staging", "St4ging!pw-91"); A.secret(W, "kv-shop-shared", "sql-admin-password-prod", "Pr0d!x7#Qm2v");
      workdir(W, E, { "app.bicep": APP4, "data.bicep": DATA4, "data.prod.bicepparam": DATA_PARAMS("prod"), "data.staging.bicepparam": DATA_PARAMS("staging"), "pipeline/deploy-app.sh": PIPE4 });
      ["staging", "prod"].forEach(env => {
        A.deploy(W, { rg: "rg-shop-" + env, params: [DIR + `/data.${env}.bicepparam`], name: "data-20261102", ts: "2026-11-02T10:14:03Z" });
        A.deploy(W, { rg: "rg-shop-" + env, file: DIR + "/app.bicep", params: ["env=" + env], name: "app-pipeline-1838", ts: "2026-12-17T16:40:11Z" });
      });
      A.deploy(W, { rg: "rg-shop-prod", file: DIR + "/app.bicep", params: ["env=prod"], name: "app-pipeline-1842", mode: "Complete", ts: "2026-12-18T08:51:27Z" });
    },
    tasks: [
      { id: "list", t: { en: "Start with facts: what is in <code>rg-shop-prod</code> right now?", he: "תתחיל מעובדות: מה יש עכשיו ב-<code>rg-shop-prod</code>?" },
        why: { en: "The app, its plan and its storage are there. <code>sql-shop-prod</code> and its database are <b>gone</b>, not stopped or broken: deleted. That changes the question from \"why is it down\" to \"who deleted it\".", he: "האפליקציה, ה-plan וה-storage שלה שם. <code>sql-shop-prod</code> ובסיס הנתונים שלו <b>נעלמו</b>, לא נעצרו ולא נשברו: נמחקו. זה משנה את השאלה מ\"למה זה למטה\" ל\"מי מחק את זה\"." },
        hints: [{ en: "<code>az resource list</code> with the group, as a table.", he: "<code>az resource list</code> עם ה-group, כטבלה." }, { en: "<code>az resource list -g rg-shop-prod -o table</code>", he: "<code>az resource list -g rg-shop-prod -o table</code>" }],
        check: (Q) => Q.arm.W.log.some(l => l.code === 0 && /^az resource list\b/.test(l.line) && /rg-shop-prod/.test(l.line)) },
      { id: "history", t: { en: "List the deployment history of <code>rg-shop-prod</code>. Which deployment ran this morning, and in which <b>mode</b>?", he: "הצג את היסטוריית ה-deployments של <code>rg-shop-prod</code>. איזה deployment רץ הבוקר, ובאיזה <b>mode</b>?" },
        why: { en: "<code>app-pipeline-1842</code> at 08:51, <b>Mode: Complete</b>, state Succeeded. The previous app run (1838) was the same template in the same group, and it was Incremental.", he: "<code>app-pipeline-1842</code> ב-08:51, <b>Mode: Complete</b>, במצב Succeeded. ההרצה הקודמת של האפליקציה (1838) הייתה אותו template באותו group, והיא הייתה Incremental." },
        hints: [{ en: "<code>az deployment group list</code>, as a table.", he: "<code>az deployment group list</code>, כטבלה." }, { en: "<code>az deployment group list -g rg-shop-prod -o table</code>", he: "<code>az deployment group list -g rg-shop-prod -o table</code>" }],
        check: (Q) => Q.arm.W.log.some(l => l.code === 0 && /^az deployment group list\b/.test(l.line) && /rg-shop-prod/.test(l.line)) },
      { id: "ops", t: { en: "Prove it: list the operations of <code>app-pipeline-1842</code> and find the <b>Delete</b> operations.", he: "תוכיח: הצג את ה-operations של <code>app-pipeline-1842</code> ומצא את פעולות ה-<b>Delete</b>." },
        why: { en: "Two operations with <code>provisioningOperation: Delete</code>, on the database and on the server, both Succeeded. That's your root cause with timestamps, straight from ARM: paste it into the incident channel. (The Activity Log shows the same deletes, under the pipeline's identity.)", he: "שתי operations עם <code>provisioningOperation: Delete</code>, על בסיס הנתונים ועל השרת, שתיהן Succeeded. זה ה-root cause שלך עם חותמות זמן, ישר מ-ARM: תדביק את זה בערוץ התקלה. (ה-Activity Log מראה את אותן מחיקות, תחת ה-identity של ה-pipeline.)" },
        hints: [{ en: "<code>az deployment operation group list -g rg-shop-prod -n app-pipeline-1842</code>, then filter on <code>properties.provisioningOperation</code>.", he: "<code>az deployment operation group list -g rg-shop-prod -n app-pipeline-1842</code>, ואז תסנן לפי <code>properties.provisioningOperation</code>." }, { en: "<code>az deployment operation group list -g rg-shop-prod -n app-pipeline-1842 --query \"[?properties.provisioningOperation=='Delete'].properties.targetResource\"</code>", he: "<code>az deployment operation group list -g rg-shop-prod -n app-pipeline-1842 --query \"[?properties.provisioningOperation=='Delete'].properties.targetResource\"</code>" }],
        check: (Q) => Q.arm.ok(/deployment operation group list\b.*app-pipeline-1842|deployment operation group list\b.*-n\s+app-pipeline-1842/) && Q.arm.W.log.some(l => l.code === 0 && /operation group list/.test(l.line) && /rg-shop-prod/.test(l.line)) },
      { id: "why", t: { en: "Decide: why did a template that doesn't even mention SQL delete the SQL server?", he: "החלט: למה template שאפילו לא מזכיר SQL מחק את ה-SQL server?" },
        ask: {
          q: { en: "The mechanism:", he: "המנגנון:" },
          options: [
            { en: "The app's SQL_SERVER setting pointed at the server, so ARM treated it as a dependency and replaced it", he: "ההגדרה SQL_SERVER של האפליקציה הצביעה על השרת, אז ARM התייחס אליו כתלות והחליף אותו" },
            { en: "In Complete mode the template is the full list of what may exist in the resource group: everything else is deleted, including resources another pipeline owns", he: "ב-Complete mode ה-template הוא הרשימה המלאה של מה שמותר שיהיה ב-resource group: כל השאר נמחק, כולל resources ש-pipeline אחר מחזיק" },
            { en: "A bug in ARM: Complete mode should only delete resources it created earlier", he: "באג ב-ARM: מצב Complete אמור למחוק רק resources שהוא יצר קודם" }
          ],
          answer: 1,
          why: [{ en: "An app setting is just a string to ARM. It creates no dependency and no ownership.", he: "app setting הוא סתם מחרוזת מבחינת ARM. הוא לא יוצר תלות ולא בעלות." }, null, { en: "That's what people expect, and it's why this incident keeps happening. ARM has no memory of who created what: Bicep and ARM keep no state.", he: "זה מה שאנשים מצפים, וזו הסיבה שהתקלה הזאת חוזרת שוב ושוב. ל-ARM אין זיכרון של מי יצר מה: ל-Bicep ול-ARM אין state." }],
          explain: { en: "Right. Complete mode = \"make the group look exactly like this template\". Two pipelines deploying into one group with Complete mode will delete each other's resources. ARM has no ownership model, so the template is the only truth.", he: "נכון. מצב Complete אומר \"תגרום ל-group להיראות בדיוק כמו ה-template הזה\". שני pipelines שעושים deploy לאותו group עם Complete mode ימחקו אחד לשני resources. ל-ARM אין מודל בעלות, אז ה-template הוא האמת היחידה." }
        },
        hints: [{ en: "What does \"Complete\" mean about resources that exist in the group but not in the template?", he: "מה \"Complete\" אומר על resources שקיימים ב-group אבל לא ב-template?" }] },
      { id: "staging", t: { en: "See it coming next time: in <b>staging</b> (where SQL still exists), run what-if for the pipeline's command with <code>--mode Complete</code>. Find the <b>-</b> lines.", he: "תראה את זה מגיע בפעם הבאה: ב-<b>staging</b> (שם ה-SQL עדיין קיים), תריץ what-if לפקודה של ה-pipeline עם <code>--mode Complete</code>. מצא את שורות ה-<b>-</b>." },
        why: { en: "<b>- Delete</b> for <code>sql-shop-staging</code> and <code>sqldb-orders</code>. what-if understands Complete mode perfectly; the pipeline just never ran it. In Incremental mode the same two resources show as <b>* Ignore</b>: present, not managed by this template, left alone.", he: "<b>- Delete</b> ל-<code>sql-shop-staging</code> ול-<code>sqldb-orders</code>. what-if מבין את Complete mode בצורה מושלמת; ה-pipeline פשוט אף פעם לא הריץ אותו. במצב Incremental אותם שני resources מופיעים כ-<b>* Ignore</b>: קיימים, לא מנוהלים על ידי ה-template הזה, ולא נוגעים בהם." },
        hints: [{ en: "Same flags as the pipeline: <code>-f app.bicep -p env=staging --mode Complete</code>.", he: "אותם דגלים כמו ב-pipeline: <code>-f app.bicep -p env=staging --mode Complete</code>." }, { en: "<code>az deployment group what-if -g rg-shop-staging -f app.bicep -p env=staging --mode Complete</code>", he: "<code>az deployment group what-if -g rg-shop-staging -f app.bicep -p env=staging --mode Complete</code>" }],
        check: (Q) => Q.arm.whatifs(w => w.rg === "rg-shop-staging" && w.mode === "Complete" && w.changes.some(c => c.op === "-" && /Sql\/servers/i.test(c.type))).length > 0 },
      { id: "recover", t: { en: "Recover prod: redeploy the data tier from its own template and parameters into <code>rg-shop-prod</code> (Incremental, the default).", he: "שחזר את prod: תעשה deploy מחדש לשכבת ה-data מה-template וה-parameters שלה לתוך <code>rg-shop-prod</code> (Incremental, ברירת המחדל)." },
        why: { en: "The server and an <b>empty</b> database are back, with the same names, so the app reconnects. The data is a separate recovery: a deleted <i>database</i> can be restored from its point-in-time backups, but when the whole logical <i>server</i> is deleted, getting the data back depends on long-term retention or geo-backups, and on support. IaC rebuilds infrastructure in minutes; it never brings data back.", he: "השרת ובסיס נתונים <b>ריק</b> חזרו, עם אותם שמות, אז האפליקציה מתחברת מחדש. המידע הוא שחזור נפרד: <i>database</i> שנמחק אפשר לשחזר מגיבויי ה-point-in-time שלו, אבל כשכל ה-<i>server</i> הלוגי נמחק, החזרת המידע תלויה ב-long-term retention או ב-geo-backups, ובתמיכה. IaC בונה תשתית מחדש בדקות; הוא אף פעם לא מחזיר מידע." },
        hints: [{ en: "<code>data.prod.bicepparam</code> already points at <code>data.bicep</code> and gets the password from Key Vault.", he: "<code>data.prod.bicepparam</code> כבר מפנה ל-<code>data.bicep</code> ומביא את הסיסמה מ-Key Vault." }, { en: "<code>az deployment group create -g rg-shop-prod -p data.prod.bicepparam -n data-recovery</code>", he: "<code>az deployment group create -g rg-shop-prod -p data.prod.bicepparam -n data-recovery</code>" }],
        check: (Q) => !!sqlOf(Q, "prod") && !!Q.arm.res("rg-shop-prod", "Microsoft.Sql/servers/databases", "sql-shop-prod/sqldb-orders") },
      { id: "lock", t: { en: "Put a <b>CanNotDelete</b> lock on <code>sql-shop-prod</code> (the server, not the whole group).", he: "שים lock מסוג <b>CanNotDelete</b> על <code>sql-shop-prod</code> (השרת, לא כל ה-group)." },
        why: { en: "A lock is checked by ARM on every delete, for every caller and every tool: portal, CLI, Terraform, a Complete-mode deployment. It's inherited by children, so the database is covered too. Locking the server rather than the group keeps the app tier free to change and delete its own resources.", he: "lock נבדק על ידי ARM בכל מחיקה, לכל מי שקורא ולכל כלי: פורטל, CLI, Terraform, deployment במצב Complete. ה-children יורשים אותו, אז גם בסיס הנתונים מכוסה. נעילה של השרת ולא של ה-group משאירה את שכבת האפליקציה חופשייה לשנות ולמחוק את ה-resources שלה." },
        hints: [{ en: "<code>az lock create</code> needs a name, <code>--lock-type</code>, the group, and for a single resource <code>--resource</code> and <code>--resource-type</code>.", he: "<code>az lock create</code> צריך שם, <code>--lock-type</code>, את ה-group, ובשביל resource בודד גם <code>--resource</code> ו-<code>--resource-type</code>." }, { en: "<code>az lock create -n nodelete-sql -t CanNotDelete -g rg-shop-prod --resource sql-shop-prod --resource-type Microsoft.Sql/servers --notes \"owned by the data pipeline\"</code>", he: "<code>az lock create -n nodelete-sql -t CanNotDelete -g rg-shop-prod --resource sql-shop-prod --resource-type Microsoft.Sql/servers --notes \"owned by the data pipeline\"</code>" }],
        check: (Q) => { const s = sqlOf(Q, "prod"); const l = s && Q.arm.lockOn(s.id); return !!l && l.level === "CanNotDelete"; } },
      { id: "prove", t: { en: "Prove the lock works, in staging: lock <code>sql-shop-staging</code> the same way, then run the pipeline's exact Complete-mode deployment against staging. The deployment must fail and the server must survive.", he: "תוכיח שה-lock עובד, ב-staging: נעל את <code>sql-shop-staging</code> באותה דרך, ואז תריץ את ה-deployment המדויק של ה-pipeline במצב Complete מול staging. ה-deployment חייב להיכשל והשרת חייב לשרוד." },
        why: { en: "The deployment fails with <b>ScopeLocked</b> on the two delete operations, while the app resources update fine. A failed pipeline is loud and safe; a \"successful\" one that deleted a database was silent and catastrophic. That trade is the whole point of guardrails.", he: "ה-deployment נכשל עם <b>ScopeLocked</b> על שתי פעולות המחיקה, וה-resources של האפליקציה מתעדכנים בלי בעיה. pipeline שנכשל הוא רועש ובטוח; pipeline \"מוצלח\" שמחק בסיס נתונים היה שקט והרסני. הטרייד-אוף הזה הוא כל העניין של מעקות בטיחות." },
        hints: [{ en: "First <code>az lock create ... -g rg-shop-staging --resource sql-shop-staging ...</code>, then the pipeline's <code>az deployment group create</code> with <code>--mode Complete</code>.", he: "קודם <code>az lock create ... -g rg-shop-staging --resource sql-shop-staging ...</code>, ואז ה-<code>az deployment group create</code> של ה-pipeline עם <code>--mode Complete</code>." }, { en: "<code>az lock create -n nodelete-sql -t CanNotDelete -g rg-shop-staging --resource sql-shop-staging --resource-type Microsoft.Sql/servers</code>, then <code>az deployment group create -g rg-shop-staging -f app.bicep -p env=staging --mode Complete -n app-pipeline-local</code>", he: "<code>az lock create -n nodelete-sql -t CanNotDelete -g rg-shop-staging --resource sql-shop-staging --resource-type Microsoft.Sql/servers</code>, ואז <code>az deployment group create -g rg-shop-staging -f app.bicep -p env=staging --mode Complete -n app-pipeline-local</code>" }],
        check: (Q) => { const s = sqlOf(Q, "staging"); const l = s && Q.arm.lockOn(s.id); return !!l && l.level === "CanNotDelete" && Q.arm.fails("rg-shop-staging").some(f => f.code === "ScopeLocked" && f.mode === "Complete"); } },
      { id: "pipeline", t: { en: "Fix the root cause: edit <code>pipeline/deploy-app.sh</code> so it deploys in Incremental mode, and make it show the diff before deploying.", he: "תקן את שורש הבעיה: ערוך את <code>pipeline/deploy-app.sh</code> כך שיעשה deploy במצב Incremental, ושיציג את ה-diff לפני ה-deploy." },
        why: { en: "Remove <code>--mode Complete</code> (Incremental is the default) and run <code>az deployment group what-if</code> with the same arguments first, so the plan is in the CI log of every run. Fix the comment too: the next person will read \"keeps the resource group clean\" and put Complete back.", he: "תסיר את <code>--mode Complete</code> (Incremental היא ברירת המחדל) ותריץ קודם <code>az deployment group what-if</code> עם אותם ארגומנטים, כדי שהתוכנית תהיה בלוג של ה-CI בכל הרצה. תתקן גם את ההערה: האדם הבא יקרא \"keeps the resource group clean\" ויחזיר את Complete." },
        hints: [{ en: "<code>nano pipeline/deploy-app.sh</code>: delete the <code>--mode Complete \\</code> line and add a what-if command above the create.", he: "<code>nano pipeline/deploy-app.sh</code>: מחק את השורה <code>--mode Complete \\</code> והוסף פקודת what-if מעל ה-create." }, { en: "Add <code>az deployment group what-if --resource-group \"rg-shop-${ENV}\" --template-file app.bicep --parameters env=\"${ENV}\"</code> before the create, and remove <code>--mode Complete</code>.", he: "הוסף <code>az deployment group what-if --resource-group \"rg-shop-${ENV}\" --template-file app.bicep --parameters env=\"${ENV}\"</code> לפני ה-create, והסר את <code>--mode Complete</code>." }],
        check: (Q) => { const f = Q.file(DIR + "/pipeline/deploy-app.sh") || ""; const code = f.split("\n").filter(l => !/^\s*#/.test(l)).join("\n"); return !/--mode\s+Complete/i.test(code) && /az deployment group what-if/.test(code) && /az deployment group create/.test(code); } },
      { id: "stacks", t: { en: "Decide: the platform team wants Complete mode's one good property (resources removed from the template get cleaned up) without its danger. What do you recommend?", he: "החלט: צוות הפלטפורמה רוצה את התכונה הטובה היחידה של Complete mode (resources שהוסרו מה-template מנוקים) בלי הסכנה שלו. מה אתה ממליץ?" },
        ask: {
          q: { en: "The modern answer:", he: "התשובה המודרנית:" },
          options: [
            { en: "Keep Complete mode, but give every pipeline its own resource group", he: "להשאיר Complete mode, אבל לתת לכל pipeline resource group משלו" },
            { en: "Deployment stacks: az stack group create tracks the resources the stack manages, --action-on-unmanage decides what happens to ones you remove, and --deny-settings-mode blocks changes from outside the stack", he: "Deployment stacks: הפקודה az stack group create עוקבת אחרי ה-resources שה-stack מנהל, --action-on-unmanage קובע מה קורה לאלה שהסרת, ו---deny-settings-mode חוסם שינויים מחוץ ל-stack" },
            { en: "A nightly script that deletes every resource without an owner tag", he: "סקריפט לילי שמוחק כל resource בלי tag של owner" }
          ],
          answer: 1,
          why: [{ en: "Better than today, and a real pattern, but it still deletes anything added to that group by hand or by another tool, and it forces your group layout to follow your pipelines.", he: "טוב יותר מהיום, וזה pattern אמיתי, אבל זה עדיין מוחק כל דבר שנוסף ל-group ביד או בכלי אחר, וזה מכריח את מבנה ה-groups שלך ללכת אחרי ה-pipelines." }, null, { en: "That's Complete mode with extra steps and a race condition: tags drift, and the script has the same blast radius.", he: "זה Complete mode עם צעדים נוספים ו-race condition: tags זזים, ולסקריפט יש אותו blast radius." }],
          explain: { en: "Right. A stack remembers which resources <b>it</b> deployed, so it only cleans up its own (<code>--action-on-unmanage deleteResources</code>, or <code>detachAll</code> to just let go), never another pipeline's. Deny settings (<code>denyDelete</code> / <code>denyWriteAndDelete</code>) protect the managed resources the way a lock would. It's the ownership model ARM was missing.", he: "נכון. stack זוכר אילו resources <b>הוא</b> עשה להם deploy, אז הוא מנקה רק את שלו (<code>--action-on-unmanage deleteResources</code>, או <code>detachAll</code> כדי רק לשחרר), אף פעם לא של pipeline אחר. ה-deny settings (<code>denyDelete</code> / <code>denyWriteAndDelete</code>) מגינים על ה-resources המנוהלים כמו ש-lock היה מגן. זה מודל הבעלות שהיה חסר ל-ARM." }
        },
        hints: [{ en: "Which Azure feature adds an ownership record to deployments?", he: "איזה פיצ'ר של Azure מוסיף רשומת בעלות ל-deployments?" }] },
      { id: "readonly", t: { en: "Decide: a teammate suggests a <b>ReadOnly</b> lock on the whole prod group instead, \"even safer\". What breaks?", he: "החלט: חבר צוות מציע במקום זה lock מסוג <b>ReadOnly</b> על כל ה-group של prod, \"אפילו יותר בטוח\". מה נשבר?" },
        ask: {
          q: { en: "With a ReadOnly lock on rg-shop-prod:", he: "עם lock מסוג ReadOnly על rg-shop-prod:" },
          options: [
            { en: "Nothing important: reads still work and deploys are rare anyway", he: "שום דבר חשוב: קריאות עדיין עובדות וגם ככה deploys נדירים" },
            { en: "Every deployment fails (all PUTs are blocked), and some \"read\" actions that are really POSTs break too, such as listing storage account keys and some App Service operations", he: "כל deployment נכשל (כל ה-PUTs חסומים), וגם חלק מפעולות ה\"קריאה\" שבעצם הן POST נשברות, כמו הצגת המפתחות של storage account וחלק מהפעולות של App Service" },
            { en: "Only deletes are blocked, exactly like CanNotDelete", he: "רק מחיקות חסומות, בדיוק כמו CanNotDelete" }
          ],
          answer: 1,
          why: [{ en: "ReadOnly blocks every write on the control plane, and some reads are POSTs (listKeys). Apps and tools that read keys fail in confusing ways.", he: "ReadOnly חוסם כל כתיבה ב-control plane, וחלק מהקריאות הן POST (listKeys). אפליקציות וכלים שקוראים מפתחות נכשלים בצורות מבלבלות." }, null, { en: "That's CanNotDelete. ReadOnly also blocks updates.", he: "זה CanNotDelete. ReadOnly חוסם גם עדכונים." }],
          explain: { en: "Right. ReadOnly is for resources that must truly freeze, and it surprises people. Use CanNotDelete on stateful resources (databases, storage with data, Key Vaults), owned by the team that owns the data, and keep the lock itself in IaC (<code>Microsoft.Authorization/locks</code>) so it isn't \"temporarily\" removed and forgotten.", he: "נכון. ReadOnly מיועד ל-resources שחייבים לקפוא באמת, והוא מפתיע אנשים. תשתמש ב-CanNotDelete על resources עם state (בסיסי נתונים, storage עם מידע, Key Vaults), בבעלות הצוות שמחזיק את המידע, ותשמור את ה-lock עצמו ב-IaC (<code>Microsoft.Authorization/locks</code>) כדי שלא יוסר \"זמנית\" וישכחו ממנו." }
        },
        hints: [{ en: "A deployment is a series of PUTs. And is \"list keys\" a GET?", he: "deployment הוא סדרה של PUTs. והאם \"list keys\" זה GET?" }] }
    ],
    tips: [
      { en: "<code>az deployment group list -g RG -o table</code> shows the Mode column: grep your history for Complete before you trust a pipeline.", he: "<code>az deployment group list -g RG -o table</code> מציג את עמודת ה-Mode: חפש Complete בהיסטוריה לפני שאתה סומך על pipeline." },
      { en: "Find every delete a deployment made: <code>az deployment operation group list -g RG -n NAME --query \"[?properties.provisioningOperation=='Delete'].properties.targetResource.id\" -o tsv</code>", he: "מצא כל מחיקה ש-deployment עשה: <code>az deployment operation group list -g RG -n NAME --query \"[?properties.provisioningOperation=='Delete'].properties.targetResource.id\" -o tsv</code>" },
      { en: "Keep locks in Bicep, next to what they protect: <code>resource lock 'Microsoft.Authorization/locks@2020-05-01' = { scope: sql  name: 'nodelete'  properties: { level: 'CanNotDelete' } }</code>", he: "תשמור locks ב-Bicep, ליד מה שהם מגינים עליו: <code>resource lock 'Microsoft.Authorization/locks@2020-05-01' = { scope: sql  name: 'nodelete'  properties: { level: 'CanNotDelete' } }</code>" },
      { en: "Never run Complete mode against a group that more than one pipeline deploys to. If you want cleanup, use deployment stacks: <code>az stack group create --action-on-unmanage detachAll --deny-settings-mode denyDelete ...</code>", he: "אף פעם אל תריץ Complete mode מול group שיותר מ-pipeline אחד עושה לו deploy. אם אתה רוצה ניקוי, תשתמש ב-deployment stacks: <code>az stack group create --action-on-unmanage detachAll --deny-settings-mode denyDelete ...</code>" },
      { en: "<code>az lock list -o table</code> before an incident is over: confirm the guardrail is really there, not just in a PR.", he: "<code>az lock list -o table</code> לפני שסוגרים תקלה: תוודא שמעקה הבטיחות באמת קיים, ולא רק ב-PR." }
    ],
    debrief: {
      en: "You worked a real IaC incident end to end. The evidence came from ARM itself: the deployment history (Mode: Complete) and the operations (two <b>Delete</b>s). The mechanism: Complete mode makes a group match one template, and ARM has no idea which pipeline owns what. You saw it coming in staging with what-if, rebuilt the server from its own template (infrastructure comes back; data needs backups), put a <b>CanNotDelete</b> lock on the stateful resource and proved it turns a silent disaster into a loud failed deployment, then fixed the pipeline. Deployment stacks are the modern way to get cleanup with ownership.",
      he: "עבדת על תקלת IaC אמיתית מתחילתה ועד סופה. הראיות הגיעו מ-ARM עצמו: היסטוריית ה-deployments (Mode: Complete) וה-operations (שני <b>Delete</b>). המנגנון: מצב Complete גורם ל-group להתאים ל-template אחד, ול-ARM אין מושג איזה pipeline מחזיק מה. ראית את זה מגיע ב-staging עם what-if, בנית מחדש את השרת מה-template שלו (תשתית חוזרת; מידע צריך גיבויים), שמת lock מסוג <b>CanNotDelete</b> על ה-resource עם ה-state והוכחת שהוא הופך אסון שקט ל-deployment כושל ורועש, ואז תיקנת את ה-pipeline. ה-deployment stacks הם הדרך המודרנית לקבל ניקוי עם בעלות."
    },
    followups: [
      { level: 2, q: { en: "Incremental vs Complete deployment mode: what's the difference?", he: "Incremental מול Complete: מה ההבדל בין מצבי ה-deployment?" }, a: { en: "Both create or update every resource in the template. Incremental (the default) leaves resources in the group that aren't in the template untouched. Complete deletes them, so the group ends up containing exactly what the template declares. Complete only applies to the top-level resource group; nested deployments into other groups run incrementally.", he: "שניהם יוצרים או מעדכנים כל resource ב-template. Incremental (ברירת המחדל) לא נוגע ב-resources ב-group שלא נמצאים ב-template. Complete מוחק אותם, כך שב-group נשאר בדיוק מה שה-template מצהיר. Complete חל רק על ה-resource group ברמה העליונה; deployments מקוננים ל-groups אחרים רצים ב-Incremental." } },
      { level: 3, q: { en: "What do resource locks protect against, and what don't they?", he: "ממה resource locks מגינים, וממה לא?" }, a: { en: "They protect the control plane: ARM refuses deletes (CanNotDelete) or all writes (ReadOnly) on the resource and everything under its scope, for every identity including Owners, until the lock is removed. They don't protect data: dropping a table, deleting blobs or purging secrets are data-plane operations a lock doesn't see. Anyone with Microsoft.Authorization/locks/delete (Owner, User Access Administrator) can remove the lock, so pair locks with RBAC and alerts on lock deletion.", he: "הם מגינים על ה-control plane: ARM מסרב למחיקות (CanNotDelete) או לכל כתיבה (ReadOnly) על ה-resource ועל כל מה שמתחת ל-scope שלו, לכל identity כולל Owners, עד שה-lock מוסר. הם לא מגינים על המידע: DROP לטבלה, מחיקת blobs או purge ל-secrets הן פעולות data plane שה-lock לא רואה. כל מי שיש לו Microsoft.Authorization/locks/delete (Owner, User Access Administrator) יכול להסיר את ה-lock, אז צריך לשלב locks עם RBAC ועם התראות על מחיקת lock." } },
      { level: 4, q: { en: "Design the resource-group and pipeline layout for an app tier, a data tier and shared networking, owned by three teams.", he: "תכנן את מבנה ה-resource groups וה-pipelines לשכבת אפליקציה, שכבת data ורשת משותפת, בבעלות שלושה צוותים." }, a: { en: "Group by lifecycle and owner: rg-network (network team), rg-data-<env> (data team), rg-app-<env> (backend team). Each pipeline has its own workload identity with write access only to its own groups and read access to what it references (existing). Stateful resources get CanNotDelete locks or stack deny settings, defined in the owning team's IaC. Cross-team values flow through outputs or existing references, never copies. If cleanup is wanted, each team uses its own deployment stack; nobody runs Complete mode on a shared group. What-if runs in every PR, CODEOWNERS covers shared modules, and Azure Policy enforces the non-negotiables (no public storage, TLS 1.2) at the platform level.", he: "לחלק לפי מחזור חיים ובעלים: rg-network (צוות הרשת), rg-data-<env> (צוות ה-data), rg-app-<env> (צוות ה-backend). לכל pipeline יש workload identity משלו עם הרשאת כתיבה רק ל-groups שלו והרשאת קריאה למה שהוא מפנה אליו (existing). resources עם state מקבלים locks מסוג CanNotDelete או deny settings של stack, שמוגדרים ב-IaC של הצוות הבעלים. ערכים בין צוותים עוברים דרך outputs או הפניות existing, אף פעם לא העתקות. אם רוצים ניקוי, כל צוות משתמש ב-deployment stack משלו; אף אחד לא מריץ Complete mode על group משותף. what-if רץ בכל PR, CODEOWNERS מכסה modules משותפים, ו-Azure Policy אוכף את מה שלא נתון למשא ומתן (בלי storage ציבורי, TLS 1.2) ברמת הפלטפורמה." } }
    ],
    solution: [
      "az resource list -g rg-shop-prod -o table",
      "az deployment group list -g rg-shop-prod -o table",
      "az deployment operation group list -g rg-shop-prod -n app-pipeline-1842 --query \"[?properties.provisioningOperation=='Delete'].properties.targetResource\"",
      { answer: "why" },
      "az deployment group what-if -g rg-shop-staging -f app.bicep -p env=staging --mode Complete",
      "az deployment group create -g rg-shop-prod -p data.prod.bicepparam -n data-recovery -o none",
      "az lock create -n nodelete-sql -t CanNotDelete -g rg-shop-prod --resource sql-shop-prod --resource-type Microsoft.Sql/servers --notes \"owned by the data pipeline\"",
      "az lock create -n nodelete-sql -t CanNotDelete -g rg-shop-staging --resource sql-shop-staging --resource-type Microsoft.Sql/servers",
      "az deployment group create -g rg-shop-staging -f app.bicep -p env=staging --mode Complete -n app-pipeline-local",
      "az lock list -o table",
      { edit: DIR + "/pipeline/deploy-app.sh", replace: [["# \"Complete\" keeps the resource group clean: anything not in app.bicep gets removed.\naz deployment group create \\\n", "# Incremental only: other pipelines deploy into this group too (Complete mode deleted sql-shop-prod).\naz deployment group what-if \\\n  --resource-group \"rg-shop-${ENV}\" \\\n  --template-file app.bicep \\\n  --parameters env=\"${ENV}\"\n\naz deployment group create \\\n"], ["  --mode Complete \\\n", ""]] },
      { answer: "stacks" }, { answer: "readonly" }
    ]
  });

  // ======================================================================
  // 5. Senior: subscription scope, modules, outputs and a Key Vault reference
  // ======================================================================
  const MAIN5 = `targetScope = 'subscription'

@allowed([
  'dev'
  'prod'
])
param env string
param location string = deployment().location

@description('The platform team\\'s shared Key Vault (we only read from it)')
param kvName string
param kvResourceGroup string = 'rg-platform-shared'

resource rg 'Microsoft.Resources/resourceGroups@2024-03-01' = {
  name: 'rg-orders-\${env}'
  location: location
  tags: {
    app: 'orders'
    env: env
  }
}

module storage 'modules/storage.bicep' = {
  name: 'storage'
  scope: rg
  params: {
    prefix: 'storders\${env}'
    location: location
  }
}

module app 'modules/app.bicep' = {
  name: 'app'
  scope: rg
  params: {
    name: 'app-orders-\${env}'
    location: location
    storageBlobEndpoint: storage.outputs.blobEndpoint
    kvName: kvName
  }
}

output appUrl string = app.outputs.url
`;
  const STORAGE5 = `param prefix string
param location string = resourceGroup().location

resource st 'Microsoft.Storage/storageAccounts@2023-05-01' = {
  name: take('\${prefix}\${uniqueString(resourceGroup().id)}', 24)
  location: location
  sku: {
    name: 'Standard_LRS'
  }
  kind: 'StorageV2'
  properties: {
    minimumTlsVersion: 'TLS1_2'
    allowBlobPublicAccess: false
  }
}

output storageName string = st.name
`;
  const APP5 = `param name string
param location string = resourceGroup().location
param storageBlobEndpoint string
param kvName string

resource plan 'Microsoft.Web/serverfarms@2023-12-01' = {
  name: 'plan-\${name}'
  location: location
  sku: {
    name: 'B1'
  }
  kind: 'linux'
  properties: {
    reserved: true
  }
}

resource app 'Microsoft.Web/sites@2023-12-01' = {
  name: name
  location: location
  kind: 'app,linux'
  identity: {
    type: 'SystemAssigned'
  }
  properties: {
    serverFarmId: plan.id
    httpsOnly: true
    siteConfig: {
      linuxFxVersion: 'NODE|20-lts'
      appSettings: [
        {
          name: 'STORAGE_URL'
          value: storageBlobEndpoint
        }
        {
          name: 'DB_PASSWORD'
          value: '@Microsoft.KeyVault(VaultName=\${kvName};SecretName=orders-db-password)'
        }
      ]
    }
  }
}

output url string = 'https://\${app.properties.defaultHostName}'
output principalId string = app.identity.principalId
`;
  const KVACCESS5 = `// From the platform team: grant a managed identity read access to secrets in one vault.
// Deploy it as a module scoped to the vault's resource group.
param kvName string
param principalId string

var secretsUserRoleId = '4633458b-17de-408a-b874-0445c86b69e6' // Key Vault Secrets User

resource kv 'Microsoft.KeyVault/vaults@2023-07-01' existing = {
  name: kvName
}

resource secretsUser 'Microsoft.Authorization/roleAssignments@2022-04-01' = {
  name: guid(kv.id, principalId, secretsUserRoleId)
  scope: kv
  properties: {
    roleDefinitionId: subscriptionResourceId('Microsoft.Authorization/roleDefinitions', secretsUserRoleId)
    principalId: principalId
    principalType: 'ServicePrincipal'
  }
}
`;
  const PARAMS5 = `using './main.bicep'

param env = 'dev'
param kvName = 'kv-platform-shared'
`;
  const site5 = (Q) => Q.arm.res("rg-orders-dev", "Microsoft.Web/sites", "app-orders-dev");
  const HOST5 = "app-orders-dev.azurewebsites.net";
  I.labs.push({
    id: "bicep-modules-keyvault", topic: "bicep", level: 3, icon: "💪", minutes: 35,
    title: { en: "Modules, outputs and a Key Vault reference that won't resolve", he: "Modules, outputs והפניה ל-Key Vault שלא נפתרת" },
    brief: {
      en: "The backend team is launching <b>orders</b>. Their template creates its own resource group at <b>subscription scope</b>, then calls two modules: <code>modules/storage.bicep</code> and <code>modules/app.bicep</code>. The app reads its database password from the platform team's shared Key Vault through an App Service <b>Key Vault reference</b>. Right now the template doesn't even compile. Your mission: wire the modules together with outputs, deploy at subscription scope, and get <code>https://" + HOST5 + "/health</code> to return 200.",
      he: "צוות ה-backend משיק את <b>orders</b>. ה-template שלהם יוצר resource group משלו ב-<b>subscription scope</b>, ואז קורא לשני modules: <code>modules/storage.bicep</code> ו-<code>modules/app.bicep</code>. האפליקציה קוראת את סיסמת בסיס הנתונים מה-Key Vault המשותף של צוות הפלטפורמה דרך <b>Key Vault reference</b> של App Service. כרגע ה-template אפילו לא מתקמפל. המשימה שלך: לחבר את ה-modules עם outputs, לעשות deploy ב-subscription scope, ולגרום ל-<code>https://" + HOST5 + "/health</code> להחזיר 200."
    },
    lessons: ["bicep-deep", "azure-key-vault", "azure-functions-app-service", "iac-native-tools-compare"],
    commands: ["az bicep build --file main.bicep", "nano modules/storage.bicep", "az deployment sub what-if -l westeurope -f main.bicep -p main.bicepparam", "az deployment sub create -l westeurope -f main.bicep -p main.bicepparam", "az deployment sub show -n main --query properties.outputs", "az deployment group show -g <rg> -n app --query properties.outputs", "curl https://" + HOST5 + "/health", "az webapp config appsettings list -g <rg> -n <app>", "az webapp identity show -g <rg> -n <app>", "az keyvault show -n <vault>", "az role assignment create --assignee-object-id <id> --assignee-principal-type ServicePrincipal --role \"Key Vault Secrets User\" --scope <vault id>", "az webapp restart -g <rg> -n <app>"],
    view: [],
    editable: [DIR + "/main.bicep", DIR + "/main.bicepparam", DIR + "/modules/storage.bicep", DIR + "/modules/app.bicep", DIR + "/modules/kv-access.bicep"],
    setup(W, E) {
      const A = E.arm; A.init(W, { subName: "sub-orders-dev" });
      A.addGroup(W, "rg-platform-shared", "westeurope");
      vault(E, W, "rg-platform-shared", "kv-platform-shared", false);
      A.secret(W, "kv-platform-shared", "orders-db-password", "0rders!Db#2026");
      workdir(W, E, { "main.bicep": MAIN5, "main.bicepparam": PARAMS5, "modules/storage.bicep": STORAGE5, "modules/app.bicep": APP5, "modules/kv-access.bicep": KVACCESS5 });
    },
    tasks: [
      { id: "build", t: { en: "Build <code>main.bicep</code>. Which module, and which missing piece, does the error point to?", he: "תריץ build ל-<code>main.bicep</code>. לאיזה module, ולאיזה חלק חסר, השגיאה מפנה?" },
        why: { en: "<b>BCP053</b>: <code>storage.outputs</code> has no <code>blobEndpoint</code>; the module only outputs <code>storageName</code>. A module is a black box: the parent can only see its <code>param</code>s (inputs) and its <code>output</code>s. The compiler checks both sides, so this is caught before Azure is called.", he: "<b>BCP053</b>: ל-<code>storage.outputs</code> אין <code>blobEndpoint</code>; ה-module מוציא רק <code>storageName</code>. module הוא קופסה שחורה: ההורה רואה רק את ה-<code>param</code>-ים שלו (קלט) ואת ה-<code>output</code>-ים שלו. הקומפיילר בודק את שני הצדדים, אז זה נתפס לפני שפונים ל-Azure." },
        hints: [{ en: "<code>az bicep build --file main.bicep</code>", he: "<code>az bicep build --file main.bicep</code>" }],
        check: (Q) => !!Q.arm.lastCmd(/bicep build\b.*main\.bicep/) },
      { id: "output", t: { en: "Add the missing output to <code>modules/storage.bicep</code>: the account's blob endpoint. Build <code>main.bicep</code> again until it's clean.", he: "תוסיף את ה-output החסר ל-<code>modules/storage.bicep</code>: ה-blob endpoint של ה-account. תריץ build ל-<code>main.bicep</code> שוב עד שהוא נקי." },
        why: { en: "<code>st.properties.primaryEndpoints.blob</code> is a <b>runtime</b> property: Azure only knows it after the account exists. Bicep turns it into <code>reference(...)</code> in the JSON and orders the deployments for you: the app module waits for the storage module because it uses its output. You never write <code>dependsOn</code> for this.", he: "<code>st.properties.primaryEndpoints.blob</code> הוא property של <b>זמן ריצה</b>: Azure יודע אותו רק אחרי שה-account קיים. Bicep הופך אותו ל-<code>reference(...)</code> ב-JSON ומסדר בשבילך את ה-deployments: ה-module של האפליקציה מחכה ל-module של ה-storage כי הוא משתמש ב-output שלו. אתה אף פעם לא כותב <code>dependsOn</code> בשביל זה." },
        hints: [{ en: "One line at the bottom of <code>modules/storage.bicep</code>: <code>output blobEndpoint string = ...</code>", he: "שורה אחת בסוף <code>modules/storage.bicep</code>: <code>output blobEndpoint string = ...</code>" }, { en: "<code>output blobEndpoint string = st.properties.primaryEndpoints.blob</code>, then <code>az bicep build --file main.bicep</code>", he: "<code>output blobEndpoint string = st.properties.primaryEndpoints.blob</code>, ואז <code>az bicep build --file main.bicep</code>" }],
        check: (Q) => { const b = Q.arm.build(DIR + "/main.bicep"); return !!b && b.errors === 0; } },
      { id: "deploy", t: { en: "Deploy at <b>subscription scope</b> in <code>westeurope</code> with <code>main.bicepparam</code>. (Try <code>az deployment group create</code> first if you're curious why it can't work.)", he: "תעשה deploy ב-<b>subscription scope</b> ב-<code>westeurope</code> עם <code>main.bicepparam</code>. (תנסה קודם <code>az deployment group create</code> אם מעניין אותך למה זה לא יכול לעבוד.)" },
        why: { en: "<code>targetScope = 'subscription'</code> lets one deployment create the resource group <b>and</b> fill it: <code>scope: rg</code> sends each module into the new group. <code>-l</code> is required because a subscription deployment's own record has to live in a region. You now have three deployment records: <code>main</code> at the subscription, and <code>storage</code> and <code>app</code> inside <code>rg-orders-dev</code>.", he: "<code>targetScope = 'subscription'</code> מאפשר ל-deployment אחד ליצור את ה-resource group <b>וגם</b> למלא אותו: <code>scope: rg</code> שולח כל module לתוך ה-group החדש. <code>-l</code> חובה כי הרשומה של deployment ברמת subscription צריכה לשבת ב-region כלשהו. עכשיו יש לך שלוש רשומות deployment: <code>main</code> ב-subscription, ו-<code>storage</code> ו-<code>app</code> בתוך <code>rg-orders-dev</code>." },
        hints: [{ en: "<code>az deployment sub create</code> takes <code>-l</code> instead of <code>-g</code>.", he: "<code>az deployment sub create</code> מקבל <code>-l</code> במקום <code>-g</code>." }, { en: "<code>az deployment sub create -l westeurope -f main.bicep -p main.bicepparam</code>", he: "<code>az deployment sub create -l westeurope -f main.bicep -p main.bicepparam</code>" }],
        check: (Q) => !!Q.arm.rg("rg-orders-dev") && !!site5(Q) && (Q.arm.dep(null, "main", "sub") || {}).state === "Succeeded" },
      { id: "outputs", t: { en: "Read the app URL from the subscription deployment's outputs.", he: "קרא את ה-URL של האפליקציה מה-outputs של ה-deployment ברמת ה-subscription." },
        why: { en: "<code>appUrl</code> bubbled up: <code>app.bicep</code> output it, <code>main.bicep</code> re-exported it. Outputs are the contract between layers and pipelines: the next job reads them with <code>--query ... -o tsv</code> instead of guessing names.", he: "<code>appUrl</code> עלה למעלה: <code>app.bicep</code> הוציא אותו, ו-<code>main.bicep</code> ייצא אותו הלאה. outputs הם החוזה בין שכבות ובין pipelines: ה-job הבא קורא אותם עם <code>--query ... -o tsv</code> במקום לנחש שמות." },
        hints: [{ en: "<code>az deployment sub show</code> takes only the name.", he: "<code>az deployment sub show</code> מקבל רק את השם." }, { en: "<code>az deployment sub show -n main --query properties.outputs.appUrl.value -o tsv</code>", he: "<code>az deployment sub show -n main --query properties.outputs.appUrl.value -o tsv</code>" }],
        check: (Q) => Q.arm.ok(/deployment (sub|group) show\b.*outputs/) },
      { id: "health", t: { en: "Call the app's health endpoint, then look at the app settings Azure gave it.", he: "תקרא ל-health endpoint של האפליקציה, ואז תסתכל על ה-app settings ש-Azure נתן לה." },
        why: { en: "500: <code>DB_PASSWORD</code> wasn't resolved (<b>AccessToKeyVaultDenied</b>), so the app got the literal <code>@Microsoft.KeyVault(...)</code> string as its password. The app settings show the reference itself, not the secret: App Service resolves it at startup, using the app's <b>own</b> managed identity.", he: "500: ה-<code>DB_PASSWORD</code> לא נפתר (<b>AccessToKeyVaultDenied</b>), אז האפליקציה קיבלה כסיסמה את המחרוזת המילולית <code>@Microsoft.KeyVault(...)</code>. ה-app settings מראים את ההפניה עצמה, לא את ה-secret: App Service פותר אותה כשהאפליקציה עולה, עם ה-managed identity <b>של האפליקציה עצמה</b>." },
        hints: [{ en: "<code>curl</code> the <code>/health</code> path, then <code>az webapp config appsettings list</code>.", he: "<code>curl</code> לנתיב <code>/health</code>, ואז <code>az webapp config appsettings list</code>." }, { en: "<code>curl https://" + HOST5 + "/health</code>, then <code>az webapp config appsettings list -g rg-orders-dev -n app-orders-dev -o table</code>", he: "<code>curl https://" + HOST5 + "/health</code>, ואז <code>az webapp config appsettings list -g rg-orders-dev -n app-orders-dev -o table</code>" }],
        check: (Q) => Q.ran(/^curl\b.*app-orders-dev\.azurewebsites\.net/) && Q.arm.ok(/webapp config appsettings list/) },
      { id: "cause", t: { en: "Decide: why can't the app read the secret? (<code>az keyvault show -n kv-platform-shared</code> may tempt you.)", he: "החלט: למה האפליקציה לא יכולה לקרוא את ה-secret? (<code>az keyvault show -n kv-platform-shared</code> עלול לפתות אותך.)" },
        ask: {
          q: { en: "The cause:", he: "הסיבה:" },
          options: [
            { en: "The vault has enabledForTemplateDeployment: false", he: "ל-vault יש enabledForTemplateDeployment: false" },
            { en: "The app's system-assigned managed identity has no role on the vault, and the vault uses Azure RBAC", he: "ל-managed identity מסוג system-assigned של האפליקציה אין role על ה-vault, וה-vault עובד עם Azure RBAC" },
            { en: "The secret orders-db-password doesn't exist", he: "ה-secret בשם orders-db-password לא קיים" }
          ],
          answer: 1,
          why: [{ en: "That flag is about ARM reading secrets <b>during a deployment</b> (the previous lab). Here nothing reads the secret at deploy time: the app reads it at runtime with its own identity.", he: "הדגל הזה עוסק ב-ARM שקורא secrets <b>בזמן deployment</b> (המעבדה הקודמת). כאן אף אחד לא קורא את ה-secret בזמן ה-deploy: האפליקציה קוראת אותו בזמן ריצה עם ה-identity שלה." }, null, { en: "Then the status would be SecretNotFound. Check with <code>az keyvault secret list --vault-name kv-platform-shared</code>: it's there.", he: "אז הסטטוס היה SecretNotFound. תבדוק עם <code>az keyvault secret list --vault-name kv-platform-shared</code>: הוא שם." }],
          explain: { en: "Right. A brand-new identity has no permissions. With an RBAC vault, it needs <b>Key Vault Secrets User</b> on the vault (or higher scope). Two different doors: ARM-at-deploy-time vs your-app-at-runtime.", he: "נכון. ל-identity חדש לגמרי אין הרשאות. ב-vault עם RBAC, הוא צריך <b>Key Vault Secrets User</b> על ה-vault (או על scope גבוה יותר). שתי דלתות שונות: ARM בזמן ה-deploy מול האפליקציה שלך בזמן ריצה." }
        },
        hints: [{ en: "Who reads the secret, and when: ARM during the deployment, or the app after it starts?", he: "מי קורא את ה-secret, ומתי: ARM בזמן ה-deployment, או האפליקציה אחרי שהיא עולה?" }] },
      { id: "grant", t: { en: "Grant the app's identity <b>Key Vault Secrets User</b> on <code>kv-platform-shared</code>. The IaC way: call <code>modules/kv-access.bicep</code> from <code>main.bicep</code> (scope: the vault's group, params from the app module's outputs) and redeploy. The quick way: <code>az role assignment create</code>.", he: "תן ל-identity של האפליקציה <b>Key Vault Secrets User</b> על <code>kv-platform-shared</code>. הדרך של IaC: לקרוא ל-<code>modules/kv-access.bicep</code> מתוך <code>main.bicep</code> (scope: ה-group של ה-vault, parameters מה-outputs של ה-module של האפליקציה) ולעשות deploy מחדש. הדרך המהירה: <code>az role assignment create</code>." },
        why: { en: "The role assignment is an <b>extension resource</b> on the vault (<code>scope: kv</code>), and the vault lives in another resource group, so it must be deployed by a module scoped to <code>rg-platform-shared</code>: a resource can't target a different group directly (<b>BCP139</b>). <code>guid(kv.id, principalId, roleId)</code> gives a stable name, so redeploys don't create duplicates. The CLI fix works too, but it's drift: the next environment won't have it.", he: "ה-role assignment הוא <b>extension resource</b> על ה-vault (<code>scope: kv</code>), וה-vault יושב ב-resource group אחר, אז חייבים לעשות לו deploy דרך module עם scope של <code>rg-platform-shared</code>: resource לא יכול לכוון ל-group אחר ישירות (<b>BCP139</b>). <code>guid(kv.id, principalId, roleId)</code> נותן שם יציב, אז deploy חוזר לא יוצר כפילויות. התיקון ב-CLI עובד גם, אבל הוא drift: לסביבה הבאה לא יהיה אותו." },
        hints: [{ en: "In <code>main.bicep</code>, add <code>module kvAccess 'modules/kv-access.bicep' = { ... }</code> with <code>name</code>, <code>scope: resourceGroup(kvResourceGroup)</code> and <code>params</code>.", he: "ב-<code>main.bicep</code>, הוסף <code>module kvAccess 'modules/kv-access.bicep' = { ... }</code> עם <code>name</code>, <code>scope: resourceGroup(kvResourceGroup)</code> ו-<code>params</code>." }, { en: "<code>params: { kvName: kvName  principalId: app.outputs.principalId }</code> (one per line), then <code>az deployment sub create -l westeurope -f main.bicep -p main.bicepparam</code>", he: "<code>params: { kvName: kvName  principalId: app.outputs.principalId }</code> (אחד בכל שורה), ואז <code>az deployment sub create -l westeurope -f main.bicep -p main.bicepparam</code>" }],
        check: (Q) => { const s = site5(Q), v = Q.arm.vault("kv-platform-shared"); if (!s || !s.identity || !v) return false; return Q.arm.ras().some(r => r.principalId === s.identity.principalId && /4633458b-17de-408a-b874-0445c86b69e6$/.test(r.roleDefinitionId) && v.id.toLowerCase().startsWith(r.scope.toLowerCase())); } },
      { id: "ok", t: { en: "Call <code>/health</code> again. Still 500? App Service doesn't re-read Key Vault references on its own right away: make it.", he: "תקרא ל-<code>/health</code> שוב. עדיין 500? App Service לא קורא מחדש הפניות ל-Key Vault מעצמו מיד: תגרום לו." },
        why: { en: "Key Vault references are resolved when the app starts and then cached (refreshed about every 24 hours, or on a config change). The role assignment didn't change the site, so nothing restarted it. <code>az webapp restart</code> re-resolves the reference and <code>/health</code> returns 200. Remember this the next time a secret rotation \"didn't work\".", he: "הפניות ל-Key Vault נפתרות כשהאפליקציה עולה ואז נשמרות ב-cache (מתרעננות בערך כל 24 שעות, או בשינוי הגדרות). ה-role assignment לא שינה את ה-site, אז שום דבר לא עשה לו restart. <code>az webapp restart</code> פותר מחדש את ההפניה ו-<code>/health</code> מחזיר 200. תזכור את זה בפעם הבאה ש-rotation של secret \"לא עבד\"." },
        hints: [{ en: "<code>az webapp restart</code> with the group and the app name.", he: "<code>az webapp restart</code> עם ה-group ושם האפליקציה." }, { en: "<code>az webapp restart -g rg-orders-dev -n app-orders-dev</code>, then <code>curl https://" + HOST5 + "/health</code>", he: "<code>az webapp restart -g rg-orders-dev -n app-orders-dev</code>, ואז <code>curl https://" + HOST5 + "/health</code>" }],
        check: (Q) => Q.arm.health(HOST5) === 200 && after(Q, /webapp restart|deployment sub create/, /^curl\b.*app-orders-dev\.azurewebsites\.net\/health/) },
      { id: "tf", t: { en: "Decide: a new SRE asks why this team uses Bicep and not Terraform. What's the most honest trade-off?", he: "החלט: SRE חדש שואל למה הצוות הזה משתמש ב-Bicep ולא ב-Terraform. מה הטרייד-אוף הכי כן?" },
        ask: {
          q: { en: "Bicep vs Terraform for an Azure-only team:", he: "Bicep מול Terraform לצוות שעובד רק על Azure:" },
          options: [
            { en: "Bicep is always better on Azure because it's from Microsoft", he: "Bicep תמיד עדיף על Azure כי הוא של Microsoft" },
            { en: "Bicep: no state file, day-zero support for new Azure APIs, what-if from ARM itself; Terraform: one workflow across clouds and SaaS (DNS, GitHub, Datadog), plan against its state, moved/import blocks, and a huge module ecosystem, at the cost of managing state", he: "Bicep: בלי state file, תמיכה מהיום הראשון ב-APIs חדשים של Azure, what-if מ-ARM עצמו; Terraform: workflow אחד לכל העננים וה-SaaS (DNS, GitHub, Datadog), plan מול ה-state שלו, בלוקים של moved/import, ואקוסיסטם ענק של modules, במחיר של ניהול state" },
            { en: "Terraform can't deploy App Service with Key Vault references", he: "Terraform לא יכול לעשות deploy ל-App Service עם הפניות ל-Key Vault" }
          ],
          answer: 1,
          why: [{ en: "Tool loyalty isn't an argument. Plenty of Azure shops run Terraform (azurerm / azapi) very well.", he: "נאמנות לכלי היא לא טיעון. הרבה ארגונים על Azure מריצים Terraform (azurerm / azapi) טוב מאוד." }, null, { en: "It can: app_settings with the same @Microsoft.KeyVault(...) string, and azurerm_role_assignment for the identity.", he: "הוא יכול: שדה app_settings עם אותה מחרוזת @Microsoft.KeyVault(...), ו-azurerm_role_assignment ל-identity." }],
          explain: { en: "Right. Pick by the team's surface: Azure-only and close to ARM → Bicep (plus deployment stacks for lifecycle). Multi-cloud or lots of non-Azure providers → Terraform. Either way the habits are the same: plan/what-if in every PR, modules with clear inputs and outputs, secrets by reference.", he: "נכון. בוחרים לפי השטח של הצוות: רק Azure וקרוב ל-ARM ← Bicep (ועוד deployment stacks בשביל מחזור החיים). multi-cloud או הרבה providers שאינם Azure ← Terraform. בכל מקרה ההרגלים זהים: להריץ plan/what-if בכל PR, לבנות modules עם קלט ופלט ברורים, ולהעביר סודות דרך הפניה." }
        },
        hints: [{ en: "Think about state, scope (one cloud or many) and how fast new Azure features arrive.", he: "תחשוב על state, על ה-scope (ענן אחד או הרבה) ועל כמה מהר פיצ'רים חדשים של Azure מגיעים." }] }
    ],
    tips: [
      { en: "Subscription scope: <code>az deployment sub what-if -l westeurope -f main.bicep -p main.bicepparam</code> shows every scope it touches, including the new resource group.", he: "subscription scope: <code>az deployment sub what-if -l westeurope -f main.bicep -p main.bicepparam</code> מציג כל scope שהוא נוגע בו, כולל ה-resource group החדש." },
      { en: "Pass module outputs, don't rebuild names: <code>storage.outputs.blobEndpoint</code> also gives Bicep the deploy order for free.", he: "תעביר outputs של modules, אל תבנה שמות מחדש: <code>storage.outputs.blobEndpoint</code> גם נותן ל-Bicep את סדר ה-deploy בחינם." },
      { en: "Find an app's identity fast: <code>az webapp identity show -g rg-orders-dev -n app-orders-dev --query principalId -o tsv</code>", he: "מצא את ה-identity של אפליקציה מהר: <code>az webapp identity show -g rg-orders-dev -n app-orders-dev --query principalId -o tsv</code>" },
      { en: "Role assignment names: <code>guid(scope.id, principalId, roleId)</code>. Stable names make the assignment idempotent instead of failing with RoleAssignmentExists.", he: "שמות של role assignments: <code>guid(scope.id, principalId, roleId)</code>. שם יציב הופך את ה-assignment ל-idempotent, והוא לא נכשל עם RoleAssignmentExists בהרצה השנייה." },
      { en: "Key Vault references are cached: after fixing access or rotating a secret, <code>az webapp restart</code> (or change any app setting) to re-resolve.", he: "הפניות ל-Key Vault נשמרות ב-cache: אחרי תיקון גישה או rotation של secret, <code>az webapp restart</code> (או שינוי של app setting כלשהו) כדי לפתור מחדש." },
      { en: "Bicep in VS Code: <b>Ctrl+Space</b> inside <code>params: {}</code> of a module lists the module's parameters, and hovering an output shows its type.", he: "Bicep ב-VS Code: <b>Ctrl+Space</b> בתוך <code>params: {}</code> של module מציג את ה-parameters של ה-module, ומעבר עם העכבר על output מראה את הטיפוס שלו." }
    ],
    debrief: {
      en: "You built a small layered deployment: a subscription-scope template that creates its group and sends modules into it, with outputs as the only interface between them. You met two different Key Vault doors: ARM reading a secret during a deployment (<code>enabledForTemplateDeployment</code>), and an app reading a secret at runtime with its own managed identity and an RBAC role. The role assignment had to live in a module scoped to the vault's group, and the app needed a restart because Key Vault references are resolved at startup and cached.",
      he: "בנית deployment קטן בשכבות: template ב-subscription scope שיוצר את ה-group שלו ושולח לתוכו modules, עם outputs כממשק היחיד ביניהם. פגשת שתי דלתות שונות ל-Key Vault: ARM שקורא secret בזמן deployment (<code>enabledForTemplateDeployment</code>), ואפליקציה שקוראת secret בזמן ריצה עם ה-managed identity שלה ו-role ב-RBAC. ה-role assignment היה צריך לשבת ב-module עם scope של ה-group של ה-vault, והאפליקציה הייתה צריכה restart כי הפניות ל-Key Vault נפתרות כשהיא עולה ונשמרות ב-cache."
    },
    followups: [
      { level: 2, q: { en: "What is a Bicep module, and how do modules pass data to each other?", he: "מה זה module ב-Bicep, ואיך modules מעבירים מידע זה לזה?" }, a: { en: "A module is another .bicep file deployed as a nested deployment, with its own params (inputs) and outputs. The parent passes values in via params and reads results via mod.outputs.x. Using an output creates an implicit dependency, so ARM deploys the producing module first. A module can target a different scope (another resource group or the subscription) with scope:.", he: "module הוא קובץ .bicep אחר שעושים לו deploy כ-deployment מקונן, עם params (קלט) ו-outputs משלו. ההורה מעביר ערכים פנימה דרך params וקורא תוצאות דרך mod.outputs.x של ה-module. שימוש ב-output יוצר תלות מרומזת, אז ARM עושה deploy ל-module שמייצר אותו קודם. module יכול לכוון ל-scope אחר (resource group אחר או ה-subscription) עם scope:." } },
      { level: 3, q: { en: "Key Vault reference in a deployment vs a Key Vault reference in App Service: what's the difference?", he: "הפניה ל-Key Vault ב-deployment מול הפניה ל-Key Vault ב-App Service: מה ההבדל?" }, a: { en: "A deployment-time reference (getSecret in .bicepparam, or a reference in a JSON parameter file) is read by ARM during the deployment and passed to a resource property; it needs enabledForTemplateDeployment and the deployer's Microsoft.KeyVault/vaults/deploy/action permission. An App Service reference (@Microsoft.KeyVault(...) in an app setting) is resolved by the platform at runtime with the app's managed identity, which needs a data-plane role (Key Vault Secrets User) or an access policy; it's cached and refreshed on restart, config change or about every 24 hours.", he: "הפניה בזמן deployment (getSecret ב-.bicepparam, או reference בקובץ parameters ב-JSON) נקראת על ידי ARM בזמן ה-deployment ומועברת ל-property של resource; היא צריכה enabledForTemplateDeployment ואת ההרשאה Microsoft.KeyVault/vaults/deploy/action של מי שעושה deploy. הפניה של App Service (@Microsoft.KeyVault(...) ב-app setting) נפתרת על ידי הפלטפורמה בזמן ריצה עם ה-managed identity של האפליקציה, שצריך role ב-data plane (Key Vault Secrets User) או access policy; היא נשמרת ב-cache ומתרעננת ב-restart, בשינוי הגדרות או בערך כל 24 שעות." } },
      { level: 3, q: { en: "Why couldn't the role assignment be a plain resource in app.bicep?", he: "למה ה-role assignment לא יכול היה להיות resource רגיל ב-app.bicep?" }, a: { en: "It's an extension resource scoped to the vault, and the vault is in rg-platform-shared while app.bicep deploys into rg-orders-dev. A Bicep file deploys to exactly one scope; reaching another resource group requires a module with scope: resourceGroup('rg-platform-shared'). That's also a useful boundary: the platform team can own kv-access.bicep and review who gets access.", he: "זה extension resource עם scope של ה-vault, וה-vault נמצא ב-rg-platform-shared בזמן ש-app.bicep עושה deploy ל-rg-orders-dev. קובץ Bicep עושה deploy ל-scope אחד בדיוק; כדי להגיע ל-resource group אחר צריך module עם scope: resourceGroup('rg-platform-shared'). זה גם גבול שימושי: צוות הפלטפורמה יכול להחזיק את kv-access.bicep ולעשות review למי מקבל גישה." } },
      { level: 4, q: { en: "How would you let 30 app teams self-serve access to a shared Key Vault without giving them Owner on it?", he: "איך היית מאפשר ל-30 צוותי אפליקציה לקבל גישה ל-Key Vault משותף בשירות עצמי, בלי לתת להם Owner עליו?" }, a: { en: "Prefer one vault per app and environment, which removes most of the problem. If a shared vault is required: the platform team publishes a versioned kv-access module (in a Bicep registry or template spec) that can only assign Secrets User at secret or vault scope; app pipelines run with an identity that has a custom role allowing only roleAssignments/write constrained by an ABAC condition to that role id (or use a delegated 'Role Based Access Control Administrator' with conditions). Every assignment is in IaC with guid() names, reviewed via CODEOWNERS, and audited with Azure Policy and access reviews.", he: "עדיף vault אחד לכל אפליקציה וסביבה, וזה מעלים את רוב הבעיה. אם חייבים vault משותף: צוות הפלטפורמה מפרסם module של kv-access עם גרסאות (ב-Bicep registry או template spec) שיכול לתת רק Secrets User ברמת secret או vault; ה-pipelines של האפליקציות רצים עם identity שיש לו custom role שמתיר רק roleAssignments/write, מוגבל עם תנאי ABAC ל-role id הזה (או 'Role Based Access Control Administrator' מואצל עם תנאים). כל assignment נמצא ב-IaC עם שמות guid(), עובר review דרך CODEOWNERS, ונבדק באופן קבוע עם Azure Policy ועם access reviews." } }
    ],
    solution: [
      "az bicep build --file main.bicep",
      { edit: DIR + "/modules/storage.bicep", replace: [["output storageName string = st.name\n", "output storageName string = st.name\noutput blobEndpoint string = st.properties.primaryEndpoints.blob\n"]] },
      "az bicep build --file main.bicep",
      "az deployment group create -g rg-orders-dev -f main.bicep -p main.bicepparam",
      "az deployment sub create -l westeurope -f main.bicep -p main.bicepparam -o none",
      "az deployment sub show -n main --query properties.outputs.appUrl.value -o tsv",
      "curl https://" + HOST5 + "/health",
      "az webapp config appsettings list -g rg-orders-dev -n app-orders-dev -o table",
      "az keyvault show -n kv-platform-shared --query properties.enableRbacAuthorization",
      { answer: "cause" },
      { edit: DIR + "/main.bicep", replace: [["output appUrl string = app.outputs.url\n", "// The vault is in another resource group, so the role assignment needs a module scoped there.\nmodule kvAccess 'modules/kv-access.bicep' = {\n  name: 'kv-access-orders-${env}'\n  scope: resourceGroup(kvResourceGroup)\n  params: {\n    kvName: kvName\n    principalId: app.outputs.principalId\n  }\n}\n\noutput appUrl string = app.outputs.url\n"]] },
      "az deployment sub what-if -l westeurope -f main.bicep -p main.bicepparam",
      "az deployment sub create -l westeurope -f main.bicep -p main.bicepparam -o none",
      "curl https://" + HOST5 + "/health",
      "az webapp restart -g rg-orders-dev -n app-orders-dev",
      "curl https://" + HOST5 + "/health",
      { answer: "tf" }
    ]
  });
})();
