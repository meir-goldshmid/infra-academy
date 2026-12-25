window.INFRA = window.INFRA || { lessons: [], glossary: [], scenarios: [] };

/* ------------------------------------------------------------------ */
/* MLOps: lifecycle, training pipelines, serving & drift monitoring    */
/* ------------------------------------------------------------------ */

INFRA.lessons.push({
  id: "mlops-lifecycle",
  track: "ai",
  order: 20,
  icon: "🔁",
  level: 2,
  minutes: 14,
  title: { en: "MLOps: the ML Lifecycle Through an Infra Lens", he: "MLOps: מחזור החיים של ML בעיניים של איש תשתיות" },
  tldr: {
    en: "An ML system is code + data + model, and the model is a build artifact produced from the other two. MLOps is the discipline of versioning all three, tracking every run, promoting models through a registry, and monitoring them because they fail silently: no exception, no 500, just worse decisions.",
    he: "מערכת ML היא code + data + model, וה-model הוא build artifact שנוצר משני האחרים. MLOps זו המשמעת של לנהל גרסאות לשלושתם, לתעד כל ריצה, לקדם models דרך registry ולנטר אותם, כי הם נכשלים בשקט: בלי exception, בלי 500, רק החלטות גרועות יותר."
  },
  intro: {
    en: `<p>Finance notices that chargebacks have doubled. The fraud model is supposed to stop them, so you open its dashboard: latency is normal, there are zero errors, and the pods are healthy. You ask which data the current version was trained on. The person who trained it opens a notebook, scrolls for a while, and says: "the transactions table, sometime in the spring".</p>
<p>Nothing crashed, nobody can rebuild the model, and nobody can say what changed. In this lesson you'll see why ML systems break in this way, and which parts an infrastructure engineer adds to prevent it: versions for data and models, a registry with an alias for production, a lineage record, and a clear border between the teams.</p>`,
    he: `<p>מחלקת הכספים שמה לב שמספר הכחשות העסקה הוכפל. מודל ה-fraud אמור לעצור אותן, אז אתה פותח את ה-dashboard שלו: ה-latency רגיל, אפס שגיאות, וה-Pods בריאים. אתה שואל על איזה דאטה אומנה הגרסה הנוכחית. מי שאימן אותה פותח notebook, גולל קצת, ואומר: "טבלת העסקאות, מתישהו באביב".</p>
<p>שום דבר לא קרס, אף אחד לא יכול לבנות את המודל מחדש, ואף אחד לא יודע להגיד מה השתנה. בשיעור הזה תראה למה מערכות ML נשברות ככה, ואילו חלקים איש תשתיות מוסיף כדי למנוע את זה: גרסאות לדאטה ולמודלים, registry עם alias לפרודקשן, רישום של lineage, וגבול ברור בין הצוותים.</p>`
  },
  analogy: {
    en: "A regular service is a recipe: same recipe, same cake. An ML model is a sourdough starter: the recipe matters, but so does the flour batch you fed it and the kitchen it grew in. To bake the same loaf again you must record the recipe, the exact flour lot and the oven, and you need someone tasting the bread every day, because a starter can go sour without making a sound.",
    he: "שירות רגיל הוא מתכון: אותו מתכון, אותה עוגה. Model של ML הוא מחמצת: המתכון חשוב, אבל גם שק הקמח שהאכלת אותה וגם המטבח שבו היא גדלה. כדי לאפות שוב את אותו לחם אתה חייב לרשום את המתכון, את מספר האצווה של הקמח ואת התנור. וצריך מישהו שטועם את הלחם כל יום, כי מחמצת יכולה להחמיץ בלי להשמיע קול."
  },
  sections: [
    {
      h: { en: "Why ML is different: three inputs and silent failures", he: "למה ML שונה: שלושה inputs וכשלים שקטים" },
      body: {
        en: `<p>In normal software, the code decides the behaviour. In ML the behaviour comes from <strong>code + data + hyperparameters</strong> (the settings of the training, such as the learning rate), and the result is a binary blob, the model, that nobody can read. Compare the two worlds row by row, and stop at "Failure mode":</p>
<table>
<tr><th></th><th>Regular service</th><th>ML system</th></tr>
<tr><td>What you version</td><td>Code (git), image digest</td><td>Code, <strong>data snapshot</strong>, features, hyperparameters, model weights, environment</td></tr>
<tr><td>Build</td><td>Deterministic compile, minutes</td><td>Training run: hours to weeks, GPUs, often non-deterministic</td></tr>
<tr><td>Test</td><td>Unit/integration tests pass or fail</td><td>Offline metrics (AUC, F1, RMSE) on a held-out set, compared to the current champion</td></tr>
<tr><td>Failure mode</td><td>Errors, latency, crashes: loud</td><td>Accuracy decays as the world changes: <strong>silent</strong>. Latency and error rate stay green</td></tr>
<tr><td>Fix</td><td>Roll back code</td><td>Roll back model, fix data, or retrain</td></tr>
</table>
<p>That row explains our dashboard. An API that breaks returns a 500. A model that breaks returns a number between 0 and 1, exactly as it did yesterday.</p>
<p>The classic paper "Hidden Technical Debt in Machine Learning Systems" (Sculley et al., NeurIPS 2015) gave the reason a name, <strong>CACE: Changing Anything Changes Everything</strong>. Someone renames a column upstream, changes a default from 0 to null, or switches a unit from dollars to cents. The model keeps answering with full confidence, and the answers are wrong.</p>
<p>The paper has another useful picture. The ML code is a small box in the middle, and most of the system around it is data collection, feature extraction, serving, monitoring and configuration. (A <em>feature</em> is one input of the model, such as "number of purchases in the last hour".) That surrounding system is the platform team's job.</p>
<blockquote>💡 Real world: the most common "model bug" in production is not a bad model. It is a data pipeline that changed: a join that started dropping rows, a feature that became all nulls, or a unit change. That's why MLOps is mostly data engineering plus release engineering.</blockquote>
<p>If anything can change silently, you need to know all the places where it can. What does the whole path look like?</p>`,
        he: `<p>בתוכנה רגילה הקוד קובע את ההתנהגות. ב-ML ההתנהגות באה מ-<strong>code + data + hyperparameters</strong> (ההגדרות של ה-training, כמו learning rate), והתוצאה היא blob בינארי, המודל, שאף אחד לא יכול לקרוא. השווה בין שני העולמות שורה אחרי שורה, ועצור ב"איך זה נכשל":</p>
<table>
<tr><th></th><th>שירות רגיל</th><th>מערכת ML</th></tr>
<tr><td>מה מנהלים בגרסאות</td><td>קוד (git), digest של image</td><td>קוד, <strong>snapshot של הדאטה</strong>, features, hyperparameters, משקולות ה-model, הסביבה</td></tr>
<tr><td>Build</td><td>קומפילציה דטרמיניסטית, דקות</td><td>ריצת training: שעות עד שבועות, GPUs, ולרוב לא דטרמיניסטי</td></tr>
<tr><td>בדיקות</td><td>Unit/integration tests עוברים או נכשלים</td><td>מטריקות offline (AUC, F1, RMSE) על סט מוחזק בצד, בהשוואה ל-champion הנוכחי</td></tr>
<tr><td>איך זה נכשל</td><td>שגיאות, latency, קריסות: רועש</td><td>הדיוק נשחק כשהעולם משתנה: <strong>בשקט</strong>. ה-latency וה-error rate נשארים ירוקים</td></tr>
<tr><td>תיקון</td><td>Rollback לקוד</td><td>Rollback ל-model, תיקון דאטה, או retraining</td></tr>
</table>
<p>השורה הזו מסבירה את ה-dashboard שלנו. API שנשבר מחזיר 500. מודל שנשבר מחזיר מספר בין 0 ל-1, בדיוק כמו אתמול.</p>
<p>המאמר הקלאסי "Hidden Technical Debt in Machine Learning Systems" (Sculley ואחרים, NeurIPS 2015) נתן לסיבה שם, <strong>CACE: Changing Anything Changes Everything</strong>. מישהו משנה שם של עמודה upstream, מחליף default מ-0 ל-null, או מעביר יחידה מדולרים לסנטים. המודל ממשיך לענות בביטחון מלא, והתשובות שגויות.</p>
<p>יש במאמר עוד תמונה שימושית. קוד ה-ML הוא קופסה קטנה באמצע, ורוב המערכת שסביבו היא איסוף דאטה, חילוץ features, serving, ניטור ו-config. (<em>Feature</em> הוא קלט אחד של המודל, למשל "מספר הרכישות בשעה האחרונה".) המערכת שמסביב היא העבודה של צוות הפלטפורמה.</p>
<blockquote>💡 Real world: ה"באג במודל" הכי נפוץ בפרודקשן הוא לא model גרוע. זה pipeline של דאטה שהשתנה: join שהתחיל להפיל שורות, feature שהפך כולו ל-null, או שינוי יחידות. לכן MLOps זה בעיקר data engineering ועוד release engineering.</blockquote>
<p>אם כל דבר יכול להשתנות בשקט, צריך להכיר את כל המקומות שבהם זה יכול לקרות. איך נראה המסלול כולו?</p>`
      }
    },
    {
      h: { en: "The whole loop, and the 0/1/2 maturity levels", he: "הלולאה כולה, ורמות הבשלות 0/1/2" },
      body: {
        en: `<p>A model lives in a loop: <strong>data → features → training → evaluation → registry → deploy → monitor → retrain</strong>. Every arrow is a hand-off where something can change without a sound. So every arrow should leave a record: a dataset version, a run id, a model version, a deployment id.</p>
<p>How much of this loop runs without people? Google's MLOps guide describes three levels, and they're good words for "where are we, and what do we build next". Find your own team in the second column:</p>
<table>
<tr><th>Level</th><th>What it looks like</th><th>Typical pain</th><th>What the platform adds</th></tr>
<tr><td><strong>0: manual</strong></td><td>A data scientist trains in a notebook, hands a <code>model.pkl</code> to engineering, someone wraps it in Flask. Retrains a few times a year</td><td>"Which data was this trained on?" Nobody knows. Training/serving skew because features are re-implemented in the service</td><td>Experiment tracking, a model registry, a standard serving image</td></tr>
<tr><td><strong>1: pipeline automation</strong></td><td>The training <em>pipeline</em> is the deployable unit, not the model. It runs on a schedule or trigger (continuous training), validates data and model, and registers the result</td><td>Pipeline code itself is still deployed by hand; tests are thin</td><td>An orchestrator, a feature store, data validation, automatic evaluation gates, monitoring that triggers retraining</td></tr>
<tr><td><strong>2: CI/CD for pipelines</strong></td><td>Changes to pipeline code go through CI (unit tests, build components, deploy the pipeline to staging, run it), then CD promotes it. Many pipelines, many models</td><td>Scale: hundreds of models, GPU quotas, cost</td><td>Multi-tenant platform: quotas, templates, golden paths, lineage across everything</td></tr>
</table>
<p>The jump from 0 to 1 is a change in what you ship. At level 0 you deploy a model. At level 1 you deploy a <em>pipeline</em> that produces models. At level 2 the pipeline itself gets the treatment that you already give to any other code.</p>
<blockquote>⚠️ Production tip: don't jump from 0 to 2. Most teams get 80% of the value from a tracking server, a registry with aliases, one standard serving path, and a scheduled retraining pipeline. Level 2 pays off when you have many models and many people changing pipelines.</blockquote>
<p>The notebook from our story is level 0, and the first item in its last column is experiment tracking. What does that look like in practice?</p>`,
        he: `<p>מודל חי בתוך לולאה: <strong>data ← features ← training ← evaluation ← registry ← deploy ← monitor ← retrain</strong>. כל חץ הוא מסירה שבה משהו יכול להשתנות בלי קול. לכן כל חץ צריך להשאיר רישום: גרסת dataset, run id, גרסת model, deployment id.</p>
<p>כמה מהלולאה הזו רץ בלי אנשים? המדריך של Google ל-MLOps מתאר שלוש רמות, והן מילים טובות לשאלה "איפה אנחנו, ומה בונים עכשיו". מצא את הצוות שלך בעמודה השנייה:</p>
<table>
<tr><th>רמה</th><th>איך זה נראה</th><th>הכאב הטיפוסי</th><th>מה הפלטפורמה מוסיפה</th></tr>
<tr><td><strong>0: ידני</strong></td><td>Data scientist מאמן ב-notebook, מוסר <code>model.pkl</code> להנדסה, ומישהו עוטף את זה ב-Flask. Retraining כמה פעמים בשנה</td><td>"על איזה דאטה זה אומן?" אף אחד לא יודע. Training/serving skew כי ה-features ממומשים מחדש בתוך השירות</td><td>Experiment tracking, model registry, image סטנדרטי ל-serving</td></tr>
<tr><td><strong>1: אוטומציה של ה-pipeline</strong></td><td>היחידה שעושים לה deploy היא ה-<em>pipeline</em> של ה-training, לא ה-model. הוא רץ לפי לוח זמנים או טריגר (continuous training), מוודא את הדאטה ואת ה-model, ורושם את התוצאה</td><td>את קוד ה-pipeline עצמו עדיין מעלים ידנית; הבדיקות דלות</td><td>Orchestrator, feature store, ולידציה לדאטה, שערי evaluation אוטומטיים, ניטור שמפעיל retraining</td></tr>
<tr><td><strong>2: CI/CD ל-pipelines</strong></td><td>שינויים בקוד ה-pipeline עוברים CI (unit tests, build לרכיבים, deploy ל-staging והרצה), ואז CD מקדם. הרבה pipelines, הרבה models</td><td>Scale: מאות models, מכסות GPU, עלויות</td><td>פלטפורמה multi-tenant: quotas, templates, golden paths ו-lineage על הכל</td></tr>
</table>
<p>הקפיצה מ-0 ל-1 היא שינוי במה ששולחים לפרודקשן. ברמה 0 עושים deploy למודל. ברמה 1 עושים deploy ל-<em>pipeline</em> שמייצר מודלים. ברמה 2 גם ה-pipeline עצמו מקבל את היחס שאתה כבר נותן לכל קוד אחר.</p>
<blockquote>⚠️ Production tip: אל תקפוץ מ-0 ל-2. רוב הצוותים מקבלים 80% מהערך משרת tracking, registry עם aliases, נתיב serving סטנדרטי אחד ו-pipeline של retraining שרץ לפי לוח זמנים. רמה 2 משתלמת כשיש הרבה models והרבה אנשים שמשנים pipelines.</blockquote>
<p>ה-notebook מהסיפור שלנו הוא רמה 0, והפריט הראשון בעמודה האחרונה שלו הוא experiment tracking. איך זה נראה בפועל?</p>`
      }
    },
    {
      h: { en: "Experiment tracking and the model registry with MLflow", he: "Experiment tracking ו-model registry עם MLflow" },
      body: {
        en: `<p>Experiment tracking means that every training run writes down what went in and what came out. <strong>MLflow</strong> (open source, Linux Foundation) is the de facto standard, and Databricks, Azure ML and SageMaker all offer it managed. Five words are enough to read any MLflow code:</p>
<ul>
<li><strong>Experiment</strong>: a folder of runs ("fraud-model").</li>
<li><strong>Run</strong>: one training execution. It logs <strong>params</strong> (lr=0.05, max_depth=8), <strong>metrics</strong> over time (val_auc per epoch), <strong>tags</strong> (git sha, dataset version) and <strong>artifacts</strong> (plots, the model files).</li>
<li><strong>Logged model</strong>: in MLflow 3.x a model is an entity with its own id, linked to the run, the dataset and its evaluation metrics.</li>
<li><strong>Registered model and versions</strong>: a model with a name ("fraud") and immutable versions 1, 2, 3.</li>
<li><strong>Alias</strong>: a pointer that you can move, such as <code>@champion</code> (now in production) and <code>@challenger</code> (the candidate).</li>
</ul>
<p>Here they are together. Look at <code>data_version</code>, which is the answer that was missing in our story, and at the last lines, where the release happens:</p>
<pre>import mlflow
from mlflow import MlflowClient
mlflow.set_tracking_uri("https://mlflow.internal")
mlflow.set_experiment("fraud-model")

with mlflow.start_run() as run:
    mlflow.set_tags({"git_sha": GIT_SHA, "data_version": "lakefs://ml/main@a1b2c3"})
    mlflow.log_params({"max_depth": 8, "learning_rate": 0.05, "seed": 42})
    model = train(X_train, y_train)
    mlflow.log_metric("val_auc", 0.931)
    mlflow.sklearn.log_model(model, name="model",
                             registered_model_name="fraud",
                             input_example=X_train[:5])   # also stores the signature

client = MlflowClient()
client.set_registered_model_alias("fraud", "challenger", version=14)
# after the evaluation gate passes:
client.set_registered_model_alias("fraud", "champion", version=14)   # rollback = point back to 13</pre>
<p>Serving loads <code>models:/fraud@champion</code>, and never a version number. So a release is one call that moves the alias, and a rollback is the same call with the old number. Older tutorials use fixed stages (Staging/Production), which are deprecated in favour of aliases.</p>
<p>Running MLflow yourself is modest work: a small stateless server with two backends. The <strong>backend store</strong> (Postgres/MySQL) holds runs, params, metrics and the registry, and the <strong>artifact store</strong> (S3/GCS/Blob) holds the heavy files. With <code>--artifacts-destination</code> the server proxies the uploads, so clients need no credentials for the bucket.</p>
<blockquote>⚠️ Production tip: the tracking DB grows fast when people log metrics every step. Hundreds of millions of metric rows make the UI crawl. Log per epoch, not per batch, and put a retention job on old experiments.</blockquote>
<p>The sample logged a data version with one short tag. What stands behind that tag, so that you can really get the same data back?</p>`,
        he: `<p>Experiment tracking אומר שכל ריצת training רושמת מה נכנס ומה יצא. <strong>MLflow</strong> (קוד פתוח, תחת Linux Foundation) הוא הסטנדרט בפועל, ו-Databricks, Azure ML ו-SageMaker מציעים אותו כשירות מנוהל. חמש מילים מספיקות כדי לקרוא כל קוד של MLflow:</p>
<ul>
<li><strong>Experiment</strong>: תיקייה של ריצות ("fraud-model").</li>
<li><strong>Run</strong>: הרצת training אחת. היא רושמת <strong>params</strong> (lr=0.05, max_depth=8), <strong>metrics</strong> לאורך זמן (val_auc לכל epoch), <strong>tags</strong> (git sha, גרסת dataset) ו-<strong>artifacts</strong> (גרפים, קבצי המודל).</li>
<li><strong>Logged model</strong>: ב-MLflow 3.x מודל הוא ישות עם id משלו, שמקושרת ל-run, ל-dataset ולמטריקות ה-evaluation שלו.</li>
<li><strong>Registered model וגרסאות</strong>: מודל עם שם ("fraud") וגרסאות immutable: 1, 2, 3.</li>
<li><strong>Alias</strong>: מצביע שאפשר להזיז, כמו <code>@champion</code> (מי שבפרודקשן עכשיו) ו-<code>@challenger</code> (המועמד).</li>
</ul>
<p>הנה כולן יחד. הסתכל על <code>data_version</code>, התשובה שהייתה חסרה בסיפור שלנו, ועל השורות האחרונות, ששם קורה ה-release:</p>
<pre>import mlflow
from mlflow import MlflowClient
mlflow.set_tracking_uri("https://mlflow.internal")
mlflow.set_experiment("fraud-model")

with mlflow.start_run() as run:
    mlflow.set_tags({"git_sha": GIT_SHA, "data_version": "lakefs://ml/main@a1b2c3"})
    mlflow.log_params({"max_depth": 8, "learning_rate": 0.05, "seed": 42})
    model = train(X_train, y_train)
    mlflow.log_metric("val_auc", 0.931)
    mlflow.sklearn.log_model(model, name="model",
                             registered_model_name="fraud",
                             input_example=X_train[:5])   # also stores the signature

client = MlflowClient()
client.set_registered_model_alias("fraud", "challenger", version=14)
# after the evaluation gate passes:
client.set_registered_model_alias("fraud", "champion", version=14)   # rollback = point back to 13</pre>
<p>ה-serving טוען את <code>models:/fraud@champion</code>, ואף פעם לא מספר גרסה. לכן release הוא קריאה אחת שמזיזה את ה-alias, ו-rollback הוא אותה קריאה עם המספר הישן. במדריכים ישנים תראה stages קבועים (Staging/Production), שהוצאו משימוש לטובת aliases.</p>
<p>להריץ MLflow לבד זו עבודה צנועה: שרת stateless קטן עם שני backends. ה-<strong>backend store</strong> (Postgres או MySQL) מחזיק את ה-runs, ה-params, ה-metrics וה-registry, וה-<strong>artifact store</strong> (S3, GCS או Blob) מחזיק את הקבצים הכבדים. עם <code>--artifacts-destination</code> השרת עושה proxy להעלאות, כך שה-clients לא צריכים credentials ל-bucket.</p>
<blockquote>⚠️ Production tip: ה-DB של ה-tracking גדל מהר כשאנשים רושמים metric בכל step. מאות מיליוני שורות של metrics הופכות את ה-UI לזוחל. תרשום לכל epoch, לא לכל batch, ותוסיף job של retention על experiments ישנים.</blockquote>
<p>הדוגמה רשמה את גרסת הדאטה ב-tag אחד קצר. מה עומד מאחורי ה-tag הזה, כדי שאפשר יהיה באמת לקבל בחזרה את אותו דאטה?</p>`
      }
    },
    {
      h: { en: "Reproducibility and lineage: pin the data, not just the code", he: "Reproducibility ו-lineage: לנעוץ את הדאטה, לא רק את הקוד" },
      body: {
        en: `<p>"Reproduce model v14" means building it again from the same five ingredients. Each one needs an immutable pointer, stored on the run. In the table, look for the difference between a pointer and a name:</p>
<table>
<tr><th>Ingredient</th><th>Immutable pointer</th><th>Tools</th></tr>
<tr><td>Code</td><td>Git commit SHA</td><td>Git, CI tags the run</td></tr>
<tr><td>Data</td><td>Snapshot / commit id, never "the table as it is today"</td><td><strong>DVC</strong> (content hashes in small <code>.dvc</code> files committed to git, data in S3), <strong>lakeFS</strong> (git-like branches and commits over an object store), Iceberg/Delta time travel (snapshot id / version)</td></tr>
<tr><td>Environment</td><td>Container image <strong>digest</strong> (<code>@sha256:...</code>), not a tag; pinned CUDA/cuDNN and library versions</td><td>Docker, conda-lock, uv lockfiles</td></tr>
<tr><td>Config</td><td>Hyperparameters + seeds logged as params</td><td>MLflow, Hydra configs</td></tr>
<tr><td>Hardware</td><td>GPU type and count, driver version</td><td>Logged as tags</td></tr>
</table>
<p>"The transactions table" is a name. Tomorrow the same name holds other rows. A snapshot id holds the same rows forever, and the same difference exists between an image tag and an image digest.</p>
<p>Be honest about one limit. On GPUs, bit-for-bit reproducibility is hard: some cuDNN kernels and atomic adds are non-deterministic, and a different number of GPUs changes the order of the sums. PyTorch has <code>torch.use_deterministic_algorithms(True)</code>, and it costs speed. The practical goal is <strong>statistical reproducibility</strong>, the same metrics within the noise, together with <strong>exact lineage</strong>: you know exactly what went in.</p>
<p><strong>Lineage</strong> is the graph that connects the records: raw table snapshot → feature view version → training dataset → run → model version → deployment. Suppose a data bug is found in partition 2026-10-03. Which production models were trained on it? With lineage that's one query, and without it, a week of archaeology. Events in the style of OpenLineage from the orchestrator, plus MLflow's dataset tracking (<code>mlflow.log_input</code>), cover most of it.</p>
<blockquote>💡 Real world: GDPR deletion requests interact with this. If a user's data must be deleted, you need to know which training sets contained it and what your policy is for models already trained on it. Lineage is how you answer the auditor.</blockquote>
<p>That's a tracking server, a registry, snapshots and lineage. Who runs all of it, and do you build it or buy it?</p>`,
        he: `<p>"לשחזר את מודל v14" פירושו לבנות אותו שוב מאותם חמישה רכיבים. כל אחד צריך מצביע immutable, שנשמר על ה-run. בטבלה, חפש את ההבדל בין מצביע לבין שם:</p>
<table>
<tr><th>רכיב</th><th>מצביע immutable</th><th>כלים</th></tr>
<tr><td>קוד</td><td>Git commit SHA</td><td>Git, וה-CI מתייג את ה-run</td></tr>
<tr><td>דאטה</td><td>Snapshot או commit id, אף פעם לא "הטבלה כמו שהיא היום"</td><td><strong>DVC</strong> (hashes של התוכן בקבצי <code>.dvc</code> קטנים שנכנסים ל-git, הדאטה עצמו ב-S3), <strong>lakeFS</strong> (branches ו-commits בסגנון git מעל object store), time travel של Iceberg או Delta (snapshot id או version)</td></tr>
<tr><td>סביבה</td><td><strong>Digest</strong> של ה-image (<code>@sha256:...</code>), לא tag; גרסאות CUDA, cuDNN וספריות נעוצות</td><td>Docker, conda-lock, lockfiles של uv</td></tr>
<tr><td>Config</td><td>Hyperparameters ו-seeds שנרשמים כ-params</td><td>MLflow, configs של Hydra</td></tr>
<tr><td>חומרה</td><td>סוג GPU וכמות, גרסת driver</td><td>נרשם כ-tags</td></tr>
</table>
<p>"טבלת העסקאות" זה שם. מחר אותו שם מחזיק שורות אחרות. Snapshot id מחזיק את אותן שורות לתמיד, ואותו הבדל קיים בין tag של image לבין digest.</p>
<p>צריך להיות כנים לגבי מגבלה אחת. על GPUs, שחזור ביט-לביט הוא קשה: חלק מה-kernels של cuDNN ופעולות atomic add לא דטרמיניסטיים, ומספר אחר של GPUs משנה את סדר הסכימה. ב-PyTorch יש <code>torch.use_deterministic_algorithms(True)</code>, והוא עולה במהירות. היעד המעשי הוא <strong>reproducibility סטטיסטי</strong>, אותן מטריקות בתוך הרעש, יחד עם <strong>lineage מדויק</strong>: אתה יודע בדיוק מה נכנס.</p>
<p><strong>Lineage</strong> הוא הגרף שמחבר בין הרישומים: snapshot של טבלה גולמית ← גרסת feature view ← training dataset ← run ← גרסת model ← deployment. נניח שמצאו באג בדאטה ב-partition של 2026-10-03. אילו מודלים בפרודקשן אומנו עליו? עם lineage זו שאילתה אחת, ובלעדיו שבוע של ארכיאולוגיה. אירועים בסגנון OpenLineage מה-orchestrator, יחד עם ה-dataset tracking של MLflow (<code>mlflow.log_input</code>), מכסים את רוב זה.</p>
<blockquote>💡 Real world: בקשות מחיקה לפי GDPR נוגעות בזה ישירות. אם צריך למחוק דאטה של משתמש, אתה חייב לדעת אילו training sets הכילו אותו ומה המדיניות לגבי models שכבר אומנו עליו. Lineage זה מה שאתה מראה למבקר.</blockquote>
<p>יש לנו שרת tracking, registry, snapshots ו-lineage. מי מריץ את כל זה, ובונים או קונים?</p>`
      }
    },
    {
      h: { en: "Who owns what, and whether to build or buy", he: "מי אחראי על מה, והאם לבנות או לקנות" },
      body: {
        en: `<p>A split that works is short. <strong>Data scientists own</strong> the training code, the logic of the features, the evaluation metrics, and the decision "is this model better". <strong>The platform team owns</strong> the paved road: compute (GPU pools, quotas), the orchestrator, the tracking server and registry, the serving runtime and its autoscaling, the monitoring pipes, cost and security.</p>
<p>The contract between them is a <strong>template</strong>: a pipeline skeleton and a serving spec, where the data scientist fills in only what's special to the model. It's also the place to make lineage automatic. If the template logs the git SHA and the data snapshot, nobody can forget.</p>
<p>Next, the platform itself. This table shows who provides each part. Product names in this area change often, so read it by rows, to see which jobs somebody has to do:</p>
<table>
<tr><th></th><th>SageMaker AI</th><th>Gemini platform (formerly Vertex AI)</th><th>Azure ML</th><th>Databricks</th><th>Self-hosted on K8s</th></tr>
<tr><td>Pipelines</td><td>SageMaker Pipelines</td><td>Pipelines (runs KFP v2 specs)</td><td>Azure ML pipelines</td><td>Lakeflow Jobs (formerly Workflows)</td><td>Kubeflow Pipelines, Argo Workflows, Airflow</td></tr>
<tr><td>Tracking / registry</td><td>Model Registry (model package groups) + managed MLflow</td><td>Experiments + Model Registry</td><td>MLflow-native workspace tracking + registry</td><td>MLflow with models in Unity Catalog</td><td>MLflow (Postgres + S3)</td></tr>
<tr><td>Features</td><td>SageMaker Feature Store</td><td>Feature Store (BigQuery-backed)</td><td>Managed feature store</td><td>Feature engineering in Unity Catalog + Online Feature Store</td><td>Feast</td></tr>
<tr><td>Serving</td><td>Real-time, serverless, async endpoints, batch transform</td><td>Endpoints, batch prediction</td><td>Managed online endpoints (blue/green traffic split), batch endpoints</td><td>Model Serving (serverless)</td><td>KServe, Triton, Ray Serve, BentoML</td></tr>
<tr><td>Monitoring</td><td>Model Monitor, Clarify (both closed to new customers)</td><td>Model Monitoring</td><td>Model monitoring</td><td>Data profiling (formerly Lakehouse Monitoring)</td><td>Evidently / Prometheus / your own</td></tr>
<tr><td>Trade-off</td><td colspan="4">Fast start, IAM/VPC integrated, per-instance markup (SageMaker instances cost more than the same EC2), lock-in to the provider's SDK</td><td>Portable and cheaper at scale, but you run ~6 stateful systems and their upgrades</td></tr>
</table>
<p>Every column has the same jobs. What you choose is who gets the page when one of them breaks. MLflow appears in four of the five columns, and that makes it a good portable layer if you think that you may move one day.</p>
<blockquote>⚠️ Production tip: the self-hosted stack is not "free". Kubeflow + MLflow + KServe + Feast + a GPU scheduler is a product with on-call. Choose it when you have a platform team of several engineers and many models; otherwise a managed platform plus MLflow is usually cheaper in people-hours.</blockquote>
<p>Return to the fraud model. With these parts in place, the question "which data?" is a tag on the run, the previous model is one alias move away, and lineage shows which pipeline fed it. You'd still need something to tell you before finance does, and that's monitoring.</p>
<p>What to remember: version code, data and model together, let production load an alias, and put the record-keeping in the template. Next, automate the training itself in <a href="#/lesson/mlops-training-pipelines">training pipelines</a>, and then learn to catch silent failures in <a href="#/lesson/mlops-serving-monitoring">serving and monitoring models</a>.</p>`,
        he: `<p>חלוקה שעובדת היא קצרה. <strong>ה-data scientists אחראים</strong> על קוד ה-training, על הלוגיקה של ה-features, על מטריקות ה-evaluation, ועל ההחלטה "האם המודל הזה יותר טוב". <strong>צוות הפלטפורמה אחראי</strong> על הכביש הסלול: compute (pools של GPU, quotas), ה-orchestrator, שרת ה-tracking וה-registry, ה-runtime של ה-serving וה-autoscaling שלו, צנרת הניטור, עלויות ואבטחה.</p>
<p>החוזה ביניהם הוא <strong>template</strong>: שלד של pipeline ו-spec ל-serving, שבהם ה-data scientist ממלא רק את מה שמיוחד למודל. זה גם המקום להפוך את ה-lineage לאוטומטי. אם ה-template רושם את ה-git SHA ואת ה-snapshot של הדאטה, אף אחד לא יכול לשכוח.</p>
<p>עכשיו הפלטפורמה עצמה. הטבלה הזו מראה מי מספק כל חלק. שמות המוצרים בתחום הזה משתנים הרבה, אז קרא אותה לפי שורות, כדי לראות אילו תפקידים מישהו חייב למלא:</p>
<table>
<tr><th></th><th>SageMaker AI</th><th>Gemini platform (לשעבר Vertex AI)</th><th>Azure ML</th><th>Databricks</th><th>Self-hosted על K8s</th></tr>
<tr><td>Pipelines</td><td>SageMaker Pipelines</td><td>Pipelines (מריץ specs של KFP v2)</td><td>Azure ML pipelines</td><td>Lakeflow Jobs (לשעבר Workflows)</td><td>Kubeflow Pipelines, Argo Workflows, Airflow</td></tr>
<tr><td>Tracking ו-registry</td><td>Model Registry (model package groups) ו-MLflow מנוהל</td><td>Experiments ו-Model Registry</td><td>Tracking ו-registry מבוססי MLflow ב-workspace</td><td>MLflow עם models ב-Unity Catalog</td><td>MLflow (Postgres ו-S3)</td></tr>
<tr><td>Features</td><td>SageMaker Feature Store</td><td>Feature Store (מעל BigQuery)</td><td>Feature store מנוהל</td><td>Feature engineering ב-Unity Catalog ו-Online Feature Store</td><td>Feast</td></tr>
<tr><td>Serving</td><td>Endpoints מסוג real-time, serverless ו-async, ו-batch transform</td><td>Endpoints ו-batch prediction</td><td>Managed online endpoints (חלוקת תעבורה blue/green), batch endpoints</td><td>Model Serving (serverless)</td><td>KServe, Triton, Ray Serve, BentoML</td></tr>
<tr><td>ניטור</td><td>Model Monitor, Clarify (שניהם סגורים ללקוחות חדשים)</td><td>Model Monitoring</td><td>Model monitoring</td><td>Data profiling (לשעבר Lakehouse Monitoring)</td><td>Evidently, Prometheus או משהו משלך</td></tr>
<tr><td>Trade-off</td><td colspan="4">התחלה מהירה, אינטגרציה ל-IAM ול-VPC, תוספת מחיר לכל instance (instances של SageMaker יקרים יותר מאותו EC2), נעילה ל-SDK של הספק</td><td>נייד וזול יותר ב-scale, אבל אתה מריץ בערך 6 מערכות stateful ואת ה-upgrades שלהן</td></tr>
</table>
<p>בכל עמודה יש אותם תפקידים. מה שבוחרים הוא מי מקבל את ה-page כשאחד מהם נשבר. MLflow מופיע בארבע מתוך חמש העמודות, וזה הופך אותו לשכבה ניידת טובה אם אתה חושב שאולי תעבור יום אחד.</p>
<blockquote>⚠️ Production tip: ה-stack ה-self-hosted הוא לא "חינם". Kubeflow, MLflow, KServe, Feast ו-scheduler ל-GPU הם מוצר עם on-call. תבחר בו כשיש לך צוות פלטפורמה של כמה מהנדסים והרבה models; אחרת פלטפורמה מנוהלת עם MLflow בדרך כלל זולה יותר בשעות אדם.</blockquote>
<p>נחזור למודל ה-fraud. כשהחלקים האלה במקום, השאלה "איזה דאטה?" היא tag על ה-run, המודל הקודם נמצא במרחק הזזה אחת של alias, וה-lineage מראה איזה pipeline הזין אותו. עדיין צריך משהו שיגיד לך לפני מחלקת הכספים, וזה הניטור.</p>
<p>מה לזכור: מנהלים גרסאות לקוד, לדאטה ולמודל ביחד, נותנים לפרודקשן לטעון alias, ושמים את הרישום בתוך ה-template. השלב הבא הוא למכן את ה-training עצמו ב-<a href="#/lesson/mlops-training-pipelines">pipelines של training</a>, ואחר כך ללמוד לתפוס כשלים שקטים ב-<a href="#/lesson/mlops-serving-monitoring">serving וניטור של מודלים</a>.</p>`
      }
    }
  ],
  diagram: `  raw data --snapshot--> features --> training run --> evaluation gate
     ^      (lakeFS/DVC)  (Feast)     (MLflow run)     (vs @champion)
     |                                                       |
  retrain trigger                                     registry: fraud v14
     |                                                  alias @champion
  monitor (drift, KPI) <-- serving (KServe/SageMaker) <-- deploy
  lineage: data snapshot -> run id -> model version -> deployment id`,
  handsOn: [
    { cmd: "mlflow server --backend-store-uri postgresql://mlflow:***@pg.internal/mlflow --artifacts-destination s3://ml-artifacts/mlflow --host 0.0.0.0 --port 5000",
      what: { en: "Run a production-style tracking server: Postgres holds runs and the registry, S3 holds artifacts, and the server proxies uploads so clients need no bucket credentials.", he: "מריץ שרת tracking בסגנון פרודקשן: Postgres מחזיק את ה-runs וה-registry, S3 מחזיק את ה-artifacts, והשרת עושה proxy להעלאות כך שה-clients לא צריכים credentials ל-bucket." } },
    { cmd: "python -c \"from mlflow import MlflowClient as C; c=C(); c.set_registered_model_alias('fraud','champion',14); print(c.get_model_version_by_alias('fraud','champion').version)\"",
      what: { en: "Promote version 14 by moving the @champion alias, then read it back. Rollback is the same call with the previous version; serving that loads models:/fraud@champion picks it up on its next reload.", he: "מקדם את גרסה 14 ע\"י הזזת ה-alias @champion, ואז קורא אותו בחזרה. Rollback זו אותה קריאה עם הגרסה הקודמת; serving שטוען את models:/fraud@champion יקלוט את זה בטעינה הבאה." } },
    { cmd: "mlflow models serve -m \"models:/fraud@champion\" -p 5001 --env-manager local",
      what: { en: "Serve the champion locally as a REST endpoint (POST /invocations). Good for smoke-testing a model's signature before it goes to KServe or SageMaker.", he: "מגיש את ה-champion מקומית כ-REST endpoint (POST /invocations). טוב ל-smoke test של ה-signature של ה-model לפני שהוא עולה ל-KServe או ל-SageMaker." } },
    { cmd: "dvc add data/train.parquet && git add data/train.parquet.dvc && git commit -m 'train set 2026-11' && dvc push",
      what: { en: "Version a training set with DVC: git stores a tiny pointer with the content hash, the data goes to the remote (S3). Checking out the commit plus dvc pull restores the exact bytes.", he: "מנהל גרסה ל-training set עם DVC: ה-git שומר מצביע קטן עם hash של התוכן, והדאטה עצמו הולך ל-remote (S3). Checkout ל-commit ועוד dvc pull מחזירים בדיוק את אותם bytes." } },
    { cmd: "lakectl branch create lakefs://ml-data/exp-fraud-v14 --source lakefs://ml-data/main && lakectl commit lakefs://ml-data/exp-fraud-v14 -m 'snapshot for v14'",
      what: { en: "With lakeFS, branch the data lake like a repo (zero-copy), freeze it with a commit and log that commit id on the MLflow run. Training reads s3://ml-data/<commit>/... and is reproducible forever.", he: "עם lakeFS עושים branch ל-data lake כמו ל-repo (בלי העתקה), מקפיאים עם commit ורושמים את ה-commit id על ה-run ב-MLflow. ה-training קורא מ-s3://ml-data/&lt;commit&gt;/... ונשאר שחזיר לתמיד." } }
  ],
  mnemonic: {
    en: "\"Code, Data, Model: version all three, or you can't reproduce any.\" Promote by moving @champion, roll back by moving it back.",
    he: "\"קוד, דאטה, model: תנהל גרסאות לשלושתם, או שלא תשחזר אף אחד.\" מקדמים ע\"י הזזת @champion, ועושים rollback ע\"י החזרה שלו."
  },
  pitfalls: [
    { en: "Training on \"the table as of now\". Two weeks later the table has changed, and the model can never be rebuilt or debugged. Always train from a snapshot id (lakeFS commit, Iceberg snapshot, DVC hash) and log it on the run.", he: "Training על \"הטבלה כמו שהיא עכשיו\". שבועיים אחרי הטבלה כבר השתנתה, ואי אפשר לבנות את ה-model מחדש או לדבג אותו. תמיד תאמן מ-snapshot id (commit של lakeFS, snapshot של Iceberg, hash של DVC) ותרשום אותו על ה-run." },
    { en: "Re-implementing feature logic in the serving service (SQL in training, Java in serving). The two drift apart and you get training/serving skew. Compute features once (feature store or a shared library) and use the same code path in both.", he: "מימוש מחדש של לוגיקת ה-features בתוך שירות ה-serving (SQL ב-training, Java ב-serving). השניים מתרחקים ומקבלים training/serving skew. תחשב features פעם אחת (feature store או ספרייה משותפת) ותשתמש באותו נתיב קוד בשניהם." },
    { en: "Serving \"latest version\" instead of an alias. Every new registration silently goes to production, including the experiment someone registered at 2 am. Serve models:/name@champion and gate the alias move behind evaluation.", he: "Serving של \"הגרסה האחרונה\" במקום alias. כל רישום חדש עולה לפרודקשן בשקט, כולל הניסוי שמישהו רשם ב-2 בלילה. תגיש את models:/name@champion ותשים את הזזת ה-alias מאחורי evaluation." },
    { en: "Monitoring only infra metrics. Latency, errors and CPU stay green while the model degrades. Without prediction-distribution and business-KPI monitoring, the first alert comes from finance.", he: "לנטר רק מטריקות תשתית. ה-latency, השגיאות וה-CPU נשארים ירוקים בזמן שה-model מידרדר. בלי ניטור של התפלגות ה-predictions ושל KPI עסקי, ההתראה הראשונה מגיעה מהכספים." }
  ],
  interview: [
    { q: { en: "A data scientist says \"I can't reproduce last quarter's model\". As the platform owner, what do you put in place?", he: "Data scientist אומר \"אני לא מצליח לשחזר את ה-model מהרבעון הקודם\". בתור בעל הפלטפורמה, מה אתה מקים?" },
      a: { en: "Make every run record immutable pointers for all inputs: git SHA (CI injects it), data snapshot id (lakeFS commit / Iceberg snapshot / DVC hash), container image digest, params and seeds, hardware. Enforce it in the pipeline template so it isn't optional, and refuse registry promotion for runs missing them. Add lineage from data to deployment. Be honest that GPU training is only statistically reproducible unless you enable deterministic algorithms; the goal is the same inputs and metrics within noise.", he: "לגרום לכל run לרשום מצביעים immutable לכל ה-inputs: git SHA (ה-CI מזריק), snapshot id של הדאטה (commit של lakeFS, snapshot של Iceberg או hash של DVC), digest של ה-image, params ו-seeds, וחומרה. לאכוף את זה ב-template של ה-pipeline כדי שזה לא יהיה אופציונלי, ולסרב לקדם ב-registry runs שחסר להם משהו. להוסיף lineage מהדאטה עד ה-deployment. ולהיות כן: training על GPU שחזיר רק סטטיסטית אלא אם מפעילים deterministic algorithms; המטרה היא אותם inputs ומטריקות בתוך הרעש." } },
    { q: { en: "Explain MLOps maturity levels 0, 1 and 2. What's the key difference between 1 and 2?", he: "תסביר את רמות הבשלות 0, 1 ו-2 של MLOps. מה ההבדל המרכזי בין 1 ל-2?" },
      a: { en: "Level 0: manual, notebook to hand-off, rare retraining. Level 1: the training pipeline is automated and runs continuously (scheduled or triggered), with data and model validation, so the model is refreshed without humans. Level 2 adds CI/CD for the pipeline code itself: changes are tested, built and deployed automatically. In 1 you automate producing models; in 2 you automate changing the thing that produces models.", he: "רמה 0: ידני, מ-notebook למסירה, retraining נדיר. רמה 1: ה-pipeline של ה-training אוטומטי ורץ באופן רציף (לפי לוח זמנים או טריגר), עם ולידציה לדאטה ול-model, כך שה-model מתרענן בלי בני אדם. רמה 2 מוסיפה CI/CD לקוד ה-pipeline עצמו: שינויים נבדקים, נבנים ועולים אוטומטית. ב-1 אתה ממכן את ייצור ה-models; ב-2 אתה ממכן את השינוי של מה שמייצר אותם." } },
    { q: { en: "Managed (SageMaker, or Google's Gemini platform) or self-hosted Kubeflow + MLflow + KServe? How do you decide?", he: "מנוהל (SageMaker, או Gemini platform של Google) או self-hosted עם Kubeflow, MLflow ו-KServe? איך מחליטים?" },
      a: { en: "Count models, people and GPU spend. Few models and a small platform team: managed wins on time to value and fewer systems to operate, despite the instance markup and SDK lock-in. Many models, an existing strong K8s platform, multi-cloud or on-prem GPUs, or a big GPU bill where the markup hurts: self-hosted pays off. A common middle path is managed compute plus MLflow as the portable tracking/registry layer.", he: "סופרים models, אנשים והוצאות GPU. מעט models וצוות פלטפורמה קטן: המנוהל מנצח בזמן לערך ובפחות מערכות לתפעל, למרות תוספת המחיר והנעילה ל-SDK. הרבה models, פלטפורמת K8s חזקה שכבר קיימת, multi-cloud או GPUs ב-on-prem, או חשבון GPU גדול שבו התוספת כואבת: self-hosted משתלם. דרך ביניים נפוצה היא compute מנוהל ו-MLflow כשכבת tracking ו-registry ניידת." } }
  ],
  quiz: [
    { q: { en: "Why is an ML model's failure mode described as \"silent\"?", he: "למה אומרים שה-model של ML נכשל \"בשקט\"?" },
      options: [
        { en: "Models never throw exceptions in Python", he: "Models אף פעם לא זורקים exceptions ב-Python" },
        { en: "When inputs drift or a feature breaks, the model still returns confident answers with normal latency, just wrong ones", he: "כשה-inputs זזים או feature נשבר, ה-model עדיין מחזיר תשובות בטוחות עם latency רגיל, פשוט שגויות" },
        { en: "Model servers don't emit logs", he: "שרתי models לא מוציאים לוגים" },
        { en: "Because GPUs suppress errors", he: "כי GPUs מדכאים שגיאות" }
      ], answer: 1,
      explain: { en: "Nothing crashes. Infra dashboards stay green while prediction quality falls, so you need data, prediction and KPI monitoring.", he: "שום דבר לא קורס. דשבורדים של תשתית נשארים ירוקים בזמן שאיכות ה-predictions יורדת, ולכן צריך ניטור של דאטה, predictions ו-KPI." } },
    { q: { en: "In the MLflow registry, how should production serving reference a model?", he: "ב-registry של MLflow, איך ה-serving בפרודקשן צריך להפנות ל-model?" },
      options: [
        { en: "models:/fraud/latest", he: "models:/fraud/latest" },
        { en: "The S3 path of the run's artifact folder", he: "הנתיב ב-S3 של תיקיית ה-artifacts של ה-run" },
        { en: "models:/fraud@champion, an alias moved only after an evaluation gate", he: "models:/fraud@champion, alias שזז רק אחרי שער evaluation" },
        { en: "The notebook that trained it", he: "ה-notebook שאימן אותו" }
      ], answer: 2,
      explain: { en: "Aliases are mutable pointers to immutable versions. Promotion and rollback are alias moves; \"latest\" ships every registration.", he: "Aliases הם מצביעים שזזים לגרסאות immutable. קידום ו-rollback הם הזזת alias; \"latest\" מעלה כל רישום." } },
    { q: { en: "What distinguishes MLOps level 2 from level 1?", he: "מה מבדיל בין רמה 2 לרמה 1 של MLOps?" },
      options: [
        { en: "Level 2 uses GPUs", he: "ברמה 2 משתמשים ב-GPUs" },
        { en: "Level 2 adds CI/CD for the pipeline code itself, not just automated retraining", he: "רמה 2 מוסיפה CI/CD לקוד ה-pipeline עצמו, לא רק retraining אוטומטי" },
        { en: "Level 2 means models are retrained manually but deployed automatically", he: "ברמה 2 מאמנים ידנית אבל עושים deploy אוטומטי" },
        { en: "Level 2 removes the model registry", he: "רמה 2 מוותרת על ה-model registry" }
      ], answer: 1,
      explain: { en: "Level 1 automates continuous training; level 2 automates testing, building and deploying changes to the pipelines.", he: "רמה 1 ממכנת continuous training; רמה 2 ממכנת בדיקה, build ו-deploy של שינויים ב-pipelines." } },
    { q: { en: "Which pointer makes the data side of a training run reproducible?", he: "איזה מצביע הופך את צד הדאטה של ריצת training לשחזיר?" },
      options: [
        { en: "The table name and the date the job ran", he: "שם הטבלה והתאריך שבו ה-job רץ" },
        { en: "A lakeFS commit, Iceberg snapshot id or DVC content hash logged on the run", he: "Commit של lakeFS, snapshot id של Iceberg או hash של DVC שנרשם על ה-run" },
        { en: "The container image tag :latest", he: "ה-tag :latest של ה-image" },
        { en: "The random seed", he: "ה-random seed" }
      ], answer: 1,
      explain: { en: "Only an immutable snapshot identifier pins the bytes. A table name plus date still reads whatever the table holds today.", he: "רק מזהה snapshot שאי אפשר לשנות נועץ את ה-bytes. שם טבלה ותאריך עדיין קוראים את מה שיש בטבלה היום." } }
  ],
  related: ["mlops-training-pipelines", "mlops-serving-monitoring", "ai-llmops", "ai-finetune-vs-rag", "ai-gpu-clusters", "data-lakehouse-formats", "data-quality-observability"]
});

