#!/usr/bin/env bash
# Turn Docker on (Colima on the Samsung drive when present, else Docker Desktop), then start Kokoro on :8880.
set -euo pipefail
source "$(dirname "$0")/env.sh"
if [ -n "${DOCKER_HOST:-}" ]; then
  if ! colima status >/dev/null 2>&1; then
    colima start --vm-type vz --vz-rosetta --cpu 2 --memory 4 --disk 40
  fi
fi
if ! docker info >/dev/null 2>&1; then
  echo "Docker is not running. Start Docker Desktop (open -a Docker) or mount /Volumes/Samsung/Kokoro-TTS, then retry." >&2
  exit 1
fi
if docker ps -a --format '{{.Names}}' | grep -qx kokoro; then
  docker start kokoro >/dev/null
else
  docker run -d --name kokoro -p 8880:8880 ghcr.io/remsky/kokoro-fastapi-cpu:latest >/dev/null
fi
echo "Kokoro API: http://localhost:8880/docs"
