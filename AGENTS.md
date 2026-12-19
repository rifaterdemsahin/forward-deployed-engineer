# AGENTS.md

Instructions for AI coding agents (Claude Code, Codex, Cursor and others) working in this repo. Humans: start with [`README.md`](README.md).

## What this project is

The production workspace for a **Forward Deployed Engineer** release-breakdown video, built from the source transcript of <https://www.youtube.com/watch?v=3fHMwRqD8Mo>. It's a static site plus a small JSON API, served by `server.mjs`, and deployed to Fly.io at <https://forward-deployed-engineer.fly.dev>. The pages cover script, storyboard, previs, render and review. The video itself is a HyperFrames composition in `public/video/`; the scripts live in `spec/skills/claude-duet-video/example/`.

The source of truth for production rules is [`spec/MASTER_SPEC.md`](spec/MASTER_SPEC.md). The operating procedure is [`spec/skills/claude-duet-video/SKILL.md`](spec/skills/claude-duet-video/SKILL.md).

## Project facts (lesson L01, L23: fill these in at gate G0 of every new video)

| Fact | This video |
|---|---|
| Deploy target | Fly.io app `forward-deployed-engineer` (region `fra`, volume `dp_data`). Never Azure App Service. |
| Google Ads account | `info@deliverypilot.net` (Delivery Pilot GBP Expert-mode account; store raw email only in runtime `alertEmail`, never in `public/`). |
| Tokens | Azure Key Vault `dp-kv-deliverypilot` (`FLY-API-TOKEN`, `FAL-API-KEY`), read with the `az` login on the creator's MacBook Pro. Never ask for a key in chat. |
| Repo on the Mac | `~/projects/december-2026-video-1-long` |
| Deploys | **Every merge to `main` deploys** through GitHub Actions (`.github/workflows/fly-deploy.yml`, repo secret `FLY_API_TOKEN`). Don't run `fly deploy` by hand unless Actions is down; then `caffeinate -i fly deploy -a forward-deployed-engineer` on the Mac (L03). |
| Runs only on the Mac | Live-store writes, fal.ai, Canva media, Reverse Response, and the Co-Producer panel + E2B sandbox control (Fly returns 403 `localOnly`). |
| Standing rules | Every round: update the spec → commit → push → merge (that deploys; check the Actions run) → open `/review` (or the changed page). When the script changes, update every dependent place until `/dependencies` is green. |

## Commands

```bash
npm start                         # serve on :8080 (PORT=8091 npm start to change)
npm run check                     # must pass before every commit (templates drift check + prereq evals)
npm run doctor                    # machine prerequisites: what is missing and the exact fix (installs nothing)
npm run evals                     # doctor evals on fake machines (spec/evals/prereqs)
npm run templates:update          # capture the workspace into spec/templates after any change
npm run templates:test            # scaffold a throwaway video and validate it (after kit changes)
npm run new-video -- <dir> --title "…"   # create a new video workspace
npm run spec:snapshot -- --label final   # freeze spec/ into spec-releases/ when a video is final
curl -s localhost:8080/healthz    # {"ok":true,"version":"…"}
curl -s localhost:8080/api/prereq-status   # Docker + Kokoro readiness
bash tools/kokoro/start.sh        # Docker Desktop/Colima + Kokoro TTS on :8880
source tools/coproducer/env.sh --check   # load Co-Producer/E2B/agent keys from Key Vault into this shell (values hidden)
e2b template create fde-coproducer -p . -d e2b/e2b.Dockerfile --cpu-count 2 --memory-mb 4096   # rebuild after e2b/ or tools/coproducer changes
npm run build:video               # legacy VO → line-art → audio mix (the v4 draft uses tools/render/draft-render.mjs)
node tools/render/draft-render.mjs initial-format-vN   # manifest + Kokoro VO draft render → renders/<id>.mp4 + json + captions
# deploy = merge to main (GitHub Actions, .github/workflows/fly-deploy.yml); fallback on the Mac: caffeinate -i fly deploy -a forward-deployed-engineer
node tools/spec/lessons.mjs write # regenerate spec/LESSONS.md after editing public/data/lessons.json
```

## Architecture rules

