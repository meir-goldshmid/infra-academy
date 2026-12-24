//go:build js

// Command dojo runs the real OpenTofu core (parse, validate, plan, apply) inside the browser.
// The files are in the working directory of an in-memory file system; the only part that is not
// real is the cloud: provider.go keeps it in memory.
package main

import (
	"bytes"
	"context"
	"encoding/json"
	"fmt"
	"io"
	"log"
	"os"
	"path"
	"sort"
	"strings"
	"sync"

	"github.com/hashicorp/hcl/v2"
	"github.com/hashicorp/hcl/v2/hclwrite"
	"github.com/mitchellh/colorstring"
	"github.com/zclconf/go-cty/cty"
	ctyjson "github.com/zclconf/go-cty/cty/json"

	version "github.com/hashicorp/go-version"

	"github.com/opentofu/opentofu/internal/addrs"
	tfprov "github.com/opentofu/opentofu/internal/builtin/providers/tf"
	"github.com/opentofu/opentofu/internal/command/format"
	"github.com/opentofu/opentofu/internal/command/jsonformat"
	"github.com/opentofu/opentofu/internal/command/jsonplan"
	"github.com/opentofu/opentofu/internal/command/jsonprovider"
	"github.com/opentofu/opentofu/internal/command/jsonstate"
	"github.com/opentofu/opentofu/internal/configs"
	"github.com/opentofu/opentofu/internal/configs/symlib"
	"github.com/opentofu/opentofu/internal/encryption"
	"github.com/opentofu/opentofu/internal/plans"
	"github.com/opentofu/opentofu/internal/plugins"
	"github.com/opentofu/opentofu/internal/providers"
	"github.com/opentofu/opentofu/internal/repl"
	"github.com/opentofu/opentofu/internal/states"
	"github.com/opentofu/opentofu/internal/states/statefile"
	"github.com/opentofu/opentofu/internal/terminal"
	"github.com/opentofu/opentofu/internal/tfdiags"
	"github.com/opentofu/opentofu/internal/tofu"
)

type request struct {
	Op        string                    `json:"op"` // fmt | validate | plan | apply | eval
	Files     []string                  `json:"files"`
	Vars      map[string]any            `json:"vars"`
	VarFiles  []string                  `json:"varFiles"`
	State     string                    `json:"state"`
	Cloud     map[string]map[string]any `json:"cloud"` // "aws_s3_bucket/logs" -> attributes
	Destroy   bool                      `json:"destroy"`
	RefreshOn bool                      `json:"refreshOnly"`
	Targets   []string                  `json:"targets"`
	Replace   []string                  `json:"replace"`
	Workspace string                    `json:"workspace"`
	Exprs     []string                  `json:"exprs"`
}
type diagJSON struct {
	Severity string `json:"severity"`
	Summary  string `json:"summary"`
	Detail   string `json:"detail"`
	File     string `json:"file,omitempty"`
	Line     int    `json:"line,omitempty"`
}
type response struct {
	OK      bool                      `json:"ok"`
	Diags   []diagJSON                `json:"diags"`
	Text    string                    `json:"text"`
	Plan    json.RawMessage           `json:"plan,omitempty"`
	State   string                    `json:"state,omitempty"`
	Values  json.RawMessage           `json:"values,omitempty"` // `tofu show -json` of the new state
	Cloud   map[string]map[string]any `json:"cloud,omitempty"`
	Files   map[string]string         `json:"files,omitempty"` // fmt: the files that changed
	Results []any                     `json:"results,omitempty"`
	ApiLog  []string                  `json:"api,omitempty"` // calls the provider made to the "cloud"
}

type run struct {
	ctx    context.Context
	req    request
	parser *configs.Parser
	diags  tfdiags.Diagnostics
	out    strings.Builder
	cloud  *cloud
}

