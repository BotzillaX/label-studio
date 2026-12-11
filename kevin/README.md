# Video marker (Label Studio setup for AI video editing)

Mark what matters in gameplay recordings so an AI editor (Claude Code) can cut videos without
analysing every frame itself.

- `video-marker.xml` – labeling template: rectangles on the video with keyframes (move/resize the box
  later = new keyframe, positions in between are interpolated), a comment per object, timeline
  segments (Highlight / Gore / Explosion / Unusable) and a note for the whole video.
- `run_label_studio.py` / `start.ps1` – start Label Studio on `http://localhost:8080`, local only,
  with Sentry error reporting and usage analytics switched off.
- `export_to_scenes.py` – turns a JSON export into a compact scene list (segments + object keyframes
  + comments) for the AI.

## Workflow
1. Start with `start.ps1` (desktop shortcut "Video markieren").
2. Put SDR H.264 copies of the recordings into `D:\tools\label-studio-data\videos\<project>\`
   and press *Sync* in the project's cloud storage settings (or drag files into *Import*).
3. Per video: pick a label, drag a box, write a comment; scrub forward and move/resize the box
   where the object went. End a track with the interpolation toggle in the timeline. Mark time ranges
   in the timeline row. *Submit*.
4. *Export* → JSON (with interpolated keyframes if you want every frame), then
   `python export_to_scenes.py export.json scenes.md`.

Research on AI video editing tools: [`../ki-video-editing/`](../ki-video-editing/).
Label Studio itself: Apache-2.0, © HumanSignal – this folder only adds configuration and scripts.
