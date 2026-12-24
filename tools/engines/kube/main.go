//go:build js

// Command dojo bundles the real Kubernetes, Helm and kustomize code for the browser:
// strict decoding, defaulting and validation as in the API server, CRD schemas (Argo CD, Rollouts) with CEL,
// Pod Security admission, Helm rendering and lint. ApplicationSet generators are re-implemented here.
package main

import (
	"bytes"
	"context"
	_ "embed"
	"encoding/json"
	"fmt"
	"io"
	"io/fs"
	"log"
	"log/slog"
	"os"
	"path"
	"path/filepath"
	"regexp"
	"sort"
	"strings"
	"text/template"
	_ "time/tzdata" // the browser has no time zone files

	"github.com/Masterminds/sprig/v3"

	hcommon "helm.sh/helm/v4/pkg/chart/common"
	hutil "helm.sh/helm/v4/pkg/chart/common/util"
	"helm.sh/helm/v4/pkg/chart/v2/lint"
	"helm.sh/helm/v4/pkg/chart/v2/loader"
	chartutil "helm.sh/helm/v4/pkg/chart/v2/util"
	"helm.sh/helm/v4/pkg/engine"
	"helm.sh/helm/v4/pkg/strvals"

	corev1 "k8s.io/api/core/v1"
	"k8s.io/apiextensions-apiserver/pkg/apis/apiextensions"
	extv1 "k8s.io/apiextensions-apiserver/pkg/apis/apiextensions/v1"
	structural "k8s.io/apiextensions-apiserver/pkg/apiserver/schema"
	extcel "k8s.io/apiextensions-apiserver/pkg/apiserver/schema/cel"
	extdefault "k8s.io/apiextensions-apiserver/pkg/apiserver/schema/defaulting"
	"k8s.io/apiextensions-apiserver/pkg/apiserver/schema/pruning"
	extval "k8s.io/apiextensions-apiserver/pkg/apiserver/validation"
	metav1 "k8s.io/apimachinery/pkg/apis/meta/v1"
	"k8s.io/apimachinery/pkg/runtime"
	"k8s.io/apimachinery/pkg/runtime/schema"
	kjson "k8s.io/apimachinery/pkg/runtime/serializer/json"
	"k8s.io/apimachinery/pkg/util/validation/field"
	psaapi "k8s.io/pod-security-admission/api"
	"k8s.io/pod-security-admission/policy"

	"k8s.io/kubernetes/pkg/api/legacyscheme"
	podutil "k8s.io/kubernetes/pkg/api/pod"
	"k8s.io/kubernetes/pkg/apis/admissionregistration"
	_ "k8s.io/kubernetes/pkg/apis/admissionregistration/install"
	admval "k8s.io/kubernetes/pkg/apis/admissionregistration/validation"
	"k8s.io/kubernetes/pkg/apis/apps"
	_ "k8s.io/kubernetes/pkg/apis/apps/install"
	appsval "k8s.io/kubernetes/pkg/apis/apps/validation"
	"k8s.io/kubernetes/pkg/apis/autoscaling"
	_ "k8s.io/kubernetes/pkg/apis/autoscaling/install"
	hpaval "k8s.io/kubernetes/pkg/apis/autoscaling/validation"
	"k8s.io/kubernetes/pkg/apis/batch"
	_ "k8s.io/kubernetes/pkg/apis/batch/install"
	batchval "k8s.io/kubernetes/pkg/apis/batch/validation"
	"k8s.io/kubernetes/pkg/apis/core"
	_ "k8s.io/kubernetes/pkg/apis/core/install"
	coreval "k8s.io/kubernetes/pkg/apis/core/validation"
	"k8s.io/kubernetes/pkg/apis/networking"
	_ "k8s.io/kubernetes/pkg/apis/networking/install"
	netval "k8s.io/kubernetes/pkg/apis/networking/validation"
	kpolicy "k8s.io/kubernetes/pkg/apis/policy"
	_ "k8s.io/kubernetes/pkg/apis/policy/install"
	policyval "k8s.io/kubernetes/pkg/apis/policy/validation"
	"k8s.io/kubernetes/pkg/apis/rbac"
	_ "k8s.io/kubernetes/pkg/apis/rbac/install"
	rbacval "k8s.io/kubernetes/pkg/apis/rbac/validation"
	"k8s.io/kubernetes/pkg/apis/scheduling"
	_ "k8s.io/kubernetes/pkg/apis/scheduling/install"
	schedval "k8s.io/kubernetes/pkg/apis/scheduling/validation"
	"k8s.io/kubernetes/pkg/apis/storage"
	_ "k8s.io/kubernetes/pkg/apis/storage/install"
	storageval "k8s.io/kubernetes/pkg/apis/storage/validation"

	"sigs.k8s.io/kustomize/api/krusty"
	"sigs.k8s.io/kustomize/kyaml/filesys"
	"sigs.k8s.io/yaml"
)

