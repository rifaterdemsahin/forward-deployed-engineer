# Changelog

## 0.1.59 · 🎬 Master asset review page (`/master-assets`) (§16.27)

- 🎬 Added **`/master-assets`** (`public/master-assets.html`) in **▶️ Video & Review**: integrated master video player with approximate timestamp seeking, 73-segment four-column timeline table, filters (Opening, OBS, Sony ZV-1, Animated diagram, With feedback, Needs review), prefilled Keep/Cut feedback + editable global edit directives, `localStorage` drafts with fallback, and **📋 Copy feedback as a prompt**.
- 🧭 Registered in `CLEAN_PAGES`, `nav.js` (`video`, `RELATED`, `HELP`), `PAGE_GROUP` and `pageReadiness`; added MASTER_SPEC §16.27, REUSABLE_PATTERNS and AGENTS notes.

## 0.1.58 · Turkish feedback dictation (§16.26)

- Loop the slideshow and append Turkish speech to the existing feedback field with F.

## 0.7.106 · Page slideshow (§16.26)

- Review internal menu pages in /slideshow (public/slideshow.html). Scroll at 24 px/s and hold six seconds at the end. Pause on input or F. Opt-in Chrome speech recognition in Turkish opens the embedded page’s DuetFeedback.composer on “Geri bildirim ver”. Stop listening, preserve position and require explicit resume. Only the existing form saves feedback.

## 0.7.105 · 📱 QR codes & scene links (`/qrcodes`) (§16.25)

- 📱 Added optional **`/qrcodes`** (`public/qrcodes.html`, `GET/POST /api/qrcodes`, `store.qrcodes`, in `OPTIONAL_PAGES`/`optionalKeys`) in **🎥 Shoot & Previs** right after `🏷️ Lower thirds`: maps scannable QR codes to live script scenes (`S1`–`S6`) with coverage strip, starter scene links, optional UTM auto-tagging, 16:9 safe-zone diagram (`y < 0.81`), hold-time & scan-test checklist, markdown link sheet, and copyable overlay prompt.
- 🧩 Added zero-dependency pure-JS QR code encoder **`public/assets/qr.js`** (`window.DuetQR`, Byte mode, Versions 1–10, ECC M) rendering crisp vector SVG previews plus downloadable SVG and 1024px PNG files right in the browser (no CDN or npm packages).
- 🧭 Registered optional **`/qrcodes`** in `CLEAN_PAGES`, `OPTIONAL_PAGES`/`optionalKeys`, `nav.js` (`previs`, `RELATED`, `HELP`), `PAGE_GROUP`, `/api/readiness`, MASTER_SPEC §16.25, REUSABLE_PATTERNS.md, and refreshed kit templates.
- 🏷️ Added **Pre-prod / Prod / Post-prod / Ops** phase classification pills (`PRE`, `PROD`, `POST`, `OPS`) to every group button in the **top menu** and **left side menu**, plus color-coded phase section headers in the left side menu (`public/assets/nav.js`, `public/assets/site.css`).

## 0.7.104 · 🌐 Multi-language subtitles (`/subtitles`) & 🌍 Multi-language video (`/multilang`) (§16.24)

- 🌐 Added **`/subtitles`** (`public/subtitles.html`, `GET/POST /api/subtitles`, `store.subtitles`) in **🚀 Publish** for YouTube multi-language closed captions (`.srt`): explains why native CC on one URL beats burned-in translations, enforces **Show, don't tell** (avoid baked-in text unless numbers or strictly necessary), clarifies Kokoro (master English timing anchor) vs Fish Audio S3 Pro free over OpenRouter (audio QC/dubs, not text translation), tracks target languages + localized titles/descriptions + locked glossary + QC checklist, includes live `/api/tts/providers`, YouTube Studio & Data API publishing guide, starter `.srt` download, and translation prompt copy.
- 🌍 Added optional **`/multilang`** (`public/multilang.html`, `GET/POST /api/multilang`, `store.multilang`) in **🚀 Publish** for YouTube Multi-Language Audio (MLA) dubbing: subtitles-first sequencing rule, **Show, don't tell** visual-first rule, voice stack comparison (Fish S3 Pro OpenRouter, Kokoro local, HeyGen Turbo free, YouTube auto-dub, fix-only Voice Clone §23), 6-stage isochronic dubbing pipeline, clean-stem & visual prep checklist, copyable `ffmpeg` commands (`atempo` + `−14 LUFS`), live Fish OpenRouter `/api/tts/test`, time-fit translation prompt, and per-language dubbing tracker.
- 🧭 Registered both in `CLEAN_PAGES`, `OPTIONAL_PAGES`/`optionalKeys` (`multilang`), `nav.js` (`publish`, `RELATED`, `HELP`), `PAGE_GROUP`, `/api/readiness`, MASTER_SPEC §16.24, REUSABLE_PATTERNS.md, and refreshed kit templates.

## 0.7.103 · 🗣️ Voice clone page (`/voice-clone`) & 🎨 Abstract/Novelty Design Studio (`/design`) (§16.23)

- 🗣️ Added **`/voice-clone`** (`public/voice-clone.html`, `GET/POST /api/voice-clone`, `store.voiceClone`) in **🎥 Shoot & Previs** for optional audio-gap fixes only (MASTER_SPEC §23): live scene picker, 1,500-char segment warnings, HD/turbo cost estimate, Mac launch & `ffmpeg` 48 kHz WAV commands, and copyable markdown + edit-log table (no hosted URL or voice ID stored in repo).
- 🎨 Upgraded **`/design`** (`public/design.html`, `GET/POST /api/design`, `store.design`) in **✍️ Plan & Script** with an **Abstract & Novelty Design Studio** to plan the big novel twist, central metaphor, emotional arc, pattern interrupts, jokes/running gags, surprise ending, and editable novelty beats — with starter examples, `SaveStatus` autosave, copy markdown, and copy script prompt.
- 🧭 Registered `voice-clone` in `CLEAN_PAGES`, `nav.js` (`previs`, `RELATED`, `HELP`), `PAGE_GROUP`, and `/api/readiness`, refreshed kit templates, and updated MASTER_SPEC §16.23 & REUSABLE_PATTERNS.md.

## 0.7.102 · 🤝 Sponsors page in Plan & Script (§16.22)

- 🤝 New optional page **`/sponsors`** in ✍️ Plan & Script, after ✳️ Strategy (Ⓞ optional, skip it per video on `/menu`).
- 🔎 18 researched candidates for the Forward Deployed Engineer topic in seven groups (already in this workspace, AI coding tools, deploy & infrastructure, observability, learning & career, data & AI platforms, team productivity), each with the AI's fit score 1–5, a verdict, why it fits, a 30–60 s read angle, the script scene it would sit after, evidence links and the programme details still marked `[CONFIRM]`.
- ⭐ Your own score, a note and a status pipeline (💡 idea → ⭐ shortlist → ✉️ contacted → 💬 talking → ✅ signed / ⛔ declined), plus ➕ sponsors you find yourself. Saved on the server in `/api/layouts?kind=sponsors`.
- 📏 Rules: only sponsors you would really use, always disclose, one read per video and never in the hook, no unchecked claims, and no emails, rates or contracts on this public page.
- 📋 Copy as markdown and 🤖 Copy research prompt (asks Claude for more sponsors with the same rules).
- 📌 Kanban: FDE75 done, FDE76 (score and shortlist sponsors) for the creator.

## 0.7.101 · ↗ Canvas boxes open their page in a new tab + ⬇️ PDF, PNG and SVG export (§5.4.1)

- ↗ Every page box on the `/dependencies` canvas has an ↗ button that opens the page in a new tab. Ctrl/Cmd-click or middle-click on any box does the same (a pipeline box opens the first page it is shown on).
- 🔗 The side panel links the page (or, for a pipeline box, every page it is shown on) with a new-tab link, plus an **↗ Open … in a new tab** button.
- ⬇️ **Export** in the canvas header downloads the canvas as 📄 PDF, 🖼️ PNG or ✏️ SVG: everything shown or only what is on screen, 🌙 dark as on screen or ☀️ light for printing, with a title line (focus, degree, counts, date, app version). PNG and PDF are drawn at 2× for sharp text; the SVG stays editable.
- 🧹 Removed a stray merge marker from this changelog.
- 📌 Kanban: FDE74 done.

## 0.7.100 · 🎵 Sound & music page (§16.21)

- 🎵 New page `/sound` in 🎥 Shoot & Previs, right after 🏷️ Lower thirds (Ⓞ optional). It lists 23 ideas: 8 music cues (calm pad, tension pad, 70 bpm pulse, a music dip, the brighter lift at the ask, an optional fal.ai bed) and 15 sound effects (whoosh, pop, click, low hit).
- ⭐ Each idea has the AI's fit score (1–5) for its line, a verdict and why. You can give your own score, add a note and mark it ✅ Select to use.
- 📜 Each one links to its scene on `/script` and shows its sentence in the latest script with the cue highlighted; it turns red if the cue is no longer there.
- ▶ Every sound plays in the browser, built the same way as the render mix (`mix-audio.mjs`). Selected sounds, with your score and note, are listed in `/api/selected`.
- 📌 Kanban: FDE71 done, FDE73 (pick the sounds) for the creator, FDE72 (make the mix read your picks).

## 0.7.99 · 🧑‍💼 Character and ✈️ Core message pages in Plan & Script (§16.20)

- 🧑‍💼 Added **`/character`** (✍️ Plan & Script): defines the presenter **Rifat Erdem Sahin** from his public CV, LinkedIn and GitHub profile plus his own script and delivery cues — what he does, career timeline, skills, talking style, signature phrases, on-camera delivery, do/don't and sources.
- ✈️ Added **`/core-message`** (✍️ Plan & Script): the message **Rapid AI increases skill expectations — use AI, become a Delivery Pilot, trigger self-learning by building, fixing and adapting to AI**, with the shortest line, slogan, R.A.I.S.E. acronym, four moves, audience, what it is not, proof and sources.
- 💾 Both pages are server-saved through `GET/POST /api/character` and `GET/POST /api/core-message` (`store.character`, `store.coreMessage`, clamped fields and http(s)-only sources), with autosave, SaveStatus verification, copy as markdown and copy as script prompt; no creator data in `localStorage`.
- 🧭 Registered both in the Plan menu, two-way flow links, page-help dependencies, readiness, `PAGE_GROUP` and `CLEAN_PAGES`; added §16.20 to MASTER_SPEC, AGENTS.md, REUSABLE_PATTERNS.md, kanban cards, spec-updates and refreshed kit templates.
- 📌 Kanban: FDE68 done, FDE69 done, FDE70 todo.

## 0.7.98 · 🖥️ Screen captures page with script linking (§16.19)

