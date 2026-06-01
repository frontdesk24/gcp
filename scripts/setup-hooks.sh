#!/usr/bin/env bash
# Point this repo at .githooks so pre-push runs tests before push.
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT"

if ! git rev-parse --git-dir >/dev/null 2>&1; then
  echo "Not a git repository. Run 'git init' first, then: npm run setup:hooks"
  exit 1
fi

chmod +x .githooks/pre-push
git config core.hooksPath .githooks

echo "Git hooks enabled: core.hooksPath=.githooks"
echo "  pre-push → npm run test:all (backend + fe)"
