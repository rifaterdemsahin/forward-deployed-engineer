#!/usr/bin/env bash
# Verifies the agent toolchain inside the E2B sandbox (baked as /usr/local/bin/fde-verify).
# Prints tool versions and key PRESENCE only; never prints a key value.
set -uo pipefail

ver() {
  if command -v "$1" >/dev/null 2>&1; then
    timeout 12 "$1" --version 2>&1 | head -1
  else
    echo "missing"
  fi
}

echo "node     $(node --version 2>/dev/null || echo missing)"
echo "npm      $(npm --version 2>/dev/null || echo missing)"
echo "python   $(python3 --version 2>&1 | head -1)"
for c in git ffmpeg ffprobe gh rg; do printf '%-8s %s\n' "$c" "$(command -v "$c" || echo missing)"; done
for a in claude codex kilo agy; do printf '%-8s %s\n' "$a" "$(ver "$a")"; done

for k in DEEPINFRA_API_KEY ANTHROPIC_API_KEY CLAUDE_CODE_OAUTH_TOKEN OPENAI_API_KEY CODEX_API_KEY GEMINI_API_KEY KILO_API_KEY GH_TOKEN; do
  if [ -n "${!k:-}" ]; then echo "key      $k set"; else echo "key      $k not-set"; fi
done

if [ -d /home/user/forward-deployed-engineer/.git ]; then
  echo "workspace /home/user/forward-deployed-engineer @ $(git -C /home/user/forward-deployed-engineer rev-parse --short HEAD 2>/dev/null || echo unknown)"
else
  echo "workspace missing (/home/user/forward-deployed-engineer)"
fi
