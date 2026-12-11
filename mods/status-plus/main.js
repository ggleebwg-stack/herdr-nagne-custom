// Status bar: herdr's shipped workspace-status (cloned, Apache-2.0) plus usage chips for the
// providers switched on in ~/.config/herdr-nagne/providers.json (Claude, Codex, Grok, OpenRouter)
// and History/Skills buttons, and a "Resume N agents" chip after herdr-core restarted (the list is the
// resume mod).
// Network: only each vendor's own usage endpoint, with the login its CLI already keeps
// (~/.claude/.credentials.json or the macOS keychain; ~/.codex/auth.json) or, for OpenRouter, the key
// named in providers.json (an environment variable or a file). Grok is asked through its own CLI
// (`grok usage --json`). Tokens and keys are never stored or logged.
import { View, div, svg } from "gpui-kit";
import { h_flex } from "gpui-base";
import { spaces, agents, theme, run, window, keys, exec, hc, home, readTextFile, writeTextFile, shared, setShared, watchFolder, notify, settings } from "herdr";
import * as fs from "fs/promises";

// The usage endpoints are rate limited; five minutes is fresh enough for a status bar.
const REFRESH_MS = 5 * 60 * 1000;
// How often an answer is checked for being out of date before that: a different login, or a
// window whose reset time has passed. The check reads local files only.
const CHECK_MS = 30 * 1000;
const REFRESH_SPIN_MS = 700;
// Bump when fetchUsage starts returning different bars, so an update asks again
// instead of showing a cached answer without them until the next refresh.
const USAGE_SHAPE = 4;
const HOUR = 3600 * 1000;
const DAY = 24 * HOUR;
const WIN = /^[A-Za-z]:/.test(home());
const DIR = `${home()}/.config/herdr-nagne`;
const CONFIG = `${DIR}/providers.json`;
// Claude sessions noted by nagne-session-hook: sessions/<core id>/<terminal>.jsonl (see scanSessions).
const SESSIONS = `${DIR}/sessions`;
const SHELL = /^(powershell|pwsh|cmd|bash|zsh|fish|sh|dash|ksh|nu)(\.exe)?$/i;
const SCAN_MS = 30 * 1000;
const NAMES = { claude: "Claude", codex: "Codex", grok: "Grok", openrouter: "OpenRouter" };
// Each provider's dot and bars in its brand color: Claude clay, Codex OpenAI green, Grok xAI
// black ("fg" follows the theme, so it stays visible in a dark one), OpenRouter indigo.
// providers.json can set its own: "color": "#rrggbb".
const BRAND = { claude: "#d97757", codex: "#10a37f", grok: "fg", openrouter: "#6467f2" };
// A model with its own bar (Claude's weekly_scoped limits) is drawn in its own color, matched
// against the bar's label; any other bar uses the provider's.
const MODEL_COLOR = [[/fable|mythos/i, "#7c4ddb"], [/opus/i, "#b5532f"], [/sonnet/i, "#2f6fde"], [/haiku/i, "#3fae86"]];
// The few words the chips show, in this computer's interface language (see uiLanguage).
const TEXT = {
  en: {
    labels: { "5h": "5h", wk: "wk", key: "key" },
    used: (label, pct) => `${label}: ${pct}% used`,
    resets: (d) => `resets in ${d}`,
    gone: (pct) => `${pct}% of its time gone`,
    runsOut: (d) => `At this pace it runs out in ${d}, before it resets.`,
    click: "(click to refresh)",
  },
  ko: {
    labels: { "5h": "5시간", wk: "주간", key: "키 한도" },
    used: (label, pct) => `${label}: ${pct}% 사용`,
    resets: (d) => `${d} 후 갱신`,
    gone: (pct) => `기간의 ${pct}% 경과`,
    runsOut: (d) => `이 속도면 ${d} 뒤, 갱신 전에 소진됩니다.`,
    click: "(클릭하면 새로 고침)",
  },
};
// Without a providers.json the bar shows what it always showed.
const DEFAULT_CONFIG = { claude: { enabled: true }, codex: { enabled: true } };

