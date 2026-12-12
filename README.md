# herdr-nagne-custom

**Run one agent, watch its sub-agents work beside it.**
A layout, eight mods and a tiny launcher for [herdr](https://github.com/herdrdev/herdr-app) that turn it into a cockpit for supervising Claude Code, Codex, Grok, Hermes and OpenRouter agents, on this computer or on another one over Tailscale. Built and used daily on Windows; the macOS paths are written but less tested.

[한국어 README](README.ko.md) · [Project map](MAP.md): every file, where it installs, how the pieces connect · [Releases](https://github.com/nagne-labs/herdr-nagne-custom/releases): what changed in each version

![The supervisor layout: an agent that started two read-only workers on the left, the live worker column on the right, the Agents list with its states at the bottom left, the status bar with each provider's usage](docs/supervisor.png)

*Demo projects. The agents and workers here are stand-ins that report their state to herdr the way Claude Code, Codex and Hermes do, so no real session or account shows.*

[Browse the gallery](https://github.com/nagne-labs/herdr-gallery) for the Supervisor layout or install [Full History](https://github.com/nagne-labs/herdr-gallery/tree/main/full-history) and [Worker Watch](https://github.com/nagne-labs/herdr-gallery/tree/main/worker-watch) separately.

## Install and update

You need [herdr](https://herdr.dev) and [Node.js](https://nodejs.org). In any terminal:

```
npx github:nagne-labs/herdr-nagne-custom
```

Then press `Ctrl+Shift+L` (`Cmd+Shift+L` on macOS) in herdr until the **supervisor** layout shows.

To update, run the same line again. It fetches the newest version, replaces only the files that changed and prints what it did, for example `Updated from 0.3.0 to 0.3.1: skills, explore.md` or `Already up to date`. Your projects folder, `providers.json`, key bindings and hooks are kept, and each replaced file is moved to `~/.herdr-config-backup/<time>/`. Add `--dry-run` to see what would change first. Options and manual steps: [Install](#install).

What changed in each version is in the [Releases](https://github.com/nagne-labs/herdr-nagne-custom/releases).

---

## Features

### Worker column

The `supervisor` layout is herdr's main layout plus a column on the right for **sub-agents** (workers). It lists workers from every tab in the current space, opens when its first worker starts and closes when the last one ends. Switch back to a space to see its last selected worker if it is still running. A worker with no parent pane stays available in every space so you can still find and stop it. The `workers` mod puts a chip for each live worker at the top of the column. Click one to watch its terminal live below, or use its peek and kill buttons. **Workers N** at the right end of the status bar, or `Ctrl+Shift+A`, opens and closes the column. Start workers with [`hw`](#supervising-workers).

### Agents you can read at a glance

<img src="docs/agent-states.png" width="268" alt="Agents list: a Hermes agent that needs you, a Codex agent that is done, a Claude agent working with two workers under it, an idle Claude agent dimmed">

The `agent-folders` mod groups the Agents list into colored folders, with drag and drop and rules. Each state reads apart: **Needs you**, **Done** (finished, not looked at yet), **Working**, and dimmed idle agents, with counts beside the title. Workers show under the agent that started them.

So do the **subagents Claude Code runs inside itself** (its Agent tool). They have no terminal, so herdr cannot see them; the kit's Claude Code hook reports them, and each shows as a row with its type, Claude's short description of the task and how long it has run, until it stops. Under an agent that **needs you**, a line says why before you open it: `Permission · Bash: npm`, `Question · Database`, `Plan to approve`. Only names are kept, never a command's arguments or a question's text. Install the hook with `--claude-hooks`.

<img src="docs/agent-subagents.png" width="268" alt="Agents list: a Claude agent that needs you with the line Permission · Bash: npm under it, and a working Claude agent with two subagent rows, Explore · Sync code and Plan · Offline cache">

**Hermes** shows up too. [Hermes Agent](https://github.com/NousResearch/hermes-agent) doesn't tell herdr what it is doing, so the kit ships a Hermes plugin, `herdr-status`, that reports working, waiting on you (an approval or a question) and done. Install it with `--hermes-status`.

### Cycle past offline machines

With the Agents list visible in Supervisor, `agent-folders.next` and `agent-folders.prev` follow its pinned and grouped order. They skip only remote machines that Herdr marks `unavailable`. If the current machine drops out, navigation continues from its position. Reconnected machines rejoin on the next key press. Focus stays put when no target qualifies.

To opt in, merge the two entries in [the shortcut example](keys.agent-navigation.json) into `layout:supervisor` in `~/.config/herdr-app/keys.json`. Use Alt+Down and Alt+Up, or rename the keys to `cmd-]` and `cmd-[` on macOS. The installer leaves this snippet out of `--keys`. Herdr’s built-in commands, numeric selection and direct focus keep their usual behavior.

### Status bar: usage, Resume, Workers

![Status bar: a Resume chip with its x, Claude and Codex usage bars, the Workers 2 toggle](docs/status-bar.png)

The `status-plus` mod adds a **usage chip per provider**: a dot in the provider's color (Claude clay, Codex green, Grok black, or white in a dark theme, OpenRouter indigo), its name, then each limit as a label, a bar and the share used. Claude and Codex show the 5-hour and weekly limits (Claude adds one for each model with its own weekly limit, such as Fable, with its bar in the model's color), OpenRouter shows the key's credit, and Grok shows what its CLI reports. Codex's limits are named from their length, so an account with a weekly limit only shows one weekly bar. A bar is in its provider's color, turns yellow from 80% and red from 90%, where the number also turns bold. The time until the weekly reset appears at the end of the chip, for example `(4d 21h)`. Numbers and reset times are in the terminal's font (`"font"` in herdr's `settings.json`), so the digits keep their width as they change. Hover a chip for the pace: how much of each window's time is gone, and when it would run out if that is before the reset. The labels follow the computer's display language (English, Korean). Usage is asked again every five minutes, and within 30 seconds after a CLI signs in as someone else or a limit resets. The **Resume N agents** chip appears after a reboot ([below](#resume-after-a-reboot)); its **×** dismisses them all.

### Providers window

![Providers window](docs/providers.png)

`Ctrl+Shift+U`, or the gear in the status bar: switch Claude, Codex, Grok and OpenRouter on or off, see whether each CLI is signed in, **sign in or out** (the vendor's own login runs in a herdr tab), and set the OpenRouter usage key and worker model. More: [Providers](#providers).

### Resume after a reboot

![Resume agents](docs/resume.png)

After a reboot, logout or core crash, each pane comes back as a plain shell. The kit remembers which Claude Code session ran in which pane and offers to continue each one with a click. More: [Resume after a reboot](#resume-after-a-reboot).

### Full history

![Full history window: a build log of 50,001 lines with line numbers, a find box, and the per-terminal history setting at the bottom](docs/full-history.png)

A terminal pane scrolls back at most 10,000 lines (a limit built into herdr-app), and only about 2,000 after the window reopens. herdr-core keeps a terminal's history on its own, and the `scrollback` mod shows all of it: press `Ctrl+Shift+Y` for the focused terminal, or pick **Full history** in an agent's right-click menu. Scroll, find, select and copy; it opens at the newest output.

How much herdr-core keeps per terminal is set at the bottom of that window (**Keep per terminal … MB**), with `--history-mb <MB>` when installing, or by hand in herdr-core's own file, `history_mb = 40` in `%APPDATA%\herdr-core\config.toml` (`~/.config/herdr-core/config.toml` on macOS and Linux). The default is about 5 MB, roughly 3,000 lines; each MB is roughly 600 to 1,000 lines. It applies to terminals started after the change. The pane's own 10,000 lines can't be changed from outside herdr-app.

### Projects list

<img src="docs/projects-missing.png" width="268" alt="Projects list saying its folder was not found, with the command that sets it">

The `projects` mod lists your project folders in the sidebar, newest first. Clicking a folder jumps to the space already working there, or opens one. Hover × hides a folder; nothing on disk is touched. If the folder it lists doesn't exist (say, on a new computer), it says so and shows the command that sets it. Click **Hidden N** (**숨김 N** in Korean) to see the folders you have hidden.

### Also in the kit

| Piece | What it does |
|---|---|
| **`hw` + worker templates** | `hw <template> <name> "<task>"` starts a background worker: `explore` (Claude Haiku), `grok-explore` (Grok), `openrouter-explore` (any OpenRouter model via opencode), `spec-check` and `astra-review` (Codex). All are read-only ([how](#how-read-only-is-enforced)). A provider switched off in `providers.json` is refused. |
| **`skills` mod** | Lists your Claude Code skills (personal, project and plugin) and sends `/skill args` to an agent, **only if that agent is idle**. `Ctrl+Shift+J`. |
| **Codex rules** | Lets **Codex as the supervisor** start workers: its sandbox can't reach herdr-core, and [`codex.rules`](codex.rules) lets only `hw` and `hc ls`/`get`/`wait`/`read` run outside it. Install with `--codex-rules`. |
| **`herdr-link`** | Links your computers over **Tailscale** with no ssh server, so you start and watch agents on another computer from this window ([how](#other-computers-over-tailscale)). |

## Install

### 1. herdr

1. Download the installer for your OS from **[herdr.dev](https://herdr.dev)** and run it. The app installs **herdr-core** (`hc`) with it and keeps both up to date.
2. Open a **new** terminal and check that both are on your PATH:
   ```bash
   herdr-app --version   # tested with 0.1.20
   hc --version          # tested with 0.1.23
   ```

The [Ubuntu 24.04 desktop check](https://github.com/nagne-labs/herdr-nagne-custom/actions/runs/48900449029) used herdr-app 0.1.21 and hc 0.1.23 on a virtual X display. It installed the kit, checked compatibility and ran `hw explore` with a local Claude stand-in. Supervisor pinned the worker’s output and closed the column after it stopped.

### 2. Tools the kit uses

| Tool | Needed for | Install |
|---|---|---|
| Node.js 18+ | the installer (`npx`), the agent hook, the Codex CLI | [nodejs.org](https://nodejs.org) |
| bash | `hw`, the session hook | Windows: [Git for Windows](https://git-scm.com/download/win) (Git Bash). macOS/Linux: built in |
| Claude Code | `explore` workers, Claude's usage, the Skills panel | [docs.claude.com/claude-code](https://docs.claude.com/en/docs/claude-code/setup). Run `claude` once and log in |
| Codex CLI | `spec-check` and `astra-review` workers, Codex's usage | `npm install -g @openai/codex`, then `codex login` |
| Grok CLI | `grok-explore` workers, the Grok chip | `curl -fsSL https://x.ai/cli/install.sh \| bash` (Git Bash on Windows), then `grok login` |
| opencode | `openrouter-explore` workers | `npm install -g @opencode/cli` |
| Tailscale | other computers (optional) | [tailscale.com/download](https://tailscale.com/download) on both computers, same account |

You only need the agents you plan to use. A provider that isn't logged in shows `—` in the status bar.

### 3. The kit

Run these in any terminal (PowerShell, Git Bash, macOS Terminal). It needs Node.js 18 or later:

```bash
npx github:nagne-labs/herdr-nagne-custom --dry-run   # prints every file it would add or replace
npx github:nagne-labs/herdr-nagne-custom             # replaced files are moved to ~/.herdr-config-backup/<time>/, never deleted
npx github:nagne-labs/herdr-nagne-custom --projects-root ~/Code --keys --claude-hooks   # also do steps 1, 2 and 4 below
```

| Option | What it does |
|---|---|
| `--help`, `-h` | list the options and exit |
| `--dry-run` | preview changes without writing files |
| `--projects-root <dir>` | sets the Projects list's folder in the supervisor layout. Without it, an update keeps the folder you set before; a fresh install uses `~/Projects` and warns if it doesn't exist |
| `--keys` | adds the bindings in `keys.snippet.json` to `~/.config/herdr-app/keys.json`. On Windows it also binds Ctrl+V to image paste in `~/.claude/keybindings.json`: Claude Code there pastes images with Alt+V, so Ctrl+V with an image copied did nothing. A key you already bound to something else is kept and listed |
| `--claude-hooks` | adds the kit's Claude Code hooks to `~/.claude/settings.json`, each once: the resume hook (SessionStart, SessionEnd) and the agent hook that reports subagents and why an agent waits (SessionStart, SessionEnd, SubagentStart, SubagentStop, Stop, PermissionRequest, PreToolUse for questions and plans, Elicitation). Your other hooks stay |
| `--codex-rules` | adds [`codex.rules`](codex.rules) as `~/.codex/rules/herdr-nagne.rules`, so **Codex as the supervisor** can start workers. Codex's sandbox can't reach herdr-core; the rules let only `hw` and `hc ls`/`get`/`wait`/`read` run outside it. Your other Codex rules stay |
| `--history-mb <MB>` | sets how much history herdr-core keeps per terminal (`history_mb` in its `config.toml`, 1 to 500); the [Full history](#full-history) window shows it. Without it the file is left as it is |
| `--hermes-status` | copies [`hermes/herdr-status`](hermes/herdr-status) into Hermes' plugins folder (`%LOCALAPPDATA%\hermes\plugins`, or `~/.hermes/plugins`) and runs `hermes plugins enable herdr-status`. Restart running Hermes sessions to load it |

Files edited by `--keys` and `--claude-hooks` are copied to the same backup folder first. After copying, the installer runs `herdr-app check` on each mod and reports any that fail.

Append `#v0.8.0` to the repository name to install a specific release. There is nothing to clone.

The installer copies:

| From | To |
|---|---|
| `mods/*` (8 mods) | `~/.config/herdr-app/mods/` |
| `layouts/supervisor.json` | `~/.config/herdr-app/layouts/` |
| `templates/*.md` | `%APPDATA%\herdr-core\templates\` on Windows, `~/.config/herdr-core/templates/` elsewhere |
| `hw`, `nagne-session-hook`, `nagne-agent-hook`, `herdr-link` | `~/.local/bin/`. Make sure `~/.local/bin` is on your PATH |
| `providers.example.json` | `~/.config/herdr-nagne/providers.json`, only if you don't have one yet |

It never touches herdr's `settings.json` or an existing `providers.json`, and edits `keys.json` and `~/.claude/settings.json` only when you pass `--keys` or `--claude-hooks`.

### 4. Finish in herdr

1. **Keys** (done by `--keys`): copy the entries in [`keys.snippet.json`](keys.snippet.json) into `~/.config/herdr-app/keys.json` (merge `global` with your existing `global`, and add the `layout:supervisor` section).
2. **Projects folder** (done by `--projects-root`): in `~/.config/herdr-app/layouts/supervisor.json`, find `"mod": "projects"` and set `"root"`. The default is `"~/Projects"`. On Windows, write a path like `"D:\\Code"` with doubled backslashes.
3. **Layout**: press `Ctrl+Shift+L` (`Cmd+Shift+L` on macOS) until the **supervisor** layout shows, or run `herdr-app do layout.switch '{"name":"supervisor"}'`.
4. **Claude Code hooks** (optional, done by `--claude-hooks`): add the hooks in [`claude-hooks.snippet.json`](claude-hooks.snippet.json) to `~/.claude/settings.json`. `nagne-session-hook` is for [Resume after a reboot](#resume-after-a-reboot); `nagne-agent-hook` shows Claude Code's subagents and why an agent waits in the Agents list. Claude Code picks them up without a restart.
5. **Providers**: press `Ctrl+Shift+U` (or the gear next to the usage chips), switch providers on or off, and sign in where needed (see [Providers](#providers)).
6. Optional settings in `~/.config/herdr-app/settings.json`, such as a terminal font (`"font": "D2Coding"`) or where herdr puts worktrees (`"worktrees": { "directory": "D:\\Code\\.worktrees" }`). The Projects list skips dot-folders, so a `.worktrees` folder inside your projects root stays out of it.

### 5. Check it works

- The status bar shows the **Claude** and **Codex** usage chips at the bottom left (`—` means that CLI isn't logged in; hover for the reason).
- `hw` with no arguments lists the templates.
- In a terminal inside herdr, run `hw explore hello "List the top-level folders here"`. The worker column opens on the right with the worker's live screen. The first time Claude opens a new folder, it asks whether you trust it. Answer once in the worker pane.

### Update and uninstall

- **Update**: run the same `npx` line again; it fetches the newest version each time. Files that did not change are left alone, and the ones it replaces go to `~/.herdr-config-backup/<time>/`. It prints what changed, for example `Updated from 0.3.0 to 0.3.1: skills, explore.md`, or `Already up to date`. Your projects folder, `providers.json`, key bindings and hooks are kept. A template or mod you edited in place is replaced like any other changed file (your copy is in the backup); to keep your own template, save it under another name.
- **Uninstall**: switch back to the `main` layout (`Ctrl+Shift+L`), then move these out of `~/.config/herdr-app/`: `mods/workers`, `mods/projects`, `mods/status-plus`, `mods/providers`, `mods/resume`, `mods/skills`, `mods/agent-folders`, `mods/scrollback` and `layouts/supervisor.json`. Then remove the keys you added, and the `nagne-session-hook` and `nagne-agent-hook` entries from `~/.claude/settings.json`. If the window ever looks broken, `Ctrl+Alt+Shift+Esc` resets it to herdr's default layout.

### Troubleshooting

| Symptom | Cause and fix |
|---|---|
| `hc run <template>` says `sh` not found (Windows) | Known herdr-core limit. Use `hw <template> …` instead. |
| `hw` says `no template` | Templates go to `%APPDATA%\herdr-core\templates` on Windows, not `~/.config`. Run the `npx` install again. |
| A usage chip shows `—` | Hover it. `not logged in` means log in to that CLI. `rate limited` means the vendor asked to wait; the chip retries by itself. |
| A worker sits in **blocked** | It is waiting on a prompt, usually the folder trust question. Click its chip and answer in the worker pane. |
| A mod shows an error box | `herdr-app check ~/.config/herdr-app/mods/<name>` prints what is wrong. |
| Something stopped working after herdr updated itself | Run the `npx` line again: it fetches the newest kit and says so when your herdr is not the version the kit was tested with. If it still fails, open an issue with that line. |

## Supervising workers

In a custom template, `command: claude --append-system-prompt "Be brief"` passes `Be brief` as one argument. Single and double quotes group words. Each `${VAR}` is filled once inside its argument. Shell expressions stay literal.

```bash
# from any terminal inside herdr
hw explore api-map   "Map every HTTP route: method, path, handler file:line"
hw explore cart-spec "Compare src/cart.js with docs/spec.md, list each mismatch"

hc wait --children all        # block until every worker finishes its turn
hc read --lines 60 cart-spec  # collect a worker's final summary
```

<img src="docs/worker-column.png" width="520" alt="Worker column showing the api-map worker's route table">

What the `cart-spec` worker reported in that session:

```
src/cart.js breaks spec rules 2 to 5.
 1  src/cart.js:10     Rule 2  coupon subtracted after tax; must come off the subtotal before tax
 2  src/cart.js:9      Rule 3  tax applied to the raw subtotal, not the discounted one
 3  src/cart.js:11     Rule 4  free-shipping check uses the undiscounted subtotal
 4  src/cart.js:9,12   Rule 5  rounding happens mid-calculation; must round once at the end
```

Templates are Markdown files with `command:` (and optionally `provider:`) front matter and a prompt body. They live in `%APPDATA%\herdr-core\templates\` on Windows and `~/.config/herdr-core/templates/` elsewhere. Copy one to make your own. `${NAME}` in `command:` is filled from the environment, and `hw` refuses to start when it is unset.

### How read-only is enforced

herdr does not restrict a worker: `hc run` starts an ordinary terminal process. Each template's `command:` line asks the worker's own CLI to do it, and the prompt's "do not edit" is only a reminder on top.

| Template | What blocks a write | Tested |
|---|---|---|
| `spec-check`, `astra-review` | Codex's `-s read-only` OS sandbox (Seatbelt on macOS, bubblewrap and seccomp on Linux): a write fails with `Operation not permitted` | macOS |
| `explore` | `--tools Read,Grep,Glob` leaves Claude Code with no shell and no edit tool, and `--strict-mcp-config` loads no MCP servers. Plan mode alone is not enough: it stops the edit tools at a prompt, but a shell command such as `touch` runs | macOS |
| `grok-explore` | `--sandbox read-only` (Seatbelt on macOS, Landlock on Linux; no effect on Windows) plus `--disallowed-tools run_terminal_cmd`, so there is no shell on any OS. Grok's plan mode blocks its edit tools but, like Claude's, not the shell | macOS |
| `openrouter-explore` | opencode's `plan` agent denies file edits. Its shell stays under opencode's permission rules, so treat this one as the weakest | not tested |

A worker that stops at a prompt shows as **blocked**. Whoever can type into its pane can answer that prompt: you, or the parent agent through `hc send` and `hc keys`. If you write your own template with a shell in it, give it an OS sandbox.

### Where the results go

A worker is an ordinary herdr-core terminal whose **parent** is the terminal that ran `hw`. Nothing is copied anywhere. The result is the worker's own screen and session:

| Step | How |
|---|---|
| Watch while it runs | the worker column (`workers` mod) shows the chosen worker's live terminal; `hc ls` lists every worker with its status (`working`, `blocked`, `done`, `idle`) |
| Wait for the end of its turn | `hc wait --children all` (or `hc wait <name>`) returns when the workers stop working |
| Collect the answer | `hc read --lines 60 <name>` prints the last screen. The templates tell every worker to end with its summary, so the last screen is the answer |
| Ask a follow-up | `hc send <name> "…"` types into the same session, and the worker keeps its context |
| Keep it as a file | redirect it: `hc read --lines 200 <name> > notes/<name>.md` |
| Clean up | `hc kill <name>` stops it. Its block leaves the column and the chip disappears |

The agent's own transcript is also kept by its CLI as usual (Claude Code under `~/.claude/projects`, Codex under `~/.codex/sessions`, Grok under `~/.grok/sessions`), so a worker session can be resumed later like any other.

## Providers

Open the **Providers window** with `Ctrl+Shift+U` or the gear next to the usage chips. It edits `~/.config/herdr-nagne/providers.json`, and the status bar follows within a second.

- **Switch**: on = a usage chip in the status bar, and `hw` starts that provider's worker templates.
- **Sign in / Sign out**: shows whether each CLI is signed in (Claude also shows its plan). **Sign in** opens a herdr tab running the vendor's own login (`claude auth login`, `codex login`, `grok login`, `opencode auth login openrouter`), and the window notices when it's done. **Sign out** asks for a second click, then runs the CLI's logout. The window never sees a password or token.
- **OpenRouter usage key**: saved to `~/.config/herdr-nagne/openrouter.key`, for the status bar chip only. **Worker model** is saved as `"env": { "OPENROUTER_MODEL": "…" }`, which `hw` uses when the variable isn't set in your shell.
- **Other computers…** opens herdr's Settings › Machines.

The file keeps one provider per line, so it stays easy to edit by hand too:

```json
{
  "claude":     { "enabled": true },
  "codex":      { "enabled": true },
  "grok":       { "enabled": true },
  "openrouter": { "enabled": false, "keyEnv": "OPENROUTER_API_KEY" }
}
```

Add `"color": "#rrggbb"` to a provider to give its dot and bars another color.

| Provider | Status bar | Login it uses | Worker template |
|---|---|---|---|
| Claude | 5-hour and weekly bars, plus a bar per model with its own weekly limit (e.g. `Fable`) | Claude Code's login (`claude`) | `explore` |
| Codex | 5-hour and weekly bars, whichever the account has | Codex CLI's login (`codex login`) | `spec-check`, `astra-review` |
| Grok | the plan's usage when `grok usage` can report it. Otherwise the chip says `/usage`: Grok then shows plan usage only inside grok | Grok CLI's login (`grok login`) | `grok-explore` (`--permission-mode plan`) |
| OpenRouter | the key's credit: a bar and `$ left` when the key has a limit, else `$ used` | status bar: the file named by `keyFile`, else the variable named by `keyEnv`. Workers: opencode's own login (`opencode auth login openrouter`) | `openrouter-explore` (opencode, plan agent), model from `OPENROUTER_MODEL` or the window's Worker model, e.g. `qwen/qwen3-coder` |

Keys are read when needed, never logged, and written only where you put them (the usage key file). On Windows, a variable you set after herdr started is still found, because the mod also reads your stored user variables. Workers don't inherit your shell's variables (herdr-core starts them), so OpenRouter workers rely on opencode's own login, not on `OPENROUTER_API_KEY`.

## Resume after a reboot

Closing the herdr window never stops anything: herdr-core keeps every terminal and agent running, and reopening the window shows them as they were. A reboot, logout or core crash is different. herdr brings back your spaces, tabs and splits, but each pane comes back as a fresh shell in its last folder, because herdr never re-runs a program by itself.

The kit remembers which Claude Code session ran in which pane, and offers to continue them.

1. **Record**: `nagne-session-hook` runs on Claude Code's SessionStart and SessionEnd and appends one line to `~/.config/herdr-nagne/sessions/<core id>/<terminal>.jsonl` (one folder per herdr-core, since two cores both have a `t1s`). Add it once to `~/.claude/settings.json` from [`claude-hooks.snippet.json`](claude-hooks.snippet.json), next to any hooks you already have. It only records sessions inside herdr terminals, and a nested `claude -p` can't overwrite the pane's session.
2. **Find**: status-plus looks for a session that started but never ended, in a pane that still exists, isn't a worker, and now shows a plain shell. It checks on start, when a log changes, and every 30 seconds, and it asks herdr-core directly, so a window that is still connecting can't make a running agent look gone.
3. **Offer**: a **Resume N agents** chip appears at the left of the status bar, with one notification. Clicking it opens a list showing each session's folder, space and start time, with **Show**, **Dismiss** and **Resume**. Not resuming? The chip's **×** dismisses them all and hides it.
4. **Resume**: checks the pane again, then types `claude --resume <session>` into it. If the pane is in another folder, it changes to the session's folder first. Nothing resumes without a click, so no usage is spent behind your back.

Claude Code only, for now. Codex has no SessionEnd hook and asks you to trust each new hook, and Grok reads Claude's hooks (the script ignores Grok's sessions). Only panes on this computer are covered.

## Other computers over Tailscale

With [Tailscale](https://tailscale.com) on your computers (same account), herdr on one can run and show agents on another. `herdr-link`, installed with the kit, connects them **without an ssh server**: no Remote Login on macOS, no OpenSSH Server on Windows, no keys or passwords, only a code that one computer prints and the other is given once.

1. **On the computer you want to reach** (say the Mac at home): `herdr-link on` (Git Bash on Windows). It prints the line for step 2, with that computer's code in it. Send the line to yourself; whoever has it can use the terminals there.
2. **On the computer you sit at** (say the PC at the office): paste that line with a name of your choice, `herdr-link add <name> <tailscale-name> <code>`, for example `herdr-link add home my-mac 3fK…`. It asks the other computer first and adds it to herdr only when it is let in. One direction is enough: the computer you sit at needs no `herdr-link on`, and nothing can reach it.
3. **Use it**: in herdr, open a new space on that machine and click through its terminals like local ones, or run `hc run --on office -- claude`. Its terminals are addressed as `office/t7`, so `hc read office/t7` works like a local one.

`herdr-link status` shows what is on here. `herdr-link off` undoes `on` and throws the code away, so computers that had it are no longer let in; the next `on` makes a new one. `hc machine ls` lists the machines you added and `hc machine rm <name>` forgets one.

**How it works, and who gets in**

- `on` starts a small bridge that listens on `127.0.0.1:47711` only (so the OS firewall has nothing to ask), keeps it running after a restart (a LaunchAgent on macOS, a Startup item on Windows), and adds a `tailscale serve` rule: Tailscale itself accepts connections to port 47710 on this computer's tailnet address and hands them to the bridge. Nothing listens on your home or office network.
- For each connection the bridge asks Tailscale who is calling (`tailscale whois`). It lets in only devices signed in as **the same Tailscale user** as this computer, and refuses tagged devices (servers), shared-in devices and anything it can't identify. The caller must then give **this computer's code**. Only after both does it run `herdr-core connect` for that connection, the same thing herdr runs over ssh.
- So a device needs both your Tailscale account and the code to drive the terminals of a computer where `herdr-link` is on. The code is kept in `~/.config/herdr-nagne/link.json` on both computers, readable by you only, and travels inside Tailscale's encryption.
- `add` saves the machine in herdr as a `--via` command (`node ~/.local/bin/herdr-link dial <host>`), the hook herdr-core offers for reaching a machine without ssh. The other computer's address comes from Tailscale's own device list, so its name need not resolve in this computer's DNS.
- The bridge starts when you log in to that computer. After a restart nobody has logged in to, or while it sleeps, it cannot be reached: let a computer you reach from afar log in by itself and stay awake.

Both ends need the same kit version (0.6.0 changed what they say to each other). Tested on Windows as the calling side, and with both ends on one Windows computer; the macOS side of this version (LaunchAgent, `tailscale serve`) is the earlier code, tested on macOS before the code was added.

**Phone**: herdr's phone app connects to each computer by ssh only, so `herdr-link` does not cover it. To use the phone app, that computer needs an ssh server reachable over Tailscale (macOS: Remote Login; Linux: sshd or Tailscale SSH).

## Keys

| Key | Action |
|---|---|
| `Ctrl+Shift+A` | Show or hide the worker column (supervisor layout) |
| `Ctrl+Shift+U` | Open the Providers window |
| `Ctrl+Shift+Y` | Full history of the focused terminal |
| `Ctrl+Shift+J` | Open the Skills panel to the right |
| `Ctrl+Shift+H` | Open the History tab (needs the optional history mod) |
| `Ctrl+Shift+L` (`Cmd+Shift+L` on macOS) | Cycle layouts |
| `Ctrl+Alt+Shift+Esc` | herdr's escape hatch: reset to the default layout |

## Windows notes (the things that cost an afternoon)

- `hc run <template>` fails on Windows because herdr-core spawns `sh`. **`hw` reads the template itself** and calls `hc run` with the command directly.
- herdr-core reads templates from `%APPDATA%\herdr-core\templates`, not `~/.config`.
- npm's `codex.cmd` shim rejects arguments that contain line breaks. `hw` flattens the prompt to one line.
- A Codex worker in the read-only sandbox can't open the `hc` pipe, so it can't `hc send` its result. Workers end with a final summary and the parent collects it with `hc wait` + `hc read`.
- herdr removes a terminal block from the layout when its terminal ends. The `workers` mod recreates the block it pins.
- herdr starts a mod only once its block has shown, and remembers a hidden column across restarts. A mod inside the hidden worker column would never start, so the copy in the status bar (`"toggle": true`) is the one that opens and closes the column.
- PowerShell and cmd can't run the extensionless `hw` and `herdr-link` (Codex on Windows runs its commands in PowerShell), so the installer writes `hw.cmd` (through Git for Windows' `bash.exe`) and `herdr-link.cmd` beside them.
- Inside Codex's Windows sandbox `hc` is denied the herdr-core pipe (`os error 5`), so a Codex supervisor starts no worker. Install with `--codex-rules`.
- When adding a mod by hand, write `mod.json` **before** `main.js`. Otherwise herdr docks a copy into the shown layout.

## Optional: session history panel

The History button and `Ctrl+Shift+H` open [plutotw/herdr-main-usage](https://github.com/plutotw/herdr-main-usage)'s `history` mod, which lists past Claude and Codex sessions and resumes them. **It is not bundled here because that repository has no license.** Install it from upstream; the button appears once `mods/history` exists. On Windows these changes made it work:

- run the indexer as `python -X utf8 history.py` (not `python3`, which is the Store stub) with a longer timeout; the first index of a few GB of transcripts takes about 2 minutes;
- compare folders case-insensitively with `\` normalized to `/`, because Windows paths arrive as `D:\x`, `d:\x` or `D:/x`;
- resume Codex with `codex --no-daemon resume <id>`.

## Network and privacy

- **status-plus** calls only the usage endpoints of the providers you switched on:
  - `api.anthropic.com/api/oauth/usage` and `chatgpt.com/backend-api/wham/usage`, with the login each CLI already keeps (`~/.claude/.credentials.json` or the macOS keychain, and `~/.codex/auth.json`);
  - `openrouter.ai/api/v1/key`, with your key.

  Each credential goes only to its own vendor. For Grok it runs the local `grok usage --json`. Tokens and keys are never stored or logged. The last good answer is cached in herdr's shared state, and a 429 is respected for as long as the server asks.
- **providers** runs only local commands: each CLI's status, login and logout (`claude auth status`, `codex login status`, `opencode auth list`) and reads whether `~/.grok/auth.json` holds a login. It sends nothing itself; what a CLI's login does is up to that CLI.
- **nagne-agent-hook** stays on this computer too. It writes `~/.config/herdr-nagne/agents/<core id>/<terminal>.jsonl`, readable by you only: a subagent's type and Claude's short description of its task, and what an agent waits on by name (a tool with the program, file name or site it names, a question's header, an MCP server's name). A command's arguments, a file's folder and content, a URL's path and a question's text are never written. A turn's end rewrites the file to what still runs, and a session's start or end empties it.
- **nagne-session-hook** and **resume** stay on this computer: session ids, folders and times in `~/.config/herdr-nagne/sessions/`, and `hc ls` / `hc get` / `hc send`. Nothing is sent anywhere.
- **scrollback** runs `hc read` and writes only `history_mb` in herdr-core's `config.toml`, when you press Save.
- **projects** lists folder names: PowerShell on Windows, `ls` elsewhere. **skills** reads skill folders and runs `hc send --if idle`. **agent-folders** runs `hc label` and reads the agent hook's files. **workers** uses herdr commands only. None of them use the network.

## Keeping your own copy in sync

From a Git checkout, run `bash scripts/export.sh --dry-run` to list changes, then `bash scripts/export.sh` to copy them. It reads only tracked kit files in the configured mods, layouts, templates and launcher scripts. Copy new files into the checkout yourself. A missing source or a conflicting local edit stops the export before writing. Export resets the Projects root to `~/Projects` and removes the active worker pin. Review `git diff` for local details before committing.

## Contributing

Bug reports, ideas and pull requests are welcome. [CONTRIBUTING.md](CONTRIBUTING.md) says how to run the kit from a checkout and test a change, and [good first issues](docs/good-first-issues.md) lists small places to start.

## Credits and license

- [herdr-app](https://github.com/herdrdev/herdr-app) (Apache-2.0). The `supervisor` layout is a clone of its `main` layout, and `status-plus` is a clone of its `workspace-status` mod.
- [kiote/pi-setup](https://github.com/kiote/pi-setup) (MIT, with Apache-2.0 parts from herdr-app) for `agent-folders`. Its NOTICE and licenses are kept in the mod folder.
- [Lucide](https://lucide.dev) icons (ISC), see [LICENSE-Lucide.txt](LICENSE-Lucide.txt).
- The usage-bar look follows Orca's status bar. The usage endpoints were first seen in plutotw/herdr-main-usage and [jotafurtado/herdr-quota](https://github.com/jotafurtado/herdr-quota). The fetch code here is written independently.

Everything else is © 2026 the herdr-nagne-custom contributors, under the [Apache License 2.0](LICENSE). See [NOTICE](NOTICE).
