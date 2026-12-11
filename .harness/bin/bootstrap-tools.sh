#!/usr/bin/env bash
set -euo pipefail

own_toolchain="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)/../toolchain.yml"
toolchain="${HARNESS_TOOLCHAIN:-.harness/toolchain.yml}"
[ -f "$toolchain" ] || [ -n "${HARNESS_TOOLCHAIN:-}" ] || toolchain="$own_toolchain"
tools="${HARNESS_TOOLS:-}"
mode="${1:-install}"

fail() {
  echo "bootstrap-tools: $*" >&2
  exit 1
}

[ -f "$toolchain" ] || fail "$toolchain not found. Run from the repository root, or set HARNESS_TOOLCHAIN."
case "$tools" in
  /*) ;;
  *) fail "set HARNESS_TOOLS to an absolute, writable, session-only directory outside the repository" ;;
esac

version_of() {
  sed -nE "s/^$1:[[:space:]]*\"?([^\"#[:space:]]+)\"?.*/\1/p" "$toolchain" | head -1
}

node="$(version_of node)"
yarn="$(version_of yarn)"
just="$(version_of just)"
uv="$(version_of uv)"
speckit="$(version_of spec-kit)"
pyyaml="$(version_of pyyaml)"

platform="${HARNESS_PLATFORM:-$(uname -s)-$(uname -m)}"
case "$platform" in
  Linux-x86_64)
    os=linux node_platform=linux-x64
    rust_target_musl=x86_64-unknown-linux-musl rust_target_gnu=x86_64-unknown-linux-gnu
    ;;
  Darwin-arm64)
    os=mac node_platform=darwin-arm64
    rust_target_musl=aarch64-apple-darwin rust_target_gnu=aarch64-apple-darwin
    ;;
  Darwin-x86_64)
    os=mac node_platform=darwin-x64
    rust_target_musl=x86_64-apple-darwin rust_target_gnu=x86_64-apple-darwin
    ;;
  *) fail "$platform is not bootstrapped (Linux x86_64 and macOS only). Install the versions in $toolchain yourself, or ask the operator." ;;
esac
uv_cache="$tools/uv-cache" uv_tools="$tools/uv-tools" uv_python="$tools/python"
session_dirs=(
  "npm_config_cache=$tools/npm-cache"
  "YARN_CACHE_FOLDER=$tools/yarn-cache"
  "TMPDIR=$tools/tmp"
)
plan() {
  echo "platform $platform"
  echo "node $node -> $tools/node (nodejs.org latest-v$node.x, SHASUMS256)"
  echo "yarn $yarn -> $tools/yarn (npm install with the installed node, registry integrity)"
  echo "just $just -> $tools/bin/just (GitHub release digest)"
  echo "uv $uv -> $tools/bin/uv (GitHub release digest)"
  echo "pyyaml $pyyaml -> $tools/venv (python3 -m venv)"
  echo "spec-kit $speckit -> $tools/bin/specify (uv tool install)"
  echo "uv cache, tools and python -> $uv_cache, $uv_tools, $uv_python"
  echo "session dirs -> ${session_dirs[*]}"
  echo "env -> $tools/env.sh"
}

if [ "$mode" = "--plan" ]; then
  plan
  exit 0
fi


downloads="$tools/downloads"
mkdir -p "$downloads" "$tools/bin"
for entry in "${session_dirs[@]}"; do mkdir -p "${entry#*=}"; done

