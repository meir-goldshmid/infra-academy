package tf

import (
	"context"
	"errors"

	"github.com/zclconf/go-cty/cty"

	"github.com/opentofu/opentofu/internal/addrs"
	"github.com/opentofu/opentofu/internal/configs/configschema"
	"github.com/opentofu/opentofu/internal/encryption"
	"github.com/opentofu/opentofu/internal/providers"
	"github.com/opentofu/opentofu/internal/tfdiags"
)

// terraform_remote_state would link every cloud backend into the browser build.
var errNoRemote = errors.New("terraform_remote_state is not available in this lab (there is no network)")

func dataSourceRemoteStateGetSchema() providers.Schema {
	return providers.Schema{Block: &configschema.Block{Attributes: map[string]*configschema.Attribute{
		"backend":   {Type: cty.String, Required: true},
		"config":    {Type: cty.DynamicPseudoType, Optional: true},
		"defaults":  {Type: cty.DynamicPseudoType, Optional: true},
		"outputs":   {Type: cty.DynamicPseudoType, Computed: true},
		"workspace": {Type: cty.String, Optional: true},
	}}}
}
func dataSourceRemoteStateValidate(cty.Value) tfdiags.Diagnostics {
	return tfdiags.Diagnostics{}.Append(errNoRemote)
}
func dataSourceRemoteStateRead(context.Context, cty.Value, encryption.StateEncryption, addrs.AbsResourceInstance) (cty.Value, tfdiags.Diagnostics) {
	return cty.NilVal, tfdiags.Diagnostics{}.Append(errNoRemote)
}