- **Zero dependencies.** `server.mjs` uses only Node built-ins (`node:http`, `node:fs`, …). Don't add npm packages, frameworks or bundlers without asking.
- **One page = one file.** A new page is `public/<name>.html`. Register it in `CLEAN_PAGES` in `server.mjs` (for the `/<name>` route) and in `public/assets/nav.js` `groups` (for the menu: it appears in both the top bar and the left side menu). Research pages (research, questions, notes, framework, competitor, inspiration) go in the 🔎 Research group. Copy the head, `<div id="nav">` and footer pattern from an existing page.
- **Version stamping.** Write `{{APP_VERSION}}` in HTML for the meta tag and `?v=` asset links. The server replaces it from `package.json`. Never hard-code a version.
- **Styling.** Use the classes in `public/assets/site.css` (`card`, `grid cols-3`, `btn`, `pill green|gold`, `stat`, `toolbar`) and the palette in MASTER_SPEC §2. No inline colour values that duplicate the palette.
- **APIs.** Add routes in the router in `server.mjs`, return through `send(res, status, json)`, validate and clamp all input (see `sanitizeScenes`). Persist metadata only through `readStore` / `writeStore` under `DATA_DIR`; large binaries (the Canva PDF at `DATA_DIR/canva/source.pdf`) sit beside the store under `DATA_DIR`, with their name/size/date recorded in the store.
- **Local-only services.** Docker, Kokoro (`:8880`), Ollama and mflux exist only on the developer's Mac. Checks against them must time out quickly and fail soft. They will fail on Fly.io, and that's expected. The Co-Producer panel and E2B sandbox control are local-only too: `/api/co-producer/*` returns 403 `localOnly` on Fly unless `COPRODUCER_TOKEN` is set, and the panel removes itself on that response.

## Keep the kanban in sync (spec §27)

Every change you ship updates [`public/data/kanban.json`](public/data/kanban.json) in the same PR: move the cards it finishes to `done` (or `doing` if it is only started), add a card for any leftover it creates, and add the PR number to `prs`. The board on `/kanban` merges the file on every load, forward-only, so the creator sees what is done and what is left without moving cards by hand. Never mark an `owner: "erdem"` card done (shot approval, Review PDF sign-off, uploads, consent) until the creator has done it.

## Keep the spec alive

Every feature the user asks for gets written back into [`spec/MASTER_SPEC.md`](spec/MASTER_SPEC.md) as a **reusable** pattern, following §11 (Spec iteration protocol), and logged in `spec/CHANGELOG.md`. Follow §10 (Definition of done) for every change. Reusable building blocks so far:

