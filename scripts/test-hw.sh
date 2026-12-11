#!/usr/bin/env bash
# Tests for hw's quote-aware command splitting (issue #5).
# Runs hw against a fake hc binary: no herdr-core needed.
# Usage: bash scripts/test-hw.sh
set -euo pipefail

SCRIPT_DIR=$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)
REPO_ROOT=$(cd "$SCRIPT_DIR/.." && pwd)
HW="$REPO_ROOT/hw"

TMP=$(mktemp -d)
trap 'rm -rf "$TMP"' EXIT

FAKE_HOME="$TMP/home"
FAKE_BIN="$TMP/bin"
TPL_DIR="$FAKE_HOME/.config/herdr-core/templates"
WORK_CWD="$TMP/work"
mkdir -p "$FAKE_BIN" "$TPL_DIR" "$WORK_CWD"

cat >"$FAKE_BIN/hc" <<'EOF'
#!/usr/bin/env bash
for arg in "$@"; do
  printf 'ARG:%s\n' "$arg"
done
EOF
chmod +x "$FAKE_BIN/hc"

write_tpl() {
  local name="$1" cmd="$2"
  printf -- '---\nname: %s\ncommand: %s\n---\nTest body.\n' "$name" "$cmd" >"$TPL_DIR/$name.md"
}

run_hw() {
  HOME="$FAKE_HOME" PATH="$FAKE_BIN:$PATH" APPDATA="" HERDR_NAGNE_PROVIDERS="" \
    bash "$HW" "$@"
}

# Recompute the prompt exactly the way hw builds it, for a template file.
prompt_for() {
  local tpl="$1" task="$2"
  local body
  body=$(awk '/^---$/{n++; next} n>=2' "$TPL_DIR/$tpl.md")
  printf '%s\n\nTask: %s' "$body" "$task" | tr '\r\n' '  ' | tr -s ' '
}

