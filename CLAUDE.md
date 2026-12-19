# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

@AGENTS.md

`AGENTS.md` (imported above) is the full rulebook for this repo. It holds the commands, architecture rules, every reusable building block and the honesty rules. This file adds only the big picture and the traps that are easy to miss.

## What this is

A production workspace for one YouTube video ("Forward Deployed Engineer"), scaffolded from a reusable video kit. It's a zero-dependency Node 20 site: `server.mjs` (~4k lines, Node built-ins only) serves about 54 static pages from `public/` plus a JSON API, and it is deployed to Fly.io. The video itself is a HyperFrames composition in `public/video/`; before touching it, read `public/video/CLAUDE.md` / `AGENTS.md` and load the `/hyperframes` skill.

## Commands

```bash
npm start                                   # :8080; PORT=8091 npm start for a second instance
SYNC_URL=off DATA_DIR=$(mktemp -d) npm start  # safe local run (see "Traps" below)
npm run check        # the only gate; CI runs it before deploy, and it must pass before every commit
```

There is no unit-test framework. `npm run check` is the test suite. It runs these, and each can be run alone:

- `node --check server.mjs` (syntax)
- `node spec/templates/templates.mjs check` (kit templates in sync with the live workspace; fix with `npm run templates:update`)
- `node spec/evals/prereqs/run.mjs` (doctor evals, `spec/evals/prereqs/cases.json`)
- `node tools/spec/lessons.mjs check` (`spec/LESSONS.md` fresh; fix with `node tools/spec/lessons.mjs write`)
- `node tools/spec/coverage.mjs` (every page, API, tool, asset and data file is named in MASTER_SPEC, AGENTS.md or REUSABLE_PATTERNS.md)

`npm run templates:test` scaffolds a throwaway video to validate kit changes.

## Architecture in one pass

- **Spec-driven.** `spec/MASTER_SPEC.md` is the source of truth. AGENTS.md rules cite its sections (§N). Each feature is written back into the spec as a reusable pattern, and the coverage check enforces that.
- **Server.** One file, `server.mjs`. Pages are routed via the `CLEAN_PAGES` set (`/name` → `public/name.html`). APIs live in one big router and reply through `send(res, status, json)`. State goes through `readStore()` / `writeStore()` under `DATA_DIR` (default `./data`, `/data` volume on Fly). `{{APP_VERSION}}` in HTML is replaced from `package.json`.
- **Front end.** Plain HTML per page. Shared behaviour comes from `public/assets/*.js` loaded by each page. `nav.js` builds the menu groups, flow bar, favorites, feedback dock and PDF export for every page.
- **Data.** Committed seed and display data lives in `public/data/*.json`. Live, user-edited state lives in the server store (`DATA_DIR`) and syncs between the Mac and Fly through `/api/sync`.
- **Kit.** `spec/templates/` holds a captured copy of this workspace, used to spawn the next video (`npm run new-video`). It is generated: never hand-edit `spec/templates/workspace/` or `manifest.json`.
- **Pipelines.** These are Node and Python scripts in `tools/` (kokoro TTS, hyperframes build, render, fal, youtube, azure). Many need the creator's Mac (Docker/Colima, Kokoro on :8880, Key Vault secrets) and are expected to fail soft on Fly.

## Traps

- **Local runs write to production by default.** When not on Fly, `SYNC_URL` defaults to `https://forward-deployed-engineer.fly.dev`, so a local server syncs with the live site. For any test or experiment, use `SYNC_URL=off` and a temp `DATA_DIR`.
- **Deploy = merge to `main`.** `.github/workflows/fly-deploy.yml` runs `npm run check` and then `flyctl deploy`. AGENTS.md "Workflow" step 5 still says `git push origin main` plus a manual `fly deploy`. The Project facts table overrides it: work on a branch, open a PR, and let the merge deploy. Manual `fly deploy` is only a fallback when Actions is down.
- **A user-visible change touches several files in one PR**, per `afterEveryChange` in `spec/workflow.json`: `package.json` version bump, `spec/CHANGELOG.md`, `public/data/spec-updates.json` (check fails without it), `spec/MASTER_SPEC.md`, `spec/REUSABLE_PATTERNS.md` for new building blocks, `public/data/kanban.json` cards, `npm run templates:update`, and AGENTS.md if the rules changed.
- **Adding a page** means `public/<name>.html` + `CLEAN_PAGES` in `server.mjs` + a group in `nav.js` + a mention in the spec (or coverage fails) + `templates:update`.
- **Leftover content.** `TODO-new-video.md` lists files that still describe the previous video (Delivery Pilot, skool, and others). Don't treat those strings as facts about this video.
- **The site is public.** Keep emails, account IDs, keys, shoot locations and private docs out of `public/`.
- **Co-Producer is gated on Fly.** `/api/co-producer/*` returns 403 `localOnly` on Fly unless `COPRODUCER_TOKEN` is set, then needs `x-coproducer-token`. On Fly its Files tab edits the E2B sandbox repo, not the deployed image, so a change made there must still be committed and merged to reach the site (spec §29).
- **UX audit rounds.** Close a finished round by setting `status: "done"` on its items in `public/data/ux-audit.json` and append the next round; the server closes them in the live store forward-only (spec §16.9).
