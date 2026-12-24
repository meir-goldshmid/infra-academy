//go:build js

package main

import (
	"context"
	"crypto/sha256"
	_ "embed"
	"encoding/hex"
	"encoding/json"
	"fmt"
	"net/netip"
	"sort"
	"strings"
	"sync"

	"github.com/zclconf/go-cty/cty"
	"github.com/zclconf/go-cty/cty/convert"
	ctyjson "github.com/zclconf/go-cty/cty/json"

	"github.com/opentofu/opentofu/internal/configs/configschema"
	"github.com/opentofu/opentofu/internal/providers"
	"github.com/opentofu/opentofu/internal/tfdiags"
)

// schema.json: {"aws": {"provider": BLOCK, "resources": {type: BLOCK}, "data": {type: BLOCK}}}
// BLOCK: {"id": "sg-%h", "arn": "arn:aws:s3:::{bucket}", "a": {attr: "string r f"}, "d": {attr: default}, "e": {attr: [allowed]}, "b": {name: "list|set|single 0 1" + BLOCK}}
// attribute flags: r required, o optional, c computed, f forces replacement, s sensitive
//
//go:embed schema.json
var schemaJSON []byte

type blockDef struct {
	ID   string               `json:"id"`
	Attr map[string]string    `json:"a"`
	Def  map[string]any       `json:"d"`
	Enum map[string][]string  `json:"e"`
	Gen  map[string]string    `json:"g"` // computed attribute -> pattern
	Blk  map[string]*blockDef `json:"b"`
	Nest string               `json:"n"`
}
type provDef struct {
	Provider  *blockDef            `json:"provider"`
	Resources map[string]*blockDef `json:"resources"`
	Data      map[string]*blockDef `json:"data"`
}

var defs map[string]*provDef

func init() {
	if err := json.Unmarshal(schemaJSON, &defs); err != nil {
		panic(err)
	}
}

type attrDef struct {
	ty                                 cty.Type
	req, opt, comp, force, sens, wonly bool
}

func parseAttr(s string) attrDef {
	f := strings.Fields(s)
	d := attrDef{}
	switch f[0] {
	case "string":
		d.ty = cty.String
	case "number":
		d.ty = cty.Number
	case "bool":
		d.ty = cty.Bool
	case "list":
		d.ty = cty.List(cty.String)
	case "set":
		d.ty = cty.Set(cty.String)
	case "map":
		d.ty = cty.Map(cty.String)
	default:
		panic("bad attribute type " + s)
	}
	for _, x := range f[1:] {
		switch x {
		case "r":
			d.req = true
		case "o":
			d.opt = true
		case "c":
			d.comp = true
		case "f":
			d.force = true
		case "s":
			d.sens = true
		}
	}
	return d
}

func (b *blockDef) schema() *configschema.Block {
	out := &configschema.Block{Attributes: map[string]*configschema.Attribute{}, BlockTypes: map[string]*configschema.NestedBlock{}}
	if b == nil {
		return out
	}
	for n, s := range b.Attr {
		a := parseAttr(s)
		_, hasDef := b.Def[n]
		out.Attributes[n] = &configschema.Attribute{Type: a.ty, Required: a.req, Optional: a.opt, Computed: a.comp || (hasDef && a.opt), Sensitive: a.sens}
	}
	for n, c := range b.Blk {
		f := strings.Fields(c.Nest)
		nb := &configschema.NestedBlock{Block: *c.schema()}
		switch f[0] {
		case "single":
			nb.Nesting = configschema.NestingSingle
		case "set":
			nb.Nesting = configschema.NestingSet
		default:
			nb.Nesting = configschema.NestingList
		}
		if len(f) > 1 {
			fmt.Sscan(f[1], &nb.MinItems)
		}
		if len(f) > 2 {
			fmt.Sscan(f[2], &nb.MaxItems)
		}
		out.BlockTypes[n] = nb
	}
	return out
}

// cloud is the "real world": what exists, whoever created it.
type cloud struct {
	mu   sync.Mutex
	objs map[string]map[string]any
	log  []string
	n    int
}

func newCloud(m map[string]map[string]any) *cloud {
	if m == nil {
		m = map[string]map[string]any{}
	}
	return &cloud{objs: m, n: len(m)}
}
func (c *cloud) call(f string, a ...any) { c.log = append(c.log, fmt.Sprintf(f, a...)) }

type memProvider struct {
	providers.Interface // nil: any method that is not implemented below is never used by the labs
	name                string
	cloud               *cloud
	region              string
}

func (p *memProvider) def() *provDef { return defs[p.name] }

