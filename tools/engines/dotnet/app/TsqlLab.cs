using System.Collections;
using System.Text;
using System.Text.Json.Nodes;
using Microsoft.SqlServer.TransactSql.ScriptDom;

/// <summary>
/// Parses T-SQL with Microsoft's own parser and turns it into a small program that web/sql.js runs on PostgreSQL.
/// Statements become PostgreSQL text; DECLARE, IF, WHILE, TRY, EXEC and transactions become nodes.
/// In the text, \u0001name\u0001 is the value of a variable (or @@rowcount, error_message...), filled in at run time.
/// </summary>
sealed class TsqlLab
{
    sealed class Unsupported(TSqlFragment f, string what) : Exception(what) { public int Line => f.StartLine; }
    readonly JsonObject names = [];          // lower-case name -> the name as the user wrote it
    readonly HashSet<int> skip = [];         // tokens that must not be printed
    readonly HashSet<string> ctes = [];
    readonly Dictionary<string, QuerySpecification> cteBody = [];
    readonly List<string> extra = [];        // statements to run after the current one (inline indexes)
    string? table;                           // the table that a CREATE TABLE or ALTER TABLE is working on

    public static string Run(string sql)
    {
        var parser = new TSql170Parser(initialQuotedIdentifiers: true);
        var tree = (TSqlScript)parser.Parse(new StringReader(sql), out var errors);
        var res = new JsonObject { ["errors"] = new JsonArray([.. errors.Select(e => new JsonObject { ["line"] = e.Line, ["number"] = e.Number, ["message"] = e.Message })]) };
        if (errors.Count > 0) return res.ToJsonString();
        FixExists(tree); var lab = new TsqlLab();
        res["batches"] = new JsonArray([.. tree.Batches.Select(b => lab.List(b.Statements))]);
        res["names"] = lab.names;
        return res.ToJsonString();
    }

    /// <summary>ScriptDom starts an EXISTS predicate (and an expression that opens with one) at the bracket, without the keyword. Move the start back.</summary>
    static void FixExists(TSqlFragment f)
    {
        if (f is BooleanExpression && f.FirstTokenIndex > 0)
        {
            int i = f.FirstTokenIndex - 1; while (i > 0 && f.ScriptTokenStream[i].TokenType is TSqlTokenType.WhiteSpace or TSqlTokenType.SingleLineComment or TSqlTokenType.MultilineComment) i--;
            if (f.ScriptTokenStream[i].TokenType == TSqlTokenType.Exists) f.FirstTokenIndex = i;
        }
        foreach (var c in Children(f)) FixExists(c);
    }

