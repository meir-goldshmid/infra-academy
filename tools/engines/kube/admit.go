//go:build js

package main

import (
	"encoding/json"
	"fmt"
	"slices"
	"strings"

	"github.com/google/cel-go/cel"
	adm "k8s.io/api/admissionregistration/v1"
	"k8s.io/apimachinery/pkg/api/meta"
	metav1 "k8s.io/apimachinery/pkg/apis/meta/v1"
	"k8s.io/apimachinery/pkg/labels"
	"k8s.io/apimachinery/pkg/runtime/schema"
	"k8s.io/apimachinery/pkg/util/version"
	"k8s.io/apiserver/pkg/cel/environment"
)

// admit sends q.Objects through the ValidatingAdmissionPolicies and bindings in q.Files, with the API server's CEL environment.
// The answer has one object per request: Errors when it was denied, Lint for the Warn action. No params and no matchPolicy conversion.
func (r *response) admit(q request) {
	for _, n := range sortedKeys(q.Files) {
		r.add(n, q.Files[n], q.NS)
	}
	var pols []adm.ValidatingAdmissionPolicy
	var binds []adm.ValidatingAdmissionPolicyBinding
	for _, o := range r.Objects {
		r.Errors = append(r.Errors, o.Errors...)
		b, _ := json.Marshal(o.Full)
		switch o.Obj["kind"] {
		case "ValidatingAdmissionPolicy":
			var p adm.ValidatingAdmissionPolicy
			_ = json.Unmarshal(b, &p)
			pols = append(pols, p)
		case "ValidatingAdmissionPolicyBinding":
			var p adm.ValidatingAdmissionPolicyBinding
			_ = json.Unmarshal(b, &p)
			binds = append(binds, p)
		}
	}
	r.Objects = []object{}
	if len(r.Errors) > 0 {
		return
	}
	dyn := func(n string) cel.EnvOption { return cel.Variable(n, cel.DynType) }
	set, err := environment.MustBaseEnvSet(environment.DefaultCompatibilityVersion()).Extend(environment.VersionedOptions{IntroducedVersion: version.MajorMinor(1, 0),
		EnvOptions: []cel.EnvOption{dyn("object"), dyn("oldObject"), dyn("request"), dyn("params"), dyn("namespaceObject"), dyn("variables")}})
	if err != nil {
		r.Errors = append(r.Errors, err.Error())
		return
	}
	env := set.StoredExpressionsEnv()
	if q.Operation == "" {
		q.Operation = "CREATE"
	}
	for _, m := range q.Objects {
		o := check("request", m, q.NS)
		if len(o.Errors) == 0 {
			o.Errors = append(o.Errors, admitOne(env, pols, binds, q, o.Full, &r.Lint)...)
		}
		r.Objects = append(r.Objects, o)
	}
}

