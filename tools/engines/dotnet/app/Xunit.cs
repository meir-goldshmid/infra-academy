// A small xunit look-alike, so kata tests read exactly like the ones at work.
namespace Xunit;

[AttributeUsage(AttributeTargets.Method)] public class FactAttribute : Attribute { public string? DisplayName { get; set; } public int Timeout { get; set; } }
[AttributeUsage(AttributeTargets.Method)] public class TheoryAttribute : FactAttribute { }
[AttributeUsage(AttributeTargets.Method, AllowMultiple = true)] public class InlineDataAttribute(params object?[] data) : Attribute { public object?[] Data { get; } = data ?? [null]; }

public class AssertException(string message) : Exception(message);

public static class Assert
{
    static string S(object? o) => o switch
    {
        null => "null", string s => "\"" + s + "\"",
        System.Collections.IEnumerable e => "[" + string.Join(", ", e.Cast<object?>().Take(20).Select(S)) + "]",
        IFormattable f => f.ToString(null, System.Globalization.CultureInfo.InvariantCulture), _ => o.ToString() ?? ""
    };
    static void Fail(string m) => throw new AssertException(m);
    static bool Same(object? a, object? b)
    {
        if (Equals(a, b)) return true;
        if (a is string || b is string || a is null || b is null) return false;
        if (a is System.Collections.IEnumerable x && b is System.Collections.IEnumerable y)
        {
            var l = x.Cast<object?>().ToList(); var r = y.Cast<object?>().ToList();
            return l.Count == r.Count && l.Zip(r).All(p => Same(p.First, p.Second));
        }
        return false;
    }
    public static void Equal<T>(T expected, T actual) { if (!Same(expected, actual)) Fail($"Assert.Equal() Failure\n  Expected: {S(expected)}\n  Actual:   {S(actual)}"); }
    public static void Equal(double expected, double actual, int precision) { if (Math.Round(expected, precision) != Math.Round(actual, precision)) Fail($"Assert.Equal() Failure\n  Expected: {S(expected)}\n  Actual:   {S(actual)}"); }
    public static void NotEqual<T>(T expected, T actual) { if (Same(expected, actual)) Fail($"Assert.NotEqual() Failure: both are {S(actual)}"); }
    public static void Same(object? expected, object? actual, string? _ = null) { if (!ReferenceEquals(expected, actual)) Fail("Assert.Same() Failure: not the same instance"); }
    public static void True(bool condition, string? message = null) { if (!condition) Fail(message ?? "Assert.True() Failure"); }
    public static void False(bool condition, string? message = null) { if (condition) Fail(message ?? "Assert.False() Failure"); }
    public static void Null(object? o) { if (o is not null) Fail($"Assert.Null() Failure: got {S(o)}"); }
    public static T NotNull<T>(T? o) { if (o is null) Fail("Assert.NotNull() Failure"); return o!; }
    public static void Empty(System.Collections.IEnumerable e) { if (e.Cast<object?>().Any()) Fail($"Assert.Empty() Failure: {S(e)}"); }
    public static void NotEmpty(System.Collections.IEnumerable e) { if (!e.Cast<object?>().Any()) Fail("Assert.NotEmpty() Failure"); }
    public static T Single<T>(IEnumerable<T> e) { var l = e.ToList(); if (l.Count != 1) Fail($"Assert.Single() Failure: {l.Count} items"); return l[0]; }
    public static void Contains(string part, string? text) { if (text is null || !text.Contains(part)) Fail($"Assert.Contains() Failure\n  Not found: {S(part)}\n  In value:  {S(text)}"); }
    public static void Contains<T>(T item, IEnumerable<T> e) { if (!e.Contains(item)) Fail($"Assert.Contains() Failure\n  Not found: {S(item)}\n  In value:  {S(e)}"); }
    public static void DoesNotContain(string part, string? text) { if (text is not null && text.Contains(part)) Fail($"Assert.DoesNotContain() Failure: found {S(part)} in {S(text)}"); }
    public static void DoesNotContain<T>(T item, IEnumerable<T> e) { if (e.Contains(item)) Fail($"Assert.DoesNotContain() Failure: found {S(item)}"); }
    public static T IsType<T>(object? o) { if (o is null || o.GetType() != typeof(T)) Fail($"Assert.IsType() Failure\n  Expected: {typeof(T)}\n  Actual:   {o?.GetType().ToString() ?? "null"}"); return (T)o!; }
    public static void InRange<T>(T actual, T low, T high) where T : IComparable { if (actual.CompareTo(low) < 0 || actual.CompareTo(high) > 0) Fail($"Assert.InRange() Failure: {S(actual)} is not in [{S(low)}, {S(high)}]"); }
    public static T Throws<T>(Action a) where T : Exception { try { a(); } catch (Exception e) { return Check<T>(e); } Fail($"Assert.Throws() Failure: no exception, expected {typeof(T)}"); return null!; }
    public static T Throws<T>(Func<object?> a) where T : Exception => Throws<T>(() => { a(); });
    public static async Task<T> ThrowsAsync<T>(Func<Task> a) where T : Exception { try { await a(); } catch (Exception e) { return Check<T>(e); } Fail($"Assert.ThrowsAsync() Failure: no exception, expected {typeof(T)}"); return null!; }
    public static async Task<T> ThrowsAnyAsync<T>(Func<Task> a) where T : Exception { try { await a(); } catch (T e) { return e; } catch (Exception e) { Fail($"Assert.ThrowsAnyAsync() Failure\n  Expected: {typeof(T)}\n  Actual:   {e.GetType()}: {e.Message}"); } Fail($"Assert.ThrowsAnyAsync() Failure: no exception, expected {typeof(T)}"); return null!; }
    static T Check<T>(Exception e) where T : Exception { if (e.GetType() != typeof(T)) Fail($"Assert.Throws() Failure\n  Expected: {typeof(T)}\n  Actual:   {e.GetType()}: {e.Message}"); return (T)e; }
}