//go:embed crds.json
var crdJSON []byte

type request struct {
	Op      string            `json:"op"` // apply | helm | kustomize | appset | psa | admit
	Files   map[string]string `json:"files"`
	Dir     string            `json:"dir"`
	Yaml    string            `json:"yaml"`
	Release string            `json:"release"`
	NS      string            `json:"namespace"`
	Values  []string          `json:"values"` // values files inside the work dir
	Set     []string          `json:"set"`
	ValObj  map[string]any    `json:"valuesObject"`
	Upgrade bool              `json:"upgrade"`
	Rev     int               `json:"revision"`
	KubeVer string            `json:"kubeVersion"`
	Level   string            `json:"level"`
	// admit
	Objects   []map[string]any  `json:"objects"`
	OldObject map[string]any    `json:"oldObject"`
	Operation string            `json:"operation"`
	NSLabels  map[string]string `json:"nsLabels"`
	// appset
	Clusters []map[string]any `json:"clusters"`
	Dirs     []string         `json:"dirs"`
}

type object struct {
	File   string         `json:"file"`
	Obj    map[string]any `json:"obj"`            // as written
	Full   map[string]any `json:"full,omitempty"` // with the defaults the API server fills in
	Errors []string       `json:"errors"`
}
type response struct {
	OK      bool              `json:"ok"`
	Text    string            `json:"text"`
	Errors  []string          `json:"errors"`
	Objects []object          `json:"objects"`
	Files   map[string]string `json:"files,omitempty"`
	Notes   string            `json:"notes,omitempty"`
	Lint    []string          `json:"lint,omitempty"`
}

func handle(b []byte) any {
	log.SetOutput(io.Discard)
	slog.SetDefault(slog.New(slog.NewTextHandler(io.Discard, nil)))
	var q request
	if err := json.Unmarshal(b, &q); err != nil {
		return map[string]any{"ok": false, "crash": err.Error()}
	}
	if q.NS == "" {
		q.NS = "default"
	}
	r := &response{Errors: []string{}, Objects: []object{}}
	switch q.Op {
	case "apply":
		names := sortedKeys(q.Files)
		for _, n := range names {
			r.add(n, q.Files[n], q.NS)
		}
	case "helm":
		r.helm(q)
	case "kustomize":
		k := krusty.MakeKustomizer(krusty.MakeDefaultOptions())
		m, err := k.Run(filesys.MakeFsOnDisk(), q.Dir)
		if err != nil {
			r.Errors = append(r.Errors, "Error: "+err.Error())
			break
		}
		y, _ := m.AsYaml()
		r.Text = string(y)
		r.add("kustomize", string(y), q.NS)
	case "appset":
		r.appset(q)
	case "psa":
		r.psa(q)
	case "admit":
		r.admit(q)
	default:
		r.Errors = append(r.Errors, "unknown op "+q.Op)
	}
	r.OK = len(r.Errors) == 0
	for _, o := range r.Objects {
		r.OK = r.OK && len(o.Errors) == 0
	}
	return r
}

func sortedKeys[V any](m map[string]V) []string {
	out := make([]string, 0, len(m))
	for k := range m {
		out = append(out, k)
	}
	sort.Strings(out)
	return out
}

var docSep = regexp.MustCompile(`(?m)^---.*$`)

func (r *response) add(file, src, ns string) {
	for _, doc := range docSep.Split(src, -1) {
		var m map[string]any
		if err := yaml.Unmarshal([]byte(doc), &m); err != nil {
			r.Errors = append(r.Errors, fmt.Sprintf("error parsing %s: %s", file, strings.ReplaceAll(err.Error(), "error converting YAML to JSON: ", "")))
			continue
		}
		if len(m) == 0 {
			continue
		}
		if m["kind"] == "List" {
			l, _ := m["items"].([]any)
			for _, it := range l {
				if im, ok := it.(map[string]any); ok {
					r.Objects = append(r.Objects, check(file, im, ns))
				}
			}
			continue
		}
		r.Objects = append(r.Objects, check(file, m, ns))
	}
}

