set shell := ["bash", "-euo", "pipefail", "-c"]

default:
    @just --list

install:
    #!/usr/bin/env bash
    set -euo pipefail
    [ -f yarn.lock ] || { echo "yarn.lock: configuration is missing" >&2; exit 1; }
    yarn install --frozen-lockfile --ignore-scripts

install-browsers:
    #!/usr/bin/env bash
    set -euo pipefail
    [ -d app ] || { echo "app/: absent; browser installation cannot run" >&2; exit 1; }
    [ -f app/playwright.config.ts ] || { echo "app/playwright.config.ts: configuration is missing" >&2; exit 1; }
    yarn --cwd app playwright install chromium

up:
    #!/usr/bin/env bash
    set -euo pipefail
    [ -d app ] || { echo "app/: absent; no local stand-in is configured"; exit 0; }
    [ -f app/package.json ] || { echo "app/package.json: configuration is missing" >&2; exit 1; }
    yarn --cwd app mock:start

down:
    #!/usr/bin/env bash
    set -euo pipefail
    screen_pid_file=".scratch/private-screen/app.pid"
    if [ -f "$screen_pid_file" ]; then
      screen_pid="$(tr -d '[:space:]' < "$screen_pid_file")"
      if [[ "$screen_pid" =~ ^[0-9]+$ ]]; then
        kill "$screen_pid" 2>/dev/null || true
      fi
      rm -f "$screen_pid_file"
    fi
    [ -d app ] || { echo "app/: absent; there is no local service to stop"; exit 0; }
    [ -f app/package.json ] || { echo "app/package.json: configuration is missing" >&2; exit 1; }
    yarn --cwd app mock:stop

lint: code-rules
    #!/usr/bin/env bash
    set -euo pipefail
    tool_tmp="$(mktemp -d)"
    trap 'rm -rf "$tool_tmp"' EXIT
    TMPDIR="$tool_tmp" yarn --cwd ui --silent lint
    TMPDIR="$tool_tmp" yarn --cwd ui --silent check-types
    if [ -d app ]; then
      [ -f app/package.json ] || { echo "app/package.json: configuration is missing" >&2; exit 1; }
      grep -q '"lint":' app/package.json || { echo "app/package.json: lint script is missing" >&2; exit 1; }
      grep -q '"check-types":' app/package.json || { echo "app/package.json: check-types script is missing" >&2; exit 1; }
      TMPDIR="$tool_tmp" yarn --cwd app --silent lint
      TMPDIR="$tool_tmp" yarn --cwd app --silent check-types
    else
      echo "app/: absent; app lint and type checks are pending"
    fi

format:
    #!/usr/bin/env bash
    set -euo pipefail
    yarn --cwd ui --silent lint --fix
    if [ -d app ]; then
      [ -f app/package.json ] || { echo "app/package.json: configuration is missing" >&2; exit 1; }
      grep -q '"lint":' app/package.json || { echo "app/package.json: lint script is missing" >&2; exit 1; }
      tool_tmp="$(mktemp -d)"
      trap 'rm -rf "$tool_tmp"' EXIT
      TMPDIR="$tool_tmp" yarn --cwd app --silent lint --fix
    else
      echo "app/: absent; app formatting is pending"
    fi

quick-check:
    #!/usr/bin/env bash
    set -euo pipefail
    tool_tmp="$(mktemp -d)"
    trap 'rm -rf "$tool_tmp"' EXIT
    TMPDIR="$tool_tmp" bash scripts/agent-hooks/quick-check.sh

code-rules:
    node .harness/bin/code-rules.mjs

test-app:
    #!/usr/bin/env bash
    set -euo pipefail
    tool_tmp="$(mktemp -d)"
    trap 'rm -rf "$tool_tmp"' EXIT
    if [ -d app ]; then
      [ -f app/package.json ] || { echo "app/package.json: configuration is missing" >&2; exit 1; }
      grep -q '"test":' app/package.json || { echo "app/package.json: test script is missing" >&2; exit 1; }
      TMPDIR="$tool_tmp" yarn --cwd app --silent test --run
    else
      echo "app/: absent; app unit and integration tests are pending"
    fi

test-ui:
    #!/usr/bin/env bash
    set -euo pipefail
    tool_tmp="$(mktemp -d)"
    trap 'rm -rf "$tool_tmp"' EXIT
    TMPDIR="$tool_tmp" yarn --cwd ui --silent vitest run

test-scripts:
    node --test 'scripts/*.test.mjs'

test: test-ui test-app test-scripts

[private]
e2e-run *args:
    #!/usr/bin/env bash
    set -euo pipefail
    mkdir -p .scratch
    browser_tmp="$(mktemp -d "$PWD/.scratch/browser-acceptance.XXXXXX")"
    case "$browser_tmp" in
      "$PWD"/.scratch/browser-acceptance.*) ;;
      *) echo "browser temporary directory was not created under .scratch" >&2; exit 1 ;;
    esac
    started_mock=false
    mock_owner_file=".scratch/mock-server.owner"
    cleanup() {
      if [ "$started_mock" = true ] &&
         [ -f "$mock_owner_file" ] &&
         [ "$(tr -d '[:space:]' < "$mock_owner_file")" = "$browser_tmp" ]; then
        TMPDIR="$browser_tmp" yarn --cwd app mock:stop
      fi
      [ ! -d "$browser_tmp" ] || rm -rf -- "$browser_tmp"
    }
    trap cleanup EXIT
    if ! curl --fail --silent --output /dev/null http://127.0.0.1:3101/connection; then
      MOCK_RUN_OWNER="$browser_tmp" TMPDIR="$browser_tmp" just up
      if [ -f "$mock_owner_file" ] &&
         [ "$(tr -d '[:space:]' < "$mock_owner_file")" = "$browser_tmp" ]; then
        started_mock=true
      fi
    fi
    TMPDIR="$browser_tmp" yarn --cwd app --silent playwright test {{args}}

