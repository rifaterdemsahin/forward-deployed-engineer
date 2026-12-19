# Persistent Co-Producer sandbox template: fde-coproducer (MASTER_SPEC §29).
# Build from the repo root:  e2b template create fde-coproducer -p . -d e2b/e2b.Dockerfile
# No secrets are baked into the image. Agent keys are injected per exec from the local server
# (tools/coproducer/env.sh -> Key Vault) with `e2b sandbox exec -e KEY=VALUE`.
FROM e2bdev/base

USER root
ENV DEBIAN_FRONTEND=noninteractive

RUN apt-get update && apt-get install -y --no-install-recommends \
      ca-certificates curl gnupg git jq ffmpeg ripgrep bubblewrap \
      python3 python3-pip python3-venv build-essential \
    && rm -rf /var/lib/apt/lists/*

# Node 22 LTS (the base image ships Node 20 in /usr/local/bin, which shadows /usr/bin/node).
RUN curl -fsSL https://deb.nodesource.com/setup_22.x | bash - \
    && apt-get install -y --no-install-recommends nodejs \
    && rm -rf /var/lib/apt/lists/* \
    && rm -f /usr/local/bin/node /usr/local/bin/npm /usr/local/bin/npx /usr/local/bin/corepack /usr/local/bin/nodejs \
    && ln -sf /usr/bin/node /usr/local/bin/node \
    && ln -sf /usr/bin/npm /usr/local/bin/npm \
    && ln -sf /usr/bin/npx /usr/local/bin/npx \
    && node --version && npm --version

# Agent CLIs: Claude Code, Codex, Kilo Code (DeepSeek via DeepInfra).
RUN npm install -g @anthropic-ai/claude-code @openai/codex @kilocode/cli \
    && npm cache clean --force

# GitHub CLI (for cloning/pushing the workspace).
RUN mkdir -p -m 755 /etc/apt/keyrings \
    && curl -fsSL https://cli.github.com/packages/githubcli-archive-keyring.gpg -o /etc/apt/keyrings/githubcli-archive-keyring.gpg \
    && chmod go+r /etc/apt/keyrings/githubcli-archive-keyring.gpg \
    && echo "deb [arch=$(dpkg --print-architecture) signed-by=/etc/apt/keyrings/githubcli-archive-keyring.gpg] https://cli.github.com/packages stable main" > /etc/apt/sources.list.d/github-cli.list \
    && apt-get update && apt-get install -y --no-install-recommends gh \
    && rm -rf /var/lib/apt/lists/*

# Python image helpers used by the video pipeline.
RUN python3 -m pip install --no-cache-dir --break-system-packages pillow

# Co-Producer scripts (baked so the panel can run `fde-bootstrap` / `fde-verify` inside the sandbox).
COPY tools/coproducer/bootstrap.sh /usr/local/bin/fde-bootstrap
COPY tools/coproducer/verify.sh /usr/local/bin/fde-verify
RUN chmod +x /usr/local/bin/fde-bootstrap /usr/local/bin/fde-verify

# Public workspace snapshot so the default exec cwd exists; fde-bootstrap pulls updates at runtime.
USER user
ENV HOME=/home/user
ENV PATH=/home/user/.local/bin:/usr/local/bin:/usr/bin:/bin:/usr/local/games:/usr/games
RUN git clone --depth 1 https://github.com/rifaterdemsahin/forward-deployed-engineer.git /home/user/forward-deployed-engineer

# Antigravity CLI installs into ~/.local/bin for the user.
RUN curl -fsSL https://antigravity.google/cli | bash \
    && test -x /home/user/.local/bin/agy

# Keep the template lean; runtime state lives in the sandbox filesystem (pause/resume + snapshots).
USER user
WORKDIR /home/user/forward-deployed-engineer