func nameOf(m map[string]any) string {
	md, _ := m["metadata"].(map[string]any)
	n, _ := md["name"].(string)
	return n
}

func check(file string, m map[string]any, ns string) object {
	o := object{File: file, Obj: m, Errors: []string{}}
	av, _ := m["apiVersion"].(string)
	kind, _ := m["kind"].(string)
	if av == "" || kind == "" {
		o.Errors = append(o.Errors, fmt.Sprintf("error validating data: [apiVersion not set or kind not set] in %s", file))
		return o
	}
	gvk := schema.FromAPIVersionAndKind(av, kind)
	raw, _ := json.Marshal(m)
	if !legacyscheme.Scheme.Recognizes(gvk) {
		return checkCR(o, gvk, m)
	}
	where := fmt.Sprintf("The %s %q is invalid: ", kind, nameOf(m))
	s := kjson.NewSerializerWithOptions(kjson.DefaultMetaFactory, legacyscheme.Scheme, legacyscheme.Scheme, kjson.SerializerOptions{Strict: true})
	obj, _, err := s.Decode(raw, &gvk, nil)
	if err != nil {
		o.Errors = append(o.Errors, fmt.Sprintf("Error from server (BadRequest): error when creating %q: %s in version %q cannot be handled as a %s: %s", file, kind, gvk.Version, kind, err))
		if obj == nil {
			return o
		}
	}
	legacyscheme.Scheme.Default(obj)
	if acc, ok := obj.(metav1.Object); ok && acc.GetNamespace() == "" && !clusterScoped[kind] {
		acc.SetNamespace(ns)
	}
	if fb, err := json.Marshal(obj); err == nil {
		_ = json.Unmarshal(fb, &o.Full)
		o.Full["apiVersion"], o.Full["kind"] = av, kind
	}
	in, err := legacyscheme.Scheme.ConvertToVersion(obj, schema.GroupVersion{Group: gvk.Group, Version: runtime.APIVersionInternal})
	if err != nil {
		o.Errors = append(o.Errors, where+err.Error())
		return o
	}
	for _, e := range validate(in) {
		o.Errors = append(o.Errors, where+e.Error())
	}
	return o
}

var clusterScoped = map[string]bool{"Namespace": true, "ClusterRole": true, "ClusterRoleBinding": true, "PriorityClass": true, "StorageClass": true, "IngressClass": true, "PersistentVolume": true, "Node": true, "ClusterRoleList": true, "RuntimeClass": true, "ValidatingAdmissionPolicy": true, "ValidatingAdmissionPolicyBinding": true, "ValidatingWebhookConfiguration": true, "MutatingWebhookConfiguration": true, "CSIDriver": true}

func tplOpts(t *core.PodTemplateSpec) coreval.PodValidationOptions {
	return podutil.GetValidationOptionsFromPodTemplate(t, nil)
}

