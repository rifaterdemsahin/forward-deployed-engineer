# SETUP: claude-duet-video

## 1. Run the workspace locally

Requirements: Node 20+ (no npm packages needed).

```bash
cd claude-duet
npm start            # http://localhost:8080
```

Script versions are written to `data/scripts.json` (git-ignored). Delete that file to reset to the seed in `spec/skills/claude-duet-video/example/`.

## 2. Capture the app (your own account)

Record the phone walkthrough and the setup flow yourself, 1080 wide, with personal data blurred.

```bash
# Frames for the storyboard, one every 4.5 s
ffmpeg -i ~/Movies/claude-duet-walkthrough.mov -vf "fps=1/4.5,scale=360:-2" -q:v 4 public/storyboard/duet_%02d.jpg

# Web copy of the capture
ffmpeg -i ~/Movies/claude-duet-walkthrough.mov -c:v libx264 -crf 28 -preset slow -vf scale=540:960 -c:a aac -b:a 96k -movflags +faststart public/media/claude-duet-walkthrough.mp4
```

## 3. Transcripts and captions

The source transcript is already in the repo:

- `transcripts/script.md` (readable), `transcripts/script.txt` (plain), `transcripts/*.en.srt` (timed).
- The captions are automatic and noisy; see `spec/skills/claude-duet-video/example/transcripts.md` for the correction table.

To re-transcribe a new video:

```bash
python3 ~/.claude/skills/video-transcribe/transcribe_video.py "<URL>" --language en
```

## 4. Listening with Kokoro

Kokoro runs on your Mac (`:8880`). The workspace server proxies it at `/api/kokoro/speak` when you open `http://localhost:8080`, which is the reliable path for the 🔊 buttons.

On the hosted site (`https://claude-duet.fly.dev`) the server cannot reach your Mac, so the buttons show *Kokoro unreachable*. Two ways to listen there:

1. Open `http://localhost:8080/script?view=play` (local server, local Kokoro).
2. Use the right-click **Send to Kokoro TTS** Chrome extension, which POSTs the selection straight to `http://localhost:8880/v1/audio/speech` and plays the MP3. It needs host access to `http://localhost:8880/*` and the extension enabled at `chrome://extensions`.

Diagnose from `/kokoro`: **🩺 Scan** finds the first failing stage, **🔧 Fix** starts the container (`docker start` or `tools/kokoro/start.sh`), **♻️ Restart** restarts it, **🔊 Test voice** speaks a line, and **🧩 Test extension call** sends the exact extension request. Start/restart answer 501 on Fly by design.

### Tunnel the Mac to the hosted app

```bash
brew install cloudflared          # once
bash tools/kokoro/tunnel.sh --fly --test   # or: npm run kokoro:tunnel
```

It starts a Cloudflare quick tunnel to `127.0.0.1:8880`, checks `/health`, then runs `fly secrets set KOKORO_BASE=<url> -a claude-duet` and the app restarts. Keep the terminal open: Ctrl-C stops the tunnel and the hosted app loses Kokoro. The URL changes every run, so re-run with `--fly`. Anyone with the URL can call Kokoro; stop it when done. The current URL is written to the git-ignored `.kokoro-tunnel`, and `/kokoro` shows the live base.

## 5. Storyboard reference images (fal.ai)

```bash
export FAL_KEY="id:secret"                # this shell only; never write it to a file
node tools/fal/reference-images.mjs      # cheapest draft: fal-ai/flux/schnell, 4 steps
node tools/fal/reference-images.mjs --model fal-ai/flux/dev --force --only S2
```

Images go to `public/storyboard/refs/` with a manifest of model, steps, seed and prompt; `/storyboard` shows them per card. Draft on the cheap model and only step up when the scene, wording and composition stop changing — iteration is the cost, not the final image. Text-looking artifacts are expected; all words belong in the layout layer.

## 6. Face cam and own voice

Record each scene yourself, 1920x1080 landscape, 30 fps. Use the same mic for every take, 20–30 cm from your mouth. Name files by scene id (`S1_take2.mov`). Read from `/script`, teleprompter view, one scene at a time. No text-to-speech.

## 7. Deploy to Fly.io

The app needs a persistent volume so script versions survive redeploys.

```bash
fly auth whoami
fly apps create claude-duet                      # skip if it exists
fly volumes create dp_data --size 1 --region fra -a claude-duet
fly deploy -a claude-duet
fly status -a claude-duet
```

Check: `https://claude-duet.fly.dev/healthz` returns `{"ok":true}`.

If the app name is taken, pick another and update `app` in `fly.toml` and the links in `README.md`.

## 8. Verify before publishing

Every number in the script has a `[CONFIRM]` marker until it is checked against Anthropic's docs on publish day: prices, plan names, country count, the EU/Switzerland/Norway/Iceland caveat, the model names, and the extra-reset expiry date. Update `example/script-ours.json` and the final cut together.