const readJson = async (path) => JSON.parse(await readTextFile(path));

// An environment variable's value. herdr may have started before the variable was set, so on
// Windows the user's stored value is read too; elsewhere a login shell picks up the profile.
async function readEnv(name) {
  if (!/^[A-Za-z_][A-Za-z0-9_]*$/.test(name ?? "")) return null;
  const r = WIN
    ? await exec("powershell", ["-NoProfile", "-NonInteractive", "-Command",
        `$v=[Environment]::GetEnvironmentVariable('${name}'); if(-not $v){$v=[Environment]::GetEnvironmentVariable('${name}','User')}; [Console]::Out.Write($v)`]).catch(() => null)
    : await exec("sh", ["-lc", `printf %s "\${${name}:-}"`]).catch(() => null);
  return (r?.code === 0 && r.stdout.trim()) || null;
}

// A provider's API key: from the file named by keyFile, else the variable named by keyEnv.
async function readKey(cfg) {
  if (cfg?.keyFile) {
    const k = await readTextFile(cfg.keyFile.replace(/^~(?=$|[\\/])/, home())).catch(() => null);
    if (k?.trim()) return k.trim();
  }
  return readEnv(cfg?.keyEnv);
}

const money = (n) => `$${Number(n).toFixed(2)}`;

// Claude Code keeps its OAuth login in the macOS keychain, elsewhere in a file.
async function claudeLogin() {
  if (window()?.platform === "macos") {
    const r = await exec("security", ["find-generic-password", "-s", "Claude Code-credentials", "-w"]).catch(() => null);
    if (r?.code === 0) return JSON.parse(r.stdout);
  }
  return readJson(`${home()}/.claude/.credentials.json`);
}

// A short fingerprint of a login, to notice that it changed. Not reversible to the token.
function fingerprint(s) {
  if (typeof s !== "string" || !s) return null;
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 0x01000193);
  return (h >>> 0).toString(16);
}

// Codex numbers its windows by position, not length: with a weekly limit only, the weekly
// window comes first. So a window is named from its length: "5h", "wk", else "3d" or "12h".
function codexWindow(w, byPosition) {
  const hours = Math.round(w?.limit_window_seconds / 3600);
  const label = !(hours > 0) ? byPosition : hours === 168 ? "wk" : hours % 24 === 0 ? `${hours / 24}d` : `${hours}h`;
  return [label, w?.used_percent, w?.reset_at * 1000, hours > 0 ? hours * HOUR : { "5h": 5 * HOUR, wk: 7 * DAY }[byPosition]];
}

// How far through its window a limit is (0..1), when its length and reset time are known.
function elapsed(w, now) {
  if (!Number.isFinite(w.resetsAt) || !(w.span > 0)) return null;
  return Math.min(1, Math.max(0, 1 - (w.resetsAt - now) / w.span));
}

// When a limit runs out at the pace so far, if that is before it resets; else null. Nothing is
// said in a window's first tenth, where a little use reads as a steep pace.
function runsOutAt(w, now) {
  const e = elapsed(w, now);
  if (e === null || e < 0.1 || !(w.used > 0) || w.used >= 100) return null;
  const at = now + ((100 - w.used) * e * w.span) / w.used;
  return at < w.resetsAt ? at : null;
}

// The interface language of this computer: "ko" or, for every other, "en".
async function uiLanguage() {
  const run = (cmd, args) => exec(cmd, args).then((r) => (r?.code === 0 ? r.stdout : ""), () => "");
  const said = WIN
    ? await run("powershell", ["-NoProfile", "-NonInteractive", "-Command", "[Console]::Out.Write((Get-UICulture).Name)"])
    : window()?.platform === "macos"
      ? ((await run("defaults", ["read", "-g", "AppleLanguages"])).match(/[A-Za-z]{2,3}(?:[-_][A-Za-z0-9]+)*/) ?? [""])[0]
      : await run("sh", ["-lc", 'printf %s "${LC_ALL:-${LC_MESSAGES:-${LANG:-}}}"']);
  return /^ko(?:[-_]|$)/i.test(said.trim()) ? "ko" : "en";
}