func validate(in runtime.Object) field.ErrorList {
	switch x := in.(type) {
	case *core.Pod:
		return coreval.ValidatePodCreate(x, podutil.GetValidationOptionsFromPodSpecAndMeta(&x.Spec, nil, &x.ObjectMeta, nil))
	case *core.Service:
		if x.Spec.ClusterIP != "" && len(x.Spec.ClusterIPs) == 0 { // filled in on create
			x.Spec.ClusterIPs = []string{x.Spec.ClusterIP}
		}
		return coreval.ValidateServiceCreate(x)
	case *admissionregistration.ValidatingAdmissionPolicy:
		return admval.ValidateValidatingAdmissionPolicy(x)
	case *admissionregistration.ValidatingAdmissionPolicyBinding:
		return admval.ValidateValidatingAdmissionPolicyBinding(x)
	case *core.ConfigMap:
		return coreval.ValidateConfigMap(x)
	case *core.Secret:
		return coreval.ValidateSecret(x)
	case *core.Namespace:
		return coreval.ValidateNamespace(x)
	case *core.ServiceAccount:
		return coreval.ValidateServiceAccount(x)
	case *core.PersistentVolumeClaim:
		return coreval.ValidatePersistentVolumeClaim(x, coreval.PersistentVolumeClaimSpecValidationOptions{})
	case *core.ResourceQuota:
		return coreval.ValidateResourceQuota(x)
	case *core.LimitRange:
		return coreval.ValidateLimitRange(x)
	case *apps.Deployment:
		return appsval.ValidateDeployment(x, tplOpts(&x.Spec.Template))
	case *apps.ReplicaSet:
		return appsval.ValidateReplicaSet(x, tplOpts(&x.Spec.Template))
	case *apps.DaemonSet:
		return appsval.ValidateDaemonSet(x, tplOpts(&x.Spec.Template))
	case *apps.StatefulSet:
		return appsval.ValidateStatefulSet(x, appsval.StatefulSetValidationOptions{}, tplOpts(&x.Spec.Template))
	case *batch.Job:
		if x.Spec.Selector == nil { // what the API server generates on create
			x.UID = "dojo"
			l := map[string]string{"batch.kubernetes.io/controller-uid": "dojo", "controller-uid": "dojo", "batch.kubernetes.io/job-name": x.Name, "job-name": x.Name}
			if x.Spec.Template.Labels == nil {
				x.Spec.Template.Labels = map[string]string{}
			}
			for k, v := range l {
				x.Spec.Template.Labels[k] = v
			}
			x.Spec.Selector = &metav1.LabelSelector{MatchLabels: map[string]string{"batch.kubernetes.io/controller-uid": "dojo"}}
		}
		return batchval.ValidateJobCreate(x, batchval.JobValidationOptions{PodValidationOptions: tplOpts(&x.Spec.Template), RequirePrefixedLabels: true})
	case *batch.CronJob:
		return batchval.ValidateCronJobCreate(x, tplOpts(&x.Spec.JobTemplate.Spec.Template))
	case *autoscaling.HorizontalPodAutoscaler:
		return hpaval.ValidateHorizontalPodAutoscaler(x, hpaval.HorizontalPodAutoscalerSpecValidationOptions{MinReplicasLowerBound: 1})
	case *kpolicy.PodDisruptionBudget:
		return policyval.ValidatePodDisruptionBudget(x, policyval.PodDisruptionBudgetValidationOptions{})
	case *networking.NetworkPolicy:
		return netval.ValidateNetworkPolicy(x, netval.NetworkPolicyValidationOptions{})
	case *networking.Ingress:
		return netval.ValidateIngressCreate(x)
	case *networking.IngressClass:
		return netval.ValidateIngressClass(x)
	case *rbac.Role:
		return rbacval.ValidateRole(x)
	case *rbac.ClusterRole:
		return rbacval.ValidateClusterRole(x, rbacval.ClusterRoleValidationOptions{})
	case *rbac.RoleBinding:
		return rbacval.ValidateRoleBinding(x)
	case *rbac.ClusterRoleBinding:
		return rbacval.ValidateClusterRoleBinding(x)
	case *scheduling.PriorityClass:
		return schedval.ValidatePriorityClass(x)
	case *storage.StorageClass:
		return storageval.ValidateStorageClass(x)
	}
	return nil
}

// ---------- custom resources ----------
type crd struct {
	s  *structural.Structural
	v  extval.SchemaValidator
	ce *extcel.Validator
}

var (
	crdDocs  []extv1.CustomResourceDefinition
	crdCache = map[schema.GroupVersionKind]*crd{}
)

func crdFor(gvk schema.GroupVersionKind) (*crd, error) {
	if c := crdCache[gvk]; c != nil {
		return c, nil
	}
	if crdDocs == nil {
		if err := json.Unmarshal(crdJSON, &crdDocs); err != nil {
			return nil, err
		}
	}
	for _, d := range crdDocs {
		if d.Spec.Group != gvk.Group || d.Spec.Names.Kind != gvk.Kind {
			continue
		}
		for _, v := range d.Spec.Versions {
			if v.Name != gvk.Version || v.Schema == nil {
				continue
			}
			var in apiextensions.JSONSchemaProps
			if err := extv1.Convert_v1_JSONSchemaProps_To_apiextensions_JSONSchemaProps(v.Schema.OpenAPIV3Schema, &in, nil); err != nil {
				return nil, err
			}
			s, err := structural.NewStructural(&in)
			if err != nil {
				return nil, err
			}
			sv, _, err := extval.NewSchemaValidator(&in)
			if err != nil {
				return nil, err
			}
			c := &crd{s: s, v: sv, ce: extcel.NewValidator(s, true, 10000000)}
			crdCache[gvk] = c
			return c, nil
		}
	}
	return nil, nil
}