- `/api/prereq-status` + `/kokoro` stages for local service readiness and notifications (spec §8).
- **Machine doctor (spec §8.1):** a new tool the pipeline needs gets a check in `tools/setup/doctor.sh` (group, exact fix, never print secrets, never install) and an eval case in `spec/evals/prereqs/cases.json`; `npm run check` runs the evals.
- **Manifest draft render (spec §4, §6):** `node tools/render/draft-render.mjs [id]` renders the current `public/previs/manifest.json` with Kokoro VO + word timings and the generated previs mood boards. It screenshots one 1920×1080 slide per caption beat with headless Chrome (captions are drawn in the slide, so it works without libass), writes `renders/<id>.mp4`, `<id>.json`, `<id>.captions.json` and `<id>.progress.json`, then run `extract-frames.mjs <id> --script spec/skills/claude-duet-video/example/script-ours.json`. Never overwrite a reviewed render; use the next `initial-format-vN`. Set `CHROME=` if Chrome is not in the default paths. Record generated images/TTS in `public/data/generations.json` so `/generations` and `/cost` include them. Update `PROMPTS`/`FEELING` in `previs.py` and run `--manifest-only` whenever the script changes.
- **Co-Producer panel + persistent E2B sandbox (spec §29):** `public/assets/coproducer.js` + `coproducer.css` (loaded by `nav.js` on every page; right-hand collapsible Stage · Chat · Files · Runs · Learn) talk to `/api/co-producer/*` in `server.mjs`. The Setup & Reference page `/coproducer` (`public/coproducer.html`) shows the safe configuration (env set/not set + vault names), missing parts with copyable fixes, and live tests; `window.CoProducer.open(tab)` opens the panel from any page, and `GET /api/co-producer/state` carries `config`/`checks`/`missing`/`setupSummary` from `cpSetup()`. Chat tests send `{test:true}` to skip history and return a clean `OK` provider check. Local-only by default (Fly returns 403 `localOnly` unless `COPRODUCER_TOKEN` is set); file CRUD clamps to `ROOT`, blocks `.git`, root `data/`, `.env*`, keys and logs, caps 512 KB, and asks before overwrite/delete (`confirm:true`). Chat uses DeepSeek over DeepInfra (`DEEPINFRA_API_KEY`), with a deterministic local fallback. `e2b/e2b.Dockerfile` builds the `fde-coproducer` template (Node 22, Python, ffmpeg, gh, jq, rg, bubblewrap, Claude Code, Codex, Kilo Code, Antigravity, public repo snapshot); `tools/coproducer/env.sh` reads keys from Key Vault into the shell only, `bootstrap.sh` (`fde-bootstrap`) pulls the repo and writes env-referencing agent configs, and `verify.sh` (`fde-verify`) checks versions and key presence. Keys are injected per `e2b sandbox exec -e` (create-time `-e` does not persist) and redacted from errors. Antigravity CLI is OAuth-only (`agy login --no-browser` once in the sandbox).
- **Templates (spec §15):** never hand-edit `spec/templates/workspace/` or `manifest.json`; change the live workspace and run `npm run templates:update`. Generic starter files live in `spec/templates/starter/`. New pages start from `spec/templates/starter/public/_blank.html`. If you add a name, place or other story-specific word, add it to `review` in `spec/templates/tokens.json`.
- Local ↔ Fly.io sync (`syncDoc`, `mergeVersions`, `/api/sync`, spec §13): never write versions straight into `data/scripts.json`. Go through the API so they sync. When testing, use `SYNC_URL=off` and a temp `DATA_DIR` so test versions don't reach the live site.
- `/api/workflow` + `public/assets/bell.js` for the stage tracker and reminders on every page (spec §12).
- `public/assets/save-status.js` for animated, verified saves and quiet autosave with one rolling version (spec §9). Use it on any page that POSTs data.
- **Review guide images (spec §6):** `/review` notes accept pick/drop/paste screenshots, compressed client-side (`compressImage`) and stored with the note in `localStorage`; thumbnails open a shared lightbox. Reuse that pair for any local-only attachment UI.
- **Storyboard frames (spec §6):** after every render run `node tools/kokoro/word-timings.mjs` (if the VO changed) then `node tools/hyperframes/extract-frames.mjs <version> --script …` `node tools/hyperframes/build-captions.mjs <version>` and `node tools/hyperframes/build-animation-plan.mjs <version>` (animation descriptions + motion live in `spec/animation/plan.json`; never hand-edit `public/data/animation-plan.json`) (draft ids like `initial-format-v1` work) and commit `public/video/frames/`; draft frames are sentence-level with a `shot` block from `public/data/shotlist.json` + the previs manifest, and `/frames` reads `index.json`, so a skipped run leaves the page empty. Manual frames added on `/frames` live under `DATA_DIR/frames/<render>/` via `/api/frames` and merge in at render time; the dialog can capture the render, upload a still, or pick a shot-list reference (`/storyboard/refs/manifest.json`), and never edits `frames.json`. Each row also carries the animation X-sheet keyframe (exposure/layer/keyframe/action/tween) saved through `/api/animation`; OpenToonz consumes the CSV/JSON/`/api/animation/xsheet` handoff described in `spec/OPENTOONZ_MCP.md` (no OpenToonz app or MCP runs on this server). `GET /api/frames.pdf?render=` exports the same rows as a storyboard PDF (cover + one page per frame) through `buildStoryboardPdf`. X-sheet cells come only from `public/assets/xsheet-plan.mjs` (`cellPlan`, shared with the server; cells start where lines start). The 🎞️ animatic (`public/assets/animatic.js`) previews cells with tweens, sound and captions; captions follow the §2 rules through `tools/hyperframes/caption-cues.mjs`. A connector between building nodes is a build `link` (from `link()` in the slide script), never a line painted on the slide. Every on-screen word in the plan starts with an emoji (show, not tell); presenter cards, infographics and the outro come from `python3 tools/render/make-cards.py` (run before the draft render); footage is a `clip` move. A new fx type must be added in four places: `animatic.js` (buildFx/drawFx/motionSvg/FX_WORD), `sanitizeMotion` in `server.mjs`, and the `FX` set (plus pass-through keys) in `build-animation-plan.mjs`. `/render` shows the status of every render and a live bar while a capture runs (`GET /api/renders`, `<id>-animated.progress.json`); add new pipeline steps to its `STEPS`. Animated video: after `build-animation-plan.mjs`, run a local server on 8091 (`SYNC_URL=off`, temp `DATA_DIR`) and `node tools/render/capture-animatic.mjs <render>` → `<render>-animated.mp4`; components build in from `plan.json` `builds` (needs the plates `extract-frames.mjs` copies); then `node tools/render/mix-audio.mjs <render>` (music ducked 20 dB under the voice + sound effects, −14 LUFS; never mix a mix), keep the camera `wide` and the caption band (y > 0.81) clear, then watch the whole animated render (a frame every 2 s + sound) and rewrite `public/data/critique.json` for `/critic`, including timed `recommendations` (shown in the editable prompt box). Slides: `python3 tools/render/make-clean-assets.py` (writes `clean/regions.json`; merge into `spec/animation/plan.json` regions). AI art for slides must stay text-free (`node tools/fal/scene-art.mjs --dry-run` first). Draft renders: `SCRIPT_URL=… HIDE_CAP=1 OUT_NAME=<id>.mp4 OUT_JSON=<id>.json python3 tools/render/initial-format-render.py`.
- **Canva direction board (spec §16):** `/canva` imports the Canva PDF to `DATA_DIR/canva/source.pdf`, keeps notes + per-scene direction in the store, and exports a text-only PDF through `buildDirectionPdf`. `GET/POST /api/canva/stage-deck` builds (and can place) a 16:9 stage deck through `buildStageDeckPdf`, embedding the extracted frames and the animated-subtitle treatment + 5-word cue script. Reuse the four `/api/canva` routes for any external-deck handoff.
- **Menu favorites (spec §16):** ☆/⭐ toggles on every nav item save `favorites` through `/api/menu`; `nav.js` paints the **⭐ Favorites** group (default `frames`). Order-only menu saves keep favorites. **A render starting pins `/render`** (spec §6): any new render process writes `<id>.progress.json` and calls `POST /api/menu/favorite {key:'render'}` on `SYNC_URL` (fail-soft; `SYNC_URL=off` in tests).
- **Vertical Short + 🚀 Publish menu (spec §5, §6.1, §6.6):** after the final render, write `spec/shorts/<id>.json` and run `node tools/render/make-short.mjs spec/shorts/<id>.json` (≤60 s, word-snapped, 1080×1920, `layout: "cards"`: hook first, only voice-over items, no header, no face, CTA on the end card) → `public/video/shorts/` with a 1080×1920 `<id>-thumb.png` cover from the plan's `thumbnail` (`--thumb-only` rebuilds just the cover), shown on `/short`. Before making any main video or Short Public, prepare its community-linked pinned comment on `/pinned-comment` (`🚀 Publish`, `/api/pinned-comment`), apply the Short's vertical thumbnail + curiosity description (`videos.update` + `thumbnails.set`), run `tools/youtube/pinned-comment.mjs`, and pass G3 checkpoints `g3-short-packaging` and `g3-pinned-comment`. Publish-related pages (`/videos`, `/short`, `/pinned-comment`) live in the `publish` nav group; add new upload/distribution pages there.
- **YouTube ads at minimum spend (spec §6.2):** `/ads` (🚀 Publish) plans a capped cold-audience test (≈$5, £3.90 in the GBP account, own audience excluded) and generates the Google Ads spend guard (`/api/ads/guard.js`, pause-only). The workspace never calls Google or spends. Launch readiness is one shared card, `public/assets/ads-status.js` (`/api/ads/status`, manual ticks via `/api/ads/prereqs`), on `/ads` and `/prerequisites`; a new launch step goes in `ADS_MANUAL` or `adsStatus()`. The ad is made and launched through Claude in Chrome per `spec/ads/RUNBOOK.md` (page: `/ads-runbook`) and recorded in `public/data/ads-launch.json` (screenshots in `public/ads/shots/<launch>/`, no emails, card digits or account IDs). Claude clicks **Create campaign** only after the owner's yes for the exact cap and dates.
- **Retro (spec §6.3):** after the ad's end date, `/retro` (`/api/retro`, store `retro`) records typed-in performance, paid-vs-organic retention, the 50× multiple, guided answers, tagged learnings and a verdict; move ⭐ learnings into MASTER_SPEC, then score `/why` actual and snapshot the spec.
- **Export PDF (spec §5.1):** every page gets 📄 Export PDF from `nav.js` (print dialog → Save as PDF, light theme from `site.css` `@media print`). New fixed overlays are hidden automatically; a page that needs a special print layout adds its own `@media print` rules.
- **Cost ledger (spec §18.1):** `/cost` splits cost into 📣 ads (live from `/api/ads`), ⏳ time, 🎨 AI generation, 🤖 AI subscriptions and 🏗️ infrastructure through `/api/cost`. When you run a paid API, add or update its 🎨 line; never invent a price (leave 0 + `[CONFIRM]`).
- **Frames first (spec §6):** after every render, review `/frames?v=<render>` before the MP4 on `/review`, and link both in that order.
- **Prompter (spec §5.3):** `/prompter` (Previs & B-roll menu) always reads the latest `/api/scripts?doc=ours` version; never paste a copy of the script into it.
- **ElevenLabs voice-over (spec §5.3):** `tools/fal/elevenlabs-vo.mjs` only, `--dry-run` first ($2 cap), key from the environment (Key Vault `FAL-API-KEY`), runs on the Mac; commit `public/video/assets/audio/elevenlabs/` and add the spend on `/cost`.
- **Dependency diagram (spec §5.4):** connection feedback goes through `/api/page-feedback` with `section: 'connection: <from> → <to>'`; a new consumer of the script = node + `POS`/`STEREO` + edges.
- **Studio & Production (spec §5.5, §5.6):** `/studio` wraps the creator's planner (`public/assets/studio-planner.html` in an iframe; change it only on the creator's request, keep `ROOM_W`/`ROOM_H`, `CAMERA_NAME` and `migrateLayout` in step); `/production` state goes through `/api/production` only.
- **Page visibility (spec §5):** hide pages through `/menu` (`/api/menu {hidden}`), never by deleting them from `nav.js`; `/menu` can't be hidden.
- **Script changes (spec §5.4):** when the script or prompter text changes, update every place it feeds in the §5.4 order (screenplay → delivery cues in `spec/render/emotions.json` → seed JSON → live script → voice-over → new render → frames → sign-off) until `/dependencies` is all green, then mark the feedback done.
- **Media modal (spec §5.2):** load `/assets/media-modal.js` after `nav.js` on any page with images or videos; links to media open in a popup, never a new tab.
- **Frames card (spec §6):** left = still + X-sheet panel; right = line, feedback, then the START/MID/END strip. Keep both columns free of dead space.
- **Online gate (spec §6, §6.4, §25):** never upload, post or publish a render until `GET /api/review-signoff` shows the creator confirmed its Review PDF (button on `/checkpoints` or `/frames`); never press that button yourself. Keep packaging (`spec/render/packaging.json`, `tools/render/build-thumbnail.mjs`, `/videos`, `/api/publish`) curiosity-driven (thumbnail + title ≤70 chars + top-2 description lines open a gap without spoiling the answer or using `[CONFIRM]` stats), and archive releases to Azure Storage (`POST /api/azure/backup`, `tools/azure/save-release.mjs` → `public/data/azure-release.json`) from `/checkpoints`.
- **Shot gate (spec §6):** new or generated shots land in `/frames` first (`status:'proposed'` in `shotlist.json`, or a frames-candidate render); they get a beat and the render becomes `(current)` on `/review` only after the creator approves the frames.
- **Generated shots (spec §6):** Canva `generate-image` first, fal.ai (`fal-ai/flux/dev`) only if Canva can't; fal key only from Key Vault `FAL-API-KEY`, never in files, commits or replies; save to `public/video/assets/generated/` + `manifest.json`; no real likeness, no logos; label the generator.
- **Platform screenshots (spec §6):** capture real screens in the creator's signed-in Chrome (Claude in Chrome, never type passwords), crop to the subject, save to `public/video/assets/broll/screens/`, add `{scene,id,title,desc,img,source,captured}` to `public/data/shotlist.json` `broll`.
- **Menus and flow bar (spec §5.7):** a new page goes into the group where it is used in production, ranked by use. If it sits on the production path or next to another page, add it to `FLOW` or `RELATED` in `nav.js` (links are made two-way there). Never hand-add a one-way "see also" link instead.
- **Voice clone (spec §23): for fixes only.** Unrecorded or unusable lines are re-recorded first. Otherwise they are cloned in the creator's own voice with github.com/rifaterdemsahin/voice-clone (Mac `http://localhost:30089/`, or its Fly deploy), converted from MP3 to the master's 48 kHz WAV, spliced in, and listed in the edit log and on `/cost`. Never voice a whole video, script, ad or Short with it. Keep its live address and voice ID out of this public repo while its endpoints have no key.
- **Producer UX & business state (spec §16.10):** every page that keeps creator notes/ticks saves on the server through `readStore()`/`writeStore()` — `research`, `inspiration`, `delivery`, `scriptNotes`, `previs`, `avatar`, `layouts` (`studio|storyboard|format|ads-runbook`), `iteration`, `okr.progress`, `shotlistRefs`. Shared assets: `public/assets/business-health.js` (`/api/business-health` on `/` and `/workflow`), `public/assets/launch-readiness.js` (`/api/launch-readiness` on `/videos`, `/short`, `/pinned-comment`), `public/assets/delivery-format.js` (`/api/delivery` on `/script`, `/strategy`, `/okr`), `public/assets/iteration-queue.js` (`/api/iteration` on `/review`, `/recommendations`, `/critic`) and `public/assets/markdown.js` (local markdown, no CDN). `GET /api/readiness` feeds live menu/Critic badges; `GET /api/sanity` feeds `/sanity`; `/menu` keeps Producer Controls vs Setup & Reference and persists cross-group moves. Keep `public/data/competitor-reference.json` and `competitor2-reference.json` local; never reintroduce old template repo fetches.
- **Spec updates (spec §26):** every version in `spec/CHANGELOG.md` gets an entry in `public/data/spec-updates.json` with `change`, `why` and `trigger` in the same PR (shown on `/spec-updates`); `npm run check` fails without it.
- **Spec coverage (spec §24):** `npm run check` fails if a page, API, tool, workflow, asset, data file or spec doc is not named in MASTER_SPEC, AGENTS.md or REUSABLE_PATTERNS.md. Write the pattern; never weaken the check.
- **Where work runs (spec §22) and A-roll (spec §23):** plan each step's machine at G0; raw footage work is delegated to a local agent with the §23 prompt and its defaults.
- **Checkpoints & lessons (spec §21):** `/checkpoints` holds the four gates (G0 before script, G1 before shoot, G2 after shoot, G3 before online); `/lessons` holds the register (`public/data/lessons.json`) and the issue inbox. Shoot-day location stays generic ("Home studio"): the site is public. When a request fixes something a default, gate or rule could have prevented, add a lesson (or an inbox item through `/api/lessons`) in the same PR, with the file that enforces it in `enforcedIn`; then `node tools/spec/lessons.mjs write`. `npm run check` fails if `spec/LESSONS.md` is stale or a lesson names a missing file. Never mark a lesson `prevented` on the strength of a note.
- **What to shoot (spec §16.4):** the topic of a new video is decided first with <https://reverse-response-marketing.fly.dev/> (🔎 Research menu, external link); record the choice in `/why` and `/strategy` before scripting.
- **Notes page (spec §16.3):** `/notes` (🔎 Research) lists the creator's working docs: files in `public/notes/`, entries in `public/data/notes.json` (`file, title, added, bytes, tags, note, usedIn`). Add a doc by copying it there and adding its entry; never put private docs there (no login).
- **Emojis page (spec §16.2):** `/emojis` (✍️ Plan & Script, after 🎨 Design) keeps one concept = one emoji: dictionary through `/api/emojis`, usage and clashes computed from `spec/animation/plan.json`, the script and the menu. When you add on-screen labels, use the dictionary emoji.
- **Questions page (spec §16.1):** `/questions` (🔎 Research) = questions · infographics · script in three columns; questions persist through `/api/questions`; starters and infographics are computed from the live script in the browser, never stored. Keep it model-free: the 🤖 prompt is copied, answers are pasted back.
- **Why page & final spec snapshot (spec §18):** every video has `/why` (rationale + weighted planned/actual score through `/api/why`; seeds in `defaultWhy()`). **When a video is final, run `npm run spec:snapshot -- --label final`** (`tools/spec/snapshot.mjs`) so `spec-releases/<app>-v<version>-final/` freezes the exact kit, then commit → push → deploy. Never edit a snapshot; change the live `spec/`.
- **Portable index (spec §11):** when you add a page, API, asset or tool, add it to [`spec/REUSABLE_PATTERNS.md`](spec/REUSABLE_PATTERNS.md) (files, contract, reuse steps) and re-run `npm run templates:update` so the kit carries the code.
- **Selection feedback (spec §16):** `public/assets/feedback.js` turns text selections into annotations saved to `/api/page-feedback`; the 💬 dock and `/feedback` hub collect open items into one markdown prompt (`window.DuetFeedback.formatPrompt`). Every page inherits it from `nav.js`; keep selection UI out of inputs, nav, footers and other overlays unless a field opts in with `data-feedback="Label"` (section from `data-fb-section`), as the `/frames` animation description, motion spec, move list and the animatic description do.