- 🖥️ Added **`/screencaptures`** (🎥 Shoot & Previs, after 🗣️ Side actors, Ⓞ optional): upload screenshots (PNG, JPEG, WebP, GIF) and screen recordings (MP4, WebM, MOV), kept on the server under `DATA_DIR/screencaptures/`.
- 🔗 Every capture has a **Link to script** picker: tick the whole scene or exact script lines, search the latest script, remove links, and see each capture chip in the script view (red when the linked line changed).
- 🗂️ Capture cards with thumbnail/video preview, editable title and note, inline viewer modal, download/delete, filters, tiles, markdown copy, and a readiness entry that never blocks (optional page).
- 🗄️ New routes `GET/POST/DELETE /api/screencaptures`, `POST /api/screencaptures/upload` (raw bytes, sniffed, ≤ 200 MB, ≤ 300 captures, free-space guard) and `GET /api/screencapture-file` (inline with byte ranges).
- 📌 Kanban: FDE66 done, FDE67 todo.

## 0.7.97 · 🗣️ Side actors page for optional secondary voices (§16.18)

- 🗣️ Added **`/side-actors`** (🎥 Shoot & Previs, after 🧑‍🎤 Avatar, Ⓞ optional): secondary voices that talk alongside the main voice-over, such as a viewer asking a question or a guest answering.
- 🎭 Each side actor has a name, role, Kokoro voice, look/delivery notes and its own lines; every line carries a scene (from the latest script), kind (question / answer / reaction / line), text and status (idea / scripted / recorded / approved).
- 💾 Actors and lines save on the server through `GET/POST /api/side-actors` (`store.sideActors`, sanitized and clamped); **✨ Add example actor** seeds a curious viewer asking “What does a Forward Deployed Engineer actually do?” in the first scene.
- 🔊 Per-line Kokoro preview (Mac) through `KokoroCtl`, plus **📋 Copy all lines**, per-actor/per-line copy, delete, and a readiness entry that never blocks (optional page).
- 📌 Kanban: FDE64 done, FDE65 todo.

## 0.7.96 · Inspiration page analyses topic, spirit, visual style, talking style & animations (§16.17)

- 🎬 Added **The truth about forward deployed engineers** (Accenture, 9:48) to `public/data/inspiration-scripts.json`: 10 chapter-aligned beats with transcripts, plus a five-dimension `analysis` grounded in the YouTube transcript, chapter markers and storyboard frames sampled every 5s — 🎯 Topic, 💫 Spirit, 🎨 Visual style, 🗣️ Talking style (≈160 wpm, rhetorical questions, concrete examples) and 🎞️ Animations (presenter ↔ light graphic-card alternation, sequential three-question reveal, simple diagrams), with `takeaways`.
- 🏷️ Renamed the menu item and page from **Script inspiration** to **💡 Inspiration** in `public/assets/nav.js`, `public/inspiration.html`, `public/index.html`, `public/kokoro.html`, readiness titles in `server.mjs` and the starter template.
- 🔬 `/inspiration` now renders `#analysisGrid` with five analysis cards and a "what to borrow" card; each dimension has its own server-saved note, counted in `#analysisCount`, and included in **📋 Copy notes as prompt** as `- [analysis · <dimension>]: …`.
- 🗄️ Inspiration notes are now server-only: old `localStorage` values migrate once through `browser-migrate.js` (`DuetMigrate.take/drop`), and keys use the same server-safe transform as `cleanKeyMap` (`safeKey`: strip non-`[\w.-]`, 60 chars) so saved beat and analysis notes survive a reload.
- ✅ Verified with `npm run check`, local API save/reload of analysis notes, and headless Chrome render; templates refreshed.

## 0.7.95 · 🔍 Dependency diagram on an infinite canvas (§5.4.1)

- 🔍 **Open on canvas** on `/dependencies` (or double-click the diagram) opens the UML dependency diagram in a full-screen popup: drag to pan, scroll or pinch to zoom, drag boxes, ⤢ Fit.
- 📄 It also shows the site pages each box feeds and the pages those unlock, so the whole chain from the screenplay to publishing is visible.
- 🎯 Pick a focus (or double-click a box) and choose **1st / 2nd / 3rd** degree, both ways or one direction; rings show how far each box is.
- 💬 Click any box or arrow to read it, jump through its relations and leave feedback; it lands on `/feedback` and shows as 💬 on the canvas.
- 📌 Kanban: FDE61 done.

## 0.7.94 · 🏷️ Lower thirds page (§16.16)

- 🏷️ New page `/lower-thirds` in 🎥 Shoot & Previs, right after 💫 Animations (Ⓞ optional). It lists 12 lower thirds this video could use: you (name and role), the Forward Deployed Engineer and Delivery Pilot terms, Palantir (text only), backpropagation, the 5-step loop, running cost, two chapter strips, the McKinsey and PwC sources and the comments call to action. The AI marks each one use, maybe or skip, with why.
- 📜 Each strip links to its scene on `/script` and shows its sentence in the latest script with the cue word highlighted. If the cue is no longer in the script, it turns red.
- ▶ A 16:9 preview with the caption band shows each strip sliding in. You can edit both lines (with length and [CONFIRM] warnings) and mark it ✅ Select to use. Selected strips, with your text, are listed in `/api/selected`.
- 📌 Kanban: FDE46 done, FDE47 (pick the lower thirds, fill [CONFIRM]) for the creator.

## 0.7.93 · More optional pages and a resizable side menu (§16.11, §5.7.3)

- Ⓞ 12 more pages are optional, as you picked: YouTube Ads, Ad runbook, Previs, B-roll, Graphics fit, Animations, Emojis, Generations, AI Studio, Competitor, Prompter and the Kokoro guide. Each shows the O badge and can be skipped for a video.
- ↔️ The left menu is resizable: drag its right edge (180–480 px), or focus the edge and use ← →; double-click puts it back. The width is remembered in this browser.
- 📌 Kanban: FDE59 and FDE60 done.

## 0.7.92 · Ⓞ Optional pages are marked (§16.11)

- Ⓞ Optional pages (Studio, Avatar, Short, Canva) now show a round **O** badge in the top menu and the side menu.
- 🏷️ On the page itself, a line under the title says it is optional and whether this video uses it, with ⏭️ **Skip it for this video** / ✅ **Use it in this video** and a link to all optional pages on `/menu`.
- 📌 Kanban: FDE58 done; FDE59 for the creator to pick which other pages become optional.

## 0.7.91 · 🔍 Search in the script picker and a page count in the menu search (§16.15, §5.7.1)

- 🔍 The 🔗 Link to script popup on `/media` has a search box: type words to narrow the scenes and lines (matches highlighted), tick *Only ticked* to see what's linked, and press Enter to tick the first line found. A counter shows lines shown and ticked.
- 🧭 The menu search says how many pages it covers before you type (🔍 Search 61 pages…), and so do the top-bar button, the results footer and the "nothing found" message.
- 📌 Kanban: FDE57 done.

## 0.7.90 · 📼 Media takes any file, with a viewer for each type (§16.15)

- 📦 `/media` now keeps any kind of file, including HTML pages and SVG drawings. Files with no viewer (Office, zips, project files…) are kept for download.
- 🌐 HTML pages open and run on the page, sealed off from the site: they can't read this site's data or your sign-ins.
- 🔍 A viewer for each type: video and audio with speed and loop, image zoom, PDF, HTML page and its source, SVG, markdown read view, CSV as a table, JSON pretty-printed, subtitles as a cue list, and code with line numbers.
- 📌 Kanban: FDE56 done.

## 0.7.89 · 📼 Media page linked to the script (§16.15)

- 📼 New page `/media` in 🎥 Shoot & Previs, after 💫 Animations: upload any kind of file the video uses (video, audio, images, PDF, subtitles and notes, Word/PowerPoint/Excel), many at once with a progress bar each, up to 200 MB a file.
- 🔗 Link each file to the whole scene or the exact lines of the latest script; a link turns red when its line has been rewritten.
- 📜 The script, line by line, shows the media linked to each line; `/script` scene cards link to it (📼 Media for S1…).
- 🔍 Files open in a popup on the page (image, video, audio, PDF, text); Office files download.
- ☁️ Each file is also copied to Azure in this video's own folder `<video>/media/` once the Azure key is set (the same one as `/artifacts`, still to do).
- 🔐 The type is checked from the file itself; web pages, scripts and programs are refused.
- 📌 Kanban: FDE54 done.

## 0.7.88 · 🤖 A prompt to generate each animation (§16.14)

- 🤖 Every animation on `/animations` has a ready-to-paste prompt for an AI tool (Claude Code with HyperFrames) to build it: the draft SVG link, its script line and cue words, the chosen style, the build order read from the drawing, the length, the motion rules, the colours and the caption band.
- 📋 Copy it from the row (open 🤖 Prompt) or in the popup; 🤖 **Copy prompts (selected)** copies one for every animation you selected.
- 🔁 The prompt follows your style choice and the latest script.
- 📌 Kanban: FDE53 done.

## 0.7.87 · 🔍 Animations open in a popup with selection (§16.14)

- 🔍 Click any drawing on `/animations` to open it large in a popup; it plays straight away.
- 🎨 Change its style in the popup (it replays), 🔁 Replay (or click it / press space), and ✅ **Select to use** right there.
- ◀ ▶ (or ← →) steps through the graphics the filters show, with a count; Esc or a click outside closes it.
- 📌 Kanban: FDE52 done.

## 0.7.86 · 💫 Animations page with pick (§16.14)

- 💫 New page `/animations` in 🎥 Shoot & Previs, after 🖌️ Graphics fit: how each graphic of the video moves.
- 🎨 12 animation styles (fade, rise, pop, wipe, loop build, strike-through, highlight, spotlight, lower third, push-in, and two to skip), each with why it fits and the plan move it becomes. ✅ **Pick** the ones you want; the dropdowns then offer only those.
- 🎬 Every draft graphic in script order with its line from the script: choose its style, press ▶ to watch its parts build in order, ▶ Play all, and ✅ **Select to use**. Filter to selected, or to graphics you selected on `/graphics`.
- 🔗 `/api/selected` now also lists the selected animations and picked styles for the animation plan and render.
- 📌 Kanban: FDE51 done; FDE47 (rebuild the animation plan) now builds from this selection.

## 0.7.85 · ✅ Selected to use on emojis and graphics (§16.13, §16.2)

- ✅ `/graphics`: every script line's graphic has a **Select to use** button. Filter to ✅ Only selected, or ✅ Select all shown. A tile counts them and 📋 Markdown lists them first.
- ✅ `/emojis`: a ✅ Use tick on each dictionary row, a ✅ Only selected filter (also on the script reference), a tile count and a ✅ column in 📋 Markdown.
- 🔗 `GET /api/selected` lists everything you selected (emojis and graphics with their draft SVG), so the animation plan and render use only those.
- 📌 Kanban: FDE49 done.

## 0.7.84 · ✏️ Draft SVG graphics on /graphics (§16.13)

- ✏️ 19 draft graphics drawn as SVG, one for each script line that a drawing can carry: demo vs real life, messy systems, three hats, the "Buying AI ≠ paying for AI" card, the five-step loop, the Palantir lower third, spend charts, the Monday → Friday strip, four hats, tidy vs wired, backpropagation, traits checklist, four-roles table, running cost, J-curve, McKinsey card and the end card.
- 🖼️ `/graphics` shows each draft beside its script line; click to open it large. A new tile counts the drafts.
- 📏 Every draft uses the video palette, starts each word with an emoji, keeps the caption band clear, has no logos and no made-up numbers, and marks each part as a build step for the animation plan.
- 🛠️ `node tools/graphics/draft-svgs.mjs` draws them; `npm run check` fails if a planned draft is missing.
- 📌 Kanban: FDE48 done.

