// Worker bar for the supervisor layout: lists the sub-agents (terminals started with `hc run` by an
// agent) of the agents in the shown space, and pins the chosen one into the "watch-agent" block, so
// clicking your own pane never swaps it out. The watch column shows itself when the space has a
// worker and hides when it has none.
//
// Two copies: the bar inside the watch column, and {"toggle": true} in the status row. Herdr starts
// a mod the first time its block shows and keeps the column's shown/hidden across restarts, so the
// bar never starts while the column is hidden. The toggle copy is always shown and does the syncing.

import { View, div, svg } from "gpui-kit";
import { h_flex } from "gpui-base";
import { terminals, panes, spaces, layout, run, theme, checking, props } from "herdr";
import { workersIn, Watch } from "./scope.mjs";

const BLOCK = "watch-agent";
const COLUMN = "watch";

function find(node, id) {
  if (node?.id === id) return node;
  for (const child of node?.children ?? []) {
    const found = find(child, id);
    if (found) return found;
  }
  return null;
}

const shownAddress = () => find(layout(), BLOCK)?.content?.terminal ?? null;

// Change the pin and visibility together. Remove an old pin even while hidden, so
// opening an empty column by hand can never show a different space's terminal.
function pin(address, visible) {
  const tree = JSON.parse(JSON.stringify(layout()));
  const column = find(tree, COLUMN);
  if (!column) return;
  const block = find(column, BLOCK);
  if (visible !== undefined) column.hidden = !visible;
  if (!address) column.children = column.children.filter((c) => c.id !== BLOCK);
  else if (block) block.content = { terminal: address };
  else column.children.push({ id: BLOCK, type: "block", content: { terminal: address } });
  run("layout.set", { layout: tree });
}

export default class Workers extends View {
  init(_props, cx) {
    this.toggle = Boolean(props()?.toggle);
    if (checking() || !this.toggle) return;
    this.watch = new Watch();
    // Run outside render. A timer started during render can leave a layout command
    // waiting for the next user action. Only request a redraw when the layout changes.
    cx.timer.every(500, (cx) => this.sync(cx));
    this.sync(cx);
  }

  sync(cx) {
    const space = spaces().find((s) => s.active);
    const column = find(layout(), COLUMN);
    if (!space || !column) return;
    const list = workersIn(space, terminals(), panes());
    const shown = shownAddress();
    const { address, visible } = this.watch.update(space.id, list, shown);
    if (address !== shown || (visible !== undefined && visible !== !column.hidden)) {
      pin(address, visible);
      cx.notify();
    }
  }

  // Status-row chip: the worker count; a click shows or hides the watch column.
  renderToggle(t, list) {
    const column = find(layout(), COLUMN);
    const shown = Boolean(column && !column.hidden);
    return h_flex().size_full().justify_end().items_center().pr(10).bg(t.chrome).border_t(1).border_color(t.border).text_size(11.8)
      .child(h_flex().id("workers-toggle").gap(6).items_center().px(6).py(1).rounded(4)
        .text_color(list.length ? t.foreground : t.dim).tooltip(shown ? "Hide the worker column" : "Show the worker column")
        .hover((s) => s.bg(t.hover)).on_click(() => run("layout.toggle", { id: COLUMN }))
        .child(svg("mods/workers/terminal.svg").size(12))
        .child(list.length ? `Workers ${list.length}` : "Workers"));
  }

  render() {
    const t = theme();
    const space = spaces().find((s) => s.active);
    const list = space ? workersIn(space, terminals(), panes()) : [];
    const shown = shownAddress();
    if (this.toggle) {
      // Remember a click even if the user switches spaces before the next sync.
      if (this.watch?.space === space?.id && shown && list.some((w) => w.address === shown)) {
        this.watch.pins.set(space.id, shown);
      }
      return this.renderToggle(t, list);
    }
    const dot = (s) => ({ working: t.working, blocked: t.blocked, error: t.blocked, done: t.done }[s] ?? t.idle);
    // A small icon button on a chip; stops the press so the chip's own click (pin) doesn't fire.
    const button = (id, icon, title, act) =>
      div().id(id).flex_none().p(2).rounded(4).text_color(t.dim)
        .hover((s) => s.bg(t.raised).text_color(t.foreground))
        .on_mouse_down("left", (_e, cx) => cx.stop_propagation())
        .on_click((_e, cx) => { cx.stop_propagation(); act(); })
        .child(svg(`mods/workers/${icon}.svg`).size(11));
    return h_flex().id("workers-root").size_full().px(8).gap(6).items_center().bg(t.chrome).text_size(12)
      .overflow_x_scroll()
      .child(div().text_color(t.muted).flex_none().child(list.length ? `Workers ${list.length}` : "No workers"))
      .children(list.map((w) => {
        const on = w.address === shown;
        return h_flex().id(`w-${w.address}`).flex_none().gap(6).items_center().pl(8).pr(4).py(3).rounded(6)
          .border(1).border_color(on ? t.accent : t.border).bg(on ? t.selected : t.surface)
          .hover((s) => s.bg(t.hover))
          .on_click(() => { if (!on) pin(w.address); })
          .child(div().w(7).h(7).rounded(4).bg(dot(w.status)))
          .child(div().text_color(on ? t.foreground : t.muted).child(w.name ?? w.address))
          .child(div().text_color(t.dim).child(w.program?.name ?? ""))
          .child(button(`peek-${w.address}`, "terminal", "Peek", () => run("terminal.peek", { terminal: w.address })))
          .child(button(`kill-${w.address}`, "x", "Kill", () => run("terminal.kill", { terminal: w.address })));
      }));
  }
}
