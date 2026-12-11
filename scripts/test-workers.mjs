// node scripts/test-workers.mjs — no running app or real terminals needed.
import assert from "node:assert/strict";
import { workersIn, Watch } from "../mods/workers/scope.mjs";

const space = (...ids) => ({ tabs: ids.map((id) => ({ id })) });
const live = (address, parent, status = "working") => ({ address, parent, status, state: "live" });
const all = [
  live("t1"), live("t2", "t1"), live("t3", "t2", "blocked"), live("t4", "t5"),
  live("office/t2", "office/t1"), live("outside", "gone"), { ...live("old", "t1"), state: "ended" },
];
const panes = [
  { tab: "a", terminal: "t1" }, { tab: "b", terminal: "t5" }, { tab: "office/a", terminal: "office/t1" },
  { tab: "a", terminal: null },
];
const ids = (s) => workersIn(s, all, panes).map((w) => w.address);
assert.deepEqual(ids(space("a", "b")), ["t3", "t2", "t4", "outside"]);
assert.deepEqual(ids(space("office/a")), ["office/t2", "outside"]);
assert.deepEqual(ids(space()), ["outside"]);
panes.push({ tab: "b", terminal: "t2" });
assert.deepEqual(ids(space("a")), ["t2", "outside"]);
assert.deepEqual(ids(space("b")), ["t3", "t4", "outside"]);
const deep = Array.from({ length: 30 }, (_, i) => live("w" + i, i ? "w" + (i - 1) : "t1"));
assert.equal(workersIn(space("b"), deep.reverse(), panes).length, 0);
assert.equal(workersIn(space("b"), [live("x", "y"), live("y", "x")], panes).length, 2);

const watch = new Watch();
const a = [live("one"), live("two")], b = [live("three"), live("four")];
assert.deepEqual(watch.update("a", a, null), { address: "one", visible: true });
assert.deepEqual(watch.update("a", a, "two"), { address: "two", visible: undefined });
assert.deepEqual(watch.update("b", b, "two"), { address: "three", visible: true });
assert.deepEqual(watch.update("empty", [], "three"), { address: null, visible: false });
assert.deepEqual(watch.update("a", a, null), { address: "two", visible: true });
assert.deepEqual(watch.update("a", [a[0]], "two"), { address: "one", visible: undefined });
assert.deepEqual(watch.update("a", [], null), { address: null, visible: false });
assert.deepEqual(watch.update("a", a, null), { address: "one", visible: true });
console.log("Worker scope, ordering, pins and visibility passed.");
