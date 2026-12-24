# Reusable Patterns — scanned from `/changes`

This is the consolidated, portable index of the parts built in this workspace. It was scanned on
**2026-12-12 at v0.44.0** from the 51 entries in [`public/data/changes.json`](../public/data/changes.json)
(the live page is `/changes`), the corresponding `spec/CHANGELOG.md` releases, and the code they point at.

**Where the code lives.** The executable copies of every workspace file are captured by
`npm run templates:update` into [`templates/workspace/`](templates/workspace/) (tokenized, do not
hand-edit). This file is the map: what each reusable part is, its contract, and how to carry it to the
next video. Section references are to [`MASTER_SPEC.md`](MASTER_SPEC.md).

---

## 1. Workspace shell (every page)

| Part | Files | Contract / how to reuse |
|---|---|---|
| Top menu + groups | `public/assets/nav.js` | 4 groups (`plan`, `previs`, `video`, `spec`), dropdowns, 📍 current-page pill, Script/App pills. New page: add `{ href, label, key }` here, register the key in `server.mjs` `CLEAN_PAGES`, and add a `critic.js` score row (§5). |
| ⭐ Favorites | `nav.js` (`paintFavGroup`, `toggleFavorite`), `/api/menu`, `site.css` | `frames` is the default favorite; every item has a ☆/⭐ toggle that saves `{favorites}` without navigating; the pinned group hides when empty (§16). |
| Footer version + deployment | `nav.js` (`mountFootMeta`), `/api/version`, `site.css` `.foot-meta` | Every `footer` gets `App vX · deployed <time> · machine N` (local shows “local server”). The deploy stamp is persisted in the store, so Fly auto stop/start does not fake a new deployment (§16). |
| Selection feedback + hub + Kokoro read | `public/assets/feedback.js`, `public/feedback.html`, `/api/page-feedback` | Select text on any page → 💬 annotation (quote, section, priority, note) saved to the store; saved quotes re-highlight; **🔊 Read with Kokoro** in the selection popup and **🔊 Read** in the dock read the highlighted text through `KokoroCtl`; the dock collects all open items as one markdown prompt; `/feedback` filters, marks done/won't, deletes. Whole-page notes join the same collection (§16). Opt in a text box or overlay with `data-feedback="Label"` and name the section with `data-fb-section` on an ancestor. |
| Workflow bell | `public/assets/bell.js`, `/api/workflow`, `spec/workflow.json` | Progress, do-next, live checks, desktop reminders; stages/tasks live in `workflow.json`, never in the store spec (§12). |
| Critic scores + strip | `public/assets/critic.js` | Page readiness registry and the per-page strip; `nav.js` paints group averages (§6, §16). |
| Kokoro controls | `public/assets/kokoro.js`, `/api/kokoro/speak`, `/api/prereq-status` | TTS playback, queueing, readiness stages; browser-side only (§8, §17). |
| Read-aloud voices + word highlight | `public/assets/kokoro.js` (`KokoroCtl.speak(text,{provider,range})`, `setProvider`), `public/assets/feedback.js` popup/dock, `/api/tts/speak`, `/api/tts/providers`, `/api/tts/test` (🧪 Test voices on `/script?view=focus`), `tools/coproducer/env.sh` | Kokoro, Fish Audio S3 Pro (free) and HeyGen Voice Turbo (free); keys from env/Key Vault (provider key or `OPENROUTER_API_KEY`); spoken word painted with `::highlight(tts-word)` (§17.1). |
| Animated verified saves | `public/assets/save-status.js` | `SaveStatus.run({save, verify})` panel, `SaveStatus.pill()`, `quiet()` autosave; use on any page that POSTs (§9). |

---

## 2. Server, store and APIs (`server.mjs`)

- **Zero dependencies**, `node:http` only. Router is a chain of `if (path === … && req.method === …)`; JSON out through `send()`; bodies through `readBody(req, limit)`; every input clamped (see `sanitizeScenes`). (§3)
- **Persistence:** metadata through `readStore()` / `writeStore()` in `DATA_DIR/scripts.json`; large binaries beside it (`DATA_DIR/canva/source.pdf`) with name/size/date recorded in the store. Defaults live in `default*()` helpers and are migrated on read.
- **Deployment stamp:** `recordDeployment()` on boot stores `{version, machine, host, at}`; it rewrites only when the app version or `FLY_MACHINE_VERSION` changes.
- **APIs to copy:**

| Endpoint | Purpose | Spec |
|---|---|---|
| `GET/POST /api/scripts?doc=ours` | Versioned scenes, autosave rolling version, named save | §9 |
| `GET/POST /api/activity` | Activity feed used by `/changes` and the bell | §12 |
| `GET/POST /api/workflow` | Stage progress, tasks, notes, live checks | §12 |
| `GET/POST /api/current-page` | 📍 Here marker | §5 |
| `GET/POST /api/menu` | Nav order + `favorites` (order-only posts keep favorites) | §16 |
| `GET/POST /api/kanban` | Whole board `{cards}` (POST replaces; clamp/validate; `deleted[]` remembered); GET merges the repo cards of `public/data/kanban.json` (`mergeKanban`, forward-only) | §16, §27 |
| `GET/POST /api/strategy`, `/api/okr` | Go-ahead items, hidden OKR lines | §16 |
| `GET/POST /api/frame-feedback` | Per-frame/per-scene notes by render | §6 |
| `GET/POST /api/canva`, `GET/DELETE /api/canva/file`, `GET /api/canva/direction.pdf` | Canva PDF + direction + generated PDF | §16 |
| `GET /api/version` | `{version, deployedAt, machine, host, startedAt, fly}` for the footer | §16 |
| `GET /api/prereq-status`, `POST /api/kokoro/speak` | Local service readiness and TTS proxy | §8 |

- **Dependency-free PDF writer:** `serializePdfPages()` (pages → PDF objects/xref, optional JPEG `DCTDecode` XObjects for embedded frames) plus `buildDirectionPdf()` (letter brief) and `buildStageDeckPdf()` (16:9 stage deck with frames + subtitle cues); reuse for any text/shape/image-only export.
- **Local ↔ Fly sync:** `syncDoc()` / `mergeVersions()` / `/api/sync`; never write versions straight into `data/scripts.json` when testing — use `SYNC_URL=off` + a temp `DATA_DIR` (§13).

---

## 3. Review and direction pages