// Each HTTP provider: how to build the request, and how to read the answer into
// { windows: [{ label, used (0-100), resetsAt (ms, optional), span (the window's length in ms,
// optional) }], note (optional text) }.
// `login` fingerprints the login kept in a file (null when there is none to read), so usage
// is asked again when the CLI signs in as someone else.
const PROVIDERS = {
  claude: {
    url: "https://api.anthropic.com/api/oauth/usage",
    login: async () => fingerprint((await claudeLogin())?.claudeAiOauth?.accessToken),
    async headers() {
      const token = (await claudeLogin())?.claudeAiOauth?.accessToken;
      return token && { Authorization: `Bearer ${token}`, "anthropic-beta": "oauth-2025-04-20" };
    },
    windows: (d) => [
      ["5h", d.five_hour?.utilization, Date.parse(d.five_hour?.resets_at), 5 * HOUR],
      ["wk", d.seven_day?.utilization, Date.parse(d.seven_day?.resets_at), 7 * DAY],
      // A model with its own weekly limit (e.g. Fable) comes as a "weekly_scoped" entry in
      // `limits`; each one gets a bar after wk, labeled with the model's name.
      ...(Array.isArray(d.limits) ? d.limits : [])
        .filter((l) => l?.kind === "weekly_scoped" && l.scope?.model?.display_name)
        .map((l) => [l.scope.model.display_name, l.percent, Date.parse(l.resets_at), 7 * DAY]),
    ],
  },
  codex: {
    url: "https://chatgpt.com/backend-api/wham/usage",
    login: async () => {
      const t = (await readJson(`${home()}/.codex/auth.json`))?.tokens;
      return fingerprint(t?.account_id || t?.access_token);
    },
    async headers() {
      const t = (await readJson(`${home()}/.codex/auth.json`))?.tokens;
      return t?.access_token && { Authorization: `Bearer ${t.access_token}`, "ChatGPT-Account-Id": t.account_id ?? "" };
    },
    windows: (d) => [codexWindow(d.rate_limit?.primary_window, "5h"), codexWindow(d.rate_limit?.secondary_window, "wk")],
  },
  // OpenRouter credits for the key: a bar when the key has a limit, else the amount spent.
  openrouter: {
    url: "https://openrouter.ai/api/v1/key",
    async headers(cfg) {
      const key = await readKey(cfg);
      return key && { Authorization: `Bearer ${key}` };
    },
    windows: (d) => {
      const k = d.data ?? {};
      return typeof k.limit === "number" && k.limit > 0 ? [["key", (100 * (k.usage ?? 0)) / k.limit]] : [];
    },
    note: (d) => {
      const k = d.data ?? {};
      if (typeof k.limit_remaining === "number") return `${money(k.limit_remaining)} left`;
      return typeof k.usage === "number" ? `${money(k.usage)} used` : null;
    },
    missing: (cfg) => `no key: set ${cfg?.keyEnv ?? "keyEnv"} or keyFile in providers.json`,
  },
};

// Grok has no public usage endpoint. Its CLI prints the plan's usage only when Grok's background
// service (the "daemon route") is in use; otherwise it says to run /usage inside grok.
async function grokUsage(cfg) {
  const r = await exec(cfg?.command ?? "grok", ["usage", "--json"]).catch(() => null);
  if (!r) return { error: "grok not found (install the Grok CLI or set command in providers.json)" };
  if (r.code !== 0) {
    if (/not signed in/i.test(r.stderr)) return { error: "not logged in (run grok login)" };
    return { windows: [], note: "/usage", info: "Grok shows its plan usage only inside grok: type /usage there." };
  }
  return { windows: [], note: "plan", info: `grok usage: ${r.stdout.trim().slice(0, 400)}` };
}

