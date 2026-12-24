#!/bin/sh
# Inside golang:1.27. /e = tools/engines, /out = result. Kubernetes is pinned to the version Helm 4.3 uses.
set -e
K=1.37.2
rm -rf /src/kube; mkdir -p /src/kube; cd /src/kube; cp /e/kube/*.go /e/kube/crds.json .
[ -f go.mod ] || {
  go mod init dojo
  # k8s.io/kubernetes has "replace" lines for its staging modules: point each one at the published version
  for m in $(ls /src/k8s/staging/src/k8s.io); do go mod edit -replace k8s.io/$m=k8s.io/$m@v0.$(echo $K | cut -d. -f2-); done
  go mod edit -require k8s.io/kubernetes@v$K -require helm.sh/helm/v4@v4.3.3
  go mod tidy
}
GOOS=js GOARCH=wasm GOFLAGS=-trimpath go build -ldflags="-s -w" -o /out/kube.wasm .
gzip -9 -n -f -c /out/kube.wasm > /out/kube.wasm.gz; ls -l /out/kube*
