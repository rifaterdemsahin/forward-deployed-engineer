# 🧠 Lessons & prevention system

> MASTER_SPEC §21. Every issue that cost a fix round on a real video becomes a **lesson**, and every lesson becomes a **default, a gate check or a rule** that lives in a file. A lesson that only lives in a note is not prevented.

## Why this exists

The first video on this kit (*I Passed the Claude Architect Exam*, Dec 2026) went through 35 merged PRs and nine A-roll renders in two days. Most fix rounds were not new features: they were the same kinds of problem caught late, one at a time. The shoot-day checklist grew in six rounds; the thumbnail took four; the script changed after the voice-over; the deploy target was guessed wrong; the Mac slept in the middle of deploys; the studio planner started from the template room. This file turns each of those into something the next video checks **before** it happens.

## How it works

1. **Four gates, one page.** `/checkpoints` (📐 Spec & Ops) shows the gates below with ticks saved to the site (`/api/lessons`). A gate is passed when every check is ticked or consciously skipped with a note.
   - **G0 🧭 Before the script**: topic, project facts, keys, capacity, template clean-up, privacy, claims, terms, script freeze.
   - **G1 🟩 Before the shoot**: real studio, spill, framing, audio/frame rate, slate, rehearsal, retake rule, clean screens.
   - **G2 🎞️ After the shoot**: shoot retro, ad-libs back into the screenplay, cut rules, frames first, feedback split.
   - **G3 🚀 Before going online**: thumbnail QA, no `[CONFIRM]`, Review PDF, live version, lessons retro.
   The shoot-day routine on `/production` is the day itself; the gates are the days around it.
2. **Inbox during the video.** Anything that goes wrong (or a request that fixes something that should have been there) goes into the 📥 inbox on `/lessons` in one line. The register on the same page shows every lesson. No triage while working.
3. **Lessons retro at G3.** Each inbox item becomes a lesson in `public/data/lessons.json`: what happened, root cause, prevention, **the file that enforces it**, status. Then run `node tools/spec/lessons.mjs write` and add a gate check if the lesson is not yet `prevented` by a default.
4. **The check keeps it honest.** `npm run check` runs `node tools/spec/lessons.mjs check`: every lesson names a file in `enforcedIn` (warned when the file is not in this workspace), every check points at real lessons, every `partly`/`open` lesson is covered by a gate check, and this file matches the JSON.
5. **Reuse.** `lessons.json` travels with the kit (`npm run templates:update`). A new video starts with every lesson so far and an empty inbox; untick the gates with ↺ New video.

## Rules for agents

- When a request fixes something that a gate, default or rule could have prevented, add it to the inbox (`POST /api/lessons {inbox}`) or straight to `lessons.json` in the same PR.
- Prefer a **default** (the kit does it right without asking) over a **check** (someone must remember), and a check over a **note**.
- Never mark a lesson `prevented` unless a file in `enforcedIn` actually changes the behaviour.

## Gates and register

<!-- lessons:generated:start -->

_Generated from `public/data/lessons.json` by `node tools/spec/lessons.mjs write`. Edit the JSON, not this block._

### 🧭 G0 · Before the script

_Day 0, before npm run new-video and before any script is written_

- [ ] Topic picked in Reverse Response and the reason written on /why (L25) · `/why`
- [ ] Project facts in AGENTS.md: deploy target (Fly app + region), where tokens live (Key Vault + secret names), repo path on the Mac, standing rules (commit → push → merge → deploy → open the page; update the spec) (L01, L23)
- [ ] Fly account has a free machine slot for the new app (limit 160); free one before day 1 (L02)
- [ ] Every API key is in Key Vault (read -s, never pasted in chat) and was test-called once (L04) · `/prerequisites`
- [ ] Mac-only steps listed (fal.ai, Canva media, live-store writes, Reverse Response); FLY_API_TOKEN saved as a GitHub secret so deploys run from GitHub (L03, L05)
- [ ] TODO-new-video.md worked through: no names, numbers or links from the previous video left (spec header, §18 rationale, §19 links, pages) (L18)
- [ ] No home address, family or other people's data on public pages (the site has no login) (L17)
- [ ] Every number and claim in the script is verified or tagged [CONFIRM] (L08) · `/script`
- [ ] Terms list written (product names, acronyms, people) for caption correction (L19)
- [ ] Generated-shot plan: text-free prompts, Canva first and fal.ai second, credits checked, cost on /cost (L06) · `/shotlist`
- [ ] Script read aloud on the Prompter and heard once with the voice-over, edits applied, /dependencies all green: script frozen (L10) · `/dependencies`