func checkCR(o object, gvk schema.GroupVersionKind, m map[string]any) object {
	c, err := crdFor(gvk)
	if err != nil {
		o.Errors = append(o.Errors, err.Error())
		return o
	}
	if c == nil {
		o.Errors = append(o.Errors, fmt.Sprintf("error: resource mapping not found for name: %q from %q: no matches for kind %q in version %q\nensure CRDs are installed first", nameOf(m), o.File, gvk.Kind, gvk.GroupVersion()))
		return o
	}
	full := runtime.DeepCopyJSON(normalize(m).(map[string]any))
	for _, p := range pruning.PruneWithOptions(full, c.s, true, structural.UnknownFieldPathOptions{TrackUnknownFieldPaths: true}) {
		o.Errors = append(o.Errors, fmt.Sprintf("Error from server (BadRequest): error when creating %q: %s in version %q cannot be handled as a %s: strict decoding error: unknown field %q", o.File, gvk.Kind, gvk.Version, gvk.Kind, p))
	}
	extdefault.Default(full, c.s)
	o.Full = full
	errs := extval.ValidateCustomResource(nil, full, c.v)
	ce, _ := c.ce.Validate(context.Background(), nil, c.s, full, nil, 10000000)
	for _, e := range append(errs, ce...) {
		o.Errors = append(o.Errors, fmt.Sprintf("The %s %q is invalid: %s", gvk.Kind, nameOf(m), e))
	}
	if nameOf(m) == "" {
		o.Errors = append(o.Errors, fmt.Sprintf("The %s is invalid: metadata.name: Required value: name or generateName is required", gvk.Kind))
	}
	return o
}

// normalize turns whole float64 numbers into int64, as the API machinery expects.
func normalize(v any) any {
	switch x := v.(type) {
	case map[string]any:
		for k, e := range x {
			x[k] = normalize(e)
		}
		return x
	case []any:
		for i, e := range x {
			x[i] = normalize(e)
		}
		return x
	case float64:
		if x == float64(int64(x)) {
			return int64(x)
		}
	}
	return v
}

// ---------- Pod Security admission ----------
func (r *response) psa(q request) {
	ev, err := policy.NewEvaluator(policy.DefaultChecks(), nil)
	if err != nil {
		r.Errors = append(r.Errors, err.Error())
		return
	}
	lv := psaapi.LevelVersion{Level: psaapi.Level(q.Level), Version: psaapi.LatestVersion()}
	for _, n := range sortedKeys(q.Files) {
		r.add(n, q.Files[n], q.NS)
	}
	for i := range r.Objects {
		o := &r.Objects[i]
		src := o.Full
		if src == nil {
			src = o.Obj
		}
		meta, spec := podOf(src)
		if spec == nil {
			continue
		}
		var ps corev1.PodSpec
		var pm metav1.ObjectMeta
		b, _ := json.Marshal(spec)
		_ = json.Unmarshal(b, &ps)
		b, _ = json.Marshal(meta)
		_ = json.Unmarshal(b, &pm)
		if a := policy.AggregateCheckResults(ev.EvaluatePod(lv, &pm, &ps)); !a.Allowed {
			o.Errors = append(o.Errors, fmt.Sprintf("violates PodSecurity \"%s:latest\": %s", q.Level, a.ForbiddenDetail()))
		}
	}
}

func podOf(m map[string]any) (map[string]any, map[string]any) {
	get := func(m map[string]any, p ...string) map[string]any {
		for _, k := range p {
			m, _ = m[k].(map[string]any)
		}
		return m
	}
	switch m["kind"] {
	case "Pod":
		return get(m, "metadata"), get(m, "spec")
	case "CronJob":
		return get(m, "spec", "jobTemplate", "spec", "template", "metadata"), get(m, "spec", "jobTemplate", "spec", "template", "spec")
	}
	return get(m, "spec", "template", "metadata"), get(m, "spec", "template", "spec")
}

