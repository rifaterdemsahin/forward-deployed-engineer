# `spec/` — Reusable Video Production Spec & Skill Kit (Claude Duet workspace)

This `spec/` folder is the reusable release-breakdown video kit. It was cloned from `rifaterdemsahin/local-ai-versus-apo` and adapted to this repo: a Claude Duet release explainer built from the source video transcript.

## Contents

- [`FRAMEWORK.md`](FRAMEWORK.md) — **This video's problem framework**: Survive & Thrive in the AI Age (inventory, archetypes, odds score).
- [`reference/FORMAT_ANALYSIS.md`](reference/FORMAT_ANALYSIS.md) — The real-problem-solved-with-AI format this video follows.
- [`MASTER_SPEC.md`](MASTER_SPEC.md) — Architecture, pipeline, script rules, visual rules, QA gate, and HyperFrames player spec.
- [`REUSABLE_PATTERNS.md`](REUSABLE_PATTERNS.md) — Scanned index of every reusable part (menu/favorites/footer, APIs, review/frames/Canva, render tools, templates) with files, contracts and carry-over steps.
- [`OPENTOONZ_MCP.md`](OPENTOONZ_MCP.md) — Animation X-sheet mapping from `/frames` to OpenToonz columns/cells/vector tweens, with CSV/JSON/API handoff and the MCP contract.
- [`CHANGELOG.md`](CHANGELOG.md) — Version history for the workspace.
- [`workflow.json`](workflow.json) — Production stages, tasks, live checks, and the after-every-change list.
- [`skills/claude-duet-video/SKILL.md`](skills/claude-duet-video/SKILL.md) — Step-by-step operating procedure for producing the video.
- [`skills/claude-duet-video/SETUP.md`](skills/claude-duet-video/SETUP.md) — Local macOS & Fly.io setup.
- [`skills/claude-duet-video/src/previs.py`](skills/claude-duet-video/src/previs.py) — Generates `public/previs/manifest.json` and mood boards.
- [`skills/claude-duet-video/example/`](skills/claude-duet-video/example/) — `script-ours.json` (v5: 8 scenes, ~3:15), `script-competitor.json` (structure-only beat sheet + our angle), `draft-initial.md`, `transcripts.md`.
- **Workspace pages that carry over:** `/changes` (curated log + live versions/activity), `/strategy` (pre-production go-ahead + copyable brief), `/okr` (delete a line → feedback), `/menu` (nav order), `/about` alias, and a shared feedback box injected on every page by `public/assets/feedback.js` (MASTER_SPEC §16).
- **Storyboard references:** `tools/fal/reference-images.mjs` + `public/storyboard/refs/` (cheap model first, better model for selects; MASTER_SPEC §6).
- **Kokoro:** `public/assets/kokoro.js`, per-scene listen buttons on `/script` and `/script?view=play`, diagnostics on `/kokoro`, and `tools/kokoro/tunnel.sh` for the hosted site (MASTER_SPEC §17).
- [`skills/claude-duet-video/prompts/shot-prompts.md`](skills/claude-duet-video/prompts/shot-prompts.md) — Prompt templates for background plates and B-roll.
- [`reference/MASTER_SPEC_v2.md`](reference/MASTER_SPEC_v2.md) — Earlier chart-paper explainer spec reference.
- [`templates/`](templates/README.md) — Template capture and `new-video` generator, with this repo's identity in `tokens.json`.
- `reviews/` — Editorial and script reviews.
- **Final snapshots:** when a video is final, `npm run spec:snapshot -- --label final` freezes this folder into `../spec-releases/<app>-v<version>-final/` (MASTER_SPEC §18). Start the next video from the live kit or from a snapshot.
- **Why page:** `/why` holds the rationale and a weighted planned/actual score for every video (MASTER_SPEC §18).

## Source material

- Video: <https://youtu.be/7chPHR49EA0> — "Anthropic Just Dropped their AI Assistant (HUGE UPDATE)".
- Repo transcripts: `transcripts/script.md`, `transcripts/script.txt`, `transcripts/*.en.srt` (auto captions, noisy — see the correction table in `skills/claude-duet-video/example/transcripts.md`).

## How to reuse for a new video

1. Copy `spec/` (plus `server.mjs`, `public/`, `tools/`) into the new video repo.
2. Replace `spec/skills/claude-duet-video/example/script-ours.json` with the new video's scenes, timing, and `vo` lines.
3. Replace the story-specific seeds that are **not** in the script file: `defaultStrategy()` in `server.mjs`, the `UNDERSTOOD`, `OPEN` and `OBJECTIVES` arrays in `public/okr.html`, and `public/data/changes.json`. Keep the APIs and the status/approval behaviour.
4. Update `review` in `spec/templates/tokens.json` with the new names, places and product numbers, then run `npm run templates:update` so the next `new-video` flags its own leftovers.
5. Update `PROMPTS` and `FEELING` in `spec/skills/claude-duet-video/src/previs.py` and run:
   ```bash
   python3 spec/skills/claude-duet-video/src/previs.py --manifest-only
   ```
6. Generate local Flux mood boards (`mflux-generate-flux2 --model flux2-klein-4b --quantize 4`) or DeepInfra frames (`DEEPINFRA_API_KEY=... python3 spec/skills/claude-duet-video/src/previs.py`).
7. Start Kokoro (`bash tools/kokoro/start.sh`) and synthesize all scene voiceovers:
   ```bash
   node tools/kokoro/generate-previs.mjs
   ```
8. Build & render with HyperFrames:
   ```bash
   node tools/hyperframes/build-composition.mjs
   cd public/video && npx hyperframes render --quality draft -o renders/duet-v1.mp4
   ```
9. Review on `/previs`, `/player`, `/review`, and `/sanity`, then deploy with `fly deploy -a <app>`. If you want hosted listening, run `bash tools/kokoro/tunnel.sh --fly --test` and leave it open.

## Adaptation notes

- Skill folder renamed `skool-intro-video` → `claude-duet-video`; every reference in the kit now points at it.
- Seed script replaced with the Claude Duet script (v5, 8 scenes, verified prices, ~3:15).
- `workflow.json` stages now describe a release breakdown (verify docs, capture the app, compare, publish to YouTube).
- `templates/tokens.json` carries this repo's identity (`claude-duet`, `Claude Duet`, the source URL). `templates/workspace/` is recaptured from this live workspace with `npm run templates:update`; `manifest.json` lists the lines that still carry this video's story.
- `public/data/changes.json` and the strategy/OKR seeds are per-video data, not code: replace them first when starting the next video.