| Page | Files | Reuse notes |
|---|---|---|
| `/review` | `public/review.html` | Timecoded notes per render version in `localStorage`, gap flags, guide images (pick/drop/paste, client-side compression via `compressImage`, lightbox), archive to history; markdown export lists image names (§6). |
| `/frames` | `public/frames.html`, `tools/hyperframes/extract-frames.mjs`, `public/video/frames/`, `public/data/shotlist.json`, `/api/frames` | Run the extractor after every render and commit the frames. Draft ids use `renders/<id>.json` + latest script; **sentence-level cards** reuse the scene image and carry shot metadata (framing/direction/visual/feel/B-roll) from `shotlist.json` + the previs manifest; legacy `vN` uses `scenes.json` `subs`. **Add frame here** captures/uploads a still or picks an S1–S8 reference from `/storyboard/refs/manifest.json` (`/api/frames`, binary in `DATA_DIR/frames/`) and merges into time order with edit/delete. **Animation keyframes:** each row has a DeepSeek X-sheet section (frame, exposure, layer, keyframe, action, tween, note) autosaved via `/api/animation`; CSV/JSON exports and `GET /api/animation/xsheet` feed OpenToonz (`spec/OPENTOONZ_MCP.md`), and `GET /api/frames.pdf` exports a cover + one page per frame with the image and columns. The page reads `frames/index.json` for versions, scene shot blocks, spoken-line player, feedback and prompt export (§6). |
| `/canva` | `public/canva.html`, three `/api/canva` routes, `DATA_DIR/canva/source.pdf` | Import a Canva PDF, preview inline, global + per-scene direction, source download unchanged, generated direction PDF. **Stage deck:** `GET/POST /api/canva/stage-deck` builds a 24-page 16:9 deck from the live workflow/script/frames/kanban, embeds the scene frames, adds the animated-subtitle treatment + full 5-word cue script, and can place it as the source; download → Canva → re-import closes the loop. Use for any external-deck handoff (§16). |
| `/prompter` | `public/prompter.html`, `/api/prompter.pdf` (`buildPrompterPdf`), `spec/render/emotions.json`, `public/assets/emoji/`, `tools/script/render-emoji.mjs` | Teleprompter on the latest script version; 🎧 voice-over player (ElevenLabs via `tools/fal/elevenlabs-vo.mjs` → `audio/elevenlabs/manifest.json`, Kokoro fallback); 🎭 one emoji + cue per sentence (matched by `at` = first words); ⬇ full-text A4 PDF with emoji as JPEG images. MASTER_SPEC §5.3. |
| `/dependencies` | `public/dependencies.html`, `/api/dependencies`, `tools/script/push-script-version.mjs` | Live map + UML SVG diagram of every place the script feeds, each in sync / stale with its update command; click an arrow for feedback on that connection (`/api/page-feedback`, section `connection: a → b`). Add a box when a new file consumes the script. 🔍 **Open on canvas** (`#dc` popup, `window.DepCanvas.open()/focus(id)`, `?canvas=1&focus=`): infinite pan/zoom SVG canvas, pages each box is shown on + pages they unlock (`DUET_HELP`), focus with 1st/2nd/3rd degree (⇄/→/←), side panel with relations by degree and feedback on boxes (`node: <id>`) and arrows (`connection: a → b`). ↗ / Ctrl/Cmd-click / middle-click opens a box's page in a new tab (`pageOf`, `openPage`); ⬇️ Export downloads PDF, PNG or SVG (`exportSvg` → `rasterize` → `pdfFromJpeg`, no library; all or current view, dark or light; `window.DepCanvasExport`). MASTER_SPEC §5.4, §5.4.1. |
| `/studio` | `public/studio.html`, `public/assets/studio-planner.html` | Green screen room planner in an iframe (Tailwind CDN isolated); layout in `localStorage` `studio-layout`; 🖼️ Export to image via `public/assets/dom-to-png.js` (`window.domToPng(node)`, any page snapshot). MASTER_SPEC §5.5. |
| `/production` | `public/production.html`, `/api/production` | Shoot-day board: day, the creator's numbered shoot-day routine (`ROUTINE`), per-scene status/takes from the latest script. MASTER_SPEC §5.6. |

---

## 4. Planning, workflow and feedback pages

`/kanban` (drag-and-drop board), `/strategy` (pre-production go-ahead + copyable brief), `/okr`
(delete a line → feedback), `/menu` (nav order, favorites preserved), `/changes` (curated log +
live versions/activity), `/feedback` (text-selection annotations + bulk prompt), `/workflow`
(stepper, do-next, reminders), `/script?view=play` (scene notes + Kokoro listen), `/script?view=focus`
(black-and-white reading view of the latest script; hides everything but `#focus` and the `duetFb*`
feedback elements, opts in to select-to-annotate with `data-feedback`/`data-fb-section`, 🔊 Read per
scene, print-clean; MASTER_SPEC §20), `/why`
(rationale + weighted planned/actual go/no-go score via `/api/why`, MASTER_SPEC §18). All follow the
same shape: static HTML → small JSON API → store state → activity entry. See §16 and §12;
`critic.js` supplies the scores and `nav.js` the % pills.

**`/notes` (MASTER_SPEC §16.3):** the creator's working docs. Files in `public/notes/`, list in
`public/data/notes.json` (`{docs:[{file,title,added,bytes,tags,note,usedIn}]}`), no API. Cards with
filter, download and in-page preview (PDF/HTML frame, image, video, text with selection feedback).
Reuse: copy `public/notes.html`, register `notes` in CLEAN_PAGES/nav/critic, start with `{"docs":[]}`.

---

## 5. Render and media tooling

