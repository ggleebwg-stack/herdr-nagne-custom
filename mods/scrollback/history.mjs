// The core accepts a numeric history_mb. Edit only a top-level assignment,
// keeping inline comments, CRLF and settings in later TOML tables intact.
const key = /^([ \t]*(?:history_mb|"history_mb"|'history_mb')[ \t]*=[ \t]*)([^#\r\n \t]+)([ \t]*(?:#[^\r\n]*)?)$/m;
const topLevel = (text) => text.split(/^[ \t]*\[/m, 1)[0];

export function readMb(text) {
  const raw = topLevel(text ?? "").match(key)?.[2];
  const n = Number(raw?.replaceAll("_", ""));
  return Number.isFinite(n) && n >= 0 ? n : null;
}

export function withMb(text, mb) {
  const source = text ?? "";
  const top = topLevel(source);
  if (key.test(top)) {
    return top.replace(key, (_, before, value, after) => before + mb + after) + source.slice(top.length);
  }
  const newline = source.includes("\r\n") ? "\r\n" : "\n";
  return `history_mb = ${mb}${newline}${source}`;
}
