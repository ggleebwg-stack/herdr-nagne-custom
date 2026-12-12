// node scripts/test-install.js — run the actual installer in a disposable home, without herdr.
"use strict";
const assert = require("node:assert/strict");
const { spawnSync } = require("node:child_process");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const home = fs.mkdtempSync(path.join(os.tmpdir(), "nagne-install-"));
const env = {
  ...process.env, HOME: home, USERPROFILE: home,
  HERDR_APP_HOME: path.join(home, "app with spaces"), HERMES_HOME: path.join(home, ".hermes"),
  PATH: process.platform === "win32" ? path.join(process.env.SystemRoot, "System32") : home,
};
if (process.platform === "win32") {
  env.APPDATA = path.join(home, "AppData", "Roaming");
  env.LOCALAPPDATA = path.join(home, "AppData", "Local");
} else delete env.APPDATA;

function install(args, status = 0) {
  const r = spawnSync(process.execPath, [path.join(__dirname, "../bin/install.js"), ...args], { env, encoding: "utf8" });
  assert.equal(r.status, status, r.error?.message || r.stderr || r.stdout);
  return status ? r.stderr || r.stdout : r.stdout;
}
try {
  const help = install(["--help"]);
  assert.equal(install(["-h"]), help);
  assert.match(help, /^usage: npx github:nagne-labs\/herdr-nagne-custom /);
  for (const flag of help.split("\n")[0].match(/--[a-z-]+/g)) {
    assert.ok(help.slice(help.indexOf("\n")).includes(flag), flag);
  }
  assert.match(install(["--bogus"], 2), /unknown option/);
  for (const args of [["--projects-root", "--dry-run"], ["--projects-root="], ["--history-mb", "501"]]) install(args, 2);
  const opts = ["--projects-root", path.join(home, "My Projects"), "--history-mb", "25"];
  const preview = install(["--dry-run", ...opts]);
  const adds = preview.split(/\r?\n/).filter((line) => /^would (add|set) /.test(line));
  assert.ok(adds.length > 0 && preview.includes(` ${adds.length} to add or replace`), preview);
  assert.deepEqual(fs.readdirSync(home), []);
  const installed = install(opts);
  assert.match(installed, /Installed /);
  assert.match(installed, /herdr-app not found on PATH/);
  const providers = path.join(home, ".config", "herdr-nagne", "providers.json");
  fs.writeFileSync(providers, "{}\n");
  const next = install(["--dry-run", "--history-mb", "25"]);
  assert.match(next, /kept your projects root: .*My Projects/);
  assert.match(next, / 0 to add or replace,/);
  assert.equal(fs.readFileSync(providers, "utf8"), "{}\n");
  assert.match(install(["--dry-run", "--history-mb", "26"]), / 1 to add or replace,/);
  // Navigation stays opt-in even on an install that adds the other kit keys.
  install(["--keys"]);
  const keys = JSON.parse(fs.readFileSync(path.join(env.HERDR_APP_HOME, "keys.json"), "utf8"));
  const layoutKeys = keys["layout:supervisor"];
  assert.equal(layoutKeys["ctrl-shift-a"], "layout.toggle:watch");
  assert.ok(!Object.values(layoutKeys).some(action => String(action).startsWith("agent-folders.")));
  if (process.platform === "win32") {
    // A real check failure from a batch launcher must still fail the install.
    const cmd = path.join(home, "herdr-app.cmd");
    env.PATH = home + path.delimiter + env.PATH;
    fs.writeFileSync(cmd, '@echo off\r\nif "%~1"=="check" if not exist "%~2\\mod.json" exit /b 3\r\nexit /b 0\r\n');
    assert.doesNotMatch(install([]), /herdr-app not found|failed herdr-app check/);
    fs.writeFileSync(cmd, '@echo off\r\nexit /b 3\r\n');
    assert.match(install([], 1), /failed herdr-app check/);
  }
  console.log("Help, option errors, clean dry run, installation and update preview passed.");
} finally {
  fs.rmSync(home, { recursive: true, force: true });
}
