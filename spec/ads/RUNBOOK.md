# YouTube ad runbook · Claude Architect Exam (MASTER_SPEC §6.2)

How the finished video goes from **published** to a **capped cold-audience YouTube ad** and then to the **🔁 Retro**. Ported from the claude-duet kit (v0.67–v0.69.2), where the first real launch ran on 14 Dec 2026. Its lessons are folded in below and marked 📚.

- Plan, readiness and spend guard: **`/ads`** (🚀 Publish)
- Launch record (steps, screenshots, code): `public/data/ads-launch.json`, shown on `/ads` under **🚀 Launch log**
- This runbook as a page with launch-day ticks: **`/ads-runbook`**
- After the end date: **`/retro`**
- Passkey re-auth problems: [`GOOGLE_PASSKEYS.md`](GOOGLE_PASSKEYS.md)

## Why we advertise at all

The `/why` page says the bet is **50× the usual visitors**, and a small channel can only learn whether *strangers* care by paying a little to reach them. The ad is a **test, not growth**: about $5 (**£3.90** in the GBP account), 6 days, own audience excluded. The question it answers: *do developers who have never heard of me click and watch a practitioner breakdown of what the Claude Certified Architect exam actually tests?*

## Who does what

| Step | Who |
|---|---|
| Sign-ins, passwords, passkeys, "Confirm that it's you" | ✋ owner |
| Payment method, card approval in the bank app | ✋ owner (Claude never types card details) |
| Authorising the spend-guard script | ✋ owner |
| **Create campaign** (spends money) | Claude only after the owner's **yes for this exact cap and these dates** |
| Everything else in the Google Ads UI | Claude in Chrome, following this runbook |

## Route: Claude in Chrome, not the Google Ads API

No API means **no secrets**: nothing goes to Key Vault, nothing to `.env`. If the API route is ever taken, the five values (developer token, OAuth client id + secret, refresh token, login customer id) live in the vault and are read into the environment at run time, never written to files. The API's Video-campaign support is limited [CONFIRM per API version], so the UI route stays the default.

## Phase 0 · Make the ad (creative) — before the video goes live

1. **Pick the asset.** Default: the **full video** as an in-feed ad (the viewer chooses to click, so views are real intent). Option: the **vertical Short** from `/short` as a second ad in the same campaign *only* if the Short exists; never a new edit made just for the ad.
2. **Thumbnail = the ad image.** In-feed ads show the YouTube thumbnail. Use the one from `/videos`; check it reads at phone size (one face or one object + ≤ 4 words).
3. **Headline and two lines** on `/ads` (in-feed copy): headline ≤ 100 chars, each line ≤ 35. Current curiosity seed:
   - *I Passed the Claude Architect Exam — It’s Not Prompting*
   - *Clever prompts fail this exam —* / *see what it actually tests next.*
   Re-read them against the script's hook (S1) so the ad promises what the first 15 s deliver.
4. **AI label.** The video uses AI-generated art and voice-clone bridges (`S1`/`S7`/`S9`), so tick *Label this asset as created or edited with AI*.
5. **Honesty.** The ad copy makes no claim the video doesn't make, and no unverified percentage (`[CONFIRM]`).
6. **Keywords** (3–6, tight): `claude architect exam`, `anthropic certification`, `claude certified architect`, `ai agent architecture`, `mcp server`, `production ai agents`. Edit on `/ads`.

## Phase 1 · Before you start (✋ = the owner)

1. Video is **published, Public, embedding on**. Set its link on `/ads` (`video`) → 💾 Save. The 🤖 readiness row checks it via YouTube oEmbed, or:
   `curl -s -o /dev/null -w "%{http_code}" "https://www.youtube.com/oembed?format=json&url=<video-url>"` → `200`.
2. ✋ Google Ads account in **Expert mode** with a payment method. 📚 Use the **GBP** account; billing country, time zone and currency can't be changed later. A ₺/TRY draft account stays a draft.
3. Plan on `/ads`: cap **3.90 GBP**, daily **0.65**, 6 days, countries GB US IE CA AU, English, ages 25–54, target CPV 0.03. 📚 Convert any USD cap *down* so it stays ≤ $5 at any recent rate.
4. ✋ Decide whether Claude may click **Create campaign**. Claude asks once, with the exact cap and dates.

