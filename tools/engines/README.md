# Dojo engines

`engines/` holds real tools compiled to WebAssembly. `js/dojo-worker.js` downloads the files of one engine when a reader first uses it, and keeps them in the browser cache `infra-academy-engines`, by content hash (`engines/manifest.json`).

| Engine | What it is | Source, version | Licence |
|---|---|---|---|
| go | The Go compiler, linker, vet and gofmt, with the standard library and `golang.org/x/sync` | Go 1.27.5 | BSD-3-Clause |
| kube | `main.go` here, on the Kubernetes API packages, Helm and kustomize; CRD schemas of Argo CD 3.6.7 and Argo Rollouts 1.11.0 | Kubernetes 1.37.2, Helm 4.3.3 | Apache-2.0 |
| tofu | `main.go` and `provider.go` here (an in-memory cloud), on the OpenTofu core. Terraform itself can't be used: its licence is not open source | OpenTofu 1.13.13 | MPL-2.0 (the source is at github.com/opentofu/opentofu, our changes are in `tofu/patch`) |
| dotnet | .NET 10 runtime, Roslyn 5.0.0, Bicep 0.50.24, Microsoft.SqlServer.TransactSql.ScriptDom 180.154.0 (the T-SQL parser), and the small test framework in `dotnet/app/Xunit.cs` | NuGet | MIT |
| py | Pyodide 314.0.8 (CPython 3.14), pytest, pydantic, PyYAML | github.com/pyodide/pyodide | MPL-2.0; Python: PSF; packages: MIT |

| js | The TypeScript compiler 6.0.3 (type check and type stripping). The browser runs the result | npm `typescript` | Apache-2.0 |
| sql | PostgreSQL 19.0 as PGlite 0.6.4, with the citext extension | npm `@electric-sql/pglite` | Apache-2.0; PostgreSQL: PostgreSQL License |
| mongo | mingo 7.2.8 (query, update and aggregation language) and acorn 8.15.0 (splits a script into statements) | npm | MIT |

**SQL Server is not SQL Server.** Microsoft's parser reads the T-SQL, `dotnet/app/TsqlLab.cs` turns it into a small program, and `web/sql.js` runs that on PostgreSQL and prints results and errors in SQL Server's style. There are no execution plans, locks, isolation levels or `sys` views, and unsupported syntax says so. Known differences: trailing spaces count in comparisons, two literals compare case-sensitively, `ISNULL` doesn't cut to the length of its first argument, and `INFORMATION_SCHEMA` shows names in lower case. **MongoDB is not MongoDB**: `web/mongo.js` has its own collections, indexes, validators and a small planner for `explain()`. The pages say both things to the reader.

What is our own code and not the real tool: ApplicationSet generators (`kube/main.go`), the cloud providers (`tofu/provider.go`, a subset of the resources), the test framework for C#, the virtual-time event loop for Python (`py/dojo_aio.py`), and for JavaScript the virtual timers and the look-alikes of `node:test`, `node:assert` and friends (`web/js.js`).

## Rebuild

Each `build.sh` runs inside a container and writes to `/out`. Mount this folder at `/e`, an output folder at `/out`, and for kube and tofu a volume at `/src` that holds clones of Kubernetes v1.37.2 (`/src/k8s`) and OpenTofu v1.13.13 (`/src/tofu`):

```sh
docker run --rm -v "$PWD/tools/engines:/e:ro" -v "$OUT:/out" -v dojo-src:/src golang:1.27 sh /e/go/build.sh   # also /e/kube, /e/tofu
docker run --rm -v "$PWD/tools/engines:/e:ro" -v "$OUT:/out" mcr.microsoft.com/dotnet/sdk:10.0 sh /e/dotnet/build.sh
node tools/engines/assemble.js "$OUT" "$PYODIDE"   # writes engines/ and its manifest
```

The `js`, `sql` and `mongo` engines don't need Docker. Put the npm packages above and esbuild (0.28) in `$NPM/node_modules`, then:

```sh
node tools/engines/web/build.js "$NPM" && node tools/engines/assemble.js   # the second one only updates the manifest
```

`$PYODIDE` is a folder with the Pyodide release files and the wheels of the packages. After a rebuild run `node tools/test-dojo.js`.

- New Azure resource types: add the provider to `dotnet/trim` (only the two newest stable API versions of each type are kept, to save about 100 MB).
- New Terraform resources: add them to `tofu/schema.json`.
- New Argo version: `node tools/engines/kube/slim-crds.js <folder with the CRD yaml files>`.