func handle(b []byte) any {
	log.SetOutput(io.Discard)
	r := &run{ctx: context.Background()}
	if err := json.Unmarshal(b, &r.req); err != nil {
		return map[string]any{"ok": false, "crash": err.Error()}
	}
	if r.req.Workspace == "" {
		r.req.Workspace = "default"
	}
	if r.req.Op == "fmt" {
		return r.fmt()
	}
	r.parser = configs.NewParser(nil)
	r.cloud = newCloud(r.req.Cloud)
	resp := response{}
	r.exec(&resp)
	resp.OK = !r.diags.HasErrors()
	for _, d := range r.diags {
		desc, src := d.Description(), d.Source()
		j := diagJSON{Severity: "error", Summary: desc.Summary, Detail: desc.Detail}
		if d.Severity() == tfdiags.Warning {
			j.Severity = "warning"
		}
		if src.Subject != nil {
			j.File, j.Line = src.Subject.Filename, src.Subject.Start.Line
		}
		resp.Diags = append(resp.Diags, j)
		r.out.WriteString(format.DiagnosticPlain(d, r.parser.Sources(), 100))
	}
	resp.Text = r.out.String()
	resp.Cloud, resp.ApiLog = r.cloud.objs, r.cloud.log
	return resp
}

func (r *run) fmt() any {
	changed := map[string]string{}
	resp := response{OK: true}
	for _, f := range r.req.Files {
		src, err := os.ReadFile(f)
		if err != nil {
			continue
		}
		if _, d := hclwrite.ParseConfig(src, f, hcl.InitialPos); d.HasErrors() {
			resp.OK = false
			for _, e := range d {
				resp.Text += "Error: " + e.Error() + "\n"
			}
			continue
		}
		if out := hclwrite.Format(src); !bytes.Equal(out, src) {
			changed[f] = string(out)
			resp.Text += f + "\n"
		}
	}
	resp.Files = changed
	return resp
}