/* ------------------------------------------------------------------ */
INFRA.lessons.push({
  id: "mlops-training-pipelines",
  track: "ai",
  order: 21,
  icon: "🏭",
  level: 3,
  minutes: 16,
  title: { en: "Training Pipelines, Feature Stores and Data on Kubernetes", he: "תשתית האימון: training pipelines, feature stores ודאטה על Kubernetes" },
  tldr: {
    en: "A training platform is four problems: orchestrate the steps (KFP, Argo, Airflow), serve the same features to training and inference (a feature store with point-in-time joins), schedule distributed GPU jobs all-or-nothing and survive interruptions (Kueue + checkpoints), and feed the GPUs fast enough that they aren't idle waiting on S3.",
    he: "פלטפורמת training היא ארבע בעיות: לתזמר את השלבים (KFP, Argo, Airflow), להגיש את אותם features ל-training ול-inference (feature store עם point-in-time joins), לתזמן jobs מבוזרים של GPU בשיטת הכל-או-כלום ולשרוד הפרעות (Kueue ו-checkpoints), ולהזין את ה-GPUs מספיק מהר כדי שהם לא יעמדו ויחכו ל-S3."
  },
  intro: {
    en: `<p>The script that trains your fraud model works. It works on one person's laptop, when they remember to run it, with a query that they adjust by hand each time. Then the model grows and the script moves to a GPU node. It runs for eleven hours, the spot instance is taken away in the tenth, and everything starts again from zero. At the end of the month the GPU bill is the biggest line in the report, and nobody can say what it bought.</p>
<p>In this lesson you'll turn that script into something you can run every night without a person. You'll split it into steps, build a training set that doesn't cheat, run it on many GPUs, survive losing a machine, and keep those GPUs busy instead of waiting.</p>`,
    he: `<p>הסקריפט שמאמן את מודל ה-fraud שלך עובד. הוא עובד על לפטופ של אדם אחד, כשזוכרים להריץ אותו, עם query שמתקנים ביד בכל פעם. ואז המודל גדל והסקריפט עובר ל-node עם GPU. הוא רץ אחת עשרה שעות, ה-spot instance נלקח בשעה העשירית, והכל מתחיל מאפס. בסוף החודש חשבון ה-GPU הוא השורה הכי גדולה בדוח, ואף אחד לא יודע להגיד מה קיבלנו בתמורה.</p>
<p>בשיעור הזה תהפוך את הסקריפט הזה למשהו שאפשר להריץ כל לילה בלי בן אדם. תפצל אותו לשלבים, תבנה training set שלא מרמה, תריץ אותו על הרבה GPUs, תשרוד אובדן של מכונה, ותדאג שה-GPUs האלה יעבדו ולא יחכו.</p>`
  },
  analogy: {
    en: "Think of a commercial kitchen. The pipeline is the order ticket that moves from station to station. The feature store is the prep station: every cook gets onions chopped the same way, whether for tonight's service or for testing a new dish. Gang scheduling is the rule that you don't start a banquet until every burner is free. And data loading is the runner bringing ingredients: the best chef in the world stands idle if the runner is slow.",
    he: "תחשוב על מטבח של מסעדה. ה-pipeline הוא פתק ההזמנה שעובר מעמדה לעמדה. ה-feature store הוא עמדת ההכנות: כל טבח מקבל בצל קצוץ באותה צורה, גם לשירות של הערב וגם לניסוי של מנה חדשה. Gang scheduling הוא הכלל שלא מתחילים אירוע עד שכל הכיריים פנויות. וטעינת הדאטה היא הרץ שמביא מצרכים: השף הכי טוב בעולם עומד בטל אם הרץ איטי."
  },
  sections: [
    {
      h: { en: "From a script to a pipeline: choosing an orchestrator", he: "מסקריפט ל-pipeline: בחירת orchestrator" },
      body: {
        en: `<p>The first step is to cut the script into stages: build the dataset, train, evaluate, register. An <strong>orchestrator</strong> runs the stages in order, retries the ones that fail, passes results between them and keeps a history. The graph of stages is called a DAG (directed acyclic graph).</p>
<p>There are many orchestrators, and they differ mostly in who they were built for. As you read the table, ask which of them your company already runs:</p>
<table>
<tr><th>Orchestrator</th><th>Model</th><th>Strengths</th><th>Watch out</th></tr>
<tr><td><strong>Kubeflow Pipelines (KFP v2)</strong></td><td>Python DSL compiled to an IR YAML; each step is a container (Pod) on K8s</td><td>ML-native: typed artifacts, step caching, lineage in ML Metadata; the same spec runs on Google Cloud's managed Pipelines (formerly Vertex AI Pipelines)</td><td>Running full Kubeflow is heavy; you can install KFP standalone</td></tr>
<tr><td><strong>Argo Workflows</strong></td><td>K8s CRD, DAG or steps in YAML</td><td>Generic, very scalable, great for platform teams already on Argo CD</td><td>No ML concepts (artifacts are files); DS often dislike YAML</td></tr>
<tr><td><strong>Airflow</strong> (3.x)</td><td>Python DAGs, scheduler + workers; <code>KubernetesPodOperator</code> for heavy steps</td><td>Most teams already run it for ETL; one place for data + training schedules</td><td>Not built for passing large artifacts between tasks; use object storage paths</td></tr>
<tr><td><strong>SageMaker Pipelines</strong></td><td>Python SDK → JSON definition, managed</td><td>No infra, native steps for training, processing, register, condition</td><td>AWS only, debugging is slower</td></tr>
<tr><td><strong>Metaflow</strong></td><td>Python flow classes; <code>@kubernetes</code> / <code>@batch</code> decorators push steps to compute</td><td>The friendliest DS experience; versions every artifact automatically</td><td>Needs a scheduler underneath for production (Argo Workflows, Step Functions, Airflow)</td></tr>
</table>
<p>Here is our script as a KFP v2 pipeline. Look for three things: the four pieces are separate functions or calls, their inputs and outputs have types, and only one step asks for a GPU:</p>
<pre>from kfp import dsl, compiler

@dsl.component(base_image="registry.internal/ml/train:1.8@sha256:3f1c...")
def build_dataset(snapshot: str, out: dsl.Output[dsl.Dataset]):
    ...  # read lakefs://ml-data/&lt;snapshot&gt;, join features, write parquet to out.path

@dsl.component(base_image="registry.internal/ml/train:1.8@sha256:3f1c...")
def train(data: dsl.Input[dsl.Dataset], model: dsl.Output[dsl.Model], lr: float) -&gt; float:
    ...  # train, log to MLflow, return val_auc

@dsl.component(base_image="python:3.12-slim", packages_to_install=["mlflow==3.*"])
def register(model: dsl.Input[dsl.Model], auc: float, threshold: float):
    if auc &lt; threshold:
        raise RuntimeError(f"val_auc {auc} below gate {threshold}")
    ...  # register version, set @challenger

@dsl.pipeline(name="fraud-train")
def fraud_train(snapshot: str, lr: float = 0.05):
    ds = build_dataset(snapshot=snapshot)
    t = train(data=ds.outputs["out"], lr=lr)
    t.set_accelerator_type("nvidia.com/gpu").set_accelerator_limit(1)
    t.set_memory_limit("32G")
    register(model=t.outputs["model"], auc=t.outputs["Output"], threshold=0.92)

compiler.Compiler().compile(fraud_train, "fraud_train.yaml")</pre>
<p>Every component runs as a Pod of its own, and its outputs are saved in object storage. If you run it again with the same snapshot, unchanged steps come from the cache. And <code>register</code> is the gate: a model below the threshold raises an error, so it never gets into the registry.</p>
<blockquote>💡 Real world: pick the orchestrator your data team already runs, then add ML pieces around it. Two schedulers (one for ETL, one for training) means two places where "did yesterday's data land?" has to be answered.</blockquote>
<p>The first component says "join features" in a comment, as if it were simple. It's the easiest place to build a model that looks brilliant and fails in production.</p>`,
        he: `<p>הצעד הראשון הוא לחתוך את הסקריפט לשלבים: לבנות את ה-dataset, לאמן, להעריך, לרשום. <strong>Orchestrator</strong> מריץ את השלבים לפי הסדר, מנסה שוב את מי שנכשל, מעביר תוצאות ביניהם ושומר היסטוריה. הגרף של השלבים נקרא DAG (directed acyclic graph).</p>
<p>יש הרבה orchestrators, והם שונים בעיקר בשאלה בשביל מי הם נבנו. כשאתה קורא את הטבלה, שאל איזה מהם כבר רץ בחברה שלך:</p>
<table>
<tr><th>Orchestrator</th><th>מודל עבודה</th><th>חוזקות</th><th>שים לב</th></tr>
<tr><td><strong>Kubeflow Pipelines (KFP v2)</strong></td><td>DSL ב-Python שמתקמפל ל-YAML של IR; כל שלב הוא container (Pod) על K8s</td><td>מותאם ל-ML: artifacts עם טיפוסים, caching לשלבים, lineage ב-ML Metadata; אותו spec רץ גם על ה-Pipelines המנוהל של Google Cloud (לשעבר Vertex AI Pipelines)</td><td>להריץ Kubeflow מלא זה כבד; אפשר להתקין KFP לבד</td></tr>
<tr><td><strong>Argo Workflows</strong></td><td>CRD של K8s, DAG או steps ב-YAML</td><td>גנרי, סקיילבילי מאוד, מעולה לצוותי פלטפורמה שכבר עובדים עם Argo CD</td><td>אין מושגים של ML (artifacts הם קבצים); DS בדרך כלל לא אוהבים YAML</td></tr>
<tr><td><strong>Airflow</strong> (3.x)</td><td>DAGs ב-Python, scheduler ו-workers; <code>KubernetesPodOperator</code> לשלבים כבדים</td><td>לרוב הצוותים זה כבר רץ ל-ETL; מקום אחד ללוחות הזמנים של דאטה ושל training</td><td>לא נבנה להעברת artifacts גדולים בין tasks; תעביר נתיבים ב-object storage</td></tr>
<tr><td><strong>SageMaker Pipelines</strong></td><td>SDK של Python שמייצר הגדרת JSON, מנוהל</td><td>בלי תשתית, שלבים מובנים ל-training, processing, register ו-condition</td><td>רק AWS, דיבוג איטי יותר</td></tr>
<tr><td><strong>Metaflow</strong></td><td>מחלקות flow ב-Python; decorators כמו <code>@kubernetes</code> או <code>@batch</code> שולחים שלבים ל-compute</td><td>החוויה הכי ידידותית ל-DS; מנהל גרסה לכל artifact אוטומטית</td><td>בפרודקשן צריך scheduler מתחת (Argo Workflows, Step Functions, Airflow)</td></tr>
</table>
<p>הנה הסקריפט שלנו כ-pipeline של KFP v2. חפש שלושה דברים: החלקים הם פונקציות או קריאות נפרדות, ל-inputs ול-outputs שלהם יש טיפוסים, ורק שלב אחד מבקש GPU:</p>
<pre>from kfp import dsl, compiler

@dsl.component(base_image="registry.internal/ml/train:1.8@sha256:3f1c...")
def build_dataset(snapshot: str, out: dsl.Output[dsl.Dataset]):
    ...  # read lakefs://ml-data/&lt;snapshot&gt;, join features, write parquet to out.path

@dsl.component(base_image="registry.internal/ml/train:1.8@sha256:3f1c...")
def train(data: dsl.Input[dsl.Dataset], model: dsl.Output[dsl.Model], lr: float) -&gt; float:
    ...  # train, log to MLflow, return val_auc

@dsl.component(base_image="python:3.12-slim", packages_to_install=["mlflow==3.*"])
def register(model: dsl.Input[dsl.Model], auc: float, threshold: float):
    if auc &lt; threshold:
        raise RuntimeError(f"val_auc {auc} below gate {threshold}")
    ...  # register version, set @challenger

@dsl.pipeline(name="fraud-train")
def fraud_train(snapshot: str, lr: float = 0.05):
    ds = build_dataset(snapshot=snapshot)
    t = train(data=ds.outputs["out"], lr=lr)
    t.set_accelerator_type("nvidia.com/gpu").set_accelerator_limit(1)
    t.set_memory_limit("32G")
    register(model=t.outputs["model"], auc=t.outputs["Output"], threshold=0.92)

compiler.Compiler().compile(fraud_train, "fraud_train.yaml")</pre>
<p>כל component רץ ב-Pod משלו, וה-outputs שלו נשמרים ב-object storage. אם מריצים שוב עם אותו snapshot, שלבים שלא השתנו מגיעים מה-cache. ו-<code>register</code> הוא השער: מודל מתחת לסף זורק שגיאה, ולכן לא נכנס ל-registry.</p>
<blockquote>💡 Real world: תבחר את ה-orchestrator שצוות הדאטה כבר מריץ, ותוסיף סביבו את החלקים של ML. שני schedulers (אחד ל-ETL ואחד ל-training) זה שני מקומות שבהם צריך לענות על "הדאטה של אתמול הגיע?".</blockquote>
<p>ב-component הראשון כתוב בהערה "join features", כאילו זה פשוט. זה המקום הכי קל לבנות בו מודל שנראה מבריק ונכשל בפרודקשן.</p>`
      }
    },
    {
      h: { en: "Feature stores, and training data that doesn't see the future", he: "Feature stores, ודאטה ל-training שלא רואה את העתיד" },
      body: {
        en: `<p>A <em>feature</em> is one input of the model, for example "how many transactions did this user make in the last 7 days". You need it twice: for millions of past rows when you train, and for one user within milliseconds when you predict. A <strong>feature store</strong> gives it one definition and two ways to read it. Feast is the open-source reference, and SageMaker, Google Cloud and Databricks have managed ones. Compare the "Holds" row in the two columns:</p>
<table>
<tr><th></th><th>Offline store</th><th>Online store</th></tr>
<tr><td>Backed by</td><td>Warehouse / lake: BigQuery, Snowflake, Redshift, Spark, Parquet on S3</td><td>Key-value: Redis, DynamoDB, Bigtable, Postgres</td></tr>
<tr><td>Holds</td><td>Full history of every feature value with timestamps</td><td>Only the latest value per entity key</td></tr>
<tr><td>Used by</td><td>Training: build a dataset of millions of rows</td><td>Inference: fetch features for one user in a few ms</td></tr>
<tr><td>Filled by</td><td>Batch/stream pipelines</td><td><strong>Materialization</strong> from offline (or direct stream push)</td></tr>
</table>
<p>The offline store keeps history because of one idea, the <strong>point-in-time correct join</strong>. Take a training row that says "transaction at 2026-10-03 14:02, label = fraud". The features joined to it must have the values <em>as they were at 14:02</em>. If you join today's <code>user_txn_count_7d</code>, the count also includes what happened after that moment. Information from the future leaked into the training. The offline AUC looks amazing, and in production, where the future isn't available, the model collapses.</p>
<p>Feast's <code>get_historical_features</code> does this "as of" join for you. For each row it takes the latest value with a timestamp ≤ the event's timestamp (and within the TTL). Notice that the training call passes a timestamp and the serving call doesn't, while the feature names are the same:</p>
<pre>from feast import FeatureStore
store = FeatureStore(repo_path=".")

# Training: point-in-time join against the offline store
training_df = store.get_historical_features(
    entity_df=labels_df,     # columns: user_id, event_timestamp, label
    features=["user_stats:txn_count_7d", "user_stats:avg_amount_30d"],
).to_df()

# Serving: same feature names, latest values from the online store
feats = store.get_online_features(
    features=["user_stats:txn_count_7d", "user_stats:avg_amount_30d"],
    entity_rows=[{"user_id": 1842}],
).to_dict()</pre>
<p>The same names on both sides matter because of <strong>training/serving skew</strong>: any difference between what the model saw in training and what it sees in production. It can be other code that computes the feature, an online store that's out of date because the materialization job failed three days ago, a different treatment of nulls, or different units.</p>
<p>A feature store removes only the first cause. For the others you still need an alert on the freshness of the materialization, and a check that compares the distributions of the online features with the training set.</p>
<p>The dataset is right. Now the model is too big for one machine, and one machine was hard enough.</p>`,
        he: `<p><em>Feature</em> הוא קלט אחד של המודל, למשל "כמה עסקאות עשה המשתמש ב-7 הימים האחרונים". צריך אותו פעמיים: בשביל מיליוני שורות מהעבר כשמאמנים, ובשביל משתמש אחד תוך מילישניות כשעושים prediction. <strong>Feature store</strong> נותן לו הגדרה אחת ושתי דרכים לקרוא אותו. Feast הוא הייחוס בקוד פתוח, ול-SageMaker, ל-Google Cloud ול-Databricks יש מנוהלים. השווה את השורה "מה הוא מחזיק" בשתי העמודות:</p>
<table>
<tr><th></th><th>Offline store</th><th>Online store</th></tr>
<tr><td>מאחוריו</td><td>Warehouse או lake: BigQuery, Snowflake, Redshift, Spark, Parquet על S3</td><td>Key-value: Redis, DynamoDB, Bigtable, Postgres</td></tr>
<tr><td>מה הוא מחזיק</td><td>את כל ההיסטוריה של כל ערך feature עם timestamps</td><td>רק את הערך האחרון לכל entity key</td></tr>
<tr><td>מי משתמש</td><td>Training: בניית dataset של מיליוני שורות</td><td>Inference: שליפת features למשתמש אחד בכמה ms</td></tr>
<tr><td>איך מתמלא</td><td>Pipelines של batch או stream</td><td><strong>Materialization</strong> מה-offline (או push ישיר מ-stream)</td></tr>
</table>
<p>ה-offline store שומר היסטוריה בגלל רעיון אחד, <strong>point-in-time correct join</strong>. קח שורת training שאומרת "עסקה ב-2026-10-03 14:02, label = fraud". ל-features שמצורפים אליה חייבים להיות הערכים <em>כפי שהיו ב-14:02</em>. אם תצרף את <code>user_txn_count_7d</code> של היום, הספירה כוללת גם את מה שקרה אחרי אותו רגע. מידע מהעתיד דלף ל-training. ה-AUC ב-offline נראה מדהים, ובפרודקשן, איפה שאין גישה לעתיד, המודל קורס.</p>
<p>ה-<code>get_historical_features</code> של Feast עושה בשבילך את ה-join הזה, מסוג "as of". לכל שורה הוא לוקח את הערך האחרון עם timestamp שקטן או שווה ל-timestamp של האירוע (ובתוך ה-TTL). שים לב שהקריאה של ה-training מעבירה timestamp והקריאה של ה-serving לא, ושמות ה-features זהים:</p>
<pre>from feast import FeatureStore
store = FeatureStore(repo_path=".")

# Training: point-in-time join against the offline store
training_df = store.get_historical_features(
    entity_df=labels_df,     # columns: user_id, event_timestamp, label
    features=["user_stats:txn_count_7d", "user_stats:avg_amount_30d"],
).to_df()

# Serving: same feature names, latest values from the online store
feats = store.get_online_features(
    features=["user_stats:txn_count_7d", "user_stats:avg_amount_30d"],
    entity_rows=[{"user_id": 1842}],
).to_dict()</pre>
<p>השמות הזהים בשני הצדדים חשובים בגלל <strong>training/serving skew</strong>: כל הבדל בין מה שהמודל ראה ב-training לבין מה שהוא רואה בפרודקשן. זה יכול להיות קוד אחר שמחשב את ה-feature, online store לא מעודכן כי ה-job של ה-materialization נכשל לפני שלושה ימים, טיפול שונה ב-null, או יחידות שונות.</p>
<p>Feature store מעלים רק את הסיבה הראשונה. בשביל האחרות עדיין צריך התראה על ה-freshness של ה-materialization, ובדיקה שמשווה בין ההתפלגויות של ה-features ב-online לבין ה-training set.</p>
<p>ה-dataset נכון. עכשיו המודל גדול מדי למכונה אחת, וגם מכונה אחת הייתה מספיק קשה.</p>`
      }
    },
    {
      h: { en: "Many GPUs on Kubernetes, and surviving the loss of one", he: "הרבה GPUs על Kubernetes, ואיך שורדים אובדן של אחד" },
      body: {
        en: `<p>In distributed training, several Pods work on the same model and wait for each other at every step. Kubernetes doesn't know that by itself, so you add building blocks, and usually combine them:</p>
<ul>
<li><strong>The Kubeflow Training Operator</strong> (v1: <code>PyTorchJob</code>, <code>TFJob</code>, <code>MPIJob</code>) creates the master and worker Pods, and injects <code>MASTER_ADDR</code>, <code>WORLD_SIZE</code> and <code>RANK</code> so that they find each other. Its successor, <strong>Kubeflow Trainer v2</strong>, uses a single <code>TrainJob</code> with reusable <code>TrainingRuntime</code> templates (torchrun, DeepSpeed, MLX), so data scientists write less YAML. At the end of 2026 v2 is still alpha and its APIs may change, and v1 reaches end of life in June 2027. Plan the move, and pin the version.</li>
<li><strong>Ray on KubeRay</strong> (<code>RayCluster</code>, <code>RayJob</code>, <code>RayService</code>) is one Python framework for preprocessing (Ray Data), distributed training (Ray Train), tuning (Ray Tune) and serving. It's strong when CPU preprocessing has to feed GPU training.</li>
<li><strong>A queue with gang admission</strong>, such as <strong>Kueue</strong> or Volcano. A 16-GPU job that gets 12 GPUs holds them and waits forever, and two such jobs deadlock the cluster. Kueue admits a workload only when all of it fits in the quota. It also handles borrowing between teams and preemption (details in <a href="#/lesson/ai-gpu-clusters">GPU clusters</a>).</li>
</ul>
<p>This job uses the first and the third together. Find the label that puts it in the queue, and the arguments that let it continue after a failure:</p>
<pre>apiVersion: kubeflow.org/v1
kind: PyTorchJob
metadata:
  name: fraud-ddp
  namespace: team-risk
  labels:
    kueue.x-k8s.io/queue-name: risk-gpu        # Kueue LocalQueue: admitted all-or-nothing
spec:
  runPolicy:
    backoffLimit: 6                            # restart after node/spot loss
  pytorchReplicaSpecs:
    Worker:
      replicas: 4
      restartPolicy: OnFailure
      template:
        spec:
          containers:
          - name: pytorch
            image: registry.internal/ml/train:1.8@sha256:3f1c...
            args: ["--ckpt-dir", "s3://ml-ckpt/fraud-ddp/", "--resume", "latest"]
            resources:
              limits: { nvidia.com/gpu: 8 }
          tolerations:
          - { key: nvidia.com/gpu, operator: Exists, effect: NoSchedule }</pre>
<p>Four workers with 8 GPUs each make 32 GPUs, and Kueue admits all of them or none. When a machine disappears, <code>backoffLimit</code> allows another try, and <code>--resume latest</code> decides whether that try starts from hour ten or from zero.</p>
<p><strong>Checkpointing is your insurance against interruptions.</strong> Spot GPUs are commonly 60-90% cheaper, but the warning is short: 2 minutes on AWS, about 30 seconds on Azure, and up to 30 seconds by default on GCP (you can ask for up to 120 when you create the VM). So don't count on saving at the last moment. Save every N minutes to S3, and save everything that's needed to continue: the model, the optimizer state, the position of the data loader and the state of the random generator (RNG).</p>
<p>Two details decide whether it works. Write to a temporary key, and mark the checkpoint as "latest" only when it's complete, so that a half-written one is never loaded. And let the entrypoint resume by itself, without a person. As a rule of thumb, the interval should be much shorter than the mean time between interruptions, and the writing should take a small part of the interval (async or sharded checkpointing helps with large models). SageMaker managed spot training follows this pattern with <code>checkpoint_s3_uri</code> and <code>max_wait</code>.</p>
<p>The job now finishes. But it still takes eleven hours, and the GPU graph looks like the teeth of a saw.</p>`,
        he: `<p>ב-training מבוזר, כמה Pods עובדים על אותו מודל ומחכים זה לזה בכל step. Kubernetes לא יודע את זה לבד, אז מוסיפים אבני בניין, ובדרך כלל משלבים ביניהן:</p>
<ul>
<li><strong>Kubeflow Training Operator</strong> (v1: <code>PyTorchJob</code>, <code>TFJob</code>, <code>MPIJob</code>) יוצר את ה-Pods של ה-master וה-workers, ומזריק <code>MASTER_ADDR</code>, <code>WORLD_SIZE</code> ו-<code>RANK</code> כדי שימצאו זה את זה. היורש שלו, <strong>Kubeflow Trainer v2</strong>, משתמש ב-<code>TrainJob</code> אחד עם templates של <code>TrainingRuntime</code> לשימוש חוזר (torchrun, DeepSpeed, MLX), כך ש-data scientists כותבים פחות YAML. נכון לסוף 2026, v2 עדיין ב-alpha וה-APIs שלו עשויים להשתנות, ו-v1 מגיע לסוף החיים שלו ביוני 2027. תכנן את המעבר, ונעל את הגרסה.</li>
<li><strong>Ray על KubeRay</strong> (<code>RayCluster</code>, <code>RayJob</code>, <code>RayService</code>) הוא framework אחד ב-Python ל-preprocessing (Ray Data), training מבוזר (Ray Train), tuning (Ray Tune) ו-serving. הוא חזק כש-preprocessing על CPU צריך להזין training על GPU.</li>
<li><strong>תור עם admission של gang</strong>, כמו <strong>Kueue</strong> או Volcano. Job של 16 GPUs שמקבל 12 מחזיק אותם ומחכה לנצח, ושני jobs כאלה תוקעים את ה-cluster. Kueue מכניס workload רק כשכולו נכנס ב-quota. הוא מטפל גם בהשאלה בין צוותים וב-preemption (פרטים ב-<a href="#/lesson/ai-gpu-clusters">קלאסטרים של GPU</a>).</li>
</ul>
<p>ה-job הזה משתמש בראשון ובשלישי יחד. מצא את ה-label שמכניס אותו לתור, ואת הארגומנטים שמאפשרים לו להמשיך אחרי כשל:</p>
<pre>apiVersion: kubeflow.org/v1
kind: PyTorchJob
metadata:
  name: fraud-ddp
  namespace: team-risk
  labels:
    kueue.x-k8s.io/queue-name: risk-gpu        # Kueue LocalQueue: admitted all-or-nothing
spec:
  runPolicy:
    backoffLimit: 6                            # restart after node/spot loss
  pytorchReplicaSpecs:
    Worker:
      replicas: 4
      restartPolicy: OnFailure
      template:
        spec:
          containers:
          - name: pytorch
            image: registry.internal/ml/train:1.8@sha256:3f1c...
            args: ["--ckpt-dir", "s3://ml-ckpt/fraud-ddp/", "--resume", "latest"]
            resources:
              limits: { nvidia.com/gpu: 8 }
          tolerations:
          - { key: nvidia.com/gpu, operator: Exists, effect: NoSchedule }</pre>
<p>ארבעה workers עם 8 GPUs כל אחד הם 32 GPUs, ו-Kueue מכניס את כולם או אף אחד. כשמכונה נעלמת, <code>backoffLimit</code> מאפשר עוד ניסיון, ו-<code>--resume latest</code> קובע אם הניסיון הזה מתחיל מהשעה העשירית או מאפס.</p>
<p><strong>Checkpointing הוא הביטוח שלך נגד הפרעות.</strong> GPUs של spot זולים בדרך כלל ב-60-90%, אבל ההתראה קצרה: 2 דקות ב-AWS, בערך 30 שניות ב-Azure, ועד 30 שניות כברירת מחדל ב-GCP (אפשר לבקש עד 120 כשיוצרים את ה-VM). לכן לא בונים על שמירה ברגע האחרון. שומרים כל N דקות ל-S3, ושומרים את כל מה שצריך כדי להמשיך: המודל, ה-state של ה-optimizer, המיקום של ה-data loader וה-state של מחולל המספרים האקראיים (RNG).</p>
<p>שני פרטים קובעים אם זה עובד. כותבים ל-key זמני, ומסמנים את ה-checkpoint כ-"latest" רק כשהוא שלם, כדי שאף פעם לא ייטען אחד חצי כתוב. ונותנים ל-entrypoint לעשות resume לבד, בלי בן אדם. כלל אצבע: המרווח צריך להיות קצר בהרבה מהזמן הממוצע בין הפרעות, והכתיבה צריכה לקחת חלק קטן מהמרווח (checkpointing אסינכרוני או מפוצל עוזר במודלים גדולים). ב-SageMaker, managed spot training עובד לפי הדפוס הזה עם <code>checkpoint_s3_uri</code> ו-<code>max_wait</code>.</p>
<p>ה-job עכשיו מסתיים. אבל הוא עדיין לוקח אחת עשרה שעות, וגרף ה-GPU נראה כמו שיניים של מסור.</p>`
      }
    },
    {
      h: { en: "Slow training? Check whether the GPUs are waiting for data", he: "ה-training איטי? בודקים אם ה-GPUs מחכים לדאטה" },
      body: {
        en: `<p>A common and expensive bug looks like this: <code>nvidia-smi</code> shows GPU utilization jumping between 0% and 100%, with an average of 35%. The GPU finishes a batch, and then waits for the next one. Eight GPUs at full speed on images can consume several GB/s, and a simple loader that sends one S3 GET for every small file gets nowhere near that.</p>
<p>So first find out whether this is your problem. Replace the real loader with a synthetic dataset in memory, and compare the time of a step. If the synthetic one is 2x faster, the bottleneck is the input, and a bigger GPU will only wait faster. Then look for your cause in this table:</p>
<table>
<tr><th>Cause</th><th>Fix</th></tr>
<tr><td>Millions of small files, one GET each (tens of ms of latency per request)</td><td>Pack into shards of ~100 MB-1 GB (WebDataset tar, Parquet, TFRecord, MosaicML MDS) and read sequentially</td></tr>
<tr><td>S3 request rate limits: 5,500 GET/s per prefix</td><td>Spread objects across prefixes; larger objects = fewer requests</td></tr>
<tr><td>CPU-bound decoding/augmentation</td><td>More <code>DataLoader</code> workers (<code>num_workers</code>), <code>pin_memory=True</code>, GPU decoding (NVIDIA DALI), or preprocess once offline</td></tr>
<tr><td>Every epoch re-downloads the dataset</td><td>Cache on local NVMe (instance store) after epoch 1, or use a shared file system</td></tr>
<tr><td>Many nodes reading the same data</td><td><strong>FSx for Lustre</strong> linked to the S3 bucket (lazy-loads objects, hundreds of GB/s aggregate; persistent throughput tiers of 125-1000 MB/s per TiB), or Mountpoint for S3 / its CSI driver for simple sequential reads</td></tr>
</table>
<p>Start from the top, because packing small files into shards often makes the other fixes unnecessary. Caching and FSx help when the same data is read many times, by many epochs or many nodes.</p>
<blockquote>⚠️ Production tip: watch <code>DCGM_FI_PROF_GR_ENGINE_ACTIVE</code> (or <code>DCGM_FI_DEV_GPU_UTIL</code>) from dcgm-exporter per job. A training job averaging under 50% is a data-loading ticket, not a "need more GPUs" ticket.</blockquote>
<p>A GPU at 35% is waste that you can see in a graph. There's a bigger kind, and it doesn't appear in any training job.</p>`,
        he: `<p>באג נפוץ ויקר נראה ככה: <code>nvidia-smi</code> מראה GPU utilization שקופץ בין 0% ל-100%, ובממוצע 35%. ה-GPU גומר batch, ואז מחכה לבא. שמונה GPUs במהירות מלאה על תמונות יכולים לצרוך כמה GB בשנייה, ו-loader פשוט ששולח GET אחד ל-S3 על כל קובץ קטן לא מתקרב לזה.</p>
<p>אז קודם מגלים אם זו הבעיה שלך. מחליפים את ה-loader האמיתי ב-dataset סינתטי בזיכרון, ומשווים את זמן ה-step. אם הסינתטי מהיר פי 2, צוואר הבקבוק הוא ה-input, ו-GPU גדול יותר רק יחכה מהר יותר. אחר כך מחפשים את הסיבה שלך בטבלה הזו:</p>
<table>
<tr><th>סיבה</th><th>פתרון</th></tr>
<tr><td>מיליוני קבצים קטנים, GET לכל אחד (עשרות ms של latency לבקשה)</td><td>לארוז ל-shards של בערך 100 MB עד 1 GB (tar של WebDataset, Parquet, TFRecord, MDS של MosaicML) ולקרוא ברצף</td></tr>
<tr><td>מגבלות קצב בקשות ב-S3: 5,500 GET בשנייה לכל prefix</td><td>לפזר objects על כמה prefixes; objects גדולים יותר = פחות בקשות</td></tr>
<tr><td>Decoding או augmentation שחסומים על CPU</td><td>יותר workers ל-<code>DataLoader</code> (<code>num_workers</code>), <code>pin_memory=True</code>, decoding על GPU (NVIDIA DALI), או preprocessing חד-פעמי מראש</td></tr>
<tr><td>כל epoch מוריד את ה-dataset מחדש</td><td>Cache על NVMe מקומי (instance store) אחרי ה-epoch הראשון, או file system משותף</td></tr>
<tr><td>הרבה nodes קוראים את אותו דאטה</td><td><strong>FSx for Lustre</strong> מקושר ל-bucket ב-S3 (טוען objects בעצלות, מאות GB בשנייה במצטבר; tiers של throughput ב-persistent בין 125 ל-1000 MB בשנייה לכל TiB), או Mountpoint for S3 וה-CSI driver שלו לקריאות רציפות פשוטות</td></tr>
</table>
<p>מתחילים מלמעלה, כי אריזה של קבצים קטנים ל-shards הרבה פעמים מייתרת את שאר הפתרונות. Cache ו-FSx עוזרים כשאותו דאטה נקרא הרבה פעמים, על ידי הרבה epochs או הרבה nodes.</p>
<blockquote>⚠️ Production tip: תעקוב אחרי <code>DCGM_FI_PROF_GR_ENGINE_ACTIVE</code> (או <code>DCGM_FI_DEV_GPU_UTIL</code>) מ-dcgm-exporter לכל job. Job של training שממוצע מתחת ל-50% הוא ticket של טעינת דאטה, לא ticket של "צריך עוד GPUs".</blockquote>
<p>GPU על 35% הוא בזבוז שרואים בגרף. יש סוג גדול יותר, והוא לא מופיע באף job של training.</p>`
      }
    },
    {
      h: { en: "The GPU bill: idle cards first, then spot and quotas", he: "חשבון ה-GPU: קודם הבטלים, אחר כך spot ו-quotas" },
      body: {
        en: `<p>GPUs are usually the biggest line in the bill of an ML platform. These are the things you can do about it, in order of impact:</p>
<ol>
<li><strong>Free the idle GPUs.</strong> The largest waste is notebooks and dev Pods that hold a GPU at 0% for days. Close idle Jupyter kernels (for example after 1-2 hours), alert on any Pod whose GPU is under 5% for 2+ hours, and give development work a part of a GPU (MIG slices or time-slicing).</li>
<li><strong>Use spot for training</strong>, and on-demand or reserved for serving. Only with automatic resume. Mix instance types and AZs, so that fewer machines disappear at the same time.</li>
<li><strong>Give each team a quota</strong>, with nominal quotas and borrowing in Kueue's <code>ClusterQueue</code>. A team has a guaranteed share and can borrow what's free, and preemption returns it when the owner needs it.</li>
<li><strong>Choose the right size.</strong> A small tabular model doesn't need a node with 8 GPUs, and many gradient-boosting jobs are CPU jobs.</li>
<li><strong>Cache pipeline steps</strong> (KFP caching), so that a failure in step 5 doesn't repeat steps 1-4.</li>
<li><strong>Show the cost.</strong> Label every Pod with a team and a project, and publish a weekly report of GPU hours per team. Seeing the number is enough to change behaviour.</li>
</ol>
<p>The first item can start today, with a single query. It looks for a GPU that has something in its memory and has done almost nothing for two hours:</p>
<pre># Prometheus: GPUs allocated but basically idle for 2 hours (dcgm-exporter)
avg_over_time(DCGM_FI_DEV_GPU_UTIL[2h]) &lt; 5
  and on (Hostname, gpu) DCGM_FI_DEV_FB_USED &gt; 0</pre>
<p>The second line is what makes it useful. A free GPU is also at 0%, and that's fine. A GPU with a model loaded in its memory and no work belongs to somebody who went home.</p>
<p>Now run the story again. The pipeline starts at night from a data snapshot, the features are as they were at the moment of each event, and 32 GPUs enter together. When a spot machine is taken in the tenth hour, the job returns to a checkpoint from a few minutes earlier. At the end of the month, the report says which team used which hours.</p>
<p>What to remember: stages in a DAG, features as of the event, GPUs as a gang, and data that arrives fast enough. The new version is now in the registry as <code>@challenger</code>. How it reaches users safely is the subject of <a href="#/lesson/mlops-serving-monitoring">serving and monitoring models</a>, and more about cheap machines that disappear is in <a href="#/lesson/cloud-spot-instances">spot instances</a>.</p>`,
        he: `<p>GPUs הם בדרך כלל השורה הכי גדולה בחשבון של פלטפורמת ML. אלה הדברים שאפשר לעשות, לפי סדר ההשפעה:</p>
<ol>
<li><strong>משחררים GPUs בטלים.</strong> הבזבוז הכי גדול הוא notebooks ו-Pods של dev שמחזיקים GPU על 0% במשך ימים. סוגרים kernels בטלים של Jupyter (למשל אחרי שעה-שעתיים), מתריעים על כל Pod שה-GPU שלו מתחת ל-5% במשך שעתיים ומעלה, ונותנים לעבודת פיתוח חלק מ-GPU (פרוסות MIG או time-slicing).</li>
<li><strong>משתמשים ב-spot ל-training</strong>, וב-on-demand או reserved ל-serving. רק עם resume אוטומטי. מערבבים instance types ו-AZs, כדי שפחות מכונות ייעלמו באותו זמן.</li>
<li><strong>נותנים לכל צוות quota</strong>, עם nominal quotas והשאלה ב-<code>ClusterQueue</code> של Kueue. לצוות יש נתח מובטח והוא יכול לשאול את מה שפנוי, ו-preemption מחזיר את זה כשהבעלים צריך.</li>
<li><strong>בוחרים את הגודל הנכון.</strong> מודל טבלאי קטן לא צריך node של 8 GPUs, והרבה jobs של gradient boosting הם בכלל jobs של CPU.</li>
<li><strong>עושים cache לשלבי pipeline</strong> (ה-caching של KFP), כדי שכשל בשלב 5 לא יחזור על שלבים 1 עד 4.</li>
<li><strong>מראים את העלות.</strong> מתייגים כל Pod עם צוות ופרויקט, ומפרסמים דוח שבועי של שעות GPU לכל צוות. מספיק לראות את המספר כדי לשנות התנהגות.</li>
</ol>
<p>את הסעיף הראשון אפשר להתחיל היום, עם שאילתה אחת. היא מחפשת GPU שיש משהו בזיכרון שלו ושכמעט לא עשה כלום במשך שעתיים:</p>
<pre># Prometheus: GPUs allocated but basically idle for 2 hours (dcgm-exporter)
avg_over_time(DCGM_FI_DEV_GPU_UTIL[2h]) &lt; 5
  and on (Hostname, gpu) DCGM_FI_DEV_FB_USED &gt; 0</pre>
<p>השורה השנייה היא מה שהופך אותה לשימושית. גם GPU פנוי נמצא על 0%, וזה בסדר. GPU עם מודל טעון בזיכרון ובלי עבודה שייך למישהו שהלך הביתה.</p>
<p>עכשיו הרץ שוב את הסיפור. ה-pipeline מתחיל בלילה מ-snapshot של הדאטה, ה-features הם כפי שהיו ברגע של כל אירוע, ו-32 GPUs נכנסים יחד. כשמכונת spot נלקחת בשעה העשירית, ה-job חוזר ל-checkpoint מלפני כמה דקות. ובסוף החודש הדוח אומר איזה צוות השתמש באילו שעות.</p>
<p>מה לזכור: שלבים ב-DAG, features נכונים לרגע האירוע, GPUs שנכנסים כ-gang, ודאטה שמגיע מספיק מהר. הגרסה החדשה נמצאת עכשיו ב-registry בתור <code>@challenger</code>. איך היא מגיעה למשתמשים בבטחה זה הנושא של <a href="#/lesson/mlops-serving-monitoring">serving וניטור של מודלים</a>, ועוד על מכונות זולות שנעלמות תמצא ב-<a href="#/lesson/cloud-spot-instances">spot instances</a>.</p>`
      }
    }
  ],
  diagram: `  Airflow/KFP DAG:  snapshot -> build_dataset -> train (PyTorchJob) -> evaluate -> register @challenger
                                   |                  |
                  Feast offline (point-in-time)    Kueue: admit 4x8 GPUs all-or-nothing
                                                      |
                     S3 shards -> FSx/NVMe cache -> GPUs     checkpoint -> s3://ml-ckpt (every N min)
  Feast online (Redis) <- materialize <- offline store         spot interruption -> requeue -> resume`,
  handsOn: [
    { cmd: "kfp run create --experiment-name fraud --package-file fraud_train.yaml snapshot=a1b2c3 lr=0.05",
      what: { en: "Submit the compiled KFP v2 pipeline with parameters. Re-run with the same snapshot and watch unchanged steps come back from cache.", he: "שולח את ה-pipeline המקומפל של KFP v2 עם פרמטרים. תריץ שוב עם אותו snapshot ותראה שלבים שלא השתנו חוזרים מה-cache." } },
    { cmd: "feast apply && feast materialize-incremental $(date -u +%Y-%m-%dT%H:%M:%S)",
      what: { en: "Register feature definitions, then load the latest feature values from the offline store into the online store. If this job stops running, serving silently uses stale features.", he: "רושם את הגדרות ה-features, ואז טוען את הערכים האחרונים מה-offline store ל-online store. אם ה-job הזה מפסיק לרוץ, ה-serving משתמש בשקט ב-features ישנים." } },
    { cmd: "kubectl get workloads -n team-risk && kubectl get clusterqueue risk-gpu-cq -o jsonpath='{.status.flavorsUsage}'",
      what: { en: "See which training jobs Kueue admitted or left pending and how much of the team's GPU quota is in use (including borrowed capacity).", he: "רואה אילו jobs של training ה-Kueue הכניס ואילו נשארו pending, וכמה מה-quota של GPU של הצוות בשימוש (כולל קיבולת מושאלת)." } },
    { cmd: "kubectl exec -n team-risk fraud-ddp-worker-0 -- nvidia-smi dmon -s u -c 30",
      what: { en: "Sample SM utilization for 30 seconds. A saw-tooth between 0 and 100 means the GPU is waiting on the data loader, not compute-bound.", he: "דוגם את ניצולת ה-SM במשך 30 שניות. שיני מסור בין 0 ל-100 אומרות שה-GPU מחכה ל-data loader ולא חסום על compute." } },
    { cmd: "aws sagemaker describe-training-job --training-job-name fraud-2026-11-17 --query '{s:TrainingJobStatus,billable:BillableTimeInSeconds,total:TrainingTimeInSeconds}'",
      what: { en: "For SageMaker managed spot training, compare billable vs total seconds to see the actual spot savings for the job.", he: "ב-managed spot training של SageMaker, משווה בין השניות שחויבו לסך השניות כדי לראות כמה ה-spot חסך בפועל ל-job." } }
  ],
  mnemonic: {
    en: "\"Orchestrate, As-of, Gang, Feed\": steps in a DAG, features joined as-of the event, GPUs admitted as a gang, and data fed fast enough to keep them busy.",
    he: "\"לתזמר, as-of, gang, להזין\": שלבים ב-DAG, features שמצורפים נכון לרגע האירוע, GPUs שנכנסים כ-gang, ודאטה שמוזן מספיק מהר כדי שיהיו עסוקים."
  },
  pitfalls: [
    { en: "Joining features by entity key only, without the event timestamp. Future values leak into training, offline metrics look great, production underperforms. Always build training sets with a point-in-time (as-of) join.", he: "Join ל-features רק לפי ה-entity key, בלי ה-timestamp של האירוע. ערכים מהעתיד דולפים ל-training, המטריקות ב-offline נראות מעולה, והפרודקשן מאכזב. תמיד תבנה training sets עם join מסוג point-in-time (as-of)." },
    { en: "Running distributed jobs without gang admission. Two half-scheduled 16-GPU jobs each hold 12 GPUs and wait forever. Put training behind Kueue or Volcano.", he: "להריץ jobs מבוזרים בלי admission של gang. שני jobs של 16 GPUs שתוזמנו חלקית מחזיקים כל אחד 12 GPUs ומחכים לנצח. תשים את ה-training מאחורי Kueue או Volcano." },
    { en: "Using spot for training without tested resume. The job restarts from step 0 after every interruption and costs more than on-demand. Test resume by killing a worker on purpose.", he: "להשתמש ב-spot ל-training בלי resume שנבדק. ה-job מתחיל מ-step 0 אחרי כל הפרעה ועולה יותר מ-on-demand. תבדוק resume ע\"י הריגה מכוונת של worker." },
    { en: "Buying bigger GPUs for a job that is input-bound. If utilization saw-tooths, fix sharding, workers and caching first.", he: "לקנות GPUs גדולים יותר ל-job שחסום על input. אם הניצולת נראית כמו שיני מסור, קודם תתקן sharding, workers ו-caching." }
  ],
  interview: [
    { q: { en: "What is a point-in-time correct join, and what happens without it?", he: "מה זה point-in-time correct join, ומה קורה בלעדיו?" },
      a: { en: "For each labeled event (entity, timestamp) you join the feature values that were valid at that timestamp: the latest value with ts ≤ event ts, within a TTL. Without it you join current values, which include information from after the event (label leakage). Offline metrics are inflated, the model learns signals that don't exist at prediction time, and it underperforms in production. Feature stores do this as-of join in get_historical_features; in SQL it's a window/ASOF JOIN.", he: "לכל אירוע עם label (entity ו-timestamp) מצרפים את ערכי ה-features שהיו בתוקף באותו רגע: הערך האחרון עם ts קטן או שווה ל-ts של האירוע, בתוך TTL. בלי זה מצרפים ערכים עכשוויים שכוללים מידע מאחרי האירוע (label leakage). המטריקות ב-offline מנופחות, ה-model לומד סיגנלים שלא קיימים בזמן ה-prediction, והוא מאכזב בפרודקשן. Feature stores עושים את ה-as-of join הזה ב-get_historical_features; ב-SQL זה window או ASOF JOIN." } },
    { q: { en: "Your 32-GPU training jobs on spot keep restarting and never finish. What do you change?", he: "ה-jobs של 32 GPUs שרצים על spot כל הזמן מתאתחלים ולא מסתיימים. מה אתה משנה?" },
      a: { en: "First, measure: interruption rate per instance type/AZ vs checkpoint interval. Make checkpoints frequent (e.g. every 10-20 minutes), atomic and auto-resumed, including optimizer and data-loader state. Diversify instance types and AZs, and handle the interruption notice to flush a final checkpoint. With 32 GPUs any single loss kills the whole step, so the effective interruption rate is roughly the per-node rate times the node count; if it stays too high, move the big runs to on-demand or reserved capacity (capacity blocks) and keep spot for smaller jobs and sweeps.", he: "קודם כל למדוד: קצב ההפרעות לכל instance type ו-AZ מול המרווח בין checkpoints. להפוך את ה-checkpoints לתכופים (למשל כל 10-20 דקות), אטומיים ועם resume אוטומטי, כולל ה-state של ה-optimizer וה-data loader. לגוון instance types ו-AZs, ולטפל בהתראת ה-interruption כדי לכתוב checkpoint אחרון. עם 32 GPUs כל אובדן של node אחד הורג את כל ה-step, אז קצב ההפרעות האפקטיבי הוא בערך הקצב לכל node כפול מספר ה-nodes. אם הוא עדיין גבוה מדי, להעביר את הריצות הגדולות ל-on-demand או לקיבולת שמורה (capacity blocks), ולהשאיר spot ל-jobs קטנים ול-sweeps." } },
    { q: { en: "GPU utilization on training is 35%. Walk through your diagnosis.", he: "ניצולת ה-GPU ב-training היא 35%. תעבור על האבחון שלך." },
      a: { en: "Check the pattern with nvidia-smi dmon or DCGM: saw-tooth means input stalls. Run the step with synthetic in-memory data; if it's much faster, it's the input pipeline. Then: are files small (pack into shards), is the loader CPU-bound (more num_workers, pin_memory, DALI, offline preprocessing), are we re-reading S3 every epoch (local NVMe cache, FSx for Lustre)? If synthetic is also slow, look at batch size, mixed precision and, for multi-node, NCCL communication.", he: "בודקים את הדפוס עם nvidia-smi dmon או DCGM: שיני מסור אומרות עצירות על input. מריצים את ה-step עם דאטה סינתטי בזיכרון; אם זה מהיר בהרבה, הבעיה ב-pipeline של ה-input. ואז: האם הקבצים קטנים (לארוז ל-shards), האם ה-loader חסום על CPU (עוד num_workers, pin_memory, DALI, preprocessing מראש), האם קוראים מ-S3 מחדש בכל epoch (cache על NVMe מקומי, FSx for Lustre)? אם גם הסינתטי איטי, בודקים batch size, mixed precision, ובריצה על כמה nodes גם את התקשורת של NCCL." } }
  ],
  quiz: [
    { q: { en: "What does the online store of a feature store hold?", he: "מה מחזיק ה-online store של feature store?" },
      options: [
        { en: "The full history of every feature value", he: "את כל ההיסטוריה של כל ערך feature" },
        { en: "The latest feature values per entity key, for low-latency lookups at inference", he: "את ערכי ה-features האחרונים לכל entity key, לשליפה מהירה בזמן inference" },
        { en: "Model weights", he: "את המשקולות של ה-model" },
        { en: "Training labels", he: "את ה-labels של ה-training" }
      ], answer: 1,
      explain: { en: "Offline keeps history for point-in-time training sets; online keeps the latest value in a KV store (Redis, DynamoDB) for millisecond reads.", he: "ה-offline שומר היסטוריה בשביל training sets נכונים לנקודת זמן; ה-online שומר את הערך האחרון ב-KV store (Redis, DynamoDB) לקריאות של מילישניות." } },
    { q: { en: "Why do distributed training jobs need gang scheduling?", he: "למה jobs של training מבוזר צריכים gang scheduling?" },
      options: [
        { en: "To make each Pod start faster", he: "כדי שכל Pod יעלה מהר יותר" },
        { en: "Because partially placed jobs hold GPUs while waiting for the rest, which can deadlock the cluster", he: "כי jobs שמוקמו חלקית מחזיקים GPUs בזמן שהם מחכים לשאר, וזה יכול לתקוע את ה-cluster" },
        { en: "To spread Pods across AZs", he: "כדי לפזר Pods על AZs" },
        { en: "It is required by NCCL", he: "כי NCCL דורש את זה" }
      ], answer: 1,
      explain: { en: "All-or-nothing admission (Kueue, Volcano) prevents two jobs each holding part of what they need and waiting forever.", he: "Admission של הכל-או-כלום (Kueue, Volcano) מונע מצב ששני jobs מחזיקים כל אחד חלק ממה שהם צריכים ומחכים לנצח." } },
    { q: { en: "GPU utilization saw-tooths between 0% and 100%, averaging 35%. Training with synthetic in-memory data is 2x faster. What's the bottleneck?", he: "ניצולת ה-GPU קופצת בין 0% ל-100%, ובממוצע 35%. Training עם דאטה סינתטי בזיכרון מהיר פי 2. מה צוואר הבקבוק?" },
      options: [
        { en: "The GPU is too small", he: "ה-GPU קטן מדי" },
        { en: "NCCL bandwidth", he: "רוחב הפס של NCCL" },
        { en: "The input pipeline: small files, CPU decoding or repeated S3 reads", he: "ה-pipeline של ה-input: קבצים קטנים, decoding על CPU או קריאות חוזרות מ-S3" },
        { en: "The learning rate", he: "ה-learning rate" }
      ], answer: 2,
      explain: { en: "Synthetic data removes I/O from the equation. Fix sharding, loader workers and caching (NVMe, FSx for Lustre) before buying GPUs.", he: "דאטה סינתטי מוציא את ה-I/O מהמשוואה. תתקן sharding, workers של ה-loader ו-caching (NVMe, FSx for Lustre) לפני שקונים GPUs." } },
    { q: { en: "What must a training checkpoint include to resume correctly after a spot interruption?", he: "מה checkpoint של training חייב לכלול כדי לחזור נכון אחרי interruption של spot?" },
      options: [
        { en: "Only the model weights", he: "רק את המשקולות של ה-model" },
        { en: "Model weights, optimizer state, data loader position and RNG state, written atomically", he: "משקולות ה-model, ה-state של ה-optimizer, המיקום של ה-data loader וה-state של ה-RNG, שנכתבים בצורה אטומית" },
        { en: "The container image", he: "את ה-image של ה-container" },
        { en: "The Kubernetes Pod spec", he: "את ה-spec של ה-Pod ב-Kubernetes" }
      ], answer: 1,
      explain: { en: "Without optimizer and loader state, resumed training changes trajectory or repeats data; without atomic writes a half-written file can become \"latest\".", he: "בלי ה-state של ה-optimizer וה-loader, ה-training שחוזר משנה מסלול או חוזר על דאטה; בלי כתיבה אטומית קובץ חצי כתוב יכול להפוך ל-\"latest\"." } }
  ],
  related: ["mlops-lifecycle", "mlops-serving-monitoring", "ai-gpu-clusters", "k8s-gpu-inference", "cloud-spot-instances", "k8s-jobs-cronjobs", "s3-deep"]
});