// { windows, note?, info? } on success, { error, retryAfter (s) } otherwise.
async function fetchUsage(key, cfg) {
  if (key === "grok") return grokUsage(cfg);
  const p = PROVIDERS[key];
  if (!p) return { error: "unknown provider" };
  const headers = await p.headers(cfg).catch(() => null);
  if (!headers) return { error: p.missing?.(cfg) ?? "not logged in" };
  const res = await fetch(p.url, { headers });
  if (!res.ok) return { error: `HTTP ${res.status}`, retryAfter: Number(res.headers?.get?.("retry-after")) || 0 };
  const d = await res.json();
  const windows = p.windows(d)
    .filter(([, used]) => typeof used === "number")
    .map(([label, used, resetsAt, span]) => ({ label, used, resetsAt, span }));
  return { windows, note: p.note?.(d) ?? null };
}

// The session a terminal's log leaves open: the last start whose id has no later end or dismiss.
// A nested `claude -p` opens and closes its own id, so the pane's session stays the open one.
function openSession(text) {
  const closed = new Set();
  for (const line of (text ?? "").trim().split(/\r?\n/).reverse()) {
    let j; try { j = JSON.parse(line); } catch { continue; }
    if (j.e === "start" && !closed.has(j.id)) return j;
    if (j.e === "end" || j.e === "dismiss") closed.add(j.id);
  }
  return null;
}

const hcJson = async (args) => {
  const r = await hc([...args, "--json"]).catch(() => null);
  try { return r?.code === 0 ? JSON.parse(r.stdout) : null; } catch { return null; }
};

function untilText(ms) {
  // Two units, spaced, the second zero-padded so the columns keep their width: "4d 21h", "2h 05m", "36m".
  const mins = Math.max(0, Math.round((ms - Date.now()) / 60000));
  const pad = (n) => String(n).padStart(2, "0");
  if (mins >= 1440) return `${Math.floor(mins / 1440)}d ${pad(Math.floor((mins % 1440) / 60))}h`;
  if (mins >= 60) return `${Math.floor(mins / 60)}h ${pad(mins % 60)}m`;
  return `${mins}m`;
}

export default class StatusPlus extends View {
  init(_props, cx) {
    this.usage = {};
    this.loading = {};
    this.tried = {};
    this.lang = shared("status-plus.lang") === "ko" ? "ko" : "en";
    cx.spawn(async (cx) => {
      const lang = await uiLanguage();
      if (lang !== shared("status-plus.lang")) setShared("status-plus.lang", lang);
      this.lang = lang;
      cx.notify();
    });
    this.refresh(cx);
    cx.timer.every(CHECK_MS, (cx) => this.refresh(cx));
    // A change to providers.json (by hand or from the Providers window) shows at once. The
    // Providers window drops a provider's cached usage when its login changes, so it is asked again.
    cx.spawn(async (cx) => {
      for (;;) {
        const changed = await watchFolder(DIR).catch(() => null);
        if (!changed?.length) return; // no such folder yet, or this copy closed
        const inSessions = (p) => /[\\/]sessions([\\/]|$)/.test(p);
        if (changed.some((p) => !inSessions(p))) this.refresh(cx);
        if (changed.some((p) => !/[\\/](providers\.json|openrouter\.key)$/.test(p))) this.scanSessions(cx);
      }
    });
    this.scanSessions(cx);
    cx.timer.every(SCAN_MS, (cx) => this.scanSessions(cx));
    // The History button needs the separately installed `history` mod.
    cx.spawn(async (cx) => {
      this.hasHistory = await readTextFile(`${home()}/.config/herdr-app/mods/history/mod.json`).then(() => true, () => false);
      cx.notify();
    });
  }