func (r *run) exec(resp *response) {
	root, hd := r.parser.LoadConfigDir(".", nil)
	r.diags = r.diags.Append(hd)
	if r.diags.HasErrors() {
		return
	}
	call := configs.NewStaticModuleCall(addrs.RootModule, hcl.Range{}, func(v *configs.Variable) (cty.Value, hcl.Diagnostics) {
		keep := r.diags // a problem with a value is reported once, below
		iv := r.variables(&configs.Module{Variables: map[string]*configs.Variable{v.Name: v}})[v.Name]
		r.diags = keep
		if iv != nil && iv.Value != cty.NilVal {
			return iv.Value, nil
		}
		return v.Default, nil
	}, ".", r.req.Workspace)
	config, hd := configs.BuildConfig(r.ctx, root, call, configs.ModuleWalkerFunc(r.loadModule, func(string) ([]*symlib.SymbolFile, hcl.Diagnostics) { return nil, nil }))
	r.diags = r.diags.Append(hd)
	if r.diags.HasErrors() {
		return
	}
	vars := r.variables(config.Module) // types and defaults are decoded only by BuildConfig
	if r.diags.HasErrors() {
		return
	}
	for name := range config.ProviderTypes() {
		if _, ok := r.factories()[addrs.Provider(config.ProviderTypes()[name])]; !ok {
			r.diags = r.diags.Append(tfdiags.Sourceless(tfdiags.Error, "Failed to query available provider packages",
				fmt.Sprintf("This lab's in-memory registry does not have the provider %s. It has hashicorp/aws, hashicorp/azurerm and hashicorp/random.", config.ProviderTypes()[name].ForDisplay())))
		}
	}
	if r.diags.HasErrors() {
		return
	}
	prior := states.NewState()
	if strings.TrimSpace(r.req.State) != "" {
		f, err := statefile.Read(strings.NewReader(r.req.State), encryption.StateEncryptionDisabled())
		if err != nil {
			r.diags = r.diags.Append(err)
			return
		}
		prior = f.State
	}
	hook := &uiHook{r: r}
	core, d := tofu.NewContext(&tofu.ContextOpts{
		Meta: &tofu.ContextMeta{Env: r.req.Workspace, OriginalWorkingDir: "/work"}, Hooks: []tofu.Hook{hook}, Parallelism: 1,
		Plugins: plugins.NewLibrary(r.factories(), nil), Encryption: encryption.Disabled(),
	})
	if r.diags = r.diags.Append(d); r.diags.HasErrors() {
		return
	}
	if r.diags = r.diags.Append(core.Validate(r.ctx, config)); r.diags.HasErrors() {
		return
	}
	if r.req.Op == "validate" {
		r.out.WriteString("Success! The configuration is valid.\n\n")
		return
	}
	if r.req.Op == "eval" {
		scope, d := core.Eval(r.ctx, config, prior, addrs.RootModuleInstance, &tofu.EvalOpts{SetVariables: vars})
		r.diags = r.diags.Append(d)
		if scope == nil {
			return
		}
		s := &repl.Session{Scope: scope}
		for _, e := range r.req.Exprs {
			out, _, d := s.Handle(e)
			r.diags = r.diags.Append(d)
			r.out.WriteString("> " + e + "\n" + out + "\n")
			resp.Results = append(resp.Results, out)
		}
		return
	}
	opts := &tofu.PlanOpts{Mode: plans.NormalMode, SetVariables: vars}
	if r.req.Destroy {
		opts.Mode = plans.DestroyMode
	} else if r.req.RefreshOn {
		opts.Mode = plans.RefreshOnlyMode
	}
	for _, t := range r.req.Targets {
		if a, d := addrs.ParseTargetStr(t); !d.HasErrors() {
			opts.Targets = append(opts.Targets, a.Subject)
		} else {
			r.diags = r.diags.Append(d)
		}
	}
	for _, t := range r.req.Replace {
		if a, d := addrs.ParseAbsResourceInstanceStr(t); !d.HasErrors() {
			opts.ForceReplace = append(opts.ForceReplace, a)
		} else {
			r.diags = r.diags.Append(d)
		}
	}
	plan, d := core.Plan(r.ctx, config, prior, opts)
	r.diags = r.diags.Append(d)
	if plan == nil {
		return
	}
	schemas, d := core.Schemas(r.ctx, config, prior)
	r.diags = r.diags.Append(d)
	if schemas == nil {
		return
	}
	r.render(plan, schemas)
	sf := statefile.New(plan.PriorState, "dojo", 1)
	if j, err := jsonplan.Marshal(config, plan, sf, schemas); err == nil {
		resp.Plan = j
	} else if !r.diags.HasErrors() {
		r.diags = r.diags.Append(err)
	}
	if r.req.Op != "apply" || r.diags.HasErrors() {
		return
	}
	hook.applying = true
	next, d := core.Apply(r.ctx, plan, config, nil)
	r.diags = r.diags.Append(d)
	if next == nil {
		return
	}
	var buf bytes.Buffer
	nf := statefile.New(next, "dojo", 2)
	if err := statefile.Write(nf, &buf, encryption.StateEncryptionDisabled()); err == nil {
		resp.State = buf.String()
	}
	if schemas, d = core.Schemas(r.ctx, config, next); !d.HasErrors() {
		if j, err := jsonstate.Marshal(nf, schemas); err == nil {
			resp.Values = j
		}
	}
	if !r.diags.HasErrors() {
		fmt.Fprintf(&r.out, "\nApply complete! Resources: %d added, %d changed, %d destroyed.\n", hook.add, hook.change, hook.del)
		outs := next.RootModule().OutputValues
		names := make([]string, 0, len(outs))
		for n := range outs {
			names = append(names, n)
		}
		sort.Strings(names)
		if len(names) > 0 {
			r.out.WriteString("\nOutputs:\n\n")
		}
		for _, n := range names {
			if outs[n].Sensitive {
				fmt.Fprintf(&r.out, "%s = <sensitive>\n", n)
			} else {
				fmt.Fprintf(&r.out, "%s = %s\n", n, repl.FormatValue(outs[n].Value, 0))
			}
		}
	}
}

