---
name: review-feedback-learner
description: Ingest bulk /review feedback, extract reusable production rules into spec/MASTER_SPEC.md, log changes, and apply fixes to the next render.
---

# Review Feedback Learner

Use this skill whenever the creator exports bulk feedback from `/review` (e.g. `# Video Review Feedback (format-vN)`).

## Procedure

1. **Separate one-off fixes from reusable patterns:**
   - **One-off fixes** (specific scene wording, a single B-roll image, a specific beat timestamp) go directly into the next render (`tools/render/aroll-render.mjs`, `tools/render/slides.mjs`, `spec/render/screenplay.mjs`).
   - **Reusable patterns** (rules the creator wants across all future videos) MUST be written back into `spec/MASTER_SPEC.md` and `spec/CHANGELOG.md` before rendering.

2. **Standard reusable rules learned from review:**
   - **Last-take-only rule:** Whenever the speaker repeats a line or phrase, strip all earlier false starts/retakes (both across Whisper segments and within a segment) and keep only the final clean take.
   - **Silence removal:** Trim silent gaps `> 0.25 s` between and within cuts; keep tight `0.05–0.06 s` head/tail padding and `30 ms` audio crossfades so transitions feel natural without awkward pauses.
   - **Script-guided subtitle correction:** Always use `spec/render/screenplay.mjs` plus a project terminology dictionary to correct Whisper ASR homophones/mishearings (e.g., `few shock` → `few-shot`, `cloth` → `Claude`, `Pearson View` → `Pearson VUE`, `tool views` → `tool use`, `skimmer` → `schema`) across the entire project before burning captions.
   - **Non-overlapping animated subtitles:** Highlight the spoken word in red (`#dc2626`) inside a crisp white pill with generous horizontal gap/margin and drop shadow so scaled words never overlap neighbors.
   - **Zero-stretch A-roll + hands-out-of-box:** Compute source crop dimensions from the target panel's exact aspect ratio (`crop_w = Math.round(crop_h * (box.w / box.h)) & ~1`) so the talent is never stretched, and composite a wider keyed layer centered over the panel so gesturing hands naturally extend beyond the box border.
   - **Early music & SFX + `/generations` ledger:** Generate music and SFX early via `fal.ai`, keep SFX soft and cleanly faded (never clipped/distorted), and record every AI-generated asset (model, prompt/rationale, cost, file) on `/generations`.

3. **Verify before finishing:**
   - Re-render the next version (`initial-format-vN`), generate its contact sheet, inspect it visually, update `/review`, run `npm run templates:update && npm run check`, and open `/review` in Google Chrome.