- **`tools/render/make-clean-assets.py`** — PIL slide assets S1–S8 (gradients, cards, bars); regenerate with `python3 tools/render/make-clean-assets.py`. Keep pure-black shapes out of the safe area.
- **`tools/render/initial-format-render.py`** — draft render: script from `/api/scripts`, Kokoro VO per scene, Chrome screenshots of layouts A/B/C, ffmpeg concat → `public/video/renders/initial-format-v1.mp4` + JSON. Run after regenerating assets.
- **`tools/render/draft-render.mjs`** — zero-dependency manifest draft render (v0.7.57): `node tools/render/draft-render.mjs [id]` reads `public/previs/manifest.json` + `public/video/assets/audio/<ID>.{mp3,words.json}` + `public/previs/generated/<ID>.png`, screenshots one 1920×1080 slide per caption beat with headless Chrome (captions drawn in the slide, no libass needed), concats with ffmpeg + Kokoro VO, loudnorm −14 LUFS → `renders/<id>.mp4`, `<id>.json`, `<id>.captions.json`. Then `extract-frames.mjs <id>` for `/frames`. Reuse for any script whose manifest and word timings are current; pass `CHROME=` if Chrome is not in the default paths.
- **`tools/hyperframes/extract-frames.mjs`** — storyboard frames for `/frames` (§6); real per-sentence grabs + `captions` when `<ID>.words.json` exist.
- **`tools/kokoro/word-timings.mjs`** — Kokoro word timings per scene (`audio/<ID>.words.json`), duration-checked against the committed MP3. Contract: `{scene, text, voice, audioDuration, words:[{w,start,end}]}`.
- **`tools/hyperframes/caption-cues.mjs` + `build-captions.mjs <render>`** — 8–12-word cue chunker (sentence-bounded, punctuation merged, script spelling for numbers) → `renders/<id>.captions.json` + karaoke `.ass`. Reuse for any burned-in or web caption track.
- **`public/assets/xsheet-plan.mjs`** — `cellPlan(frames, total)`: line-locked X-sheet cells that tile the timeline; imported by the browser and `server.mjs`.
- **Build-ins + animated render** — `make-clean-assets.py` `comp()`/`save_plate()`, `plan.json` `builds`, `cover` moves in `animatic.js`, `public/animatic-render.html` (`window.__draw(t)`), `tools/render/capture-animatic.mjs <render> [--from --to --out]` (CDP over Node's WebSocket → ffmpeg). Reuse: plate per slide, one build per component on its word, capture.
- **Connectors with their nodes** — `link()` in the slide script → `regions.json` `_links` → build `link` → `link` move (`animatic.js`). Reuse for any diagram whose nodes build in.
- **Final mix** — `tools/render/mix-audio.mjs <id>`: events from the animation plan (cuts → whoosh, cards → pop, big labels → click, end → hit), ffmpeg-synthesised music + effects, bed calibrated by measurement (ebur128) under sidechain ducking, loudnorm −14 LUFS. Keeps `<id>-animated.dry.m4a`; `<id>-mix.json` is the cue sheet. Reuse for any rendered explainer.
- **Editable recommendations → prompt** — `/critic` `#recBox`: a JSON list (`critique.json` `recommendations`) becomes one markdown prompt in a textarea, autosaved per render in `localStorage`, with Copy and Reset. Reuse for any review page that hands an editable prompt back to an agent.
- **Supporting visuals** — `public/video/assets/visuals/*.jpg` + an aspect-true `inset` on the spoken word (`vis()` helper pattern: `h = w·ih/iw·16/9`), carried across a cut with `dur: 0.05` + `until`.
- **Cards and footage** — `tools/render/make-cards.py` (HTML → Chrome screenshot cards: presenter, infographic, outro, redacted stills), `inset` `bare`/`until`, the `clip` move (video seeked to t, awaited by the capture), the outro segment in `initial-format-render.py`. Reuse: one HTML block per card, an `inset` on the word, a `clip` for B-roll.
- **Render status page** — `public/render.html` + `GET /api/renders` (`rendersStatus()` in `server.mjs`) + `<id>-animated.progress.json` from `capture-animatic.mjs`. Reuse: point it at the renders folder; list the pipeline in `STEPS`; search filters every section client-side; `downloads(r)` lists a `download` link per existing file (`files` in the API).
- **Auto-favorite on an event** — `autoFavorite(key, reason)` + `POST /api/menu/favorite` (idempotent, page keys only, activity entry) and a file watcher (`watchRenderStarts()`) for processes that cannot reach the server. Reuse: any long-running job can pin its status page when it starts.
- **Change log with release times** — `tools/changes/sync-changes.mjs` (CHANGELOG → `changes.json` with `at` from git) + `stamp()`/`ago()` in `public/changes.html` (date · time · N min/h/days ago).
- **Publish package & Curiosity (§6.4)** — `spec/render/packaging.json` + `tools/render/build-thumbnail.mjs` renders `youtube-thumbnail.png` (`1280×720`, plus `-full.jpg`, `-preview.jpg`, `-336.jpg`) from `public/video/assets/thumbnail/presenter-source.jpg` with an open curiosity loop; `GET/POST /api/publish` serves editable curiosity title (`≤70` chars) and auto-chaptered description on `/videos` (`public/videos.html`). Reuse: update `spec/render/packaging.json` per video.
- **Checkpointed Review PDF Sign-off & Azure Release Storage (§25)** — `public/checkpoints.html` + `public/assets/lessons.js` + `GET/POST /api/azure/backup` + `tools/azure/save-release.mjs` → `public/data/azure-release.json`. Inspect `/api/frames.pdf?render=<id>`, creator signs off (`POST /api/review-signoff`, auto-ticks `g3-pdf`), and backups push the full release bundle (store, packaging, checkpoints, thumbnail, Review PDF) to Azure Blob Storage (`dpprojects/states/<app>/<render>/`, auto-ticks `g3-azure`).
- **YouTube Data API Resumable Uploader (`tools/youtube/upload.mjs`)** — Reads packaging from `/api/publish`, enforces the online gate (`g3-pdf` or `/api/review-signoff`), refreshes or re-authorizes YouTube OAuth via Chrome loopback into Azure Key Vault (`youtube-token-rifaterdemsahin`), streams the MP4 in 8 MiB chunks (`private`/`unlisted`/`public`), and sets the custom 1280×720 thumbnail.
- **Post-Upload Claims & Cadence Gate (`tools/youtube/claims-gate.mjs`, §25.1)** — Verifies processing/restrictions on `https://studio.youtube.com/video/<id>/claims` + checks whether another video on the channel was already released/scheduled today; asks the creator to take it **Public** (no release today) or **Schedule** (already released today), then applies `--publish-now` or `--schedule <ISO>`.
- **Generations ledger & type filters (`public/generations.html`, `public/data/generations.json`, `/api/generations.zip`)** — Catalogs every completed AI/TTS/media generation (`voice-clone`, `tts`, `image`, `video`, `thumbnail`, `music`, `sfx`) with live type chips, inline media players, unique copyable IDs, cost, rationale, and type-filtered ZIP export.
- **Vertical Short** — `tools/render/make-short.mjs spec/shorts/<id>.json`: word-snapped beats from the final render → 1080×1920 ≤60 s; `cards` layout (v2) shows only voice-over items on their words, hook first, no header or face, CTA end card; `framed` layout (v1) fits the 16:9 render over a blurred fill; −14 LUFS; plus a 1080×1920 `<id>-thumb.png` cover from the plan's `thumbnail` (`--thumb-only` to rebuild just the cover); outputs in `public/video/shorts/` read by `/short` (🚀 Publish menu). Reuse: write a new plan JSON (MASTER_SPEC §6.1).
- **Pinned comment manager & Short packaging** — `public/pinned-comment.html` (🚀 Publish menu), `GET/POST /api/pinned-comment` (`defaultPinnedComment`, `sanitizePinnedComment`), `tools/youtube/pinned-comment.mjs`, and G3 gate checks `g3-short-packaging` / `g3-pinned-comment` (`public/data/lessons.json`): prepares community-linked comments for the main video and every Short, copies/posts them via `commentThreads.insert` (`youtube.force-ssl` scope on unlisted/public uploads), links `studio.youtube.com/video/<id>/comments` for the manual `⋮ → Pin` click, and verifies the Short's `1080×1920` thumbnail (`thumbnails.set`) + Skool-linked description (`videos.update`) (MASTER_SPEC §6.6).
- **YouTube ads at minimum spend** — `public/ads.html` + `GET/POST /api/ads` (`defaultAds`, `sanitizeAds`, `adsEstimate`) + `GET /api/ads/guard.js` (`buildAdsGuardScript`): a capped cold-audience test plan (own audience excluded), estimate, setup steps and an hourly Google Ads Script that only pauses campaigns at the cap. The workspace never spends. Reuse: rewrite `defaultAds()` (MASTER_SPEC §6.2).
- **Ads readiness card** — `public/assets/ads-status.js` (`AdsStatus.mount(el)`) + `GET /api/ads/status` (`adsStatus`) + `POST /api/ads/prereqs` (`ADS_MANUAL`, store `adsPrereqs`); mounted on `/ads` and `/prerequisites` (MASTER_SPEC §6.2).
- **Ads launch log + runbook page** — `public/data/ads-launch.json` rendered by `loadLaunch()` on `/ads`; `spec/ads/RUNBOOK.md` rendered by `public/ads-runbook.html` with launch-day ticks in `localStorage`; `spec/ads/GOOGLE_PASSKEYS.md`. Reuse: add a launch entry, rewrite Phase 0 (MASTER_SPEC §6.2).
- **Retro** — `public/retro.html` + `GET/POST /api/retro` (`defaultRetro`, `sanitizeRetro`, `RETRO_QUESTIONS`, `RETRO_METRICS`): typed-in performance, paid-vs-organic retention, 50× multiple, guided questions, tagged learnings, verdict, markdown + AI-analysis prompt. Reuse as is after any campaign (MASTER_SPEC §6.3).
- **Left side menu** — `mountSideNav()` in `public/assets/nav.js` + the `#sideNav` block in `site.css`: the nav `groups` as a collapsible vertical menu (☰ / `\`, per-group fold, `localStorage`), sharing `/menu` order with the top bar. Reuse: free with `nav.js` (MASTER_SPEC §5).
- **Export PDF** — `mountPdfExport()` in `public/assets/nav.js` + the `@media print` theme in `site.css`: a 📄 button on every page, print dialog → Save as PDF, overlays hidden, scroll panes expanded, dated file name (MASTER_SPEC §5.1).
- **Cost ledger** — `public/cost.html` + `GET/POST /api/cost` (`sanitizeCost`, `defaultCost`): ads (live from `/api/ads`), time, AI generation, AI subscriptions, infrastructure; estimate vs actual; quiet autosave (MASTER_SPEC §18.1).
- **Emojis page** — `public/emojis.html` + `GET/POST /api/emojis` (`sanitizeEmojis`, `defaultEmojis`): emoji dictionary with autosave, usage across plan/script/menu, consistency check (MASTER_SPEC §16.2).
- **Questions page** — `public/questions.html` + `GET/POST /api/questions` (`sanitizeQuestions`): three columns (questions with script-generated starters and an AI prompt · computed infographics · the live script), quiet verified autosave. Reuse as is for any script (MASTER_SPEC §16.1).
- **External AI critique** — `critique.json` `externalReviews: [{version, date, prompt, summary, missing, improvements}]` rendered on `/critic`; one entry per render. Reuse for any "ask another model, keep its answers versioned" loop.
- **Voice swap contract** — any TTS can replace Kokoro for the final cut if it writes `audio/<ID>.mp3` + `<ID>.words.json` (chunk word times offset by running duration). Everything downstream (frames, captions, build-ins, mix) re-runs unchanged.
- **`public/critic.html` + `public/data/critique.json`** — keynote critique of a render: authored verdicts + live scene loops + motion numbers computed from the animation plan; Present mode and copy-fixes prompt.
- **`tools/setup/doctor.sh` + `spec/evals/prereqs/`** — check-only machine doctor (`npm run doctor`, `--json`, `--no-network`): required vs optional groups, exact per-package-manager fixes, secrets presence-only; exit 0/1/2. `/api/prereq-status` → `tools` feeds the `/prerequisites` Machine check. Evals run it on fake machines (stub binaries on an isolated PATH): `npm run evals`, `DOCTOR_PATH=` for mutation tests. Reuse: add a check + a case.
- **`tools/fal/scene-art.mjs` + `spec/render/scene-art.json`** — text-free fal.ai illustrations for slides (`--dry-run` cost estimate, $2 cap, key from `FAL_KEY` only). `tools/render/make-clean-assets.py` composites the chosen variant (`renders/initial/art/<id>.jpg`) under locally drawn text and writes `clean/regions.json` so the animation plan's regions follow the slide layout.
- **`public/assets/animatic.js`** — `DuetAnimatic.open({cells, captions, audio, total, from, to})`: plays timed stills with camera moves + fx (reveal/pop/highlight/dim/arrow/label/fadeout, and story moves bars/curve/chips/inset/counter/fill/flywheel/bubble), sound and karaoke captions; scrub bar, ←/→ cells, Space, Esc. The same renderer draws stills anywhere: `createView(el)` + `drawView(view, cell, t)`, plus `motionSvg(cell)` (annotated motion still) and `moveList(cell)`. No dependencies.
- **`spec/animation/plan.json` → `tools/hyperframes/build-animation-plan.mjs` → `public/data/animation-plan.json`** — per-frame animation description + motion spec with named regions and word anchors (`word:<w>` → time in the cell). Contract: `{ frames: { key: { description, layer, tween, camera: [[x,y,s],[x,y,s]], fx: [{ type, at, dur, box|from/to|pos, text?, dir? }] } } }`.
- **`tools/hyperframes/build-composition*.mjs`, `build-lineart.mjs`, `build-audio.mjs`, `extract-frames.mjs`** — HyperFrames composition, line-art and audio builders; `npm run build:video` chains VO → line-art → mix.
- **Kokoro:** `tools/kokoro/start.sh`, `generate-previs.mjs`, `generate-captioned.mjs`, `tunnel.sh`; readiness via `/api/prereq-status` (§8, §17).
- **Previs:** `spec/skills/claude-duet-video/src/previs.py` → `public/previs/manifest.json` + frames (§4, §6).

---

## 6. Spec, templates and the done loop

- `npm run new-video -- <dir> --title "…"` scaffolds a tokenized workspace from `spec/templates/`.
- After any workspace change: `npm run templates:update`, then `npm run check` (fails while templates are stale).
- Every user-visible change: bump `package.json`, add to `spec/CHANGELOG.md` **and** `public/data/changes.json`, update the relevant `MASTER_SPEC` section, update `AGENTS.md` if a rule/building block changed, update `/workflow`, then commit → push → `fly deploy` → `/healthz` (§10, §11).
- **Final spec snapshot** — `npm run spec:snapshot -- --label final` (`tools/spec/snapshot.mjs`) freezes `spec/` into `spec-releases/<app>-v<version>-<label>/` with `RELEASE.md` and indexes it in `public/data/spec-releases.json` (listed on `/why`). Run it whenever a video is final (MASTER_SPEC §18).
- When you add a reusable part, add it here and in §0's feature index, then re-run `templates:update` so `spec/templates/workspace/` carries the code.

---

## 7. Checklist to carry a part to a new video

1. Copy the live file(s) or let `templates:update` capture them; never edit `spec/templates/workspace/` by hand.
2. Replace identity tokens (`VIDEO_TITLE`, `APP_NAME`, `SKOOL_URL`, story words in `templates/tokens.json`).
3. Register pages in `CLEAN_PAGES`, `nav.js` and `critic.js` (§10).
4. Add API routes with validation/clamping and store defaults + migration for existing stores.
5. Document the contract in the matching MASTER_SPEC section and this file; log the version in both changelogs.
6. Test with a temp `DATA_DIR` and `SYNC_URL=off`; verify the API and the page, then deploy.

---

## Lessons & prevention system (v0.7.17, MASTER_SPEC §21)

| Part | Files | Contract / how to reuse |
|---|---|---|
| Lessons register + gates | `public/data/lessons.json`, `spec/LESSONS.md` (generated) | `lessons[] {id, area, title, symptom, cause, prevention, enforcedIn[], since, status}`, `gates[]`, `checks[] {id, gate, text, lessons[], page?}`. Keep the lessons for the next video; they are the kit's memory. |
| `/checkpoints` + `/lessons` pages | `public/checkpoints.html`, `public/lessons.html`, `public/assets/lessons.js`, `/api/lessons` (store `lessons {checks, notes, inbox}`) | Checkpoints: gate cards with saved ticks and skip notes, copy gate report, ↺ New video. Lessons: issue inbox and filterable register. |
| GitHub deploy | `.github/workflows/fly-deploy.yml`, repo secret `FLY_API_TOKEN` | Merge to main → check → `flyctl deploy` → `/healthz` version wait. Change the app name for a new video. |
| Validation | `tools/spec/lessons.mjs check` (in `npm run check`), `write` | Enforcing files exist, partly/open lessons have gate checks, LESSONS.md in sync. |

---

## Files the spec coverage check found unnamed (added v0.7.18)

| Part | Files | Contract / how to reuse |
|---|---|---|
| Script workshop client | `public/assets/script.js` | `/script` editor: our script (editable, versioned through `/api/scripts?doc=ours`) beside the reference (read-only); 150 wpm timing. Reuse as is. |
| HyperFrames v5 composition + keynote runtime | `tools/hyperframes/build-composition-v5.mjs`, `tools/hyperframes/keynote-runtime.js`, `tools/hyperframes/keynote.css` | v5 builds `public/video/index.html` from `public/previs/manifest.json` (spaced karaoke captions, presenter push-ins, chapter label + progress bar, swipe + whoosh, full-frame CTA); the runtime drives every `a-*` animation class (`a-pop`, `a-draw`, `a-motion`, `a-strike`) from `data-*` times. Copy all three together. |
| Render recommendations | `public/data/recommendations.json` | `/recommendations` reads `{versions:[…]}`; append a version after each render review (§6). Starts empty. |
| Reference beats | `public/data/reference-script.json` | `/inspiration` left column: `{title, channel, url, duration, note, beats:[{id,time,…}]}` of the video you reverse-engineer (§16). Replace for every video. |

## Spec coverage check (v0.7.18, MASTER_SPEC §24)

| Part | Files | Contract / how to reuse |
|---|---|---|
| Coverage check | `tools/spec/coverage.mjs` (in `npm run check`) | Fails when a page, API route, tool, asset, data file or spec doc exists but is named nowhere in MASTER_SPEC, AGENTS.md or this file. |

## A-roll render tools (v0.7.20, MASTER_SPEC §23)

| Part | Files | Contract / how to reuse |
|---|---|---|
| Cut | `tools/render/tighten-cutlist.mjs`, `spec/render/aroll-vN-edits.json` | `<base> <edits> <out>`: creator cuts + waveform pause trim → frame-exact pieces. New review round = new edits file. |
| Word times | `tools/render/time-cutlist.mjs` | `<cutlist> [--asr cached.json]`: caption text and word times from the cut voice; prints text differences and repeated phrases. |
| Key | `tools/render/aroll-key.py`, `spec/render/aroll-clean-plate.png` | `plate`, `still`, `shot`. Region and thresholds are constants at the top; rebuild the plate for every shoot. |
| Render | `tools/render/aroll-render.mjs`, `tools/render/slides.mjs`, `spec/render/screenplay.mjs` | `AROLL_CUTLIST=… node tools/render/aroll-render.mjs <id> [--plan]`. |
| Generated-asset ledger | `tools/fal/broll-gen.mjs`, `public/data/generations.json`, `/generations`, `/api/generations.zip` | fal.ai stills with prompt, model, cost and the renders that use them. Assets made elsewhere (Canva) are added to the same JSON by hand. |

## Spec updates (v0.7.22, MASTER_SPEC §26)

| Part | Files | Contract / how to reuse |
|---|---|---|
| Spec updates page | `public/spec-updates.html`, `public/data/spec-updates.json` | `updates[] {version, date, title, kind, sections, change, why, trigger, pr, where}`; one per CHANGELOG version, checked by `tools/spec/coverage.mjs`. Keep the kit's history in a new video. |
| Bidirectional research ↔ script | `public/research.html`, `public/assets/script.js`, `public/script.html`, `server.mjs` | `researchRefs` on scenes link to `/research#<anchor>`; `.script-links` on `/research` link back to `/script#scene-<id>`. |
| Reference inspiration analysis | `public/inspiration.html`, `public/data/inspiration-scripts.json`, `public/data/reference-script.json` | `#refPicker` switches between inspiration videos; each reference can carry `analysis { topic, spirit, visualStyle, talkingStyle, animations, takeaways }` rendered as five cards with per-dimension notes saved via `/api/inspiration`; beat rows compare transcripts against `doc=ours` (§16.17). |
| Reverse-engineered format refs | `public/format.html`, `public/format-refs/` | Keyframes extracted from reference video (`ypvVi0oITFw`) mapped to our color palette, script scenes, and HyperFrames/Animatic pipeline. |
| Competitor attention & distraction map | `public/competitor.html`, `public/data/competitor-attention.json` | Maps why viewers click competing formats (e.g. Prompt Engineering, No-Code hype, Career roadmaps, Tool tours) and all competitor distraction points (`D1`–`D7`) with script counters. Each section has a **🔊 Read** button plus **Read premise / Read all sections / Stop** (Kokoro `KokoroCtl`, current filter/data, active-section outline, print-hidden) (§16.8, §17). |
| Producer UX & Business Audit | `public/ux-audit.html`, `public/data/ux-audit.json`, `GET/POST /api/ux-audit` | Full-project live scan (`scanProjectPages()`, 54 pages across all 6 menu groups), business-layer + backend telemetry pulse, one-by-one selectable recommendations (`UX-01..UX-20`) persisted in `store.uxAudit`, bottom copy-feedback bar, and push-to-Kanban (§16.9). |
| Left-menu drag-and-drop & 8-stage workflow | `public/assets/nav.js`, `public/assets/site.css`, `public/menu.html`, `spec/workflow.json`, `public/workflow.html` | Drag-and-drop item reordering directly inside `#sideNav` (synced to top bar + `POST /api/menu`) and 8-stage lifecycle (`research`, `script`, `storyboard`, `previs`, `shoot`, `review`, `publish`, `retro`) with `review-signoff` live check (§5, §12). |
| GitHub Pages static workflows | `.github/workflows/pages.yml`, `.github/workflows/static.yml` | Static GitHub Pages deployment for the root `index.html` field guide. |
---

## Producer UX & business fixes (v0.7.53, MASTER_SPEC §16.10)

| Part | Files | Contract / how to reuse |
|---|---|---|
| Server-backed producer state | `server.mjs` (`readStore`/`writeStore`), `/api/research`, `/api/inspiration`, `/api/delivery`, `/api/script-notes`, `/api/previs`, `/api/avatar`, `/api/layouts`, `/api/iteration`, `/api/shotlist`, `/api/okr`, `/api/strategy` | Every creator note/check/selection saves on the server (sanitized, clamped, activity-logged) and survives refresh. Strategy approval auto-ticks `script.strategy`. |
| Live readiness & health | `/api/readiness`, `/api/business-health`, `/api/launch-readiness`, `/api/sanity`; `public/assets/business-health.js`, `public/assets/launch-readiness.js`, `public/assets/critic.js` | One Business Health card (`/`, `/workflow`), one Launch Readiness bar (`/videos`, `/short`, `/pinned-comment`), live menu/Critic scores (no hardcoded %), live sanity checks. |
| Shared interaction assets | `public/assets/delivery-format.js`, `public/assets/iteration-queue.js`, `public/assets/markdown.js` | Delivery length/format selector (`long-short`, `3-minute`, `6-minute`, `12-minute`, `45-minute`); one render-linked iteration queue across `/review`, `/recommendations`, `/critic`; local markdown renderer used by `/script`, `/spec`, `/ads-runbook`. |
| Live data & copy cleanup | `public/data/competitor-reference.json`, `public/data/competitor2-reference.json`, `public/data/shotlist.json`, `public/data/generations.json` | Competitor and shotlist data load locally; old template repo fetches and legacy strings (`Trafiksiz İstanbul`, `local-ai-vs-api-v1.mp4`, `11 scenes`, `Apo`, old repo path) are gone. `/cost` rolls in AI assets from `/generations` plus script-length opportunity cost; `/retro` shows total cost and cost-per-view. |
| Navigation & tooltips | `public/assets/nav.js`, `public/menu.html` | Groups split into `🎛️ Producer Controls` and `📚 Setup & Reference`; cross-group moves persist via `/api/menu`; every page gets a dependency tooltip naming required pages and the next action. |

---

## Producer UX fixes round 2 (v0.7.63, MASTER_SPEC §16.11)

| Part | Files | Contract / how to reuse |
|---|---|---|
| Browser → server migration | `public/assets/browser-migrate.js` | `DuetMigrate.take(key, fallback)` reads an old `localStorage` value once; push it to the server only when the server is empty, then `DuetMigrate.drop(key)`. Load it after `nav.js`. |
| Review notes on the server | `GET/POST /api/review-notes`, `GET /api/review-image`, `storeReviewImages()` in `server.mjs` | `{render, notes[], history[]}`; data-URL images become files under `DATA_DIR/review-images/<render>/` and only their URLs are stored. |
| Generic layouts kinds | `/api/layouts?kind=format-usage|prompter|critic-recs` | Any small per-page state: add the kind to `LAYOUT_KINDS`. |
| Resizable side menu | `public/assets/nav.js` (`.side-resize` grip in `mountSideNav`), `site.css` `--side-w` | Drag / ←→ / double-click reset, 180–480 px, `localStorage` `duet-side-w`; every offset uses `var(--side-w)`. |
| Optional pages | `GET/POST /api/optional-pages`, `OPTIONAL_PAGES` in `server.mjs`, card on `public/menu.html`, Ⓞ badge + banner in `public/assets/nav.js` (`optBadge`, `paintOptional`, `window.DuetOptional`) and `.opt-badge`/`.opt-banner` in `site.css` | Skipped pages leave `/api/readiness` and join `menu.hidden`; every optional page shows an O badge in both menus and a Skip/Use banner under its title. |
| Audit ⇄ Kanban | `syncAuditKanban()`, `auditId` on kanban cards | Done on either side closes the other on the next GET. |
| Length target | `deliveryTarget()`; `target` on `/api/delivery` and `/api/business-health`; `public/assets/delivery-format.js` | 150 wpm × format minutes; green ±15 %, amber ±35 %. |
| Live dependency strip | `nav.js` (`.page-before`) | Upstream pages come from the `/page` names in `HELP.needs`; scores from `duet-critic-ready`. |
| Ads to-do | `public/assets/ads-status.js` | Failing checks with owner, fix link and Push all to Kanban. |
| Vendored Mermaid | `public/assets/vendor/mermaid-11.17.2.min.js` (+ `mermaid-LICENSE.txt`) | `<script src>` then `window.mermaid`; no CDN. |

## Video production maturity matrix (v0.7.63, MASTER_SPEC §30)

| Part | Files | Contract / how to reuse |
|---|---|---|
| Page | `public/maturity.html` (🎛️ Producer Controls → 📶 Maturity matrix) | Contexts grid, one card per row (estimate, AI, next step, live evidence, level buttons, text box), snapshots table, Copy all / Copy only my answers. |
| Seed | `public/data/maturity.json` | `contexts[]`, `levelHelp[]`, `dimensions[{id, context, skill, signals, special, estimate{level, asOf, why, ai, next}}]`. Rewrite the estimates per creator/video. |
| API | `GET/POST /api/maturity`, `maturityView()`, `cpLearnRollup()` in `server.mjs` | `{levels:{id:{level,note}}, snapshot?, label?}` → `store.maturity`. |
| Shared card | `public/assets/maturity-card.js` (`#maturityCard`) | Matrix level, AI level and Learn % on `/coproducer` and `/retro`. |

## Risk register (v0.7.72, MASTER_SPEC §31)

| Part | Files | Contract / how to reuse |
|---|---|---|
| Page | `public/risks.html` (🎛️ Producer Controls → ⚠️ Risks) | Summary card, likelihood × impact heat map, register table (pickers, status, sign, mitigation, note), add-a-risk form, Copy register. |
| Seed | `public/data/risks.json` | `statuses[]`, `categories[]`, `risks[{id, emoji, title, category, likelihood, impact, owner, source, sign, mitigation, page}]`. Rewrite per video at G0. |
| API | `GET/POST /api/risks`, `defaultRisks()`, `risksView()` in `server.mjs` | `{items:{id:{status,likelihood,impact,note}}}`, `{add:{…}}`, `{remove:'C<n>'}` → `store.risks`; score = likelihood × impact, high ≥ 15. |

## Artifact images to Azure (v0.7.79, MASTER_SPEC §16.12)

| Part | Files | Contract / how to reuse |
|---|---|---|
| Page | `public/artifacts.html` (🔎 Research & topic → 🖼️ Artifact images) | Multi-file drop/pick/paste upload with per-file progress, batch title/tags/note, 🔤 OCR tick, library with editable title, ✍️ text above/below, note, tags and OCR text, 📋 Markdown / Copy all, ▶️ full-screen slideshow (autoplay, keys), 💬 feedback per image via `/api/page-feedback` (`section: 'image <id8>: <title>'`), ☁️ Retry, 📋 markdown link, two-click delete, lightbox, filter; Azure setup commands when the SAS is missing. |
| API | `GET/POST/DELETE /api/artifacts`, `GET /api/artifact-image`; `GET /api/artifacts.zip` (`createZipStream`, `artifactMarkdown`), `artifactReadable()`, `artifactSniff()`, `artifactOcr()` (tesseract CLI, queued), `artifactPushAzure()`, `artifactAzureInfo()`, `artifactsView()` in `server.mjs` | Images only (magic bytes), ≤ 8 MB, ≤ 300; file in `DATA_DIR/artifacts/`, blob in the video's own folder `<video>/artifacts/<date>_<title>_<id8>.<ext>` via `AZURE_ARTIFACTS_SAS_URL` (or `AZURE_SAS_URL`); metadata in `store.artifacts.items`; token never returned. |

## Graphics fit (v0.7.82, MASTER_SPEC §16.13)

| Part | Files | Contract / how to reuse |
|---|---|---|
| Page | `public/graphics.html` (🎥 Shoot & Previs → 🖌️ Graphics fit) | Rules, graphic-type catalogue with AI verdict + creator verdict/note, scene-by-scene cue map from the latest script, computed checks, 📋 Markdown. |
| Data | `public/data/graphics.json` | `{rules:[{emoji,text}], types:[{id,emoji,name,what,verdict:use|maybe|skip,why,how,cost}], beats:[{scene,cue,type,note}]}`; a cue must be words from that scene's voice-over. |
| Drafts | `tools/graphics/draft-svgs.mjs` → `public/video/assets/graphics/draft/<id>.svg` + `index.json` | One 1920×1080 SVG per beat `svg` (palette §2, emoji labels, caption band clear, `<g class="build" data-step data-cue>` parts); `--check` in `npm run check`. Reuse: rewrite `DRAFTS` for the new script. |
| Selected | `GET /api/selected` in `server.mjs` | ✅ Selected to use: emojis with `use: true` + beats in `selected`; read this from the animation plan, slides and render instead of the raw page state. |
| State | `/api/layouts?kind=graphics` (`LAYOUT_KINDS`) | `{verdicts:{typeId:use|maybe|skip}, notes:{typeId:text}, selected:{"<scene>|<cue>":true}}`; scored by `/api/readiness`. |

## Animations with pick (v0.7.86, MASTER_SPEC §16.14)

| Part | Files | Contract / how to reuse |
|---|---|---|
| Page | `public/animations.html` (🎥 Shoot & Previs → 💫 Animations) | Motion rules, style catalogue with ✅ Pick, one row per draft SVG with style dropdown, ▶ Play (inline SVG, `g.build` parts in `data-step` order via Web Animations), ✅ Select to use, filters, 📋 Markdown; 🔍 popup (`#amodal`: large stage, style, select, ◀ ▶, Esc) on clicking a drawing; 🤖 `promptFor(beat)` builds a paste-ready HyperFrames generation prompt (row, popup, Copy prompts for selected). |
| Data | `public/data/animations.json` | `{rules, styles:[{id,emoji,name,fx,verdict,how,why}], byGraphicType:{graphicsType: styleId}}`. |
| State | `/api/layouts?kind=animations` | `{styles:{id:true}, beats:{"<scene>|<cue>":{style, selected}}}`; `GET /api/selected` adds `animations` + `styles`. |

## Media linked to the script (v0.7.89, MASTER_SPEC §16.15)

| Part | Files | Contract / how to reuse |
|---|---|---|
| Page | `public/media.html` (🎥 Shoot & Previs → 📼 Media) | Drop/pick many files (XHR raw upload with progress), library cards with preview by kind, 🔗 script picker (whole scene or lines, sentences split in the browser; 🔍 search with highlight, Only ticked, Enter ticks the first hit — `filterPicker`), chips that go red when a linked line changed, 📜 script view with its media (`#scene-<id>`), in-page viewer, filters, 📋 markdown. |
| Viewers | `public/media.html` `viewersFor(item)` | Tabs per kind: video/audio (speed, loop), image zoom, PDF, HTML (sandboxed iframe, no same-origin) + Source, SVG, markdown in a sandboxed `srcdoc`, CSV/TSV table, JSON pretty, SRT/VTT cues, code with line numbers, download card for the rest. |
| Server | `server.mjs` `mediaSniff`, `mediaIsText`, `mediaTypeOf`, `mediaFileHeaders`, `mediaReadable`, `mediaPushAzure`, `mediaLocalPath`, `mediaFreeBytes`, `mediaSanitizeLinks`, `mediaView`; routes `/api/media`, `/api/media/upload`, `/api/media-file` | Any type; kind from the bytes (`MEDIA_TYPES`), HTML/SVG/text by name when clean UTF-8, unknown = download-only, ≤ 200 MB streamed to `DATA_DIR/media/`, free-space guard, Azure `<video>/media/` via the §16.12 SAS (streamed PUT), byte-range serving with nosniff + sandbox CSP. |
| State | `store.media.items[]` | `{id, file, ext, type, kind, size, name, title, note, tags, links:[{scene, line, quote}], blob, azure, createdAt, updatedAt}`. |

## Lower thirds (v0.7.94, MASTER_SPEC §16.16)

| Part | Files | Contract / how to reuse |
|---|---|---|
| Page | `public/lower-thirds.html` (🎥 Shoot & Previs → 🏷️ Lower thirds, optional) | Tiles, rules, strips per scene with 16:9 preview (caption band shown), cue sentence from the latest script (red if missing), editable lines with length/[CONFIRM] warnings, ✅ Select to use, filters, ▶ Play all, 📋 Copy as markdown. |
| Seed | `public/data/lower-thirds.json` | `rules[]`, `kinds{}`, `items[{id, kind, scene, cue, line1, line2, verdict, why}]`; rewrite per video at G0. |
| State / API | `/api/layouts?kind=lower-thirds`, `GET /api/selected` (`lowerThirds`) | `{selected:{id:true}, edits:{id:{line1,line2}}}`; selected strips with the creator's text and `needsConfirm`. |

## Side actors (v0.7.97, MASTER_SPEC §16.18)

| Part | Files | Contract / how to reuse |
|---|---|---|
| Page | `public/side-actors.html` (🎥 Shoot & Previs → 🗣️ Side actors, optional) | Add a side actor (name, role, Kokoro voice, look/delivery notes), actor cards with editable fields, lines per actor (scene from the latest script, kind, text, status), 🔊 Listen via `KokoroCtl`, 📋 copy all/actor/line, delete, ✨ Add example actor, SaveStatus autosave. |
| Server | `server.mjs` `defaultSideActors`, `sanitizeSideActors`; `GET/POST /api/side-actors` | `{actors:[{id, name, role, voice, look, lines:[{id, scene, kind, text, status}]}], updatedAt}`; ≤30 actors, ≤60 lines each; server-only store `store.sideActors`; `OPTIONAL_PAGES` includes `side-actors`. |
| Menus / readiness | `nav.js` (`groups` Shoot & Previs, `optionalKeys`, `RELATED`, `HELP`), `server.mjs` (`CLEAN_PAGES`, `PAGE_GROUP`, readiness) | Ⓞ optional badge + skip/use banner; readiness entry never blocks other pages. |

## Screen captures linked to the script (v0.7.98, MASTER_SPEC §16.19)

| Part | Files | Contract / how to reuse |
|---|---|---|
| Page | `public/screencaptures.html` (🎥 Shoot & Previs → 🖥️ Screen captures, optional) | Drop/pick screenshots (PNG/JPEG/WebP/GIF) and screen recordings (MP4/WebM/MOV) with progress; capture cards with preview, editable title/note, script link chips, 🔗 Link to script picker (whole scene or lines, search, Only ticked, Enter), download/delete; filters, tiles, markdown copy, viewer modal and the script line by line with linked captures (red when stale). |
| Server | `server.mjs` `defaultScreencaptures`, `screencapturesReadable`, `screencapturesHeaders`, `screencapturesView`; routes `/api/screencaptures`, `/api/screencaptures/upload`, `/api/screencapture-file` | `{items:[{id, file, ext, type, kind: image|video, size, name, title, note, links:[{scene, line, quote}], createdAt, updatedAt}], updatedAt}` in `store.screencaptures`; files in `DATA_DIR/screencaptures/`; type sniffed (`mediaSniff`), ≤ 200 MB, ≤ 300, free-space guard; links clamped by `mediaSanitizeLinks`; byte-range inline serving with `nosniff` + CSP. |
| Menus / readiness | `nav.js` (`groups` Shoot & Previs, `optionalKeys`, `RELATED`, `HELP`), `server.mjs` (`CLEAN_PAGES`, `PAGE_GROUP`, readiness) | Ⓞ optional badge + skip/use banner; readiness scores linked captures and never blocks. |

## Character & core message pages (v0.7.99, MASTER_SPEC §16.20)

| Part | Files | Contract / how to reuse |
|---|---|---|
| Character page | `public/character.html` (✍️ Plan & Script → 🧑‍💼 Character) | Editable character: name, one-liner, what he does, career roles (add/delete), skills, talking style, signature phrases, on-camera delivery, do/don't, sources (add/delete) and notes; live hero, phrase preview, autosave, SaveStatus verification, copy as markdown. |
| Core message page | `public/core-message.html` (✍️ Plan & Script → ✈️ Core message) | One-sentence message, shortest line, slogan, R.A.I.S.E. acronym, meaning, four moves (add/delete), audience, what it is not, proof, sources (add/delete), notes; live hero and move cards, copy as markdown and copy as script prompt. |
| Server | `server.mjs` `defaultCharacter`, `sanitizeCharacter`, `defaultCoreMessage`, `sanitizeCoreMessage`; `GET/POST /api/character`, `GET/POST /api/core-message` | Clamped server-only state in `store.character` and `store.coreMessage`; sources must be `http(s)`; ≤20 roles/sources, ≤8 moves; activity log entries `character` and `core-message`; no creator data in `localStorage`. |
| Menus / readiness | `nav.js` (`groups` Plan & Script after Why, `RELATED`, `HELP`), `server.mjs` (`CLEAN_PAGES`, `PAGE_GROUP`, readiness) | Readiness scores filled character sections and core-message lines; flow links make `why`–`character`–`core-message`–`script`/`framework` two-way. |
| Honesty | `defaultCharacter()` / `defaultCoreMessage()` | Public CV/LinkedIn/GitHub facts only; no phone, private email or clearance details; sources and `[CONFIRM]`-style verification notes stay visible. |

## Sound & music (v0.7.100, MASTER_SPEC §16.21)

| Part | Files | Contract / how to reuse |
|---|---|---|
| Page | `public/sound.html` (🎥 Shoot & Previs → 🎵 Sound & music, optional) | Tiles, rules, sound library with ▶ Web Audio previews of the `mix-audio.mjs` recipes, items per scene with the cue sentence (red if missing), AI fit ⭐ 1–5, your own ⭐ score, note, ✅ Select to use, filters (kind, fit, selected), 📋 Copy as markdown. |
| Seed | `public/data/sound.json` | `rules[]`, `sounds[{id, kind, emoji, name, desc, source}]`, `items[{id, kind, scene, cue, sound, fit, verdict, why}]`; rewrite per video at G0. |
| State / API | `/api/layouts?kind=sound`, `GET /api/selected` (`sound`) | `{selected:{id:true}, scores:{id:n}, notes:{id:str}}`; selected music and effects with `fit`, `yourScore`, `note`. |

## Sponsors (v0.7.102, MASTER_SPEC §16.22)

| Part | Files | Contract / how to reuse |
|---|---|---|
| Page | `public/sponsors.html` (✍️ Plan & Script → 🤝 Sponsors, optional) | Tiles, topic + audience, rules, candidates by category with AI fit ⭐ 1–5, verdict, scene chip (red if missing), why, read angle, `[CONFIRM]` programme, evidence links, your ⭐ score, note, status pipeline, filters, 📋 Copy as markdown, 🤖 Copy research prompt, ➕ add your own. |
| Seed | `public/data/sponsors.json` | `topic`, `audience`, `researchedAt`, `rules[]`, `categories{}`, `sponsors[{id, name, category, url, fit, verdict, scene, why, angle, evidence[], program}]`; research per video at G0. |
| State / API | `/api/layouts?kind=sponsors` | `{status:{id:stage}, scores:{id:n}, notes:{id:str}, custom:[…]}`; no emails, rates or contracts (public site). |

## Voice clone page & Abstract/Novelty Design Studio (v0.7.103, MASTER_SPEC §16.23)

| Part | Files | Contract / how to reuse |
|---|---|---|
| Voice clone page | `public/voice-clone.html` (🎥 Shoot & Previs → 🗣️ Voice clone), `GET/POST /api/voice-clone` | Optional fix-only audio-gap patch log (`store.voiceClone`: `patches[]`, `notes`), 1,500-char warning, cost estimate, 48 kHz WAV ffmpeg snippet, markdown + edit-log copy; keeps hosted URL and voice ID out of the public repo. |
| Design novelty studio | `public/design.html` (✍️ Plan & Script → 🎨 Design), `GET/POST /api/design` | Abstract creative concept (`bigIdea`, `centralMetaphor`, `emotionalArc`, `patternInterrupts`, `jokePlan`, `surpriseEnding`) + editable `beats[]` (jokes, surprise endings, interrupts, callbacks, metaphors, tone shifts, open loops) alongside live swatches, safe zones, and scene notes. |

## Multi-language subtitles & video dubbing (v0.7.104, MASTER_SPEC §16.24)

| Part | Files | Contract / how to reuse |
|---|---|---|
| Multi-language subtitles | `public/subtitles.html` (🚀 Publish → 🌐 Subtitles), `GET/POST /api/subtitles` | Server-saved YouTube CC matrix (`store.subtitles`: `masterRender`, `glossary`, `tracks[]`, `checks`, `notes`), argument for CC `.srt` vs burned-in translations, Kokoro vs Fish (OpenRouter) role clarity, live `/api/tts/providers`, Studio + Data API v3 publish guide, `.srt` template download, translation prompt copy. |
| Multi-language video (MLA) | `public/multilang.html` (🚀 Publish → 🌍 Multi-lang video, optional), `GET/POST /api/multilang` | Subtitles-first YouTube Multi-Language Audio (MLA) dubbing planner (`store.multilang`: `stemChecks`, `languages[]`, `notes`), 6-stage pipeline, clean-stem checklist, copyable `ffmpeg` `atempo` & `-14 LUFS` commands, live Fish OpenRouter `/api/tts/test`, time-fit dubbing prompt. |

## Scene QR codes & links (v0.7.105, MASTER_SPEC §16.25)

| Part | Files | Contract / how to reuse |
|---|---|---|
| Pure-JS QR encoder | `public/assets/qr.js` (`window.DuetQR`) | Zero-dependency QR Code Model 2 generator (Byte mode, v1–v10, ECC M, 4-module quiet zone): `encode(text)`, `toSvg(text, opts)`, `downloadSvg(...)`, `downloadPng(...)`. |
| Scene QR codes page | `public/qrcodes.html` (🎥 Shoot & Previs → 📱 QR codes), `GET/POST /api/qrcodes` | Live scene coverage strip from `/api/scripts?doc=ours`, per-scene QR cards with SVG/PNG downloads, optional UTM tags, 16:9 safe-zone diagram (`y < 0.81`), scan-test checklist, markdown & overlay prompt export (`store.qrcodes`). |

## Co-Producer panel + persistent E2B sandbox (v0.7.56, Fly cloud mode v0.7.60, MASTER_SPEC §29)

| Part | Files | Contract / how to reuse |
|---|---|---|
| Right-hand panel | `public/assets/coproducer.js`, `public/assets/coproducer.css` (injected by `nav.js` on every page) | Collapsible **🤝 Co-Producer** panel with Stage · Chat · Files · Runs · Learn. Probes `/api/co-producer/state`; removes itself when the API returns `localOnly` (Fly without a token); on `401` shows **token required** and prompts for the token (kept in `sessionStorage` `dp_cp_token`). Open state in `localStorage` `dp_cp_open`. `window.CoProducer.open(tab)` / `.close()` / `.setTab()` is the public hook for page CTAs. Footer shows `Fly · E2B …` when `config.cloud` is true. |
| Setup & tests page | `public/coproducer.html` (Setup & Reference → 🤝 Co-Producer setup & tests), `cpSetup()` in `server.mjs` | Shows safe config (env booleans + vault secret names, runtime, `fileMode`), required/optional/agent checks, missing parts with copyable fixes, and live tests (state, chat `{test:true}`, sandbox status, sandbox exec + `fde-verify`, file read). On Fly with `COPRODUCER_TOKEN`, a token card (retrieve `coproducer-token` from Key Vault) unlocks the cloud page and tests; without it, shows the local-only banner, static requirements and clickable `http://localhost:8080/coproducer` / `http://localhost:8091/coproducer` links with the local start command. `GET /api/co-producer/state` returns `config`, `checks`, `missing`, `setupSummary`. |
| Server helpers + routes | `server.mjs` (`defaultCoproducer`, `coProducerAllowed`/`coProducerGate`, `cpSafePath`, `cpListDir`, `cpReadFile`, `cpWriteFile`, `cpDeleteFile`, `cpE2B*`, `cpFilesList/Read/Write/Delete`, `cpSandboxStatus`, `cpCreateSandbox`, `cpSandboxAction`, `cpExec`, `cpReply`, `cpState`, `/api/co-producer/*`) | Local loopback by default; `COPRODUCER_TOKEN` enables token access (`x-coproducer-token` or `Authorization: Bearer`) and is required on Fly. File CRUD clamps to `ROOT`, blocks `.git`, `node_modules`, `.fly`, root `data/`, `.env*`, `*.pem`, `*.key`, `*.p12`, `*.log` (`public/data/*` allowed), caps 512 KB, rejects binaries, requires `confirm:true` to overwrite/delete. On Fly (`FLY_APP_NAME` set) file CRUD runs inside the E2B sandbox repo `/home/user/forward-deployed-engineer` via Python/`e2b sandbox exec`; locally it uses the Mac workspace. Store keeps chat (80), jobs (40), learn answers and sandbox ID. |
| Learn tracks | `CP_SUBJECT_CHECKPOINTS` + `CP_STAGE_CHECKPOINTS` in `server.mjs`; Learn tab in `coproducer.js` | Three **subject** checkpoints (Forward Deployed Engineer) and three **production** checkpoints per stage. IDs `subject:<stage>:<i>` / `<stage>:<i>`, `track: 'subject'|'production'`. Filter **All · 🎯 Subject · 🎬 Video production** in `localStorage` `dp_cp_learn_track`; answers save through `/api/co-producer/learn`. Chat system prompt and local fallback teach/offer both tracks. |
| Fly runtime | `Dockerfile`, `fly.toml` | Fly image is `node:22-bookworm-slim` + `npm install -g @e2b/cli@2.23.0` (E2B CLI needs Node >= 22.19 and GNU `env -S`); `fly.toml` sets **512 MB** memory so the E2B CLI child process does not OOM the 256 MB VM; coding agents live in the E2B template. Fly secrets: `E2B_API_KEY`, `DEEPINFRA_API_KEY`, `CLAUDE_CODE_OAUTH_TOKEN`, `OPENAI_API_KEY`, `GEMINI_API_KEY`, `KILO_API_KEY`, `GH_TOKEN`, `COPRODUCER_TOKEN` (Key Vault `coproducer-token`). Never bake secrets into the image/repo. |
| E2B template | `e2b/e2b.Dockerfile` → `fde-coproducer` | Build: `e2b template create fde-coproducer -p . -d e2b/e2b.Dockerfile --cpu-count 2 --memory-mb 4096`. Debian 12 + Node 22 + Python/Pillow + ffmpeg + gh + jq + rg + bubblewrap + Claude Code + Codex + Kilo Code + Antigravity + public repo clone + `fde-bootstrap`/`fde-verify`. No secrets baked in. Pause-on-timeout + auto-resume; snapshots as fallback. |
| Local env | `tools/coproducer/env.sh` | `source tools/coproducer/env.sh --check` reads Key Vault `dp-kv-deliverypilot` secrets into the shell only (never prints values): `E2B_API_KEY`, `DEEPINFRA_API_KEY`, `CLAUDE_CODE_OAUTH_TOKEN`, `OPENAI_API_KEY` → `CODEX_API_KEY`, `GEMINI_API_KEY`, `KILO_API_KEY`, `GH_TOKEN`. Prefers the OAuth token over the placeholder `ANTHROPIC-API-KEY`. |
| Sandbox bootstrap & verify | `tools/coproducer/bootstrap.sh` (`fde-bootstrap`), `tools/coproducer/verify.sh` (`fde-verify`) | Bootstrap pulls the repo and writes env-referencing configs: `~/.config/kilo/kilo.json` (`model: deepinfra/deepseek-ai/DeepSeek-V4.1-Flash-1214`, `provider.deepinfra.options.apiKey: "{env:DEEPINFRA_API_KEY}"`), Codex `~/.codex/config.toml`, Claude onboarding skip (`~/.claude.json`). Verify prints tool versions and key presence only. |
| Agent keys | `CP_SECRET_ENVS` + `cpExec` in `server.mjs` | `e2b sandbox create -e` does not persist into `exec`; `cpExec` injects keys per `e2b sandbox exec -e KEY=VALUE` and `cpRedact()` removes them from outputs/errors. Kilo (DeepInfra) and Codex (`CODEX_API_KEY`) verified with real prompts; Claude Code uses `CLAUDE_CODE_OAUTH_TOKEN`; Antigravity CLI is OAuth-only (`agy login --no-browser` once in the sandbox). |
| Doctor & evals | `tools/setup/doctor.sh` (`agents` group), `spec/evals/prereqs/cases.json` | Checks `e2b`, `claude`, `codex`, `kilo`, `agy` as optional warnings with exact install commands and `E2B_API_KEY` presence; eval cases assert missing tools get fixes and keys never leak. |

### Page slideshow (§16.26)

Review internal menu pages in /slideshow (public/slideshow.html). Scroll at 24 px/s and hold six seconds at the end. Pause on input or F. Opt-in Chrome speech recognition in Turkish opens the embedded page’s DuetFeedback.composer on “Geri bildirim ver”. Loop pages and dictate into the focused feedback field until stopped or closed. Require explicit resume. Only the existing form saves feedback.

## Master asset review page (v0.1.59, MASTER_SPEC §16.27)

| Part | Files | Contract / how to reuse |
|---|---|---|
| Page | `public/master-assets.html` (▶️ Video & Review → 🎬 Master asset review) | Client-side master timeline review: integrated `<video>` (`#master-player`, `./sources/master.mp4` or a local file picker), clickable master times that seek to `masterStartSeconds`, four-column table (Master time · What you see · Local source · Keep / cut feedback), asset filters (All assets, Opening, OBS screen and audio, Sony ZV-1, Animated diagram, With feedback, Needs review), prefilled feedback + editable global edit directives, counts and prompt export. |
| Drafts | `localStorage` keys `master-assets:feedback:v1:<segment id>`, `master-assets:global-rules:v1`, `master-assets:include-global:v1` | Save on `input`/`change`, store an empty string when a prefilled note is cleared, and wrap every `getItem`/`setItem` in `try/catch`; when storage is blocked, keep drafts for the tab and show the warning in `#feedback-status`. |
| Export | `#copy-feedback`, `#prompt-preview`, `#feedback-status` | Collect all rows with non-empty feedback (including hidden rows, excluding `Keep or cut?`), prepend the master-time/OBS-audio caveat and optional global rules, copy with `navigator.clipboard.writeText`, fall back to selecting the readonly preview, and show a brief copied state. |
| Registration | `server.mjs` (`CLEAN_PAGES`, `PAGE_GROUP`, `pageReadiness`), `public/assets/nav.js` (`video` group, `RELATED`, `HELP`) | No API or server store; the page is client-side only. Source links use `./sources/<filename>` and `target="_blank"`; missing local files keep the table layout intact. |
