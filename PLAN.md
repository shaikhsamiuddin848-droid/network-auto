# Network Auto: ONE semi-auto cloud pipeline for every NEW channel

The 86 NEW channels of the portfolio (`channels/portfolio.csv`, waves W1–W6) share one pipeline instead of 86. It is the
Buried Atlas / Deep Time pipeline made multi-channel: the channel id is part of every slug and path, and each channel's
look, voice, language, length and rules come from `channels/<id>/` plus its ENGINE template.

- Slug: `<channel>--<topic>` (e.g. `black-box--tenerife-1977`) → project `projects/<channel>/<slug>/`, scenes
  `graphics/compositions/<slug>/`, final `output/<channel>/<slug>.mp4`, release `na-<slug>`, state `state/<channel>/<slug>/`.
- Dashboard: **Network HQ** (https://network-hq.shaikhsebt.workers.dev). Every NEW channel page shows ▶ Start on its topics;
  approvals are on the Approvals tab. HQ reads ONE file, `state/index.json`, for all channels (free Worker request limit).
- The 2 Claude gates (script + fact check, scene plan) and the 2 user approvals (script, draft) are never skipped
  (`CLAUDE-TASK.md`).

## Stages (same as the other pipelines)
research → script (free-LLM draft, optional) → **factcheck (Claude)** → **approve_script (you)** → voice (ai33, the channel's
own voice) → photos (Wikimedia Commons) → renders (AI stills, free Kaggle GPU, engine style) → **plan (Claude)** → draft
(render + preview) → **approve_draft (you)** → delivery (cloud render, one job per scene) → mix (-14 LUFS, channel's own
music) → finish (description in the channel's language, credits, 3 themed thumbnails).

## Files
| File | What |
|---|---|
| `lib.mjs` | paths (slug → channel), state, stages, curl, Wikipedia, free LLM, languages (`LANGS`) |
| `engines.mjs` | the 8 engines E1–E8: pace, words, scenes, shot length, real-material share, research mode, AI-still style, people rule |
| `looks.mjs` | colours / fonts / chapter card / signature graphics of all 86 channels (unique; checked) |
| `gen-channels.mjs` | writes `channels/<id>/profile.json` + `rules.md` for every NEW channel (never overwrites hand-made ones) |
| `voices/` | `catalog.mjs` (ai33 voice list per language), `assign.mjs` (one distinct voice per channel → `assign.json`), `test.mjs` (one test line per language → `voices/test/`) |
| `music/assign.mjs` | 4 own Kevin MacLeod tracks per channel → `channels/<id>/music.json` (downloaded on first use) |
| `styles.mjs` | the Network Auto section of `channels/STYLES.md` |
| `build-scenes.mjs` + `graphics/assets/network/nw.js` | edit.json → themed HyperFrames scenes (kit.js shot engine + per-channel theme, RTL for Urdu/Arabic) |
| `packet.mjs` | the two Claude gates: build the packet, check + apply the answer |
| `stages/*.mjs` | research (wiki / news / none), script, voice, photos, renders, plan, draft, delivery, mix, music-bed, finish |
| `studio.mjs` | add / run / next / approve / reject / status |
| `cloud.mjs` | GitHub: engine/, state export + `state/index.json`, inbox actions, releases, cloud render, job, start, push, pull, pc-voice |
| `.github/workflows/` | `pipeline.yml` (one video per run) and `render.yml` (one job per scene + mix) |
| `launch-plan.mjs` → `LAUNCH-PLAN.md` | the 30-day start order of all 86 channels + what only the user can do |

## Online (GitHub, public repo = unlimited free Actions minutes)
- Repo `shaikhsamiuddin848-droid/network-auto` (public; code + state + free-licence photos only; never keys).
- Token: fine-grained, only this repo (Actions, Contents, Workflows read-write) → `projects/network-auto/.env` as `NA_GH_TOKEN`
  and the Worker secret `NA_GH_TOKEN` (`node projects/network-hq/hq.mjs secrets`).
- Repo secrets (the user adds them, never Claude): `AI33_API_KEY`, `KAGGLE_USERNAME`, `KAGGLE_KEY`, optional `GEMINI_API_KEY`,
  `GROQ_API_KEY`, `OPENROUTER_API_KEY`.

### Setup (once)
1. Create the repo (public, empty) + the token; put the token in `projects/network-auto/.env` as `NA_GH_TOKEN=...`.
2. `node projects/network-auto/cloud.mjs engine` (copies scripts, kits, every channel profile/rules/topics/music.json into `engine/`).
3. In `projects/network-auto`: `git init -b main`, commit everything (`.gitignore` keeps keys, voices tests, caches out), push
   with the token (`cloud.mjs` uses an http.extraHeader, never a token in the URL).
4. `node projects/network-hq/hq.mjs secrets` (copies `NA_GH_TOKEN` into the Worker) and `node projects/network-hq/hq.mjs deploy`.
5. Videos made on the PC before the repo existed (the two proof videos): `node projects/network-auto/cloud.mjs push <slug>`
   uploads their project to the release and their state to the repo.

## Status (2026-12-22)
- 86 profiles + rules, voices (all 11 languages tested), music sets, STYLES rows, themed kit + thumbnail: done.
- Proof: `black-box--tenerife-1977` (EN, E2) and `tareekh-files--mohenjo-daro-and-harappa-who-lived-there` (UR, E1) went
  research → Claude script + fact check on the PC and wait at the user's script approval.
- Waiting for the user: GitHub sign-in in Chrome so Claude can create the repo + token (then setup steps 2–5).

## Deadline mode (user, 2026-12-22: every channel started before Fri 2026-12-25)
- `LAUNCH-PLAN.md` = 3 days, ~29 channels/day (`node launch-plan.mjs 2026-12-22 3`).
- Until the GitHub repo exists, start a day's channels on the PC: `node projects/network-auto/start-day.mjs <day> [parallel]`
  (queues topic 1 of each channel, runs research + free draft, exports `state/index.json` so HQ and `claude-gates-24x7` see the
  fact-check gates). Gate locks: `projects/network-hq/gate-locks/<channel>-<slug>.lock` (CLAUDE-TASK.md).
- Cloud start (fixed 2026-12-22): `cloud.mjs job` creates the state of a new video itself; `pushRetry` survives many writers
  (own commit wins, then `state/index.json` is rebuilt from the per-video state files). Start a whole day in the cloud:
  `node projects/network-auto/start-day.mjs <day> --cloud 20`. Videos made on the PC go to the cloud with `push-local.mjs`.
- 2026-12-22: day 1 (29, PC → cloud) + day 2 (28, cloud) started = 58 videos. Day 3 is due 2026-12-24.
