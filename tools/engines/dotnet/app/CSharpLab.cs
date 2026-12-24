using System.Diagnostics;
using System.Reflection;
using System.Reflection.Metadata;
using System.Text.Json;
using System.Text.Json.Nodes;
using Microsoft.CodeAnalysis;
using Microsoft.CodeAnalysis.CSharp;
using Xunit;

static class CSharpLab
{
    static List<MetadataReference>? refs;

    // The loaded assemblies are the references: no separate reference pack to download.
    static unsafe List<MetadataReference> Refs()
    {
        if (refs is not null) return refs;
        var list = new List<MetadataReference>();
        var seen = new HashSet<string>();
        void Add(Assembly a)
        {
            if (!seen.Add(a.GetName().Name!)) return;
            if (a.TryGetRawMetadata(out byte* p, out int n)) list.Add(AssemblyMetadata.Create(ModuleMetadata.CreateFromMetadata((nint)p, n)).GetReference(display: a.GetName().Name));
            foreach (var r in a.GetReferencedAssemblies()) if (r.Name!.StartsWith("System") || r.Name is "netstandard" or "mscorlib") try { Add(Assembly.Load(r)); } catch { }
        }
        Add(typeof(object).Assembly);
        foreach (var n in new[] { "System.Runtime", "System.Console", "System.Collections", "System.Collections.Concurrent", "System.Collections.Immutable", "System.Linq", "System.Linq.AsyncEnumerable", "System.Threading", "System.Threading.Tasks", "System.Threading.Channels", "System.Text.Json", "System.Text.RegularExpressions", "System.Net.Http", "System.Net.Primitives", "System.Memory", "System.Runtime.Extensions", "System.Diagnostics.DiagnosticSource", "System.Diagnostics.Process", "System.ComponentModel", "System.ComponentModel.Primitives", "System.Private.Uri", "System.ObjectModel", "System.Security.Cryptography" })
            try { Add(Assembly.Load(n)); } catch { }
        Add(typeof(Assert).Assembly);
        return refs = list;
    }

    const string Usings = "global using System; global using System.Collections.Generic; global using System.IO; global using System.Linq; global using System.Net.Http; global using System.Threading; global using System.Threading.Tasks; global using Xunit;";

    public static async Task<string> Run(string json)
    {
        var req = JsonNode.Parse(json)!;
        var res = new JsonObject();
        var opt = CSharpParseOptions.Default.WithLanguageVersion(LanguageVersion.Latest);
        var trees = req["files"]!.AsObject().Select(f => CSharpSyntaxTree.ParseText(f.Value!.ToString(), opt, f.Key)).ToList();
        trees.Add(CSharpSyntaxTree.ParseText(Usings, opt, "GlobalUsings.cs"));
        bool exe = trees.Any(t => t.GetRoot().ChildNodes().Any(n => n is Microsoft.CodeAnalysis.CSharp.Syntax.GlobalStatementSyntax));
        var comp = CSharpCompilation.Create("kata" + Guid.NewGuid().ToString("N"), trees, Refs(),
            new CSharpCompilationOptions(exe ? OutputKind.ConsoleApplication : OutputKind.DynamicallyLinkedLibrary, nullableContextOptions: NullableContextOptions.Enable, optimizationLevel: OptimizationLevel.Release, concurrentBuild: false, allowUnsafe: false));
        using var ms = new MemoryStream();
        var emit = comp.Emit(ms);
        var diags = new JsonArray();
        foreach (var d in emit.Diagnostics.Where(d => d.Severity >= DiagnosticSeverity.Warning && !d.IsSuppressed && d.Id is not ("CS1701" or "CS1702")).Take(40))
        {
            var p = d.Location.GetLineSpan();
            diags.Add(new JsonObject { ["file"] = p.Path, ["line"] = p.StartLinePosition.Line + 1, ["severity"] = d.Severity.ToString().ToLowerInvariant(), ["id"] = d.Id, ["message"] = d.GetMessage() });
        }
        res["diags"] = diags; res["compiled"] = emit.Success;
        if (!emit.Success) { res["ok"] = false; res["out"] = ""; res["tests"] = new JsonArray(); return res.ToJsonString(); }

        var stdout = new StringWriter();
        var old = Console.Out; Console.SetOut(TextWriter.Synchronized(stdout));
        var tests = new JsonArray(); bool ok = true;
        try
        {
            var asm = Assembly.Load(ms.ToArray());
            if (exe) { 
                // an async Main has a generated entry point that blocks, which one thread can't do: call the async method itself
                var main = asm.EntryPoint!; if (main.Name == "<Main>") main = main.DeclaringType!.GetMethods(BindingFlags.Static | BindingFlags.Public | BindingFlags.NonPublic).First(x => x.Name is "<Main>$" or "Main" && typeof(Task).IsAssignableFrom(x.ReturnType));
                var r = main.Invoke(null, main.GetParameters().Length == 0 ? null : [Array.Empty<string>()]); if (r is Task t) await t;
            }
            foreach (var type in asm.GetTypes().Where(t => t.IsClass && !t.ContainsGenericParameters))
                foreach (var m in type.GetMethods(BindingFlags.Public | BindingFlags.Instance | BindingFlags.Static | BindingFlags.DeclaredOnly).OrderBy(m => m.MetadataToken))
                {
                    var fact = m.GetCustomAttribute<FactAttribute>(); if (fact is null) continue;
                    var rows = m.GetCustomAttributes<InlineDataAttribute>().Select(d => d.Data).ToList();
                    if (rows.Count == 0) rows.Add([]);
                    string? error = null; var sw = Stopwatch.StartNew();
                    foreach (var row in rows)
                    {
                        object? inst = null;
                        try
                        {
                            inst = m.IsStatic ? null : Activator.CreateInstance(type);
                            var r = m.Invoke(inst, [.. m.GetParameters().Select((p, i) => row[i] is { } v && !p.ParameterType.IsInstanceOfType(v) && v is IConvertible ? Convert.ChangeType(v, Nullable.GetUnderlyingType(p.ParameterType) ?? p.ParameterType) : row[i])]);
                            var task = r switch { Task t => t, ValueTask v => v.AsTask(), _ => null };
                            if (task is not null) await task.WaitAsync(TimeSpan.FromMilliseconds(fact.Timeout > 0 ? fact.Timeout : 5000));
                        }
                        catch (Exception e)
                        {
                            while (e is TargetInvocationException { InnerException: { } i }) e = i;
                            error = e is AssertException ? e.Message : e is TimeoutException ? "timed out (deadlock, or a task that never completes): " + e.Message : e.GetType().FullName + ": " + e.Message + "\n" + string.Join("\n", (e.StackTrace ?? "").Split('\n').Take(4));
                            if (row.Length > 0) error = "with (" + string.Join(", ", row.Select(x => x ?? "null")) + "): " + error;
                            break;
                        }
                        finally { if (inst is IDisposable d) d.Dispose(); }
                    }
                    ok &= error is null;
                    tests.Add(new JsonObject { ["name"] = fact.DisplayName ?? m.Name, ["ok"] = error is null, ["error"] = error, ["ms"] = sw.ElapsedMilliseconds });
                }
        }
        catch (Exception e) { ok = false; stdout.WriteLine("Unhandled exception. " + (e.InnerException ?? e)); }
        finally { Console.SetOut(old); }
        res["ok"] = ok; res["tests"] = tests; res["out"] = stdout.ToString();
        return res.ToJsonString();
    }
}
