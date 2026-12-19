#!/usr/bin/env bash
# Co-Producer local environment (MASTER_SPEC §29).
# Reads existing keys from Azure Key Vault into THIS shell only; never prints values, never writes files.
#
#   source tools/coproducer/env.sh          # load keys (existing env vars win)
#   source tools/coproducer/env.sh --check  # load, then show which env vars are set
#   npm start                               # the local server now has E2B + DeepInfra + agent keys
#
# Vault: dp-kv-deliverypilot (override with FDE_KV). Requires `az login` on the creator's Mac.
_fde_kv() {
  local secret="$1" var="$2" val=""
  if [ -n "${!var:-}" ]; then return 0; fi
  command -v az >/dev/null 2>&1 || return 1
  val="$(az keyvault secret show --vault-name "${FDE_KV:-dp-kv-deliverypilot}" --name "$secret" --query value -o tsv 2>/dev/null || true)"
  [ -n "$val" ] && export "$var=$val"
  return 0
}
_fde_kv e2b-api-key E2B_API_KEY
_fde_kv deepinfra-api-key DEEPINFRA_API_KEY
_fde_kv CLAUDE-CODE-OAUTH-TOKEN CLAUDE_CODE_OAUTH_TOKEN
# The vault's ANTHROPIC-API-KEY is a placeholder; prefer the OAuth token when both exist.
if [ -z "${ANTHROPIC_API_KEY:-}" ] && [ -z "${CLAUDE_CODE_OAUTH_TOKEN:-}" ]; then _fde_kv ANTHROPIC-API-KEY ANTHROPIC_API_KEY; fi
_fde_kv OPENAI-API-KEY OPENAI_API_KEY
_fde_kv GEMINI-API-KEY-PRIMARY GEMINI_API_KEY
_fde_kv KILO-API-KEY KILO_API_KEY
_fde_kv github-cli-token GH_TOKEN
# Read-aloud voices (MASTER_SPEC §17.1): free Fish Audio S3 Pro + HeyGen Voice Turbo.
# A provider's own key wins; one OpenRouter key reaches both free models. First vault name found wins.
for _n in FISH-AUDIO-API-KEY FISH-API-KEY fish-audio-api-key; do _fde_kv "$_n" FISH_API_KEY; done
for _n in HEYGEN-API-KEY heygen-api-key; do _fde_kv "$_n" HEYGEN_API_KEY; done
for _n in OPENROUTER-API-KEY openrouter-api-key; do _fde_kv "$_n" OPENROUTER_API_KEY; done
unset _n
if [ -n "${GH_TOKEN:-}" ] && [ -z "${GITHUB_TOKEN:-}" ]; then export GITHUB_TOKEN="$GH_TOKEN"; fi
if [ -n "${OPENAI_API_KEY:-}" ] && [ -z "${CODEX_API_KEY:-}" ]; then export CODEX_API_KEY="$OPENAI_API_KEY"; fi
unset -f _fde_kv

export PATH="$HOME/.local/bin:/opt/homebrew/bin:$PATH"
export E2B_TEMPLATE="${E2B_TEMPLATE:-fde-coproducer}"
export COPRODUCER_MODEL="${COPRODUCER_MODEL:-deepseek-ai/DeepSeek-V4.1-Flash-1214}"

if [ "${1:-}" = "--check" ]; then
  echo "Co-Producer environment (values hidden):"
  for v in E2B_API_KEY DEEPINFRA_API_KEY ANTHROPIC_API_KEY CLAUDE_CODE_OAUTH_TOKEN OPENAI_API_KEY CODEX_API_KEY GEMINI_API_KEY KILO_API_KEY GH_TOKEN FISH_API_KEY HEYGEN_API_KEY OPENROUTER_API_KEY; do
    if [ -n "${!v:-}" ]; then echo "  set     $v"; else echo "  missing $v"; fi
  done
fi
