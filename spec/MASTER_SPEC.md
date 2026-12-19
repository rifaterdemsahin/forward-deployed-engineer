# 📐 MASTER_SPEC: Reusable Video Production & HyperFrames Kit

> **How to use this file:** This is the comprehensive, reusable master specification for producing **release-breakdown and explainer videos (this workspace: **Forward Deployed Engineer**). Everything in `spec/` is designed to be copied into any new video repository.
> **Living spec:** every new feature added to a workspace is written back here as a reusable pattern (see §11), so the next video starts with it.
> Setup & prerequisites: [`/prerequisites`](/prerequisites) · Kokoro guide & alerts: [`/kokoro`](/kokoro) · Workflow tracker & UML: [`/workflow`](/workflow) · Skill kit: [`spec/README.md`](/spec/README.md) · Agent rules: `AGENTS.md`
> **Spec version:** matches app `v0.7.59` (v0.7.59 §29 cloud `/coproducer` clickable local Mac links; v0.7.58 §29 Co-Producer setup & tests page `/coproducer` with live config, missing parts and tests; v0.7.57 §4, §6 v4 manifest draft render, previs mood boards + 6-scene VO; v0.7.56 §29 Co-Producer right-hand panel + persistent E2B sandbox; v0.7.55 §16, §17 highlight-and-read with Kokoro on every page; v0.7.54 §16.8 Kokoro section readers on `/competitor`; v0.7.53 §16.10 Producer UX & business fixes UX-01–UX-20: server-backed producer state, live readiness/business health/launch readiness, delivery format, shared iteration queue, live sanity, cost rollups; v0.7.32 §6.6 pinned comment page `/pinned-comment` in 🚀 Publish menu, `tools/youtube/pinned-comment.mjs`, Short packaging & pinned comment G3 checkpoints; v0.7.26 §27 kanban kept in sync with the finished work, What's left panel; v0.7.25 §23 voice clone is for fixes only, local and Fly; v0.7.23 §5.7 menu layout by usage + two-way flow bar, §23 voice clone for unrecorded gaps; v0.7.22 §26 spec updates with their rationale on `/spec-updates`; v0.7.19 §5.5.1 better key with the gear you have; v0.7.18 §22 where work runs, §23 A-roll shoot → first render, §24 spec coverage check, §21 checkpoints on their own page `/checkpoints`, deploys from GitHub Actions, shoot-day location "Home studio"; v0.7.17 §21 Lessons & prevention system: four gates, lessons register, issue inbox, `/lessons`; v0.7.14 §16.4 Reverse response decides what to shoot; v0.7.13 §5.5 Your Layout = the saved real room; v0.7.12 §5.3 face/hands hints, §5.6 noise check, footer "deployed … ago"; v0.7.11 §5.5 Studio room 2.10 m × 3.30 m + Sony ZV-1, §5.6 red-light check and Clear; see `spec/CHANGELOG.md`).

> **Before anything else on a new video:** pass checkpoint **G0** on [`/checkpoints`](/checkpoints) (§21). Every check there is a fix round a previous video paid for.

> **This workspace:** *Forward Deployed Engineer* (Dec 2026). Inherited from the kit and not yet rewritten for this video (lesson L18): problem framework in [`spec/FRAMEWORK.md`](FRAMEWORK.md), format in [`spec/reference/FORMAT_ANALYSIS.md`](reference/FORMAT_ANALYSIS.md), new page `/framework` (registered in `CLEAN_PAGES`, `nav.js`, `critic.js`).

---

## 0. Feature Index (what exists, where it's specified)

| Feature | Spec | Main files | Since |
|---|---|---|---|
| Live Docker / Kokoro checks on `/prerequisites` | §8 | `server.mjs` (`prereqStatus`), `public/prerequisites.html` | v1.0 |
| Kokoro guide, stages, notifications, try-it TTS | §8 | `public/kokoro.html`, `/api/kokoro/speak` | v1.1 |
| Animated, read-back-verified saves | §9 | `public/assets/save-status.js` | v1.1 |
| Autosave with one rolling version | §9 | `save-status.js` (`quiet`), `POST /api/scripts` (`autosave`, `replaceId`) | v1.2 |
| Workflow tracker, 🔔 bell, desktop reminders | §12 | `spec/workflow.json`, `/api/workflow`, `public/assets/bell.js`, `public/workflow.html` | v1.3 |
| Local ↔ Fly.io sync of script versions | §13 | `server.mjs` (`syncDoc`, `mergeVersions`, `/api/sync`) | v1.4 |
| README, AGENTS.md, definition of done, spec protocol | §10, §11 | `README.md`, `AGENTS.md` | v1.1 |
| Templates: capture the workspace, `new-video` with validation | §15 | `spec/templates/` (`templates.mjs`, `tokens.json`, `starter/`, `workspace/`) | v1.5 |
| `/about` alias + a feedback box on every page | §16 | `server.mjs`, `public/assets/feedback.js`, `nav.js` | v0.5 |
| `/changes` log, `/menu` manager, `/strategy` go-ahead, `/okr` line deletes → feedback | §16 | `public/changes.html`, `menu.html`, `strategy.html`, `okr.html`, `/api/menu`, `/api/strategy`, `/api/okr` | v0.8–v0.10 |
| Screenplay scene notes + Kokoro listen buttons + Mac tunnel | §17 | `/script?view=play`, `public/assets/kokoro.js`, `tools/kokoro/tunnel.sh` | v0.12–v0.14 |
| Review notes with guide images (`/review`) | §6 | `public/review.html` (`compressImage`, lightbox) | v0.32 |
| Frame-by-frame storyboard review (`/frames`) | §6 | `public/frames.html`, `tools/hyperframes/extract-frames.mjs`, `public/video/frames/`, `public/data/shotlist.json`, `/api/frames` | v0.33–v0.42 |
| Animation keyframes + OpenToonz X-sheet handoff (`/frames`) | §6 | `/api/animation`, `/api/animation/xsheet`, `spec/OPENTOONZ_MCP.md` | v0.43 |
| Storyboard + X-sheet PDF export (`/frames`) | §6 | `GET /api/frames.pdf?render=`, `buildStoryboardPdf`, `/frames` toolbar | v0.44 |
| X-sheet panel open in the left column under each frame image; exposure 1–900 frames | §6 | `/frames` `.fleft`, `/api/animation` clamp | v0.45 |
| Animatic player (X-sheet cells + tweens + sound + karaoke captions) and line-locked X-sheet cells | §6 | `public/assets/animatic.js`, `public/assets/xsheet-plan.mjs`, `/frames` | v0.46 |
| Animation descriptions + motion specs per frame: annotated motion still, Start/Mid/End poses, same motion in the animatic | §6 | `spec/animation/plan.json` → `tools/hyperframes/build-animation-plan.mjs` → `public/data/animation-plan.json`; `animatic.js` (`createView`/`drawView`/`motionSvg`/`moveList`) | v0.47 |
| Kokoro word timings → real sentence times, per-sentence frame grabs, 8–12-word caption cues | §2, §6 | `tools/kokoro/word-timings.mjs`, `tools/hyperframes/caption-cues.mjs`, `build-captions.mjs`, `extract-frames.mjs` | v0.46 |
| Canva PDF direction board (`/canva`) | §16 | `public/canva.html`, `/api/canva` + `/api/canva/file` + `/api/canva/direction.pdf`, `DATA_DIR/canva/source.pdf` | v0.34 |
| ⭐ Menu favorites (every page) | §16 | `public/assets/nav.js` (favorites group + star toggles), `/api/menu` `{favorites}` | v0.35 |
| Text-selection feedback + bulk prompt (`/feedback`) + 🔊 Read highlighted text with Kokoro on every page | §16, §17 | `public/assets/feedback.js` (`DuetFeedback`), `/api/page-feedback`, `public/feedback.html`, `public/assets/kokoro.js` | v0.40, v0.7.55 |
| Opt-in selection feedback for fields and overlays (`data-feedback`, `data-fb-section`) | §16 | `public/assets/feedback.js`, `/frames`, `animatic.js` | v0.48 |
| Story moves for the animatic (bars, curve, chips, inset, counter, fill, flywheel, bubble) | §6 | `public/assets/animatic.js`, `spec/animation/plan.json` | v0.49 |
| Text-free AI art under locally drawn slide text; slide regions feed the animation plan | §6 | `tools/fal/scene-art.mjs`, `tools/render/make-clean-assets.py` | v0.50 |
| Machine doctor (check-only installer pattern) + fake-machine evals | §8.1 | `tools/setup/doctor.sh`, `spec/evals/prereqs/`, `/prerequisites` | v0.51 |
| Build-ins on the spoken word (slide plates + `cover` moves) and the animatic rendered to MP4 | §6 | `make-clean-assets.py`, `plan.json` `builds`, `animatic-render.html`, `capture-animatic.mjs` | v0.52 |
| Connectors that arrive with their node (`link` moves), layout F (focus), `/changes` time + age | §6, §16 | `make-clean-assets.py` `link()`, `plan.json` builds `link`, `animatic.js`, `sync-changes.mjs` | v0.53 |
| `/render` status page with live capture progress and search | §6 | `public/render.html`, `GET /api/renders`, `<id>-animated.progress.json` | v0.53 |
| Presenter cards, outro, emoji labels, `clip` footage, `inset` `bare`/`until` | §6 | `tools/render/make-cards.py`, `initial-format-render.py` (photo + outro), `animatic.js` `clip`, `plan.json` | v0.56 |
| ⭐ Auto-favorite `/render` when a render starts | §6, §16 | `autoFavorite()` + `watchRenderStarts()` in `server.mjs`, `POST /api/menu/favorite`, both render tools | v0.54 |
| Keynote critic of the latest render (verdict per scene + live loops + computed motion numbers) | §6 | `public/critic.html`, `public/data/critique.json` | v0.52 |
| Version + last deployment in the footer (every page) | §16 | `nav.js` (`mountFootMeta`), `GET /api/version`, store `deploy` stamp | v0.36 |
| Stage deck PDF for Canva (`/canva`) | §16 | `buildStageDeckPdf` (frames + subtitle script), `GET/POST /api/canva/stage-deck` | v0.37–v0.38 |
| Render downloads on `/render` (draft, animated, mixed MP4 + JSON) | §6 | `public/render.html`, `GET /api/renders` | v0.55 |
| Presenter on screen, supporting visuals, B-roll `clip`, critic recommendations prompt box | §6 | `make-cards.py`, `public/video/assets/visuals/`, `/critic` `#recBox` | v0.56–v0.57 |
| Publish-ready polish: no chrome, locked `wide` camera, caption band clear, music + SFX mix at −14 LUFS (generated early via `fal.ai` `tools/fal/music-and-sfx.mjs` for initial renders too) | §6 | `tools/render/mix-audio.mjs`, `tools/fal/music-and-sfx.mjs`, `tools/render/aroll-render.mjs`, `animatic-render.html` (`SHOW_META`) | v0.58, v0.7.15 |
| Destructive actions confirm first (`/review` 🗑️ Clear all) | §6 | `public/review.html` | v0.58.1 |
| Review notes → next render loop (every note on `/review` becomes a numbered fix in the next version) | §6 | `/review`, `spec/animation/plan.json`, `critique.json` | v0.59 |
| YouTube thumbnail card (1280×720) generated with the cards, shown on `/review` and `/videos` | §6 | `make-cards.py` (`youtube-thumbnail.png`), `public/review.html`, `public/videos.html` | v0.59.1 |
| Presenter face on a designed thumbnail: cut out the headshot (rembg), strip profile-photo extras (green #OPENTOWORK band, side letters, logos), cover the placeholder silhouette, rim glow | §6 | `tools/render/compose-thumbnail.py`, `public/video/assets/thumbnail/` (base + headshot) → `public/video/assets/cards/youtube-thumbnail.png` | v0.4.0 |
| Native 1080p plates and frames; `dim` with `alpha` | §6 | `extract-frames.mjs`, `animatic.js`, `sanitizeMotion`, `build-animation-plan.mjs` | v0.60 |
| YouTube publish package on `/videos` (title, chaptered description, thumbnail, embed) | §6 | `public/videos.html` | v0.60.1 |
| External AI critique: prompt + versioned answers per render on `/critic` | §6 | `critique.json` `externalReviews`, `public/critic.html` | v0.61 |
| Publish stage pins `/videos` to ⭐ Favorites; `critic-ingest` workflow task | §12, §16 | `server.mjs` (`addMenuFavorite`), `spec/workflow.json` | v0.61.1–v0.61.2 |
| Paid-account checks on `/prerequisites` (cloud invoice link) | §8 | `public/prerequisites.html` | v0.61.3 |
| Final voice swap: any TTS that writes the `<ID>.mp3` + `<ID>.words.json` contract (fal.ai ElevenLabs for the final cut) | §6 | `public/video/assets/audio/` | v0.62 |
| Vertical Short from the final render (v2 `cards`: only voice-over items, hook first, CTA end card; vertical thumbnail) + `🚀 Publish` menu group (`/videos`, `/short`) | §5, §6.1 | `tools/render/make-short.mjs`, `spec/shorts/<id>.json`, `public/short.html`, `public/video/shorts/` | v0.64 |
| YouTube ads at minimum spend (≈$5 / £3.90 GBP cap): plan, estimate, readiness card, launch log, hourly spend guard (`/ads`); ad runbook page with launch-day ticks (`/ads-runbook`) — ported from claude-duet v0.67–v0.69.2 | §6.2 | `public/ads.html`, `public/ads-runbook.html`, `public/assets/ads-status.js`, `/api/ads*`, `spec/ads/RUNBOOK.md`, `spec/ads/GOOGLE_PASSKEYS.md`, `public/data/ads-launch.json` | v0.3.0 |
| `🔁 Retro` after the ad ends: performance (organic + paid) vs the Why goals, guided questions, tagged learnings, verdict, copyable AI-analysis prompt | §6.3 | `public/retro.html`, `/api/retro`, `defaultRetro()` | v0.3.0 |
| 🔎 Research top menu group + collapsible left side menu on every page | §5 | `public/assets/nav.js` (`groups`, `mountSideNav`), `public/assets/site.css` | v0.4.0 |
| `❔ Questions` page: three columns: questions (starters generated from the script, status, answers, AI prompt) · infographics · the current script | §16.1 | `public/questions.html`, `/api/questions`, `sanitizeQuestions()` | v0.4.0 |
| Frames reviewed before the render (`/frames?v=<render>` → `/review`), workflow task `frames-review` | §6 | `spec/workflow.json`, `public/frames.html` | v0.5.0 |
| Platform screenshots (Skool classroom, LinkedIn certifications) captured via Claude in Chrome into the shot list with image, source and date | §6 | `public/video/assets/broll/screens/`, `public/data/shotlist.json` `broll[].img`, `public/shotlist.html` | v0.5.0 |
| Shot-list screens in the frames (`screen` slide) + 🎞️ animations per scene in the shot list | §6 | `tools/render/slides.mjs` `screen()`, `tools/render/sync-shotlist-animations.mjs`, `shotlist.json` `animations` | v0.6.0 |
| `/frames` card layout: X-sheet under the player, START/MID/END strip under the feedback box | §6 | `public/frames.html` `.frame`, `posesHtml()` | v0.6.3 |
| 🎙️ Prompter: teleprompter on the latest script (wpm, mirror, full screen) | §5.3 | `public/prompter.html` | v0.7.0 |
| ⬇ Prompter PDF: big-type A4 reading copy of the latest script | §5.3 | `/api/prompter.pdf`, `buildPrompterPdf()` in `server.mjs` | v0.7.1 |
| 🎭 Delivery cues: one emoji + emotion per sentence on the Prompter and its PDF | §5.3 | `spec/render/emotions.json`, `public/assets/emoji/`, `tools/script/render-emoji.mjs` | v0.7.2 |
| 🟩 Studio: 2.10 m × 3.30 m green screen A-roll room planner (drag/rotate gear incl. desk, TV, pegboard, boom bar; Sony ZV-1 zoom FOV; diagnostics; better-key fix list) | §5.5, §5.5.1 | `public/studio.html`, `public/assets/studio-planner.html` | v0.7.3, v0.7.11, v0.7.19 |
| 🎬 Production: shoot-day board (day, gear check, per-scene status/takes) | §5.6 | `public/production.html`, `/api/production` | v0.7.3 |
| 👁 Page visibility: show/hide any page in both menus from /menu | §5 | `public/menu.html`, `applyHidden()` in `nav.js`, `/api/menu {hidden}` | v0.7.3 |
| 🎧 Prompter voice-over player: ElevenLabs (fal.ai) per scene + full MP3, Kokoro fallback, play/download, mobile | §5.3 | `public/prompter.html`, `tools/fal/elevenlabs-vo.mjs`, `public/video/assets/audio/elevenlabs/` | v0.7.4 |
| 🔗 UML dependency diagram, feedback per connection | §5.4 | `public/dependencies.html`, `/api/dependencies {edges}` | v0.7.4 |
| 🕸️ Script dependencies: live map of every place the script feeds, in sync / stale | §5.4 | `public/dependencies.html`, `/api/dependencies`, `tools/script/push-script-version.mjs` | v0.7.1 |
| Media opens in a modal (images/videos never open a tab) | §5.2 | `public/assets/media-modal.js` | v0.6.3 |
| Shot gate (proposed → frames approved → render) + generated-shot guardrails (Canva first, fal.ai second, key in Key Vault) | §6 | `shotlist.json` `broll[].status/generator`, `public/frames.html` shot strip, `public/video/assets/generated/` | v0.6.0 |
| `🗒️ Notes` page: the creator's working docs (files in `public/notes/`, list in `public/data/notes.json`, preview + download), linked from `/research` | §16.3 | `public/notes.html`, `public/data/notes.json`, `public/notes/` | v0.3.0 |
| `😀 Emojis` page: emoji dictionary (one concept = one emoji) + usage across plan, script and menu + consistency check | §16.2 | `public/emojis.html`, `/api/emojis`, `sanitizeEmojis()`, `defaultEmojis()` | v0.5.0 |
| `💸 Cost` ledger: 📣 ads (live from `/api/ads`) · ⏳ time · 🎨 AI generation · 🤖 AI subscriptions · 🏗️ infrastructure | §18.1 | `public/cost.html`, `/api/cost`, `sanitizeCost()`, `defaultCost()` | v0.5.0 |
| `📄 Export PDF` on every page (print dialog → Save as PDF, light print theme, overlays hidden, dated file name) | §5.1 | `public/assets/nav.js` `mountPdfExport()`, `public/assets/site.css` `@media print` | v0.6.0 |
| Script **focus view**: black-and-white reading view of the latest script, select-to-annotate kept, 🔊 Read per scene, print | §20 | `public/script.html` (`?view=focus` block), `feedback.js` opt-in (`data-feedback`, `data-fb-section`), `kokoro.js` | v0.1–v0.2 |
| 🚦 Checkpoints + 🧠 Lessons: four gates (G0 before script · G1 before shoot · G2 after shoot · G3 before online), lessons register with root cause and enforcing file, issue inbox, `npm run check` validation | §21 | `public/checkpoints.html`, `public/lessons.html`, `public/assets/lessons.js`, `public/data/lessons.json`, `/api/lessons`, `spec/LESSONS.md`, `tools/spec/lessons.mjs` | v0.7.17–v0.7.18 |
| 🧭 Where work runs (cloud agent / Mac via Remote Control / GitHub Actions / delegated local agent) | §22 | AGENTS.md *Project facts* | v0.7.18 |
| 🎬 A-roll from the shoot to the first render: delegation prompt, sync, key, cut, caption and edit-log defaults; `audioFile` voice-clone cutlist gap fills | §23 | `tools/render/aroll-render.mjs` (A-roll branch), `<id>-edit-log.md`, `spec/render/aroll-v12-cutlist.json`, `public/video/assets/audio/voice-clone/` | v0.7.18, v0.7.21 |
| 🎨 Color-coded `/frames` transitions (`shotKey` / `slide` borders and change pills) | §6 | `public/frames.html`, `tools/hyperframes/extract-frames.mjs` | v0.7.21 |
| ✅ Spec coverage check: every page, API, tool, asset, data file and spec doc must be named in the spec | §24 | `tools/spec/coverage.mjs` (in `npm run check`) | v0.7.18 |
| 🗂️ Kanban kept in sync with the work: repo cards in `public/data/kanban.json` merged into the saved board (forward-only, your moves win), 📌 What's left by owner | §27 | `public/kanban.html`, `public/data/kanban.json`, `/api/kanban` (`mergeKanban`) | v0.7.26 |
| 📜 Spec updates with their rationale: every version's what / why / prompted by, enforced by `npm run check` | §26 | `public/spec-updates.html`, `public/data/spec-updates.json`, `tools/spec/coverage.mjs` | v0.7.22 |
| 🧭 Menu layout 2 (production order, ranked by usage) + flow bar on every page (previous / next step, related pages, always two-way) | §5.7 | `public/assets/nav.js` (`groups`, `mountFlowBar`), `site.css` `.flow-bar`, store `menu.layout` | v0.7.23 |
| 🗣️ Voice clone for unrecorded audio gaps only (external tool, Mac localhost:30089 or its Fly deploy) | §23 | `public/tools.html#voice-clone`, <https://github.com/rifaterdemsahin/voice-clone> | v0.7.23, v0.7.25 |
| 🚀 Deploy from GitHub Actions on every merge to main (`npm run check` → `flyctl deploy` → `/healthz` version check), Fly token as repo secret `FLY_API_TOKEN` | §10, §21 (L03) | `.github/workflows/fly-deploy.yml` | v0.7.18 |
| `❓ Why` page: rationale + weighted planned/actual score; final spec snapshot (`npm run spec:snapshot`) | §18 | `public/why.html`, `/api/why`, `tools/spec/snapshot.mjs`, `spec-releases/`, `public/data/spec-releases.json` | v0.63 |
| ✨ Generations ledger: complete asset catalog (`voice-clone`, `tts`, `image`, `video`, `thumbnail`, `music`, `sfx`), type filter chips, inline players, copyable IDs, filtered ZIP | §6.5 | `public/generations.html`, `public/data/generations.json`, `/api/generations.zip` | v0.7.23 |
| 🧲 Curiosity packaging: open-loop thumbnail + `≤70`-char title + curiosity description + live `/videos` editor | §6.4 | `spec/render/packaging.json`, `tools/render/build-thumbnail.mjs`, `public/videos.html`, `/api/publish`, `public/video/assets/thumbnail/presenter-source.jpg` | v0.7.22 |
| 🖨️ Checkpointed Review PDF Sign-off, Azure Storage release backup & YouTube uploader + claims gate | §28, §28.1 | `public/checkpoints.html`, `public/assets/lessons.js`, `/api/azure/backup`, `tools/azure/save-release.mjs`, `public/data/azure-release.json`, `tools/youtube/upload.mjs`, `tools/youtube/claims-gate.mjs` | v0.7.27–v0.7.30 |
| `📌 Pinned comment` manager & Short packaging G3 gates (`🚀 Publish` menu) | §6.6 | `public/pinned-comment.html`, `GET/POST /api/pinned-comment`, `tools/youtube/pinned-comment.mjs`, `public/data/lessons.json` (`g3-short-packaging`, `g3-pinned-comment`) | v0.7.32 |
| `🧭 UX & Business Audit` (`/ux-audit`) + left-menu drag-and-drop + 8-stage workflow (`research`, `review`, `retro`) | §5, §12, §16.9 | `public/ux-audit.html`, `public/data/ux-audit.json`, `GET/POST /api/ux-audit`, `public/assets/nav.js`, `spec/workflow.json` | v0.7.50 |
| 🛠️ Producer UX & business fixes (UX-01–UX-20): server-backed notes/ticks/verified facts, live readiness, Business Health, Launch Readiness, delivery length/format, shared iteration queue, live sanity, cost rollups | §16.10 | `server.mjs` (`/api/readiness`, `/api/business-health`, `/api/launch-readiness`, `/api/research`, `/api/inspiration`, `/api/delivery`, `/api/script-notes`, `/api/previs`, `/api/avatar`, `/api/layouts`, `/api/iteration`, `/api/sanity`), `public/assets/business-health.js`, `public/assets/launch-readiness.js`, `public/assets/delivery-format.js`, `public/assets/iteration-queue.js`, `public/assets/markdown.js`, `public/data/competitor-reference.json`, `public/data/competitor2-reference.json` | v0.7.53 |
| Kokoro read buttons on `/competitor`: one 🔊 Read per section + Read premise / Read all / Stop, reads the current filter/data, highlights the active section, hidden in print | §16.8, §17 | `public/competitor.html`, `public/assets/kokoro.js`, `public/assets/site.css` | v0.7.54 |
| 🤝 Co-Producer right-hand panel + persistent E2B sandbox (`fde-coproducer`): Stage · Chat · Files · Runs · Learn, safe workspace file CRUD, DeepSeek via DeepInfra, Claude Code / Codex / Kilo Code / Antigravity, per-exec Key Vault keys, local-only gate; `/coproducer` setup & tests page | §29 | `public/assets/coproducer.js`, `public/assets/coproducer.css`, `public/coproducer.html`, `server.mjs` (`/api/co-producer/*`), `e2b/e2b.Dockerfile`, `tools/coproducer/env.sh`, `tools/coproducer/bootstrap.sh`, `tools/coproducer/verify.sh` | v0.7.58 |

**Portable index:** [`spec/REUSABLE_PATTERNS.md`](REUSABLE_PATTERNS.md) is the consolidated, scanned catalogue of every reusable part (files, API contract, reuse steps); update it when a pattern is added or changed.

---

## 1. Purpose & Core Philosophy

Produce high-trust, **1920×1080 (30 fps)** landscape videos combining:
- **Zero-cost Phase 1 iteration** using local **Kokoro TTS** (Docker `:8880`) and local **Apple Silicon Flux** (`mflux` / `flux2-klein-4b`) + **HyperFrames** (`HTML + CSS + GSAP` -> MP4).
- **Clear, anti-hype messaging**: honest claims traced to source copy, no fabricated results or get-rich-quick promises.
- **Two-path / audience clarity** (e.g., **Path A** for builders & business owners; **Path B** for Forward Deployed Engineers & enterprise contractors).
- **Phase 2 final polish**: replacing previs mood boards with real face-cam **A-roll**, real screen recordings, and real community **B-roll**.

---

## 2. Design System & Video Format

| Property | Standard |
|---|---|
| **Resolution & FPS** | `1920×1080` (16:9 landscape), `30 fps`, H.264 + AAC |
| **Color Palette** | Background `#0b1020` (deep navy) · Panels `#101a33` · Brand `#f59e0b` (amber) · Accent `#38bdf8` (cyan) · OK `#34d399` (emerald) |
| **Render Engine** | [HyperFrames](https://hyperframes.heygen.com): HTML + CSS + GSAP on a paused, seekable timeline → MP4 |
| **Subtitles** | **Animated, timed subtitles** (8–12 words per beat) in the bottom safe zone — never a static bottom text box. A cue never crosses a sentence end; punctuation stays on its word; numbers use the script's spelling; a sentence under 8 words stays whole (two may share a cue up to 12); a 13–15-word sentence splits at its clause break. For A-roll renders (`tools/render/aroll-render.mjs`), **always correct Whisper ASR errors against `spec/render/screenplay.mjs` + domain dictionary**, and animate each spoken word in **red (`#dc2626`) inside a crisp white pill with drop shadow and non-overlapping spacing**. |
| **A-Roll & Audio Cuts** | **Last-take-only + silence removal**: when the speaker repeats a line, keep only the final clean take; trim silent gaps `> 0.25 s` and apply smooth `30 ms` audio fades. Match source crop aspect ratio to the target panel (`zero stretch`) and allow gesturing hands to extend cleanly outside the A-roll panel box. |
| **Generations Ledger** | Every completed project generation (`voice-clone`, `tts`, `image`, `video`, `thumbnail`, `music`, `sfx`) is logged with `id`, `scene`, `model`, `costUsd`, `prompt`, `rationale`, `file`, and `usedIn` on `/generations` (`public/generations.html`, placed between `/frames` and `/review`), with type filter dropdown + synced clickable count chips (`#typeChips`), usage filter, copyable IDs, inline audio/video/modal players, and type-filtered ZIP download (§6.5). |
| **Lower-Thirds** | Animated concept & identity bars (e.g., Presenter Name + LinkedIn, `DELIVERY PILOT`, `IKIGAI`, `FORWARD DEPLOYED ENGINEER`) |
| **Motion Graphics** | Scene-matched SVG/HTML overlays (inversion panels, price bars, ranking podium, decision tree, capability cards) |

---

## 3. Repository & Workspace Architecture

Every video workspace follows this layout so `spec/` and `tools/` are 100% portable:

```text
<video-repo>/
├── server.mjs                        # Zero-dependency Node HTTP server: static pages + JSON APIs (§3.1), sync (§13)
├── README.md                         # Human entry point: links (incl. Fly.io), quick start, API, deploy
├── AGENTS.md                         # Rules for AI coding agents (architecture, honesty, workflow, done)
├── package.json                      # App version (stamped into HTML & /healthz) + `npm run check`
├── Dockerfile & fly.toml             # Fly.io container deployment + persistent /data volume
├── spec/                             # ♻️ REUSABLE KIT (copy this folder to start a new video)
│   ├── README.md                     # Quick-start guide for reusing spec/ on a new video
│   ├── MASTER_SPEC.md                # This master specification
│   ├── CHANGELOG.md                  # Versioned release log
│   ├── workflow.json                 # Production stages, tasks, live checks, after-every-change list (§12)
│   ├── templates/                    # §15: templates.mjs (update/check/new/test), tokens.json, starter/ (index, _blank page, workflow), workspace/ (generated), manifest.json
│   ├── reference/MASTER_SPEC_v2.md   # Legacy chart-paper spec reference
│   ├── reviews/                      # Editorial & script reviews
│   └── skills/claude-duet-video/     # SKILL.md, SETUP.md, example/ (script-ours.json, script-competitor.json), prompts/, src/previs.py
├── tools/
│   ├── kokoro/                       # start.sh, stop.sh, test.sh, env.sh (Samsung drive), generate-previs.mjs, generate-captioned.mjs
│   └── hyperframes/                  # build-composition.mjs (compiles manifest + Kokoro MP3s -> HyperFrames index.html)
├── public/
│   ├── assets/                       # site.css, nav.js (4-group menu), save-status.js (animated save + verify), bell.js (🔔 workflow reminders), critic.js, presenter-1.png
│   ├── previs/                       # manifest.json, generated/ (Flux PNGs), footage/ (JPGs), audio/ (Kokoro MP3s)
│   ├── video/                        # HyperFrames project: index.html, player.html (/player), scenes.json, assets/, renders/
│   └── *.html                        # Workspace pages (see §5)
└── data/                             # Runtime store scripts.json + canva/source.pdf: script versions, activity, currentPage, workflow progress, Canva direction (Fly volume dp_data in production; git-ignored)
```

### 3.1 API reference

| Endpoint | Method | Purpose | Spec |
|---|---|---|---|
| `/healthz` | GET | `{ ok, version }` | – |
| `/api/scripts?doc=ours\|competitor` | GET | Versions + seed `meta {title, format, source, channel, duration, url, links}`; on a local server, pulls from Fly first (`sync` in response) | §13 |
| `/api/scripts?doc=` | POST | `{ scenes, notes?, label?, autosave?, replaceId? }` → version + `storage` + `total` + `sync` | §9, §13 |
| `/api/sync?doc=` | POST | `{ versions[] }`: merge into the shared copy | §13 |
| `/api/workflow` | GET, POST | Stage tracker state + live checks / `{ current? \| task? \| note? }` | §12 |
| `/api/prereq-status` | GET | Docker, Kokoro container, API and voices, plus `tools` (the doctor report) | §8, §8.1 |
| `/api/kokoro/speak` | POST | `{ text, voice, speed }` → `audio/mpeg` | §8 |
| `/api/activity` | GET, POST | Activity feed (saves, syncs, workflow changes) | §12 |
| `/api/current-page` | GET, POST | The 📌 marked page shown in the nav pill | §5 |
| `/api/lessons` | GET, POST | Gate ticks, gate notes and the issue inbox `{checks{id:bool}, notes{id:text}, inbox[{id,at,area,text,done}], note?}` (clamped; lessons themselves are `public/data/lessons.json`) | §21 |
| `/api/generations.zip` | GET | Generated assets in `public/data/generations.json` matching optional `?kind=<type>&used=<all|used|unused>&q=<text>` filters as one ZIP | §6.5 |
| `/api/frame-feedback`, `/api/shotlist` | GET, POST | Per-frame notes, shot list; `/api/shotlist` GET includes `references {picks, notes, edits, general, updatedAt}` and POST `kind:'reference'` saves reference picks/notes/edits | §6 |
| `/api/menu` | GET, POST | `{ order: { group: [keys] }, favorites: [keys] }` for the nav manager; order-only posts keep favorites; auto-saved with a note |
| `/api/menu/favorite` | POST | `{ key, reason }` → `{ added, favorites }`: adds one page key (must be in `CLEAN_PAGES`) to the favorites, idempotent; render tools call it when a render starts | §16 |
| `/api/version` | GET | `{ version, deployedAt, machine, host, startedAt, fly }`: the persisted deploy stamp for the footer | §16 |
| `/api/page-feedback` | GET, POST, DELETE | Text-selection + page annotations `{id,page,pageLabel,section,quote,note,priority,status,createdAt}`; POST creates or updates by `id`, DELETE `?id=` removes | §16 |
| `/api/frames` | GET, POST, DELETE | Manual storyboard frames for a render: `GET ?render=` lists, `POST {render,t,line,image}` creates/updates (JPEG ≤2.5 MB, image optional on update), `DELETE ?render=&id=` removes | §6 |
| `/api/frame-image` | GET | Streams the stored JPEG for a manual frame (`?render=&id=`) | §6 |
| `/api/animation` | GET, POST | Per-frame X-sheet state `store.animations[render][key]`: exposure (1–900 frames), layer, keyframe, action, tween, note | §6 |
| `/api/animation/xsheet` | GET | Merged generated + manual X-sheet rows for OpenToonz (`?render=`): frame, exposure, layer, keyframe, action, tween, note, scene | §6 |
| `/api/frames.pdf` | GET | Storyboard + X-sheet PDF (`?render=`): cover + one 16:9 page per frame with its image, sentence/beat and keyframe columns | §6 |
| `/api/canva` | GET, POST | Canva direction metadata `{file, notes, directions}`; POST `{pdf:base64?, name?, notes?, directions?}` (PDF ≤12 MB) | §16 |
| `/api/canva/file` | GET, DELETE | The imported source PDF (`?download=1` attachment), or remove it | §16 |
| `/api/canva/direction.pdf` | GET | Generated direction brief PDF (notes + per-scene direction) | §16 |
| `/api/canva/stage-deck` | GET, POST | 16:9 stage-deck PDF (cover, status, script, per-scene slides, review, fixes, direction); POST also places it as the source PDF (≤12 MB cap applies) | §16 |
| `/api/why` | GET, POST | Why-page rationale `{question, video, rationale, criteria:[{id,emoji,name,weight,planned,actual,note}]}` + computed `totals {planned, actual}` (0–100); scores clamp to 0–5 in 0.5 steps | §18 |
| `/api/ads` | GET, POST | YouTube ads plan `{route, video, campaignName, currency, totalCap, dailyBudget, format, goal, cpvLow, cpvHigh, maxCpv, countries, languages, ages, keywords, excludeOwnAudience, excludeKids, headline, line1, line2, alertEmail, results}` + computed `estimate`; all numbers clamped (cap ≤ 100 000 in the account currency), daily ≤ total | §6.2 |
| `/api/ads/guard.js` | GET | Google Ads Script from the saved plan: pauses matching video campaigns at the lifetime or daily cap (pause only) | §6.2 |
| `/api/ads/status` | GET | Ads readiness `{ok, done, total, campaignName, checks:[{id,label,kind:auto|manual,required,ok,detail,link?}]}` (plan + YouTube oEmbed, 4 s fail-soft; manual ticks from store `adsPrereqs`) | §6.2 |
| `/api/ads/prereqs` | POST | Tick a manual ads step `{id, done}` (id in `ADS_MANUAL`); returns the new status | §6.2 |
| `/api/retro` | GET, POST | Retro `{video, publishedAt, adStart, adEnd, reviewedAt, metrics:{views, watchHours, avgViewPct, avgViewSec, impressions, ctrPct, subscribers, likes, comments, shares, communityJoins, communityPosts, baselineViews}, answers:{<question id>:text}, learnings:[{id,text,tag,keep}], verdict: scale|iterate|stop}`; GET adds `questions`, live `ads` (+estimate), `why` totals and `cost` (total + cost per view inputs) | §6.3 |
| `/api/pinned-comment` | GET, POST | Community pinned comment plans for the main video and Shorts `{communityName, communityUrl, items:[{id,kind,label,videoId,url,studioCommentsUrl,text,posted,pinned,commentId,note}], updatedAt}`; all items pinned auto-ticks `g3-pinned-comment` | §6.6 |
| `/api/readiness` | GET | Live per-page readiness `{generatedAt, pages:[{key,title,href,score,readiness,strengths,gaps,next}]}` from saved producer state (replaces hardcoded % badges in the menu and Critic strip) | §16.10 |
| `/api/business-health` | GET | One Business Health payload `{why, cost, ads, retro, script, delivery}`: Why planned/actual, total cost + opportunity cost, ad readiness, retro verdict | §16.10 |
| `/api/launch-readiness` | GET | One launch/G3 gate payload `{ok, passed, total, latestRender, checks:[{id,label,ok,detail,href}]}` (Review PDF, Azure backup, Short cut, pinned comment, ad cap, G3 ticks) | §16.10 |
| `/api/research` | GET, POST | Verified-today facts `{verified:{factId:{ok,at}}, facts[], updatedAt}`; POST clamps to known fact ids | §16.10 |
| `/api/inspiration` | GET, POST | Beat notes + general direction `{notes:{beatId:text}, general, updatedAt}` | §16.10 |
| `/api/delivery` | GET, POST | Delivery length/format `{format: long-short|3-minute|6-minute|12-minute|45-minute, minutes, label, updatedAt}` | §16.10 |
| `/api/script-notes` | GET, POST | Screenplay/rehearsal notes `{general, scenes:{sceneId:text}, updatedAt}` | §16.10 |
| `/api/previs` | GET, POST | Previs notes `{notes:{general, scenes:{frameId:text}}, updatedAt}` | §16.10 |
| `/api/avatar` | GET, POST | Optional avatar clip checks `{done:{clipId:bool}, updatedAt}`; finished clips also appear on `/generations` | §16.10 |
| `/api/layouts` | GET, POST | Server-saved layouts `{kind: studio|storyboard|format|ads-runbook, data, updatedAt}` | §16.10 |
| `/api/iteration` | GET, POST | One shared server-saved iteration/fix queue `{items:[{id,title,note,scene,source,render,status,createdAt,updatedAt}], latestRender, updatedAt}` linked to the render version | §16.10 |
| `/api/sanity` | GET | Live script/render sanity `{ok, checks:[{id,label,ok,detail}], script:{label,scenes,words,gaps}, renders:[...], generatedAt}` | §16.10 |
| `/api/questions` | GET, POST | Script questions `{items:[{id, scene: S<n>|all, kind: claim|viewer|story|honesty|visual|own, text, answer, status: open|answered|parked, createdAt}]}` (≤300, text ≤800, answer ≤4000) | §16.1 |
| `/api/emojis` | GET, POST | Emoji dictionary `{items:[{id, emoji, word, note}]}` (≤200, emoji ≤16, word ≤40, note ≤200; seeds in `defaultEmojis()`) | §16.2 |
| `/api/cost` | GET, POST | Cost ledger `{hourlyRate, gbpToUsd, lines:[{id, cat: time|aigen|subs|infra, name, qty, amount, currency: USD|GBP, share 0–100, status: estimate|actual, note}]}` (≤200 lines); GET adds `ads {currency, totalCap, spend, campaignName}` from `/api/ads` and `summary {assetLines, assetTotalUsd, totalUsd, ledgerTotalUsd, totals, confirmLines, script, opportunity}` | §18.1 |
| `/api/strategy` | GET, POST | Pre-production items `{id,title,detail,note,status}` + `brief`; when every item is approved, POST auto-ticks workflow task `script.strategy` | §16, §16.10 |
| `/api/okr` | GET, POST | `{ hidden: [lineIds], progress: {ticks, rounds, notes, total, updatedAt} }` for deleted OKR lines and server-saved progress (deletes also log feedback) | §16 |
| `/api/kokoro/start`, `/api/kokoro/restart` | POST | Local-only: start/restart the container (501 on Fly) | §17 |
| `/api/kokoro/ext-test` | POST | Sends the exact extension payload to `/v1/audio/speech`; returns status, bytes, ms | §17 |
| `/api/co-producer/state` | GET | Co-Producer panel state: stage summary, next task, stages, script, open kanban cards, sandbox status, learning checkpoints, recent chat/jobs (local-only unless `COPRODUCER_TOKEN` is set) | §29 |
| `/api/co-producer/chat` | GET, POST | Chat history / `{message}` → DeepSeek via DeepInfra reply (fallback: deterministic local producer reply) | §29 |
| `/api/co-producer/files`, `/api/co-producer/file` | GET, POST, DELETE | Safe workspace browser/read/write/delete (`?path=`, `{path, content, confirm}`; root `data/`, `.git`, `.env*`, keys and logs blocked; overwrite/delete require `confirm:true`) | §29 |
| `/api/co-producer/jobs` | GET | Recent E2B exec jobs (capped 40) | §29 |
| `/api/co-producer/exec` | POST | `{cmd, cwd?, timeout?}` → run in the E2B sandbox with agent keys injected per exec | §29 |
| `/api/co-producer/sandbox` | GET, POST | Sandbox/template status / `{action: create\|status\|resume\|pause\|snapshot\|kill}` (`kill` needs `confirm:true`) | §29 |
| `/api/co-producer/learn` | GET, POST | Stage self-learning checkpoints / `{id, answer, done}` saved in the store | §29 |

### 3.2 Environment variables

| Variable | Default | Purpose |
|---|---|---|
| `PORT` | `8080` | HTTP port (local runs often use `8091`) |
| `DATA_DIR` | `./data` (`/data` on Fly) | Where `scripts.json` lives. Use a temp dir for tests |
| `SYNC_URL` | `https://<app>.fly.dev` (off on Fly) | Shared copy for §13 sync. `off` disables it |
| `KOKORO_BASE` | `http://localhost:8880` | Kokoro API for checks and speak proxy. On Fly, set it to the tunnel URL (secret) so the hosted app reaches the Mac |
| `KOKORO_CONTAINER` | auto (name or image contains `kokoro`) | Force a container name for the check |
| `DEEPINFRA_API_KEY` | – | Previs frames via `previs.py`. Environment only, never written to disk |
| `FLY_APP_NAME`, `FLY_REGION` | set by Fly | Detect production: storage label, sync off |
| `E2B_API_KEY` | – | E2B CLI key for the Co-Producer sandbox; read from Key Vault `e2b-api-key` by `source tools/coproducer/env.sh`. Never stored |
| `E2B_TEMPLATE` | `fde-coproducer` | E2B template used for the Co-Producer sandbox |
| `COPRODUCER_TOKEN` | – | Optional gate for `/api/co-producer/*`; on Fly without it the routes return 403 `localOnly`; with it send `x-coproducer-token` |
| `COPRODUCER_MODEL` | `deepseek-ai/DeepSeek-V4.1-Flash-1214` | DeepInfra model used by the Co-Producer chat |
| `CODEX_API_KEY` | `OPENAI_API_KEY` | Codex CLI key injected into sandbox exec (from Key Vault `OPENAI-API-KEY`) |
| `CLAUDE_CODE_OAUTH_TOKEN`, `OPENAI_API_KEY`, `GEMINI_API_KEY`, `GH_TOKEN` | – | Agent keys injected per sandbox exec (Key Vault `CLAUDE-CODE-OAUTH-TOKEN`, `OPENAI-API-KEY`, `GEMINI-API-KEY-PRIMARY`, `github-cli-token`). Never written to disk |

---

## 4. Two-Phase Production Pipeline

| # | Stage | Tools | Output | Cost |
|---|---|---|---|---|
| 1 | **Strategy & Script** | `/okr`, `/competitor`, `/script`, `/script?view=play` | Versioned `script-ours.json` | `$0` |
| 2 | **Previs Manifest** | `python3 spec/skills/claude-duet-video/src/previs.py --manifest-only` | `public/previs/manifest.json` | `$0` |
| 3 | **Visuals (Phase 1)** | Local `mflux-generate-flux2` (`flux2-klein-4b`) or DeepInfra `FLUX-1-schnell` + existing `footage/` | `public/previs/generated/*.png` | `$0` local (~`$0.01`/img API) |
| 4 | **Voiceover (Phase 1)** | Kokoro TTS in Docker (`:8880`, voice `bm_daniel`) via `node tools/kokoro/generate-previs.mjs` | `public/previs/audio/S1..S11.mp3` | `$0` |
| 5 | **Compose & Check** | `node tools/hyperframes/build-composition.mjs` + `hyperframes check --json` | `public/video/index.html` + `scenes.json` (0 errors) | `$0` |
| 6 | **Render** | `hyperframes render --quality draft -o renders/skool-intro-v2.mp4` | `public/video/renders/skool-intro-v2.mp4` (`1920×1080`, 30fps) | `$0` |
| 7 | **Review, Critic & Sanity** | `/previs` (Kokoro autoplay), `/player`, `/review` (timecoded + red gap flags), `/critic` (EDL + page readiness slideshow), `/sanity`, `/cost` | Actionable EDL, gap tracking & QA pass | `$0` |
| 8 | **Draft render (format check)** | `node tools/render/draft-render.mjs initial-format-vN` (manifest + Kokoro VO; legacy `initial-format-render.py` still exists) | `public/video/renders/initial-format-v1.mp4` + `initial-format-v1.json` | `$0` |
| 9 | **Phase 2 Polish & Ship** | Own face-cam A-roll + screen captures (`S5`, `S6`, `S9`) → delivery render → `fly deploy` + YouTube upload | Final MP4 + live site | Fly ~$0/mo |

---

## 5. Workspace Pages & Grouped Navigation

The top menu (`public/assets/nav.js`) is organized into **7 logical groups**, mirrored by a **collapsible left side menu** (and split on `/menu` into **Producer Controls** vs **Setup & Reference** for the ops pages):

1. **🔎 Research & topic**: `🔎 Research` (`/research`) · `❔ Questions` (`/questions`, §16.1) · `💡 Script inspiration` (`/inspiration`) · `🆚 Competitor` (`/competitor`, §16.8) · `💎 Value Proposition` (`/framework`)
2. **✍️ Plan & Script**: `🎯 Reverse response: what to shoot ↗` (external, <https://reverse-response-marketing.fly.dev/>, §16.4) · `✍️ Script` (`/script`) · `🎞️ Screenplay` (`/script?view=play`) · `❓ Why` (`/why`, §18) · `🎥 Shotlist` (`/shotlist`) · `✳️ Strategy` (`/strategy`) · `🎯 OKRs` (`/okr`) · `🎨 Design` (`/design`) · `😀 Emojis` (`/emojis`, §16.2) · `📄 Canva` (`/canva`) · `🏠 About` (`/about`, same page as `/`)
3. **🎥 Shoot & Previs**: `🎙️ Prompter` (`/prompter`, §5.3) · `🎬 Production` (`/production`, §5.6) · `🟩 Studio` (`/studio`, optional, §5.5) · `🎞️ Storyboard` (`/storyboard`) · `🎞️ B-roll` (`/broll`) · `🎬 Previs` (`/previs`) · `🖼️ Format` (`/format`) · `🧑‍🎤 Avatar` (`/avatar`, optional)
4. **▶️ Video & Review**: `🖼️ Frames` (`/frames`) · `✨ Generations` (`/generations`) · `📝 Review` (`/review`) · `🎬 Render` (`/render`) · `▶️ Player` (`/player`) · `🎭 Critic & EDL` (`/critic`) · `💡 Recommendations` (`/recommendations`) · `🤖 AI Studio` (`/ai-studio-feedback`)
5. **🚀 Publish**: `📺 YouTube Publish` (`/videos`) · `📱 Short` (`/short`, §6.1) · `📌 Pinned comment` (`/pinned-comment`, §6.6) · `📣 YouTube Ads` (`/ads`, §6.2) · `📘 Ad runbook` (`/ads-runbook`) · `🔁 Retro` (`/retro`, §6.3)
6. **🎛️ Producer Controls**: `🔄 Workflow` (`/workflow`) · `🚦 Checkpoints` (`/checkpoints`, §21) · `🩺 Sanity` (`/sanity`) · `💸 Cost` (`/cost`, §18.1) · `🗨️ Feedback hub` (`/feedback`) · `🧭 UX & Business Audit` (`/ux-audit`, §16.9) · `🗂️ Kanban` (`/kanban`, §27) · `🧭 Menu manager` (`/menu`) · `🔀 Changes` (`/changes`)
7. **📚 Setup & Reference**: `🧠 Lessons` (`/lessons`, §21) · `🕸️ Script dependencies` (`/dependencies`, §5.4) · `📜 Spec updates` (`/spec-updates`, §26) · `📐 Master spec` (`/spec`) · `🧰 Tools` (`/tools`) · `✅ Prerequisites` (`/prerequisites`) · `🔊 Kokoro guide & alerts` (`/kokoro`, §17) · `🧩 Skills` (`/skills`) · `🐙 GitHub Repo ↗`

`/menu` saves item order per group (including cross-group moves between Producer Controls and Setup & Reference); `applyMenuOrder()` in `nav.js` reorders both the top and side menus on every page from `/api/menu`, so moves survive a refresh.

**Left side menu (v0.4.0, `mountSideNav()` in `nav.js`, CSS in `site.css`):** a fixed vertical menu on every page with the same groups and items. ☰ (or the `\` key) collapses it to a 46 px rail; each group header folds open/closed. State lives in `localStorage` (`duet-side` = open|closed, default open at ≥1200 px; `duet-side-groups` per group, default: only the active group open). The body gets `side-open`/`side-closed` padding; the focus view and print hide it; the 💬 dock and bell toast move beside it. Saved `/menu` order applies to both menus (`applyMenuOrder`), and items in `#sideNav` can be **dragged and dropped** directly (`⠿` grip / `.side-item-row[draggable]`) to reorder within a group and persist via `POST /api/menu`. **👁 Visibility (v0.7.3):** each item on `/menu` has 👁 Visible / 🙈 Hidden; `POST /api/menu {hidden:[keys]}` stores the list and `applyHidden()` in `nav.js` removes those links from the top menu, the side menu and favorites (a group with every item hidden disappears). A hidden page still opens by URL; `/menu` itself can never be hidden. A group added to `groups` appears in both.

The nav bar also carries, on every page: the **⭐ Favorites** group (starred pages, `frames` by default), the **Script vN / App vX** pills, **📍 Here** (the marked page, `/api/current-page`), **📌 Mark current**, the **🔔 workflow bell** (§12), the **Critic slide strip** (§6), and percentage pills from the critic scores (§16). Every menu item has a **☆/⭐ star toggle**; stars save through `POST /api/menu {favorites}` without following the link. On any page, select text for a 💬 annotation and use the **💬 Feedback** dock to collect all open items as one prompt (`/feedback` manages them). `nav.js` also injects `bell.js`, `critic.js`, `feedback.js` and `kokoro.js`, so every page gets reminders, scoring, feedback and TTS without per-page code. Every page **footer** ends with `App vX · deployed <time> · machine N : Deployed 14 minutes ago` (the relative age, v0.7.12, repainted every minute) and a **🌐 Fly.io link to the same page** (`.foot-link` in `nav.js`; set the Fly base there for a new app) (local servers say “local server”), read from `/api/version`; the deploy stamp is persisted in the store so an auto stop/start does not look like a deploy. To add a page: create `public/<name>.html`, then register it in `CLEAN_PAGES`, `nav.js` and `critic.js` (§10).

### 5.3 🎙️ Prompter (reusable pattern, v0.7.0)

`/prompter` (🎬 Previs & B-roll menu) is the teleprompter for the A-roll shoot. It loads the **latest version** of `GET /api/scripts?doc=ours`, so it always reads the same words as the voice-over, captions and frames; each scene is an amber heading (id · name) with its framing note (toggle), and its `vo` is split into one paragraph per sentence. A black stage with a reading guide at 30 % of its height (the first sentence starts on it) highlights the sentence on the guide. Controls: ▶ Start / ⏸ (Space), speed in **words per minute** (↑ ↓, 40–260; px/s is derived from the rendered text so 150 wpm reads at the VO pace), text size, scene filter, ← → previous / next scene, mouse wheel to nudge, **Mirror** (M) for a beam-splitter glass, **Full screen** (F, Esc leaves). Speed, size, mirror and framing notes persist in `localStorage`. **⬇ PDF** (v0.7.1) downloads `GET /api/prompter.pdf` (`?scene=S3` for one scene, `&dirs=0` without framing notes; the link follows the page's scene filter and framing toggle): A4, 17 pt Helvetica, one sentence a paragraph, amber scene headings, word count and minutes at 150 wpm, built by the dependency-free PDF writer. It always carries the **full text** of every scene (the script store keeps up to 8,000 characters a scene; it was 1,200 before v0.7.1 and cut sentences off).

**🎭 Delivery cues (v0.7.2).** Every sentence gets an emotion: `spec/render/emotions.json` = `{scenes: {S1: [{at, e, cue}]}}`, where `at` is the sentence's first words, `e` one emoji and `cue` a few words of delivery ("confident, bold hook"). A sentence without a match keeps the previous cue. The Prompter shows the cue above each sentence and the emoji before it (🎭 Emotions toggle, saved); the PDF draws the emoji as a JPEG beside a grey cue line (`&emo=0` turns them off). Helvetica has no emoji, so `node tools/script/render-emoji.mjs` renders every emoji used to `public/assets/emoji/<codepoints>.jpg` with Playwright + Noto Color Emoji; run it after adding a new emoji. **Face & hands hints (v0.7.12):** each entry also carries `face` and `hands` (a few words each: how to show the emotion on camera, e.g. "half smile, eyes locked on lens" / "still, then one firm point"); the Prompter shows them as `[🙂 face · ✋ hands]` after the cue, 📋 Copy for Elgato prefixes `[cue · face: … · hands: …]` where the cue changes, and the PDF prints `[face: … | hands: …]` under the cue line. Write both for every new cue. The cues are box 2 of the §5.4 dependency map.

**🎧 Voice-over player (v0.7.4).** A card at the top of `/prompter` (first on a phone) plays the voice-over scene by scene: a big ▶/⏸ button, the native audio bar, scene chips (S1…S9 with lengths, scrollable on mobile), ⬇ Scene MP3 and ⬇ Full MP3, *Prompter follows the scene* and *Play the next scene*. Voice toggle: **ElevenLabs** (default once generated) or **Kokoro** (the render voice, `public/video/assets/audio/<ID>.mp3`, always there). ElevenLabs files come from `FAL_KEY=… node tools/fal/elevenlabs-vo.mjs` (`fal-ai/elevenlabs/tts/multilingual-v2`, voice Daniel, `previous_text`/`next_text` for continuity, only scenes whose text hash changed, `--dry-run` shows chars and cost at $0.10 per 1,000, $2 cap) → `public/video/assets/audio/elevenlabs/<ID>.mp3`, `full.mp3` (ffmpeg, 0.6 s gaps) and `manifest.json` (`generator, model, voice, generatedAt, spentUsd, full, scenes[{id,name,file,bytes,duration,hash,text}]`). The key comes only from the environment (Key Vault `FAL-API-KEY`); `fal.run` is blocked from the cloud container, so it runs on the Mac. **📋 Copy for Elgato (v0.7.6)** puts the script on the clipboard as plain text for Elgato Prompter (or any teleprompter app): a `[S1 · name]` marker line per scene, one sentence per line, a blank line between scenes, the emoji cue before each sentence when 🎭 Emotions is on, and only the filtered scene when one is picked (clipboard API with a textarea fallback; the button shows the word count). The Prompter bar also links the **🖨️ Frames PDF** (`/api/frames.pdf?render=initial-format-v2`). To reuse: keep the page reading the latest script version, never a copy.

### 5.4 🕸️ Script dependency map (reusable pattern, v0.7.1)

**Rule: when the script or the prompter text changes, update every place it feeds, in this order, until `/dependencies` is all green.** `/dependencies` (📐 Spec & Ops menu) shows the chain as boxes with a live check from `GET /api/dependencies` (sentence text normalised to letters and digits, compared per scene with the screenplay) and the command that updates each box:

| # | Place | File / API | Pages it feeds | How to update |
|---|---|---|---|---|
| 1 | Screenplay (source of truth) | `spec/render/screenplay.mjs` | Screenplay view | Edit the `vo` sentences; keep beat `at` phrases matching |
| 1b | Delivery cues | `spec/render/emotions.json` | `/prompter`, `/api/prompter.pdf` | An `{at, e, cue, face, hands}` entry for every new or changed sentence; `tools/script/render-emoji.mjs` for new emoji |
| 2 | Script seed JSON | `spec/skills/claude-duet-video/example/script-ours.json` | seed for new stores | Written by the render; edit by hand for text-only rounds |
| 3 | Live script versions | `/api/scripts?doc=ours` (Fly volume) | `/script`, `/prompter`, `/api/prompter.pdf` | `node tools/script/push-script-version.mjs [baseUrl] --notes "why"` (no-op when unchanged) |
| 4 | Voice-over | `public/video/assets/audio/<ID>.mp3` + `.words.json` | `/kokoro`, render | `tools/kokoro/kokoro-onnx-vo.py`, only the stale scenes, voice bm_daniel |
| 5 | Draft render | `public/video/renders/initial-format-vN.*` | `/review`, `/render`, `/player` | `node tools/render/initial-format-render.mjs initial-format-vN+1`; never overwrite a reviewed render |
| 6 | Frames + Review PDF | `public/video/frames/<render>/frames.json` | `/frames`, `/api/frames.pdf` | `node tools/hyperframes/extract-frames.mjs <render> --script …script-ours.json` |
| 7 | Review PDF sign-off | `/api/review-signoff` | online gate (§6) | Erdem only; a new render needs a new sign-off |
| 8 | Publish | `/videos`, `/short`, `/ads` | YouTube, Skool, Short, ads | only from the signed-off render |

**UML diagram (v0.7.4).** The top of `/dependencies` draws the chain as a UML diagram (SVG): each place is a box with a «stereotype» (source, data, artifact, store, audio, page, video, gate, channel) and its live status; each connection is a dashed UML dependency arrow labelled with the step that carries the text (`edges [{from,to,label}]` from `/api/dependencies`), coloured by the target's status. **Click an arrow** to see its notes and leave feedback on that connection: it saves to `/api/page-feedback` with `page: '/dependencies'`, `section: 'connection: <from> → <to>'`, so it shows on `/feedback` and in the collected prompt; 💬n on the arrow counts open notes. A new place = a node in `/api/dependencies`, a `POS` cell and `STEREO` entry in the page, and its edges. ElevenLabs voice-over and the Prompter are boxes too.

Older renders are snapshots and keep their text; only the latest render must match. The new render is the frames candidate and the reviewed one stays “(current)” until the frames are approved (§6 shot gate). Finally mark the page feedback that asked for the change as done on `/feedback`. The legacy hyperframes `public/video/scenes.json` is not part of the chain.

### 5.7 🧭 Production flow bar and menu layout (reusable pattern, v0.7.23)

**Menu layout 2.** The groups follow the production order: 🔎 Research & topic → ✍️ Plan & Script → 🎥 Shoot & Previs → ▶️ Video & Review → 🚀 Publish → 📐 Spec & Ops. Inside each group, the pages the creator used most in the first video come first (Prompter, Production, Studio; Frames, Review; Checkpoints, Lessons, Dependencies). Rarely used pages sit at the end, and the ops pages (Feedback hub, Changes, Kanban, Menu manager) moved into 📐 Spec & Ops. Because the groups changed, an order saved on `/menu` for the old layout is dropped once (store `menu.layout = 2`; favorites and hidden pages stay). Re-rank the items after each video from what was actually used.

**Flow bar.** `mountFlowBar()` in `nav.js` puts a line under the menu of every page on the production path: `← previous step · 🧭 Step n/N · next step →` and `🔗 related pages`. `FLOW` is one ordered chain (research → why → script → dependencies → prompter → shotlist → checkpoints → studio → production → frames → review → videos → short → retro → lessons), and `RELATED` is a list of pairs. Both are made **two-way** in code, so a link from A to B always has one back from B to A. Change the chain or a pair, never a single page. The bar is hidden in print and in the script focus view. **To reuse:** edit `FLOW` and `RELATED` for the new video's pages.

### 5.5 🟩 Studio (reusable pattern, v0.7.3)

`/studio` (🎬 Previs & B-roll) is the green screen room planner for the A-roll shoot: the creator's own planner (his measured room, **2.10 m × 3.30 m** since v0.7.11, 10 cm grid, drag gear, rotate with the green handle, windows snap to walls, a **Sony ZV-1** field-of-view cone for its 24 / 35 / 50 / 70 mm full-frame-equivalent zoom (1-inch sensor, horizontal FOV = 2·atan(18 / f)) with a frame-width-at-talent readout, gear buttons for C-stand, window, softbox, screen LED, rim light, mic stand, **desk, TV, pegboard and overhead boom bar** (the last four have a Length slider), a door hinged at the side wall so it opens flat to the wall (diagnostic "Door Opens to the Wall"), diagnostics, **Your Layout** vs **Suggested Fix** presets, **Export Feedback** text). It lives unchanged as `public/assets/studio-planner.html` (Tailwind from its CDN, so it is isolated in an iframe and never touches `site.css`) and `/studio` wraps it with the site menu, an ⛶ Open full window link and the shoot order (Studio → Prompter → frames). The workspace adds two things: the last layout and lens persist in `localStorage` `studio-layout`, and **🖼️ Export to image** (v0.7.7) saves the planner (floor plan, spacing telemetry, studio check) as a 2× PNG `studio-layout-<date>.png` through `public/assets/dom-to-png.js` (`window.domToPng(node)`: clone with computed styles and form values (inputs, sliders, selects, textareas) inlined → SVG `<foreignObject>` → canvas; no library, works on a same-origin iframe; reuse it for any page snapshot). **Your Layout** (v0.7.13) is the creator's own exported room (`spec/studio/layout-<date>.txt`, copied into `USER_LAYOUT`); when he sends a new export, save it the same way. A layout saved for another room size is scaled into the current room once (`migrateLayout`, the saved layout carries `room {w,h}`), and new gear in `NEW_GEAR` is added if missing. The planner is changed only at the creator's request. To reuse: drop the room planner HTML in `public/assets/`, change `ROOM_W`/`ROOM_H`, `CAMERA_NAME`/`LENSES` (`halfFovDeg` uses the full-frame 36 mm width) and the two presets.

#### 5.5.1 Better key with the gear you have (reusable pattern, v0.7.19)

Above the planner, `/studio` carries an open **🟩 Better green-screen key with the setup you have now** card (`#better-key`): a plain-language fix list for the creator's saved layout, using only the gear already in the room. Order: (1) zoom until the frame at the **screen** fits inside it (frame width = 2·d·18/f; here 50 mm gives 1.87 m at 2.60 m, inside the 2 m screen); (2) move the talent and the gear in front of him away from the screen as far as the room allows (here 0.55 m → about 1.15 m, the door stops the screen moving back), with a before/after table of positions; (3) screen lights from the sides at about 45°, never right behind the talent, screen pulled tight; (4) the side light becomes a hair/back light, high and behind; (5) exposure check on the recorder's waveform (screen a flat line at 40–50 %, face above it, manual shutter/ISO/WB/focus, low in-camera sharpening, ProRes 422 HQ if space); (6) clothes, hair, glasses. It ends with a table of the current render to-do items saying which ones a better shoot removes (only the key, partly the silent-part transition) so a reshoot is not mistaken for a fix to edit work. To reuse: recompute the numbers from the new room's saved layout (`USER_LAYOUT`) and lens list, and rewrite the to-do table from the latest render's notes. Lessons L14, L15.

### 5.6 🎬 Production (reusable pattern, v0.7.3)

`/production` (🎬 Previs & B-roll) is the A-roll shoot-day board: date, call time, location and notes; a **✅ shoot-day checklist** (v0.7.7: the creator's own routine, in his order, numbered and grouped: 🏠 power up (room lights, Mac mini, `brew upgrade`, Claude project) → 📜 prompter & monitors (📋 Copy for Elgato → paste into Elgato Prompter, frames review on the vertical monitor, script text on the landscape monitor) → 🔆 lights (main key, back, side; room light; support lights) → 🎥 set & camera (positioning mat, hard drive in the Ninja V5, temperature 20 °C / open the window) → 🧹 wrap up (tidy, storage) → 🌐 pages to open (Prompter, Frames, this checklist `/production#checklist`, Studio), with links; ticks are struck through, ↺ New shoot day unticks all; edit `ROUTINE` to change it. v0.7.9 adds 🍵 tea in the room and 📝 pen and paper to power up, and a 🎬 test shot & checks group: visual test shot, audio check, confidence monitor check, 25 steps in all; v0.7.10 adds 📅 check the next meeting (record after a long one), 🔌 audio/video cables to the Ninja V5 and Zoom H1n without moving them, front and side confidence monitors, and a 🟩 green screen key test on the test shot: 28 steps; v0.7.11 adds 🔴🔴 see both red lights, Zoom H1n audio and Ninja V5 video, before the script rolls: 29 steps; v0.7.12 adds 🔇 an outside noise check (crying kids, dogs, building work, traffic, doorbell, phone on silent, window shut while rolling): 30 steps; **🧹 Clear** (after a confirm) empties the whole board: ticks, notes and every scene's status, takes, best take and note, keeping the location); and one row per scene of the **latest script version** with framing, words and length at 150 wpm, the delivery-cue emojis (§5.3), status (⬜ to shoot / 🎥 shot / ✅ good take / 🔁 reshoot), a takes counter (＋ moves "to shoot" to "shot"), best take and a note. A bar shows scenes with a good take. State: `GET/POST /api/production` → store `production {day, gear, scenes{id:{status,takes,best,note}}}` (clamped, notable changes logged as activity). **Saving (v0.7.9):** every change is mirrored to `localStorage` `production-state` at once and POSTed 300 ms later; a pending save is flushed with `navigator.sendBeacon` on `pagehide` / hidden tab, and a newer device copy (saved offline) wins over the server copy on load, so a tick is never lost; the checklist header shows ✅ Saved hh:mm. **Auto-fill:** an empty or past shoot day is filled with today and the current time, and an empty location with **Home studio** (v0.7.18: the page is public, so never a street address; a one-time store migration `migrations.homeStudio` replaced the old value, lesson L17); 🕒 Now resets date and time. To reuse: change the `GEAR` list.

### 5.2 Media opens in a modal (reusable pattern, v0.6.3)

Clicking an image or video never leaves the page or opens a tab. `public/assets/media-modal.js` (loaded after `nav.js` on `/frames` and `/shotlist`; add it to any page that shows media) catches, in the capture phase, any click on a link whose href is an image (`jpg png gif webp avif svg`) or video (`mp4 webm mov m4v`), or on an `img`/`video` with `data-modal`, and shows it in a full-screen dialog (z-index above every overlay): caption from `data-modal-caption`, `title` or the image `alt`, ◀ ▶ / arrow keys through the other media in the nearest `[data-modal-group]` (else the page), **↗ Open file** for the raw file, ✕ / Esc / backdrop to close (videos pause). Cmd/Ctrl/Shift-click still opens a tab; `data-no-modal` opts out. `window.MediaModal.open(src, caption)` opens one file programmatically; `MediaModal.openNode(node, caption, step)` shows a live DOM node (◀ ▶ call `step(±1)`). On `/frames` a click on a **START / MID / END** pose opens that pose large (a fresh `DuetAnimatic` view drawn at the pose time) with its timecode, frame and line, and ◀ ▶ step through the three poses. On `/frames` the frame still keeps its own lightbox (steps through frames with ▶ Play line); the shot strip, B-roll stills and **▶ Full render** use the media modal.

### 5.1 📄 Export PDF on every page (reusable pattern, v0.6.0)

Every page's top bar has **📄 Export PDF** (`mountPdfExport()` in `nav.js`). It opens the browser print dialog → **Save as PDF**; no server, library or headless browser is involved, so it works on Fly.io and locally alike.
- **Light print theme** (`@media print` in `site.css`): the palette variables switch to ink-friendly light values, colours print exactly (bars, heat strips), cards and tables avoid page breaks, scroll panes (e.g. the `/questions` columns) expand to full height.
- **Hidden in the PDF:** top bar, left side menu, readiness strip, 💬 dock, 🔔 bell, toolbar buttons and every other fixed overlay (marked `.pdf-hide` on `beforeprint`, cleared on `afterprint`). Inputs print as boxes with their values.
- **File name:** the title gets ` · YYYY-MM-DD` while printing, so the saved file is `<page> · <date>.pdf`.
- `beforeprint`/`afterprint` also handle Cmd/Ctrl+P. Pages with their own print layout (`/previs` sheets, `/shotlist`, the script focus view, `/canva` and `/frames` server PDFs) keep it.
- **Standalone pages without `nav.js`:** any standalone user-facing page (`index.html`, `public/video/player.html`, `/script?view=focus`) must include its own `📄 Export PDF` button (`window.print()`) and `@media print` light-theme rules so 100% of pages export cleanly to PDF.
- **To reuse:** nothing to adapt; a new workspace page gets the button from `nav.js`. A standalone page adds a `.pdf-btn` (`window.print()`) and `@media print` rules.

---

## 6. Script, Visual & QA Rules

- **Honesty & Claims:** Every claim maps to the About copy or verifiable experience. Never invent member results, guarantees, or fake pricing.
- **Expected A-Roll vs B-Roll & Red Gaps (`/review` & `/critic`):** Every scene tracks its expected **Voiceover**, **A-Roll (face-cam framing)**, and **B-Roll/screen capture**, flagging missing recordings or captures visually in **red**.
- **Review guide images (`/review`):** a feedback note can carry up to four images, added by file picker, drag-and-drop onto the note form, or paste. They are compressed in the browser (`compressImage`: ≤1280 px wide, JPEG quality walked down until ≤320 KB, navy matte for transparency), stored inside the note in the same per-version `localStorage` record (so they never leave the browser), and copied into Implemented Review History when notes are archived. Thumbnails in notes and history open a lightbox (←/→, Esc, ⬇ Save image); markdown exports list each note's image names. Image-only notes are allowed; a full quota alerts instead of failing silently. **To reuse:** copy `compressImage`, `addFiles`, `openLb` and the `.thumb` / `.lightbox` styles for any local-only attachment UI.
- **Animation descriptions and motion specs (`/frames`, v0.47):** every storyboard frame has an **animation description** (prose: what moves, in time with the line) and a **motion spec**: `camera` = viewport `[x, y, scale]` start → end, and `fx` = numbered moves `reveal` (wipe in, dir), `pop`, `highlight`, `dim` (spotlight), `arrow`, `label` (chip), `fadeout`, and (v0.49) story moves `bars` (values + labels, last bar amber), `curve` (exponential draw), `chips` (items arrive in turn; the last makes an entrance), `inset` (crop of another frame, `src: "frame:<key>"` + `crop`), `counter` (`n0`→`n1`), `fill` (database/meter fills), `flywheel` (labels light up, centre `text` lands), `bubble` (assistant `who` + `text`), labels with `size: "lg"`; each with `at` (0–1 of the cell) and `dur` (s); boxes are `[x, y, w, h]` in 0–1 of the frame. Authors write `spec/animation/plan.json` with named regions per scene and word anchors (`"at": "word:invitations"`); `node tools/hyperframes/build-animation-plan.mjs [render]` resolves regions, frames the camera on a region, turns each anchor into the point in the cell where that word is spoken (Kokoro timings), warns on misses, and writes `public/data/animation-plan.json`. The page shows each frame as an **annotated motion still** (CAM START dashed → CAM END, numbered move boxes, arrows, chips; toggle **Motion overlay**), a **Start · Mid · End** pose strip, the numbered move list, the description and an editable motion JSON; the animatic performs the same motion. All three come from one renderer (`DuetAnimatic.createView` + `drawView(view, cell, t)` — a pure function of time), so the still and the player can't disagree. `/api/animation` stores a per-frame `description` and sanitized `motion` only when they differ from the plan (null = follow the plan, so a rebuild still reaches untouched frames); the X-sheet JSON/CSV and the storyboard PDF carry both (PDF: an ANIMATION block; ACTION only when it differs from the spoken line; typographic quotes/dashes/arrows mapped to ASCII). **To reuse:** name the regions of each layout once, write one description + 1–5 moves per frame anchored on spoken words, rebuild after any re-render.
- **Build-ins and the animated video (v0.52):** a component is on screen only once the voice-over reaches it. Each slide script registers its components with `comp(box)` and saves a **plate** (the slide with components painted out in the slide's own background); the render turns plates into plate frames in the same layout, and `extract-frames.mjs` copies them next to the frames. `plan.json` → `builds: { <scene>: [{ box, at: "<frame-key>:word:<w>" | "<frame-key>:<0–1>", dir, dur }] }`; the builder emits a `cover` move per component per shot (hidden for the whole shot before its frame, wiping in on its word in its frame, gone after), drawn after `pop` and before overlays. The final video is the animatic itself: `/animatic-render?v=<render>` exposes `window.__draw(t)` (pure function of time, captions included, every picture preloaded), and `node tools/render/capture-animatic.mjs <render>` captures it frame by frame into `<render>-animated.mp4` with the draft's audio (`--from/--to` for a test clip; about 12 frames/s). **To reuse:** register components + plate in the slide script, list one build per component on the word that names it, rebuild, capture.
- **No lines to nowhere (v0.53):** never paint connector lines on a slide whose nodes build in. Register each with `link(scene, name, p1, p2, layout)` in the slide script (frame coordinates, layout A mapped through the proof panel); the merge puts it on the node's build as `link: [x1, y1, x2, y2]`, and the builder emits a `link` move that draws on the node's word and stays (instant, not counted as a move) for the rest of the scene. **Layout F (focus)** shows a slide alone, full frame, for openers that must hold the centre.
- **Render status page (v0.53):** every workspace has a **`/render`** page: the status of each render (`GET /api/renders` groups `public/video/renders/*` by id: draft + animated MP4, script, length, scene report, caption cues, storyboard frames + plates, plan/critic pointers, the `/review` current render), a live progress bar for a running capture (`capture-animatic.mjs` writes `<id>-animated.progress.json` every 30 frames — state capturing → encoding → done | failed, frame/of, fps, ETA; older than 2 min while running = stalled), a player with scene jumps, **⬇ download links** for every file a render has (animated + draft MP4, `.ass` subtitles, captions JSON, scene report; `download="<id>-<kind>.<ext>"`, shown per row and under the player, v0.55), the storyboard stills (click to seek) and the pipeline steps with copy buttons. **Search** across renders, scenes, storyboard lines and commands (`/` focuses, `?q=` deep-links, matches highlighted). Any new render step gets a card in `STEPS` there.
- **Show, not tell (v0.56):** every on-screen word in the plan (labels, chips, bubbles, bar and flywheel labels, clip captions) starts with an emoji that pictures it; complex ideas get an infographic card instead of a sentence. Cards and infographics are HTML pages screenshotted by headless Chrome in `tools/render/make-cards.py` (so emoji and type match the site) and shown with `inset` (`bare: true` = no frame, whole image; `until: "word:<w>"` = leaves on that cue).
- **Comedy & reaction images (v0.59):** whenever a beat needs a funny/comedy reaction image, look at **9GAG** (`9gag.com`) as the go-to source and style reference for meme formats and visual gags.
- **The presenter is on screen (v0.56):** until the face cam is recorded, the presenter's photo (`PRESENTER_PHOTO` → `public/video/assets/cards/rifat.jpg`) fills the layout-A face panel and the B/C corner circles, a name card with LinkedIn appears when the presenter introduces themself, and every render ends on an outro card with the presenter's face, name and LinkedIn (`OUTRO_S`, default 3.5 s, appended after the last line; the `end` cell shows it). Shot-list stills from other creators are used only with their names blurred and are marked for replacement before publishing.
- **Publish-ready polish (v0.58):**
  - Renders viewers see carry no production chrome (scene pill, timecode, brand strip, layout tag; `SHOW_META=1` for internal cuts).
  - The camera is locked `wide`: no crop of text, ever; a push-in is reserved for pictures (the end card).
  - Nothing animated sits in the caption band (y > 0.81), and in layout-A scenes the caption band starts right of the face panel.
  - Supplied illustrations sit on brand mats (`mat`).
  - A component that must leave is painted out with a plate crop (`{type:'inset', flat:true, src:'plate:S8', crop:'<region>', box:'<region>'}`).
  - A section that changes meaning gets its own headline card over the slide's headline (`make-cards.py`).
  - Scene cuts are about 0.6 s (`TAIL_S`), the last scene holds `END_HOLD_S` after the voice, and every final cut goes through `tools/render/mix-audio.mjs`: composed music ducked to a measured 20 dB under the voice, synthesised effects on cuts, cards and big labels (never two within 0.35 s), −14 LUFS / −1 dBTP. Music and effects are generated, never downloaded, so they are royalty-free and reproducible.
- **Critic recommendations box (v0.57):** after every capture the critic watches the whole animated render (a frame every 2 s and the sound levels, not just the changed shots) and writes `recommendations: [{at: 'm:ss', scene, text}]` into `public/data/critique.json`. `/critic` renders them as one editable markdown prompt (`#recText`, autosaved in `localStorage` under `duet.critic.recs.<render>`, reset to the critic's text on demand) with a copy button. The user's edited text is the next review prompt.
- **Supporting visuals (v0.57):** illustrations the presenter supplies go to `public/video/assets/visuals/` (upscaled ×2, lanczos) and land as `inset` cards on the word they illustrate; the box keeps the image's aspect ratio (`h = w · ih/iw · 16/9`), the cell's camera goes `wide` so the card is not cropped, and a card that spans a cut repeats in the next cell at `0` with `dur: 0.05` and `until` its last word. Claims printed inside a supplied visual (prices, regions, limits) are checked like script claims (`[CONFIRM]`).
- **Footage (`clip`, v0.56):** `{type: 'clip', box, src: '/video/…mp4', rate?, from?, until?, text?}` plays muted footage seeked to the cell time; `drawView` collects the seeks in `view.pending` and `/animatic-render` awaits them, so the capture stays frame-exact. Generated B-roll lives in `public/video/assets/broll/` (re-encoded with short GOPs for seeking).
- **Auto-favorite on render start (v0.54) & publish stage (v0.61.2):** starting a render pins `/render` to the ⭐ Favorites menu group, and entering the `publish` workflow stage (`POST /api/workflow {current: 'publish'}`) automatically pins `/videos` (where the YouTube title, description, thumbnail, and embed live) to ⭐ Favorites via `addMenuFavorite`. Rule: **every process that starts a render** (draft render, animated capture, any future renderer) must (1) write `public/video/renders/<id>[-animated].progress.json` (`{render, state: rendering|capturing|encoding|done|failed, frame, of, unit?, startedAt, updatedAt}`, git-ignored) and (2) call `POST /api/menu/favorite {key: 'render', reason}` on the synced site (`SYNC_URL`, default Fly, `off` for tests) and on any local server it uses, fail-soft with a 3 s timeout. Local servers also run `watchRenderStarts()` (every 5 s: a fresh progress file → `autoFavorite('render')`, once per run). `autoFavorite()` only appends a missing key, logs `⭐ <key> auto-favorited: <reason>` to the activity feed, and never removes a favorite; if the user unstars `/render` or `/videos`, the next trigger pins it again.
- **Keynote critic (`/critic`, v0.52):** the critique of the latest render is data (`public/data/critique.json`: title, works, the three fixes, per-scene verdict/headline/critique/do, one more thing, thresholds); the page computes each scene's motion numbers from the plan and flags busy scenes (moves per 10 s over the threshold) and late first moves. Style rules: one idea per slide, short declarative headlines, say what to cut before what to add, every critique ends in an action. **To reuse:** after each capture, rewrite `critique.json` for the new render id.
- **Real timings, animatic and line-locked X-sheet (`/frames`, v0.46):** `node tools/kokoro/word-timings.mjs` (local Kokoro, free) writes `public/video/assets/audio/<ID>.words.json` for every scene and checks the fresh audio's duration against the committed MP3 (it never replaces the MP3 unless `--write-audio`). With those files `extract-frames.mjs` takes **real sentence spans** and **one real grab per sentence** (`<scene>-<n>.jpg`), and adds `captions` (cues with word times) to `frames.json`; without them it falls back to estimated times and the shared scene slide. `node tools/hyperframes/build-captions.mjs <render>` writes `renders/<render>.captions.json` and a two-line karaoke `.ass` under the §2 subtitle rules (shared chunker `caption-cues.mjs`; `add-animated-subs.py` uses it too). X-sheet cells come from `public/assets/xsheet-plan.mjs` (`cellPlan`), shared by the page and `xsheetData()`: a cell starts where its line starts (a scene's first sentence at the scene start, the first cell at frame 1) and runs to the next cell, so the cells tile the timeline. **🎞️ Play animatic** (toolbar), **🎞️ Play scene animatic** (scene head), and **▶ Preview animation / ▶ From here to scene end** (X-sheet panel) open `public/assets/animatic.js`: the cells' images posed by their tween (Hold, Push in, Pull out, Pan left/right, Pop, Fade) from cell progress, a short dissolve on cuts, the render's sound as the clock, karaoke captions over the bottom band, an X-sheet HUD (scene, layer, tween, frame n/exposure) and a layer-coloured cell bar to scrub. Unsaved panel edits play immediately. **To reuse:** call `DuetAnimatic.open({cells, captions, audio, total, from, to})` from any page that has timed stills.
- **Manifest draft render (v0.7.57):** `node tools/render/draft-render.mjs [id]` renders the current `public/previs/manifest.json` (default `initial-format-v1`; never overwrite a reviewed render) with zero npm dependencies: one 1920×1080 HTML slide per caption beat via headless Chrome, the generated previs mood board and A-roll placeholder, word-timed captions rendered into the slide (works when ffmpeg lacks libass), Kokoro scene MP3s with 0.5 s lead / 0.6 s tail / 2.5 s end hold, loudnorm −14 LUFS, and `libx264` at 30 fps. Writes `renders/<id>.mp4`, `<id>.json` (`scenes[]` with `scene/video_s/audio_s`, `shots[]` with `key/slide/start/end`, `total`), `<id>.captions.json` (`cues[]` with `scene/start/end/text/words[]`) and `<id>.progress.json`; then run `node tools/hyperframes/extract-frames.mjs <id> --script spec/skills/claude-duet-video/example/script-ours.json` so `/frames` has one real grab per sentence. Override the browser with `CHROME=/path/to/chrome`; set `WORK_DIR` to keep the slide HTML/PNGs. Record the six images and six TTS clips in `public/data/generations.json` (estimated `$0.01`/image, `[CONFIRM]` price) so `/generations` and `/cost` include them.
- **Frame-by-frame storyboard review (`/frames`):** `tools/hyperframes/extract-frames.mjs <version>` writes one 960 px JPEG per scene (per caption line when a HyperFrames render supplies `scenes.json` `subs`) into `public/video/frames/<version>/`, plus `frames.json` and the version index `public/video/frames/index.json`. Draft ids such as `initial-format-v1` resolve `renders/<id>.mp4`, take scene durations from `renders/<id>.json`, and take labels/voice-over from the latest script (`--script path|url`, default `GET /api/scripts?doc=ours`); they split each scene's VO into **sentences** with times distributed across the scene's audio span, one frame card per sentence (kind `sentence`, `first` on the scene opener), reusing the static scene image. Each scene also carries a `shot` object pulled from `public/data/shotlist.json` (`direction` framing/direction) plus `public/previs/manifest.json` (visual, feel, motion) and B-roll entries — the same JSON the `/shotlist` page reads. **Manual frames:** `/frames` puts an **＋ Add frame here** control between cards; the dialog captures the render at that time (client canvas), uploads a still, or picks a **shot-list reference** — S1–S8 from `public/storyboard/refs/manifest.json` plus any `image` in the previs manifest — converts it to a 960×540 JPEG, adds an optional beat note, and `POST /api/frames` stores the JPEG at `DATA_DIR/frames/<render>/<id>.jpg` with metadata in `store.manualFrames` (GET lists with image URLs, DELETE removes, `GET /api/frame-image` streams). The page merges manual frames into time order, counts them in the stats and scene totals, gives them feedback boxes, and allows edit/delete; `frames.json` itself stays generated. Legacy `vN` ids use `renders/skool-intro-<vN>.mp4` and `scenes.json` `subs`. `/frames` reads the index, shows scene heads with the shot block and full VO, per-sentence and per-scene feedback via `/api/frame-feedback`, a sticky mini-player for the spoken span, a lightbox, and a copyable prompt; **Scene starts only** keeps the first sentence. **To reuse:** run the extractor after every render, commit `public/video/frames/` so the deployed site serves the images, keep the index as the page's single source of versions, update `public/data/shotlist.json` for new scenes, and keep manual-frame binaries beside the store under `DATA_DIR`.
- **Animation keyframes / OpenToonz X-sheet (`/frames`):** every frame row carries a collapsible **🎬 Animation keyframe · X-sheet** section with DeepSeek-style columns — X-sheet frame (`round(t×30)+1`), exposure (frames to the next row), layer (`Graphics|Captions|A-roll|B-roll|FX`), keyframe, action/dialogue, tween (`Hold|Push in|Pull out|Pan left|Pan right|Pop|Fade`) and note. Defaults derive from the frame/scene and autosave per frame through `GET/POST /api/animation` into `store.animations[render][key]`. The page exports **X-sheet CSV**, **OpenToonz handoff JSON** (rows + `vectorTween{type,easing,durationFrames}`) and a copyable OT brief; `GET /api/animation/xsheet?render=` returns the merged generated + manual rows for an MCP/script. [`spec/OPENTOONZ_MCP.md`](OPENTOONZ_MCP.md) maps the columns to OpenToonz columns/cells and vector tweens. **Honest boundary:** this server has no OpenToonz install or MCP, so it does not fabricate a `.tnz`; the X-sheet data is the handoff, and the OT side creates the scene. **To reuse:** keep the column names stable, point an OT MCP at the xsheet endpoint, and store per-frame edits in the same map.
- **Storyboard + X-sheet PDF (`/frames`):** the toolbar's **⬇ Export PDF** links `GET /api/frames.pdf?render=<id>`, which runs `buildStoryboardPdf`: a cover and one 16:9 page per frame (generated and manual) carrying the embedded frame image, scene, timecode, spoken/beat line, and the X-sheet columns (frame, exposure, layer, keyframe, action, tween, note). Images are de-duplicated as JPEG XObjects (a 40-frame draft is 41 pages / ~350 KB), the PDF is built with the same dependency-free `serializePdfPages` writer, and it downloads as `storyboard-<render>.pdf`. **To reuse:** keep `xsheetData()` as the single merge of generated + manual rows, and feed page images through the same XObject list.
- **Reverse-engineering a long reference (`/competitor` competitor 2, v2):** download the video, scan it into candidate frames, OCR them to find screens that explain the product, crop to the content pane, and keep a versioned manifest (`public/data/competitor2-shots.json`) with `version`, time, chapter, caption, `useCase`, `use`, `sourceType`, `original` and storage URL. **Rights rule:** frames derived from the video are *generation references only* — never in the final video; original graphics built for v2 are cleared for use. Per-shot edits (caption, use case, use checkbox) live in the browser; the manifest carries the defaults. Upload with `tools/azure/upload-competitor-shots.mjs` (`AZURE_SAS_URL` env). **Cost:** fal drafts (`flux/schnell`) are ~$0.003/MP, selects (`flux/dev`) ~$0.025/MP; v2 graphics were built deterministically with Pillow at $0 because the fal key returned 401. Spend on final selects, not iterations.
- **Reference images & model escalation (`/storyboard` + `tools/fal/reference-images.mjs`):** storyboard cards show AI reference drafts generated from `public/previs/manifest.json`. Start with the cheapest model that expresses the idea (`fal-ai/flux/schnell`, 4 steps, fractions of a cent), and step up (`fal-ai/flux/dev`, then premium/retouch) only when the scene, wording and composition have stopped changing. Iteration is where the cost goes; the final selects deserve the better model. Better inputs make better references: improve the script and the visual brief before paying for a better model. `FAL_KEY` is read from the environment only. Images and a manifest (model, steps, seed, prompt) land in `public/storyboard/refs/`. Text-looking artifacts in the art are expected: all words belong in the layout layer, and the final plates are text-free.
- **Critic & Page Readiness Slideshow (`/critic` + `public/assets/critic.js`):**
  - `/critic` provides a 3-stage Edit Decision List (**Pre-Production**, **Production**, **Post-Production**), a scene-by-scene EDL table, and an interactive **Page Readiness Slideshow** + 20-page scoreboard.
  - `public/assets/critic.js` injects a live **Critic Slide Strip** (score `/100`, readiness status, red gaps, and `◀ Prev / Next ▶` slideshow controls) onto every individual page.
- **Pre-Render Gate (`hyperframes check --json`):** Must pass with **0 errors** across `lint`, `runtime`, `layout`, `motion`, `contrast`, `craft`, and `audio` before rendering.
- **Final voice swap (v0.62):** draft with free local Kokoro; for the final cut any TTS may replace the voice (this video: fal.ai `fal-ai/elevenlabs/tts/turbo-v2.5`, voice *George*, British documentary read) **as long as it writes the same contract**: `public/video/assets/audio/<ID>.mp3` + `<ID>.words.json` (`{scene, text, voice, audioDuration, words:[{w,start,end}]}`). Long scenes are synthesised in chunks; offset each chunk's word times by the running audio duration before joining. Then re-run frames → captions → animation plan → capture → mix, because every build-in is anchored to words. Paid voices follow the `--dry-run` + $2 cap rule. *Gap:* this run was ad hoc; wrap it as `tools/fal/voice.mjs` before the next video.
- **Frames before the render (v0.5.0):** review every render on **`/frames?v=<render>`** first (example: `https://claude-architect-exam.fly.dev/frames?v=initial-format-v1`), one still per sentence with its line, before watching the MP4 on `/review`. Fix layout, wording and visual choices at the frame level (cheap: a slide or beat change), and only then judge pacing, voice and sound on the full watch. The workflow task `previs.frames-review` comes before `previs.review`; every render reply links the `/frames?v=` page before the `/review` page.
- **Platform screenshots for the shot list (v0.5.0):** real screens (the community classroom, the certificate on LinkedIn) are captured in the creator's own signed-in browser through Claude in Chrome (never typing a password: if a site is signed out, the creator signs in). Save them to `public/video/assets/broll/screens/<platform>-<what>.jpg`, crop away anything that is not the subject (ads, other people's names and faces, messages, subscription banners, unread badges, other communities' icons, unfinished placeholder text such as "todo"), and add a B-roll entry to `public/data/shotlist.json` → `broll: [{scene, id, title, desc, img, source, captured}]`; `/shotlist` shows the still under the shot with its source link and date. A capture is a placement reference and a draft insert; re-record it as screen video for the final cut.
- **Shot-list screens in the frames (v0.6.0):** a captured screen gets a `screen` beat in `spec/render/screenplay.mjs` (`{at, slide:'screen', img, img2?, url, tag, headline, sub, shot}`, `img` = file in `broll/screens/`, `shot` = the shot-list id). `tools/render/slides.mjs` `screen()` inlines the JPEG as a data URL (slides load through `setContent`) inside browser chrome with the headline and capture date on the left, so the frames show the real screen where the shot list places it.
- **Animations in the shot list (v0.6.0):** after a render, `node tools/render/sync-shotlist-animations.mjs <render>` writes `public/data/shotlist.json` → `animations: {render, scenes:{s1:[{slide,label,start,end,steps,shot?}]}}` from `renders/<render>.json` shots; `/shotlist` shows one 🎞️ **Animations** row per scene (filter "Animations") with timecodes linking to `/frames?v=<render>`, so the editor sees every motion graphic already built next to the A-roll and B-roll.
- **Title & thumbnail on `/frames` (v0.6.5):** the board opens with a packaging card (hidden while a filter is on): the video **title** from `renders/<render>.json` `title` with its character count (⚠️ over 70), the **YouTube thumbnail** (`public/video/assets/cards/youtube-thumbnail.png`) at full width plus at search-result size (168 px), and **frame 1** with its line, so title, thumbnail and the opening frame are judged together. It has its own feedback box (key `pack-title-thumb`, included in the copied prompt); images open in the media modal.
- **Online gate: Review PDF sign-off (v0.6.9, guardrail):** nothing goes online (YouTube upload, Skool post, Short, ads) until the creator has **confirmed the 🖨️ Review PDF of that exact render**. On `/frames` the **⏳ Confirm Review PDF** button (asks once) calls `POST /api/review-signoff {render, confirmed}`, stored as `store.reviewSignoff[render] = {render, confirmed, by, at}`, logged in activity, and ticks the workflow task `publish.review-pdf-ok` (before `publish.upload`); the button then reads ✅ with who and when, and can be withdrawn. `/videos` and `/short` show a red 🔒 banner until a render is confirmed and name the confirmed render. Claude never confirms it on the creator's behalf and never uploads or posts a render that isn't confirmed; a new render needs a new sign-off. The review site itself (Fly deploy of the workspace) is not "online" in this sense and keeps deploying after every change.
- **Frames print (v0.6.8):** **🖨️ Review PDF** (`GET /api/frames.pdf?render=<id>`, `buildReviewPdf`, opens inline) is the simple, readable print: A4 portrait, white, cover with the title and thumbnail plus how-to-use, then **four frames a page** grouped under scene bars; each row has the 960 px frame copy, the timecode in large amber type, the spoken line at 11.5 pt, the creator's note from `/api/frame-feedback` (if any), and an **OK** tick box with a line to write on. No X-sheet terms. The detailed one-frame-a-page deck stays as **⬇ X-sheet PDF** (`&layout=xsheet`). Browser print / 📄 Export PDF of `/frames` uses `@media print` rules: white cards, two columns (frame | line + note), X-sheet, poses, player, tags, filters and buttons hidden, no card split across pages.
- **Keyboard on `/frames` (v0.6.8):** ↓ / ↑ anywhere on the page (not while typing, not with a popup open) move to the next / previous frame card, centre it and outline it; **Space** plays the outlined card in the cell player. Inside a feedback box ↓ / ↑ / Tab keep jumping between feedback boxes.
- **Cell player on `/frames` (v0.6.6):** under the START / MID / END strip every card has a player to feel the frame: a live 16:9 view (a `DuetAnimatic` view built on first use, drawn from the cell's camera/fx/tween), **▶ Play with audio** (one shared `Audio` on the render MP4, seeked to the cell; a silent clock takes over if audio can't play), a scrub bar over the cell with **START / MID / END** markers at the same `POSE_AT` times as the stills (click to jump; the active pose is outlined in the strip), 0.5× / 1× speed, Loop, and **±1.5 s** to hear the cut in and out. Readout: timecode, frame number, % of the cell and the current pose. Only one cell plays at a time; pressing another card's play stops the first. Play shows **⏳ Loading…** and holds the picture at the start until the audio has seeked there (first play fetches it), so motion and sound start together; without audio after 4 s it runs on a silent clock and says so.
- **Light frames + caching (v0.6.6):** `extract-frames.mjs` writes a 960 px `-sm.jpg` beside every 1920 px frame (`frames.json` `thumb`); cards, poses and the cell player load the light copy, the lightbox and pose popup load the full frame. The packaging card uses `youtube-thumbnail-preview.jpg` / `-336.jpg`, the PNG only in the popup. `serveFile` sends `ETag` + `Last-Modified` on every file and answers `If-None-Match` with 304; media (images, audio, video, fonts) gets `public, max-age=86400, stale-while-revalidate=604800`, pages/JS/JSON stay `no-cache`. Because frames are re-extracted under the same file names, `/frames` appends `?c=<frames.json createdAt>` to every frame image, so a new extraction is never hidden by the day-long cache. The hidden render `<video>` uses `preload="none"`.
- **Frame card layout on `/frames` (v0.6.3):** each card is two columns. **Left** (`minmax(380px, 600px)`): the frame still, then directly under it the **🎬 Animation keyframe · X-sheet** panel (`#0B1120` surface) with a 4-column grid: X-sheet frame · Exposure · Layer · Keyframe, then Action / dialogue (3 columns) + Tween, then X-sheet note full width, so every control is visible without scrolling. **Right**: timecode bar, 🎙️ spoken line with context, tag pills, priority/status, the feedback box, and under it the **START / MID / END** pose strip (`#111827` surface, same left/right edges as the feedback box), so the bottom-right quadrant carries the keyframe previews instead of empty space. Below 820 px the card stacks to one column and the X-sheet grid drops to 2 columns.
- **Shot gate: frames approve, then the render (v0.6.0, guardrail):** new shots never go straight into the reviewed render. (1) A new shot is added to `shotlist.json` `broll` with `img` and `status:'proposed'` (generated) or as a `screen` beat in a **frames candidate** render. (2) `/frames?v=<candidate>` shows it in the scene's shot block (🟣 PROPOSED badge, purple border; ✅ IN RENDER for shots the render already carries). (3) Only after the creator approves the frames (scene feedback or a direct "approved") does a proposed shot get `status:'approved'` and a beat, and only then is the candidate marked `(current)` on `/review`. A candidate stays listed on `/review` as "awaiting frames approval". Rejected shots are removed from the shot list and their files deleted in the same change.
- **Generated shots: Canva first, fal.ai second (v0.6.0, guardrails):** shots the screenplay describes but nobody can film (comic panels, illustrated inserts, stand-in B-roll) are generated from the screenplay's own wording. Try **Canva** `generate-image` first; use **fal.ai** (`fal-ai/flux/dev`, `landscape_16_9`) only when Canva cannot make it (credit cooldown, refusal, poor result) and say which. Guardrails: the fal key lives only in Azure Key Vault (`FAL-API-KEY` in the project vault) and is loaded into the environment for the call; never in the repo, commits, `public/`, logs, prompts on the site, or chat replies. Files go to `public/video/assets/generated/<scene>-<what>-<canva|fal>.jpg` with `manifest.json` `[{file, scene, generator, prompt, created}]` (no keys, no signed URLs). No real person's likeness (the creator appears only as a generic cartoon unless he supplies his own photo), no third-party logos or brand marks, and every generated shot is labelled with its generator on `/frames` and `/shotlist`. Each paid call gets a 🎨 line on `/cost` (`[CONFIRM]` price). Image models garble lettering, so **generate comic and illustrated shots text-free** ("no text, no letters, no speech bubbles, clear space for a caption") and add every word in code (`tools/render/letter-comics.py`: crop to 1920×1080, banner, stamps, bursts, labels over any garbled text), so spelling is always right. A generated still is a placeholder or insert; it is replaced if the creator prefers a filmed or hand-made shot.
- **Review → render loop (v0.59–v0.62):** every note on `/review` for render *vN* becomes a numbered fix in *vN+1*; the CHANGELOG entry lists each fix by scene and timecode, and `/review` switches its current render to the new version. Stop when a full watch produces no new notes.
- **Native 1080p (v0.60):** plates, slides and frames are extracted at 1920×1080 (`-q:v 2`), never upscaled from 960 px. `dim` takes `alpha` (0–1) so a diagram can be spotlit over a darker background; a new fx key goes in the four places listed in AGENTS.md.
- **External AI critique (v0.61):** `/critic` keeps an **🤖 AI Critique Prompt & Versioned Answers** panel from `critique.json` `externalReviews: [{version, date, prompt, summary, missing, improvements}]` (one entry per render version): upload the render to an external model with the stored prompt, add its answer as a new entry, and turn it into fixes. The workflow task `critic-ingest` makes it a step of every render.
- **Publish package (v0.59.1–v0.7.22):** `tools/render/build-thumbnail.mjs` renders the curiosity-first 1280×720 **YouTube thumbnail** (and `-full.jpg`, `-preview.jpg`, `-336.jpg` for search-size QA, preserving `public/video/assets/thumbnail/presenter-source.jpg`) from `spec/render/packaging.json`. `/videos` (`📺 YouTube Publish`, backed by `GET/POST /api/publish`) holds the editable curiosity title, chaptered description (auto-built from `renders/<render>.json`), thumbnail + 168×94 preview, and Review PDF gate. Entering the `publish` stage pins it to ⭐ Favorites.
- **Curiosity packaging rule (§6.4, v0.7.22):** Every video's packaging (**thumbnail + title + first 2 description lines**) must create **one coherent curiosity loop** that opens an information gap rather than summarizing or spoiling the answer. **Thumbnail:** 2–4 punchy words + visual tension (`❌ CLEVER PROMPTS` vs `🔒 WHAT IT ACTUALLY TESTS`), solid contrast readable at `168×94`, text in front of the presenter's face, zero unverified `%` or `[CONFIRM]` claims. **Title:** ≤70 chars, unexpected contrast without giving away the answer. **Description:** lines 1–2 raise the stakes above the fold, followed immediately by the main community/action CTA matching the spoken outro, then curiosity-labeled chapters (`renders/<id>.json`), next-video teaser, and zero `[CONFIRM]` tags. Driven per project via `spec/render/packaging.json` + `/api/publish` (`g3-curiosity` on `/checkpoints`).
- **Presenter face on a designed thumbnail (v0.4.0):** when the thumbnail is designed elsewhere (e.g. an AI image with a placeholder silhouette), `python3 tools/render/compose-thumbnail.py <base> <headshot> public/video/assets/cards/youtube-thumbnail.png` cuts the face out with rembg (`isnet-general-use`), removes profile-photo extras (green band pixels, letters outside the person, the photo background with any logo), covers the silhouette with the background gradient, rebuilds a shoulder the band hid by mirroring the other one (filled with the jacket colour), runs the body off the bottom edge (no mid-air fade), keeps the panels and headline in front of the person, adds a cyan rim glow and writes the 1280×720 PNG plus a `-full.jpg`. Keep the face clear of the headline panels; tune `scale` and the offset in the script. Sources live in `public/video/assets/thumbnail/`.
- **Confirm destructive actions (v0.58.1):** any button that clears more than one item (`/review` 🗑️ Clear all) asks `confirm()` first.
- **Sanity Gate (`/sanity`):** Verifies 100% of scenes have `200 OK` images, `200 OK` Kokoro MP3s, and balanced WPM pacing (`~140–160 wpm`).

### 6.1 Vertical Short from the final render (reusable pattern, v0.64–v0.65)

Every finished video also ships a **Short** (1080×1920, 30 fps, ≤60 s) cut from the final render, so one build feeds the Shorts shelf and points back to the full video.

**Short rules (from the v1 review):**
- **Hook first, in the voice:** the first spoken line is the hook (a contrast works: *"Normal Claude waits for a question. Duet messages you first."*). Never open on a line that needs the long video's context ("in the next three minutes").
- **Show only what the voice says:** every on-screen item is a phrase from the voice-over, appearing on its word. No leftover slide furniture, diagrams or labels from the long video.
- **No permanent header** and **no presenter face**: the Short delivers the idea, not the presenter.
- **The CTA is the end card only** (▶️ full breakdown + 🔔 subscribe), never on screen during the content.
- One idea per card, big type (72 px items, 104 px emoji), ≤4-word captions; keep the right 130 px and bottom ~300 px clear for the Shorts UI. Aim for 30–45 s.

**Plan (editorial, versioned):** `spec/shorts/<id>.json`.
- `layout: "cards"` (default for new Shorts): `beats: [{why, from, to, title?, kind: 'stack'|'bars', items: [{at, emoji, text, value?, label?}]}]` + `endCard: {seconds, audioFrom, emoji, cta, button, sub}` + `title`, `description`, `fullVideo`, `hook`, `thumbnail`. `from`/`to`/`at` are source-render seconds (word starts from `<render>.captions.json`); beats may be reordered (hook first, payoff last).
- `layout: "framed"` (v1, kept for reference): `segments: [{from, to, why}]`, `hook`, `cta`; the 16:9 render fit to width over a blurred fill with the hook above and the CTA below.

**Build:** `node tools/render/make-short.mjs spec/shorts/<id>.json [--dry-run]`.
- Snaps each beat to word boundaries (0.15 s before the first word, 0.25 s after the last, never into a neighbour word); fails over 60 s.
- **cards:** one state per change (an item appears or a caption chunk changes); each state is an HTML card screenshotted by headless Chrome (emoji and type match the site), played with frame-exact durations; the newest item gets the orange highlight; `bars` grow per word. Audio: the final mix cut per beat with 60 ms fades, plus `audioFrom` music under the end card (fade out), `loudnorm` −14 LUFS / −1 dBTP.
- **Outputs:** `public/video/shorts/<id>.mp4` + `<id>.jpg` poster + `<id>.json` (layout, beats as built with their spoken text, duration, size, title, description) and `index.json` (newest first).

**Shorts thumbnail (v0.66):** every Short ships a vertical cover, `public/video/shorts/<id>-thumb.png` (1080×1920), from `thumbnail: {tag?, emoji?, lines: [{text, accent?}], foot?}` in the plan. Rules: the hook's own words (white setup lines, orange payoff lines, ~124 px), one big emoji, no face, high contrast on the navy brand gradient, everything inside the centre 1080×1350 so the 4:5 grid crop on the channel page and the Shorts UI never cut it. It is built with every render, or alone with `node tools/render/make-short.mjs spec/shorts/<id>.json --thumb-only` (updates `<id>.json` `thumbnail`).

**`/short` (🚀 Publish menu):** plays the newest Short in a 9:16 frame (picker for older versions), shows its thumbnail with a PNG download, downloads the video, copies the Shorts title and description (with the full-video link) and lists the beats; a row click seeks. `/render` carries the step (5c).

**Upload** as a YouTube Short whose description links the full video; re-verify any price in the beats on the day.

**To reuse:** copy the newest plan, rewrite the beats from the new render's captions, run the tool.


### 6.2 YouTube ads at minimum spend (reusable pattern, ported in v0.3.0 from claude-duet v0.67–v0.69.2)

After publishing, a **cold-audience test**: show the video to people outside your own audience (not subscribers, not past viewers) for the least money, and learn whether strangers watch it. For this video it tests the `/why` bet (50× usual visitors).

**Rules:**
- **The workspace never spends.** It plans, estimates and generates code; the campaign is built in the Google Ads UI (by the owner, or by Claude in Chrome per the runbook). No Google API, no stored credentials, nothing in Key Vault.
- **Cap ≈ $5:** £3.90 campaign total in the owner's **GBP** account (≤ $5 at GBP/USD 1.25–1.35), £0.65/day, 6 days. Convert any USD cap *down*. Spend more only after the retro.
- **Two locks:** the campaign-total budget in Google Ads **plus** the spend guard (`GET /api/ads/guard.js`), an hourly Google Ads Script that **only pauses** video campaigns whose name contains `campaignName` once lifetime ≥ cap or today ≥ daily.
- **Strangers only:** exclude subscribers + viewers (YouTube segments created first in Audience manager; new segments can fail to save as exclusions for a few hours).
- **Cheapest useful signal:** in-feed, max CPV, 3–6 tight keywords, YouTube only, made-for-kids excluded, AI label on.
- **Claude clicks Create campaign** only after the owner's yes for the exact cap and dates; sign-ins, passkeys, payment and script authorisation stay with the owner.
- **No invented numbers:** CPV range is an assumption; UI names carry `[CONFIRM]`.

**Pages:** `/ads` (plan, estimate, 📣 readiness card shared with `/prerequisites` via `public/assets/ads-status.js`, 🚀 launch log from `public/data/ads-launch.json` with screenshots in `public/ads/shots/<launch>/`, spend guard, results) and **`/ads-runbook`**, which renders [`spec/ads/RUNBOOK.md`](ads/RUNBOOK.md) and adds a tick box to every numbered step under a *Phase* heading (Phase 0 make the ad → 1 before you start → 2 build the campaign → 3 while it runs → 4 after the end date → retro), saved in `localStorage` (`ads-runbook-ticks-v1`). Passkey re-auth: [`spec/ads/GOOGLE_PASSKEYS.md`](ads/GOOGLE_PASSKEYS.md).

**To reuse:** rewrite `defaultAds()` (video link, campaign name, keywords, ad copy), the runbook's Phase 0 copy, and add a launch entry to `ads-launch.json`; keep the cap, guard and exclusion.

### 6.3 Retro after the ad (reusable pattern, v0.3.0)

When the ad's end date passes, the owner goes over the video: **how it performed and what they learned.** `/retro` (🚀 Publish, `public/retro.html`, `/api/retro`, store key `retro`):
- **KPI cards:** total views, **multiple vs usual** (`views ÷ baselineViews`, goal 50× from `/why`), ad spend and cost per view (live from `/api/ads` results, never typed twice), **paid vs organic retention** (avg % viewed; within 5 points = the video travels, otherwise fix the first 15 s), community joins/posts, and the Why score planned → actual.
- **Inputs:** dates (published, ad start/end, retro), 13 metrics typed from YouTube Studio (nothing is fetched), 11 guided questions (`RETRO_QUESTIONS`: goal, worked, didn't, surprise, hook, ads, 3D, AI, career, community, next experiment; each a `data-fb-section` so 💬 annotations work), **tagged learnings** (3D, AI, story, ads, career, community, process; ⭐ keep = carry into the next video's spec) and a **verdict** (🚀 scale · 🔁 iterate · 🛑 stop) with a hint from the retention gap.
- **Out:** 📋 markdown and 🤖 an analysis prompt that tells the model to use only the given numbers and label claims SOURCED / ESTIMATED / OPINION. Saves through `SaveStatus.run` with read-back verify; logs `retro: n/11 answers · n learnings · verdict`.
- **After it:** score the actual column on `/why`, tick `retro` on `/workflow`, run `npm run spec:snapshot -- --label final`, and move ⭐ learnings into MASTER_SPEC.

**To reuse:** keep as is; edit `RETRO_QUESTIONS` if the next video has different goals.

### 6.4 Curiosity packaging (reusable pattern, v0.7.22)

Every video's publish package (**thumbnail + title + top-2 description lines**) forms one open curiosity loop rather than giving away the payoff:
- **Thumbnail (`tools/render/build-thumbnail.mjs`, `spec/render/packaging.json`):** 2–4 punchy words + clear tension (`❌ CLEVER PROMPTS` vs `🔒 WHAT IT ACTUALLY TESTS`), readable at `168×94` (`youtube-thumbnail-336.jpg`), text in front of the presenter (`presenter-source.jpg`), zero unverified `%` or `[CONFIRM]` stats.
- **Title (`/videos`, `GET/POST /api/publish`):** ≤70 chars highlighting the unexpected contrast without spoiling the framework.
- **Description:** first two lines raise the stakes above the fold, followed immediately by the primary action CTA, then curiosity-labeled chapters (`renders/<id>.json`), next-video teaser, and zero `[CONFIRM]` tags. Gated on G3 (`g3-curiosity` on `/checkpoints`).

**To reuse:** edit `spec/render/packaging.json` per video and run `node tools/render/build-thumbnail.mjs`.

### 6.5 Generations ledger & type filters (reusable pattern, v0.7.23)

Every finished AI/TTS/media artifact across the workspace is tracked in one typed ledger (`public/data/generations.json`) and surfaced on `/generations` (`public/generations.html`, between `/frames` and `/review` in `▶️ Video & Review`):
- **Schema (`items[]`):** `{ id, kind, scene, model, costUsd, prompt, rationale, file, usedIn[] }`, plus top-level `{ updatedAt, count, usedCount, totalCostUsd }`.
- **Supported `kind` taxonomy:** `voice-clone` (creator voice clone MP3s, e.g. `vc_*.mp3`), `tts` (narrator/scratch TTS, e.g. ElevenLabs & Kokoro), `image` (generated stills, lettered comics, Canva frames), `video` (generated clips), `thumbnail` (1280×720 YouTube cover), `music` (background beds), and `sfx` (transition & impact effects).
- **UI & API contract:** `#kind` dropdown and synced clickable `#typeChips` (`All types (N)` + per-kind counts), `#used` filter (`used` / `unused`), live text search, unique ID `📋 Copy` button, type-aware inline players (`<img>` via `media-modal.js`, `<video>`, `<audio>`), live cost/usage tally, and **⬇ Download ZIP** backed by `GET /api/generations.zip?kind=…&used=…&q=…`.

**Optional avatar clips:** `/avatar` is optional, never a blocker. Its ✅ good-take checkmarks save through `/api/avatar`, and finished clips are merged into `/generations` as `avatar` items so they can be reviewed with the rest of the ledger.

**To reuse:** log every paid/local generation into `public/data/generations.json` under its matching `kind` so `/generations` and `/cost` stay complete across every video.

### 6.6 Pinned comment manager & Short packaging checks (`/pinned-comment`, v0.7.32)

Every public YouTube upload (both the **main video** and every **YouTube Short**) ships with a custom thumbnail, a curiosity-first description containing both the full-video link and the community CTA, and a **pinned top-level comment** pointing viewers directly to the community (`https://www.skool.com/delivery-pilot`):
- **Page & API:** `/pinned-comment` (`public/pinned-comment.html`, listed in **🚀 Publish** after `/short`, wired two-way via `nav.js` `FLOW`/`RELATED` and scored in `critic.js`) backed by `GET/POST /api/pinned-comment` (`store.pinnedComments`, seeded dynamically from `spec/render/packaging.json` and `public/video/shorts/index.json`).
- **Comment workflow & API limits (`tools/youtube/pinned-comment.mjs`):**
  1. `videos.update` + `thumbnails.set` apply the Short's title, Skool-linked description, and `1080×1920` vertical cover (`shortsAspectRatio`).
  2. Top-level comments can be posted via YouTube Data API v3 `commentThreads.insert` (`tools/youtube/pinned-comment.mjs --post`, requiring `https://www.googleapis.com/auth/youtube.force-ssl` included in `upload.mjs` / `pinned-comment.mjs --auth-only`) once the video is `unlisted` or `public` (YouTube blocks public comments on `private` videos).
  3. Because YouTube Data API v3 has **no** endpoint to pin a comment, the tool (`--open`) and `/pinned-comment` link straight to `https://studio.youtube.com/video/<id>/comments` so the owner clicks **⋮ → Pin** and ticks `📌 Pinned` on `/pinned-comment`, which auto-ticks **`g3-pinned-comment`** on `/checkpoints`.
- **Checkpoints (Gate G3 in `public/data/lessons.json`):** `g3-short-packaging` (Short uploaded with `1080×1920` custom thumbnail, curiosity description, full-video link, and community CTA) and `g3-pinned-comment` (community pinned comment posted and pinned on both main video and Short), linked to lesson `L32`.

**One Launch Readiness bar:** `/videos`, `/short` and `/pinned-comment` all mount `public/assets/launch-readiness.js` (`#launchReadiness`), which reads `GET /api/launch-readiness` and shows every G3 / launch gate in one place: Review PDF signed, Azure backup saved, Short cut, pinned comment ready, ad cap set, plus the G3 PDF/Short-packaging/pinned-comment ticks. The card turns **🚀 Ready to Go Public** only when every gate passes; otherwise it names each open gate with a link.

**To reuse:** update `spec/render/packaging.json` (`topCta`) and `spec/shorts/<id>.json` (`youtubeId`, `youtubeUrl`), then prepare and verify pinned comments on `/pinned-comment` before switching a video or Short to Public.

---

## 7. Reusing `spec/` for a New Video (Quick Checklist)

−1. Pass checkpoint **G0** on `/checkpoints` (§21): topic, project facts in AGENTS.md, Fly slot, keys in Key Vault, Mac-only steps, template clean-up, privacy, claims, terms, generation plan, script freeze.
0. Open `/why`: write the rationale and score the planned column. Build at 80+ (§18).
1. Copy `spec/`, `tools/`, `server.mjs`, and `public/` into your new video repo (or fork `claude-duet-video`). To start from the exact kit a finished video used, use its frozen copy in `spec-releases/<app>-v<version>-final/spec/` (§18).
2. Update `spec/skills/claude-duet-video/example/script-ours.json` with your new scenes.
3. Update `PROMPTS` and `FEELING` in `spec/skills/claude-duet-video/src/previs.py` and run `--manifest-only`.
4. Generate missing stills with `mflux-generate-flux2 --model flux2-klein-4b --quantize 4` (or DeepInfra).
5. Start Kokoro (`bash tools/kokoro/start.sh`) and run `node tools/kokoro/generate-previs.mjs`.
6. Run `node tools/hyperframes/build-composition.mjs`, check with `hyperframes check --json`, and render with `hyperframes render`.
7. Edit `spec/workflow.json` for the new video's stages and tasks (§12), and set `SYNC_URL` / `fly.toml` `app` to the new Fly app (§13).

> **Faster and safer:** steps 1–7 are automated by `npm run new-video -- <dir> --title "…"` (§15). It fills every token, writes starter data, sets the Fly app and sync target, validates by booting the server, and writes a TODO list of the lines to rewrite.
8. Inspect on `/player`, `/review`, and `/sanity`.
9. Finish every change with **commit → push → `fly deploy` → check `/healthz`**, and write the new feature back into this spec (§11).
10. Before the shoot pass **G1**, after it **G2**, and before anything goes online **G3** (`/checkpoints`, §21).
11. When the video is final: run the lessons retro (§21: every inbox item becomes a lesson), cut the Short (§6.1), then `npm run spec:snapshot -- --label final`, commit, push, deploy; a week later score the actual column on `/why` (§18).

---

## 8. Local Services & Readiness Checks (reusable pattern)

Local-only services (Docker, the Kokoro container, Ollama, mflux) are checked **by the server**, never directly from the browser, which avoids CORS and keeps one source of truth.

- **`GET /api/prereq-status`** returns `{ docker, container, kokoro, voices, checkedAt }`, each with `{ ok, detail }`.
  - `docker`: `docker info` (Docker Desktop or Colima, whichever context is active).
  - `container`: the first container whose **name or image** contains `kokoro`, preferring a running one. Override with `KOKORO_CONTAINER`.
  - `kokoro`: `GET $KOKORO_BASE/health` (default `http://localhost:8880`). `voices`: `GET /v1/audio/voices`.
  - Every check has a timeout of 3–4 s and **fails soft**. On Fly.io they show ❌ by design.
- **`POST /api/kokoro/speak`** `{ text ≤1000 chars, voice, speed 0.5–2 }` proxies to Kokoro and returns `audio/mpeg`. It's for in-page test playback.
- **`/prerequisites`** shows a ✅ / ❌ card per check on page load.
- **`/kokoro`** (sub-page of Prerequisites) covers how to use Kokoro, including the Chrome right-click **“Send to Kokoro TTS”** extension:
  - **Readiness stages** in dependency order (server → Docker → container → API → voices). The first failing stage becomes **“👉 What to do next”**, with its fix command and a copy button.
  - **Auto-check** every 15 s / 30 s / 1 min / 5 min, or off.
  - **Notifications:** browser `Notification` API (needs a click to grant) plus an in-page alert log that always works. Alerts fire when a stage **goes down or comes back**, plus a **reminder** of the next step every 5/10/30 min while not ready. Preferences and log are kept in `localStorage`.
  - **Voiceover workflow** checklist (start → test → speak → use extension → fix lines → generate previs VO → captioned VO → `/sanity` → stop). Once Kokoro is ready, the next unticked step becomes the “what to do next” reminder.
  - **Try it:** a text box, a voice picker filled from `/v1/audio/voices`, speed, and playback.
- **To reuse for another service:** add a check to `/api/prereq-status`, add a stage `{ key, name, fix, cmd }` to `STAGES` in `kokoro.html` (or a copy of it), and add a card on `/prerequisites`.

### 8.0 Secrets in Azure Key Vault (prerequisite, v0.7.5)

Paid API keys and deploy tokens live only in the project Key Vault (`dp-kv-deliverypilot`): `FLY-API-TOKEN` (deploy), `FAL-API-KEY` (fal.ai images and the ElevenLabs voice-over), YouTube OAuth tokens. Tools read them into the environment for one command and never write them to files, logs, commits, the site or chat. **The creator stores or rotates a key himself in a terminal, so it is never typed into chat or shown on screen:**

```sh
# zsh (macOS default). New key from https://fal.ai/dashboard/keys; delete any key that was pasted in chat.
read -s "K?fal key: " && az keyvault secret set --vault-name dp-kv-deliverypilot -n FAL-API-KEY --value "$K" -o none; unset K
# bash: read -rsp 'fal key: ' K && echo && az keyvault secret set --vault-name dp-kv-deliverypilot -n FAL-API-KEY --value "$K" -o none; unset K
```

The trailing `%` zsh prints after the prompt is only its "no newline" marker. Use it with: `FAL_KEY="$(az keyvault secret show --vault-name dp-kv-deliverypilot -n FAL-API-KEY --query value -o tsv)" node tools/fal/elevenlabs-vo.mjs`. A key that fal rejects ("invalid key credentials") is replaced this way; a key that appeared in chat is always rotated. Listed on `/prerequisites` (table row + checklist item).

### 8.1 Machine doctor (`npm run doctor`, v0.51)

`tools/setup/doctor.sh` is one POSIX `sh` script that checks every tool the pipeline uses and says how to fix what is missing. It follows the patterns of a good one-command installer (studied from `https://v2.video/install.sh`), but **checks only and never installs**:

| Installer lesson | How the doctor applies it |
|---|---|
| Detect the platform first, refuse clearly on an unsupported one | `uname -s` picks Homebrew hints on macOS and package-manager hints on Linux |
| Per-package-manager hints (`apt`/`dnf`/`pacman`/`apk`/`zypper`), `sudo` only when not root | `hint <pkg>` prints e.g. `sudo apt install ffmpeg`, or `apk add ffmpeg` as root, or "install ffmpeg with your package manager" |
| macOS `/usr/bin/git` is a stub until the developer tools are installed | git counts as missing until `xcode-select -p` succeeds → `xcode-select --install` |
| Prefer `curl`, fall back to `wget` | the Kokoro health probe uses whichever exists, 2 s timeout |
| Every failure is a sentence that says what to do; nothing half-done | each row has `detail` + an exact `fix`; the run ends with "Ready" or "Not ready: install the FAIL items" |
| Optional steps never break the install (`setup … \|\| true`) | only **required** tools (Node 20+, git, ffmpeg, ffprobe) set the exit code; render (python3, Pillow, Chrome), voice (Docker, Colima only when no engine runs, Kokoro), deploy (fly) and keys are warnings |
| Verify before trusting (checksums) | versions are read, not assumed (Node below 20 is "too old"); secrets are presence-only: `FAL_KEY` / `DEEPINFRA_API_KEY` print "set", never a value |

Contract: `sh tools/setup/doctor.sh [--json] [--no-network]`. JSON is `{ os, ok, checks: [{ id, group, required, ok, detail, fix }] }`; exit 0 ready, 1 not ready, 2 bad option. `GET /api/prereq-status` adds it as `tools` (run offline, 5 s timeout, fails soft), and `/prerequisites` shows it as the **🧰 Machine check** table with a "Copy fixes" button. The Fly image copies `tools/setup/` so the page reports the server honestly (only Node is needed there).

**Evals (`npm run evals`, part of `npm run check`):** `spec/evals/prereqs/cases.json` holds 14 cases, each a fake machine — stub binaries on an isolated `PATH`, so results never depend on the real computer — with the expected exit code, per-check `ok`, the exact `fix`, text that must appear and text that must never appear (key values). `spec/evals/prereqs/run.mjs` runs them with zero dependencies; `DOCTOR_PATH=<copy>` runs them against a mutated doctor to prove they catch regressions (a leaked key, a dropped `sudo`). **To reuse:** add a check to the doctor with a group and a fix, add a case that removes it from the fake machine, run `npm run evals`.

---

## 9. Save Confidence UX & Autosave (reusable pattern)

Any page that saves data uses **`public/assets/save-status.js`** so the user can **see** the save land:

- `SaveStatus.run({ save, verify })` shows an animated panel: **📤 Sending → 🖥️ Server accepted → 💾 Written to storage → 🔍 Read back and verified → ☁️ Synced to the shared copy → ✅ Saved**. The ☁️ step reads the response's `sync` (§13) through `SaveStatus.syncText()`: *Synced to &lt;host&gt;*, *This is the shared copy (Fly.io)*, or a red *Not synced… retried on next load*. It has a progress bar, a check-mark pop, and a red ❌ with “your edits are still on this page” on failure.
- The **verify** step re-reads the store (`GET`) and confirms that this version id and its text are present. The green state only means the data really persisted.
- The POST response includes **`storage`** `{ where, host, bytes }` and **`total`** versions. The panel shows the real destination: `this Mac · data/scripts.json` locally, or `Fly.io volume /data · ams` in production. **Never label it with a provider that isn't used.**
- `SaveStatus.pill(el)` gives a persistent state pill (**● Unsaved changes** / **✅ Saved v7 · 10:21 · ☁️ in sync** or **· ⚠️ local only** / **❌ Not saved**) and a `beforeunload` warning while there are unsaved changes.
- **⌘S / Ctrl+S** saves. The save button is disabled while a save is in flight.
- **Autosave** (toggle **⚡ Autosave**, on by default, remembered in `localStorage`):
  - Saves **3 s after typing stops** through `SaveStatus.quiet({ save, verify })`. There's no panel; the pill animates **⟳ Autosaving…** → **✅ Autosaved v8 (autosave) · 10:21 · verified · ☁️ Synced to …**, with the same read-back check.
  - **One rolling version, not clutter:** POST `{ autosave: true, replaceId }`. If `replaceId` is the latest version and it is an autosave, the server updates it in place. Otherwise it appends `vN (autosave)`. Repeated autosaves don't fill the activity log.
  - **Manual save promotes it:** 💾 / ⌘S sends `replaceId` without `autosave`, so the rolling autosave becomes the named version `vN`. The next edit starts a new rolling autosave.
  - On failure the pill shows **⚠️ Autosave failed · retrying in 10 s**. When the tab is hidden or closed, pending edits are flushed with `fetch(..., { keepalive: true })`.
  - On load, if the latest version is an autosave, the page keeps rolling that same version.
- In use on: `/inspiration`. To add it elsewhere, include the script, wrap the existing POST in `SaveStatus.run` (manual) and `SaveStatus.quiet` (autosave), and send `autosave` / `replaceId` to an endpoint that implements the rolling rule above.

---

## 10. Definition of Done for Every Change

1. `npm run check` passes and the page has been loaded in Chrome (`open -a "Google Chrome" http://localhost:<port>/<page>`).
2. New pages are registered in `CLEAN_PAGES` (`server.mjs`), `nav.js` and `critic.js`, and linked from their parent page.
3. `package.json` version bumped (semver), with an entry at the top of `spec/CHANGELOG.md`.
4. **This spec updated and reconciled** with the code: the pattern section, §0 feature index, §3.1 API, §3.2 env vars and §5 nav (§11). **AGENTS.md** is updated if rules, building blocks or the workflow changed.
5. **Templates captured:** `npm run templates:update`. `npm run check` fails while they're stale. Run `npm run templates:test` when the kit itself changed (§15).
6. **Workflow updated** on `/workflow` (current stage, ticked tasks, note) so the 🔔 bell reminds of the right next step.
7. `git commit` → push → merge to `main`. **The merge deploys** (v0.7.18): `.github/workflows/fly-deploy.yml` runs `npm run check`, installs flyctl pinned to one release and verified by SHA-256 (no third-party action in the job that holds the token), runs `flyctl deploy --remote-only` with the repository secret `FLY_API_TOKEN` and waits until `/healthz` reports the new version; then open the page. Watch the run in GitHub Actions. Fallback when Actions is down: `caffeinate -i fly deploy -a <app>` on the Mac with the token from Key Vault (lesson L03). **New video:** create the secret once from Key Vault without showing it: `az keyvault secret show --vault-name <vault> -n FLY-API-TOKEN --query value -o tsv | gh secret set FLY_API_TOKEN -R <owner>/<repo>`.
8. **Kanban synced (§27):** in the same PR, move the cards this change finishes (or starts) in `public/data/kanban.json`, add a card for any new leftover it creates, and add the PR number to `prs`.
9. **Lesson check (§21):** if the change fixes something a default, gate or rule could have prevented, add it to the `/lessons` inbox or straight to `public/data/lessons.json` (`node tools/spec/lessons.mjs write`) in the same PR.

---

## 11. Spec Iteration Protocol

This file is iterated, not frozen. When the user asks for a new feature:

- Describe it **generically** (what problem, which files, which API, how to reuse), not as a one-off for this video. Project-specific values (app name, ports, voices) go in a table or env var.
- Put it in the matching section, or add a numbered section before **Links**. Keep sections short: rules, endpoints, files, and a “to reuse” line.
- Update §3 (layout), §5 (navigation) and §10 (done) when files, pages or steps change.
- Run `npm run templates:update` so the change reaches the next video (§15).
- Add the version's entry to `public/data/spec-updates.json` with **why** it changed and what prompted it (§26); `npm run check` fails without it.
- Log the change in `spec/CHANGELOG.md` under the new version, and mention the spec section touched. Add or update its row in the **§0 Feature index**, and bump the *Spec version* line at the top.
- **Scan `/changes` for reusable parts:** when a release adds a page, API, asset or tool, add it to [`spec/REUSABLE_PATTERNS.md`](REUSABLE_PATTERNS.md) (files, contract, reuse steps) alongside the matching MASTER_SPEC section. That file is the consolidated kit index; the executable copies still live in the workspace and reach `spec/templates/workspace/` through `templates:update`.
- **Reconcile, don't just append:** before closing a change, re-read every section the change touches and check it against the code. That includes fixes made after the first write-up, such as edge cases found in testing. Update endpoints (§3.1), env vars (§3.2), layout (§3) and navigation (§5) so the spec never describes an older behaviour.

---

## 12. Workflow Tracker, Bell & Reminders (reusable pattern)

- **Acknowledge / done + notes (bell):** every reminder can be acknowledged, and a manual task can be marked done through `POST /api/workflow` (`task.done`). Auto live checks are ack-only (they still fail until fixed). Per-stage notes and acknowledgements live in `dp-bell-notes` / `dp-bell-done`; **📋 Copy notification state** exports stage, progress, next action, failing checks, acknowledgements, your note and the workflow note. "Clear acknowledgements" resets the current stage.

Keeps you oriented: **where the video is, what to do next, and which direction to take**, on every page.

- **Stages live in `spec/workflow.json`** (reusable). Each stage has `id, name, emoji, page, goal, doneWhen, direction[]` and `tasks[]` (`id, t, page?, cmd?, check?`). The file also has `afterEveryChange[]`, the housekeeping list (spec, CHANGELOG, **AGENTS.md**, workflow, commit → push → deploy). Default 8-stage pipeline: Research & Topic (`research`) → Plan & Script (`script`) → Storyboard & Format (`storyboard`) → Previs & Animatic (`previs`) → Shoot & Studio (`shoot`) → Review & Critic (`review`) → Publish & Ads (`publish`) → Retro & Learnings (`retro`).
- **Progress lives in the store** (`data/scripts.json` → `workflow { current, done{"stage.task":bool}, note, updatedAt }`), never in the spec file. Approving every `/strategy` item (`POST /api/strategy`) auto-ticks `script.strategy` in the workflow and records a note.
- **`GET /api/workflow`** merges seed and progress, runs the live checks, and returns `{ stages[status: done|now|todo, progress, tasks[done, auto, detail]], current, next, note, afterEveryChange }`. **`POST /api/workflow`** `{ current? | task:{stage,id,done}? | note? }` updates it and logs to `/api/activity`. Auto-checked tasks can't be ticked by hand.
- **Live checks** (`check` names): `script-gaps` (count of `[CONFIRM]`/`[PROOF]` in the latest script), `script-named` (the latest version isn't an autosave), `kokoro` (health on :8880), `vo-audio` (scene MP3s vs scene count), `render` (an MP4 in `public/video/renders`), `review-signoff` (Review PDF confirmed in `store.reviewSignoff`). To add one, add a branch in `workflowChecks()` in `server.mjs` and reference it from a task.
- **`/workflow` → 📍 Where we are now:**
  - An animated **stepper** (✓ done / pulsing 📍 now / todo; click a stage to make it current).
  - The current stage card: goal, progress bar, tasks (🔄 live or a checkbox), *done when*, and ◀ / *Stage done →* buttons.
  - **👉 Do next** (the first open task, with its command and page), **🧭 Direction** tips, and **📝 What's happening now** (an autosaved note).
  - **🔔 Reminders**, the **✅ After every change** list, and **🕒 Recent activity**.
- **🔔 Bell (`public/assets/bell.js`, loaded by `nav.js` on every page):**
  - **Badge:** the number of open tasks in the current stage. It turns red when a live check fails.
  - **Panel:** where we are, do next, failing checks, note, and after every change.
  - **Toast** once per browser session.
  - **Desktop reminders** every 15/30/60 min, opt-in, sent once across all tabs (`localStorage`). Clicking one opens the task's page.
  - Refreshes every 60 s and fires a `workflow:update` event that pages can listen to.
- **To reuse:** edit `spec/workflow.json` for the new video's stages, keep the check names that apply, and add new checks in `workflowChecks()`.

---

## 13. Local ↔ Fly.io Sync (reusable pattern)

Localhost and the live site must show **the same latest version**. Fly.io holds the **shared copy**. Fly can't reach your Mac, so the **local server does all syncing**:

- **Pull on read:** `GET /api/scripts` on a local server fetches `${SYNC_URL}/api/scripts`, merges, writes locally, and pushes back anything Fly is missing. Throttled to once every 5 s per doc, with a 4 s timeout. The response includes `sync { ok, mode: synced|cached|offline|off, remote }`.
- **Push on save:** `POST /api/scripts` (manual or autosave) saves locally, then force-syncs, so Fly has the version right away. The response includes `sync`.
- **`POST /api/sync?doc=`** `{ versions[] }` (on the shared copy) sanitizes each version (`cleanVersion`), merges, and logs `synced` to activity.
- **Merge rule (`mergeVersions`):** union by `id`; the same id keeps the newest `updatedAt || createdAt`, which covers rolling autosaves and promotions; sorted by `createdAt`, then `id`. `(seed)` versions with identical content collapse to the earliest. Content is compared **after `sanitizeScenes`**, because a raw seed keeps the seed file's key order while synced copies are normalised. The rule is deterministic, so both sides converge.
- **When to push:** the local server sends the merged list to Fly whenever it differs from Fly's **raw** list (missing, older *or duplicate* versions), not just Fly's de-duplicated view. Otherwise Fly could keep a duplicate seed forever.
- **Offline:** saves stay local, the panel shows **⚠️ Not synced… retried on next load**, and the next read pushes them.
- **UI:** the save panel has a **☁️ Synced to claude-duet.fly.dev** step (§9). The pill shows **☁️ in sync** or **⚠️ local only**. On load it shows the sync state. While the page is open it checks every 30 s and offers **🔄 Newer version vN available · click to load** (never overwriting unsaved edits).
- **Config:** `SYNC_URL` (default `https://<app>.fly.dev`; `off` disables it). Sync is automatically off on Fly (`FLY_APP_NAME`). Scope: script docs (`ours`, `competitor`). Workflow state is not synced yet.
- **Testing:** never test against the real shared copy. Run a fake remote and local pair with temp data: `PORT=8301 SYNC_URL=off DATA_DIR=/tmp/r node server.mjs` and `PORT=8302 SYNC_URL=http://localhost:8301 DATA_DIR=/tmp/l node server.mjs`.
- **Security note:** the APIs are open (no auth), as before. Anyone with the URL can write. Add a token before sharing the URL widely.
- **To reuse:** set `SYNC_URL` to the new app's Fly URL, and keep `/api/sync` and the merge rule.

---

## 15. Templates & New Video Scaffolding (reusable pattern)

Start every new video from **the latest iteration of this workflow**, in one command, with validation. Details: `spec/templates/README.md`.

- **Capture, don't fork:** `npm run templates:update` copies the workspace files listed in `tokens.json` (`include`) into `spec/templates/workspace/`. It replaces this video's identity with tokens: `{{VIDEO_TITLE}}`, `{{APP_NAME}}`, `{{BRAND}}`, `{{SKOOL_URL}}`, `{{GITHUB_OWNER}}`, `{{AUTHOR}}`, `{{REGION}}`. `{{APP_VERSION}}` is left alone because the server stamps it. `workspace/` is never hand-edited.
- **Drift guard:** `npm run check` runs `templates.mjs check` and fails while `workspace/` differs from what `update` would produce.
- **Story leftovers:** `tokens.json` `review` regexes (names, places and hardware from this video) flag lines that still tell this video's story. They're listed in `manifest.json`, and a new repo gets them as a file / line / word TODO list.
- **Starter overrides** (`spec/templates/starter/`, hand-written): a generic `public/index.html` (title, `{{PREMISE}}`, live stage list), a generic `spec/workflow.json` (no names), and `public/_blank.html`, the **new page template**. Its header has the §10 registration checklist and it includes a working `SaveStatus` example. Files starting with `_` are never copied into `public/`.
- **`npm run new-video -- <dir> --title "…" [--premise --app --skool --owner --author --region --no-boot]`:**
  1. Fills the templates and copies `spec/` (the kit travels with the video).
  2. Applies the starter overrides.
  3. Writes starter data: 5 scenes with `[CONFIRM]`/`[PROOF]` gaps, a reference beat sheet, a previs manifest, `scenes.json`, a draft and transcripts.
  4. Resets the version to `0.1.0` with a fresh CHANGELOG.
  5. Writes the repo's **own `tokens.json`** and captures its own templates, so it can iterate too.
  6. **Validates:** no unfilled tokens; JS passes `node --check`; JSON parses; `CLEAN_PAGES` ↔ files; nav links ↔ pages, including special routes such as `/player`; then it boots the server with temp data and `SYNC_URL=off` and requires 200 from every page and core API.
  7. Writes `TODO-new-video.md` with ship commands (git, `gh repo create`, `fly apps create`, `fly volumes create`, `fly deploy`).
- **Safety:** it refuses a non-empty target directory. A new repo's `SYNC_URL` points to **its own** `https://<app>.fly.dev`, never to this workspace.
- **`npm run templates:test`** runs `new` in a temp directory, validates, and deletes it. Run it after changing `templates.mjs`, the starter files or `tokens.json`.
- **To reuse:** nothing to adapt. A new repo already has the kit, its own token map and its own captured templates.

---

## 16. Planning, feedback and menu pages (reusable pattern)

These pages make the workspace self-managing. They all follow the same shape: static HTML + a small JSON API, state on the Fly volume, and an activity entry so changes are visible on `/changes`.

- **`/about`:** `server.mjs` serves `index.html` for `/about` as well as `/`; the menu's 🏠 item points at `/about`. No duplicate page.
- **Feedback everywhere (`public/assets/feedback.js`):** loaded by `nav.js`, so every page gets a **text-selection annotation** flow: select ≥3 chars inside `main` → **💬 Feedback on this** → composer with quote, section, priority and note → `POST /api/page-feedback`. Saved open quotes re-highlight with the CSS Custom Highlight API (`::highlight(duet-feedback)`), and the bottom card saves a **whole-page** note into the same collection (drafts still persist per path in `localStorage`). A fixed 💬 dock lists the page's annotations, counts all open items and **📋 Collect prompt** copies/downloads one markdown brief of every open item grouped by page (`window.DuetFeedback.formatPrompt`, used by `/feedback` too). `/feedback` is the hub: filters by status/page, previews the bulk prompt, marks done/won't-do and deletes. State: `store.pageFeedback` via `GET/POST/DELETE /api/page-feedback` (max 500; quote ≤600, note ≤2000, priorities P0–P2); each create logs a 🗨️ activity entry. New pages inherit everything automatically; keep selection UI out of inputs, nav, footers and other interactive panels **unless they opt in**: a `textarea`/`input` with `data-feedback="Label"` takes selection feedback from its own text (selectionStart/End), and any element inside a `[data-feedback]` container does too even outside `main` (e.g. the animatic's description line). `[data-fb-section]` on an ancestor names the note's section, and the field label is appended (`s2-2 · 00:27:03 · S2 … › Animation description`). The pop, composer and toast sit above full-screen players (z-index 2147483100+); the animatic pauses when its description is pressed and ignores its shortcuts while you type. On `/frames` the animation description, motion spec, move list and the animatic description all opt in. **🔊 Highlight and read (v0.7.55):** the selection popup adds **🔊 Read with Kokoro** and the fixed dock adds **🔊 Read**, both reading the current highlighted text (or an opted-in `data-feedback` field selection) through `KokoroCtl.speak(..., { label: 'selection' })` from `kokoro.js`; clicking again or selecting new text switches playback, the dock stops it, and failures show a toast with the hosted/local hint. The controls are hidden in print.
- **`/changes`:** the curated log lives in `public/data/changes.json` (`entries: [{version,date,at,title,items}]`, newest first, emoji per item); `node tools/changes/sync-changes.mjs` adds every new CHANGELOG release with its release time (`at` = when the version first reached `package.json`, from git). Every entry, script version and activity row shows **date · time · how long ago** (`stamp()`, refreshed each minute). The page also renders live script versions (`/api/scripts?doc=ours`) and activity (`/api/activity`), with an emoji per action (💾 save, 🔄 workflow, 📝 feedback, 🗨️ page feedback, ✏️ edit, 🧭 menu, ✳️ strategy). The workflow's `afterEveryChange` requires an entry here.
- **`/menu`:** reorders nav groups. State `{order:{groupId:[keys]}, favorites:[keys]}` is stored via `/api/menu`; every up/down/move auto-saves after ~450 ms with a human note, and `/api/menu` logs it. **📋 Copy order** copies the JSON plus a readable list (saving first if a change is pending). Order-only posts keep the existing favorites. `nav.js` exposes `window.DUET_NAV` (defaults), applies the saved order, paints a **⭐ Favorites** group from `favorites` (hidden when empty; default `frames`), and adds a ☆/⭐ toggle to every menu item that saves without navigating. Server sanitizes keys (word chars and `-`, unique, ≤60) and returns the stored list.
- **`/strategy`:** pre-production changes. The server seeds `defaultStrategy()` (10 items: script lock, number verification, `[PROOF]` captures, face takes, phone walkthrough, boards, VO, comparison graphics, end card, QA gate). Each item has editable title/detail/note and `status` `proposed|approved|hold`; **✅ Go ahead**, **⏸ Hold**, **✅ Approve all**. `POST /api/strategy` stores items + `brief` and logs ✳️. The brief textarea is editable, copyable, and regenerable.
- **`/okr`:** one outcome + delivery objectives. Any understood line, open question or key result has 🗑; deleting hides it, stores `{hidden:[ids]}` in `/api/okr`, logs `/okr: deleted line — …` as `feedback`, and shows it in a "Deleted lines, sent to feedback" section. ↩ Undo (15 s) and ♻️ Restore all; *Collect feedback* includes deleted lines.
- **`/kanban`:** three columns with drag-and-drop and ← → moves, add/edit/delete, notes, copy board, counts, and a **📌 What's left** panel (open cards by owner: only the creator / Claude prepares, creator confirms / Claude can do, with a done bar). State `{cards:[{id,title,note,status,order,source?,owner?,prs?,repoStatus?,edited?}],removed[]}` via `GET/POST /api/kanban` (POST takes `deleted[]`), logged as 🗂️. The repo cards in `public/data/kanban.json` are merged in on every GET; keeping them current is a rule for every change (§27).
- **`/canva`:** import the PDF exported from Canva (picker or drop, ≤12 MB) and preview it inline; write a global direction note plus one direction line per script scene. `GET/POST /api/canva` keeps `{file,notes,directions}` in the store, while the bytes live at `DATA_DIR/canva/source.pdf`. `GET /api/canva/file` returns the untouched source (`?download=1` = attachment) and `DELETE` removes it without touching the notes; `GET /api/canva/direction.pdf` runs the dependency-free `buildDirectionPdf` writer (Helvetica text, letter pages, xref) so the editor gets the direction as a PDF. **Stage deck:** `GET/POST /api/canva/stage-deck` runs `buildStageDeckPdf`, now a 24-page 16:9 deck (cover, where-we-are, script, one slide per rendered scene **with its extracted frame**, review with end frame, open kanban fixes, direction, animated-subtitle treatment, the full 5-word cue script, and the Canva loop) built from the live workflow view, latest script, render/frames metadata, open cards and direction. Frames are embedded as JPEG `DCTDecode` XObjects through `serializePdfPages(pages,W,H,images)` (960×540 each, ~320 KB deck); subtitle cues are split into 5-word groups with times estimated from each scene's VO span (`makeCues`), and `tools/render/add-animated-subs.py` produces frame-exact karaoke ASS when needed. GET previews/downloads it; POST writes it to `DATA_DIR/canva/source.pdf` and records the file. Saves use `SaveStatus.run` with read-back verification; activity action `canva`. **To reuse:** change the import source and keep the endpoints, the binary-beside-the-store layout, and `serializePdfPages` for any generated deck.
- **Footer version + last deployment:** on boot `recordDeployment()` compares `APP_VERSION` and `FLY_MACHINE_VERSION` with `store.deploy`; it rewrites `{version, machine, host, at}` only when either changes, so Fly auto stop/start keeps the real deploy time. `GET /api/version` returns that stamp plus `startedAt` and `fly`; `nav.js` (`mountFootMeta`) appends it to every `footer` as `App vX · deployed <time> · machine N : Deployed <n> minutes/hours/days ago` (local: “local server”, no age). **To reuse:** keep the API and the footer mount; the stamp is the honest alternative to using process start time.
- **Completion percentages:** `critic.js` exposes `window.DUET_CRITIC_PAGES` and fires `duet-critic-ready`; `nav.js` appends a % pill per item and the group average, and `/menu` shows per-item/group %.
- **To reuse:** replace the strategy seed items and the OKR arrays for the new video; keep the APIs, the auto-save notes and the activity logging. Add the new story words to `tokens.json` `review`.


### 16.1 Questions page: script-only view, versions & copy all questions (reusable pattern, v0.7.41)

`/questions` (🔎 Research menu, `public/questions.html`) shows **only the ✍️ Script section** with a `#verSelect` version switcher (loading all saved `/api/scripts?doc=ours` versions), an inline quick-ask bar (`#askScene`, `#askText`, `Enter` to add, saved to `/api/questions` via `SaveStatus.pill` + `SaveStatus.quiet`), per-scene asked-question lists (`.scene-qs`), a **📋 Copy all questions** button (`#copyAllQuestions`), and an **💡 Answers to Asked Questions** section at the bottom (`#answersSection`) where answers can be viewed and edited inline.

Saves go to `/api/questions`; each scene carries `data-fb-section` so 💬 annotations work, plus a `❔ Ask` button to target that scene and a `🎨 visuals` toggle.

### 16.1b Value Proposition page (`/framework`, v0.7.41)

`/framework` (renamed **💎 Value Proposition** in `nav.js`) defines the core promise to the video's audience, segmented by viewer role (Software Engineers, Delivery Pilots, Tech Leads/Budget Owners, Career Changers), a Before vs. After viewer transformation table, and direct links to the script scenes where each value point lands.

---

### 16.2 Emojis page: one concept = one emoji (reusable pattern, v0.5.0)

`/emojis` (✍️ Plan & Script, after 🎨 Design) backs the show-not-tell rule (§6): every on-screen word starts with an emoji, so the same idea must get the same emoji everywhere.

1. **📖 Dictionary:** emoji · concept · meaning rows, editable inline, quiet verified autosave to `/api/emojis` (store key `emojis`; seeds in `defaultEmojis()`), filter, 📋 markdown. Clicking an emoji copies it.
2. **⚠️ Consistency check (computed, never stored):** one emoji standing for 3+ words; one word pictured with several emojis; dictionary vs plan/script mismatches; duplicate emojis in the dictionary; menu pages sharing an emoji; on-screen strings in `spec/animation/plan.json` (fx `labels`, `text`, `caption`, `items`) with no emoji.
3. **🎬 Emojis on screen:** every emoji in the animation plan, the latest script version and the menu, with its count, the words after it and its sources (filter chips).

The page edits only the dictionary; fixes go into the source files. Reuse: copy `public/emojis.html` + the two routes, change the seeds.

### 16.3 Notes page: the creator's working docs (reusable pattern, v0.3.0)

`/notes` (🔎 Research, after ❔ Questions) keeps the creator's own working documents for the video (drafts, study notes, exports, slides) in the workspace, next to the research they feed.

- **Files:** `public/notes/<file>`, served as static files (PDF, Markdown, text, images, MP4, Office files; `MIME` in `server.mjs` carries `.docx`, `.pptx`, `.xlsx`, `.csv`).
- **List:** `public/data/notes.json` → `{ docs: [{ file, title, added: YYYY-MM-DD, bytes, tags: [], note, usedIn }] }`. `note` says what the doc is for; `usedIn` names the scenes or pages it feeds. Data, not code: no API, no store key.
- **Page:** a card per doc (icon by type, size, date, tags, note, used-in), a filter, ⬇ download, and 👁️ preview: PDF/HTML in a frame, images and video inline, Markdown/text/JSON/CSV as text with selection feedback on (`data-feedback`, `data-fb-section="notes:<file>"`, §16). Other types download.
- **Linked from** `/research` (header line) and the 🔎 Research menu.
- **Adding docs:** copy into `public/notes/`, add the entry (with `bytes` from `stat`), commit → push → deploy — or use **➕ Add note** directly on `/notes` (`GET/POST /api/notes`, writing markdown to `DATA_DIR/notes/` and metadata to `store.notes` so runtime notes survive redeploys on Fly.io). `/notes` sits next to the **💬 Feedback** dock (`#duetNoteBtn` `🗒️ Note` in `public/assets/feedback.js`, opening a quick-note modal with Enter-to-save and a link to `/notes`) rather than in the left sidebar menu. Personal or private docs stay out: the site has no login.
- **To reuse:** copy `public/notes.html`, register `notes` (CLEAN_PAGES, nav, critic), start `notes.json` with `{ "docs": [] }`.

### 16.4 Reverse response: deciding what to shoot (v0.7.14)

**Step 0 of every video, before the script:** the topic is chosen with the creator's reverse-response marketing tool, <https://reverse-response-marketing.fly.dev/>. This is how we decide what to shoot. The 🔎 Research menu links to it (external item `reverse-response` in `nav.js`, opens in a new tab). Record the chosen topic and why it won in `/why` (rationale, §18) and `/strategy`, then write the script (§4). To reuse: keep the menu item and run the tool before you scaffold a new video (`npm run new-video`).

### 16.5 Bidirectional Research ↔ Script References (reusable pattern, v0.7.33)

- **Forward (`/research` → `/script`):** Every evidence section on `public/research.html` carries `.script-links` pills (`<a class="sref" href="/script#scene-S1">`) pointing to the exact scene card in `/script` where that research is used.
- **Reverse (`/script` → `/research`):** Each scene in `spec/skills/claude-duet-video/example/script-ours.json` may include `researchRefs: [{ anchor, label }]` (preserved by `sanitizeScenes` in `server.mjs`). Both the main script editor (`public/assets/script.js`) and screenplay view (`public/script.html`) give every scene an `id="scene-<id>"` anchor and render clickable `/research#<anchor>` pills.
- **To reuse:** Add `researchRefs` to your seed script scenes and `.script-links` to your `/research` sections; `server.mjs` and `script.js` preserve and render them automatically across saved versions.

### 16.6 Left-Menu Group Colors, State Toggles, Themes & Feedback Enter-Save (v0.7.35)

- **Top & left menu group colors, 3-state toggles (`😴`/`⏳`/`✅`), hide & Azure sync (`public/assets/nav.js`, `public/assets/site.css`, `server.mjs`):** Both `.nav-group[data-group]` (top bar) and `.side-group[data-sgroup]` (left sidebar) share the same per-group `--g-color` palette. Every left-menu item has a clickable `.side-state` toggle cycling `😴` (untouched/never touched) → `⏳` (`doing`, auto-set on page visit) → `✅` (`done`) and a `.side-hide` button (`👁️`, except `/menu`), persisted on the server (`POST /api/menu` `{ states, done, hidden }`) and synced fail-soft to Azure Blob Storage (`syncJsonToAzure(blobName, payload)` when `AZURE_MENU_SAS_URL` or `AZURE_SAS_URL` is set, backing `menu-state.json` via `syncMenuStateToAzure` and `script-<doc>.json` on `POST /api/scripts`). Both top-level `.side-head` and `.nav-drop-btn` headers display live `done/total` completion counts and a `.menu-battery` visual indicator.
- **Multiple inspiration scripts & My Notes (`/inspiration`):** `public/inspiration.html` loads `public/data/inspiration-scripts.json` alongside `public/data/reference-script.json` and renders `#refPicker` tabs. Each beat row shows **Inspiration on the left** and **My Notes on the right** (`.note-ed`, auto-saved in `localStorage` under `dp-inspiration-notes-v1` + `dp-inspiration-general-v1`), without dumping unmatched script scenes at the bottom; **📋 Copy notes as prompt** (`#copyTopBtn`, `#copyBtn`) compiles all per-beat notes and general direction into a prompt starting with `"Add these to our script and create a new version"`.
- **Per-video unique theme switcher (`#themePicker`):** Top-right of `.nav-inner` switches between unique themes (`fde-midnight`, `studio-gold`, `palantir-obsidian`, `pilot-amber`, `daylight`) via `data-theme` on `<html>`, persisted per host in `localStorage`.
- **Feedback popup Enter-to-save, Add to script & Read with Kokoro (`public/assets/feedback.js`):** Pressing `Enter` (without `Shift`) in `#duetFbNote` saves the annotation immediately; `Shift+Enter` inserts a newline. Highlighting text on any page shows **`💬 Feedback on this`**, **`✍️ Add to script`** (`#duetAddScriptPop` + `#duetFbToScript` inside the feedback composer) and **`🔊 Read with Kokoro`** (`#duetFbReadPop`), letting you append highlighted text to any scene (`vo`, `onscreen`, `visual`, or a new scene) via `POST /api/scripts?doc=ours` or listen to it through `KokoroCtl`; the fixed dock also carries **`🔊 Read`** (`#duetReadBtn`).

### 16.7 Live Fly.io Links in `README.md` (v0.7.36)

- Every video workspace's root `README.md` must include its live Fly.io URLs (`https://<app>.fly.dev/`, `/research`, `/script`, `/notes`, `/healthz`).
- `spec/templates/tokens.json` maps `<app>` → `{{APP_NAME}}` so `npm run templates:update` and `npm run new-video` automatically carry the live Fly.io link structure into every new video repository.

### 16.8 Audience Attention & Competitor Distractions (`/competitor`, v0.7.49)

- **Premise (attention, not video-vs-video):** `/competitor` (`public/competitor.html`) does **not** treat competitor analysis as a head-to-head fight between videos on the exact same title. It maps **audience attention**: why viewers might click competing formats (such as Prompt Engineering tutorials, no-code AI hype, career/salary roadmaps, or 20+ minute tool walkthroughs) instead of this video, and every point in those videos that distracts the audience from the real operational problem.
- **Data file (`public/data/competitor-attention.json`):** stores `title`, `premise`, `attentionThieves` (`category`, `example`, `temptation`, `whyViewersClick`, `whatItDistractsFrom`, `howWeWinAttentionBack`), and `distractionPoints` (`id`, `source`, `severity`, `point`, `whyItDistracts`, `ourCounter`).
- **UI & reuse:** `public/competitor.html` renders the attention-thief cards, severity-filterable distraction points (`All` / `High` / `Medium`), **📋 Copy distraction map**, our angle (`script-competitor.json`), and reference beats (`R1`–`R5`). To reuse for a new video, replace `public/data/competitor-attention.json` and `script-competitor.json` with the competing attention pulls for that topic.
- **🔊 Kokoro section readers (v0.7.54):** every section heading has a **🔊 Read** button, and a toolbar under the premise has **🔊 Read premise**, **🔊 Read all sections** and **⏹ Stop**. The spoken text is built from the loaded data — distraction points follow the active `All` / `High` / `Medium` filter — with a DOM text fallback for the premise, defense list and about block. Reading uses `KokoroCtl.speak(text, { label: 'competitor:<key>' })` from `public/assets/kokoro.js`, highlights the section (`section-reading`), reports status, stops on a second click or **⏹ Stop**, and hides the buttons/toolbar in print.

### 16.9 Producer UX & Business Layer Audit (`/ux-audit`, v0.7.50–v0.7.52)

- **Purpose & Rationale:** Gives the producer a plain-English, emoji-guided audit across **all 6 menu groups and 55 pages** (`public/*.html` + `public/video/player.html`), connecting UI ergonomics, business layer (`Why` score, `/cost` total & `[CONFIRM]` count, `/ads` cap & readiness, `/retro` verdict), and backend state (`store` health, `/workflow` progress, open feedback, `/kanban` leftovers, Review PDF sign-off, and live per-page persistence & legacy-drift scan).
- **Live project page scan (`scanProjectPages()` in `server.mjs`):** `GET /api/ux-audit` scans every workspace HTML page for backend `/api/` calls vs `localStorage`-only keys, CDN dependencies, and legacy kit drift, returning `pages[]` alongside `items[]` (`public/data/ux-audit.json` — every item includes a plain-English **`rationale`** explaining *why* it matters), `state` (`store.uxAudit`), and `telemetry` (`uxAuditTelemetry(store)`).
- **One-by-one interactive selector & bottom copy bar:** `public/ux-audit.html` opens with a **💡 Why this page exists (Rationale)** banner and presents all 20 cross-project recommendations (`UX-01`–`UX-20`) in plain layman terms with emojis (`👀 What looks wrong`, `💡 Rationale`, `💰 Business impact`, `🗄️ Behind-the-scenes gap`, `🛠️ Plain-English fix`) one at a time (`◀`/`▶` + arrow keys), plus group/layer/status filters, the All-55-Pages Live Scan Table, **✅ Select — I want to do this** / **⏭️ Skip** / **🏁 Done** / **📝 Note** persisted via `POST /api/ux-audit` (with Azure Blob sync), and a **bottom Copy Feedback bar** (`#feedbackBottom`) to copy selected or all reviewed feedback (including rationale) directly back into chat or push selected items to `/kanban`.
- **To reuse:** update `public/data/ux-audit.json` with the next video's audit items; `server.mjs` and `public/ux-audit.html` dynamically scan all pages and compute telemetry from the live store.

### 16.10 Producer UX & Business Fixes (UX-01–UX-20, v0.7.53)

A cross-workspace pass that replaces browser-only state, hardcoded percentages and old template copy with server-backed producer state and live calculations. It is generic: copy the store keys, APIs and shared assets into the next video.

- **Server-backed producer state (all defaults in `server.mjs` and migrated in `readStore()`):** `research {verified}`, `inspiration {notes, general}`, `delivery {format, minutes, label}`, `scriptNotes {general, scenes}`, `previs {notes}`, `avatar {done}`, `layouts {studio, storyboard, format, ads-runbook}`, `iteration {items}`, `okr.progress {ticks, rounds, notes, total}`, and `shotlistRefs {picks, notes, edits, general}`. Every POST sanitizes/clamps input and logs an activity row.
- **Research & audience links (UX-01):** `/research` adds `✅ Verified today` checkboxes persisted through `/api/research`; `/framework` viewer-type cards link to `/why?audience=<type>` and `/ads?audience=<type>`, and both pages show the carried viewer type.
- **Inspiration & competitor (UX-02, UX-03):** `/inspiration` saves beat notes + general direction through `/api/inspiration`; `/competitor` reads live scene lines and word counts from `/api/scripts?doc=ours` beside each D1–D7 distraction point, and loads local `public/data/competitor-reference.json` and `public/data/competitor2-reference.json` instead of old template fetches.
- **OKR, strategy & delivery format (UX-04, UX-05):** `/okr` saves ticks, rounds and notes through `/api/okr` and removes old 3-minute/old-video copy. `/strategy` uses the shared `public/assets/delivery-format.js` card (long short, 3-minute, 6-minute, 12-minute, 45-minute video) backed by `/api/delivery`, removes the old 3-minute brief label, and `POST /api/strategy` auto-ticks `script.strategy` when every item is approved.
- **Script, shotlist & design (UX-06, UX-07, UX-08):** `/script` reads the live reference title from `/api/scripts?doc=competitor` `meta`, uses the local `public/assets/markdown.js` renderer (no external CDN), and saves screenplay/rehearsal notes through `/api/script-notes`. `/shotlist` reads `public/data/shotlist.json` from the live script scenes and saves reference picks, notes, edits and general direction through `/api/shotlist` `kind:'reference'`. `/design` pulls the live scene count/IDs from the latest script and syncs color swatches with the selected theme via CSS variables.
- **Business Health, B-roll, avatar & optional pages (UX-09–UX-12):** `/` and `/workflow` mount `public/assets/business-health.js` (`/api/business-health`) showing Why score, total cost (script length + opportunity cost), ad readiness and retro verdict; the Home “kit v0.7.32” text is gone. `/broll` computes counts from the live script + `shotlist.json` + previs manifest; `/previs` saves notes through `/api/previs`. `/avatar` is marked optional and saves clip checks through `/api/avatar`; finished clips appear on `/generations`. `/studio` is optional and saves its layout through `/api/layouts?kind=studio`; `/storyboard` notes save via `/api/layouts?kind=storyboard`; `/format` sketches save via `/api/layouts?kind=format`.
- **One iteration/fix queue (UX-13):** `/review`, `/recommendations` and `/critic` share `public/assets/iteration-queue.js` (`#iterationQueueMount`) backed by `/api/iteration`; each item records its render version, scene and source, so the three pages read and write the same server-saved queue and old template names are removed.
- **Player, AI Studio, frames & tooltips (UX-14, UX-15):** `/player` points its download link at the latest render from `/api/renders`; `/ai-studio-feedback` computes version, scene count, runtime and render state from `/api/scripts?doc=ours` and `/api/renders`. `/frames` empty state lists existing MP4 renders with a copyable `Extract frames now` command (`node tools/hyperframes/extract-frames.mjs <render>`). Every page gets a dependency tooltip from `HELP` in `public/assets/nav.js` naming required pages and what must happen before moving on.
- **Launch readiness & retro/runbook (UX-16, UX-17):** `/videos`, `/short` and `/pinned-comment` mount `public/assets/launch-readiness.js` (`/api/launch-readiness`) showing all G3/launch gates. `/retro` shows total production cost + cost per view from `GET /api/retro` `cost`; `/ads-runbook` saves ticks through `/api/layouts?kind=ads-runbook` and renders markdown locally with `public/assets/markdown.js`.
- **Live readiness, menu & ops pages (UX-18–UX-20):** `public/assets/critic.js` now reads `GET /api/readiness` (server-calculated scores and live gaps) for the top-menu badges and Critic strip, replacing hardcoded percentages and old-video notes. `/menu` splits the ops pages into `🎛️ Producer Controls` and `📚 Setup & Reference`; cross-group moves persist through `/api/menu` and `applyMenuOrder()`. `/sanity` reads `/api/sanity`, `/api/scripts?doc=ours` and `/api/renders`; `/tools` uses the current repo path; `/workflow` has no old template text; `/prerequisites` badges Fly vs Mac checks so local-only tools show `⏭️ Mac only` on Fly instead of red; `/spec` adds a generated TOC and uses `public/assets/markdown.js`; `/dependencies` no longer scrolls sideways; `/cost` rolls in AI assets from `/generations` and opportunity cost.

**To reuse:** keep the shared assets (`business-health.js`, `launch-readiness.js`, `delivery-format.js`, `iteration-queue.js`, `markdown.js`) and the server-backed store keys; change only the seed content and copy.

## 17. Kokoro listening, diagnostics and the Mac tunnel (reusable pattern)

- **`public/assets/kokoro.js`** (loaded by `nav.js`): wraps `/api/kokoro/speak` with a blob cache (40 entries), stop, queueing by await and a `kokoro-state` event (`synth|playing|idle|error`). Exposes `KokoroCtl.speak(text,{voice,speed,label})`, `.stop()`, `.status()`, `.isSpeaking(label)`.
- **Network debugger:** a fixed bottom panel (🌐 Kokoro network) opens on the first listen click and records each step: `POST /api/kokoro/speak` with voice/speed/chars, the proxy hop to `KOKORO_BASE/v1/audio/speech`, status, bytes, milliseconds, cache hits (no request), playback start/end, autoplay blocks and errors. Entries expand to JSON; **📋 Copy log** exports the whole trace. State (`dp-kokoro-net-open`) persists; the header shows requests · bytes · cache · errors · base.
- **Buttons:** `/storyboard` has 🔊 per card plus Listen all/Stop; `/script` has 🔊 per scene, voice (`bm_daniel`,`af_heart`,`am_michael`,`bf_emma`) and speed selectors, **Listen to all**, **Stop**, and a readiness pill. `/competitor` has 🔊 Read per section plus Read premise / Read all sections / Stop, reading the current data/filter and outlining the active section. Every page has **🔊 Read with Kokoro** in the text-selection popup and **🔊 Read** in the feedback dock for the current highlighted text (v0.7.55). `/script?view=play` has 🔊 per scene plus scene feedback textareas keyed to the same `dp-script-notes-v2` store as the editor (✓ note, Copy feedback, Clear notes). `/script?view=focus` (black-and-white reading view, v0.2) has a **🔊 Read** button beside each scene heading plus **🔊 Read all** / **⏹ Stop** in its top bar: the scene being read gets a black outline and scrolls to centre, a status line names it, clicking 🔊 Read again stops it, and the buttons never print.
- **Diagnostics (`/kokoro`):** **🩺 Scan** finds the first failing stage and its command; **🔧 Fix** posts `/api/kokoro/start` (runs `docker start` or `tools/kokoro/start.sh`); **♻️ Restart**; **🔊 Test voice**; **🧩 Test extension call** posts `/api/kokoro/ext-test` with the exact `{model,input,voice,response_format}` payload the Chrome extension sends.
- **Local vs hosted:** Fly cannot reach `localhost:8880`. `kokoro.js` reports the hosted hint instead of "unreachable". Listening on the hosted site needs either the local workspace (`http://localhost:8080`) or a tunnel.
- **Tunnel (`tools/kokoro/tunnel.sh`):** starts `cloudflared` to `127.0.0.1:8880`, extracts the `https://…trycloudflare.com` URL, and with `--fly` runs `fly secrets set KOKORO_BASE=<url> -a <app>` (app restarts). `--test` curls `/health` first. The URL is written to the git-ignored `.kokoro-tunnel`. Quick-tunnel URLs rotate every run, so re-run `--fly`; keep the terminal open; anyone with the URL can call Kokoro, so stop it when done. `npm run kokoro:tunnel|kokoro:start|kokoro:stop` wrap the scripts.
- **Chrome extension (`Send to Kokoro TTS`):** a thin client that POSTs the selection to `http://localhost:8880/v1/audio/speech` and plays the MP3. Needs host access to `http://localhost:8880/*`, a reload after updates, and does not run on `chrome://` pages. The extension test on `/kokoro` proves the endpoint before blaming the extension.
- **To reuse:** the helper and buttons are generic. Set `KOKORO_BASE` (env locally, secret on Fly) and, if you publish while recording, run the tunnel script; change the default voice in `kokoro.js` and the selectors if the presenter's voice differs.

---

## 18. Why page & final spec snapshot (reusable pattern)

Every video starts by answering **why build it** and ends by **freezing the kit it was made with**.

**`/why` (✍️ Plan & Script menu, `public/why.html`, `/api/why`):**
- A free-text **rationale** plus a list of **criteria** `{emoji, name, weight, planned, actual, note}`. Weights sum to 100; scores are 0–5 in 0.5 steps.
- **Score = Σ (score ÷ 5 × weight)**, normalised over the scored criteria, so a total is out of 100. It is computed twice: **planned** (before building, the go/no-go) and **actual** (a week after publishing, did it deliver?).
- **Bands:** 80+ 🟢 build it · 60–79 🟡 build only if it reuses the kit · below 60 🔴 skip or reshape the angle.
- Saves through `SaveStatus.run` with read-back verify; each save logs `why score: planned N/100 · actual N/100` to the activity feed. **📋 Copy as markdown** exports the rationale and table.
- Seeds live in `defaultWhy()` in `server.mjs` (story-specific: rewrite the rationale, notes, `video` (the published video, empty until then) and `inspiration` (the reference that inspired it) for each video; keep the shape).
- **This video's rationale (What will you do in the future with AI?):** inspired by [Trafiksiz Istanbul](https://www.youtube.com/watch?v=3fHMwRqD8Mo): a small channel solved a popular real problem with AI and drew ~50x more visitors than its usual response. We make a 3D video that solves a real problem with AI, aimed at careers: helping people adapt. Criteria and notes: 🔁 reverse response marketing 25 (~50x response on the inspiration) · 📈 performs for a small channel 20 (proven with the Istanbul traffic problem) · 🧠 self-learning journey 20 (learn 3D video production) · 🏫 content for the Skool community 20 (community focused on adapting careers) · ♻️ multi-purpose & reusable 15 (I learn 3D; the community gets a how-to-fix-your-career-with-AI video). The page shows the published video and the inspiration video separately (`video`, `inspiration`).

**Final spec snapshot (`npm run spec:snapshot -- --label final [--video URL] [--force]`, `tools/spec/snapshot.mjs`):**
- **Rule:** when a video is final, freeze the spec. The tool copies `spec/` to `spec-releases/<app>-v<version>-<label>/spec/` and writes a `RELEASE.md` (video link, version, date, source commit, file count, how to start the next video from it).
- Snapshots sit **outside** `spec/`, so `templates:update` and `new-video` never copy old snapshots; the live `spec/` keeps iterating.
- The index `public/data/spec-releases.json` (`{releases:[{id, version, label, date, commit, video, path, files, bytes, repo}]}`) is served statically, and `/why` lists it with a GitHub link.
- It refuses to overwrite an existing snapshot unless `--force`; bump the version first.
- Workflow: the `publish` stage carries `spec-snapshot` and `why-actual` tasks; the `script` stage starts with the `why` task.
- **To reuse:** nothing to adapt; rewrite `defaultWhy()` for the new story.

### 18.1 Cost ledger: five kinds of cost (reusable pattern, v0.5.0)

`/cost` (📐 Spec & Ops) answers "what did this video really cost?" so the retro and the next Why score use real numbers.

- **📣 Ad cost:** read live from `/api/ads` (the spend typed in after the run; before that the cap counts as the estimate). Never typed twice.
- **⏳ Time cost:** hours per stage × one hourly rate.
- **🎨 AI generation cost:** pay-per-run APIs (DeepInfra, fal.ai, …): runs × price per run. Local models are $0. The $2.00 cap and dry-run rule still apply.
- **🤖 AI usage cost (subscriptions):** monthly plans: price × months × share of that time spent on this video.
- **🏗️ Infrastructure cost:** hosting, volumes, storage, domains: monthly price × months.
- Totals in USD; GBP lines convert at an editable `gbpToUsd` rate (ESTIMATED). Each line is 🟠 estimate until marked ✅ actual from a bill. Unknown amounts stay 0 with `[CONFIRM]`, never invented.
- KPI cards per category + a stacked share bar; inline editing with quiet verified autosave to `/api/cost` (store key `cost`, seeds in `defaultCost()`); 📋 markdown export.
- **AI assets from `/generations`:** `costSummary()` reads `public/data/generations.json` and rolls every item with `costUsd > 0` into `/cost` as an automatic `✨ AI assets from /generations` section (no double entry) and into the grand total.
- **Opportunity cost:** `costSummary()` estimates production hours from the live script word count (`6 h per finished minute + 0.5 h setup`) × the hourly rate (defaults to $50/h when the ledger rate is still 0, so it is always calculated; logged time hours are not double-counted), shown as an `⏳ Opportunity cost` section and included in the grand total, Business Health and `/retro`; longer scripts visibly cost more.
- **Retro:** `GET /api/retro` returns `cost` so `/retro` shows total production cost (hours, AI tools, ads, opportunity) and cost per view (`totalUsd ÷ views`).
- **To reuse:** keep the categories, rewrite the seed lines in `defaultCost()`.

## 20. Script focus view (reusable pattern)

**`/script?view=focus`** is a distraction-free, black-and-white reading view of the script: for reading aloud, rehearsing, printing and line-level review. Linked as **🖖 Focus view** from the `/script` toolbar and the screenplay view.

- **Content:** the **latest saved version** from `GET /api/scripts?doc=ours` (sorted by `createdAt`). Per scene: `ID · name` heading with the time on the right, then the voiceover. A meta line gives scenes · words · minutes at 150 wpm. On-screen text is hidden by default; **On-screen text** toggles it (`?onscreen=1` starts with it shown).
- **Look:** white page, black serif body (Georgia 20px/1.7, 760px column), small uppercase sans headings with a black rule. Every colour inside `#focus` is forced to black (`#focus,#focus *{color:#000!important}`) so site colours never leak in. `@media print` drops the buttons and the reading outline.
- **Isolation without losing tools:** the view adds `body.focus` and hides every other body child with `body.focus>*:not(#focus):not([id^=duetFb])`, which **keeps feedback.js's popup, dock, panel, overlay and toast** (all `duetFb*` ids). Any new page-level helper that must survive the focus view needs an id that passes this filter.
- **Highlight and review:** `#focus` carries `data-feedback="Focus view"` (opt-in for select-to-annotate outside `<main>`), and each scene `<section>` carries `data-fb-section="✍️ Script · <ID> <name>"`, so a note's section reads `✍️ Script · S3 The test case… › Focus view`. Notes go to `/api/page-feedback` and are reviewed on `/feedback` like any other.
- **Listen:** 🔊 Read per scene and 🔊 Read all / ⏹ Stop in the top bar through `KokoroCtl` (see §17): the scene being read is outlined and scrolled to centre; clicking 🔊 Read again stops it.
- **Totals at the bottom:** words, **expected length** at 150 wpm (plus 170/130 for range), the planned runtime from the last scene's timing, and the longest voiceover; then the **💻 Local** (`http://localhost:8080`) and **🌐 Fly.io** links for this page.
- **Keys:** `Esc` returns to `/script`.
- **Done check:** open `/script?view=focus`, confirm black-only text, select a phrase → **💬 Feedback on this** appears and the 💬 dock is visible, print preview shows no buttons.
- **To reuse:** nothing to adapt; it reads whatever `doc=ours` holds. Keep the `duetFb` filter if feedback.js ids change.

## 21. Lessons & prevention system (reusable pattern, v0.7.17)

**Problem.** The first video on this kit took 35 merged PRs and nine A-roll renders in two days, and most fix rounds were the same kinds of problem caught late, one at a time: the shoot-day checklist grew in six rounds, the thumbnail took four, the script changed after the voice-over, the deploy target was guessed wrong, the Mac slept mid-deploy, the studio planner started from the template room, the talent sat 0.55 m from the green screen. §21 turns each of those into something the next video checks **before** it happens. Full write-up and the generated register: [`spec/LESSONS.md`](LESSONS.md).

**Parts.**
- **Lessons register** (`public/data/lessons.json` → `lessons[]`): `{id: L01…, area, title, symptom, cause, prevention, enforcedIn: [files], since, status: prevented|partly|open}`. A lesson is only `prevented` when a file in `enforcedIn` changes the behaviour (a default in code, a check, a rule in AGENTS.md); a note alone is never enough.
- **Four gates** (`gates[]`, `checks[]` `{id, gate, text, lessons[], page?}`):
  - **G0 🧭 Before the script:** topic via Reverse Response (§16.4) · project facts in AGENTS.md (deploy target, token location, repo path, standing rules) · free Fly machine slot · keys in Key Vault and test-called · Mac-only steps listed, deploys under `caffeinate` · TODO-new-video.md worked to zero · privacy (no address or other people's data on the public site) · claims verified or `[CONFIRM]` · caption terms list · generated-shot plan · **script freeze** (read on the Prompter, heard once, `/dependencies` green).
  - **G1 🟩 Before the shoot:** real room, camera and lens on `/studio` · talent-to-screen distance (< 1.5 m ⇒ hair light + despill preset) · frame width inside the green screen · Zoom H1n 48 kHz / 24-bit and frame rate chosen against delivery · clap slate · rehearsal read · retake rule (pause 2 s, restart the sentence) · platform pages cleaned before capture.
  - **G2 🎞️ After the shoot, before the first A-roll render:** two-minute shoot retro (missing checklist steps in one batch) · ad-libs decided and kept ones written into the screenplay through `/dependencies` · cut rules (last take only, silence trim, zero-stretch, script-corrected captions) · frames first · review notes split into one-offs and rules.
  - **G3 🚀 Before anything goes online:** thumbnail QA · no `[CONFIRM]` left · Review PDF confirmed (§6 online gate) · footer shows the merged version · lessons retro.
- **`/checkpoints` page** (📐 Spec & Ops, v0.7.18): the gates as cards with progress bars, saved ticks and a "note / skipped because…" per check; 📋 Copy gate report; ↺ New video (unticks gates, keeps the inbox). Each L-number links to its lesson on `/lessons`. **`/lessons` page:** the **📥 issue inbox** (area + one line, no triage while working; 📋 Copy as lessons prompt); the filterable register with root cause, prevention, enforcing files and status. Lesson ids link to their row (`/lessons#L14`). Both pages share `public/assets/lessons.js`, which renders whichever parts the page has.
- **State:** `GET/POST /api/lessons` → store `lessons {checks, notes, inbox, updatedAt}` (clamped; a device copy in `localStorage` `lessons-state`, flushed with `sendBeacon` on leave, the same save rule as §5.6).
- **Enforcement:** `npm run check` runs `node tools/spec/lessons.mjs check`: every `enforcedIn` file exists (a warning in a fresh workspace that lacks a tool), every check points at real lessons and a real gate, every `partly`/`open` lesson has a gate check, and `spec/LESSONS.md` matches the JSON (`node tools/spec/lessons.mjs write` regenerates it).

**The loop.** During a video, anything that goes wrong (or any request that fixes what should already have been there) goes into the inbox. At G3 each inbox item becomes a lesson with its enforcing file; prefer a **default** (the kit does it right without being asked) over a **gate check** (someone must remember) over a **note**. Then `templates:update`, so the next video starts with every lesson so far.

**Open lessons on this video:** L03 and L17 were closed in v0.7.18 (GitHub deploys, "Home studio"); still open or partly: L14 (spill at 0.55 m is a room limit; mitigated, not solved), L18 (§18 rationale and §19 links still describe the kit's earlier video), L19/L20/L24/L27/L30 (gate checks at G1 and G2).

**To reuse:** copy `public/checkpoints.html`, `public/lessons.html`, `public/assets/lessons.js`, `public/data/lessons.json`, `tools/spec/lessons.mjs`, `spec/LESSONS.md`; register `checkpoints` and `lessons` (CLEAN_PAGES, nav, critic); keep the lessons, press ↺ New video, and start at G0.

## 22. Where work runs: cloud agent, the creator's Mac, delegated agents (reusable pattern, v0.7.18)

A video is built by more than one machine. Plan each step's location at G0 (§21, lessons L03, L05) instead of discovering it when a call fails.

| Where | What runs there | Why |
|---|---|---|
| **Cloud agent** (Claude Code in a cloud container) | Code, spec, PRs, renders from code (Playwright slides → ffmpeg), Kokoro voice-over via `kokoro-onnx` (`tools/kokoro/kokoro-onnx-vo.py`, model files from the kokoro-onnx GitHub release, voice `bm_daniel`) | No Docker there and huggingface.co is blocked, so the Kokoro container can't run; `kokoro-onnx` writes the same `<ID>.mp3` + `<ID>.words.json` contract. |
| **The creator's Mac** (through a Remote Control session, in the existing repo clone; never a fresh clone) | The voice clone for unrecorded audio gaps (§23), Key Vault reads (`az` is signed in there), fal.ai generation (images, ElevenLabs VO, music/SFX), Canva media downloads, live-store writes to the Fly app (`tools/script/push-script-version.mjs`), the creator's own signed-in tools (Reverse Response, Skool, LinkedIn via Claude in Chrome), anything that touches the raw footage in `~/Downloads` | fal.run, media.canva.com, the Fly host and signed-in sites are blocked from the cloud container; keys never leave the Mac. |
| **GitHub Actions** | The deploy on every merge to `main` (`.github/workflows/fly-deploy.yml`, §10) | Works while the Mac sleeps; token is the repo secret `FLY_API_TOKEN`. |
| **A delegated local agent** (e.g. Antigravity CLI on the Mac) | Heavy media work on the raw A-roll: probe, sync, key, cut, first A-roll render (§23) | Large local files (a 33-minute 10-bit HEVC MOV) stay on the Mac; the agent works on a branch and reports back. |

**Rules.** A Mac step that fails because the Mac is asleep is reported once with "wake your Mac", not retried in a loop. A Remote Control session never prints a secret, never discards uncommitted work or untracked media on the Mac (deploy from a clean worktree of `main` when the clone is on another branch), and acts on a deploy or a paid run only with the creator's own approval or standing rule. **To reuse:** copy this table into the new video's AGENTS.md *Project facts* and change the hosts and machine names.

## 23. A-roll: from the shoot to the first render (reusable pattern, v0.7.18)

The shoot (§5.5 Studio, §5.6 Production, checkpoint G1) produces two files: the **green screen video** from the camera's recorder (here: Sony ZV-1 → Atomos Ninja V5, `NINJAV_*.MOV`, 1920×1080 50 fps 10-bit HEVC, camera audio as a sync guide only) and the **master voice** from the audio recorder (here: Zoom H1n, `ZOOM*.WAV`). Checkpoint G2 runs before the first render.

**Delegation prompt (copy, fill the file names, paste into the local agent from the repo folder):**

```
You are making the first A-roll render of my YouTube video "<title>". I will iterate on it after.
Inputs (in ~/Downloads, do not move or modify them):
- ~/Downloads/<NINJA>.MOV = green screen video from <camera> recorded on <recorder>. Its own audio is only a sync guide.
- ~/Downloads/<ZOOM>.WAV = my real voice from <audio recorder>. This is the master audio.
Repo: this folder (git pull main first). Read spec/MASTER_SPEC.md (§2, §6, §21, §23), AGENTS.md, spec/render/screenplay.mjs and tools/render/initial-format-render.mjs first.
1. Probe both files with ffprobe: duration, fps, resolution, codec, sample rate.
2. Sync the WAV to the MOV by cross-correlating it with the MOV's camera audio; report the offset in ms and the drift; trim both to the shared range.
3. Key the green with ffmpeg (chromakey + despill). Make a 10 s key test clip first and show me a still. I sat <distance> m from the screen, so expect spill on hair and shoulders.
4. Cut into the screenplay scenes by matching my speech to the screenplay lines (Whisper word timestamps). Keep only the last take of a repeated line. Flag skipped, repeated, paraphrased (similarity < 0.72) and ad-libbed lines.
5. Composite me over the slides/B-roll for each scene in the current layout and caption style; the WAV is the only audio, −14 LUFS.
6. Write the next render version (public/video/renders/initial-format-vN.mp4), a contact sheet and an edit log (offset, key settings, scene timestamps, flagged lines).
7. Do not upload, publish or deploy. Do not commit the raw MOV or WAV. Commit code and settings on a new branch and tell me the output paths. If a step fails, stop and say what failed.
```

**Defaults learned on the first video** (lessons L11, L12, L14, L19, L20; code: `tools/render/aroll-render.mjs`, `spec/render/aroll-v*-cutlist.json`, `public/video/renders/<id>-edit-log.md`):
- **Sync:** cross-correlate the master WAV with the camera's guide audio (first video: +42.80 s offset, 0.12 ms drift over 33 min). A clap slate at the start makes this trivial (G1).
- **Key (v0.7.20):** `tools/render/aroll-key.py` keys against a **clean plate**, not one colour: `plate <mov> <plate.png>` builds the empty screen from frames where the talent is out of shot (locked-off camera; alpha = garbage matte), `still` writes one keyed frame for a look, `shot` is called by the renderer. Each pixel is compared with its own screen colour, so a back light behind the head or a dark corner keys as well as the middle. Despill only pulls green down; the edge softening is on the alpha, never on the picture. Needs Python 3 with numpy, scipy and Pillow (`AROLL_PYTHON`). Roll 10 s of empty screen at G1. (v4–v9 used `chromakey=0x8be44d:0.12:0.03`, which ate back-lit hair: L27.)
- **Cuts (v0.7.20):** last take only. The creator's cut list is `spec/render/aroll-vN-edits.json` (`dropOut` ranges on the reviewed render's timeline, `dropSrc` ranges in source seconds, `captionFixes`). `tools/render/tighten-cutlist.mjs <base> <edits> <out>` applies it and trims every pause over 0.36 s **measured on the waveform** (speech-recognition word times hide pauses: L28), leaving 0.10 s before and 0.14–0.20 s after; pieces are whole 30 fps frames, so hundreds of cuts cannot drift. `tools/render/time-cutlist.mjs <out>` then transcribes the cut voice, re-times the captions and prints repeated phrases.
- **Beats (v0.7.20):** `at` in the screenplay is matched in order against the spoken words; a weak match stops the render. `node tools/render/aroll-render.mjs <id> --plan` prints each slide's start and length; read it before rendering (L29).
- **Joins (v0.7.20):** A-roll ↔ slide changes dissolve over 8 frames; a jump cut on the talent alternates a 1.08× punch-in.
- **Frames and web copy (v0.7.20):** `extract-frames.mjs` reads an A-roll render's own `.captions.json`, one frame per spoken sentence at its real time. A render over GitHub's 100 MB limit stays on the Mac; `/review` and `/frames` use `<id>-web.mp4` (H.264 crf 25, max 1.2 Mbps).
- **Clips on slides (v0.7.20):** a beat with `video: '<file in assets/generated>'` fills the slide's `.video` box, time-stretched to the line; generated clips carry no text, the words stay on the slide.
- **Framing:** crop from the source with the target panel's exact aspect ratio (zero stretch); the keyed layer may extend past the panel so gesturing hands are not cut off.
- **Captions:** correct the ASR text against `spec/render/screenplay.mjs` and the G0 terms list before burning (first video: "few shock" → few-shot, "cloth" → Claude, "Pearson View" → Pearson VUE, "evils" → evals, "skimmer" → schema).
- **Edit log** (`<id>-edit-log.md`): source media, sync, key settings, scene timestamps with source ranges, flagged lines (skipped / repeated / paraphrased / ad-libbed). At G2 every ad-lib is decided: kept lines go into the screenplay through `/dependencies` (§5.4).
- **Unrecorded audio gaps** (v0.7.23, v0.7.25): the voice clone is **for fixes only**. Re-record a line that was never recorded, was cut off or is unusable. If that isn't possible, speak it in the creator's own cloned voice with the creator's voice-clone app (<https://github.com/rifaterdemsahin/voice-clone>, private; Node/Express, MiniMax through fal.ai). Run it on the Mac at `http://localhost:30089/` (`PORT=30089 npm start` in `~/projects/voice-clone`, `FAL_KEY` in its own `.env`), or use its Fly.io deploy away from the Mac. Write the line word for word from the screenplay, under 1,500 characters a segment, HD model for the final cut. The app returns an MP3: convert it to the master's 48 kHz WAV, match loudness and room tone, add short fades, splice it into the synced WAV before the render, list it in the edit log and cost it on `/cost`. Cover a cloned line with a slide or B-roll, because the talent isn't speaking. Never use it to voice a whole video, a new script, an ad or a Short instead of the real recording, and never clone anyone else's voice. Keep the clone's live address and voice ID out of the public site and spec while its endpoints take calls without a key. Steps on `/tools#voice-clone`; checkpoint G2.
- **Contact sheet** next to every render (`<id>-contact-sheet.jpg`), and frames reviewed on `/frames` before the MP4 on `/review` (§6).

**To reuse:** change the device names and the file patterns in the prompt; keep the defaults and refine them from the next edit log.

## 24. Spec coverage check (reusable pattern, v0.7.18)

**Rule:** if the workspace ships it, the spec names it, so the next video can reuse it. `npm run check` runs `node tools/spec/coverage.mjs`, which fails when any of these exists but is named nowhere in `MASTER_SPEC.md`, `AGENTS.md` or `REUSABLE_PATTERNS.md`: a page in `CLEAN_PAGES`, an `/api/…` route in `server.mjs`, a file under `tools/`, a workflow under `.github/workflows/`, a file in `public/assets/`, a JSON file in `public/data/`, a doc in `spec/`. It also fails when `CHANGELOG.md` cites a `§N` that this file does not have. Fix a gap by writing the pattern (a section or a §0 row) or a row in `REUSABLE_PATTERNS.md`, never by deleting the check. First run (v0.7.18) found six unnamed files (`script.js`, the v5 composition, the keynote runtime and CSS, `recommendations.json`, `reference-script.json`); they are now in `REUSABLE_PATTERNS.md`. Lesson L26. **To reuse:** nothing to adapt.

## 25. One review round → the next render (reusable pattern, v0.7.21)

A review round starts when the creator exports notes from `/review` (📝 feedback list with `[mm:ss]` times, a scene, a type `cutout` / `voice` / `visual` and must / should) and ends when the next render is on `/review` with every note checked. Worked example: 13 notes on `initial-format-v9` → `initial-format-v10` (14:46 → 12:50). Code and data: §23 tools, `spec/render/aroll-v10-edits.json`, `public/video/renders/initial-format-v10-edit-log.md`.

**Rule 0: times are on the reviewed render.** Every note time is on the vN output timeline. Map it to the cutlist piece (and its source seconds) through `public/video/renders/<vN>.json` before touching anything; the next render's times will differ.

**Which technique for which note:**

| Note type | What to do | Where it lives | v10 example |
|---|---|---|---|
| `cutout` a → b | Put `[a, b, "review #n"]` in `dropOut` of `aroll-vN+1-edits.json`. Listen to both sides of the cut: if the cut leaves half a take or a false start behind, also drop that in `dropSrc` (source seconds). | `tools/render/tighten-cutlist.mjs` | #3 also removed the false start "I actually tried to work with" (src 86.0–89.15) |
| `voice` repeated line | `time-cutlist.mjs` prints repeated phrases; keep the last clean take, drop the earlier take with `dropSrc`. | `tools/render/time-cutlist.mjs` | #8 "you aren't just paying one time" said once |
| `voice` audio gap | Do not hand-trim one gap. Re-run `tighten-cutlist.mjs`: pauses are measured on the **waveform** (silencedetect −38 dB) and every gap over 0.36 s is trimmed, so gaps nobody flagged go too. | `tools/render/tighten-cutlist.mjs` | #10, #11 (4.6 s, 6 s) plus an unflagged 10.9 s gap at 7:52 (L28) |
| `visual` key / hair / spill | Clean-plate key: build the empty-screen plate once per shoot (`aroll-key.py plate`), compare stills before/after at 3–4 times (`aroll-key.py still`) with the head and hair in frame, then render. | `tools/render/aroll-key.py`, `spec/render/aroll-clean-plate.png` | #1 back light behind the head no longer eats the hair (L27) |
| `visual` talent silent / awkward | Remove the silence (waveform trim) and let the join dissolve into the slide (8 frames, `DISSOLVE_F`); jump cuts on the talent alternate a 1.08× punch-in. | `tools/render/aroll-render.mjs` | #7 |
| `visual` text on a slide | Change the words in `tools/render/slides.mjs` (or the beat's `headline`/`sub` in `spec/render/screenplay.mjs`); words never go inside a generated picture. Script text changes follow the dependency rule (§5.4). | `slides.mjs`, `screenplay.mjs` | #4 Campus / Online uni cards |
| `visual` needs a generated clip | Write a structured brief (concept, setting, style, continuity, **no text**), generate in Canva first, fal.ai second (on the Mac). Record model, prompt, cost and `usedIn` in `public/data/generations.json` (cost unknown → `[CONFIRM]`), add the shot to `public/data/shotlist.json` as `status: 'proposed'`, and use it on the beat with `video: '<file>'` so the slide keeps the words. | `public/data/generations.json`, `/generations`, `/frames` | #5 cruise ship grows (requirements) while the paddle shrinks (ability to adapt) |
| `visual` real community page | Capture the page in the creator's signed-in browser (never invent one), blur every member name and face (and score reports) before saving to `public/video/assets/broll/screens/`, add it to the shot list with `source` and `captured`, and place it on the beat that says it. | `public/data/shotlist.json`, `slides.mjs` (`screen`, `members`) | #12, #13 exam scenario, member post, community feed, module page (L30) |
| slide on the wrong line | Fix the beat's `at` phrase to the words actually spoken, then read `aroll-render.mjs <id> --plan`. | `screenplay.mjs` | v10 moved 8 beats (L29) |

**Order of work:** 1) edits file → `tighten-cutlist.mjs v9-cutlist edits v10-cutlist` → `time-cutlist.mjs v10-cutlist` (read the repeated-phrase and text-diff report) · 2) key stills before/after · 3) slide text, generated clip, captures · 4) `aroll-render.mjs <id> --plan`, then the render · 5) check **every** note at its new time on the output (cut point clean, line said once, gap short, still of the key) and list them as "#n: what changed, new time" · 6) frames, web copy, `/feedback` items done, a lesson for anything that could have been prevented (§21), spec updated (this section) · 7) commit, PR, merge (deploy), open `/review`. Never press the Review PDF sign-off.

**Delegation prompt for the next round (paste with the exported notes):**

```
Make render initial-format-v<N+1> from my review of initial-format-v<N> (notes below). Work on the Mac in the repo.
Read spec/MASTER_SPEC.md §23 and §25, spec/LESSONS.md, then:
1. Map every note time (v<N> output timeline) to its cutlist piece via public/video/renders/initial-format-v<N>.json.
2. Write spec/render/aroll-v<N+1>-edits.json (dropOut, dropSrc, captionFixes), run tighten-cutlist.mjs then time-cutlist.mjs; fix repeated lines.
3. Visual notes: key stills before/after with aroll-key.py; slide words in slides.mjs/screenplay.mjs; generated clips text-free (Canva, then fal.ai), logged in generations.json and proposed on /frames; community pages captured from my signed-in browser with names and faces blurred.
4. aroll-render.mjs --plan, then render; check every note at its new time and report "#n: what changed, new time".
5. Frames + web copy, /feedback done, lessons, spec. Commit, PR, merge, open /review. Publish nothing; do not press the Review PDF sign-off.
<paste notes here>
```

**To reuse:** nothing to adapt except the render ids; keep one `aroll-vN-edits.json` per round so every cut stays explainable.

## 26. Spec updates with their rationale (reusable pattern, v0.7.22)

**Rule:** every spec change records **why**, not only what. A rule without its reason can't be judged on the next video, so it gets dropped or repeated blindly.

- **Data:** `public/data/spec-updates.json` → `updates[] {version, date, title, kind: rule|pattern|fix|content, sections[], change, why, trigger, pr, where}`, newest first. `trigger` is what prompted it (the creator's request, a review note, a failure); `where` is `main` or the branch it still waits on.
- **Page:** `/spec-updates` (📐 Spec & Ops): one card per version with What changed / Why / Prompted by, section tags, the PR link and a ⏳ badge for work not yet on `main`; filter by kind, search, deep links (`/spec-updates#v0.7.17`), 📋 Copy as markdown.
- **Enforced:** `tools/spec/coverage.mjs` (§24) fails `npm run check` when a version in `CHANGELOG.md` has no entry, or an entry has no `change`, `why` or `trigger`. Write the entry in the same PR as the change (§11).
- **To reuse:** copy `public/spec-updates.html` and the JSON (keep the kit's history; it is the reasoning behind every rule the new video inherits), register `spec-updates` (CLEAN_PAGES, nav, critic).

---

## 27. Kanban kept in sync with the work (reusable pattern, v0.7.26)

**Rule:** the board on `/kanban` always shows what is done and what is left, without the creator moving cards by hand. Every agent change that finishes, starts or creates a piece of work updates `public/data/kanban.json` **in the same PR** (§10 step 8), so the board is complete in the background as the project goes on. The creator only reads it, or moves a card when they did something themselves.

- **Data:** `public/data/kanban.json` → `{updatedAt, cards[] {id, title, status: todo|doing|done, owner: erdem|claude|both, note, prs[]}}`. Ids are stable (`K*` for the kit's seed cards, `R*` for the project's own). A card that turns out not to apply is moved to done with a `➖ Not needed:` note, not deleted, so the reason stays visible. Things only the creator may do (approve a shot, sign off the Review PDF, upload, consent) are `owner: erdem` and never moved to done by an agent until the creator has done them.
- **Merge (`mergeKanban` in `server.mjs`, on every `GET /api/kanban` and the stage deck):** a repo card missing from the saved board is added; its column is applied only when the repo changed it since the last sync (`repoStatus`) and only forward (todo → doing → done), so a move the creator made stays; the creator's wording wins once they edit a card (`edited`); a repo card the creator deleted (`deleted[]` on POST → `removed[]`) is not brought back; cards the creator added are never touched. Works the same on the Mac and on Fly, because the file ships with the code: a `git pull` + restart (Mac) or a merge (Fly, via Actions) is the whole sync.
- **Page:** the 📌 What's left panel groups open cards by owner; repo cards carry a 🔗 repo pill, the owner and links to their PRs; the load status says how many cards the last sync moved.
- **To reuse:** the kit carries `public/kanban.html`, `mergeKanban` and the AGENTS.md rule; `public/data/` is not copied, so a new video starts with only the seed cards (`defaultKanban`) until its first PR writes `public/data/kanban.json` from the seed cards plus the workflow tasks of §12.

## 28. Checkpointed Review PDF Sign-off & Azure Release Storage (reusable pattern, v0.7.27)

Every release candidate runs through `/checkpoints` (**G3**) before going online:
1. Open the **🖨️ Review PDF** (`/api/frames.pdf?render=<id>`) directly from `/checkpoints` or `/frames` and inspect every slide and frame transition.
2. Only the creator clicks **⏳ Confirm Review PDF** (`POST /api/review-signoff`), which clears the online gate, ticks `publish.review-pdf-ok` in `/api/workflow`, and ticks **`g3-pdf`** in `/api/lessons`.
3. Click **☁️ Save Data to Azure Storage** (`POST /api/azure/backup`, or CLI `node tools/azure/save-release.mjs <render>`) to archive the portable release bundle (`release-manifest.json`, `store.json`, `packaging.json`, `lessons.json`, `generations.json`, `render.json`, `captions.json`, `frames.json`, `youtube-thumbnail.png`, and `frames-review-<render>.pdf`) into Azure Blob Storage (`dpprojects` container `states`, prefix `<app>/<render>/`) using `AZURE_SAS_URL`, `AZURE_STORAGE_CONNECTION_STRING`, or `az storage --auth-mode key`. Writes `public/data/azure-release.json` (URLs without tokens) and ticks **`g3-azure`** in `/api/lessons`.
4. Upload to YouTube cleanly via `node tools/youtube/upload.mjs --render <id> --privacy private` (checks the online gate, refreshes/re-auths Key Vault `youtube-token-rifaterdemsahin` via Chrome loopback OAuth if needed, uploads in 8 MiB chunks, and sets `youtube-thumbnail.png`). **To reuse:** set `packaging.json` per video; `save-release.mjs` infers `<app>` from `package.json`.

### 28.1 Post-upload Claims & Daily Release Cadence Gate (reusable pattern, v0.7.29)

Every video uploads as **`private`** first and passes `node tools/youtube/claims-gate.mjs <videoId> --open` before going live:
1. Open `https://studio.youtube.com/video/<videoId>/claims` in Google Chrome and verify copyright/ad-suitability checks pass (`uploadStatus === 'processed'`, `processingStatus === 'succeeded'`, zero claims).
2. Query the channel's recent uploads (`releasedToday`) for any public or scheduled video already going live on today's date (excluding `<videoId>`).
3. **Always ask the creator before changing visibility:**
   - **Claims passed + `releasedToday` is empty:** ask whether to take the video **Public now** (`node tools/youtube/claims-gate.mjs <videoId> --publish-now`).
   - **Claims passed + `releasedToday` has a release today:** ask whether to **Schedule** for the next open slot (`--schedule <ISO8601>`) instead of publishing two videos on the same day.
   - **Claims unresolved or pending:** keep `private` until cleared.

Tracked on `/checkpoints` G3 (`g3-claims-release`). **To reuse:** pass the new `videoId` cleanly per release.

---

## 29. Co-Producer panel + persistent E2B sandbox (reusable pattern, v0.7.56)

A collapsible **🤝 Co-Producer** panel sits on the right of every page and acts as a coding partner for the video: it tracks the stage, edits workspace files/assets, runs commands in a persistent E2B sandbox, and asks stage-specific self-learning checkpoints.

- **Panel (`public/assets/coproducer.js`, `public/assets/coproducer.css`, loaded by `nav.js`):** toggle bottom-right; five tabs:
  - **Stage** — current stage, progress bar, goal/done-when, next workflow task, latest script summary, open kanban cards, all stages, sandbox status.
  - **Chat** — DeepSeek over DeepInfra (`POST https://api.deepinfra.com/v1/openai/chat/completions`, model `COPRODUCER_MODEL` default `deepseek-ai/DeepSeek-V4.1-Flash-1214`). The system prompt carries the live workflow/kanban summary and the honesty/no-secret rules; history keeps the last 80 messages. Without `DEEPINFRA_API_KEY` the server returns a deterministic local reply (stage, next task, one action, one checkpoint).
  - **Files** — browse/edit/create/delete workspace text files. `GET /api/co-producer/files?path=` lists; `GET /api/co-producer/file?path=` reads; `POST /api/co-producer/file {path, content, confirm?}` writes; `DELETE /api/co-producer/file {path, confirm}` deletes. Paths clamp to `ROOT`; `.git`, `node_modules`, `.fly`, root `data/`, `.env*`, `*.pem`, `*.key`, `*.p12`, `*.log` are blocked (`public/data/*` is allowed); files cap at 512 KB; binary files are rejected; overwriting or deleting requires `confirm: true` (the panel asks first).
  - **Runs** — E2B sandbox controls (`create`, `resume`, `pause`, `snapshot`, `kill` with confirm) and command execution (`POST /api/co-producer/exec {cmd, cwd?, timeout?}`). Jobs keep stdout/stderr and the last 40 are stored.
  - **Learn** — three self-learning checkpoints per stage (`CP_STAGE_CHECKPOINTS`), saved through `GET/POST /api/co-producer/learn` into `store.coproducer.learn` so answers survive across stages.
- **Local-first gate (`coProducerAllowed`/`coProducerGate`):** on Fly (`FLY_APP_NAME` set) every `/api/co-producer/*` route returns `403 {localOnly:true}` unless `COPRODUCER_TOKEN` is set; with a token, requests need `x-coproducer-token` (or `Authorization: Bearer`). Without a token, only loopback (`127.0.0.1`/`::1`) is allowed. The panel probes `GET /api/co-producer/state` and removes itself on `localOnly`, so the public site stays read-only.
- **Setup & tests page (`public/coproducer.html`, Setup & Reference → 🤝 Co-Producer setup & tests, v0.7.58):** shows the safe configuration (`cpSetup()` adds `config`, `checks`, `missing`, `setupSummary` to `GET /api/co-producer/state`; env values are booleans only, with Key Vault secret names), highlights missing required/optional/agent parts with copyable fixes, and runs live tests: state/config, chat (`POST /api/co-producer/chat {test:true}` skips chat history and returns a clean `OK` provider check), sandbox status, sandbox exec (`echo ... && fde-verify`, stored as a Runs job), and workspace file read. On Fly the page shows the local-only banner, static requirements and clickable `http://localhost:8080/coproducer` / `http://localhost:8091/coproducer` links (with the local start command) instead of calling the API. `window.CoProducer.open(tab)` / `.close()` / `.setTab()` in `coproducer.js` is the public hook behind the page's **Open Co-Producer panel** and per-tab buttons; on Fly it returns `false`.
- **Store:** `defaultCoproducer()` = `{messages[], jobs[], learn{}, sandbox{id, template, updatedAt, lastState}, updatedAt}`; `readStore()` migrates existing stores. Sandbox ID persists in the store; a paused sandbox auto-resumes (`--lifecycle.ontimeout pause --lifecycle.autoresume`), with snapshots as a fallback.
- **E2B template `fde-coproducer` (`e2b/e2b.Dockerfile`, build from the repo root):**
  ```bash
  source tools/coproducer/env.sh --check
  e2b template create fde-coproducer -p . -d e2b/e2b.Dockerfile --cpu-count 2 --memory-mb 4096
  ```
  `FROM e2bdev/base` (Debian 12) with Node 22 (removing the base `/usr/local/bin/node` shadow), Python 3 + Pillow, git, ffmpeg/ffprobe, gh, jq, ripgrep, bubblewrap, Claude Code (`@anthropic-ai/claude-code`), Codex (`@openai/codex`), Kilo Code (`@kilocode/cli`), Antigravity (`https://antigravity.google/cli` → `~/.local/bin/agy`), a public clone of the repo at `/home/user/forward-deployed-engineer`, and `fde-bootstrap`/`fde-verify` in `/usr/local/bin`. **No secrets are baked into the image.**
- **Keys and agents:** `tools/coproducer/env.sh` reads existing secrets from Azure Key Vault `dp-kv-deliverypilot` into the local server shell only (`E2B_API_KEY`, `DEEPINFRA_API_KEY`, `CLAUDE_CODE_OAUTH_TOKEN`, `OPENAI_API_KEY` → `CODEX_API_KEY`, `GEMINI_API_KEY`, `KILO_API_KEY`, `GH_TOKEN`); it never prints values. `e2b sandbox create -e` does **not** persist env into `e2b sandbox exec`, so `cpExec` injects `CP_SECRET_ENVS` per command with `-e KEY=VALUE` and `cpRedact()` strips secret values from outputs/errors. `tools/coproducer/bootstrap.sh` (`fde-bootstrap`) pulls the repo and writes env-referencing configs: Kilo `~/.config/kilo/kilo.json` (`model: deepinfra/deepseek-ai/DeepSeek-V4.1-Flash-1214`, `provider.deepinfra.options.apiKey: "{env:DEEPINFRA_API_KEY}"`), Codex `~/.codex/config.toml`, Claude onboarding skip (`~/.claude.json`). **Claude Code** uses the OAuth token (`CLAUDE_CODE_OAUTH_TOKEN`; the vault's `ANTHROPIC-API-KEY` is a placeholder, and the account's weekly limit may be hit); **Codex** uses `CODEX_API_KEY`; **Kilo Code** uses DeepInfra (verified with a real prompt); **Antigravity** CLI is OAuth-only (no API-key mode) — run `agy login --no-browser` once in the sandbox and paste the code (login persists with the sandbox).
- **Doctor & evals:** `tools/setup/doctor.sh` reports `e2b`, `claude`, `codex`, `kilo`, `agy` in the optional `agents` group with exact install commands, and checks `E2B_API_KEY` presence without printing it; `spec/evals/prereqs/cases.json` covers missing agent tools and key non-leakage.
- **To reuse:** copy `public/assets/coproducer.js` + `.css` (nav injection), the `cp*` helpers and `/api/co-producer/*` routes in `server.mjs`, `e2b/e2b.Dockerfile`, `tools/coproducer/*`, the `e2b/**` include in `spec/templates/tokens.json`, and the doctor/eval checks. Change the repo URL in the Dockerfile/bootstrap and `E2B_TEMPLATE`; set `COPRODUCER_TOKEN` only if remote access is wanted.

---

## 19. Links

- **This workspace:** https://forward-deployed-engineer.fly.dev · https://github.com/rifaterdemsahin/forward-deployed-engineer
- **Source video:** https://www.youtube.com/watch?v=3fHMwRqD8Mo
- **Gateway:** https://gateway.deliverypilot.net
