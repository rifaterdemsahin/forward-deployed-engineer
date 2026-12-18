# OpenToonz handoff — X-sheet keyframes from `/frames`

This document maps the per-frame **animation keyframe / X-sheet** section on `/frames` to an
OpenToonz scene. It is the reusable bridge between this workspace and OpenToonz's traditional
studio pipeline and vector tweening.

**Environment note:** this server does **not** have OpenToonz installed and **no OpenToonz MCP is
configured**, so no `.tnz` scene is generated here. What ships instead is the complete X-sheet data
(UI + CSV + JSON + API) that OpenToonz or an OT MCP bridge consumes on the machine that runs it.

---

## 1. The X-sheet columns

Each frame card on `/frames` has a collapsible **🎬 Animation keyframe · X-sheet** section. The
columns follow a DeepSeek-style exposure sheet and map 1:1 to OpenToonz:

| Column | Meaning | OpenToonz use |
|---|---|---|
| **X-sheet frame** | 1-based frame at 30 fps (`round(t × 30) + 1`) | Row where the cell starts |
| **Exposure** | How many frames the cell is held | Number of exposed frames before the next key |
| **Layer** | `Graphics`, `Captions`, `A-roll`, `B-roll`, `FX` | One OpenToonz column per layer name |
| **Keyframe** | Key name (defaults to the frame key or `Added beat`) | Drawing / level cell name |
| **Action / dialogue** | What happens (defaults to the sentence or beat note) | Timing reference in the X-sheet |
| **Tween** | `Hold`, `Push in`, `Pull out`, `Pan left`, `Pan right`, `Pop`, `Fade` | Vector tween type applied across the exposure |
| **X-sheet note** | Free note for the animator | Extra instruction on the cell |

Values are auto-derived from the render (scene, sentence/beat, frame, gap to the next card) and
saved per frame through `POST /api/animation` as you edit. Manual frames inserted between frames
get their own rows (default layer `B-roll`).

## 2. Exports

From `/frames`:

- **⬇ X-sheet CSV** — one row per frame, columns above (plus scene and render). Open in a
  spreadsheet or feed to an importer.
- **⬇ OT handoff JSON** — `{render, fps:30, columns, opentoonz:{vectorTween,handoff,mcp}, rows[]}`;
  each row also carries `vectorTween:{type,easing,durationFrames}`.
- **📋 Copy OT brief** — a compact text table to paste into a task.

Stable API (same merged data, generated + manual frames):

```http
GET /api/animation/xsheet?render=initial-format-v1
```

```json
{
  "render": "initial-format-v1",
  "fps": 30,
  "columns": ["frame", "time", "exposure", "layer", "keyframe", "action", "tween", "note", "scene"],
  "rows": [{ "frame": 1, "exposure": 89, "layer": "Graphics", "keyframe": "s1-1", "tween": "Push in", "...": "..." }]
}
```

Per-key state (what the UI saves): `GET/POST /api/animation` → `store.animations[render][key]`.

## 3. Building it in OpenToonz

1. Create/open a scene at **30 fps**, 1920×1080.
2. Create one column per layer used in the export (`Graphics`, `Captions`, `A-roll`, `B-roll`, `FX`).
3. For each row: place the drawing/level cell at **X-sheet frame**, hold it for **Exposure** frames.
4. Apply the **Tween** across the exposure:
   - `Push in` / `Pull out` — scale keyframes at the first and last exposed frame (ease in/out).
   - `Pan left` / `Pan right` — position keyframes over the exposure.
   - `Pop` — scale 100 → 107 → 100 inside the exposure.
   - `Fade` — opacity 0 → 100 over the exposure.
   - `Hold` — single key, no interpolation.
5. Use **Action / dialogue** and **X-sheet note** for timing comments.

Alternatively, hand the JSON to an OpenToonz MCP bridge. The expected tool contract:

```json
{
  "create_scene": { "fps": 30, "width": 1920, "height": 1080 },
  "set_xsheet_cells": [
    { "frame": 1, "exposure": 89, "layer": "Graphics", "keyframe": "s1-1" }
  ],
  "set_vector_tween": [
    { "layer": "Graphics", "startFrame": 1, "durationFrames": 89, "type": "Push in", "easing": "easeInOut" }
  ]
}
```

## 4. Why no `.tnz` here

OpenToonz scene authoring needs the OpenToonz application or a scripting/MCP bridge inside it.
This repo stays zero-dependency and Fly-only, so it cannot run OpenToonz or synthesize a valid
vector scene. The X-sheet, tween parameters and API are the deliverable that the OT side imports;
nothing here claims a scene was rendered.

## 5. Reuse

- Keep `store.animations[render][key]` as the per-frame X-sheet state.
- Keep the CSV/JSON column names stable; they are the DeepSeek X-sheet mapping.
- Point an OpenToonz MCP at `GET /api/animation/xsheet?render=…` and map rows to cells/tweens as above.