// ---------- Helm ----------
func (r *response) helm(q request) {
	fail := func(err error) { r.Errors = append(r.Errors, "Error: "+err.Error()) }
	ch, err := loader.Load(q.Dir)
	if err != nil {
		fail(err)
		return
	}
	vals := map[string]any{}
	for _, f := range q.Values {
		b, err := os.ReadFile(f)
		if err != nil {
			fail(err)
			return
		}
		m := map[string]any{}
		if err := yaml.Unmarshal(b, &m); err != nil {
			fail(fmt.Errorf("failed to parse %s: %w", f, err))
			return
		}
		vals = loader.MergeMaps(vals, m)
	}
	if q.ValObj != nil {
		vals = loader.MergeMaps(vals, q.ValObj)
	}
	for _, s := range q.Set {
		if err := strvals.ParseInto(s, vals); err != nil {
			fail(fmt.Errorf("failed parsing --set data: %w", err))
			return
		}
	}
	for _, m := range lint.RunAll(q.Dir, vals, q.NS).Messages {
		r.Lint = append(r.Lint, m.Error())
	}
	if err := chartutil.ProcessDependencies(ch, vals); err != nil {
		fail(err)
		return
	}
	caps := hcommon.DefaultCapabilities.Copy()
	if q.KubeVer != "" {
		if kv, err := hcommon.ParseKubeVersion(q.KubeVer); err == nil {
			caps.KubeVersion = *kv
		}
	}
	if c := ch.Metadata.KubeVersion; c != "" && !chartutil.IsCompatibleRange(c, caps.KubeVersion.Version) {
		fail(fmt.Errorf("chart requires kubeVersion: %s which is incompatible with Kubernetes %s", c, caps.KubeVersion.Version))
		return
	}
	if q.Release == "" {
		q.Release = "demo"
	}
	if q.Rev == 0 {
		q.Rev = 1
	}
	rv, err := hutil.ToRenderValues(ch, vals, hcommon.ReleaseOptions{Name: q.Release, Namespace: q.NS, Revision: q.Rev, IsInstall: !q.Upgrade, IsUpgrade: q.Upgrade}, caps)
	if err != nil {
		fail(err)
		return
	}
	out, err := engine.Render(ch, rv)
	if err != nil {
		fail(err)
		return
	}
	r.Files = map[string]string{}
	for _, n := range sortedKeys(out) {
		if strings.HasSuffix(n, "NOTES.txt") {
			if n == path.Join(ch.Name(), "templates", "NOTES.txt") {
				r.Notes = out[n]
			}
			continue
		}
		if strings.HasPrefix(path.Base(n), "_") || strings.TrimSpace(out[n]) == "" {
			continue
		}
		r.Files[n] = out[n]
		r.Text += "---\n# Source: " + n + "\n" + strings.Trim(out[n], "\n") + "\n"
		r.add(n, out[n], q.NS)
	}
}

// ---------- ApplicationSet ----------
func (r *response) appset(q request) {
	r.add("appset", q.Yaml, "argocd")
	if len(r.Objects) != 1 || r.Objects[0].Obj["kind"] != "ApplicationSet" {
		r.Errors = append(r.Errors, "expected exactly one ApplicationSet")
		return
	}
	spec, _ := r.Objects[0].Obj["spec"].(map[string]any)
	useGo, _ := spec["goTemplate"].(bool)
	strict := false
	if l, ok := spec["goTemplateOptions"].([]any); ok {
		for _, x := range l {
			strict = strict || x == "missingkey=error"
		}
	}
	gens, _ := spec["generators"].([]any)
	seen := map[string]bool{}
	for _, g := range gens {
		gm, _ := g.(map[string]any)
		ps, err := generate(gm, q, useGo)
		if err != nil {
			r.Errors = append(r.Errors, err.Error())
			continue
		}
		for _, p := range ps {
			var err error
			app := renderAll(runtime.DeepCopyJSONValue(normalize(spec["template"])), p, useGo, strict, &err)
			if tp, ok := spec["templatePatch"].(string); ok && err == nil {
				var pm map[string]any
				if e := yaml.Unmarshal([]byte(renderStr(tp, p, useGo, strict, &err)), &pm); e != nil && err == nil {
					err = e
				}
				app = mergePatch(app, normalize(pm))
			}
			if err != nil {
				r.Errors = append(r.Errors, "failed to execute go template: "+err.Error())
				continue
			}
			am, _ := app.(map[string]any)
			am["apiVersion"], am["kind"] = "argoproj.io/v1alpha1", "Application"
			if n := nameOf(am); seen[n] {
				r.Errors = append(r.Errors, fmt.Sprintf("ApplicationSet %s contains applications with duplicate name: %s", nameOf(r.Objects[0].Obj), n))
			} else {
				seen[n] = true
			}
			r.Objects = append(r.Objects, check("generated", am, "argocd"))
		}
	}
	for _, o := range r.Objects[1:] {
		b, _ := yaml.Marshal(o.Obj)
		r.Text += "---\n" + string(b)
	}
}

func mergePatch(a, b any) any {
	bm, ok := b.(map[string]any)
	if !ok {
		return b
	}
	am, ok := a.(map[string]any)
	if !ok {
		am = map[string]any{}
	}
	for k, v := range bm {
		if v == nil {
			delete(am, k)
		} else {
			am[k] = mergePatch(am[k], v)
		}
	}
	return am
}