assert_args() {
  local check="$1" tpl="$2" worker="$3" task="$4"
  shift 4
  local out_file="$TMP/out"
  if ! run_hw "$tpl" "$worker" "$task" "$WORK_CWD" >"$out_file"; then
    echo "FAIL $check: hw exited non-zero" >&2
    exit 1
  fi
  local actual=() line
  while IFS= read -r line; do
    actual+=("$line")
  done <"$out_file"

  local expected=("$@")
  if [ "${#actual[@]}" -ne "${#expected[@]}" ]; then
    echo "FAIL $check: expected ${#expected[@]} args, got ${#actual[@]}" >&2
    printf '  expected: ARG:%s\n' "${expected[@]}" >&2
    printf '  actual:   %s\n' "${actual[@]}" >&2
    exit 1
  fi
  local i
  for ((i = 0; i < ${#expected[@]}; i++)); do
    if [ "${actual[$i]}" != "ARG:${expected[$i]}" ]; then
      echo "FAIL $check: arg[$i] expected 'ARG:${expected[$i]}', got '${actual[$i]}'" >&2
      exit 1
    fi
  done
  echo "ok $check"
}

assert_unbalanced() {
  local check="$1" tpl="$2"
  local err_file="$TMP/err" rc=0
  run_hw "$tpl" "w-bad" "do thing" "$WORK_CWD" >/dev/null 2>"$err_file" || rc=$?
  if [ "$rc" -ne 6 ]; then
    echo "FAIL $check: expected exit 6, got $rc" >&2
    exit 1
  fi
  if ! grep -Fq "unbalanced quote in template command" "$err_file"; then
    echo "FAIL $check: unexpected stderr: $(cat "$err_file")" >&2
    exit 1
  fi
  echo "ok $check"
}

# The issue's example: a double-quoted argument must arrive as one word, quotes stripped.
write_tpl quoted-claude 'claude --append-system-prompt "Be brief"'
assert_args quoted-claude quoted-claude w1 "do thing" \
  run --bg --json --name w1 --cwd "$WORK_CWD" -- \
  claude --append-system-prompt "Be brief" "Test body. Task: do thing"

# A shipped-style unquoted command must split exactly as before.
write_tpl shipped-codex 'codex --no-daemon -m gpt-6-astra -s read-only'
assert_args shipped-codex shipped-codex w2 "do thing" \
  run --bg --json --name w2 --cwd "$WORK_CWD" -- \
  codex --no-daemon -m gpt-6-astra -s read-only "Test body. Task: do thing"

# Single quotes group literally (double quotes inside stay).
write_tpl single-quotes $'claude --msg \'Stay "brief" \\n\''
assert_args single-quotes single-quotes w3 "do thing" \
  run --bg --json --name w3 --cwd "$WORK_CWD" -- \
  claude --msg 'Stay "brief" \n' "Test body. Task: do thing"

# Escapes inside double quotes: \" -> ", \\ -> \; other backslashes stay literal.
write_tpl dquote-escapes 'claude --msg "say \"hi\" \\ keep\n"'
assert_args dquote-escapes dquote-escapes w4 "do thing" \
  run --bg --json --name w4 --cwd "$WORK_CWD" -- \
  claude --msg 'say "hi" \ keep\n' "Test body. Task: do thing"

# Backslash outside quotes escapes whitespace and quotes.
write_tpl unquoted-backslash 'claude --msg hello\ world \"lit\"'
assert_args unquoted-backslash unquoted-backslash w5 "do thing" \
  run --bg --json --name w5 --cwd "$WORK_CWD" -- \
  claude --msg "hello world" '"lit"' "Test body. Task: do thing"

# Empty quoted strings produce one empty argument each.
write_tpl empty-quoted "claude --prefix \"\" --suffix ''"
assert_args empty-quoted empty-quoted w6 "do thing" \
  run --bg --json --name w6 --cwd "$WORK_CWD" -- \
  claude --prefix "" --suffix "" "Test body. Task: do thing"

# Tabs separate words too, including inside a quoted argument.
write_tpl tabs-sep $'claude\t--flag\t"a\tb"'
assert_args tabs-sep tabs-sep w7 "do thing" \
  run --bg --json --name w7 --cwd "$WORK_CWD" -- \
  claude --flag $'a\tb' "Test body. Task: do thing"

# Unterminated quotes are refused with exit 6.
write_tpl unbalanced-dquote 'claude --msg "unterminated'
assert_unbalanced unbalanced-dquote unbalanced-dquote

write_tpl unbalanced-squote "claude --msg 'unterminated"
assert_unbalanced unbalanced-squote unbalanced-squote

# Every shipped template still splits into the expected words.
cp "$REPO_ROOT/templates/"*.md "$TPL_DIR/"
assert_args shipped-explore explore w8 "do thing" \
  run --bg --json --name w8 --cwd "$WORK_CWD" -- \
  claude --model haiku --permission-mode plan --tools Read,Grep,Glob --strict-mcp-config "$(prompt_for explore "do thing")"
assert_args shipped-grok grok-explore w9 "do thing" \
  run --bg --json --name w9 --cwd "$WORK_CWD" -- \
  grok --permission-mode plan --no-subagents --sandbox read-only --disallowed-tools run_terminal_cmd "$(prompt_for grok-explore "do thing")"
assert_args shipped-astra astra-review w10 "do thing" \
  run --bg --json --name w10 --cwd "$WORK_CWD" -- \
  codex --no-daemon -m gpt-6-astra -s read-only "$(prompt_for astra-review "do thing")"
assert_args shipped-spec spec-check w11 "do thing" \
  run --bg --json --name w11 --cwd "$WORK_CWD" -- \
  codex --no-daemon -s read-only "$(prompt_for spec-check "do thing")"

write_tpl win-path 'C:\tools\worker.exe --root \\server\share\repo'
assert_args win-path win-path w12 "do thing" \
  run --bg --json --name w12 --cwd "$WORK_CWD" -- \
  'C:\tools\worker.exe' --root '\\server\share\repo' "Test body. Task: do thing"

export OPENROUTER_MODEL='qwen/qwen3-coder'
assert_args shipped-openrouter openrouter-explore w13 "do thing" \
  run --bg --json --name w13 --cwd "$WORK_CWD" -- \
  opencode run --agent plan -m openrouter/qwen/qwen3-coder "$(prompt_for openrouter-explore "do thing")"

export HW_TEST_VALUE='A "B" ${HW_TEST_VALUE} & $(echo bad)'
write_tpl literal 'tool "${HW_TEST_VALUE}" --pair=${OPENROUTER_MODEL}/${HW_TEST_VALUE} *.txt'
assert_args literal literal w14 "do thing" \
  run --bg --json --name w14 --cwd "$WORK_CWD" -- \
  tool "$HW_TEST_VALUE" "--pair=$OPENROUTER_MODEL/$HW_TEST_VALUE" '*.txt' "Test body. Task: do thing"

write_tpl no-program '"" --flag'
rc=0
run_hw no-program w15 "do thing" "$WORK_CWD" >"$TMP/out" 2>"$TMP/err" || rc=$?
[[ $rc == 6 && ! -s "$TMP/out" ]] || { echo "FAIL no-program" >&2; exit 1; }
echo "ok no-program"
echo "all hw tests passed"