  // The last good answer is kept in shared (persisted) state: a mod reload or app restart
  // reuses it instead of calling again (the Claude endpoint answers 429 to rapid calls),
  // and a failed call keeps showing it, marked stale in the tooltip. It is asked again after
  // REFRESH_MS, and sooner when it can no longer be right: the CLI signed in as someone else,
  // or one of its windows has reset. A click forces a call. providers.json is read on every refresh.
  refresh(cx, force = false) {
    if (force) {
      if (this.refreshing) return;
      this.refreshing = true;
      cx.notify();
    }
    cx.spawn(async (cx) => {
      try {
        const raw = await readTextFile(CONFIG).catch(() => null);
        let conf = DEFAULT_CONFIG;
        this.confError = null;
        if (raw) {
          try { conf = JSON.parse(raw); } catch (e) { this.confError = `providers.json: ${e?.message ?? e}`; }
        }
        this.providers = Object.entries(conf).filter(([k, v]) => v?.enabled && NAMES[k]).map(([key, cfg]) => ({ key, cfg }));
        for (const p of this.providers) this.load(cx, p.key, p.cfg, force);
        cx.notify();
      } finally {
        if (force) cx.timer.after(REFRESH_SPIN_MS, (cx) => {
          this.refreshing = false;
          cx.notify();
        });
      }
    });
  }

  load(cx, key, cfg, force) {
    if (this.loading[key]) return;
    this.loading[key] = true;
    cx.spawn(async (cx) => {
      try {
        const cacheKey = `status-plus.usage.${key}`;
        const cached = shared(cacheKey);
        const login = (await PROVIDERS[key]?.login?.().catch(() => null)) ?? null;
        // Another login's numbers are never shown, not even as a stale answer.
        const mine = cached?.at && cached.shape === USAGE_SHAPE && (cached.login ?? null) === login ? cached : null;
        const now = Date.now();
        const reset = (w) => Number.isFinite(w.resetsAt) && w.resetsAt <= now;
        if (!force && mine && now - mine.at < REFRESH_MS && !mine.windows.some(reset)) {
          this.usage[key] = mine;
          return;
        }
        // A call is not repeated on every check: the next try waits out REFRESH_MS, unless the
        // login changed, a window reset since that call, or the user clicked.
        const last = this.tried[key];
        const resetSince = last && mine?.windows.some((w) => reset(w) && w.resetsAt > last.at);
        if (!force && last && last.login === login && now - last.at < REFRESH_MS && !resetSince) return;
        // After a 429 the vendor names a wait; calling sooner (even by click) only extends it.
        const blockedUntil = shared(`status-plus.blocked.${key}`) ?? 0;
        if (now < blockedUntil) {
          const wait = `rate limited, retry in ${untilText(blockedUntil)}`;
          this.usage[key] = mine?.windows ? { ...mine, stale: wait } : { error: wait };
          return;
        }
        this.tried[key] = { at: now, login };
        this.pending = (this.pending ?? 0) + 1;
        cx.notify();
        let r;
        try { r = await fetchUsage(key, cfg); } catch (e) { r = { error: String(e?.message ?? e) }; }
        this.pending -= 1;
        if (!r.error) setShared(cacheKey, { ...r, at: Date.now(), shape: USAGE_SHAPE, login });
        if (r.error === "HTTP 429") setShared(`status-plus.blocked.${key}`, Date.now() + Math.max(r.retryAfter, 60) * 1000);
        this.usage[key] = r.error && mine?.windows ? { ...mine, stale: r.error } : r;
      } finally {
        this.loading[key] = false;
        cx.notify();
      }
    });
  }

