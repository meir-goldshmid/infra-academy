#!/bin/sh
# Inside golang:1.27. /src/tofu = OpenTofu source, /e = tools/engines, /out = result.
set -e
rm -rf /src/tofu/cmd/dojo; mkdir -p /src/tofu/cmd/dojo
cp /e/tofu/*.go /e/tofu/schema.json /src/tofu/cmd/dojo/
rm -f /src/tofu/internal/flock/filesystem_lock_unix.go
cp -r /e/tofu/patch/. /src/tofu/
cd /src/tofu
GOOS=js GOARCH=wasm GOFLAGS="-trimpath -buildvcs=false" go build -ldflags="-s -w" -o /out/tofu.wasm ./cmd/dojo
gzip -9 -n -f -c /out/tofu.wasm > /out/tofu.wasm.gz; ls -l /out/tofu*
