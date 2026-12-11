# 02 – Tools and frameworks for agent-driven promo/motion video editing

Research date: 2026-12-11. Scope: tools an AI coding agent (Claude Code on Windows 11, RTX 4080 SUPER, ffmpeg/Python/Node)
can drive TODAY to turn Label Studio-annotated gameplay footage (1080p60) into promo/motion videos.
Out of scope here (covered by other agents): `video-shotcraft`, `hyperframes`, and music/SFX/voice tools.

Rule applied: nothing invented. Every entry has a source link plus evidence (stars, releases, docs, examples).
Star counts and dates are as reported by the linked pages on the date given; they drift. Items marked
**[Assumption]** are not verified and must not be built on before checking.

---

## 0. Our input: what Label Studio gives us (verified)

- Video rectangle regions export as `type: "videorectangle"` with `value.sequence` = list of keyframes
  (`x`, `y`, `width`, `height` in **percent of frame**, `time` in s, `frame` index, `rotation`, `enabled`
  = interpolation on/off after this keyframe, e.g. for occlusion), plus `labels`, `duration`, `framesCount`.
  Source: https://labelstud.io/templates/video_object_detector.html
- By default **only keyframes** are exported. With `interpolate_key_frames: true` (API `POST /api/projects/{id}/exports`
  with `serialization_options`, SDK `export_snapshot_create(...)`, or CLI `label-studio export ... --interpolate-key-frames`)
  Label Studio writes **every in-between frame**. So we do not need to re-implement interpolation.
  Source: same page; maintainer answer in https://github.com/HumanSignal/label-studio/issues/6453
- Converting Label Studio percent boxes to pixels / to tracker format is an existing pattern: the official ML backend
  builds `videorectangle` sequences from YOLO track output (`x = (cx - w/2) * 100`, etc.).
  Source: https://github.com/HumanSignal/label-studio-ml-backend/blob/master/label_studio_ml/examples/yolo/control_models/video_rectangle.py
- Note: the `<Video frameRate="...">` value in the labeling config must match the real fps (60) or `frame`/`time`
  will disagree. Source: template page above (shows `frameRate="25.0"` default example).

Consequence for every tool below: the "follow-the-object zoom" is a **data problem we already solved by annotating**;
the tool only has to apply a per-frame crop/scale/translate from a JSON list.

---

## 1. Code-based video frameworks (render engines)