func (r *run) render(plan *plans.Plan, schemas *tofu.Schemas) {
	outputs, changed, drift, attrs, err := jsonplan.MarshalForRenderer(plan, schemas)
	if err != nil {
		r.diags = r.diags.Append(err)
		return
	}
	f, err := os.Create("/tmp/plan.txt")
	if err != nil {
		r.diags = r.diags.Append(err)
		return
	}
	streams := &terminal.Streams{Stdout: &terminal.OutputStream{File: f}, Stderr: &terminal.OutputStream{File: f}}
	var q []plans.Quality
	if !plan.CanApply() {
		q = append(q, plans.NoChanges)
	}
	if plan.Errored {
		q = append(q, plans.Errored)
	}
	rend := jsonformat.Renderer{Colorize: &colorstring.Colorize{Colors: colorstring.DefaultColors, Disable: true}, Streams: streams}
	rend.RenderHumanPlan(jsonformat.Plan{
		PlanFormatVersion: jsonplan.FormatVersion, ProviderFormatVersion: jsonprovider.FormatVersion,
		OutputChanges: outputs, ResourceChanges: changed, ResourceDrift: drift, RelevantAttributes: attrs,
		ProviderSchemas: jsonprovider.MarshalForRenderer(schemas),
	}, plan.UIMode, q...)
	f.Close()
	b, _ := os.ReadFile("/tmp/plan.txt")
	r.out.Write(b)
}

func (r *run) loadModule(ctx context.Context, req *configs.ModuleRequest) (*configs.Module, *version.Version, hcl.Diagnostics) {
	src, ok := req.SourceAddr.(addrs.ModuleSourceLocal)
	if !ok {
		return nil, nil, hcl.Diagnostics{{Severity: hcl.DiagError, Summary: "Module not available", Subject: &req.SourceAddrRange,
			Detail: "This lab has no network: use a local module path such as \"./modules/network\"."}}
	}
	dir := path.Join(req.Parent.Module.SourceDir, src.String())
	if !r.parser.IsConfigDir(dir) {
		return nil, nil, hcl.Diagnostics{{Severity: hcl.DiagError, Summary: "Unreadable module directory", Subject: &req.SourceAddrRange,
			Detail: "There are no .tf files in " + dir + "."}}
	}
	m, d := r.parser.LoadConfigDir(dir, nil)
	return m, nil, d
}

