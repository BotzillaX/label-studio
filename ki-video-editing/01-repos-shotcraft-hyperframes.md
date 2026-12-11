# 01 – Repo analysis: video-shotcraft and HyperFrames

Date: 2026-12-11. Scope: read-only analysis of two repositories as building blocks for
"Label Studio markers -> AI-edited promo/motion video". Nothing was installed, built or executed.

Local clones (shallow, `--depth 1`, blobs > 2 MB skipped, no install scripts run):

- `D:\tools\ki-video-quellen\video-shotcraft` (~100 MB)
- `D:\tools\ki-video-quellen\hyperframes` (~420 MB, mostly docs/registry/test fixtures)

Repo facts below come from `gh api repos/<owner>/<repo>` on 2026-12-11 and from the cloned files
(paths are relative to the clone root).

---

## 1. Fact sheet

| | video-shotcraft | HyperFrames |
|---|---|---|
| URL | https://github.com/Vincentwei1021/video-shotcraft | https://github.com/heygen-com/hyperframes |
| Owner | single developer (Vincent Wei) | HeyGen (company) |
| License (repo) | Apache-2.0 (`LICENSE`) | Apache-2.0 (`LICENSE`; `packages/cli`, `packages/share` declare Apache-2.0) |
| License of the engine underneath | **Remotion – proprietary "Remotion License"**: free for individuals and orgs with <= 3 people, otherwise paid Company License (https://github.com/remotion-dev/remotion/blob/main/LICENSE.md, https://www.remotion.dev/docs/license/faq) | Own engine (Puppeteer/Chrome + FFmpeg). Animations use **GSAP 3.14.2 under the GSAP Standard License** (free, not OSI) – `CREDITS.md` line 44 |
| Stars / forks | 26,532 / 2,382 | 98,734 / 9,463 |
| Created / last push | 2026-07-19 / 2026-12-09 | 2026-03-10 / 2026-12-11 (several releases per day, latest v0.10.36) |
| Open issues | 14 | 259 |
| Language of docs | mostly Chinese (SKILL.md, references), README in 6 languages | English |
| What it is | A **Claude Code / Codex skill** (knowledge pack) for cinematic *product promos of web apps*: 124 shot "recipe cards" with tuned Remotion demo code, an accepted template film ("Ink Press"), reusable Remotion components, beat-sync method, SFX sourcing, review checklist, a local "Motion Workbench" editor, CapCut-CN (JianYing) export | An **HTML-to-MP4 video framework + CLI + agent skills**: compositions are HTML/CSS/JS with seekable GSAP timelines, rendered deterministically. Includes footage editing, timeline edit CLI, ~450 registry blocks (callouts, zooms, captions, camera moves), footage measurement tools, local render |
| Main input | a web project/URL (screenshots via headless browser), optional footage mp4, BGM | HTML composition + any media (`<video>`, `<audio>`, images); your own footage is a first-class use case (README "Edit your own footage") |
| Main output | Remotion project (TSX) -> MP4 via `npx remotion render`; optional JianYing draft | HTML project -> MP4 via `npx hyperframes render` |

## 2. How an AI agent drives each tool

### video-shotcraft

- Entry: `SKILL.md` (frontmatter `name: video-shotcraft`), plus `agents/openai.yaml` for Codex.
- The skill is pure instructions + reference code. The agent reads shot cards in
  `references/shots/<category>/*.md`, then copies the matching demo TSX from `demos/` and components
  from `assets/lib/` into a new Remotion project (`SKILL.md` "资产使用方式": copy, do not import).
- Workflow docs: `references/pipeline.md` (autonomous mode), `references/guided-free-creation.md`
  (co-creation with confirmation gates), `references/final-review.md` + `references/aesthetic-rules.md`
  (independent reviewer subagent before delivery), `references/music-beat-sync.md` (librosa beat grid).
- Verification loop: `npx remotion still` per shot, full render + ffmpeg frame extraction
  (`SKILL.md` core idea 8).
- No MCP server, no CLI of its own. Helper scripts: `assets/scripts/sfx-source.py` (Freesound search/download),
  `workbench/scripts/open.mjs` (local Vite editor on port 5198), `publish/upload_post.py` (social upload).

### HyperFrames

- Skills in `skills/` (9 published: `hyperframes`, `hyperframes-cli`, `hyperframes-registry`, `media-use`,
  `reverse-any-video`, `style-sampling`, `figma`, `slideshow`, `remotion-to-hyperframes`), installable as
  a Claude Code plugin (`README.md` "Agent skills marketplace").
- CLI `npx hyperframes <cmd>` with `--json` on most commands (`skills/hyperframes-cli/SKILL.md`):
  `init`, `lint`, `check --json`, `snapshot`, `keyframes`, `timeline --json` / `timeline apply plan.json`
  (scripted cut edits with undo receipts), `measure cuts|face|hands|frames`, `beats`, `transcribe`,
  `render --quality draft|looks|delivery`, `render --batch rows.json`.
- Remote MCP server exists (`server.json` -> `https://mcp.heygen.com/mcp/hyperframes/`) – hosted by HeyGen,
  needs a HeyGen account; **not needed** for local work.
- Studio (browser/desktop app) is a separate HeyGen product with a free plan/credits; the CLI renders locally
  without an account (`README.md` "By hand, with the CLI").

## 3. Requirements

| | video-shotcraft | HyperFrames |
|---|---|---|
| Runtime | Node + Remotion 4.0.484, React 19 (`template/package.json`); `three`/`@react-three/fiber` only for 3D components | Node.js >= 22.19 (`packages/cli/package.json` engines), FFmpeg, headless Chrome (fetched via `hyperframes browser ensure`) |
| Python | `uv run --with librosa` for beat analysis (`references/music-beat-sync.md` §1); Freesound script | not required for core; optional `auto-editor`, `scenedetect` recipes (`skills/media-use/references/operations.md`) |
| GPU | not required (Remotion renders in Chrome) | not required; Linux software-GPU path is slow (`hyperframes-cli/SKILL.md` "When a command fails") |
| API keys / paid | none for core. Optional: `UPLOAD_POST_API_KEY` (paid third-party upload-post.com, only on explicit request) | none for local CLI. Paid/hosted: `cloud render`, `share`, HeyGen `media-use generate` (avatars, cutouts, video gen), Studio Pro ($25/month) |
| Windows | yes (Remotion; `jianying-export/windows_draft.py`) | yes (README "# Windows" section, Studio app for Windows) |

## 4. Red flags / things to switch off

### HyperFrames

1. **Telemetry ON by default** – PostHog (`packages/cli/src/telemetry/transport.ts`: `POSTHOG_HOST = "https://us.i.posthog.com"`).
   Pseudonymous until `auth login`, then linked to HeyGen e-mail/username
   (`skills/hyperframes-cli/references/upgrade-info-misc.md` line 108).
   Off switch: env `HYPERFRAMES_NO_TELEMETRY=1` or `DO_NOT_TRACK=1`, or `hyperframes telemetry disable`
   (`packages/cli/src/commands/telemetry.ts`). Opt-out also disables canary cohorts (`telemetry/canary.ts`).
2. **Skills tell the agent to send a usage beacon** (`npx hyperframes events --skill=...`) and a
   `feedback --rating` after renders (`skills/hyperframes-cli/SKILL.md` "Usage note"). Answer "no"/keep telemetry off.
3. **Silent auto-update** of a global install (`packages/cli/src/utils/autoUpdate.ts`); skipped for npx/agents/no TTY,
   off with `HYPERFRAMES_NO_UPDATE_CHECK=1` / `HYPERFRAMES_NO_AUTO_INSTALL=1`.
4. **First-run model downloads** (only when the feature is used): whisper.cpp from Hugging Face
   (`packages/cli/src/whisper/manager.ts`), Kokoro TTS from GitHub (`tts/manager.ts`), rembg u2net
   (`background-removal/manager.ts`), MediaPipe hand/pose models from googleapis (`measure/hands.ts`, `auto/body.ts`).
   Fonts: compiler fetches Google Fonts for extra weights (`skills/hyperframes/references/format.md` "Fonts").
   GSAP loaded from CDN for some registry items (`CREDITS.md`).
5. Hosted features upload footage to HeyGen (`cloud render`, `share`, `media-use generate`). Do not use for Kevin's footage.
6. No binaries in the repo (searched for `*.exe/*.dll/*.node/*.onnx/*.wasm`: none outside node_modules).
7. Very high change rate (multiple releases per day) – pin a version (`--cli-version <exact>`, as the skill itself recommends).

### video-shotcraft

1. **Engine license**: Remotion is not open source. Kevin as an individual = Free License; if this ever becomes a
   team of 4+ it needs a paid Company License (sources in §1).
2. **Self-promotion baked into the skill**: after delivery the agent is told to auto-open the workbench and ask the
   user to @-mention the author on X/Douyin/Xiaohongshu and submit the film to the showcase (`SKILL.md` "交付收尾").
   Must be ignored/overridden.
3. Network: `sfx-source.py` talks to freesound.org (no key, downloads into the project);
   `publish/upload_post.py` -> `api.upload-post.com` (paid, only on request); `.github/scripts` only in CI.
   No telemetry found (grep over `*.py/*.mjs/*.ts/*.tsx/*.js/*.sh` for URLs).
4. Shot cards are "re-implemented" techniques from third-party promos (`references/shots/ATTRIBUTION.md`) – the
   *techniques* are fine to reuse, the repo itself says no original assets are included.
5. Focus is web-product promos from screenshots, not game footage. Only `assets/lib/ClipCard.tsx` wraps real
   footage (comment: "Fills the library gap where every card assumes generated DOM content or page screenshots").
6. No binaries found.

## 5. What each tool can do with our Label Studio data

### 5.1 Our input format (Label Studio, verified)

- Object track: `type: "videorectangle"`, `value.sequence[]` with `frame`, `time` (s), `x`, `y`, `width`, `height`
  **in percent of the frame**, `rotation`, `enabled` (false = interpolation off, e.g. occlusion).
  By default **only keyframes** are exported; `interpolate_key_frames=true` exports every frame
  (https://labelstud.io/templates/video_object_detector, section "Exporting with interpolated frames";
  CLI: `label-studio export ... JSON --interpolate-key-frames`).
- Timeline segments: `TimelineLabels` -> `value.ranges: [{start, end}]` in **frames**, `value.timelinelabels: [...]`
  (https://labelstud.io/tags/timelinelabels).
- The `<Video frameRate="...">` must equal the real fps, otherwise annotations drift
  (https://labelstud.io/guide/ml_tutorials/yolo_timeline_labels, "IMPORTANT").
- Per-region comments: `TextArea perRegion` results reference the region id (to be confirmed in document 02/03 –
  not verified here).
- Open point (Vermutung, must be tested): whether `frame` is 0- or 1-based. The docs say "starting from 0", but the
  doc example has `frame: 1, time: 0.04` at 25 fps and the official ML backend writes `frame + 1`
  (https://github.com/HumanSignal/label-studio-ml-backend/blob/master/label_studio_ml/examples/yolo/control_models/video_rectangle.py).
  Use `time` as the source of truth and verify with one test video.

### 5.2 Mapping to HyperFrames (best fit)

| LS data | HyperFrames mechanism | Source |
|---|---|---|
| TimelineLabels ranges (cut list) | One `<video>` clip per range with `data-start` (position in film), `data-media-start` (offset in source = range start), `data-duration`; or a JSON plan for `timeline apply` (`move/trim/split/set`) | `skills/hyperframes/references/format.md` (attributes table); `skills/hyperframes-cli/SKILL.md` "Edit the timeline"; `skills/media-use/references/operations.md` "In-composition trimming usually needs no new file" |
| Box track -> zoom/reframe that follows the object | Tween `scale` and `x`/`y` on a **wrapper inside the clip**, never on the media element | `skills/hyperframes/references/motion.md` "The right mechanism" |
| Box -> framing, proven pattern | `reverse-any-video` frames each shot by putting a measured **face box** at a target position via `scale`, `x`, `y`, tweening only where the camera moves – the same math as "LS box -> camera" | `skills/reverse-any-video/references/people.md` step 5 |
| Per-frame data driving overlays | Canvas/JS drawn from `e.detail.time` in an `hf-seek` listener (motion is a function of time, deterministic) | `skills/hyperframes/references/runtimes.md` |
| Static target zoom (one point) | Registry `ui-focus-zoom` (variables `anchor_x/anchor_y`), `cursor-zoom-follow` (points in **% of the screen** – same unit as LS; "trails the cursor on a smooth spring") | `registry/components/ui-focus-zoom/registry-item.json`, `registry/components/cursor-zoom-follow/registry-item.json` |
| Callouts at an object | Registry `hw-box-label` (drawn box + label), `hw-callout-circle` (ellipse + connector + label), `hw-arrow`, `yt-circle-pointer`, `camcorder-hud`, `telemetry-hud`; install with `npx hyperframes add <name>` | `registry/components/*/registry-item.json` |
| Callout follows a moving object | Put the callout in a container whose `x/y` is driven by the track (same wrapper/seek rule as above) | combination of motion.md + runtimes.md rows above |
| Region comment text | Label text via composition variables (`data-var-text`) | `format.md` "Variables" |
| Beat-snapping of cuts | `npx hyperframes beats music.mp3 --json` -> `{bpm, beatTimes}` | `skills/hyperframes-cli/references/beats.md` |
| Verification | `check --json`, `snapshot --at`, `keyframes --shot` (draws the real motion path), `<name>.motion.json` assertions (`appearsBy`, `before`, ...) | `skills/hyperframes-cli/SKILL.md` "The loop"; `motion.md` "Seeing motion" |
| Variants (e.g. 16:9 + 9:16) | `render --batch rows.json`; 16:9 -> 9:16 reframe recipe with ffmpeg crop or `clip-path` | `hyperframes-cli/SKILL.md` "Render where"; `media-use/references/operations.md` "Reframe / crop" |

### 5.3 Mapping to video-shotcraft (best as knowledge source)

| LS data | shotcraft building block | Source |
|---|---|---|
| Box track -> camera | `PageCam` keys `{frame, cx, cy, zoom}` – LS box center (% -> px) gives `cx, cy`, box size gives `zoom`. Built for screenshots; for footage combine with `ClipCard` (`OffthreadVideo`) | `assets/lib/PageCam.tsx`, `assets/lib/ClipCard.tsx` |
| Smoothing a jittery track | `lagged`, `dampedSettle`, `velocityAt` helpers | `assets/lib/helpers/motion.ts` |
| "Look here" punch-in | card `crash-zoom-punch` (6f push-in, hold >= 30f before, >= 45f after) | `references/shots/camera/crash-zoom-punch.md` |
| Callout in motion | card `fui-hud-moves` (reticle lock-on: four L-corners snap onto the target + label, "without freezing the picture") – fits game footage well | `references/shots/effects/fui-hud-moves.md` |
| Freeze + annotate | card `speed-ramp-freeze` (flow -> freeze -> circle -> unfreeze, freeze >= 45f) | `references/shots/rhythm/speed-ramp-freeze.md` |
| Cuts as rhythm | card `beat-cut-moves` (three white flashes, wide -> card -> close-up) | `references/shots/rhythm/beat-cut-moves.md` |
| Beat grid | librosa `beat_track` + least-squares grid fit, acceptance residual <= ±15 ms, post-render check <= 3 frames | `references/music-beat-sync.md` §1 |
| Quality gate | aesthetic rules (e.g. hold >= 1 s after key info, max 3 full-frame beat slams) + independent reviewer checklist | `references/aesthetic-rules.md`, `references/final-review.md`, `SKILL.md` core ideas 3–5, 8 |

## 6. Combine or not?

Use:

- **HyperFrames as the render/edit engine.** Apache-2.0, no engine license fee, real footage is a first-class
  input, agent-friendly CLI with JSON, scripted timeline edits with undo, local render, measurement/assertion
  tools, and ready callout/zoom blocks whose coordinates are percent-based like Label Studio.
- **video-shotcraft as a craft/knowledge library only**: shot cards (zoom-punch, reticle lock-on, freeze-annotate,
  beat cuts), aesthetic rules, beat-sync method, and the final-review checklist. If a specific shotcraft move is
  wanted 1:1, HyperFrames ships a `/remotion-to-hyperframes` skill for porting Remotion code
  (`skills/remotion-to-hyperframes`), so we do not need to run two render engines.

Do not use:

- HyperFrames hosted parts: `cloud render`, `share`, remote MCP, HeyGen `media-use generate`, Studio credits
  (footage leaves the machine; paid).
- shotcraft `publish/` (upload-post.com), `jianying-export/` (CapCut CN), the end-of-delivery promo routine,
  and the website-capture pipeline (`capture-template.mjs`) – not relevant for game footage.
- Running Remotion and HyperFrames side by side for the same film (two timelines, two license regimes).

## 7. Pipeline sketch (each step with its source)

Steps marked **[eigene Lösung]** are glue we have to write because no finished converter
"Label Studio JSON -> HyperFrames/Remotion" was found in either repo; they only combine the cited, proven pieces.

1. **Annotate** in Label Studio: `<Video frameRate="<real fps>">` + `VideoRectangle` + `Labels` for objects,
   `TimelineLabels` for segments (e.g. `highlight`, `cut-in`, `slowmo`), `TextArea perRegion` for comments.
   Source: https://labelstud.io/templates/video_object_detector, https://labelstud.io/tags/timelinelabels.
2. **Export with interpolation**: `label-studio export --host ... <project> JSON --interpolate-key-frames`
   (or API `interpolate_key_frames=true`). Source: video_object_detector page, section "Exporting with interpolated frames".
   Note: SDK snippet in the docs is partly outdated, fixed code in https://github.com/HumanSignal/label-studio-sdk/issues/422.
3. **Convert to an edit plan** [eigene Lösung, small Python script]: LS JSON -> `edit-plan.json` with
   (a) cut list in seconds (`frame / fps`, verify 0/1-based – see §5.1),
   (b) per-object tracks `{t, cx%, cy%, w%, h%, visible}` (`visible = enabled`),
   (c) comments joined by region id. Smooth tracks before using them as a camera path
   (pattern: shotcraft `assets/lib/helpers/motion.ts` `lagged/dampedSettle`; HyperFrames `cursor-zoom-follow`
   "smooth spring").
4. **Scaffold** a local project: `npx hyperframes init <dir> --skip-skills` with
   `HYPERFRAMES_NO_TELEMETRY=1` and `HYPERFRAMES_NO_UPDATE_CHECK=1` set, version pinned.
   Source: `skills/hyperframes-cli/SKILL.md`, `packages/cli/src/commands/telemetry.ts`, `utils/autoUpdate.ts`.
5. **Cuts**: one `<video>` per segment with `data-start` / `data-media-start` / `data-duration`
   (`format.md`); for later edits write a JSON plan and run `timeline apply plan.json --json`
   (`hyperframes-cli/SKILL.md` "Edit the timeline"). Snap segment starts to `hyperframes beats` beat times
   (`references/beats.md`); method and tolerances from shotcraft `music-beat-sync.md`.
6. **Tracking zoom / reframe**: wrapper around the clip, GSAP `fromTo` tweens on `scale`, `x`, `y` at absolute seconds,
   values computed from the smoothed track (`motion.md` "The right mechanism", `runtimes.md` "GSAP facts that bite",
   framing math as in `reverse-any-video/references/people.md` step 5). For one static target use `ui-focus-zoom` /
   `cursor-zoom-follow` from the registry. Timing/feel from shotcraft `crash-zoom-punch.md`.
7. **Callouts that follow the object**: `npx hyperframes add hw-box-label` / `hw-callout-circle` / `hw-arrow`,
   placed in a container driven by the same track (or drawn per frame in an `hf-seek` listener, `runtimes.md`);
   label text = LS region comment via `data-var-text` (`format.md` "Variables"). Motion idea for game footage:
   shotcraft `fui-hud-moves.md` reticle lock-on; for "stop and explain": `speed-ramp-freeze.md`
   (a freeze mid-source needs an exported still, `motion.md` "Hold or freeze").
8. **Check**: `lint`, `check --json`, `snapshot --at <t,...>`, `keyframes --shot motion.png --selector '#cam'`
   to see the real camera path against the LS track; optional `.motion.json` assertions
   (`hyperframes-cli/SKILL.md` "The loop", `motion.md` "Seeing motion").
9. **Render**: `render --quality draft` while iterating, `--quality delivery` for the final; 9:16 variant via
   `render --batch` or a second composition (`hyperframes-cli/SKILL.md` "Render where"). Heavy CPU (Chrome + FFmpeg):
   only when the game is not running.
10. **Independent review** by a fresh subagent using shotcraft `references/final-review.md` +
    `references/aesthetic-rules.md` as the checklist, with frame-number evidence (shotcraft `SKILL.md` core idea 8).

## 8. Open questions for Kevin / next documents

- Which comments should appear on screen (all, or only regions with a certain label)?
- Target formats (16:9 YouTube, 9:16 Shorts/TikTok, both)?
- Music: own BGM (then beat-grid first) or none?
- Verify LS `frame` base (0 vs 1) and `TextArea perRegion` export shape with one short test video before writing the converter.