/* ------------------------------------------------------------------ */
INFRA.lessons.push({
  id: "mlops-serving-monitoring",
  track: "ai",
  order: 22,
  icon: "📈",
  level: 3,
  minutes: 16,
  title: { en: "Model Serving, Rollouts and Drift Monitoring", he: "Model serving, rollouts וניטור drift" },
  tldr: {
    en: "Pick the inference mode first (online, batch, streaming), then the runtime (KServe, Triton, SageMaker endpoints). Roll models out like risky code, but judge them on prediction quality and business KPIs, not only errors. Then monitor what infra dashboards can't see: input drift, prediction drift and training/serving skew, because ground truth often arrives weeks late.",
    he: "קודם בוחרים את סוג ה-inference (online, batch, streaming), ואז את ה-runtime (KServe, Triton, endpoints של SageMaker). עושים rollout ל-models כמו לקוד מסוכן, אבל שופטים אותם לפי איכות ה-predictions ו-KPIs עסקיים, לא רק לפי שגיאות. ואז מנטרים את מה שדשבורדים של תשתית לא רואים: drift ב-inputs, drift ב-predictions ו-training/serving skew, כי ה-ground truth מגיע לעתים קרובות באיחור של שבועות."
  },
  intro: {
    en: `<p>Version 15 of the fraud model beat version 14 in every offline test. You deploy it on Tuesday like any other service: rolling update, readiness probe, green dashboard. On Thursday the product manager asks why so many good customers are being declined. Latency is 40 ms, the error rate is zero, and the model is refusing 9% of the transactions instead of 2%.</p>
<p>Serving a model looks like serving an API, until you ask what "healthy" means. In this lesson you'll choose how to serve a model and what to scale it on, release a new version without betting the business on it, and build the monitoring that notices such a change on Tuesday evening, months before the real labels arrive.</p>`,
    he: `<p>גרסה 15 של מודל ה-fraud ניצחה את גרסה 14 בכל בדיקת offline. אתה עושה לה deploy ביום שלישי כמו לכל service: rolling update, readiness probe, dashboard ירוק. ביום חמישי מנהל המוצר שואל למה כל כך הרבה לקוחות טובים מקבלים סירוב. ה-latency הוא 40 ms, אחוז השגיאות אפס, והמודל דוחה 9% מהעסקאות במקום 2%.</p>
<p>להגיש מודל נראה כמו להגיש API, עד ששואלים מה זה "בריא". בשיעור הזה תבחר איך להגיש מודל ולפי מה לעשות לו scaling, תשחרר גרסה חדשה בלי להמר על העסק, ותבנה את הניטור ששם לב לשינוי כזה כבר ביום שלישי בערב, חודשים לפני שה-labels האמיתיים מגיעים.</p>`
  },
  analogy: {
    en: "A model in production is a weather forecaster hired last year. He still shows up on time and talks confidently (latency and uptime are fine), but the climate has shifted and his forecasts are slowly getting worse. You won't know for sure until the actual weather comes in, so meanwhile you watch whether the inputs he sees and the forecasts he makes look different from when you hired him.",
    he: "Model בפרודקשן הוא חזאי שגייסת בשנה שעברה. הוא עדיין מגיע בזמן ומדבר בביטחון (ה-latency וה-uptime בסדר), אבל האקלים השתנה והתחזיות שלו מידרדרות לאט. לא תדע בוודאות עד שמזג האוויר האמיתי יגיע, אז בינתיים אתה בודק אם הנתונים שהוא רואה והתחזיות שהוא נותן נראים שונה מאשר כשגייסת אותו."
  },
  sections: [
    {
      h: { en: "When is the prediction needed? Online, batch or streaming", he: "מתי צריך את ה-prediction? Online, batch או streaming" },
      body: {
        en: `<p>Before you choose a server, ask when somebody needs the answer. There are three ways to serve a model, and they differ in what starts the prediction. Read the "Latency budget" row first, since it decides most of the others:</p>
<table>
<tr><th></th><th>Online (real-time)</th><th>Batch</th><th>Streaming</th></tr>
<tr><td>Trigger</td><td>Request/response (REST/gRPC)</td><td>Schedule over a whole table</td><td>Each event on Kafka/Kinesis</td></tr>
<tr><td>Latency budget</td><td>Tens of ms (p99), inside a user request</td><td>Hours; only the job deadline matters</td><td>Seconds</td></tr>
<tr><td>Example</td><td>Fraud score at checkout, ranking</td><td>Nightly churn scores to CRM, demand forecast</td><td>Anomaly detection on telemetry, real-time features + score</td></tr>
<tr><td>Infra</td><td>Always-on replicas, autoscaling, online feature store</td><td>Spark/Ray job or SageMaker batch transform, writes to a table</td><td>Flink/Kafka Streams consumer calling the model in-process or via RPC</td></tr>
<tr><td>Cost profile</td><td>Pay for idle headroom</td><td>Cheapest per prediction; spot-friendly</td><td>Always-on consumers</td></tr>
</table>
<p>Teams often choose online because it sounds modern. The better rule, also in an interview, is this: <strong>if the prediction can be computed before it's needed, do it in batch</strong>, and serve it from a key-value lookup. A nightly batch of 20M scores on spot is far cheaper and simpler than an online endpoint with 99.95% availability. Go online only when the input exists only at the time of the request, like the content of the cart or the amount of the transaction.</p>
<p>Our fraud model needs that amount, so it has to be online, in the middle of the checkout. What do you run it on?</p>`,
        he: `<p>לפני שבוחרים שרת, שואלים מתי מישהו צריך את התשובה. יש שלוש דרכים להגיש מודל, והן שונות במה שמפעיל את ה-prediction. קרא קודם את השורה "תקציב latency", כי היא קובעת את רוב האחרות:</p>
<table>
<tr><th></th><th>Online (real-time)</th><th>Batch</th><th>Streaming</th></tr>
<tr><td>טריגר</td><td>Request/response (REST או gRPC)</td><td>לוח זמנים על טבלה שלמה</td><td>כל אירוע ב-Kafka או Kinesis</td></tr>
<tr><td>תקציב latency</td><td>עשרות ms (p99), בתוך בקשה של משתמש</td><td>שעות; חשוב רק ה-deadline של ה-job</td><td>שניות</td></tr>
<tr><td>דוגמה</td><td>ציון fraud ב-checkout, ranking</td><td>ציוני churn לילה ל-CRM, תחזית ביקוש</td><td>זיהוי אנומליות ב-telemetry, features בזמן אמת ועוד ציון</td></tr>
<tr><td>תשתית</td><td>Replicas שתמיד למעלה, autoscaling, online feature store</td><td>Job של Spark או Ray, או batch transform של SageMaker, שכותב לטבלה</td><td>Consumer של Flink או Kafka Streams שקורא ל-model בתוך התהליך או ב-RPC</td></tr>
<tr><td>פרופיל עלות</td><td>משלמים על מרווח בטל</td><td>הכי זול לכל prediction; מתאים ל-spot</td><td>Consumers שתמיד למעלה</td></tr>
</table>
<p>צוותים בוחרים הרבה פעמים ב-online כי זה נשמע מודרני. הכלל הטוב יותר, גם בראיון, הוא כזה: <strong>אם אפשר לחשב את ה-prediction לפני שצריך אותו, עושים את זה ב-batch</strong>, ומגישים אותו מ-lookup ב-key-value. Batch לילי של 20 מיליון ציונים על spot זול ופשוט בהרבה מ-endpoint אונליין עם זמינות של 99.95%. עוברים ל-online רק כשה-input קיים רק בזמן הבקשה, כמו תוכן העגלה או סכום העסקה.</p>
<p>מודל ה-fraud שלנו צריך את הסכום הזה, אז הוא חייב להיות online, באמצע ה-checkout. על מה מריצים אותו?</p>`
      }
    },
    {
      h: { en: "Serving stacks: KServe, Triton, BentoML, SageMaker", he: "Stacks ל-serving: KServe, Triton, BentoML, SageMaker" },
      body: {
        en: `<p>You could wrap the model in Flask, and many teams start there. A <strong>serving runtime</strong> gives you what you would soon write yourself: a standard API, loading from a registry or bucket, batching, metrics and traffic splitting. In this table, start from the last column and look for the row that describes you:</p>
<table>
<tr><th>Runtime</th><th>What it is</th><th>Use when</th></tr>
<tr><td><strong>KServe</strong></td><td>K8s CRD <code>InferenceService</code>: predictor (+ optional transformer/explainer), pluggable runtimes (sklearn, xgboost, MLflow, Triton, Hugging Face/vLLM). Two modes: <strong>Knative</strong> (serverless: scale-to-zero, revision-based canary) and <strong>Standard</strong> (formerly RawDeployment: plain Deployment + HPA/KEDA, no Knative dependency)</td><td>You run K8s and want one standard API for every model</td></tr>
<tr><td><strong>NVIDIA Triton</strong> (now branded Dynamo-Triton)</td><td>High-performance server: TensorRT, ONNX, PyTorch, Python and vLLM backends; <strong>dynamic batching</strong>, multiple model instances per GPU, model ensembles. Ports 8000 HTTP, 8001 gRPC, 8002 metrics</td><td>GPU models where throughput per GPU matters; often used as a runtime under KServe</td></tr>
<tr><td><strong>BentoML</strong></td><td>Python-first: decorate a class as a service, build a "bento" container, adaptive batching</td><td>DS-owned services with custom pre/post-processing logic</td></tr>
<tr><td><strong>Ray Serve</strong></td><td>Python serving on Ray, composes multiple models in one graph</td><td>Pipelines of models, already on Ray</td></tr>
<tr><td><strong>TorchServe</strong></td><td>In limited maintenance; the repo was archived in 2025 with no further fixes or security patches</td><td>Don't start new projects on it; migrate existing ones</td></tr>
<tr><td><strong>SageMaker endpoints</strong></td><td><strong>Real-time</strong> (instances, auto scaling, multi-model and inference components, production variants with traffic weights), <strong>Serverless</strong> (1-6 GB memory, max concurrency up to 200 per endpoint, no GPUs, cold starts; provisioned concurrency available), <strong>Async</strong> (queue-backed, large payloads up to 1 GB, long processing, can scale to zero), <strong>Batch transform</strong></td><td>AWS shops without a K8s platform; async for long jobs with bursty load</td></tr>
</table>
<p><em>Dynamic batching</em>, in the Triton row, is worth a word. The server holds a request for a very short time, collects a few more, and sends them to the GPU together, because a GPU works in parallel, and one batch is much faster than the same predictions one by one.</p>
<p>We already have Kubernetes, so here is the fraud model on KServe. Three lines carry the decisions: <code>minReplicas</code>, <code>canaryTrafficPercent</code> and <code>storageUri</code>:</p>
<pre>apiVersion: serving.kserve.io/v1beta1
kind: InferenceService
metadata:
  name: fraud
  namespace: risk-serving
  annotations:
    serving.kserve.io/deploymentMode: Knative        # serverless mode: concurrency autoscaling, scale-to-zero
    autoscaling.knative.dev/target: "20"           # target in-flight requests per replica
spec:
  predictor:
    minReplicas: 2                                  # keep warm: this is on the checkout path
    maxReplicas: 30
    canaryTrafficPercent: 10                        # 10% to the newest revision
    model:
      modelFormat: { name: mlflow }
      storageUri: s3://ml-artifacts/fraud/v15/      # resolved from @champion by the CD pipeline
      resources:
        requests: { cpu: "2", memory: 4Gi }
        limits:   { memory: 4Gi }</pre>
<p>Two replicas are always warm, because this is the checkout path. The new revision gets 10% of the traffic, and the rest stays with the previous one. And the path to the model is a concrete version, not an alias:</p>
<blockquote>⚠️ Production tip: let the CD pipeline resolve the alias (<code>@champion</code> → v15 → its S3 path) and write the concrete path into the manifest in git. The running service then never changes underneath you when someone moves an alias, and git history shows exactly which version served when.</blockquote>
<p>The manifest also says "20 in-flight requests per replica". Why that, and not CPU as usual?</p>`,
        he: `<p>אפשר לעטוף את המודל ב-Flask, והרבה צוותים מתחילים שם. <strong>Serving runtime</strong> נותן לך את מה שהיית כותב לבד בקרוב: API סטנדרטי, טעינה מ-registry או מ-bucket, batching, מטריקות וחלוקת תעבורה. בטבלה הזו, התחל מהעמודה האחרונה וחפש את השורה שמתארת אותך:</p>
<table>
<tr><th>Runtime</th><th>מה זה</th><th>מתי להשתמש</th></tr>
<tr><td><strong>KServe</strong></td><td>CRD של K8s בשם <code>InferenceService</code>: predictor (ואופציונלית transformer או explainer), runtimes שאפשר להחליף (sklearn, xgboost, MLflow, Triton, Hugging Face ו-vLLM). שני מצבים: <strong>Knative</strong> (serverless: scale-to-zero ו-canary לפי revisions) ו-<strong>Standard</strong> (לשעבר RawDeployment: Deployment רגיל עם HPA או KEDA, בלי תלות ב-Knative)</td><td>אתה מריץ K8s ורוצה API סטנדרטי אחד לכל model</td></tr>
<tr><td><strong>NVIDIA Triton</strong> (היום תחת המותג Dynamo-Triton)</td><td>שרת עתיר ביצועים: backends של TensorRT, ONNX, PyTorch, Python ו-vLLM; <strong>dynamic batching</strong>, כמה instances של model על GPU אחד, ensembles. פורטים 8000 ל-HTTP, 8001 ל-gRPC ו-8002 ל-metrics</td><td>Models על GPU שבהם חשוב throughput לכל GPU; הרבה פעמים רץ כ-runtime מתחת ל-KServe</td></tr>
<tr><td><strong>BentoML</strong></td><td>Python קודם כל: מסמנים מחלקה כ-service, בונים container מסוג "bento", adaptive batching</td><td>שירותים שה-DS מחזיקים, עם לוגיקת pre/post-processing מותאמת</td></tr>
<tr><td><strong>Ray Serve</strong></td><td>Serving ב-Python מעל Ray, מרכיב כמה models בגרף אחד</td><td>שרשראות של models, כשכבר עובדים עם Ray</td></tr>
<tr><td><strong>TorchServe</strong></td><td>ב-limited maintenance; ה-repo עבר לארכיון ב-2025, בלי תיקונים ובלי security patches</td><td>לא מתחילים עליו פרויקטים חדשים; מעבירים את הקיימים</td></tr>
<tr><td><strong>Endpoints של SageMaker</strong></td><td><strong>Real-time</strong> (instances, auto scaling, multi-model ו-inference components, production variants עם משקלי תעבורה), <strong>Serverless</strong> (זיכרון 1-6 GB, max concurrency עד 200 ל-endpoint, בלי GPUs, cold starts; יש provisioned concurrency), <strong>Async</strong> (מבוסס תור, payloads גדולים עד 1 GB, עיבוד ארוך, יכול לרדת לאפס), <strong>Batch transform</strong></td><td>ארגונים על AWS בלי פלטפורמת K8s; async ל-jobs ארוכים עם עומס בפרצים</td></tr>
</table>
<p><em>Dynamic batching</em>, בשורה של Triton, ראוי למילה. השרת מחזיק בקשה לזמן קצר מאוד, אוסף עוד כמה, ושולח אותן ל-GPU ביחד, כי GPU עובד במקביל, ו-batch אחד מהיר בהרבה מאותם predictions בזה אחר זה.</p>
<p>יש לנו כבר Kubernetes, אז הנה מודל ה-fraud על KServe. שלוש שורות נושאות את ההחלטות: <code>minReplicas</code>, <code>canaryTrafficPercent</code> ו-<code>storageUri</code>:</p>
<pre>apiVersion: serving.kserve.io/v1beta1
kind: InferenceService
metadata:
  name: fraud
  namespace: risk-serving
  annotations:
    serving.kserve.io/deploymentMode: Knative        # serverless mode: concurrency autoscaling, scale-to-zero
    autoscaling.knative.dev/target: "20"           # target in-flight requests per replica
spec:
  predictor:
    minReplicas: 2                                  # keep warm: this is on the checkout path
    maxReplicas: 30
    canaryTrafficPercent: 10                        # 10% to the newest revision
    model:
      modelFormat: { name: mlflow }
      storageUri: s3://ml-artifacts/fraud/v15/      # resolved from @champion by the CD pipeline
      resources:
        requests: { cpu: "2", memory: 4Gi }
        limits:   { memory: 4Gi }</pre>
<p>שני replicas תמיד חמים, כי זה הנתיב של ה-checkout. ה-revision החדש מקבל 10% מהתעבורה, והשאר נשאר אצל הקודם. והנתיב למודל הוא גרסה קונקרטית, לא alias:</p>
<blockquote>⚠️ Production tip: תן ל-pipeline של ה-CD לפתור את ה-alias (<code>@champion</code> ← v15 ← הנתיב שלו ב-S3) ולכתוב את הנתיב הקונקרטי ל-manifest ב-git. כך השירות שרץ אף פעם לא משתנה מתחת לרגליים כשמישהו מזיז alias, וההיסטוריה ב-git מראה בדיוק איזו גרסה הוגשה ומתי.</blockquote>
<p>ב-manifest כתוב גם "20 בקשות in-flight לכל replica". למה זה, ולא CPU כרגיל?</p>`
      }
    },
    {
      h: { en: "Scaling a model server, and the price of a cold start", he: "Scaling לשרת מודלים, והמחיר של cold start" },
      body: {
        en: `<p>CPU utilization says little about a model server, since the work may be on the GPU or waiting in a queue. These signals say more:</p>
<ul>
<li><strong>Concurrency, or in-flight requests</strong>, per replica. It's Knative's default, and in Standard mode KEDA can do it from a Prometheus query. Find the target in a load test: the concurrency at which p99 still meets the SLO.</li>
<li><strong>Queue depth, or time in the queue</strong>, for servers that batch (Triton has queue duration metrics) and for async endpoints (SageMaker async scales on the backlog per instance).</li>
<li><strong>GPU utilization only together with the others.</strong> A GPU at 100% may be working on tiny batches, inefficiently, and a GPU at 0% may be waiting for a slow tokenizer. The signals that are special to LLMs, such as KV cache use and tokens/s, are in <a href="#/lesson/ai-llm-serving">LLM serving</a>.</li>
</ul>
<p>Scaling up from 2 to 5 is easy. <strong>Scaling to zero saves money and is a trap for latency</strong>, because the first request after a quiet period pays for the whole start. For a GPU model that's a chain. Add up the middle column:</p>
<table>
<tr><th>Step</th><th>Typical time</th><th>Mitigation</th></tr>
<tr><td>Provision a GPU node (if none free)</td><td>1-5 minutes</td><td>Warm node pool / overprovisioning placeholder Pods</td></tr>
<tr><td>Pull a CUDA image (often 5-15 GB)</td><td>Tens of seconds to minutes</td><td>Smaller images, pre-pulled images on the node AMI, lazy-loading snapshotters</td></tr>
<tr><td>Download model weights</td><td>Seconds for MBs, minutes for tens of GB</td><td>Node-local cache, PVC with pre-staged weights, KServe's local model cache</td></tr>
<tr><td>Load into memory/GPU, warm up</td><td>Seconds to minutes</td><td>Warm-up requests in the readiness probe</td></tr>
</table>
<p>In the worst case that's several minutes for one user who pressed "Pay". So scale-to-zero fits internal models, rarely used ones, and work that resembles batch. On a path that users wait for, keep <code>minReplicas ≥ 2</code> (one per AZ), and pay for it.</p>
<p>The model is up, warm and scaling. All of this was also true on that Tuesday. What was missing is a careful way to go from version 14 to 15.</p>`,
        he: `<p>ניצולת CPU אומרת מעט על שרת מודלים, כי העבודה יכולה להיות על ה-GPU או לחכות בתור. הסיגנלים האלה אומרים יותר:</p>
<ul>
<li><strong>Concurrency, או בקשות in-flight</strong>, לכל replica. זו ברירת המחדל של Knative, ובמצב Standard אפשר לעשות את זה עם KEDA משאילתת Prometheus. את היעד מוצאים בבדיקת עומס: ה-concurrency שבו ה-p99 עדיין עומד ב-SLO.</li>
<li><strong>עומק התור, או הזמן בתור</strong>, לשרתים שעושים batching (ל-Triton יש מטריקות של משך התור) ול-endpoints אסינכרוניים (SageMaker async עושה scaling לפי ה-backlog לכל instance).</li>
<li><strong>ניצולת GPU רק יחד עם האחרים.</strong> GPU על 100% יכול לעבוד על batches זעירים בחוסר יעילות, ו-GPU על 0% יכול לחכות ל-tokenizer איטי. הסיגנלים המיוחדים ל-LLMs, כמו שימוש ב-KV cache ו-tokens לשנייה, נמצאים ב-<a href="#/lesson/ai-llm-serving">LLM serving</a>.</li>
</ul>
<p>לגדול מ-2 ל-5 זה קל. <strong>Scale-to-zero חוסך כסף והוא מלכודת ל-latency</strong>, כי הבקשה הראשונה אחרי תקופה שקטה משלמת על כל העלייה. במודל על GPU זו שרשרת. חבר את העמודה האמצעית:</p>
<table>
<tr><th>שלב</th><th>זמן טיפוסי</th><th>הקלה</th></tr>
<tr><td>הקצאת node עם GPU (אם אין פנוי)</td><td>1-5 דקות</td><td>Node pool חם, או Pods ממלאי מקום ל-overprovisioning</td></tr>
<tr><td>משיכת image של CUDA (לרוב 5-15 GB)</td><td>עשרות שניות עד דקות</td><td>Images קטנים יותר, images שנמשכו מראש ב-AMI של ה-node, snapshotters עם lazy loading</td></tr>
<tr><td>הורדת המשקולות של ה-model</td><td>שניות ל-MBs, דקות לעשרות GB</td><td>Cache מקומי על ה-node, PVC עם משקולות מוכנות מראש, ה-local model cache של KServe</td></tr>
<tr><td>טעינה לזיכרון או ל-GPU, warm-up</td><td>שניות עד דקות</td><td>בקשות warm-up בתוך ה-readiness probe</td></tr>
</table>
<p>במקרה הגרוע אלה כמה דקות למשתמש אחד שלחץ "שלם". לכן scale-to-zero מתאים למודלים פנימיים, לכאלה שמשתמשים בהם לעתים רחוקות, ולעבודה שדומה ל-batch. בנתיב שמשתמשים מחכים לו, משאירים <code>minReplicas ≥ 2</code> (אחד לכל AZ), ומשלמים על זה.</p>
<p>המודל למעלה, חם ועושה scaling. כל זה היה נכון גם באותו יום שלישי. מה שחסר הוא דרך זהירה לעבור מגרסה 14 ל-15.</p>`
      }
    },
    {
      h: { en: "Releasing a model: shadow, canary, A/B and the others", he: "לשחרר מודל: shadow, canary, A/B והאחרים" },
      body: {
        en: `<p>A new version of a normal service is right if it doesn't break. A new model can run perfectly and decide badly. So there are two questions, "is it safe?" and "is it better?", and the patterns answer different ones. Read the "Answers" column:</p>
<table>
<tr><th>Pattern</th><th>How</th><th>Answers</th><th>Cost / risk</th></tr>
<tr><td><strong>Shadow</strong></td><td>Mirror 100% (or a sample) of live traffic to the new model; its answers are logged, never returned</td><td>Does it run (latency, errors, memory) and how do its predictions differ from the champion on real inputs?</td><td>Zero user risk, double compute. Can't measure business impact</td></tr>
<tr><td><strong>Canary</strong></td><td>1% → 10% → 50% → 100% with automatic rollback on SLOs</td><td>Is it safe operationally?</td><td>Small blast radius. Short canaries rarely show model quality differences</td></tr>
<tr><td><strong>A/B test</strong></td><td>Random, sticky split by user id (e.g. 50/50) for a fixed period, compare a business metric with a statistical test</td><td>Is it better for the business?</td><td>Needs enough traffic and time for significance; half the users get the worse model meanwhile</td></tr>
<tr><td><strong>Champion/challenger</strong></td><td>The current model (champion) serves; one or more challengers run in shadow or on a small slice and are promoted when they win on agreed metrics</td><td>A continuous promotion process</td><td>Requires clear, pre-agreed win criteria</td></tr>
<tr><td><strong>Multi-armed bandit</strong></td><td>Traffic shifts automatically toward the better-performing variant (epsilon-greedy, Thompson sampling)</td><td>Maximize reward during the test</td><td>Needs fast feedback (clicks, not 60-day chargebacks); weaker statistical conclusions</td></tr>
</table>
<p>No row answers everything, so they're used one after the other: <strong>offline eval gate → shadow for a few days → canary on SLOs → A/B on the business KPI → promote (move @champion)</strong>. Keep the previous version deployed but scaled down. Then a rollback only moves traffic, and doesn't wait for a deploy.</p>
<p>In our story, shadow would have been enough. Version 15 would have scored the same live transactions as version 14, with nobody affected, and the log would show 9% against 2% on the first day.</p>
<blockquote>💡 Real world: Argo Rollouts, Flagger, KServe's <code>canaryTrafficPercent</code>, and SageMaker production variants (weights) and shadow tests all provide the traffic mechanics. The hard part is the analysis: define the metric, the minimum sample size, and who decides before the experiment starts.</blockquote>
<p>A release is a moment, and the world keeps moving after it. What if version 15 is fine on Tuesday, and wrong in March?</p>`,
        he: `<p>גרסה חדשה של service רגיל היא נכונה אם היא לא שוברת. מודל חדש יכול לרוץ מושלם ולהחליט רע. לכן יש שתי שאלות, "האם זה בטוח?" ו"האם זה טוב יותר?", והדפוסים עונים על שאלות שונות. קרא את העמודה "על מה זה עונה":</p>
<table>
<tr><th>דפוס</th><th>איך</th><th>על מה זה עונה</th><th>עלות וסיכון</th></tr>
<tr><td><strong>Shadow</strong></td><td>משכפלים 100% (או מדגם) מהתעבורה החיה ל-model החדש; התשובות שלו נרשמות ולא חוזרות למשתמש</td><td>האם הוא רץ (latency, שגיאות, זיכרון), ובמה ה-predictions שלו שונים מה-champion על inputs אמיתיים?</td><td>אפס סיכון למשתמש, compute כפול. אי אפשר למדוד השפעה עסקית</td></tr>
<tr><td><strong>Canary</strong></td><td>1% ← 10% ← 50% ← 100%, עם rollback אוטומטי לפי SLOs</td><td>האם הוא בטוח תפעולית?</td><td>Blast radius קטן. Canary קצר כמעט אף פעם לא חושף הבדלים באיכות ה-model</td></tr>
<tr><td><strong>A/B test</strong></td><td>חלוקה אקראית וקבועה לפי user id (למשל 50/50) לתקופה קבועה, והשוואה של מטריקה עסקית עם מבחן סטטיסטי</td><td>האם הוא טוב יותר לעסק?</td><td>צריך מספיק תעבורה וזמן כדי להגיע למובהקות; בינתיים חצי מהמשתמשים מקבלים את ה-model הפחות טוב</td></tr>
<tr><td><strong>Champion/challenger</strong></td><td>ה-model הנוכחי (champion) מגיש; challenger אחד או יותר רצים ב-shadow או על פרוסה קטנה, ומקודמים כשהם מנצחים לפי מטריקות שסוכמו מראש</td><td>תהליך קידום רציף</td><td>דורש קריטריוני ניצחון ברורים שסוכמו מראש</td></tr>
<tr><td><strong>Multi-armed bandit</strong></td><td>התעבורה זזה אוטומטית לגרסה שמצליחה יותר (epsilon-greedy, Thompson sampling)</td><td>למקסם תגמול כבר בזמן הניסוי</td><td>צריך feedback מהיר (קליקים, לא chargebacks של 60 יום); מסקנות סטטיסטיות חלשות יותר</td></tr>
</table>
<p>אף שורה לא עונה על הכל, אז משתמשים בהן אחת אחרי השנייה: <strong>שער eval ב-offline ← shadow לכמה ימים ← canary לפי SLOs ← A/B על ה-KPI העסקי ← קידום (הזזת @champion)</strong>. משאירים את הגרסה הקודמת למעלה אבל מוקטנת. ואז rollback רק מזיז תעבורה, ולא מחכה ל-deploy.</p>
<p>בסיפור שלנו shadow היה מספיק. גרסה 15 הייתה נותנת ציון לאותן עסקאות חיות כמו גרסה 14, בלי להשפיע על אף אחד, וה-log היה מראה 9% מול 2% כבר ביום הראשון.</p>
<blockquote>💡 Real world: Argo Rollouts, Flagger, ה-<code>canaryTrafficPercent</code> של KServe, וה-production variants (משקלים) וה-shadow tests של SageMaker נותנים את המכניקה של התעבורה. החלק הקשה הוא הניתוח: להגדיר את המטריקה, את גודל המדגם המינימלי ומי מחליט, לפני שהניסוי מתחיל.</blockquote>
<p>Release הוא רגע אחד, והעולם ממשיך לזוז אחריו. מה אם גרסה 15 בסדר ביום שלישי, ושגויה במרץ?</p>`
      }
    },
    {
      h: { en: "Drift: noticing that the model is wrong before the labels arrive", he: "Drift: לגלות שהמודל טועה לפני שה-labels מגיעים" },
      body: {
        en: `<p>A model learned from a picture of the world, and the world changes. That gap is called <strong>drift</strong>, and there are several kinds. In the table, notice which of them you can detect without knowing the right answers:</p>
<table>
<tr><th>Kind</th><th>What changed</th><th>Example</th><th>Detect with</th></tr>
<tr><td><strong>Data drift</strong> (covariate shift)</td><td>The input distribution P(X)</td><td>A new market launches; average basket size doubles</td><td>Compare feature distributions vs the training reference</td></tr>
<tr><td><strong>Concept drift</strong></td><td>The relationship P(y|X)</td><td>Fraudsters change tactics: the same features now mean something else</td><td>Only with labels: accuracy/precision over time</td></tr>
<tr><td><strong>Prediction drift</strong></td><td>The output distribution P(ŷ)</td><td>Share of "fraud" predictions goes from 2% to 9%</td><td>Compare score histograms; the cheapest early warning</td></tr>
<tr><td><strong>Training/serving skew</strong></td><td>Serving inputs differ from training inputs from day one, due to a bug</td><td>Online pipeline sends price in cents, training used dollars</td><td>Compare serving-time features against the training set right after deploy</td></tr>
</table>
<p>Only concept drift needs labels, the true answers. And labels come late: fraud is known from chargebacks weeks or months later, churn after a billing cycle, a loan default after months. This is why you can't simply monitor accuracy. You watch <em>proxies</em> now (input drift, prediction drift, skew, and business KPIs such as the approval rate), and measure the true performance later.</p>
<p>That "later" depends on something you do today. Log every prediction with its request id, the model version and the input features, so the labels can be joined to it when they arrive.</p>
<p>How do you put a number on "the distribution changed"? You compare a window, for example the last day, with a reference such as the training set, for each feature:</p>
<ul>
<li><strong>PSI (Population Stability Index)</strong>: divide the feature into bins, and then <code>PSI = Σ (actual% − expected%) × ln(actual% / expected%)</code>. The industry's rule of thumb is &lt; 0.1 stable, 0.1-0.25 a moderate shift, &gt; 0.25 significant. It's simple, easy to explain, and works for categorical features too.</li>
<li><strong>The KS test</strong> (Kolmogorov-Smirnov): the largest distance between two empirical CDFs, for numeric features. With hundreds of thousands of rows the p-value is tiny even for trivial differences, so alert on the statistic itself (the effect size), and not on p &lt; 0.05.</li>
<li><strong>KL divergence</strong> isn't symmetric, and it blows up when a bin is empty in the reference. <strong>Jensen-Shannon</strong> and the Wasserstein distance are safer, symmetric alternatives.</li>
</ul>
<p>PSI is short enough to write yourself. Notice that the edges of the bins come from the training data only:</p>
<pre>import numpy as np
def psi(expected, actual, bins=10, eps=1e-6):
    edges = np.quantile(expected, np.linspace(0, 1, bins + 1))
    edges[0], edges[-1] = -np.inf, np.inf
    e = np.histogram(expected, edges)[0] / len(expected) + eps
    a = np.histogram(actual, edges)[0] / len(actual) + eps
    return float(np.sum((a - e) * np.log(a / e)))

psi(train["price"], serving_last_24h["price"])   # 0.03 = fine, 4.8 = something broke</pre>
<p>The bins stay fixed, so new data that falls in other places shows up as a difference. A value like 4.8 is rarely the world changing. It's usually a bug, for example a price that began to arrive in cents.</p>
<p>That difference decides what happens next. <strong>Retraining</strong> can start on a schedule (simple and predictable), after drift above a threshold for N windows in a row, or after a measured drop once labels arrive. But never retrain automatically on drift that a data bug caused, because you'd teach the bug to the model. Validate the input (schema, ranges, null rates, units) before training and before alerting.</p>
<p>You don't have to build all of this. Open-source drift libraries, with Evidently as the common one, compute these tests and reports from two DataFrames. Observability platforms collect prediction logs, follow each feature over time, join late labels and compare segments. Light statistical profiles (sketches in the style of whylogs) let you monitor without keeping raw data, which helps with PII.</p>
<p>So here is that Tuesday again. Version 15 runs in shadow first. A daily job compares the score histograms, and an alert says that the share of "fraud" went from 2% to 9%. You check the skew, find that one feature arrives in other units, and fix the pipeline. No customer was declined.</p>
<p>What to remember: a green service can hold a wrong model, so watch the inputs and the predictions, log everything you'll want to join later, and separate "safe" from "better" when you release. For the data that feeds all of this, continue with <a href="#/lesson/data-quality-observability">data quality</a>, and for how a retraining is built, return to <a href="#/lesson/mlops-training-pipelines">training pipelines</a>.</p>`,
        he: `<p>מודל למד מתמונה של העולם, והעולם משתנה. הפער הזה נקרא <strong>drift</strong>, ויש לו כמה סוגים. בטבלה, שים לב אילו מהם אפשר לזהות בלי לדעת את התשובות הנכונות:</p>
<table>
<tr><th>סוג</th><th>מה השתנה</th><th>דוגמה</th><th>איך מזהים</th></tr>
<tr><td><strong>Data drift</strong> (covariate shift)</td><td>ההתפלגות של ה-inputs, P(X)</td><td>נפתח שוק חדש; גודל הסל הממוצע מכפיל את עצמו</td><td>משווים התפלגויות של features מול ה-reference של ה-training</td></tr>
<tr><td><strong>Concept drift</strong></td><td>הקשר P(y|X)</td><td>רמאים משנים טקטיקה: אותם features אומרים עכשיו משהו אחר</td><td>רק עם labels: accuracy או precision לאורך זמן</td></tr>
<tr><td><strong>Prediction drift</strong></td><td>ההתפלגות של ה-outputs, P(ŷ)</td><td>אחוז ה-predictions של "fraud" עולה מ-2% ל-9%</td><td>משווים היסטוגרמות של ציונים; ההתראה המוקדמת הכי זולה</td></tr>
<tr><td><strong>Training/serving skew</strong></td><td>ה-inputs ב-serving שונים מה-inputs ב-training כבר מהיום הראשון, בגלל באג</td><td>ה-pipeline האונליין שולח מחיר בסנטים, וה-training השתמש בדולרים</td><td>משווים את ה-features בזמן serving מול ה-training set מיד אחרי ה-deploy</td></tr>
</table>
<p>רק concept drift צריך labels, התשובות האמיתיות. ו-labels מגיעים מאוחר: על fraud יודעים מ-chargebacks אחרי שבועות או חודשים, על churn אחרי מחזור חיוב, ועל אי-החזר הלוואה אחרי חודשים. לכן אי אפשר פשוט לנטר accuracy. עוקבים עכשיו אחרי <em>proxies</em> (drift ב-inputs, drift ב-predictions, skew, ו-KPIs עסקיים כמו אחוז האישורים), ומודדים את הביצועים האמיתיים מאוחר יותר.</p>
<p>ה"מאוחר יותר" הזה תלוי במשהו שעושים היום. רושמים כל prediction עם ה-request id, גרסת המודל וה-features שנכנסו, כדי שאפשר יהיה לחבר אליו את ה-labels כשהם מגיעים.</p>
<p>איך נותנים מספר ל"ההתפלגות השתנתה"? משווים חלון, למשל היממה האחרונה, מול reference כמו ה-training set, לכל feature בנפרד:</p>
<ul>
<li><strong>PSI (Population Stability Index)</strong>: מחלקים את ה-feature ל-bins, ואז <code>PSI = Σ (actual% − expected%) × ln(actual% / expected%)</code>. כלל האצבע בתעשייה: מתחת ל-0.1 יציב, 0.1-0.25 שינוי בינוני, מעל 0.25 משמעותי. הוא פשוט, קל להסביר, ועובד גם על features קטגוריאליים.</li>
<li><strong>KS test</strong> (Kolmogorov-Smirnov): המרחק הגדול ביותר בין שתי CDFs אמפיריות, ל-features מספריים. עם מאות אלפי שורות ה-p-value זעיר גם על הבדלים שוליים, אז מתריעים לפי הסטטיסטי עצמו (גודל האפקט), ולא לפי <code>p &lt; 0.05</code>.</li>
<li><strong>KL divergence</strong> לא סימטרי, והוא מתפוצץ כש-bin ריק ב-reference. <strong>Jensen-Shannon</strong> ו-Wasserstein distance הן חלופות סימטריות ובטוחות יותר.</li>
</ul>
<p>PSI קצר מספיק כדי לכתוב לבד. שים לב שהגבולות של ה-bins מגיעים רק מהדאטה של ה-training:</p>
<pre>import numpy as np
def psi(expected, actual, bins=10, eps=1e-6):
    edges = np.quantile(expected, np.linspace(0, 1, bins + 1))
    edges[0], edges[-1] = -np.inf, np.inf
    e = np.histogram(expected, edges)[0] / len(expected) + eps
    a = np.histogram(actual, edges)[0] / len(actual) + eps
    return float(np.sum((a - e) * np.log(a / e)))

psi(train["price"], serving_last_24h["price"])   # 0.03 = fine, 4.8 = something broke</pre>
<p>ה-bins נשארים קבועים, אז דאטה חדש שנופל במקומות אחרים מופיע כהבדל. ערך כמו 4.8 הוא כמעט אף פעם לא העולם שהשתנה. בדרך כלל זה באג, למשל מחיר שהתחיל להגיע בסנטים.</p>
<p>ההבדל הזה קובע מה עושים עכשיו. <strong>Retraining</strong> יכול להתחיל לפי לוח זמנים (פשוט וצפוי), אחרי drift מעל סף במשך N חלונות רצופים, או אחרי ירידה מדודה כשה-labels מגיעים. אבל אף פעם לא עושים retraining אוטומטי על drift שנגרם מבאג בדאטה, כי ככה מלמדים את המודל את הבאג. עושים ולידציה ל-input (schema, טווחים, אחוזי null, יחידות) לפני ה-training ולפני ההתראות.</p>
<p>לא חייבים לבנות את כל זה. ספריות drift בקוד פתוח, ש-Evidently היא הנפוצה בהן, מחשבות את המבחנים והדוחות האלה משני DataFrames. פלטפורמות observability אוספות לוגים של predictions, עוקבות אחרי כל feature לאורך זמן, מחברות labels מאחרים ומשוות בין סגמנטים. פרופילים סטטיסטיים קלים (sketches בסגנון whylogs) מאפשרים לנטר בלי לשמור דאטה גולמי, וזה עוזר עם PII.</p>
<p>אז הנה שוב אותו יום שלישי. גרסה 15 רצה קודם ב-shadow. Job יומי משווה את ההיסטוגרמות של הציונים, והתראה אומרת שהחלק של "fraud" עלה מ-2% ל-9%. אתה בודק את ה-skew, מגלה ש-feature אחד מגיע ביחידות אחרות, ומתקן את ה-pipeline. אף לקוח לא קיבל סירוב.</p>
<p>מה לזכור: service ירוק יכול להחזיק מודל שגוי, אז עוקבים אחרי ה-inputs וה-predictions, רושמים כל מה שתרצה לחבר אחר כך, ומפרידים בין "בטוח" ל"טוב יותר" כשמשחררים. על הדאטה שמזין את כל זה, המשך ל-<a href="#/lesson/data-quality-observability">איכות דאטה</a>, ועל איך בונים retraining, חזור ל-<a href="#/lesson/mlops-training-pipelines">pipelines של training</a>.</p>`
      }
    }
  ],
  diagram: `  request -> feature lookup (online store) -> model (KServe, @champion v15) -> response
                     |                                   |
                     +---- log {req_id, features, model_version, score} ----> prediction log (S3/Kafka)
                                                                                   |
  reference = training set --> daily drift job (PSI/KS per feature, score histogram) --> alert
  labels arrive weeks later  --> join on req_id --> true precision/recall --> retrain trigger`,
  handsOn: [
    { cmd: "kubectl get inferenceservice fraud -n risk-serving -o jsonpath='{.status.components.predictor.traffic}'",
      what: { en: "See how KServe is splitting traffic between the latest (canary) revision and the previous one, and which revision is ready.", he: "רואה איך KServe מחלק תעבורה בין ה-revision האחרון (canary) לקודם, ואיזה revision מוכן." } },
    { cmd: "kubectl patch inferenceservice fraud -n risk-serving --type merge -p '{\"spec\":{\"predictor\":{\"canaryTrafficPercent\":0}}}'",
      what: { en: "Instant rollback in Knative mode: send 0% to the new revision; traffic returns to the last known-good revision without a redeploy.", he: "Rollback מיידי במצב Knative: שולחים 0% ל-revision החדש; התעבורה חוזרת ל-revision האחרון שעבד, בלי deploy מחדש." } },
    { cmd: "aws sagemaker update-endpoint-weights-and-capacities --endpoint-name fraud --desired-weights-and-capacities VariantName=champion,DesiredWeight=90 VariantName=challenger,DesiredWeight=10",
      what: { en: "Shift traffic between two production variants of a SageMaker real-time endpoint for a canary or A/B split, without creating a new endpoint config.", he: "מזיז תעבורה בין שני production variants של endpoint מסוג real-time ב-SageMaker, ל-canary או לחלוקת A/B, בלי ליצור endpoint config חדש." } },
    { cmd: "python -c \"from evidently import Report; from evidently.presets import DataDriftPreset; import pandas as pd; r=Report([DataDriftPreset()]); r.run(reference_data=pd.read_parquet('train.parquet'), current_data=pd.read_parquet('serving_24h.parquet')).save_html('drift.html')\"",
      what: { en: "Generate a per-feature drift report (Evidently 0.7+ API) comparing the last 24h of logged serving features with the training reference. Open drift.html and sort by drift score.", he: "מייצר דוח drift לכל feature (ה-API של Evidently מגרסה 0.7 ומעלה) שמשווה את ה-features שנרשמו ב-serving ב-24 השעות האחרונות מול ה-reference של ה-training. תפתח את drift.html ותמיין לפי ציון ה-drift." } },
    { cmd: "curl -s localhost:8002/metrics | grep -E 'nv_inference_(queue_duration_us|request_success|exec_count)'",
      what: { en: "Read Triton's Prometheus metrics: time requests wait in the queue vs execution count. Rising queue time with flat executions means you need more instances or bigger dynamic batches.", he: "קורא את המטריקות של Triton ב-Prometheus: כמה זמן בקשות מחכות בתור מול מספר ההרצות. זמן תור שעולה עם מספר הרצות שטוח אומר שצריך עוד instances או batches דינמיים גדולים יותר." } }
  ],
  mnemonic: {
    en: "\"Shadow, Canary, A/B, Promote\" for rollouts, and \"Inputs now, Labels later\": watch input and prediction drift today, because ground truth shows up weeks late.",
    he: "\"Shadow, Canary, A/B, קידום\" ל-rollouts, ו-\"inputs עכשיו, labels אחר כך\": תנטר drift ב-inputs וב-predictions היום, כי ה-ground truth מגיע באיחור של שבועות."
  },
  pitfalls: [
    { en: "Judging a model canary only on errors and latency. A model that returns valid but wrong scores passes every SLO check. Add prediction-distribution and business-KPI analysis to the rollout gate.", he: "לשפוט canary של model רק לפי שגיאות ו-latency. Model שמחזיר ציונים תקינים אבל שגויים עובר כל בדיקת SLO. תוסיף לשער ה-rollout ניתוח של התפלגות ה-predictions ושל ה-KPI העסקי." },
    { en: "Alerting on KS p-values with huge samples. Every feature is \"significantly drifted\" every day, people mute the alert, and the real incident is missed. Use effect-size thresholds (PSI > 0.25, KS statistic, Wasserstein) and require several consecutive windows.", he: "התראות לפי p-values של KS על מדגמים ענקיים. כל feature \"זז משמעותית\" כל יום, אנשים משתיקים את ההתראה, ופוספס האירוע האמיתי. תשתמש בספים של גודל אפקט (PSI מעל 0.25, הסטטיסטי של KS, Wasserstein) ותדרוש כמה חלונות רצופים." },
    { en: "Auto-retraining on drift without validating the data. If the drift is a unit or schema bug upstream, retraining bakes the bug into the next model. Validate inputs first; retrain only on real-world change.", he: "Retraining אוטומטי על drift בלי ולידציה לדאטה. אם ה-drift הוא באג של יחידות או schema ב-upstream, ה-retraining צורב את הבאג ל-model הבא. קודם ולידציה ל-inputs; retraining רק על שינוי אמיתי בעולם." },
    { en: "Scale-to-zero on a user-facing GPU model. The first request after idle waits minutes for node provisioning, image pull and weight loading. Keep warm replicas on critical paths.", he: "Scale-to-zero ל-model על GPU שמשרת משתמשים. הבקשה הראשונה אחרי זמן בטל מחכה דקות להקצאת node, משיכת image וטעינת משקולות. תשאיר replicas חמים בנתיבים קריטיים." }
  ],
  interview: [
    { q: { en: "Labels for your fraud model arrive 60 days late. How do you know the model is healthy this week?", he: "ה-labels של model ה-fraud מגיעים באיחור של 60 יום. איך תדע שה-model בריא השבוע?" },
      a: { en: "Monitor leading indicators: input drift per feature (PSI vs training), prediction drift (score histogram, share flagged), training/serving skew, data quality (nulls, ranges, units, freshness of online features), and business proxies (approval rate, manual-review queue size, early signals like customer disputes). Log every prediction with request id, model version and features, and join labels when they arrive to compute real precision/recall per segment. Where possible, get faster partial labels (analyst reviews of a sample).", he: "מנטרים מדדים מקדימים: drift ב-inputs לכל feature (PSI מול ה-training), drift ב-predictions (היסטוגרמת ציונים, אחוז שסומן), training/serving skew, איכות דאטה (nulls, טווחים, יחידות, רעננות של features ב-online), ו-proxies עסקיים (אחוז אישורים, גודל תור הבדיקה הידנית, סימנים מוקדמים כמו מחלוקות של לקוחות). רושמים כל prediction עם request id, גרסת model ו-features, ומחברים labels כשהם מגיעים כדי לחשב precision ו-recall אמיתיים לכל סגמנט. כשאפשר, משיגים labels חלקיים מהר יותר (בדיקה של analysts על מדגם)." } },
    { q: { en: "Shadow vs canary vs A/B for a new ranking model: when do you use each?", he: "Shadow מול canary מול A/B ל-model ranking חדש: מתי משתמשים בכל אחד?" },
      a: { en: "Shadow first: no user impact, validates latency, memory and output differences on real traffic. Canary next: small real share with automatic rollback on SLOs, proving it's operationally safe. Then an A/B test with a sticky user split, a pre-registered business metric and enough sample size to decide if it's actually better. Bandits fit when feedback is fast (clicks) and you care about reward during the test more than a clean statistical answer.", he: "קודם shadow: בלי השפעה על משתמשים, מוודא latency, זיכרון והבדלים בפלט על תעבורה אמיתית. אחר כך canary: נתח אמיתי קטן עם rollback אוטומטי לפי SLOs, שמוכיח שזה בטוח תפעולית. ואז A/B test עם חלוקה קבועה לפי משתמש, מטריקה עסקית שהוגדרה מראש ומדגם מספיק גדול כדי להחליט אם הוא באמת טוב יותר. Bandits מתאימים כשה-feedback מהיר (קליקים) ואכפת לך מהתגמול בזמן הניסוי יותר מתשובה סטטיסטית נקייה." } },
    { q: { en: "How do you autoscale a GPU model server on Kubernetes?", he: "איך עושים autoscaling לשרת model על GPU ב-Kubernetes?" },
      a: { en: "Not on CPU. Scale on in-flight requests per replica (Knative concurrency, or KEDA on a Prometheus metric) or on queue time for batching servers, with the target taken from a load test at the p99 SLO. Pair the Pod autoscaler with a node autoscaler (Karpenter/cluster autoscaler) and account for GPU cold start: node provisioning, multi-GB image pulls and weight loading. Keep minReplicas for user-facing paths, pre-pull images, cache weights locally, and use scale-to-zero only for rarely used models.", he: "לא לפי CPU. עושים scaling לפי בקשות in-flight לכל replica (concurrency של Knative, או KEDA על מטריקה של Prometheus) או לפי זמן בתור בשרתים שעושים batching, כשהיעד נלקח מבדיקת עומס ב-p99 של ה-SLO. מצמידים ל-autoscaler של ה-Pods גם autoscaler ל-nodes (Karpenter או cluster autoscaler), ולוקחים בחשבון cold start של GPU: הקצאת node, משיכת images של כמה GB וטעינת משקולות. משאירים minReplicas בנתיבים של משתמשים, מושכים images מראש, שומרים משקולות ב-cache מקומי, ו-scale-to-zero רק ל-models שמשתמשים בהם לעתים רחוקות." } }
  ],
  quiz: [
    { q: { en: "Which rollout pattern measures business impact on real users?", he: "איזה דפוס rollout מודד השפעה עסקית על משתמשים אמיתיים?" },
      options: [
        { en: "Shadow deployment", he: "Shadow deployment" },
        { en: "An A/B test with a sticky user split and a pre-defined metric", he: "A/B test עם חלוקה קבועה לפי משתמש ומטריקה שהוגדרה מראש" },
        { en: "Offline evaluation on a held-out set", he: "Evaluation ב-offline על סט מוחזק בצד" },
        { en: "A readiness probe", he: "Readiness probe" }
      ], answer: 1,
      explain: { en: "Shadow responses never reach users, so they can't move a business metric. A/B exposes a random, stable group to each model and compares outcomes.", he: "תשובות shadow אף פעם לא מגיעות למשתמשים, אז הן לא יכולות להזיז מטריקה עסקית. A/B חושף קבוצה אקראית וקבועה לכל model ומשווה תוצאות." } },
    { q: { en: "A feature's PSI between training and the last 24h of serving is 4.8. What does it most likely mean?", he: "ה-PSI של feature בין ה-training ל-24 השעות האחרונות של serving הוא 4.8. מה זה כנראה אומר?" },
      options: [
        { en: "Normal day-to-day noise", he: "רעש רגיל מיום ליום" },
        { en: "A moderate seasonal shift", he: "שינוי עונתי בינוני" },
        { en: "A drastic shift, very often a pipeline bug such as a unit or schema change", he: "שינוי דרסטי, ולעתים קרובות מאוד באג ב-pipeline כמו שינוי יחידות או schema" },
        { en: "The model needs more GPUs", he: "ה-model צריך עוד GPUs" }
      ], answer: 2,
      explain: { en: "Above 0.25 is already significant; 4.8 means the distributions barely overlap. Real-world drift is rarely that abrupt, so check data contracts and units first.", he: "מעל 0.25 זה כבר משמעותי; 4.8 אומר שההתפלגויות כמעט לא חופפות. Drift אמיתי בעולם כמעט אף פעם לא כל כך חד, אז קודם בודקים data contracts ויחידות." } },
    { q: { en: "Which drift type can only be confirmed once ground-truth labels arrive?", he: "איזה סוג drift אפשר לאשר רק כשה-labels של ה-ground truth מגיעים?" },
      options: [
        { en: "Data drift", he: "Data drift" },
        { en: "Prediction drift", he: "Prediction drift" },
        { en: "Concept drift", he: "Concept drift" },
        { en: "Training/serving skew", he: "Training/serving skew" }
      ], answer: 2,
      explain: { en: "Concept drift is a change in P(y|X); inputs and predictions may look identical, so you need labels to see that accuracy fell.", he: "Concept drift הוא שינוי ב-P(y|X); ה-inputs וה-predictions יכולים להיראות זהים, אז צריך labels כדי לראות שהדיוק ירד." } },
    { q: { en: "Why is scale-to-zero risky for a user-facing GPU model?", he: "למה scale-to-zero מסוכן ל-model על GPU שמשרת משתמשים?" },
      options: [
        { en: "Knative doesn't support GPUs", he: "Knative לא תומך ב-GPUs" },
        { en: "The first request pays for node provisioning, a multi-GB image pull and weight loading, which can take minutes", he: "הבקשה הראשונה משלמת על הקצאת node, משיכת image של כמה GB וטעינת משקולות, וזה יכול לקחת דקות" },
        { en: "It increases GPU cost", he: "זה מייקר את ה-GPU" },
        { en: "Models lose accuracy after scaling to zero", he: "Models מאבדים דיוק אחרי ירידה לאפס" }
      ], answer: 1,
      explain: { en: "Cold start on GPUs is a chain of slow steps. Keep minReplicas on critical paths and use scale-to-zero for rarely used models.", he: "Cold start על GPU הוא שרשרת של שלבים איטיים. תשאיר minReplicas בנתיבים קריטיים ותשתמש ב-scale-to-zero ל-models שמשתמשים בהם לעתים רחוקות." } }
  ],
  related: ["mlops-lifecycle", "mlops-training-pipelines", "ai-llm-serving", "k8s-gpu-inference", "k8s-argo-rollouts", "k8s-keda", "data-quality-observability", "data-contracts-schema-registry"]
});