test-one file:
    #!/usr/bin/env bash
    set -euo pipefail
    case {{ quote(file) }} in
      app/e2e/*)
        [ -f app/playwright.config.ts ] || { echo "app/playwright.config.ts: configuration is missing" >&2; exit 1; }
        [ -f {{ quote(file) }} ] || { echo "{{ file }}: test file is missing" >&2; exit 1; }
        just e2e-run {{ quote(trim_start_match(file, "app/")) }}
        ;;
      app/*)
        [ -d app ] || { echo "app/: absent; app tests cannot run" >&2; exit 1; }
        [ -f app/package.json ] || { echo "app/package.json: configuration is missing" >&2; exit 1; }
        tool_tmp="$(mktemp -d)"
        trap 'rm -rf "$tool_tmp"' EXIT
        TMPDIR="$tool_tmp" yarn --cwd app --silent test --run {{ quote(trim_start_match(file, "app/")) }}
        ;;
      ui/*)
        tool_tmp="$(mktemp -d)"
        trap 'rm -rf "$tool_tmp"' EXIT
        TMPDIR="$tool_tmp" yarn --cwd ui --silent vitest run {{ quote(trim_start_match(file, "ui/")) }}
        ;;
      *)
        node --test {{ quote(file) }}
        ;;
    esac

accept: lint
    #!/usr/bin/env bash
    set -euo pipefail
    if [ ! -d app ]; then
      echo "app/: absent; screen and browser acceptance is pending, not passed"
      just test-scripts
    elif [ -f app/playwright.config.ts ]; then
      [ -f app/e2e/tests/smoke.spec.ts ] || { echo "app/e2e/tests/smoke.spec.ts: acceptance test is missing" >&2; exit 1; }
      just e2e-run
    else
      [ -f scripts/screen-acceptance.test.mjs ] || { echo "scripts/screen-acceptance.test.mjs: acceptance test is missing" >&2; exit 1; }
      node --test scripts/screen-acceptance.test.mjs
    fi

demo:
    #!/usr/bin/env bash
    set -euo pipefail
    [ -d app ] || { echo "app/: absent; demo cannot start" >&2; exit 1; }
    [ -f app/package.json ] || { echo "app/package.json: configuration is missing" >&2; exit 1; }
    if [ -n "${CODESPACE_NAME:-}" ]; then
      port_status="$(gh codespace ports --codespace "$CODESPACE_NAME" --json sourcePort,visibility)"
      PORT_STATUS="$port_status" node -e '
        const ports = JSON.parse(process.env.PORT_STATUS)
        const screen = ports.filter(({ sourcePort }) => sourcePort === 3000)
        const standIn = ports.filter(({ sourcePort }) => sourcePort === 3101)
        if (screen.length !== 1 || screen[0].visibility !== "private" || standIn.length !== 0) process.exit(1)
      ' || { echo "Codespaces preflight failed: port 3000 must be Private and port 3101 must be unforwarded" >&2; exit 1; }
    else
      echo "Codespaces is required for the private demo" >&2
      exit 1
    fi
    mkdir -p .scratch/private-screen
    app_pid_file=".scratch/private-screen/app.pid"
    app_log_file=".scratch/private-screen/app.log"
    if [ -f "$app_pid_file" ]; then
      echo "demo is already starting or running; run just down first" >&2
      exit 1
    fi
    trap 'just down >/dev/null 2>&1' ERR INT TERM
    just up
    (
      cd app
      STANDIN_API_URL=http://127.0.0.1:3101 NEXT_TELEMETRY_DISABLED=1 \
        exec node_modules/.bin/next dev --hostname 127.0.0.1 --port 3000
    ) >"$app_log_file" 2>&1 &
    echo $! >"$app_pid_file"
    curl --fail --silent --show-error --output /dev/null \
      --retry 60 --retry-delay 1 --retry-all-errors \
      http://127.0.0.1:3101/connection
    curl --fail --silent --show-error --output /dev/null \
      --retry 60 --retry-delay 1 --retry-all-errors \
      http://127.0.0.1:3000/
    trap - ERR INT TERM
    echo "Private screen is ready on Codespaces port 3000. Port 3101 remains unforwarded."

storybook:
    yarn --cwd ui --silent storybook

build-storybook:
    yarn --cwd ui --silent build-storybook --quiet

secrets:
    docker run --rm -v "{{justfile_directory()}}:/repo" ghcr.io/gitleaks/gitleaks:v8.30.1 dir /repo --config /repo/.gitleaks.toml --redact

mutation-changed base="origin/main":
    node scripts/mutation.mjs --base {{ quote(base) }}

mutation:
    node scripts/mutation.mjs --full

slice *args:
    node .harness/bin/slice.mjs {{args}}
