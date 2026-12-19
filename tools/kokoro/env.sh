#!/usr/bin/env bash
# Shared settings. Everything big (VM disk, images, model, Python env) lives on the Samsung drive
# when it is mounted; otherwise fall back to Docker Desktop at its default socket.
if [ -d /Volumes/Samsung/Kokoro-TTS ]; then
  export K=/Volumes/Samsung/Kokoro-TTS
  export LIMA_HOME=$K/lima
  export COLIMA_HOME=$K/colima
  export DOCKER_HOST=unix://$K/colima/default/docker.sock
  export DOCKER_CONFIG=$K/docker-config   # avoids the Docker Desktop credential helper
  export HF_HOME=$K/hf-cache
else
  export K="${K:-$HOME/.cache/kokoro-tts}"
  unset DOCKER_HOST DOCKER_CONFIG COLIMA_HOME LIMA_HOME
  export HF_HOME="${HF_HOME:-$HOME/.cache/huggingface}"
fi
export PATH=/opt/homebrew/bin:$PATH