### 1.1 Remotion (React → MP4) — **top pick for motion graphics layer**
- Links: https://github.com/remotion-dev/remotion · docs https://www.remotion.dev/docs
- Evidence: ~78.5k GitHub stars; latest release v4.0.549 on 2026-12-07 (https://github.com/remotion-dev/remotion/releases);
  800+ paying customers claimed on https://www.remotion.dev/.
- License/cost: Remotion License (source-available, **not** OSS). **Free for individuals and companies up to 3 people,
  incl. commercial use**; above that $25/seat/month (Creators) or $0.01/render, min $100/month (Automators).
  Source: https://www.remotion.dev/docs/license/faq , https://www.remotion.dev/docs/license/pricing
- How an agent drives it: official **Agent Skills** for Claude Code (`npx remotion skills add` or
  `npx skills add remotion-dev/skills`; 13 skills incl. `/remotion-create`, `/remotion-markup`, `/remotion-render`,
  `/remotion-captions`). Repo https://github.com/remotion-dev/skills (~6k–9k stars per third-party counts, Nov/Dec 2026).
  Docs: https://www.remotion.dev/docs/ai/claude-code . CLI `npx remotion render`, Node API `renderMedia()`.
- Relevant built-ins:
  - `<OffthreadVideo>` / `@remotion/media <Video>` for source footage; `interpolate()`/`spring()` for zooms;
    a per-frame transform from our Label Studio JSON = "zoom that follows the object" with plain React code.
  - `@remotion/transitions` catalog (fade, slide, wipe, iris, cube, zoomBlur, ...): https://www.remotion.dev/transitions
  - `@remotion/lottie` for After-Effects-made Lottie animations (LottieFiles): https://www.remotion.dev/docs/lottie
  - **OpenTimelineIO export/import** (from v4.0.544 via `/remotion-render` skill; import via
    `npx remotion open-timeline import`): https://www.remotion.dev/docs/opentimeline/export ,
    https://www.remotion.dev/docs/opentimeline/import . Non-representable layers (text, animations) are pre-rendered.
  - **NVENC on Windows**: `--hardware-acceleration if-possible` (H.264/H.265; bundled FFmpeg has `h264_nvenc`).
    https://www.remotion.dev/docs/hardware-acceleration . Pitfall: a `crf` setting silently disables NVENC — use
    `--video-bitrate` instead (https://github.com/remotion-dev/remotion/issues/10698).
- Fit for us (Windows, gameplay, 1080p60): good. Renders via headless Chrome screenshots per frame, so slower than
  pure ffmpeg. Measured third-party data point on Windows: 4,000 frames of 1080×1920@60 with overlays in ~288 s
  (Ryzen 2700X, concurrency 8, `<OffthreadVideo>` faster than `@remotion/media` on Windows):
  https://github.com/remotion-dev/remotion/issues/7772 . Use `npx remotion benchmark` to pick concurrency.
- Pros: biggest ecosystem, official Claude Code skills, live preview (Studio), transitions/Lottie/captions, OTIO handoff,
  free for Kevin as an individual. Cons: not OSS; per-frame browser render is CPU-heavy (keep "light load" in mind — run
  when the game is not running); 60fps doubles render time vs 30fps.

### 1.2 Motion Canvas (TypeScript, MIT)
- Link: https://github.com/motion-canvas/motion-canvas — ~20.8k stars, MIT, last push 2026-07-02, **last stable
  release 3.17.2 from 2024-12-14** (https://api.github.com/repos/motion-canvas/motion-canvas ; https://glidezo.com/motion-canvas).
- Agent driving: no official agent tooling; rendering is started from the editor's RENDER button (headless rendering
  is an open issue #415). https://metavert.io/motion-canvas
- Fit: poor for an unattended agent pipeline. Pros: elegant vector animation. Cons: effectively dormant core, no headless render.
  Community fork Canvas Commons (MIT, 0.4.0 Sept 2026) exists: https://github.com/canvas-commons/canvas-commons

### 1.3 Revideo (TypeScript, MIT; Motion Canvas fork with headless render)
- Link: https://github.com/midrender/revideo (moved from redotvideo/revideo) — ~3.9k–4.3k stars, MIT, v0.11.0 on 2026-07-10,
  no push since 2026-07-15. Docs: https://docs.re.video/
- Agent driving: `renderVideo()` in Node or CLI render endpoint; README: "A scene is plain TypeScript, so Claude or Codex
  can produce one from a prompt".
- Caveats: team now works mainly on the commercial Midrender; recent engine changes "not yet upstreamed"
  (https://midrender.com/revideo). Telemetry on by default (`DISABLE_TELEMETRY=true`).
- Fit: fallback only if Remotion's license ever becomes a problem. Smaller community, uncertain maintenance.

### 1.4 MoviePy (Python, MIT)
- Link: https://github.com/Zulko/moviepy — ~14.9k stars, MIT, v2.2.1 (https://github.com/Zulko/moviepy/releases);
  v2 had breaking API changes; README asks for maintainers.
- Agent driving: plain Python script (`VideoFileClip`, `CompositeVideoClip`, `TextClip`, custom `transform`).
- Fit: OK for simple cuts/text, but frame processing goes through Python/NumPy → slow for 1080p60 with per-frame zoom.
  Pros: easy for the agent to write, pure Python. Cons: slow, text rendering via Pillow is basic, few motion-graphics presets.

### 1.5 FFmpeg filter graphs (LGPL/GPL depending on build) — **top pick for the heavy lifting**
- Docs: https://ffmpeg.org/ffmpeg-filters.html (filters `crop`, `scale`, `zoompan`, `sendcmd`, `xfade`, `overlay`,
  `drawtext`, `subtitles`/`ass`). Already installed on our machine.
- Evidence for our key technique ("crop window follows a per-frame path"):
  - `idopinto/ai-video-reframing`: tracker → smoothed path → "One FFmpeg crop. A moving path is a `sendcmd` script,
    so frames never enter Python." https://github.com/idopinto/ai-video-reframing
  - OpenMontage `tools/video/auto_reframe.py` writes `sendcmd` lines `"<t> [enter] crop x <x>;"` and runs
    `sendcmd=f=...,crop=...,scale=...`: https://github.com/OpenMontageInc/OpenMontage/blob/main/tools/video/auto_reframe.py
- Transitions: `xfade` with 58 built-in transitions in FFmpeg 8.1 (fade, slide*, wipe*, zoomin, circleopen, ...):
  https://www.ffmpeg-cookbook.com/en/articles/xfade/ . 482 extra GLSL transitions via gl-transitions (used by editly,
  ffmpeg-gl-transition, xfade-easing): https://github.com/gl-transitions/gl-transitions
- GPU: `h264_nvenc`/`hevc_nvenc` encode and `-hwaccel cuda` decode on the RTX 4080 SUPER (standard FFmpeg builds).
- Fit: excellent for cutting, proxy creation, follow-zoom crop, xfade transitions, loudness, final encode at 1080p60.
  Cons: complex graphs are hard to read/debug; text animation and "designed" motion graphics are weak → pair with Remotion.

### 1.6 editly (Node, MIT; declarative JSON5 edit spec on ffmpeg)
- Link: https://github.com/mifi/editly — MIT; last release 0.14.2 on 2022-12-23, last push 2025-05-12
  (https://getkeyframes.com/blogs/guides/remotion-alternatives ; https://www.thirdbrain.tech/KB-TECH/libraries/motion-rendering-engines-compared).
- Agent driving: write a JSON5 spec (clips, titles, gl-transitions, music) → `editly spec.json5`.
- Fit: nice concept (agent writes one spec file) but **stale**; Windows needs headless-gl native build. Not recommended as a base.

### 1.7 MLT / melt (LGPL/GPL; engine of Kdenlive & Shotcut)
- Docs: https://www.mltframework.org/docs/melt , XML format https://www.mltframework.org/docs/mltxml ; keyframes with easing,
  GPU (Movit), Windows supported (https://mltframework.org/features).
- Agent driving: generate MLT XML (e.g. Python lib `mlt-python`, MIT, small: https://github.com/gpapp/mlt-python) → render
  with `melt` or open in Kdenlive/Shotcut for manual finishing.
- Fit: interesting as "editable project for a free NLE", but less agent tooling than OTIO→Resolve. Secondary option.

---

## 2. Agent skills / MCP servers for video editing

| Tool | License | Evidence | How agent drives it | Fit for us |
|---|---|---|---|---|
| **Remotion Agent Skills** | skills repo no license file; Remotion License | official, versioned with Remotion; see 1.1 | Claude Code skills | **High** (motion graphics layer) |
| **kajisho5/ffmpeg-skill** https://github.com/kajisho5/ffmpeg-skill | MIT | ~4.8k–5.9k stars (Nov 2026), release 3.2.3 (2026-11-07), 1,137 commits, CI on FFmpeg 6.1/7.1/8/9, OpenSSF Scorecard | `npx ffmpeg-skill` installs into `~/.claude/skills`; 42 tools (cut, silence, fit/reframe, captions, overlays, loudness, export, check) + MCP server; "no cloud, no API keys" | **High** for cutting/finishing/QA; graphics only basic |
| **KyaniteLabs/kinocut** (ex mcp-video) https://github.com/KyaniteLabs/kinocut | Apache-2.0 | v2.2.0 (2026-11-25), 2,040 commits, ~200 MCP tools, quality gates (black frames, silence, loudness), "Video Receipts" | `claude mcp add kinocut -- uvx --from kinocut==2.2.0 kino --mcp`; needs ffmpeg on PATH | Medium–high; overlaps with ffmpeg-skill, larger surface |
| **browser-use/video-use** https://github.com/browser-use/video-use | MIT | ~17k–32k stars (varies by source), no tagged releases, last commit 2026-10-08 | SKILL.md for Claude Code; transcript-driven cuts + overlays via Remotion/Manim/PIL | Low: built for **speech** footage, requires ElevenLabs key; gameplay has no transcript to cut on |
| **calesthio/OpenMontage** https://github.com/calesthio/OpenMontage | **AGPL-3.0** | 501 commits, very high star counts reported (65k–87k by third parties), 12 pipelines | agent reads AGENT_GUIDE/skills, composes in Remotion | Medium: big system, AGPL; good **reference** (e.g. its reframe tool). **Warning:** look-alike repo `Open-Montage/OpenMontage` (94 stars, 2 commits, "Download" releases) is not the original – do not download. |
| **samuelgursky/davinci-resolve-mcp** https://github.com/samuelgursky/davinci-resolve-mcp | MIT | ~3.8k–4k stars, v5.7.4 (2026-11-28) | MCP → Resolve scripting API | Only with **Resolve Studio ($295)**: since 21.1 Python/external scripting is Studio-only (https://forum.blackmagicdesign.com/viewtopic.php?f=21&t=239823) |
| **RFingAdam/rushcut** https://github.com/RFingAdam/rushcut | AGPL-3.0 | created 2026-11-01, 54 commits | MCP, ffmpeg backend + OTIO/FCPXML/MLT export | Too young; watch only |
| **sun-guannan/VectCutAPI** / **pyJianYingDraft** | (see repos) / Apache-2.0 | ~2.4k stars (VectCut); pyJianYingDraft supports JianYing 5.9 fully, newer versions partial | writes CapCut/JianYing draft files | Low: draft format encrypted/partial in new versions; CapCut is closed |
| Shotstack hosted MCP / Descript MCP / Tella | proprietary | vendor docs | hosted, OAuth/API key | Low: cloud upload, paid (see §6) |

Overview articles used for cross-checking: https://nolanlabs.io/blog/mcp-servers-for-video-editing (2026-12-10),
https://delivvo.io/blog/video-editing-mcp-servers-2026 , https://github.com/a1adams/mcp-servers-for-video-editing (CC0).
Note: several of these overview sites are written by competing vendors; facts above were taken from the repos themselves where possible.

---

## 3. Auto-reframe / object-tracking zoom

Our case is special: **Kevin's Label Studio boxes already are the track.** We need (a) smoothing + framing logic and
(b) a renderer. Automatic trackers are only useful to pre-label (then Kevin corrects in Label Studio) or for unlabelled clips.

| Tool | License | Evidence | Use for us |
|---|---|---|---|
| FFmpeg `crop` + `sendcmd` (see 1.5) | LGPL/GPL | used in idopinto/ai-video-reframing and OpenMontage | **Renderer** for follow-zoom from our per-frame JSON, NVENC encode |
| Remotion transform per frame (see 1.1) | Remotion License | standard `interpolate()` API | **Renderer** when zoom is combined with callouts/text |
| idopinto/ai-video-reframing https://github.com/idopinto/ai-video-reframing | (see repo) | documented algorithm: hold-vs-follow decision, Gaussian smoothing σ=⅓ s, ease-back smoothstep | **Reference for smoothing logic** (proven building block, not a dependency) |
| Google AutoFlip (MediaPipe) https://opensource.googleblog.com/2020/02/autoflip-open-source-framework-for.html | Apache-2.0 | Google; stationary/panning/tracking modes, polynomial path smoothing | Reference concept; MediaPipe AutoFlip "no longer actively supported" per https://github.com/AhmedHisham1/pyautoflip |
| KazKozDev/auto-vertical-reframe https://github.com/KazKozDev/auto-vertical-reframe ; delvilo/wide2short https://github.com/delvilo/wide2short | (see repos) | YOLO + ByteTrack + PySceneDetect + smoothed camera + ffmpeg; `cars` preset; debug preview | Ready CLI for 9:16 shorts of gameplay; **YOLO = Ultralytics AGPL-3.0** (https://www.ultralytics.com/license) |
| fralapo/FrameShift https://github.com/fralapo/FrameShift | MIT | one static crop per scene, SHA-256 pinned models | Simple 9:16 per-scene crops |
| Roboflow supervision https://supervision.roboflow.com | MIT | ByteTrack tracker, annotators | Pre-labeling helper (detections → tracks) |
| Meta SAM 2 https://github.com/facebookresearch/sam2 | Apache-2.0 | official Meta repo; video propagation | Refine/propagate a box over time to pre-fill Label Studio (Label Studio has SAM 2 VideoVector support: https://humansignal.com/blog/video-object-segmentation-and-tracking-with-videovector-tag-for-sam-2-in-label-studio/) |
| Meta CoTracker https://github.com/facebookresearch/co-tracker | **CC BY-NC (non-commercial)** | license file | Avoid for promo (commercial) use |
| PySceneDetect https://github.com/Breakthrough/PySceneDetect | BSD-3 | ~5.2k stars, v0.7.4 (2026-12-05) | Cut detection to split long recordings; used inside several reframe tools |

Game-specific note **[Assumption]**: generic COCO detectors detect "car/person" in GTA footage reasonably, but UI elements,
mod effects etc. will not be detected – hence manual Label Studio boxes remain the primary source.

---

## 4. Open-source auto-editors

### auto-editor (WyattBlue)
- Link: https://github.com/WyattBlue/auto-editor — **Unlicense (public domain)**; very active: 31.12.0 on 2026-12-07,
  31.11.0 on 2026-11-28 (https://github.com/WyattBlue/auto-editor/releases ; https://pypi.org/project/auto-editor/).
  Ships its own `skills/` folder for agents. Paid desktop app exists separately; CLI stays free.
- What it does: cuts "dead space" by audio loudness / motion; exports **directly to Premiere, DaVinci Resolve (FCPXML),
  Final Cut, Shotcut, Kdenlive**, EDL; since 31.9.0 imports FCPXML, all Premiere transitions, speed ramps, captions
  (https://github.com/WyattBlue/auto-editor/releases/tag/31.9.0).
- Agent driving: one CLI call, e.g. `auto-editor in.mp4 --edit motion:threshold=... --export resolve`.
- Fit: good **first pass** for long gameplay sessions (drop idle/menu stretches via `motion` or audio edit method);
  also a battle-tested timeline exporter. Cons: audio-loudness logic is tuned for talking; for gameplay, cuts should
  primarily come from Kevin's Label Studio timeline segments.

---

## 5. Timeline formats for handoff to DaVinci / Premiere / CapCut

| Format | Tool / library | Evidence | Who imports it |
|---|---|---|---|
| **OTIO (.otio)** | OpenTimelineIO (ASWF), Python `pip install OpenTimelineIO` / `OpenTimelineIO-Plugins` | https://opentimelineio.readthedocs.io/en/latest/tutorials/adapters.html | DaVinci Resolve ≥18.5 (File → Import → Timeline), Premiere ≥25.6 (https://www.remotion.dev/docs/export-opentimeline); Remotion import/export |
| FCP7 XML | `otio-fcp-adapter` https://github.com/OpenTimelineIO/otio-fcp-adapter | feature matrix: tracks, audio, markers yes; **transitions/effects no** | Premiere (older), Resolve |
| FCPXML | `otio-fcpx-xml-adapter` https://github.com/OpenTimelineIO/otio-fcpx-xml-adapter ; auto-editor export | adapter matrix; auto-editor keeps speed ramps for Resolve | Final Cut, Resolve |
| CMX3600 EDL | `otio-cmx3600-adapter` https://github.com/OpenTimelineIO/otio-cmx3600-adapter | single video track only, transitions yes, styles avid/premiere | everything, but very limited |
| MLT XML | see 1.7 | official docs | Kdenlive, Shotcut |
| CapCut draft | pyJianYingDraft / VectCutAPI | partial support for new versions | CapCut/JianYing (closed, risky) |

Recommendation: **OTIO** as the single handoff format (Remotion's own skill says: "Prefer OpenTimelineIO ... Only produce EDL,
FCPXML or Premiere XML if the user explicitly asks": https://github.com/remotion-dev/remotion/blob/main/packages/skills/skills/remotion-render/opentimeline.md).
Importing an OTIO timeline into **free** DaVinci Resolve works (import is not scripting); only live *control* via MCP needs Studio.
Kevin's Label Studio timeline segments + comments map naturally to OTIO clips + markers.

---

## 6. AI/cloud services (cost & licensing only)

| Service | Cost (as published) | Licensing / notes |
|---|---|---|
| Shotstack (JSON edit API, hosted MCP) | PAYG $10 = 50 min (20¢/min); $39/mo 250 min … $499/mo 10,000 min; 1080p max on lower tiers. https://shotstack.io/pricing | footage must be uploaded to cloud |
| Creatomate (template API, MCP) | $54/mo (2,000 credits; ~31 credits per 1080p25 minute) … https://creatomate.com/pricing | 60fps costs proportionally more credits (pixels × fps) |
| Descript | Hobbyist $16–24/mo, Creator $24–35/mo. https://www.descript.com/pricing | speech-centric; cloud |
| Runway | Standard $12–15/mo (625 credits), Pro $28–35/mo, Max $76–95/mo; Runway MCP on Pro+. https://runway.com/pricing | generative clips, not editing of our footage |
| OpusClip / CapCut Pro | OpusClip Pro $14.50–29/mo; CapCut Pro $19.99/mo. https://renderhour.com/blog/capcut-vs-descript-vs-opusclip-price-2026 | clipping/auto-reframe for talking content; closed |
| DaVinci Resolve Studio | $295 one-time; needed for Python/external scripting and MCP since 21.1. https://davinciresolveclub.com/davinci-resolve-vs-studio/ | free version still imports OTIO/FCPXML and renders up to UHD60 |

None is needed for the core pipeline; all local options are free for Kevin.

---

## 7. Suggested pipeline built only from proven parts (to be decided by Kevin)

1. **Label Studio export** with `interpolate_key_frames: true` → per-frame boxes (official feature, §0).
2. **Smoothing + framing** of the box path (hold/follow/ease, Gaussian) – logic taken from idopinto/ai-video-reframing /
   AutoFlip concepts (§3). Small converter script = **[own glue code]**, built only from those documented building blocks.
3. **Rough cut** from Label Studio timeline segments (ffmpeg trim, or ffmpeg-skill `cut.py`); optional auto-editor motion pass.
4. **Follow-zoom**: either ffmpeg `crop`+`sendcmd`+NVENC (fast, pure video) or Remotion per-frame transform (when combined with graphics).
5. **Motion graphics, callouts, transitions, captions**: Remotion + official Agent Skills; Lottie/gl-transitions for templates.
6. **Render** 1080p60 with Remotion `--hardware-acceleration if-possible` + `--video-bitrate` (not crf), `<OffthreadVideo>`.
7. **QA**: ffmpeg-skill/kinocut check tools (black frames, loudness, duration).
8. **Optional handoff**: OTIO → DaVinci Resolve (free) / Premiere for manual polish.

Trade-offs for Kevin to decide: Remotion (best graphics, slower Chrome render, source-available license, free for him) vs.
pure ffmpeg (fastest, GPU, but plain graphics). Render jobs should not run while the game is being tested (memory: no load while playing).