/* ------------------------------------------------------------------ */
/* Glossary                                                            */
/* ------------------------------------------------------------------ */
INFRA.glossary.push(
  { term: "Model registry", track: "ai", lesson: "mlops-lifecycle", def: { en: "A catalog of named models with immutable versions, their lineage (run, data, metrics) and movable aliases like @champion that serving loads; promotion and rollback are alias moves (MLflow, SageMaker, Google Cloud).", he: "קטלוג של models עם שמות וגרסאות immutable, ה-lineage שלהם (run, דאטה, מטריקות) ו-aliases שזזים כמו @champion שה-serving טוען; קידום ו-rollback הם הזזת alias (MLflow, SageMaker, Google Cloud)." } },
  { term: "Feature store", track: "ai", lesson: "mlops-training-pipelines", def: { en: "One definition of each ML feature with two read paths: an offline store with full history for point-in-time-correct training sets, and an online key-value store with the latest values for low-latency inference (e.g. Feast).", he: "הגדרה אחת לכל feature של ML עם שני נתיבי קריאה: offline store עם כל ההיסטוריה ל-training sets נכונים לנקודת זמן, ו-online store מסוג key-value עם הערכים האחרונים ל-inference מהיר (למשל Feast)." } },
  { term: "Point-in-time join", track: "ai", lesson: "mlops-training-pipelines", def: { en: "An as-of join that attaches to each labeled event the feature values valid at that event's timestamp, preventing future information from leaking into training data.", he: "Join מסוג as-of שמצמיד לכל אירוע עם label את ערכי ה-features שהיו בתוקף ב-timestamp של האירוע, ומונע דליפה של מידע מהעתיד לדאטה של ה-training." } },
  { term: "Training/serving skew", track: "ai", lesson: "mlops-serving-monitoring", def: { en: "A mismatch between the features a model saw in training and what it receives in production (different code, stale online store, nulls, units); the model degrades silently with no errors.", he: "פער בין ה-features שה-model ראה ב-training לבין מה שהוא מקבל בפרודקשן (קוד שונה, online store לא מעודכן, nulls, יחידות); ה-model מידרדר בשקט בלי שגיאות." } },
  { term: "Concept drift", track: "ai", lesson: "mlops-serving-monitoring", def: { en: "A change in the relationship between inputs and the target, P(y|X), so the same features now predict different outcomes; detectable reliably only once ground-truth labels arrive.", he: "שינוי בקשר בין ה-inputs למטרה, P(y|X), כך שאותם features מנבאים עכשיו תוצאות אחרות; אפשר לזהות אותו באמינות רק כשה-labels של ה-ground truth מגיעים." } },
  { term: "Population Stability Index", track: "ai", lesson: "mlops-serving-monitoring", def: { en: "PSI: a binned drift score, sum of (actual% - expected%) x ln(actual%/expected%); rule of thumb under 0.1 stable, 0.1-0.25 moderate, over 0.25 significant shift.", he: "PSI: ציון drift לפי bins, סכום של (actual% - expected%) כפול ln(actual%/expected%); כלל אצבע: מתחת ל-0.1 יציב, 0.1-0.25 בינוני, מעל 0.25 שינוי משמעותי." } }
);

