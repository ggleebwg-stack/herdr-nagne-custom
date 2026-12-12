// Keep the full position of a disconnected agent. Filtering the list before
// locating it would jump to the first or last row instead of its neighbour.
export function cycleAgent(command, published, agents, focus, terminals, machines) {
  if (command !== "next" && command !== "prev") return null;
  const available = new Set(agents.map(a => a.address));
  const order = [...new Set([...published.filter(a => available.has(a)), ...available])];
  const offline = new Set(machines.filter(m => m.name && m.layout === "unavailable").map(m => m.name));
  const parents = new Map(terminals.map(t => [t.address, t.parent]));
  function listed(address) {
    const seen = new Set();
    while (address && !seen.has(address)) {
      if (available.has(address)) return address;
      seen.add(address);
      address = parents.get(address);
    }
    return null;
  }

  // A plain pane click can leave the last shown agent in focus.agent. Prefer
  // the actual focused terminal or its closest listed parent in Supervisor.
  const current = listed(focus?.terminal) ?? listed(focus?.agent);
  const step = command === "next" ? 1 : -1;
  let i = current ? order.indexOf(current) : (step === 1 ? -1 : 0);
  for (let count = 0; count < order.length; count++) {
    i = (i + step + order.length) % order.length;
    const target = order[i];
    const slash = target.indexOf("/");
    if (slash > 0 && offline.has(target.slice(0, slash))) continue;
    return target;
  }
  return null;
}
