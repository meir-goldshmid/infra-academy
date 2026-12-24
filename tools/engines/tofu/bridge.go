//go:build js

package main

import (
	"encoding/json"
	"fmt"
	"runtime/debug"
	"syscall/js"
)

// JS calls dojoCall(requestJSON, callback); the callback gets the response JSON.
func main() {
	js.Global().Set("dojoCall", js.FuncOf(func(_ js.Value, a []js.Value) any {
		req, cb := a[0].String(), a[1]
		go func() {
			defer func() {
				if r := recover(); r != nil {
					b, _ := json.Marshal(map[string]any{"ok": false, "crash": fmt.Sprint(r), "stack": string(debug.Stack())})
					cb.Invoke(string(b))
				}
			}()
			b, err := json.Marshal(handle([]byte(req)))
			if err != nil {
				b, _ = json.Marshal(map[string]any{"ok": false, "crash": err.Error()})
			}
			cb.Invoke(string(b))
		}()
		return nil
	}))
	js.Global().Call("dojoReady")
	select {}
}