## Keep the workflow current

`/workflow` and the 🔔 bell tell the user where the video is and what to do next. Keep them true:

- When your change finishes or advances a stage task, update it: `curl -X POST localhost:8080/api/workflow -H 'content-type: application/json' -d '{"task":{"stage":"script","id":"consent","done":true}}'`. Use `{"current":"previs"}` to move stage and `{"note":"…"}` to say what's happening.
- New stages, tasks or live checks go in `spec/workflow.json`. Live checks go in `workflowChecks()` in `server.mjs` (spec §12). Never store progress in the spec file.
- After every change, work through `afterEveryChange` in `spec/workflow.json`: spec → CHANGELOG + version → **this file (AGENTS.md)** if rules or building blocks changed → workflow → commit, push, deploy.

## Content and honesty rules

- Every claim in the script traces to the source transcript, Anthropic's docs, or a recording you made. Prices, plans, country counts and dates are re-verified on publish day. Leave `[CONFIRM]` / `[PROOF]` tags in place rather than inventing facts, numbers or results.
- Borrow the reference video's **structure** only, never its lines, numbers, prices or personal results.
- Video format: 1920×1080, 30 fps, animated subtitles of 8–12 words per beat (MASTER_SPEC §2).

## HyperFrames

Before editing anything in `public/video/`, read [`public/video/AGENTS.md`](public/video/AGENTS.md) and load the `/hyperframes` skill. Build scripts live in `tools/hyperframes/`. Renders go to `public/video/renders/`.

