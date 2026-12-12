"use strict";
const assert = require("node:assert/strict");
const { listedFiles } = require("./map-check");

// A filename in another folder, a description or the layout diagram does not count.
const text = [
  "```", "herdr-nagne-custom/",
  "├── mods/",
  "│   ├── a/   main.js",
  "│   │   └── mod.json, x.svg",
  "│   └── b/",
  "│       └── main.js",
  "├── scripts/",
  "│   └── demo/",
  "│       └── demo-worker  also mentions demo-log",
  "├── bin/install.js   launches hw",
  "└── templates/grok-explore.md",
  "```", "```", "└── hw", "```",
].join("\r\n");
assert.deepEqual([...listedFiles(text)], [
  "mods/a/mod.json", "mods/a/x.svg", "mods/b/main.js",
  "scripts/demo/demo-worker", "bin/install.js", "templates/grok-explore.md",
]);
console.log("Map tree parsing OK");

// Run the CLI against a tiny fixture, including one untracked script and an
// ignored generated file. Fail only the language that is missing a path.
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { execFileSync, spawnSync } = require("node:child_process");
const root = fs.mkdtempSync(path.join(os.tmpdir(), "kit-map-"));
try {
  execFileSync("git", ["init", "-q"], { cwd: root });
  fs.mkdirSync(path.join(root, "scripts"));
  fs.copyFileSync(path.join(__dirname, "map-check.js"), path.join(root, "scripts/map-check.js"));
  fs.writeFileSync(path.join(root, ".gitignore"), "*.d.ts\n");
  fs.writeFileSync(path.join(root, "scripts/generated.d.ts"), "");
  fs.writeFileSync(path.join(root, "new-tool"), "#!/usr/bin/env bash\n");
  const map = "```\n├── scripts/map-check.js\n└── new-tool\n```\n";
  fs.writeFileSync(path.join(root, "MAP.md"), map);
  fs.writeFileSync(path.join(root, "MAP.ko.md"), map.replace("new-tool", "new-tool-old"));
  const result = spawnSync(process.execPath, ["scripts/map-check.js"], { cwd: root, encoding: "utf8" });
  assert.equal(result.status, 1);
  assert.equal(result.stderr.trim(), "MAP.ko.md: missing new-tool");
  console.log("Missing file diagnostic OK");
} finally {
  fs.rmSync(root, { recursive: true, force: true, maxRetries: 3 });
}
