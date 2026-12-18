# `spec/` — Reusable Video Production Spec & Skill Kit

This `spec/` folder is a **portable, reusable video production specification and workspace kit**. It provides a full web-based production workspace (research, framework, script workshop, storyboard, previs, HyperFrames render, review, and publishing) backed by a zero-dependency Node.js server (`server.mjs`) and deployable to Fly.io.

---

## 🚀 Top-Level Prompt: How to Use This Kit in a New Video Project

Copy and paste this prompt to an AI coding agent when starting a new video production repository:

```text
Use this reusable video production spec: https://github.com/rifaterdemsahin/forward-deployed-engineer/tree/main/spec
1. Clone the `spec/` folder into this repository.
2. Start from any existing documents (`README.md`, notes, transcripts, or `index.html`) as your initial research.
3. Scaffold the workspace from `spec/templates/templates.mjs`:
   node spec/templates/templates.mjs new <dir> --title "<VIDEO_TITLE>" --app "<fly-app-name>" --premise "<ONE_PARAGRAPH_PREMISE>"
4. Update `/research` (`public/research.html`), `/notes` (`public/notes/` + `public/data/notes.json`), and the initial script (`spec/skills/claude-duet-video/example/script-ours.json`) with bidirectional links (`researchRefs` ↔ `.script-links`, spec §16.5).
5. Ensure every page has `📄 Export PDF` (`nav.js` + `site.css` `@media print` for workspace pages, and standalone `@media print` for any custom pages).
6. Run `npm run templates:update && npm run check` until all checks pass.
7. Start the local server on a port > 30000 (`PORT=30091 SYNC_URL=off node server.mjs`), deploy to Fly.io (`fly deploy -a <fly-app-name>`), add the live Fly.io links (`https://<fly-app-name>.fly.dev/`, `/research`, `/script`, `/notes`, `/healthz`) to `README.md`, commit, push, and open `/research` and `/script` in Google Chrome.
```

---

## Contents

- [`MASTER_SPEC.md`](MASTER_SPEC.md) — Architecture, pipeline, script rules, visual rules, QA gate, bidirectional research/script links (§16.5), PDF export (§5.1), and HyperFrames player spec.
- [`FRAMEWORK.md`](FRAMEWORK.md) — Reusable problem-solving framework template (`/framework`, `/research`, `/script`).
- [`REUSABLE_PATTERNS.md`](REUSABLE_PATTERNS.md) — Scanned index of every reusable part (menu/favorites/footer, APIs, review/frames/Canva, render tools, templates, PDF export) with files, contracts, and carry-over steps.
- [`OPENTOONZ_MCP.md`](OPENTOONZ_MCP.md) — Animation X-sheet mapping from `/frames` to OpenToonz columns/cells/vector tweens, with CSV/JSON/API handoff and the MCP contract.
- [`CHANGELOG.md`](CHANGELOG.md) — Version history for the workspace and kit.
- [`workflow.json`](workflow.json) — Production stages, tasks, live checks, and the after-every-change checklist.
- [`reference/FORMAT_ANALYSIS.md`](reference/FORMAT_ANALYSIS.md) — Reference video structure & format analysis.
- [`skills/claude-duet-video/SKILL.md`](skills/claude-duet-video/SKILL.md) — Step-by-step operating procedure for producing a video.
- [`skills/claude-duet-video/SETUP.md`](skills/claude-duet-video/SETUP.md) — Local macOS & Fly.io setup.
- [`skills/claude-duet-video/src/previs.py`](skills/claude-duet-video/src/previs.py) — Generates `public/previs/manifest.json` and mood boards.
- [`skills/claude-duet-video/example/`](skills/claude-duet-video/example/) — Seed scripts (`script-ours.json`, `script-competitor.json`), initial draft (`draft-initial.md`), and transcripts (`transcripts.md`).
- [`skills/claude-duet-video/prompts/shot-prompts.md`](skills/claude-duet-video/prompts/shot-prompts.md) — Prompt templates for background plates and B-roll.
- [`templates/README.md`](templates/README.md) — Template capture (`npm run templates:update`) and `new-video` generator (`npm run new-video`), with project tokens in `templates/tokens.json`.
- **Workspace pages that carry over:** `/research` (evidence + bidirectional script links), `/notes` (working docs), `/script` (editable script + screenplay/focus views), `/changes`, `/strategy`, `/okr`, `/menu`, `/spec-updates`, `/why`, and a shared feedback box + `📄 Export PDF` injected on every page by `public/assets/nav.js` (MASTER_SPEC §5.1, §16).
- **Final snapshots:** when a video is final, `npm run spec:snapshot -- --label final` freezes this folder into `../spec-releases/<app>-v<version>-final/` (MASTER_SPEC §18). Start the next video from the live kit or from a snapshot.

---

## How to Reuse for a New Video

1. **Scaffold or copy the kit:**
   - Recommended: run `node spec/templates/templates.mjs new ../my-new-video --title "My Video Title" --app my-new-video --premise "One paragraph on what it is about."`
   - Or copy `spec/`, `server.mjs`, `public/`, `tools/`, `package.json`, `Dockerfile`, and `fly.toml` into the new repo.
2. **Replace story-specific seeds:**
   - `spec/skills/claude-duet-video/example/script-ours.json` (your scenes, timing, `vo`, `onscreen`, `visual`, and `researchRefs`)
   - `public/research.html` (your evidence, diagrams, and `.script-links`)
   - `public/notes/` + `public/data/notes.json` (your field notes)
   - `defaultStrategy()` in `server.mjs`, `public/okr.html`, and `public/data/changes.json`
3. **Update tokens & templates:**
   - Update `spec/templates/tokens.json` with your video's title, app name, and review words, then run `npm run templates:update`.
   - Verify with `npm run check`.
4. **Previs & voiceover:**
   ```bash
   python3 spec/skills/claude-duet-video/src/previs.py --manifest-only
   bash tools/kokoro/start.sh
   node tools/kokoro/generate-previs.mjs
   ```
5. **Render with HyperFrames:**
   ```bash
   node tools/hyperframes/build-composition.mjs
   cd public/video && npx hyperframes render --quality draft -o renders/draft-v1.mp4
   ```
6. **Review & deploy to Fly.io:**
   ```bash
   fly apps create <app-name>
   fly volumes create dp_data --size 1 --region fra -a <app-name>
   fly deploy -a <app-name>
   ```
   Check `https://<app-name>.fly.dev/healthz` returns `{"ok":true}`.