/* ------------------------------------------------------------------ */
/* On-call scenario                                                    */
/* ------------------------------------------------------------------ */
INFRA.scenarios.push({
  id: "model-accuracy-silent-drop",
  icon: "📉",
  title: { en: "The model got dumber and nothing is red", he: "ה-model נהיה טיפש יותר ושום דבר לא אדום" },
  start: "s1",
  steps: {
    s1: {
      text: {
        en: "Monday 10:00. The product analyst escalates: conversion on recommended items is down 15% week over week. No deploys to the recommender service in 3 weeks. Every dashboard you own is green. You're the ML platform on-call.",
        he: "יום שני, 10:00. אנליסטית המוצר מסלימה: ה-conversion על פריטים מומלצים ירד ב-15% שבוע מול שבוע. לא היו deploys לשירות ההמלצות כבר 3 שבועות. כל דשבורד שבאחריותך ירוק. אתה ה-on-call של פלטפורמת ה-ML."
      },
      data: `recsys-ranker (KServe)   replicas 6/6 Ready   p99 41ms (SLO 80ms)   5xx 0.01%
model                    models:/ranker@champion -> v31 (promoted 2026-10-27)
business KPI             rec_conversion  wk-1: 4.1%   this wk: 3.5%   (-15%)
infra alerts             none in 7 days`,
      choices: [
        { label: { en: "Look at the model's output: has the score distribution changed this week?", he: "להסתכל על הפלט של ה-model: האם התפלגות הציונים השתנתה השבוע?" }, next: "s2", score: 15,
          feedback: { en: "Right instinct. When infra is green and the KPI drops, the model's inputs or outputs changed. Prediction drift is the cheapest first signal.", he: "אינסטינקט נכון. כשהתשתית ירוקה וה-KPI יורד, משהו השתנה ב-inputs או ב-outputs של ה-model. Prediction drift הוא הסיגנל הראשון הכי זול." } },
        { label: { en: "Roll the model back to v30", he: "לעשות rollback ל-model לגרסה v30" }, next: "s1b", score: -5,
          feedback: { en: "v31 has been serving fine for three weeks, and the drop started last week. Rolling back without a hypothesis changes a variable that probably isn't the cause.", he: "v31 מגיש בסדר כבר שלושה שבועות, והירידה התחילה בשבוע שעבר. Rollback בלי השערה משנה משתנה שכנראה הוא לא הסיבה." } },
        { label: { en: "It's probably seasonality, wait another week", he: "זו כנראה עונתיות, נחכה עוד שבוע" }, next: "lose", score: -15,
          feedback: { en: "Another week of a 15% drop is real money, and you haven't checked anything yet.", he: "עוד שבוע של ירידה של 15% זה כסף אמיתי, ועוד לא בדקת כלום." } }
      ]
    },
    s1b: {
      text: {
        en: "You moved @champion back to v30. Two days later conversion is still down 14%. You lost two days and the analyst is now asking for an incident review.",
        he: "הזזת את @champion חזרה ל-v30. יומיים אחרי, ה-conversion עדיין למטה ב-14%. הפסדת יומיים, והאנליסטית כבר מבקשת incident review."
      },
      choices: [
        { label: { en: "Restore v31 and look at what the model is actually receiving and returning", he: "להחזיר את v31 ולבדוק מה ה-model באמת מקבל ומחזיר" }, next: "s2", score: 5,
          feedback: { en: "Good recovery. Both versions behave the same, which points away from the model and toward its inputs.", he: "התאוששות טובה. שתי הגרסאות מתנהגות אותו דבר, וזה מצביע הרחק מה-model ולכיוון ה-inputs שלו." } }
      ]
    },
    s2: {
      text: {
        en: "The prediction log shows the ranker's scores shifted sharply around Tuesday last week. Same model version before and after.",
        he: "ה-prediction log מראה שהציונים של ה-ranker זזו בחדות בסביבות יום שלישי בשבוע שעבר. אותה גרסת model לפני ואחרי."
      },
      data: `score histogram (share of candidates)       wk-2      wk-1 (from Tue)
  score < 0.1                                22%       61%
  0.1 - 0.5                                  51%       30%
  > 0.5                                      27%        9%
prediction PSI vs training reference: 0.71
model_version in logs: v31 (100% both weeks)`,
      choices: [
        { label: { en: "Compute per-feature drift: serving features of the last 7 days vs the training set", he: "לחשב drift לכל feature: ה-features ב-serving של 7 הימים האחרונים מול ה-training set" }, next: "s3", score: 15,
          feedback: { en: "Exactly. Same model, different outputs means different inputs. Find which feature moved.", he: "בדיוק. אותו model, פלט שונה, משמע inputs שונים. צריך למצוא איזה feature זז." } },
        { label: { en: "Trigger the retraining pipeline on last week's data so the model adapts", he: "להפעיל את ה-pipeline של ה-retraining על הדאטה של השבוע שעבר כדי שה-model יסתגל" }, next: "s2b", score: -10,
          feedback: { en: "If the shift is a data bug, retraining teaches the model the bug, and now training and serving agree on garbage.", he: "אם ה-shift הוא באג בדאטה, ה-retraining מלמד את ה-model את הבאג, ועכשיו ה-training וה-serving מסכימים על זבל." } }
      ]
    },
    s2b: {
      text: {
        en: "The retraining pipeline's evaluation gate fails: val NDCG drops from 0.412 to 0.297 because the new training window mixes old and new feature values. The gate saved you, but you still don't know the cause.",
        he: "שער ה-evaluation של ה-pipeline נכשל: ה-NDCG על ה-validation יורד מ-0.412 ל-0.297, כי חלון ה-training החדש מערבב ערכי features ישנים וחדשים. השער הציל אותך, אבל עדיין אתה לא יודע מה הסיבה."
      },
      choices: [
        { label: { en: "Go back and compare feature distributions per feature", he: "לחזור אחורה ולהשוות התפלגויות לכל feature" }, next: "s3", score: 5,
          feedback: { en: "Good. Find the moved feature before touching the model.", he: "טוב. קודם מוצאים את ה-feature שזז, ורק אז נוגעים ב-model." } }
      ]
    },
    s3: {
      text: {
        en: "The drift report on serving features vs the training reference has one obvious outlier.",
        he: "דוח ה-drift על ה-features ב-serving מול ה-reference של ה-training מראה חריג אחד ברור."
      },
      data: `feature                 PSI     train median   serving median (7d)
item_price              5.12        49.99          4999.00
user_ctr_30d            0.04        0.031          0.030
item_category           0.02        -              -
days_since_last_buy     0.06        12             13
null rate item_price    train 0.1%  serving 0.1%
first shifted window:   2026-11-10 06:00 UTC`,
      choices: [
        { label: { en: "Look at what changed upstream for item_price around Nov 10 06:00 (catalog service, schema, data contract)", he: "לבדוק מה השתנה ב-upstream של item_price בסביבות 10 בנובמבר ב-06:00 (שירות הקטלוג, ה-schema, ה-data contract)" }, next: "s4", score: 15,
          feedback: { en: "A 100x jump in the median is a unit change, not a market shift. Find the upstream change.", he: "קפיצה של פי 100 בחציון זה שינוי יחידות, לא שינוי בשוק. צריך למצוא את השינוי ב-upstream." } },
        { label: { en: "Clip item_price at the training max in the serving code and move on", he: "לחתוך את item_price למקסימום של ה-training בקוד ה-serving ולהמשיך הלאה" }, next: "s4", score: 0,
          feedback: { en: "It limits the damage a bit, but every item now looks like the most expensive one. Treat the cause, not the symptom.", he: "זה מגביל קצת את הנזק, אבל עכשיו כל פריט נראה כמו היקר ביותר. צריך לטפל בסיבה, לא בסימפטום." } }
      ]
    },
    s4: {
      text: {
        en: "Found it. On Nov 10 the catalog team migrated price to integer cents (a documented change in their API changelog). The nightly offline pipeline converts it back to dollars, but the streaming job that writes item_price to the online feature store reads the raw field. Training data is in dollars, serving is in cents: classic training/serving skew.",
        he: "מצאת. ב-10 בנובמבר צוות הקטלוג העביר את המחיר לסנטים כמספר שלם (שינוי מתועד ב-changelog של ה-API שלהם). ה-pipeline הלילי של ה-offline ממיר בחזרה לדולרים, אבל ה-streaming job שכותב את item_price ל-online feature store קורא את השדה הגולמי. דאטה של training בדולרים, serving בסנטים: training/serving skew קלאסי."
      },
      data: `$ git log --oneline -1 -- catalog-api/schema/item.avsc
9e1f2a7 (2026-11-10) price: decimal dollars -> int64 cents (price_cents), keep 'price' alias 30 days

$ feast feature-views describe item_stats | grep -A2 item_price
  item_price: source=kafka.catalog.items field=price   # online push: raw field
offline batch transform: price_cents / 100.0                # nightly: converted`,
      choices: [
        { label: { en: "Hotfix the streaming feature job to divide by 100, backfill the online store, verify PSI drops, then monitor the KPI", he: "לעשות hotfix ל-streaming job של ה-feature שיחלק ב-100, לעשות backfill ל-online store, לוודא שה-PSI יורד, ואז לעקוב אחרי ה-KPI" }, next: "s5", score: 20,
          feedback: { en: "Correct fix at the source of the skew, with verification. Within an hour of the backfill the serving median is 49.80 and PSI is 0.03.", he: "תיקון נכון במקור ה-skew, עם אימות. תוך שעה מה-backfill החציון ב-serving הוא 49.80 וה-PSI הוא 0.03." } },
        { label: { en: "Retrain the model on the new cents-based online values", he: "לאמן מחדש את ה-model על הערכים החדשים בסנטים מה-online" }, next: "lose", score: -15,
          feedback: { en: "Offline data is still in dollars, so training and serving would still disagree, and you'd have bound the model to a pipeline bug.", he: "הדאטה ב-offline עדיין בדולרים, אז ה-training וה-serving עדיין לא יסכימו, וקשרת את ה-model לבאג ב-pipeline." } },
        { label: { en: "Ask the catalog team to revert their change", he: "לבקש מצוות הקטלוג לבטל את השינוי שלהם" }, next: "s5", score: 5,
          feedback: { en: "Works short-term, but their change was valid and announced. The bug is that your two feature paths read the field differently.", he: "עובד לטווח קצר, אבל השינוי שלהם היה לגיטימי ומתועד. הבאג הוא ששני נתיבי ה-features שלך קוראים את השדה בצורה שונה." } }
      ]
    },
    s5: {
      text: {
        en: "Conversion recovers to 4.0% within two days. In the postmortem, which follow-up matters most?",
        he: "ה-conversion חוזר ל-4.0% תוך יומיים. ב-postmortem, איזה follow-up הכי חשוב?"
      },
      choices: [
        { label: { en: "One feature definition for both paths, data contracts with units and ranges on item_price, and a daily PSI skew alert on online features vs training", he: "הגדרה אחת ל-feature בשני הנתיבים, data contracts עם יחידות וטווחים על item_price, והתראת skew יומית לפי PSI על ה-features ב-online מול ה-training" }, next: "win", score: 20,
          feedback: { en: "This fixes the class of bug: the same transformation code for offline and online, validation that rejects a 100x jump, and an alert that would have fired on Nov 10 instead of a week later.", he: "זה מתקן את כל סוג הבאג: אותו קוד טרנספורמציה ל-offline ול-online, ולידציה שדוחה קפיצה של פי 100, והתראה שהייתה קופצת ב-10 בנובמבר במקום שבוע אחרי." } },
        { label: { en: "Add a latency alert on the ranker", he: "להוסיף התראת latency על ה-ranker" }, next: "s5", score: -5,
          feedback: { en: "Latency was 41 ms the whole time. This incident was invisible to infra metrics; you need data and prediction monitoring.", he: "ה-latency היה 41 ms כל הזמן. האירוע הזה היה בלתי נראה למטריקות תשתית; צריך ניטור של דאטה ושל predictions." } }
      ]
    },
    win: {
      text: {
        en: "Resolved. You went from KPI → prediction drift → feature drift → upstream unit change, fixed the skew at its source, and added the contract and the alert that make it a 1-hour incident next time instead of a 1-week one.",
        he: "נפתר. עברת מ-KPI ל-prediction drift, משם ל-drift ב-feature ומשם לשינוי יחידות ב-upstream, תיקנת את ה-skew במקור, והוספת את ה-contract וההתראה שיהפכו את זה בפעם הבאה לאירוע של שעה במקום של שבוע."
      },
      end: "win"
    },
    lose: {
      text: {
        en: "The KPI keeps sliding and the root cause is still live. Lesson: when infra is green and the business metric drops, follow the data: outputs, then per-feature drift, then upstream changes. Never retrain or wait before you know why.",
        he: "ה-KPI ממשיך לרדת והסיבה עדיין פעילה. השיעור: כשהתשתית ירוקה והמטריקה העסקית יורדת, הולכים אחרי הדאטה: הפלט, אחר כך drift לכל feature, ואז שינויים ב-upstream. אף פעם לא מאמנים מחדש ולא מחכים לפני שיודעים למה."
      },
      end: "lose"
    }
  },
  lessons: ["mlops-serving-monitoring", "mlops-training-pipelines"]
});
