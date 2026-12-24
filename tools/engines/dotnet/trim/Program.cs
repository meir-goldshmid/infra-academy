// Azure.Bicep.Types.Az describes every Azure resource type and API version (39 MB). Keep the providers the
// katas use and the two newest stable versions of each type.
using System.IO.Compression;
using System.Text;
using System.Text.Json.Nodes;
using Mono.Cecil;
string[] keep = ["microsoft.storage", "microsoft.web", "microsoft.keyvault", "microsoft.network", "microsoft.containerservice", "microsoft.containerregistry", "microsoft.operationalinsights", "microsoft.insights", "microsoft.managedidentity", "microsoft.authorization", "microsoft.sql", "microsoft.dbforpostgresql", "microsoft.servicebus", "microsoft.app", "microsoft.resources", "microsoft.documentdb"];
byte[] Inflate(byte[] b) { using var d = new DeflateStream(new MemoryStream(b), CompressionMode.Decompress); var m = new MemoryStream(); d.CopyTo(m); return m.ToArray(); }
byte[] Deflate(byte[] b) { var m = new MemoryStream(); using (var d = new DeflateStream(m, CompressionLevel.SmallestSize, true)) d.Write(b); return m.ToArray(); }
var mod = ModuleDefinition.ReadModule(args[0]);
var res = mod.Resources.Cast<EmbeddedResource>().ToDictionary(r => r.Name);
var index = JsonNode.Parse(Inflate(res["index.json.deflated"].GetResourceData()))!.AsObject();
var all = index["resources"]!.AsObject();
var chosen = all.Select(kv => kv.Key).Where(k => keep.Contains(k.Split('/')[0].ToLowerInvariant()) && !k.Contains("preview"))
  .GroupBy(k => k.Split('@')[0].ToLowerInvariant()).SelectMany(g => g.OrderByDescending(k => k.Split('@')[1]).Take(2)).ToHashSet();
foreach (var k in all.Select(kv => kv.Key).ToList()) if (!chosen.Contains(k)) all.Remove(k);
var files = new HashSet<string>();
void Refs(JsonNode? n) {
  if (n is JsonObject o) foreach (var (k, v) in o) { if (k == "$ref" && v is not null) { var f = v.ToString().Split('#')[0]; if (f != "") files.Add(f); } else Refs(v); }
  else if (n is JsonArray a) foreach (var x in a) Refs(x);
}
if (index["resourceFunctions"] is JsonObject fn) foreach (var t in fn.Select(x => x.Key).ToList()) if (!keep.Contains(t.Split('/')[0].ToLowerInvariant())) fn.Remove(t);
Refs(index);
foreach (var r in res.Values) if (r.Name != "index.json.deflated" && r.Name.EndsWith("types.json.deflated") && !files.Contains(r.Name[..^".deflated".Length])) mod.Resources.Remove(r);
mod.Resources.Remove(res["index.json.deflated"]);
mod.Resources.Add(new EmbeddedResource("index.json.deflated", ManifestResourceAttributes.Public, Deflate(Encoding.UTF8.GetBytes(index.ToJsonString()))));
mod.Write(args[1]);
Console.WriteLine($"types: {all.Count} versions, {files.Count} files, {new FileInfo(args[1]).Length / 1024} KB");