// variables does what the CLI does: terraform.tfvars, *.auto.tfvars, -var-file, -var, in that order.
func (r *run) variables(root *configs.Module) tofu.InputValues {
	vals := tofu.InputValues{}
	files := []string{}
	if ents, err := os.ReadDir("."); err == nil {
		for _, e := range ents {
			if e.Name() == "terraform.tfvars" {
				files = append([]string{e.Name()}, files...)
			} else if strings.HasSuffix(e.Name(), ".auto.tfvars") {
				files = append(files, e.Name())
			}
		}
	}
	for _, f := range append(files, r.req.VarFiles...) {
		body, d := r.parser.LoadHCLFile(f)
		r.diags = r.diags.Append(d)
		if body == nil {
			continue
		}
		at, d := body.JustAttributes()
		r.diags = r.diags.Append(d)
		m := map[string]cty.Value{}
		for k, a := range at {
			v, d := a.Expr.Value(nil)
			r.diags = r.diags.Append(d)
			m[k] = v
		}
		for k, v := range m {
			if _, ok := root.Variables[k]; !ok {
				r.diags = r.diags.Append(tfdiags.Sourceless(tfdiags.Warning, "Value for undeclared variable",
					fmt.Sprintf("The root module does not declare a variable named %q but a value was found in file %q.", k, f)))
				continue
			}
			vals[k] = &tofu.InputValue{Value: v, SourceType: tofu.ValueFromNamedFile}
		}
	}
	for k, v := range r.req.Vars {
		decl, ok := root.Variables[k]
		if !ok {
			r.diags = r.diags.Append(tfdiags.Sourceless(tfdiags.Error, "Value for undeclared variable",
				fmt.Sprintf("A variable named %q was assigned on the command line, but the root module does not declare a variable of that name.", k)))
			continue
		}
		var val cty.Value
		if s, isStr := v.(string); isStr {
			p, d := decl.ParsingMode.Parse(k, s)
			r.diags = r.diags.Append(d)
			val = p
		} else {
			b, _ := json.Marshal(v)
			ty, err := ctyjson.ImpliedType(b)
			if err == nil {
				val, err = ctyjson.Unmarshal(b, ty)
			}
			if err != nil {
				r.diags = r.diags.Append(err)
				continue
			}
		}
		vals[k] = &tofu.InputValue{Value: val, SourceType: tofu.ValueFromCLIArg}
	}
	for k, decl := range root.Variables {
		if vals[k] != nil {
			continue
		}
		if decl.Required() {
			r.diags = r.diags.Append(&hcl.Diagnostic{Severity: hcl.DiagError, Summary: "No value for required variable", Subject: &decl.DeclRange,
				Detail: fmt.Sprintf("The root module input variable %q is not set, and has no default value. Use a -var or -var-file command line argument to provide a value for this variable.", k)})
			continue
		}
		vals[k] = &tofu.InputValue{Value: cty.NilVal, SourceType: tofu.ValueFromConfig}
	}
	return vals
}

func (r *run) factories() plugins.ProviderFactories {
	f := plugins.ProviderFactories{
		addrs.NewBuiltInProvider("terraform"): func() (providers.Interface, error) { return tfprov.NewProvider(), nil },
	}
	for _, n := range []string{"aws", "azurerm", "random"} {
		name := n
		f[addrs.NewDefaultProvider(name)] = func() (providers.Interface, error) { return &memProvider{name: name, cloud: r.cloud}, nil }
	}
	return f
}

// uiHook prints the same progress lines as the CLI.
type uiHook struct {
	tofu.NilHook
	r                *run
	mu               sync.Mutex
	applying         bool
	add, change, del int
	acts             map[string]plans.Action
}

func (h *uiHook) PreApply(a addrs.AbsResourceInstance, _ states.Generation, act plans.Action, _, _ cty.Value) (tofu.HookAction, error) {
	h.mu.Lock()
	defer h.mu.Unlock()
	if h.acts == nil {
		h.acts = map[string]plans.Action{}
	}
	h.acts[a.String()] = act
	w := map[plans.Action]string{plans.Create: "Creating...", plans.Update: "Modifying...", plans.Delete: "Destroying..."}[act]
	if w != "" {
		fmt.Fprintf(&h.r.out, "%s: %s\n", a, w)
	}
	return tofu.HookActionContinue, nil
}
func (h *uiHook) PostApply(a addrs.AbsResourceInstance, _ states.Generation, _ cty.Value, err error) (tofu.HookAction, error) {
	h.mu.Lock()
	defer h.mu.Unlock()
	if err != nil {
		return tofu.HookActionContinue, nil
	}
	switch h.acts[a.String()] {
	case plans.Create:
		h.add++
		fmt.Fprintf(&h.r.out, "%s: Creation complete\n", a)
	case plans.Update:
		h.change++
		fmt.Fprintf(&h.r.out, "%s: Modifications complete\n", a)
	case plans.Delete:
		h.del++
		fmt.Fprintf(&h.r.out, "%s: Destruction complete\n", a)
	}
	return tofu.HookActionContinue, nil
}