  // Agents to resume: a terminal whose log has an open Claude session, that still exists, isn't a
  // worker, and now shows a plain shell (after a reboot herdr-core gives each kept pane a shell in
  // its last folder, same address). Asked of the core itself, not the app's live lists, so a window
  // that is still connecting can't make a running agent look gone. Logs of terminals that no longer
  // exist are emptied. Only this window's core's folder is read: another core on this computer has
  // its own t1, t2… The list goes to shared state; the resume mod acts on it.
  scanSessions(cx) {
    if (this.scanning) return;
    this.scanning = true;
    cx.spawn(async (cx) => {
      try {
        const core = (await hcJson(["server", "status"]))?.core?.id;
        if (!/^[0-9a-f]{8,64}$/.test(core ?? "")) return; // core not reachable: decide nothing
        const dir = `${SESSIONS}/${core}`;
        const files = (await fs.readdir(dir).catch(() => [])).filter((f) => /^t[0-9a-z]+\.jsonl$/.test(f));
        const ls = files.length ? await hcJson(["ls"]) : [];
        if (!ls) return;
        const live = new Map((Array.isArray(ls) ? ls : ls.terminals ?? []).map((t) => [t.address, t]));
        const sent = shared("resume.sent") ?? {};
        const found = [];
        for (const f of files) {
          const address = f.slice(0, -6);
          const path = `${dir}/${f}`;
          const text = await readTextFile(path).catch(() => null);
          const term = live.get(address);
          if (!term) { if (text) await writeTextFile(path, "", text).catch(() => null); continue; }
          const s = openSession(text);
          if (!s || term.parent || term.status || Date.now() - (sent[address] ?? 0) < 120000) continue;
          const fg = (await hcJson(["get", address]))?.foreground;
          if (!SHELL.test(fg?.name ?? "")) continue;
          const space = spaces().find((x) => x.id === term.labels?.["herdr.space"]);
          found.push({ terminal: address, app: s.app, id: s.id, cwd: s.cwd, at: s.at, where: space?.name ?? "", log: path });
        }
        if (JSON.stringify(found) !== JSON.stringify(shared("resume.candidates") ?? [])) setShared("resume.candidates", found);
        // One note per session, the first time it can be resumed.
        const told = shared("resume.told") ?? [];
        const fresh = found.filter((c) => !told.includes(c.id));
        if (fresh.length) {
          setShared("resume.told", [...told, ...fresh.map((c) => c.id)].slice(-50));
          notify({ title: "Resume agents", body: `${found.length} Claude session${found.length > 1 ? "s were" : " was"} running before herdr-core restarted. Click to choose.`,
            level: "info", action: { name: "mod.open", args: { name: "resume" } } });
        }
      } finally {
        this.scanning = false;
        cx.notify();
      }
    });
  }

  // Dismiss every candidate, as the resume mod's Dismiss does one: a dismiss line in its log, so
  // the next scan leaves it out. The panes and their shells stay as they are.
  dismissAll(cx) {
    const list = shared("resume.candidates") ?? [];
    setShared("resume.candidates", []);
    cx.notify();
    cx.spawn(async () => {
      for (const c of list) {
        const path = c.log;
        if (!path) continue;
        const old = (await readTextFile(path).catch(() => null)) ?? "";
        const sep = old && !old.endsWith("\n") ? "\n" : "";
        await writeTextFile(path, `${old}${sep}${JSON.stringify({ e: "dismiss", id: c.id, at: Date.now() })}\n`, old || null).catch(() => null);
      }
    });
  }

  resumeChip(t) {
    const n = (shared("resume.candidates") ?? []).length;
    return h_flex().items_center().rounded(5).border_1().border_color(t.accent).text_color(t.accent)
      .child(div().id("resume-open").pl(8).pr(4).py(1).rounded_l(5)
        .tooltip("Agents that were running before herdr-core restarted (reboot, logout). Click to choose which to resume.")
        .hover((s) => s.bg(t.hover)).on_click(() => run("mod.open", { name: "resume" }))
        .child(`Resume ${n} agent${n > 1 ? "s" : ""}`))
      .child(div().id("resume-dismiss").px(5).py(1).rounded_r(5).tooltip("Don't resume: dismiss all and hide this")
        .hover((s) => s.bg(t.hover)).on_click((_e, cx) => this.dismissAll(cx))
        .child("×"));
  }

