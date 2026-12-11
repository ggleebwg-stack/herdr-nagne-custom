// Compare the first file tree in each project map with the checkout. Match
// whole paths so one mod's main.js cannot cover a missing entry in another.
"use strict";
const fs = require("node:fs");
const path = require("node:path");
const { execFileSync } = require("node:child_process");

function listedFiles(markdown) {
  const files = new Set();
  const tree = markdown.split(/^```[ \t]*\r?$/m)[1] || "";
  const parents = [];
  for (const line of tree.split(/\r?\n/)) {
    const entry = /^((?:│   |    )*)[├└]── (.+)$/.exec(line);
    if (!entry) continue;
    const depth = entry[1].length / 4;
    parents.length = depth;
    const names = entry[2].trim().split(/\s{2,}|\t/)[0];
    if (names.endsWith("/")) parents.push(names.slice(0, -1));
    else for (const name of names.split(", ")) files.add([...parents, name].join("/"));
  }
  return files;
}

function checkMaps(root) {
  const paths = execFileSync("git", ["ls-files", "-z", "--cached", "--others", "--exclude-standard"], {
    cwd: root, encoding: "utf8",
  }).split("\0").filter(Boolean);
  const required = paths.filter(file => {
    if (file.includes("/")) return /^(bin|mods|scripts|templates)\//.test(file);
    if (/\.(?:[cm]?[jt]s|sh|bash|zsh|ps1|bat|cmd|py|rb|pl)$/i.test(file)) return true;
    const target = path.join(root, file);
    if (!fs.existsSync(target) || !fs.lstatSync(target).isFile()) return false;
    const fd = fs.openSync(target, "r");
    const prefix = Buffer.alloc(2);
    try { fs.readSync(fd, prefix, 0, 2, 0); }
    finally { fs.closeSync(fd); }
    return prefix.toString() === "#!";
  });
  let ok = true;
  for (const map of ["MAP.md", "MAP.ko.md"]) {
    const listed = listedFiles(fs.readFileSync(path.join(root, map), "utf8"));
    const missing = required.filter(file => !listed.has(file));
    for (const file of missing) console.error(`${map}: missing ${file}`);
    if (missing.length) ok = false;
    else console.log(`${map} covers all ${required.length} kit files`);
  }
  if (!ok) process.exitCode = 1;
}

if (require.main === module) checkMaps(path.resolve(__dirname, ".."));
module.exports = { listedFiles };