### 🟩 G1 · Before the shoot

_The day before the A-roll shoot (the shoot-day routine on /production is the day itself)_

- [ ] Studio holds the real room, camera and lens (not the template room) (L13) · `/studio`
- [ ] Talent-to-screen distance checked; under 1.5 m means rim/back light on the hair and the despill preset are planned (L14) · `/studio`
- [ ] Frame width at the talent fits inside the green screen (ZV-1 at 50 mm in a 2.10 × 3.30 m room) (L15) · `/studio`
- [ ] Zoom H1n at 48 kHz / 24-bit; Ninja frame rate chosen against the delivery frame rate (L12)
- [ ] Clap slate planned at the start of every recording, with both red lights on (L12)
- [ ] One rehearsal read with the voice-over player; lines that do not feel natural are rewritten now, not on the day (L11) · `/prompter`
- [ ] Retake rule agreed: on a slip, pause 2 s and restart the whole sentence (the render keeps the last take) (L11, L20)
- [ ] Platform pages cleaned before any capture or screen recording (badges, other communities, placeholder text, other people) (L09) · `/shotlist`

### 🎞️ G2 · After the shoot, before the first A-roll render

_As soon as the footage and audio are off the Ninja V5 and the Zoom H1n_

- [ ] Two-minute shoot retro: every missing shoot-day step goes into the checklist now, in one batch (L16) · `/production#checklist`
- [ ] Ad-libs and paraphrases from the edit log decided: keep → into the screenplay through /dependencies, cut → noted (L11) · `/dependencies`
- [ ] Lines missing from the recording are re-recorded, or cloned in your own voice with voice-clone, then spliced, logged and covered by a slide (L31) · `/tools#voice-clone`
- [ ] First A-roll render uses last-take-only, silence trim, zero-stretch A-roll and script-corrected captions (L19, L20) · `/render`
- [ ] Frames reviewed on /frames before the render is watched on /review (L21) · `/frames`
- [ ] Review notes split into one-off fixes and rules; rules go into the spec before the next render (L24) · `/feedback`

### 🚀 G3 · Before anything goes online

_Before YouTube, Skool, the Short or an ad_

- [ ] Thumbnail QA: text in front of the face, no hard edges or leftover outlines, rings or icons, solid text colours, readable at 168 × 94 (L07) · `/review`
- [ ] No [CONFIRM] left on the thumbnail, title, description or screen (L08)
- [ ] Review PDF confirmed by the creator (L22) · `/frames`
- [ ] Footer shows the merged version and a fresh “deployed … ago” (L03)
- [ ] Lessons retro: every inbox issue from this video becomes a lesson in public/data/lessons.json · `/lessons#inbox`

### Lessons register