## 0.7.83 · 🖌️ Which graphics fit this video + 😀 Emojis moves to Shoot & Previs (§16.13, §16.2)

- 🖌️ New page `/graphics` in 🎥 Shoot & Previs: which kinds of graphics make sense for this video. 21 types, each with ✅ use / 🤔 try / ⛔ skip, why, how it is made and the cost. Click a verdict to make it yours and add a note; your picks are saved on the server.
- 🎬 Scene by scene: every line of the latest script that should get a graphic, with the words it waits for. If the script changes and those words are gone, the row turns red.
- ⚠️ Checks: the animation plan still holds builds from the previous video (countries map, Skool, Grok, Duet) and has 8 scenes against the script's 6; the 56% PwC figure must be checked before it goes on screen.
- 😀 `/emojis` moved from ✍️ Plan & Script to 🎥 Shoot & Previs, next to the graphics plan. A saved menu order is moved once so it stays there.
- 📜 Graphics and emojis carry a script reference: each graphic quotes its script sentence and links 📜 to that scene, `/emojis` shows which scenes name each concept and lists every scene's emojis, and each scene on `/script` links back to its graphics and emojis. `/script#scene-S3` now scrolls to that scene.
- 📌 Kanban: FDE46 done, FDE47 (rebuild the animation plan from the graphics map) to do.

## 0.7.82 · ▶️ Slideshow and 💬 feedback on each image (§16.12)

- ▶️ **Slideshow** on `/artifacts`: full screen, with your text above and below each image. Use ‹ › or the arrow keys, ⏵ Play every 3–12 s (space bar), and Esc to close. Click any image to start the slideshow there. It follows the filter.
- 💬 **Feedback on each image**: from the slideshow side panel or 💬 on a card, which shows the open count. It is saved with the image's name and shows up on `/feedback` and in the 💬 dock like other page feedback, and you can mark it ✅ Done.
- 📌 Kanban: FDE45 done.

## 0.7.81 · 📁 Each video's own Azure folder + ⬇️ bulk download (§16.12)

- 📁 Artifact images go to the video's own folder in Azure, `forward-deployed-engineer/artifacts/`, with names you can read: `<date>_<title>_<id>.png`. A video made from the kit gets its own folder automatically. The page shows the folder at the top.
- ⬇️ **Download all (zip)**, or only the images shown by the filter, or the ones you tick: one zip with the images, an `index.md` with your text above and below each image, the OCR text and notes, and `artifacts.json`.
- 📌 Kanban: FDE44 done.

## 0.7.80 · 💡 Why we use artifacts (§16.12)

- 💡 `/artifacts` ends with a **Why we use artifacts** section: artifacts are the visual notes from our research that inspire us. It explains how they are kept with our own words, found through OCR, used in the script, shot list and slides, and backed up to Azure.
- 📌 Kanban: FDE43 done.

## 0.7.79 · 🖼️ Artifact images page saved to Azure (§16.12)