    // ---------- statements ----------
    JsonArray List(IEnumerable<TSqlStatement> l) => new([.. l.Select(Node)]);
    JsonArray Body(TSqlStatement? s) => s switch { null => [], BeginEndBlockStatement b => List(b.StatementList.Statements), _ => [Node(s)] };
    JsonNode Node(TSqlStatement s)
    {
        try { target = null; ctes.Clear(); cteBody.Clear(); extra.Clear(); var n = Make(s); n["line"] = s.StartLine; if (extra.Count > 0) n["then"] = new JsonArray([.. extra.Select(x => (JsonNode)x)]); return n; }
        catch (Unsupported e) { return new JsonObject { ["op"] = "unsupported", ["line"] = e.Line, ["message"] = e.Message }; }
    }
    static JsonObject Op(string op, params (string k, JsonNode? v)[] kv) { var o = new JsonObject { ["op"] = op }; foreach (var (k, v) in kv) o[k] = v; return o; }
    JsonObject Sql(string kind, string text, bool rows = false) => Op("sql", ("kind", kind), ("text", text), ("rows", rows));
    JsonObject Make(TSqlStatement s)
    {
        switch (s)
        {
            case SelectStatement q:
                {
                    if (q.Into is not null) { Drop(q.Into, 1); return Sql("select", $"CREATE {Temp(q.Into)}TABLE {E(q.Into)} AS {E(q)}"); }
                    var sets = Specs(q.QueryExpression).SelectMany(x => x.SelectElements).OfType<SelectSetVariable>().ToList();
                    if (sets.Count > 0) return Op("assign", ("text", E(q)), ("vars", new JsonArray([.. sets.Select(v => (JsonNode)Var(v.Variable.Name))])));
                    return Sql("select", E(q), true);
                }
            case InsertStatement i: return Insert(i);
            case UpdateStatement u: return Update(u);
            case DeleteStatement d: return Delete(d);
            case MergeStatement m: return Merge(m);
            case CreateTableStatement t: return Create(t.SchemaObjectName, t.Definition);
            case DeclareTableVariableStatement t:
                { var name = Q(t.Body.VariableName.Value); return Sql("ddl", "DROP TABLE IF EXISTS " + name + "; CREATE TEMP TABLE " + name + " (" + Columns(t.Body.Definition, t.Body.VariableName.Value.ToLowerInvariant()) + ")"); }
            case AlterTableAddTableElementStatement a:
                table = Low(a.SchemaObjectName); return Sql("ddl", $"ALTER TABLE {E(a.SchemaObjectName)} " + string.Join(", ", a.Definition.ColumnDefinitions.Select(c => "ADD COLUMN " + Column(c)).Concat(a.Definition.TableConstraints.Select(c => "ADD " + Constraint(c)))));
            case AlterTableDropTableElementStatement a:
                return Sql("ddl", $"ALTER TABLE {E(a.SchemaObjectName)} " + string.Join(", ", a.AlterTableDropTableElements.Select(e => $"DROP {(e.TableElementType == TableElementType.Column ? "COLUMN" : "CONSTRAINT")} {(e.IsIfExists ? "IF EXISTS " : "")}{E(e.Name)}")));
            case AlterTableAlterColumnStatement a:
                {
                    var c = E(a.ColumnIdentifier); table = Low(a.SchemaObjectName); var l = new List<string>(); var raw = a.ColumnIdentifier.Value.ToLowerInvariant();
                    if (a.DataType is not null) { l.Add($"ALTER COLUMN {c} TYPE {Type(a.DataType)} USING {c}::{Type(a.DataType)}"); var len = Length(a.DataType); l.Add($"DROP CONSTRAINT IF EXISTS {Q("$len_" + raw)}"); if (len > 0) l.Add($"ADD CONSTRAINT {Q("$len_" + raw)} CHECK (length({c}) <= {len})"); }
                    l.Add($"ALTER COLUMN {c} {(a.AlterTableAlterColumnOption is AlterTableAlterColumnOption.NotNull ? "SET" : "DROP")} NOT NULL");
                    return Sql("ddl", $"ALTER TABLE {E(a.SchemaObjectName)} " + string.Join(", ", l));
                }
            case AlterTableConstraintModificationStatement: return Op("nop");
            case CreateIndexStatement x: return Sql("ddl", Index(x.Name, x.OnName is null ? "" : E(x.OnName), x.Unique, x.Columns, x.IncludeColumns, x.FilterPredicate));
            case DropIndexStatement x: return Sql("ddl", string.Join("; ", x.DropIndexClauses.Select(c => "DROP INDEX " + (x.IsIfExists ? "IF EXISTS " : "") + (c is DropIndexClause d ? E(d.Index) : E(c)))));
            case CreateViewStatement or AlterViewStatement or CreateOrAlterViewStatement:
                { var v = (ViewStatementBody)s; return Sql("ddl", (s is CreateViewStatement ? "CREATE VIEW " : "CREATE OR REPLACE VIEW ") + E(v.SchemaObjectName) + (v.Columns.Count > 0 ? " (" + Join(v.Columns) + ")" : "") + " AS " + E(v.SelectStatement)); }
            case DropTableStatement d: return Sql("ddl", "DROP TABLE " + (d.IsIfExists ? "IF EXISTS " : "") + Join(d.Objects));
            case DropViewStatement d: return Sql("ddl", "DROP VIEW " + (d.IsIfExists ? "IF EXISTS " : "") + Join(d.Objects));
            case DropProcedureStatement d: return Op("dropproc", ("names", new JsonArray([.. d.Objects.Select(o => (JsonNode)Low(o))])), ("ifExists", d.IsIfExists));
            case TruncateTableStatement t: return Sql("ddl", $"TRUNCATE TABLE {E(t.TableName)} RESTART IDENTITY");
            case CreateSchemaStatement c: return Sql("ddl", "CREATE SCHEMA " + E(c.Name));
            case ProcedureStatementBody p:
                Q(p.ProcedureReference.Name.BaseIdentifier.Value);
                return Op("proc", ("name", Low(p.ProcedureReference.Name)), ("mode", s is CreateProcedureStatement ? "create" : s is AlterProcedureStatement ? "alter" : "any"),
                    ("params", new JsonArray([.. p.Parameters.Select(x => new JsonObject { ["name"] = Var(x.VariableName.Value), ["type"] = Type(x.DataType), ["len"] = Length(x.DataType), ["default"] = x.Value is null ? null : E(x.Value), ["output"] = x.Modifier == ParameterModifier.Output })])),
                    ("body", List(p.StatementList.Statements.SelectMany(x => x is BeginEndBlockStatement b ? b.StatementList.Statements.AsEnumerable() : [x]))));
            case ExecuteStatement x: return Exec(x);
            case DeclareVariableStatement d:
                return Op("declare", ("vars", new JsonArray([.. d.Declarations.Select(v => new JsonObject { ["name"] = Var(v.VariableName.Value), ["type"] = Type(v.DataType), ["len"] = Length(v.DataType), ["value"] = v.Value is null ? null : E(v.Value) })])));
            case SetVariableStatement v:
                if (v.CursorDefinition is not null || v.Parameters.Count > 0) throw new Unsupported(s, "cursors and methods are not available in this editor");
                return Op("set", ("name", Var(v.Variable.Name)), ("value", v.AssignmentKind == AssignmentKind.Equals ? E(v.Expression) : $"({E(v.Variable)}) {Assign(v.AssignmentKind)} ({E(v.Expression)})"));
            case IfStatement f: return Op("if", ("cond", E(f.Predicate)), ("then", Body(f.ThenStatement)), ("else", Body(f.ElseStatement)));
            case WhileStatement w: return Op("while", ("cond", E(w.Predicate)), ("body", Body(w.Statement)));
            case BreakStatement: return Op("break");
            case ContinueStatement: return Op("continue");
            case BeginEndBlockStatement b: return Op("block", ("body", List(b.StatementList.Statements)));
            case TryCatchStatement t: return Op("try", ("body", List(t.TryStatements.Statements)), ("catch", List(t.CatchStatements.Statements)));
            case ReturnStatement r: return Op("return", ("value", r.Expression is null ? null : E(r.Expression)));
            case PrintStatement p: return Op("print", ("value", E(p.Expression)));
            case ThrowStatement t: return t.ErrorNumber is null ? Op("throw") : Op("throw", ("number", E(t.ErrorNumber)), ("message", E(t.Message)), ("state", E(t.State)));
            case RaiseErrorStatement r: return Op("raiserror", ("message", E(r.FirstParameter)), ("severity", E(r.SecondParameter)), ("state", E(r.ThirdParameter)), ("args", new JsonArray([.. r.OptionalParameters.Select(x => (JsonNode)E(x))])));
            case BeginTransactionStatement: return Op("begin");
            case CommitTransactionStatement: return Op("commit");
            case RollbackTransactionStatement r: return Op("rollback", ("name", r.Name?.Identifier?.Value.ToLowerInvariant()));
            case SaveTransactionStatement v: return Op("save", ("name", v.Name?.Identifier?.Value.ToLowerInvariant()));
            case PredicateSetStatement p: return Op("option", ("name", p.Options.ToString()), ("on", p.IsOn));
            case SetIdentityInsertStatement i: return Op("identity", ("table", E(i.Table)), ("on", i.IsOn));
            case SetTransactionIsolationLevelStatement or SetRowCountStatement or UseStatement or WaitForStatement or CheckpointStatement or UpdateStatisticsStatement: return Op("nop");
            case SetStatisticsStatement: throw new Unsupported(s, "SET STATISTICS needs the real server. This editor has no SQL Server storage engine, so there are no logical reads to show");
        }
        throw new Unsupported(s, $"{s.GetType().Name.Replace("Statement", "")} is not available in this editor");
    }
    JsonObject Exec(ExecuteStatement x)
    {
        var spec = x.ExecuteSpecification; JsonObject P(ExecuteParameter p) => new() { ["name"] = p.Variable is null ? null : Var(p.Variable.Name), ["value"] = E(p.ParameterValue), ["output"] = p.IsOutput, ["var"] = p.ParameterValue is VariableReference v ? Var(v.Name) : null };
        switch (spec.ExecutableEntity)
        {
            case ExecutableStringList l: return Op("dynamic", ("text", string.Join(" + ", l.Strings.Select(E))));
            case ExecutableProcedureReference r when r.ProcedureReference?.ProcedureReference is { } pr:
                Q(pr.Name.BaseIdentifier.Value); return Op("exec", ("name", Low(pr.Name)), ("args", new JsonArray([.. r.Parameters.Select(P)])), ("ret", spec.Variable is null ? null : Var(spec.Variable.Name)));
        }
        throw new Unsupported(x, "this kind of EXEC is not available in this editor");
    }

