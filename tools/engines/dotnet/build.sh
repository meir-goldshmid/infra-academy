#!/bin/sh
# Inside mcr.microsoft.com/dotnet/sdk:10.0. /e = tools/engines, /out = result.
set -e
rm -rf /w /out/dotnet; cp -r /e/dotnet /w; cd /w/app
dotnet restore -v q
T=$(ls /root/.nuget/packages/azure.bicep.types.az/*/lib/netstandard2.0/Azure.Bicep.Types.Az.dll)
[ -f "$T.full" ] || cp "$T" "$T.full"
(cd /w/trim && dotnet run -- "$T.full" /tmp/t.dll) && cp /tmp/t.dll "$T"
dotnet publish -c Release -o /tmp/p 2>&1 | grep -vE "wasm-tools|Determining|restored" | tail -30
mkdir -p /out/dotnet; cd /tmp/p/wwwroot/_framework
for f in *.wasm *.js; do gzip -9 -n -c "$f" > "/out/dotnet/$f.gz"; done
ls -lS /out/dotnet | head -30; du -sb /out/dotnet; ls /out/dotnet | wc -l