## Secrets and safety

- Secrets come from the environment only (`DEEPINFRA_API_KEY` and others). Never write them to files, logs, commits or page source.
- `.env*`, `data/`, `research/`, `.fly/` and `*.log` are git-ignored. Keep it that way.
- Paid APIs: run `previs.py --dry-run` first and respect the $2.00 cost cap.
- Don't destroy Fly volumes or force-push unless the user asks.

## Workflow

1. Read the relevant spec section and the page you're changing before editing.
2. Make the smallest change that does the job, matching the existing style.
3. Run `npm run check` and load the page in a browser (`open -a "Google Chrome" http://localhost:8080/<page>`). If you changed an API, curl it.
4. For user-visible changes, bump `version` in `package.json` (semver), add an entry at the top of `spec/CHANGELOG.md` (then `node tools/changes/sync-changes.mjs` for `/changes`), update `spec/MASTER_SPEC.md`, update this file if rules changed, and update the workflow state.
5. **Always finish with commit → push → deploy:** commit with a short imperative subject and a body that explains why, `git push origin main`, then `fly deploy -a forward-deployed-engineer` and confirm `https://forward-deployed-engineer.fly.dev/healthz` returns `ok`.

## Where things are

| Need | Look in |
|---|---|
| Routes, APIs, store | `server.mjs` |
| Menu and page groups | `public/assets/nav.js` |
| Seed scripts | `spec/skills/claude-duet-video/example/script-*.json` |
| Previs frames and prompts | `spec/skills/claude-duet-video/src/previs.py`, `public/previs/` |
| Voiceover | `tools/kokoro/`, `public/video/assets/audio/vo/` |
| Co-Producer + E2B sandbox | `public/assets/coproducer.js`, `coproducer.css`, `server.mjs` (`/api/co-producer/*`), `e2b/e2b.Dockerfile`, `tools/coproducer/` |
| Deployment | `Dockerfile`, `fly.toml` |
