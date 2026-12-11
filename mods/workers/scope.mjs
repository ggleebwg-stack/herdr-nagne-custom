// Workers can start other workers. The nearest ancestor with a pane tells us which
// space owns the worker. Keep unplaced workers reachable even after a pane closes.
export function workersIn(space, terminals, panes) {
  const tabs = new Set(space.tabs.map((tab) => tab.id));
  const parent = new Map(terminals.map((t) => [t.address, t.parent]));
  const here = new Map();
  for (const p of panes) {
    if (p.terminal) here.set(p.terminal, tabs.has(p.tab) || here.get(p.terminal) === true);
  }
  const rank = { blocked: 4, error: 4, done: 3, working: 2, idle: 1 };
  return terminals.filter((t) => {
    if (!t.parent || t.state !== "live") return false;
    // Cache each path. A missing parent or a cycle has no owning pane.
    const path = new Set();
    let at = t.parent;
    while (at && !here.has(at) && !path.has(at)) {
      path.add(at);
      at = parent.get(at);
    }
    const visible = here.get(at) ?? true;
    for (const address of path) here.set(address, visible);
    return visible;
  }).sort((a, b) => (rank[b.status] ?? 0) - (rank[a.status] ?? 0));
}

// Each space remembers its own pin while the layout is open. Only change visibility
// on entry or when the first worker appears or the last one ends, so a manual hide sticks.
export class Watch {
  pins = new Map();

  update(space, list, shown) {
    const entering = space !== this.space;
    const wanted = entering && this.space !== undefined ? this.pins.get(space) : shown;
    const address = list.find((w) => w.address === wanted)?.address ?? list[0]?.address ?? null;
    const hasWorkers = list.length > 0;
    const visible = entering || this.hasWorkers !== hasWorkers ? hasWorkers : undefined;
    this.space = space;
    this.hasWorkers = hasWorkers;
    if (address) this.pins.set(space, address);
    else this.pins.delete(space);
    return { address, visible };
  }
}
