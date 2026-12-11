// Keep the tracked checkout as the allowlist. A live folder may also contain
// generated types, private templates or other people's mods.
"use strict";
const fs = require("node:fs");
const path = require("node:path");
const { execFileSync } = require("node:child_process");

function portableLayout(bytes) {
  const tree = JSON.parse(bytes.toString("utf8"));
  function visit(node) {
    if (node.content?.mod === "projects") {
      node.content.props = { ...node.content.props, root: "~/Projects" };
    }
    if (node.id === "watch") {
      node.hidden = true;
      node.children = node.children.filter(child => child.id !== "watch-agent");
    }
    node.children?.forEach(visit);
  }
  visit(tree);
  return Buffer.from(JSON.stringify(tree, null, 2) + "\n");
}

function inside(folder, file) {
  const rel = path.relative(fs.realpathSync(folder), fs.realpathSync(file));
  return !path.isAbsolute(rel) && rel.split(path.sep)[0] !== "..";
}

function exportKit(repo, app, templates, bin, mods, layouts, dry) {
  const git = (...args) => execFileSync("git", args, { cwd: repo, encoding: "utf8" });
  const programs = ["hw", "nagne-session-hook", "nagne-agent-hook", "herdr-link"];
  const allowed = [...mods.map(m => "mods/" + m), ...layouts.map(l => "layouts/" + l), "templates/*.md", ...programs];
  const files = git("ls-files", "-z", "--", ...allowed).split("\0").filter(Boolean);
  const changes = [];
  for (const file of files) {
    const [group, ...parts] = file.split("/");
    let folder = app, rel = file;
    if (programs.includes(file)) folder = bin;
    else if (group === "templates") {
      if (parts.length !== 1) continue;
      folder = templates;
      rel = parts[0];
    }
    const source = path.join(folder, rel);
    const target = path.join(repo, file);
    const dest = fs.lstatSync(target);
    if (!fs.lstatSync(source).isFile() || !dest.isFile() || dest.nlink > 1 ||
        !inside(folder, source) || !inside(repo, target)) {
      throw Error("Expected regular files inside their folders for " + file);
    }
    const bytes = fs.readFileSync(source);
    const next = group === "layouts" ? portableLayout(bytes) : bytes;
    const old = fs.readFileSync(target);
    if (!old.equals(next)) changes.push({ file, target, old, next });
  }
  if (!changes.length) return console.log("No changes to export.");
  const dirty = git("diff", "--name-only", "HEAD", "--", ...changes.map(c => c.file)).trim();
  if (dirty) throw Error("Protecting local edits. Commit or move these changes first.\n" + dirty);
  for (const c of changes) console.log((dry ? "would export " : "export ") + c.file);
  if (dry) return;

  // All reads and validation happen before the first write. Never delete a mod
  // directory. Restore already-written files if a later replacement fails.
  const applied = [];
  try {
    for (const c of changes) {
      if (!fs.readFileSync(c.target).equals(c.old)) throw Error("Changed during export: " + c.file);
      applied.push(c);
      fs.writeFileSync(c.target, c.next);
    }
  } catch (error) {
    for (const c of applied.reverse()) {
      try { fs.writeFileSync(c.target, c.old); }
      catch { console.error("Could not restore " + c.file + ". Check git diff."); }
    }
    throw error;
  }
  console.log("Review git diff before committing.");
}

if (require.main === module) {
  const [app, templates, bin, mods, layouts, ...options] = process.argv.slice(2);
  if (!layouts || options.length > 1 || (options.length && options[0] !== "--dry-run")) {
    console.error("usage: bash scripts/export.sh [--dry-run]");
    process.exit(2);
  }
  try {
    exportKit(path.resolve(__dirname, ".."), app, templates, bin, mods.split(" "), layouts.split(" "), options.length > 0);
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
module.exports = { exportKit };
