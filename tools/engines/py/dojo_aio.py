"""asyncio on virtual time: when nothing is ready, the clock jumps to the next timer.

asyncio.run() uses this loop in the labs, so sleep(30) returns at once, timings are exact and tests never flake.
"""
import asyncio
import time


class _Selector:
    def __init__(self, loop):
        self.loop = loop

    def select(self, timeout=None):
        if timeout is None:
            raise RuntimeError("deadlock: every task is waiting and nothing can wake them up")
        if timeout > 0:
            self.loop.now += timeout
        return []

    def close(self):
        pass


class VirtualLoop(asyncio.BaseEventLoop):
    def __init__(self):
        super().__init__()
        self.now = 1000.0
        self._selector = _Selector(self)

    def time(self):
        return self.now

    def _process_events(self, events):
        pass

    def _write_to_self(self):
        pass


def run(main, *, debug=None, loop_factory=None):
    from asyncio import events
    outer = events._get_running_loop()
    events._set_running_loop(None)
    real = time.monotonic, time.perf_counter
    loop = VirtualLoop()
    time.monotonic = time.perf_counter = lambda: loop.now
    try:
        with asyncio.Runner(debug=debug, loop_factory=lambda: loop) as r:
            return r.run(main)
    finally:
        time.monotonic, time.perf_counter = real
        events._set_running_loop(outer)


asyncio.run = run
