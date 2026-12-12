# herdr-nagne-custom

**에이전트 하나를 돌리면서, 그 하위 에이전트들이 일하는 모습을 옆에서 본다.**
[herdr](https://github.com/herdrdev/herdr-app)를 Claude Code·Codex·Grok·Hermes·OpenRouter 에이전트 감독용 화면으로 바꾸는 레이아웃 하나, mod 여덟 개, 작은 실행기입니다. 이 컴퓨터뿐 아니라 Tailscale로 연결한 다른 컴퓨터의 에이전트도 다룹니다. Windows에서 매일 쓰며 만들었습니다. macOS 경로도 넣었지만 덜 검증됐습니다.

[English README](README.md) · [프로젝트 지도](MAP.ko.md): 파일 구성, 설치 위치, 연결 구조 · [Releases](https://github.com/nagne-labs/herdr-nagne-custom/releases): 버전별 변경 내역

![supervisor 레이아웃: 왼쪽은 워커 두 개를 띄운 에이전트, 오른쪽은 실시간 워커 칸, 왼쪽 아래는 상태별 Agents 목록, 맨 아래는 프로바이더별 사용량이 있는 상태바](docs/supervisor.png)

*데모 프로젝트입니다. 화면의 에이전트와 워커는 Claude Code·Codex·Hermes와 같은 방식으로 herdr에 상태를 알리는 대역이라, 실제 세션이나 계정은 보이지 않습니다.*

[갤러리](https://github.com/nagne-labs/herdr-gallery)에서 Supervisor 레이아웃을 살펴보거나 [Full History](https://github.com/nagne-labs/herdr-gallery/tree/main/full-history)와 [Worker Watch](https://github.com/nagne-labs/herdr-gallery/tree/main/worker-watch)를 따로 설치할 수 있습니다.

## 설치와 업데이트

[herdr](https://herdr.dev)와 [Node.js](https://nodejs.org)가 있으면, 아무 터미널에서:

```
npx github:nagne-labs/herdr-nagne-custom
```

설치 후 herdr에서 `Ctrl+Shift+L`(macOS는 `Cmd+Shift+L`)을 눌러 **supervisor** 레이아웃으로 바꾸면 끝입니다.

업데이트는 같은 명령을 다시 실행하면 됩니다. 최신 버전을 받아 와서 바뀐 파일만 교체하고, `Updated from 0.3.0 to 0.3.1: skills, explore.md`나 `Already up to date`처럼 결과를 알려 줍니다. 프로젝트 폴더, `providers.json`, 단축키, 훅은 유지되고, 교체된 파일은 `~/.herdr-config-backup/<시각>/`으로 옮겨 둡니다. 무엇이 바뀔지 먼저 보려면 `--dry-run`을 붙이세요. 옵션과 수동 설정은 아래 [설치](#설치)에 있습니다.

버전별 변경 내역은 [Releases](https://github.com/nagne-labs/herdr-nagne-custom/releases)에 있습니다.

---

## 기능

### 워커 칸

`supervisor` 레이아웃은 herdr 기본 레이아웃 오른쪽에 **하위 에이전트**(워커) 칸을 더한 것입니다. 현재 스페이스의 에이전트가 띄운 워커를 모든 탭에서 모아 보여 줍니다. 첫 워커가 뜨면 열리고 마지막 워커가 끝나면 닫힙니다. 스페이스를 옮겼다가 돌아오면 마지막으로 선택한 워커가 아직 실행 중일 때 그 화면으로 돌아갑니다. 부모 터미널의 탭을 찾을 수 없는 워커는 어느 스페이스에서든 확인하고 종료할 수 있습니다. `workers` mod가 칸 위쪽에 실행 중인 워커마다 칩을 붙입니다. 칩을 누르면 그 워커 화면이 아래에 실시간으로 보이고, 칩마다 미리보기와 종료 버튼이 있습니다. 상태바 오른쪽 끝의 **Workers N**이나 `Ctrl+Shift+A`로 칸을 열고 닫습니다. 워커는 [`hw`](#워커-감독)로 띄웁니다.

### 한눈에 보이는 에이전트 상태

<img src="docs/agent-states.png" width="268" alt="Agents 목록: 확인이 필요한 Hermes 에이전트, 끝난 Codex 에이전트, 워커 두 개를 거느리고 작업 중인 Claude 에이전트, 흐리게 표시된 휴면 Claude 에이전트">

`agent-folders` mod는 Agents 목록을 색깔 폴더로 묶습니다. 끌어다 놓기와 규칙을 지원합니다. 상태가 한눈에 구분됩니다. **Needs you**(확인 필요), **Done**(끝났는데 아직 안 봄), **Working**(작업 중), 흐리게 표시된 휴면 에이전트로 나뉘고, 제목 옆에 개수가 나옵니다. 워커는 자기를 띄운 에이전트 아래에 보입니다.

**Claude Code가 자기 안에서 돌리는 서브에이전트**(Agent 도구)도 그 아래에 보입니다. 터미널이 없어서 herdr는 볼 수 없는데, 키트의 Claude Code 훅이 알려 줍니다. 종류, Claude가 붙인 짧은 작업 설명, 실행 시간이 한 줄로 나오고 끝나면 사라집니다. **확인이 필요한** 에이전트 아래에는 열어 보기 전에 이유가 한 줄로 나옵니다. `Permission · Bash: npm`, `Question · Database`, `Plan to approve` 같은 식입니다. 이름만 남기고 명령의 인자나 질문 내용은 남기지 않습니다. 훅은 `--claude-hooks`로 설치합니다.

<img src="docs/agent-subagents.png" width="268" alt="Agents 목록: 확인이 필요한 Claude 에이전트 아래에 Permission · Bash: npm 한 줄, 작업 중인 Claude 에이전트 아래에 서브에이전트 두 줄(Explore · Sync code, Plan · Offline cache)">

**Hermes**도 잡힙니다. [Hermes Agent](https://github.com/NousResearch/hermes-agent)는 자기 상태를 herdr에 알려주지 않아서, kit에 Hermes 플러그인 `herdr-status`를 넣었습니다. 작업 중·확인 필요(승인이나 질문)·완료를 알려 줍니다. `--hermes-status`로 설치합니다.

### 연결할 수 없는 기기를 건너뛰며 이동하기

Supervisor에서 Agents 목록이 보일 때 `agent-folders.next`와 `agent-folders.prev`는 고정 및 폴더 순서대로 이동합니다. Herdr가 `unavailable`로 표시한 원격 기기만 건너뛰고 다시 연결되면 다음 이동부터 포함합니다. 현재 기기의 연결이 끊겨도 그 위치에서 이어서 이동합니다. 이동할 대상이 없으면 현재 화면을 유지합니다.

원하는 경우 [단축키 예시](keys.agent-navigation.json)의 두 항목을 `~/.config/herdr-app/keys.json`의 `layout:supervisor`에 합치세요. Alt+↓와 Alt+↑를 쓰며 macOS에서는 키 이름을 `cmd-]`와 `cmd-[`로 바꿀 수 있습니다. `--keys`는 이 예시를 적용하지 않습니다. 기본 `agent.next`·`agent.prev`, 번호 선택과 직접 선택은 그대로입니다.

### 상태바: 사용량, Resume, Workers

![상태바: ×가 달린 Resume 칸, Claude·Codex 사용량 막대, Workers 2 토글](docs/status-bar.png)

`status-plus` mod가 **프로바이더별 사용량 칸**을 더합니다. 칸은 프로바이더 대표색 점(Claude 클레이, Codex 초록, Grok 검정·다크 테마에서는 흰색, OpenRouter 남색), 이름, 그리고 한도별 이름·막대·사용률로 이루어집니다. Claude·Codex는 5시간·주간 한도(Claude는 Fable처럼 주간 한도가 따로 있는 모델마다 하나 더, 막대는 그 모델 색), OpenRouter는 키 잔액, Grok은 CLI가 알려주는 값을 보여줍니다. Codex 한도는 창의 길이로 이름을 붙이므로, 주간 한도만 있는 계정은 주간 막대 하나만 나옵니다. 막대는 프로바이더 대표색이고 80% 이상이면 노랑, 90% 이상이면 빨강이 되며, 90%부터는 숫자도 굵어집니다. 각 칸의 맨 끝에는 주간 한도가 초기화될 때까지 남은 시간이 `(4d 21h)`처럼 보입니다. 숫자와 남은 시간은 터미널 글꼴(herdr `settings.json`의 `"font"`)로 나와서, 값이 바뀌어도 자리 폭이 그대로입니다. 칸에 마우스를 올리면 사용 속도가 나옵니다. 창마다 시간이 얼마나 지났는지, 초기화 전에 바닥난다면 언제인지입니다. 글자는 컴퓨터 표시 언어를 따릅니다(한국어, 영어). 사용량은 5분마다 다시 조회하고, CLI 로그인 계정이 바뀌거나 한도가 초기화되면 30초 안에 다시 조회합니다. **Resume N agents** 칸은 재부팅 뒤에 나타나고([아래](#재부팅-뒤-이어가기)), **×**를 누르면 전부 넘기고 숨깁니다.

### Providers 창

![Providers 창](docs/providers.png)

`Ctrl+Shift+U` 또는 상태바 톱니 버튼. Claude·Codex·Grok·OpenRouter를 켜고 끄고, 각 CLI의 로그인 상태를 보고, **로그인·로그아웃**합니다(로그인은 각 회사 CLI가 herdr 탭에서 진행). OpenRouter 사용량 키와 워커 모델도 여기서 정합니다. 자세히: [프로바이더](#프로바이더).

### 재부팅 뒤 이어가기

![Resume agents](docs/resume.png)

재부팅·로그아웃·core 비정상 종료 뒤에는 칸마다 빈 셸로 돌아옵니다. kit가 어느 칸에서 어떤 Claude Code 세션이 돌았는지 기억해 두었다가, 클릭 한 번으로 이어가게 해 줍니다. 자세히: [재부팅 뒤 이어가기](#재부팅-뒤-이어가기).

### 전체 기록

![전체 기록 창: 50,001줄짜리 빌드 로그와 줄 번호, 찾기 칸, 아래쪽의 터미널별 기록 설정](docs/full-history.png)

터미널 칸은 최대 10,000줄까지만 거슬러 올라가고(herdr-app에 고정된 한도), 창을 다시 열면 약 2,000줄만 남습니다. herdr-core는 터미널 기록을 따로 보관하는데, `scrollback` mod가 그 전부를 보여 줍니다. 포커스한 터미널은 `Ctrl+Shift+Y`, 에이전트는 오른쪽 클릭 메뉴의 **Full history**로 엽니다. 스크롤, 찾기, 선택, 복사가 되고, 가장 최근 출력에서 열립니다.

herdr-core가 터미널마다 얼마나 보관할지는 그 창 아래쪽(**Keep per terminal … MB**)에서 정하거나, 설치할 때 `--history-mb <MB>`로 정하거나, herdr-core의 설정 파일에 직접 씁니다. `%APPDATA%\herdr-core\config.toml`(macOS·Linux는 `~/.config/herdr-core/config.toml`)에 `history_mb = 40`처럼 적습니다. 기본은 약 5MB(약 3,000줄)이고, 1MB가 대략 600~1,000줄입니다. 바꾼 뒤 새로 시작하는 터미널부터 적용됩니다. 칸 자체의 10,000줄 한도는 herdr-app 밖에서 바꿀 수 없습니다.

### 프로젝트 목록

<img src="docs/projects-missing.png" width="268" alt="Projects 목록이 폴더를 찾지 못했다고 알리고, 폴더를 정하는 명령을 보여 줌">

`projects` mod는 왼쪽에 프로젝트 폴더 목록을 최근 수정 순으로 보여줍니다. 클릭하면 그 폴더에서 작업 중인 Space로 가고, 없으면 새로 엽니다. ×로 목록에서 숨길 수 있고, 디스크의 폴더는 건드리지 않습니다. 숨긴 폴더를 다시 보려면 **숨김 N**(영어 환경에서는 **Hidden N**)을 누르세요. 정해 둔 폴더가 없으면(새 컴퓨터 등) 그렇다고 알리고 폴더를 정하는 명령을 보여 줍니다.

### 그 밖의 구성

| 구성 | 하는 일 |
|---|---|
| **`hw` + 워커 템플릿** | `hw <템플릿> <이름> "<작업>"`으로 백그라운드 워커를 띄웁니다. `explore`(Claude Haiku), `grok-explore`(Grok), `openrouter-explore`(opencode로 OpenRouter 모델), `spec-check`·`astra-review`(Codex)이고 모두 읽기 전용입니다([지켜지는 방식](#읽기-전용은-어떻게-지켜지나)). `providers.json`에서 꺼 둔 프로바이더는 실행하지 않습니다. |
| **`skills` mod** | Claude Code 스킬(개인·프로젝트·플러그인)을 보여주고, `/스킬 인자`를 **대기 중인 에이전트에게만** 보냅니다. `Ctrl+Shift+J`. |
| **Codex 규칙** | **Codex가 감독**일 때도 워커를 띄울 수 있게 합니다. Codex 샌드박스는 herdr-core에 닿지 못하는데, [`codex.rules`](codex.rules)가 `hw`와 `hc ls`/`get`/`wait`/`read`만 샌드박스 밖에서 돌게 합니다. `--codex-rules`로 설치합니다. |
| **`herdr-link`** | **Tailscale**로 컴퓨터끼리 ssh 서버 없이 연결해, 이 창에서 다른 컴퓨터의 에이전트를 띄우고 봅니다([방법](#tailscale로-다른-컴퓨터-연결)). |

## 설치

### 1. herdr 설치

1. **[herdr.dev](https://herdr.dev)**에서 운영체제에 맞는 설치 파일을 받아 실행합니다. 앱이 **herdr-core**(`hc`)도 함께 설치하고, 이후 업데이트도 알아서 합니다.
2. **새** 터미널을 열고 두 프로그램이 잡히는지 확인합니다.
   ```bash
   herdr-app --version   # 0.1.20에서 검증
   hc --version          # 0.1.23에서 검증
   ```

[Ubuntu 24.04 가상 데스크톱 검사](https://github.com/nagne-labs/herdr-nagne-custom/actions/runs/48900449029)에서 herdr-app 0.1.21과 hc 0.1.23으로 설치와 호환성을 확인했습니다. Claude를 로컬 대역으로 바꿔 `hw explore`를 실행하고, Supervisor에 워커 출력이 표시되며 종료 후 워커 칸이 닫히는 것까지 확인했습니다.

### 2. 함께 쓰는 도구

| 도구 | 쓰는 곳 | 설치 |
|---|---|---|
| Node.js 18+ | 설치기(`npx`), 에이전트 훅, Codex CLI | [nodejs.org](https://nodejs.org) |
| bash | `hw`, 세션 훅 | Windows: [Git for Windows](https://git-scm.com/download/win)(Git Bash). macOS/Linux: 기본 포함 |
| Claude Code | `explore` 워커, Claude 사용량, Skills 패널 | [설치 안내](https://docs.claude.com/en/docs/claude-code/setup). 설치 후 `claude`를 한 번 실행해 로그인 |
| Codex CLI | `spec-check`·`astra-review` 워커, Codex 사용량 | `npm install -g @openai/codex` 후 `codex login` |
| Grok CLI | `grok-explore` 워커, Grok 칸 | `curl -fsSL https://x.ai/cli/install.sh \| bash` (Windows는 Git Bash) 후 `grok login` |
| opencode | `openrouter-explore` 워커 | `npm install -g @opencode/cli` |
| Tailscale | 다른 컴퓨터 연결(선택) | 두 컴퓨터 모두 [tailscale.com/download](https://tailscale.com/download), 같은 계정으로 로그인 |

쓸 에이전트만 설치하면 됩니다. 로그인하지 않은 서비스는 상태바에 `—`로 표시됩니다.

### 3. kit 설치

아무 터미널(PowerShell, Git Bash, macOS 터미널)에서 실행합니다. Node.js 18 이상이 필요합니다.

```bash
npx github:nagne-labs/herdr-nagne-custom --dry-run   # 추가·교체될 파일을 먼저 보여줌
npx github:nagne-labs/herdr-nagne-custom             # 교체되는 파일은 ~/.herdr-config-backup/<시각>/ 으로 옮겨 둠(삭제 안 함)
npx github:nagne-labs/herdr-nagne-custom --projects-root ~/Code --keys --claude-hooks   # 아래 4단계의 1·2·4번까지 처리
```

| 옵션 | 하는 일 |
|---|---|
| `--help`, `-h` | 설치 옵션과 사용법을 보여 주고 종료합니다 |
| `--dry-run` | 파일을 변경하지 않고 예상 변경 내역을 보여 줍니다 |
| `--projects-root <폴더>` | supervisor 레이아웃의 Projects 목록 폴더를 정합니다. 옵션이 없으면 업데이트할 때 이전에 정한 폴더를 그대로 두고, 처음 설치할 때는 `~/Projects`를 쓰되 그 폴더가 없으면 경고합니다 |
| `--keys` | `keys.snippet.json`의 단축키를 `~/.config/herdr-app/keys.json`에 추가합니다. Windows에서는 `~/.claude/keybindings.json`에 Ctrl+V 이미지 붙여넣기도 추가합니다. Windows의 Claude Code는 이미지를 Alt+V로 붙여서, 이미지를 복사하고 Ctrl+V를 눌러도 반응이 없었습니다. 이미 다른 동작에 쓰는 키는 그대로 두고 목록으로 알려 줍니다 |
| `--claude-hooks` | 키트의 Claude Code 훅을 `~/.claude/settings.json`에 한 번씩만 덧붙입니다. 이어가기 훅(SessionStart·SessionEnd)과, 서브에이전트와 대기 이유를 알려 주는 에이전트 훅(SessionStart·SessionEnd·SubagentStart·SubagentStop·Stop·PermissionRequest·질문과 계획용 PreToolUse·Elicitation)입니다. 기존 훅은 그대로입니다 |
| `--codex-rules` | [`codex.rules`](codex.rules)를 `~/.codex/rules/herdr-nagne.rules`로 넣어 **Codex가 감독할 때도** 워커를 띄울 수 있게 합니다. Codex 샌드박스는 herdr-core에 접근하지 못하므로, `hw`와 `hc ls`·`get`·`wait`·`read`만 샌드박스 밖에서 실행하게 허용합니다. 기존 Codex 규칙은 그대로입니다 |
| `--history-mb <MB>` | herdr-core가 터미널마다 보관할 기록 크기를 정합니다(`config.toml`의 `history_mb`, 1~500). [전체 기록](#전체-기록) 창이 이 기록을 보여 줍니다. 옵션이 없으면 파일을 건드리지 않습니다 |
| `--hermes-status` | [`hermes/herdr-status`](hermes/herdr-status)를 Hermes 플러그인 폴더(`%LOCALAPPDATA%\hermes\plugins` 또는 `~/.hermes/plugins`)에 넣고 `hermes plugins enable herdr-status`를 실행합니다. 실행 중인 Hermes는 다시 시작해야 적용됩니다 |

`--keys`, `--claude-hooks`로 고치는 파일은 먼저 같은 백업 폴더에 복사해 둡니다. 복사가 끝나면 mod마다 `herdr-app check`를 돌려 실패한 것을 알려 줍니다.

특정 릴리스를 설치하려면 저장소 이름 뒤에 `#v0.8.0`을 붙입니다. 저장소를 받을 필요는 없습니다.

설치 스크립트가 복사하는 위치:

| 저장소 | 설치 위치 |
|---|---|
| `mods/*` (mod 8개) | `~/.config/herdr-app/mods/` |
| `layouts/supervisor.json` | `~/.config/herdr-app/layouts/` |
| `templates/*.md` | Windows `%APPDATA%\herdr-core\templates\`, 그 밖 `~/.config/herdr-core/templates/` |
| `hw`, `nagne-session-hook`, `nagne-agent-hook`, `herdr-link` | `~/.local/bin/` (이 폴더가 PATH에 있어야 함) |
| `providers.example.json` | `~/.config/herdr-nagne/providers.json` (없을 때만) |

herdr의 `settings.json`과 이미 있는 `providers.json`은 건드리지 않습니다. `keys.json`과 `~/.claude/settings.json`은 `--keys`, `--claude-hooks`를 줄 때만 고칩니다.

### 4. herdr에서 마무리

1. **단축키**(`--keys`로 대신 가능): [`keys.snippet.json`](keys.snippet.json)의 항목을 `~/.config/herdr-app/keys.json`에 옮겨 적습니다. `global`은 기존 `global` 안에 합치고, `layout:supervisor` 구역은 새로 추가합니다.
2. **프로젝트 폴더**(`--projects-root`로 대신 가능): `~/.config/herdr-app/layouts/supervisor.json`에서 `"mod": "projects"`를 찾아 `"root"`를 바꿉니다. 기본값은 `"~/Projects"`입니다. Windows 경로는 `"D:\\Code"`처럼 백슬래시를 두 번 씁니다.
3. **레이아웃**: `Ctrl+Shift+L`(macOS는 `Cmd+Shift+L`)을 눌러 **supervisor**로 바꿉니다. 또는 `herdr-app do layout.switch '{"name":"supervisor"}'`를 실행합니다.
4. **Claude Code 훅**(선택, `--claude-hooks`로 대신 가능): [`claude-hooks.snippet.json`](claude-hooks.snippet.json)의 훅을 `~/.claude/settings.json`에 추가합니다. `nagne-session-hook`은 [재부팅 뒤 이어가기](#재부팅-뒤-이어가기)용이고, `nagne-agent-hook`은 Agents 목록에 Claude Code의 서브에이전트와 대기 이유를 보여 줍니다. Claude Code를 다시 시작하지 않아도 적용됩니다.
5. **프로바이더**: `Ctrl+Shift+U`(또는 사용량 칸 옆 톱니 버튼)로 Providers 창을 열어 켜고 끄고, 필요하면 로그인합니다([프로바이더](#프로바이더) 참고).
6. (선택) `~/.config/herdr-app/settings.json`에서 터미널 글꼴(`"font": "D2Coding"`)이나 worktree 위치(`"worktrees": { "directory": "D:\\Code\\.worktrees" }`)를 정할 수 있습니다. Projects 목록은 점(.)으로 시작하는 폴더를 빼고 보여줍니다.

### 5. 동작 확인

- 상태바 왼쪽 아래에 **Claude**, **Codex** 사용량 칸이 보이는지 확인합니다. `—`는 그 CLI에 로그인하지 않았다는 뜻이고, 마우스를 올리면 이유가 나옵니다.
- 인자 없이 `hw`를 실행하면 템플릿 목록이 나옵니다.
- herdr 안의 터미널에서 `hw explore hello "List the top-level folders here"`를 실행합니다. 오른쪽에 워커 칸이 열리고 워커 화면이 실시간으로 보입니다. 새 폴더를 처음 열면 Claude가 폴더를 신뢰하느냐고 묻는데, 워커 화면에서 한 번만 답하면 됩니다.

### 업데이트와 삭제

- **업데이트**: 같은 `npx` 명령을 다시 실행합니다. 실행할 때마다 최신 버전을 받아 옵니다. 바뀌지 않은 파일은 그대로 두고, 교체한 파일만 `~/.herdr-config-backup/<시각>/`으로 옮깁니다. 끝나면 `Updated from 0.3.0 to 0.3.1: skills, explore.md`처럼 바뀐 것을 알려 주고, 바뀐 것이 없으면 `Already up to date`라고 알려 줍니다. 프로젝트 폴더, `providers.json`, 단축키, 훅은 유지됩니다. 직접 고친 템플릿이나 mod는 바뀐 파일로 보고 교체합니다(원래 것은 백업에 있습니다). 내 템플릿을 지키려면 다른 이름으로 저장하세요.
- **삭제**: `Ctrl+Shift+L`로 `main` 레이아웃으로 돌아갑니다. `~/.config/herdr-app/`에서 `mods/workers`, `mods/projects`, `mods/status-plus`, `mods/providers`, `mods/resume`, `mods/skills`, `mods/agent-folders`, `mods/scrollback`, `layouts/supervisor.json`을 다른 곳으로 옮기고, 추가한 단축키와 `~/.claude/settings.json`의 `nagne-session-hook`·`nagne-agent-hook` 항목을 지웁니다. 화면이 깨지면 `Ctrl+Alt+Shift+Esc`로 herdr 기본 레이아웃으로 초기화할 수 있습니다.

### 문제 해결

| 증상 | 원인과 해결 |
|---|---|
| `hc run <템플릿>`이 `sh`를 못 찾음 (Windows) | herdr-core의 알려진 제약입니다. `hw <템플릿> …`을 쓰세요. |
| `hw`가 `no template`라고 함 | Windows 템플릿 위치는 `%APPDATA%\herdr-core\templates`입니다. `npx` 설치를 다시 실행하세요. |
| 사용량 칸이 `—` | 마우스를 올려 이유를 보세요. `not logged in`은 해당 CLI에 로그인하면 되고, `rate limited`는 서버가 기다리라고 한 것이라 시간이 지나면 저절로 다시 조회합니다. |
| 워커가 **blocked**에 멈춤 | 확인 질문(주로 폴더 신뢰)을 기다리는 중입니다. 워커 칩을 눌러 워커 화면에서 답하세요. |
| mod 자리에 오류 상자가 뜸 | `herdr-app check ~/.config/herdr-app/mods/<이름>`을 실행하면 원인이 나옵니다. |
| herdr가 자동 업데이트된 뒤 무언가 동작하지 않음 | `npx` 줄을 다시 실행하세요. 최신 키트를 받아 오고, 설치된 herdr가 키트를 검증한 버전과 다르면 그 사실을 알려 줍니다. 그래도 안 되면 그 줄을 붙여 이슈를 남겨 주세요. |

## 워커 감독

사용자 템플릿에 `command: claude --append-system-prompt "Be brief"`를 쓰면 `Be brief`가 인수 하나로 전달됩니다. 작은따옴표와 큰따옴표를 모두 쓸 수 있습니다. `${VAR}`는 인수 안에서 한 번만 치환하며 셸 표현식은 실행하지 않습니다.

```bash
# herdr 안의 아무 터미널에서
hw explore api-map   "Map every HTTP route: method, path, handler file:line"
hw explore cart-spec "Compare src/cart.js with docs/spec.md, list each mismatch"
hc wait --children all        # 모든 워커가 끝날 때까지 대기
hc read --lines 60 cart-spec  # 워커의 마지막 요약 읽기
```

### 읽기 전용은 어떻게 지켜지나

herdr는 워커를 제한하지 않습니다. `hc run`은 평범한 터미널 프로세스를 띄울 뿐입니다. 제한은 템플릿의 `command:` 줄에서 각 CLI에 맡기고, 프롬프트의 "수정하지 말 것"은 그 위에 얹은 당부입니다.

| 템플릿 | 쓰기를 막는 것 | 확인 |
|---|---|---|
| `spec-check`, `astra-review` | Codex의 `-s read-only` OS 샌드박스(macOS는 Seatbelt, Linux는 bubblewrap과 seccomp). 쓰기는 `Operation not permitted`로 실패합니다 | macOS |
| `explore` | `--tools Read,Grep,Glob`으로 Claude Code에 셸과 편집 도구를 주지 않고, `--strict-mcp-config`로 MCP 서버도 불러오지 않습니다. plan 모드만으로는 부족합니다. 편집 도구는 승인 창에서 멈추지만 `touch` 같은 셸 명령은 그대로 실행됩니다 | macOS |
| `grok-explore` | `--sandbox read-only`(macOS는 Seatbelt, Linux는 Landlock, Windows에서는 효과 없음)와 `--disallowed-tools run_terminal_cmd`를 함께 씁니다. 그래서 어느 OS에서도 셸이 없습니다. Grok의 plan 모드도 편집 도구만 막고 셸은 막지 않습니다 | macOS |
| `openrouter-explore` | opencode의 `plan` 에이전트가 파일 편집을 거부합니다. 셸은 opencode의 권한 규칙을 따르므로 넷 중 가장 약합니다 | 확인 안 함 |

승인 창에서 멈춘 워커는 **blocked**로 표시됩니다. 그 창에 입력할 수 있으면 누구나 승인할 수 있습니다. 사용자 본인도, `hc send`·`hc keys`를 쓰는 부모 에이전트도 그렇습니다. 셸을 쓰는 템플릿을 직접 만든다면 OS 샌드박스를 함께 거세요.

### 결과는 어디로 가나

워커는 `hw`를 실행한 터미널을 **부모**로 둔 평범한 herdr-core 터미널입니다. 결과를 따로 복사해 두지 않고, 워커 화면과 세션 자체가 결과입니다.

| 단계 | 방법 |
|---|---|
| 진행 보기 | 오른쪽 워커 칸에서 고른 워커 화면을 실시간으로 봅니다. `hc ls`는 모든 워커와 상태(`working`, `blocked`, `done`, `idle`)를 보여줍니다. |
| 끝날 때까지 기다리기 | `hc wait --children all`(또는 `hc wait <이름>`)은 워커가 작업을 멈추면 돌아옵니다. |
| 답 가져오기 | `hc read --lines 60 <이름>`은 마지막 화면을 출력합니다. 템플릿이 마지막에 요약을 남기라고 지시하므로, 마지막 화면이 곧 답입니다. |
| 이어서 묻기 | `hc send <이름> "…"`은 같은 세션에 입력하고, 워커는 앞의 맥락을 그대로 기억합니다. |
| 파일로 남기기 | `hc read --lines 200 <이름> > notes/<이름>.md`처럼 저장합니다. |
| 정리 | `hc kill <이름>`으로 끝내면 칸과 칩도 사라집니다. |

대화 기록은 각 CLI가 평소처럼 따로 남깁니다(Claude Code는 `~/.claude/projects`, Codex는 `~/.codex/sessions`, Grok은 `~/.grok/sessions`). 그래서 워커 세션도 나중에 다른 세션처럼 이어서 쓸 수 있습니다.

## 프로바이더

`Ctrl+Shift+U` 또는 사용량 칸 옆 톱니 버튼으로 **Providers 창**을 엽니다. 창에서 바꾼 내용은 `~/.config/herdr-nagne/providers.json`에 저장되고, 상태바는 1초 안에 따라 바뀝니다.

- **스위치**: 켜면 상태바에 사용량 칸이 생기고, `hw`가 그 프로바이더의 워커 템플릿을 실행합니다.
- **Sign in / Sign out**: 각 CLI의 로그인 여부를 보여줍니다(Claude는 요금제도 표시). **Sign in**을 누르면 herdr 탭에서 각 회사 CLI의 로그인(`claude auth login`, `codex login`, `grok login`, `opencode auth login openrouter`)이 열리고, 끝나면 창이 알아서 갱신됩니다. **Sign out**은 한 번 더 눌러야 실행됩니다. 비밀번호나 토큰은 창을 거치지 않습니다.
- **OpenRouter 사용량 키**: `~/.config/herdr-nagne/openrouter.key`에 저장되고 상태바만 씁니다. **Worker model**은 `"env": { "OPENROUTER_MODEL": "…" }`로 저장되며, 셸에 그 변수가 없을 때 `hw`가 씁니다.
- **Other computers…**는 herdr 설정의 Machines 화면을 엽니다.

파일은 프로바이더 하나를 한 줄에 쓰므로 직접 고쳐도 됩니다.

```json
{
  "claude":     { "enabled": true },
  "codex":      { "enabled": true },
  "grok":       { "enabled": true },
  "openrouter": { "enabled": false, "keyEnv": "OPENROUTER_API_KEY" }
}
```

프로바이더에 `"color": "#rrggbb"`를 넣으면 그 칸의 점과 막대 색을 바꿀 수 있습니다.

| 프로바이더 | 상태바 | 쓰는 로그인 | 워커 템플릿 |
|---|---|---|---|
| Claude | 5시간·주간 막대, 주간 한도가 따로 있는 모델마다 막대 하나 더(예: `Fable`) | Claude Code 로그인 | `explore` |
| Codex | 5시간·주간 막대(계정에 있는 한도만) | Codex CLI 로그인 | `spec-check`, `astra-review` |
| Grok | `grok usage`가 값을 주면 표시, 아니면 `/usage` 안내(그때는 grok 안에서만 구독 사용량을 볼 수 있음) | Grok CLI 로그인(`grok login`) | `grok-explore` (plan 모드) |
| OpenRouter | 키 잔액(한도가 있으면 막대와 `$ left`, 없으면 `$ used`) | 상태바: `keyFile`의 파일, 없으면 `keyEnv`의 환경변수. 워커: opencode 자체 로그인(`opencode auth login openrouter`) | `openrouter-explore` (opencode, plan 에이전트). 모델은 `OPENROUTER_MODEL` 또는 창의 Worker model(예: `qwen/qwen3-coder`) |

키는 필요할 때 읽고, 기록하지 않으며, 사용자가 넣은 곳(사용량 키 파일)에만 저장합니다. Windows에서는 herdr를 켠 뒤에 설정한 환경변수도 찾습니다. mod가 사용자 환경변수 저장값까지 읽기 때문입니다. 워커는 herdr-core가 띄우므로 내 셸의 환경변수를 물려받지 않습니다. 그래서 OpenRouter 워커는 `OPENROUTER_API_KEY`가 아니라 opencode 자체 로그인을 씁니다.

## 재부팅 뒤 이어가기

herdr 창을 닫아도 아무것도 멈추지 않습니다. herdr-core가 모든 터미널과 에이전트를 계속 돌리고, 창을 다시 열면 그대로 보입니다. 재부팅, 로그아웃, core 비정상 종료는 다릅니다. Space, 탭, 분할 배치는 돌아오지만, 각 칸은 마지막 폴더의 빈 셸로 열립니다. herdr는 프로그램을 스스로 다시 실행하지 않기 때문입니다.

이 kit는 어느 칸에서 어떤 Claude Code 세션이 돌았는지 기억해 두었다가, 이어서 실행할지 묻습니다.

1. **기록**: `nagne-session-hook`이 Claude Code의 SessionStart·SessionEnd 때 `~/.config/herdr-nagne/sessions/<core id>/<터미널>.jsonl`에 한 줄씩 덧붙입니다(herdr-core마다 폴더가 따로입니다. 코어가 둘이면 둘 다 `t1s`가 있기 때문입니다). [`claude-hooks.snippet.json`](claude-hooks.snippet.json)의 두 항목을 `~/.claude/settings.json`에 한 번 추가하면 됩니다. 이미 있는 훅은 그대로 두고 옆에 덧붙입니다. herdr 터미널 안의 세션만 기록하고, 칸 안에서 `claude -p`를 따로 실행해도 그 칸의 세션 기록은 덮어쓰지 않습니다.
2. **찾기**: status-plus가 아래 조건을 모두 만족하는 칸을 찾습니다. 앱을 켤 때, 기록이 바뀔 때, 30초마다 확인합니다. herdr-core에 직접 묻기 때문에, 창이 아직 연결 중이어도 돌고 있는 에이전트를 끊긴 것으로 잘못 보지 않습니다.
   - 시작 기록은 있는데 종료 기록이 없다.
   - 그 칸이 아직 있다.
   - 워커가 아니다.
   - 지금 빈 셸이다.
3. **제안**: 상태바 왼쪽에 **Resume N agents** 칸이 생기고 알림이 한 번 뜹니다. 누르면 목록이 열리고, 세션마다 폴더, Space, 시작 시각과 **Show**, **Dismiss**, **Resume** 버튼이 있습니다. 이어가지 않으려면 칸 오른쪽 **×**를 누르면 모두 지우고 칸도 사라집니다.
4. **이어가기**: 그 칸을 한 번 더 확인한 뒤 `claude --resume <세션>`을 입력합니다. 칸의 폴더가 다르면 세션 폴더로 먼저 이동합니다. 버튼을 누르기 전에는 아무것도 실행하지 않으므로, 모르는 사이에 사용량이 쓰이지 않습니다.

지금은 Claude Code만 지원합니다.
- Codex: SessionEnd 훅이 없고, 새 훅마다 신뢰 승인이 필요해서 다음 단계로 미뤘습니다.
- Grok: Claude 훅을 같이 읽지만, 스크립트가 Grok 세션은 기록하지 않습니다.
- 다른 컴퓨터: 이 컴퓨터의 칸만 대상입니다.

## Tailscale로 다른 컴퓨터 연결

컴퓨터들에 [Tailscale](https://tailscale.com)을 같은 계정으로 켜 두면, 한쪽 herdr에서 다른 컴퓨터의 에이전트를 실행하고 볼 수 있습니다. kit와 함께 설치되는 `herdr-link`가 **ssh 서버 없이** 연결합니다. macOS 원격 로그인도, Windows OpenSSH Server도, 키나 비밀번호도 필요 없고, 한쪽이 출력한 코드를 다른 쪽에 한 번 넣어 주면 됩니다.

1. **연결받을 컴퓨터에서**(예: 집 Mac): `herdr-link on`을 실행합니다(Windows는 Git Bash). 2단계에 쓸 명령을 그 컴퓨터의 코드와 함께 출력합니다. 그 줄은 본인에게만 보내세요. 그 줄이 있으면 그 컴퓨터의 터미널을 쓸 수 있습니다.
2. **조종하는 쪽 컴퓨터에서**(예: 회사 PC): 그 줄에 원하는 이름을 넣어 실행합니다. `herdr-link add <이름> <tailscale 이름> <코드>`, 예: `herdr-link add home my-mac 3fK…`. 먼저 상대 컴퓨터에 물어보고, 받아 줄 때만 herdr에 추가합니다. 한 방향이면 충분합니다. 조종하는 쪽은 `herdr-link on`을 할 필요가 없고, 그쪽으로는 아무것도 들어올 수 없습니다.
3. **사용**: herdr에서 그 컴퓨터로 새 Space를 열면 그 컴퓨터의 터미널을 로컬처럼 클릭해 다룰 수 있습니다. `hc run --on office -- claude`도 됩니다. 그 컴퓨터의 터미널은 `office/t7`처럼 부르고, `hc read office/t7`도 로컬처럼 동작합니다.

`herdr-link status`는 이 컴퓨터의 상태를 보여 줍니다. `herdr-link off`는 `on`을 되돌리고 코드도 버리므로, 그 코드를 가진 컴퓨터는 더 이상 들어오지 못하고 다음 `on`은 새 코드를 만듭니다. `hc machine ls`로 추가한 컴퓨터를 보고 `hc machine rm <이름>`으로 뺍니다.

**동작 방식과 접속할 수 있는 기기**

- `on`은 `127.0.0.1:47711`에서만 연결을 받는 작은 중계 프로그램을 띄웁니다. 컴퓨터 안에서만 받으므로 OS 방화벽이 허용을 묻지 않습니다. 재시작 뒤에도 돌도록 등록하고(macOS는 LaunchAgent, Windows는 시작프로그램), `tailscale serve` 규칙을 추가합니다. 그러면 이 컴퓨터의 Tailscale 주소 47710번으로 오는 연결을 Tailscale이 받아 중계 프로그램에 넘깁니다. 집이나 회사 네트워크에는 아무것도 열리지 않습니다.
- 중계 프로그램은 연결마다 Tailscale에 누가 걸었는지 묻습니다(`tailscale whois`). 이 컴퓨터와 **같은 Tailscale 사용자**로 로그인한 기기만 받고, 태그가 붙은 기기(서버), 공유받은 기기, 확인할 수 없는 연결은 거부합니다. 그다음 거는 쪽이 **이 컴퓨터의 코드**를 내야 합니다. 둘 다 통과해야 그 연결에 `herdr-core connect`를 실행합니다. herdr가 ssh로 붙을 때 실행하는 것과 같습니다.
- 따라서 `herdr-link`가 켜진 컴퓨터의 터미널을 조종하려면 내 Tailscale 계정과 코드가 둘 다 있어야 합니다. 코드는 양쪽 컴퓨터의 `~/.config/herdr-nagne/link.json`에 본인만 읽을 수 있게 저장되고, Tailscale 암호화 안에서만 오갑니다.
- `add`는 그 컴퓨터를 herdr에 `--via` 명령(`node ~/.local/bin/herdr-link dial <호스트>`)으로 저장합니다. herdr-core가 ssh 없이 컴퓨터에 붙을 때 쓰라고 제공하는 방법입니다. 상대 컴퓨터의 주소는 Tailscale의 기기 목록에서 가져오므로, 그 이름이 이 컴퓨터의 DNS에서 풀리지 않아도 됩니다.
- 중계 프로그램은 그 컴퓨터에 로그인해야 뜹니다. 아무도 로그인하지 않은 재부팅 직후나 잠자기 중에는 닿지 않습니다. 멀리서 쓸 컴퓨터는 자동 로그인과 잠자기 방지를 해 두세요.

양쪽 kit 버전이 같아야 합니다(0.6.0에서 서로 주고받는 내용이 바뀌었습니다). Windows를 거는 쪽으로, 그리고 한 Windows 컴퓨터 안에서 양쪽을 모두 시험했습니다. 이 버전의 macOS 쪽(LaunchAgent, `tailscale serve`)은 코드 추가 전에 macOS에서 시험한 이전 코드 그대로입니다.

**휴대폰**: herdr 휴대폰 앱은 각 컴퓨터에 ssh로만 붙습니다. 그래서 `herdr-link`로는 휴대폰을 연결할 수 없습니다. 휴대폰 앱을 쓰려면 그 컴퓨터에 Tailscale로 닿는 ssh 서버가 있어야 합니다(macOS는 원격 로그인, Linux는 sshd나 Tailscale SSH).

## Windows에서 알아둘 점

- herdr-core가 `sh`를 실행하려고 해서 `hc run <템플릿>`이 실패합니다. 그래서 **`hw`가 템플릿을 직접 읽어** 실행합니다.
- 템플릿 위치는 `~/.config`가 아니라 `%APPDATA%\herdr-core\templates`입니다.
- npm으로 설치한 `codex.cmd`는 줄바꿈이 들어간 인자를 거부합니다. 그래서 `hw`가 프롬프트를 한 줄로 바꿉니다.
- Codex 읽기 전용 샌드박스에서는 `hc` 파이프를 열 수 없습니다. 그래서 워커는 마지막에 요약을 남기고, 부모가 `hc wait`와 `hc read`로 가져갑니다.
- PowerShell과 cmd는 확장자 없는 `hw`·`herdr-link`를 실행하지 못합니다(Windows의 Codex는 명령을 PowerShell로 실행). 그래서 설치기가 옆에 `hw.cmd`(Git for Windows의 `bash.exe`로 실행)와 `herdr-link.cmd`를 만듭니다.
- Codex의 Windows 샌드박스 안에서는 `hc`가 herdr-core 파이프에 접근하지 못해(`os error 5`) Codex가 워커를 띄우지 못합니다. `--codex-rules`로 설치하세요.
- herdr는 블록이 한 번 화면에 나와야 그 안의 mod를 시작하고, 숨긴 칸은 재시작 후에도 숨긴 채로 둡니다. 그래서 숨겨진 워커 칸 안의 mod는 시작되지 않습니다. 워커 칸을 열고 닫는 일은 상태바에 있는 사본(`"toggle": true`)이 맡습니다.

## 선택: 세션 히스토리

History 버튼과 `Ctrl+Shift+H`는 [plutotw/herdr-main-usage](https://github.com/plutotw/herdr-main-usage)의 `history` mod를 엽니다. 그 저장소에는 라이선스가 없어서 **이 저장소에 포함하지 않았습니다.** 원본에서 직접 설치하면 버튼이 나타납니다. Windows에서 쓰려면 바꿀 점은 [영문 README](README.md#optional-session-history-panel)에 정리해 두었습니다.

## 통신과 개인정보

- `status-plus`는 켜 둔 프로바이더의 사용량 조회 주소에만 접속합니다(Anthropic, OpenAI, OpenRouter). 로그인 정보와 키는 각 회사 서버에만 보내고, 따로 저장하거나 기록하지 않습니다. Grok은 로컬 `grok usage --json`만 실행합니다.
- `nagne-agent-hook`도 이 컴퓨터 안에서만 동작합니다. `~/.config/herdr-nagne/agents/<core id>/<터미널>.jsonl`에 본인만 읽을 수 있게 씁니다. 서브에이전트의 종류와 Claude가 붙인 짧은 작업 설명, 에이전트가 기다리는 대상의 이름(도구와 그 프로그램·파일 이름·사이트, 질문의 머리말, MCP 서버 이름)만 남깁니다. 명령의 인자, 파일의 폴더와 내용, URL 경로, 질문 내용은 쓰지 않습니다. 턴이 끝나면 아직 도는 것만 남기고 파일을 다시 쓰고, 세션이 시작하거나 끝나면 비웁니다.
- `nagne-session-hook`과 `resume`은 이 컴퓨터 안에서만 동작합니다. `~/.config/herdr-nagne/sessions/`에 세션 ID, 폴더, 시각만 남기고, `hc ls`·`hc get`·`hc send`만 씁니다. 외부로 보내는 것은 없습니다.
- `providers`는 로컬 명령만 실행합니다. 각 CLI의 상태 확인·로그인·로그아웃(`claude auth status`, `codex login status`, `opencode auth list`)과 `~/.grok/auth.json`에 로그인이 있는지 확인하는 것뿐이며, 직접 보내는 통신은 없습니다.
- `scrollback`은 `hc read`를 실행하고, Save를 누를 때만 herdr-core `config.toml`의 `history_mb` 한 줄을 씁니다.
- 나머지 mod는 네트워크를 쓰지 않습니다.

## 기여

설치된 파일을 저장소에 반영하려면 먼저 `bash scripts/export.sh --dry-run`으로 변경 목록을 확인하고 `bash scripts/export.sh`를 실행하세요. Git에서 관리하는 키트 파일만 복사합니다. 원본이 빠졌거나 저장소에 충돌하는 수정이 있으면 쓰기 전에 중단합니다. 프로젝트 경로는 `~/Projects`로 되돌리고 워커 고정을 해제합니다. 새 파일은 직접 추가하고 커밋 전 `git diff`에서 개인 정보가 없는지 확인하세요.

버그 제보, 아이디어, PR 모두 환영합니다. 체크아웃에서 실행하고 변경을 확인하는 법은 [CONTRIBUTING.md](CONTRIBUTING.md)(영문)에, 작게 시작할 곳은 [good first issue](docs/good-first-issues.md)에 있습니다.

## 라이선스

Apache License 2.0입니다. 외부 출처와 고지는 [NOTICE](NOTICE)와 [영문 README](README.md#credits-and-license)에 있습니다.