func renderAll(v any, p map[string]any, useGo, strict bool, err *error) any {
	switch x := v.(type) {
	case map[string]any:
		out := map[string]any{}
		for k, e := range x {
			out[renderStr(k, p, useGo, strict, err)] = renderAll(e, p, useGo, strict, err)
		}
		return out
	case []any:
		for i := range x {
			x[i] = renderAll(x[i], p, useGo, strict, err)
		}
		return x
	case string:
		return renderStr(x, p, useGo, strict, err)
	}
	return v
}

var fast = regexp.MustCompile(`\{\{\s*([^{}]+?)\s*\}\}`)

func renderStr(s string, p map[string]any, useGo, strict bool, err *error) string {
	if !strings.Contains(s, "{{") {
		return s
	}
	if !useGo {
		return fast.ReplaceAllStringFunc(s, func(m string) string {
			k := fast.FindStringSubmatch(m)[1]
			if v, ok := flat("", p, map[string]string{})[k]; ok {
				return v
			}
			return m
		})
	}
	t := template.New("").Funcs(sprig.TxtFuncMap()).Funcs(template.FuncMap{
		"toYaml": func(v any) string { b, _ := yaml.Marshal(v); return strings.TrimSuffix(string(b), "\n") },
		"normalize": func(s string) string {
			s = regexp.MustCompile(`[^a-z0-9-.]`).ReplaceAllString(strings.ToLower(s), "-")
			return strings.Trim(s, "-.")
		},
	})
	if strict {
		t = t.Option("missingkey=error")
	}
	t, e := t.Parse(s)
	if e == nil {
		var b bytes.Buffer
		if e = t.Execute(&b, p); e == nil {
			return b.String()
		}
	}
	if *err == nil {
		*err = e
	}
	return s
}

func flat(pre string, m map[string]any, out map[string]string) map[string]string {
	for k, v := range m {
		if sub, ok := v.(map[string]any); ok {
			flat(pre+k+".", sub, out)
			continue
		}
		out[pre+k] = fmt.Sprint(v)
	}
	return out
}