| ID | Area | Lesson | What happened | Root cause | Prevention | Enforced in | Status |
|---|---|---|---|---|---|---|---|
| L01 | 🚀 Deploy | Deploy target guessed wrong (v0.1.0) | The first deploy started on Azure App Service; the target was Fly.io. Two corrections, an empty Azure resource group left behind. | The deploy target and token location were only in the creator's head. | Project facts (deploy target, app, region, token location, repo path) go into AGENTS.md at G0, before the first deploy. | `AGENTS.md`, `spec/MASTER_SPEC.md` | 🟢 prevented |
| L02 | 🚀 Deploy | Fly account at its machine limit (v0.1.0) | The first deploy stopped one step from live: 160/160 machines; a spare machine had to be deleted. | No capacity check before creating a new app. | G0 check: free a machine slot before day 1. | `public/data/lessons.json` | 🟢 prevented |
| L03 | 🚀 Deploy | Mac went offline mid-deploy (v0.7.7) | v0.7.7 and v0.7.9 were merged but not live until the Mac woke up again. | Every deploy runs on the MacBook Pro (Key Vault login), which sleeps. | Every merge to main deploys from GitHub Actions with the Fly token as a repository secret (.github/workflows/fly-deploy.yml), so the Mac no longer has to be awake; the footer’s “deployed … ago” confirms it. Manual fallback: caffeinate -i fly deploy on the Mac. | `.github/workflows/fly-deploy.yml`, `public/assets/nav.js` | 🟢 prevented |
| L04 | 🔐 Secrets | API keys pasted in chat; the stored key was invalid (v0.7.5) | fal.ai keys were pasted in chat twice; the Key Vault key was rejected on generation day. | No safe way to store a key, and no test call before it was needed. | Store keys with read -s straight into Key Vault (§8.0) and test-call them at G0; rotate any key that was pasted. | `spec/MASTER_SPEC.md`, `public/prerequisites.html` | 🟢 prevented |
| L05 | 🧰 Environment | Cloud agent blocked from key hosts (v0.6.1) | fal.run, media.canva.com, huggingface.co, the Fly host and Reverse Response were unreachable from the cloud container. | Network policy of the cloud session; discovered step by step. | At G0, list which steps must run on the Mac (Remote Control) and plan them together. | `public/data/lessons.json` | 🟢 prevented |
| L06 | 🎨 Generated shots | Canva cooldown and garbled AI text (v0.6.2) | Canva stopped after one image (credit cooldown); flux rendered on-image words as gibberish, so the S1 panels were regenerated. | No generation budget; text asked of an image model. | Generate text-free, letter in code (§6); Canva first, fal.ai second; check credits and log cost at G0. | `spec/MASTER_SPEC.md`, `tools/render/letter-comics.py` | 🟢 prevented |
| L07 | 🖼️ Thumbnail | Thumbnail needed four fix rounds (v0.4.3) | Shoulder over the P of PASSED, hard jacket edge, dashed outline left, patchy green 92% (v0.4.0 → v0.4.3). | No QA list for a composited face. | G3 thumbnail QA: text in front of the face, no hard edges, no leftovers, solid text colours, check at search size. | `tools/render/compose-thumbnail.py` | 🟢 prevented |
| L08 | ✅ Claims | Unverified number on the thumbnail (v0.3.1) | “PASSED 92%” was on the thumbnail before the score was confirmed. | Claims were checked after the artwork, not before. | Every number is verified or [CONFIRM] at G0; none left at G3. | `spec/workflow.json` | 🟢 prevented |
| L09 | 📸 Screens | Screenshots carried private or unfinished UI (v0.5.1) | Skool captures showed unread badges, other communities' icons and a “todo: video would be placed here” line. | Captured the page as it was, not as it should look on camera. | G1: clean the source page first (badges, icons, placeholders, other people), crop to the content. | `public/data/shotlist.json` | 🟢 prevented |
| L10 | ✍️ Script | Script edited after voice-over and render (v0.7.1) | Prompter notes (S1, S2, S9) arrived after the VO and render: re-voice, new render v3, every dependent place updated by hand. | The script was never read aloud before it fed the VO. | Script freeze at G0 after a read on the Prompter and one listen; later edits only through /dependencies until green. | `public/dependencies.html`, `spec/MASTER_SPEC.md` | 🟢 prevented |
| L11 | 🎙️ Delivery | On the day the words drifted from the script (initial-format-v4) | First A-roll edit log: 25 paraphrased lines, 8 ad-libs and 11 lines said 2–4 times. | No rehearsal read and no retake convention; ad-libs never flowed back into the screenplay. | G1 rehearsal + retake rule (pause 2 s, restart the sentence); G2 decide every ad-lib and write kept ones into the screenplay. | `public/data/lessons.json` | 🟢 prevented |
| L12 | 🎛️ Capture | Audio and video needed forensic sync (initial-format-v4) | The Zoom WAV started 42.8 s before the Ninja; 44.1 kHz audio against 48 kHz camera audio; 50 fps footage for a 30 fps delivery. | Devices set independently, no slate. | G1: Zoom H1n at 48 kHz / 24-bit, frame rate chosen against the delivery rate, clap slate with both red lights on. | `public/data/lessons.json` | 🟢 prevented |
| L13 | 🟩 Studio | Planner started with the template room (v0.7.11) | The Studio planner first used a 2 m × 4 m room and a generic camera; the real 2.10 × 3.30 m room and Sony ZV-1 came two rounds later. | The kit's room was never replaced at kickoff. | G1: enter the real room, camera and lens; keep the export in spec/studio/ so the next video starts from it. | `public/assets/studio-planner.html`, `spec/studio/layout-2026-12-16.txt` | 🟢 prevented |
| L14 | 🟩 Studio | Green spill from sitting close to the screen (v0.7.13) | Talent 0.55 m from the green screen (about 1.5 m is needed): spill on hair and shoulders, keying retuned in v4 and v5. | The small room forces the distance; spill was planned for after the shoot. | G1: if under 1.5 m, plan rim/back light on the hair and start from the saved key preset (chromakey 0x8be44d:0.12:0.03 + despill); the key test runs before rolling (shoot-day checklist). | `public/production.html` | 🟡 partly |
| L15 | 🟩 Studio | Lens wider than the green screen (v0.7.13) | At 35 mm the ZV-1 sees wider than the 2 m screen, so the room shows at both edges. | Framing was not checked against the screen width. | G1: frame width at the talent must fit inside the screen (ZV-1 at 50 mm here); the Studio readout shows it. | `public/assets/studio-planner.html` | 🟢 prevented |
| L16 | ✅ Shoot day | Checklist grew one item at a time (v0.7.12) | The shoot-day checklist took six rounds (v0.7.7 → v0.7.12) to go from 20 to 30 steps. | Missing steps were remembered during the day, one at a time. | The 30-step routine is now the default; a two-minute shoot retro at G2 adds what was missed in one batch. | `public/production.html` | 🟢 prevented |
| L17 | 🔐 Privacy | Home location on a public page (v0.7.9) | The shoot-day board auto-filled the studio's street name on a site with no login. | Convenience default added without a privacy check. | Default is now “Home studio”; a one-time store migration replaced the saved value; G0 privacy check for anything else. | `public/production.html`, `server.mjs` | 🟢 prevented |
| L18 | 🧩 Template | Previous video's content left in the workspace (v0.7.17) | MASTER_SPEC's header still named the previous workspaces; TODO-new-video.md listed 25 files with old names. | The TODO list was generated but never worked through. | G0: work TODO-new-video.md to zero before the first render. | `TODO-new-video.md`, `spec/templates/tokens.json` | 🟡 partly |
| L19 | 💬 Captions | Speech recognition misheard domain terms (initial-format-v6) | Whisper wrote “few shock”, “cloth”, “Pearson View”, “evils”, “skimmer”. | Captions came from raw ASR with no term list. | G0 terms list; captions corrected against the screenplay and the list before burning. | `public/data/lessons.json` | 🟡 partly |
| L20 | 🎞️ Edit | Retakes, pauses and stretched A-roll in the first cuts (initial-format-v6) | Early A-roll renders kept false starts and long silences and stretched the talent. | Cut rules were learned from review notes, render by render. | Default cut rules: last take only, gaps over 0.25 s trimmed, 30 ms fades, crop matched to the panel's aspect ratio. | `public/data/lessons.json` | 🟡 partly |
| L21 | 📝 Review | Renders watched before frames were checked (v0.5.0) | Problems were found in the moving render that a still frame would have shown. | No review order. | Frames first (/frames), then the render on /review (§6). | `spec/workflow.json`, `public/frames.html` | 🟢 prevented |
| L22 | 🚀 Publish | Nothing online without a signed-off Review PDF (v0.6.9) | Risk of publishing an unreviewed cut. | No explicit sign-off. | Online gate: the creator confirms the Review PDF; /videos and /short are locked until then. | `public/frames.html`, `spec/workflow.json` | 🟢 prevented |
| L23 | 🤝 Working rules | Standing rules repeated every round (v0.7.17) | “commit, push, deploy”, “update the spec”, “open the page” were typed again in most requests. | Rules lived in chat history, not in the repo. | Standing rules live in AGENTS.md and MASTER_SPEC §10 from G0; agents follow them without being asked. | `AGENTS.md`, `spec/MASTER_SPEC.md` | 🟢 prevented |
| L24 | 📝 Review | Big batches of review notes (initial-format-v6) | 58 review notes arrived at once for the A-roll render. | One-off fixes and reusable rules were mixed. | Split notes: one-offs go to the next render, rules go to the spec first (review-feedback learner). | `public/data/lessons.json` | 🟡 partly |
| L25 | 🎯 Topic | How the topic was chosen was not recorded (v0.7.14) | The Reverse Response step was added after the script was written. | Step 0 was not in the kit. | Step 0: pick the topic in Reverse Response and write why on /why (§16.4). | `public/assets/nav.js`, `spec/MASTER_SPEC.md` | 🟢 prevented |
| L26 | 📐 Spec | Features landed in code but not in the spec (v0.7.18) | The creator had to ask whether the spec was updated; an audit found six shipped files named nowhere in the spec, and the A-roll handoff and the cloud/Mac split were only in chat. | Spec updates depended on remembering; nothing checked them. | npm run check runs tools/spec/coverage.mjs: every page, API, tool, workflow, asset, data file and spec doc must be named in the spec (§24). | `tools/spec/coverage.mjs`, `package.json` | 🟢 prevented |
| L31 | 🎙️ Delivery | Lines missing from the recording (v0.7.23) | Some lines were never recorded or were unusable, leaving holes in the A-roll audio. | There was no step for patching audio once the shoot was over. | G2: re-record if possible, otherwise clone the line in the creator's own voice (voice-clone), match it to the master, splice it, log it in the edit log and cover it with a slide. | `public/tools.html`, `spec/MASTER_SPEC.md` | 🟢 prevented |
| L32 | 🤝 Co-Producer | Cloud Co-Producer blocked by local-only gate and missing runtime (v0.7.60) | The creator expected the panel to work on Fly.io using E2B with coding tools installed, but Fly returned 403 localOnly, had no secrets, and its image had no E2B CLI. | The cloud path was documented as local-only; the Fly Dockerfile did not install the E2B CLI and deployment did not set E2B/agent keys or an access token. | Fly image is node:22-bookworm-slim (GNU env -S) + @e2b/cli@2.23.0 on a 512 MB VM (256 MB OOM-kills the E2B CLI child); Fly secrets hold E2B/agent keys and COPRODUCER_TOKEN (Key Vault coproducer-token); Fly file CRUD runs inside the E2B sandbox; cpSetup reports cloud/fileMode and a files check; /coproducer shows a token card on 401 needsToken. | `Dockerfile`, `server.mjs`, `public/coproducer.html`, `spec/MASTER_SPEC.md` | 🟢 prevented |
| L33 | 🧭 Menu | Visited pages did not stay ⏳ in progress in the menu (v0.7.73) | The creator opened and read pages, but the side menu kept showing 😴 untouched for most of them. | The menu state lived in each browser's localStorage and every save sent the whole map, so a fresh browser (or the desktop browser pane) replaced the states saved from another one. | Opening a page sends a one-key {visit} to /api/menu when the server has no state for it, and a toggle sends a one-key {patch}; neither replaces the states other browsers saved. | `public/assets/nav.js`, `server.mjs`, `spec/MASTER_SPEC.md` | 🟢 prevented |

<!-- lessons:generated:end -->
