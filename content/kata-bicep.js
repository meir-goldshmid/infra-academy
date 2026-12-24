/* Dojo katas: Bicep. Built by the Bicep compiler; the ARM engine then predicts the deployed resources. Format: CONTENT_SCHEMA.md, "Katas". */
window.INFRA = window.INFRA || { lessons: [], glossary: [], scenarios: [] };
INFRA.katas = INFRA.katas || [];
{ // the block keeps these helpers out of the page's global scope
const RGS = "/subscriptions/00000000-0000-0000-0000-000000000002/resourceGroups/", HOME = RGS + "rg-demo/providers/";
const say = (r) => (r.diags || []).map(d => `${d.file}(${d.line}): ${d.severity} ${d.code}: ${d.message}`).join("\n");
const low = (s) => String(s).toLowerCase();
// build with parameters; fails with the compiler's or the ARM engine's own message
const build = async (T, params, o) => T.valid(await T.bicep("main.bicep", Object.assign({ params: params || {} }, o)));
const clean = async (T, params, o) => { const r = await build(T, params, o); T.ok(!(r.diags || []).length, say(r)); return r; };
const every = (r, type) => (r.resources || []).filter(x => low(x.type) === low(type));
const only1 = (T, r, type) => { const l = every(r, type); if (l.length !== 1) T.fail(`expected one ${type}, found ${l.length}${l.length ? ": " + l.map(x => x.name).join(", ") : ""}`); return l[0]; };
// the resource a value is read from at deployment time, such as "[reference('/subscriptions/.../sites/web', '...').defaultHostName]"
const refOf = (v) => { const m = String(v).match(/^\[reference\('([^']+)'[^)]*\)\.(.+)\]$/); return m ? { id: m[1], path: m[2] } : null; };
const isRef = (T, v, id, path, what) => { const r = refOf(v); T.ok(r && low(r.id) === low(id) && r.path === path, `${what}: expected the property ${path} of ${id.replace(RGS, "")}, got ${v === undefined ? "nothing" : JSON.stringify(v)}`); };
const same = (r) => [...(r.resources || [])].sort((a, b) => a.id < b.id ? -1 : 1).map(x => { const y = JSON.parse(JSON.stringify(x)); delete y.dependsOn; return y; });
// resources of a compiled template, as a list with their symbolic names, also inside modules
const flat = (t) => Object.entries((t && t.resources) || {}).flatMap(([k, x]) => [Object.assign({ sym: k }, x), ...(low(x.type) === "microsoft.resources/deployments" ? flat(x.properties.template) : [])]);
const dependsOn = (t, a, b) => { const l = flat(t), x = l.find(y => low(y.type) === low(a) && !y.existing), y = l.filter(z => low(z.type) === low(b)); return !!x && (x.dependsOn || []).some(d => y.some(z => z.sym === d) || low(d).includes(low(b))); };
const text = (v) => JSON.stringify(v, null, 2);
const show = (params, o) => async (T) => { const r = await T.bicep("main.bicep", Object.assign({ params }, o)); return [say(r), r.deployError ? "deployment: " + r.deployError : "", r.resources ? text(r.resources) : "", Object.keys(r.outputs || {}).length ? "outputs: " + text(r.outputs) : ""].filter(Boolean).join("\n"); };
const RA = "Microsoft.Authorization/roleAssignments", ZONE = "Microsoft.Network/privateDnsZones", VNET = RGS + "rg-network/providers/Microsoft.Network/virtualNetworks/vnet-shop";
const BAD_QUEUES = (ok) => [["an unknown property maxDelivry", { maxDelivry: 3 }], ["a name with 2 characters", { name: "ab" }], ["a name with 41 characters", { name: "a".repeat(41) }], ["lockSeconds=4", { lockSeconds: 4 }], ["lockSeconds=301", { lockSeconds: 301 }], ["maxDelivery=0", { maxDelivery: 0 }], ["maxDelivery=101", { maxDelivery: 101 }], ["mode=fifo", { mode: "fifo" }], ["a queue without lockSeconds", { lockSeconds: undefined }]].map(([w, x]) => [w, Object.assign({}, ok, x)]);
// what the two refactoring katas start from
const OLD_LOOPS = `param location string = resourceGroup().location

resource nsg 'Microsoft.Network/networkSecurityGroups@2026-05-01' = {
  name: 'nsg-shop'
  location: location
  properties: {
    securityRules: [
      {
        name: 'allow-web'
        properties: {
          priority: 100
          direction: 'Inbound'
          access: 'Allow'
          protocol: 'Tcp'
          sourceAddressPrefix: 'AzureFrontDoor.Backend'
          sourcePortRange: '*'
          destinationAddressPrefix: '*'
          destinationPortRange: '443'
        }
      }
      {
        name: 'allow-admin'
        properties: {
          priority: 110
          direction: 'Inbound'
          access: 'Allow'
          protocol: 'Tcp'
          sourceAddressPrefix: '10.8.0.0/24'
          sourcePortRange: '*'
          destinationAddressPrefix: '*'
          destinationPortRange: '22'
        }
      }
      {
        name: 'allow-metrics'
        properties: {
          priority: 120
          direction: 'Inbound'
          access: 'Allow'
          protocol: 'Tcp'
          sourceAddressPrefix: '10.9.0.0/24'
          sourcePortRange: '*'
          destinationAddressPrefix: '*'
          destinationPortRange: '9100'
        }
      }
    ]
  }
}

resource sa 'Microsoft.Storage/storageAccounts@2026-09-01' = {
  name: 'shop\${uniqueString(resourceGroup().id)}'
  location: location
  sku: { name: 'Standard_ZRS' }
  kind: 'StorageV2'

  resource blobs 'blobServices' = {
    name: 'default'
  }
}

resource uploads 'Microsoft.Storage/storageAccounts/blobServices/containers@2026-09-01' = {
  parent: sa::blobs
  name: 'uploads'
  properties: { metadata: { owner: 'web' } }
}

resource invoices 'Microsoft.Storage/storageAccounts/blobServices/containers@2026-09-01' = {
  parent: sa::blobs
  name: 'invoices'
  properties: { metadata: { owner: 'billing' } }
}

resource exports 'Microsoft.Storage/storageAccounts/blobServices/containers@2026-09-01' = {
  parent: sa::blobs
  name: 'exports'
  properties: { metadata: { owner: 'data' } }
}
`;
const OLD_MODULES = `param app string
param location string = resourceGroup().location

resource sa 'Microsoft.Storage/storageAccounts@2026-09-01' = {
  name: '\${app}\${uniqueString(resourceGroup().id)}'
  location: location
  sku: { name: 'Standard_ZRS' }
  kind: 'StorageV2'
  properties: {
    minimumTlsVersion: 'TLS1_2'
    supportsHttpsTrafficOnly: true
    allowBlobPublicAccess: false
    allowSharedKeyAccess: false
  }
}

resource plan 'Microsoft.Web/serverfarms@2025-03-01' = {
  name: 'plan-\${app}'
  location: location
  sku: { name: 'P0v3' }
  kind: 'linux'
  properties: { reserved: true }
}

resource web 'Microsoft.Web/sites@2025-03-01' = {
  name: 'app-\${app}'
  location: location
  identity: { type: 'SystemAssigned' }
  properties: {
    serverFarmId: plan.id
    httpsOnly: true
    siteConfig: {
      minTlsVersion: '1.2'
      appSettings: [
        { name: 'BLOB_ENDPOINT', value: sa.properties.primaryEndpoints.blob }
      ]
    }
  }
}

output hostName string = web.properties.defaultHostName
`;
// the engine does not evaluate environment(): give it the public cloud
const noEnv = (T) => { const s = T.src("main.bicep"); return /\benvironment\(\)/.test(s) ? { "main.bicep": s.replace(/\benvironment\(\)/g, "dojoCloud") + "\n#disable-next-line no-hardcoded-env-urls\nvar dojoCloud = { suffixes: { storage: 'core.windows.net' } }\n" } : {}; };
const cloud = (T) => build(T, {}, { files: noEnv(T) });
// the engine can't predict a subscription deployment directly, so a resource group deployment calls it as a module
const SUBGROUP = "11111111-2222-3333-4444-555555555555";
const land = (T, environments, out) => T.bicep("wrap.bicep", { params: { environments }, files: { "wrap.bicep": `param environments object\nmodule m 'main.bicep' = {\n  name: 'm'\n  scope: subscription()\n  params: { environments: any(environments), readersGroupId: '${SUBGROUP}' }\n}\n${out ? "output workspaces array = m.outputs.workspaces\n" : ""}` } });
const ENVS = { prod: { location: "northeurope", lock: true, retentionDays: 90 }, dev: { location: "westeurope", lock: false, retentionDays: 30 }, "prod-us": { location: "eastus2", lock: true, retentionDays: 365 } };
const roleId = (x) => low(x.properties.roleDefinitionId).split("/").pop(), scopeId = (x) => { const m = x.id.match(/^\[extensionResourceId\('([^']+)'/i); return low(m ? m[1] : x.id.split(/\/providers\/Microsoft\.(?:Authorization|Insights)\/(?=[^/]+\/[^/]*$)/i)[0]); };
// secrets: where does this text appear in the deployed resources and the outputs?
const PW = "Zq9-canary-Tr4ce-Value", leaks = (r) => [...(r.resources || []).filter(x => JSON.stringify(x).includes(PW)).map(x => `${x.type} ${x.name}`), ...Object.entries(r.outputs || {}).filter(([, v]) => JSON.stringify(v).includes(PW)).map(([k]) => "output " + k)];
// the engine keeps secure parameters as "[parameters('x')]" and does not check them, so follow the value with @secure() taken out
const open = (T, sqlPassword) => T.bicep("main.bicep", { params: { sqlPassword }, files: Object.fromEntries(Object.entries(T.files).filter(([f]) => /\.bicep$/.test(f)).map(([f, s]) => [f, s.replace(/@(sys\.)?secure\(\)/g, "")])) });
// module parameters that receive the secure parameter as plain text; the deployment history shows those
const plain = (t, names) => { const has = (v, l) => l.some(n => new RegExp(`(parameters|variables)\\('${n}'\\)`).test(JSON.stringify(v))), l = [...names]; for (const [k, v] of Object.entries((t.variables) || {})) if (has(v, l)) l.push(k); return Object.entries(t.resources || {}).flatMap(([, x]) => low(x.type) !== "microsoft.resources/deployments" ? [] : Object.entries(x.properties.parameters || {}).flatMap(([k, v]) => { if (!has(v, l)) return []; const p = ((x.properties.template || {}).parameters || {})[k] || {}; return low(p.type) === "securestring" || low(p.type) === "secureobject" ? plain(x.properties.template, [k]) : [k]; })); };
const AKS = "Microsoft.ContainerService/managedClusters", UAI = "Microsoft.ManagedIdentity/userAssignedIdentities", VAULT = "kv-gewa2cmdho2f4"; // uniqueString of rg-demo
const assignment = (T, r, id, name) => { const l = every(r, RA).filter(x => roleId(x) === id); if (l.length !== 1) T.fail(`expected one role assignment with ${name} (${id}), found ${l.length}`); return l[0]; };
INFRA.katas.push(
{
  id: "bicep-first-params", track: "bicep", level: 1, kind: "write", minutes: 10,
  title: { en: "Parameters, a variable and two outputs", he: "פרמטרים, משתנה ושני outputs" },
  why: { en: "A template with fixed names works once. With parameters, the same file makes the dev and the prod environment, and nobody edits it in between.", he: "template עם שמות קבועים עובד פעם אחת. עם פרמטרים, אותו קובץ מקים גם dev וגם prod, ואף אחד לא עורך אותו באמצע." },
  learn: {
    en: `<p>A Bicep file has four kinds of lines:</p>
<pre>@minLength(2)                            // decorators check the value before the deployment
param team string
@minValue(1)
@maxValue(8)
param cores int = 2                      // with a default, the caller may leave it out
param location string = resourceGroup().location

var suffix = '\${team}-weu'               // text with values inside: '\${...}'
var tags = { team: team, managedBy: 'bicep' }

resource bus 'Microsoft.ServiceBus/namespaces@2026-01-01' = {
  name: 'sb-\${suffix}'
  location: location
  tags: tags
}

output busId string = bus.id             // for people, pipelines and other templates
output busName string = bus.name</pre>
<p><code>bus</code> is the <b>symbolic name</b>. It exists only inside this file, and you use it to read <code>bus.id</code>, <code>bus.name</code> or <code>bus.properties</code>.</p>`,
    he: `<p>בקובץ Bicep יש ארבעה סוגי שורות:</p>
<pre>@minLength(2)                            // decorators check the value before the deployment
param team string
@minValue(1)
@maxValue(8)
param cores int = 2                      // with a default, the caller may leave it out
param location string = resourceGroup().location

var suffix = '\${team}-weu'               // text with values inside: '\${...}'
var tags = { team: team, managedBy: 'bicep' }

resource bus 'Microsoft.ServiceBus/namespaces@2026-01-01' = {
  name: 'sb-\${suffix}'
  location: location
  tags: tags
}

output busId string = bus.id             // for people, pipelines and other templates
output busName string = bus.name</pre>
<p>השם <code>bus</code> הוא ה-<b>symbolic name</b>. הוא קיים רק בתוך הקובץ הזה, ובעזרתו קוראים את <code>bus.id</code>, <code>bus.name</code> או <code>bus.properties</code>.</p>`
  },
  task: {
    en: `<p>Everything in <code>main.bicep</code> is fixed. Make it reusable:</p><ul><li>parameters <code>app</code> (string, 2 to 20 characters) and <code>env</code> (string), both without a default;</li><li>parameter <code>retentionDays</code>: a whole number from 30 to 730, default 30;</li><li>parameter <code>location</code>: default is the location of the resource group;</li><li>the workspace is called <code>log-&lt;app&gt;-&lt;env&gt;</code> and has exactly the tags <code>app</code> and <code>env</code>;</li><li>outputs <code>workspaceId</code> (the resource id) and <code>workspaceName</code>;</li><li>it builds without warnings, so every parameter is used.</li></ul>`,
    he: `<p>ב-<code>main.bicep</code> הכול קבוע. הפוך אותו לקובץ שאפשר להשתמש בו שוב:</p><ul><li>הפרמטרים <code>app</code> (מחרוזת, 2 עד 20 תווים) ו-<code>env</code> (מחרוזת), שניהם בלי ברירת מחדל.</li><li>הפרמטר <code>retentionDays</code>: מספר שלם בין 30 ל-730, ברירת המחדל היא 30.</li><li>הפרמטר <code>location</code>: ברירת המחדל היא ה-location של ה-resource group.</li><li>ל-workspace קוראים <code>log-&lt;app&gt;-&lt;env&gt;</code>, ויש לו בדיוק את ה-tags <code>app</code> ו-<code>env</code>.</li><li>ה-outputs הם <code>workspaceId</code> (ה-resource id) ו-<code>workspaceName</code>.</li><li>ה-build עובר בלי אזהרות, כלומר כל פרמטר נמצא בשימוש.</li></ul>`
  },
  files: { "main.bicep": `param env string

resource workspace 'Microsoft.OperationalInsights/workspaces@2026-03-01' = {
  name: 'log-shop-dev'
  location: 'westeurope'
  tags: {
    app: 'shop'
    env: 'dev'
  }
  properties: {
    sku: { name: 'PerGB2018' }
    retentionInDays: 30
  }
}
` },
  preview: { cmd: "bicep build main.bicep  # and what app=cart env=prod would create", run: show({ app: "cart", env: "prod" }) },
  checks: [
    { t: { en: "It builds without errors or warnings", he: "עובר build בלי שגיאות ואזהרות" }, run: async (T) => { await clean(T, { app: "cart", env: "prod" }); } },
    { t: { en: "The name and the tags follow the parameters", he: "השם וה-tags נקבעים לפי הפרמטרים" }, run: async (T) => { for (const [app, env] of [["cart", "prod"], ["billing", "test"]]) { const w = only1(T, await build(T, { app, env }), "Microsoft.OperationalInsights/workspaces"); T.eq([w.name, w.tags], [`log-${app}-${env}`, { app, env }], "name, tags"); } } },
    { t: { en: "The location is the resource group's, unless you say otherwise", he: "ה-location הוא של ה-resource group, אלא אם ציינת אחרת" }, run: async (T) => { const g = async (p, o) => only1(T, await build(T, Object.assign({ app: "cart", env: "dev" }, p), o), "Microsoft.OperationalInsights/workspaces").location; T.eq(await g({}, { location: "northeurope" }), "northeurope", "location in a resource group in northeurope"); T.eq(await g({ location: "swedencentral" }), "swedencentral", "location with location=swedencentral"); } },
    { t: { en: "Retention is 30 by default, and only 30 to 730 is accepted", he: "ה-retention הוא 30 כברירת מחדל, ומתקבל רק ערך בין 30 ל-730" }, run: async (T) => { const g = async (p) => only1(T, await build(T, Object.assign({ app: "cart", env: "dev" }, p)), "Microsoft.OperationalInsights/workspaces").properties.retentionInDays; T.eq(await g({}), 30, "retentionInDays by default"); T.eq(await g({ retentionDays: 730 }), 730, "retentionInDays with retentionDays=730"); for (const n of [29, 731]) T.invalid(await T.bicep("main.bicep", { params: { app: "cart", env: "dev", retentionDays: n } }), /retentionDays/, `retentionDays=${n}`); } },
    { t: { en: "A bad or missing <code>app</code> is rejected", he: "ערך <code>app</code> לא חוקי או חסר נדחה" }, run: async (T) => { T.valid(await T.bicep("main.bicep", { params: { app: "ab", env: "dev" } })); T.valid(await T.bicep("main.bicep", { params: { app: "a".repeat(20), env: "dev" } })); T.invalid(await T.bicep("main.bicep", { params: { app: "a", env: "dev" } }), /'app'/, "app with 1 character"); T.invalid(await T.bicep("main.bicep", { params: { app: "a".repeat(21), env: "dev" } }), /'app'/, "app with 21 characters"); T.invalid(await T.bicep("main.bicep", { params: { env: "dev" } }), /'app'/, "a deployment without app"); T.invalid(await T.bicep("main.bicep", { params: { app: "cart" } }), /'env'/, "a deployment without env"); } },
    { t: { en: "The outputs give the id and the name", he: "ה-outputs נותנים את ה-id ואת השם" }, run: async (T) => { const r = await build(T, { app: "cart", env: "prod" }), w = only1(T, r, "Microsoft.OperationalInsights/workspaces"); T.eq([(r.outputs || {}).workspaceId, (r.outputs || {}).workspaceName], [w.id, "log-cart-prod"], "workspaceId, workspaceName"); } }
  ],
  solution: { "main.bicep": `@minLength(2)
@maxLength(20)
param app string
param env string

@minValue(30)
@maxValue(730)
param retentionDays int = 30
param location string = resourceGroup().location

var tags = {
  app: app
  env: env
}

resource workspace 'Microsoft.OperationalInsights/workspaces@2026-03-01' = {
  name: 'log-\${app}-\${env}'
  location: location
  tags: tags
  properties: {
    sku: { name: 'PerGB2018' }
    retentionInDays: retentionDays
  }
}

output workspaceId string = workspace.id
output workspaceName string = workspace.name
` },
  hints: [
    { en: `Go from top to bottom: first the four <code>param</code> lines with their decorators, then replace each fixed value in the resource.`, he: `לך מלמעלה למטה: קודם ארבע שורות <code>param</code> עם ה-decorators שלהן, ואחר כך החלף כל ערך קבוע ב-resource.` },
    { en: `The name is <code>'log-\${app}-\${env}'</code>. Numbers use <code>@minValue</code> and <code>@maxValue</code>, strings use <code>@minLength</code> and <code>@maxLength</code>.`, he: `השם הוא <code>'log-\${app}-\${env}'</code>. למספרים משתמשים ב-<code>@minValue</code> וב-<code>@maxValue</code>, ולמחרוזות ב-<code>@minLength</code> וב-<code>@maxLength</code>.` }
  ],
  after: {
    en: `<ul><li><code>resourceGroup().location</code> as a default is allowed only in a parameter default, says the linter. Everywhere else use the parameter, so one value rules them all.</li><li>Add <code>@description('...')</code> to every parameter. The portal and the editor show it to whoever calls your template.</li><li>Outputs are stored in the deployment history in plain text. Never return a key or a password.</li><li>Changing the name in a template doesn't rename anything. Azure creates a second resource and, in the default incremental mode, leaves the old one running and billed.</li></ul>`,
    he: `<ul><li>ה-linter מצפה לראות את <code>resourceGroup().location</code> רק כברירת מחדל של פרמטר. בכל מקום אחר השתמש בפרמטר, כדי שערך אחד יקבע לכולם.</li><li>הוסף <code>@description('...')</code> לכל פרמטר. ה-portal והעורך מציגים אותו למי שקורא ל-template שלך.</li><li>outputs נשמרים בהיסטוריית ה-deployments כטקסט גלוי. לעולם אל תחזיר מפתח או סיסמה.</li><li>שינוי של השם ב-template לא משנה שם של שום דבר. Azure יוצר resource שני, ובמצב ברירת המחדל (incremental) הישן נשאר לרוץ ולעלות כסף.</li></ul>`
  },
  lessons: ["bicep-deep"]
},
{
  id: "bicep-existing-refs", track: "bicep", level: 1, kind: "fix", minutes: 15,
  title: { en: "Replace hand-written ids with real references", he: "החלף ids שנכתבו ביד ב-references אמיתיים" },
  why: { en: "Ids built from strings compile even when they point to nothing. A reference is checked by the compiler, and Azure also learns the right order from it.", he: "ids שנבנו ממחרוזות עוברים compile גם כשהם לא מצביעים לשום מקום. את ה-reference בודק ה-compiler, ו-Azure גם לומד ממנו את הסדר הנכון." },
  learn: {
    en: `<p>To use something that is <b>already there</b>, declare it with the word <code>existing</code>. Nothing is created. If it is in another resource group, add <code>scope</code>:</p>
<pre>resource registry 'Microsoft.ContainerRegistry/registries@2026-11-01' existing = {
  name: 'acmeregistry'
  scope: resourceGroup('rg-registry')
}

resource vault 'Microsoft.KeyVault/vaults@2026-05-15' = {
  name: 'kv-billing'
  ...
}

resource job 'Microsoft.App/jobs@2026-07-01' = {
  ...
  properties: { ... value: vault.properties.vaultUri, server: registry.properties.loginServer }
}</pre>
<p>Because <code>job</code> uses <code>vault.properties</code>, Bicep knows that the vault must be created first. This is an <b>implicit dependency</b>. When you write a name as plain text, Bicep can't know, and people add <code>dependsOn</code> by hand and forget to update it.</p>`,
    he: `<p>כדי להשתמש במשהו ש<b>כבר קיים</b>, מצהירים עליו עם המילה <code>existing</code>. שום דבר לא נוצר. אם הוא נמצא ב-resource group אחר, מוסיפים <code>scope</code>:</p>
<pre>resource registry 'Microsoft.ContainerRegistry/registries@2026-11-01' existing = {
  name: 'acmeregistry'
  scope: resourceGroup('rg-registry')
}

resource vault 'Microsoft.KeyVault/vaults@2026-05-15' = {
  name: 'kv-billing'
  ...
}

resource job 'Microsoft.App/jobs@2026-07-01' = {
  ...
  properties: { ... value: vault.properties.vaultUri, server: registry.properties.loginServer }
}</pre>
<p>מכיוון ש-<code>job</code> משתמש ב-<code>vault.properties</code>, Bicep יודע שצריך ליצור קודם את ה-vault. זו <b>תלות משתמעת</b>. כשכותבים שם כטקסט רגיל Bicep לא יכול לדעת, ואז אנשים מוסיפים <code>dependsOn</code> ביד ושוכחים לעדכן אותו.</p>`
  },
  task: {
    en: `<p>The deployment of <code>main.bicep</code> fails: the workspace is not where the text says. Fix it:</p><ul><li>the Log Analytics workspace <code>log-shared</code> already exists in the resource group <code>rg-shared</code>. Read it with <code>existing</code>, and connect <code>insights</code> to it;</li><li>the web app gets the id of the plan and the connection string of Application Insights from the resources themselves;</li><li>the output <code>hostName</code> is the <code>defaultHostName</code> of the web app;</li><li>no <code>dependsOn</code>, no <code>resourceId()</code> and no hand-written <code>/subscriptions/</code> path is left;</li><li>names, SKU and location stay the same.</li></ul>`,
    he: `<p>ה-deployment של <code>main.bicep</code> נכשל: ה-workspace לא נמצא במקום שהטקסט אומר. תקן אותו:</p><ul><li>ה-Log Analytics workspace בשם <code>log-shared</code> כבר קיים ב-resource group <code>rg-shared</code>. קרא אותו עם <code>existing</code>, וחבר אליו את <code>insights</code>.</li><li>ה-web app מקבל את ה-id של ה-plan ואת ה-connection string של Application Insights מתוך ה-resources עצמם.</li><li>ה-output בשם <code>hostName</code> הוא ה-<code>defaultHostName</code> של ה-web app.</li><li>לא נשאר <code>dependsOn</code>, לא <code>resourceId()</code> ולא נתיב <code>/subscriptions/</code> שנכתב ביד.</li><li>השמות, ה-SKU וה-location לא משתנים.</li></ul>`
  },
  files: { "main.bicep": `param app string
param location string = resourceGroup().location

resource plan 'Microsoft.Web/serverfarms@2025-03-01' = {
  name: 'plan-\${app}'
  location: location
  sku: { name: 'P0v3' }
  kind: 'linux'
  properties: { reserved: true }
}

resource insights 'Microsoft.Insights/components@2020-02-02' = {
  name: 'appi-\${app}'
  location: location
  kind: 'web'
  properties: {
    Application_Type: 'web'
    WorkspaceResourceId: resourceId('Microsoft.OperationalInsights/workspaces', 'log-shared')
  }
}

resource web 'Microsoft.Web/sites@2025-03-01' = {
  name: 'app-\${app}'
  location: location
  properties: {
    serverFarmId: '\${resourceGroup().id}/providers/Microsoft.Web/serverfarms/plan-shop'
    httpsOnly: true
    siteConfig: {
      appSettings: [
        {
          name: 'APPLICATIONINSIGHTS_CONNECTION_STRING'
          value: reference(resourceId('Microsoft.Insights/components', 'appi-\${app}'), '2020-02-02').ConnectionString
        }
      ]
    }
  }
  dependsOn: [
    insights
  ]
}

output hostName string = 'app-\${app}.azurewebsites.net'
` },
  preview: { cmd: "az deployment group what-if -f main.bicep -p app=cart", run: show({ app: "cart" }) },
  checks: [
    { t: { en: "It builds without errors or warnings", he: "עובר build בלי שגיאות ואזהרות" }, run: async (T) => { await clean(T, { app: "cart" }); } },
    { t: { en: "Application Insights uses the shared workspace, and does not create one", he: "ה-Application Insights משתמש ב-workspace המשותף, ולא יוצר חדש" }, run: async (T) => { const r = await build(T, { app: "cart" }), i = only1(T, r, "Microsoft.Insights/components"); T.eq(low(i.properties.WorkspaceResourceId), low(RGS + "rg-shared/providers/Microsoft.OperationalInsights/workspaces/log-shared"), "WorkspaceResourceId"); T.eq(every(r, "Microsoft.OperationalInsights/workspaces").length, 0, "number of workspaces that this file creates"); } },
    { t: { en: "The web app uses the plan of this file, for every app name", he: "ה-web app משתמש ב-plan של הקובץ הזה, בכל שם של app" }, run: async (T) => { for (const app of ["cart", "blog"]) { const r = await build(T, { app }), w = only1(T, r, "Microsoft.Web/sites"), p = only1(T, r, "Microsoft.Web/serverfarms"); T.eq(low(w.properties.serverFarmId), low(p.id), `app=${app}: serverFarmId`); T.eq([w.name, p.name, p.sku.name, w.location, w.properties.httpsOnly], ["app-" + app, "plan-" + app, "P0v3", "westeurope", true], `app=${app}: web app, plan, SKU, location, httpsOnly`); } } },
    { t: { en: "The connection string is read from Application Insights", he: "ה-connection string נקרא מ-Application Insights" }, run: async (T) => { const r = await build(T, { app: "cart" }), l = ((only1(T, r, "Microsoft.Web/sites").properties.siteConfig || {}).appSettings || []), s = l.find(x => x.name === "APPLICATIONINSIGHTS_CONNECTION_STRING"); T.ok(s, "the app setting APPLICATIONINSIGHTS_CONNECTION_STRING is missing"); isRef(T, s.value, HOME + "Microsoft.Insights/components/appi-cart", "ConnectionString", "APPLICATIONINSIGHTS_CONNECTION_STRING"); } },
    { t: { en: "Bicep finds the order alone: plan and insights before the web app", he: "Bicep מוצא את הסדר לבד: ה-plan וה-insights לפני ה-web app" }, run: async (T) => { const c = T.code("main.bicep"), m = c.match(/dependsOn|resourceId\s*\(|\/subscriptions\/|\/providers\//); T.ok(!m, `main.bicep still contains ${m && m[0]}`); const t = (await build(T, { app: "cart" })).template; for (const [n, x] of [["the plan", "Microsoft.Web/serverfarms"], ["Application Insights", "Microsoft.Insights/components"]]) T.ok(dependsOn(t, "Microsoft.Web/sites", x), `the web app does not wait for ${n}: use its symbolic name`); } },
    { t: { en: "The output comes from the web app", he: "ה-output מגיע מה-web app" }, run: async (T) => { const r = await build(T, { app: "cart" }); isRef(T, (r.outputs || {}).hostName, HOME + "Microsoft.Web/sites/app-cart", "defaultHostName", "hostName"); } }
  ],
  solution: { "main.bicep": `param app string
param location string = resourceGroup().location

resource workspace 'Microsoft.OperationalInsights/workspaces@2026-03-01' existing = {
  name: 'log-shared'
  scope: resourceGroup('rg-shared')
}

resource plan 'Microsoft.Web/serverfarms@2025-03-01' = {
  name: 'plan-\${app}'
  location: location
  sku: { name: 'P0v3' }
  kind: 'linux'
  properties: { reserved: true }
}

resource insights 'Microsoft.Insights/components@2020-02-02' = {
  name: 'appi-\${app}'
  location: location
  kind: 'web'
  properties: {
    Application_Type: 'web'
    WorkspaceResourceId: workspace.id
  }
}

resource web 'Microsoft.Web/sites@2025-03-01' = {
  name: 'app-\${app}'
  location: location
  properties: {
    serverFarmId: plan.id
    httpsOnly: true
    siteConfig: {
      appSettings: [
        {
          name: 'APPLICATIONINSIGHTS_CONNECTION_STRING'
          value: insights.properties.ConnectionString
        }
      ]
    }
  }
}

output hostName string = web.properties.defaultHostName
` },
  hints: [
    { en: `Add an <code>existing</code> resource for the workspace with <code>scope: resourceGroup('rg-shared')</code>. After that you only need <code>workspace.id</code>.`, he: `הוסף resource עם <code>existing</code> עבור ה-workspace, עם <code>scope: resourceGroup('rg-shared')</code>. אחרי זה צריך רק <code>workspace.id</code>.` },
    { en: `The other values are <code>plan.id</code>, <code>insights.properties.ConnectionString</code> and <code>web.properties.defaultHostName</code>. Then delete <code>dependsOn</code>.`, he: `שאר הערכים הם <code>plan.id</code>, <code>insights.properties.ConnectionString</code> ו-<code>web.properties.defaultHostName</code>. אחר כך מחק את <code>dependsOn</code>.` }
  ],
  after: {
    en: `<ul><li>A new web app can get a host name with a random part and the region in it, not <code>name.azurewebsites.net</code>. This is why the output must come from the resource.</li><li><code>existing</code> does not check anything at build time. If the workspace is missing, the deployment fails.</li><li>An explicit <code>dependsOn</code> is still right when there is no value to reference, for example when an app needs a role assignment first.</li><li>Whoever deploys needs rights on the workspace in <code>rg-shared</code> too. A pipeline identity with rights on one resource group often fails exactly here.</li></ul>`,
    he: `<ul><li>web app חדש יכול לקבל host name עם חלק אקראי ועם שם האזור, ולא <code>name.azurewebsites.net</code>. לכן ה-output חייב להגיע מה-resource.</li><li>המילה <code>existing</code> לא בודקת כלום בזמן build. אם ה-workspace לא קיים, ה-deployment נכשל.</li><li>עדיין נכון לכתוב <code>dependsOn</code> כשאין ערך להצביע עליו, למשל כשאפליקציה צריכה קודם role assignment.</li><li>מי שמבצע את ה-deployment צריך הרשאות גם על ה-workspace ב-<code>rg-shared</code>. זהות של pipeline עם הרשאות על resource group אחד נכשלת הרבה פעמים בדיוק כאן.</li></ul>`
  },
  lessons: ["bicep-deep", "arm-templates-deep"]
},
{
  id: "bicep-conditions", track: "bicep", level: 1, kind: "write", minutes: 15,
  title: { en: "Optional parts: a condition and a safe output", he: "חלקים אופציונליים: תנאי ו-output בטוח" },
  why: { en: "Two files, one with the topic and one without, will not stay equal for long. One <code>if</code> keeps a single template.", he: "שני קבצים, אחד עם topic ואחד בלי, לא יישארו זהים לאורך זמן. תנאי <code>if</code> אחד מאפשר להחזיק template יחיד." },
  learn: {
    en: `<p>Put <code>if (...)</code> before the body, and the resource is created only when the condition is true. To choose between two <b>values</b>, use <code>condition ? a : b</code>:</p>
<pre>param env string
param backup bool = false

resource vault 'Microsoft.RecoveryServices/vaults@2025-02-01' = if (backup) {
  name: 'rsv-billing'
  sku: { name: env == 'prod' ? 'Standard' : 'RS0' }
}

output vaultId string = backup ? vault.id : ''</pre>
<p>An output of a resource that may not exist needs the same condition. Otherwise the compiler warns you, or the deployment fails when the resource is off.</p>
<p>A child resource, such as a queue inside a namespace, is a resource of its own with a <code>parent</code>:</p>
<pre>resource queue 'Microsoft.ServiceBus/namespaces/queues@2026-01-01' = {
  parent: bus          // the symbolic name of the namespace
  name: 'invoices'
}</pre>`,
    he: `<p>כותבים <code>if (...)</code> לפני הגוף, וה-resource נוצר רק כשהתנאי נכון. כדי לבחור בין שני <b>ערכים</b> משתמשים ב-<code>condition ? a : b</code>:</p>
<pre>param env string
param backup bool = false

resource vault 'Microsoft.RecoveryServices/vaults@2025-02-01' = if (backup) {
  name: 'rsv-billing'
  sku: { name: env == 'prod' ? 'Standard' : 'RS0' }
}

output vaultId string = backup ? vault.id : ''</pre>
<p>גם output של resource שאולי לא קיים צריך את אותו תנאי. אחרת ה-compiler מזהיר, או שה-deployment נכשל כשה-resource כבוי.</p>
<p>child resource, כמו queue בתוך namespace, הוא resource בפני עצמו עם <code>parent</code>:</p>
<pre>resource queue 'Microsoft.ServiceBus/namespaces/queues@2026-01-01' = {
  parent: bus          // the symbolic name of the namespace
  name: 'invoices'
}</pre>`
  },
  task: {
    en: `<p>Finish <code>main.bicep</code>, a Service Bus namespace with an optional topic:</p><ul><li>parameter <code>env</code>: only <code>dev</code> or <code>prod</code>;</li><li>parameter <code>withEvents</code>: a bool, <code>false</code> by default;</li><li>the namespace <code>sb-shop-&lt;env&gt;</code> is always created. Its SKU <code>name</code> and <code>tier</code> are <code>Premium</code> in prod and <code>Standard</code> in dev;</li><li>the topic <code>events</code> in that namespace is created only when <code>withEvents</code> is true;</li><li>output <code>topicId</code>: the id of the topic, or an empty string when there is none;</li><li>no warnings in the build.</li></ul>`,
    he: `<p>השלם את <code>main.bicep</code>, שמקים Service Bus namespace עם topic אופציונלי:</p><ul><li>הפרמטר <code>env</code>: רק <code>dev</code> או <code>prod</code>.</li><li>הפרמטר <code>withEvents</code>: מסוג bool, ו-<code>false</code> כברירת מחדל.</li><li>ה-namespace <code>sb-shop-&lt;env&gt;</code> נוצר תמיד. השדות <code>name</code> ו-<code>tier</code> של ה-SKU שלו הם <code>Premium</code> ב-prod ו-<code>Standard</code> ב-dev.</li><li>ה-topic בשם <code>events</code> בתוך אותו namespace נוצר רק כש-<code>withEvents</code> הוא true.</li><li>ה-output בשם <code>topicId</code>: ה-id של ה-topic, או מחרוזת ריקה כשאין topic.</li><li>אין אזהרות ב-build.</li></ul>`
  },
  files: { "main.bicep": `param env string
param location string = resourceGroup().location

resource bus 'Microsoft.ServiceBus/namespaces@2026-01-01' = {
  name: 'sb-shop-\${env}'
  location: location
  sku: {
    name: 'Premium'
    tier: 'Premium'
  }
}

resource events 'Microsoft.ServiceBus/namespaces/topics@2026-01-01' = {
  parent: bus
  name: 'events'
}
` },
  preview: { cmd: "az deployment group what-if -f main.bicep -p env=dev", run: show({ env: "dev" }) },
  checks: [
    { t: { en: "It builds without errors or warnings", he: "עובר build בלי שגיאות ואזהרות" }, run: async (T) => { await clean(T, { env: "dev" }); await clean(T, { env: "prod", withEvents: true }); } },
    { t: { en: "Only <code>dev</code> and <code>prod</code> are accepted", he: "רק <code>dev</code> ו-<code>prod</code> מתקבלים" }, run: async (T) => { T.invalid(await T.bicep("main.bicep", { params: { env: "test" } }), /'env'/, "env=test"); } },
    { t: { en: "Premium in prod, Standard in dev", he: "ב-prod זה Premium, וב-dev זה Standard" }, run: async (T) => { for (const [env, s] of [["dev", "Standard"], ["prod", "Premium"]]) { const n = only1(T, await build(T, { env }), "Microsoft.ServiceBus/namespaces"); T.eq([n.name, n.sku.name, n.sku.tier], ["sb-shop-" + env, s, s], `env=${env}: name, sku.name, sku.tier`); } } },
    { t: { en: "The topic exists only when you ask for it", he: "ה-topic קיים רק כשמבקשים אותו" }, run: async (T) => { const n = async (p) => every(await build(T, p), "Microsoft.ServiceBus/namespaces/topics").map(x => x.name); T.eq(await n({ env: "dev" }), [], "topics by default"); T.eq(await n({ env: "prod", withEvents: false }), [], "topics with withEvents=false"); T.eq(await n({ env: "dev", withEvents: true }), ["sb-shop-dev/events"], "topics with withEvents=true"); } },
    { t: { en: "The output is the id, or empty", he: "ה-output הוא ה-id, או ריק" }, run: async (T) => { const o = async (p) => ((await build(T, p)).outputs || {}).topicId; T.eq(await o({ env: "dev" }), "", "topicId without the topic"); T.eq(await o({ env: "prod", withEvents: true }), HOME + "Microsoft.ServiceBus/namespaces/sb-shop-prod/topics/events", "topicId with the topic"); } }
  ],
  solution: { "main.bicep": `@allowed(['dev', 'prod'])
param env string
param withEvents bool = false
param location string = resourceGroup().location

var sku = env == 'prod' ? 'Premium' : 'Standard'

resource bus 'Microsoft.ServiceBus/namespaces@2026-01-01' = {
  name: 'sb-shop-\${env}'
  location: location
  sku: {
    name: sku
    tier: sku
  }
}

resource events 'Microsoft.ServiceBus/namespaces/topics@2026-01-01' = if (withEvents) {
  parent: bus
  name: 'events'
}

output topicId string = withEvents ? events.id : ''
` },
  hints: [
    { en: `Compute the SKU once: <code>var sku = env == 'prod' ? 'Premium' : 'Standard'</code>.`, he: `חשב את ה-SKU פעם אחת: <code>var sku = env == 'prod' ? 'Premium' : 'Standard'</code>.` },
    { en: `The condition goes between <code>=</code> and <code>{</code>: <code>= if (withEvents) {</code>. The output repeats it: <code>withEvents ? events.id : ''</code>.`, he: `התנאי נכנס בין <code>=</code> ל-<code>{</code>: כלומר <code>= if (withEvents) {</code>. ה-output חוזר עליו: <code>withEvents ? events.id : ''</code>.` }
  ],
  after: {
    en: `<ul><li>Changing the parameter from true to false does <b>not</b> delete the topic. In incremental mode Azure ignores what is missing. To remove things together with the code, use a deployment stack.</li><li>A Service Bus namespace can't move between Standard and Premium in place. It needs a migration to a new namespace.</li><li>Prefer switches that say what they do (<code>withEvents</code>) over <code>env == 'prod'</code> in ten places. Compute them once at the top.</li><li>For an optional property inside a resource, give it <code>null</code>: Azure then treats it as not set.</li></ul>`,
    he: `<ul><li>שינוי הפרמטר מ-true ל-false <b>לא</b> מוחק את ה-topic. במצב incremental מה שחסר ב-template פשוט לא נבדק. כדי שדברים יימחקו יחד עם הקוד, השתמש ב-deployment stack.</li><li>אי אפשר להעביר Service Bus namespace במקום בין Standard ל-Premium. צריך migration ל-namespace חדש.</li><li>עדיף מתג שאומר מה הוא עושה (<code>withEvents</code>) על פני <code>env == 'prod'</code> בעשרה מקומות. חשב אותם פעם אחת בראש הקובץ.</li><li>כדי שתכונה בתוך resource תהיה אופציונלית, תן לה <code>null</code>: מבחינת Azure היא פשוט לא הוגדרה.</li></ul>`
  },
  lessons: ["bicep-deep"]
},
{
  id: "bicep-params-prod-safe", track: "bicep", level: 2, kind: "write", minutes: 20,
  title: { en: "One storage module, safe in prod and cheap in dev", he: "module אחד ל-storage, בטוח ב-prod וזול ב-dev" },
  why: { en: "Copy-pasted dev and prod templates drift apart, and the difference that matters (public access, redundancy) is the one nobody notices.", he: "templates של dev ו-prod שהועתקו זה מזה מתרחקים עם הזמן, וההבדל החשוב (גישה ציבורית, redundancy) הוא זה שאף אחד לא שם לב אליו." },
  learn: {
    en: `<p>Decorators check parameters <b>before</b> anything is deployed:</p>
<pre>@allowed(['dev', 'prod'])
param env string

@minLength(3)
@maxLength(11)
param prefix string</pre>
<p>Keep the differences between environments in one map, so a reviewer sees them side by side:</p>
<pre>var perEnv = {
  dev:  { sku: 'Standard_LRS' }
  prod: { sku: 'Standard_ZRS' }
}
sku: { name: perEnv[env].sku }</pre>
<p>Storage account names are global: 3 to 24 lowercase letters and digits. <code>uniqueString(resourceGroup().id)</code> gives 13 characters that are the same on every deployment to the same group.</p>`,
    he: `<p>decorators בודקים את הפרמטרים <b>לפני</b> שמשהו נפרס:</p>
<pre>@allowed(['dev', 'prod'])
param env string

@minLength(3)
@maxLength(11)
param prefix string</pre>
<p>רכז את ההבדלים בין הסביבות ב-map אחד, כדי שמי שעושה review יראה אותם זה לצד זה:</p>
<pre>var perEnv = {
  dev:  { sku: 'Standard_LRS' }
  prod: { sku: 'Standard_ZRS' }
}
sku: { name: perEnv[env].sku }</pre>
<p>שמות של storage account הם גלובליים: 3 עד 24 אותיות קטנות וספרות. הפונקציה <code>uniqueString(resourceGroup().id)</code> נותנת 13 תווים, זהים בכל deployment לאותו resource group.</p>`
  },
  task: {
    en: `<p>Finish <code>main.bicep</code> (API version <code>2026-09-01</code>):</p><ul><li>parameters <code>env</code> (only <code>dev</code> or <code>prod</code>) and <code>prefix</code> (3 to 11 characters);</li><li>name: prefix plus a unique string; location: the resource group's;</li><li>SKU <code>Standard_LRS</code> in dev, <code>Standard_ZRS</code> in prod;</li><li>public network access <code>Disabled</code> in prod and <code>Enabled</code> in dev; HTTPS only, TLS 1.2 and no public blobs in both;</li><li>output <code>blobEndpoint</code>.</li></ul>`,
    he: `<p>השלם את <code>main.bicep</code> (גרסת API <code>2026-09-01</code>):</p><ul><li>הפרמטרים <code>env</code> (רק <code>dev</code> או <code>prod</code>) ו-<code>prefix</code> (בין 3 ל-11 תווים).</li><li>השם הוא ה-prefix ואחריו מחרוזת ייחודית. ה-location הוא של ה-resource group.</li><li>SKU <code>Standard_LRS</code> ב-dev, ו-<code>Standard_ZRS</code> ב-prod.</li><li>גישה מהרשת הציבורית <code>Disabled</code> ב-prod ו-<code>Enabled</code> ב-dev. בשתיהן רק HTTPS, גרסה TLS 1.2, ובלי blobs ציבוריים.</li><li>output בשם <code>blobEndpoint</code>.</li></ul>`
  },
  files: { "main.bicep": `param env string
param prefix string

resource sa 'Microsoft.Storage/storageAccounts@2026-09-01' = {
  name: prefix
  location: 'westeurope'
  sku: { name: 'Standard_LRS' }
  kind: 'StorageV2'
}
` },
  preview: { cmd: "bicep build main.bicep  # and the prod resources ARM would create", run: async (T) => { const r = await T.bicep("main.bicep", { params: { env: "prod", prefix: "shop" } }); return T.errors(r).join("\n") + "\n" + JSON.stringify(r.resources || [], null, 2); } },
  checks: [
    { t: { en: "It builds without errors or warnings", he: "עובר build בלי שגיאות ואזהרות" }, run: async (T) => { const r = await T.bicep("main.bicep", { params: { env: "dev", prefix: "shop" } }); T.ok(!(r.diags || []).length, (r.diags || []).map(d => `${d.file}(${d.line}): ${d.severity} ${d.code}: ${d.message}`).join("\n")); T.valid(r); } },
    { t: { en: "Bad parameters are rejected", he: "פרמטרים לא חוקיים נדחים" }, run: async (T) => { T.invalid(await T.bicep("main.bicep", { params: { env: "test", prefix: "shop" } }), null, "env 'test'"); T.invalid(await T.bicep("main.bicep", { params: { env: "dev", prefix: "ab" } }), null, "a prefix of 2 characters"); T.invalid(await T.bicep("main.bicep", { params: { env: "dev", prefix: "averylongprefix" } }), null, "a prefix of 15 characters"); } },
    { t: { en: "The name is legal, starts with the prefix and differs between resource groups", he: "השם חוקי, מתחיל ב-prefix ושונה בין resource groups" }, run: async (T) => { const n = async (g) => T.res(T.valid(await T.bicep("main.bicep", { params: { env: "dev", prefix: "shop" }, resourceGroup: g, location: "northeurope" })), "Microsoft.Storage/storageAccounts"); const a = await n("rg-a"), b = await n("rg-b"); T.ok(/^shop[a-z0-9]{3,20}$/.test(a.name), `the name is ${a.name}`); T.ok(a.name !== b.name, "two resource groups get the same global name"); T.eq(a.location, "northeurope", "location"); } },
    { t: { en: "dev and prod differ only where they should", he: "dev ו-prod שונים רק היכן שצריך" }, run: async (T) => { for (const [env, sku, net] of [["dev", "Standard_LRS", "Enabled"], ["prod", "Standard_ZRS", "Disabled"]]) { const s = T.res(T.valid(await T.bicep("main.bicep", { params: { env, prefix: "shop" } })), "Microsoft.Storage/storageAccounts"), p = s.properties || {}; T.eq([s.sku.name, p.publicNetworkAccess, p.supportsHttpsTrafficOnly, p.minimumTlsVersion, p.allowBlobPublicAccess], [sku, net, true, "TLS1_2", false], `${env}: sku, publicNetworkAccess, supportsHttpsTrafficOnly, minimumTlsVersion, allowBlobPublicAccess`); } } },
    { t: { en: "The output <code>blobEndpoint</code> comes from the resource", he: "ה-output בשם <code>blobEndpoint</code> מגיע מה-resource" }, run: async (T) => { const o = (T.valid(await T.bicep("main.bicep", { params: { env: "dev", prefix: "shop" } })).template.outputs || {}).blobEndpoint; T.ok(o, "no output named blobEndpoint"); T.ok(/reference\(.*primaryEndpoints\.blob/.test(o.value), `the output is ${o.value}`); } }
  ],
  solution: { "main.bicep": `@allowed(['dev', 'prod'])
param env string

@minLength(3)
@maxLength(11)
param prefix string

var perEnv = {
  dev: { sku: 'Standard_LRS', publicNetworkAccess: 'Enabled' }
  prod: { sku: 'Standard_ZRS', publicNetworkAccess: 'Disabled' }
}

resource sa 'Microsoft.Storage/storageAccounts@2026-09-01' = {
  name: '\${prefix}\${uniqueString(resourceGroup().id)}'
  location: resourceGroup().location
  sku: { name: perEnv[env].sku }
  kind: 'StorageV2'
  properties: {
    publicNetworkAccess: perEnv[env].publicNetworkAccess
    supportsHttpsTrafficOnly: true
    minimumTlsVersion: 'TLS1_2'
    allowBlobPublicAccess: false
  }
}

output blobEndpoint string = sa.properties.primaryEndpoints.blob
` },
  hints: [
    { en: `Put both environments in one <code>var perEnv = { dev: {...}, prod: {...} }</code> and read <code>perEnv[env].sku</code>.`, he: `שים את שתי הסביבות ב-<code>var perEnv = { dev: {...}, prod: {...} }</code> אחד, וקרא את <code>perEnv[env].sku</code>.` },
    { en: `The output is <code>sa.properties.primaryEndpoints.blob</code>. Don't build the URL by hand: other Azure clouds use another suffix.`, he: `ה-output הוא <code>sa.properties.primaryEndpoints.blob</code>. אל תבנה את ה-URL ידנית: בעננים אחרים של Azure הסיומת שונה.` }
  ],
  after: {
    en: `<ul><li><code>Standard_LRS</code> to <code>Standard_ZRS</code> on an existing account is a conversion that Azure runs in the background, not a quick update. Choose it on day one.</li><li>With public access disabled, the pipeline can't reach the account either. Plan the private endpoint and a runner inside the network together.</li><li>Real values belong in <code>dev.bicepparam</code> and <code>prod.bicepparam</code>, and CI should run <code>what-if</code> for both.</li></ul>`,
    he: `<ul><li>מעבר מ-<code>Standard_LRS</code> ל-<code>Standard_ZRS</code> בחשבון קיים הוא המרה ש-Azure מריץ ברקע, לא עדכון מהיר. החלט על זה ביום הראשון.</li><li>כשהגישה הציבורית סגורה, גם ה-pipeline לא מגיע לחשבון. תכנן יחד את ה-private endpoint ואת ה-runner שיושב בתוך הרשת.</li><li>הערכים האמיתיים שייכים ל-<code>dev.bicepparam</code> ול-<code>prod.bicepparam</code>, וה-CI צריך להריץ <code>what-if</code> לשניהם.</li></ul>`
  }
}
,
{
  id: "bicep-loops", track: "bicep", level: 2, kind: "refactor", minutes: 20,
  title: { en: "From copy and paste to loops, with zero changes in Azure", he: "מ-copy-paste ללולאות, עם אפס שינויים ב-Azure" },
  why: { en: "The third copy of a firewall rule is where somebody forgets to change the priority. A loop has one place to read and one place to be wrong.", he: "בהעתק השלישי של אותו חוק firewall מישהו שוכח לשנות את ה-priority. בלולאה יש מקום אחד לקרוא ומקום אחד לטעות בו." },
  learn: {
    en: `<p>A loop is written in square brackets, for a whole resource, a property, a variable or an output:</p>
<pre>param ports int[] = [80, 443]

var probes = [for (port, i) in ports: {      // i starts from 0
  name: 'probe-\${port}'
  order: 10 * i
}]

resource disks 'Microsoft.Compute/disks@2025-01-02' = [for name in names: {
  name: 'disk-\${name}'
  ...
}]

output diskIds array = [for (name, i) in names: disks[i].id]</pre>
<p>To loop over an <b>object</b>, use <code>items()</code>. It gives an array of <code>{ key, value }</code>, sorted by key:</p>
<pre>var teams = { web: { size: 4 }, api: { size: 8 } }

[for team in items(teams): { name: team.key, size: team.value.size }]</pre>
<p>The type <code>string[]</code> or <code>{ name: string, port: int }[]</code> on a parameter lets the compiler and Azure check every item.</p>`,
    he: `<p>לולאה כותבים בסוגריים מרובעים, עבור resource שלם, תכונה, משתנה או output:</p>
<pre>param ports int[] = [80, 443]

var probes = [for (port, i) in ports: {      // i starts from 0
  name: 'probe-\${port}'
  order: 10 * i
}]

resource disks 'Microsoft.Compute/disks@2025-01-02' = [for name in names: {
  name: 'disk-\${name}'
  ...
}]

output diskIds array = [for (name, i) in names: disks[i].id]</pre>
<p>כדי לעבור על <b>אובייקט</b> משתמשים ב-<code>items()</code>. הפונקציה נותנת מערך של <code>{ key, value }</code>, ממוין לפי המפתח:</p>
<pre>var teams = { web: { size: 4 }, api: { size: 8 } }

[for team in items(teams): { name: team.key, size: team.value.size }]</pre>
<p>הסוג <code>string[]</code> או <code>{ name: string, port: int }[]</code> על פרמטר נותן ל-compiler ול-Azure לבדוק כל איבר.</p>`
  },
  task: {
    en: `<p>Refactor <code>main.bicep</code>. With the default parameters the result in Azure must stay <b>exactly</b> the same.</p><ul><li>parameter <code>rules</code>: an array of <code>{ name, port, source }</code>, whose default is the three rules of today. Rule number i gets the priority 100 + 10 * i, so the order in the array counts;</li><li>parameter <code>containers</code>: an object. The key is the container name, and the value is <code>{ owner: '...' }</code>. The default is the three containers of today. The owner goes into <code>metadata.owner</code>;</li><li>output <code>containerNames</code>: an array with the names, in the order of <code>items()</code>;</li><li>each of the types <code>containers@</code> and <code>securityRules</code> appears only once in the file, inside a loop.</li></ul>`,
    he: `<p>שכתב את <code>main.bicep</code>. עם פרמטרי ברירת המחדל, התוצאה ב-Azure חייבת להישאר זהה <b>לחלוטין</b>.</p><ul><li>הפרמטר <code>rules</code>: מערך של <code>{ name, port, source }</code>, וברירת המחדל שלו היא שלושת החוקים של היום. חוק מספר i מקבל את ה-priority 100 + 10 * i, כלומר הסדר במערך קובע.</li><li>הפרמטר <code>containers</code>: אובייקט. המפתח הוא שם ה-container, והערך הוא <code>{ owner: '...' }</code>. ברירת המחדל היא שלושת ה-containers של היום. ה-owner נכנס ל-<code>metadata.owner</code>.</li><li>ה-output בשם <code>containerNames</code>: מערך של השמות, לפי הסדר של <code>items()</code>.</li><li>כל אחד מהסוגים <code>containers@</code> ו-<code>securityRules</code> מופיע פעם אחת בלבד בקובץ, בתוך לולאה.</li></ul>`
  },
  files: { "main.bicep": `param location string = resourceGroup().location

resource nsg 'Microsoft.Network/networkSecurityGroups@2026-05-01' = {
  name: 'nsg-shop'
  location: location
  properties: {
    securityRules: [
      {
        name: 'allow-web'
        properties: {
          priority: 100
          direction: 'Inbound'
          access: 'Allow'
          protocol: 'Tcp'
          sourceAddressPrefix: 'AzureFrontDoor.Backend'
          sourcePortRange: '*'
          destinationAddressPrefix: '*'
          destinationPortRange: '443'
        }
      }
      {
        name: 'allow-admin'
        properties: {
          priority: 110
          direction: 'Inbound'
          access: 'Allow'
          protocol: 'Tcp'
          sourceAddressPrefix: '10.8.0.0/24'
          sourcePortRange: '*'
          destinationAddressPrefix: '*'
          destinationPortRange: '22'
        }
      }
      {
        name: 'allow-metrics'
        properties: {
          priority: 120
          direction: 'Inbound'
          access: 'Allow'
          protocol: 'Tcp'
          sourceAddressPrefix: '10.9.0.0/24'
          sourcePortRange: '*'
          destinationAddressPrefix: '*'
          destinationPortRange: '9100'
        }
      }
    ]
  }
}

resource sa 'Microsoft.Storage/storageAccounts@2026-09-01' = {
  name: 'shop\${uniqueString(resourceGroup().id)}'
  location: location
  sku: { name: 'Standard_ZRS' }
  kind: 'StorageV2'

  resource blobs 'blobServices' = {
    name: 'default'
  }
}

resource uploads 'Microsoft.Storage/storageAccounts/blobServices/containers@2026-09-01' = {
  parent: sa::blobs
  name: 'uploads'
  properties: { metadata: { owner: 'web' } }
}

resource invoices 'Microsoft.Storage/storageAccounts/blobServices/containers@2026-09-01' = {
  parent: sa::blobs
  name: 'invoices'
  properties: { metadata: { owner: 'billing' } }
}

resource exports 'Microsoft.Storage/storageAccounts/blobServices/containers@2026-09-01' = {
  parent: sa::blobs
  name: 'exports'
  properties: { metadata: { owner: 'data' } }
}
` },
  preview: { cmd: "az deployment group what-if -f main.bicep", run: show({}) },
  checks: [
    { t: { en: "It builds without errors or warnings", he: "עובר build בלי שגיאות ואזהרות" }, run: async (T) => { await clean(T); } },
    { t: { en: "With the default parameters nothing changes in Azure", he: "עם פרמטרי ברירת המחדל שום דבר לא משתנה ב-Azure" }, run: async (T) => { const n = same(await build(T)), o = same(T.valid(await T.bicep("old.bicep", { files: { "old.bicep": OLD_LOOPS } }))); T.eq(n.map(x => x.id.replace(HOME, "")), o.map(x => x.id.replace(HOME, "")), "the resources"); o.forEach((x, i) => T.eq(n[i], x, x.name)); } },
    { t: { en: "The rules come from the array, and the order gives the priority", he: "החוקים מגיעים מהמערך, והסדר קובע את ה-priority" }, run: async (T) => { const r = await build(T, { rules: [{ name: "allow-db", port: 5432, source: "10.1.0.0/24" }, { name: "allow-api", port: 8080, source: "10.2.0.0/24" }, { name: "allow-a", port: 81, source: "10.3.0.0/24" }, { name: "allow-b", port: 82, source: "10.4.0.0/24" }] }), l = only1(T, r, "Microsoft.Network/networkSecurityGroups").properties.securityRules; T.eq(l.map(x => [x.name, x.properties.priority, String(x.properties.destinationPortRange), x.properties.sourceAddressPrefix].join(" ")), ["allow-db 100 5432 10.1.0.0/24", "allow-api 110 8080 10.2.0.0/24", "allow-a 120 81 10.3.0.0/24", "allow-b 130 82 10.4.0.0/24"], "name, priority, port, source"); } },
    { t: { en: "The containers come from the object, with their owners", he: "ה-containers מגיעים מהאובייקט, עם ה-owner שלהם" }, run: async (T) => { const r = await build(T, { containers: { photos: { owner: "web" }, audit: { owner: "security" } } }), l = every(r, "Microsoft.Storage/storageAccounts/blobServices/containers"); T.eq(l.map(x => `${x.name.split("/").pop()} ${((x.properties || {}).metadata || {}).owner}`).sort(), ["audit security", "photos web"], "containers and owners"); T.eq((r.outputs || {}).containerNames, ["audit", "photos"], "containerNames"); } },
    { t: { en: "An empty list gives nothing, and a broken rule is rejected", he: "רשימה ריקה לא נותנת כלום, וחוק שבור נדחה" }, run: async (T) => { const r = await build(T, { rules: [], containers: {} }); T.eq([only1(T, r, "Microsoft.Network/networkSecurityGroups").properties.securityRules, every(r, "Microsoft.Storage/storageAccounts/blobServices/containers").length, (r.outputs || {}).containerNames], [[], 0, []], "rules, containers, containerNames"); T.invalid(await T.bicep("main.bicep", { params: { rules: [{ name: "allow-db", port: 5432 }] } }), null, "a rule without source"); } },
    { t: { en: "Nothing is copied any more", he: "אין יותר העתקות" }, run: async (T) => { const c = T.code("main.bicep"); T.eq([(c.match(/containers@/g) || []).length, (c.match(/securityRules/g) || []).length], [1, 1], "how many times containers@ and securityRules appear"); } }
  ],
  solution: { "main.bicep": `param location string = resourceGroup().location

type rule = {
  name: string
  port: int
  source: string
}

param rules rule[] = [
  { name: 'allow-web', port: 443, source: 'AzureFrontDoor.Backend' }
  { name: 'allow-admin', port: 22, source: '10.8.0.0/24' }
  { name: 'allow-metrics', port: 9100, source: '10.9.0.0/24' }
]

param containers object = {
  uploads: { owner: 'web' }
  invoices: { owner: 'billing' }
  exports: { owner: 'data' }
}

resource nsg 'Microsoft.Network/networkSecurityGroups@2026-05-01' = {
  name: 'nsg-shop'
  location: location
  properties: {
    securityRules: [
      for (rule, i) in rules: {
        name: rule.name
        properties: {
          priority: 100 + 10 * i
          direction: 'Inbound'
          access: 'Allow'
          protocol: 'Tcp'
          sourceAddressPrefix: rule.source
          sourcePortRange: '*'
          destinationAddressPrefix: '*'
          destinationPortRange: string(rule.port)
        }
      }
    ]
  }
}

resource sa 'Microsoft.Storage/storageAccounts@2026-09-01' = {
  name: 'shop\${uniqueString(resourceGroup().id)}'
  location: location
  sku: { name: 'Standard_ZRS' }
  kind: 'StorageV2'

  resource blobs 'blobServices' = {
    name: 'default'
  }
}

resource container 'Microsoft.Storage/storageAccounts/blobServices/containers@2026-09-01' = [
  for c in items(containers): {
    parent: sa::blobs
    name: c.key
    properties: { metadata: { owner: c.value.owner } }
  }
]

output containerNames array = [for c in items(containers): c.key]
` },
  hints: [
    { en: `Start with the rules: move the three different values into the default of <code>rules</code>, and write <code>securityRules: [for (rule, i) in rules: { ... }]</code>.`, he: `התחל מהחוקים: העבר את שלושת הערכים השונים לברירת המחדל של <code>rules</code>, וכתוב <code>securityRules: [for (rule, i) in rules: { ... }]</code>.` },
    { en: `<code>destinationPortRange</code> is a string and the port is a number, so use <code>string(rule.port)</code>.`, he: `השדה <code>destinationPortRange</code> הוא מחרוזת וה-port הוא מספר, ולכן השתמש ב-<code>string(rule.port)</code>.` },
    { en: `The containers are one resource: <code>= [for c in items(containers): { parent: sa::blobs, name: c.key, ... }]</code>. The output is <code>[for c in items(containers): c.key]</code>.`, he: `ה-containers הם resource אחד: <code>= [for c in items(containers): { parent: sa::blobs, name: c.key, ... }]</code>. ה-output הוא <code>[for c in items(containers): c.key]</code>.` }
  ],
  after: {
    en: `<ul><li>A priority from the index moves when somebody adds a rule in the middle. For a firewall that lives for years, put the priority in the data.</li><li>Taking an item out of the array removes a rule from the NSG, because the rules are one property. Taking a container out of the object leaves it in Azure, because it is a resource of its own.</li><li>Resource loops run in parallel. <code>@batchSize(1)</code> runs them one after the other, which some services need.</li><li>Loop inputs must be known when the deployment starts. You can't loop over a value that a resource returns.</li></ul>`,
    he: `<ul><li>priority שמחושב מהאינדקס זז כשמישהו מוסיף חוק באמצע. ל-firewall שחי שנים, שים את ה-priority בתוך הנתונים.</li><li>הוצאת איבר מהמערך מסירה חוק מה-NSG, כי כל החוקים הם תכונה אחת. הוצאת container מהאובייקט משאירה אותו ב-Azure, כי הוא resource בפני עצמו.</li><li>לולאות של resources רצות במקביל. עם <code>@batchSize(1)</code> הן רצות אחת אחרי השנייה, ויש שירותים שצריכים את זה.</li><li>הקלט של לולאה חייב להיות ידוע כשה-deployment מתחיל. אי אפשר לעבור בלולאה על ערך ש-resource מחזיר.</li></ul>`
  },
  lessons: ["bicep-deep"]
},
{
  id: "bicep-modules", track: "bicep", level: 2, kind: "refactor", minutes: 20,
  title: { en: "Split one file into modules that pass outputs", he: "פצל קובץ אחד ל-modules שמעבירים outputs" },
  why: { en: "The second team wants the same storage account, and copies 40 lines. A module gives them the settings you already got right, and one place to fix them.", he: "הצוות השני רוצה את אותו storage account, ומעתיק 40 שורות. module נותן לו את ההגדרות שכבר דייקת, ומקום אחד לתקן אותן." },
  learn: {
    en: `<p>Every <code>.bicep</code> file can be a <b>module</b>. Its parameters are the inputs, its outputs are the results, and nothing else is visible from outside.</p>
<pre>// modules/registry.bicep
param name string
param location string

resource acr 'Microsoft.ContainerRegistry/registries@2026-11-01' = {
  name: name
  location: location
  sku: { name: 'Premium' }
}

output loginServer string = acr.properties.loginServer</pre>
<pre>// main.bicep
module registry 'modules/registry.bicep' = {
  params: {
    name: 'acmebilling'
    location: location
  }
}

module job 'modules/job.bicep' = {
  params: { server: registry.outputs.loginServer }   // also gives the order</pre>
<p>The caller decides names and locations. The module decides the settings that must be the same everywhere, such as TLS and public access. In Azure, each module becomes a nested deployment.</p>`,
    he: `<p>כל קובץ <code>.bicep</code> יכול להיות <b>module</b>. הפרמטרים שלו הם הקלט, ה-outputs הם התוצאות, ושום דבר אחר לא נראה מבחוץ.</p>
<pre>// modules/registry.bicep
param name string
param location string

resource acr 'Microsoft.ContainerRegistry/registries@2026-11-01' = {
  name: name
  location: location
  sku: { name: 'Premium' }
}

output loginServer string = acr.properties.loginServer</pre>
<pre>// main.bicep
module registry 'modules/registry.bicep' = {
  params: {
    name: 'acmebilling'
    location: location
  }
}

module job 'modules/job.bicep' = {
  params: { server: registry.outputs.loginServer }   // also gives the order</pre>
<p>מי שקורא ל-module מחליט על שמות ועל location. ה-module מחליט על ההגדרות שחייבות להיות זהות בכל מקום, כמו TLS וגישה ציבורית. ב-Azure כל module הופך ל-deployment מקונן.</p>`
  },
  task: {
    en: `<p>Split <code>main.bicep</code>. What is deployed must stay exactly the same.</p><ul><li><code>modules/storage.bicep</code> creates the storage account. Parameters <code>name</code> and <code>location</code>, outputs <code>name</code> and <code>blobEndpoint</code>;</li><li><code>modules/web.bicep</code> creates the plan and the web app. Parameters <code>app</code>, <code>location</code> and <code>blobEndpoint</code>, output <code>hostName</code>;</li><li><code>main.bicep</code> keeps the parameters <code>app</code> and <code>location</code>, contains two modules and no <code>resource</code>, and passes the endpoint from one module to the other;</li><li><code>main.bicep</code> still has the output <code>hostName</code>;</li><li>no warnings.</li></ul>`,
    he: `<p>פצל את <code>main.bicep</code>. מה שנפרס חייב להישאר זהה לחלוטין.</p><ul><li>הקובץ <code>modules/storage.bicep</code> יוצר את ה-storage account. הפרמטרים הם <code>name</code> ו-<code>location</code>, וה-outputs הם <code>name</code> ו-<code>blobEndpoint</code>.</li><li>הקובץ <code>modules/web.bicep</code> יוצר את ה-plan ואת ה-web app. הפרמטרים הם <code>app</code>, <code>location</code> ו-<code>blobEndpoint</code>, וה-output הוא <code>hostName</code>.</li><li>הקובץ <code>main.bicep</code> שומר על הפרמטרים <code>app</code> ו-<code>location</code>, מכיל שני modules ואף <code>resource</code>, ומעביר את ה-endpoint מ-module אחד לשני.</li><li>ל-<code>main.bicep</code> עדיין יש output בשם <code>hostName</code>.</li><li>אין אזהרות.</li></ul>`
  },
  open: "main.bicep",
  files: {
    "main.bicep": `param app string
param location string = resourceGroup().location

resource sa 'Microsoft.Storage/storageAccounts@2026-09-01' = {
  name: '\${app}\${uniqueString(resourceGroup().id)}'
  location: location
  sku: { name: 'Standard_ZRS' }
  kind: 'StorageV2'
  properties: {
    minimumTlsVersion: 'TLS1_2'
    supportsHttpsTrafficOnly: true
    allowBlobPublicAccess: false
    allowSharedKeyAccess: false
  }
}

resource plan 'Microsoft.Web/serverfarms@2025-03-01' = {
  name: 'plan-\${app}'
  location: location
  sku: { name: 'P0v3' }
  kind: 'linux'
  properties: { reserved: true }
}

resource web 'Microsoft.Web/sites@2025-03-01' = {
  name: 'app-\${app}'
  location: location
  identity: { type: 'SystemAssigned' }
  properties: {
    serverFarmId: plan.id
    httpsOnly: true
    siteConfig: {
      minTlsVersion: '1.2'
      appSettings: [
        { name: 'BLOB_ENDPOINT', value: sa.properties.primaryEndpoints.blob }
      ]
    }
  }
}

output hostName string = web.properties.defaultHostName
`,
    "modules/storage.bicep": `// parameters: name, location
// outputs: name, blobEndpoint
`,
    "modules/web.bicep": `// parameters: app, location, blobEndpoint
// outputs: hostName
`
  },
  preview: { cmd: "az deployment group what-if -f main.bicep -p app=cart", run: show({ app: "cart" }) },
  checks: [
    { t: { en: "It builds without errors or warnings", he: "עובר build בלי שגיאות ואזהרות" }, run: async (T) => { await clean(T, { app: "cart" }); for (const f of ["modules/storage.bicep", "modules/web.bicep"]) { const r = await T.bicep(f, { snapshot: false }); T.ok(!(r.diags || []).length, say(r)); T.ok(Object.keys((r.template || {}).resources || {}).length, `${f} creates nothing`); } } },
    { t: { en: "The same three resources are deployed", he: "אותם שלושה resources נפרסים" }, run: async (T) => { const n = same(await build(T, { app: "cart" })), o = same(T.valid(await T.bicep("old.bicep", { params: { app: "cart" }, files: { "old.bicep": OLD_MODULES } }))); T.eq(n.map(x => x.id.replace(HOME, "")), o.map(x => x.id.replace(HOME, "")), "the resources"); o.forEach((x, i) => T.eq(n[i], x, x.name)); } },
    { t: { en: "<code>main.bicep</code> only connects modules", he: "הקובץ <code>main.bicep</code> רק מחבר בין modules" }, run: async (T) => { const c = T.code("main.bicep"), m = c.match(/^\s*resource\s+\w+/m); T.ok(!m, `main.bicep still declares a resource: ${m && m[0].trim()}`); for (const f of ["modules/storage.bicep", "modules/web.bicep"]) T.ok(new RegExp(`module\\s+\\w+\\s+'(\\./)?${f.replace(/[./]/g, "\\$&")}'`).test(c), `main.bicep does not use ${f}`); } },
    { t: { en: "The storage module works alone, with its two outputs", he: "ה-module של ה-storage עובד לבד, עם שני ה-outputs שלו" }, run: async (T) => { const r = T.valid(await T.bicep("modules/storage.bicep", { params: { name: "teststorage1", location: "northeurope" } })), s = only1(T, r, "Microsoft.Storage/storageAccounts"); T.eq([s.name, s.location, (r.resources || []).length], ["teststorage1", "northeurope", 1], "name, location, number of resources"); T.eq((r.outputs || {}).name, "teststorage1", "output name"); isRef(T, (r.outputs || {}).blobEndpoint, HOME + "Microsoft.Storage/storageAccounts/teststorage1", "primaryEndpoints.blob", "output blobEndpoint"); } },
    { t: { en: "The web module gets the endpoint from outside", he: "ה-module של ה-web מקבל את ה-endpoint מבחוץ" }, run: async (T) => { const r = T.valid(await T.bicep("modules/web.bicep", { params: { app: "blog", location: "northeurope", blobEndpoint: "https://x.example.com/" } })), w = only1(T, r, "Microsoft.Web/sites"); T.eq([w.name, w.location, w.properties.siteConfig.appSettings, only1(T, r, "Microsoft.Web/serverfarms").location], ["app-blog", "northeurope", [{ name: "BLOB_ENDPOINT", value: "https://x.example.com/" }], "northeurope"], "web app name, location, app settings, plan location"); isRef(T, (r.outputs || {}).hostName, HOME + "Microsoft.Web/sites/app-blog", "defaultHostName", "output hostName"); } },
    { t: { en: "<code>main.bicep</code> still returns the host name", he: "הקובץ <code>main.bicep</code> עדיין מחזיר את ה-host name" }, run: async (T) => { const r = await build(T, { app: "cart" }); isRef(T, (r.outputs || {}).hostName, HOME + "Microsoft.Web/sites/app-cart", "defaultHostName", "output hostName"); } }
  ],
  solution: {
    "main.bicep": `param app string
param location string = resourceGroup().location

module storage 'modules/storage.bicep' = {
  params: {
    name: '\${app}\${uniqueString(resourceGroup().id)}'
    location: location
  }
}

module web 'modules/web.bicep' = {
  params: {
    app: app
    location: location
    blobEndpoint: storage.outputs.blobEndpoint
  }
}

output hostName string = web.outputs.hostName
`,
    "modules/storage.bicep": `@minLength(3)
@maxLength(24)
param name string
param location string

resource sa 'Microsoft.Storage/storageAccounts@2026-09-01' = {
  name: name
  location: location
  sku: { name: 'Standard_ZRS' }
  kind: 'StorageV2'
  properties: {
    minimumTlsVersion: 'TLS1_2'
    supportsHttpsTrafficOnly: true
    allowBlobPublicAccess: false
    allowSharedKeyAccess: false
  }
}

output name string = sa.name
output blobEndpoint string = sa.properties.primaryEndpoints.blob
`,
    "modules/web.bicep": `param app string
param location string
param blobEndpoint string

resource plan 'Microsoft.Web/serverfarms@2025-03-01' = {
  name: 'plan-\${app}'
  location: location
  sku: { name: 'P0v3' }
  kind: 'linux'
  properties: { reserved: true }
}

resource web 'Microsoft.Web/sites@2025-03-01' = {
  name: 'app-\${app}'
  location: location
  identity: { type: 'SystemAssigned' }
  properties: {
    serverFarmId: plan.id
    httpsOnly: true
    siteConfig: {
      minTlsVersion: '1.2'
      appSettings: [
        { name: 'BLOB_ENDPOINT', value: blobEndpoint }
      ]
    }
  }
}

output hostName string = web.properties.defaultHostName
`
  },
  hints: [
    { en: `Move each resource as it is, then look which names it no longer knows. Those are the parameters.`, he: `העבר כל resource כמו שהוא, ואז בדוק אילו שמות הוא כבר לא מכיר. אלה הפרמטרים.` },
    { en: `The connection is <code>blobEndpoint: storage.outputs.blobEndpoint</code>, and the last line of main is <code>web.outputs.hostName</code>.`, he: `החיבור הוא <code>blobEndpoint: storage.outputs.blobEndpoint</code>, והשורה האחרונה ב-main היא <code>web.outputs.hostName</code>.` }
  ],
  after: {
    en: `<ul><li>Moving a resource into a module changes nothing in Azure. ARM knows resources by their id and keeps no state file, so there is no <code>moved</code> block like in Terraform.</li><li>Don't make a module for one resource with twenty parameters. A module is worth it when it makes decisions for its caller.</li><li>Share modules through a registry with a version: <code>br:acmeregistry.azurecr.io/bicep/storage:1.4.0</code>. Look at Azure Verified Modules before you write your own.</li><li>Outputs of a module are saved in the deployment history like any output, so keys must not go through them.</li></ul>`,
    he: `<ul><li>העברה של resource לתוך module לא משנה כלום ב-Azure. ARM מזהה resources לפי ה-id ולא מחזיק קובץ state, ולכן אין כאן בלוק <code>moved</code> כמו ב-Terraform.</li><li>אל תיצור module ל-resource אחד עם עשרים פרמטרים. module משתלם כשהוא מקבל החלטות במקום מי שקורא לו.</li><li>שתף modules דרך registry ועם גרסה: <code>br:acmeregistry.azurecr.io/bicep/storage:1.4.0</code>. לפני שאתה כותב אחד משלך, בדוק את Azure Verified Modules.</li><li>outputs של module נשמרים בהיסטוריית ה-deployments כמו כל output, ולכן אסור להעביר דרכם מפתחות.</li></ul>`
  },
  lessons: ["bicep-deep"]
},
{
  id: "bicep-role-assignments", track: "bicep", level: 3, kind: "fix", minutes: 25,
  title: { en: "Role assignments: stable names, a narrow scope and the right role", he: "role assignments: שם יציב, scope צר ו-role נכון" },
  why: { en: "The deployment works once and fails the second time with <code>RoleAssignmentExists</code>. And both apps turned out to be Contributor on the whole resource group.", he: "ה-deployment עובד פעם אחת ונכשל בשנייה עם <code>RoleAssignmentExists</code>. ומתברר ששתי האפליקציות הן Contributor על כל ה-resource group." },
  learn: {
    en: `<p>A role assignment says: this <b>principal</b> has this <b>role</b> on this <b>scope</b>. It is a resource whose name must be a GUID.</p>
<pre>resource pull 'Microsoft.Authorization/roleAssignments@2022-04-01' = {
  name: guid(registry.id, bot.id, acrPull)      // scope + principal + role
  scope: registry                               // without it: the whole resource group
  properties: {
    principalId: bot.properties.principalId     // the object id, not the client id
    principalType: 'ServicePrincipal'
    roleDefinitionId: acrPull
  }
}

var acrPull = subscriptionResourceId('Microsoft.Authorization/roleDefinitions', '7f951dda-4ed3-4680-a7ca-43fe172d538d')</pre>
<p><code>guid()</code> always gives the same result for the same inputs. If the name has all three parts, the same assignment gets the same name on every deployment, and two different ones never collide.</p>
<p>A name must be known <b>before</b> the deployment starts. The id of an identity is known. Its <code>principalId</code> is not: Azure creates it.</p>
<p><code>principalType</code> tells Azure not to look the new identity up in the directory, where it may not have arrived yet.</p>`,
    he: `<p>role assignment אומר: ל-<b>principal</b> הזה יש את ה-<b>role</b> הזה על ה-<b>scope</b> הזה. זה resource, והשם שלו חייב להיות GUID.</p>
<pre>resource pull 'Microsoft.Authorization/roleAssignments@2022-04-01' = {
  name: guid(registry.id, bot.id, acrPull)      // scope + principal + role
  scope: registry                               // without it: the whole resource group
  properties: {
    principalId: bot.properties.principalId     // the object id, not the client id
    principalType: 'ServicePrincipal'
    roleDefinitionId: acrPull
  }
}

var acrPull = subscriptionResourceId('Microsoft.Authorization/roleDefinitions', '7f951dda-4ed3-4680-a7ca-43fe172d538d')</pre>
<p>הפונקציה <code>guid()</code> תמיד נותנת אותה תוצאה לאותו קלט. אם שלושת החלקים נמצאים בשם, אותו assignment מקבל אותו שם בכל deployment, ושניים שונים אף פעם לא מתנגשים.</p>
<p>שם חייב להיות ידוע <b>לפני</b> שה-deployment מתחיל. ה-id של identity ידוע מראש. ה-<code>principalId</code> שלו לא: Azure יוצר אותו.</p>
<p>השדה <code>principalType</code> אומר ל-Azure לא לחפש את ה-identity החדש ב-directory, כי ייתכן שהוא עוד לא הגיע לשם.</p>`
  },
  task: {
    en: `<p>Fix <code>main.bicep</code>. Every app in <code>apps</code> has its own identity <code>id-&lt;app&gt;</code>, and all of them only read files from the container <code>invoices</code>.</p><ul><li>each identity gets one role assignment, with the role <b>Storage Blob Data Reader</b> (<code>2a2b9908-6ea1-4ae2-8e65-a410df84e7d1</code>) and no other role;</li><li>the scope is the container <code>invoices</code>, not the storage account or the resource group;</li><li><code>principalType</code> is <code>ServicePrincipal</code>;</li><li>the name is the same on every deployment, also when the order of <code>apps</code> changes, and different for each app. If the same file is deployed in another resource group, or used with another role, the names are different too;</li><li>no parameter for the names is left, and there are no warnings.</li></ul>`,
    he: `<p>תקן את <code>main.bicep</code>. לכל אפליקציה ב-<code>apps</code> יש identity משלה בשם <code>id-&lt;app&gt;</code>, וכולן רק קוראות קבצים מה-container <code>invoices</code>.</p><ul><li>כל identity מקבל role assignment אחד, עם ה-role <b>Storage Blob Data Reader</b> (<code>2a2b9908-6ea1-4ae2-8e65-a410df84e7d1</code>), ובלי שום role אחר.</li><li>ה-scope הוא ה-container <code>invoices</code>, ולא ה-storage account או ה-resource group.</li><li>השדה <code>principalType</code> הוא <code>ServicePrincipal</code>.</li><li>השם זהה בכל deployment, גם כשהסדר של <code>apps</code> משתנה, ושונה לכל אפליקציה. אם פורסים את אותו קובץ ב-resource group אחר, או משתמשים בו עם role אחר, גם אז השמות שונים.</li><li>לא נשאר פרמטר עבור השמות, ואין אזהרות.</li></ul>`
  },
  files: { "main.bicep": `param apps string[] = ['api', 'worker']
param location string = resourceGroup().location
param seed string = newGuid()

// Contributor
var roleId = 'b24988ac-6180-42a0-ab88-20f7382dd24c'

resource sa 'Microsoft.Storage/storageAccounts@2026-09-01' = {
  name: 'shop\${uniqueString(resourceGroup().id)}'
  location: location
  sku: { name: 'Standard_ZRS' }
  kind: 'StorageV2'
  properties: { allowSharedKeyAccess: false }

  resource blobs 'blobServices' = {
    name: 'default'

    resource invoices 'containers' = {
      name: 'invoices'
    }
  }
}

resource ids 'Microsoft.ManagedIdentity/userAssignedIdentities@2024-11-30' = [
  for app in apps: {
    name: 'id-\${app}'
    location: location
  }
]

resource access 'Microsoft.Authorization/roleAssignments@2022-04-01' = [
  for (app, i) in apps: {
    name: guid(seed, app)
    properties: {
      principalId: ids[i].properties.clientId
      roleDefinitionId: subscriptionResourceId('Microsoft.Authorization/roleDefinitions', roleId)
    }
  }
]
` },
  preview: { cmd: "az deployment group what-if -f main.bicep  # only the role assignments", run: async (T) => { const r = await T.bicep("main.bicep", { params: {} }); return [say(r), r.deployError || "", text(every(r, RA))].filter(Boolean).join("\n"); } },
  checks: [
    { t: { en: "It builds without errors or warnings", he: "עובר build בלי שגיאות ואזהרות" }, run: async (T) => { await clean(T); } },
    { t: { en: "One assignment for each app, to its own identity", he: "assignment אחד לכל אפליקציה, ל-identity שלה" }, run: async (T) => { const r = await build(T, { apps: ["api", "worker", "mailer"] }), l = every(r, RA); T.eq(l.length, 3, "number of role assignments for 3 apps"); const got = l.map(x => refOf(x.properties.principalId)); got.forEach((g, i) => T.ok(g && g.path === "principalId", `principalId is ${l[i].properties.principalId}; expected the property principalId of an identity`)); T.eq(got.map(g => g.id.split("/").pop()).sort(), ["id-api", "id-mailer", "id-worker"], "identities with an assignment"); T.eq([...new Set(l.map(x => x.properties.principalType))], ["ServicePrincipal"], "principalType"); } },
    { t: { en: "The role is Storage Blob Data Reader, on the container only", he: "ה-role הוא Storage Blob Data Reader, על ה-container בלבד" }, run: async (T) => { const r = await build(T), sa = only1(T, r, "Microsoft.Storage/storageAccounts"); T.ok(every(r, RA).length, "there are no role assignments"); for (const x of every(r, RA)) { T.eq(x.properties.roleDefinitionId.split("/").pop(), "2a2b9908-6ea1-4ae2-8e65-a410df84e7d1", "the role"); T.eq(low(x.id.split("/providers/Microsoft.Authorization/")[0]), low(`${sa.id}/blobServices/default/containers/invoices`), "the scope"); } T.eq(every(r, "Microsoft.Storage/storageAccounts/blobServices/containers").map(x => x.name.split("/").pop()), ["invoices"], "containers"); } },
    { t: { en: "The names are the same on the next deployment", he: "השמות זהים גם ב-deployment הבא" }, run: async (T) => { const n = async (p) => Object.fromEntries(every(await build(T, p), RA).map(x => [((refOf(x.properties.principalId) || {}).id || "").split("/").pop(), x.name])), a = await n(); T.eq(await n(), a, "names in the second deployment"); const c = T.code("main.bicep").match(/newGuid|utcNow/); T.ok(!c, `the file still uses ${c && c[0]}(), which gives another value every time`); T.eq(await n({ apps: ["worker", "api"] }), a, "names after changing the order of the apps"); } },
    { t: { en: "The names differ by app, scope and role", he: "השמות שונים לפי אפליקציה, scope ו-role" }, run: async (T) => { const n = (r) => every(r, RA).map(x => x.name), a = n(await build(T)), g = n(await build(T, {}, { resourceGroup: "rg-other" })); T.eq(new Set(a).size, 2, "different names for 2 apps"); T.ok(!a.some(x => g.includes(x)), "another resource group gives the same names, so the name does not depend on the scope"); const src = T.src("main.bicep"), other = src.split("2a2b9908-6ea1-4ae2-8e65-a410df84e7d1").join("ba92f5b4-2d11-453d-a403-e96b0029c9fe"); T.ok(other !== src, "the role id 2a2b9908-6ea1-4ae2-8e65-a410df84e7d1 is not in main.bicep"); const o = n(await build(T, {}, { files: { "main.bicep": other } })); T.ok(!a.some(x => o.includes(x)), "the same app with another role gets the same name; Azure refuses to change the role of an existing assignment"); } }
  ],
  solution: { "main.bicep": `param apps string[] = ['api', 'worker']
param location string = resourceGroup().location

// Storage Blob Data Reader
var readerRole = subscriptionResourceId(
  'Microsoft.Authorization/roleDefinitions',
  '2a2b9908-6ea1-4ae2-8e65-a410df84e7d1'
)

resource sa 'Microsoft.Storage/storageAccounts@2026-09-01' = {
  name: 'shop\${uniqueString(resourceGroup().id)}'
  location: location
  sku: { name: 'Standard_ZRS' }
  kind: 'StorageV2'
  properties: { allowSharedKeyAccess: false }

  resource blobs 'blobServices' = {
    name: 'default'

    resource invoices 'containers' = {
      name: 'invoices'
    }
  }
}

resource ids 'Microsoft.ManagedIdentity/userAssignedIdentities@2024-11-30' = [
  for app in apps: {
    name: 'id-\${app}'
    location: location
  }
]

resource access 'Microsoft.Authorization/roleAssignments@2022-04-01' = [
  for (app, i) in apps: {
    name: guid(sa::blobs::invoices.id, ids[i].id, readerRole)
    scope: sa::blobs::invoices
    properties: {
      principalId: ids[i].properties.principalId
      principalType: 'ServicePrincipal'
      roleDefinitionId: readerRole
    }
  }
]
` },
  hints: [
    { en: `The name needs three inputs that are known before the deployment: the id of the container, the id of the identity and the role.`, he: `לשם צריך שלושה ערכים שידועים לפני ה-deployment: ה-id של ה-container, ה-id של ה-identity וה-role.` },
    { en: `A nested resource is reached with <code>::</code>, so the scope is <code>sa::blobs::invoices</code>. Use it in <code>scope</code> and in <code>guid(sa::blobs::invoices.id, ids[i].id, ...)</code>.`, he: `ל-resource מקונן מגיעים עם <code>::</code>, ולכן ה-scope הוא <code>sa::blobs::invoices</code>. השתמש בו ב-<code>scope</code> וב-<code>guid(sa::blobs::invoices.id, ids[i].id, ...)</code>.` }
  ],
  after: {
    en: `<ul><li>If you delete an identity and create it again with the same name, it gets a new <code>principalId</code> but the assignment keeps its name, and Azure answers <code>RoleAssignmentUpdateNotPermitted</code>. Delete the old assignment, or change something in the <code>guid()</code>.</li><li>Contributor can't even read blobs with Entra ID. It is a management role. Data needs a role with <b>Data</b> in its name.</li><li>A new assignment can take up to about 10 minutes to work, so an app that starts right after the deployment must retry.</li><li>The pipeline itself needs <code>roleAssignments/write</code>. Give it <b>Role Based Access Control Administrator</b> with a condition on the roles, not Owner.</li></ul>`,
    he: `<ul><li>אם מוחקים identity ויוצרים אותו שוב באותו שם, הוא מקבל <code>principalId</code> חדש אבל השם של ה-assignment לא משתנה, ו-Azure עונה <code>RoleAssignmentUpdateNotPermitted</code>. מחק את ה-assignment הישן, או שנה משהו ב-<code>guid()</code>.</li><li>Contributor אפילו לא יכול לקרוא blobs דרך Entra ID, כי זה role של ניהול. לגישה לנתונים צריך role שיש בשמו <b>Data</b>.</li><li>assignment חדש יכול להתחיל לעבוד רק אחרי עד כ-10 דקות, ולכן אפליקציה שעולה מיד אחרי ה-deployment חייבת retry.</li><li>גם ה-pipeline עצמו צריך <code>roleAssignments/write</code>. תן לו <b>Role Based Access Control Administrator</b> עם תנאי על ה-roles, ולא Owner.</li></ul>`
  },
  lessons: ["bicep-deep"]
},
{
  id: "bicep-shared-types", track: "bicep", level: 3, kind: "write", minutes: 30,
  title: { en: "User-defined types shared between files", he: "טיפוסים משלך שמשותפים בין קבצים" },
  why: { en: "With <code>param queues array</code>, a typo such as <code>maxDelivry</code> is silently ignored, and the default goes to prod. A typed parameter stops it before the deployment.", he: "עם <code>param queues array</code>, שגיאת הקלדה כמו <code>maxDelivry</code> עוברת בשקט, וברירת המחדל מגיעה ל-prod. פרמטר עם טיפוס עוצר אותה לפני ה-deployment." },
  learn: {
    en: `<p>A <b>type</b> describes the shape of a value. Decorators work on every property, <code>?</code> makes a property optional, and <code>@sealed()</code> refuses unknown properties. With <code>@export()</code>, other files can <code>import</code> types, variables and functions:</p>
<pre>// shared.bicep
@export()
@sealed()
type diskConfig = {
  @minLength(1)
  name: string
  @maxValue(4096)
  sizeGb: int
  tier: ('Premium_LRS' | 'StandardSSD_LRS')?     // one of these, or nothing
}

@export()
func diskName(env string, name string) string => 'disk-\${env}-\${name}'</pre>
<pre>// main.bicep
import { diskConfig, diskName } from 'shared.bicep'

param disks diskConfig[]

  name: diskName('dev', disk.name)
  sku: { name: disk.?tier ?? 'StandardSSD_LRS' }     // the value, or a default when it is missing</pre>
<p>Without <code>@sealed()</code>, an unknown property is only a warning when the value is written in Bicep, and nothing at all when it comes from a JSON file. A function can use only its own parameters and exported variables.</p>`,
    he: `<p><b>type</b> מתאר את הצורה של ערך. ה-decorators עובדים על כל תכונה, הסימן <code>?</code> הופך תכונה לאופציונלית, ו-<code>@sealed()</code> דוחה תכונות לא מוכרות. עם <code>@export()</code>, קבצים אחרים יכולים לעשות <code>import</code> לטיפוסים, למשתנים ולפונקציות:</p>
<pre>// shared.bicep
@export()
@sealed()
type diskConfig = {
  @minLength(1)
  name: string
  @maxValue(4096)
  sizeGb: int
  tier: ('Premium_LRS' | 'StandardSSD_LRS')?     // one of these, or nothing
}

@export()
func diskName(env string, name string) string => 'disk-\${env}-\${name}'</pre>
<pre>// main.bicep
import { diskConfig, diskName } from 'shared.bicep'

param disks diskConfig[]

  name: diskName('dev', disk.name)
  sku: { name: disk.?tier ?? 'StandardSSD_LRS' }     // the value, or a default when it is missing</pre>
<p>בלי <code>@sealed()</code>, תכונה לא מוכרת היא רק אזהרה כשהערך כתוב ב-Bicep, ולא כלום כשהוא מגיע מקובץ JSON. פונקציה יכולה להשתמש רק בפרמטרים שלה ובמשתנים שיש להם export.</p>`
  },
  task: {
    en: `<p>Write <code>types.bicep</code> and use it in both other files. Both files import from it, and it is the only place that defines the shape.</p><ul><li>exported type <code>queueConfig</code>, sealed: <code>name</code> (3 to 40 characters), <code>lockSeconds</code> (whole number, 5 to 300), optional <code>maxDelivery</code> (whole number, 1 to 100), optional <code>mode</code> (<code>'standard'</code> or <code>'ordered'</code>);</li><li>exported function <code>seconds(n)</code>, which turns <code>30</code> into the ISO 8601 text <code>PT30S</code>;</li><li><code>modules/queues.bicep</code>: parameters <code>busName</code> and <code>queues</code> (an array of the type). One queue per item in the <b>existing</b> namespace <code>busName</code>, with <code>lockDuration</code>, <code>maxDeliveryCount</code> (default 10) and <code>requiresSession</code> (true only for <code>ordered</code>);</li><li><code>main.bicep</code>: parameter <code>queues</code> (an array of the type). It creates the namespace as before, and calls the module after it;</li><li>no warnings.</li></ul>`,
    he: `<p>כתוב את <code>types.bicep</code> והשתמש בו בשני הקבצים האחרים. שניהם עושים ממנו import, והוא המקום היחיד שמגדיר את הצורה.</p><ul><li>type בשם <code>queueConfig</code>, עם export ו-sealed: <code>name</code> (3 עד 40 תווים), <code>lockSeconds</code> (מספר שלם, 5 עד 300), <code>maxDelivery</code> אופציונלי (מספר שלם, 1 עד 100), ו-<code>mode</code> אופציונלי (<code>'standard'</code> או <code>'ordered'</code>).</li><li>פונקציה <code>seconds(n)</code> עם export, שהופכת <code>30</code> לטקסט <code>PT30S</code> לפי ISO 8601.</li><li>הקובץ <code>modules/queues.bicep</code>: הפרמטרים <code>busName</code> ו-<code>queues</code> (מערך של הטיפוס). queue אחד לכל איבר בתוך ה-namespace ה<b>קיים</b> <code>busName</code>, עם <code>lockDuration</code>, <code>maxDeliveryCount</code> (ברירת המחדל 10) ו-<code>requiresSession</code> (נכון רק עבור <code>ordered</code>).</li><li>הקובץ <code>main.bicep</code>: הפרמטר <code>queues</code> (מערך של הטיפוס). הוא יוצר את ה-namespace כמו קודם, וקורא ל-module אחריו.</li><li>אין אזהרות.</li></ul>`
  },
  open: "types.bicep",
  files: {
    "types.bicep": `// the shape of a queue, and small helpers
`,
    "main.bicep": `param queues array
param location string = resourceGroup().location

resource bus 'Microsoft.ServiceBus/namespaces@2026-01-01' = {
  name: 'sb-shop-\${uniqueString(resourceGroup().id)}'
  location: location
  sku: { name: 'Standard', tier: 'Standard' }
}

module q 'modules/queues.bicep' = {
  params: {
    busName: 'sb-shop'
    queues: queues
  }
}
`,
    "modules/queues.bicep": `param busName string
param queues array

resource bus 'Microsoft.ServiceBus/namespaces@2026-01-01' existing = {
  name: busName
}

resource queue 'Microsoft.ServiceBus/namespaces/queues@2026-01-01' = [
  for q in queues: {
    parent: bus
    name: q.name
    properties: {
      lockDuration: 'PT30S'
      maxDeliveryCount: 10
    }
  }
]
`
  },
  preview: { cmd: "az deployment group what-if -f main.bicep -p queues.json", run: show({ queues: [{ name: "orders", lockSeconds: 60, mode: "ordered" }, { name: "emails", lockSeconds: 30, maxDelivery: 3 }] }) },
  checks: [
    { t: { en: "It builds without errors or warnings", he: "עובר build בלי שגיאות ואזהרות" }, run: async (T) => { await clean(T, { queues: [{ name: "orders", lockSeconds: 60 }] }); } },
    { t: { en: "Queues get their settings and the right defaults", he: "ה-queues מקבלים את ההגדרות שלהם ואת ברירות המחדל הנכונות" }, run: async (T) => { const r = await build(T, { queues: [{ name: "orders", lockSeconds: 60, mode: "ordered" }, { name: "emails", lockSeconds: 300, maxDelivery: 3 }, { name: "audit", lockSeconds: 5, mode: "standard" }] }), bus = only1(T, r, "Microsoft.ServiceBus/namespaces"); T.eq(every(r, "Microsoft.ServiceBus/namespaces/queues").map(q => [q.name, q.properties.lockDuration, q.properties.maxDeliveryCount, q.properties.requiresSession || false].join(" ")).sort(), [`${bus.name}/audit PT5S 10 false`, `${bus.name}/emails PT300S 3 false`, `${bus.name}/orders PT60S 10 true`], "queue, lockDuration, maxDeliveryCount, requiresSession"); } },
    { t: { en: "Mistakes are rejected before the deployment", he: "טעויות נדחות לפני ה-deployment" }, run: async (T) => { const ok = { name: "orders", lockSeconds: 60 }; for (const g of [{ name: "abc", lockSeconds: 5, maxDelivery: 1 }, { name: "a".repeat(40), lockSeconds: 300, maxDelivery: 100 }]) T.valid(await T.bicep("main.bicep", { params: { queues: [g] } })); for (const [w, q] of BAD_QUEUES(ok)) T.invalid(await T.bicep("main.bicep", { params: { queues: [ok, q] } }), /queues/, w); } },
    { t: { en: "The module has the same guard, for everybody else who calls it", he: "ל-module יש אותה הגנה, לכל מי שקורא לו" }, run: async (T) => { const ok = { name: "orders", lockSeconds: 60 }; T.valid(await T.bicep("modules/queues.bicep", { params: { busName: "sb-x", queues: [ok] } })); for (const [w, q] of BAD_QUEUES(ok)) T.invalid(await T.bicep("modules/queues.bicep", { params: { busName: "sb-x", queues: [q] } }), /queues/, "modules/queues.bicep: " + w); } },
    { t: { en: "The shape is defined once, and exported", he: "הצורה מוגדרת פעם אחת, עם export" }, run: async (T) => { const files = { "probe.bicep": `import { queueConfig, seconds } from 'types.bicep'\nparam q queueConfig\noutput a string = seconds(30)\noutput b string = seconds(q.lockSeconds)\n` }, r = T.valid(await T.bicep("probe.bicep", { files, params: { q: { name: "orders", lockSeconds: 7 } } })); T.eq([(r.outputs || {}).a, (r.outputs || {}).b], ["PT30S", "PT7S"], "seconds(30), seconds(7)"); for (const f of ["main.bicep", "modules/queues.bicep"]) { const c = T.code(f); T.ok(/\bimport\b[\s\S]*?\bfrom\s+'[^']*types\.bicep'/.test(c), `${f} does not import from types.bicep`); T.ok(!/^\s*type\s+\w+\s*=\s*\{/m.test(c), `${f} defines its own object type; the shape belongs in types.bicep`); } } },
    { t: { en: "The module waits for the namespace", he: "ה-module מחכה ל-namespace" }, run: async (T) => { const r = await build(T, { queues: [{ name: "orders", lockSeconds: 60 }] }); T.ok(dependsOn(r.template, "Microsoft.Resources/deployments", "Microsoft.ServiceBus/namespaces"), "main.bicep passes the namespace name as text, so the queues may be created before the namespace; use bus.name"); } }
  ],
  solution: {
    "types.bicep": `// the shape of a queue, and small helpers
@export()
@sealed()
type queueConfig = {
  @minLength(3)
  @maxLength(40)
  name: string

  @description('How long a receiver holds a message before it is given to another one')
  @minValue(5)
  @maxValue(300)
  lockSeconds: int

  @minValue(1)
  @maxValue(100)
  maxDelivery: int?

  mode: ('standard' | 'ordered')?
}

@export()
func seconds(n int) string => 'PT\${n}S'
`,
    "main.bicep": `import { queueConfig } from 'types.bicep'

param queues queueConfig[]
param location string = resourceGroup().location

resource bus 'Microsoft.ServiceBus/namespaces@2026-01-01' = {
  name: 'sb-shop-\${uniqueString(resourceGroup().id)}'
  location: location
  sku: { name: 'Standard', tier: 'Standard' }
}

module q 'modules/queues.bicep' = {
  params: {
    busName: bus.name
    queues: queues
  }
}
`,
    "modules/queues.bicep": `import { queueConfig, seconds } from '../types.bicep'

param busName string
param queues queueConfig[]

resource bus 'Microsoft.ServiceBus/namespaces@2026-01-01' existing = {
  name: busName
}

resource queue 'Microsoft.ServiceBus/namespaces/queues@2026-01-01' = [
  for q in queues: {
    parent: bus
    name: q.name
    properties: {
      lockDuration: seconds(q.lockSeconds)
      maxDeliveryCount: q.?maxDelivery ?? 10
      requiresSession: q.?mode == 'ordered'
    }
  }
]
`
  },
  hints: [
    { en: `Write the type first and use it as <code>queueConfig[]</code> in both files. From the module, the path is <code>'../types.bicep'</code>.`, he: `כתוב קודם את הטיפוס, והשתמש בו כ-<code>queueConfig[]</code> בשני הקבצים. מתוך ה-module הנתיב הוא <code>'../types.bicep'</code>.` },
    { en: `An optional property is <code>maxDelivery: int?</code>, and you read it with <code>q.?maxDelivery ?? 10</code>. A choice is <code>('standard' | 'ordered')?</code>.`, he: `תכונה אופציונלית כותבים <code>maxDelivery: int?</code>, וקוראים אותה עם <code>q.?maxDelivery ?? 10</code>. בחירה מתוך רשימה כותבים <code>('standard' | 'ordered')?</code>.` },
    { en: `The module is not connected to the namespace yet: pass <code>busName: bus.name</code> and not a text.`, he: `ה-module עדיין לא מחובר ל-namespace: העבר <code>busName: bus.name</code> ולא טקסט.` }
  ],
  after: {
    en: `<ul><li>Exported types can also be published in a registry, so many teams share one definition: <code>import { queueConfig } from 'br:...'</code>.</li><li>For a shape with several variants, use a tagged union with <code>@discriminator('kind')</code>. Each variant then has its own required properties.</li><li><code>resourceInput&lt;'type@version'&gt;</code> takes the type of a property from the Azure schema, so you don't write the list of SKUs by hand.</li><li>Making a type stricter breaks callers, exactly like an API change. Raise the module version.</li></ul>`,
    he: `<ul><li>אפשר גם לפרסם טיפוסים עם export ב-registry, כך שהרבה צוותים חולקים הגדרה אחת: <code>import { queueConfig } from 'br:...'</code>.</li><li>לצורה שיש לה כמה וריאנטים, השתמש ב-tagged union עם <code>@discriminator('kind')</code>. כך לכל וריאנט יש תכונות חובה משלו.</li><li>הביטוי <code>resourceInput&lt;'type@version'&gt;</code> לוקח את הטיפוס של תכונה מתוך הסכמה של Azure, ואז לא צריך לכתוב ביד את רשימת ה-SKUs.</li><li>טיפוס מחמיר יותר שובר את מי שקורא לך, בדיוק כמו שינוי ב-API. העלה את הגרסה של ה-module.</li></ul>`
  },
  lessons: ["bicep-deep"]
},
{
  id: "bicep-private-endpoint", track: "bicep", level: 3, kind: "write", minutes: 30,
  title: { en: "Private endpoint for blobs, with DNS that really works", he: "private endpoint ל-blobs, עם DNS שבאמת עובד" },
  why: { en: "The endpoint is green in the portal, and the app still gets 403. Its DNS still returns the public address, because one of four small resources is missing.", he: "ה-endpoint ירוק ב-portal, והאפליקציה עדיין מקבלת 403. ה-DNS שלה ממשיך להחזיר את הכתובת הציבורית, כי חסר אחד מארבעה resources קטנים." },
  learn: {
    en: `<p>A private endpoint is a network card in your subnet that leads to one service. For the name to resolve to it, four things must fit together. Here they are for a Key Vault:</p>
<ol><li>the <b>endpoint</b>, with <code>privateLinkServiceId</code> and a <code>groupIds</code> that says which part of the service (<code>vault</code>);</li><li>a <b>private DNS zone</b> with the exact name that Azure uses for that service (<code>privatelink.vaultcore.azure.net</code>), location <code>global</code>;</li><li>a <b>virtual network link</b>, so the network asks this zone;</li><li>a <b>DNS zone group</b> on the endpoint. It writes the A record, and updates it if the address changes.</li></ol>
<pre>resource pe 'Microsoft.Network/privateEndpoints@2026-05-01' = {
  name: 'pe-vault'
  location: location
  properties: {
    subnet: { id: subnetId }
    privateLinkServiceConnections: [
      { name: 'vault', properties: { privateLinkServiceId: kv.id, groupIds: ['vault'] } }
    ]
  }

  resource dns 'privateDnsZoneGroups' = {
    name: 'default'
    properties: {
      privateDnsZoneConfigs: [{ name: 'vault', properties: { privateDnsZoneId: zone.id } }]
    }
  }
}</pre>
<p>For blobs, the <code>groupIds</code> value is <code>blob</code> and the zone is <code>privatelink.blob.</code> plus the storage suffix of the cloud, which is <code>environment().suffixes.storage</code>. The type of the link is <code>Microsoft.Network/privateDnsZones/virtualNetworkLinks</code>.</p>`,
    he: `<p>private endpoint הוא כרטיס רשת ב-subnet שלך, שמוביל לשירות אחד. כדי שהשם יתורגם אליו, ארבעה דברים צריכים להתאים. הנה הם עבור Key Vault:</p>
<ol><li>ה-<b>endpoint</b>, עם <code>privateLinkServiceId</code> ועם <code>groupIds</code> שאומר לאיזה חלק של השירות (<code>vault</code>).</li><li><b>private DNS zone</b> עם השם המדויק ש-Azure משתמש בו לשירות הזה (<code>privatelink.vaultcore.azure.net</code>), וב-location <code>global</code>.</li><li><b>virtual network link</b>, כדי שהרשת תשאל את ה-zone הזה.</li><li><b>DNS zone group</b> על ה-endpoint. הוא כותב את רשומת ה-A, ומעדכן אותה אם הכתובת משתנה.</li></ol>
<pre>resource pe 'Microsoft.Network/privateEndpoints@2026-05-01' = {
  name: 'pe-vault'
  location: location
  properties: {
    subnet: { id: subnetId }
    privateLinkServiceConnections: [
      { name: 'vault', properties: { privateLinkServiceId: kv.id, groupIds: ['vault'] } }
    ]
  }

  resource dns 'privateDnsZoneGroups' = {
    name: 'default'
    properties: {
      privateDnsZoneConfigs: [{ name: 'vault', properties: { privateDnsZoneId: zone.id } }]
    }
  }
}</pre>
<p>עבור blobs, הערך ב-<code>groupIds</code> הוא <code>blob</code>, וה-zone הוא <code>privatelink.blob.</code> ואחריו הסיומת של storage באותו ענן, כלומר <code>environment().suffixes.storage</code>. הסוג של ה-link הוא <code>Microsoft.Network/privateDnsZones/virtualNetworkLinks</code>.</p>`
  },
  task: {
    en: `<p>Finish <code>main.bicep</code>. The virtual network <code>vnet-shop</code>, with the subnet <code>snet-endpoints</code>, already exists in the resource group <code>rg-network</code>.</p><ul><li>the storage account <code>sa</code> refuses all public network traffic;</li><li>one private endpoint <code>pe-blob</code> in that subnet, for the <b>blob</b> service of <code>sa</code>;</li><li>the private DNS zone for blobs, in this resource group;</li><li>a link from the zone to <code>vnet-shop</code>, without automatic registration of VMs;</li><li>a zone group on the endpoint, so the A record is written and updated by Azure;</li><li>names inside the zone, the link and the group are up to you;</li><li>no warnings. This means no fixed cloud address such as <code>core.windows.net</code>.</li></ul>`,
    he: `<p>השלם את <code>main.bicep</code>. הרשת <code>vnet-shop</code>, עם ה-subnet <code>snet-endpoints</code>, כבר קיימת ב-resource group <code>rg-network</code>.</p><ul><li>ה-storage account <code>sa</code> דוחה כל תעבורה מהרשת הציבורית.</li><li>private endpoint אחד בשם <code>pe-blob</code> באותו subnet, עבור שירות ה-<b>blob</b> של <code>sa</code>.</li><li>ה-private DNS zone של blobs, ב-resource group הזה.</li><li>link מה-zone אל <code>vnet-shop</code>, בלי רישום אוטומטי של VM-ים.</li><li>zone group על ה-endpoint, כדי ש-Azure יכתוב ויעדכן את רשומת ה-A.</li><li>השמות של ה-link, של ה-group ושל מה שבתוכם הם לבחירתך.</li><li>אין אזהרות. כלומר, בלי כתובת ענן קבועה כמו <code>core.windows.net</code>.</li></ul>`
  },
  files: { "main.bicep": `param location string = resourceGroup().location

resource sa 'Microsoft.Storage/storageAccounts@2026-09-01' = {
  name: 'shop\${uniqueString(resourceGroup().id)}'
  location: location
  sku: { name: 'Standard_ZRS' }
  kind: 'StorageV2'
  properties: {
    allowSharedKeyAccess: false
    allowBlobPublicAccess: false
  }
}

resource zone 'Microsoft.Network/privateDnsZones@2024-06-01' = {
  name: 'blob.core.windows.net'
  location: location
}
` },
  preview: { cmd: "az deployment group what-if -f main.bicep", run: async (T) => show({}, { files: noEnv(T) })(T) },
  checks: [
    { t: { en: "It builds without errors or warnings", he: "עובר build בלי שגיאות ואזהרות" }, run: async (T) => { await clean(T); } },
    { t: { en: "The storage account has no public access", he: "ל-storage account אין גישה ציבורית" }, run: async (T) => { T.eq(only1(T, await cloud(T), "Microsoft.Storage/storageAccounts").properties.publicNetworkAccess, "Disabled", "publicNetworkAccess"); } },
    { t: { en: "The endpoint is in the existing subnet and leads to blob", he: "ה-endpoint נמצא ב-subnet הקיים ומוביל ל-blob" }, run: async (T) => { const r = await cloud(T), p = only1(T, r, "Microsoft.Network/privateEndpoints"), c = [...(p.properties.privateLinkServiceConnections || []), ...(p.properties.manualPrivateLinkServiceConnections || [])]; T.eq(p.name, "pe-blob", "name"); T.eq(low((p.properties.subnet || {}).id), low(VNET + "/subnets/snet-endpoints"), "subnet id"); T.eq(c.length, 1, "number of connections"); T.ok((p.properties.privateLinkServiceConnections || []).length, "the connection is in manualPrivateLinkServiceConnections, so it waits until somebody approves it"); T.eq([low(c[0].properties.privateLinkServiceId), c[0].properties.groupIds], [low(only1(T, r, "Microsoft.Storage/storageAccounts").id), ["blob"]], "privateLinkServiceId, groupIds"); T.eq(every(r, "Microsoft.Network/virtualNetworks").length, 0, "virtual networks that this file creates"); } },
    { t: { en: "The zone has the name that Azure looks for", he: "ל-zone יש את השם ש-Azure מחפש" }, run: async (T) => { const z = only1(T, await cloud(T), ZONE); T.eq([z.name, low(z.location)], ["privatelink.blob.core.windows.net", "global"], "zone name, location"); } },
    { t: { en: "The network asks this zone", he: "הרשת שואלת את ה-zone הזה" }, run: async (T) => { const l = only1(T, await cloud(T), ZONE + "/virtualNetworkLinks"); T.eq([low(l.properties.virtualNetwork.id), l.properties.registrationEnabled, l.name.split("/")[0], low(l.location)], [low(VNET), false, "privatelink.blob.core.windows.net", "global"], "virtualNetwork.id, registrationEnabled, zone, location"); } },
    { t: { en: "Azure writes the A record, through the zone group", he: "Azure כותב את רשומת ה-A, דרך ה-zone group" }, run: async (T) => { const r = await cloud(T), l = every(r, "Microsoft.Network/privateEndpoints/privateDnsZoneGroups"); T.ok(l.length === 1, `expected one privateDnsZoneGroups on the endpoint, found ${l.length}; without it the zone stays empty`); T.eq(l[0].name.split("/")[0], "pe-blob", "the endpoint of the zone group"); T.eq((l[0].properties.privateDnsZoneConfigs || []).map(c => low(c.properties.privateDnsZoneId)), [low(only1(T, r, ZONE).id)], "the zones of the group"); } }
  ],
  solution: { "main.bicep": `param location string = resourceGroup().location

resource vnet 'Microsoft.Network/virtualNetworks@2026-05-01' existing = {
  name: 'vnet-shop'
  scope: resourceGroup('rg-network')

  resource endpoints 'subnets' existing = {
    name: 'snet-endpoints'
  }
}

resource sa 'Microsoft.Storage/storageAccounts@2026-09-01' = {
  name: 'shop\${uniqueString(resourceGroup().id)}'
  location: location
  sku: { name: 'Standard_ZRS' }
  kind: 'StorageV2'
  properties: {
    allowSharedKeyAccess: false
    allowBlobPublicAccess: false
    publicNetworkAccess: 'Disabled'
  }
}

resource zone 'Microsoft.Network/privateDnsZones@2024-06-01' = {
  name: 'privatelink.blob.\${environment().suffixes.storage}'
  location: 'global'

  resource link 'virtualNetworkLinks' = {
    name: 'vnet-shop'
    location: 'global'
    properties: {
      registrationEnabled: false
      virtualNetwork: { id: vnet.id }
    }
  }
}

resource pe 'Microsoft.Network/privateEndpoints@2026-05-01' = {
  name: 'pe-blob'
  location: location
  properties: {
    subnet: { id: vnet::endpoints.id }
    privateLinkServiceConnections: [
      {
        name: 'blob'
        properties: {
          privateLinkServiceId: sa.id
          groupIds: ['blob']
        }
      }
    ]
  }

  resource dns 'privateDnsZoneGroups' = {
    name: 'default'
    properties: {
      privateDnsZoneConfigs: [
        {
          name: 'blob'
          properties: { privateDnsZoneId: zone.id }
        }
      ]
    }
  }
}
` },
  hints: [
    { en: `Read the network with <code>existing</code> and <code>scope: resourceGroup('rg-network')</code>. A nested <code>existing</code> subnet gives you <code>vnet::endpoints.id</code>.`, he: `קרא את הרשת עם <code>existing</code> ו-<code>scope: resourceGroup('rg-network')</code>. subnet מקונן עם <code>existing</code> נותן לך את <code>vnet::endpoints.id</code>.` },
    { en: `The zone is <code>'privatelink.blob.\${environment().suffixes.storage}'</code> in <code>global</code>. Then add its child <code>virtualNetworkLinks</code>, and on the endpoint the child <code>privateDnsZoneGroups</code>.`, he: `ה-zone הוא <code>'privatelink.blob.\${environment().suffixes.storage}'</code> ב-<code>global</code>. אחר כך הוסף לו את ה-child <code>virtualNetworkLinks</code>, ול-endpoint את ה-child <code>privateDnsZoneGroups</code>.` }
  ],
  after: {
    en: `<ul><li>Applications keep using <code>&lt;account&gt;.blob.core.windows.net</code>. Azure answers with a CNAME to the <code>privatelink</code> name, and only a linked zone turns it into the private address. Check with <code>nslookup</code> from inside the network.</li><li>Each storage service has its own endpoint and zone. The Data Lake API needs <code>dfs</code> as well as <code>blob</code>.</li><li>A network can be linked to only one zone of the same name. In a hub and spoke design the zones live once, in the hub subscription, and not next to every storage account.</li><li>On-premises DNS servers can't see private zones. They forward to an Azure DNS Private Resolver.</li></ul>`,
    he: `<ul><li>האפליקציות ממשיכות להשתמש ב-<code>&lt;account&gt;.blob.core.windows.net</code>. Azure עונה עם CNAME לשם שמתחיל ב-<code>privatelink</code>, ורק zone מקושר הופך אותו לכתובת הפרטית. בדוק עם <code>nslookup</code> מתוך הרשת.</li><li>לכל שירות של storage יש endpoint ו-zone משלו. ה-API של Data Lake צריך <code>dfs</code> וגם <code>blob</code>.</li><li>אפשר לקשר רשת רק ל-zone אחד מאותו שם. בארכיטקטורת hub and spoke ה-zones נמצאים פעם אחת, ב-subscription של ה-hub, ולא ליד כל storage account.</li><li>שרתי DNS שנמצאים on-premises לא רואים private zones. הם מעבירים את השאילתה אל Azure DNS Private Resolver.</li></ul>`
  },
  lessons: ["net-service-vs-private-endpoint", "azure-storage-account"]
},
{
  id: "bicep-subscription-landing", track: "bicep", level: 4, kind: "write", minutes: 40,
  title: { en: "One deployment for all environments, at subscription scope", he: "deployment אחד לכל הסביבות, ברמת ה-subscription" },
  why: { en: "Resource groups made by hand have no lock, no logs and no owner. A subscription deployment makes them all from one map, and a new environment is three lines.", he: "ל-resource groups שנוצרו ביד אין lock, אין לוגים ואין בעלים. deployment ברמת ה-subscription מקים את כולם מ-map אחד, וסביבה חדשה היא שלוש שורות." },
  learn: {
    en: `<p><code>targetScope = 'subscription'</code> lets a file create resource groups. Everything <b>inside</b> a resource group needs a module with a <code>scope</code>:</p>
<pre>targetScope = 'subscription'

resource rg 'Microsoft.Resources/resourceGroups@2025-04-01' = {
  name: 'rg-billing'
  location: 'westeurope'
}

module keys 'modules/keys.bicep' = {
  scope: rg                       // also waits for the group
  params: { location: rg.location }
}</pre>
<p>In a loop, the module uses the matching element, <code>scope: rg[i]</code>. An output can loop too: <code>[for (e, i) in items(x): { id: keys[i].outputs.id }]</code>.</p>
<p>A map with free keys and a fixed shape for the values has its own type:</p>
<pre>@sealed()                         // refuses unknown properties
type siteConfig = {
  @minValue(1)
  size: int
}
param sites { *: siteConfig }     // any key, but every value is a siteConfig</pre>
<p>In a module that runs in a resource group, a lock or a role assignment <b>without</b> a <code>scope</code> is on that whole group:</p>
<pre>resource lock 'Microsoft.Authorization/locks@2020-05-01' = {
  name: 'no-changes'
  properties: { level: 'ReadOnly' }        // or CanNotDelete
}</pre>
<p>In that module <code>resourceGroup().id</code> is the id of the group, which is a good first part for <code>guid()</code>.</p>`,
    he: `<p>ההגדרה <code>targetScope = 'subscription'</code> מאפשרת לקובץ ליצור resource groups. כל מה שנמצא <b>בתוך</b> resource group צריך module עם <code>scope</code>:</p>
<pre>targetScope = 'subscription'

resource rg 'Microsoft.Resources/resourceGroups@2025-04-01' = {
  name: 'rg-billing'
  location: 'westeurope'
}

module keys 'modules/keys.bicep' = {
  scope: rg                       // also waits for the group
  params: { location: rg.location }
}</pre>
<p>בלולאה, ה-module משתמש באיבר המתאים, <code>scope: rg[i]</code>. גם output יכול להיות לולאה: <code>[for (e, i) in items(x): { id: keys[i].outputs.id }]</code>.</p>
<p>ל-map עם מפתחות חופשיים וצורה קבועה לערכים יש טיפוס משלו:</p>
<pre>@sealed()                         // refuses unknown properties
type siteConfig = {
  @minValue(1)
  size: int
}
param sites { *: siteConfig }     // any key, but every value is a siteConfig</pre>
<p>ב-module שרץ בתוך resource group, lock או role assignment <b>בלי</b> <code>scope</code> חלים על כל ה-group:</p>
<pre>resource lock 'Microsoft.Authorization/locks@2020-05-01' = {
  name: 'no-changes'
  properties: { level: 'ReadOnly' }        // or CanNotDelete
}</pre>
<p>באותו module, הביטוי <code>resourceGroup().id</code> הוא ה-id של ה-group, וזה חלק ראשון טוב עבור <code>guid()</code>.</p>`
  },
  task: {
    en: `<p>Finish <code>main.bicep</code> (subscription scope) and <code>modules/baseline.bicep</code> (one resource group).</p><ul><li>parameter <code>environments</code>: a map from the environment name to <code>{ location: string, lock: bool, retentionDays: int }</code>. All three are required, <code>retentionDays</code> is 30 to 730, and an unknown property is rejected;</li><li>parameter <code>readersGroupId</code>: the object id of an Entra ID group;</li><li>every environment gets a resource group <code>rg-shop-&lt;name&gt;</code> in its location, with the tag <code>env: &lt;name&gt;</code>;</li><li>inside each group, through the module: a Log Analytics workspace <code>log-shop-&lt;name&gt;</code> with the retention of that environment. The module gets its location as a parameter;</li><li>on each group: the role <b>Reader</b> (<code>acdd72a7-3385-48ef-bd42-f606fba81ae7</code>) for the readers group, with <code>principalType: 'Group'</code>. The assignment names are stable, and different in every group;</li><li>on each group with <code>lock: true</code>, and only there: a <code>CanNotDelete</code> lock on the whole group;</li><li>output <code>workspaces</code>: an array of <code>{ env, id }</code>, in the order of <code>items(environments)</code>;</li><li>no warnings.</li></ul>`,
    he: `<p>השלם את <code>main.bicep</code> (ברמת ה-subscription) ואת <code>modules/baseline.bicep</code> (עבור resource group אחד).</p><ul><li>הפרמטר <code>environments</code>: map משם הסביבה אל <code>{ location: string, lock: bool, retentionDays: int }</code>. שלושתם חובה, הערך של <code>retentionDays</code> הוא בין 30 ל-730, ותכונה לא מוכרת נדחית.</li><li>הפרמטר <code>readersGroupId</code>: ה-object id של קבוצה ב-Entra ID.</li><li>כל סביבה מקבלת resource group בשם <code>rg-shop-&lt;name&gt;</code> ב-location שלה, עם ה-tag <code>env: &lt;name&gt;</code>.</li><li>בתוך כל group, דרך ה-module: Log Analytics workspace בשם <code>log-shop-&lt;name&gt;</code> עם ה-retention של אותה סביבה. ה-module מקבל את ה-location שלו כפרמטר.</li><li>על כל group: ה-role <b>Reader</b> (<code>acdd72a7-3385-48ef-bd42-f606fba81ae7</code>) עבור קבוצת הקוראים, עם <code>principalType: 'Group'</code>. השמות של ה-assignments יציבים, ושונים בכל group.</li><li>על כל group עם <code>lock: true</code>, ורק שם: lock מסוג <code>CanNotDelete</code> על כל ה-group.</li><li>ה-output בשם <code>workspaces</code>: מערך של <code>{ env, id }</code>, לפי הסדר של <code>items(environments)</code>.</li><li>אין אזהרות.</li></ul>`
  },
  open: "main.bicep",
  files: {
    "main.bicep": `targetScope = 'subscription'

param environments object
param readersGroupId string

resource rg 'Microsoft.Resources/resourceGroups@2025-04-01' = {
  name: 'rg-shop-dev'
  location: 'westeurope'
}

module baseline 'modules/baseline.bicep' = {
  scope: rg
  params: {
    env: 'dev'
  }
}
`,
    "modules/baseline.bicep": `param env string

resource workspace 'Microsoft.OperationalInsights/workspaces@2026-03-01' = {
  name: 'log-shop-\${env}'
  location: 'westeurope'
  properties: {
    sku: { name: 'PerGB2018' }
  }
}
`
  },
  preview: { cmd: "az deployment sub what-if -l westeurope -f main.bicep -p environments=@envs.json", run: async (T) => { const r = await land(T, ENVS); return [say(r), r.deployError || "", ...(r.resources || []).map(x => `+ ${x.id.replace("/subscriptions/00000000-0000-0000-0000-000000000002", "").replace("/providers/Microsoft.Authorization", " > Authorization")}${x.location ? "  [" + x.location + "]" : ""}`)].filter(Boolean).join("\n"); } },
  checks: [
    { t: { en: "It is a subscription deployment, without errors or warnings", he: "זה deployment ברמת ה-subscription, בלי שגיאות ואזהרות" }, run: async (T) => { const r = T.valid(await T.bicep("main.bicep", { snapshot: false })); T.ok(!(r.diags || []).length, say(r)); T.ok(/subscriptionDeploymentTemplate/.test(r.template.$schema), "main.bicep is not at subscription scope"); T.valid(await land(T, ENVS)); } },
    { t: { en: "One resource group for each environment, in the right place", he: "resource group אחד לכל סביבה, במקום הנכון" }, run: async (T) => { const g = (r) => every(r, "Microsoft.Resources/resourceGroups").map(x => [x.name, x.location, (x.tags || {}).env].join(" ")).sort(); T.eq(g(T.valid(await land(T, ENVS))), ["rg-shop-dev westeurope dev", "rg-shop-prod northeurope prod", "rg-shop-prod-us eastus2 prod-us"], "name, location, tag env"); T.eq(g(T.valid(await land(T, {}))), [], "resource groups for an empty map"); } },
    { t: { en: "Each group has its own workspace, next to it", he: "לכל group יש workspace משלו, באותו location" }, run: async (T) => { T.eq(every(T.valid(await land(T, ENVS)), "Microsoft.OperationalInsights/workspaces").map(x => [low(x.id.split("/")[4]), x.name, x.location, x.properties.retentionInDays].join(" ")).sort(), ["rg-shop-dev log-shop-dev westeurope 30", "rg-shop-prod log-shop-prod northeurope 90", "rg-shop-prod-us log-shop-prod-us eastus2 365"], "group, workspace, location, retentionInDays"); } },
    { t: { en: "The readers group is Reader on every resource group", he: "קבוצת הקוראים היא Reader על כל resource group" }, run: async (T) => { const f = async () => every(T.valid(await land(T, ENVS)), "Microsoft.Authorization/roleAssignments"), a = await f(); T.eq(a.map(scopeId).sort(), ["dev", "prod", "prod-us"].map(e => low(RGS) + "rg-shop-" + e), "the scopes of the role assignments"); for (const x of a) T.eq([roleId(x), x.properties.principalId, x.properties.principalType], ["acdd72a7-3385-48ef-bd42-f606fba81ae7", SUBGROUP, "Group"], "role, principalId, principalType"); T.eq(new Set(a.map(x => x.name)).size, 3, "different names for 3 groups"); T.eq((await f()).map(x => x.name).sort(), a.map(x => x.name).sort(), "names in the second deployment"); } },
    { t: { en: "Only environments with <code>lock: true</code> are locked, as a whole", he: "רק סביבות עם <code>lock: true</code> נעולות, וכל ה-group נעול" }, run: async (T) => { const l = every(T.valid(await land(T, ENVS)), "Microsoft.Authorization/locks"); T.eq(l.map(x => scopeId(x) + " " + x.properties.level).sort(), [low(RGS) + "rg-shop-prod CanNotDelete", low(RGS) + "rg-shop-prod-us CanNotDelete"], "the scopes and levels of the locks"); } },
    { t: { en: "A wrong map is rejected", he: "map שגוי נדחה" }, run: async (T) => { const ok = { location: "westeurope", lock: false, retentionDays: 30 }; T.valid(await land(T, { a: Object.assign({}, ok, { retentionDays: 730 }) })); for (const [w, x] of [["an environment without lock", { lock: undefined }], ["an environment without location", { location: undefined }], ["an environment without retentionDays", { retentionDays: undefined }], ["retentionDays=29", { retentionDays: 29 }], ["retentionDays=731", { retentionDays: 731 }], ["the unknown property retention", { retention: 90 }]]) T.invalid(await land(T, { dev: ok, bad: Object.assign({}, ok, x) }), null, w); } },
    { t: { en: "The output lists every workspace", he: "ה-output מונה את כל ה-workspaces" }, run: async (T) => { const r = T.valid(await land(T, ENVS, true)); T.eq((r.outputs || {}).workspaces.map(x => ({ env: x.env, id: low(x.id) })), ["dev", "prod", "prod-us"].map(e => ({ env: e, id: low(`${RGS}rg-shop-${e}/providers/Microsoft.OperationalInsights/workspaces/log-shop-${e}`) })), "workspaces"); } }
  ],
  solution: {
    "main.bicep": `targetScope = 'subscription'

@sealed()
type environment = {
  location: string
  lock: bool
  @minValue(30)
  @maxValue(730)
  retentionDays: int
}

param environments { *: environment }

@description('Object id of the Entra ID group that may read everything')
param readersGroupId string

resource rg 'Microsoft.Resources/resourceGroups@2025-04-01' = [
  for e in items(environments): {
    name: 'rg-shop-\${e.key}'
    location: e.value.location
    tags: { env: e.key }
  }
]

module baseline 'modules/baseline.bicep' = [
  for (e, i) in items(environments): {
    name: 'baseline-\${e.key}'
    scope: rg[i]
    params: {
      env: e.key
      location: e.value.location
      retentionDays: e.value.retentionDays
      lock: e.value.lock
      readersGroupId: readersGroupId
    }
  }
]

output workspaces array = [
  for (e, i) in items(environments): {
    env: e.key
    id: baseline[i].outputs.workspaceId
  }
]
`,
    "modules/baseline.bicep": `param env string
param location string
param retentionDays int
param lock bool
param readersGroupId string

var reader = subscriptionResourceId(
  'Microsoft.Authorization/roleDefinitions',
  'acdd72a7-3385-48ef-bd42-f606fba81ae7'
)

resource workspace 'Microsoft.OperationalInsights/workspaces@2026-03-01' = {
  name: 'log-shop-\${env}'
  location: location
  properties: {
    sku: { name: 'PerGB2018' }
    retentionInDays: retentionDays
  }
}

resource readers 'Microsoft.Authorization/roleAssignments@2022-04-01' = {
  name: guid(resourceGroup().id, readersGroupId, reader)
  properties: {
    principalId: readersGroupId
    principalType: 'Group'
    roleDefinitionId: reader
  }
}

resource keep 'Microsoft.Authorization/locks@2020-05-01' = if (lock) {
  name: 'keep'
  properties: {
    level: 'CanNotDelete'
    notes: 'Remove this lock in a pull request, not in the portal'
  }
}

output workspaceId string = workspace.id
`
  },
  hints: [
    { en: `Do one environment first, in the module: workspace, role assignment, lock with <code>if (lock)</code>, output. Then loop in <code>main.bicep</code>.`, he: `התחל מסביבה אחת, בתוך ה-module: workspace, role assignment, lock עם <code>if (lock)</code> ו-output. אחר כך כתוב את הלולאה ב-<code>main.bicep</code>.` },
    { en: `Use the same expression in all the loops: <code>for (e, i) in items(environments)</code>. Then <code>rg[i]</code> and <code>baseline[i]</code> always belong to <code>e</code>.`, he: `השתמש באותו ביטוי בכל הלולאות: <code>for (e, i) in items(environments)</code>. כך <code>rg[i]</code> ו-<code>baseline[i]</code> תמיד שייכים ל-<code>e</code>.` },
    { en: `The parameter is <code>param environments { *: environment }</code> with a <code>@sealed()</code> type, and the role name is <code>guid(resourceGroup().id, readersGroupId, reader)</code> inside the module.`, he: `הפרמטר הוא <code>param environments { *: environment }</code> עם type שיש עליו <code>@sealed()</code>, ושם ה-role assignment הוא <code>guid(resourceGroup().id, readersGroupId, reader)</code> בתוך ה-module.` }
  ],
  after: {
    en: `<ul><li>A subscription deployment has a location of its own (<code>-l</code>). It is only where the deployment record is kept, and the same deployment name can't be used again from another location.</li><li>A <code>CanNotDelete</code> lock also stops pipelines that replace resources, and it blocks deleting old role assignments. Teach the pipeline to handle it before you lock everything.</li><li>Removing an environment from the map deletes nothing. A <b>deployment stack</b> at subscription scope can: it tracks what it made, with <code>--action-on-unmanage</code> and deny settings.</li><li>A subscription holds up to 980 resource groups, and up to 800 deployments are kept in the history of each scope.</li></ul>`,
    he: `<ul><li>ל-deployment ברמת ה-subscription יש location משלו (<code>-l</code>). שם נשמרת רק הרשומה של ה-deployment, ואי אפשר להשתמש שוב באותו שם מ-location אחר.</li><li>lock מסוג <code>CanNotDelete</code> עוצר גם pipelines שמחליפים resources, וחוסם מחיקה של role assignments ישנים. למד את ה-pipeline להתמודד עם זה לפני שאתה נועל הכול.</li><li>הסרה של סביבה מה-map לא מוחקת כלום. <b>deployment stack</b> ברמת ה-subscription כן יכול: הוא עוקב אחרי מה שיצר, עם <code>--action-on-unmanage</code> ועם deny settings.</li><li>ב-subscription אחד אפשר להחזיק עד 980 resource groups, ובהיסטוריה של כל scope נשמרים עד 800 deployments.</li></ul>`
  },
  lessons: ["bicep-deep"]
},
{
  id: "bicep-aks-no-secrets", track: "bicep", level: 4, kind: "fix", minutes: 40,
  title: { en: "AKS without a single secret: workload identity from end to end", he: "AKS בלי אף סוד: workload identity מקצה לקצה" },
  why: { en: "This cluster runs with a client secret that expires in one year. On that day new nodes can't start and pods can't pull images, and nobody remembers where the secret came from.", he: "ה-cluster הזה רץ עם client secret שפג אחרי שנה. באותו יום nodes חדשים לא עולים ו-Pod-ים לא מושכים images, ואף אחד לא זוכר מאיפה הגיע הסוד." },
  learn: {
    en: `<p>There are <b>three identities</b> around an AKS cluster, and people mix them up:</p>
<ul><li>the <b>cluster identity</b> (<code>identity: { type: 'SystemAssigned' }</code>) manages load balancers, disks and networks;</li><li>the <b>kubelet identity</b> pulls images on the nodes. AKS creates it, and you read it from <code>properties.identityProfile.kubeletidentity.objectId</code>;</li><li>the <b>workload identity</b> of each app is a user-assigned identity of yours. The pod exchanges its ServiceAccount token for an Entra ID token.</li></ul>
<p>For that exchange, the cluster needs <code>oidcIssuerProfile</code> and <code>securityProfile.workloadIdentity</code> enabled, and the identity needs a <b>federated credential</b> that trusts exactly one ServiceAccount:</p>
<pre>resource trust 'Microsoft.ManagedIdentity/userAssignedIdentities/federatedIdentityCredentials@2024-11-30' = {
  parent: billingId
  name: 'aks'
  properties: {
    issuer: aks.properties.oidcIssuerProfile.issuerURL
    subject: 'system:serviceaccount:finance:billing'     // namespace : ServiceAccount
    audiences: ['api://AzureADTokenExchange']
  }
}</pre>
<p>A role assignment can only be made in the scope that the file is deployed to. For a resource in <b>another resource group</b>, put it in a module and give the module <code>scope: resourceGroup('rg-other')</code>. One more advantage: inside the module, a principal id is an ordinary parameter, so it may be part of <code>guid()</code>.</p>
<p><code>disableLocalAccounts: true</code> turns off the static admin certificate. It needs Entra ID login: <code>aadProfile: { managed: true, enableAzureRBAC: true }</code>.</p>`,
    he: `<p>סביב AKS cluster יש <b>שלוש זהויות</b>, ואנשים מתבלבלים ביניהן:</p>
<ul><li>ה-<b>cluster identity</b> (<code>identity: { type: 'SystemAssigned' }</code>) מנהל load balancers, דיסקים ורשתות.</li><li>ה-<b>kubelet identity</b> מושך images על ה-nodes. AKS יוצר אותו, וקוראים אותו מ-<code>properties.identityProfile.kubeletidentity.objectId</code>.</li><li>ה-<b>workload identity</b> של כל אפליקציה הוא user-assigned identity שלך. ה-Pod מחליף את ה-token של ה-ServiceAccount שלו ב-token של Entra ID.</li></ul>
<p>בשביל ההחלפה הזאת צריך להפעיל ב-cluster את <code>oidcIssuerProfile</code> ואת <code>securityProfile.workloadIdentity</code>, ול-identity צריך להוסיף <b>federated credential</b> שסומך על ServiceAccount אחד בדיוק:</p>
<pre>resource trust 'Microsoft.ManagedIdentity/userAssignedIdentities/federatedIdentityCredentials@2024-11-30' = {
  parent: billingId
  name: 'aks'
  properties: {
    issuer: aks.properties.oidcIssuerProfile.issuerURL
    subject: 'system:serviceaccount:finance:billing'     // namespace : ServiceAccount
    audiences: ['api://AzureADTokenExchange']
  }
}</pre>
<p>אפשר ליצור role assignment רק ב-scope שהקובץ נפרס אליו. עבור resource שנמצא ב-<b>resource group אחר</b>, שים אותו ב-module ותן ל-module <code>scope: resourceGroup('rg-other')</code>. יש לזה עוד יתרון: בתוך ה-module, ה-principal id הוא פרמטר רגיל, ולכן מותר לו להיות חלק מ-<code>guid()</code>.</p>
<p>ההגדרה <code>disableLocalAccounts: true</code> מכבה את תעודת ה-admin הקבועה. היא דורשת התחברות עם Entra ID: <code>aadProfile: { managed: true, enableAzureRBAC: true }</code>.</p>`
  },
  task: {
    en: `<p>Fix <code>main.bicep</code> and write <code>modules/acr-pull.bicep</code>. The vault <code>kv-shop</code> exists in this resource group, and the registry <code>acmeshop</code> exists in <code>rg-shared</code>.</p><ul><li>the cluster <code>aks-shop</code> uses a system-assigned identity, with no service principal, no secret and no secure parameter;</li><li>OIDC issuer and workload identity are enabled. Local accounts are disabled, with managed Entra ID and Azure RBAC;</li><li>the user-assigned identity <code>id-api</code> trusts the ServiceAccount <code>api</code> in the namespace <code>shop</code> of this cluster, and nothing else. The issuer is read from the cluster;</li><li><code>id-api</code> has the role <b>Key Vault Secrets User</b> (<code>4633458b-17de-408a-b874-0445c86b69e6</code>) on the vault <code>kv-shop</code>;</li><li>the <b>kubelet identity</b> has the role <b>AcrPull</b> (<code>7f951dda-4ed3-4680-a7ca-43fe172d538d</code>) on the registry <code>acmeshop</code>, through the module;</li><li>these are the only two role assignments, both with <code>principalType: 'ServicePrincipal'</code>;</li><li>output <code>apiClientId</code>: the client id of <code>id-api</code>, for the ServiceAccount annotation;</li><li>no warnings.</li></ul>`,
    he: `<p>תקן את <code>main.bicep</code> וכתוב את <code>modules/acr-pull.bicep</code>. ה-vault <code>kv-shop</code> קיים ב-resource group הזה, וה-registry <code>acmeshop</code> קיים ב-<code>rg-shared</code>.</p><ul><li>ה-cluster <code>aks-shop</code> משתמש ב-system-assigned identity, בלי service principal, בלי סוד ובלי פרמטר secure.</li><li>ה-OIDC issuer וה-workload identity מופעלים. ה-local accounts כבויים, עם Entra ID מסוג managed ועם Azure RBAC.</li><li>ה-user-assigned identity בשם <code>id-api</code> סומך על ה-ServiceAccount <code>api</code> ב-namespace <code>shop</code> של ה-cluster הזה, ועל שום דבר אחר. ה-issuer נקרא מה-cluster.</li><li>ל-<code>id-api</code> יש את ה-role <b>Key Vault Secrets User</b> (<code>4633458b-17de-408a-b874-0445c86b69e6</code>) על ה-vault <code>kv-shop</code>.</li><li>ל-<b>kubelet identity</b> יש את ה-role <b>AcrPull</b> (<code>7f951dda-4ed3-4680-a7ca-43fe172d538d</code>) על ה-registry <code>acmeshop</code>, דרך ה-module.</li><li>אלה שני ה-role assignments היחידים, ובשניהם <code>principalType: 'ServicePrincipal'</code>.</li><li>ה-output בשם <code>apiClientId</code>: ה-client id של <code>id-api</code>, עבור ה-annotation של ה-ServiceAccount.</li><li>אין אזהרות.</li></ul>`
  },
  open: "main.bicep",
  files: {
    "main.bicep": `param location string = resourceGroup().location
param clientId string = '00000000-0000-0000-0000-0000000000aa'
@secure()
param clientSecret string = ''

resource aks 'Microsoft.ContainerService/managedClusters@2026-09-01' = {
  name: 'aks-shop'
  location: location
  sku: { name: 'Base', tier: 'Standard' }
  properties: {
    dnsPrefix: 'aks-shop'
    servicePrincipalProfile: {
      clientId: clientId
      secret: clientSecret
    }
    agentPoolProfiles: [
      {
        name: 'system'
        mode: 'System'
        count: 3
        vmSize: 'Standard_D4s_v5'
        osSKU: 'AzureLinux'
        availabilityZones: ['1', '2', '3']
      }
    ]
    networkProfile: {
      networkPlugin: 'azure'
      networkPluginMode: 'overlay'
      networkDataplane: 'cilium'
    }
  }
}

resource apiId 'Microsoft.ManagedIdentity/userAssignedIdentities@2024-11-30' = {
  name: 'id-api'
  location: location
}
`,
    "modules/acr-pull.bicep": `// gives one principal the role AcrPull on a registry in the resource group of the module
`
  },
  preview: { cmd: "az deployment group what-if -f main.bicep", run: show({}) },
  checks: [
    { t: { en: "It builds without errors or warnings", he: "עובר build בלי שגיאות ואזהרות" }, run: async (T) => { await clean(T); } },
    { t: { en: "The cluster has an identity instead of a secret", he: "ל-cluster יש identity במקום סוד" }, run: async (T) => { const r = await build(T), a = only1(T, r, AKS), p = a.properties; T.ok(!p.servicePrincipalProfile || p.servicePrincipalProfile.clientId === "msi", "the cluster still uses a service principal"); T.eq((a.identity || {}).type, "SystemAssigned", "identity.type"); const s = Object.entries(r.template.parameters || {}).filter(([, x]) => /^secure/i.test(x.type)).map(([k]) => k); T.ok(!s.length, `there is still a secure parameter: ${s.join(", ")}`); T.eq([a.name, p.agentPoolProfiles.length, p.agentPoolProfiles[0].count, p.networkProfile.networkDataplane], ["aks-shop", 1, 3, "cilium"], "name, node pools, nodes, dataplane (they must not change)"); } },
    { t: { en: "Workload identity is on, and local accounts are off", he: "ה-workload identity פעיל, וה-local accounts כבויים" }, run: async (T) => { const p = only1(T, await build(T), AKS).properties; T.eq([(p.oidcIssuerProfile || {}).enabled, ((p.securityProfile || {}).workloadIdentity || {}).enabled], [true, true], "oidcIssuerProfile.enabled, securityProfile.workloadIdentity.enabled"); T.eq([p.disableLocalAccounts, (p.aadProfile || {}).managed, (p.aadProfile || {}).enableAzureRBAC], [true, true, true], "disableLocalAccounts, aadProfile.managed, aadProfile.enableAzureRBAC"); } },
    { t: { en: "<code>id-api</code> trusts exactly one ServiceAccount of this cluster", he: "ה-identity בשם <code>id-api</code> סומך בדיוק על ServiceAccount אחד ב-cluster הזה" }, run: async (T) => { const r = await build(T), f = only1(T, r, UAI + "/federatedIdentityCredentials"); T.eq([f.name.split("/")[0], f.properties.subject, f.properties.audiences], ["id-api", "system:serviceaccount:shop:api", ["api://AzureADTokenExchange"]], "identity, subject, audiences"); isRef(T, f.properties.issuer, HOME + AKS + "/aks-shop", "oidcIssuerProfile.issuerURL", "issuer"); } },
    { t: { en: "<code>id-api</code> may read the secrets of <code>kv-shop</code>", he: "ל-<code>id-api</code> מותר לקרוא את הסודות של <code>kv-shop</code>" }, run: async (T) => { const r = await build(T), x = assignment(T, r, "4633458b-17de-408a-b874-0445c86b69e6", "Key Vault Secrets User"); T.eq(scopeId(x), low(HOME + "Microsoft.KeyVault/vaults/kv-shop"), "scope"); isRef(T, x.properties.principalId, HOME + UAI + "/id-api", "principalId", "principalId"); T.eq(x.properties.principalType, "ServicePrincipal", "principalType"); T.eq(every(r, "Microsoft.KeyVault/vaults").length, 0, "vaults that this file creates"); } },
    { t: { en: "The nodes may pull from <code>acmeshop</code>, in the other resource group", he: "ל-nodes מותר למשוך מ-<code>acmeshop</code>, ב-resource group האחר" }, run: async (T) => { const r = await build(T), x = assignment(T, r, "7f951dda-4ed3-4680-a7ca-43fe172d538d", "AcrPull"); T.eq(scopeId(x), low(RGS + "rg-shared/providers/Microsoft.ContainerRegistry/registries/acmeshop"), "scope"); T.ok(!/id-api/.test(x.properties.principalId), "AcrPull is on id-api, but the image is pulled by the kubelet identity, before the pod exists"); isRef(T, x.properties.principalId, HOME + AKS + "/aks-shop", "identityProfile.kubeletidentity.objectId", "principalId"); T.eq(x.properties.principalType, "ServicePrincipal", "principalType"); T.eq(every(r, RA).length, 2, "number of role assignments"); } },
    { t: { en: "The output is the client id for the ServiceAccount", he: "ה-output הוא ה-client id עבור ה-ServiceAccount" }, run: async (T) => { const r = await build(T); isRef(T, (r.outputs || {}).apiClientId, HOME + UAI + "/id-api", "clientId", "apiClientId"); } }
  ],
  solution: {
    "main.bicep": `param location string = resourceGroup().location

// Key Vault Secrets User
var secretsUser = subscriptionResourceId(
  'Microsoft.Authorization/roleDefinitions',
  '4633458b-17de-408a-b874-0445c86b69e6'
)

resource aks 'Microsoft.ContainerService/managedClusters@2026-09-01' = {
  name: 'aks-shop'
  location: location
  sku: { name: 'Base', tier: 'Standard' }
  identity: { type: 'SystemAssigned' }
  properties: {
    dnsPrefix: 'aks-shop'
    disableLocalAccounts: true
    aadProfile: {
      managed: true
      enableAzureRBAC: true
    }
    oidcIssuerProfile: { enabled: true }
    securityProfile: {
      workloadIdentity: { enabled: true }
    }
    agentPoolProfiles: [
      {
        name: 'system'
        mode: 'System'
        count: 3
        vmSize: 'Standard_D4s_v5'
        osSKU: 'AzureLinux'
        availabilityZones: ['1', '2', '3']
      }
    ]
    networkProfile: {
      networkPlugin: 'azure'
      networkPluginMode: 'overlay'
      networkDataplane: 'cilium'
    }
  }
}

resource apiId 'Microsoft.ManagedIdentity/userAssignedIdentities@2024-11-30' = {
  name: 'id-api'
  location: location

  resource trust 'federatedIdentityCredentials' = {
    name: 'aks-shop'
    properties: {
      issuer: aks.properties.oidcIssuerProfile.issuerURL
      subject: 'system:serviceaccount:shop:api'
      audiences: ['api://AzureADTokenExchange']
    }
  }
}

resource vault 'Microsoft.KeyVault/vaults@2026-05-15' existing = {
  name: 'kv-shop'
}

resource readSecrets 'Microsoft.Authorization/roleAssignments@2022-04-01' = {
  name: guid(vault.id, apiId.id, secretsUser)
  scope: vault
  properties: {
    principalId: apiId.properties.principalId
    principalType: 'ServicePrincipal'
    roleDefinitionId: secretsUser
  }
}

module pull 'modules/acr-pull.bicep' = {
  scope: resourceGroup('rg-shared')
  params: {
    registryName: 'acmeshop'
    principalId: aks.properties.identityProfile.kubeletidentity.objectId
  }
}

output apiClientId string = apiId.properties.clientId
`,
    "modules/acr-pull.bicep": `// gives one principal the role AcrPull on a registry in the resource group of the module
param registryName string
param principalId string

var acrPull = subscriptionResourceId(
  'Microsoft.Authorization/roleDefinitions',
  '7f951dda-4ed3-4680-a7ca-43fe172d538d'
)

resource registry 'Microsoft.ContainerRegistry/registries@2026-11-01' existing = {
  name: registryName
}

resource pull 'Microsoft.Authorization/roleAssignments@2022-04-01' = {
  name: guid(registry.id, principalId, acrPull)
  scope: registry
  properties: {
    principalId: principalId
    principalType: 'ServicePrincipal'
    roleDefinitionId: acrPull
  }
}
`
  },
  hints: [
    { en: `Ask of every role: who calls Azure here? The node pulls the image, so it is the kubelet identity. The pod reads the secret, so it is <code>id-api</code>.`, he: `שאל על כל role: מי פונה כאן ל-Azure? ה-node מושך את ה-image, ולכן זה ה-kubelet identity. ה-Pod קורא את הסוד, ולכן זה <code>id-api</code>.` },
    { en: `In the module, declare the registry as <code>existing</code> with no scope, and call the module with <code>scope: resourceGroup('rg-shared')</code>.`, he: `בתוך ה-module, הצהר על ה-registry עם <code>existing</code> ובלי scope, וקרא ל-module עם <code>scope: resourceGroup('rg-shared')</code>.` },
    { en: `The principal is <code>aks.properties.identityProfile.kubeletidentity.objectId</code>, and the subject is <code>system:serviceaccount:shop:api</code>.`, he: `ה-principal הוא <code>aks.properties.identityProfile.kubeletidentity.objectId</code>, וה-subject הוא <code>system:serviceaccount:shop:api</code>.` }
  ],
  after: {
    en: `<ul><li>On the Kubernetes side two things are still needed: the annotation <code>azure.workload.identity/client-id</code> on the ServiceAccount, and the <b>label</b> <code>azure.workload.identity/use: "true"</code> on the pod.</li><li>The issuer URL belongs to one cluster. In blue-green cluster upgrades, add a second federated credential for the new cluster first. One identity can hold up to 20 of them.</li><li>The subject must match exactly, with the right case. A wrong namespace gives an error such as <code>AADSTS700213</code>, and its text shows the subject that the token really had.</li><li>With <code>disableLocalAccounts</code>, <code>az aks get-credentials --admin</code> no longer works. Prepare an Entra ID group for emergencies before you turn it on.</li></ul>`,
    he: `<ul><li>בצד של Kubernetes עדיין חסרים שני דברים: ה-annotation <code>azure.workload.identity/client-id</code> על ה-ServiceAccount, וה-<b>label</b> <code>azure.workload.identity/use: "true"</code> על ה-Pod.</li><li>ה-issuer URL שייך ל-cluster אחד. בשדרוג blue-green של cluster-ים, הוסף קודם federated credential שני עבור ה-cluster החדש. identity אחד יכול להחזיק עד 20 כאלה.</li><li>ה-subject חייב להתאים בדיוק, כולל אותיות גדולות וקטנות. namespace שגוי נותן שגיאה כמו <code>AADSTS700213</code>, וההודעה מראה איזה subject באמת היה ב-token.</li><li>עם <code>disableLocalAccounts</code>, הפקודה <code>az aks get-credentials --admin</code> כבר לא עובדת. הכן מראש קבוצת חירום ב-Entra ID, לפני שאתה מפעיל את זה.</li></ul>`
  },
  lessons: ["aks-pod-identity-to-workload-id", "bicep-deep"]
},
{
  id: "bicep-secrets-guardrails", track: "bicep", level: 4, kind: "fix", minutes: 45,
  title: { en: "Find every place where the password leaks, then add the guardrails", he: "מצא כל מקום שהסיסמה דולפת ממנו, והוסף הגנות" },
  why: { en: "Anyone with read access to the resource group can open the deployment history. Here it shows the database password in three places, and nothing stops a person from deleting the vault.", he: "כל מי שיש לו הרשאת קריאה על ה-resource group יכול לפתוח את היסטוריית ה-deployments. כאן היא מציגה את הסיסמה של ה-database בשלושה מקומות, ושום דבר לא מונע ממישהו למחוק את ה-vault." },
  learn: {
    en: `<p>ARM saves the parameters and outputs of every deployment, also of every <b>module</b>, as plain text. <code>@secure()</code> on a parameter hides its value, but only in that one file:</p>
<ul><li>a <b>default</b> for a secure parameter is a secret in git;</li><li>a module parameter that receives the secret needs its own <code>@secure()</code>. Better: don't pass it at all;</li><li>an <b>output</b> with a secret in it is visible, even when the parameter was secure;</li><li>an app setting is visible to everybody who may read the app's configuration. App Service can read it from Key Vault instead, with its own identity:</li></ul>
<pre>{ name: 'API_KEY', value: '@Microsoft.KeyVault(VaultName=\${vaultName};SecretName=api-key)' }</pre>
<p>Locks and diagnostic settings are <b>extension resources</b>: they attach to another resource with <code>scope</code>:</p>
<pre>resource keep 'Microsoft.Authorization/locks@2020-05-01' = {
  name: 'keep'
  scope: registry
  properties: { level: 'CanNotDelete' }
}

#disable-next-line BCP081    // this version works, but Bicep has no types for it
resource logs 'Microsoft.Insights/diagnosticSettings@2021-05-01-preview' = {
  name: 'to-workspace'
  scope: registry
  properties: {
    workspaceId: workspace.id
    logs: [{ categoryGroup: 'allLogs', enabled: true }]
  }
}</pre>
<p>A nested resource is a scope too: <code>scope: server::db</code>.</p>`,
    he: `<p>ARM שומר את הפרמטרים ואת ה-outputs של כל deployment, וגם של כל <b>module</b>, כטקסט גלוי. ה-decorator בשם <code>@secure()</code> על פרמטר מסתיר את הערך שלו, אבל רק באותו קובץ:</p>
<ul><li><b>ברירת מחדל</b> לפרמטר secure היא סוד שנמצא ב-git.</li><li>פרמטר של module שמקבל את הסוד צריך <code>@secure()</code> משלו. עדיף: לא להעביר אותו בכלל.</li><li><b>output</b> שיש בו סוד גלוי לעין, גם אם הפרמטר היה secure.</li><li>app setting גלוי לכל מי שרשאי לקרוא את הקונפיגורציה של האפליקציה. במקום זה, App Service יכול לקרוא אותו מ-Key Vault, עם ה-identity שלו:</li></ul>
<pre>{ name: 'API_KEY', value: '@Microsoft.KeyVault(VaultName=\${vaultName};SecretName=api-key)' }</pre>
<p>locks ו-diagnostic settings הם <b>extension resources</b>: הם נצמדים ל-resource אחר בעזרת <code>scope</code>:</p>
<pre>resource keep 'Microsoft.Authorization/locks@2020-05-01' = {
  name: 'keep'
  scope: registry
  properties: { level: 'CanNotDelete' }
}

#disable-next-line BCP081    // this version works, but Bicep has no types for it
resource logs 'Microsoft.Insights/diagnosticSettings@2021-05-01-preview' = {
  name: 'to-workspace'
  scope: registry
  properties: {
    workspaceId: workspace.id
    logs: [{ categoryGroup: 'allLogs', enabled: true }]
  }
}</pre>
<p>גם resource מקונן יכול להיות scope: <code>scope: server::db</code>.</p>`
  },
  task: {
    en: `<p>Fix <code>main.bicep</code> and <code>modules/web.bicep</code>. The names of the resources stay the same.</p><ul><li><code>sqlPassword</code> is a secure parameter of at least 16 characters, with no default;</li><li>its value ends up in two places only: the admin password of the SQL server, and a new secret <code>sql-password</code> in the vault. It never goes through a plain module parameter;</li><li>the app setting <code>SQL_PASSWORD</code> of <code>app-shop</code> is a Key Vault reference to the newest version of that secret. The web app has a system-assigned identity with the role <b>Key Vault Secrets User</b> (<code>4633458b-17de-408a-b874-0445c86b69e6</code>) on the vault;</li><li>the output <code>connectionString</code> is removed. New outputs: <code>sqlHost</code> (the full domain name of the server) and <code>webHost</code> (the default host name of the web app);</li><li>a <code>CanNotDelete</code> lock on the vault, and one on the SQL server;</li><li>the vault, the database and the web app send <code>allLogs</code> to the workspace <code>log-shared</code>, which exists in <code>rg-shared</code>;</li><li>no warnings.</li></ul>`,
    he: `<p>תקן את <code>main.bicep</code> ואת <code>modules/web.bicep</code>. השמות של ה-resources לא משתנים.</p><ul><li>הפרמטר <code>sqlPassword</code> הוא secure, באורך 16 תווים לפחות, ובלי ברירת מחדל.</li><li>הערך שלו מגיע לשני מקומות בלבד: סיסמת ה-admin של ה-SQL server, וסוד חדש בשם <code>sql-password</code> ב-vault. הוא אף פעם לא עובר דרך פרמטר רגיל של module.</li><li>ה-app setting בשם <code>SQL_PASSWORD</code> של <code>app-shop</code> הוא Key Vault reference לגרסה החדשה ביותר של הסוד הזה. ל-web app יש system-assigned identity עם ה-role <b>Key Vault Secrets User</b> (<code>4633458b-17de-408a-b874-0445c86b69e6</code>) על ה-vault.</li><li>ה-output בשם <code>connectionString</code> מוסר. ה-outputs החדשים הם <code>sqlHost</code> (שם הדומיין המלא של ה-server) ו-<code>webHost</code> (ה-host name של ה-web app כברירת מחדל).</li><li>lock מסוג <code>CanNotDelete</code> על ה-vault, ואחד על ה-SQL server.</li><li>ה-vault, ה-database וה-web app שולחים <code>allLogs</code> אל ה-workspace <code>log-shared</code>, שקיים ב-<code>rg-shared</code>.</li><li>אין אזהרות.</li></ul>`
  },
  open: "main.bicep",
  files: {
    "main.bicep": `param location string = resourceGroup().location
param sqlPassword string = 'ChangeMe-Please-2026'

var suffix = uniqueString(resourceGroup().id)

resource vault 'Microsoft.KeyVault/vaults@2026-05-15' = {
  name: 'kv-\${suffix}'
  location: location
  properties: {
    tenantId: subscription().tenantId
    sku: { family: 'A', name: 'standard' }
    enableRbacAuthorization: true
    enablePurgeProtection: true
  }
}

resource sql 'Microsoft.Sql/servers@2025-01-01' = {
  name: 'sql-\${suffix}'
  location: location
  properties: {
    administratorLogin: 'shopadmin'
    administratorLoginPassword: sqlPassword
    minimalTlsVersion: '1.2'
  }

  resource db 'databases' = {
    name: 'shop'
    location: location
    sku: { name: 'S0', tier: 'Standard' }
  }
}

module web 'modules/web.bicep' = {
  params: {
    location: location
    sqlHost: sql.properties.fullyQualifiedDomainName
    sqlPassword: sqlPassword
  }
}

output connectionString string = 'Server=\${sql.properties.fullyQualifiedDomainName};Database=shop;User Id=shopadmin;Password=\${sqlPassword}'
`,
    "modules/web.bicep": `param location string
param sqlHost string
param sqlPassword string

resource plan 'Microsoft.Web/serverfarms@2025-03-01' = {
  name: 'plan-shop'
  location: location
  sku: { name: 'P0v3' }
  kind: 'linux'
  properties: { reserved: true }
}

resource web 'Microsoft.Web/sites@2025-03-01' = {
  name: 'app-shop'
  location: location
  properties: {
    serverFarmId: plan.id
    httpsOnly: true
    siteConfig: {
      appSettings: [
        { name: 'SQL_HOST', value: sqlHost }
        { name: 'SQL_PASSWORD', value: sqlPassword }
      ]
    }
  }
}
`
  },
  preview: { cmd: "# where does the password end up?", run: async (T) => { const r = await T.bicep("main.bicep", { params: { sqlPassword: PW } }), e = T.errors(r); if (e.length) return e.join("\n"); const l = leaks(await open(T, PW)), p = plain(r.template, ["sqlPassword"]); return [say(r), "the value appears in:", ...l.map(x => "  " + x), ...p.map(x => `  module parameter ${x} (plain text in the deployment history)`), "", "locks and diagnostics:", ...[...every(r, "Microsoft.Authorization/locks"), ...every(r, "Microsoft.Insights/diagnosticSettings")].map(x => `  ${x.type.split("/")[1]} on ${scopeId(x).split("/providers/")[1]}`)].filter((x, i) => x || i).join("\n"); } },
  checks: [
    { t: { en: "It builds without errors or warnings", he: "עובר build בלי שגיאות ואזהרות" }, run: async (T) => { await clean(T, { sqlPassword: PW }); } },
    { t: { en: "The password is a secure parameter, long enough and without a default", he: "הסיסמה היא פרמטר secure, ארוכה מספיק ובלי ברירת מחדל" }, run: async (T) => { const p = ((await build(T, { sqlPassword: PW })).template.parameters || {}).sqlPassword; T.ok(p, "there is no parameter sqlPassword"); T.eq(low(p.type), "securestring", "the type of sqlPassword in the template"); T.ok(!("defaultValue" in p), "sqlPassword has a default value, and it is in git"); T.valid(await open(T, "Aa1-".repeat(4))); T.invalid(await open(T, "Aa1-Aa1-Aa1-Aa1"), /sqlPassword/, "a password of 15 characters"); } },
    { t: { en: "The value is only in the SQL server and in the vault", he: "הערך נמצא רק ב-SQL server וב-vault" }, run: async (T) => { const r = T.valid(await open(T, PW)), s = only1(T, r, "Microsoft.Sql/servers"), l = leaks(r); T.eq(s.properties.administratorLoginPassword, PW, "administratorLoginPassword"); T.eq(l.sort(), [`Microsoft.KeyVault/vaults/secrets ${VAULT}/sql-password`, `Microsoft.Sql/servers ${s.name}`], "places with the password"); const sec = only1(T, r, "Microsoft.KeyVault/vaults/secrets"); T.eq(sec.properties, { value: PW }, "properties of the secret"); const p = plain((await build(T, { sqlPassword: PW })).template, ["sqlPassword"]); T.ok(!p.length, `the module parameter ${p.join(", ")} receives the password as plain text`); } },
    { t: { en: "The web app reads the secret from the vault, with its own identity", he: "ה-web app קורא את הסוד מה-vault, עם ה-identity שלו" }, run: async (T) => { const r = await build(T, { sqlPassword: PW }), w = only1(T, r, "Microsoft.Web/sites"), v = (w.properties.siteConfig.appSettings.find(x => x.name === "SQL_PASSWORD") || {}).value, vid = low(HOME + "Microsoft.KeyVault/vaults/" + VAULT); T.ok(/@Microsoft\.KeyVault\(/i.test(v || ""), `SQL_PASSWORD is ${JSON.stringify(v)}; expected a Key Vault reference`); T.ok(/sql-password/i.test(v) && low(v).includes(VAULT), `SQL_PASSWORD does not point to the secret sql-password in ${VAULT}: ${v}`); T.ok(/SecretUri=|VaultName=[^;]+;SecretName=/i.test(v), `the Key Vault reference has the wrong form: ${v}`); T.ok(!/WithVersion|SecretVersion=/i.test(v), "the reference is fixed to one version, so a new password never reaches the app"); T.eq((w.identity || {}).type, "SystemAssigned", "identity.type of the web app"); const x = assignment(T, r, "4633458b-17de-408a-b874-0445c86b69e6", "Key Vault Secrets User"); T.eq(scopeId(x), vid, "scope of the role assignment"); T.ok(/sites\/app-shop'.*\.principalId\]?$/.test(x.properties.principalId), `principalId is ${x.properties.principalId}; expected the principalId of the web app`); T.eq(every(r, RA).length, 1, "number of role assignments"); } },
    { t: { en: "The outputs are useful and harmless", he: "ה-outputs שימושיים ולא מזיקים" }, run: async (T) => { const r = await build(T, { sqlPassword: PW }), o = r.outputs || {}; T.ok(!o.connectionString, "the output connectionString is still there"); T.eq(Object.keys(o).sort(), ["sqlHost", "webHost"], "outputs"); isRef(T, o.sqlHost, only1(T, r, "Microsoft.Sql/servers").id, "fullyQualifiedDomainName", "sqlHost"); isRef(T, o.webHost, HOME + "Microsoft.Web/sites/app-shop", "defaultHostName", "webHost"); } },
    { t: { en: "The vault and the SQL server can't be deleted by mistake", he: "אי אפשר למחוק בטעות את ה-vault ואת ה-SQL server" }, run: async (T) => { const r = await build(T, { sqlPassword: PW }); T.eq(every(r, "Microsoft.Authorization/locks").map(x => scopeId(x) + " " + x.properties.level).sort(), [low(HOME + "Microsoft.KeyVault/vaults/" + VAULT) + " CanNotDelete", low(only1(T, r, "Microsoft.Sql/servers").id) + " CanNotDelete"].sort(), "the scopes and levels of the locks"); } },
    { t: { en: "Vault, database and web app send all their logs", he: "ה-vault, ה-database וה-web app שולחים את כל הלוגים" }, run: async (T) => { const r = await build(T, { sqlPassword: PW }), l = every(r, "Microsoft.Insights/diagnosticSettings"); T.eq(l.map(scopeId).sort(), [low(HOME + "Microsoft.KeyVault/vaults/" + VAULT), low(only1(T, r, "Microsoft.Sql/servers").id + "/databases/shop"), low(HOME + "Microsoft.Web/sites/app-shop")].sort(), "resources with diagnostic settings"); for (const x of l) { T.eq(low(x.properties.workspaceId), low(RGS + "rg-shared/providers/Microsoft.OperationalInsights/workspaces/log-shared"), "workspaceId"); T.ok((x.properties.logs || []).some(y => low(y.categoryGroup) === "alllogs" && y.enabled === true), `the diagnostic setting on ${scopeId(x).split("/").pop()} does not send the category group allLogs`); } T.eq(every(r, "Microsoft.OperationalInsights/workspaces").length, 0, "workspaces that this file creates"); } }
  ],
  solution: {
    "main.bicep": `param location string = resourceGroup().location

@secure()
@minLength(16)
param sqlPassword string

var suffix = uniqueString(resourceGroup().id)

resource workspace 'Microsoft.OperationalInsights/workspaces@2026-03-01' existing = {
  name: 'log-shared'
  scope: resourceGroup('rg-shared')
}

resource vault 'Microsoft.KeyVault/vaults@2026-05-15' = {
  name: 'kv-\${suffix}'
  location: location
  properties: {
    tenantId: subscription().tenantId
    sku: { family: 'A', name: 'standard' }
    enableRbacAuthorization: true
    enablePurgeProtection: true
  }

  resource password 'secrets' = {
    name: 'sql-password'
    properties: { value: sqlPassword }
  }
}

resource sql 'Microsoft.Sql/servers@2025-01-01' = {
  name: 'sql-\${suffix}'
  location: location
  properties: {
    administratorLogin: 'shopadmin'
    administratorLoginPassword: sqlPassword
    minimalTlsVersion: '1.2'
  }

  resource db 'databases' = {
    name: 'shop'
    location: location
    sku: { name: 'S0', tier: 'Standard' }
  }
}

module web 'modules/web.bicep' = {
  params: {
    location: location
    sqlHost: sql.properties.fullyQualifiedDomainName
    vaultName: vault.name
    secretName: vault::password.name
    workspaceId: workspace.id
  }
}

resource keepVault 'Microsoft.Authorization/locks@2020-05-01' = {
  name: 'keep'
  scope: vault
  properties: { level: 'CanNotDelete' }
}

resource keepSql 'Microsoft.Authorization/locks@2020-05-01' = {
  name: 'keep'
  scope: sql
  properties: { level: 'CanNotDelete' }
}

#disable-next-line BCP081
resource vaultLogs 'Microsoft.Insights/diagnosticSettings@2021-05-01-preview' = {
  name: 'to-workspace'
  scope: vault
  properties: {
    workspaceId: workspace.id
    logs: [{ categoryGroup: 'allLogs', enabled: true }]
  }
}

#disable-next-line BCP081
resource dbLogs 'Microsoft.Insights/diagnosticSettings@2021-05-01-preview' = {
  name: 'to-workspace'
  scope: sql::db
  properties: {
    workspaceId: workspace.id
    logs: [{ categoryGroup: 'allLogs', enabled: true }]
  }
}

output sqlHost string = sql.properties.fullyQualifiedDomainName
output webHost string = web.outputs.hostName
`,
    "modules/web.bicep": `param location string
param sqlHost string
param vaultName string
param secretName string
param workspaceId string

// Key Vault Secrets User
var secretsUser = subscriptionResourceId(
  'Microsoft.Authorization/roleDefinitions',
  '4633458b-17de-408a-b874-0445c86b69e6'
)

resource vault 'Microsoft.KeyVault/vaults@2026-05-15' existing = {
  name: vaultName
}

resource plan 'Microsoft.Web/serverfarms@2025-03-01' = {
  name: 'plan-shop'
  location: location
  sku: { name: 'P0v3' }
  kind: 'linux'
  properties: { reserved: true }
}

resource web 'Microsoft.Web/sites@2025-03-01' = {
  name: 'app-shop'
  location: location
  identity: { type: 'SystemAssigned' }
  properties: {
    serverFarmId: plan.id
    httpsOnly: true
    siteConfig: {
      appSettings: [
        { name: 'SQL_HOST', value: sqlHost }
        { name: 'SQL_PASSWORD', value: '@Microsoft.KeyVault(VaultName=\${vaultName};SecretName=\${secretName})' }
      ]
    }
  }
}

resource readSecrets 'Microsoft.Authorization/roleAssignments@2022-04-01' = {
  name: guid(vault.id, web.id, secretsUser)
  scope: vault
  properties: {
    principalId: web.identity.principalId
    principalType: 'ServicePrincipal'
    roleDefinitionId: secretsUser
  }
}

#disable-next-line BCP081
resource logs 'Microsoft.Insights/diagnosticSettings@2021-05-01-preview' = {
  name: 'to-workspace'
  scope: web
  properties: {
    workspaceId: workspaceId
    logs: [{ categoryGroup: 'allLogs', enabled: true }]
  }
}

output hostName string = web.properties.defaultHostName
`
  },
  hints: [
    { en: `Press Preview: it lists every place where the password appears. The goal is two lines, the server and the secret.`, he: `לחץ על Preview: הוא מציג כל מקום שהסיסמה מופיעה בו. המטרה היא שתי שורות, ה-server והסוד.` },
    { en: `The module doesn't need the password. Give it the vault name and the secret name, and let it build the text <code>@Microsoft.KeyVault(VaultName=...;SecretName=...)</code>.`, he: `ה-module לא צריך את הסיסמה. תן לו את שם ה-vault ואת שם הסוד, ושם בנה את הטקסט <code>@Microsoft.KeyVault(VaultName=...;SecretName=...)</code>.` },
    { en: `The identity of the web app is <code>web.identity.principalId</code>. Put its role assignment and its diagnostic setting in the module, and the other locks and diagnostics in <code>main.bicep</code> with <code>scope: vault</code>, <code>scope: sql</code> and <code>scope: sql::db</code>.`, he: `ה-identity של ה-web app הוא <code>web.identity.principalId</code>. שים את ה-role assignment ואת ה-diagnostic setting שלו ב-module, ואת שאר ה-locks וה-diagnostics ב-<code>main.bicep</code> עם <code>scope: vault</code>, <code>scope: sql</code> ו-<code>scope: sql::db</code>.` }
  ],
  after: {
    en: `<ul><li>Cleaning the template doesn't clean the past. Old deployments still show the password, so <b>change the password</b>, and then delete the old deployment records.</li><li>The best password is none: with <code>azureADOnlyAuthentication</code> on the SQL server, the web app logs in with its identity and this whole kata gets shorter.</li><li>A reference without a version is refreshed by App Service within 24 hours, or at once after a configuration change or a restart. Plan a password change with both values valid for a while.</li><li><code>@secure()</code> on <b>outputs</b> exists since Bicep 0.35. It hides the value in the history, but the secret still travels through more places than it must.</li></ul>`,
    he: `<ul><li>ניקוי ה-template לא מנקה את העבר. deployments ישנים עדיין מציגים את הסיסמה, ולכן <b>החלף את הסיסמה</b>, ואחר כך מחק את הרשומות של ה-deployments הישנים.</li><li>הסיסמה הטובה ביותר היא בלי סיסמה: עם <code>azureADOnlyAuthentication</code> על ה-SQL server, ה-web app מתחבר עם ה-identity שלו וכל ה-kata הזה מתקצר.</li><li>App Service מרענן reference בלי גרסה בתוך 24 שעות, או מיד אחרי שינוי קונפיגורציה או restart. תכנן החלפת סיסמה כך ששני הערכים יהיו תקפים לזמן מה.</li><li>ה-decorator בשם <code>@secure()</code> על <b>outputs</b> קיים מאז Bicep 0.35. הוא מסתיר את הערך בהיסטוריה, אבל הסוד עדיין עובר בדרך ביותר מקומות מהנדרש.</li></ul>`
  },
  lessons: ["azure-key-vault", "bicep-deep"]
}
);
}
