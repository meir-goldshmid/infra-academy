#!/bin/sh
# Inside golang:1.27. The Go toolchain itself (compile, link, gofmt, vet) built for js/wasm,
# plus the compiled standard library, one archive per package.
set -e
export GOFLAGS=-trimpath GOTOOLCHAIN=local
G=/usr/local/go
cd $G/src
# The compiler only has to target wasm: drop the other CPU backends (halves the download).
for t in compile link; do
  f=cmd/$t/main.go
  for a in amd64 arm arm64 loong64 mips mips64 ppc64 riscv64 s390x x86; do
    sed -i "/\"cmd\/$t\/internal\/$a\"/d; /\"cmd\/link\/internal\/$a\"/d" $f
  done
  sed -i -E '/^\t"(386|amd64|arm|arm64|loong64|mips|mipsle|mips64|mips64le|ppc64|ppc64le|riscv64|s390x)": /d' $f
done
sed -i -E '/case sys\.Arch(AMD64|386|ARM|ARM64|Loong64|MIPS|MIPS64|PPC64|RISCV64|S390X)|^\tcase "(386|amd64|arm|arm64|loong64|mips|mips64|ppc64|riscv64|s390x)"/,/^\t\t[a-z0-9]+\.Init|^\t\tarch, theArch/d' cmd/link/main.go
grep -n "wasm" cmd/link/main.go cmd/compile/main.go || true
mkdir -p /out/go/pkg; rm -rf /out/go/*; mkdir -p /out/go/pkg
# Print directly. The normal way (a JS callback) panics when a test prints inside a testing/synctest bubble.
printf 'package runtime\n\nimport "unsafe"\n\n//go:linkname syscall_directWrite syscall.directWrite\nfunc syscall_directWrite(fd uintptr, p unsafe.Pointer, n int32) { wasmWrite(fd, p, n) }\n' > runtime/directwrite_js.go
printf 'package syscall\n\nimport "unsafe"\n\nfunc directWrite(fd uintptr, p unsafe.Pointer, n int32) // in package runtime\n' > syscall/directwrite_js.go
sed -i 's/^func Write(fd int, b \[\]byte) (int, error) {$/&\n\tif (fd == 1 || fd == 2) \&\& len(b) > 0 {\n\t\tdirectWrite(uintptr(fd), unsafe.Pointer(\&b[0]), int32(len(b)))\n\t\treturn len(b), nil\n\t}/' syscall/fs_js.go
grep -q '"unsafe"' syscall/fs_js.go || sed -i '0,/^import (/s//import (\n\t"unsafe"/' syscall/fs_js.go
grep -q directWrite syscall/fs_js.go
export GOOS=js GOARCH=wasm
for t in compile link gofmt vet; do go build -ldflags="-s -w" -o /tmp/$t.wasm cmd/$t; gzip -9 -n -c /tmp/$t.wasm > /out/go/$t.wasm.gz; done
cp $G/lib/wasm/wasm_exec.js /out/go/
mkdir -p /tmp/m && cd /tmp/m && printf 'module m\ngo 1.27\n' > go.mod
printf 'package m\nimport (\n_ "golang.org/x/sync/errgroup"\n_ "golang.org/x/sync/singleflight"\n_ "golang.org/x/sync/semaphore"\n)\n' > m.go; go mod tidy 2>/dev/null
P="fmt strings strconv sort errors time sync sync/atomic context io io/fs bufio bytes math math/bits math/rand math/rand/v2 os os/signal testing testing/synctest testing/internal/testdeps testing/iotest encoding/json encoding/hex encoding/base64 encoding/csv encoding/binary regexp slices maps net net/url net/http net/http/httptest log log/slog text/template text/tabwriter container/heap container/list cmp iter unicode unicode/utf8 reflect runtime runtime/debug path path/filepath crypto/sha256 crypto/rand crypto/hmac hash/fnv flag embed syscall unique weak golang.org/x/sync/errgroup golang.org/x/sync/singleflight golang.org/x/sync/semaphore"
go list -export -deps -f '{{.ImportPath}}|{{.Export}}|{{join .Imports ","}}' $P > /tmp/l
# deps.json: package -> direct imports, so the browser downloads only what a program needs
awk -F'|' 'BEGIN{printf "{"} $2!=""{n=split($3,a,",");s="";for(i=1;i<=n;i++)if(a[i]!=""&&a[i]!="unsafe"&&a[i]!="C")s=s (s?",":"") "\"" a[i] "\"";printf "%s\"%s\":[%s]",(c++?",":""),$1,s} END{print "}"}' /tmp/l > /out/go/deps.json
while IFS='|' read p f _; do [ -n "$f" ] || continue; gzip -9 -n -c "$f" > "/out/go/pkg/$(echo $p | tr / +).a.gz"; done < /tmp/l
ls -l /out/go; ls /out/go/pkg | wc -l; du -sb /out/go/pkg; go version | cut -d' ' -f3 > /out/go/VERSION
