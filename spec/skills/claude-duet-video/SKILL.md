---
name: claude-duet-video
description: Build a release-breakdown explainer video (1920x1080) about an AI product launch — Claude Duet here — from the source video transcript, the product's docs, and your own screen captures. Covers claim verification, script versions, a phone/desktop walkthrough, comparison beats, quickfire tips and QA.
---

# Claude Duet Video Skill

Turns a launch video transcript plus the actual product into a talking-head explainer: what the product is, what changed, a live walkthrough, three copyable tasks, a price/setup/capability comparison, a verdict, and operational tips. You record your own face and voice and capture your own screens; the transcript is a structural reference, never copy.

Canonical spec: [`spec/MASTER_SPEC.md`](../../MASTER_SPEC.md). This file is the operating procedure; the spec is the contract.

## Inputs

1. **Source transcript** (structure + claims to verify): `example/transcripts.md`. The raw captions are in the repo's `transcripts/`.
2. **Product docs** (source of truth): Anthropic's Claude Duet documentation, plan names and prices, model names, country availability.
3. **Your own account** (proof): the app connected to your email/calendar so the walkthrough is real, with personal data blurred.
4. **Reference beat sheets** (structure only): `example/script-competitor.json` (the 3-minute source) and `example/script-competitor2.json` (a 23-minute walkthrough reverse-engineered into chapters and screenshots). Study coverage and pacing; never copy wording, numbers, prices or personal results.
5. **Strategy go-ahead:** `/strategy` lists the pre-production changes and stores per-item approval. Do not record until the script lock, captures and boards are ✅.
6. **Prior feedback:** `/okr` and `/changes` hold the last decisions; screen notes and `/script?view=play` notes carry into the next version.

## Pipeline

0. **Why first.** On `/why`, write the rationale and score the planned column (go at 80+). This video: reverse response marketing, a format that performs for a small channel, self-learning, Skool community content, multi-purpose reuse (MASTER_SPEC §18).
1. **Verify first.** Every price, plan, country count and date in the voiceover must trace to Anthropic's docs on the day of publishing. The transcript's numbers are the source creator's. Write the source next to the claim in the script notes.
2. **Script.** 6–13 scenes, ~150–170 wpm; this workspace's v5 is 8 scenes, 531 words, ~3:15. Each scene has: id, time, name, voiceover, on-screen text, visual. Iterate in `/inspiration`, save a named version per checkpoint, and keep one thesis you can say in a sentence (here: AI raises expectations, so build with AI, fix it, adapt).
3. **Visual motif.** Decide one motif per scene — inversion panels (it messages you first), capability cards, price bars, a podium for the ranking, a decision tree for the verdict. No scene without a visual idea unless it is a deliberate face-only beat.
4. **Captures.** Record the phone walkthrough and the App Store setup on your own device. Blur emails, names and client data. If you cannot show a real result, mark it `[PROOF]` and cut the claim.
5. **References and rights.** Video-derived frames are generation references only; original v2 graphics are cleared. Keep the manifest's `sourceType`, `useCase` and `use` fields current, and note model costs (fal schnell ~$0.003/MP, flux/dev ~$0.025/MP) next to any generation.
6. **Plates and B-roll.** Generate storyboard reference drafts with `FAL_KEY=... node tools/fal/reference-images.mjs` on the cheapest model (`flux/schnell`), then re-run a scene on `flux/dev` only when the scene stops changing. Keep backgrounds free of readable text and logos; put all words in the layout layer so they can be corrected without regenerating art. Text artifacts in drafts are expected — do not pay for a better model to fix typography that should not be in the art.
7. **Listen before you shoot.** On `/script`, set a Kokoro voice and speed, then 🔊 each scene or Listen to all. On `/script?view=play` leave a note per scene (they share the editor's notes) and copy the whole set. For a clean read-through, open `/script?view=focus` (🖖 Focus view): black-and-white script only, 🔊 Read per scene, select any line for a 💬 note, print for a paper rehearsal. Start Kokoro on `/kokoro` with 🔧 Fix if the pill is offline; on the hosted site use the extension or the tunnel (§17 in the spec).
8. **Face cam and voice.** Prefer your own camera and mic, using the framing in the script and the teleprompter on `/script`. If the final uses a TTS voice (this video: fal.ai ElevenLabs *George*), it must write the `<ID>.mp3` + `<ID>.words.json` contract, then re-run frames → captions → animation plan → capture → mix; check the platform's AI-content disclosure setting on upload.
9. **Comparison discipline.** Price, setup, best-at, ranking, verdict: one axis per beat, one sentence per product, and a "verify on publish day" marker on every number.
10. **QA gate** (all must pass before publishing):
   - Every `[CONFIRM]` / `[PROOF]` is resolved or the claim is cut.
   - Every price, plan name, country count and date matches Anthropic's docs today.
   - Personal screens are blurred; anyone quoted has consented.
   - On-screen text is at least 40 px at 1920 wide and inside the safe area.
   - Audio peaks below -1 dBTP, integrated loudness about -14 LUFS.
   - The download link and the next-video promise on the end card are real.
11. **Review loop.** Every `/review` note on render vN becomes a numbered fix in vN+1; ingest each render on `/critic` (external AI prompt + versioned answer). Stop when a full watch adds no notes.
12. **Publish.** Move the workflow to `publish` (pins `/videos`), copy title, chaptered description and thumbnail from `/videos`, upload. Then cut the Short: write `spec/shorts/<id>.json` (hook first, payoff last, ≤60 s), run `node tools/render/make-short.mjs spec/shorts/<id>.json`, and upload it from `/short` (🚀 Publish menu) with its vertical thumbnail (`<id>-thumb.png`), linking the full video.
13. **Freeze the kit.** When the video is final: `npm run spec:snapshot -- --label final`, commit, push, deploy. A week later, score the actual column on `/why`.

## Status

| Stage | State |
|---|---|
| Script with versions | Built (`/inspiration`) |
| Storyboard from live script | Built (`/storyboard`) |
| Reference beat sheet | Built (`example/script-competitor.json`) |
| Teleprompter and face-cam framing | Built (`/script`, framing field) |
| Scene notes + Kokoro listening | Built (`/script?view=play`, `kokoro.js`) |
| Pre-production go-ahead | Built (`/strategy`) |
| Change log and nav order | Built (`/changes`, `/menu`) |
| Previs manifest + frames | Built (`src/previs.py`) |
| Edit and render | HyperFrames draft, then manual edit for real captures |
| Review → render loop, external critique | Built (`/review`, `/critic`, `/render`) |
| Publish package | Built (🚀 Publish menu: `/videos` title, chapters, thumbnail, embed; `/short` vertical Short) |
| Publish | Manual upload to YouTube — done: final video live |
| Why + final spec snapshot | Built (`/why`, `npm run spec:snapshot`) |

## Do not

- Do not copy the source creator's wording, results, sponsor names or numbers.
- Do not state prices or availability without checking the docs on publish day.
- Do not show real email addresses, client names or personal data in captures.
- Do not put secrets in the script, the skill or the repo.