    // ---------- INSERT, UPDATE, DELETE, MERGE ----------
    static JsonObject WithRows(JsonObject o, OutputClause? c) { o["rows"] = c is not null; return o; }
    string With(StatementWithCtesAndXmlNamespaces s) => s.WithCtesAndXmlNamespaces is null ? "" : E(s.WithCtesAndXmlNamespaces) + " ";
    string Output(OutputClause? c) => c is null ? "" : " RETURNING " + Join(c.SelectColumns);
    string Into(string sql, OutputIntoClause? c, string with)
    {
        if (c is null) return with + sql;
        return $"{(with == "" ? "WITH " : with + ", ")}\"$out\" AS ({sql} RETURNING {Join(c.SelectColumns)}) INSERT INTO {E(c.IntoTable)}{(c.IntoTableColumns.Count > 0 ? " (" + Join(c.IntoTableColumns) + ")" : "")} SELECT * FROM \"$out\"";
    }
    JsonObject Insert(InsertStatement s)
    {
        var i = s.InsertSpecification; var with = With(s); var t = E(i.Target);
        if (i.InsertSource is ExecuteInsertSource) throw new Unsupported(s, "INSERT ... EXEC is not available in this editor");
        var src = i.InsertSource is ValuesInsertSource { IsDefaultValues: true } ? "DEFAULT VALUES" : i.InsertSource is ValuesInsertSource v ? "VALUES " + Join(v.RowValues) : E(i.InsertSource);
        var sql = $"INSERT INTO {t}{(i.Columns.Count > 0 ? " (" + string.Join(", ", i.Columns.Select(c => E(c.MultiPartIdentifier.Identifiers[^1]))) + ")" : "")} \u0002{t}\u0002{src}{Output(i.OutputClause)}";
        return WithRows(Sql("insert", Into(sql, i.OutputIntoClause, with)), i.OutputClause);
    }
    // T-SQL can change a table through a join or a CTE. PostgreSQL finds the same rows by their physical address (ctid).
    (string table, string from, string where) Target(UpdateDeleteSpecificationBase u)
    {
        own = "\"$t\"";
        var where = u.WhereClause is null ? "" : E(u.WhereClause.SearchCondition);
        if (u.WhereClause?.Cursor is not null) throw new Unsupported(u, "WHERE CURRENT OF is not available in this editor");
        if (u.Target is VariableTableReference vt) return (E(vt), "", where);
        var name = ((u.Target as NamedTableReference) ?? throw new Unsupported(u, "this target is not available in this editor")).SchemaObject; var low = Low(name);
        if (u.FromClause is null && cteBody.TryGetValue(low, out var q))
        {
            var bt = Base(q, name); return (E(bt.SchemaObject), Q(low), $"\"$t\".ctid = {Q(low)}.\"$ctid\"" + (where == "" ? "" : $" AND ({where})"));
        }
        if (u.FromClause is null) return (E(name), "", where);
        var all = new List<TableReference>(); foreach (var r in u.FromClause.TableReferences) Leaves(r, all);
        var hit = all.OfType<NamedTableReference>().FirstOrDefault(r => r.Alias?.Value.ToLowerInvariant() == low) ?? all.OfType<NamedTableReference>().FirstOrDefault(r => Low(r.SchemaObject) == low);
        if (hit is null) throw new Unsupported(u, $"the target {name.BaseIdentifier.Value} must be a table in the FROM clause");
        if (Spine(u.FromClause.TableReferences[0], hit) is { } sp && !cteBody.ContainsKey(Low(hit.SchemaObject)))
        {
            own = Q(hit.Alias?.Value ?? hit.SchemaObject.BaseIdentifier.Value); var rest = sp.tables.Select(E).Concat(u.FromClause.TableReferences.Skip(1).Select(E)); var on = sp.on.Select(x => $"({E(x)})").Concat(where == "" ? [] : [$"({where})"]);
            return (E(hit.SchemaObject), string.Join(", ", rest), string.Join(" AND ", on));
        }
        var alias = Q(hit.Alias?.Value ?? hit.SchemaObject.BaseIdentifier.Value); var isCte = cteBody.TryGetValue(Low(hit.SchemaObject), out var q2);
        return (isCte ? E(Base(q2!, name).SchemaObject) : E(hit.SchemaObject), Join(u.FromClause.TableReferences), $"\"$t\".ctid = {alias}.{(isCte ? "\"$ctid\"" : "ctid")}" + (where == "" ? "" : $" AND ({where})"));
    }
    bool joined;
    string own = "\"$t\"";                    // the name of the changed table inside the current UPDATE or DELETE
    static (List<TableReference> tables, List<BooleanExpression> on)? Spine(TableReference r, NamedTableReference hit) => r switch
    {
        NamedTableReference n when n == hit => ([], []),
        QualifiedJoin { QualifiedJoinType: QualifiedJoinType.Inner } j when Spine(j.FirstTableReference, hit) is { } s => ([.. s.tables, j.SecondTableReference], [.. s.on, j.SearchCondition]),
        _ => null
    };
    NamedTableReference Base(QuerySpecification q, TSqlFragment at) => q.FromClause?.TableReferences is [NamedTableReference n] && q.GroupByClause is null ? n : throw new Unsupported(at, "changing rows through a CTE works here only when the CTE reads one table");
    static void Leaves(TableReference r, List<TableReference> l) { switch (r) { case JoinTableReference j: Leaves(j.FirstTableReference, l); Leaves(j.SecondTableReference, l); break; case JoinParenthesisTableReference p: Leaves(p.Join, l); break; default: l.Add(r); break; } }
    string Sets(IEnumerable<SetClause> l) => string.Join(", ", l.Select(E));
    JsonObject Update(UpdateStatement s)
    {
        var u = s.UpdateSpecification; Mark(u.Target, u.FromClause); var with = With(s); var (t, from, where) = Target(u); if (u.TopRowFilter is not null) where = Top(u.TopRowFilter, t, from, where, u); joined = from != "";
        var vars = u.SetClauses.OfType<AssignmentSetClause>().Where(c => c.Variable is not null).ToList(); if (vars.Count > 0) throw new Unsupported(s, "UPDATE ... SET @variable = is not available in this editor. Use OUTPUT");
        var sql = $"UPDATE {t}{(from == "" && own == "\"$t\"" ? "" : " AS " + own)} SET {Sets(u.SetClauses)}{(from == "" ? "" : " FROM " + from)}{(where == "" ? "" : " WHERE " + where)}{Output(u.OutputClause)}";
        return WithRows(Sql("update", Into(sql, u.OutputIntoClause, with)), u.OutputClause);
    }
    JsonObject Delete(DeleteStatement s)
    {
        var u = s.DeleteSpecification; Mark(u.Target, u.FromClause); var with = With(s); var (t, from, where) = Target(u); if (u.TopRowFilter is not null) where = Top(u.TopRowFilter, t, from, where, u);
        var sql = $"DELETE FROM {t}{(from == "" && own == "\"$t\"" ? "" : " AS " + own)}{(from == "" ? "" : " USING " + from)}{(where == "" ? "" : " WHERE " + where)}{Output(u.OutputClause)}";
        return WithRows(Sql("delete", Into(sql, u.OutputIntoClause, with)), u.OutputClause);
    }
    string Top(TopRowFilter f, string t, string from, string where, TSqlFragment at)
    {
        if (f.Percent || from != "") throw new Unsupported(at, "TOP here works only on one table, with a number of rows");
        return $"ctid IN (SELECT ctid FROM {t}{(where == "" ? "" : " WHERE " + where)} LIMIT {E(f.Expression)})";
    }
    JsonObject Merge(MergeStatement s)
    {
        joined = false;
        var m = s.MergeSpecification; var with = With(s); var sb = new StringBuilder($"MERGE INTO {E(m.Target)}{(m.TableAlias is null ? "" : " AS " + E(m.TableAlias))} USING {E(m.TableReference)} ON {E(m.SearchCondition)}");
        foreach (var c in m.ActionClauses)
        {
            sb.Append(c.Condition switch { MergeCondition.Matched => " WHEN MATCHED", MergeCondition.NotMatchedBySource => " WHEN NOT MATCHED BY SOURCE", _ => " WHEN NOT MATCHED BY TARGET" });
            if (c.SearchCondition is not null) sb.Append(" AND " + E(c.SearchCondition));
            sb.Append(" THEN " + c.Action switch { UpdateMergeAction a => "UPDATE SET " + Sets(a.SetClauses), DeleteMergeAction => "DELETE", InsertMergeAction a => $"INSERT{(a.Columns.Count > 0 ? " (" + string.Join(", ", a.Columns.Select(x => E(x.MultiPartIdentifier.Identifiers[^1]))) + ")" : "")} VALUES {Join(a.Source.RowValues)}", _ => throw new Unsupported(s, "unknown MERGE action") });
        }
        return WithRows(Sql("merge", Into(sb + Output(m.OutputClause), m.OutputIntoClause, with)), m.OutputClause);
    }

    // ---------- tables ----------
    static string Temp(SchemaObjectName n) => n.BaseIdentifier.Value.StartsWith('#') ? "TEMP " : "";
    JsonObject Create(SchemaObjectName name, TableDefinition d)
    {
        table = Low(name); foreach (var x in d.Indexes) extra.Add(Index(x.Name, E(name), x.Unique, x.Columns, x.IncludeColumns, x.FilterPredicate));
        foreach (var c in d.ColumnDefinitions.Where(c => c.Index is not null)) extra.Add($"CREATE {(c.Index.Unique ? "UNIQUE " : "")}INDEX {E(c.Index.Name)} ON {E(name)} ({E(c.ColumnIdentifier)})");
        return Sql("ddl", $"CREATE {Temp(name)}TABLE {E(name)} ({Columns(d, table)})");
    }
    string Columns(TableDefinition d, string t) { table = t; return string.Join(", ", d.ColumnDefinitions.Select(Column).Concat(d.TableConstraints.Select(Constraint))); }
    string Column(ColumnDefinition c)
    {
        var n = E(c.ColumnIdentifier); if (c.ComputedColumnExpression is not null) return $"{n} {Guess(c.ComputedColumnExpression)} GENERATED ALWAYS AS ({E(c.ComputedColumnExpression)}) {(c.IsPersisted ? "STORED" : "VIRTUAL")}";
        var sb = new StringBuilder($"{n} {Type(c.DataType)}"); var len = Length(c.DataType);
        if (c.IdentityOptions is { } id) sb.Append($" GENERATED ALWAYS AS IDENTITY (START WITH {(id.IdentitySeed is null ? "1" : E(id.IdentitySeed))} INCREMENT BY {(id.IdentityIncrement is null ? "1" : E(id.IdentityIncrement))} MINVALUE 0)");
        if (len > 0) sb.Append($" CONSTRAINT {Q("$len_" + c.ColumnIdentifier.Value)} CHECK (length({n}) <= {len})");
        if (c.DataType is SqlDataTypeReference { SqlDataTypeOption: SqlDataTypeOption.Bit }) sb.Append($" CHECK ({n} IN (0, 1))");
        if (c.DefaultConstraint is not null) sb.Append($" DEFAULT ({E(c.DefaultConstraint.Expression)})");
        foreach (var k in c.Constraints) sb.Append(" " + Constraint(k)); return sb.ToString();
    }
    static string Guess(ScalarExpression e) => e is BinaryExpression b && b.BinaryExpressionType != BinaryExpressionType.Add ? "numeric" : e is CastCall or ConvertCall ? (e is CastCall c ? Type(c.DataType) : Type(((ConvertCall)e).DataType)) : e is FunctionCall { FunctionName.Value: var f } && f.ToLowerInvariant() is "lower" or "upper" or "concat" ? "citext" : e is BinaryExpression ? "numeric" : "citext";
    string Constraint(ConstraintDefinition c)
    {
        var name = c.ConstraintIdentifier is null ? "" : $"CONSTRAINT {E(c.ConstraintIdentifier)} ";
        return c switch
        {
            NullableConstraintDefinition n => n.Nullable ? "NULL" : "NOT NULL",
            UniqueConstraintDefinition u => name + (u.IsPrimaryKey ? "PRIMARY KEY" : "UNIQUE NULLS NOT DISTINCT") + (u.Columns.Count > 0 ? " (" + string.Join(", ", u.Columns.Select(x => E(x.Column))) + ")" : ""),
            CheckConstraintDefinition k => $"{name}CHECK ({E(k.CheckCondition)})",
            DefaultConstraintDefinition d when d.Column is not null => throw new Unsupported(c, "ADD DEFAULT ... FOR is not available in this editor. Put the default in CREATE TABLE"),
            DefaultConstraintDefinition d => $"DEFAULT ({E(d.Expression)})",
            ForeignKeyConstraintDefinition f => name + (f.Columns.Count > 0 ? $"FOREIGN KEY ({Join(f.Columns)}) " : "") + $"REFERENCES {E(f.ReferenceTableName)}{(f.ReferencedTableColumns.Count > 0 ? " (" + Join(f.ReferencedTableColumns) + ")" : "")}{Act(" ON DELETE", f.DeleteAction)}{Act(" ON UPDATE", f.UpdateAction)}",
            _ => throw new Unsupported(c, "this constraint is not available in this editor")
        };
    }
    static string Act(string on, DeleteUpdateAction a) => a switch { DeleteUpdateAction.Cascade => on + " CASCADE", DeleteUpdateAction.SetNull => on + " SET NULL", DeleteUpdateAction.SetDefault => on + " SET DEFAULT", _ => "" };
    string Index(Identifier n, string on, bool unique, IList<ColumnWithSortOrder> cols, IList<ColumnReferenceExpression> inc, BooleanExpression? f) =>
        $"CREATE {(unique ? "UNIQUE " : "")}INDEX {E(n)} ON {on} ({string.Join(", ", cols.Select(c => E(c.Column) + (c.SortOrder == SortOrder.Descending ? " DESC NULLS LAST" : " NULLS FIRST")))}){(inc.Count > 0 ? " INCLUDE (" + Join(inc) + ")" : "")}{(unique && f is null ? " NULLS NOT DISTINCT" : "")}{(f is null ? "" : " WHERE " + E(f))}";

    // ---------- types and names ----------
    static string P(SqlDataTypeReference t, string d) => t.Parameters.Count == 0 ? d : "(" + string.Join(",", t.Parameters.Select(p => p.Value)) + ")";
    static string Type(DataTypeReference d) => d switch
    {
        SqlDataTypeReference t => t.SqlDataTypeOption switch
        {
            SqlDataTypeOption.Int => "integer", SqlDataTypeOption.BigInt => "bigint", SqlDataTypeOption.SmallInt or SqlDataTypeOption.TinyInt or SqlDataTypeOption.Bit => "smallint",
            SqlDataTypeOption.Decimal or SqlDataTypeOption.Numeric => "numeric" + P(t, "(18,0)"), SqlDataTypeOption.Money or SqlDataTypeOption.SmallMoney => "numeric(19,4)",
            SqlDataTypeOption.Float => "double precision", SqlDataTypeOption.Real => "real", SqlDataTypeOption.Date => "date", SqlDataTypeOption.Time => "time",
            SqlDataTypeOption.DateTime or SqlDataTypeOption.DateTime2 => "timestamp(3)", SqlDataTypeOption.SmallDateTime => "timestamp(0)", SqlDataTypeOption.DateTimeOffset => "timestamptz",
            SqlDataTypeOption.Char or SqlDataTypeOption.VarChar or SqlDataTypeOption.NChar or SqlDataTypeOption.NVarChar or SqlDataTypeOption.Text or SqlDataTypeOption.NText => "citext",
            SqlDataTypeOption.UniqueIdentifier => "uuid", SqlDataTypeOption.Binary or SqlDataTypeOption.VarBinary => "bytea",
            _ => throw new Unsupported(d, $"the type {t.SqlDataTypeOption} is not available in this editor")
        },
        _ when d.Name?.BaseIdentifier.Value.ToLowerInvariant() == "sysname" => "citext",
        _ => throw new Unsupported(d, "this data type is not available in this editor")
    };
    static int Length(DataTypeReference d) => d is SqlDataTypeReference { SqlDataTypeOption: SqlDataTypeOption.Char or SqlDataTypeOption.VarChar or SqlDataTypeOption.NChar or SqlDataTypeOption.NVarChar } t ? t.Parameters.Count == 0 ? 1 : int.TryParse(t.Parameters[0].Value, out var n) ? n : 0 : 0;
    string Q(string n) { var l = n.ToLowerInvariant(); if (!names.ContainsKey(l)) names[l] = n; return "\"" + l.Replace("\"", "\"\"") + "\""; }
    static string Low(SchemaObjectName n) => n.BaseIdentifier.Value.ToLowerInvariant();
    static string Var(string n) => n.ToLowerInvariant();
    static string V(string n) => "\u0001" + n.ToLowerInvariant() + "\u0001";
    void Drop(TSqlFragment f, int before) { for (int i = f.FirstTokenIndex; i <= f.LastTokenIndex; i++) skip.Add(i); for (int i = f.FirstTokenIndex - 1; before > 0 && i >= 0; i--) { var t = f.ScriptTokenStream[i]; if (t.TokenType is TSqlTokenType.WhiteSpace or TSqlTokenType.SingleLineComment or TSqlTokenType.MultilineComment) continue; skip.Add(i); before--; } }

    // ---------- expressions and queries ----------
    string Join<T>(IEnumerable<T> l, string sep = ", ") where T : TSqlFragment => string.Join(sep, l.Select(x => E(x)));
    static IEnumerable<QuerySpecification> Specs(QueryExpression q) => q switch { QuerySpecification s => [s], BinaryQueryExpression b => Specs(b.FirstQueryExpression).Concat(Specs(b.SecondQueryExpression)), QueryParenthesisExpression p => Specs(p.QueryExpression), _ => [] };
    static readonly Dictionary<Type, System.Reflection.PropertyInfo[]> props = [];
    static IEnumerable<TSqlFragment> Children(TSqlFragment f)
    {
        var t = f.GetType(); if (!props.TryGetValue(t, out var ps)) props[t] = ps = [.. t.GetProperties().Where(p => p.GetIndexParameters().Length == 0 && p.Name != "ScriptTokenStream" && (typeof(TSqlFragment).IsAssignableFrom(p.PropertyType) || typeof(IEnumerable).IsAssignableFrom(p.PropertyType) && p.PropertyType != typeof(string)))];
        foreach (var p in ps) { var v = p.GetValue(f); if (v is TSqlFragment c) yield return c; else if (v is IEnumerable l) foreach (var x in l) if (x is TSqlFragment y) yield return y; }
    }
    static string Assign(AssignmentKind k) => k switch { AssignmentKind.AddEquals => "+", AssignmentKind.SubtractEquals => "-", AssignmentKind.MultiplyEquals => "*", AssignmentKind.DivideEquals => "/", AssignmentKind.ModEquals => "%", _ => "+" };

    /// <summary>Prints the tokens of a fragment, and lets every child print itself. Only what differs in PostgreSQL has a case in E.</summary>
    string Default(TSqlFragment f)
    {
        var sb = new StringBuilder(); int i = f.FirstTokenIndex; if (i < 0) return "";
        foreach (var c in Children(f).Where(c => c.FirstTokenIndex >= 0).OrderBy(c => c.FirstTokenIndex).ThenByDescending(c => c.LastTokenIndex))
        {
            if (c.FirstTokenIndex < i) continue; for (; i < c.FirstTokenIndex; i++) Tok(sb, f.ScriptTokenStream[i], i);
            if (!skip.Contains(i)) sb.Append(E(c)); i = c.LastTokenIndex + 1;
        }
        for (; i <= f.LastTokenIndex; i++) Tok(sb, f.ScriptTokenStream[i], i); return sb.ToString();
    }
    void Tok(StringBuilder sb, TSqlParserToken t, int i)
    {
        if (skip.Contains(i)) return;
        switch (t.TokenType)
        {
            case TSqlTokenType.SingleLineComment or TSqlTokenType.MultilineComment: sb.Append(' '); break;
            case TSqlTokenType.WhiteSpace: sb.Append(' '); break;
            case TSqlTokenType.Semicolon or TSqlTokenType.EndOfFile: break;
            case TSqlTokenType.QuotedIdentifier: sb.Append(Q(t.Text[1..^1].Replace("]]", "]"))); break;
            case TSqlTokenType.Variable: sb.Append(V(t.Text)); break;
            default: sb.Append(t.Text); break;
        }
    }
    string Str(TSqlFragment e) => e is StringLiteral s ? $"'{s.Value.Replace("'", "''")}'::citext" : E(e);
    static readonly HashSet<string> dateParts = ["year", "yy", "yyyy", "quarter", "qq", "q", "month", "mm", "m", "dayofyear", "dy", "y", "day", "dd", "d", "week", "wk", "ww", "iso_week", "isowk", "isoww", "weekday", "dw", "hour", "hh", "minute", "mi", "n", "second", "ss", "s", "millisecond", "ms"];
    string Part(TSqlFragment e) { var p = string.Concat(e.ScriptTokenStream.Skip(e.FirstTokenIndex).Take(e.LastTokenIndex - e.FirstTokenIndex + 1).Select(t => t.Text)).ToLowerInvariant(); return dateParts.Contains(p) ? $"'{p}'" : throw new Unsupported(e, $"'{p}' is not a recognized datepart"); }
    string Cast(ScalarExpression v, DataTypeReference t, bool tryIt, ScalarExpression? style)
    {
        var ty = Type(t); if (v is NullLiteral) return $"(NULL::{ty})"; var len = Length(t); var x = Str(v);
        if (style is not null && ty == "citext") x = $"ms.convert_style({x}, {E(style)})"; else if (ty == "citext") x = $"ms.str({x})";
        if (tryIt) return $"(ms.try_cast(({x})::text, '{ty}')::{ty})";
        if (ty is "integer" or "bigint") return $"(ms.whole({x})::{ty})"; if (t is SqlDataTypeReference { SqlDataTypeOption: SqlDataTypeOption.Bit }) return $"(CASE WHEN ({x})::numeric <> 0 THEN 1 WHEN ({x}) IS NULL THEN NULL ELSE 0 END)::smallint";
        if (len > 0) return $"(left(({x})::text, {(t is SqlDataTypeReference { Parameters.Count: 0 } ? 30 : len)})::citext)"; return $"(({x})::{ty})";
    }
    string E(TSqlFragment f)
    {
        switch (f)
        {
            case Identifier id: return Q(id.Value);
            case StringLiteral s: return $"'{s.Value.Replace("'", "''")}'";
            case MoneyLiteral m: return m.Value.TrimStart('$');
            case BinaryLiteral b: return $"'\\x{b.Value[2..]}'::bytea";
            case VariableReference v: return V(v.Name);
            case GlobalVariableExpression v: return V(v.Name);
            case VariableTableReference v: return Q(v.Variable.Name) + (v.Alias is null ? "" : " AS " + E(v.Alias));
            case SchemaObjectName n:
                { var sch = n.SchemaIdentifier?.Value.ToLowerInvariant(); if (sch == "sys") throw new Unsupported(n, "the sys catalog views are not available in this editor. Use INFORMATION_SCHEMA"); return (sch is null or "dbo" ? "" : Q(sch) + ".") + Q(n.BaseIdentifier.Value); }
            case MultiPartIdentifier m: { var l = m.Identifiers.ToList(); if (l.Count > 2 && l[0].Value.Equals("dbo", StringComparison.OrdinalIgnoreCase)) l.RemoveAt(0); return Join(l, "."); }
            case ColumnReferenceExpression c when c.ColumnType == ColumnType.PseudoColumnAction: return "merge_action()";
            case ColumnReferenceExpression c when c.MultiPartIdentifier is { Count: 2 } m && m.Identifiers[0].Value.ToLowerInvariant() is "inserted" or "deleted": return Pseudo(((ColumnReferenceExpression)f).MultiPartIdentifier.Identifiers[0]) + "." + E(((ColumnReferenceExpression)f).MultiPartIdentifier.Identifiers[1]);
            case SelectStarExpression s when s.Qualifier is { Count: 1 } q && q.Identifiers[0].Value.ToLowerInvariant() is "inserted" or "deleted": return Pseudo(((SelectStarExpression)f).Qualifier.Identifiers[0]) + ".*";
            case NamedTableReference n:
                if (n.SchemaObject.SchemaIdentifier?.Value.ToLowerInvariant() == "information_schema") return "information_schema." + n.SchemaObject.BaseIdentifier.Value.ToLowerInvariant() + (n.Alias is null ? "" : " AS " + E(n.Alias));
                if (n.TemporalClause is not null) throw new Unsupported(n, "temporal tables are not available in this editor");
                return E(n.SchemaObject) + (n.Alias is null ? "" : " AS " + E(n.Alias));
            case WithCtesAndXmlNamespaces w:
                foreach (var c in w.CommonTableExpressions) { ctes.Add(c.ExpressionName.Value.ToLowerInvariant()); if (c.QueryExpression is QuerySpecification { FromClause: not null, GroupByClause: null } qs && !qs.SelectElements.Any(x => x is SelectScalarExpression { Expression: FunctionCall { OverClause: null, FunctionName.Value: var fn } } && fn.ToLowerInvariant() is "count" or "sum" or "min" or "max" or "avg" or "count_big" or "string_agg")) cteBody[c.ExpressionName.Value.ToLowerInvariant()] = qs; }
                return "WITH RECURSIVE " + Join(w.CommonTableExpressions);
            case CommonTableExpression c: { var body = E(c.QueryExpression); var low = c.ExpressionName.Value.ToLowerInvariant(); var add = Changes(c) && cteBody.TryGetValue(low, out var q) && q.FromClause.TableReferences is [NamedTableReference n]; if (add) { var r = (NamedTableReference)cteBody[low].FromClause.TableReferences[0]; body = System.Text.RegularExpressions.Regex.Replace(body, "^\\s*SELECT\\s", $"SELECT {Q(r.Alias?.Value ?? r.SchemaObject.BaseIdentifier.Value)}.ctid AS \"$ctid\", ", System.Text.RegularExpressions.RegexOptions.IgnoreCase); } return E(c.ExpressionName) + (c.Columns.Count > 0 ? " (" + (add ? "\"$ctid\", " : "") + Join(c.Columns) + ")" : "") + " AS (" + body + ")"; }
            case SelectStatement s:
                if (s.QueryExpression.ForClause is not null) throw new Unsupported(s, "FOR JSON and FOR XML are not available in this editor");
                return (s.WithCtesAndXmlNamespaces is null ? "" : E(s.WithCtesAndXmlNamespaces) + " ") + E(s.QueryExpression); // OPTION (...) hints mean nothing here
            case QuerySpecification q:
                {
                    var top = q.TopRowFilter; var n = top is null ? "" : E(top.Expression); if (top is not null) Drop(top, 0); var t = Default(q); if (top is null) return t; if (top.Percent) throw new Unsupported(top, "TOP ... PERCENT is not available in this editor");
                    return t + (top.WithTies ? $" FETCH FIRST ({n}) ROWS WITH TIES" : $" LIMIT {n}");
                }
            case SelectScalarExpression e:
                { var v = Str(e.Expression); if (e.ColumnName is not null) return $"{v} AS {Q(e.ColumnName.Value)}"; return e.Expression is ColumnReferenceExpression ? v : $"{v} AS \"(No column name)\""; }
            case SelectSetVariable e: return e.AssignmentKind == AssignmentKind.Equals ? E(e.Expression) : $"{E(e.Variable)} {Assign(e.AssignmentKind)} {Str(e.Expression)}";
            case ExpressionWithSortOrder o: return E(o.Expression) + (o.SortOrder == SortOrder.Descending ? " DESC NULLS LAST" : " ASC NULLS FIRST"); // SQL Server sorts NULL as the lowest value
            case AssignmentSetClause a:
                { var c = E(a.Column.MultiPartIdentifier.Identifiers[^1]); return $"{c} = " + (a.AssignmentKind == AssignmentKind.Equals ? E(a.NewValue) : $"{(joined && a.Column.MultiPartIdentifier.Count == 1 ? own + "." : "")}{E(a.Column)} {Assign(a.AssignmentKind)} ({E(a.NewValue)})"); }
            case UnqualifiedJoin j:
                return j.UnqualifiedJoinType switch { UnqualifiedJoinType.CrossApply => $"{E(j.FirstTableReference)} CROSS JOIN LATERAL {E(j.SecondTableReference)}", UnqualifiedJoinType.OuterApply => $"{E(j.FirstTableReference)} LEFT JOIN LATERAL {E(j.SecondTableReference)} ON true", _ => $"{E(j.FirstTableReference)} CROSS JOIN {E(j.SecondTableReference)}" };
            case QualifiedJoin j:
                return $"{E(j.FirstTableReference)} {j.QualifiedJoinType switch { QualifiedJoinType.LeftOuter => "LEFT JOIN", QualifiedJoinType.RightOuter => "RIGHT JOIN", QualifiedJoinType.FullOuter => "FULL JOIN", _ => "JOIN" }} {E(j.SecondTableReference)} ON {E(j.SearchCondition)}";
            case GlobalFunctionTableReference g: return $"ms.{g.Name.Value.ToLowerInvariant()}({Join(g.Parameters)}){(g.Alias is null ? "" : " AS " + E(g.Alias))}";
            case PivotedTableReference or UnpivotedTableReference: throw new Unsupported(f, "PIVOT and UNPIVOT are not available in this editor. Use SUM(CASE WHEN ...)");
            case OpenJsonTableReference or OpenXmlTableReference or OpenRowsetTableReference or OpenQueryTableReference: throw new Unsupported(f, "this table source is not available in this editor");
            case SchemaObjectFunctionTableReference: throw new Unsupported(f, "table-valued functions are not available in this editor. Use a view or CROSS APPLY (SELECT ...)");
            case BooleanComparisonExpression b:
                return $"{E(b.FirstExpression)} {b.ComparisonType switch { BooleanComparisonType.Equals => "=", BooleanComparisonType.GreaterThan => ">", BooleanComparisonType.LessThan => "<", BooleanComparisonType.GreaterThanOrEqualTo or BooleanComparisonType.NotLessThan => ">=", BooleanComparisonType.LessThanOrEqualTo or BooleanComparisonType.NotGreaterThan => "<=", BooleanComparisonType.IsDistinctFrom => "IS DISTINCT FROM", BooleanComparisonType.IsNotDistinctFrom => "IS NOT DISTINCT FROM", _ => "<>" }} {E(b.SecondExpression)}";
            case OffsetClause o: return $"OFFSET ({E(o.OffsetExpression)}) ROWS" + (o.FetchExpression is null ? "" : $" FETCH NEXT ({E(o.FetchExpression)}) ROWS ONLY");
            case LikePredicate l: return $"{(l.NotDefined ? "NOT " : "")}ms.tlike({Str(l.FirstExpression)}, {Str(l.SecondExpression)}{(l.EscapeExpression is null ? "" : ", " + E(l.EscapeExpression))})";
            case BinaryExpression b when b.BinaryExpressionType == BinaryExpressionType.Add: return $"{Str(b.FirstExpression)} + {Str(b.SecondExpression)}";
            case BinaryExpression b when b.BinaryExpressionType == BinaryExpressionType.BitwiseXor: return $"{E(b.FirstExpression)} # {E(b.SecondExpression)}";
            case CastCall c: return Cast(c.Parameter, c.DataType, false, null);
            case ConvertCall c: return Cast(c.Parameter, c.DataType, false, c.Style);
            case TryCastCall c: return Cast(c.Parameter, c.DataType, true, null);
            case TryConvertCall c: return Cast(c.Parameter, c.DataType, true, c.Style);
            case IIfCall c: return $"CASE WHEN {E(c.Predicate)} THEN {Str(c.ThenExpression)} ELSE {Str(c.ElseExpression)} END";
            case LeftFunctionCall c: return $"left(({E(c.Parameters[0])})::text, {E(c.Parameters[1])})::citext";
            case RightFunctionCall c: return $"right(({E(c.Parameters[0])})::text, {E(c.Parameters[1])})::citext";
            case ParameterlessCall c: return c.ParameterlessCallType == ParameterlessCallType.CurrentTimestamp ? "ms.now()" : "'dbo'::citext";
            case AtTimeZoneCall: throw new Unsupported(f, "AT TIME ZONE is not available in this editor");
            case NextValueForExpression: throw new Unsupported(f, "sequences are not available in this editor");
            case FunctionCall c: return Fn(c);
            case SearchedWhenClause w: return $"WHEN {E(w.WhenExpression)} THEN {Str(w.ThenExpression)}";
            case SimpleWhenClause w: return $"WHEN {E(w.WhenExpression)} THEN {Str(w.ThenExpression)}";
        }
        return Default(f);
    }
    static string Pseudo(Identifier i) => i.Value.Equals("inserted", StringComparison.OrdinalIgnoreCase) ? "new" : "old";
    // is this CTE the target of an UPDATE or DELETE? Then it also has to carry the address of the row.
    bool Changes(CommonTableExpression c) => target is not null && target.Contains(c.ExpressionName.Value.ToLowerInvariant());
    HashSet<string>? target;
    string Args(FunctionCall c) => string.Join(", ", c.Parameters.Select(Str));
    string Fn(FunctionCall c)
    {
        var n = c.FunctionName.Value.ToLowerInvariant(); var p = c.Parameters; string A(int i) => Str(p[i]);
        if (c.CallTarget is not null && !(c.CallTarget is MultiPartIdentifierCallTarget { MultiPartIdentifier.Identifiers: [{ Value: var sch }] } && sch.Equals("dbo", StringComparison.OrdinalIgnoreCase))) throw new Unsupported(c, "methods are not available in this editor");
        var distinct = c.UniqueRowFilter == UniqueRowFilter.Distinct ? "DISTINCT " : ""; var over = c.OverClause is null ? "" : " " + E(c.OverClause);
        switch (n)
        {
            case "getdate" or "sysdatetime" or "getutcdate" or "sysutcdatetime": return "ms.now()";
            case "isnull": return $"COALESCE({Args(c)})";
            case "newid" or "newsequentialid": return "gen_random_uuid()";
            case "dateadd" or "datediff" or "datediff_big" or "datepart" or "datename" or "datetrunc": return $"ms.{(n == "datediff_big" ? "datediff" : n)}({Part(p[0])}, {string.Join(", ", p.Skip(1).Select((x, i) => n == "dateadd" && i == 0 ? E(x) : $"({E(x)})::timestamp"))})" + (n == "dateadd" && p[2] is CastCall { DataType: SqlDataTypeReference { SqlDataTypeOption: SqlDataTypeOption.Date } } ? "::date" : "");
            case "year" or "month" or "day": return $"ms.datepart('{n}', ({E(p[0])})::timestamp)";
            case "count" or "count_big" or "sum" or "avg" or "min" or "max":
                return (n == "avg" ? "ms.avg" : n == "count_big" ? "count" : n) + $"({distinct}{(p.Count == 0 ? "*" : p[0] is ColumnReferenceExpression { ColumnType: ColumnType.Wildcard } ? "*" : Args(c))})" + (n == "count" ? over + "::integer" : over);
            case "string_agg": { var order = c.WithinGroupClause?.OrderByClause; return $"string_agg({distinct}ms.str({A(0)})::text, {E(p[1])}::text{(order is null ? "" : " " + E(order))})::citext"; }
            case "stdev" or "stdevp" or "var" or "varp": return (n switch { "stdev" => "stddev_samp", "stdevp" => "stddev_pop", "var" => "var_samp", _ => "var_pop" }) + $"({Args(c)})" + over;
            case "scope_identity": return V("scope_identity()");
            case "error_message" or "error_number" or "error_severity" or "error_state" or "error_line" or "error_procedure" or "xact_state": return V(n);
            case "json_value": return $"JSON_VALUE(({E(p[0])})::jsonb, {E(p[1])})::citext";
            case "choose": return $"(ARRAY[{string.Join(", ", p.Skip(1).Select(Str))}])[{E(p[0])}]";
            case "concat" or "concat_ws": return $"{n}({string.Join(", ", p.Select(x => $"ms.str({Str(x)})"))})::citext";
            case "len" or "datalength" or "charindex" or "substring" or "eomonth" or "datefromparts" or "isnumeric" or "isdate" or "object_id" or "format" or "replicate" or "space" or "stuff" or "quotename" or "patindex" or "round" or "square": return $"ms.{n}({Args(c)}){over}";
            case "ceiling" or "floor" or "abs" or "sqrt" or "power" or "sign" or "log" or "exp" or "row_number" or "rank" or "dense_rank" or "ntile" or "first_value" or "last_value" or "percent_rank" or "cume_dist" or "greatest" or "least": return $"{n}({Args(c)}){over}" + (n is "row_number" or "rank" or "dense_rank" or "ntile" ? "::integer" : "");
            case "lag" or "lead": return $"{n}({E(p[0])}{(p.Count > 1 ? ", " + E(p[1]) : "")}{(p.Count > 2 ? ", " + E(p[2]) : "")}){over}";
            case "upper" or "lower" or "trim" or "ltrim" or "rtrim" or "reverse": return $"{n}(({A(0)})::text)::citext";
            case "replace": return $"replace({string.Join(", ", p.Select(x => $"({E(x)})::citext"))})::citext";
        }
        throw new Unsupported(c, $"the function {c.FunctionName.Value.ToUpperInvariant()} is not available in this editor");
    }
    void Mark(TableReference t, FromClause? from)
    {
        target = []; if (t is NamedTableReference n) target.Add(Low(n.SchemaObject)); if (from is null) return;
        var l = new List<TableReference>(); foreach (var r in from.TableReferences) Leaves(r, l); foreach (var r in l.OfType<NamedTableReference>()) if (r.Alias is not null && target.Contains(r.Alias.Value.ToLowerInvariant())) target.Add(Low(r.SchemaObject));
    }
}
