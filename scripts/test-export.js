// Every input, including the Git index, belongs to this disposable checkout.
"use strict";
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { execFileSync } = require("node:child_process");
const { exportKit } = require("./export");
const temp = fs.mkdtempSync(path.join(os.tmpdir(), "kit-export-"));
const repo = path.join(temp, "checkout"), app = path.join(temp, "app home");
const templates = path.join(temp, "templates"), bin = path.join(temp, "bin");
const put = (root, file, text) => {
  const dst = path.join(root, file);
  fs.mkdirSync(path.dirname(dst), { recursive: true });
  fs.writeFileSync(dst, text);
};
const get = file => fs.readFileSync(path.join(repo, file), "utf8");
const run = dry => exportKit(repo, app, templates, bin, ["workers"], ["supervisor.json"], dry);
const mod = "mods/workers/main.js", layout = "layouts/supervisor.json";
try {
  const git = (...args) => execFileSync("git", args, { cwd: repo, stdio: "pipe" });
  put(repo, mod, "old");
  put(repo, layout, "{}");
  put(repo, "templates/example.md", "old");
  put(repo, "hw", "original");
  git("init", "-q");
  git("add", ".");
  git("-c", "user.name=Tester", "-c", "user.email=test@example.invalid", "-c", "commit.gpgsign=false", "-c", "core.hooksPath=disabled", "commit", "-qm", "fixture");
  put(repo, "mods/workers/local.txt", "keep me");
  put(app, mod, "new");
  put(app, "mods/workers/private.json", "private");
  put(app, layout, JSON.stringify({ children: [
    { content: { mod: "projects", props: { root: "C:\\Private\\Name" } } },
    { id: "watch", children: [{ id: "watch-bar" }, { id: "watch-agent", content: { terminal: "private/t1" } }] },
  ] }));
  put(bin, "hw", "next");
  put(templates, "private.md", "private");
  assert.throws(() => run(false), /ENOENT/);
  assert.equal(get(mod), "old");
  assert.equal(get("hw"), "original");
  put(templates, "example.md", "new template");
  run(true);
  assert.equal(get(mod), "old");
  put(repo, mod, "local edit");
  assert.throws(() => run(false), /Protecting local edits/);
  assert.equal(get(mod), "local edit");
  assert.equal(get("hw"), "original");
  put(repo, mod, "old");
  run(false);
  assert.equal(get(mod), "new");
  assert.equal(get("hw"), "next");
  assert.equal(get("templates/example.md"), "new template");
  assert.equal(get("mods/workers/local.txt"), "keep me");
  assert.ok(!fs.existsSync(path.join(repo, "templates/private.md")));
  assert.ok(!fs.existsSync(path.join(repo, "mods/workers/private.json")));
  const tree = JSON.parse(get(layout));
  assert.equal(tree.children[0].content.props.root, "~/Projects");
  assert.deepEqual(tree.children[1], { id: "watch", hidden: true, children: [{ id: "watch-bar" }] });
  console.log("Export safety OK");
} finally {
  fs.rmSync(temp, { recursive: true, force: true, maxRetries: 3 });
}