## Phase 2 · Build the campaign (Claude in Chrome, `ads.google.com`)

1. **Pick the account** (`/nav/selectaccount`): the active GBP one, never a cancelled or draft one.
2. **Link the YouTube channel:** Tools → Data manager → YouTube → Link → **Connect directly to this Google Ads account** (not a new Business Manager) → keep *YouTube audience segments* on. Tick `link` on `/ads`.
   📚 If the channel isn't listed, search suggestions can show an *unrelated* channel with a similar name: never pick one without matching its subscriber and video count. Link from the channel side instead: YouTube Studio → Settings → Channel → Advanced settings → **Link account** → name + customer ID → Save, then Google Ads → Data manager → YouTube → **Received** → Approve.
3. 📚 **Create the own-audience segments now** (they need hours to populate): Tools → Shared library → Audience manager → + → YouTube users → channel → *Subscribe to the channel* (540 days, keep the 30-day pre-fill), and a second one: *View any video*.
4. **New campaign:** objective **YouTube reach, views and engagements** → goal **Video views** → type **Video** [CONFIRM names in today's UI].
5. **Campaign name:** exactly `claude-architect-exam · min-spend` (the spend guard finds it by this name).
6. **Ad formats:** in-feed only (untick skippable in-stream and Shorts).
7. **Locations:** GB, US, IE, CA, AU. **Languages:** English.
8. **Budget and dates:** **Campaign total** £3.90, end date = start + 5 (6 days, ≈ £0.65/day).
9. **Networks:** YouTube only; untick *Video partners*.
10. **EU political ads:** No.
11. **Demographics:** 25–54. **Keywords:** the plan's list.
12. **Video ad:** paste the video URL → AI label → final URL = the channel → headline + description from `/ads` → business name ≤ 25 characters (📚 the full channel name is too long: use *Rifat Erdem Sahin*) → untick *Get vertical versions*.
13. **Bid:** target CPV = the plan's `maxCpv` (£0.03). Ignore "bid too low": the total cap limits spend.
14. ✋ **Confirm that it's you** if Google asks (the final URL can trigger it). See [`GOOGLE_PASSKEYS.md`](GOOGLE_PASSKEYS.md).
15. **Create campaign:** only with the owner's yes for **£3.90 total, these dates**. Screenshot the created campaign (no emails, card digits or account IDs).
16. **Exclude your own audience:** Campaign → Audiences → **Exclusions** → YouTube users → subscribers + viewers → Save. 📚 Brand-new segments can fail to save ("An error occurred…") while they populate; retry a few hours later.
17. **Spend guard:** Tools → Bulk actions → Scripts → ➕ → paste `GET /api/ads/guard.js` → ✋ Authorize → Preview → Run → Frequency **Hourly**. Tick `guard` and `hourly` on `/ads`.
18. **Record:** update the steps in `public/data/ads-launch.json` (status + screenshot in `public/ads/shots/<launch-id>/NN-step.png`), tick the readiness steps on `/ads`.

## Phase 3 · While it runs (daily, 2 minutes)

- Google Ads → campaign: status *Eligible*, spend ≤ cap, views climbing. If spend jumps past the daily budget, check the guard log (Scripts → Logs).
- Don't edit targeting mid-test: one change resets what the test can tell you.
- Pin a comment on the video that points to the community, so paid viewers have a next step.

## Phase 4 · After the end date → 🔁 Retro

1. YouTube Studio → Analytics → **Advanced mode** → Traffic source: *YouTube advertising* → spend, views, average % viewed, likes, subscribers, clicks → **Results** on `/ads` → 💾 Save.
2. Same screen, all traffic: views, watch hours, average % viewed, impressions, CTR, subscribers, comments, shares → **`/retro`** metrics. Add the usual views per video as the **baseline** so the page can show the 50× multiple.
3. Answer the retro questions, add tagged learnings (3D, AI, story, ads, career, community, process), pick the verdict (**scale / iterate / stop**), then 🤖 *Copy analysis prompt* for a second opinion.
4. Score the **actual** column on `/why`, tick `retro` on `/workflow`, then freeze the spec: `npm run spec:snapshot -- --label final`.

## Reuse for the next video

Copy the launch entry in `public/data/ads-launch.json`, change the video, name and cap, keep the guard and the exclusion, follow this runbook. Rewrite `defaultAds()` and the Phase 0 copy for the new story.
