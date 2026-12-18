#!/usr/bin/env bash
# Expose the local Kokoro API (127.0.0.1:8880) to the deployed Fly app.
# Usage:
#   bash tools/kokoro/tunnel.sh              # print the public URL and keep running
#   bash tools/kokoro/tunnel.sh --fly        # also set KOKORO_BASE on the Fly app
#   bash tools/kokoro/tunnel.sh --fly --test # ...and call /health through the tunnel first
# Stop with Ctrl-C. The quick-tunnel URL changes every run, so re-run with --fly after a restart.
set -euo pipefail

PORT="${KOKORO_PORT:-8880}"
APP="${FLY_APP:-forward-deployed-engineer}"
FLY=0
TEST=0
for arg in "$@"; do
  case "$arg" in
    --fly) FLY=1 ;;
    --test) TEST=1 ;;
    *) echo "unknown option: $arg" >&2; exit 2 ;;
  esac
done

command -v cloudflared >/dev/null 2>&1 || {
  echo "cloudflared is missing. Install it with:  brew install cloudflared" >&2
  exit 1
}

if ! curl -s -m 3 "http://127.0.0.1:${PORT}/health" >/dev/null 2>&1; then
  echo "Kokoro is not answering on 127.0.0.1:${PORT}." >&2
  echo "Start it first:  bash tools/kokoro/start.sh   (or the Fix button on /kokoro)" >&2
  exit 1
fi

LOG="$(mktemp -t kokoro-tunnel.XXXXXX)"
cleanup() {
  if [[ -n "${PID:-}" ]]; then kill "$PID" 2>/dev/null || true; fi
}
trap cleanup EXIT INT TERM

cloudflared tunnel --url "http://127.0.0.1:${PORT}" --no-autoupdate >"$LOG" 2>&1 &
PID=$!

URL=""
for _ in $(seq 1 90); do
  URL="$(grep -Eo 'https://[-a-z0-9]+\.trycloudflare\.com' "$LOG" | head -1 || true)"
  [ -n "$URL" ] && break
  sleep 1
done
if [ -z "$URL" ]; then
  echo "No tunnel URL after 90 s. cloudflared said:" >&2
  tail -30 "$LOG" >&2
  exit 1
fi

echo "$URL" > "$(dirname "$0")/../../.kokoro-tunnel"
echo "Tunnel: $URL"
echo "Kokoro base for the app: $URL"

if [ "$TEST" = 1 ]; then
  echo "Health through the tunnel:"
  curl -s -m 30 "$URL/health" || true
  echo
fi

if [ "$FLY" = 1 ]; then
  command -v fly >/dev/null 2>&1 || { echo "flyctl not found; set KOKORO_BASE manually." >&2; exit 1; }
  echo "Setting KOKORO_BASE on $APP (this restarts the app)…"
  fly secrets set KOKORO_BASE="$URL" -a "$APP"
  echo "Done. The hosted site will now reach this Mac while the tunnel stays open."
fi

echo "Keep this terminal open. Ctrl-C stops the tunnel and the hosted app loses Kokoro."
wait "$PID"
