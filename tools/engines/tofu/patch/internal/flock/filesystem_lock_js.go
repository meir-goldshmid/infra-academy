//go:build js

package flock


import (
	"context"
	"os"
)

// The browser has one process: there is nothing to lock against.
func Lock(*os.File) error                              { return nil }
func LockBlocking(context.Context, *os.File) error     { return nil }
func Unlock(*os.File) error                            { return nil }