func (p *memProvider) GetProviderSchema(context.Context) (r providers.GetProviderSchemaResponse) {
	r.Provider = providers.Schema{Block: p.def().Provider.schema()}
	r.ResourceTypes, r.DataSources = map[string]providers.Schema{}, map[string]providers.Schema{}
	for n, b := range p.def().Resources {
		r.ResourceTypes[n] = providers.Schema{Block: b.schema()}
	}
	for n, b := range p.def().Data {
		r.DataSources[n] = providers.Schema{Block: b.schema()}
	}
	return
}
func (p *memProvider) ValidateProviderConfig(_ context.Context, r providers.ValidateProviderConfigRequest) providers.ValidateProviderConfigResponse {
	return providers.ValidateProviderConfigResponse{PreparedConfig: r.Config}
}
func (p *memProvider) ConfigureProvider(_ context.Context, r providers.ConfigureProviderRequest) (o providers.ConfigureProviderResponse) {
	p.region = "eu-west-1"
	if r.Config.IsKnown() && !r.Config.IsNull() && r.Config.Type().HasAttribute("region") {
		if v := r.Config.GetAttr("region"); v.IsKnown() && !v.IsNull() {
			p.region = v.AsString()
		}
	}
	return
}
func (p *memProvider) Close(context.Context) error { return nil }
func (p *memProvider) Stop(context.Context) error  { return nil }
func (p *memProvider) GetFunctions(context.Context) (r providers.GetFunctionsResponse) {
	return
}

func attrErr(path cty.Path, sum, detail string) tfdiags.Diagnostics {
	return tfdiags.Diagnostics{}.Append(tfdiags.AttributeValue(tfdiags.Error, sum, detail, path))
}

// validate checks what real providers check at plan time: allowed values and CIDR syntax.
func (b *blockDef) validate(v cty.Value, path cty.Path) (d tfdiags.Diagnostics) {
	if v.IsNull() || !v.IsKnown() {
		return
	}
	for n := range b.Attr {
		x := v.GetAttr(n)
		if x.IsNull() || !x.IsKnown() || x.Type() != cty.String {
			continue
		}
		s, _ := x.Unmark()
		if en := b.Enum[n]; en != nil {
			ok := false
			for _, e := range en {
				ok = ok || e == s.AsString()
			}
			if !ok {
				d = d.Append(attrErr(append(path.Copy(), cty.GetAttrStep{Name: n}), "Invalid value", fmt.Sprintf("expected %s to be one of %q, got %s", n, en, s.AsString())))
			}
		}
		if strings.HasSuffix(n, "cidr_block") {
			if pf, err := netip.ParsePrefix(s.AsString()); err != nil || pf.Masked() != pf {
				d = d.Append(attrErr(append(path.Copy(), cty.GetAttrStep{Name: n}), "Invalid CIDR", fmt.Sprintf("%q is not a valid network CIDR block", s.AsString())))
			}
		}
	}
	for n, c := range b.Blk {
		x := v.GetAttr(n)
		if x.IsNull() || !x.IsKnown() {
			continue
		}
		pp := append(path.Copy(), cty.GetAttrStep{Name: n})
		if c.Nest == "single" {
			d = d.Append(c.validate(x, pp))
			continue
		}
		for it := x.ElementIterator(); it.Next(); {
			k, e := it.Element()
			d = d.Append(c.validate(e, append(pp.Copy(), cty.IndexStep{Key: k})))
		}
	}
	return
}
func (p *memProvider) ValidateResourceConfig(_ context.Context, r providers.ValidateResourceConfigRequest) (o providers.ValidateResourceConfigResponse) {
	o.Diagnostics = p.def().Resources[r.TypeName].validate(r.Config, nil)
	return
}
func (p *memProvider) ValidateDataResourceConfig(_ context.Context, r providers.ValidateDataResourceConfigRequest) (o providers.ValidateDataResourceConfigResponse) {
	return
}
func (p *memProvider) UpgradeResourceState(_ context.Context, r providers.UpgradeResourceStateRequest) (o providers.UpgradeResourceStateResponse) {
	ty := p.def().Resources[r.TypeName].schema().ImpliedType()
	v, err := ctyjson.Unmarshal(r.RawStateJSON, ty)
	if err != nil { // a hand-written state may leave attributes out
		v, err = p.fromJSON(r.TypeName, r.RawStateJSON)
	}
	o.UpgradedState, o.Diagnostics = v, o.Diagnostics.Append(err)
	return
}
func (p *memProvider) fromJSON(typ string, b []byte) (cty.Value, error) {
	var m map[string]any
	if err := json.Unmarshal(b, &m); err != nil {
		return cty.NilVal, err
	}
	return p.def().Resources[typ].fromMap(m)
}

