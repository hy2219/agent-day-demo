#!/usr/bin/env bash
set -euo pipefail

default_branch="$(for ref in origin/HEAD origin/main main; do git rev-parse --verify --quiet "$ref" && break; done || true)"
base="$( { [ -n "$default_branch" ] && git merge-base HEAD "$default_branch"; } 2> /dev/null || echo HEAD)"
changed="$( { git diff --name-only "$base" 2> /dev/null || true; git ls-files --others --exclude-standard; } | sort -u)"

touches() { printf '%s\n' "$changed" | grep -qE "$1"; }
pattern_of() { printf '%s' "$1" | sed 's/[][\\.*^$+?(){}|#/]/\\&/g'; }
has_script() { grep -q "\"$2\":" "$1"; }

for manifest in $(git ls-files '*package.json' | grep -v '^package.json$'); do
  package="$(dirname "$manifest")"
  touches "^$(pattern_of "$package")/" || continue
  if [ ! -d "$package/node_modules" ] && [ ! -d node_modules ]; then
    echo "quick-check: $package/ changed but its packages are not installed (just install), so it was not checked"
    exit 1
  fi
  for script in lint check-types; do
    if has_script "$manifest" "$script"; then
      yarn --cwd "$package" --silent "$script"
    else
      echo "quick-check: $package/ changed but has no $script script, so that check was skipped"
    fi
  done
done
node .harness/bin/code-rules.mjs
echo "quick-check passed"
