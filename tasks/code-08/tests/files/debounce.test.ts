import assert from "node:assert/strict";
import { afterEach, beforeEach, mock, test } from "node:test";
import { debounce } from "./debounce.ts";

beforeEach(() => mock.timers.enable({ apis: ["setTimeout"] }));
afterEach(() => mock.timers.reset());

test("calls once with the latest arguments after the wait", () => {
  const calls: number[] = [];
  const d = debounce((n: number) => calls.push(n), 100);
  d(1);
  d(2);
  d(3);
  mock.timers.tick(99);
  assert.deepEqual(calls, []);
  mock.timers.tick(1);
  assert.deepEqual(calls, [3]);
});

test("leading runs the first call now and the latest call at the end", () => {
  const calls: number[] = [];
  const d = debounce((n: number) => calls.push(n), 100, { leading: true });
  d(1);
  assert.deepEqual(calls, [1]);
  d(2);
  d(3);
  mock.timers.tick(100);
  assert.deepEqual(calls, [1, 3]);
});

test("leading without trailing runs once per burst", () => {
  const calls: number[] = [];
  const d = debounce((n: number) => calls.push(n), 100, { leading: true, trailing: false });
  d(1);
  d(2);
  mock.timers.tick(100);
  d(3);
  assert.deepEqual(calls, [1, 3]);
});

test("cancel drops the pending call", () => {
  const calls: number[] = [];
  const d = debounce((n: number) => calls.push(n), 100);
  d(1);
  d.cancel();
  mock.timers.tick(200);
  assert.deepEqual(calls, []);
});