func (b *blockDef) fromMap(m map[string]any) (cty.Value, error) {
	out := map[string]cty.Value{}
	for n, s := range b.Attr {
		ty := parseAttr(s).ty
		x, ok := m[n]
		if !ok || x == nil {
			if x, ok = b.Def[n]; !ok {
				out[n] = cty.NullVal(ty)
				continue
			}
		}
		j, _ := json.Marshal(x)
		v, err := ctyjson.Unmarshal(j, ty)
		if err != nil {
			return cty.NilVal, fmt.Errorf("%s: %w", n, err)
		}
		out[n] = v
	}
	for n, c := range b.Blk {
		ety := c.schema().ImpliedType()
		var els []cty.Value
		l, _ := m[n].([]any)
		if one, ok := m[n].(map[string]any); ok {
			l = []any{one}
		}
		for _, e := range l {
			em, _ := e.(map[string]any)
			v, err := c.fromMap(em)
			if err != nil {
				return cty.NilVal, err
			}
			els = append(els, v)
		}
		switch {
		case c.Nest == "single" && len(els) == 0:
			out[n] = cty.NullVal(ety)
		case c.Nest == "single":
			out[n] = els[0]
		case strings.HasPrefix(c.Nest, "set") && len(els) == 0:
			out[n] = cty.SetValEmpty(ety)
		case strings.HasPrefix(c.Nest, "set"):
			out[n] = cty.SetVal(els)
		case len(els) == 0:
			out[n] = cty.ListValEmpty(ety)
		default:
			out[n] = cty.ListVal(els)
		}
	}
	return cty.ObjectVal(out), nil
}

// withDefaults fills optional attributes that have a provider default, at every level.
func (b *blockDef) withDefaults(v cty.Value) cty.Value {
	if v.IsNull() || !v.IsKnown() {
		return v
	}
	m := v.AsValueMap()
	for n, dv := range b.Def {
		if m[n].IsNull() {
			j, _ := json.Marshal(dv)
			if x, err := ctyjson.Unmarshal(j, m[n].Type()); err == nil {
				m[n] = x
			}
		}
	}
	for n, c := range b.Blk {
		x := m[n]
		if x.IsNull() || !x.IsKnown() {
			continue
		}
		if c.Nest == "single" {
			m[n] = c.withDefaults(x)
			continue
		}
		var els []cty.Value
		for it := x.ElementIterator(); it.Next(); {
			_, e := it.Element()
			els = append(els, c.withDefaults(e))
		}
		if len(els) == 0 {
			continue
		}
		if x.Type().IsSetType() {
			m[n] = cty.SetVal(els)
		} else {
			m[n] = cty.ListVal(els)
		}
	}
	return cty.ObjectVal(m)
}

func (p *memProvider) PlanResourceChange(_ context.Context, r providers.PlanResourceChangeRequest) (o providers.PlanResourceChangeResponse) {
	if r.ProposedNewState.IsNull() { // destroy
		o.PlannedState = r.ProposedNewState
		return
	}
	b := p.def().Resources[r.TypeName]
	m := b.withDefaults(r.ProposedNewState).AsValueMap()
	for n, s := range b.Attr {
		a := parseAttr(s)
		if r.PriorState.IsNull() {
			if a.comp && m[n].IsNull() {
				m[n] = cty.UnknownVal(a.ty)
			}
			continue
		}
		if a.force && !r.PriorState.GetAttr(n).RawEquals(m[n]) {
			o.RequiresReplace = append(o.RequiresReplace, cty.GetAttrPath(n))
		}
	}
	if !r.PriorState.IsNull() {
		for n, c := range b.Blk {
			if strings.HasSuffix(c.Nest, " f") && !r.PriorState.GetAttr(n).RawEquals(m[n]) {
				o.RequiresReplace = append(o.RequiresReplace, cty.GetAttrPath(n))
			}
		}
	}
	o.PlannedState = cty.ObjectVal(m)
	return
}

func (p *memProvider) pattern(pat, seed string, m map[string]cty.Value) string {
	h := sha256.Sum256([]byte(seed))
	s := strings.NewReplacer("%h", "0"+hex.EncodeToString(h[:])[:16], "%s", hex.EncodeToString(h[:])[:8], "%r", p.region, "%a", "123456789012").Replace(pat)
	for n, v := range m {
		if strings.Contains(s, "{"+n+"}") {
			x := ""
			if u, _ := v.Unmark(); u.IsKnown() && !u.IsNull() {
				if c, err := convert.Convert(u, cty.String); err == nil {
					x = c.AsString()
				}
			}
			s = strings.ReplaceAll(s, "{"+n+"}", x)
		}
	}
	return s
}