func admitOne(env *cel.Env, pols []adm.ValidatingAdmissionPolicy, binds []adm.ValidatingAdmissionPolicyBinding, q request, full map[string]any, warn *[]string) (out []string) {
	obj := normalize(full).(map[string]any)
	av, _ := obj["apiVersion"].(string)
	kind, _ := obj["kind"].(string)
	gvk := schema.FromAPIVersionAndKind(av, kind)
	gvr, _ := meta.UnsafeGuessKindToResource(gvk)
	md, _ := obj["metadata"].(map[string]any)
	ns, _ := md["namespace"].(string)
	nsLabels := map[string]any{"kubernetes.io/metadata.name": ns}
	for k, v := range q.NSLabels {
		nsLabels[k] = v
	}
	base := map[string]any{"object": obj, "oldObject": nil, "params": nil,
		"namespaceObject": map[string]any{"metadata": map[string]any{"name": ns, "labels": nsLabels}},
		"request": map[string]any{"operation": q.Operation, "name": nameOf(obj), "namespace": ns, "dryRun": false, "userInfo": map[string]any{"username": "dev", "groups": []any{"system:authenticated"}},
			"kind":     map[string]any{"group": gvk.Group, "version": gvk.Version, "kind": kind},
			"resource": map[string]any{"group": gvr.Group, "version": gvr.Version, "resource": gvr.Resource}}}
	if q.Operation != "CREATE" {
		base["oldObject"] = obj
		if q.OldObject != nil {
			if old := check("old", q.OldObject, q.NS); old.Full != nil {
				base["oldObject"] = normalize(old.Full)
			}
		}
	}
	sel := func(s *metav1.LabelSelector, l map[string]any) bool {
		if s == nil {
			return true
		}
		x, err := metav1.LabelSelectorAsSelector(s)
		set := labels.Set{}
		for k, v := range l {
			set[k] = fmt.Sprint(v)
		}
		return err == nil && x.Matches(set)
	}
	ol, _ := md["labels"].(map[string]any)
	hit := func(rules []adm.NamedRuleWithOperations) bool {
		in := func(l []string, v string) bool { return slices.Contains(l, "*") || slices.Contains(l, v) }
		return slices.ContainsFunc(rules, func(x adm.NamedRuleWithOperations) bool {
			ops := []string{}
			for _, o := range x.Operations {
				ops = append(ops, string(o))
			}
			return in(ops, q.Operation) && in(x.APIGroups, gvr.Group) && in(x.APIVersions, gvr.Version) && (in(x.Resources, gvr.Resource) || slices.Contains(x.Resources, "*/*")) &&
				(len(x.ResourceNames) == 0 || slices.Contains(x.ResourceNames, nameOf(obj)))
		})
	}
	match := func(m *adm.MatchResources, needRules bool) bool {
		if m == nil {
			return true
		}
		return (hit(m.ResourceRules) || (!needRules && len(m.ResourceRules) == 0)) && !hit(m.ExcludeResourceRules) && (ns == "" || sel(m.NamespaceSelector, nsLabels)) && sel(m.ObjectSelector, ol)
	}
	eval := func(expr string, vars map[string]any) (any, error) {
		ast, iss := env.Compile(expr)
		if iss.Err() != nil {
			return nil, iss.Err()
		}
		p, err := env.Program(ast)
		if err != nil {
			return nil, err
		}
		v, _, err := p.Eval(vars)
		if err != nil {
			return nil, err
		}
		return v, nil
	}
	truth := func(v any) bool { return fmt.Sprint(v.(interface{ Value() any }).Value()) == "true" }
	for _, p := range pols {
		if !match(p.Spec.MatchConstraints, true) {
			continue
		}
		for _, b := range binds {
			if b.Spec.PolicyName != p.Name || !match(b.Spec.MatchResources, false) {
				continue
			}
			var bad []string
			fail := func(what string, err error) {
				if p.Spec.FailurePolicy == nil || *p.Spec.FailurePolicy == adm.Fail {
					bad = append(bad, fmt.Sprintf("%s resulted in error: %s", what, strings.Split(err.Error(), "\n")[0]))
				}
			}
			vals := map[string]any{}
			vars := map[string]any{"variables": vals}
			for k, v := range base {
				vars[k] = v
			}
			skip := false
			for _, c := range p.Spec.MatchConditions {
				v, err := eval(c.Expression, vars)
				if err != nil {
					fail("match condition '"+c.Name+"'", err)
					skip = true
				} else if !truth(v) {
					skip = true
				}
			}
			if !skip {
				broken := map[string]error{} // variables are lazy: an error counts only where the variable is used
				for _, v := range p.Spec.Variables {
					x, err := eval(v.Expression, vars)
					if err != nil {
						broken[v.Name] = err
						continue
					}
					vals[v.Name] = x
				}
				for _, v := range p.Spec.Validations {
					x, err := eval(v.Expression, vars)
					if err != nil {
						for n, e := range broken {
							if strings.Contains(err.Error(), "no such key: "+n) {
								err = fmt.Errorf("composited variable %q fails to evaluate: %w", n, e)
							}
						}
						fail("expression '"+strings.TrimSpace(v.Expression)+"'", err)
						continue
					}
					if truth(x) {
						continue
					}
					msg := v.Message
					if v.MessageExpression != "" {
						if s, err := eval(v.MessageExpression, vars); err == nil {
							msg = fmt.Sprint(s.(interface{ Value() any }).Value())
						}
					}
					if msg == "" {
						msg = "failed expression: " + strings.TrimSpace(v.Expression)
					}
					bad = append(bad, msg)
				}
			}
			for _, m := range bad {
				line := fmt.Sprintf("ValidatingAdmissionPolicy '%s' with binding '%s' denied request: %s", p.Name, b.Name, m)
				if slices.Contains(b.Spec.ValidationActions, adm.Deny) {
					out = append(out, fmt.Sprintf("The %s %q is invalid: : %s", gvr.Resource, nameOf(obj), line))
				}
				if slices.Contains(b.Spec.ValidationActions, adm.Warn) {
					*warn = append(*warn, "Warning: Validation failed for "+strings.Replace(line, " denied request", "", 1))
				}
			}
		}
	}
	return out
}