- 🖼️ New page `/artifacts` in 🔎 Research & topic: drop, pick or paste images (several at once) with a title, tags and a note. Each one is saved on the server and copied to Azure Blob Storage (`<app>/artifacts/`).
- 🛡️ The site has no login, so only PNG, JPEG, WebP or GIF are accepted (checked from the file's bytes), up to 8 MB each and 300 in all, and the page warns against private material.
- 📚 Upload as many images as you like at once; each shows `n/total`, its progress and the result.
- 🔤 Each image's text is read with OCR (tesseract) as it uploads; you can correct it, 🔤 Read again or 📋 Copy text. On the Mac it needs `brew install tesseract` (the doctor checks it); the Fly image has it.
- ✍️ Every image has a **Text above** and **Text below** box for your own words; 📋 Markdown copies one image with its text, 📋 Copy all as markdown copies every image shown.
- ☁️ Each image shows ☁️ In Azure or ⚠️ Server only with ☁️ Retry;  🗑️ (two clicks) deletes it here and in Azure.
- 🔑 Until `AZURE_ARTIFACTS_SAS_URL` is set on Fly, the page shows the Mac commands that create the container and SAS, keep it in Key Vault and set the Fly secret without printing it.
- ⚠️ Risk R11 (open uploads on a public site) added. 📌 Kanban: FDE41 done, FDE42 (set the Azure secret) for the creator.

## 0.7.78 · 🖼️ Google Images slideshow in the Research menu (§5)

- 🖼️ The 🔎 Research & topic menu has a new external link, **🖼️ Google Images slideshow ↗** (<https://google-images-slideshow.fly.dev/>). It opens in a new tab and menu search finds it.
- 📌 Kanban: FDE40 done.

## 0.7.77 · 📖 Script v5: a friendly story in plain words (§5.4)

- 📖 The whole voice-over now reads like a story told to a friend, in everyday words, saved as a new script version **v5 · Friendly story (plain language)**. The older versions stay in the version list on `/script`.
- ✍️ The two `/script` notes are applied: the S1 preview line is simpler with no brackets, and S4's "who does this well" is friendlier.
- 🧾 Same facts as before; only the wording changed. The voice-over, render and frames follow the new text through `/dependencies`.
- 📌 Kanban: FDE39 done.

## 0.7.76 · 🔑 Read-aloud key setup on `/prerequisites` (§8.0, §17.1)

- 🔑 `/prerequisites` has a **Read-aloud voices (OpenRouter)** row and a checklist step: make the key, store it in Key Vault `openrouter-api-key` without showing it (`read -s`), copy it to the Fly secret `OPENROUTER_API_KEY`, then run 🧪 Test voices.
- 📚 The same steps are in spec §8.0.
- 📌 Kanban: FDE36 (put the key on Fly) moves to doing; FDE38 done.

## 0.7.75 · 🧪 Test voices on the focus view (§17.1)

- 🧪 `/script?view=focus` has **🧪 Test voices**: it reads one short line with Kokoro, Fish Audio and HeyGen on the server and shows ✅ (time, size, direct or OpenRouter) or ❌ with the exact reason, plus ▶ Play to hear it. `?test=voices` runs it when the page opens; `POST /api/tts/test` gives the same answer.
- 🔊 The focus view has the voice picker too, and its 🔊 Read / Read all highlight each word as it is read.
- 📌 Kanban: FDE37 done.

## 0.7.74 · 🐟🎙️ Fish Audio and HeyGen read-aloud voices + word highlight (§17.1)

- 🔊 Highlight text on any page and pick a voice: **🔊 Kokoro**, **🐟 Fish Audio S3 Pro (free)** or **🎙️ HeyGen Voice Turbo (free)**. The dock's 🔊 Read has the same voice picker.
- ✨ The word being read lights up in the page as the voice speaks it.
- 🔑 Keys come from Azure Key Vault (`tools/coproducer/env.sh`) on the Mac and Fly secrets on the site; only the free models are called. `GET /api/tts/providers` shows which voices are ready.
- 📌 Kanban: FDE35 done; FDE36 (put the keys on Fly) for the creator.

## 0.7.73 · Opening a page marks it ⏳ in progress in the menu (§5.7.2)

- 👀 When you open a page, its side-menu icon turns ⏳ in progress by itself (a ✅ done page stays done), and the state is saved on the server, so it shows on every browser and device.
- 🐛 Fix: a fresh browser (or the desktop browser pane) used to overwrite the menu states saved elsewhere, which is why most pages showed 😴. Visits and clicks now change only their own page (`/api/menu {visit}` / `{patch}`).
- 🧠 Lesson L33 added. 📌 Kanban: FDE34 done.

## 0.7.72 · ⚠️ Risks page in Producer Controls (§31)

- ⚠️ New page `/risks` (🎛️ Producer Controls, after Maturity matrix): a risk register with ten seed risks from the maturity analysis (scaffold gravity, A-roll blocking FDE6, no viewer numbers, hand-triggered AI, untested monetization) and from the project rules (unverified claims, private details on the public site, AI spend, local runs writing to the live site, the one-person pipeline).
- 🔥 Likelihood × impact heat map; per risk: pickers, status (🔴 open · 👀 watching · 🛠️ mitigating · ✅ closed), owner, early sign, what to do, and your note, all saved on the server (`/api/risks`).
- ➕ Add your own risks (removable with a second click); 📋 Copy register as markdown.
- 📌 Kanban: FDE32 done.

## 0.7.71 · 🔬 Analysis at the bottom of `/maturity` (§30)

- 🔬 New **Analysis** section under Summary & feedback: the creator's outside review of the 2026-12-19 table (scaffold gravity, A-roll off the critical path, one AI loop that fires by itself, three real-world numbers to fill next).
- 📄 It is included in the table + summary PDF and in Copy all, and in the spec record `spec/maturity/2026-12-19.md`.
- 📌 Kanban: FDE31 done.

## 0.7.70 · Maturity matrix in the spec + clear, update and PDF on `/maturity` (§30)

- 📚 The matrix is now part of the spec: `spec/maturity/2026-12-19.md` holds today's table (your levels and words, the AI estimate, status quo and next steps), the summary and the feedback. `node tools/spec/maturity-snapshot.mjs` writes the next one after each rating round.
- 💾 **Update** saves now and refreshes the summary; 🗑️ **Clear where you are now** deletes all notes (levels stay) after a second click, with ↩️ **Undo clear**.
- 📄 **Download table + summary (PDF)**: the table (every context unfolded) and the summary on light pages, via Save as PDF.
- 😀 The summary uses emojis: 🙋 you, 🤖 AI, 📡 live, ⬆️/⬇️ gaps, ✅/⏳ rated, and an emoji per feedback point. Feedback rewritten for 23 of 24 rated rows.
- 📌 Kanban: FDE30 done.

## 0.7.69 · `/maturity`: your status quo + Summary & feedback (§30)

- ✍️ The table's Status quo column now shows your own words where you have written them; hover to see them next to the AI's reading.
- 🧾 New **Summary & feedback** section at the bottom: you vs AI overall and per context, strongest and weakest rows, the biggest gaps and what is not rated yet, all live.
- 💬 Dated feedback on the creator's first self-rating (20 of 24 rows), stored in `public/data/maturity.json` `feedback` and included in Copy all.
- 📌 Kanban: FDE29 done; FDE22 (the creator's rating) moves to doing, with four rows and the first snapshot left.

## 0.7.68 · `/maturity` table: move columns, "You" and "AI estimated" (§30)

- ↔️ Drag any column header in the table view to change the column order (the five level columns move as one). The page remembers your order; **↺ Reset columns** puts it back.
- 🏷️ The level you pick now says **You**; the estimate says **AI estimated** (was "Current"). The overall pill and Copy all say "AI estimated" too.
- 📌 Kanban: FDE28 done.

## 0.7.67 · `/maturity` table says "Current" + Copy where you are now (§30)

- 🏷️ In the level 1–5 cells the gold marker now reads **Current** instead of "Claude".
- 📋 New **Copy where you are now** button under the table: copies just your notes, one line per row, grouped by context, with your level when set.
- 📌 Kanban: FDE27 done.

## 0.7.66 · Status quo column in the `/maturity` table (§30)

- 🔎 The table view has a **Status quo** column with each row's current text, cut to two lines. Hover a cell to read all of it, with the next step and how AI helps there.
- 📋 Copy table includes the status quo text as its own column.
- 📌 Kanban: FDE26 done.

## 0.7.65 · `/maturity` table folds, takes notes and copies (§30)

- ▾ The table view folds: click its title to fold the whole table, click a context (Build, Conceive, …) to fold its rows, or use Collapse all / Expand all. The page remembers which contexts you folded.
- ✍️ Every row in the table has its own note box. It is the same note as the card's "Where you are now" box below, so typing in either updates both and saves on the server.
- 📋 **Copy table to clipboard** sits at the bottom of the table and copies every row with your levels and notes, ready to paste into Google Sheets.
- 📌 Kanban: FDE25 done.

## 0.7.64 · 🔍 Search in the menu (§5.7.1) + 📊 table view on `/maturity` (§30)

- 📊 `/maturity` opens with a **table view**: every row with the five levels as columns, Claude's estimate in gold and your level in green, click a cell to set your level (it saves like the cards), plus Estimate, Live, You and your words; **📋 Copy table** pastes straight into Google Sheets.
- 🔍 The side menu now starts with a **Search pages…** box: type a page name, a group or what the page does ("voice", "thumbnail", "cost") and the menu shows the matching pages, best first, with their group. ↑/↓ and Enter open one, Esc clears.
- ⌨️ `/` or Ctrl/Cmd+K jumps to the search from any page (opening the side menu if it is closed); a **🔍 Search** button in the top bar does the same.
- 👁️ Pages hidden on `/menu` still appear in results, marked, so nothing gets lost.
- 🐛 The top-bar 📌 Mark current and 📄 Export PDF buttons no longer throw a console error when clicked.
- 📌 Kanban: FDE23 (menu search) and FDE24 (maturity table) done.

## 0.7.63 · UX audit round 2 built (UX-21–UX-30) + video production maturity matrix `/maturity` (§16.11, §30)

- 🤝 UX-21: **Ask Co-Producer** on every `/ux-audit` item (`window.CoProducer.ask`), and open audit items with an **Ask** button on the Co-Producer Stage tab.
- 🎓 UX-22: Co-Producer Learn rolled up into a maturity score (subject %, production %) on the Business Health card, the Stage tab, `/coproducer` and `/retro`.
- ⏱️ UX-23: the chosen delivery format sets a word target (150 wpm); `/script`, `/strategy`, `/okr` and Business Health show words now vs target with advice.
- 🔒 UX-24: a live **Before this page** strip on every page with each upstream page's readiness and the next step.
- 💾 UX-25: nine pages stop keeping a second copy in the browser (`browser-migrate.js` migrates once, then removes it); `/review` notes, history and images move to `/api/review-notes`; OKR status saves on the server; store writes are atomic.
- 🎬 UX-26: `/production` saves only to the server (retry + sendBeacon); `/prompter` settings save through `/api/layouts?kind=prompter`.
- 📦 UX-27: Mermaid vendored for `/workflow` (no CDN).
- 📣 UX-28: failing ad-readiness checks as a to-do list with owners, fix links and **Push all to Kanban**.
- 🔁 UX-29: audit items and Kanban cards stay in sync by `auditId`, forward-only.
- 🧩 UX-30: optional pages (`/avatar`, `/studio`, `/short`, `/canva`, `/animatic-render`) can be skipped per video on `/menu`; skipped pages leave readiness and the menus.
- 📶 New page `/maturity` (🎛️ Producer Controls): the creator's maturity matrix (Build · Conceive · Construct · Expand · Monetize) plus a new 🤖 AI context, Claude's dated estimate per row (overall 2.6/5), live evidence, a level picker and text box per row, **Copy all**, and snapshots.
- 📌 Kanban: FDE21 done (round 2 built); FDE22 added for the creator to rate the matrix and save the first snapshot.

## 0.7.62 · Close UX audit round 1 (UX-01–UX-20) and open round 2 (UX-21–UX-30) (§16.9, §29)

- ✅ Checked the creator's round 1 on the live Fly site: all 20 were selected on `/ux-audit` and shipped in v0.7.53; every page and API they touch (`/research` … `/coproducer`, `/api/research` … `/api/cost`) returned 200 and no old-video text ("3-minute explainer", "Trafiksiz", "11 scenes", "local-ai-vs-api", "kit v0.7.32") remained. UX-01–UX-20 now carry `status: "done"`, `round: 1`, `shippedIn`, `closedIn`, `verified` in `public/data/ux-audit.json`; the creator's notes stay.
- 🔁 `GET /api/ux-audit` closes seed-`done` items forward-only in the live store and moves the stepper to the first open item; `/ux-audit` shows a per-round summary and the live findings total instead of a fixed "20".
- 🆕 Round 2 (UX-21–UX-30): Co-Producer hand-off from `/ux-audit`, Co-Producer Learn maturity score, delivery-format script length target, live "Before this page" strip, retire leftover browser copies on 9 Mixed pages, shoot-day takes + prompter settings on the server, vendor Mermaid on `/workflow`, ad-readiness to-do list, audit ⇄ Kanban sync, optional pages per video.
- 🤝 §29 now records the Co-Producer objective as the yardstick for its backlog and links UX-21/UX-22; `CLAUDE.md` gains the Co-Producer traps (token-gated on Fly, E2B file mode).
- 📌 Kanban: FDE4 and FDE9 done (round 1 reviewed and smoke-tested); FDE21 added for round 2.

## 0.7.61 · Co-Producer objective at the top of `/coproducer` (§29)

- 🎯 `/coproducer` now opens with a 🎯 **Objective of the Co-Producer** card under the title: *keep the momentum and produce the video while learning about the scaffolding spec of video production and improving the maturity.*
- 📌 Kanban: FDE20 done (objective on the Co-Producer page).

## 0.7.60 · Co-Producer works on Fly.io via E2B + two-track Learn (§29)

- ☁️ Fly cloud mode: `Dockerfile` is now `node:22-bookworm-slim` + `@e2b/cli@2.23.0` (GNU `env -S` is needed by the CLI shebang; Alpine BusyBox failed) and `fly.toml` uses **512 MB** memory because the E2B CLI child OOM-killed the 256 MB VM; Fly secrets hold `E2B_API_KEY`, `DEEPINFRA_API_KEY`, `CLAUDE_CODE_OAUTH_TOKEN`, `OPENAI_API_KEY`, `GEMINI_API_KEY`, `KILO_API_KEY`, `GH_TOKEN` and `COPRODUCER_TOKEN` (Key Vault `coproducer-token`, never baked into the image). The panel stays available on Fly: `401 needsToken` shows **token required** and prompts; `/coproducer` adds a token card that retrieves/validates the token for the session and then runs the full config + live tests. `cpSetup()` reports `config.cloud` / `config.fileMode` and a `files` check.
- 📁 On Fly (`FLY_APP_NAME` set) file list/read/write/delete run inside the E2B sandbox repo at `/home/user/forward-deployed-engineer` via `cpE2B*`/`cpFiles*`, with the same path clamp, sensitive-path blocks, 512 KB cap and overwrite/delete `confirm:true`; locally they still use the Mac workspace. Coding tools stay installed in the `fde-coproducer` E2B template.
- 🧠 Learn tab now teaches two tracks: **🎯 Subject · Forward Deployed Engineer** (`CP_SUBJECT_CHECKPOINTS`: messy reality, human backpropagation, five-step loop, Delivery Pilots vs FDEs, small increments, AI-age context) and **🎬 Video production** (`CP_STAGE_CHECKPOINTS`), three checkpoints per stage each, with **All · Subject · Production** filters persisted in `dp_cp_learn_track`. Chat's system prompt and local fallback teach/offer both; subject answers use IDs `subject:<stage>:<i>`.
- ✅ Verification: local cloud-mode server (token + `FLY_APP_NAME`) read/listed/wrote/overwrote/deleted a file through the E2B sandbox and saved a subject checkpoint. **Live Fly verification:** Fly secrets set (names only: E2B/DeepInfra/Claude OAuth/OpenAI/Gemini/Kilo/GitHub/Co-Producer token); sandbox `i7qmh7vibvmvgb54e0mt1` created from Fly; `fde-verify` reported Node 22.24.0, Python 3.11.6, ffmpeg 5.1.9, Claude 2.1.353, Codex 0.179.0, Kilo 7.10.0, agy 1.6.1 and all keys set; `fde-bootstrap` updated the sandbox repo to v0.1.11; chat returned `OK` via DeepInfra; file list/read/write/overwrite/delete ran in the E2B sandbox with confirm guards; Learn returned 3 subject + 3 production checkpoints. Only missing optional part: Antigravity OAuth (FDE16, owner erdem).
- 📌 Kanban: FDE18 done (Fly Co-Producer + two-track Learn); FDE19 done (Fly secrets + live E2B verification).

## 0.7.59 · Cloud `/coproducer` shows clickable local Mac links (§29)

- 🔗 On Fly the `/coproducer` page now renders clickable **http://localhost:8080/coproducer** and **http://localhost:8091/coproducer** links in the local-only card and the **Open Co-Producer panel** message, with the command to start the local server, instead of a dead-end text message.

## 0.7.58 · Co-Producer setup & tests page `/coproducer` (§29)

- ⚙️ Added `public/coproducer.html` under **📚 Setup & Reference → 🤝 Co-Producer setup & tests**: safe configuration (env set/not set + Key Vault secret names, never values), required/optional/agent checks, **missing parts** with copyable fixes, and live tests (state/config, chat, sandbox status, sandbox exec + `fde-verify`, workspace file read). On Fly it shows the local-only banner and the static requirements instead of calling the gated API.
- 🚪 Added a click-to-open CTA and per-tab buttons (Stage · Chat · Files · Runs · Learn) backed by the new `window.CoProducer.open(tab)` / `.close()` / `.setTab()` hook in `public/assets/coproducer.js`.
- 🔌 Extended `GET /api/co-producer/state` with `config`, `checks`, `missing` and `setupSummary` from `cpSetup()` in `server.mjs`; chat self-tests send `{test:true}` so they skip history and return a clean `OK` provider check.
- ✅ Local verification: 4/4 required checks ready after resuming the sandbox; chat returned `OK` via `deepinfra:deepseek-ai/DeepSeek-V4.1-Flash-1214`; sandbox exec returned Node 22.24.0 / Python 3.11.6 / ffmpeg 5.1.9 and all tool versions; file read returned `package.json` v0.1.8. Remaining missing part: Antigravity OAuth (one-time `agy login --no-browser` in the sandbox).
- 📌 Kanban: FDE15 done (setup & tests page); FDE16 next (creator completes Antigravity OAuth in the sandbox and re-verifies Claude/Codex).

## 0.7.57 · v4 manifest draft render, previs mood boards + 6-scene VO (§4, §6)

- 🎬 Added `tools/render/draft-render.mjs` (zero npm deps): reads `public/previs/manifest.json` + Kokoro VO/word timings + generated previs mood boards, screenshots one 1920×1080 slide per caption beat with headless Chrome (captions drawn in the slide, so no libass needed), and writes `renders/<id>.mp4`, `<id>.json`, `<id>.captions.json` + `<id>.progress.json`. Rendered **`initial-format-v1.mp4`** (4:34, 89 slides, 77 caption cues, 1920×1080/30 fps, AAC audio) and extracted **40 storyboard frames** into `public/video/frames/initial-format-v1/` (indexed for `/frames`).
- 🎙️ Updated `previs.py` `PROMPTS`/`FEELING` for the v4 six scenes, regenerated the manifest (6 frames, `vo_audio` set), generated the 6 Kokoro VO MP3s + word timings (`public/video/assets/audio/`, copied to `public/previs/audio/`), and generated the 6 previs mood boards (`public/previs/generated/S1..S6.png`, DeepInfra FLUX-1-schnell, est. `$0.06`, `[CONFIRM]` price).
- 📒 Recorded the 6 images and 6 TTS clips in `public/data/generations.json` (`totalCostUsd: 0.06`) so `/generations` and `/cost` include them; `generate-captioned.mjs` now creates the audio directory; the previs `render` workflow command points at `draft-render.mjs`.
- 📌 Kanban: FDE13 done (VO + draft render + frames); FDE14 next (creator review of `/frames?v=initial-format-v1` and shot approval).

## 0.7.56 · Co-Producer right-hand panel + persistent E2B sandbox (§29)

- 🤝 Added the right-hand collapsible **Co-Producer** panel (`public/assets/coproducer.js`, `coproducer.css`, loaded by `nav.js` on every page) with **Stage · Chat · Files · Runs · Learn** tabs: live stage/next task/open kanban, DeepSeek via DeepInfra chat (deterministic local fallback), safe workspace file CRUD (protected paths, 512 KB cap, confirm before overwrite/delete), E2B sandbox controls (create/resume/pause/snapshot/kill) and command runs, and stage self-learning checkpoints.
- ☁️ Added `GET/POST /api/co-producer/*` routes in `server.mjs` (`state`, `chat`, `files`, `file`, `jobs`, `exec`, `sandbox`, `learn`) with a local-only gate (Fly returns 403 `localOnly` unless `COPRODUCER_TOKEN` is set), store migration for chat/jobs/learn/sandbox, and per-exec key injection with redaction.
- 🐳 Added the persistent E2B template `fde-coproducer` (`e2b/e2b.Dockerfile`: Node 22, Python, ffmpeg, gh, jq, rg, bubblewrap, Claude Code, Codex, Kilo Code, Antigravity, public repo snapshot) plus `tools/coproducer/env.sh`, `bootstrap.sh` (`fde-bootstrap`) and `verify.sh` (`fde-verify`). Keys come from Azure Key Vault at runtime; no secrets are baked in or written to disk. Kilo Code answered through `deepinfra/deepseek-ai/DeepSeek-V4.1-Flash-1214`; Codex answered with `CODEX_API_KEY`; Claude Code authenticated with `CLAUDE_CODE_OAUTH_TOKEN`; Antigravity CLI is installed and needs a one-time Google OAuth login (`agy login --no-browser`).
- 🩺 Added `agents` checks to `tools/setup/doctor.sh` and eval cases for missing Co-Producer tools and key non-leakage; `tools/kokoro/env.sh` + `start.sh` now fall back to Docker Desktop when the Samsung volume is absent; templates include `e2b/**`.
- 📌 Kanban: FDE12 done (Co-Producer + E2B); FDE13 next (Kokoro VO for 6 scenes + first draft render).

## 0.7.55 · Highlight & read with Kokoro on every page (§16, §17)

- 🔊 Added **🔊 Read with Kokoro** to the text-selection popup on every page: highlight any text, then listen to it through the shared `KokoroCtl` helper (click again or choose a new selection to switch, stop works from the dock).
- 🖱️ Added a **🔊 Read** button to the fixed feedback dock on every page that reads the current highlighted text (including opted-in `data-feedback` fields); both buttons fail soft with a toast when Kokoro is unavailable and stay hidden in print.
- ♿ Updated the selection popup layout to fit three actions, with a status toast while synthesising and clear offline guidance.

## 0.7.54 · Kokoro section readers on /competitor (§16.8, §17)

- 🔊 Added a **🔊 Read** button to every section heading on `/competitor` (premise, attention thieves, distraction points, our angle, reference videos, reference beats, attention defense, about) plus **🔊 Read all sections** / **⏹ Stop** in a toolbar.
- 📖 Each button builds clean spoken text from the loaded data (the distraction section follows the active All/High/Medium filter), highlights the section being read, shows a status line, and uses the shared `KokoroCtl` helper (`kokoro.js`); buttons and toolbar are hidden in print.

## 0.7.53 · Producer UX & Business Fixes (UX-01–UX-20) (§16.10)

- 🗄️ Added server-backed producer state and APIs: `GET/POST /api/research`, `/api/inspiration`, `/api/delivery`, `/api/script-notes`, `/api/previs`, `/api/avatar`, `/api/layouts`, `/api/iteration`, plus `GET /api/readiness`, `/api/business-health`, `/api/launch-readiness`, `/api/sanity`; `POST /api/strategy` now auto-ticks `script.strategy`; `/api/shotlist` saves reference picks/notes/edits; `/api/okr` saves ticks/rounds/notes; `/api/cost` and `/api/retro` include live cost rollups.
- 🧩 Added shared assets `public/assets/business-health.js`, `public/assets/launch-readiness.js`, `public/assets/delivery-format.js`, `public/assets/iteration-queue.js` and the local `public/assets/markdown.js` renderer; added `public/data/competitor-reference.json` and `public/data/competitor2-reference.json`.
- 🎬 Implemented UX-01–UX-20: server-saved research/inspiration/OKR/script/previs/avatar/layouts/runbook ticks, live competitor lines, delivery length/format selector, live design scenes + theme swatches, live B-roll counts, shared render-linked iteration queue, latest-render player download, live AI Studio stats, frames empty-state extract command, Launch Readiness bar, retro cost/cost-per-view, live menu/Critic readiness badges, cross-group menu moves, live sanity, Fly/Mac prerequisite badges, spec TOC, dependency overflow fix and AI asset/opportunity cost rollups.
- 🧹 Removed old template copy and legacy links (`Trafiksiz İstanbul`, `local-ai-vs-api-v1.mp4`, `11 scenes`, `3-minute explainer`, `Apo`, old repo path, old template repo fetches) and added dependency tooltips to every page via `nav.js`.

All notable changes to the Forward Deployed Engineer workspace. The app version is in `package.json` and reported by `/healthz`.

## 0.7.52 · Add Rationale, Plain Layman Language & Emojis on `/ux-audit` (§16.9)

- 💡 Added a top **Why this page exists (Rationale)** banner and a dedicated **`rationale`** field on all 20 recommendations (`UX-01`–`UX-20`) in `public/data/ux-audit.json` and `public/ux-audit.html` (also included in the copied feedback output).
- 😀 Rewrote all audit findings, pulse cards, filters, and the 55-page live scan table in plain layman terms with emojis (`👀 What looks wrong`, `💡 Why this matters`, `💰 Business & video impact`, `🗄️ Behind-the-scenes gap`, `🛠️ Plain-English fix`, `☁️ Saved on server`, `💻 Browser-only`).

## 0.7.51 · Full-Project 54-Page UX Scan & Bottom Copy Feedback Bar on `/ux-audit` (§16.9)

- 🔍 Expanded `public/data/ux-audit.json` to **20 recommendations (`UX-01`–`UX-20`)** covering **all 6 menu groups** (`🔎 Research & topic`, `✍️ Plan & Script`, `🎥 Shoot & Previs`, `▶️ Video & Review`, `🚀 Publish`, `📐 Spec & Ops`) rather than only the Spec menu.
- 🖥️ Added `scanProjectPages()` in `server.mjs` (`GET /api/ux-audit` → `pages[]`) and a filterable **Full Project Page Scan (54 Pages Live)** matrix on `public/ux-audit.html` reporting each page's persistence mode (`Server API`, `localStorage-only`, `Mixed`, `Static`), API calls, `localStorage` keys, and legacy drift hits.
- 📋 Placed the **Copy Feedback to Paste Here** bar (`#feedbackBottom`) at the bottom of `/ux-audit` with **Copy selected feedback**, **Copy ALL reviewed feedback**, and **Push selected to Kanban**.

## 0.7.50 · Producer UX & Business Audit (/ux-audit), Left-Menu Drag & Drop, and 8-Stage Workflow (§5, §12, §16.9)

- 🧭 Added `/ux-audit` (`public/ux-audit.html`, `public/data/ux-audit.json`, `GET/POST /api/ux-audit`) with live Business Layer + Backend State telemetry (`Why` score, `/cost` total, `/ads` readiness, script gaps, workflow stage, feedback, kanban, Review PDF sign-off) and a **one-by-one selectable recommendation flow** (`UX-01`–`UX-12`) with **Copy selected as prompt** and **Push selected to Kanban**.
- ⠿ Added **drag-and-drop sorting** directly on the left menu (`#sideNav` in `public/assets/nav.js` + `public/assets/site.css`) and `/menu` (`public/menu.html`), persisting to `POST /api/menu` and syncing the top menu immediately; also removed the duplicate `/generations` item in `nav.js`.
- 🔄 Added the missing workflow stages (**`research` Research & Topic**, **`review` Review & Critic**, **`retro` Retro & Learnings**) to `spec/workflow.json`, `spec/templates/starter/spec/workflow.json`, and `public/workflow.html` (UML Activity diagram + 8-stage breakdown), plus live `review-signoff` check in `server.mjs` and `public/data/kanban.json` sync.

## 0.7.49 · Reframe /competitor around Audience Attention & Competitor Distractions (§16.8)

- 🎯 Reframed `public/competitor.html` (`/competitor`) away from head-to-head video-vs-video competition toward **audience attention**: why viewers might click Prompt Engineering tutorials, No-Code AI hype, Career/Salary roadmaps, or 20+ minute tool walkthroughs instead of this video, plus all 7 specific competitor distraction points (`D1`–`D7`) and how our script (`S1`–`S6`) counters them.
- 📊 Added `public/data/competitor-attention.json` (`attentionThieves` + `distractionPoints`) with severity filters (`All`, `High`, `Medium`) and **📋 Copy distraction map**, and hid stale `[CONFIRM]` placeholder copy for `competitor2` when no shots exist.
- 📐 Documented **§16.8 Audience Attention & Competitor Distractions** in `spec/MASTER_SPEC.md` and `spec/REUSABLE_PATTERNS.md`.

## 0.7.48 · Script v4 from Nate Herk & Tech With Tim inspiration notes + prompt prefix (§16.6)

- ✍️ Created script **v4** in `spec/skills/claude-duet-video/example/script-ours.json` (and saved to `/api/scripts?doc=ours`), integrating all 10 inspiration notes from Nate Herk (`ypvVi0oITFw`) and Tech With Tim (`vLlIBT0HSSc`): low enterprise penetration, buying AI vs continuously paying for AI, closed-map planning, J-curve, value recognition specialist, multi-hat DevOps analogy, Delivery Pilot sign-off, AI handling integration/admin, OpEx vs CapEx value focus, and "Delivery Pilots open the map".
- 📋 Updated `buildPrompt()` on `public/inspiration.html` so **📋 Copy notes as prompt** starts with `"Add these to our script and create a new version"`.

## 0.7.47 · Inspiration-left / My-Notes-right layout, Copy prompt & Azure script sync (§16.6)

- ☁️ Generalized `syncMenuStateToAzure` into `syncJsonToAzure(blobName, payload)` in `server.mjs` and wired `POST /api/scripts` to sync `script-<doc>.json` to Azure Blob Storage (returning `azure` status in the response).
- 💡 Refactored `public/inspiration.html` (`/inspiration`) to show **Inspiration on the left** and **My Notes on the right** (`.note-ed` per beat, auto-saved to `localStorage`), removed the bottom script scenes dump, and added **📋 Copy notes as prompt** (`#copyTopBtn` & `#copyBtn`) to copy all picked inspiration notes into a single iteration prompt.

## 0.7.46 · Reverse-engineered animation format from `ypvVi0oITFw` on `/format`

- 🖼️ Downloaded `https://www.youtube.com/watch?v=ypvVi0oITFw` (`1280×720`, `30 fps`, `13:55`), extracted keyframes to `public/format-refs/`, and documented the 5 motion/layout patterns (Flow-Node Diagram, Frosted Glass Card, Blurred UI + PiP, Two-Tone Title + Staggered Bars, Lower-Third Floating Pill) on `public/format.html`.
- 🎨 Added a live adapted preview in our `FDE Midnight` colors (`#070d19`, `#38bdf8`, `#6ee7b7`, `#fbbf24`) and FDE + Delivery Pilot text, plus the 4-step HyperFrames/Animatic implementation breakdown and `S1`–`S6` scene mapping.

## 0.7.45 · Highlight-to-Script (`✍️ Add to script`) in selection popup & feedback composer (§16.6)

- ✍️ Added **`✍️ Add to script`** directly in the text-highlight popup (`#duetFbPop`) and inside the feedback composer (`#duetFbToScript`) in `public/assets/feedback.js`, opening a modal to append highlighted text to any scene (`vo`, `onscreen`, `visual`, or a new scene) via `POST /api/scripts?doc=ours`.

## 0.7.44 · Answers section at bottom of `/questions` & script `v3` (§16.1)

- 💡 Added **💡 Answers to Asked Questions** (`#answersSection`) at the bottom of `public/questions.html` with inline answer editing saved to `/api/questions`.
- ✍️ Updated `spec/skills/claude-duet-video/example/script-ours.json` (`v3`) from the 5 `/questions` feedback annotations (S1 cost/sales-point challenge, S2 `NASDAQ: PLTR` moved to lower-third, removed Gotham/Foundry line, added kitchen contractor analogy, made S3 friendlier and less technical) and marked all 5 feedback items `done`.

## 0.7.43 · Move Notes out of left menu to `#duetFbDock` (`🗒️ Note` next to `💬 Feedback`, §16.3)

- 🗒️ Removed `/notes` from the left sidebar (`public/assets/nav.js`) and placed a **`🗒️ Note`** button (`#duetNoteBtn`) directly next to **`💬 Feedback`** in `#duetFbDock` (`public/assets/feedback.js`), opening a quick-note modal (Enter to save to `POST /api/notes`, plus an `Open /notes →` link).

## 0.7.42 · Matching top/left menu colors, `😴` untouched state & Azure Blob state sync (§16.6)

- 🎨 Applied the shared `--g-color` group color palette to both the **top menu** (`.nav-group[data-group] .nav-drop-btn`) and **left sidebar** (`.side-group[data-sgroup]`).
- 😴 Upgraded left-menu item states to 3 states: **`😴`** (untouched / never visited), **`⏳`** (`doing`, auto-set on page visit), and **`✅`** (`done`).
- ☁️ Added `syncMenuStateToAzure(menu)` in `server.mjs` to persist `menu-state.json` to Azure Blob Storage whenever `AZURE_MENU_SAS_URL` or `AZURE_SAS_URL` is configured.

## 0.7.41 · Value Proposition page (`/framework`) & `/questions` version switcher + inline questions (§16.1, §16.1b)

- 💎 Renamed `/framework` to **💎 Value Proposition** (`nav.js`, `public/framework.html`) and updated it with the audience value proposition for the Forward Deployed Engineer video (audience segments, Before vs. After viewer transformation, and script links).
- ❔ Fixed `/questions` (`public/questions.html`) loading bug (`SaveStatus.pill` instead of non-existent `SaveStatus.mount`), added `#verSelect` to switch between saved script versions, and rendered asked questions directly under each scene (`.scene-qs`).

## 0.7.40 · Left-menu hide feature & multiple inspiration scripts on `/inspiration` (§16.6)

- 👁️ Added `.side-hide` (`👁️`) on left-menu items (except `/menu`) in `public/assets/nav.js` & `public/assets/site.css`, persisted via `POST /api/menu { hidden }`, with an `#sideUnhideAll` footer button to restore hidden items in one click.
- 💡 Added `public/data/inspiration-scripts.json` (Nate Herk `ypvVi0oITFw` + Tech With Tim `vLlIBT0HSSc`) and `#refPicker` on `public/inspiration.html` to switch between multiple inspiration scripts side-by-side.

## 0.7.39 · Simplified `/questions` to Script-only + Copy all questions (§16.1)

- ❔ Simplified `public/questions.html` to show only the **✍️ Script** section (removed the Questions and Infographics columns), added an inline quick-ask bar (`Enter` to add, saved to `/api/questions`), and added **📋 Copy all questions** to copy all asked questions to the clipboard.

## 0.7.38 · Add note feature on `/notes` (`GET/POST /api/notes`, §16.3)

- 🗒️ Added **➕ Add note** form on `/notes` (`public/notes.html`) backed by `GET/POST /api/notes` in `server.mjs`, persisting runtime markdown notes in `DATA_DIR/notes/` and metadata in `store.notes` (merged with `public/data/notes.json`).

## 0.7.37 · Top-level menu completion counts, battery visual & server-persisted state (§16.6)

- 🔋 Added live `done/total` completion counters and a CSS **battery visual** (`.menu-battery` + `.menu-battery-fill`) to every top-level menu header in both the top bar (`.nav-drop-btn`) and the left sidebar (`.side-head`).
- 💾 Persisted left-menu item `⏳`/`✅` completion states on the server via `GET/POST /api/menu` (`store.menu.done` in `server.mjs`) in addition to `localStorage`.

## 0.7.36 · Live Fly.io links in `README.md` (§16.7)

- 🔗 Added live Fly.io links (`https://forward-deployed-engineer.fly.dev/`, `/research`, `/script`, `/notes`, `/healthz`) to `README.md`.
- 📐 Documented **§16.7 Live Fly.io Links in `README.md`** in `spec/MASTER_SPEC.md` and `spec/README.md`, and updated `spec/templates/tokens.json` so `forward-deployed-engineer` tokenizes to `{{APP_NAME}}`.

## 0.7.35 · Feedback Enter-save, colored left menu + ⏳/✅ toggles, themes & batch feedback

- ⌨️ **Feedback popup Enter-to-save:** Pressing `Enter` (without `Shift`) in `#duetFbNote` (`public/assets/feedback.js`) now saves immediately.
- 🎨 **Colored left menu + ⏳/✅ state toggles + top-right theme switcher:** Each left-menu group in `public/assets/nav.js` & `public/assets/site.css` has a distinct `--g-color` and lighter top-level header, every item has a clickable `⏳`/`✅` toggle, and `#themePicker` in the top-right switches between per-video themes (`fde-midnight`, `studio-gold`, `palantir-obsidian`, `pilot-amber`, `daylight`).
- 🧭 **Menu:** Moved `Reverse response: what to shoot` into **✍️ Plan & Script** (`nav.js`).
- 🗒️ **Notes & Script:** Added `public/notes/contractor-syndrome-delivery-pilots.md` (`public/data/notes.json`) and updated `spec/skills/claude-duet-video/example/script-ours.json` (`v2`) with all 16 research annotations.

## 0.7.34 · Universal Export PDF across all pages (§5.1) & generic spec/README.md

- 📄 Added `📄 Export PDF` + `@media print` light-theme rules to standalone pages without `nav.js` (`index.html`, `public/video/player.html`) and updated `/script?view=focus` button label to `📄 Export PDF` so every user-facing page supports PDF export.
- 📐 Updated `spec/MASTER_SPEC.md` §5.1 to require standalone pages without `nav.js` to carry their own `📄 Export PDF` control and `@media print` rules.
- 📖 Made `spec/README.md` generic for any new video production project and added a top-level copyable prompt at the top of `spec/README.md`.

## 0.7.33 · Bidirectional Research ↔ Script References (§16.5), Palantir & Delivery Pilot research

- 🔗 Added **§16.5 Bidirectional Research ↔ Script References**: `researchRefs` on script scenes (`server.mjs` `sanitizeScenes`, `public/assets/script.js`, `public/script.html`) link directly to `/research#<anchor>`, while `/research` sections link back to `/script#scene-<id>`.
- 🔎 Updated `/research` (`public/research.html`) to answer **What**, **Why**, and **How** Forward Deployed Engineers work (human backpropagation), plus **What is Palantir?** (NASDAQ: PLTR, Gotham, Foundry, AIP) and why **Delivery Pilots** are needed to test in small increments before full FDE deployment (`https://youtu.be/GBkT19uH2RQ`).
- 🗒️ Added `public/notes/palantir-delivery-pilots.md` and registered it in `public/data/notes.json` for `/notes`.
- ✍️ Authored the initial 6-scene script in `spec/skills/claude-duet-video/example/script-ours.json` with `researchRefs` on every scene.

## 0.7.23 · Menus by usage, two-way page links, voice clone

- 🧭 Menu layout 2: the groups follow the production order (🔎 Research & topic → ✍️ Plan & Script → 🎥 Shoot & Previs → ▶️ Video & Review → 🚀 Publish → 📐 Spec & Ops), and pages are ranked by how often they were used on this video. Feedback hub, Changes, Kanban and Menu manager moved to 📐 Spec & Ops. An order saved for the old layout is dropped once. Spec §5.7.
- 🔗 A flow bar under the menu on every production page: ← previous step · next step → and related pages, always linked both ways (`mountFlowBar` in `nav.js`). Spec §5.7.
- 🗣️ `/tools` gets the creator's voice clone (<https://github.com/rifaterdemsahin/voice-clone>) for audio gaps that were never recorded, with the steps. Spec §23 and §22, checkpoint G2, lesson L31.

## 0.7.22 · Spec updates page with the rationale

- 📜 New `/spec-updates` page (📐 Spec & Ops): every spec version from 0.1.0 to 0.7.22, with what changed, **why**, what prompted it, the sections and the PR. Updates still waiting on the A-roll branch (0.7.15, 0.7.16, 0.7.20, 0.7.21 with the review-round section) are marked ⏳. `public/data/spec-updates.json`. Spec §26, §11.
- ✅ `npm run check` fails when a CHANGELOG version has no entry with its reason (`tools/spec/coverage.mjs`).
- Version note: 0.7.20–0.7.21 are used by the A-roll branch (PRs 40, 41).
## 0.7.21 · Spec: how one review round becomes the next render

- 📐 New spec §25 **one review round → the next render**: which technique answers which kind of review note (cut out, repeated line, audio gap, key and hair, silent talent, slide text, generated clip, real community page, slide on the wrong line), the order of work, and a delegation prompt for the next round, with the v9 → v10 round as the worked example.

## 0.7.20 · A-roll render v10: clean key, no gaps, the creator's 13 notes

- 🎬 New render `initial-format-v10` from the 13 review notes on v9: the marked cuts are out, the doubled line is gone, silences are trimmed, and slides come up on their own line.
- 🟩 New green-screen key against a clean plate (`tools/render/aroll-key.py`): the head and hair stay whole with a light behind them. Spec §23, lesson L27.
- ✂️ `tools/render/tighten-cutlist.mjs` and `time-cutlist.mjs`: pauses measured on the waveform, frame-exact pieces, repeated lines reported (L28).
- 🧭 `aroll-render.mjs` refuses a slide whose line is not spoken, has `--plan`, dissolves between talent and slides, and plays generated clips inside a slide (L29).
- 🚢 Cruise ship and canoe paddle clip (Canva, no text in the picture), proposed on /frames; three real Skool captures with names and faces blurred (L30).
- 📐 The spec now names `/api/generations.zip`, `public/data/generations.json` and `tools/fal/broll-gen.mjs`.

## 0.7.19 · Studio: better key with the setup you have

- 🟩 `/studio` now opens with a **Better green-screen key with the setup you have now** card: zoom to 50 mm so the frame fits the 2 m screen, step forward from 0.55 m to about 1.15 m (positions for talent, boom, key light), screen lights from the sides instead of right behind the talent, the side light as a hair light, the Ninja waveform check (screen flat at 40–50 %), clothes and hair; plus which render to-do items a better shoot removes (only the key). Spec §5.5.1, lessons L14/L15.

## 0.7.18 · Checkpoints page, deploys from GitHub, Home studio

- 🚦 New `/checkpoints` page (📐 Spec & Ops): the four gates on their own, each check linking to its lesson on `/lessons`; `/lessons` keeps the register and the issue inbox. Shared client `public/assets/lessons.js`. Spec §21.
- 🚀 Every merge to `main` now deploys from GitHub Actions (`.github/workflows/fly-deploy.yml`: `npm run check` → `flyctl deploy` → waits for `/healthz` to report the new version) with the repository secret `FLY_API_TOKEN`, so the Mac no longer has to stay awake (lesson L03 closed). Spec §10.
- 📐 Full spec audit of the project (all 36 PRs, the project chat and the A-roll branch): new §22 **where work runs** (cloud agent, the Mac through Remote Control, GitHub Actions, a delegated local agent), §23 **A-roll from the shoot to the first render** (the delegation prompt, sync, key, cut, caption and edit-log defaults from the first A-roll renders), §24 **spec coverage check** (`tools/spec/coverage.mjs` in `npm run check`); six unnamed files added to `REUSABLE_PATTERNS.md`; lesson L26.
- 🧩 The new-video kit now carries `.github/workflows/`, `public/assets/*.html` (the Studio planner) and `tools/**/*.py` (thumbnail compositor, comic lettering, kokoro-onnx VO) (`spec/templates/tokens.json`, `templates.mjs`).
- 🔒 The deploy workflow installs flyctl 0.5.36 from the official release, checked against its SHA-256, instead of `superfly/flyctl-actions@master`, so nothing unpinned runs beside the Fly token.
- 🏠 Shoot-day location defaults to **Home studio**; a one-time store migration replaced the saved street name, and the old name is gone from the changelog (lesson L17 closed). Spec §5.6.

## 0.7.17 · Lessons & prevention system

- 🧠 New `/lessons` page (📐 Spec & Ops): **four gates** every video passes (G0 before the script, G1 before the shoot, G2 after the shoot, G3 before anything goes online) with saved ticks and notes, a **📥 issue inbox**, and the **lessons register**: 25 lessons from this video (deploy target, Fly limit, Mac asleep mid-deploy, keys in chat, blocked hosts, thumbnail rounds, unverified 92%, screenshot hygiene, script edits after VO, delivery drift, sync, template room, green spill, lens wider than the screen, checklist growing piecemeal, location privacy, template leftovers, caption terms, cut rules…), each with root cause, prevention and the file that enforces it. `/api/lessons`, `public/data/lessons.json`, spec §21, `spec/LESSONS.md`.
- ✅ `npm run check` validates the register (`tools/spec/lessons.mjs`): enforcing files exist, every partly/open lesson has a gate check, `spec/LESSONS.md` is in sync.
- 📐 Spec: §21 added; §7 starts with G0 and runs G1–G3; §10 adds the lesson check and `caffeinate` deploys; header and §19 links now name this workspace. AGENTS.md gets a **Project facts** table (deploy target, Key Vault, repo path, Mac-only steps, standing rules). Workflow: gate tasks in the script, shoot and publish stages.
- Version note: 0.7.15–0.7.16 are used by the unmerged A-roll render branch.

## 0.7.16 · Review feedback learner, /generations ledger, 1.1x v6 A-roll render

- 🧠 Skill: added `spec/skills/review-feedback-learner/SKILL.md` to extract reusable production rules from `/review` bulk feedback into `spec/MASTER_SPEC.md`.
- ✨ Generations: added `/generations` (`public/generations.html`, `public/data/generations.json`) listing every AI-generated music, SFX, and B-roll asset with model, cost, prompt, and rationale. Spec §6.
- 🎬 Review UI: added Subtitle cue jump dropdown (`#subSel`) and Sound Effect audition dropdown (`#sfxSel`) to `/review`, defaulting to `initial-format-v6.mp4` (`14:53`).
- 🎞️ Render v6 (`tools/render/aroll-render.mjs`, `tools/render/slides.mjs`): `1.1x` speed-up, silence-trimmed (`> 0.42 s` gaps removed), last-take-only cuts, zero-stretch aspect-matched A-roll with hands-out-of-box framing, smooth `ffmpeg`-synthesized SFX, script-corrected non-overlapping red-in-white captions, blurred `.ghost` previews, and 9 new review-requested visual slides.

## 0.7.15 · Early fal.ai music & SFX, zoomed A-roll key, word-animated red-in-white captions

- 🎵 Sound & Music: `tools/fal/music-and-sfx.mjs` generates the ambient music bed (`cassetteai/music-generator`) and transition SFX (`whoosh`, `pop`, `hit` via `cassetteai/sound-effects-generator`) early on for initial renders, mixed with ducking at `-14 LUFS` in `tools/render/aroll-render.mjs`. Spec §6.
- 🎬 A-roll & Subtitles: `tools/render/aroll-render.mjs` zooms in on the talent (`crop=480:528:755:410`), fixes hair/head keying (`chromakey=0x8be44d:0.12:0.03` + `despill`), keeps `.lower` bars clear of the A-roll panel, and renders word-by-word animated **red-in-white** captions from Whisper word timestamps (`initial-format-v5`). Spec §2, §6.

## 0.7.14 · Reverse response: how we decide what to shoot

- 🔎 Research menu: 🎯 **Reverse response: what to shoot ↗** links to <https://reverse-response-marketing.fly.dev/>, the creator's tool for deciding the next video's topic. Spec §16.4.

## 0.7.13 · Your studio layout saved

- 🟩 Studio: **Your Layout** is now the real room as exported on 16 Dec (desk behind the camera side, TV on the left wall, pegboard on the right wall, boom bar over the talent); the export is kept in `spec/studio/layout-2026-12-16.txt`. Spec §5.5.

## 0.7.12 · Face and hands hints, outside-noise check, "deployed … ago"

- 🎭 Prompter: every delivery cue now says how to show it on camera, `[🙂 face … · ✋ hands …]` (`face` / `hands` in `spec/render/emotions.json`, 85 sentences), on screen, in 📋 Copy for Elgato (where the cue changes) and in the PDF. Spec §5.3.
- ✅ Production: 🔇 outside noise check (👶 crying kids, 🐕 dogs, 🚧 building work, 🚗 traffic, 🔔 doorbell, 📵 phone silent, 🪟 window shut while rolling), 30 steps. Spec §5.6.
- 🦶 Footer: `App vX · deployed <time> · machine N : Deployed 14 minutes ago`, refreshed every minute. Spec §5.

## 0.7.11 · Real studio room and Sony ZV-1, red-light check, Clear

- 🟩 Studio: the room is now 2.10 m × 3.30 m; the camera is the Sony ZV-1 with its 24 / 35 / 50 / 70 mm (full-frame equivalent) zoom cone (horizontal FOV = 2·atan(18/f)) and a frame-width readout at the talent; new gear: 🪑 desk, 📺 TV, pegboard and overhead boom bar (resizable length); the door is hinged at the right wall so it opens flat to the wall (with a diagnostic). A layout saved for the old 2 m × 4 m room is scaled into the new one once. Spec §5.5.
- ✅ Production: 🔴🔴 see both red lights (Zoom H1n audio, Ninja V5 video) before the script rolls (29 steps); 🧹 Clear empties the whole board (ticks, notes, every scene's status and takes) after a confirm. Spec §5.6.

## 0.7.10 · Four more shoot-day checks

- ✅ New steps: 📅 check the next meeting (record after a long one), 🔌 cables to the Ninja V5 and Zoom H1n without moving them, 🖥️ front and side confidence monitors, 🟩 green screen key test on the test shot (28 steps). Spec §5.6.

## 0.7.9 · Checklist saves for sure, shoot day auto-fill, more checks

- ✅ The shoot-day checklist saves at once (device copy + server, flushed when you leave the page) and shows ✅ Saved. Spec §5.6.
- 📅 Shoot day fills itself with today, the current time and the studio location; 🕒 Now resets the time.
- New steps: 🍵 tea in the room, 📝 pen and paper, 🎥 visual test shot, 🎙️ audio check, 🖥️ confidence monitor check (25 steps).

## 0.7.8 · Studio image shows form values

- 🖼️ Export to image now keeps typed text, sliders and selections (the Selected item name and rotation were blank). `dom-to-png.js` copies form state. Spec §5.5.

## 0.7.7 · Shoot-day checklist, Studio export to image

- 🎬 Production: the checklist is now your shoot-day routine, in your order (power up, prompter & monitors, lights, set & camera, wrap up, pages to open) with links to the Prompter, Frames and Studio pages, a done count and ↺ New shoot day. Spec §5.6.
- 🟩 Studio: 🖼️ Export to image saves the floor plan, spacing telemetry and studio check as a PNG (`public/assets/dom-to-png.js`, no library). Spec §5.5.

## 0.7.6 · Copy the script for Elgato Prompter

- 🎙️ Prompter: **📋 Copy for Elgato** copies the script as plain text (scene markers, one sentence a line, emoji cues when Emotions is on, the picked scene only when filtered), ready to paste into Elgato Prompter. Spec §5.3.

## 0.7.5 · Key Vault prerequisite, ElevenLabs voice-over

- Prerequisite: store the fal.ai key in Key Vault from a terminal without showing it (`read -s … az keyvault secret set …`), on `/prerequisites` and in spec §8.0, with the rotation rule.
- The 🎧 Prompter player gets the ElevenLabs voice-over (fal.ai, voice Daniel) once generated on the Mac.

## 0.7.4 · UML dependencies, voice-over player

- 🕸️ `/dependencies` now draws a UML dependency diagram; click any connection to leave feedback on it (saved to `/feedback`). ElevenLabs voice-over and the Prompter are boxes in it. Spec §5.4.
- 🎧 `/prompter` gets a mobile-friendly voice-over player: big play button, scene chips, scene and full MP3 downloads, ElevenLabs or Kokoro voice, the prompter follows the scene. New `tools/fal/elevenlabs-vo.mjs` makes the ElevenLabs MP3s through fal.ai. 🖨️ Frames PDF link on the Prompter. Spec §5.3.

## 0.7.3 · Studio, Production, page visibility

- 🟩 Studio page in Previs & B-roll: the 2 m × 4 m green screen A-roll room planner (drag and rotate gear, lens field of view, diagnostics, export feedback); your last layout is kept. Spec §5.5.
- 🎬 Production page in Previs & B-roll: the shoot-day board with day details, gear check and every scene's status, takes and best take, saved to the site. Spec §5.6.
- 🧭 Menu manager: 👁 Visible / 🙈 Hidden per page hides it from both menus (the URL still works). Spec §5.

## 0.7.2 · Prompter emotions, full-text PDF

- 🎭 Every sentence of the script has a delivery cue (emoji + emotion, `spec/render/emotions.json`). The Prompter shows it above each sentence (🎭 Emotions toggle) and the ⬇ PDF prints the emoji beside a grey cue line. Emoji images come from `tools/script/render-emoji.mjs`. The PDF carries the full text of every scene. The dependency map checks that every sentence has a cue. Spec §5.3, §5.4.

## 0.7.1 · Prompter PDF, script dependency map

- 🎙️ Prompter: **⬇ PDF** button, a big-type A4 reading copy of the latest script (`/api/prompter.pdf`, follows the scene filter and framing toggle). Spec §5.3.
- New 🕸️ Script dependencies page in the Spec & Ops menu: a live map of every place the script feeds (screenplay, seed JSON, live script, voice-over, render, frames + Review PDF, sign-off, publish), each box in sync or stale, with its update command (`/api/dependencies`). New `tools/script/push-script-version.mjs` saves the edited script as a new version on the site. Spec §5.4, AGENTS.md.
- Script edits from the prompter feedback: S1 "…work with universities, which failed both times.", S2 "real agents with AI", S9 "watch the upcoming video for it." S1, S2 and S9 re-voiced; new render initial-format-v3 with frames as the frames candidate.

## 0.7.0 · Prompter

- New 🎙️ Prompter page in the Previs & B-roll menu: a teleprompter on the latest script version, one sentence a line, scene headings with framing notes, speed in words per minute, size, mirror, full screen and keyboard control. Spec §5.3.

## 0.6.9 · Online gate: Review PDF sign-off

- Guardrail: a render goes online only after Erdem confirms its 🖨️ Review PDF. `/frames` has ⏳ Confirm Review PDF (`/api/review-signoff`), the workflow gets `publish.review-pdf-ok` before the upload, and `/videos` and `/short` show a 🔒 banner until it's confirmed. Spec §6, AGENTS.md.

## 0.6.8 · Simple frames print, arrow keys

- 🖨️ Review PDF: a simple A4 print, four frames a page with big timecodes, the spoken line, your notes and a tick box (23 pages, 2.9 MB, was 87 pages / 11 MB). The detailed deck is still there as ⬇ X-sheet PDF. Browser print of `/frames` is now white and two-column.
- ↓ / ↑ move between frames anywhere on the page; Space plays the current one with sound. Spec §6.

## 0.6.7 · Player waits for the sound

- The cell player shows "⏳ Loading…" and holds the picture until the audio is ready, so the first play no longer jumps back. Frame images carry the extraction time in the URL, so re-extracted frames show at once despite the browser cache.

## 0.6.6 · Cell player, faster frames

- `/frames`: each card gets a cell player under START / MID / END: live view, ▶ Play with audio, scrub with START / MID / END markers, 0.5×/1×, Loop, ±1.5 s around the cut.
- Faster: 960 px `-sm.jpg` copies for the board (12 MB → 2.7 MB for v2), light thumbnail copies, ETag/304 on every file, a day's browser cache for media, render video not preloaded. Spec §6.

## 0.6.5 · Title and thumbnail on the frames

- `/frames` opens with a title & thumbnail card: the video title (with character count), the YouTube thumbnail at full and search-result size, and frame 1, plus a feedback box for them. Spec §6.

## 0.6.4 · START / MID / END open in the modal

- Clicking a START, MID or END pose on `/frames` opens it large in the media modal (live pose at that time, caption with timecode, frame and line; ◀ ▶ through the three). `MediaModal.openNode()` added. Spec §5.2.

## 0.6.3 · Frames card layout, media in a modal

- `/frames` card: the X-sheet panel moves directly under the frame still and gets a wider 4-column grid (every field visible without scrolling); the START / MID / END strip moves to the right column under the feedback box.
- Images and videos open in a modal popup on `/frames` and `/shotlist` (`public/assets/media-modal.js`): shot strip, B-roll stills, ▶ Full render. Spec §5.2 + §6.

## 0.6.2 · Lettered comic panels

- The three S1 comic panels were regenerated text-free at 1920×1088 (fal.ai) and lettered in `tools/render/letter-comics.py` (banner, REJECTED / DENIED stamps, THUD!, BOING!, "AI Agents & MCP", "Syllabus 2014"). They replace the first drafts on `/frames?v=initial-format-v2` as 🟣 proposed.
- Spec §6: generate comic and illustrated shots without text, then letter them in code.

## 0.6.1 · Generated shots proposed in the frames

- Four fal.ai drafts from the screenplay (S1 T-Rex lecture, attempt #1 rejected, attempt #2 denied; S3 overhead sketch) added to the shot list as 🟣 proposed; they show in the `/frames?v=initial-format-v2` shot blocks and stay out of the render until approved. Canva was tried first (one image made, then credit cooldown). The fal key is in Key Vault only.

## 0.6.0 · Exam prep, screens in the frames, shot gate

- Skool Exam Prep captured (q56 lesson + the Animated Questions list: 57 animated exam questions, q1–q58) and added to the shot list for S3.
- New `screen` slide: the shot-list screenshots now appear in the frames (S1 LinkedIn certificate, S3 exam prep, S5 error handoff, S7 classroom + Module 3). Frames candidate `initial-format-v2`; `/review` keeps v1 current until the frames are approved.
- `/shotlist` lists the 22 animations the render created, per scene, with timecodes (`tools/render/sync-shotlist-animations.mjs`).
- Spec §6 guardrails: shot gate (proposed → frames approved → render) and generated shots (Canva first, fal.ai second, key only in Key Vault, no likeness or logos, generator labelled). `/frames` shows proposed shots with a 🟣 badge.

## 0.5.1 · Cleaner Skool screens

- Skool screenshots cropped to the content: no unread badges, no other community icons; the "todo: video would be placed here" line removed from both lesson screens.

## 0.5.0 · Frames first, Skool + LinkedIn screens in the shot list

- Spec §6: review `/frames?v=<render>` before the render on `/review`; new workflow task `frames-review`.
- Captured in Erdem's Chrome: Delivery Pilot classroom certification courses, CCA Module 3, the Error handoff formatting lesson, and the LinkedIn certifications panel (cropped: no ads, no other people). In `public/video/assets/broll/screens/` and the shot list (S1 certificate proof, S5, S7, S8).
- `/shotlist` shows a B-roll entry's still, source and capture date; `public/video/scenes.json` now carries the 9 scenes of initial-format-v1.

## 0.4.3 · Solid green on the thumbnail

- "92%" and the tick are kept whole in front of the shadow (the text mask now includes green letters), so they no longer look patchy.

## 0.4.2 · Thumbnail polish

- Jacket fades out sideways before the headline (no hard vertical edge); PASSED letters sit on top with a soft shadow (no square notch).
- Rebuilt left shoulder slopes out from the collar and is smoothed (no ragged edge); stray fragments removed.

## 0.4.1 · Thumbnail fixes

- The shoulder no longer covers the "P" of PASSED: panels and headline sit in front of the face.
- No hard jacket edge on the left (the hidden shoulder is rebuilt) and no fade in mid-air (the body runs off the bottom edge).
- No dashed outline left around the face.

## 0.4.0 · Thumbnail with Erdem's face (MASTER_SPEC §6)

- `/review` and `/videos` show the new YouTube thumbnail: PROMPTS ❌ → AGENTS + MCP ✅ · PASSED 92%, with Erdem's cut-out face in place of the silhouette (no #OPENTOWORK ring, no YouTube icon).
- New `tools/render/compose-thumbnail.py` (rembg cut-out + clean-up + composite); sources in `public/video/assets/thumbnail/`.

## 0.3.1 · 🗒️ Erdem's four working docs on /notes

- Added to `public/notes/` and `public/data/notes.json`: the 9-scene screenplay (PDF) and three thumbnail concepts (What It Tests, Not About Prompts, Prompts vs Agents + MCP).
- The "Passed 92%" on the third thumbnail is marked `[CONFIRM]` until the score is verified.

## 0.3.0 · 🗒️ Notes page for working docs (MASTER_SPEC §16.3)

- New `/notes` page in the 🔎 Research menu, linked from `/research`: Erdem's working docs from `public/notes/`, listed in `public/data/notes.json`, with filter, download and in-page preview.
- `MIME` serves `.docx`, `.pptx`, `.xlsx`, `.csv`, `.jpeg`.
- Spec: new reusable pattern §16.3, §0 feature index, §5 nav, `REUSABLE_PATTERNS.md`, `AGENTS.md`.

## 0.2.0 · Initial render from the screenplay (initial-format-v1)

- `spec/render/screenplay.mjs`: Erdem's screenplay as 9 scenes (3 acts), spoken text verbatim, one beat list per scene (which visual shows from which sentence).
- `tools/kokoro/kokoro-onnx-vo.py`: Kokoro v1.0 voice-over without Docker (kokoro-onnx, voice `bm_daniel`), writing the §6 `<ID>.mp3` + `<ID>.words.json` contract. Sentence spans exact, word times estimated by characters.
- `tools/render/slides.mjs` + `tools/render/initial-format-render.mjs`: HTML slides screenshotted by Chromium (A-roll placeholders, comic panels, eras diagram, three engines, Pearson VUE sketch, domain lower thirds, MCP JSON, eval matrix, Skool and wins placeholders, career ladder, end screen) → ffmpeg MP4 with burned 8–12-word captions, −14 LUFS.
- Render `initial-format-v1` (10:09, 57 shots, 186 cues) is the current render on `/review`; `/frames` has 86 sentence frames.

## 0.1.0 · Created from the video kit (kit v0.6.0)

- Workspace generated with `node spec/templates/templates.mjs new`.
