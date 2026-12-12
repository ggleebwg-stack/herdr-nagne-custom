#!/usr/bin/env bash
# GitHub-hosted Ubuntu only. xvfb-run supplies a private X server.
set -euo pipefail
[[ ${GITHUB_ACTIONS:-} == true && ${RUNNER_ENVIRONMENT:-} == github-hosted && -n ${DISPLAY:-} ]] || exit 2
root=$(mktemp -d /tmp/hn-linux.XXXXXX)
export HOME="$root" HERDR_APP_HOME="$root/.config/herdr-app" HC_SESSION="kit${root##*.}"
export XDG_CONFIG_HOME="$root/.config" XDG_DATA_HOME="$root/data" XDG_CACHE_HOME="$root/cache"
export XDG_STATE_HOME="$root/state" XDG_RUNTIME_DIR="$root/runtime"
export PATH="$HOME/.local/bin:$PATH" HERDR_APP_NO_UPDATE=1 HERDR_APP_NO_SOUND=1 DO_NOT_TRACK=1
mkdir -p -m 700 "$XDG_RUNTIME_DIR" "$HOME/.local/bin" "$HOME/Projects"
openbox >"$root/openbox.log" 2>&1 &
wm=$!
finish() {
  rc=$?
  if (( rc != 0 )); then
    tail -60 "$root/app.log" || true
    herdr-app status || true
    hc ls || true
  fi
  herdr-app do window.close >/dev/null 2>&1 || true
  hc server stop >/dev/null 2>&1 || true
  kill "$wm" 2>/dev/null || true
}
trap finish EXIT
# Use the real explore template and real hc. No provider login or model call.
cat >"$HOME/.local/bin/claude" <<'WORKER'
#!/usr/bin/env bash
[[ ${!#} == *"Task: Linux smoke" ]] || exit 1
echo "kit-worker-ready"
exec sleep 90
WORKER
chmod +x "$HOME/.local/bin/claude"
node bin/install.js --keys
# Test the optional key snippet only in this disposable profile.
jq -s '.[0] * .[1]' "$HERDR_APP_HOME/keys.json" keys.agent-navigation.json >"$root/keys.json"
mv "$root/keys.json" "$HERDR_APP_HOME/keys.json"
echo '{"frame.welcomed":"skipped"}' >"$HERDR_APP_HOME/shared.json"
node scripts/compat-check.js
node scripts/test-agent-hook.js
herdr-app >"$root/app.log" 2>&1 &
await_state() {
  for ((i=0; i<80; i++)); do
    if "$@" 2>/dev/null; then return 0; fi
    sleep 0.25
  done
  echo "Timed out waiting for $*" >&2
  return 1
}
ready() { herdr-app status >/dev/null; }
await_state ready
herdr-app do layout.switch '{"name":"supervisor"}'
herdr-app do space.new '{"name":"Linux","argv":["bash","-c","hw explore kit-worker \"Linux smoke\" && exec sleep 90"]}'
watch="$HERDR_APP_HOME/layouts/supervisor.json"
pinned() {
  local terminal
  terminal=$(jq -er '.. | objects | select(.id=="watch" and .hidden!=true) | .children[] | select(.id=="watch-agent") | .content.terminal' "$watch") || return 1
  hc read --lines 10 "$terminal" | grep -Fq kit-worker-ready
}
hidden() { jq -e '.. | objects | select(.id=="watch" and .hidden==true) | all(.children[]; .id!="watch-agent")' "$watch" >/dev/null; }
await_state pinned
herdr-app status | jq -e '.layout=="supervisor" and .errors==[]'
herdr-app shot "$root/supervisor.png"
test -s "$root/supervisor.png"
hc kill kit-worker
await_state hidden
echo "Supervisor pinned the explore worker, then removed it and closed the column."

# Only this private Xvfb display receives input. Three live agents make
# forward and backward moves distinguishable, regardless of sort mode.
agent_space() {
  local args
  args=$(jq -nc --arg name "$1" --arg script "$PWD/scripts/demo/demo-agent" \
    '{name:$name,argv:["bash",$script,"claude","working","-",$name]}')
  herdr-app do space.new "$args" | jq -er .terminal
}
all_working() {
  herdr-app ls | jq -e '[.spaces[].tabs[].terminals[] | select(.status=="working")] | length==3' >/dev/null
}
on_agent() { herdr-app status | jq -e --arg id "$1" '.agent==$id and .errors==[]' >/dev/null; }
first=$(agent_space Alpha)
agent_space Beta >/dev/null
agent_space Gamma >/dev/null
await_state all_working
herdr-app do agent.focus "$(jq -nc --arg id "$first" '{terminal:$id}')"
await_state on_agent "$first"
herdr-app do agent.next
second=$(herdr-app status | jq -er .agent)
[[ "$second" != "$first" ]]
herdr-app do agent.prev
await_state on_agent "$first"
# Confirm the mod commands themselves as well as the actual bindings.
herdr-app do agent-folders.next
await_state on_agent "$second"
herdr-app do agent-folders.prev
await_state on_agent "$first"
xdotool key --clearmodifiers alt+Down
await_state on_agent "$second"
xdotool key --clearmodifiers alt+Up
await_state on_agent "$first"
echo "Supervisor navigation keys followed the published agent order in both directions."