func generate(g map[string]any, q request, useGo bool) (out []map[string]any, err error) {
	defer func() {
		sel, _ := g["selector"].(map[string]any)
		if sel == nil {
			return
		}
		var kept []map[string]any
		for _, p := range out {
			if matches(sel, flat("", p, map[string]string{})) {
				kept = append(kept, p)
			}
		}
		out = kept
	}()
	if l, ok := g["list"].(map[string]any); ok {
		els, _ := l["elements"].([]any)
		for _, e := range els {
			em, _ := e.(map[string]any)
			out = append(out, runtime.DeepCopyJSON(normalize(em).(map[string]any)))
		}
		return
	}
	if c, ok := g["clusters"]; ok {
		cm, _ := c.(map[string]any)
		sel, _ := cm["selector"].(map[string]any)
		for _, cl := range q.Clusters {
			lb := map[string]string{}
			md, _ := cl["metadata"].(map[string]any)
			ls, _ := md["labels"].(map[string]any)
			for k, v := range ls {
				lb[k] = fmt.Sprint(v)
			}
			if sel != nil && !matches(sel, lb) {
				continue
			}
			p := runtime.DeepCopyJSON(normalize(cl).(map[string]any))
			p["nameNormalized"] = strings.ToLower(fmt.Sprint(cl["name"]))
			if vs, ok := cm["values"].(map[string]any); ok {
				vm := map[string]any{}
				for k, v := range vs {
					vm[k] = renderStr(fmt.Sprint(v), p, useGo, false, &err)
				}
				p["values"] = vm
			}
			out = append(out, p)
		}
		return
	}
	if gt, ok := g["git"].(map[string]any); ok {
		if ds, ok := gt["directories"].([]any); ok {
			for _, d := range q.Dirs {
				in, ex := false, false
				for _, x := range ds {
					xm, _ := x.(map[string]any)
					ok, _ := path.Match(fmt.Sprint(xm["path"]), d)
					if e, _ := xm["exclude"].(bool); e {
						ex = ex || ok
					} else {
						in = in || ok
					}
				}
				if in && !ex {
					out = append(out, pathParams(d, useGo))
				}
			}
			return
		}
		fl, _ := gt["files"].([]any)
		err = filepath.WalkDir(".", func(p string, de fs.DirEntry, e error) error {
			if e != nil || de.IsDir() {
				return nil
			}
			for _, x := range fl {
				xm, _ := x.(map[string]any)
				pat := strings.NewReplacer(".", `\.`, "**", ".*", "*", "[^/]*").Replace(fmt.Sprint(xm["path"]))
				if !regexp.MustCompile("^" + pat + "$").MatchString(p) {
					continue
				}
				b, _ := os.ReadFile(p)
				m := map[string]any{}
				if e := yaml.Unmarshal(b, &m); e != nil {
					return e
				}
				m = normalize(m).(map[string]any)
				for k, v := range pathParams(path.Dir(p), useGo) {
					m[k] = v
				}
				if useGo {
					m["path"].(map[string]any)["filename"] = path.Base(p)
				}
				out = append(out, m)
			}
			return nil
		})
		return
	}
	subs := func(k string) (l [][]map[string]any, keys []string) {
		m, _ := g[k].(map[string]any)
		gs, _ := m["generators"].([]any)
		for _, x := range gs {
			xm, _ := x.(map[string]any)
			ps, e := generate(xm, q, useGo)
			if e != nil {
				err = e
			}
			l = append(l, ps)
		}
		mk, _ := m["mergeKeys"].([]any)
		for _, x := range mk {
			keys = append(keys, fmt.Sprint(x))
		}
		return
	}
	if _, ok := g["matrix"]; ok {
		mg, _ := g["matrix"].(map[string]any)
		gens, _ := mg["generators"].([]any)
		if len(gens) != 2 {
			return nil, fmt.Errorf("matrix generator needs exactly two child generators, got %d", len(gens))
		}
		ga, _ := gens[0].(map[string]any)
		first, err := generate(ga, q, useGo)
		if err != nil {
			return nil, err
		}
		for _, a := range first {
			child := gens[1]
			if b, _ := json.Marshal(child); bytes.Contains(b, []byte("{{")) { // the second generator may use the values of the first
				var e error
				child = renderAll(runtime.DeepCopyJSONValue(child), a, useGo, false, &e)
				if e != nil {
					return nil, e
				}
			}
			gb, _ := child.(map[string]any)
			second, err := generate(gb, q, useGo)
			if err != nil {
				return nil, err
			}
			for _, b := range second {
				out = append(out, mergePatch(runtime.DeepCopyJSON(a), runtime.DeepCopyJSON(b)).(map[string]any))
			}
		}
		return out, nil
	}
	if _, ok := g["merge"]; ok {
		l, keys := subs("merge")
		if len(l) < 2 || len(keys) == 0 {
			return nil, fmt.Errorf("merge generator needs at least two child generators and mergeKeys")
		}
		id := func(p map[string]any) string {
			f, s := flat("", p, map[string]string{}), ""
			for _, k := range keys {
				s += f[k] + "\x00"
			}
			return s
		}
		for _, a := range l[0] {
			p := runtime.DeepCopyJSON(a)
			for _, more := range l[1:] {
				for _, b := range more {
					if id(b) == id(a) {
						p = mergePatch(p, runtime.DeepCopyJSON(b)).(map[string]any)
					}
				}
			}
			out = append(out, p)
		}
		return
	}
	return nil, fmt.Errorf("this lab supports the list, clusters, git, matrix and merge generators; got %v", sortedKeys(g))
}

func pathParams(d string, useGo bool) map[string]any {
	segs := []any{}
	for _, s := range strings.Split(d, "/") {
		segs = append(segs, s)
	}
	base := path.Base(d)
	norm := regexp.MustCompile(`[^a-z0-9-.]`).ReplaceAllString(strings.ToLower(base), "-")
	if useGo {
		return map[string]any{"path": map[string]any{"path": d, "basename": base, "basenameNormalized": norm, "segments": segs}}
	}
	return map[string]any{"path": d, "path.basename": base, "path.basenameNormalized": norm}
}

func matches(sel map[string]any, l map[string]string) bool {
	b, _ := json.Marshal(sel)
	var ls metav1.LabelSelector
	if json.Unmarshal(b, &ls) != nil {
		return false
	}
	for k, v := range ls.MatchLabels {
		if l[k] != v {
			return false
		}
	}
	for _, e := range ls.MatchExpressions {
		v, has := l[e.Key]
		in := false
		for _, x := range e.Values {
			in = in || x == v
		}
		switch e.Operator {
		case metav1.LabelSelectorOpIn:
			if !has || !in {
				return false
			}
		case metav1.LabelSelectorOpNotIn:
			if has && in {
				return false
			}
		case metav1.LabelSelectorOpExists:
			if !has {
				return false
			}
		case metav1.LabelSelectorOpDoesNotExist:
			if has {
				return false
			}
		}
	}
	return true
}