  // The palette key as actually bound, not a hardcoded one; without a
  // binding the hint stays useful ("commands") instead of lying.
  hint(t) {
    const mac = window()?.platform === "macos";
    const mod = { cmd: mac ? "⌘" : "Ctrl+", ctrl: mac ? "⌃" : "Ctrl+", shift: mac ? "⇧" : "Shift+", alt: mac ? "⌥" : "Alt+", option: mac ? "⌥" : "Alt+" };
    const b = keys().find((k) => k.section === "global" && k.action === "app.palette");
    const parts = b && b.keys.endsWith("--") ? [...b.keys.slice(0, -2).split("-"), "-"] : b?.keys.split("-");
    const key = parts && parts.map((p) => mod[p.toLowerCase()] ?? p.toUpperCase()).join("");
    return key ? `${key}  commands` : "commands";
  }

  // One provider's chip: a dot in its color, its name, then each window as a label, a bar and the
  // share used. A bar is in the provider's color (a model's own bar in the model's), yellow from
  // 80% and red from 90%, where the number also turns bold. Numbers and reset times are in the
  // terminal's font (settings.json "font"): fixed-width digits do not shift as they change. How
  // fast the window is being used is in the tooltip.
  quota(t, key, name, cfg) {
    const u = this.usage[key];
    const BAR = 32;
    const mono = settings().font_family;
    const figure = () => typeof mono === "string" && mono ? div().font_family(mono) : div();
    const own = /^#[0-9a-f]{6}$/i.test(cfg?.color ?? "") ? cfg.color : BRAND[key] ?? "fg";
    const brand = own === "fg" ? t.foreground : own === "muted" ? t.muted : own;
    const tint = (label) => MODEL_COLOR.find(([re]) => re.test(label))?.[1] ?? brand;
    const fill = (used, label) => used >= 90 ? t.ansi1 : used >= 80 ? t.ansi3 : tint(label);
    let body, tip;
    if (!u) {
      body = [div().text_color(t.foreground).child("…")];
      tip = `${name}: loading`;
    } else if (u.error) {
      body = [div().text_color(t.foreground).child("—")];
      tip = `${name}: ${u.error} (click to retry)`;
    } else {
      const now = Date.now();
      const say = TEXT[this.lang] ?? TEXT.en;
      const labelOf = (w) => say.labels[w.label] ?? w.label;
      const pct = (w) => Math.min(100, Math.max(0, Math.round(w.used)));
      body = u.windows.map((w) => {
        const used = pct(w);
        return h_flex().gap(5).items_center()
          .child(div().text_color(t.foreground).child(labelOf(w)))
          .child(div().w(BAR).h(7).rounded(4).flex_none().bg(t.border).overflow_hidden()
            .child(div().h(7).rounded(4).w(Math.max(used > 0 ? 3 : 0, Math.round((BAR * used) / 100))).bg(fill(used, w.label))))
          .child(figure().text_color(t.foreground).when(used >= 90, (el) => el.font_semibold()).child(`${used}%`));
      });
      if (u.note) body.push(div().text_color(t.foreground).child(u.note));
      const week = u.windows.find((w) => w.label === "wk" && Number.isFinite(w.resetsAt));
      if (week) body.push(figure().text_color(t.foreground).child(`(${untilText(week.resetsAt)})`));
      // The tooltip says each window in full: used, when it resets, how much of its time is gone,
      // and when it would run out if that is before the reset.
      const lines = u.windows.map((w) => {
        const e = elapsed(w, now);
        const out = runsOutAt(w, now);
        const facts = [say.used(labelOf(w), pct(w)), Number.isFinite(w.resetsAt) && say.resets(untilText(w.resetsAt)), e !== null && say.gone(Math.round(e * 100))].filter(Boolean).join(", ");
        return out ? `${facts}. ${say.runsOut(untilText(out))}` : facts;
      });
      tip = [u.info ?? name, ...lines, say.click].join("\n");
      if (u.stale) tip = `${tip}\nAs of ${new Date(u.at).toTimeString().slice(0, 5)}; latest check failed: ${u.stale}`;
    }
    // A chip per provider so the two read as separate groups.
    return h_flex().id(`quota-${key}`).gap(6).items_center().px(5).py(1).rounded(5)
      .bg(t.hover).border_1().border_color(t.border).tooltip(tip)
      .on_click((_e, cx) => this.refresh(cx, true))
      .child(h_flex().gap(5).items_center()
        .child(div().size(7).rounded(4).flex_none().bg(brand))
        .child(div().text_color(t.foreground).child(name)))
      .children(body);
  }

