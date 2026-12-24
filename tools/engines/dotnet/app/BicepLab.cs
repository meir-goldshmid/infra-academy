using System.Text.Json;
using System.Text.Json.Nodes;
using Bicep.Core;
using Bicep.Core.Diagnostics;
using Bicep.Core.Extensions;
using Bicep.Core.Text;
using Bicep.Core.TypeSystem;
using Bicep.Core.Utils.Snapshots;
using Bicep.IO.Abstraction;
using Bicep.IO.InMemory;
using Microsoft.Extensions.DependencyInjection;

static class BicepLab
{
    /// <summary>{files, entry, resourceGroup, location}: `bicep build` (or build-params + snapshot when entry is a .bicepparam).</summary>
    public static async Task<string> Run(string json)
    {
        var req = JsonNode.Parse(json)!;
        var explorer = new InMemoryFileExplorer();
        foreach (var f in req["files"]!.AsObject()) explorer.GetFile(IOUri.FromFilePath("/work/" + f.Key)).WriteAllText(f.Value!.ToString());
        var compiler = BicepCompiler.Create(s => s.AddSingleton<IFileExplorer>(explorer).AddSingleton<IHttpClientFactory, Offline>());
        var entry = req["entry"]!.ToString();
        var comp = await compiler.CreateCompilation(IOUri.FromFilePath("/work/" + entry), skipRestore: true);
        var diags = new JsonArray(); bool errors = false;
        foreach (var (file, ds) in comp.GetAllDiagnosticsByBicepFile())
            foreach (var d in ds.Where(d => d.Level >= DiagnosticLevel.Info))
            {
                errors |= d.IsError();
                var (line, ch) = TextCoordinateConverter.GetPosition(file.LineStarts, d.Span.Position);
                diags.Add(new JsonObject { ["file"] = file.FileHandle.Uri.Path.Replace("/work/", ""), ["line"] = line + 1, ["col"] = ch + 1, ["severity"] = d.Level.ToString().ToLowerInvariant(), ["code"] = d.Code, ["message"] = d.Message });
            }
        var res = new JsonObject { ["ok"] = !errors, ["diags"] = diags };
        if (errors) return res.ToJsonString();
        string? template, parameters = null;
        if (entry.EndsWith(".bicepparam")) { var p = comp.Emitter.Parameters(); template = p.Template?.Template; parameters = p.Parameters; }
        else template = comp.Emitter.Template().Template;
        if (template is not null) res["template"] = JsonNode.Parse(template);
        if (parameters is not null) res["parameters"] = JsonNode.Parse(parameters);
        if (template is not null && req["snapshot"]?.GetValue<bool>() != false)
            try
            {
                var scope = comp.GetEntrypointSemanticModel().TargetScope; // for a .bicepparam file: the scope of the file that it uses
                var snap = await SnapshotHelper.GetSnapshot(scope, template,
                    parameters ?? req["params"]?.ToJsonString() ?? """{"$schema":"https://schema.management.azure.com/schemas/2019-04-01/deploymentParameters.json#","contentVersion":"1.0.0.0","parameters":{}}""",
                    "00000000-0000-0000-0000-000000000001", null, "00000000-0000-0000-0000-000000000002", scope == ResourceScope.ResourceGroup ? req["resourceGroup"]?.ToString() ?? "rg-demo" : null, "main", req["location"]?.ToString() ?? "westeurope", [], default);
                res["resources"] = new JsonArray([.. snap.PredictedResources.Select(r => JsonNode.Parse(r.GetRawText()))]);
                res["outputs"] = new JsonObject(snap.Outputs.Select(o => KeyValuePair.Create(o.Key, JsonNode.Parse(o.Value.GetRawText()))));
            }
            catch (Exception e) { res["deployError"] = e.Message; }
        return res.ToJsonString();
    }
}

/// <summary>No registry and no module catalog in the browser: every request fails, and local modules are enough.</summary>
sealed class Offline : HttpMessageHandler, IHttpClientFactory
{
    public HttpClient CreateClient(string name) => new(this, false);
    protected override Task<HttpResponseMessage> SendAsync(HttpRequestMessage r, CancellationToken ct) => throw new HttpRequestException("the lab is offline");
}
