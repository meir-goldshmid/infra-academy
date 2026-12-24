using System.Runtime.InteropServices.JavaScript;

public partial class Api
{
    public static void Main() { }

    /// <summary>files: {path: source}. Compiles them together and runs every [Fact]/[Theory] (or Main when there are none).</summary>
    [JSExport] public static Task<string> Run(string requestJson) => CSharpLab.Run(requestJson);
    [JSExport] public static Task<string> Bicep(string requestJson) => BicepLab.Run(requestJson);
    /// <summary>T-SQL text to a program for web/sql.js.</summary>
    [JSExport] public static string Tsql(string sql) => TsqlLab.Run(sql);
}