  refreshButton(t) {
    const busy = this.refreshing || this.pending > 0;
    return div().id("quota-refresh").p(3).rounded(4).text_color(busy ? t.accent : t.foreground)
      .tooltip(busy ? "Refreshing usage…" : "Refresh usage now")
      .hover((s) => s.bg(t.hover).text_color(t.foreground))
      .on_click((_e, cx) => { if (!(this.pending > 0)) this.refresh(cx, true); })
      .child(svg("mods/status-plus/refresh.svg").size(13).when(busy, (el) => el.spin(REFRESH_SPIN_MS)));
  }

  // Opens the Providers window: switch providers, sign in or out, OpenRouter key and model.
  settingsButton(t) {
    return div().id("providers-open").p(3).rounded(4).text_color(t.foreground).tooltip("Providers: switch on/off, sign in (Ctrl+Shift+U)")
      .hover((s) => s.bg(t.hover).text_color(t.foreground))
      .on_click(() => run("mod.open", { name: "providers" }))
      .child(svg("mods/workspace-chrome/settings.svg").size(13));
  }

  // A text button: History opens as its own tab, Skills beside the focused agent.
  button(t, id, text, tip, action) {
    return div().id(id).px(6).py(1).rounded(4).text_color(t.foreground).tooltip(tip)
      .hover((s) => s.bg(t.hover).text_color(t.foreground)).on_click(action).child(text);
  }

  render() {
    const t = theme();
    const space = spaces().find(s => s.active);
    const list = agents();
    const needs = list.filter(a => a.status === "blocked").length;
    const label = (icon, text) => h_flex().gap(6).items_center().child(svg(`mods/workspace-chrome/${icon}.svg`).size(13)).child(text);
    // Quota sits bottom-left; the machine, branch, agents and buttons moved to the right.
    return h_flex().size_full().px(8).gap(8).items_center().bg(t.chrome).border_t(1).border_color(t.border).text_size(11.8).text_color(t.foreground)
      .child(h_flex().gap(8).items_center()
        .when((shared("resume.candidates") ?? []).length > 0, (el) => el.child(this.resumeChip(t)))
        .children((this.providers ?? []).map((p) => this.quota(t, p.key, NAMES[p.key], p.cfg)))
        .when(Boolean(this.confError), (el) => el.child(div().id("providers-error").text_color(t.blocked).tooltip(this.confError).child("providers.json ⚠")))
        .child(h_flex().gap(1).items_center().child(this.refreshButton(t)).child(this.settingsButton(t))))

      .child(label(space?.machine ? "server" : "monitor", space?.machine ?? "This computer"))
      .when(Boolean(space?.branch), el => el.child(label("branch", space.branch)))
      .child(h_flex().gap(6).items_center().child(div().size(6).rounded(3).bg(t.dim)).child(`${list.length} agents`)
        .when(needs > 0, el => el.child(div().text_color(t.blocked).child(`· ${needs} needs you`))))
      .child(h_flex().gap(2).items_center()
        .when(Boolean(this.hasHistory), (el) => el.child(this.button(t, "open-history", "History", "Past Claude/Codex sessions (Ctrl+Shift+H)", () => run("tab.new", { name: "History", mod: "history" }))))
        .child(this.button(t, "open-skills", "Skills", "Send a skill to an agent (Ctrl+Shift+J)", () => run("pane.split", { direction: "right", mod: "skills" }))))
      .child(div().id("palette").text_color(t.foreground).on_click(() => run("app.palette")).child(this.hint(t)));
  }
}