func (p *memProvider) toMap(v cty.Value) map[string]any {
	j, err := ctyjson.Marshal(v, v.Type())
	if err != nil {
		return nil
	}
	var m map[string]any
	_ = json.Unmarshal(j, &m)
	return m
}

func (p *memProvider) ApplyResourceChange(_ context.Context, r providers.ApplyResourceChangeRequest) (o providers.ApplyResourceChangeResponse) {
	c := p.cloud
	c.mu.Lock()
	defer c.mu.Unlock()
	key := func(v cty.Value) string { return r.TypeName + "/" + v.GetAttr("id").AsString() }
	if r.PlannedState.IsNull() {
		c.call("DELETE %s", key(r.PriorState))
		delete(c.objs, key(r.PriorState))
		o.NewState = r.PlannedState
		return
	}
	b := p.def().Resources[r.TypeName]
	m := r.PlannedState.AsValueMap()
	create := r.PriorState.IsNull()
	if create {
		pat := b.ID
		if pat == "" {
			pat = r.TypeName + "-%s"
		}
		taken := func() bool { // the counter restarts with every call: skip the numbers whose ids are in the cloud
			h := p.pattern("%s", fmt.Sprintf("%s/%d", r.TypeName, c.n), nil)
			for k := range c.objs {
				if strings.HasPrefix(k, r.TypeName+"/") && strings.Contains(k, h) {
					return true
				}
			}
			return false
		}
		for c.n++; taken(); c.n++ {
		}
		seed := fmt.Sprintf("%s/%d", r.TypeName, c.n)
		fill := func(n string) {
			if m[n].IsKnown() {
				return
			}
			a := parseAttr(b.Attr[n])
			switch {
			case b.Gen[n] != "":
				v, err := convert.Convert(cty.StringVal(p.pattern(b.Gen[n], seed+n, m)), a.ty)
				if err != nil {
					v = cty.NullVal(a.ty)
				}
				m[n] = v
			case a.ty == cty.String:
				m[n] = cty.StringVal(p.pattern(n+"-%s", seed+n, m))
			default:
				m[n] = cty.NullVal(a.ty)
			}
		}
		names := make([]string, 0, len(b.Attr))
		for n := range b.Attr {
			names = append(names, n)
		}
		sort.Strings(names)
		if !m["id"].IsKnown() {
			for _, n := range names { // the id may be made from a generated name
				if strings.Contains(pat, "{"+n+"}") {
					fill(n)
				}
			}
			m["id"] = cty.StringVal(p.pattern(pat, seed, m))
		}
		for _, n := range names {
			fill(n)
		}
	}
	st := cty.ObjectVal(m)
	k := key(st)
	if _, exists := c.objs[k]; create && exists {
		o.NewState = cty.NullVal(st.Type())
		o.Diagnostics = o.Diagnostics.Append(tfdiags.Sourceless(tfdiags.Error, "creating "+r.TypeName,
			fmt.Sprintf("AlreadyExists: %s already exists in the cloud and is not in the state. Import it, or choose another name.", k)))
		return
	}
	verb := "UPDATE"
	if create {
		verb = "CREATE"
	}
	c.call("%s %s", verb, k)
	c.objs[k] = p.toMap(st)
	o.NewState = st
	return
}

func (p *memProvider) ReadResource(_ context.Context, r providers.ReadResourceRequest) (o providers.ReadResourceResponse) {
	c := p.cloud
	c.mu.Lock()
	defer c.mu.Unlock()
	o.NewState = r.PriorState
	if r.PriorState.IsNull() || len(c.objs) == 0 { // no cloud given: trust the state
		return
	}
	m, ok := c.objs[r.TypeName+"/"+r.PriorState.GetAttr("id").AsString()]
	if !ok {
		if p.name != "random" {
			o.NewState = cty.NullVal(r.PriorState.Type())
		}
		return
	}
	v, err := p.def().Resources[r.TypeName].fromMap(m)
	o.NewState, o.Diagnostics = v, o.Diagnostics.Append(err)
	return
}

