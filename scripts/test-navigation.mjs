import assert from "node:assert/strict";
import { cycleAgent } from "../mods/agent-folders/navigation.mjs";

const rows = ["t1", "lab/t2", "t3", "t4"];
const agents = rows.map(address => ({ address }));
const offline = [{ name: "lab", layout: "unavailable" }];
const move = (command, terminal, machines = offline, order = rows) =>
  cycleAgent(command, order, agents, { terminal }, [], machines);

// If the current machine drops, both directions keep the old position.
assert.equal(move("next", "lab/t2"), "t3");
assert.equal(move("prev", "lab/t2"), "t1");
assert.equal(move("next", "t1"), "t3");
assert.equal(move("prev", "t3"), "t1");
assert.equal(move("next", "t4"), "t1");
assert.equal(move("prev", "t1"), "t4");
for (const layout of ["loading", "ready"]) {
  assert.equal(move("next", "t1", [{ name: "lab", layout }]), "lab/t2");
}
assert.equal(move("next", "t1", [{ name: null, layout: "unavailable" }]), "lab/t2");
assert.equal(move("prev", "lab/t2", [{ name: null, layout: "unavailable" }]), "t1");
assert.equal(move("next", null), "t1");
assert.equal(move("prev", null), "t4");
assert.equal(move("unknown", "t1"), null);
assert.equal(cycleAgent("next", rows, [], null, [], []), null);
assert.equal(cycleAgent("prev", rows, [agents[1]], null, [], offline), null);
assert.equal(cycleAgent("prev", rows, [agents[0]], null, [], offline), "t1");

// A regrouped list keeps folder/pin order. Drop stale entries, append new
// ones in model order and never mutate the order used by numeric selection.
const grouped = Object.freeze(["t3", "gone", "t1", "t1", "lab/t2"]);
assert.equal(move("next", "t3", offline, grouped), "t1");
assert.equal(move("next", "t1", offline, grouped), "t4");
assert.equal(move("prev", "t3", offline, grouped), "t4");
const children = [
  { address: "child", parent: "t3" }, { address: "nested", parent: "child" },
  { address: "a", parent: "b" }, { address: "b", parent: "a" },
];
const next = (terminal, agent) => cycleAgent("next", rows, agents, { terminal, agent }, children, offline);
assert.equal(next("nested", "t1"), "t4");
assert.equal(next("shell", "nested"), "t4");
assert.equal(next("t4", "t1"), "t1");
assert.equal(next("a", null), "t1");
assert.equal(cycleAgent("prev", rows, [...agents, { address: "child" }], { terminal: "child" }, children, offline), "t4");
console.log("Agent navigation, reconnect, ordering, parent and all-offline cases OK");
