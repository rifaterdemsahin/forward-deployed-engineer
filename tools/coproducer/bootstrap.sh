#!/usr/bin/env bash
# Runs inside the E2B fde-coproducer sandbox (baked as /usr/local/bin/fde-bootstrap).
# Clones or fast-forwards the public workspace and writes agent configs that reference
# environment variables only — no key values are written to disk.
set -euo pipefail

REPO="${COPRODUCER_REPO:-https://github.com/rifaterdemsahin/forward-deployed-engineer.git}"
DIR="${COPRODUCER_WORKSPACE:-/home/user/forward-deployed-engineer}"
mkdir -p "$(dirname "$DIR")"
if [ -d "$DIR/.git" ]; then
  git -C "$DIR" remote set-url origin "$REPO"
  git -C "$DIR" pull --ff-only || echo "warn: git pull failed (keeping the local checkout)" >&2
else
  git clone --depth 1 "$REPO" "$DIR"
fi
cd "$DIR"
git config user.name "${GIT_AUTHOR_NAME:-Co-Producer Sandbox}"
git config user.email "${GIT_AUTHOR_EMAIL:-coproducer@local}"

# Kilo Code (CLI: kilo / kilocode): DeepSeek via DeepInfra, key read from the environment at runtime.
mkdir -p "$HOME/.config/kilo"
cat > "$HOME/.config/kilo/kilo.json" <<'JSON'
{
  "$schema": "https://app.kilo.ai/config.json",
  "model": "deepinfra/deepseek-ai/DeepSeek-V4.1-Flash-1214",
  "provider": {
    "deepinfra": {
      "options": { "apiKey": "{env:DEEPINFRA_API_KEY}" }
    }
  }
}
JSON

# Codex: minimal config; reads OPENAI_API_KEY from the environment.
mkdir -p "$HOME/.codex"
if [ ! -f "$HOME/.codex/config.toml" ]; then
  cat > "$HOME/.codex/config.toml" <<'TOML'
approval_policy = "on-request"
sandbox_mode = "workspace-write"
TOML
fi

# Claude Code: skip first-run onboarding; reads ANTHROPIC_API_KEY from the environment.
if [ ! -f "$HOME/.claude.json" ]; then
  printf '{"hasCompletedOnboarding":true,"theme":"dark"}\n' > "$HOME/.claude.json"
fi
mkdir -p "$HOME/.claude"

# Antigravity (agy): reads GEMINI_API_KEY from the environment.
mkdir -p "$HOME/.antigravity"

echo "Workspace: $DIR ($(git -C "$DIR" rev-parse --short HEAD 2>/dev/null || echo unknown))"
if [ -x /usr/local/bin/fde-verify ]; then /usr/local/bin/fde-verify; fi