func (p *memProvider) ImportResourceState(_ context.Context, r providers.ImportResourceStateRequest) (o providers.ImportResourceStateResponse) {
	m, ok := p.cloud.objs[r.TypeName+"/"+r.Target.ID]
	if !ok {
		o.Diagnostics = o.Diagnostics.Append(tfdiags.Sourceless(tfdiags.Error, "Cannot import non-existent remote object",
			fmt.Sprintf("While attempting to import %s, the provider detected that no object exists with the id %q.", r.TypeName, r.Target.ID)))
		return
	}
	v, err := p.def().Resources[r.TypeName].fromMap(m)
	if err != nil {
		o.Diagnostics = o.Diagnostics.Append(err)
		return
	}
	o.ImportedResources = []providers.ImportedResource{{TypeName: r.TypeName, State: v}}
	return
}

func strs(v cty.Value) (out []string) {
	if v.IsNull() || !v.IsKnown() {
		return
	}
	for it := v.ElementIterator(); it.Next(); {
		_, e := it.Element()
		out = append(out, e.AsString())
	}
	return
}
func oneOrMany(s []string) any {
	if len(s) == 1 {
		return s[0]
	}
	return s
}

func (p *memProvider) ReadDataSource(_ context.Context, r providers.ReadDataSourceRequest) (o providers.ReadDataSourceResponse) {
	b := p.def().Data[r.TypeName]
	m := b.withDefaults(r.Config).AsValueMap()
	set := func(k string, v cty.Value) { m[k] = v }
	switch r.TypeName {
	case "aws_availability_zones":
		set("names", cty.ListVal([]cty.Value{cty.StringVal(p.region + "a"), cty.StringVal(p.region + "b"), cty.StringVal(p.region + "c")}))
	case "aws_iam_policy_document":
		doc := map[string]any{"Version": "2012-10-17"}
		var sts []any
		for it := m["statement"].ElementIterator(); it.Next(); {
			_, s := it.Element()
			st := map[string]any{"Effect": s.GetAttr("effect").AsString()}
			if x := s.GetAttr("sid"); !x.IsNull() {
				st["Sid"] = x.AsString()
			}
			if x := strs(s.GetAttr("actions")); x != nil {
				st["Action"] = oneOrMany(x)
			}
			if x := strs(s.GetAttr("resources")); x != nil {
				st["Resource"] = oneOrMany(x)
			}
			pr := map[string]any{}
			for pi := s.GetAttr("principals").ElementIterator(); pi.Next(); {
				_, e := pi.Element()
				pr[e.GetAttr("type").AsString()] = oneOrMany(strs(e.GetAttr("identifiers")))
			}
			if len(pr) > 0 {
				st["Principal"] = pr
			}
			cond := map[string]map[string]any{}
			for ci := s.GetAttr("condition").ElementIterator(); ci.Next(); {
				_, e := ci.Element()
				t := e.GetAttr("test").AsString()
				if cond[t] == nil {
					cond[t] = map[string]any{}
				}
				cond[t][e.GetAttr("variable").AsString()] = oneOrMany(strs(e.GetAttr("values")))
			}
			if len(cond) > 0 {
				st["Condition"] = cond
			}
			sts = append(sts, st)
		}
		doc["Statement"] = sts
		j, _ := json.MarshalIndent(doc, "", "  ")
		set("json", cty.StringVal(string(j)))
	default: // look it up in the cloud: every argument that is set must match
		found := ""
		keys := make([]string, 0)
		for k := range p.cloud.objs {
			keys = append(keys, k)
		}
		sort.Strings(keys)
	next:
		for _, k := range keys {
			if !strings.HasPrefix(k, r.TypeName+"/") {
				continue
			}
			obj := p.cloud.objs[k]
			for n, v := range p.toMap(r.Config) {
				if v == nil {
					continue
				}
				a, _ := json.Marshal(v)
				bb, _ := json.Marshal(obj[n])
				if string(a) != string(bb) {
					continue next
				}
			}
			found = k
			break
		}
		if found != "" {
			v, err := b.fromMap(p.cloud.objs[found])
			o.State, o.Diagnostics = v, o.Diagnostics.Append(err)
			return
		}
		if len(b.Gen) == 0 {
			o.Diagnostics = o.Diagnostics.Append(tfdiags.Sourceless(tfdiags.Error, "no matching "+r.TypeName+" found", "The query returned no results. Change the search criteria and try again."))
			return
		}
	}
	for n, s := range b.Attr {
		if m[n].IsNull() && b.Gen[n] != "" {
			v, err := convert.Convert(cty.StringVal(p.pattern(b.Gen[n], r.TypeName, m)), parseAttr(s).ty)
			if err == nil {
				m[n] = v
			}
		}
	}
	o.State = cty.ObjectVal(m)
	return
}
