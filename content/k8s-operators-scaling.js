/* Kubernetes: build an operator line by line, how all the autoscalers work together, autoscalers next to GitOps, Kueue and GPU sharing.
   Plus one on-call scenario (traffic x10) and one design case (a preview environment per PR). */
window.INFRA = window.INFRA || { lessons: [], glossary: [], scenarios: [] };
(function () {
const b = (en, he) => ({ en, he });
const pre = (s) => "<pre>" + s.trim().replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;") + "</pre>";
const sec = (hEn, hHe, en, he) => ({ h: b(hEn, hHe), body: b(en, he) });
const G = (term, lesson, en, he, aliases) => INFRA.glossary.push(Object.assign({ term, track: "kubernetes", lesson, def: b(en, he) }, aliases ? { aliases } : {}));

// ------------------------------------------------------------------ 1. Operator, line by line
const OP_CR = pre(`
apiVersion: previews.example.dev/v1alpha1
kind: PreviewEnv
metadata:
  name: pr-412
spec:            # what the user wants
  pr: 412
  ttl: 48h
status:          # what the controller saw
  conditions:
    - type: Ready
      status: "True"
      reason: NamespaceReady`);
const OP_TYPES = pre(`
type PreviewEnvSpec struct {
	PR  int             \`json:"pr"\`
	TTL metav1.Duration \`json:"ttl"\`
}

type PreviewEnvStatus struct {
	Conditions []metav1.Condition \`json:"conditions,omitempty"\`
}

// +kubebuilder:object:root=true
// +kubebuilder:subresource:status
// +kubebuilder:resource:scope=Cluster
type PreviewEnv struct {
	metav1.TypeMeta   \`json:",inline"\`
	metav1.ObjectMeta \`json:"metadata,omitempty"\`
	Spec   PreviewEnvSpec   \`json:"spec"\`
	Status PreviewEnvStatus \`json:"status,omitempty"\`
}`);
const OP_A = pre(`
func (r *Reconciler) Reconcile(ctx context.Context, req ctrl.Request) (ctrl.Result, error) {
	// 1. Read the current state. Not found = already gone, nothing to do.
	var env v1alpha1.PreviewEnv
	if err := r.Get(ctx, req.NamespacedName, &env); err != nil {
		return ctrl.Result{}, client.IgnoreNotFound(err)
	}

	// 2. Being deleted: clean up what lives outside the cluster, then let go.
	if !env.DeletionTimestamp.IsZero() {
		if controllerutil.ContainsFinalizer(&env, finalizer) {
			if err := r.DNS.Delete(ctx, env.Spec.PR); err != nil {
				return ctrl.Result{}, err // try again, the object waits for us
			}
			controllerutil.RemoveFinalizer(&env, finalizer)
			return ctrl.Result{}, r.Update(ctx, &env)
		}
		return ctrl.Result{}, nil
	}`);
const OP_B = pre(`
	// 3. Past its TTL: ask for deletion. Step 2 runs on the next pass.
	expires := env.CreationTimestamp.Add(env.Spec.TTL.Duration)
	if time.Now().After(expires) {
		return ctrl.Result{}, client.IgnoreNotFound(r.Delete(ctx, &env))
	}

	// 4. Register the finalizer BEFORE creating anything outside.
	if controllerutil.AddFinalizer(&env, finalizer) {
		if err := r.Update(ctx, &env); err != nil {
			return ctrl.Result{}, err
		}
	}

	// 5. Make reality match: one namespace, owned by env.
	ns := &corev1.Namespace{ObjectMeta: metav1.ObjectMeta{Name: fmt.Sprintf("pr-%d", env.Spec.PR)}}
	if _, err := controllerutil.CreateOrUpdate(ctx, r.Client, ns, func() error {
		return controllerutil.SetControllerReference(&env, ns, r.Scheme())
	}); err != nil {
		return ctrl.Result{}, err
	}

	// 6. Report, and come back when the TTL ends.
	meta.SetStatusCondition(&env.Status.Conditions, metav1.Condition{
		Type: "Ready", Status: metav1.ConditionTrue, Reason: "NamespaceReady",
		Message: ns.Name, ObservedGeneration: env.Generation,
	})
	if err := r.Status().Update(ctx, &env); err != nil {
		return ctrl.Result{}, err
	}
	return ctrl.Result{RequeueAfter: time.Until(expires)}, nil
}`);
const OP_SETUP = pre(`
func (r *Reconciler) SetupWithManager(mgr ctrl.Manager) error {
	return ctrl.NewControllerManagedBy(mgr).
		For(&v1alpha1.PreviewEnv{}).  // run when a PreviewEnv changes
		Owns(&corev1.Namespace{}).    // and when a namespace it owns changes
		Complete(r)
}`);
INFRA.lessons.push({
  id: "k8s-operator-build", track: "kubernetes", order: 33, icon: "🧩", level: 3, minutes: 14, tags: ["golang"],
  title: b("Build an Operator, Line by Line", "לבנות operator, שורה אחרי שורה"),
  tldr: b("An operator is one function that keeps being called: read the object, compare desired with actual, do the next missing step, write what you saw to status. It gets a name and not an event, so it must give the same result no matter how many times it runs.",
          "operator הוא פונקציה אחת שקוראים לה שוב ושוב: היא קוראת את האובייקט, משווה בין הרצוי לקיים, עושה את הצעד הבא שחסר, וכותבת ל-status מה ראתה. היא מקבלת שם ולא אירוע, ולכן היא חייבת לתת אותה תוצאה גם אם היא רצה מאה פעמים."),
  intro: b(`<p>Your CI creates a namespace for every pull request and deletes it when the PR is closed. Then a job was cancelled halfway, a webhook got lost, and somebody found namespaces of PRs that were merged long ago, still costing money. A script that runs once can't notice what it missed.</p>
<p>What you want is something that keeps looking: this environment is too old, that one lost its DNS record. In Kubernetes such a program is called an <strong>operator</strong>, and its core is a single function.</p>
<p>We'll write that function step by step. By the end you'll be able to read almost any operator's code, and to decide when you shouldn't write one at all.</p>`,
    `<p>ה-CI שלך יוצר namespace לכל pull request ומוחק אותו כשה-PR נסגר. ואז job אחד בוטל באמצע, webhook אחד הלך לאיבוד, ומישהו מצא namespaces של PRs שמוזגו מזמן, עדיין עולים כסף. סקריפט שרץ פעם אחת לא יכול לשים לב למה שהוא פספס.</p>
<p>מה שצריך הוא משהו שממשיך להסתכל: הסביבה הזאת ישנה מדי, ולהיא חסרה רשומת DNS. ב-Kubernetes תוכנית כזאת נקראת <strong>operator</strong>, והלב שלה הוא פונקציה אחת.</p>
<p>נכתוב את הפונקציה הזאת צעד אחרי צעד. בסוף תוכל לקרוא קוד של כמעט כל operator, ולהחליט מתי בכלל לא כדאי לכתוב אחד.</p>`),
  analogy: b("A good gardener doesn't ask what happened during the night. The gardener looks at the garden and at the plan, fixes the first difference, writes it on the board and comes back later. If yesterday's visit was missed, today's look still finds everything.",
             "גנן טוב לא שואל מה קרה בלילה. הוא מסתכל על הגינה ועל התוכנית, מתקן את ההבדל הראשון, רושם על הלוח וחוזר מאוחר יותר. גם אם פספס ביקור אתמול, המבט של היום מגלה הכול."),
  sections: [
    sec("The object: spec is the wish, status is the report", "האובייקט: spec הוא הבקשה, status הוא הדיווח",
      `<p>First we need a way to say what we want. We'll add a new kind of object, <code>PreviewEnv</code>: an environment for one pull request that deletes itself after 48 hours. Look at its two halves:</p>
${OP_CR}
<p>The user writes <code>spec</code>, and only the controller writes <code>status</code>. One half is a request, the other is a report of what was found.</p>
<p>Kubernetes learns about a new kind from a <strong>CRD</strong> (CustomResourceDefinition), and you don't have to write it by hand. In Go the object is a few plain structs, and <code>kubebuilder</code> generates the CRD from the comments that start with <code>+</code>:</p>
${OP_TYPES}
<p>One of those comments, <code>scope=Cluster</code>, says the object doesn't live inside a namespace. We'll soon see why. For now we have a wish stored in the cluster, and nobody who acts on it.</p>`,
      `<p>קודם צריך דרך לומר מה רוצים. נוסיף סוג חדש של אובייקט, <code>PreviewEnv</code>: סביבה ל-pull request אחד, שמוחקת את עצמה אחרי 48 שעות. שים לב לשני החצאים שלו:</p>
${OP_CR}
<p>המשתמש כותב את ה-<code>spec</code>, ורק ה-controller כותב את ה-<code>status</code>. חצי אחד הוא בקשה, והשני הוא דיווח על מה שנמצא בפועל.</p>
<p>Kubernetes לומד על סוג חדש מתוך <strong>CRD</strong> (קיצור של CustomResourceDefinition), ולא חייבים לכתוב אותו ידנית. ב-Go האובייקט הוא כמה structs רגילים, והכלי <code>kubebuilder</code> מייצר את ה-CRD מההערות שמתחילות ב-<code>+</code>:</p>
${OP_TYPES}
<p>אחת ההערות, <code>scope=Cluster</code>, אומרת שהאובייקט לא חי בתוך namespace. עוד מעט נראה למה. בינתיים יש לנו בקשה ששמורה ב-cluster, ואין מי שיפעל לפיה.</p>`),
    sec("Reconcile, first half: read and clean up", "החלק הראשון של Reconcile: לקרוא ולנקות",
      `<p>That is the job of a function called <code>Reconcile</code>. Check what it receives as input, and what it does before it creates anything:</p>
${OP_A}
<p><strong>Why no event?</strong> The request holds only a name, so the function has to look for itself. This is called <em>level-based</em>: you react to how things are, not to what happened. If the controller was down for ten minutes, it lists every object when it starts and catches up. That is what our CI script couldn't do.</p>
<p>Step 2 relies on a <strong>finalizer</strong>: a string on the object that blocks deletion until you remove it. This is how you clean up DNS records, cloud databases, anything Kubernetes can't see. If the DNS provider fails, we return the error and leave the finalizer in place, so nothing is forgotten.</p>
<p>Now the function has to build something.</p>`,
      `<p>מי שפועל הוא פונקציה בשם <code>Reconcile</code>. בחצי הראשון שלה, בדוק מה היא מקבלת כקלט, ומה היא עושה עוד לפני שהיא יוצרת משהו:</p>
${OP_A}
<p><strong>למה אין אירוע?</strong> הבקשה מכילה רק שם, ולכן הפונקציה חייבת לבדוק בעצמה. הגישה הזאת נקראת <em>level-based</em>: מגיבים למצב עצמו ולא למה שקרה. אם ה-controller היה למטה עשר דקות, הוא קורא את כל האובייקטים כשהוא עולה ומשלים את הפער. את זה סקריפט ה-CI שלנו לא ידע לעשות.</p>
<p>צעד 2 נשען על <strong>finalizer</strong>: מחרוזת על האובייקט שמעכבת את המחיקה עד שמסירים אותה. כך מנקים רשומות DNS, מסדי נתונים בענן וכל דבר ש-Kubernetes לא רואה. אם ספק ה-DNS נכשל, מחזירים את השגיאה ומשאירים את ה-finalizer במקום, וכך שום דבר לא נשכח.</p>
<p>עכשיו הפונקציה צריכה לבנות משהו.</p>`),
    sec("Reconcile, second half: act and report", "החלק השני של Reconcile: לפעול ולדווח",
      `<p>The second half continues the same function. Pay attention to the order: the finalizer in step 4 is saved before step 5 creates anything.</p>
${OP_B}
<p>That order protects us from a crash in between: a finalizer with nothing to clean is harmless, and a resource that nobody knows about isn't.</p>
<p>Step 5 also adds an <strong>owner reference</strong>, a link from the namespace to our object, so Kubernetes deletes the namespace automatically. A namespaced object can't own a cluster-scoped one, and a namespace is cluster-scoped. That is why <code>PreviewEnv</code> is cluster-scoped too.</p>
<p>The last line decides when we're called again. There are three ways to finish: return an <strong>error</strong> (retry with growing delays), <strong>RequeueAfter</strong> (come back at a set time, here when the TTL ends) or <strong>nothing</strong> (wait for the next change).</p>
<p>But who calls it, and how does it hear about "the next change"?</p>`,
      `<p>החצי השני ממשיך את אותה פונקציה. שים לב לסדר: ה-finalizer בצעד 4 נשמר לפני שצעד 5 יוצר משהו.</p>
${OP_B}
<p>הסדר הזה מגן עלינו מפני קריסה באמצע: finalizer שאין לו מה לנקות לא מזיק, ומשאב שאף אחד לא יודע עליו כן מזיק.</p>
<p>צעד 5 מוסיף גם <strong>owner reference</strong>, קישור מה-namespace אל האובייקט שלנו, ולכן Kubernetes מוחק את ה-namespace אוטומטית. אובייקט שחי בתוך namespace לא יכול להיות הבעלים של משאב ברמת ה-cluster, ו-namespace הוא משאב כזה. לכן גם <code>PreviewEnv</code> מוגדר ברמת ה-cluster.</p>
<p>השורה האחרונה קובעת מתי יקראו לנו שוב. יש שלוש דרכים לסיים: להחזיר <strong>שגיאה</strong> (ניסיון חוזר עם המתנה שגדלה), להחזיר <strong>RequeueAfter</strong> (לחזור בזמן קבוע, כאן כשה-TTL נגמר), או <strong>כלום</strong> (לחכות לשינוי הבא).</p>
<p>אבל מי קורא לה, ואיך היא שומעת על "השינוי הבא"?</p>`),
    sec("Who calls it, and with how many copies", "מי קורא לה, ובכמה עותקים",
      `<p>A few lines make the connection. <code>For</code> and <code>Owns</code> say which changes should wake the function:</p>
${OP_SETUP}
<p>Because of <code>Owns</code>, a namespace that somebody deletes by hand wakes us up as well, and step 5 creates it again. Behind these lines the controller-runtime library runs four mechanisms:</p>
<ul>
<li><strong>Informer:</strong> keeps a local cache of the objects and is told about changes. <code>r.Get</code> reads that cache, so it's cheap, and may be slightly old.</li>
<li><strong>Workqueue:</strong> holds names. Ten quick changes to one object become one run, and the same object never runs twice at once.</li>
<li><strong>Leader election:</strong> you run two replicas, and only one works. The other takes over if it dies.</li>
<li><strong>resourceVersion:</strong> a version stamp on every object. If your copy is old, the update is rejected with a conflict. Return the error, and the next run reads a fresh copy.</li>
</ul>
<p>All four lead to one demand: the function may run again at any time, so running it twice must give the same result. This is called being <strong>idempotent</strong>. How do you check that yours is?</p>`,
      `<p>החיבור נעשה בכמה שורות. <code>For</code> ו-<code>Owns</code> אומרות אילו שינויים יעירו את הפונקציה:</p>
${OP_SETUP}
<p>בזכות <code>Owns</code>, גם namespace שמישהו מחק ידנית מעיר אותנו, וצעד 5 יוצר אותו מחדש. מאחורי השורות האלה הספרייה controller-runtime מפעילה ארבעה מנגנונים:</p>
<ul>
<li><strong>Informer:</strong> מחזיק עותק מקומי של האובייקטים ומקבל עדכון על שינויים. הקריאה <code>r.Get</code> קוראת מהעותק הזה, ולכן היא זולה, ולפעמים קצת לא עדכנית.</li>
<li><strong>Workqueue:</strong> מחזיק שמות. עשרה שינויים מהירים באותו אובייקט הופכים להרצה אחת, ואותו אובייקט אף פעם לא רץ פעמיים במקביל.</li>
<li><strong>Leader election:</strong> מריצים שני עותקים, ורק אחד עובד. השני מחליף אותו אם הוא נופל.</li>
<li><strong>resourceVersion:</strong> חותמת גרסה על כל אובייקט. אם העותק שלך ישן, העדכון נדחה עם conflict. מחזירים את השגיאה, וההרצה הבאה קוראת עותק טרי.</li>
</ul>
<p>ארבעתם מובילים לאותה דרישה: הפונקציה עלולה לרוץ שוב בכל רגע, ולכן שתי הרצות חייבות לתת אותה תוצאה. לתכונה הזאת קוראים <strong>idempotent</strong>. איך בודקים שהפונקציה שלך כזאת?</p>`),
    sec("Testing it, and when not to write one", "איך בודקים, ומתי לא לכתוב",
      `<p>Test the properties, not only the happy path: run <code>Reconcile</code> twice and check that nothing changes, delete the namespace and check that it returns, make DNS fail and check that the object waits.</p>
<p>For this there is <code>envtest</code>, which runs a real API server and etcd, without nodes or the built-in controllers. So owned objects are <strong>not</strong> garbage-collected there. Check that the owner reference exists, and test real deletion on kind.</p>
<blockquote>💡 Don't write an operator when Helm, Argo CD or a Job is enough. It is worth it when something must be watched over time: fixed when it drifts, cleaned up, expired. It is one more service with upgrades, alerts and an owner.</blockquote>
<p>Our forgotten namespaces do need one, because a lost webhook no longer matters when a function keeps coming back to check the TTL. Remember: you get a name and not an event, you save the finalizer before you create, and you report what you saw.</p>
<p>Next, read about <a href="#/lesson/k8s-operators-crds">operators and CRDs</a> in general, or continue with the <a href="#/lesson/go-platform-toolbox">Go toolbox for platform engineers</a>.</p>
<p class="muted">The sample uses the standard controller-runtime calls, but it was written for reading and not compiled as part of this lesson. Start from the scaffold that kubebuilder creates.</p>`,
      `<p>בודקים תכונות ולא רק את המסלול התקין. הרץ את <code>Reconcile</code> פעמיים ובדוק ששום דבר לא השתנה. מחק את ה-namespace ובדוק שהוא חוזר. הכשל את ה-DNS ובדוק שהאובייקט מחכה.</p>
<p>בשביל זה יש את הכלי <code>envtest</code>, שמריץ API server ו-etcd אמיתיים, בלי nodes ובלי ה-controllers המובנים. לכן אובייקטים עם בעלים <strong>לא</strong> נמחקים שם אוטומטית. בדוק שה-owner reference קיים, ואת המחיקה עצמה בדוק על kind.</p>
<blockquote>💡 לא כותבים operator כש-Helm, Argo CD או Job מספיקים. זה משתלם כשצריך להשגיח על משהו לאורך זמן: לתקן סטיות, לנקות, להפיג תוקף. זה עוד שירות שצריך שדרוגים, התראות ובעלים.</blockquote>
<p>ה-namespaces השכוחים שלנו באמת צריכים אחד. webhook שהלך לאיבוד כבר לא משנה, כי פונקציה שתמיד חוזרת בודקת את ה-TTL. מה לזכור: מקבלים שם ולא אירוע, שומרים את ה-finalizer לפני שיוצרים, ומדווחים מה ראינו.</p>
<p>מכאן אפשר לקרוא על <a href="#/lesson/k8s-operators-crds">operators ו-CRDs</a> באופן כללי, או להמשיך אל <a href="#/lesson/go-platform-toolbox">ארגז הכלים של Go למהנדסי פלטפורמה</a>.</p>
<p class="muted">הדוגמה משתמשת בקריאות הרגילות של controller-runtime, אבל היא נכתבה לקריאה ולא עברה קומפילציה במסגרת השיעור. כדאי להתחיל מהשלד ש-kubebuilder יוצר.</p>`)
  ],
  handsOn: [
    { cmd: "kubebuilder init --domain example.dev --repo example.dev/previews", what: b("Create the project: manager, Makefile, RBAC and Dockerfile.", "יצירת הפרויקט: manager, Makefile, RBAC ו-Dockerfile.") },
    { cmd: "kubebuilder create api --group previews --version v1alpha1 --kind PreviewEnv --resource --controller --namespaced=false", what: b("Add the type and an empty Reconcile, cluster-scoped.", "הוספת הטיפוס ו-Reconcile ריק, ברמת ה-cluster.") },
    { cmd: "make manifests generate install && make run", what: b("Generate the CRD, install it on the current cluster and run the controller from your laptop.", "יצירת ה-CRD, התקנה ב-cluster הנוכחי והרצת ה-controller מהמחשב שלך.") },
    { cmd: "kubectl get previewenv pr-412 -o jsonpath='{.metadata.finalizers}{\"\\n\"}{.status.conditions}{\"\\n\"}'", what: b("The two fields to look at when an object is stuck: who blocks deletion, and what the controller last reported.", "שני השדות שבודקים כשאובייקט תקוע: מי מעכב את המחיקה, ומה ה-controller דיווח לאחרונה.") }
  ],
  mnemonic: b("Read, Clean, Act, Report, Return. A name, not an event.", "לקרוא, לנקות, לפעול, לדווח, לחזור. מקבלים שם, לא אירוע."),
  pitfalls: [
    b("<code>CreateOrUpdate</code> on a name you don't own adopts it. If someone already has a namespace called <code>pr-412</code>, deleting the PreviewEnv deletes their namespace. Check for a label or an owner before touching an existing object.", "הפונקציה <code>CreateOrUpdate</code> על שם שלא שייך לך מאמצת אותו. אם למישהו כבר יש namespace בשם <code>pr-412</code>, מחיקת ה-PreviewEnv תמחק לו אותו. לפני שנוגעים באובייקט קיים בודקים label או בעלים."),
    b("An object stuck in Terminating: the finalizer is there and the controller that should remove it is gone. Uninstalling an operator before its objects causes exactly this.", "אובייקט שתקוע ב-Terminating: ה-finalizer קיים, וה-controller שאמור להסיר אותו כבר לא. זה בדיוק מה שקורה כשמסירים operator לפני האובייקטים שלו."),
    b("Writing a value that changes on each run, such as the current time, to status. The write triggers a new event, which triggers a new run, forever.", "כתיבת ערך שמשתנה בכל הרצה ל-status, כמו השעה הנוכחית. הכתיבה יוצרת אירוע חדש, והוא מפעיל הרצה חדשה, בלי סוף."),
    b("Creating the cloud resource before saving the finalizer. A crash in between leaves a resource nobody will clean up.", "יצירת המשאב בענן לפני ששומרים את ה-finalizer. קריסה באמצע משאירה משאב שאף אחד לא ינקה.")
  ],
  interview: [
    { q: b("Explain how an operator works, in a minute.", "הסבר בדקה איך operator עובד."), a: b("I define a CRD with the desired state. The controller watches those objects, and for each change its Reconcile function gets a name, reads the current state and closes the gap. It must be idempotent, because it runs again after errors, restarts and periodic resyncs. Results go to status. Owner references clean up inside the cluster, and finalizers clean up outside.", "מגדירים CRD עם המצב הרצוי. ה-controller עוקב אחרי האובייקטים, ובכל שינוי הפונקציה Reconcile מקבלת שם, קוראת את המצב הקיים ומשלימה את ההפרש. היא חייבת להיות idempotent, כי היא תרוץ שוב אחרי שגיאות, restart וסנכרון תקופתי. את התוצאה כותבים ל-status. ניקוי בתוך ה-cluster נעשה עם owner references, וניקוי בחוץ עם finalizers.") },
    { q: b("Two replicas of your controller run. How do they not fight?", "רצים שני עותקים של ה-controller שלך. איך הם לא מתנגשים?"), a: b("Leader election through a Lease object: one is active and the other waits. Even during a handover, optimistic locking protects me, since an update with an old resourceVersion gets a conflict. External calls need their own idempotency, for example a name derived from the object.", "leader election דרך אובייקט Lease: אחד פעיל והשני מחכה. גם בזמן ההחלפה יש הגנה, כי עדכון עם resourceVersion ישן נדחה ב-conflict. קריאות החוצה צריכות להיות idempotent בעצמן, למשל עם שם שנגזר מהאובייקט.") },
    { q: b("Error, RequeueAfter or an empty result: when do you return each?", "שגיאה, RequeueAfter או תוצאה ריקה: מתי מחזירים כל אחד?"), a: b("An error when something failed and should be retried with backoff. RequeueAfter when nothing failed but time matters, like an expiry or polling an external system. Empty when the state is right and the next change will wake me.", "שגיאה כשמשהו נכשל וצריך ניסיון חוזר עם backoff. RequeueAfter כששום דבר לא נכשל אבל יש עניין של זמן, כמו תפוגה או בדיקה של מערכת חיצונית. תוצאה ריקה כשהמצב תקין והשינוי הבא יעיר אותי.") }
  ],
  quiz: [
    { q: b("What does Reconcile receive?", "מה Reconcile מקבלת?"), options: [b("The event type and a diff", "את סוג האירוע ואת ההבדל"), b("The old and the new object", "את האובייקט הישן והחדש"), b("Only the object's namespace and name", "רק את ה-namespace ואת השם של האובייקט"), b("The whole cluster state", "את כל מצב ה-cluster")], answer: 2, explain: b("It reads the current state itself, so missed events don't matter.", "היא קוראת את המצב בעצמה, ולכן אירוע שהתפספס לא משנה.") },
    { q: b("What removes a DNS record at your provider when the object is deleted?", "מה מוחק רשומת DNS אצל הספק כשהאובייקט נמחק?"), options: [b("A finalizer and code that handles it", "finalizer וקוד שמטפל בו"), b("An owner reference", "owner reference"), b("The garbage collector", "ה-garbage collector"), b("The kubelet", "ה-kubelet")], answer: 0, explain: b("Owner references work only for objects inside the cluster.", "owner references עובדים רק על אובייקטים בתוך ה-cluster.") },
    { q: b("The controller was down for 10 minutes. What was lost?", "ה-controller היה למטה 10 דקות. מה אבד?"), options: [b("All changes from that time", "כל השינויים מהזמן הזה"), b("Nothing: it lists everything on start", "כלום: הוא קורא הכול כשהוא עולה"), b("Only deletions", "רק מחיקות"), b("The CRD", "ה-CRD")], answer: 1, explain: b("It reconciles every object on start. Objects with a finalizer even wait for it to be deleted.", "הוא מריץ reconcile על כל אובייקט בעלייה. אובייקטים עם finalizer אפילו מחכים לו לפני שהם נמחקים.") },
    { q: b("Why must Reconcile be idempotent?", "למה Reconcile חייבת להיות idempotent?"), options: [b("To save memory", "כדי לחסוך זיכרון"), b("Go requires it", "כי Go דורשת את זה"), b("So users can edit status", "כדי שמשתמשים יוכלו לערוך את ה-status"), b("It runs again after errors, restarts and resyncs", "היא רצה שוב אחרי שגיאות, restart וסנכרון")], answer: 3, explain: b("The same input may be processed many times.", "אותו קלט יכול להיות מעובד הרבה פעמים.") }
  ],
  related: ["k8s-operators-crds", "go-platform-toolbox", "lang-go-basics", "k8s-argocd"]
});

// ------------------------------------------------------------------ 2. All scalers together
INFRA.lessons.push({
  id: "k8s-scaling-together", track: "kubernetes", order: 9, icon: "🎚️", level: 2, minutes: 13, playground: "scaling",
  title: b("Requests, HPA, VPA and Karpenter: How They Work Together", "Requests, HPA, VPA ו-Karpenter: איך הם עובדים ביחד"),
  tldr: b("Three layers answer three questions: how big is a pod (requests, limits, VPA), how many pods (HPA, KEDA), how many nodes (Karpenter, Cluster Autoscaler). All of them read the request, so one wrong request misleads every layer above it. Fix pods first, then nodes.",
          "שלוש שכבות עונות על שלוש שאלות: כמה גדול ה-pod (requests, limits ו-VPA), כמה pods (HPA ו-KEDA), וכמה nodes (Karpenter ו-Cluster Autoscaler). כולן קוראות את ה-request, ולכן request שגוי אחד מטעה את כל השכבות שמעליו. קודם מתקנים pods, ורק אז nodes."),
  intro: b(`<p>Finance asks why the cluster needs so many machines when the dashboards show most of the CPU idle. The same week, developers complain that new Pods wait in <code>Pending</code> because "the cluster is full". You have HPA, VPA and Karpenter installed, and each of them says it's doing its job.</p>
<p>Both complaints are true, and they have one cause. All three tools read the same number from the Pod, its <strong>request</strong>, and if it's wrong they'll cooperate perfectly on the wrong result.</p>
<p>We'll follow that number through every layer. By the end you'll be able to choose a sensible starting setup, and to separate "slow", "OOMKilled" and "Pending" when they all happen at once.</p>`,
    `<p>מחלקת הכספים שואלת למה ה-cluster צריך כל כך הרבה מכונות, כשב-dashboards רואים שרוב ה-CPU בטל. באותו שבוע מפתחים מתלוננים ש-Pods חדשים מחכים ב-<code>Pending</code> כי "ה-cluster מלא". מותקנים אצלך HPA, VPA ו-Karpenter, וכל אחד מהם טוען שהוא עושה את העבודה.</p>
<p>שתי התלונות נכונות, ויש להן סיבה אחת. שלושת הכלים קוראים מה-Pod את אותו מספר, ה-<strong>request</strong>, ואם הוא שגוי הם ישתפו פעולה באופן מושלם בדרך לתוצאה הלא נכונה.</p>
<p>נעקוב אחרי המספר הזה בכל השכבות. בסוף תוכל לבחור סידור התחלתי סביר, ולהפריד בין "איטי", "OOMKilled" ו-"Pending" כשהכול קורה בבת אחת.</p>`),
  analogy: b("A restaurant books tables by the size guests declare. Requests are the declared party size, HPA is how many parties you accept, Karpenter is renting another room. If every couple books a table for eight, you rent rooms full of empty chairs.",
             "מסעדה מקצה שולחנות לפי הגודל שהאורחים מצהירים. ה-requests הם מספר הסועדים שהוצהר, ה-HPA הוא כמה קבוצות מקבלים, ו-Karpenter הוא שכירת אולם נוסף. אם כל זוג מזמין שולחן לשמונה, שוכרים אולמות מלאים בכיסאות ריקים."),
  sections: [
    sec("One number, read by everyone", "מספר אחד שכולם קוראים",
      `<p>A <strong>request</strong> is what a Pod declares it needs, for example half a CPU. It's a promise and not a measurement, and five parts of the system act on it:</p>
<table><tr><th>Who</th><th>What it does with the request</th></tr><tr><td>Scheduler</td><td>Finds a node with that much unreserved. Real usage is not considered.</td></tr><tr><td>HPA</td><td>Divides usage by it: CPU utilization is a percentage of the <strong>request</strong>, not of the limit.</td></tr><tr><td>VPA</td><td>Changes it.</td></tr><tr><td>Karpenter</td><td>Sums the requests of pods that don't fit, and buys a machine for the sum.</td></tr><tr><td>Kernel and kubelet</td><td>CPU share under contention, and who is evicted first when node memory runs low.</td></tr></table>
<p>Here is the cost of a wrong promise. A node has 3.8 free CPUs. Each Pod asks for 1 and uses 0.1. Three fit, and the fourth is Pending. The node is "full" at about 8% real use, and finance and the developers are both right.</p>
<blockquote>💡 If you set only a limit, Kubernetes copies it into the request.</blockquote>
<p>What happens when a Pod tries to take more than it reserved?</p>`,
      `<p><strong>request</strong> הוא מה ש-Pod מצהיר שהוא צריך, למשל חצי CPU. זו הבטחה ולא מדידה, וחמישה חלקים במערכת פועלים לפיה:</p>
<table><tr><th>מי</th><th>מה הוא עושה עם ה-request</th></tr><tr><td>Scheduler</td><td>מחפש node שיש בו כמות כזו שעוד לא נשמרה לאחרים. הוא לא מסתכל על השימוש בפועל.</td></tr><tr><td>HPA</td><td>מחלק בו את השימוש: ניצול CPU הוא אחוז מה-<strong>request</strong>, ולא מה-limit.</td></tr><tr><td>VPA</td><td>משנה אותו.</td></tr><tr><td>Karpenter</td><td>מסכם את ה-requests של ה-pods שאין להם מקום, וקונה מכונה לפי הסכום.</td></tr><tr><td>ה-kernel וה-kubelet</td><td>כמה CPU מקבלים בתחרות, ומי מפונה קודם כשהזיכרון ב-node נגמר.</td></tr></table>
<p>הנה המחיר של הבטחה שגויה. ב-node פנויים 3.8 CPU. כל Pod מבקש 1 ומשתמש ב-0.1. נכנסים שלושה, והרביעי נשאר Pending. ה-node "מלא" עם כ-8% שימוש אמיתי, וגם הכספים וגם המפתחים צודקים.</p>
<blockquote>💡 אם מגדירים רק limit, ה-request מקבל אוטומטית את אותו ערך.</blockquote>
<p>מה קורה כש-Pod מנסה לקחת יותר ממה ששמר?</p>`),
    sec("Limits: CPU slows, memory kills", "Limits: ה-CPU מאט, הזיכרון הורג",
      `<p>Up to its limit, a Pod may use whatever is free on the node. Above it, the answer depends on the resource:</p>
<table><tr><th></th><th>Above the limit</th><th>What you see</th></tr><tr><td><strong>CPU</strong></td><td>throttling</td><td>slow responses, no restart</td></tr><tr><td><strong>Memory</strong></td><td>the process is killed</td><td><code>OOMKilled</code>, exit 137</td></tr></table>
<p>The CPU row is easy to miss, because <strong>throttling happens while the graph looks fine</strong>. A <code>500m</code> limit is 50 ms of CPU in each 100 ms window. Four busy threads spend it in 12.5 ms, and then everyone waits 87.5 ms. The per-minute average still looks low, so check <code>container_cpu_cfs_throttled_periods_total</code>.</p>
<p>The <em>node</em> itself can also run out of memory, even when every container is below its limit. Then the QoS class, which Kubernetes derives from your requests and limits, decides who is evicted first: <strong>BestEffort</strong> (nothing set), then <strong>Burstable</strong> Pods that use more than they requested. <strong>Guaranteed</strong> (requests equal limits for CPU and memory in every container) goes last.</p>
<p>So far nobody changed these numbers. Two of our tools do, and they get in each other's way.</p>`,
      `<p>עד ה-limit שלו, Pod יכול להשתמש בכל מה שפנוי על ה-node. מעליו התשובה תלויה במשאב:</p>
<table><tr><th></th><th>מעל ה-limit</th><th>מה רואים</th></tr><tr><td><strong>CPU</strong></td><td>האטה (throttling)</td><td>תגובות איטיות, בלי restart</td></tr><tr><td><strong>זיכרון</strong></td><td>התהליך נהרג</td><td><code>OOMKilled</code>, קוד 137</td></tr></table>
<p>את שורת ה-CPU קל לפספס, כי <strong>ה-throttling קורה כשהגרף נראה תקין</strong>. limit של <code>500m</code> הוא 50 ms של CPU בכל חלון של 100 ms. ארבעה threads עסוקים גומרים את זה ב-12.5 ms, ואז כולם מחכים 87.5 ms. הממוצע לדקה עדיין נראה נמוך, ולכן בודקים את <code>container_cpu_cfs_throttled_periods_total</code>.</p>
<p>גם הזיכרון של ה-<em>node</em> עצמו יכול להיגמר, אפילו כשכל קונטיינר נמצא מתחת ל-limit שלו. אז רמת ה-QoS, ש-Kubernetes גוזר מה-requests ומה-limits שלך, קובעת מי מפונה קודם: <strong>BestEffort</strong> (לא הוגדר כלום), ואחריו Pods מסוג <strong>Burstable</strong> שמשתמשים ביותר ממה שביקשו. האחרון הוא <strong>Guaranteed</strong>, כשה-requests שווים ל-limits ב-CPU ובזיכרון בכל הקונטיינרים.</p>
<p>עד כאן אף אחד לא שינה את המספרים. שניים מהכלים שלנו כן משנים, והם מפריעים זה לזה.</p>`),
    sec("HPA and VPA pull on the same number", "HPA ו-VPA מושכים את אותו מספר",
      `<p><strong>HPA</strong> (Horizontal Pod Autoscaler) changes how many Pods you have. <strong>VPA</strong> (Vertical) changes how big each one is, by rewriting its request. Follow the same traffic through the HPA formula, before and after VPA does its work:</p>
${pre(`desired = ceil(current x currentValue / targetValue)

4 pods, request 500m, using 400m = 80%, target 50%
  4 x 80 / 50 = 6.4  ->  7 pods

VPA raises the request to 1000m. Same traffic, 400m is now 40%
  4 x 40 / 50 = 3.2  ->  4 pods`)}
<p>The load did not change, and the decision did, because HPA divides by a number that VPA moved. There are three ways out:</p>
<ul>
<li>HPA on a signal that doesn't depend on requests: requests per second, or queue length.</li>
<li>VPA on memory only, HPA on CPU.</li>
<li>One system that decides both.</li>
</ul>
<p>How much VPA does on its own is also your choice:</p>
<table><tr><th>VPA mode</th><th>What it does</th></tr><tr><td><code>Off</code></td><td>Recommends only. Start here.</td></tr><tr><td><code>Initial</code></td><td>Sets requests when a pod is created.</td></tr><tr><td><code>Recreate</code></td><td>Evicts a pod so its replacement gets new values.</td></tr><tr><td><code>InPlaceOrRecreate</code></td><td>Tries to resize the running pod, and evicts if it can't.</td></tr></table>
<p><code>Auto</code> is deprecated and behaves like <code>Recreate</code>. Resizing a running Pod is stable since Kubernetes 1.35.</p>
<p>Neither tool can add a machine. What happens when there's no room left?</p>`,
      `<p><strong>HPA</strong> (קיצור של Horizontal Pod Autoscaler) משנה כמה Pods יש לך. <strong>VPA</strong> (קיצור של Vertical Pod Autoscaler) משנה כמה גדול כל אחד, על ידי שכתוב ה-request. עקוב אחרי אותה תעבורה בנוסחה של ה-HPA, לפני שה-VPA פעל ואחרי:</p>
${pre(`desired = ceil(current x currentValue / targetValue)

4 pods, request 500m, using 400m = 80%, target 50%
  4 x 80 / 50 = 6.4  ->  7 pods

VPA raises the request to 1000m. Same traffic, 400m is now 40%
  4 x 40 / 50 = 3.2  ->  4 pods`)}
<p>העומס לא השתנה, וההחלטה כן, כי ה-HPA מחלק במספר שה-VPA הזיז. יש שלוש דרכים לצאת מזה:</p>
<ul>
<li>HPA לפי סיגנל שלא תלוי ב-requests: בקשות לשנייה או אורך תור.</li>
<li>VPA על זיכרון בלבד, ו-HPA על CPU.</li>
<li>מערכת אחת שמחליטה על שניהם.</li>
</ul>
<p>גם כמה ה-VPA עושה לבד הוא בחירה שלך:</p>
<table><tr><th>מצב VPA</th><th>מה הוא עושה</th></tr><tr><td><code>Off</code></td><td>רק ממליץ. כאן מתחילים.</td></tr><tr><td><code>Initial</code></td><td>קובע requests כשה-pod נוצר.</td></tr><tr><td><code>Recreate</code></td><td>מפנה pod, והמחליף שלו מקבל ערכים חדשים.</td></tr><tr><td><code>InPlaceOrRecreate</code></td><td>מנסה לשנות את ה-pod שרץ, ומפנה אותו אם אי אפשר.</td></tr></table>
<p>המצב <code>Auto</code> הוצא משימוש ומתנהג כמו <code>Recreate</code>. שינוי גודל ל-Pod שרץ הוא יציב מאז Kubernetes 1.35.</p>
<p>אף אחד משני הכלים לא יכול להוסיף מכונה. מה קורה כשלא נשאר מקום?</p>`),
    sec("The chain when traffic rises, with times", "השרשרת כשהתעבורה עולה, עם זמנים",
      `<p>Suppose traffic doubles right now. Help arrives through five links, each waiting for the previous one:</p>
<ol>
<li><strong>Metrics:</strong> metrics-server samples every 15 s or so, and HPA looks every 15 s.</li>
<li><strong>HPA</strong> raises replicas. It ignores changes within 10% of the target.</li>
<li><strong>Scheduler</strong> places Pods that fit. The rest are <code>Pending</code>: HPA adds Pods, never machines.</li>
<li><strong>Karpenter</strong> groups the Pending Pods and starts a node that fits their requests, affinity and tolerations. Usually around a minute.</li>
<li><strong>Image pull, app start, readiness:</strong> seconds in Go, longer in a JVM.</li>
</ol>
<p>So two minutes can pass before help arrives, and until then the Pods you have carry the load. Keep room for that gap: a lower HPA target, a few low-priority placeholder Pods, or scaling ahead on a schedule.</p>
<p><strong>On the way down</strong> HPA waits 5 minutes by default, and then Karpenter <em>consolidates</em>: it moves Pods together and removes nodes. A strict PodDisruptionBudget (how many Pods may be moved at once), a <code>karpenter.sh/do-not-disrupt</code> annotation or tight affinity can stop it.</p>
<p>You now know every dial. Where should each one point on the first day?</p>`,
      `<p>נניח שהתעבורה מכפילה את עצמה עכשיו. העזרה מגיעה דרך חמש חוליות, וכל אחת מחכה לקודמת:</p>
<ol>
<li><strong>מטריקות:</strong> metrics-server דוגם בערך כל 15 שניות, וה-HPA בודק כל 15 שניות.</li>
<li><strong>HPA</strong> מעלה את מספר ה-replicas. הוא מתעלם משינוי של עד 10% מהיעד.</li>
<li><strong>Scheduler</strong> ממקם את ה-Pods שיש להם מקום. השאר <code>Pending</code>: ה-HPA מוסיף Pods, אף פעם לא מכונות.</li>
<li><strong>Karpenter</strong> מקבץ את ה-Pods שמחכים ומרים node שמתאים ל-requests, ל-affinity ול-tolerations שלהם. בדרך כלל בערך דקה.</li>
<li><strong>הורדת image, עליית האפליקציה ו-readiness:</strong> שניות ב-Go, יותר ב-JVM.</li>
</ol>
<p>כלומר יכולות לעבור שתי דקות עד שהעזרה מגיעה, ועד אז ה-Pods הקיימים נושאים את העומס. משאירים מקום לפער הזה: יעד HPA נמוך יותר, כמה Pods ממלאי מקום עם priority נמוך, או scaling מראש לפי שעה.</p>
<p><strong>בדרך למטה</strong> ה-HPA מחכה 5 דקות כברירת מחדל, ואז Karpenter עושה <em>consolidation</em>: מקרב Pods זה לזה ומוריד nodes. PodDisruptionBudget קפדני (כמה Pods מותר להזיז בבת אחת), annotation בשם <code>karpenter.sh/do-not-disrupt</code> או affinity הדוק יכולים לעצור אותו.</p>
<p>עכשיו אתה מכיר את כל הכפתורים. איפה כדאי לשים כל אחד מהם ביום הראשון?</p>`),
    sec("A sane starting setup", "סידור התחלתי סביר",
      `<p>No setup fits everyone, but this one rarely hurts. Read it from top to bottom, since each row depends on the ones above it:</p>
<table><tr><th>Piece</th><th>Start with</th></tr><tr><td>CPU request</td><td>about p95 of usage over at least a week, plus a margin</td></tr><tr><td>Memory request</td><td>close to the peak, plus a margin. Request equals limit for critical services.</td></tr><tr><td>CPU limit</td><td>often none for latency-sensitive services, as requests still guarantee a fair share. Set one for untrusted or batch work.</td></tr><tr><td>Memory limit</td><td>always</td></tr><tr><td>HPA</td><td>stateless services, on traffic or queue length where you can</td></tr><tr><td>VPA</td><td><code>Off</code>, read the recommendations first</td></tr><tr><td>Nodes</td><td>one general NodePool with many instance types. A separate one only for GPUs or special needs.</td></tr><tr><td>PDB</td><td>allows at least one pod to move</td></tr></table>
<p>The first two rows carry most of the weight. A <strong>request that is too low</strong> gives you crowded nodes, throttling and evictions. <strong>Too high</strong>, and you get half-empty nodes and a bill. Karpenter packs wrong numbers perfectly, so fix Pods first, and nodes after them.</p>
<p>Even with a good setup there will be a night when everything breaks together. How do you read it?</p>`,
      `<p>אין סידור שמתאים לכולם, אבל זה כמעט אף פעם לא מזיק. קרא מלמעלה למטה, כי כל שורה נשענת על השורות שמעליה:</p>
<table><tr><th>רכיב</th><th>ממה מתחילים</th></tr><tr><td>CPU request</td><td>בערך p95 של השימוש לאורך שבוע לפחות, ועוד מרווח</td></tr><tr><td>Memory request</td><td>קרוב לשיא, ועוד מרווח. בשירות קריטי ה-request שווה ל-limit.</td></tr><tr><td>CPU limit</td><td>לעיתים קרובות בלי, בשירות שרגיש ל-latency, כי ה-request עדיין מבטיח חלק הוגן. כן מגדירים לקוד לא מהימן או ל-batch.</td></tr><tr><td>Memory limit</td><td>תמיד</td></tr><tr><td>HPA</td><td>לשירותים stateless, ועדיף לפי תעבורה או אורך תור</td></tr><tr><td>VPA</td><td>במצב <code>Off</code>, וקודם קוראים את ההמלצות</td></tr><tr><td>Nodes</td><td>NodePool כללי אחד עם הרבה סוגי מכונות. נפרד רק ל-GPU או לצורך מיוחד.</td></tr><tr><td>PDB</td><td>כזה שמאפשר לפחות ל-pod אחד לזוז</td></tr></table>
<p>שתי השורות הראשונות נושאות את רוב המשקל. <strong>request נמוך מדי</strong> נותן nodes צפופים, throttling ופינויים. <strong>request גבוה מדי</strong> נותן nodes חצי ריקים וחשבון גבוה. Karpenter אורז בצורה מושלמת גם מספרים לא נכונים, ולכן קודם מתקנים Pods, ורק אחריהם nodes.</p>
<p>גם עם סידור טוב יגיע לילה שבו הכול נשבר ביחד. איך קוראים אותו?</p>`),
    sec("Triage: traffic x10, slow, OOMKilled and Pending", "אבחון: תעבורה פי 10, איטי, OOMKilled ו-Pending",
      `<p>Traffic grew ten times, and all the symptoms appear together. They are often three different problems, one for each layer. Stop the damage first, and then split them:</p>
<ol>
<li><strong>Protect users:</strong> shed or rate-limit load, turn off expensive features. Adding Pods to a system that retries can make it worse.</li>
<li><strong>Pending:</strong> <code>kubectl describe pod</code> shows why. Not enough CPU or memory means nodes are coming, or that a NodePool limit, a cloud quota or free subnet IPs ran out. A taint or affinity means no node will ever fit.</li>
<li><strong>OOMKilled:</strong> did the <em>container</em> pass its limit, or did the <em>node</em> run out? More requests per Pod means more memory per Pod, so cap concurrency and raise the limit. Each killed Pod pushes its traffic to the others.</li>
<li><strong>Still slow while healthy Pods have free CPU:</strong> the bottleneck is elsewhere. Look at the database connections, a downstream service, locks or throttling. More Pods open more connections and hurt the database.</li>
</ol>
<p>Back to the two complaints we started with. The machines were bought for promises that nobody used. The fix begins with honest requests, continues with HPA on a signal that VPA doesn't move, and only then reaches the nodes.</p>
<p>You can play this incident in the <a href="#/oncall/k8s-traffic-x10">on-call simulator</a>. If everything is managed from Git, continue with <a href="#/lesson/k8s-autoscaler-vs-gitops">autoscalers next to GitOps</a>.</p>`,
      `<p>התעבורה גדלה פי עשרה, וכל הסימפטומים מופיעים ביחד. לרוב אלה שלוש בעיות שונות, אחת לכל שכבה. קודם עוצרים את הנזק, ואז מפרידים ביניהן:</p>
<ol>
<li><strong>מגינים על המשתמשים:</strong> מגבילים קצב או דוחים חלק מהעומס, ומכבים פיצ'רים יקרים. הוספת Pods למערכת שעושה retries יכולה להחמיר את המצב.</li>
<li><strong>Pending:</strong> הפקודה <code>kubectl describe pod</code> מראה למה. מחסור ב-CPU או בזיכרון אומר ש-nodes בדרך, או שהגענו לקצה של ה-limit ב-NodePool, של ה-quota בענן או של כתובות ה-IP ב-subnet. אם הסיבה היא taint או affinity, אף node לא יתאים.</li>
<li><strong>OOMKilled:</strong> האם ה-<em>container</em> עבר את ה-limit שלו, או שהזיכרון של ה-<em>node</em> נגמר? יותר בקשות לכל Pod אומר יותר זיכרון לכל Pod, ולכן מגבילים מקביליות ומעלים את ה-limit. כל Pod שנהרג מעביר את התעבורה שלו לאחרים.</li>
<li><strong>עדיין איטי, ול-Pods תקינים יש CPU פנוי:</strong> צוואר הבקבוק במקום אחר. בודקים חיבורים ל-DB, שירות שתלויים בו, מנעולים ו-throttling. עוד Pods פותחים עוד חיבורים ופוגעים ב-DB.</li>
</ol>
<p>נחזור לשתי התלונות שפתחנו בהן. המכונות נקנו בשביל הבטחות שאף אחד לא ניצל. התיקון מתחיל ב-requests אמיתיים, ממשיך ב-HPA לפי סיגנל שה-VPA לא מזיז, ורק אז מגיע ל-nodes.</p>
<p>אפשר לשחק את התקלה הזאת ב-<a href="#/oncall/k8s-traffic-x10">סימולטור ה-on-call</a>. אם הכול אצלך מנוהל מ-Git, המשך אל <a href="#/lesson/k8s-autoscaler-vs-gitops">autoscalers לצד GitOps</a>.</p>`)
  ],
  diagram: "traffic up\n   |\n   v\nHPA / KEDA: more pods ---> scheduler: fits? -- yes --> running\n                               |\n                               no (Pending)\n                               v\n                     Karpenter: new node ---> pods scheduled\n\ntraffic down ---> HPA removes pods ---> Karpenter consolidates nodes\n\nVPA / rightsizing sits underneath: it sets the request that all of them read",
  handsOn: [
    { cmd: "kubectl top pod -n shop --containers", what: b("Real usage. Compare it with the requests in the next command.", "השימוש בפועל. משווים ל-requests בפקודה הבאה.") },
    { cmd: "kubectl get pods -n shop -o custom-columns='POD:.metadata.name,CPU:.spec.containers[*].resources.requests.cpu,MEM:.spec.containers[*].resources.requests.memory,QOS:.status.qosClass'", what: b("Requests and QoS class of every pod.", "ה-requests ורמת ה-QoS של כל pod.") },
    { cmd: "kubectl describe hpa api -n shop | sed -n '/Metrics/,$p'", what: b("Current against target, and the last scaling decisions with their reasons.", "הערך הנוכחי מול היעד, וההחלטות האחרונות עם הסיבות.") },
    { cmd: "kubectl get events -A --field-selector reason=FailedScheduling --sort-by=.lastTimestamp | tail", what: b("Why pods are Pending right now.", "למה pods נמצאים עכשיו ב-Pending.") }
  ],
  mnemonic: b("How big, how many, how many machines. Everyone reads the request.", "כמה גדול, כמה עותקים, כמה מכונות. וכולם קוראים את ה-request."),
  pitfalls: [
    b("Scaling on memory with HPA. Most runtimes don't give memory back, so replicas go up and stay up.", "HPA לפי זיכרון. רוב ה-runtimes לא מחזירים זיכרון, ולכן מספר ה-replicas עולה ולא יורד."),
    b("Turning on consolidation before fixing requests. You get a neat packing of wrong numbers, and evictions at the next peak.", "הפעלת consolidation לפני שתיקנו requests. מקבלים אריזה מסודרת של מספרים שגויים, ופינויים בשיא הבא."),
    b("A PDB with <code>minAvailable: 100%</code>. No node can be drained, so there is no consolidation and upgrades get stuck.", "PDB עם <code>minAvailable: 100%</code>. אי אפשר לרוקן שום node, ולכן אין consolidation והשדרוגים נתקעים."),
    b("A missing CPU request on one sidecar. The HPA can't compute utilization for the pod and shows <code>&lt;unknown&gt;</code>.", "CPU request שחסר ב-sidecar אחד. ה-HPA לא יכול לחשב ניצול ל-pod, ומציג <code>&lt;unknown&gt;</code>.")
  ],
  interview: [
    { q: b("HPA added pods, but they stay Pending. Why?", "ה-HPA הוסיף pods, אבל הם נשארים ב-Pending. למה?"), a: b("HPA changes the replica count and nothing else. Either there is no capacity, or a scheduling rule blocks them. If it is capacity, Karpenter or Cluster Autoscaler should add a node, so I check their logs, NodePool limits, the cloud quota and subnet IPs.", "ה-HPA משנה רק את מספר ה-replicas. או שאין קיבולת, או שכלל שיבוץ חוסם אותם. אם זו קיבולת, Karpenter או Cluster Autoscaler אמורים להוסיף node, ולכן אני בודק את הלוגים שלהם, את ה-limits של ה-NodePool, את ה-quota בענן ואת כתובות ה-IP ב-subnet.") },
    { q: b("The service is slow and the CPU graph shows 30%. What do you check first?", "השירות איטי וגרף ה-CPU מראה 30%. מה בודקים קודם?"), a: b("Throttling: throttled periods out of all periods. An average hides short bursts. If that's it, I raise or remove the CPU limit and keep the request right. If not, the pod is waiting for something: a dependency, I/O, a lock or a connection pool.", "throttling: כמה חלונות נחנקו מתוך כל החלונות. ממוצע מסתיר פרצים קצרים. אם זו הסיבה, אני מעלה או מסיר את ה-CPU limit ומשאיר request נכון. אם לא, ה-pod מחכה למשהו: תלות, I/O, מנעול או connection pool.") },
    { q: b("How would you choose the right request?", "איך היית קובע request נכון?"), a: b("From the distribution over time, not the average. CPU: a high percentile such as p95 plus a margin, because being wrong only slows things. Memory: near the peak plus a margin, because being wrong kills. The window must include a weekly cycle, and an OOM should raise it immediately.", "לפי ההתפלגות לאורך זמן ולא לפי הממוצע. ב-CPU: אחוזון גבוה כמו p95 ועוד מרווח, כי טעות רק מאטה. בזיכרון: קרוב לשיא ועוד מרווח, כי טעות הורגת. החלון חייב לכלול מחזור שבועי, ו-OOM צריך להעלות את הערך מיד.") }
  ],
  quiz: [
    { q: b("3 pods, request 200m, each using 180m, HPA target 60%. How many pods?", "יש 3 pods, ה-request הוא 200m, כל אחד משתמש ב-180m, ויעד ה-HPA הוא 60%. כמה pods נקבל?"), options: [b("3", "3"), b("4", "4"), b("5", "5"), b("6", "6")], answer: 2, explain: b("180/200 = 90%. 3 x 90 / 60 = 4.5, rounded up to 5.", "180 מתוך 200 הם 90%. החישוב 3 x 90 / 60 נותן 4.5, ומעגלים למעלה ל-5.") },
    { q: b("VPA doubles the CPU request while traffic is steady. What does an HPA on CPU do?", "ה-VPA מכפיל את ה-CPU request כשהתעבורה קבועה. מה עושה HPA לפי CPU?"), options: [b("Removes pods", "מוריד pods"), b("Adds pods", "מוסיף pods"), b("Nothing", "כלום"), b("Adds nodes", "מוסיף nodes")], answer: 0, explain: b("The same usage is now a smaller percentage of the request.", "אותו שימוש הוא עכשיו אחוז קטן יותר מה-request.") },
    { q: b("What does Karpenter look at when it chooses a machine?", "על מה Karpenter מסתכל כשהוא בוחר מכונה?"), options: [b("Average CPU of the cluster", "ממוצע ה-CPU של ה-cluster"), b("Limits of running pods", "ה-limits של pods שרצים"), b("The HPA target", "היעד של ה-HPA"), b("Requests and scheduling rules of pending pods", "ה-requests וכללי השיבוץ של pods שמחכים")], answer: 3, explain: b("That's why inflated requests become oversized nodes.", "לכן requests מנופחים הופכים ל-nodes גדולים מדי.") },
    { q: b("Which pod is evicted first when a node runs out of memory?", "איזה pod מפונה ראשון כשהזיכרון ב-node נגמר?"), options: [b("Guaranteed", "Guaranteed"), b("BestEffort", "BestEffort"), b("The oldest", "הישן ביותר"), b("The one with the highest limit", "זה עם ה-limit הגבוה ביותר")], answer: 1, explain: b("It requested nothing, so any use is above its request.", "הוא לא ביקש כלום, ולכן כל שימוש הוא מעל ה-request שלו.") }
  ],
  related: ["k8s-resources", "k8s-autoscaling", "k8s-hpa-deep", "k8s-node-autoprovisioning", "k8s-keda", "k8s-autoscaler-vs-gitops"]
});

// ------------------------------------------------------------------ 3. Autoscalers vs GitOps
INFRA.lessons.push({
  id: "k8s-autoscaler-vs-gitops", track: "kubernetes", order: 34, icon: "🤝", level: 3, minutes: 10,
  title: b("Who Owns This Field? Autoscalers Next to GitOps", "של מי השדה הזה? Autoscalers לצד GitOps"),
  tldr: b("Git keeps the intent (image, config, policy, bounds) and a controller keeps the measured value (replicas, CPU, memory). Trouble starts only when both write the same field. Give each field one owner: leave it out of Git, change the pod and not the Deployment, or tell Argo CD to ignore it.",
          "ב-Git נשארת הכוונה (image, תצורה, מדיניות וגבולות), וה-controller מחזיק את הערך שנמדד (replicas, CPU וזיכרון). הבעיה מתחילה רק כששניהם כותבים לאותו שדה. לכל שדה נותנים בעלים אחד: משאירים אותו מחוץ ל-Git, משנים את ה-pod ולא את ה-Deployment, או אומרים ל-Argo CD להתעלם ממנו."),
  intro: b(`<p>Your team has a clear rule: whatever isn't in Git doesn't exist. Then somebody proposes a tool that changes CPU and memory requests in production by itself, according to real usage. One reviewer says it breaks everything GitOps is for.</p>
<p>Before you agree, ask who owns each field. By the end you'll be able to answer that, and to connect an autoscaler and Argo CD without the two fighting.</p>`,
    `<p>לצוות שלך יש כלל ברור: מה שלא נמצא ב-Git לא קיים. ואז מישהו מציע כלי שמשנה לבד בפרודקשן את ה-requests של CPU וזיכרון, לפי השימוש האמיתי. אחד המשתתפים ב-review אומר שזה שובר את כל מה ש-GitOps נועד לו.</p>
<p>לפני שאתה מסכים, שאל מי הבעלים של כל שדה. בסוף תוכל לענות על זה, ולחבר autoscaler ו-Argo CD בלי שהם יריבו.</p>`),
  analogy: b("The thermostat and the architect. The plans say 'this room stays between 20 and 24 degrees'. Nobody redraws the plans each time the heating turns on, and nobody lets the thermostat move walls.",
             "התרמוסטט והאדריכלית. בתוכנית כתוב 'בחדר הזה בין 20 ל-24 מעלות'. אף אחד לא משרטט מחדש בכל פעם שהחימום נדלק, ואף אחד לא נותן לתרמוסטט להזיז קירות."),
  sections: [
    sec("Does changing values at runtime break IaC?", "האם שינוי ערכים בזמן ריצה שובר IaC?",
      `<p>The tension is real, and you already live with the accepted answer. <strong>HPA changes replicas with no commit</strong>, and nobody says it breaks Git as the source of truth. Git holds the decision, and the cluster holds the result:</p>
<table><tr><th>In Git: intent</th><th>In the cluster: measured value</th></tr><tr><td>image, config, probes</td><td>replicas right now</td></tr><tr><td>min and max replicas</td><td>CPU and memory requests</td></tr><tr><td>policy: "at least 256Mi, 20% margin, don't touch the database"</td><td>which node it runs on</td></tr></table>
<p>The surprising entry is requests, because most of us keep them in Git. But a request is the result of a measurement, not a decision, and a number somebody guessed a year ago is not more correct because it is in Git.</p>
<p>So what goes wrong in practice?</p>`,
      `<p>המתח אמיתי, וכבר חיים עם התשובה המקובלת. <strong>ה-HPA משנה את מספר ה-replicas בלי commit</strong>, ואף אחד לא אומר שזה שובר את Git כמקור האמת. ב-Git נמצאת ההחלטה, וב-cluster נמצאת התוצאה:</p>
<table><tr><th>ב-Git: הכוונה</th><th>ב-cluster: הערך שנמדד</th></tr><tr><td>image, תצורה, probes</td><td>כמה replicas יש עכשיו</td></tr><tr><td>מינימום ומקסימום replicas</td><td>ה-requests של CPU וזיכרון</td></tr><tr><td>מדיניות: "לפחות 256Mi, מרווח של 20%, לא לגעת ב-DB"</td><td>על איזה node זה רץ</td></tr></table>
<p>הפריט המפתיע הוא ה-requests, כי רובנו שומרים אותם ב-Git. אבל request הוא תוצאה של מדידה ולא החלטה. מספר שמישהו ניחש לפני שנה לא נהיה נכון יותר כי הוא ב-Git.</p>
<p>אז מה משתבש בפועל?</p>`),
    sec("Where it really breaks", "איפה זה באמת נשבר",
      `<p>If the tool edits the <strong>Deployment</strong>, which Git also describes, three things can undo the change:</p>
<ul>
<li><strong>Argo CD</strong> sees drift. With self-heal it writes the old value back, the tool writes again, and each change of the pod template restarts Pods.</li>
<li><strong><code>helm upgrade</code></strong> applies the chart's value again at the next release. Helm 4 uses server-side apply for new releases, so it may stop on a conflict instead of overwriting quietly.</li>
<li><strong><code>kubectl apply</code></strong> from a pipeline does the same when the field is in the file.</li>
</ul>
<p>Kubernetes records who wrote each field in <code>metadata.managedFields</code>. Under <strong>server-side apply</strong>, two managers that set different values get a conflict, and that is better than a silent fight.</p>
<p>The root is always the same: two writers for one field. How do you get back to one?</p>`,
      `<p>אם הכלי משנה את ה-<strong>Deployment</strong>, שגם Git מתאר, שלושה דברים יכולים לבטל את השינוי:</p>
<ul>
<li><strong>Argo CD</strong> רואה סטייה. עם self-heal הוא מחזיר את הערך הישן, הכלי כותב שוב, וכל שינוי ב-pod template גורם ל-restart של Pods.</li>
<li><strong><code>helm upgrade</code></strong> מחיל שוב את הערך מה-chart בגרסה הבאה. Helm 4 משתמש ב-server-side apply ל-releases חדשים, ולכן הוא עלול לעצור על conflict במקום לדרוס בשקט.</li>
<li><strong><code>kubectl apply</code></strong> מתוך pipeline עושה אותו דבר, אם השדה נמצא בקובץ.</li>
</ul>
<p>Kubernetes רושם מי כתב כל שדה בתוך <code>metadata.managedFields</code>. עם <strong>server-side apply</strong>, שני מנהלים שקובעים ערכים שונים מקבלים conflict, וזה עדיף על מאבק שקט.</p>
<p>השורש תמיד זהה: שני כותבים לשדה אחד. איך חוזרים לאחד?</p>`),
    sec("Three ways to live together", "שלוש דרכים לחיות ביחד",
      `<p>There are three ways. As you compare them, ask what a developer who opens Git will see:</p>
<table><tr><th>Way</th><th>Good</th><th>Price</th></tr><tr><td><strong>Change the pod, not the Deployment.</strong> A mutating webhook at creation, or in-place resize while it runs.</td><td>The Deployment equals Git, so no drift and no rollout</td><td>Git doesn't show what runs. The webhook must fail open.</td></tr><tr><td><strong>Tell Argo CD to ignore the field</strong></td><td>Simple, explicit</td><td>Real drift in that field is hidden too</td></tr><tr><td><strong>Open a PR with new values</strong></td><td>Full history and review</td><td>Too slow for changes that happen every hour</td></tr></table>
<p>A <strong>mutating webhook</strong> is code that the API server calls before it saves a new Pod, and that may edit it. "Fail open" means that when the webhook is down, Pods are still created, with the values from Git.</p>
<p>If you choose the second way, don't forget the last line of this sample:</p>
${pre(`
# Argo CD Application
spec:
  ignoreDifferences:
    - group: apps
      kind: Deployment
      jqPathExpressions:
        - .spec.template.spec.containers[].resources.requests
  syncPolicy:
    syncOptions:
      - RespectIgnoreDifferences=true   # without it, a sync still writes the Git value`)}
<p><code>ignoreDifferences</code> alone only hides the difference, and the next sync still writes Git's value over the tool's.</p>
<p>For HPA the rule is simpler: remove <code>replicas</code> from the manifest. And what about resizing a Pod while it runs?</p>`,
      `<p>יש שלוש דרכים. כשאתה משווה, שאל מה יראה מפתח שפותח את ה-Git:</p>
<table><tr><th>דרך</th><th>יתרון</th><th>מחיר</th></tr><tr><td><strong>לשנות את ה-pod ולא את ה-Deployment.</strong> עם mutating webhook ביצירה, או in-place resize כשהוא רץ.</td><td>ה-Deployment זהה ל-Git, ולכן אין סטייה ואין rollout</td><td>ב-Git לא רואים מה רץ. ה-webhook חייב לאפשר יצירת pods גם כשהוא נופל.</td></tr><tr><td><strong>להגיד ל-Argo CD להתעלם מהשדה</strong></td><td>פשוט ומפורש</td><td>גם סטייה אמיתית באותו שדה מוסתרת</td></tr><tr><td><strong>לפתוח PR עם ערכים חדשים</strong></td><td>היסטוריה מלאה ו-review</td><td>איטי מדי לשינויים של כל שעה</td></tr></table>
<p><strong>mutating webhook</strong> הוא קוד שה-API server קורא לו לפני שהוא שומר Pod חדש, ושמותר לו לערוך אותו. כשהוא למטה, Pods חייבים עדיין להיווצר, עם הערכים מ-Git. לזה קוראים fail open.</p>
<p>אם בחרת בדרך השנייה, אל תשכח את השורה האחרונה בדוגמה:</p>
${pre(`
# Argo CD Application
spec:
  ignoreDifferences:
    - group: apps
      kind: Deployment
      jqPathExpressions:
        - .spec.template.spec.containers[].resources.requests
  syncPolicy:
    syncOptions:
      - RespectIgnoreDifferences=true   # without it, a sync still writes the Git value`)}
<p>ההגדרה <code>ignoreDifferences</code> לבדה רק מסתירה את ההבדל, וה-sync הבא עדיין כותב את הערך מ-Git על הערך של הכלי.</p>
<p>ב-HPA הכלל פשוט יותר: מוחקים את <code>replicas</code> מה-manifest. ומה לגבי שינוי גודל של Pod תוך כדי ריצה?</p>`),
    sec("In-place resize: what it can't do", "in-place resize: מה הוא לא יכול",
      `<p>In-place resize gives new requests to a Pod without replacing it. The command goes to the Pod's <code>resize</code> subresource:</p>
${pre(`kubectl patch pod api-7d9f --subresource resize --patch \\
  '{"spec":{"containers":[{"name":"api","resources":{"requests":{"cpu":"800m"},"limits":{"cpu":"1600m"}}}]}}'`)}
<p>When the node has room, that's all it takes. The limits:</p>
<ul>
<li>If the node has no room, the resize waits (<code>Deferred</code>) or can never fit (<code>Infeasible</code>).</li>
<li>The QoS class can't change.</li>
<li>Lowering a memory limit is refused while usage is above the new value. That check is best effort.</li>
<li>The app may not notice. A JVM fixes its heap at startup, so it needs a restart to use more memory.</li>
<li>The Deployment doesn't know. A replacement Pod starts with the old values, unless a webhook sets them.</li>
</ul>
<p>The last one matters most here: a resize lasts only as long as the Pod does, so it needs a webhook next to it.</p>`,
      `<p>in-place resize נותן requests חדשים ל-Pod בלי להחליף אותו. הפקודה פונה ל-subresource של ה-Pod בשם <code>resize</code>:</p>
${pre(`kubectl patch pod api-7d9f --subresource resize --patch \\
  '{"spec":{"containers":[{"name":"api","resources":{"requests":{"cpu":"800m"},"limits":{"cpu":"1600m"}}}]}}'`)}
<p>כשיש מקום ב-node, זה כל מה שצריך. אלה המגבלות:</p>
<ul>
<li>אם אין מקום ב-node, השינוי מחכה (<code>Deferred</code>) או שלעולם לא יתאים (<code>Infeasible</code>).</li>
<li>רמת ה-QoS לא יכולה להשתנות.</li>
<li>הורדה של memory limit נדחית כל עוד השימוש גבוה מהערך החדש. הבדיקה הזאת היא best effort.</li>
<li>האפליקציה לא תמיד מרגישה. ה-JVM קובע heap בעלייה, ולכן הוא צריך restart כדי לנצל יותר זיכרון.</li>
<li>ה-Deployment לא יודע. Pod מחליף עולה עם הערכים הישנים, אלא אם webhook קובע אותם.</li>
</ul>
<p>האחרונה היא החשובה כאן: resize מחזיק רק כל עוד ה-Pod חי, ולכן צריך לידו webhook.</p>`),
    sec("The price that remains", "המחיר שנשאר",
      `<p>Here the critic in the review was right: someone reading Git no longer sees what really runs. Pay for that on purpose:</p>
<ul>
<li><strong>History:</strong> every change with its reason and the numbers behind it.</li>
<li><strong>An off switch</strong> per workload and per cluster, that a developer can use at 3 a.m.</li>
<li><strong>Sane defaults in Git</strong>, for the day the tool is down or a new cluster starts empty.</li>
<li><strong>Bounds in Git:</strong> minimum, maximum and excluded workloads are reviewed like code.</li>
</ul>
<p>So the answer to the critic is: the tool may change the numbers, because Git still holds everything a person decided, and each field has one owner.</p>
<blockquote>💡 A good question for any tool that changes resources: "Do you change the pod or the Deployment, and where does a developer see what is really running?"</blockquote>
<p>Next: <a href="#/lesson/k8s-scaling-together">how requests, HPA, VPA and Karpenter work together</a>, or sync and self-heal in <a href="#/lesson/k8s-argocd">Argo CD in depth</a>.</p>`,
      `<p>כאן המתנגד מה-review צדק: מי שקורא ב-Git כבר לא רואה מה באמת רץ. משלמים על זה בכוונה:</p>
<ul>
<li><strong>היסטוריה:</strong> כל שינוי עם הסיבה ועם המספרים שמאחוריו.</li>
<li><strong>מתג כיבוי</strong> לכל workload ולכל cluster, שמפתח יכול להפעיל בשלוש בלילה.</li>
<li><strong>ערכי ברירת מחדל סבירים ב-Git</strong>, ליום שבו הכלי למטה או ש-cluster חדש עולה ריק.</li>
<li><strong>הגבולות ב-Git:</strong> מינימום, מקסימום ו-workloads שלא נוגעים בהם עוברים review כמו קוד.</li>
</ul>
<p>לכן התשובה למתנגד היא: לכלי מותר לשנות את המספרים, כי ב-Git עדיין נמצא כל מה שאדם החליט, ולכל שדה יש בעלים אחד.</p>
<blockquote>💡 שאלה טובה לכל כלי שמשנה משאבים: "אתם משנים את ה-Pod או את ה-Deployment, ואיפה המפתח רואה מה באמת רץ?"</blockquote>
<p>להמשך: <a href="#/lesson/k8s-scaling-together">איך requests, HPA, VPA ו-Karpenter עובדים ביחד</a>, או sync ו-self-heal בשיעור <a href="#/lesson/k8s-argocd">Argo CD לעומק</a>.</p>`)
  ],
  handsOn: [
    { cmd: "kubectl get deploy api -o yaml --show-managed-fields | grep -E 'manager:|operation:'", what: b("Who has written to this object.", "מי כתב לאובייקט הזה.") },
    { cmd: "kubectl apply --server-side --dry-run=server -f deploy.yaml", what: b("Find field conflicts before a real apply.", "למצוא conflicts על שדות לפני החלה אמיתית.") },
    { cmd: "argocd app diff my-app", what: b("What Argo CD considers drift right now.", "מה Argo CD מחשיב כסטייה כרגע.") }
  ],
  mnemonic: b("Git holds the range, the controller holds the number.", "ב-Git נמצא הטווח, אצל ה-controller נמצא המספר."),
  pitfalls: [
    b("<code>ignoreDifferences</code> alone only hides the diff. The next sync still writes Git's value unless <code>RespectIgnoreDifferences=true</code> is set.", "ההגדרה <code>ignoreDifferences</code> לבדה רק מסתירה את ההבדל. ה-sync הבא עדיין כותב את הערך מ-Git, אלא אם מגדירים <code>RespectIgnoreDifferences=true</code>."),
    b("A resource webhook with <code>failurePolicy: Fail</code>. When it is down, no pod in the cluster can start, including its own.", "webhook עם <code>failurePolicy: Fail</code>. כשהוא למטה, שום pod ב-cluster לא יכול לעלות, כולל ה-pod שלו."),
    b("Leaving <code>replicas: 3</code> in Git next to an HPA. Every sync at peak cuts 12 pods back to 3.", "השארת <code>replicas: 3</code> ב-Git לצד HPA. כל sync בשעת שיא מוריד מ-12 pods בחזרה ל-3.")
  ],
  interview: [
    { q: b("A tool changes requests in production. Doesn't that break GitOps?", "כלי משנה requests בפרודקשן. זה לא שובר GitOps?"), a: b("Not if each field has one owner. HPA already works this way with replicas. Git holds the intent and the bounds, and the controller holds the measured value. I prefer changing the pod at admission or in place, so the Deployment stays equal to Git. What I ask for in return is a change history, an off switch and sane defaults in Git.", "לא, אם לכל שדה יש בעלים אחד. ה-HPA כבר עובד ככה עם replicas. ב-Git נמצאות הכוונה והגבולות, ואצל ה-controller הערך שנמדד. אני מעדיף לשנות את ה-pod ביצירה או במקום, כדי שה-Deployment יישאר זהה ל-Git. בתמורה אני דורש היסטוריית שינויים, מתג כיבוי וערכי ברירת מחדל סבירים ב-Git.") }
  ],
  quiz: [
    { q: b("An HPA manages a Deployment that Argo CD syncs. What do you do with <code>replicas</code>?", "HPA מנהל Deployment ש-Argo CD מסנכרן. מה עושים עם <code>replicas</code>?"), options: [b("Set it to maxReplicas in Git", "קובעים ב-Git את maxReplicas"), b("Remove it from Git", "מוחקים אותו מ-Git"), b("Commit every change", "עושים commit לכל שינוי"), b("Turn off Argo CD", "מכבים את Argo CD")], answer: 1, explain: b("One owner per field: the HPA owns replicas.", "לכל שדה בעלים אחד: ה-HPA הוא הבעלים של replicas.") },
    { q: b("Why does changing the pod at admission cause no drift?", "למה שינוי ה-pod ביצירה לא גורם לסטייה?"), options: [b("Argo CD compares the Deployment, and that didn't change", "Argo CD משווה את ה-Deployment, והוא לא השתנה"), b("Webhooks commit to Git", "ה-webhook עושה commit ל-Git"), b("Pods are never compared with anything", "pods לא מושווים לשום דבר לעולם"), b("Argo CD trusts webhooks", "Argo CD סומך על webhooks")], answer: 0, explain: b("Git describes the Deployment. The pods are created from it.", "ב-Git מתואר ה-Deployment, וה-pods נוצרים ממנו.") },
    { q: b("After an in-place memory increase, a Java service still runs out of heap. Why?", "אחרי הגדלת זיכרון במקום, ל-service ב-Java עדיין נגמר ה-heap. למה?"), options: [b("The resize was not saved in Git", "השינוי לא נשמר ב-Git"), b("The kubelet ignores memory", "ה-kubelet מתעלם מזיכרון"), b("The maximum heap was set when the JVM started", "ה-heap המרבי נקבע כשה-JVM עלה"), b("QoS changed", "ה-QoS השתנה")], answer: 2, explain: b("The container got more memory. The JVM didn't recalculate.", "הקונטיינר קיבל יותר זיכרון. ה-JVM לא חישב מחדש.") }
  ],
  related: ["k8s-scaling-together", "k8s-argocd", "k8s-hpa-deep", "k8s-helm-gitops", "lang-java-essentials"]
});

// ------------------------------------------------------------------ 4. Kueue + GPU sharing
INFRA.lessons.push({
  id: "k8s-kueue-gpu-sharing", track: "kubernetes", order: 51, icon: "🎟️", level: 3, minutes: 11, tags: ["gpu"],
  title: b("Kueue and GPU Sharing: Queues, Quotas, MIG and Time-Slicing", "Kueue ושיתוף GPU: תורים, מכסות, MIG ו-time-slicing"),
  tldr: b("Kueue decides when a job may start: it holds the whole job until its team has quota. GPU sharing decides how many workloads use one card: MIG splits the hardware and isolates memory, time-slicing only takes turns. Reserved GPU memory is not the same as needed memory.",
          "Kueue מחליט מתי job מותר לו להתחיל: הוא מעכב את כולו עד שלצוות יש מכסה. שיתוף GPU מחליט כמה workloads משתמשים בכרטיס אחד: MIG מחלק את החומרה ומבודד זיכרון, ו-time-slicing רק מחלק תורות. זיכרון GPU תפוס הוא לא בהכרח זיכרון שצריך."),
  intro: b(`<p>Your company bought GPUs, and now everybody wants them. A training job is stuck with five of its eight Pods running. A notebook has held a whole card since yesterday. An inference team shows you "GPU memory 95%" and asks for more cards.</p>
<p>These are three different problems. By the end you'll be able to set up a fair queue with Kueue, share a card safely, and pick a scaling signal that follows the load.</p>`,
    `<p>החברה שלך קנתה GPU-ים, ועכשיו כולם רוצים אותם. job של אימון תקוע כשחמישה מתוך שמונת ה-Pods שלו רצים. notebook אחד מחזיק כרטיס שלם מאתמול. וצוות inference מראה לך גרף שכתוב בו "זיכרון GPU ב-95%" ומבקש עוד כרטיסים.</p>
<p>אלה שלוש בעיות שונות. בסוף תוכל להקים תור הוגן עם Kueue, לחלק כרטיס בלי סיכון מיותר, ולבחור סיגנל ל-scaling שעוקב אחרי העומס.</p>`),
  analogy: b("Kueue is the host at a busy restaurant, who seats a party of eight only when all eight chairs are free. MIG is a table with fixed partitions. Time-slicing is one table that guests share in turns, all with their plates on it.",
             "Kueue הוא המארח במסעדה עמוסה: הוא מושיב קבוצה של שמונה רק כשכל שמונת הכיסאות פנויים. MIG הוא שולחן עם מחיצות קבועות. ב-time-slicing יש שולחן אחד שיושבים בו בתורות, והצלחות של כולם נשארות עליו."),
  sections: [
    sec("The problem Kueue solves", "הבעיה ש-Kueue פותר",
      `<p>The Kubernetes scheduler places one Pod at a time, first come first served. It doesn't know which Pods belong together. For batch work that hurts in two ways:</p>
<ul>
<li>A training job needs 8 GPU Pods. Five start and three are Pending. Five expensive GPUs wait and do nothing.</li>
<li>One team submits 200 jobs on Sunday morning and everyone else waits until Tuesday.</li>
</ul>
<p>Kueue sits <strong>before</strong> the scheduler. It keeps a job suspended until the quota can hold all of it, and then lets the normal scheduler place the Pods. So where do you write down who may have how much?</p>`,
      `<p>ה-scheduler של Kubernetes ממקם Pod אחד בכל פעם, לפי סדר ההגעה. הוא לא יודע אילו Pods שייכים יחד. בעבודות batch זה כואב בשתי דרכים:</p>
<ul>
<li>job של אימון צריך 8 Pods עם GPU. חמישה התחילו ושלושה ב-Pending. חמישה GPU-ים יקרים מחכים ולא עושים כלום.</li>
<li>צוות אחד שולח 200 jobs ביום ראשון בבוקר, וכל השאר מחכים עד יום שלישי.</li>
</ul>
<p>Kueue יושב <strong>לפני</strong> ה-scheduler. הוא משאיר את ה-job מושהה עד שהמכסה יכולה להכיל את כולו, ואז ה-scheduler הרגיל ממקם את ה-Pods. אז איפה כותבים למי מגיע כמה?</p>`),
    sec("Four objects", "ארבעה אובייקטים",
      `<p>The rules are split into four objects:</p>
<table><tr><th>Object</th><th>Who</th><th>Says</th></tr><tr><td><code>ResourceFlavor</code></td><td>platform team</td><td>which kind of node: A100, spot, on-demand</td></tr><tr><td><code>ClusterQueue</code></td><td>platform team</td><td>the quota for each flavor</td></tr><tr><td><code>LocalQueue</code></td><td>in the team's namespace</td><td>where the team submits</td></tr><tr><td>Cohort</td><td>a shared name</td><td>these queues may lend each other unused quota</td></tr></table>
<p>Here is a queue with 8 GPUs of its own and permission to borrow 8 more, and a job that uses it:</p>
${pre(`
apiVersion: kueue.x-k8s.io/v1beta2
kind: ClusterQueue
metadata: { name: research }
spec:
  cohortName: ml
  namespaceSelector: {}
  resourceGroups:
    - coveredResources: ["nvidia.com/gpu"]
      flavors:
        - name: a100
          resources:
            - { name: nvidia.com/gpu, nominalQuota: 8, borrowingLimit: 8 }
---
apiVersion: batch/v1
kind: Job
metadata:
  name: train
  labels: { kueue.x-k8s.io/queue-name: research-queue }   # the only change for the user`)}
<p>The label names a LocalQueue, which points to the ClusterQueue above. Our training job now starts with all eight Pods or not at all. But each of them still takes a whole card. What if it needs only a part?</p>`,
      `<p>הכללים מחולקים לארבעה אובייקטים:</p>
<table><tr><th>אובייקט</th><th>מי מגדיר</th><th>מה הוא אומר</th></tr><tr><td><code>ResourceFlavor</code></td><td>צוות הפלטפורמה</td><td>איזה סוג node: למשל A100, spot או on-demand</td></tr><tr><td><code>ClusterQueue</code></td><td>צוות הפלטפורמה</td><td>המכסה לכל flavor</td></tr><tr><td><code>LocalQueue</code></td><td>ב-namespace של הצוות</td><td>לאן הצוות שולח</td></tr><tr><td>Cohort</td><td>שם משותף</td><td>התורים האלה יכולים להשאיל זה לזה מכסה פנויה</td></tr></table>
<p>הנה תור עם 8 GPU-ים משלו ורשות לשאול עוד 8, ואחריו job שמשתמש בו:</p>
${pre(`
apiVersion: kueue.x-k8s.io/v1beta2
kind: ClusterQueue
metadata: { name: research }
spec:
  cohortName: ml
  namespaceSelector: {}
  resourceGroups:
    - coveredResources: ["nvidia.com/gpu"]
      flavors:
        - name: a100
          resources:
            - { name: nvidia.com/gpu, nominalQuota: 8, borrowingLimit: 8 }
---
apiVersion: batch/v1
kind: Job
metadata:
  name: train
  labels: { kueue.x-k8s.io/queue-name: research-queue }   # the only change for the user`)}
<p>ה-label נוקב בשם של LocalQueue, שמצביע על ה-ClusterQueue שלמעלה. ה-job של האימון מתחיל עכשיו עם כל שמונת ה-Pods, או לא מתחיל בכלל. אבל כל אחד מהם עדיין לוקח כרטיס שלם. ומה אם מספיק לו חלק?</p>`),
    sec("Sharing one GPU: MIG, time-slicing, MPS", "לחלק GPU אחד: MIG, time-slicing ו-MPS",
      `<p>By default a container gets a whole GPU: <code>nvidia.com/gpu: 1</code>. You can't ask for 0.5, and a small model on an 80 GB card wastes most of it. When you compare the ways to share, start from the memory column:</p>
<table><tr><th></th><th>How</th><th>Memory isolated?</th><th>Good for</th></tr><tr><td><strong>MIG</strong></td><td>The card is split in hardware, up to 7 parts</td><td>yes</td><td>production, several teams</td></tr><tr><td><strong>Time-slicing</strong></td><td>Workloads take turns</td><td>no: one can use all the memory and crash the others</td><td>dev, notebooks</td></tr><tr><td><strong>MPS</strong></td><td>Processes run at the same time through one server</td><td>limits, but weaker fault isolation</td><td>many small trusted inference jobs</td></tr></table>
<p>With time-slicing, everyone's data stays on the card the whole time. That's an acceptable risk for our notebook, and not for two production teams.</p>
<p>MIG exists only on some data-center cards, and the part sizes are fixed. Newer clusters can also describe device needs with <strong>Dynamic Resource Allocation</strong> (DRA) instead of a plain count.</p>
<p>That leaves the inference team, with a card that looks full.</p>`,
      `<p>כברירת מחדל קונטיינר מקבל GPU שלם: <code>nvidia.com/gpu: 1</code>. אי אפשר לבקש 0.5, ומודל קטן על כרטיס של 80 GB מבזבז את רובו. כשאתה משווה בין הדרכים לחלוק, התחל מהעמודה של הזיכרון:</p>
<table><tr><th></th><th>איך</th><th>הזיכרון מבודד?</th><th>למה זה מתאים</th></tr><tr><td><strong>MIG</strong></td><td>הכרטיס מחולק בחומרה, עד 7 חלקים</td><td>כן</td><td>פרודקשן, כמה צוותים</td></tr><tr><td><strong>Time-slicing</strong></td><td>ה-workloads עובדים בתורות</td><td>לא: אחד יכול לתפוס את כל הזיכרון ולהפיל את האחרים</td><td>פיתוח ו-notebooks</td></tr><tr><td><strong>MPS</strong></td><td>תהליכים רצים באותו זמן דרך שרת אחד</td><td>יש מגבלות, אבל בידוד תקלות חלש יותר</td><td>הרבה עבודות inference קטנות ומהימנות</td></tr></table>
<p>ב-time-slicing ה-workloads מתחלפים על המעבד, אבל הנתונים של כולם נשארים על הכרטיס כל הזמן. בשביל ה-notebook שלנו זה סיכון סביר, ובשביל שני צוותים בפרודקשן לא.</p>
<p>MIG קיים רק בחלק מהכרטיסים ל-data center, וגודל החלקים קבוע. ב-clusters חדשים אפשר גם לתאר את הצורך עם <strong>Dynamic Resource Allocation</strong> (DRA) במקום מספר פשוט.</p>
<p>נשאר צוות ה-inference, עם כרטיס שנראה מלא.</p>`),
    sec("Why 'GPU memory 95%' tells you little", "למה 'זיכרון GPU ב-95%' לא אומר הרבה",
      `<p>The card looks full because software fills it on purpose. An inference server such as vLLM takes most of the card at startup and keeps it as a pool for the <strong>KV cache</strong> (what the model remembers of the text it has read), whether it serves one user or a hundred.</p>
<p>The setting is <code>--gpu-memory-utilization</code>. Its default was 0.9 for a long time, and current versions on CUDA use 1.0, so check the version you run. Memory is therefore always "full", and CPU is always low. Look at what moves with load:</p>
<ul>
<li>requests waiting in the queue</li>
<li>time to first token</li>
<li>the share of the KV cache in use</li>
</ul>
<p>Scale on the queue or on time to first token. New replicas load many gigabytes of weights, so they take minutes, and you need to start early.</p>
<p>So the training job goes through Kueue and starts whole, the notebook moves to a time-sliced card, and the inference team gets a graph of waiting requests, with more cards only if that one grows.</p>
<p>Next: <a href="#/lesson/ai-llm-serving">serving LLMs</a> and the size of the KV cache, or <a href="#/lesson/k8s-gpu-inference">GPU and LLM inference on Kubernetes</a>.</p>`,
      `<p>הכרטיס נראה מלא כי התוכנה ממלאת אותו בכוונה. שרת inference כמו vLLM תופס את רוב הכרטיס בעלייה ושומר אותו כמאגר ל-<strong>KV cache</strong> (מה שהמודל זוכר מהטקסט שקרא), גם כשיש משתמש אחד וגם כשיש מאה.</p>
<p>ההגדרה היא <code>--gpu-memory-utilization</code>. במשך הרבה זמן ברירת המחדל הייתה 0.9, ובגרסאות הנוכחיות על CUDA היא 1.0, ולכן כדאי לבדוק את הגרסה שלך. הזיכרון תמיד "מלא", וה-CPU תמיד נמוך. הסתכל על מה שזז עם העומס:</p>
<ul>
<li>כמה בקשות מחכות בתור</li>
<li>הזמן עד ה-token הראשון</li>
<li>איזה חלק מה-KV cache בשימוש</li>
</ul>
<p>עושים scaling לפי התור או לפי הזמן עד ה-token הראשון. replica חדש טוען הרבה גיגה-בייטים של משקלים, וזה לוקח דקות. לכן מתחילים מוקדם.</p>
<p>כך ה-job של האימון עובר דרך Kueue ומתחיל שלם, ה-notebook עובר לכרטיס עם time-slicing, וצוות ה-inference מקבל גרף של בקשות שמחכות, ועוד כרטיסים רק אם הגרף הזה עולה.</p>
<p>להמשך: <a href="#/lesson/ai-llm-serving">הגשת LLMs</a> והגודל של ה-KV cache, או <a href="#/lesson/k8s-gpu-inference">GPU ו-LLM inference על Kubernetes</a>.</p>`)
  ],
  handsOn: [
    { cmd: "kubectl get clusterqueue,localqueue -A", what: b("Queues, with pending and admitted workloads.", "התורים, וכמה workloads מחכים או התקבלו בכל אחד.") },
    { cmd: "kubectl get workloads -n research && kubectl describe workload -n research NAME", what: b("The Workload object says why a job is still waiting.", "אובייקט ה-Workload מסביר למה ה-job עדיין מחכה.") },
    { cmd: "kubectl get nodes -o custom-columns='NODE:.metadata.name,GPU:.status.allocatable.nvidia\\.com/gpu'", what: b("How many GPUs each node offers. With time-slicing the number is multiplied, the memory isn't.", "כמה GPU-ים כל node מציע. ב-time-slicing המספר מוכפל, הזיכרון לא.") }
  ],
  mnemonic: b("Kueue: when. MIG: walls. Time-slicing: turns.", "Kueue קובע מתי. MIG בונה קירות. time-slicing מחלק תורות."),
  pitfalls: [
    b("A job without the queue label skips Kueue and takes GPUs outside the quota. Configure Kueue to manage unlabelled jobs, or block them with a policy.", "job בלי ה-label של התור עוקף את Kueue ותופס GPU מחוץ למכסה. מגדירים ל-Kueue לנהל גם jobs בלי label, או חוסמים אותם עם policy."),
    b("Time-slicing between teams in production. One out-of-memory error takes down its neighbours.", "time-slicing בין צוותים בפרודקשן. שגיאת זיכרון אחת מפילה את השכנים."),
    b("Autoscaling inference on CPU, or on used GPU memory. Neither follows the load.", "autoscaling ל-inference לפי CPU או לפי זיכרון GPU תפוס. אף אחד מהם לא עוקב אחרי העומס.")
  ],
  interview: [
    { q: b("Is Kueue a replacement for the scheduler or for Karpenter?", "האם Kueue מחליף את ה-scheduler או את Karpenter?"), a: b("Neither. Kueue decides when a whole job may start, based on quota. The scheduler decides where each pod goes. Karpenter decides which machines exist. In order: admission, placement, capacity.", "אף אחד מהם. Kueue מחליט מתי job שלם יכול להתחיל, לפי מכסה. ה-scheduler מחליט לאן כל pod הולך. Karpenter מחליט אילו מכונות קיימות. לפי הסדר: אישור כניסה, מיקום, קיבולת.") },
    { q: b("Ten teams share expensive GPUs that sit at 20% use. What would you do?", "עשרה צוותים חולקים GPU-ים יקרים שמנוצלים ב-20%. מה היית עושה?"), a: b("First measure who holds cards and what they really use. Batch goes through Kueue with per-team quota and borrowing, so idle quota gets used. Small inference models move to MIG parts. Notebooks get time-slicing and an idle timeout. Then I report cost per team.", "קודם מודדים מי מחזיק כרטיסים ובכמה הוא באמת משתמש. batch עובר דרך Kueue עם מכסה לכל צוות והשאלה, כדי שמכסה פנויה תנוצל. מודלים קטנים של inference עוברים לחלקי MIG. notebooks מקבלים time-slicing וכיבוי אחרי חוסר פעילות. ואז מדווחים עלות לכל צוות.") }
  ],
  quiz: [
    { q: b("What does Kueue do with a job that doesn't fit the quota?", "מה Kueue עושה עם job שלא נכנס למכסה?"), options: [b("Deletes it", "מוחק אותו"), b("Keeps it suspended until there is room for all of it", "משאיר אותו מושהה עד שיש מקום לכולו"), b("Starts half of its pods", "מפעיל חצי מה-pods"), b("Adds nodes by itself", "מוסיף nodes בעצמו")], answer: 1, explain: b("Admission covers the whole job, so no GPUs wait for missing partners.", "האישור הוא לכל ה-job, ולכן GPU-ים לא מחכים לשותפים חסרים.") },
    { q: b("Which option isolates GPU memory in hardware?", "איזו אפשרות מבודדת זיכרון GPU בחומרה?"), options: [b("Time-slicing", "Time-slicing"), b("CPU limits", "CPU limits"), b("MIG", "MIG"), b("A namespace", "namespace")], answer: 2, explain: b("Time-sliced workloads share the same memory.", "workloads ב-time-slicing חולקים את אותו זיכרון.") },
    { q: b("What is a good scaling signal for LLM inference?", "מה סיגנל טוב ל-scaling של LLM inference?"), options: [b("Requests waiting in the queue", "בקשות שמחכות בתור"), b("CPU utilization", "ניצול CPU"), b("GPU memory in use", "זיכרון GPU תפוס"), b("Number of nodes", "מספר ה-nodes")], answer: 0, explain: b("The queue grows with load. Reserved memory stays constant.", "התור גדל עם העומס. הזיכרון השמור נשאר קבוע.") }
  ],
  related: ["k8s-gpu-inference", "ai-llm-serving", "ai-gpu-clusters", "k8s-jobs-cronjobs", "k8s-scaling-together"]
});

// ------------------------------------------------------------------ on-call scenario
INFRA.scenarios.push({
  id: "k8s-traffic-x10", icon: "🌊",
  title: b("Traffic x10: slow, OOMKilled and Pending at once", "תעבורה פי 10: איטי, OOMKilled ו-Pending ביחד"),
  start: "s1",
  steps: {
    s1: { text: b("<p>20 nodes, and traffic just grew 10 times. HPA is adding pods and Karpenter is starting nodes, but p99 keeps rising. What first?</p>", "<p>יש 20 nodes, והתעבורה גדלה עכשיו פי 10. ה-HPA מוסיף pods ו-Karpenter מרים nodes, אבל ה-p99 ממשיך לעלות. מה קודם?</p>"),
      data: "checkout   p99 4.8s (SLO 400ms)   errors 11%\npods: 38 Running, 14 Pending, 9 restarts in 5m (OOMKilled)\nclient retries: 3x on timeout",
      choices: [
        { label: b("Raise maxReplicas from 60 to 300", "להעלות את maxReplicas מ-60 ל-300"), next: "s1b", score: -5, feedback: b("Pods are already Pending. More replicas won't start, and those that do will open more database connections.", "כבר יש pods ב-Pending. עוד replicas לא יעלו, ואלה שכן יפתחו עוד חיבורים ל-DB.") },
        { label: b("Rate-limit at the gateway and cut client retries, then look at each symptom", "להגביל קצב ב-gateway ולצמצם retries, ואז לבדוק כל סימפטום"), next: "s2", score: 15, feedback: b("Right. Retries multiply the load. Serving part of the users well beats failing everyone.", "נכון. ה-retries מכפילים את העומס. עדיף לשרת היטב חלק מהמשתמשים מאשר להכשיל את כולם.") },
        { label: b("Restart the deployment", "לעשות restart ל-deployment"), next: "s1b", score: -10, feedback: b("A restart removes warm capacity at the worst moment.", "restart מוריד קיבולת חמה ברגע הכי גרוע.") } ] },
    s1b: { text: b("<p>It got worse: errors are at 24%. The retries are now most of the traffic.</p>", "<p>המצב החמיר: 24% שגיאות. רוב התעבורה עכשיו היא retries.</p>"),
      choices: [ { label: b("Rate-limit and cut the retries", "להגביל קצב ולצמצם retries"), next: "s2", score: 5, feedback: b("Good. Stop the amplification first.", "טוב. קודם עוצרים את ההכפלה.") } ] },
    s2: { text: b("<p>Errors stop growing. Now the Pending pods.</p>", "<p>השגיאות הפסיקו לעלות. עכשיו ה-pods שב-Pending.</p>"),
      data: "$ kubectl describe pod checkout-x7k2p\nWarning  FailedScheduling  0/26 nodes are available: 26 Insufficient memory.\n\n$ kubectl logs -n karpenter deploy/karpenter | tail -1\nlimits exceeded for nodepool general: memory 832Gi >= 832Gi",
      choices: [
        { label: b("Wait, Karpenter needs a minute", "לחכות, Karpenter צריך דקה"), next: "s2", score: -5, feedback: b("Read its log: it hit the NodePool limit. It will never add a node.", "קרא את הלוג שלו: הוא הגיע ל-limit של ה-NodePool. הוא לא יוסיף node אף פעם.") },
        { label: b("Raise the NodePool memory limit after checking the cloud quota", "להעלות את ה-memory limit של ה-NodePool אחרי בדיקת ה-quota בענן"), next: "s3", score: 15, feedback: b("Right. The limit is a budget guard you set, and now you change it on purpose.", "נכון. ה-limit הוא הגנה על התקציב שאתה הגדרת, ועכשיו משנים אותו בכוונה.") },
        { label: b("Delete the memory requests so that pods fit", "למחוק את ה-memory requests כדי שה-pods ייכנסו"), next: "lose", score: -20, feedback: b("The scheduler now packs pods with no idea of their memory. Nodes run out, and evictions start.", "ה-scheduler דוחס עכשיו pods בלי לדעת כמה זיכרון הם צריכים. ה-nodes מתמלאים ומתחילים פינויים.") } ] },
    s3: { text: b("<p>New nodes join. Pods are still OOMKilled, with memory following the number of concurrent requests.</p>", "<p>nodes חדשים מצטרפים. עדיין יש OOMKilled, והזיכרון עולה יחד עם מספר הבקשות המקבילות.</p>"),
      data: "in-flight requests per pod   40 -> 310\ncontainer memory             420Mi -> 1024Mi (limit 1Gi)\nnode memory                  61%",
      choices: [
        { label: b("Cap concurrent requests per pod and raise the memory limit and request", "להגביל בקשות מקבילות לכל pod, ולהעלות memory limit ו-request"), next: "s4", score: 15, feedback: b("Right. The node is fine, so the container passed its own limit, and unbounded concurrency is the cause.", "נכון. ב-node יש מקום, כלומר ה-container עבר את ה-limit שלו, והסיבה היא מקביליות בלי גבול.") },
        { label: b("It's a memory leak: roll back the last release", "זו דליפת זיכרון: לחזור לגרסה הקודמת"), next: "s3", score: -5, feedback: b("A leak grows with time. This follows the load.", "דליפה גדלה עם הזמן. כאן הזיכרון עוקב אחרי העומס.") },
        { label: b("Remove the memory limit", "להסיר את ה-memory limit"), next: "s3", score: -10, feedback: b("Then one pod can take down its neighbours on the node.", "אז pod אחד יכול להפיל את השכנים שלו על אותו node.") } ] },
    s4: { text: b("<p>All pods are Running with 35% CPU and no throttling, but p99 is still 2 seconds.</p>", "<p>כל ה-pods ב-Running, עם 35% CPU ובלי throttling, אבל ה-p99 עדיין 2 שניות.</p>"),
      data: "db pool wait p99     1.7s\npostgres connections 500 / 500\nslowest span         SELECT ... FROM carts  (1.9s, 1.7s of it waiting for a connection)",
      choices: [
        { label: b("Add more pods", "להוסיף עוד pods"), next: "lose", score: -15, feedback: b("Each pod opens more connections to a database that is already full.", "כל pod פותח עוד חיבורים ל-DB שכבר מלא.") },
        { label: b("Put a connection pooler in front, shrink the pool per pod and cache cart reads", "להוסיף connection pooler, להקטין את ה-pool לכל pod ולשמור קריאות של עגלה ב-cache"), next: "win", score: 20, feedback: b("Right. The bottleneck moved to the database, where more pods only hurt.", "נכון. צוואר הבקבוק עבר ל-DB, ושם עוד pods רק מזיקים.") },
        { label: b("Raise the CPU limit", "להעלות את ה-CPU limit"), next: "s4", score: -5, feedback: b("CPU is at 35% without throttling. The time is spent waiting.", "ה-CPU ב-35% בלי throttling. הזמן הולך על המתנה.") } ] },
    win: { text: b("<p>p99 is back to 310 ms and you lift the rate limit step by step. Follow-ups: alert on the NodePool limit, load-test at 10x, scale on requests per second and set a connection budget per service.</p>", "<p>ה-p99 חזר ל-310 ms, ואתה מסיר את הגבלת הקצב בהדרגה. להמשך: התראה על ה-limit של ה-NodePool, בדיקת עומס פי 10, scaling לפי בקשות לשנייה, ותקציב חיבורים לכל שירות.</p>"), end: "win" },
    lose: { text: b("<p>The failure spread to healthy parts of the system. Three symptoms had three causes: a NodePool limit, unbounded concurrency and a full database. Try again and separate them.</p>", "<p>התקלה התפשטה לחלקים תקינים במערכת. לשלושת הסימפטומים היו שלוש סיבות: limit של NodePool, מקביליות בלי גבול ו-DB מלא. נסה שוב, והפרד ביניהן.</p>"), end: "lose" }
  },
  lessons: ["k8s-scaling-together", "k8s-node-autoprovisioning", "k8s-resources", "staff-overload-metastable"]
});

// ------------------------------------------------------------------ design case
window.INFRA.designs = window.INFRA.designs || [];
INFRA.designs.push({
  id: "sd-preview-environments", icon: "🪄", level: 2,
  title: b("A preview environment for every pull request", "סביבת preview לכל pull request"),
  prompt: b("Design a platform that gives every pull request its own running environment with a URL, and cleans it up without anyone asking. 300 engineers, 40 services, one Kubernetes platform team.", "תכנן פלטפורמה שנותנת לכל pull request סביבה רצה משלו עם URL, ומנקה אותה בלי שאף אחד יבקש. 300 מהנדסים, 40 שירותים וצוות פלטפורמה אחד על Kubernetes."),
  clarify: [
    b("How many PRs are open at once, and how long do they live?", "כמה PRs פתוחים במקביל, וכמה זמן הם חיים?"),
    b("Does a preview need all 40 services, or only the changed one?", "סביבה צריכה את כל 40 השירותים, או רק את זה שהשתנה?"),
    b("Does it need a database, and with what data?", "צריך DB, ועם אילו נתונים?"),
    b("Who may open the URL: engineers only, or customers too?", "מי יכול לפתוח את ה-URL: רק מהנדסים, או גם לקוחות?"),
    b("What is the monthly budget, and who pays when it is passed?", "מה התקציב החודשי, ומי משלם כשעוברים אותו?")
  ],
  functional: [
    b("Opening a PR creates an environment, and the URL appears in the PR.", "פתיחת PR יוצרת סביבה, וה-URL מופיע ב-PR."),
    b("Every push updates it.", "כל push מעדכן אותה."),
    b("Closing the PR, or 48 hours without activity, deletes it.", "סגירת ה-PR, או 48 שעות בלי פעילות, מוחקות אותה."),
    b("A team adds a new service with one file in its repo.", "צוות מוסיף שירות חדש עם קובץ אחד ב-repo שלו.")
  ],
  nonFunctional: [
    b("p90 from push to working URL is under 5 minutes.", "p90 מ-push ועד URL עובד הוא פחות מ-5 דקות."),
    b("One preview cannot reach another, or production.", "סביבה אחת לא יכולה להגיע לאחרת או לפרודקשן."),
    b("Nothing is left behind: no orphans older than a day.", "שום דבר לא נשאר מאחור: אין שאריות בנות יותר מיום."),
    b("Cost is visible per team and has a cap.", "העלות גלויה לכל צוות, ויש לה תקרה.")
  ],
  estimates: b(
    "<p>300 engineers with about 0.5 open PRs each: <strong>150 environments</strong>. If each runs only the changed service with 2 pods of 100m and 256Mi, that is 300 pods, 30 CPUs and 75 GiB: about <strong>5 nodes</strong> of 8 CPUs and 32 GiB with headroom.</p><p>If each one ran all 40 services it would be 12,000 pods. That single question changes the design by 40 times. Scaling idle previews to zero outside working hours saves about two thirds more.</p>",
    "<p>300 מהנדסים עם בערך 0.5 PR פתוח לכל אחד: <strong>150 סביבות</strong>. אם כל סביבה מריצה רק את השירות שהשתנה, עם 2 pods של 100m ו-256Mi, מקבלים 300 pods, 30 CPU ו-75 GiB. זה בערך <strong>5 nodes</strong> של 8 CPU ו-32 GiB, כולל מרווח.</p><p>אם כל סביבה הייתה מריצה את כל 40 השירותים, היינו מקבלים 12,000 pods. השאלה האחת הזו משנה את התכנון פי 40. הורדה לאפס מחוץ לשעות העבודה חוסכת עוד כשני שלישים.</p>"),
  api: "kind: PreviewEnv            # one per PR, created by CI\nspec:\n  repo: shop/checkout\n  pr: 412\n  image: registry/checkout@sha256:...\n  ttl: 48h\n  data: seed-small\nstatus:\n  url: https://pr-412.checkout.preview.example.dev\n  conditions: [Ready]",
  dataModel: "PreviewEnv (CRD, the source of truth)\nnamespace pr-412-checkout: labels team, repo, pr, expires-at\nquota per team: max environments, max CPU",
  diagram: "PR opened --> CI: build image --> create/update PreviewEnv\n                                        |\n                                        v\n                               preview controller\n                 namespace + quota + NetworkPolicy + Helm release + URL\n                                        |\n                      status.url --> comment on the PR\n\nPR closed / TTL passed --> delete PreviewEnv --> finalizer --> DNS, DB branch, namespace\n\nrequest --> wildcard DNS + cert --> gateway --> pr-412\n                                        \\--> shared stable services for everything that didn't change",
  deepDives: [
    { h: b("Only the change, plus a shared baseline", "רק מה שהשתנה, ועוד בסיס משותף"), body: b("<p>Run the changed service in its own namespace, and send every other call to one shared, stable environment. A header such as <code>x-preview: pr-412</code> travels with the request, so a shared service that needs to call checkout reaches the preview version.</p><p>The price: every service must pass the header on. OpenTelemetry baggage does this if tracing is already there. Teams that change a shared schema need a full environment.</p>", "<p>מריצים את השירות שהשתנה ב-namespace משלו, ומפנים כל קריאה אחרת לסביבה יציבה אחת שמשותפת לכולם. header כמו <code>x-preview: pr-412</code> עובר עם הבקשה. כך שירות משותף שצריך לקרוא ל-checkout מגיע לגרסת ה-preview.</p><p>המחיר: כל שירות חייב להעביר את ה-header הלאה. אם כבר יש tracing, ה-baggage של OpenTelemetry עושה את זה. צוות שמשנה schema משותפת צריך סביבה מלאה.</p>") },
    { h: b("Cleanup is the hard part", "הניקוי הוא החלק הקשה"), body: b("<p>CI jobs get cancelled and webhooks get lost, so never depend on a 'PR closed' event alone. Three layers: the event, a TTL that the controller checks, and a nightly job that compares environments with open PRs.</p><p>A finalizer removes what lives outside the cluster: DNS records and database branches. This is why a controller fits better than a script.</p>", "<p>jobs של CI מתבטלים ו-webhooks הולכים לאיבוד, ולכן לא מסתמכים רק על האירוע 'PR נסגר'. שלוש שכבות: האירוע, TTL שה-controller בודק, ו-job לילי שמשווה בין סביבות לבין PRs פתוחים.</p><p>finalizer מוחק את מה שמחוץ ל-cluster: רשומות DNS ועותקי DB. לכן controller מתאים כאן יותר מ-script.</p>") },
    { h: b("Data and security", "נתונים ואבטחה"), body: b("<p>Never copy production data. Use a small seed or a masked snapshot, with one database or schema per preview. Copy-on-write branches make that fast.</p><p>A PR is code nobody has reviewed yet. Put previews on a separate cluster or account, with default-deny network policy, no production credentials, a short-lived identity and sign-in on every URL. Forks from outside the company get nothing without approval.</p>", "<p>לא מעתיקים נתוני פרודקשן. משתמשים בנתוני דוגמה קטנים או ב-snapshot ממוסך, עם DB או schema לכל סביבה. עותקים מסוג copy-on-write עושים את זה מהר.</p><p>PR הוא קוד שאף אחד עוד לא בדק. שמים את הסביבות ב-cluster או בחשבון נפרד, עם network policy שחוסמת כברירת מחדל, בלי הרשאות לפרודקשן, עם זהות קצרת חיים והתחברות בכל URL. fork מחוץ לחברה לא מקבל כלום בלי אישור.</p>") }
  ],
  tradeoffs: [
    b("A custom controller gives TTL, quota and status. An Argo CD ApplicationSet with a pull request generator is much less code. Start with ApplicationSet and write a controller when you need more.", "controller משלך נותן TTL, מכסות ו-status. ApplicationSet של Argo CD עם pull request generator הוא הרבה פחות קוד. מתחילים איתו, וכותבים controller כשצריך יותר."),
    b("A shared baseline is cheap and can be broken by one bad deploy. Full copies are isolated and cost 40 times more.", "בסיס משותף הוא זול, אבל deploy גרוע אחד שובר אותו לכולם. עותק מלא מבודד, ועולה פי 40."),
    b("Scale to zero saves money and makes the first click slow. Wake it when the reviewer opens the PR.", "ירידה לאפס חוסכת כסף ומאטה את הקליק הראשון. אפשר להעיר את הסביבה כשה-reviewer פותח את ה-PR.")
  ],
  followUps: [
    { q: b("How do you know the platform succeeded?", "איך יודעים שהפלטפורמה הצליחה?"), a: b("Share of PRs whose URL was actually opened, p90 from push to URL, PR review time before and after, cost per PR, and number of orphans. An environment nobody opens is waste.", "איזה חלק מה-PRs קיבלו כניסה אמיתית ל-URL, מה ה-p90 מ-push ועד URL, זמן ה-review לפני ואחרי, עלות לכל PR ומספר השאריות. סביבה שאף אחד לא פותח היא בזבוז.") },
    { q: b("The cluster fills up on release day. What gives?", "ה-cluster מתמלא ביום של release. על מה מוותרים?"), a: b("Previews have low priority and a quota per team. When a team passes it, its oldest idle environment goes to sleep and the PR says so. CI jobs are never evicted for previews.", "ל-previews יש priority נמוך ומכסה לכל צוות. כשצוות עובר אותה, הסביבה הישנה ביותר שלא בשימוש נרדמת, וה-PR מודיע על כך. jobs של CI אף פעם לא מפונים לטובת previews.") },
    { q: b("A PR includes a database migration. What happens?", "ה-PR כולל migration ל-DB. מה קורה?"), a: b("That preview gets its own database branch and runs the migration there. A failed migration fails the preview, so this also tests the migration before merge.", "הסביבה הזו מקבלת עותק DB משלה ומריצה עליו את ה-migration. אם הוא נכשל, הסביבה נכשלת, וכך גם בודקים את ה-migration לפני ה-merge.") }
  ],
  related: ["k8s-operator-build", "cicd-fast-reliable", "k8s-argocd", "staff-platform-engineering"]
});

G("Level-based reconcile", "k8s-operator-build", "A controller reacts to the current state and not to single events, so a missed event does no harm.", "ה-controller מגיב למצב הנוכחי ולא לאירוע בודד, ולכן אירוע שהתפספס לא מזיק.", ["level-based", "level-triggered"]);
G("Owner reference", "k8s-operator-build", "A link from a child object to its parent. Deleting the parent deletes the child.", "קישור מאובייקט ילד להורה שלו. כשההורה נמחק, גם הילד נמחק.", ["ownerReferences", "owner references"]);
G("Leader election", "k8s-operator-build", "Several copies run, and one holds a lease and works while the rest wait.", "כמה עותקים רצים, אחד מחזיק lease ועובד, והשאר מחכים.");
G("Consolidation (Karpenter)", "k8s-scaling-together", "Moving pods together so that nodes can be removed or replaced by cheaper ones.", "קירוב pods זה לזה, כדי שאפשר יהיה להוריד nodes או להחליף אותם בזולים יותר.");
G("In-place resize", "k8s-autoscaler-vs-gitops", "Changing the CPU or memory of a running pod without recreating it. Stable since Kubernetes 1.35.", "שינוי CPU או זיכרון של pod שרץ בלי ליצור אותו מחדש. יציב מאז Kubernetes 1.35.", ["in-place pod resize"]);
G("Server-side apply", "k8s-autoscaler-vs-gitops", "The API server merges changes and records which manager owns each field, reporting conflicts.", "ה-API server ממזג שינויים, רושם איזה מנהל הוא הבעלים של כל שדה, ומדווח על conflicts.");
G("Kueue", "k8s-kueue-gpu-sharing", "A Kubernetes job queue: it holds whole jobs until their team's quota has room.", "תור jobs ל-Kubernetes: הוא מעכב job שלם עד שיש מקום במכסה של הצוות.");
G("Time-slicing (GPU)", "k8s-kueue-gpu-sharing", "Several workloads take turns on one GPU, without memory isolation.", "כמה workloads עובדים בתורות על GPU אחד, בלי בידוד זיכרון.");
})();
