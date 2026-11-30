#!/bin/sh
# Kiro hook: stop API keys and .env files reaching the repo or the browser bundle.
# Kiro passes the hook event as JSON on stdin. Exit 2 blocks the tool call (PreToolUse);
# for PostFileSave the message on stderr goes back to the agent so it fixes the file.
# Plain POSIX sh + grep: no Node or Python, so it is safe to run on the host.
set -u
cd "$(git rev-parse --show-toplevel 2>/dev/null || pwd)" || exit 0
event=$(cat 2>/dev/null || true)

# PreToolUse on shell: only commits, adds and pushes need a check.
case "${1:-}" in
  --pre-shell)
    case "$event" in
      *"git commit"*|*"git add"*|*"git push"*) ;;
      *) exit 0 ;;
    esac
    ;;
esac

problems=""
add() { problems="${problems}
- $1"; }

# 1. No real .env file staged or tracked (only .env.example, with empty values).
if git ls-files --cached --others --exclude-standard 2>/dev/null | grep -E '(^|/)\.env(\.[^/]*)?$' | grep -v '\.env\.example$' >/dev/null; then
  add ".env file is staged or untracked-but-not-ignored. Only .env.example may be committed."
fi
# 2. The browser code never touches server secrets.
if grep -rnE 'MODEL_API_KEY|process\.env' src >/dev/null 2>&1; then
  add "src/ mentions MODEL_API_KEY or process.env. Server keys belong in api/ only: $(grep -rlE 'MODEL_API_KEY|process\.env' src | tr '\n' ' ')"
fi
if grep -rnE 'VITE_[A-Z_]*(KEY|SECRET|TOKEN)' src vite.config.ts .env.example >/dev/null 2>&1; then
  add "A VITE_ variable looks like a secret. VITE_ values are shipped to every browser."
fi
# 3. No key-shaped strings in tracked text files.
if git grep -nIE '(sk-[A-Za-z0-9]{20,}|Bearer [A-Za-z0-9._-]{24,}|MODEL_API_KEY=[^[:space:]]+|AKIA[0-9A-Z]{16})' -- ':!package-lock.json' ':!scripts/hooks/secret-guard.sh' >/dev/null 2>&1; then
  add "Key-shaped string in a tracked file: $(git grep -lIE '(sk-[A-Za-z0-9]{20,}|Bearer [A-Za-z0-9._-]{24,}|MODEL_API_KEY=[^[:space:]]+|AKIA[0-9A-Z]{16})' -- ':!package-lock.json' ':!scripts/hooks/secret-guard.sh' | tr '\n' ' ')"
fi
# 4. .kiro must never be ignored (Kiroween rule: it is part of the submission).
if git check-ignore -q .kiro/steering/product.md 2>/dev/null; then
  add ".kiro/ is git-ignored. Kiroween requires it in the repo."
fi

if [ -n "$problems" ]; then
  echo "secret-guard blocked this:${problems}" >&2
  exit 2
fi
exit 0
