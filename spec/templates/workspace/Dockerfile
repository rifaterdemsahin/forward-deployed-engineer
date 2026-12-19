# Fly.io image: Node 22 + E2B CLI so the Co-Producer can drive E2B sandboxes from the cloud.
# The coding agents (Claude Code, Codex, Kilo Code, Antigravity) live in the fde-coproducer E2B template.
FROM node:22-bookworm-slim

WORKDIR /app
ENV NODE_ENV=production \
    PORT=8080 \
    DATA_DIR=/data

# tesseract: 🔤 OCR for the artifact images on /artifacts (spec §16.12).
RUN apt-get update && apt-get install -y --no-install-recommends tesseract-ocr tesseract-ocr-eng && rm -rf /var/lib/apt/lists/*

# E2B CLI requires Node >= 22.19 (for sandbox create/exec/list against e2b.dev).
RUN npm install -g @e2b/cli@2.23.0

COPY server.mjs package.json ./
COPY public ./public
COPY spec ./spec
COPY tools/setup ./tools/setup

RUN mkdir -p /data /home/node && chown -R node:node /data /home/node /app
USER node

EXPOSE 8080
CMD ["node", "server.mjs"]
