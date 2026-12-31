# Live Stage media slots

Upload your clip(s) HERE (assets/stage/) on GitHub:
Add file -> Upload files -> Commit changes.

## File names (exact, lowercase)

| File | Used for |
|---|---|
| `idle_stare.mp4` | default stare — REQUIRED, drives every state via fallback |
| `listening.mp4`  | (optional) user is typing |
| `speaking.mp4`   | (optional) she is replying |
| `smile.mp4`      | (optional) positive reply / high interest |
| `smirk.mp4`      | (optional) playful / shit-test |
| `annoyed.mp4`    | (optional) dry / negative reply |

Missing clips automatically fall back to `idle_stare.mp4`, and if that
is absent too, to `poster.jpg` (ken-burns drift). Videos loop forever —
they never "finish" or freeze.

## Clip guidelines

- 9:16 vertical portrait, 3-15 seconds, smooth loop
- MP4 (H.264), under 25 MB for GitHub web upload
- The app applies a per-state color tint, so one clip is enough.
