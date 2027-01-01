import assert from "node:assert/strict";
import { test } from "node:test";
import { Emitter } from "./emitter.js";

test("on and emit", () => {
  const e = new Emitter();
  const seen = [];
  e.on("job", (id) => seen.push(id));
  e.emit("job", 7);
  assert.deepEqual(seen, [7]);
});

test("unsubscribe returned by on", () => {
  const e = new Emitter();
  const seen = [];
  const stop = e.on("job", (id) => seen.push(id));
  stop();
  e.emit("job", 1);
  assert.deepEqual(seen, []);
});

test("once runs a single time", () => {
  const e = new Emitter();
  let count = 0;
  e.once("job", () => count++);
  e.emit("job");
  e.emit("job");
  assert.equal(count, 1);
});

test("once does not skip the next listener", () => {
  const e = new Emitter();
  const seen = [];
  e.once("job", () => seen.push("first"));
  e.on("job", () => seen.push("second"));
  e.emit("job");
  assert.deepEqual(seen, ["first", "second"]);
});

test("off removes a once listener", () => {
  const e = new Emitter();
  let count = 0;
  const listener = () => count++;
  e.once("job", listener);
  e.off("job", listener);
  e.emit("job");
  assert.equal(count, 0);
});