fetch() {
  local auth=()
  [ -n "${GITHUB_TOKEN:-}" ] && [[ "$1" == https://api.github.com/* ]] && auth=(-H "Authorization: Bearer $GITHUB_TOKEN")
  curl -fsSL ${auth[@]+"${auth[@]}"} -o "$2" "$1" || fail "download failed: $1 (is the host on the cloud agent firewall allowlist?)"
}

verify() {
  (cd "$downloads" && printf '%s  %s\n' "$1" "$2" | checksum_tool -c --quiet -) || fail "checksum mismatch for $2; nothing was installed"
}

checksum_tool() {
  if command -v sha256sum > /dev/null; then sha256sum "$@"; else shasum -a 256 "$@"; fi
}

github_digest() {
  fetch "https://api.github.com/repos/$1/releases/tags/$2" "$downloads/release.json"
  python3 - "$downloads/release.json" "$3" << 'PY'
import json, sys
assets = [asset.get("digest", "") for asset in json.load(open(sys.argv[1]))["assets"] if asset["name"] == sys.argv[2]]
if len(assets) != 1 or not assets[0].startswith("sha256:"):
    sys.exit(f"no sha256 digest for {sys.argv[2]}")
print(assets[0][7:])
PY
}

installed() {
  [ -f "$tools/.installed-$1-$2" ]
}

mark_installed() {
  touch "$tools/.installed-$1-$2"
}

install_node() {
  installed node "$node" && return
  fetch "https://nodejs.org/dist/latest-v$node.x/SHASUMS256.txt" "$downloads/SHASUMS256.txt"
  local file
  file="$(awk -v platform="$node_platform" '$2 ~ ("^node-v[0-9.]+-" platform "\\.tar\\.xz$") {print $2}' "$downloads/SHASUMS256.txt")"
  [ -n "$file" ] || fail "no $node_platform build of Node $node"
  fetch "https://nodejs.org/dist/latest-v$node.x/$file" "$downloads/$file"
  verify "$(awk -v f="$file" '$2 == f {print $1}' "$downloads/SHASUMS256.txt")" "$file"
  rm -rf "$tools/node" && mkdir -p "$tools/node"
  tar -xJf "$downloads/$file" -C "$tools/node" --strip-components=1
  mark_installed node "$node"
}

install_yarn() {
  installed yarn "$yarn" && return
  PATH="$tools/node/bin:$PATH" npm install --global --silent --ignore-scripts --prefix "$tools/yarn" "yarn@$yarn" || fail "yarn $yarn could not be installed from the npm registry (is the host on the cloud agent firewall allowlist?)"
  ln -sf "$tools/yarn/bin/yarn" "$tools/bin/yarn"
  mark_installed yarn "$yarn"
}

install_just() {
  installed just "$just" && return
  local file="just-$just-$rust_target_musl.tar.gz"
  local digest
  digest="$(github_digest casey/just "$just" "$file")"
  fetch "https://github.com/casey/just/releases/download/$just/$file" "$downloads/$file"
  verify "$digest" "$file"
  tar -xzf "$downloads/$file" -C "$tools/bin" just
  mark_installed just "$just"
}

install_uv() {
  installed uv "$uv" && return
  local file="uv-$rust_target_gnu.tar.gz"
  local digest
  digest="$(github_digest astral-sh/uv "$uv" "$file")"
  fetch "https://github.com/astral-sh/uv/releases/download/$uv/$file" "$downloads/$file"
  verify "$digest" "$file"
  tar -xzf "$downloads/$file" -C "$tools/bin" --strip-components=1
  mark_installed uv "$uv"
}

install_pyyaml() {
  installed pyyaml "$pyyaml" && return
  python3 -m venv "$tools/venv" || fail "python3 -m venv failed; ask the operator for a Python 3 with venv"
  "$tools/venv/bin/python" -m pip install --quiet --no-cache-dir "pyyaml==$pyyaml"
  mark_installed pyyaml "$pyyaml"
}

install_speckit() {
  installed spec-kit "$speckit" && return
  UV_CACHE_DIR="$uv_cache" UV_TOOL_DIR="$uv_tools" UV_TOOL_BIN_DIR="$tools/bin" UV_PYTHON_INSTALL_DIR="$uv_python" UV_PYTHON_BIN_DIR="$tools/bin" \
    "$tools/bin/uv" tool install --quiet --force specify-cli --from "git+https://github.com/github/spec-kit.git@$speckit"
  mark_installed spec-kit "$speckit"
}

write_env() {
  cat > "$tools/env.sh" << EOF
export HARNESS_TOOLS="$tools"
export PATH="$tools/venv/bin:$tools/node/bin:$tools/bin:\$PATH"
export UV_CACHE_DIR="$uv_cache"
export UV_TOOL_DIR="$uv_tools"
export UV_TOOL_BIN_DIR="$tools/bin"
export UV_PYTHON_INSTALL_DIR="$uv_python"
export UV_PYTHON_BIN_DIR="$tools/bin"
EOF
  for entry in "${session_dirs[@]}"; do printf 'export %s="%s"\n' "${entry%%=*}" "${entry#*=}"; done >> "$tools/env.sh"
}

export_to_github() {
  [ -n "${GITHUB_PATH:-}" ] && [ -n "${GITHUB_ENV:-}" ] || fail "--github needs GITHUB_PATH and GITHUB_ENV (GitHub Actions)"
  printf '%s\n' "$tools/bin" "$tools/node/bin" "$tools/venv/bin" >> "$GITHUB_PATH"
  {
    printf 'HARNESS_TOOLS=%s\n' "$tools"
    printf '%s\n' "${session_dirs[@]}"
    printf 'UV_CACHE_DIR=%s\nUV_TOOL_DIR=%s\nUV_TOOL_BIN_DIR=%s\nUV_PYTHON_INSTALL_DIR=%s\nUV_PYTHON_BIN_DIR=%s\n' "$uv_cache" "$uv_tools" "$tools/bin" "$uv_python" "$tools/bin"
  } >> "$GITHUB_ENV"
}

check_versions() {
  # shellcheck disable=SC1091 # generated by write_env just above
  source "$tools/env.sh"
  local missing_libraries
  missing_libraries=""
  [ "$os" = linux ] && missing_libraries="$(ldd "$tools/node/bin/node" 2> /dev/null | awk '/not found/ {print $1}' | paste -sd' ' -)"
  [ -z "$missing_libraries" ] || fail "node needs system libraries that are missing: $missing_libraries. They need the operator (package install), not sudo here."
  node --version | grep -q "^v$node\." || fail "node is not $node.x"
  [ "$(yarn --version)" = "$yarn" ] || fail "yarn is not $yarn"
  just --version | grep -q " $just\$" || fail "just is not $just"
  python -c "import yaml, sys; sys.exit(yaml.__version__ != '$pyyaml')" || fail "PyYAML is not $pyyaml"
  command -v specify > /dev/null || fail "specify (spec-kit) is missing"
}

install_node
install_yarn
install_just
install_uv
install_pyyaml
install_speckit
write_env
check_versions
[ "$mode" = "--github" ] && export_to_github
[ -d .githooks ] && [ -f .harness/bin/commit-hook.sh ] && git rev-parse --git-dir > /dev/null 2>&1 && bash .harness/bin/commit-hook.sh > /dev/null

echo "✓ harness toolchain in $tools. In every new shell run: source \"$tools/env.sh\""
command -v docker > /dev/null 2>&1 || echo "! docker is missing: the secret scan needs it. Ask the operator; never install it with sudo here."
