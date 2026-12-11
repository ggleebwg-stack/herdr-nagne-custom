import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { readMb, withMb } from "../mods/scrollback/history.mjs";

assert.equal(readMb(null), null);
assert.equal(withMb(null, 20), "history_mb = 20\n");
assert.equal(readMb("history_mb = 0\n"), 0);
assert.equal(readMb('  "history_mb" = 2.5  # MB\r\n'), 2.5);
assert.equal(readMb("history_mb = 1_0.5"), 10.5);
const section = "[other]\r\nhistory_mb = 99\r\n";
assert.equal(readMb(section), null);
assert.equal(withMb(section, 8), "history_mb = 8\r\n" + section);
const old = '# hello\r\n\r\n  history_mb=2.5  # budget\r\n' + section;
assert.equal(withMb(old, 20), old.replace("2.5", "20"));
assert.equal(withMb(withMb(old, 20), 7), old.replace("2.5", "7"));
assert.equal(readMb(withMb(old, 7)), 7);
const folder = new URL("../mods/scrollback/", import.meta.url);
const main = readFileSync(new URL("main.js", folder), "utf8");
for (const [, file] of main.matchAll(/"(mods\/[^"]+\.svg)"/g)) {
  assert.match(file, /^mods\/scrollback\/[^/]+\.svg$/);
  assert.ok(existsSync(new URL("../../" + file, folder)), file);
}
console.log("Full history settings and standalone icons OK");
